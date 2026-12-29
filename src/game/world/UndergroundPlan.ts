/**
 * Single Source of Truth for Meridian City's UNDERGROUND LAYER.
 * Tracks every subsurface structure (Storm Drains, THE NEST, underground metro tunnels,
 * cut-and-cover underpass, elevated tunnel clearance, THE VAULT 400x400 reserved volume,
 * the Arena Quarter Service Tunnel, and the Ascent Shaft).
 *
 * VALIDATION RULES:
 * 1. Distinct underground volumes must not overlap in 3D space (unless explicitly linked
 *    in `connectedToIds` as a shaft/door transition).
 * 2. Every underground volume must declare a valid surface entrance or connected hub.
 */

export type UndergroundKind =
  | 'vault'
  | 'tunnel'
  | 'hideout'
  | 'drain'
  | 'metro'
  | 'shaft';

export interface UndergroundVolumeDef {
  readonly id: string;
  readonly name: string;
  readonly kind: UndergroundKind;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
  /** Surface entrance or primary access label */
  readonly surfaceEntrance: string;
  readonly entrancePos: { readonly x: number; readonly y: number; readonly z: number };
  /** Valid intentional junctions with other underground volumes (no overlap error) */
  readonly connectedToIds: readonly string[];
  /** Optional map line polyline for linear tunnels/metro corridors */
  readonly mapPolyline?: readonly { readonly x: number; readonly z: number }[];
  readonly colorHex: number;
  readonly mapColorCss: string;
  readonly notes: string;
}

export const UNDERGROUND_VOLUMES: readonly UndergroundVolumeDef[] = [
  {
    id: 'ug-storm-drains',
    name: 'The Storm Drains',
    kind: 'drain',
    minX: -332,
    maxX: -304,
    minY: -2,
    maxY: 8.5,
    minZ: 336,
    maxZ: 424,
    surfaceEntrance: 'Bay Culvert Outfall (Sapphire Bayfront)',
    entrancePos: { x: -318, y: 0.2, z: 422 },
    connectedToIds: [],
    mapPolyline: [
      { x: -318, z: 422 },
      { x: -318, z: 338 },
    ],
    colorHex: 0xeab308,
    mapColorCss: '#eab308',
    notes: 'Concrete stormwater culvert draining south into Sapphire Bay (Mission 4 Part B).',
  },
  {
    id: 'ug-the-nest',
    name: 'THE NEST & Subway Tunnels',
    kind: 'hideout',
    minX: -148,
    maxX: -68,
    minY: -14,
    maxY: -1,
    minZ: 24,
    maxZ: 88,
    surfaceEntrance: 'Abandoned Subway Stairs (Lowell / Founders Edge)',
    entrancePos: { x: -98, y: 0.2, z: 56 },
    connectedToIds: [],
    colorHex: 0xf59e0b,
    mapColorCss: '#f59e0b',
    notes: 'Isolated hub interior scene (Platform, Hale Lab, Training Ground, Ticket Hall, Crew Quarters, Memory Wall).',
  },
  {
    id: 'ug-metro-ns',
    name: 'Central Underground Metro (N-S)',
    kind: 'metro',
    minX: 81,
    maxX: 102,
    minY: -10,
    maxY: -2,
    minZ: -230,
    maxZ: 345,
    surfaceEntrance: 'Eastgate Maglev / Central Metro Station',
    entrancePos: { x: 96, y: 0, z: -50 },
    connectedToIds: ['ug-metro-se'],
    mapPolyline: [
      { x: 91.5, z: -225 },
      { x: 91.5, z: -68 },
      { x: 91.5, z: 175 },
      { x: 91.5, z: 336 },
    ],
    colorHex: 0x38bdf8,
    mapColorCss: '#38bdf8',
    notes: 'Active underground rail tunnel running east of KILLA Tower and Founders Square.',
  },
  {
    id: 'ug-metro-se',
    name: 'Central Underground Metro (E Return)',
    kind: 'metro',
    minX: 240,
    maxX: 268,
    minY: -10,
    maxY: -2,
    minZ: -155,
    maxZ: 90,
    surfaceEntrance: 'South Airport Metro Portal',
    entrancePos: { x: 120, y: -2.2, z: 388 },
    connectedToIds: ['ug-metro-ns'],
    mapPolyline: [
      { x: 260, z: 80 },
      { x: 252, z: -145 },
    ],
    colorHex: 0x0ea5e9,
    mapColorCss: '#0ea5e9',
    notes: 'Return metro loop east of Halcyon Financial.',
  },
  {
    id: 'ug-foothills-underpass',
    name: 'North Alpine Cut-and-Cover Underpass',
    kind: 'tunnel',
    minX: -60,
    maxX: 60,
    minY: -8,
    maxY: -1,
    minZ: -374,
    maxZ: -350,
    surfaceEntrance: 'West Foothills Portal (z = -362)',
    entrancePos: { x: -54, y: -4.5, z: -362 },
    connectedToIds: [],
    mapPolyline: [
      { x: -54, z: -362 },
      { x: 54, z: -362 },
    ],
    colorHex: 0x10b981,
    mapColorCss: '#10b981',
    notes: 'Road tunnel passing beneath North Alpine Parkway, well above THE VAULT ceiling (y=-38).',
  },
  {
    id: 'ug-skyway-west-tunnel',
    name: 'Skyway West Tower Tunnel',
    kind: 'tunnel',
    minX: -265,
    maxX: -150,
    minY: 24,
    maxY: 34,
    minZ: 374,
    maxZ: 432,
    surfaceEntrance: 'Skyway Tunnel East Portal',
    entrancePos: { x: -156, y: 29, z: 382 },
    connectedToIds: [],
    mapPolyline: [
      { x: -156, z: 382 },
      { x: -258, z: 424 },
    ],
    colorHex: 0xfacc15,
    mapColorCss: '#facc15',
    notes: 'Elevated enclosed Skyway tube heading onto the Skyway Bridge.',
  },
  {
    id: 'ug-the-vault',
    name: 'THE VAULT (Sublevels -10 to -30)',
    kind: 'vault',
    /** Exact 400 x 400 reserved underground footprint clear of Nest, Metro, Drains, and Skyway foundations */
    minX: -340,
    maxX: 60,
    minY: -210,
    maxY: -38,
    minZ: -385,
    maxZ: 15,
    surfaceEntrance: 'KILLA Tower Service Annex (Freight Elevator Hall)',
    entrancePos: { x: -26, y: 0.28, z: -165 },
    connectedToIds: ['ug-arena-service-tunnel', 'ug-ascent-shaft'],
    colorHex: 0xef4444,
    mapColorCss: '#ef4444',
    notes: 'Sealed 20-level subterranean research vault beneath KILLA Tower & KILLA Campus. Lazy-loaded isolated scene.',
  },
  {
    id: 'ug-arena-service-tunnel',
    name: 'Arena Quarter Service Tunnel',
    kind: 'tunnel',
    minX: -72,
    maxX: -52,
    minY: -30,
    maxY: -20,
    minZ: -310,
    maxZ: -166,
    surfaceEntrance: 'Meridian Arena Stage Service Shaft (Sealed)',
    entrancePos: { x: -62, y: 0.28, z: -310 },
    connectedToIds: ['ug-the-vault'],
    mapPolyline: [
      { x: -62, z: -310 },
      { x: -62, z: -166 },
    ],
    colorHex: 0xa855f7,
    mapColorCss: '#a855f7',
    notes: 'Sealed maintenance tunnel linking Meridian Arena stage shaft to THE VAULT Sublevel -16.',
  },
  {
    id: 'ug-ascent-shaft',
    name: 'THE ASCENT SHAFT (Sublevel -30 → Roof)',
    kind: 'shaft',
    minX: -76,
    maxX: -60,
    minY: -200,
    maxY: 36,
    minZ: -174,
    maxZ: -158,
    surfaceEntrance: 'CAMPUS ANNEX ROOF (Elevator Housing)',
    entrancePos: { x: -68, y: 32.0, z: -166 },
    connectedToIds: ['ug-the-vault'],
    colorHex: 0x22d3ee,
    mapColorCss: '#22d3ee',
    notes: 'Vertical elevator shaft rising from Hollow\'s Chamber (Sublevel -30) directly into the Campus Annex Roof elevator housing.',
  },
];

export interface UndergroundOverlap {
  readonly a: string;
  readonly b: string;
  readonly overlapX: number;
  readonly overlapY: number;
  readonly overlapZ: number;
}

export interface UndergroundValidationReport {
  volumeCount: number;
  overlaps: UndergroundOverlap[];
  missingConnections: string[];
  issues: string[];
  ok: boolean;
}

function areConnected(a: UndergroundVolumeDef, b: UndergroundVolumeDef): boolean {
  return a.connectedToIds.includes(b.id) || b.connectedToIds.includes(a.id);
}

/**
 * Validates the underground layer:
 * 1. No unintentional 3D volume overlap between distinct underground spaces.
 * 2. Every space has a declared surface entrance (non-empty name + finite coords)
 *    and valid `connectedToIds` references.
 */
export function validateUndergroundLayer(): UndergroundValidationReport {
  const byId = new Map<string, UndergroundVolumeDef>();
  for (const v of UNDERGROUND_VOLUMES) byId.set(v.id, v);

  const overlaps: UndergroundOverlap[] = [];
  const missingConnections: string[] = [];
  const issues: string[] = [];

  for (const v of UNDERGROUND_VOLUMES) {
    if (!v.surfaceEntrance || v.surfaceEntrance.trim().length === 0) {
      missingConnections.push(`${v.id}: missing surface entrance`);
      issues.push(`Underground volume ${v.id} has no declared surface entrance`);
    }
    if (
      !Number.isFinite(v.entrancePos.x) ||
      !Number.isFinite(v.entrancePos.y) ||
      !Number.isFinite(v.entrancePos.z)
    ) {
      missingConnections.push(`${v.id}: invalid entrance position`);
      issues.push(`Underground volume ${v.id} has invalid entrance coordinates`);
    }
    for (const cid of v.connectedToIds) {
      if (!byId.has(cid)) {
        missingConnections.push(`${v.id} -> ${cid} (unknown)`);
        issues.push(`Underground volume ${v.id} references unknown link ${cid}`);
      }
    }
  }

  for (let i = 0; i < UNDERGROUND_VOLUMES.length; i++) {
    const a = UNDERGROUND_VOLUMES[i];
    for (let j = i + 1; j < UNDERGROUND_VOLUMES.length; j++) {
      const b = UNDERGROUND_VOLUMES[j];
      if (areConnected(a, b)) continue;
      const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
      const oy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
      const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
      if (ox > 0.5 && oy > 0.5 && oz > 0.5) {
        overlaps.push({ a: a.id, b: b.id, overlapX: ox, overlapY: oy, overlapZ: oz });
        issues.push(
          `Underground overlap: ${a.id} & ${b.id} (${ox.toFixed(1)}×${oy.toFixed(1)}×${oz.toFixed(1)}m)`,
        );
      }
    }
  }

  return {
    volumeCount: UNDERGROUND_VOLUMES.length,
    overlaps,
    missingConnections,
    issues,
    ok: overlaps.length === 0 && missingConnections.length === 0,
  };
}

export function getUndergroundVolume(id: string): UndergroundVolumeDef | undefined {
  return UNDERGROUND_VOLUMES.find((v) => v.id === id);
}
