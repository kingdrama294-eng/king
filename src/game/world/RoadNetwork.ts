import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import {
  createBillboardGraphicTexture,
  createDistrictWelcomeTexture,
  createHighwayGantryTexture,
  createStreetBladeTexture,
} from '../materials/ProceduralTextures';
import {
  DISTRICT_WELCOME_SIGNS,
  HIGHWAY_GANTRY_SPECS,
  ROAD_BILLBOARD_SPECS,
  getSubDistrictAtPosition,
} from './DistrictDirectory';
import {
  PHONIX_ROAD_GRAPH,
  PHONIX_ROAD_NODES,
  RoadNodeDef,
  RoadPolylineDef,
  SampledRoadEdge,
  SampledSplinePoint,
  TrafficSignalController,
} from './RoadGraph';
import { getTerrainHeight } from './TerrainHeight';
import { INFRASTRUCTURE_SCALE } from './WorldScale';
import { mergeStaticGroupMeshes } from './GeometryBatcher';
import { NightGlowAnchor, NightGlowPool } from './NightGlowPool';

export type { RoadPolylineDef } from './RoadGraph';

/**
 * Inter-regional highways, avenues, streets, and roundabouts derived directly
 * from the PHONIX Road Graph so the World Map and 3D geometry stay 100% synced.
 */
export const HIGHWAY_NETWORK_POLYLINES: RoadPolylineDef[] =
  PHONIX_ROAD_GRAPH.toPolylines();

interface TransformItem {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  len: number;
  width?: number;
}

interface SignalPhaseMatGroup {
  nsRed: THREE.MeshStandardMaterial;
  nsAmber: THREE.MeshStandardMaterial;
  nsGreen: THREE.MeshStandardMaterial;
  ewRed: THREE.MeshStandardMaterial;
  ewAmber: THREE.MeshStandardMaterial;
  ewGreen: THREE.MeshStandardMaterial;
}

interface JunctionArm {
  edge: SampledRoadEdge;
  isFrom: boolean;
  /** Unit vector pointing away from node along the road spline */
  ux: number;
  uz: number;
  /** Outward right-hand normal in XZ (-uz, ux) */
  outRx: number;
  outRz: number;
  /** Outward left-hand normal in XZ (uz, -ux) */
  outLx: number;
  outLz: number;
  az: number;
  baseHalfW: number;
  trimDist: number;
  trimPt: SampledSplinePoint;
}

interface JunctionLayout {
  node: RoadNodeDef;
  arms: JunctionArm[];
  maxTrimDist: number;
}

const ASPHALT_UV_SCALE = 0.00625; // * repeat(20, 20) => 1 tile per 8m
const SIDEWALK_UV_SCALE = 0.018;  // * repeat(10, 10) => ~1.39m per concrete paver
const CURB_UV_SCALE = 0.08;

const ROAD_RANK: Record<string, number> = {
  highway: 5,
  avenue: 4,
  commercial: 3,
  ramp: 3,
  residential: 2,
  street: 2,
  service: 1,
  roundabout: 4,
  dirt: 0,
};

export class RoadNetwork {
  public readonly root = new THREE.Group();
  public readonly signalController = new TrafficSignalController(PHONIX_ROAD_NODES);

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly signalGroups = new Map<string, SignalPhaseMatGroup>();
  private readonly nightGlowAnchors: NightGlowAnchor[] = [];
  private readonly nightSignMats: THREE.MeshStandardMaterial[] = [];
  private readonly junctionLayouts = new Map<string, JunctionLayout>();
  private readonly dirtMat: THREE.MeshStandardMaterial;

  constructor(
    scene: THREE.Scene,
    private readonly materialLib: MaterialLibrary,
    private readonly collision?: CollisionWorld,
  ) {
    this.root.name = 'PhonixRoadNetwork';
    scene.add(this.root);

    this.dirtMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7c5b3e,
        roughness: 0.96,
        metalness: 0.02,
      }),
    );

    this.computeJunctionLayouts();
    this.buildSplineRoads();
    this.buildTunnelsAndSubsurface();
    this.buildIntersectionsAndRoundabouts();
    this.buildSignalizedIntersections();
    this.buildPublicParkingLots();
    this.buildPedestrianOverpasses();
    this.buildSignageAndBillboards();
    this.buildDistantHorizonLandmarks();

    // Batch static road ribbons, intersections, bridges, gantries, and signage into frustum-cullable spatial chunks
    mergeStaticGroupMeshes(this.root, {
      spatialCellSize: 220,
      trackGeo: (g) => this.trackGeo(g),
    });
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.textures.push(t);
    return t;
  }

  public update(dt: number, dayFactor = 1.0, nightGlowOverride?: number): void {
    this.signalController.update(dt);
    this.syncSignalMaterials();
    this.syncDayNightLighting(dayFactor, nightGlowOverride);
  }

  public submitNightGlowAnchors(glowPool: NightGlowPool): void {
    for (let i = 0; i < this.nightGlowAnchors.length; i++) {
      const a = this.nightGlowAnchors[i];
      glowPool.submitAnchor(
        a.x,
        a.y,
        a.z,
        a.groundY,
        a.colorHex,
        a.size,
        a.poolSize,
      );
    }
  }

  private syncDayNightLighting(
    dayFactor: number,
    nightGlowOverride?: number,
  ): void {
    const nightWeight =
      nightGlowOverride ?? THREE.MathUtils.clamp(1 - dayFactor, 0, 1);
    const signIntensity = THREE.MathUtils.lerp(0.08, 0.88, nightWeight);
    for (let i = 0; i < this.nightSignMats.length; i++) {
      this.nightSignMats[i].emissiveIntensity = signIntensity;
    }
  }

  private syncSignalMaterials(): void {
    for (const [nodeId, mats] of this.signalGroups) {
      const st = this.signalController.getState(nodeId);
      if (!st) continue;

      mats.nsRed.emissiveIntensity = st.nsAspect === 'red' ? 2.1 : 0.12;
      mats.nsAmber.emissiveIntensity = st.nsAspect === 'yellow' ? 2.1 : 0.12;
      mats.nsGreen.emissiveIntensity = st.nsAspect === 'green' ? 2.1 : 0.12;

      mats.ewRed.emissiveIntensity = st.ewAspect === 'red' ? 2.1 : 0.12;
      mats.ewAmber.emissiveIntensity = st.ewAspect === 'yellow' ? 2.1 : 0.12;
      mats.ewGreen.emissiveIntensity = st.ewAspect === 'green' ? 2.1 : 0.12;
    }
  }

  private buildRibbonGeometry(
    points: SampledSplinePoint[],
    leftOffsetFn: (p: SampledSplinePoint) => number,
    rightOffsetFn: (p: SampledSplinePoint) => number,
    heightBottom: number,
    heightTop: number,
    uvScaleU = 0.00625,
    uvScaleV = 0.00625,
    includeSideWalls = false,
  ): THREE.BufferGeometry {
    const count = points.length;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    // Top surface vertices (2 per spline station)
    for (let i = 0; i < count; i++) {
      const p = points[i];
      const lOff = leftOffsetFn(p);
      const rOff = rightOffsetFn(p);

      positions.push(p.x + p.rx * lOff, p.y + heightTop, p.z + p.rz * lOff);
      positions.push(p.x + p.rx * rOff, p.y + heightTop, p.z + p.rz * rOff);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(lOff * uvScaleU, p.s * uvScaleV);
      uvs.push(rOff * uvScaleU, p.s * uvScaleV);
    }

    for (let i = 0; i < count - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    if (includeSideWalls && Math.abs(heightTop - heightBottom) > 0.005) {
      const topY = Math.max(heightTop, heightBottom);
      const botY = Math.min(heightTop, heightBottom);
      for (const side of ['left', 'right'] as const) {
        const startVert = positions.length / 3;
        for (let i = 0; i < count; i++) {
          const p = points[i];
          const off = side === 'left' ? leftOffsetFn(p) : rightOffsetFn(p);
          const nx = side === 'left' ? -p.rx : p.rx;
          const nz = side === 'left' ? -p.rz : p.rz;

          positions.push(p.x + p.rx * off, p.y + topY, p.z + p.rz * off);
          positions.push(p.x + p.rx * off, p.y + botY, p.z + p.rz * off);
          normals.push(nx, 0, nz, nx, 0, nz);
          uvs.push(p.s * 0.05, 1, p.s * 0.05, 0);
        }

        for (let i = 0; i < count - 1; i++) {
          const a = startVert + i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          if (side === 'left') {
            indices.push(a, c, b, b, c, d);
          } else {
            indices.push(a, b, c, b, d, c);
          }
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return this.trackGeo(geo);
  }

  private sampleSplineAtS(
    edge: SampledRoadEdge,
    targetS: number,
  ): SampledSplinePoint {
    const pts = edge.points;
    if (pts.length === 0) {
      return {
        x: 0,
        y: 0,
        z: 0,
        tx: 0,
        ty: 0,
        tz: 1,
        rx: -1,
        rz: 0,
        s: 0,
        width: edge.baseWidth,
        yaw: 0,
        pitch: 0,
      };
    }
    if (pts.length === 1 || targetS <= pts[0].s) return { ...pts[0] };
    const last = pts[pts.length - 1];
    if (targetS >= last.s) return { ...last };

    let lo = 0;
    let hi = pts.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].s <= targetS) lo = mid;
      else hi = mid;
    }

    const a = pts[lo];
    const b = pts[hi];
    const span = Math.max(1e-5, b.s - a.s);
    const t = THREE.MathUtils.clamp((targetS - a.s) / span, 0, 1);

    const tx = THREE.MathUtils.lerp(a.tx, b.tx, t);
    const ty = THREE.MathUtils.lerp(a.ty, b.ty, t);
    const tz = THREE.MathUtils.lerp(a.tz, b.tz, t);
    const horizLen = Math.hypot(tx, tz) || 1;
    const hx = tx / horizLen;
    const hz = tz / horizLen;

    return {
      x: THREE.MathUtils.lerp(a.x, b.x, t),
      y: THREE.MathUtils.lerp(a.y, b.y, t),
      z: THREE.MathUtils.lerp(a.z, b.z, t),
      tx,
      ty,
      tz,
      rx: -hz,
      rz: hx,
      s: targetS,
      width: THREE.MathUtils.lerp(a.width, b.width, t),
      yaw: Math.atan2(hx, hz),
      pitch: Math.atan2(ty, horizLen),
    };
  }

  private trimPointsAtEnds(
    edge: SampledRoadEdge,
    trimStart: number,
    trimEnd: number,
  ): SampledSplinePoint[] {
    const pts = edge.points;
    if (pts.length < 2 || edge.totalLength <= trimStart + trimEnd + 1.5) {
      return [];
    }
    const minS = Math.max(0, trimStart);
    const maxS = Math.min(edge.totalLength, edge.totalLength - trimEnd);
    if (maxS <= minS + 1.0) return [];

    const result: SampledSplinePoint[] = [this.sampleSplineAtS(edge, minS)];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.s > minS + 0.25 && p.s < maxS - 0.25) {
        result.push(p);
      }
    }
    result.push(this.sampleSplineAtS(edge, maxS));
    return result;
  }

  private wrapAnglePos(a: number): number {
    let res = a % (Math.PI * 2);
    if (res <= 0) res += Math.PI * 2;
    return res;
  }

  private computeJunctionLayouts(): void {
    this.junctionLayouts.clear();

    for (const node of PHONIX_ROAD_GRAPH.getNodes()) {
      const incidentIds = PHONIX_ROAD_GRAPH.getIncidentEdgeIds(node.id);
      const arms: JunctionArm[] = [];

      for (const eid of incidentIds) {
        const edge = PHONIX_ROAD_GRAPH.getEdge(eid);
        if (!edge || edge.def.logicalOnly || edge.points.length < 2) continue;
        if (edge.def.fromNodeId === edge.def.toNodeId) continue;

        const isFrom = edge.def.fromNodeId === node.id;
        const pBase = isFrom ? edge.points[0] : edge.points[edge.points.length - 1];
        const probeDist = Math.min(edge.totalLength * 0.35, 9.0);
        const pOut = this.sampleSplineAtS(
          edge,
          isFrom ? probeDist : edge.totalLength - probeDist,
        );

        const dx = pOut.x - pBase.x;
        const dz = pOut.z - pBase.z;
        const dLen = Math.hypot(dx, dz) || 1;
        const ux = dx / dLen;
        const uz = dz / dLen;

        const az = Math.atan2(pOut.z - node.z, pOut.x - node.x);
        const baseHalfW = pBase.width * 0.5;

        arms.push({
          edge,
          isFrom,
          ux,
          uz,
          outRx: -uz,
          outRz: ux,
          outLx: uz,
          outLz: -ux,
          az,
          baseHalfW,
          trimDist: 0,
          trimPt: pBase,
        });
      }

      if (arms.length === 0) continue;
      arms.sort((a, b) => a.az - b.az);

      if (node.downtownCore || node.kind === 'waypoint') {
        for (const arm of arms) {
          arm.trimDist = 0;
        }
      } else if (node.kind === 'bridge_end' || node.kind === 'tunnel_portal') {
        for (const arm of arms) {
          arm.trimDist = 0.25;
        }
      } else if (node.kind === 'roundabout' && node.roundabout) {
        for (const arm of arms) {
          arm.trimDist = Math.min(arm.edge.totalLength * 0.26, 5.4);
        }
      } else if (node.kind === 'cul_de_sac' || arms.length === 1) {
        const cdsR = node.culDeSacRadius ?? 10.0;
        for (const arm of arms) {
          const chord = Math.sqrt(Math.max(0, cdsR * cdsR - arm.baseHalfW * arm.baseHalfW));
          const flareNeck = Math.max(cdsR + 2.4, chord + 4.2);
          arm.trimDist = Math.min(arm.edge.totalLength * 0.42, flareNeck);
        }
      } else if (arms.length === 2) {
        const delta = this.wrapAnglePos(arms[1].az - arms[0].az);
        const straightLike = delta > Math.PI * 0.72 && Math.PI * 2 - delta > Math.PI * 0.72;
        if (straightLike) {
          const maxHW = Math.max(arms[0].baseHalfW, arms[1].baseHalfW);
          for (const arm of arms) {
            arm.trimDist = Math.min(arm.edge.totalLength * 0.28, maxHW * 0.65 + 3.2);
          }
        } else {
          // Sharp 2-road elbow: trim enough for an inner corner fillet
          const maxHW = Math.max(arms[0].baseHalfW, arms[1].baseHalfW);
          for (const arm of arms) {
            arm.trimDist = Math.min(arm.edge.totalLength * 0.32, maxHW + 4.8);
          }
        }
      } else {
        // Multi-leg junction (>= 3 arms): compute exact corner fillet tangent setback per sector
        for (let k = 0; k < arms.length; k++) {
          const armA = arms[k];
          const armB = arms[(k + 1) % arms.length];
          const delta = this.wrapAnglePos(armB.az - armA.az);
          if (delta < Math.PI * 0.86) {
            const oxA = node.x + armA.outRx * armA.baseHalfW;
            const ozA = node.z + armA.outRz * armA.baseHalfW;
            const oxB = node.x + armB.outLx * armB.baseHalfW;
            const ozB = node.z + armB.outLz * armB.baseHalfW;

            const cross = armA.ux * armB.uz - armA.uz * armB.ux;
            let tASharp = armB.baseHalfW + 1.0;
            let tBSharp = armA.baseHalfW + 1.0;
            if (Math.abs(cross) > 0.25) {
              const dx = oxB - oxA;
              const dz = ozB - ozA;
              tASharp = (dx * armB.uz - dz * armB.ux) / cross;
              tBSharp = (dx * armA.uz - dz * armA.ux) / cross;
            }

            const rFillet = THREE.MathUtils.clamp(
              Math.min(armA.baseHalfW, armB.baseHalfW) * 0.56 + 1.4,
              3.2,
              6.0,
            );
            const dTan = THREE.MathUtils.clamp(
              rFillet * Math.tan((Math.PI - delta) * 0.5),
              1.4,
              8.0,
            );
            const reqA = Math.max(armB.baseHalfW + 2.0, tASharp + dTan);
            const reqB = Math.max(armA.baseHalfW + 2.0, tBSharp + dTan);
            armA.trimDist = Math.max(armA.trimDist, reqA);
            armB.trimDist = Math.max(armB.trimDist, reqB);
          }
        }
        for (const arm of arms) {
          const minTrim = arm.baseHalfW + 2.4;
          arm.trimDist = THREE.MathUtils.clamp(
            Math.max(arm.trimDist, minTrim),
            3.5,
            arm.edge.totalLength * 0.34,
          );
        }
      }

      let maxTrimDist = 0;
      for (const arm of arms) {
        const sTarget = arm.isFrom
          ? arm.trimDist
          : arm.edge.totalLength - arm.trimDist;
        arm.trimPt = this.sampleSplineAtS(arm.edge, sTarget);
        if (arm.trimDist > maxTrimDist) maxTrimDist = arm.trimDist;
      }

      this.junctionLayouts.set(node.id, { node, arms, maxTrimDist });
    }
  }

  private getEdgeEndTrim(nodeId: string, edgeId: string): number {
    const layout = this.junctionLayouts.get(nodeId);
    if (!layout) return 0;
    const arm = layout.arms.find((a) => a.edge.def.id === edgeId);
    return arm ? arm.trimDist : 0;
  }

  private getNodeApronRadius(nodeId: string): number {
    const node = PHONIX_ROAD_GRAPH.getNode(nodeId);
    if (!node) return 0;
    if (node.kind === 'roundabout' && node.roundabout) {
      return node.roundabout.outerRadius + 4.5;
    }
    const layout = this.junctionLayouts.get(nodeId);
    if (layout && layout.maxTrimDist > 0) {
      return layout.maxTrimDist;
    }
    return 0;
  }

  private buildSplineRoads(): void {
    const dirtMat = this.dirtMat;

    const amberLineItems: TransformItem[] = [];
    const whiteDashItems: TransformItem[] = [];
    const edgeLineItems: TransformItem[] = [];
    const postItems: { x: number; y: number; z: number; yaw: number }[] = [];
    const poleItems: { x: number; y: number; z: number; yaw: number; side: number }[] = [];
    const guardrailItems: TransformItem[] = [];
    const manholeItems: { x: number; y: number; z: number }[] = [];
    const grateItems: { x: number; y: number; z: number; yaw: number }[] = [];
    const patchItems: { x: number; y: number; z: number; yaw: number; sx: number; sz: number }[] = [];
    const catEyeAmberItems: { x: number; y: number; z: number; yaw: number }[] = [];
    const catEyeWhiteItems: { x: number; y: number; z: number; yaw: number }[] = [];
    const turnArrowItems: { x: number; y: number; z: number; yaw: number }[] = [];
    const parkingTickItems: TransformItem[] = [];
    const medianTreeItems: { x: number; y: number; z: number; scale: number }[] = [];

    type RoadSignKind =
      | 'speed35'
      | 'speed55'
      | 'speed80'
      | 'speed100'
      | 'oneWay'
      | 'deadEnd'
      | 'roundabout';
    const signItems: { x: number; y: number; z: number; yaw: number; kind: RoadSignKind }[] = [];

    for (const edge of PHONIX_ROAD_GRAPH.getEdges()) {
      if (edge.def.logicalOnly) continue;
      const pts = edge.points;
      if (pts.length < 2) continue;

      const trimStart = this.getEdgeEndTrim(edge.def.fromNodeId, edge.def.id);
      const trimEnd = this.getEdgeEndTrim(edge.def.toNodeId, edge.def.id);
      const trimmedPts = this.trimPointsAtEnds(edge, trimStart, trimEnd);
      const bodyPts = trimmedPts.length >= 2 ? trimmedPts : pts;

      // 1. Continuous Carriageway Asphalt or Dirt Ribbon (trimmed precisely to junction hulls)
      const roadMat = edge.surface === 'dirt' ? dirtMat : this.materialLib.asphalt;
      const roadGeo = this.buildRibbonGeometry(
        bodyPts,
        (p) => -p.width * 0.5,
        (p) => p.width * 0.5,
        -0.06,
        0.02,
        ASPHALT_UV_SCALE,
        ASPHALT_UV_SCALE,
        false,
      );
      const roadMesh = new THREE.Mesh(roadGeo, roadMat);
      roadMesh.receiveShadow = true;
      this.root.add(roadMesh);

      // Distinct weathered asphalt shoulder strips & beveled gravel/earth outer berms
      if (edge.surface === 'asphalt' && bodyPts.length >= 2) {
        const shW = Math.max(0.28, edge.shoulderWidth);
        for (const side of [-1, 1]) {
          const shGeo = this.buildRibbonGeometry(
            bodyPts,
            (p) => (side === 1 ? p.width * 0.5 - shW : -p.width * 0.5),
            (p) => (side === 1 ? p.width * 0.5 : -(p.width * 0.5 - shW)),
            0.0,
            0.023,
            ASPHALT_UV_SCALE,
            ASPHALT_UV_SCALE,
            false,
          );
          const shMesh = new THREE.Mesh(shGeo, this.materialLib.asphaltShoulder);
          shMesh.receiveShadow = true;
          this.root.add(shMesh);

          // On uncurbed ground highways/rural roads, taper shoulder into terrain cleanly
          if (
            edge.sidewalkWidth <= 0 &&
            (!edge.def.structure || edge.def.structure === 'ground')
          ) {
            const count = bodyPts.length;
            const pos: number[] = [];
            const norm: number[] = [];
            const uv: number[] = [];
            const idx: number[] = [];
            const bermW = edge.def.roadType === 'highway' ? 1.1 : 0.8;
            for (let k = 0; k < count; k++) {
              const p = bodyPts[k];
              const innerOff = side * p.width * 0.5;
              const outerOff = side * (p.width * 0.5 + bermW);
              if (side === 1) {
                pos.push(p.x + p.rx * innerOff, p.y + 0.02, p.z + p.rz * innerOff);
                pos.push(p.x + p.rx * outerOff, p.y - 0.14, p.z + p.rz * outerOff);
              } else {
                pos.push(p.x + p.rx * outerOff, p.y - 0.14, p.z + p.rz * outerOff);
                pos.push(p.x + p.rx * innerOff, p.y + 0.02, p.z + p.rz * innerOff);
              }
              norm.push(0, 1, 0, 0, 1, 0);
              uv.push(0, p.s * ASPHALT_UV_SCALE, bermW * ASPHALT_UV_SCALE, p.s * ASPHALT_UV_SCALE);
            }
            for (let k = 0; k < count - 1; k++) {
              const a = k * 2;
              const b = a + 1;
              const c = a + 2;
              const d = a + 3;
              idx.push(a, b, c, b, d, c);
            }
            const bermGeo = new THREE.BufferGeometry();
            bermGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            bermGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
            bermGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
            bermGeo.setIndex(idx);
            bermGeo.computeVertexNormals();
            const bermMesh = new THREE.Mesh(
              this.trackGeo(bermGeo),
              this.materialLib.asphaltShoulder,
            );
            bermMesh.receiveShadow = true;
            this.root.add(bermMesh);
          }
        }
      }

      // Stage 2: Structural Overpass / Bridge Girders, Barriers, Piers & Collision Decks
      if (edge.def.structure === 'overpass' || edge.def.structure === 'bridge') {
        const isBridge = edge.def.structure === 'bridge';
        const girderExtra = isBridge && edge.sidewalkWidth > 0 ? edge.sidewalkWidth + 0.45 : 0.5;
        const girderGeo = this.buildRibbonGeometry(
          pts,
          (p) => -(p.width * 0.5 + girderExtra),
          (p) => p.width * 0.5 + girderExtra,
          -1.05,
          -0.02,
          0.16,
          0.16,
          true,
        );
        const girderMesh = new THREE.Mesh(
          girderGeo,
          isBridge ? this.materialLib.concreteMid : this.materialLib.concreteDark,
        );
        girderMesh.castShadow = true;
        girderMesh.receiveShadow = true;
        this.root.add(girderMesh);

        // Concrete Jersey Side Parapets / Bridge Railings
        for (const side of [-1, 1]) {
          const wallGeo = this.buildRibbonGeometry(
            pts,
            (p) =>
              side === 1
                ? p.width * 0.5 + girderExtra - 0.38
                : -(p.width * 0.5 + girderExtra),
            (p) =>
              side === 1
                ? p.width * 0.5 + girderExtra
                : -(p.width * 0.5 + girderExtra - 0.38),
            -0.02,
            isBridge ? 1.05 : 0.88,
            0.25,
            0.25,
            true,
          );
          const wallMesh = new THREE.Mesh(wallGeo, this.materialLib.concreteLight);
          wallMesh.castShadow = false;
          this.root.add(wallMesh);
        }

        // Stepped walkable/driveable deck colliders + concrete support piers
        let nextPierS = 18;
        const pierGeo = this.trackGeo(new THREE.CylinderGeometry(0.78, 0.92, 1.0, 10));
        const capGeo = this.trackGeo(new THREE.BoxGeometry(10.5, 0.95, 1.8));
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          const mz = (a.z + b.z) * 0.5;
          const segLen = Math.hypot(b.x - a.x, b.z - a.z);
          if (this.collision && segLen > 0.2) {
            const cos = Math.abs(Math.cos(a.yaw));
            const sin = Math.abs(Math.sin(a.yaw));
            const fullW = (a.width + b.width) * 0.5 + girderExtra * 2;
            const boxW = fullW * cos + (segLen + 1.2) * sin;
            const boxD = fullW * sin + (segLen + 1.2) * cos;
            this.collision.addCenteredBox(
              `struct-deck-${edge.def.id}-${i}`,
              mx,
              my - 1.05,
              mz,
              boxW,
              1.07,
              boxD,
              { blockCamera: false, tag: edge.def.structure },
            );
          }

          // Place concrete support piers every ~24m above lower terrain/roadway
          if (b.s >= nextPierS && my > 1.7) {
            nextPierS += 24;
            // Leave central Airport Spine Blvd crossing clear at (0, 336)
            if (!isBridge && Math.abs(mx) < 18 && Math.abs(mz - 336) < 22) {
              continue;
            }
            const groundBelow = isBridge
              ? -2.6
              : Math.min(0, getTerrainHeight(mx, mz)) - 0.8;
            const pierH = Math.max(1.2, my - 0.95 - groundBelow);
            const pierOffsets = isBridge ? [-5.5, 5.5] : [-4.2, 4.2];
            for (const po of pierOffsets) {
              const px = mx + a.rx * po;
              const pz = mz + a.rz * po;
              const colMesh = new THREE.Mesh(pierGeo, this.materialLib.concreteMid);
              colMesh.position.set(px, groundBelow + pierH * 0.5, pz);
              colMesh.scale.set(1, pierH, 1);
              colMesh.castShadow = false;
              colMesh.receiveShadow = true;
              this.root.add(colMesh);
              if (this.collision && !isBridge && pierH > 2.2) {
                this.collision.addCenteredBox(
                  `pier-${edge.def.id}-${i}-${po}`,
                  px,
                  groundBelow,
                  pz,
                  1.7,
                  pierH,
                  1.7,
                  { blockCamera: false, tag: 'overpass-pier' },
                );
              }
            }
            const capMesh = new THREE.Mesh(capGeo, this.materialLib.concreteLight);
            capMesh.position.set(mx, my - 1.35, mz);
            capMesh.rotation.y = a.yaw;
            capMesh.castShadow = false;
            this.root.add(capMesh);
          }
        }
      } else if (edge.def.structure === 'tunnel' && this.collision) {
        // Stepped tunnel floor/ramp collision strips so vehicles & player traverse cleanly
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          const mz = (a.z + b.z) * 0.5;
          const segLen = Math.hypot(b.x - a.x, b.z - a.z);
          if (segLen < 0.2) continue;
          const cos = Math.abs(Math.cos(a.yaw));
          const sin = Math.abs(Math.sin(a.yaw));
          const fullW = (a.width + b.width) * 0.5 + 1.5;
          this.collision.addCenteredBox(
            `tun-floor-${edge.def.id}-${i}`,
            mx,
            my - 0.65,
            mz,
            fullW * cos + (segLen + 1.0) * sin,
            0.67,
            fullW * sin + (segLen + 1.0) * cos,
            { blockCamera: false, tag: 'tunnel-floor' },
          );
        }
      }

      // 2. Sidewalks (2.0m) + Granite Curbs + Raised Median
      if (edge.sidewalkWidth > 0 && trimmedPts.length >= 2) {
        const swW = edge.sidewalkWidth;
        const curbW = INFRASTRUCTURE_SCALE.curbWidth;
        const swH = INFRASTRUCTURE_SCALE.sidewalkHeight;
        const curbH = INFRASTRUCTURE_SCALE.curbHeight;

        for (const side of [-1, 1]) {
          // Curb strip
          const curbGeo = this.buildRibbonGeometry(
            trimmedPts,
            (p) =>
              side === 1
                ? p.width * 0.5
                : -(p.width * 0.5 + curbW),
            (p) =>
              side === 1
                ? p.width * 0.5 + curbW
                : -p.width * 0.5,
            0,
            curbH,
            CURB_UV_SCALE,
            CURB_UV_SCALE,
            true,
          );
          const curbMesh = new THREE.Mesh(curbGeo, this.materialLib.curb);
          curbMesh.receiveShadow = true;
          this.root.add(curbMesh);

          // 2.0m Sidewalk deck
          const walkGeo = this.buildRibbonGeometry(
            trimmedPts,
            (p) =>
              side === 1
                ? p.width * 0.5 + curbW
                : -(p.width * 0.5 + curbW + swW),
            (p) =>
              side === 1
                ? p.width * 0.5 + curbW + swW
                : -(p.width * 0.5 + curbW),
            0,
            swH,
            SIDEWALK_UV_SCALE,
            SIDEWALK_UV_SCALE,
            true,
          );
          const walkMesh = new THREE.Mesh(walkGeo, this.materialLib.sidewalk);
          walkMesh.receiveShadow = true;
          this.root.add(walkMesh);
        }
      }

      if (
        edge.medianWidth >= 0.65 &&
        !edge.def.oneWay &&
        trimmedPts.length >= 2
      ) {
        const mHalf = Math.min(0.42, edge.medianWidth * 0.38);
        const mHeight = edge.def.roadType === 'highway' ? 0.52 : 0.16;
        const medGeo = this.buildRibbonGeometry(
          trimmedPts,
          () => -mHalf,
          () => mHalf,
          0,
          mHeight,
          CURB_UV_SCALE,
          CURB_UV_SCALE,
          true,
        );
        const medMesh = new THREE.Mesh(
          medGeo,
          edge.def.roadType === 'highway'
            ? this.materialLib.concreteMid
            : this.materialLib.curb,
        );
        medMesh.receiveShadow = true;
        medMesh.castShadow = false;
        this.root.add(medMesh);
      }

      if (edge.surface === 'dirt') continue;

      // 3. Lane Markings, Edge Shoulder Lines, Guardrails, Streetlights & Signs
      // Stop lane dividers and centerlines cleanly before crosswalks & stop bars
      const fromNode = PHONIX_ROAD_GRAPH.getNode(edge.def.fromNodeId);
      const toNode = PHONIX_ROAD_GRAPH.getNode(edge.def.toNodeId);
      const cwClear = INFRASTRUCTURE_SCALE.crosswalkDepth + 2.4;
      const markTrimStart =
        trimStart +
        (fromNode && !fromNode.downtownCore && (fromNode.hasCrosswalks || fromNode.kind === 'signalized')
          ? cwClear
          : trimStart > 1.5
            ? 1.2
            : 0);
      const markTrimEnd =
        trimEnd +
        (toNode && !toNode.downtownCore && (toNode.hasCrosswalks || toNode.kind === 'signalized')
          ? cwClear
          : trimEnd > 1.5
            ? 1.2
            : 0);
      const markClipped = this.trimPointsAtEnds(edge, markTrimStart, markTrimEnd);
      const markPts =
        markClipped.length >= 2 ? markClipped : trimmedPts.length >= 2 ? trimmedPts : pts;
      const hasHardMedian = edge.medianWidth >= 0.65 && !edge.def.oneWay;
      const medianHalf = edge.def.oneWay ? 0 : edge.medianWidth * 0.5;
      let nextDashS = markPts[0].s + 3.0;
      let nextPoleS = 18.0;
      let nextPostS = 12.0;

      for (let i = 0; i < markPts.length - 1; i++) {
        const a = markPts[i];
        const b = markPts[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        if (segLen < 0.2) continue;

        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        const mz = (a.z + b.z) * 0.5;
        const mRx = (a.rx + b.rx) * 0.5;
        const mRz = (a.rz + b.rz) * 0.5;
        const mW = (a.width + b.width) * 0.5;
        const segYaw = Math.atan2(b.x - a.x, b.z - a.z);
        const segPitch = Math.atan2(b.y - a.y, segLen);

        // White outer shoulder lines sit precisely on the inner edge of the paved shoulder
        const shoulderOff = Math.max(
          2.5,
          mW * 0.5 - Math.max(0.28, edge.shoulderWidth),
        );
        for (const side of [-1, 1]) {
          edgeLineItems.push({
            x: mx + mRx * shoulderOff * side,
            y: my + 0.032,
            z: mz + mRz * shoulderOff * side,
            yaw: segYaw,
            pitch: segPitch,
            len: segLen + 0.08,
          });
        }

        // Solid amber centerline (or double amber flanking median)
        if (!edge.def.oneWay) {
          if (hasHardMedian) {
            const innerOff = medianHalf + 0.14;
            for (const side of [-1, 1]) {
              amberLineItems.push({
                x: mx + mRx * innerOff * side,
                y: my + 0.034,
                z: mz + mRz * innerOff * side,
                yaw: segYaw,
                pitch: segPitch,
                len: segLen + 0.12,
              });
            }
          } else {
            for (const lineOff of [-0.15, 0.15]) {
              amberLineItems.push({
                x: mx + mRx * lineOff,
                y: my + 0.034,
                z: mz + mRz * lineOff,
                yaw: segYaw,
                pitch: segPitch,
                len: segLen + 0.12,
              });
            }
          }
        }

        // Dashed white lane dividers every 8m along each 3.5m lane boundary
        while (nextDashS <= b.s - 1.5) {
          if (nextDashS >= a.s) {
            const frac = THREE.MathUtils.clamp((nextDashS - a.s) / Math.max(0.01, b.s - a.s), 0, 1);
            const dx = THREE.MathUtils.lerp(a.x, b.x, frac);
            const dy = THREE.MathUtils.lerp(a.y, b.y, frac);
            const dz = THREE.MathUtils.lerp(a.z, b.z, frac);
            const drx = THREE.MathUtils.lerp(a.rx, b.rx, frac);
            const drz = THREE.MathUtils.lerp(a.rz, b.rz, frac);

            for (let lane = 1; lane < edge.lanesPerDir; lane++) {
              const lOff = medianHalf + lane * edge.laneWidth;
              if (edge.def.oneWay) {
                const oneWayOff = (lane - edge.lanesPerDir * 0.5) * edge.laneWidth;
                whiteDashItems.push({
                  x: dx + drx * oneWayOff,
                  y: dy + 0.035,
                  z: dz + drz * oneWayOff,
                  yaw: segYaw,
                  pitch: segPitch,
                  len: 2.8,
                });
              } else {
                for (const dir of [-1, 1]) {
                  whiteDashItems.push({
                    x: dx + drx * lOff * dir,
                    y: dy + 0.035,
                    z: dz + drz * lOff * dir,
                    yaw: segYaw,
                    pitch: segPitch,
                    len: 2.8,
                  });
                }
              }
            }
          }
          nextDashS += 8.5;
        }

        // Highway Guardrails & Delineator Posts outside Central core
        if (edge.def.roadType === 'highway' && Math.hypot(mx, mz) > 228) {
          const railOff = mW * 0.5 + 0.25;
          for (const side of [-1, 1]) {
            guardrailItems.push({
              x: mx + mRx * railOff * side,
              y: my + 0.56,
              z: mz + mRz * railOff * side,
              yaw: segYaw,
              pitch: segPitch,
              len: segLen + 0.1,
            });
          }
          if (b.s >= nextPostS) {
            nextPostS += 24;
            const postOff = mW * 0.5 + 0.35;
            for (const side of [-1, 1]) {
              postItems.push({
                x: mx + mRx * postOff * side,
                y: my,
                z: mz + mRz * postOff * side,
                yaw: segYaw,
              });
            }
          }
        }

      // Streetlights every 38m along avenues, commercial, residential & highways outside Downtown
        if (
          (edge.def.roadType === 'avenue' ||
            edge.def.roadType === 'highway' ||
            edge.def.roadType === 'commercial' ||
            edge.def.roadType === 'residential') &&
          Math.hypot(mx, mz) > 95 &&
          b.s >= nextPoleS
        ) {
          nextPoleS +=
            edge.def.roadType === 'residential'
              ? INFRASTRUCTURE_SCALE.streetlightSpacing * 1.25
              : INFRASTRUCTURE_SCALE.streetlightSpacing;
          const side = Math.floor(b.s / 35) % 2 === 0 ? 1 : -1;
          const poleOff =
            mW * 0.5 +
            (edge.sidewalkWidth > 0 ? INFRASTRUCTURE_SCALE.curbWidth + 0.45 : 0.75);
          poleItems.push({
            x: mx + mRx * poleOff * side,
            y: my + (edge.sidewalkWidth > 0 ? INFRASTRUCTURE_SCALE.sidewalkHeight : 0),
            z: mz + mRz * poleOff * side,
            yaw: segYaw,
            side,
          });
        }
      }

      // Surface details: Manholes, stormwater curb grates, asphalt patches, cat-eye studs, parking bays, median trees & turn arrows
      if (trimmedPts.length >= 2) {
        const isGroundSurface =
          !edge.def.structure || edge.def.structure === 'ground';
        const isUrbanStreet =
          edge.def.roadType === 'street' ||
          edge.def.roadType === 'residential' ||
          edge.def.roadType === 'commercial' ||
          edge.def.roadType === 'avenue' ||
          edge.def.roadType === 'service';

        // Cast-iron manhole covers (~every 48m) & stormwater curb drain grates (~every 44m + near junction ends)
        if (isGroundSurface && isUrbanStreet && Math.hypot(trimmedPts[0].x, trimmedPts[0].z) > 78) {
          let nextMhS = trimmedPts[0].s + 18;
          let nextGrateS = trimmedPts[0].s + 4;
          let nextPatchS = trimmedPts[0].s + 26;
          for (let i = 0; i < trimmedPts.length; i++) {
            const p = trimmedPts[i];
            if (p.s >= nextMhS) {
              nextMhS += 48;
              const laneOff = edge.def.oneWay ? 0.6 : Math.min(2.6, p.width * 0.22);
              manholeItems.push({
                x: p.x + p.rx * laneOff,
                y: p.y + 0.026,
                z: p.z + p.rz * laneOff,
              });
            }
            if (edge.sidewalkWidth > 0 && p.s >= nextGrateS) {
              nextGrateS += 44;
              const side = Math.floor(p.s / 44) % 2 === 0 ? 1 : -1;
              const gutterOff = Math.max(2.0, p.width * 0.5 - 0.34);
              grateItems.push({
                x: p.x + p.rx * gutterOff * side,
                y: p.y + 0.025,
                z: p.z + p.rz * gutterOff * side,
                yaw: p.yaw,
              });
            }
            if (
              (edge.def.roadType === 'service' ||
                edge.def.roadType === 'residential' ||
                edge.def.roadType === 'avenue') &&
              p.s >= nextPatchS &&
              Math.floor(p.s) % 3 === 0
            ) {
              nextPatchS += 68;
              patchItems.push({
                x: p.x - p.rx * (p.width * 0.16),
                y: p.y + 0.024,
                z: p.z - p.rz * (p.width * 0.16),
                yaw: p.yaw + 0.04,
                sx: 1.5 + (i % 2) * 0.4,
                sz: 2.6 + (i % 3) * 0.6,
              });
            }
          }
        }

        // Reflective cat-eye road studs (dense in tunnels, spaced along highways)
        if (edge.def.structure === 'tunnel' || edge.def.roadType === 'highway') {
          const stepStud = edge.def.structure === 'tunnel' ? 9.0 : 20.0;
          let nextStudS = 8.0;
          for (let i = 0; i < trimmedPts.length; i++) {
            const p = trimmedPts[i];
            if (p.s >= nextStudS) {
              nextStudS += stepStud;
              if (!edge.def.oneWay) {
                catEyeAmberItems.push({
                  x: p.x,
                  y: p.y + 0.038,
                  z: p.z,
                  yaw: p.yaw,
                });
              }
              if (edge.lanesPerDir >= 2) {
                const divOff = medianHalf + edge.laneWidth;
                for (const dir of [-1, 1]) {
                  catEyeWhiteItems.push({
                    x: p.x + p.rx * divOff * dir,
                    y: p.y + 0.038,
                    z: p.z + p.rz * divOff * dir,
                    yaw: p.yaw,
                  });
                }
              }
            }
          }
        }

        // Parallel curb parking stall bay markings on marked commercial/residential avenues
        if (edge.def.hasParkingBays && trimmedPts.length >= 3) {
          let nextBayS = 8.0;
          for (let i = 0; i < trimmedPts.length; i++) {
            const p = trimmedPts[i];
            if (p.s >= nextBayS) {
              nextBayS += 6.2;
              const edgeOff = p.width * 0.5 - 0.95;
              for (const side of [-1, 1]) {
                parkingTickItems.push({
                  x: p.x + p.rx * edgeOff * side,
                  y: p.y + 0.034,
                  z: p.z + p.rz * edgeOff * side,
                  yaw: p.yaw + Math.PI / 2,
                  pitch: 0,
                  len: 1.85,
                });
              }
            }
          }
        }

        // Landscaped street trees in wide medians on outer boulevards (keep clear of intersections)
        if (edge.def.hasTreeMedian && !edge.def.oneWay && trimmedPts.length >= 4) {
          const fromNode = PHONIX_ROAD_GRAPH.getNode(edge.def.fromNodeId);
          const toNode = PHONIX_ROAD_GRAPH.getNode(edge.def.toNodeId);
          let nextTreeS = 22;
          for (let i = 0; i < trimmedPts.length; i++) {
            const p = trimmedPts[i];
            if (p.s >= nextTreeS) {
              nextTreeS += 24;
              if (
                fromNode &&
                Math.hypot(p.x - fromNode.x, p.z - fromNode.z) < 20
              ) {
                continue;
              }
              if (toNode && Math.hypot(p.x - toNode.x, p.z - toNode.z) < 20) {
                continue;
              }
              medianTreeItems.push({
                x: p.x,
                y: p.y + 0.16,
                z: p.z,
                scale: 0.85 + (i % 3) * 0.14,
              });
            }
          }
        }

        // Painted white forward lane arrows approaching signalized or roundabout junctions
        if (trimmedPts.length >= 4 && isGroundSurface) {
          const toNode = PHONIX_ROAD_GRAPH.getNode(edge.def.toNodeId);
          const fromNode = PHONIX_ROAD_GRAPH.getNode(edge.def.fromNodeId);
          if (toNode && (toNode.kind === 'signalized' || toNode.kind === 'roundabout')) {
            const p = trimmedPts[trimmedPts.length - 2];
            const arrowOff = edge.def.oneWay
              ? 0
              : -(medianHalf + edge.laneWidth * 0.5);
            turnArrowItems.push({
              x: p.x + p.rx * arrowOff,
              y: p.y + 0.036,
              z: p.z + p.rz * arrowOff,
              yaw: p.yaw,
            });
          }
          if (
            !edge.def.oneWay &&
            fromNode &&
            (fromNode.kind === 'signalized' || fromNode.kind === 'roundabout')
          ) {
            const p = trimmedPts[1];
            const arrowOff = medianHalf + edge.laneWidth * 0.5;
            turnArrowItems.push({
              x: p.x + p.rx * arrowOff,
              y: p.y + 0.036,
              z: p.z + p.rz * arrowOff,
              yaw: p.yaw + Math.PI,
            });
          }
        }
      }

      // Varied Speed Limit, One-Way, Dead-End & Roundabout signs near edge starts
      if (edge.totalLength > 42 && trimmedPts.length >= 2) {
        const sp = trimmedPts[Math.min(2, trimmedPts.length - 1)];
        const signOff = sp.width * 0.5 + (edge.sidewalkWidth > 0 ? 0.85 : 1.0);
        const toNode = PHONIX_ROAD_GRAPH.getNode(edge.def.toNodeId);

        let signKind: RoadSignKind;
        if (edge.def.oneWay) {
          signKind = 'oneWay';
        } else if (toNode?.kind === 'cul_de_sac') {
          signKind = 'deadEnd';
        } else if (toNode?.kind === 'roundabout') {
          signKind = 'roundabout';
        } else if (edge.def.roadType === 'highway') {
          signKind = 'speed100';
        } else if (edge.def.roadType === 'ramp' || edge.speedLimitMs >= 20) {
          signKind = 'speed80';
        } else if (
          edge.def.roadType === 'avenue' ||
          edge.def.roadType === 'commercial' ||
          edge.speedLimitMs >= 13.5
        ) {
          signKind = 'speed55';
        } else {
          signKind = 'speed35';
        }

        signItems.push({
          x: sp.x + sp.rx * signOff,
          y: sp.y + (edge.sidewalkWidth > 0 ? INFRASTRUCTURE_SCALE.sidewalkHeight : 0),
          z: sp.z + sp.rz * signOff,
          yaw: sp.yaw,
          kind: signKind,
        });
      }
    }

    this.createInstancedStrips(amberLineItems, 0.14, 0.025, this.materialLib.roadMarkingAmber);
    this.createInstancedStrips(whiteDashItems, 0.14, 0.025, this.materialLib.roadMarkingWhite);
    this.createInstancedStrips(edgeLineItems, 0.16, 0.024, this.materialLib.roadMarkingWhite);
    this.createInstancedStrips(parkingTickItems, 0.13, 0.024, this.materialLib.roadMarkingWhite);
    this.createInstancedStrips(guardrailItems, 0.16, 0.24, this.materialLib.brushedAluminum);

    // Manhole covers
    if (manholeItems.length > 0) {
      const mhGeo = this.trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.025, 14));
      const instMh = new THREE.InstancedMesh(mhGeo, this.materialLib.manholeMat, manholeItems.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < manholeItems.length; i++) {
        dummy.position.set(manholeItems[i].x, manholeItems[i].y, manholeItems[i].z);
        dummy.rotation.set(0, (i * 0.7) % Math.PI, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        instMh.setMatrixAt(i, dummy.matrix);
      }
      instMh.instanceMatrix.needsUpdate = true;
      instMh.computeBoundingSphere();
      this.root.add(instMh);
    }

    // Curb stormwater grates (cast-iron slotted drain material)
    if (grateItems.length > 0) {
      const grGeo = this.trackGeo(new THREE.BoxGeometry(0.52, 0.02, 0.96));
      const instGr = new THREE.InstancedMesh(grGeo, this.materialLib.drainGrateMat, grateItems.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < grateItems.length; i++) {
        dummy.position.set(grateItems[i].x, grateItems[i].y, grateItems[i].z);
        dummy.rotation.set(0, grateItems[i].yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        instGr.setMatrixAt(i, dummy.matrix);
      }
      instGr.instanceMatrix.needsUpdate = true;
      instGr.computeBoundingSphere();
      this.root.add(instGr);
    }

    // Asphalt repair patches
    if (patchItems.length > 0) {
      const patchMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1e2228,
          roughness: 0.96,
          metalness: 0.03,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      const pGeo = this.trackGeo(new THREE.BoxGeometry(1, 0.015, 1));
      const instPatch = new THREE.InstancedMesh(pGeo, patchMat, patchItems.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < patchItems.length; i++) {
        const pt = patchItems[i];
        dummy.position.set(pt.x, pt.y, pt.z);
        dummy.rotation.set(0, pt.yaw, 0);
        dummy.scale.set(pt.sx, 1, pt.sz);
        dummy.updateMatrix();
        instPatch.setMatrixAt(i, dummy.matrix);
      }
      instPatch.instanceMatrix.needsUpdate = true;
      instPatch.computeBoundingSphere();
      this.root.add(instPatch);
    }

    // Reflective cat-eye studs
    const addCatEyes = (
      items: { x: number; y: number; z: number; yaw: number }[],
      mat: THREE.Material,
    ) => {
      if (items.length === 0) return;
      const geo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.032, 0.14));
      const inst = new THREE.InstancedMesh(geo, mat, items.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < items.length; i++) {
        dummy.position.set(items[i].x, items[i].y, items[i].z);
        dummy.rotation.set(0, items[i].yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.root.add(inst);
    };
    addCatEyes(catEyeAmberItems, this.materialLib.beaconAmber);
    addCatEyes(catEyeWhiteItems, this.materialLib.warmEmissiveLamp);

    // Painted directional approach arrows
    if (turnArrowItems.length > 0) {
      const shaftGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.024, 2.2));
      const tipGeo = this.trackGeo(new THREE.ConeGeometry(0.45, 0.9, 3));
      tipGeo.rotateX(Math.PI / 2);
      tipGeo.scale(1, 0.03, 1);
      const instShaft = new THREE.InstancedMesh(shaftGeo, this.materialLib.roadMarkingWhite, turnArrowItems.length);
      const instTip = new THREE.InstancedMesh(tipGeo, this.materialLib.roadMarkingWhite, turnArrowItems.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < turnArrowItems.length; i++) {
        const a = turnArrowItems[i];
        dummy.position.set(a.x, a.y, a.z);
        dummy.rotation.set(0, a.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        instShaft.setMatrixAt(i, dummy.matrix);

        dummy.position.set(
          a.x + Math.sin(a.yaw) * 1.45,
          a.y + 0.005,
          a.z + Math.cos(a.yaw) * 1.45,
        );
        dummy.updateMatrix();
        instTip.setMatrixAt(i, dummy.matrix);
      }
      instShaft.instanceMatrix.needsUpdate = true;
      instTip.instanceMatrix.needsUpdate = true;
      instShaft.computeBoundingSphere();
      instTip.computeBoundingSphere();
      this.root.add(instShaft, instTip);
    }

    // Median planters & street trees
    if (medianTreeItems.length > 0) {
      const potGeo = this.trackGeo(new THREE.CylinderGeometry(0.62, 0.68, 0.34, 8));
      const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 2.5, 7));
      const crownGeo = this.trackGeo(new THREE.DodecahedronGeometry(1.45, 1));
      const instPot = new THREE.InstancedMesh(potGeo, this.materialLib.concreteMid, medianTreeItems.length);
      const instTrunk = new THREE.InstancedMesh(trunkGeo, this.materialLib.bark, medianTreeItems.length);
      const instCrown = new THREE.InstancedMesh(crownGeo, this.materialLib.foliageMid, medianTreeItems.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < medianTreeItems.length; i++) {
        const m = medianTreeItems[i];
        dummy.position.set(m.x, m.y + 0.17, m.z);
        dummy.rotation.set(0, i * 0.8, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        instPot.setMatrixAt(i, dummy.matrix);

        dummy.position.set(m.x, m.y + 1.45 * m.scale, m.z);
        dummy.scale.set(m.scale, m.scale, m.scale);
        dummy.updateMatrix();
        instTrunk.setMatrixAt(i, dummy.matrix);

        dummy.position.set(m.x, m.y + 3.15 * m.scale, m.z);
        dummy.updateMatrix();
        instCrown.setMatrixAt(i, dummy.matrix);
      }
      instPot.instanceMatrix.needsUpdate = true;
      instTrunk.instanceMatrix.needsUpdate = true;
      instCrown.instanceMatrix.needsUpdate = true;
      instPot.computeBoundingSphere();
      instTrunk.computeBoundingSphere();
      instCrown.computeBoundingSphere();
      this.root.add(instPot, instTrunk, instCrown);
    }

    if (postItems.length > 0) {
      const postGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.88, 0.08));
      const capGeo = this.trackGeo(new THREE.BoxGeometry(0.12, 0.14, 0.1));
      const instPosts = new THREE.InstancedMesh(postGeo, this.materialLib.darkSteel, postItems.length);
      const instCaps = new THREE.InstancedMesh(capGeo, this.materialLib.beaconAmber, postItems.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < postItems.length; i++) {
        const p = postItems[i];
        dummy.position.set(p.x, p.y + 0.44, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        instPosts.setMatrixAt(i, dummy.matrix);
        dummy.position.set(p.x, p.y + 0.82, p.z);
        dummy.updateMatrix();
        instCaps.setMatrixAt(i, dummy.matrix);
      }
      instPosts.instanceMatrix.needsUpdate = true;
      instCaps.instanceMatrix.needsUpdate = true;
      instPosts.computeBoundingSphere();
      instCaps.computeBoundingSphere();
      this.root.add(instPosts, instCaps);
    }

    if (poleItems.length > 0) {
      const mastH = INFRASTRUCTURE_SCALE.streetlightHeight;
      const pMastGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.13, mastH, 8));
      const pArmGeo = this.trackGeo(new THREE.BoxGeometry(1.75, 0.11, 0.13));
      const pLampGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.07, 0.28));
      const instMasts = new THREE.InstancedMesh(pMastGeo, this.materialLib.darkSteel, poleItems.length);
      const instArms = new THREE.InstancedMesh(pArmGeo, this.materialLib.brushedAluminum, poleItems.length);
      const instLamps = new THREE.InstancedMesh(pLampGeo, this.materialLib.warmEmissiveLamp, poleItems.length);
      const dummy = new THREE.Object3D();

      for (let i = 0; i < poleItems.length; i++) {
        const p = poleItems[i];
        const rx = Math.cos(p.yaw);
        const rz = -Math.sin(p.yaw);
        dummy.position.set(p.x, p.y + mastH * 0.5, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        instMasts.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x - rx * p.side * 0.78, p.y + mastH - 0.1, p.z - rz * p.side * 0.78);
        dummy.updateMatrix();
        instArms.setMatrixAt(i, dummy.matrix);

        const lx = p.x - rx * p.side * 1.48;
        const ly = p.y + mastH - 0.18;
        const lz = p.z - rz * p.side * 1.48;
        dummy.position.set(lx, ly, lz);
        dummy.updateMatrix();
        instLamps.setMatrixAt(i, dummy.matrix);

        this.nightGlowAnchors.push({
          x: lx,
          y: ly,
          z: lz,
          groundY: p.y,
          colorHex: 0xffd27d,
          size: 5.2,
          poolSize: 9.6,
        });
      }

      instMasts.instanceMatrix.needsUpdate = true;
      instArms.instanceMatrix.needsUpdate = true;
      instLamps.instanceMatrix.needsUpdate = true;
      instMasts.computeBoundingSphere();
      instArms.computeBoundingSphere();
      instLamps.computeBoundingSphere();
      this.root.add(instMasts, instArms, instLamps);
    }

    if (signItems.length > 0) {
      const sPostGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 2.7, 8));
      const sPlateGeo = this.trackGeo(new THREE.BoxGeometry(0.72, 0.76, 0.05));
      const sWideGeo = this.trackGeo(new THREE.BoxGeometry(1.18, 0.45, 0.05));
      const instPosts = new THREE.InstancedMesh(sPostGeo, this.materialLib.brushedAluminum, signItems.length);

      const dummy = new THREE.Object3D();
      for (let i = 0; i < signItems.length; i++) {
        const s = signItems[i];
        dummy.position.set(s.x, s.y + 1.35, s.z);
        dummy.rotation.set(0, s.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        instPosts.setMatrixAt(i, dummy.matrix);
      }
      instPosts.instanceMatrix.needsUpdate = true;
      instPosts.computeBoundingSphere();
      this.root.add(instPosts);

      const buildSignPlates = (
        kind: RoadSignKind,
        geo: THREE.BufferGeometry,
        mat: THREE.Material,
      ) => {
        const bucket = signItems.filter((s) => s.kind === kind);
        if (bucket.length === 0) return;
        const inst = new THREE.InstancedMesh(geo, mat, bucket.length);
        for (let i = 0; i < bucket.length; i++) {
          const s = bucket[i];
          dummy.position.set(s.x, s.y + 2.35, s.z);
          dummy.rotation.set(0, s.yaw + Math.PI, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        this.root.add(inst);
      };

      buildSignPlates('speed35', sPlateGeo, this.materialLib.speedSignMat);
      buildSignPlates('speed55', sPlateGeo, this.materialLib.speed55SignMat);
      buildSignPlates('speed80', sPlateGeo, this.materialLib.speed80SignMat);
      buildSignPlates('speed100', sPlateGeo, this.materialLib.speed100SignMat);
      buildSignPlates('deadEnd', sPlateGeo, this.materialLib.deadEndSignMat);
      buildSignPlates('roundabout', sPlateGeo, this.materialLib.pedSignMat);
      buildSignPlates('oneWay', sWideGeo, this.materialLib.oneWaySignMat);
    }
  }

  private createInstancedStrips(
    items: TransformItem[],
    width: number,
    height: number,
    mat: THREE.Material,
  ): void {
    if (items.length === 0) return;
    const geo = this.trackGeo(new THREE.BoxGeometry(width, height, 1.0));
    const inst = new THREE.InstancedMesh(geo, mat, items.length);
    const dummy = new THREE.Object3D();
    dummy.rotation.order = 'YXZ';

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(-it.pitch, it.yaw, 0);
      dummy.scale.set(1, 1, it.len);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }

    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    this.root.add(inst);
  }

  private buildTunnelsAndSubsurface(): void {
    // 1. Sapphire Bay Tidal Channel water strip beneath Bay Causeway Bridge (x in [-178, -64], z = 448)
    const waterMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0e7490,
        roughness: 0.16,
        metalness: 0.18,
        clearcoat: 0.8,
        transparent: true,
        opacity: 0.88,
      }),
    );
    const chGeo = this.trackGeo(new THREE.PlaneGeometry(124, 86, 1, 1));
    chGeo.rotateX(-Math.PI / 2);
    const chWater = new THREE.Mesh(chGeo, waterMat);
    chWater.position.set(-121, -0.35, 448);
    chWater.receiveShadow = true;
    this.root.add(chWater);

    // 2. Foothills Express Cut-and-Cover Underpass Tunnel (x in [-54, +54], z = -362, floorY = -4.5)
    // Runs straight beneath North Alpine Parkway (x=0, y=0.1) with full 2-level traffic separation!
    const tunZ = -362;
    const tunHalfLen = 54;
    const tunW = 15.2;
    const tunH = 4.2;
    const floorY = -4.5;

    if (this.collision) {
      this.collision.addSubsurfaceZone({
        id: 'subsurface-foothills-underpass',
        minX: -tunHalfLen,
        maxX: tunHalfLen,
        minZ: tunZ - tunW * 0.5 - 1.2,
        maxZ: tunZ + tunW * 0.5 + 1.2,
        floorY,
      });
    }

    // Tunnel concrete side walls + ceiling deck (carries North Alpine Parkway at y = 0!)
    const boreWallGeo = this.trackGeo(new THREE.BoxGeometry(tunHalfLen * 2, tunH + 0.4, 1.3));
    for (const side of [-1, 1]) {
      const zPos = tunZ + side * (tunW * 0.5 + 0.65);
      const wMesh = new THREE.Mesh(boreWallGeo, this.materialLib.concreteMid);
      wMesh.position.set(0, floorY + (tunH + 0.4) * 0.5, zPos);
      wMesh.receiveShadow = true;
      this.root.add(wMesh);
      this.collision?.addCenteredBox(
        `tun-fw-wall-${side}`,
        0,
        floorY,
        zPos,
        tunHalfLen * 2,
        tunH + 0.5,
        1.3,
        { blockCamera: true, tag: 'tunnel-wall' },
      );
    }

    // Cut-and-cover roof slab spanning [-54..+54] with top surface flush at y = 0.0
    const roofSlab = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(tunHalfLen * 2, 0.55, tunW + 2.6)),
      this.materialLib.concreteDark,
    );
    roofSlab.position.set(0, -0.28, tunZ);
    roofSlab.receiveShadow = true;
    this.root.add(roofSlab);
    this.collision?.addCenteredBox(
      'tun-fw-roof',
      0,
      -0.55,
      tunZ,
      tunHalfLen * 2,
      0.56,
      tunW + 2.6,
      { blockCamera: true, tag: 'tunnel-roof' },
    );

    // Concrete portals & sloped retaining walls at West (-54) & East (+54) entrances
    const portalLintGeo = this.trackGeo(new THREE.BoxGeometry(2.2, 2.2, tunW + 3.2));
    for (const endX of [-tunHalfLen, tunHalfLen]) {
      const portalTop = new THREE.Mesh(portalLintGeo, this.materialLib.concreteLight);
      portalTop.position.set(endX, 0.35, tunZ);
      portalTop.castShadow = true;
      this.root.add(portalTop);
    }

    // Sloped ramp retaining walls along x in [-165..-54] and [54..165]
    const rampRetainGeo = this.trackGeo(new THREE.BoxGeometry(111, 3.8, 1.0));
    const rampPitch = Math.atan2(4.65, 111);
    for (const dir of [-1, 1]) {
      for (const side of [-1, 1]) {
        const rw = new THREE.Mesh(rampRetainGeo, this.materialLib.concreteMid);
        rw.position.set(dir * 109.5, -1.65, tunZ + side * (tunW * 0.5 + 0.5));
        rw.rotation.z = dir === -1 ? -rampPitch : rampPitch;
        rw.receiveShadow = true;
        this.root.add(rw);
      }
    }

    // Warm emissive ceiling strip lights inside Foothills Tunnel + Mountain Pass Tunnel
    const stripGeo = this.trackGeo(new THREE.BoxGeometry(6.5, 0.12, 0.45));
    const stripInst = new THREE.InstancedMesh(stripGeo, this.materialLib.warmEmissiveLamp, 12);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 6; i++) {
      const lx = -40 + i * 16;
      dummy.position.set(lx, -0.62, tunZ);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      stripInst.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < 6; i++) {
      const lz = -422 - i * 15;
      const ly = THREE.MathUtils.lerp(0.35, 2.9, (i * 15 + 7) / 90) + 6.95;
      dummy.position.set(0, ly, lz);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.updateMatrix();
      stripInst.setMatrixAt(6 + i, dummy.matrix);
    }
    stripInst.instanceMatrix.needsUpdate = true;
    stripInst.computeBoundingSphere();
    this.root.add(stripInst);

    // 3. Tunnel Ventilation Housings, Portal Clearance Chevrons & Emergency Lay-by Striping
    const ventHouseGeo = this.trackGeo(new THREE.BoxGeometry(3.8, 1.85, 3.2));
    const ventGrilleGeo = this.trackGeo(new THREE.BoxGeometry(3.2, 0.9, 3.35));
    for (const vx of [-36, 36]) {
      const vh = new THREE.Mesh(ventHouseGeo, this.materialLib.concreteMid);
      vh.position.set(vx, 0.92, tunZ - 10.5);
      vh.castShadow = true;
      this.root.add(vh);
      const vg = new THREE.Mesh(ventGrilleGeo, this.materialLib.darkSteel);
      vg.position.set(vx, 1.05, tunZ - 10.5);
      this.root.add(vg);
    }

    // Mountain Pass Tunnel (x=0, z=-420..-500, roof top y=10.2) twin turbine shafts & portal chevrons
    const shaftGeo = this.trackGeo(new THREE.CylinderGeometry(1.15, 1.35, 1.45, 12));
    const shaftCapGeo = this.trackGeo(new THREE.CylinderGeometry(1.45, 1.45, 0.24, 12));
    for (const sx of [-3.5, 3.5]) {
      const sh = new THREE.Mesh(shaftGeo, this.materialLib.concreteDark);
      sh.position.set(sx, 10.9, -460);
      sh.castShadow = true;
      const cap = new THREE.Mesh(shaftCapGeo, this.materialLib.darkSteel);
      cap.position.set(sx, 11.72, -460);
      this.root.add(sh, cap);
    }

    // Chevron warning header strips on Foothills & Mountain portals
    const chevronMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.45,
        roughness: 0.42,
      }),
    );
    const fwPortalChevGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.55, tunW + 2.4));
    for (const endX of [-tunHalfLen, tunHalfLen]) {
      const chev = new THREE.Mesh(fwPortalChevGeo, chevronMat);
      chev.position.set(endX + (endX < 0 ? -1.15 : 1.15), 0.72, tunZ);
      this.root.add(chev);
    }
    const mtnPortalChevGeo = this.trackGeo(new THREE.BoxGeometry(14.8, 0.65, 0.35));
    for (const endZ of [-420, -500]) {
      const chev = new THREE.Mesh(mtnPortalChevGeo, chevronMat);
      chev.position.set(0, 7.25, endZ + (endZ === -420 ? 0.15 : -0.15));
      this.root.add(chev);
    }

    // Emergency lay-by alcove shoulder markings inside Foothills Underpass
    const laybyGeo = this.trackGeo(new THREE.BoxGeometry(16, 0.025, 0.22));
    for (const side of [-1, 1]) {
      const lb = new THREE.Mesh(laybyGeo, this.materialLib.beaconAmber);
      lb.position.set(0, floorY + 0.04, tunZ + side * (tunW * 0.5 - 0.5));
      this.root.add(lb);
    }
  }

  private sampleCornerBezier(
    p0x: number,
    p0y: number,
    p0z: number,
    uAx: number,
    uAz: number,
    p3x: number,
    p3y: number,
    p3z: number,
    uBx: number,
    uBz: number,
    delta: number,
    steps: number,
  ): { x: number; y: number; z: number; nx: number; nz: number }[] {
    let p1x: number;
    let p1z: number;
    let p2x: number;
    let p2z: number;

    const cross = uAx * uBz - uAz * uBx;
    if (delta < Math.PI * 0.86 && Math.abs(cross) > 0.25) {
      const dx = p3x - p0x;
      const dz = p3z - p0z;
      const t0 = Math.max(0.8, (dx * uBz - dz * uBx) / cross);
      const t1 = Math.max(0.8, (dx * uAz - dz * uAx) / cross);
      const c0 = Math.min(t0 * 0.56, 12.0);
      const c1 = Math.min(t1 * 0.56, 12.0);
      p1x = p0x - uAx * c0;
      p1z = p0z - uAz * c0;
      p2x = p3x - uBx * c1;
      p2z = p3z - uBz * c1;
    } else {
      const chord = Math.hypot(p3x - p0x, p3z - p0z);
      const c = Math.max(0.6, chord * 0.28);
      p1x = p0x - uAx * c;
      p1z = p0z - uAz * c;
      p2x = p3x - uBx * c;
      p2z = p3z - uBz * c;
    }

    const pts: { x: number; y: number; z: number; nx: number; nz: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const omt = 1 - t;
      const w0 = omt * omt * omt;
      const w1 = 3 * omt * omt * t;
      const w2 = 3 * omt * t * t;
      const w3 = t * t * t;

      const x = w0 * p0x + w1 * p1x + w2 * p2x + w3 * p3x;
      const z = w0 * p0z + w1 * p1z + w2 * p2z + w3 * p3z;
      const y = THREE.MathUtils.lerp(p0y, p3y, t);

      // Derivative for outward normal (curve travels armA.right -> armB.left, so outward is left-hand of tangent: (dz, -dx))
      const dw0 = -3 * omt * omt;
      const dw1 = 3 * omt * omt - 6 * omt * t;
      const dw2 = 6 * omt * t - 3 * t * t;
      const dw3 = 3 * t * t;
      let tx = dw0 * p0x + dw1 * p1x + dw2 * p2x + dw3 * p3x;
      let tz = dw0 * p0z + dw1 * p1z + dw2 * p2z + dw3 * p3z;
      const tLen = Math.hypot(tx, tz);
      if (tLen < 1e-4) {
        tx = p3x - p0x;
        tz = p3z - p0z;
      }
      const nLen = Math.hypot(tx, tz) || 1;
      pts.push({ x, y, z, nx: tz / nLen, nz: -tx / nLen });
    }
    return pts;
  }

  private buildOutwardStripMesh(
    arcPts: { x: number; y: number; z: number; nx: number; nz: number }[],
    innerOffFn: (t: number) => number,
    outerOffFn: (t: number) => number,
    innerYTop: number,
    outerYTop: number,
    yBottom: number,
    uvScale: number,
    mat: THREE.Material,
    includeWalls = true,
  ): void {
    if (arcPts.length < 2) return;
    const count = arcPts.length;
    const pos: number[] = [];
    const norm: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];

    let accumS = 0;
    for (let i = 0; i < count; i++) {
      if (i > 0) {
        accumS += Math.hypot(
          arcPts[i].x - arcPts[i - 1].x,
          arcPts[i].z - arcPts[i - 1].z,
        );
      }
      const t = i / (count - 1);
      const p = arcPts[i];
      const iOff = innerOffFn(t);
      const oOff = outerOffFn(t);

      // Inner vertex first, outer vertex second -> outward normal (nx, nz) makes (a, c, b, b, c, d) face +Y!
      pos.push(p.x + p.nx * iOff, p.y + innerYTop, p.z + p.nz * iOff);
      pos.push(p.x + p.nx * oOff, p.y + outerYTop, p.z + p.nz * oOff);
      norm.push(0, 1, 0, 0, 1, 0);
      uv.push(iOff * uvScale, accumS * uvScale);
      uv.push(oOff * uvScale, accumS * uvScale);
    }

    for (let i = 0; i < count - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx.push(a, c, b, b, c, d);
    }

    if (includeWalls) {
      // Inner vertical face (facing road) & outer vertical face
      for (const isOuter of [false, true]) {
        const startV = pos.length / 3;
        let sWalk = 0;
        for (let i = 0; i < count; i++) {
          if (i > 0) {
            sWalk += Math.hypot(
              arcPts[i].x - arcPts[i - 1].x,
              arcPts[i].z - arcPts[i - 1].z,
            );
          }
          const t = i / (count - 1);
          const p = arcPts[i];
          const off = isOuter ? outerOffFn(t) : innerOffFn(t);
          const yTop = isOuter ? outerYTop : innerYTop;
          const nSign = isOuter ? 1 : -1;

          pos.push(p.x + p.nx * off, p.y + yTop, p.z + p.nz * off);
          pos.push(p.x + p.nx * off, p.y + yBottom, p.z + p.nz * off);
          norm.push(p.nx * nSign, 0, p.nz * nSign, p.nx * nSign, 0, p.nz * nSign);
          uv.push(sWalk * 0.05, 1, sWalk * 0.05, 0);
        }
        for (let i = 0; i < count - 1; i++) {
          const a = startV + i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          if (isOuter) idx.push(a, c, b, b, c, d);
          else idx.push(a, b, c, b, d, c);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(this.trackGeo(geo), mat);
    mesh.receiveShadow = true;
    this.root.add(mesh);
  }

  private buildFanPolygonAsphalt(
    centerX: number,
    centerY: number,
    centerZ: number,
    loopPts: { x: number; y: number; z: number }[],
    mat: THREE.Material,
  ): void {
    if (loopPts.length < 3) return;
    const pos: number[] = [centerX, centerY + 0.02, centerZ];
    const norm: number[] = [0, 1, 0];
    const uv: number[] = [centerX * ASPHALT_UV_SCALE, centerZ * ASPHALT_UV_SCALE];
    const idx: number[] = [];

    for (let i = 0; i < loopPts.length; i++) {
      const p = loopPts[i];
      pos.push(p.x, p.y + 0.02, p.z);
      norm.push(0, 1, 0);
      uv.push(p.x * ASPHALT_UV_SCALE, p.z * ASPHALT_UV_SCALE);
    }

    for (let i = 0; i < loopPts.length; i++) {
      const next = (i + 1) % loopPts.length;
      idx.push(0, next + 1, i + 1);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(this.trackGeo(geo), mat);
    mesh.receiveShadow = true;
    this.root.add(mesh);
  }

  private buildIntersectionsAndRoundabouts(): void {
    const crosswalkStripes: TransformItem[] = [];
    const stopBars: TransformItem[] = [];
    const stopSigns: { x: number; y: number; z: number; yaw: number }[] = [];
    const cornerGrates: { x: number; y: number; z: number; yaw: number }[] = [];

    for (const node of PHONIX_ROAD_GRAPH.getNodes()) {
      if (node.downtownCore) continue;

      const layout = this.junctionLayouts.get(node.id);
      if (!layout || layout.arms.length === 0) continue;

      if (node.kind === 'roundabout' && node.roundabout) {
        this.buildRoundaboutNode(node, layout, crosswalkStripes, stopBars);
        continue;
      }

      if (
        node.kind === 'cul_de_sac' ||
        (layout.arms.length === 1 &&
          node.kind !== 'bridge_end' &&
          node.kind !== 'tunnel_portal' &&
          node.kind !== 'waypoint')
      ) {
        this.buildCulDeSacNode(node, layout);
        continue;
      }

      if (node.kind !== 'intersection' && node.kind !== 'signalized') continue;
      if (layout.arms.length < 2) continue;

      this.buildPolygonalJunction(node, layout, cornerGrates);

      const minorStopArms = this.getStopControlledArmIndices(node, layout);
      if (node.hasCrosswalks || minorStopArms.size > 0) {
        this.addApproachCrosswalks(
          node,
          layout,
          crosswalkStripes,
          stopBars,
          stopSigns,
          minorStopArms,
        );
      }
    }

    this.createInstancedStrips(
      crosswalkStripes,
      INFRASTRUCTURE_SCALE.crosswalkStripeWidth,
      0.025,
      this.materialLib.roadMarkingWhite,
    );
    this.createInstancedStrips(
      stopBars,
      INFRASTRUCTURE_SCALE.stopBarThickness,
      0.025,
      this.materialLib.roadMarkingWhite,
    );

    if (cornerGrates.length > 0) {
      const grGeo = this.trackGeo(new THREE.BoxGeometry(0.52, 0.02, 0.96));
      const instGr = new THREE.InstancedMesh(
        grGeo,
        this.materialLib.drainGrateMat,
        cornerGrates.length,
      );
      const dummy = new THREE.Object3D();
      for (let i = 0; i < cornerGrates.length; i++) {
        dummy.position.set(cornerGrates[i].x, cornerGrates[i].y, cornerGrates[i].z);
        dummy.rotation.set(0, cornerGrates[i].yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        instGr.setMatrixAt(i, dummy.matrix);
      }
      instGr.instanceMatrix.needsUpdate = true;
      instGr.computeBoundingSphere();
      this.root.add(instGr);
    }

    if (stopSigns.length > 0) {
      const sPostGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 2.7, 8));
      const sPlateGeo = this.trackGeo(new THREE.BoxGeometry(0.74, 0.74, 0.05));
      const instPosts = new THREE.InstancedMesh(
        sPostGeo,
        this.materialLib.brushedAluminum,
        stopSigns.length,
      );
      const instPlates = new THREE.InstancedMesh(
        sPlateGeo,
        this.materialLib.stopSignMat,
        stopSigns.length,
      );
      const dummy = new THREE.Object3D();
      for (let i = 0; i < stopSigns.length; i++) {
        const s = stopSigns[i];
        dummy.position.set(s.x, s.y + 1.35, s.z);
        dummy.rotation.set(0, s.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        instPosts.setMatrixAt(i, dummy.matrix);

        dummy.position.set(s.x, s.y + 2.35, s.z);
        dummy.updateMatrix();
        instPlates.setMatrixAt(i, dummy.matrix);
      }
      instPosts.instanceMatrix.needsUpdate = true;
      instPlates.instanceMatrix.needsUpdate = true;
      instPosts.computeBoundingSphere();
      instPlates.computeBoundingSphere();
      this.root.add(instPosts, instPlates);
    }
  }

  private getStopControlledArmIndices(
    node: RoadNodeDef,
    layout: JunctionLayout,
  ): Set<number> {
    const result = new Set<number>();
    if (node.kind === 'signalized') return result;
    const arms = layout.arms;
    if (arms.length < 3) return result;

    let maxRank = -1;
    let minRank = 99;
    const ranks = arms.map((a) => {
      const r = ROAD_RANK[a.edge.def.roadType] ?? 2;
      if (r > maxRank) maxRank = r;
      if (r < minRank) minRank = r;
      return r;
    });

    if (minRank < maxRank) {
      for (let i = 0; i < arms.length; i++) {
        if (ranks[i] < maxRank) {
          result.add(i);
        }
      }
      return result;
    }

    // Equal-rank T-junction: put a stop sign on the T-stem arm
    if (arms.length === 3) {
      for (let i = 0; i < 3; i++) {
        const a = arms[i];
        const b = arms[(i + 1) % 3];
        const c = arms[(i + 2) % 3];
        const oppDotB = -(a.ux * b.ux + a.uz * b.uz);
        const oppDotC = -(a.ux * c.ux + a.uz * c.uz);
        // If neither of the other two arms continues opposite this arm, this is the T-stem
        if (oppDotB < 0.72 && oppDotC < 0.72) {
          result.add(i);
          return result;
        }
      }
      result.add(0);
      return result;
    }

    // Unsignalized 4-way residential/street/commercial crossing -> all-way stop
    if (maxRank <= 3) {
      for (let i = 0; i < arms.length; i++) result.add(i);
    }
    return result;
  }

  private buildPolygonalJunction(
    node: RoadNodeDef,
    layout: JunctionLayout,
    cornerGrates: { x: number; y: number; z: number; yaw: number }[],
  ): void {
    const arms = layout.arms;
    const loopPts: { x: number; y: number; z: number }[] = [];
    const curbW = INFRASTRUCTURE_SCALE.curbWidth;
    const curbH = INFRASTRUCTURE_SCALE.curbHeight;
    const swH = INFRASTRUCTURE_SCALE.sidewalkHeight;
    let hasAllDirt = true;

    for (let k = 0; k < arms.length; k++) {
      const armA = arms[k];
      const armB = arms[(k + 1) % arms.length];
      if (armA.edge.surface !== 'dirt') hasAllDirt = false;

      const hwA = armA.trimPt.width * 0.5;
      const hwB = armB.trimPt.width * 0.5;

      // armA outward-left and armA outward-right edges at trimPt
      const aLx = armA.trimPt.x + armA.outLx * hwA;
      const aLz = armA.trimPt.z + armA.outLz * hwA;
      const aRx = armA.trimPt.x + armA.outRx * hwA;
      const aRz = armA.trimPt.z + armA.outRz * hwA;
      const bLx = armB.trimPt.x + armB.outLx * hwB;
      const bLz = armB.trimPt.z + armB.outLz * hwB;

      // Cross armA entrance from left edge to right edge
      loopPts.push({ x: aLx, y: armA.trimPt.y, z: aLz });
      loopPts.push({ x: aRx, y: armA.trimPt.y, z: aRz });

      const delta = this.wrapAnglePos(armB.az - armA.az);
      const steps = delta < Math.PI * 0.86 ? 8 : 4;
      const arcPts = this.sampleCornerBezier(
        aRx,
        armA.trimPt.y,
        aRz,
        armA.ux,
        armA.uz,
        bLx,
        armB.trimPt.y,
        bLz,
        armB.ux,
        armB.uz,
        delta,
        steps,
      );

      for (let i = 1; i < arcPts.length - 1; i++) {
        loopPts.push({ x: arcPts[i].x, y: arcPts[i].y, z: arcPts[i].z });
      }

      // Corner curb + sidewalk wrap OR weathered outer shoulder taper
      const swA = armA.edge.sidewalkWidth;
      const swB = armB.edge.sidewalkWidth;
      if (armA.edge.surface === 'asphalt' || armB.edge.surface === 'asphalt') {
        if (swA > 0 || swB > 0) {
          const effSwA = swA > 0 ? swA : swB;
          const effSwB = swB > 0 ? swB : swA;
          this.buildOutwardStripMesh(
            arcPts,
            () => 0,
            () => curbW,
            curbH,
            curbH,
            0,
            CURB_UV_SCALE,
            this.materialLib.curb,
            true,
          );
          this.buildOutwardStripMesh(
            arcPts,
            () => curbW,
            (t) => curbW + THREE.MathUtils.lerp(effSwA, effSwB, t),
            swH,
            swH,
            0,
            SIDEWALK_UV_SCALE,
            this.materialLib.sidewalk,
            true,
          );

          // Curb stormwater grate just upstream of curved corner fillet
          if (delta < Math.PI * 0.86 && arcPts.length >= 4) {
            const gPt = arcPts[1];
            cornerGrates.push({
              x: gPt.x - gPt.nx * 0.28,
              y: gPt.y + 0.025,
              z: gPt.z - gPt.nz * 0.28,
              yaw: Math.atan2(gPt.nz, -gPt.nx),
            });
          }
        } else {
          // Rural / highway junction corner: weathered shoulder strip + sloped earth berm
          this.buildOutwardStripMesh(
            arcPts,
            () => -0.55,
            () => 0,
            0.023,
            0.021,
            0,
            ASPHALT_UV_SCALE,
            this.materialLib.asphaltShoulder,
            false,
          );
          this.buildOutwardStripMesh(
            arcPts,
            () => 0,
            () => 0.85,
            0.02,
            -0.14,
            -0.14,
            ASPHALT_UV_SCALE,
            this.materialLib.asphaltShoulder,
            false,
          );
        }
      }
    }

    const avgY =
      arms.reduce((acc, a) => acc + a.trimPt.y, 0) / Math.max(1, arms.length);
    const mat = hasAllDirt ? this.dirtMat : this.materialLib.asphalt;
    this.buildFanPolygonAsphalt(node.x, avgY, node.z, loopPts, mat);
  }

  private buildCulDeSacNode(node: RoadNodeDef, layout: JunctionLayout): void {
    const r = node.culDeSacRadius ?? 10.0;
    const arm = layout.arms[0];
    const isDirt = arm?.edge.surface === 'dirt';
    const hasSidewalk = !isDirt && (arm ? arm.edge.sidewalkWidth > 0 : true);
    const curbW = INFRASTRUCTURE_SCALE.curbWidth;
    const swW = arm && arm.edge.sidewalkWidth > 0 ? arm.edge.sidewalkWidth : 1.8;
    const curbH = INFRASTRUCTURE_SCALE.curbHeight;
    const swH = INFRASTRUCTURE_SCALE.sidewalkHeight;

    // Build smooth loop combining the flared neck from arm.trimPt into the turnaround circle
    const baseAngle = arm ? Math.atan2(arm.trimPt.z - node.z, arm.trimPt.x - node.x) : 0;
    const hw = arm ? arm.trimPt.width * 0.5 : 5.0;
    const neckSpanAngle = Math.min(Math.PI * 0.34, Math.asin(THREE.MathUtils.clamp((hw + 1.8) / r, 0.25, 0.85)));

    const startAng = baseAngle + neckSpanAngle;
    const endAng = baseAngle + Math.PI * 2 - neckSpanAngle;
    const circleSteps = 26;

    const perimeterArc: { x: number; y: number; z: number; nx: number; nz: number }[] = [];
    if (arm) {
      const aRx = arm.trimPt.x + arm.outRx * hw;
      const aRz = arm.trimPt.z + arm.outRz * hw;
      const aLx = arm.trimPt.x + arm.outLx * hw;
      const aLz = arm.trimPt.z + arm.outLz * hw;

      const cStartX = node.x + Math.cos(startAng) * r;
      const cStartZ = node.z + Math.sin(startAng) * r;
      const cEndX = node.x + Math.cos(endAng) * r;
      const cEndZ = node.z + Math.sin(endAng) * r;

      // Right-side flare into circle (clockwise circle tangent at startAng is (-sin, cos))
      const flareRight = this.sampleCornerBezier(
        aRx,
        arm.trimPt.y,
        aRz,
        arm.ux,
        arm.uz,
        cStartX,
        node.y,
        cStartZ,
        -Math.sin(startAng),
        Math.cos(startAng),
        Math.PI * 0.45,
        6,
      );
      for (let i = 0; i < flareRight.length - 1; i++) {
        perimeterArc.push(flareRight[i]);
      }

      for (let i = 0; i <= circleSteps; i++) {
        const ang = THREE.MathUtils.lerp(startAng, endAng, i / circleSteps);
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        perimeterArc.push({
          x: node.x + ca * r,
          y: node.y,
          z: node.z + sa * r,
          nx: ca,
          nz: sa,
        });
      }

      // Circle flare back out to left edge of incoming street
      const flareLeft = this.sampleCornerBezier(
        cEndX,
        node.y,
        cEndZ,
        Math.sin(endAng),
        -Math.cos(endAng),
        aLx,
        arm.trimPt.y,
        aLz,
        arm.ux,
        arm.uz,
        Math.PI * 0.45,
        6,
      );
      for (let i = 1; i < flareLeft.length; i++) {
        perimeterArc.push(flareLeft[i]);
      }

      const fullLoop = [
        { x: aLx, y: arm.trimPt.y, z: aLz },
        { x: aRx, y: arm.trimPt.y, z: aRz },
        ...perimeterArc.slice(1, perimeterArc.length - 1),
      ];
      this.buildFanPolygonAsphalt(
        node.x,
        node.y,
        node.z,
        fullLoop,
        isDirt ? this.dirtMat : this.materialLib.asphalt,
      );
    } else {
      for (let i = 0; i <= circleSteps; i++) {
        const ang = (i / circleSteps) * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        perimeterArc.push({ x: node.x + ca * r, y: node.y, z: node.z + sa * r, nx: ca, nz: sa });
      }
      this.buildFanPolygonAsphalt(
        node.x,
        node.y,
        node.z,
        perimeterArc,
        isDirt ? this.dirtMat : this.materialLib.asphalt,
      );
    }

    if (hasSidewalk && perimeterArc.length >= 3) {
      this.buildOutwardStripMesh(
        perimeterArc,
        () => 0,
        () => curbW,
        curbH,
        curbH,
        0,
        CURB_UV_SCALE,
        this.materialLib.curb,
        true,
      );
      this.buildOutwardStripMesh(
        perimeterArc,
        () => curbW,
        () => curbW + swW,
        swH,
        swH,
        0,
        SIDEWALK_UV_SCALE,
        this.materialLib.sidewalk,
        true,
      );
    } else if (!isDirt && perimeterArc.length >= 3) {
      this.buildOutwardStripMesh(
        perimeterArc,
        () => 0,
        () => 0.85,
        0.02,
        -0.14,
        -0.14,
        ASPHALT_UV_SCALE,
        this.materialLib.asphaltShoulder,
        false,
      );
    }

    // Landscaped center island only when bulb radius >= 8.8m so compact industrial/service courts keep wide turning space
    if (r >= 8.8 && !isDirt) {
      const islandR = Math.min(3.1, r * 0.3);
      const group = new THREE.Group();
      group.position.set(node.x, node.y, node.z);

      const islandCurb = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(islandR, islandR + 0.18, 0.2, 20)),
        this.materialLib.curb,
      );
      islandCurb.position.y = 0.1;
      islandCurb.receiveShadow = true;
      group.add(islandCurb);

      const islandTurf = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(islandR - 0.25, islandR - 0.22, 0.24, 20)),
        this.materialLib.grass,
      );
      islandTurf.position.y = 0.12;
      group.add(islandTurf);

      const trunk = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 2.8, 8)),
        this.materialLib.bark,
      );
      trunk.position.y = 1.5;
      trunk.castShadow = false;
      const crown = new THREE.Mesh(
        this.trackGeo(new THREE.DodecahedronGeometry(1.85, 1)),
        this.materialLib.foliageLight,
      );
      crown.position.y = 3.6;
      crown.castShadow = false;
      group.add(trunk, crown);
      this.root.add(group);

      this.collision?.addCenteredBox(
        `cds-island-${node.id}`,
        node.x,
        node.y,
        node.z,
        islandR * 1.6,
        0.45,
        islandR * 1.6,
        { blockCamera: false, tag: 'cul-de-sac-island' },
      );
    }
  }

  private buildRoundaboutNode(
    node: RoadNodeDef,
    layout: JunctionLayout,
    crosswalkStripes: TransformItem[],
    stopBars: TransformItem[],
  ): void {
    const rb = node.roundabout!;
    const ringOuter = rb.outerRadius + 0.4;
    const curbW = INFRASTRUCTURE_SCALE.curbWidth;
    const curbH = INFRASTRUCTURE_SCALE.curbHeight;
    const swH = INFRASTRUCTURE_SCALE.sidewalkHeight;

    // 1. Circulatory asphalt ring with seamless world-XZ UVs
    const segs = 48;
    const ringPos: number[] = [];
    const ringNorm: number[] = [];
    const ringUv: number[] = [];
    const ringIdx: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ix = node.x + ca * rb.innerRadius;
      const iz = node.z + sa * rb.innerRadius;
      const ox = node.x + ca * ringOuter;
      const oz = node.z + sa * ringOuter;
      ringPos.push(ix, node.y + 0.02, iz, ox, node.y + 0.02, oz);
      ringNorm.push(0, 1, 0, 0, 1, 0);
      ringUv.push(
        ix * ASPHALT_UV_SCALE,
        iz * ASPHALT_UV_SCALE,
        ox * ASPHALT_UV_SCALE,
        oz * ASPHALT_UV_SCALE,
      );
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      ringIdx.push(a, c, b, b, c, d);
    }
    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPos, 3));
    ringGeo.setAttribute('normal', new THREE.Float32BufferAttribute(ringNorm, 3));
    ringGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ringUv, 2));
    ringGeo.setIndex(ringIdx);
    ringGeo.computeVertexNormals();
    const ringMesh = new THREE.Mesh(this.trackGeo(ringGeo), this.materialLib.asphalt);
    ringMesh.receiveShadow = true;
    this.root.add(ringMesh);

    // 2. Flared Bellmouth Aprons + Curved Outer Curb & Sidewalk Arcs between arms
    const arms = layout.arms;
    for (let k = 0; k < arms.length; k++) {
      const armA = arms[k];
      const armB = arms[(k + 1) % arms.length];
      const hwA = armA.trimPt.width * 0.5;
      const hwB = armB.trimPt.width * 0.5;

      // Flared bellmouth wedge connecting trimmed straight road to roundabout ring perimeter
      const aLx = armA.trimPt.x + armA.outLx * hwA;
      const aLz = armA.trimPt.z + armA.outLz * hwA;
      const aRx = armA.trimPt.x + armA.outRx * hwA;
      const aRz = armA.trimPt.z + armA.outRz * hwA;
      const bLx = armB.trimPt.x + armB.outLx * hwB;
      const bLz = armB.trimPt.z + armB.outLz * hwB;

      // Ring anchor points slightly flared beyond arm half-width
      const flareSpanA = Math.min(0.45, Math.asin(THREE.MathUtils.clamp((hwA + 3.2) / ringOuter, 0.2, 0.85)));
      const flareSpanB = Math.min(0.45, Math.asin(THREE.MathUtils.clamp((hwB + 3.2) / ringOuter, 0.2, 0.85)));

      const ringALeft = armA.az - flareSpanA;
      const ringARight = armA.az + flareSpanA;
      const ringBLeft = armB.az - flareSpanB;

      // Curved perimeter arc connecting armA right edge -> ring sector -> armB left edge
      const sectorSpan = this.wrapAnglePos(ringBLeft - ringARight);
      const arcPts: { x: number; y: number; z: number; nx: number; nz: number }[] = [];

      const filletA = this.sampleCornerBezier(
        aRx,
        armA.trimPt.y,
        aRz,
        armA.ux,
        armA.uz,
        node.x + Math.cos(ringARight) * ringOuter,
        node.y,
        node.z + Math.sin(ringARight) * ringOuter,
        -Math.sin(ringARight),
        Math.cos(ringARight),
        Math.PI * 0.35,
        5,
      );
      const filletLeft = this.sampleCornerBezier(
        node.x + Math.cos(ringALeft) * ringOuter,
        node.y,
        node.z + Math.sin(ringALeft) * ringOuter,
        Math.sin(ringALeft),
        -Math.cos(ringALeft),
        aLx,
        armA.trimPt.y,
        aLz,
        armA.ux,
        armA.uz,
        Math.PI * 0.35,
        5,
      );

      const bellLoop: { x: number; y: number; z: number }[] = [
        { x: filletLeft[0].x, y: node.y, z: filletLeft[0].z },
        {
          x: node.x + Math.cos(armA.az) * (ringOuter - 1.2),
          y: node.y,
          z: node.z + Math.sin(armA.az) * (ringOuter - 1.2),
        },
        {
          x: filletA[filletA.length - 1].x,
          y: node.y,
          z: filletA[filletA.length - 1].z,
        },
      ];
      for (let i = filletA.length - 2; i >= 1; i--) {
        bellLoop.push({ x: filletA[i].x, y: filletA[i].y, z: filletA[i].z });
      }
      bellLoop.push({ x: aRx, y: armA.trimPt.y, z: aRz });
      bellLoop.push({ x: aLx, y: armA.trimPt.y, z: aLz });
      for (let i = filletLeft.length - 2; i >= 1; i--) {
        bellLoop.push({ x: filletLeft[i].x, y: filletLeft[i].y, z: filletLeft[i].z });
      }
      this.buildFanPolygonAsphalt(
        (armA.trimPt.x + node.x + Math.cos(armA.az) * ringOuter) * 0.5,
        (armA.trimPt.y + node.y) * 0.5,
        (armA.trimPt.z + node.z + Math.sin(armA.az) * ringOuter) * 0.5,
        bellLoop,
        this.materialLib.asphalt,
      );

      for (let i = 0; i < filletA.length - 1; i++) arcPts.push(filletA[i]);

      if (sectorSpan < Math.PI * 1.5) {
        const ringSteps = Math.max(4, Math.ceil((sectorSpan * ringOuter) / 4.0));
        for (let i = 0; i <= ringSteps; i++) {
          const ang = ringARight + (sectorSpan * i) / ringSteps;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          arcPts.push({
            x: node.x + ca * ringOuter,
            y: node.y,
            z: node.z + sa * ringOuter,
            nx: ca,
            nz: sa,
          });
        }
      }

      const filletB = this.sampleCornerBezier(
        node.x + Math.cos(ringBLeft) * ringOuter,
        node.y,
        node.z + Math.sin(ringBLeft) * ringOuter,
        Math.sin(ringBLeft),
        -Math.cos(ringBLeft),
        bLx,
        armB.trimPt.y,
        bLz,
        armB.ux,
        armB.uz,
        Math.PI * 0.35,
        5,
      );
      for (let i = 1; i < filletB.length; i++) arcPts.push(filletB[i]);

      if (arcPts.length >= 2) {
        const hasSw = armA.edge.sidewalkWidth > 0 || armB.edge.sidewalkWidth > 0;
        if (hasSw) {
          const swA = armA.edge.sidewalkWidth > 0 ? armA.edge.sidewalkWidth : armB.edge.sidewalkWidth;
          const swB = armB.edge.sidewalkWidth > 0 ? armB.edge.sidewalkWidth : armA.edge.sidewalkWidth;
          this.buildOutwardStripMesh(
            arcPts,
            () => 0,
            () => curbW,
            curbH,
            curbH,
            0,
            CURB_UV_SCALE,
            this.materialLib.curb,
            true,
          );
          this.buildOutwardStripMesh(
            arcPts,
            () => curbW,
            (t) => curbW + THREE.MathUtils.lerp(swA, swB, t),
            swH,
            swH,
            0,
            SIDEWALK_UV_SCALE,
            this.materialLib.sidewalk,
            true,
          );
        } else {
          this.buildOutwardStripMesh(
            arcPts,
            () => 0,
            () => 0.85,
            0.02,
            -0.14,
            -0.14,
            ASPHALT_UV_SCALE,
            this.materialLib.asphaltShoulder,
            false,
          );
        }
      }

      // Dashed white yield line at roundabout entrance across incoming lanes
      if (armA.edge.surface === 'asphalt' && (!armA.edge.def.oneWay || !armA.isFrom)) {
        const yieldS = armA.isFrom
          ? 0.9
          : armA.edge.totalLength - 0.9;
        const yp = this.sampleSplineAtS(armA.edge, yieldS);
        const medianH = armA.edge.def.oneWay ? 0 : armA.edge.medianWidth * 0.5;
        const laneSpan = armA.edge.def.oneWay
          ? yp.width - armA.edge.shoulderWidth * 2
          : armA.edge.lanesPerDir * armA.edge.laneWidth;
        const centerOff = armA.edge.def.oneWay
          ? 0
          : -(medianH + laneSpan * 0.5);
        const dashes = Math.max(3, Math.floor(laneSpan / 0.9));
        for (let d = 0; d < dashes; d++) {
          const frac = (d + 0.5) / dashes - 0.5;
          const off = centerOff + frac * (laneSpan - 0.4);
          stopBars.push({
            x: yp.x + armA.outRx * off,
            y: yp.y + 0.036,
            z: yp.z + armA.outRz * off,
            yaw: Math.atan2(armA.ux, armA.uz) + Math.PI / 2,
            pitch: 0,
            len: 0.48,
          });
        }
      }
    }

    // 3. Landscaped Central Island & Circulatory Lane Markings
    const group = new THREE.Group();
    group.position.set(node.x, node.y, node.z);

    const islandCurb = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(rb.innerRadius, rb.innerRadius + 0.25, 0.22, 32)),
      this.materialLib.curb,
    );
    islandCurb.position.y = 0.11;
    islandCurb.receiveShadow = true;
    group.add(islandCurb);

    const grassDisk = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(rb.innerRadius - 0.4, rb.innerRadius - 0.35, 0.26, 32)),
      this.materialLib.grass,
    );
    grassDisk.position.y = 0.14;
    grassDisk.receiveShadow = true;
    group.add(grassDisk);

    const plinth = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.8, 2.3, 0.8, 12)),
      this.materialLib.concreteLight,
    );
    plinth.position.y = 0.55;
    plinth.castShadow = false;
    group.add(plinth);

    const beaconRing = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 2.2, 12)),
      this.materialLib.darkSteel,
    );
    beaconRing.position.y = 1.9;
    beaconRing.castShadow = false;
    group.add(beaconRing);

    const capLight = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.0, 1.0, 0.25, 12)),
      this.materialLib.beaconAmber,
    );
    capLight.position.y = 3.05;
    group.add(capLight);

    const midR = (rb.innerRadius + rb.outerRadius) * 0.5;
    const dashCount = 20;
    const dashGeo = this.trackGeo(new THREE.BoxGeometry(0.15, 0.025, 2.2));
    const dashInst = new THREE.InstancedMesh(
      dashGeo,
      this.materialLib.roadMarkingWhite,
      dashCount,
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < dashCount; i++) {
      const a = (i / dashCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * midR, 0.036, Math.sin(a) * midR);
      dummy.rotation.set(0, -a, 0);
      dummy.updateMatrix();
      dashInst.setMatrixAt(i, dummy.matrix);
    }
    dashInst.instanceMatrix.needsUpdate = true;
    dashInst.computeBoundingSphere();
    group.add(dashInst);
    this.root.add(group);

    if (this.collision) {
      this.collision.addCenteredBox(
        `rb-island-${node.id}`,
        node.x,
        node.y,
        node.z,
        rb.innerRadius * 1.85,
        0.4,
        rb.innerRadius * 1.85,
        { blockCamera: false, tag: 'roundabout-island' },
      );
    }

    if (node.hasCrosswalks) {
      this.addApproachCrosswalks(node, layout, crosswalkStripes, stopBars);
    }
  }

  private addApproachCrosswalks(
    node: RoadNodeDef,
    layout: JunctionLayout,
    crosswalkStripes: TransformItem[],
    stopBars: TransformItem[],
    stopSigns?: { x: number; y: number; z: number; yaw: number }[],
    stopArms?: Set<number>,
  ): void {
    const cwDepth = INFRASTRUCTURE_SCALE.crosswalkDepth;
    const sbInset = INFRASTRUCTURE_SCALE.stopBarInsetFromCrosswalk;

    for (let idx = 0; idx < layout.arms.length; idx++) {
      const arm = layout.arms[idx];
      const edge = arm.edge;
      if (edge.surface === 'dirt') continue;

      const hasCw = Boolean(node.hasCrosswalks);
      const hasStopSign = Boolean(stopArms?.has(idx));
      if (!hasCw && !hasStopSign) continue;

      const cwFromTrim = cwDepth * 0.5 + 0.7;
      const cwDist = arm.trimDist + cwFromTrim;
      const cwS = arm.isFrom ? cwDist : edge.totalLength - cwDist;
      const cwPt = this.sampleSplineAtS(edge, cwS);
      const yaw = Math.atan2(arm.ux, arm.uz);

      if (hasCw) {
        const halfSpan = Math.max(
          2.2,
          cwPt.width * 0.5 - Math.max(0.35, edge.shoulderWidth) - 0.25,
        );
        for (
          let off = -halfSpan + 0.55;
          off <= halfSpan - 0.55;
          off += INFRASTRUCTURE_SCALE.crosswalkStripeSpacing
        ) {
          crosswalkStripes.push({
            x: cwPt.x + arm.outRx * off,
            y: cwPt.y + 0.036,
            z: cwPt.z + arm.outRz * off,
            yaw,
            pitch: cwPt.pitch * (arm.isFrom ? 1 : -1),
            len: cwDepth,
          });
        }

        // Raised pedestrian refuge island at wide signalized medians
        if (
          node.kind === 'signalized' &&
          !node.downtownCore &&
          !edge.def.oneWay &&
          edge.lanesPerDir >= 2 &&
          edge.medianWidth >= 0.8
        ) {
          const refGeo = this.trackGeo(new THREE.BoxGeometry(0.9, 0.18, 3.0));
          const refMesh = new THREE.Mesh(refGeo, this.materialLib.curb);
          refMesh.position.set(cwPt.x, cwPt.y + 0.09, cwPt.z);
          refMesh.rotation.y = yaw;
          refMesh.receiveShadow = true;
          this.root.add(refMesh);
        }
      }

      // Stop bar placed strictly across incoming right-hand travel lanes (skip outgoing-only oneWay)
      const isIncomingPossible = !edge.def.oneWay || !arm.isFrom;
      if (isIncomingPossible && (node.kind === 'signalized' || hasStopSign || (hasCw && node.kind !== 'roundabout'))) {
        const barDist = hasCw
          ? cwDist + cwDepth * 0.5 + sbInset
          : arm.trimDist + 1.4;
        const barS = arm.isFrom ? barDist : edge.totalLength - barDist;
        const sbPt = this.sampleSplineAtS(edge, barS);

        const sbWidth = edge.def.oneWay
          ? Math.max(2.6, sbPt.width - edge.shoulderWidth * 2 - 0.35)
          : Math.max(2.4, edge.lanesPerDir * edge.laneWidth - 0.35);
        const sbCenterOffset = edge.def.oneWay
          ? 0
          : edge.medianWidth * 0.5 + edge.lanesPerDir * edge.laneWidth * 0.5;

        // Facing INTO node (-arm.u), right-hand incoming lane lies along -arm.outR!
        stopBars.push({
          x: sbPt.x - arm.outRx * sbCenterOffset,
          y: sbPt.y + 0.036,
          z: sbPt.z - arm.outRz * sbCenterOffset,
          yaw: yaw + Math.PI / 2,
          pitch: 0,
          len: sbWidth,
        });

        if (hasStopSign && stopSigns) {
          const signSideOff = sbPt.width * 0.5 + (edge.sidewalkWidth > 0 ? 0.68 : 0.9);
          stopSigns.push({
            x: sbPt.x - arm.outRx * signSideOff,
            y: sbPt.y + (edge.sidewalkWidth > 0 ? INFRASTRUCTURE_SCALE.sidewalkHeight : 0),
            z: sbPt.z - arm.outRz * signSideOff,
            yaw: Math.atan2(arm.ux, arm.uz),
          });
        }
      }
    }
  }

  private buildSignalizedIntersections(): void {
    const mastGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 5.8, 8));
    const armGeo = this.trackGeo(new THREE.CylinderGeometry(0.07, 0.09, 4.4, 8));
    const housingGeo = this.trackGeo(new THREE.BoxGeometry(0.38, 1.24, 0.34));
    const lensGeo = this.trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10));

    for (const node of PHONIX_ROAD_GRAPH.getNodes()) {
      if (node.kind !== 'signalized') continue;

      const mkAspectMat = (colorHex: number, emissiveHex: number) =>
        this.trackMat(
          new THREE.MeshStandardMaterial({
            color: colorHex,
            emissive: emissiveHex,
            emissiveIntensity: 0.15,
            roughness: 0.25,
          }),
        );

      const groupMats: SignalPhaseMatGroup = {
        nsRed: mkAspectMat(0x3a1010, 0xef4444),
        nsAmber: mkAspectMat(0x3a2a08, 0xf59e0b),
        nsGreen: mkAspectMat(0x103a1e, 0x22c55e),
        ewRed: mkAspectMat(0x3a1010, 0xef4444),
        ewAmber: mkAspectMat(0x3a2a08, 0xf59e0b),
        ewGreen: mkAspectMat(0x103a1e, 0x22c55e),
      };
      this.signalGroups.set(node.id, groupMats);

      // Downtown (0,0) already has CityEnvironment's 4 physical signal masts
      if (node.downtownCore) continue;

      const layout = this.junctionLayouts.get(node.id);
      const curbSetback = INFRASTRUCTURE_SCALE.curbWidth + 0.72;

      const cornerConfigs: {
        x: number;
        y: number;
        z: number;
        rotY: number;
        axis: 'ns' | 'ew';
      }[] = [];

      if (layout && layout.arms.length >= 2) {
        for (const arm of layout.arms) {
          const hw = arm.trimPt.width * 0.5;
          // Place mast cleanly on the right-hand sidewalk corner clear of curved curb returns
          const px = arm.trimPt.x + arm.outRx * (hw + curbSetback) + arm.ux * 0.55;
          const pz = arm.trimPt.z + arm.outRz * (hw + curbSetback) + arm.uz * 0.55;
          const rotY = Math.atan2(-arm.outRx, -arm.outRz);
          const axis: 'ns' | 'ew' = Math.abs(arm.ux) > Math.abs(arm.uz) ? 'ew' : 'ns';
          const py =
            arm.trimPt.y +
            (arm.edge.sidewalkWidth > 0 ? INFRASTRUCTURE_SCALE.sidewalkHeight : 0);
          cornerConfigs.push({ x: px, y: py, z: pz, rotY, axis });
        }
      } else {
        const offset = 11.2;
        cornerConfigs.push(
          { x: node.x - offset, y: node.y, z: node.z - offset, rotY: 0, axis: 'ns' },
          { x: node.x + offset, y: node.y, z: node.z + offset, rotY: Math.PI, axis: 'ns' },
          { x: node.x + offset, y: node.y, z: node.z - offset, rotY: -Math.PI / 2, axis: 'ew' },
          { x: node.x - offset, y: node.y, z: node.z + offset, rotY: Math.PI / 2, axis: 'ew' },
        );
      }

      for (const cfg of cornerConfigs) {
        const sigGroup = new THREE.Group();
        sigGroup.position.set(cfg.x, cfg.y, cfg.z);
        sigGroup.rotation.y = cfg.rotY;

        const mast = new THREE.Mesh(mastGeo, this.materialLib.darkSteel);
        mast.position.y = 2.9;
        sigGroup.add(mast);

        const arm = new THREE.Mesh(armGeo, this.materialLib.darkSteel);
        arm.rotation.x = Math.PI / 2;
        arm.position.set(0, 5.65, 2.15);
        sigGroup.add(arm);

        const housing = new THREE.Mesh(housingGeo, this.materialLib.darkSteel);
        housing.position.set(0, 5.35, 3.5);
        sigGroup.add(housing);

        const rMat = cfg.axis === 'ns' ? groupMats.nsRed : groupMats.ewRed;
        const aMat = cfg.axis === 'ns' ? groupMats.nsAmber : groupMats.ewAmber;
        const gMat = cfg.axis === 'ns' ? groupMats.nsGreen : groupMats.ewGreen;

        const aspectPairs: [number, THREE.MeshStandardMaterial][] = [
          [5.72, rMat],
          [5.35, aMat],
          [4.98, gMat],
        ];
        for (const [ly, mat] of aspectPairs) {
          for (const sideX of [-0.2, 0.2]) {
            const lens = new THREE.Mesh(lensGeo, mat);
            lens.rotation.z = Math.PI / 2;
            lens.position.set(sideX, ly, 3.5);
            sigGroup.add(lens);
          }
        }

        this.root.add(sigGroup);
      }
    }

    this.syncSignalMaterials();
  }

  private buildPublicParkingLots(): void {
    const lots: {
      id: string;
      x: number;
      y: number;
      z: number;
      w: number;
      d: number;
    }[] = [
      { id: 'lot-parkside', x: 36, y: 0.0, z: 190, w: 20, d: 14 },
      { id: 'lot-coastal-prom', x: -485, y: 0.9, z: 420, w: 26, d: 14 },
    ];

    const stallLineGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.02, 4.6));
    const stopGeo = this.trackGeo(new THREE.BoxGeometry(1.75, 0.14, 0.22));
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8));
    const lampGeo = this.trackGeo(new THREE.BoxGeometry(0.5, 0.1, 0.35));

    for (const lot of lots) {
      const g = new THREE.Group();
      g.position.set(lot.x, lot.y, lot.z);

      const curbBase = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(lot.w + 0.8, 0.12, lot.d + 0.8)),
        this.materialLib.curb,
      );
      curbBase.position.y = 0.02;
      curbBase.receiveShadow = true;
      g.add(curbBase);

      const pad = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(lot.w, 0.08, lot.d)),
        this.materialLib.asphalt,
      );
      pad.position.y = 0.05;
      pad.receiveShadow = true;
      g.add(pad);

      // Painted parking stalls & wheel stops along north and south rows
      const cols = Math.floor((lot.w - 3) / 3.1);
      const startX = -((cols - 1) * 3.1) * 0.5;
      for (const rowSide of [-1, 1]) {
        const zStall = rowSide * (lot.d * 0.5 - 2.55);
        const zStop = rowSide * (lot.d * 0.5 - 0.85);
        for (let c = 0; c <= cols; c++) {
          const lx = startX + (c - 0.5) * 3.1;
          const line = new THREE.Mesh(stallLineGeo, this.materialLib.roadMarkingWhite);
          line.position.set(lx, 0.095, zStall);
          g.add(line);
        }
        for (let c = 0; c < cols; c++) {
          const sx = startX + c * 3.1;
          const stop = new THREE.Mesh(stopGeo, this.materialLib.concreteLight);
          stop.position.set(sx, 0.14, zStop);
          g.add(stop);
        }
      }

      // Corner lighting poles
      for (const lx of [-lot.w * 0.35, lot.w * 0.35]) {
        const pole = new THREE.Mesh(poleGeo, this.materialLib.darkSteel);
        pole.position.set(lx, 2.65, 0);
        const lamp = new THREE.Mesh(lampGeo, this.materialLib.warmEmissiveLamp);
        lamp.position.set(lx, 5.25, 0);
        g.add(pole, lamp);
      }

      this.root.add(g);
    }
  }

  private buildPedestrianOverpasses(): void {
    const bridges: {
      id: string;
      x: number;
      y: number;
      z: number;
      yaw: number;
      spanLen: number;
    }[] = [
      // Airport Express Pkwy walkable skybridge (spans X across airport-spine-1 at z=285)
      { id: 'ped-bridge-airport', x: 0, y: 0, z: 285, yaw: 0, spanLen: 34 },
      // East Industrial Expressway walkable overpass (spans Z across hwy-east-3 at x=498)
      { id: 'ped-bridge-ind', x: 498, y: 0, z: 0, yaw: Math.PI / 2, spanLen: 36 },
    ];

    const deckH = 6.2;
    const deckW = 3.2;
    const rampRun = 18.0;
    const stepsPerRamp = 28; // 6.2 / 28 = 0.221m step (smoothly walkable under STEP_HEIGHT 0.28!)

    for (const br of bridges) {
      const g = new THREE.Group();
      g.position.set(br.x, br.y, br.z);
      g.rotation.y = br.yaw;

      const cosY = Math.cos(br.yaw);
      const sinY = Math.sin(br.yaw);
      const toWorldXZ = (lx: number, lz: number) => ({
        wx: br.x + lx * cosY + lz * sinY,
        wz: br.z - lx * sinY + lz * cosY,
      });

      // Elevated main deck
      const deck = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(br.spanLen, 0.42, deckW)),
        this.materialLib.concreteLight,
      );
      deck.position.set(0, deckH - 0.21, 0);
      deck.castShadow = true;
      deck.receiveShadow = true;
      g.add(deck);

      // Deck walkway surface strip
      const tread = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(br.spanLen, 0.04, deckW - 0.35)),
        this.materialLib.sidewalk,
      );
      tread.position.set(0, deckH + 0.01, 0);
      tread.receiveShadow = true;
      g.add(tread);

      // Steel guard railings along both deck edges
      const railBarGeo = this.trackGeo(new THREE.BoxGeometry(br.spanLen, 0.08, 0.08));
      for (const rz of [-deckW * 0.5 + 0.1, deckW * 0.5 - 0.1]) {
        const topRail = new THREE.Mesh(railBarGeo, this.materialLib.brushedAluminum);
        topRail.position.set(0, deckH + 1.05, rz);
        const midRail = new THREE.Mesh(railBarGeo, this.materialLib.darkSteel);
        midRail.position.set(0, deckH + 0.55, rz);
        g.add(topRail, midRail);
      }

      // Main deck collider (leaves 5.75m clear headroom beneath for traffic & buses)
      if (this.collision) {
        const deckWBox = Math.abs(br.spanLen * cosY) + Math.abs(deckW * sinY);
        const deckDBox = Math.abs(br.spanLen * sinY) + Math.abs(deckW * cosY);
        this.collision.addCenteredBox(
          `${br.id}-deck`,
          br.x,
          br.y + deckH - 0.42,
          br.z,
          deckWBox,
          0.44,
          deckDBox,
          { blockCamera: false, tag: 'ped-overpass' },
        );
      }

      // Concrete support piers at ends of main span (clear of roadway & sidewalks)
      const pierGeo = this.trackGeo(new THREE.BoxGeometry(1.1, deckH, 1.1));
      const pierOffX = br.spanLen * 0.5 - 1.2;
      for (const px of [-pierOffX, pierOffX]) {
        const pier = new THREE.Mesh(pierGeo, this.materialLib.concreteMid);
        pier.position.set(px, deckH * 0.5 - 0.2, 0);
        pier.castShadow = true;
        g.add(pier);
        if (this.collision) {
          const { wx, wz } = toWorldXZ(px, 0);
          this.collision.addCenteredBox(
            `${br.id}-pier-${px}`,
            wx,
            br.y,
            wz,
            1.15,
            deckH,
            1.15,
            { blockCamera: false, tag: 'overpass-pier' },
          );
        }
      }

      // Stepped approach ramps/stairs on West (-X) and East (+X) sides
      const stepW = rampRun / stepsPerRamp;
      const stepGeo = this.trackGeo(new THREE.BoxGeometry(stepW + 0.08, 0.32, deckW - 0.2));
      const rampLength = Math.hypot(rampRun, deckH);
      const rampPitch = Math.atan2(deckH, rampRun);
      const railRampGeo = this.trackGeo(new THREE.BoxGeometry(rampLength, 0.07, 0.07));

      for (const dir of [-1, 1]) {
        const startX = dir * (br.spanLen * 0.5);
        for (let s = 0; s < stepsPerRamp; s++) {
          const frac = (s + 0.5) / stepsPerRamp;
          const sx = startX + dir * (frac * rampRun);
          const sy = deckH * (1 - frac);
          const st = new THREE.Mesh(stepGeo, this.materialLib.concreteLight);
          st.position.set(sx, sy - 0.16, 0);
          st.receiveShadow = true;
          g.add(st);

          if (this.collision) {
            const { wx, wz } = toWorldXZ(sx, 0);
            const cw = Math.abs((stepW + 0.14) * cosY) + Math.abs((deckW - 0.2) * sinY);
            const cd = Math.abs((stepW + 0.14) * sinY) + Math.abs((deckW - 0.2) * cosY);
            this.collision.addCenteredBox(
              `${br.id}-step-${dir}-${s}`,
              wx,
              br.y + sy - 0.34,
              wz,
              cw,
              0.36,
              cd,
              { blockCamera: false, tag: 'ped-overpass-step' },
            );
          }
        }

        // Angled ramp handrails
        for (const rz of [-deckW * 0.5 + 0.1, deckW * 0.5 - 0.1]) {
          const rRail = new THREE.Mesh(railRampGeo, this.materialLib.brushedAluminum);
          rRail.position.set(startX + dir * rampRun * 0.5, deckH * 0.5 + 0.95, rz);
          rRail.rotation.z = dir === -1 ? rampPitch : -rampPitch;
          g.add(rRail);
        }
      }

      this.root.add(g);
    }
  }

  private buildSignageAndBillboards(): void {
    // 1. District Welcome Monuments
    const baseGeo = this.trackGeo(new THREE.BoxGeometry(5.2, 0.75, 0.95));
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 3.6, 8));
    const boardGeo = this.trackGeo(new THREE.BoxGeometry(4.8, 2.4, 0.16));
    const trimGeo = this.trackGeo(new THREE.BoxGeometry(5.0, 0.14, 0.24));

    for (const spec of DISTRICT_WELCOME_SIGNS) {
      const groundY = Math.max(0, getTerrainHeight(spec.x, spec.z));
      const tex = this.trackTex(
        createDistrictWelcomeTexture(
          spec.title,
          spec.subtitle,
          spec.routeCode,
          spec.accentHex,
        ),
      );
      const faceMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.34,
          metalness: 0.12,
        }),
      );

      const g = new THREE.Group();
      g.position.set(spec.x, groundY, spec.z);
      g.rotation.y = spec.yaw;

      const plinth = new THREE.Mesh(baseGeo, this.materialLib.concreteMid);
      plinth.position.y = 0.38;
      plinth.castShadow = false;
      g.add(plinth);

      for (const px of [-2.15, 2.15]) {
        const post = new THREE.Mesh(postGeo, this.materialLib.darkSteel);
        post.position.set(px, 2.2, 0);
        g.add(post);
      }

      const board = new THREE.Mesh(boardGeo, [
        this.materialLib.darkSteel,
        this.materialLib.darkSteel,
        this.materialLib.darkSteel,
        this.materialLib.darkSteel,
        faceMat,
        faceMat,
      ]);
      board.position.set(0, 2.45, 0);
      board.castShadow = false;
      g.add(board);

      const topTrim = new THREE.Mesh(trimGeo, this.materialLib.brushedAluminum);
      topTrim.position.set(0, 3.72, 0);
      g.add(topTrim);

      this.root.add(g);

      const cos = Math.abs(Math.cos(spec.yaw));
      const sin = Math.abs(Math.sin(spec.yaw));
      this.collision?.addCenteredBox(
        `welcome-sign-${spec.id}`,
        spec.x,
        groundY,
        spec.z,
        5.2 * cos + 1.0 * sin,
        3.85,
        5.2 * sin + 1.0 * cos,
        { blockCamera: true, tag: 'prop' },
      );
    }

    // 2. Overhead Steel Highway Gantries
    const gColGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.32, 7.6, 10));
    const gBeamGeo = this.trackGeo(new THREE.BoxGeometry(1, 0.52, 0.52));
    const gSignGeo = this.trackGeo(new THREE.BoxGeometry(9.6, 2.4, 0.22));

    for (const gantry of HIGHWAY_GANTRY_SPECS) {
      const groundY = Math.max(0, getTerrainHeight(gantry.x, gantry.z));
      const tex = this.trackTex(
        createHighwayGantryTexture(
          gantry.routeShield,
          gantry.shieldColor,
          gantry.primaryDest,
          gantry.secondaryDest,
          gantry.exitTag,
        ),
      );
      const signMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissive: 0x064e3b,
          emissiveMap: tex,
          emissiveIntensity: 0.12,
          roughness: 0.35,
        }),
      );
      this.nightSignMats.push(signMat);

      const g = new THREE.Group();
      g.position.set(gantry.x, groundY, gantry.z);
      g.rotation.y = gantry.yaw;

      const halfSpan = gantry.spanWidth * 0.5;
      for (const sx of [-halfSpan, halfSpan]) {
        const col = new THREE.Mesh(gColGeo, this.materialLib.brushedAluminum);
        col.position.set(sx, 3.8, 0);
        col.castShadow = false;
        g.add(col);
      }

      const beam = new THREE.Mesh(gBeamGeo, this.materialLib.darkSteel);
      beam.scale.set(gantry.spanWidth + 1.0, 1, 1);
      beam.position.set(0, 7.4, 0);
      beam.castShadow = false;
      g.add(beam);

      const board = new THREE.Mesh(gSignGeo, [
        this.materialLib.darkSteel,
        this.materialLib.darkSteel,
        this.materialLib.darkSteel,
        this.materialLib.darkSteel,
        signMat,
        signMat,
      ]);
      board.position.set(0, 6.85, 0);
      board.castShadow = false;
      g.add(board);

      this.root.add(g);

      const gCos = Math.abs(Math.cos(gantry.yaw));
      const gSin = Math.abs(Math.sin(gantry.yaw));
      const cRot = Math.cos(gantry.yaw);
      const sRot = Math.sin(gantry.yaw);
      for (const side of [-1, 1]) {
        const lx = side * halfSpan;
        this.collision?.addCenteredBox(
          `gantry-col-${gantry.id}-${side}`,
          gantry.x + lx * cRot,
          groundY,
          gantry.z - lx * sRot,
          0.9,
          7.6,
          0.9,
          { blockCamera: false, tag: 'pillar' },
        );
      }
      this.collision?.addCenteredBox(
        `gantry-span-${gantry.id}`,
        gantry.x,
        groundY + 5.65,
        gantry.z,
        (gantry.spanWidth + 1.0) * gCos + 0.8 * gSin,
        2.4,
        (gantry.spanWidth + 1.0) * gSin + 0.8 * gCos,
        { blockCamera: false, tag: 'overpass' },
      );
    }

    // 3. Named Intersection Street Blades (every named non-downtown node)
    const bladePostGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.07, 3.2, 8));
    const bladePlateGeo = this.trackGeo(new THREE.BoxGeometry(1.55, 0.38, 0.06));
    const namedNodes = PHONIX_ROAD_NODES.filter(
      (n) =>
        n.name &&
        !n.downtownCore &&
        n.kind !== 'waypoint' &&
        n.kind !== 'tunnel_portal',
    );
    for (const node of namedNodes) {
      const distCode = getSubDistrictAtPosition(node.x, node.z).code;
      const bladeTex = this.trackTex(
        createStreetBladeTexture(node.name!, distCode),
      );
      const bladeMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: bladeTex,
          roughness: 0.34,
          metalness: 0.14,
        }),
      );
      const rOff = this.getNodeApronRadius(node.id) + 1.25;
      const sx = node.x + rOff * 0.72;
      const sz = node.z - rOff * 0.72;
      const sy = node.y;

      const bg = new THREE.Group();
      bg.position.set(sx, sy, sz);

      const post = new THREE.Mesh(bladePostGeo, this.materialLib.brushedAluminum);
      post.position.y = 1.6;
      bg.add(post);

      const bladeA = new THREE.Mesh(bladePlateGeo, [
        this.materialLib.brushedAluminum,
        this.materialLib.brushedAluminum,
        this.materialLib.brushedAluminum,
        this.materialLib.brushedAluminum,
        bladeMat,
        bladeMat,
      ]);
      bladeA.position.y = 3.05;
      bg.add(bladeA);

      this.root.add(bg);
    }

    // 4. Commercial & Civic Road Billboards
    const bbPoleGeo = this.trackGeo(new THREE.CylinderGeometry(0.38, 0.52, 7.2, 10));
    const bbFrameGeo = this.trackGeo(new THREE.BoxGeometry(9.2, 4.7, 0.45));
    const bbFaceGeo = this.trackGeo(new THREE.PlaneGeometry(8.8, 4.35));

    for (const bb of ROAD_BILLBOARD_SPECS) {
      const groundY = Math.max(0, getTerrainHeight(bb.x, bb.z));
      const tex = this.trackTex(
        createBillboardGraphicTexture(
          bb.headline,
          bb.subline,
          bb.badge,
          bb.bgColor,
          bb.accentColor,
        ),
      );
      const faceMat = this.materialLib.createHoloSignMaterial(
        tex,
        'road-billboard',
      );
      this.nightGlowAnchors.push({
        x: bb.x,
        y: groundY + 7.6,
        z: bb.z,
        groundY,
        colorHex: 0xfef3c7,
        size: 7.5,
        poolSize: 0,
      });

      const g = new THREE.Group();
      g.position.set(bb.x, groundY, bb.z);
      g.rotation.y = bb.yaw;

      const pole = new THREE.Mesh(bbPoleGeo, this.materialLib.darkSteel);
      pole.position.y = 3.6;
      pole.castShadow = false;
      g.add(pole);

      const frame = new THREE.Mesh(bbFrameGeo, this.materialLib.scifiNavyPanel);
      frame.position.set(0, 7.6, 0);
      frame.castShadow = false;
      g.add(frame);

      const topTrim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(9.32, 0.14, 0.52)),
        bb.accentColor === '#ff2446'
          ? this.materialLib.killaRedEmissive
          : this.materialLib.neonCyan,
      );
      topTrim.position.set(0, 10.02, 0);
      g.add(topTrim);

      const front = new THREE.Mesh(bbFaceGeo, faceMat);
      front.position.set(0, 7.6, 0.24);
      const back = new THREE.Mesh(bbFaceGeo, faceMat);
      back.position.set(0, 7.6, -0.24);
      back.rotation.y = Math.PI;
      g.add(front, back);

      this.root.add(g);

      this.collision?.addCenteredBox(
        `bb-pole-${bb.id}`,
        bb.x,
        groundY,
        bb.z,
        1.1,
        5.25,
        1.1,
        { blockCamera: false, tag: 'billboard-pole' },
      );
      const bbCos = Math.abs(Math.cos(bb.yaw));
      const bbSin = Math.abs(Math.sin(bb.yaw));
      this.collision?.addCenteredBox(
        `bb-panel-${bb.id}`,
        bb.x,
        groundY + 5.25,
        bb.z,
        9.3 * bbCos + 0.65 * bbSin,
        4.85,
        9.3 * bbSin + 0.65 * bbCos,
        { blockCamera: true, tag: 'billboard' },
      );
    }
  }

  /**
   * Low-detail countrywide horizon proxies (distant mountain peaks, cooling towers,
   * skyscraper silhouettes with glowing neon crowns, desert mesas, lighthouse beacon)
   * so unloaded regions remain visible on the horizon from anywhere in the country.
   */
  private buildDistantHorizonLandmarks(): void {
    const proxySpec: [number, number, number, number, number, number, number?][] = [
      // Central Metropolis high-rises (dark silhouettes + glowing cyan/KILLA crowns)
      [-150, -155, 22, 62, 22, 0x13223b, 0x00f0ff],
      [155, 145, 22, 54, 22, 0x192b49, 0xa855f7],
      [-155, -75, 18, 48, 18, 0x171e29, 0xff2446],
      // Industrial cooling towers & stacks
      [396, -196, 15, 24, 15, 0x4b5563, 0xff7b00],
      [420, -196, 15, 24, 15, 0x4b5563, 0xff7b00],
      [560, 138, 22, 20, 14, 0x3f4c5e],
      // Mountain alpine peaks
      [-245, -745, 95, 48, 95, 0x3b4454],
      [245, -685, 80, 38, 80, 0x434a59],
      [0, -860, 150, 56, 90, 0x334047],
      // Coastal lighthouse headland silhouette
      [-735, 545, 16, 36, 16, 0x64748b, 0x00f0ff],
      // Desert sandstone mesas
      [645, 435, 42, 24, 34, 0x7c3419],
      [430, 795, 54, 28, 40, 0x92400e],
    ];

    const boxGeo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const mesh = new THREE.InstancedMesh(
      boxGeo,
      this.materialLib.farSilhouetteMat,
      proxySpec.length,
    );
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const crownItems: { x: number; y: number; z: number; w: number; d: number; hex: number }[] = [];

    proxySpec.forEach(([x, z, w, h, d, hex, crownHex], idx) => {
      const ground = Math.max(0, getTerrainHeight(x, z));
      dummy.position.set(x, ground + h * 0.5 - 2, z);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      color.setHex(hex);
      mesh.setColorAt(idx, color);
      if (crownHex !== undefined) {
        crownItems.push({ x, y: ground + h - 2.4, z, w: w + 0.8, d: d + 0.8, hex: crownHex });
      }
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.root.add(mesh);

    if (crownItems.length > 0) {
      const crownMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
      );
      const crownInst = new THREE.InstancedMesh(boxGeo, crownMat, crownItems.length);
      crownItems.forEach((c, idx) => {
        dummy.position.set(c.x, c.y, c.z);
        dummy.scale.set(c.w, 1.4, c.d);
        dummy.updateMatrix();
        crownInst.setMatrixAt(idx, dummy.matrix);
        color.setHex(c.hex);
        crownInst.setColorAt(idx, color);
      });
      crownInst.instanceMatrix.needsUpdate = true;
      if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
      crownInst.computeBoundingSphere();
      this.root.add(crownInst);
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
