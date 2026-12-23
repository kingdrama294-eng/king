import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import { EnemyClass, RegionId } from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { DynamicObjectManager } from './DynamicObjectManager';
import { getTerrainHeight } from './TerrainHeight';

export interface DoorInteractable {
  id: string;
  label: string;
  hingeGroup: THREE.Group;
  colliderId: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  closedAngle: number;
  openAngle: number;
  isOpen: boolean;
  currentAngle: number;
}

export interface RegionNpcSpec {
  id: string;
  x: number;
  z: number;
  yaw: number;
  role: 'walker' | 'talker' | 'sitter' | 'phone' | 'commuter';
  walkSpeed?: number;
  waypoints?: { x: number; z: number }[];
}

export interface RegionTrafficRouteSpec {
  id: string;
  waypoints: { x: number; y?: number; z: number }[];
  vehicles: {
    kind: 'sedan' | 'coupe' | 'van' | 'suv' | 'bus' | 'truck';
    color: number;
    maxSpeed: number;
    wpStart: number;
  }[];
}

export interface RegionEncounterZoneSpec {
  id: string;
  label: string;
  center: { x: number; y: number; z: number };
  patrolPoints: { x: number; y: number; z: number }[];
  composition: EnemyClass[];
  respawnInterval: number;
}

export interface RegionBuildContext {
  materials: MaterialLibrary;
  collision: CollisionWorld;
  dynamicObjects: DynamicObjectManager;
  particles: ParticleEffects;
  registerDoor: (door: DoorInteractable) => void;
  trackCollider: (id: string) => void;
  trackProp: (id: string) => void;
  trackElectrical: (id: string) => void;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
}

export interface BuiltRegionContent {
  id: RegionId;
  group: THREE.Group;
  colliderIds: string[];
  propIds: string[];
  electricalIds: string[];
  doorIds: string[];
  subsurfaceZoneIds: string[];
  npcSpecs: RegionNpcSpec[];
  trafficRoutes: RegionTrafficRouteSpec[];
  encounterZones: RegionEncounterZoneSpec[];
  onUpdate?: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

/**
 * Generates a heightfield terrain mesh patch over [minX..maxX] x [minZ..maxZ]
 * with procedural vertex coloring driven by altitude, moisture/biome, and slope.
 */
export function createTerrainPatch(
  ctx: RegionBuildContext,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  segX: number,
  segZ: number,
  colorSampler: (x: number, y: number, z: number, out: THREE.Color) => void,
  yOffset = -0.02,
): THREE.Mesh {
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;

  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const lx = posAttr.getX(i);
    const lz = posAttr.getZ(i);
    const wx = cx + lx;
    const wz = cz + lz;
    const wy = getTerrainHeight(wx, wz) + yOffset;
    posAttr.setY(i, wy);

    colorSampler(wx, wy, wz, c);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(ctx.trackGeo(geo), ctx.materials.vertexTerrain);
  mesh.position.set(cx, 0, cz);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Helper to place a solid static building/structure with synchronized collider tracking.
 */
export function addStaticBoxCollider(
  ctx: RegionBuildContext,
  id: string,
  cx: number,
  baseY: number,
  cz: number,
  width: number,
  height: number,
  depth: number,
  options?: { blockCamera?: boolean; tag?: string },
): void {
  ctx.collision.addCenteredBox(id, cx, baseY, cz, width, height, depth, options);
  ctx.trackCollider(id);
}

/**
 * Reusable hinged interactive door prefab anchored at doorway frame.
 * Pressing E swings the leaf 95 degrees and toggles its doorway collider.
 */
export function createHingedDoor(
  ctx: RegionBuildContext,
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  doorColorHex = 0x7c2d12,
): THREE.Group {
  const frameGroup = new THREE.Group();
  frameGroup.position.set(x, y, z);
  frameGroup.rotation.y = rotY;

  const jambGeo = ctx.trackGeo(new THREE.BoxGeometry(0.16, 2.55, 0.28));
  const leftJamb = new THREE.Mesh(jambGeo, ctx.materials.darkSteel);
  leftJamb.position.set(-0.78, 1.275, 0);
  const rightJamb = new THREE.Mesh(jambGeo, ctx.materials.darkSteel);
  rightJamb.position.set(0.78, 1.275, 0);
  const lintel = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.72, 0.22, 0.3)),
    ctx.materials.darkSteel,
  );
  lintel.position.set(0, 2.55, 0);
  const threshold = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.56, 0.04, 0.32)),
    ctx.materials.brushedAluminum,
  );
  threshold.position.set(0, 0.02, 0);
  frameGroup.add(leftJamb, rightJamb, lintel, threshold);

  const hingeGroup = new THREE.Group();
  hingeGroup.userData.noMerge = true;
  hingeGroup.position.set(-0.68, 0, 0);
  frameGroup.add(hingeGroup);

  const leafMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: doorColorHex,
      roughness: 0.48,
      metalness: 0.22,
    }),
  );
  const leaf = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.36, 2.4, 0.12)),
    leafMat,
  );
  leaf.position.set(0.68, 1.22, 0);
  leaf.castShadow = true;
  hingeGroup.add(leaf);

  const upperWindow = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.84, 0.88, 0.14)),
    ctx.materials.interiorWarmGlow,
  );
  upperWindow.position.set(0.68, 1.72, 0);
  hingeGroup.add(upperWindow);

  const kickplate = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.28, 0.24, 0.14)),
    ctx.materials.brushedAluminum,
  );
  kickplate.position.set(0.68, 0.16, 0);
  hingeGroup.add(kickplate);

  const handle = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.08, 0.24, 0.2)),
    ctx.materials.brushedAluminum,
  );
  handle.position.set(1.2, 1.05, 0);
  hingeGroup.add(handle);

  const colliderId = `door-col-${id}`;
  const isRot = Math.abs(Math.sin(rotY)) > 0.7;
  addStaticBoxCollider(
    ctx,
    colliderId,
    x,
    y,
    z,
    isRot ? 0.25 : 1.45,
    2.5,
    isRot ? 1.45 : 0.25,
    { blockCamera: false, tag: 'door' },
  );

  ctx.registerDoor({
    id,
    label,
    hingeGroup,
    colliderId,
    worldX: x,
    worldY: y,
    worldZ: z,
    closedAngle: 0,
    openAngle: Math.PI * 0.54,
    isOpen: false,
    currentAngle: 0,
  });

  return frameGroup;
}
