import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { MERIDIAN_PALETTE } from '../world/MeridianTheme';
import { NightGlowPool } from '../world/NightGlowPool';
import { WATER_SURFACE_Y } from '../world/TerrainHeight';
import {
  createLightBarGeo,
  createLoftedHullGeo,
  createRoundedBarGeo,
  createSideProfileExtrude,
  getSharedVehiclePaintGradientTex,
} from '../world/VehicleGeometryHelpers';
import { VEHICLE_PAINTS } from '../world/VehicleDesignConfig';

export type MarineVesselKind = 'cargo_ship' | 'ferry' | 'patrol_boat';

export const ALL_MARINE_VESSEL_KINDS: readonly MarineVesselKind[] = [
  'cargo_ship',
  'ferry',
  'patrol_boat',
];

interface MarineRouteWaypoint {
  x: number;
  z: number;
}

interface MarineVesselSlot {
  id: string;
  kind: MarineVesselKind;
  waypoints: MarineRouteWaypoint[];
  wpIndex: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  phase: number;
  length: number;
  width: number;
  hullColor: number;
  accentHex: number;
  group: THREE.Group;
  cabinEmissiveMat: THREE.MeshStandardMaterial;
}

const MARINE_FLEET_SPECS: {
  id: string;
  kind: MarineVesselKind;
  speed: number;
  phase: number;
  hullColor: number;
  accentHex: number;
  waypoints: MarineRouteWaypoint[];
}[] = [
  // 0: Outer Channel Autonomous Container Carrier
  {
    id: 'cargo-killa-01',
    kind: 'cargo_ship',
    speed: 6.2,
    phase: 0.0,
    hullColor: 0x16243b,
    accentHex: MERIDIAN_PALETTE.neonAmber,
    waypoints: [
      { x: -840, z: 790 },
      { x: -160, z: 790 },
      { x: -160, z: 895 },
      { x: -840, z: 895 },
    ],
  },
  // 1: Meridian Harbor Autonomous Passenger Ferry
  {
    id: 'ferry-meridian-01',
    kind: 'ferry',
    speed: 8.5,
    phase: 1.4,
    hullColor: 0xeef4fc,
    accentHex: MERIDIAN_PALETTE.neonCyan,
    waypoints: [
      { x: -720, z: 685 },
      { x: -240, z: 685 },
      { x: -220, z: 745 },
      { x: -720, z: 745 },
    ],
  },
  // 2: Bay Security Patrol Boat
  {
    id: 'patrol-bay-01',
    kind: 'patrol_boat',
    speed: 12.2,
    phase: 2.8,
    hullColor: 0x0b1526,
    accentHex: MERIDIAN_PALETTE.neonElectricBlue,
    waypoints: [
      { x: -610, z: 660 },
      { x: -190, z: 675 },
      { x: -290, z: 820 },
      { x: -660, z: 810 },
    ],
  },
  // 3: Secondary Deep-Bay Container Carrier
  {
    id: 'cargo-meridian-02',
    kind: 'cargo_ship',
    speed: 5.4,
    phase: 4.1,
    hullColor: 0x3f1d28,
    accentHex: MERIDIAN_PALETTE.killaRedNeon,
    waypoints: [
      { x: -200, z: 850 },
      { x: -820, z: 850 },
      { x: -820, z: 740 },
      { x: -200, z: 740 },
    ],
  },
  // 4: West-Bay Fast Autonomous Shuttle Ferry
  {
    id: 'ferry-meridian-02',
    kind: 'ferry',
    speed: 9.2,
    phase: 5.2,
    hullColor: 0xdbeafe,
    accentHex: MERIDIAN_PALETTE.neonCyan,
    waypoints: [
      { x: -420, z: 670 },
      { x: -840, z: 690 },
      { x: -840, z: 765 },
      { x: -420, z: 730 },
    ],
  },
];

const _dummy = new THREE.Object3D();
const _projScreen = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _cullSphere = new THREE.Sphere();

/**
 * Autonomous Southern Bay vessel traffic: container cargo ships, ferries, and
 * coastal patrol boats cruising deep-water lanes well clear of piers and the airport runway.
 * Uses shared geometry/materials + 1 instanced wake sheet draw call + NightGlowPool beacons.
 */
export class MarineTrafficSystem {
  public readonly root = new THREE.Group();
  private readonly vessels: MarineVesselSlot[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];

  private readonly wakeGeo: THREE.PlaneGeometry;
  private readonly wakeMat: THREE.MeshBasicMaterial;
  private readonly wakeInst: THREE.InstancedMesh;

  private activeCap = MARINE_FLEET_SPECS.length;
  private elapsed = 0;
  private simTick = 0;
  private lastDayFactor = -1;
  private lastWakeCount = -1;

  constructor(
    scene: THREE.Scene,
    private readonly materialLib?: MaterialLibrary,
  ) {
    this.root.name = 'MeridianMarineTraffic';
    scene.add(this.root);

    this.wakeGeo = this.trackGeo(new THREE.PlaneGeometry(1, 1));
    this.wakeGeo.rotateX(-Math.PI / 2);
    this.wakeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    this.wakeInst = new THREE.InstancedMesh(
      this.wakeGeo,
      this.wakeMat,
      MARINE_FLEET_SPECS.length * 2,
    );
    this.wakeInst.frustumCulled = false;
    this.root.add(this.wakeInst);

    this.buildFleet();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private buildFleet(): void {
    const deckMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.72,
        metalness: 0.28,
      }),
    );
    const whiteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xeef4fc,
        roughness: 0.3,
        metalness: 0.35,
      }),
    );
    const darkGlassMat =
      this.materialLib?.vehicleCabinGlass ??
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x0b1526,
          roughness: 0.14,
          metalness: 0.3,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
    const consoleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.72,
        metalness: 0.2,
      }),
    );
    const captainCoatMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f2547,
        roughness: 0.65,
        metalness: 0.15,
      }),
    );
    const skinMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9a07b,
        roughness: 0.68,
      }),
    );
    const torsoGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.56, 0.28));
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.16, 8, 6));
    const capGeo = this.trackGeo(new THREE.CylinderGeometry(0.19, 0.17, 0.1, 8));
    const helmGeo = this.trackGeo(new THREE.BoxGeometry(1.1, 0.55, 0.5));
    const portRedMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: MERIDIAN_PALETTE.killaRedNeon }),
    );
    const stbdGreenMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: MERIDIAN_PALETTE.neonLime }),
    );
    const crateColors = [0x0ea5e9, 0xe11d48, 0xf59e0b, 0x10b981, 0x6366f1];
    const crateMats = crateColors.map((c) =>
      this.trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.2 })),
    );

    const mastBeaconGeo = this.trackGeo(new THREE.SphereGeometry(0.28, 6, 5));

    for (let i = 0; i < MARINE_FLEET_SPECS.length; i++) {
      const spec = MARINE_FLEET_SPECS[i];
      const built = buildMarineVesselInternal(
        spec.kind,
        spec.hullColor,
        spec.accentHex,
        {
          deckMat,
          whiteMat,
          darkGlassMat,
          consoleMat,
          captainCoatMat,
          skinMat,
          portRedMat,
          stbdGreenMat,
          crateMats,
          torsoGeo,
          headGeo,
          capGeo,
          helmGeo,
          mastBeaconGeo,
        },
        (g) => this.trackGeo(g),
        (m) => this.trackMat(m),
      );
      const { group, cabinEmissiveMat, length, width } = built;

      const startWp = spec.waypoints[0];
      const nextWp = spec.waypoints[1];
      const yaw = Math.atan2(nextWp.x - startWp.x, nextWp.z - startWp.z);
      group.position.set(startWp.x, WATER_SURFACE_Y, startWp.z);
      group.rotation.y = yaw;
      this.root.add(group);

      this.vessels.push({
        id: spec.id,
        kind: spec.kind,
        waypoints: spec.waypoints,
        wpIndex: 1,
        x: startWp.x,
        y: WATER_SURFACE_Y,
        z: startWp.z,
        yaw,
        speed: spec.speed,
        phase: spec.phase,
        length,
        width,
        hullColor: spec.hullColor,
        accentHex: spec.accentHex,
        group,
        cabinEmissiveMat,
      });
    }
  }

  public setQualityCap(maxVessels: number): void {
    this.activeCap = THREE.MathUtils.clamp(Math.round(maxVessels), 2, this.vessels.length);
  }

  public update(dt: number, camera: THREE.Camera, dayFactor: number): void {
    this.elapsed += dt;
    this.simTick = (this.simTick + 1) | 0;
    const syncEmissive = Math.abs(dayFactor - this.lastDayFactor) > 0.01;
    const nightWeight = THREE.MathUtils.clamp(1 - dayFactor, 0, 1);
    const cabinIntensity = THREE.MathUtils.lerp(0.35, 1.85, nightWeight);
    if (syncEmissive) {
      this.lastDayFactor = dayFactor;
    }

    camera.updateMatrixWorld();
    _projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreen);

    let wakeCount = 0;
    const camX = camera.position.x;
    const camZ = camera.position.z;

    for (let i = 0; i < this.vessels.length; i++) {
      const v = this.vessels[i];
      if (i >= this.activeCap) {
        v.group.visible = false;
        continue;
      }

      if (syncEmissive) {
        v.cabinEmissiveMat.emissiveIntensity = cabinIntensity;
      }

      const dCamSq = (v.x - camX) ** 2 + (v.z - camZ) ** 2;
      const isVeryFar = dCamSq > 650 * 650;

      // Throttle distant vessel navigation to every 4th tick
      if (!isVeryFar || (this.simTick + i) % 4 === 0) {
        const stepDt = isVeryFar ? dt * 4 : dt;
        const target = v.waypoints[v.wpIndex];
        const dx = target.x - v.x;
        const dz = target.z - v.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 10) {
          v.wpIndex = (v.wpIndex + 1) % v.waypoints.length;
        } else {
          const inv = 1 / dist;
          v.x += dx * inv * v.speed * stepDt;
          v.z += dz * inv * v.speed * stepDt;
          const targetYaw = Math.atan2(dx, dz);
          let diff = (targetYaw - v.yaw + Math.PI) % (Math.PI * 2);
          if (diff < 0) diff += Math.PI * 2;
          diff -= Math.PI;
          v.yaw += diff * (1 - Math.exp(-1.5 * stepDt));
        }
      }

      let visible = dCamSq < 880 * 880;
      if (visible && dCamSq > 90 * 90) {
        _cullSphere.center.set(v.x, WATER_SURFACE_Y + 3, v.z);
        _cullSphere.radius = v.length * 0.65;
        visible = _frustum.intersectsSphere(_cullSphere);
      }

      v.group.visible = visible;
      if (visible) {
        const bobAmp = v.kind === 'patrol_boat' ? 0.16 : 0.1;
        const roll = Math.sin(this.elapsed * 1.4 + v.phase) * (v.kind === 'patrol_boat' ? 0.045 : 0.018);
        const pitch = Math.cos(this.elapsed * 1.1 + v.phase) * (v.kind === 'patrol_boat' ? 0.03 : 0.012);
        v.y = WATER_SURFACE_Y + Math.sin(this.elapsed * 1.6 + v.phase) * bobAmp;

        v.group.position.set(v.x, v.y, v.z);
        v.group.rotation.set(pitch, v.yaw, roll, 'YXZ');

        const backX = -Math.sin(v.yaw);
        const backZ = -Math.cos(v.yaw);
        const wakeLen = v.length * 0.85;
        _dummy.position.set(
          v.x + backX * (v.length * 0.6 + wakeLen * 0.4),
          WATER_SURFACE_Y + 0.06,
          v.z + backZ * (v.length * 0.6 + wakeLen * 0.4),
        );
        _dummy.rotation.set(0, v.yaw, 0);
        _dummy.scale.set(v.width * 1.15, 1, wakeLen);
        _dummy.updateMatrix();
        this.wakeInst.setMatrixAt(wakeCount++, _dummy.matrix);
      }
    }

    this.wakeInst.count = wakeCount;
    if (wakeCount > 0 || this.lastWakeCount > 0) {
      this.wakeInst.instanceMatrix.needsUpdate = true;
    }
    this.lastWakeCount = wakeCount;
  }

  public submitNightGlowAnchors(glowPool: NightGlowPool): void {
    for (let i = 0; i < this.activeCap; i++) {
      const v = this.vessels[i];
      if (!v.group.visible) continue;
      glowPool.submitAnchor(v.x, v.y + 3.8, v.z, WATER_SURFACE_Y, v.accentHex, 7.5, 14.0);
    }
  }

  public dispose(): void {
    this.wakeInst.dispose();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
  }
}

interface MarineSharedAssets {
  deckMat: THREE.MeshStandardMaterial;
  whiteMat: THREE.MeshStandardMaterial;
  darkGlassMat: THREE.Material;
  consoleMat: THREE.MeshStandardMaterial;
  captainCoatMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  portRedMat: THREE.MeshBasicMaterial;
  stbdGreenMat: THREE.MeshBasicMaterial;
  crateMats: THREE.MeshStandardMaterial[];
  torsoGeo: THREE.BufferGeometry;
  headGeo: THREE.BufferGeometry;
  capGeo: THREE.BufferGeometry;
  helmGeo: THREE.BufferGeometry;
  mastBeaconGeo: THREE.BufferGeometry;
}

function buildMarineVesselInternal(
  kind: MarineVesselKind,
  hullColor: number,
  accentHex: number,
  shared: MarineSharedAssets,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): {
  group: THREE.Group;
  cabinEmissiveMat: THREE.MeshStandardMaterial;
  length: number;
  width: number;
} {
  const group = new THREE.Group();
  const hullMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: hullColor,
      map: getSharedVehiclePaintGradientTex(),
      roughness: 0.28,
      metalness: 0.56,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
    }),
  );
  const cabinEmissiveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: accentHex,
      emissiveIntensity: 1.25,
      roughness: 0.18,
    }),
  );
  const foilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.34,
      metalness: 0.78,
    }),
  );

  let length = 34;
  let width = 7.4;

  if (kind === 'cargo_ship') {
    // Modern 2030 working container ship: sleek raked hull, sloped aero bridge, hull light strips
    length = 44;
    width = 9.2;
    const hull = new THREE.Mesh(
      trackGeo(
        createLoftedHullGeo(
          [
            { z: -22.2, halfW: 3.4, bottomY: -0.6, topY: 3.35, chineRatio: 0.78 },
            { z: -15.5, halfW: 4.65, bottomY: -0.8, topY: 3.45, chineRatio: 0.86 },
            { z: 12.0, halfW: 4.65, bottomY: -0.8, topY: 3.45, chineRatio: 0.86 },
            { z: 20.5, halfW: 3.3, bottomY: -0.5, topY: 3.6, chineRatio: 0.58 },
            { z: 25.8, halfW: 0.45, bottomY: 0.2, topY: 3.85, chineRatio: 0.35 },
          ],
          10,
        ),
      ),
      hullMat,
    );
    const deck = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width - 0.8, 0.32, length - 4, 0.12, 1)),
      shared.deckMat,
    );
    deck.position.set(0, 3.4, -1.2);
    // Raked modern superstructure bridge tower
    const bridge = new THREE.Mesh(
      trackGeo(
        createSideProfileExtrude(
          [
            [-18.8, 3.4],
            [-18.2, 8.6],
            [-13.0, 8.9],
            [-12.2, 3.4],
          ],
          width - 1.5,
          { bevelThickness: 0.22, bevelSize: 0.16, bevelSegments: 2, curveSegments: 5 },
        ),
      ),
      shared.whiteMat,
    );
    const bridgeRoof = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width - 0.7, 0.3, 3.8, 0.1, 1)),
      shared.whiteMat,
    );
    bridgeRoof.position.set(0, 9.65, -14.8);
    const bridgeGlass = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width - 0.9, 1.18, 3.0, 0.12, 2)),
      shared.darkGlassMat,
    );
    bridgeGlass.position.set(0, 8.95, -14.3);

    // Side hull illumination strips
    for (const sx of [-1, 1]) {
      const strip = new THREE.Mesh(
        trackGeo(createLightBarGeo(0.08, 0.18, 31)),
        cabinEmissiveMat,
      );
      strip.position.set(sx * 4.58, 2.75, -1.0);
      group.add(strip);
    }

    const helmConsole = new THREE.Mesh(shared.helmGeo, shared.consoleMat);
    helmConsole.position.set(0, 8.35, -13.3);
    const captTorso = new THREE.Mesh(shared.torsoGeo, shared.captainCoatMat);
    captTorso.position.set(0.45, 8.55, -14.0);
    const captHead = new THREE.Mesh(shared.headGeo, shared.skinMat);
    captHead.position.set(0.45, 8.95, -14.0);
    const captCap = new THREE.Mesh(shared.capGeo, shared.whiteMat);
    captCap.position.set(0.45, 9.1, -14.0);

    group.add(
      hull,
      deck,
      bridge,
      bridgeRoof,
      bridgeGlass,
      helmConsole,
      captTorso,
      captHead,
      captCap,
    );

    // Modular bevelled containers
    const boxGeo = trackGeo(createRoundedBarGeo(2.3, 2.1, 5.15, 0.08, 1));
    for (let r = 0; r < 4; r++) {
      for (let c = -1; c <= 1; c++) {
        const stack = (r + c + 3) % 2 === 0 ? 2 : 1;
        for (let lvl = 0; lvl < stack; lvl++) {
          const crate = new THREE.Mesh(
            boxGeo,
            shared.crateMats[(r * 3 + c + lvl + 4) % shared.crateMats.length],
          );
          crate.position.set(c * 2.55, 4.58 + lvl * 2.12, -6.2 + r * 5.75);
          group.add(crate);
        }
      }
    }
  } else if (kind === 'ferry') {
    // Sleek 2030 hydrofoil catamaran passenger shuttle with wrap-around glass cabin
    length = 24;
    width = 6.4;
    const hull = new THREE.Mesh(
      trackGeo(
        createLoftedHullGeo(
          [
            { z: -12.2, halfW: 2.2, bottomY: -0.25, topY: 1.95, chineRatio: 0.72 },
            { z: -6.5, halfW: 3.15, bottomY: -0.35, topY: 2.15, chineRatio: 0.8 },
            { z: 5.5, halfW: 3.1, bottomY: -0.3, topY: 2.2, chineRatio: 0.78 },
            { z: 11.4, halfW: 1.95, bottomY: -0.1, topY: 1.85, chineRatio: 0.56 },
            { z: 14.2, halfW: 0.35, bottomY: 0.4, topY: 1.4, chineRatio: 0.4 },
          ],
          10,
        ),
      ),
      hullMat,
    );

    // Sleek swept white passenger cabin shell + panoramic glass band
    const cabinShell = new THREE.Mesh(
      trackGeo(
        createSideProfileExtrude(
          [
            [-9.5, 1.9],
            [-8.4, 4.1],
            [6.4, 4.0],
            [9.2, 1.9],
          ],
          width - 1.0,
          { bevelThickness: 0.25, bevelSize: 0.16, bevelSegments: 2, curveSegments: 6 },
        ),
      ),
      shared.whiteMat,
    );
    const glassWrap = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width - 0.65, 1.05, 15.2, 0.18, 2)),
      shared.darkGlassMat,
    );
    glassWrap.position.set(0, 3.18, -0.3);
    const lightBelt = new THREE.Mesh(
      trackGeo(createLightBarGeo(width - 0.3, 0.14, 17.5)),
      cabinEmissiveMat,
    );
    lightBelt.position.set(0, 2.02, 0.1);

    // Upper panoramic bridge pod
    const topDeckFloor = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width - 1.5, 0.24, 7.6, 0.1, 1)),
      shared.whiteMat,
    );
    topDeckFloor.position.set(0, 4.28, 0.8);
    const topDeckRoof = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width - 1.4, 0.22, 7.2, 0.1, 1)),
      shared.whiteMat,
    );
    topDeckRoof.position.set(0, 5.48, 0.8);
    const topDeck = new THREE.Mesh(
      trackGeo(createRoundedBarGeo(width - 1.6, 1.1, 7.0, 0.16, 2)),
      shared.darkGlassMat,
    );
    topDeck.position.set(0, 4.88, 0.8);

    // Hydrofoil struts & underwater foil wings
    for (const sz of [-6.0, 5.8]) {
      for (const sx of [-2.4, 2.4]) {
        const strut = new THREE.Mesh(
          trackGeo(createRoundedBarGeo(0.14, 1.35, 0.9, 0.04, 1)),
          foilMat,
        );
        strut.position.set(sx, -0.45, sz);
        group.add(strut);
      }
      const foilWing = new THREE.Mesh(
        trackGeo(createRoundedBarGeo(width + 1.2, 0.12, 0.72, 0.04, 1)),
        foilMat,
      );
      foilWing.position.set(0, -1.02, sz);
      group.add(foilWing);
    }

    const helmConsole = new THREE.Mesh(shared.helmGeo, shared.consoleMat);
    helmConsole.position.set(0, 4.55, 3.6);
    const captTorso = new THREE.Mesh(shared.torsoGeo, shared.captainCoatMat);
    captTorso.position.set(0.35, 4.82, 2.95);
    const captHead = new THREE.Mesh(shared.headGeo, shared.skinMat);
    captHead.position.set(0.35, 5.2, 2.95);
    const captCap = new THREE.Mesh(shared.capGeo, shared.whiteMat);
    captCap.position.set(0.35, 5.34, 2.95);

    group.add(
      hull,
      cabinShell,
      glassWrap,
      lightBelt,
      topDeckFloor,
      topDeckRoof,
      topDeck,
      helmConsole,
      captTorso,
      captHead,
      captCap,
    );
  } else {
    // Sleek 2030 hydrofoil interceptor patrol boat
    length = 13.0;
    width = 3.5;
    const hull = new THREE.Mesh(
      trackGeo(
        createLoftedHullGeo(
          [
            { z: -6.4, halfW: 1.28, bottomY: -0.1, topY: 1.18, chineRatio: 0.65 },
            { z: -2.2, halfW: 1.78, bottomY: -0.25, topY: 1.32, chineRatio: 0.72 },
            { z: 3.0, halfW: 1.56, bottomY: -0.2, topY: 1.34, chineRatio: 0.62 },
            { z: 6.2, halfW: 0.75, bottomY: 0.05, topY: 1.05, chineRatio: 0.45 },
            { z: 7.6, halfW: 0.16, bottomY: 0.4, topY: 0.85, chineRatio: 0.35 },
          ],
          10,
        ),
      ),
      hullMat,
    );
    const canopy = new THREE.Mesh(
      trackGeo(
        createLoftedHullGeo(
          [
            { z: -2.2, halfW: 1.0, bottomY: 1.18, topY: 2.08, chineRatio: 0.82 },
            { z: 0.2, halfW: 1.18, bottomY: 1.18, topY: 2.38, chineRatio: 0.85 },
            { z: 2.8, halfW: 0.72, bottomY: 1.15, topY: 1.72, chineRatio: 0.72 },
          ],
          8,
        ),
      ),
      shared.darkGlassMat,
    );
    const lightStrip = new THREE.Mesh(
      trackGeo(createLightBarGeo(width + 0.08, 0.11, length * 0.8)),
      cabinEmissiveMat,
    );
    lightStrip.position.set(0, 1.05, 0.2);

    // Sleek patrol hydrofoils
    for (const sz of [-3.4, 2.8]) {
      for (const sx of [-1.25, 1.25]) {
        const strut = new THREE.Mesh(
          trackGeo(createRoundedBarGeo(0.1, 0.95, 0.62, 0.03, 1)),
          foilMat,
        );
        strut.position.set(sx, -0.35, sz);
        group.add(strut);
      }
      const foil = new THREE.Mesh(
        trackGeo(createRoundedBarGeo(width + 0.9, 0.09, 0.46, 0.03, 1)),
        foilMat,
      );
      foil.position.set(0, -0.78, sz);
      group.add(foil);
    }

    const helmTorso = new THREE.Mesh(shared.torsoGeo, shared.captainCoatMat);
    helmTorso.position.set(0.28, 1.56, 0.45);
    const helmHead = new THREE.Mesh(shared.headGeo, shared.skinMat);
    helmHead.position.set(0.28, 1.92, 0.45);
    const helmCap = new THREE.Mesh(shared.capGeo, shared.consoleMat);
    helmCap.position.set(0.28, 2.06, 0.45);
    group.add(hull, canopy, lightStrip, helmTorso, helmHead, helmCap);
  }

  // Port / Starboard nav lights
  const port = new THREE.Mesh(shared.mastBeaconGeo, shared.portRedMat);
  port.position.set(-width * 0.48, 2.7, length * 0.28);
  const stbd = new THREE.Mesh(shared.mastBeaconGeo, shared.stbdGreenMat);
  stbd.position.set(width * 0.48, 2.7, length * 0.28);
  group.add(port, stbd);

  return { group, cabinEmissiveMat, length, width };
}

/**
 * Builds a single standalone marine vessel mesh group for the Developer Vehicle Showroom.
 */
export function buildMarineVesselShowcaseMesh(
  kind: MarineVesselKind,
  paintHex: number = VEHICLE_PAINTS[0].hex,
  accentHex: number = MERIDIAN_PALETTE.neonCyan,
): {
  group: THREE.Group;
  cabinEmissiveMat: THREE.MeshStandardMaterial;
  dispose: () => void;
} {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const shared: MarineSharedAssets = {
    deckMat: trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.28 })),
    whiteMat: trackMat(new THREE.MeshStandardMaterial({ color: 0xeef4fc, roughness: 0.28, metalness: 0.35 })),
    darkGlassMat: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0b1526,
        roughness: 0.1,
        metalness: 0.18,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    ),
    consoleMat: trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.2 })),
    captainCoatMat: trackMat(new THREE.MeshStandardMaterial({ color: 0x0f2547, roughness: 0.65, metalness: 0.15 })),
    skinMat: trackMat(new THREE.MeshStandardMaterial({ color: 0xd9a07b, roughness: 0.68 })),
    portRedMat: trackMat(new THREE.MeshBasicMaterial({ color: MERIDIAN_PALETTE.killaRedNeon })),
    stbdGreenMat: trackMat(new THREE.MeshBasicMaterial({ color: MERIDIAN_PALETTE.neonLime })),
    crateMats: [0x0ea5e9, 0xe11d48, 0xf59e0b, 0x10b981, 0x6366f1].map((c) =>
      trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.22 })),
    ),
    torsoGeo: trackGeo(new THREE.BoxGeometry(0.46, 0.56, 0.28)),
    headGeo: trackGeo(new THREE.SphereGeometry(0.16, 8, 6)),
    capGeo: trackGeo(new THREE.CylinderGeometry(0.19, 0.17, 0.1, 8)),
    helmGeo: trackGeo(new THREE.BoxGeometry(1.1, 0.55, 0.5)),
    mastBeaconGeo: trackGeo(new THREE.SphereGeometry(0.28, 6, 5)),
  };

  const built = buildMarineVesselInternal(kind, paintHex, accentHex, shared, trackGeo, trackMat);
  return {
    group: built.group,
    cabinEmissiveMat: built.cabinEmissiveMat,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
