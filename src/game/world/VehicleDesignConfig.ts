/**
 * Centralized 2030 Vehicle Design Language, Paint Palette, Brand Looks,
 * Body Variants, and LOD / Triangle Budget Configuration.
 *
 * Acts as the vehicle section of the game's BALANCE config so every visual,
 * animation, LOD, and scale-audit threshold lives in one place.
 */

export type VehicleBrandId =
  | 'killa_city'
  | 'luxe_aurora'
  | 'utility_forge'
  | 'municipal_shield'
  | 'delivery_pulse';

export interface VehicleBrandSpec {
  id: VehicleBrandId;
  name: string;
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  lightBarHex: number;
  lightBarWidthScale: number;
  bumperChunkScale: number;
  roughness: number;
  metalness: number;
  clearcoat: number;
  description: string;
}

export interface VehiclePaintOption {
  id: string;
  name: string;
  hex: number;
  secondaryHex?: number; // present on two-tone finishes
  roughness: number;
  metalness: number;
  clearcoat: number;
}

export interface VehicleVariantSpec {
  id: string;
  name: string;
  trimStyle: 'none' | 'side_stripe' | 'decal_band' | 'hood_accent' | 'aero_blade';
  roofAccessory: 'none' | 'roof_rack' | 'cargo_pod' | 'sensor_fin' | 'solar_strip' | 'holo_ring';
  personalTouch: 'none' | 'antenna_fin' | 'corner_decal' | 'charm_hang' | 'spoiler_lip';
  wheelStyle: 'glow_ring' | 'aero_shroud' | 'turbine' | 'rugged_spoke';
  accentHexOverride?: number;
  twoToneRoof?: boolean;
  /** Autonomous pods/cleaners skip the steering yoke */
  autonomousNoYoke?: boolean;
}

export interface VehicleLodBudget {
  lod0MaxTris: number;
  lod1MaxTris: number;
  lod2MaxTris: number;
}

export const VEHICLE_BALANCE = {
  lod: {
    lod1DistanceMeters: 42,
    lod2DistanceMeters: 98,
    maxCullDistanceMeters: 215,
    hysteresisMeters: 4.5,
  },
  animation: {
    chargePulseSpeed: 2.2,
    chargePulseMinEmissive: 0.28,
    chargePulseMaxEmissive: 1.55,
    indicatorBlinkHz: 2.4,
    brakeFlareEmissive: 3.1,
    tailIdleEmissive: 0.55,
    tailParkedEmissive: 0.22,
    boostLightBarEmissive: 2.8,
    wheelRimMinEmissive: 0.24,
    wheelRimMaxEmissive: 2.15,
    wheelRimMaxSpeedMs: 36,
    doorOpenAngleRad: 1.05,
    canopyOpenAngleRad: 0.72,
    doorAnimSpeed: 6.5,
    fanSpinIdleRadPerSec: 9.0,
    fanSpinCruiseRadPerSec: 28.0,
    fanSpinBoostRadPerSec: 46.0,
    nightEmissiveDayBase: 0.35,
    nightEmissiveNightMax: 2.35,
  },
  weather: {
    clearRoughnessOffset: 0.0,
    rainRoughnessScale: 0.42,
    rainClearcoatBoost: 0.14,
    rainDirtTintFactor: 0.14,
  },
  scaleAudit: {
    /** Maximum allowed drift relative to WorldScale.VEHICLE_DIMENSIONS */
    lengthToleranceRatio: 0.22,
    widthToleranceRatio: 0.24,
    heightToleranceRatio: 0.26,
    minGroundClearanceMeters: -0.06,
    maxGroundClearanceMeters: 0.28,
  },
  showroom: {
    turntableSpeedRadPerSec: 0.34,
    cameraMinDist: 2.6,
    cameraMaxDist: 22.0,
  },
} as const;

export const VEHICLE_PAINTS: readonly VehiclePaintOption[] = [
  {
    id: 'pearl_white',
    name: 'Pearl White',
    hex: 0xedf2f7,
    roughness: 0.18,
    metalness: 0.32,
    clearcoat: 0.96,
  },
  {
    id: 'graphite',
    name: 'Graphite',
    hex: 0x262c38,
    roughness: 0.24,
    metalness: 0.68,
    clearcoat: 0.92,
  },
  {
    id: 'deep_blue',
    name: 'Deep Blue',
    hex: 0x102d5c,
    roughness: 0.19,
    metalness: 0.72,
    clearcoat: 0.96,
  },
  {
    id: 'signal_orange',
    name: 'Signal Orange',
    hex: 0xf26419,
    roughness: 0.2,
    metalness: 0.46,
    clearcoat: 0.95,
  },
  {
    id: 'metallic_green',
    name: 'Metallic Green',
    hex: 0x1a6b54,
    roughness: 0.21,
    metalness: 0.68,
    clearcoat: 0.94,
  },
  {
    id: 'burgundy',
    name: 'Burgundy',
    hex: 0x6d1b35,
    roughness: 0.2,
    metalness: 0.66,
    clearcoat: 0.95,
  },
  {
    id: 'silver',
    name: 'Liquid Silver',
    hex: 0xc2ccd9,
    roughness: 0.16,
    metalness: 0.84,
    clearcoat: 0.98,
  },
  {
    id: 'two_tone',
    name: 'Aero Two-Tone',
    hex: 0xecf1f6,
    secondaryHex: 0x1b2434,
    roughness: 0.19,
    metalness: 0.48,
    clearcoat: 0.96,
  },
] as const;

export const VEHICLE_BRANDS: Record<VehicleBrandId, VehicleBrandSpec> = {
  killa_city: {
    id: 'killa_city',
    name: 'KILLA City Mobility',
    primaryHex: 0xecf1f6,
    secondaryHex: 0x262c38,
    accentHex: 0xf26419,
    lightBarHex: 0x38bdf8,
    lightBarWidthScale: 0.86,
    bumperChunkScale: 1.0,
    roughness: 0.18,
    metalness: 0.56,
    clearcoat: 0.96,
    description: 'Pale pearl & graphite shells with signature cyan light-strip horizon line.',
  },
  luxe_aurora: {
    id: 'luxe_aurora',
    name: 'Aurora Luxe EV',
    primaryHex: 0x102d5c,
    secondaryHex: 0xc2ccd9,
    accentHex: 0x7dd3fc,
    lightBarHex: 0xe0f7ff,
    lightBarWidthScale: 0.96,
    bumperChunkScale: 0.92,
    roughness: 0.15,
    metalness: 0.74,
    clearcoat: 1.0,
    description: 'Wider full-span crystal light bar, flush silver trim, ultra-low coupe profile.',
  },
  utility_forge: {
    id: 'utility_forge',
    name: 'Forge Utility Works',
    primaryHex: 0x334155,
    secondaryHex: 0x1e2530,
    accentHex: 0xf59e0b,
    lightBarHex: 0xfbbf24,
    lightBarWidthScale: 0.78,
    bumperChunkScale: 1.24,
    roughness: 0.28,
    metalness: 0.42,
    clearcoat: 0.68,
    description: 'Chunky bevelled bumpers, amber perimeter strips, reinforced cargo pods.',
  },
  municipal_shield: {
    id: 'municipal_shield',
    name: 'Meridian Civic Fleet',
    primaryHex: 0xf1f5f9,
    secondaryHex: 0x0b1d3a,
    accentHex: 0xef4444,
    lightBarHex: 0x38bdf8,
    lightBarWidthScale: 0.9,
    bumperChunkScale: 1.12,
    roughness: 0.2,
    metalness: 0.42,
    clearcoat: 0.88,
    description: 'Clean white/deep-blue/crimson civic response liveries with low-drag aero light bars.',
  },
  delivery_pulse: {
    id: 'delivery_pulse',
    name: 'Pulse Autonomous Logistics',
    primaryHex: 0xf1f5f9,
    secondaryHex: 0x172554,
    accentHex: 0xf97316,
    lightBarHex: 0xfb923c,
    lightBarWidthScale: 0.84,
    bumperChunkScale: 1.08,
    roughness: 0.24,
    metalness: 0.36,
    clearcoat: 0.82,
    description: 'High-visibility autonomous pods with orange pulse rings and sensor domes.',
  },
};

export type ExtendedVehicleClassId =
  | 'compact'
  | 'sedan'
  | 'taxi'
  | 'coupe'
  | 'suv'
  | 'pickup'
  | 'van'
  | 'truck'
  | 'bus'
  | 'motorbike'
  | 'hover_scooter'
  | 'police'
  | 'killa_security'
  | 'ambulance'
  | 'firetruck'
  | 'tow_rescue'
  | 'delivery_pod'
  | 'sanitation_truck'
  | 'street_cleaner';

export const VEHICLE_CLASS_BRAND: Record<ExtendedVehicleClassId, VehicleBrandId> = {
  compact: 'killa_city',
  sedan: 'killa_city',
  taxi: 'killa_city',
  coupe: 'luxe_aurora',
  suv: 'luxe_aurora',
  pickup: 'utility_forge',
  van: 'delivery_pulse',
  truck: 'utility_forge',
  bus: 'killa_city',
  motorbike: 'luxe_aurora',
  hover_scooter: 'killa_city',
  police: 'municipal_shield',
  killa_security: 'killa_city',
  ambulance: 'municipal_shield',
  firetruck: 'municipal_shield',
  tow_rescue: 'utility_forge',
  delivery_pod: 'delivery_pulse',
  sanitation_truck: 'utility_forge',
  street_cleaner: 'municipal_shield',
};

export const VEHICLE_VARIANTS_BY_CLASS: Record<ExtendedVehicleClassId, readonly VehicleVariantSpec[]> = {
  compact: [
    { id: 'bubble_std', name: 'Bubble Commuter', trimStyle: 'none', roofAccessory: 'solar_strip', personalTouch: 'antenna_fin', wheelStyle: 'aero_shroud' },
    { id: 'bubble_sport', name: 'Pulse Micro GT', trimStyle: 'side_stripe', roofAccessory: 'none', personalTouch: 'spoiler_lip', wheelStyle: 'glow_ring', accentHexOverride: 0xf97316 },
    { id: 'bubble_share', name: 'CityShare Pod', trimStyle: 'decal_band', roofAccessory: 'sensor_fin', personalTouch: 'corner_decal', wheelStyle: 'aero_shroud', twoToneRoof: true, autonomousNoYoke: true },
    { id: 'bubble_cargo', name: 'Eco Courier Mini', trimStyle: 'hood_accent', roofAccessory: 'cargo_pod', personalTouch: 'charm_hang', wheelStyle: 'turbine' },
  ],
  sedan: [
    { id: 'fastback_std', name: 'Meridian Fastback', trimStyle: 'side_stripe', roofAccessory: 'none', personalTouch: 'antenna_fin', wheelStyle: 'glow_ring' },
    { id: 'fastback_luxe', name: 'Aurora Executive', trimStyle: 'aero_blade', roofAccessory: 'solar_strip', personalTouch: 'none', wheelStyle: 'turbine', twoToneRoof: true },
    { id: 'fastback_tour', name: 'Skyline Tourer', trimStyle: 'hood_accent', roofAccessory: 'cargo_pod', personalTouch: 'corner_decal', wheelStyle: 'aero_shroud' },
    { id: 'fastback_night', name: 'Neon Meridian', trimStyle: 'decal_band', roofAccessory: 'none', personalTouch: 'spoiler_lip', wheelStyle: 'glow_ring', accentHexOverride: 0x38bdf8 },
    { id: 'fastback_auto', name: 'KILLA Pilotless', trimStyle: 'side_stripe', roofAccessory: 'sensor_fin', personalTouch: 'antenna_fin', wheelStyle: 'aero_shroud', autonomousNoYoke: true },
  ],
  taxi: [
    { id: 'taxi_halo', name: 'Holo-Cab Classic', trimStyle: 'decal_band', roofAccessory: 'holo_ring', personalTouch: 'antenna_fin', wheelStyle: 'glow_ring', accentHexOverride: 0x00f0ff },
    { id: 'taxi_express', name: 'Skyline Express Cab', trimStyle: 'side_stripe', roofAccessory: 'holo_ring', personalTouch: 'spoiler_lip', wheelStyle: 'turbine', twoToneRoof: true },
    { id: 'taxi_auto', name: 'Auto-Cab Pilot', trimStyle: 'hood_accent', roofAccessory: 'holo_ring', personalTouch: 'corner_decal', wheelStyle: 'aero_shroud', autonomousNoYoke: true },
    { id: 'taxi_luxe', name: 'Black-Gold Reserve', trimStyle: 'aero_blade', roofAccessory: 'holo_ring', personalTouch: 'charm_hang', wheelStyle: 'glow_ring', accentHexOverride: 0xfbbf24 },
  ],
  coupe: [
    { id: 'wedge_gt', name: 'Apex Wedge GT', trimStyle: 'aero_blade', roofAccessory: 'none', personalTouch: 'spoiler_lip', wheelStyle: 'glow_ring' },
    { id: 'wedge_blade', name: 'Solaris Lightblade', trimStyle: 'side_stripe', roofAccessory: 'none', personalTouch: 'antenna_fin', wheelStyle: 'turbine', accentHexOverride: 0xff2ec4 },
    { id: 'wedge_track', name: 'Circuit Spec R', trimStyle: 'hood_accent', roofAccessory: 'sensor_fin', personalTouch: 'corner_decal', wheelStyle: 'glow_ring', twoToneRoof: true, accentHexOverride: 0xf97316 },
    { id: 'wedge_stealth', name: 'Obsidian Coupe', trimStyle: 'decal_band', roofAccessory: 'solar_strip', personalTouch: 'spoiler_lip', wheelStyle: 'aero_shroud', accentHexOverride: 0x38bdf8 },
    { id: 'wedge_apex', name: 'Zero-Drag Hyper', trimStyle: 'aero_blade', roofAccessory: 'none', personalTouch: 'charm_hang', wheelStyle: 'turbine', accentHexOverride: 0x7dd3fc },
  ],
  suv: [
    { id: 'suv_metro', name: 'Metro Dome SUV', trimStyle: 'side_stripe', roofAccessory: 'roof_rack', personalTouch: 'antenna_fin', wheelStyle: 'rugged_spoke' },
    { id: 'suv_overland', name: 'Alpine Trekker', trimStyle: 'hood_accent', roofAccessory: 'cargo_pod', personalTouch: 'corner_decal', wheelStyle: 'rugged_spoke', twoToneRoof: true },
    { id: 'suv_luxe', name: 'Aurora Grand', trimStyle: 'aero_blade', roofAccessory: 'solar_strip', personalTouch: 'none', wheelStyle: 'turbine' },
    { id: 'suv_family', name: 'Horizon Panorama', trimStyle: 'decal_band', roofAccessory: 'roof_rack', personalTouch: 'charm_hang', wheelStyle: 'glow_ring' },
  ],
  pickup: [
    { id: 'pickup_bed', name: 'Forge Crew Pod', trimStyle: 'side_stripe', roofAccessory: 'roof_rack', personalTouch: 'antenna_fin', wheelStyle: 'rugged_spoke' },
    { id: 'pickup_work', name: 'GridTech Utility', trimStyle: 'decal_band', roofAccessory: 'sensor_fin', personalTouch: 'corner_decal', wheelStyle: 'rugged_spoke', accentHexOverride: 0xf59e0b },
    { id: 'pickup_tour', name: 'Overland Aero', trimStyle: 'hood_accent', roofAccessory: 'cargo_pod', personalTouch: 'none', wheelStyle: 'turbine', twoToneRoof: true },
    { id: 'pickup_sport', name: 'Ridge Runner', trimStyle: 'aero_blade', roofAccessory: 'none', personalTouch: 'spoiler_lip', wheelStyle: 'glow_ring', accentHexOverride: 0xf97316 },
  ],
  van: [
    { id: 'van_shuttle', name: 'Metro Glass Shuttle', trimStyle: 'side_stripe', roofAccessory: 'solar_strip', personalTouch: 'antenna_fin', wheelStyle: 'aero_shroud' },
    { id: 'van_cargo', name: 'Pulse Freight Pod', trimStyle: 'decal_band', roofAccessory: 'cargo_pod', personalTouch: 'corner_decal', wheelStyle: 'aero_shroud', accentHexOverride: 0xf97316 },
    { id: 'van_camper', name: 'Horizon Camper', trimStyle: 'hood_accent', roofAccessory: 'roof_rack', personalTouch: 'charm_hang', wheelStyle: 'rugged_spoke', twoToneRoof: true },
    { id: 'van_auto', name: 'Auto-Courier Van', trimStyle: 'aero_blade', roofAccessory: 'sensor_fin', personalTouch: 'none', wheelStyle: 'turbine', autonomousNoYoke: true },
  ],
  truck: [
    { id: 'truck_std', name: 'Aero Hauler 01', trimStyle: 'side_stripe', roofAccessory: 'solar_strip', personalTouch: 'antenna_fin', wheelStyle: 'rugged_spoke' },
    { id: 'truck_killa', name: 'KILLA Freight Line', trimStyle: 'decal_band', roofAccessory: 'sensor_fin', personalTouch: 'corner_decal', wheelStyle: 'aero_shroud', accentHexOverride: 0x38bdf8 },
    { id: 'truck_forge', name: 'Forge Solar Hauler', trimStyle: 'hood_accent', roofAccessory: 'cargo_pod', personalTouch: 'none', wheelStyle: 'rugged_spoke', accentHexOverride: 0xf59e0b },
    { id: 'truck_eco', name: 'CleanGrid Logistics', trimStyle: 'aero_blade', roofAccessory: 'solar_strip', personalTouch: 'none', wheelStyle: 'turbine', accentHexOverride: 0x22c55e },
  ],
  bus: [
    { id: 'bus_civic', name: 'Meridian AeroCoach', trimStyle: 'side_stripe', roofAccessory: 'solar_strip', personalTouch: 'antenna_fin', wheelStyle: 'aero_shroud' },
    { id: 'bus_express', name: 'Skyport Express', trimStyle: 'aero_blade', roofAccessory: 'sensor_fin', personalTouch: 'none', wheelStyle: 'turbine', accentHexOverride: 0x00f0ff },
    { id: 'bus_eco', name: 'Emerald Transit', trimStyle: 'decal_band', roofAccessory: 'solar_strip', personalTouch: 'corner_decal', wheelStyle: 'aero_shroud', accentHexOverride: 0x10b981 },
    { id: 'bus_auto', name: 'Pilotless Pod Bus', trimStyle: 'hood_accent', roofAccessory: 'sensor_fin', personalTouch: 'none', wheelStyle: 'aero_shroud', autonomousNoYoke: true },
  ],
  motorbike: [
    { id: 'moto_sport', name: 'Volt Aero-Cycle', trimStyle: 'side_stripe', roofAccessory: 'none', personalTouch: 'spoiler_lip', wheelStyle: 'glow_ring' },
    { id: 'moto_full', name: 'Hyper Fairing S', trimStyle: 'aero_blade', roofAccessory: 'none', personalTouch: 'antenna_fin', wheelStyle: 'glow_ring', accentHexOverride: 0xff2ec4 },
    { id: 'moto_street', name: 'Neon Courier Bike', trimStyle: 'decal_band', roofAccessory: 'cargo_pod', personalTouch: 'corner_decal', wheelStyle: 'turbine', accentHexOverride: 0xf97316 },
    { id: 'moto_patrol', name: 'Interceptor Cycle', trimStyle: 'hood_accent', roofAccessory: 'sensor_fin', personalTouch: 'none', wheelStyle: 'glow_ring', accentHexOverride: 0x38bdf8 },
  ],
  hover_scooter: [
    { id: 'hover_city', name: 'Glider Deck 2030', trimStyle: 'side_stripe', roofAccessory: 'none', personalTouch: 'none', wheelStyle: 'glow_ring' },
    { id: 'hover_pulse', name: 'Pulse Ring Runner', trimStyle: 'aero_blade', roofAccessory: 'none', personalTouch: 'corner_decal', wheelStyle: 'glow_ring', accentHexOverride: 0xf97316 },
    { id: 'hover_share', name: 'ZipShare Hover', trimStyle: 'decal_band', roofAccessory: 'sensor_fin', personalTouch: 'charm_hang', wheelStyle: 'glow_ring', accentHexOverride: 0x22c55e },
    { id: 'hover_luxe', name: 'Aurora Drift Deck', trimStyle: 'hood_accent', roofAccessory: 'none', personalTouch: 'antenna_fin', wheelStyle: 'glow_ring', accentHexOverride: 0x7dd3fc },
  ],
  police: [
    { id: 'mcpd_patrol', name: 'MCPD Aero Cruiser', trimStyle: 'side_stripe', roofAccessory: 'sensor_fin', personalTouch: 'antenna_fin', wheelStyle: 'glow_ring' },
    { id: 'mcpd_highway', name: 'MCPD Interceptor', trimStyle: 'aero_blade', roofAccessory: 'none', personalTouch: 'spoiler_lip', wheelStyle: 'turbine' },
    { id: 'mcpd_command', name: 'MCPD Tactical Unit', trimStyle: 'decal_band', roofAccessory: 'cargo_pod', personalTouch: 'corner_decal', wheelStyle: 'rugged_spoke' },
    { id: 'mcpd_smart', name: 'MCPD Drone-Link', trimStyle: 'hood_accent', roofAccessory: 'sensor_fin', personalTouch: 'antenna_fin', wheelStyle: 'aero_shroud' },
  ],
  killa_security: [
    { id: 'ksec_std', name: 'KILLA Response Unit', trimStyle: 'aero_blade', roofAccessory: 'sensor_fin', personalTouch: 'antenna_fin', wheelStyle: 'glow_ring', accentHexOverride: 0xef4444 },
    { id: 'ksec_vip', name: 'KILLA Executive Escort', trimStyle: 'side_stripe', roofAccessory: 'none', personalTouch: 'spoiler_lip', wheelStyle: 'turbine', accentHexOverride: 0xff2446 },
    { id: 'ksec_drone', name: 'KILLA Recon Pod', trimStyle: 'decal_band', roofAccessory: 'cargo_pod', personalTouch: 'corner_decal', wheelStyle: 'aero_shroud', autonomousNoYoke: true },
    { id: 'ksec_heavy', name: 'KILLA Perimeter Guard', trimStyle: 'hood_accent', roofAccessory: 'sensor_fin', personalTouch: 'none', wheelStyle: 'rugged_spoke', accentHexOverride: 0xef4444 },
  ],
  ambulance: [
    { id: 'med_std', name: 'Bio-Med Lifecare', trimStyle: 'decal_band', roofAccessory: 'sensor_fin', personalTouch: 'antenna_fin', wheelStyle: 'aero_shroud' },
    { id: 'med_rapid', name: 'Trauma Rapid Pod', trimStyle: 'side_stripe', roofAccessory: 'cargo_pod', personalTouch: 'corner_decal', wheelStyle: 'glow_ring' },
    { id: 'med_eco', name: 'Clinic Mobile EV', trimStyle: 'hood_accent', roofAccessory: 'solar_strip', personalTouch: 'none', wheelStyle: 'turbine' },
    { id: 'med_auto', name: 'Auto-Medic Cruiser', trimStyle: 'aero_blade', roofAccessory: 'sensor_fin', personalTouch: 'none', wheelStyle: 'aero_shroud' },
  ],
  firetruck: [
    { id: 'mcfd_engine', name: 'MCFD Engine 01', trimStyle: 'decal_band', roofAccessory: 'roof_rack', personalTouch: 'antenna_fin', wheelStyle: 'rugged_spoke' },
    { id: 'mcfd_aero', name: 'MCFD Aero Pumper', trimStyle: 'side_stripe', roofAccessory: 'sensor_fin', personalTouch: 'corner_decal', wheelStyle: 'turbine' },
    { id: 'mcfd_hazmat', name: 'MCFD Clean-Foam Rig', trimStyle: 'hood_accent', roofAccessory: 'cargo_pod', personalTouch: 'none', wheelStyle: 'aero_shroud', accentHexOverride: 0xfbbf24 },
    { id: 'mcfd_chief', name: 'MCFD Rescue Tanker', trimStyle: 'aero_blade', roofAccessory: 'roof_rack', personalTouch: 'antenna_fin', wheelStyle: 'rugged_spoke' },
  ],
  tow_rescue: [
    { id: 'tow_std', name: 'MCFD Heavy Tow', trimStyle: 'decal_band', roofAccessory: 'sensor_fin', personalTouch: 'antenna_fin', wheelStyle: 'rugged_spoke' },
    { id: 'tow_recovery', name: 'Forge Recovery Rig', trimStyle: 'side_stripe', roofAccessory: 'cargo_pod', personalTouch: 'corner_decal', wheelStyle: 'rugged_spoke' },
    { id: 'tow_highway', name: 'Skyway Assist Unit', trimStyle: 'hood_accent', roofAccessory: 'roof_rack', personalTouch: 'none', wheelStyle: 'turbine' },
    { id: 'tow_rapid', name: 'Metro Tow Pod', trimStyle: 'aero_blade', roofAccessory: 'sensor_fin', personalTouch: 'none', wheelStyle: 'aero_shroud' },
  ],
  delivery_pod: [
    { id: 'dpod_pulse', name: 'Pulse Express Pod', trimStyle: 'decal_band', roofAccessory: 'sensor_fin', personalTouch: 'corner_decal', wheelStyle: 'aero_shroud', autonomousNoYoke: true },
    { id: 'dpod_fresh', name: 'Emerald Fresh Pod', trimStyle: 'side_stripe', roofAccessory: 'solar_strip', personalTouch: 'none', wheelStyle: 'glow_ring', accentHexOverride: 0x22c55e, autonomousNoYoke: true },
    { id: 'dpod_med', name: 'Bio-Med Cold Pod', trimStyle: 'hood_accent', roofAccessory: 'sensor_fin', personalTouch: 'antenna_fin', wheelStyle: 'aero_shroud', accentHexOverride: 0x38bdf8, autonomousNoYoke: true },
    { id: 'dpod_prime', name: 'CityHub Cargo Mini', trimStyle: 'aero_blade', roofAccessory: 'cargo_pod', personalTouch: 'charm_hang', wheelStyle: 'turbine', autonomousNoYoke: true },
  ],
  sanitation_truck: [
    { id: 'san_std', name: 'CleanCity Compactor', trimStyle: 'decal_band', roofAccessory: 'sensor_fin', personalTouch: 'antenna_fin', wheelStyle: 'rugged_spoke', accentHexOverride: 0x22c55e },
    { id: 'san_amber', name: 'Meridian Recycle Rig', trimStyle: 'side_stripe', roofAccessory: 'solar_strip', personalTouch: 'corner_decal', wheelStyle: 'rugged_spoke', accentHexOverride: 0xf59e0b },
    { id: 'san_hydro', name: 'Eco-Wash Hauler', trimStyle: 'hood_accent', roofAccessory: 'cargo_pod', personalTouch: 'none', wheelStyle: 'aero_shroud', accentHexOverride: 0x38bdf8 },
    { id: 'san_night', name: 'Silent Night Crew', trimStyle: 'aero_blade', roofAccessory: 'sensor_fin', personalTouch: 'none', wheelStyle: 'turbine', accentHexOverride: 0xfbbf24 },
  ],
  street_cleaner: [
    { id: 'sweep_std', name: 'Civic Sweep Bot', trimStyle: 'decal_band', roofAccessory: 'sensor_fin', personalTouch: 'antenna_fin', wheelStyle: 'aero_shroud', autonomousNoYoke: true },
    { id: 'sweep_eco', name: 'Solar Brush Bot', trimStyle: 'side_stripe', roofAccessory: 'solar_strip', personalTouch: 'corner_decal', wheelStyle: 'glow_ring', accentHexOverride: 0x22c55e, autonomousNoYoke: true },
    { id: 'sweep_mist', name: 'Vapor Wash Bot', trimStyle: 'hood_accent', roofAccessory: 'cargo_pod', personalTouch: 'none', wheelStyle: 'turbine', accentHexOverride: 0x38bdf8, autonomousNoYoke: true },
    { id: 'sweep_night', name: 'Beacon Sweep Bot', trimStyle: 'aero_blade', roofAccessory: 'sensor_fin', personalTouch: 'none', wheelStyle: 'aero_shroud', accentHexOverride: 0xf59e0b, autonomousNoYoke: true },
  ],
};

export const VEHICLE_LOD_BUDGETS: Record<ExtendedVehicleClassId, VehicleLodBudget> = {
  compact: { lod0MaxTris: 3000, lod1MaxTris: 950, lod2MaxTris: 260 },
  sedan: { lod0MaxTris: 3200, lod1MaxTris: 1100, lod2MaxTris: 280 },
  taxi: { lod0MaxTris: 3400, lod1MaxTris: 1150, lod2MaxTris: 300 },
  coupe: { lod0MaxTris: 3400, lod1MaxTris: 1150, lod2MaxTris: 280 },
  suv: { lod0MaxTris: 3400, lod1MaxTris: 1150, lod2MaxTris: 300 },
  pickup: { lod0MaxTris: 3500, lod1MaxTris: 1200, lod2MaxTris: 320 },
  van: { lod0MaxTris: 3200, lod1MaxTris: 1100, lod2MaxTris: 280 },
  truck: { lod0MaxTris: 3800, lod1MaxTris: 1300, lod2MaxTris: 340 },
  bus: { lod0MaxTris: 4400, lod1MaxTris: 1500, lod2MaxTris: 380 },
  motorbike: { lod0MaxTris: 2400, lod1MaxTris: 850, lod2MaxTris: 240 },
  hover_scooter: { lod0MaxTris: 1800, lod1MaxTris: 680, lod2MaxTris: 200 },
  police: { lod0MaxTris: 3600, lod1MaxTris: 1200, lod2MaxTris: 300 },
  killa_security: { lod0MaxTris: 3600, lod1MaxTris: 1200, lod2MaxTris: 300 },
  ambulance: { lod0MaxTris: 3800, lod1MaxTris: 1250, lod2MaxTris: 320 },
  firetruck: { lod0MaxTris: 4600, lod1MaxTris: 1550, lod2MaxTris: 400 },
  tow_rescue: { lod0MaxTris: 4400, lod1MaxTris: 1450, lod2MaxTris: 380 },
  delivery_pod: { lod0MaxTris: 2200, lod1MaxTris: 800, lod2MaxTris: 240 },
  sanitation_truck: { lod0MaxTris: 4200, lod1MaxTris: 1400, lod2MaxTris: 360 },
  street_cleaner: { lod0MaxTris: 2400, lod1MaxTris: 900, lod2MaxTris: 260 },
};

/**
 * Deterministic variety picker avoiding repeated identical paint/variant pairs side by side.
 */
export function pickVehicleVariety(
  seed: number,
  kind: ExtendedVehicleClassId,
): { variantIndex: number; paintIndex: number; paintHex: number } {
  const variants = VEHICLE_VARIANTS_BY_CLASS[kind];
  const s = Math.abs(Math.floor(seed));
  const variantIndex = (s * 7 + kind.length * 3) % variants.length;
  const paintIndex = (s * 5 + variantIndex * 3 + 1) % VEHICLE_PAINTS.length;
  return {
    variantIndex,
    paintIndex,
    paintHex: VEHICLE_PAINTS[paintIndex].hex,
  };
}
