import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { CollisionWorld } from '../physics/CollisionWorld';
import {
  DataNodeSummary,
  InteractionPromptInfo,
  InteractiveNodeKind,
  RegionId,
  WorldDiscoveryState,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { MERIDIAN_PALETTE } from './MeridianTheme';
import { NightGlowPool } from './NightGlowPool';
import { DoorInteractable } from './RegionBuilderTypes';
import {
  DISCOVERY_LOCATIONS,
  getRegionAtPosition,
  SHARD_SPAWNS,
} from './WorldRegions';

interface ShardEntity {
  id: string;
  name: string;
  kind: InteractiveNodeKind;
  regionId: RegionId;
  pos: THREE.Vector3;
  collected: boolean;
  requiresNote?: string;
  intelNote: string;
  mesh: THREE.Group;
  core: THREE.Mesh;
  ring: THREE.Mesh;
  beam: THREE.Mesh;
  screenMesh?: THREE.Mesh;
}

const EXPLORE_CELL_SIZE = 80;
const DOOR_INTERACT_RADIUS = 3.4;
const NODE_INTERACT_RADIUS = 4.6;
const NODE_AUTO_PICKUP_RADIUS = 2.35;
const NODE_CULL_DIST_SQ = 175 * 175;
const NODE_ANIM_DIST_SQ = 125 * 125;

export class InteractiveWorld {
  public readonly root = new THREE.Group();
  private readonly doors = new Map<string, DoorInteractable>();
  private readonly discoveredSet = new Set<string>(['loc-central-plaza']);
  private readonly exploredCells = new Set<string>();
  private readonly shards: ShardEntity[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private bannerText: string | null = null;
  private bannerTimer = 0;
  private lastRegionId: RegionId = 'central';
  private activePrompt: InteractionPromptInfo | null = null;
  private elapsed = 0;
  private decryptedScreenMat!: THREE.MeshStandardMaterial;
  private onLocationDiscovered?: (locId: string, name: string) => void;
  private onShardCollected?: (
    shardId: string,
    name: string,
    kind: InteractiveNodeKind,
    intelNote: string,
  ) => void;

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly particles: ParticleEffects,
    private readonly sound?: SoundEffects,
  ) {
    this.root.name = 'PhonixWorldInteractables';
    scene.add(this.root);
    this.createExplorationNodes();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private createExplorationNodes(): void {
    // Shared geometries
    const killaCoreGeo = this.trackGeo(new THREE.OctahedronGeometry(0.42, 0));
    const killaCollarGeo = this.trackGeo(new THREE.CylinderGeometry(0.46, 0.58, 0.22, 8));
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.68, 0.032, 6, 22));
    const beamGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.16, 2.5, 8, 1, true));

    const termPedestalGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.94, 0.44));
    const termCollarGeo = this.trackGeo(new THREE.BoxGeometry(0.84, 0.12, 0.6));
    const termScreenGeo = this.trackGeo(new THREE.BoxGeometry(0.62, 0.42, 0.06));
    const termPrismGeo = this.trackGeo(new THREE.OctahedronGeometry(0.24, 0));
    const termRingGeo = this.trackGeo(new THREE.TorusGeometry(0.44, 0.024, 6, 18));

    // Shared materials (Meridian 2030 palette)
    const darkChassisMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: MERIDIAN_PALETTE.charcoalDark,
        roughness: 0.42,
        metalness: 0.62,
      }),
    );

    const killaCoreMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9faff,
        emissive: MERIDIAN_PALETTE.neonCyan,
        emissiveIntensity: 1.75,
        roughness: 0.16,
        metalness: 0.25,
      }),
    );
    const killaRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: MERIDIAN_PALETTE.killaRedNeon,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const killaBeamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: MERIDIAN_PALETTE.neonCyan,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    const resScreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xbefae0,
        emissive: MERIDIAN_PALETTE.neonLime,
        emissiveIntensity: 1.35,
        roughness: 0.2,
        metalness: 0.15,
      }),
    );
    this.decryptedScreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: MERIDIAN_PALETTE.navyPanel,
        emissive: MERIDIAN_PALETTE.neonCyan,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.4,
      }),
    );
    const resCoreMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdcfce7,
        emissive: MERIDIAN_PALETTE.neonLime,
        emissiveIntensity: 1.75,
        roughness: 0.15,
        metalness: 0.25,
      }),
    );
    const resRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: MERIDIAN_PALETTE.neonCyan,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const resBeamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: MERIDIAN_PALETTE.neonLime,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    for (const def of SHARD_SPAWNS) {
      const group = new THREE.Group();
      group.position.set(def.x, def.y, def.z);

      if (def.kind === 'resistance_terminal') {
        const base = new THREE.Mesh(termCollarGeo, darkChassisMat);
        base.position.y = -0.68;
        const pedestal = new THREE.Mesh(termPedestalGeo, darkChassisMat);
        pedestal.position.y = -0.22;
        const screen = new THREE.Mesh(termScreenGeo, resScreenMat);
        screen.position.set(0, 0.28, 0.08);
        screen.rotation.x = -0.45;
        const core = new THREE.Mesh(termPrismGeo, resCoreMat);
        core.position.y = 0.72;
        const ring = new THREE.Mesh(termRingGeo, resRingMat);
        ring.position.y = 0.72;
        ring.rotation.x = Math.PI / 2.5;
        const beam = new THREE.Mesh(beamGeo, resBeamMat);
        beam.position.y = 1.25;

        group.add(base, pedestal, screen, core, ring, beam);
        this.root.add(group);

        this.shards.push({
          id: def.id,
          name: def.name,
          kind: def.kind,
          regionId: def.regionId,
          pos: new THREE.Vector3(def.x, def.y, def.z),
          collected: false,
          requiresNote: def.requiresNote,
          intelNote: def.intelNote,
          mesh: group,
          core,
          ring,
          beam,
          screenMesh: screen,
        });
      } else {
        const collar = new THREE.Mesh(killaCollarGeo, darkChassisMat);
        collar.position.y = -0.48;
        const core = new THREE.Mesh(killaCoreGeo, killaCoreMat);
        core.position.y = 0.12;
        const ring = new THREE.Mesh(ringGeo, killaRingMat);
        ring.position.y = 0.12;
        ring.rotation.x = Math.PI / 2.6;
        const beam = new THREE.Mesh(beamGeo, killaBeamMat);
        beam.position.y = 1.05;

        group.add(collar, core, ring, beam);
        this.root.add(group);

        this.shards.push({
          id: def.id,
          name: def.name,
          kind: def.kind,
          regionId: def.regionId,
          pos: new THREE.Vector3(def.x, def.y, def.z),
          collected: false,
          requiresNote: def.requiresNote,
          intelNote: def.intelNote,
          mesh: group,
          core,
          ring,
          beam,
        });
      }
    }
  }

  public registerDoor(door: DoorInteractable): void {
    this.doors.set(door.id, door);
  }

  public unregisterDoor(id: string): void {
    this.doors.delete(id);
  }

  public getNearestDoor(playerPos: THREE.Vector3): DoorInteractable | null {
    let best: DoorInteractable | null = null;
    let bestDistSq = DOOR_INTERACT_RADIUS * DOOR_INTERACT_RADIUS;
    for (const door of this.doors.values()) {
      const dx = playerPos.x - door.worldX;
      const dy = playerPos.y - door.worldY;
      const dz = playerPos.z - door.worldZ;
      if (Math.abs(dy) > 2.8) continue;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = door;
      }
    }
    return best;
  }

  private getNearestInteractableNode(playerPos: THREE.Vector3): ShardEntity | null {
    let best: ShardEntity | null = null;
    let bestDistSq = NODE_INTERACT_RADIUS * NODE_INTERACT_RADIUS;
    for (let i = 0; i < this.shards.length; i++) {
      const shard = this.shards[i];
      if (shard.collected) continue;
      const dx = playerPos.x - shard.pos.x;
      const dy = playerPos.y + 1.0 - shard.pos.y;
      const dz = playerPos.z - shard.pos.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = shard;
      }
    }
    return best;
  }

  private collectNode(shard: ShardEntity): void {
    if (shard.collected) return;
    shard.collected = true;
    shard.core.visible = false;
    shard.ring.visible = false;
    shard.beam.visible = false;

    if (shard.kind === 'resistance_terminal' && shard.screenMesh) {
      shard.screenMesh.material = this.decryptedScreenMat;
    } else {
      shard.mesh.visible = false;
    }

    const burstHex =
      shard.kind === 'resistance_terminal'
        ? MERIDIAN_PALETTE.neonLime
        : MERIDIAN_PALETTE.neonCyan;
    const waveHex =
      shard.kind === 'resistance_terminal'
        ? MERIDIAN_PALETTE.neonCyan
        : MERIDIAN_PALETTE.killaRedNeon;

    this.particles.emitBurst(shard.pos, 26, burstHex, 8.2, 0.58, 2.0, 2.5);
    this.particles.spawnShockwave(shard.pos, waveHex, 0.45, 4.4, 0.38);

    if (shard.kind === 'resistance_terminal') {
      this.sound?.playTelekinesisLift();
    } else {
      this.sound?.playFlightTakeoff();
    }

    const actionWord =
      shard.kind === 'resistance_terminal' ? 'Synced Terminal' : 'Decrypted Node';
    this.showBanner(
      `${actionWord}: ${shard.name} (${this.getShardsCollected()}/${this.shards.length}) · ${shard.intelNote}`,
      4.6,
    );
    this.onShardCollected?.(shard.id, shard.name, shard.kind, shard.intelNote);
  }

  public tryInteract(playerPos: THREE.Vector3): boolean {
    const door = this.getNearestDoor(playerPos);
    if (door) {
      door.isOpen = !door.isOpen;
      this.collision.setBoxEnabled(door.colliderId, !door.isOpen);
      this.sound?.playGuardDeflect();
      this.showBanner(`${door.label}: ${door.isOpen ? 'Opened' : 'Closed'}`, 2.2);
      return true;
    }

    const node = this.getNearestInteractableNode(playerPos);
    if (node) {
      this.collectNode(node);
      return true;
    }

    return false;
  }

  public showBanner(text: string, duration = 3.6): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  public setRewardCallbacks(callbacks: {
    onLocationDiscovered?: (locId: string, name: string) => void;
    onShardCollected?: (
      shardId: string,
      name: string,
      kind: InteractiveNodeKind,
      intelNote: string,
    ) => void;
  }): void {
    this.onLocationDiscovered = callbacks.onLocationDiscovered;
    this.onShardCollected = callbacks.onShardCollected;
  }

  public markDiscovered(locId: string): void {
    if (this.discoveredSet.has(locId)) return;
    const def = DISCOVERY_LOCATIONS.find((l) => l.id === locId);
    if (!def) return;
    this.discoveredSet.add(locId);
    this.showBanner(`Discovered Sector Site: ${def.name}`, 4.2);
    this.sound?.playTelekinesisLift();
    this.onLocationDiscovered?.(locId, def.name);
  }

  public isDiscovered(locId: string): boolean {
    return this.discoveredSet.has(locId);
  }

  public getDiscoveryStates(): WorldDiscoveryState[] {
    return DISCOVERY_LOCATIONS.map((l) => ({
      id: l.id,
      name: l.name,
      regionId: l.regionId,
      category: l.category,
      x: l.x,
      y: l.y,
      z: l.z,
      discovered: this.discoveredSet.has(l.id),
    }));
  }

  public getNodeSummaries(): DataNodeSummary[] {
    return this.shards.map((s) => ({
      id: s.id,
      name: s.name,
      kind: s.kind,
      regionId: s.regionId,
      x: s.pos.x,
      y: s.pos.y,
      z: s.pos.z,
      collected: s.collected,
      requiresNote: s.requiresNote,
      intelNote: s.intelNote,
    }));
  }

  public getShardsCollected(): number {
    let c = 0;
    for (let i = 0; i < this.shards.length; i++) {
      if (this.shards[i].collected) c++;
    }
    return c;
  }

  public getTotalShards(): number {
    return this.shards.length;
  }

  public getExploredCells(): string[] {
    return Array.from(this.exploredCells);
  }

  public getActivePrompt(): InteractionPromptInfo | null {
    return this.activePrompt;
  }

  public getRecentBanner(): string | null {
    return this.bannerTimer > 0 ? this.bannerText : null;
  }

  public submitNightGlowAnchors(pool: NightGlowPool): void {
    for (let i = 0; i < this.shards.length; i++) {
      const shard = this.shards[i];
      if (!shard.mesh.visible || shard.collected) continue;
      const glowColor =
        shard.kind === 'resistance_terminal'
          ? MERIDIAN_PALETTE.neonLime
          : MERIDIAN_PALETTE.neonCyan;
      pool.submitAnchor(
        shard.pos.x,
        shard.pos.y + 0.45,
        shard.pos.z,
        shard.pos.y - 0.65,
        glowColor,
        4.4,
        5.5,
      );
    }
  }

  public update(dt: number, playerPos: THREE.Vector3): void {
    this.elapsed += dt;
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    }

    // 1. Track Region Transition Banner
    const region = getRegionAtPosition(playerPos.x, playerPos.z);
    if (region.id !== this.lastRegionId) {
      this.lastRegionId = region.id;
      this.showBanner(`Entering ${region.name} · ${region.subtitle}`, 4.0);
    }

    // 2. Fog-of-War Exploration Cells (~160m circular brush around player)
    const cx = Math.floor(playerPos.x / EXPLORE_CELL_SIZE);
    const cz = Math.floor(playerPos.z / EXPLORE_CELL_SIZE);
    for (let ox = -2; ox <= 2; ox++) {
      for (let oz = -2; oz <= 2; oz++) {
        if (ox * ox + oz * oz <= 4) {
          this.exploredCells.add(`${cx + ox},${cz + oz}`);
        }
      }
    }

    // 3. Landmark Discovery Check
    for (let i = 0; i < DISCOVERY_LOCATIONS.length; i++) {
      const loc = DISCOVERY_LOCATIONS[i];
      if (this.discoveredSet.has(loc.id)) continue;
      const dx = playerPos.x - loc.x;
      const dy = playerPos.y - loc.y;
      const dz = playerPos.z - loc.z;
      const d = Math.hypot(dx, dz);
      if (d <= loc.discoverRadius && Math.abs(dy) <= 32) {
        this.markDiscovered(loc.id);
      }
    }

    // 4. Animate Doors & compute nearby interaction prompt (doors take priority, then nodes/terminals)
    for (const door of this.doors.values()) {
      const targetAngle = door.isOpen ? door.openAngle : door.closedAngle;
      door.currentAngle = THREE.MathUtils.damp(
        door.currentAngle,
        targetAngle,
        12,
        dt,
      );
      door.hingeGroup.rotation.y = door.currentAngle;
    }

    const nearestDoor = this.getNearestDoor(playerPos);
    if (nearestDoor) {
      this.activePrompt = {
        id: nearestDoor.id,
        label: `E · ${nearestDoor.isOpen ? 'Close' : 'Open'} ${nearestDoor.label}`,
      };
    } else {
      const nearestNode = this.getNearestInteractableNode(playerPos);
      if (nearestNode) {
        this.activePrompt = {
          id: nearestNode.id,
          label:
            nearestNode.kind === 'resistance_terminal'
              ? `E · Sync ${nearestNode.name}`
              : `E · Hack ${nearestNode.name}`,
          sublabel: nearestNode.intelNote,
        };
      } else {
        this.activePrompt = null;
      }
    }

    // 5. Distance-culled animation & fly-through auto-pickup for Data-Nodes / Resistance Terminals
    for (let i = 0; i < this.shards.length; i++) {
      const shard = this.shards[i];
      const dx = playerPos.x - shard.pos.x;
      const dy = playerPos.y + 1.0 - shard.pos.y;
      const dz = playerPos.z - shard.pos.z;
      const dSq = dx * dx + dy * dy + dz * dz;

      if (dSq > NODE_CULL_DIST_SQ) {
        shard.mesh.visible = false;
        continue;
      }

      if (shard.collected) {
        // Keep resistance terminal console kiosk visible nearby after sync
        shard.mesh.visible = shard.kind === 'resistance_terminal';
        continue;
      }

      shard.mesh.visible = true;
      if (dSq <= NODE_ANIM_DIST_SQ) {
        const bob = Math.sin(this.elapsed * 2.4 + i) * 0.14;
        shard.core.position.y =
          (shard.kind === 'resistance_terminal' ? 0.72 : 0.12) + bob;
        shard.core.rotation.y += dt * 1.45;
        shard.ring.position.y = shard.core.position.y;
        shard.ring.rotation.z += dt * 2.1;
      }

      if (dSq <= NODE_AUTO_PICKUP_RADIUS * NODE_AUTO_PICKUP_RADIUS) {
        this.collectNode(shard);
      }
    }
  }

  public dispose(): void {
    this.doors.clear();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}

