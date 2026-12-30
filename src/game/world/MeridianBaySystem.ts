/**
 * Meridian Bay Permanent World System (Mission 8A & 8B location build).
 * Streams seabed chunks, fake caustics, light shafts, kelp/debris, Harbor pier
 * pilings, THE BARGE GRAVEYARD, KILLA HARBOR PATROL STATION, DRIFT ISLAND,
 * reusable KILLA Patrol Boats (searchlight + sonar AI), pooled splashes/bubbles,
 * and debug overlays. Zero new real-time lights; flat memory via chunk dispose.
 */

import * as THREE from 'three';
import { BALANCE } from '../config/BalanceConfig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { buildDriftIsland, DriftIslandResult } from './DriftIslandBuilder';
import { getTerrainHeight, WATER_SURFACE_Y } from './TerrainHeight';
import {
  BARGE_GRAVEYARD_SPECS,
  BAY_HIDE_SPOTS,
  getBayHideSpotAt,
  UNDERWATER_LAYER_VOLUME,
  WATER_ROUTES,
} from './WaterPlan';

export type PatrolBoatAlertState = 'patrol' | 'investigate' | 'chase' | 'search';

interface BayChunkRecord {
  key: string;
  cx: number;
  cz: number;
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

interface PatrolBoatEntity {
  id: string;
  routeIndex: number;
  waypointIndex: number;
  state: PatrolBoatAlertState;
  stateTimer: number;
  investigateX: number;
  investigateZ: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  sweepPhase: number;
  sonarTimer: number;
  sonarRadius: number;
  sonarActive: boolean;
  group: THREE.Group;
  searchCone: THREE.Mesh;
  searchSpot: THREE.Mesh;
  sonarRing: THREE.Mesh;
  debugRing: THREE.Mesh;
  debugCone: THREE.Mesh;
  searchDirX: number;
  searchDirZ: number;
}

interface ParticleState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

export interface MeridianBayUpdateResult {
  fogPushX: number;
  fogPushZ: number;
  fogPushRatio: number;
  insideDriftIsland: boolean;
  nearLighthouseLamp: boolean;
  nearestDiveSiteLabel: string | null;
  hideSpotKind: 'pier' | 'barge' | 'buoy' | 'debris' | null;
  patrolDetectRatio: number;
  patrolAlertState: PatrolBoatAlertState;
  patrolActiveCount: number;
  sonarPingFlash: number;
  bayChunksLoaded: number;
}

function hashChunk(cx: number, cz: number): number {
  return ((cx * 73856093) ^ (cz * 19349663)) >>> 0;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createCausticsTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#07222c';
    ctx.fillRect(0, 0, size, size);
    const rng = seededRand(4419);
    ctx.strokeStyle = 'rgba(118, 224, 232, 0.32)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 28; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const rx = 18 + rng() * 32;
      const ry = 14 + rng() * 26;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(195, 250, 255, 0.18)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 18; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      ctx.beginPath();
      ctx.arc(cx, cy, 10 + rng() * 24, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

export class MeridianBaySystem {
  private readonly scene: THREE.Scene;
  private readonly collisionWorld: CollisionWorld;
  private readonly root = new THREE.Group();
  private readonly chunksGroup = new THREE.Group();
  private readonly debugGroup = new THREE.Group();
  private readonly staticColliderIds: string[] = [];
  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];
  private readonly sharedTexs: THREE.Texture[] = [];

  private readonly chunks = new Map<string, BayChunkRecord>();
  private bargeGraveyardGroup: THREE.Group | null = null;
  private bargeGraveyardColliderIds: string[] = [];
  private bargeGraveyardGeos: THREE.BufferGeometry[] = [];
  private bargeGraveyardMats: THREE.Material[] = [];
  private bargeGraveyardSilhouette = new THREE.Group();
  private driftIsland: DriftIslandResult | null = null;
  private driftIslandSilhouette = new THREE.Group();
  private readonly buoyMeshes: { mesh: THREE.Group; phase: number }[] = [];

  private readonly causticsTex: THREE.CanvasTexture;
  private readonly matSeabed: THREE.MeshStandardMaterial;
  private readonly matKelp: THREE.MeshStandardMaterial;
  private readonly matDebris: THREE.MeshStandardMaterial;
  private readonly matPiling: THREE.MeshStandardMaterial;
  private readonly matRust: THREE.MeshStandardMaterial;
  private readonly matChain: THREE.MeshStandardMaterial;
  private readonly oceanUniforms = { uTime: { value: 0 } };
  private readonly lightShafts: THREE.Mesh[] = [];
  private stationBeamPivot: THREE.Group | null = null;

  private readonly boats: PatrolBoatEntity[] = [];
  private patrolDetectRatio = 0;
  private sonarPingFlash = 0;
  private lastAlertChirpAt = 0;

  // Pooled splashes & bubbles (no allocations per frame)
  private readonly splashMesh: THREE.InstancedMesh;
  private readonly bubbleMesh: THREE.InstancedMesh;
  private readonly splashes: ParticleState[] = [];
  private readonly bubbles: ParticleState[] = [];
  private splashCursor = 0;
  private bubbleCursor = 0;

  private showWaterRoutes = false;
  private showBoatRadii = false;
  private lastAudioTime = 0;
  private audioCtx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;

  private timeSec = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, collisionWorld: CollisionWorld) {
    this.scene = scene;
    this.collisionWorld = collisionWorld;
    this.root.name = 'meridian_bay_system';
    this.chunksGroup.name = 'meridian_bay_chunks';
    this.debugGroup.name = 'meridian_bay_debug';
    this.debugGroup.visible = false;
    this.root.add(this.chunksGroup);
    this.root.add(this.debugGroup);
    this.scene.add(this.root);

    this.causticsTex = this.trackTex(createCausticsTexture());
    this.matSeabed = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b636b,
        map: this.causticsTex,
        roughness: 0.94,
        metalness: 0.04,
      }),
    );
    this.matKelp = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x225a48,
        roughness: 0.88,
        side: THREE.DoubleSide,
      }),
    );
    this.matDebris = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4b4e4c,
        roughness: 0.92,
        metalness: 0.25,
      }),
    );
    this.matPiling = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x433528,
        roughness: 0.96,
      }),
    );
    this.matRust = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x623526,
        roughness: 0.82,
        metalness: 0.52,
      }),
    );
    this.matChain = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2b2d30,
        roughness: 0.72,
        metalness: 0.72,
      }),
    );

    // Pooled splash & bubble InstancedMeshes
    const splashGeo = this.trackGeo(new THREE.RingGeometry(0.35, 0.75, 14));
    splashGeo.rotateX(-Math.PI * 0.5);
    const splashMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xdff6ff,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.splashMesh = new THREE.InstancedMesh(splashGeo, splashMat, BALANCE.bay.swimming.splashPoolSize);
    this.splashMesh.frustumCulled = false;
    this.root.add(this.splashMesh);
    for (let i = 0; i < BALANCE.bay.swimming.splashPoolSize; i++) {
      this.splashes.push({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, scale: 1 });
      _pos.set(0, -999, 0);
      _quat.identity();
      _scale.set(0.001, 0.001, 0.001);
      _mat4.compose(_pos, _quat, _scale);
      this.splashMesh.setMatrixAt(i, _mat4);
    }

    const bubbleGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 6, 5));
    const bubbleMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xc2f2ff,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      }),
    );
    this.bubbleMesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, BALANCE.bay.swimming.bubblePoolSize);
    this.bubbleMesh.frustumCulled = false;
    this.root.add(this.bubbleMesh);
    for (let i = 0; i < BALANCE.bay.swimming.bubblePoolSize; i++) {
      this.bubbles.push({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, scale: 1 });
      _pos.set(0, -999, 0);
      _quat.identity();
      _scale.set(0.001, 0.001, 0.001);
      _mat4.compose(_pos, _quat, _scale);
      this.bubbleMesh.setMatrixAt(i, _mat4);
    }

    this.buildAnimatedOceanSurface();
    this.buildUnderwaterLightShafts();
    this.buildHarborPierPilings();
    this.buildHarborPatrolStation();
    this.buildBargeGraveyardSilhouette();
    this.buildFloatingBuoys();
    this.buildDriftIslandSilhouette();
    this.buildInitialPatrolBoats();
    this.buildDebugOverlay();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.sharedGeos.push(g);
    return g;
  }
  private trackMat<T extends THREE.Material>(m: T): T {
    this.sharedMats.push(m);
    return m;
  }
  private trackTex<T extends THREE.Texture>(t: T): T {
    this.sharedTexs.push(t);
    return t;
  }

  private addStaticCollider(id: string, x: number, y: number, z: number, w: number, h: number, d: number, blockCamera = true): void {
    this.collisionWorld.addBox({
      id,
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minY: y - h * 0.5,
      maxY: y + h * 0.5,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
      blockCamera,
      tag: 'meridian_bay',
    });
    this.staticColliderIds.push(id);
  }

  private buildAnimatedOceanSurface(): void {
    const b = BALANCE.bay.bayBounds;
    const w = b.maxX - b.minX;
    const d = b.maxZ - b.minZ;
    const geo = this.trackGeo(new THREE.PlaneGeometry(w, d, 42, 48));
    geo.rotateX(-Math.PI * 0.5);
    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b4c63,
        emissive: 0x041d29,
        emissiveIntensity: 0.45,
        roughness: 0.22,
        metalness: 0.28,
        transparent: true,
        opacity: BALANCE.bay.seabed.surfaceTintOpacity,
        side: THREE.DoubleSide,
      }),
    );
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.oceanUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float w1 = sin(transformed.x * 0.045 + uTime * 1.15) * 0.14;
          float w2 = cos(transformed.z * 0.052 + uTime * 0.92) * 0.11;
          transformed.y += w1 + w2;`,
        );
    };
    const ocean = new THREE.Mesh(geo, mat);
    ocean.position.set((b.minX + b.maxX) * 0.5, WATER_SURFACE_Y, (b.minZ + b.maxZ) * 0.5);
    ocean.renderOrder = 2;
    this.root.add(ocean);
  }

  private buildUnderwaterLightShafts(): void {
    const shaftGeo = this.trackGeo(new THREE.CylinderGeometry(1.6, 5.2, 13.5, 8, 1, true));
    const shaftMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x62d2df,
        transparent: true,
        opacity: 0.09,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const rng = seededRand(9021);
    const spots = [
      { x: -395, z: 615 },
      { x: -268, z: 585 },
      { x: -360, z: 1140 },
      { x: -418, z: 1196 },
      { x: -302, z: 1192 },
      ...BALANCE.bay.driftIsland.diveSites.map((s) => ({ x: s.x, z: s.z })),
    ];
    for (let i = 0; i < BALANCE.bay.seabed.lightShaftCount; i++) {
      const base = spots[i % spots.length];
      const mesh = new THREE.Mesh(shaftGeo, shaftMat);
      mesh.position.set(
        base.x + (rng() - 0.5) * 32,
        WATER_SURFACE_Y - 6.4,
        base.z + (rng() - 0.5) * 32,
      );
      mesh.rotation.z = (rng() - 0.5) * 0.14;
      this.lightShafts.push(mesh);
      this.root.add(mesh);
    }
  }

  private buildHarborPierPilings(): void {
    const pilingPositions: { x: number; z: number }[] = [];
    for (const px of [-427, -417, -377, -367]) {
      for (let pz = 540; pz <= 650; pz += 14) {
        pilingPositions.push({ x: px, z: pz });
      }
    }
    const geo = this.trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 1.0, 6));
    const mesh = new THREE.InstancedMesh(geo, this.matPiling, pilingPositions.length);
    pilingPositions.forEach((p, i) => {
      const seaY = Math.min(-4.2, getTerrainHeight(p.x, p.z) - 0.6);
      const topY = 1.45;
      const h = Math.max(2, topY - seaY);
      _pos.set(p.x, seaY + h * 0.5, p.z);
      _quat.identity();
      _scale.set(1, h, 1);
      _mat4.compose(_pos, _quat, _scale);
      mesh.setMatrixAt(i, _mat4);
    });
    mesh.instanceMatrix.needsUpdate = true;
    this.root.add(mesh);
  }

  private buildHarborPatrolStation(): void {
    const ps = BALANCE.bay.patrolStation;
    const g = new THREE.Group();
    g.name = 'killa_harbor_patrol_station';
    this.root.add(g);

    const matConcrete = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x5c646c, roughness: 0.88 }));
    const matDarkSteel = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.58, metalness: 0.62 }));
    const matAccent = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xe6483e }));

    // Waterfront apron pad connecting patrol-srv-bay
    const pad = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(36, 1.2, 26)), matConcrete);
    pad.position.set(ps.centerX, ps.padY - 0.6, ps.centerZ);
    g.add(pad);
    this.addStaticCollider('patrol_pad', ps.centerX, ps.padY - 0.6, ps.centerZ, 36, 1.2, 26, false);

    // Command building
    const bldg = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16, 6.2, 11)), matDarkSteel);
    bldg.position.set(ps.centerX - 6, ps.padY + 3.1, ps.centerZ - 1.5);
    g.add(bldg);
    this.addStaticCollider('patrol_hq', ps.centerX - 6, ps.padY + 3.1, ps.centerZ - 1.5, 16, 6.2, 11, true);
    const stripe = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16.2, 0.35, 11.2)), matAccent);
    stripe.position.set(ps.centerX - 6, ps.padY + 5.7, ps.centerZ - 1.5);
    g.add(stripe);

    // Fuel depot (2 cylindrical tanks)
    for (let i = 0; i < 2; i++) {
      const tank = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.5, 1.5, 6.8, 12)), matConcrete);
      tank.rotation.z = Math.PI * 0.5;
      tank.position.set(ps.centerX + 9.5, ps.padY + 1.8, ps.centerZ - 4 + i * 4.2);
      g.add(tank);
      this.addStaticCollider(`patrol_tank_${i}`, ps.centerX + 9.5, ps.padY + 1.8, ps.centerZ - 4 + i * 4.2, 6.8, 3.0, 3.0, true);
    }

    // Searchlight tower (17.5m tall landmark)
    const tx = ps.centerX + 10;
    const tz = ps.centerZ + 7.5;
    const tower = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.2, ps.towerHeight, 3.2)), matDarkSteel);
    tower.position.set(tx, ps.padY + ps.towerHeight * 0.5, tz);
    g.add(tower);
    this.addStaticCollider('patrol_tower', tx, ps.padY + ps.towerHeight * 0.5, tz, 3.2, ps.towerHeight, 3.2, true);
    const cabin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.0, 2.8, 5.0)), matConcrete);
    cabin.position.set(tx, ps.padY + ps.towerHeight + 1.2, tz);
    g.add(cabin);
    const beacon = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.45, 8, 6)), matAccent);
    beacon.position.set(tx, ps.padY + ps.towerHeight + 3.0, tz);
    g.add(beacon);

    // Sweeping additive searchlight cone on Patrol Station tower
    const beamPivot = new THREE.Group();
    beamPivot.position.set(tx, ps.padY + ps.towerHeight + 0.6, tz);
    const coneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xdff5ff,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const cone = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(16, ps.searchlightRange, 12, 1, true)),
      coneMat,
    );
    cone.rotation.x = Math.PI * 0.5 + 0.19;
    cone.position.set(0, -ps.searchlightRange * 0.095, ps.searchlightRange * 0.48);
    beamPivot.add(cone);
    g.add(beamPivot);
    this.stationBeamPivot = beamPivot;

    // Boat dock extending into Meridian Bay with solid seabed pilings
    const dockLen = ps.dockZEnd - ps.dockZStart;
    const dockMidZ = (ps.dockZStart + ps.dockZEnd) * 0.5;
    const dock = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(10.5, 0.7, dockLen)), matConcrete);
    dock.position.set(ps.centerX, ps.dockDeckY - 0.35, dockMidZ);
    g.add(dock);
    this.addStaticCollider('patrol_dock', ps.centerX, ps.dockDeckY - 0.35, dockMidZ, 10.5, 0.7, dockLen, false);
    const pilingGeo = this.trackGeo(new THREE.CylinderGeometry(0.36, 0.42, 1.0, 6));
    const dockPilings: { x: number; z: number }[] = [];
    for (let z = ps.dockZStart + 4; z <= ps.dockZEnd - 2; z += 9) {
      dockPilings.push({ x: ps.centerX - 4.2, z }, { x: ps.centerX + 4.2, z });
    }
    const pilingMesh = new THREE.InstancedMesh(pilingGeo, this.matPiling, dockPilings.length);
    dockPilings.forEach((p, i) => {
      const seaY = Math.min(-5.2, getTerrainHeight(p.x, p.z) - 0.6);
      const h = Math.max(2, ps.dockDeckY - seaY);
      _pos.set(p.x, seaY + h * 0.5, p.z);
      _quat.identity();
      _scale.set(1, h, 1);
      _mat4.compose(_pos, _quat, _scale);
      pilingMesh.setMatrixAt(i, _mat4);
    });
    pilingMesh.instanceMatrix.needsUpdate = true;
    g.add(pilingMesh);
  }

  private buildBargeGraveyardSilhouette(): void {
    const matSil = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x3b2f2c,
        transparent: true,
        opacity: 0.44,
      }),
    );
    const hullGeo = this.trackGeo(new THREE.BoxGeometry(14, 4.2, 42));
    const mastGeo = this.trackGeo(new THREE.BoxGeometry(2.0, 17, 2.0));
    for (const b of BARGE_GRAVEYARD_SPECS) {
      const hull = new THREE.Mesh(hullGeo, matSil);
      hull.position.set(b.x, WATER_SURFACE_Y + 1.4, b.z);
      hull.rotation.y = b.yaw;
      this.bargeGraveyardSilhouette.add(hull);
      if (b.crane) {
        const mast = new THREE.Mesh(mastGeo, matSil);
        mast.position.set(b.x, WATER_SURFACE_Y + 10.5, b.z);
        this.bargeGraveyardSilhouette.add(mast);
      }
    }
    this.root.add(this.bargeGraveyardSilhouette);
  }

  private buildFloatingBuoys(): void {
    const matBuoy = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xb83c2b, roughness: 0.68, metalness: 0.25 }));
    const matBand = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd9a841, roughness: 0.52, metalness: 0.2 }));
    const matBeacon = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffd07a }));
    const baseGeo = this.trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 1.6, 8));
    const bandGeo = this.trackGeo(new THREE.CylinderGeometry(0.72, 0.92, 1.4, 8));
    const beaconGeo = this.trackGeo(new THREE.SphereGeometry(0.24, 6, 5));
    const chainGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 1.0, 5));

    let idx = 0;
    for (const spot of BAY_HIDE_SPOTS) {
      if (spot.kind !== 'buoy_cluster') continue;
      for (const [ox, oz] of [
        [0, 0],
        [4.2, 2.8],
        [-3.8, 3.4],
      ]) {
        const bg = new THREE.Group();
        const bx = spot.x + ox;
        const bz = spot.z + oz;
        bg.position.set(bx, WATER_SURFACE_Y + 0.35, bz);
        const base = new THREE.Mesh(baseGeo, matBuoy);
        const band = new THREE.Mesh(bandGeo, matBand);
        band.position.y = 1.35;
        const beacon = new THREE.Mesh(beaconGeo, matBeacon);
        beacon.position.y = 2.25;
        const seaY = getTerrainHeight(bx, bz);
        const chLen = Math.max(3, WATER_SURFACE_Y - seaY);
        const chain = new THREE.Mesh(chainGeo, this.matChain);
        chain.scale.set(1, chLen, 1);
        chain.position.y = -chLen * 0.5;
        bg.add(base, band, beacon, chain);
        this.root.add(bg);
        this.buoyMeshes.push({ mesh: bg, phase: idx * 1.17 });
        idx++;
      }
    }
  }

  private loadBargeGraveyard(): void {
    if (this.bargeGraveyardGroup) return;
    const g = new THREE.Group();
    g.name = 'barge_graveyard';
    this.root.add(g);
    this.bargeGraveyardGroup = g;
    this.bargeGraveyardSilhouette.visible = false;

    const trackG = <T extends THREE.BufferGeometry>(geo: T): T => {
      this.bargeGraveyardGeos.push(geo);
      return geo;
    };
    const trackM = <T extends THREE.Material>(mat: T): T => {
      this.bargeGraveyardMats.push(mat);
      return mat;
    };

    const matHullDark = trackM(new THREE.MeshStandardMaterial({ color: 0x3b261e, roughness: 0.9, metalness: 0.48 }));
    const matRope = trackM(new THREE.MeshStandardMaterial({ color: 0x9c8661, roughness: 0.95 }));
    const matCrane = trackM(new THREE.MeshStandardMaterial({ color: 0x7c4328, roughness: 0.78, metalness: 0.5 }));

    for (const b of BARGE_GRAVEYARD_SPECS) {
      const bg = new THREE.Group();
      bg.position.set(b.x, WATER_SURFACE_Y, b.z);
      bg.rotation.y = b.yaw;
      bg.rotation.z = b.tilt;
      g.add(bg);

      // Raised rusted hull leaving passable underwater hide gap underneath (-3.4m to seabed!)
      const hull = new THREE.Mesh(trackG(new THREE.BoxGeometry(b.width, 3.8, b.length)), matHullDark);
      hull.position.y = 0.65;
      bg.add(hull);
      const rim = new THREE.Mesh(trackG(new THREE.BoxGeometry(b.width + 0.5, 0.7, b.length + 0.5)), this.matRust);
      rim.position.y = 2.65;
      bg.add(rim);
      const cabin = new THREE.Mesh(trackG(new THREE.BoxGeometry(b.width * 0.62, 3.4, 7.6)), this.matRust);
      cabin.position.set(0, 4.3, -b.length * 0.3);
      bg.add(cabin);

      // Walkable deck collider (minY above -1.5 so swimming under the hull is completely clear!)
      const colId = `graveyard_${b.id}`;
      this.collisionWorld.addBox({
        id: colId,
        minX: b.x - b.width * 0.48,
        maxX: b.x + b.width * 0.48,
        minY: WATER_SURFACE_Y - 1.0,
        maxY: WATER_SURFACE_Y + 2.75,
        minZ: b.z - b.length * 0.45,
        maxZ: b.z + b.length * 0.45,
        blockCamera: false,
        tag: 'meridian_bay',
        yaw: b.yaw,
        cx: b.x,
        cz: b.z,
        halfW: b.width * 0.48,
        halfD: b.length * 0.45,
      });
      this.bargeGraveyardColliderIds.push(colId);

      // Anchor chains down to seabed
      const seaY = getTerrainHeight(b.x, b.z);
      const chainH = Math.max(4, WATER_SURFACE_Y - seaY);
      for (const czOff of [-b.length * 0.4, b.length * 0.4]) {
        const ch = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.14, 0.14, chainH, 6)), this.matChain);
        ch.position.set(0, -chainH * 0.5, czOff);
        bg.add(ch);
      }

      // Hanging ropes off hull sides
      for (let r = 0; r < 2; r++) {
        const rope = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.05, 0.05, 4.2, 5)), matRope);
        rope.position.set((r === 0 ? -1 : 1) * (b.width * 0.52), 0.2, (r === 0 ? 1 : -1) * b.length * 0.18);
        bg.add(rope);
      }

      // Rusting crane landmark on 3 barges
      if (b.crane) {
        const mast = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.2, 16, 2.2)), matCrane);
        mast.position.set(0, 10.2, 4);
        bg.add(mast);
        const boom = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.1, 1.2, 22)), matCrane);
        boom.position.set(0, 18.6, 12.5);
        boom.rotation.x = -0.34;
        bg.add(boom);
      }
    }
  }

  private disposeBargeGraveyard(): void {
    if (!this.bargeGraveyardGroup) return;
    this.root.remove(this.bargeGraveyardGroup);
    this.bargeGraveyardGroup = null;
    if (this.bargeGraveyardColliderIds.length > 0) {
      this.collisionWorld.removeBoxes(this.bargeGraveyardColliderIds);
      this.bargeGraveyardColliderIds.length = 0;
    }
    for (const geo of this.bargeGraveyardGeos) geo.dispose();
    this.bargeGraveyardGeos.length = 0;
    for (const mat of this.bargeGraveyardMats) mat.dispose();
    this.bargeGraveyardMats.length = 0;
    this.bargeGraveyardSilhouette.visible = true;
  }

  private buildDriftIslandSilhouette(): void {
    const cfg = BALANCE.bay.driftIsland;
    const matSil = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x314047,
        transparent: true,
        opacity: 0.48,
      }),
    );
    const tower = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(2.8, 4.4, 24, 8)), matSil);
    tower.position.set(cfg.places.lighthouse.x, 12, cfg.places.lighthouse.z);
    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(92, 9, 66)), matSil);
    body.position.set(cfg.centerX, 4.5, cfg.centerZ);
    this.driftIslandSilhouette.add(tower, body);
    this.root.add(this.driftIslandSilhouette);
  }

  private buildInitialPatrolBoats(): void {
    const patrolRoutes = WATER_ROUTES.map((r, idx) => ({ r, idx })).filter((x) => x.r.kind === 'patrol');
    const spawns = [
      { routeIndex: patrolRoutes[0].idx, wp: 0 },
      { routeIndex: patrolRoutes[0].idx, wp: 3 },
      { routeIndex: patrolRoutes[1].idx, wp: 1 },
      { routeIndex: patrolRoutes[2].idx, wp: 0 },
    ];
    for (let i = 0; i < spawns.length; i++) {
      this.createPatrolBoat(`killa-boat-${i + 1}`, spawns[i].routeIndex, spawns[i].wp);
    }
  }

  private createPatrolBoat(id: string, routeIndex: number, waypointIndex: number): PatrolBoatEntity | null {
    if (this.boats.length >= BALANCE.bay.patrolBoat.maxBoats) return null;
    const route = WATER_ROUTES[routeIndex] ?? WATER_ROUTES.find((r) => r.kind === 'patrol') ?? WATER_ROUTES[0];
    const wp = route.waypoints[waypointIndex % route.waypoints.length];
    const nextWp = route.waypoints[(waypointIndex + 1) % route.waypoints.length];
    const yaw = Math.atan2(nextWp.x - wp.x, nextWp.z - wp.z);

    const cfg = BALANCE.bay.patrolBoat;
    const group = new THREE.Group();
    group.name = id;

    const hullMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b444d, roughness: 0.45, metalness: 0.62 }));
    const cabinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x525d68, roughness: 0.5, metalness: 0.5 }));
    const navRedMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b30 }));

    // Sleek grey KILLA boat hull + angular bridge cabin
    const hull = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.4, 1.85, 13.4)), hullMat);
    hull.position.y = 0.72;
    group.add(hull);
    const bow = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(2.8, 4.4, 4)), hullMat);
    bow.rotation.x = Math.PI * 0.5;
    bow.rotation.y = Math.PI * 0.25;
    bow.scale.set(1.1, 1.0, 0.48);
    bow.position.set(0, 0.85, 8.2);
    group.add(bow);
    const cabin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.1, 2.2, 4.4)), cabinMat);
    cabin.position.set(0, 2.55, -1.2);
    group.add(cabin);
    const mastLight = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.28, 6, 6)), navRedMat);
    mastLight.position.set(0, 4.2, -1.2);
    group.add(mastLight);

    // Additive searchlight beam + surface splash spot
    const coneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xdff6ff,
        transparent: true,
        opacity: 0.17,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const searchCone = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(cfg.searchlightRadius * 0.78, cfg.searchlightRange, 12, 1, true)),
      coneMat,
    );
    searchCone.rotation.x = -Math.PI * 0.5;
    searchCone.position.set(0, 2.0, cfg.searchlightRange * 0.5);
    group.add(searchCone);

    const spotMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xeafaff,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const searchSpot = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(cfg.searchlightRadius, 18)), spotMat);
    searchSpot.rotation.x = -Math.PI * 0.5;
    searchSpot.position.set(0, 0.12, cfg.searchlightRange * 0.86);
    group.add(searchSpot);

    // Periodic sonar ping expanding torus ring
    const sonarMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x3ef0ff,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const sonarRing = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(0.86, 1.0, 28)), sonarMat);
    sonarRing.rotation.x = -Math.PI * 0.5;
    sonarRing.position.set(0, 0.18, 0);
    group.add(sonarRing);

    // Debug sight & sonar radius rings
    const debugRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x3ef0ff, wireframe: false, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }),
    );
    const debugRing = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(cfg.sonarMaxRadius - 0.6, cfg.sonarMaxRadius, 32)), debugRingMat);
    debugRing.rotation.x = -Math.PI * 0.5;
    debugRing.position.set(0, 0.35, 0);
    debugRing.visible = this.showBoatRadii;
    group.add(debugRing);

    const debugConeMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xff5a4f, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    const debugCone = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(cfg.searchlightRadius * 1.5, cfg.searchlightRange)), debugConeMat);
    debugCone.rotation.x = -Math.PI * 0.5;
    debugCone.position.set(0, 0.38, cfg.searchlightRange * 0.5);
    debugCone.visible = this.showBoatRadii;
    group.add(debugCone);

    group.position.set(wp.x, WATER_SURFACE_Y, wp.z);
    group.rotation.y = yaw;
    this.root.add(group);

    const entity: PatrolBoatEntity = {
      id,
      routeIndex,
      waypointIndex: (waypointIndex + 1) % route.waypoints.length,
      state: 'patrol',
      stateTimer: 0,
      investigateX: wp.x,
      investigateZ: wp.z,
      x: wp.x,
      z: wp.z,
      yaw,
      speed: cfg.patrolSpeed,
      sweepPhase: Math.random() * Math.PI * 2,
      sonarTimer: Math.random() * cfg.sonarIntervalSec,
      sonarRadius: 1,
      sonarActive: false,
      group,
      searchCone,
      searchSpot,
      sonarRing,
      debugRing,
      debugCone,
      searchDirX: Math.sin(yaw),
      searchDirZ: Math.cos(yaw),
    };
    this.boats.push(entity);
    return entity;
  }

  public spawnPatrolBoatNear(x: number, z: number): boolean {
    const patrolIdx = WATER_ROUTES.findIndex((r) => r.kind === 'patrol');
    const boat = this.createPatrolBoat(`killa-boat-dev-${this.boats.length + 1}`, Math.max(0, patrolIdx), 0);
    if (!boat) return false;
    boat.x = x;
    boat.z = z + 38;
    boat.yaw = Math.PI;
    boat.group.position.set(boat.x, WATER_SURFACE_Y, boat.z);
    boat.group.rotation.y = boat.yaw;
    return true;
  }

  private buildDebugOverlay(): void {
    for (const route of WATER_ROUTES) {
      const pts = route.waypoints.map((wp) => new THREE.Vector3(wp.x, WATER_SURFACE_Y + 0.9, wp.z));
      const geo = this.trackGeo(new THREE.BufferGeometry().setFromPoints(pts));
      const color =
        route.kind === 'smuggler' ? 0xf5c258 : route.kind === 'patrol' ? 0xff4b4b : 0x3ef0ff;
      const mat = this.trackMat(new THREE.LineBasicMaterial({ color }));
      const line = new THREE.Line(geo, mat);
      this.debugGroup.add(line);
    }

    // Underwater bay boundary rectangle
    const uw = UNDERWATER_LAYER_VOLUME;
    const bPts = [
      new THREE.Vector3(uw.minX, WATER_SURFACE_Y + 1.2, uw.minZ),
      new THREE.Vector3(uw.maxX, WATER_SURFACE_Y + 1.2, uw.minZ),
      new THREE.Vector3(uw.maxX, WATER_SURFACE_Y + 1.2, uw.maxZ),
      new THREE.Vector3(uw.minX, WATER_SURFACE_Y + 1.2, uw.maxZ),
      new THREE.Vector3(uw.minX, WATER_SURFACE_Y + 1.2, uw.minZ),
    ];
    this.debugGroup.add(
      new THREE.Line(
        this.trackGeo(new THREE.BufferGeometry().setFromPoints(bPts)),
        this.trackMat(new THREE.LineBasicMaterial({ color: 0x00d9ff })),
      ),
    );

    // Hide spot rings
    const hideMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x4bffa5, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
    for (const h of BAY_HIDE_SPOTS) {
      const ring = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(h.radius - 0.5, h.radius, 20)), hideMat);
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.set(h.x, WATER_SURFACE_Y + 0.45, h.z);
      this.debugGroup.add(ring);
    }
  }

  public setShowWaterRoutes(show: boolean): void {
    this.showWaterRoutes = show;
    this.debugGroup.visible = show;
  }

  public isShowingWaterRoutes(): boolean {
    return this.showWaterRoutes;
  }

  public setShowBoatRadii(show: boolean): void {
    this.showBoatRadii = show;
    for (const b of this.boats) {
      b.debugRing.visible = show;
      b.debugCone.visible = show;
    }
  }

  public isShowingBoatRadii(): boolean {
    return this.showBoatRadii;
  }

  public setDriftLighthouseLit(lit: boolean): void {
    this.driftIsland?.setLighthouseLit(lit);
  }

  public isDriftLighthouseLit(): boolean {
    return this.driftIsland?.isLighthouseLit() ?? false;
  }

  public emitSplash(x: number, z: number, intensity = 1): void {
    const p = this.splashes[this.splashCursor];
    this.splashCursor = (this.splashCursor + 1) % this.splashes.length;
    p.active = true;
    p.x = x;
    p.y = WATER_SURFACE_Y + 0.08;
    p.z = z;
    p.life = 0;
    p.maxLife = 0.65 + intensity * 0.35;
    p.scale = 0.8 + intensity * 1.4;
  }

  public emitBubbles(x: number, y: number, z: number, count = 3): void {
    for (let i = 0; i < count; i++) {
      const p = this.bubbles[this.bubbleCursor];
      this.bubbleCursor = (this.bubbleCursor + 1) % this.bubbles.length;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.6;
      p.y = y + (Math.random() - 0.5) * 0.4;
      p.z = z + (Math.random() - 0.5) * 0.6;
      p.vx = (Math.random() - 0.5) * 0.45;
      p.vy = 1.6 + Math.random() * 1.6;
      p.vz = (Math.random() - 0.5) * 0.45;
      p.life = 0;
      p.maxLife = 0.9 + Math.random() * 1.1;
      p.scale = 0.7 + Math.random() * 1.1;
    }
  }

  public emitFireFizzle(x: number, y: number, z: number): void {
    this.emitBubbles(x, y, z, BALANCE.bay.swimming.fireFizzleBubbleCount);
    this.playCue('fizzle');
  }

  public notifyWaterSplash(x: number, z: number, intensity = 1): void {
    this.emitSplash(x, z, intensity);
    this.playCue('splash');
    const hearR = BALANCE.bay.patrolBoat.noiseHearRadius * (0.55 + intensity * 0.55);
    const hearR2 = hearR * hearR;
    for (const b of this.boats) {
      const dx = x - b.x;
      const dz = z - b.z;
      if (dx * dx + dz * dz <= hearR2 && b.state !== 'chase') {
        b.state = 'investigate';
        b.stateTimer = BALANCE.bay.patrolBoat.investigateDurationSec;
        b.investigateX = x;
        b.investigateZ = z;
      }
    }
  }

  private playCue(kind: 'sonar' | 'alert' | 'splash' | 'fizzle' | 'gasp'): void {
    try {
      const now = performance.now();
      if (kind !== 'alert' && now - this.lastAudioTime < 140) return;
      this.lastAudioTime = now;
      if (typeof window === 'undefined') return;
      if (!this.audioCtx) {
        const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.audioCtx = new Ctor();
      }
      if (this.audioCtx.state === 'suspended') return;
      const t = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      if (kind === 'sonar') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1180, t);
        osc.frequency.exponentialRampToValueAtTime(840, t + 0.35);
        gain.gain.setValueAtTime(0.03, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        osc.start(t);
        osc.stop(t + 0.4);
      } else if (kind === 'alert') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(520, t);
        osc.frequency.linearRampToValueAtTime(760, t + 0.14);
        gain.gain.setValueAtTime(0.04, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
        osc.start(t);
        osc.stop(t + 0.28);
      } else if (kind === 'fizzle') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(290, t);
        osc.frequency.exponentialRampToValueAtTime(95, t + 0.22);
        gain.gain.setValueAtTime(0.035, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        osc.start(t);
        osc.stop(t + 0.26);
      } else if (kind === 'gasp') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, t);
        osc.frequency.exponentialRampToValueAtTime(340, t + 0.22);
        gain.gain.setValueAtTime(0.05, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
        osc.start(t);
        osc.stop(t + 0.28);
      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(140, t);
        osc.frequency.exponentialRampToValueAtTime(65, t + 0.16);
        gain.gain.setValueAtTime(0.025, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        osc.start(t);
        osc.stop(t + 0.2);
      }
    } catch {
      // Ignore audio errors if blocked by autoplay policies
    }
  }

  public playGaspCue(): void {
    this.playCue('gasp');
  }

  private buildChunk(cx: number, cz: number): BayChunkRecord {
    const size = BALANCE.bay.chunkSize;
    const minX = cx * size;
    const minZ = cz * size;
    const group = new THREE.Group();
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    // Seabed terrain patch matching TerrainHeight
    const segs = 12;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const wx = minX + size * 0.5 + pos.getX(i);
      const wz = minZ + size * 0.5 + pos.getZ(i);
      const wy = Math.min(WATER_SURFACE_Y - 0.1, getTerrainHeight(wx, wz));
      pos.setY(i, wy);
    }
    geo.computeVertexNormals();
    geometries.push(geo);

    const seabedMesh = new THREE.Mesh(geo, this.matSeabed);
    seabedMesh.position.set(minX + size * 0.5, 0, minZ + size * 0.5);
    group.add(seabedMesh);

    const rng = seededRand(hashChunk(cx, cz));

    // Instanced swaying kelp strands
    const kelpCount = BALANCE.bay.seabed.kelpCountPerChunk;
    const kelpGeo = new THREE.PlaneGeometry(0.95, 4.8);
    geometries.push(kelpGeo);
    const kelpMesh = new THREE.InstancedMesh(kelpGeo, this.matKelp, kelpCount);
    for (let i = 0; i < kelpCount; i++) {
      const kx = minX + rng() * size;
      const kz = minZ + rng() * size;
      const sy = getTerrainHeight(kx, kz);
      const h = Math.min(1.3, Math.max(0.4, (WATER_SURFACE_Y - sy) / 6.5));
      _pos.set(kx, sy + 2.1 * h, kz);
      _quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rng() * Math.PI);
      _scale.set(0.8 + rng() * 0.5, h, 1);
      _mat4.compose(_pos, _quat, _scale);
      kelpMesh.setMatrixAt(i, _mat4);
    }
    kelpMesh.instanceMatrix.needsUpdate = true;
    group.add(kelpMesh);

    // Instanced seabed rocks / derelict debris clusters
    const debrisCount = BALANCE.bay.seabed.debrisCountPerChunk;
    const debrisGeo = new THREE.DodecahedronGeometry(0.95, 0);
    geometries.push(debrisGeo);
    const debrisMesh = new THREE.InstancedMesh(debrisGeo, this.matDebris, debrisCount);
    for (let i = 0; i < debrisCount; i++) {
      const dx = minX + rng() * size;
      const dz = minZ + rng() * size;
      const sy = getTerrainHeight(dx, dz);
      _pos.set(dx, sy + 0.35, dz);
      _quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rng() * Math.PI * 2);
      _scale.set(0.9 + rng() * 1.6, 0.55 + rng() * 0.9, 0.9 + rng() * 1.5);
      _mat4.compose(_pos, _quat, _scale);
      debrisMesh.setMatrixAt(i, _mat4);
    }
    debrisMesh.instanceMatrix.needsUpdate = true;
    group.add(debrisMesh);

    // Underwater derelict wreck ribs & anchor chain in deeper seabed chunks
    const midX = minX + size * 0.5;
    const midZ = minZ + size * 0.5;
    const midSeaY = getTerrainHeight(midX, midZ);
    const di = BALANCE.bay.driftIsland;
    const farFromIsland = Math.hypot(midX - di.centerX, midZ - di.centerZ) > di.fogInnerRadius + 30;
    if (midSeaY <= -7.2 && farFromIsland && rng() < 0.58) {
      const wx = minX + 42 + rng() * (size - 84);
      const wz = minZ + 42 + rng() * (size - 84);
      const wy = getTerrainHeight(wx, wz);
      const wreckGroup = new THREE.Group();
      wreckGroup.position.set(wx, wy + 0.2, wz);
      wreckGroup.rotation.y = rng() * Math.PI * 2;
      const ribGeo = new THREE.BoxGeometry(0.45, 2.4, 7.2);
      const keelGeo = new THREE.BoxGeometry(15.5, 0.7, 2.8);
      const chainGeo = new THREE.CylinderGeometry(0.11, 0.11, Math.max(3.5, WATER_SURFACE_Y - wy - 1.2), 5);
      geometries.push(ribGeo, keelGeo, chainGeo);
      const keel = new THREE.Mesh(keelGeo, this.matRust);
      keel.position.y = 0.2;
      wreckGroup.add(keel);
      for (let r = -2; r <= 2; r++) {
        const rib = new THREE.Mesh(ribGeo, this.matRust);
        rib.position.set(r * 3.1, 1.0, 0);
        rib.rotation.z = (r % 2 === 0 ? 1 : -1) * 0.12;
        wreckGroup.add(rib);
      }
      const chain = new THREE.Mesh(chainGeo, this.matChain);
      chain.position.set(6.5, (WATER_SURFACE_Y - wy - 1.2) * 0.5, 0.8);
      chain.rotation.z = 0.18;
      wreckGroup.add(chain);
      group.add(wreckGroup);
    }

    this.chunksGroup.add(group);
    return { key: `${cx},${cz}`, cx, cz, group, geometries, materials };
  }

  private disposeChunk(rec: BayChunkRecord): void {
    this.chunksGroup.remove(rec.group);
    for (const g of rec.geometries) g.dispose();
    for (const m of rec.materials) m.dispose();
  }

  private updateStreaming(playerPos: THREE.Vector3): void {
    const b = BALANCE.bay.bayBounds;
    const size = BALANCE.bay.chunkSize;
    const loadR = BALANCE.bay.streamLoadRadius;
    const unloadR = BALANCE.bay.streamUnloadRadius;

    const minCx = Math.floor(b.minX / size);
    const maxCx = Math.floor(b.maxX / size);
    const minCz = Math.floor(b.minZ / size);
    const maxCz = Math.floor(b.maxZ / size);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = `${cx},${cz}`;
        const midX = (cx + 0.5) * size;
        const midZ = (cz + 0.5) * size;
        const d = Math.hypot(playerPos.x - midX, playerPos.z - midZ);
        if (d <= loadR && !this.chunks.has(key)) {
          this.chunks.set(key, this.buildChunk(cx, cz));
        } else if (d > unloadR && this.chunks.has(key)) {
          const rec = this.chunks.get(key)!;
          this.disposeChunk(rec);
          this.chunks.delete(key);
        }
      }
    }

    // Stream the Barge Graveyard in/out cleanly around its anchor
    const bgCfg = BALANCE.bay.bargeGraveyard;
    const bgDist = Math.hypot(playerPos.x - bgCfg.centerX, playerPos.z - bgCfg.centerZ);
    if (bgDist <= loadR + 80 && !this.bargeGraveyardGroup) {
      this.loadBargeGraveyard();
    } else if (bgDist > unloadR + 120 && this.bargeGraveyardGroup) {
      this.disposeBargeGraveyard();
    }

    // Stream Drift Island in/out cleanly around its anchor
    const di = BALANCE.bay.driftIsland;
    const diDist = Math.hypot(playerPos.x - di.centerX, playerPos.z - di.centerZ);
    if (diDist <= loadR + 80 && !this.driftIsland) {
      this.driftIsland = buildDriftIsland(this.collisionWorld);
      this.root.add(this.driftIsland.group);
      this.driftIslandSilhouette.visible = false;
    } else if (diDist > unloadR + 120 && this.driftIsland) {
      this.driftIsland.dispose();
      this.driftIsland = null;
      this.driftIslandSilhouette.visible = true;
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerSpeedXZ: number,
    playerInWater: boolean,
    playerSubmerged: boolean,
    fogGateActive: boolean,
  ): MeridianBayUpdateResult {
    if (this.disposed) {
      return {
        fogPushX: 0,
        fogPushZ: 0,
        fogPushRatio: 0,
        insideDriftIsland: false,
        nearLighthouseLamp: false,
        nearestDiveSiteLabel: null,
        hideSpotKind: null,
        patrolDetectRatio: 0,
        patrolAlertState: 'patrol',
        patrolActiveCount: 0,
        sonarPingFlash: 0,
        bayChunksLoaded: 0,
      };
    }

    this.timeSec += dt;
    this.oceanUniforms.uTime.value = this.timeSec;
    this.causticsTex.offset.x = (this.timeSec * BALANCE.bay.seabed.causticScrollSpeed) % 1;
    this.causticsTex.offset.y = (this.timeSec * BALANCE.bay.seabed.causticScrollSpeed * 0.65) % 1;

    if (this.stationBeamPivot) {
      this.stationBeamPivot.rotation.y = Math.sin(this.timeSec * BALANCE.bay.patrolStation.searchlightSweepSpeed) * 0.85;
    }

    // Stream seabed chunks & Drift Island
    this.updateStreaming(playerPos);

    // Update Drift Island village, fog bank & gentle current pushback
    let fogPushX = 0;
    let fogPushZ = 0;
    let fogPushRatio = 0;
    let insideDriftIsland = false;
    let nearLighthouseLamp = false;
    let nearestDiveSiteLabel: string | null = null;
    if (this.driftIsland) {
      const dr = this.driftIsland.update(dt, playerPos, fogGateActive, this.timeSec);
      fogPushX = dr.fogPushX;
      fogPushZ = dr.fogPushZ;
      fogPushRatio = dr.fogPushRatio;
      insideDriftIsland = dr.insideIsland;
      nearLighthouseLamp = dr.nearLighthouseLamp;
      nearestDiveSiteLabel = dr.nearestDiveSiteLabel;
    }

    // Light shafts shimmer gently
    for (let i = 0; i < this.lightShafts.length; i++) {
      this.lightShafts[i].rotation.x = Math.sin(this.timeSec * 0.4 + i) * 0.05;
    }

    // Bob floating channel buoys gently
    for (let i = 0; i < this.buoyMeshes.length; i++) {
      const bm = this.buoyMeshes[i];
      bm.mesh.position.y = WATER_SURFACE_Y + 0.35 + Math.sin(this.timeSec * 1.45 + bm.phase) * 0.14;
      bm.mesh.rotation.z = Math.sin(this.timeSec * 1.15 + bm.phase) * 0.08;
    }

    // Hide spot check (under piers, barge hull gaps, buoys, debris/kelp)
    const hideSpot = playerInWater ? getBayHideSpotAt(playerPos.x, playerPos.y, playerPos.z) : null;
    const hideSpotKind: MeridianBayUpdateResult['hideSpotKind'] = !hideSpot
      ? null
      : hideSpot.kind === 'pier_shadow'
        ? 'pier'
        : hideSpot.kind === 'barge_gap'
          ? 'barge'
          : hideSpot.kind === 'buoy_cluster'
            ? 'buoy'
            : 'debris';

    // Update KILLA Patrol Boats AI (simulate only boats near player)
    const cfg = BALANCE.bay.patrolBoat;
    let anyDetecting = false;
    let highestState: PatrolBoatAlertState = 'patrol';
    let patrolActiveCount = 0;
    this.sonarPingFlash = Math.max(0, this.sonarPingFlash - dt * 1.4);

    for (const b of this.boats) {
      const distPlayer = Math.hypot(playerPos.x - b.x, playerPos.z - b.z);
      if (distPlayer > cfg.activeSimRadius) continue;
      patrolActiveCount++;

      // Target position based on AI state
      const route = WATER_ROUTES[b.routeIndex];
      let targetX = b.investigateX;
      let targetZ = b.investigateZ;
      let desiredSpeed: number = cfg.patrolSpeed;

      if (b.state === 'patrol') {
        const wp = route.waypoints[b.waypointIndex];
        targetX = wp.x;
        targetZ = wp.z;
        if (Math.hypot(targetX - b.x, targetZ - b.z) < 12) {
          b.waypointIndex = (b.waypointIndex + 1) % route.waypoints.length;
        }
      } else if (b.state === 'investigate') {
        desiredSpeed = cfg.investigateSpeed;
        b.stateTimer -= dt;
        if (Math.hypot(targetX - b.x, targetZ - b.z) < 14 || b.stateTimer <= 0) {
          b.state = 'search';
          b.stateTimer = cfg.searchDurationSec;
        }
      } else if (b.state === 'chase') {
        desiredSpeed = cfg.chaseSpeed;
        targetX = playerPos.x;
        targetZ = playerPos.z;
        b.investigateX = playerPos.x;
        b.investigateZ = playerPos.z;
        b.stateTimer -= dt;
        if (b.stateTimer <= 0 || playerSubmerged) {
          b.state = 'search';
          b.stateTimer = cfg.searchDurationSec;
        }
      } else {
        desiredSpeed = cfg.patrolSpeed * 0.65;
        b.stateTimer -= dt;
        targetX = b.investigateX + Math.cos(this.timeSec * 0.55) * 26;
        targetZ = b.investigateZ + Math.sin(this.timeSec * 0.55) * 26;
        if (b.stateTimer <= 0) b.state = 'patrol';
      }

      const targetYaw = Math.atan2(targetX - b.x, targetZ - b.z);
      let dYaw = targetYaw - b.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      b.yaw += Math.max(-cfg.turnSpeed * dt, Math.min(cfg.turnSpeed * dt, dYaw));
      b.speed += (desiredSpeed - b.speed) * Math.min(1, dt * 2.5);
      b.x += Math.sin(b.yaw) * b.speed * dt;
      b.z += Math.cos(b.yaw) * b.speed * dt;
      b.group.position.set(b.x, WATER_SURFACE_Y + Math.sin(this.timeSec * 1.9 + b.sweepPhase) * 0.08, b.z);
      b.group.rotation.y = b.yaw;

      // Sweeping searchlight cone
      const sweep = Math.sin(this.timeSec * cfg.searchlightSweepFreq + b.sweepPhase) * cfg.searchlightSweepAmp;
      b.searchCone.rotation.y = sweep;
      const sx = Math.sin(b.yaw + sweep);
      const sz = Math.cos(b.yaw + sweep);
      b.searchDirX = sx;
      b.searchDirZ = sz;
      const spotDist = cfg.searchlightRange * 0.86;
      b.searchSpot.position.set(Math.sin(sweep) * spotDist, 0.14, Math.cos(sweep) * spotDist);

      // Searchlight detection: ONLY catches player on the surface (submerged stays hidden!)
      if (playerInWater && !playerSubmerged && !hideSpot) {
        const spotWx = b.x + sx * spotDist;
        const spotWz = b.z + sz * spotDist;
        const dSpot = Math.hypot(playerPos.x - spotWx, playerPos.z - spotWz);
        if (dSpot <= cfg.searchlightRadius) {
          anyDetecting = true;
          this.patrolDetectRatio = Math.min(1, this.patrolDetectRatio + cfg.detectFillPerSec * dt);
          if (this.patrolDetectRatio >= 1 && b.state !== 'chase') {
            b.state = 'chase';
            b.stateTimer = 8.0;
            const now = performance.now();
            if (now - this.lastAlertChirpAt > 2500) {
              this.lastAlertChirpAt = now;
              this.playCue('alert');
            }
          } else if (this.patrolDetectRatio >= 0.45 && b.state === 'patrol') {
            b.state = 'investigate';
            b.stateTimer = cfg.investigateDurationSec;
            b.investigateX = playerPos.x;
            b.investigateZ = playerPos.z;
          }
        }
      }

      // Periodic Sonar Ping (reveals fast-moving player unless hidden still)
      b.sonarTimer -= dt;
      if (b.sonarTimer <= 0) {
        b.sonarTimer = cfg.sonarIntervalSec;
        b.sonarActive = true;
        b.sonarRadius = 2.0;
        if (distPlayer <= cfg.sonarMaxRadius + 40) {
          this.playCue('sonar');
        }
      }
      if (b.sonarActive) {
        b.sonarRadius += cfg.sonarExpandSpeed * dt;
        b.sonarRing.scale.set(b.sonarRadius, b.sonarRadius, 1);
        const sMat = b.sonarRing.material as THREE.MeshBasicMaterial;
        sMat.opacity = Math.max(0, 0.45 * (1 - b.sonarRadius / cfg.sonarMaxRadius));
        if (
          playerInWater &&
          Math.abs(distPlayer - b.sonarRadius) < 3.8 &&
          playerSpeedXZ > cfg.sonarFastSpeedThreshold &&
          !hideSpot
        ) {
          this.sonarPingFlash = 1.0;
          this.patrolDetectRatio = Math.min(1, this.patrolDetectRatio + 0.42);
          b.state = 'investigate';
          b.stateTimer = cfg.investigateDurationSec;
          b.investigateX = playerPos.x;
          b.investigateZ = playerPos.z;
        }
        if (b.sonarRadius >= cfg.sonarMaxRadius) {
          b.sonarActive = false;
          sMat.opacity = 0;
        }
      }

      const rank = (s: PatrolBoatAlertState) =>
        s === 'chase' ? 3 : s === 'investigate' ? 2 : s === 'search' ? 1 : 0;
      if (rank(b.state) > rank(highestState)) highestState = b.state;
    }

    if (!anyDetecting) {
      this.patrolDetectRatio = Math.max(0, this.patrolDetectRatio - cfg.detectDecayPerSec * dt);
    }

    // Continuous low-frequency audible engine hum modulated by nearest patrol boat
    let nearestBoatDist = Infinity;
    for (const b of this.boats) {
      const d = Math.hypot(playerPos.x - b.x, playerPos.z - b.z);
      if (d < nearestBoatDist) nearestBoatDist = d;
    }
    this.updateEngineHum(nearestBoatDist, cfg.engineAudioRadius);

    // Update pooled splashes
    let dirtySplashes = false;
    for (let i = 0; i < this.splashes.length; i++) {
      const p = this.splashes[i];
      if (!p.active) continue;
      dirtySplashes = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _pos.set(0, -999, 0);
        _scale.set(0.001, 0.001, 0.001);
      } else {
        const t = p.life / p.maxLife;
        const r = p.scale * (0.4 + t * 2.1);
        _pos.set(p.x, p.y, p.z);
        _scale.set(r, 1, r);
      }
      _quat.identity();
      _mat4.compose(_pos, _quat, _scale);
      this.splashMesh.setMatrixAt(i, _mat4);
    }
    if (dirtySplashes) this.splashMesh.instanceMatrix.needsUpdate = true;

    // Update pooled bubbles
    let dirtyBubbles = false;
    for (let i = 0; i < this.bubbles.length; i++) {
      const p = this.bubbles[i];
      if (!p.active) continue;
      dirtyBubbles = true;
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.life >= p.maxLife || p.y >= WATER_SURFACE_Y) {
        p.active = false;
        _pos.set(0, -999, 0);
        _scale.set(0.001, 0.001, 0.001);
      } else {
        const s = p.scale * (1 - (p.life / p.maxLife) * 0.35);
        _pos.set(p.x, p.y, p.z);
        _scale.set(s, s, s);
      }
      _quat.identity();
      _mat4.compose(_pos, _quat, _scale);
      this.bubbleMesh.setMatrixAt(i, _mat4);
    }
    if (dirtyBubbles) this.bubbleMesh.instanceMatrix.needsUpdate = true;

    return {
      fogPushX,
      fogPushZ,
      fogPushRatio,
      insideDriftIsland,
      nearLighthouseLamp,
      nearestDiveSiteLabel,
      hideSpotKind,
      patrolDetectRatio: this.patrolDetectRatio,
      patrolAlertState: highestState,
      patrolActiveCount,
      sonarPingFlash: this.sonarPingFlash,
      bayChunksLoaded: this.chunks.size,
    };
  }

  private updateEngineHum(nearestDist: number, maxRadius: number): void {
    try {
      const targetGain =
        nearestDist >= maxRadius ? 0 : Math.pow(1 - nearestDist / maxRadius, 1.8) * 0.038;
      if (targetGain <= 0.0005 && !this.engineOsc) return;
      if (!this.audioCtx) {
        if (typeof window === 'undefined') return;
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.audioCtx = new Ctor();
      }
      if (this.audioCtx.state === 'suspended') return;
      if (!this.engineOsc || !this.engineGain) {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 54;
        gain.gain.value = 0;
        const filter = this.audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 140;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start();
        this.engineOsc = osc;
        this.engineGain = gain;
      }
      const t = this.audioCtx.currentTime;
      this.engineGain.gain.setTargetAtTime(targetGain, t, 0.14);
      this.engineOsc.frequency.setTargetAtTime(48 + targetGain * 340, t, 0.18);
    } catch {
      // Ignore Web Audio errors when blocked by autoplay policies
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (const rec of this.chunks.values()) {
      this.disposeChunk(rec);
    }
    this.chunks.clear();
    this.disposeBargeGraveyard();
    if (this.driftIsland) {
      this.driftIsland.dispose();
      this.driftIsland = null;
    }
    if (this.staticColliderIds.length > 0) {
      this.collisionWorld.removeBoxes(this.staticColliderIds);
      this.staticColliderIds.length = 0;
    }
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
    for (const t of this.sharedTexs) t.dispose();
    if (this.engineOsc) {
      try {
        this.engineOsc.stop();
        this.engineOsc.disconnect();
      } catch {
        // Already stopped
      }
      this.engineOsc = null;
    }
    if (this.engineGain) {
      this.engineGain.disconnect();
      this.engineGain = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.root.removeFromParent();
  }
}
