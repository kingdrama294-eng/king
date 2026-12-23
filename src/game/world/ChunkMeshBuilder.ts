import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import {
  ChunkBuildingPlacement,
  ChunkDetailLevel,
  ChunkRecipe,
} from './ChunkRecipe';
import {
  createCafeTableSet,
  createChargingStation,
  createDigitalWayfinder,
  createFireHydrant,
  createGlowingPlanter,
  createParkedCar,
  createRobotFoodStall,
  createTrashBin,
  createTrashRobot,
  createVendingKiosk,
  PropBuilderContext,
} from './CityProps';
import { DynamicObjectManager } from './DynamicObjectManager';
import { mergeStaticGroupMeshes } from './GeometryBatcher';
import { NightGlowAnchor } from './NightGlowPool';
import { getTerrainHeight, WATER_SURFACE_Y } from './TerrainHeight';

export interface BuiltChunkLayer {
  lod: ChunkDetailLevel;
  group: THREE.Group;
  colliderIds: string[];
  propIds: string[];
  electricalIds: string[];
  hazardIds: string[];
  glowAnchors: NightGlowAnchor[];
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function isInsideCentralCoreGap(x: number, z: number): boolean {
  return Math.abs(x) <= 293 && Math.abs(z) <= 293;
}

function isInsideLegacyRegionTerrain(x: number, z: number): boolean {
  // Industrial [290..840, -390..260]
  if (x >= 288 && x <= 842 && z >= -392 && z <= 262) return true;
  // Rural [-900..-280, -470..230]
  if (x >= -902 && x <= -278 && z >= -472 && z <= 232) return true;
  // Coastal [-900..-60, 210..900]
  if (x >= -902 && x <= -58 && z >= 208 && z <= 902) return true;
  // Mountain [-580..640, -950..-280]
  if (x >= -582 && x <= 642 && z >= -952 && z <= -278) return true;
  // Desert [110..920, 240..920]
  if (x >= 108 && x <= 922 && z >= 238 && z <= 922) return true;
  return false;
}

function sampleChunkTerrainColor(
  x: number,
  y: number,
  z: number,
  out: THREE.Color,
): void {
  // Neon Commercial District (-1600..-880, -480..480) -> sleek slate pavers
  if (x >= -1620 && x <= -860 && z >= -500 && z <= 500) {
    const checker = ((Math.floor(x / 16) + Math.floor(z / 16)) & 1) === 0;
    out.setHex(checker ? 0x263144 : 0x2d3a50);
    return;
  }

  // Eastside Terraces Suburbs (880..1980, -660..660) -> manicured dark-emerald lawns
  if (x >= 880 && x <= 1980 && z >= -660 && z <= 660) {
    const shade = 0.94 + Math.sin(x * 0.045) * Math.cos(z * 0.045) * 0.06;
    out.setRGB(0.21 * shade, 0.39 * shade, 0.24 * shade);
    return;
  }

  // Coastal sea & sand (x < -100, z > 220)
  if (x < -100 && z > 220) {
    if (y < WATER_SURFACE_Y + 0.15) {
      out.setHex(0x8c7b5c);
    } else if (y < 0.75) {
      out.setHex(0xc8b48a);
    } else {
      out.setHex(0x4b7042);
    }
    return;
  }

  // Northern alpine forest & stone
  if (z < -300) {
    if (y > 24) {
      out.setHex(0x6b7280);
    } else if (y > 10) {
      out.setHex(0x3f5d3e);
    } else {
      out.setHex(0x486b42);
    }
    return;
  }

  // Desert & drylands
  if (x > 120 && z > 240) {
    out.setHex(y > 7 ? 0xb57647 : 0xd2a878);
    return;
  }

  // Rural meadows
  const n = Math.sin(x * 0.04) * Math.cos(z * 0.04) * 0.05;
  out.setRGB(0.26 + n, 0.44 + n, 0.23 + n * 0.5);
}

interface InstanceEntry {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rotY: number;
  rotX?: number;
  color: number;
}

function hashBuildingId(id: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export class ChunkMeshBuilder {
  private readonly unitBox = new THREE.BoxGeometry(1, 1, 1);
  private readonly unitCylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
  private readonly unitCurvedCylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  private readonly unitTaperedTower = new THREE.CylinderGeometry(0.32, 0.54, 1, 4);
  private readonly unitCone = new THREE.ConeGeometry(0.5, 1, 8);
  private readonly unitSphere = new THREE.SphereGeometry(0.5, 9, 7);
  private readonly unitGeoDome = new THREE.SphereGeometry(0.5, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.5);
  private readonly unitPlane = new THREE.PlaneGeometry(1, 1);
  private readonly unitHoloPlane = new THREE.PlaneGeometry(1, 1);

  private readonly tintedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.12,
  });
  private readonly vertexTerrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });
  private readonly emissiveTintMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });
  private readonly seaWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e7490,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 0.75,
    transparent: true,
    opacity: 0.88,
  });

  constructor(
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly dynamicObjects: DynamicObjectManager,
  ) {
    this.unitPlane.rotateX(-Math.PI / 2);
    this.unitTaperedTower.rotateY(Math.PI / 4);
  }

  public buildChunk(recipe: ChunkRecipe, lod: ChunkDetailLevel): BuiltChunkLayer {
    const group = new THREE.Group();
    group.name = `Chunk_${recipe.key}_${lod}`;

    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const colliderIds: string[] = [];
    const propIds: string[] = [];
    const electricalIds: string[] = [];
    const hazardIds: string[] = [];
    const glowAnchors: NightGlowAnchor[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    // 1. Continuous Chunk Terrain Patch (crisp edge stitching via identical grid math)
    const segs = lod === 'near' ? 16 : lod === 'mid' ? 8 : 4;
    const terrainMesh = this.buildTerrainMesh(recipe, segs, trackGeo);
    if (terrainMesh) {
      group.add(terrainMesh);
    }

    // 2. Continuous Outer Coastal Water Slab if needed
    if (recipe.hasCoastalWater) {
      const water = new THREE.Mesh(this.unitPlane, this.seaWaterMat);
      water.position.set(recipe.centerX, WATER_SURFACE_Y, recipe.centerZ);
      water.scale.set(
        recipe.maxX - recipe.minX + 1.0,
        1,
        recipe.maxZ - recipe.minZ + 1.0,
      );
      group.add(water);
    }

    // Collect instanced primitives for fast low-draw-call rendering across LODs
    const boxInstances: InstanceEntry[] = [];
    const roofConeInstances: InstanceEntry[] = [];
    const trunkInstances: InstanceEntry[] = [];
    const canopySphereInstances: InstanceEntry[] = [];
    const emissiveBoxInstances: InstanceEntry[] = [];
    const curvedCylInstances: InstanceEntry[] = [];
    const taperedTowerInstances: InstanceEntry[] = [];
    const domeInstances: InstanceEntry[] = [];
    const windowGridInstances: InstanceEntry[] = [];
    const holoScreenInstances: InstanceEntry[] = [];
    const farSilhouetteInstances: InstanceEntry[] = [];

    // 3. Buildings & Landmarks
    if (lod === 'far') {
      for (const b of recipe.buildings) {
        if (b.kind === 'park_playground' || b.kind === 'street_market') continue;
        farSilhouetteInstances.push({
          x: b.x,
          y: b.y + b.h * 0.5,
          z: b.z,
          sx: b.w,
          sy: b.h,
          sz: b.d,
          rotY: b.rotY,
          color: 0x162238,
        });
        if (b.h >= 10) {
          emissiveBoxInstances.push({
            x: b.x,
            y: b.y + b.h - 0.3,
            z: b.z,
            sx: b.w + 0.3,
            sy: 0.55,
            sz: b.d + 0.3,
            rotY: b.rotY,
            color: b.accentColor,
          });
        }
      }
      for (const t of recipe.trees) {
        canopySphereInstances.push({
          x: t.x,
          y: t.y + 3.8 * t.scale,
          z: t.z,
          sx: 3.4 * t.scale,
          sy: 3.6 * t.scale,
          sz: 3.4 * t.scale,
          rotY: t.rotY,
          color: t.variant === 0 ? 0x3b7238 : t.variant === 1 ? 0x4b8543 : 0x2e5c31,
        });
      }
    } else if (lod === 'mid') {
      for (const b of recipe.buildings) {
        if (b.kind !== 'park_playground' && b.kind !== 'street_market') {
          boxInstances.push({
            x: b.x,
            y: b.y + b.h * 0.5,
            z: b.z,
            sx: b.w,
            sy: b.h,
            sz: b.d,
            rotY: b.rotY,
            color: b.wallColor,
          });
          if (b.kind === 'house_1f' || b.kind === 'house_2f') {
            roofConeInstances.push({
              x: b.x,
              y: b.y + b.h + 1.1,
              z: b.z,
              sx: b.w * 1.18,
              sy: 2.3,
              sz: b.d * 1.18,
              rotY: b.rotY + Math.PI / 4,
              color: b.roofColor,
            });
          } else {
            boxInstances.push({
              x: b.x,
              y: b.y + b.h + 0.35,
              z: b.z,
              sx: b.w + 0.6,
              sy: 0.7,
              sz: b.d + 0.6,
              rotY: b.rotY,
              color: b.accentColor,
            });
          }
          // Keep building collision active at mid range so high-speed flight never clips inside
          const isRot = Math.abs(Math.sin(b.rotY)) > 0.7;
          if (b.kind === 'billboard') {
            const poleId = `chk-pole-${b.id}`;
            const panelId = `chk-panel-${b.id}`;
            this.collision.addCenteredBox(poleId, b.x, b.y, b.z, 0.9, 6.2, 0.9, {
              blockCamera: false,
              tag: 'billboard-pole',
            });
            this.collision.addCenteredBox(
              panelId,
              b.x,
              b.y + 6.2,
              b.z,
              isRot ? 0.9 : b.w,
              4.8,
              isRot ? b.w : 0.9,
              { blockCamera: true, tag: 'billboard' },
            );
            colliderIds.push(poleId, panelId);
          } else {
            const colId = `chk-col-${b.id}`;
            const colD = b.kind === 'school' ? b.d * 0.62 : b.d;
            this.collision.addCenteredBox(
              colId,
              b.x,
              b.y,
              b.z,
              isRot ? colD : b.w,
              b.h,
              isRot ? b.w : colD,
              { blockCamera: true, tag: 'building' },
            );
            colliderIds.push(colId);
          }
        } else {
          // Ground pad for market / park
          boxInstances.push({
            x: b.x,
            y: b.y + 0.06,
            z: b.z,
            sx: b.w,
            sy: 0.12,
            sz: b.d,
            rotY: b.rotY,
            color: b.kind === 'park_playground' ? 0x3b7d42 : 0x94a3b8,
          });
        }
      }
      this.appendTreeInstances(recipe, trunkInstances, canopySphereInstances);
    } else {
      // NEAR LOD: rich architectural meshes, market stalls, playgrounds, yards, props & interactive vehicles
      const detailGroup = new THREE.Group();
      detailGroup.name = 'ChunkDetails';

      for (const b of recipe.buildings) {
        this.buildNearBuilding(
          b,
          detailGroup,
          boxInstances,
          roofConeInstances,
          emissiveBoxInstances,
          curvedCylInstances,
          taperedTowerInstances,
          domeInstances,
          windowGridInstances,
          holoScreenInstances,
          glowAnchors,
          colliderIds,
          trackGeo,
        );
      }

      this.appendTreeInstances(recipe, trunkInstances, canopySphereInstances);

      // Lamps, benches (instanced) + interactive street props (DynamicObjectManager)
      const propCtx: PropBuilderContext = {
        materials: this.materialLib,
        collision: this.collision,
        dynamicObjects: this.dynamicObjects,
        trackGeo,
        trackMat,
      };
      this.collision.setAddCaptureHook((cid) => colliderIds.push(cid));
      this.dynamicObjects.setCaptureHooks(
        (pid) => propIds.push(pid),
        (eid) => electricalIds.push(eid),
        (hid) => hazardIds.push(hid),
      );
      try {
        for (let pIdx = 0; pIdx < recipe.props.length; pIdx++) {
          const p = recipe.props[pIdx];
          if (p.kind === 'lamp') {
            const lampX = p.x + Math.sin(p.rotY) * 0.78;
            const lampY = p.y + 5.5;
            const lampZ = p.z + Math.cos(p.rotY) * 0.78;
            trunkInstances.push({
              x: p.x,
              y: p.y + 2.78,
              z: p.z,
              sx: 0.16,
              sy: 5.56,
              sz: 0.16,
              rotY: p.rotY,
              color: 0x1b243b,
            });
            boxInstances.push({
              x: p.x + Math.sin(p.rotY) * 0.4,
              y: p.y + 5.62,
              z: p.z + Math.cos(p.rotY) * 0.4,
              sx: 0.24,
              sy: 0.1,
              sz: 1.0,
              rotY: p.rotY,
              color: 0xe2e8f0,
            });
            emissiveBoxInstances.push({
              x: lampX,
              y: lampY,
              z: lampZ,
              sx: 0.36,
              sy: 0.1,
              sz: 0.56,
              rotY: p.rotY,
              color: 0x8ef3ff,
            });
            emissiveBoxInstances.push({
              x: p.x,
              y: p.y + 2.4,
              z: p.z,
              sx: 0.2,
              sy: 0.12,
              sz: 0.2,
              rotY: p.rotY,
              color: p.color,
            });
            glowAnchors.push({
              x: lampX,
              y: lampY,
              z: lampZ,
              groundY: p.y,
              colorHex: 0x7ce8ff,
              size: 4.8,
              poolSize: 8.8,
            });
          } else if (p.kind === 'bench') {
            boxInstances.push({
              x: p.x,
              y: p.y + 0.45,
              z: p.z,
              sx: 2.0,
              sy: 0.12,
              sz: 0.58,
              rotY: p.rotY,
              color: 0x1b243b,
            });
            boxInstances.push({
              x: p.x - Math.sin(p.rotY) * 0.24,
              y: p.y + 0.78,
              z: p.z - Math.cos(p.rotY) * 0.24,
              sx: 2.0,
              sy: 0.42,
              sz: 0.1,
              rotY: p.rotY,
              color: 0x25324d,
            });
            emissiveBoxInstances.push({
              x: p.x,
              y: p.y + 0.34,
              z: p.z,
              sx: 1.75,
              sy: 0.06,
              sz: 0.46,
              rotY: p.rotY,
              color: 0x00f0ff,
            });
          } else if (p.kind === 'cafe_table') {
            detailGroup.add(
              createCafeTableSet(
                propCtx,
                p.x,
                p.y,
                p.z,
                p.color,
                `${recipe.key}-cafe-${pIdx}`,
              ),
            );
          } else if (p.kind === 'hydrant') {
            detailGroup.add(
              createFireHydrant(
                propCtx,
                p.x,
                p.y,
                p.z,
                `${recipe.key}-hyd-${pIdx}`,
              ),
            );
          } else if (p.kind === 'trash_bin') {
            detailGroup.add(
              createTrashBin(
                propCtx,
                p.x,
                p.y,
                p.z,
                `${recipe.key}-bin-${pIdx}`,
              ),
            );
          } else if (p.kind === 'charger') {
            detailGroup.add(
              createChargingStation(
                propCtx,
                p.x,
                p.y,
                p.z,
                p.rotY,
                `${recipe.key}-chg-${pIdx}`,
              ),
            );
          } else if (p.kind === 'vending') {
            detailGroup.add(
              createVendingKiosk(
                propCtx,
                p.x,
                p.y,
                p.z,
                p.rotY,
                `${recipe.key}-vend-${pIdx}`,
              ),
            );
          } else if (p.kind === 'trash_robot') {
            detailGroup.add(
              createTrashRobot(
                propCtx,
                p.x,
                p.y,
                p.z,
                p.rotY,
                `${recipe.key}-bot-${pIdx}`,
              ),
            );
          } else if (p.kind === 'glow_planter') {
            detailGroup.add(
              createGlowingPlanter(
                propCtx,
                p.x,
                p.y,
                p.z,
                p.rotY,
                p.color,
                `${recipe.key}-plt-${pIdx}`,
              ),
            );
          } else if (p.kind === 'wayfinder') {
            detailGroup.add(
              createDigitalWayfinder(
                propCtx,
                p.x,
                p.y,
                p.z,
                p.rotY,
                `${recipe.key}-way-${pIdx}`,
              ),
            );
          } else if (p.kind === 'food_stall') {
            detailGroup.add(
              createRobotFoodStall(
                propCtx,
                p.x,
                p.y,
                p.z,
                p.rotY,
                p.color,
                `${recipe.key}-stall-${pIdx}`,
              ),
            );
          }
        }

        // Interactive drivable parked cars inside chunk (driveways & retail bays)
        for (const v of recipe.vehicles) {
          detailGroup.add(
            createParkedCar(
              propCtx,
              v.x,
              v.y,
              v.z,
              v.rotY,
              v.color,
              `chk-car-${v.id}`,
              v.kind,
            ),
          );
        }
      } finally {
        this.collision.setAddCaptureHook(null);
        this.dynamicObjects.setCaptureHooks(null, null, null);
      }

      if (detailGroup.children.length > 0) {
        const skipObjects = new Set<THREE.Object3D>();
        const propSet = new Set(propIds);
        const allProps = this.dynamicObjects.getProps();
        for (let i = 0; i < allProps.length; i++) {
          if (propSet.has(allProps[i].id)) {
            skipObjects.add(allProps[i].mesh);
          }
        }
        mergeStaticGroupMeshes(detailGroup, {
          spatialCellSize: 160,
          trackGeo,
          skipObjects,
        });
        group.add(detailGroup);
      }
    }

    // Flush pooled InstancedMeshes into the chunk group
    this.flushInstancedLayer(group, this.unitBox, this.tintedMat, boxInstances);
    this.flushInstancedLayer(group, this.unitBox, this.materialLib.farSilhouetteMat, farSilhouetteInstances);
    this.flushInstancedLayer(group, this.unitCurvedCylinder, this.tintedMat, curvedCylInstances);
    this.flushInstancedLayer(group, this.unitTaperedTower, this.tintedMat, taperedTowerInstances);
    this.flushInstancedLayer(group, this.unitGeoDome, this.materialLib.glassCurtain, domeInstances);
    this.flushInstancedLayer(group, this.unitCone, this.tintedMat, roofConeInstances);
    this.flushInstancedLayer(group, this.unitCylinder, this.tintedMat, trunkInstances);
    this.flushInstancedLayer(group, this.unitSphere, this.tintedMat, canopySphereInstances);
    this.flushInstancedLayer(group, this.unitBox, this.emissiveTintMat, emissiveBoxInstances);
    this.flushInstancedLayer(group, this.unitHoloPlane, this.materialLib.windowGridMat, windowGridInstances, false);
    this.flushInstancedLayer(group, this.unitHoloPlane, this.materialLib.holoBillboardMat, holoScreenInstances, false);

    return {
      lod,
      group,
      colliderIds,
      propIds,
      electricalIds,
      hazardIds,
      glowAnchors,
      geometries: geos,
      materials: mats,
    };
  }

  public syncTimeOfDay(
    nightGlow: number,
    groundDarken: number,
    blackoutFactor = 0,
  ): void {
    const baseTerrainR = THREE.MathUtils.lerp(1.0, 0.34, groundDarken);
    const baseTerrainG = THREE.MathUtils.lerp(1.0, 0.34, groundDarken);
    const baseTerrainB = THREE.MathUtils.lerp(1.0, 0.45, groundDarken);
    this.vertexTerrainMat.color.setRGB(
      THREE.MathUtils.lerp(baseTerrainR, 0.055, blackoutFactor),
      THREE.MathUtils.lerp(baseTerrainG, 0.06, blackoutFactor),
      THREE.MathUtils.lerp(baseTerrainB, 0.08, blackoutFactor),
    );

    const bScale = THREE.MathUtils.lerp(1.0, 0.72, groundDarken);
    const bBlue = THREE.MathUtils.lerp(1.0, 0.8, groundDarken);
    this.tintedMat.color.setRGB(
      THREE.MathUtils.lerp(bScale, 0.12, blackoutFactor),
      THREE.MathUtils.lerp(bScale, 0.12, blackoutFactor),
      THREE.MathUtils.lerp(bBlue, 0.15, blackoutFactor),
    );
    this.emissiveTintMat.emissiveIntensity = THREE.MathUtils.lerp(
      0.1,
      1.75 + blackoutFactor * 0.55,
      nightGlow,
    );
  }

  private buildTerrainMesh(
    recipe: ChunkRecipe,
    segs: number,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  ): THREE.Mesh | null {
    const w = recipe.maxX - recipe.minX;
    const d = recipe.maxZ - recipe.minZ;
    const cols = segs + 1;
    const vertCount = cols * cols;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const c = new THREE.Color();

    for (let iz = 0; iz <= segs; iz++) {
      const wz = recipe.minZ + (iz / segs) * d;
      for (let ix = 0; ix <= segs; ix++) {
        const wx = recipe.minX + (ix / segs) * w;
        const idx = iz * cols + ix;
        const yOff = isInsideLegacyRegionTerrain(wx, wz) ? -0.14 : -0.02;
        const wy = getTerrainHeight(wx, wz) + yOff;
        positions[idx * 3] = wx;
        positions[idx * 3 + 1] = wy;
        positions[idx * 3 + 2] = wz;
        sampleChunkTerrainColor(wx, wy, wz, c);
        colors[idx * 3] = c.r;
        colors[idx * 3 + 1] = c.g;
        colors[idx * 3 + 2] = c.b;
      }
    }

    const indices: number[] = [];
    for (let iz = 0; iz < segs; iz++) {
      for (let ix = 0; ix < segs; ix++) {
        const qx = recipe.minX + ((ix + 0.5) / segs) * w;
        const qz = recipe.minZ + ((iz + 0.5) / segs) * d;
        // Never overlap Downtown Central [-293..293]² (leaves Garage pit & Metro stairs uncovered!)
        if (isInsideCentralCoreGap(qx, qz)) continue;
        const a = iz * cols + ix;
        const b = a + 1;
        const cIdx = a + cols;
        const dIdx = cIdx + 1;
        indices.push(a, cIdx, b, b, cIdx, dIdx);
      }
    }

    if (indices.length === 0) return null;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    const mesh = new THREE.Mesh(trackGeo(geo), this.vertexTerrainMat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    return mesh;
  }

  private appendTreeInstances(
    recipe: ChunkRecipe,
    trunks: InstanceEntry[],
    canopies: InstanceEntry[],
  ): void {
    for (const t of recipe.trees) {
      const s = t.scale;
      trunks.push({
        x: t.x,
        y: t.y + 1.3 * s,
        z: t.z,
        sx: 0.42 * s,
        sy: 2.6 * s,
        sz: 0.42 * s,
        rotY: t.rotY,
        color: 0x5c4028,
      });
      canopies.push({
        x: t.x,
        y: t.y + 3.55 * s,
        z: t.z,
        sx: 2.9 * s,
        sy: 2.8 * s,
        sz: 2.9 * s,
        rotY: t.rotY,
        color: t.variant === 0 ? 0x3b7238 : t.variant === 1 ? 0x4e8a45 : 0x2e5b30,
      });
    }
  }

  private buildNearBuilding(
    b: ChunkBuildingPlacement,
    detailGroup: THREE.Group,
    boxes: InstanceEntry[],
    cones: InstanceEntry[],
    emissiveBoxes: InstanceEntry[],
    curvedCyls: InstanceEntry[],
    taperedTowers: InstanceEntry[],
    domes: InstanceEntry[],
    windowGrids: InstanceEntry[],
    holoScreens: InstanceEntry[],
    glowAnchors: NightGlowAnchor[],
    colliderIds: string[],
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  ): void {
    const { x, y, z, w, h, d, rotY } = b;
    const isRot = Math.abs(Math.sin(rotY)) > 0.7;
    const fwdX = Math.sin(rotY);
    const fwdZ = Math.cos(rotY);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const styleHash = hashBuildingId(b.id);

    // 1. Specialized Landmark & Regional Archetypes
    if (b.kind === 'stock_exchange') {
      // Meridian Corporate Exchange: dark navy plinth, crisp white fins, glowing cyan data ticker
      boxes.push({ x, y: y + 0.6, z, sx: w + 4, sy: 1.2, sz: d + 4, rotY, color: 0x1b243b });
      boxes.push({ x, y: y + 1.2 + (h - 2) * 0.5, z, sx: w, sy: h - 2, sz: d, rotY, color: 0xf1f5f9 });
      boxes.push({ x, y: y + h + 0.6, z, sx: w + 2.4, sy: 1.8, sz: d + 1.8, rotY, color: 0x0b132b });
      for (let i = -2; i <= 2; i++) {
        const cx = x + rightX * (i * 5.6) + fwdX * (d * 0.5 + 1.4);
        const cz = z + rightZ * (i * 5.6) + fwdZ * (d * 0.5 + 1.4);
        boxes.push({ x: cx, y: y + 1.2 + (h - 3.5) * 0.5, z: cz, sx: 1.35, sy: h - 3.5, sz: 1.35, rotY, color: 0x94a3b8 });
      }
      // Illuminated live market ticker band
      emissiveBoxes.push({
        x: x + fwdX * (d * 0.5 + 0.25),
        y: y + 5.6,
        z: z + fwdZ * (d * 0.5 + 0.25),
        sx: w - 2,
        sy: 1.1,
        sz: 0.4,
        rotY,
        color: 0x00f0ff,
      });
    } else if (b.kind === 'hotel') {
      // Meridian Spire Hotel: navy lobby podium, cyber-cyan glass bands, violet glowing marquee
      boxes.push({ x, y: y + 2.5, z, sx: w + 2, sy: 5, sz: d + 2, rotY, color: 0x12192b });
      boxes.push({ x, y: y + 5 + (h - 5) * 0.5, z, sx: w, sy: h - 5, sz: d, rotY, color: 0x25324d });
      boxes.push({ x, y: y + h + 0.9, z, sx: w * 0.72, sy: 1.8, sz: d * 0.72, rotY, color: 0x0b132b });
      // Entrance canopy & glowing violet marquee
      boxes.push({
        x: x + fwdX * (d * 0.5 + 2.8),
        y: y + 3.8,
        z: z + fwdZ * (d * 0.5 + 2.8),
        sx: 12,
        sy: 0.45,
        sz: 5.5,
        rotY,
        color: 0x1b243b,
      });
      emissiveBoxes.push({
        x: x + fwdX * (d * 0.5 + 5.55),
        y: y + 3.85,
        z: z + fwdZ * (d * 0.5 + 5.55),
        sx: 10.5,
        sy: 0.55,
        sz: 0.22,
        rotY,
        color: 0xa855f7,
      });
      // Illuminated horizontal window ribbons
      for (let f = 8; f < h - 2; f += 4.2) {
        emissiveBoxes.push({
          x,
          y: y + f,
          z,
          sx: w + 0.25,
          sy: 1.25,
          sz: d + 0.25,
          rotY,
          color: 0x7ce8ff,
        });
      }
    } else if (b.kind === 'mall') {
      // Hyperion Galleria Mall: glossy white composite wings + glowing cyan skylight + magenta holo sign
      boxes.push({ x, y: y + h * 0.5, z, sx: w, sy: h, sz: d, rotY, color: 0xf1f5f9 });
      boxes.push({ x, y: y + h + 1.8, z, sx: w * 0.62, sy: 3.6, sz: d * 0.54, rotY, color: 0x00f0ff });
      // Grand portico canopy + magenta neon sign
      boxes.push({
        x: x + fwdX * (d * 0.5 + 3.2),
        y: y + 5.2,
        z: z + fwdZ * (d * 0.5 + 3.2),
        sx: 24,
        sy: 0.55,
        sz: 6.5,
        rotY,
        color: 0x12192b,
      });
      emissiveBoxes.push({
        x: x + fwdX * (d * 0.5 + 0.3),
        y: y + h - 2.4,
        z: z + fwdZ * (d * 0.5 + 0.3),
        sx: 32,
        sy: 1.8,
        sz: 0.5,
        rotY,
        color: 0xff2ec4,
      });
      emissiveBoxes.push({
        x: x + fwdX * (d * 0.5 + 0.15),
        y: y + 2.2,
        z: z + fwdZ * (d * 0.5 + 0.15),
        sx: w - 6,
        sy: 3.2,
        sz: 0.25,
        rotY,
        color: 0x7ce8ff,
      });
      const skyColId = `chk-mall-sky-${b.id}`;
      this.collision.addCenteredBox(
        skyColId,
        x,
        y + h,
        z,
        isRot ? d * 0.54 : w * 0.62,
        3.6,
        isRot ? w * 0.62 : d * 0.54,
        { blockCamera: true, tag: 'building' },
      );
      colliderIds.push(skyColId);
    } else if (b.kind === 'cinema') {
      // HoloPlex Cinema: deep violet-navy shell + magenta holo marquee
      boxes.push({ x, y: y + h * 0.5, z, sx: w, sy: h, sz: d, rotY, color: 0x161b33 });
      boxes.push({ x, y: y + h + 1.2, z, sx: w * 0.55, sy: 2.4, sz: d * 0.65, rotY, color: 0x252d52 });
      emissiveBoxes.push({
        x: x + fwdX * (d * 0.5 + 2.2),
        y: y + 5.5,
        z: z + fwdZ * (d * 0.5 + 2.2),
        sx: 18,
        sy: 2.2,
        sz: 4.2,
        rotY,
        color: 0xff2ec4,
      });
      emissiveBoxes.push({
        x: x + fwdX * (d * 0.5 + 0.2),
        y: y + h - 2.0,
        z: z + fwdZ * (d * 0.5 + 0.2),
        sx: w - 4,
        sy: 0.7,
        sz: 0.3,
        rotY,
        color: 0x00f0ff,
      });
    } else if (b.kind === 'street_market') {
      // Night Market Plaza: sleek dark-slate deck + neon-edged vendor canopy stalls (walkable!)
      boxes.push({ x, y: y + 0.08, z, sx: w, sy: 0.16, sz: d, rotY, color: 0x25324d });
      const stallColors = [0xff2ec4, 0x00f0ff, 0xa855f7, 0x10b981, 0x38bdf8, 0xf97316];
      let sIdx = 0;
      for (let sx = -16; sx <= 16; sx += 11) {
        for (const sz of [-11, 11]) {
          const stX = x + rightX * sx + fwdX * sz;
          const stZ = z + rightZ * sx + fwdZ * sz;
          const col = stallColors[sIdx++ % stallColors.length];
          // Counter table
          boxes.push({ x: stX, y: y + 0.65, z: stZ, sx: 4.8, sy: 0.95, sz: 2.2, rotY, color: 0x92400e });
          // Canopy roof + 4 posts
          boxes.push({ x: stX, y: y + 2.95, z: stZ, sx: 5.4, sy: 0.28, sz: 3.6, rotY, color: col });
          for (const px of [-2.4, 2.4]) {
            for (const pz of [-1.5, 1.5]) {
              boxes.push({
                x: stX + rightX * px + fwdX * pz,
                y: y + 1.55,
                z: stZ + rightZ * px + fwdZ * pz,
                sx: 0.14,
                sy: 2.8,
                sz: 0.14,
                rotY,
                color: 0xe2e8f0,
              });
            }
          }
          const scId = `chk-stall-${b.id}-${sIdx}`;
          this.collision.addCenteredBox(scId, stX, y, stZ, 4.8, 1.1, 2.2, {
            blockCamera: false,
            tag: 'prop',
          });
          colliderIds.push(scId);
        }
      }
      return; // Street market uses per-stall colliders instead of one giant box
    } else if (b.kind === 'school') {
      // Eastside STEM Academy: clean white/navy modular wings + courtyard canopy + cyan clock cupola + sport court
      boxes.push({ x, y: y + 4.2, z, sx: w, sy: 8.4, sz: d * 0.62, rotY, color: 0xe2e8f0 });
      boxes.push({ x, y: y + 8.65, z, sx: w + 1.4, sy: 0.55, sz: d * 0.62 + 1.4, rotY, color: 0x1b243b });
      // Clock/tech cupola
      boxes.push({ x, y: y + 10.6, z, sx: 6.5, sy: 3.6, sz: 6.5, rotY, color: 0xf8fafc });
      cones.push({ x, y: y + 13.8, z, sx: 7.5, sy: 2.8, sz: 7.5, rotY: rotY + Math.PI / 4, color: 0x12192b });
      emissiveBoxes.push({ x, y: y + 10.8, z: z + d * 0.31 + 0.1, sx: 2.2, sy: 2.2, sz: 0.3, rotY, color: 0x7ce8ff });
      // Courtyard sport court in front (+Z)
      boxes.push({ x, y: y + 0.06, z: z + d * 0.45, sx: 26, sy: 0.12, sz: 15, rotY, color: 0x0e7490 });
      boxes.push({ x, y: y + 0.14, z: z + d * 0.45, sx: 22, sy: 0.04, sz: 12, rotY, color: 0x10b981 });
      const colId = `chk-col-${b.id}`;
      this.collision.addCenteredBox(
        colId,
        x,
        y,
        z,
        isRot ? d * 0.62 : w,
        8.6,
        isRot ? w : d * 0.62,
        { blockCamera: true, tag: 'building' },
      );
      colliderIds.push(colId);
      return;
    } else if (b.kind === 'park_playground') {
      // Brookside Park & Playground: lush green pad, gravel path, slide, A-frame swings, gazebo & picnic benches
      boxes.push({ x, y: y + 0.05, z, sx: w, sy: 0.1, sz: d, rotY, color: 0x2f703a });
      boxes.push({ x, y: y + 0.09, z, sx: w * 0.72, sy: 0.06, sz: 3.2, rotY, color: 0xd6d3d1 });
      // Playground mulch pit + slide tower + swing A-frame
      boxes.push({ x: x - 8, y: y + 0.1, z: z - 4, sx: 14, sy: 0.14, sz: 12, rotY, color: 0x92400e });
      boxes.push({ x: x - 11, y: y + 1.8, z: z - 5, sx: 2.6, sy: 3.4, sz: 2.6, rotY, color: 0xf59e0b });
      boxes.push({ x: x - 8.2, y: y + 1.25, z: z - 5, sx: 4.2, sy: 0.35, sz: 1.1, rotY: 0, rotX: 0, color: 0xef4444 });
      // Swing top crossbar & posts
      boxes.push({ x: x + 6, y: y + 2.8, z: z - 5, sx: 5.5, sy: 0.22, sz: 0.22, rotY, color: 0x334155 });
      boxes.push({ x: x + 3.4, y: y + 1.4, z: z - 5, sx: 0.22, sy: 2.8, sz: 0.22, rotY, color: 0x334155 });
      boxes.push({ x: x + 8.6, y: y + 1.4, z: z - 5, sx: 0.22, sy: 2.8, sz: 0.22, rotY, color: 0x334155 });
      // Park Gazebo pavilion
      boxes.push({ x: x + 10, y: y + 0.2, z: z + 8, sx: 6.4, sy: 0.3, sz: 6.4, rotY, color: 0xe2e8f0 });
      cones.push({ x: x + 10, y: y + 4.3, z: z + 8, sx: 7.4, sy: 2.2, sz: 7.4, rotY: Math.PI / 4, color: 0x059669 });
      for (const px of [-2.4, 2.4]) {
        for (const pz of [-2.4, 2.4]) {
          boxes.push({ x: x + 10 + px, y: y + 1.7, z: z + 8 + pz, sx: 0.24, sy: 3.0, sz: 0.24, rotY, color: 0xf8fafc });
        }
      }
      const swingCol = `chk-play-${b.id}`;
      const gazDeck = `chk-gaz-deck-${b.id}`;
      const gazRoof = `chk-gaz-roof-${b.id}`;
      this.collision.addCenteredBox(swingCol, x - 11, y, z - 5, 2.8, 3.4, 2.8, {
        blockCamera: false,
        tag: 'prop',
      });
      this.collision.addCenteredBox(gazDeck, x + 10, y, z + 8, 6.4, 0.35, 6.4, {
        blockCamera: false,
        tag: 'floor',
      });
      this.collision.addCenteredBox(gazRoof, x + 10, y + 3.2, z + 8, 6.4, 2.4, 6.4, {
        blockCamera: true,
        tag: 'prop',
      });
      colliderIds.push(swingCol, gazDeck, gazRoof);
      return;
    } else if (b.kind === 'house_1f' || b.kind === 'house_2f') {
      // Suburban House with lawn yard, pitched roof, chimney, warm lit windows, porch, driveway & white picket fence
      boxes.push({ x, y: y + h * 0.5, z, sx: w, sy: h, sz: d, rotY, color: b.wallColor });
      cones.push({
        x,
        y: y + h + 1.35,
        z,
        sx: w * 1.24,
        sy: 2.7,
        sz: d * 1.24,
        rotY: rotY + Math.PI / 4,
        color: b.roofColor,
      });
      // Chimney & front porch
      boxes.push({
        x: x + rightX * (w * 0.3),
        y: y + h + 1.6,
        z: z + rightZ * (w * 0.3),
        sx: 1.1,
        sy: 2.8,
        sz: 1.1,
        rotY,
        color: 0x991b1b,
      });
      boxes.push({
        x: x + fwdX * (d * 0.5 + 1.2),
        y: y + 0.25,
        z: z + fwdZ * (d * 0.5 + 1.2),
        sx: 4.4,
        sy: 0.5,
        sz: 2.4,
        rotY,
        color: 0xd6d3d1,
      });
      // Cool cyan smart-home window glow + colored entry door
      emissiveBoxes.push({
        x: x + fwdX * (d * 0.5 + 0.08) - rightX * (w * 0.26),
        y: y + 1.9,
        z: z + fwdZ * (d * 0.5 + 0.08) - rightZ * (w * 0.26),
        sx: 1.8,
        sy: 1.3,
        sz: 0.14,
        rotY,
        color: 0xa5f3fc,
      });
      emissiveBoxes.push({
        x: x + fwdX * (d * 0.5 + 0.08) + rightX * (w * 0.26),
        y: y + 1.9,
        z: z + fwdZ * (d * 0.5 + 0.08) + rightZ * (w * 0.26),
        sx: 1.8,
        sy: 1.3,
        sz: 0.14,
        rotY,
        color: 0xa5f3fc,
      });
      boxes.push({
        x: x + fwdX * (d * 0.5 + 0.08),
        y: y + 1.25,
        z: z + fwdZ * (d * 0.5 + 0.08),
        sx: 1.2,
        sy: 2.3,
        sz: 0.16,
        rotY,
        color: b.accentColor,
      });
      if (b.hasDriveway) {
        boxes.push({
          x: x + rightX * 6.8 + fwdX * 5.0,
          y: y + 0.04,
          z: z + rightZ * 6.8 + fwdZ * 5.0,
          sx: 4.6,
          sy: 0.08,
          sz: 12.0,
          rotY,
          color: 0x64748b,
        });
      }
      if (b.hasGardenFence) {
        // White picket fence perimeter along back & sides
        const fenceOffX = w * 0.5 + 3.2;
        const fenceOffZ = d * 0.5 + 3.2;
        boxes.push({
          x: x - fwdX * fenceOffZ,
          y: y + 0.55,
          z: z - fwdZ * fenceOffZ,
          sx: w + 6.4,
          sy: 1.05,
          sz: 0.18,
          rotY,
          color: 0xf8fafc,
        });
        boxes.push({
          x: x - rightX * fenceOffX,
          y: y + 0.55,
          z: z - rightZ * fenceOffX,
          sx: 0.18,
          sy: 1.05,
          sz: d + 6.4,
          rotY,
          color: 0xf8fafc,
        });
      }
      // Smart-home solar panel strip on roof + porch LED trim
      boxes.push({
        x: x - rightX * (w * 0.14),
        y: y + h + 0.9,
        z: z - rightZ * (w * 0.14),
        sx: w * 0.44,
        sy: 0.16,
        sz: d * 0.36,
        rotY,
        color: 0x0ea5e9,
      });
      emissiveBoxes.push({
        x: x + fwdX * (d * 0.5 + 1.25),
        y: y + 0.45,
        z: z + fwdZ * (d * 0.5 + 1.25),
        sx: 4.2,
        sy: 0.08,
        sz: 0.12,
        rotY,
        color: b.accentColor,
      });
    } else if (b.kind === 'billboard') {
      boxes.push({ x, y: y + 3.5, z, sx: 0.7, sy: 7.0, sz: 0.7, rotY, color: 0x1b243b });
      boxes.push({ x, y: y + 8.5, z, sx: w, sy: 4.6, sz: 0.65, rotY, color: 0x0b132b });
      emissiveBoxes.push({
        x,
        y: y + 10.9,
        z,
        sx: w + 0.3,
        sy: 0.22,
        sz: 0.75,
        rotY,
        color: b.accentColor,
      });
      holoScreens.push({
        x: x + fwdX * 0.38,
        y: y + 8.5,
        z: z + fwdZ * 0.38,
        sx: w - 0.7,
        sy: 3.9,
        sz: 1,
        rotY,
        color: 0xffffff,
      });
      holoScreens.push({
        x: x - fwdX * 0.38,
        y: y + 8.5,
        z: z - fwdZ * 0.38,
        sx: w - 0.7,
        sy: 3.9,
        sz: 1,
        rotY: rotY + Math.PI,
        color: 0xffffff,
      });
      const poleId = `chk-pole-${b.id}`;
      const panelId = `chk-panel-${b.id}`;
      this.collision.addCenteredBox(poleId, x, y, z, 0.9, 6.2, 0.9, {
        blockCamera: false,
        tag: 'billboard-pole',
      });
      this.collision.addCenteredBox(
        panelId,
        x,
        y + 6.2,
        z,
        isRot ? 0.9 : w,
        4.8,
        isRot ? w : 0.9,
        { blockCamera: true, tag: 'billboard' },
      );
      colliderIds.push(poleId, panelId);
      return;
    } else {
      // Diversified Sci-Fi Architecture: Tapered, Curved Glass, Twisted Tiers, or Stacked Modules
      const variant = b.kind === 'skyscraper' ? styleHash % 4 : styleHash % 3;
      const podiumH = Math.min(4.2, h * 0.26);

      // Common sleek ground podium + glowing storefront
      boxes.push({ x, y: y + podiumH * 0.5, z, sx: w + 0.8, sy: podiumH, sz: d + 0.8, rotY, color: 0x162238 });
      emissiveBoxes.push({
        x: x + fwdX * (d * 0.5 + 0.44),
        y: y + Math.min(podiumH * 0.48, 1.8),
        z: z + fwdZ * (d * 0.5 + 0.44),
        sx: w * 0.8,
        sy: Math.min(podiumH * 0.65, 2.5),
        sz: 0.16,
        rotY,
        color: 0x8ef3ff,
      });

      const shaftH = Math.max(3.2, h - podiumH);
      if (variant === 0) {
        // Tapered Cyber Tower + window grids + rooftop helipad & spire
        taperedTowers.push({
          x,
          y: y + podiumH + shaftH * 0.5,
          z,
          sx: w * 1.15,
          sy: shaftH,
          sz: d * 1.15,
          rotY,
          color: b.wallColor,
        });
        boxes.push({
          x,
          y: y + h + 0.3,
          z,
          sx: w * 0.68,
          sy: 0.6,
          sz: d * 0.68,
          rotY,
          color: b.roofColor,
        });
        emissiveBoxes.push({
          x,
          y: y + h + 0.68,
          z,
          sx: w * 0.72,
          sy: 0.18,
          sz: d * 0.72,
          rotY,
          color: b.accentColor,
        });
        if (h >= 14) {
          // Vertical corner LED strips + rooftop antenna mast
          boxes.push({ x: x + rightX * (w * 0.2), y: y + h + 3.2, z: z + rightZ * (w * 0.2), sx: 0.28, sy: 5.5, sz: 0.28, rotY, color: 0xe2e8f0 });
          emissiveBoxes.push({ x: x + rightX * (w * 0.2), y: y + h + 6.0, z: z + rightZ * (w * 0.2), sx: 0.36, sy: 0.36, sz: 0.36, rotY, color: 0xff1f3d });
        }
      } else if (variant === 1) {
        // Curved Glass Arcology + horizontal spandrel rings + Geodesic Roof Dome + Holo-Screen
        const radW = w * 0.96;
        const radD = d * 0.96;
        curvedCyls.push({
          x,
          y: y + podiumH + shaftH * 0.5,
          z,
          sx: radW,
          sy: shaftH,
          sz: radD,
          rotY,
          color: 0x25324d,
        });
        for (let ry = podiumH + 4.5; ry < h - 1.5; ry += 5.5) {
          curvedCyls.push({
            x,
            y: y + ry,
            z,
            sx: radW * 1.04,
            sy: 0.38,
            sz: radD * 1.04,
            rotY,
            color: 0xf1f5f9,
          });
        }
        domes.push({
          x,
          y: y + h,
          z,
          sx: radW * 0.74,
          sy: Math.min(7.5, Math.min(w, d) * 0.42),
          sz: radD * 0.74,
          rotY,
          color: 0xffffff,
        });
        emissiveBoxes.push({
          x,
          y: y + h + 0.12,
          z,
          sx: radW * 0.56,
          sy: 0.22,
          sz: radD * 0.56,
          rotY,
          color: b.accentColor,
        });
      } else if (variant === 2) {
        // Twisted Stacked Modules + Vertical Garden Pods + Inter-tier LED rings
        const tiers = 3;
        const tierH = shaftH / tiers;
        for (let t = 0; t < tiers; t++) {
          const shrink = 1 - t * 0.14;
          const tYaw = rotY + t * 0.28;
          const ty = y + podiumH + (t + 0.5) * tierH;
          boxes.push({
            x,
            y: ty,
            z,
            sx: w * shrink,
            sy: tierH - 0.15,
            sz: d * shrink,
            rotY: tYaw,
            color: t % 2 === 0 ? b.wallColor : 0x1b243b,
          });
          emissiveBoxes.push({
            x,
            y: ty + tierH * 0.46,
            z,
            sx: w * shrink + 0.25,
            sy: 0.18,
            sz: d * shrink + 0.25,
            rotY: tYaw,
            color: b.accentColor,
          });
        }
        // Vertical garden terrace strips on front ledge
        boxes.push({
          x: x + fwdX * (d * 0.48),
          y: y + podiumH + 0.42,
          z: z + fwdZ * (d * 0.48),
          sx: w * 0.72,
          sy: 0.7,
          sz: 1.1,
          rotY,
          color: 0x10b981,
        });
      } else {
        // Cantilevered Multi-Block Tower + Sky Garden Deck + Rooftop Holo-Billboard
        const lowerH = shaftH * 0.55;
        const upperH = shaftH * 0.45;
        boxes.push({
          x,
          y: y + podiumH + lowerH * 0.5,
          z,
          sx: w,
          sy: lowerH,
          sz: d,
          rotY,
          color: b.wallColor,
        });
        boxes.push({
          x: x + rightX * (w * 0.12),
          y: y + podiumH + lowerH + upperH * 0.5,
          z: z + rightZ * (w * 0.12),
          sx: w * 0.78,
          sy: upperH,
          sz: d * 0.84,
          rotY,
          color: 0x162238,
        });
        emissiveBoxes.push({
          x: x + rightX * (w * 0.12),
          y: y + h + 0.25,
          z: z + rightZ * (w * 0.12),
          sx: w * 0.8,
          sy: 0.26,
          sz: d * 0.86,
          rotY,
          color: b.accentColor,
        });
      }

      // Dynamic Window Grid overlay on boxy towers (variant >= 2 or commercial mid-rise)
      if (variant >= 2 && h >= 8.5) {
        const gridW = w * 0.82;
        const gridH = Math.max(4, shaftH * 0.86);
        const gridY = y + podiumH + shaftH * 0.5;
        windowGrids.push({
          x: x + fwdX * (d * 0.5 + 0.12),
          y: gridY,
          z: z + fwdZ * (d * 0.5 + 0.12),
          sx: gridW,
          sy: gridH,
          sz: 1,
          rotY,
          color: 0xffffff,
        });
        windowGrids.push({
          x: x - fwdX * (d * 0.5 + 0.12),
          y: gridY,
          z: z - fwdZ * (d * 0.5 + 0.12),
          sx: gridW,
          sy: gridH,
          sz: 1,
          rotY: rotY + Math.PI,
          color: 0xffffff,
        });
      }

      // Animated holographic roof/facade billboard on large buildings
      if (h >= 12) {
        holoScreens.push({
          x: x + fwdX * (d * 0.42 + 0.18),
          y: y + h + 2.2,
          z: z + fwdZ * (d * 0.42 + 0.18),
          sx: Math.min(w * 0.74, 12),
          sy: 3.8,
          sz: 1,
          rotY,
          color: 0xffffff,
        });
      }

      // Neon marquee sign band + subtle night glow sprite anchor
      emissiveBoxes.push({
        x: x + fwdX * (d * 0.5 + 0.25),
        y: y + Math.min(h - 1.2, 4.4),
        z: z + fwdZ * (d * 0.5 + 0.25),
        sx: w * 0.75,
        sy: 0.75,
        sz: 0.35,
        rotY,
        color: b.accentColor,
      });
      glowAnchors.push({
        x: x + fwdX * (d * 0.5 + 0.55),
        y: y + Math.min(h - 1.2, 4.4),
        z: z + fwdZ * (d * 0.5 + 0.55),
        groundY: y,
        colorHex: b.accentColor,
        size: 5.5,
        poolSize: 7.5,
      });
      if (b.kind === 'cafe_bistro' || b.kind === 'food_court') {
        const awningGeo = trackGeo(new THREE.BoxGeometry(w * 0.88, 0.26, 2.6));
        const awMesh = new THREE.Mesh(awningGeo, this.tintedMat);
        awMesh.position.set(
          x + fwdX * (d * 0.5 + 1.25),
          y + 3.4,
          z + fwdZ * (d * 0.5 + 1.25),
        );
        awMesh.rotation.y = rotY;
        detailGroup.add(awMesh);
      }
    }

    const colId = `chk-col-${b.id}`;
    this.collision.addCenteredBox(
      colId,
      x,
      y,
      z,
      isRot ? d : w,
      h,
      isRot ? w : d,
      { blockCamera: true, tag: 'building' },
    );
    colliderIds.push(colId);
  }

  private flushInstancedLayer(
    group: THREE.Group,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    entries: InstanceEntry[],
    useInstanceColor = true,
  ): void {
    if (entries.length === 0) return;
    const inst = new THREE.InstancedMesh(geo, mat, entries.length);
    inst.castShadow = false;
    inst.receiveShadow = true;

    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      _dummy.position.set(e.x, e.y, e.z);
      _dummy.rotation.set(e.rotX ?? 0, e.rotY, 0, 'YXZ');
      _dummy.scale.set(e.sx, e.sy, e.sz);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
      if (useInstanceColor) {
        _color.setHex(e.color);
        inst.setColorAt(i, _color);
      }
    }

    inst.instanceMatrix.needsUpdate = true;
    if (useInstanceColor && inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }

  public dispose(): void {
    this.unitBox.dispose();
    this.unitCylinder.dispose();
    this.unitCurvedCylinder.dispose();
    this.unitTaperedTower.dispose();
    this.unitCone.dispose();
    this.unitSphere.dispose();
    this.unitGeoDome.dispose();
    this.unitPlane.dispose();
    this.unitHoloPlane.dispose();
    this.tintedMat.dispose();
    this.vertexTerrainMat.dispose();
    this.emissiveTintMat.dispose();
    this.seaWaterMat.dispose();
  }
}
