import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import { mergeStaticGroupMeshes } from '../world/GeometryBatcher';
import { getTerrainHeight } from '../world/TerrainHeight';
import { TRANSIT_SCALE } from '../world/WorldScale';
import { TransitStopMapMarker, TransitStopWaitPoint } from './TransitTypes';

export type RailSectionKind = 'surface' | 'underground' | 'viaduct' | 'bridge';

export interface SampledRailPoint {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  rz: number;
  s: number;
  yaw: number;
  pitch: number;
  kind: RailSectionKind;
}

export interface RailStationSpec {
  id: string;
  name: string;
  trackX: number;
  trackY: number;
  trackZ: number;
  platformOffsetX: number; // + or - lateral offset from track centerline to platform center
  sCenter: number;
  isUnderground?: boolean;
}

const RAIL_WAYPOINTS: THREE.Vector3[] = [
  // Central Underground Metro North->South Corridor (x = 91.5, y = -6.8)
  new THREE.Vector3(91.5, -6.8, -225),
  new THREE.Vector3(91.5, -6.8, -140),
  new THREE.Vector3(91.5, -6.8, -68), // Central Underground Metro Station
  new THREE.Vector3(91.5, -6.8, 35),
  new THREE.Vector3(91.5, -6.8, 175),
  new THREE.Vector3(91.5, -6.2, 260),
  new THREE.Vector3(91.5, -5.4, 336), // Subsurface beneath Southern Skyway & Airport Spine
  new THREE.Vector3(120, -2.2, 388), // South Portal ascending into Airport
  // Airport Corridor (x = 166, y = 0.05)
  new THREE.Vector3(158, 0.05, 480),
  new THREE.Vector3(166, 0.05, 575),
  new THREE.Vector3(166, 0.05, 650), // PHONIX Airport Station
  new THREE.Vector3(166, 0.05, 745),
  new THREE.Vector3(150, 0.08, 860),
  // South Coastal Sweep (clears runway southern end z=880 cleanly)
  new THREE.Vector3(75, 0.12, 912),
  new THREE.Vector3(-55, 0.25, 888),
  new THREE.Vector3(-215, 2.2, 735),
  // Sapphire Bay Rail Bridge
  new THREE.Vector3(-288, 2.8, 565),
  new THREE.Vector3(-332, 2.4, 415),
  new THREE.Vector3(-445, 0.6, 265),
  // Rural Oakridge Northbound Corridor (x = -490, y = 0.2)
  new THREE.Vector3(-490, 0.2, 120),
  new THREE.Vector3(-490, 0.2, 0),
  new THREE.Vector3(-490, 0.2, -72), // Oakridge Rural Station
  new THREE.Vector3(-490, 0.2, -195),
  // West Commercial Galleria Spur Sweep
  new THREE.Vector3(-640, 0.2, -265),
  new THREE.Vector3(-980, 0.12, -230),
  new THREE.Vector3(-1180, 0.1, -120), // Commercial Galleria Station
  new THREE.Vector3(-1150, 0.15, -340),
  new THREE.Vector3(-780, 2.0, -395),
  new THREE.Vector3(-460, 6.2, -355),
  // Mountain Foothills Elevated Concrete Viaduct (z = -335, y = 9.8m over North Alpine Pkwy)
  new THREE.Vector3(-345, 9.8, -335),
  new THREE.Vector3(-160, 9.8, -335),
  new THREE.Vector3(0, 9.8, -335),
  new THREE.Vector3(190, 9.8, -335),
  new THREE.Vector3(390, 9.8, -335),
  new THREE.Vector3(560, 4.2, -305),
  // East Industrial Corridor (x = 698, y = 0.05)
  new THREE.Vector3(688, 0.15, -220),
  new THREE.Vector3(698, 0.05, -90),
  new THREE.Vector3(698, 0.05, 0),
  new THREE.Vector3(698, 0.05, 92), // Industrial Commuter Station
  new THREE.Vector3(740, 0.1, 230),
  // East Residential Suburbs Loop
  new THREE.Vector3(980, 0.25, 310),
  new THREE.Vector3(1280, 0.25, 220), // Oakwood Suburbs Station
  new THREE.Vector3(1320, 0.3, 380),
  new THREE.Vector3(1040, 0.35, 455),
  new THREE.Vector3(720, 0.2, 395),
  new THREE.Vector3(460, 0.1, 315),
  // South-East Underground Metro Return into Central North Portal
  new THREE.Vector3(350, 0.08, 260),
  new THREE.Vector3(260, -4.2, 80),
  new THREE.Vector3(252, -6.8, -145),
  new THREE.Vector3(172, -6.8, -258),
];

const _tmpPt = new THREE.Vector3();
const _tmpTan = new THREE.Vector3();
const _dummy = new THREE.Object3D();

function classifyRailSection(x: number, y: number, z: number): RailSectionKind {
  if (y < -1.1) return 'underground';
  if (y > 4.2 && z < -280) return 'viaduct';
  if (x < -190 && x > -360 && z > 390 && z < 690) return 'bridge';
  return 'surface';
}

export function getRailMapPolyline(): { x: number; z: number; underground: boolean }[] {
  const curve = new THREE.CatmullRomCurve3(RAIL_WAYPOINTS, true, 'centripetal', 0.45);
  const out: { x: number; z: number; underground: boolean }[] = [];
  const samples = 220;
  for (let i = 0; i <= samples; i++) {
    const pt = curve.getPointAt(i / samples, _tmpPt);
    out.push({ x: pt.x, z: pt.z, underground: pt.y < -1.1 });
  }
  return out;
}

export class RailNetwork {
  public readonly root = new THREE.Group();
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly totalLength: number;
  public readonly sampledPoints: SampledRailPoint[] = [];
  public readonly stations: RailStationSpec[] = [];

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly waitPoints: TransitStopWaitPoint[] = [];
  private readonly crossingFlashers: THREE.MeshStandardMaterial[] = [];
  private readonly stationBoardingCounts = new Map<string, number>();
  private flashElapsed = 0;

  constructor(
    scene: THREE.Scene,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
  ) {
    this.root.name = 'PhonixRailNetwork';
    scene.add(this.root);

    this.curve = new THREE.CatmullRomCurve3(RAIL_WAYPOINTS, true, 'centripetal', 0.45);
    this.totalLength = this.curve.getLength();

    this.sampleClosedTrack();
    this.buildTrackMeshesAndSubsurface();
    this.buildCentralUndergroundMetroStation();
    this.buildRegionalSurfaceStations();
    this.buildGradeCrossings();

    mergeStaticGroupMeshes(this.root, {
      spatialCellSize: 220,
      trackGeo: this.trackGeo,
    });
  }

  private trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    this.geometries.push(g);
    return g;
  };

  private trackMat = <T extends THREE.Material>(m: T): T => {
    this.materials.push(m);
    return m;
  };

  private sampleClosedTrack(): void {
    const count = Math.ceil(this.totalLength / 4.2);
    let accumS = 0;
    let prev: THREE.Vector3 | null = null;

    for (let i = 0; i <= count; i++) {
      const u = i / count;
      this.curve.getPointAt(u, _tmpPt);
      this.curve.getTangentAt(u, _tmpTan).normalize();

      if (prev) {
        accumS += _tmpPt.distanceTo(prev);
      } else {
        prev = new THREE.Vector3();
      }
      prev.copy(_tmpPt);

      const hLen = Math.hypot(_tmpTan.x, _tmpTan.z) || 1;
      const hx = _tmpTan.x / hLen;
      const hz = _tmpTan.z / hLen;
      const rx = -hz;
      const rz = hx;

      this.sampledPoints.push({
        x: _tmpPt.x,
        y: _tmpPt.y,
        z: _tmpPt.z,
        tx: _tmpTan.x,
        ty: _tmpTan.y,
        tz: _tmpTan.z,
        rx,
        rz,
        s: accumS,
        yaw: Math.atan2(hx, hz),
        pitch: Math.atan2(_tmpTan.y, hLen),
        kind: classifyRailSection(_tmpPt.x, _tmpPt.y, _tmpPt.z),
      });
    }
  }

  /**
   * Samples exact position and tangent on the closed loop for any arc-length s (meters).
   */
  public sampleAtS(
    sMeters: number,
    outPos: THREE.Vector3,
    outDir: THREE.Vector3,
  ): void {
    const wrapped = ((sMeters % this.totalLength) + this.totalLength) % this.totalLength;
    const pts = this.sampledPoints;
    const lastS = pts[pts.length - 1].s;
    const targetS = (wrapped / this.totalLength) * lastS;

    let lo = 0;
    let hi = pts.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].s <= targetS) lo = mid;
      else hi = mid;
    }

    const p0 = pts[lo];
    const p1 = pts[hi];
    const span = Math.max(0.0001, p1.s - p0.s);
    const t = THREE.MathUtils.clamp((targetS - p0.s) / span, 0, 1);

    outPos.set(
      THREE.MathUtils.lerp(p0.x, p1.x, t),
      THREE.MathUtils.lerp(p0.y, p1.y, t),
      THREE.MathUtils.lerp(p0.z, p1.z, t),
    );
    outDir
      .set(
        THREE.MathUtils.lerp(p0.tx, p1.tx, t),
        THREE.MathUtils.lerp(p0.ty, p1.ty, t),
        THREE.MathUtils.lerp(p0.tz, p1.tz, t),
      )
      .normalize();
  }

  public findClosestS(x: number, y: number, z: number): number {
    let bestS = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.sampledPoints.length; i++) {
      const p = this.sampledPoints[i];
      const dSq = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestS = p.s;
      }
    }
    return (bestS / this.sampledPoints[this.sampledPoints.length - 1].s) * this.totalLength;
  }

  private buildRibbon(
    leftOffset: number,
    rightOffset: number,
    yTop: number,
    yBot: number,
    includeWalls = false,
  ): THREE.BufferGeometry {
    const pts = this.sampledPoints;
    const n = pts.length;
    const pos: number[] = [];
    const norm: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];

    for (let i = 0; i < n; i++) {
      const p = pts[i];
      pos.push(p.x + p.rx * leftOffset, p.y + yTop, p.z + p.rz * leftOffset);
      pos.push(p.x + p.rx * rightOffset, p.y + yTop, p.z + p.rz * rightOffset);
      norm.push(0, 1, 0, 0, 1, 0);
      uv.push(leftOffset * 0.25, p.s * 0.12);
      uv.push(rightOffset * 0.25, p.s * 0.12);
    }
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }

    if (includeWalls) {
      for (const side of ['l', 'r'] as const) {
        const base = pos.length / 3;
        const off = side === 'l' ? leftOffset : rightOffset;
        const nx = side === 'l' ? -1 : 1;
        for (let i = 0; i < n; i++) {
          const p = pts[i];
          pos.push(p.x + p.rx * off, p.y + yTop, p.z + p.rz * off);
          pos.push(p.x + p.rx * off, p.y + yBot, p.z + p.rz * off);
          norm.push(p.rx * nx, 0, p.rz * nx, p.rx * nx, 0, p.rz * nx);
          uv.push(p.s * 0.1, 1, p.s * 0.1, 0);
        }
        for (let i = 0; i < n - 1; i++) {
          const a = base + i * 2;
          if (side === 'l') idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
          else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return this.trackGeo(geo);
  }

  private buildTrackMeshesAndSubsurface(): void {
    // 1. Gravel ballast bed along full loop
    const ballastGeo = this.buildRibbon(-2.35, 2.35, 0.08, -0.25, true);
    const ballastMesh = new THREE.Mesh(ballastGeo, this.materialLib.soil);
    ballastMesh.receiveShadow = true;
    this.root.add(ballastMesh);

    // 2. Dual standard-gauge steel rails (1.435m between rail centers)
    const halfGauge = TRANSIT_SCALE.railGaugeMeters * 0.5;
    for (const sign of [-1, 1]) {
      const railGeo = this.buildRibbon(
        sign * halfGauge - 0.08,
        sign * halfGauge + 0.08,
        0.24,
        0.09,
        true,
      );
      const railMesh = new THREE.Mesh(railGeo, this.materialLib.brushedAluminum);
      railMesh.castShadow = false;
      this.root.add(railMesh);
    }

    // 3. Instanced railroad sleepers (ties) every ~1.4m
    const tieStep = 2.6;
    const tieCount = Math.floor(this.totalLength / tieStep);
    const tieGeo = this.trackGeo(new THREE.BoxGeometry(2.8, 0.1, 0.28));
    const tieInst = new THREE.InstancedMesh(tieGeo, this.materialLib.woodBench, tieCount);
    const pOut = new THREE.Vector3();
    const dOut = new THREE.Vector3();
    for (let i = 0; i < tieCount; i++) {
      this.sampleAtS(i * tieStep, pOut, dOut);
      _dummy.position.set(pOut.x, pOut.y + 0.1, pOut.z);
      const hLen = Math.hypot(dOut.x, dOut.z) || 1;
      _dummy.rotation.set(
        -Math.asin(THREE.MathUtils.clamp(dOut.y, -0.5, 0.5)),
        Math.atan2(dOut.x / hLen, dOut.z / hLen),
        0,
        'YXZ',
      );
      _dummy.updateMatrix();
      tieInst.setMatrixAt(i, _dummy.matrix);
    }
    tieInst.instanceMatrix.needsUpdate = true;
    tieInst.computeBoundingSphere();
    this.root.add(tieInst);

    // 4. Foothills Concrete Viaduct Piers & Box Girder Deck (z = -335, y = 9.8m)
    const viaductPiers: THREE.Vector3[] = [];
    for (let i = 0; i < this.sampledPoints.length; i += 7) {
      const p = this.sampledPoints[i];
      if (p.kind === 'viaduct' || p.kind === 'bridge') {
        viaductPiers.push(new THREE.Vector3(p.x, p.y, p.z));
      }
    }
    if (viaductPiers.length > 0) {
      const pierGeo = this.trackGeo(new THREE.BoxGeometry(2.6, 1, 2.2));
      const pierInst = new THREE.InstancedMesh(
        pierGeo,
        this.materialLib.concreteMid,
        viaductPiers.length,
      );
      pierInst.castShadow = false;
      pierInst.receiveShadow = true;
      for (let i = 0; i < viaductPiers.length; i++) {
        const vp = viaductPiers[i];
        // Leave North Alpine Parkway (|x| < 18) clear between piers
        if (Math.abs(vp.x) < 16) {
          _dummy.scale.set(0.001, 0.001, 0.001);
          _dummy.position.set(0, -100, 0);
        } else {
          const baseY = -2.0;
          const h = Math.max(2, vp.y - 0.5 - baseY);
          _dummy.position.set(vp.x, baseY + h * 0.5, vp.z);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, h, 1);
        }
        _dummy.updateMatrix();
        pierInst.setMatrixAt(i, _dummy.matrix);
      }
      pierInst.instanceMatrix.needsUpdate = true;
      pierInst.computeBoundingSphere();
      this.root.add(pierInst);
    }

    // Elevated Viaduct Deck Ribbon + Parapets for viaduct/bridge segments
    for (let i = 0; i < this.sampledPoints.length - 1; i++) {
      const a = this.sampledPoints[i];
      const b = this.sampledPoints[i + 1];
      if (a.kind !== 'viaduct' && a.kind !== 'bridge') continue;
      const segLen = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) + 0.5;
      const deck = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(5.8, 0.9, segLen)),
        this.materialLib.concreteMid,
      );
      deck.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 - 0.5, (a.z + b.z) * 0.5);
      deck.rotation.set(-a.pitch, a.yaw, 0, 'YXZ');
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.root.add(deck);
    }

    // 5. Underground Metro Tunnel Bore Envelope (Central N-S line x = 91.5, y = -6.8)
    // Bore envelope covers only the track tunnel [86.5..96.5], plus open stairwell pit [88..106.8, -66..-34.5]
    // so adjacent street sidewalks/props (x >= 107.5) keep solid surface terrain at y = 0.
    this.collision.addSubsurfaceZone({
      id: 'subsurface-central-metro',
      minX: 86.5,
      maxX: 96.5,
      minZ: -235,
      maxZ: 345,
      floorY: -6.8,
    });
    this.collision.addSubsurfaceZone({
      id: 'subsurface-central-metro-pit',
      minX: 88.0,
      maxX: 106.8,
      minZ: -66.0,
      maxZ: -34.5,
      floorY: -6.8,
    });

    // West Tunnel Wall along Central N-S metro (continuous z = -225 .. +235)
    const tunWallGeo = this.trackGeo(new THREE.BoxGeometry(0.9, 5.8, 460));
    const wallW = new THREE.Mesh(tunWallGeo, this.materialLib.concreteDark);
    wallW.position.set(86.5, -3.9, 5);
    this.root.add(wallW);
    this.collision.addCenteredBox('metro-wall-w', 86.5, -6.8, 5, 0.9, 5.8, 460, { blockCamera: true, tag: 'wall' });

    // East Tunnel Wall outside station concourse (z = -225 .. -90 and z = -16 .. +235)
    const wallEN = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.9, 5.8, 135)),
      this.materialLib.concreteDark,
    );
    wallEN.position.set(96.5, -3.9, -157.5);
    this.root.add(wallEN);
    this.collision.addCenteredBox('metro-wall-en', 96.5, -6.8, -157.5, 0.9, 5.8, 135, { blockCamera: true, tag: 'wall' });

    const wallES = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.9, 5.8, 251)),
      this.materialLib.concreteDark,
    );
    wallES.position.set(96.5, -3.9, 109.5);
    this.root.add(wallES);
    this.collision.addCenteredBox('metro-wall-es', 96.5, -6.8, 109.5, 0.9, 5.8, 251, { blockCamera: true, tag: 'wall' });

    // Tunnel Roof Slab over track & north/south station concourse (leaves pit x=[88,107], z=[-66,-34] open!)
    const roofN = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(11.0, 0.65, 160)),
      this.materialLib.concreteDark,
    );
    roofN.position.set(91.5, -0.35, -146);
    this.root.add(roofN);
    this.collision.addCenteredBox('metro-roof-n', 91.5, -0.7, -146, 11.0, 0.7, 160, { blockCamera: true, tag: 'sidewalk' });

    const roofS = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(11.0, 0.65, 270)),
      this.materialLib.concreteDark,
    );
    roofS.position.set(91.5, -0.35, 101);
    this.root.add(roofS);
    this.collision.addCenteredBox('metro-roof-s', 91.5, -0.7, 101, 11.0, 0.7, 270, { blockCamera: true, tag: 'sidewalk' });

    // Metro Tunnel Emissive Overhead Lights
    const stripGeo = this.trackGeo(new THREE.BoxGeometry(0.35, 0.12, 3.6));
    for (let lz = -205; lz <= 215; lz += 28) {
      const strip = new THREE.Mesh(stripGeo, this.materialLib.warmEmissiveLamp);
      strip.position.set(91.5, -1.05, lz);
      this.root.add(strip);
    }

    // Tunnel Portal Concrete Arches (North & South emerging portals)
    for (const [px, py, pz, yaw] of [
      [120, -2.2, 388, -0.42],
      [260, -4.2, 80, 0.15],
    ]) {
      const arch = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(8.5, 6.2, 6.0)),
        this.materialLib.concreteMid,
      );
      arch.position.set(px, py + 3.1, pz);
      arch.rotation.y = yaw;
      this.root.add(arch);
    }
  }

  private buildCentralUndergroundMetroStation(): void {
    const stationId = 'station-central-metro';
    const trackX = 91.5;
    const trackY = -6.8;
    const stationZ = -68;
    const sCenter = this.findClosestS(trackX, trackY, stationZ);

    this.stations.push({
      id: stationId,
      name: 'Central Underground Metro',
      trackX,
      trackY,
      trackZ: stationZ,
      platformOffsetX: 6.8,
      sCenter,
      isUnderground: true,
    });
    this.stationBoardingCounts.set(stationId, 0);

    // 1. Subterranean Concrete Floor & Platform Deck (top at y = -5.75m, 1.05m above trackbed y = -6.8m)
    const concourseFloor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(26, 0.4, 78)),
      this.materialLib.concreteDark,
    );
    concourseFloor.position.set(99, -7.0, -55);
    concourseFloor.receiveShadow = true;
    this.root.add(concourseFloor);
    this.collision.addCenteredBox('metro-stn-floor', 99, -7.2, -55, 26, 0.4, 78, { blockCamera: false, tag: 'floor' });

    const platW = 9.5;
    const platLen = 46;
    const platH = TRANSIT_SCALE.platformHeightMeters; // 1.05m
    const platDeck = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(platW, platH, platLen)),
      this.materialLib.concreteLight,
    );
    platDeck.position.set(99.8, trackY + platH * 0.5, -67);
    platDeck.receiveShadow = true;
    this.root.add(platDeck);
    this.collision.addCenteredBox(
      'metro-central-platform',
      99.8,
      trackY,
      -67,
      platW,
      platH,
      platLen,
      { blockCamera: false, tag: 'sidewalk' },
    );

    // Yellow Tactile Edge Warning Strip along platform edge (x = 95.3)
    const tactile = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.55, 0.05, platLen)),
      this.materialLib.tactileYellow,
    );
    tactile.position.set(95.3, trackY + platH + 0.025, -67);
    this.root.add(tactile);

    // Station Perimeter Concrete Walls around subterranean concourse
    this.collision.addCenteredBox('metro-stn-wall-e', 107.4, -6.8, -55, 0.8, 6.9, 76, { blockCamera: true, tag: 'wall' });
    this.collision.addCenteredBox('metro-stn-wall-n', 100.5, -6.8, -91, 14, 6.9, 1.0, { blockCamera: true, tag: 'wall' });
    this.collision.addCenteredBox('metro-stn-wall-s', 100.5, -6.8, -18, 14, 6.9, 1.0, { blockCamera: true, tag: 'wall' });

    const wallEMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.8, 6.9, 76)),
      this.materialLib.concreteMid,
    );
    wallEMesh.position.set(107.4, -3.35, -55);
    this.root.add(wallEMesh);

    // 2. Walkable Stepped Staircase descending from Street Level (z = -35, y = 0) to Platform (z = -55.4, y = -5.75)
    // 24 steps -> rise = 5.75 / 24 = 0.239m <= player/NPC STEP_HEIGHT!
    const numSteps = 24;
    const stairX = 102.0;
    const stairWidth = 5.2;
    const startZ = -35.0;
    const endZ = -55.4;
    const stepDepth = Math.abs(endZ - startZ) / numSteps;
    const stepRise = 5.75 / numSteps;

    for (let s = 0; s < numSteps; s++) {
      const sz = startZ - (s + 0.5) * stepDepth;
      const topY = -(s + 1) * stepRise;
      const box = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(stairWidth, stepRise + 0.25, stepDepth + 0.06)),
        this.materialLib.concreteLight,
      );
      box.position.set(stairX, topY - (stepRise + 0.25) * 0.5, sz);
      box.receiveShadow = true;
      this.root.add(box);
      this.collision.addCenteredBox(
        `metro-stair-${s}`,
        stairX,
        topY - (stepRise + 0.25),
        sz,
        stairWidth,
        stepRise + 0.25,
        stepDepth + 0.08,
        { blockCamera: false, tag: 'ramp' },
      );
    }

    // Street-level Metro Entrance Canopy + Glowing Cyan Pylon Sign
    const glassRailMat = this.materialLib.glassStorefront;
    const railW = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.14, 1.15, 30)),
      glassRailMat,
    );
    railW.position.set(88.6, 0.58, -50);
    const railE = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.14, 1.15, 30)),
      glassRailMat,
    );
    railE.position.set(106.4, 0.58, -50);
    const railN = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(17.8, 1.15, 0.14)),
      glassRailMat,
    );
    railN.position.set(97.5, 0.58, -65);
    this.root.add(railW, railE, railN);

    this.collision.addCenteredBox('metro-pit-rail-w', 88.6, 0, -50, 0.25, 1.2, 30, { blockCamera: false });
    this.collision.addCenteredBox('metro-pit-rail-e', 106.4, 0, -50, 0.25, 1.2, 30, { blockCamera: false });
    this.collision.addCenteredBox('metro-pit-rail-n', 97.5, 0, -65, 17.8, 1.2, 0.25, { blockCamera: false });

    // Overhead Metro Canopy Arch over stairwell entrance
    const archRoof = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(7.2, 0.35, 6.0)),
      this.materialLib.scifiNavyPanel,
    );
    archRoof.position.set(stairX, 3.3, -36.0);
    archRoof.castShadow = true;
    this.root.add(archRoof);

    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00f0ff,
        emissiveIntensity: 1.5,
      }),
    );
    const signBar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(5.6, 0.55, 0.25)),
      signMat,
    );
    signBar.position.set(stairX, 3.0, -33.0);
    this.root.add(signBar);

    // Underground metro illumination is served by InteriorLightPool in PhonixEngine

    const waitPos = new THREE.Vector3(97.5, trackY + platH, -67);
    this.waitPoints.push({
      id: stationId,
      kind: 'metro',
      position: waitPos,
      facingYaw: -Math.PI / 2,
      approachWaypoints: [
        new THREE.Vector3(stairX, 0.14, -32),
        new THREE.Vector3(stairX, -2.8, -45),
        waitPos.clone(),
      ],
      isBoardingOpen: () => (this.stationBoardingCounts.get(stationId) ?? 0) > 0,
      onNpcBoarded: () => {},
    });
  }

  private buildRegionalSurfaceStations(): void {
    const surfaceDefs: {
      id: string;
      name: string;
      trackX: number;
      trackY: number;
      trackZ: number;
      platformOffsetX: number;
    }[] = [
      {
        id: 'station-airport-rail',
        name: 'PHONIX Airport Terminal Station',
        trackX: 166,
        trackY: 0.05,
        trackZ: 650,
        platformOffsetX: -5.4, // West side toward Airport Terminal Concourse
      },
      {
        id: 'station-industrial-rail',
        name: 'East Industrial Station',
        trackX: 698,
        trackY: 0.05,
        trackZ: 92,
        platformOffsetX: 5.4,
      },
      {
        id: 'station-oakridge-rail',
        name: 'Oakridge Rural Station',
        trackX: -490,
        trackY: 0.2,
        trackZ: -72,
        platformOffsetX: 5.4,
      },
      {
        id: 'station-commercial-rail',
        name: 'Commercial Galleria Station',
        trackX: -1180,
        trackY: 0.1,
        trackZ: -120,
        platformOffsetX: -5.4,
      },
      {
        id: 'station-suburbs-rail',
        name: 'Oakwood Suburbs Station',
        trackX: 1280,
        trackY: 0.25,
        trackZ: 220,
        platformOffsetX: 5.4,
      },
    ];

    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00f0ff,
        emissiveIntensity: 1.35,
      }),
    );

    for (const def of surfaceDefs) {
      const sCenter = this.findClosestS(def.trackX, def.trackY, def.trackZ);
      this.stations.push({ ...def, sCenter });
      this.stationBoardingCounts.set(def.id, 0);

      const px = def.trackX + def.platformOffsetX;
      const py = def.trackY;
      const pz = def.trackZ;
      const platW = 4.6;
      const platH = TRANSIT_SCALE.platformHeightMeters;
      const platLen = 44.0;

      const plat = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(platW, platH, platLen)),
        this.materialLib.concreteLight,
      );
      plat.position.set(px, py + platH * 0.5, pz);
      plat.castShadow = false;
      plat.receiveShadow = true;
      this.root.add(plat);
      this.collision.addCenteredBox(
        `rail-plat-${def.id}`,
        px,
        py,
        pz,
        platW,
        platH,
        platLen,
        { blockCamera: false, tag: 'sidewalk' },
      );

      // Sloped walkable access ramps at North & South ends of platform (rise 1.05m over 6.0m)
      for (const rzSign of [-1, 1]) {
        const rampSteps = 6;
        for (let s = 0; s < rampSteps; s++) {
          const frac = (s + 0.5) / rampSteps;
          const stepH = platH * (1 - frac);
          const sz = pz + rzSign * (platLen * 0.5 + (s + 0.5) * 1.0);
          const stepMesh = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(platW, Math.max(0.15, stepH), 1.05)),
            this.materialLib.concreteLight,
          );
          stepMesh.position.set(px, py + Math.max(0.15, stepH) * 0.5, sz);
          this.root.add(stepMesh);
          this.collision.addCenteredBox(
            `rail-ramp-${def.id}-${rzSign}-${s}`,
            px,
            py,
            sz,
            platW,
            Math.max(0.15, stepH),
            1.05,
            { blockCamera: false, tag: 'ramp' },
          );
        }
      }

      // Canopy Roof & Support Pillars
      const roof = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(platW + 0.8, 0.22, 26)),
        this.materialLib.scifiNavyPanel,
      );
      roof.position.set(px, py + platH + 3.1, pz);
      roof.castShadow = false;
      this.root.add(roof);

      const canopyGlow = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(platW + 0.86, 0.08, 25.4)),
        signMat,
      );
      canopyGlow.position.set(px, py + platH + 3.0, pz);
      this.root.add(canopyGlow);

      const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 3.1, 8));
      for (const zOff of [-10, 0, 10]) {
        const post = new THREE.Mesh(postGeo, this.materialLib.darkSteel);
        post.position.set(px, py + platH + 1.55, pz + zOff);
        this.root.add(post);
      }

      const beacon = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.35, 0.55, 6.0)),
        signMat,
      );
      beacon.position.set(px, py + platH + 3.45, pz);
      this.root.add(beacon);

      // Yellow Tactile Platform Edge facing Track
      const edgeSign = def.platformOffsetX < 0 ? 1 : -1;
      const tactile = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.45, 0.04, platLen)),
        this.materialLib.tactileYellow,
      );
      tactile.position.set(
        px + edgeSign * (platW * 0.5 - 0.35),
        py + platH + 0.02,
        pz,
      );
      this.root.add(tactile);

      const waitPos = new THREE.Vector3(px, py + platH, pz);
      const appZ = pz + platLen * 0.5 + 7.5;
      const appY = Math.max(py + 0.1, getTerrainHeight(px, appZ));
      this.waitPoints.push({
        id: def.id,
        kind: 'metro',
        position: waitPos,
        facingYaw: edgeSign > 0 ? Math.PI / 2 : -Math.PI / 2,
        approachWaypoints: [
          new THREE.Vector3(px, appY, appZ),
          waitPos.clone(),
        ],
        isBoardingOpen: () => (this.stationBoardingCounts.get(def.id) ?? 0) > 0,
        onNpcBoarded: () => {},
      });
    }
  }

  private buildGradeCrossings(): void {
    // Surface rail crossings with crossbuck warning lights at Industrial & Oakridge avenues
    const crossingCoords: [number, number, number][] = [
      [698, 0.05, 0],
      [-490, 0.2, 0],
      [-1165, 0.1, -180],
      [1285, 0.25, 240],
    ];
    for (const [cx, cy, cz] of crossingCoords) {
      for (const sx of [-4.5, 4.5]) {
        const pole = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 3.6, 8)),
          this.materialLib.darkSteel,
        );
        pole.position.set(cx + sx, cy + 1.8, cz + 11.5);
        this.root.add(pole);

        const lampMat = this.trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x991b1b,
            emissive: 0xef4444,
            emissiveIntensity: 0.4,
          }),
        );
        this.crossingFlashers.push(lampMat);
        const lamp = new THREE.Mesh(
          this.trackGeo(new THREE.SphereGeometry(0.22, 10, 8)),
          lampMat,
        );
        lamp.position.set(cx + sx, cy + 3.2, cz + 11.5);
        this.root.add(lamp);
      }
    }
  }

  public setStationBoardingCount(stationId: string, count: number): void {
    this.stationBoardingCounts.set(stationId, count);
  }

  public getStopWaitPoints(): readonly TransitStopWaitPoint[] {
    return this.waitPoints;
  }

  public getStationMapMarkers(): TransitStopMapMarker[] {
    return this.stations.map((s) => ({
      id: s.id,
      kind: 'metro_station',
      x: s.trackX + s.platformOffsetX,
      z: s.trackZ,
      label: s.name,
    }));
  }

  public toMapPolyline(): { x: number; z: number; underground: boolean }[] {
    const out: { x: number; z: number; underground: boolean }[] = [];
    for (let i = 0; i < this.sampledPoints.length; i += 3) {
      const p = this.sampledPoints[i];
      out.push({ x: p.x, z: p.z, underground: p.kind === 'underground' });
    }
    return out;
  }

  public update(dt: number, trainPositions: readonly THREE.Vector3[]): void {
    this.flashElapsed += dt;
    let crossingActive = false;
    for (let i = 0; i < trainPositions.length; i++) {
      const tp = trainPositions[i];
      if (
        (Math.abs(tp.x - 698) < 90 && Math.abs(tp.z) < 90) ||
        (Math.abs(tp.x - -490) < 90 && Math.abs(tp.z) < 90) ||
        (Math.abs(tp.x - -1165) < 90 && Math.abs(tp.z - -180) < 90) ||
        (Math.abs(tp.x - 1285) < 90 && Math.abs(tp.z - 240) < 90)
      ) {
        crossingActive = true;
        break;
      }
    }
    const pulse = crossingActive
      ? Math.sin(this.flashElapsed * 9.0) > 0
        ? 2.6
        : 0.2
      : 0.15;
    for (let i = 0; i < this.crossingFlashers.length; i++) {
      this.crossingFlashers[i].emissiveIntensity = pulse;
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
