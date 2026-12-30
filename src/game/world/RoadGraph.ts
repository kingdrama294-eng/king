import * as THREE from 'three';
import { RegionId } from '../types';
import {
  computeRoadCarriagewayWidth,
  ROAD_CATEGORY_SPECS,
  RoadCategory,
  SIGNAL_CYCLE_TIMINGS,
} from './WorldScale';

export interface Vec3Plain {
  x: number;
  y: number;
  z: number;
}

export type RoadNodeKind =
  | 'intersection'
  | 'signalized'
  | 'roundabout'
  | 'cul_de_sac'
  | 'waypoint'
  | 'bridge_end'
  | 'tunnel_portal'
  | 'terminus';

export interface RoundaboutSpec {
  outerRadius: number;
  innerRadius: number;
  lanes: number;
}

export interface RoadNodeDef {
  id: string;
  name?: string;
  x: number;
  y: number;
  z: number;
  kind: RoadNodeKind;
  roundabout?: RoundaboutSpec;
  culDeSacRadius?: number;
  signalPhaseOffset?: number;
  hasCrosswalks?: boolean;
  /** Downtown nodes where CityEnvironment already renders the block pads & crosswalks */
  downtownCore?: boolean;
  /** Marks a terminus node leading to a reserved future-expansion district with a physical barrier */
  futureExpansion?: boolean;
  expansionLabel?: string;
}

export type RoadStructureKind = 'ground' | 'bridge' | 'tunnel' | 'overpass';

export interface RoadEdgeDef {
  id: string;
  name: string;
  regionId?: RegionId;
  fromNodeId: string;
  toNodeId: string;
  roadType: RoadCategory;
  lanesPerDir?: number;
  laneWidth?: number;
  medianWidth?: number;
  shoulderWidth?: number;
  sidewalkWidth?: number;
  speedLimitMs?: number;
  surface?: 'asphalt' | 'dirt';
  oneWay?: boolean;
  routeShield?: string;
  hasParkingBays?: boolean;
  hasTreeMedian?: boolean;
  controlPoints?: Vec3Plain[];
  structure?: RoadStructureKind;
  /** Skip drawing base asphalt/curbs when CityEnvironment already owns that block */
  logicalOnly?: boolean;
  /** Optional width taper overrides at ends (used for bridge/tunnel approaches) */
  startWidthOverride?: number;
  endWidthOverride?: number;
  /** Optional custom elevation sampler or per-control-point Y interpolation */
  useTerrainElevation?: boolean;
  /** Marks an elevated or ramp edge synchronized with the repaired Meridian Skyway route */
  skywayLink?: boolean;
}

export interface SampledSplinePoint {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  rz: number;
  s: number;
  width: number;
  yaw: number;
  pitch: number;
}

export interface SampledRoadEdge {
  def: RoadEdgeDef;
  lanesPerDir: number;
  laneWidth: number;
  medianWidth: number;
  shoulderWidth: number;
  sidewalkWidth: number;
  speedLimitMs: number;
  surface: 'asphalt' | 'dirt';
  baseWidth: number;
  points: SampledSplinePoint[];
  totalLength: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface RoadPolylineDef {
  id: string;
  label: string;
  kind: 'highway' | 'secondary' | 'dirt';
  category?: RoadCategory;
  width: number;
  points: { x: number; z: number }[];
}

export type SignalAspect = 'green' | 'yellow' | 'red';

export interface IntersectionSignalState {
  nodeId: string;
  nsAspect: SignalAspect;
  ewAspect: SignalAspect;
  pedWalkNS: boolean;
  pedWalkEW: boolean;
}

export type ElevationSamplerFn = (x: number, z: number, fallbackY: number) => number;

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();

function computeTrimPoint(
  node: RoadNodeDef,
  towardX: number,
  towardZ: number,
): Vec3Plain {
  if (node.kind === 'roundabout' && node.roundabout) {
    const dx = towardX - node.x;
    const dz = towardZ - node.z;
    const len = Math.hypot(dx, dz) || 1;
    const r = Math.max(2, node.roundabout.outerRadius - 0.6);
    return {
      x: node.x + (dx / len) * r,
      y: node.y,
      z: node.z + (dz / len) * r,
    };
  }
  return { x: node.x, y: node.y, z: node.z };
}

export class RoadNetworkGraph {
  private readonly nodesMap = new Map<string, RoadNodeDef>();
  private readonly edgesMap = new Map<string, SampledRoadEdge>();
  private readonly adjacency = new Map<string, string[]>();
  private readonly incidentEdges = new Map<string, string[]>();
  private readonly orderedNodes: RoadNodeDef[] = [];
  private readonly orderedEdges: SampledRoadEdge[] = [];

  constructor(
    nodeDefs: RoadNodeDef[],
    edgeDefs: RoadEdgeDef[],
    elevationSampler?: ElevationSamplerFn,
  ) {
    for (const n of nodeDefs) {
      this.nodesMap.set(n.id, n);
      this.adjacency.set(n.id, []);
      this.incidentEdges.set(n.id, []);
      this.orderedNodes.push(n);
    }

    for (const edgeDef of edgeDefs) {
      const fromNode = this.nodesMap.get(edgeDef.fromNodeId);
      const toNode = this.nodesMap.get(edgeDef.toNodeId);
      if (!fromNode || !toNode) {
        continue;
      }

      const sampled = this.sampleEdge(edgeDef, fromNode, toNode, elevationSampler);
      this.edgesMap.set(edgeDef.id, sampled);
      this.orderedEdges.push(sampled);

      this.adjacency.get(fromNode.id)!.push(edgeDef.id);
      if (!edgeDef.oneWay) {
        this.adjacency.get(toNode.id)!.push(edgeDef.id);
      }
      this.incidentEdges.get(fromNode.id)!.push(edgeDef.id);
      if (toNode.id !== fromNode.id) {
        this.incidentEdges.get(toNode.id)!.push(edgeDef.id);
      }
    }
  }

  private sampleEdge(
    def: RoadEdgeDef,
    fromNode: RoadNodeDef,
    toNode: RoadNodeDef,
    elevationSampler?: ElevationSamplerFn,
  ): SampledRoadEdge {
    const spec = ROAD_CATEGORY_SPECS[def.roadType];
    const lanesPerDir = def.lanesPerDir ?? spec.defaultLanesPerDir;
    const laneWidth = def.laneWidth ?? spec.laneWidth;
    const medianWidth = def.medianWidth ?? spec.medianWidth;
    const shoulderWidth = def.shoulderWidth ?? spec.shoulderWidth;
    const sidewalkWidth = def.sidewalkWidth ?? spec.sidewalkWidth;
    const speedLimitMs = def.speedLimitMs ?? spec.speedLimitMs;
    const surface = def.surface ?? spec.surface;
    const baseWidth = computeRoadCarriagewayWidth(
      lanesPerDir,
      laneWidth,
      medianWidth,
      shoulderWidth,
      Boolean(def.oneWay),
    );

    const interior = def.controlPoints ?? [];
    const firstAim = interior.length > 0 ? interior[0] : toNode;
    const lastAim = interior.length > 0 ? interior[interior.length - 1] : fromNode;

    const pStart = computeTrimPoint(fromNode, firstAim.x, firstAim.z);
    const pEnd = computeTrimPoint(toNode, lastAim.x, lastAim.z);

    const rawPts: THREE.Vector3[] = [
      new THREE.Vector3(pStart.x, pStart.y, pStart.z),
      ...interior.map((cp) => new THREE.Vector3(cp.x, cp.y, cp.z)),
      new THREE.Vector3(pEnd.x, pEnd.y, pEnd.z),
    ];

    // Deduplicate near-identical consecutive points
    const cleanPts: THREE.Vector3[] = [];
    for (const pt of rawPts) {
      if (
        cleanPts.length === 0 ||
        cleanPts[cleanPts.length - 1].distanceToSquared(pt) > 0.25
      ) {
        cleanPts.push(pt);
      }
    }
    if (cleanPts.length === 1) {
      cleanPts.push(cleanPts[0].clone().add(new THREE.Vector3(0, 0, 1)));
    }

    const curve = new THREE.CatmullRomCurve3(cleanPts, false, 'centripetal', 0.45);
    const approxLen = curve.getLength();
    const stepSize = interior.length > 0 ? 4.0 : 8.0;
    const sampleCount = Math.max(6, Math.ceil(approxLen / stepSize));

    const points: SampledSplinePoint[] = [];
    const startW = def.startWidthOverride ?? baseWidth;
    const endW = def.endWidthOverride ?? baseWidth;

    let accumS = 0;
    let prevPos: THREE.Vector3 | null = null;

    for (let i = 0; i <= sampleCount; i++) {
      const u = i / sampleCount;
      const pt = curve.getPointAt(u, _tmpVecA);
      const tan = curve.getTangentAt(u, _tmpVecB).normalize();

      const elev =
        def.useTerrainElevation && elevationSampler
          ? elevationSampler(pt.x, pt.z, pt.y)
          : pt.y;

      if (prevPos) {
        accumS += Math.hypot(pt.x - prevPos.x, elev - prevPos.y, pt.z - prevPos.z);
      } else {
        prevPos = new THREE.Vector3();
      }
      prevPos.set(pt.x, elev, pt.z);

      const horizLen = Math.hypot(tan.x, tan.z) || 1;
      const hx = tan.x / horizLen;
      const hz = tan.z / horizLen;
      // Right-hand perpendicular vector in XZ plane (+right when facing tangent)
      const rx = -hz;
      const rz = hx;

      // Smooth width taper at first/last 28% when transitioning widths (e.g. highway -> bridge/tunnel)
      let width = baseWidth;
      if (Math.abs(startW - baseWidth) > 0.1 && u < 0.3) {
        const t = Math.min(1, u / 0.3);
        const sT = t * t * (3 - 2 * t);
        width = THREE.MathUtils.lerp(startW, baseWidth, sT);
      } else if (Math.abs(endW - baseWidth) > 0.1 && u > 0.7) {
        const t = Math.min(1, (u - 0.7) / 0.3);
        const sT = t * t * (3 - 2 * t);
        width = THREE.MathUtils.lerp(baseWidth, endW, sT);
      }

      const yaw = Math.atan2(hx, hz);
      const pitch = Math.atan2(tan.y, horizLen);

      points.push({
        x: pt.x,
        y: elev,
        z: pt.z,
        tx: tan.x,
        ty: tan.y,
        tz: tan.z,
        rx,
        rz,
        s: accumS,
        width,
        yaw,
        pitch,
      });
    }

    // Recompute pitch cleanly from consecutive sampled elevations
    for (let i = 0; i < points.length; i++) {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const ds = Math.hypot(b.x - a.x, b.z - a.z);
      if (ds > 0.05) {
        points[i].pitch = Math.atan2(b.y - a.y, ds);
      }
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }

    return {
      def,
      lanesPerDir,
      laneWidth,
      medianWidth,
      shoulderWidth,
      sidewalkWidth,
      speedLimitMs,
      surface,
      baseWidth,
      points,
      totalLength: accumS,
      bounds: { minX, maxX, minZ, maxZ },
    };
  }

  public getNodes(): readonly RoadNodeDef[] {
    return this.orderedNodes;
  }

  public getEdges(): readonly SampledRoadEdge[] {
    return this.orderedEdges;
  }

  public getNode(id: string): RoadNodeDef | undefined {
    return this.nodesMap.get(id);
  }

  public getEdge(id: string): SampledRoadEdge | undefined {
    return this.edgesMap.get(id);
  }

  public getConnectedEdgeIds(nodeId: string): readonly string[] {
    return this.adjacency.get(nodeId) ?? [];
  }

  public getIncidentEdgeIds(nodeId: string): readonly string[] {
    return this.incidentEdges.get(nodeId) ?? [];
  }

  /**
   * Samples world position and forward direction along any specific lane on an edge.
   * direction: +1 (fromNode -> toNode), -1 (toNode -> fromNode).
   * laneIndex: 0 = innermost lane next to centerline/median, rising outward.
   */
  public sampleLanePoint(
    edgeId: string,
    direction: 1 | -1,
    laneIndex: number,
    distanceS: number,
    outPos: THREE.Vector3,
    outDir: THREE.Vector3,
  ): boolean {
    const edge = this.edgesMap.get(edgeId);
    if (!edge || edge.points.length < 2) return false;

    const clampedS = THREE.MathUtils.clamp(distanceS, 0, edge.totalLength);
    const pts = edge.points;

    let lo = 0;
    let hi = pts.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].s <= clampedS) lo = mid;
      else hi = mid;
    }

    const p0 = pts[lo];
    const p1 = pts[hi];
    const segLen = Math.max(0.0001, p1.s - p0.s);
    const t = THREE.MathUtils.clamp((clampedS - p0.s) / segLen, 0, 1);

    const cx = THREE.MathUtils.lerp(p0.x, p1.x, t);
    const cy = THREE.MathUtils.lerp(p0.y, p1.y, t);
    const cz = THREE.MathUtils.lerp(p0.z, p1.z, t);
    const rx = THREE.MathUtils.lerp(p0.rx, p1.rx, t);
    const rz = THREE.MathUtils.lerp(p0.rz, p1.rz, t);
    const tx = THREE.MathUtils.lerp(p0.tx, p1.tx, t);
    const ty = THREE.MathUtils.lerp(p0.ty, p1.ty, t);
    const tz = THREE.MathUtils.lerp(p0.tz, p1.tz, t);

    const safeLane = THREE.MathUtils.clamp(laneIndex, 0, Math.max(0, edge.lanesPerDir - 1));
    const medianHalf = edge.def.oneWay ? 0 : edge.medianWidth * 0.5;
    // Right-hand driving: direction +1 shifts along +right; direction -1 shifts along -right
    const lateralOffset = (medianHalf + (safeLane + 0.5) * edge.laneWidth) * direction;

    outPos.set(cx + rx * lateralOffset, cy, cz + rz * lateralOffset);
    outDir.set(tx * direction, ty * direction, tz * direction).normalize();
    return true;
  }

  /**
   * Finds the nearest road graph node to any XZ point.
   */
  public findNearestNode(x: number, z: number): RoadNodeDef | undefined {
    let best: RoadNodeDef | undefined;
    let bestDistSq = Infinity;
    for (const n of this.orderedNodes) {
      const dSq = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = n;
      }
    }
    return best;
  }

  /**
   * Shortest-distance path (Dijkstra) between two node IDs across the road graph.
   */
  public findShortestPath(
    fromNodeId: string,
    toNodeId: string,
  ): { nodeIds: string[]; edgeIds: string[]; totalDistance: number } | null {
    if (!this.nodesMap.has(fromNodeId) || !this.nodesMap.has(toNodeId)) {
      return null;
    }
    if (fromNodeId === toNodeId) {
      return { nodeIds: [fromNodeId], edgeIds: [], totalDistance: 0 };
    }

    const dist = new Map<string, number>();
    const prevNode = new Map<string, string>();
    const prevEdge = new Map<string, string>();
    const visited = new Set<string>();
    const queue: string[] = [fromNodeId];
    dist.set(fromNodeId, 0);

    while (queue.length > 0) {
      let bestIdx = 0;
      let bestD = dist.get(queue[0]) ?? Infinity;
      for (let i = 1; i < queue.length; i++) {
        const d = dist.get(queue[i]) ?? Infinity;
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      }
      const u = queue.splice(bestIdx, 1)[0];
      if (u === toNodeId) break;
      if (visited.has(u)) continue;
      visited.add(u);

      const adjEdges = this.adjacency.get(u) ?? [];
      for (const eid of adjEdges) {
        const edge = this.edgesMap.get(eid);
        if (!edge) continue;
        const v =
          edge.def.fromNodeId === u
            ? edge.def.toNodeId
            : !edge.def.oneWay
              ? edge.def.fromNodeId
              : null;
        if (!v || visited.has(v)) continue;
        const alt = bestD + edge.totalLength;
        if (alt < (dist.get(v) ?? Infinity)) {
          dist.set(v, alt);
          prevNode.set(v, u);
          prevEdge.set(v, eid);
          queue.push(v);
        }
      }
    }

    if (!prevNode.has(toNodeId)) return null;

    const nodeIds: string[] = [toNodeId];
    const edgeIds: string[] = [];
    let cur = toNodeId;
    while (cur !== fromNodeId) {
      const pe = prevEdge.get(cur)!;
      const pn = prevNode.get(cur)!;
      edgeIds.push(pe);
      nodeIds.push(pn);
      cur = pn;
    }
    nodeIds.reverse();
    edgeIds.reverse();
    return { nodeIds, edgeIds, totalDistance: dist.get(toNodeId) ?? 0 };
  }

  /**
   * High-level GPS helper returning the shortest connected road route between two XZ coordinates.
   */
  public findDistrictRoute(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
  ): { nodeIds: string[]; edgeIds: string[]; totalDistance: number } | null {
    const startNode = this.findNearestNode(fromX, fromZ);
    const endNode = this.findNearestNode(toX, toZ);
    if (!startNode || !endNode) return null;
    return this.findShortestPath(startNode.id, endNode.id);
  }

  /**
   * Computes connected components ignoring edge direction (undirected connectivity check).
   */
  public getConnectedComponents(): string[][] {
    const undir = new Map<string, string[]>();
    for (const n of this.orderedNodes) undir.set(n.id, []);
    for (const e of this.orderedEdges) {
      undir.get(e.def.fromNodeId)?.push(e.def.toNodeId);
      undir.get(e.def.toNodeId)?.push(e.def.fromNodeId);
    }

    const seen = new Set<string>();
    const comps: string[][] = [];
    for (const n of this.orderedNodes) {
      if (seen.has(n.id)) continue;
      const comp: string[] = [];
      const stack = [n.id];
      seen.add(n.id);
      while (stack.length > 0) {
        const cur = stack.pop()!;
        comp.push(cur);
        for (const nxt of undir.get(cur) ?? []) {
          if (!seen.has(nxt)) {
            seen.add(nxt);
            stack.push(nxt);
          }
        }
      }
      comps.push(comp);
    }
    return comps;
  }

  /**
   * Generates simplified world-map polylines directly from sampled graph curves & roundabouts.
   */
  public toPolylines(): RoadPolylineDef[] {
    const out: RoadPolylineDef[] = [];

    for (const edge of this.orderedEdges) {
      const kind: RoadPolylineDef['kind'] =
        edge.def.roadType === 'highway'
          ? 'highway'
          : edge.def.roadType === 'dirt'
            ? 'dirt'
            : 'secondary';
      // Decimate points gently for crisp 2D map rendering
      const step = Math.max(1, Math.floor(edge.points.length / 18));
      const pts: { x: number; z: number }[] = [];
      for (let i = 0; i < edge.points.length; i += step) {
        pts.push({ x: edge.points[i].x, z: edge.points[i].z });
      }
      const last = edge.points[edge.points.length - 1];
      if (pts[pts.length - 1].x !== last.x || pts[pts.length - 1].z !== last.z) {
        pts.push({ x: last.x, z: last.z });
      }

      out.push({
        id: edge.def.id,
        label: edge.def.name,
        kind,
        category: edge.def.roadType,
        width: edge.baseWidth,
        points: pts,
      });
    }

    for (const node of this.orderedNodes) {
      if (node.kind === 'roundabout' && node.roundabout) {
        const ringR = (node.roundabout.outerRadius + node.roundabout.innerRadius) * 0.5;
        const pts: { x: number; z: number }[] = [];
        for (let i = 0; i <= 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          pts.push({
            x: node.x + Math.cos(a) * ringR,
            z: node.z + Math.sin(a) * ringR,
          });
        }
        out.push({
          id: `map-${node.id}`,
          label: node.name ?? 'Roundabout',
          kind: 'highway',
          width: node.roundabout.outerRadius - node.roundabout.innerRadius,
          points: pts,
        });
      }
    }

    return out;
  }
}

/**
 * Real-time Traffic Signal Phase Controller shared between RoadNetwork visuals,
 * Traffic AI (Stage 3), and Pedestrian Crosswalk AI (Stage 7).
 */
export class TrafficSignalController {
  private elapsed = 0;
  private readonly states = new Map<string, IntersectionSignalState>();

  constructor(nodes: readonly RoadNodeDef[]) {
    for (const n of nodes) {
      if (n.kind === 'signalized') {
        this.states.set(n.id, {
          nodeId: n.id,
          nsAspect: 'green',
          ewAspect: 'red',
          pedWalkNS: true,
          pedWalkEW: false,
        });
      }
    }
    this.recomputeStates();
  }

  public update(dt: number): void {
    this.elapsed += dt;
    this.recomputeStates();
  }

  private recomputeStates(): void {
    const g = SIGNAL_CYCLE_TIMINGS.greenDuration;
    const y = SIGNAL_CYCLE_TIMINGS.yellowDuration;
    const r = SIGNAL_CYCLE_TIMINGS.allRedDuration;
    const halfCycle = g + y + r;
    const fullCycle = halfCycle * 2;

    for (const [id, st] of this.states) {
      const node = PHONIX_ROAD_GRAPH.getNode(id);
      const offset = node?.signalPhaseOffset ?? 0;
      const t = (((this.elapsed + offset) % fullCycle) + fullCycle) % fullCycle;

      if (t < g) {
        st.nsAspect = 'green';
        st.ewAspect = 'red';
        st.pedWalkNS = t < g - 2.2;
        st.pedWalkEW = false;
      } else if (t < g + y) {
        st.nsAspect = 'yellow';
        st.ewAspect = 'red';
        st.pedWalkNS = false;
        st.pedWalkEW = false;
      } else if (t < halfCycle) {
        st.nsAspect = 'red';
        st.ewAspect = 'red';
        st.pedWalkNS = false;
        st.pedWalkEW = false;
      } else if (t < halfCycle + g) {
        st.nsAspect = 'red';
        st.ewAspect = 'green';
        st.pedWalkNS = false;
        st.pedWalkEW = t - halfCycle < g - 2.2;
      } else if (t < halfCycle + g + y) {
        st.nsAspect = 'red';
        st.ewAspect = 'yellow';
        st.pedWalkNS = false;
        st.pedWalkEW = false;
      } else {
        st.nsAspect = 'red';
        st.ewAspect = 'red';
        st.pedWalkNS = false;
        st.pedWalkEW = false;
      }
    }
  }

  public getState(nodeId: string): IntersectionSignalState | undefined {
    return this.states.get(nodeId);
  }
}

// ============================================================================
// COUNTRYWIDE PHONIX ROAD GRAPH DEFINITION (1 unit = 1 meter)
// ============================================================================

export const PHONIX_ROAD_NODES: RoadNodeDef[] = [
  // 1. Downtown Core (CityEnvironment blocks)
  { id: 'cen-0', name: 'Central Plaza Cross', x: 0, y: 0, z: 0, kind: 'signalized', signalPhaseOffset: 0, hasCrosswalks: true, downtownCore: true },
  { id: 'cen-n', x: 0, y: 0, z: -72.5, kind: 'intersection', downtownCore: true },
  { id: 'cen-s', x: 0, y: 0, z: 72.5, kind: 'intersection', downtownCore: true },
  { id: 'cen-w', x: -72.5, y: 0, z: 0, kind: 'intersection', downtownCore: true },
  { id: 'cen-e', x: 72.5, y: 0, z: 0, kind: 'intersection', downtownCore: true },
  { id: 'cen-nw', x: -72.5, y: 0, z: -72.5, kind: 'intersection', downtownCore: true },
  { id: 'cen-ne', x: 72.5, y: 0, z: -72.5, kind: 'intersection', downtownCore: true },
  { id: 'cen-sw', x: -72.5, y: 0, z: 72.5, kind: 'intersection', downtownCore: true },
  { id: 'cen-se', x: 72.5, y: 0, z: 72.5, kind: 'intersection', downtownCore: true },

  // 2. Central Metropolis Inner Ring (±118m)
  { id: 'in-n', name: 'Inner North Signal', x: 0, y: 0, z: -118, kind: 'signalized', signalPhaseOffset: 4.5, hasCrosswalks: true },
  { id: 'in-s', name: 'Inner South Signal', x: 0, y: 0, z: 118, kind: 'signalized', signalPhaseOffset: 4.5, hasCrosswalks: true },
  { id: 'in-w', name: 'Inner West Signal', x: -118, y: 0, z: 0, kind: 'signalized', signalPhaseOffset: 9.0, hasCrosswalks: true },
  { id: 'in-e', name: 'Inner East Signal', x: 118, y: 0, z: 0, kind: 'signalized', signalPhaseOffset: 9.0, hasCrosswalks: true },
  { id: 'in-nw', x: -118, y: 0, z: -118, kind: 'intersection', hasCrosswalks: false },
  { id: 'in-ne', x: 118, y: 0, z: -118, kind: 'intersection', hasCrosswalks: false },
  { id: 'in-sw', x: -118, y: 0, z: 118, kind: 'intersection', hasCrosswalks: false },
  { id: 'in-se', x: 118, y: 0, z: 118, kind: 'intersection', hasCrosswalks: false },

  // Bus Terminal Local Street junctions (x = 186)
  { id: 'bus-st-n', name: 'Transit Ave & E Blvd', x: 186, y: 0, z: 0, kind: 'intersection', hasCrosswalks: true },
  { id: 'bus-st-s', name: 'Transit Ave & S Ring', x: 186, y: 0, z: 118, kind: 'intersection', hasCrosswalks: true },

  // 3. Central Metropolis Outer Boulevard (±216m)
  { id: 'out-n', name: 'Outer North Signal', x: 0, y: 0, z: -216, kind: 'signalized', signalPhaseOffset: 11.0, hasCrosswalks: true },
  // KILLA Tower Service Annex driveway & truck turnaround bay (KILLA Campus)
  { id: 'killa-srv-jct', name: 'KILLA Service Gate Jct', x: 0, y: 0, z: -165, kind: 'intersection', hasCrosswalks: false },
  { id: 'killa-srv-bay', name: 'Service Annex Truck Bay', x: -16, y: 0, z: -165, kind: 'cul_de_sac', culDeSacRadius: 6.2 },
  { id: 'out-s', name: 'Outer South Signal', x: 0, y: 0, z: 216, kind: 'signalized', signalPhaseOffset: 11.0, hasCrosswalks: true },
  { id: 'out-w', name: 'Outer West Signal', x: -216, y: 0, z: 0, kind: 'signalized', signalPhaseOffset: 2.0, hasCrosswalks: true },
  { id: 'out-e', name: 'Outer East Signal', x: 216, y: 0, z: 0, kind: 'signalized', signalPhaseOffset: 2.0, hasCrosswalks: true },
  { id: 'out-nw', x: -216, y: 0, z: -216, kind: 'intersection' },
  { id: 'out-ne', x: 216, y: 0, z: -216, kind: 'intersection' },
  { id: 'out-sw', x: -216, y: 0, z: 216, kind: 'intersection' },
  { id: 'out-se', x: 216, y: 0, z: 216, kind: 'intersection' },

  // 4. Regional Gateway Roundabouts
  {
    id: 'rb-south-hub',
    name: 'South Gateway Roundabout',
    x: 0,
    y: 0,
    z: 242,
    kind: 'roundabout',
    roundabout: { outerRadius: 20.5, innerRadius: 9.0, lanes: 2 },
    hasCrosswalks: true,
  },
  {
    id: 'rb-east-gateway',
    name: 'Industrial Gateway Roundabout',
    x: 305,
    y: 0,
    z: 0,
    kind: 'roundabout',
    roundabout: { outerRadius: 19.5, innerRadius: 8.5, lanes: 2 },
    hasCrosswalks: true,
  },
  {
    id: 'rb-west-oakridge',
    name: 'Oakridge Village Roundabout',
    x: -545,
    y: 0,
    z: 0,
    kind: 'roundabout',
    roundabout: { outerRadius: 16.0, innerRadius: 6.5, lanes: 2 },
    hasCrosswalks: true,
  },
  {
    id: 'rb-north-foothills',
    name: 'Alpine Foothills Roundabout',
    x: 0,
    y: 0,
    z: -310,
    kind: 'roundabout',
    roundabout: { outerRadius: 18.5, innerRadius: 8.0, lanes: 2 },
  },

  // 5. East Industrial Grid
  { id: 'ind-440', name: 'Power Grid Ave Crossing', x: 440, y: 0, z: 0, kind: 'signalized', signalPhaseOffset: 6.0, hasCrosswalks: true },
  { id: 'ind-560', name: 'Shipping Yard Crossing', x: 560, y: 0, z: 0, kind: 'signalized', signalPhaseOffset: 13.0, hasCrosswalks: true },
  { id: 'ind-680', name: 'Refinery Ave Crossing', x: 680, y: 0, z: 0, kind: 'intersection', hasCrosswalks: true },
  { id: 'ind-east-end', name: 'East Port Junction', x: 765, y: 0, z: 0, kind: 'intersection', hasCrosswalks: true },
  { id: 'ind-440-n', name: 'Substation Yard Court', x: 440, y: 0, z: -158, kind: 'cul_de_sac', culDeSacRadius: 6.6 },
  { id: 'ind-440-s', x: 440, y: 0, z: 182, kind: 'intersection' },
  { id: 'ind-560-n', name: 'Logistics North Court', x: 560, y: 0, z: -165, kind: 'cul_de_sac', culDeSacRadius: 7.4 },
  { id: 'ind-560-s', x: 560, y: 0, z: 182, kind: 'intersection' },
  { id: 'ind-680-n', name: 'Refinery North Turnaround', x: 684, y: 0, z: -176, kind: 'cul_de_sac', culDeSacRadius: 8.5 },
  { id: 'ind-680-s', x: 680, y: 0, z: 182, kind: 'intersection' },

  // 6. West Heartland & Silver Creek Bridge
  { id: 'bridge-e', x: -385, y: 0.28, z: 0, kind: 'bridge_end' },
  { id: 'bridge-w', x: -455, y: 0.28, z: 0, kind: 'bridge_end' },
  { id: 'west-end', x: -680, y: 0, z: 0, kind: 'intersection' },
  { id: 'oakridge-sq', name: 'Oakridge Village Square', x: -545, y: 0, z: -85, kind: 'intersection', hasCrosswalks: true },
  { id: 'oakridge-split', x: -545, y: 0, z: -135, kind: 'intersection' },
  { id: 'oakridge-n', x: -545, y: 0, z: -210, kind: 'intersection' },
  { id: 'redwood-farm', name: 'Redwood Valley Farmstead', x: -676, y: 0.2, z: -228, kind: 'cul_de_sac', culDeSacRadius: 8.2 },

  // 7. North Alpine Pass & Tunnel
  { id: 'tun-south', x: 0, y: 0.35, z: -415, kind: 'tunnel_portal' },
  { id: 'tun-north', x: 0, y: 2.9, z: -505, kind: 'tunnel_portal' },
  { id: 'alpine-valley', name: 'Alpine Timber Valley', x: 0, y: 5.2, z: -640, kind: 'intersection' },
  { id: 'crystal-falls', name: 'Crystal Falls Overlook', x: 132, y: 5.2, z: -660, kind: 'cul_de_sac', culDeSacRadius: 9.5 },

  // 8. Sapphire Coastal Highway & Bay Causeway Bridge
  { id: 'coast-jct', name: 'Sapphire Harbor Junction', x: -395, y: 0.96, z: 446, kind: 'intersection', hasCrosswalks: true },
  { id: 'patrol-srv-jct', name: 'Harbor Patrol Road Jct', x: -268, y: 1.52, z: 448, kind: 'intersection' },
  { id: 'patrol-srv-bay', name: 'KILLA Harbor Patrol Station', x: -268, y: 0.96, z: 512, kind: 'cul_de_sac', culDeSacRadius: 8.5 },
  { id: 'coast-pier', name: 'Sapphire Coastal Mid', x: -580, y: 0.96, z: 446, kind: 'intersection', hasCrosswalks: true },
  { id: 'coast-west', name: 'Lighthouse Headland Rd', x: -720, y: 0.96, z: 446, kind: 'intersection' },
  { id: 'bay-bridge-w', x: -178, y: 2.35, z: 448, kind: 'bridge_end' },
  { id: 'bay-bridge-e', x: -64, y: 2.35, z: 448, kind: 'bridge_end' },

  // 9. Stage 2 Elevated South Bypass Skyway (y=7.8m over x=0) & Airport Express Spine
  { id: 'coastal-interchange', name: 'Coastal Skyway Interchange', x: -225, y: 0.28, z: 360, kind: 'intersection' },
  { id: 'elev-w-top', x: -118, y: 7.8, z: 336, kind: 'waypoint' },
  { id: 'elev-e-top', x: 118, y: 7.8, z: 336, kind: 'waypoint' },
  { id: 'desert-interchange', name: 'Desert Skyway Interchange', x: 225, y: 0.08, z: 358, kind: 'intersection' },

  { id: 'south-under-skyway', name: 'South Express Crossing', x: 0, y: 0, z: 336, kind: 'intersection' },
  { id: 'airport-gate', name: 'PHONIX Airport Interchange', x: 118, y: 0, z: 434, kind: 'signalized', signalPhaseOffset: 5.5, hasCrosswalks: true },
  { id: 'airport-terminal-n', name: 'Airport Terminal North Bay', x: 146, y: 0, z: 585, kind: 'intersection', hasCrosswalks: true },
  { id: 'airport-terminal-s', name: 'Airport Terminal Departures', x: 146, y: 0, z: 715, kind: 'intersection', hasCrosswalks: true },

  // 10. Stage 2 Foothills Cut-and-Cover Underpass Tunnel (z=-362, passes underneath North Alpine Parkway!)
  { id: 'tun-fw-w-entry', x: -165, y: 0.15, z: -362, kind: 'intersection' },
  { id: 'tun-fw-w-portal', x: -54, y: -4.5, z: -362, kind: 'tunnel_portal' },
  { id: 'tun-fw-e-portal', x: 54, y: -4.5, z: -362, kind: 'tunnel_portal' },
  { id: 'tun-fw-e-exit', x: 165, y: 0.1, z: -362, kind: 'intersection' },

  // 11. Sunstone Desert Route
  { id: 'des-outpost', name: 'Sunstone Route Outpost', x: 475, y: 0.1, z: 530, kind: 'intersection', hasCrosswalks: true },
  { id: 'des-radar', name: 'Solar & Radar Array', x: 695, y: 0.1, z: 675, kind: 'intersection' },

  // 12. Expanded Urban & Regional Neighborhood Junctions, Commercial Streets & Cul-de-Sacs
  // Central Metropolis outer/inner connectors & residential courts
  { id: 'out-nw-118', name: 'North Belt & Meridian Ave', x: -118, y: 0, z: -216, kind: 'intersection', hasCrosswalks: true },
  { id: 'out-ne-118', name: 'North Belt & Medical Blvd', x: 118, y: 0, z: -216, kind: 'intersection', hasCrosswalks: true },
  { id: 'out-se-118', name: 'South Belt & University Way', x: 118, y: 0, z: 216, kind: 'intersection', hasCrosswalks: true },
  { id: 'out-sw-court', name: 'Westgate Court Junction', x: -196, y: 0, z: 216, kind: 'intersection' },
  { id: 'cds-sw-court', name: 'Westgate Oaks Court', x: -196, y: 0, z: 276, kind: 'cul_de_sac', culDeSacRadius: 10.0 },
  { id: 'jct-w-n', name: 'Westgate Maple Junction', x: -216, y: 0, z: -118, kind: 'intersection', hasCrosswalks: true },
  { id: 'cds-w-n', name: 'Maple Grove Cul-de-Sac', x: -268, y: 0, z: -118, kind: 'cul_de_sac', culDeSacRadius: 10.5 },
  { id: 'jct-w-s', name: 'Westgate Willow Junction', x: -216, y: 0, z: 118, kind: 'intersection', hasCrosswalks: true },
  { id: 'cds-w-s', name: 'Willow Creek Court', x: -268, y: 0, z: 118, kind: 'cul_de_sac', culDeSacRadius: 10.5 },
  { id: 'jct-e-n', name: 'Eastgate Pine Junction', x: 216, y: 0, z: -112, kind: 'intersection', hasCrosswalks: true },
  { id: 'cds-e-n', name: 'Pinehurst Terrace Court', x: 272, y: 0, z: -112, kind: 'cul_de_sac', culDeSacRadius: 10.0 },
  { id: 'jct-e-s', name: 'Eastgate Cedar Junction', x: 216, y: 0, z: 118, kind: 'intersection', hasCrosswalks: true },
  { id: 'cds-e-s', name: 'Cedar Ridge Cul-de-Sac', x: 272, y: 0, z: 118, kind: 'cul_de_sac', culDeSacRadius: 10.0 },

  // Industrial District North Service Corridor & Eastport Dock Cul-de-Sac
  { id: 'ind-440-m', name: 'Substation Service Ave W', x: 440, y: 0, z: -128, kind: 'intersection' },
  { id: 'ind-560-m', name: 'Foundry Service Ave C', x: 560, y: 0, z: -128, kind: 'intersection' },
  { id: 'ind-680-m', name: 'Refinery Service Ave E', x: 680, y: 0, z: -128, kind: 'intersection' },
  { id: 'ind-port-cds', name: 'Eastport Logistics Court', x: 772, y: 0, z: 95, kind: 'cul_de_sac', culDeSacRadius: 10.5 },

  // Coastal Villas Hillside Residential Court
  { id: 'coast-villa-entry', name: 'Bayview Villa Turnoff', x: -445, y: 0.8, z: 352, kind: 'intersection' },
  { id: 'coast-villa-cds', name: 'Crescent Villas Cul-de-Sac', x: -585, y: 0.8, z: 296, kind: 'cul_de_sac', culDeSacRadius: 9.5 },

  // Rural Oakridge Residential Courts
  { id: 'oakridge-east-cds', name: 'Oakridge Orchard Court', x: -496, y: 0, z: -195, kind: 'cul_de_sac', culDeSacRadius: 9.0 },
  { id: 'rural-south-cds', name: 'Creekside Meadow Court', x: -584, y: 0, z: 66, kind: 'cul_de_sac', culDeSacRadius: 9.5 },

  // Mountain Alpine Chalet Village Street
  { id: 'alpine-chalet-jct', name: 'Alpine Chalet Turnoff', x: 0, y: 4.6, z: -616, kind: 'intersection' },
  { id: 'alpine-chalet-cds', name: 'Timber Chalet Cul-de-Sac', x: -56, y: 5.2, z: -616, kind: 'cul_de_sac', culDeSacRadius: 9.0 },

  // Desert Sunstone Perimeter & Oasis Overlook
  { id: 'des-oasis-jct', name: 'Canyon Oasis Trailhead', x: 412, y: 0.1, z: 616, kind: 'intersection' },
  { id: 'des-oasis-cds', name: 'Canyon Oasis Overlook', x: 365, y: 0.1, z: 706, kind: 'cul_de_sac', culDeSacRadius: 10.0 },

  // 13. Western Commercial District Grid (x in [-1540..-920], z in [-180..340])
  { id: 'comm-east-entry', name: 'Commercial Gateway Signal', x: -920, y: 0, z: 0, kind: 'signalized', signalPhaseOffset: 3.5, hasCrosswalks: true },
  { id: 'comm-center', name: 'West Galleria Plaza Signal', x: -1140, y: 0, z: 0, kind: 'signalized', signalPhaseOffset: 8.5, hasCrosswalks: true },
  { id: 'comm-west', name: 'Mercer Market Signal', x: -1380, y: 0, z: 0, kind: 'signalized', signalPhaseOffset: 1.5, hasCrosswalks: true },
  { id: 'comm-outer-w', name: 'West Commercial Interchange', x: -1560, y: 0, z: 0, kind: 'intersection', hasCrosswalks: true },
  { id: 'comm-e-n', name: 'Galleria North & E Ave', x: -920, y: 0, z: -180, kind: 'intersection', hasCrosswalks: true },
  { id: 'comm-c-n', name: 'Galleria North Plaza', x: -1140, y: 0, z: -180, kind: 'intersection', hasCrosswalks: true },
  { id: 'comm-w-n', name: 'North Market Blvd', x: -1380, y: 0, z: -180, kind: 'intersection', hasCrosswalks: true },
  { id: 'comm-e-s', name: 'Multiplex & East Ave', x: -920, y: 0, z: 180, kind: 'intersection', hasCrosswalks: true },
  { id: 'comm-c-s', name: 'Starlight Multiplex Row', x: -1140, y: 0, z: 180, kind: 'signalized', signalPhaseOffset: 6.0, hasCrosswalks: true },
  { id: 'comm-w-s', name: 'Mercer Street Market', x: -1380, y: 0, z: 180, kind: 'intersection', hasCrosswalks: true },
  { id: 'comm-south-link', name: 'South Retail Promenade', x: -1140, y: 0, z: 340, kind: 'intersection' },

  // 14. Eastern Residential Suburbs Grid & Cul-de-Sacs (x in [940..1740], z in [-240..360])
  { id: 'sub-west-entry', name: 'Oakwood Suburbs Gateway', x: 940, y: 0, z: 0, kind: 'signalized', signalPhaseOffset: 4.0, hasCrosswalks: true },
  {
    id: 'sub-hub',
    name: 'Oakwood Village Roundabout',
    x: 1180,
    y: 0.1,
    z: 0,
    kind: 'roundabout',
    roundabout: { outerRadius: 16.0, innerRadius: 6.5, lanes: 2 },
    hasCrosswalks: true,
  },
  { id: 'sub-east', name: 'Maple Crescent Signal', x: 1440, y: 0.1, z: 0, kind: 'signalized', signalPhaseOffset: 10.0, hasCrosswalks: true },
  { id: 'sub-far-e', name: 'East Meadow Interchange', x: 1740, y: 0.1, z: 0, kind: 'intersection', hasCrosswalks: true },
  { id: 'sub-w-n', x: 940, y: 0.1, z: -240, kind: 'intersection' },
  { id: 'sub-c-n', name: 'Oakwood School North', x: 1180, y: 0.1, z: -240, kind: 'intersection', hasCrosswalks: true },
  { id: 'sub-e-n', x: 1440, y: 0.1, z: -240, kind: 'intersection' },
  { id: 'sub-w-s', x: 940, y: 0.1, z: 240, kind: 'intersection' },
  { id: 'sub-c-s', name: 'Brookside Park Blvd', x: 1180, y: 0.1, z: 240, kind: 'intersection', hasCrosswalks: true },
  { id: 'sub-e-s', x: 1440, y: 0.1, z: 240, kind: 'intersection' },
  { id: 'cds-sub-oak', name: 'Oakleaf Court', x: 1290, y: 0.2, z: -370, kind: 'cul_de_sac', culDeSacRadius: 10.0 },
  { id: 'cds-sub-maple', name: 'Maple Crescent Court', x: 1640, y: 0.2, z: -140, kind: 'cul_de_sac', culDeSacRadius: 10.5 },
  { id: 'cds-sub-brook', name: 'Brookside Meadow Court', x: 1540, y: 0.2, z: 360, kind: 'cul_de_sac', culDeSacRadius: 10.0 },
  { id: 'cds-sub-willow', name: 'Willow Pond Lane', x: 1060, y: 0.2, z: 360, kind: 'cul_de_sac', culDeSacRadius: 9.5 },

  // 15. Outer Country Perimeter Beltway (±1960m × ±1820m)
  { id: 'ring-nw', name: 'Northwest Frontier Junction', x: -1960, y: 2.0, z: -1820, kind: 'intersection' },
  { id: 'ring-n', name: 'North Alpine Crest Junction', x: 0, y: 12.0, z: -1820, kind: 'intersection' },
  { id: 'ring-ne', name: 'Northeast Pine Beltway', x: 1960, y: 2.0, z: -1820, kind: 'intersection' },
  { id: 'ring-w', name: 'West Horizon Parkway', x: -1960, y: 0.4, z: 0, kind: 'intersection' },
  { id: 'ring-e', name: 'East Meadow Beltway', x: 1980, y: 0.4, z: 0, kind: 'intersection' },
  { id: 'ring-sw', name: 'Southwest Ocean Overlook', x: -1960, y: 0.5, z: 1820, kind: 'intersection' },
  { id: 'ring-s', name: 'South Country Causeway', x: 0, y: 1.5, z: 1820, kind: 'intersection' },
  { id: 'ring-se', name: 'Southeast Canyon Beltway', x: 1960, y: 1.5, z: 1820, kind: 'intersection' },

  // 16. Unified Meridian Skyway Ground-Level Interchanges, Toll Plaza & Bridge Approaches
  { id: 'sky-east-merge', name: 'Eastgate Skyway Merge', x: 296, y: 0.05, z: 118, kind: 'signalized', signalPhaseOffset: 2.0, hasCrosswalks: true },
  { id: 'sky-east-top', name: 'Eastgate On-Ramp Crest', x: 248, y: 23.5, z: 168, kind: 'waypoint' },
  { id: 'sky-south-mid', name: 'South Express Deck Link', x: 38, y: 29.0, z: 328, kind: 'waypoint' },
  { id: 'sky-west-tunnel-e', name: 'Tower Tunnel East Portal', x: -156, y: 29.0, z: 382, kind: 'tunnel_portal' },
  { id: 'sky-west-tunnel-w', name: 'Tower Tunnel West Portal', x: -258, y: 29.0, z: 424, kind: 'tunnel_portal' },
  { id: 'sky-bridge-east-pt', name: 'Skyway Bridge East Abutment', x: -342, y: 28.8, z: 480, kind: 'bridge_end' },
  { id: 'sky-bridge-west-pt', name: 'Skyway Bridge West Headland', x: -752, y: 24.0, z: 686, kind: 'bridge_end' },
  { id: 'sky-bridge-toll', name: 'West Headland Toll Plaza', x: -840, y: 1.4, z: 660, kind: 'signalized', signalPhaseOffset: 6.5, hasCrosswalks: true },
  { id: 'bayfront-w-jct', name: 'West Bayfront Promenade Jct', x: -840, y: 1.2, z: 520, kind: 'intersection', hasCrosswalks: true },

  // 17. Reserved District Entry Spurs (Future Expansion Barrier Junctions)
  { id: 'exp-apex-heights', name: 'Apex Heights Gate', x: -1680, y: 1.5, z: -690, kind: 'terminus', futureExpansion: true, expansionLabel: 'APEX HEIGHTS' },
  { id: 'exp-observatory-hill', name: 'Observatory Hill Gate', x: -120, y: 16.0, z: -1260, kind: 'terminus', futureExpansion: true, expansionLabel: 'OBSERVATORY HILL' },
  { id: 'exp-highfall-dam', name: 'Highfall Dam Gate', x: 1480, y: 10.0, z: -1120, kind: 'terminus', futureExpansion: true, expansionLabel: 'HIGHFALL DAM' },
  { id: 'exp-the-foundry', name: 'The Foundry Gate', x: 2390, y: 0.4, z: 0, kind: 'terminus', futureExpansion: true, expansionLabel: 'THE FOUNDRY' },
  { id: 'exp-the-static', name: 'The Static Gate', x: -2140, y: 0.4, z: 0, kind: 'terminus', futureExpansion: true, expansionLabel: 'THE STATIC' },
  { id: 'exp-the-cinders', name: 'The Cinders Gate', x: -1460, y: 0.6, z: 960, kind: 'terminus', futureExpansion: true, expansionLabel: 'THE CINDERS' },
  { id: 'exp-drift-island', name: 'Drift Island Ferry Pier', x: -240, y: 1.4, z: 1420, kind: 'terminus', futureExpansion: true, expansionLabel: 'DRIFT ISLAND' },
  { id: 'exp-cold-harbor', name: 'Cold Harbor Gate', x: -2460, y: 0.6, z: 1820, kind: 'terminus', futureExpansion: true, expansionLabel: 'COLD HARBOR' },
  { id: 'exp-saint-elias', name: 'Saint Elias Medical Gate', x: 1480, y: 0.6, z: 1060, kind: 'terminus', futureExpansion: true, expansionLabel: 'SAINT ELIAS' },
];

export const PHONIX_ROAD_EDGES: RoadEdgeDef[] = [
  // ---- A. Downtown Core Logical Links ----
  { id: 'core-n', name: 'Downtown North Ave', regionId: 'central', fromNodeId: 'cen-0', toNodeId: 'cen-n', roadType: 'avenue', logicalOnly: true },
  { id: 'core-s', name: 'Downtown South Ave', regionId: 'central', fromNodeId: 'cen-0', toNodeId: 'cen-s', roadType: 'avenue', logicalOnly: true },
  { id: 'core-w', name: 'Downtown West St', regionId: 'central', fromNodeId: 'cen-0', toNodeId: 'cen-w', roadType: 'avenue', logicalOnly: true },
  { id: 'core-e', name: 'Downtown East St', regionId: 'central', fromNodeId: 'cen-0', toNodeId: 'cen-e', roadType: 'avenue', logicalOnly: true },
  { id: 'core-ring-nw', name: 'Core Ring NW', regionId: 'central', fromNodeId: 'cen-n', toNodeId: 'cen-nw', roadType: 'street', logicalOnly: true },
  { id: 'core-ring-wn', name: 'Core Ring WN', regionId: 'central', fromNodeId: 'cen-nw', toNodeId: 'cen-w', roadType: 'street', logicalOnly: true },
  { id: 'core-ring-ws', name: 'Core Ring WS', regionId: 'central', fromNodeId: 'cen-w', toNodeId: 'cen-sw', roadType: 'street', logicalOnly: true },
  { id: 'core-ring-sw', name: 'Core Ring SW', regionId: 'central', fromNodeId: 'cen-sw', toNodeId: 'cen-s', roadType: 'street', logicalOnly: true },
  { id: 'core-ring-se', name: 'Core Ring SE', regionId: 'central', fromNodeId: 'cen-s', toNodeId: 'cen-se', roadType: 'street', logicalOnly: true },
  { id: 'core-ring-es', name: 'Core Ring ES', regionId: 'central', fromNodeId: 'cen-se', toNodeId: 'cen-e', roadType: 'street', logicalOnly: true },
  { id: 'core-ring-en', name: 'Core Ring EN', regionId: 'central', fromNodeId: 'cen-e', toNodeId: 'cen-ne', roadType: 'street', logicalOnly: true },
  { id: 'core-ring-ne', name: 'Core Ring NE', regionId: 'central', fromNodeId: 'cen-ne', toNodeId: 'cen-n', roadType: 'street', logicalOnly: true },

  // ---- B. Downtown -> Inner Ring Connectors (±72.5m .. ±118m) ----
  { id: 'conn-in-n', name: 'North Civic Boulevard', regionId: 'central', fromNodeId: 'cen-n', toNodeId: 'in-n', roadType: 'avenue' },
  { id: 'conn-in-s', name: 'South Civic Boulevard', regionId: 'central', fromNodeId: 'cen-s', toNodeId: 'in-s', roadType: 'avenue' },
  { id: 'conn-in-w', name: 'West Liberty Avenue', regionId: 'central', fromNodeId: 'cen-w', toNodeId: 'in-w', roadType: 'avenue' },
  { id: 'conn-in-e', name: 'East Commerce Avenue', regionId: 'central', fromNodeId: 'cen-e', toNodeId: 'in-e', roadType: 'avenue' },

  // ---- C. Inner Ring Avenue Loop (±118m) ----
  { id: 'in-ring-n1', name: 'Inner North Ring W', regionId: 'central', fromNodeId: 'in-nw', toNodeId: 'in-n', roadType: 'avenue' },
  { id: 'in-ring-n2', name: 'Inner North Ring E', regionId: 'central', fromNodeId: 'in-n', toNodeId: 'in-ne', roadType: 'avenue' },
  { id: 'in-ring-e1', name: 'Inner East Ring N', regionId: 'central', fromNodeId: 'in-ne', toNodeId: 'in-e', roadType: 'avenue' },
  { id: 'in-ring-e2', name: 'Inner East Ring S', regionId: 'central', fromNodeId: 'in-e', toNodeId: 'in-se', roadType: 'avenue' },
  { id: 'in-ring-s1', name: 'Inner South Ring E', regionId: 'central', fromNodeId: 'in-se', toNodeId: 'in-s', roadType: 'avenue' },
  { id: 'in-ring-s2', name: 'Inner South Ring W', regionId: 'central', fromNodeId: 'in-s', toNodeId: 'in-sw', roadType: 'avenue' },
  { id: 'in-ring-w1', name: 'Inner West Ring S', regionId: 'central', fromNodeId: 'in-sw', toNodeId: 'in-w', roadType: 'avenue' },
  { id: 'in-ring-w2', name: 'Inner West Ring N', regionId: 'central', fromNodeId: 'in-w', toNodeId: 'in-nw', roadType: 'avenue' },

  // ---- D. Inner Ring -> Outer Boulevard Connectors & Bus Terminal Street ----
  { id: 'conn-out-n1', name: 'North Grand Parkway S', regionId: 'central', fromNodeId: 'in-n', toNodeId: 'killa-srv-jct', roadType: 'avenue' },
  { id: 'conn-out-n2', name: 'North Grand Parkway N', regionId: 'central', fromNodeId: 'killa-srv-jct', toNodeId: 'out-n', roadType: 'avenue' },
  { id: 'killa-srv-road', name: 'KILLA Service Annex Road', regionId: 'central', fromNodeId: 'killa-srv-jct', toNodeId: 'killa-srv-bay', roadType: 'street' },
  { id: 'conn-out-s', name: 'South Grand Parkway', regionId: 'central', fromNodeId: 'in-s', toNodeId: 'out-s', roadType: 'avenue' },
  { id: 'conn-out-w', name: 'West Grand Parkway', regionId: 'central', fromNodeId: 'in-w', toNodeId: 'out-w', roadType: 'avenue' },
  { id: 'conn-out-e1', name: 'East Grand Parkway W', regionId: 'central', fromNodeId: 'in-e', toNodeId: 'bus-st-n', roadType: 'avenue' },
  { id: 'conn-out-e2', name: 'East Grand Parkway E', regionId: 'central', fromNodeId: 'bus-st-n', toNodeId: 'out-e', roadType: 'avenue' },
  { id: 'st-bus-terminal', name: 'Transit Terminal Street', regionId: 'central', fromNodeId: 'bus-st-n', toNodeId: 'bus-st-s', roadType: 'street' },
  { id: 'in-bus-link-w', name: 'South Depot Link W', regionId: 'central', fromNodeId: 'in-se', toNodeId: 'bus-st-s', roadType: 'street' },
  { id: 'in-bus-link-e', name: 'South Depot Link E', regionId: 'central', fromNodeId: 'bus-st-s', toNodeId: 'out-se', roadType: 'street', controlPoints: [{ x: 204, y: 0, z: 168 }] },

  // ---- E. Outer Boulevard Loop (±216m) ----
  { id: 'out-ring-n0', name: 'North Belt Blvd NW', regionId: 'central', fromNodeId: 'out-nw', toNodeId: 'out-nw-118', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-n1', name: 'North Belt Blvd W', regionId: 'central', fromNodeId: 'out-nw-118', toNodeId: 'out-n', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-n2', name: 'North Belt Blvd E', regionId: 'central', fromNodeId: 'out-n', toNodeId: 'out-ne-118', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-n3', name: 'North Belt Blvd NE', regionId: 'central', fromNodeId: 'out-ne-118', toNodeId: 'out-ne', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-e1a', name: 'East Belt Blvd N', regionId: 'central', fromNodeId: 'out-ne', toNodeId: 'jct-e-n', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-e1', name: 'East Belt Blvd Mid-N', regionId: 'central', fromNodeId: 'jct-e-n', toNodeId: 'out-e', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-e2a', name: 'East Belt Blvd Mid-S', regionId: 'central', fromNodeId: 'out-e', toNodeId: 'jct-e-s', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-e2', name: 'East Belt Blvd S', regionId: 'central', fromNodeId: 'jct-e-s', toNodeId: 'out-se', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-s1a', name: 'South Belt Blvd SE', regionId: 'central', fromNodeId: 'out-se', toNodeId: 'out-se-118', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-s1', name: 'South Belt Blvd E', regionId: 'central', fromNodeId: 'out-se-118', toNodeId: 'out-s', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-s2a', name: 'South Belt Blvd W', regionId: 'central', fromNodeId: 'out-s', toNodeId: 'out-sw-court', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-s2', name: 'South Belt Blvd SW', regionId: 'central', fromNodeId: 'out-sw-court', toNodeId: 'out-sw', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-w1a', name: 'West Belt Blvd SW', regionId: 'central', fromNodeId: 'out-sw', toNodeId: 'jct-w-s', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-w1', name: 'West Belt Blvd S', regionId: 'central', fromNodeId: 'jct-w-s', toNodeId: 'out-w', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-w2a', name: 'West Belt Blvd N', regionId: 'central', fromNodeId: 'out-w', toNodeId: 'jct-w-n', roadType: 'avenue', hasTreeMedian: true },
  { id: 'out-ring-w2', name: 'West Belt Blvd NW', regionId: 'central', fromNodeId: 'jct-w-n', toNodeId: 'out-nw', roadType: 'avenue', hasTreeMedian: true },

  // ---- F. Gateway Connections & Regional Highways (3 lanes/dir!) ----
  // South Hub
  { id: 'hwy-south-approach', name: 'South Gateway Approach', regionId: 'central', fromNodeId: 'out-s', toNodeId: 'rb-south-hub', roadType: 'avenue', lanesPerDir: 2 },
  // Sapphire Coastal Highway (passes through coastal-interchange cleanly!)
  {
    id: 'hwy-sw-coastal-1a',
    name: 'Sapphire Coastal Expressway E',
    regionId: 'coastal',
    fromNodeId: 'rb-south-hub',
    toNodeId: 'coastal-interchange',
    roadType: 'highway',
    lanesPerDir: 3,
    controlPoints: [{ x: -115, y: 0.04, z: 300 }],
  },
  {
    id: 'hwy-sw-coastal-1b',
    name: 'Sapphire Coastal Expressway W',
    regionId: 'coastal',
    fromNodeId: 'coastal-interchange',
    toNodeId: 'coast-jct',
    roadType: 'highway',
    lanesPerDir: 3,
    controlPoints: [{ x: -325, y: 0.72, z: 422 }],
    endWidthOverride: 15.8,
  },
  {
    id: 'hwy-sw-coastal-2',
    name: 'Sapphire Promenade Avenue',
    regionId: 'coastal',
    fromNodeId: 'coast-jct',
    toNodeId: 'coast-pier',
    roadType: 'avenue',
    lanesPerDir: 2,
  },
  {
    id: 'hwy-sw-coastal-3',
    name: 'Lighthouse Cliff Road',
    regionId: 'coastal',
    fromNodeId: 'coast-pier',
    toNodeId: 'coast-west',
    roadType: 'avenue',
    lanesPerDir: 2,
  },

  // Sapphire Bay Causeway Bridge & Airport Coastal Link
  {
    id: 'bay-approach-w-1',
    name: 'Sapphire Bay Approach W',
    regionId: 'coastal',
    fromNodeId: 'coast-jct',
    toNodeId: 'patrol-srv-jct',
    roadType: 'avenue',
    lanesPerDir: 2,
  },
  {
    id: 'bay-approach-w-2',
    name: 'Sapphire Bay Approach E',
    regionId: 'coastal',
    fromNodeId: 'patrol-srv-jct',
    toNodeId: 'bay-bridge-w',
    roadType: 'avenue',
    lanesPerDir: 2,
  },
  {
    id: 'patrol-srv-road',
    name: 'KILLA Harbor Patrol Service Road',
    regionId: 'coastal',
    fromNodeId: 'patrol-srv-jct',
    toNodeId: 'patrol-srv-bay',
    roadType: 'street',
  },
  {
    id: 'bay-causeway-bridge',
    name: 'Sapphire Bay Causeway Bridge',
    regionId: 'coastal',
    fromNodeId: 'bay-bridge-w',
    toNodeId: 'bay-bridge-e',
    roadType: 'avenue',
    lanesPerDir: 2,
    medianWidth: 0.4,
    shoulderWidth: 0.35,
    sidewalkWidth: 1.8,
    structure: 'bridge',
  },
  {
    id: 'bay-approach-e',
    name: 'Airport West Causeway',
    regionId: 'coastal',
    fromNodeId: 'bay-bridge-e',
    toNodeId: 'airport-gate',
    roadType: 'avenue',
    lanesPerDir: 2,
    controlPoints: [{ x: 25, y: 0.15, z: 440 }],
  },

  // Stage 2 Elevated South Bypass Skyway (Ramps + Elevated Viaduct Deck at y=7.8m!)
  {
    id: 'skyway-ramp-w',
    name: 'South Skyway West Ramp',
    regionId: 'central',
    fromNodeId: 'coastal-interchange',
    toNodeId: 'elev-w-top',
    roadType: 'avenue',
    lanesPerDir: 2,
    medianWidth: 0.5,
    shoulderWidth: 0.45,
    sidewalkWidth: 0,
    structure: 'overpass',
    controlPoints: [{ x: -172, y: 3.9, z: 344 }],
  },
  {
    id: 'skyway-viaduct',
    name: 'PHONIX Southern Skyway Overpass',
    regionId: 'central',
    fromNodeId: 'elev-w-top',
    toNodeId: 'elev-e-top',
    roadType: 'highway',
    lanesPerDir: 2,
    medianWidth: 0.7,
    shoulderWidth: 0.65,
    sidewalkWidth: 0,
    structure: 'overpass',
    controlPoints: [{ x: 0, y: 7.8, z: 336 }],
  },
  {
    id: 'skyway-ramp-e',
    name: 'South Skyway East Ramp',
    regionId: 'desert',
    fromNodeId: 'elev-e-top',
    toNodeId: 'desert-interchange',
    roadType: 'avenue',
    lanesPerDir: 2,
    medianWidth: 0.5,
    shoulderWidth: 0.45,
    sidewalkWidth: 0,
    structure: 'overpass',
    controlPoints: [{ x: 172, y: 3.9, z: 344 }],
  },

  // South Airport Express Spine (passes UNDER South Skyway Overpass at x=0, z=336!)
  {
    id: 'airport-spine-1',
    name: 'Airport Express Pkwy N',
    regionId: 'central',
    fromNodeId: 'rb-south-hub',
    toNodeId: 'south-under-skyway',
    roadType: 'avenue',
    lanesPerDir: 2,
  },
  {
    id: 'airport-spine-2',
    name: 'Airport Express Pkwy S',
    regionId: 'desert',
    fromNodeId: 'south-under-skyway',
    toNodeId: 'airport-gate',
    roadType: 'avenue',
    lanesPerDir: 2,
    controlPoints: [{ x: 48, y: 0, z: 398 }],
  },
  {
    id: 'airport-terminal-loop-n',
    name: 'Airport Terminal Arrivals',
    regionId: 'desert',
    fromNodeId: 'airport-gate',
    toNodeId: 'airport-terminal-n',
    roadType: 'avenue',
    lanesPerDir: 1,
    controlPoints: [{ x: 140, y: 0, z: 505 }],
  },
  {
    id: 'airport-terminal-front',
    name: 'Airport Terminal Concourse Drive',
    regionId: 'desert',
    fromNodeId: 'airport-terminal-n',
    toNodeId: 'airport-terminal-s',
    roadType: 'avenue',
    lanesPerDir: 1,
  },
  {
    id: 'airport-terminal-return',
    name: 'Airport Perimeter Return',
    regionId: 'desert',
    fromNodeId: 'airport-terminal-s',
    toNodeId: 'des-outpost',
    roadType: 'street',
    lanesPerDir: 1,
    controlPoints: [
      { x: 225, y: 0.04, z: 700 },
      { x: 350, y: 0.08, z: 615 },
    ],
  },

  // Sunstone Desert Route (passes through desert-interchange cleanly!)
  {
    id: 'hwy-se-desert-1a',
    name: 'Sunstone Desert Expressway W',
    regionId: 'desert',
    fromNodeId: 'rb-south-hub',
    toNodeId: 'desert-interchange',
    roadType: 'highway',
    lanesPerDir: 3,
    controlPoints: [{ x: 122, y: 0.04, z: 300 }],
  },
  {
    id: 'hwy-se-desert-1b',
    name: 'Sunstone Desert Expressway E',
    regionId: 'desert',
    fromNodeId: 'desert-interchange',
    toNodeId: 'des-outpost',
    roadType: 'highway',
    lanesPerDir: 3,
    controlPoints: [{ x: 360, y: 0.1, z: 452 }],
  },
  {
    id: 'hwy-se-desert-2',
    name: 'Sunstone Radar Highway',
    regionId: 'desert',
    fromNodeId: 'des-outpost',
    toNodeId: 'des-radar',
    roadType: 'highway',
    lanesPerDir: 2,
    controlPoints: [{ x: 585, y: 0.1, z: 602 }],
  },

  // East Industrial Expressway
  {
    id: 'hwy-east-1',
    name: 'East Metro-Industrial Expressway',
    regionId: 'central',
    fromNodeId: 'out-e',
    toNodeId: 'rb-east-gateway',
    roadType: 'highway',
    lanesPerDir: 3,
  },
  {
    id: 'hwy-east-2',
    name: 'Industrial Artery W',
    regionId: 'industrial',
    fromNodeId: 'rb-east-gateway',
    toNodeId: 'ind-440',
    roadType: 'highway',
    lanesPerDir: 3,
    medianWidth: 0.9,
    shoulderWidth: 0.8,
  },
  {
    id: 'hwy-east-3',
    name: 'Industrial Artery Central',
    regionId: 'industrial',
    fromNodeId: 'ind-440',
    toNodeId: 'ind-560',
    roadType: 'highway',
    lanesPerDir: 3,
    medianWidth: 0.9,
    shoulderWidth: 0.8,
  },
  {
    id: 'hwy-east-4',
    name: 'Industrial Artery E',
    regionId: 'industrial',
    fromNodeId: 'ind-560',
    toNodeId: 'ind-680',
    roadType: 'highway',
    lanesPerDir: 3,
    medianWidth: 0.9,
    shoulderWidth: 0.8,
  },
  {
    id: 'hwy-east-5',
    name: 'Industrial East Terminus',
    regionId: 'industrial',
    fromNodeId: 'ind-680',
    toNodeId: 'ind-east-end',
    roadType: 'avenue',
    lanesPerDir: 2,
  },

  // Industrial Grid Avenues & North Service Logistics Street
  { id: 'ind-ave-440-n1', name: 'Power Grid Ave Mid-N', regionId: 'industrial', fromNodeId: 'ind-440', toNodeId: 'ind-440-m', roadType: 'avenue' },
  { id: 'ind-ave-440-n', name: 'Power Grid Ave N', regionId: 'industrial', fromNodeId: 'ind-440-m', toNodeId: 'ind-440-n', roadType: 'avenue' },
  { id: 'ind-ave-440-s', name: 'Power Grid Ave S', regionId: 'industrial', fromNodeId: 'ind-440', toNodeId: 'ind-440-s', roadType: 'avenue' },
  { id: 'ind-ave-560-n1', name: 'Logistics Blvd Mid-N', regionId: 'industrial', fromNodeId: 'ind-560', toNodeId: 'ind-560-m', roadType: 'avenue' },
  { id: 'ind-ave-560-n', name: 'Logistics Blvd N', regionId: 'industrial', fromNodeId: 'ind-560-m', toNodeId: 'ind-560-n', roadType: 'avenue' },
  { id: 'ind-ave-560-s', name: 'Logistics Blvd S', regionId: 'industrial', fromNodeId: 'ind-560', toNodeId: 'ind-560-s', roadType: 'avenue' },
  { id: 'ind-ave-680-n1', name: 'Refinery Ave Mid-N', regionId: 'industrial', fromNodeId: 'ind-680', toNodeId: 'ind-680-m', roadType: 'avenue' },
  { id: 'ind-ave-680-n', name: 'Refinery Ave N', regionId: 'industrial', fromNodeId: 'ind-680-m', toNodeId: 'ind-680-n', roadType: 'avenue', controlPoints: [{ x: 684, y: 0, z: -152 }] },
  { id: 'ind-ave-680-s', name: 'Refinery Ave S', regionId: 'industrial', fromNodeId: 'ind-680', toNodeId: 'ind-680-s', roadType: 'avenue' },
  { id: 'ind-north-svc-1', name: 'North Factory Service Rd W', regionId: 'industrial', fromNodeId: 'ind-440-m', toNodeId: 'ind-560-m', roadType: 'service' },
  { id: 'ind-north-svc-2', name: 'North Factory Service Rd E', regionId: 'industrial', fromNodeId: 'ind-560-m', toNodeId: 'ind-680-m', roadType: 'service' },
  { id: 'ind-east-port-loop', name: 'Eastport Dock Service Rd', regionId: 'industrial', fromNodeId: 'ind-east-end', toNodeId: 'ind-port-cds', roadType: 'service', controlPoints: [{ x: 774, y: 0, z: 48 }] },
  { id: 'ind-south-cross-1', name: 'South Freight Bypass W', regionId: 'industrial', fromNodeId: 'ind-440-s', toNodeId: 'ind-560-s', roadType: 'avenue' },
  { id: 'ind-south-cross-2', name: 'South Freight Bypass E', regionId: 'industrial', fromNodeId: 'ind-560-s', toNodeId: 'ind-680-s', roadType: 'avenue' },

  // East-to-Desert Logistics Connector
  {
    id: 'conn-ind-desert',
    name: 'Sunstone Logistics Corridor',
    regionId: 'desert',
    fromNodeId: 'ind-680-s',
    toNodeId: 'des-radar',
    roadType: 'avenue',
    lanesPerDir: 2,
    sidewalkWidth: 0,
    controlPoints: [
      { x: 720, y: 0.1, z: 325 },
      { x: 742, y: 0.1, z: 495 },
    ],
    useTerrainElevation: true,
  },

  // West Heartland & Silver Creek Bridge
  {
    id: 'hwy-west-1',
    name: 'West Heartland Expressway',
    regionId: 'central',
    fromNodeId: 'out-w',
    toNodeId: 'bridge-e',
    roadType: 'highway',
    lanesPerDir: 3,
    endWidthOverride: 13.0,
  },
  {
    id: 'hwy-west-bridge',
    name: 'Silver Creek Truss Bridge',
    regionId: 'rural',
    fromNodeId: 'bridge-e',
    toNodeId: 'bridge-w',
    roadType: 'highway',
    lanesPerDir: 2,
    medianWidth: 0.4,
    shoulderWidth: 0.3,
    structure: 'bridge',
    logicalOnly: true,
  },
  {
    id: 'hwy-west-2',
    name: 'Heartland West Approach',
    regionId: 'rural',
    fromNodeId: 'bridge-w',
    toNodeId: 'rb-west-oakridge',
    roadType: 'highway',
    lanesPerDir: 2,
    medianWidth: 0.6,
    shoulderWidth: 0.6,
    startWidthOverride: 13.0,
  },
  {
    id: 'hwy-west-3',
    name: 'Western Frontier Road',
    regionId: 'rural',
    fromNodeId: 'rb-west-oakridge',
    toNodeId: 'west-end',
    roadType: 'avenue',
    lanesPerDir: 2,
    sidewalkWidth: 0,
  },
  { id: 'rd-oakridge-1', name: 'Oakridge Main Street', regionId: 'rural', fromNodeId: 'rb-west-oakridge', toNodeId: 'oakridge-sq', roadType: 'avenue', lanesPerDir: 1, sidewalkWidth: 2.0 },
  { id: 'rd-oakridge-2', name: 'Oakridge Market Ave', regionId: 'rural', fromNodeId: 'oakridge-sq', toNodeId: 'oakridge-split', roadType: 'street' },
  { id: 'rd-oakridge-3', name: 'Oakridge North Lane', regionId: 'rural', fromNodeId: 'oakridge-split', toNodeId: 'oakridge-n', roadType: 'street' },
  {
    id: 'rd-rural-farm',
    name: 'Redwood Valley Dirt Road',
    regionId: 'rural',
    fromNodeId: 'oakridge-split',
    toNodeId: 'redwood-farm',
    roadType: 'dirt',
    controlPoints: [{ x: -620, y: 0.2, z: -195 }],
    useTerrainElevation: true,
  },

  // West Coast Scenic Connector
  {
    id: 'conn-rural-coast',
    name: 'West Coast Scenic Highway',
    regionId: 'rural',
    fromNodeId: 'rb-west-oakridge',
    toNodeId: 'coast-pier',
    roadType: 'street',
    lanesPerDir: 1,
    sidewalkWidth: 0,
    controlPoints: [
      { x: -578, y: 0.15, z: 145 },
      { x: -598, y: 0.55, z: 295 },
    ],
    useTerrainElevation: true,
  },

  // North Alpine Pass & Mountain Tunnel
  {
    id: 'hwy-north-1',
    name: 'North Alpine Parkway',
    regionId: 'central',
    fromNodeId: 'out-n',
    toNodeId: 'rb-north-foothills',
    roadType: 'highway',
    lanesPerDir: 3,
  },
  {
    id: 'hwy-north-2',
    name: 'Mountain Tunnel Approach',
    regionId: 'mountain',
    fromNodeId: 'rb-north-foothills',
    toNodeId: 'tun-south',
    roadType: 'highway',
    lanesPerDir: 3,
    endWidthOverride: 13.8,
  },
  {
    id: 'hwy-north-tunnel',
    name: 'Mountain Pass Tunnel',
    regionId: 'mountain',
    fromNodeId: 'tun-south',
    toNodeId: 'tun-north',
    roadType: 'highway',
    lanesPerDir: 2,
    medianWidth: 0.4,
    shoulderWidth: 0.3,
    structure: 'tunnel',
  },
  {
    id: 'hwy-north-3a',
    name: 'Alpine Valley Expressway S',
    regionId: 'mountain',
    fromNodeId: 'tun-north',
    toNodeId: 'alpine-chalet-jct',
    roadType: 'highway',
    lanesPerDir: 2,
    medianWidth: 0.7,
    shoulderWidth: 0.8,
  },
  {
    id: 'hwy-north-3',
    name: 'Alpine Valley Expressway N',
    regionId: 'mountain',
    fromNodeId: 'alpine-chalet-jct',
    toNodeId: 'alpine-valley',
    roadType: 'highway',
    lanesPerDir: 2,
    medianWidth: 0.7,
    shoulderWidth: 0.8,
  },
  {
    id: 'hwy-north-4',
    name: 'Crystal Falls Mountain Road',
    regionId: 'mountain',
    fromNodeId: 'alpine-valley',
    toNodeId: 'crystal-falls',
    roadType: 'avenue',
    lanesPerDir: 1,
    sidewalkWidth: 0,
    controlPoints: [{ x: 74, y: 5.2, z: -658 }],
  },

  // Foothills Cut-and-Cover Underpass Tunnel (East-West Underpass passing beneath North Alpine Parkway at z=-362)
  {
    id: 'tun-fw-link-w',
    name: 'Foothills Tunnel West Feeder',
    regionId: 'mountain',
    fromNodeId: 'oakridge-n',
    toNodeId: 'tun-fw-w-entry',
    roadType: 'avenue',
    lanesPerDir: 1,
    sidewalkWidth: 0,
    controlPoints: [{ x: -355, y: 0.2, z: -348 }],
    useTerrainElevation: true,
  },
  {
    id: 'tun-fw-ramp-w',
    name: 'Foothills Tunnel West Descent',
    regionId: 'mountain',
    fromNodeId: 'tun-fw-w-entry',
    toNodeId: 'tun-fw-w-portal',
    roadType: 'avenue',
    lanesPerDir: 2,
    medianWidth: 0.3,
    shoulderWidth: 0.3,
    sidewalkWidth: 0,
    structure: 'tunnel',
  },
  {
    id: 'tun-fw-bore',
    name: 'Foothills Express Underpass Tunnel',
    regionId: 'mountain',
    fromNodeId: 'tun-fw-w-portal',
    toNodeId: 'tun-fw-e-portal',
    roadType: 'avenue',
    lanesPerDir: 2,
    medianWidth: 0.3,
    shoulderWidth: 0.3,
    sidewalkWidth: 0,
    structure: 'tunnel',
  },
  {
    id: 'tun-fw-ramp-e',
    name: 'Foothills Tunnel East Ascent',
    regionId: 'mountain',
    fromNodeId: 'tun-fw-e-portal',
    toNodeId: 'tun-fw-e-exit',
    roadType: 'avenue',
    lanesPerDir: 2,
    medianWidth: 0.3,
    shoulderWidth: 0.3,
    sidewalkWidth: 0,
    structure: 'tunnel',
  },
  {
    id: 'tun-fw-link-e',
    name: 'Foothills Tunnel East Feeder',
    regionId: 'mountain',
    fromNodeId: 'tun-fw-e-exit',
    toNodeId: 'rb-east-gateway',
    roadType: 'avenue',
    lanesPerDir: 1,
    sidewalkWidth: 0,
    controlPoints: [{ x: 295, y: 0.08, z: -235 }],
    useTerrainElevation: true,
  },

  // Northern Foothills Beltway & On-Ramp
  {
    id: 'belt-nw',
    name: 'Northwest Ridgeway',
    regionId: 'rural',
    fromNodeId: 'oakridge-n',
    toNodeId: 'rb-north-foothills',
    roadType: 'avenue',
    lanesPerDir: 1,
    sidewalkWidth: 0,
    controlPoints: [
      { x: -450, y: 0.2, z: -285 },
      { x: -240, y: 0.2, z: -310 },
    ],
    useTerrainElevation: true,
  },
  {
    id: 'belt-ne',
    name: 'Northeast Industrial Beltway',
    regionId: 'central',
    fromNodeId: 'rb-north-foothills',
    toNodeId: 'rb-east-gateway',
    roadType: 'avenue',
    lanesPerDir: 2,
    sidewalkWidth: 0,
    controlPoints: [
      { x: 185, y: 0.1, z: -304 },
      { x: 302, y: 0.05, z: -210 },
    ],
    useTerrainElevation: true,
  },

  // Dedicated Sweeping Interchange Slip-Ramps & Regional Residential / Commercial Streets
  {
    id: 'ramp-north-bypass',
    name: 'Foothills Westbound Slip-Ramp',
    regionId: 'central',
    fromNodeId: 'out-nw',
    toNodeId: 'rb-north-foothills',
    roadType: 'ramp',
    oneWay: true,
    routeShield: 'PH-1',
    controlPoints: [
      { x: -175, y: 0.02, z: -265 },
      { x: -95, y: 0.02, z: -298 },
    ],
  },
  {
    id: 'ramp-east-bypass',
    name: 'Eastgate Gateway Slip-Ramp',
    regionId: 'central',
    fromNodeId: 'out-ne',
    toNodeId: 'rb-east-gateway',
    roadType: 'ramp',
    oneWay: true,
    routeShield: 'PH-2',
    controlPoints: [
      { x: 280, y: 0.02, z: -155 },
      { x: 294, y: 0.02, z: -72 },
    ],
  },
  {
    id: 'ramp-south-airport',
    name: 'Skyport Express South Ramp',
    regionId: 'desert',
    fromNodeId: 'out-se',
    toNodeId: 'desert-interchange',
    roadType: 'ramp',
    oneWay: true,
    routeShield: 'SKY-7',
    controlPoints: [{ x: 235, y: 0.04, z: 285 }],
  },
  // Central Metropolis residential & commercial access streets
  { id: 'res-nw-mid', name: 'Meridian North Street', regionId: 'central', fromNodeId: 'in-nw', toNodeId: 'out-nw-118', roadType: 'commercial', hasParkingBays: true },
  { id: 'res-ne-mid', name: 'Medical Heights Way', regionId: 'central', fromNodeId: 'in-ne', toNodeId: 'out-ne-118', roadType: 'commercial', hasParkingBays: true },
  { id: 'comm-univ-oneway', name: 'University Plaza Way', regionId: 'central', fromNodeId: 'in-se', toNodeId: 'out-se-118', roadType: 'commercial', oneWay: true, hasParkingBays: true },
  { id: 'res-west-cross-n', name: 'Maple Heights Street', regionId: 'central', fromNodeId: 'in-nw', toNodeId: 'jct-w-n', roadType: 'residential', hasParkingBays: true },
  { id: 'res-west-cds-n', name: 'Maple Grove Court', regionId: 'central', fromNodeId: 'jct-w-n', toNodeId: 'cds-w-n', roadType: 'residential' },
  { id: 'res-west-cds-s', name: 'Willow Creek Court', regionId: 'central', fromNodeId: 'jct-w-s', toNodeId: 'cds-w-s', roadType: 'residential' },
  { id: 'res-east-cds-n', name: 'Pinehurst Terrace', regionId: 'central', fromNodeId: 'jct-e-n', toNodeId: 'cds-e-n', roadType: 'residential' },
  { id: 'res-east-cds-s', name: 'Cedar Ridge Court', regionId: 'central', fromNodeId: 'jct-e-s', toNodeId: 'cds-e-s', roadType: 'residential' },
  { id: 'res-sw-court-lane', name: 'Westgate Oaks Lane', regionId: 'central', fromNodeId: 'out-sw-court', toNodeId: 'cds-sw-court', roadType: 'residential' },

  // Coastal Villas residential street & cul-de-sac
  {
    id: 'res-coast-villa-1',
    name: 'Bayview Villa Drive',
    regionId: 'coastal',
    fromNodeId: 'coast-jct',
    toNodeId: 'coast-villa-entry',
    roadType: 'residential',
    controlPoints: [{ x: -414, y: 0.8, z: 392 }],
    useTerrainElevation: true,
  },
  {
    id: 'res-coast-villa-2',
    name: 'Crescent Villa Court',
    regionId: 'coastal',
    fromNodeId: 'coast-villa-entry',
    toNodeId: 'coast-villa-cds',
    roadType: 'residential',
    controlPoints: [{ x: -512, y: 0.8, z: 304 }],
    useTerrainElevation: true,
  },

  // Rural Oakridge residential courts
  {
    id: 'res-rural-orchard',
    name: 'Oakridge Orchard Lane',
    regionId: 'rural',
    fromNodeId: 'oakridge-n',
    toNodeId: 'oakridge-east-cds',
    roadType: 'residential',
    controlPoints: [{ x: -516, y: 0, z: -200 }],
    useTerrainElevation: true,
  },
  {
    id: 'res-rural-meadow',
    name: 'Creekside Meadow Lane',
    regionId: 'rural',
    fromNodeId: 'rb-west-oakridge',
    toNodeId: 'rural-south-cds',
    roadType: 'residential',
    controlPoints: [{ x: -564, y: 0, z: 38 }],
    useTerrainElevation: true,
  },

  // Mountain Alpine Chalet residential street
  {
    id: 'res-alpine-chalet',
    name: 'Timber Chalet Lane',
    regionId: 'mountain',
    fromNodeId: 'alpine-chalet-jct',
    toNodeId: 'alpine-chalet-cds',
    roadType: 'residential',
    useTerrainElevation: true,
  },

  // Desert Sunstone Perimeter & Oasis Overlook route
  {
    id: 'svc-desert-oasis-1',
    name: 'Sunstone Perimeter Way',
    regionId: 'desert',
    fromNodeId: 'des-outpost',
    toNodeId: 'des-oasis-jct',
    roadType: 'service',
    controlPoints: [{ x: 432, y: 0.1, z: 586 }],
    useTerrainElevation: true,
  },
  {
    id: 'svc-desert-oasis-2',
    name: 'Canyon Oasis Access Rd',
    regionId: 'desert',
    fromNodeId: 'des-oasis-jct',
    toNodeId: 'des-oasis-cds',
    roadType: 'service',
    controlPoints: [{ x: 382, y: 0.1, z: 662 }],
    useTerrainElevation: true,
  },

  // ---- E. Commercial District Expressway, Retail Grid & Market Streets ----
  { id: 'hwy-comm-entry', name: 'West Galleria Expressway', regionId: 'commercial', fromNodeId: 'west-end', toNodeId: 'comm-east-entry', roadType: 'highway', lanesPerDir: 3, medianWidth: 0.8, startWidthOverride: 15.6 },
  { id: 'hwy-comm-c', name: 'Galleria Central Blvd', regionId: 'commercial', fromNodeId: 'comm-east-entry', toNodeId: 'comm-center', roadType: 'avenue', lanesPerDir: 2, hasParkingBays: true, hasTreeMedian: true },
  { id: 'hwy-comm-w', name: 'Mercer Commercial Pkwy', regionId: 'commercial', fromNodeId: 'comm-center', toNodeId: 'comm-west', roadType: 'avenue', lanesPerDir: 2, hasParkingBays: true },
  { id: 'hwy-comm-out', name: 'West Retail Expressway', regionId: 'commercial', fromNodeId: 'comm-west', toNodeId: 'comm-outer-w', roadType: 'highway', lanesPerDir: 2, sidewalkWidth: 0 },
  { id: 'comm-st-en', name: 'Galleria East Ave N', regionId: 'commercial', fromNodeId: 'comm-east-entry', toNodeId: 'comm-e-n', roadType: 'commercial', hasParkingBays: true },
  { id: 'comm-st-cn', name: 'Galleria Plaza Ave N', regionId: 'commercial', fromNodeId: 'comm-center', toNodeId: 'comm-c-n', roadType: 'commercial', hasParkingBays: true },
  { id: 'comm-st-wn', name: 'Mercer Ave North', regionId: 'commercial', fromNodeId: 'comm-west', toNodeId: 'comm-w-n', roadType: 'commercial', hasParkingBays: true },
  { id: 'comm-st-n1', name: 'North Galleria Parkway', regionId: 'commercial', fromNodeId: 'comm-e-n', toNodeId: 'comm-c-n', roadType: 'avenue', hasParkingBays: true },
  { id: 'comm-st-n2', name: 'North Market Parkway', regionId: 'commercial', fromNodeId: 'comm-c-n', toNodeId: 'comm-w-n', roadType: 'avenue', hasParkingBays: true },
  { id: 'comm-st-es', name: 'Multiplex East Ave', regionId: 'commercial', fromNodeId: 'comm-east-entry', toNodeId: 'comm-e-s', roadType: 'commercial', hasParkingBays: true },
  { id: 'comm-st-cs', name: 'Starlight Cinema Way', regionId: 'commercial', fromNodeId: 'comm-center', toNodeId: 'comm-c-s', roadType: 'commercial', hasParkingBays: true },
  { id: 'comm-st-ws', name: 'Market Square St', regionId: 'commercial', fromNodeId: 'comm-west', toNodeId: 'comm-w-s', roadType: 'commercial', hasParkingBays: true },
  { id: 'comm-st-s1', name: 'Cinema & Bistro Row E', regionId: 'commercial', fromNodeId: 'comm-e-s', toNodeId: 'comm-c-s', roadType: 'commercial', hasParkingBays: true },
  { id: 'comm-st-s2', name: 'Street Market Promenade', regionId: 'commercial', fromNodeId: 'comm-c-s', toNodeId: 'comm-w-s', roadType: 'commercial', hasParkingBays: true },
  { id: 'comm-st-south', name: 'South Retail Promenade', regionId: 'commercial', fromNodeId: 'comm-c-s', toNodeId: 'comm-south-link', roadType: 'avenue' },
  {
    id: 'conn-comm-coast',
    name: 'West Galleria Coastal Link',
    regionId: 'commercial',
    fromNodeId: 'comm-south-link',
    toNodeId: 'coast-west',
    roadType: 'avenue',
    lanesPerDir: 1,
    sidewalkWidth: 0,
    controlPoints: [{ x: -940, y: 0.4, z: 425 }],
    useTerrainElevation: true,
  },

  // ---- F. Residential Suburbs Parkway, Neighborhood Streets & Cul-de-Sacs ----
  { id: 'hwy-sub-entry', name: 'East Suburbs Parkway W', regionId: 'suburbs', fromNodeId: 'ind-east-end', toNodeId: 'sub-west-entry', roadType: 'highway', lanesPerDir: 2, useTerrainElevation: true },
  { id: 'hwy-sub-hub', name: 'Oakwood Village Pkwy', regionId: 'suburbs', fromNodeId: 'sub-west-entry', toNodeId: 'sub-hub', roadType: 'avenue', lanesPerDir: 2, hasTreeMedian: true, useTerrainElevation: true },
  { id: 'hwy-sub-e', name: 'Maple Crescent Pkwy', regionId: 'suburbs', fromNodeId: 'sub-hub', toNodeId: 'sub-east', roadType: 'avenue', lanesPerDir: 2, hasTreeMedian: true, useTerrainElevation: true },
  { id: 'hwy-sub-far', name: 'East Meadow Boulevard', regionId: 'suburbs', fromNodeId: 'sub-east', toNodeId: 'sub-far-e', roadType: 'avenue', lanesPerDir: 2, useTerrainElevation: true },
  { id: 'sub-st-wn', name: 'Cedar Gate Ln', regionId: 'suburbs', fromNodeId: 'sub-west-entry', toNodeId: 'sub-w-n', roadType: 'residential', hasParkingBays: true, useTerrainElevation: true },
  { id: 'sub-st-cn', name: 'Oakwood School Rd', regionId: 'suburbs', fromNodeId: 'sub-hub', toNodeId: 'sub-c-n', roadType: 'residential', hasParkingBays: true, useTerrainElevation: true },
  { id: 'sub-st-en', name: 'Birchwood Ave N', regionId: 'suburbs', fromNodeId: 'sub-east', toNodeId: 'sub-e-n', roadType: 'residential', hasParkingBays: true, useTerrainElevation: true },
  { id: 'sub-st-n1', name: 'North Oakwood Crescent', regionId: 'suburbs', fromNodeId: 'sub-w-n', toNodeId: 'sub-c-n', roadType: 'residential', useTerrainElevation: true },
  { id: 'sub-st-n2', name: 'North Maple Way', regionId: 'suburbs', fromNodeId: 'sub-c-n', toNodeId: 'sub-e-n', roadType: 'residential', useTerrainElevation: true },
  { id: 'sub-st-ws', name: 'Willow Brook Dr', regionId: 'suburbs', fromNodeId: 'sub-west-entry', toNodeId: 'sub-w-s', roadType: 'residential', hasParkingBays: true, useTerrainElevation: true },
  { id: 'sub-st-cs', name: 'Brookside Park Ave', regionId: 'suburbs', fromNodeId: 'sub-hub', toNodeId: 'sub-c-s', roadType: 'residential', hasParkingBays: true, useTerrainElevation: true },
  { id: 'sub-st-es', name: 'Meadowview Dr', regionId: 'suburbs', fromNodeId: 'sub-east', toNodeId: 'sub-e-s', roadType: 'residential', hasParkingBays: true, useTerrainElevation: true },
  { id: 'sub-st-s1', name: 'Brookside Green W', regionId: 'suburbs', fromNodeId: 'sub-w-s', toNodeId: 'sub-c-s', roadType: 'residential', useTerrainElevation: true },
  { id: 'sub-st-s2', name: 'Brookside Green E', regionId: 'suburbs', fromNodeId: 'sub-c-s', toNodeId: 'sub-e-s', roadType: 'residential', useTerrainElevation: true },
  { id: 'sub-cds-oak', name: 'Oakleaf Court', regionId: 'suburbs', fromNodeId: 'sub-c-n', toNodeId: 'cds-sub-oak', roadType: 'residential', controlPoints: [{ x: 1240, y: 0.2, z: -315 }], useTerrainElevation: true },
  { id: 'sub-cds-maple', name: 'Maple Crescent Court', regionId: 'suburbs', fromNodeId: 'sub-east', toNodeId: 'cds-sub-maple', roadType: 'residential', controlPoints: [{ x: 1545, y: 0.2, z: -72 }], useTerrainElevation: true },
  { id: 'sub-cds-brook', name: 'Brookside Meadow Court', regionId: 'suburbs', fromNodeId: 'sub-e-s', toNodeId: 'cds-sub-brook', roadType: 'residential', controlPoints: [{ x: 1495, y: 0.2, z: 305 }], useTerrainElevation: true },
  { id: 'sub-cds-willow', name: 'Willow Pond Lane', regionId: 'suburbs', fromNodeId: 'sub-w-s', toNodeId: 'cds-sub-willow', roadType: 'residential', controlPoints: [{ x: 1005, y: 0.2, z: 305 }], useTerrainElevation: true },

  // ---- G. Expanded Country Perimeter Beltway & Radial Connectors ----
  { id: 'ring-west-comm', name: 'West Horizon Connector', regionId: 'commercial', fromNodeId: 'comm-outer-w', toNodeId: 'ring-w', roadType: 'highway', lanesPerDir: 2, sidewalkWidth: 0, useTerrainElevation: true },
  { id: 'ring-east-sub', name: 'East Meadow Connector', regionId: 'suburbs', fromNodeId: 'sub-far-e', toNodeId: 'ring-e', roadType: 'highway', lanesPerDir: 2, sidewalkWidth: 0, useTerrainElevation: true },
  { id: 'ring-north-sp', name: 'North Alpine Wilderness Hwy', regionId: 'mountain', fromNodeId: 'alpine-valley', toNodeId: 'ring-n', roadType: 'highway', lanesPerDir: 2, sidewalkWidth: 0, useTerrainElevation: true },
  {
    id: 'ring-south-des',
    name: 'South Desert Coast Connector',
    regionId: 'desert',
    fromNodeId: 'des-radar',
    toNodeId: 'ring-s',
    roadType: 'highway',
    lanesPerDir: 2,
    sidewalkWidth: 0,
    controlPoints: [{ x: 520, y: 1.0, z: 1360 }],
    useTerrainElevation: true,
  },
  { id: 'ring-nw-n', name: 'Outer North Beltway W', regionId: 'mountain', fromNodeId: 'ring-nw', toNodeId: 'ring-n', roadType: 'highway', lanesPerDir: 2, sidewalkWidth: 0, useTerrainElevation: true },
  { id: 'ring-n-ne', name: 'Outer North Beltway E', regionId: 'mountain', fromNodeId: 'ring-n', toNodeId: 'ring-ne', roadType: 'highway', lanesPerDir: 2, sidewalkWidth: 0, useTerrainElevation: true },
  { id: 'ring-ne-e', name: 'Outer East Beltway N', regionId: 'suburbs', fromNodeId: 'ring-ne', toNodeId: 'ring-e', roadType: 'highway', lanesPerDir: 2, sidewalkWidth: 0, useTerrainElevation: true },
  { id: 'ring-e-se', name: 'Outer East Beltway S', regionId: 'suburbs', fromNodeId: 'ring-e', toNodeId: 'ring-se', roadType: 'highway', lanesPerDir: 2, sidewalkWidth: 0, useTerrainElevation: true },
  { id: 'ring-se-s', name: 'Outer South Beltway E', regionId: 'desert', fromNodeId: 'ring-se', toNodeId: 'ring-s', roadType: 'highway', lanesPerDir: 2, sidewalkWidth: 0, useTerrainElevation: true },
  { id: 'ring-s-sw', name: 'Outer South Causeway W', regionId: 'coastal', fromNodeId: 'ring-s', toNodeId: 'ring-sw', roadType: 'highway', lanesPerDir: 2, sidewalkWidth: 0, structure: 'bridge' },
  { id: 'ring-sw-w', name: 'Outer West Coastway', regionId: 'commercial', fromNodeId: 'ring-sw', toNodeId: 'ring-w', roadType: 'highway', lanesPerDir: 2, sidewalkWidth: 0, useTerrainElevation: true },
  { id: 'ring-w-nw', name: 'Outer West Timberline Pkwy', regionId: 'rural', fromNodeId: 'ring-w', toNodeId: 'ring-nw', roadType: 'highway', lanesPerDir: 2, sidewalkWidth: 0, useTerrainElevation: true },

  // ---- H. Unified Meridian Skyway Graph Links, Bridge Approaches & Waterfront Road ----
  { id: 'sky-conn-east-blvd', name: 'Eastgate Skyway Approach', regionId: 'central', fromNodeId: 'cds-e-s', toNodeId: 'sky-east-merge', roadType: 'avenue', lanesPerDir: 2 },
  { id: 'sky-conn-ind-blvd', name: 'Freight Yard Skyway Link', regionId: 'industrial', fromNodeId: 'ind-560-s', toNodeId: 'sky-east-merge', roadType: 'avenue', lanesPerDir: 2, controlPoints: [{ x: 428, y: 0.05, z: 182 }] },
  { id: 'sky-graph-onramp', name: 'Meridian Skyway East On-Ramp', regionId: 'central', fromNodeId: 'sky-east-merge', toNodeId: 'sky-east-top', roadType: 'ramp', lanesPerDir: 3, structure: 'overpass', logicalOnly: true, skywayLink: true },
  { id: 'sky-graph-main-e', name: 'Meridian Skyway Elevated Deck E', regionId: 'central', fromNodeId: 'sky-east-top', toNodeId: 'sky-south-mid', roadType: 'highway', lanesPerDir: 6, structure: 'overpass', logicalOnly: true, skywayLink: true },
  { id: 'sky-graph-main-w', name: 'Meridian Skyway Approach to Tunnel', regionId: 'central', fromNodeId: 'sky-south-mid', toNodeId: 'sky-west-tunnel-e', roadType: 'highway', lanesPerDir: 6, structure: 'overpass', logicalOnly: true, skywayLink: true },
  { id: 'sky-graph-tunnel', name: 'Skyway Office Tower Tunnel', regionId: 'central', fromNodeId: 'sky-west-tunnel-e', toNodeId: 'sky-west-tunnel-w', roadType: 'highway', lanesPerDir: 6, structure: 'tunnel', logicalOnly: true, skywayLink: true },
  { id: 'sky-graph-bay-app', name: 'Skyway Bayfront Curve', regionId: 'coastal', fromNodeId: 'sky-west-tunnel-w', toNodeId: 'sky-bridge-east-pt', roadType: 'highway', lanesPerDir: 6, structure: 'overpass', logicalOnly: true, skywayLink: true },
  { id: 'sky-graph-bridge', name: 'Skyway Bridge Main Span', regionId: 'coastal', fromNodeId: 'sky-bridge-east-pt', toNodeId: 'sky-bridge-west-pt', roadType: 'highway', lanesPerDir: 6, structure: 'bridge', logicalOnly: true, skywayLink: true },
  { id: 'sky-graph-west-ramp', name: 'West Headland Bridge Off-Ramp', regionId: 'coastal', fromNodeId: 'sky-bridge-west-pt', toNodeId: 'sky-bridge-toll', roadType: 'ramp', lanesPerDir: 3, structure: 'overpass', skywayLink: true },
  { id: 'coast-waterfront-n', name: 'West Bayfront Promenade', regionId: 'coastal', fromNodeId: 'sky-bridge-toll', toNodeId: 'bayfront-w-jct', roadType: 'avenue', lanesPerDir: 2, hasTreeMedian: true, useTerrainElevation: true },
  { id: 'coast-waterfront-e', name: 'Sapphire Headland Connector', regionId: 'coastal', fromNodeId: 'bayfront-w-jct', toNodeId: 'coast-west', roadType: 'avenue', lanesPerDir: 2, useTerrainElevation: true },
  { id: 'coast-waterfront-ring', name: 'Coastal Toll Beltway Link', regionId: 'commercial', fromNodeId: 'sky-bridge-toll', toNodeId: 'comm-south-link', roadType: 'avenue', lanesPerDir: 2, controlPoints: [{ x: -990, y: 0.9, z: 540 }], useTerrainElevation: true },

  // ---- I. Reserved District Entry Spurs (Future Expansion Barrier Junctions) ----
  { id: 'spur-apex-heights', name: 'Apex Heights Reserved Blvd', regionId: 'commercial', fromNodeId: 'ring-nw', toNodeId: 'exp-apex-heights', roadType: 'avenue', lanesPerDir: 2, useTerrainElevation: true },
  { id: 'spur-observatory-hill', name: 'Observatory Hill Ascent', regionId: 'mountain', fromNodeId: 'ring-n', toNodeId: 'exp-observatory-hill', roadType: 'avenue', lanesPerDir: 2, useTerrainElevation: true },
  { id: 'spur-highfall-dam', name: 'Highfall Reservoir Access', regionId: 'mountain', fromNodeId: 'ring-ne', toNodeId: 'exp-highfall-dam', roadType: 'avenue', lanesPerDir: 2, useTerrainElevation: true },
  { id: 'spur-the-foundry', name: 'The Foundry Industrial Spur', regionId: 'suburbs', fromNodeId: 'ring-e', toNodeId: 'exp-the-foundry', roadType: 'avenue', lanesPerDir: 2, useTerrainElevation: true },
  { id: 'spur-the-static', name: 'The Static Nightlife Spur', regionId: 'commercial', fromNodeId: 'ring-w', toNodeId: 'exp-the-static', roadType: 'avenue', lanesPerDir: 2, useTerrainElevation: true },
  { id: 'spur-the-cinders', name: 'The Cinders Old Town Spur', regionId: 'coastal', fromNodeId: 'comm-south-link', toNodeId: 'exp-the-cinders', roadType: 'avenue', lanesPerDir: 2, useTerrainElevation: true },
  { id: 'spur-drift-island', name: 'Drift Island Ferry Causeway', regionId: 'coastal', fromNodeId: 'ring-s', toNodeId: 'exp-drift-island', roadType: 'avenue', lanesPerDir: 1, useTerrainElevation: true },
  { id: 'spur-cold-harbor', name: 'Salt Flats & Cold Harbor Spur', regionId: 'coastal', fromNodeId: 'ring-sw', toNodeId: 'exp-cold-harbor', roadType: 'avenue', lanesPerDir: 2, useTerrainElevation: true },
  { id: 'spur-saint-elias', name: 'Saint Elias Medical Parkway', regionId: 'desert', fromNodeId: 'ring-se', toNodeId: 'exp-saint-elias', roadType: 'avenue', lanesPerDir: 2, useTerrainElevation: true },
];

export const PHONIX_ROAD_GRAPH = new RoadNetworkGraph(
  PHONIX_ROAD_NODES,
  PHONIX_ROAD_EDGES,
);

const FLATTEN_CELL_SIZE = 160;
let flattenGridReady = false;
const flattenEdgeGrid = new Map<number, SampledRoadEdge[]>();
const flattenNodeGrid = new Map<number, RoadNodeDef[]>();

function hashFlattenCell(cx: number, cz: number): number {
  return ((cx + 512) << 12) ^ (cz + 512);
}

function ensureFlattenSpatialIndex(): void {
  if (flattenGridReady) return;
  flattenGridReady = true;

  for (const node of PHONIX_ROAD_GRAPH.getNodes()) {
    let radius = 0;
    if (node.kind === 'roundabout' && node.roundabout) {
      radius = node.roundabout.outerRadius + 22;
    } else if (node.kind === 'cul_de_sac') {
      radius = (node.culDeSacRadius ?? 10.0) + 18;
    } else {
      continue;
    }
    const minCx = Math.floor((node.x - radius) / FLATTEN_CELL_SIZE);
    const maxCx = Math.floor((node.x + radius) / FLATTEN_CELL_SIZE);
    const minCz = Math.floor((node.z - radius) / FLATTEN_CELL_SIZE);
    const maxCz = Math.floor((node.z + radius) / FLATTEN_CELL_SIZE);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = hashFlattenCell(cx, cz);
        let list = flattenNodeGrid.get(key);
        if (!list) {
          list = [];
          flattenNodeGrid.set(key, list);
        }
        list.push(node);
      }
    }
  }

  for (const edge of PHONIX_ROAD_GRAPH.getEdges()) {
    if (edge.def.logicalOnly && edge.def.regionId === 'central') continue;
    if (edge.def.structure === 'overpass' || edge.def.structure === 'bridge') continue;
    if (edge.def.id === 'tun-fw-bore') continue;
    const pad = edge.baseWidth * 0.5 + 22;
    const minCx = Math.floor((edge.bounds.minX - pad) / FLATTEN_CELL_SIZE);
    const maxCx = Math.floor((edge.bounds.maxX + pad) / FLATTEN_CELL_SIZE);
    const minCz = Math.floor((edge.bounds.minZ - pad) / FLATTEN_CELL_SIZE);
    const maxCz = Math.floor((edge.bounds.maxZ + pad) / FLATTEN_CELL_SIZE);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = hashFlattenCell(cx, cz);
        let list = flattenEdgeGrid.get(key);
        if (!list) {
          list = [];
          flattenEdgeGrid.set(key, list);
        }
        list.push(edge);
      }
    }
  }
}

/**
 * Computes minimum distance from any world XZ point to ground-level graph road edges,
 * roundabouts, and cul-de-sacs returning a [0..1] terrain flatten factor plus target road base elevation.
 * Excludes elevated overpasses, bridges, and underground tunnel bores so terrain doesn't spike/sink beneath/above them.
 */
export function sampleRoadCorridorFlatten(
  x: number,
  z: number,
): { factor: number; baseY: number } {
  ensureFlattenSpatialIndex();
  let minFactor = 1.0;
  let targetY = z < -510 && Math.abs(x) < 160 ? 5.2 : 0;

  const smoothstep = (e0: number, e1: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  const cellKey = hashFlattenCell(
    Math.floor(x / FLATTEN_CELL_SIZE),
    Math.floor(z / FLATTEN_CELL_SIZE),
  );
  const cellNodes = flattenNodeGrid.get(cellKey);
  if (cellNodes) {
    for (let i = 0; i < cellNodes.length; i++) {
      const node = cellNodes[i];
      if (node.kind === 'roundabout' && node.roundabout) {
        const d = Math.hypot(x - node.x, z - node.z);
        const r = node.roundabout.outerRadius + 4;
        if (d < r + 18) {
          const f = smoothstep(r, r + 18, d);
          if (f < minFactor) {
            minFactor = f;
            targetY = node.y;
          }
        }
      } else if (node.kind === 'cul_de_sac') {
        const d = Math.hypot(x - node.x, z - node.z);
        const r = (node.culDeSacRadius ?? 10.0) + 3.5;
        if (d < r + 14) {
          const f = smoothstep(r, r + 14, d);
          if (f < minFactor) {
            minFactor = f;
            targetY = node.y;
          }
        }
      }
    }
  }

  const cellEdges = flattenEdgeGrid.get(cellKey);
  if (cellEdges) {
    for (let eIdx = 0; eIdx < cellEdges.length; eIdx++) {
      const edge = cellEdges[eIdx];
      const pad = edge.baseWidth * 0.5 + 22;
      if (
        x < edge.bounds.minX - pad ||
        x > edge.bounds.maxX + pad ||
        z < edge.bounds.minZ - pad ||
        z > edge.bounds.maxZ + pad
      ) {
        continue;
      }
      const pts = edge.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const abx = b.x - a.x;
        const abz = b.z - a.z;
        const lenSq = abx * abx + abz * abz;
        if (lenSq < 1e-4) continue;
        const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq));
        const d = Math.hypot(x - (a.x + abx * t), z - (a.z + abz * t));
        const halfW = (a.width + b.width) * 0.25 + 2.5;
        if (d < halfW + 16) {
          const f = smoothstep(halfW, halfW + 16, d);
          if (f < minFactor) {
            minFactor = f;
            targetY = a.y + (b.y - a.y) * t;
          }
        }
      }
    }
  }

  return { factor: minFactor, baseY: targetY };
}

export interface RoadGraphValidationReport {
  nodeCount: number;
  edgeCount: number;
  connectedComponents: number;
  disconnectedEdges: string[];
  deadEnds: { id: string; name: string; x: number; z: number }[];
  futureExpansionGates: { id: string; name: string; x: number; y: number; z: number; yaw: number }[];
  overlappingPairs: { a: string; b: string; x: number; z: number }[];
}

export function getFutureExpansionGates(): {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}[] {
  const out: { id: string; label: string; x: number; y: number; z: number; yaw: number }[] = [];
  for (const node of PHONIX_ROAD_GRAPH.getNodes()) {
    if (!node.futureExpansion) continue;
    const edges = PHONIX_ROAD_GRAPH.getEdges().filter(
      (e) => e.def.fromNodeId === node.id || e.def.toNodeId === node.id,
    );
    let yaw = 0;
    if (edges.length > 0) {
      const e = edges[0];
      const otherId = e.def.fromNodeId === node.id ? e.def.toNodeId : e.def.fromNodeId;
      const other = PHONIX_ROAD_GRAPH.getNode(otherId);
      if (other) {
        yaw = Math.atan2(node.x - other.x, node.z - other.z);
      }
    }
    out.push({
      id: node.id,
      label: node.expansionLabel ?? node.name ?? node.id,
      x: node.x,
      y: node.y,
      z: node.z,
      yaw,
    });
  }
  return out;
}

/**
 * Validates road graph connectivity, dead ends (excluding marked cul-de-sacs,
 * tunnel portals, and future-expansion gates), and duplicate overlapping edges.
 */
export function validateRoadGraph(): RoadGraphValidationReport {
  const nodes = PHONIX_ROAD_GRAPH.getNodes();
  const edges = PHONIX_ROAD_GRAPH.getEdges();
  const nodeIds = new Set(nodes.map((n) => n.id));
  const degree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const n of nodes) {
    degree.set(n.id, 0);
    adj.set(n.id, []);
  }

  const disconnectedEdges: string[] = [];
  for (const e of edges) {
    const a = e.def.fromNodeId;
    const b = e.def.toNodeId;
    if (!nodeIds.has(a) || !nodeIds.has(b)) {
      disconnectedEdges.push(e.def.id);
      continue;
    }
    degree.set(a, (degree.get(a) ?? 0) + 1);
    degree.set(b, (degree.get(b) ?? 0) + 1);
    adj.get(a)!.push(b);
    adj.get(b)!.push(a);
  }

  // Count connected components via BFS
  const visited = new Set<string>();
  let connectedComponents = 0;
  for (const n of nodes) {
    if (visited.has(n.id)) continue;
    connectedComponents++;
    const queue = [n.id];
    visited.add(n.id);
    while (queue.length > 0) {
      const cur = queue.pop()!;
      for (const nxt of adj.get(cur) ?? []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
  }

  const deadEnds: { id: string; name: string; x: number; z: number }[] = [];
  for (const n of nodes) {
    const deg = degree.get(n.id) ?? 0;
    if (deg <= 1) {
      const allowed =
        n.kind === 'cul_de_sac' ||
        n.kind === 'terminus' ||
        n.kind === 'tunnel_portal' ||
        n.futureExpansion;
      if (!allowed) {
        deadEnds.push({ id: n.id, name: n.name ?? n.id, x: n.x, z: n.z });
      }
    }
  }

  const overlappingPairs: { a: string; b: string; x: number; z: number }[] = [];
  for (let i = 0; i < edges.length; i++) {
    const ea = edges[i];
    for (let j = i + 1; j < edges.length; j++) {
      const eb = edges[j];
      const sameEnds =
        (ea.def.fromNodeId === eb.def.fromNodeId && ea.def.toNodeId === eb.def.toNodeId) ||
        (ea.def.fromNodeId === eb.def.toNodeId && ea.def.toNodeId === eb.def.fromNodeId);
      if (sameEnds) {
        const mid = ea.points[Math.floor(ea.points.length * 0.5)];
        overlappingPairs.push({
          a: ea.def.id,
          b: eb.def.id,
          x: mid?.x ?? 0,
          z: mid?.z ?? 0,
        });
      }
    }
  }

  const gates = getFutureExpansionGates().map((g) => ({
    id: g.id,
    name: g.label,
    x: g.x,
    y: g.y,
    z: g.z,
    yaw: g.yaw,
  }));

  return {
    nodeCount: nodes.length,
    edgeCount: edges.length,
    connectedComponents,
    disconnectedEdges,
    deadEnds,
    futureExpansionGates: gates,
    overlappingPairs,
  };
}
