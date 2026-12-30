import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { AbilityManager } from './abilities/AbilityManager';
import { AbilityContext } from './abilities/AbilityTypes';
import { resolveFusion } from './abilities/FusionRegistry';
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
import { ALL_MOVE_IDS, moveUnlocks } from './combat/CombatEvents';
import { CombatSystem } from './combat/CombatSystem';
import { EmberRebirthSystem } from './combat/EmberRebirthSystem';
import { StartingKitSystem } from './combat/StartingKitSystem';
import { SungazeSystem, SungazeWeakPointHint } from './combat/SungazeSystem';
import { BALANCE } from './config/BalanceConfig';
import {
  TRAINING_YARD_SPAWN,
  TrainingYardBuilder,
  TrainingYardHandle,
} from './world/TrainingYardBuilder';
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
import { Mission6PartAController } from './mission/Mission6PartAController';
import { Mission6PartBController } from './mission/Mission6PartBController';
import { MISSION6B_LINES } from './mission/Mission6PartBContent';
import { Mission5PartBController } from './mission/Mission5PartBController';
import { SPIRE_BOUNDS } from './mission/ServerSpireBuilder';
import {
  addEmbersToSave,
  addVaultFragmentInSave,
  collectKillaFileInSave,
  DEFAULT_UPGRADES,
  ensureStorySave,
  getSparedAllies,
  getUpgradeMultipliers,
  HeroChoiceOutcome,
  incrementMarkSightingsInSave,
  loadStorySave,
  loadStorySaveCached,
  markConfessionShownInSave,
  markHideoutVisitedInSave,
  markIgniteLearnedInSave,
  markEmberTutorialSeenInSave,
  Mission1SavedStats,
  purchaseUpgradeInSave,
  markBroadcastWatchedInSave,
  markGenomeStrandWokenInSave,
  markResidentMetInSave,
  recordBossDefeatInSave,
  recordVaultLogInSave,
  resetTutorialPromptsInSave,
  setAllVaultLogsInSave,
  setAshedKindlingDropInSave,
  setBossOrderInSave,
  setEmilyNestScarInSave,
  setEquippedLoadoutSlotInSave,
  setFilesRevealedInSave,
  setHaleConfessionInSave,
  setHeroChoiceInSave,
  setHollowCityPassphraseBonusInSave,
  setLocationFlagInSave,
  setNestDayCyclePausedInSave,
  setNestTimeOfDayInSave,
  recordVaultPodInspectedInSave,
  setObservationRoomToneInSave,
  setPersonalPodToneInSave,
  setRosaStateInSave,
  setShowTutorialPromptsInSave,
  setToneCountsInSave,
  setVaultFlagInSave,
  setVaultFlashlightInSave,
  setVesselRevealedInSave,
  setHollowCalmedInSave,
  setMemoriesExplainedInSave,
  setHaleReturnToneInSave,
  markHalePostVaultFirstVisitInSave,
  completeMission7InSave,
  completeMission8InSave,
  setLoadoutOverflowShownInSave,
  setMarkOutcomeInSave,
  setMarkSightingsDisabledInSave,
  setBlackoutCompletedInSave,
  setDriftIslandReachedInSave,
  startNewStorySave,
  StoryCheckpointId,
  toggleAct2MissionCompleteInSave,
  toggleVaultFragmentInSave,
  unlockAllNestSpacesInSave,
  updateStoryCheckpoint,
  updateVaultProgressInSave,
} from './mission/StorySave';
import {
  VAULT_OBSERVATION_CHOICE,
} from './mission/Mission7PartAContent';
import {
  VAULT_ALL_AUDIO_LOGS,
  VAULT_PERSONAL_POD_CHOICE,
} from './mission/Mission7PartBContent';
import {
  HALE_RETURN_CHOICE,
  HALE_ROOFTOP_MARK_LINE,
} from './mission/Mission7PartCContent';
import { buildRooftopMarkFigure } from './world/HollowBossBuilder';
import { Mission8Controller, Mission8Phase } from './mission/Mission8Controller';
import {
  MISSION_8_NEWS_TICKER,
  MISSION_8_UNLOCK_STANDARD_ABSORB,
  MISSION_8_UNLOCK_STANDARD_SPARE,
} from './mission/Mission8Content';
import {
  TheVaultController,
  VAULT_ORIGIN,
  VaultSkeletonRoomId,
  VaultSublevelJumpId,
} from './world/TheVaultBuilder';
import { VaultDiscardEntity } from './world/VaultDiscardEntity';
import { CampusAnnexBuilder } from './world/CampusAnnexBuilder';
import { ServiceAnnexController } from './world/ServiceAnnexBuilder';
import { ArenaServiceTunnelController } from './world/ArenaServiceTunnelBuilder';
import {
  formatNestClock,
  getAvailableNestBroadcasts,
  getNestDayPhase,
  NEST_CONFESSION_CHOICE,
} from './mission/NestContent';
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
  BossOrderEntry,
  CharacterExpression,
  CameraComfortSettings,
  CameraDebugTelemetry,
  CharacterQualityLevel,
  DataNodeSummary,
  DestructionLevel,
  DialogueChoiceState,
  DialogueLineState,
  DialogueTone,
  DistrictBannerState,
  EmoteId,
  GameMode,
  GraphicsQualityPreference,
  HaleConfessionChoice,
  HeroId,
  HeroPowerId,
  HideoutStationId,
  MinimapBuildingRect,
  Mission3CompleteStats,
  Mission4CompleteStats,
  Mission5CompleteStats,
  Mission4FightLocationId,
  MissionTelemetry,
  MobileControlSettings,
  NestTelemetry,
  NightModeOverride,
  PlayerCustomization,
  PlayerTelemetry,
  ShadowsOverride,
  ToneCounts,
  TransitTelemetry,
  UpgradeId,
  VaultDiscardKind,
  VaultFragmentId,
  WeatherOverride,
  WorldDiscoveryState,
} from './types';
import { getCanonDistrictAtPosition } from './mission/BossOrderSystem';
import { MarkSightingSystem } from './world/MarkSightingSystem';
import { getWorldDistrictAt } from './world/WorldPlan';
import { WorldLandmarkSilhouettes } from './world/WorldLandmarkSilhouettes';
import { WorldPlanOverlay } from './world/WorldPlanOverlay';
import { runWorldValidator, WorldValidationReport } from './world/WorldValidator';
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
import { CollisionDebugRenderer } from './physics/CollisionDebugRenderer';
import {
  auditPermanentLandmarks,
  LandmarkAuditItem,
} from './world/LandmarkCollisionAudit';
import type { SkywayValidationReport } from './world/SkywayRoute';
import {
  MeridianSkywayBuilder,
  SKYWAY_BRIDGE_T_END,
} from './world/MeridianSkywayBuilder';
import { MeridianBaySystem, MeridianBayUpdateResult } from './world/MeridianBaySystem';
import { isPointInMeridianBayWater } from './world/WaterPlan';
import { getTerrainHeight, WATER_SURFACE_Y } from './world/TerrainHeight';
import { DISCOVERY_LOCATIONS, getRegionAtPosition } from './world/WorldRegions';
import { WorldStreamManager } from './world/WorldStreamManager';

export interface EngineCallbacks {
  onTelemetry: (telemetry: PlayerTelemetry) => void;
  onCustomizeZoomChange?: (distance: number) => void;
  onHideoutStationOpen?: (
    station: 'mission_board' | 'upgrade_station' | 'files_terminal' | 'genome_map' | 'news_terminal',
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
  private mission6PartA: Mission6PartAController | null = null;
  private mission6PartB: Mission6PartBController | null = null;
  private mission6LastCheckpoint: StoryCheckpointId = 'mission6_part_b_boss';
  private afterburnTimer = 0;
  private afterburnTrailTimer = 0;
  private stoppedClockTimer = 0;
  private stoppedClockStoredHits: {
    target: { id: string; position: THREE.Vector3; isAlive: () => boolean; onDamage: (ev: { targetId: string; amount: number; hitPoint: THREE.Vector3; direction: THREE.Vector3; sourceAbility: 'fire'; chainDepth: number }) => void };
    amount: number;
    point: THREE.Vector3;
    orb: THREE.Mesh;
  }[] = [];
  private stoppedClockOrbGeo: THREE.SphereGeometry | null = null;
  private stoppedClockOrbMat: THREE.MeshBasicMaterial | null = null;
  private bridgeReopenTimer = 0;
  private sonicBoomTutorialShown = false;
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
  private readonly meridianSkyway: MeridianSkywayBuilder;
  private readonly collisionDebug: CollisionDebugRenderer;
  private readonly worldSilhouettes: WorldLandmarkSilhouettes;
  private readonly worldPlanOverlay: WorldPlanOverlay;
  private worldValidatorReport: WorldValidationReport | null = null;
  private skywayValidatorReport: SkywayValidationReport | null = null;
  private skywayAuditResults: LandmarkAuditItem[] = [];
  private skywayFallTest: {
    active: boolean;
    startY: number;
    timer: number;
    minDeckY: number;
  } | null = null;
  private skywayFallTestResult: string | null = null;
  private readonly _skywayKnockScratch = new THREE.Vector3();
  private readonly skywayTrafficCallbacks = {
    onDamagePlayer: (amount: number, knockDir: THREE.Vector3): void => {
      this._skywayKnockScratch.copy(knockDir).multiplyScalar(14);
      this._skywayKnockScratch.y = Math.max(4.5, this._skywayKnockScratch.y);
      this.combat.damagePlayer(amount, this.playerController, this._skywayKnockScratch);
    },
    onBouncePlayer: (knockDir: THREE.Vector3, strength: number): void => {
      this.playerController.velocity.addScaledVector(knockDir, strength);
      this.playerController.velocity.y = Math.max(this.playerController.velocity.y, 6.0);
    },
    onThrownVehicleHit: (pos: THREE.Vector3, radius: number, damage: number): void => {
      this.particles.emitBurst(pos, 14, 0xff8a30, 8.5, 0.45, 9.0, 1.5);
      const distToPlayer = this.playerController.position.distanceTo(pos);
      this.sound.playExplosionAt(distToPlayer, damage >= 120 ? 'large' : 'medium', pos);
      if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
        this.mission6PartA.handlePlayerImpact(pos, radius + 1.0, damage);
      }
      const enemies = this.getActiveHostileEnemies();
      const rSq = (radius + 1.5) * (radius + 1.5);
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.isAlive()) continue;
        if (e.position.distanceToSquared(pos) <= rSq) {
          e.applySungazeHit(damage, 35, true, 0.65);
        }
      }
    },
  };
  private readonly act2Landmarks: Act2CityLandmarks;
  private readonly campusAnnex: CampusAnnexBuilder;
  private readonly meridianBay: MeridianBaySystem;
  private bayBreath: number = BALANCE.bay.swimming.maxBreath;
  private bayGasping = false;
  private bayInfiniteBreath = false;
  private bayFogGateOverride: boolean | null = null;
  private bayFireFizzleTimer = 0;
  private bayBubbleAccum = 0;
  private baySplashAccum = 0;
  private bayFogHintCooldown = 0;
  private bayLastResult: MeridianBayUpdateResult = {
    fogPushX: 0,
    fogPushZ: 0,
    fogPushRatio: 0,
    insideDriftIsland: false,
    nearLighthouseLamp: false,
    nearestDiveSiteLabel: null,
    hideSpotKind: null,
    patrolDetectRatio: 0,
    patrolAlertState: 'patrol',
    patrolActiveCount: 0,
    sonarPingFlash: 0,
    bayChunksLoaded: 0,
  };
  private serviceAnnex: ServiceAnnexController | null = null;
  private arenaTunnel: ArenaServiceTunnelController | null = null;
  private devSealedDoorsUnlocked = false;
  private activeAnnexTriggerPrompt: string | null = null;
  private halesHideout: HalesHideoutController | null = null;
  private theVault: TheVaultController | null = null;
  private vaultObservationChoiceOpen = false;
  private vaultPersonalPodChoiceOpen = false;
  private vaultHaleReturnChoiceOpen = false;
  private rooftopEndingActive = false;
  private rooftopEndingStage: 'mark' | 'summary' | 'm8_title' | 'tbc' = 'mark';
  private rooftopEndingTimer = 0;
  private rooftopThunderTimer = 0;
  private rooftopMarkObj: { group: THREE.Group; capePivot: THREE.Group; dispose: () => void } | null = null;
  private vaultReturnCityPos: { x: number; y: number; z: number; yaw: number } = { x: -20.5, y: 0.35, z: -165, yaw: -Math.PI * 0.5 };
  private vaultNoiseForceShow = false;
  private vaultElapsedSeconds = 0;
  private vaultLastFlightAllowed = false;
  private vaultLastSpaceTapMs = 0;
  private readonly trainingYardDiscards: VaultDiscardEntity[] = [];
  private confessionChoiceOpen = false;
  private nestReturnCityPos: { x: number; y: number; z: number; yaw: number } = { x: -88.5, y: 0.25, z: 56, yaw: Math.PI * 0.5 };
  private readonly openWorldActivities: OpenWorldActivities;
  private readonly nearbyBuildingsScratch: MinimapBuildingRect[] = [];
  private dialogueAudioAdapter?: DialogueAudioAdapter;
  private keyEHeld = false;
  private keyQHeld = false;
  private keyGHeld = false;
  private quickWheelOpen = false;
  private quickWheelSelectedSlot = 1;
  private devFusionsEnabled = false;
  private lastSlotPress: { powerId: HeroPowerId; timeMs: number } | null = null;
  private ashedOverlayTimer = 0;
  private ashedTickerText: string | null = null;
  private ashedTickerTimer = 0;
  private fusionBannerText: string | null = null;
  private fusionBannerTimer = 0;
  private callInBannerText: string | null = null;
  private callInBannerTimer = 0;
  private tutorialToastText: string | null = null;
  private tutorialToastTimer = 0;
  private readonly emberRebirth: EmberRebirthSystem;
  private readonly startingKit: StartingKitSystem;
  public readonly sungaze: SungazeSystem;
  private daybreakCamTimer = 0;
  private readonly daybreakCamPos = new THREE.Vector3();
  private readonly daybreakCamLook = new THREE.Vector3();
  private readonly _sgRightScratch = new THREE.Vector3();
  private readonly trainingYard: TrainingYardHandle;
  private readonly _aimScratch = new THREE.Vector3();
  private readonly _projScratch = new THREE.Vector3();
  private readonly _heatMarkersScratch: {
    id: string;
    kind: 'weak_point' | 'hidden_enemy' | 'danger_person' | 'drone_trail';
    screenX: number;
    screenY: number;
    label?: string;
  }[] = [];
  private powerUnlockBannerTimer = 0;
  private powerUnlockBannerText: string | null = null;
  private touchHoldInteract = false;
  private lastSpaceTapMs = 0;
  private isHideoutOverlayOpen = false;
  private basePunchDamageMult = 1.0;
  private baseMaxHealth = 100;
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
  private readonly markSightings: MarkSightingSystem;
  private activeDistrictId: string | null = null;
  private districtBannerState: DistrictBannerState | null = null;
  private districtBannerTimer = 0;
  private confessionComingSoonOpen = false;
  private vaultComingSoonOpen = false;
  private mission8: Mission8Controller | null = null;
  private stratAir: number = BALANCE.stratosphere.maxAir;
  private stratThinAirEnabled = true;
  private stratShowAirDebug = false;
  private loadoutOverflowOpen = false;
  private m8TimeScale = 1.0;
  private m8Boost = false;
  private readonly _m8WindScratch = new THREE.Vector3();
  private mission8ChoiceActive: DialogueChoiceState | null = null;
  private mission8OpeningLine: DialogueLineState | null = null;
  private mission8OpeningLineTimer = 0;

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
    this.meridianSkyway = new MeridianSkywayBuilder(this.scene, this.collisionWorld);
    this.campusAnnex = new CampusAnnexBuilder(this.scene, this.collisionWorld);
    this.meridianBay = new MeridianBaySystem(this.scene, this.collisionWorld);
    this.act2Landmarks = new Act2CityLandmarks(this.scene, this.collisionWorld);
    this.markSightings = new MarkSightingSystem(this.scene, () => {
      const s = loadStorySaveCached();
      if (s?.markSightingsDisabled) return;
      incrementMarkSightingsInSave();
      this.cachedAct2Telemetry = null;
    });
    this.mission8 = new Mission8Controller(this.scene, this.particles, this.sound, {
      onPlayLine: (line, dur) => {
        this.mission8OpeningLine = line;
        this.mission8OpeningLineTimer = dur ?? 4.2;
      },
      onShowChoice: (choice) => {
        this.mission8ChoiceActive = choice;
        if (choice && document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
      },
      onDamagePlayer: (amount, dir, knockback) => {
        if (this.combat.isGuarding() && this.mission8?.onPlayerParryAttempt()) {
          return;
        }
        const kb = dir.clone().multiplyScalar(Math.max(0, knockback * 0.45));
        this.combat.damagePlayer(amount, this.playerController, kb);
        this.thirdPersonCam.addShake(0.32);
      },
      onSetTimeScale: (scale) => {
        this.m8TimeScale = scale;
      },
      onTeleportPlayer: (pos) => {
        this.playerController.teleportTo(pos.x, pos.y, pos.z, this.playerController.facingYaw);
      },
      onPhaseChange: (phase) => {
        this.sungaze.setDaybreakLocked(phase === 'phase3');
        this.emitTelemetry();
      },
      onMissionResolved: (choice, stats) => {
        const updated = completeMission8InSave(choice, stats);
        const overflow = this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
        this.emberRebirth.syncAbsorbedHeroCount(this.heroPowers.getAbsorbedCount());
        if (overflow && !updated.loadoutOverflowShown) {
          this.loadoutOverflowOpen = true;
          setLoadoutOverflowShownInSave(true);
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
        }
        this.halesHideout?.setMarkOutcome(choice, updated.markWoundStage);
        this.halesHideout?.syncGenomeHelix(updated.choices.heroes, updated.wokenGenomeStrands);
        this.interactiveWorld.showBanner(
          choice === 'spared' ? MISSION_8_UNLOCK_STANDARD_SPARE : MISSION_8_UNLOCK_STANDARD_ABSORB,
          4.2,
        );
        this.sungaze.setDaybreakLocked(false);
        this.cachedAct2Telemetry = null;
        this.emitTelemetry();
      },
      onShowBanner: (text) => {
        this.interactiveWorld.showBanner(text, 2.8);
      },
      onPlayLightning: () => {
        this.sound.playThunder();
        this.thirdPersonCam.addShake(0.35);
      },
      onTriggerStorm: (active) => {
        this.atmosphere.setMissionStormMode(active);
        this.atmosphere.setLocalRooftopRain(active);
      },
      onCheckpoint: () => {
        this.cachedAct2Telemetry = null;
      },
    });
    // Lazy-loaded on enter: THE NEST is NOT constructed until entered and is fully disposed on exit!
    this.emberRebirth = new EmberRebirthSystem();
    this.emberRebirth.onOneSegmentTutorial = () => {
      markEmberTutorialSeenInSave('oneSegment');
      this.showTutorialToast('EMBER GAUGE: Combat & rescues charge Rebirth. Fill all segments to revive.');
    };
    this.emberRebirth.onFullGaugeTutorial = () => {
      markEmberTutorialSeenInSave('fullGauge');
      this.showTutorialToast('EMBER GAUGE FULL: Rebirth is ready.');
    };
    this.emberRebirth.onBurnoutEnded = () => {
      this.playerCharacter.setBurnoutState(false, this.atmosphere.getElapsedTime());
      this.playerController.setMaxHealth(this.baseMaxHealth);
      this.showTutorialToast('BURNOUT ENDED: Max health restored.');
    };
    this.heroPowers = new HeroPowerSystem(this.scene);
    const bootSave = loadStorySave();
    if (bootSave) {
      this.heroPowers.syncChoices(bootSave.choices.heroes, bootSave.equippedLoadout);
      this.emberRebirth.visible = Boolean(bootSave.rebirthUnlocked);
      this.emberRebirth.seenOneSegment = Boolean(bootSave.emberTutorials?.oneSegment);
      this.emberRebirth.seenFullGauge = Boolean(bootSave.emberTutorials?.fullGauge);
      this.emberRebirth.syncAbsorbedHeroCount(this.heroPowers.getAbsorbedCount());
      if (bootSave.ashedKindlingDrop && bootSave.ashedKindlingDrop.amount > 0) {
        this.emberRebirth.setAshedDrop(
          bootSave.ashedKindlingDrop.x,
          bootSave.ashedKindlingDrop.y,
          bootSave.ashedKindlingDrop.z,
          bootSave.ashedKindlingDrop.amount,
        );
      }
      const blinkDone = bootSave.act2Completed.includes('blinkstorm');
      const hollowDone = bootSave.act2Completed.includes('hollow_city');
      const zeroDone = bootSave.act2Completed.includes('zero_second');
      const deadAirDone = bootSave.act2Completed.includes('dead_air');
      this.act2Landmarks.setKlaxonDefeated(deadAirDone);
      this.act2Landmarks.setTempoDefeated(
        zeroDone,
        bootSave.skywayBridgeStatus === 'reopened',
      );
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
    this.playerController.skywaySafetyNet = (pos, prevY, vel) => {
      if (
        this.gameMode === 'mission6_part_b' &&
        this.mission6PartB?.isSafetyNetDisabled()
      ) {
        return false;
      }
      return this.meridianSkyway.safetyNetCheck(pos, prevY, vel);
    };

    this.collisionDebug = new CollisionDebugRenderer(this.scene);
    this.worldSilhouettes = new WorldLandmarkSilhouettes(this.scene);
    this.worldPlanOverlay = new WorldPlanOverlay(this.scene);
    this.skywayValidatorReport = this.meridianSkyway.validateAndClearCorridor(true);
    this.skywayAuditResults = auditPermanentLandmarks(this.collisionWorld);
    this.worldValidatorReport = runWorldValidator(this.collisionWorld);
    if (this.worldValidatorReport.issues.length > 0) {
      console.info('[WorldValidator] Startup findings:', this.worldValidatorReport.issues);
    }
    if (this.skywayValidatorReport.corridorViolationCount > 0 || this.skywayValidatorReport.disconnectedCount > 0) {
      console.info(
        `[SkywayValidator] Startup auto-repair: disconnected=${this.skywayValidatorReport.disconnectedCount}, corridorViolations=${this.skywayValidatorReport.corridorViolationCount}`,
      );
    }
    const landmarkIssues = this.skywayAuditResults.filter((a) => a.thinDecks > 0 || a.overlaps > 0);
    if (landmarkIssues.length > 0) {
      console.info('[LandmarkAudit] Findings:', landmarkIssues);
    }

    this.combat = new CombatSystem(
      this.scene,
      this.collisionWorld,
      this.particles,
      this.disturbances,
      this.sound,
    );
    this.startingKit = new StartingKitSystem(
      this.scene,
      this.collisionWorld,
      this.particles,
      this.sound,
    );
    this.combat.startingKit = this.startingKit;
    this.combat.onAttackHitsCivilian = (pos, radius) => {
      if (this.gameMode === 'mission5_part_a' && this.mission5PartA) {
        const hit = this.mission5PartA.stealth.checkPlayerAttackHitsCivilian(pos, radius);
        if (hit) {
          this.mission5PartA.applyPlayerAttackAt(pos, radius, 0);
          return true;
        }
      }
      return false;
    };
    this.combat.onQuakeStunDrones = (pos, radius) => {
      if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
        const maxDistSq = (radius + 2.5) * (radius + 2.5);
        for (const d of this.mission6PartA.hunterDrones.drones) {
          if (d.dead || d.falling) continue;
          if (d.position.distanceToSquared(pos) <= maxDistSq) {
            d.staggerTimer = Math.max(d.staggerTimer, 2.2);
            d.lockTimer = 0;
          }
        }
      }
    };
    this.startingKit.onAttackHitsCivilian = this.combat.onAttackHitsCivilian;
    this.startingKit.onDamageHunterDrones = (pos, radius, damage) => {
      if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
        this.mission6PartA.handlePlayerImpact(pos, radius + 1.2, damage);
        return true;
      }
      if (this.gameMode === 'mission6_part_b' && this.mission6PartB) {
        this.mission6PartB.handlePlayerImpact(pos, radius + 1.2, damage);
        return true;
      }
      if (this.gameMode === 'mission8' && this.mission8?.active) {
        this.mission8.recordPlayerMove('kit_attack');
        this.mission8.damageMark(damage, pos);
        return true;
      }
      return false;
    };
    this.startingKit.onDamageExtraTarget = (pos, radius, damage) =>
      this.cityShopSystem.applyDamageAt(pos, radius, damage);
    this.playerController.onDiveLanded = () => {
      this.combat.diveCharged = true;
      this.sound.playLandThud(14);
      this.startingKit.spawnShockRing(this.playerController.position, 0xff8c1a, 0.5, 4.0, 0.3);
    };
    this.playerController.onWingRoll = () => {
      this.particles.emitBurst(this.playerController.position, 8, 0xff8c1a, 4.2, 0.25, 0, 0);
    };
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
    this.combat.onMeleeStrikeAt = (pos, radius, dmg) => {
      let hit = this.cityShopSystem.applyDamageAt(pos, radius, dmg);
      if (this.gameMode === 'mission7_part_a' && this.theVault) {
        const isHeavy = this.combat.diveCharged || dmg >= 42;
        if (this.theVault.hitDiscardsNear(pos, radius, dmg, isHeavy)) hit = true;
        if (isHeavy) {
          if (this.theVault.tryBreakWeakWall(pos, radius + 1.5)) hit = true;
        }
      }
      if (this.gameMode === 'training_yard' && this.trainingYardDiscards.length > 0) {
        const isHeavy = this.combat.diveCharged || dmg >= 42;
        for (const d of this.trainingYardDiscards) {
          if (d.position.distanceTo(pos) <= radius + 1.0) {
            d.applyDamage(dmg, isHeavy);
            hit = true;
          }
        }
      }
      return hit;
    };

    this.sungaze = new SungazeSystem(
      this.scene,
      this.collisionWorld,
      this.particles,
      this.sound,
      {
        getEyeOrigins: (outLeft, outRight) => {
          this.playerCharacter.getEyeWorldPositions(outLeft, outRight);
        },
        getAimRay: (outOrigin, outDir) => {
          outOrigin.copy(this.thirdPersonCam.camera.position);
          this.thirdPersonCam.camera.getWorldDirection(outDir).normalize();
        },
        isFlying: () => this.playerController.isFlying(),
        getDaybreakBlockedReason: () => {
          if (this.gameMode === 'mission1_part_a') return 'Blocked inside KILLA Tower labs';
          if (this.gameMode === 'mission2_part_a') return 'Blocked inside KILLA Tower spire';
          if (this.gameMode === 'hales_hideout') return 'Blocked underground in THE NEST';
          if (this.gameMode === 'mission7_part_a') return 'Daybreak disabled inside THE VAULT';
          if (
            this.gameMode === 'open_world' &&
            this.stormDrains.isInsideTunnel(this.playerController.position)
          ) {
            return 'Blocked inside underground tunnel';
          }
          if (this.gameMode === 'mission1_part_b' && this.playerController.position.y < 14) {
            return 'Fly higher into open Atrium airspace';
          }
          if (this.gameMode === 'mission4_part_a' && this.playerController.position.y < 3.5) {
            return 'Blocked inside enclosed transit car';
          }
          if (this.gameMode === 'mission6_part_b') {
            return 'Daybreak disabled during TEMPO duel';
          }
          return null;
        },
        isOutdoorsForDaybreak: () => {
          const p = this.playerController.position;
          if (!this.playerController.isFlying()) return false;
          if (
            this.gameMode === 'mission1_part_a' ||
            this.gameMode === 'mission2_part_a' ||
            this.gameMode === 'hales_hideout' ||
            this.gameMode === 'mission7_part_a' ||
            this.gameMode === 'mission6_part_b'
          ) {
            return false;
          }
          if (this.gameMode === 'open_world' && this.stormDrains.isInsideTunnel(p)) {
            return false;
          }
          const gY =
            this.gameMode === 'training_yard' || this.gameMode === 'mission1_part_b'
              ? 0
              : getTerrainHeight(p.x, p.z);
          return p.y - gY >= BALANCE.sungaze.daybreakMinAirborneY;
        },
        isBurnoutActive: () => this.emberRebirth.burnoutActive,
        isFlareTimeActive: () => this.emberRebirth.flareTimeRemaining > 0,
        isHeatSightActive: () => this.startingKit.heatSightActive,
        getGroundYAt: (x, z) =>
          this.gameMode === 'training_yard' || this.gameMode === 'mission1_part_b'
            ? 0
            : getTerrainHeight(x, z),
        getWeakPointHints: (out: SungazeWeakPointHint[]) => {
          const enemies = this.getActiveHostileEnemies();
          for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (!e.isAlive() || e.isHeld) continue;
            out.push({
              id: e.id,
              position: new THREE.Vector3(
                e.position.x + e.weakPointOffset.x,
                e.position.y + e.weakPointOffset.y,
                e.position.z + e.weakPointOffset.z,
              ),
            });
          }
          if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
            for (const d of this.mission6PartA.hunterDrones.drones) {
              if (d.dead || d.falling) continue;
              out.push({ id: d.id, position: d.position });
            }
          }
        },
        isCivilianBlockingLine: (start, end, safetyRadius) => {
          if (this.gameMode === 'mission5_part_a' && this.mission5PartA) {
            // In Lowell District: cuts beam off cleanly — NOT a fail state or hostage harm!
            return this.mission5PartA.stealth.isCivilianBlockingLine(start, end, safetyRadius);
          }
          if (this.gameMode === 'open_world') {
            return this.pedestrians.isPedestrianBlockingLine(start, end, safetyRadius);
          }
          if (this.gameMode === 'training_yard') {
            const abx = end.x - start.x;
            const aby = end.y - start.y;
            const abz = end.z - start.z;
            const lenSq = abx * abx + aby * aby + abz * abz;
            if (lenSq < 1e-4) return false;
            const radSq = (safetyRadius + 0.55) * (safetyRadius + 0.55);
            const civs = this.trainingYard.civilianPositions;
            for (let i = 0; i < civs.length; i++) {
              const p = civs[i];
              const cy = p.y + 1.0;
              const t = Math.max(
                0,
                Math.min(1, ((p.x - start.x) * abx + (cy - start.y) * aby + (p.z - start.z) * abz) / lenSq),
              );
              const dx = p.x - (start.x + abx * t);
              const dy = cy - (start.y + aby * t);
              const dz = p.z - (start.z + abz * t);
              if (dx * dx + dy * dy + dz * dz <= radSq) return true;
            }
          }
          return false;
        },
        onBeamHitEnemies: (ctx) => {
          let hitAny = false;
          const isPin = ctx.form === 'pinpoint';
          const isDb = ctx.form === 'daybreak';
          const baseDmg = isDb
            ? BALANCE.sungaze.daybreak.damage
            : isPin
              ? BALANCE.sungaze.pinpoint.damage
              : BALANCE.sungaze.sunbeam.dps * ctx.dt;
          const armorMelt = isDb
            ? 999
            : isPin
              ? 0
              : BALANCE.sungaze.sunbeam.armorMeltPerSec * ctx.dt;
          const stagger = isDb
            ? BALANCE.sungaze.daybreak.staggerSec
            : isPin
              ? BALANCE.sungaze.pinpoint.staggerSec
              : BALANCE.sungaze.sunbeam.staggerSec;
          const hitRad = isDb ? BALANCE.sungaze.daybreak.bandRadius : 1.35;
          const abx = ctx.endPoint.x - ctx.origin.x;
          const aby = ctx.endPoint.y - ctx.origin.y;
          const abz = ctx.endPoint.z - ctx.origin.z;
          const lenSq = Math.max(0.0001, abx * abx + aby * aby + abz * abz);

          const enemies = this.getActiveHostileEnemies();
          for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (!e.isAlive() || e.isHeld) continue;
            // Mark (Mission 2A): tiny stagger only, never opens him up, HP floor >= 75%
            if (this.gameMode === 'mission2_part_a' && this.mission2PartA && e === this.mission2PartA.getBossEnemyTarget()) {
              const cx = e.position.x;
              const cy = e.position.y + 1.0;
              const cz = e.position.z;
              const t = Math.max(0, Math.min(1, ((cx - ctx.origin.x) * abx + (cy - ctx.origin.y) * aby + (cz - ctx.origin.z) * abz) / lenSq));
              const d = Math.hypot(cx - (ctx.origin.x + abx * t), cy - (ctx.origin.y + aby * t), cz - (ctx.origin.z + abz * t));
              if (d <= hitRad + 1.1) {
                this.mission2PartA.applySungazeHit(baseDmg);
                hitAny = true;
              }
              continue;
            }
            const cx = e.position.x;
            const cy = e.position.y + e.stats.height * 0.55;
            const cz = e.position.z;
            const t = Math.max(0, Math.min(1, ((cx - ctx.origin.x) * abx + (cy - ctx.origin.y) * aby + (cz - ctx.origin.z) * abz) / lenSq));
            const d = Math.hypot(cx - (ctx.origin.x + abx * t), cy - (ctx.origin.y + aby * t), cz - (ctx.origin.z + abz * t));
            if (d <= hitRad + e.stats.radius) {
              const wpBonus =
                ctx.snappedWeakPointId && ctx.snappedWeakPointId === e.id
                  ? BALANCE.sungaze.pinpoint.weakPointBonusMult
                  : 1.0;
              e.applySungazeHit(baseDmg * wpBonus, armorMelt, isDb, stagger);
              hitAny = true;
            }
          }

          // Hunter Drones (Mission 6A): Sunbeam does NOT break shields; Daybreak does!
          if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
            const droneRes = this.mission6PartA.hunterDrones.handleSungazeHit(
              ctx.origin,
              ctx.direction,
              ctx.endPoint,
              ctx.form,
              baseDmg,
              BALANCE.sungaze.sunbeam.droneWeakPointMult,
            );
            if (droneRes.hitAny) hitAny = true;
          }

          // TEMPO (Mission 6B): Sungaze hangs light lines, Sunbeam brief stun, Pinpoint cuts cables
          if (this.gameMode === 'mission6_part_b' && this.mission6PartB) {
            if (
              this.mission6PartB.handleSungazeHit(
                ctx.form,
                ctx.endPoint,
                ctx.origin,
                ctx.dt,
              )
            ) {
              hitAny = true;
            }
          }

          // THE VAULT (Mission 7 Part A): Pinpoint melts keypad locks; beams knock out Discards non-lethally
          if (this.gameMode === 'mission7_part_a' && this.theVault) {
            if (isPin && this.theVault.handlePinpointHit(ctx.endPoint)) {
              hitAny = true;
            }
            if (this.theVault.hitDiscardsNear(ctx.endPoint, isDb ? 3.5 : 1.35, baseDmg * 0.7, isDb)) {
              hitAny = true;
            }
          }

          if (this.gameMode === 'open_world' && (isPin || isDb)) {
            this.cityShopSystem.applyDamageAt(ctx.endPoint, isDb ? 5.5 : 1.5, baseDmg * 0.6);
          }
          return hitAny;
        },
        onSparkTargetHit: (point, radius) => {
          if (this.gameMode === 'mission7_part_a' && this.theVault) {
            if (this.theVault.handleSparkBurstHit(point)) return true;
          }
          return this.startingKit.triggerSparkTargetsAt(point, radius);
        },
        onTriggerDaybreakCinematics: (origin, dir, slowMoSec) => {
          this.daybreakCamTimer = slowMoSec;
          this._sgRightScratch.crossVectors(dir, THREE.Object3D.DEFAULT_UP).normalize();
          if (this._sgRightScratch.lengthSq() < 0.01) this._sgRightScratch.set(1, 0, 0);
          const cfg = BALANCE.sungaze.daybreak;
          this.daybreakCamPos
            .copy(origin)
            .addScaledVector(this._sgRightScratch, cfg.cameraOffsetRight)
            .addScaledVector(dir, -cfg.cameraOffsetBack);
          this.daybreakCamPos.y += cfg.cameraOffsetUp;
          this.daybreakCamLook.copy(origin).addScaledVector(dir, 26);
        },
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
      },
    );

    this.trainingYard = TrainingYardBuilder.build(
      this.scene,
      this.collisionWorld,
      this.sharedNpcAssetPool,
      this.particles,
      this.sound,
      this.startingKit,
      {
        fireProjectile: (origin, dir, speed, dmg, isElite, id) => {
          this.combat.fireEnemyProjectile(origin, dir, speed, dmg, isElite, id);
        },
        heavySlam: (origin, radius, dmg) => {
          this.combat.executeHeavySlam(origin, radius, dmg, this.playerController);
        },
        onDefeated: () => {},
      },
      this.sungaze,
    );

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

    this.dynamicObjects.waterSurfaceY = WATER_SURFACE_Y;
    this.dynamicObjects.onWaterSplash = (x, z, speed, weight) => {
      if (this.gameMode === 'open_world' && isPointInMeridianBayWater(x, z)) {
        this.meridianBay.notifyWaterSplash(
          x,
          z,
          Math.min(1.6, 0.45 + speed * 0.05 + weight * 0.12),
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
        if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
          this.mission6PartA.handlePlayerImpact(pos, 6.0, 95);
        }
        if (this.gameMode === 'mission6_part_b' && this.mission6PartB) {
          this.mission6PartB.handlePlayerImpact(pos, 6.0, 95);
        }
        if (this.gameMode === 'mission8' && this.mission8?.active) {
          this.mission8.recordPlayerMove('blast');
          this.mission8.damageMark(95 * this.combat.damageMultiplier, pos);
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
      isWaterAt: (x, y, z) =>
        this.gameMode === 'open_world' &&
        isPointInMeridianBayWater(x, z) &&
        y <= WATER_SURFACE_Y,
      onFireFizzle: (pos) => {
        this.bayFireFizzleTimer = 1.2;
        this.meridianBay.emitFireFizzle(pos.x, pos.y, pos.z);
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
    if (this.gameMode === 'training_yard') {
      return this.trainingYard.dummies;
    }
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
    this.isPaused = false;
    this.pausedNeedsRender = true;
    this.keyEHeld = false;
    this.keyQHeld = false;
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

  private showTutorialToast(msg: string, sec = 5.0): void {
    this.tutorialToastText = msg;
    this.tutorialToastTimer = sec;
  }

  private handleMissionHealthDepleted(): void {
    if (this.missionGameOver) return;
    // Mission 1 & Mission 2 Part A keep Rebirth locked
    if (!this.isRebirthUnlocked()) {
      this.triggerMissionGameOver();
      return;
    }
    if (this.emberRebirth.canAutoRebirth()) {
      this.triggerPhoenixRebirth();
      return;
    }
    if (this.gameMode === 'open_world') {
      this.triggerAshed();
      return;
    }
    this.triggerMissionGameOver();
  }

  public triggerAshed(): void {
    const save = ensureStorySave();
    const dropFraction = BALANCE.rebirth.ashedKindlingDropRatio;
    const dropAmount = Math.floor(save.embers * dropFraction);
    const p = this.playerController.position;
    if (dropAmount > 0) {
      addEmbersToSave(-dropAmount);
      this.emberRebirth.setAshedDrop(p.x, p.y, p.z, dropAmount);
      setAshedKindlingDropInSave({ x: p.x, y: p.y, z: p.z, amount: dropAmount });
    }
    this.ashedOverlayTimer = 3.0;
    this.ashedTickerText = 'BREAKING: SUBJECT 07 DESTROYED?';
    this.ashedTickerTimer = 9.0;
    this.emberRebirth.endBurnout();
    this.emberRebirth.markEncounterReset();
    this.enterHalesHideout();
    this.playerController.revive();
    this.showTutorialToast(
      dropAmount > 0
        ? `ASHED: Dropped ${dropAmount} Kindling at fall site. Return to reclaim it.`
        : 'ASHED: Reformed at THE NEST.',
      5.5,
    );
    this.emitTelemetry();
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
    if (hit && this.stoppedClockTimer > 0 && this.gameMode === 'open_world') {
      if (!this.stoppedClockOrbGeo) {
        this.stoppedClockOrbGeo = new THREE.SphereGeometry(0.28, 8, 8);
      }
      if (!this.stoppedClockOrbMat) {
        this.stoppedClockOrbMat = new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
      }
      const pPos = this.playerController.position;
      const storeDmg =
        BALANCE.heroPowers.brian.absorb.damage *
        BALANCE.heroPowers.brian.absorb.damageScale *
        this.combat.damageMultiplier;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.isAlive() || e.position.distanceTo(pPos) > 4.6) continue;
        const point = e.position.clone().add(new THREE.Vector3(0, 1.2, 0));
        const orb = new THREE.Mesh(this.stoppedClockOrbGeo, this.stoppedClockOrbMat);
        orb.position.copy(point);
        this.scene.add(orb);
        this.stoppedClockStoredHits.push({
          target: e,
          amount: storeDmg,
          point,
          orb,
        });
      }
    }
    if (hit && this.heroPowers.hasAbsorbedPassive('drake')) {
      const pPos = this.playerController.position;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.isAlive() && e.position.distanceTo(pPos) <= 4.2) {
          e.applyBurn(BALANCE.heroPowers.drake.absorb.passiveBurnDurationSeconds);
        }
      }
    }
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
    } else if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
      const dir = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(dir).normalize();
      const strikePos = this.playerController.position
        .clone()
        .add(new THREE.Vector3(0, 1.1, 0))
        .addScaledVector(dir, 2.8);
      this.mission6PartA.handlePlayerImpact(strikePos, 4.2, 42 * this.combat.damageMultiplier);
    } else if (this.gameMode === 'mission6_part_b' && this.mission6PartB) {
      const dir = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(dir).normalize();
      const strikePos = this.playerController.position
        .clone()
        .add(new THREE.Vector3(0, 1.1, 0))
        .addScaledVector(dir, 2.8);
      const baseDmg = 46 * this.combat.damageMultiplier;
      this.mission6PartB.handlePlayerImpact(strikePos, 4.4, baseDmg);
    } else if (this.gameMode === 'mission8' && this.mission8?.active) {
      const dir = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(dir).normalize();
      const strikePos = this.playerController.position
        .clone()
        .add(new THREE.Vector3(0, 1.1, 0))
        .addScaledVector(dir, 2.8);
      const baseDmg = 46 * this.combat.damageMultiplier;
      this.mission8.recordPlayerMove('melee');
      this.mission8.damageMark(baseDmg, strikePos);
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
        `Civic Assist (+15 Kindling) · ${assist.chargeLabel ?? 'Suspect Subdued for MCPD'}`,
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
    this.halesHideout?.setDialogueAudioAdapter(adapter ?? null);
  }

  private fireRebirthBurst(consumeGauge: boolean): void {
    const p = this.playerController.position;
    const fxOrigin = new THREE.Vector3(p.x, p.y + 0.9, p.z);
    this.particles.emitBurst(fxOrigin, 38, 0xff7b00, 9.0, 0.9, 6, 1.5);
    this.particles.emitBurst(fxOrigin, 24, 0xfde047, 7.2, 0.75, 4, 1.1);
    this.particles.spawnShockwave(
      new THREE.Vector3(p.x, p.y + 0.15, p.z),
      0xff7b00,
      0.7,
      BALANCE.rebirth.burstRadiusMeters,
      0.55,
    );
    this.sound.playRebirthFlame();
    this.thirdPersonCam.addShake(0.32);

    const enemies = this.getActiveHostileEnemies();
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.isAlive()) continue;
      const d = e.position.distanceTo(p);
      if (d > BALANCE.rebirth.burstRadiusMeters) continue;
      const dirE = e.position.clone().sub(p).normalize();
      e.staggerTimer = Math.max(e.staggerTimer, 1.1);
      e.onDamage({
        targetId: e.id,
        amount: BALANCE.rebirth.burstDamage * this.combat.damageMultiplier,
        hitPoint: e.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
        direction: dirE,
        sourceAbility: 'fire',
        chainDepth: 0,
      });
      e.velocity.addScaledVector(dirE, BALANCE.rebirth.burstKnockback);
    }

    if (consumeGauge) {
      this.emberRebirth.consumeAutoRebirth();
      const effMax = this.emberRebirth.getEffectiveMaxHealth(this.baseMaxHealth);
      this.playerController.setMaxHealth(effMax);
      this.playerController.health = Math.max(
        1,
        Math.round(effMax * BALANCE.rebirth.autoRestoreHealthRatio),
      );
      this.playerCharacter.setBurnoutState(true, this.atmosphere.getElapsedTime());
    }
  }

  private triggerPhoenixRebirth(): void {
    if (this.missionGameOver) return;
    if (!this.isRebirthUnlocked()) {
      this.triggerMissionGameOver();
      return;
    }
    this.playerController.stamina = this.playerController.maxStamina;
    this.abilityManager.restoreEnergy(100);
    this.combat.resetRespawnTimer();
    this.missionRebirthUsed = true;
    this.missionRebirthInvulnTimer = 2.6;
    this.missionPartARebirthNoticeTimer = 2.6;
    this.missionPartB?.markRebirthTriggered();
    this.fireRebirthBurst(true);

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
      save.checkpoint === 'mission6_part_b_boss' ||
      save.checkpoint === 'mission6_part_b_sync' ||
      save.checkpoint === 'mission6_part_b_phase3' ||
      save.checkpoint === 'mission6_part_b_choice'
    ) {
      this.startMission6PartB(save.checkpoint);
      return;
    }
    if (
      save.checkpoint === 'mission6_part_a_intro' ||
      save.checkpoint === 'mission6_part_a_convoy' ||
      save.checkpoint === 'mission6_part_a_t1' ||
      save.checkpoint === 'mission6_part_a_t2' ||
      save.checkpoint === 'mission6_part_a_t3'
    ) {
      this.startMission6PartA(save.checkpoint);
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
    if (
      save.checkpoint === 'mission7_part_a_entry' ||
      save.checkpoint === 'mission7_part_a_checkpoint' ||
      save.checkpoint === 'mission7_part_a_atrium' ||
      save.checkpoint === 'mission7_part_a_sub20'
    ) {
      this.enterTheVault(
        save.checkpoint === 'mission7_part_a_sub20'
          ? -20
          : save.checkpoint === 'mission7_part_a_atrium'
            ? -15
            : -10,
      );
      return;
    }
    if (
      save.checkpoint === 'mission7_part_b_entry' ||
      save.checkpoint === 'mission7_part_b_cleaners' ||
      save.checkpoint === 'mission7_part_b_archive' ||
      save.checkpoint === 'mission7_part_b_gallery' ||
      save.checkpoint === 'mission7_part_b_atrium' ||
      save.checkpoint === 'mission7_part_b_sub30'
    ) {
      const roomMap: Record<string, VaultSkeletonRoomId> = {
        mission7_part_b_cleaners: 'r_cleaners_wing',
        mission7_part_b_archive: 'r_discard_archive',
        mission7_part_b_gallery: 'r_discard_archive',
        mission7_part_b_atrium: 'r_lower_atrium',
        mission7_part_b_sub30: 'r_sub30_sign',
      };
      this.enterTheVaultPartB(roomMap[save.checkpoint]);
      return;
    }
    if (
      save.checkpoint === 'mission7_part_c_chamber' ||
      save.checkpoint === 'mission7_part_c_phase2' ||
      save.checkpoint === 'mission7_part_c_reach' ||
      save.checkpoint === 'mission7_part_c_ascent' ||
      save.checkpoint === 'mission7_part_c_rooftop'
    ) {
      if (save.checkpoint === 'mission7_part_c_rooftop') {
        this.startMission7RooftopEnding();
      } else {
        const phaseMap: Record<string, 'chamber' | 'phase2' | 'phase3' | 'ascent'> = {
          mission7_part_c_chamber: 'chamber',
          mission7_part_c_phase2: 'phase2',
          mission7_part_c_reach: 'phase3',
          mission7_part_c_ascent: 'ascent',
        };
        this.enterTheVaultPartC(phaseMap[save.checkpoint] ?? 'chamber');
      }
      return;
    }
    if (
      save.checkpoint === 'mission8_opening' ||
      save.checkpoint === 'mission8_phase1' ||
      save.checkpoint === 'mission8_phase2' ||
      save.checkpoint === 'mission8_phase3' ||
      save.checkpoint === 'mission8_choice' ||
      save.checkpoint === 'mission8_dive' ||
      save.checkpoint === 'mission8_complete'
    ) {
      const m8Map: Record<typeof save.checkpoint, Mission8Phase> = {
        mission8_opening: 'opening',
        mission8_phase1: 'phase1',
        mission8_phase2: 'phase2',
        mission8_phase3: 'phase3',
        mission8_choice: 'choice',
        mission8_dive: 'dive',
        mission8_complete: 'complete',
      };
      this.startMission8(m8Map[save.checkpoint]);
      return;
    }
    this.startMission1PartA(save.checkpoint);
  }

  public restartFromLastCheckpoint(): void {
    this.setPaused(false);
    this.missionGameOver = false;
    this.pausedNeedsRender = true;
    this.combat.reset();
    this.playerController.revive();
    this.playerController.clearInputs();
    this.thirdPersonCam.clearInputs();
    this.playerVehicles.clearInputs();
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;
    this.hitPauseTimer = 0;

    const save = loadStorySave();
    const activeMode = this.gameMode;
    if (activeMode === 'open_world') {
      this.resetPlayer();
      return;
    }

    // Prefer the active mission mode's saved checkpoint when available so replayed
    // missions or dev-jumped missions never dump the player into an unrelated chapter.
    if (activeMode === 'mission8') {
      const m8PhaseMap: Record<string, Mission8Phase> = {
        mission8_opening: 'opening',
        mission8_phase1: 'phase1',
        mission8_phase2: 'phase2',
        mission8_phase3: 'phase3',
        mission8_choice: 'choice',
        mission8_dive: 'dive',
        mission8_complete: 'complete',
      };
      const cp = save?.checkpoint;
      this.startMission8((cp && m8PhaseMap[cp]) || 'phase1');
      return;
    }
    if (activeMode === 'mission7_part_a') {
      const cp = save?.checkpoint;
      if (
        cp === 'mission7_part_c_chamber' ||
        cp === 'mission7_part_c_phase2' ||
        cp === 'mission7_part_c_reach' ||
        cp === 'mission7_part_c_ascent'
      ) {
        const phaseMap: Record<string, 'chamber' | 'phase2' | 'phase3' | 'ascent'> = {
          mission7_part_c_chamber: 'chamber',
          mission7_part_c_phase2: 'phase2',
          mission7_part_c_reach: 'phase3',
          mission7_part_c_ascent: 'ascent',
        };
        this.enterTheVaultPartC(phaseMap[cp] ?? 'chamber');
        return;
      }
      if (
        cp === 'mission7_part_b_entry' ||
        cp === 'mission7_part_b_cleaners' ||
        cp === 'mission7_part_b_archive' ||
        cp === 'mission7_part_b_gallery' ||
        cp === 'mission7_part_b_atrium' ||
        cp === 'mission7_part_b_sub30'
      ) {
        const roomMap: Record<string, VaultSkeletonRoomId> = {
          mission7_part_b_cleaners: 'r_cleaners_wing',
          mission7_part_b_archive: 'r_discard_archive',
          mission7_part_b_gallery: 'r_discard_archive',
          mission7_part_b_atrium: 'r_lower_atrium',
          mission7_part_b_sub30: 'r_sub30_sign',
        };
        this.enterTheVaultPartB(roomMap[cp]);
        return;
      }
      this.enterTheVault(
        cp === 'mission7_part_a_sub20'
          ? -20
          : cp === 'mission7_part_a_atrium'
            ? -15
            : -10,
      );
      return;
    }
    if (activeMode === 'mission6_part_b') {
      const cp = save?.checkpoint;
      if (
        cp === 'mission6_part_b_boss' ||
        cp === 'mission6_part_b_sync' ||
        cp === 'mission6_part_b_phase3' ||
        cp === 'mission6_part_b_choice'
      ) {
        this.startMission6PartB(cp);
      } else {
        this.startMission6PartB('mission6_part_b_boss');
      }
      return;
    }
    if (activeMode === 'mission6_part_a') {
      const cp = save?.checkpoint;
      if (
        cp === 'mission6_part_a_intro' ||
        cp === 'mission6_part_a_convoy' ||
        cp === 'mission6_part_a_t1' ||
        cp === 'mission6_part_a_t2' ||
        cp === 'mission6_part_a_t3'
      ) {
        this.startMission6PartA(cp);
      } else {
        this.startMission6PartA('mission6_part_a_intro');
      }
      return;
    }
    if (activeMode === 'mission5_part_b') {
      const cp = save?.checkpoint;
      if (
        cp === 'mission5_part_b_mindscape' ||
        cp === 'mission5_part_b_boss' ||
        cp === 'mission5_part_b_defeat'
      ) {
        this.startMission5PartB(cp);
      } else {
        this.startMission5PartB('mission5_part_b_mindscape');
      }
      return;
    }
    if (activeMode === 'mission5_part_a') {
      const cp = save?.checkpoint;
      if (
        cp === 'mission5_part_a_intro' ||
        cp === 'mission5_part_a_b1' ||
        cp === 'mission5_part_a_b2' ||
        cp === 'mission5_part_a_b3'
      ) {
        this.startMission5PartA(cp);
      } else {
        this.startMission5PartA('mission5_part_a_intro');
      }
      return;
    }
    if (activeMode === 'mission4_part_b') {
      const cp = save?.checkpoint;
      if (cp === 'mission4_part_b_boss' || cp === 'mission4_part_b_defeat') {
        this.startMission4PartB(cp);
      } else {
        this.startMission4PartB('mission4_part_b_boss');
      }
      return;
    }
    if (activeMode === 'mission4_part_a') {
      const cp = save?.checkpoint;
      if (
        cp === 'mission4_part_a_intro' ||
        cp === 'mission4_part_a_car3' ||
        cp === 'mission4_part_a_car6' ||
        cp === 'mission4_part_a_vault'
      ) {
        this.startMission4PartA(cp);
      } else {
        this.startMission4PartA('mission4_part_a_intro');
      }
      return;
    }
    if (activeMode === 'mission3_part_b') {
      const cp = save?.checkpoint;
      if (cp === 'mission3_part_b_boss' || cp === 'mission3_part_b_defeat') {
        this.startMission3PartB(cp);
      } else {
        this.startMission3PartB('mission3_part_b_boss');
      }
      return;
    }
    if (activeMode === 'mission3_part_a') {
      const cp = save?.checkpoint;
      if (
        cp === 'mission3_part_a_intro' ||
        cp === 'mission3_part_a_t1' ||
        cp === 'mission3_part_a_t2' ||
        cp === 'mission3_part_a_t3' ||
        cp === 'mission3_part_a_t4'
      ) {
        this.startMission3PartA(cp);
      } else {
        this.startMission3PartA('mission3_part_a_intro');
      }
      return;
    }

    if (save) {
      if (
        save.checkpoint === 'mission8_opening' ||
        save.checkpoint === 'mission8_phase1' ||
        save.checkpoint === 'mission8_phase2' ||
        save.checkpoint === 'mission8_phase3' ||
        save.checkpoint === 'mission8_choice' ||
        save.checkpoint === 'mission8_dive' ||
        save.checkpoint === 'mission8_complete'
      ) {
        const m8Map: Record<typeof save.checkpoint, Mission8Phase> = {
          mission8_opening: 'opening',
          mission8_phase1: 'phase1',
          mission8_phase2: 'phase2',
          mission8_phase3: 'phase3',
          mission8_choice: 'choice',
          mission8_dive: 'dive',
          mission8_complete: 'complete',
        };
        this.startMission8(m8Map[save.checkpoint]);
        return;
      }
      if (
        save.checkpoint === 'mission7_part_c_chamber' ||
        save.checkpoint === 'mission7_part_c_phase2' ||
        save.checkpoint === 'mission7_part_c_reach' ||
        save.checkpoint === 'mission7_part_c_ascent' ||
        save.checkpoint === 'mission7_part_c_rooftop'
      ) {
        if (save.checkpoint === 'mission7_part_c_rooftop') {
          this.startMission7RooftopEnding();
        } else {
          const phaseMap: Record<string, 'chamber' | 'phase2' | 'phase3' | 'ascent'> = {
            mission7_part_c_chamber: 'chamber',
            mission7_part_c_phase2: 'phase2',
            mission7_part_c_reach: 'phase3',
            mission7_part_c_ascent: 'ascent',
          };
          this.enterTheVaultPartC(phaseMap[save.checkpoint] ?? 'chamber');
        }
        return;
      }
      if (
        save.checkpoint === 'mission7_part_b_entry' ||
        save.checkpoint === 'mission7_part_b_cleaners' ||
        save.checkpoint === 'mission7_part_b_archive' ||
        save.checkpoint === 'mission7_part_b_gallery' ||
        save.checkpoint === 'mission7_part_b_atrium' ||
        save.checkpoint === 'mission7_part_b_sub30'
      ) {
        const roomMap: Record<string, VaultSkeletonRoomId> = {
          mission7_part_b_cleaners: 'r_cleaners_wing',
          mission7_part_b_archive: 'r_discard_archive',
          mission7_part_b_gallery: 'r_discard_archive',
          mission7_part_b_atrium: 'r_lower_atrium',
          mission7_part_b_sub30: 'r_sub30_sign',
        };
        this.enterTheVaultPartB(roomMap[save.checkpoint]);
        return;
      }
      if (
        save.checkpoint === 'mission7_part_a_entry' ||
        save.checkpoint === 'mission7_part_a_checkpoint' ||
        save.checkpoint === 'mission7_part_a_atrium' ||
        save.checkpoint === 'mission7_part_a_sub20'
      ) {
        this.enterTheVault(
          save.checkpoint === 'mission7_part_a_sub20'
            ? -20
            : save.checkpoint === 'mission7_part_a_atrium'
              ? -15
              : -10,
        );
        return;
      }
      if (
        save.checkpoint === 'mission6_part_b_boss' ||
        save.checkpoint === 'mission6_part_b_sync' ||
        save.checkpoint === 'mission6_part_b_phase3' ||
        save.checkpoint === 'mission6_part_b_choice'
      ) {
        this.startMission6PartB(save.checkpoint);
        return;
      }
      if (
        save.checkpoint === 'mission6_part_a_intro' ||
        save.checkpoint === 'mission6_part_a_convoy' ||
        save.checkpoint === 'mission6_part_a_t1' ||
        save.checkpoint === 'mission6_part_a_t2' ||
        save.checkpoint === 'mission6_part_a_t3'
      ) {
        this.startMission6PartA(save.checkpoint);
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
    if (activeMode === 'mission2_part_b') {
      this.startMission2PartB('mission2_part_b_freefall');
    } else if (activeMode === 'mission2_part_a') {
      this.startMission2PartA('mission2_part_a_entry');
    } else if (activeMode === 'mission1_part_b') {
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
    this.missionPartA.registerSungazeTargets(this.sungaze);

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
    this.playerController.revive();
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
          // First scripted Rebirth is free, no Burnout, gauge starts empty
          this.emberRebirth.visible = true;
          this.emberRebirth.emptyGauge();
          this.emberRebirth.endBurnout();
          this.emberRebirth.markEncounterReset();
          this.emitTelemetry();
        },
        onCheckpointReached: (cp) => {
          this.emberRebirth.markEncounterReset();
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
    this.emberRebirth.visible = true;
    this.emberRebirth.markEncounterReset();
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
    this.disposeHalesHideout();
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
    const zeroDone = Boolean(owSave?.act2Completed.includes('zero_second'));
    this.heroPowers.syncChoices(owSave?.choices.heroes ?? {});
    this.act2Landmarks.setKlaxonDefeated(deadAirDone);
    this.act2Landmarks.setTempoDefeated(
      zeroDone,
      owSave?.skywayBridgeStatus === 'reopened',
    );
    this.cityAdditions.setKlaxonDefeated(deadAirDone);
    this.cityAdditions.setBlinkDefeated(blinkDone);
    this.cityAdditions.setMarionetteDefeated(hollowDone);
    this.lowellDistrict.setRecoveredCiviliansVisible(hollowDone);
    this.halesHideout?.setDrakeOutcome(owSave?.choices.heroes['drake'] ?? null);
    this.halesHideout?.setEmilyOutcome(owSave?.choices.heroes['emily'] ?? null, blinkDone);
    this.halesHideout?.setKaiOutcome(owSave?.choices.heroes['kai'] ?? null, hollowDone);
    this.halesHideout?.setBrianOutcome(owSave?.choices.heroes['brian'] ?? null, zeroDone);

    this.gameMode = 'open_world';
    this.applyWorldVisibilityForMode('open_world');
    this.resetPlayer();
    this.emitTelemetry();
  }

  private applySavedUpgrades(preserveHealthRatio = true): void {
    const save = loadStorySave();
    const mult = getUpgradeMultipliers(save?.upgrades);
    this.basePunchDamageMult = mult.punchDamageMult;
    this.baseMaxHealth = mult.maxHealth;
    this.combat.damageMultiplier =
      this.basePunchDamageMult * this.cityShopSystem.getKineticDamageMultiplier();
    const effMax = this.emberRebirth.getEffectiveMaxHealth(this.baseMaxHealth);
    this.playerController.setMaxHealth(effMax);
    if (!preserveHealthRatio) {
      this.playerController.heal(effMax);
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
    this.sungaze.applyUpgrades(
      mult.sungazeHeatCapacityMult,
      mult.sungazeHeatRecoveryMult,
      mult.sungazeDaybreakCooldownMult,
    );
  }

  private ensureHalesHideout(): HalesHideoutController {
    if (this.halesHideout) return this.halesHideout;
    const hideout = new HalesHideoutController(this.scene, this.collisionWorld);
    hideout.setDialogueAudioAdapter(this.dialogueAudioAdapter ?? null);
    hideout.onIgniteLessonChargeGauge = () => {
      this.emberRebirth.visible = true;
      this.emberRebirth.fillFull();
      this.showTutorialToast('IGNITE TEST: Hold G to trigger Flare Time and catch the drone!');
      this.emitTelemetry();
    };
    hideout.onIgniteLessonComplete = () => {
      markIgniteLearnedInSave();
      this.showTutorialToast('IGNITE: Hold G with a full Ember gauge.');
      this.emitTelemetry();
    };
    hideout.onConfessionChoiceNeeded = () => {
      this.confessionChoiceOpen = true;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.emitTelemetry();
    };
    hideout.onConfessionComplete = (choice) => {
      this.confessionChoiceOpen = false;
      setHaleConfessionInSave(choice);
      setNestTimeOfDayInSave(hideout.getTimeOfDay());
      this.cachedAct2Telemetry = null;
      this.showTutorialToast('OBJECTIVE: Descend to Sublevel -30 (Marker placed at KILLA Tower base).', 6.5);
      this.emitTelemetry();
    };
    this.halesHideout = hideout;
    return hideout;
  }

  private disposeHalesHideout(): void {
    if (!this.halesHideout) return;
    setNestTimeOfDayInSave(this.halesHideout.getTimeOfDay());
    this.halesHideout.dispose();
    this.halesHideout = null;
    this.confessionChoiceOpen = false;
  }

  private disposeTheVault(): void {
    if (!this.theVault) return;
    this.theVault.dispose();
    this.theVault = null;
    this.vaultObservationChoiceOpen = false;
    this.vaultPersonalPodChoiceOpen = false;
    this.vaultHaleReturnChoiceOpen = false;
  }

  private disposeRooftopMark(): void {
    if (!this.rooftopMarkObj) return;
    this.scene.remove(this.rooftopMarkObj.group);
    this.rooftopMarkObj.dispose();
    this.rooftopMarkObj = null;
  }

  private disposeServiceAnnex(): void {
    if (!this.serviceAnnex) return;
    this.serviceAnnex.dispose();
    this.serviceAnnex = null;
  }

  private disposeArenaTunnel(): void {
    if (!this.arenaTunnel) return;
    this.arenaTunnel.dispose();
    this.arenaTunnel = null;
  }

  public enterServiceAnnex(): void {
    const existingSave = loadStorySave();
    if (!existingSave?.confessionShown && !this.devSealedDoorsUnlocked) {
      this.showTutorialToast('Complete Dr. Hale’s Confession at THE NEST to unlock the Service Annex.', 4.2);
      return;
    }
    this.sound.unlock();
    this.sound.playUiToggle();
    this.setPaused(false);
    this.disposeActiveMission();
    this.disposeHalesHideout();
    this.disposeTheVault();
    this.disposeArenaTunnel();
    this.disposeServiceAnnex();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.cityShopSystem.closeShopModal();
    this.playerController.clearInputs();
    this.abilityManager.flight.setFlightLocked('Low ceilings. Flight disabled.', this.abilityContext);
    this.playerController.setCutsceneLock(false, false);

    this.serviceAnnex = new ServiceAnnexController(this.scene, this.collisionWorld);
    const sp = this.serviceAnnex.getSpawnWorldPos();
    this.playerController.teleportTo(sp.x, sp.y, sp.z, Math.PI);
    this.thirdPersonCam.yaw = Math.PI;
    this.thirdPersonCam.pitch = 0.2;
    this.gameMode = 'service_annex';
    this.applyWorldVisibilityForMode('service_annex');
    this.emitTelemetry();
  }

  public exitServiceAnnex(): void {
    this.disposeServiceAnnex();
    this.startOpenWorld(true);
    const sp = this.campusAnnex.getDockSpawnWorldPos();
    this.playerController.teleportTo(sp.x, sp.y, sp.z, -Math.PI * 0.5);
    this.thirdPersonCam.yaw = -Math.PI * 0.5;
    this.emitTelemetry();
  }

  public enterArenaServiceTunnel(entry: 'arena' | 'vault' = 'arena'): void {
    this.sound.unlock();
    this.sound.playUiToggle();
    this.setPaused(false);
    this.disposeActiveMission();
    this.disposeHalesHideout();
    this.disposeTheVault();
    this.disposeServiceAnnex();
    this.disposeArenaTunnel();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.cityShopSystem.closeShopModal();
    this.playerController.clearInputs();
    this.abilityManager.flight.setFlightLocked('Low ceilings. Flight disabled.', this.abilityContext);
    this.playerController.setCutsceneLock(false, false);

    setLocationFlagInSave('arenaTunnelExplored', true);
    this.arenaTunnel = new ArenaServiceTunnelController(this.scene, this.collisionWorld);
    const sp = this.arenaTunnel.getSpawnWorldPos(entry);
    const yaw = entry === 'arena' ? 0 : Math.PI;
    this.playerController.teleportTo(sp.x, sp.y, sp.z, yaw);
    this.thirdPersonCam.yaw = yaw;
    this.thirdPersonCam.pitch = 0.2;
    this.gameMode = 'arena_tunnel';
    this.applyWorldVisibilityForMode('arena_tunnel');
    this.emitTelemetry();
  }

  public exitArenaServiceTunnel(dest: 'arena' | 'vault' = 'arena'): void {
    this.disposeArenaTunnel();
    if (dest === 'vault') {
      this.enterTheVault(-16);
      return;
    }
    this.startOpenWorld(true);
    const sp = this.campusAnnex.getArenaDoorSpawnWorldPos();
    this.playerController.teleportTo(sp.x, sp.y, sp.z, 0);
    this.thirdPersonCam.yaw = 0;
    this.emitTelemetry();
  }

  public enterTheVault(initialSublevel?: VaultSublevelJumpId): void {
    const existingSave = loadStorySave();
    if (!existingSave?.confessionShown && initialSublevel === undefined) {
      this.showTutorialToast('Complete Dr. Hale’s Confession at THE NEST to unlock THE VAULT.', 4.5);
      return;
    }
    if (this.gameMode === 'open_world') {
      this.vaultReturnCityPos = {
        x: this.playerController.position.x,
        y: Math.max(0.25, this.playerController.position.y),
        z: this.playerController.position.z,
        yaw: this.playerController.facingYaw,
      };
    }
    this.sound.unlock();
    this.sound.playUiToggle();
    this.setPaused(false);
    this.missionGameOver = false;
    this.vaultComingSoonOpen = false;
    this.vaultObservationChoiceOpen = false;
    this.vaultPersonalPodChoiceOpen = false;
    this.vaultHaleReturnChoiceOpen = false;
    this.vaultElapsedSeconds = 0;
    this.disposeActiveMission();
    this.disposeHalesHideout();
    this.disposeTheVault();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.cityShopSystem.closeShopModal();
    this.combat.reset();
    this.playerController.revive();
    this.playerController.clearInputs();
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;
    this.hitPauseTimer = 0;
    this.abilityManager.flight.setFlightLocked('Low ceilings. Flight disabled.', this.abilityContext);
    this.playerController.setCutsceneLock(false, false);

    const save = ensureStorySave();
    setLocationFlagInSave('vaultEntered', true);
    this.disposeServiceAnnex();
    this.disposeArenaTunnel();
    this.theVault = new TheVaultController(
      this.scene,
      this.collisionWorld,
      {
        onCheckpoint: (id, worldPos) => {
          updateVaultProgressInSave({
            checkpoint: id,
            pos: { x: worldPos.x, y: worldPos.y, z: worldPos.z },
            elapsedSeconds: this.vaultElapsedSeconds,
          });
        },
        onLogCollected: (log) => {
          recordVaultLogInSave(log.id);
          this.sound.playUiClick();
          this.cachedAct2Telemetry = null;
          this.emitTelemetry();
        },
        onObservationChoiceStart: () => {
          this.vaultObservationChoiceOpen = true;
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
          this.emitTelemetry();
        },
        onFlagTriggered: (flag) => {
          setVaultFlagInSave(flag, true);
          this.cachedAct2Telemetry = null;
        },
        onDiscardCalmed: (_kind, kindlingReward, totalCalmed, firstCalm) => {
          if (firstCalm) setVaultFlagInSave('calmedFirstDiscard', true);
          addEmbersToSave(kindlingReward);
          updateVaultProgressInSave({
            discardsCalmed: totalCalmed,
            elapsedSeconds: this.vaultElapsedSeconds,
          });
          this.showTutorialToast(`Discard calmed · +${kindlingReward} Kindling`, 3.0);
          this.cachedAct2Telemetry = null;
          this.emitTelemetry();
        },
        onDiscardKnockedOut: (_kind, totalKO) => {
          updateVaultProgressInSave({
            discardsKnockedOut: totalKO,
            elapsedSeconds: this.vaultElapsedSeconds,
          });
          this.cachedAct2Telemetry = null;
          this.emitTelemetry();
        },
        onNoiseEmitted: () => {
          // handled continuously in telemetry snapshot
        },
        onDamagePlayer: (amt) => {
          if (!this.isInvincible) {
            this.combat.damagePlayer(amt, this.playerController);
          }
        },
        onElevatorEndingComplete: () => {
          const tel = this.theVault?.getTelemetry();
          updateVaultProgressInSave({
            checkpoint: 'mission7_part_a_sub20',
            discardsCalmed: tel?.discardsCalmed ?? 0,
            discardsKnockedOut: tel?.discardsKnockedOut ?? 0,
            elapsedSeconds: this.vaultElapsedSeconds,
            completedPartA: true,
          });
          this.cachedAct2Telemetry = null;
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
          this.emitTelemetry();
        },
        onEnterArenaTunnel: () => {
          this.enterArenaServiceTunnel('vault');
        },
        onAscendToCampusRoof: () => {
          this.devTeleportCampusAnnexRoof();
        },
        onRosaStateChange: (patch) => {
          setRosaStateInSave(patch);
          this.cachedAct2Telemetry = null;
          this.emitTelemetry();
        },
        onRosaStrayHit: () => {
          this.showTutorialToast("That's not who she is.", 3.2);
          const cp = loadStorySave()?.checkpoint ?? 'mission7_part_b_cleaners';
          const sp = this.theVault?.getRoomCheckpointSpawn(cp) ?? this.theVault?.getRoomSpawnWorldPos('r_cleaners_wing');
          if (sp) {
            this.playerController.teleportTo(sp.x, sp.y, sp.z, Math.PI);
          }
          this.emitTelemetry();
        },
        onPersonalPodChoiceStart: () => {
          this.vaultPersonalPodChoiceOpen = true;
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
          this.emitTelemetry();
        },
        onFinalLogStart: () => {
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
          this.emitTelemetry();
        },
        onFinalLogComplete: () => {
          setVesselRevealedInSave(true);
          this.cachedAct2Telemetry = null;
          this.showTutorialToast('GEN-LOG-12 complete · HALO vessel protocol recorded.', 4.5);
          this.emitTelemetry();
        },
        onPodInspected: (podId) => {
          recordVaultPodInspectedInSave(podId);
          this.emitTelemetry();
        },
        onPartBEndingComplete: () => {
          const tel = this.theVault?.getTelemetry();
          updateVaultProgressInSave({
            checkpoint: 'mission7_part_b_sub30',
            discardsCalmed: tel?.discardsCalmed ?? 0,
            discardsKnockedOut: tel?.discardsKnockedOut ?? 0,
            elapsedSeconds: this.vaultElapsedSeconds,
            completedPartB: true,
          });
          this.cachedAct2Telemetry = null;
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
          this.emitTelemetry();
        },
        onHollowCalmed: () => {
          setHollowCalmedInSave(true);
          this.cachedAct2Telemetry = null;
          this.emitTelemetry();
        },
        onMemoriesExplained: () => {
          setMemoriesExplainedInSave(true);
          this.cachedAct2Telemetry = null;
          this.emitTelemetry();
        },
        onHaleReturnChoiceStart: () => {
          this.vaultHaleReturnChoiceOpen = true;
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
          this.emitTelemetry();
        },
        onAscentComplete: () => {
          this.startMission7RooftopEnding();
        },
        onCameraShake: (amount) => {
          this.thirdPersonCam.addShake(amount);
        },
        getSparedAllies: () => getSparedAllies(loadStorySave() ?? undefined) as HeroId[],
        getHaleConfession: () => loadStorySave()?.haleConfession ?? null,
        getHollowDamageScale: () => {
          const orderLen = loadStorySave()?.bossOrder?.length ?? 0;
          const mults = BALANCE.bossOrder.damageMultipliers;
          return mults[Math.min(mults.length - 1, Math.max(0, orderLen))] ?? 1.0;
        },
      },
      {
        flashlightOn: save.vaultFlashlightOn,
        logsFound: save.vaultLogsFound,
        calmedFirstDiscard: save.calmedFirstDiscard,
        observationChoiceMade: save.observationRoomTone !== null,
        sawArenaScratches: save.sawArenaScratches,
        sawD00Cradle: save.sawD00Cradle,
        sawFrostedHand: save.sawFrostedHand,
        rosaCalmed: save.rosaCalmed,
        rosaHurt: save.rosaHurt,
        rosaTerminalRevealed: save.rosaTerminalRevealed,
        vesselRevealed: save.vesselRevealed,
        personalPodToneMade: save.personalPodTone !== null,
        hollowCalmed: save.hollowCalmed,
        memoriesExplained: save.memoriesExplained,
        postMissionSafe: save.vaultPostMissionSafe,
      },
      this.sound.isMuted(),
    );

    const startPos =
      initialSublevel !== undefined
        ? this.theVault.getSublevelSpawnWorldPos(initialSublevel)
        : new THREE.Vector3(VAULT_ORIGIN.x, VAULT_ORIGIN.y + 0.25, VAULT_ORIGIN.z + 5.5);
    this.playerController.teleportTo(startPos.x, startPos.y, startPos.z, Math.PI);
    this.thirdPersonCam.yaw = Math.PI;
    this.thirdPersonCam.pitch = 0.22;
    this.vaultLastFlightAllowed = false;
    this.vaultElapsedSeconds = 0;
    this.theVault.setSealedDoorsUnlocked(this.devSealedDoorsUnlocked);
    this.abilityManager.flight.setFlightLocked('Low ceilings. Flight disabled.', this.abilityContext);
    this.gameMode = 'mission7_part_a';
    this.applyWorldVisibilityForMode('mission7_part_a');
    this.emitTelemetry();
  }

  public exitTheVault(): void {
    this.disposeTheVault();
    this.startOpenWorld(true);
    this.playerController.teleportTo(
      this.vaultReturnCityPos.x,
      this.vaultReturnCityPos.y,
      this.vaultReturnCityPos.z,
      this.vaultReturnCityPos.yaw,
    );
    this.emitTelemetry();
  }

  public devJumpToVaultSublevel(sub: VaultSublevelJumpId): void {
    if (this.gameMode !== 'mission7_part_a' || !this.theVault) {
      this.enterTheVault(sub);
      return;
    }
    const pos = this.theVault.getSublevelSpawnWorldPos(sub);
    if (sub !== -15) {
      this.abilityManager.flight.setFlightLocked('Low ceilings. Flight disabled.', this.abilityContext);
    }
    this.playerController.teleportTo(pos.x, pos.y, pos.z, Math.PI);
    this.emitTelemetry();
  }

  public enterTheVaultPartB(roomId?: VaultSkeletonRoomId): void {
    this.enterTheVault(-20);
    if (!this.theVault) return;
    this.theVault.startPartBDirect(!roomId);
    if (roomId) {
      const pos = this.theVault.getRoomSpawnWorldPos(roomId);
      const flightOk = roomId === 'r_lower_atrium';
      this.abilityManager.flight.setFlightLocked(
        flightOk ? null : 'Low ceilings. Flight disabled.',
        this.abilityContext,
      );
      this.playerController.teleportTo(pos.x, pos.y, pos.z, Math.PI);
      this.thirdPersonCam.yaw = Math.PI;
    }
    this.emitTelemetry();
  }

  public devJumpToVaultRoom(roomId: VaultSkeletonRoomId): void {
    if (this.gameMode !== 'mission7_part_a' || !this.theVault) {
      this.enterTheVault(-20);
    }
    if (!this.theVault) return;
    this.theVault.startPartBDirect(false);
    const pos = this.theVault.getRoomSpawnWorldPos(roomId);
    const flightOk = roomId === 'r_lower_atrium';
    this.abilityManager.flight.setFlightLocked(
      flightOk ? null : 'Low ceilings. Flight disabled.',
      this.abilityContext,
    );
    this.playerController.teleportTo(pos.x, pos.y, pos.z, Math.PI);
    this.thirdPersonCam.yaw = Math.PI;
    this.emitTelemetry();
  }

  public devPlayVaultFinalLog(): void {
    if (this.gameMode !== 'mission7_part_a' || !this.theVault) {
      this.enterTheVaultPartB('r_discard_archive');
    }
    this.theVault?.playFinalLogNow();
    this.emitTelemetry();
  }

  public devToggleVaultRosaState(): void {
    if (this.gameMode !== 'mission7_part_a' || !this.theVault) {
      this.enterTheVaultPartB('r_cleaners_wing');
    }
    const next = this.theVault?.toggleRosaState();
    this.showTutorialToast(`Rosa (D-03) state: ${next ?? 'unknown'}`, 2.6);
    this.emitTelemetry();
  }

  public devToggleVaultShowAllPodNotes(): void {
    if (this.gameMode !== 'mission7_part_a' || !this.theVault) {
      this.enterTheVaultPartB('r_discard_archive');
    }
    const on = this.theVault?.toggleShowAllPodNotes();
    this.showTutorialToast(`Pod note beacons: ${on ? 'ON' : 'OFF'}`, 2.4);
    this.emitTelemetry();
  }

  public devSetKaiChoice(outcome: 'spared' | 'absorbed'): void {
    setHeroChoiceInSave('kai', outcome);
    this.cachedAct2Telemetry = null;
    this.showTutorialToast(`Kai (Hollow) set to: ${outcome.toUpperCase()}`, 2.6);
    this.emitTelemetry();
  }

  public enterTheVaultPartC(
    phase: 'chamber' | 'phase1' | 'phase2' | 'phase3' | 'touch' | 'ascent' = 'chamber',
  ): void {
    this.rooftopEndingActive = false;
    this.disposeRooftopMark();
    this.enterTheVault(-20);
    if (!this.theVault) return;
    this.theVault.startPartCDirect(phase);
    const sp =
      phase === 'ascent'
        ? BALANCE.vaultPartC.ascentCabPos
        : BALANCE.vaultPartC.entrySpawnPos;
    const wx = VAULT_ORIGIN.x + sp.x;
    const wy = VAULT_ORIGIN.y + sp.y;
    const wz = VAULT_ORIGIN.z + sp.z;
    this.playerController.teleportTo(wx, wy, wz, Math.PI);
    this.thirdPersonCam.yaw = Math.PI;
    this.emitTelemetry();
  }

  public startMission7RooftopEnding(): void {
    const tel = this.theVault?.getTelemetry();
    completeMission7InSave(this.vaultElapsedSeconds);
    if (tel) {
      updateVaultProgressInSave({
        checkpoint: 'mission7_part_c_rooftop',
        discardsCalmed: tel.discardsCalmed,
        discardsKnockedOut: tel.discardsKnockedOut,
        elapsedSeconds: this.vaultElapsedSeconds,
      });
    }
    this.disposeTheVault();
    this.startOpenWorld(true);
    const rt = BALANCE.vaultPartC.rooftop;
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.playerController.teleportTo(
      rt.playerSpawnPos.x,
      rt.playerSpawnPos.y,
      rt.playerSpawnPos.z,
      Math.PI * 0.5,
    );
    this.thirdPersonCam.yaw = Math.PI * 0.5;
    this.thirdPersonCam.pitch = 0.14;
    this.atmosphere.setTimeOfDay(22.2, true);
    this.atmosphere.setLocalRooftopRain(true);

    this.disposeRooftopMark();
    this.rooftopMarkObj = buildRooftopMarkFigure();
    this.rooftopMarkObj.group.position.set(rt.markPos.x, rt.markPos.y, rt.markPos.z);
    this.rooftopMarkObj.group.rotation.y = Math.PI * 0.5;
    this.scene.add(this.rooftopMarkObj.group);

    this.openWorldComms = toDialogueLineState(HALE_ROOFTOP_MARK_LINE);
    this.openWorldCommsTimer = HALE_ROOFTOP_MARK_LINE.commsDurationSec ?? 6.0;
    this.dialogueAudioAdapter?.playLine(this.openWorldComms);
    this.sound.playThunder();

    this.rooftopEndingActive = true;
    this.rooftopEndingStage = 'mark';
    this.rooftopEndingTimer = 0;
    this.rooftopThunderTimer = rt.thunderIntervalSec;
    this.cachedAct2Telemetry = null;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitTelemetry();
  }

  public dismissMission7RooftopEnding(): void {
    this.rooftopEndingActive = false;
    this.rooftopEndingTimer = 0;
    this.disposeRooftopMark();
    this.atmosphere.setLocalRooftopRain(false);
    this.atmosphere.setTimeOfDayLock(null);
    this.emitTelemetry();
  }

  public devStartMission7PartC(
    phase: 'chamber' | 'phase1' | 'phase2' | 'phase3' | 'touch' | 'ascent' = 'chamber',
  ): void {
    this.enterTheVaultPartC(phase);
  }

  public devSetHollowAgitation(value: number): void {
    if (this.gameMode !== 'mission7_part_a' || !this.theVault) {
      this.enterTheVaultPartC('phase1');
    }
    this.theVault?.setHollowAgitation(value);
    this.emitTelemetry();
  }

  public devSetHaleConfession(choice: HaleConfessionChoice | null): void {
    setHaleConfessionInSave(choice);
    this.cachedAct2Telemetry = null;
    this.showTutorialToast(`Hale confession set to: ${choice ?? 'none'}`, 2.4);
    this.emitTelemetry();
  }

  public devToggleRosaCalmed(): void {
    if (this.gameMode === 'mission7_part_a' && this.theVault) {
      const next = this.theVault.toggleRosaCalmedFlag();
      setRosaStateInSave({ calmed: next });
      this.showTutorialToast(`rosaCalmed: ${next ? 'TRUE' : 'FALSE'}`, 2.4);
    } else {
      const cur = Boolean(loadStorySave()?.rosaCalmed);
      setRosaStateInSave({ calmed: !cur });
      this.showTutorialToast(`rosaCalmed: ${!cur ? 'TRUE' : 'FALSE'}`, 2.4);
    }
    this.cachedAct2Telemetry = null;
    this.emitTelemetry();
  }

  public devSetHeroChoiceForTest(
    heroId: 'drake' | 'emily' | 'kai' | 'brian',
    outcome: 'spared' | 'absorbed',
  ): void {
    setHeroChoiceInSave(heroId, outcome);
    this.cachedAct2Telemetry = null;
    this.showTutorialToast(`${heroId.toUpperCase()} set to ${outcome.toUpperCase()}`, 2.2);
    this.emitTelemetry();
  }

  public devSpawnTrainingYardDiscard(kind: VaultDiscardKind): void {
    if (this.gameMode !== 'training_yard') {
      this.enterTrainingYard();
    }
    const off = BALANCE.vault.trainingYardSpawnOffset;
    const pos = new THREE.Vector3(
      this.playerController.position.x + off.x,
      this.playerController.position.y,
      this.playerController.position.z + off.z,
    );
    const entity = new VaultDiscardEntity({
      id: `ty_discard_${kind}_${Date.now()}`,
      kind,
      roomId: 'training_yard',
      position: pos,
      patrolPoints: [pos.clone().add(new THREE.Vector3(-4, 0, 0)), pos.clone().add(new THREE.Vector3(4, 0, 0))],
    });
    this.trainingYard.root.add(entity.root);
    this.trainingYardDiscards.push(entity);
    this.showTutorialToast(`Spawned ${kind.toUpperCase()} Discard in Training Yard`, 2.8);
    this.emitTelemetry();
  }

  public devToggleVaultDiscardAi(): void {
    if (!this.theVault) return;
    this.theVault.setDiscardAiEnabled(!this.theVault.getDiscardAiEnabled());
    this.emitTelemetry();
  }

  public devToggleVaultDiscardDebug(): void {
    if (!this.theVault) return;
    this.theVault.setShowDiscardDebug(!this.theVault.getShowDiscardDebug());
    this.emitTelemetry();
  }

  public devToggleVaultNoiseMeter(): void {
    this.vaultNoiseForceShow = !this.vaultNoiseForceShow;
    this.emitTelemetry();
  }

  public devGiveOrRemoveVaultLogs(giveAll: boolean): void {
    setAllVaultLogsInSave(giveAll ? VAULT_ALL_AUDIO_LOGS.map((l) => l.id) : []);
    this.cachedAct2Telemetry = null;
    this.showTutorialToast(giveAll ? 'All 12 GENESIS Logs granted.' : 'All GENESIS Logs cleared.', 2.6);
    this.emitTelemetry();
  }

  public devCalmAllVaultDiscards(): void {
    this.theVault?.calmAllInCurrentRoom();
    this.emitTelemetry();
  }

  public devKnockOutAllVaultDiscards(): void {
    this.theVault?.knockOutAllInCurrentRoom();
    this.emitTelemetry();
  }

  public enterHalesHideout(): void {
    if (this.gameMode === 'open_world') {
      this.nestReturnCityPos = {
        x: this.playerController.position.x,
        y: Math.max(0.25, this.playerController.position.y),
        z: this.playerController.position.z,
        yaw: this.playerController.facingYaw,
      };
    }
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
      'Ceilings too low underground in THE NEST',
      this.abilityContext,
    );
    this.applyUnlockedPowersFromSave(true);
    this.applySavedUpgrades(true);

    const { firstVisit, save: hideoutSave } = markHideoutVisitedInSave();
    const shouldPlayConfession = hideoutSave.vaultFragments.length >= 4 && !hideoutSave.confessionShown;

    this.heroPowers.syncChoices(hideoutSave.choices.heroes, hideoutSave.equippedLoadout);
    this.emberRebirth.visible = Boolean(hideoutSave.rebirthUnlocked);
    this.emberRebirth.syncAbsorbedHeroCount(this.heroPowers.getAbsorbedCount());

    const hideout = this.ensureHalesHideout();
    hideout.setTimeOfDay(hideoutSave.nestTimeOfDay ?? BALANCE.nest.morningResetTime);
    hideout.setDayCyclePaused(Boolean(hideoutSave.nestDayCyclePaused));
    hideout.setToneCounts(hideoutSave.toneCounts);
    hideout.setHaleConfession(hideoutSave.haleConfession);
    hideout.setMemoryWallCount(hideoutSave.memoryWallItems.length);
    hideout.syncGenomeHelix(hideoutSave.choices.heroes, hideoutSave.wokenGenomeStrands);
    for (const heroKey of Object.keys(hideoutSave.choices.heroes)) {
      if (!hideoutSave.wokenGenomeStrands.includes(heroKey)) {
        markGenomeStrandWokenInSave(heroKey);
      }
    }
    hideout.setDrakeOutcome(hideoutSave.choices.heroes['drake'] ?? null);
    hideout.setEmilyOutcome(
      hideoutSave.choices.heroes['emily'] ?? null,
      hideoutSave.act2Completed.includes('blinkstorm'),
    );
    hideout.setKaiOutcome(
      hideoutSave.choices.heroes['kai'] ?? null,
      hideoutSave.act2Completed.includes('hollow_city'),
    );
    hideout.setBrianOutcome(
      hideoutSave.choices.heroes['brian'] ?? null,
      hideoutSave.act2Completed.includes('zero_second'),
    );
    hideout.setEmilyNestScar(Boolean(hideoutSave.emilyNestScar));
    hideout.queueIgniteLesson(
      Boolean(hideoutSave.rebirthUnlocked && !hideoutSave.igniteLearned),
    );
    hideout.setPostVaultFirstVisitPending(
      Boolean(hideoutSave.vaultMission7Complete && !hideoutSave.halePostVaultFirstVisitShown),
    );
    hideout.onPostVaultFirstVisitShown = () => {
      markHalePostVaultFirstVisitInSave();
      this.cachedAct2Telemetry = null;
    };
    this.collisionWorld.setTerrainHeightFn(() => 0);
    this.dynamicObjects.setWorldBounds(HIDEOUT_WORLD_BOUNDS);
    this.playerController.setWorldBounds(HIDEOUT_WORLD_BOUNDS);

    this.gameMode = 'hales_hideout';
    this.applyWorldVisibilityForMode('hales_hideout');
    hideout.setActive(true, firstVisit && !shouldPlayConfession);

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
    if (shouldPlayConfession) {
      markConfessionShownInSave(true);
      this.playerController.teleportTo(-2.6, 0.25, 0.8, Math.PI);
      hideout.startConfession();
      this.playerController.setCutsceneLock(true, false);
    } else {
      this.playerController.setCutsceneLock(firstVisit, false);
    }
    this.thirdPersonCam.resetBehind(HIDEOUT_SPAWN_YAW, this.playerController.position);
    this.lastHideoutCutsceneCam = undefined;
    this.cachedAct2Telemetry = null;
    this.emitTelemetry();
  }

  public exitHalesHideoutToCity(): void {
    this.sound.playUiToggle();
    this.disposeHalesHideout();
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

    const ret = this.nestReturnCityPos;
    this.gameMode = 'open_world';
    this.applyWorldVisibilityForMode('open_world');
    this.playerController.setSpawnPoint(ret.x, ret.y, ret.z, ret.yaw);
    this.playerController.teleportTo(ret.x, ret.y, ret.z, ret.yaw);
    this.worldStream.prewarmAround(ret.x, ret.z);
    this.thirdPersonCam.resetBehind(ret.yaw, this.playerController.position);
    this.cachedAct2Telemetry = null;
    this.emitTelemetry();
  }

  private handleHideoutStationAction(station: HideoutStationId): void {
    const hideout = this.halesHideout;
    if (!hideout) return;
    if (station === 'exit_city') {
      this.exitHalesHideoutToCity();
      return;
    }
    if (station === 'rest_cot') {
      hideout.triggerRestMorningSkip();
      setNestTimeOfDayInSave(BALANCE.nest.morningResetTime);
      this.playerController.revive();
      this.emberRebirth.endBurnout();
      this.emberRebirth.fillFull();
      this.playerCharacter.setBurnoutState(false, this.atmosphere.getElapsedTime());
      this.playerController.setMaxHealth(this.baseMaxHealth);
      this.sound.playRebirthFlame();
      this.showTutorialToast('RESTED UNTIL MORNING · Health & Ember Gauge Full · Burnout Cleared.', 4.5);
      this.cachedAct2Telemetry = null;
      this.emitTelemetry();
      return;
    }
    if (station === 'reset_dummies') {
      hideout.resetTrainingDummies();
      this.sound.playUiClick();
      this.showTutorialToast('Training Ground dummies reset.', 2.2);
      this.emitTelemetry();
      return;
    }
    if (station === 'memory_wall') {
      const save = ensureStorySave();
      this.sound.playUiClick();
      this.showTutorialToast(`MEMORY WALL: ${save.memoryWallItems.length} / ${BALANCE.nest.memoryWallCapacity} objects placed.`, 3.5);
      return;
    }
    if (station === 'talk_hale') {
      const save = ensureStorySave();
      hideout.setToneCounts(save.toneCounts);
      hideout.setHaleConfession(save.haleConfession);
      hideout.setDrakeOutcome(save.choices.heroes['drake'] ?? null);
      hideout.setEmilyOutcome(
        save.choices.heroes['emily'] ?? null,
        save.act2Completed.includes('blinkstorm'),
      );
      hideout.setKaiOutcome(
        save.choices.heroes['kai'] ?? null,
        save.act2Completed.includes('hollow_city'),
      );
      hideout.startHaleAdvice(
        save.act2Completed,
        save.collectedKillaFiles.length,
      );
      this.emitTelemetry();
      return;
    }
    if (station === 'talk_drake') {
      markResidentMetInSave('drake');
      hideout.startDrakeTalk();
      this.emitTelemetry();
      return;
    }
    if (station === 'talk_emily') {
      markResidentMetInSave('emily');
      hideout.startEmilyTalk();
      this.emitTelemetry();
      return;
    }
    if (station === 'talk_kai') {
      markResidentMetInSave('kai');
      hideout.startKaiTalk();
      this.emitTelemetry();
      return;
    }
    if (station === 'talk_brian') {
      markResidentMetInSave('brian');
      hideout.startBrianTalk();
      this.emitTelemetry();
      return;
    }
    if (station === 'talk_mark') {
      markResidentMetInSave('mark');
      hideout.startMarkTalk();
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
    this.emberRebirth.markEncounterReset();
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
    this.emberRebirth.markEncounterReset();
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
        onChoiceMade: (heroId, outcome, witnessType, witnessWeight) => {
          const prev = loadStorySave()?.choices.heroes[heroId];
          const updated = recordBossDefeatInSave(heroId, outcome, witnessType, witnessWeight);
          this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
          this.emberRebirth.syncAbsorbedHeroCount(this.heroPowers.getAbsorbedCount());
          this.halesHideout?.syncGenomeHelix(updated.choices.heroes);
          this.halesHideout?.setDrakeOutcome(updated.choices.heroes['drake'] ?? null);
          if (!prev) {
            const slotNum = this.heroPowers.getSlotNumberForPower('phoenix_cry');
            const name = outcome === 'absorbed' ? BALANCE.heroPowers.drake.absorb.name : BALANCE.heroPowers.drake.spare.name;
            this.powerUnlockBannerText = `${name.toUpperCase()} UNLOCKED: Equipped to slot ${slotNum || 1}. Hold Tab to change your loadout.`;
            this.powerUnlockBannerTimer = 6.8;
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
          addVaultFragmentInSave('drake_broadcast');
          this.cachedAct2Telemetry = null;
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
    this.halesHideout?.setDrakeOutcome(owSave?.choices.heroes['drake'] ?? null);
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
    this.emberRebirth.markEncounterReset();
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
    this.emberRebirth.markEncounterReset();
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
        onChoiceMade: (heroId, outcome, witnessType, witnessWeight) => {
          const prev = loadStorySave()?.choices.heroes[heroId];
          const updated = recordBossDefeatInSave(heroId, outcome, witnessType, witnessWeight);
          if (outcome === 'spared') {
            setEmilyNestScarInSave(true);
            this.halesHideout?.setEmilyNestScar(true);
          }
          this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
          this.emberRebirth.syncAbsorbedHeroCount(this.heroPowers.getAbsorbedCount());
          this.halesHideout?.syncGenomeHelix(updated.choices.heroes);
          this.halesHideout?.setEmilyOutcome(outcome, true);
          if (!prev) {
            const slotNum = this.heroPowers.getSlotNumberForPower('blink_surge');
            const name = outcome === 'absorbed' ? BALANCE.heroPowers.emily.absorb.name : BALANCE.heroPowers.emily.spare.name;
            this.powerUnlockBannerText = `${name.toUpperCase()} UNLOCKED: Equipped to slot ${slotNum || 2}. Hold Tab to change your loadout.`;
            this.powerUnlockBannerTimer = 6.8;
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
          addVaultFragmentInSave('emily_subject04');
          this.cachedAct2Telemetry = null;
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
    this.setPaused(false);
    this.disposeActiveMission();
    this.missionGameOver = false;
    this.mission5FailReason = null;
    this.mission5FailTimer = 0;
    this.mission5LastCheckpoint = checkpoint;
    this.combat.reset();
    this.playerController.revive();
    this.playerController.clearInputs();
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;
    this.hitPauseTimer = 0;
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
        onPassphraseBonus: () => {
          setHollowCityPassphraseBonusInSave(true);
          this.cachedAct2Telemetry = null;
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

  public startMission6PartA(
    checkpoint: StoryCheckpointId = 'mission6_part_a_intro',
  ): void {
    this.setPaused(false);
    this.disposeActiveMission();
    this.missionGameOver = false;
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;
    this.hitPauseTimer = 0;
    this.combat.reset();
    this.playerController.revive();
    this.playerController.clearInputs();
    this.playerController.setMaxFlightAltitude(320);
    this.abilityManager.unlockPower('flight');
    this.abilityManager.unlockPower('telekinesis');
    this.abilityManager.unlockPower('lightning');
    this.abilityManager.unlockPower('fire');
    updateStoryCheckpoint(checkpoint, { currentMission: 'mission6' });

    this.mission6PartA = new Mission6PartAController(
      this.scene,
      this.playerController,
      this.sound,
      this.collisionWorld,
      this.particles,
      this.meridianSkyway,
      {
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onCheckpointReached: (cp) => {
          updateStoryCheckpoint(cp, { currentMission: 'mission6' });
        },
        onDamagePlayer: (amount, knockDir) => {
          if (this.isInvincible) return;
          this.playerController.health = Math.max(0, this.playerController.health - amount);
          this.playerController.velocity.addScaledVector(knockDir, 18);
          this.thirdPersonCam.addShake(0.32);
          if (this.playerController.health <= 0) {
            this.handleMissionHealthDepleted();
          }
        },
      },
      checkpoint,
    );

    this.gameMode = 'mission6_part_a';
    this.applyWorldVisibilityForMode('mission6_part_a');
    this.abilityManager.flight.activate(this.abilityContext);
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );
    this.emitTelemetry();
  }

  public startMission6PartB(
    checkpoint: StoryCheckpointId = 'mission6_part_b_boss',
    lastBossOverride?: BossOrderEntry | null,
    defeatedBeforeOverride?: number,
  ): void {
    this.setPaused(false);
    this.disposeActiveMission();
    this.missionGameOver = false;
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;
    this.hitPauseTimer = 0;
    this.mission6LastCheckpoint = checkpoint;
    this.combat.reset();
    this.playerController.revive();
    this.playerController.clearInputs();
    this.playerController.setMaxFlightAltitude(320);
    this.abilityManager.unlockPower('flight');
    this.abilityManager.unlockPower('telekinesis');
    this.abilityManager.unlockPower('lightning');
    this.abilityManager.unlockPower('fire');
    this.emberRebirth.visible = true;
    this.emberRebirth.deferBurnout = true;
    updateStoryCheckpoint(checkpoint, { currentMission: 'mission6' });

    // Pin chunks around the Skyway Bridge & West Headland toll plaza so nothing pops in/out
    this.worldStream.pinArea(-580, 620, 480);

    const partB = new Mission6PartBController(
      this.scene,
      this.collisionWorld,
      this.meridianSkyway,
      this.playerController,
      this.sound,
      this.particles,
      this.sungaze,
      {
        onShakeCamera: (amount) => this.thirdPersonCam.addShake(amount),
        onCheckpointReached: (cp) => {
          this.mission6LastCheckpoint = cp;
          updateStoryCheckpoint(cp, { currentMission: 'mission6' });
        },
        onDamagePlayer: (amount, knockDir) => {
          if (
            this.isInvincible ||
            this.missionRebirthInvulnTimer > 0 ||
            this.missionGameOver ||
            this.mission6PartB?.isInputBlocked()
          ) {
            return;
          }
          this.playerController.health = Math.max(0, this.playerController.health - amount);
          this.playerController.velocity.addScaledVector(knockDir, 18);
          this.thirdPersonCam.addShake(0.32);
          if (this.playerController.health <= 0) {
            this.handleMissionHealthDepleted();
          }
        },
        onAddEmberFill: (units) => {
          this.emberRebirth.addFill(units);
        },
        onForceFillEmber: () => {
          this.emberRebirth.fillFull();
        },
        isEmberFull: () => this.emberRebirth.isFull(),
        onBeginSyncFlare: () => {
          this.emberRebirth.beginScriptedSyncFlare();
        },
        onEndSyncFlare: () => {
          this.emberRebirth.endScriptedFlareTime();
        },
        isPlayerParrying: () => this.combat.isGuarding(),
        onParrySuccess: () => {
          this.emberRebirth.addFill(BALANCE.mission6PartB.phase1ParryEmberFill);
          this.sound.playGuardDeflect();
        },
        onChoiceMade: (heroId, outcome, witnessType, witnessWeight) => {
          const prev = loadStorySave()?.choices.heroes[heroId];
          const updated = recordBossDefeatInSave(heroId, outcome, witnessType, witnessWeight);
          this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
          this.emberRebirth.syncAbsorbedHeroCount(this.heroPowers.getAbsorbedCount());
          this.halesHideout?.syncGenomeHelix(updated.choices.heroes);
          this.halesHideout?.setBrianOutcome(outcome, true);
          if (!prev) {
            const slotNum = this.heroPowers.getSlotNumberForPower('zero_freeze');
            const name =
              outcome === 'absorbed'
                ? BALANCE.heroPowers.brian.absorb.name
                : BALANCE.heroPowers.brian.spare.name;
            this.powerUnlockBannerText = `${name.toUpperCase()} UNLOCKED: Equipped to slot ${slotNum || 4}. Hold Tab to change your loadout.`;
            this.powerUnlockBannerTimer = 7.0;
            if (
              outcome === 'spared' &&
              !this.sonicBoomTutorialShown &&
              this.heroPowers.hasBothAfterburnAndPhoenixCry()
            ) {
              this.sonicBoomTutorialShown = true;
              this.showTutorialToast(MISSION6B_LINES.sonicBoomTutorial, 6.0);
            }
          }
        },
        onMissionComplete: (stats) => {
          const save = ensureStorySave();
          this.emberRebirth.flushDeferredBurnout();
          updateStoryCheckpoint('open_world', {
            currentMission: 'open_world',
            openWorldUnlocked: true,
            skywayBridgeStatus: 'closed',
            mission6Stats: {
              elapsedSeconds: stats.elapsedSeconds,
              parries: stats.parries,
              choice: stats.choice,
            },
          });
          if (!save.act2Completed.includes('zero_second')) {
            toggleAct2MissionCompleteInSave('zero_second');
          }
          addVaultFragmentInSave('brian_manifest');
          collectKillaFileInSave('kf-brian-manifest', 0);
          this.meridianSkyway.restoreBridgeAndTraffic();
          this.worldStream.clearPin();
          this.devRunSkywayValidator();
          this.devRunWorldValidator();
          this.bridgeReopenTimer = BALANCE.mission6PartB.bridgeReopenDelaySec;
          this.act2Landmarks.setTempoDefeated(true, false);
          this.cachedAct2Telemetry = null;
          this.emitTelemetry();
        },
      },
      checkpoint,
      lastBossOverride,
      defeatedBeforeOverride,
    );
    this.mission6PartB = partB;
    this.collisionWorld.setTerrainHeightFn((x, z) => partB.getGroundHeight(x, z));

    this.gameMode = 'mission6_part_b';
    this.applyWorldVisibilityForMode('mission6_part_b');
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );
    this.emitTelemetry();
  }

  public completeMission6ToCity(): void {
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
    this.heroPowers.syncChoices(owSave?.choices.heroes ?? {}, owSave?.equippedLoadout);
    this.emberRebirth.syncAbsorbedHeroCount(this.heroPowers.getAbsorbedCount());
    this.halesHideout?.setDrakeOutcome(owSave?.choices.heroes['drake'] ?? null);
    this.halesHideout?.setEmilyOutcome(
      owSave?.choices.heroes['emily'] ?? null,
      Boolean(owSave?.act2Completed.includes('blinkstorm')),
    );
    this.halesHideout?.setKaiOutcome(
      owSave?.choices.heroes['kai'] ?? null,
      Boolean(owSave?.act2Completed.includes('hollow_city')),
    );
    this.halesHideout?.setBrianOutcome(owSave?.choices.heroes['brian'] ?? null, true);
    this.act2Landmarks.setTempoDefeated(
      true,
      owSave?.skywayBridgeStatus === 'reopened',
    );
    this.meridianSkyway.setTrafficVisible(true);

    this.collisionWorld.setTerrainHeightFn(getTerrainHeight);
    this.dynamicObjects.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setWorldBounds(WORLD_COUNTRY_BOUNDS);
    this.playerController.setCutsceneLock(false, false);
    this.applyUnlockedPowersFromSave(true);
    this.applySavedUpgrades(false);
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.cityMissionMarkers.resetEntryCooldown(2.8);
    this.act2Landmarks.resetEntryCooldown(2.8);

    const endPos = new THREE.Vector3();
    const endFwd = new THREE.Vector3();
    const endRight = new THREE.Vector3();
    this.meridianSkyway.sampleAt(SKYWAY_BRIDGE_T_END, endPos, endFwd, endRight);
    const yaw = Math.atan2(endFwd.x, endFwd.z);

    this.gameMode = 'open_world';
    this.applyWorldVisibilityForMode('open_world');
    this.playerController.setSpawnPoint(endPos.x, endPos.y + 0.35, endPos.z, yaw);
    this.playerController.teleportTo(endPos.x, endPos.y + 0.35, endPos.z, yaw);
    this.thirdPersonCam.resetBehind(yaw, this.playerController.position);
    this.interactiveWorld.showBanner(MISSION6B_LINES.tickerClosed, 6.0);
    this.emitTelemetry();
  }

  public startMission5PartB(
    checkpoint: StoryCheckpointId = 'mission5_part_b_mindscape',
    carryStats?: { timesSpotted?: number; blocksFreed?: number },
  ): void {
    this.setPaused(false);
    this.disposeActiveMission();
    this.missionGameOver = false;
    this.mission5FailReason = null;
    this.mission5FailTimer = 0;
    this.mission5LastCheckpoint = checkpoint;
    this.combat.reset();
    this.playerController.revive();
    this.playerController.clearInputs();
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;
    this.hitPauseTimer = 0;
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
        onChoiceMade: (heroId, outcome, witnessType, witnessWeight) => {
          const prev = loadStorySave()?.choices.heroes[heroId];
          const updated = recordBossDefeatInSave(heroId, outcome, witnessType, witnessWeight);
          this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
          this.emberRebirth.syncAbsorbedHeroCount(this.heroPowers.getAbsorbedCount());
          this.halesHideout?.syncGenomeHelix(updated.choices.heroes);
          this.halesHideout?.setKaiOutcome(outcome, true);
          if (!prev) {
            const slotNum = this.heroPowers.getSlotNumberForPower('hollow_pulse');
            const name = outcome === 'absorbed' ? BALANCE.heroPowers.kai.absorb.name : BALANCE.heroPowers.kai.spare.name;
            this.powerUnlockBannerText = `${name.toUpperCase()} UNLOCKED: Equipped to slot ${slotNum || 3}. Hold Tab to change your loadout.`;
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
          addVaultFragmentInSave('kai_vault_codes');
          this.cachedAct2Telemetry = null;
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
    this.halesHideout?.setDrakeOutcome(owSave?.choices.heroes['drake'] ?? null);
    this.halesHideout?.setEmilyOutcome(
      owSave?.choices.heroes['emily'] ?? null,
      Boolean(owSave?.act2Completed.includes('blinkstorm')),
    );
    this.halesHideout?.setKaiOutcome(owSave?.choices.heroes['kai'] ?? null, true);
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
    this.halesHideout?.setDrakeOutcome(owSave?.choices.heroes['drake'] ?? null);
    this.halesHideout?.setEmilyOutcome(owSave?.choices.heroes['emily'] ?? null, true);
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
      this.gameMode !== 'training_yard' &&
      this.gameMode !== 'mission3_part_b' &&
      this.gameMode !== 'mission4_part_a' &&
      this.gameMode !== 'mission4_part_b' &&
      this.gameMode !== 'mission5_part_a' &&
      this.gameMode !== 'mission5_part_b' &&
      this.gameMode !== 'mission6_part_a' &&
      this.gameMode !== 'mission6_part_b' &&
      this.gameMode !== 'mission7_part_a' &&
      this.gameMode !== 'mission8'
    ) {
      return false;
    }

    const powerId = this.heroPowers.getPowerIdInSlot(slot);
    if (!powerId) return false;

    // Fusion window detection: two distinct powers pressed within 1.0s
    const nowMs = performance.now();
    const prevPress = this.lastSlotPress;
    this.lastSlotPress = { powerId, timeMs: nowMs };
    if (
      prevPress &&
      prevPress.powerId !== powerId &&
      nowMs - prevPress.timeMs <= BALANCE.loadout.fusionWindowSeconds * 1000
    ) {
      const fusion = resolveFusion(prevPress.powerId, powerId, this.devFusionsEnabled);
      if (fusion) {
        this.lastSlotPress = null;
        this.fusionBannerText = `FUSION: ${fusion.name.toUpperCase()}`;
        this.fusionBannerTimer = 3.2;
        const p = this.playerController.position;
        this.particles.emitBurst(p.clone().add(new THREE.Vector3(0, 1.2, 0)), 44, 0xf59e0b, 12.0, 0.9, 5, 1.6);
        this.particles.spawnShockwave(p.clone().add(new THREE.Vector3(0, 0.4, 0)), 0x38bdf8, 1.0, 12.0, 0.55);
        this.sound.playRebirthFlame();
        this.thirdPersonCam.addShake(0.45);
        const dir = new THREE.Vector3();
        this.thirdPersonCam.camera.getWorldDirection(dir).normalize();
        if (!this.playerController.isFlying()) {
          dir.y = 0;
          dir.normalize();
        }
        if (fusion.id === 'dev_solar_blink') {
          const dest = p.clone().addScaledVector(dir, 14);
          this.playerController.teleportTo(dest.x, dest.y, dest.z, this.playerController.facingYaw);
        } else if (fusion.id === 'sonic_boom') {
          const sb = BALANCE.sonicBoom;
          const dest = p.clone().addScaledVector(dir, sb.dashDistanceMeters);
          if (!this.playerController.isFlying()) {
            dest.y = this.collisionWorld.getTerrainY(dest.x, dest.z) + 0.15;
          }
          this.playerController.teleportTo(dest.x, dest.y, dest.z, this.playerController.facingYaw);
          this.particles.emitBurst(dest.clone().add(new THREE.Vector3(0, 1.1, 0)), 52, 0xfacc15, 16.0, 0.85, 4, 1.8);
          this.particles.spawnShockwave(dest.clone().add(new THREE.Vector3(0, 0.35, 0)), 0xf97316, 1.0, sb.blastRadiusMeters, 0.55);
          this.sound.playDrakeRumble();
          const dmg = sb.damage * this.combat.damageMultiplier;
          if (this.gameMode === 'mission6_part_b' && this.mission6PartB) {
            this.mission6PartB.handlePlayerImpact(dest, sb.blastRadiusMeters, dmg);
          } else if (this.gameMode === 'mission8' && this.mission8?.active) {
            this.mission8.recordPlayerMove('sonic_boom');
            this.mission8.damageMark(dmg, dest);
          } else {
            for (const e of this.getActiveHostileEnemies()) {
              const d = e.position.distanceTo(dest);
              if (d <= sb.blastRadiusMeters) {
                e.staggerTimer = Math.max(e.staggerTimer, sb.staggerSeconds);
                e.onDamage({
                  targetId: e.id,
                  amount: dmg,
                  hitPoint: e.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
                  direction: e.position.clone().sub(dest).normalize(),
                  sourceAbility: 'fire',
                  chainDepth: 0,
                });
              }
            }
          }
        }
        this.emitTelemetry();
        return true;
      }
    }

    if (powerId === 'blink_surge') {
      const forward = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(forward).normalize();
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

      if (res.isChainPyre) {
        // BLINK PYRE: chain-teleport up to 3 enemies, exploding at each
        const alive = this.getActiveHostileEnemies();
        const targets = alive
          .filter((e) => e.position.distanceTo(this.playerController.position) <= res.chainRange)
          .sort((a, b) => a.position.distanceTo(this.playerController.position) - b.position.distanceTo(this.playerController.position))
          .slice(0, res.maxChains);
        const dmg = res.damage * this.combat.damageMultiplier;
        for (const t of targets) {
          const tp = t.position.clone();
          this.particles.emitBurst(tp.clone().add(new THREE.Vector3(0, 1.1, 0)), 26, 0x991b1b, 10, 0.65, 2, 1.4);
          this.particles.spawnShockwave(tp.clone().add(new THREE.Vector3(0, 0.25, 0)), 0xef4444, 0.5, res.blastRadius, 0.45);
          t.staggerTimer = Math.max(t.staggerTimer, res.stunDuration);
          t.onDamage({
            targetId: t.id,
            amount: dmg,
            hitPoint: tp.clone().add(new THREE.Vector3(0, 1.0, 0)),
            direction: new THREE.Vector3(0, 1, 0),
            sourceAbility: 'fire',
            chainDepth: 0,
          });
          this.playerController.teleportTo(tp.x + 1.2, tp.y, tp.z, this.playerController.facingYaw);
        }
        if (targets.length === 0) {
          this.playerController.teleportTo(res.destination.x, res.destination.y, res.destination.z, this.playerController.facingYaw);
        }
      } else {
        // FLASHPOINT: blink + burning decoy drawing fire
        if (res.spawnsDecoy) {
          this.heroPowers.spawnDecoy(res.origin, BALANCE.heroPowers.emily.spare.decoyDurationSeconds);
        }
        this.playerController.teleportTo(
          res.destination.x,
          res.destination.y,
          res.destination.z,
          this.playerController.facingYaw,
        );
      }
      this.thirdPersonCam.addShake(res.variant === 'scorched' ? 0.52 : 0.32);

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
        if (this.mission5PartB.tryPullbackBlink(res.origin)) {
          this.playerController.teleportTo(
            res.origin.x,
            res.origin.y,
            res.origin.z,
            this.playerController.facingYaw,
          );
          this.showTutorialToast('KAI LATTICE: Blink snapped back!', 2.2);
        } else {
          this.mission5PartB.handlePlayerImpact(res.origin, res.blastRadius, dmg);
        }
      } else if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
        this.mission6PartA.handleFlashpointBlast(res.origin, res.blastRadius, dmg);
      } else if (this.gameMode === 'mission6_part_b' && this.mission6PartB) {
        if (this.mission6PartB.tryCounterFlashpoint(res.destination)) {
          this.showTutorialToast('TEMPO ALREADY AT YOUR DESTINATION!', 2.2);
        } else {
          this.mission6PartB.handlePlayerImpact(res.origin, res.blastRadius, dmg);
        }
      } else if (this.gameMode === 'mission7_part_a' && this.theVault) {
        this.theVault.tryBreakHollowPlateByPower('blink', res.destination);
      } else if (this.gameMode === 'mission8' && this.mission8?.active) {
        this.mission8.recordPlayerMove('blink_surge');
        this.mission8.damageMark(dmg, res.origin);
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

    if (powerId === 'hollow_pulse') {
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
      if (this.gameMode === 'mission7_part_a' && this.theVault) {
        if (res.variant === 'resonance') {
          this.theVault.tryBreakHollowPlateByPower('ember_link', this.playerController.position);
          if (this.theVault.tryEmberLinkCalm(this.playerController.position, forward)) {
            this.emitTelemetry();
            return true;
          }
        } else {
          this.theVault.tryBreakHollowPlateByPower('puppet_fire', this.playerController.position);
          this.theVault.tryPuppetFireOnDiscard(this.playerController.position);
        }
      }
      if (this.gameMode === 'open_world' || this.gameMode === 'training_yard') {
        const enemies = this.getActiveHostileEnemies();
        const picked = enemies
          .map((e) => {
            const toE = e.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(res.origin);
            const dist = toE.length();
            if (dist > res.range) return null;
            const angle = toE.clone().normalize().angleTo(res.direction);
            if (angle > 0.72 && res.maxTargets === 1) return null;
            return { e, score: dist + angle * 12 };
          })
          .filter((x): x is { e: (typeof enemies)[number]; score: number } => x !== null)
          .sort((a, b) => a.score - b.score)
          .slice(0, res.maxTargets);

        for (const item of picked) {
          this.emberLinkedEnemies.set(item.e.id, {
            remainingSec: res.durationSec,
            attackTimer: 0.45,
            fxTimer: 0.12,
            variant: res.variant,
            explosionRadius: res.explosionRadius,
            explosionDamage: res.explosionDamage,
          });
          this.particles.emitBurst(
            item.e.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
            20,
            res.variant === 'scorched' ? 0x991b1b : 0xa855f7,
            7.0,
            0.65,
            1.4,
            1.2,
          );
        }
        if (picked.length > 0) {
          this.interactiveWorld.showBanner(
            res.variant === 'scorched'
              ? `PUPPET FIRE — ${picked.length} CONTROLLED (EXPLODE ON EXPIRY)`
              : 'EMBER LINK — TARGET SEIZED (8s)',
            2.4,
          );
        }
        if (res.calmsCreatures && picked.length === 0) {
          this.emberRebirth.addFill(BALANCE.emberGauge.fillRates.civilianSaved);
          this.interactiveWorld.showBanner('EMBER LINK — AREA CALMED', 2.0);
        }
      } else if (this.gameMode === 'mission3_part_b' && this.mission3PartB) {
        if (this.mission3PartB.isAntiControlActive()) {
          this.showTutorialToast("KLAXON'S SCREAM SHATTERS MIND CONTROL!", 2.4);
          this.thirdPersonCam.addShake(0.45);
        } else {
          const mid = res.origin.clone().addScaledVector(res.direction, 10);
          this.mission3PartB.handlePlayerImpact(mid, 6.0, 35);
        }
      } else if (this.gameMode === 'mission4_part_b' && this.mission4PartB) {
        if (this.mission4PartB.tryBlinkDodgeLink()) {
          this.showTutorialToast('BLINK SLIPPED OUT OF EMBER LINK!', 2.4);
        } else {
          const mid = res.origin.clone().addScaledVector(res.direction, 10);
          this.mission4PartB.handlePlayerImpact(mid, 6.0, 35);
        }
      } else if (this.gameMode === 'mission5_part_b' && this.mission5PartB) {
        const mid = res.origin.clone().addScaledVector(res.direction, 10);
        this.mission5PartB.handlePlayerImpact(mid, 6.0, 50);
      } else if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
        this.mission6PartA.handleEmberLink(
          res.origin,
          res.direction,
          res.range,
          res.durationSec,
          res.variant,
        );
      } else if (this.gameMode === 'mission6_part_b' && this.mission6PartB) {
        if (this.mission6PartB.isImmuneToEmberLink()) {
          this.showTutorialToast('TEMPO IS TOO FAST FOR EMBER LINK!', 2.2);
        } else {
          const mid = res.origin.clone().addScaledVector(res.direction, 10);
          this.mission6PartB.handlePlayerImpact(mid, 6.0, 35);
        }
      } else if (this.gameMode === 'mission8' && this.mission8?.active) {
        const mid = res.origin.clone().addScaledVector(res.direction, 10);
        this.mission8.recordPlayerMove('ember_link');
        this.mission8.damageMark(35 * this.combat.damageMultiplier, mid);
      }
      this.emitTelemetry();
      return true;
    }

    if (powerId === 'phoenix_cry') {
      const forward = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(forward).normalize();
      const res = this.heroPowers.triggerPhoenixCry(
        this.playerController.position,
        forward,
        this.sound,
        this.particles,
      );
      if (!res) return false;
      this.thirdPersonCam.addShake(res.variant === 'scorched' ? 0.56 : 0.34);

      if (this.gameMode === 'training_yard' && res.shattersGlassAndLocks) {
        if (this.trainingYard.shatterGlassAndLocks(res.origin, res.range)) {
          this.showTutorialToast('PHOENIX CRY: Glass cage & lock shattered — civilian freed!', 3.6);
          this.emberRebirth.addFill(BALANCE.emberGauge.fillRates.civilianSaved);
        }
      }
      if (this.gameMode === 'mission7_part_a' && this.theVault) {
        // Glass-shattering disabled inside Vault corridors; sound breaks Hollow armor plate or staggers Discards
        this.theVault.tryBreakHollowPlateByPower('sound', res.origin);
        this.theVault.hitDiscardsNear(res.origin, res.range * 0.75, res.damage * 0.7, true);
      }

      const matchesHit = (targetPos: THREE.Vector3): boolean => {
        const toT = targetPos.clone().sub(res.origin);
        const dist = toT.length();
        if (dist > res.range) return false;
        if (res.is360Firestorm) return true;
        return toT.normalize().angleTo(res.direction) <= res.halfAngleRad;
      };

      if (this.gameMode === 'mission3_part_b' && this.mission3PartB) {
        const drakePos = this.mission3PartB.layout.drakeGroup.position;
        if (matchesHit(drakePos)) {
          this.mission3PartB.handlePlayerImpact(drakePos, 5.0, res.damage * this.combat.damageMultiplier);
        }
      }
      if (this.gameMode === 'mission4_part_a' && this.mission4PartA) {
        this.mission4PartA.handlePhoenixCry(
          res.origin,
          res.direction,
          res.is360Firestorm ? Math.PI : res.halfAngleRad,
          res.range,
          res.damage * this.combat.damageMultiplier,
          res.staggerDuration,
        );
      }
      if (this.gameMode === 'mission4_part_b' && this.mission4PartB) {
        this.mission4PartB.handlePhoenixCry(
          res.origin,
          res.direction,
          res.range,
          res.damage * this.combat.damageMultiplier,
        );
      }
      if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
        this.mission6PartA.handlePhoenixCry(
          res.origin,
          res.direction,
          res.is360Firestorm ? Math.PI : res.halfAngleRad,
          res.range,
          res.damage * this.combat.damageMultiplier,
        );
      }
      if (this.gameMode === 'mission6_part_b' && this.mission6PartB) {
        if (this.mission6PartB.tryCounterPhoenixCry()) {
          this.showTutorialToast('TEMPO OUTRAN THE SONIC CONE!', 2.2);
        } else {
          const mid = res.origin.clone().addScaledVector(res.direction, res.range * 0.45);
          this.mission6PartB.handlePlayerImpact(
            mid,
            res.range * 0.55,
            res.damage * this.combat.damageMultiplier,
          );
        }
      }
      if (this.gameMode === 'mission5_part_a' && this.mission5PartA) {
        const mid = res.origin.clone().addScaledVector(res.direction, res.range * 0.48);
        this.mission5PartA.applyPlayerAttackAt(mid, res.range * 0.55, res.damage * this.combat.damageMultiplier);
      }
      if (this.gameMode === 'mission5_part_b' && this.mission5PartB) {
        if (this.mission5PartB.areCopiesDeaf()) {
          this.showTutorialToast('MARIONETTE COPIES ARE DEAF TO SONIC BLASTS!', 2.4);
        } else {
          const mid = res.origin.clone().addScaledVector(res.direction, res.range * 0.48);
          this.mission5PartB.handlePlayerImpact(mid, res.range * 0.55, res.damage * this.combat.damageMultiplier);
        }
      }
      if (this.gameMode === 'mission8' && this.mission8?.active) {
        this.mission8.notifyCryUsedInThinAir();
        this.mission8.recordPlayerMove('phoenix_cry');
        const mid = res.origin.clone().addScaledVector(res.direction, res.range * 0.45);
        const thinAirScale = this.mission8.getTelemetry().phase === 'phase3' ? 0.45 : 1.0;
        this.mission8.damageMark(res.damage * this.combat.damageMultiplier * thinAirScale, mid);
      }
      if (this.gameMode === 'open_world' || this.gameMode === 'training_yard') {
        const enemies = this.getActiveHostileEnemies();
        for (const e of enemies) {
          if (!matchesHit(e.position.clone().add(new THREE.Vector3(0, 1, 0)))) continue;
          const dirE = e.position.clone().sub(res.origin).normalize();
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
        if (this.gameMode === 'open_world') {
          const midPoint = res.origin.clone().addScaledVector(res.direction, res.range * 0.48);
          this.openWorldActivities.handlePlayerPowerOrStrikeImpact(midPoint, res.range * 0.55, res.damage * this.combat.damageMultiplier);
          this.checkCivicAssist(midPoint, res.range * 0.55, res.damage * this.combat.damageMultiplier);
          this.cityShopSystem.applyDamageAt(midPoint, res.range * 0.55, res.damage * this.combat.damageMultiplier);
        }
      }
      this.emitTelemetry();
      return true;
    }

    if (powerId === 'zero_freeze') {
      const triggered = this.heroPowers.triggerBrianPower(
        this.playerController.position,
        this.sound,
        this.particles,
      );
      if (!triggered) return false;
      if (triggered.kind === 'afterburn') {
        this.afterburnTimer = triggered.res.durationSec;
        this.afterburnTrailTimer = 0;
        this.thirdPersonCam.addShake(0.32);
        this.interactiveWorld.showBanner('AFTERBURN — TIME SLOWED', 2.2);
      } else {
        this.stoppedClockTimer = triggered.res.durationSec;
        this.sound.setTimeFrozenSound(true);
        this.thirdPersonCam.addShake(0.45);
        this.interactiveWorld.showBanner('STOPPED CLOCK — 5s FREEZE', 2.4);
      }
      if (this.gameMode === 'mission7_part_a' && this.theVault) {
        this.theVault.tryBreakHollowPlateByPower('time_slow', this.playerController.position);
      }
      this.emitTelemetry();
      return true;
    }

    if (powerId === 'vanguard_slam') {
      const groundY = this.collisionWorld.getTerrainY(
        this.playerController.position.x,
        this.playerController.position.z,
      );
      const res = this.heroPowers.triggerVanguardSlam(
        this.playerController.position,
        groundY,
        this.sound,
        this.particles,
      );
      if (!res) return false;
      this.thirdPersonCam.addShake(res.armorBreak ? 0.52 : 0.4);
      for (const e of this.getActiveHostileEnemies()) {
        if (e.position.distanceTo(res.origin) <= res.blastRadius) {
          e.staggerTimer = Math.max(e.staggerTimer, res.staggerSeconds);
          e.onDamage({
            targetId: e.id,
            amount: res.damage,
            hitPoint: e.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
            direction: e.position.clone().sub(res.origin).normalize(),
            sourceAbility: 'fire',
            chainDepth: 0,
          });
        }
      }
      if (this.mission8?.active) {
        this.mission8.recordPlayerMove('vanguard_slam');
        this.mission8.damageMark(res.damage, res.origin);
      }
      this.interactiveWorld.showBanner(
        res.armorBreak ? 'METEOR IMPACT — ARMOR BROKEN' : 'TITANFALL — CIVILIANS SHIELDED',
        2.4,
      );
      this.emitTelemetry();
      return true;
    }

    return false;
  }

  public triggerHeroCallIn(slot: number): boolean {
    const pid = this.heroPowers.getPowerIdInSlot(slot);
    if (!pid) return false;
    const def = this.heroPowers.getDef(pid);
    if (!def) return false;
    const res = this.heroPowers.consumeCallInCooldown(def.heroId);
    if (!res) return false;

    const p = this.playerController.position;
    this.callInBannerText = `${def.heroId.toUpperCase()}: ${res.line}`;
    this.callInBannerTimer = 3.2;

    if (def.heroId === 'drake') {
      this.sound.playDrakeRumble();
      this.particles.spawnShockwave(p.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xf59e0b, 1.0, BALANCE.callIns.drake.rangeMeters, 0.65);
      for (const e of this.getActiveHostileEnemies()) {
        if (e.position.distanceTo(p) <= BALANCE.callIns.drake.rangeMeters) {
          e.staggerTimer = Math.max(e.staggerTimer, BALANCE.callIns.drake.staggerSeconds);
          e.onDamage({
            targetId: e.id,
            amount: BALANCE.callIns.drake.damage,
            hitPoint: e.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
            direction: e.position.clone().sub(p).normalize(),
            sourceAbility: 'fire',
            chainDepth: 0,
          });
        }
      }
    } else if (def.heroId === 'emily') {
      const forward = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(forward).normalize();
      forward.y = 0;
      if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
      forward.normalize();
      const dest = p.clone().addScaledVector(forward, 14);
      this.particles.emitBurst(p.clone().add(new THREE.Vector3(0, 1.0, 0)), 22, 0x14b8a6, 8, 0.6, 2, 1.2);
      this.playerController.teleportTo(dest.x, dest.y, dest.z, this.playerController.facingYaw);
      this.particles.emitBurst(dest.clone().add(new THREE.Vector3(0, 1.0, 0)), 22, 0x14b8a6, 8, 0.6, 2, 1.2);
      this.sound.playFlashTravel();
    } else if (def.heroId === 'kai') {
      const enemies = this.getActiveHostileEnemies();
      const target = enemies.find((e) => e.position.distanceTo(p) <= BALANCE.callIns.kai.rangeMeters);
      if (target) {
        this.emberLinkedEnemies.set(target.id, {
          remainingSec: BALANCE.callIns.kai.controlSeconds,
          attackTimer: 0.45,
          fxTimer: 0.12,
          variant: 'resonance',
          explosionRadius: 0,
          explosionDamage: 0,
        });
      }
      this.particles.emitBurst(p.clone().add(new THREE.Vector3(0, 1.4, 0)), 18, 0xa855f7, 6, 0.55, 2, 1.0);
    } else if (def.heroId === 'brian') {
      const cfg = BALANCE.callIns.brian;
      const forward = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(forward).normalize();
      forward.y = 0;
      if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
      forward.normalize();
      const end = p.clone().addScaledVector(forward, cfg.rangeMeters);
      for (let s = 0; s <= 5; s++) {
        const sp = p.clone().lerp(end, s / 5);
        sp.y += 1.0;
        this.particles.emitBurst(sp, 8, 0xfacc15, 7.0, 0.35, 0.5, 1.0);
      }
      this.sound.playFlashTravel();
      for (const e of this.getActiveHostileEnemies()) {
        const toE = e.position.clone().sub(p);
        const along = toE.dot(forward);
        if (along < 0 || along > cfg.rangeMeters) continue;
        const perpSq = toE.lengthSq() - along * along;
        if (perpSq <= cfg.hitRadiusMeters * cfg.hitRadiusMeters) {
          e.staggerTimer = Math.max(e.staggerTimer, cfg.slowSeconds);
          e.onDamage({
            targetId: e.id,
            amount: cfg.damage,
            hitPoint: e.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
            direction: forward.clone(),
            sourceAbility: 'fire',
            chainDepth: 0,
          });
        }
      }
    } else if (def.heroId === 'mark') {
      const cfg = BALANCE.callIns.mark;
      this.particles.spawnShockwave(p.clone().add(new THREE.Vector3(0, 0.35, 0)), 0x38bdf8, 1.2, cfg.rangeMeters, 0.65);
      this.particles.emitBurst(p.clone().add(new THREE.Vector3(0, 1.4, 0)), 34, 0x38bdf8, 13.0, 0.6, 3.0, 1.5);
      this.sound.playHeavyChunkHit();
      for (const e of this.getActiveHostileEnemies()) {
        if (e.position.distanceTo(p) <= cfg.rangeMeters) {
          e.staggerTimer = Math.max(e.staggerTimer, cfg.staggerSeconds);
          e.onDamage({
            targetId: e.id,
            amount: cfg.damage,
            hitPoint: e.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
            direction: e.position.clone().sub(p).normalize(),
            sourceAbility: 'fire',
            chainDepth: 0,
          });
        }
      }
    }
    this.emitTelemetry();
    return true;
  }

  public equipLoadoutSlot(slotIndex: number, powerId: HeroPowerId | null): void {
    const updated = setEquippedLoadoutSlotInSave(slotIndex, powerId);
    this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public devFillEmberGauge(): void {
    this.emberRebirth.fillFull();
    this.emitTelemetry();
  }

  public devEmptyEmberGauge(): void {
    this.emberRebirth.emptyGauge();
    this.emitTelemetry();
  }

  public devAdjustEmberSegments(delta: number): void {
    this.emberRebirth.addExtraSegments(delta);
    this.emitTelemetry();
  }

  public devSetBurnout(active: boolean): void {
    if (active) {
      this.emberRebirth.startBurnout();
      const effMax = this.emberRebirth.getEffectiveMaxHealth(this.baseMaxHealth);
      this.playerController.setMaxHealth(effMax);
      this.playerCharacter.setBurnoutState(true, this.atmosphere.getElapsedTime());
    } else {
      this.emberRebirth.endBurnout();
      this.playerController.setMaxHealth(this.baseMaxHealth);
      this.playerCharacter.setBurnoutState(false, this.atmosphere.getElapsedTime());
    }
    this.emitTelemetry();
  }

  public devToggleRebirthUnbound(): void {
    this.emberRebirth.rebirthUnbound = !this.emberRebirth.rebirthUnbound;
    this.showTutorialToast(
      this.emberRebirth.rebirthUnbound
        ? 'REBIRTH UNBOUND: ON (Free Ignite anytime)'
        : 'REBIRTH UNBOUND: OFF',
      2.6,
    );
    this.emitTelemetry();
  }

  public devTriggerIgniteInstant(): void {
    this.emberRebirth.visible = true;
    const res = this.emberRebirth.consumeIgnite(this.playerController.health);
    this.playerController.health = res.newHealth;
    const effMax = this.emberRebirth.getEffectiveMaxHealth(this.baseMaxHealth);
    this.playerController.setMaxHealth(effMax);
    this.fireRebirthBurst(false);
    this.playerCharacter.setBurnoutState(this.emberRebirth.burnoutActive, this.atmosphere.getElapsedTime());
    this.emitTelemetry();
  }

  public devToggleDevFusions(): void {
    this.devFusionsEnabled = !this.devFusionsEnabled;
    this.showTutorialToast(
      this.devFusionsEnabled
        ? 'DEV TEST FUSION ON: Press Phoenix Cry -> Flashpoint within 1s'
        : 'DEV TEST FUSION OFF',
      3.0,
    );
    this.emitTelemetry();
  }

  public devSetHeroChoice(heroId: HeroId, outcome: HeroChoiceOutcome | null): void {
    const updated = setHeroChoiceInSave(heroId, outcome);
    this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
    this.emberRebirth.syncAbsorbedHeroCount(this.heroPowers.getAbsorbedCount());
    this.halesHideout?.syncGenomeHelix(updated.choices.heroes);
    if (heroId === 'drake') {
      this.halesHideout?.setDrakeOutcome(outcome);
    }
    if (heroId === 'emily') {
      this.halesHideout?.setEmilyOutcome(outcome, updated.act2Completed.includes('blinkstorm'));
    }
    if (heroId === 'kai') {
      this.halesHideout?.setKaiOutcome(outcome, updated.act2Completed.includes('hollow_city'));
    }
    if (heroId === 'brian') {
      this.halesHideout?.setBrianOutcome(outcome, updated.act2Completed.includes('zero_second'));
    }
    if (heroId === 'mark') {
      this.halesHideout?.setMarkOutcome(outcome);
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
    if (id === 'zero_second') {
      this.sound.playUiClick();
      this.startMission6PartA('mission6_part_a_intro');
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
    this.cachedAct2Telemetry = null;
    this.sound.playUiToggle();
    this.emitTelemetry();
  }

  public selectDialogueTone(tone: DialogueTone): boolean {
    let handled = false;
    if (this.gameMode === 'mission1_part_a' && this.missionPartA?.isDialogueChoiceActive()) {
      handled = this.missionPartA.selectDialogueTone(tone);
    } else if (this.gameMode === 'mission1_part_b' && this.missionPartB?.isDialogueChoiceActive()) {
      handled = this.missionPartB.selectDialogueTone(tone);
    } else if (this.gameMode === 'mission2_part_a' && this.mission2PartA?.isDialogueChoiceActive()) {
      handled = this.mission2PartA.selectDialogueTone(tone);
    } else if (this.gameMode === 'mission7_part_a' && this.vaultObservationChoiceOpen && this.theVault) {
      this.vaultObservationChoiceOpen = false;
      setObservationRoomToneInSave(tone);
      this.theVault.applyObservationChoiceTone(tone);
      handled = true;
    } else if (this.gameMode === 'mission7_part_a' && this.vaultPersonalPodChoiceOpen && this.theVault) {
      this.vaultPersonalPodChoiceOpen = false;
      setPersonalPodToneInSave(tone);
      this.theVault.applyPersonalPodChoiceTone(tone);
      handled = true;
    } else if (this.gameMode === 'mission7_part_a' && this.vaultHaleReturnChoiceOpen && this.theVault) {
      this.vaultHaleReturnChoiceOpen = false;
      setHaleReturnToneInSave(tone);
      this.theVault.applyHaleReturnTone(tone);
      handled = true;
    } else if (this.gameMode === 'mission8' && this.mission8ChoiceActive && this.mission8) {
      this.mission8ChoiceActive = null;
      this.mission8.selectOpeningTone(tone);
      handled = true;
    }
    if (handled) {
      this.sound.playUiClick();
      this.cachedAct2Telemetry = null;
      this.emitTelemetry();
    }
    return handled;
  }

  public setShowTutorialPrompts(show: boolean): void {
    setShowTutorialPromptsInSave(show);
    this.cachedAct2Telemetry = null;
    this.sound.playUiToggle();
    this.emitTelemetry();
  }

  public selectConfessionChoice(choice: HaleConfessionChoice): void {
    if (!this.halesHideout) return;
    this.confessionChoiceOpen = false;
    this.sound.playUiClick();
    this.halesHideout.finishConfessionChoice(choice);
    this.emitTelemetry();
  }

  public watchNestBroadcast(broadcastId: string): void {
    markBroadcastWatchedInSave(broadcastId);
    this.cachedAct2Telemetry = null;
    this.emitTelemetry();
  }

  public devTriggerConfessionNow(): void {
    if (this.gameMode !== 'hales_hideout') {
      this.enterHalesHideout();
    }
    const hideout = this.ensureHalesHideout();
    this.playerController.teleportTo(-2.6, 0.25, 0.8, Math.PI);
    hideout.startConfession();
    this.playerController.setCutsceneLock(true, false);
    this.emitTelemetry();
  }

  public devTriggerConfessionChoice(choice: HaleConfessionChoice): void {
    if (this.gameMode !== 'hales_hideout') {
      this.enterHalesHideout();
    }
    const hideout = this.ensureHalesHideout();
    setHaleConfessionInSave(choice);
    hideout.setHaleConfession(choice);
    this.playerController.teleportTo(-2.6, 0.25, 0.8, Math.PI);
    hideout.finishConfessionChoice(choice);
    this.cachedAct2Telemetry = null;
    this.emitTelemetry();
  }

  public devSetNestTimeOfDay(t: number): void {
    setNestTimeOfDayInSave(t);
    this.halesHideout?.setTimeOfDay(t);
    this.cachedAct2Telemetry = null;
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public devToggleNestDayCycle(): void {
    const save = ensureStorySave();
    const nextPaused = !Boolean(save.nestDayCyclePaused);
    setNestDayCyclePausedInSave(nextPaused);
    this.halesHideout?.setDayCyclePaused(nextPaused);
    this.cachedAct2Telemetry = null;
    this.sound.playUiToggle();
    this.emitTelemetry();
  }

  public devUnlockAllNestSpaces(): void {
    unlockAllNestSpacesInSave();
    this.cachedAct2Telemetry = null;
    this.sound.playUiClick();
    this.showTutorialToast('All THE NEST spaces unlocked.', 2.5);
    this.emitTelemetry();
  }

  public devReplayNestBroadcast(broadcastId: string): void {
    markBroadcastWatchedInSave(broadcastId);
    if (this.gameMode !== 'hales_hideout') {
      this.enterHalesHideout();
    }
    this.isHideoutOverlayOpen = true;
    this.playerController.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.callbacks.onHideoutStationOpen?.('news_terminal');
    this.emitTelemetry();
  }

  public dismissConfessionComingSoon(): void {
    this.confessionComingSoonOpen = false;
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public dismissVaultComingSoon(): void {
    this.vaultComingSoonOpen = false;
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public devSetToneCounts(counts: ToneCounts): void {
    setToneCountsInSave(counts);
    this.cachedAct2Telemetry = null;
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public devResetTutorialPrompts(): void {
    resetTutorialPromptsInSave();
    this.cachedAct2Telemetry = null;
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public devSetBossOrder(order: BossOrderEntry[]): void {
    const updated = setBossOrderInSave(order);
    this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
    this.emberRebirth.syncAbsorbedHeroCount(this.heroPowers.getAbsorbedCount());
    this.halesHideout?.syncGenomeHelix(updated.choices.heroes);
    this.halesHideout?.setDrakeOutcome(updated.choices.heroes['drake'] ?? null);
    this.halesHideout?.setEmilyOutcome(
      updated.choices.heroes['emily'] ?? null,
      updated.act2Completed.includes('blinkstorm'),
    );
    this.halesHideout?.setKaiOutcome(
      updated.choices.heroes['kai'] ?? null,
      updated.act2Completed.includes('hollow_city'),
    );
    this.cachedAct2Telemetry = null;
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public devToggleVaultFragment(fragmentId: VaultFragmentId): void {
    toggleVaultFragmentInSave(fragmentId);
    this.cachedAct2Telemetry = null;
    this.sound.playUiToggle();
    this.emitTelemetry();
  }

  public devTriggerMarkSightingNow(): void {
    if (this.gameMode !== 'open_world') {
      this.startOpenWorld(true);
    }
    this.markSightings.triggerNow(
      this.playerController.position,
      this.thirdPersonCam.yaw,
    );
    this.cachedAct2Telemetry = null;
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public cutKaiChoiceString(index: number): void {
    this.mission5PartB?.cutString(index);
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public devTriggerChoiceMoment(hero: 'drake' | 'emily' | 'kai' | 'brian'): void {
    if (hero === 'drake') {
      this.startMission3PartB('mission3_part_b_boss');
      this.mission3PartB?.jumpToChoiceMoment(this.playerController);
    } else if (hero === 'emily') {
      this.startMission4PartB('mission4_part_b_boss', 'vault_train');
      this.mission4PartB?.jumpToChoiceMoment(this.playerController);
    } else if (hero === 'kai') {
      this.startMission5PartB('mission5_part_b_boss');
      this.mission5PartB?.jumpToChoiceMoment();
    } else {
      this.startMission6PartB('mission6_part_b_choice');
    }
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public devLaunchMission6B(
    checkpoint: StoryCheckpointId = 'mission6_part_b_boss',
    lastBossOverride?: BossOrderEntry | null,
  ): void {
    this.startMission6PartB(checkpoint, lastBossOverride);
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public devM6BJumpToSync(): void {
    if (this.gameMode !== 'mission6_part_b' || !this.mission6PartB) {
      this.startMission6PartB('mission6_part_b_sync');
      return;
    }
    this.mission6PartB.jumpToSync();
    this.emitTelemetry();
  }

  public devM6BJumpToPhase3(): void {
    if (this.gameMode !== 'mission6_part_b' || !this.mission6PartB) {
      this.startMission6PartB('mission6_part_b_phase3');
      return;
    }
    this.mission6PartB.jumpToPhase3();
    this.emitTelemetry();
  }

  public devM6BJumpToChoice(): void {
    if (this.gameMode !== 'mission6_part_b' || !this.mission6PartB) {
      this.startMission6PartB('mission6_part_b_choice');
      return;
    }
    this.mission6PartB.jumpToChoiceMoment();
    this.emitTelemetry();
  }

  public devM6BSpareSprintSolo(): void {
    if (this.gameMode !== 'mission6_part_b' || !this.mission6PartB) {
      this.startMission6PartB('mission6_part_b_choice');
    }
    this.mission6PartB?.startSpareSprintSolo();
    this.emitTelemetry();
  }

  public devUnlockBrianPower(outcome: 'spared' | 'absorbed'): void {
    const updated = setHeroChoiceInSave('brian', outcome);
    this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
    this.emberRebirth.syncAbsorbedHeroCount(this.heroPowers.getAbsorbedCount());
    this.halesHideout?.setBrianOutcome(outcome, true);
    const name =
      outcome === 'absorbed'
        ? BALANCE.heroPowers.brian.absorb.name
        : BALANCE.heroPowers.brian.spare.name;
    this.showTutorialToast(`DEV UNLOCKED: ${name}`, 3.0);
    this.emitTelemetry();
  }

  public devTriggerSonicBoom(): void {
    if (this.heroPowers.getPowerIdInSlot(1) !== 'zero_freeze') {
      this.devUnlockBrianPower('spared');
      const updated = setEquippedLoadoutSlotInSave(0, 'zero_freeze');
      this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
    }
    if (!this.heroPowers.getOutcome('drake')) {
      const updated = setHeroChoiceInSave('drake', 'spared');
      this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
    }
    const updated = setEquippedLoadoutSlotInSave(1, 'phoenix_cry');
    this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
    this.lastSlotPress = { powerId: 'zero_freeze', timeMs: performance.now() };
    this.triggerHeroPowerSlot(2);
  }

  public devTriggerForeshadow(
    mission: 'm3' | 'm4' | 'm5' | 'm6',
    level: 1 | 2 | 3 | 4,
  ): void {
    if (mission === 'm3') {
      if (this.gameMode !== 'mission3_part_a' || !this.mission3PartA) {
        this.startMission3PartA('mission3_part_a_intro');
      }
      this.mission3PartA?.setForeshadowOverrideLevel(level);
      this.mission3PartA?.triggerForeshadowScene(level);
    } else if (mission === 'm4') {
      if (this.gameMode !== 'mission4_part_a' || !this.mission4PartA) {
        this.startMission4PartA('mission4_part_a_intro');
      }
      this.mission4PartA?.setForeshadowOverrideLevel(level);
      this.mission4PartA?.triggerForeshadowScene(level);
    } else if (mission === 'm5') {
      if (this.gameMode !== 'mission5_part_b' || !this.mission5PartB) {
        this.startMission5PartB('mission5_part_b_boss');
      }
      this.mission5PartB?.setForeshadowOverrideLevel(level);
      this.mission5PartB?.triggerForeshadowScene(level);
    } else {
      if (this.gameMode !== 'mission6_part_a' || !this.mission6PartA) {
        this.startMission6PartA('mission6_part_a_convoy');
      }
      this.mission6PartA?.setForeshadowOverrideLevel(level);
      this.mission6PartA?.triggerForeshadowScene(level);
    }
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public devJumpToFakeHale(): void {
    if (this.gameMode !== 'mission5_part_a' || !this.mission5PartA) {
      this.startMission5PartA('mission5_part_a_intro');
    }
    this.mission5PartA?.jumpToFakeHale();
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public devFightBossWithPrevious(
    boss: 'drake' | 'emily' | 'kai' | 'brian',
    prevHero: HeroId | null,
    prevOutcome: 'spared' | 'absorbed',
  ): void {
    const override: BossOrderEntry | null = prevHero
      ? { heroId: prevHero, outcome: prevOutcome }
      : null;
    if (boss === 'drake') {
      this.startMission3PartB('mission3_part_b_boss');
      this.mission3PartB?.setLastBossOverride(override);
    } else if (boss === 'emily') {
      this.startMission4PartB('mission4_part_b_boss', 'vault_station');
      this.mission4PartB?.setLastBossOverride(override);
    } else if (boss === 'kai') {
      this.startMission5PartB('mission5_part_b_boss');
      this.mission5PartB?.setLastBossOverride(override);
    } else {
      this.startMission6PartB('mission6_part_b_boss', override);
    }
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public returnToTitle(): void {
    this.sound.playUiClick();
    this.isPaused = false;
    this.missionGameOver = false;
    this.pausedNeedsRender = true;
    this.hitPauseTimer = 0;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.disposeActiveMission();
    this.isMapOpen = false;
    this.isCustomizeOpen = false;
    this.isHideoutOverlayOpen = false;
    this.cityShopSystem.closeShopModal();
    this.confessionChoiceOpen = false;
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;
    this.playerVehicles.forceStopDriving();
    this.playerVehicles.clearInputs();
    this.playerController.clearInputs();
    this.thirdPersonCam.clearInputs();
    this.abilityManager.reset(this.abilityContext);
    this.combat.reset();
    this.playerController.revive();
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
      | 'mission6_part_a'
      | 'mission6_part_b'
      | 'mission6_sync'
      | 'mission6_phase3'
      | 'mission6_choice'
      | 'mission6_spare_sprint'
      | 'open_city'
      | 'hales_hideout'
      | 'mission7_part_a'
      | 'mission7_part_b'
      | 'mission7_part_c'
      | 'training_yard',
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
    } else if (target === 'mission6_part_a') {
      this.startMission6PartA('mission6_part_a_intro');
    } else if (target === 'mission6_part_b') {
      this.startMission6PartB('mission6_part_b_boss');
    } else if (target === 'mission6_sync') {
      this.devM6BJumpToSync();
    } else if (target === 'mission6_phase3') {
      this.devM6BJumpToPhase3();
    } else if (target === 'mission6_choice') {
      this.devM6BJumpToChoice();
    } else if (target === 'mission6_spare_sprint') {
      this.devM6BSpareSprintSolo();
    } else if (target === 'open_city') {
      this.startOpenWorld(true);
    } else if (target === 'hales_hideout') {
      this.enterHalesHideout();
    } else if (target === 'mission7_part_a') {
      this.enterTheVault();
    } else if (target === 'mission7_part_b') {
      this.enterTheVaultPartB();
    } else if (target === 'mission7_part_c') {
      this.enterTheVaultPartC('chamber');
    } else if (target === 'training_yard') {
      this.enterTrainingYard();
    }
  }

  public enterTrainingYard(): void {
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
    this.playerVehicles.forceStopDriving();
    this.openWorldActivities.cancelFlightChallenge();
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.abilityManager.setUnlockedPowers(['flight', 'telekinesis', 'lightning', 'fire'], this.abilityContext);
    this.combat.reset();
    this.startingKit.reset();
    this.trainingYard.reset();
    this.emberRebirth.visible = true;
    this.emberRebirth.markEncounterReset();
    this.collisionWorld.setTerrainHeightFn(() => 0);
    const tyBounds = {
      minX: TRAINING_YARD_SPAWN.x - 58,
      maxX: TRAINING_YARD_SPAWN.x + 58,
      minZ: TRAINING_YARD_SPAWN.z - 84,
      maxZ: TRAINING_YARD_SPAWN.z + 32,
    };
    this.dynamicObjects.setWorldBounds(tyBounds);
    this.playerController.setWorldBounds(tyBounds);
    this.gameMode = 'training_yard';
    this.applyWorldVisibilityForMode('training_yard');
    this.playerController.setSpawnPoint(
      TRAINING_YARD_SPAWN.x,
      TRAINING_YARD_SPAWN.y,
      TRAINING_YARD_SPAWN.z,
      Math.PI,
    );
    this.playerController.teleportTo(
      TRAINING_YARD_SPAWN.x,
      TRAINING_YARD_SPAWN.y,
      TRAINING_YARD_SPAWN.z,
      Math.PI,
    );
    this.playerController.revive();
    this.emitTelemetry();
  }

  public devToggleShowHitboxes(): boolean {
    this.startingKit.showHitboxes = !this.startingKit.showHitboxes;
    this.emitTelemetry();
    return this.startingKit.showHitboxes;
  }

  public devUnlockAllMoves(): void {
    moveUnlocks.unlockAll();
    this.emitTelemetry();
  }

  public devToggleInfiniteHeat(): boolean {
    this.sungaze.infiniteHeat = !this.sungaze.infiniteHeat;
    this.emitTelemetry();
    return this.sungaze.infiniteHeat;
  }

  public devInstantOverheat(): void {
    this.sungaze.instantOverheat();
    this.emitTelemetry();
  }

  public devTriggerDaybreak(): void {
    this.sungaze.triggerDaybreakNow();
    this.emitTelemetry();
  }

  public devToggleSungazeForm(form: 'sungaze_pinpoint' | 'sungaze_sunbeam' | 'sungaze_daybreak'): boolean {
    const next = !moveUnlocks.isEnabled(form);
    moveUnlocks.setEnabled(form, next);
    this.emitTelemetry();
    return next;
  }

  public devToggleShowHeatValues(): boolean {
    this.sungaze.showDebugValues = !this.sungaze.showDebugValues;
    this.emitTelemetry();
    return this.sungaze.showDebugValues;
  }

  public devToggleShowCollision(): boolean {
    const next = !this.collisionDebug.enabled;
    this.collisionDebug.setEnabled(next);
    if (next && this.skywayValidatorReport) {
      this.collisionDebug.setValidationReport(this.skywayValidatorReport);
    }
    this.emitTelemetry();
    return next;
  }

  public devToggleWorldPlanOverlay(): boolean {
    const next = this.worldPlanOverlay.toggle();
    this.emitTelemetry();
    return next;
  }

  public devRunWorldValidator(): WorldValidationReport {
    const report = runWorldValidator(this.collisionWorld);
    this.worldValidatorReport = report;
    console.info(
      `[WorldValidator] nodes=${report.roadNodes}, edges=${report.roadEdges}, islands=${report.connectedComponents}, disconnected=${report.disconnectedEdges}, deadEnds=${report.deadEnds}, anchorsOutside=${report.anchorsOutsideActive.length}, bridge6BReady=${report.mission6BBridgeReady}`,
      report,
    );
    this.showTutorialToast(
      report.issues.length === 0
        ? `WORLD VALIDATOR: Clean (${report.roadNodes} nodes, ${report.roadEdges} edges, 0 issues).`
        : `WORLD VALIDATOR: ${report.issues.length} issue(s) — check Dev Menu.`,
    );
    this.emitTelemetry();
    return report;
  }

  public devToggleUndergroundOverlay(): boolean {
    const next = this.worldPlanOverlay.toggleUnderground();
    this.emitTelemetry();
    return next;
  }

  public devToggleUnlockSealedDoors(): boolean {
    this.devSealedDoorsUnlocked = !this.devSealedDoorsUnlocked;
    this.campusAnnex.setGateUnlocked(this.devSealedDoorsUnlocked || Boolean(loadStorySave()?.confessionShown));
    this.campusAnnex.setRoofElevatorUnlocked(this.devSealedDoorsUnlocked || Boolean(loadStorySave()?.rooftopElevatorUnlocked));
    this.campusAnnex.setArenaDoorUnlocked(this.devSealedDoorsUnlocked);
    this.theVault?.setSealedDoorsUnlocked(this.devSealedDoorsUnlocked);
    this.showTutorialToast(
      this.devSealedDoorsUnlocked ? 'All sealed doors unlocked (Dev).' : 'Sealed doors restored to story locks.',
      3.0,
    );
    this.emitTelemetry();
    return this.devSealedDoorsUnlocked;
  }

  public devToggleRooftopRain(): boolean {
    const next = !this.atmosphere.isRooftopRainActive();
    this.atmosphere.setLocalRooftopRain(next);
    this.showTutorialToast(next ? 'Campus Annex rooftop rain ON.' : 'Campus Annex rooftop rain OFF.', 2.6);
    this.emitTelemetry();
    return next;
  }

  public devToggleMission8Storm(): boolean {
    const next = !this.atmosphere.isMissionStormActive();
    this.atmosphere.setMissionStormMode(next);
    this.playerController.setMaxFlightAltitude(
      next ? BALANCE.locations.mission8Prep.stratosphereCeilingY : BALANCE.locations.mission8Prep.defaultFlightCeilingY,
    );
    this.showTutorialToast(
      next
        ? `Mission 8 Storm Sky ON (Ceiling ${BALANCE.locations.mission8Prep.stratosphereCeilingY}m).`
        : 'Mission 8 Storm Sky OFF (Normal ceiling 425m).',
      3.2,
    );
    this.emitTelemetry();
    return next;
  }

  public startMission8(startPhase: Mission8Phase = 'opening'): void {
    this.setPaused(false);
    this.missionGameOver = false;
    this.pausedNeedsRender = true;
    this.disposeActiveMission();
    this.disposeRooftopMark();
    this.rooftopEndingActive = false;
    this.combat.reset();
    this.playerController.revive();
    this.playerController.clearInputs();
    this.thirdPersonCam.clearInputs();
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.touchHoldInteract = false;
    this.hitPauseTimer = 0;
    this.gameMode = 'mission8';
    this.mission8ChoiceActive = null;
    this.mission8OpeningLine = null;
    this.mission8OpeningLineTimer = 0;
    this.m8TimeScale = 1.0;
    this.stratAir = BALANCE.stratosphere.maxAir;
    this.sungaze.setDaybreakLocked(startPhase === 'phase3');
    setMarkSightingsDisabledInSave(true);
    this.markSightings.forceHide();
    this.applyWorldVisibilityForMode('mission8');
    this.playerController.setSoftCeiling(
      BALANCE.stratosphere.softCeilingStartY,
      BALANCE.stratosphere.maxY,
      BALANCE.stratosphere.softPullStrength,
    );
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    const save = loadStorySaveCached();
    this.mission8?.start(save?.bossOrder ?? [], startPhase);
    this.sound.playUiClick();
    this.emitTelemetry();
  }

  public devJumpMission8Phase(phase: Mission8Phase): void {
    if (!this.mission8?.active || this.gameMode !== 'mission8') {
      this.startMission8(phase);
      return;
    }
    this.mission8.jumpToPhase(phase);
    this.emitTelemetry();
  }

  public devTriggerMission8Counter(prevHeroId: HeroId, outcome: 'spared' | 'absorbed'): void {
    if (!this.mission8?.active || this.gameMode !== 'mission8') {
      this.startMission8('phase2');
    }
    this.mission8?.triggerCounterPhaseDev(prevHeroId, outcome);
    this.emitTelemetry();
  }

  public devTeleportStratosphere(): void {
    const p = BALANCE.mission8.campusRoofPlayerPos;
    this.playerController.setSoftCeiling(
      BALANCE.stratosphere.softCeilingStartY,
      BALANCE.stratosphere.maxY,
      BALANCE.stratosphere.softPullStrength,
    );
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.playerController.teleportTo(p.x, 540, p.z, this.playerController.facingYaw);
    this.stratAir = BALANCE.stratosphere.maxAir;
    this.showTutorialToast('Teleported to THE STRATOSPHERE (540m).', 2.8);
    this.emitTelemetry();
  }

  public devToggleThinAir(): boolean {
    this.stratThinAirEnabled = !this.stratThinAirEnabled;
    if (!this.stratThinAirEnabled) {
      this.stratAir = BALANCE.stratosphere.maxAir;
      this.playerController.setThinAirMultipliers(1, 1);
      this.sungaze.setThinAirHeatCapMult(1);
    }
    this.emitTelemetry();
    return this.stratThinAirEnabled;
  }

  public devToggleAirDebug(): boolean {
    this.stratShowAirDebug = !this.stratShowAirDebug;
    this.emitTelemetry();
    return this.stratShowAirDebug;
  }

  public devToggleLearningDebug(): boolean {
    if (this.mission8) {
      this.mission8.showLearningDebug = !this.mission8.showLearningDebug;
    }
    this.emitTelemetry();
    return Boolean(this.mission8?.showLearningDebug);
  }

  public devTeleportToBayTarget(targetId: string): void {
    const di = BALANCE.bay.driftIsland;
    const bg = BALANCE.bay.bargeGraveyard;
    const ps = BALANCE.bay.patrolStation;
    let tx: number = di.centerX;
    let ty: number = di.deckY + 0.5;
    let tz: number = di.centerZ;
    let label = 'Drift Island';

    if (targetId === 'barge_graveyard') {
      tx = bg.centerX;
      ty = WATER_SURFACE_Y + 4.5;
      tz = bg.centerZ - 40;
      label = 'The Barge Graveyard';
    } else if (targetId === 'patrol_station') {
      tx = ps.centerX;
      ty = ps.padY + 0.5;
      tz = ps.centerZ + 4;
      label = 'KILLA Harbor Patrol Station';
    } else {
      const dive = di.diveSites.find((d) => d.id === targetId);
      if (dive) {
        tx = dive.x;
        ty = dive.y + 1.8;
        tz = dive.z;
        label = dive.name;
      } else {
        const place = Object.values(di.places).find((p) => p.id === targetId);
        if (place) {
          tx = place.x;
          ty = place.y + 0.6;
          tz = place.z;
          label = place.name;
        }
      }
    }

    if (this.gameMode !== 'open_world') {
      this.startOpenWorld(true);
    }
    this.playerController.setWaterContext(false, WATER_SURFACE_Y, -10);
    this.playerController.teleportTo(tx, ty, tz, this.playerController.facingYaw);
    this.bayBreath = BALANCE.bay.swimming.maxBreath;
    this.bayGasping = false;
    this.showTutorialToast(`Teleported to ${label}.`, 2.6);
    this.emitTelemetry();
  }

  public devToggleIslandFogGate(): boolean {
    const currentSave = loadStorySaveCached();
    const currentlyActive =
      this.bayFogGateOverride !== null ? this.bayFogGateOverride : !currentSave?.blackoutCompleted;
    const nextActive = !currentlyActive;
    this.bayFogGateOverride = nextActive;
    setBlackoutCompletedInSave(!nextActive);
    this.showTutorialToast(
      nextActive ? 'Drift Island Fog Gate: SEALED (currents active).' : 'Drift Island Fog Gate: OPEN.',
      2.6,
    );
    this.emitTelemetry();
    return nextActive;
  }

  public devToggleWaterRoutesOverlay(): boolean {
    const next = !this.meridianBay.isShowingWaterRoutes();
    this.meridianBay.setShowWaterRoutes(next);
    this.emitTelemetry();
    return next;
  }

  public devSpawnPatrolBoat(): void {
    const p = this.playerController.position;
    const ok = this.meridianBay.spawnPatrolBoatNear(p.x, Math.max(p.z, 620));
    this.showTutorialToast(
      ok ? 'Spawned KILLA Patrol Boat nearby.' : 'Max patrol boat limit reached.',
      2.4,
    );
    this.emitTelemetry();
  }

  public devToggleBoatRadii(): boolean {
    const next = !this.meridianBay.isShowingBoatRadii();
    this.meridianBay.setShowBoatRadii(next);
    this.emitTelemetry();
    return next;
  }

  public devToggleInfiniteBreath(): boolean {
    this.bayInfiniteBreath = !this.bayInfiniteBreath;
    if (this.bayInfiniteBreath) {
      this.bayBreath = BALANCE.bay.swimming.maxBreath;
      this.bayGasping = false;
    }
    this.emitTelemetry();
    return this.bayInfiniteBreath;
  }

  public devSetMarkOutcome(outcome: 'spared' | 'absorbed'): void {
    const updated = setMarkOutcomeInSave(outcome, outcome === 'spared' ? 1 : 0);
    const overflow = this.heroPowers.syncChoices(updated.choices.heroes, updated.equippedLoadout);
    this.emberRebirth.syncAbsorbedHeroCount(this.heroPowers.getAbsorbedCount());
    if (overflow) {
      this.loadoutOverflowOpen = true;
    }
    this.halesHideout?.setMarkOutcome(outcome, updated.markWoundStage);
    this.halesHideout?.syncGenomeHelix(updated.choices.heroes, updated.wokenGenomeStrands);
    this.cachedAct2Telemetry = null;
    this.emitTelemetry();
  }

  public devOpenLoadoutOverflow(): void {
    this.loadoutOverflowOpen = true;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitTelemetry();
  }

  public closeLoadoutOverflow(): void {
    this.loadoutOverflowOpen = false;
    this.emitTelemetry();
  }

  public dismissMission8Ending(): void {
    const choice = this.mission8?.getTelemetry().stats?.choice ?? 'spared';
    this.mission8?.dismissEnding();
    this.mission8ChoiceActive = null;
    this.mission8OpeningLine = null;
    this.m8TimeScale = 1.0;
    this.sungaze.setDaybreakLocked(false);
    this.gameMode = 'open_world';
    this.applyWorldVisibilityForMode('open_world');
    const dest =
      choice === 'spared'
        ? BALANCE.mission8.foundersSquarePos
        : BALANCE.mission8.campusRoofPlayerPos;
    this.playerController.teleportTo(dest.x, dest.y, dest.z, this.playerController.facingYaw);
    this.emitTelemetry();
  }

  public devTeleportServiceAnnex(): void {
    this.disposeActiveMission();
    this.disposeHalesHideout();
    this.disposeTheVault();
    this.disposeArenaTunnel();
    if (this.gameMode !== 'open_world') this.startOpenWorld(true);
    const sp = this.campusAnnex.getDockSpawnWorldPos();
    this.playerController.teleportTo(sp.x, sp.y, sp.z, -Math.PI * 0.5);
    this.thirdPersonCam.yaw = -Math.PI * 0.5;
    this.showTutorialToast('KILLA Tower Service Annex Loading Dock.', 2.6);
    this.emitTelemetry();
  }

  public devTeleportCampusAnnexRoof(): void {
    this.disposeActiveMission();
    this.disposeHalesHideout();
    this.disposeTheVault();
    this.disposeServiceAnnex();
    this.disposeArenaTunnel();
    if (this.gameMode !== 'open_world') this.startOpenWorld(true);
    const sp = this.campusAnnex.getRoofSpawnWorldPos();
    this.abilityManager.flight.setFlightLocked(null, this.abilityContext);
    this.playerController.teleportTo(sp.x, sp.y, sp.z, 0);
    this.showTutorialToast('CAMPUS ANNEX ROOF (y=32m).', 2.6);
    this.emitTelemetry();
  }

  public devTeleportFoundersLanding(): void {
    this.disposeActiveMission();
    this.disposeHalesHideout();
    this.disposeTheVault();
    this.disposeServiceAnnex();
    this.disposeArenaTunnel();
    if (this.gameMode !== 'open_world') this.startOpenWorld(true);
    const f = BALANCE.locations.foundersSquareLanding;
    this.playerController.teleportTo(f.x, f.y + 0.25, f.z, 0);
    this.showTutorialToast('Founders Square Landing Check.', 2.6);
    this.emitTelemetry();
  }

  public devTeleportArenaTunnel(): void {
    this.enterArenaServiceTunnel('arena');
  }

  public devTeleportAscentShaft(): void {
    this.devJumpToVaultRoom('r_ascent_shaft');
  }

  public devRunSkywayValidator(): void {
    const report = this.meridianSkyway.validateAndClearCorridor(true);
    this.skywayValidatorReport = report;
    this.skywayAuditResults = auditPermanentLandmarks(this.collisionWorld);
    this.collisionDebug.setValidationReport(report);
    const totalProblems = report.disconnectedCount + report.corridorViolationCount;
    console.info(
      `[SkywayValidator] Manual run: segments=${report.segmentCount}, disconnected=${report.disconnectedCount}, corridorViolations=${report.corridorViolationCount}, total=${totalProblems}`,
      report,
    );
    this.showTutorialToast(
      totalProblems === 0
        ? `SKYWAY VALIDATOR: Clean (${report.segmentCount} segments, 0 issues).`
        : `SKYWAY VALIDATOR: ${totalProblems} issue(s) highlighted in red.`,
    );
    this.emitTelemetry();
  }

  public devTeleportSkywaySegment(index: number): void {
    if (this.gameMode !== 'open_world') {
      this.startOpenWorld(true);
    }
    const info = this.meridianSkyway.getSegmentInfo(index);
    this.abilityManager.flight.deactivate(this.abilityContext);
    this.playerController.position.set(info.pos.x, info.pos.y + 1.8, info.pos.z);
    this.playerController.velocity.set(0, 0, 0);
    this.thirdPersonCam.yaw = info.yaw;
    this.showTutorialToast(`Teleported to Skyway seg ${index}: ${info.name}`);
    this.emitTelemetry();
  }

  public devTeleportSkywayBridgeMiddle(): void {
    if (this.gameMode !== 'open_world') {
      this.startOpenWorld(true);
    }
    const spawn = this.meridianSkyway.getBridgeMiddleSpawn();
    this.abilityManager.flight.deactivate(this.abilityContext);
    this.playerController.position.set(spawn.pos.x, spawn.pos.y + 0.8, spawn.pos.z);
    this.playerController.velocity.set(0, 0, 0);
    this.thirdPersonCam.yaw = spawn.yaw;
    this.showTutorialToast('Teleported to Skyway Bridge middle.');
    this.emitTelemetry();
  }

  public devRunSkywayFallTest(): void {
    if (this.gameMode !== 'open_world') {
      this.startOpenWorld(true);
    }
    const spawn = this.meridianSkyway.getBridgeMiddleSpawn();
    const deckY = spawn.pos.y - 1.4;
    this.abilityManager.flight.deactivate(this.abilityContext);
    this.playerController.position.set(spawn.pos.x, deckY + 26.0, spawn.pos.z);
    this.playerController.velocity.set(0, -18.0, 0);
    this.thirdPersonCam.yaw = spawn.yaw;
    this.skywayFallTest = {
      active: true,
      startY: deckY + 26.0,
      timer: 0,
      minDeckY: deckY,
    };
    this.skywayFallTestResult = 'RUNNING...';
    this.emitTelemetry();
  }

  public devSetTrafficDensity(density: number): void {
    this.meridianSkyway.setTrafficDensity(density);
    this.emitTelemetry();
  }

  private updateSkywayDebug(dt: number): void {
    this.collisionDebug.update(dt, this.collisionWorld, this.playerController.position);
    if (this.skywayFallTest?.active) {
      this.skywayFallTest.timer += dt;
      const pY = this.playerController.position.y;
      const minDeckY = this.skywayFallTest.minDeckY;
      if (this.playerController.isGrounded && pY >= minDeckY - 1.8 && pY <= minDeckY + 4.5) {
        this.skywayFallTestResult = `PASS (caught at y=${pY.toFixed(1)}, saves=${this.meridianSkyway.safetyNetSaves})`;
        this.skywayFallTest.active = false;
        this.emitTelemetry();
      } else if (pY < minDeckY - 5.5) {
        this.skywayFallTestResult = `FAIL (fell to y=${pY.toFixed(1)} below deck=${minDeckY.toFixed(1)})`;
        this.skywayFallTest.active = false;
        this.emitTelemetry();
      } else if (this.skywayFallTest.timer > 5.0) {
        this.skywayFallTestResult = `FAIL (timeout at y=${pY.toFixed(1)})`;
        this.skywayFallTest.active = false;
        this.emitTelemetry();
      }
    }
  }

  private buildSkywayValidationLines(): string[] {
    const lines: string[] = [];
    const report = this.skywayValidatorReport;
    if (report) {
      for (const d of report.disconnectedPairs) {
        lines.push(
          `GAP ${d.fromId}→${d.toId}: ${d.gapDistance.toFixed(2)}u (dy=${d.heightMismatch.toFixed(2)}u) @ (${d.position.x.toFixed(0)},${d.position.y.toFixed(0)},${d.position.z.toFixed(0)}) ${d.snapped ? '[snapped]' : ''}`,
        );
      }
      for (const v of report.corridorViolations) {
        lines.push(
          `${v.action.toUpperCase()} ${v.id} [${v.tag}] @ (${v.position.x.toFixed(0)},${v.position.y.toFixed(0)},${v.position.z.toFixed(0)}): ${v.reason}`,
        );
      }
    }
    for (const a of this.skywayAuditResults) {
      if (a.thinDecks > 0 || a.overlaps > 0) {
        lines.push(`AUDIT ${a.landmark}: ${a.thinDecks} thin deck(s), ${a.overlaps} overlap(s)`);
      }
    }
    return lines.slice(0, 60);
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
    } else if (this.gameMode === 'mission6_part_a') {
      this.mission6PartA?.advanceDialogue();
      this.emitTelemetry();
    } else if (this.gameMode === 'mission6_part_b') {
      this.mission6PartB?.advanceDialogue();
      this.emitTelemetry();
    } else if (this.gameMode === 'hales_hideout') {
      this.halesHideout?.advanceDialogue();
      this.emitTelemetry();
    } else if (this.gameMode === 'mission7_part_a') {
      this.theVault?.advanceDialogue();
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
    if (this.mission6PartA) {
      this.mission6PartA.dispose();
      this.mission6PartA = null;
    }
    if (this.mission6PartB) {
      this.mission6PartB.dispose();
      this.mission6PartB = null;
      this.meridianSkyway.restoreBridgeAndTraffic();
      this.worldStream.clearPin();
    }
    this.emberRebirth.deferBurnout = false;
    this.emberRebirth.endScriptedFlareTime();
    this.afterburnTimer = 0;
    this.stoppedClockTimer = 0;
    for (const stored of this.stoppedClockStoredHits) {
      this.scene.remove(stored.orb);
    }
    this.stoppedClockStoredHits = [];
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
      this.sungaze.clearTargetsByPrefix('m1a_sg_');
      this.missionPartA.dispose();
      this.missionPartA = null;
    }
    if (this.gameMode !== 'hales_hideout') {
      this.disposeHalesHideout();
    }
    this.disposeTheVault();
    this.disposeServiceAnnex();
    this.disposeArenaTunnel();
    this.disposeRooftopMark();
    this.rooftopEndingActive = false;
    if (this.mission8?.active) {
      this.mission8.dismissEnding();
    }
    this.mission8ChoiceActive = null;
    this.mission8OpeningLine = null;
    this.mission8OpeningLineTimer = 0;
    this.m8TimeScale = 1.0;
    this.loadoutOverflowOpen = false;
    this.sungaze.setDaybreakLocked(false);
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
    const showMission6A = mode === 'mission6_part_a';
    const showMission6B = mode === 'mission6_part_b';
    const showMission5BClocktower =
      mode === 'mission5_part_b' && Boolean(this.mission5PartB?.isClocktowerDefeatActive());
    const showCity =
      showOpenWorld ||
      showTitleBg ||
      showMission2B ||
      showMission4B ||
      showMission5A ||
      showMission6A ||
      showMission6B ||
      mode === 'mission8' ||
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
    this.meridianSkyway.root.visible = showCity;
    this.campusAnnex.root.visible = showCity;
    if (!showOpenWorld) {
      this.interiorLightPool.silenceAll();
    }
    this.act2Landmarks.root.visible = showOpenWorld;
    if (!showOpenWorld) {
      this.markSightings.forceHide();
    }
    this.openWorldActivities.root.visible = showOpenWorld;
    if (mode !== 'hales_hideout') {
      this.disposeHalesHideout();
    }
    if (mode !== 'mission7_part_a') {
      this.disposeTheVault();
    }
    if (mode !== 'service_annex') {
      this.disposeServiceAnnex();
    }
    if (mode !== 'arena_tunnel') {
      this.disposeArenaTunnel();
    }
    this.trainingYard.root.visible = mode === 'training_yard';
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

    if (
      mode === 'mission1_part_a' ||
      mode === 'hales_hideout' ||
      mode === 'mission7_part_a' ||
      mode === 'service_annex' ||
      mode === 'arena_tunnel'
    ) {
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
        if (this.playerController.isSubmerged()) {
          this.bayFireFizzleTimer = 1.2;
          this.meridianBay.emitFireFizzle(
            this.playerController.position.x,
            this.playerController.position.y + 1.0,
            this.playerController.position.z,
          );
          this.abilityManager.fire.setStreamHeld(false);
          return;
        }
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
      if (!this.halesHideout) return;
      if (this.halesHideout.isInputBlocked()) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.playerController.position.x > 18) {
        // Punch/strike Training Ground dummies cleanly
        const pPos = this.playerController.position;
        const dmg = Math.round(28 * this.combat.damageMultiplier);
        if (this.halesHideout.hitTrainingDummyNear(pPos, 3.8, dmg, false, false)) {
          this.sound.playMeleeHit(pPos);
          this.particles.emitBurst(pPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 10, 0xf97316, 4.5, 0.35, 1.5, 0.6);
          this.emitTelemetry();
          return;
        }
      }
      const st = this.halesHideout.getNearestStationPrompt();
      if (st) {
        this.triggerHapticFeedback(14);
        this.handleHideoutStationAction(st.station);
      }
      return;
    }
    if (this.gameMode === 'mission7_part_a' && this.theVault) {
      if (
        this.theVault.isInputBlocked() ||
        this.theVault.isCombatLocked() ||
        this.theVault.isAscentOrTouchActive() ||
        this.vaultObservationChoiceOpen ||
        this.vaultPersonalPodChoiceOpen ||
        this.vaultHaleReturnChoiceOpen
      ) {
        this.advanceMissionDialogue();
        return;
      }
      const fwd = new THREE.Vector3();
      this.thirdPersonCam.camera.getWorldDirection(fwd).normalize();
      if (this.theVault.throwHeldDistraction(this.playerController.position, fwd)) {
        this.sound.playUiClick();
        this.emitTelemetry();
        return;
      }
      if (this.theVault.handleInteractPress(this.playerController.position)) {
        this.emitTelemetry();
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
          `Recovered File · ${actRes.collectedFileTitle} (+40 Kindling)`,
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
      this.gameMode === 'mission3_part_b' ||
      this.gameMode === 'mission4_part_a' ||
      this.gameMode === 'mission4_part_b' ||
      this.gameMode === 'mission5_part_a' ||
      this.gameMode === 'mission5_part_b' ||
      this.gameMode === 'mission6_part_a' ||
      this.gameMode === 'mission6_part_b' ||
      this.gameMode === 'mission7_part_a' ||
      this.gameMode === 'mission8'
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

  public fastTravelToNest(): boolean {
    if (this.gameMode !== 'open_world') return false;
    this.playerVehicles.forceStopDriving();
    this.abilityManager.reset(this.abilityContext);
    this.worldStream.ensureRegionLoaded('central');
    this.worldStream.prewarmAround(-93.6, 56);
    this.playerController.teleportTo(-93.6, 0.55, 56, Math.PI * 0.5);
    this.worldStream.update(
      0.016,
      this.playerController.position,
      this.thirdPersonCam.camera,
    );
    this.thirdPersonCam.resetBehind(
      this.playerController.facingYaw,
      this.playerController.position,
    );
    this.interactiveWorld.showBanner('Fast Travelled to THE NEST', 3.2);
    this.markShadowsDirty();
    this.emitTelemetry();
    return true;
  }

  public fastTravelToHouse(houseId: string): boolean {
    if (this.gameMode !== 'open_world') return false;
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
    if (this.gameMode !== 'open_world') return false;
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
        comboCount: this.combat.getMeleeCombo(),
        comboWindowActive: this.combat.isComboWindowActive(),
        blazeFistCharge: this.combat.getBlazeFistChargeRatio(),
        diveCharged: this.combat.diveCharged,
        sparkCharge: this.startingKit.getSparkChargeRatio(),
        guardMeter: this.combat.getGuardMeterRatio(),
        parryFlash: this.combat.getParryFlash(),
        heatSightActive: this.startingKit.heatSightActive,
        grabbedLabel: this.startingKit.getGrabbedState()?.label ?? null,
        pinHoldProgress: this.startingKit.getPinHoldProgress(),
        isHoldingEnemy: this.startingKit.isHoldingEnemy(),
        showHitboxes: this.startingKit.showHitboxes,
        allMovesUnlocked: ALL_MOVE_IDS.every((id) => moveUnlocks.isEnabled(id)),
        heatSightMarkers: this.startingKit.heatSightActive
          ? this.computeHeatSightMarkers()
          : undefined,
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
        skywayActiveVehicles: this.meridianSkyway.getPerfStats().activeVehicles,
        skywayColliders: this.meridianSkyway.getPerfStats().colliders,
        worldColliderCount: this.collisionWorld.getColliderCount(),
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
      allHeroPowers: this.heroPowers.getAllPowerStates(),
      equippedLoadout: this.heroPowers.getEquippedLoadout(),
      ember: {
        ...this.emberRebirth.getSnapshot(),
        igniteLearned: Boolean(loadStorySaveCached()?.igniteLearned),
        ashedOverlayTimer: this.ashedOverlayTimer,
        ashedTickerText: this.ashedTickerTimer > 0 ? this.ashedTickerText : null,
        quickWheelOpen: this.quickWheelOpen,
        quickWheelSelectedSlot: this.quickWheelSelectedSlot,
        devFusionsEnabled: this.devFusionsEnabled,
        fusionBanner: this.fusionBannerTimer > 0 ? this.fusionBannerText : null,
        callInBanner: this.callInBannerTimer > 0 ? this.callInBannerText : null,
        tutorialToast: this.tutorialToastTimer > 0 ? this.tutorialToastText : null,
      },
      sungaze: { ...this.sungaze.getTelemetry() },
      heroChoices: this.cachedHeroChoicesSnapshot,
      sparedAllies: this.cachedSparedAlliesSnapshot,
      cameraComfort: { ...this.cameraComfort },
      cameraDebug: { ...this.thirdPersonCam.getDebugTelemetry() },
      skywayDebug: {
        showCollision: this.collisionDebug.enabled,
        trafficDensity: this.meridianSkyway.getTrafficDensity(),
        segmentCount: this.meridianSkyway.getSegmentCount(),
        disconnectedCount: this.skywayValidatorReport?.disconnectedCount ?? 0,
        corridorViolationCount: this.skywayValidatorReport?.corridorViolationCount ?? 0,
        fallTestResult: this.skywayFallTestResult,
        safetyNetSaves: this.meridianSkyway.safetyNetSaves,
        validationLines: this.buildSkywayValidationLines(),
      },
      worldPlanDebug: {
        showOverlay: this.worldPlanOverlay.isVisible(),
        roadNodes: this.worldValidatorReport?.roadNodes ?? 0,
        roadEdges: this.worldValidatorReport?.roadEdges ?? 0,
        connectedComponents: this.worldValidatorReport?.connectedComponents ?? 1,
        disconnectedEdges: this.worldValidatorReport?.disconnectedEdges ?? 0,
        deadEnds: this.worldValidatorReport?.deadEnds ?? 0,
        overlappingRoadPairs: this.worldValidatorReport?.overlappingRoadPairs ?? 0,
        futureExpansionGates: this.worldValidatorReport?.futureExpansionGates ?? 0,
        anchorsChecked: this.worldValidatorReport?.anchorsChecked ?? 0,
        anchorsOutsideActive: this.worldValidatorReport?.anchorsOutsideActive.length ?? 0,
        anchorsMissingGround: this.worldValidatorReport?.anchorsMissingGround.length ?? 0,
        mission6BBridgeReady: this.worldValidatorReport?.mission6BBridgeReady ?? false,
        mission7AnnexReady: this.worldValidatorReport?.mission7AnnexReady ?? false,
        mission8SkyReady: this.worldValidatorReport?.mission8SkyReady ?? false,
        undergroundOverlayVisible: this.worldPlanOverlay.isUndergroundVisible(),
        sealedDoorsUnlocked: this.devSealedDoorsUnlocked,
        rooftopRainEnabled: this.atmosphere.isRooftopRainActive(),
        mission8StormEnabled: this.atmosphere.isMissionStormActive(),
        undergroundVolumes: this.worldValidatorReport?.underground.volumeCount ?? 0,
        undergroundIssues: this.worldValidatorReport?.underground.issues ?? [],
        waterRoutesOverlayVisible: this.meridianBay.isShowingWaterRoutes(),
        underwaterIssues: this.worldValidatorReport?.underwater.issues ?? [],
        totalColliders: this.collisionWorld.getColliderCount(),
        issues: this.worldValidatorReport?.issues ?? [],
        timestamp: this.worldValidatorReport?.timestamp ?? null,
      },
      bay: {
        inWater: this.playerController.isInWater(),
        submerged: this.playerController.isSubmerged(),
        swimmingFast: this.playerController.isSwimmingFast(),
        waterDepth: Number(
          Math.max(0, WATER_SURFACE_Y - this.playerController.position.y).toFixed(1),
        ),
        breath: Math.round(this.bayBreath),
        maxBreath: BALANCE.bay.swimming.maxBreath,
        breathRatio: this.bayBreath / BALANCE.bay.swimming.maxBreath,
        gasping: this.bayGasping,
        infiniteBreath: this.bayInfiniteBreath,
        fireFizzledFlash: this.bayFireFizzleTimer > 0,
        hideSpotKind: this.bayLastResult.hideSpotKind,
        patrolDetectRatio: this.bayLastResult.patrolDetectRatio,
        patrolAlertState: this.bayLastResult.patrolAlertState,
        patrolActiveCount: this.bayLastResult.patrolActiveCount,
        sonarPingFlash: this.bayLastResult.sonarPingFlash,
        driftFogActive:
          this.bayFogGateOverride !== null
            ? this.bayFogGateOverride
            : !Boolean(loadStorySaveCached()?.blackoutCompleted),
        driftFogPushRatio: this.bayLastResult.fogPushRatio,
        driftIslandUnlocked: Boolean(loadStorySaveCached()?.blackoutCompleted),
        driftIslandReached: Boolean(loadStorySaveCached()?.driftIslandReached),
        nearLighthouseLamp: this.bayLastResult.nearLighthouseLamp,
        lighthouseLit: this.meridianBay.isDriftLighthouseLit(),
        showWaterRoutes: this.meridianBay.isShowingWaterRoutes(),
        showBoatRadii: this.meridianBay.isShowingBoatRadii(),
        bayChunksLoaded: this.bayLastResult.bayChunksLoaded,
        underwaterIssues: this.worldValidatorReport?.underwater.issues ?? [],
        nearestDiveSiteLabel: this.bayLastResult.nearestDiveSiteLabel,
      },
    });
  }

  private computeHeatSightMarkers() {
    const markers = this._heatMarkersScratch;
    markers.length = 0;
    const cam = this.thirdPersonCam.camera;
    const pPos = this.playerController.position;
    const maxDistSq = 95 * 95;
    const proj = this._projScratch;

    const pushProjected = (
      id: string,
      kind: 'weak_point' | 'hidden_enemy' | 'danger_person' | 'drone_trail',
      wx: number,
      wy: number,
      wz: number,
      label?: string,
    ) => {
      if (markers.length >= 24) return;
      const dx = wx - pPos.x;
      const dy = wy - pPos.y;
      const dz = wz - pPos.z;
      if (dx * dx + dy * dy + dz * dz > maxDistSq) return;
      proj.set(wx, wy, wz).project(cam);
      if (proj.z >= 1 || proj.z < -1) return;
      const sx = (proj.x * 0.5 + 0.5) * 100;
      const sy = (-proj.y * 0.5 + 0.5) * 100;
      if (sx < -6 || sx > 106 || sy < -6 || sy > 106) return;
      markers.push({ id, kind, screenX: sx, screenY: sy, label });
    };

    const extras = this.startingKit.getHeatSightMarkers();
    for (let i = 0; i < extras.length; i++) {
      const m = extras[i];
      if (this.gameMode !== 'training_yard' && m.id.startsWith('ty_')) continue;
      pushProjected(m.id, m.kind, m.position.x, m.position.y, m.position.z, m.label);
    }

    const enemies = this.getActiveHostileEnemies();
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.isAlive()) continue;
      const wp = e.weakPointOffset;
      const wx = e.position.x + (wp ? wp.x : 0);
      const wy = e.position.y + (wp ? wp.y : e.stats.height * 0.78);
      const wz = e.position.z + (wp ? wp.z : 0);
      if (e.isHidden) {
        pushProjected(`hs_hid_${e.id}`, 'hidden_enemy', wx, wy, wz, 'HIDDEN');
      } else {
        pushProjected(`hs_wp_${e.id}`, 'weak_point', wx, wy, wz);
      }
    }

    if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
      const drones = this.mission6PartA.hunterDrones.drones;
      for (let i = 0; i < drones.length; i++) {
        const d = drones[i];
        if (d.dead) continue;
        pushProjected(
          `hs_dr_${d.id}`,
          'drone_trail',
          d.position.x,
          d.position.y + 0.6,
          d.position.z,
          'HUNTER',
        );
      }
    }

    return markers;
  }

  private buildAct2Telemetry(playerPos: THREE.Vector3): Act2Telemetry {
    const save = loadStorySaveCached();
    const hideoutVisited = Boolean(save?.hideoutVisited);
    const act2Unlocked = Boolean(save?.openWorldUnlocked || hideoutVisited);
    const completedIds = save?.act2Completed ?? [];
    const collectedIds = save?.collectedKillaFiles ?? [];
    const bestMsMap = save?.flightChallengeBestMs ?? {};
    const vaultFragments = save?.vaultFragments ?? [];
    const bossOrder = save?.bossOrder ?? [];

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
        act2Unlocked,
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
          ? this.halesHideout?.getNearestStationPrompt() ?? null
          : null,
      nearbyBuildings,
      interludeComingSoon: this.interludeComingSoonTimer > 0,
      vaultFragments: [...vaultFragments],
      vaultUnlocked: vaultFragments.length >= 4,
      bossOrder: [...bossOrder],
      showTutorialPrompts: save?.showTutorialPrompts ?? true,
      toneCounts: save?.toneCounts ? { ...save.toneCounts } : { spark: 0, ash: 0, flame: 0 },
      markSightingsCount: save?.markSightingsCount ?? 0,
      nest: (() => {
        const tod = this.halesHideout?.getTimeOfDay() ?? save?.nestTimeOfDay ?? BALANCE.nest.morningResetTime;
        const heroChoices = save?.choices.heroes ?? {};
        const crewStatuses = this.halesHideout?.getCrewStatuses() ?? {
          drake: heroChoices.drake ?? 'locked',
          emily: heroChoices.emily ?? 'locked',
          kai: heroChoices.kai ?? 'locked',
          brian: heroChoices.brian ?? 'locked',
          mark: heroChoices.mark ?? 'locked',
        };
        const out: NestTelemetry = {
          timeOfDay: tod,
          clockText: formatNestClock(tod),
          phase: getNestDayPhase(tod),
          dayCyclePaused: this.halesHideout?.isDayCyclePaused() ?? Boolean(save?.nestDayCyclePaused),
          activeSpace: this.halesHideout ? this.halesHideout.getActiveSpaceName(playerPos) : 'Outside',
          playerX: playerPos.x,
          playerZ: playerPos.z,
          unlockedSpaces: save?.nestUnlockedSpaces ?? [],
          watchedBroadcasts: save?.watchedBroadcasts ?? [],
          availableBroadcasts: getAvailableNestBroadcasts(
            completedIds,
            heroChoices,
            Boolean(save?.vaultMission7Complete),
            Boolean(save?.mission8Complete),
          ),
          memoryWallCount: save?.memoryWallItems.length ?? 0,
          memoryWallCapacity: BALANCE.nest.memoryWallCapacity,
          haleConfession: save?.haleConfession ?? null,
          vaultMarkerActive: Boolean(save?.confessionShown),
          training: this.halesHideout?.getTrainingTelemetry() ?? {
            comboCount: 0,
            maxCombo: 0,
            comboWindowRatio: 0,
            parryCount: 0,
            dps: 0,
            totalDamage: 0,
          },
          crewStatuses,
        };
        return out;
      })(),
    };
  }

  private buildMissionTelemetry(playerPos: THREE.Vector3): MissionTelemetry {
    if (this.gameMode === 'mission1_part_a' && this.missionPartA) {
      return {
        ...this.missionPartA.getTelemetrySummary(
          playerPos,
          this.lastMissionTickResult?.holdInteractProgress ?? null,
          this.lastMissionTickResult?.interactionPrompt ?? null,
        ),
        rebirthUsed: this.missionRebirthUsed,
        rebirthNotice: this.missionPartARebirthNoticeTimer > 0,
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
        gameOver: this.missionGameOver,
      };
    }

    if (this.gameMode === 'mission5_part_b' && this.mission5PartB) {
      return {
        ...this.mission5PartB.getTelemetry(),
        powerUnlockBanner:
          this.powerUnlockBannerTimer > 0 ? this.powerUnlockBannerText : null,
        gameOver: this.missionGameOver,
      };
    }

    if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
      return {
        ...this.mission6PartA.getTelemetry(),
        gameOver: this.missionGameOver,
      };
    }

    if (this.gameMode === 'mission6_part_b' && this.mission6PartB) {
      return {
        ...this.mission6PartB.getTelemetry(),
        powerUnlockBanner:
          this.powerUnlockBannerTimer > 0 ? this.powerUnlockBannerText : null,
        gameOver: this.missionGameOver,
      };
    }

    if (this.gameMode === 'hales_hideout') {
      const save = loadStorySave();
      const st = this.halesHideout?.getNearestStationPrompt() ?? null;
      return {
        mode: 'hales_hideout',
        cutsceneActive: this.halesHideout?.isInputBlocked() ?? false,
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
        fadeOutAlpha: this.halesHideout?.getRestFadeAlpha() ?? 0,
        partLabel: 'THE NEST',
        altitudeMeters: 0,
        flightLockedReason: 'Underground subway station — flight offline',
        activeCityMarkerLabel: null,
        objective: save?.confessionShown
          ? {
              title: 'Descend to Sublevel -30',
              detail: 'THE VAULT marker is lit at the base of KILLA Tower.',
              targetPos: {
                x: BALANCE.nest.confession.vaultMarkerX,
                y: BALANCE.nest.confession.vaultMarkerY,
                z: BALANCE.nest.confession.vaultMarkerZ,
              },
              distanceMeters: 0,
            }
          : null,
        activeDialogue: this.halesHideout?.getActiveDialogue() ?? null,
        activeDialogueChoice: this.confessionChoiceOpen ? NEST_CONFESSION_CHOICE : null,
        interactionPrompt: st?.label ?? null,
        holdInteractProgress: null,
        guardsNeutralized: 0,
        totalGuards: 0,
        doorsBreached: 0,
        elapsedSeconds: 0,
        confessionComingSoon: false,
        vaultComingSoon: this.vaultComingSoonOpen,
      };
    }

    if (this.gameMode === 'mission8' && this.mission8) {
      const m8 = this.mission8.getTelemetry();
      const alt = this.playerController.position.y;
      const mem = this.atmosphere.getStratosphereMemoryStats();
      return {
        mode: 'mission8',
        cutsceneActive: m8.phase === 'opening' || m8.phase === 'choice',
        partAComplete: false,
        missionComplete: m8.phase === 'complete',
        hasKeycard: false,
        flightEnabled: true,
        slowMoActive: m8.phase === 'choice' || m8.phase === 'phase3',
        timeFrozen: false,
        yellowTintStrength: m8.phase === 'choice' ? 0.3 : 0,
        shardDamageFlash: m8.diveFailedFlash ? 0.55 : 0,
        rebirthUnlocked: this.isRebirthUnlocked(),
        rebirthUsed: false,
        rebirthNotice: false,
        gameOver: this.missionGameOver,
        fadeOutAlpha: 0,
        partLabel: `MISSION 8: GRAVITY · ${m8.phase.toUpperCase()}`,
        altitudeMeters: Math.round(alt),
        flightLockedReason: null,
        activeDialogue: this.mission8OpeningLine,
        activeDialogueChoice: this.mission8ChoiceActive,
        objective: {
          title:
            m8.phase === 'opening'
              ? 'Face Mark on Campus Annex Roof'
              : m8.phase === 'phase1'
                ? 'Defeat Vanguard · Rooftops'
                : m8.phase === 'phase2'
                  ? 'Defeat Vanguard · Storm Clouds'
                  : m8.phase === 'phase3'
                    ? 'Defeat Vanguard · Stratosphere'
                    : m8.phase === 'choice'
                      ? 'The Fall — Hold E (Spare) / Hold Q (Absorb)'
                      : m8.phase === 'dive'
                        ? `Freefall Dive · ${m8.diveDistanceMeters}m to Mark`
                        : 'Act III Complete',
          detail: m8.counterHint ?? '',
          distanceMeters: 0,
        },
        interactionPrompt: null,
        holdInteractProgress: null,
        guardsNeutralized: 0,
        totalGuards: 0,
        doorsBreached: 0,
        elapsedSeconds: m8.stats?.elapsedSeconds ?? 0,
        bossBar: this.mission8.getBossBarState(),
        counterPhaseHint: m8.counterHint,
        mission8: m8,
        loadoutOverflowOpen: this.loadoutOverflowOpen,
        stratosphere: {
          active: this.atmosphere.getStratosphereFactor() > 0.02,
          factor: this.atmosphere.getStratosphereFactor(),
          thinAirActive: this.stratThinAirEnabled && alt > BALANCE.stratosphere.thinAirStartY,
          thinAirEnabled: this.stratThinAirEnabled,
          air: Math.round(this.stratAir),
          maxAir: BALANCE.stratosphere.maxAir,
          airRatio: this.stratAir / BALANCE.stratosphere.maxAir,
          softCeilingActive: alt > BALANCE.stratosphere.softCeilingStartY,
          softCeilingPullRatio: this.playerController.getSoftCeilingPullRatio(),
          altitudeMeters: Math.round(alt),
          showAirDebug: this.stratShowAirDebug,
          memoryMb: mem.currentMb,
          peakMemoryMb: mem.peakMb,
          climbsCompleted: mem.climbsCompleted,
        },
        cityTickerText: m8.phase === 'complete' || m8.phase === 'act3_end' ? MISSION_8_NEWS_TICKER : null,
      };
    }

    if (this.gameMode === 'mission7_part_a' && this.theVault) {
      const vt = this.theVault.getTelemetry();
      return {
        mode: 'mission7_part_a',
        cutsceneActive: this.theVault.isInputBlocked(),
        partAComplete: vt.showToBeContinued,
        missionComplete: vt.showToBeContinued,
        hasKeycard: false,
        flightEnabled: vt.flightAllowed,
        slowMoActive: false,
        timeFrozen: false,
        yellowTintStrength: 0,
        shardDamageFlash: 0,
        rebirthUnlocked: this.isRebirthUnlocked(),
        rebirthUsed: false,
        rebirthNotice: false,
        gameOver: this.missionGameOver,
        fadeOutAlpha: vt.showSublevel20Card ? 0.92 : 0,
        partLabel: `THE VAULT · SUBLEVEL ${vt.sublevel}`,
        altitudeMeters: 0,
        flightLockedReason: vt.flightAllowed ? null : 'Low ceilings. Flight disabled.',
        activeCityMarkerLabel: null,
        objective: {
          title: vt.partBActive
            ? `Descend THE VAULT (${vt.sublevel} → -30)`
            : `Descend THE VAULT (${vt.sublevel} → -20)`,
          detail: `${vt.roomLabel} · Logs ${vt.logsFound}/${vt.logsTotal}`,
        },
        activeDialogue: this.theVault.getActiveDialogue(),
        activeDialogueChoice: this.vaultObservationChoiceOpen
          ? VAULT_OBSERVATION_CHOICE
          : this.vaultPersonalPodChoiceOpen
            ? VAULT_PERSONAL_POD_CHOICE
            : this.vaultHaleReturnChoiceOpen
              ? HALE_RETURN_CHOICE
              : null,
        interactionPrompt: this.theVault.getNearestPrompt(this.playerController.position),
        holdInteractProgress:
          vt.sootheTargetLabel && vt.sootheProgress > 0
            ? { label: vt.sootheTargetLabel, progress: vt.sootheProgress }
            : null,
        guardsNeutralized: vt.discardsCalmed + vt.discardsKnockedOut,
        totalGuards: vt.discardsTotal,
        doorsBreached: 0,
        elapsedSeconds: this.vaultElapsedSeconds,
        confessionComingSoon: false,
        vaultComingSoon: false,
        vault: {
          ...vt,
          showNoiseMeter: vt.showNoiseMeter || this.vaultNoiseForceShow,
        },
      };
    }

    if (this.gameMode === 'service_annex' && this.serviceAnnex) {
      const hit = this.serviceAnnex.getNearestPrompt(this.playerController.position);
      return {
        mode: 'service_annex',
        cutsceneActive: false,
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
        partLabel: 'KILLA TOWER SERVICE ANNEX',
        altitudeMeters: 0,
        flightLockedReason: 'Low ceilings. Flight disabled.',
        activeCityMarkerLabel: null,
        objective: {
          title: 'Freight Elevator Hall',
          detail: 'Sublevels 10-30 access beneath KILLA Tower',
        },
        activeDialogue: null,
        activeDialogueChoice: null,
        interactionPrompt: hit?.prompt ?? null,
        holdInteractProgress: null,
        guardsNeutralized: 0,
        totalGuards: 0,
        doorsBreached: 0,
        elapsedSeconds: 0,
        confessionComingSoon: false,
        vaultComingSoon: false,
      };
    }

    if (this.gameMode === 'arena_tunnel' && this.arenaTunnel) {
      const hit = this.arenaTunnel.getNearestPrompt(
        this.playerController.position,
        this.devSealedDoorsUnlocked,
      );
      return {
        mode: 'arena_tunnel',
        cutsceneActive: false,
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
        partLabel: 'ARENA QUARTER SERVICE TUNNEL',
        altitudeMeters: 0,
        flightLockedReason: 'Low ceilings. Flight disabled.',
        activeCityMarkerLabel: null,
        objective: {
          title: 'Underground Maintenance Tunnel',
          detail: 'Connects Meridian Arena Stage Shaft ↔ THE VAULT (-16)',
        },
        activeDialogue: null,
        activeDialogueChoice: null,
        interactionPrompt: hit?.prompt ?? null,
        holdInteractProgress: null,
        guardsNeutralized: 0,
        totalGuards: 0,
        doorsBreached: 0,
        elapsedSeconds: 0,
        confessionComingSoon: false,
        vaultComingSoon: false,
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
        this.gameMode === 'open_world'
          ? (this.activeAnnexTriggerPrompt ?? this.nearbyFilePrompt)
          : null,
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
            ? 'THE NEST · COMING SOON'
            : null,
      districtBanner:
        this.gameMode === 'open_world' && this.districtBannerTimer > 0
          ? this.districtBannerState
          : null,
      confessionComingSoon: this.confessionComingSoonOpen,
      vaultComingSoon: this.vaultComingSoonOpen,
      powerUnlockBanner:
        this.powerUnlockBannerTimer > 0 ? this.powerUnlockBannerText : null,
      cityTickerText: (() => {
        if (this.gameMode !== 'open_world') return null;
        const save = loadStorySaveCached();
        const completed = save?.act2Completed;
        if (save?.vaultMission7Complete) {
          return 'KILLA TOWER LOCKDOWN: SUBLEVELS UNDER INVESTIGATION.';
        }
        if (!completed) return null;
        if (save?.skywayBridgeStatus === 'closed') {
          return MISSION6B_LINES.tickerClosed;
        }
        if (save?.skywayBridgeStatus === 'reopened') {
          return MISSION6B_LINES.tickerReopened;
        }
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
      mission7RooftopEnding: this.rooftopEndingActive
        ? (() => {
            const save = loadStorySaveCached();
            return {
              active: true,
              stage: this.rooftopEndingStage,
              summary: {
                elapsedSeconds: save?.vaultMission7TimeSec ?? this.vaultElapsedSeconds,
                discardsCalmed: save?.vaultDiscardsCalmed ?? 0,
                discardsKnockedOut: save?.vaultDiscardsKnockedOut ?? 0,
                logsFound: save?.vaultLogsFound.length ?? 0,
                logsTotal: VAULT_ALL_AUDIO_LOGS.length,
                rosaCalmed: Boolean(save?.rosaCalmed),
                discardsHarmed: 'none' as const,
              },
            };
          })()
        : null,
      stratosphere: (() => {
        const mem = this.atmosphere.getStratosphereMemoryStats();
        const alt = this.playerController.position.y;
        return {
          active: this.atmosphere.getStratosphereFactor() > 0.02,
          factor: this.atmosphere.getStratosphereFactor(),
          thinAirActive: this.stratThinAirEnabled && alt > BALANCE.stratosphere.thinAirStartY,
          thinAirEnabled: this.stratThinAirEnabled,
          air: Math.round(this.stratAir),
          maxAir: BALANCE.stratosphere.maxAir,
          airRatio: this.stratAir / BALANCE.stratosphere.maxAir,
          softCeilingActive: alt > BALANCE.stratosphere.softCeilingStartY,
          softCeilingPullRatio: this.playerController.getSoftCeilingPullRatio(),
          altitudeMeters: Math.round(alt),
          showAirDebug: this.stratShowAirDebug,
          memoryMb: mem.currentMb,
          peakMemoryMb: mem.peakMb,
          climbsCompleted: mem.climbsCompleted,
        };
      })(),
      mission8: this.mission8?.getTelemetry(),
      loadoutOverflowOpen: this.loadoutOverflowOpen,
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
    const activeChoiceMission =
      (this.gameMode === 'mission1_part_a' && this.missionPartA?.isDialogueChoiceActive()) ||
      (this.gameMode === 'mission1_part_b' && this.missionPartB?.isDialogueChoiceActive()) ||
      (this.gameMode === 'mission2_part_a' && this.mission2PartA?.isDialogueChoiceActive()) ||
      (this.gameMode === 'mission8' && this.mission8ChoiceActive !== null);
    if (activeChoiceMission) {
      if (!e.repeat && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')) {
        e.preventDefault();
        const tone: DialogueTone =
          e.code === 'Digit1' ? 'spark' : e.code === 'Digit2' ? 'ash' : 'flame';
        this.selectDialogueTone(tone);
      }
      return;
    }
    if (this.gameMode === 'hales_hideout') {
      if (this.confessionChoiceOpen) {
        return;
      }
      if (e.code === 'Enter' && !e.repeat) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.halesHideout?.isInputBlocked()) {
        return;
      }
      if (e.code === 'KeyE' && !e.repeat) {
        const st = this.halesHideout?.getNearestStationPrompt();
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
      if (e.code === 'KeyE' && !e.repeat) {
        if (this.mission4PartA.tryInteract(this.playerController)) {
          this.sound.playUiClick();
          this.emitTelemetry();
          return;
        }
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
      if (e.code === 'KeyH' && !e.repeat) {
        if (this.mission5PartA.tryAskPassphrase()) {
          this.sound.playUiClick();
          this.emitTelemetry();
          return;
        }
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
    } else if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
      if (e.code === 'KeyE') this.keyEHeld = true;
      if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && this.mission6PartA.isInputBlocked()) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.mission6PartA.isInputBlocked()) {
        return;
      }
    } else if (this.gameMode === 'mission6_part_b' && this.mission6PartB) {
      if (e.code === 'KeyE') this.keyEHeld = true;
      if (e.code === 'KeyQ') this.keyQHeld = true;
      if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && this.mission6PartB.isInputBlocked()) {
        this.advanceMissionDialogue();
        return;
      }
      if (this.mission6PartB.isInputBlocked()) {
        return;
      }
    } else if (this.gameMode === 'mission7_part_a' && this.theVault) {
      if (e.code === 'KeyE') {
        this.keyEHeld = true;
        if (
          !e.repeat &&
          !this.vaultObservationChoiceOpen &&
          !this.vaultPersonalPodChoiceOpen &&
          !this.vaultHaleReturnChoiceOpen &&
          !this.theVault.isInputBlocked()
        ) {
          if (this.theVault.handleInteractPress(this.playerController.position)) {
            this.sound.playUiClick();
            this.emitTelemetry();
          }
        }
      }
      if (e.code === 'KeyQ' && !e.repeat && !this.theVault.isInputBlocked() && !this.vaultHaleReturnChoiceOpen) {
        if (this.theVault.tryParryHollowAttack(this.playerController.position)) {
          this.sound.playUiClick();
          this.emitTelemetry();
        }
      }
      if (e.code === 'KeyL' && !e.repeat) {
        const on = this.theVault.toggleFlashlight();
        setVaultFlashlightInSave(on);
        this.sound.playUiToggle();
        this.emitTelemetry();
        return;
      }
      if (e.code === 'Space' && !e.repeat && !this.theVault.isFlightAllowedHere() && !this.theVault.getActiveDialogue()) {
        const nowMs = performance.now();
        if (nowMs - this.vaultLastSpaceTapMs < 360) {
          this.theVault.showLowCeilingWarning();
          this.vaultLastSpaceTapMs = 0;
          this.emitTelemetry();
        } else {
          this.vaultLastSpaceTapMs = nowMs;
        }
      }
      if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && this.theVault.getActiveDialogue()) {
        this.advanceMissionDialogue();
        return;
      }
      if (
        this.theVault.isInputBlocked() ||
        this.theVault.isCombatLocked() ||
        this.theVault.isAscentOrTouchActive() ||
        this.vaultObservationChoiceOpen ||
        this.vaultPersonalPodChoiceOpen ||
        this.vaultHaleReturnChoiceOpen
      ) {
        return;
      }
    } else if (this.gameMode === 'service_annex' && this.serviceAnnex) {
      if (e.code === 'KeyE' && !e.repeat) {
        const hit = this.serviceAnnex.getNearestPrompt(this.playerController.position);
        if (hit?.action === 'vault') {
          this.enterTheVault();
          return;
        }
        if (hit?.action === 'exit') {
          this.exitServiceAnnex();
          return;
        }
        if (hit?.action === 'terminal') {
          this.showTutorialToast('KILLA OS Offline — Sublevels 10-30 sealed over 14 years ago.', 3.8);
          return;
        }
      }
    } else if (this.gameMode === 'arena_tunnel' && this.arenaTunnel) {
      if (e.code === 'KeyE' && !e.repeat) {
        const hit = this.arenaTunnel.getNearestPrompt(
          this.playerController.position,
          this.devSealedDoorsUnlocked,
        );
        if (hit && this.devSealedDoorsUnlocked) {
          this.exitArenaServiceTunnel(hit.action === 'exit_vault' ? 'vault' : 'arena');
          return;
        } else if (hit) {
          this.showTutorialToast('Bulkhead is sealed. Use Dev Menu "Unlock All Sealed Doors" to inspect.', 3.4);
          return;
        }
      }
    }
    if (
      e.code === 'Space' ||
      e.code === 'Tab' ||
      e.code.startsWith('Arrow') ||
      (e.altKey && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4')) ||
      ((e.code === 'ControlLeft' || e.code === 'ControlRight') &&
        this.playerController.isFlying())
    ) {
      e.preventDefault();
    }
    if (this.playerController.isRiding()) {
      if (this.playerVehicles.isDriving()) {
        this.playerVehicles.handleKeyDown(e.code);
      }
      if (!e.repeat) {
        if (e.code === 'Tab') {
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
          this.gameMode === 'training_yard' ||
          (this.gameMode === 'mission1_part_b' && (this.missionPartB?.isFlightAllowed() ?? false)) ||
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
      if (e.code === 'KeyQ') {
        this.combat.setGuardHeld(true);
        return;
      }
      if (e.code === 'KeyX') {
        this.combat.triggerQuake(this.playerController, this.getActiveHostileEnemies());
        return;
      }
      if (e.code === 'KeyR') {
        if (moveUnlocks.isEnabled('spark_burst')) {
          this.startingKit.beginSparkCharge();
        }
        return;
      }
      if (e.code === 'KeyV') {
        if (moveUnlocks.isEnabled('heat_sight')) {
          this.startingKit.heatSightActive = !this.startingKit.heatSightActive;
          this.mission6PartA?.hunterDrones.setHeatSightActive(
            this.startingKit.heatSightActive,
          );
          this.sound.playHeatSightToggle(this.startingKit.heatSightActive);
          this.emitTelemetry();
        }
        return;
      }
      if (e.code === 'KeyZ' && !this.playerController.isRiding()) {
        this.sungaze.press();
        return;
      }
      if (e.code === 'KeyG') {
        this.keyGHeld = true;
        return;
      }
      if (e.code === 'Tab' && !this.playerController.isRiding()) {
        if (!this.quickWheelOpen) {
          this.quickWheelOpen = true;
          this.playerController.clearInputs();
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
          this.emitTelemetry();
        }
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
              `Recovered File · ${actRes.collectedFileTitle} (+40 Kindling)`,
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
          const annexTrig = this.campusAnnex.getNearestTrigger(pPos);
          if (annexTrig) {
            if (annexTrig.kind === 'service_annex_dock') {
              if (!annexTrig.locked) this.enterServiceAnnex();
              else this.showTutorialToast('Visit Dr. Hale at THE NEST after collecting all 4 fragments first.', 4.0);
              return;
            }
            if (annexTrig.kind === 'roof_elevator') {
              if (!annexTrig.locked) this.devJumpToVaultRoom('r_ascent_shaft');
              else this.showTutorialToast('Ascent Shaft is locked from the surface.', 3.2);
              return;
            }
            if (annexTrig.kind === 'arena_shaft_door') {
              if (!annexTrig.locked) this.enterArenaServiceTunnel('arena');
              else this.showTutorialToast('Meridian Arena Stage Shaft bulkhead is sealed.', 3.4);
              return;
            }
          }
          if (this.homeSystem.tryInteract(pPos)) {
            this.emitTelemetry();
            return;
          }
          if (this.bayLastResult.nearLighthouseLamp) {
            const nextLit = !this.meridianBay.isDriftLighthouseLit();
            this.meridianBay.setDriftLighthouseLit(nextLit);
            this.interactiveWorld.showBanner(
              nextLit ? 'Drift Island Lighthouse lit.' : 'Drift Island Lighthouse extinguished.',
              2.6,
            );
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
        if (e.code === 'KeyN' && !e.repeat) {
          this.useMedkit();
          return;
        }
      } else if (e.code === 'KeyE') {
        // Inside missions/hideout, don't hijack E for TK lift unless explicitly triggered
        return;
      }
      const slotDigit =
        e.code === 'Digit1' ? 1 :
        e.code === 'Digit2' ? 2 :
        e.code === 'Digit3' ? 3 :
        e.code === 'Digit4' ? 4 : 0;
      if (slotDigit > 0) {
        if (this.quickWheelOpen) {
          this.quickWheelSelectedSlot = slotDigit;
          this.emitTelemetry();
          return;
        }
        if (e.altKey) {
          this.triggerHeroCallIn(slotDigit);
          return;
        }
        const canUseHeroSlot =
          this.gameMode === 'open_world' ||
          this.gameMode === 'training_yard' ||
          this.gameMode === 'mission3_part_b' ||
          this.gameMode === 'mission4_part_a' ||
          this.gameMode === 'mission4_part_b' ||
          this.gameMode === 'mission5_part_a' ||
          this.gameMode === 'mission5_part_b' ||
          this.gameMode === 'mission6_part_a';
        if (canUseHeroSlot && this.heroPowers.isSlotUnlocked(slotDigit)) {
          this.triggerHeroPowerSlot(slotDigit);
          return;
        }
      }
      this.abilityManager.handleKeyDown(e.code, this.abilityContext);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'KeyE') {
      this.keyEHeld = false;
    }
    if (e.code === 'KeyG') {
      this.keyGHeld = false;
    }
    if (e.code === 'Tab' && this.quickWheelOpen) {
      this.quickWheelOpen = false;
      this.emitTelemetry();
    }
    if (e.code === 'KeyQ') {
      this.keyQHeld = false;
      this.combat.setGuardHeld(false);
    }
    if (e.code === 'KeyR' && this.startingKit.isSparkCharging()) {
      this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
      this._projScratch.copy(this.playerController.position);
      this._projScratch.y += 1.3;
      this._projScratch.addScaledVector(this._aimScratch, 0.9);
      this.startingKit.releaseSparkBurst(this._projScratch, this._aimScratch);
    }
    if (e.code === 'KeyZ') {
      this.sungaze.release();
    }
    this.playerVehicles.handleKeyUp(e.code);
    this.playerController.handleKeyUp(e.code);
  };

  private onBlur = (): void => {
    this.keyEHeld = false;
    this.keyQHeld = false;
    this.keyGHeld = false;
    this.sungaze.cancelInput();
    this.quickWheelOpen = false;
    this.combat.setGuardHeld(false);
    this.combat.cancelBlazeFistCharge();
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
    if (this.gameMode === 'mission6_part_a' && this.mission6PartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission6_part_b' && this.mission6PartB?.isInputBlocked()) {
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
        // Throw if currently holding a Skyway traffic vehicle or starting-kit object
        if (this.meridianSkyway.isHoldingVehicle()) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this.meridianSkyway.throwGrabbedVehicle(this.playerController.position, this._aimScratch);
          this.emitTelemetry();
          return;
        }
        if (this.startingKit.hasGrabbed()) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this.startingKit.throwGrabbed(this._aimScratch, this.dynamicObjects);
          this.emitTelemetry();
          return;
        }
        if (this.gameMode === 'mission2_part_b' && this.mission2PartB) {
          if (this.mission2PartB.onPlayerAttackTriggered(this.playerController)) {
            this.emitTelemetry();
            return;
          }
        }
        // Start Blaze Fist charge (released quickly = combo strike; held = Blaze Fist!)
        this.combat.beginBlazeFistCharge();
        return;
      }
      if (e.button === 2) {
        if (this.gameMode === 'mission7_part_a' && this.theVault) {
          if (this.theVault.tryCatchHollowDebris(this.playerController.position)) {
            this.sound.playUiClick();
            this.emitTelemetry();
            return;
          }
        }
        if (moveUnlocks.isEnabled('grab_throw')) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          const grabbed = this.startingKit.tryGrab(
            this.playerController.position,
            this._aimScratch,
            this.getActiveHostileEnemies(),
            this.dynamicObjects,
          );
          if (!grabbed) {
            this.meridianSkyway.tryGrabVehicle(this.playerController.position, this._aimScratch);
          }
          this.emitTelemetry();
        }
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
      if (this.pointerLocked && this.combat.isBlazeFistCharging()) {
        const hit = this.combat.releaseBlazeFistOrCombo(
          this.thirdPersonCam.camera,
          this.playerController,
          this.getActiveHostileEnemies(),
          this.dynamicObjects,
        );
        if (hit && this.gameMode === 'mission2_part_b' && this.mission2PartB) {
          this.mission2PartB.onPlayerAttackTriggered(this.playerController);
        } else if (hit && this.gameMode === 'mission2_part_a' && this.mission2PartA) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this._projScratch.copy(this.playerController.position).addScaledVector(this._aimScratch, 2.0);
          this._projScratch.y += 1.1;
          this.mission2PartA.handlePlayerImpact(this._projScratch, this._aimScratch, 3.8, 60);
        } else if (hit && this.gameMode === 'mission3_part_a' && this.mission3PartA) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this._projScratch.copy(this.playerController.position).addScaledVector(this._aimScratch, 2.2);
          this._projScratch.y += 1.1;
          this.mission3PartA.handlePlayerImpact(this._projScratch, 4.4, 58 * this.combat.damageMultiplier);
        } else if (hit && this.gameMode === 'mission3_part_b' && this.mission3PartB) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this._projScratch.copy(this.playerController.position).addScaledVector(this._aimScratch, 2.4);
          this._projScratch.y += 1.1;
          this.mission3PartB.handlePlayerImpact(this._projScratch, 4.6, 60 * this.combat.damageMultiplier);
        } else if (hit && this.gameMode === 'mission4_part_a' && this.mission4PartA) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this._projScratch.copy(this.playerController.position).addScaledVector(this._aimScratch, 2.2);
          this._projScratch.y += 1.1;
          this.mission4PartA.handlePlayerImpact(this._projScratch, 4.2, 52 * this.combat.damageMultiplier);
        } else if (hit && this.gameMode === 'mission4_part_b' && this.mission4PartB) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this._projScratch.copy(this.playerController.position).addScaledVector(this._aimScratch, 2.4);
          this._projScratch.y += 1.1;
          this.mission4PartB.handlePlayerImpact(this._projScratch, 4.6, 56 * this.combat.damageMultiplier);
        } else if (hit && this.gameMode === 'mission5_part_a' && this.mission5PartA) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this._projScratch.copy(this.playerController.position).addScaledVector(this._aimScratch, 2.1);
          this._projScratch.y += 1.1;
          this.mission5PartA.applyPlayerAttackAt(this._projScratch, 3.8, 48 * this.combat.damageMultiplier);
        } else if (hit && this.gameMode === 'mission5_part_b' && this.mission5PartB) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this._projScratch.copy(this.playerController.position).addScaledVector(this._aimScratch, 2.4);
          this._projScratch.y += 1.1;
          this.mission5PartB.handlePlayerImpact(this._projScratch, 4.4, 54 * this.combat.damageMultiplier);
        } else if (hit && this.gameMode === 'mission6_part_a' && this.mission6PartA) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this._projScratch.copy(this.playerController.position).addScaledVector(this._aimScratch, 2.8);
          this._projScratch.y += 1.1;
          this.mission6PartA.handlePlayerImpact(this._projScratch, 4.2, 42 * this.combat.damageMultiplier);
        } else if (hit && this.gameMode === 'mission6_part_b' && this.mission6PartB) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this._projScratch.copy(this.playerController.position).addScaledVector(this._aimScratch, 2.8);
          this._projScratch.y += 1.1;
          this.mission6PartB.handlePlayerImpact(this._projScratch, 4.4, 46 * this.combat.damageMultiplier);
        } else if (hit && this.gameMode === 'mission8' && this.mission8?.active) {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this._projScratch.copy(this.playerController.position).addScaledVector(this._aimScratch, 2.8);
          this._projScratch.y += 1.1;
          this.mission8.recordPlayerMove('melee_heavy');
          this.mission8.damageMark(46 * this.combat.damageMultiplier, this._projScratch);
        } else if (hit && this.gameMode === 'open_world') {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this._projScratch.copy(this.playerController.position).addScaledVector(this._aimScratch, 1.8);
          this._projScratch.y += 1.0;
          this.openWorldActivities.handlePlayerPowerOrStrikeImpact(this._projScratch, 3.6, 45 * this.combat.damageMultiplier);
          this.checkCivicAssist(this._projScratch, 3.6, 45 * this.combat.damageMultiplier);
        }
      }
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
    if (this.gameMode === 'mission6_part_a' && this.mission6PartA?.isInputBlocked()) {
      return;
    }
    if (this.gameMode === 'mission6_part_b' && this.mission6PartB?.isInputBlocked()) {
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

        // Starting Kit hit-pause & fist glow & pooled VFX update
        if (this.startingKit.hitstopTimer > 0) {
          this.startingKit.hitstopTimer = Math.max(0, this.startingKit.hitstopTimer - dt);
        }
        if (this.ashedOverlayTimer > 0) this.ashedOverlayTimer = Math.max(0, this.ashedOverlayTimer - dt);
        if (this.ashedTickerTimer > 0) this.ashedTickerTimer = Math.max(0, this.ashedTickerTimer - dt);
        if (this.fusionBannerTimer > 0) this.fusionBannerTimer = Math.max(0, this.fusionBannerTimer - dt);
        if (this.callInBannerTimer > 0) this.callInBannerTimer = Math.max(0, this.callInBannerTimer - dt);
        if (this.tutorialToastTimer > 0) this.tutorialToastTimer = Math.max(0, this.tutorialToastTimer - dt);

        if (!this.isPaused && !this.missionGameOver && this.gameMode !== 'title' && this.gameMode !== 'story_transition') {
          this.emberRebirth.update(dt);
          const igniteRes = this.emberRebirth.tickIgniteHold(
            dt,
            this.keyGHeld,
            this.playerController.health,
          );
          if (igniteRes.triggered) {
            if (this.gameMode === 'mission6_part_b' && this.mission6PartB) {
              this.mission6PartB.notifySyncIgniteFired();
            }
            this.playerController.health = igniteRes.newHealth;
            const effMax = this.emberRebirth.getEffectiveMaxHealth(this.baseMaxHealth);
            this.playerController.setMaxHealth(effMax);
            this.fireRebirthBurst(false);
            this.playerCharacter.setBurnoutState(
              this.emberRebirth.burnoutActive,
              this.atmosphere.getElapsedTime(),
            );
            this.emitTelemetry();
          }
          this.playerCharacter.setBurnoutState(
            this.emberRebirth.burnoutActive,
            this.atmosphere.getElapsedTime(),
          );

          // Afterburn & Stopped Clock timers
          if (this.afterburnTimer > 0) {
            this.afterburnTimer = Math.max(0, this.afterburnTimer - dt);
            this.afterburnTrailTimer -= dt;
            if (this.afterburnTrailTimer <= 0) {
              this.afterburnTrailTimer = 0.09;
              const trailPos = this.playerController.position.clone().add(new THREE.Vector3(0, 0.35, 0));
              this.particles.emitBurst(trailPos, 5, 0xf97316, 2.2, 0.38, 0.2, 1.0);
              const tDmg = BALANCE.heroPowers.brian.spare.trailDamagePerSec * 0.09;
              const tRad = BALANCE.heroPowers.brian.spare.trailRadiusMeters;
              for (const e of this.getActiveHostileEnemies()) {
                if (e.position.distanceTo(trailPos) <= tRad) {
                  e.onDamage({
                    targetId: e.id,
                    amount: tDmg,
                    hitPoint: e.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
                    direction: new THREE.Vector3(0, 1, 0),
                    sourceAbility: 'fire',
                    chainDepth: 0,
                  });
                }
              }
            }
          }
          if (this.stoppedClockTimer > 0) {
            this.stoppedClockTimer = Math.max(0, this.stoppedClockTimer - dt);
            if (this.stoppedClockTimer <= 0) {
              this.sound.setTimeFrozenSound(false);
              this.sound.playExplosionAt(0, 'medium', this.playerController.position);
              for (const stored of this.stoppedClockStoredHits) {
                this.scene.remove(stored.orb);
                if (stored.target.isAlive()) {
                  stored.target.onDamage({
                    targetId: stored.target.id,
                    amount: stored.amount,
                    hitPoint: stored.point,
                    direction: new THREE.Vector3(0, 1, 0),
                    sourceAbility: 'fire',
                    chainDepth: 0,
                  });
                }
                this.particles.emitBurst(stored.point, 12, 0xef4444, 7.5, 0.45, 1.2, 1.2);
              }
              this.stoppedClockStoredHits = [];
            }
          }
          if (this.bridgeReopenTimer > 0) {
            this.bridgeReopenTimer = Math.max(0, this.bridgeReopenTimer - dt);
            if (this.bridgeReopenTimer <= 0) {
              updateStoryCheckpoint('open_world', { skywayBridgeStatus: 'reopened' });
              this.act2Landmarks.setTempoDefeated(true, true);
              this.cachedAct2Telemetry = null;
              this.interactiveWorld.showBanner(MISSION6B_LINES.tickerReopened, 4.5);
              this.emitTelemetry();
            }
          }
        }
        const afterburnScale =
          this.afterburnTimer > 0 ? BALANCE.heroPowers.brian.spare.worldTimeScale : 1.0;
        const stoppedScale = this.stoppedClockTimer > 0 ? 0.0 : 1.0;
        const worldDt =
          dt *
          this.emberRebirth.getWorldTimeScale(this.quickWheelOpen) *
          this.sungaze.getWorldTimeScale() *
          afterburnScale *
          stoppedScale;

        if (!this.isPaused && !this.missionGameOver && this.gameMode !== 'title' && this.gameMode !== 'story_transition') {
          this.sungaze.update(worldDt, dt);
          this.playerCharacter.setSungazeEyeState(
            this.sungaze.eyeState,
            this.sungaze.eyeIntensity,
          );
          const afterburnSpeedMult =
            this.afterburnTimer > 0 ? BALANCE.heroPowers.brian.spare.sprintSpeedMult : 1.0;
          this.playerController.externalMoveSpeedMult =
            this.sungaze.getMoveSpeedMultiplier() *
            this.heroPowers.getPassiveSpeedMultiplier() *
            afterburnSpeedMult;
          if (this.daybreakCamTimer > 0) {
            this.daybreakCamTimer = Math.max(0, this.daybreakCamTimer - dt);
          }
        } else {
          this.playerController.externalMoveSpeedMult = 1.0;
        }

        const fistGlow = Math.max(
          this.combat.getBlazeFistChargeRatio(),
          this.combat.diveCharged ? 0.65 : 0,
        );
        this.playerCharacter.setFistGlow(fistGlow, this.combat.diveCharged ? 0xffaa00 : 0xff6a00);
        if (!this.isPaused && this.gameMode !== 'title' && this.gameMode !== 'story_transition') {
          this.thirdPersonCam.camera.getWorldDirection(this._aimScratch).normalize();
          this.startingKit.update(
            dt,
            this.playerController.position,
            this._aimScratch,
            this.playerController.isDashing(),
            this.getActiveHostileEnemies(),
          );
          if (this.startingKit.isHoldingEnemy()) {
            this.startingKit.tickPinHeldEnemy(dt, this.keyEHeld || this.touchHoldInteract);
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
          const m1aSimDt = dt * this.missionPartA.getParrySlowMoScale();
          this.disturbances.update(m1aSimDt);
          if (!this.missionPartA.isInputBlocked()) {
            this.abilityManager.update(m1aSimDt, this.abilityContext);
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

          this.playerController.update(m1aSimDt, this.thirdPersonCam.yaw, animState);
          const guards = this.missionPartA.getGuards();
          this.dynamicObjects.update(m1aSimDt, guards);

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
            this.atmosphere.update(m1aSimDt, pPos);

            if (this.playerController.health <= 0) {
              this.handleMissionHealthDepleted();
            }
            this.combat.update(m1aSimDt, this.playerController, () =>
              this.handleMissionHealthDepleted(),
            );
            this.explosionSystem.update(m1aSimDt);
            this.particles.update(m1aSimDt);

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
        } else if (this.gameMode === 'mission6_part_a' && this.mission6PartA) {
          const timeScale = this.mission6PartA.getPlayerTimeScale();
          const pDt = dt * timeScale;
          const isFrozen = this.mission6PartA.isTimeFrozen();
          if (!isFrozen) {
            this.meridianSkyway.update(
              dt,
              this.playerController.position,
              0.85,
              this.skywayTrafficCallbacks,
            );
          }
          this.updateSkywayDebug(dt);
          if (!this.mission6PartA.isInputBlocked()) {
            this.abilityManager.restoreEnergy(11.0 * dt);
            this.abilityManager.update(pDt, this.abilityContext);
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
              pDt,
              this.thirdPersonCam.yaw,
              animState,
              this.thirdPersonCam.pitch,
            );
          }
          this.mission6PartA.hunterDrones.setHeatSightActive(
            this.startingKit.heatSightActive,
          );
          this.mission6PartA.update(dt, this.keyEHeld, this.playerController.isDashing());
          if (!isFrozen) {
            this.explosionSystem.update(dt);
            this.particles.update(dt);
          }
          if (this.mission6PartA.phase === 'to_be_continued') {
            this.startMission6PartB('mission6_part_b_boss');
            return;
          }
          const camOverride6 = this.mission6PartA.getCameraOverride();
          const state6 = this.playerController.getMovementState();
          this.thirdPersonCam.update(
            dt,
            this.playerController.position,
            state6 === 'Sprinting' || this.playerController.isDashing(),
            state6 === 'Fast Flight' || this.playerController.isFlying(),
            undefined,
            false,
            undefined,
            camOverride6 ?? undefined,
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
        } else if (this.gameMode === 'mission6_part_b' && this.mission6PartB) {
          if (!this.mission6PartB.isInputBlocked()) {
            this.abilityManager.restoreEnergy(11.0 * dt);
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
            if (this.playerController.isDashing()) {
              this.mission6PartB.recordFlameDashTrail(this.playerController.position);
            }
          }
          this.mission6PartB.update(dt, this.keyEHeld, this.keyQHeld);
          this.meridianSkyway.update(
            dt,
            this.playerController.position,
            0.55,
            this.skywayTrafficCallbacks,
          );
          if (!this.mission6PartB.isFrozenWorldActive()) {
            this.explosionSystem.update(dt);
          }
          this.particles.update(dt);
          const camOverride6B = this.mission6PartB.getCameraOverride();
          if (
            (this.mission6PartB.phase === 'choice_moment' ||
              this.mission6PartB.phase === 'complete') &&
            document.pointerLockElement === this.renderer.domElement
          ) {
            document.exitPointerLock?.();
          }
          const state6B = this.playerController.getMovementState();
          this.thirdPersonCam.update(
            dt,
            this.playerController.position,
            state6B === 'Sprinting' || this.playerController.isDashing(),
            state6B === 'Fast Flight' || this.playerController.isFlying(),
            undefined,
            false,
            undefined,
            camOverride6B ?? undefined,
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
            this.startingKit.heatSightActive,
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
        } else if (this.gameMode === 'hales_hideout' && this.halesHideout) {
          this.disturbances.update(dt);
          this.abilityManager.update(dt, this.abilityContext);
          const blocked = this.halesHideout.isInputBlocked() || this.isHideoutOverlayOpen || this.confessionChoiceOpen;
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
          const hideoutRes = this.halesHideout.update(worldDt, pPos, (_origin, dmg) => {
            if (this.combat.isGuarding()) {
              this.halesHideout?.recordTrainingParry();
              this.sound.playHeavyChunkHit();
              this.particles.emitBurst(pPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 12, 0x38bdf8, 5, 0.35, 2, 0.7);
              return;
            }
            if (!this.isInvincible) {
              this.combat.damagePlayer(dmg, this.playerController);
            }
          });
          this.lastHideoutCutsceneCam = hideoutRes.cutsceneCamera;
          if (this.halesHideout.isTrainingDroneActive()) {
            const dPos = this.halesHideout.getTrainingDronePosition();
            if (pPos.distanceTo(dPos) <= 2.6) {
              this.halesHideout.completeTrainingDroneCatch();
              this.sound.playRebirthFlame();
              this.particles.emitBurst(dPos, 24, 0xf59e0b, 7.5, 0.55, 2, 1.2);
              this.emitTelemetry();
            }
          }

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
        } else if (this.gameMode === 'service_annex' && this.serviceAnnex) {
          this.abilityManager.update(dt, this.abilityContext);
          const animState = {
            ...this.abilityManager.getAnimationState(),
            meleeAnimTimer: 0,
            meleeCombo: 0,
            isGuarding: false,
            damageFlash: 0,
            lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
            lookYawOffset: undefined,
            forcedExpression: null,
          };
          this.playerController.update(dt, this.thirdPersonCam.yaw, animState, this.thirdPersonCam.pitch);
          this.serviceAnnex.update(dt);
          this.atmosphere.setIndoorMissionOverride(true, 0);
          this.atmosphere.update(dt, this.playerController.position);
          this.telemetryElapsed += dt;
          if (this.telemetryElapsed >= 0.1) {
            this.telemetryElapsed = 0;
            this.emitTelemetry();
          }
        } else if (this.gameMode === 'arena_tunnel' && this.arenaTunnel) {
          this.abilityManager.update(dt, this.abilityContext);
          const animState = {
            ...this.abilityManager.getAnimationState(),
            meleeAnimTimer: 0,
            meleeCombo: 0,
            isGuarding: false,
            damageFlash: 0,
            lookPitch: (this.thirdPersonCam.pitch - 0.24) * 0.55,
            lookYawOffset: undefined,
            forcedExpression: null,
          };
          this.playerController.update(dt, this.thirdPersonCam.yaw, animState, this.thirdPersonCam.pitch);
          this.arenaTunnel.update(dt, this.playerController.position);
          this.atmosphere.setIndoorMissionOverride(true, 0);
          this.atmosphere.update(dt, this.playerController.position);
          this.telemetryElapsed += dt;
          if (this.telemetryElapsed >= 0.1) {
            this.telemetryElapsed = 0;
            this.emitTelemetry();
          }
        } else if (this.gameMode === 'mission7_part_a' && this.theVault) {
          const blocked =
            this.theVault.isInputBlocked() ||
            this.theVault.isAscentOrTouchActive() ||
            this.vaultObservationChoiceOpen ||
            this.vaultPersonalPodChoiceOpen ||
            this.vaultHaleReturnChoiceOpen;
          this.vaultElapsedSeconds += dt;
          this.theVault.setMuted(this.sound.isMuted());

          // Dynamic corridor vs Atrium shaft flight lock
          const flightAllowed = this.theVault.isFlightAllowedHere();
          if (flightAllowed !== this.vaultLastFlightAllowed) {
            this.vaultLastFlightAllowed = flightAllowed;
            this.abilityManager.flight.setFlightLocked(
              flightAllowed ? null : 'Low ceilings. Flight disabled.',
              this.abilityContext,
            );
          }

          if (!blocked) {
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
            // Slow movement gently inside flooded server water
            if (this.theVault.isInFloodedWater() && !this.playerController.isFlying()) {
              const wMult = BALANCE.vault.floodedHazard.waterSpeedMult;
              this.playerController.velocity.x *= wMult;
              this.playerController.velocity.z *= wMult;
            }
          }

          const pPos = this.playerController.position;
          const cam = this.thirdPersonCam.camera;
          cam.getWorldDirection(this.audioCamDirScratch);
          const horizSpd = Math.hypot(
            this.playerController.velocity.x,
            this.playerController.velocity.z,
          );
          const isCrouching = this.playerController.isCrouching();
          const isMoving = !blocked && horizSpd > 0.35;
          const moveState = this.playerController.getMovementState();
          const isSprinting = !blocked && moveState === 'Sprinting';

          this.theVault.update(
            dt,
            pPos,
            this.audioCamDirScratch,
            isCrouching,
            isMoving,
            isSprinting,
            !blocked && (this.keyEHeld || this.touchHoldInteract),
            this.startingKit.heatSightActive,
          );

          this.heroPowers.update(dt);
          this.combat.update(dt, this.playerController, () => {
            this.playerController.revive();
            const sub = this.theVault?.getTelemetry().sublevel ?? -10;
            const respawnSub: VaultSublevelJumpId = sub <= -15 ? -15 : -10;
            const respawnPos = this.theVault!.getSublevelSpawnWorldPos(respawnSub);
            this.playerController.teleportTo(
              respawnPos.x,
              respawnPos.y,
              respawnPos.z,
              Math.PI,
            );
          });
          this.atmosphere.setIndoorMissionOverride(true, 0);
          this.atmosphere.update(dt, pPos);
          this.particles.update(dt);

          this.sound.updateListener(
            cam.position,
            this.audioCamDirScratch.x,
            this.audioCamDirScratch.y,
            this.audioCamDirScratch.z,
            cam.up.x,
            cam.up.y,
            cam.up.z,
          );

          const camShake = this.combat.consumeCameraShake();
          if (camShake > 0) this.thirdPersonCam.addShake(camShake);
          this.thirdPersonCam.update(
            dt,
            pPos,
            isSprinting || moveState === 'Fast Flight',
            this.playerController.isFlying(),
            undefined,
            true,
            undefined,
            undefined,
            this.fillCameraContext(true),
          );
          const hollowCam = this.theVault.getHollowCutsceneCameraOverride();
          if (hollowCam) {
            this.thirdPersonCam.camera.position.lerp(hollowCam.position, Math.min(1, dt * 3.0));
            this.thirdPersonCam.camera.lookAt(hollowCam.lookAt);
            if (typeof hollowCam.fov === 'number' && Math.abs(this.thirdPersonCam.camera.fov - hollowCam.fov) > 0.1) {
              this.thirdPersonCam.camera.fov = THREE.MathUtils.lerp(this.thirdPersonCam.camera.fov, hollowCam.fov, Math.min(1, dt * 3.0));
              this.thirdPersonCam.camera.updateProjectionMatrix();
            }
          } else if (this.theVault.isFinalLogPlaying()) {
            const flCfg = BALANCE.vaultPartB.finalLog;
            const targetCamPos = pPos
              .clone()
              .add(new THREE.Vector3(flCfg.camPullbackRight, flCfg.camPullbackUp, flCfg.camPullbackBack));
            this.thirdPersonCam.camera.position.lerp(targetCamPos, Math.min(1, dt * 1.6));
            this.thirdPersonCam.camera.lookAt(pPos.x, pPos.y + 1.4, pPos.z - 2.0);
          }

          this.renderer.info.reset();
          if (this.composer && this.qualityConfig.useComposer && !this.isSoftwareGl) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.thirdPersonCam.camera);
          }
          this.lastDrawCalls = this.renderer.info.render.calls;

          this.telemetryElapsed += delta;
          if (this.telemetryElapsed >= 0.08) {
            this.telemetryElapsed = 0;
            this.emitTelemetry();
          }
        } else if (this.gameMode === 'training_yard') {
          this.disturbances.update(dt);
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
          const pPos = this.playerController.position;
          this.heroPowers.update(dt);
          this.trainingYard.update(
            worldDt,
            pPos,
            this.playerController.health > 0,
            (origin, dmg, attackerId) => {
              const dummy = this.trainingYard.dummies.find((d) => d.id === attackerId);
              if (pPos.distanceTo(origin) <= 11.5) {
                this.combat.damagePlayer(dmg, this.playerController, undefined, dummy);
              }
            },
          );
          if (this.trainingYardDiscards.length > 0) {
            const moveSt = this.playerController.getMovementState();
            const tyNoise = moveSt === 'Sprinting' ? 42 : moveSt === 'Walking' ? 16 : 0;
            for (const d of this.trainingYardDiscards) {
              d.update(
                worldDt,
                pPos,
                tyNoise,
                this.startingKit.heatSightActive,
                false,
                true,
                () => {},
                (dmg) => {
                  this.combat.damagePlayer(dmg, this.playerController);
                },
              );
            }
          }
          this.combat.update(dt, this.playerController, () => {
            this.playerController.revive();
          });
          this.atmosphere.setIndoorMissionOverride(false, 0);
          this.atmosphere.update(dt, pPos);
          this.particles.update(dt);
          const camShake = this.combat.consumeCameraShake();
          if (camShake > 0) this.thirdPersonCam.addShake(camShake);
          const state = this.playerController.getMovementState();
          this.thirdPersonCam.update(
            dt,
            pPos,
            state === 'Sprinting' || state === 'Fast Flight',
            this.playerController.isFlying(),
            undefined,
            true,
            undefined,
            undefined,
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
          if (this.telemetryElapsed >= 0.08) {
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
          if (this.rooftopEndingActive) {
            const rt = BALANCE.vaultPartC.rooftop;
            this.rooftopEndingTimer += dt;
            this.rooftopThunderTimer -= dt;
            if (this.rooftopThunderTimer <= 0) {
              this.rooftopThunderTimer = rt.thunderIntervalSec;
              this.sound.playThunder();
            }
            if (this.rooftopMarkObj) {
              const tWind = this.rooftopEndingTimer;
              this.rooftopMarkObj.capePivot.rotation.x =
                0.32 + Math.sin(tWind * 7.4) * 0.14 + Math.cos(tWind * 13.1) * 0.06;
              this.rooftopMarkObj.capePivot.rotation.z = Math.sin(tWind * 4.2) * 0.09;
            }
            if (this.rooftopEndingStage === 'mark' && this.rooftopEndingTimer >= rt.summaryDelaySec) {
              this.rooftopEndingStage = 'summary';
              this.emitTelemetry();
            } else if (
              this.rooftopEndingStage === 'summary' &&
              this.rooftopEndingTimer >= rt.summaryDelaySec + 4.4
            ) {
              this.rooftopEndingStage = 'm8_title';
              this.emitTelemetry();
            } else if (
              this.rooftopEndingStage === 'm8_title' &&
              this.rooftopEndingTimer >= rt.summaryDelaySec + 4.4 + rt.mission8CardDurationSec
            ) {
              this.rooftopEndingActive = false;
              this.startMission8('opening');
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

          // Stratosphere soft ceiling & Thin Air system (free roam + Mission 8)
          this.playerController.setSoftCeiling(
            BALANCE.stratosphere.softCeilingStartY,
            BALANCE.stratosphere.maxY,
            BALANCE.stratosphere.softPullStrength,
          );
          const altY = this.playerController.position.y;
          if (this.stratThinAirEnabled && altY > BALANCE.stratosphere.thinAirStartY) {
            const drainRate =
              this.gameMode === 'mission8'
                ? BALANCE.stratosphere.missionDrainPerSec
                : BALANCE.stratosphere.freeRoamDrainPerSec;
            this.stratAir = Math.max(0, this.stratAir - drainRate * dt);
          } else {
            this.stratAir = Math.min(
              BALANCE.stratosphere.maxAir,
              this.stratAir + BALANCE.stratosphere.refillPerSec * dt,
            );
          }
          const airRatio = this.stratAir / BALANCE.stratosphere.maxAir;
          const speedThinMult =
            this.stratThinAirEnabled && altY > BALANCE.stratosphere.thinAirStartY
              ? BALANCE.stratosphere.minSpeedMult + (1 - BALANCE.stratosphere.minSpeedMult) * airRatio
              : 1.0;
          const boostThinMult =
            this.stratThinAirEnabled && altY > BALANCE.stratosphere.thinAirStartY
              ? BALANCE.stratosphere.minBoostMult + (1 - BALANCE.stratosphere.minBoostMult) * airRatio
              : 1.0;
          const heatCapThinMult =
            this.stratThinAirEnabled && altY > BALANCE.stratosphere.thinAirStartY
              ? BALANCE.stratosphere.minHeatCapMult + (1 - BALANCE.stratosphere.minHeatCapMult) * airRatio
              : 1.0;
          this.playerController.setThinAirMultipliers(
            speedThinMult * this.heroPowers.getMarkPassiveFlightSpeedMult(),
            boostThinMult,
          );
          this.sungaze.setThinAirHeatCapMult(heatCapThinMult);

          // Mission 8 active update
          if (this.gameMode === 'mission8' && this.mission8?.active) {
            if (this.mission8OpeningLineTimer > 0) {
              this.mission8OpeningLineTimer -= delta;
              if (this.mission8OpeningLineTimer <= 0) {
                this.mission8OpeningLine = null;
              }
            }
            const inp = this.playerController.getInputState();
            const steerX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
            const steerZ = (inp.backward ? 1 : 0) - (inp.forward ? 1 : 0);
            this.m8Boost = inp.sprint;
            this.mission8.update(
              dt * this.m8TimeScale,
              delta,
              this.playerController.position,
              this.startingKit.heatSightActive,
              {
                holdE: this.keyEHeld,
                holdQ: this.keyQHeld,
                boost: this.m8Boost,
                steerX,
                steerZ,
              },
              this._m8WindScratch,
            );
          } else {
            this._m8WindScratch.set(0, 0, 0);
          }

          if (this.playerController.isFlying()) {
            this.playerController.setExternalWind(
              this.atmosphere.getWindX() + this._m8WindScratch.x,
              this.atmosphere.getWindZ() + this._m8WindScratch.z,
            );
          } else if (this.bayLastResult.fogPushRatio > 0.01) {
            this.playerController.setExternalWind(
              this.bayLastResult.fogPushX,
              this.bayLastResult.fogPushZ,
            );
          } else {
            this.playerController.setExternalWind(0, 0);
          }

          // Meridian Bay swimming, diving, Breath Meter & Drift Island fog gate
          const prePos = this.playerController.position;
          const overBayWater =
            this.gameMode === 'open_world' && isPointInMeridianBayWater(prePos.x, prePos.z);
          const seabedY = overBayWater ? getTerrainHeight(prePos.x, prePos.z) : -12;
          const enterWater =
            overBayWater &&
            !this.playerController.isFlying() &&
            prePos.y <= WATER_SURFACE_Y + 0.35;
          this.playerController.setWaterContext(enterWater, WATER_SURFACE_Y, seabedY);

          const isSubmergedNow = this.playerController.isSubmerged();
          const swCfg = BALANCE.bay.swimming;
          if (this.bayFireFizzleTimer > 0) {
            this.bayFireFizzleTimer = Math.max(0, this.bayFireFizzleTimer - dt);
          }
          if (isSubmergedNow) {
            this.abilityManager.fire.setStreamHeld(false);
            if (!this.bayInfiniteBreath) {
              const drainMult = this.playerController.isSwimmingFast() ? swCfg.fastBreathDrainMult : 1.0;
              this.bayBreath = Math.max(0, this.bayBreath - swCfg.breathDrainPerSec * drainMult * dt);
              if (this.bayBreath <= 0.01) {
                this.bayGasping = true;
                this.playerController.setBreathEmptyPushUp(true);
                this.meridianBay.playGaspCue();
              }
            }
            this.bayBubbleAccum += dt;
            if (this.bayBubbleAccum >= 0.42) {
              this.bayBubbleAccum = 0;
              this.meridianBay.emitBubbles(prePos.x, prePos.y + 1.1, prePos.z, 2);
            }
          } else {
            this.bayBreath = Math.min(swCfg.maxBreath, this.bayBreath + swCfg.breathRefillPerSec * dt);
            if (this.bayGasping && this.bayBreath > swCfg.maxBreath * 0.2) {
              this.bayGasping = false;
              this.playerController.setBreathEmptyPushUp(false);
            }
          }

          if (this.playerController.isInWater() && this.playerController.isSwimmingFast()) {
            this.baySplashAccum += dt;
            if (this.baySplashAccum >= 0.55) {
              this.baySplashAccum = 0;
              this.meridianBay.notifyWaterSplash(prePos.x, prePos.z, swCfg.swimNoiseFast);
            }
          }

          this.playerController.update(
            dt * (this.gameMode === 'mission8' ? this.m8TimeScale : 1.0),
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
          const baySave = loadStorySaveCached();
          const fogGateActive =
            this.bayFogGateOverride !== null
              ? this.bayFogGateOverride
              : !Boolean(baySave?.blackoutCompleted);
          const pHorizSpeed = Math.hypot(
            this.playerController.velocity.x,
            this.playerController.velocity.z,
          );
          this.bayLastResult = this.meridianBay.update(
            dt,
            pPos,
            pHorizSpeed,
            this.playerController.isInWater(),
            this.playerController.isSubmerged(),
            fogGateActive,
          );
          if (this.bayLastResult.insideDriftIsland && !baySave?.driftIslandReached) {
            setDriftIslandReachedInSave(true);
            this.interactiveWorld.showBanner('Discovered · DRIFT ISLAND', 3.4);
          }
          if (this.bayFogHintCooldown > 0) this.bayFogHintCooldown -= dt;
          if (this.bayLastResult.fogPushRatio > 0.35 && this.bayFogHintCooldown <= 0) {
            this.bayFogHintCooldown = 6.5;
            this.showTutorialToast('Thick currents in the fog turn you back toward Meridian Bay.', 3.2);
          }
          this.meridianSkyway.update(
            dt,
            pPos,
            phaseWeights.nightGlow,
            this.skywayTrafficCallbacks,
          );
          this.updateSkywayDebug(dt);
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

          const act2Unlocked = Boolean(owSave?.openWorldUnlocked || owSave?.hideoutVisited);
          const vaultUnlocked = (owSave?.vaultFragments?.length ?? 0) >= 4;
          const act2Tick = this.act2Landmarks.update(
            dt,
            pPos,
            elapsedAtmos,
            true,
            act2Unlocked,
            owSave?.act2Completed ?? [],
            vaultUnlocked,
          );
          this.activeAct2MarkerLabel = act2Tick.nearbyLabel;
          this.campusAnnex.setGateUnlocked(this.devSealedDoorsUnlocked || Boolean(owSave?.confessionShown));
          this.campusAnnex.setRoofElevatorUnlocked(this.devSealedDoorsUnlocked || Boolean(owSave?.rooftopElevatorUnlocked));
          this.campusAnnex.setArenaDoorUnlocked(this.devSealedDoorsUnlocked);
          this.campusAnnex.update(dt);
          const annexTrig = this.campusAnnex.getNearestTrigger(pPos);
          this.activeAnnexTriggerPrompt = annexTrig ? annexTrig.prompt : null;

          if (act2Tick.triggeredVault) {
            const vSave = loadStorySave();
            if (vSave?.confessionShown || this.devSealedDoorsUnlocked) {
              this.enterServiceAnnex();
            } else {
              this.showTutorialToast('Visit Dr. Hale at THE NEST after collecting all 4 fragments first.', 4.2);
            }
          } else if (act2Tick.triggeredMission) {
            this.launchAct2Mission(act2Tick.triggeredMission.id);
          }

          this.markSightings.update(
            dt,
            elapsedAtmos,
            Boolean(owSave?.openWorldUnlocked),
            pPos,
          );

          const canonDistrict = getCanonDistrictAtPosition(pPos.x, pPos.z);
          if (canonDistrict) {
            if (this.activeDistrictId !== canonDistrict.id) {
              this.activeDistrictId = canonDistrict.id;
              this.districtBannerState = {
                name: canonDistrict.name,
                heroName: canonDistrict.heroName,
                colorHex: canonDistrict.colorHex,
              };
              this.districtBannerTimer = 4.2;
            }
          } else {
            const worldDistrict = getWorldDistrictAt(pPos.x, pPos.z);
            if (this.activeDistrictId !== worldDistrict.id) {
              this.activeDistrictId = worldDistrict.id;
              this.districtBannerState = {
                name: worldDistrict.name.toUpperCase(),
                heroName:
                  worldDistrict.status === 'reserved'
                    ? 'Future Expansion Zone'
                    : worldDistrict.zone.replace('_', ' ').toUpperCase(),
                colorHex:
                  worldDistrict.bossColorHex ??
                  (worldDistrict.status === 'reserved' ? '#f59e0b' : '#38bdf8'),
              };
              this.districtBannerTimer = 3.4;
            }
          }
          if (this.districtBannerTimer > 0) {
            this.districtBannerTimer = Math.max(0, this.districtBannerTimer - dt);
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
              `Recovered File · ${actInteract.collectedFileTitle} (+40 Kindling)`,
              4.2,
            );
          } else if (actInteract.eventRewardEmbers > 0) {
            this.interactiveWorld.showBanner(
              `Street Event Cleared · +${actInteract.eventRewardEmbers} Kindling`,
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
            worldDt,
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
            worldDt,
            pPos,
            this.playerController.health > 0,
            this.thirdPersonCam.camera,
            this.emergencySystem.getTelemetry().wantedLevel > 0,
          );
          let hasNearbyHostiles = false;
          for (let i = 0; i < enemies.length; i++) {
            if (enemies[i].isAlive() && enemies[i].position.distanceToSquared(pPos) <= 45 * 45) {
              hasNearbyHostiles = true;
              break;
            }
          }
          this.emberRebirth.notifyEncounterCombatState(hasNearbyHostiles, dt);
          if (this.emberRebirth.ashedDrop.active) {
            const ad = this.emberRebirth.ashedDrop;
            const dx = pPos.x - ad.x;
            const dz = pPos.z - ad.z;
            if (dx * dx + dz * dz <= 9.0) {
              const reclaimed = ad.amount;
              addEmbersToSave(reclaimed);
              this.emberRebirth.clearAshedDrop();
              setAshedKindlingDropInSave(null);
              this.showTutorialToast(`RECLAIMED ${reclaimed} Kindling from fall site!`, 3.6);
              this.sound.playUiClick();
            }
          }
          const nowDefeated = this.encounters.getDefeatedCount();
          if (nowDefeated > this.lastDefeatedCount) {
            this.homeSystem.addCredits(
              (nowDefeated - this.lastDefeatedCount) * 2500,
              'Combat Bounty',
            );
            this.lastDefeatedCount = nowDefeated;
          }
          this.combat.update(dt, this.playerController, () => this.handleMissionHealthDepleted());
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
            this.daybreakCamTimer > 0
              ? {
                  enabled: true,
                  position: this.daybreakCamPos,
                  lookAt: this.daybreakCamLook,
                  fov: BALANCE.sungaze.daybreak.cameraFov,
                }
              : undefined,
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
            this.meridianSkyway.submitNightGlowAnchors(this.nightGlowPool);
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
    this.emberRebirth.dispose();
    this.heroPowers.dispose();
    this.combat.dispose();
    this.startingKit.dispose();
    this.sungaze.dispose();
    this.trainingYard.dispose();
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
    this.mission8?.dispose();
    this.mission8 = null;
    this.worldStream.dispose();
    this.cityMissionMarkers.dispose();
    this.cityAdditions.dispose();
    this.halcyonTower.dispose();
    this.stormDrains.dispose();
    this.lowellDistrict.dispose();
    this.meridianSkyway.dispose();
    this.campusAnnex.dispose();
    this.meridianBay.dispose();
    this.disposeServiceAnnex();
    this.disposeArenaTunnel();
    this.collisionDebug.dispose();
    this.worldPlanOverlay.dispose();
    this.worldSilhouettes.dispose();
    this.heroPromoBillboards.dispose();
    this.act2Landmarks.dispose();
    this.markSightings.dispose();
    this.disposeHalesHideout();
    this.disposeTheVault();
    this.disposeRooftopMark();
    for (const d of this.trainingYardDiscards) d.dispose();
    this.trainingYardDiscards.length = 0;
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
