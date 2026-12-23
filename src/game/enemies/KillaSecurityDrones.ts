import * as THREE from 'three';
import { MERIDIAN_PALETTE } from '../world/MeridianTheme';
import { NightGlowPool } from '../world/NightGlowPool';

export type CityDroneRole = 'killa_hunter' | 'delivery' | 'news' | 'police';

interface DroneSlot {
  role: CityDroneRole;
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  bobAmp: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scanPitch: number;
}

// Ordered so low/medium quality caps preserve a balanced mix of KILLA, Police, Delivery, News!
const DRONE_ROUTES: Omit<DroneSlot, 'x' | 'y' | 'z' | 'yaw' | 'scanPitch'>[] = [
  // 0: KILLA Tower Plaza Overwatch (Hunter)
  { role: 'killa_hunter', anchorX: 0, anchorY: 13.5, anchorZ: -8, radiusX: 22, radiusZ: 18, speed: 0.44, phase: 0.0, bobAmp: 0.65 },
  // 1: Police Boulevard Patrol
  { role: 'police', anchorX: -8, anchorY: 14.0, anchorZ: 48, radiusX: 22, radiusZ: 13, speed: -0.42, phase: 1.2, bobAmp: 0.55 },
  // 2: Central Commerce Delivery Quad
  { role: 'delivery', anchorX: 26, anchorY: 15.5, anchorZ: 18, radiusX: 34, radiusZ: 22, speed: 0.36, phase: 0.4, bobAmp: 0.45 },
  // 3: KILLA NE Bio-Lab Hunter
  { role: 'killa_hunter', anchorX: 38, anchorY: 11.5, anchorZ: -32, radiusX: 15, radiusZ: 14, speed: 0.52, phase: 0.8, bobAmp: 0.5 },
  // 4: Central Skyline News Drone
  { role: 'news', anchorX: -12, anchorY: 18.0, anchorZ: 14, radiusX: 26, radiusZ: 24, speed: -0.34, phase: 2.3, bobAmp: 0.5 },
  // 5: SW Vault Perimeter KILLA Hunter
  { role: 'killa_hunter', anchorX: -46, anchorY: 11.0, anchorZ: 30, radiusX: 14, radiusZ: 16, speed: 0.45, phase: 4.1, bobAmp: 0.5 },
  // 6: Midtown Delivery Runner
  { role: 'delivery', anchorX: -62, anchorY: 16.0, anchorZ: -28, radiusX: 28, radiusZ: 20, speed: -0.38, phase: 3.1, bobAmp: 0.45 },
  // 7: Commercial West Police Drone
  { role: 'police', anchorX: -115, anchorY: 13.5, anchorZ: 34, radiusX: 24, radiusZ: 16, speed: 0.46, phase: 2.0, bobAmp: 0.5 },
  // 8: NW Bio-Dome KILLA Hunter
  { role: 'killa_hunter', anchorX: -46, anchorY: 12.0, anchorZ: -44, radiusX: 16, radiusZ: 13, speed: -0.5, phase: 2.7, bobAmp: 0.5 },
  // 9: Financial Plaza News Drone
  { role: 'news', anchorX: 85, anchorY: 14.5, anchorZ: -46, radiusX: 20, radiusZ: 16, speed: -0.44, phase: 3.4, bobAmp: 0.55 },
];

const COLOR_HULL_KILLA = new THREE.Color(MERIDIAN_PALETTE.navyDeep);
const COLOR_HULL_DELIVERY = new THREE.Color(0xeef4fc);
const COLOR_HULL_NEWS = new THREE.Color(0x475569);
const COLOR_HULL_POLICE = new THREE.Color(0x0b1526);

const COLOR_TRIM_KILLA = new THREE.Color(MERIDIAN_PALETTE.killaRedNeon);
const COLOR_TRIM_DELIVERY = new THREE.Color(MERIDIAN_PALETTE.neonAmber);
const COLOR_TRIM_NEWS = new THREE.Color(MERIDIAN_PALETTE.neonCyan);
const COLOR_TRIM_POLICE_RED = new THREE.Color(0xff2244);
const COLOR_TRIM_POLICE_BLUE = new THREE.Color(0x2288ff);

const COLOR_EYE_KILLA = new THREE.Color(MERIDIAN_PALETTE.killaRedNeon);
const COLOR_EYE_DELIVERY = new THREE.Color(0xfbbf24);
const COLOR_EYE_NEWS = new THREE.Color(0x38bdf8);
const COLOR_EYE_POLICE = new THREE.Color(0x38bdf8);

const _dummy = new THREE.Object3D();

/**
 * Multi-role Instanced City Drone Fleet (max 5 InstancedMesh draw calls total):
 * - KILLA Security & Hunter Drones (red optics + downward scanning beam cones)
 * - Delivery Quad-Drones (white/orange aero hull + suspended cargo pod)
 * - News Camera Drones (cyan optics orbiting plazas)
 * - Police Patrol Drones (alternating red/blue strobe trim)
 * Zero PointLights; emits neon scanner beacons into NightGlowPool.
 */
export class KillaSecurityDrones {
  public readonly root = new THREE.Group();
  private readonly slots: DroneSlot[];
  private activeCap: number;

  private readonly hullGeo: THREE.BufferGeometry;
  private readonly trimGeo: THREE.BufferGeometry;
  private readonly eyeGeo: THREE.BufferGeometry;
  private readonly scanBeamGeo: THREE.BufferGeometry;
  private readonly cargoGeo: THREE.BufferGeometry;

  private readonly hullMat: THREE.MeshStandardMaterial;
  private readonly trimMat: THREE.MeshBasicMaterial;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly scanBeamMat: THREE.MeshBasicMaterial;
  private readonly cargoMat: THREE.MeshStandardMaterial;

  private readonly hullInst: THREE.InstancedMesh;
  private readonly trimInst: THREE.InstancedMesh;
  private readonly eyeInst: THREE.InstancedMesh;
  private readonly scanBeamInst: THREE.InstancedMesh;
  private readonly cargoInst: THREE.InstancedMesh;

  private elapsed = 0;

  constructor() {
    this.root.name = 'MeridianCityDrones';
    this.slots = DRONE_ROUTES.map((r) => ({
      ...r,
      x: r.anchorX,
      y: r.anchorY,
      z: r.anchorZ,
      yaw: 0,
      scanPitch: 0.25,
    }));
    this.activeCap = this.slots.length;

    this.hullGeo = new THREE.OctahedronGeometry(0.42, 1);
    this.hullGeo.scale(1.25, 0.58, 1.55);

    this.trimGeo = new THREE.BoxGeometry(1.42, 0.1, 0.28);
    this.eyeGeo = new THREE.SphereGeometry(0.14, 8, 6);

    // Inverted cone opening downward from drone scanner eye
    this.scanBeamGeo = new THREE.ConeGeometry(1.55, 6.2, 10, 1, true);
    this.scanBeamGeo.translate(0, -3.1, 0);

    this.cargoGeo = new THREE.BoxGeometry(0.56, 0.36, 0.64);

    this.hullMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.82,
    });
    this.trimMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });
    this.eyeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });
    this.scanBeamMat = new THREE.MeshBasicMaterial({
      color: MERIDIAN_PALETTE.killaRedNeon,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.cargoMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.45,
      metalness: 0.35,
    });

    const count = this.slots.length;
    this.hullInst = new THREE.InstancedMesh(this.hullGeo, this.hullMat, count);
    this.trimInst = new THREE.InstancedMesh(this.trimGeo, this.trimMat, count);
    this.eyeInst = new THREE.InstancedMesh(this.eyeGeo, this.eyeMat, count);
    this.scanBeamInst = new THREE.InstancedMesh(this.scanBeamGeo, this.scanBeamMat, count);
    this.cargoInst = new THREE.InstancedMesh(this.cargoGeo, this.cargoMat, count);

    this.hullInst.frustumCulled = false;
    this.trimInst.frustumCulled = false;
    this.eyeInst.frustumCulled = false;
    this.scanBeamInst.frustumCulled = false;
    this.cargoInst.frustumCulled = false;

    this.initStaticColors();
    this.root.add(
      this.hullInst,
      this.trimInst,
      this.eyeInst,
      this.scanBeamInst,
      this.cargoInst,
    );
    this.update(0.016, new THREE.Vector3(), false);
  }

  private initStaticColors(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const role = this.slots[i].role;
      const hullCol =
        role === 'delivery'
          ? COLOR_HULL_DELIVERY
          : role === 'news'
            ? COLOR_HULL_NEWS
            : role === 'police'
              ? COLOR_HULL_POLICE
              : COLOR_HULL_KILLA;
      const trimCol =
        role === 'delivery'
          ? COLOR_TRIM_DELIVERY
          : role === 'news'
            ? COLOR_TRIM_NEWS
            : role === 'police'
              ? COLOR_TRIM_POLICE_BLUE
              : COLOR_TRIM_KILLA;
      const eyeCol =
        role === 'delivery'
          ? COLOR_EYE_DELIVERY
          : role === 'news'
            ? COLOR_EYE_NEWS
            : role === 'police'
              ? COLOR_EYE_POLICE
              : COLOR_EYE_KILLA;

      this.hullInst.setColorAt(i, hullCol);
      this.trimInst.setColorAt(i, trimCol);
      this.eyeInst.setColorAt(i, eyeCol);
    }
    if (this.hullInst.instanceColor) this.hullInst.instanceColor.needsUpdate = true;
    if (this.trimInst.instanceColor) this.trimInst.instanceColor.needsUpdate = true;
    if (this.eyeInst.instanceColor) this.eyeInst.instanceColor.needsUpdate = true;
  }

  public setQualityCap(maxDrones: number): void {
    this.activeCap = THREE.MathUtils.clamp(Math.round(maxDrones), 2, this.slots.length);
  }

  public update(dt: number, playerPos: THREE.Vector3, alertActive: boolean): void {
    this.elapsed += dt;
    this.scanBeamMat.opacity = alertActive
      ? 0.24 + Math.sin(this.elapsed * 9.0) * 0.06
      : 0.14;

    const strobeRed = Math.floor(this.elapsed * 6.5) % 2 === 0;
    const count = this.activeCap;
    let scanCount = 0;
    let cargoCount = 0;
    let trimColorsDirty = false;

    for (let i = 0; i < count; i++) {
      const s = this.slots[i];
      const angle = this.elapsed * s.speed + s.phase;
      const nx = s.anchorX + Math.cos(angle) * s.radiusX;
      const nz = s.anchorZ + Math.sin(angle * 1.15) * s.radiusZ;
      const ny = s.anchorY + Math.sin(this.elapsed * 2.1 + s.phase) * s.bobAmp;

      const vx = -Math.sin(angle) * s.radiusX * s.speed;
      const vz = Math.cos(angle * 1.15) * s.radiusZ * s.speed * 1.15;

      const distToPlayer = Math.hypot(playerPos.x - nx, playerPos.z - nz);
      const lockedOn = s.role === 'killa_hunter' && alertActive && distToPlayer < 48;
      if (lockedOn || (s.role === 'news' && distToPlayer < 32)) {
        s.yaw = Math.atan2(playerPos.x - nx, playerPos.z - nz);
      } else if (vx * vx + vz * vz > 0.001) {
        s.yaw = Math.atan2(vx, vz);
      }

      s.x = nx;
      s.y = ny;
      s.z = nz;

      const bankPitch = 0.14;
      _dummy.position.set(nx, ny, nz);
      _dummy.rotation.set(bankPitch, s.yaw, Math.sin(angle) * 0.08);
      _dummy.scale.setScalar(s.role === 'delivery' ? 1.12 : 1.0);
      _dummy.updateMatrix();
      this.hullInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(nx, ny + 0.03, nz);
      _dummy.updateMatrix();
      this.trimInst.setMatrixAt(i, _dummy.matrix);

      if (s.role === 'police') {
        this.trimInst.setColorAt(
          i,
          (i % 2 === 0 ? strobeRed : !strobeRed)
            ? COLOR_TRIM_POLICE_RED
            : COLOR_TRIM_POLICE_BLUE,
        );
        trimColorsDirty = true;
      }

      const eyeX = nx + Math.sin(s.yaw) * 0.46;
      const eyeZ = nz + Math.cos(s.yaw) * 0.46;
      _dummy.position.set(eyeX, ny - 0.06, eyeZ);
      _dummy.rotation.set(0, s.yaw, 0);
      _dummy.scale.setScalar(lockedOn ? 1.28 : 1.0);
      _dummy.updateMatrix();
      this.eyeInst.setMatrixAt(i, _dummy.matrix);

      if (s.role === 'killa_hunter') {
        const sweep = lockedOn ? 0.36 : Math.sin(this.elapsed * 1.4 + s.phase) * 0.28 + 0.25;
        s.scanPitch = sweep;
        _dummy.position.set(eyeX, ny - 0.14, eyeZ);
        _dummy.rotation.set(-s.scanPitch, s.yaw, 0, 'YXZ');
        _dummy.scale.set(1, lockedOn ? 1.35 : 1.0, 1);
        _dummy.updateMatrix();
        this.scanBeamInst.setMatrixAt(scanCount++, _dummy.matrix);
      } else if (s.role === 'delivery') {
        _dummy.position.set(nx, ny - 0.42, nz);
        _dummy.rotation.set(0, s.yaw, Math.sin(angle) * 0.06);
        _dummy.scale.setScalar(1.0);
        _dummy.updateMatrix();
        this.cargoInst.setMatrixAt(cargoCount++, _dummy.matrix);
      }
    }

    this.hullInst.count = count;
    this.trimInst.count = count;
    this.eyeInst.count = count;
    this.scanBeamInst.count = scanCount;
    this.cargoInst.count = cargoCount;

    this.hullInst.instanceMatrix.needsUpdate = true;
    this.trimInst.instanceMatrix.needsUpdate = true;
    this.eyeInst.instanceMatrix.needsUpdate = true;
    this.scanBeamInst.instanceMatrix.needsUpdate = true;
    this.cargoInst.instanceMatrix.needsUpdate = true;
    if (trimColorsDirty && this.trimInst.instanceColor) {
      this.trimInst.instanceColor.needsUpdate = true;
    }
  }

  public submitNightGlowAnchors(glowPool: NightGlowPool): void {
    for (let i = 0; i < this.activeCap; i++) {
      const s = this.slots[i];
      let hex: number = MERIDIAN_PALETTE.killaRedNeon;
      if (s.role === 'delivery') hex = MERIDIAN_PALETTE.neonAmber;
      else if (s.role === 'news') hex = MERIDIAN_PALETTE.neonCyan;
      else if (s.role === 'police') hex = 0x38bdf8;
      glowPool.submitAnchor(s.x, s.y - 0.15, s.z, 0.1, hex, 3.0, 4.5);
    }
  }

  public dispose(): void {
    this.hullGeo.dispose();
    this.trimGeo.dispose();
    this.eyeGeo.dispose();
    this.scanBeamGeo.dispose();
    this.cargoGeo.dispose();
    this.hullMat.dispose();
    this.trimMat.dispose();
    this.eyeMat.dispose();
    this.scanBeamMat.dispose();
    this.cargoMat.dispose();
    this.hullInst.dispose();
    this.trimInst.dispose();
    this.eyeInst.dispose();
    this.scanBeamInst.dispose();
    this.cargoInst.dispose();
  }
}
