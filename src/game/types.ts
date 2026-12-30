import { AudioBusVolumes } from './audio/SoundManifest';

export type MovementState =
  | 'Idle'
  | 'Walking'
  | 'Sprinting'
  | 'Crouching'
  | 'Jumping'
  | 'Falling'
  | 'Taking Off'
  | 'Hovering'
  | 'Flying'
  | 'Fast Flight'
  | 'Riding Transit'
  | 'Driving';

export type AbilityId = 'flight' | 'telekinesis' | 'lightning' | 'fire';

export type DamageSource =
  | AbilityId
  | 'melee'
  | 'telekinesis_impact'
  | 'explosion'
  | 'enemy';

export type DestructionLevel = 'low' | 'medium' | 'high';

export type CharacterQualityLevel = 'low' | 'medium' | 'high';

export type CharacterExpression =
  | 'neutral'
  | 'happy'
  | 'angry'
  | 'scared'
  | 'surprised'
  | 'determined';

export type EmoteId = 'wave' | 'dance' | 'victory' | 'taunt';

export type PlayerHairStyle =
  | 'spiky'
  | 'swoop'
  | 'braids'
  | 'buns'
  | 'afro'
  | 'curly'
  | 'ponytail'
  | 'long'
  | 'short'
  | 'bald';

export type PlayerFacialHair = 'none' | 'stubble' | 'beard' | 'goatee';

export interface PlayerCustomization {
  hairStyle: PlayerHairStyle;
  facialHair: PlayerFacialHair;
  skinColor: number;
  hairColor: number;
  jacketColor: number;
  shirtColor: number;
  pantsColor: number;
  bootColor: number;
  accentColor: number | 'ability';
  showBackpack: boolean;
  showKneePads: boolean;
  showVisor: boolean;
  showCap: boolean;
}

export type EnemyClass = 'standard' | 'heavy' | 'elite';

export type EnemyAIState =
  | 'Patrolling'
  | 'Idle'
  | 'Suspicious'
  | 'Alert'
  | 'Pursuit'
  | 'Combat'
  | 'Retreat'
  | 'Stunned'
  | 'KnockedOut'
  | 'Defeated';

export type GameMode =
  | 'title'
  | 'mission1_part_a'
  | 'mission1_part_b'
  | 'mission2_part_a'
  | 'mission2_part_b'
  | 'mission3_part_a'
  | 'mission3_part_b'
  | 'mission4_part_a'
  | 'mission4_part_b'
  | 'mission5_part_a'
  | 'mission5_part_b'
  | 'mission6_part_a'
  | 'mission6_part_b'
  | 'mission7_part_a'
  | 'mission8'
  | 'service_annex'
  | 'arena_tunnel'
  | 'story_transition'
  | 'hales_hideout'
  | 'training_yard'
  | 'open_world';

export type DialogueSpeaker =
  | 'GENESIS'
  | 'VOSS'
  | 'HALE'
  | 'KAI'
  | 'BRIAN'
  | 'MARK'
  | 'EMILY'
  | 'DRAKE'
  | 'ANCHOR'
  | 'ROSA'
  | 'HOLLOW'
  | 'PHONIX';

export type DialogueMode = 'cutscene' | 'comms';

export interface DialogueLineState {
  id: string;
  speaker: DialogueSpeaker;
  speakerLabel: string;
  colorHex: string;
  text: string;
  mode: DialogueMode;
  audioId?: string;
  voiceClipUrl?: string;
}

export type DialogueTone = 'spark' | 'ash' | 'flame';

export type HaleConfessionChoice = 'forgive' | 'question' | 'walk_away';

export interface DialogueChoiceOption {
  tone: DialogueTone;
  label: string;
  text: string;
  neutralKey?: HaleConfessionChoice;
}

export interface DialogueChoiceState {
  id: string;
  promptSpeaker: DialogueSpeaker;
  promptLabel: string;
  /** When true, renders in neutral white and does NOT increment toneCounts */
  neutral?: boolean;
  options: [DialogueChoiceOption, DialogueChoiceOption, DialogueChoiceOption];
}

export interface ToneCounts {
  spark: number;
  ash: number;
  flame: number;
}

export type VaultFragmentId =
  | 'drake_broadcast'
  | 'emily_subject04'
  | 'kai_vault_codes'
  | 'brian_manifest';

export interface BossOrderEntry {
  heroId: HeroId;
  outcome: 'spared' | 'absorbed';
}

export interface TutorialPromptState {
  id: string;
  title: string;
  keyHint: string;
  detail: string;
}

export interface DistrictBannerState {
  name: string;
  heroName: string;
  colorHex: string;
}

export interface MissionObjectiveState {
  title: string;
  detail?: string;
  targetPos?: { x: number; y: number; z: number };
  distanceMeters?: number;
}

export interface BossBarTelemetry {
  label: string;
  health: number;
  maxHealth: number;
  phaseText?: string;
}

export interface MissionTelemetry {
  mode: GameMode;
  cutsceneActive: boolean;
  activeDialogue: DialogueLineState | null;
  objective: MissionObjectiveState | null;
  interactionPrompt: string | null;
  holdInteractProgress: { label: string; progress: number } | null;
  guardsNeutralized: number;
  totalGuards: number;
  doorsBreached: number;
  elapsedSeconds: number;
  partAComplete: boolean;
  missionComplete: boolean;
  hasKeycard: boolean;
  flightEnabled: boolean;
  slowMoActive: boolean;
  timeFrozen: boolean;
  yellowTintStrength: number;
  shardDamageFlash: number;
  rebirthUnlocked: boolean;
  rebirthUsed: boolean;
  rebirthNotice: boolean;
  gameOver: boolean;
  fadeOutAlpha: number;
  partLabel: string;
  altitudeMeters: number;
  flightLockedReason: string | null;
  activeCityMarkerLabel?: string | null;
  bossBar?: BossBarTelemetry | null;
  toBeContinued?: boolean;
  survivalSecondsRemaining?: number | null;
  partBStats?: {
    elapsedSeconds: number;
    timesCaught: number;
    ringsPassed: number;
    totalRings: number;
  } | null;
  newsBroadcast?: {
    headline: string;
    ticker: string;
  } | null;
  rebirthUnlockBanner?: boolean;
  openWorldUnlockBanner?: boolean;
  comingSoonBanner?: string | null;
  pullUpPrompt?: boolean;
  billboardBreakPrompt?: boolean;
  beatPulse?: number;
  beatIndex?: number;
  civiliansEvacuated?: number;
  civiliansTotal?: number;
  civiliansHurt?: number;
  missionScore?: number;
  towers?: {
    id: string;
    label: string;
    health: number;
    maxHealth: number;
    destroyed: boolean;
  }[];
  missionAlert?: string | null;
  toBeContinuedTitle?: string | null;
  toBeContinuedSubtitle?: string | null;
  bossChoice?: BossChoiceTelemetry | null;
  mission3Stats?: Mission3CompleteStats | null;
  powerUnlockBanner?: string | null;
  cityTickerText?: string | null;
  trainProgress?: number;
  trainCars?: {
    index: number;
    numberLabel: string;
    cleared: boolean;
    emilyHere: boolean;
    playerHere: boolean;
    checkpoint?: boolean;
  }[];
  hazardWarning?: string | null;
  blinkScarTutorial?: boolean;
  perfectCounterBanner?: boolean;
  fallBehindMeters?: number | null;
  isDashing?: boolean;
  mission4Stats?: Mission4CompleteStats | null;
  travelLocationBanner?: string | null;
  filmGlitchIntensity?: number;
  d12FileCloseUp?: boolean;
  fightLocationId?: Mission4FightLocationId | null;
  alertLevel?: number;
  isGrabbed?: boolean;
  grabProgress?: number;
  commsStaticActive?: boolean;
  statusBanner?: string | null;
  freedSpeechBubble?: string | null;
  distractionPrompt?: string | null;
  purpleFloodOpacity?: number;
  showToBeContinued?: boolean;
  failReasonBanner?: string | null;
  mission5Stats?: Mission5CompleteStats | null;
  mindscapeMemoryEffect?: 'none' | 'birthday' | 'mother' | 'tanks' | 'screaming' | 'cold' | 'hand_glass';
  mindscapeMemoryLabel?: string | null;
  mindscapeShatterFlash?: number;
  activeDialogueChoice?: DialogueChoiceState | null;
  activeTutorialPrompt?: TutorialPromptState | null;
  districtBanner?: DistrictBannerState | null;
  confessionComingSoon?: boolean;
  vaultComingSoon?: boolean;
  vault?: VaultTelemetry;
  mission7RooftopEnding?: {
    active: boolean;
    stage: 'mark' | 'summary' | 'm8_title' | 'tbc';
    summary: {
      elapsedSeconds: number;
      discardsCalmed: number;
      discardsKnockedOut: number;
      logsFound: number;
      logsTotal: number;
      rosaCalmed: boolean;
      discardsHarmed: 'none';
    } | null;
  } | null;
  stratosphere?: StratosphereTelemetry;
  mission8?: Mission8Telemetry;
  loadoutOverflowOpen?: boolean;
  commsIconOverride?: 'amber' | 'violet' | 'dark' | null;
  passphrasePromptActive?: boolean;
  counterPhaseHint?: string | null;
  foreshadowLevel?: 1 | 2 | 3 | 4;
  foreshadowText?: string | null;
  handGlassForeshadow?: boolean;
  handGlassOpacity?: number;
  genesisDashboardText?: string | null;
  cryoCarPrompt?: string | null;
  bossReactionLine?: string | null;
  hunchedFigureVisible?: boolean;
  arenaPowerOutage?: boolean;
  liveBroadcastBadge?: boolean;
  mission6Stats?: Mission6CompleteStats | null;
  showIgnitePrompt?: boolean;
  spareSprintTimer?: { remaining: number; max: number } | null;
  bridgeHazardText?: string | null;
}

export type HeroId = 'drake' | 'emily' | 'kai' | 'brian' | 'mark';

export type HeroPowerId =
  | 'phoenix_cry'
  | 'blink_surge'
  | 'hollow_pulse'
  | 'zero_freeze'
  | 'vanguard_slam';

export interface HeroPowerSlotState {
  slot: number;
  heroId: HeroId;
  powerId: HeroPowerId;
  name: string;
  spareName?: string;
  absorbName?: string;
  unlocked: boolean;
  equipped: boolean;
  variant: 'none' | 'resonance' | 'scorched';
  cooldown: number;
  cooldownRemaining: number;
  callInCooldown?: number;
  callInCooldownRemaining?: number;
  canCallIn?: boolean;
  callInLine?: string;
  description: string;
}

export interface EmberRebirthTelemetry {
  visible: boolean;
  baseSegments: number;
  extraSegments: number;
  totalSegments: number;
  fillUnits: number;
  fillRatio: number;
  isFull: boolean;
  fillRatePerSec: number;
  rebirthUsedThisEncounter: boolean;
  burnoutActive: boolean;
  burnoutTimer: number;
  burnoutDuration: number;
  burnoutSegmentsRefilled: number;
  igniteHoldProgress: number;
  flareTimeRemaining: number;
  flareTimeDuration: number;
  rebirthUnbound: boolean;
  igniteLearned: boolean;
  ashedOverlayTimer: number;
  ashedTickerText: string | null;
  ashedDrop: { active: boolean; x: number; y: number; z: number; amount: number } | null;
  quickWheelOpen: boolean;
  quickWheelSelectedSlot: number;
  devFusionsEnabled: boolean;
  fusionBanner: string | null;
  callInBanner: string | null;
  tutorialToast: string | null;
}

export type ChoiceWitnessType = 'live_broadcast' | 'crowd' | 'camera' | 'unseen';

export interface ReputationEventRecord {
  id: string;
  heroId: HeroId;
  outcome: 'spared' | 'absorbed';
  witnessType: ChoiceWitnessType;
  weight: number;
  timestamp: number;
}

export interface BossChoiceTelemetry {
  heroId: HeroId;
  bossLabel: string;
  powerName: string;
  spareHoldProgress: number;
  absorbHoldProgress: number;
  spareLabel?: string;
  absorbLabel?: string;
  spareActionText?: string;
  absorbActionText?: string;
  spareMode?: 'hold_e' | 'cut_strings';
  stringsCut?: boolean[];
  stringsTotal?: number;
  witnessLabel?: string;
  isLiveBroadcast?: boolean;
}

export interface Mission3CompleteStats {
  elapsedSeconds: number;
  civiliansSaved: number;
  civiliansHurt: number;
  choice: 'spared' | 'absorbed';
}

export type Mission4FightLocationId =
  | 'vault_station'
  | 'halcyon_rooftop'
  | 'storm_drains'
  | 'halcyon_face'
  | 'vault_train';

export interface Mission4CompleteStats {
  elapsedSeconds: number;
  perfectCounters: number;
  choice: 'spared' | 'absorbed';
}

export interface Mission5CompleteStats {
  elapsedSeconds: number;
  timesSpotted: number;
  blocksFreed: number;
  choice: 'spared' | 'absorbed';
}

export interface Mission6CompleteStats {
  elapsedSeconds: number;
  parries: number;
  choice: 'spared' | 'absorbed';
}

export type RegionId =
  | 'central'
  | 'commercial'
  | 'suburbs'
  | 'industrial'
  | 'coastal'
  | 'rural'
  | 'mountain'
  | 'desert';

export interface AbilitySlotInfo {
  id: AbilityId;
  slot: number;
  name: string;
  isSelected: boolean;
  isActive: boolean;
  cooldown: number;
  cooldownRemaining: number;
  energyLabel: string;
  statusText: string;
  isLocked?: boolean;
}

export interface TelekinesisTargetInfo {
  name: string;
  weightLabel: 'Light' | 'Medium' | 'Heavy';
  liftCost: number;
  canAfford: boolean;
  isHeld: boolean;
}

export interface EnemyHudTarget {
  id: string;
  name: string;
  enemyClass: EnemyClass;
  aiState: EnemyAIState;
  health: number;
  maxHealth: number;
  distance: number;
}

export interface CombatTelemetry {
  isTargeted: boolean;
  attackerCount: number;
  nearbyHostiles: number;
  isGuarding: boolean;
  meleeCooldownRatio: number;
  lastDamageFlash: number;
  activeTarget: EnemyHudTarget | null;
  defeatedCount: number;
  soundMuted: boolean;
  audioVolumes: AudioBusVolumes;
  mouseSensitivity: number;
  invincible: boolean;
  comboCount?: number;
  comboWindowActive?: boolean;
  blazeFistCharge?: number;
  diveCharged?: boolean;
  sparkCharge?: number;
  guardMeter?: number;
  parryFlash?: number;
  heatSightActive?: boolean;
  grabbedLabel?: string | null;
  pinHoldProgress?: number;
  isHoldingEnemy?: boolean;
  showHitboxes?: boolean;
  allMovesUnlocked?: boolean;
  heatSightMarkers?: {
    id: string;
    kind: 'weak_point' | 'hidden_enemy' | 'danger_person' | 'drone_trail';
    screenX: number;
    screenY: number;
    label?: string;
  }[];
}

export interface InteractionPromptInfo {
  id: string;
  label: string;
  sublabel?: string;
}

export interface WorldDiscoveryState {
  id: string;
  name: string;
  regionId: RegionId;
  category: 'city' | 'town' | 'landmark' | 'hidden' | 'facility';
  x: number;
  y: number;
  z: number;
  discovered: boolean;
}

export type InteractiveNodeKind = 'killa_node' | 'resistance_terminal';

export interface DataNodeSummary {
  id: string;
  name: string;
  kind: InteractiveNodeKind;
  regionId: RegionId;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  requiresNote?: string;
  intelNote: string;
}

export type NightModeOverride = 'auto' | 'normal' | 'blackout';
export type WeatherKind = 'clear' | 'foggy' | 'rain' | 'hurricane';
export type WeatherOverride = 'auto' | WeatherKind;

export interface WorldTelemetry {
  currentRegionId: RegionId;
  currentRegionName: string;
  currentDistrictName?: string;
  loadedRegions: RegionId[];
  discoveredCount: number;
  totalLocations: number;
  locations: WorldDiscoveryState[];
  shardsCollected: number;
  totalShards: number;
  nodes?: DataNodeSummary[];
  timeOfDayHours: number;
  timeOfDayLabel: string;
  nightModeOverride: NightModeOverride;
  isBlackoutNight: boolean;
  recentBanner: string | null;
  activePrompt: InteractionPromptInfo | null;
  exploredCells: string[];
  loadedChunkCount?: number;
  nearChunkCount?: number;
}

export interface WorldDisturbance {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  severity: 'minor' | 'combat' | 'supernatural' | 'explosion' | 'fire';
  source: 'player' | 'enemy';
  age: number;
}

export interface FlightFlashInfo {
  ready: boolean;
  cooldown: number;
  cooldownRemaining: number;
  energyCost: number;
  rangeMeters: number;
  targetDistance: number;
  hasObstacle: boolean;
  canAfford: boolean;
}

export interface TransitRideTelemetry {
  id: string;
  kind: 'bus' | 'train' | 'jet' | 'helicopter' | 'car';
  label: string;
  routeName: string;
  nextStop: string;
  speedMs: number;
  cameraMode: 'chase' | 'window';
}

export interface OwnedHouseSummary {
  id: string;
  name: string;
  district: string;
  regionId: RegionId;
  price: number;
  owned: boolean;
  isActiveHome: boolean;
  x: number;
  y: number;
  z: number;
  style: string;
}

export interface HomeTelemetry {
  credits: number;
  ownedCount: number;
  totalHouses: number;
  activeHomeId: string | null;
  insideHouseName: string | null;
  activePrompt: string | null;
  houses: OwnedHouseSummary[];
}

export interface TransitTelemetry {
  activeRide: TransitRideTelemetry | null;
  boardingPrompt: string | null;
  drivingPrompt: string | null;
  stops: {
    id: string;
    kind: 'bus_stop' | 'metro_station' | 'airport' | 'helipad';
    x: number;
    z: number;
    label: string;
  }[];
  liveVehicles: {
    id: string;
    kind:
      | 'bus'
      | 'train'
      | 'jet'
      | 'helicopter'
      | 'car'
      | 'police'
      | 'firetruck'
      | 'ambulance'
      | 'tow_rescue'
      | 'crime'
      | 'mcpd'
      | 'mcfd'
      | 'rescue';
    x: number;
    z: number;
    yaw: number;
    label: string;
  }[];
}

export type GraphicsQualityPreset = 'ultra_low' | 'low' | 'medium' | 'high';
export type GraphicsQualityPreference = 'auto' | GraphicsQualityPreset;
export type ShadowsOverride = 'auto' | 'on' | 'off';

export interface PerfTelemetry {
  fps: number;
  frameTimeMs: number;
  peakFrameTimeMs?: number;
  drawCalls: number;
  triangles?: number;
  geometries?: number;
  textures?: number;
  heapUsedMb?: number;
  heapLimitMb?: number;
  qualityPreference: GraphicsQualityPreference;
  resolvedQuality: GraphicsQualityPreset;
  characterQuality: CharacterQualityLevel;
  loadedChunkCount?: number;
  nearChunkCount?: number;
  shadowsEnabled?: boolean;
  shadowsOverride?: ShadowsOverride;
  renderScale?: number;
  effectivePixelRatio?: number;
  adaptiveResolutionEnabled?: boolean;
  postProcessingEnabled?: boolean;
  skywayActiveVehicles?: number;
  skywayColliders?: number;
  worldColliderCount?: number;
}

export interface WorldPlanDebugTelemetry {
  showOverlay: boolean;
  roadNodes: number;
  roadEdges: number;
  connectedComponents: number;
  disconnectedEdges: number;
  deadEnds: number;
  overlappingRoadPairs: number;
  futureExpansionGates: number;
  anchorsChecked: number;
  anchorsOutsideActive: number;
  anchorsMissingGround: number;
  mission6BBridgeReady: boolean;
  mission7AnnexReady?: boolean;
  mission8SkyReady?: boolean;
  undergroundOverlayVisible?: boolean;
  sealedDoorsUnlocked?: boolean;
  rooftopRainEnabled?: boolean;
  mission8StormEnabled?: boolean;
  undergroundVolumes?: number;
  undergroundIssues?: string[];
  waterRoutesOverlayVisible?: boolean;
  underwaterIssues?: string[];
  totalColliders: number;
  issues: string[];
  timestamp: string | null;
}

export interface SkywayDebugTelemetry {
  showCollision: boolean;
  trafficDensity: number;
  segmentCount: number;
  disconnectedCount: number;
  corridorViolationCount: number;
  fallTestResult: string | null;
  safetyNetSaves: number;
  validationLines: string[];
}

export type ControlModePreference = 'auto' | 'mobile' | 'desktop';

export interface MobileControlSettings {
  modePreference: ControlModePreference;
  cameraSensitivity: number;
  invertCameraY: boolean;
  hapticsEnabled: boolean;
  tiltToSteer: boolean;
  touchControlsVisible: boolean;
}

export interface MobileTelemetryState {
  isTouchDevice: boolean;
  isMobileMode: boolean;
  settings: MobileControlSettings;
}

export type CameraFollowStrength = 'off' | 'low' | 'normal' | 'high';
export type CameraShakeLevel = 'off' | 'low' | 'normal';
export type CameraViewMode = 'follow' | 'wide' | 'cockpit';
export type CameraControllerMode =
  | 'foot'
  | 'flight'
  | 'ground_vehicle'
  | 'transit'
  | 'customize'
  | 'cutscene';
export type CameraForceMode =
  | 'auto'
  | 'foot'
  | 'flight'
  | 'ground_vehicle'
  | 'transit';

export interface CameraComfortSettings {
  followStrength: CameraFollowStrength;
  fovEffects: boolean;
  shakeLevel: CameraShakeLevel;
  rollWithBank: boolean;
  autoFollowOnFoot: boolean;
  recentreDelaySec: number;
  lookAhead: boolean;
  reducedMotion: boolean;
}

export interface CameraDebugTelemetry {
  activeMode: CameraControllerMode;
  vehicleClass: string | null;
  viewMode: CameraViewMode;
  yawErrorDeg: number;
  effectiveStiffness: number;
  fov: number;
  distance: number;
  collisionPulledIn: boolean;
  timeSinceManualLook: number;
  autoFollowEnabled: boolean;
  showVectors: boolean;
  showCollisionRays: boolean;
  forceMode: CameraForceMode;
  stiffnessOverride: number | null;
}

export interface DestructionTelemetry {
  activeFires: number;
  activeExplosions: number;
  scorchedCount: number;
  screenFlash: number;
  rainIntensity: number;
  weatherOverride: WeatherOverride;
  activeWeather: WeatherKind;
  fogIntensity: number;
  hurricaneIntensity: number;
  windSpeedMs: number;
  destructionLevel: DestructionLevel;
}

export interface EmergencyTelemetry {
  wantedLevel: number;
  wantedProgress: number;
  alertLabel: string;
  activePolice: number;
  activeFireTrucks: number;
  activeAmbulances: number;
  activeIncidents: number;
  firesExtinguished: number;
  civiliansTreated: number;
}

export type Act2MissionId =
  | 'dead_air'
  | 'blinkstorm'
  | 'hollow_city'
  | 'zero_second';

export type UpgradeId =
  | 'punch_damage'
  | 'health'
  | 'flight_speed'
  | 'boost_duration'
  | 'arc_overload'
  | 'pyro_surge'
  | 'tk_mastery'
  | 'rebirth_mastery'
  | 'sungaze_heat_capacity'
  | 'sungaze_heat_recovery'
  | 'sungaze_daybreak_cooldown';

export type UpgradeLevels = Record<UpgradeId, number>;

export type SungazeActiveForm =
  | 'none'
  | 'charging_sunbeam'
  | 'pinpoint'
  | 'sunbeam'
  | 'charging_daybreak'
  | 'daybreak';

export interface SungazeTelemetry {
  heat: number;
  maxHeat: number;
  baseMaxHeat: number;
  burnoutShrunk: boolean;
  overheated: boolean;
  overheatRemainingSec: number;
  daybreakCooldownSec: number;
  daybreakMaxCooldownSec: number;
  daybreakChargeProgress: number;
  sunbeamChargeProgress: number;
  activeForm: SungazeActiveForm;
  beamCutOffActive: boolean;
  daybreakBlockedReason: string | null;
  infiniteHeat: boolean;
  showDebugValues: boolean;
  unlockedPinpoint: boolean;
  unlockedSunbeam: boolean;
  unlockedDaybreak: boolean;
}

export type ShopCategory =
  | 'mall'
  | 'bistro'
  | 'cafe'
  | 'apparel'
  | 'tech'
  | 'medmart'
  | 'general';

export interface ShopCatalogItem {
  id: string;
  name: string;
  description: string;
  price: number;
  healAmount?: number;
  vitalityRegenSec?: number;
  energySurgeSec?: number;
  kineticBoostSec?: number;
  medkitCharges?: number;
}

export interface ShopSummary {
  id: string;
  name: string;
  subtitle: string;
  category: ShopCategory;
  district: string;
  regionId: RegionId;
  x: number;
  y: number;
  z: number;
  supportsUpgrades: boolean;
  discountPct: number;
  hasHoldUp: boolean;
}

export interface ActiveBuffsTelemetry {
  vitalityRegenSec: number;
  energySurgeSec: number;
  kineticBoostSec: number;
  medkitCharges: number;
  maxMedkitCharges: number;
}

export interface ActiveCourierRunState {
  id: string;
  fromShopName: string;
  targetShopId: string;
  targetShopName: string;
  targetX: number;
  targetZ: number;
  distanceMeters: number;
  timeRemaining: number;
  totalTime: number;
  rewardCredits: number;
  rewardEmbers: number;
}

export interface ActiveShopHoldUpState {
  shopId: string;
  shopName: string;
  district: string;
  x: number;
  z: number;
  suspectHealth: number;
  suspectMaxHealth: number;
  timeRemaining: number;
  rewardCredits: number;
  rewardEmbers: number;
}

export interface ShopsTelemetry {
  credits: number;
  insideShopId: string | null;
  insideShopName: string | null;
  activePrompt: string | null;
  activeShopModalId: string | null;
  activeShopName: string | null;
  activeShopSubtitle: string | null;
  activeShopCategory: ShopCategory | null;
  activeShopSupportsUpgrades: boolean;
  activeShopDiscountPct: number;
  catalog: ShopCatalogItem[];
  buffs: ActiveBuffsTelemetry;
  courier: ActiveCourierRunState | null;
  holdUp: ActiveShopHoldUpState | null;
  shops: ShopSummary[];
}

export type HideoutStationId =
  | 'mission_board'
  | 'upgrade_station'
  | 'genome_map'
  | 'files_terminal'
  | 'news_terminal'
  | 'memory_wall'
  | 'rest_cot'
  | 'reset_dummies'
  | 'talk_hale'
  | 'talk_drake'
  | 'talk_emily'
  | 'talk_kai'
  | 'talk_brian'
  | 'talk_mark'
  | 'exit_city';

export interface NestBroadcastDef {
  id: string;
  missionKey: 'mission2' | 'mission7' | 'mission8' | Act2MissionId;
  outcome: 'any' | 'spared' | 'absorbed';
  headline: string;
  banner: string;
  anchor: string;
  body: string;
  ticker: string;
}

export interface StratosphereTelemetry {
  active: boolean;
  factor: number;
  thinAirActive: boolean;
  thinAirEnabled: boolean;
  air: number;
  maxAir: number;
  airRatio: number;
  softCeilingActive: boolean;
  softCeilingPullRatio: number;
  altitudeMeters: number;
  showAirDebug: boolean;
  memoryMb: number;
  peakMemoryMb: number;
  climbsCompleted: number;
}

export interface BayTelemetry {
  inWater: boolean;
  submerged: boolean;
  swimmingFast: boolean;
  waterDepth: number;
  breath: number;
  maxBreath: number;
  breathRatio: number;
  gasping: boolean;
  infiniteBreath: boolean;
  fireFizzledFlash: boolean;
  hideSpotKind: 'pier' | 'barge' | 'buoy' | 'debris' | null;
  patrolDetectRatio: number;
  patrolAlertState: 'patrol' | 'investigate' | 'chase' | 'search';
  patrolActiveCount: number;
  sonarPingFlash: number;
  driftFogActive: boolean;
  driftFogPushRatio: number;
  driftIslandUnlocked: boolean;
  driftIslandReached: boolean;
  nearLighthouseLamp: boolean;
  lighthouseLit: boolean;
  showWaterRoutes: boolean;
  showBoatRadii: boolean;
  bayChunksLoaded: number;
  underwaterIssues: string[];
  nearestDiveSiteLabel: string | null;
}

export interface Mission8CompleteStats {
  elapsedSeconds: number;
  parries: number;
  highestAltitude: number;
  choice: 'spared' | 'absorbed';
}

export interface Mission8Telemetry {
  active: boolean;
  phase:
    | 'opening'
    | 'phase1'
    | 'phase2'
    | 'phase3'
    | 'choice'
    | 'dive'
    | 'complete'
    | 'act3_end'
    | 'days_later'
    | 'tbc';
  heIsLearning: boolean;
  learningRepeatCount: number;
  learningMoveName: string;
  showLearningDebug: boolean;
  counterActive: boolean;
  counterHint: string | null;
  lightningWarning: boolean;
  cryWeakHint: boolean;
  daybreakLocked: boolean;
  markAirRatio: number;
  markRecoveringAir: boolean;
  diveDistanceMeters: number;
  diveTargetMeters: number;
  diveTimeRemaining: number;
  diveBoostActive: boolean;
  diveFailedFlash: boolean;
  choiceHoldSpare: number;
  choiceHoldAbsorb: number;
  stats: Mission8CompleteStats | null;
}

export interface NestTrainingTelemetry {
  comboCount: number;
  maxCombo: number;
  /** 0..1 progress remaining in 5-hit combo timing window */
  comboWindowRatio: number;
  parryCount: number;
  dps: number;
  totalDamage: number;
}

export interface NestTelemetry {
  timeOfDay: number;
  clockText: string;
  phase: 'morning' | 'afternoon' | 'evening' | 'night';
  dayCyclePaused: boolean;
  activeSpace: string;
  playerX: number;
  playerZ: number;
  unlockedSpaces: string[];
  watchedBroadcasts: string[];
  availableBroadcasts: NestBroadcastDef[];
  memoryWallCount: number;
  memoryWallCapacity: number;
  haleConfession: HaleConfessionChoice | null;
  vaultMarkerActive: boolean;
  training: NestTrainingTelemetry;
  crewStatuses: Record<'drake' | 'emily' | 'kai' | 'brian' | 'mark', 'locked' | 'spared' | 'absorbed'>;
}

export type VaultDiscardKind = 'wanderer' | 'climber' | 'hulk';

export type VaultDiscardAIState =
  | 'patrol'
  | 'investigate'
  | 'chase'
  | 'search'
  | 'stunned'
  | 'calmed'
  | 'knocked_out';

export interface VaultTelemetry {
  sublevel: number;
  sublevelTitle: string;
  roomLabel: string;
  flashlightOn: boolean;
  inAtrium: boolean;
  flightAllowed: boolean;
  lowCeilingToast: string | null;
  noiseLevel: number;
  showNoiseMeter: boolean;
  commsStaticLevel: number;
  commsDead: boolean;
  discardsCalmed: number;
  discardsKnockedOut: number;
  discardsTotal: number;
  logsFound: number;
  logsTotal: number;
  sootheProgress: number;
  sootheTargetLabel: string | null;
  activeLogSubtitle: {
    code: string;
    speaker: 'GENESIS';
    text: string;
  } | null;
  showSublevel20Card: boolean;
  showToBeContinued: boolean;
  showDiscardDebug: boolean;
  discardAiEnabled: boolean;
  hazardActive: boolean;
  foreShadowBanner: string | null;
  observationChoiceMade: boolean;
  /** Mission 7 Part B (Sublevels -20 to -30) */
  partBActive?: boolean;
  showSublevel20IntroCard?: boolean;
  showSublevel30Card?: boolean;
  showPartBTbc?: boolean;
  rosaStatus?: 'waiting' | 'calmed' | 'following' | 'at_lift' | 'knocked_out';
  rosaCalmed?: boolean;
  rosaHurt?: boolean;
  rosaCrouchCalmProgress?: number;
  rosaToast?: string | null;
  activePodNote?: {
    subjectCode: string;
    status: 'empty' | 'cracked' | 'sealed';
    note: string;
  } | null;
  archivePylonsLit?: number;
  archivePylonsTotal?: number;
  finalLogPlaying?: boolean;
  finalLogLine?: {
    speaker: 'GENESIS' | 'PHONIX';
    code?: string;
    text: string;
  } | null;
  showAllPodNotes?: boolean;
  vesselRevealed?: boolean;
  partBLogsFound?: number;
  partBLogsTotal?: number;
  /** Mission 7 Part C (Hollow, The Touch, Ascent Shaft & Rooftop ending) */
  partCActive?: boolean;
  hollowVisible?: boolean;
  hollowPhase?: 'intro' | 'phase1' | 'phase2' | 'phase3' | 'calmed' | 'safe';
  hollowAgitation?: number;
  hollowAgitationMax?: number;
  hollowHintToast?: string | null;
  hollowPrompt?: string | null;
  hollowCalmed?: boolean;
  hollowHoldProgress?: number;
  hollowPlateStates?: { shoulder: boolean; back: boolean; arm: boolean };
  touchCutsceneActive?: boolean;
  touchMemoryIndex?: number;
  touchMemoryTitle?: string | null;
  touchMemoryCaption?: string | null;
  touchSubtitle?: { speaker: 'PHONIX' | 'HOLLOW'; text: string } | null;
  ascentActive?: boolean;
  ascentProgress?: number;
  postMissionSafe?: boolean;
  rooftopEndingActive?: boolean;
  rooftopEndingStage?: 'mark' | 'summary' | 'm8_title' | 'tbc';
  mission7CompleteSummary?: {
    elapsedSeconds: number;
    discardsCalmed: number;
    discardsKnockedOut: number;
    logsFound: number;
    logsTotal: number;
    rosaCalmed: boolean;
    discardsHarmed: 'none';
  } | null;
  showMission8TitleCard?: boolean;
  showPartCTbc?: boolean;
}

export interface Act2MissionSummary {
  id: Act2MissionId;
  title: string;
  hero: string;
  district: string;
  colorHex: string;
  status: 'locked' | 'available' | 'completed';
  x: number;
  y: number;
  z: number;
}

export interface KillaFileSummary {
  id: string;
  code: string;
  title: string;
  author: string;
  category: string;
  body: string;
  locationHint: string;
  regionName: string;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface StreetEventHudState {
  id: string;
  kind: 'mugging' | 'bridge_car' | 'mind_control';
  title: string;
  detail: string;
  rewardEmbers: number;
  x: number;
  y: number;
  z: number;
  progress: number;
  distanceMeters: number;
}

export interface FlightChallengeCourseSummary {
  id: string;
  title: string;
  district: string;
  startX: number;
  startY: number;
  startZ: number;
  bestMs: number | null;
  medal: 'none' | 'bronze' | 'silver' | 'gold';
}

export interface FlightChallengeHudState {
  activeChallengeId: string | null;
  activeTitle: string | null;
  passedRings: number;
  totalRings: number;
  elapsedMs: number;
  goldMs: number;
  silverMs: number;
  bronzeMs: number;
  nextRingPos: { x: number; y: number; z: number } | null;
  resultBanner: string | null;
  courses: FlightChallengeCourseSummary[];
}

export interface MinimapBuildingRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface Act2Telemetry {
  embers: number;
  upgrades: UpgradeLevels;
  hideoutVisited: boolean;
  act2Missions: Act2MissionSummary[];
  killaFiles: KillaFileSummary[];
  filesCollectedCount: number;
  totalKillaFiles: number;
  filesRevealedOnMap: boolean;
  activeStreetEvent: StreetEventHudState | null;
  flightChallenge: FlightChallengeHudState;
  hideoutStationPrompt: { station: HideoutStationId; label: string } | null;
  nearbyBuildings: MinimapBuildingRect[];
  interludeComingSoon: boolean;
  vaultFragments?: VaultFragmentId[];
  vaultUnlocked?: boolean;
  bossOrder?: BossOrderEntry[];
  showTutorialPrompts?: boolean;
  toneCounts?: ToneCounts;
  markSightingsCount?: number;
  nest?: NestTelemetry;
}

export interface PlayerTelemetry {
  speed: number;
  horizontalSpeed: number;
  altitude: number;
  stamina: number;
  maxStamina: number;
  energy: number;
  maxEnergy: number;
  permanentEnergy: boolean;
  health: number;
  maxHealth: number;
  movementState: MovementState;
  isGrounded: boolean;
  isFlying: boolean;
  position: {
    x: number;
    y: number;
    z: number;
  };
  facingYaw: number;
  pointerLocked: boolean;
  cameraDistance: number;
  selectedAbility: AbilityId;
  abilities: AbilitySlotInfo[];
  telekinesisTarget: TelekinesisTargetInfo | null;
  flightFlash: FlightFlashInfo | null;
  combat: CombatTelemetry;
  world: WorldTelemetry;
  transit: TransitTelemetry;
  homes: HomeTelemetry;
  shops: ShopsTelemetry;
  perf: PerfTelemetry;
  mobile: MobileTelemetryState;
  destruction: DestructionTelemetry;
  emergency: EmergencyTelemetry;
  playerCustomization: PlayerCustomization;
  mission: MissionTelemetry;
  act2: Act2Telemetry;
  heroPowers: HeroPowerSlotState[];
  allHeroPowers?: HeroPowerSlotState[];
  equippedLoadout?: (HeroPowerId | null)[];
  ember?: EmberRebirthTelemetry;
  sungaze?: SungazeTelemetry;
  heroChoices: Record<string, 'spared' | 'absorbed'>;
  sparedAllies: string[];
  cameraComfort?: CameraComfortSettings;
  cameraDebug?: CameraDebugTelemetry;
  skywayDebug?: SkywayDebugTelemetry;
  worldPlanDebug?: WorldPlanDebugTelemetry;
  bay?: BayTelemetry;
}

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** Whether the third-person camera raycast collides with this box */
  blockCamera?: boolean;
  tag?: string;
  /** Optional oriented box parameters (rotation around Y axis). */
  yaw?: number;
  cx?: number;
  cz?: number;
  halfW?: number;
  halfD?: number;
  /** Exclude from findGroundHeight (e.g. thin flying-only cables). */
  ignoreForGround?: boolean;
}

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  jump: boolean;
  descend: boolean;
}

export interface DamageEvent {
  targetId: string;
  amount: number;
  sourceAbility: DamageSource;
  hitPoint: { x: number; y: number; z: number };
  direction: { x: number; y: number; z: number };
  chainDepth: number;
  isHeavyBreak?: boolean;
}

export interface DamageableTarget {
  id: string;
  onDamage: (event: DamageEvent) => void;
}
