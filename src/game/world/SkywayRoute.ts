import * as THREE from 'three';

export type SkywaySegmentKind = 'ramp' | 'straight' | 'curve' | 'tunnel' | 'bridge';

export interface SkywayRouteSegment {
  readonly id: string;
  readonly index: number;
  readonly name: string;
  readonly kind: SkywaySegmentKind;
  start: THREE.Vector3;
  end: THREE.Vector3;
  /** Optional interior control points defining curves/vertical profiles (excludes start/end) */
  controlPoints?: THREE.Vector3[];
  /** Total deck width in world units (12 lanes + shoulders + central divider) */
  readonly width: number;
  /** Banking angle in radians (0 = level deck) */
  readonly bankRad: number;
  /** Number of ground lanes on this segment */
  readonly groundLanes: number;
  /** Number of elevated flying-car lanes above this segment */
  readonly flyingLanes: number;
  readonly tunnelClearHeight?: number;
  readonly isTunnel?: boolean;
  readonly isBridge?: boolean;
}

export interface SkywayDisconnection {
  readonly fromId: string;
  readonly toId: string;
  readonly gapDistance: number;
  readonly heightMismatch: number;
  readonly position: { x: number; y: number; z: number };
  readonly snapped: boolean;
}

export interface SkywayCorridorHit {
  readonly id: string;
  readonly tag: string;
  readonly action: 'moved' | 'removed' | 'flagged';
  readonly position: { x: number; y: number; z: number };
  readonly reason: string;
}

export interface SkywayValidationReport {
  readonly checkedAt: number;
  readonly segmentCount: number;
  readonly disconnectedCount: number;
  readonly disconnectedPairs: SkywayDisconnection[];
  readonly corridorViolations: SkywayCorridorHit[];
  readonly corridorViolationCount: number;
}

export interface SkywayCorridorQuery {
  readonly inside: boolean;
  readonly t: number;
  readonly segmentIndex: number;
  readonly deckY: number;
  readonly distXZ: number;
  readonly isTunnel: boolean;
  readonly closestX: number;
  readonly closestZ: number;
  readonly rightX: number;
  readonly rightZ: number;
}

export const SKYWAY_ROUTE_WIDTH = 42;
export const SKYWAY_ROUTE_HALF_WIDTH = SKYWAY_ROUTE_WIDTH * 0.5;
export const SKYWAY_CORRIDOR_SIDE_MARGIN = 6.0;
export const SKYWAY_CORRIDOR_HALF_WIDTH = SKYWAY_ROUTE_HALF_WIDTH + SKYWAY_CORRIDOR_SIDE_MARGIN; // 27m each side
export const SKYWAY_CORRIDOR_VERTICAL_CLEARANCE = 15.0;
export const SKYWAY_TUNNEL_CLEAR_HEIGHT = 17.5;
export const SKYWAY_DECK_COLLIDER_THICKNESS = 3.0; // Thick deck (>= 2 units) prevents tunneling
export const SKYWAY_SNAP_TOLERANCE = 0.1;

/** Canonical 12-lane offsets (6 per direction, measured from center divider along right vector) */
export const SKYWAY_GROUND_LANE_OFFSETS: readonly number[] = [
  2.8, 6.0, 9.2, 12.4, 15.6, 18.4,
];

/** Canonical 6 elevated flying-car lane offsets (3 per direction) */
export const SKYWAY_FLYING_LANE_BANDS: readonly { offset: number; altOffset: number }[] = [
  { offset: 7.0, altOffset: 17.0 },
  { offset: 16.5, altOffset: 28.0 },
  { offset: 26.0, altOffset: 17.0 },
];

/**
 * Single Source of Truth for the Meridian Skyway + Skyway Bridge route.
 * Every visual deck ribbon, thick oriented collision slab, barrier, pillar,
 * tunnel bore, gantry, lane marker, road vehicle lane, flying-car lane, and
 * corridor clearance check is generated directly from this ordered list.
 */
export function createSkywayRouteSegments(): SkywayRouteSegment[] {
  return [
    {
      id: 'seg-0-onramp',
      index: 0,
      name: 'Eastgate On-Ramp',
      kind: 'ramp',
      start: new THREE.Vector3(296, 0.05, 118),
      end: new THREE.Vector3(248, 23.5, 168),
      controlPoints: [
        new THREE.Vector3(278, 8.2, 134),
        new THREE.Vector3(262, 17.4, 152),
      ],
      width: SKYWAY_ROUTE_WIDTH,
      bankRad: 0,
      groundLanes: 12,
      flyingLanes: 6,
    },
    {
      id: 'seg-1-eastgate-curve',
      index: 1,
      name: 'Eastgate Elevated Sweep',
      kind: 'curve',
      start: new THREE.Vector3(248, 23.5, 168),
      end: new THREE.Vector3(198, 27.5, 268),
      controlPoints: [new THREE.Vector3(228, 25.8, 218)],
      width: SKYWAY_ROUTE_WIDTH,
      bankRad: 0,
      groundLanes: 12,
      flyingLanes: 6,
    },
    {
      id: 'seg-2-express-curve',
      index: 2,
      name: 'South Expressway Curve',
      kind: 'curve',
      start: new THREE.Vector3(198, 27.5, 268),
      end: new THREE.Vector3(110, 29.0, 316),
      controlPoints: [new THREE.Vector3(156, 28.6, 296)],
      width: SKYWAY_ROUTE_WIDTH,
      bankRad: 0,
      groundLanes: 12,
      flyingLanes: 6,
    },
    {
      id: 'seg-3-south-deck',
      index: 3,
      name: 'South Express Deck',
      kind: 'straight',
      start: new THREE.Vector3(110, 29.0, 316),
      end: new THREE.Vector3(38, 29.0, 328),
      width: SKYWAY_ROUTE_WIDTH,
      bankRad: 0,
      groundLanes: 12,
      flyingLanes: 6,
    },
    {
      id: 'seg-4-downtown-sweep',
      index: 4,
      name: 'South Downtown High Sweep',
      kind: 'curve',
      start: new THREE.Vector3(38, 29.0, 328),
      end: new THREE.Vector3(-58, 29.0, 352),
      width: SKYWAY_ROUTE_WIDTH,
      bankRad: 0,
      groundLanes: 12,
      flyingLanes: 6,
    },
    {
      id: 'seg-5-tunnel-approach',
      index: 5,
      name: 'Tower Tunnel Approach',
      kind: 'straight',
      start: new THREE.Vector3(-58, 29.0, 352),
      end: new THREE.Vector3(-156, 29.0, 382),
      width: SKYWAY_ROUTE_WIDTH,
      bankRad: 0,
      groundLanes: 12,
      flyingLanes: 6,
    },
    {
      id: 'seg-6-office-tunnel',
      index: 6,
      name: 'Bored Office Tower Tunnel',
      kind: 'tunnel',
      start: new THREE.Vector3(-156, 29.0, 382),
      end: new THREE.Vector3(-258, 29.0, 424),
      width: SKYWAY_ROUTE_WIDTH,
      bankRad: 0,
      groundLanes: 12,
      flyingLanes: 6,
      isTunnel: true,
      tunnelClearHeight: SKYWAY_TUNNEL_CLEAR_HEIGHT,
    },
    {
      id: 'seg-7-bayfront-curve',
      index: 7,
      name: 'Bayfront Bridge Approach',
      kind: 'curve',
      start: new THREE.Vector3(-258, 29.0, 424),
      end: new THREE.Vector3(-342, 28.8, 480),
      width: SKYWAY_ROUTE_WIDTH,
      bankRad: 0,
      groundLanes: 12,
      flyingLanes: 6,
    },
    {
      id: 'seg-8-bridge-east',
      index: 8,
      name: 'Skyway Bridge · East Span',
      kind: 'bridge',
      start: new THREE.Vector3(-342, 28.8, 480),
      end: new THREE.Vector3(-424, 31.0, 542),
      width: SKYWAY_ROUTE_WIDTH,
      bankRad: 0,
      groundLanes: 12,
      flyingLanes: 6,
      isBridge: true,
    },
    {
      id: 'seg-9-bridge-center',
      index: 9,
      name: 'Skyway Bridge · Main Span',
      kind: 'bridge',
      start: new THREE.Vector3(-424, 31.0, 542),
      end: new THREE.Vector3(-646, 30.5, 658),
      controlPoints: [new THREE.Vector3(-548, 32.0, 614)],
      width: SKYWAY_ROUTE_WIDTH,
      bankRad: 0,
      groundLanes: 12,
      flyingLanes: 6,
      isBridge: true,
    },
    {
      id: 'seg-10-bridge-west',
      index: 10,
      name: 'Skyway Bridge · West Headland',
      kind: 'bridge',
      start: new THREE.Vector3(-646, 30.5, 658),
      end: new THREE.Vector3(-752, 24.0, 686),
      width: SKYWAY_ROUTE_WIDTH,
      bankRad: 0,
      groundLanes: 12,
      flyingLanes: 6,
      isBridge: true,
    },
  ];
}

/**
 * Validates that every consecutive segment pair meets within SKYWAY_SNAP_TOLERANCE (0.1u)
 * and automatically snaps any misaligned start point to the preceding end point.
 */
export function validateAndSnapSkywayRoute(
  segments: SkywayRouteSegment[],
): SkywayDisconnection[] {
  const issues: SkywayDisconnection[] = [];
  for (let i = 0; i < segments.length - 1; i++) {
    const a = segments[i];
    const b = segments[i + 1];
    const gap = a.end.distanceTo(b.start);
    const dy = Math.abs(a.end.y - b.start.y);
    if (gap > SKYWAY_SNAP_TOLERANCE || dy > SKYWAY_SNAP_TOLERANCE) {
      console.warn(
        `[SkywayRoute] Disconnected segments ${a.id} -> ${b.id}: gap=${gap.toFixed(3)}u, dy=${dy.toFixed(3)}u. Auto-snapping.`,
      );
      b.start.copy(a.end);
      issues.push({
        fromId: a.id,
        toId: b.id,
        gapDistance: gap,
        heightMismatch: dy,
        position: { x: a.end.x, y: a.end.y, z: a.end.z },
        snapped: true,
      });
    }
  }
  return issues;
}

export interface SkywayRouteData {
  readonly segments: SkywayRouteSegment[];
  readonly curve: THREE.CatmullRomCurve3;
  readonly totalLength: number;
  readonly segmentTRanges: { startT: number; endT: number }[];
  readonly tunnelTStart: number;
  readonly tunnelTEnd: number;
  readonly bridgeTStart: number;
  readonly bridgeTEnd: number;
  readonly tower1T: number;
  readonly tower2T: number;
  readonly initialDisconnections: SkywayDisconnection[];
  /** Coarse precomputed centerline samples for ultra-fast corridor queries */
  readonly samples: { x: number; y: number; z: number; rx: number; rz: number; t: number; segIdx: number }[];
}

const UP_VEC = new THREE.Vector3(0, 1, 0);

function buildSkywayRouteData(): SkywayRouteData {
  const segments = createSkywayRouteSegments();
  const initialDisconnections = validateAndSnapSkywayRoute(segments);

  // Build ordered control polyline directly from segment starts/controlPoints/final end
  const pts: THREE.Vector3[] = [];
  const segStartPtIndex: number[] = [];
  for (let i = 0; i < segments.length; i++) {
    segStartPtIndex.push(pts.length);
    pts.push(segments[i].start.clone());
    if (segments[i].controlPoints) {
      for (const cp of segments[i].controlPoints!) {
        pts.push(cp.clone());
      }
    }
  }
  pts.push(segments[segments.length - 1].end.clone());

  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  const totalLength = Math.max(900, curve.getLength());

  // Compute exact normalized [startT, endT] for each segment by matching polyline arc lengths
  const rawLen: number[] = [0];
  let running = 0;
  for (let i = 1; i < pts.length; i++) {
    running += pts[i].distanceTo(pts[i - 1]);
    rawLen.push(running);
  }
  const safeTotalRaw = Math.max(1, running);

  const segmentTRanges: { startT: number; endT: number }[] = [];
  for (let i = 0; i < segments.length; i++) {
    const startIdx = segStartPtIndex[i];
    const endIdx = i + 1 < segments.length ? segStartPtIndex[i + 1] : pts.length - 1;
    const rawStartT = rawLen[startIdx] / safeTotalRaw;
    const rawEndT = rawLen[endIdx] / safeTotalRaw;
    segmentTRanges.push({ startT: rawStartT, endT: rawEndT });
  }

  // Refine segment boundaries by finding closest curve t to each segment junction point
  const refineClosestT = (target: THREE.Vector3, minT: number, maxT: number): number => {
    let bestT = (minT + maxT) * 0.5;
    let bestD = Infinity;
    const p = new THREE.Vector3();
    for (let s = 0; s <= 48; s++) {
      const t = minT + (maxT - minT) * (s / 48);
      curve.getPointAt(Math.max(0, Math.min(1, t)), p);
      const d = p.distanceToSquared(target);
      if (d < bestD) {
        bestD = d;
        bestT = t;
      }
    }
    return bestT;
  };

  segmentTRanges[0].startT = 0;
  for (let i = 0; i < segments.length - 1; i++) {
    const approx = segmentTRanges[i].endT;
    const refined = refineClosestT(
      segments[i].end,
      Math.max(0, approx - 0.08),
      Math.min(1, approx + 0.08),
    );
    segmentTRanges[i].endT = refined;
    segmentTRanges[i + 1].startT = refined;
  }
  segmentTRanges[segments.length - 1].endT = 1;

  const tunnelIdx = segments.findIndex((s) => s.isTunnel);
  const bridgeStartIdx = segments.findIndex((s) => s.isBridge);
  const bridgeEndIdx = segments.length - 1;
  const centerBridgeIdx = segments.findIndex((s) => s.id === 'seg-9-bridge-center');

  const tunnelTStart = tunnelIdx >= 0 ? segmentTRanges[tunnelIdx].startT : 0.435;
  const tunnelTEnd = tunnelIdx >= 0 ? segmentTRanges[tunnelIdx].endT : 0.535;
  const bridgeTStart = bridgeStartIdx >= 0 ? segmentTRanges[bridgeStartIdx].startT : 0.58;
  const bridgeTEnd = segmentTRanges[bridgeEndIdx].endT;
  const tower1T = centerBridgeIdx >= 0 ? segmentTRanges[centerBridgeIdx].startT : 0.67;
  const tower2T = centerBridgeIdx >= 0 ? segmentTRanges[centerBridgeIdx].endT : 0.87;

  // Build 120 fast lookup samples for corridor & chunk queries
  const samples: SkywayRouteData['samples'] = [];
  const p = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();
  const sampleCount = 120;
  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    curve.getPointAt(t, p);
    curve.getTangentAt(t, tan).normalize();
    right.crossVectors(tan, UP_VEC).normalize();
    let segIdx = 0;
    for (let s = 0; s < segmentTRanges.length; s++) {
      if (t >= segmentTRanges[s].startT && t <= segmentTRanges[s].endT) {
        segIdx = s;
        break;
      }
    }
    samples.push({
      x: p.x,
      y: p.y,
      z: p.z,
      rx: right.x,
      rz: right.z,
      t,
      segIdx,
    });
  }

  return {
    segments,
    curve,
    totalLength,
    segmentTRanges,
    tunnelTStart,
    tunnelTEnd,
    bridgeTStart,
    bridgeTEnd,
    tower1T,
    tower2T,
    initialDisconnections,
    samples,
  };
}

/** Shared singleton route so ChunkRecipe, MeridianSkywayBuilder, validation, and missions agree 100%. */
export const SHARED_SKYWAY_ROUTE: SkywayRouteData = buildSkywayRouteData();

/**
 * Fast XZ + vertical clearance test against the Meridian Skyway corridor.
 * Used automatically by ChunkRecipe (preventing future spawns inside the corridor)
 * and by the runtime validator / city cleanup pass.
 */
export function querySkywayCorridor(
  x: number,
  z: number,
  objectMinY = 0,
  objectMaxY = 40,
  extraSideMargin = 0,
): SkywayCorridorQuery {
  const samples = SHARED_SKYWAY_ROUTE.samples;
  const maxHalfW = SKYWAY_CORRIDOR_HALF_WIDTH + extraSideMargin;
  let bestDistSq = Infinity;
  let bestIdx = 0;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestIdx = i;
    }
  }

  const best = samples[bestIdx];
  const distXZ = Math.sqrt(bestDistSq);
  const seg = SHARED_SKYWAY_ROUTE.segments[best.segIdx];
  const vertClear = seg.isTunnel
    ? seg.tunnelClearHeight ?? SKYWAY_TUNNEL_CLEAR_HEIGHT
    : SKYWAY_CORRIDOR_VERTICAL_CLEARANCE;

  const overlapsVertical =
    objectMaxY >= best.y - 1.5 && objectMinY <= best.y + vertClear;

  return {
    inside: distXZ <= maxHalfW && overlapsVertical,
    t: best.t,
    segmentIndex: best.segIdx,
    deckY: best.y,
    distXZ,
    isTunnel: Boolean(seg.isTunnel),
    closestX: best.x,
    closestZ: best.z,
    rightX: best.rx,
    rightZ: best.rz,
  };
}

/** Convenience XZ-only check for ChunkRecipe placement guards (with optional object height). */
export function isPointInSkywayCorridor(
  x: number,
  z: number,
  clearanceRadius = 0,
  heightAboveGround = 42,
): boolean {
  const q = querySkywayCorridor(x, z, 0, heightAboveGround, clearanceRadius);
  return q.inside;
}
