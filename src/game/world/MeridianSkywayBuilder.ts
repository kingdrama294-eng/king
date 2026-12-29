import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';
import { NightGlowPool } from './NightGlowPool';
import {
  querySkywayCorridor,
  SHARED_SKYWAY_ROUTE,
  SKYWAY_DECK_COLLIDER_THICKNESS,
  SKYWAY_FLYING_LANE_BANDS,
  SKYWAY_GROUND_LANE_OFFSETS,
  SKYWAY_ROUTE_HALF_WIDTH,
  SKYWAY_ROUTE_WIDTH,
  SKYWAY_TUNNEL_CLEAR_HEIGHT,
  SkywayCorridorHit,
  SkywayValidationReport,
} from './SkywayRoute';
import { getTerrainHeight } from './TerrainHeight';

export const SKYWAY_DECK_WIDTH = SKYWAY_ROUTE_WIDTH; // 42m (12 lanes + shoulders + central divider)
export const SKYWAY_HALF_WIDTH = SKYWAY_ROUTE_HALF_WIDTH;
export const SKYWAY_TUNNEL_T_START = SHARED_SKYWAY_ROUTE.tunnelTStart;
export const SKYWAY_TUNNEL_T_END = SHARED_SKYWAY_ROUTE.tunnelTEnd;
export const SKYWAY_BRIDGE_T_START = SHARED_SKYWAY_ROUTE.bridgeTStart;
export const SKYWAY_BRIDGE_T_END = SHARED_SKYWAY_ROUTE.bridgeTEnd;
export const SKYWAY_TOWER_1_T = SHARED_SKYWAY_ROUTE.tower1T;
export const SKYWAY_TOWER_2_T = SHARED_SKYWAY_ROUTE.tower2T;
export const SKYWAY_TOTAL_LENGTH_FALLBACK = SHARED_SKYWAY_ROUTE.totalLength;

export const SKYWAY_ANCHOR_POS = new THREE.Vector3(38, 29, 328);
export const SKYWAY_BRIDGE_CENTER_POS = new THREE.Vector3(-495, 31, 588);

const UP_VEC = new THREE.Vector3(0, 1, 0);
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _tA = new THREE.Vector3();
const _rA = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _col = new THREE.Color();

const NEAR_TRAFFIC_SIM_DIST = 145;
const NEAR_TRAFFIC_SIM_DIST_SQ = NEAR_TRAFFIC_SIM_DIST * NEAR_TRAFFIC_SIM_DIST;
const CAR_COLLIDER_HALF_W_BASE = 1.08;
const CAR_COLLIDER_HALF_D_BASE = 2.45;
const CAR_SAFE_GAP_M = 12.0;

interface SkywayRoadCar {
  id: number;
  colliderId: string;
  colliderActive: boolean;
  t: number;
  speed: number;
  targetSpeed: number;
  dir: 1 | -1;
  laneIndex: number;
  laneOffset: number;
  targetLaneOffset: number;
  heightOffset: number;
  scaleLen: number;
  scaleWid: number;
  scaleHgt: number;
  isTruck: boolean;
  colorHex: number;
  accumDt: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  yaw: number;
  lastStepDx: number;
  lastStepDz: number;
  respawnTimer: number;
  grabbed: boolean;
  pushed: boolean;
  pushVx: number;
  pushVy: number;
  pushVz: number;
}

interface SkywayFlyCar {
  t: number;
  speed: number;
  dir: 1 | -1;
  laneOffset: number;
  altOffset: number;
  bobPhase: number;
  scale: number;
  accumDt: number;
  worldX: number;
  worldY: number;
  worldZ: number;
}

interface ThrownVehicleState {
  active: boolean;
  carIndex: number;
  mesh: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  isTruck: boolean;
}

export interface SkywayBlockedZone {
  x: number;
  z: number;
  radius: number;
}

export interface SkywayTrafficUpdateCallbacks {
  onDamagePlayer?: (amount: number, knockDir: THREE.Vector3) => void;
  onBouncePlayer?: (knockDir: THREE.Vector3, strength: number) => void;
  onThrownVehicleHit?: (pos: THREE.Vector3, radius: number, damage: number) => void;
}

function makeDigitalGantryTexture(
  title: string,
  subtitle: string,
  accentCss: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#060c18';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < canvas.height; y += 6) {
    ctx.fillRect(0, y, canvas.width, 2);
  }

  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  ctx.fillStyle = accentCss;
  ctx.fillRect(28, 32, 16, canvas.height - 64);
  ctx.fillRect(canvas.width - 44, 32, 16, canvas.height - 64);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 56px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, canvas.width / 2, 96);

  ctx.fillStyle = accentCss;
  ctx.font = 'bold 30px monospace';
  ctx.fillText(subtitle, canvas.width / 2, 148);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTowerGlassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0c192d';
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 0; y < 512; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      const lit = Math.sin(x * 0.37 + y * 0.91) > 0.15;
      if (lit) {
        ctx.fillStyle =
          (x + y) % 48 === 0 ? 'rgba(56,189,248,0.42)' : 'rgba(226,232,240,0.22)';
      } else {
        ctx.fillStyle = 'rgba(15,32,58,0.72)';
      }
      ctx.fillRect(x + 2, y + 2, 12, 12);
    }
  }
  ctx.fillStyle = 'rgba(148,163,184,0.18)';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(0, y, 256, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Builds a ribbon BufferGeometry swept along a CatmullRomCurve3.
 */
function buildCurveRibbonGeo(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  width: number,
  thickness: number,
  yOffset = 0,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const hw = width * 0.5;
  const ringVerts = 4;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, _pA);
    curve.getTangentAt(t, _tA).normalize();
    _rA.crossVectors(_tA, UP_VEC).normalize();

    const yTop = _pA.y + yOffset;
    const yBot = yTop - thickness;

    positions.push(_pA.x - _rA.x * hw, yTop, _pA.z - _rA.z * hw);
    uvs.push(0, t * 24);
    positions.push(_pA.x + _rA.x * hw, yTop, _pA.z + _rA.z * hw);
    uvs.push(1, t * 24);
    positions.push(_pA.x + _rA.x * hw, yBot, _pA.z + _rA.z * hw);
    uvs.push(1, t * 24);
    positions.push(_pA.x - _rA.x * hw, yBot, _pA.z - _rA.z * hw);
    uvs.push(0, t * 24);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * ringVerts;
    const b = (i + 1) * ringVerts;
    indices.push(a + 0, b + 0, b + 1, a + 0, b + 1, a + 1);
    indices.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
    indices.push(a + 2, b + 2, b + 3, a + 2, b + 3, a + 3);
    indices.push(a + 3, b + 3, b + 0, a + 3, b + 0, a + 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Permanent 2030 open-world landmark generated from SHARED_SKYWAY_ROUTE:
 * - Single source of truth for visuals, thick oriented collision, lane markers,
 *   ground traffic, flying-car lanes, bored office tower tunnel, and Skyway Bridge.
 */
export class MeridianSkywayBuilder {
  public readonly root = new THREE.Group();
  public readonly curve: THREE.CatmullRomCurve3 = SHARED_SKYWAY_ROUTE.curve;
  public readonly totalLength: number = SHARED_SKYWAY_ROUTE.totalLength;

  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly colliderIds: string[] = [];
  private readonly bridgeDeckColliderIds: string[] = [];

  private roadCars: SkywayRoadCar[] = [];
  private roadBodyInst!: THREE.InstancedMesh;
  private roadCanopyInst!: THREE.InstancedMesh;
  private roadLightInst!: THREE.InstancedMesh;

  private flyCars: SkywayFlyCar[] = [];
  private flyBodyInst!: THREE.InstancedMesh;
  private flyGlowInst!: THREE.InstancedMesh;

  private thrownVehicles: ThrownVehicleState[] = [];
  private grabbedCarIndex: number | null = null;
  private grabbedMesh: THREE.Group;
  private grabbedBodyMat: THREE.MeshStandardMaterial;

  private blockedZones: SkywayBlockedZone[] = [];
  private trafficDensity = 1.0;
  private trafficVisible = true;
  private trafficFrozen = false;
  private bridgeCollidersEnabled = true;
  private frozenTrafficSnapshot:
    | {
        t: number;
        speed: number;
        laneOffset: number;
        worldX: number;
        worldY: number;
        worldZ: number;
        yaw: number;
      }[]
    | null = null;
  private hitCooldown = 0;
  private flyBounceCooldown = 0;
  public safetyNetSaves = 0;

  private laneMarkerMat!: THREE.MeshBasicMaterial;
  private cableMat!: THREE.MeshBasicMaterial;
  private glowPulseTime = 0;
  private frameCounter = 0;
  private nightFactor = 0.5;
  private activeVehicleColliders = 0;
  private lastValidationReport: SkywayValidationReport | null = null;

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
  ) {
    this.root.name = 'MeridianSkyway';
    scene.add(this.root);

    // Pooled grabbed vehicle preview mesh
    this.grabbedBodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.72 }),
    );
    this.grabbedMesh = this.buildSingleCarMesh(this.grabbedBodyMat);
    this.grabbedMesh.visible = false;
    this.root.add(this.grabbedMesh);

    // Pooled thrown vehicle meshes (max 3 simultaneous projectiles)
    for (let i = 0; i < 3; i++) {
      const bm = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.7 }),
      );
      const mesh = this.buildSingleCarMesh(bm);
      mesh.visible = false;
      this.root.add(mesh);
      this.thrownVehicles.push({
        active: false,
        carIndex: -1,
        mesh,
        bodyMat: bm,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        damage: 85,
        isTruck: false,
      });
    }

    this.buildDeckAndBarriers();
    this.buildPillars();
    this.buildLaneMarkersAndLights();
    this.buildGantries();
    this.buildBoredOfficeTowerTunnel();
    this.buildSkywayBridge();
    this.buildExpressRampLink();
    this.buildSolidRouteColliders();
    this.buildInstancedTraffic();
  }

  private buildSingleCarMesh(bodyMat: THREE.MeshStandardMaterial): THREE.Group {
    const g = new THREE.Group();
    const b = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.1, 0.85, 4.8)), bodyMat);
    const c = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.75, 0.62, 2.45)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.1, metalness: 0.9 })),
    );
    c.position.set(0, 0.56, -0.25);
    g.add(b, c);
    return g;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.textures.push(t);
    return t;
  }

  public sampleAt(
    t: number,
    outPos: THREE.Vector3,
    outTangent?: THREE.Vector3,
    outRight?: THREE.Vector3,
  ): void {
    const clamped = Math.max(0, Math.min(1, t));
    this.curve.getPointAt(clamped, outPos);
    if (outTangent || outRight) {
      const tan = outTangent ?? _tA;
      this.curve.getTangentAt(clamped, tan).normalize();
      if (outRight) {
        outRight.crossVectors(tan, UP_VEC).normalize();
      }
    }
  }

  public findClosestT(worldPos: THREE.Vector3): { t: number; distXZ: number; deckY: number } {
    let bestT = 0;
    let bestDistSq = Infinity;
    let bestY = 28;
    const samples = SHARED_SKYWAY_ROUTE.samples;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const dx = worldPos.x - s.x;
      const dz = worldPos.z - s.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestT = s.t;
        bestY = s.y;
      }
    }
    return { t: bestT, distXZ: Math.sqrt(bestDistSq), deckY: bestY };
  }

  public getSegmentCount(): number {
    return SHARED_SKYWAY_ROUTE.segments.length;
  }

  public getSegmentInfo(index: number): {
    name: string;
    pos: THREE.Vector3;
    yaw: number;
  } {
    const safeIdx = Math.max(0, Math.min(SHARED_SKYWAY_ROUTE.segments.length - 1, index));
    const range = SHARED_SKYWAY_ROUTE.segmentTRanges[safeIdx];
    const midT = (range.startT + range.endT) * 0.5;
    const pos = new THREE.Vector3();
    const tan = new THREE.Vector3();
    this.sampleAt(midT, pos, tan);
    return {
      name: SHARED_SKYWAY_ROUTE.segments[safeIdx].name,
      pos,
      yaw: Math.atan2(tan.x, tan.z),
    };
  }

  public getBridgeMiddleSpawn(): { pos: THREE.Vector3; yaw: number } {
    const midT = (SKYWAY_BRIDGE_T_START + SKYWAY_BRIDGE_T_END) * 0.5;
    const pos = new THREE.Vector3();
    const tan = new THREE.Vector3();
    this.sampleAt(midT, pos, tan);
    pos.y += 1.4;
    return { pos, yaw: Math.atan2(tan.x, tan.z) };
  }

  public setTrafficDensity(density: number): void {
    this.trafficDensity = THREE.MathUtils.clamp(density, 0, 1.5);
  }

  public getTrafficDensity(): number {
    return this.trafficDensity;
  }

  public setBlockedZones(zones: SkywayBlockedZone[]): void {
    this.blockedZones = zones;
  }

  public getPerfStats(): { activeVehicles: number; colliders: number } {
    const maxRoad = Math.min(
      this.roadCars.length,
      Math.round((this.roadCars.length * this.trafficDensity) / 1.5),
    );
    return {
      activeVehicles: this.trafficVisible
        ? Math.max(0, maxRoad) + (this.flyBodyInst.visible ? this.flyCars.length : 0)
        : 0,
      colliders: this.colliderIds.length + this.activeVehicleColliders,
    };
  }

  public getLastValidationReport(): SkywayValidationReport | null {
    return this.lastValidationReport;
  }

  /**
   * Safety net against tunneling: if player crosses downward across the Skyway deck
   * while inside the road's horizontal footprint, snap them back onto the nearest deck.
   */
  public safetyNetCheck(pos: THREE.Vector3, prevY: number, vel: THREE.Vector3): boolean {
    if (!this.root.visible) return false;
    if (vel.y >= 0) return false;
    const q = querySkywayCorridor(pos.x, pos.z, Math.min(pos.y, prevY), Math.max(pos.y, prevY), 0);
    if (q.distXZ > SKYWAY_HALF_WIDTH - 0.6) return false;
    // Only snap when player actually crossed downward through the deck slab from above
    if (prevY >= q.deckY - 0.45 && pos.y < q.deckY - 0.35 && pos.y >= q.deckY - 12.0) {
      pos.y = q.deckY;
      vel.y = 0;
      this.safetyNetSaves++;
      console.warn(
        `[SkywaySafetyNet] Recovered player onto deck #${q.segmentIndex} at (${pos.x.toFixed(1)}, ${q.deckY.toFixed(1)}, ${pos.z.toFixed(1)}). Total=${this.safetyNetSaves}`,
      );
      return true;
    }
    return false;
  }

  /**
   * Clears and validates the entire Skyway clearance corridor against all non-Skyway
   * colliders in CollisionWorld. Moves movable props/buildings outward when possible,
   * disables/removes overlapping blockers, and returns a full report.
   */
  public validateAndClearCorridor(autoFix = true): SkywayValidationReport {
    const violations: SkywayCorridorHit[] = [];
    const all = this.collision.getAllColliders();
    const snapshot = all.slice();

    for (let i = 0; i < snapshot.length; i++) {
      const box = snapshot[i];
      const tag = box.tag ?? '';
      // Keep everything that belongs to the Skyway itself
      if (
        tag.startsWith('skyway') ||
        box.id.startsWith('meridian-skyway') ||
        box.id.startsWith('skyway-') ||
        box.id.startsWith('m6')
      ) {
        continue;
      }
      // Ignore flat ground pads below the elevated deck
      const spanH = box.maxY - box.minY;
      if (spanH < 1.2 && box.maxY < 6.0) continue;

      const cx = (box.minX + box.maxX) * 0.5;
      const cz = (box.minZ + box.maxZ) * 0.5;
      const halfSpan = Math.max((box.maxX - box.minX) * 0.5, (box.maxZ - box.minZ) * 0.5);

      const q = querySkywayCorridor(cx, cz, box.minY, box.maxY, Math.min(halfSpan, 12));
      if (!q.inside) continue;

      // Exempt the bored office tower outer cores & roof podium
      if (q.isTunnel && (box.maxY <= q.deckY - 2.0 || box.minY >= q.deckY + SKYWAY_TUNNEL_CLEAR_HEIGHT)) {
        continue;
      }

      const isMovableProp =
        tag === 'prop' ||
        tag === 'billboard' ||
        tag === 'billboard-pole' ||
        tag === 'streetlight' ||
        tag === 'traffic-signal';

      const posOut = { x: cx, y: box.minY, z: cz };

      if (autoFix) {
        // Compute outward perpendicular push vector away from centerline
        const toObjX = cx - q.closestX;
        const toObjZ = cz - q.closestZ;
        const sideSign = toObjX * q.rightX + toObjZ * q.rightZ >= 0 ? 1 : -1;
        const targetDist = SKYWAY_ROUTE_HALF_WIDTH + 6.0 + halfSpan + 2.5;
        const needed = Math.max(0, targetDist - q.distXZ);

        if (isMovableProp && needed > 0 && needed <= 38) {
          this.collision.translateBox(box.id, q.rightX * sideSign * needed, q.rightZ * sideSign * needed);
          violations.push({
            id: box.id,
            tag: tag || 'unknown',
            action: 'moved',
            position: posOut,
            reason: `Overlapped corridor by ${needed.toFixed(1)}m (seg ${q.segmentIndex}); shifted outward`,
          });
        } else {
          this.collision.setBoxEnabled(box.id, false);
          violations.push({
            id: box.id,
            tag: tag || 'unknown',
            action: 'removed',
            position: posOut,
            reason: `Blocked corridor (seg ${q.segmentIndex}, distXZ=${q.distXZ.toFixed(1)}m); collider disabled`,
          });
        }
      } else {
        violations.push({
          id: box.id,
          tag: tag || 'unknown',
          action: 'flagged',
          position: posOut,
          reason: `Inside corridor (seg ${q.segmentIndex}, distXZ=${q.distXZ.toFixed(1)}m)`,
        });
      }
    }

    const report: SkywayValidationReport = {
      checkedAt: Date.now(),
      segmentCount: SHARED_SKYWAY_ROUTE.segments.length,
      disconnectedCount: SHARED_SKYWAY_ROUTE.initialDisconnections.length,
      disconnectedPairs: SHARED_SKYWAY_ROUTE.initialDisconnections,
      corridorViolations: violations,
      corridorViolationCount: violations.length,
    };
    this.lastValidationReport = report;

    if (violations.length > 0) {
      console.warn(
        `[SkywayValidator] ${violations.length} corridor object(s) processed (${violations.filter((v) => v.action === 'moved').length} moved, ${violations.filter((v) => v.action === 'removed').length} disabled).`,
      );
    } else {
      console.info(
        `[SkywayValidator] OK: ${report.segmentCount} segments connected (snapped: ${report.disconnectedCount}), 0 corridor violations.`,
      );
    }

    return report;
  }

  private buildDeckAndBarriers(): void {
    const asphaltMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.86, metalness: 0.14 }),
    );
    const girderMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62, metalness: 0.42 }),
    );
    const glassBarrierMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 0.34,
        roughness: 0.12,
        metalness: 0.8,
        depthWrite: false,
      }),
    );
    const medianMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.38 }),
    );
    const trimCyanMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));

    const deckGeo = this.trackGeo(buildCurveRibbonGeo(this.curve, 120, SKYWAY_DECK_WIDTH, 1.35, 0));
    const deck = new THREE.Mesh(deckGeo, asphaltMat);
    deck.receiveShadow = true;
    this.root.add(deck);

    const girderGeo = this.trackGeo(
      buildCurveRibbonGeo(this.curve, 120, SKYWAY_DECK_WIDTH - 4.0, 2.2, -1.35),
    );
    this.root.add(new THREE.Mesh(girderGeo, girderMat));

    const medGeo = this.trackGeo(buildCurveRibbonGeo(this.curve, 120, 1.3, 1.25, 1.25));
    this.root.add(new THREE.Mesh(medGeo, medianMat));
    const medStripGeo = this.trackGeo(buildCurveRibbonGeo(this.curve, 120, 0.35, 0.16, 1.41));
    this.root.add(new THREE.Mesh(medStripGeo, trimCyanMat));

    const segCount = 128;
    const panelGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 2.6, 9.2));
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 3.0, 0.55));
    const barrierPanels = new THREE.InstancedMesh(panelGeo, glassBarrierMat, segCount * 2);
    const barrierPosts = new THREE.InstancedMesh(postGeo, girderMat, segCount * 2);

    let idx = 0;
    for (let i = 0; i < segCount; i++) {
      const t = (i + 0.5) / segCount;
      this.sampleAt(t, _pA, _tA, _rA);
      const yaw = Math.atan2(_tA.x, _tA.z);
      _quat.setFromAxisAngle(UP_VEC, yaw);
      _scale.set(1, 1, 1);

      for (const side of [-1, 1]) {
        const off = side * (SKYWAY_HALF_WIDTH - 0.35);
        _pos.set(_pA.x + _rA.x * off, _pA.y + 1.3, _pA.z + _rA.z * off);
        _mat.compose(_pos, _quat, _scale);
        barrierPanels.setMatrixAt(idx, _mat);

        _pos.set(_pA.x + _rA.x * off, _pA.y + 1.45, _pA.z + _rA.z * off);
        _mat.compose(_pos, _quat, _scale);
        barrierPosts.setMatrixAt(idx, _mat);
        idx++;
      }
    }
    barrierPanels.instanceMatrix.needsUpdate = true;
    barrierPanels.computeBoundingSphere();
    barrierPosts.instanceMatrix.needsUpdate = true;
    barrierPosts.computeBoundingSphere();
    this.root.add(barrierPanels, barrierPosts);
  }

  private buildPillars(): void {
    const concreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3f4a59, roughness: 0.78, metalness: 0.16 }),
    );
    const capGeo = this.trackGeo(new THREE.BoxGeometry(SKYWAY_DECK_WIDTH - 3, 2.2, 4.2));
    const colGeo = this.trackGeo(new THREE.BoxGeometry(3.4, 1.0, 3.6));

    const pillarCount = 28;
    const validTs: number[] = [];
    for (let i = 1; i < pillarCount; i++) {
      const t = i / (pillarCount - 1);
      if (t > SKYWAY_TUNNEL_T_START + 0.01 && t < SKYWAY_TUNNEL_T_END - 0.01) continue;
      if (t > SKYWAY_TOWER_1_T + 0.03 && t < SKYWAY_TOWER_2_T - 0.03) continue;
      validTs.push(t);
    }

    const caps = new THREE.InstancedMesh(capGeo, concreteMat, validTs.length);
    const cols = new THREE.InstancedMesh(colGeo, concreteMat, validTs.length * 2);
    let colIdx = 0;

    for (let i = 0; i < validTs.length; i++) {
      const t = validTs[i];
      this.sampleAt(t, _pA, _tA, _rA);
      const yaw = Math.atan2(_tA.x, _tA.z);
      _quat.setFromAxisAngle(UP_VEC, yaw);
      _scale.set(1, 1, 1);

      _pos.set(_pA.x, _pA.y - 3.6, _pA.z);
      _mat.compose(_pos, _quat, _scale);
      caps.setMatrixAt(i, _mat);

      for (const sx of [-11.5, 11.5]) {
        const px = _pA.x + _rA.x * sx;
        const pz = _pA.z + _rA.z * sx;
        const gy = Math.min(0, getTerrainHeight(px, pz)) - 3.5;
        const topY = _pA.y - 4.4;
        const h = Math.max(4, topY - gy);
        _pos.set(px, gy + h * 0.5, pz);
        _scale.set(1, h, 1);
        _mat.compose(_pos, _quat, _scale);
        cols.setMatrixAt(colIdx++, _mat);

        const pid = `skyway-pillar-${i}-${sx > 0 ? 'r' : 'l'}`;
        this.collision.addOrientedBox(pid, px, gy, pz, 1.75, h, 1.85, yaw, {
          blockCamera: true,
          tag: 'skyway-pillar',
        });
        this.colliderIds.push(pid);
      }
    }
    caps.instanceMatrix.needsUpdate = true;
    caps.computeBoundingSphere();
    cols.instanceMatrix.needsUpdate = true;
    cols.computeBoundingSphere();
    this.root.add(caps, cols);
  }

  private buildLaneMarkersAndLights(): void {
    this.laneMarkerMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 }),
    );
    const laneDividers = [-17.2, -14.0, -10.8, -7.6, -4.4, 4.4, 7.6, 10.8, 14.0, 17.2];
    const dashSteps = 78;
    const dashGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.08, 4.2));
    const dashInst = new THREE.InstancedMesh(dashGeo, this.laneMarkerMat, dashSteps * laneDividers.length);

    let dIdx = 0;
    for (let i = 0; i < dashSteps; i++) {
      const t = (i + 0.5) / dashSteps;
      this.sampleAt(t, _pA, _tA, _rA);
      const yaw = Math.atan2(_tA.x, _tA.z);
      _quat.setFromAxisAngle(UP_VEC, yaw);
      _scale.set(1, 1, 1);
      for (let l = 0; l < laneDividers.length; l++) {
        const off = laneDividers[l];
        _pos.set(_pA.x + _rA.x * off, _pA.y + 0.06, _pA.z + _rA.z * off);
        _mat.compose(_pos, _quat, _scale);
        dashInst.setMatrixAt(dIdx, _mat);
        _col.setHex(off < 0 ? 0x38bdf8 : 0xfacc15);
        dashInst.setColorAt(dIdx, _col);
        dIdx++;
      }
    }
    dashInst.instanceMatrix.needsUpdate = true;
    if (dashInst.instanceColor) dashInst.instanceColor.needsUpdate = true;
    dashInst.computeBoundingSphere();
    this.root.add(dashInst);

    const poleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.78 }),
    );
    const bulbMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));

    const lightPairs = 34;
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 10.6, 6));
    const armGeo = this.trackGeo(new THREE.BoxGeometry(3.8, 0.22, 0.28));
    const lampGeo = this.trackGeo(new THREE.BoxGeometry(2.4, 0.16, 0.42));

    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lightPairs * 2);
    const arms = new THREE.InstancedMesh(armGeo, poleMat, lightPairs * 2);
    const lamps = new THREE.InstancedMesh(lampGeo, bulbMat, lightPairs * 2);

    let lIdx = 0;
    for (let i = 0; i < lightPairs; i++) {
      const t = (i + 0.3) / lightPairs;
      this.sampleAt(t, _pA, _tA, _rA);
      const yaw = Math.atan2(_tA.x, _tA.z);
      _quat.setFromAxisAngle(UP_VEC, yaw);
      const inTunnel = t > SKYWAY_TUNNEL_T_START && t < SKYWAY_TUNNEL_T_END;

      for (const side of [-1, 1]) {
        if (inTunnel) {
          _scale.set(0.001, 0.001, 0.001);
          _pos.set(_pA.x, _pA.y - 10, _pA.z);
          _mat.compose(_pos, _quat, _scale);
          poles.setMatrixAt(lIdx, _mat);
          arms.setMatrixAt(lIdx, _mat);
          lamps.setMatrixAt(lIdx, _mat);
        } else {
          _scale.set(1, 1, 1);
          const edge = side * (SKYWAY_HALF_WIDTH - 0.5);
          const lx = _pA.x + _rA.x * edge;
          const lz = _pA.z + _rA.z * edge;
          _pos.set(lx, _pA.y + 5.3, lz);
          _mat.compose(_pos, _quat, _scale);
          poles.setMatrixAt(lIdx, _mat);

          // Solid lamppost collider
          const lid = `skyway-lamp-${i}-${side > 0 ? 'r' : 'l'}`;
          this.collision.addCenteredBox(lid, lx, _pA.y, lz, 0.55, 10.6, 0.55, {
            blockCamera: false,
            tag: 'skyway-lamp',
          });
          this.colliderIds.push(lid);

          const armOff = side * (SKYWAY_HALF_WIDTH - 2.1);
          _pos.set(_pA.x + _rA.x * armOff, _pA.y + 10.6, _pA.z + _rA.z * armOff);
          _mat.compose(_pos, _quat, _scale);
          arms.setMatrixAt(lIdx, _mat);

          const lampOff = side * (SKYWAY_HALF_WIDTH - 2.6);
          _pos.set(_pA.x + _rA.x * lampOff, _pA.y + 10.48, _pA.z + _rA.z * lampOff);
          _mat.compose(_pos, _quat, _scale);
          lamps.setMatrixAt(lIdx, _mat);
        }
        lIdx++;
      }
    }
    poles.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    arms.instanceMatrix.needsUpdate = true;
    arms.computeBoundingSphere();
    lamps.instanceMatrix.needsUpdate = true;
    lamps.computeBoundingSphere();
    this.root.add(poles, arms, lamps);
  }

  private buildGantries(): void {
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 }),
    );

    const specs = [
      { t: 0.16, title: 'MERIDIAN SKYWAY · 12 LANES', sub: 'DOWNTOWN EXPRESS · FLYING LANES +17m', accent: '#22d3ee' },
      { t: 0.34, title: 'SKYWAY TUNNEL  180m', sub: 'ALL LANES OPEN · CAUTION: DRONE SECTOR', accent: '#facc15' },
      { t: 0.565, title: 'SKYWAY BRIDGE · SAPPHIRE BAY', sub: 'SUSPENSION SPAN · WEST HEADLAND', accent: '#38bdf8' },
      { t: 0.77, title: 'BAY CROSSING · WIND ADVISORY', sub: 'SPEED LIMIT 140 KM/H · NO STOPPING', accent: '#f43f5e' },
    ];

    const colGeo = this.trackGeo(new THREE.BoxGeometry(1.1, 13.8, 1.1));
    const beamGeo = this.trackGeo(new THREE.BoxGeometry(SKYWAY_DECK_WIDTH + 2.2, 1.4, 1.4));
    const signGeo = this.trackGeo(new THREE.PlaneGeometry(24, 4.4));

    specs.forEach((spec, idx) => {
      this.sampleAt(spec.t, _pA, _tA, _rA);
      const yaw = Math.atan2(_tA.x, _tA.z);
      const g = new THREE.Group();
      g.position.copy(_pA);
      g.rotation.y = yaw;

      for (const sx of [-(SKYWAY_HALF_WIDTH + 0.3), SKYWAY_HALF_WIDTH + 0.3]) {
        const leg = new THREE.Mesh(colGeo, steelMat);
        leg.position.set(sx, 6.8, 0);
        g.add(leg);

        const lx = _pA.x + _rA.x * sx;
        const lz = _pA.z + _rA.z * sx;
        const gid = `skyway-gantry-leg-${idx}-${sx > 0 ? 'r' : 'l'}`;
        this.collision.addOrientedBox(gid, lx, _pA.y, lz, 0.7, 13.8, 0.7, yaw, {
          blockCamera: false,
          tag: 'skyway-gantry',
        });
        this.colliderIds.push(gid);
      }

      const beam = new THREE.Mesh(beamGeo, steelMat);
      beam.position.set(0, 13.4, 0);
      g.add(beam);

      const bid = `skyway-gantry-beam-${idx}`;
      this.collision.addOrientedBox(
        bid,
        _pA.x,
        _pA.y + 12.7,
        _pA.z,
        SKYWAY_HALF_WIDTH + 1.2,
        2.6,
        0.9,
        yaw,
        { blockCamera: true, tag: 'skyway-gantry' },
      );
      this.colliderIds.push(bid);

      const tex = this.trackTex(makeDigitalGantryTexture(spec.title, spec.sub, spec.accent));
      const signMat = this.trackMat(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(0, 13.4, 0.78);
      g.add(sign);

      const signBack = new THREE.Mesh(signGeo, signMat);
      signBack.position.set(0, 13.4, -0.78);
      signBack.rotation.y = Math.PI;
      g.add(signBack);

      this.root.add(g);
    });
  }

  private buildBoredOfficeTowerTunnel(): void {
    const tMid = (SKYWAY_TUNNEL_T_START + SKYWAY_TUNNEL_T_END) * 0.5;
    this.sampleAt(tMid, _pA, _tA, _rA);
    const towerYaw = Math.atan2(_tA.x, _tA.z);

    const glassTex = this.trackTex(makeTowerGlassTexture());
    glassTex.repeat.set(3, 5);
    const towerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: glassTex,
        color: 0x94a3b8,
        roughness: 0.22,
        metalness: 0.78,
      }),
    );
    const darkConcrete = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.28 }),
    );
    const trimAmber = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    const trimCyan = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));

    const tunnelLen = 118;
    const boreW = SKYWAY_DECK_WIDTH + 4; // 46m clear opening
    const boreH = SKYWAY_TUNNEL_CLEAR_HEIGHT;
    const sideW = 24;
    const groundY = Math.min(-2, getTerrainHeight(_pA.x, _pA.z) - 2);
    const deckY = _pA.y;
    const towerTopY = deckY + boreH + 78;

    const tower = new THREE.Group();
    tower.name = 'MeridianSkywayOfficeTunnel';
    tower.position.set(_pA.x, 0, _pA.z);
    tower.rotation.y = towerYaw;

    const sideH = towerTopY - groundY;
    const sideGeo = this.trackGeo(new THREE.BoxGeometry(sideW, sideH, tunnelLen));
    for (const side of [-1, 1]) {
      const core = new THREE.Mesh(sideGeo, towerMat);
      core.position.set(side * (boreW * 0.5 + sideW * 0.5), groundY + sideH * 0.5, 0);
      tower.add(core);
    }

    const underH = Math.max(4, deckY - 3.0 - groundY);
    const underGeo = this.trackGeo(new THREE.BoxGeometry(boreW + 2, underH, tunnelLen));
    const under = new THREE.Mesh(underGeo, darkConcrete);
    under.position.set(0, groundY + underH * 0.5, 0);
    tower.add(under);

    const upperH = towerTopY - (deckY + boreH);
    const upperGeo = this.trackGeo(new THREE.BoxGeometry(boreW + sideW * 2, upperH, tunnelLen));
    const upper = new THREE.Mesh(upperGeo, towerMat);
    upper.position.set(0, deckY + boreH + upperH * 0.5, 0);
    tower.add(upper);

    const crownGeo = this.trackGeo(new THREE.BoxGeometry(boreW + sideW * 2 + 1.2, 1.4, tunnelLen + 1.2));
    const crown = new THREE.Mesh(crownGeo, trimCyan);
    crown.position.set(0, towerTopY - 0.6, 0);
    tower.add(crown);

    const portalBarGeo = this.trackGeo(new THREE.BoxGeometry(boreW + 2, 1.1, 1.2));
    for (const endZ of [-tunnelLen * 0.5, tunnelLen * 0.5]) {
      const bar = new THREE.Mesh(portalBarGeo, trimAmber);
      bar.position.set(0, deckY + boreH - 0.5, endZ);
      tower.add(bar);
    }

    const ribGeo = this.trackGeo(new THREE.BoxGeometry(boreW - 4, 0.35, 1.2));
    const ribMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xbae6fd }));
    for (let z = -tunnelLen * 0.44; z <= tunnelLen * 0.44; z += 14) {
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.set(0, deckY + boreH - 0.4, z);
      tower.add(rib);
    }

    this.root.add(tower);

    // Explicit oriented collision for tunnel floor, inner side walls, ceiling, and outer tower cores
    const floorId = 'skyway-tunnel-floor';
    this.collision.addOrientedBox(
      floorId,
      _pA.x,
      deckY - SKYWAY_DECK_COLLIDER_THICKNESS,
      _pA.z,
      boreW * 0.5,
      SKYWAY_DECK_COLLIDER_THICKNESS,
      tunnelLen * 0.5,
      towerYaw,
      { blockCamera: false, tag: 'skyway-tunnel-floor' },
    );
    this.colliderIds.push(floorId);

    const roofId = 'skyway-tunnel-roof';
    this.collision.addOrientedBox(
      roofId,
      _pA.x,
      deckY + boreH,
      _pA.z,
      boreW * 0.5 + sideW,
      upperH,
      tunnelLen * 0.5,
      towerYaw,
      { blockCamera: true, tag: 'skyway-tunnel-roof' },
    );
    this.colliderIds.push(roofId);

    const cosY = Math.cos(towerYaw);
    const sinY = Math.sin(towerYaw);
    for (const side of [-1, 1]) {
      const lx = side * (boreW * 0.5 + sideW * 0.5);
      const wx = _pA.x + lx * cosY;
      const wz = _pA.z - lx * sinY;
      const id = `skyway-tunnel-core-${side > 0 ? 'r' : 'l'}`;
      this.collision.addOrientedBox(
        id,
        wx,
        groundY,
        wz,
        sideW * 0.5,
        sideH,
        tunnelLen * 0.5,
        towerYaw,
        { blockCamera: true, tag: 'skyway-tunnel-wall' },
      );
      this.colliderIds.push(id);
    }
  }

  private buildSkywayBridge(): void {
    const towerConcrete = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.48, metalness: 0.36 }),
    );
    const towerSteel = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.82 }),
    );
    this.cableMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 }),
    );
    const beaconMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf43f5e }));

    const towerTopHeight = 112;
    const towerTs = [SKYWAY_TOWER_1_T, SKYWAY_TOWER_2_T];
    const saddlePointsL: THREE.Vector3[] = [];
    const saddlePointsR: THREE.Vector3[] = [];
    const legOff = SKYWAY_HALF_WIDTH + 1.8;

    const legGeo = this.trackGeo(new THREE.BoxGeometry(4.2, towerTopHeight + 18, 5.4));
    const crossGeo = this.trackGeo(new THREE.BoxGeometry(legOff * 2 + 2, 3.6, 4.2));
    const capGeo = this.trackGeo(new THREE.SphereGeometry(1.1, 10, 8));
    const glowStripGeo = this.trackGeo(new THREE.BoxGeometry(0.42, towerTopHeight - 8, 0.42));

    towerTs.forEach((tt, tIdx) => {
      this.sampleAt(tt, _pA, _tA, _rA);
      const yaw = Math.atan2(_tA.x, _tA.z);
      const group = new THREE.Group();
      group.position.set(_pA.x, 0, _pA.z);
      group.rotation.y = yaw;

      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, towerConcrete);
        leg.position.set(side * legOff, (towerTopHeight - 18) * 0.5, 0);
        group.add(leg);

        const lx = _pA.x + _rA.x * (side * legOff);
        const lz = _pA.z + _rA.z * (side * legOff);
        const tid = `skyway-bridge-tower-${tIdx}-${side > 0 ? 'r' : 'l'}`;
        this.collision.addOrientedBox(tid, lx, -18, lz, 2.2, towerTopHeight + 18, 2.8, yaw, {
          blockCamera: true,
          tag: 'skyway-tower',
        });
        this.colliderIds.push(tid);

        const strip = new THREE.Mesh(glowStripGeo, this.cableMat);
        strip.position.set(side * (legOff - side * 2.2), towerTopHeight * 0.5, 2.8);
        group.add(strip);

        const beacon = new THREE.Mesh(capGeo, beaconMat);
        beacon.position.set(side * legOff, towerTopHeight + 2.2, 0);
        group.add(beacon);
      }

      for (const cy of [_pA.y - 3.0, _pA.y + 34, _pA.y + 68, towerTopHeight - 2]) {
        const beam = new THREE.Mesh(crossGeo, towerSteel);
        beam.position.set(0, cy, 0);
        group.add(beam);

        if (cy > _pA.y + 20) {
          const cid = `skyway-bridge-cross-${tIdx}-${Math.round(cy)}`;
          this.collision.addOrientedBox(cid, _pA.x, cy - 1.8, _pA.z, legOff + 1, 3.6, 2.2, yaw, {
            blockCamera: true,
            tag: 'skyway-tower',
          });
          this.colliderIds.push(cid);
        }
      }

      this.root.add(group);

      saddlePointsL.push(new THREE.Vector3(_pA.x - _rA.x * legOff, towerTopHeight, _pA.z - _rA.z * legOff));
      saddlePointsR.push(new THREE.Vector3(_pA.x + _rA.x * legOff, towerTopHeight, _pA.z + _rA.z * legOff));
    });

    // Main cables + standable anchor blocks + thin forgiving flight-only cable colliders
    const anchorStartT = SKYWAY_BRIDGE_T_START;
    const anchorEndT = SKYWAY_BRIDGE_T_END;
    this.sampleAt(anchorStartT, _pA, _tA, _rA);
    const startL = new THREE.Vector3(_pA.x - _rA.x * legOff, _pA.y + 2.0, _pA.z - _rA.z * legOff);
    const startR = new THREE.Vector3(_pA.x + _rA.x * legOff, _pA.y + 2.0, _pA.z + _rA.z * legOff);

    this.sampleAt(anchorEndT, _pB, _tA, _rA);
    const endL = new THREE.Vector3(_pB.x - _rA.x * legOff, _pB.y + 2.0, _pB.z - _rA.z * legOff);
    const endR = new THREE.Vector3(_pB.x + _rA.x * legOff, _pB.y + 2.0, _pB.z + _rA.z * legOff);

    // Standable cable anchor colliders at both ends
    [
      { id: 'skyway-anchor-sl', p: startL },
      { id: 'skyway-anchor-sr', p: startR },
      { id: 'skyway-anchor-el', p: endL },
      { id: 'skyway-anchor-er', p: endR },
    ].forEach((a) => {
      this.collision.addCenteredBox(a.id, a.p.x, a.p.y - 2.0, a.p.z, 3.8, 3.6, 3.8, {
        blockCamera: true,
        tag: 'skyway-anchor',
      });
      this.colliderIds.push(a.id);
    });

    const buildCable = (pts: THREE.Vector3[], sideName: string): THREE.CatmullRomCurve3 => {
      const midT = (SKYWAY_TOWER_1_T + SKYWAY_TOWER_2_T) * 0.5;
      this.sampleAt(midT, _pA, _tA, _rA);
      const sideMul = sideName === 'l' ? -1 : 1;
      const lowMid = new THREE.Vector3(
        _pA.x + _rA.x * sideMul * legOff,
        _pA.y + 11.5,
        _pA.z + _rA.z * sideMul * legOff,
      );
      const c = new THREE.CatmullRomCurve3([pts[0], pts[1], lowMid, pts[2], pts[3]], false, 'centripetal', 0.5);
      const tubeGeo = this.trackGeo(new THREE.TubeGeometry(c, 56, 0.58, 6, false));
      this.root.add(new THREE.Mesh(tubeGeo, this.cableMat));

      // Forgiving thin flight obstacle colliders along main cables
      const segs = 16;
      for (let i = 0; i < segs; i++) {
        c.getPointAt((i + 0.5) / segs, _pos);
        const cid = `skyway-cable-${sideName}-${i}`;
        this.collision.addCenteredBox(cid, _pos.x, _pos.y - 0.55, _pos.z, 1.0, 1.1, 1.0, {
          blockCamera: false,
          tag: 'skyway-cable',
          ignoreForGround: true,
        });
        this.colliderIds.push(cid);
      }
      return c;
    };

    const cableL = buildCable([startL, saddlePointsL[0], saddlePointsL[1], endL], 'l');
    const cableR = buildCable([startR, saddlePointsR[0], saddlePointsR[1], endR], 'r');

    const suspCount = 26;
    const suspGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 1.0, 5));
    const suspInst = new THREE.InstancedMesh(suspGeo, this.cableMat, suspCount * 2);
    let sIdx = 0;
    for (let i = 1; i < suspCount; i++) {
      const u = i / suspCount;
      const t = anchorStartT + (anchorEndT - anchorStartT) * u;
      this.sampleAt(t, _pA, _tA, _rA);

      for (let side = 0; side < 2; side++) {
        const cable = side === 0 ? cableL : cableR;
        cable.getPointAt(u, _pB);
        const topY = _pB.y;
        const botY = _pA.y + 1.2;
        const h = Math.max(1.5, topY - botY);
        _pos.set(_pB.x, botY + h * 0.5, _pB.z);
        _quat.identity();
        _scale.set(1, h, 1);
        _mat.compose(_pos, _quat, _scale);
        suspInst.setMatrixAt(sIdx++, _mat);
      }
    }
    suspInst.count = sIdx;
    suspInst.instanceMatrix.needsUpdate = true;
    suspInst.computeBoundingSphere();
    this.root.add(suspInst);
  }

  private buildExpressRampLink(): void {
    const concreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.25 }),
    );
    const chevronMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    const markerGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.32, 2.2));
    for (let i = 0; i < 6; i++) {
      const f = (i + 0.5) / 6;
      const y = 8.5 + f * 19.5;
      const z = 310 + f * 18;
      for (const sx of [-4.6, 4.6]) {
        const m = new THREE.Mesh(markerGeo, chevronMat);
        m.position.set(38 + sx, y, z);
        this.root.add(m);
      }
    }
    const stubPillar = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.1, 1.4, 28, 8)),
      concreteMat,
    );
    stubPillar.position.set(38, 14, 348);
    this.root.add(stubPillar);
    this.collision.addCenteredBox('skyway-ramp-stub-pillar', 38, 0, 348, 2.6, 28, 2.6, {
      blockCamera: true,
      tag: 'skyway-pillar',
    });
    this.colliderIds.push('skyway-ramp-stub-pillar');
  }

  /**
   * Generates thick oriented road deck & edge barrier colliders directly from SHARED_SKYWAY_ROUTE.
   */
  private buildSolidRouteColliders(): void {
    const deckSegs = 76;
    const segLen = this.totalLength / deckSegs;
    const halfD = segLen * 0.58; // Slight overlap prevents any seam gaps
    const halfW = SKYWAY_HALF_WIDTH;

    for (let i = 0; i < deckSegs; i++) {
      const t = (i + 0.5) / deckSegs;
      this.sampleAt(t, _pA, _tA, _rA);
      const yaw = Math.atan2(_tA.x, _tA.z);

      const id = `skyway-deck-${i}`;
      this.collision.addOrientedBox(
        id,
        _pA.x,
        _pA.y - SKYWAY_DECK_COLLIDER_THICKNESS,
        _pA.z,
        halfW,
        SKYWAY_DECK_COLLIDER_THICKNESS,
        halfD,
        yaw,
        { blockCamera: false, tag: 'skyway-deck' },
      );
      this.colliderIds.push(id);
      if (t >= SKYWAY_BRIDGE_T_START - 0.015 && t <= SKYWAY_BRIDGE_T_END + 0.015) {
        this.bridgeDeckColliderIds.push(id);
      }

      // Edge barriers & median on every 2nd segment (merged span length keeps collider count lean)
      if (i % 2 === 0) {
        const bHalfD = segLen * 1.1;
        const medId = `skyway-median-${i}`;
        this.collision.addOrientedBox(medId, _pA.x, _pA.y, _pA.z, 0.72, 1.35, bHalfD, yaw, {
          blockCamera: false,
          tag: 'skyway-barrier',
        });
        this.colliderIds.push(medId);

        for (const side of [-1, 1]) {
          const off = side * (SKYWAY_HALF_WIDTH - 0.35);
          const bx = _pA.x + _rA.x * off;
          const bz = _pA.z + _rA.z * off;
          const bid = `skyway-barrier-${i}-${side > 0 ? 'r' : 'l'}`;
          this.collision.addOrientedBox(bid, bx, _pA.y, bz, 0.55, 2.65, bHalfD, yaw, {
            blockCamera: false,
            tag: 'skyway-barrier',
          });
          this.colliderIds.push(bid);
        }
      }
    }
  }

  private buildInstancedTraffic(): void {
    const carCount = 68;
    const bodyGeo = this.trackGeo(new THREE.BoxGeometry(2.1, 0.85, 4.8));
    const canopyGeo = this.trackGeo(new THREE.BoxGeometry(1.75, 0.62, 2.45));
    const lightGeo = this.trackGeo(new THREE.BoxGeometry(1.9, 0.16, 0.22));

    const bodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.26, metalness: 0.72 }),
    );
    const canopyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.08, metalness: 0.9 }),
    );
    const lightMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));

    this.roadBodyInst = new THREE.InstancedMesh(bodyGeo, bodyMat, carCount);
    this.roadCanopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, carCount);
    this.roadLightInst = new THREE.InstancedMesh(lightGeo, lightMat, carCount);
    this.roadBodyInst.frustumCulled = false;
    this.roadCanopyInst.frustumCulled = false;
    this.roadLightInst.frustumCulled = false;

    const paints = [0xe2e8f0, 0x1e293b, 0x0ea5e9, 0xf97316, 0x64748b, 0xef4444, 0x22c55e, 0xa855f7];

    for (let i = 0; i < carCount; i++) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneIdx = i % SKYWAY_GROUND_LANE_OFFSETS.length;
      const laneOff = dir * SKYWAY_GROUND_LANE_OFFSETS[laneIdx];
      const isTruck = i % 9 === 0;
      const speed = isTruck ? 24 : 34 + (i % 5) * 4.5;
      this.roadCars.push({
        id: i,
        colliderId: `skyway-vehicle-${i}`,
        colliderActive: false,
        t: (i / carCount + Math.sin(i * 12.9) * 0.02 + 1) % 1,
        speed,
        targetSpeed: speed,
        dir,
        laneIndex: laneIdx,
        laneOffset: laneOff,
        targetLaneOffset: laneOff,
        heightOffset: isTruck ? 1.15 : 0.72,
        scaleLen: isTruck ? 2.1 : 1.0,
        scaleWid: isTruck ? 1.18 : 1.0,
        scaleHgt: isTruck ? 2.2 : 1.0,
        isTruck,
        colorHex: isTruck ? 0xf1f5f9 : paints[i % paints.length],
        accumDt: 0,
        worldX: 0,
        worldY: 0,
        worldZ: 0,
        yaw: 0,
        lastStepDx: 0,
        lastStepDz: 0,
        respawnTimer: 0,
        grabbed: false,
        pushed: false,
        pushVx: 0,
        pushVy: 0,
        pushVz: 0,
      });
      _col.setHex(this.roadCars[i].colorHex);
      this.roadBodyInst.setColorAt(i, _col);
      _col.setHex(dir > 0 ? 0xfef08a : 0xff2446);
      this.roadLightInst.setColorAt(i, _col);
    }
    if (this.roadBodyInst.instanceColor) this.roadBodyInst.instanceColor.needsUpdate = true;
    if (this.roadLightInst.instanceColor) this.roadLightInst.instanceColor.needsUpdate = true;
    this.root.add(this.roadBodyInst, this.roadCanopyInst, this.roadLightInst);

    // Flying car lanes generated from SHARED_SKYWAY_ROUTE bands
    const flyCount = 28;
    const flyBodyGeo = this.trackGeo(new THREE.BoxGeometry(2.2, 0.72, 5.2));
    const flyGlowGeo = this.trackGeo(new THREE.BoxGeometry(2.35, 0.16, 4.2));
    const flyBodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.85 }),
    );
    const flyGlowMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

    this.flyBodyInst = new THREE.InstancedMesh(flyBodyGeo, flyBodyMat, flyCount);
    this.flyGlowInst = new THREE.InstancedMesh(flyGlowGeo, flyGlowMat, flyCount);
    this.flyBodyInst.frustumCulled = false;
    this.flyGlowInst.frustumCulled = false;

    for (let i = 0; i < flyCount; i++) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const band = SKYWAY_FLYING_LANE_BANDS[i % SKYWAY_FLYING_LANE_BANDS.length];
      this.flyCars.push({
        t: (i / flyCount + (i % 7) * 0.03) % 1,
        speed: 48 + (i % 6) * 5.2,
        dir,
        laneOffset: dir * band.offset,
        altOffset: band.altOffset,
        bobPhase: i * 1.13,
        scale: i % 5 === 0 ? 1.45 : 1.0,
        accumDt: 0,
        worldX: 0,
        worldY: 0,
        worldZ: 0,
      });
      _col.setHex(i % 2 === 0 ? 0xcbd5e1 : 0x0f172a);
      this.flyBodyInst.setColorAt(i, _col);
      _col.setHex(dir > 0 ? 0x22d3ee : 0xfb923c);
      this.flyGlowInst.setColorAt(i, _col);
    }
    if (this.flyBodyInst.instanceColor) this.flyBodyInst.instanceColor.needsUpdate = true;
    if (this.flyGlowInst.instanceColor) this.flyGlowInst.instanceColor.needsUpdate = true;
    this.root.add(this.flyBodyInst, this.flyGlowInst);

    this.updateTrafficMatrices(0, new THREE.Vector3(38, 29, 328), true);
  }

  public setTrafficVisible(visible: boolean): void {
    this.trafficVisible = visible;
    this.roadBodyInst.visible = visible;
    this.roadCanopyInst.visible = visible;
    this.roadLightInst.visible = visible;
    this.flyBodyInst.visible = visible;
    this.flyGlowInst.visible = visible;
    if (!visible) {
      this.clearVehicleColliders();
    }
  }

  public isTrafficFrozen(): boolean {
    return this.trafficFrozen;
  }

  public setBridgeSpanCollidersEnabled(enabled: boolean): void {
    if (this.bridgeCollidersEnabled === enabled) return;
    this.bridgeCollidersEnabled = enabled;
    for (let i = 0; i < this.bridgeDeckColliderIds.length; i++) {
      this.collision.setBoxEnabled(this.bridgeDeckColliderIds[i], enabled);
    }
  }

  /**
   * Freezes existing Skyway road & flying traffic in place (no lane-following or spawning)
   * so Mission 6B reuses real traffic vehicles around the bridge span.
   */
  public setTrafficFrozen(frozen: boolean, focusBridge = false): void {
    if (frozen === this.trafficFrozen) return;
    this.trafficFrozen = frozen;

    if (frozen) {
      this.frozenTrafficSnapshot = this.roadCars.map((c) => ({
        t: c.t,
        speed: c.speed,
        laneOffset: c.laneOffset,
        worldX: c.worldX,
        worldY: c.worldY,
        worldZ: c.worldZ,
        yaw: c.yaw,
      }));
      this.setTrafficVisible(true);
      this.clearVehicleColliders();

      // Gently pull a slice of existing traffic vehicles onto the active bridge span
      // only if fewer than 8 cars currently happen to be inside the bridge span.
      if (focusBridge) {
        let onBridge = 0;
        for (let i = 0; i < this.roadCars.length; i++) {
          const ct = this.roadCars[i].t;
          if (ct >= SKYWAY_BRIDGE_T_START + 0.02 && ct <= SKYWAY_BRIDGE_T_END - 0.02) {
            onBridge++;
          }
        }
        if (onBridge < 10) {
          const needed = 12 - onBridge;
          let placed = 0;
          for (let i = 0; i < this.roadCars.length && placed < needed; i++) {
            const c = this.roadCars[i];
            if (c.t >= SKYWAY_BRIDGE_T_START + 0.02 && c.t <= SKYWAY_BRIDGE_T_END - 0.02) {
              continue;
            }
            const frac = (placed + 0.5) / needed;
            c.t =
              SKYWAY_BRIDGE_T_START +
              0.03 +
              frac * (SKYWAY_BRIDGE_T_END - SKYWAY_BRIDGE_T_START - 0.06);
            c.respawnTimer = 0;
            c.grabbed = false;
            c.pushed = false;
            placed++;
          }
        }
      }

      // Sync world coordinates & activate colliders for frozen bridge cars
      let activeCount = 0;
      for (let i = 0; i < this.roadCars.length; i++) {
        const c = this.roadCars[i];
        c.pushed = false;
        c.pushVx = 0;
        c.pushVy = 0;
        c.pushVz = 0;
        if (c.grabbed || c.respawnTimer > 0) continue;
        this.sampleAt(c.t, _pA, _tA, _rA);
        _dir.copy(_tA).multiplyScalar(c.dir);
        const yaw = Math.atan2(_dir.x, _dir.z);
        c.worldX = _pA.x + _rA.x * c.laneOffset;
        c.worldY = _pA.y + c.heightOffset;
        c.worldZ = _pA.z + _rA.z * c.laneOffset;
        c.yaw = yaw;
        c.lastStepDx = 0;
        c.lastStepDz = 0;

        const inBridge =
          c.t >= SKYWAY_BRIDGE_T_START - 0.02 && c.t <= SKYWAY_BRIDGE_T_END + 0.02;
        if (inBridge) {
          const halfW = CAR_COLLIDER_HALF_W_BASE * c.scaleWid;
          const halfD = CAR_COLLIDER_HALF_D_BASE * c.scaleLen;
          const boxH = 0.85 * c.scaleHgt + 0.62 * c.scaleHgt * 0.72;
          this.collision.addOrientedBox(
            c.colliderId,
            c.worldX,
            _pA.y,
            c.worldZ,
            halfW,
            boxH,
            halfD,
            yaw,
            { blockCamera: false, tag: 'skyway-vehicle' },
          );
          c.colliderActive = true;
          activeCount++;
        }

        _quat.setFromAxisAngle(UP_VEC, yaw);
        _pos.set(c.worldX, c.worldY, c.worldZ);
        _scale.set(c.scaleWid, c.scaleHgt, c.scaleLen);
        _mat.compose(_pos, _quat, _scale);
        this.roadBodyInst.setMatrixAt(i, _mat);

        _pos.set(
          c.worldX - _dir.x * 0.25,
          c.worldY + 0.56 * c.scaleHgt,
          c.worldZ - _dir.z * 0.25,
        );
        _scale.set(c.scaleWid * 0.92, c.scaleHgt * 0.72, c.scaleLen * 0.86);
        _mat.compose(_pos, _quat, _scale);
        this.roadCanopyInst.setMatrixAt(i, _mat);

        _pos.set(
          c.worldX + _dir.x * (2.42 * c.scaleLen),
          c.worldY - 0.08,
          c.worldZ + _dir.z * (2.42 * c.scaleLen),
        );
        _scale.set(c.scaleWid, 1, 1);
        _mat.compose(_pos, _quat, _scale);
        this.roadLightInst.setMatrixAt(i, _mat);
      }
      this.activeVehicleColliders = activeCount;
      this.roadBodyInst.instanceMatrix.needsUpdate = true;
      this.roadCanopyInst.instanceMatrix.needsUpdate = true;
      this.roadLightInst.instanceMatrix.needsUpdate = true;
    } else {
      // Unfreeze: restore exact pre-mission traffic snapshot so free roam resumes seamlessly
      if (this.frozenTrafficSnapshot) {
        for (let i = 0; i < this.roadCars.length; i++) {
          const snap = this.frozenTrafficSnapshot[i];
          const c = this.roadCars[i];
          c.t = snap.t;
          c.speed = snap.speed;
          c.laneOffset = snap.laneOffset;
          c.worldX = snap.worldX;
          c.worldY = snap.worldY;
          c.worldZ = snap.worldZ;
          c.yaw = snap.yaw;
          c.grabbed = false;
          c.pushed = false;
          c.pushVx = 0;
          c.pushVy = 0;
          c.pushVz = 0;
          c.respawnTimer = 0;
        }
        this.frozenTrafficSnapshot = null;
      }
      this.clearVehicleColliders();
      this.updateTrafficMatrices(0, new THREE.Vector3(38, 29, 328), true);
    }
  }

  /**
   * Restores the Skyway Bridge colliders, traffic, and thrown/grabbed state identically to free roam.
   */
  public restoreBridgeAndTraffic(): void {
    this.setBridgeSpanCollidersEnabled(true);
    this.grabbedCarIndex = null;
    this.grabbedMesh.visible = false;
    for (let i = 0; i < this.thrownVehicles.length; i++) {
      this.thrownVehicles[i].active = false;
      this.thrownVehicles[i].mesh.visible = false;
    }
    this.setTrafficFrozen(false);
    this.setTrafficVisible(true);
  }

  /**
   * Pushes the nearest real frozen Skyway vehicle toward a target position (e.g., Brian kicking a car).
   */
  public pushNearestFrozenVehicle(
    fromPos: THREE.Vector3,
    towardPos: THREE.Vector3,
    speed: number,
  ): boolean {
    if (!this.trafficFrozen) return false;
    let bestIdx = -1;
    let bestDistSq = 34 * 34;
    for (let i = 0; i < this.roadCars.length; i++) {
      const c = this.roadCars[i];
      if (c.pushed || c.grabbed || c.respawnTimer > 0) continue;
      if (c.t < SKYWAY_BRIDGE_T_START - 0.02 || c.t > SKYWAY_BRIDGE_T_END + 0.02) continue;
      const dx = c.worldX - fromPos.x;
      const dy = c.worldY - fromPos.y;
      const dz = c.worldZ - fromPos.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    if (bestIdx < 0) return false;
    const c = this.roadCars[bestIdx];
    const dx = towardPos.x - c.worldX;
    const dy = towardPos.y + 1.0 - c.worldY;
    const dz = towardPos.z - c.worldZ;
    const len = Math.max(0.01, Math.hypot(dx, dy, dz));
    c.pushed = true;
    c.pushVx = (dx / len) * speed;
    c.pushVy = (dy / len) * speed;
    c.pushVz = (dz / len) * speed;
    return true;
  }

  /**
   * Updates only grabbed, thrown, and Brian-pushed real traffic vehicles while lane-following
   * and spawning remain frozen. Zero new car instances are created.
   */
  public updateFrozenTraffic(
    dt: number,
    playerPos: THREE.Vector3,
    callbacks?: SkywayTrafficUpdateCallbacks,
  ): void {
    if (!this.root.visible || !this.trafficFrozen) return;

    let roadDirty = false;
    for (let i = 0; i < this.roadCars.length; i++) {
      const c = this.roadCars[i];
      if (c.grabbed) {
        _pos.set(0, -200, 0);
        _scale.set(0.001, 0.001, 0.001);
        _quat.identity();
        _mat.compose(_pos, _quat, _scale);
        this.roadBodyInst.setMatrixAt(i, _mat);
        this.roadCanopyInst.setMatrixAt(i, _mat);
        this.roadLightInst.setMatrixAt(i, _mat);
        roadDirty = true;
        continue;
      }
      if (!c.pushed) continue;

      c.worldX += c.pushVx * dt;
      c.worldY += c.pushVy * dt;
      c.worldZ += c.pushVz * dt;
      const halfW = CAR_COLLIDER_HALF_W_BASE * c.scaleWid;
      const halfD = CAR_COLLIDER_HALF_D_BASE * c.scaleLen;
      const boxH = 0.85 * c.scaleHgt + 0.62 * c.scaleHgt * 0.72;
      if (c.colliderActive) {
        this.collision.updateOrientedBox(
          c.colliderId,
          c.worldX,
          c.worldY - c.heightOffset,
          c.worldZ,
          halfW,
          boxH,
          halfD,
          c.yaw,
        );
      }

      const dPlayer = Math.hypot(
        c.worldX - playerPos.x,
        c.worldY - (playerPos.y + 1.0),
        c.worldZ - playerPos.z,
      );
      if (dPlayer < 3.6) {
        c.pushed = false;
        const knock = new THREE.Vector3(c.pushVx, 0.25, c.pushVz).normalize();
        callbacks?.onDamagePlayer?.(c.isTruck ? 24 : 18, knock);
      }

      _dir.set(Math.sin(c.yaw), 0, Math.cos(c.yaw));
      _quat.setFromAxisAngle(UP_VEC, c.yaw);
      _pos.set(c.worldX, c.worldY, c.worldZ);
      _scale.set(c.scaleWid, c.scaleHgt, c.scaleLen);
      _mat.compose(_pos, _quat, _scale);
      this.roadBodyInst.setMatrixAt(i, _mat);

      _pos.set(
        c.worldX - _dir.x * 0.25,
        c.worldY + 0.56 * c.scaleHgt,
        c.worldZ - _dir.z * 0.25,
      );
      _scale.set(c.scaleWid * 0.92, c.scaleHgt * 0.72, c.scaleLen * 0.86);
      _mat.compose(_pos, _quat, _scale);
      this.roadCanopyInst.setMatrixAt(i, _mat);

      _pos.set(
        c.worldX + _dir.x * (2.42 * c.scaleLen),
        c.worldY - 0.08,
        c.worldZ + _dir.z * (2.42 * c.scaleLen),
      );
      _scale.set(c.scaleWid, 1, 1);
      _mat.compose(_pos, _quat, _scale);
      this.roadLightInst.setMatrixAt(i, _mat);
      roadDirty = true;
    }

    if (roadDirty) {
      this.roadBodyInst.instanceMatrix.needsUpdate = true;
      this.roadCanopyInst.instanceMatrix.needsUpdate = true;
      this.roadLightInst.instanceMatrix.needsUpdate = true;
    }
  }

  private clearVehicleColliders(): void {
    for (let i = 0; i < this.roadCars.length; i++) {
      if (this.roadCars[i].colliderActive) {
        this.collision.removeBox(this.roadCars[i].colliderId);
        this.roadCars[i].colliderActive = false;
      }
    }
    this.activeVehicleColliders = 0;
  }

  public isHoldingVehicle(): boolean {
    return this.grabbedCarIndex !== null;
  }

  public tryGrabVehicle(playerPos: THREE.Vector3, aimDir: THREE.Vector3): boolean {
    if (!this.trafficVisible || this.grabbedCarIndex !== null) return false;
    let bestIdx = -1;
    let bestDist = 7.5;
    for (let i = 0; i < this.roadCars.length; i++) {
      const c = this.roadCars[i];
      if (!c.colliderActive || c.grabbed || c.respawnTimer > 0) continue;
      const dx = c.worldX - playerPos.x;
      const dy = c.worldY - (playerPos.y + 1.1);
      const dz = c.worldZ - playerPos.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > bestDist) continue;
      const dot = (dx * aimDir.x + dy * aimDir.y + dz * aimDir.z) / Math.max(0.01, d);
      if (dot < 0.2 && d > 3.5) continue;
      bestDist = d;
      bestIdx = i;
    }
    if (bestIdx < 0) return false;

    const c = this.roadCars[bestIdx];
    c.grabbed = true;
    if (c.colliderActive) {
      this.collision.removeBox(c.colliderId);
      c.colliderActive = false;
    }
    this.grabbedCarIndex = bestIdx;
    this.grabbedBodyMat.color.setHex(c.colorHex);
    this.grabbedMesh.scale.set(c.scaleWid, c.scaleHgt, c.scaleLen);
    this.grabbedMesh.visible = true;
    return true;
  }

  public throwGrabbedVehicle(playerPos: THREE.Vector3, aimDir: THREE.Vector3): boolean {
    if (this.grabbedCarIndex === null) return false;
    const idx = this.grabbedCarIndex;
    const c = this.roadCars[idx];
    this.grabbedCarIndex = null;
    this.grabbedMesh.visible = false;

    const slot = this.thrownVehicles.find((s) => !s.active) ?? this.thrownVehicles[0];
    slot.active = true;
    slot.carIndex = idx;
    slot.pos.copy(playerPos).add(new THREE.Vector3(0, 2.2, 0)).addScaledVector(aimDir, 2.8);
    slot.vel.copy(aimDir).normalize().multiplyScalar(38);
    slot.vel.y = Math.max(slot.vel.y, 6.5);
    slot.life = 4.5;
    slot.isTruck = c.isTruck;
    slot.damage = c.isTruck ? 140 : 85;
    slot.bodyMat.color.setHex(c.colorHex);
    slot.mesh.scale.set(c.scaleWid, c.scaleHgt, c.scaleLen);
    slot.mesh.position.copy(slot.pos);
    slot.mesh.visible = true;

    c.grabbed = false;
    c.pushed = false;
    c.respawnTimer = this.trafficFrozen ? 0 : 4.6;
    if (!this.trafficFrozen) {
      c.t = (c.t - c.dir * 0.14 + 1) % 1;
    } else {
      c.t = (c.t - c.dir * 0.08 + 1) % 1;
      if (c.colliderActive) {
        this.collision.removeBox(c.colliderId);
        c.colliderActive = false;
      }
      _pos.set(0, -200, 0);
      _scale.set(0.001, 0.001, 0.001);
      _quat.identity();
      _mat.compose(_pos, _quat, _scale);
      this.roadBodyInst.setMatrixAt(idx, _mat);
      this.roadCanopyInst.setMatrixAt(idx, _mat);
      this.roadLightInst.setMatrixAt(idx, _mat);
      this.roadBodyInst.instanceMatrix.needsUpdate = true;
      this.roadCanopyInst.instanceMatrix.needsUpdate = true;
      this.roadLightInst.instanceMatrix.needsUpdate = true;
    }
    return true;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    nightFactor = 0.5,
    callbacks?: SkywayTrafficUpdateCallbacks,
  ): void {
    if (!this.root.visible) return;
    this.frameCounter++;
    this.glowPulseTime += dt;
    this.nightFactor = nightFactor;
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    if (this.flyBounceCooldown > 0) this.flyBounceCooldown = Math.max(0, this.flyBounceCooldown - dt);

    const pulse = 0.65 + nightFactor * 0.35 + Math.sin(this.glowPulseTime * 2.2) * 0.06;
    this.laneMarkerMat.opacity = Math.min(0.95, pulse);
    this.cableMat.opacity = Math.min(1, 0.72 + nightFactor * 0.28);

    // Hold grabbed car above PHONIX
    if (this.grabbedCarIndex !== null) {
      this.grabbedMesh.position.set(playerPos.x, playerPos.y + 3.2, playerPos.z);
      this.grabbedMesh.rotation.y += dt * 0.4;
    }

    // Tick thrown vehicles
    for (let i = 0; i < this.thrownVehicles.length; i++) {
      const tv = this.thrownVehicles[i];
      if (!tv.active) continue;
      tv.life -= dt;
      tv.vel.y -= 20 * dt;
      tv.pos.addScaledVector(tv.vel, dt);
      tv.mesh.position.copy(tv.pos);
      tv.mesh.rotation.x += dt * 2.6;
      tv.mesh.rotation.y += dt * 1.4;

      const q = querySkywayCorridor(tv.pos.x, tv.pos.z, tv.pos.y, tv.pos.y + 2);
      const floorY = q.distXZ <= SKYWAY_HALF_WIDTH ? q.deckY : getTerrainHeight(tv.pos.x, tv.pos.z);
      if (tv.pos.y <= floorY + 0.65) {
        tv.pos.y = floorY + 0.65;
        tv.vel.y *= -0.3;
        tv.vel.x *= 0.6;
        tv.vel.z *= 0.6;
        callbacks?.onThrownVehicleHit?.(tv.pos, tv.isTruck ? 7.5 : 5.5, tv.damage);
      }
      if (tv.life <= 0) {
        tv.active = false;
        tv.mesh.visible = false;
      }
    }

    if (this.trafficFrozen) {
      this.updateFrozenTraffic(dt, playerPos, callbacks);
      return;
    }

    if (this.trafficVisible) {
      this.updateTrafficMatrices(dt, playerPos, false, callbacks);
    }
  }

  private updateTrafficMatrices(
    dt: number,
    playerPos: THREE.Vector3,
    forceAll: boolean,
    callbacks?: SkywayTrafficUpdateCallbacks,
  ): void {
    let roadDirty = forceAll;
    let flyDirty = forceAll;
    const invLen = 1 / this.totalLength;
    const activeRoadLimit = Math.min(
      this.roadCars.length,
      Math.round((this.roadCars.length * this.trafficDensity) / 1.5),
    );
    const activeFlyLimit = Math.min(
      this.flyCars.length,
      Math.round((this.flyCars.length * this.trafficDensity) / 1.5),
    );

    let vehicleColliders = 0;

    for (let i = 0; i < this.roadCars.length; i++) {
      const c = this.roadCars[i];
      if (c.respawnTimer > 0) {
        c.respawnTimer = Math.max(0, c.respawnTimer - dt);
      }
      const hidden = i >= activeRoadLimit || c.grabbed || c.respawnTimer > 0;
      if (hidden) {
        if (c.colliderActive) {
          this.collision.removeBox(c.colliderId);
          c.colliderActive = false;
        }
        _pos.set(0, -200, 0);
        _scale.set(0.001, 0.001, 0.001);
        _quat.identity();
        _mat.compose(_pos, _quat, _scale);
        this.roadBodyInst.setMatrixAt(i, _mat);
        this.roadCanopyInst.setMatrixAt(i, _mat);
        this.roadLightInst.setMatrixAt(i, _mat);
        roadDirty = true;
        continue;
      }

      this.sampleAt(c.t, _pA, _tA, _rA);
      const dxP = playerPos.x - (_pA.x + _rA.x * c.laneOffset);
      const dzP = playerPos.z - (_pA.z + _rA.z * c.laneOffset);
      const distSq = dxP * dxP + dzP * dzP;
      const isNear = distSq <= NEAR_TRAFFIC_SIM_DIST_SQ;

      c.accumDt += dt;
      const updateEvery = isNear ? 1 : distSq > 340 * 340 ? 4 : 2;
      if (!forceAll && (this.frameCounter + i) % updateEvery !== 0) {
        if (c.colliderActive) vehicleColliders++;
        continue;
      }

      const stepDt = c.accumDt;
      c.accumDt = 0;

      // Near cars keep safe spacing & brake/change lane around blocked wreckage
      let desiredSpeed = c.targetSpeed;
      if (isNear && stepDt > 0) {
        const minGapT = (CAR_SAFE_GAP_M * c.scaleLen) * invLen;
        let blockedAhead = false;
        for (let j = 0; j < activeRoadLimit; j++) {
          if (i === j) continue;
          const o = this.roadCars[j];
          if (o.dir !== c.dir || o.grabbed || o.respawnTimer > 0) continue;
          if (Math.abs(o.laneOffset - c.laneOffset) > 2.4) continue;
          const aheadT = c.dir > 0 ? (o.t - c.t + 1) % 1 : (c.t - o.t + 1) % 1;
          if (aheadT > 0 && aheadT < minGapT * 1.45) {
            desiredSpeed = Math.min(desiredSpeed, aheadT < minGapT ? 0 : o.speed * 0.72);
            blockedAhead = true;
          }
        }
        // Check mission wreckage / blocked zones
        for (let b = 0; b < this.blockedZones.length; b++) {
          const bz = this.blockedZones[b];
          const bDist = Math.hypot(bz.x - c.worldX, bz.z - c.worldZ);
          if (bDist < bz.radius + 14) {
            blockedAhead = true;
            desiredSpeed = Math.min(desiredSpeed, 4);
          }
        }
        if (blockedAhead) {
          const altIdx = (c.laneIndex + 1) % SKYWAY_GROUND_LANE_OFFSETS.length;
          c.laneIndex = altIdx;
          c.targetLaneOffset = c.dir * SKYWAY_GROUND_LANE_OFFSETS[altIdx];
        }
      }
      c.speed = THREE.MathUtils.lerp(c.speed, desiredSpeed, Math.min(1, stepDt * 3.5));
      c.laneOffset = THREE.MathUtils.lerp(c.laneOffset, c.targetLaneOffset, Math.min(1, stepDt * 2.8));

      const prevX = c.worldX;
      const prevZ = c.worldZ;
      c.t = (c.t + c.dir * c.speed * stepDt * invLen + 1) % 1;
      this.sampleAt(c.t, _pA, _tA, _rA);

      _dir.copy(_tA).multiplyScalar(c.dir);
      const yaw = Math.atan2(_dir.x, _dir.z);
      _quat.setFromAxisAngle(UP_VEC, yaw);

      const cx = _pA.x + _rA.x * c.laneOffset;
      const cz = _pA.z + _rA.z * c.laneOffset;
      const cy = _pA.y + c.heightOffset;
      c.worldX = cx;
      c.worldY = cy;
      c.worldZ = cz;
      c.yaw = yaw;
      c.lastStepDx = cx - prevX;
      c.lastStepDz = cz - prevZ;

      const halfW = CAR_COLLIDER_HALF_W_BASE * c.scaleWid;
      const halfD = CAR_COLLIDER_HALF_D_BASE * c.scaleLen;
      const boxH = 0.85 * c.scaleHgt + 0.62 * c.scaleHgt * 0.72;

      if (isNear) {
        if (!c.colliderActive) {
          this.collision.addOrientedBox(c.colliderId, cx, _pA.y, cz, halfW, boxH, halfD, yaw, {
            blockCamera: false,
            tag: 'skyway-vehicle',
          });
          c.colliderActive = true;
        } else {
          this.collision.updateOrientedBox(c.colliderId, cx, _pA.y, cz, halfW, boxH, halfD, yaw);
        }
        vehicleColliders++;

        // Player stand-on carry & impact bounce/damage
        if (callbacks && distSq < 64 && Math.abs(playerPos.y - _pA.y) < boxH + 1.4) {
          const rx = playerPos.x - cx;
          const rz = playerPos.z - cz;
          const cos = Math.cos(yaw);
          const sin = Math.sin(yaw);
          const lx = rx * cos - rz * sin;
          const lz = rx * sin + rz * cos;
          const insideFootprint = Math.abs(lx) < halfW + 0.25 && Math.abs(lz) < halfD + 0.25;
          if (insideFootprint && playerPos.y >= _pA.y + boxH - 0.35 && playerPos.y <= _pA.y + boxH + 0.6) {
            // Player standing on roof -> carry along smoothly!
            playerPos.x += c.lastStepDx;
            playerPos.z += c.lastStepDz;
          } else if (
            insideFootprint &&
            playerPos.y < _pA.y + boxH - 0.35 &&
            c.speed > 6 &&
            this.hitCooldown <= 0
          ) {
            this.hitCooldown = 0.65;
            const knock = new THREE.Vector3(_dir.x, 0.28, _dir.z).normalize();
            callbacks.onBouncePlayer?.(knock, c.isTruck ? 18 : 13);
            callbacks.onDamagePlayer?.(c.isTruck ? 16 : 6, knock);
          }
        }
      } else if (c.colliderActive) {
        this.collision.removeBox(c.colliderId);
        c.colliderActive = false;
      }

      _pos.set(cx, cy, cz);
      _scale.set(c.scaleWid, c.scaleHgt, c.scaleLen);
      _mat.compose(_pos, _quat, _scale);
      this.roadBodyInst.setMatrixAt(i, _mat);

      _pos.set(cx - _dir.x * 0.25, cy + 0.56 * c.scaleHgt, cz - _dir.z * 0.25);
      _scale.set(c.scaleWid * 0.92, c.scaleHgt * 0.72, c.scaleLen * 0.86);
      _mat.compose(_pos, _quat, _scale);
      this.roadCanopyInst.setMatrixAt(i, _mat);

      _pos.set(cx + _dir.x * (2.42 * c.scaleLen), cy - 0.08, cz + _dir.z * (2.42 * c.scaleLen));
      _scale.set(c.scaleWid, 1, 1);
      _mat.compose(_pos, _quat, _scale);
      this.roadLightInst.setMatrixAt(i, _mat);
      roadDirty = true;
    }

    this.activeVehicleColliders = vehicleColliders;

    for (let i = 0; i < this.flyCars.length; i++) {
      const f = this.flyCars[i];
      if (i >= activeFlyLimit) {
        _pos.set(0, -200, 0);
        _scale.set(0.001, 0.001, 0.001);
        _quat.identity();
        _mat.compose(_pos, _quat, _scale);
        this.flyBodyInst.setMatrixAt(i, _mat);
        this.flyGlowInst.setMatrixAt(i, _mat);
        flyDirty = true;
        continue;
      }

      this.sampleAt(f.t, _pA, _tA, _rA);
      const dx = playerPos.x - _pA.x;
      const dz = playerPos.z - _pA.z;
      const distSq = dx * dx + dz * dz;

      f.accumDt += dt;
      const updateEvery = distSq > 380 * 380 ? 3 : 1;
      if (!forceAll && (this.frameCounter + i) % updateEvery !== 0) continue;

      const stepDt = f.accumDt;
      f.accumDt = 0;
      f.t = (f.t + f.dir * f.speed * stepDt * invLen + 1) % 1;
      this.sampleAt(f.t, _pA, _tA, _rA);

      _dir.copy(_tA).multiplyScalar(f.dir);
      const yaw = Math.atan2(_dir.x, _dir.z);
      _quat.setFromAxisAngle(UP_VEC, yaw);
      const bob = Math.sin(this.glowPulseTime * 1.8 + f.bobPhase) * 0.85;

      const fx = _pA.x + _rA.x * f.laneOffset;
      const fz = _pA.z + _rA.z * f.laneOffset;
      const fy = _pA.y + f.altOffset + bob;
      f.worldX = fx;
      f.worldY = fy;
      f.worldZ = fz;

      // Flying car bounce (zero damage!)
      if (callbacks && this.flyBounceCooldown <= 0) {
        const pd = Math.hypot(playerPos.x - fx, playerPos.y + 0.9 - fy, playerPos.z - fz);
        if (pd < 2.9 * f.scale) {
          this.flyBounceCooldown = 0.45;
          const push = new THREE.Vector3(
            playerPos.x - fx,
            0.35,
            playerPos.z - fz,
          ).normalize();
          callbacks.onBouncePlayer?.(push, 15);
        }
      }

      _pos.set(fx, fy, fz);
      _scale.set(f.scale, f.scale, f.scale);
      _mat.compose(_pos, _quat, _scale);
      this.flyBodyInst.setMatrixAt(i, _mat);

      _pos.set(fx, fy - 0.38 * f.scale, fz);
      _mat.compose(_pos, _quat, _scale);
      this.flyGlowInst.setMatrixAt(i, _mat);
      flyDirty = true;
    }

    if (roadDirty) {
      this.roadBodyInst.instanceMatrix.needsUpdate = true;
      this.roadCanopyInst.instanceMatrix.needsUpdate = true;
      this.roadLightInst.instanceMatrix.needsUpdate = true;
    }
    if (flyDirty) {
      this.flyBodyInst.instanceMatrix.needsUpdate = true;
      this.flyGlowInst.instanceMatrix.needsUpdate = true;
    }
  }

  public submitNightGlowAnchors(pool: NightGlowPool): void {
    if (!this.root.visible) return;
    for (const t of [0.22, 0.36, 0.56, SKYWAY_TOWER_1_T, 0.77, SKYWAY_TOWER_2_T]) {
      this.sampleAt(t, _pA);
      const isTower = t === SKYWAY_TOWER_1_T || t === SKYWAY_TOWER_2_T;
      pool.submitAnchor(
        _pA.x,
        isTower ? 88 : _pA.y + 8,
        _pA.z,
        0,
        isTower ? 0x38bdf8 : 0x22d3ee,
        isTower ? 12 : 6.5,
        isTower ? 38 : 22,
      );
    }
    void this.nightFactor;
  }

  public dispose(): void {
    this.clearVehicleColliders();
    this.colliderIds.forEach((id) => this.collision.removeBox(id));
    this.colliderIds.length = 0;
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
