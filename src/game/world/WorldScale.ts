/**
 * Single authoritative world-scale definition for PHONIX.
 * Scale invariant: 1 Three.js world unit = 1.0 meter.
 */
export const WORLD_SCALE = 1.0 as const;

export const HUMAN_SCALE = {
  npcHeight: 1.75,
  playerHeight: 1.78,
  eyeHeight: 1.62,
  shoulderWidth: 0.46,
  doorwayHeight: 2.35,
  doorwayWidth: 1.3,
  storyHeight: 3.4,
} as const;

export interface VehicleDimensionSpec {
  readonly length: number;
  readonly width: number;
  readonly height: number;
  readonly wheelRadius: number;
}

export const VEHICLE_DIMENSIONS = {
  sedan: { length: 4.5, width: 1.9, height: 1.44, wheelRadius: 0.33 },
  compact: { length: 3.35, width: 1.72, height: 1.46, wheelRadius: 0.29 },
  coupe: { length: 4.25, width: 1.88, height: 1.34, wheelRadius: 0.33 },
  taxi: { length: 4.55, width: 1.92, height: 1.54, wheelRadius: 0.33 },
  suv: { length: 4.75, width: 2.02, height: 1.74, wheelRadius: 0.38 },
  pickup: { length: 5.35, width: 2.08, height: 1.88, wheelRadius: 0.4 },
  van: { length: 5.2, width: 2.08, height: 2.22, wheelRadius: 0.38 },
  delivery_pod: { length: 2.75, width: 1.28, height: 1.42, wheelRadius: 0.24 },
  street_cleaner: { length: 2.65, width: 1.52, height: 1.38, wheelRadius: 0.24 },
  motorbike: { length: 2.25, width: 0.78, height: 1.15, wheelRadius: 0.3 },
  hover_scooter: { length: 1.82, width: 0.68, height: 1.12, wheelRadius: 0.16 },
  police: { length: 4.65, width: 1.94, height: 1.54, wheelRadius: 0.34 },
  killa_security: { length: 4.72, width: 1.96, height: 1.58, wheelRadius: 0.35 },
  ambulance: { length: 5.8, width: 2.18, height: 2.48, wheelRadius: 0.4 },
  truck: { length: 7.4, width: 2.48, height: 3.1, wheelRadius: 0.48 },
  sanitation_truck: { length: 7.85, width: 2.5, height: 3.12, wheelRadius: 0.48 },
  firetruck: { length: 8.6, width: 2.52, height: 3.18, wheelRadius: 0.48 },
  tow_rescue: { length: 7.2, width: 2.36, height: 2.75, wheelRadius: 0.44 },
  bus: { length: 12.0, width: 2.55, height: 3.05, wheelRadius: 0.48 },
  tramCar: { length: 20.0, width: 2.9, height: 3.55, wheelRadius: 0.42 },
  trainCar: { length: 20.0, width: 3.05, height: 3.9, wheelRadius: 0.48 },
  smallPlane: { length: 8.4, width: 10.6, height: 2.7, wheelRadius: 0.28 },
  passengerJet: { length: 46.0, width: 44.0, height: 13.5, wheelRadius: 0.65 },
  helicopter: { length: 12.6, width: 11.2, height: 3.4, wheelRadius: 0.25 },
} as const satisfies Record<string, VehicleDimensionSpec>;

export const TRANSIT_SCALE = {
  trainCarsMin: 4,
  trainCarsMax: 8,
  tramCarsDefault: 4,
  railGaugeMeters: 1.435,
  platformHeightMeters: 1.05,
  platformWidthMeters: 4.5,
  busStopShelterLength: 4.4,
  busStopShelterDepth: 1.7,
  stairStepHeight: 0.18,
  stairStepDepth: 0.3,
  airportRunwayWidth: 45.0,
  airportRunwayLength: 420.0,
} as const;

export const INFRASTRUCTURE_SCALE = {
  laneWidth: 3.5,
  highwayShoulderWidth: 1.1,
  avenueShoulderWidth: 0.45,
  sidewalkWidth: 2.0,
  sidewalkHeight: 0.14,
  curbWidth: 0.24,
  curbHeight: 0.16,
  avenueMedianWidth: 0.7,
  highwayMedianWidth: 1.4,
  crosswalkStripeWidth: 0.65,
  crosswalkStripeSpacing: 1.55,
  crosswalkDepth: 3.2,
  stopBarThickness: 0.44,
  stopBarInsetFromCrosswalk: 1.5,
  signalClearanceHeight: 5.5,
  streetlightSpacing: 38.0,
  streetlightHeight: 6.2,
  guardrailHeight: 0.72,
} as const;

export type RoadCategory =
  | 'street'
  | 'residential'
  | 'commercial'
  | 'service'
  | 'avenue'
  | 'highway'
  | 'ramp'
  | 'roundabout'
  | 'dirt';

export interface RoadCategorySpec {
  readonly roadType: RoadCategory;
  readonly defaultLanesPerDir: number;
  readonly laneWidth: number;
  readonly medianWidth: number;
  readonly shoulderWidth: number;
  readonly sidewalkWidth: number;
  readonly speedLimitMs: number;
  readonly surface: 'asphalt' | 'dirt';
}

export const ROAD_CATEGORY_SPECS: Record<RoadCategory, RoadCategorySpec> = {
  street: {
    roadType: 'street',
    defaultLanesPerDir: 1,
    laneWidth: INFRASTRUCTURE_SCALE.laneWidth,
    medianWidth: 0,
    shoulderWidth: 0.35,
    sidewalkWidth: INFRASTRUCTURE_SCALE.sidewalkWidth,
    speedLimitMs: 11.1, // 40 km/h
    surface: 'asphalt',
  },
  residential: {
    roadType: 'residential',
    defaultLanesPerDir: 1,
    laneWidth: 3.2,
    medianWidth: 0,
    shoulderWidth: 0.28,
    sidewalkWidth: 1.8,
    speedLimitMs: 9.7, // 35 km/h
    surface: 'asphalt',
  },
  commercial: {
    roadType: 'commercial',
    defaultLanesPerDir: 1,
    laneWidth: 3.4,
    medianWidth: 0,
    shoulderWidth: 0.4,
    sidewalkWidth: 2.2,
    speedLimitMs: 11.1, // 40 km/h
    surface: 'asphalt',
  },
  service: {
    roadType: 'service',
    defaultLanesPerDir: 1,
    laneWidth: 3.1,
    medianWidth: 0,
    shoulderWidth: 0.3,
    sidewalkWidth: 0,
    speedLimitMs: 8.3, // 30 km/h
    surface: 'asphalt',
  },
  avenue: {
    roadType: 'avenue',
    defaultLanesPerDir: 2,
    laneWidth: INFRASTRUCTURE_SCALE.laneWidth,
    medianWidth: INFRASTRUCTURE_SCALE.avenueMedianWidth,
    shoulderWidth: INFRASTRUCTURE_SCALE.avenueShoulderWidth,
    sidewalkWidth: INFRASTRUCTURE_SCALE.sidewalkWidth,
    speedLimitMs: 15.3, // 55 km/h
    surface: 'asphalt',
  },
  highway: {
    roadType: 'highway',
    defaultLanesPerDir: 3,
    laneWidth: INFRASTRUCTURE_SCALE.laneWidth,
    medianWidth: INFRASTRUCTURE_SCALE.highwayMedianWidth,
    shoulderWidth: INFRASTRUCTURE_SCALE.highwayShoulderWidth,
    sidewalkWidth: 0,
    speedLimitMs: 27.8, // 100 km/h
    surface: 'asphalt',
  },
  ramp: {
    roadType: 'ramp',
    defaultLanesPerDir: 1,
    laneWidth: INFRASTRUCTURE_SCALE.laneWidth + 0.35,
    medianWidth: 0,
    shoulderWidth: 0.75,
    sidewalkWidth: 0,
    speedLimitMs: 16.7, // 60 km/h
    surface: 'asphalt',
  },
  roundabout: {
    roadType: 'roundabout',
    defaultLanesPerDir: 2,
    laneWidth: INFRASTRUCTURE_SCALE.laneWidth + 0.25,
    medianWidth: 0,
    shoulderWidth: 0.5,
    sidewalkWidth: INFRASTRUCTURE_SCALE.sidewalkWidth,
    speedLimitMs: 11.1, // 40 km/h
    surface: 'asphalt',
  },
  dirt: {
    roadType: 'dirt',
    defaultLanesPerDir: 1,
    laneWidth: 3.6,
    medianWidth: 0,
    shoulderWidth: 0.4,
    sidewalkWidth: 0,
    speedLimitMs: 11.1,
    surface: 'dirt',
  },
};

export function computeRoadCarriagewayWidth(
  lanesPerDir: number,
  laneWidth: number,
  medianWidth: number,
  shoulderWidth: number,
  oneWay = false,
): number {
  const dirMultiplier = oneWay ? 1 : 2;
  const activeMedian = oneWay ? 0 : medianWidth;
  return lanesPerDir * dirMultiplier * laneWidth + activeMedian + shoulderWidth * 2;
}

export const SIGNAL_CYCLE_TIMINGS = {
  greenDuration: 11.0,
  yellowDuration: 2.6,
  allRedDuration: 1.2,
} as const;
