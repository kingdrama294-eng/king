/**
 * Single Source of Truth for Meridian Bay's UNDERWATER layer & WATER ROUTE layer.
 * Defines the bay seabed bounds, water route graph (smuggler channel + patrol lanes),
 * surface-to-seabed foundation pilings, dive sites, and stealth hide spots.
 *
 * VALIDATION RULES:
 * 1. Underwater bay volume must NOT overlap reserved Underground volumes (Storm Drains
 *    outlet culvert, THE VAULT footprint, Skyway west tunnel).
 * 2. Every water route must reference valid endpoint IDs and stay within the bay bounds.
 * 3. Every waterfront/bay surface structure must connect to its seabed foundation.
 */

import { BALANCE } from '../config/BalanceConfig';
import { getTerrainHeight, WATER_SURFACE_Y } from './TerrainHeight';
import { UNDERGROUND_VOLUMES } from './UndergroundPlan';

export type WaterRouteKind = 'smuggler' | 'patrol' | 'shipping' | 'ferry';

export interface WaterNodeDef {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly kind: 'harbor' | 'patrol_dock' | 'graveyard' | 'island_dock' | 'channel' | 'dive_buoy';
}

export interface WaterRouteDef {
  readonly id: string;
  readonly name: string;
  readonly kind: WaterRouteKind;
  readonly fromNodeId: string;
  readonly toNodeId: string;
  readonly waypoints: readonly { readonly x: number; readonly z: number }[];
  readonly width: number;
  readonly lit: boolean;
  readonly patrolSpeed?: number;
}

export interface SurfaceFoundationDef {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly topY: number;
  readonly foundationBottomY: number;
  readonly kind: 'pier_pilings' | 'patrol_pilings' | 'stilt_village' | 'barge_anchor' | 'lighthouse_rock';
}

export interface BayHideSpotDef {
  readonly id: string;
  readonly kind: 'pier_shadow' | 'barge_gap' | 'buoy_cluster' | 'debris_kelp';
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly maxY: number;
}

export const WATER_ROUTE_NODES: readonly WaterNodeDef[] = [
  { id: 'wn-harbor-east', name: 'Sapphire Harbor East Pier', x: -372, z: 655, kind: 'harbor' },
  { id: 'wn-harbor-west', name: 'Sapphire Harbor West Pier', x: -422, z: 655, kind: 'harbor' },
  { id: 'wn-patrol-dock', name: 'KILLA Harbor Patrol Dock', x: -268, z: 595, kind: 'patrol_dock' },
  { id: 'wn-channel-north', name: 'North Bay Channel', x: -285, z: 860, kind: 'channel' },
  { id: 'wn-channel-west', name: 'West Smuggler Entrance', x: -585, z: 890, kind: 'channel' },
  { id: 'wn-graveyard-n', name: 'Barge Graveyard North', x: -360, z: 1050, kind: 'graveyard' },
  { id: 'wn-graveyard-w', name: 'Barge Graveyard West', x: -520, z: 1210, kind: 'graveyard' },
  { id: 'wn-graveyard-e', name: 'Barge Graveyard East', x: -195, z: 1220, kind: 'graveyard' },
  { id: 'wn-graveyard-s', name: 'Barge Graveyard South', x: -355, z: 1365, kind: 'graveyard' },
  { id: 'wn-smuggler-mid', name: 'Unlit Smuggler Channel', x: -545, z: 1585, kind: 'channel' },
  { id: 'wn-patrol-outer-e', name: 'Outer East Patrol Turn', x: -95, z: 1460, kind: 'channel' },
  { id: 'wn-island-dock', name: 'Drift Island Dock', x: -340, z: 1816, kind: 'island_dock' },
  { id: 'wn-island-dive-n', name: 'North Piling Buoy', x: -322, z: 1762, kind: 'dive_buoy' },
  { id: 'wn-island-dive-w', name: 'West Reef Buoy', x: -478, z: 1882, kind: 'dive_buoy' },
  { id: 'wn-island-dive-e', name: 'East Channel Buoy', x: -212, z: 1956, kind: 'dive_buoy' },
];

export const WATER_ROUTES: readonly WaterRouteDef[] = [
  {
    id: 'wr-smuggler-channel',
    name: 'Unlit Smuggler Channel (City → Graveyard → Drift Island)',
    kind: 'smuggler',
    fromNodeId: 'wn-harbor-west',
    toNodeId: 'wn-island-dock',
    waypoints: [
      { x: -422, z: 655 },
      { x: -585, z: 890 },
      { x: -520, z: 1210 },
      { x: -545, z: 1585 },
      { x: -435, z: 1740 },
      { x: -340, z: 1816 },
    ],
    width: 24,
    lit: false,
  },
  {
    id: 'wr-harbor-graveyard',
    name: 'Harbor Main Approach to Barge Graveyard',
    kind: 'shipping',
    fromNodeId: 'wn-harbor-east',
    toNodeId: 'wn-graveyard-n',
    waypoints: [
      { x: -372, z: 655 },
      { x: -368, z: 850 },
      { x: -360, z: 1050 },
    ],
    width: 30,
    lit: true,
  },
  {
    id: 'wr-patrol-inner',
    name: 'KILLA Harbor Patrol Loop (Inner Bay)',
    kind: 'patrol',
    fromNodeId: 'wn-patrol-dock',
    toNodeId: 'wn-patrol-dock',
    waypoints: [
      { x: -268, z: 595 },
      { x: -285, z: 860 },
      { x: -560, z: 860 },
      { x: -640, z: 675 },
      { x: -470, z: 625 },
      { x: -268, z: 595 },
    ],
    width: 22,
    lit: true,
    patrolSpeed: 9.8,
  },
  {
    id: 'wr-patrol-graveyard',
    name: 'KILLA Graveyard Perimeter Patrol',
    kind: 'patrol',
    fromNodeId: 'wn-graveyard-n',
    toNodeId: 'wn-graveyard-n',
    waypoints: [
      { x: -360, z: 1015 },
      { x: -175, z: 1180 },
      { x: -355, z: 1385 },
      { x: -545, z: 1205 },
      { x: -360, z: 1015 },
    ],
    width: 20,
    lit: true,
    patrolSpeed: 9.2,
  },
  {
    id: 'wr-patrol-outer-screen',
    name: 'KILLA Outer Fog-Line Patrol',
    kind: 'patrol',
    fromNodeId: 'wn-patrol-outer-e',
    toNodeId: 'wn-patrol-outer-e',
    waypoints: [
      { x: -95, z: 1460 },
      { x: -585, z: 1525 },
      { x: -620, z: 1690 },
      { x: -120, z: 1640 },
      { x: -95, z: 1460 },
    ],
    width: 20,
    lit: true,
    patrolSpeed: 10.6,
  },
  {
    id: 'wr-island-approach-e',
    name: 'Drift Island East Channel',
    kind: 'smuggler',
    fromNodeId: 'wn-graveyard-s',
    toNodeId: 'wn-island-dive-e',
    waypoints: [
      { x: -355, z: 1365 },
      { x: -215, z: 1595 },
      { x: -190, z: 1845 },
      { x: -212, z: 1956 },
    ],
    width: 18,
    lit: false,
  },
];

/**
 * Surface structures over Meridian Bay that MUST connect solidly to the seabed or foundation.
 */
export const BAY_SURFACE_FOUNDATIONS: readonly SurfaceFoundationDef[] = [
  {
    id: 'fd-harbor-pier-west',
    name: 'Sapphire Harbor West Pier Pilings',
    x: -422,
    z: 595,
    width: 12,
    depth: 115,
    topY: 1.4,
    foundationBottomY: -6.8,
    kind: 'pier_pilings',
  },
  {
    id: 'fd-harbor-pier-east',
    name: 'Sapphire Harbor East Pier Pilings',
    x: -372,
    z: 595,
    width: 12,
    depth: 115,
    topY: 1.4,
    foundationBottomY: -6.8,
    kind: 'pier_pilings',
  },
  {
    id: 'fd-patrol-station-dock',
    name: 'KILLA Patrol Station Boat Dock Pilings',
    x: -268,
    z: 562,
    width: 14,
    depth: 56,
    topY: 1.4,
    foundationBottomY: -6.8,
    kind: 'patrol_pilings',
  },
  {
    id: 'fd-barge-graveyard',
    name: 'Barge Graveyard Anchor Chains',
    x: -360,
    z: 1180,
    width: 240,
    depth: 220,
    topY: 2.2,
    foundationBottomY: -13.0,
    kind: 'barge_anchor',
  },
  {
    id: 'fd-drift-island-village',
    name: 'Drift Island Stilt Village',
    x: -340,
    z: 1900,
    width: 240,
    depth: 240,
    topY: 2.2,
    foundationBottomY: -6.5,
    kind: 'stilt_village',
  },
  {
    id: 'fd-drift-lighthouse',
    name: 'Drift Island Lighthouse Rock Outcrop',
    x: -432,
    z: 1958,
    width: 28,
    depth: 28,
    topY: 9.2,
    foundationBottomY: -9.5,
    kind: 'lighthouse_rock',
  },
];

/** Barge placements shared between geometry, collision, foundation checks, and hide spots. */
export const BARGE_GRAVEYARD_SPECS = [
  { id: 'barge-01', x: -360, z: 1140, length: 44, width: 13, yaw: 0.18, tilt: 0.05, crane: true },
  { id: 'barge-02', x: -418, z: 1196, length: 38, width: 11, yaw: -0.42, tilt: -0.07, crane: false },
  { id: 'barge-03', x: -302, z: 1192, length: 42, width: 12, yaw: 0.52, tilt: 0.04, crane: true },
  { id: 'barge-04', x: -368, z: 1248, length: 46, width: 14, yaw: -0.14, tilt: -0.04, crane: false },
  { id: 'barge-05', x: -454, z: 1126, length: 34, width: 10, yaw: 0.85, tilt: 0.08, crane: false },
  { id: 'barge-06', x: -268, z: 1120, length: 36, width: 11, yaw: -0.78, tilt: -0.06, crane: true },
  { id: 'barge-07', x: -328, z: 1296, length: 36, width: 10, yaw: 0.34, tilt: 0.05, crane: false },
] as const;

export const BAY_HIDE_SPOTS: readonly BayHideSpotDef[] = [
  // Harbor piers
  { id: 'hide-pier-w', kind: 'pier_shadow', x: -422, z: 598, radius: 14, maxY: WATER_SURFACE_Y + 0.6 },
  { id: 'hide-pier-e', kind: 'pier_shadow', x: -372, z: 598, radius: 14, maxY: WATER_SURFACE_Y + 0.6 },
  { id: 'hide-patrol-dock', kind: 'pier_shadow', x: -268, z: 562, radius: 11, maxY: WATER_SURFACE_Y + 0.6 },
  // Barge gaps directly beneath derelict hulls
  ...BARGE_GRAVEYARD_SPECS.map((b) => ({
    id: `hide-${b.id}`,
    kind: 'barge_gap' as const,
    x: b.x,
    z: b.z,
    radius: Math.max(b.width * 0.72, 9.5),
    maxY: WATER_SURFACE_Y + 0.25,
  })),
  // Buoys & kelp debris clusters near channels and dive sites
  { id: 'hide-buoy-1', kind: 'buoy_cluster', x: -505, z: 870, radius: 9.0, maxY: WATER_SURFACE_Y + 0.2 },
  { id: 'hide-buoy-2', kind: 'buoy_cluster', x: -492, z: 1480, radius: 9.5, maxY: WATER_SURFACE_Y + 0.2 },
  { id: 'hide-kelp-1', kind: 'debris_kelp', x: -322, z: 1762, radius: 11.0, maxY: -1.8 },
  { id: 'hide-kelp-2', kind: 'debris_kelp', x: -478, z: 1882, radius: 12.0, maxY: -1.8 },
  { id: 'hide-kelp-3', kind: 'debris_kelp', x: -212, z: 1956, radius: 11.0, maxY: -1.8 },
];

export const UNDERWATER_LAYER_VOLUME = {
  id: 'uw-meridian-bay',
  name: 'Meridian Bay Underwater Volume',
  minX: BALANCE.bay.bayBounds.minX,
  maxX: BALANCE.bay.bayBounds.maxX,
  minY: -18,
  maxY: WATER_SURFACE_Y,
  minZ: BALANCE.bay.bayBounds.minZ,
  maxZ: BALANCE.bay.bayBounds.maxZ,
} as const;

export function isPointInMeridianBayWater(x: number, z: number): boolean {
  const b = BALANCE.bay.bayBounds;
  if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
    return getTerrainHeight(x, z) < WATER_SURFACE_Y - 0.15;
  }
  // Also cover immediate coastal harbor water south of shoreZ
  if (x >= -960 && x <= -115 && z >= 460 && z < b.minZ) {
    return getTerrainHeight(x, z) < WATER_SURFACE_Y - 0.25;
  }
  return false;
}

export function getBayHideSpotAt(x: number, y: number, z: number): BayHideSpotDef | null {
  for (let i = 0; i < BAY_HIDE_SPOTS.length; i++) {
    const h = BAY_HIDE_SPOTS[i];
    if (y > h.maxY) continue;
    const dx = x - h.x;
    const dz = z - h.z;
    if (dx * dx + dz * dz <= h.radius * h.radius) {
      return h;
    }
  }
  return null;
}

export interface UnderwaterValidationReport {
  routeCount: number;
  foundationCount: number;
  diveSiteCount: number;
  overlapsWithUnderground: string[];
  ungroundedStructures: string[];
  brokenRoutes: string[];
  issues: string[];
  ok: boolean;
}

export function validateWaterAndUnderwaterLayer(): UnderwaterValidationReport {
  const nodeIds = new Set(WATER_ROUTE_NODES.map((n) => n.id));
  const overlapsWithUnderground: string[] = [];
  const ungroundedStructures: string[] = [];
  const brokenRoutes: string[] = [];
  const issues: string[] = [];

  // 1. Check underwater bay volume does NOT overlap any Underground volume (Storm Drains, Vault, Metro, etc.)
  const uw = UNDERWATER_LAYER_VOLUME;
  for (const ug of UNDERGROUND_VOLUMES) {
    const ox = Math.min(uw.maxX, ug.maxX) - Math.max(uw.minX, ug.minX);
    const oy = Math.min(uw.maxY, ug.maxY) - Math.max(uw.minY, ug.minY);
    const oz = Math.min(uw.maxZ, ug.maxZ) - Math.max(uw.minZ, ug.minZ);
    if (ox > 0.5 && oy > 0.5 && oz > 0.5) {
      const msg = `${uw.id} overlaps ${ug.id} (${ox.toFixed(1)}×${oy.toFixed(1)}×${oz.toFixed(1)}m)`;
      overlapsWithUnderground.push(msg);
      issues.push(`Underwater overlap: ${msg}`);
    }
  }

  // 2. Check all water routes reference valid nodes and stay inside bay bounds (or harbor piers)
  for (const r of WATER_ROUTES) {
    if (!nodeIds.has(r.fromNodeId) || !nodeIds.has(r.toNodeId)) {
      brokenRoutes.push(`${r.id}: unknown endpoint`);
      issues.push(`Water route ${r.id} references unknown node`);
    }
    if (r.waypoints.length < 2) {
      brokenRoutes.push(`${r.id}: <2 waypoints`);
      issues.push(`Water route ${r.id} has fewer than 2 waypoints`);
    }
    for (const wp of r.waypoints) {
      if (
        wp.x < uw.minX ||
        wp.x > uw.maxX ||
        wp.z < uw.minZ ||
        wp.z > uw.maxZ
      ) {
        brokenRoutes.push(`${r.id}: out of bay bounds (${wp.x},${wp.z})`);
        issues.push(`Water route ${r.id} waypoint (${wp.x},${wp.z}) outside bay bounds`);
        break;
      }
    }
  }

  // 3. Check every surface structure connects down to seabed or lower than local seabed elevation
  for (const f of BAY_SURFACE_FOUNDATIONS) {
    const seabedY = getTerrainHeight(f.x, f.z);
    if (f.foundationBottomY > seabedY + 0.1) {
      const msg = `${f.id}: bottom ${f.foundationBottomY.toFixed(1)}m above seabed ${seabedY.toFixed(1)}m`;
      ungroundedStructures.push(msg);
      issues.push(`Ungrounded bay structure: ${msg}`);
    }
  }

  // 4. Verify all 3 dive sites are submerged below water surface
  const diveSites = BALANCE.bay.driftIsland.diveSites;
  for (const ds of diveSites) {
    if (ds.y >= WATER_SURFACE_Y - 1.5) {
      issues.push(`Dive site ${ds.id} is not submerged (y=${ds.y})`);
    }
  }

  return {
    routeCount: WATER_ROUTES.length,
    foundationCount: BAY_SURFACE_FOUNDATIONS.length,
    diveSiteCount: diveSites.length,
    overlapsWithUnderground,
    ungroundedStructures,
    brokenRoutes,
    issues,
    ok:
      overlapsWithUnderground.length === 0 &&
      ungroundedStructures.length === 0 &&
      brokenRoutes.length === 0 &&
      issues.length === 0,
  };
}
