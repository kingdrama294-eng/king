import * as THREE from 'three';
import { ColliderBox, MinimapBuildingRect } from '../types';

export interface MovementResolutionResult {
  isGrounded: boolean;
  groundY: number;
  hitCeiling: boolean;
  collidedHorizontal: boolean;
}

export interface WorldRaycastHit {
  distance: number;
  point: THREE.Vector3;
  colliderId: string;
}

const _rayDir = new THREE.Vector3();

interface InternalCollider extends ColliderBox {
  enabled: boolean;
  isLarge: boolean;
  gMinX: number;
  gMaxX: number;
  gMinZ: number;
  gMaxZ: number;
}

const SPATIAL_CELL_SIZE = 32;
const LARGE_SPAN_THRESHOLD = 48;

function hashGridCell(cx: number, cz: number): number {
  return ((cx + 4096) << 14) ^ (cz + 4096);
}

export interface SubsurfaceZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
}

const WALKABLE_GROUND_TAGS = new Set<string>([
  'sidewalk',
  'plaza',
  'plaza-step',
  'floor',
  'ramp',
  'bridge',
  'overpass',
  'tunnel-floor',
  'tunnel-roof',
  'road',
  'pier',
  'ped-overpass',
  'ped-overpass-step',
  'cul-de-sac-island',
  'roundabout-island',
  'ground',
  'surface',
  'skyway',
  'skyway-deck',
  'skyway-barrier',
  'skyway-tunnel-floor',
  'skyway-tunnel-roof',
  'skyway-tower',
  'skyway-anchor',
  'skyway-vehicle',
  'skyway-collapse-chunk',
]);

const NON_STANDABLE_TAGS = new Set<string>([
  'billboard-pole',
  'streetlight',
  'traffic-signal',
]);

export interface GroundQueryOptions {
  walkableOnly?: boolean;
  ignoreColliderId?: string;
}

export class CollisionWorld {
  private colliders: InternalCollider[] = [];
  private colliderMap = new Map<string, InternalCollider>();
  private grid = new Map<number, Set<InternalCollider>>();
  private largeColliders = new Set<InternalCollider>();
  private queryScratch: InternalCollider[] = [];
  private querySeen = new Set<InternalCollider>();
  private subsurfaceZones: SubsurfaceZone[] = [];
  private baseGroundY = 0;
  private terrainHeightFn: ((x: number, z: number) => number) | null = null;
  private addCaptureHook: ((id: string) => void) | null = null;

  public setBaseGroundY(y: number): void {
    this.baseGroundY = y;
  }

  public setTerrainHeightFn(fn: ((x: number, z: number) => number) | null): void {
    this.terrainHeightFn = fn;
  }

  public setAddCaptureHook(hook: ((id: string) => void) | null): void {
    this.addCaptureHook = hook;
  }

  public addSubsurfaceZone(zone: SubsurfaceZone): void {
    this.subsurfaceZones.push(zone);
  }

  public removeSubsurfaceZone(id: string): void {
    const idx = this.subsurfaceZones.findIndex((z) => z.id === id);
    if (idx >= 0) this.subsurfaceZones.splice(idx, 1);
  }

  public getTerrainY(x: number, z: number): number {
    for (let i = 0; i < this.subsurfaceZones.length; i++) {
      const zone = this.subsurfaceZones[i];
      if (
        x >= zone.minX &&
        x <= zone.maxX &&
        z >= zone.minZ &&
        z <= zone.maxZ
      ) {
        return zone.floorY;
      }
    }
    return this.terrainHeightFn ? this.terrainHeightFn(x, z) : this.baseGroundY;
  }

  private insertIntoSpatialIndex(box: InternalCollider): void {
    const spanX = box.maxX - box.minX;
    const spanZ = box.maxZ - box.minZ;
    if (spanX > LARGE_SPAN_THRESHOLD || spanZ > LARGE_SPAN_THRESHOLD) {
      box.isLarge = true;
      this.largeColliders.add(box);
      return;
    }
    box.isLarge = false;
    const gMinX = Math.floor(box.minX / SPATIAL_CELL_SIZE);
    const gMaxX = Math.floor(box.maxX / SPATIAL_CELL_SIZE);
    const gMinZ = Math.floor(box.minZ / SPATIAL_CELL_SIZE);
    const gMaxZ = Math.floor(box.maxZ / SPATIAL_CELL_SIZE);
    box.gMinX = gMinX;
    box.gMaxX = gMaxX;
    box.gMinZ = gMinZ;
    box.gMaxZ = gMaxZ;
    for (let cx = gMinX; cx <= gMaxX; cx++) {
      for (let cz = gMinZ; cz <= gMaxZ; cz++) {
        const key = hashGridCell(cx, cz);
        let cell = this.grid.get(key);
        if (!cell) {
          cell = new Set();
          this.grid.set(key, cell);
        }
        cell.add(box);
      }
    }
  }

  private removeFromSpatialIndex(box: InternalCollider): void {
    if (box.isLarge) {
      this.largeColliders.delete(box);
      return;
    }
    for (let cx = box.gMinX; cx <= box.gMaxX; cx++) {
      for (let cz = box.gMinZ; cz <= box.gMaxZ; cz++) {
        const key = hashGridCell(cx, cz);
        const cell = this.grid.get(key);
        if (cell) {
          cell.delete(box);
          if (cell.size === 0) {
            this.grid.delete(key);
          }
        }
      }
    }
  }

  private queryAABB(minX: number, maxX: number, minZ: number, maxZ: number): InternalCollider[] {
    const result = this.queryScratch;
    result.length = 0;
    const seen = this.querySeen;
    seen.clear();

    const gMinX = Math.floor(minX / SPATIAL_CELL_SIZE);
    const gMaxX = Math.floor(maxX / SPATIAL_CELL_SIZE);
    const gMinZ = Math.floor(minZ / SPATIAL_CELL_SIZE);
    const gMaxZ = Math.floor(maxZ / SPATIAL_CELL_SIZE);

    for (let cx = gMinX; cx <= gMaxX; cx++) {
      for (let cz = gMinZ; cz <= gMaxZ; cz++) {
        const cell = this.grid.get(hashGridCell(cx, cz));
        if (!cell) continue;
        for (const box of cell) {
          if (!box.enabled || seen.has(box)) continue;
          seen.add(box);
          result.push(box);
        }
      }
    }

    for (const box of this.largeColliders) {
      if (!box.enabled) continue;
      if (box.maxX < minX || box.minX > maxX || box.maxZ < minZ || box.minZ > maxZ) {
        continue;
      }
      result.push(box);
    }

    return result;
  }

  private queryRay(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): InternalCollider[] {
    const endX = origin.x + dir.x * maxDist;
    const endZ = origin.z + dir.z * maxDist;
    const minX = Math.min(origin.x, endX) - 1;
    const maxX = Math.max(origin.x, endX) + 1;
    const minZ = Math.min(origin.z, endZ) - 1;
    const maxZ = Math.max(origin.z, endZ) + 1;

    // For very long rays (fast-travel/lightning scan), fall back cleanly to AABB cell walk
    if (
      Math.floor(maxX / SPATIAL_CELL_SIZE) - Math.floor(minX / SPATIAL_CELL_SIZE) <= 10 &&
      Math.floor(maxZ / SPATIAL_CELL_SIZE) - Math.floor(minZ / SPATIAL_CELL_SIZE) <= 10
    ) {
      return this.queryAABB(minX, maxX, minZ, maxZ);
    }

    // Ray-step along cells for long rays
    const result = this.queryScratch;
    result.length = 0;
    const seen = this.querySeen;
    seen.clear();
    const stepCount = Math.max(2, Math.ceil(maxDist / (SPATIAL_CELL_SIZE * 0.5)));
    for (let s = 0; s <= stepCount; s++) {
      const t = (s / stepCount) * maxDist;
      const sx = origin.x + dir.x * t;
      const sz = origin.z + dir.z * t;
      const gx = Math.floor(sx / SPATIAL_CELL_SIZE);
      const gz = Math.floor(sz / SPATIAL_CELL_SIZE);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const cell = this.grid.get(hashGridCell(gx + ox, gz + oz));
          if (!cell) continue;
          for (const box of cell) {
            if (!box.enabled || seen.has(box)) continue;
            seen.add(box);
            result.push(box);
          }
        }
      }
    }
    for (const box of this.largeColliders) {
      if (!box.enabled) continue;
      if (box.maxX < minX || box.minX > maxX || box.maxZ < minZ || box.minZ > maxZ) {
        continue;
      }
      result.push(box);
    }
    return result;
  }

  public addBox(box: ColliderBox): void {
    if (this.colliderMap.has(box.id)) {
      this.removeBox(box.id);
    }
    const internal: InternalCollider = {
      ...box,
      blockCamera: box.blockCamera ?? true,
      enabled: true,
      isLarge: false,
      gMinX: 0,
      gMaxX: 0,
      gMinZ: 0,
      gMaxZ: 0,
    };
    this.colliders.push(internal);
    this.colliderMap.set(box.id, internal);
    this.insertIntoSpatialIndex(internal);
    this.addCaptureHook?.(box.id);
  }

  public addCenteredBox(
    id: string,
    cx: number,
    baseY: number,
    cz: number,
    width: number,
    height: number,
    depth: number,
    options?: { blockCamera?: boolean; tag?: string; ignoreForGround?: boolean },
  ): void {
    const hw = width * 0.5;
    const hd = depth * 0.5;
    this.addBox({
      id,
      minX: cx - hw,
      maxX: cx + hw,
      minY: baseY,
      maxY: baseY + height,
      minZ: cz - hd,
      maxZ: cz + hd,
      blockCamera: options?.blockCamera ?? true,
      tag: options?.tag,
      ignoreForGround: options?.ignoreForGround,
    });
  }

  /**
   * Adds a Y-axis-oriented box (OBB in XZ, [minY, maxY] in Y) indexed by its
   * tight world-space AABB inside the 32m chunk spatial grid.
   */
  public addOrientedBox(
    id: string,
    cx: number,
    minY: number,
    cz: number,
    halfW: number,
    height: number,
    halfD: number,
    yaw: number,
    options?: { blockCamera?: boolean; tag?: string; ignoreForGround?: boolean },
  ): void {
    const cos = Math.abs(Math.cos(yaw));
    const sin = Math.abs(Math.sin(yaw));
    const extX = halfW * cos + halfD * sin;
    const extZ = halfW * sin + halfD * cos;
    this.addBox({
      id,
      minX: cx - extX,
      maxX: cx + extX,
      minY,
      maxY: minY + height,
      minZ: cz - extZ,
      maxZ: cz + extZ,
      blockCamera: options?.blockCamera ?? true,
      tag: options?.tag,
      ignoreForGround: options?.ignoreForGround,
      yaw,
      cx,
      cz,
      halfW,
      halfD,
    });
  }

  public updateOrientedBox(
    id: string,
    cx: number,
    minY: number,
    cz: number,
    halfW: number,
    height: number,
    halfD: number,
    yaw: number,
  ): void {
    const box = this.colliderMap.get(id);
    if (!box) return;
    const cos = Math.abs(Math.cos(yaw));
    const sin = Math.abs(Math.sin(yaw));
    const extX = halfW * cos + halfD * sin;
    const extZ = halfW * sin + halfD * cos;
    const minX = cx - extX;
    const maxX = cx + extX;
    const minZ = cz - extZ;
    const maxZ = cz + extZ;
    const nextIsLarge = extX * 2 > LARGE_SPAN_THRESHOLD || extZ * 2 > LARGE_SPAN_THRESHOLD;
    const gMinX = Math.floor(minX / SPATIAL_CELL_SIZE);
    const gMaxX = Math.floor(maxX / SPATIAL_CELL_SIZE);
    const gMinZ = Math.floor(minZ / SPATIAL_CELL_SIZE);
    const gMaxZ = Math.floor(maxZ / SPATIAL_CELL_SIZE);

    box.yaw = yaw;
    box.cx = cx;
    box.cz = cz;
    box.halfW = halfW;
    box.halfD = halfD;
    box.minY = minY;
    box.maxY = minY + height;

    if (
      box.isLarge === nextIsLarge &&
      (nextIsLarge ||
        (box.gMinX === gMinX &&
          box.gMaxX === gMaxX &&
          box.gMinZ === gMinZ &&
          box.gMaxZ === gMaxZ))
    ) {
      box.minX = minX;
      box.maxX = maxX;
      box.minZ = minZ;
      box.maxZ = maxZ;
      return;
    }

    this.removeFromSpatialIndex(box);
    box.minX = minX;
    box.maxX = maxX;
    box.minZ = minZ;
    box.maxZ = maxZ;
    this.insertIntoSpatialIndex(box);
  }

  public getColliderBox(id: string): ColliderBox | undefined {
    return this.colliderMap.get(id);
  }

  public translateBox(id: string, dx: number, dz: number): boolean {
    const box = this.colliderMap.get(id);
    if (!box) return false;
    this.removeFromSpatialIndex(box);
    box.minX += dx;
    box.maxX += dx;
    box.minZ += dz;
    box.maxZ += dz;
    if (box.cx !== undefined) box.cx += dx;
    if (box.cz !== undefined) box.cz += dz;
    this.insertIntoSpatialIndex(box);
    return true;
  }

  public getAllColliders(): readonly ColliderBox[] {
    return this.colliders;
  }

  public queryCollidersInRadius(x: number, z: number, radius: number): ColliderBox[] {
    return this.queryAABB(x - radius, x + radius, z - radius, z + radius).slice();
  }

  public setBoxEnabled(id: string, enabled: boolean): void {
    const box = this.colliderMap.get(id);
    if (box) {
      box.enabled = enabled;
    }
  }

  public updateCenteredBox(
    id: string,
    cx: number,
    baseY: number,
    cz: number,
    width: number,
    height: number,
    depth: number,
  ): void {
    const box = this.colliderMap.get(id);
    if (!box) return;
    const hw = width * 0.5;
    const hd = depth * 0.5;
    const minX = cx - hw;
    const maxX = cx + hw;
    const minZ = cz - hd;
    const maxZ = cz + hd;
    const nextIsLarge = width > LARGE_SPAN_THRESHOLD || depth > LARGE_SPAN_THRESHOLD;
    const gMinX = Math.floor(minX / SPATIAL_CELL_SIZE);
    const gMaxX = Math.floor(maxX / SPATIAL_CELL_SIZE);
    const gMinZ = Math.floor(minZ / SPATIAL_CELL_SIZE);
    const gMaxZ = Math.floor(maxZ / SPATIAL_CELL_SIZE);

    if (
      box.isLarge === nextIsLarge &&
      (nextIsLarge ||
        (box.gMinX === gMinX &&
          box.gMaxX === gMaxX &&
          box.gMinZ === gMinZ &&
          box.gMaxZ === gMaxZ))
    ) {
      box.minX = minX;
      box.maxX = maxX;
      box.minY = baseY;
      box.maxY = baseY + height;
      box.minZ = minZ;
      box.maxZ = maxZ;
      return;
    }

    this.removeFromSpatialIndex(box);
    box.minX = minX;
    box.maxX = maxX;
    box.minY = baseY;
    box.maxY = baseY + height;
    box.minZ = cz - hd;
    box.maxZ = cz + hd;
    this.insertIntoSpatialIndex(box);
  }

  public removeBox(id: string): void {
    const box = this.colliderMap.get(id);
    if (!box) return;
    this.colliderMap.delete(id);
    this.removeFromSpatialIndex(box);
    const idx = this.colliders.indexOf(box);
    if (idx >= 0) {
      this.colliders.splice(idx, 1);
    }
  }

  public removeBoxes(ids: readonly string[]): void {
    for (let i = 0; i < ids.length; i++) {
      this.removeBox(ids[i]);
    }
  }

  public getColliderCount(): number {
    return this.colliders.length;
  }

  public clear(): void {
    this.colliders.length = 0;
    this.colliderMap.clear();
    this.grid.clear();
    this.largeColliders.clear();
    this.subsurfaceZones.length = 0;
  }

  /**
   * Computes highest walkable surface beneath a circular footprint
   * at (x, z) whose top is no higher than `maxReachY`.
   */
  public findGroundHeight(
    x: number,
    z: number,
    radius: number,
    maxReachY: number,
    options?: GroundQueryOptions,
  ): number {
    const terrainY = this.getTerrainY(x, z);
    let bestY = terrainY <= maxReachY + 0.55 ? terrainY : -999;
    const footRadius = radius * 0.85;
    const walkableOnly = options?.walkableOnly === true;
    const ignoreColliderId = options?.ignoreColliderId;
    const nearby = this.queryAABB(
      x - footRadius,
      x + footRadius,
      z - footRadius,
      z + footRadius,
    );

    for (let i = 0; i < nearby.length; i++) {
      const box = nearby[i];
      if (!box.enabled || box.ignoreForGround) continue;
      if (ignoreColliderId && box.id === ignoreColliderId) continue;
      if (walkableOnly) {
        if (!box.tag || !WALKABLE_GROUND_TAGS.has(box.tag)) {
          continue;
        }
      } else {
        if (box.tag && NON_STANDABLE_TAGS.has(box.tag)) {
          continue;
        }
        const spanX = box.halfW !== undefined ? box.halfW * 2 : box.maxX - box.minX;
        const spanZ = box.halfD !== undefined ? box.halfD * 2 : box.maxZ - box.minZ;
        if (Math.min(spanX, spanZ) < 0.25 && box.maxY - box.minY > 1.5) {
          continue;
        }
      }
      if (box.maxY > maxReachY || box.maxY <= bestY) {
        continue;
      }
      // Circle vs oriented-or-AABB overlap in XZ
      if (
        box.yaw !== undefined &&
        box.yaw !== 0 &&
        box.cx !== undefined &&
        box.cz !== undefined &&
        box.halfW !== undefined &&
        box.halfD !== undefined
      ) {
        const rx = x - box.cx;
        const rz = z - box.cz;
        const cos = Math.cos(box.yaw);
        const sin = Math.sin(box.yaw);
        const lx = rx * cos - rz * sin;
        const lz = rx * sin + rz * cos;
        const clx = Math.max(-box.halfW, Math.min(lx, box.halfW));
        const clz = Math.max(-box.halfD, Math.min(lz, box.halfD));
        const dx = lx - clx;
        const dz = lz - clz;
        if (dx * dx + dz * dz <= footRadius * footRadius) {
          bestY = box.maxY;
        }
      } else {
        const closestX = Math.max(box.minX, Math.min(x, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
        const dx = x - closestX;
        const dz = z - closestZ;
        if (dx * dx + dz * dz <= footRadius * footRadius) {
          bestY = box.maxY;
        }
      }
    }

    return bestY < -900 ? terrainY : bestY;
  }

  /**
   * Resolves horizontal circle-vs-AABB collisions with smooth wall sliding,
   * automatic step-up for curbs/stairs, and vertical ground/ceiling clamping.
   */
  public resolveCharacter(
    position: THREE.Vector3,
    velocity: THREE.Vector3,
    radius: number,
    height: number,
    stepHeight: number,
    wasGrounded: boolean,
    walkableGroundOnly = false,
  ): MovementResolutionResult {
    let collidedHorizontal = false;
    let hitCeiling = false;

    // 1. Horizontal push-out passes (2 iterations handle corners cleanly)
    const effectiveStepY = position.y + stepHeight;
    const playerTop = position.y + height;
    const nearby = this.queryAABB(
      position.x - radius - 1.0,
      position.x + radius + 1.0,
      position.z - radius - 1.0,
      position.z + radius + 1.0,
    );

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < nearby.length; i++) {
        const box = nearby[i];
        if (!box.enabled) continue;

        // Ignore floor/curb surfaces low enough to step onto
        if (box.maxY <= effectiveStepY) {
          continue;
        }
        // Ignore overhangs strictly above the character's head
        if (box.minY >= playerTop - 0.05) {
          continue;
        }

        // Oriented box push-out in local XZ frame
        if (
          box.yaw !== undefined &&
          box.yaw !== 0 &&
          box.cx !== undefined &&
          box.cz !== undefined &&
          box.halfW !== undefined &&
          box.halfD !== undefined
        ) {
          const rx = position.x - box.cx;
          const rz = position.z - box.cz;
          const cos = Math.cos(box.yaw);
          const sin = Math.sin(box.yaw);
          const lx = rx * cos - rz * sin;
          const lz = rx * sin + rz * cos;
          const clx = Math.max(-box.halfW, Math.min(lx, box.halfW));
          const clz = Math.max(-box.halfD, Math.min(lz, box.halfD));
          const dlx = lx - clx;
          const dlz = lz - clz;
          const dSq = dlx * dlx + dlz * dlz;
          if (dSq < radius * radius) {
            collidedHorizontal = true;
            let nlx = 0;
            let nlz = 0;
            let overlap = 0;
            if (dSq > 1e-8) {
              const dist = Math.sqrt(dSq);
              overlap = radius - dist;
              nlx = dlx / dist;
              nlz = dlz / dist;
            } else {
              const penX = box.halfW - Math.abs(lx);
              const penZ = box.halfD - Math.abs(lz);
              if (penX < penZ) {
                nlx = lx >= 0 ? 1 : -1;
                overlap = penX + radius;
              } else {
                nlz = lz >= 0 ? 1 : -1;
                overlap = penZ + radius;
              }
            }
            const wnx = nlx * cos + nlz * sin;
            const wnz = -nlx * sin + nlz * cos;
            position.x += wnx * overlap;
            position.z += wnz * overlap;
            const vn = velocity.x * wnx + velocity.z * wnz;
            if (vn < 0) {
              velocity.x -= vn * wnx;
              velocity.z -= vn * wnz;
            }
          }
          continue;
        }

        const closestX = Math.max(box.minX, Math.min(position.x, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(position.z, box.maxZ));
        const dx = position.x - closestX;
        const dz = position.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          collidedHorizontal = true;
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const overlap = radius - dist;
            const nx = dx / dist;
            const nz = dz / dist;
            position.x += nx * overlap;
            position.z += nz * overlap;

            // Cancel velocity component pushing into the wall for smooth sliding
            const vn = velocity.x * nx + velocity.z * nz;
            if (vn < 0) {
              velocity.x -= vn * nx;
              velocity.z -= vn * nz;
            }
          } else {
            // Center is inside AABB; push out along minimum penetration axis
            const leftPen = position.x - box.minX;
            const rightPen = box.maxX - position.x;
            const backPen = position.z - box.minZ;
            const frontPen = box.maxZ - position.z;
            const minPen = Math.min(leftPen, rightPen, backPen, frontPen);

            if (minPen === leftPen) {
              position.x = box.minX - radius;
              if (velocity.x > 0) velocity.x = 0;
            } else if (minPen === rightPen) {
              position.x = box.maxX + radius;
              if (velocity.x < 0) velocity.x = 0;
            } else if (minPen === backPen) {
              position.z = box.minZ - radius;
              if (velocity.z > 0) velocity.z = 0;
            } else {
              position.z = box.maxZ + radius;
              if (velocity.z < 0) velocity.z = 0;
            }
          }
        }
      }
    }

    // 2. Ceiling collision check when moving upward
    if (velocity.y > 0) {
      const headY = position.y + height;
      for (let i = 0; i < nearby.length; i++) {
        const box = nearby[i];
        if (!box.enabled) continue;
        if (box.minY < position.y + height * 0.5 || box.minY > headY) {
          continue;
        }
        const closestX = Math.max(box.minX, Math.min(position.x, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(position.z, box.maxZ));
        const dx = position.x - closestX;
        const dz = position.z - closestZ;
        if (dx * dx + dz * dz < radius * radius * 0.8) {
          position.y = box.minY - height;
          velocity.y = 0;
          hitCeiling = true;
          break;
        }
      }
    }

    // 3. Ground & step-up resolution
    const reachOffset = wasGrounded ? stepHeight : 0.08;
    const groundY = this.findGroundHeight(
      position.x,
      position.z,
      radius,
      position.y + reachOffset,
      { walkableOnly: walkableGroundOnly },
    );

    let isGrounded = false;
    if (position.y <= groundY + 0.01 && velocity.y <= 0.1) {
      position.y = groundY;
      velocity.y = 0;
      isGrounded = true;
    } else if (wasGrounded && position.y - groundY <= stepHeight && velocity.y <= 0) {
      // Smoothly follow slight step-downs (e.g., stepping off curb/stairs)
      position.y = groundY;
      velocity.y = 0;
      isGrounded = true;
    }

    return {
      isGrounded,
      groundY,
      hitCeiling,
      collidedHorizontal,
    };
  }

  /**
   * Raycasts from `origin` (character pivot/shoulder) toward `desiredCamPos`
   * to prevent the third-person camera from clipping behind buildings.
   */
  public raycastCamera(
    origin: THREE.Vector3,
    desiredCamPos: THREE.Vector3,
    padding = 0.32,
  ): number {
    _rayDir.subVectors(desiredCamPos, origin);
    const maxDist = _rayDir.length();
    if (maxDist < 0.001) return 0;
    _rayDir.divideScalar(maxDist);

    let closestHit = maxDist;
    const rayBoxes = this.queryRay(origin, _rayDir, maxDist);

    for (let i = 0; i < rayBoxes.length; i++) {
      const box = rayBoxes[i];
      if (!box.enabled || !box.blockCamera) continue;

      const t = this.intersectRayBox(origin, _rayDir, box, closestHit);
      if (t !== null && t < closestHit) {
        closestHit = t;
      }
    }

    return Math.max(0.75, closestHit - padding);
  }

  public raycastWorld(
    origin: THREE.Vector3,
    dirNormalized: THREE.Vector3,
    maxDist: number,
    ignoreId?: string,
  ): WorldRaycastHit | null {
    let closestHit = maxDist;
    let hitId: string | null = null;

    // Terrain & box intersection check
    if (this.terrainHeightFn) {
      // Adaptive raymarch against continuous heightfield
      const steps = Math.max(24, Math.min(64, Math.ceil(maxDist / 2.5)));
      const stepDist = maxDist / steps;
      let prevT = 0;
      let prevDiff = origin.y - this.getTerrainY(origin.x, origin.z);
      for (let s = 1; s <= steps; s++) {
        const t = s * stepDist;
        if (t >= closestHit) break;
        const rx = origin.x + dirNormalized.x * t;
        const ry = origin.y + dirNormalized.y * t;
        const rz = origin.z + dirNormalized.z * t;
        const diff = ry - this.getTerrainY(rx, rz);
        if (prevDiff >= 0 && diff <= 0) {
          const denom = prevDiff - diff;
          const frac = denom > 1e-5 ? prevDiff / denom : 0.5;
          const hitT = prevT + (t - prevT) * frac;
          if (hitT > 0 && hitT < closestHit) {
            closestHit = hitT;
            hitId = '__terrain__';
          }
          break;
        }
        prevT = t;
        prevDiff = diff;
      }
    } else if (dirNormalized.y < -1e-4 && origin.y > this.baseGroundY) {
      const tGround = (this.baseGroundY - origin.y) / dirNormalized.y;
      if (tGround > 0 && tGround < closestHit) {
        closestHit = tGround;
        hitId = '__ground__';
      }
    }

    const rayBoxes = this.queryRay(origin, dirNormalized, closestHit);
    for (let i = 0; i < rayBoxes.length; i++) {
      const box = rayBoxes[i];
      if (!box.enabled || box.id === ignoreId) continue;

      const t = this.intersectRayBox(origin, dirNormalized, box, closestHit);
      if (t !== null && t < closestHit) {
        closestHit = t;
        hitId = box.id;
      }
    }

    if (!hitId) return null;
    return {
      distance: closestHit,
      point: origin.clone().addScaledVector(dirNormalized, closestHit),
      colliderId: hitId,
    };
  }

  /**
   * Resolves a dynamic prop (with base position at bottom-center) against static colliders.
   * Returns true if a significant impact occurred.
   */
  public resolvePropBox(
    position: THREE.Vector3,
    velocity: THREE.Vector3,
    halfW: number,
    height: number,
    halfD: number,
    ignoreId: string,
    restitution = 0.32,
  ): { hit: boolean; grounded: boolean; impactSpeed: number } {
    let hit = false;
    let grounded = false;
    let impactSpeed = 0;

    // Terrain ground height clamp
    const localGroundY = this.getTerrainY(position.x, position.z);
    if (position.y <= localGroundY) {
      if (velocity.y < -1.8) {
        impactSpeed = Math.max(impactSpeed, Math.abs(velocity.y));
        hit = true;
      }
      position.y = localGroundY;
      velocity.y = velocity.y < -2.2 ? -velocity.y * restitution : 0;
      grounded = true;
    }

    const radius = Math.max(halfW, halfD) * 0.85;
    const propBoxes = this.queryAABB(
      position.x - radius - 0.5,
      position.x + radius + 0.5,
      position.z - radius - 0.5,
      position.z + radius + 0.5,
    );

    for (let i = 0; i < propBoxes.length; i++) {
      const box = propBoxes[i];
      if (!box.enabled || box.id === ignoreId) continue;

      const propTop = position.y + height;
      if (propTop <= box.minY || position.y >= box.maxY) continue;

      const closestX = Math.max(box.minX, Math.min(position.x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(position.z, box.maxZ));
      const dx = position.x - closestX;
      const dz = position.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq >= radius * radius) continue;

      // Check if resting/landing on top of this collider
      if (position.y >= box.maxY - 0.35 && velocity.y <= 0.2) {
        if (velocity.y < -1.8) {
          impactSpeed = Math.max(impactSpeed, Math.abs(velocity.y));
          hit = true;
        }
        position.y = box.maxY;
        velocity.y = velocity.y < -2.2 ? -velocity.y * restitution : 0;
        grounded = true;
        continue;
      }

      // Horizontal bounce/push-out
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const overlap = radius - dist;
        const nx = dx / dist;
        const nz = dz / dist;
        position.x += nx * overlap;
        position.z += nz * overlap;

        const vn = velocity.x * nx + velocity.z * nz;
        if (vn < 0) {
          impactSpeed = Math.max(impactSpeed, Math.abs(vn));
          velocity.x -= (1 + restitution) * vn * nx;
          velocity.z -= (1 + restitution) * vn * nz;
          hit = true;
        }
      }
    }

    return { hit, grounded, impactSpeed };
  }

  private intersectRayBox(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    box: ColliderBox,
    maxDist: number,
  ): number | null {
    let tmin = 0;
    let tmax = maxDist;

    // X slab
    if (Math.abs(dir.x) < 1e-6) {
      if (origin.x < box.minX || origin.x > box.maxX) return null;
    } else {
      const invD = 1 / dir.x;
      let t1 = (box.minX - origin.x) * invD;
      let t2 = (box.maxX - origin.x) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    // Y slab
    if (Math.abs(dir.y) < 1e-6) {
      if (origin.y < box.minY || origin.y > box.maxY) return null;
    } else {
      const invD = 1 / dir.y;
      let t1 = (box.minY - origin.y) * invD;
      let t2 = (box.maxY - origin.y) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    // Z slab
    if (Math.abs(dir.z) < 1e-6) {
      if (origin.z < box.minZ || origin.z > box.maxZ) return null;
    } else {
      const invD = 1 / dir.z;
      let t1 = (box.minZ - origin.z) * invD;
      let t2 = (box.maxZ - origin.z) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    return tmin > 0 ? tmin : null;
  }

  public getNearbyBuildingRects(
    cx: number,
    cz: number,
    radius: number,
    out: MinimapBuildingRect[] = [],
  ): MinimapBuildingRect[] {
    out.length = 0;
    const boxes = this.queryAABB(cx - radius, cx + radius, cz - radius, cz + radius);
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (!b.enabled) continue;
      if (b.tag === 'prop' || b.tag === 'vehicle' || b.tag === 'hideout') continue;
      const height = b.maxY - b.minY;
      const spanX = b.maxX - b.minX;
      const spanZ = b.maxZ - b.minZ;
      if (height < 3.8 || spanX > 95 || spanZ > 95 || spanX < 1.8 || spanZ < 1.8) {
        continue;
      }
      out.push({
        minX: b.minX,
        maxX: b.maxX,
        minZ: b.minZ,
        maxZ: b.maxZ,
        height,
      });
    }
    return out;
  }
}
