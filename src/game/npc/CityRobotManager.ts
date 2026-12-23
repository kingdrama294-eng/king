import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';
import { MERIDIAN_PALETTE } from '../world/MeridianTheme';
import { NightGlowPool } from '../world/NightGlowPool';

export type CityRobotKind = 'courier' | 'cleaner' | 'cyber_k9';

interface RobotWaypoint {
  x: number;
  z: number;
}

interface CityRobotSlot {
  id: string;
  kind: CityRobotKind;
  waypoints: RobotWaypoint[];
  wpIndex: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  phase: number;
  lastProbeX: number;
  lastProbeZ: number;
  probedY: number;
}

const ROBOT_SPECS: {
  id: string;
  kind: CityRobotKind;
  speed: number;
  phase: number;
  waypoints: RobotWaypoint[];
}[] = [
  // 0: Founders Plaza Delivery Courier
  {
    id: 'bot-courier-plaza-1',
    kind: 'courier',
    speed: 2.6,
    phase: 0.2,
    waypoints: [
      { x: 18, z: 22 },
      { x: -18, z: 22 },
      { x: -24, z: -18 },
      { x: 18, z: -18 },
    ],
  },
  // 1: KILLA Plaza Sweeper
  {
    id: 'bot-cleaner-plaza-1',
    kind: 'cleaner',
    speed: 1.9,
    phase: 1.1,
    waypoints: [
      { x: -16, z: 10 },
      { x: 16, z: 10 },
      { x: 16, z: -10 },
      { x: -16, z: -10 },
    ],
  },
  // 2: KILLA Cyber-K9 Plaza Guard
  {
    id: 'bot-k9-killa-1',
    kind: 'cyber_k9',
    speed: 3.1,
    phase: 0.7,
    waypoints: [
      { x: -28, z: 8 },
      { x: 28, z: 8 },
      { x: 28, z: -26 },
      { x: -28, z: -26 },
    ],
  },
  // 3: Midtown Holo-Market Courier
  {
    id: 'bot-courier-midtown-2',
    kind: 'courier',
    speed: 2.8,
    phase: 2.0,
    waypoints: [
      { x: 18, z: -96 },
      { x: 64, z: -96 },
      { x: 64, z: -148 },
      { x: 18, z: -148 },
    ],
  },
  // 4: Eastgate Terminal Cleaner
  {
    id: 'bot-cleaner-metro-2',
    kind: 'cleaner',
    speed: 1.85,
    phase: 2.9,
    waypoints: [
      { x: 86, z: -26 },
      { x: 112, z: -26 },
      { x: 112, z: -56 },
      { x: 86, z: -56 },
    ],
  },
  // 5: Lowell Sector Cyber-K9
  {
    id: 'bot-k9-lowell-2',
    kind: 'cyber_k9',
    speed: 2.95,
    phase: 3.4,
    waypoints: [
      { x: -95, z: 22 },
      { x: -124, z: 22 },
      { x: -124, z: 68 },
      { x: -95, z: 68 },
    ],
  },
  // 6: Bio-Med Promenade Courier
  {
    id: 'bot-courier-biomed-3',
    kind: 'courier',
    speed: 2.5,
    phase: 1.7,
    waypoints: [
      { x: 126, z: -116 },
      { x: 174, z: -116 },
      { x: 174, z: -168 },
      { x: 126, z: -168 },
    ],
  },
  // 7: Commercial West Galleria Courier
  {
    id: 'bot-courier-comm-4',
    kind: 'courier',
    speed: 2.75,
    phase: 4.0,
    waypoints: [
      { x: -1015, z: -32 },
      { x: -1085, z: -32 },
      { x: -1085, z: 42 },
      { x: -1015, z: 42 },
    ],
  },
  // 8: Commercial Food Court Sweeper
  {
    id: 'bot-cleaner-comm-3',
    kind: 'cleaner',
    speed: 1.9,
    phase: 4.9,
    waypoints: [
      { x: -1055, z: 140 },
      { x: -1105, z: 140 },
      { x: -1105, z: 192 },
      { x: -1055, z: 192 },
    ],
  },
  // 9: Apex Corporate Quarter K9
  {
    id: 'bot-k9-apex-3',
    kind: 'cyber_k9',
    speed: 3.0,
    phase: 5.3,
    waypoints: [
      { x: -118, z: -118 },
      { x: -176, z: -118 },
      { x: -176, z: -182 },
      { x: -118, z: -182 },
    ],
  },
  // 10: Harbor Holo-Pier Sweeper
  {
    id: 'bot-cleaner-harbor-4',
    kind: 'cleaner',
    speed: 1.8,
    phase: 2.4,
    waypoints: [
      { x: -378, z: 492 },
      { x: -412, z: 492 },
      { x: -412, z: 542 },
      { x: -378, z: 542 },
    ],
  },
  // 11: Meridian Tech Quad Courier
  {
    id: 'bot-courier-univ-5',
    kind: 'courier',
    speed: 2.7,
    phase: 3.8,
    waypoints: [
      { x: 86, z: 118 },
      { x: 142, z: 118 },
      { x: 142, z: 174 },
      { x: 86, z: 174 },
    ],
  },
  // 12: Oakwood Suburbs Companion K9
  {
    id: 'bot-k9-suburbs-4',
    kind: 'cyber_k9',
    speed: 2.8,
    phase: 0.9,
    waypoints: [
      { x: 1380, z: 96 },
      { x: 1455, z: 96 },
      { x: 1455, z: 155 },
      { x: 1380, z: 155 },
    ],
  },
  // 13: Industrial Freight Courier
  {
    id: 'bot-courier-ind-6',
    kind: 'courier',
    speed: 2.6,
    phase: 5.6,
    waypoints: [
      { x: 408, z: -48 },
      { x: 472, z: -48 },
      { x: 472, z: 14 },
      { x: 408, z: 14 },
    ],
  },
];

const COL_BODY_COURIER = new THREE.Color(0xeef4fc);
const COL_BODY_CLEANER = new THREE.Color(0x334155);
const COL_BODY_K9 = new THREE.Color(0x0b1526);

const COL_ACCENT_COURIER = new THREE.Color(MERIDIAN_PALETTE.neonOrange);
const COL_ACCENT_CLEANER = new THREE.Color(MERIDIAN_PALETTE.neonCyan);
const COL_ACCENT_K9 = new THREE.Color(MERIDIAN_PALETTE.killaRedNeon);

const COL_OPTIC_COURIER = new THREE.Color(MERIDIAN_PALETTE.neonCyan);
const COL_OPTIC_CLEANER = new THREE.Color(MERIDIAN_PALETTE.neonAmber);
const COL_OPTIC_K9 = new THREE.Color(MERIDIAN_PALETTE.killaRedNeon);

const _dummy = new THREE.Object3D();
const _projScreen = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _cullSphere = new THREE.Sphere();

/**
 * Instanced 2030 Meridian City Autonomous Utility & Companion Robots:
 * - Delivery Courier Bots gliding along sidewalks
 * - Hover Sanitization Sweepers on plazas & piers
 * - Cyber-K9 Patrol / Companion Walkers
 * Uses only 4 InstancedMesh draw calls total + NightGlowPool beacons, zero PointLights.
 */
export class CityRobotManager {
  public readonly root = new THREE.Group();
  private readonly slots: CityRobotSlot[] = [];
  private activeCap = ROBOT_SPECS.length;

  private readonly bodyGeo: THREE.BufferGeometry;
  private readonly capGeo: THREE.BufferGeometry;
  private readonly visorGeo: THREE.BufferGeometry;
  private readonly treadGeo: THREE.BufferGeometry;

  private readonly bodyMat: THREE.MeshStandardMaterial;
  private readonly capMat: THREE.MeshStandardMaterial;
  private readonly visorMat: THREE.MeshBasicMaterial;
  private readonly treadMat: THREE.MeshStandardMaterial;

  private readonly bodyInst: THREE.InstancedMesh;
  private readonly capInst: THREE.InstancedMesh;
  private readonly visorInst: THREE.InstancedMesh;
  private readonly treadInst: THREE.InstancedMesh;

  private elapsed = 0;
  private simTick = 0;
  private lastVisCount = -1;

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
  ) {
    this.root.name = 'MeridianCityRobots';
    scene.add(this.root);

    this.bodyGeo = new THREE.BoxGeometry(0.62, 0.42, 0.84);
    this.capGeo = new THREE.BoxGeometry(0.56, 0.14, 0.72);
    this.visorGeo = new THREE.BoxGeometry(0.46, 0.1, 0.08);
    this.treadGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.74, 8);
    this.treadGeo.rotateZ(Math.PI / 2);

    this.bodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.55,
    });
    this.capMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.4,
    });
    this.visorMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.treadMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.78,
      metalness: 0.25,
    });

    const maxCount = ROBOT_SPECS.length;
    this.bodyInst = new THREE.InstancedMesh(this.bodyGeo, this.bodyMat, maxCount);
    this.capInst = new THREE.InstancedMesh(this.capGeo, this.capMat, maxCount);
    this.visorInst = new THREE.InstancedMesh(this.visorGeo, this.visorMat, maxCount);
    this.treadInst = new THREE.InstancedMesh(this.treadGeo, this.treadMat, maxCount);

    this.bodyInst.frustumCulled = false;
    this.capInst.frustumCulled = false;
    this.visorInst.frustumCulled = false;
    this.treadInst.frustumCulled = false;

    for (let i = 0; i < ROBOT_SPECS.length; i++) {
      const spec = ROBOT_SPECS[i];
      const p0 = spec.waypoints[0];
      const p1 = spec.waypoints[1];
      const gy = this.probeGround(p0.x, p0.z);
      this.slots.push({
        id: spec.id,
        kind: spec.kind,
        waypoints: spec.waypoints,
        wpIndex: 1,
        x: p0.x,
        y: gy,
        z: p0.z,
        yaw: Math.atan2(p1.x - p0.x, p1.z - p0.z),
        speed: spec.speed,
        phase: spec.phase,
        lastProbeX: p0.x,
        lastProbeZ: p0.z,
        probedY: gy,
      });

      this.bodyInst.setColorAt(
        i,
        spec.kind === 'courier'
          ? COL_BODY_COURIER
          : spec.kind === 'cleaner'
            ? COL_BODY_CLEANER
            : COL_BODY_K9,
      );
      this.capInst.setColorAt(
        i,
        spec.kind === 'courier'
          ? COL_ACCENT_COURIER
          : spec.kind === 'cleaner'
            ? COL_ACCENT_CLEANER
            : COL_ACCENT_K9,
      );
      this.visorInst.setColorAt(
        i,
        spec.kind === 'courier'
          ? COL_OPTIC_COURIER
          : spec.kind === 'cleaner'
            ? COL_OPTIC_CLEANER
            : COL_OPTIC_K9,
      );
    }

    if (this.bodyInst.instanceColor) this.bodyInst.instanceColor.needsUpdate = true;
    if (this.capInst.instanceColor) this.capInst.instanceColor.needsUpdate = true;
    if (this.visorInst.instanceColor) this.visorInst.instanceColor.needsUpdate = true;

    this.root.add(this.bodyInst, this.capInst, this.visorInst, this.treadInst);
  }

  private probeGround(x: number, z: number): number {
    const maxY = Math.max(this.collision.getTerrainY(x, z), 0) + 4.0;
    return this.collision.findGroundHeight(x, z, 0.25, maxY, { walkableOnly: true });
  }

  public setQualityCap(maxRobots: number): void {
    this.activeCap = THREE.MathUtils.clamp(Math.round(maxRobots), 2, this.slots.length);
  }

  public update(dt: number, camera: THREE.Camera, playerPos: THREE.Vector3): void {
    this.elapsed += dt;
    this.simTick = (this.simTick + 1) | 0;
    camera.updateMatrixWorld();
    _projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreen);

    let visCount = 0;
    const camX = camera.position.x;
    const camZ = camera.position.z;

    for (let i = 0; i < this.activeCap; i++) {
      const r = this.slots[i];
      const dCamSq = (r.x - camX) ** 2 + (r.z - camZ) ** 2;
      const dPlayerSq = (r.x - playerPos.x) ** 2 + (r.z - playerPos.z) ** 2;
      const isFar = dCamSq > 240 * 240 && dPlayerSq > 240 * 240;

      // Throttle distant robot navigation and ground probes to every 6th tick
      if (!isFar || (this.simTick + i) % 6 === 0) {
        const stepDt = isFar ? dt * 6 : dt;
        const wp = r.waypoints[r.wpIndex];
        const dx = wp.x - r.x;
        const dz = wp.z - r.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 1.1) {
          r.wpIndex = (r.wpIndex + 1) % r.waypoints.length;
        } else {
          const inv = 1 / dist;
          let moveX = dx * inv;
          let moveZ = dz * inv;

          // Gentle player sidestep avoidance only when close
          if (!isFar && dPlayerSq > 0.01 && dPlayerSq < 6.25) {
            const pDist = Math.sqrt(dPlayerSq);
            moveX += ((r.x - playerPos.x) / pDist) * 1.4;
            moveZ += ((r.z - playerPos.z) / pDist) * 1.4;
            const mLen = Math.hypot(moveX, moveZ) || 1;
            moveX /= mLen;
            moveZ /= mLen;
          }

          r.x += moveX * r.speed * stepDt;
          r.z += moveZ * r.speed * stepDt;

          const targetYaw = Math.atan2(moveX, moveZ);
          let diff = (targetYaw - r.yaw + Math.PI) % (Math.PI * 2);
          if (diff < 0) diff += Math.PI * 2;
          diff -= Math.PI;
          r.yaw += diff * (1 - Math.exp(-6.5 * stepDt));
        }

        if ((r.x - r.lastProbeX) ** 2 + (r.z - r.lastProbeZ) ** 2 > 3.2) {
          r.probedY = this.probeGround(r.x, r.z);
          r.lastProbeX = r.x;
          r.lastProbeZ = r.z;
        }
        r.y = THREE.MathUtils.lerp(r.y, r.probedY, 1 - Math.exp(-8 * stepDt));
      }

      if (dCamSq > 175 * 175) continue;
      if (dCamSq > 28 * 28) {
        _cullSphere.center.set(r.x, r.y + 0.4, r.z);
        _cullSphere.radius = 1.2;
        if (!_frustum.intersectsSphere(_cullSphere)) continue;
      }

      const hoverBob =
        r.kind === 'cleaner'
          ? 0.14 + Math.sin(this.elapsed * 3.8 + r.phase) * 0.04
          : r.kind === 'cyber_k9'
            ? Math.abs(Math.sin(this.elapsed * 8.5 + r.phase)) * 0.05
            : 0.0;

      // Body
      _dummy.position.set(r.x, r.y + 0.34 + hoverBob, r.z);
      if (r.kind === 'cleaner') {
        _dummy.rotation.set(0, this.elapsed * 1.6 + r.phase, 0);
        _dummy.scale.set(1.1, 0.52, 0.86);
      } else if (r.kind === 'cyber_k9') {
        _dummy.rotation.set(0, r.yaw, Math.sin(this.elapsed * 8.5 + r.phase) * 0.04);
        _dummy.scale.set(0.62, 0.62, 1.05);
      } else {
        _dummy.rotation.set(0, r.yaw, 0);
        _dummy.scale.set(1.0, 1.0, 1.0);
      }
      _dummy.updateMatrix();
      this.bodyInst.setMatrixAt(visCount, _dummy.matrix);

      // Accent top lid / head module
      _dummy.position.set(
        r.x + (r.kind === 'cyber_k9' ? Math.sin(r.yaw) * 0.35 : 0),
        r.y + (r.kind === 'cleaner' ? 0.48 : r.kind === 'cyber_k9' ? 0.56 : 0.6) + hoverBob,
        r.z + (r.kind === 'cyber_k9' ? Math.cos(r.yaw) * 0.35 : 0),
      );
      if (r.kind === 'cleaner') {
        _dummy.rotation.set(0, -this.elapsed * 2.2, 0);
        _dummy.scale.set(0.76, 0.65, 0.72);
      } else if (r.kind === 'cyber_k9') {
        _dummy.rotation.set(0.14, r.yaw, 0);
        _dummy.scale.set(0.45, 1.25, 0.45);
      } else {
        _dummy.rotation.set(0, r.yaw, 0);
        _dummy.scale.set(1, 1, 1);
      }
      _dummy.updateMatrix();
      this.capInst.setMatrixAt(visCount, _dummy.matrix);

      // Glowing front optic visor
      const visorFwd = r.kind === 'cyber_k9' ? 0.52 : r.kind === 'cleaner' ? 0.36 : 0.43;
      const visorY = r.kind === 'cleaner' ? 0.34 : r.kind === 'cyber_k9' ? 0.58 : 0.42;
      _dummy.position.set(
        r.x + Math.sin(r.yaw) * visorFwd,
        r.y + visorY + hoverBob,
        r.z + Math.cos(r.yaw) * visorFwd,
      );
      _dummy.rotation.set(0, r.yaw, 0);
      _dummy.scale.set(r.kind === 'cyber_k9' ? 0.58 : 1.0, 1.0, 1.0);
      _dummy.updateMatrix();
      this.visorInst.setMatrixAt(visCount, _dummy.matrix);

      // Wheels / skids
      _dummy.position.set(r.x, r.y + 0.14 + (r.kind === 'cleaner' ? hoverBob * 0.5 : 0), r.z);
      _dummy.rotation.set(0, r.yaw, 0);
      _dummy.scale.set(
        r.kind === 'cyber_k9' ? 0.62 : 1.0,
        r.kind === 'cleaner' ? 0.45 : 1.0,
        r.kind === 'cleaner' ? 1.8 : 1.0,
      );
      _dummy.updateMatrix();
      this.treadInst.setMatrixAt(visCount, _dummy.matrix);

      visCount++;
    }

    this.bodyInst.count = visCount;
    this.capInst.count = visCount;
    this.visorInst.count = visCount;
    this.treadInst.count = visCount;

    if (visCount > 0 || this.lastVisCount > 0) {
      this.bodyInst.instanceMatrix.needsUpdate = true;
      this.capInst.instanceMatrix.needsUpdate = true;
      this.visorInst.instanceMatrix.needsUpdate = true;
      this.treadInst.instanceMatrix.needsUpdate = true;
    }
    this.lastVisCount = visCount;
  }

  public submitNightGlowAnchors(glowPool: NightGlowPool): void {
    for (let i = 0; i < this.activeCap; i++) {
      const r = this.slots[i];
      const hex =
        r.kind === 'cyber_k9'
          ? MERIDIAN_PALETTE.killaRedNeon
          : r.kind === 'cleaner'
            ? MERIDIAN_PALETTE.neonAmber
            : MERIDIAN_PALETTE.neonCyan;
      glowPool.submitAnchor(r.x, r.y + 0.45, r.z, r.y, hex, 1.8, 3.2);
    }
  }

  public dispose(): void {
    this.bodyGeo.dispose();
    this.capGeo.dispose();
    this.visorGeo.dispose();
    this.treadGeo.dispose();
    this.bodyMat.dispose();
    this.capMat.dispose();
    this.visorMat.dispose();
    this.treadMat.dispose();
    this.bodyInst.dispose();
    this.capInst.dispose();
    this.visorInst.dispose();
    this.treadInst.dispose();
  }
}
