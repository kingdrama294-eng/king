import * as THREE from 'three';
import { PHONIX_ROAD_GRAPH, SampledRoadEdge } from '../world/RoadGraph';
import { EmergencyRouteSegment } from './EmergencyTypes';

export interface NearestRoadPoint {
  edge: SampledRoadEdge;
  distanceS: number;
  x: number;
  y: number;
  z: number;
  distSq: number;
}

function isDrivableEmergencyEdge(edge: SampledRoadEdge): boolean {
  return edge.def.structure !== 'tunnel';
}

/**
 * Finds the nearest point along any ground/surface drivable edge in PHONIX_ROAD_GRAPH.
 */
export function findNearestRoadEdgePoint(
  x: number,
  z: number,
): NearestRoadPoint | null {
  const edges = PHONIX_ROAD_GRAPH.getEdges();
  let best: NearestRoadPoint | null = null;
  let bestDistSq = Infinity;

  for (let eIdx = 0; eIdx < edges.length; eIdx++) {
    const edge = edges[eIdx];
    if (!isDrivableEmergencyEdge(edge) || edge.points.length < 2) continue;

    // Quick AABB pre-reject when we already have a close match
    if (bestDistSq < 160 * 160) {
      const pad = Math.sqrt(bestDistSq) + 8;
      if (
        x < edge.bounds.minX - pad ||
        x > edge.bounds.maxX + pad ||
        z < edge.bounds.minZ - pad ||
        z > edge.bounds.maxZ + pad
      ) {
        continue;
      }
    }

    const pts = edge.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      if (lenSq < 1e-4) continue;

      const t = THREE.MathUtils.clamp(
        ((x - a.x) * abx + (z - a.z) * abz) / lenSq,
        0,
        1,
      );
      const px = a.x + abx * t;
      const pz = a.z + abz * t;
      const dSq = (px - x) * (px - x) + (pz - z) * (pz - z);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        const py = a.y + (b.y - a.y) * t;
        const s = a.s + (b.s - a.s) * t;
        best = {
          edge,
          distanceS: s,
          x: px,
          y: py,
          z: pz,
          distSq: dSq,
        };
      }
    }
  }

  // Fallback allowing logical central connectors if no surface edge matched
  if (!best) {
    for (let eIdx = 0; eIdx < edges.length; eIdx++) {
      const edge = edges[eIdx];
      if (edge.points.length < 2) continue;
      const mid = edge.points[Math.floor(edge.points.length * 0.5)];
      const dSq = (mid.x - x) ** 2 + (mid.z - z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = {
          edge,
          distanceS: mid.s,
          x: mid.x,
          y: mid.y,
          z: mid.z,
          distSq: dSq,
        };
      }
    }
  }

  return best;
}

/**
 * Picks a realistic dispatch spawn point along PHONIX_ROAD_GRAPH within [minDist, maxDist]
 * from the target incident so units arrive smoothly along real streets/avenues.
 */
export function findDispatchSpawnPoint(
  targetX: number,
  targetZ: number,
  minDist = 68,
  maxDist = 148,
): NearestRoadPoint | null {
  const edges = PHONIX_ROAD_GRAPH.getEdges();
  const minSq = minDist * minDist;
  const maxSq = maxDist * maxDist;

  let chosen: NearestRoadPoint | null = null;
  let bestScore = Infinity;
  const preferredDist = (minDist + maxDist) * 0.48;

  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i];
    if (!isDrivableEmergencyEdge(edge) || edge.totalLength < 14) continue;
    const pts = edge.points;
    const step = Math.max(1, Math.floor(pts.length / 4));
    for (let p = 0; p < pts.length; p += step) {
      const pt = pts[p];
      const dSq = (pt.x - targetX) ** 2 + (pt.z - targetZ) ** 2;
      if (dSq < minSq || dSq > maxSq) continue;
      const dist = Math.sqrt(dSq);
      const categoryBonus =
        edge.def.roadType === 'avenue' || edge.def.roadType === 'highway'
          ? -14
          : 0;
      const score = Math.abs(dist - preferredDist) + categoryBonus;
      if (score < bestScore) {
        bestScore = score;
        chosen = {
          edge,
          distanceS: pt.s,
          x: pt.x,
          y: pt.y,
          z: pt.z,
          distSq: dSq,
        };
      }
    }
  }

  if (chosen) return chosen;
  return findNearestRoadEdgePoint(targetX + minDist * 0.85, targetZ);
}

/**
 * Builds an ordered list of road-graph lane segments connecting a starting road edge+S
 * to the nearest road point beside (targetX, targetZ).
 */
export function buildEmergencyRoadRoute(
  startEdgeId: string,
  startS: number,
  targetX: number,
  targetZ: number,
): { segments: EmergencyRouteSegment[]; stopPoint: THREE.Vector3 } {
  const startEdge = PHONIX_ROAD_GRAPH.getEdge(startEdgeId);
  const dest = findNearestRoadEdgePoint(targetX, targetZ);

  if (!startEdge || !dest) {
    return {
      segments: [],
      stopPoint: new THREE.Vector3(targetX, 0, targetZ),
    };
  }

  if (startEdge.def.id === dest.edge.def.id) {
    const dir: 1 | -1 = dest.distanceS >= startS ? 1 : -1;
    const len = Math.abs(dest.distanceS - startS);
    return {
      segments: [
        {
          edgeId: startEdge.def.id,
          direction: dir,
          startS,
          endS: dest.distanceS,
          length: len,
        },
      ],
      stopPoint: new THREE.Vector3(dest.x, dest.y, dest.z),
    };
  }

  // Pick best entry node on startEdge and best arrival node on dest.edge
  const startCandidates = [startEdge.def.fromNodeId, startEdge.def.toNodeId];
  const endCandidates = [dest.edge.def.fromNodeId, dest.edge.def.toNodeId];

  let bestPath: { nodeIds: string[]; edgeIds: string[]; totalDistance: number } | null = null;
  let bestStartNode = startEdge.def.toNodeId;
  let bestEndNode = dest.edge.def.fromNodeId;
  let bestCost = Infinity;

  for (const sn of startCandidates) {
    // Respect one-way on start edge if starting partway along it
    if (startEdge.def.oneWay && sn === startEdge.def.fromNodeId && startS > 4) {
      continue;
    }
    const firstLeg =
      sn === startEdge.def.toNodeId
        ? startEdge.totalLength - startS
        : startS;

    for (const en of endCandidates) {
      if (dest.edge.def.oneWay && en === dest.edge.def.toNodeId) continue;
      const lastLeg =
        en === dest.edge.def.fromNodeId
          ? dest.distanceS
          : dest.edge.totalLength - dest.distanceS;

      const graphPath = PHONIX_ROAD_GRAPH.findShortestPath(sn, en);
      if (!graphPath) continue;
      const totalCost = firstLeg + graphPath.totalDistance + lastLeg;
      if (totalCost < bestCost) {
        bestCost = totalCost;
        bestPath = graphPath;
        bestStartNode = sn;
        bestEndNode = en;
      }
    }
  }

  const segments: EmergencyRouteSegment[] = [];

  // First segment: current edge to bestStartNode
  const firstDir: 1 | -1 = bestStartNode === startEdge.def.toNodeId ? 1 : -1;
  const firstEndS = firstDir === 1 ? startEdge.totalLength : 0;
  if (Math.abs(firstEndS - startS) > 0.5) {
    segments.push({
      edgeId: startEdge.def.id,
      direction: firstDir,
      startS,
      endS: firstEndS,
      length: Math.abs(firstEndS - startS),
    });
  }

  if (bestPath && bestPath.edgeIds.length > 0) {
    for (let i = 0; i < bestPath.edgeIds.length; i++) {
      const eid = bestPath.edgeIds[i];
      const u = bestPath.nodeIds[i];
      const edge = PHONIX_ROAD_GRAPH.getEdge(eid);
      if (!edge) continue;
      const dir: 1 | -1 = edge.def.fromNodeId === u ? 1 : -1;
      const s0 = dir === 1 ? 0 : edge.totalLength;
      const s1 = dir === 1 ? edge.totalLength : 0;
      segments.push({
        edgeId: eid,
        direction: dir,
        startS: s0,
        endS: s1,
        length: edge.totalLength,
      });
    }
  }

  // Final segment onto destination edge if not already traversed directly
  const lastSegment = segments[segments.length - 1];
  if (!lastSegment || lastSegment.edgeId !== dest.edge.def.id) {
    const finalDir: 1 | -1 = bestEndNode === dest.edge.def.fromNodeId ? 1 : -1;
    const finalStartS = finalDir === 1 ? 0 : dest.edge.totalLength;
    segments.push({
      edgeId: dest.edge.def.id,
      direction: finalDir,
      startS: finalStartS,
      endS: dest.distanceS,
      length: Math.abs(dest.distanceS - finalStartS),
    });
  } else {
    // Trim final segment right to dest.distanceS
    lastSegment.endS = dest.distanceS;
    lastSegment.length = Math.abs(lastSegment.endS - lastSegment.startS);
  }

  return {
    segments,
    stopPoint: new THREE.Vector3(dest.x, dest.y, dest.z),
  };
}
