import type {
  CameraComfortSettings,
  CameraFollowStrength,
  CameraShakeLevel,
} from '../types';
import type { VehicleModelKind } from '../world/VehicleModels';

/**
 * Single source of truth for every gameplay chase-camera tuning number.
 * Zero allocations happen when reading from these frozen config records.
 */

export type CameraVehicleClassKey =
  | VehicleModelKind
  | 'transit_bus'
  | 'transit_train'
  | 'transit_jet'
  | 'transit_helicopter';

export interface VehicleCameraClassConfig {
  /** Auto-follow yaw spring stiffness (1/s). Heavy classes lower, light faster. */
  yawStiffness: number;
  /** Default follow distance behind target (meters). */
  baseDistance: number;
  /** Multiplier for the Wide camera preset. */
  wideDistanceMult: number;
  /** Vertical pivot offset above target origin (meters). */
  verticalOffset: number;
  /** Slight downward camera pitch offset (radians) at high speed. */
  speedDropMax: number;
  /** Additional pull-back distance at max speed (meters). */
  speedPullBackMax: number;
  /** Reference speed for speed effects (m/s). */
  refMaxSpeed: number;
  /** Maximum speed-driven FOV increase (degrees). */
  maxFovBoost: number;
  /** Extra FOV increase while boosting (degrees). */
  boostFovExtra: number;
  /** Steering-input corner look-ahead yaw gain (radians). */
  lookAheadSteerGain: number;
  /** Lateral-velocity corner look-ahead gain. */
  lookAheadVelGain: number;
  /** Hard cap on combined look-ahead offset (radians). */
  maxLookAheadRad: number;
  /** Fraction of slip angle blended toward velocity direction during drift/slide. */
  driftBlendFactor: number;
  /** Hard cap on drift yaw blend angle (radians). */
  maxDriftAngleRad: number;
  /** Subtle trailing distance lag at speed (meters). */
  lagGain: number;
  /** Roll lean factor when Camera Roll With Bank is enabled. */
  bankRollGain: number;
  /** Maximum roll angle for this vehicle class (radians). */
  maxBankRollRad: number;
}

export const CAMERA_RECENTRE_BINDING_LABEL = 'Middle Mouse';

export const DEFAULT_CAMERA_COMFORT: CameraComfortSettings = {
  followStrength: 'normal',
  fovEffects: true,
  shakeLevel: 'normal',
  rollWithBank: false,
  autoFollowOnFoot: false,
  recentreDelaySec: 1.5,
  lookAhead: true,
  reducedMotion: false,
};

export const REDUCED_MOTION_CAMERA_PRESET: CameraComfortSettings = {
  followStrength: 'low',
  fovEffects: false,
  shakeLevel: 'off',
  rollWithBank: false,
  autoFollowOnFoot: false,
  recentreDelaySec: 2.0,
  lookAhead: false,
  reducedMotion: true,
};

export const FOLLOW_STRENGTH_MULT: Record<CameraFollowStrength, number> = {
  off: 0,
  low: 0.45,
  normal: 1.0,
  high: 1.65,
};

export const SHAKE_LEVEL_MULT: Record<CameraShakeLevel, number> = {
  off: 0,
  low: 0.42,
  normal: 1.0,
};

export const CAMERA_BALANCE = {
  limits: {
    minPitch: -0.95, // Looking steeply upward during 3D flight
    maxPitch: 1.18, // Looking down from above
    minDistance: 3.4,
    maxDistance: 13.5,
    vehicleMinDistance: 4.0,
    vehicleMaxDistance: 22.0,
    indoorMaxDistance: 2.85,
    horizonRollMaxRad: 0.16, // Hard safety clamp so horizon never flips
    flippedUpDotThreshold: 0.35, // Treat vehicle as flipped/upside-down below this
  },
  fov: {
    base: 62,
    sprint: 69,
    fastFlight: 76,
    flightBoostExtra: 6.5,
    flashWarp: 88,
    customize: 48,
    cutsceneDefault: 50,
    dampRate: 7.0,
    flashDampRate: 18.0,
    maxTotalFov: 92,
  },
  input: {
    mouseSensBase: 0.0028,
    touchSensBase: 0.0044,
    wheelStep: 0.0045,
    clickMoveThresholdPx: 6,
    minActivityDelta: 0.0005,
  },
  framing: {
    outdoorShoulderOffset: 0.36,
    outdoorVerticalOffset: 1.48,
    indoorShoulderOffset: 0.22,
    indoorVerticalOffset: 1.42,
    pivotDampXZ: 16,
    pivotDampY: 14,
    vehiclePivotDampXZ: 14,
    vehiclePivotDampY: 11,
    lookAtOffsetY: 0.08,
    customizeShoulderMin: 0.24,
    customizeShoulderMax: 0.72,
    customizeVerticalMin: 1.52,
    customizeVerticalMax: 0.96,
    customizeZoomMin: 1.4,
    customizeZoomSpan: 3.4,
  },
  override: {
    defaultRecentreDelaySec: 1.5,
    minRecentreDelaySec: 0.4,
    maxRecentreDelaySec: 5.0,
    highSpeedThresholdMs: 16.0,
    highSpeedFollowBoost: 1.55,
    maxAutoTurnRateRadSec: 2.9,
    manualRecentreSpeedRadSec: 7.5,
    manualRecentrePitchDamp: 10.0,
    manualRecentreDoneRad: 0.018,
  },
  blend: {
    cutsceneOutDurationSec: 0.62,
    enterExitDurationSec: 0.38,
    cutsceneInDamp: 8.5,
    modeSwitchDistDamp: 8.0,
  },
  collision: {
    padding: 0.34,
    minSafeDistance: 0.85,
    pullInDamp: 26,
    easeOutDamp: 9,
    groundClearance: 0.38,
    ceilingProbeHeight: 2.2,
    ceilingMinClearance: 0.32,
    waterLevelY: 0.0,
    waterClearance: 0.55,
    skipRaycastRideDistance: 18,
  },
  shake: {
    maxIntensity: 0.45,
    dampRate: 14,
    cutsceneDampRate: 10,
    flightBoostShake: 0.018,
    flashWarpShake: 0.18,
    verticalScale: 0.82,
  },
  foot: {
    autoFollowYawStiffness: 1.85,
    minMoveSpeedMs: 1.1,
    forwardDotMin: 0.35,
    maxTurnRateRadSec: 1.4,
    defaultPitch: 0.28,
    defaultDistance: 6.2,
    indoorPitch: 0.24,
  },
  flight: {
    yawStiffness: 2.2,
    boostFollowMult: 1.55,
    hoverBrakeSpeedMs: 2.2,
    hoverBrakeRelaxMult: 0.14,
    boostPullBackMax: 1.4,
    diveVelYThreshold: -3.5,
    divePitchGain: 0.52,
    maxDivePitchRad: 0.78,
    divePitchDamp: 4.5,
    bankRollGain: 0.26,
    maxBankRollRad: 0.12,
    bankDamp: 6.5,
  },
  reverse: {
    speedThresholdMs: -0.6,
    yawFollowMult: 0.0, // Do not spin camera behind rear when reversing
    pullBackExtra: 0.65,
  },
  debug: {
    vectorLength: 4.8,
    rayCheckOpacity: 0.9,
  },
} as const;

const HEAVY_CLASS_BASE: VehicleCameraClassConfig = {
  yawStiffness: 1.9,
  baseDistance: 11.4,
  wideDistanceMult: 1.38,
  verticalOffset: 2.15,
  speedDropMax: 0.055,
  speedPullBackMax: 1.8,
  refMaxSpeed: 22,
  maxFovBoost: 6,
  boostFovExtra: 3.5,
  lookAheadSteerGain: 0.12,
  lookAheadVelGain: 0.08,
  maxLookAheadRad: 0.16,
  driftBlendFactor: 0.25,
  maxDriftAngleRad: 0.16,
  lagGain: 0.045,
  bankRollGain: 0.06,
  maxBankRollRad: 0.04,
};

const MID_CLASS_BASE: VehicleCameraClassConfig = {
  yawStiffness: 3.6,
  baseDistance: 7.4,
  wideDistanceMult: 1.38,
  verticalOffset: 1.25,
  speedDropMax: 0.085,
  speedPullBackMax: 1.35,
  refMaxSpeed: 30,
  maxFovBoost: 9,
  boostFovExtra: 5.0,
  lookAheadSteerGain: 0.19,
  lookAheadVelGain: 0.12,
  maxLookAheadRad: 0.24,
  driftBlendFactor: 0.36,
  maxDriftAngleRad: 0.26,
  lagGain: 0.036,
  bankRollGain: 0.14,
  maxBankRollRad: 0.07,
};

const SPORT_CLASS_BASE: VehicleCameraClassConfig = {
  yawStiffness: 4.8,
  baseDistance: 6.8,
  wideDistanceMult: 1.38,
  verticalOffset: 1.05,
  speedDropMax: 0.105,
  speedPullBackMax: 1.2,
  refMaxSpeed: 36,
  maxFovBoost: 12,
  boostFovExtra: 6.5,
  lookAheadSteerGain: 0.23,
  lookAheadVelGain: 0.15,
  maxLookAheadRad: 0.3,
  driftBlendFactor: 0.42,
  maxDriftAngleRad: 0.32,
  lagGain: 0.03,
  bankRollGain: 0.2,
  maxBankRollRad: 0.095,
};

const BIKE_CLASS_BASE: VehicleCameraClassConfig = {
  yawStiffness: 6.0,
  baseDistance: 5.6,
  wideDistanceMult: 1.36,
  verticalOffset: 1.15,
  speedDropMax: 0.11,
  speedPullBackMax: 1.0,
  refMaxSpeed: 38,
  maxFovBoost: 13.5,
  boostFovExtra: 7.0,
  lookAheadSteerGain: 0.26,
  lookAheadVelGain: 0.16,
  maxLookAheadRad: 0.32,
  driftBlendFactor: 0.45,
  maxDriftAngleRad: 0.3,
  lagGain: 0.025,
  bankRollGain: 0.26,
  maxBankRollRad: 0.13,
};

export const VEHICLE_CAMERA_CONFIG_BY_CLASS: Record<
  CameraVehicleClassKey,
  VehicleCameraClassConfig
> = {
  // Light & agile
  hover_scooter: {
    ...BIKE_CLASS_BASE,
    yawStiffness: 6.4,
    baseDistance: 5.2,
    refMaxSpeed: 28,
    maxFovBoost: 10.5,
  },
  motorbike: BIKE_CLASS_BASE,
  delivery_pod: {
    ...MID_CLASS_BASE,
    yawStiffness: 4.9,
    baseDistance: 5.8,
    refMaxSpeed: 20,
    maxFovBoost: 6,
  },
  compact: {
    ...SPORT_CLASS_BASE,
    yawStiffness: 4.4,
    baseDistance: 6.4,
    refMaxSpeed: 30,
    maxFovBoost: 9.5,
  },

  // Sport & response
  coupe: SPORT_CLASS_BASE,
  police: {
    ...SPORT_CLASS_BASE,
    yawStiffness: 4.7,
    baseDistance: 7.1,
  },
  killa_security: {
    ...SPORT_CLASS_BASE,
    yawStiffness: 4.5,
    baseDistance: 7.3,
  },

  // Standard passenger & utility
  sedan: MID_CLASS_BASE,
  taxi: MID_CLASS_BASE,
  suv: {
    ...MID_CLASS_BASE,
    yawStiffness: 3.1,
    baseDistance: 8.1,
    verticalOffset: 1.48,
    maxBankRollRad: 0.055,
  },
  pickup: {
    ...MID_CLASS_BASE,
    yawStiffness: 2.95,
    baseDistance: 8.4,
    verticalOffset: 1.5,
    maxBankRollRad: 0.055,
  },
  ambulance: {
    ...MID_CLASS_BASE,
    yawStiffness: 2.8,
    baseDistance: 9.1,
    verticalOffset: 1.72,
  },
  van: {
    ...MID_CLASS_BASE,
    yawStiffness: 2.7,
    baseDistance: 8.9,
    verticalOffset: 1.65,
  },
  tow_rescue: {
    ...HEAVY_CLASS_BASE,
    yawStiffness: 2.45,
    baseDistance: 9.8,
    verticalOffset: 1.85,
  },
  street_cleaner: {
    ...MID_CLASS_BASE,
    yawStiffness: 2.6,
    baseDistance: 7.8,
    refMaxSpeed: 16,
    maxFovBoost: 4.5,
  },

  // Heavy commercial & transit
  firetruck: {
    ...HEAVY_CLASS_BASE,
    yawStiffness: 2.05,
    baseDistance: 11.8,
    verticalOffset: 2.25,
  },
  truck: {
    ...HEAVY_CLASS_BASE,
    yawStiffness: 1.95,
    baseDistance: 12.2,
    verticalOffset: 2.3,
  },
  sanitation_truck: {
    ...HEAVY_CLASS_BASE,
    yawStiffness: 1.85,
    baseDistance: 11.6,
    verticalOffset: 2.2,
  },
  bus: {
    ...HEAVY_CLASS_BASE,
    yawStiffness: 1.7,
    baseDistance: 13.0,
    verticalOffset: 2.4,
  },
  transit_bus: {
    ...HEAVY_CLASS_BASE,
    yawStiffness: 1.65,
    baseDistance: 13.2,
    verticalOffset: 2.45,
  },
  transit_train: {
    ...HEAVY_CLASS_BASE,
    yawStiffness: 1.35,
    baseDistance: 15.5,
    verticalOffset: 2.6,
    lookAheadSteerGain: 0,
    lookAheadVelGain: 0,
    maxLookAheadRad: 0,
  },
  transit_jet: {
    ...HEAVY_CLASS_BASE,
    yawStiffness: 1.8,
    baseDistance: 20.0,
    verticalOffset: 3.4,
    refMaxSpeed: 80,
    maxFovBoost: 12,
    bankRollGain: 0.22,
    maxBankRollRad: 0.14,
  },
  transit_helicopter: {
    ...MID_CLASS_BASE,
    yawStiffness: 2.15,
    baseDistance: 14.5,
    verticalOffset: 2.8,
    refMaxSpeed: 42,
    maxFovBoost: 9,
    bankRollGain: 0.18,
    maxBankRollRad: 0.12,
  },
};

export function getVehicleCameraConfig(
  key: CameraVehicleClassKey,
): VehicleCameraClassConfig {
  return VEHICLE_CAMERA_CONFIG_BY_CLASS[key] ?? MID_CLASS_BASE;
}
