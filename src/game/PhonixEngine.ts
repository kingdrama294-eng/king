import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { AbilityManager } from './abilities/AbilityManager';
import { AbilityContext } from './abilities/AbilityTypes';
import { HeroPowerSystem } from './abilities/HeroPowerSystem';
import { EngineVehicleCandidate } from './audio/AudioEngine';
import { SoundEffects } from './audio/SoundEffects';
import { AudioBusVolumes, DEFAULT_AUDIO_VOLUMES } from './audio/SoundManifest';
import {
  CameraDebugOptions,
  CutsceneCameraOverride,
  GameplayCameraContext,
  RideCameraOverride,
  ThirdPersonCamera,
} from './camera/ThirdPersonCamera';
import {
  CameraVehicleClassKey,
  REDUCED_MOTION_CAMERA_PRESET,
} from './camera/CameraBalanceConfig';
import type { VehicleModelKind } from './world/VehicleModels';
import { CombatSystem } from './combat/CombatSystem';
import { ExplosionSystem } from './destruction/ExplosionSystem';
import { FireSystem } from './destruction/FireSystem';
import { EmergencyResponseManager } from './emergency/EmergencyResponseManager';
import { EncounterManager } from './enemies/EncounterManager';
import { DisturbanceBus } from './events/DisturbanceBus';
import { DialogueAudioAdapter, toDialogueLineState } from './mission/DialogueTypes';
import { CityMissionMarkers } from './mission/CityMissionMarkers';
import { OPEN_WORLD_HALE_COMMS } from './mission/DialogueData';
import { ATRIUM_BOUNDS } from './mission/KillaAtriumBuilder';
import { LAB_BOUNDS } from './mission/KillaLabBuilder';
import { Mission1PartAController } from './mission/Mission1PartAController';
import { Mission1PartBController } from './mission/Mission1PartBController';
import { Mission2PartAController } from './mission/Mission2PartAController';
import { Mission2PartBController } from './mission/Mission2PartBController';
import { Mission3PartAController } from './mission/Mission3PartAController';
import { Mission3PartBController } from './mission/Mission3PartBController';
import { Mission4PartAController } from './mission/Mission4PartAController';
import { Mission4PartBController } from './mission/Mission4PartBController';
import { Mission5PartAController } from './mission/Mission5PartAController';
import { Mission5PartBController } from './mission/Mission5PartBController';
import { SPIRE_BOUNDS } from './mission/ServerSpireBuilder';
import {
  addEmbersToSave,
  collectKillaFileInSave,
  DEFAULT_UPGRADES,
  ensureStorySave,
  getSparedAllies,
  getUpgradeMultipliers,
  HeroChoiceOutcome,
  loadStorySave,
  loadStorySaveCached,
  markHideoutVisitedInSave,
  Mission1SavedStats,
  purchaseUpgradeInSave,
  setFilesRevealedInSave,
  setHeroChoiceInSave,
  startNewStorySave,
  StoryCheckpointId,
  toggleAct2MissionCompleteInSave,
  updateStoryCheckpoint,
} from './mission/StorySave';
import {
  detectTouchDevice,
  loadSavedMobileSettings,
  resolveMobileControlsActive,
  saveMobileSettings,
  triggerHaptic,
} from './input/MobileInputSettings';
import { createMaterialLibrary, MaterialLibrary } from './materials/MaterialLibrary';
import { createProceduralTextures, TextureBundle } from './materials/ProceduralTextures';
import { CharacterAssetPool } from './npc/CharacterAssetPool';
import { CityRobotManager } from './npc/CityRobotManager';
import { PedestrianManager } from './npc/PedestrianManager';
import { CollisionWorld } from './physics/CollisionWorld';
import { PlayerCharacter } from './player/PlayerCharacter';
import { PlayerController } from './player/PlayerController';
import {
  detectGpuAndAutoQuality,
  getDestructionBudgetConfig,
  getQualityPresetConfig,
  GpuDetectionResult,
  loadSavedAudioVolumes,
  loadSavedCameraComfort,
  loadSavedCharacterQuality,
  loadSavedAdaptiveResEnabled,
  loadSavedDestructionLevel,
  loadSavedMouseSensitivity,
  loadSavedPlayerCustomization,
  loadSavedQualityPreference,
  loadSavedShadowsOverride,
  QualityPresetConfig,
  resolveEffectiveShadowsEnabled,
  resolveQualityPreset,
  saveAdaptiveResEnabled,
  saveAudioVolumes,
  saveCameraComfort,
  saveCharacterQuality,
  saveDestructionLevel,
  saveMouseSensitivity,
  savePlayerCustomization,
  saveQualityPreference,
  saveShadowsOverride,
} from './QualitySettings';
import { SkyTrafficSystem } from './traffic/SkyTrafficSystem';
import { TrafficManager } from './traffic/TrafficManager';
import { AirportSystem } from './transit/AirportSystem';
import { BusSystem } from './transit/BusSystem';
import { MarineTrafficSystem } from './transit/MarineTrafficSystem';
import { RailNetwork } from './transit/RailNetwork';
import { TrainSystem } from './transit/TrainSystem';
import { TransitAudioEmitter } from './transit/TransitTypes';
import {
  AbilityId,
  Act2MissionId,
  Act2Telemetry,
  CharacterExpression,
  CameraComfortSettings,
  CameraDebugTelemetry,
  CharacterQualityLevel,
  DataNodeSummary,
  DestructionLevel,
  DialogueLineState,
  EmoteId,
  GameMode,
  GraphicsQualityPreference,
  HeroId,
  HideoutStationId,
  MinimapBuildingRect,
  Mission3CompleteStats,
  Mission4CompleteStats,
  Mission5CompleteStats,
  Mission4FightLocationId,
  MissionTelemetry,
  MobileControlSettings,
  NightModeOverride,
  PlayerCustomization,
  PlayerTelemetry,
  ShadowsOverride,
  TransitTelemetry,
  UpgradeId,
  WeatherOverride,
  WorldDiscoveryState,
} from './types';
import { WORLD_COUNTRY_BOUNDS } from './world/WorldRegions';
import { PlayerVehicleSystem } from './vehicle/PlayerVehicleSystem';
import { ParticleEffects } from './vfx/ParticleEffects';
import { Act2CityLandmarks } from './world/Act2CityLandmarks';
import { AtmosphericController } from './world/AtmosphericController';
import { CityEnvironment } from './world/CityEnvironment';
import { CityShopSystem } from './world/CityShopSystem';
import { CitySkylineAdditions } from './world/CitySkylineAdditions';
import { HeroPromoBillboards } from './world/HeroPromoBillboards';
import { getSubDistrictAtPosition } from './world/DistrictDirectory';
import { DynamicObjectManager } from './world/DynamicObjectManager';
import {
  HalesHideoutController,
  HIDEOUT_SPAWN_POS,
  HIDEOUT_SPAWN_YAW,
  HIDEOUT_WORLD_BOUNDS,
} from './world/HalesHideoutBuilder';
import { HomeSystem } from './world/HomeSystem';
import { InteractiveWorld } from './world/InteractiveWorld';
import { InteriorLightPool } from './world/InteriorLightPool';
import { NightGlowPool } from './world/NightGlowPool';
import {
  FLIGHT_CHALLENGE_DEFS,
  KILLA_FILE_DEFS,
  OpenWorldActivities,
} from './world/OpenWorldActivities';
import { RoadNetwork } from './world/RoadNetwork';
import {
  HALCYON_CENTER_X,
  HALCYON_CENTER_Z,
  HALCYON_ROOF_Y,
  HalcyonTowerBuilder,
} from './world/HalcyonTowerBuilder';
import {
  STORM_DRAINS_ENTRY_X,
  STORM_DRAINS_ENTRY_Z,
  StormDrainsBuilder,
} from './world/StormDrainsBuilder';
import {
  LOWELL_CENTER_X,
  LOWELL_CENTER_Z,
  LOWELL_CLOCKTOWER_TOP_Y,
  LowellDistrictBuilder,
} from './world/LowellDistrictBuilder';
import { getTerrainHeight } from './world/TerrainHeight';
import { DISCOVERY_LOCATIONS, getRegionAtPosition } from './world/WorldRegions';
import { WorldStreamManager } from './world/WorldStreamManager';

export interface EngineCallbacks {
  onTelemetry: (telemetry: PlayerTelemetry) => void;
  onCustomizeZoomChange?: (distance: number) => void;
  onHideoutStationOpen?: (
    station: 'mission_board' | 'upgrade_station' | 'files_terminal',
  ) => void;
  onWebGLContextLost?: (lost: boolean) => void;
  onInitError?: (message: string) => void;
}

export class PhonixEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly timer = new THREE.Timer();
  private readonly isSoftwareGl: boolean;
  private readonly gpuDetection: GpuDetectionResult;
  private qualityPreference: GraphicsQualityPreference;
  private qualityConfig: QualityPresetConfig;
  private destructionLevel: DestructionLevel;
  private characterQuality: CharacterQualityLevel;
  private playerCustomization: PlayerCustomization;
  private isTouchDevice: boolean;
  private mobileSettings: MobileControlSettings;
  private isMobileMode: boolean;

  private readonly textures: TextureBundle;
  private readonly materialLib: MaterialLibrary;
  private readonly sharedNpcAssetPool: CharacterAssetPool;
  private readonly collisionWorld: CollisionWorld;
  private readonly particles: ParticleEffects;
  private readonly disturbances: DisturbanceBus;
  private readonly sound: SoundEffects;
  private readonly dynamicObjects: DynamicObjectManager;
  private readonly explosionSystem: ExplosionSystem;
  private readonly fireSystem: FireSystem;
  private readonly city: CityEnvironment;
  private readonly roadNetwork: RoadNetwork;
  private readonly railNetwork: RailNetwork;
  private readonly trainSystem: TrainSystem;
  private readonly busSystem: BusSystem;
  private readonly airportSystem: AirportSystem;
  private readonly interactiveWorld: InteractiveWorld;
  private readonly homeSystem: HomeSystem;
  private readonly cityShopSystem: CityShopSystem;
  private readonly pedestrians: PedestrianManager;
  private readonly cityRobots: CityRobotManager;
  private readonly traffic: TrafficManager;
  private readonly skyTraffic: SkyTrafficSystem;
  private readonly marineTraffic: MarineTrafficSystem;
  private readonly playerVehicles: PlayerVehicleSystem;
  private readonly combat: CombatSystem;
  private readonly emergencySystem: EmergencyResponseManager;
  private readonly encounters: EncounterManager;
  private readonly worldStream: WorldStreamManager;
  private readonly atmosphere: AtmosphericController;
  private readonly nightGlowPool: NightGlowPool;
  private readonly interiorLightPool: InteriorLightPool;
  private readonly playerCharacter: PlayerCharacter;
  private readonly playerController: PlayerController;
  private readonly thirdPersonCam: ThirdPersonCamera;
  private readonly abilityManager: AbilityManager;
  private readonly heroPowers: HeroPowerSystem;
  private readonly abilityContext: AbilityContext;
  private readonly envRT: THREE.WebGLRenderTarget;
  private composer?: EffectComposer;
  private composerTarget?: THREE.WebGLRenderTarget;
  private fxaaPass?: ShaderPass;
  private shadowsOverride: ShadowsOverride = 'auto';
  private effectiveShadowsEnabled = true;
  private adaptiveResolutionEnabled = true;
  private adaptiveScaleIndex = 0;
  private adaptiveEmaFrameMs = 16.67;
  private adaptivePressureAccumSec = 0;
  private adaptiveRecoveryAccumSec = 0;
  private adaptiveCooldownSec = 0;
  private appliedEffectivePixelRatio = 1;
  private pausedNeedsRender = true;

  private readonly pedPosScratch: THREE.Vector3[] = [];
  private readonly enemyPosScratch: THREE.Vector3[] = [];
  private readonly injuredScratch: { id: string; position: THREE.Vector3 }[] = [];
  private readonly audioEmitterScratch: TransitAudioEmitter[] = [];
  private readonly audioVehiclePoolScratch: EngineVehicleCandidate[] = [];
  private readonly audioVehiclesActiveScratch: EngineVehicleCandidate[] = [];
  private readonly audioCamDirScratch = new THREE.Vector3();
  private readonly pedVehicleObstaclesScratch: { position: THREE.Vector3; speed: number }[] = [];
  private readonly combinedBusObstaclesScratch: { id: string; position: THREE.Vector3; speed: number }[] = [];
  private readonly combinedTrafficObstaclesScratch: { position: THREE.Vector3; speed: number; width?: number }[] = [];
  private readonly seatPosScratch = new THREE.Vector3();
  private readonly seatLookScratch = new THREE.Vector3();
  private readonly titleIdleTarget = new THREE.Vector3(0, 62, -160);
  private readonly impactPosScratch = new THREE.Vector3();
  private readonly impactDirScratch = new THREE.Vector3();
  private lastDefeatedCount = 0;

  private frameId = 0;
  private disposed = false;
  private isPageHidden = typeof document !== 'undefined' ? document.hidden : false;
  private pointerLocked = false;
  private telemetryElapsed = 0;
  private isMapOpen = false;
  private isCustomizeOpen = false;
  private customizeZoomDistance = 3.2;
  private emoteCycleIndex = 0;
  private previewExpression: CharacterExpression | null = null;
  private mapCacheRefreshAccum = 0;
  private cachedDiscoveryStates: WorldDiscoveryState[] = [];
  private cachedDiscoveredCount = 1;
  private cachedExploredCells: string[] = [];
  private cachedNodeSummaries: DataNodeSummary[] = [];
  private cachedTransitStops: TransitTelemetry['stops'] = [];
  private cachedLiveVehicles: TransitTelemetry['liveVehicles'] = [];
  private contextLost = false;
  private avgFrameTimeMs = 16.67;
  private peakFrameTimeMs = 16.67;
  private lastDrawCalls = 0;
  private cachedHomesTelemetry: PlayerTelemetry['homes'] | null = null;
  private cachedShopsTelemetry: PlayerTelemetry['shops'] | null = null;
  private cachedEmergencyTelemetry: PlayerTelemetry['emergency'] | null = null;
  private cachedAct2Telemetry: Act2Telemetry | null = null;
  private cachedRegionId: PlayerTelemetry['world']['currentRegionId'] = 'central';
  private cachedRegionName = 'Central District';
  private cachedDistrictName = 'Founders Square';
  private cachedHeroChoicesSaveRef: unknown = null;
  private cachedHeroChoicesSnapshot: PlayerTelemetry['heroChoices'] = {};
  private cachedSparedAlliesSnapshot: PlayerTelemetry['sparedAllies'] = [];
  private shadowRefreshAccum = 0;
  private lastShadowSunX = Number.NaN;
  private lastShadowSunY = Number.NaN;
  private lastShadowSunZ = Number.NaN;
  private lastShadowTargetX = Number.NaN;
  private lastShadowTargetZ = Number.NaN;
  private lastShadowPlayerX = Number.NaN;
  private lastShadowPlayerZ = Number.NaN;

  // Story / Mode Orchestration
  private gameMode: GameMode = 'title';
  private missionPartA: Mission1PartAController | null = null;
  private missionPartB: Mission1PartBController | null = null;
  private mission2PartA: Mission2PartAController | null = null;
  private mission2PartB: Mission2PartBController | null = null;
  private mission3PartA: Mission3PartAController | null = null;
  private mission3PartB: Mission3PartBController | null = null;
  private mission4PartA: Mission4PartAController | null = null;
  private mission4PartB: Mission4PartBController | null = null;
  private mission5PartA: Mission5PartAController | null = null;
  private mission5PartB: Mission5PartBController | null = null;
  private mission5FailReason: string | null = null;
  private mission5FailTimer = 0;
  private mission5LastCheckpoint: StoryCheckpointId = 'mission5_part_a_intro';
  private emberLinkedEnemies = new Map<
    string,
    {
      remainingSec: number;
      attackTimer: number;
      fxTimer: number;
      variant: 'resonance' | 'scorched';
      explosionRadius: number;
      explosionDamage: number;
    }
  >();
  private lastMission3CamOverride: CutsceneCameraOverride | null = null;
  private readonly cityMissionMarkers: CityMissionMarkers;
  private readonly cityAdditions: CitySkylineAdditions;
  private readonly heroPromoBillboards: HeroPromoBillboards;
  private readonly halcyonTower: HalcyonTowerBuilder;
  private readonly stormDrains: StormDrainsBuilder;
  private readonly lowellDistrict: LowellDistrictBuilder;
  private readonly act2Landmarks: Act2CityLandmarks;
  private readonly halesHideout: HalesHideoutController;
  private readonly openWorldActivities: OpenWorldActivities;
  private readonly nearbyBuildingsScratch: MinimapBuildingRect[] = [];
  private dialogueAudioAdapter?: DialogueAudioAdapter;
  private keyEHeld = false;
  private keyQHeld = false;
  private powerUnlockBannerTimer = 0;
  private powerUnlockBannerText: string | null = null;
  private touchHoldInteract = false;
  private lastSpaceTapMs = 0;
  private isHideoutOverlayOpen = false;
  private basePunchDamageMult = 1.0;
  private lastMissionTickResult: ReturnType<Mission1PartAController['update']> | null = null;
  private lastPartBTickResult: ReturnType<Mission1PartBController['update']> | null = null;
  private lastMission2TickResult: ReturnType<Mission2PartAController['update']> | null = null;
  private lastMission2BTickResult: CutsceneCameraOverride | null = null;
  private lastHideoutCutsceneCam: CutsceneCameraOverride | undefined;
  private missionRebirthUsed = false;
  private missionRebirthInvulnTimer = 0;
  private missionPartARebirthNoticeTimer = 0;
  private hitPauseTimer = 0;
  private missionGameOver = false;
  private isPaused = false;
  private isInvincible = false;
  private devUnlockAllOverride = false;
  private mouseSensitivity = 1.0;
  private cameraComfort: CameraComfortSettings;
  private readonly camContextScratch: GameplayCameraContext = {};
  private readonly camVehicleStateScratch = {
    kind: 'sedan' as VehicleModelKind,
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    velocity: new THREE.Vector3(),
    steerNorm: 0,
    isBoosting: false,
    isReversing: false,
    isHandbrake: false,
    upDotWorldUp: 1,
    length: 4.5,
    height: 1.5,
    width: 1.9,
  };
  private readonly camRideOverrideScratch: RideCameraOverride = {
    mode: 'chase',
    seatPos: new THREE.Vector3(),
    lookDir: new THREE.Vector3(0, 0, -1),
    chaseDistance: 7.4,
  };
  private activeCityMarkerLabel: string | null = null;
  private activeAct2MarkerLabel: string | null = null;
  private nearbyFilePrompt: string | null = null;
  private storyTransitionStats: Mission1SavedStats | null = null;
  private openWorldComms: DialogueLineState | null = null;
  private openWorldCommsTimer = 0;
  private openWorldUnlockBannerTimer = 0;
  private comingSoonBannerTimer = 0;
  private interludeComingSoonTimer = 0;

  constructor(
    private readonly container: HTMLElement,
    private readonly callbacks: EngineCallbacks,
  ) {
    this.gpuDetection = detectGpuAndAutoQuality();
    this.isSoftwareGl = this.gpuDetection.isSoftwareGl;
    this.qualityPreference = loadSavedQualityPreference();
    this.shadowsOverride = loadSavedShadowsOverride();
    this.adaptiveResolutionEnabled = loadSavedAdaptiveResEnabled();
    const resolvedQuality = resolveQualityPreset(this.qualityPreference, this.gpuDetection);
    this.qualityConfig = getQualityPresetConfig(resolvedQuality);
    this.effectiveShadowsEnabled = resolveEffectiveShadowsEnabled(
      this.qualityConfig,
      this.shadowsOverride,
      this.isSoftwareGl,
    );
    this.characterQuality = loadSavedCharacterQuality(resolvedQuality);
    this.playerCustomization = loadSavedPlayerCustomization();
    this.isTouchDevice = detectTouchDevice();
    this.mobileSettings = loadSavedMobileSettings();
    this.mouseSensitivity = loadSavedMouseSensitivity();
    this.cameraComfort = loadSavedCameraComfort();
    this.isMobileMode = resolveMobileControlsActive(
      this.mobileSettings.modePreference,
      this.isTouchDevice,
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      // Keep preserveDrawingBuffer off for GPU efficiency; captureScreenshotDataUrl renders synchronously on demand.
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.info.autoReset = false;
    this.appliedEffectivePixelRatio = this.getEffectivePixelRatio();
    this.renderer.setPixelRatio(this.appliedEffectivePixelRatio);
    this.renderer.shadowMap.enabled = this.effectiveShadowsEnabled;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = this.effectiveShadowsEnabled;
    this.renderer.shadowMap.type = this.qualityConfig.shadowMapType;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Procedural Studio Environment Reflections (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Materials & Textures
    const maxAnisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy() || 1,
    );
    this.textures = createProceduralTextures(maxAnisotropy);
    this.materialLib = createMaterialLibrary(this.textures);
    this.sharedNpcAssetPool = new CharacterAssetPool();

    // Core Subsystems
    this.collisionWorld = new CollisionWorld();
    this.collisionWorld.setTerrainHeightFn(getTerrainHeight);
    this.particles = new ParticleEffects(this.scene);
    this.disturbances = new DisturbanceBus();
    this.sound = new SoundEffects(loadSavedAudioVolumes(DEFAULT_AUDIO_VOLUMES));
    this.dynamicObjects = new DynamicObjectManager(
      this.collisionWorld,
      this.particles,
    );
    this.destructionLevel = loadSavedDestructionLevel();
    const destructionBudget = getDestructionBudgetConfig(this.destructionLevel);
    this.explosionSystem = new ExplosionSystem(
      this.scene,
      this.collisionWorld,
      this.particles,
      this.dynamicObjects,
      this.disturbances,
      this.sound,
    );
    this.fireSystem = new FireSystem(
      this.scene,
      this.collisionWorld,
      this.particles,
      this.dynamicObjects,
      this.disturbances,
      this.sound,
    );
    this.explosionSystem.setDestructionBudget(destructionBudget);
    this.fireSystem.setDestructionBudget(destructionBudget);
    this.city = new CityEnvironment(
      this.scene,
      this.materialLib,
      this.collisionWorld,
      this.dynamicObjects,
    );
    this.roadNetwork = new RoadNetwork(
      this.scene,
      this.materialLib,
      this.collisionWorld,
    );
    this.interactiveWorld = new InteractiveWorld(
      this.scene,
      this.collisionWorld,
      this.particles,
      this.sound,
    );
    this.cityMissionMarkers = new CityMissionMarkers(this.scene);
    this.cityAdditions = new CitySkylineAdditions(this.scene, this.collisionWorld);
    this.heroPromoBillboards = new HeroPromoBillboards(this.scene, this.collisionWorld);
    this.halcyonTower = new HalcyonTowerBuilder(this.scene, this.collisionWorld);
    this.stormDrains = new StormDrainsBuilder(this.scene, this.collisionWorld);
    this.lowellDistrict = new LowellDistrictBuilder(this.scene, this.collisionWorld);
    this.act2Landmarks = new Act2CityLandmarks(this.scene, this.collisionWorld);
    this.halesHideout = new HalesHideoutController(this.scene, this.collisionWorld);
    this.heroPowers = new HeroPowerSystem(this.scene);
    const bootSave = loadStorySave();
    if (bootSave) {
      this.heroPowers.syncChoices(bootSave.choices.heroes);
      this.halesHideout.setDrakeOutcome(bootSave.choices.heroes['drake'] ?? null);
      const blinkDone = bootSave.act2Completed.includes('blinkstorm');
      const hollowDone = bootSave.act2Completed.includes('hollow_city');
      this.halesHideout.setEmilyOutcome(bootSave.choices.heroes['emily'] ?? null, blinkDone);
      this.halesHideout.setKaiOutcome(bootSave.choices.heroes['kai'] ?? null, hollowDone);
      const deadAirDone = bootSave.act2Completed.includes('dead_air');
      this.act2Landmarks.setKlaxonDefeated(deadAirDone);
      this.cityAdditions.setKlaxonDefeated(deadAirDone);
      this.cityAdditions.setBlinkDefeated(blinkDone);
      this.cityAdditions.setMarionetteDefeated(hollowDone);
      this.lowellDistrict.setRecoveredCiviliansVisible(hollowDone);
    }
    this.openWorldActivities = new OpenWorldActivities(
      this.scene,
      this.particles,
      this.sound,
    );
    this.homeSystem = new HomeSystem(
      this.scene,
      this.materialLib,
      this.collisionWorld,
      this.sound,
      (text, duration) => this.interactiveWorld.showBanner(text, duration),
    );
    this.cityShopSystem = new CityShopSystem(
      this.scene,
      this.materialLib,
      this.collisionWorld,
      this.sharedNpcAssetPool,
      this.homeSystem,
      this.sound,
      {
        onHealPlayer: (amount) => this.playerController.heal(amount),
        onAddEmbers: (amount) => addEmbersToSave(amount),
        onImpactVfx: (pos, colorHex) =>
          this.particles.emitBurst(pos, 10, colorHex, 5.5, 0.35, 8.0, 1.2),
        onDispatchCrime: (pos, label) => {
          this.interactiveWorld.showBanner(label, 3.6);
          this.emergencySystem.reportPlayerCrime(0.25, pos.x, pos.y, pos.z);
        },
        onBanner: (text, duration) =>
          this.interactiveWorld.showBanner(text, duration),
      },
    );
    this.interactiveWorld.setRewardCallbacks({
      onLocationDiscovered: (_locId, name) => {
        this.homeSystem.addCredits(8000, `Sector Mapped: ${name}`);
        this.refreshMapCaches();
      },
      onShardCollected: (_shardId, name, kind) => {
        this.homeSystem.addCredits(15000, `Synced ${name}`);
        this.abilityManager.restoreEnergy(35);
        if (kind === 'resistance_terminal') {
          this.playerController.heal(20);
        }
        if (this.isMobileMode || this.isTouchDevice) {
          triggerHaptic([12, 18, 26], this.mobileSettings.hapticsEnabled);
        }
        this.refreshMapCaches();
        this.emitTelemetry();
      },
    });
    this.railNetwork = new RailNetwork(
      this.scene,
      this.materialLib,
      this.collisionWorld,
    );
    this.trainSystem = new TrainSystem(
      this.scene,
      this.materialLib,
      this.collisionWorld,
      this.railNetwork,
      this.sharedNpcAssetPool,
    );
    this.busSystem = new BusSystem(
      this.scene,
      this.materialLib,
      this.collisionWorld,
      this.roadNetwork.signalController,
      this.sharedNpcAssetPool,
    );
    this.airportSystem = new AirportSystem(
      this.scene,
      this.materialLib,
      this.collisionWorld,
      this.sound,
      this.sharedNpcAssetPool,
    );

    // Living World, Traffic, Drivable Cars, Combat & Hostile Encounters
    this.pedestrians = new PedestrianManager(
      this.scene,
      this.collisionWorld,
      this.disturbances,
    );
    this.pedestrians.setSoundEffects(this.sound);
    this.pedestrians.registerTransitCommuters([
      ...this.busSystem.getStopWaitPoints(),
      ...this.railNetwork.getStopWaitPoints(),
    ]);
    this.cityRobots = new CityRobotManager(this.scene, this.collisionWorld);
    this.traffic = new TrafficManager(
      this.scene,
      this.materialLib,
      this.collisionWorld,
      this.dynamicObjects,
      this.roadNetwork.signalController,
      this.sharedNpcAssetPool,
    );
    this.traffic.setSoundEffects(this.sound);
    this.traffic.setDoorApproachCallback((x, z) =>
      this.cityShopSystem.notifyNpcDoorApproach(x, z),
    );
    this.skyTraffic = new SkyTrafficSystem(
      this.scene,
      this.materialLib,
      this.sharedNpcAssetPool,
    );
    this.marineTraffic = new MarineTrafficSystem(this.scene, this.materialLib);
    this.playerVehicles = new PlayerVehicleSystem(
      this.scene,
      this.materialLib,
      this.collisionWorld,
      this.dynamicObjects,
      this.traffic,
      this.sound,
    );

    this.playerCharacter = new PlayerCharacter(
      this.playerCustomization,
      this.characterQuality,
    );
    this.scene.add(this.playerCharacter.root);
    this.playerController = new PlayerController(
      this.playerCharacter,
      this.collisionWorld,
    );
    this.playerController.setSoundEffects(this.sound);

    this.combat = new CombatSystem(
      this.scene,
      this.collisionWorld,
      this.particles,
      this.disturbances,
      this.sound,
    );
    this.combat.onPlayerHit = (guarded) => {
      if (this.isMobileMode || this.isTouchDevice) {
        triggerHaptic(
          guarded ? [14] : [35, 25, 55],
          this.mobileSettings.hapticsEnabled,
        );
      }
    };
    this.combat.onMeleeHit = () => {
      if (this.isMobileMode || this.isTouchDevice) {
        triggerHaptic([18], this.mobileSettings.hapticsEnabled);
      }
    };
    this.combat.onMeleeStrikeAt = (pos, radius, dmg) =>
      this.cityShopSystem.applyDamageAt(pos, radius, dmg);

    this.emergencySystem = new EmergencyResponseManager(
      this.scene,
      this.materialLib,
      this.collisionWorld,
      this.sound,
      this.sharedNpcAssetPool,
    );
    this.emergencySystem.setCallbacks({
      onFireOfficerShot: (origin, dir, speed, damage, isElite, attackerId) =>
        this.combat.fireEnemyProjectile(
          origin,
          dir,
          speed,
          damage,
          isElite,
          attackerId,
        ),
      onApplyWaterSuppression: (x, y, z, radius, strength) =>
        this.fireSystem.applyWaterSuppression(x, y, z, radius, strength),
      onTreatInjuredNear: (x, y, z, radius) =>
        this.pedestrians.treatInjuredNear(x, y, z, radius),
      onDispatchAlert: (bannerText) =>
        this.interactiveWorld.showBanner(bannerText, 3.2),
      onIgniteFire: (x, y, z, radius) => {
        this.fireSystem.igniteRadius(
          this.seatPosScratch.set(x, y, z),
          radius,
          18,
        );
      },
      onAwardEmbers: (amount, reason) => {
        if (amount > 0) {
          addEmbersToSave(amount);
        }
        if (reason) {
          this.interactiveWorld.showBanner(reason, 3.4);
        }
      },
    });

    this.encounters = new EncounterManager(
      this.scene,
      this.collisionWorld,
      this.particles,
      this.disturbances,
      this.sound,
      {
        fireProjectile: (origin, dir, speed, damage, isElite, attackerId) =>
          this.combat.fireEnemyProjectile(
            origin,
            dir,
            speed,
            damage,
            isElite,
            attackerId,
          ),
        heavySlam: (origin, radius, damage) =>
          this.combat.executeHeavySlam(
            origin,
            radius,
            damage,
            this.playerController,
          ),
      },
    );

    this.pedestrians.setCharacterQuality(this.characterQuality);
    this.encounters.setCharacterQuality(this.characterQuality);
    this.emergencySystem.setCharacterQuality(this.characterQuality);

    this.worldStream = new WorldStreamManager(
      this.scene,
      this.materialLib,
      this.collisionWorld,
      this.dynamicObjects,
      this.particles,
      this.interactiveWorld,
      this.pedestrians,
      this.traffic,
      this.encounters,
    );

    this.atmosphere = new AtmosphericController(
      this.scene,
      this.city.sunLight,
      this.city.hemiLight,
      this.city.rimLight,
    );
    this.atmosphere.onLightningStrike = () => {
      this.sound.playThunder();
    };
    this.nightGlowPool = new NightGlowPool(this.scene);
    this.interiorLightPool = new InteriorLightPool(this.scene);

    this.thirdPersonCam = new ThirdPersonCamera(
      width / height,
      this.collisionWorld,
    );
    this.thirdPersonCam.mouseSensitivity = this.mouseSensitivity;
    this.thirdPersonCam.invertY = this.mobileSettings.invertCameraY;
    this.thirdPersonCam.setComfortSettings(this.cameraComfort);
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );

    this.explosionSystem.setCallbacks({
      onIgniteRadius: (origin, radius, heat) =>
        this.fireSystem.igniteRadius(origin, radius, heat),
      onBlastTrafficVehicles: (origin, radius, damage, impulse) =>
        this.traffic.applyExplosionBlast(origin, radius, damage, impulse),
      onBlastDrivenVehicle: (origin, radius, damage, impulse) =>
        this.playerVehicles.applyExplosionBlast(origin, radius, damage, impulse),
      onBlastPedestrians: (origin, radius, damage) =>
        this.pedestrians.reactToBlast(origin, radius, damage),
      onBlastHazardCheck: (origin, radius, damage) =>
        this.fireSystem.igniteRadius(origin, radius * 0.8, damage * 0.75),
      onShakeCamera: (amount) => {
        this.thirdPersonCam.addShake(amount);
        if (amount >= 0.14 && (this.isMobileMode || this.isTouchDevice)) {
          triggerHaptic([28, 22, 42], this.mobileSettings.hapticsEnabled);
        }
      },
      onIncident: (event) => this.emergencySystem.reportIncident(event),
    });

    this.fireSystem.setCallbacks({
      onTriggerExplosion: (pos, size, debrisColor) =>
        this.explosionSystem.triggerExplosion(
          {
            position: pos,
            size,
            source: 'world',
            customDebrisColor: debrisColor,
          },
          this.playerController,
          this.encounters.getEnemies(),
          this.thirdPersonCam.camera.position,
        ),
      onSpawnScorchMark: (x, y, z, radius) =>
        this.explosionSystem.spawnScorchMark(x, y, z, radius),
      onIgniteTrafficRadius: (origin, radius, heat) => {
        this.traffic.igniteInRadius(origin, radius, heat);
        this.playerVehicles.igniteInRadius(origin, radius, heat);
      },
      onPedestrianHeatCheck: (origin, radius, heat) =>
        this.pedestrians.reactToHeat(origin, radius, heat),
    });

    this.dynamicObjects.onPropImpact = (prop, impactSpeed, hitPoint) => {
      if (prop.destruction?.explosive && impactSpeed >= 12) {
        this.dynamicObjects.damageProp(prop, 99999);
        this.explosionSystem.triggerExplosion(
          {
            position: hitPoint,
            size: prop.destruction.explosive.size,
            source: 'player',
            customDebrisColor: prop.destruction.debrisColor,
          },
          this.playerController,
          this.encounters.getEnemies(),
          this.thirdPersonCam.camera.position,
        );
      } else if (impactSpeed >= 13 && prop.weight >= 3.0) {
        this.explosionSystem.triggerExplosion(
          {
            position: hitPoint,
            size: 'small',
            source: 'player',
            customDebrisColor: prop.destruction?.debrisColor,
          },
          this.playerController,
          this.encounters.getEnemies(),
          this.thirdPersonCam.camera.position,
        );
      }
    };

    this.dynamicObjects.onPropBroken = (_prop, pos, debrisColor) => {
      this.sound.playPropShatter();
      this.explosionSystem.spawnDebrisBurst(pos, 10, debrisColor, 6.8, 0.85);
    };

    this.dynamicObjects.onPropExplode = (_prop, pos, size, debrisColor) => {
      this.explosionSystem.triggerExplosion(
        {
          position: pos,
          size,
          source: 'player',
          customDebrisColor: debrisColor,
        },
        this.playerController,
        this.encounters.getEnemies(),
        this.thirdPersonCam.camera.position,
      );
    };

    this.traffic.onVehicleBurnTick = (pos) => {
      this.fireSystem.ignitePoint(pos, 1.45, 1.4);
    };
    this.traffic.onVehicleExplode = (pos, size, debrisColor) => {
      this.explosionSystem.triggerExplosion(
        {
          position: pos,
          size,
          source: 'world',
          customDebrisColor: debrisColor,
        },
        this.playerController,
        this.encounters.getEnemies(),
        this.thirdPersonCam.camera.position,
      );
    };
    this.traffic.onCrashSparks = (pos) => {
      this.particles.emitBurst(pos, 10, 0xfbbf24, 6.5, 0.35, 10, 2.2);
      this.sound.playImpactCrash(pos, true);
    };

    this.playerVehicles.onVehicleBurnTick = (pos) => {
      this.fireSystem.ignitePoint(pos, 1.4, 1.4);
    };
    this.playerVehicles.onForceDisembarkRequired = () => {
      if (this.playerController.isRiding()) {
        this.playerController.disembarkRide();
      }
    };
    this.playerVehicles.onVehicleExplode = (pos, size, debrisColor) => {
      this.explosionSystem.triggerExplosion(
        {
          position: pos,
          size,
          source: 'world',
          customDebrisColor: debrisColor,
        },
        this.playerController,
        this.encounters.getEnemies(),
        this.thirdPersonCam.camera.position,
      );
    };
    this.playerVehicles.onCrashSparks = (pos) => {
      this.particles.emitBurst(pos, 12, 0xfbbf24, 7.2, 0.38, 11, 2.4);
    };

    this.abilityManager = new AbilityManager();
    this.abilityContext = {
      scene: this.scene,
      camera: this.thirdPersonCam.camera,
      playerController: this.playerController,
      playerCharacter: this.playerCharacter,
      collisionWorld: this.collisionWorld,
      dynamicObjects: this.dynamicObjects,
      particles: this.particles,
      energy: this.abilityManager,
      getEnemies: () => this.getActiveHostileEnemies(),
      disturbances: this.disturbances,
      sound: this.sound,
      onPositionWarped: (newPos) => {
        this.worldStream.prewarmAround(newPos.x, newPos.z);
        this.worldStream.update(0.016, newPos, this.thirdPersonCam.camera);
        this.interactiveWorld.update(0.016, newPos);
        this.thirdPersonCam.triggerFlashWarp(newPos);
        this.markShadowsDirty();
      },
      onTriggerExplosion: (pos, size, debrisColor) => {
        if (this.gameMode === 'mission2_part_a' && this.mission2PartA) {
          this.mission2PartA.handlePlayerImpact(
            pos,
            pos.clone().sub(this.playerController.position),
            5.2,
            120,
          );
        }
        if (this.gameMode === 'mission2_part_b' && this.mission2PartB) {
          this.mission2PartB.onPlayerAttackTriggered(this.playerController);
        }
        if (this.gameMode === 'mission3_part_a' && this.mission3PartA) {
          this.mission3PartA.handlePlayerImpact(pos, 5.5, 115);
        }
        if (this.gameMode === 'mission3_part_b' && this.mission3PartB) {
          this.mission3PartB.handlePlayerImpact(pos, 5.5, 115);
        }
        if (this.gameMode === 'mission4_part_a' && this.mission4PartA) {
          this.mission4PartA.handlePlayerImpact(pos, 5.5, 95);
        }
        if (this.gameMode === 'mission4_part_b' && this.mission4PartB) {
          this.mission4PartB.handlePlayerImpact(pos, 5.5, 95);
        }
        if (this.gameMode === 'mission5_part_a' && this.mission5PartA) {
          this.mission5PartA.applyPlayerAttackAt(pos, 5.5, 95);
        }
        if (this.gameMode === 'mission5_part_b' && this.mission5PartB) {
          this.mission5PartB.handlePlayerImpact(pos, 5.5, 95);
        }
        if (this.gameMode === 'open_world') {
          this.openWorldActivities.handlePlayerPowerOrStrikeImpact(pos, 5.5, 95);
          this.checkCivicAssist(pos, 5.5, 95);
        }
        this.explosionSystem.triggerExplosion(
          {
            position: pos,
            size,
            source: 'player',
            customDebrisColor: debrisColor,
          },
          this.playerController,
          this.getActiveHostileEnemies(),
          this.thirdPersonCam.camera.position,
        );
      },
      onIgnitePoint: (pos, radius, duration) => {
        const ignited = this.fireSystem.ignitePoint(pos, radius, duration);
        if (ignited) {
          this.emergencySystem.reportIncident({
            kind: 'fire',
            x: pos.x,
            y: pos.y,
            z: pos.z,
            severity: 'small',
            source: 'player',
          });
        }
        return ignited;
      },
      onIgniteRadius: (origin, radius, heat) => {
        this.fireSystem.igniteRadius(origin, radius, heat);
        if (heat >= 14) {
          this.emergencySystem.reportIncident({
            kind: 'fire',
            x: origin.x,
            y: origin.y,
            z: origin.z,
            severity: radius >= 5 ? 'medium' : 'small',
            source: 'player',
          });
        }
      },
      onIgniteProp: (prop, heat) => {
        const ignited = this.fireSystem.igniteProp(prop, heat);
        if (ignited) {
          this.emergencySystem.reportIncident({
            kind: 'fire',
            x: prop.mesh.position.x,
            y: prop.mesh.position.y,
            z: prop.mesh.position.z,
            severity: 'small',
            source: 'player',
          });
        }
        return ignited;
      },
    };

    this.abilityManager.flight.onLockedAttempt = () => {
      if (this.gameMode === 'mission1_part_a') {
        this.missionPartA?.notifyFlightLockedAttempt();
        this.emitTelemetry();
      }
    };

    this.applySavedUpgrades(false);
    this.applyQualitySettings(this.qualityPreference);
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.thirdPersonCam.camera);
    }

    this.applyWorldVisibilityForMode('title');
    this.refreshMapCaches();
    this.bindEvents();
    this.emitTelemetry();
    this.startLoop();
  }

  private static readonly ADAPTIVE_SCALE_STEPS: readonly number[] = [
    1.0, 0.85, 0.72, 0.62,
  ];

  private getCurrentAdaptiveScale(): number {
    if (!this.adaptiveResolutionEnabled) return 1.0;
    const raw =
      PhonixEngine.ADAPTIVE_SCALE_STEPS[
        Math.min(
          this.adaptiveScaleIndex,
          PhonixEngine.ADAPTIVE_SCALE_STEPS.length - 1,
        )
      ];
    return Math.max(this.qualityConfig.minAdaptiveScale, raw);
  }

  private getEffectivePixelRatio(): number {
    const cap = this.isSoftwareGl
      ? Math.min(1.0, this.qualityConfig.pixelRatioCap)
      : this.qualityConfig.pixelRatioCap;
    const baseDpr = this.isSoftwareGl
      ? cap
      : Math.min(window.devicePixelRatio || 1, cap);
    const scaled = baseDpr * this.getCurrentAdaptiveScale();
    return Math.max(0.55, Number(scaled.toFixed(2)));
  }

  private updateAdaptiveResolution(frameMs: number, dt: number): void {
    if (!this.adaptiveResolutionEnabled || this.contextLost) return;
    // Ignore pause, title screen, or large tab-switch spikes
    if (
      this.isPaused ||
      this.missionGameOver ||
      this.gameMode === 'title' ||
      this.gameMode === 'story_transition' ||
      frameMs <= 0.5 ||
      frameMs > 250
    ) {
      return;
    }

    // Smooth measured frame time with conservative EMA to resist single-frame jitter
    this.adaptiveEmaFrameMs = THREE.MathUtils.lerp(
      this.adaptiveEmaFrameMs,
      frameMs,
      0.08,
    );

    if (this.adaptiveCooldownSec > 0) {
      this.adaptiveCooldownSec = Math.max(0, this.adaptiveCooldownSec - dt);
      return;
    }

    const maxIdx = PhonixEngine.ADAPTIVE_SCALE_STEPS.length - 1;
    const minScale = this.qualityConfig.minAdaptiveScale;

    if (this.adaptiveEmaFrameMs > 26.5) {
      this.adaptivePressureAccumSec += dt;
      this.adaptiveRecoveryAccumSec = 0;
      if (this.adaptivePressureAccumSec >= 1.8 && this.adaptiveScaleIndex < maxIdx) {
        const nextScale = PhonixEngine.ADAPTIVE_SCALE_STEPS[this.adaptiveScaleIndex + 1];
        if (nextScale >= minScale - 0.01 || this.getCurrentAdaptiveScale() > minScale + 0.02) {
          this.adaptiveScaleIndex++;
          this.adaptivePressureAccumSec = 0;
          this.adaptiveCooldownSec = 2.6;
          this.applyActiveResolutionIfChanged();
        }
      }
    } else if (this.adaptiveEmaFrameMs < 15.8 && this.adaptiveScaleIndex > 0) {
      this.adaptiveRecoveryAccumSec += dt;
      this.adaptivePressureAccumSec = 0;
      if (this.adaptiveRecoveryAccumSec >= 4.5) {
        this.adaptiveScaleIndex--;
        this.adaptiveRecoveryAccumSec = 0;
        this.adaptiveCooldownSec = 3.0;
        this.applyActiveResolutionIfChanged();
      }
    } else {
      // Hysteresis deadband prevents oscillation
      this.adaptivePressureAccumSec = Math.max(0, this.adaptivePressureAccumSec - dt * 0.5);
      this.adaptiveRecoveryAccumSec = Math.max(0, this.adaptiveRecoveryAccumSec - dt * 0.5);
    }
  }

  private applyActiveResolutionIfChanged(): void {
    const nextPr = this.getEffectivePixelRatio();
    if (Math.abs(nextPr - this.appliedEffectivePixelRatio) <= 0.02) return;
    this.appliedEffectivePixelRatio = nextPr;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(nextPr);
    this.renderer.setSize(width, height);
    if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
      this.composer.setPixelRatio(nextPr);
      this.composer.setSize(width, height);
      if (this.fxaaPass) {
        this.fxaaPass.material.uniforms['resolution'].value.set(
          1 / Math.max(1, width * nextPr),
          1 / Math.max(1, height * nextPr),
        );
      }
    }
    this.pausedNeedsRender = true;
  }

  private disposeComposer(): void {
    this.fxaaPass?.dispose();
    this.fxaaPass = undefined;
    this.composer?.dispose();
    this.composer = undefined;
    this.composerTarget?.dispose();
    this.composerTarget = undefined;
  }

  private ensureComposer(width: number, height: number, pixelRatio: number): void {
    if (!this.composer) {
      // Explicitly disable multisampling on composer render target to avoid unnecessary MSAA cost
      const rtW = Math.max(1, Math.floor(width * pixelRatio));
      const rtH = Math.max(1, Math.floor(height * pixelRatio));
      this.composerTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
        type: THREE.UnsignedByteType,
        samples: 0,
      });
      this.composer = new EffectComposer(this.renderer, this.composerTarget);
      this.composer.addPass(
        new RenderPass(this.scene, this.thirdPersonCam.camera),
      );
      this.composer.addPass(new OutputPass());
      this.fxaaPass = new ShaderPass(FXAAShader);
      this.composer.addPass(this.fxaaPass);
    }
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    if (this.fxaaPass) {
      this.fxaaPass.material.uniforms['resolution'].value.set(
        1 / Math.max(1, width * pixelRatio),
        1 / Math.max(1, height * pixelRatio),
      );
    }
  }

  /**
   * Renders one synchronous frame and returns a PNG data URL so screenshots / photo mode
   * keep working reliably with preserveDrawingBuffer: false.
   */
  public captureScreenshotDataUrl(type: 'image/png' | 'image/jpeg' = 'image/png', quality = 0.92): string | null {
    if (this.disposed || this.contextLost) return null;
    try {
      if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.thirdPersonCam.camera);
      }
      return this.renderer.domElement.toDataURL(type, quality);
    } catch {
      return null;
    }
  }

  private applyQualitySettings(pref: GraphicsQualityPreference): void {
    this.qualityPreference = pref;
    const resolved = resolveQualityPreset(pref, this.gpuDetection);
    const cfg = getQualityPresetConfig(resolved);
    this.qualityConfig = cfg;

    // Reset adaptive scaling gently on explicit preset change
    this.adaptiveScaleIndex = 0;
    this.adaptivePressureAccumSec = 0;
    this.adaptiveRecoveryAccumSec = 0;
    this.adaptiveCooldownSec = 2.0;

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const pixelRatio = this.getEffectivePixelRatio();
    this.appliedEffectivePixelRatio = pixelRatio;

    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);

    const shadowsOn = resolveEffectiveShadowsEnabled(
      cfg,
      this.shadowsOverride,
      this.isSoftwareGl,
    );
    this.effectiveShadowsEnabled = shadowsOn;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.renderer.shadowMap.type = cfg.shadowMapType;

    const sun = this.city.sunLight;
    sun.castShadow = shadowsOn;
    if (!shadowsOn) {
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        (sun.shadow as { map: THREE.WebGLRenderTarget | null }).map = null;
      }
      this.renderer.shadowMap.needsUpdate = false;
    } else if (sun.shadow.mapSize.x !== cfg.shadowMapSize) {
      sun.shadow.map?.dispose();
      (sun.shadow as { map: THREE.WebGLRenderTarget | null }).map = null;
      sun.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
    }
    const frustum = cfg.shadowFrustumHalfExtent;
    sun.shadow.camera.left = -frustum;
    sun.shadow.camera.right = frustum;
    sun.shadow.camera.top = frustum;
    sun.shadow.camera.bottom = -frustum;
    sun.shadow.camera.far = 210;
    sun.shadow.camera.updateProjectionMatrix();

    // Lighting & IBL optimizations per preset
    this.city.rimLight.visible = cfg.rimLightEnabled;
    this.interiorLightPool.setMaxActiveLights(cfg.maxInteriorLights);
    this.scene.environment = cfg.environmentReflections
      ? this.envRT.texture
      : null;

    this.thirdPersonCam.setFarPlane(cfg.cameraFar);
    this.atmosphere.setQualitySettings(
      cfg.fogDensityMultiplier,
      cfg.weatherParticlesEnabled,
      cfg.cameraFar,
    );
    this.worldStream.setQualityConfig(cfg);

    this.pedestrians.setQualitySettings(
      cfg.maxActiveNpcs,
      cfg.npcSpawnRadius,
      cfg.npcDespawnRadius,
      shadowsOn ? cfg.maxNpcShadowCasters : 0,
    );
    this.cityRobots.setQualityCap(cfg.maxCityRobots);
    this.traffic.setQualitySettings(
      cfg.maxActiveTraffic,
      cfg.trafficBubbleRadius,
      shadowsOn && cfg.vehicleCastShadow,
    );
    this.skyTraffic.setQualityCap(cfg.maxFlyingVehicles);
    this.marineTraffic.setQualityCap(cfg.maxMarineVessels);
    this.encounters.setQualitySettings(
      shadowsOn ? cfg.maxEnemyShadowCasters : 0,
      cfg.propCullDistance,
      cfg.maxActiveEnemies,
      cfg.maxCityDrones,
    );
    this.emergencySystem.setMaxAirUnits(cfg.maxAirEmergencyUnits);
    this.nightGlowPool.setQualityBudget(
      cfg.maxNightGlowHalos,
      cfg.maxNightGlowPools,
    );
    this.dynamicObjects.updateVisibilityAndShadows(
      this.thirdPersonCam.camera,
      this.playerController.position,
      cfg.propCullDistance,
      shadowsOn ? cfg.propShadowDistance : 0,
    );

    if (!this.isSoftwareGl && cfg.useComposer) {
      this.ensureComposer(width, height, pixelRatio);
    } else {
      this.disposeComposer();
    }

    this.pausedNeedsRender = true;
    this.markShadowsDirty();
  }

  public setGraphicsQuality(pref: GraphicsQualityPreference): void {
    saveQualityPreference(pref);
    this.applyQualitySettings(pref);
    this.emitTelemetry();
  }

  public setShadowsOverride(override: ShadowsOverride): void {
    this.shadowsOverride = override;
    saveShadowsOverride(override);
    this.applyQualitySettings(this.qualityPreference);
    this.emitTelemetry();
  }

  public setAdaptiveResolutionEnabled(enabled: boolean): void {
    this.adaptiveResolutionEnabled = enabled;
    saveAdaptiveResEnabled(enabled);
    this.adaptiveScaleIndex = 0;
    this.adaptivePressureAccumSec = 0;
    this.adaptiveRecoveryAccumSec = 0;
    this.adaptiveCooldownSec = 1.5;
    this.applyActiveResolutionIfChanged();
    this.emitTelemetry();
  }

  public setDestructionLevel(level: DestructionLevel): void {
    this.destructionLevel = level;
    saveDestructionLevel(level);
    const cfg = getDestructionBudgetConfig(level);
    this.explosionSystem.setDestructionBudget(cfg);
    this.fireSystem.setDestructionBudget(cfg);
    this.pausedNeedsRender = true;
    this.emitTelemetry();
  }

  public setCharacterQuality(level: CharacterQualityLevel): void {
    this.characterQuality = level;
    saveCharacterQuality(level);
    this.playerCharacter.setCharacterQuality(level);
    this.pedestrians.setCharacterQuality(level);
    this.encounters.setCharacterQuality(level);
    this.emergencySystem.setCharacterQuality(level);
    this.pausedNeedsRender = true;
    this.markShadowsDirty();
    this.emitTelemetry();
  }

  public setPlayerCustomization(config: PlayerCustomization): void {
    this.playerCustomization = { ...config };
    savePlayerCustomization(this.playerCustomization);
    this.playerCharacter.setCustomization(this.playerCustomization);
    this.pausedNeedsRender = true;
    this.markShadowsDirty();
    this.emitTelemetry();
  }

  public setCustomizeOpen(open: boolean): void {
    this.isCustomizeOpen = open;
    if (open) {
      this.playerController.clearInputs();
      // Gently turn character toward the camera at a 3/4 hero angle
      if (!this.playerController.isFlying() && !this.playerController.isRiding()) {
        this.playerController.facingYaw = this.thirdPersonCam.yaw + 0.32;
      }
      this.customizeZoomDistance = 3.2;
      this.thirdPersonCam.pitch = 0.14;
      this.thirdPersonCam.targetDistance = 3.2;
    } else {
      this.previewExpression = null;
      this.playerCharacter.stopEmote();
      this.thirdPersonCam.targetDistance = 6.2;
      this.thirdPersonCam.pitch = 0.28;
    }
    this.emitTelemetry();
  }

  public setCustomizeZoom(distance: number): void {
    this.customizeZoomDistance = THREE.MathUtils.clamp(distance, 1.4, 4.8);
    this.callbacks.onCustomizeZoomChange?.(this.customizeZoomDistance);
    this.emitTelemetry();
  }

  public playEmote(emote: EmoteId): void {
    if (this.playerController.isRiding() || this.playerController.isFlying()) return;
    this.playerCharacter.playEmote(emote);
    this.sound.playEmoteReaction(emote);
  }

  public cycleEmote(): void {
    const emotes: EmoteId[] = ['wave', 'dance', 'victory', 'taunt'];
    const chosen = emotes[this.emoteCycleIndex % emotes.length];
    this.emoteCycleIndex = (this.emoteCycleIndex + 1) % emotes.length;
    this.playEmote(chosen);
  }

  public setPreviewExpression(expression: CharacterExpression | null): void {
    this.previewExpression = expression;
  }

  public rotatePreviewCharacter(deltaRad: number): void {
    this.playerController.facingYaw += deltaRad;
  }

  public setMapOpen(open: boolean): void {
    this.isMapOpen = open;
    if (open) {
      this.playerController.clearInputs();
      this.refreshMapCaches();
      this.emitTelemetry();
    }
  }

  public requestPointerLock(): void {
    const canvas = this.renderer.domElement;
    if (document.pointerLockElement === canvas) return;
    try {
      const maybePromise = canvas.requestPointerLock?.() as unknown as
        | Promise<void>
        | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Graceful fallback: drag-to-orbit remains active in sandboxed iframes
        });
      }
    } catch {
      // Ignore if pointer lock is blocked by browser sandbox
    }
  }

  public selectAbility(id: AbilityId): void {
    this.sound.unlock();
    this.sound.playUiToggle();
    this.abilityManager.selectById(id, this.abilityContext);
    this.emitTelemetry();
  }

  public toggleFlight(): void {
    this.abilityManager.flight.onToggle(this.abilityContext);
    this.emitTelemetry();
  }

  public togglePermanentEnergy(): void {
    this.sound.unlock();
    this.sound.playUiToggle();
    this.abilityManager.togglePermanentEnergy();
    this.emitTelemetry();
  }

  public toggleMute(): void {
    this.sound.toggleMute();
    this.emitTelemetry();
  }

  public setAudioVolume(bus: keyof AudioBusVolumes, value: number): void {
    const next = { ...this.sound.getVolumes(), [bus]: value };
    this.sound.setVolumes(next);
    saveAudioVolumes(this.sound.getVolumes());
    this.emitTelemetry();
  }

  public playUiClick(): void {
    this.sound.unlock();
    this.sound.playUiClick();
  }

  private getActiveHostileEnemies() {
    if (this.gameMode === 'mission1_part_a' && this.missionPartA) {
      return this.missionPartA.getGuards();
    }
    if (this.gameMode === 'mission2_part_a' && this.mission2PartA) {
      return this.mission2PartA.getBossEnemies();
    }
    return this.encounters.getEnemies();
  }

  public isRebirthUnlocked(): boolean {
    if (this.gameMode === 'open_world') return true;
    if (
      this.gameMode === 'mission1_part_a' ||
      this.gameMode === 'mission1_part_b' ||
      this.gameMode === 'mission2_part_a'
    ) {
      return false;
    }
    if (this.gameMode === 'mission2_part_b') {
      return (
        Boolean(this.mission2PartB?.isRebirthUnlocked()) ||
        Boolean(loadStorySave()?.rebirthUnlocked)
      );
    }
    return Boolean(loadStorySave()?.rebirthUnlocked);
  }

  private triggerMissionGameOver(): void {
    if (this.missionGameOver) return;
    this.missionGameOver = true;
    this.keyEHeld = false;
    this.touchHoldInteract = false;
    this.abilityManager.lightning.setStreamHeld(false);
    this.abilityManager.fire.setStreamHeld(false);
    this.playerVehicles.clearInputs();
    this.playerController.clearInputs();
    this.thirdPersonCam.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitTelemetry();
  }

  private handleMissionHealthDepleted(): void {
    if (this.missionGameOver) return;
    const isStoryMission =
      this.gameMode === 'mission1_part_a' ||
      this.gameMode === 'mission1_part_b' ||
      this.gameMode === 'mission2_part_a' ||
      this.gameMode === 'mission2_part_b' ||
      this.gameMode === 'mission3_part_a' ||
      this.gameMode === 'mission3_part_b' ||
      this.gameMode === 'mission4_part_a' ||
      this.gameMode === 'mission4_part_b' ||
      this.gameMode === 'mission5_part_a' ||
      this.gameMode === 'mission5_part_b';
    if (this.isRebirthUnlocked() && (!isStoryMission || !this.missionRebirthUsed)) {
      this.triggerPhoenixRebirth();
    } else {
      this.triggerMissionGameOver();
    }
  }

  public triggerMelee(): void {
    if (this.gameMode === 'mission2_part_b' && this.mission2PartB) {
      this.mission2PartB.onPlayerAttackTriggered(this.playerController);
    }
    const enemies = this.getActiveHostileEnemies();
    const hit = this.combat.performMeleeAttack(
      this.thirdPersonCam.camera,
      this.playerController,
      enemies,
      this.dynamicObjects,
    );
    if (hit && this.gameMode === 'mission2_part_a' && this.mission2PartA) {
      const dir = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(dir).normalize();
      const strikePos = this.playerController.position
        .clone()
        .add(new THREE.Vector3(0, 1.1, 0))
        .addScaledVector(dir, 1.9);
      this.mission2PartA.handlePlayerImpact(strikePos, dir, 3.6, 55);
    } else if (this.gameMode === 'mission3_part_a' && this.mission3PartA) {
      const dir = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(dir).normalize();
      const strikePos = this.playerController.position
        .clone()
        .add(new THREE.Vector3(0, 1.1, 0))
        .addScaledVector(dir, 2.2);
      this.mission3PartA.handlePlayerImpact(strikePos, 4.4, 58 * this.combat.damageMultiplier);
    } else if (this.gameMode === 'mission3_part_b' && this.mission3PartB) {
      const dir = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(dir).normalize();
      const strikePos = this.playerController.position
        .clone()
        .add(new THREE.Vector3(0, 1.1, 0))
        .addScaledVector(dir, 2.4);
      this.mission3PartB.handlePlayerImpact(strikePos, 4.6, 60 * this.combat.damageMultiplier);
    } else if (this.gameMode === 'mission4_part_a' && this.mission4PartA) {
      const dir = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(dir).normalize();
      const strikePos = this.playerController.position
        .clone()
        .add(new THREE.Vector3(0, 1.1, 0))
        .addScaledVector(dir, 2.2);
      this.mission4PartA.handlePlayerImpact(strikePos, 4.2, 52 * this.combat.damageMultiplier);
    } else if (this.gameMode === 'mission4_part_b' && this.mission4PartB) {
      const dir = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(dir).normalize();
      const strikePos = this.playerController.position
        .clone()
        .add(new THREE.Vector3(0, 1.1, 0))
        .addScaledVector(dir, 2.4);
      this.mission4PartB.handlePlayerImpact(strikePos, 4.6, 56 * this.combat.damageMultiplier);
    } else if (this.gameMode === 'mission5_part_a' && this.mission5PartA) {
      const dir = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(dir).normalize();
      const strikePos = this.playerController.position
        .clone()
        .add(new THREE.Vector3(0, 1.1, 0))
        .addScaledVector(dir, 2.2);
      this.mission5PartA.applyPlayerAttackAt(strikePos, 3.6, 36 * this.combat.damageMultiplier);
    } else if (this.gameMode === 'mission5_part_b' && this.mission5PartB) {
      const dir = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(dir).normalize();
      const strikePos = this.playerController.position
        .clone()
        .add(new THREE.Vector3(0, 1.1, 0))
        .addScaledVector(dir, 2.6);
      this.mission5PartB.handlePlayerImpact(strikePos, 4.4, 54 * this.combat.damageMultiplier);
    } else if (this.gameMode === 'open_world') {
      const dir = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(dir).normalize();
      const strikePos = this.playerController.position
        .clone()
        .add(new THREE.Vector3(0, 1.0, 0))
        .addScaledVector(dir, 1.8);
      this.openWorldActivities.handlePlayerPowerOrStrikeImpact(
        strikePos,
        3.6,
        45 * this.combat.damageMultiplier,
      );
      this.checkCivicAssist(strikePos, 3.6, 45 * this.combat.damageMultiplier);
    }
  }

  private checkCivicAssist(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
  ): void {
    const assist = this.emergencySystem.handlePlayerImpactOnSuspects(
      origin,
      radius,
      damage,
    );
    if (assist.subduedCount > 0) {
      addEmbersToSave(15);
      this.interactiveWorld.showBanner(
        `Civic Assist (+15 Embers) · ${assist.chargeLabel ?? 'Suspect Subdued for MCPD'}`,
        3.4,
      );
    }
    const mcfdNotice = this.emergencySystem.handlePlayerImpactOnWorld(
      origin,
      radius,
      damage,
    );
    if (mcfdNotice) {
      this.interactiveWorld.showBanner(mcfdNotice, 3.4);
    }
  }

  public getGameMode(): GameMode {
    return this.gameMode;
  }

  public setDialogueAudioAdapter(adapter?: DialogueAudioAdapter): void {
    this.dialogueAudioAdapter = adapter;
    this.missionPartA?.setAudioAdapter(adapter);
    this.missionPartB?.setAudioAdapter(adapter);
    this.mission2PartA?.setAudioAdapter(adapter);
    this.mission2PartB?.setDialogueAudioAdapter(adapter ?? null);
    this.mission3PartA?.setDialogueAudioAdapter(adapter ?? null);
    this.mission3PartB?.setDialogueAudioAdapter(adapter ?? null);
    this.mission4PartA?.setDialogueAudioAdapter(adapter ?? null);
    this.mission4PartB?.setDialogueAudioAdapter(adapter ?? null);
    this.halesHideout.setDialogueAudioAdapter(adapter ?? null);
  }

  private triggerPhoenixRebirth(): void {
    if (this.missionGameOver) return;
    if (!this.isRebirthUnlocked()) {
      this.triggerMissionGameOver();
      return;
    }
    this.playerController.revive();
    this.playerController.stamina = this.playerController.maxStamina;
    this.abilityManager.restoreEnergy(100);
    this.combat.resetRespawnTimer();
    this.missionRebirthUsed = true;
    this.missionRebirthInvulnTimer = 2.6;
    this.missionPartARebirthNoticeTimer = 2.6;
    this.missionPartB?.markRebirthTriggered();

    const p = this.playerController.position;
    const fxOrigin = new THREE.Vector3(p.x, p.y + 0.9, p.z);
    this.particles.emitBurst(fxOrigin, 38, 0xff7b00, 9.0, 0.9, 6, 1.5);
    this.particles.emitBurst(fxOrigin, 24, 0xfde047, 7.2, 0.75, 4, 1.1);
    this.particles.spawnShockwave(
      new THREE.Vector3(p.x, p.y + 0.15, p.z),
      0xff7b00,
      0.7,
      7.2,
      0.55,
    );
    this.sound.playRebirthFlame();
    this.thirdPersonCam.addShake(0.32);

    if (this.gameMode === 'mission1_part_b' && this.missionPartB?.isFlightAllowed()) {
      this.playerController.velocity.y = Math.max(
        this.playerController.velocity.y,
        8.2,
      );
      if (!this.abilityManager.flight.isActive) {
        this.abilityManager.flight.activate(this.abilityContext);
      }
    }
    this.emitTelemetry();
  }

  private applyUnlockedPowersFromSave(ensureOpenWorldFlight = false): void {
    if (this.devUnlockAllOverride) {
      this.abilityManager.setUnlockedPowers(
        ['flight', 'telekinesis', 'lightning', 'fire'],
        this.abilityContext,
      );
      return;
    }
    const save = loadStorySave();
    const list: AbilityId[] = save?.unlockedPowers
      ? [...save.unlockedPowers]
      : ['telekinesis'];
    if (!list.includes('telekinesis')) list.push('telekinesis');
    if (ensureOpenWorldFlight && !list.includes('flight')) {
      list.push('flight');
    }
    this.abilityManager.setUnlockedPowers(list, this.abilityContext);
  }

  private transitionToPartB(): void {
    if (!this.missionPartA || this.missionPartB) return;

    this.missionPartA.triggerAtriumOpening();
    const carried = this.missionPartA.getCarriedStats();
    this.playerController.setWorldBounds(ATRIUM_BOUNDS);
    this.dynamicObjects.setWorldBounds(ATRIUM_BOUNDS);
    this.playerController.setCutsceneLock(false, false);

    updateStoryCheckpoint('mission1_part_b_atrium');

    this.missionPartB = new Mission1PartBController(
      this.scene,
      this.collisionWorld,
      this.particles,
      this.sound,
      {
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onDamagePlayer: (amount) => {
          if (this.isInvincible || this.missionRebirthInvulnTimer > 0) return;
          this.playerController.health = Math.max(0, this.playerController.health - amount);
          if (this.playerController.health <= 0) {
            this.handleMissionHealthDepleted();
          }
        },
        onUnlockFlight: () => {
          this.abilityManager.unlockPower('flight');
          this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
          this.abilityManager.selectById('flight', this.abilityContext);
          this.emitTelemetry();
        },
        onCheckpointReached: (cp) => {
          updateStoryCheckpoint(cp, {
            unlockPowers: ['telekinesis', 'flight'],
          });
        },
        onMissionComplete: (stats) => {
          updateStoryCheckpoint('mission1_complete', {
            currentMission: 'mission2',
            addCompletedMission: 'mission1',
            unlockPowers: ['telekinesis', 'flight'],
            rebirthUnlocked: false,
            mission1Stats: stats,
          });
        },
      },
      {
        elapsedSeconds: carried.elapsedSeconds,
        guardsNeutralized: carried.guardsNeutralized,
        totalGuards: carried.totalGuards,
        doorsBreached: carried.doorsBreached,
        rebirthUsed: this.missionRebirthUsed,
      },
      this.dialogueAudioAdapter,
    );

    this.gameMode = 'mission1_part_b';
    this.lastPartBTickResult = this.missionPartB.update(
      0,
      this.playerController,
    );
    this.emitTelemetry();
  }

  private invalidateTelemetryCaches(): void {
    this.cachedHomesTelemetry = null;
    this.cachedShopsTelemetry = null;
    this.cachedEmergencyTelemetry = null;
    this.cachedAct2Telemetry = null;
    this.cachedHeroChoicesSaveRef = null;
    this.cachedHeroChoicesSnapshot = {};
    this.cachedSparedAlliesSnapshot = [];
  }

  public startNewGame(): void {
    this.devUnlockAllOverride = false;
    startNewStorySave();
    this.invalidateTelemetryCaches();
    this.startMission1PartA('mission1_part_a_cutscene');
  }

  public continueStory(): void {
    const save = loadStorySave();
    if (!save) {
      this.startNewGame();
      return;
    }
    if (save.openWorldUnlocked || save.checkpoint === 'open_world') {
      this.startOpenWorld();
      return;
    }
    if (
      save.checkpoint === 'mission5_part_b_mindscape' ||
      save.checkpoint === 'mission5_part_b_boss' ||
      save.checkpoint === 'mission5_part_b_defeat'
    ) {
      this.startMission5PartB(save.checkpoint);
      return;
    }
    if (
      save.checkpoint === 'mission5_part_a_intro' ||
      save.checkpoint === 'mission5_part_a_b1' ||
      save.checkpoint === 'mission5_part_a_b2' ||
      save.checkpoint === 'mission5_part_a_b3'
    ) {
      this.startMission5PartA(save.checkpoint);
      return;
    }
    if (
      save.checkpoint === 'mission4_part_b_boss' ||
      save.checkpoint === 'mission4_part_b_defeat'
    ) {
      this.startMission4PartB(save.checkpoint);
      return;
    }
    if (
      save.checkpoint === 'mission4_part_a_intro' ||
      save.checkpoint === 'mission4_part_a_car3' ||
      save.checkpoint === 'mission4_part_a_car6' ||
      save.checkpoint === 'mission4_part_a_vault'
    ) {
      this.startMission4PartA(save.checkpoint);
      return;
    }
    if (
      save.checkpoint === 'mission3_part_b_boss' ||
      save.checkpoint === 'mission3_part_b_defeat'
    ) {
      this.startMission3PartB(save.checkpoint);
      return;
    }
    if (
      save.checkpoint === 'mission3_part_a_intro' ||
      save.checkpoint === 'mission3_part_a_t1' ||
      save.checkpoint === 'mission3_part_a_t2' ||
      save.checkpoint === 'mission3_part_a_t3' ||
      save.checkpoint === 'mission3_part_a_t4'
    ) {
      this.startMission3PartA(save.checkpoint);
      return;
    }
    if (
      save.checkpoint === 'mission2_part_b_freefall' ||
      save.checkpoint === 'mission2_part_b_emily1' ||
      save.checkpoint === 'mission2_part_b_emily2' ||
      save.checkpoint === 'mission2_part_b_emily3' ||
      save.checkpoint === 'mission2_part_b_founders'
    ) {
      this.startMission2PartB(save.checkpoint);
      return;
    }
    if (save.checkpoint === 'mission2_part_a_complete') {
      this.startMission2PartB('mission2_part_b_freefall');
      return;
    }
    if (save.checkpoint === 'mission2_part_a_boss') {
      this.startMission2PartA('mission2_part_a_boss');
      return;
    }
    if (save.checkpoint === 'mission2_part_a_entry') {
      this.startMission2PartA('mission2_part_a_entry');
      return;
    }
    if (save.checkpoint === 'mission1_complete') {
      this.enterStoryTransition(save.mission1Stats);
      return;
    }
    if (
      save.checkpoint === 'mission1_part_b_atrium' ||
      save.checkpoint === 'mission1_part_b_climb'
    ) {
      this.startMission1PartBDirect(save.checkpoint);
      return;
    }
    this.startMission1PartA(save.checkpoint);
  }

  public restartFromLastCheckpoint(): void {
    this.setPaused(false);
    this.missionGameOver = false;
    const save = loadStorySave();
    if (this.gameMode === 'open_world') {
      this.resetPlayer();
      return;
    }
    if (save) {
      if (
        save.checkpoint === 'mission5_part_b_mindscape' ||
        save.checkpoint === 'mission5_part_b_boss' ||
        save.checkpoint === 'mission5_part_b_defeat'
      ) {
        this.startMission5PartB(save.checkpoint);
        return;
      }
      if (
        save.checkpoint === 'mission5_part_a_intro' ||
        save.checkpoint === 'mission5_part_a_b1' ||
        save.checkpoint === 'mission5_part_a_b2' ||
        save.checkpoint === 'mission5_part_a_b3'
      ) {
        this.startMission5PartA(save.checkpoint);
        return;
      }
      if (
        save.checkpoint === 'mission4_part_b_boss' ||
        save.checkpoint === 'mission4_part_b_defeat'
      ) {
        this.startMission4PartB(save.checkpoint);
        return;
      }
      if (
        save.checkpoint === 'mission4_part_a_intro' ||
        save.checkpoint === 'mission4_part_a_car3' ||
        save.checkpoint === 'mission4_part_a_car6' ||
        save.checkpoint === 'mission4_part_a_vault'
      ) {
        this.startMission4PartA(save.checkpoint);
        return;
      }
      if (
        save.checkpoint === 'mission3_part_b_boss' ||
        save.checkpoint === 'mission3_part_b_defeat'
      ) {
        this.startMission3PartB(save.checkpoint);
        return;
      }
      if (
        save.checkpoint === 'mission3_part_a_intro' ||
        save.checkpoint === 'mission3_part_a_t1' ||
        save.checkpoint === 'mission3_part_a_t2' ||
        save.checkpoint === 'mission3_part_a_t3' ||
        save.checkpoint === 'mission3_part_a_t4'
      ) {
        this.startMission3PartA(save.checkpoint);
        return;
      }
      if (
        save.checkpoint === 'mission2_part_b_freefall' ||
        save.checkpoint === 'mission2_part_b_emily1' ||
        save.checkpoint === 'mission2_part_b_emily2' ||
        save.checkpoint === 'mission2_part_b_emily3' ||
        save.checkpoint === 'mission2_part_b_founders'
      ) {
        this.startMission2PartB(save.checkpoint);
        return;
      }
      if (save.checkpoint === 'mission2_part_a_complete') {
        this.startMission2PartB('mission2_part_b_freefall');
        return;
      }
      if (save.checkpoint === 'mission2_part_a_boss') {
        this.startMission2PartA('mission2_part_a_boss');
        return;
      }
      if (save.checkpoint === 'mission2_part_a_entry') {
        this.startMission2PartA('mission2_part_a_entry');
        return;
      }
      if (
        save.checkpoint === 'mission1_part_b_atrium' ||
        save.checkpoint === 'mission1_part_b_climb'
      ) {
        this.startMission1PartBDirect(save.checkpoint);
        return;
      }
      if (
        save.checkpoint === 'mission1_part_a_cutscene' ||
        save.checkpoint === 'mission1_part_a_labs' ||
        save.checkpoint === 'mission1_part_a_security'
      ) {
        this.startMission1PartA(save.checkpoint);
        return;
      }
    }
    if (this.gameMode === 'mission2_part_b') {
      this.startMission2PartB('mission2_part_b_freefall');
    } else if (this.gameMode === 'mission2_part_a') {
      this.startMission2PartA('mission2_part_a_entry');
    } else if (this.gameMode === 'mission1_part_b') {
      this.startMission1PartBDirect('mission1_part_b_atrium');
    } else {
      this.startMission1PartA('mission1_part_a_cutscene');
    }
  }

  public startMission1PartA(
    checkpoint:
      | 'mission1_part_a_cutscene'
      | 'mission1_part_a_labs'
      | 'mission1_part_a_security' = 'mission1_part_a_cutscene',
  ): void {
    this.sound.unlock();
    this.sound.playUiToggle();
    this.setPaused(false);
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.applyUnlockedPowersFromSave(false);
    this.combat.reset();
    this.playerController.heal(999);
    this.playerController.clearInputs();
    this.keyEHeld = false;
    this.touchHoldInteract = false;
    this.missionRebirthUsed = false;
    this.missionRebirthInvulnTimer = 0;
    this.missionPartARebirthNoticeTimer = 0;
    this.missionGameOver = false;
    this.hitPauseTimer = 0;

    this.collisionWorld.setTerrainHeightFn(() => 0);
    this.dynamicObjects.setWorldBounds(LAB_BOUNDS);
    if (!this.devUnlockAllOverride) {
      this.abilityManager.flight.setFlightLocked(
        'Ceilings too tight inside KILLA Labs',
        this.abilityContext,
      );
    } else {
      this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    }

    this.missionPartA = new Mission1PartAController(
      this.scene,
      this.collisionWorld,
      this.dynamicObjects,
      this.particles,
      this.sound,
      {
        fireProjectile: (origin, dir, speed, damage, isElite, attackerId) =>
          this.combat.fireEnemyProjectile(
            origin,
            dir,
            speed,
            damage,
            isElite,
            attackerId,
          ),
        heavySlam: (origin, radius, damage) =>
          this.combat.executeHeavySlam(
            origin,
            radius,
            damage,
            this.playerController,
          ),
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onCheckpointReached: (cp) => {
          updateStoryCheckpoint(cp);
        },
      },
      this.dialogueAudioAdapter,
    );

    if (
      checkpoint === 'mission1_part_a_labs' ||
      checkpoint === 'mission1_part_a_security'
    ) {
      this.missionPartA.startAtCheckpoint(checkpoint, this.playerController);
    } else {
      this.missionPartA.setupPlayerForOpening(this.playerController);
    }
    this.abilityManager.selectById('telekinesis', this.abilityContext);

    this.gameMode = 'mission1_part_a';
    this.applyWorldVisibilityForMode('mission1_part_a');
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );
    this.lastMissionTickResult = this.missionPartA.update(
      0,
      this.playerController,
      false,
    );
    this.emitTelemetry();
  }

  public startMission1PartBDirect(
    checkpoint: 'mission1_part_b_atrium' | 'mission1_part_b_climb' = 'mission1_part_b_atrium',
  ): void {
    this.sound.unlock();
    this.sound.playUiToggle();
    this.setPaused(false);
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.applyUnlockedPowersFromSave(checkpoint === 'mission1_part_b_climb');
    this.combat.reset();
    this.playerController.revive();
    this.playerController.clearInputs();
    this.keyEHeld = false;
    this.touchHoldInteract = false;
    this.missionRebirthUsed = false;
    this.missionRebirthInvulnTimer = 0;
    this.missionPartARebirthNoticeTimer = 0;
    this.missionGameOver = false;
    this.hitPauseTimer = 0;

    this.collisionWorld.setTerrainHeightFn(() => 0);
    this.dynamicObjects.setWorldBounds(ATRIUM_BOUNDS);
    this.playerController.setWorldBounds(ATRIUM_BOUNDS);

    const savedStats = loadStorySave()?.mission1Stats;
    this.missionPartB = new Mission1PartBController(
      this.scene,
      this.collisionWorld,
      this.particles,
      this.sound,
      {
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onDamagePlayer: (amount) => {
          if (this.isInvincible || this.missionRebirthInvulnTimer > 0) return;
          this.playerController.health = Math.max(0, this.playerController.health - amount);
          if (this.playerController.health <= 0) {
            this.handleMissionHealthDepleted();
          }
        },
        onUnlockFlight: () => {
          this.abilityManager.unlockPower('flight');
          this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
          this.abilityManager.selectById('flight', this.abilityContext);
          this.emitTelemetry();
        },
        onCheckpointReached: (cp) => {
          updateStoryCheckpoint(cp, {
            unlockPowers: ['telekinesis', 'flight'],
          });
        },
        onMissionComplete: (stats) => {
          updateStoryCheckpoint('mission1_complete', {
            currentMission: 'mission2',
            addCompletedMission: 'mission1',
            unlockPowers: ['telekinesis', 'flight'],
            rebirthUnlocked: false,
            mission1Stats: stats,
          });
        },
      },
      {
        elapsedSeconds: savedStats?.elapsedSeconds ?? 0,
        guardsNeutralized: savedStats?.guardsNeutralized ?? 0,
        totalGuards: savedStats?.totalGuards ?? 10,
        doorsBreached: savedStats?.doorsBreached ?? 4,
        rebirthUsed: false,
      },
      this.dialogueAudioAdapter,
    );

    if (checkpoint === 'mission1_part_b_climb') {
      this.abilityManager.unlockPower('flight');
      this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
      this.missionPartB.startAtClimbCheckpoint(this.playerController);
    } else {
      if (!this.devUnlockAllOverride) {
        this.abilityManager.flight.setFlightLocked(
          'Wait until you clear the lobby — keep low',
          this.abilityContext,
        );
      }
      this.missionPartB.startAtAtriumEntrance(this.playerController);
    }

    this.gameMode = 'mission1_part_b';
    this.applyWorldVisibilityForMode('mission1_part_b');
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );
    this.lastPartBTickResult = this.missionPartB.update(
      0,
      this.playerController,
    );
    this.emitTelemetry();
  }

  public startMission2PartA(
    checkpoint: 'mission2_part_a_entry' | 'mission2_part_a_boss' = 'mission2_part_a_entry',
  ): void {
    this.sound.unlock();
    this.sound.playUiToggle();
    this.setPaused(false);
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.applyUnlockedPowersFromSave(true);
    this.abilityManager.unlockPower('telekinesis');
    this.abilityManager.unlockPower('flight');
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.combat.reset();
    this.playerController.heal(999);
    this.playerController.clearInputs();
    this.keyEHeld = false;
    this.touchHoldInteract = false;
    this.missionRebirthUsed = false;
    this.missionRebirthInvulnTimer = 0;
    this.missionPartARebirthNoticeTimer = 0;
    this.missionGameOver = false;
    this.hitPauseTimer = 0;

    this.collisionWorld.setTerrainHeightFn(() => 0);
    this.dynamicObjects.setWorldBounds(SPIRE_BOUNDS);
    this.playerController.setWorldBounds(SPIRE_BOUNDS);

    this.mission2PartA = new Mission2PartAController(
      this.scene,
      this.collisionWorld,
      this.dynamicObjects,
      this.particles,
      this.sound,
      {
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onHitPause: (durationSec) => {
          this.hitPauseTimer = Math.max(this.hitPauseTimer, durationSec);
        },
        onDamagePlayer: (amount, knockbackVel) => {
          if (this.isInvincible || this.missionGameOver) return;
          this.combat.damagePlayer(amount, this.playerController);
          // Boss fight safety: Mark never lands a finishing blow (< 15% triggers early ending)
          const minHpFloor = Math.max(
            1,
            Math.floor(this.playerController.maxHealth * 0.14),
          );
          if (this.playerController.health < minHpFloor) {
            this.playerController.health = minHpFloor;
          }
          if (knockbackVel) {
            if (knockbackVel.y > 0.5 && this.playerController.isGrounded) {
              this.playerController.position.y += 0.14;
              this.playerController.isGrounded = false;
            }
            this.playerController.velocity.copy(knockbackVel);
          }
        },
        onCheckpointReached: (cp) => {
          updateStoryCheckpoint(cp, {
            currentMission: 'mission2',
            unlockPowers: ['telekinesis', 'flight'],
            rebirthUnlocked: false,
          });
        },
      },
      this.dialogueAudioAdapter,
    );

    if (checkpoint === 'mission2_part_a_boss') {
      this.mission2PartA.startAtBossCheckpoint(this.playerController);
    } else {
      this.mission2PartA.setupAtEntry(this.playerController);
    }
    this.abilityManager.selectById('telekinesis', this.abilityContext);

    this.gameMode = 'mission2_part_a';
    this.applyWorldVisibilityForMode('mission2_part_a');
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );
    this.lastMission2TickResult = this.mission2PartA.update(
      0,
      this.playerController,
      this.playerController.health,
      this.playerController.maxHealth,
    );
    this.emitTelemetry();
  }

  public startMission2PartB(
    checkpoint: StoryCheckpointId = 'mission2_part_b_freefall',
  ): void {
    this.sound.unlock();
    this.sound.playUiToggle();
    this.setPaused(false);
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.applyUnlockedPowersFromSave(true);
    this.abilityManager.unlockPower('telekinesis');
    this.abilityManager.unlockPower('flight');
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.combat.reset();
    this.playerController.heal(999);
    this.playerController.clearInputs();
    this.keyEHeld = false;
    this.touchHoldInteract = false;
    this.missionRebirthUsed = false;
    this.missionRebirthInvulnTimer = 0;
    this.missionPartARebirthNoticeTimer = 0;
    this.missionGameOver = false;
    this.hitPauseTimer = 0;

    this.collisionWorld.setTerrainHeightFn(getTerrainHeight);
    this.dynamicObjects.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setWorldBounds(WORLD_COUNTRY_BOUNDS);

    this.mission2PartB = new Mission2PartBController(
      this.scene,
      this.cityAdditions,
      this.particles,
      this.sound,
      {
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onHitPause: (durationSec) => {
          this.hitPauseTimer = Math.max(this.hitPauseTimer, durationSec);
        },
        onTriggerFlash: (amount) => {
          this.explosionSystem.triggerScreenFlash(amount);
        },
        onDamagePlayer: (amount, knockbackVel) => {
          if (this.isInvincible || this.missionGameOver) return;
          this.combat.damagePlayer(amount, this.playerController);
          if (this.playerController.health < 10) {
            this.playerController.health = 10;
          }
          if (knockbackVel) {
            if (knockbackVel.y > 0.5 && this.playerController.isGrounded) {
              this.playerController.position.y += 0.14;
              this.playerController.isGrounded = false;
            }
            this.playerController.velocity.copy(knockbackVel);
          }
        },
        onForceHealthZero: () => {
          this.playerController.health = 0;
          this.combat.resetRespawnTimer();
          this.emitTelemetry();
        },
        onRestoreFullHealth: () => {
          this.playerController.revive();
          this.abilityManager.restoreEnergy(100);
          this.emitTelemetry();
        },
        onEnableFlight: () => {
          this.abilityManager.unlockPower('flight');
          this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
          this.abilityManager.selectById('flight', this.abilityContext);
          if (!this.abilityManager.flight.isActive) {
            this.abilityManager.flight.activate(this.abilityContext);
          }
          this.emitTelemetry();
        },
        onRebirthUnlocked: () => {
          const save = loadStorySave();
          updateStoryCheckpoint(save?.checkpoint ?? 'mission2_part_b_founders', {
            currentMission: 'mission2',
            rebirthUnlocked: true,
            unlockPowers: ['telekinesis', 'flight'],
          });
          this.emitTelemetry();
        },
        onCheckpointReached: (cp) => {
          updateStoryCheckpoint(cp, {
            currentMission: 'mission2',
            unlockPowers: ['telekinesis', 'flight'],
          });
        },
        onMissionComplete: (stats) => {
          updateStoryCheckpoint('open_world', {
            currentMission: 'open_world',
            addCompletedMission: 'mission2',
            openWorldUnlocked: true,
            rebirthUnlocked: true,
            unlockPowers: ['telekinesis', 'flight'],
            mission2Stats: stats,
          });
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
          this.emitTelemetry();
        },
      },
      checkpoint,
    );
    this.mission2PartB.setDialogueAudioAdapter(this.dialogueAudioAdapter ?? null);
    this.mission2PartB.start(this.playerController, this.playerCharacter, checkpoint);

    this.gameMode = 'mission2_part_b';
    this.applyWorldVisibilityForMode('mission2_part_b');
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );
    this.lastMission2BTickResult = this.mission2PartB.update(
      0,
      this.playerController,
      this.playerCharacter,
    );
    this.emitTelemetry();
  }

  public completeMission2IntoOpenWorld(): void {
    const save = loadStorySave();
    updateStoryCheckpoint('open_world', {
      currentMission: 'open_world',
      addCompletedMission: 'mission2',
      openWorldUnlocked: true,
      rebirthUnlocked: true,
      unlockPowers: ['telekinesis', 'flight'],
      mission2Stats: save?.mission2Stats,
    });
    this.setPaused(false);
    this.missionGameOver = false;
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.keyEHeld = false;
    this.touchHoldInteract = false;

    this.collisionWorld.setTerrainHeightFn(getTerrainHeight);
    this.dynamicObjects.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setMaxFlightAltitude(425);
    this.playerController.setCutsceneLock(false, false);
    this.applyUnlockedPowersFromSave(true);
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.abilityManager.selectById('flight', this.abilityContext);
    this.playerController.revive();
    this.abilityManager.restoreEnergy(100);
    this.missionRebirthUsed = false;
    this.missionRebirthInvulnTimer = 0;
    this.missionPartARebirthNoticeTimer = 0;
    this.cityMissionMarkers.resetEntryCooldown(2.4);

    this.gameMode = 'open_world';
    this.applyWorldVisibilityForMode('open_world');
    this.cityAdditions.setFoundersCraterVisible(true);

    // Spawn at Founders Square right beside the Rebirth crater (clear of mission markers)
    this.playerController.setSpawnPoint(32, 0.25, -28, Math.PI);
    this.playerController.teleportTo(32, 0.25, -28, Math.PI);
    this.thirdPersonCam.resetBehind(Math.PI, this.playerController.position);
    this.worldStream.prewarmAround(32, -28);

    this.openWorldUnlockBannerTimer = 6.0;
    this.openWorldComms = toDialogueLineState(OPEN_WORLD_HALE_COMMS);
    this.openWorldCommsTimer = OPEN_WORLD_HALE_COMMS.commsDurationSec ?? 7.5;
    this.dialogueAudioAdapter?.playLine(this.openWorldComms);
    this.emitTelemetry();
  }

  public enterStoryTransition(stats?: Mission1SavedStats): void {
    this.setPaused(false);
    this.missionGameOver = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.playerVehicles.forceStopDriving();
    this.storyTransitionStats = stats ?? loadStorySave()?.mission1Stats ?? null;
    this.gameMode = 'story_transition';
    this.applyWorldVisibilityForMode('story_transition');
    this.emitTelemetry();
  }

  public startOpenWorld(fromDevMenu = false): void {
    this.sound.unlock();
    this.sound.playUiToggle();
    this.setPaused(false);
    this.missionGameOver = false;
    this.disposeActiveMission();
    this.halesHideout.setActive(false, false);
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.keyEHeld = false;
    this.touchHoldInteract = false;

    this.collisionWorld.setTerrainHeightFn(getTerrainHeight);
    this.dynamicObjects.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setCutsceneLock(false, false);
    this.applyUnlockedPowersFromSave(true);
    this.applySavedUpgrades(false);
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.cityMissionMarkers.resetEntryCooldown(fromDevMenu ? 2.0 : 1.5);
    this.act2Landmarks.resetEntryCooldown(2.0);

    const owSave = loadStorySave();
    const deadAirDone = Boolean(owSave?.act2Completed.includes('dead_air'));
    const blinkDone = Boolean(owSave?.act2Completed.includes('blinkstorm'));
    const hollowDone = Boolean(owSave?.act2Completed.includes('hollow_city'));
    this.heroPowers.syncChoices(owSave?.choices.heroes ?? {});
    this.act2Landmarks.setKlaxonDefeated(deadAirDone);
    this.cityAdditions.setKlaxonDefeated(deadAirDone);
    this.cityAdditions.setBlinkDefeated(blinkDone);
    this.cityAdditions.setMarionetteDefeated(hollowDone);
    this.lowellDistrict.setRecoveredCiviliansVisible(hollowDone);
    this.halesHideout.setDrakeOutcome(owSave?.choices.heroes['drake'] ?? null);
    this.halesHideout.setEmilyOutcome(owSave?.choices.heroes['emily'] ?? null, blinkDone);
    this.halesHideout.setKaiOutcome(owSave?.choices.heroes['kai'] ?? null, hollowDone);

    this.gameMode = 'open_world';
    this.applyWorldVisibilityForMode('open_world');
    this.resetPlayer();
    this.emitTelemetry();
  }

  private applySavedUpgrades(preserveHealthRatio = true): void {
    const save = loadStorySave();
    const mult = getUpgradeMultipliers(save?.upgrades);
    this.basePunchDamageMult = mult.punchDamageMult;
    this.combat.damageMultiplier =
      this.basePunchDamageMult * this.cityShopSystem.getKineticDamageMultiplier();
    this.playerController.setMaxHealth(mult.maxHealth);
    if (!preserveHealthRatio) {
      this.playerController.heal(mult.maxHealth);
    }
    this.abilityManager.flight.speedScale = mult.flightSpeedMult;
    this.abilityManager.flight.boostDrainMult = mult.boostDrainMult;
    this.abilityManager.lightning.chainHopBonus = mult.lightningChainHops;
    this.abilityManager.lightning.chainRadiusMult = mult.lightningRadiusMult;
    this.abilityManager.lightning.damageMult = mult.lightningDamageMult;
    this.abilityManager.fire.radiusMult = mult.fireRadiusMult;
    this.abilityManager.fire.damageMult = mult.fireDamageMult;
    this.abilityManager.telekinesis.rangeMult = mult.tkRangeMult;
    this.abilityManager.telekinesis.throwMult = mult.tkThrowMult;
    this.combat.rebirthRecoveryMult = mult.rebirthCooldownMult;
  }

  public enterHalesHideout(): void {
    this.sound.unlock();
    this.sound.playUiToggle();
    this.setPaused(false);
    this.missionGameOver = false;
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.keyEHeld = false;
    this.touchHoldInteract = false;
    this.playerVehicles.forceStopDriving();
    this.openWorldActivities.cancelFlightChallenge();
    this.abilityManager.flight.deactivate(this.abilityContext);
    this.abilityManager.flight.setFlightLocked(
      "Ceilings too low underground in Hale's Hideout",
      this.abilityContext,
    );
    this.applyUnlockedPowersFromSave(true);
    this.applySavedUpgrades(true);

    const { firstVisit, save: hideoutSave } = markHideoutVisitedInSave();
    this.heroPowers.syncChoices(hideoutSave.choices.heroes);
    this.halesHideout.setDrakeOutcome(hideoutSave.choices.heroes['drake'] ?? null);
    this.halesHideout.setEmilyOutcome(
      hideoutSave.choices.heroes['emily'] ?? null,
      hideoutSave.act2Completed.includes('blinkstorm'),
    );
    this.halesHideout.setKaiOutcome(
      hideoutSave.choices.heroes['kai'] ?? null,
      hideoutSave.act2Completed.includes('hollow_city'),
    );
    this.collisionWorld.setTerrainHeightFn(() => 0);
    this.dynamicObjects.setWorldBounds(HIDEOUT_WORLD_BOUNDS);
    this.playerController.setWorldBounds(HIDEOUT_WORLD_BOUNDS);

    this.gameMode = 'hales_hideout';
    this.applyWorldVisibilityForMode('hales_hideout');
    this.halesHideout.setActive(true, firstVisit);

    this.playerController.setSpawnPoint(
      HIDEOUT_SPAWN_POS.x,
      HIDEOUT_SPAWN_POS.y,
      HIDEOUT_SPAWN_POS.z,
      HIDEOUT_SPAWN_YAW,
    );
    this.playerController.teleportTo(
      HIDEOUT_SPAWN_POS.x,
      HIDEOUT_SPAWN_POS.y,
      HIDEOUT_SPAWN_POS.z,
      HIDEOUT_SPAWN_YAW,
    );
    this.playerController.setCutsceneLock(firstVisit, false);
    this.thirdPersonCam.resetBehind(HIDEOUT_SPAWN_YAW, this.playerController.position);
    this.lastHideoutCutsceneCam = undefined;
    this.emitTelemetry();
  }

  public exitHalesHideoutToCity(): void {
    this.sound.playUiToggle();
    this.halesHideout.setActive(false, false);
    this.isHideoutOverlayOpen = false;
    this.keyEHeld = false;
    this.touchHoldInteract = false;

    this.collisionWorld.setTerrainHeightFn(getTerrainHeight);
    this.dynamicObjects.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setCutsceneLock(false, false);
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.applySavedUpgrades(true);
    this.cityMissionMarkers.resetEntryCooldown(3.0);
    this.act2Landmarks.resetEntryCooldown(2.4);

    this.gameMode = 'open_world';
    this.applyWorldVisibilityForMode('open_world');
    this.playerController.setSpawnPoint(-88.5, 0.25, 56, Math.PI * 0.5);
    this.playerController.teleportTo(-88.5, 0.25, 56, Math.PI * 0.5);
    this.worldStream.prewarmAround(-88.5, 56);
    this.thirdPersonCam.resetBehind(Math.PI * 0.5, this.playerController.position);
    this.emitTelemetry();
  }

  private handleHideoutStationAction(station: HideoutStationId): void {
    if (station === 'exit_city') {
      this.exitHalesHideoutToCity();
      return;
    }
    if (station === 'talk_hale') {
      const save = ensureStorySave();
      this.halesHideout.setDrakeOutcome(save.choices.heroes['drake'] ?? null);
      this.halesHideout.setEmilyOutcome(
        save.choices.heroes['emily'] ?? null,
        save.act2Completed.includes('blinkstorm'),
      );
      this.halesHideout.setKaiOutcome(
        save.choices.heroes['kai'] ?? null,
        save.act2Completed.includes('hollow_city'),
      );
      this.halesHideout.startHaleAdvice(
        save.act2Completed,
        save.collectedKillaFiles.length,
      );
      this.emitTelemetry();
      return;
    }
    if (station === 'talk_drake') {
      this.halesHideout.startDrakeTalk();
      this.emitTelemetry();
      return;
    }
    if (station === 'talk_emily') {
      this.halesHideout.startEmilyTalk();
      this.emitTelemetry();
      return;
    }
    if (station === 'talk_kai') {
      this.halesHideout.startKaiTalk();
      this.emitTelemetry();
      return;
    }
    this.isHideoutOverlayOpen = true;
    this.playerController.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.sound.playUiClick();
    this.callbacks.onHideoutStationOpen?.(station);
    this.emitTelemetry();
  }

  public setHideoutOverlayOpen(open: boolean): void {
    this.isHideoutOverlayOpen = open;
    if (open) {
      this.playerController.clearInputs();
    }
    this.emitTelemetry();
  }

  public purchaseUpgrade(id: UpgradeId): boolean {
    const res = purchaseUpgradeInSave(id);
    if (!res.ok) return false;
    this.sound.playUpgradePurchase();
    this.applySavedUpgrades(true);
    this.emitTelemetry();
    return true;
  }

  public buyShopItem(shopId: string, itemId: string): boolean {
    const ok = this.cityShopSystem.buyCatalogItem(shopId, itemId);
    if (ok) {
      this.combat.damageMultiplier =
        this.basePunchDamageMult * this.cityShopSystem.getKineticDamageMultiplier();
      this.abilityManager.energyRegenMultiplier =
        this.cityShopSystem.getEnergyRegenMultiplier();
      this.emitTelemetry();
    }
    return ok;
  }

  public startShopCourier(shopId: string): boolean {
    const ok = this.cityShopSystem.startCourierRun(shopId);
    if (ok) {
      this.emitTelemetry();
    }
    return ok;
  }

  public closeShopModal(): void {
    this.cityShopSystem.closeShopModal();
    this.emitTelemetry();
  }

  public useMedkit(): boolean {
    const ok = this.cityShopSystem.useMedkit();
    if (ok) {
      this.emitTelemetry();
    }
    return ok;
  }

  public startMission3PartA(checkpoint: StoryCheckpointId = 'mission3_part_a_intro'): void {
    this.setPaused(false);
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.abilityManager.unlockPower('flight');
    this.abilityManager.unlockPower('telekinesis');
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.combat.reset();
    this.playerController.revive();
    this.playerController.clearInputs();
    this.keyEHeld = false;
    this.touchHoldInteract = false;
    this.missionRebirthUsed = false;
    this.missionRebirthInvulnTimer = 0;
    this.missionPartARebirthNoticeTimer = 0;
    this.missionGameOver = false;
    this.hitPauseTimer = 0;

    updateStoryCheckpoint(checkpoint, {
      currentMission: 'mission3',
      rebirthUnlocked: true,
      unlockPowers: ['telekinesis', 'flight'],
    });

    this.mission3PartA = new Mission3PartAController(
      this.scene,
      this.sound,
      this.collisionWorld,
      this.dynamicObjects,
      this.particles,
      {
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onDamagePlayer: (amount, knockbackVel) => {
          if (
            this.isInvincible ||
            this.missionRebirthInvulnTimer > 0 ||
            this.missionGameOver ||
            this.mission3PartA?.isInputBlocked()
          ) {
            return;
          }
          this.combat.damagePlayer(amount, this.playerController, knockbackVel);
          if (this.playerController.health <= 0) {
            this.handleMissionHealthDepleted();
          }
        },
        onCheckpointReached: (cp) => {
          updateStoryCheckpoint(cp, { currentMission: 'mission3' });
        },
        onCompletePartA: (stats) => {
          this.startMission3PartB('mission3_part_b_boss', stats);
        },
      },
    );
    this.mission3PartA.setDialogueAudioAdapter(this.dialogueAudioAdapter ?? null);
    this.mission3PartA.start(this.playerController, checkpoint);

    this.gameMode = 'mission3_part_a';
    this.applyWorldVisibilityForMode('mission3_part_a');
    this.thirdPersonCam.resetBehind(Math.PI, this.playerController.position);
    this.lastMission3CamOverride = this.mission3PartA.update(0, this.playerController, false);
    this.emitTelemetry();
  }

  public startMission3PartB(
    checkpoint: StoryCheckpointId = 'mission3_part_b_boss',
    carry?: { elapsedSeconds: number; civiliansSaved: number; civiliansHurt: number },
  ): void {
    this.setPaused(false);
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.abilityManager.unlockPower('flight');
    this.abilityManager.unlockPower('telekinesis');
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.combat.reset();
    this.playerController.revive();
    this.playerController.clearInputs();
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;
    this.missionRebirthUsed = false;
    this.missionRebirthInvulnTimer = 0;
    this.missionPartARebirthNoticeTimer = 0;
    this.missionGameOver = false;
    this.hitPauseTimer = 0;

    updateStoryCheckpoint(checkpoint, {
      currentMission: 'mission3',
      rebirthUnlocked: true,
      unlockPowers: ['telekinesis', 'flight'],
    });

    this.mission3PartB = new Mission3PartBController(
      this.scene,
      this.sound,
      this.collisionWorld,
      this.dynamicObjects,
      this.particles,
      {
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onDamagePlayer: (amount, knockbackVel) => {
          if (
            this.isInvincible ||
            this.missionRebirthInvulnTimer > 0 ||
            this.missionGameOver ||
            this.mission3PartB?.isInputBlocked()
          ) {
            return;
          }
          this.combat.damagePlayer(amount, this.playerController, knockbackVel);
          if (this.playerController.health <= 0) {
            this.handleMissionHealthDepleted();
          }
        },
        onCheckpointReached: (cp) => {
          updateStoryCheckpoint(cp, { currentMission: 'mission3' });
        },
        onChoiceMade: (heroId, outcome) => {
          const prev = loadStorySave()?.choices.heroes[heroId];
          const updated = setHeroChoiceInSave(heroId, outcome);
          this.heroPowers.syncChoices(updated.choices.heroes);
          this.halesHideout.setDrakeOutcome(updated.choices.heroes['drake'] ?? null);
          if (!prev) {
            this.powerUnlockBannerText = 'PHOENIX CRY UNLOCKED: Press 1.';
            this.powerUnlockBannerTimer = 6.5;
          }
        },
        onMissionComplete: (stats: Mission3CompleteStats) => {
          const save = ensureStorySave();
          const completed = save.act2Completed.includes('dead_air')
            ? save.act2Completed
            : [...save.act2Completed, 'dead_air' as Act2MissionId];
          updateStoryCheckpoint('open_world', {
            currentMission: 'open_world',
            openWorldUnlocked: true,
            mission3Stats: {
              elapsedSeconds: stats.elapsedSeconds,
              civiliansSaved: stats.civiliansSaved,
              civiliansHurt: stats.civiliansHurt,
              choice: stats.choice,
            },
          });
          if (!save.act2Completed.includes('dead_air')) {
            toggleAct2MissionCompleteInSave('dead_air');
          }
          void completed;
          this.act2Landmarks.setKlaxonDefeated(true);
          this.cityAdditions.setKlaxonDefeated(true);
          this.emitTelemetry();
        },
      },
    );
    this.mission3PartB.setDialogueAudioAdapter(this.dialogueAudioAdapter ?? null);
    this.mission3PartB.start(this.playerController, checkpoint, carry);

    this.gameMode = 'mission3_part_b';
    this.applyWorldVisibilityForMode('mission3_part_b');
    this.thirdPersonCam.resetBehind(Math.PI, this.playerController.position);
    this.lastMission3CamOverride = this.mission3PartB.update(
      0,
      this.playerController,
      false,
      false,
    );
    this.emitTelemetry();
  }

  public completeMission3ToCity(): void {
    this.sound.unlock();
    this.sound.playUiToggle();
    this.setPaused(false);
    this.missionGameOver = false;
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;

    const owSave = loadStorySave();
    this.heroPowers.syncChoices(owSave?.choices.heroes ?? {});
    this.halesHideout.setDrakeOutcome(owSave?.choices.heroes['drake'] ?? null);
    this.act2Landmarks.setKlaxonDefeated(true);
    this.cityAdditions.setKlaxonDefeated(true);

    this.collisionWorld.setTerrainHeightFn(getTerrainHeight);
    this.dynamicObjects.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setCutsceneLock(false, false);
    this.applyUnlockedPowersFromSave(true);
    this.applySavedUpgrades(false);
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.cityMissionMarkers.resetEntryCooldown(2.8);
    this.act2Landmarks.resetEntryCooldown(2.8);

    this.gameMode = 'open_world';
    this.applyWorldVisibilityForMode('open_world');
    this.playerController.setSpawnPoint(-62, 0.25, -280, 0);
    this.playerController.teleportTo(-62, 0.25, -280, 0);
    this.worldStream.prewarmAround(-62, -280);
    this.thirdPersonCam.resetBehind(0, this.playerController.position);
    this.interactiveWorld.showBanner(
      'KLAXON DEFEATED AT MERIDIAN ARENA · New mission leads unlocked',
      5.0,
    );
    this.emitTelemetry();
  }

  public startMission4PartA(checkpoint: StoryCheckpointId = 'mission4_part_a_intro'): void {
    this.setPaused(false);
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.applyUnlockedPowersFromSave(true);
    this.abilityManager.unlockPower('flight');
    this.abilityManager.unlockPower('telekinesis');
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.abilityManager.selectById('flight', this.abilityContext);
    this.combat.reset();
    this.playerController.revive();
    this.playerController.clearInputs();
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;
    this.missionRebirthUsed = false;
    this.missionRebirthInvulnTimer = 0;
    this.missionPartARebirthNoticeTimer = 0;
    this.missionGameOver = false;
    this.hitPauseTimer = 0;

    updateStoryCheckpoint(checkpoint, {
      currentMission: 'mission4',
      rebirthUnlocked: true,
      unlockPowers: ['telekinesis', 'flight'],
    });

    this.mission4PartA = new Mission4PartAController(
      this.scene,
      this.sound,
      this.collisionWorld,
      this.particles,
      {
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onDamagePlayer: (amount, knockbackVel) => {
          if (
            this.isInvincible ||
            this.missionRebirthInvulnTimer > 0 ||
            this.missionGameOver ||
            this.mission4PartA?.isInputBlocked()
          ) {
            return;
          }
          this.combat.damagePlayer(amount, this.playerController, knockbackVel);
          if (this.playerController.health <= 0) {
            this.handleMissionHealthDepleted();
          }
        },
        onCheckpointReached: (cp) => {
          updateStoryCheckpoint(cp, { currentMission: 'mission4' });
        },
        onRestartCheckpoint: () => {
          const cur = loadStorySave()?.checkpoint;
          if (
            cur === 'mission4_part_a_car3' ||
            cur === 'mission4_part_a_car6' ||
            cur === 'mission4_part_a_vault'
          ) {
            this.startMission4PartA(cur);
          } else {
            this.startMission4PartA('mission4_part_a_intro');
          }
        },
        onHandOffToPartB: () => {
          this.startMission4PartB('mission4_part_b_boss', 'vault_station');
        },
      },
    );
    this.mission4PartA.setDialogueAudioAdapter(this.dialogueAudioAdapter ?? null);
    this.mission4PartA.start(this.playerController, checkpoint);

    this.gameMode = 'mission4_part_a';
    this.applyWorldVisibilityForMode('mission4_part_a');
    this.thirdPersonCam.resetBehind(Math.PI, this.playerController.position);
    this.lastMission3CamOverride = this.mission4PartA.update(
      0,
      this.playerController,
      this.thirdPersonCam.camera.position,
    );
    this.emitTelemetry();
  }

  public startMission4PartB(
    checkpoint: StoryCheckpointId = 'mission4_part_b_boss',
    startLocation: Mission4FightLocationId = 'vault_station',
  ): void {
    this.setPaused(false);
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.applyUnlockedPowersFromSave(true);
    this.abilityManager.unlockPower('flight');
    this.abilityManager.unlockPower('telekinesis');
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.abilityManager.selectById('flight', this.abilityContext);
    this.combat.reset();
    this.playerController.revive();
    this.playerController.clearInputs();
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;
    this.missionRebirthUsed = false;
    this.missionRebirthInvulnTimer = 0;
    this.missionPartARebirthNoticeTimer = 0;
    this.missionGameOver = false;
    this.hitPauseTimer = 0;

    this.collisionWorld.setTerrainHeightFn(getTerrainHeight);
    this.dynamicObjects.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setWorldBounds(WORLD_COUNTRY_BOUNDS);

    updateStoryCheckpoint(checkpoint, {
      currentMission: 'mission4',
      rebirthUnlocked: true,
      unlockPowers: ['telekinesis', 'flight'],
    });

    this.mission4PartB = new Mission4PartBController(
      this.scene,
      this.sound,
      this.collisionWorld,
      this.particles,
      this.halcyonTower,
      this.stormDrains,
      {
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onDamagePlayer: (amount, knockbackVel) => {
          if (
            this.isInvincible ||
            this.missionRebirthInvulnTimer > 0 ||
            this.missionGameOver ||
            this.mission4PartB?.isInputBlocked()
          ) {
            return;
          }
          this.combat.damagePlayer(amount, this.playerController, knockbackVel);
          if (this.playerController.health <= 0) {
            this.handleMissionHealthDepleted();
          }
        },
        onCheckpointReached: (cp) => {
          updateStoryCheckpoint(cp, { currentMission: 'mission4' });
        },
        onRecoverD12File: () => {
          collectKillaFileInSave('kf-emily-d12', 0);
          const cur = ensureStorySave();
          updateStoryCheckpoint(cur.checkpoint, {
            storyFlag: { key: 'emilys_vault_data', value: true },
          });
        },
        onChoiceMade: (heroId, outcome) => {
          const prev = loadStorySave()?.choices.heroes[heroId];
          const updated = setHeroChoiceInSave(heroId, outcome);
          this.heroPowers.syncChoices(updated.choices.heroes);
          this.halesHideout.setEmilyOutcome(outcome, true);
          if (!prev) {
            this.powerUnlockBannerText = 'FLASHPOINT UNLOCKED: Press 2.';
            this.powerUnlockBannerTimer = 6.5;
          }
        },
        onMissionComplete: (stats: Mission4CompleteStats) => {
          const save = ensureStorySave();
          updateStoryCheckpoint('open_world', {
            currentMission: 'open_world',
            openWorldUnlocked: true,
            storyFlag: { key: 'emilys_vault_data', value: true },
            mission4Stats: {
              elapsedSeconds: stats.elapsedSeconds,
              perfectCounters: stats.perfectCounters,
              choice: stats.choice,
            },
          });
          if (!save.act2Completed.includes('blinkstorm')) {
            toggleAct2MissionCompleteInSave('blinkstorm');
          }
          this.cityAdditions.setBlinkDefeated(true);
          this.emitTelemetry();
        },
        onRequestFlightToggle: (enabled) => {
          if (enabled) {
            this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
            this.abilityManager.flight.activate(this.abilityContext);
          } else {
            this.abilityManager.flight.deactivate(this.abilityContext);
          }
        },
      },
    );
    this.mission4PartB.setDialogueAudioAdapter(this.dialogueAudioAdapter ?? null);
    this.mission4PartB.start(this.playerController, checkpoint, startLocation);

    this.gameMode = 'mission4_part_b';
    this.applyWorldVisibilityForMode('mission4_part_b');
    this.thirdPersonCam.resetBehind(this.playerController.facingYaw, this.playerController.position);
    this.lastMission3CamOverride = this.mission4PartB.update(
      0,
      this.playerController,
      this.thirdPersonCam.camera.position,
      false,
      false,
      false,
    );
    this.emitTelemetry();
  }

  public startMission5PartA(
    checkpoint: StoryCheckpointId = 'mission5_part_a_intro',
  ): void {
    this.disposeActiveMission();
    this.missionGameOver = false;
    this.mission5FailReason = null;
    this.mission5FailTimer = 0;
    this.mission5LastCheckpoint = checkpoint;
    this.playerController.revive();
    this.playerController.setMaxFlightAltitude(40);
    this.abilityManager.unlockPower('flight');
    this.abilityManager.unlockPower('telekinesis');
    this.abilityManager.unlockPower('lightning');
    this.abilityManager.unlockPower('fire');
    updateStoryCheckpoint(checkpoint, { currentMission: 'mission5' });

    this.mission5PartA = new Mission5PartAController(
      this.scene,
      this.playerController,
      this.sound,
      this.collisionWorld,
      this.particles,
      this.lowellDistrict,
      {
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onFail: (reason) => {
          if (this.mission5FailReason) return;
          this.mission5FailReason = reason;
          this.mission5FailTimer = 2.4;
          this.sound.playHeavyChunkHit();
          this.emitTelemetry();
        },
        onCheckpointReached: (cp) => {
          this.mission5LastCheckpoint = cp;
          updateStoryCheckpoint(cp, { currentMission: 'mission5' });
        },
        onHandOffToPartB: (stats) => {
          this.startMission5PartB('mission5_part_b_mindscape', stats);
        },
      },
      checkpoint,
    );

    this.gameMode = 'mission5_part_a';
    this.applyWorldVisibilityForMode('mission5_part_a');
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );
    this.emitTelemetry();
  }

  public startMission5PartB(
    checkpoint: StoryCheckpointId = 'mission5_part_b_mindscape',
    carryStats?: { timesSpotted?: number; blocksFreed?: number },
  ): void {
    this.disposeActiveMission();
    this.missionGameOver = false;
    this.mission5FailReason = null;
    this.mission5FailTimer = 0;
    this.mission5LastCheckpoint = checkpoint;
    this.playerController.revive();
    this.playerController.setMaxFlightAltitude(190);
    this.abilityManager.unlockPower('flight');
    this.abilityManager.unlockPower('telekinesis');
    this.abilityManager.unlockPower('lightning');
    this.abilityManager.unlockPower('fire');
    updateStoryCheckpoint(checkpoint, { currentMission: 'mission5' });

    const partB = new Mission5PartBController(
      this.scene,
      this.playerController,
      this.sound,
      this.particles,
      {
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onDamagePlayer: (amount, knockbackVel) => {
          if (
            this.isInvincible ||
            this.missionRebirthInvulnTimer > 0 ||
            this.missionGameOver ||
            this.mission5PartB?.isInputBlocked()
          ) {
            return;
          }
          this.combat.damagePlayer(amount, this.playerController, knockbackVel);
          if (this.playerController.health <= 0) {
            this.handleMissionHealthDepleted();
          }
        },
        onCheckpointReached: (cp) => {
          this.mission5LastCheckpoint = cp;
          updateStoryCheckpoint(cp, { currentMission: 'mission5' });
        },
        onChoiceMade: (heroId, outcome) => {
          const prev = loadStorySave()?.choices.heroes[heroId];
          const updated = setHeroChoiceInSave(heroId, outcome);
          this.heroPowers.syncChoices(updated.choices.heroes);
          this.halesHideout.setKaiOutcome(outcome, true);
          if (!prev) {
            this.powerUnlockBannerText =
              'EMBER LINK UNLOCKED: Press 3 while aiming at an enemy.';
            this.powerUnlockBannerTimer = 7.0;
          }
        },
        onMissionComplete: (stats: Mission5CompleteStats) => {
          const save = ensureStorySave();
          updateStoryCheckpoint('open_world', {
            currentMission: 'open_world',
            openWorldUnlocked: true,
            mission5Stats: {
              elapsedSeconds: stats.elapsedSeconds,
              timesSpotted: stats.timesSpotted,
              blocksFreed: stats.blocksFreed,
              choice: stats.choice,
            },
          });
          if (!save.act2Completed.includes('hollow_city')) {
            toggleAct2MissionCompleteInSave('hollow_city');
          }
          this.cityAdditions.setMarionetteDefeated(true);
          this.lowellDistrict.setRecoveredCiviliansVisible(true);
          this.emitTelemetry();
        },
      },
      checkpoint,
      carryStats,
    );
    this.mission5PartB = partB;
    this.collisionWorld.setTerrainHeightFn((x, z) =>
      partB.isClocktowerDefeatActive() ? getTerrainHeight(x, z) : partB.getGroundHeight(x, z),
    );
    this.sound.setMuffled(checkpoint !== 'mission5_part_b_defeat');

    this.gameMode = 'mission5_part_b';
    this.applyWorldVisibilityForMode('mission5_part_b');
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );
    this.emitTelemetry();
  }

  public completeMission5ToCity(): void {
    this.sound.unlock();
    this.sound.playUiToggle();
    this.setPaused(false);
    this.missionGameOver = false;
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;

    const owSave = loadStorySave();
    this.heroPowers.syncChoices(owSave?.choices.heroes ?? {});
    this.halesHideout.setDrakeOutcome(owSave?.choices.heroes['drake'] ?? null);
    this.halesHideout.setEmilyOutcome(
      owSave?.choices.heroes['emily'] ?? null,
      Boolean(owSave?.act2Completed.includes('blinkstorm')),
    );
    this.halesHideout.setKaiOutcome(owSave?.choices.heroes['kai'] ?? null, true);
    this.cityAdditions.setMarionetteDefeated(true);
    this.lowellDistrict.setRecoveredCiviliansVisible(true);

    this.collisionWorld.setTerrainHeightFn(getTerrainHeight);
    this.dynamicObjects.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setCutsceneLock(false, false);
    this.applyUnlockedPowersFromSave(true);
    this.applySavedUpgrades(false);
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.cityMissionMarkers.resetEntryCooldown(2.8);
    this.act2Landmarks.resetEntryCooldown(2.8);

    this.gameMode = 'open_world';
    this.applyWorldVisibilityForMode('open_world');
    this.playerController.setSpawnPoint(LOWELL_CENTER_X, LOWELL_CLOCKTOWER_TOP_Y + 0.25, LOWELL_CENTER_Z, Math.PI);
    this.playerController.teleportTo(LOWELL_CENTER_X, LOWELL_CLOCKTOWER_TOP_Y + 0.25, LOWELL_CENTER_Z, Math.PI);
    this.thirdPersonCam.resetBehind(Math.PI, this.playerController.position);
    this.interactiveWorld.showBanner(
      'MARIONETTE DEFEATED. LOWELL DISTRICT RESIDENTS RECOVERING.',
      6.0,
    );
    this.emitTelemetry();
  }

  public completeMission4ToCity(): void {
    this.sound.unlock();
    this.sound.playUiToggle();
    this.setPaused(false);
    this.missionGameOver = false;
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;

    const owSave = loadStorySave();
    this.heroPowers.syncChoices(owSave?.choices.heroes ?? {});
    this.halesHideout.setDrakeOutcome(owSave?.choices.heroes['drake'] ?? null);
    this.halesHideout.setEmilyOutcome(owSave?.choices.heroes['emily'] ?? null, true);
    this.cityAdditions.setBlinkDefeated(true);

    this.collisionWorld.setTerrainHeightFn(getTerrainHeight);
    this.dynamicObjects.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setCutsceneLock(false, false);
    this.applyUnlockedPowersFromSave(true);
    this.applySavedUpgrades(false);
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.cityMissionMarkers.resetEntryCooldown(2.8);
    this.act2Landmarks.resetEntryCooldown(2.8);

    this.gameMode = 'open_world';
    this.applyWorldVisibilityForMode('open_world');
    // Return player to open world on top of Halcyon Tower!
    this.playerController.setSpawnPoint(HALCYON_CENTER_X, HALCYON_ROOF_Y + 0.35, HALCYON_CENTER_Z + 4, Math.PI);
    this.playerController.teleportTo(HALCYON_CENTER_X, HALCYON_ROOF_Y + 0.35, HALCYON_CENTER_Z + 4, Math.PI);
    this.thirdPersonCam.resetBehind(Math.PI, this.playerController.position);
    this.interactiveWorld.showBanner(
      'BLINK DEFEATED. KILLA VAULT NETWORK SECURE.',
      5.5,
    );
    this.emitTelemetry();
  }

  public triggerHeroPowerSlot(slot: number): boolean {
    if (
      this.gameMode !== 'open_world' &&
      this.gameMode !== 'mission3_part_b' &&
      this.gameMode !== 'mission4_part_a' &&
      this.gameMode !== 'mission4_part_b' &&
      this.gameMode !== 'mission5_part_a' &&
      this.gameMode !== 'mission5_part_b'
    ) {
      return false;
    }

    if (slot === 2) {
      const forward = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(forward).normalize();
      // Prefer horizontal camera aim when on ground
      if (!this.playerController.isFlying()) {
        forward.y = 0;
        if (forward.lengthSq() < 0.001) {
          forward.set(Math.sin(this.playerController.facingYaw), 0, Math.cos(this.playerController.facingYaw));
        }
        forward.normalize();
      }
      const res = this.heroPowers.triggerFlashpoint(
        this.playerController.position,
        forward,
        this.collisionWorld,
        this.sound,
        this.particles,
      );
      if (!res) return false;
      this.playerController.teleportTo(
        res.destination.x,
        res.destination.y,
        res.destination.z,
        this.playerController.facingYaw,
      );
      this.thirdPersonCam.addShake(res.variant === 'scorched' ? 0.52 : 0.32);

      // Apply vanished-spot flame explosion to enemies / bosses
      const dmg = res.damage * this.combat.damageMultiplier;
      if (this.gameMode === 'mission3_part_b' && this.mission3PartB) {
        this.mission3PartB.handlePlayerImpact(res.origin, res.blastRadius, dmg);
      } else if (this.gameMode === 'mission4_part_a' && this.mission4PartA) {
        this.mission4PartA.handlePlayerImpact(res.origin, res.blastRadius, dmg);
      } else if (this.gameMode === 'mission4_part_b' && this.mission4PartB) {
        this.mission4PartB.handlePlayerImpact(res.origin, res.blastRadius, dmg);
      } else if (this.gameMode === 'mission5_part_a' && this.mission5PartA) {
        this.mission5PartA.applyPlayerAttackAt(res.origin, res.blastRadius, dmg);
      } else if (this.gameMode === 'mission5_part_b' && this.mission5PartB) {
        this.mission5PartB.handlePlayerImpact(res.origin, res.blastRadius, dmg);
      } else if (this.gameMode === 'open_world') {
        const enemies = this.encounters.getAliveEnemies();
        for (const e of enemies) {
          const toE = e.position.clone().sub(res.origin);
          const dist = toE.length();
          if (dist > res.blastRadius) continue;
          const dirE = dist > 0.01 ? toE.normalize() : new THREE.Vector3(0, 1, 0);
          e.staggerTimer = Math.max(e.staggerTimer, res.stunDuration);
          e.onDamage({
            targetId: e.id,
            amount: dmg,
            hitPoint: e.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
            direction: dirE,
            sourceAbility: 'fire',
            chainDepth: 0,
          });
          e.velocity.addScaledVector(dirE, res.knockback);
        }
        this.openWorldActivities.handlePlayerPowerOrStrikeImpact(res.origin, res.blastRadius, dmg);
        this.checkCivicAssist(res.origin, res.blastRadius, dmg);
        this.cityShopSystem.applyDamageAt(res.origin, res.blastRadius, dmg);
      }
      this.emitTelemetry();
      return true;
    }

    if (slot === 3) {
      const forward = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(forward).normalize();
      const res = this.heroPowers.triggerEmberLink(
        this.playerController.position,
        forward,
        this.sound,
        this.particles,
      );
      if (!res) return false;
      this.thirdPersonCam.addShake(res.variant === 'scorched' ? 0.42 : 0.24);
      if (this.gameMode === 'open_world') {
        const enemies = this.encounters.getAliveEnemies();
        let bestEnemy: (typeof enemies)[number] | null = null;
        let bestScore = Infinity;
        for (const e of enemies) {
          const toE = e.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(res.origin);
          const dist = toE.length();
          if (dist > res.range) continue;
          const angle = toE.clone().normalize().angleTo(res.direction);
          if (angle > 0.52) continue;
          const score = dist + angle * 14;
          if (score < bestScore) {
            bestScore = score;
            bestEnemy = e;
          }
        }
        if (bestEnemy) {
          this.emberLinkedEnemies.set(bestEnemy.id, {
            remainingSec: res.durationSec,
            attackTimer: 0.45,
            fxTimer: 0.12,
            variant: res.variant,
            explosionRadius: res.explosionRadius,
            explosionDamage: res.explosionDamage,
          });
          this.particles.emitBurst(
            bestEnemy.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
            24,
            res.variant === 'scorched' ? 0x991b1b : 0xa855f7,
            7.5,
            0.65,
            1.4,
            1.3,
          );
          this.interactiveWorld.showBanner(
            res.variant === 'scorched'
              ? 'EMBER LINK (SCORCHED) — EXPLODES ON EXPIRY'
              : 'EMBER LINK (RESONANCE) — TARGET SEIZED',
            2.4,
          );
        }
      } else if (this.gameMode === 'mission5_part_b' && this.mission5PartB) {
        const mid = res.origin.clone().addScaledVector(res.direction, 10);
        this.mission5PartB.handlePlayerImpact(mid, 6.0, 50);
      }
      this.emitTelemetry();
      return true;
    }

    if (slot !== 1) return false;
    const forward = new THREE.Vector3();
    this.thirdPersonCam.camera.getWorldDirection(forward).normalize();
    const res = this.heroPowers.triggerPhoenixCry(
      this.playerController.position,
      forward,
      this.sound,
      this.particles,
    );
    if (!res) return false;

    this.thirdPersonCam.addShake(res.variant === 'scorched' ? 0.52 : 0.34);

    // Hit Mission 3 Part B boss if inside cone
    if (this.gameMode === 'mission3_part_b' && this.mission3PartB) {
      const drakePos = this.mission3PartB.layout.drakeGroup.position;
      const toDrake = drakePos.clone().sub(res.origin);
      const dist = toDrake.length();
      if (dist <= res.range) {
        const angle = toDrake.normalize().angleTo(res.direction);
        if (angle <= res.halfAngleRad) {
          this.mission3PartB.handlePlayerImpact(
            drakePos,
            5.0,
            res.damage * this.combat.damageMultiplier,
          );
        }
      }
    }

    // Hit Mission 4 Part A guards/drones & Blink Scar counter inside cone
    if (this.gameMode === 'mission4_part_a' && this.mission4PartA) {
      this.mission4PartA.handlePhoenixCry(
        res.origin,
        res.direction,
        res.halfAngleRad,
        res.range,
        res.damage * this.combat.damageMultiplier,
        res.staggerDuration,
      );
    }

    // Stagger Mission 4 Part B boss (Blink) if visible inside cone
    if (this.gameMode === 'mission4_part_b' && this.mission4PartB) {
      this.mission4PartB.handlePhoenixCry(
        res.origin,
        res.direction,
        res.range,
        res.damage * this.combat.damageMultiplier,
      );
    }
    if (this.gameMode === 'mission5_part_a' && this.mission5PartA) {
      const mid = res.origin.clone().addScaledVector(res.direction, res.range * 0.48);
      this.mission5PartA.applyPlayerAttackAt(
        mid,
        res.range * 0.55,
        res.damage * this.combat.damageMultiplier,
      );
    }
    if (this.gameMode === 'mission5_part_b' && this.mission5PartB) {
      const mid = res.origin.clone().addScaledVector(res.direction, res.range * 0.48);
      this.mission5PartB.handlePlayerImpact(
        mid,
        res.range * 0.55,
        res.damage * this.combat.damageMultiplier,
      );
    }

    // Hit open-world enemies, street events, and shop robbers inside the cone
    if (this.gameMode === 'open_world') {
      const enemies = this.encounters.getAliveEnemies();
      for (const e of enemies) {
        const toE = e.position.clone().add(new THREE.Vector3(0, 1, 0)).sub(res.origin);
        const dist = toE.length();
        if (dist > res.range) continue;
        const dirE = toE.clone().normalize();
        if (dirE.angleTo(res.direction) > res.halfAngleRad) continue;
        e.staggerTimer = Math.max(e.staggerTimer, res.staggerDuration);
        e.onDamage({
          targetId: e.id,
          amount: res.damage * this.combat.damageMultiplier,
          hitPoint: e.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
          direction: dirE,
          sourceAbility: 'fire',
          chainDepth: 0,
        });
        e.velocity.addScaledVector(dirE, res.knockback * 0.5);
      }
      const midPoint = res.origin.clone().addScaledVector(res.direction, res.range * 0.48);
      this.openWorldActivities.handlePlayerPowerOrStrikeImpact(
        midPoint,
        res.range * 0.55,
        res.damage * this.combat.damageMultiplier,
      );
      this.checkCivicAssist(
        midPoint,
        res.range * 0.55,
        res.damage * this.combat.damageMultiplier,
      );
      this.cityShopSystem.applyDamageAt(
        midPoint,
        res.range * 0.55,
        res.damage * this.combat.damageMultiplier,
      );
    }

    this.emitTelemetry();
    return true;
  }

  public devSetHeroChoice(heroId: HeroId, outcome: HeroChoiceOutcome | null): void {
    const updated = setHeroChoiceInSave(heroId, outcome);
    this.heroPowers.syncChoices(updated.choices.heroes);
    if (heroId === 'drake') {
      this.halesHideout.setDrakeOutcome(outcome);
    }
    if (heroId === 'emily') {
      this.halesHideout.setEmilyOutcome(outcome, updated.act2Completed.includes('blinkstorm'));
    }
    if (heroId === 'kai') {
      this.halesHideout.setKaiOutcome(outcome, updated.act2Completed.includes('hollow_city'));
    }
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public launchAct2Mission(id: Act2MissionId): void {
    if (id === 'dead_air') {
      this.sound.playUiClick();
      this.startMission3PartA('mission3_part_a_intro');
      return;
    }
    if (id === 'blinkstorm') {
      this.sound.playUiClick();
      this.startMission4PartA('mission4_part_a_intro');
      return;
    }
    if (id === 'hollow_city') {
      this.sound.playUiClick();
      this.startMission5PartA('mission5_part_a_intro');
      return;
    }
    this.interludeComingSoonTimer = 5.2;
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public dismissInterludeComingSoon(): void {
    this.interludeComingSoonTimer = 0;
    this.emitTelemetry();
  }

  public setFilesRevealedOnMap(revealed: boolean): void {
    setFilesRevealedInSave(revealed);
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public startFlightChallenge(courseId: string, warpToStart = false): boolean {
    const def = FLIGHT_CHALLENGE_DEFS.find((c) => c.id === courseId);
    if (!def) return false;
    if (warpToStart) {
      if (this.gameMode === 'hales_hideout') {
        this.exitHalesHideoutToCity();
      }
      this.playerVehicles.forceStopDriving();
      const p0 = def.rings[0];
      const p1 = def.rings[1] ?? p0;
      const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      this.worldStream.ensureRegionLoaded(getRegionAtPosition(p0.x, p0.z).id);
      this.worldStream.prewarmAround(p0.x, p0.z);
      this.playerController.teleportTo(p0.x, p0.y - 0.9, p0.z, yaw);
      this.abilityManager.unlockPower('flight');
      this.abilityManager.selectById('flight', this.abilityContext);
      if (!this.abilityManager.flight.isActive) {
        this.abilityManager.flight.activate(this.abilityContext);
      }
      this.thirdPersonCam.resetBehind(yaw, this.playerController.position);
    }
    this.openWorldActivities.startFlightChallenge(courseId);
    this.emitTelemetry();
    return true;
  }

  public cancelFlightChallenge(): void {
    this.openWorldActivities.cancelFlightChallenge();
    this.emitTelemetry();
  }

  public devAddEmbers(amount = 500): void {
    addEmbersToSave(amount);
    this.sound.playUpgradePurchase();
    this.emitTelemetry();
  }

  public devCollectAllKillaFiles(): void {
    let anyNew = false;
    for (const f of KILLA_FILE_DEFS) {
      const res = collectKillaFileInSave(f.id, 40);
      if (res.newlyCollected) anyNew = true;
    }
    if (anyNew) {
      this.sound.playKillaFilePickup();
    }
    this.emitTelemetry();
  }

  public devToggleAct2MissionComplete(id: Act2MissionId): void {
    toggleAct2MissionCompleteInSave(id);
    this.sound.playUiToggle();
    this.emitTelemetry();
  }

  public returnToTitle(): void {
    this.sound.playUiClick();
    this.setPaused(false);
    this.missionGameOver = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.keyEHeld = false;
    this.touchHoldInteract = false;
    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.combat.reset();
    this.invalidateTelemetryCaches();
    this.collisionWorld.setTerrainHeightFn(getTerrainHeight);
    this.dynamicObjects.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setCutsceneLock(false, false);
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);

    this.gameMode = 'title';
    this.applyWorldVisibilityForMode('title');
    this.emitTelemetry();
  }

  public setPaused(paused: boolean): void {
    if (this.isPaused === paused) return;
    this.isPaused = paused;
    if (paused) {
      this.pausedNeedsRender = true;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.keyEHeld = false;
      this.touchHoldInteract = false;
      this.abilityManager.lightning.setStreamHeld(false);
      this.abilityManager.fire.setStreamHeld(false);
      this.playerVehicles.clearInputs();
      this.playerController.clearInputs();
      this.thirdPersonCam.clearInputs();
    } else {
      // Reset timer so resuming from pause does not inject a phantom frame-time spike
      this.timer.reset();
      this.peakFrameTimeMs = this.avgFrameTimeMs;
    }
    this.emitTelemetry();
  }

  public setMouseSensitivity(value: number): void {
    this.mouseSensitivity = Math.max(0.3, Math.min(2.5, value));
    this.thirdPersonCam.mouseSensitivity = this.mouseSensitivity;
    saveMouseSensitivity(this.mouseSensitivity);
    this.emitTelemetry();
  }

  public devJumpTo(
    target:
      | 'mission1_part_a'
      | 'mission1_part_b'
      | 'mission2_part_a'
      | 'mission2_part_a_boss'
      | 'mission2_part_b'
      | 'mission3_part_a'
      | 'mission3_part_b'
      | 'mission4_part_a'
      | 'mission4_part_b'
      | 'mission4_loc_vault_station'
      | 'mission4_loc_halcyon_rooftop'
      | 'mission4_loc_storm_drains'
      | 'mission4_loc_halcyon_face'
      | 'mission4_loc_vault_train'
      | 'mission5_part_a'
      | 'mission5_free_market'
      | 'mission5_free_apartments'
      | 'mission5_free_park'
      | 'mission5_free_clocktower'
      | 'mission5_part_b'
      | 'mission5_part_b_boss'
      | 'open_city'
      | 'hales_hideout',
  ): void {
    if (target === 'mission1_part_a') {
      this.startMission1PartA('mission1_part_a_cutscene');
    } else if (target === 'mission1_part_b') {
      this.startMission1PartBDirect('mission1_part_b_atrium');
    } else if (target === 'mission2_part_a') {
      this.startMission2PartA('mission2_part_a_entry');
    } else if (target === 'mission2_part_a_boss') {
      this.startMission2PartA('mission2_part_a_boss');
    } else if (target === 'mission2_part_b') {
      this.startMission2PartB('mission2_part_b_freefall');
    } else if (target === 'mission3_part_a') {
      this.startMission3PartA('mission3_part_a_intro');
    } else if (target === 'mission3_part_b') {
      this.startMission3PartB('mission3_part_b_boss');
    } else if (target === 'mission4_part_a') {
      this.startMission4PartA('mission4_part_a_intro');
    } else if (target === 'mission4_part_b') {
      this.startMission4PartB('mission4_part_b_boss', 'vault_station');
    } else if (target === 'mission4_loc_vault_station') {
      this.startMission4PartB('mission4_part_b_boss', 'vault_station');
    } else if (target === 'mission4_loc_halcyon_rooftop') {
      this.startMission4PartB('mission4_part_b_boss', 'halcyon_rooftop');
    } else if (target === 'mission4_loc_storm_drains') {
      this.startMission4PartB('mission4_part_b_boss', 'storm_drains');
    } else if (target === 'mission4_loc_halcyon_face') {
      this.startMission4PartB('mission4_part_b_boss', 'halcyon_face');
    } else if (target === 'mission4_loc_vault_train') {
      this.startMission4PartB('mission4_part_b_boss', 'vault_train');
    } else if (target === 'mission5_part_a') {
      this.startMission5PartA('mission5_part_a_intro');
    } else if (target === 'mission5_free_market') {
      if (this.gameMode !== 'mission5_part_a' || !this.mission5PartA) {
        this.startMission5PartA('mission5_part_a_intro');
      }
      this.mission5PartA?.freeBlock('market', true);
    } else if (target === 'mission5_free_apartments') {
      if (this.gameMode !== 'mission5_part_a' || !this.mission5PartA) {
        this.startMission5PartA('mission5_part_a_intro');
      }
      this.mission5PartA?.freeBlock('apartments', true);
    } else if (target === 'mission5_free_park') {
      if (this.gameMode !== 'mission5_part_a' || !this.mission5PartA) {
        this.startMission5PartA('mission5_part_a_intro');
      }
      this.mission5PartA?.freeBlock('park', true);
    } else if (target === 'mission5_free_clocktower') {
      if (this.gameMode !== 'mission5_part_a' || !this.mission5PartA) {
        this.startMission5PartA('mission5_part_a_intro');
      }
      this.mission5PartA?.freeBlock('clocktower', true);
    } else if (target === 'mission5_part_b') {
      this.startMission5PartB('mission5_part_b_mindscape');
    } else if (target === 'mission5_part_b_boss') {
      this.startMission5PartB('mission5_part_b_boss');
    } else if (target === 'open_city') {
      this.startOpenWorld(true);
    } else if (target === 'hales_hideout') {
      this.enterHalesHideout();
    }
  }

  public devToggleInvincibility(): boolean {
    this.isInvincible = !this.isInvincible;
    this.combat.invincible = this.isInvincible;
    if (this.isInvincible) {
      this.playerController.revive();
    }
    this.emitTelemetry();
    return this.isInvincible;
  }

  public devUnlockAllPowers(): void {
    this.devUnlockAllOverride = true;
    this.abilityManager.setUnlockedPowers(
      ['flight', 'telekinesis', 'lightning', 'fire'],
      this.abilityContext,
    );
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    const save = loadStorySave();
    if (save) {
      updateStoryCheckpoint(save.checkpoint, {
        unlockPowers: ['flight', 'telekinesis', 'lightning', 'fire'],
      });
    }
    this.emitTelemetry();
  }

  public getSavedStatsSummary(): Mission1SavedStats | null {
    return this.storyTransitionStats ?? loadStorySave()?.mission1Stats ?? null;
  }

  public advanceMissionDialogue(): void {
    if (this.gameMode === 'mission1_part_a') {
      this.missionPartA?.advanceDialogue();
      this.emitTelemetry();
    } else if (this.gameMode === 'mission1_part_b') {
      this.missionPartB?.advanceDialogue();
      this.emitTelemetry();
    } else if (this.gameMode === 'mission2_part_a') {
      this.mission2PartA?.advanceDialogue();
      this.emitTelemetry();
    } else if (this.gameMode === 'mission2_part_b') {
      this.mission2PartB?.advanceDialogue(this.playerController, this.playerCharacter);
      this.emitTelemetry();
    } else if (this.gameMode === 'mission3_part_a') {
      this.mission3PartA?.advanceDialogue(this.playerController);
      this.emitTelemetry();
    } else if (this.gameMode === 'mission3_part_b') {
      this.mission3PartB?.advanceDialogue(this.playerController);
      this.emitTelemetry();
    } else if (this.gameMode === 'mission4_part_a') {
      this.mission4PartA?.advanceDialogue(this.playerController);
      this.emitTelemetry();
    } else if (this.gameMode === 'mission4_part_b') {
      this.mission4PartB?.advanceDialogue();
      this.emitTelemetry();
    } else if (this.gameMode === 'mission5_part_a') {
      this.mission5PartA?.advanceDialogue();
      this.emitTelemetry();
    } else if (this.gameMode === 'mission5_part_b') {
      this.mission5PartB?.advanceDialogue();
      this.emitTelemetry();
    } else if (this.gameMode === 'hales_hideout') {
      this.halesHideout.advanceDialogue();
      this.emitTelemetry();
    } else if (this.openWorldComms) {
      this.openWorldComms = null;
      this.openWorldCommsTimer = 0;
      this.emitTelemetry();
    }
  }

  public setTouchInteractHeld(pressed: boolean): void {
    this.touchHoldInteract = pressed;
  }

  private disposeActiveMission(): void {
    if (this.mission3PartA) {
      this.mission3PartA.dispose();
      this.mission3PartA = null;
    }
    if (this.mission3PartB) {
      this.mission3PartB.dispose();
      this.mission3PartB = null;
    }
    if (this.mission4PartA) {
      this.mission4PartA.dispose();
      this.mission4PartA = null;
    }
    if (this.mission4PartB) {
      this.mission4PartB.dispose();
      this.mission4PartB = null;
    }
    if (this.mission5PartA) {
      this.mission5PartA.dispose();
      this.mission5PartA = null;
    }
    if (this.mission5PartB) {
      this.mission5PartB.dispose();
      this.mission5PartB = null;
    }
    this.emberLinkedEnemies.clear();
    this.mission5FailReason = null;
    this.mission5FailTimer = 0;
    this.lastMission3CamOverride = null;
    if (this.mission2PartB) {
      this.mission2PartB.dispose();
      this.mission2PartB = null;
    }
    if (this.mission2PartA) {
      this.mission2PartA.dispose();
      this.mission2PartA = null;
    }
    if (this.missionPartB) {
      this.missionPartB.dispose();
      this.missionPartB = null;
    }
    if (this.missionPartA) {
      this.missionPartA.dispose();
      this.missionPartA = null;
    }
    if (this.gameMode !== 'hales_hideout') {
      this.halesHideout.setActive(false, false);
    }
    this.playerController.setMaxFlightAltitude(425);
    this.playerController.setExternalWind(0, 0);
    this.playerCharacter.setAshState(0);
    this.playerCharacter.setCustomDivePose(null, false);
    this.playerCharacter.root.visible = true;
    this.atmosphere.setTimeOfDayLock(null);
    this.sound.setMuffled(false);
    this.sound.setTimeFrozenSound(false);
    this.lastMissionTickResult = null;
    this.lastPartBTickResult = null;
    this.lastMission2TickResult = null;
    this.lastMission2BTickResult = null;
    this.lastHideoutCutsceneCam = undefined;
    this.hitPauseTimer = 0;
  }

  private applyWorldVisibilityForMode(mode: GameMode): void {
    const showOpenWorld = mode === 'open_world';
    const showTitleBg = mode === 'title' || mode === 'story_transition';
    const showMission2B = mode === 'mission2_part_b';
    const showMission4B = mode === 'mission4_part_b';
    const showMission5A = mode === 'mission5_part_a';
    const showMission5BClocktower =
      mode === 'mission5_part_b' && Boolean(this.mission5PartB?.isClocktowerDefeatActive());
    const showCity =
      showOpenWorld ||
      showTitleBg ||
      showMission2B ||
      showMission4B ||
      showMission5A ||
      showMission5BClocktower;

    this.city.root.visible = showCity;
    this.cityAdditions.root.visible = showCity;
    this.heroPromoBillboards.root.visible = showCity;
    if (!showOpenWorld && !showTitleBg) {
      this.heroPromoBillboards.bannerPlaneRoot.visible = false;
    }
    this.halcyonTower.root.visible = showCity;
    this.stormDrains.root.visible = showCity;
    this.lowellDistrict.root.visible = showCity;
    if (!showOpenWorld) {
      this.interiorLightPool.silenceAll();
    }
    this.act2Landmarks.root.visible = showOpenWorld;
    this.openWorldActivities.root.visible = showOpenWorld;
    if (mode !== 'hales_hideout') {
      this.halesHideout.setActive(false, false);
    }
    this.roadNetwork.root.visible = showCity;
    this.railNetwork.root.visible = showCity;
    this.trainSystem.root.visible = showOpenWorld || showTitleBg;
    this.busSystem.root.visible = showOpenWorld || showTitleBg;
    this.airportSystem.root.visible = showOpenWorld || showTitleBg;
    this.interactiveWorld.root.visible = showOpenWorld;
    this.cityMissionMarkers.root.visible = showOpenWorld;
    this.homeSystem.root.visible = showOpenWorld;
    this.cityShopSystem.root.visible = showOpenWorld;
    this.pedestrians.root.visible = showOpenWorld;
    this.cityRobots.root.visible = showOpenWorld;
    this.traffic.root.visible = showOpenWorld;
    this.skyTraffic.root.visible = showCity;
    this.marineTraffic.root.visible = showCity;
    this.playerVehicles.root.visible = showOpenWorld;
    this.encounters.root.visible = showOpenWorld;
    this.emergencySystem.setStationVisible(showCity);
    this.emergencySystem.root.visible = showOpenWorld;
    this.emergencySystem.crimeDirector.root.visible = showOpenWorld;
    this.emergencySystem.mcfdDirector.root.visible = showOpenWorld;
    this.worldStream.root.visible = showCity;
    this.fireSystem.root.visible = showOpenWorld;
    this.explosionSystem.root.visible =
      mode !== 'title' && mode !== 'story_transition';
    this.playerCharacter.root.visible =
      mode !== 'title' && mode !== 'story_transition';

    const save = loadStorySave();
    const craterUnlocked = Boolean(
      save?.openWorldUnlocked || save?.completedMissions.includes('mission2'),
    );
    if (showOpenWorld || showTitleBg) {
      this.cityAdditions.setFoundersCraterVisible(craterUnlocked);
    }

    if (mode === 'mission1_part_a' || mode === 'hales_hideout') {
      this.atmosphere.setIndoorMissionOverride(true, 0);
      this.atmosphere.setTimeOfDayLock(null);
    } else if (
      mode === 'mission2_part_a' ||
      mode === 'mission3_part_a' ||
      mode === 'mission3_part_b'
    ) {
      this.atmosphere.setIndoorMissionOverride(
        true,
        mode === 'mission2_part_a' ? 0.25 : 0.14,
      );
      this.atmosphere.setTimeOfDayLock(null);
    } else if (
      mode === 'mission2_part_b' ||
      mode === 'mission4_part_a' ||
      mode === 'mission4_part_b' ||
      mode === 'mission5_part_b'
    ) {
      this.atmosphere.setIndoorMissionOverride(
        mode === 'mission5_part_b' && !this.mission5PartB?.isClocktowerDefeatActive(),
        mode === 'mission5_part_b' ? 0.04 : 0,
      );
      this.atmosphere.setTimeOfDayLock(
        mode === 'mission4_part_a' || mode === 'mission4_part_b'
          ? 21.8
          : mode === 'mission5_part_b'
            ? 23.0
            : 22.6,
      );
    } else {
      this.atmosphere.setIndoorMissionOverride(false, 0);
      this.atmosphere.setTimeOfDayLock(null);
    }
  }

  public triggerGuard(): void {
    this.combat.triggerGuard(this.playerController);
  }

  public updateMobileSettings(patch: Partial<MobileControlSettings>): void {
    this.mobileSettings = {
      ...this.mobileSettings,
      ...patch,
      cameraSensitivity:
        patch.cameraSensitivity !== undefined
          ? Math.max(0.4, Math.min(2.5, patch.cameraSensitivity))
          : this.mobileSettings.cameraSensitivity,
    };
    this.isMobileMode = resolveMobileControlsActive(
      this.mobileSettings.modePreference,
      this.isTouchDevice,
    );
    this.thirdPersonCam.invertY = this.mobileSettings.invertCameraY;
    saveMobileSettings(this.mobileSettings);
    this.emitTelemetry();
  }

  public updateCameraComfort(patch: Partial<CameraComfortSettings>): void {
    const next: CameraComfortSettings = {
      ...this.cameraComfort,
      ...patch,
      reducedMotion: patch.reducedMotion ?? false,
    };
    this.cameraComfort = next;
    this.thirdPersonCam.setComfortSettings(next);
    saveCameraComfort(next);
    this.emitTelemetry();
  }

  public applyReducedMotionCameraPreset(enabled: boolean): void {
    const next: CameraComfortSettings = enabled
      ? { ...REDUCED_MOTION_CAMERA_PRESET }
      : {
          followStrength: 'normal',
          fovEffects: true,
          shakeLevel: 'normal',
          rollWithBank: false,
          autoFollowOnFoot: false,
          recentreDelaySec: 1.5,
          lookAhead: true,
          reducedMotion: false,
        };
    this.cameraComfort = next;
    this.thirdPersonCam.setComfortSettings(next);
    saveCameraComfort(next);
    this.emitTelemetry();
  }

  public recentreCamera(): void {
    this.thirdPersonCam.triggerRecentre();
  }

  public setCameraDebugOptions(opts: CameraDebugOptions): void {
    this.thirdPersonCam.setDebugOptions(this.scene, opts);
    this.emitTelemetry();
  }

  public getCameraDebugTelemetry(): CameraDebugTelemetry {
    return this.thirdPersonCam.getDebugTelemetry();
  }

  private fillCameraContext(isIndoors: boolean): GameplayCameraContext {
    const pPos = this.playerController.position;
    const pVel = this.playerController.velocity;
    const speedMs = pVel.length();
    const state = this.playerController.getMovementState();
    const ctx = this.camContextScratch;
    ctx.playerYaw = this.playerController.facingYaw;
    ctx.playerVelocity = pVel;
    ctx.playerSpeedMs = speedMs;
    ctx.isFlying = this.playerController.isFlying();
    ctx.isFastFlight = state === 'Fast Flight';
    ctx.isHoverBraking = ctx.isFlying && speedMs < 2.2;
    ctx.flightBankRoll = this.playerController.getFlightBankRoll();
    ctx.flightPitchSlope = this.playerController.getFlightPitchSlope();
    ctx.isStealth = this.playerController.isCrouching();
    ctx.isInsideLowCeiling = isIndoors;
    ctx.overWater =
      this.gameMode === 'open_world' &&
      pPos.y < 2.5 &&
      getTerrainHeight(pPos.x, pPos.z) < 0.0;
    ctx.hasForwardMoveInput = this.playerController.hasForwardMoveInput();
    return ctx;
  }

  public toggleTouchControlsVisible(): void {
    if (this.isMobileMode) {
      this.updateMobileSettings({
        touchControlsVisible: !this.mobileSettings.touchControlsVisible,
      });
    } else {
      this.updateMobileSettings({
        modePreference: 'mobile',
        touchControlsVisible: true,
      });
    }
  }

  public triggerHapticFeedback(pattern: number | number[] = 12): void {
    if (!this.isMobileMode && !this.isTouchDevice) return;
    triggerHaptic(pattern, this.mobileSettings.hapticsEnabled);
  }

  public setTouchMove(x: number, y: number, stickEdgeSprint: boolean): void {
    this.sound.unlock();
    this.playerController.setTouchMove(x, y, stickEdgeSprint);
  }

  public applyTouchCameraDelta(dx: number, dy: number): void {
    this.thirdPersonCam.applyTouchLook(
      dx,
      dy,
      this.mobileSettings.cameraSensitivity,
      this.mobileSettings.invertCameraY,
    );
  }

  public setTouchJump(pressed: boolean): void {
    this.sound.unlock();
    if (pressed) {
      this.triggerHapticFeedback(10);
      if (
        this.gameMode === 'mission2_part_b' &&
        this.mission2PartB?.requestPullUp(this.playerController, this.playerCharacter)
      ) {
        this.abilityManager.unlockPower('flight');
        this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
        this.abilityManager.flight.activate(this.abilityContext);
        this.emitTelemetry();
        return;
      }
    }
    this.playerController.setTouchJump(pressed);
  }

  public setTouchDescend(pressed: boolean): void {
    this.sound.unlock();
    if (pressed) {
      this.triggerHapticFeedback(8);
    }
    this.playerController.setTouchDescend(pressed);
  }

  public setTouchSprint(pressed: boolean): void {
    this.sound.unlock();
    this.playerController.setTouchSprint(pressed);
  }

  public setTouchDriveInput(patch: {
    throttle?: number;
    steer?: number;
    boost?: boolean;
    handbrake?: boolean;
  }): void {
    this.sound.unlock();
    this.playerVehicles.setTouchDriveInput(patch);
  }

  public honkVehicleHorn(): void {
    this.sound.unlock();
    this.triggerHapticFeedback(16);
    this.playerVehicles.honkHorn();
  }

  public toggleRideCamera(): void {
    this.sound.unlock();
    this.triggerHapticFeedback(10);
    const cycle = this.thirdPersonCam.cycleRideViewMode();
    if (cycle.toggleProviderWindow) {
      this.playerController.getActiveRide()?.toggleCameraMode();
    }
    this.emitTelemetry();
  }

  public triggerTouchAttackDown(): void {
    this.sound.unlock();
    if (
      this.isPaused ||
      this.missionGameOver ||
      this.gameMode === 'title' ||
      this.gameMode === 'story_transition' ||
      this.isMapOpen ||
      this.isCustomizeOpen ||
      this.playerController.isRiding()
    ) {
      return;
    }
    if (this.gameMode === 'mission2_part_a' && this.mission2PartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission2_part_b' && this.mission2PartB?.isInputBlocked()) {
      return;
    }
    this.triggerHapticFeedback(14);
    if (this.gameMode === 'mission2_part_b' && this.mission2PartB) {
      if (this.mission2PartB.onPlayerAttackTriggered(this.playerController)) {
        this.emitTelemetry();
        return;
      }
    }
    const selected = this.abilityManager.getSelectedId();
    if (!this.abilityManager.telekinesis.hasHeldObject()) {
      if (selected === 'lightning') {
        this.abilityManager.lightning.setStreamHeld(true);
      } else if (selected === 'fire') {
        this.abilityManager.fire.setStreamHeld(true);
      }
    }
    const usedAbility = this.abilityManager.handlePrimaryClick(this.abilityContext);
    if (!usedAbility) {
      this.triggerMelee();
    }
  }

  public triggerTouchAttackUp(): void {
    this.abilityManager.lightning.setStreamHeld(false);
    this.abilityManager.fire.setStreamHeld(false);
  }

  public triggerTouchMelee(): void {
    this.sound.unlock();
    if (
      this.isPaused ||
      this.missionGameOver ||
      this.gameMode === 'title' ||
      this.gameMode === 'story_transition' ||
      this.isMapOpen ||
      this.isCustomizeOpen ||
      this.playerController.isRiding()
    ) {
      return;
    }
    this.triggerHapticFeedback(14);
    this.triggerMelee();
  }

  public triggerTouchGuard(): void {
    this.sound.unlock();
    if (
      this.isPaused ||
      this.missionGameOver ||
      this.gameMode === 'title' ||
      this.gameMode === 'story_transition' ||
      this.isMapOpen ||
      this.isCustomizeOpen ||
      this.playerController.isRiding()
    ) {
      return;
    }
    this.triggerHapticFeedback(16);
    this.triggerGuard();
  }

  public triggerTouchInteract(): void {
    this.sound.unlock();
    if (
      this.isPaused ||
      this.missionGameOver ||
      this.gameMode === 'title' ||
      this.gameMode === 'story_transition'
    ) {
      return;
    }
    if (this.gameMode === 'mission1_part_a' && this.missionPartA) {
      if (this.missionPartA.isInputBlocked()) {
        this.advanceMissionDialogue();
        return;
      }
      this.triggerHapticFeedback(14);
      if (this.missionPartA.tryTearOpenDoor(this.playerController)) {
        this.emitTelemetry();
        return;
      }
      this.abilityManager.telekinesis.tryLiftPropWithRightClick(this.abilityContext);
      this.emitTelemetry();
      return;
    }
    if (this.gameMode === 'mission1_part_b' && this.missionPartB) {
      if (this.missionPartB.isCutsceneLocked()) {
        this.advanceMissionDialogue();
        return;
      }
      this.triggerHapticFeedback(14);
      if (this.missionPartB.handleInteractPress(this.playerController.position)) {
        this.emitTelemetry();
        return;
      }
      this.emitTelemetry();
      return;
    }
    if (this.gameMode === 'mission2_part_a' && this.mission2PartA) {
      if (this.mission2PartA.isInputBlocked()) {
        this.advanceMissionDialogue();
        return;
      }
      this.triggerHapticFeedback(14);
      if (this.mission2PartA.handleInteractPress(this.playerController.position)) {
        this.emitTelemetry();
        return;
      }
      this.abilityManager.telekinesis.tryLiftPropWithRightClick(this.abilityContext);
      this.emitTelemetry();
      return;
    }
    if (this.gameMode === 'hales_hideout') {
      if (this.halesHideout.isInputBlocked()) {
        this.advanceMissionDialogue();
        return;
      }
      const st = this.halesHideout.getNearestStationPrompt();
      if (st) {
        this.triggerHapticFeedback(14);
        this.handleHideoutStationAction(st.station);
      }
      return;
    }
    if (this.isMapOpen || this.isCustomizeOpen || this.isHideoutOverlayOpen) {
      return;
    }
    this.triggerHapticFeedback(14);

    if (this.playerController.isRiding()) {
      const exitRes = this.playerController.disembarkRide();
      if (exitRes.inAir) {
        this.abilityManager.flight.activate(this.abilityContext);
      }
      this.emitTelemetry();
      return;
    }

    if (this.abilityManager.telekinesis.hasHeldObject()) {
      this.abilityManager.telekinesis.onInteract(this.abilityContext);
      this.emitTelemetry();
      return;
    }

    const pPos = this.playerController.position;
    if (this.gameMode === 'open_world') {
      const actRes = this.openWorldActivities.tryInteractWithActivities(
        pPos,
        true,
        0.016,
      );
      if (actRes.collectedFileTitle) {
        this.interactiveWorld.showBanner(
          `Recovered File · ${actRes.collectedFileTitle} (+40 Embers)`,
          4.2,
        );
        this.emitTelemetry();
        return;
      }
    }
    const ride =
      this.busSystem.tryBoardNearest(pPos) ??
      this.trainSystem.tryBoardNearest(pPos) ??
      this.airportSystem.tryBoardNearest(pPos);
    if (ride) {
      if (this.playerController.isFlying()) {
        this.abilityManager.flight.deactivate(this.abilityContext);
      }
      this.playerController.startRide(ride);
      this.emitTelemetry();
      return;
    }

    if (this.cityShopSystem.tryInteract(pPos)) {
      if (this.cityShopSystem.getActiveShopModalId() !== null) {
        this.playerController.clearInputs();
        document.exitPointerLock?.();
      }
      this.emitTelemetry();
      return;
    }
    if (this.homeSystem.tryInteract(pPos)) {
      this.emitTelemetry();
      return;
    }
    if (this.interactiveWorld.tryInteract(pPos)) {
      this.emitTelemetry();
      return;
    }
    const stationNotice = this.emergencySystem.tryStationInteract(
      pPos,
      (tx, ty, tz) => {
        this.playerController.teleportTo(tx, ty, tz);
      },
    );
    if (stationNotice) {
      this.interactiveWorld.showBanner(stationNotice, 3.8);
      this.emitTelemetry();
      return;
    }
    if (
      this.abilityManager.getSelectedId() !== 'telekinesis' &&
      this.tryEnterNearestCar()
    ) {
      return;
    }
    // Fall back to Telekinesis lift (or enter nearby car if no TK target)
    if (this.abilityManager.getSelectedId() !== 'telekinesis') {
      this.abilityManager.selectById('telekinesis', this.abilityContext);
    }
    this.abilityManager.telekinesis.onInteract(this.abilityContext);
    if (!this.abilityManager.telekinesis.hasHeldObject()) {
      this.tryEnterNearestCar();
    }
    this.emitTelemetry();
  }

  public triggerTouchSpecial(): void {
    this.sound.unlock();
    if (this.isMapOpen || this.isCustomizeOpen || this.playerController.isRiding()) {
      return;
    }
    this.triggerHapticFeedback([16, 18, 24]);
    const selected = this.abilityManager.getSelectedId();
    if (selected === 'fire') {
      this.abilityManager.fire.performFlameBurst(this.abilityContext);
    } else if (this.abilityManager.flight.isActive && selected === 'flight') {
      this.abilityManager.flight.performFlashTravel(this.abilityContext);
    } else {
      if (selected !== 'telekinesis') {
        this.abilityManager.selectById('telekinesis', this.abilityContext);
      }
      this.abilityManager.telekinesis.performForcePulse(this.abilityContext);
    }
    this.emitTelemetry();
  }

  public triggerTouchFlashTravel(): void {
    this.sound.unlock();
    if (!this.abilityManager.flight.isActive) return;
    this.triggerHapticFeedback([14, 16, 28]);
    this.abilityManager.flight.performFlashTravel(this.abilityContext);
    this.emitTelemetry();
  }

  public triggerTouchFlightToggle(): void {
    this.sound.unlock();
    this.triggerHapticFeedback(18);
    this.toggleFlight();
  }

  public resetPlayer(): void {
    if (
      this.gameMode === 'mission1_part_a' ||
      this.gameMode === 'mission1_part_b' ||
      this.gameMode === 'mission2_part_a' ||
      this.gameMode === 'mission2_part_b' ||
      this.gameMode === 'mission3_part_a' ||
      this.gameMode === 'mission3_part_b'
    ) {
      this.restartFromLastCheckpoint();
      return;
    }

    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.combat.reset();
    this.emergencySystem.reset();

    const homeSpawn = this.homeSystem.getActiveSpawnPoint();
    if (homeSpawn) {
      this.playerController.setSpawnPoint(
        homeSpawn.x,
        homeSpawn.y,
        homeSpawn.z,
        homeSpawn.yaw,
      );
      this.worldStream.ensureRegionLoaded(
        getRegionAtPosition(homeSpawn.x, homeSpawn.z).id,
      );
      this.worldStream.prewarmAround(homeSpawn.x, homeSpawn.z);
    } else {
      this.playerController.setSpawnPoint(0, 0.35, 14, Math.PI);
      this.worldStream.ensureRegionLoaded('central');
      this.worldStream.prewarmAround(0, 14);
    }

    this.playerController.resetToSpawn();
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );
    this.markShadowsDirty();
    this.emitTelemetry();
  }

  public setActiveHome(houseId: string): boolean {
    const ok = this.homeSystem.setActiveHome(houseId);
    if (ok) {
      this.emitTelemetry();
    }
    return ok;
  }

  public fastTravelToHouse(houseId: string): boolean {
    const target = this.homeSystem.getHouseSpawnTarget(houseId);
    if (!target) return false;

    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.worldStream.ensureRegionLoaded(target.regionId);
    this.worldStream.prewarmAround(target.x, target.z);
    this.playerController.teleportTo(target.x, target.y, target.z, target.yaw);
    this.worldStream.update(
      0.016,
      this.playerController.position,
      this.thirdPersonCam.camera,
    );
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );
    this.interactiveWorld.showBanner(`Returned Home: ${target.name}`, 3.5);
    this.markShadowsDirty();
    this.emitTelemetry();
    return true;
  }

  public fastTravelToLocation(locationId: string): boolean {
    const def = DISCOVERY_LOCATIONS.find((l) => l.id === locationId);
    if (!def || !this.interactiveWorld.isDiscovered(locationId)) {
      return false;
    }

    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.worldStream.ensureRegionLoaded(def.regionId);
    this.worldStream.prewarmAround(def.x, def.z);

    const safeGroundY = this.collisionWorld.findGroundHeight(
      def.x,
      def.z,
      0.35,
      def.y + 42,
      { walkableOnly: true },
    );
    const spawnY = Math.max(safeGroundY, def.y) + 0.3;

    this.playerController.teleportTo(def.x, spawnY, def.z, this.playerController.facingYaw);
    this.worldStream.update(
      0.016,
      this.playerController.position,
      this.thirdPersonCam.camera,
    );
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );
    this.interactiveWorld.showBanner(`Fast Travelled to ${def.name}`, 3.5);
    this.markShadowsDirty();
    this.emitTelemetry();
    return true;
  }

  public advanceTimeOfDay(deltaHours = 3): void {
    this.atmosphere.advanceTimeOfDay(deltaHours);
    this.pausedNeedsRender = true;
    this.markShadowsDirty();
    this.emitTelemetry();
  }

  public setNightModeOverride(mode: NightModeOverride): void {
    this.atmosphere.setNightModeOverride(mode, true);
    const curHours = this.atmosphere.getTimeOfDayHours();
    const isDaytimeHours = curHours > 5.4 && curHours < 19.6;
    if (mode === 'blackout' && isDaytimeHours) {
      this.atmosphere.setTimeOfDay(1.25, true);
    } else if (mode === 'normal' && isDaytimeHours) {
      this.atmosphere.setTimeOfDay(21.5, true);
    }
    this.pausedNeedsRender = true;
    this.markShadowsDirty();
    this.emitTelemetry();
  }

  public setWeatherOverride(mode: WeatherOverride): void {
    this.atmosphere.setWeatherOverride(mode, false);
    this.pausedNeedsRender = true;
    this.emitTelemetry();
  }

  private markShadowsDirty(): void {
    if (this.effectiveShadowsEnabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  private updateShadowMapIfNeeded(dt: number, playerPos: THREE.Vector3): void {
    if (this.isSoftwareGl || !this.renderer.shadowMap.enabled) return;

    const sun = this.city.sunLight;
    const sunMoved =
      Math.abs(sun.position.x - this.lastShadowSunX) > 0.45 ||
      Math.abs(sun.position.y - this.lastShadowSunY) > 0.45 ||
      Math.abs(sun.position.z - this.lastShadowSunZ) > 0.45 ||
      Math.abs(sun.target.position.x - this.lastShadowTargetX) > 0.35 ||
      Math.abs(sun.target.position.z - this.lastShadowTargetZ) > 0.35;

    const playerMoved =
      Math.abs(playerPos.x - this.lastShadowPlayerX) > 0.2 ||
      Math.abs(playerPos.z - this.lastShadowPlayerZ) > 0.2;

    this.shadowRefreshAccum += dt;
    const movingInterval = this.qualityConfig.shadowRefreshMovingSec;
    const idleInterval = this.qualityConfig.shadowRefreshIdleSec;

    if (
      (sunMoved && this.shadowRefreshAccum >= movingInterval) ||
      (playerMoved && this.shadowRefreshAccum >= movingInterval) ||
      this.shadowRefreshAccum >= idleInterval
    ) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowRefreshAccum = 0;
      this.lastShadowSunX = sun.position.x;
      this.lastShadowSunY = sun.position.y;
      this.lastShadowSunZ = sun.position.z;
      this.lastShadowTargetX = sun.target.position.x;
      this.lastShadowTargetZ = sun.target.position.z;
      this.lastShadowPlayerX = playerPos.x;
      this.lastShadowPlayerZ = playerPos.z;
    }
  }

  private refreshMapCaches(): void {
    const discoveryStates = this.interactiveWorld.getDiscoveryStates();
    let discoveredCount = 0;
    for (let i = 0; i < discoveryStates.length; i++) {
      if (discoveryStates[i].discovered) discoveredCount++;
    }
    this.cachedDiscoveryStates = discoveryStates;
    this.cachedDiscoveredCount = discoveredCount;
    this.cachedExploredCells = this.interactiveWorld.getExploredCells();
    this.cachedNodeSummaries = this.interactiveWorld.getNodeSummaries();

    const busMarkers = this.busSystem.getMapMarkers();
    const airportMarkers = this.airportSystem.getMapMarkers();
    const trainMarkers = this.trainSystem.getMapMarkers();
    const railStations = this.railNetwork.getStationMapMarkers();
    this.cachedTransitStops = [
      ...busMarkers.stops,
      ...railStations,
      ...airportMarkers.stops,
    ];
    this.cachedLiveVehicles = [
      ...busMarkers.vehicles,
      ...trainMarkers,
      ...airportMarkers.vehicles,
      ...this.emergencySystem.getMapMarkers(),
    ];
  }

  private emitTelemetry(): void {
    const pos = this.playerController.position;
    const vel = this.playerController.velocity;
    const horizontalSpeed = Math.hypot(vel.x, vel.z);

    const enemies = this.getActiveHostileEnemies();
    let attackerCount = 0;
    let nearbyHostiles = 0;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.isAlive()) continue;
      if (e.isActivelyHostile()) {
        attackerCount++;
      }
      const distSq =
        (e.position.x - pos.x) ** 2 + (e.position.z - pos.z) ** 2;
      if (distSq <= 35 * 35) {
        nearbyHostiles++;
      }
    }

    const isOpenWorld = this.gameMode === 'open_world';
    if (isOpenWorld) {
      const currentRegion = getRegionAtPosition(pos.x, pos.z);
      const currentDistrict = getSubDistrictAtPosition(pos.x, pos.z);
      this.cachedRegionId = currentRegion.id;
      this.cachedRegionName = currentRegion.name;
      this.cachedDistrictName = currentDistrict.name;
    }
    const chunkStats = this.worldStream.getLoadedChunkStats();

    if (this.isMapOpen && isOpenWorld) {
      this.refreshMapCaches();
    }

    const rideProvider = isOpenWorld ? this.playerController.getActiveRide() : null;
    const activeRide = rideProvider ? rideProvider.getRideInfo() : null;
    const boardingPrompt =
      isOpenWorld && !activeRide
        ? (this.busSystem.getBoardingPrompt(pos) ??
            this.trainSystem.getBoardingPrompt(pos) ??
            this.airportSystem.getBoardingPrompt(pos))
        : null;
    const drivingPrompt =
      isOpenWorld && !activeRide
        ? this.playerVehicles.getEntryPrompt(
            pos,
            this.abilityManager.getSelectedId() === 'telekinesis',
          )
        : null;

    if (isOpenWorld || !this.cachedHomesTelemetry) {
      this.cachedHomesTelemetry = this.homeSystem.getTelemetry();
    }
    if (isOpenWorld || !this.cachedShopsTelemetry) {
      this.cachedShopsTelemetry = this.cityShopSystem.getTelemetry(pos);
    }
    if (isOpenWorld || !this.cachedEmergencyTelemetry) {
      this.cachedEmergencyTelemetry = this.emergencySystem.getTelemetry();
    }
    if (isOpenWorld || this.gameMode === 'hales_hideout' || !this.cachedAct2Telemetry) {
      this.cachedAct2Telemetry = this.buildAct2Telemetry(pos);
    }

    const saveCached = loadStorySaveCached();
    if (saveCached !== this.cachedHeroChoicesSaveRef) {
      this.cachedHeroChoicesSaveRef = saveCached;
      this.cachedHeroChoicesSnapshot = { ...(saveCached?.choices.heroes ?? {}) };
      this.cachedSparedAlliesSnapshot = getSparedAllies(saveCached);
    }

    const stationPrompt = isOpenWorld
      ? this.emergencySystem.getStationInteractPrompt(pos)
      : null;
    const worldPrompt =
      this.interactiveWorld.getActivePrompt() ??
      (stationPrompt ? { id: 'mcpd-station-console', label: stationPrompt } : null);

    const perfMem = (
      performance as Performance & {
        memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
      }
    ).memory;
    const heapUsedMb = perfMem ? perfMem.usedJSHeapSize / (1024 * 1024) : undefined;
    const heapLimitMb = perfMem ? perfMem.jsHeapSizeLimit / (1024 * 1024) : undefined;
    const windowPeakMs = this.peakFrameTimeMs;
    this.peakFrameTimeMs = this.avgFrameTimeMs;

    this.callbacks.onTelemetry({
      speed: Math.hypot(horizontalSpeed, vel.y),
      horizontalSpeed,
      altitude: Math.max(0, pos.y),
      stamina: this.playerController.stamina,
      maxStamina: this.playerController.maxStamina,
      energy: this.abilityManager.current,
      maxEnergy: this.abilityManager.max,
      permanentEnergy: this.abilityManager.isPermanentEnergy,
      health: this.playerController.health,
      maxHealth: this.playerController.maxHealth,
      movementState: this.playerController.getMovementState(),
      isGrounded: this.playerController.isGrounded,
      isFlying: this.playerController.isFlying(),
      position: { x: pos.x, y: pos.y, z: pos.z },
      facingYaw: this.playerController.facingYaw,
      pointerLocked: this.pointerLocked,
      cameraDistance: this.thirdPersonCam.getCurrentDistance(),
      selectedAbility: this.abilityManager.getSelectedId(),
      abilities: this.abilityManager.getSlotInfos(),
      telekinesisTarget: this.abilityManager.getTelekinesisTargetInfo(
        this.abilityContext,
      ),
      flightFlash: this.abilityManager.getFlightFlashInfo(this.abilityContext),
      combat: {
        isTargeted: attackerCount > 0,
        attackerCount,
        nearbyHostiles,
        isGuarding: this.combat.isGuarding(),
        meleeCooldownRatio: this.combat.getMeleeCooldownRatio(),
        lastDamageFlash: this.combat.getDamageFlash(),
        activeTarget: this.encounters.getBestHudTarget(
          this.thirdPersonCam.camera,
          pos,
        ),
        defeatedCount: this.encounters.getDefeatedCount(),
        soundMuted: this.sound.isMuted(),
        audioVolumes: this.sound.getVolumes(),
        mouseSensitivity: this.mouseSensitivity,
        invincible: this.isInvincible,
      },
      world: {
        currentRegionId: this.cachedRegionId,
        currentRegionName: this.cachedRegionName,
        currentDistrictName: this.cachedDistrictName,
        loadedRegions: this.worldStream.getLoadedRegions(),
        loadedChunkCount: chunkStats.loadedChunks,
        nearChunkCount: chunkStats.nearChunks,
        timeOfDayHours: this.atmosphere.getTimeOfDayHours(),
        timeOfDayLabel: this.atmosphere.getTimeLabel(),
        nightModeOverride: this.atmosphere.getNightModeOverride(),
        isBlackoutNight: this.atmosphere.getBlackoutFactor() > 0.5,
        discoveredCount: this.cachedDiscoveredCount,
        totalLocations: this.cachedDiscoveryStates.length,
        shardsCollected: this.interactiveWorld.getShardsCollected(),
        totalShards: this.interactiveWorld.getTotalShards(),
        nodes: this.cachedNodeSummaries,
        locations: this.cachedDiscoveryStates,
        exploredCells: this.cachedExploredCells,
        activePrompt: worldPrompt,
        recentBanner: this.interactiveWorld.getRecentBanner(),
      },
      transit: {
        activeRide,
        boardingPrompt,
        drivingPrompt,
        stops: this.cachedTransitStops,
        liveVehicles: this.cachedLiveVehicles,
      },
      homes: this.cachedHomesTelemetry,
      shops: this.cachedShopsTelemetry,
      perf: {
        fps: this.avgFrameTimeMs > 0.1 ? Math.round(1000 / this.avgFrameTimeMs) : 0,
        frameTimeMs: Number(this.avgFrameTimeMs.toFixed(1)),
        peakFrameTimeMs: Number(windowPeakMs.toFixed(1)),
        drawCalls: this.lastDrawCalls,
        triangles: this.renderer.info.render.triangles,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
        heapUsedMb,
        heapLimitMb,
        qualityPreference: this.qualityPreference,
        resolvedQuality: this.qualityConfig.preset,
        characterQuality: this.characterQuality,
        loadedChunkCount: chunkStats.loadedChunks,
        nearChunkCount: chunkStats.nearChunks,
        shadowsEnabled: this.effectiveShadowsEnabled,
        shadowsOverride: this.shadowsOverride,
        renderScale: Number(this.getCurrentAdaptiveScale().toFixed(2)),
        effectivePixelRatio: this.appliedEffectivePixelRatio,
        adaptiveResolutionEnabled: this.adaptiveResolutionEnabled,
        postProcessingEnabled: !this.isSoftwareGl && this.qualityConfig.useComposer,
      },
      mobile: {
        isTouchDevice: this.isTouchDevice,
        isMobileMode: this.isMobileMode,
        settings: this.mobileSettings,
      },
      destruction: {
        activeFires: this.fireSystem.getActiveFireCount(),
        activeExplosions: this.explosionSystem.getActiveExplosionCount(),
        scorchedCount: this.explosionSystem.getScorchedCount(),
        screenFlash: this.explosionSystem.getScreenFlash(),
        rainIntensity: this.atmosphere.getRainIntensity(),
        weatherOverride: this.atmosphere.getWeatherOverride(),
        activeWeather: this.atmosphere.getActiveWeatherKind(),
        fogIntensity: this.atmosphere.getFogWeatherIntensity(),
        hurricaneIntensity: this.atmosphere.getHurricaneIntensity(),
        windSpeedMs: Number(this.atmosphere.getWindSpeedMs().toFixed(1)),
        destructionLevel: this.destructionLevel,
      },
      emergency: this.cachedEmergencyTelemetry,
      playerCustomization: this.playerCustomization,
      mission: this.buildMissionTelemetry(pos),
      act2: this.cachedAct2Telemetry,
      heroPowers: this.heroPowers.getSlotStates(),
      heroChoices: this.cachedHeroChoicesSnapshot,
      sparedAllies: this.cachedSparedAlliesSnapshot,
      cameraComfort: { ...this.cameraComfort },
      cameraDebug: { ...this.thirdPersonCam.getDebugTelemetry() },
    });
  }

  private buildAct2Telemetry(playerPos: THREE.Vector3): Act2Telemetry {
    const save = loadStorySaveCached();
    const hideoutVisited = Boolean(save?.hideoutVisited);
    const completedIds = save?.act2Completed ?? [];
    const collectedIds = save?.collectedKillaFiles ?? [];
    const bestMsMap = save?.flightChallengeBestMs ?? {};

    const nearbyBuildings =
      this.gameMode === 'open_world'
        ? this.collisionWorld.getNearbyBuildingRects(
            playerPos.x,
            playerPos.z,
            220,
            this.nearbyBuildingsScratch,
          )
        : [];

    return {
      embers: save?.embers ?? 0,
      upgrades: save?.upgrades ?? { ...DEFAULT_UPGRADES },
      hideoutVisited,
      act2Missions: this.act2Landmarks.getMissionSummaries(
        hideoutVisited,
        completedIds,
      ),
      killaFiles: this.openWorldActivities.getKillaFileSummaries(collectedIds),
      filesCollectedCount: collectedIds.length,
      totalKillaFiles: KILLA_FILE_DEFS.length,
      filesRevealedOnMap: Boolean(save?.filesRevealedOnMap),
      activeStreetEvent:
        this.gameMode === 'open_world'
          ? this.openWorldActivities.getStreetEventHudState(playerPos)
          : null,
      flightChallenge: this.openWorldActivities.getFlightChallengeHudState(bestMsMap),
      hideoutStationPrompt:
        this.gameMode === 'hales_hideout'
          ? this.halesHideout.getNearestStationPrompt()
          : null,
      nearbyBuildings,
      interludeComingSoon: this.interludeComingSoonTimer > 0,
    };
  }

  private buildMissionTelemetry(playerPos: THREE.Vector3): MissionTelemetry {
    if (this.gameMode === 'mission1_part_a' && this.missionPartA) {
      if (this.lastMissionTickResult) {
        return {
          mode: 'mission1_part_a',
          cutsceneActive:
            this.missionPartA.isInputBlocked() &&
            !this.missionPartA.isComplete(),
          partAComplete: false,
          missionComplete: false,
          hasKeycard: false,
          flightEnabled: false,
          slowMoActive: false,
          timeFrozen: false,
          yellowTintStrength: 0,
          shardDamageFlash: 0,
          rebirthUnlocked: false,
          rebirthUsed: this.missionRebirthUsed,
          rebirthNotice: this.missionPartARebirthNoticeTimer > 0,
          gameOver: this.missionGameOver,
          fadeOutAlpha: 0,
          partLabel: 'Mission 1 · KILLA Labs',
          altitudeMeters: Math.max(0, Math.round(playerPos.y)),
          flightLockedReason: this.missionPartA.isInputBlocked()
            ? null
            : 'Ceilings too tight inside KILLA Labs',
          objective: this.lastMissionTickResult.objective,
          activeDialogue: this.lastMissionTickResult.activeDialogue,
          interactionPrompt: this.lastMissionTickResult.interactionPrompt,
          holdInteractProgress: this.lastMissionTickResult.holdInteractProgress,
          guardsNeutralized: this.lastMissionTickResult.guardsNeutralized,
          totalGuards: this.lastMissionTickResult.totalGuards,
          doorsBreached: this.lastMissionTickResult.doorsBreached,
          elapsedSeconds: Number(
            this.lastMissionTickResult.elapsedSeconds.toFixed(1),
          ),
        };
      }
      return {
        ...this.missionPartA.getTelemetrySummary(playerPos, null, null),
        gameOver: this.missionGameOver,
      };
    }

    if (this.gameMode === 'mission1_part_b' && this.missionPartB) {
      const prompt = this.missionPartB.getInteractionPrompt(playerPos);
      return {
        ...this.missionPartB.getTelemetrySummary(playerPos, prompt),
        gameOver: this.missionGameOver,
      };
    }

    if (this.gameMode === 'mission2_part_a' && this.mission2PartA) {
      return this.mission2PartA.getTelemetrySummary(
        playerPos,
        this.lastMission2TickResult?.interactionPrompt ?? null,
        this.missionGameOver,
      );
    }

    if (this.gameMode === 'mission2_part_b' && this.mission2PartB) {
      return this.mission2PartB.getTelemetrySummary(
        playerPos,
        this.missionGameOver,
      );
    }

    if (this.gameMode === 'mission3_part_a' && this.mission3PartA) {
      return {
        ...this.mission3PartA.getTelemetrySummary(
          playerPos,
          this.missionGameOver,
        ),
        rebirthUsed: this.missionRebirthUsed,
        rebirthNotice: this.missionPartARebirthNoticeTimer > 0,
      };
    }

    if (this.gameMode === 'mission3_part_b' && this.mission3PartB) {
      return {
        ...this.mission3PartB.getTelemetrySummary(
          playerPos,
          this.missionGameOver,
        ),
        rebirthUsed: this.missionRebirthUsed,
        rebirthNotice: this.missionPartARebirthNoticeTimer > 0,
        powerUnlockBanner:
          this.powerUnlockBannerTimer > 0 ? this.powerUnlockBannerText : null,
      };
    }

    if (this.gameMode === 'mission4_part_a' && this.mission4PartA) {
      return {
        ...this.mission4PartA.getTelemetrySummary(
          playerPos,
          this.missionGameOver,
        ),
        rebirthUsed: this.missionRebirthUsed,
        rebirthNotice: this.missionPartARebirthNoticeTimer > 0,
        isDashing: this.playerController.isDashing(),
      };
    }

    if (this.gameMode === 'mission4_part_b' && this.mission4PartB) {
      return {
        ...this.mission4PartB.getTelemetrySummary(
          playerPos,
          this.missionGameOver,
        ),
        rebirthUsed: this.missionRebirthUsed,
        rebirthNotice: this.missionPartARebirthNoticeTimer > 0,
        isDashing: this.playerController.isDashing(),
        powerUnlockBanner:
          this.powerUnlockBannerTimer > 0 ? this.powerUnlockBannerText : null,
      };
    }

    if (this.gameMode === 'mission5_part_a' && this.mission5PartA) {
      return {
        ...this.mission5PartA.getTelemetry(),
        failReasonBanner: this.mission5FailReason,
      };
    }

    if (this.gameMode === 'mission5_part_b' && this.mission5PartB) {
      return {
        ...this.mission5PartB.getTelemetry(),
        powerUnlockBanner:
          this.powerUnlockBannerTimer > 0 ? this.powerUnlockBannerText : null,
      };
    }

    if (this.gameMode === 'hales_hideout') {
      const st = this.halesHideout.getNearestStationPrompt();
      return {
        mode: 'hales_hideout',
        cutsceneActive: this.halesHideout.isInputBlocked(),
        partAComplete: false,
        missionComplete: false,
        hasKeycard: false,
        flightEnabled: false,
        slowMoActive: false,
        timeFrozen: false,
        yellowTintStrength: 0,
        shardDamageFlash: 0,
        rebirthUnlocked: this.isRebirthUnlocked(),
        rebirthUsed: false,
        rebirthNotice: false,
        gameOver: false,
        fadeOutAlpha: 0,
        partLabel: "Hale's Hideout",
        altitudeMeters: 0,
        flightLockedReason: "Underground subway station — flight offline",
        activeCityMarkerLabel: null,
        objective: null,
        activeDialogue: this.halesHideout.getActiveDialogue(),
        interactionPrompt: st?.label ?? null,
        holdInteractProgress: null,
        guardsNeutralized: 0,
        totalGuards: 0,
        doorsBreached: 0,
        elapsedSeconds: 0,
      };
    }

    return {
      mode: this.gameMode,
      cutsceneActive: false,
      partAComplete: false,
      missionComplete: false,
      hasKeycard: false,
      flightEnabled: true,
      slowMoActive: false,
      timeFrozen: false,
      yellowTintStrength: 0,
      shardDamageFlash: 0,
      rebirthUnlocked: this.isRebirthUnlocked(),
      rebirthUsed: false,
      rebirthNotice: false,
      gameOver: this.missionGameOver,
      fadeOutAlpha: 0,
      partLabel: '',
      altitudeMeters: Math.max(0, Math.round(playerPos.y)),
      flightLockedReason: null,
      activeCityMarkerLabel:
        this.gameMode === 'open_world'
          ? (this.activeAct2MarkerLabel ?? this.activeCityMarkerLabel)
          : null,
      objective: null,
      activeDialogue: this.gameMode === 'open_world' ? this.openWorldComms : null,
      interactionPrompt:
        this.gameMode === 'open_world' ? this.nearbyFilePrompt : null,
      holdInteractProgress: null,
      guardsNeutralized: 0,
      totalGuards: 0,
      doorsBreached: 0,
      elapsedSeconds: 0,
      openWorldUnlockBanner: this.openWorldUnlockBannerTimer > 0,
      comingSoonBanner:
        this.interludeComingSoonTimer > 0
          ? 'ACT II MISSION LEADS · COMING SOON'
          : this.comingSoonBannerTimer > 0
            ? "HALE'S HIDEOUT · COMING SOON"
            : null,
      powerUnlockBanner:
        this.powerUnlockBannerTimer > 0 ? this.powerUnlockBannerText : null,
      cityTickerText: (() => {
        if (this.gameMode !== 'open_world') return null;
        const completed = loadStorySaveCached()?.act2Completed;
        if (!completed) return null;
        if (completed.includes('hollow_city')) {
          return 'MARIONETTE DEFEATED. LOWELL DISTRICT RESIDENTS RECOVERING.';
        }
        if (completed.includes('blinkstorm')) {
          return 'BLINK DEFEATED. KILLA VAULT NETWORK SECURE.';
        }
        if (completed.includes('dead_air')) {
          return 'KLAXON DEFEATED AT MERIDIAN ARENA';
        }
        return null;
      })(),
    };
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('pointerup', this.onPointerUp);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('auxclick', this.onAuxClick);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('pointerup', this.onPointerUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('auxclick', this.onAuxClick);
    canvas.removeEventListener('wheel', this.onWheel);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
  }

  private onVisibilityChange = (): void => {
    this.isPageHidden = document.hidden;
    if (!this.isPageHidden) {
      this.timer.reset();
      this.peakFrameTimeMs = this.avgFrameTimeMs;
      this.pausedNeedsRender = true;
    } else {
      this.onBlur();
    }
  };

  private onResize = (): void => {
    this.isTouchDevice = detectTouchDevice();
    this.isMobileMode = resolveMobileControlsActive(
      this.mobileSettings.modePreference,
      this.isTouchDevice,
    );
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const pixelRatio = this.getEffectivePixelRatio();
    this.appliedEffectivePixelRatio = pixelRatio;
    this.thirdPersonCam.setAspect(width / height);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
      this.composer.setPixelRatio(pixelRatio);
      this.composer.setSize(width, height);
      if (this.fxaaPass) {
        this.fxaaPass.material.uniforms['resolution'].value.set(
          1 / Math.max(1, width * pixelRatio),
          1 / Math.max(1, height * pixelRatio),
        );
      }
    }
    this.pausedNeedsRender = true;
  };

  private tryEnterNearestCar(): boolean {
    const pPos = this.playerController.position;
    const ride = this.playerVehicles.tryEnterNearestVehicle(pPos);
    if (!ride) return false;

    if (this.playerController.isFlying()) {
      this.abilityManager.flight.deactivate(this.abilityContext);
    }
    this.playerController.startRide(ride);
    this.emitTelemetry();
    return true;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.sound.unlock();
    if (
      this.gameMode === 'title' ||
      this.gameMode === 'story_transition' ||
      this.isPaused ||
      this.missionGameOver
    ) {
      return;
    }
    if (
      this.isMapOpen ||
      this.isCustomizeOpen ||
      this.isHideoutOverlayOpen ||
      this.cityShopSystem.getActiveShopModalId() !== null
    ) {
      return;
    }
    if (this.gameMode === 'hales_hideout') {
      if (e.code === 'Enter' && !e.repeat) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.halesHideout.isInputBlocked()) {
        return;
      }
      if (e.code === 'KeyE' && !e.repeat) {
        const st = this.halesHideout.getNearestStationPrompt();
        if (st) {
          this.handleHideoutStationAction(st.station);
          return;
        }
      }
    }
    if (this.gameMode === 'mission1_part_a' && this.missionPartA) {
      if (e.code === 'Enter' && !e.repeat) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.missionPartA.isInputBlocked()) {
        return;
      }
      if (e.code === 'KeyE') {
        this.keyEHeld = true;
        if (!e.repeat && this.missionPartA.tryTearOpenDoor(this.playerController)) {
          this.emitTelemetry();
          return;
        }
      }
    } else if (this.gameMode === 'mission1_part_b' && this.missionPartB) {
      if (e.code === 'Enter' && !e.repeat) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.missionPartB.isCutsceneLocked()) {
        return;
      }
      if (
        e.code === 'KeyE' &&
        !e.repeat &&
        this.missionPartB.handleInteractPress(this.playerController.position)
      ) {
        this.emitTelemetry();
        return;
      }
    } else if (this.gameMode === 'mission2_part_a' && this.mission2PartA) {
      if (e.code === 'Enter' && !e.repeat) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.mission2PartA.isInputBlocked()) {
        return;
      }
      if (
        e.code === 'KeyE' &&
        !e.repeat &&
        this.mission2PartA.handleInteractPress(this.playerController.position)
      ) {
        this.emitTelemetry();
        return;
      }
    } else if (this.gameMode === 'mission2_part_b' && this.mission2PartB) {
      if (e.code === 'Enter' && !e.repeat) {
        this.advanceMissionDialogue();
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        if (this.mission2PartB.requestPullUp(this.playerController, this.playerCharacter)) {
          e.preventDefault();
          this.abilityManager.unlockPower('flight');
          this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
          this.abilityManager.flight.activate(this.abilityContext);
          this.emitTelemetry();
          return;
        }
      }
      if (this.mission2PartB.isInputBlocked()) {
        return;
      }
    } else if (this.gameMode === 'mission3_part_a' && this.mission3PartA) {
      if (e.code === 'Enter' && !e.repeat) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.mission3PartA.isInputBlocked()) {
        return;
      }
      if (e.code === 'KeyE') {
        this.keyEHeld = true;
      }
    } else if (this.gameMode === 'mission3_part_b' && this.mission3PartB) {
      if (e.code === 'Enter' && !e.repeat) {
        this.advanceMissionDialogue();
        return;
      }
      if (e.code === 'KeyE') {
        this.keyEHeld = true;
      }
      if (e.code === 'KeyQ') {
        this.keyQHeld = true;
      }
      if (this.mission3PartB.isInputBlocked()) {
        return;
      }
    } else if (this.gameMode === 'mission4_part_a' && this.mission4PartA) {
      if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && this.mission4PartA.isInputBlocked()) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.mission4PartA.isInputBlocked()) {
        return;
      }
    } else if (this.gameMode === 'mission4_part_b' && this.mission4PartB) {
      if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && this.mission4PartB.isInputBlocked()) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.mission4PartB.isInputBlocked()) {
        return;
      }
    } else if (this.gameMode === 'mission5_part_a' && this.mission5PartA) {
      if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && this.mission5PartA.isInputBlocked()) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.mission5PartA.isInputBlocked()) {
        return;
      }
      if (e.code === 'KeyE' && !e.repeat) {
        const aim = new THREE.Vector3();
        this.thirdPersonCam.camera.getWorldDirection(aim).normalize();
        const act = this.mission5PartA.stealth.tryInteractOrBreakFree(
          this.playerController.position,
          aim,
        );
        if (act !== 'none') {
          this.emitTelemetry();
          return;
        }
      }
    } else if (this.gameMode === 'mission5_part_b' && this.mission5PartB) {
      if (e.code === 'KeyE') this.keyEHeld = true;
      if (e.code === 'KeyQ') this.keyQHeld = true;
      if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && this.mission5PartB.isInputBlocked()) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.mission5PartB.isInputBlocked()) {
        return;
      }
    }
    if (
      e.code === 'Space' ||
      e.code === 'Tab' ||
      e.code.startsWith('Arrow') ||
      ((e.code === 'ControlLeft' || e.code === 'ControlRight') &&
        this.playerController.isFlying())
    ) {
      e.preventDefault();
    }
    if (e.code === 'KeyR') {
      this.resetPlayer();
      return;
    }

    if (this.playerController.isRiding()) {
      if (this.playerVehicles.isDriving()) {
        this.playerVehicles.handleKeyDown(e.code);
      }
      if (!e.repeat) {
        if (e.code === 'KeyC' || e.code === 'Tab') {
          this.toggleRideCamera();
        } else if (e.code === 'KeyF' && this.playerVehicles.isDriving()) {
          this.playerVehicles.honkHorn();
        } else if (e.code === 'KeyE') {
          const exitRes = this.playerController.disembarkRide();
          if (exitRes.inAir) {
            this.abilityManager.flight.activate(this.abilityContext);
          }
          this.emitTelemetry();
        }
      }
      return;
    }

    this.playerController.handleKeyDown(e.code);
    if (!e.repeat) {
      if (
        e.code === 'Space' &&
        (this.gameMode === 'open_world' ||
          this.gameMode === 'mission2_part_b' ||
          this.gameMode === 'mission3_part_a' ||
          this.gameMode === 'mission3_part_b' ||
          this.gameMode === 'mission4_part_a' ||
          this.gameMode === 'mission5_part_a' ||
          this.gameMode === 'mission5_part_b' ||
          (this.gameMode === 'mission4_part_b' && (this.mission4PartB?.isFlightAllowed() ?? false))) &&
        !(this.gameMode === 'open_world' && this.stormDrains.isInsideTunnel(this.playerController.position)) &&
        this.abilityManager.isPowerUnlocked('flight')
      ) {
        const now = performance.now();
        if (now - this.lastSpaceTapMs <= 290) {
          this.lastSpaceTapMs = 0;
          this.toggleFlight();
        } else {
          this.lastSpaceTapMs = now;
        }
      }
      if (e.code === 'KeyQ' || e.code === 'KeyV') {
        this.triggerMelee();
        return;
      }
      if (e.code === 'KeyG') {
        this.triggerGuard();
        return;
      }
      if (e.code === 'KeyB') {
        this.cycleEmote();
        return;
      }
      if (e.code === 'Digit5') {
        this.playEmote('wave');
        return;
      }
      if (e.code === 'Digit6') {
        this.playEmote('dance');
        return;
      }
      if (e.code === 'Digit7') {
        this.playEmote('victory');
        return;
      }
      if (e.code === 'Digit8') {
        this.playEmote('taunt');
        return;
      }
      if (this.gameMode === 'open_world') {
        if (e.code === 'Enter') {
          if (this.tryEnterNearestCar()) {
            return;
          }
        }
        if (e.code === 'KeyE') {
          this.keyEHeld = true;
        }
        if (
          e.code === 'KeyE' &&
          !this.abilityManager.telekinesis.hasHeldObject()
        ) {
          const pPos = this.playerController.position;
          const actRes = this.openWorldActivities.tryInteractWithActivities(
            pPos,
            true,
            0.016,
          );
          if (actRes.collectedFileTitle) {
            this.interactiveWorld.showBanner(
              `Recovered File · ${actRes.collectedFileTitle} (+40 Embers)`,
              4.2,
            );
            this.emitTelemetry();
            return;
          }
          const ride =
            this.busSystem.tryBoardNearest(pPos) ??
            this.trainSystem.tryBoardNearest(pPos) ??
            this.airportSystem.tryBoardNearest(pPos);
          if (ride) {
            if (this.playerController.isFlying()) {
              this.abilityManager.flight.deactivate(this.abilityContext);
            }
            this.playerController.startRide(ride);
            this.emitTelemetry();
            return;
          }
          if (this.cityShopSystem.tryInteract(pPos)) {
            if (this.cityShopSystem.getActiveShopModalId() !== null) {
              this.playerController.clearInputs();
              document.exitPointerLock?.();
            }
            this.emitTelemetry();
            return;
          }
          if (this.homeSystem.tryInteract(pPos)) {
            this.emitTelemetry();
            return;
          }
          if (this.interactiveWorld.tryInteract(pPos)) {
            this.emitTelemetry();
            return;
          }
          const stationNotice = this.emergencySystem.tryStationInteract(
            pPos,
            (tx, ty, tz) => {
              this.playerController.teleportTo(tx, ty, tz);
            },
          );
          if (stationNotice) {
            this.interactiveWorld.showBanner(stationNotice, 3.8);
            this.emitTelemetry();
            return;
          }
          if (
            this.abilityManager.getSelectedId() !== 'telekinesis' &&
            this.tryEnterNearestCar()
          ) {
            return;
          }
        }
        if (e.code === 'KeyZ' && !e.repeat) {
          this.useMedkit();
          return;
        }
      } else if (e.code === 'KeyE') {
        // Inside missions/hideout, don't hijack E for TK lift unless explicitly triggered
        return;
      }
      if (
        e.code === 'Digit1' &&
        (this.gameMode === 'open_world' ||
          this.gameMode === 'mission3_part_b' ||
          this.gameMode === 'mission4_part_a' ||
          this.gameMode === 'mission4_part_b' ||
          this.gameMode === 'mission5_part_a') &&
        this.heroPowers.isSlotUnlocked(1)
      ) {
        this.triggerHeroPowerSlot(1);
        return;
      }
      if (
        e.code === 'Digit2' &&
        (this.gameMode === 'open_world' ||
          this.gameMode === 'mission3_part_b' ||
          this.gameMode === 'mission4_part_a' ||
          this.gameMode === 'mission4_part_b' ||
          this.gameMode === 'mission5_part_a' ||
          this.gameMode === 'mission5_part_b') &&
        this.heroPowers.isSlotUnlocked(2)
      ) {
        this.triggerHeroPowerSlot(2);
        return;
      }
      if (
        e.code === 'Digit3' &&
        (this.gameMode === 'open_world' ||
          this.gameMode === 'mission3_part_b' ||
          this.gameMode === 'mission4_part_a' ||
          this.gameMode === 'mission4_part_b' ||
          this.gameMode === 'mission5_part_a' ||
          this.gameMode === 'mission5_part_b') &&
        this.heroPowers.isSlotUnlocked(3)
      ) {
        this.triggerHeroPowerSlot(3);
        return;
      }
      this.abilityManager.handleKeyDown(e.code, this.abilityContext);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'KeyE') {
      this.keyEHeld = false;
    }
    if (e.code === 'KeyQ') {
      this.keyQHeld = false;
    }
    this.playerVehicles.handleKeyUp(e.code);
    this.playerController.handleKeyUp(e.code);
  };

  private onBlur = (): void => {
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;
    this.abilityManager.lightning.setStreamHeld(false);
    this.abilityManager.fire.setStreamHeld(false);
    this.playerVehicles.clearInputs();
    this.playerController.clearInputs();
    this.thirdPersonCam.clearInputs();
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked =
      document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) {
      this.abilityManager.lightning.setStreamHeld(false);
      this.abilityManager.fire.setStreamHeld(false);
    }
    this.emitTelemetry();
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    if (
      this.gameMode === 'title' ||
      this.gameMode === 'story_transition' ||
      this.isPaused ||
      this.missionGameOver
    ) {
      return;
    }
    if (this.gameMode === 'mission1_part_a' && this.missionPartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission1_part_b' && this.missionPartB?.isCutsceneLocked()) {
      return;
    }
    if (this.gameMode === 'mission2_part_a' && this.mission2PartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission2_part_b' && this.mission2PartB?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission3_part_a' && this.mission3PartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission3_part_b' && this.mission3PartB?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission4_part_a' && this.mission4PartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission4_part_b' && this.mission4PartB?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission5_part_a' && this.mission5PartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission5_part_b' && this.mission5PartB?.isInputBlocked()) {
      return;
    }
    if (e.pointerType === 'touch') {
      if (this.isMobileMode && this.mobileSettings.touchControlsVisible) {
        return;
      }
      this.thirdPersonCam.onPointerDown(e);
      return;
    }
    if (e.button === 1) {
      e.preventDefault();
      this.thirdPersonCam.triggerRecentre();
      return;
    }
    if (this.pointerLocked) {
      if (e.button === 0) {
        if (this.gameMode === 'mission2_part_b' && this.mission2PartB) {
          if (this.mission2PartB.onPlayerAttackTriggered(this.playerController)) {
            this.emitTelemetry();
            return;
          }
        }
        if (!this.abilityManager.telekinesis.hasHeldObject()) {
          if (this.abilityManager.getSelectedId() === 'lightning') {
            this.abilityManager.lightning.setStreamHeld(true);
          } else if (this.abilityManager.getSelectedId() === 'fire') {
            this.abilityManager.fire.setStreamHeld(true);
          }
        }
        const usedAbility = this.abilityManager.handlePrimaryClick(
          this.abilityContext,
        );
        if (!usedAbility) {
          this.triggerMelee();
        }
        return;
      }
      if (e.button === 2) {
        // Right click picks up / drops crates, desks, and chairs in Mission 1 (and anywhere TK is active)
        if (
          this.abilityManager.telekinesis.tryLiftPropWithRightClick(
            this.abilityContext,
          )
        ) {
          return;
        }
        this.triggerMelee();
        return;
      }
    }
    this.thirdPersonCam.onPointerDown(e);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.thirdPersonCam.clearInputs();
      return;
    }
    if (e.button === 0) {
      this.abilityManager.lightning.setStreamHeld(false);
      this.abilityManager.fire.setStreamHeld(false);
    }
    const clickInfo = this.thirdPersonCam.onPointerUp(e);
    if (
      this.gameMode === 'title' ||
      this.missionGameOver ||
      this.isCustomizeOpen ||
      this.isMapOpen
    ) {
      return;
    }
    if (this.gameMode === 'mission1_part_a' && this.missionPartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission1_part_b' && this.missionPartB?.isCutsceneLocked()) {
      return;
    }
    if (this.gameMode === 'mission2_part_a' && this.mission2PartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission2_part_b' && this.mission2PartB?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission3_part_a' && this.mission3PartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission3_part_b' && this.mission3PartB?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission4_part_a' && this.mission4PartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission4_part_b' && this.mission4PartB?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission5_part_a' && this.mission5PartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission5_part_b' && this.mission5PartB?.isInputBlocked()) {
      return;
    }
    if (
      this.gameMode === 'mission5_part_a' &&
      this.mission5PartA?.stealth.holdingProp &&
      clickInfo.leftClick
    ) {
      const aim = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(aim).normalize();
      this.mission5PartA.stealth.throwHeldProp(this.playerController.position, aim);
      this.emitTelemetry();
      return;
    }
    if (!this.pointerLocked) {
      if (clickInfo.leftClick) {
        if (this.gameMode === 'mission2_part_b' && this.mission2PartB) {
          if (this.mission2PartB.onPlayerAttackTriggered(this.playerController)) {
            this.emitTelemetry();
            return;
          }
        }
        const usedAbility = this.abilityManager.handlePrimaryClick(
          this.abilityContext,
        );
        if (!usedAbility) {
          this.requestPointerLock();
        }
      } else if (clickInfo.rightClick) {
        if (
          this.abilityManager.telekinesis.tryLiftPropWithRightClick(
            this.abilityContext,
          )
        ) {
          return;
        }
        this.triggerMelee();
      }
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    this.thirdPersonCam.onMouseMove(e, this.pointerLocked);
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    if (this.isCustomizeOpen) {
      this.setCustomizeZoom(this.customizeZoomDistance + e.deltaY * 0.0022);
      return;
    }
    this.thirdPersonCam.onWheel(e.deltaY);
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onAuxClick = (e: MouseEvent): void => {
    if (e.button === 1) {
      e.preventDefault();
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onWebGLContextLost?.(true);
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.callbacks.onWebGLContextLost?.(false);
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync
        ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
        : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    this.timer.connect(document);
    this.timer.reset();
    const tick = () => {
      if (this.disposed) return;

      this.timer.update();
      const delta = this.timer.getDelta();
      if (!this.contextLost && !this.isPageHidden) {
        const dt = Math.min(delta, 0.05);
        const rawFrameMs = Math.min(delta * 1000, 250);
        if (
          rawFrameMs > 0.5 &&
          !this.isPaused &&
          !this.missionGameOver &&
          this.gameMode !== 'title' &&
          this.gameMode !== 'story_transition'
        ) {
          this.avgFrameTimeMs = THREE.MathUtils.lerp(this.avgFrameTimeMs, rawFrameMs, 0.14);
          if (rawFrameMs > this.peakFrameTimeMs) {
            this.peakFrameTimeMs = rawFrameMs;
          }
        }

        if (this.gameMode === 'title' || this.gameMode === 'story_transition') {
          // Minimal nocturnal skyline idle behind TitleScreen / Story Transition cards
          this.thirdPersonCam.yaw += dt * 0.055;
          this.atmosphere.update(dt, this.titleIdleTarget);
          this.heroPromoBillboards.update(
            dt,
            0.28,
            this.atmosphere.getElapsedTime(),
            true,
          );
          this.thirdPersonCam.camera.position.set(
            Math.sin(this.thirdPersonCam.yaw) * 230,
            98,
            Math.cos(this.thirdPersonCam.yaw) * 230,
          );
          this.thirdPersonCam.camera.lookAt(0, 56, -40);
          this.renderer.info.reset();
          this.renderer.render(this.scene, this.thirdPersonCam.camera);
          this.lastDrawCalls = this.renderer.info.render.calls;
        } else if (this.isPaused || this.missionGameOver) {
          // Skip redundant 60fps full-scene redraws while completely paused unless settings/resize dirtied the frame
          if (this.pausedNeedsRender) {
            this.pausedNeedsRender = false;
            this.renderer.info.reset();
            if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
              this.composer.render();
            } else {
              this.renderer.render(this.scene, this.thirdPersonCam.camera);
            }
            this.lastDrawCalls = this.renderer.info.render.calls;
          }
        } else if (this.gameMode === 'mission1_part_a' && this.missionPartA) {
          this.disturbances.update(dt);
          if (!this.missionPartA.isInputBlocked()) {
            this.abilityManager.update(dt, this.abilityContext);
          }

          const animState = {
            ...this.abilityManager.getAnimationState(),
            meleeAnimTimer: this.combat.getMeleeAnimTimer(),
            meleeCombo: this.combat.getMeleeCombo(),
            isGuarding: this.combat.isGuarding(),
            damageFlash: this.combat.getDamageFlash(),
            lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
            lookYawOffset: undefined,
            forcedExpression: null,
          };

          this.playerController.update(dt, this.thirdPersonCam.yaw, animState);
          const guards = this.missionPartA.getGuards();
          this.dynamicObjects.update(dt, guards);

          this.missionRebirthInvulnTimer = Math.max(
            0,
            this.missionRebirthInvulnTimer - dt,
          );
          this.missionPartARebirthNoticeTimer = Math.max(
            0,
            this.missionPartARebirthNoticeTimer - dt,
          );

          const missionRes = this.missionPartA.update(
            dt,
            this.playerController,
            this.keyEHeld || this.touchHoldInteract,
          );
          this.lastMissionTickResult = missionRes;
          if (this.missionPartA.isComplete()) {
            // Seamlessly open ATRIUM doors and transition straight into Part B!
            this.transitionToPartB();
          } else {
            const pPos = this.playerController.position;
            this.atmosphere.setIndoorMissionOverride(
              true,
              this.missionPartA.getAlarmIntensity(),
            );
            this.atmosphere.update(dt, pPos);

            if (this.playerController.health <= 0) {
              this.handleMissionHealthDepleted();
            }
            this.combat.update(dt, this.playerController, () =>
              this.handleMissionHealthDepleted(),
            );
            this.explosionSystem.update(dt);
            this.particles.update(dt);

            const shake = this.combat.consumeCameraShake();
            if (shake > 0) {
              this.thirdPersonCam.addShake(shake);
            }

            const cam = this.thirdPersonCam.camera;
            cam.getWorldDirection(this.audioCamDirScratch);
            this.sound.updateListener(
              cam.position,
              this.audioCamDirScratch.x,
              this.audioCamDirScratch.y,
              this.audioCamDirScratch.z,
              cam.up.x,
              cam.up.y,
              cam.up.z,
            );

            let inCombatNow = false;
            for (let i = 0; i < guards.length; i++) {
              if (guards[i].isAlive() && guards[i].isActivelyHostile()) {
                inCombatNow = true;
                break;
              }
            }
            this.audioVehiclesActiveScratch.length = 0;
            this.sound.updateWorldAudio({
              dt,
              regionId: 'central',
              districtId: 'killa_tower_complex',
              isIndoors: true,
              rainIntensity: 0,
              nightFactor: 0.9,
              playerSpeedMs: this.playerController.velocity.length(),
              isPlayerFlying: false,
              isPlayerDriving: false,
              inCombat: inCombatNow,
              nearbyNpcCount: 0,
              vehicles: this.audioVehiclesActiveScratch,
              nearestFire: null,
            });

            const state = this.playerController.getMovementState();
            const cutsceneCam: CutsceneCameraOverride | undefined =
              missionRes.cutsceneCamera;
            this.thirdPersonCam.update(
              dt,
              this.playerController.position,
              state === 'Sprinting',
              false,
              undefined,
              true,
              undefined,
              cutsceneCam,
              this.fillCameraContext(true),
            );

            this.nightGlowPool.beginFrame(
              1.0,
              this.thirdPersonCam.camera,
              pPos,
              0,
              true,
              0,
              0x38bdf8,
            );
            this.missionPartA.submitNightGlowAnchors(this.nightGlowPool);
            this.nightGlowPool.flush();

            this.dynamicObjects.updateVisibilityAndShadows(
              this.thirdPersonCam.camera,
              pPos,
              this.qualityConfig.propCullDistance,
              0,
            );

            this.renderer.info.reset();
            if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
              this.composer.render();
            } else {
              this.renderer.render(this.scene, this.thirdPersonCam.camera);
            }
            this.lastDrawCalls = this.renderer.info.render.calls;

            this.telemetryElapsed += delta;
            if (this.telemetryElapsed >= 0.1) {
              this.telemetryElapsed = 0;
              this.emitTelemetry();
            }
          }
        } else if (this.gameMode === 'mission1_part_b' && this.missionPartB) {
          this.missionRebirthInvulnTimer = Math.max(
            0,
            this.missionRebirthInvulnTimer - dt,
          );
          this.missionPartA?.updateBackgroundVisuals(dt);

          const partBRes = this.missionPartB.update(dt, this.playerController);
          this.lastPartBTickResult = partBRes;

          const playerDt = dt * partBRes.playerTimeScale;
          const worldDt = dt * partBRes.worldTimeScale;

          this.disturbances.update(worldDt);
          if (!this.missionPartB.isCutsceneLocked() && playerDt > 0) {
            // Thermal updraft sustain while flying upward in the Atrium
            if (this.playerController.isFlying()) {
              this.abilityManager.restoreEnergy(7.5 * playerDt);
            }
            this.abilityManager.update(playerDt, this.abilityContext);
          }

          const animState = {
            ...this.abilityManager.getAnimationState(),
            meleeAnimTimer: this.combat.getMeleeAnimTimer(),
            meleeCombo: this.combat.getMeleeCombo(),
            isGuarding: this.combat.isGuarding(),
            damageFlash: this.combat.getDamageFlash(),
            lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
            lookYawOffset: undefined,
            forcedExpression: null,
          };

          if (!this.missionPartB.isCutsceneLocked()) {
            this.playerController.update(
              playerDt,
              this.thirdPersonCam.yaw,
              animState,
              this.thirdPersonCam.pitch,
            );
          } else {
            this.playerController.update(0, this.thirdPersonCam.yaw, animState);
          }
          this.dynamicObjects.update(worldDt, []);

          if (this.playerController.health <= 0) {
            this.handleMissionHealthDepleted();
          }
          this.combat.update(playerDt, this.playerController, () =>
            this.handleMissionHealthDepleted(),
          );
          this.explosionSystem.update(worldDt);
          this.particles.update(worldDt);

          const pPos = this.playerController.position;
          this.atmosphere.setIndoorMissionOverride(
            true,
            this.missionPartB.getAlarmIntensity(),
          );
          this.atmosphere.update(worldDt, pPos);

          if (
            this.missionPartB.getTelemetrySummary(pPos, null).missionComplete &&
            document.pointerLockElement === this.renderer.domElement
          ) {
            document.exitPointerLock?.();
          }

          const cam = this.thirdPersonCam.camera;
          cam.getWorldDirection(this.audioCamDirScratch);
          this.sound.updateListener(
            cam.position,
            this.audioCamDirScratch.x,
            this.audioCamDirScratch.y,
            this.audioCamDirScratch.z,
            cam.up.x,
            cam.up.y,
            cam.up.z,
          );

          this.audioVehiclesActiveScratch.length = 0;
          this.sound.updateWorldAudio({
            dt,
            regionId: 'central',
            districtId: 'killa_tower_complex',
            isIndoors: true,
            rainIntensity: 0,
            nightFactor: 1.0,
            playerSpeedMs: this.playerController.velocity.length(),
            isPlayerFlying: this.playerController.isFlying(),
            isPlayerDriving: false,
            inCombat: this.missionPartB.isSlowMotion(),
            nearbyNpcCount: 0,
            vehicles: this.audioVehiclesActiveScratch,
            nearestFire: null,
          });

          const state = this.playerController.getMovementState();
          const cutsceneCam: CutsceneCameraOverride | undefined =
            partBRes.cutsceneCamera ?? undefined;
          this.thirdPersonCam.update(
            dt,
            this.playerController.position,
            state === 'Sprinting',
            state === 'Fast Flight',
            undefined,
            true,
            undefined,
            cutsceneCam,
            this.fillCameraContext(true),
          );

          this.nightGlowPool.beginFrame(
            1.0,
            this.thirdPersonCam.camera,
            pPos,
            0,
            true,
            0,
            0xef4444,
          );
          this.missionPartB.submitNightGlowAnchors(this.nightGlowPool);
          this.nightGlowPool.flush();

          this.interiorLightPool.beginFrame(pPos);
          this.homeSystem.submitInteriorLights(this.interiorLightPool);
          this.cityShopSystem.submitInteriorLights(this.interiorLightPool);
          this.emergencySystem.submitInteriorLights(this.interiorLightPool, 0.85);
          this.interiorLightPool.submit(-152, -1.2, 52, 0xe0f2fe, 2.6, 36, 1.5);
          this.interiorLightPool.submit(99.5, -1.6, -67, 0xbae6fd, 3.2, 36, 1.3);
          this.interiorLightPool.flush();

          this.dynamicObjects.updateVisibilityAndShadows(
            this.thirdPersonCam.camera,
            pPos,
            this.qualityConfig.propCullDistance,
            0,
          );

          this.renderer.info.reset();
          if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.thirdPersonCam.camera);
          }
          this.lastDrawCalls = this.renderer.info.render.calls;

          this.telemetryElapsed += delta;
          if (this.telemetryElapsed >= 0.1) {
            this.telemetryElapsed = 0;
            this.emitTelemetry();
          }
        } else if (this.gameMode === 'mission2_part_a' && this.mission2PartA) {
          if (this.hitPauseTimer > 0) {
            this.hitPauseTimer = Math.max(0, this.hitPauseTimer - dt);
            this.thirdPersonCam.update(
              0,
              this.playerController.position,
              false,
              false,
              undefined,
              true,
              undefined,
              this.lastMission2TickResult?.cutsceneCamera,
            );
            this.renderer.info.reset();
            if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
              this.composer.render();
            } else {
              this.renderer.render(this.scene, this.thirdPersonCam.camera);
            }
            this.lastDrawCalls = this.renderer.info.render.calls;
          } else {
            this.disturbances.update(dt);
            const activeDists = this.disturbances.getActive();
            for (let i = 0; i < activeDists.length; i++) {
              const d = activeDists[i];
              if (
                d.source === 'player' &&
                d.age <= dt + 0.025 &&
                (d.severity === 'explosion' || d.severity === 'supernatural')
              ) {
                this.impactPosScratch.set(d.x, d.y, d.z);
                this.impactDirScratch.copy(this.impactPosScratch).sub(this.playerController.position);
                if (this.impactDirScratch.lengthSq() < 0.01) this.impactDirScratch.set(0, 0, -1);
                this.mission2PartA.handlePlayerImpact(
                  this.impactPosScratch,
                  this.impactDirScratch,
                  4.4,
                  110,
                );
              }
            }

            if (!this.mission2PartA.isInputBlocked()) {
              if (this.playerController.isFlying()) {
                this.abilityManager.restoreEnergy(6.5 * dt);
              }
              this.abilityManager.update(dt, this.abilityContext);
            }

            const animState = {
              ...this.abilityManager.getAnimationState(),
              meleeAnimTimer: this.combat.getMeleeAnimTimer(),
              meleeCombo: this.combat.getMeleeCombo(),
              isGuarding: this.combat.isGuarding(),
              damageFlash: this.combat.getDamageFlash(),
              lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
              lookYawOffset: undefined,
              forcedExpression: null,
            };

            this.playerController.setWorldBounds(this.mission2PartA.getWorldBounds());
            if (!this.mission2PartA.isInputBlocked()) {
              this.playerController.update(dt, this.thirdPersonCam.yaw, animState);
            } else {
              this.playerController.update(0, this.thirdPersonCam.yaw, animState);
            }

            const bossEnemies = this.mission2PartA.getBossEnemies();
            this.dynamicObjects.update(dt, bossEnemies);

            const m2Res = this.mission2PartA.update(
              dt,
              this.playerController,
              this.playerController.health,
              this.playerController.maxHealth,
            );
            this.lastMission2TickResult = m2Res;

            if (this.playerController.health <= 0) {
              this.handleMissionHealthDepleted();
            }
            this.combat.update(dt, this.playerController, () =>
              this.handleMissionHealthDepleted(),
            );
            this.explosionSystem.update(dt);
            this.particles.update(dt);

            const shake = this.combat.consumeCameraShake();
            if (shake > 0) {
              this.thirdPersonCam.addShake(shake);
            }

            const pPos = this.playerController.position;
            this.atmosphere.setIndoorMissionOverride(
              true,
              this.mission2PartA.getAlarmIntensity(),
            );
            this.atmosphere.update(dt, pPos);

            const m2Summary = this.mission2PartA.getTelemetrySummary(
              pPos,
              m2Res.interactionPrompt,
              this.missionGameOver,
            );
            if (this.mission2PartA.isPartAComplete()) {
              this.startMission2PartB('mission2_part_b_freefall');
              if (this.isSoftwareGl) {
                this.afterDraw(tick);
              } else {
                this.frameId = requestAnimationFrame(tick);
              }
              return;
            }
            if (
              m2Summary.toBeContinued &&
              document.pointerLockElement === this.renderer.domElement
            ) {
              document.exitPointerLock?.();
            }

            const cam = this.thirdPersonCam.camera;
            cam.getWorldDirection(this.audioCamDirScratch);
            this.sound.updateListener(
              cam.position,
              this.audioCamDirScratch.x,
              this.audioCamDirScratch.y,
              this.audioCamDirScratch.z,
              cam.up.x,
              cam.up.y,
              cam.up.z,
            );

            this.audioVehiclesActiveScratch.length = 0;
            this.sound.updateWorldAudio({
              dt,
              regionId: 'central',
              districtId: 'killa_tower_complex',
              isIndoors: true,
              rainIntensity: 0,
              nightFactor: 1.0,
              playerSpeedMs: this.playerController.velocity.length(),
              isPlayerFlying: this.playerController.isFlying(),
              isPlayerDriving: false,
              inCombat: bossEnemies.length > 0,
              nearbyNpcCount: 0,
              vehicles: this.audioVehiclesActiveScratch,
              nearestFire: null,
            });

            const state = this.playerController.getMovementState();
            const cutsceneCam: CutsceneCameraOverride | undefined =
              m2Res.cutsceneCamera;
            this.thirdPersonCam.update(
              dt,
              this.playerController.position,
              state === 'Sprinting',
              state === 'Fast Flight',
              undefined,
              true,
              undefined,
              cutsceneCam,
              this.fillCameraContext(true),
            );

            this.nightGlowPool.beginFrame(
              1.0,
              this.thirdPersonCam.camera,
              pPos,
              0,
              true,
              0,
              0x38bdf8,
            );
            this.mission2PartA.submitNightGlowAnchors(this.nightGlowPool);
            this.nightGlowPool.flush();

            this.dynamicObjects.updateVisibilityAndShadows(
              this.thirdPersonCam.camera,
              pPos,
              this.qualityConfig.propCullDistance,
              0,
            );

            this.renderer.info.reset();
            if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
              this.composer.render();
            } else {
              this.renderer.render(this.scene, this.thirdPersonCam.camera);
            }
            this.lastDrawCalls = this.renderer.info.render.calls;

            this.telemetryElapsed += delta;
            if (this.telemetryElapsed >= 0.1) {
              this.telemetryElapsed = 0;
              this.emitTelemetry();
            }
          }
        } else if (this.gameMode === 'mission2_part_b' && this.mission2PartB) {
          if (this.hitPauseTimer > 0) {
            this.hitPauseTimer = Math.max(0, this.hitPauseTimer - dt);
            this.thirdPersonCam.update(
              0,
              this.playerController.position,
              false,
              false,
              undefined,
              false,
              undefined,
              this.lastMission2BTickResult ?? undefined,
            );
            this.renderer.info.reset();
            if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
              this.composer.render();
            } else {
              this.renderer.render(this.scene, this.thirdPersonCam.camera);
            }
            this.lastDrawCalls = this.renderer.info.render.calls;
          } else {
            this.disturbances.update(dt);
            if (!this.mission2PartB.isInputBlocked()) {
              if (this.playerController.isFlying()) {
                this.abilityManager.restoreEnergy(8.0 * dt);
              }
              this.abilityManager.update(dt, this.abilityContext);
              const animState = {
                ...this.abilityManager.getAnimationState(),
                meleeAnimTimer: this.combat.getMeleeAnimTimer(),
                meleeCombo: this.combat.getMeleeCombo(),
                isGuarding: this.combat.isGuarding(),
                damageFlash: this.combat.getDamageFlash(),
                lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
                lookYawOffset: undefined,
                forcedExpression: null,
              };
              this.playerController.update(
                dt,
                this.thirdPersonCam.yaw,
                animState,
                this.thirdPersonCam.pitch,
              );
            }

            const pPos = this.playerController.position;
            this.atmosphere.update(dt, pPos);
            const dayFactor = this.atmosphere.getDayFactor();
            const phaseWeights = this.atmosphere.getPhaseWeights();
            const rainWetness = this.atmosphere.getRainIntensity();
            const districtNeonHex = this.atmosphere.getDistrictNeonHex();
            const skyHorizonHex = this.atmosphere.getSkyHorizonHex();
            const blackoutFactor = this.atmosphere.getBlackoutFactor();

            this.materialLib.syncTimeOfDay(
              phaseWeights.nightGlow,
              phaseWeights.groundDarken,
              rainWetness,
              districtNeonHex,
              skyHorizonHex,
              this.atmosphere.getElapsedTime(),
              blackoutFactor,
            );
            this.worldStream.syncTimeOfDay(
              phaseWeights.nightGlow,
              phaseWeights.groundDarken,
              blackoutFactor,
            );
            this.roadNetwork.update(dt, dayFactor, phaseWeights.nightGlow);
            this.worldStream.update(dt, pPos, this.thirdPersonCam.camera);
            this.skyTraffic.update(dt, this.thirdPersonCam.camera, dayFactor);
            this.marineTraffic.update(dt, this.thirdPersonCam.camera, dayFactor);
            this.cityAdditions.update(dt, this.atmosphere.getElapsedTime());
            this.heroPromoBillboards.update(
              dt,
              dayFactor,
              this.atmosphere.getElapsedTime(),
              false,
            );

            const m2BCam = this.mission2PartB.update(
              dt,
              this.playerController,
              this.playerCharacter,
            );
            this.lastMission2BTickResult = m2BCam;

            this.combat.update(dt, this.playerController, () => {
              if (!this.mission2PartB?.isInputBlocked()) {
                this.handleMissionHealthDepleted();
              }
            });
            this.explosionSystem.update(dt);
            this.particles.update(dt);

            const shake = this.combat.consumeCameraShake();
            if (shake > 0) {
              this.thirdPersonCam.addShake(shake);
            }

            const cam = this.thirdPersonCam.camera;
            cam.getWorldDirection(this.audioCamDirScratch);
            this.sound.updateListener(
              cam.position,
              this.audioCamDirScratch.x,
              this.audioCamDirScratch.y,
              this.audioCamDirScratch.z,
              cam.up.x,
              cam.up.y,
              cam.up.z,
            );
            this.audioVehiclesActiveScratch.length = 0;
            this.sound.updateWorldAudio({
              dt,
              regionId: 'central',
              districtId: 'killa_tower_complex',
              isIndoors: false,
              rainIntensity: 0,
              nightFactor: 1.0,
              playerSpeedMs: this.playerController.velocity.length(),
              isPlayerFlying: this.playerController.isFlying(),
              isPlayerDriving: false,
              inCombat: !this.mission2PartB.isInputBlocked(),
              nearbyNpcCount: 0,
              vehicles: this.audioVehiclesActiveScratch,
              nearestFire: null,
            });

            const state = this.playerController.getMovementState();
            this.thirdPersonCam.update(
              dt,
              this.playerController.position,
              state === 'Sprinting',
              state === 'Fast Flight' || this.mission2PartB.isFlightAllowed(),
              undefined,
              false,
              undefined,
              m2BCam ?? undefined,
              this.fillCameraContext(false),
            );

            const pGroundY = getTerrainHeight(pPos.x, pPos.z);
            this.nightGlowPool.beginFrame(
              phaseWeights.nightGlow,
              this.thirdPersonCam.camera,
              pPos,
              pGroundY,
              false,
              rainWetness,
              districtNeonHex,
              blackoutFactor,
            );
            this.roadNetwork.submitNightGlowAnchors(this.nightGlowPool);
            this.worldStream.submitNightGlowAnchors(this.nightGlowPool);
            this.cityAdditions.submitNightGlowAnchors(this.nightGlowPool);
            this.heroPromoBillboards.submitNightGlowAnchors(this.nightGlowPool);
            this.mission2PartB.submitNightGlowAnchors(this.nightGlowPool);
            this.skyTraffic.submitNightGlowAnchors(this.nightGlowPool);
            this.marineTraffic.submitNightGlowAnchors(this.nightGlowPool);
            this.nightGlowPool.flush();

            this.renderer.info.reset();
            if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
              this.composer.render();
            } else {
              this.renderer.render(this.scene, this.thirdPersonCam.camera);
            }
            this.lastDrawCalls = this.renderer.info.render.calls;

            this.telemetryElapsed += delta;
            if (this.telemetryElapsed >= 0.1) {
              this.telemetryElapsed = 0;
              this.emitTelemetry();
            }
          }
        } else if (this.gameMode === 'mission4_part_a' && this.mission4PartA) {
          this.disturbances.update(dt);
          if (!this.mission4PartA.isInputBlocked()) {
            this.abilityManager.restoreEnergy(9.5 * dt);
            this.abilityManager.update(dt, this.abilityContext);
            const animState = {
              ...this.abilityManager.getAnimationState(),
              meleeAnimTimer: this.combat.getMeleeAnimTimer(),
              meleeCombo: this.combat.getMeleeCombo(),
              isGuarding: this.combat.isGuarding(),
              damageFlash: this.combat.getDamageFlash(),
              lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
              lookYawOffset: undefined,
              forcedExpression: null,
            };
            this.playerController.update(
              dt,
              this.thirdPersonCam.yaw,
              animState,
              this.thirdPersonCam.pitch,
            );
            if (this.playerController.consumeDashTriggered()) {
              this.thirdPersonCam.addShake(0.14);
              this.particles.emitBurst(
                this.playerController.position.clone().add(new THREE.Vector3(0, 0.85, 0)),
                8,
                0x5eead4,
                4.8,
                0.35,
              );
            }
          }

          const m4Cam = this.mission4PartA.update(
            dt,
            this.playerController,
            this.thirdPersonCam.camera.position,
          );
          this.lastMission3CamOverride = m4Cam;
          const m4Sum = this.mission4PartA.getTelemetrySummary(
            this.playerController.position,
            this.missionGameOver,
          );
          if (
            m4Sum.cutsceneActive &&
            this.playerController.isFlying()
          ) {
            this.abilityManager.flight.deactivate(this.abilityContext);
          }
          if (m4Sum.toBeContinued && document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }

          this.missionRebirthInvulnTimer = Math.max(
            0,
            this.missionRebirthInvulnTimer - dt,
          );
          this.missionPartARebirthNoticeTimer = Math.max(
            0,
            this.missionPartARebirthNoticeTimer - dt,
          );
          this.combat.update(dt, this.playerController, () => {
            if (!this.mission4PartA?.isInputBlocked()) {
              this.handleMissionHealthDepleted();
            }
          });
          this.explosionSystem.update(dt);
          this.particles.update(dt);

          const shake = this.combat.consumeCameraShake();
          if (shake > 0) this.thirdPersonCam.addShake(shake);

          const cam = this.thirdPersonCam.camera;
          cam.getWorldDirection(this.audioCamDirScratch);
          this.sound.updateListener(
            cam.position,
            this.audioCamDirScratch.x,
            this.audioCamDirScratch.y,
            this.audioCamDirScratch.z,
            cam.up.x,
            cam.up.y,
            cam.up.z,
          );

          const state = this.playerController.getMovementState();
          this.thirdPersonCam.update(
            dt,
            this.playerController.position,
            state === 'Sprinting' || this.playerController.isDashing(),
            state === 'Fast Flight' || this.playerController.isFlying(),
            undefined,
            false,
            undefined,
            m4Cam ?? undefined,
            this.fillCameraContext(false),
          );

          this.renderer.info.reset();
          if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.thirdPersonCam.camera);
          }
          this.lastDrawCalls = this.renderer.info.render.calls;

          this.telemetryElapsed += delta;
          if (this.telemetryElapsed >= 0.1) {
            this.telemetryElapsed = 0;
            this.emitTelemetry();
          }
        } else if (this.gameMode === 'mission4_part_b' && this.mission4PartB) {
          this.disturbances.update(dt);
          this.halcyonTower.update(dt);
          this.stormDrains.update(dt, this.playerController.position);
          this.cityAdditions.update(dt, this.atmosphere.getElapsedTime());
          this.heroPromoBillboards.update(
            dt,
            0.08,
            this.atmosphere.getElapsedTime(),
            false,
          );
          this.skyTraffic.update(dt, this.thirdPersonCam.camera, 0.08);
          this.heroPowers.update(dt);
          if (this.powerUnlockBannerTimer > 0) {
            this.powerUnlockBannerTimer = Math.max(0, this.powerUnlockBannerTimer - dt);
            if (this.powerUnlockBannerTimer === 0) this.powerUnlockBannerText = null;
          }

          if (!this.mission4PartB.isInputBlocked()) {
            this.abilityManager.restoreEnergy(9.5 * dt);
            this.abilityManager.update(dt, this.abilityContext);
            const animState = {
              ...this.abilityManager.getAnimationState(),
              meleeAnimTimer: this.combat.getMeleeAnimTimer(),
              meleeCombo: this.combat.getMeleeCombo(),
              isGuarding: this.combat.isGuarding(),
              damageFlash: this.combat.getDamageFlash(),
              lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
              lookYawOffset: undefined,
              forcedExpression: null,
            };
            this.playerController.update(
              dt,
              this.thirdPersonCam.yaw,
              animState,
              this.thirdPersonCam.pitch,
            );
            if (this.playerController.consumeDashTriggered()) {
              this.thirdPersonCam.addShake(0.14);
              this.particles.emitBurst(
                this.playerController.position.clone().add(new THREE.Vector3(0, 0.85, 0)),
                8,
                0x5eead4,
                4.8,
                0.35,
              );
            }
          }

          const m4bCam = this.mission4PartB.update(
            dt,
            this.playerController,
            this.thirdPersonCam.camera.position,
            this.playerController.isDashing() || this.playerController.isDodging(),
            this.keyEHeld,
            this.keyQHeld,
          );
          this.lastMission3CamOverride = m4bCam;
          const m4bSum = this.mission4PartB.getTelemetrySummary(
            this.playerController.position,
            this.missionGameOver,
          );
          if (
            (m4bSum.cutsceneActive || !this.mission4PartB.isFlightAllowed()) &&
            this.playerController.isFlying()
          ) {
            this.abilityManager.flight.deactivate(this.abilityContext);
          }
          if (m4bSum.missionComplete && document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }

          this.missionRebirthInvulnTimer = Math.max(0, this.missionRebirthInvulnTimer - dt);
          this.missionPartARebirthNoticeTimer = Math.max(0, this.missionPartARebirthNoticeTimer - dt);
          this.combat.update(dt, this.playerController, () => {
            if (!this.mission4PartB?.isInputBlocked()) {
              this.handleMissionHealthDepleted();
            }
          });
          this.explosionSystem.update(dt);
          this.particles.update(dt);

          const shake = this.combat.consumeCameraShake();
          if (shake > 0) this.thirdPersonCam.addShake(shake);

          const cam = this.thirdPersonCam.camera;
          cam.getWorldDirection(this.audioCamDirScratch);
          this.sound.updateListener(
            cam.position,
            this.audioCamDirScratch.x,
            this.audioCamDirScratch.y,
            this.audioCamDirScratch.z,
            cam.up.x,
            cam.up.y,
            cam.up.z,
          );

          const state = this.playerController.getMovementState();
          this.thirdPersonCam.update(
            dt,
            this.playerController.position,
            state === 'Sprinting' || this.playerController.isDashing(),
            state === 'Fast Flight' || this.playerController.isFlying(),
            undefined,
            false,
            undefined,
            m4bCam ?? undefined,
            this.fillCameraContext(false),
          );

          this.renderer.info.reset();
          if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.thirdPersonCam.camera);
          }
          this.lastDrawCalls = this.renderer.info.render.calls;

          this.telemetryElapsed += delta;
          if (this.telemetryElapsed >= 0.1) {
            this.telemetryElapsed = 0;
            this.emitTelemetry();
          }
        } else if (this.gameMode === 'mission5_part_a' && this.mission5PartA) {
          this.lowellDistrict.update(dt);
          if (this.mission5FailReason) {
            this.mission5FailTimer -= dt;
            if (this.mission5FailTimer <= 0) {
              this.startMission5PartA(this.mission5LastCheckpoint);
              return;
            }
          } else {
            if (!this.mission5PartA.isInputBlocked() && !this.mission5PartA.isPlayerGrabbed()) {
              this.abilityManager.restoreEnergy(8.5 * dt);
              this.abilityManager.update(dt, this.abilityContext);
              const animState = {
                ...this.abilityManager.getAnimationState(),
                meleeAnimTimer: this.combat.getMeleeAnimTimer(),
                meleeCombo: this.combat.getMeleeCombo(),
                isGuarding: this.combat.isGuarding(),
                damageFlash: this.combat.getDamageFlash(),
                lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
                lookYawOffset: undefined,
                forcedExpression: null,
              };
              this.playerController.update(
                dt,
                this.thirdPersonCam.yaw,
                animState,
                this.thirdPersonCam.pitch,
              );
            }
            this.mission5PartA.update(dt, this.thirdPersonCam.camera.position);
          }

          this.explosionSystem.update(dt);
          this.particles.update(dt);
          const camOverride5 = this.mission5PartA.getCameraOverride();
          if (
            this.mission5PartA.phase === 'to_be_continued' &&
            document.pointerLockElement === this.renderer.domElement
          ) {
            document.exitPointerLock?.();
          }
          const state5 = this.playerController.getMovementState();
          this.thirdPersonCam.update(
            dt,
            this.playerController.position,
            state5 === 'Sprinting' || this.playerController.isDashing(),
            state5 === 'Fast Flight' || this.playerController.isFlying(),
            undefined,
            false,
            undefined,
            camOverride5 ?? undefined,
            this.fillCameraContext(false),
          );

          this.renderer.info.reset();
          if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.thirdPersonCam.camera);
          }
          this.lastDrawCalls = this.renderer.info.render.calls;

          this.telemetryElapsed += delta;
          if (this.telemetryElapsed >= 0.1) {
            this.telemetryElapsed = 0;
            this.emitTelemetry();
          }
        } else if (this.gameMode === 'mission5_part_b' && this.mission5PartB) {
          const wasClocktower = this.city.root.visible;
          const nowClocktower = this.mission5PartB.isClocktowerDefeatActive();
          if (nowClocktower !== wasClocktower) {
            this.applyWorldVisibilityForMode('mission5_part_b');
            this.sound.setMuffled(!nowClocktower);
          }
          if (nowClocktower) {
            this.lowellDistrict.update(dt);
          }
          if (!this.mission5PartB.isInputBlocked()) {
            this.abilityManager.restoreEnergy(9.0 * dt);
            this.abilityManager.update(dt, this.abilityContext);
            const animState = {
              ...this.abilityManager.getAnimationState(),
              meleeAnimTimer: this.combat.getMeleeAnimTimer(),
              meleeCombo: this.combat.getMeleeCombo(),
              isGuarding: this.combat.isGuarding(),
              damageFlash: this.combat.getDamageFlash(),
              lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
              lookYawOffset: undefined,
              forcedExpression: null,
            };
            this.playerController.update(
              dt,
              this.thirdPersonCam.yaw,
              animState,
              this.thirdPersonCam.pitch,
            );
          }
          this.mission5PartB.update(dt, this.keyEHeld, this.keyQHeld);
          this.explosionSystem.update(dt);
          this.particles.update(dt);
          const camOverride5B = this.mission5PartB.getCameraOverride();
          if (
            (this.mission5PartB.phase === 'choice' ||
              this.mission5PartB.phase === 'complete') &&
            document.pointerLockElement === this.renderer.domElement
          ) {
            document.exitPointerLock?.();
          }
          const state5B = this.playerController.getMovementState();
          this.thirdPersonCam.update(
            dt,
            this.playerController.position,
            state5B === 'Sprinting' || this.playerController.isDashing(),
            state5B === 'Fast Flight' || this.playerController.isFlying(),
            undefined,
            false,
            undefined,
            camOverride5B ?? undefined,
            this.fillCameraContext(false),
          );

          this.renderer.info.reset();
          if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.thirdPersonCam.camera);
          }
          this.lastDrawCalls = this.renderer.info.render.calls;

          this.telemetryElapsed += delta;
          if (this.telemetryElapsed >= 0.1) {
            this.telemetryElapsed = 0;
            this.emitTelemetry();
          }
        } else if (this.gameMode === 'mission3_part_a' && this.mission3PartA) {
          this.disturbances.update(dt);
          if (!this.mission3PartA.isInputBlocked()) {
            this.abilityManager.restoreEnergy(8.5 * dt);
            this.abilityManager.update(dt, this.abilityContext);
            const animState = {
              ...this.abilityManager.getAnimationState(),
              meleeAnimTimer: this.combat.getMeleeAnimTimer(),
              meleeCombo: this.combat.getMeleeCombo(),
              isGuarding: this.combat.isGuarding(),
              damageFlash: this.combat.getDamageFlash(),
              lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
              lookYawOffset: undefined,
              forcedExpression: null,
            };
            this.playerController.update(
              dt,
              this.thirdPersonCam.yaw,
              animState,
              this.thirdPersonCam.pitch,
            );
          }

          this.dynamicObjects.update(dt, []);
          const m3Cam = this.mission3PartA.update(
            dt,
            this.playerController,
            this.keyEHeld || this.touchHoldInteract,
          );
          this.lastMission3CamOverride = m3Cam;
          const m3Sum = this.mission3PartA.getTelemetrySummary(
            this.playerController.position,
            this.missionGameOver,
          );
          if (m3Sum.toBeContinued && document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }

          this.missionRebirthInvulnTimer = Math.max(
            0,
            this.missionRebirthInvulnTimer - dt,
          );
          this.missionPartARebirthNoticeTimer = Math.max(
            0,
            this.missionPartARebirthNoticeTimer - dt,
          );
          this.combat.update(dt, this.playerController, () => {
            if (!this.mission3PartA?.isInputBlocked()) {
              this.handleMissionHealthDepleted();
            }
          });
          this.explosionSystem.update(dt);
          this.particles.update(dt);

          const shake = this.combat.consumeCameraShake();
          if (shake > 0) this.thirdPersonCam.addShake(shake);

          const cam = this.thirdPersonCam.camera;
          cam.getWorldDirection(this.audioCamDirScratch);
          this.sound.updateListener(
            cam.position,
            this.audioCamDirScratch.x,
            this.audioCamDirScratch.y,
            this.audioCamDirScratch.z,
            cam.up.x,
            cam.up.y,
            cam.up.z,
          );

          const state = this.playerController.getMovementState();
          this.thirdPersonCam.update(
            dt,
            this.playerController.position,
            state === 'Sprinting',
            state === 'Fast Flight' || this.playerController.isFlying(),
            undefined,
            false,
            undefined,
            m3Cam ?? undefined,
            this.fillCameraContext(false),
          );

          this.renderer.info.reset();
          if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.thirdPersonCam.camera);
          }
          this.lastDrawCalls = this.renderer.info.render.calls;

          this.telemetryElapsed += delta;
          if (this.telemetryElapsed >= 0.1) {
            this.telemetryElapsed = 0;
            this.emitTelemetry();
          }
        } else if (this.gameMode === 'mission3_part_b' && this.mission3PartB) {
          this.disturbances.update(dt);
          this.heroPowers.update(dt);
          if (this.powerUnlockBannerTimer > 0) {
            this.powerUnlockBannerTimer = Math.max(0, this.powerUnlockBannerTimer - dt);
          }
          if (!this.mission3PartB.isInputBlocked()) {
            this.abilityManager.restoreEnergy(9.5 * dt);
            this.abilityManager.update(dt, this.abilityContext);
            const animState = {
              ...this.abilityManager.getAnimationState(),
              meleeAnimTimer: this.combat.getMeleeAnimTimer(),
              meleeCombo: this.combat.getMeleeCombo(),
              isGuarding: this.combat.isGuarding(),
              damageFlash: this.combat.getDamageFlash(),
              lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
              lookYawOffset: undefined,
              forcedExpression: null,
            };
            this.playerController.update(
              dt,
              this.thirdPersonCam.yaw,
              animState,
              this.thirdPersonCam.pitch,
            );
          }

          this.dynamicObjects.update(dt, []);
          const m3bCam = this.mission3PartB.update(
            dt,
            this.playerController,
            this.keyEHeld || this.touchHoldInteract,
            this.keyQHeld,
          );
          this.lastMission3CamOverride = m3bCam;
          const m3bSum = this.mission3PartB.getTelemetrySummary(
            this.playerController.position,
            this.missionGameOver,
          );
          if (
            (m3bSum.missionComplete || m3bSum.bossChoice !== null) &&
            document.pointerLockElement === this.renderer.domElement
          ) {
            document.exitPointerLock?.();
          }

          this.missionRebirthInvulnTimer = Math.max(
            0,
            this.missionRebirthInvulnTimer - dt,
          );
          this.missionPartARebirthNoticeTimer = Math.max(
            0,
            this.missionPartARebirthNoticeTimer - dt,
          );
          this.combat.update(dt, this.playerController, () => {
            if (!this.mission3PartB?.isInputBlocked()) {
              this.handleMissionHealthDepleted();
            }
          });
          this.explosionSystem.update(dt);
          this.particles.update(dt);

          const shake = this.combat.consumeCameraShake();
          if (shake > 0) this.thirdPersonCam.addShake(shake);

          const cam = this.thirdPersonCam.camera;
          cam.getWorldDirection(this.audioCamDirScratch);
          this.sound.updateListener(
            cam.position,
            this.audioCamDirScratch.x,
            this.audioCamDirScratch.y,
            this.audioCamDirScratch.z,
            cam.up.x,
            cam.up.y,
            cam.up.z,
          );

          const state = this.playerController.getMovementState();
          this.thirdPersonCam.update(
            dt,
            this.playerController.position,
            state === 'Sprinting',
            state === 'Fast Flight' || this.playerController.isFlying(),
            undefined,
            false,
            undefined,
            m3bCam ?? undefined,
            this.fillCameraContext(false),
          );

          this.renderer.info.reset();
          if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.thirdPersonCam.camera);
          }
          this.lastDrawCalls = this.renderer.info.render.calls;

          this.telemetryElapsed += delta;
          if (this.telemetryElapsed >= 0.1) {
            this.telemetryElapsed = 0;
            this.emitTelemetry();
          }
        } else if (this.gameMode === 'hales_hideout') {
          this.disturbances.update(dt);
          this.abilityManager.update(dt, this.abilityContext);
          const blocked = this.halesHideout.isInputBlocked() || this.isHideoutOverlayOpen;
          this.playerController.setCutsceneLock(blocked, false);
          const animState = {
            ...this.abilityManager.getAnimationState(),
            meleeAnimTimer: this.combat.getMeleeAnimTimer(),
            meleeCombo: this.combat.getMeleeCombo(),
            isGuarding: this.combat.isGuarding(),
            damageFlash: this.combat.getDamageFlash(),
            lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
            lookYawOffset: undefined,
            forcedExpression: null,
          };
          this.playerController.update(
            blocked ? 0 : dt,
            this.thirdPersonCam.yaw,
            animState,
            this.thirdPersonCam.pitch,
          );
          const pPos = this.playerController.position;
          const hideoutRes = this.halesHideout.update(dt, pPos);
          this.lastHideoutCutsceneCam = hideoutRes.cutsceneCamera;

          this.atmosphere.setIndoorMissionOverride(true, 0);
          this.atmosphere.update(dt, pPos);
          this.explosionSystem.update(dt);
          this.particles.update(dt);

          const cam = this.thirdPersonCam.camera;
          cam.getWorldDirection(this.audioCamDirScratch);
          this.sound.updateListener(
            cam.position,
            this.audioCamDirScratch.x,
            this.audioCamDirScratch.y,
            this.audioCamDirScratch.z,
            cam.up.x,
            cam.up.y,
            cam.up.z,
          );
          this.audioVehiclesActiveScratch.length = 0;
          this.sound.updateWorldAudio({
            dt,
            regionId: 'central',
            districtId: 'lowell_district',
            isIndoors: true,
            rainIntensity: 0,
            nightFactor: 0.8,
            playerSpeedMs: this.playerController.velocity.length(),
            isPlayerFlying: false,
            isPlayerDriving: false,
            inCombat: false,
            nearbyNpcCount: 1,
            vehicles: this.audioVehiclesActiveScratch,
            nearestFire: null,
          });

          const state = this.playerController.getMovementState();
          this.thirdPersonCam.update(
            dt,
            pPos,
            state === 'Sprinting',
            false,
            undefined,
            true,
            undefined,
            this.lastHideoutCutsceneCam,
            this.fillCameraContext(true),
          );

          this.nightGlowPool.beginFrame(
            0.35,
            this.thirdPersonCam.camera,
            pPos,
            0,
            true,
            0,
            0x22c55e,
          );
          this.nightGlowPool.flush();

          this.renderer.info.reset();
          if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.thirdPersonCam.camera);
          }
          this.lastDrawCalls = this.renderer.info.render.calls;

          this.telemetryElapsed += delta;
          if (this.telemetryElapsed >= 0.1) {
            this.telemetryElapsed = 0;
            this.emitTelemetry();
          }
        } else {
          // FREE ROAM (Meridian City)
          if (this.openWorldUnlockBannerTimer > 0) {
            this.openWorldUnlockBannerTimer = Math.max(
              0,
              this.openWorldUnlockBannerTimer - dt,
            );
          }
          if (this.comingSoonBannerTimer > 0) {
            this.comingSoonBannerTimer = Math.max(
              0,
              this.comingSoonBannerTimer - dt,
            );
          }
          if (this.interludeComingSoonTimer > 0) {
            this.interludeComingSoonTimer = Math.max(
              0,
              this.interludeComingSoonTimer - dt,
            );
          }
          if (this.openWorldComms) {
            this.openWorldCommsTimer -= dt;
            if (this.openWorldCommsTimer <= 0) {
              this.openWorldComms = null;
            }
          }

          this.disturbances.update(dt);
          let isPlayerUsingPowers =
            this.abilityManager.lightning.isActive ||
            this.abilityManager.fire.isActive;
          const activeDists = this.disturbances.getActive();
          for (let i = 0; i < activeDists.length; i++) {
            const d = activeDists[i];
            if (d.source === 'player' && d.age <= dt + 0.03) {
              if (d.severity === 'supernatural' || d.severity === 'explosion') {
                isPlayerUsingPowers = true;
                this.impactPosScratch.set(d.x, d.y, d.z);
                this.openWorldActivities.handlePlayerPowerOrStrikeImpact(
                  this.impactPosScratch,
                  4.5,
                  70,
                );
                this.checkCivicAssist(this.impactPosScratch, 4.5, 70);
              }
            }
          }

          this.heroPowers.update(dt);
          if (this.powerUnlockBannerTimer > 0) {
            this.powerUnlockBannerTimer = Math.max(0, this.powerUnlockBannerTimer - dt);
          }
          this.abilityManager.update(dt, this.abilityContext);
          const animState = {
            ...this.abilityManager.getAnimationState(),
            meleeAnimTimer: this.combat.getMeleeAnimTimer(),
            meleeCombo: this.combat.getMeleeCombo(),
            isGuarding: this.combat.isGuarding(),
            damageFlash: this.combat.getDamageFlash(),
            lookPitch: this.isCustomizeOpen ? 0 : (this.thirdPersonCam.pitch - 0.24) * 0.55,
            lookYawOffset: this.isCustomizeOpen ? 0 : undefined,
            forcedExpression: this.isCustomizeOpen ? this.previewExpression : null,
          };

          if (this.playerController.isFlying()) {
            this.playerController.setExternalWind(
              this.atmosphere.getWindX(),
              this.atmosphere.getWindZ(),
            );
          } else {
            this.playerController.setExternalWind(0, 0);
          }

          this.playerController.update(
            dt,
            this.thirdPersonCam.yaw,
            animState,
            this.thirdPersonCam.pitch,
          );

          const enemies = this.encounters.getEnemies();
          this.dynamicObjects.update(dt, enemies);

          const pPos = this.playerController.position;
          this.atmosphere.update(dt, pPos);
          const dayFactor = this.atmosphere.getDayFactor();
          const phaseWeights = this.atmosphere.getPhaseWeights();
          const timeOfDayHours = this.atmosphere.getTimeOfDayHours();
          const rainWetness = this.atmosphere.getRainIntensity();
          const districtNeonHex = this.atmosphere.getDistrictNeonHex();
          const skyHorizonHex = this.atmosphere.getSkyHorizonHex();
          const blackoutFactor = this.atmosphere.getBlackoutFactor();

          this.materialLib.syncTimeOfDay(
            phaseWeights.nightGlow,
            phaseWeights.groundDarken,
            rainWetness,
            districtNeonHex,
            skyHorizonHex,
            this.atmosphere.getElapsedTime(),
            blackoutFactor,
          );
          this.worldStream.syncTimeOfDay(
            phaseWeights.nightGlow,
            phaseWeights.groundDarken,
            blackoutFactor,
          );

          this.playerVehicles.update(dt, dayFactor, rainWetness);

          this.roadNetwork.update(dt, dayFactor, phaseWeights.nightGlow);
          const cenSig = this.roadNetwork.signalController.getState('cen-0');
          if (cenSig) {
            this.city.syncCentralSignals(cenSig.nsAspect, cenSig.ewAspect);
          }
          this.worldStream.update(dt, pPos, this.thirdPersonCam.camera);
          this.cityAdditions.update(dt, this.atmosphere.getElapsedTime(), pPos);
          this.heroPromoBillboards.update(
            dt,
            dayFactor,
            this.atmosphere.getElapsedTime(),
            true,
          );
          this.halcyonTower.update(dt, pPos);
          this.stormDrains.update(dt, pPos);
          this.lowellDistrict.update(dt, pPos);
          this.lowellDistrict.setNightGlow(phaseWeights.nightGlow);
          if (this.stormDrains.isInsideTunnel(pPos)) {
            if (this.playerController.isFlying()) {
              this.abilityManager.flight.deactivate(this.abilityContext);
            }
            if (
              this.playerController.isGrounded &&
              Math.abs(pPos.x - STORM_DRAINS_ENTRY_X) < 9.5 &&
              pPos.z <= STORM_DRAINS_ENTRY_Z
            ) {
              this.playerController.velocity.x *= 0.92;
              this.playerController.velocity.z *= 0.92;
            }
          }
          this.interactiveWorld.update(dt, pPos);
          this.homeSystem.update(dt, pPos);
          this.cityShopSystem.update(dt, pPos, this.gameMode === 'open_world');
          this.abilityManager.energyRegenMultiplier =
            this.cityShopSystem.getEnergyRegenMultiplier();
          this.combat.damageMultiplier =
            this.basePunchDamageMult * this.cityShopSystem.getKineticDamageMultiplier();

          const owSave = loadStorySaveCached();
          const mission2Completed = Boolean(
            owSave?.openWorldUnlocked || owSave?.completedMissions.includes('mission2'),
          );
          const elapsedAtmos = this.atmosphere.getElapsedTime();
          const markerTick = this.cityMissionMarkers.update(
            dt,
            pPos,
            elapsedAtmos,
            true,
            mission2Completed,
          );
          this.activeCityMarkerLabel = markerTick.nearbyLabel;
          if (markerTick.triggeredMission) {
            if (markerTick.triggeredMission.id === 'mission1') {
              this.startMission1PartA('mission1_part_a_cutscene');
            } else if (markerTick.triggeredMission.id === 'hales_hideout') {
              this.enterHalesHideout();
            } else {
              this.enterStoryTransition();
            }
            if (this.isSoftwareGl) {
              this.afterDraw(tick);
            } else {
              this.frameId = requestAnimationFrame(tick);
            }
            return;
          }

          const act2Tick = this.act2Landmarks.update(
            dt,
            pPos,
            elapsedAtmos,
            true,
            Boolean(owSave?.hideoutVisited),
            owSave?.act2Completed ?? [],
          );
          this.activeAct2MarkerLabel = act2Tick.nearbyLabel;
          if (act2Tick.triggeredMission) {
            this.launchAct2Mission(act2Tick.triggeredMission.id);
          }

          const actUpdate = this.openWorldActivities.update(
            dt,
            pPos,
            elapsedAtmos,
            true,
            owSave?.collectedKillaFiles ?? [],
            this.playerController.isFlying(),
          );
          this.nearbyFilePrompt = actUpdate.nearbyFilePrompt;
          if (actUpdate.completedChallengeBanner) {
            this.interactiveWorld.showBanner(actUpdate.completedChallengeBanner, 5.0);
          }
          const actInteract = this.openWorldActivities.tryInteractWithActivities(
            pPos,
            this.keyEHeld || this.touchHoldInteract,
            dt,
          );
          if (actInteract.collectedFileTitle) {
            this.interactiveWorld.showBanner(
              `Recovered File · ${actInteract.collectedFileTitle} (+40 Embers)`,
              4.2,
            );
          } else if (actInteract.eventRewardEmbers > 0) {
            this.interactiveWorld.showBanner(
              `Street Event Cleared · +${actInteract.eventRewardEmbers} Embers`,
              4.2,
            );
          }

          const activeRide = this.playerController.getActiveRide();
          const activeRideInfo = activeRide ? activeRide.getRideInfo() : null;
          const ridingBusId = activeRideInfo?.kind === 'bus' ? activeRideInfo.id : null;
          const ridingTrainId = activeRideInfo?.kind === 'train' ? activeRideInfo.id : null;
          const ridingAirId =
            activeRideInfo?.kind === 'jet' || activeRideInfo?.kind === 'helicopter'
              ? activeRideInfo.id
              : null;

          const emerVehicles = this.emergencySystem.getVehicleObstacles();
          this.pedVehicleObstaclesScratch.length = 0;
          const tVehicles = this.traffic.getVehicles();
          for (let i = 0; i < tVehicles.length; i++) {
            this.pedVehicleObstaclesScratch.push(tVehicles[i]);
          }
          const bCoaches = this.busSystem.getCoachPositions();
          for (let i = 0; i < bCoaches.length; i++) {
            this.pedVehicleObstaclesScratch.push(bCoaches[i]);
          }
          const playerCars = this.playerVehicles.getTrafficObstacles();
          for (let i = 0; i < playerCars.length; i++) {
            this.pedVehicleObstaclesScratch.push(playerCars[i]);
          }
          for (let i = 0; i < emerVehicles.length; i++) {
            this.pedVehicleObstaclesScratch.push(emerVehicles[i]);
          }

          const activeFiresSnapshot = this.fireSystem.getActiveFires();
          this.pedestrians.update(
            dt,
            pPos,
            this.playerController.isFlying(),
            Math.max(0, pPos.y),
            this.thirdPersonCam.camera,
            this.roadNetwork.signalController,
            this.pedVehicleObstaclesScratch,
            activeFiresSnapshot,
            isPlayerUsingPowers,
          );
          this.cityRobots.update(dt, this.thirdPersonCam.camera, pPos);

          // Reuse scratch position lists for zero-GC traffic obstacle checks
          this.pedPosScratch.length = 0;
          const peds = this.pedestrians.getPedestrians();
          for (let i = 0; i < peds.length; i++) {
            if (!peds[i].insideBuilding) {
              this.pedPosScratch.push(peds[i].position);
            }
          }
          const walkingDrivers = this.traffic.getWalkingDriverPositions();
          for (let i = 0; i < walkingDrivers.length; i++) {
            this.pedPosScratch.push(walkingDrivers[i]);
          }
          this.enemyPosScratch.length = 0;
          for (let i = 0; i < enemies.length; i++) {
            if (enemies[i].isAlive()) {
              this.enemyPosScratch.push(enemies[i].position);
            }
          }

          this.combinedTrafficObstaclesScratch.length = 0;
          for (let i = 0; i < bCoaches.length; i++) {
            this.combinedTrafficObstaclesScratch.push(bCoaches[i]);
          }
          for (let i = 0; i < playerCars.length; i++) {
            this.combinedTrafficObstaclesScratch.push(playerCars[i]);
          }
          for (let i = 0; i < emerVehicles.length; i++) {
            this.combinedTrafficObstaclesScratch.push(emerVehicles[i]);
          }

          this.traffic.update(
            dt,
            pPos,
            this.pedPosScratch,
            this.enemyPosScratch,
            this.dynamicObjects.getProps(),
            this.thirdPersonCam.camera,
            timeOfDayHours,
            dayFactor,
            this.combinedTrafficObstaclesScratch,
          );

          this.combinedBusObstaclesScratch.length = 0;
          for (let i = 0; i < tVehicles.length; i++) {
            this.combinedBusObstaclesScratch.push(tVehicles[i]);
          }
          for (let i = 0; i < playerCars.length; i++) {
            this.combinedBusObstaclesScratch.push(playerCars[i]);
          }
          for (let i = 0; i < emerVehicles.length; i++) {
            this.combinedBusObstaclesScratch.push(emerVehicles[i]);
          }

          this.busSystem.update(
            dt,
            pPos,
            ridingBusId,
            this.combinedBusObstaclesScratch,
            this.pedPosScratch,
            this.dynamicObjects.getProps(),
            this.thirdPersonCam.camera,
            dayFactor,
          );
          this.trainSystem.update(
            dt,
            pPos,
            ridingTrainId,
            this.thirdPersonCam.camera,
            dayFactor,
          );
          this.airportSystem.update(
            dt,
            pPos,
            ridingAirId,
            this.thirdPersonCam.camera,
            dayFactor,
            this.atmosphere.getWindSpeedMs(),
          );
          this.skyTraffic.update(dt, this.thirdPersonCam.camera, dayFactor);
          const skyBounce = this.skyTraffic.checkPlayerCollision(
            pPos,
            0.9,
            this.playerController.velocity,
          );
          if (skyBounce && skyBounce.hit) {
            this.playerController.velocity.addScaledVector(skyBounce.pushDir, 7.5);
            this.particles.emitBurst(skyBounce.hitPos, 12, 0x38bdf8, 8.0, 0.4, 5.0, 1.5);
            this.sound.playHeavyChunkHit();
            this.thirdPersonCam.addShake(0.22);
          }
          this.marineTraffic.update(dt, this.thirdPersonCam.camera, dayFactor);

          this.pedestrians.getInjuredPositions(this.injuredScratch);
          this.emergencySystem.update(
            dt,
            pPos,
            this.playerController.health > 0,
            this.thirdPersonCam.camera.position,
            activeFiresSnapshot,
            this.injuredScratch,
            this.thirdPersonCam.camera,
            dayFactor,
          );

          this.audioEmitterScratch.length = 0;
          this.traffic.getAudioEmitters(this.audioEmitterScratch);
          this.skyTraffic.getAudioEmitters(this.audioEmitterScratch);
          this.busSystem.getAudioEmitters(this.audioEmitterScratch);
          this.trainSystem.getAudioEmitters(this.audioEmitterScratch);
          this.airportSystem.getAudioEmitters(this.audioEmitterScratch);

          const cam = this.thirdPersonCam.camera;
          cam.getWorldDirection(this.audioCamDirScratch);
          this.sound.updateListener(
            cam.position,
            this.audioCamDirScratch.x,
            this.audioCamDirScratch.y,
            this.audioCamDirScratch.z,
            cam.up.x,
            cam.up.y,
            cam.up.z,
          );

          // Reuse zero-GC EngineVehicleCandidate slots for the nearest 7 engines
          this.audioVehiclesActiveScratch.length = 0;
          let vSlotCursor = 0;
          const pushAudioVehicle = (
            id: string,
            kind: EngineVehicleCandidate['kind'],
            x: number,
            y: number,
            z: number,
            speed: number,
            isPlayerControlled: boolean,
          ) => {
            let item = this.audioVehiclePoolScratch[vSlotCursor];
            if (!item) {
              item = { id, kind, x, y, z, speed, isPlayerControlled };
              this.audioVehiclePoolScratch[vSlotCursor] = item;
            } else {
              item.id = id;
              item.kind = kind;
              item.x = x;
              item.y = y;
              item.z = z;
              item.speed = speed;
              item.isPlayerControlled = isPlayerControlled;
            }
            vSlotCursor++;
            this.audioVehiclesActiveScratch.push(item);
          };

          const activeDriven = this.playerVehicles.getActiveVehicleInfo();
          if (activeDriven) {
            pushAudioVehicle(
              activeDriven.id,
              'player_car',
              activeDriven.position.x,
              activeDriven.position.y,
              activeDriven.position.z,
              activeDriven.speed,
              true,
            );
          }
          for (let i = 0; i < this.audioEmitterScratch.length; i++) {
            const em = this.audioEmitterScratch[i];
            pushAudioVehicle(
              `${em.kind}-${i}`,
              em.kind,
              em.x,
              em.y,
              em.z,
              em.speed,
              false,
            );
          }

          let nearestFire: { x: number; y: number; z: number; radius: number } | null = null;
          let nearestFireDistSq = 62 * 62;
          for (let i = 0; i < activeFiresSnapshot.length; i++) {
            const f = activeFiresSnapshot[i];
            const dSq =
              (f.x - cam.position.x) ** 2 +
              (f.y - cam.position.y) ** 2 +
              (f.z - cam.position.z) ** 2;
            if (dSq < nearestFireDistSq) {
              nearestFireDistSq = dSq;
              nearestFire = f;
            }
          }

          let inCombatNow = false;
          for (let i = 0; i < enemies.length; i++) {
            if (enemies[i].isAlive() && enemies[i].isActivelyHostile()) {
              inCombatNow = true;
              break;
            }
          }

          const indoorFlag =
            this.homeSystem.isPositionInsideHouse(pPos) ||
            this.cityShopSystem.isPositionInsideShop(pPos);
          const curRegion = this.atmosphere.getCurrentRegionId();
          const curDistrict = getSubDistrictAtPosition(pPos.x, pPos.z);
          this.sound.updateWorldAudio({
            dt,
            regionId: curRegion,
            districtId: curDistrict.id,
            isIndoors: indoorFlag,
            rainIntensity: this.atmosphere.getRainIntensity(),
            stormIntensity: this.atmosphere.getHurricaneIntensity(),
            nightFactor: phaseWeights.nightGlow,
            playerSpeedMs: this.playerController.velocity.length(),
            isPlayerFlying: this.playerController.isFlying(),
            isPlayerDriving: activeDriven !== null,
            inCombat: inCombatNow || this.emergencySystem.getTelemetry().wantedLevel > 0,
            nearbyNpcCount: this.pedestrians.getNearbyCount(pPos, 42),
            vehicles: this.audioVehiclesActiveScratch,
            nearestFire,
          });

          this.encounters.update(
            dt,
            pPos,
            this.playerController.health > 0,
            this.thirdPersonCam.camera,
            this.emergencySystem.getTelemetry().wantedLevel > 0,
          );
          const nowDefeated = this.encounters.getDefeatedCount();
          if (nowDefeated > this.lastDefeatedCount) {
            this.homeSystem.addCredits(
              (nowDefeated - this.lastDefeatedCount) * 2500,
              'Combat Bounty',
            );
            this.lastDefeatedCount = nowDefeated;
          }
          this.combat.update(dt, this.playerController, () => this.resetPlayer());
          if (this.emberLinkedEnemies.size > 0) {
            const alive = this.encounters.getAliveEnemies();
            for (const [eid, link] of Array.from(this.emberLinkedEnemies.entries())) {
              const host = alive.find((x) => x.id === eid);
              if (!host) {
                this.emberLinkedEnemies.delete(eid);
                continue;
              }
              link.remainingSec -= dt;
              link.fxTimer -= dt;
              if (link.fxTimer <= 0) {
                link.fxTimer = 0.22;
                this.particles.emitBurst(
                  host.position.clone().add(new THREE.Vector3(0, 1.35, 0)),
                  5,
                  link.variant === 'scorched' ? 0x991b1b : 0xc084fc,
                  3.2,
                  0.45,
                  1.5,
                  0.8,
                );
              }
              // Keep controlled enemy attacking its nearest ally
              link.attackTimer -= dt;
              if (link.attackTimer <= 0) {
                link.attackTimer = 1.05;
                let nearestAlly: (typeof alive)[number] | null = null;
                let bestD = 18;
                for (const other of alive) {
                  if (other.id === eid) continue;
                  const d = other.position.distanceTo(host.position);
                  if (d < bestD) {
                    bestD = d;
                    nearestAlly = other;
                  }
                }
                if (nearestAlly) {
                  const dirA = nearestAlly.position.clone().sub(host.position).normalize();
                  host.velocity.addScaledVector(dirA, 6.5);
                  nearestAlly.onDamage({
                    targetId: nearestAlly.id,
                    amount: link.variant === 'scorched' ? 32 : 26,
                    hitPoint: nearestAlly.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
                    direction: dirA,
                    sourceAbility: 'fire',
                    chainDepth: 0,
                  });
                }
              }
              host.staggerTimer = Math.max(host.staggerTimer, 0.25);
              if (link.remainingSec <= 0) {
                if (link.variant === 'scorched') {
                  // Scorched Ember Link explodes in damaging dark red flame!
                  const bp = host.position.clone().add(new THREE.Vector3(0, 1.0, 0));
                  this.particles.emitBurst(bp, 34, 0x991b1b, 12, 0.72, 2.0, 1.9);
                  this.sound.playHeavyChunkHit();
                  for (const target of alive) {
                    const dist = target.position.distanceTo(host.position);
                    if (dist <= link.explosionRadius) {
                      target.onDamage({
                        targetId: target.id,
                        amount: link.explosionDamage,
                        hitPoint: target.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
                        direction: new THREE.Vector3(0, 1, 0),
                        sourceAbility: 'fire',
                        chainDepth: 0,
                      });
                    }
                  }
                } else {
                  // Resonance releases target dazed & unharmed
                  host.staggerTimer = Math.max(host.staggerTimer, 2.2);
                }
                this.emberLinkedEnemies.delete(eid);
              }
            }
          }
          this.fireSystem.update(
            dt,
            this.thirdPersonCam.camera.position,
            dayFactor,
            this.atmosphere.getRainIntensity(),
          );
          this.explosionSystem.update(dt);
          this.particles.update(dt);

          const shake = this.combat.consumeCameraShake();
          if (shake > 0) {
            this.thirdPersonCam.addShake(shake);
          }

          let rideOverride: RideCameraOverride | undefined;
          if (activeRide && activeRideInfo) {
            const pose = activeRide.getSeatPose(
              activeRideInfo.cameraMode,
              this.seatPosScratch,
              this.seatLookScratch,
            );
            const ro = this.camRideOverrideScratch;
            ro.mode = activeRideInfo.cameraMode;
            ro.seatPos.copy(this.seatPosScratch);
            ro.lookDir.copy(this.seatLookScratch);
            ro.chaseDistance = pose.chaseDistance;
            ro.isUnderground = this.seatPosScratch.y < -0.5;
            if (this.playerVehicles.fillActiveVehicleCameraState(this.camVehicleStateScratch)) {
              const vs = this.camVehicleStateScratch;
              ro.isTransit = false;
              ro.vehicleClass = vs.kind as CameraVehicleClassKey;
              ro.headingYaw = vs.yaw;
              ro.velocity = vs.velocity;
              ro.speedMs = vs.speed;
              ro.steerNorm = vs.steerNorm;
              ro.isBoosting = vs.isBoosting;
              ro.isReversing = vs.isReversing;
              ro.isHandbrake = vs.isHandbrake;
              ro.bankRoll = vs.roll;
              ro.pitchSlope = vs.pitch;
              ro.upDotWorldUp = vs.upDotWorldUp;
              ro.vehicleLength = vs.length;
              ro.vehicleHeight = vs.height;
            } else {
              ro.isTransit = true;
              ro.vehicleClass =
                activeRideInfo.kind === 'train'
                  ? 'transit_train'
                  : activeRideInfo.kind === 'jet'
                    ? 'transit_jet'
                    : activeRideInfo.kind === 'helicopter'
                      ? 'transit_helicopter'
                      : 'transit_bus';
              ro.headingYaw = pose.vehicleYaw;
              ro.velocity = undefined;
              ro.speedMs = activeRideInfo.speedMs;
              ro.steerNorm = 0;
              ro.isBoosting = false;
              ro.isReversing = false;
              ro.isHandbrake = false;
              ro.bankRoll = 0;
              ro.pitchSlope = 0;
              ro.upDotWorldUp = 1;
              ro.vehicleLength = undefined;
              ro.vehicleHeight = undefined;
            }
            rideOverride = ro;
          }

          const state = this.playerController.getMovementState();
          const isIndoors =
            this.homeSystem.isPositionInsideHouse(pPos) ||
            this.cityShopSystem.isPositionInsideShop(pPos);
          const camCtx = this.camContextScratch;
          camCtx.playerYaw = this.playerController.facingYaw;
          camCtx.playerVelocity = this.playerController.velocity;
          camCtx.playerSpeedMs = this.playerController.velocity.length();
          camCtx.isFlying = this.playerController.isFlying();
          camCtx.isFastFlight = state === 'Fast Flight';
          camCtx.isHoverBraking =
            this.playerController.isFlying() && this.playerController.velocity.length() < 2.2;
          camCtx.flightBankRoll = this.playerController.getFlightBankRoll();
          camCtx.flightPitchSlope = this.playerController.getFlightPitchSlope();
          camCtx.isStealth = this.playerController.isCrouching();
          camCtx.isInsideLowCeiling = isIndoors;
          camCtx.overWater = this.playerController.position.y < 2.5 && getTerrainHeight(pPos.x, pPos.z) < 0.0;
          camCtx.hasForwardMoveInput = this.playerController.hasForwardMoveInput();

          this.thirdPersonCam.update(
            dt,
            this.playerController.position,
            state === 'Sprinting',
            state === 'Fast Flight',
            rideOverride,
            isIndoors,
            this.isCustomizeOpen
              ? { enabled: true, distance: this.customizeZoomDistance }
              : undefined,
            undefined,
            camCtx,
          );

          // Update pooled night glow halos, street pools, wet reflections, vehicle headlights & player visibility pool
          const pGroundY = getTerrainHeight(pPos.x, pPos.z);
          this.nightGlowPool.beginFrame(
            phaseWeights.nightGlow,
            this.thirdPersonCam.camera,
            pPos,
            pGroundY,
            isIndoors,
            rainWetness,
            districtNeonHex,
            blackoutFactor,
          );
          if (phaseWeights.nightGlow > 0.03 || rainWetness > 0.15) {
            this.roadNetwork.submitNightGlowAnchors(this.nightGlowPool);
            this.worldStream.submitNightGlowAnchors(this.nightGlowPool);
            this.cityAdditions.submitNightGlowAnchors(this.nightGlowPool);
            this.heroPromoBillboards.submitNightGlowAnchors(this.nightGlowPool);
            this.halcyonTower.submitNightGlow(this.nightGlowPool);
            this.stormDrains.submitNightGlow(this.nightGlowPool);
            this.act2Landmarks.submitNightGlowAnchors(this.nightGlowPool);
            this.openWorldActivities.submitNightGlowAnchors(this.nightGlowPool);
            this.interactiveWorld.submitNightGlowAnchors(this.nightGlowPool);
            this.cityMissionMarkers.submitNightGlowAnchors(this.nightGlowPool);
            this.encounters.submitNightGlowAnchors(this.nightGlowPool);
            this.cityRobots.submitNightGlowAnchors(this.nightGlowPool);
            const dynProps = this.dynamicObjects.getProps();
            for (let i = 0; i < dynProps.length; i++) {
              const dp = dynProps[i];
              if (
                dp.isDestroyed ||
                dp.isToppling ||
                !dp.emissiveMat?.userData.isStreetLamp ||
                dp.emissiveMat.userData.brokenByDamage
              ) {
                continue;
              }
              const rotY = dp.mesh.rotation.y;
              this.nightGlowPool.submitAnchor(
                dp.mesh.position.x + Math.sin(rotY) * 1.38,
                dp.mesh.position.y + 5.49,
                dp.mesh.position.z + Math.cos(rotY) * 1.38,
                dp.mesh.position.y,
                0xa8e8ff,
                5.0,
                9.0,
              );
            }
            this.traffic.submitNightGlowHeadlights(this.nightGlowPool);
            this.skyTraffic.submitNightGlowAnchors(this.nightGlowPool);
            this.marineTraffic.submitNightGlowAnchors(this.nightGlowPool);
            this.busSystem.submitNightGlowHeadlights(this.nightGlowPool);
            this.trainSystem.submitNightGlowHeadlights(this.nightGlowPool);
            this.playerVehicles.submitNightGlowHeadlights(this.nightGlowPool);
          }
          this.nightGlowPool.flush();

          this.dynamicObjects.updateVisibilityAndShadows(
            this.thirdPersonCam.camera,
            pPos,
            this.qualityConfig.propCullDistance,
            this.effectiveShadowsEnabled ? this.qualityConfig.propShadowDistance : 0,
          );

          this.updateShadowMapIfNeeded(dt, pPos);
          this.renderer.info.reset();
          if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.thirdPersonCam.camera);
          }
          this.lastDrawCalls = this.renderer.info.render.calls;

          this.mapCacheRefreshAccum += delta;
          if (this.mapCacheRefreshAccum >= 1.5 && !this.isMapOpen) {
            this.mapCacheRefreshAccum = 0;
            this.refreshMapCaches();
          }

          this.telemetryElapsed += delta;
          if (this.telemetryElapsed >= 0.1) {
            this.telemetryElapsed = 0;
            this.emitTelemetry();
          }
        }
        this.updateAdaptiveResolution(delta * 1000, dt);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    this.frameId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    this.unbindEvents();
    this.disposeActiveMission();

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    this.thirdPersonCam.disposeDebugHelpers();
    this.abilityManager.dispose();
    this.heroPowers.dispose();
    this.combat.dispose();
    this.emergencySystem.dispose();
    this.encounters.dispose();
    this.airportSystem.dispose();
    this.busSystem.dispose();
    this.trainSystem.dispose();
    this.railNetwork.dispose();
    this.playerVehicles.dispose();
    this.homeSystem.dispose();
    this.cityShopSystem.dispose();
    this.skyTraffic.dispose();
    this.marineTraffic.dispose();
    this.traffic.dispose();
    this.cityRobots.dispose();
    this.pedestrians.dispose();
    this.nightGlowPool.dispose();
    this.interiorLightPool.dispose();
    this.atmosphere.dispose();
    this.worldStream.dispose();
    this.cityMissionMarkers.dispose();
    this.cityAdditions.dispose();
    this.halcyonTower.dispose();
    this.stormDrains.dispose();
    this.lowellDistrict.dispose();
    this.heroPromoBillboards.dispose();
    this.act2Landmarks.dispose();
    this.halesHideout.dispose();
    this.openWorldActivities.dispose();
    this.interactiveWorld.dispose();
    this.roadNetwork.dispose();
    this.fireSystem.dispose();
    this.explosionSystem.dispose();
    this.sound.dispose();
    this.particles.dispose();
    this.playerCharacter.dispose();
    this.city.dispose();
    this.sharedNpcAssetPool.dispose();
    this.materialLib.dispose();
    this.disposeComposer();
    this.textures.dispose();
    this.envRT.dispose();
    this.timer.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
