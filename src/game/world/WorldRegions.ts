import { RegionId } from '../types';
import { MERIDIAN_DISTRICT_THEME } from './MeridianTheme';

export interface RegionBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RegionDefinition {
  id: RegionId;
  name: string;
  subtitle: string;
  center: { x: number; z: number };
  bounds: RegionBounds;
  mapColor: string;
  accentColor: string;
  skyTintHex: number;
  fogHex: number;
  fogDensity: number;
  ambientWeather:
    | 'clear'
    | 'commercial'
    | 'suburbs'
    | 'smog'
    | 'coastal'
    | 'rural'
    | 'alpine'
    | 'dust';
  description: string;
}

export interface DiscoveryLocationDef {
  id: string;
  name: string;
  regionId: RegionId;
  category: 'city' | 'town' | 'landmark' | 'hidden' | 'facility';
  x: number;
  y: number;
  z: number;
  discoverRadius: number;
  requiresSupernatural?: 'flight' | 'telekinesis' | 'lightning';
  description: string;
}

export interface ShardSpawnDef {
  id: string;
  regionId: RegionId;
  name: string;
  kind: 'killa_node' | 'resistance_terminal';
  x: number;
  y: number;
  z: number;
  requiresNote?: string;
  intelNote: string;
}

export const WORLD_COUNTRY_BOUNDS: RegionBounds = {
  minX: -3840,
  maxX: 3840,
  minZ: -3840,
  maxZ: 3840,
};

export const REGION_DEFINITIONS: RegionDefinition[] = [
  {
    id: 'central',
    name: 'Downtown Core',
    subtitle: 'KILLA Core · 120F Tower, Founders Plaza & Sub-Vaults',
    center: { x: 0, z: 0 },
    bounds: { minX: -300, maxX: 300, minZ: -300, maxZ: 300 },
    mapColor: '#1e3252',
    accentColor: '#ff2446',
    skyTintHex: MERIDIAN_DISTRICT_THEME.central.skyTintHex,
    fogHex: MERIDIAN_DISTRICT_THEME.central.fogHex,
    fogDensity: MERIDIAN_DISTRICT_THEME.central.fogDensity,
    ambientWeather: 'clear',
    description:
      'Meridian City corporate core crowned by the 120-floor KILLA Tower, Founders Plaza, Stock Exchange, Lowell Precinct, Medical Heights, and Vault sublevels.',
  },
  {
    id: 'commercial',
    name: 'Commercial District',
    subtitle: 'West Galleria · Holo-Malls, Multiplex & Night Market',
    center: { x: -1240, z: 0 },
    bounds: { minX: -1600, maxX: -880, minZ: -480, maxZ: 480 },
    mapColor: '#3f2c66',
    accentColor: '#ff2ec4',
    skyTintHex: MERIDIAN_DISTRICT_THEME.commercial.skyTintHex,
    fogHex: MERIDIAN_DISTRICT_THEME.commercial.fogHex,
    fogDensity: MERIDIAN_DISTRICT_THEME.commercial.fogDensity,
    ambientWeather: 'commercial',
    description:
      'Neon magenta retail corridor packed with holographic shopping galleries, cyber-bistros, Starlight Multiplex, and the Mercer Night Market.',
  },
  {
    id: 'suburbs',
    name: 'Residential Suburbs',
    subtitle: 'Oakwood & Brookside · Neo-Homes, School & Eco-Parks',
    center: { x: 1360, z: 0 },
    bounds: { minX: 900, maxX: 1960, minZ: -640, maxZ: 640 },
    mapColor: '#234c5c',
    accentColor: '#00f0ff',
    skyTintHex: MERIDIAN_DISTRICT_THEME.suburbs.skyTintHex,
    fogHex: MERIDIAN_DISTRICT_THEME.suburbs.fogHex,
    fogDensity: MERIDIAN_DISTRICT_THEME.suburbs.fogDensity,
    ambientWeather: 'suburbs',
    description:
      'Clean 2030 suburban sectors with solar-trimmed modular homes, fenced gardens, Oakwood Academy, Brookside Green, and transit link.',
  },
  {
    id: 'industrial',
    name: 'Industrial & Power Grid',
    subtitle: 'KILLA Biotech Reactors, Freight Grid & Vault Conduits',
    center: { x: 540, z: -60 },
    bounds: { minX: 300, maxX: 840, minZ: -380, maxZ: 250 },
    mapColor: '#3d3c47',
    accentColor: '#ff7b00',
    skyTintHex: MERIDIAN_DISTRICT_THEME.industrial.skyTintHex,
    fogHex: MERIDIAN_DISTRICT_THEME.industrial.fogHex,
    fogDensity: MERIDIAN_DISTRICT_THEME.industrial.fogDensity,
    ambientWeather: 'smog',
    description:
      'High-voltage fusion cooling towers, automated freight railyard, shipping gantry docks, biotech tanks, and armored conduit vaults.',
  },
  {
    id: 'coastal',
    name: 'Coastal Bayfront',
    subtitle: 'Meridian Harbor · Holo-Pier, Arcology & Cliff Beacon',
    center: { x: -460, z: 480 },
    bounds: { minX: -880, maxX: -80, minZ: 220, maxZ: 880 },
    mapColor: '#1b5270',
    accentColor: '#00f0ff',
    skyTintHex: MERIDIAN_DISTRICT_THEME.coastal.skyTintHex,
    fogHex: MERIDIAN_DISTRICT_THEME.coastal.fogHex,
    fogDensity: MERIDIAN_DISTRICT_THEME.coastal.fogDensity,
    ambientWeather: 'coastal',
    description:
      'Aqua-lit harbor piers, bayfront glass resort, coastal villas, sandy crescent shoreline, and cliffside telemetry lighthouse.',
  },
  {
    id: 'rural',
    name: 'Eco-Agritech Belt',
    subtitle: 'Oakridge Bio-Farms · Creek Crossing & Redwood Silos',
    center: { x: -540, z: -120 },
    bounds: { minX: -880, maxX: -300, minZ: -460, maxZ: 220 },
    mapColor: '#2d5748',
    accentColor: '#4ade80',
    skyTintHex: MERIDIAN_DISTRICT_THEME.rural.skyTintHex,
    fogHex: MERIDIAN_DISTRICT_THEME.rural.fogHex,
    fogDensity: MERIDIAN_DISTRICT_THEME.rural.fogDensity,
    ambientWeather: 'rural',
    description:
      'Oakridge town square, Silver Creek steel bridge, green pastures, and bio-lime agritech silos outside the corporate ring.',
  },
  {
    id: 'mountain',
    name: 'Alpine Relay Peaks',
    subtitle: 'Northern Cryo-Array, Pass Tunnel & Crystal Falls',
    center: { x: 20, z: -620 },
    bounds: { minX: -560, maxX: 620, minZ: -940, maxZ: -300 },
    mapColor: '#364663',
    accentColor: '#9d4edd',
    skyTintHex: MERIDIAN_DISTRICT_THEME.mountain.skyTintHex,
    fogHex: MERIDIAN_DISTRICT_THEME.mountain.fogHex,
    fogDensity: MERIDIAN_DISTRICT_THEME.mountain.fogDensity,
    ambientWeather: 'alpine',
    description:
      'High alpine summits, illuminated mountain pass tunnel, cascading Crystal Falls, hidden cavern, and violet relay lookout.',
  },
  {
    id: 'desert',
    name: 'Solar Basin & Skyport',
    subtitle: 'PHONIX Skyport, Sunstone Outpost & Telemetry Array',
    center: { x: 520, z: 540 },
    bounds: { minX: 120, maxX: 900, minZ: 250, maxZ: 900 },
    mapColor: '#694a33',
    accentColor: '#ff7b00',
    skyTintHex: MERIDIAN_DISTRICT_THEME.desert.skyTintHex,
    fogHex: MERIDIAN_DISTRICT_THEME.desert.fogHex,
    fogDensity: MERIDIAN_DISTRICT_THEME.desert.fogDensity,
    ambientWeather: 'dust',
    description:
      'Sunstone canyons, PHONIX Skyport runway & ATC hub, solar radar dishes, red-rock arch, and hidden canyon oasis.',
  },
];

export const DISCOVERY_LOCATIONS: DiscoveryLocationDef[] = [
  // Region 1: Central Metropolis
  {
    id: 'loc-central-plaza',
    name: 'Meridian Core & KILLA Tower Plaza',
    regionId: 'central',
    category: 'city',
    x: 0,
    y: 0.4,
    z: 14,
    discoverRadius: 34,
    description: 'Heart of Meridian City beneath the 120-floor KILLA Inc. corporate monolith.',
  },
  {
    id: 'loc-central-hospital',
    name: 'KILLA Bio-Med General Hospital',
    regionId: 'central',
    category: 'facility',
    x: 158,
    y: 0.4,
    z: -148,
    discoverRadius: 36,
    description: 'High-tech regional biotech medical center with rooftop trauma helipad.',
  },
  {
    id: 'loc-central-garage',
    name: 'Lowell Sub-Level Vault',
    regionId: 'central',
    category: 'landmark',
    x: -148,
    y: -3.5,
    z: 48,
    discoverRadius: 24,
    description: 'Subterranean concrete vault and containment garage beneath Lowell Sector.',
  },
  {
    id: 'loc-central-spire',
    name: 'Apex Biolabs Observatory',
    regionId: 'central',
    category: 'hidden',
    x: -150,
    y: 62,
    z: -155,
    discoverRadius: 22,
    requiresSupernatural: 'flight',
    description: 'High-altitude skydeck overlooking KILLA Tower and every Meridian sector.',
  },
  {
    id: 'loc-central-metro',
    name: 'Meridian Central Maglev Station',
    regionId: 'central',
    category: 'facility',
    x: 100,
    y: 0.4,
    z: -42,
    discoverRadius: 26,
    description: 'Subterranean rail terminal linking Downtown Core, Skyport, Gridline, and Oakridge.',
  },
  {
    id: 'loc-halcyon-tower',
    name: 'Halcyon Tower',
    regionId: 'central',
    category: 'landmark',
    x: 258,
    y: 192,
    z: -48,
    discoverRadius: 48,
    requiresSupernatural: 'flight',
    description:
      'Second tallest skyscraper in Meridian City. Sleek 2030 glass curtain wall, rooftop helipad, gardens, holographic weather display, hanging window-washing rigs, and an adjacent upper-floor flying car lane.',
  },
  {
    id: 'loc-storm-drains',
    name: 'The Storm Drains',
    regionId: 'coastal',
    category: 'hidden',
    x: -318,
    y: 0.6,
    z: 422,
    discoverRadius: 34,
    description:
      'Huge concrete drainage tunnels opening onto the bay edge. Shallow murky water, rusted outflow pipes, hanging power cables, and dim yellow work lights.',
  },
  {
    id: 'loc-lowell-district',
    name: 'The Lowell District',
    regionId: 'central',
    category: 'landmark',
    x: -328,
    y: 1.0,
    z: 282,
    discoverRadius: 68,
    description:
      'An older, lived-in Meridian neighborhood divided into the Market, the Apartments, the Park, and Clocktower Square. Covered stalls, lanterns, laundry lines, holographic cafés, a community garden, and a monorail stop.',
  },
  {
    id: 'loc-lowell-clocktower',
    name: 'Lowell Clocktower',
    regionId: 'central',
    category: 'landmark',
    x: -328,
    y: 44,
    z: 282,
    discoverRadius: 34,
    description:
      'Old stone clocktower restored with modern glass atrium panels and illuminated clock faces, rising high above the Lowell rooftops at the heart of Clocktower Square.',
  },
  {
    id: 'loc-meridian-skyway',
    name: 'The Meridian Skyway',
    regionId: 'central',
    category: 'landmark',
    x: 38,
    y: 29,
    z: 328,
    discoverRadius: 56,
    description:
      'Twelve-lane elevated futuristic highway curving high above Meridian City with glowing holographic lane markers, overhead digital gantries, overhead flying car lanes, and a tunnel bored through a glass office skyscraper.',
  },
  {
    id: 'loc-skyway-bridge',
    name: 'Skyway Bridge',
    regionId: 'coastal',
    category: 'landmark',
    x: -495,
    y: 31,
    z: 588,
    discoverRadius: 68,
    description:
      'Sweeping long suspension bridge extending the Meridian Skyway across Sapphire Bay with towering illuminated pylons and glowing cyan suspension cables.',
  },
  {
    id: 'loc-mcpd-hq',
    name: 'MCPD Headquarters · Precinct 01',
    regionId: 'central',
    category: 'facility',
    x: -164,
    y: 0.4,
    z: 136,
    discoverRadius: 44,
    description:
      'Meridian City Police Department central command, 911 dispatch wall, detention cell block, sally port motor pool, and rooftop air-interceptor helipad.',
  },
  {
    id: 'loc-mcfd-hq',
    name: 'MCFD Headquarters · Station 01',
    regionId: 'central',
    category: 'facility',
    x: 180,
    y: 0.4,
    z: -236,
    discoverRadius: 42,
    description:
      'Meridian City Fire Department central station with 3-bay apparatus hall, fire pole, firefighter bunks, watch room, and rooftop Aero Fire VTOL helipad.',
  },
  {
    id: 'loc-mcfd-s2',
    name: 'MCFD Station 02 · Eastside',
    regionId: 'industrial',
    category: 'facility',
    x: 496,
    y: 0.4,
    z: 194,
    discoverRadius: 38,
    description:
      'Eastside firehouse with drive-through engine & heavy rescue tow bays, hose-drying tower, and industrial district 911 response crew.',
  },
  {
    id: 'loc-central-stock-exchange',
    name: 'Meridian Corporate Exchange',
    regionId: 'central',
    category: 'landmark',
    x: -176,
    y: 0.4,
    z: -252,
    discoverRadius: 34,
    description: 'Colonnaded financial exchange with live KILLA market holo-ticker ribbon.',
  },
  {
    id: 'loc-central-hotel',
    name: 'Grand Meridian Hotel',
    regionId: 'central',
    category: 'landmark',
    x: 44,
    y: 0.4,
    z: -190,
    discoverRadius: 32,
    description: 'Executive glass-and-navy corporate tower hotel with illuminated sky-canopy.',
  },
  {
    id: 'loc-phonix-airport',
    name: 'PHONIX Meridian Skyport',
    regionId: 'desert',
    category: 'facility',
    x: 125,
    y: 0.4,
    z: 650,
    discoverRadius: 68,
    description: '2-story international passenger terminal with security gates, FIDS board, lounges, jetbridges, runway 01/19, and live flights.',
  },

  // Region: Commercial District
  {
    id: 'loc-comm-galleria',
    name: 'West Galleria Grand Mall',
    regionId: 'commercial',
    category: 'city',
    x: -1045,
    y: 0.4,
    z: -75,
    discoverRadius: 56,
    description: 'Flagship multi-wing shopping center with atrium skylights, supermarket, and retail plaza.',
  },
  {
    id: 'loc-comm-cinema',
    name: 'Starlight Multiplex & Food Court',
    regionId: 'commercial',
    category: 'landmark',
    x: -1080,
    y: 0.4,
    z: 165,
    discoverRadius: 40,
    description: 'Neon-lit multi-screen cinema, dining pavilion, and sidewalk espresso terraces.',
  },
  {
    id: 'loc-comm-market',
    name: 'Mercer Open-Air Street Market',
    regionId: 'commercial',
    category: 'town',
    x: -1340,
    y: 0.4,
    z: 155,
    discoverRadius: 42,
    description: 'Vibrant canopy market square with produce stalls, cafe tables, and local boutiques.',
  },
  {
    id: 'loc-comm-rail',
    name: 'Commercial Galleria Station',
    regionId: 'commercial',
    category: 'facility',
    x: -1180,
    y: 0.4,
    z: -120,
    discoverRadius: 32,
    description: 'West express rail platform serving the Commercial District malls and markets.',
  },

  // Region: Residential Suburbs
  {
    id: 'loc-sub-school',
    name: 'Oakwood Bio-Tech Academy',
    regionId: 'suburbs',
    category: 'facility',
    x: 1310,
    y: 0.6,
    z: -125,
    discoverRadius: 44,
    description: 'Clean 2030 suburban campus with solar courtyard walkways, digital spire, and athletic track.',
  },
  {
    id: 'loc-sub-park',
    name: 'Brookside Park & Playground',
    regionId: 'suburbs',
    category: 'landmark',
    x: 1420,
    y: 0.6,
    z: 125,
    discoverRadius: 42,
    description: 'Neighborhood green with swings, slides, picnic tables, and shaded walking paths.',
  },
  {
    id: 'loc-sub-crescent',
    name: 'Maple Crescent Cul-de-Sac',
    regionId: 'suburbs',
    category: 'town',
    x: 1640,
    y: 0.8,
    z: -140,
    discoverRadius: 36,
    description: 'Quiet suburban crescent lined with two-story homes, picket fences, and gardens.',
  },
  {
    id: 'loc-sub-rail',
    name: 'Oakwood Suburbs Station',
    regionId: 'suburbs',
    category: 'facility',
    x: 1280,
    y: 0.5,
    z: 220,
    discoverRadius: 32,
    description: 'Commuter rail platform linking Residential Suburbs directly to Downtown Core.',
  },

  // Region 2: Industrial District
  {
    id: 'loc-ind-power',
    name: 'Gridline Power Station',
    regionId: 'industrial',
    category: 'facility',
    x: 440,
    y: 0.5,
    z: -165,
    discoverRadius: 42,
    requiresSupernatural: 'lightning',
    description: 'High-voltage substation with reactive capacitor banks.',
  },
  {
    id: 'loc-ind-railyard',
    name: 'East Freight Railyard',
    regionId: 'industrial',
    category: 'landmark',
    x: 520,
    y: 0.5,
    z: -42,
    discoverRadius: 38,
    description: 'Active rail freight corridor linking Central and Industrial.',
  },
  {
    id: 'loc-ind-shipping',
    name: 'Gantry Shipping Yard',
    regionId: 'industrial',
    category: 'facility',
    x: 560,
    y: 0.5,
    z: 135,
    discoverRadius: 44,
    description: 'Container terminal, cranes, and heavy construction yard.',
  },

  // Region 3: Coastal Region
  {
    id: 'loc-coast-harbor',
    name: 'Sapphire Harbor & Docks',
    regionId: 'coastal',
    category: 'town',
    x: -395,
    y: 1.5,
    z: 535,
    discoverRadius: 44,
    description: 'Busy shipping pier, docked vessels, and waterfront dining.',
  },
  {
    id: 'loc-coast-beach',
    name: 'Crescent Beachfront Resorts',
    regionId: 'coastal',
    category: 'landmark',
    x: -555,
    y: 1.5,
    z: 460,
    discoverRadius: 42,
    description: 'Golden bay shoreline, hotels, and coastal villas.',
  },
  {
    id: 'loc-coast-lighthouse',
    name: 'Beacon Point Cliff Lighthouse',
    regionId: 'coastal',
    category: 'hidden',
    x: -735,
    y: 16,
    z: 545,
    discoverRadius: 32,
    requiresSupernatural: 'flight',
    description: 'Cliffside maritime beacon overlooking the open sea.',
  },

  // Region 4: Rural Countryside
  {
    id: 'loc-rural-oakridge',
    name: 'Oakridge Agritech Plaza',
    regionId: 'rural',
    category: 'town',
    x: -545,
    y: 1.0,
    z: -85,
    discoverRadius: 42,
    description: 'Greenbelt civic square with community hydroponic hall and modular cottages.',
  },
  {
    id: 'loc-rural-bridge',
    name: 'Silver Creek Steel Bridge',
    regionId: 'rural',
    category: 'landmark',
    x: -420,
    y: 1.2,
    z: 0,
    discoverRadius: 32,
    description: 'Lit truss span over Silver Creek linking outer grid roads to the bio-farms.',
  },
  {
    id: 'loc-rural-homestead',
    name: 'Redwood Valley Bio-Farm',
    regionId: 'rural',
    category: 'landmark',
    x: -690,
    y: 2.5,
    z: -245,
    discoverRadius: 40,
    description: 'Automated solar barn, bio-lime storage silos, wind turbine, and sensor pastures.',
  },

  // Region 5: Mountain & Wilderness
  {
    id: 'loc-mtn-tunnel',
    name: 'North Pass Tunnel Portal',
    regionId: 'mountain',
    category: 'landmark',
    x: 0,
    y: 2.0,
    z: -460,
    discoverRadius: 34,
    description: 'Highway rock tunnel leading into the northern alpine valley.',
  },
  {
    id: 'loc-mtn-waterfall',
    name: 'Crystal Falls & Basin',
    regionId: 'mountain',
    category: 'landmark',
    x: 185,
    y: 12,
    z: -655,
    discoverRadius: 42,
    description: 'Cascading mountain waterfall and alpine river pool.',
  },
  {
    id: 'loc-mtn-cave',
    name: 'Hollow Peak Cavern',
    regionId: 'mountain',
    category: 'hidden',
    x: -145,
    y: 9,
    z: -600,
    discoverRadius: 26,
    requiresSupernatural: 'telekinesis',
    description: 'Natural rock cave with a boulder-sealed inner chamber.',
  },
  {
    id: 'loc-mtn-summit',
    name: 'Eagle Crest Relay Watchtower',
    regionId: 'mountain',
    category: 'hidden',
    x: -245,
    y: 44,
    z: -745,
    discoverRadius: 32,
    requiresSupernatural: 'flight',
    description: 'High-altitude alpine telemetry lookout perched on the western crest.',
  },

  // Region 6: Solar Basin & Skyport
  {
    id: 'loc-desert-outpost',
    name: 'Sunstone Charging Outpost',
    regionId: 'desert',
    category: 'town',
    x: 475,
    y: 1.5,
    z: 530,
    discoverRadius: 42,
    description: 'Solar highway fast-charge depot, synth-diner, and canyon transit hub.',
  },
  {
    id: 'loc-desert-radar',
    name: 'Arid Basin Radar Array',
    regionId: 'desert',
    category: 'facility',
    x: 695,
    y: 3.0,
    z: 675,
    discoverRadius: 40,
    requiresSupernatural: 'lightning',
    description: 'Remote orbital telemetry dishes and solar-grid capacitor terminal.',
  },
  {
    id: 'loc-desert-oasis',
    name: 'Hidden Canyon Oasis',
    regionId: 'desert',
    category: 'hidden',
    x: 365,
    y: 0.5,
    z: 755,
    discoverRadius: 30,
    description: 'Secluded geothermal canyon spring behind red sandstone mesas.',
  },
  {
    id: 'loc-the-vault',
    name: 'THE VAULT (Sublevels -10 to -30)',
    regionId: 'central',
    category: 'hidden',
    x: -26,
    y: -18,
    z: -165,
    discoverRadius: 16,
    description:
      'Sealed 20-level underground research vault beneath KILLA Tower & Campus (400×400 reserved volume). Entered via the KILLA Tower Service Annex freight elevator.',
  },
  {
    id: 'loc-service-annex',
    name: 'KILLA Tower Service Annex',
    regionId: 'central',
    category: 'facility',
    x: -26,
    y: 0.28,
    z: -165,
    discoverRadius: 28,
    description:
      'Windowless concrete and steel loading annex on KILLA Campus with guarded gate, truck bay, security desk, and the freight elevator to Sublevels -10 to -30.',
  },
  {
    id: 'loc-campus-annex-roof',
    name: 'CAMPUS ANNEX ROOF',
    regionId: 'central',
    category: 'landmark',
    x: -68,
    y: 32.0,
    z: -166,
    discoverRadius: 42,
    description:
      'Wide mid-rise KILLA Campus rooftop (~74×74m) overlooking KILLA Tower with helipad, antenna mast, water tanks, and the locked Ascent Shaft elevator housing.',
  },
  {
    id: 'loc-arena-service-tunnel',
    name: 'Arena Service Tunnel',
    regionId: 'central',
    category: 'hidden',
    x: -62,
    y: -25.0,
    z: -240,
    discoverRadius: 18,
    description:
      'Sealed underground maintenance tunnel connecting the stage shaft beneath Meridian Arena to THE VAULT Sublevel -16.',
  },
  {
    id: 'loc-ascent-shaft',
    name: 'The Ascent Shaft',
    regionId: 'central',
    category: 'hidden',
    x: -68,
    y: 32.0,
    z: -166,
    discoverRadius: 14,
    description:
      'Vertical elevator shaft rising from Hollow\'s Chamber (Sublevel -30) to the locked rooftop housing on CAMPUS ANNEX ROOF.',
  },
  {
    id: 'loc-stratosphere',
    name: 'The Stratosphere',
    regionId: 'central',
    category: 'hidden',
    x: 0,
    y: 520.0,
    z: 0,
    discoverRadius: 240,
    requiresSupernatural: 'flight',
    description:
      'Upper altitude band above the storm and cloud layers (360m–790m). Near-black starfield, thin air, glowing horizon band, curved Earth arc, and Meridian reduced to lights below.',
  },
];

export const SHARD_SPAWNS: ShardSpawnDef[] = [
  {
    id: 'shard-central-roof',
    regionId: 'central',
    name: 'Apex Observatory Data-Node',
    kind: 'killa_node',
    x: -150,
    y: 63.5,
    z: -155,
    requiresNote: 'Flight',
    intelNote: 'GENESIS atmospheric phase-2 dispersion logs encrypted in executive spire cache.',
  },
  {
    id: 'shard-central-garage',
    regionId: 'central',
    name: 'Lowell Vault Resistance Terminal',
    kind: 'resistance_terminal',
    x: -156,
    y: -2.6,
    z: 62,
    intelNote: 'Lowell dead-drop tracking underground KILLA drone sweeps and Vault power surges.',
  },
  {
    id: 'shard-central-hosp',
    regionId: 'central',
    name: 'Bio-Med Helipad Data-Node',
    kind: 'killa_node',
    x: 158,
    y: 20.5,
    z: -148,
    requiresNote: 'Flight',
    intelNote: 'Bio-Med air-trauma ledger flagging Subject PHONIX anomalous cellular recovery.',
  },
  {
    id: 'shard-ind-power',
    regionId: 'industrial',
    name: 'Gridline Fusion Data-Node',
    kind: 'killa_node',
    x: 442,
    y: 1.6,
    z: -178,
    requiresNote: 'Lightning',
    intelNote: 'Substation telemetry diverting 38% peak city load to KILLA Tower sub-levels.',
  },
  {
    id: 'shard-ind-crane',
    regionId: 'industrial',
    name: 'Gantry Crown Relay Node',
    kind: 'killa_node',
    x: 560,
    y: 21.5,
    z: 138,
    requiresNote: 'Flight',
    intelNote: 'Automated container manifest routing sealed Vault crates to Meridian Harbor.',
  },
  {
    id: 'shard-coast-pier',
    regionId: 'coastal',
    name: 'Harbor Pier Resistance Terminal',
    kind: 'resistance_terminal',
    x: -395,
    y: 2.5,
    z: 638,
    intelNote: 'Dockworker relay logging unscheduled autonomous cargo ships docking after midnight.',
  },
  {
    id: 'shard-coast-light',
    regionId: 'coastal',
    name: 'Beacon Cliff Telemetry Node',
    kind: 'killa_node',
    x: -735,
    y: 39.2,
    z: 545,
    requiresNote: 'Flight',
    intelNote: 'Coastal transponder spoofing offshore KILLA biotech barge coordinates.',
  },
  {
    id: 'shard-rural-windmill',
    regionId: 'rural',
    name: 'Redwood Silo Resistance Terminal',
    kind: 'resistance_terminal',
    x: -690,
    y: 15.8,
    z: -268,
    requiresNote: 'Flight',
    intelNote: 'Off-grid mesh node rebroadcasting uncensored surface bulletins beyond KILLA firewalls.',
  },
  {
    id: 'shard-rural-bridge',
    regionId: 'rural',
    name: 'Silver Creek Resistance Terminal',
    kind: 'resistance_terminal',
    x: -420,
    y: 7.4,
    z: 0,
    intelNote: 'Low-band bridge sensor tracking KILLA security patrols crossing the western ring.',
  },
  {
    id: 'shard-mtn-cave',
    regionId: 'mountain',
    name: 'Hollow Cavern Resistance Cache',
    kind: 'resistance_terminal',
    x: -145,
    y: 9.2,
    z: -618,
    requiresNote: 'Telekinesis',
    intelNote: 'EMP-shielded resistance server archive sealed behind granite falloff boulders.',
  },
  {
    id: 'shard-mtn-summit',
    regionId: 'mountain',
    name: 'Eagle Crest Relay Data-Node',
    kind: 'killa_node',
    x: -245,
    y: 50.5,
    z: -745,
    requiresNote: 'Flight',
    intelNote: 'Alpine satellite uplink synchronizing GENESIS biometric tags over Downtown Core.',
  },
  {
    id: 'shard-mtn-falls',
    regionId: 'mountain',
    name: 'Crystal Falls Hydro Terminal',
    kind: 'resistance_terminal',
    x: 196,
    y: 23.0,
    z: -680,
    requiresNote: 'Flight',
    intelNote: 'Environmental assay terminal screening alpine runoff for trace synthetic reagents.',
  },
  {
    id: 'shard-desert-arch',
    regionId: 'desert',
    name: 'Mesa Arch Relay Data-Node',
    kind: 'killa_node',
    x: 645,
    y: 24.5,
    z: 435,
    requiresNote: 'Flight',
    intelNote: 'Restricted VTOL corridor transponder linked directly to KILLA Tower helipads.',
  },
  {
    id: 'shard-desert-oasis',
    regionId: 'desert',
    name: 'Canyon Oasis Resistance Terminal',
    kind: 'resistance_terminal',
    x: 365,
    y: 1.6,
    z: 755,
    intelNote: 'Solar waypoint terminal used by surface couriers moving intel out of the Basin.',
  },
  {
    id: 'shard-desert-radar',
    regionId: 'desert',
    name: 'Arid Radar Telemetry Node',
    kind: 'killa_node',
    x: 702,
    y: 10.0,
    z: 682,
    requiresNote: 'Lightning',
    intelNote: 'Phased-array telemetry sweeping the desert airspace for rogue flight signatures.',
  },
  {
    id: 'shard-central-exchange',
    regionId: 'central',
    name: 'Corporate Exchange Data-Node',
    kind: 'killa_node',
    x: -176,
    y: 20.5,
    z: -252,
    requiresNote: 'Flight',
    intelNote: 'Encrypted ledger revealing emergency KILLA Defense & Biotech capital transfers.',
  },
  {
    id: 'shard-comm-galleria',
    regionId: 'commercial',
    name: 'West Galleria Holo-Core Node',
    kind: 'killa_node',
    x: -1140,
    y: 18.5,
    z: -20,
    requiresNote: 'Flight',
    intelNote: 'Holo-broadcast router feeding KILLA civic compliance feeds to 400 mall screens.',
  },
  {
    id: 'shard-sub-school',
    regionId: 'suburbs',
    name: 'Oakwood Academy Resistance Terminal',
    kind: 'resistance_terminal',
    x: 1310,
    y: 16.5,
    z: -125,
    requiresNote: 'Flight',
    intelNote: 'Archived pre-2030 Meridian transit blueprints stored inside rooftop bell housing.',
  },
];

export function getRegionAtPosition(x: number, z: number): RegionDefinition {
  // Exact priority order: check inner central first, then specialized regions
  for (let i = 0; i < REGION_DEFINITIONS.length; i++) {
    const r = REGION_DEFINITIONS[i];
    if (
      x >= r.bounds.minX &&
      x <= r.bounds.maxX &&
      z >= r.bounds.minZ &&
      z <= r.bounds.maxZ
    ) {
      return r;
    }
  }
  // Fallback to nearest region center
  let best = REGION_DEFINITIONS[0];
  let bestDistSq = Infinity;
  for (let i = 0; i < REGION_DEFINITIONS.length; i++) {
    const r = REGION_DEFINITIONS[i];
    const dSq = (x - r.center.x) ** 2 + (z - r.center.z) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = r;
    }
  }
  return best;
}
