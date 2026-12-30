/**
 * Single Source of Truth for Meridian City's World Master Plan.
 * Defines the expanded playable world (7680 x 7680m, ~2.94x prior area),
 * all active and reserved districts (polygons, zones, height/density/palette/mood),
 * district transition blending (150-250u wide), and distant landmarks.
 *
 * EXPANSION RULE: Every new location must be assigned to a district (or reserved plot)
 * here and in WORLD_PLAN.md BEFORE it is built.
 */

export type WorldZoneType =
  | 'downtown'
  | 'financial'
  | 'residential'
  | 'old_town'
  | 'industrial'
  | 'waterfront'
  | 'park'
  | 'medical'
  | 'nightlife'
  | 'rural';

export interface PolyPoint {
  readonly x: number;
  readonly z: number;
}

export interface WorldLandmarkDef {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly baseY: number;
  readonly height: number;
  readonly radius: number;
  readonly shape: 'spire' | 'tower' | 'dome' | 'clocktower' | 'crane' | 'bridge_pylon' | 'dam' | 'beacon' | 'ship';
  readonly colorHex: number;
  readonly accentHex: number;
  readonly isPlaceholder?: boolean;
}

export interface WorldDistrictDef {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly status: 'active' | 'reserved';
  readonly zone: WorldZoneType;
  readonly polygon: readonly PolyPoint[];
  readonly center: PolyPoint;
  readonly heightRange: readonly [number, number];
  /** 0..1 building plot fill density */
  readonly density: number;
  /** Transition blend band width in world units (150-250m) */
  readonly transitionWidth: number;
  readonly palette: {
    readonly wallHex: number;
    readonly roofHex: number;
    readonly accentHex: number;
    readonly mapHex: string;
  };
  readonly mood: string;
  readonly bossColorHex?: string;
  readonly landmark: WorldLandmarkDef;
}

/**
 * Playable world bounds: 7680m x 7680m = 58.98 km^2
 * Prior world bounds:    4480m x 4480m = 20.07 km^2 (~2.94x larger in area)
 */
export const WORLD_MASTER_BOUNDS = {
  minX: -3840,
  maxX: 3840,
  minZ: -3840,
  maxZ: 3840,
} as const;

export const WORLD_MASTER_PREV_AREA_KM2 = 20.07;
export const WORLD_MASTER_NEW_AREA_KM2 =
  ((WORLD_MASTER_BOUNDS.maxX - WORLD_MASTER_BOUNDS.minX) *
    (WORLD_MASTER_BOUNDS.maxZ - WORLD_MASTER_BOUNDS.minZ)) /
  1_000_000;

export const WORLD_DISTRICTS: readonly WorldDistrictDef[] = [
  // ======================== ACTIVE CORE DISTRICTS ========================
  {
    id: 'founders_square',
    name: 'Founders Square',
    code: 'FND-01',
    status: 'active',
    zone: 'park',
    polygon: [
      { x: -115, z: -115 },
      { x: 115, z: -115 },
      { x: 115, z: 115 },
      { x: -115, z: 115 },
    ],
    center: { x: 0, z: 0 },
    heightRange: [12, 48],
    density: 0.35,
    transitionWidth: 160,
    palette: {
      wallHex: 0x334155,
      roofHex: 0x1e293b,
      accentHex: 0xff2446,
      mapHex: '#1f3a5f',
    },
    mood: 'Memorial plaza beneath the shadow of KILLA Tower',
    landmark: {
      id: 'lm-killa-tower',
      name: 'KILLA Tower (120F)',
      x: -42,
      z: -44,
      baseY: 0,
      height: 360,
      radius: 26,
      shape: 'spire',
      colorHex: 0x182235,
      accentHex: 0xff2446,
    },
  },
  {
    id: 'killa_campus',
    name: 'KILLA Campus',
    code: 'KLA-02',
    status: 'active',
    zone: 'downtown',
    polygon: [
      { x: -160, z: -260 },
      { x: 140, z: -260 },
      { x: 140, z: -115 },
      { x: -160, z: -115 },
    ],
    center: { x: -10, z: -185 },
    heightRange: [45, 165],
    density: 0.85,
    transitionWidth: 190,
    palette: {
      wallHex: 0x26344a,
      roofHex: 0x162032,
      accentHex: 0xff3355,
      mapHex: '#252b47',
    },
    mood: 'Sterile corporate biotech plazas and glass sky-bridges',
    landmark: {
      id: 'lm-killa-campus-hotel',
      name: 'Grand Meridian Spire',
      x: 44,
      z: -190,
      baseY: 0,
      height: 118,
      radius: 14,
      shape: 'tower',
      colorHex: 0x1c2c44,
      accentHex: 0x38bdf8,
    },
  },
  {
    id: 'arena_quarter',
    name: 'Arena Quarter',
    code: 'ARN-03',
    status: 'active',
    zone: 'nightlife',
    polygon: [
      { x: -290, z: -480 },
      { x: 60, z: -480 },
      { x: 60, z: -260 },
      { x: -290, z: -260 },
    ],
    center: { x: -62, z: -310 },
    heightRange: [18, 62],
    density: 0.72,
    transitionWidth: 180,
    palette: {
      wallHex: 0x2d2444,
      roofHex: 0x1a152a,
      accentHex: 0xa855f7,
      mapHex: '#3c255c',
    },
    mood: 'Neon soundstages, concert halls, and violet floodlights',
    bossColorHex: '#a855f7',
    landmark: {
      id: 'lm-meridian-arena',
      name: 'Meridian Arena',
      x: -62,
      z: -310,
      baseY: 0,
      height: 58,
      radius: 42,
      shape: 'dome',
      colorHex: 0x2b1d45,
      accentHex: 0xa855f7,
    },
  },
  {
    id: 'halcyon_financial',
    name: 'Halcyon Financial',
    code: 'HAL-04',
    status: 'active',
    zone: 'financial',
    polygon: [
      { x: 140, z: -200 },
      { x: 420, z: -200 },
      { x: 420, z: 120 },
      { x: 140, z: 120 },
    ],
    center: { x: 258, z: -48 },
    heightRange: [55, 195],
    density: 0.88,
    transitionWidth: 200,
    palette: {
      wallHex: 0x243b53,
      roofHex: 0x152536,
      accentHex: 0x38bdf8,
      mapHex: '#1d3c57',
    },
    mood: 'Glinting glass curtain walls and sky-lane banking towers',
    landmark: {
      id: 'lm-halcyon-tower',
      name: 'Halcyon Tower',
      x: 258,
      z: -48,
      baseY: 0,
      height: 192,
      radius: 19,
      shape: 'spire',
      colorHex: 0x244666,
      accentHex: 0x00f0ff,
    },
  },
  {
    id: 'biomed_heights',
    name: 'Bio-Med Heights',
    code: 'MED-05',
    status: 'active',
    zone: 'medical',
    polygon: [
      { x: 60, z: -460 },
      { x: 360, z: -460 },
      { x: 360, z: -200 },
      { x: 60, z: -200 },
    ],
    center: { x: 175, z: -280 },
    heightRange: [24, 72],
    density: 0.65,
    transitionWidth: 180,
    palette: {
      wallHex: 0x4b5c6b,
      roofHex: 0x2c3b47,
      accentHex: 0x2dd4bf,
      mapHex: '#244e5c',
    },
    mood: 'Bright clinical towers, trauma helipads, and sky-gardens',
    landmark: {
      id: 'lm-biomed-hq',
      name: 'Bio-Med Central Hospital',
      x: 158,
      z: -148,
      baseY: 0,
      height: 68,
      radius: 20,
      shape: 'tower',
      colorHex: 0xdbeafe,
      accentHex: 0xff2446,
    },
  },
  {
    id: 'lowell_district',
    name: 'Lowell District',
    code: 'LOW-06',
    status: 'active',
    zone: 'old_town',
    polygon: [
      { x: -460, z: 40 },
      { x: -115, z: 40 },
      { x: -115, z: 360 },
      { x: -460, z: 360 },
    ],
    center: { x: -328, z: 282 },
    heightRange: [10, 34],
    density: 0.78,
    transitionWidth: 175,
    palette: {
      wallHex: 0x5c4738,
      roofHex: 0x3b2c22,
      accentHex: 0x8b5cf6,
      mapHex: '#433059',
    },
    mood: 'Brick walk-ups, market lanterns, and weathered masonry',
    bossColorHex: '#8b5cf6',
    landmark: {
      id: 'lm-lowell-clocktower',
      name: 'Lowell Clocktower',
      x: -328,
      z: 282,
      baseY: 0,
      height: 64,
      radius: 9,
      shape: 'clocktower',
      colorHex: 0x735b49,
      accentHex: 0xf59e0b,
    },
  },
  {
    id: 'harbor_rail_yards',
    name: 'Harbor Rail Yards',
    code: 'HRY-07',
    status: 'active',
    zone: 'industrial',
    polygon: [
      { x: 420, z: -420 },
      { x: 900, z: -420 },
      { x: 900, z: 260 },
      { x: 420, z: 260 },
    ],
    center: { x: 560, z: -42 },
    heightRange: [12, 42],
    density: 0.62,
    transitionWidth: 210,
    palette: {
      wallHex: 0x434a54,
      roofHex: 0x2a2f36,
      accentHex: 0x14b8a6,
      mapHex: '#1f4d4b',
    },
    mood: 'Steel freight gantries, humming reactors, and maglev sheds',
    bossColorHex: '#14b8a6',
    landmark: {
      id: 'lm-rail-cranes',
      name: 'Gantry Yard Cranes',
      x: 560,
      z: 135,
      baseY: 0,
      height: 76,
      radius: 18,
      shape: 'crane',
      colorHex: 0x64748b,
      accentHex: 0x14b8a6,
    },
  },
  {
    id: 'meridian_skyway_corridor',
    name: 'Meridian Skyway',
    code: 'SKY-08',
    status: 'active',
    zone: 'industrial',
    polygon: [
      { x: -115, z: 245 },
      { x: 350, z: 245 },
      { x: 350, z: 420 },
      { x: -115, z: 420 },
    ],
    center: { x: 38, z: 328 },
    heightRange: [16, 44],
    density: 0.52,
    transitionWidth: 165,
    palette: {
      wallHex: 0x3b4454,
      roofHex: 0x1e293b,
      accentHex: 0xfacc15,
      mapHex: '#4f461d',
    },
    mood: 'Elevated 12-lane expressway under amber-gold gantries',
    bossColorHex: '#facc15',
    landmark: {
      id: 'lm-skyway-pylons',
      name: 'Skyway Bridge Pylons',
      x: -495,
      z: 588,
      baseY: 0,
      height: 112,
      radius: 14,
      shape: 'bridge_pylon',
      colorHex: 0xcbd5e1,
      accentHex: 0x00f0ff,
    },
  },
  {
    id: 'sapphire_bayfront',
    name: 'Sapphire Bayfront',
    code: 'BAY-09',
    status: 'active',
    zone: 'waterfront',
    polygon: [
      { x: -960, z: 360 },
      { x: -115, z: 360 },
      { x: -115, z: 980 },
      { x: -960, z: 980 },
    ],
    center: { x: -495, z: 588 },
    heightRange: [8, 32],
    density: 0.4,
    transitionWidth: 200,
    palette: {
      wallHex: 0x4e667c,
      roofHex: 0x2c4257,
      accentHex: 0x00f0ff,
      mapHex: '#184b68',
    },
    mood: 'Open bayfront piers, sea breeze, and coastal beacon lights',
    landmark: {
      id: 'lm-beacon-lighthouse',
      name: 'Beacon Point Lighthouse',
      x: -735,
      z: 545,
      baseY: 14,
      height: 46,
      radius: 8,
      shape: 'beacon',
      colorHex: 0xe2e8f0,
      accentHex: 0x00f0ff,
    },
  },
  {
    id: 'storm_drains',
    name: 'The Storm Drains',
    code: 'DRN-10',
    status: 'active',
    zone: 'waterfront',
    polygon: [
      { x: -375, z: 380 },
      { x: -255, z: 380 },
      { x: -255, z: 480 },
      { x: -375, z: 480 },
    ],
    center: { x: -318, z: 422 },
    heightRange: [4, 14],
    density: 0.25,
    transitionWidth: 150,
    palette: {
      wallHex: 0x3f433d,
      roofHex: 0x242823,
      accentHex: 0xeab308,
      mapHex: '#2f3d38',
    },
    mood: 'Murky concrete culverts draining straight into Sapphire Bay',
    landmark: {
      id: 'lm-storm-outfall',
      name: 'Bay Culvert Outfall',
      x: -318,
      z: 422,
      baseY: 0,
      height: 16,
      radius: 12,
      shape: 'tower',
      colorHex: 0x52525b,
      accentHex: 0xeab308,
    },
  },
  {
    id: 'commercial_galleria',
    name: 'West Galleria',
    code: 'COM-11',
    status: 'active',
    zone: 'nightlife',
    polygon: [
      { x: -1760, z: -560 },
      { x: -860, z: -560 },
      { x: -860, z: 540 },
      { x: -1760, z: 540 },
    ],
    center: { x: -1240, z: 0 },
    heightRange: [14, 52],
    density: 0.74,
    transitionWidth: 220,
    palette: {
      wallHex: 0x3f2e59,
      roofHex: 0x231934,
      accentHex: 0xff2ec4,
      mapHex: '#3f2c66',
    },
    mood: 'Magenta holo-malls, multiplexes, and night street markets',
    landmark: {
      id: 'lm-galleria-dome',
      name: 'West Galleria Atrium',
      x: -1045,
      z: -75,
      baseY: 0,
      height: 54,
      radius: 34,
      shape: 'dome',
      colorHex: 0x4c1d95,
      accentHex: 0xff2ec4,
    },
  },
  {
    id: 'oakwood_suburbs',
    name: 'Oakwood Suburbs',
    code: 'SUB-12',
    status: 'active',
    zone: 'residential',
    polygon: [
      { x: 900, z: -720 },
      { x: 2120, z: -720 },
      { x: 2120, z: 720 },
      { x: 900, z: 720 },
    ],
    center: { x: 1360, z: 0 },
    heightRange: [6, 16],
    density: 0.56,
    transitionWidth: 240,
    palette: {
      wallHex: 0x7c8a96,
      roofHex: 0x334155,
      accentHex: 0x00f0ff,
      mapHex: '#234c5c',
    },
    mood: 'Quiet tree-lined crescents, modular homes, and parks',
    landmark: {
      id: 'lm-oakwood-spire',
      name: 'Oakwood Academy Spire',
      x: 1310,
      z: -125,
      baseY: 0,
      height: 44,
      radius: 12,
      shape: 'clocktower',
      colorHex: 0x94a3b8,
      accentHex: 0x00f0ff,
    },
  },
  {
    id: 'oakridge_belt',
    name: 'Oakridge Eco-Belt',
    code: 'RUR-13',
    status: 'active',
    zone: 'rural',
    polygon: [
      { x: -860, z: -480 },
      { x: -290, z: -480 },
      { x: -290, z: 40 },
      { x: -860, z: 40 },
    ],
    center: { x: -545, z: -120 },
    heightRange: [5, 18],
    density: 0.28,
    transitionWidth: 210,
    palette: {
      wallHex: 0x6b705c,
      roofHex: 0x3f4e3d,
      accentHex: 0x4ade80,
      mapHex: '#2d5748',
    },
    mood: 'Green pastures, bio-lime silos, and timber creek bridges',
    landmark: {
      id: 'lm-redwood-silo',
      name: 'Redwood Valley Silos',
      x: -690,
      z: -245,
      baseY: 2,
      height: 42,
      radius: 11,
      shape: 'tower',
      colorHex: 0x9ca3af,
      accentHex: 0x4ade80,
    },
  },
  {
    id: 'solar_skyport',
    name: 'Solar Basin & Skyport',
    code: 'DES-14',
    status: 'active',
    zone: 'industrial',
    polygon: [
      { x: 100, z: 260 },
      { x: 960, z: 260 },
      { x: 960, z: 980 },
      { x: 100, z: 980 },
    ],
    center: { x: 520, z: 540 },
    heightRange: [8, 28],
    density: 0.32,
    transitionWidth: 220,
    palette: {
      wallHex: 0x9a7b5c,
      roofHex: 0x5c4632,
      accentHex: 0xff7b00,
      mapHex: '#694a33',
    },
    mood: 'Sun-baked runway aprons, ATC tower, and solar radar dishes',
    landmark: {
      id: 'lm-skyport-atc',
      name: 'Skyport ATC Tower',
      x: 125,
      z: 650,
      baseY: 0,
      height: 62,
      radius: 10,
      shape: 'beacon',
      colorHex: 0xe2e8f0,
      accentHex: 0xff7b00,
    },
  },
  {
    id: 'alpine_peaks',
    name: 'Alpine Relay Peaks',
    code: 'MTN-15',
    status: 'active',
    zone: 'park',
    polygon: [
      { x: -640, z: -1020 },
      { x: 640, z: -1020 },
      { x: 640, z: -460 },
      { x: -640, z: -460 },
    ],
    center: { x: 0, z: -680 },
    heightRange: [6, 18],
    density: 0.16,
    transitionWidth: 240,
    palette: {
      wallHex: 0x4f5d75,
      roofHex: 0x2d3748,
      accentHex: 0x9d4edd,
      mapHex: '#364663',
    },
    mood: 'Crisp mountain passes, pines, waterfalls, and relay spires',
    landmark: {
      id: 'lm-eagle-crest',
      name: 'Eagle Crest Relay',
      x: -245,
      z: -745,
      baseY: 42,
      height: 44,
      radius: 9,
      shape: 'beacon',
      colorHex: 0x64748b,
      accentHex: 0x9d4edd,
    },
  },

  // ======================== RESERVED EXPANSION DISTRICTS ========================
  {
    id: 'res_apex_heights',
    name: 'Apex Heights',
    code: 'RSV-A',
    status: 'reserved',
    zone: 'financial',
    polygon: [
      { x: -2400, z: -1950 },
      { x: -960, z: -1950 },
      { x: -960, z: -720 },
      { x: -2400, z: -720 },
    ],
    center: { x: -1680, z: -1330 },
    heightRange: [70, 210],
    density: 0.65,
    transitionWidth: 240,
    palette: {
      wallHex: 0x2d3a4b,
      roofHex: 0x16202e,
      accentHex: 0x60a5fa,
      mapHex: '#1f2937',
    },
    mood: 'Reserved high-rise penthouse skyline ridge (future expansion)',
    landmark: {
      id: 'lm-res-apex',
      name: 'Apex Pinnacle (Reserved)',
      x: -1680,
      z: -1330,
      baseY: 10,
      height: 185,
      radius: 22,
      shape: 'spire',
      colorHex: 0x334155,
      accentHex: 0x60a5fa,
      isPlaceholder: true,
    },
  },
  {
    id: 'res_observatory_hill',
    name: 'Observatory Hill',
    code: 'RSV-B',
    status: 'reserved',
    zone: 'park',
    polygon: [
      { x: -820, z: -2650 },
      { x: 640, z: -2650 },
      { x: 640, z: -1200 },
      { x: -820, z: -1200 },
    ],
    center: { x: -120, z: -1920 },
    heightRange: [6, 20],
    density: 0.1,
    transitionWidth: 250,
    palette: {
      wallHex: 0x3f5449,
      roofHex: 0x25332c,
      accentHex: 0xa3e635,
      mapHex: '#25352d',
    },
    mood: 'Reserved windy hilltop park overlooking the skyline',
    landmark: {
      id: 'lm-res-observatory',
      name: 'Observatory Dome (Reserved)',
      x: -120,
      z: -1920,
      baseY: 64,
      height: 36,
      radius: 24,
      shape: 'dome',
      colorHex: 0x64748b,
      accentHex: 0xa3e635,
      isPlaceholder: true,
    },
  },
  {
    id: 'res_highfall_dam',
    name: 'Highfall Reservoir & Dam',
    code: 'RSV-C',
    status: 'reserved',
    zone: 'industrial',
    polygon: [
      { x: 960, z: -2650 },
      { x: 2650, z: -2650 },
      { x: 2650, z: -980 },
      { x: 960, z: -980 },
    ],
    center: { x: 1800, z: -1800 },
    heightRange: [8, 30],
    density: 0.12,
    transitionWidth: 250,
    palette: {
      wallHex: 0x4b5563,
      roofHex: 0x374151,
      accentHex: 0x38bdf8,
      mapHex: '#263646',
    },
    mood: 'Reserved high-ground reservoir and concrete spillway dam',
    landmark: {
      id: 'lm-res-dam',
      name: 'Highfall Dam (Reserved)',
      x: 1800,
      z: -1800,
      baseY: 42,
      height: 78,
      radius: 65,
      shape: 'dam',
      colorHex: 0x64748b,
      accentHex: 0x38bdf8,
      isPlaceholder: true,
    },
  },
  {
    id: 'res_the_foundry',
    name: 'The Foundry',
    code: 'RSV-D',
    status: 'reserved',
    zone: 'industrial',
    polygon: [
      { x: 2350, z: -640 },
      { x: 3560, z: -640 },
      { x: 3560, z: 760 },
      { x: 2350, z: 760 },
    ],
    center: { x: 2950, z: 60 },
    heightRange: [16, 48],
    density: 0.5,
    transitionWidth: 220,
    palette: {
      wallHex: 0x3f3632,
      roofHex: 0x241e1b,
      accentHex: 0xf97316,
      mapHex: '#332824',
    },
    mood: 'Reserved heavy smokestacks and drone assembly plants',
    landmark: {
      id: 'lm-res-foundry',
      name: 'Foundry Smokestacks (Reserved)',
      x: 2950,
      z: 60,
      baseY: 0,
      height: 98,
      radius: 16,
      shape: 'crane',
      colorHex: 0x475569,
      accentHex: 0xf97316,
      isPlaceholder: true,
    },
  },
  {
    id: 'res_the_static',
    name: 'The Static',
    code: 'RSV-E',
    status: 'reserved',
    zone: 'nightlife',
    polygon: [
      { x: -3480, z: -560 },
      { x: -2060, z: -560 },
      { x: -2060, z: 620 },
      { x: -3480, z: 620 },
    ],
    center: { x: -2760, z: 30 },
    heightRange: [18, 58],
    density: 0.65,
    transitionWidth: 220,
    palette: {
      wallHex: 0x2f2142,
      roofHex: 0x191224,
      accentHex: 0xf43f5e,
      mapHex: '#2f1f38',
    },
    mood: 'Reserved neon nightlife strip of clubs and noodle bars',
    landmark: {
      id: 'lm-res-static',
      name: 'Static Neon Arch (Reserved)',
      x: -2760,
      z: 30,
      baseY: 0,
      height: 82,
      radius: 20,
      shape: 'tower',
      colorHex: 0x3b0764,
      accentHex: 0xf43f5e,
      isPlaceholder: true,
    },
  },
  {
    id: 'res_the_cinders',
    name: 'The Cinders',
    code: 'RSV-F',
    status: 'reserved',
    zone: 'old_town',
    polygon: [
      { x: -2250, z: 980 },
      { x: -1080, z: 980 },
      { x: -1080, z: 2050 },
      { x: -2250, z: 2050 },
    ],
    center: { x: -1660, z: 1500 },
    heightRange: [8, 26],
    density: 0.45,
    transitionWidth: 200,
    palette: {
      wallHex: 0x3f3734,
      roofHex: 0x241e1c,
      accentHex: 0xf97316,
      mapHex: '#2f2725',
    },
    mood: 'Reserved burned-out old town and black-market quarter',
    landmark: {
      id: 'lm-res-cinders',
      name: 'Cinders Watchtower (Reserved)',
      x: -1660,
      z: 1500,
      baseY: 0,
      height: 54,
      radius: 14,
      shape: 'tower',
      colorHex: 0x44403c,
      accentHex: 0xf97316,
      isPlaceholder: true,
    },
  },
  {
    id: 'drift_island',
    name: 'Drift Island',
    code: 'DRF-16',
    status: 'active',
    zone: 'waterfront',
    polygon: [
      { x: -510, z: 1730 },
      { x: -170, z: 1730 },
      { x: -170, z: 2070 },
      { x: -510, z: 2070 },
    ],
    center: { x: -340, z: 1900 },
    heightRange: [4, 16],
    density: 0.35,
    transitionWidth: 160,
    palette: {
      wallHex: 0x7c6855,
      roofHex: 0x4a3d33,
      accentHex: 0xf59e0b,
      mapHex: '#355057',
    },
    mood: 'Warm patched-together stilt village off every camera grid, wrapped in fog',
    landmark: {
      id: 'lm-drift-lighthouse',
      name: 'Drift Island Lighthouse',
      x: -432,
      z: 1958,
      baseY: 9.2,
      height: 26,
      radius: 5.5,
      shape: 'beacon',
      colorHex: 0xd6d3d1,
      accentHex: 0xf59e0b,
      isPlaceholder: false,
    },
  },
  {
    id: 'res_cold_harbor',
    name: 'Salt Flats & Cold Harbor',
    code: 'RSV-H',
    status: 'reserved',
    zone: 'waterfront',
    polygon: [
      { x: -3350, z: 1400 },
      { x: -2420, z: 1400 },
      { x: -2420, z: 3150 },
      { x: -3350, z: 3150 },
    ],
    center: { x: -2880, z: 2250 },
    heightRange: [6, 22],
    density: 0.14,
    transitionWidth: 250,
    palette: {
      wallHex: 0x9ca3af,
      roofHex: 0x64748b,
      accentHex: 0x94a3b8,
      mapHex: '#333d45',
    },
    mood: 'Reserved white desert flats and grounded research ship',
    landmark: {
      id: 'lm-res-cold-harbor',
      name: 'Ouroboros Research Hull (Reserved)',
      x: -2880,
      z: 2250,
      baseY: 0,
      height: 38,
      radius: 30,
      shape: 'ship',
      colorHex: 0x64748b,
      accentHex: 0x38bdf8,
      isPlaceholder: true,
    },
  },
  {
    id: 'res_saint_elias',
    name: 'Saint Elias Medical',
    code: 'RSV-I',
    status: 'reserved',
    zone: 'medical',
    polygon: [
      { x: 1120, z: 1020 },
      { x: 2450, z: 1020 },
      { x: 2450, z: 2150 },
      { x: 1120, z: 2150 },
    ],
    center: { x: 1780, z: 1580 },
    heightRange: [28, 84],
    density: 0.45,
    transitionWidth: 210,
    palette: {
      wallHex: 0x94a3b8,
      roofHex: 0x475569,
      accentHex: 0x2dd4bf,
      mapHex: '#1e3a3e',
    },
    mood: 'Reserved regional hospital campus and safe shelter hub',
    landmark: {
      id: 'lm-res-saint-elias',
      name: 'Saint Elias Tower (Reserved)',
      x: 1780,
      z: 1580,
      baseY: 0,
      height: 88,
      radius: 22,
      shape: 'tower',
      colorHex: 0xcbd5e1,
      accentHex: 0x2dd4bf,
      isPlaceholder: true,
    },
  },
];

export function pointInPolygon(x: number, z: number, poly: readonly PolyPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function distanceToDistrictEdge(x: number, z: number, d: WorldDistrictDef): number {
  const poly = d.polygon;
  let minSq = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz;
    const t = lenSq > 1e-5 ? Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq)) : 0;
    const dx = x - (a.x + abx * t);
    const dz = z - (a.z + abz * t);
    const dSq = dx * dx + dz * dz;
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

/** Returns the active or reserved WorldDistrictDef containing (x, z), prioritizing active inner districts. */
export function getWorldDistrictAt(x: number, z: number): WorldDistrictDef {
  // Check smaller/inner districts first by scanning from Founders outward
  for (let i = 0; i < WORLD_DISTRICTS.length; i++) {
    const d = WORLD_DISTRICTS[i];
    if (pointInPolygon(x, z, d.polygon)) {
      return d;
    }
  }
  // Fallback to closest district center
  let best = WORLD_DISTRICTS[0];
  let bestSq = Infinity;
  for (let i = 0; i < WORLD_DISTRICTS.length; i++) {
    const d = WORLD_DISTRICTS[i];
    const dx = x - d.center.x;
    const dz = z - d.center.z;
    const sq = dx * dx + dz * dz;
    if (sq < bestSq) {
      bestSq = sq;
      best = d;
    }
  }
  return best;
}

export function isInsideReservedDistrict(x: number, z: number): boolean {
  for (let i = 0; i < WORLD_DISTRICTS.length; i++) {
    const d = WORLD_DISTRICTS[i];
    if (d.status === 'reserved' && pointInPolygon(x, z, d.polygon)) {
      return true;
    }
  }
  return false;
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function lerpColorHex(hexA: number, hexB: number, t: number): number {
  const ar = (hexA >> 16) & 255;
  const ag = (hexA >> 8) & 255;
  const ab = hexA & 255;
  const br = (hexB >> 16) & 255;
  const bg = (hexB >> 8) & 255;
  const bb = hexB & 255;
  return (
    (lerpChannel(ar, br, t) << 16) |
    (lerpChannel(ag, bg, t) << 8) |
    lerpChannel(ab, bb, t)
  );
}

export interface BlendedDistrictStyle {
  primary: WorldDistrictDef;
  minHeight: number;
  maxHeight: number;
  density: number;
  wallHex: number;
  roofHex: number;
  accentHex: number;
  isReserved: boolean;
}

/**
 * Computes smooth gradient blending across 150-250m transition zones between neighboring
 * districts so building heights step down, density thins, and palettes shift naturally.
 */
export function sampleBlendedDistrictStyle(x: number, z: number): BlendedDistrictStyle {
  const primary = getWorldDistrictAt(x, z);
  const edgeDist = distanceToDistrictEdge(x, z, primary);
  const tw = Math.max(150, Math.min(250, primary.transitionWidth));

  if (edgeDist >= tw) {
    return {
      primary,
      minHeight: primary.heightRange[0],
      maxHeight: primary.heightRange[1],
      density: primary.density,
      wallHex: primary.palette.wallHex,
      roofHex: primary.palette.roofHex,
      accentHex: primary.palette.accentHex,
      isReserved: primary.status === 'reserved',
    };
  }

  // Find closest neighbor district to blend smoothly toward
  let neighbor = primary;
  let bestDist = Infinity;
  for (let i = 0; i < WORLD_DISTRICTS.length; i++) {
    const d = WORLD_DISTRICTS[i];
    if (d.id === primary.id) continue;
    const ed = distanceToDistrictEdge(x, z, d);
    if (ed < bestDist) {
      bestDist = ed;
      neighbor = d;
    }
  }

  const blend = Math.max(0, Math.min(0.48, (1 - edgeDist / tw) * 0.48));
  return {
    primary,
    minHeight: primary.heightRange[0] + (neighbor.heightRange[0] - primary.heightRange[0]) * blend,
    maxHeight: primary.heightRange[1] + (neighbor.heightRange[1] - primary.heightRange[1]) * blend,
    density: primary.density + (neighbor.density - primary.density) * blend,
    wallHex: lerpColorHex(primary.palette.wallHex, neighbor.palette.wallHex, blend),
    roofHex: lerpColorHex(primary.palette.roofHex, neighbor.palette.roofHex, blend),
    accentHex: blend > 0.28 ? neighbor.palette.accentHex : primary.palette.accentHex,
    isReserved: primary.status === 'reserved',
  };
}

export interface WorldAltitudeBandDef {
  readonly id: 'surface' | 'rooftops' | 'storm_layer' | 'cloud_deck' | 'stratosphere';
  readonly name: string;
  readonly minY: number;
  readonly maxY: number;
  readonly mood: string;
}

/** Vertical world bands shared by open-world flight, Mission 7 roof exit, and Mission 8. */
export const WORLD_ALTITUDE_BANDS: readonly WorldAltitudeBandDef[] = [
  {
    id: 'surface',
    name: 'Street & Harbor Level',
    minY: -10,
    maxY: 32,
    mood: 'Meridian City street grid, traffic lanes, and plazas',
  },
  {
    id: 'rooftops',
    name: 'Mid-Rise & Skyline Corridor',
    minY: 32,
    maxY: 220,
    mood: 'Campus Annex Roof, Halcyon Tower, and upper flying-car lanes',
  },
  {
    id: 'storm_layer',
    name: 'Storm Layer',
    minY: 220,
    maxY: 310,
    mood: 'Low dark turbulence, rain sheets, and lightning shafts',
  },
  {
    id: 'cloud_deck',
    name: 'Upper Cloud Deck',
    minY: 310,
    maxY: 360,
    mood: 'Towering cloud pillars above the skyline glow',
  },
  {
    id: 'stratosphere',
    name: 'The Stratosphere',
    minY: 360,
    maxY: 790,
    mood: 'Thin air, near-black starfield, glowing horizon curve, city lights far below',
  },
];
