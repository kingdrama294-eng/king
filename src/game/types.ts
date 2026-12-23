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
  | 'story_transition'
  | 'hales_hideout'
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
  mindscapeMemoryEffect?: 'none' | 'birthday' | 'mother' | 'tanks' | 'screaming' | 'cold';
  mindscapeMemoryLabel?: string | null;
  mindscapeShatterFlash?: number;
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
  unlocked: boolean;
  variant: 'none' | 'resonance' | 'scorched';
  cooldown: number;
  cooldownRemaining: number;
  description: string;
}

export interface BossChoiceTelemetry {
  heroId: HeroId;
  bossLabel: string;
  powerName: string;
  spareHoldProgress: number;
  absorbHoldProgress: number;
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
  | 'rebirth_mastery';

export type UpgradeLevels = Record<UpgradeId, number>;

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
  | 'files_terminal'
  | 'talk_hale'
  | 'talk_drake'
  | 'talk_emily'
  | 'talk_kai'
  | 'exit_city';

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
  heroChoices: Record<string, 'spared' | 'absorbed'>;
  sparedAllies: string[];
  cameraComfort?: CameraComfortSettings;
  cameraDebug?: CameraDebugTelemetry;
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
}

export interface DamageableTarget {
  id: string;
  onDamage: (event: DamageEvent) => void;
}
