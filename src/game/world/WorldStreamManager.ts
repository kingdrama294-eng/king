import * as THREE from 'three';
import { EncounterManager } from '../enemies/EncounterManager';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { PedestrianManager } from '../npc/PedestrianManager';
import { CollisionWorld } from '../physics/CollisionWorld';
import { QualityPresetConfig } from '../QualitySettings';
import { TrafficManager } from '../traffic/TrafficManager';
import { RegionId } from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { BuiltChunkLayer, ChunkMeshBuilder } from './ChunkMeshBuilder';
import {
  CHUNK_SIZE,
  ChunkDetailLevel,
  ChunkRecipe,
  ChunkWildlifeHook,
  generateChunkRecipe,
  makeChunkKey,
} from './ChunkRecipe';
import { DynamicObjectManager } from './DynamicObjectManager';
import { mergeStaticGroupMeshes } from './GeometryBatcher';
import { InteractiveWorld } from './InteractiveWorld';
import { NightGlowPool } from './NightGlowPool';
import {
  BuiltRegionContent,
  DoorInteractable,
  RegionBuildContext,
} from './RegionBuilderTypes';
import { buildCentralExpansion } from './regions/CentralExpansionBuilder';
import { buildCoastalRegion } from './regions/CoastalRegionBuilder';
import { buildDesertRegion } from './regions/DesertRegionBuilder';
import { buildIndustrialRegion } from './regions/IndustrialRegionBuilder';
import { buildMountainRegion } from './regions/MountainRegionBuilder';
import { buildRuralRegion } from './regions/RuralRegionBuilder';
import {
  REGION_DEFINITIONS,
  RegionBounds,
  WORLD_COUNTRY_BOUNDS,
} from './WorldRegions';

const LOAD_MARGIN = 230;
const UNLOAD_MARGIN = 340;
const MAX_ACTIVE_REGIONS = 4;
const MAX_RECIPE_CACHE_SIZE = 160;
const STREAM_RESCAN_INTERVAL_SEC = 0.22;
const STREAM_RESCAN_MOVE_SQ = 8 * 8;
const STREAM_TELEPORT_MOVE_SQ = 32 * 32;
const REGION_UPDATE_FAR_DIST_SQ = 280 * 280;
const REGION_SWAP_HYSTERESIS_SQ = 60 * 60;

interface LoadedRegionChunk {
  id: RegionId;
  built: BuiltRegionContent;
  colliderIds: string[];
  propIds: string[];
  electricalIds: string[];
  hazardIds: string[];
  doorIds: string[];
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

interface LoadedWorldChunk {
  key: string;
  cx: number;
  cz: number;
  recipe: ChunkRecipe;
  layer: BuiltChunkLayer;
}

interface ChunkTask {
  key: string;
  cx: number;
  cz: number;
  lod: ChunkDetailLevel;
  priority: number;
}

function pointWithinExpandedBounds(
  x: number,
  z: number,
  b: RegionBounds,
  margin: number,
): boolean {
  return (
    x >= b.minX - margin &&
    x <= b.maxX + margin &&
    z >= b.minZ - margin &&
    z <= b.maxZ + margin
  );
}

function distSqToBounds(x: number, z: number, b: RegionBounds): number {
  const dx = Math.max(b.minX - x, 0, x - b.maxX);
  const dz = Math.max(b.minZ - z, 0, z - b.maxZ);
  return dx * dx + dz * dz;
}

function distToChunkBox(x: number, z: number, cx: number, cz: number): number {
  const minX = cx * CHUNK_SIZE;
  const maxX = minX + CHUNK_SIZE;
  const minZ = cz * CHUNK_SIZE;
  const maxZ = minZ + CHUNK_SIZE;
  const dx = Math.max(minX - x, 0, x - maxX);
  const dz = Math.max(minZ - z, 0, z - maxZ);
  return Math.hypot(dx, dz);
}

function isChunkInWorldBounds(cx: number, cz: number): boolean {
  const minX = cx * CHUNK_SIZE;
  const maxX = minX + CHUNK_SIZE;
  const minZ = cz * CHUNK_SIZE;
  const maxZ = minZ + CHUNK_SIZE;
  return (
    maxX > WORLD_COUNTRY_BOUNDS.minX &&
    minX < WORLD_COUNTRY_BOUNDS.maxX &&
    maxZ > WORLD_COUNTRY_BOUNDS.minZ &&
    minZ < WORLD_COUNTRY_BOUNDS.maxZ
  );
}

const REGION_BUILDERS: Partial<
  Record<RegionId, (ctx: RegionBuildContext) => BuiltRegionContent>
> = {
  central: buildCentralExpansion,
  industrial: buildIndustrialRegion,
  coastal: buildCoastalRegion,
  rural: buildRuralRegion,
  mountain: buildMountainRegion,
  desert: buildDesertRegion,
};

const REGION_BY_ID = new Map(REGION_DEFINITIONS.map((r) => [r.id, r]));

const _camDirScratch = new THREE.Vector3();

export class WorldStreamManager {
  public readonly root = new THREE.Group();
  public readonly chunkRoot = new THREE.Group();
  private readonly loaded = new Map<RegionId, LoadedRegionChunk>();
  private readonly chunkBuilder: ChunkMeshBuilder;
  private readonly recipeCache = new Map<string, ChunkRecipe>();
  private readonly loadedChunks = new Map<string, LoadedWorldChunk>();
  private readonly pendingTasks: ChunkTask[] = [];
  private readonly regionCandidatesScratch: (typeof REGION_DEFINITIONS)[number][] = [];
  private readonly regionUpdateAccum = new Map<RegionId, number>();
  private elapsed = 0;
  private rescanTimer = 0;
  private lastScanX = Number.NaN;
  private lastScanZ = Number.NaN;
  private forceRescan = true;
  private frameTick = 0;

  private nearChunkRadius = 245;
  private midChunkRadius = 430;
  private farChunkRadius = 620;
  private chunkBuildBudgetMs = 3.5;
  private pinnedArea: { x: number; z: number; radius: number } | null = null;

  constructor(
    scene: THREE.Scene,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly dynamicObjects: DynamicObjectManager,
    private readonly particles: ParticleEffects,
    private readonly interactiveWorld: InteractiveWorld,
    private readonly pedestrians: PedestrianManager,
    private readonly traffic: TrafficManager,
    private readonly encounters: EncounterManager,
  ) {
    this.root.name = 'PhonixWorldStream';
    this.chunkRoot.name = 'PhonixChunkStream';
    scene.add(this.root);
    scene.add(this.chunkRoot);

    this.chunkBuilder = new ChunkMeshBuilder(
      this.materialLib,
      this.collision,
      this.dynamicObjects,
    );

    // Load Central Metropolis expansion and spawn-area chunks immediately
    this.ensureRegionLoaded('central');
    this.prewarmAround(0, 14);
  }

  public setQualityConfig(config: QualityPresetConfig): void {
    const changed =
      this.nearChunkRadius !== config.nearChunkRadius ||
      this.midChunkRadius !== config.midChunkRadius ||
      this.farChunkRadius !== config.farChunkRadius;
    this.nearChunkRadius = config.nearChunkRadius;
    this.midChunkRadius = config.midChunkRadius;
    this.farChunkRadius = config.farChunkRadius;
    this.chunkBuildBudgetMs = config.chunkBuildBudgetMs;
    if (changed) {
      this.forceRescan = true;
    }
  }

  public syncTimeOfDay(
    nightGlow: number,
    groundDarken: number,
    blackoutFactor = 0,
  ): void {
    this.chunkBuilder.syncTimeOfDay(nightGlow, groundDarken, blackoutFactor);
  }

  public submitNightGlowAnchors(glowPool: NightGlowPool): void {
    for (const chunk of this.loadedChunks.values()) {
      const anchors = chunk.layer.glowAnchors;
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        glowPool.submitAnchor(
          a.x,
          a.y,
          a.z,
          a.groundY,
          a.colorHex,
          a.size,
          a.poolSize,
        );
      }
    }
  }

  public getLoadedRegions(): RegionId[] {
    return Array.from(this.loaded.keys());
  }

  public getLoadedChunkStats(): { loadedChunks: number; nearChunks: number } {
    let nearChunks = 0;
    for (const chunk of this.loadedChunks.values()) {
      if (chunk.layer.lod === 'near') nearChunks++;
    }
    return {
      loadedChunks: this.loadedChunks.size,
      nearChunks,
    };
  }

  public getActiveWildlifeHooks(): ChunkWildlifeHook[] {
    const hooks: ChunkWildlifeHook[] = [];
    for (const chunk of this.loadedChunks.values()) {
      if (chunk.layer.lod === 'near') {
        for (let i = 0; i < chunk.recipe.wildlifeHooks.length; i++) {
          hooks.push(chunk.recipe.wildlifeHooks[i]);
        }
      }
    }
    return hooks;
  }

  public isRegionLoaded(id: RegionId): boolean {
    return this.loaded.has(id);
  }

  public ensureRegionLoaded(id: RegionId): void {
    if (this.loaded.has(id)) return;
    const builder = REGION_BUILDERS[id];
    if (!builder) return;

    const colliderSet = new Set<string>();
    const propSet = new Set<string>();
    const elecSet = new Set<string>();
    const hazardSet = new Set<string>();
    const doorSet = new Set<string>();
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];

    this.collision.setAddCaptureHook((cid) => colliderSet.add(cid));
    this.dynamicObjects.setCaptureHooks(
      (pid) => propSet.add(pid),
      (eid) => elecSet.add(eid),
      (hid) => hazardSet.add(hid),
    );

    const ctx: RegionBuildContext = {
      materials: this.materialLib,
      collision: this.collision,
      dynamicObjects: this.dynamicObjects,
      particles: this.particles,
      registerDoor: (door: DoorInteractable) => {
        doorSet.add(door.id);
        this.interactiveWorld.registerDoor(door);
      },
      trackCollider: (cid) => colliderSet.add(cid),
      trackProp: (pid) => propSet.add(pid),
      trackElectrical: (eid) => elecSet.add(eid),
      trackGeo: (g) => {
        geos.push(g);
        return g;
      },
      trackMat: (m) => {
        mats.push(m);
        return m;
      },
    };

    let built: BuiltRegionContent;
    try {
      built = builder(ctx);
    } finally {
      this.collision.setAddCaptureHook(null);
      this.dynamicObjects.setCaptureHooks(null, null, null);
    }

    for (const cid of built.colliderIds) colliderSet.add(cid);
    for (const pid of built.propIds) propSet.add(pid);
    for (const eid of built.electricalIds) elecSet.add(eid);
    for (const did of built.doorIds) doorSet.add(did);

    const skipObjects = new Set<THREE.Object3D>();
    const allProps = this.dynamicObjects.getProps();
    for (let i = 0; i < allProps.length; i++) {
      if (propSet.has(allProps[i].id)) {
        skipObjects.add(allProps[i].mesh);
      }
    }
    mergeStaticGroupMeshes(built.group, {
      spatialCellSize: 180,
      trackGeo: ctx.trackGeo,
      skipObjects,
    });

    this.root.add(built.group);

    this.pedestrians.registerRegionNpcs(id, built.npcSpecs);
    this.traffic.registerRegionRoutes(id, built.trafficRoutes);
    this.encounters.registerRegionZones(id, built.encounterZones);

    this.loaded.set(id, {
      id,
      built,
      colliderIds: Array.from(colliderSet),
      propIds: Array.from(propSet),
      electricalIds: Array.from(elecSet),
      hazardIds: Array.from(hazardSet),
      doorIds: Array.from(doorSet),
      geometries: geos,
      materials: mats,
    });
  }

  public unloadRegion(id: RegionId): void {
    const chunk = this.loaded.get(id);
    if (!chunk) return;

    this.root.remove(chunk.built.group);

    this.pedestrians.unregisterRegionNpcs(id);
    this.traffic.unregisterRegionRoutes(id);
    this.encounters.unregisterRegionZones(id);

    for (const pid of chunk.propIds) {
      this.dynamicObjects.unregisterProp(pid);
    }
    for (const eid of chunk.electricalIds) {
      this.dynamicObjects.unregisterElectricalTarget(eid);
    }
    for (const hid of chunk.hazardIds) {
      this.dynamicObjects.unregisterHazard(hid);
    }
    for (const did of chunk.doorIds) {
      this.interactiveWorld.unregisterDoor(did);
    }
    for (const subId of chunk.built.subsurfaceZoneIds) {
      this.collision.removeSubsurfaceZone(subId);
    }
    this.collision.removeBoxes(chunk.colliderIds);

    chunk.built.dispose();
    chunk.geometries.forEach((g) => g.dispose());
    chunk.materials.forEach((m) => m.dispose());

    this.loaded.delete(id);
    this.regionUpdateAccum.delete(id);
  }

  private getOrCreateRecipe(cx: number, cz: number): ChunkRecipe {
    const key = makeChunkKey(cx, cz);
    let recipe = this.recipeCache.get(key);
    if (recipe) {
      // Refresh LRU order
      this.recipeCache.delete(key);
      this.recipeCache.set(key, recipe);
      return recipe;
    }
    recipe = generateChunkRecipe(cx, cz);
    this.recipeCache.set(key, recipe);
    if (this.recipeCache.size > MAX_RECIPE_CACHE_SIZE) {
      for (const oldKey of this.recipeCache.keys()) {
        if (this.recipeCache.size <= MAX_RECIPE_CACHE_SIZE) break;
        if (this.loadedChunks.has(oldKey)) continue;
        this.recipeCache.delete(oldKey);
      }
    }
    return recipe;
  }

  private cleanupChunkLayer(key: string, layer: BuiltChunkLayer): void {
    this.chunkRoot.remove(layer.group);
    if (layer.lod === 'near') {
      this.pedestrians.unregisterChunkNpcs(key);
    }
    for (let i = 0; i < layer.propIds.length; i++) {
      this.dynamicObjects.unregisterProp(layer.propIds[i]);
    }
    for (let i = 0; i < layer.electricalIds.length; i++) {
      this.dynamicObjects.unregisterElectricalTarget(layer.electricalIds[i]);
    }
    for (let i = 0; i < layer.hazardIds.length; i++) {
      this.dynamicObjects.unregisterHazard(layer.hazardIds[i]);
    }
    this.collision.removeBoxes(layer.colliderIds);

    layer.group.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        (obj as THREE.InstancedMesh).dispose();
      }
    });
    for (let i = 0; i < layer.geometries.length; i++) {
      layer.geometries[i].dispose();
    }
    for (let i = 0; i < layer.materials.length; i++) {
      layer.materials[i].dispose();
    }
  }

  private buildOrTransitionChunk(
    cx: number,
    cz: number,
    lod: ChunkDetailLevel,
  ): void {
    const key = makeChunkKey(cx, cz);
    const existing = this.loadedChunks.get(key);
    if (existing && existing.layer.lod === lod) return;

    const recipe = existing?.recipe ?? this.getOrCreateRecipe(cx, cz);
    const nextLayer = this.chunkBuilder.buildChunk(recipe, lod);

    if (existing) {
      this.cleanupChunkLayer(key, existing.layer);
    }

    this.chunkRoot.add(nextLayer.group);
    if (lod === 'near' && recipe.npcSpots.length > 0) {
      this.pedestrians.registerChunkNpcs(
        key,
        recipe.primaryRegionId,
        recipe.npcSpots,
      );
    }

    this.loadedChunks.set(key, {
      key,
      cx,
      cz,
      recipe,
      layer: nextLayer,
    });
  }

  private unloadChunk(key: string): void {
    const existing = this.loadedChunks.get(key);
    if (!existing) return;
    this.cleanupChunkLayer(key, existing.layer);
    this.loadedChunks.delete(key);
  }

  public prewarmAround(x: number, z: number): void {
    const minCx = Math.floor((x - this.midChunkRadius) / CHUNK_SIZE);
    const maxCx = Math.floor((x + this.midChunkRadius) / CHUNK_SIZE);
    const minCz = Math.floor((z - this.midChunkRadius) / CHUNK_SIZE);
    const maxCz = Math.floor((z + this.midChunkRadius) / CHUNK_SIZE);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        if (!isChunkInWorldBounds(cx, cz)) continue;
        const d = distToChunkBox(x, z, cx, cz);
        if (d <= this.nearChunkRadius) {
          this.buildOrTransitionChunk(cx, cz, 'near');
        } else if (d <= this.midChunkRadius) {
          this.buildOrTransitionChunk(cx, cz, 'mid');
        }
      }
    }
    this.forceRescan = true;
    this.lastScanX = Number.NaN;
    this.lastScanZ = Number.NaN;
  }

  public pinArea(x: number, z: number, radius: number): void {
    this.pinnedArea = { x, z, radius };
    this.prewarmAround(x, z);
  }

  public clearPin(): void {
    this.pinnedArea = null;
    this.forceRescan = true;
    this.lastScanX = Number.NaN;
    this.lastScanZ = Number.NaN;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    camera?: THREE.Camera,
  ): void {
    this.elapsed += dt;
    this.frameTick++;
    this.rescanTimer += dt;

    const dxScan = Number.isNaN(this.lastScanX)
      ? Infinity
      : playerPos.x - this.lastScanX;
    const dzScan = Number.isNaN(this.lastScanZ)
      ? Infinity
      : playerPos.z - this.lastScanZ;
    const moveSq = dxScan * dxScan + dzScan * dzScan;
    const shouldRescan =
      this.forceRescan ||
      moveSq >= STREAM_TELEPORT_MOVE_SQ ||
      (this.rescanTimer >= STREAM_RESCAN_INTERVAL_SEC &&
        (moveSq >= STREAM_RESCAN_MOVE_SQ || this.pendingTasks.length === 0));

    if (shouldRescan) {
      this.forceRescan = false;
      this.rescanTimer = 0;
      this.lastScanX = playerPos.x;
      this.lastScanZ = playerPos.z;

      // 1. Legacy regional showcase hubs (Downtown expansion pinned; other detailed hubs streamed)
      for (let i = 0; i < REGION_DEFINITIONS.length; i++) {
        const def = REGION_DEFINITIONS[i];
        if (!REGION_BUILDERS[def.id]) continue;
        if (this.loaded.has(def.id) && def.id !== 'central') {
          if (
            !pointWithinExpandedBounds(
              playerPos.x,
              playerPos.z,
              def.bounds,
              UNLOAD_MARGIN,
            )
          ) {
            this.unloadRegion(def.id);
          }
        }
      }

      this.regionCandidatesScratch.length = 0;
      for (let i = 0; i < REGION_DEFINITIONS.length; i++) {
        const def = REGION_DEFINITIONS[i];
        if (
          REGION_BUILDERS[def.id] &&
          !this.loaded.has(def.id) &&
          pointWithinExpandedBounds(
            playerPos.x,
            playerPos.z,
            def.bounds,
            LOAD_MARGIN,
          )
        ) {
          this.regionCandidatesScratch.push(def);
        }
      }
      if (this.regionCandidatesScratch.length > 1) {
        this.regionCandidatesScratch.sort(
          (a, b) =>
            distSqToBounds(playerPos.x, playerPos.z, a.bounds) -
            distSqToBounds(playerPos.x, playerPos.z, b.bounds),
        );
      }

      for (let i = 0; i < this.regionCandidatesScratch.length; i++) {
        const def = this.regionCandidatesScratch[i];
        if (this.loaded.has(def.id)) continue;
        if (this.loaded.size >= MAX_ACTIVE_REGIONS) {
          const newDistSq = distSqToBounds(playerPos.x, playerPos.z, def.bounds);
          let farthestId: RegionId | null = null;
          let farthestDist = -1;
          for (const loadedId of this.loaded.keys()) {
            if (loadedId === 'central') continue;
            const lDef = REGION_BY_ID.get(loadedId);
            if (!lDef) continue;
            const d = distSqToBounds(playerPos.x, playerPos.z, lDef.bounds);
            if (d > farthestDist) {
              farthestDist = d;
              farthestId = loadedId;
            }
          }
          // Hysteresis guard prevents swap thrashing at 4-region corners
          if (
            farthestId &&
            farthestDist > newDistSq + REGION_SWAP_HYSTERESIS_SQ
          ) {
            this.unloadRegion(farthestId);
          } else {
            break;
          }
        }
        this.ensureRegionLoaded(def.id);
      }

      // 2. Deterministic 160m world chunk streaming with 3 LODs + hysteresis unload
      const unloadRadius = this.farChunkRadius + 75;
      for (const [key, chunk] of this.loadedChunks) {
        const dist = distToChunkBox(playerPos.x, playerPos.z, chunk.cx, chunk.cz);
        const isPinned =
          this.pinnedArea !== null &&
          distToChunkBox(this.pinnedArea.x, this.pinnedArea.z, chunk.cx, chunk.cz) <=
            this.pinnedArea.radius;
        if (!isPinned && dist > unloadRadius) {
          this.unloadChunk(key);
        }
      }

      let camFwdX = 0;
      let camFwdZ = 0;
      let hasFwd = false;
      if (camera) {
        camera.getWorldDirection(_camDirScratch);
        const len = Math.hypot(_camDirScratch.x, _camDirScratch.z);
        if (len > 0.05) {
          camFwdX = _camDirScratch.x / len;
          camFwdZ = _camDirScratch.z / len;
          hasFwd = true;
        }
      }

      this.pendingTasks.length = 0;
      const minCx = Math.floor((playerPos.x - this.farChunkRadius) / CHUNK_SIZE);
      const maxCx = Math.floor((playerPos.x + this.farChunkRadius) / CHUNK_SIZE);
      const minCz = Math.floor((playerPos.z - this.farChunkRadius) / CHUNK_SIZE);
      const maxCz = Math.floor((playerPos.z + this.farChunkRadius) / CHUNK_SIZE);

      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          if (!isChunkInWorldBounds(cx, cz)) continue;
          const dist = distToChunkBox(playerPos.x, playerPos.z, cx, cz);
          if (dist > this.farChunkRadius) continue;

          let desiredLod: ChunkDetailLevel = 'far';
          if (dist <= this.nearChunkRadius) {
            desiredLod = 'near';
          } else if (dist <= this.midChunkRadius) {
            desiredLod = 'mid';
          }

          const key = makeChunkKey(cx, cz);
          const existing = this.loadedChunks.get(key);
          if (existing) {
            // Hysteresis band prevents rapid near<->mid<->far oscillation at boundaries
            const cur = existing.layer.lod;
            if (cur === desiredLod) continue;
            if (cur === 'near' && desiredLod === 'mid' && dist <= this.nearChunkRadius + 24) {
              continue;
            }
            if (cur === 'mid' && desiredLod === 'far' && dist <= this.midChunkRadius + 28) {
              continue;
            }
          }

          let priority = dist;
          if (hasFwd && dist > 1) {
            const centerX = (cx + 0.5) * CHUNK_SIZE - playerPos.x;
            const centerZ = (cz + 0.5) * CHUNK_SIZE - playerPos.z;
            const centerLen = Math.hypot(centerX, centerZ) || 1;
            const dot = (centerX * camFwdX + centerZ * camFwdZ) / centerLen;
            priority -= dot * 95;
          }
          if (desiredLod === 'near') priority -= 60;

          this.pendingTasks.push({
            key,
            cx,
            cz,
            lod: desiredLod,
            priority,
          });
        }
      }

      if (this.pendingTasks.length > 1) {
        this.pendingTasks.sort((a, b) => a.priority - b.priority);
      }
    }

    // Drain queued chunk builds incrementally each frame within time budget
    if (this.pendingTasks.length > 0) {
      const t0 = performance.now();
      let consumed = 0;
      for (let i = 0; i < this.pendingTasks.length; i++) {
        const task = this.pendingTasks[i];
        this.buildOrTransitionChunk(task.cx, task.cz, task.lod);
        consumed++;
        if (performance.now() - t0 >= this.chunkBuildBudgetMs) {
          break;
        }
      }
      if (consumed > 0) {
        this.pendingTasks.splice(0, consumed);
      }
    }

    // Update loaded region ambient animations (throttled when far from region bounds)
    let regIdx = 0;
    for (const chunk of this.loaded.values()) {
      const onUpdate = chunk.built.onUpdate;
      if (!onUpdate) continue;
      const def = REGION_BY_ID.get(chunk.id);
      const distSq = def ? distSqToBounds(playerPos.x, playerPos.z, def.bounds) : 0;
      if (distSq > REGION_UPDATE_FAR_DIST_SQ) {
        const acc = (this.regionUpdateAccum.get(chunk.id) ?? 0) + dt;
        if ((this.frameTick + regIdx) % 4 === 0) {
          onUpdate(acc, this.elapsed);
          this.regionUpdateAccum.set(chunk.id, 0);
        } else {
          this.regionUpdateAccum.set(chunk.id, acc);
        }
      } else {
        const acc = this.regionUpdateAccum.get(chunk.id) ?? 0;
        if (acc > 0) this.regionUpdateAccum.set(chunk.id, 0);
        onUpdate(dt + acc, this.elapsed);
      }
      regIdx++;
    }
  }

  public dispose(): void {
    for (const key of Array.from(this.loadedChunks.keys())) {
      this.unloadChunk(key);
    }
    this.recipeCache.clear();
    this.chunkBuilder.dispose();

    for (const id of Array.from(this.loaded.keys())) {
      this.unloadRegion(id);
    }
  }
}
