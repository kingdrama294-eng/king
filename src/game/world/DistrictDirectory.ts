import { RegionId } from '../types';
import { getRegionAtPosition } from './WorldRegions';

export interface SubDistrictDef {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly regionId: RegionId;
  readonly subtitle: string;
  readonly bounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly priority?: number;
}

export interface DistrictWelcomeSpec {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly routeCode: string;
  readonly accentHex: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface HighwayGantrySpec {
  readonly id: string;
  readonly routeShield: string;
  readonly shieldColor: string;
  readonly primaryDest: string;
  readonly secondaryDest: string;
  readonly exitTag: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly spanWidth: number;
}

export interface RoadBillboardSpec {
  readonly id: string;
  readonly headline: string;
  readonly subline: string;
  readonly badge: string;
  readonly bgColor: string;
  readonly accentColor: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export const SUB_DISTRICT_ZONES: readonly SubDistrictDef[] = [
  // Region 1: Central Metropolis (Meridian Core & Lowell District)
  {
    id: 'downtown-core',
    name: 'KILLA Core & Founders Plaza',
    code: 'KLA-01',
    regionId: 'central',
    subtitle: '120F KILLA Tower · Founders Plaza · Central Hub',
    bounds: { minX: -82, maxX: 82, minZ: -82, maxZ: 82 },
    priority: 10,
  },
  {
    id: 'skyline-financial',
    name: 'Meridian Corporate Quarter',
    code: 'MCQ-02',
    regionId: 'central',
    subtitle: 'Apex Biolabs · Stock Exchange · KILLA Executive Row',
    bounds: { minX: -300, maxX: -82, minZ: -300, maxZ: -16 },
    priority: 5,
  },
  {
    id: 'civic-precinct',
    name: 'Lowell District & Sub-Vaults',
    code: 'LOW-03',
    regionId: 'central',
    subtitle: 'MCPD Precinct 01 HQ · Vault Sublevels · West Lower Sector',
    bounds: { minX: -300, maxX: -82, minZ: -16, maxZ: 300 },
    priority: 5,
  },
  {
    id: 'midtown-mall',
    name: 'Midtown Holo-Market',
    code: 'MHM-04',
    regionId: 'central',
    subtitle: 'Grand Atrium Mall · Grand Meridian Hotel · North Belt',
    bounds: { minX: -82, maxX: 118, minZ: -300, maxZ: -82 },
    priority: 5,
  },
  {
    id: 'hospital-heights',
    name: 'KILLA Bio-Med Heights',
    code: 'KBM-05',
    regionId: 'central',
    subtitle: 'General Bio-Med · Trauma Helipad · East Corporate',
    bounds: { minX: 118, maxX: 300, minZ: -300, maxZ: -16 },
    priority: 5,
  },
  {
    id: 'transit-east',
    name: 'Eastgate Maglev Terminal',
    code: 'EMT-06',
    regionId: 'central',
    subtitle: 'Central Transit Hub · Underground Rail · East Link',
    bounds: { minX: 118, maxX: 300, minZ: -16, maxZ: 118 },
    priority: 6,
  },
  {
    id: 'university-park',
    name: 'Meridian Tech University',
    code: 'MTU-07',
    regionId: 'central',
    subtitle: 'Science Quad · Eco-Park · East Hab-Blocks',
    bounds: { minX: -82, maxX: 300, minZ: 82, maxZ: 300 },
    priority: 4,
  },
  {
    id: 'meridian-skyway',
    name: 'The Meridian Skyway',
    code: 'SKY-12',
    regionId: 'central',
    subtitle: '12-Lane Elevated Highway · Office Tunnel · Skyway Bridge',
    bounds: { minX: -720, maxX: 250, minZ: 305, maxZ: 455 },
    priority: 3,
  },

  // Region: Commercial District
  {
    id: 'comm-galleria',
    name: 'West Galleria Core',
    code: 'COM-10',
    regionId: 'commercial',
    subtitle: 'Grand Mall · Supermarkets · Department Stores',
    bounds: { minX: -1280, maxX: -880, minZ: -240, maxZ: 120 },
    priority: 7,
  },
  {
    id: 'comm-multiplex',
    name: 'Starlight Cinema & Food Court',
    code: 'COM-12',
    regionId: 'commercial',
    subtitle: 'Multiplex Marquee · Outdoor Cafes · Boutiques',
    bounds: { minX: -1240, maxX: -880, minZ: 120, maxZ: 480 },
    priority: 6,
  },
  {
    id: 'comm-market',
    name: 'Mercer Street Market & Plaza',
    code: 'COM-13',
    regionId: 'commercial',
    subtitle: 'Open-Air Stalls · Produce Market · Bistro Row',
    bounds: { minX: -1600, maxX: -1240, minZ: -480, maxZ: 480 },
    priority: 5,
  },

  // Region: Residential Suburbs
  {
    id: 'sub-oakwood',
    name: 'Oakwood Village',
    code: 'SUB-20',
    regionId: 'suburbs',
    subtitle: 'Elementary School · Driveways · Quiet Streets',
    bounds: { minX: 900, maxX: 1360, minZ: -640, maxZ: 120 },
    priority: 7,
  },
  {
    id: 'sub-brookside',
    name: 'Brookside Parklands',
    code: 'SUB-21',
    regionId: 'suburbs',
    subtitle: 'Playgrounds · Community Green · Rail Station',
    bounds: { minX: 900, maxX: 1560, minZ: 120, maxZ: 640 },
    priority: 6,
  },
  {
    id: 'sub-maple-crescent',
    name: 'Maple Crescent Estates',
    code: 'SUB-22',
    regionId: 'suburbs',
    subtitle: 'Garden Homes · Picket Fences · Cul-de-Sacs',
    bounds: { minX: 1360, maxX: 1960, minZ: -640, maxZ: 640 },
    priority: 5,
  },

  // Region 2: Industrial District
  {
    id: 'gridline-power',
    name: 'Gridline Power & Works',
    code: 'IND-11',
    regionId: 'industrial',
    subtitle: 'High-Voltage Substation · Factories · Cooling Towers',
    bounds: { minX: 300, maxX: 620, minZ: -380, maxZ: -25 },
    priority: 6,
  },
  {
    id: 'refinery-east',
    name: 'Eastport Refinery & Tanks',
    code: 'IND-12',
    regionId: 'industrial',
    subtitle: 'Tank Farm · East Port Terminus · Rail Corridor',
    bounds: { minX: 620, maxX: 840, minZ: -380, maxZ: 250 },
    priority: 5,
  },
  {
    id: 'gantry-docks',
    name: 'Gantry Freight Yard',
    code: 'IND-13',
    regionId: 'industrial',
    subtitle: 'Container Cranes · Warehouses · Worker Quarters',
    bounds: { minX: 300, maxX: 620, minZ: -25, maxZ: 250 },
    priority: 5,
  },

  // Region 3: Coastal Region
  {
    id: 'bayview-bluffs',
    name: 'Bayview Terrace',
    code: 'CST-21',
    regionId: 'coastal',
    subtitle: 'Coastal Villas · Skyway Interchange',
    bounds: { minX: -460, maxX: -80, minZ: 220, maxZ: 380 },
    priority: 5,
  },
  {
    id: 'sapphire-harbor',
    name: 'Sapphire Harbor & Piers',
    code: 'CST-22',
    regionId: 'coastal',
    subtitle: 'Shipping Quay · Dockmaster · Promenade Cafes',
    bounds: { minX: -460, maxX: -80, minZ: 380, maxZ: 880 },
    priority: 6,
  },
  {
    id: 'crescent-resorts',
    name: 'Crescent Beach & Villas',
    code: 'CST-23',
    regionId: 'coastal',
    subtitle: 'Waterfront Resorts · Crescent Sand · Villa Courts',
    bounds: { minX: -670, maxX: -460, minZ: 220, maxZ: 880 },
    priority: 5,
  },
  {
    id: 'beacon-headland',
    name: 'Beacon Point Headland',
    code: 'CST-24',
    regionId: 'coastal',
    subtitle: 'Sea Cliffs · Maritime Lighthouse',
    bounds: { minX: -880, maxX: -670, minZ: 220, maxZ: 880 },
    priority: 6,
  },

  // Region 4: Rural Countryside
  {
    id: 'oakridge-village',
    name: 'Oakridge Village',
    code: 'RUR-31',
    regionId: 'rural',
    subtitle: 'Town Square · Timber Cottages · Market St',
    bounds: { minX: -630, maxX: -455, minZ: -210, maxZ: 120 },
    priority: 7,
  },
  {
    id: 'silver-creek',
    name: 'Silver Creek Crossing',
    code: 'RUR-32',
    regionId: 'rural',
    subtitle: 'Steel Truss Bridge · Creek Meadows',
    bounds: { minX: -455, maxX: -300, minZ: -460, maxZ: 220 },
    priority: 5,
  },
  {
    id: 'redwood-farms',
    name: 'Redwood Valley Farms',
    code: 'RUR-33',
    regionId: 'rural',
    subtitle: 'Agricultural Barns · Grain Silos · Windmill',
    bounds: { minX: -880, maxX: -630, minZ: -460, maxZ: 220 },
    priority: 5,
  },

  // Region 5: Mountain & Wilderness
  {
    id: 'foothills-pass',
    name: 'Alpine Foothills Pass',
    code: 'MTN-41',
    regionId: 'mountain',
    subtitle: 'Cut-and-Cover Underpass · Tunnel Approach',
    bounds: { minX: -560, maxX: 620, minZ: -515, maxZ: -300 },
    priority: 6,
  },
  {
    id: 'timber-valley',
    name: 'Alpine Timber Village',
    code: 'MTN-42',
    regionId: 'mountain',
    subtitle: 'Chalets · Ranger Cabin · Trailhead Station',
    bounds: { minX: -195, maxX: 250, minZ: -710, maxZ: -515 },
    priority: 7,
  },
  {
    id: 'eagle-summits',
    name: 'Eagle Crest Highlands',
    code: 'MTN-43',
    regionId: 'mountain',
    subtitle: 'Eagle Crest Lookout · Hollow Cavern · Crystal Falls',
    bounds: { minX: -560, maxX: 620, minZ: -940, maxZ: -515 },
    priority: 3,
  },

  // Region 6: Desert & Drylands
  {
    id: 'skyport-corridor',
    name: 'Skyport Terminal District',
    code: 'DES-51',
    regionId: 'desert',
    subtitle: 'PHONIX International Airport · ATC Tower · Runways',
    bounds: { minX: 115, maxX: 310, minZ: 360, maxZ: 900 },
    priority: 8,
  },
  {
    id: 'sunstone-outpost',
    name: 'Sunstone Route Outpost',
    code: 'DES-52',
    regionId: 'desert',
    subtitle: 'Adobe Settlement · Route Diner · Service Stop',
    bounds: { minX: 310, maxX: 600, minZ: 250, maxZ: 660 },
    priority: 6,
  },
  {
    id: 'canyon-oasis',
    name: 'Hidden Canyon Oasis',
    code: 'DES-53',
    regionId: 'desert',
    subtitle: 'Desert Spring · Date Palms · Sandstone Mesas',
    bounds: { minX: 310, maxX: 560, minZ: 660, maxZ: 900 },
    priority: 6,
  },
  {
    id: 'arid-radar',
    name: 'Arid Basin & Radar Mesa',
    code: 'DES-54',
    regionId: 'desert',
    subtitle: 'Telemetry Dishes · Canyon Arch · Logistics Highway',
    bounds: { minX: 560, maxX: 900, minZ: 250, maxZ: 900 },
    priority: 5,
  },
];

export function getSubDistrictAtPosition(x: number, z: number): SubDistrictDef {
  let best: SubDistrictDef | null = null;
  let bestPri = -Infinity;

  for (let i = 0; i < SUB_DISTRICT_ZONES.length; i++) {
    const d = SUB_DISTRICT_ZONES[i];
    if (
      x >= d.bounds.minX &&
      x <= d.bounds.maxX &&
      z >= d.bounds.minZ &&
      z <= d.bounds.maxZ
    ) {
      const pri = d.priority ?? 1;
      if (pri > bestPri) {
        bestPri = pri;
        best = d;
      }
    }
  }

  if (best) return best;

  const region = getRegionAtPosition(x, z);
  return {
    id: region.id,
    name: region.name,
    code: region.id.slice(0, 3).toUpperCase(),
    regionId: region.id,
    subtitle: region.subtitle,
    bounds: region.bounds,
  };
}

/**
 * District Welcome Monument Signs placed cleanly along right highway shoulders
 * at entrances to neighborhoods and regional borders.
 */
export const DISTRICT_WELCOME_SIGNS: readonly DistrictWelcomeSpec[] = [
  {
    id: 'dw-downtown',
    title: 'MERIDIAN CORE',
    subtitle: 'KILLA Tower · Founders Plaza',
    routeCode: 'KLA-01',
    accentHex: '#ff2446',
    x: 13.5,
    z: -94,
    yaw: 0,
  },
  {
    id: 'dw-midtown',
    title: 'MIDTOWN HOLO-MALL',
    subtitle: 'Grand Hotel · North Belt',
    routeCode: 'MHM-04',
    accentHex: '#00f0ff',
    x: -13.5,
    z: -134,
    yaw: Math.PI,
  },
  {
    id: 'dw-hospital',
    title: 'KILLA BIO-MED',
    subtitle: 'Medical Heights · Eastgate',
    routeCode: 'KBM-05',
    accentHex: '#ff2446',
    x: 134,
    z: -13.5,
    yaw: -Math.PI / 2,
  },
  {
    id: 'dw-university',
    title: 'MERIDIAN TECH',
    subtitle: 'Science Quad & Eco-Park',
    routeCode: 'MTU-07',
    accentHex: '#00f0ff',
    x: 102,
    z: 134,
    yaw: Math.PI,
  },
  {
    id: 'dw-industrial',
    title: 'REACTOR GRID',
    subtitle: 'KILLA Biotech · Freight Yard',
    routeCode: 'IND-11',
    accentHex: '#ff7b00',
    x: 342,
    z: 16.5,
    yaw: Math.PI / 2,
  },
  {
    id: 'dw-coastal',
    title: 'MERIDIAN BAYFRONT',
    subtitle: 'Holo-Pier · Aqua Resorts',
    routeCode: 'CST-22',
    accentHex: '#00f0ff',
    x: -346,
    z: 408,
    yaw: Math.PI * 0.72,
  },
  {
    id: 'dw-rural',
    title: 'OAKRIDGE ECO-BELT',
    subtitle: 'Bio-Farms & Valley Silos',
    routeCode: 'RUR-31',
    accentHex: '#4ade80',
    x: -472,
    z: 14.5,
    yaw: Math.PI / 2,
  },
  {
    id: 'dw-mountain',
    title: 'ALPINE RELAY PASS',
    subtitle: 'Cryo-Array · Crystal Falls',
    routeCode: 'MTN-42',
    accentHex: '#9d4edd',
    x: 16.5,
    z: -342,
    yaw: 0,
  },
  {
    id: 'dw-desert',
    title: 'HELIOS SOLAR BASIN',
    subtitle: 'Sunstone · Telemetry Array',
    routeCode: 'DES-52',
    accentHex: '#ff7b00',
    x: 330,
    z: 416,
    yaw: -Math.PI * 0.68,
  },
  {
    id: 'dw-airport',
    title: 'MERIDIAN SKYPORT',
    subtitle: 'PHONIX Intl · Aero Hub',
    routeCode: 'SKY-7',
    accentHex: '#00f0ff',
    x: 103,
    z: 465,
    yaw: Math.PI,
  },
  {
    id: 'dw-commercial',
    title: 'COMMERCIAL SECTOR',
    subtitle: 'West Galleria · Night Market',
    routeCode: 'COM-10',
    accentHex: '#ff2ec4',
    x: -875,
    z: 16.5,
    yaw: Math.PI / 2,
  },
  {
    id: 'dw-suburbs',
    title: 'NEO-SUBURBS',
    subtitle: 'Oakwood Hab-Pods · Brookside',
    routeCode: 'SUB-20',
    accentHex: '#00f0ff',
    x: 895,
    z: -16.5,
    yaw: -Math.PI / 2,
  },
];

/**
 * Overhead Steel Truss Highway Gantries spanning major carriageways.
 */
export const HIGHWAY_GANTRY_SPECS: readonly HighwayGantrySpec[] = [
  {
    id: 'gantry-north-1',
    routeShield: 'M-1 N',
    shieldColor: '#2563ff',
    primaryDest: 'ALPINE RELAY / TIMBER VALLEY',
    secondaryDest: 'FOOTHILLS TUNNEL 140m',
    exitTag: 'NORTHBOUND',
    x: 0,
    z: -262,
    yaw: 0,
    spanWidth: 26,
  },
  {
    id: 'gantry-east-1',
    routeShield: 'M-2 E',
    shieldColor: '#ff7b00',
    primaryDest: 'BIOTECH GRID / REACTORS',
    secondaryDest: 'EASTPORT FREIGHT YARD',
    exitTag: 'EXIT 4A',
    x: 262,
    z: 0,
    yaw: Math.PI / 2,
    spanWidth: 26,
  },
  {
    id: 'gantry-east-2',
    routeShield: 'E-10',
    shieldColor: '#00f0ff',
    primaryDest: 'REFINERY GRID / PORT',
    secondaryDest: 'SOLAR BASIN SOUTH',
    exitTag: '120m AHEAD',
    x: 500,
    z: 0,
    yaw: Math.PI / 2,
    spanWidth: 25,
  },
  {
    id: 'gantry-west-1',
    routeShield: 'M-4 W',
    shieldColor: '#4ade80',
    primaryDest: 'LOWELL FRINGE / OAKRIDGE',
    secondaryDest: 'ECO-AGRITECH GREENBELT',
    exitTag: 'WESTBOUND',
    x: -292,
    z: 0,
    yaw: Math.PI / 2,
    spanWidth: 26,
  },
  {
    id: 'gantry-south-coast',
    routeShield: 'CST-9',
    shieldColor: '#00f0ff',
    primaryDest: 'MERIDIAN HARBOR / BEACH',
    secondaryDest: 'SKYWAY BYPASS RAMP',
    exitTag: 'SOUTHWEST',
    x: -115,
    z: 300,
    yaw: -1.04,
    spanWidth: 26,
  },
  {
    id: 'gantry-south-desert',
    routeShield: 'M-6 E',
    shieldColor: '#ff7b00',
    primaryDest: 'HELIOS SOLAR / RADAR',
    secondaryDest: 'CANYON OASIS ROUTE',
    exitTag: 'SOUTHEAST',
    x: 122,
    z: 300,
    yaw: 1.04,
    spanWidth: 26,
  },
  {
    id: 'gantry-airport',
    routeShield: 'SKY-7',
    shieldColor: '#e61c38',
    primaryDest: 'MERIDIAN SKYPORT',
    secondaryDest: 'AERO TERMINALS / SHUTTLE',
    exitTag: 'DEPARTURES',
    x: 138,
    z: 500,
    yaw: 0.16,
    spanWidth: 16,
  },
  {
    id: 'gantry-mtn-tunnel',
    routeShield: 'M-1 N',
    shieldColor: '#9d4edd',
    primaryDest: 'CRYO-PASS TUNNEL',
    secondaryDest: 'ALPINE RELAY · ELEV +5m',
    exitTag: 'LIMIT 90',
    x: 0,
    z: -392,
    yaw: 0,
    spanWidth: 24,
  },
  {
    id: 'gantry-west-commercial',
    routeShield: 'M-4 W',
    shieldColor: '#ff2ec4',
    primaryDest: 'WEST GALLERIA / HOLOPLEX',
    secondaryDest: 'MERCER NIGHT MARKET',
    exitTag: 'EXIT 8W',
    x: -850,
    z: 0,
    yaw: Math.PI / 2,
    spanWidth: 24,
  },
  {
    id: 'gantry-east-suburbs',
    routeShield: 'M-2 E',
    shieldColor: '#00f0ff',
    primaryDest: 'OAKWOOD / BROOKSIDE',
    secondaryDest: 'NEO-SUBURB HAB-CLUSTERS',
    exitTag: 'EXIT 9E',
    x: 870,
    z: 0,
    yaw: Math.PI / 2,
    spanWidth: 24,
  },
];

/**
 * Commercial, Transit & Corporate Billboards positioned cleanly off roads & buildings.
 */
export const ROAD_BILLBOARD_SPECS: readonly RoadBillboardSpec[] = [
  {
    id: 'bb-central-airport',
    headline: 'KILLA BIOTECH 2030',
    subline: 'CELLULAR LONGEVITY · MERIDIAN TOWER HQ',
    badge: 'KILLA INC',
    bgColor: '#0b1526',
    accentColor: '#ff2446',
    x: 20,
    z: 274,
    yaw: Math.PI,
  },
  {
    id: 'bb-central-metro',
    headline: 'MERIDIAN MAGLEV',
    subline: 'CORE · SKYPORT · BIOTECH GRID · OAKRIDGE',
    badge: 'TRANSIT',
    bgColor: '#13223b',
    accentColor: '#00f0ff',
    x: 134,
    z: -24,
    yaw: -Math.PI * 0.72,
  },
  {
    id: 'bb-hospital-civic',
    headline: 'KILLA BIO-MED',
    subline: 'CYBER-TRAUMA CARE & AERO MEDEVAC 24/7',
    badge: 'BIOMED',
    bgColor: '#0b1526',
    accentColor: '#ff2446',
    x: 130,
    z: -128,
    yaw: -Math.PI * 0.25,
  },
  {
    id: 'bb-univ-enroll',
    headline: 'MERIDIAN INSTITUTE',
    subline: 'NEURAL BIOTECH · PHOTONICS · AEROSPACE',
    badge: '2030',
    bgColor: '#0d2238',
    accentColor: '#00f0ff',
    x: 132,
    z: 202,
    yaw: -Math.PI * 0.75,
  },
  {
    id: 'bb-industrial-grid',
    headline: 'GRIDLINE FUSION',
    subline: 'HIGH-VOLTAGE CORRIDOR · KILLA VAULT ACCESS',
    badge: '500kV',
    bgColor: '#171e29',
    accentColor: '#ff7b00',
    x: 398,
    z: 20,
    yaw: Math.PI * 0.22,
  },
  {
    id: 'bb-coastal-resort',
    headline: 'SAPPHIRE ARCOLOGY',
    subline: 'BAYFRONT SUITES · HOLO-PIER · HARBOR LOUNGE',
    badge: 'BAYFRONT',
    bgColor: '#0b2238',
    accentColor: '#00f0ff',
    x: -362,
    z: 422,
    yaw: 0.4,
  },
  {
    id: 'bb-rural-market',
    headline: 'OAKRIDGE ECO-BELT',
    subline: 'HYDROPONIC PRODUCE · CLEAN BIO-HARVEST',
    badge: 'ECO',
    bgColor: '#102b24',
    accentColor: '#4ade80',
    x: -482,
    z: -26,
    yaw: Math.PI * 0.65,
  },
  {
    id: 'bb-mountain-falls',
    headline: 'CRYSTAL CRYO RESERVE',
    subline: 'ALPINE RELAY ARRAY · HIGHLAND TRAILS',
    badge: 'ALPINE',
    bgColor: '#192138',
    accentColor: '#9d4edd',
    x: -20,
    z: -346,
    yaw: 0.2,
  },
  {
    id: 'bb-desert-diner',
    headline: 'HELIOS SOLAR STOP',
    subline: 'HYPER-CHARGE CELLS · SUNSTONE SECTOR',
    badge: 'SOLAR',
    bgColor: '#29170b',
    accentColor: '#ff7b00',
    x: 424,
    z: 472,
    yaw: -0.45,
  },
  {
    id: 'bb-comm-galleria',
    headline: 'WEST GALLERIA HOLO',
    subline: '140 CYBER-SHOPS · STARLIGHT MULTIPLEX',
    badge: 'NEON',
    bgColor: '#22103b',
    accentColor: '#ff2ec4',
    x: -955,
    z: -24,
    yaw: Math.PI * 0.65,
  },
  {
    id: 'bb-suburbs-park',
    headline: 'OAKWOOD NEO-HAB',
    subline: 'CLEAN SOLAR HOMES · ACADEMY · ECO-GREEN',
    badge: 'SUBURBS',
    bgColor: '#0d2638',
    accentColor: '#00f0ff',
    x: 965,
    z: 24,
    yaw: -Math.PI * 0.35,
  },
];
