import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LiveBossChoiceOverlay,
  LiveCharacterCustomizeModal,
  LiveDevMenuModal,
  LiveDialogueOverlay,
  LiveGameHud,
  LiveGameOverOverlay,
  LiveHideoutOverlayModal,
  LiveMissionCompleteOverlay,
  LiveMobileTouchControls,
  LiveNewsBroadcastOverlay,
  LivePauseMenuModal,
  LiveShopOverlayModal,
  LiveTitleScreen,
  LiveWorldMapModal,
  MemoVehicleShowroomModal,
} from './components/AppTelemetrySlices';
import { DevJumpTargetId } from './components/DevMenuModal';
import { HideoutModalTab } from './components/HideoutOverlayModal';
import { PhonixEngine } from './game/PhonixEngine';
import { TelemetryStore, useAppShellState } from './game/TelemetryStore';
import { HERO_POWER_DEFS } from './game/abilities/HeroPowerSystem';
import {
  DEFAULT_UPGRADES,
  deleteStorySave,
  loadStorySave,
} from './game/mission/StorySave';
import {
  AudioBusVolumes,
  DEFAULT_AUDIO_VOLUMES,
} from './game/audio/SoundManifest';
import {
  detectTouchDevice,
  isFullscreenActive,
  isFullscreenSupported,
  loadSavedMobileSettings,
  resolveMobileControlsActive,
  toggleFullscreen,
} from './game/input/MobileInputSettings';
import {
  loadSavedAudioVolumes,
  loadSavedCameraComfort,
  loadSavedCharacterQuality,
  loadSavedDestructionLevel,
  loadSavedMouseSensitivity,
  loadSavedPlayerCustomization,
  loadSavedAdaptiveResEnabled,
  loadSavedShadowsOverride,
} from './game/QualitySettings';
import {
  AbilityId,
  Act2MissionId,
  BossOrderEntry,
  CameraComfortSettings,
  CharacterExpression,
  CharacterQualityLevel,
  DestructionLevel,
  DialogueTone,
  EmoteId,
  GraphicsQualityPreference,
  HeroId,
  MobileControlSettings,
  NightModeOverride,
  PlayerCustomization,
  PlayerTelemetry,
  ShadowsOverride,
  ToneCounts,
  VaultFragmentId,
  UpgradeId,
  WeatherOverride,
} from './game/types';
import {
  FLIGHT_CHALLENGE_DEFS,
  KILLA_FILE_DEFS,
} from './game/world/OpenWorldActivities';
import { DISCOVERY_LOCATIONS, SHARD_SPAWNS } from './game/world/WorldRegions';

const initialTouchDetected = detectTouchDevice();
const initialMobileSettings = loadSavedMobileSettings();

const INITIAL_TELEMETRY: PlayerTelemetry = {
  speed: 0,
  horizontalSpeed: 0,
  altitude: 0.2,
  stamina: 100,
  maxStamina: 100,
  energy: 100,
  maxEnergy: 100,
  permanentEnergy: false,
  health: 100,
  maxHealth: 100,
  movementState: 'Idle',
  isGrounded: true,
  isFlying: false,
  position: { x: 0, y: 0.2, z: 14 },
  facingYaw: Math.PI,
  pointerLocked: false,
  cameraDistance: 6.2,
  selectedAbility: 'flight',
  abilities: [
    {
      id: 'flight',
      slot: 1,
      name: 'Flight',
      isSelected: true,
      isActive: false,
      cooldown: 0.4,
      cooldownRemaining: 0,
      energyLabel: '6 Lift',
      statusText: 'Ready (2x Space)',
    },
    {
      id: 'telekinesis',
      slot: 2,
      name: 'Telekinesis',
      isSelected: false,
      isActive: false,
      cooldown: 0.25,
      cooldownRemaining: 0,
      energyLabel: '8–34 Lift',
      statusText: 'Aim + E Lift',
    },
    {
      id: 'lightning',
      slot: 3,
      name: 'Lightning',
      isSelected: false,
      isActive: false,
      cooldown: 0,
      cooldownRemaining: 0,
      energyLabel: '8 Energy',
      statusText: 'Ready · No Cooldown',
    },
    {
      id: 'fire',
      slot: 4,
      name: 'Fire',
      isSelected: false,
      isActive: false,
      cooldown: 0,
      cooldownRemaining: 0,
      energyLabel: '10 Energy',
      statusText: 'LMB Cast · T Nova',
    },
  ],
  telekinesisTarget: null,
  flightFlash: null,
  combat: {
    isTargeted: false,
    attackerCount: 0,
    nearbyHostiles: 0,
    isGuarding: false,
    meleeCooldownRatio: 0,
    lastDamageFlash: 0,
    activeTarget: null,
    defeatedCount: 0,
    soundMuted: false,
    audioVolumes: loadSavedAudioVolumes(DEFAULT_AUDIO_VOLUMES),
    mouseSensitivity: loadSavedMouseSensitivity(),
    invincible: false,
  },
  world: {
    currentRegionId: 'central',
    currentRegionName: 'Downtown Core',
    loadedRegions: ['central'],
    timeOfDayHours: 14.2,
    timeOfDayLabel: 'Day · 14:12',
    nightModeOverride: 'auto',
    isBlackoutNight: false,
    discoveredCount: 1,
    totalLocations: DISCOVERY_LOCATIONS.length,
    shardsCollected: 0,
    totalShards: SHARD_SPAWNS.length,
    nodes: SHARD_SPAWNS.map((s) => ({
      id: s.id,
      name: s.name,
      kind: s.kind,
      regionId: s.regionId,
      x: s.x,
      y: s.y,
      z: s.z,
      collected: false,
      requiresNote: s.requiresNote,
      intelNote: s.intelNote,
    })),
    locations: DISCOVERY_LOCATIONS.map((l) => ({
      id: l.id,
      name: l.name,
      regionId: l.regionId,
      category: l.category,
      x: l.x,
      y: l.y,
      z: l.z,
      discovered: l.id === 'loc-central-plaza',
    })),
    exploredCells: ['0,0'],
    activePrompt: null,
    recentBanner: null,
  },
  transit: {
    activeRide: null,
    boardingPrompt: null,
    drivingPrompt: null,
    stops: [],
    liveVehicles: [],
  },
  homes: {
    credits: 150000,
    ownedCount: 0,
    totalHouses: 6,
    activeHomeId: null,
    insideHouseName: null,
    activePrompt: null,
    houses: [],
  },
  shops: {
    credits: 150000,
    insideShopId: null,
    insideShopName: null,
    activePrompt: null,
    activeShopModalId: null,
    activeShopName: null,
    activeShopSubtitle: null,
    activeShopCategory: null,
    activeShopSupportsUpgrades: false,
    activeShopDiscountPct: 0,
    catalog: [],
    buffs: {
      vitalityRegenSec: 0,
      energySurgeSec: 0,
      kineticBoostSec: 0,
      medkitCharges: 1,
      maxMedkitCharges: 4,
    },
    courier: null,
    holdUp: null,
    shops: [],
  },
  perf: {
    fps: 60,
    frameTimeMs: 16.7,
    drawCalls: 0,
    qualityPreference: 'auto',
    resolvedQuality: 'medium',
    characterQuality: loadSavedCharacterQuality('medium'),
    shadowsEnabled: true,
    shadowsOverride: loadSavedShadowsOverride(),
    renderScale: 1,
    effectivePixelRatio: 1,
    adaptiveResolutionEnabled: loadSavedAdaptiveResEnabled(),
    postProcessingEnabled: false,
  },
  mobile: {
    isTouchDevice: initialTouchDetected,
    isMobileMode: resolveMobileControlsActive(
      initialMobileSettings.modePreference,
      initialTouchDetected,
    ),
    settings: initialMobileSettings,
  },
  destruction: {
    activeFires: 0,
    activeExplosions: 0,
    scorchedCount: 0,
    screenFlash: 0,
    rainIntensity: 0,
    weatherOverride: 'auto',
    activeWeather: 'clear',
    fogIntensity: 0,
    hurricaneIntensity: 0,
    windSpeedMs: 0,
    destructionLevel: loadSavedDestructionLevel(),
  },
  emergency: {
    wantedLevel: 0,
    wantedProgress: 0,
    alertLabel: 'Clear',
    activePolice: 0,
    activeFireTrucks: 0,
    activeAmbulances: 0,
    activeIncidents: 0,
    firesExtinguished: 0,
    civiliansTreated: 0,
  },
  playerCustomization: loadSavedPlayerCustomization(),
  mission: {
    mode: 'title',
    cutsceneActive: false,
    partAComplete: false,
    missionComplete: false,
    hasKeycard: false,
    flightEnabled: true,
    slowMoActive: false,
    timeFrozen: false,
    yellowTintStrength: 0,
    shardDamageFlash: 0,
    rebirthUnlocked: false,
    rebirthUsed: false,
    rebirthNotice: false,
    gameOver: false,
    fadeOutAlpha: 0,
    partLabel: '',
    altitudeMeters: 0,
    flightLockedReason: null,
    objective: null,
    activeDialogue: null,
    interactionPrompt: null,
    holdInteractProgress: null,
    guardsNeutralized: 0,
    totalGuards: 0,
    doorsBreached: 0,
    elapsedSeconds: 0,
    activeCityMarkerLabel: null,
  },
  act2: {
    embers: 0,
    upgrades: { ...DEFAULT_UPGRADES },
    hideoutVisited: false,
    act2Missions: [],
    killaFiles: KILLA_FILE_DEFS.map((d) => ({
      id: d.id,
      code: d.code,
      title: d.title,
      author: d.author,
      category: d.category,
      body: d.body,
      locationHint: d.locationHint,
      regionName: d.regionName,
      x: d.x,
      y: d.y,
      z: d.z,
      collected: false,
    })),
    filesCollectedCount: 0,
    totalKillaFiles: KILLA_FILE_DEFS.length,
    filesRevealedOnMap: false,
    activeStreetEvent: null,
    flightChallenge: {
      activeChallengeId: null,
      activeTitle: null,
      passedRings: 0,
      totalRings: 0,
      elapsedMs: 0,
      goldMs: 0,
      silverMs: 0,
      bronzeMs: 0,
      nextRingPos: null,
      resultBanner: null,
      courses: FLIGHT_CHALLENGE_DEFS.map((c) => ({
        id: c.id,
        title: c.title,
        district: c.district,
        startX: c.rings[0].x,
        startY: c.rings[0].y,
        startZ: c.rings[0].z,
        bestMs: null,
        medal: 'none',
      })),
    },
    hideoutStationPrompt: null,
    nearbyBuildings: [],
    interludeComingSoon: false,
  },
  heroPowers: HERO_POWER_DEFS.slice(0, 4).map((def) => ({
    slot: def.defaultSlot,
    heroId: def.heroId,
    powerId: def.powerId,
    name: def.spareName,
    spareName: def.spareName,
    absorbName: def.absorbName,
    unlocked: false,
    equipped: false,
    variant: 'none',
    cooldown: def.spareCooldown,
    cooldownRemaining: 0,
    callInCooldown: def.callInCooldown,
    callInCooldownRemaining: 0,
    canCallIn: false,
    callInLine: def.callInLine,
    description: def.spareDesc,
  })),
  heroChoices: {},
  sparedAllies: [],
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PhonixEngine | null>(null);

  const telemetryStoreRef = useRef<TelemetryStore | null>(null);
  if (!telemetryStoreRef.current) {
    telemetryStoreRef.current = new TelemetryStore(INITIAL_TELEMETRY);
  }
  const telemetryStore = telemetryStoreRef.current;
  const shell = useAppShellState(telemetryStore);

  const [controlsExpanded, setControlsExpanded] = useState(false);
  const [showPerfCounter, setShowPerfCounter] = useState(false);
  const [hudHidden, setHudHidden] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('phonix_hud_hidden') === '1';
    } catch {
      return false;
    }
  });
  const [mapOpen, setMapOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [devMenuOpen, setDevMenuOpen] = useState(false);
  const [vehicleShowroomOpen, setVehicleShowroomOpen] = useState(false);
  const [hideoutModalTab, setHideoutModalTab] = useState<HideoutModalTab | null>(
    null,
  );
  const [saveRev, setSaveRev] = useState(0);
  const [viewerZoom, setViewerZoom] = useState(3.2);
  const [previewExpression, setPreviewExpression] =
    useState<CharacterExpression | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(() => isFullscreenActive());
  const fullscreenSupported = isFullscreenSupported();

  const pauseOpenRef = useRef(false);
  const devMenuOpenRef = useRef(false);
  const mapOpenRef = useRef(false);
  const customizeOpenRef = useRef(false);
  const controlsExpandedRef = useRef(false);
  const hideoutModalTabRef = useRef<HideoutModalTab | null>(null);

  pauseOpenRef.current = pauseOpen;
  devMenuOpenRef.current = devMenuOpen;
  mapOpenRef.current = mapOpen;
  customizeOpenRef.current = customizeOpen;
  controlsExpandedRef.current = controlsExpanded;
  hideoutModalTabRef.current = hideoutModalTab;

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    let engine: PhonixEngine | null = null;
    try {
      engine = new PhonixEngine(container, {
        onTelemetry: (next) => telemetryStore.publish(next),
        onCustomizeZoomChange: (dist) => setViewerZoom(dist),
        onWebGLContextLost: (lost) => setContextLost(lost),
        onInitError: (msg) => setInitError(msg),
        onHideoutStationOpen: (station) => setHideoutModalTab(station),
      });
      engineRef.current = engine;
    } catch (err) {
      setInitError(
        err instanceof Error
          ? err.message
          : 'Unable to initialize 3D WebGL renderer.',
      );
    }

    const handleHudToggle = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          (target.tagName === 'INPUT' &&
            (target as HTMLInputElement).type !== 'range')) &&
        e.code !== 'Escape' &&
        e.code !== 'Backquote'
      ) {
        return;
      }

      if (e.code === 'Backquote' && !e.repeat) {
        e.preventDefault();
        setDevMenuOpen((prev) => {
          const next = !prev;
          if (next && document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          return next;
        });
        return;
      }

      const mode = engineRef.current?.getGameMode() ?? 'title';
      if (e.code === 'F3' && !e.repeat) {
        e.preventDefault();
        setShowPerfCounter((prev) => !prev);
      } else if (
        e.code === 'KeyU' &&
        !e.repeat &&
        mode !== 'title' &&
        mode !== 'story_transition' &&
        !pauseOpenRef.current &&
        !devMenuOpenRef.current
      ) {
        e.preventDefault();
        setHudHidden((prev) => {
          const next = !prev;
          try {
            window.localStorage.setItem('phonix_hud_hidden', next ? '1' : '0');
          } catch {
            // ignore storage errors
          }
          return next;
        });
      } else if (
        e.code === 'KeyH' &&
        !e.repeat &&
        mode !== 'title' &&
        mode !== 'story_transition' &&
        !pauseOpenRef.current &&
        !devMenuOpenRef.current
      ) {
        engineRef.current?.toggleTouchControlsVisible();
      } else if (
        e.code === 'KeyP' &&
        !e.repeat &&
        mode !== 'title' &&
        mode !== 'story_transition' &&
        !pauseOpenRef.current &&
        !devMenuOpenRef.current
      ) {
        setMapOpen(false);
        setCustomizeOpen(false);
        setControlsExpanded((prev) => {
          const next = !prev;
          if (next && document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          return next;
        });
      } else if (
        e.code === 'KeyE' &&
        !e.repeat &&
        hideoutModalTabRef.current !== null &&
        !pauseOpenRef.current &&
        !devMenuOpenRef.current
      ) {
        e.preventDefault();
        setHideoutModalTab(null);
      } else if (
        e.code === 'KeyM' &&
        !e.repeat &&
        mode === 'open_world' &&
        hideoutModalTabRef.current === null &&
        !pauseOpenRef.current &&
        !devMenuOpenRef.current
      ) {
        setCustomizeOpen(false);
        setControlsExpanded(false);
        setMapOpen((prev) => {
          const next = !prev;
          if (next && document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          return next;
        });
      } else if (
        e.code === 'KeyK' &&
        !e.repeat &&
        (mode === 'open_world' || mode === 'hales_hideout') &&
        hideoutModalTabRef.current === null &&
        !pauseOpenRef.current &&
        !devMenuOpenRef.current
      ) {
        setMapOpen(false);
        setControlsExpanded(false);
        setCustomizeOpen((prev) => {
          const next = !prev;
          if (next && document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          return next;
        });
      } else if (e.code === 'Escape' && !e.repeat) {
        if (devMenuOpenRef.current) {
          setDevMenuOpen(false);
          return;
        }
        if (hideoutModalTabRef.current !== null) {
          setHideoutModalTab(null);
          return;
        }
        const snap = telemetryStore.getSnapshot();
        if (snap.shops.activeShopModalId) {
          engineRef.current?.closeShopModal();
          return;
        }
        if (
          mapOpenRef.current ||
          customizeOpenRef.current ||
          controlsExpandedRef.current
        ) {
          setMapOpen(false);
          setCustomizeOpen(false);
          setControlsExpanded(false);
          return;
        }
        if (
          mode !== 'title' &&
          mode !== 'story_transition' &&
          !snap.mission.missionComplete &&
          !snap.mission.gameOver &&
          !snap.mission.toBeContinued
        ) {
          const nextPaused = !pauseOpenRef.current;
          setPauseOpen(nextPaused);
          engineRef.current?.setPaused(nextPaused);
        }
      }
    };
    window.addEventListener('keydown', handleHudToggle);

    const handleFullscreenChange = () => {
      setIsFullscreen(isFullscreenActive());
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

    return () => {
      window.removeEventListener('keydown', handleHudToggle);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      telemetryStore.dispose();
      engine?.dispose();
      engineRef.current = null;
    };
  }, [telemetryStore]);

  useEffect(() => {
    engineRef.current?.setMapOpen(mapOpen);
  }, [mapOpen]);

  useEffect(() => {
    engineRef.current?.setHideoutOverlayOpen(hideoutModalTab !== null);
  }, [hideoutModalTab]);

  useEffect(() => {
    if (shell.mode !== 'hales_hideout' && hideoutModalTab !== null) {
      setHideoutModalTab(null);
    }
  }, [shell.mode, hideoutModalTab]);

  useEffect(() => {
    engineRef.current?.setCustomizeOpen(customizeOpen);
    if (customizeOpen) {
      setViewerZoom(3.2);
    } else {
      setPreviewExpression(null);
    }
  }, [customizeOpen]);

  const handleToggleControls = useCallback(() => {
    setMapOpen(false);
    setCustomizeOpen(false);
    setControlsExpanded((prev) => {
      const next = !prev;
      if (next && document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      return next;
    });
  }, []);

  const handleResetPlayer = useCallback(() => {
    engineRef.current?.resetPlayer();
  }, []);

  const handleLockMouse = useCallback(() => {
    engineRef.current?.requestPointerLock();
  }, []);

  const handleSelectAbility = useCallback((id: AbilityId) => {
    engineRef.current?.selectAbility(id);
  }, []);

  const handleTogglePermanentEnergy = useCallback(() => {
    engineRef.current?.togglePermanentEnergy();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleSetAudioVolume = useCallback(
    (bus: keyof AudioBusVolumes, value: number) => {
      engineRef.current?.setAudioVolume(bus, value);
    },
    [],
  );

  const handlePlayUiClick = useCallback(() => {
    engineRef.current?.playUiClick();
  }, []);

  const handleOpenMap = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setControlsExpanded(false);
    setCustomizeOpen(false);
    setMapOpen(true);
  }, []);

  const handleCloseMap = useCallback(() => {
    setMapOpen(false);
  }, []);

  const handleOpenCustomize = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setControlsExpanded(false);
    setMapOpen(false);
    setCustomizeOpen((prev) => !prev);
  }, []);

  const handleCloseCustomize = useCallback(() => {
    setCustomizeOpen(false);
  }, []);

  const handleFastTravel = useCallback((locationId: string) => {
    const ok = engineRef.current?.fastTravelToLocation(locationId);
    if (ok) {
      setMapOpen(false);
    }
  }, []);

  const handleFastTravelHouse = useCallback((houseId: string) => {
    const ok = engineRef.current?.fastTravelToHouse(houseId);
    if (ok) {
      setMapOpen(false);
    }
  }, []);

  const handleFastTravelNest = useCallback(() => {
    const ok = engineRef.current?.fastTravelToNest();
    if (ok) {
      setMapOpen(false);
    }
  }, []);

  const handleSetActiveHome = useCallback((houseId: string) => {
    engineRef.current?.setActiveHome(houseId);
  }, []);

  const handleAdvanceTime = useCallback(() => {
    engineRef.current?.advanceTimeOfDay(3);
  }, []);

  const handleSetNightModeOverride = useCallback((mode: NightModeOverride) => {
    engineRef.current?.setNightModeOverride(mode);
  }, []);

  const handleSetWeatherOverride = useCallback((mode: WeatherOverride) => {
    engineRef.current?.setWeatherOverride(mode);
  }, []);

  const handleSetGraphicsQuality = useCallback((pref: GraphicsQualityPreference) => {
    engineRef.current?.setGraphicsQuality(pref);
  }, []);

  const handleSetShadowsOverride = useCallback((mode: ShadowsOverride) => {
    engineRef.current?.setShadowsOverride(mode);
  }, []);

  const handleSetAdaptiveResEnabled = useCallback((enabled: boolean) => {
    engineRef.current?.setAdaptiveResolutionEnabled(enabled);
  }, []);

  const handleSetDestructionLevel = useCallback((level: DestructionLevel) => {
    engineRef.current?.setDestructionLevel(level);
  }, []);

  const handleSetCharacterQuality = useCallback((level: CharacterQualityLevel) => {
    engineRef.current?.setCharacterQuality(level);
  }, []);

  const handleUpdateCustomization = useCallback((config: PlayerCustomization) => {
    engineRef.current?.setPlayerCustomization(config);
  }, []);

  const handleChangePreviewExpression = useCallback(
    (expr: CharacterExpression | null) => {
      setPreviewExpression(expr);
      engineRef.current?.setPreviewExpression(expr);
    },
    [],
  );

  const handleRotatePreviewCharacter = useCallback((deltaRad: number) => {
    engineRef.current?.rotatePreviewCharacter(deltaRad);
  }, []);

  const handleChangeViewerZoom = useCallback((distance: number) => {
    setViewerZoom(distance);
    engineRef.current?.setCustomizeZoom(distance);
  }, []);

  const handlePlayEmote = useCallback((emote: EmoteId) => {
    engineRef.current?.playEmote(emote);
  }, []);

  const handleCycleEmote = useCallback(() => {
    engineRef.current?.cycleEmote();
  }, []);

  const handleUpdateMobileSettings = useCallback(
    (patch: Partial<MobileControlSettings>) => {
      engineRef.current?.updateMobileSettings(patch);
    },
    [],
  );

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreen().then((active) => {
      setIsFullscreen(active);
    });
  }, []);

  const handleToggleTouchControlsVisible = useCallback(() => {
    const cur =
      telemetryStore.getSnapshot().mobile.settings.touchControlsVisible;
    engineRef.current?.updateMobileSettings({ touchControlsVisible: !cur });
  }, [telemetryStore]);

  const handleMoveStick = useCallback(
    (x: number, y: number, edgeSprint: boolean) => {
      engineRef.current?.setTouchMove(x, y, edgeSprint);
    },
    [],
  );

  const handleLookDelta = useCallback((dx: number, dy: number) => {
    engineRef.current?.applyTouchCameraDelta(dx, dy);
  }, []);

  const handleJumpChange = useCallback((pressed: boolean) => {
    engineRef.current?.setTouchJump(pressed);
  }, []);

  const handleDescendChange = useCallback((pressed: boolean) => {
    engineRef.current?.setTouchDescend(pressed);
  }, []);

  const handleSprintToggle = useCallback((pressed: boolean) => {
    engineRef.current?.setTouchSprint(pressed);
  }, []);

  const handleAttackDown = useCallback(() => {
    engineRef.current?.triggerTouchAttackDown();
  }, []);

  const handleAttackUp = useCallback(() => {
    engineRef.current?.triggerTouchAttackUp();
  }, []);

  const handleTouchMelee = useCallback(() => {
    engineRef.current?.triggerTouchMelee();
  }, []);

  const handleTouchGuard = useCallback(() => {
    engineRef.current?.triggerTouchGuard();
  }, []);

  const handleTouchInteract = useCallback(() => {
    engineRef.current?.triggerTouchInteract();
  }, []);

  const handleTouchSpecial = useCallback(() => {
    engineRef.current?.triggerTouchSpecial();
  }, []);

  const handleTouchFlashTravel = useCallback(() => {
    engineRef.current?.triggerTouchFlashTravel();
  }, []);

  const handleToggleFlight = useCallback(() => {
    engineRef.current?.triggerTouchFlightToggle();
  }, []);

  const handleDriveInput = useCallback(
    (patch: {
      throttle?: number;
      steer?: number;
      boost?: boolean;
      handbrake?: boolean;
    }) => {
      engineRef.current?.setTouchDriveInput(patch);
    },
    [],
  );

  const handleHonkHorn = useCallback(() => {
    engineRef.current?.honkVehicleHorn();
  }, []);

  const handleToggleRideCamera = useCallback(() => {
    engineRef.current?.toggleRideCamera();
  }, []);

  const handleNewGame = useCallback(() => {
    setControlsExpanded(false);
    setMapOpen(false);
    setCustomizeOpen(false);
    setPauseOpen(false);
    engineRef.current?.startNewGame();
    setSaveRev((r) => r + 1);
  }, []);

  const handleContinue = useCallback(() => {
    setControlsExpanded(false);
    setMapOpen(false);
    setCustomizeOpen(false);
    setPauseOpen(false);
    engineRef.current?.continueStory();
  }, []);

  const handleDeleteSave = useCallback(() => {
    deleteStorySave();
    setSaveRev((r) => r + 1);
  }, []);

  const handleReturnToTitle = useCallback(() => {
    setControlsExpanded(false);
    setMapOpen(false);
    setCustomizeOpen(false);
    setPauseOpen(false);
    setDevMenuOpen(false);
    setHideoutModalTab(null);
    engineRef.current?.returnToTitle();
    setSaveRev((r) => r + 1);
  }, []);

  const handleResumeFromPause = useCallback(() => {
    setPauseOpen(false);
    engineRef.current?.setPaused(false);
    if (!telemetryStore.getSnapshot().mobile.isMobileMode) {
      engineRef.current?.requestPointerLock();
    }
  }, [telemetryStore]);

  const handleRestartCheckpoint = useCallback(() => {
    setControlsExpanded(false);
    setMapOpen(false);
    setCustomizeOpen(false);
    setPauseOpen(false);
    setDevMenuOpen(false);
    setHideoutModalTab(null);
    engineRef.current?.restartFromLastCheckpoint();
  }, []);

  const handleSetMouseSensitivity = useCallback((value: number) => {
    engineRef.current?.setMouseSensitivity(value);
  }, []);

  const handleUpdateCameraComfort = useCallback(
    (patch: Partial<CameraComfortSettings>) => {
      engineRef.current?.updateCameraComfort(patch);
    },
    [],
  );

  const handleToggleReducedMotion = useCallback((enabled: boolean) => {
    engineRef.current?.applyReducedMotionCameraPreset(enabled);
  }, []);

  const handleUpdateCameraDebug = useCallback(
    (patch: {
      showVectors?: boolean;
      showCollisionRays?: boolean;
      autoFollowEnabled?: boolean;
      forceMode?: 'auto' | 'foot' | 'flight' | 'ground_vehicle' | 'transit';
      stiffnessOverride?: number | null;
    }) => {
      engineRef.current?.setCameraDebugOptions(patch);
    },
    [],
  );

  const handleSetMasterVolume = useCallback((value: number) => {
    engineRef.current?.setAudioVolume('master', value);
  }, []);

  const handleAdvanceToNextChapter = useCallback(() => {
    engineRef.current?.enterStoryTransition();
    setSaveRev((r) => r + 1);
  }, []);

  const handleStartMission2PartA = useCallback(() => {
    setControlsExpanded(false);
    setMapOpen(false);
    setCustomizeOpen(false);
    setPauseOpen(false);
    engineRef.current?.startMission2PartA('mission2_part_a_entry');
    setSaveRev((r) => r + 1);
  }, []);

  const handleContinueToOpenWorld = useCallback(() => {
    setControlsExpanded(false);
    setMapOpen(false);
    setCustomizeOpen(false);
    setPauseOpen(false);
    engineRef.current?.completeMission2IntoOpenWorld();
    setSaveRev((r) => r + 1);
  }, []);

  const handleCompleteMission3ToCity = useCallback(() => {
    setControlsExpanded(false);
    setMapOpen(false);
    setCustomizeOpen(false);
    setPauseOpen(false);
    engineRef.current?.completeMission3ToCity();
    setSaveRev((r) => r + 1);
  }, []);

  const handleCompleteMission4ToCity = useCallback(() => {
    setControlsExpanded(false);
    setMapOpen(false);
    setCustomizeOpen(false);
    setPauseOpen(false);
    engineRef.current?.completeMission4ToCity();
    setSaveRev((r) => r + 1);
  }, []);

  const handleCompleteMission5ToCity = useCallback(() => {
    setControlsExpanded(false);
    setMapOpen(false);
    setCustomizeOpen(false);
    setPauseOpen(false);
    engineRef.current?.completeMission5ToCity();
    setSaveRev((r) => r + 1);
  }, []);

  const handleCompleteMission6ToCity = useCallback(() => {
    setControlsExpanded(false);
    setMapOpen(false);
    setCustomizeOpen(false);
    setPauseOpen(false);
    engineRef.current?.completeMission6ToCity();
    setSaveRev((r) => r + 1);
  }, []);

  const handleTriggerHeroPower = useCallback((slot: number) => {
    engineRef.current?.triggerHeroPowerSlot(slot);
  }, []);

  const handleTriggerHeroCallIn = useCallback((slot: number) => {
    engineRef.current?.triggerHeroCallIn(slot);
  }, []);

  const handleAssignLoadoutSlot = useCallback(
    (slotIndex: number, powerId: import('./game/types').HeroPowerId | null) => {
      engineRef.current?.equipLoadoutSlot(slotIndex, powerId);
      setSaveRev((r) => r + 1);
    },
    [],
  );

  const handleDevFillEmberGauge = useCallback(() => {
    engineRef.current?.devFillEmberGauge();
  }, []);
  const handleDevEmptyEmberGauge = useCallback(() => {
    engineRef.current?.devEmptyEmberGauge();
  }, []);
  const handleDevAdjustEmberSegments = useCallback((delta: number) => {
    engineRef.current?.devAdjustEmberSegments(delta);
  }, []);
  const handleDevSetBurnout = useCallback((active: boolean) => {
    engineRef.current?.devSetBurnout(active);
  }, []);
  const handleDevTriggerAshed = useCallback(() => {
    setDevMenuOpen(false);
    engineRef.current?.triggerAshed();
  }, []);
  const handleDevToggleRebirthUnbound = useCallback(() => {
    engineRef.current?.devToggleRebirthUnbound();
  }, []);
  const handleDevTriggerIgniteInstant = useCallback(() => {
    setDevMenuOpen(false);
    engineRef.current?.devTriggerIgniteInstant();
  }, []);
  const handleDevToggleDevFusions = useCallback(() => {
    engineRef.current?.devToggleDevFusions();
  }, []);

  const handleDevSetHeroChoice = useCallback(
    (heroId: HeroId, outcome: 'spared' | 'absorbed' | null) => {
      engineRef.current?.devSetHeroChoice(heroId, outcome);
      setSaveRev((r) => r + 1);
    },
    [],
  );

  const handleSelectDialogueTone = useCallback((tone: DialogueTone) => {
    engineRef.current?.selectDialogueTone(tone);
  }, []);

  const handleSelectConfessionChoice = useCallback(
    (choice: import('./game/types').HaleConfessionChoice) => {
      engineRef.current?.selectConfessionChoice(choice);
    },
    [],
  );

  const handleWatchBroadcast = useCallback((broadcastId: string) => {
    engineRef.current?.watchNestBroadcast(broadcastId);
  }, []);

  const handleDevTriggerConfessionNow = useCallback(() => {
    engineRef.current?.devTriggerConfessionNow();
  }, []);

  const handleDevTriggerConfessionChoice = useCallback(
    (choice: import('./game/types').HaleConfessionChoice) => {
      engineRef.current?.devTriggerConfessionChoice(choice);
    },
    [],
  );

  const handleDevSetNestTimeOfDay = useCallback((t: number) => {
    engineRef.current?.devSetNestTimeOfDay(t);
  }, []);

  const handleDevToggleNestDayCycle = useCallback(() => {
    engineRef.current?.devToggleNestDayCycle();
  }, []);

  const handleDevUnlockAllNestSpaces = useCallback(() => {
    engineRef.current?.devUnlockAllNestSpaces();
  }, []);

  const handleDevReplayBroadcast = useCallback((broadcastId: string) => {
    engineRef.current?.devReplayNestBroadcast(broadcastId);
  }, []);

  const handleToggleTutorialPrompts = useCallback((show: boolean) => {
    engineRef.current?.setShowTutorialPrompts(show);
  }, []);

  const handleDismissConfessionComingSoon = useCallback(() => {
    engineRef.current?.dismissConfessionComingSoon();
  }, []);

  const handleDismissVaultComingSoon = useCallback(() => {
    engineRef.current?.dismissVaultComingSoon();
  }, []);

  const handleExitVault = useCallback(() => {
    engineRef.current?.exitTheVault();
  }, []);

  const handleDevJumpToVaultSublevel = useCallback(
    (sub: -10 | -12 | -14 | -15 | -16 | -17 | -18 | -19 | -20) => {
      engineRef.current?.devJumpToVaultSublevel(sub);
    },
    [],
  );

  const handleDevSpawnTrainingYardDiscard = useCallback(
    (kind: import('./game/types').VaultDiscardKind) => {
      engineRef.current?.devSpawnTrainingYardDiscard(kind);
    },
    [],
  );

  const handleDevToggleVaultDiscardAi = useCallback(() => {
    engineRef.current?.devToggleVaultDiscardAi();
  }, []);

  const handleDevToggleVaultDiscardDebug = useCallback(() => {
    engineRef.current?.devToggleVaultDiscardDebug();
  }, []);

  const handleDevToggleVaultNoiseMeter = useCallback(() => {
    engineRef.current?.devToggleVaultNoiseMeter();
  }, []);

  const handleDevGiveOrRemoveVaultLogs = useCallback((giveAll: boolean) => {
    engineRef.current?.devGiveOrRemoveVaultLogs(giveAll);
  }, []);

  const handleDevCalmAllVaultDiscards = useCallback(() => {
    engineRef.current?.devCalmAllVaultDiscards();
  }, []);

  const handleDevKnockOutAllVaultDiscards = useCallback(() => {
    engineRef.current?.devKnockOutAllVaultDiscards();
  }, []);

  const handleDevPlayVaultFinalLog = useCallback(() => {
    engineRef.current?.devPlayVaultFinalLog();
  }, []);

  const handleDevToggleVaultRosaState = useCallback(() => {
    engineRef.current?.devToggleVaultRosaState();
  }, []);

  const handleDevToggleVaultShowAllPodNotes = useCallback(() => {
    engineRef.current?.devToggleVaultShowAllPodNotes();
  }, []);

  const handleDevSetKaiChoice = useCallback((outcome: 'spared' | 'absorbed') => {
    engineRef.current?.devSetKaiChoice(outcome);
    setSaveRev((r) => r + 1);
  }, []);

  const handleDevSetToneCounts = useCallback((counts: ToneCounts) => {
    engineRef.current?.devSetToneCounts(counts);
  }, []);

  const handleDevResetTutorialPrompts = useCallback(() => {
    engineRef.current?.devResetTutorialPrompts();
  }, []);

  const handleDevSetBossOrder = useCallback((order: BossOrderEntry[]) => {
    engineRef.current?.devSetBossOrder(order);
    setSaveRev((r) => r + 1);
  }, []);

  const handleDevToggleVaultFragment = useCallback((fragmentId: VaultFragmentId) => {
    engineRef.current?.devToggleVaultFragment(fragmentId);
    setSaveRev((r) => r + 1);
  }, []);

  const handleDevTriggerMarkSightingNow = useCallback(() => {
    engineRef.current?.devTriggerMarkSightingNow();
  }, []);

  const handleCutKaiChoiceString = useCallback((index: number) => {
    engineRef.current?.cutKaiChoiceString(index);
  }, []);

  const handleDevTriggerChoiceMoment = useCallback((hero: 'drake' | 'emily' | 'kai' | 'brian') => {
    engineRef.current?.devTriggerChoiceMoment(hero);
    setSaveRev((r) => r + 1);
  }, []);

  const handleDevTriggerForeshadow = useCallback(
    (mission: 'm3' | 'm4' | 'm5' | 'm6', level: 1 | 2 | 3 | 4) => {
      engineRef.current?.devTriggerForeshadow(mission, level);
    },
    [],
  );

  const handleDevJumpToFakeHale = useCallback(() => {
    engineRef.current?.devJumpToFakeHale();
  }, []);

  const handleDevFightBossWithPrevious = useCallback(
    (boss: 'drake' | 'emily' | 'kai' | 'brian', prevHero: HeroId | null, prevOutcome: 'spared' | 'absorbed') => {
      engineRef.current?.devFightBossWithPrevious(boss, prevHero, prevOutcome);
    },
    [],
  );

  const handleDevUnlockBrianPower = useCallback((outcome: 'spared' | 'absorbed') => {
    engineRef.current?.devUnlockBrianPower(outcome);
    setSaveRev((r) => r + 1);
  }, []);

  const handleDevTriggerSonicBoom = useCallback(() => {
    engineRef.current?.devTriggerSonicBoom();
  }, []);

  const handleDevJump = useCallback((target: DevJumpTargetId) => {
    setControlsExpanded(false);
    setMapOpen(false);
    setCustomizeOpen(false);
    setPauseOpen(false);
    engineRef.current?.devJumpTo(target);
  }, []);

  const handleDevToggleInvincible = useCallback(() => {
    engineRef.current?.devToggleInvincibility();
  }, []);

  const handleDevUnlockAllPowers = useCallback(() => {
    engineRef.current?.devUnlockAllPowers();
    setSaveRev((r) => r + 1);
  }, []);

  const handleDevToggleShowHitboxes = useCallback(() => {
    engineRef.current?.devToggleShowHitboxes();
  }, []);

  const handleDevUnlockAllMoves = useCallback(() => {
    engineRef.current?.devUnlockAllMoves();
  }, []);

  const handleDevToggleInfiniteHeat = useCallback(() => {
    engineRef.current?.devToggleInfiniteHeat();
  }, []);

  const handleDevInstantOverheat = useCallback(() => {
    engineRef.current?.devInstantOverheat();
  }, []);

  const handleDevTriggerDaybreak = useCallback(() => {
    engineRef.current?.devTriggerDaybreak();
  }, []);

  const handleDevToggleSungazeForm = useCallback(
    (form: 'sungaze_pinpoint' | 'sungaze_sunbeam' | 'sungaze_daybreak') => {
      engineRef.current?.devToggleSungazeForm(form);
    },
    [],
  );

  const handleDevToggleShowHeatValues = useCallback(() => {
    engineRef.current?.devToggleShowHeatValues();
  }, []);

  const handleDevToggleShowCollision = useCallback(() => {
    engineRef.current?.devToggleShowCollision();
  }, []);

  const handleDevRunSkywayValidator = useCallback(() => {
    engineRef.current?.devRunSkywayValidator();
  }, []);

  const handleDevTeleportSkywaySegment = useCallback((index: number) => {
    engineRef.current?.devTeleportSkywaySegment(index);
  }, []);

  const handleDevTeleportSkywayBridgeMiddle = useCallback(() => {
    engineRef.current?.devTeleportSkywayBridgeMiddle();
  }, []);

  const handleDevRunSkywayFallTest = useCallback(() => {
    engineRef.current?.devRunSkywayFallTest();
  }, []);

  const handleDevSetTrafficDensity = useCallback((density: number) => {
    engineRef.current?.devSetTrafficDensity(density);
  }, []);

  const handleDevToggleWorldPlanOverlay = useCallback(() => {
    engineRef.current?.devToggleWorldPlanOverlay();
  }, []);

  const handleDevRunWorldValidator = useCallback(() => {
    engineRef.current?.devRunWorldValidator();
  }, []);

  const handleDevJumpToVaultRoom = useCallback((roomId: import('./game/world/TheVaultBuilder').VaultSkeletonRoomId) => {
    engineRef.current?.devJumpToVaultRoom(roomId);
  }, []);

  const handleDismissMission7RooftopEnding = useCallback(() => {
    engineRef.current?.dismissMission7RooftopEnding();
  }, []);

  const handleDevStartMission7PartC = useCallback((phase?: 'chamber' | 'phase1' | 'phase2' | 'phase3' | 'touch' | 'ascent') => {
    engineRef.current?.devStartMission7PartC(phase ?? 'chamber');
  }, []);

  const handleDevStartMission7RooftopEnding = useCallback(() => {
    engineRef.current?.startMission7RooftopEnding();
  }, []);

  const handleDevSetHollowAgitation = useCallback((value: number) => {
    engineRef.current?.devSetHollowAgitation(value);
  }, []);

  const handleDevToggleRosaCalmed = useCallback(() => {
    engineRef.current?.devToggleRosaCalmed();
  }, []);

  const handleDevSetHaleConfession = useCallback((choice: import('./game/types').HaleConfessionChoice | null) => {
    engineRef.current?.devSetHaleConfession(choice);
  }, []);

  const handleDevSetHeroChoiceForTest = useCallback(
    (heroId: 'drake' | 'emily' | 'kai' | 'brian', outcome: 'spared' | 'absorbed') => {
      engineRef.current?.devSetHeroChoiceForTest(heroId, outcome);
    },
    [],
  );

  const handleDevToggleUndergroundOverlay = useCallback(() => {
    engineRef.current?.devToggleUndergroundOverlay();
  }, []);

  const handleDevToggleUnlockSealedDoors = useCallback(() => {
    engineRef.current?.devToggleUnlockSealedDoors();
  }, []);

  const handleDevToggleRooftopRain = useCallback(() => {
    engineRef.current?.devToggleRooftopRain();
  }, []);

  const handleDevToggleMission8Storm = useCallback(() => {
    engineRef.current?.devToggleMission8Storm();
  }, []);

  const handleDismissMission8Ending = useCallback(() => {
    engineRef.current?.dismissMission8Ending();
  }, []);

  const handleCloseLoadoutOverflow = useCallback(() => {
    engineRef.current?.closeLoadoutOverflow();
  }, []);

  const handleDevStartMission8 = useCallback(
    (phase?: 'opening' | 'phase1' | 'phase2' | 'phase3' | 'choice' | 'dive' | 'complete') => {
      engineRef.current?.startMission8(phase ?? 'opening');
    },
    [],
  );

  const handleDevJumpMission8Phase = useCallback(
    (phase: 'opening' | 'phase1' | 'phase2' | 'phase3' | 'choice' | 'dive' | 'complete') => {
      engineRef.current?.devJumpMission8Phase(phase);
    },
    [],
  );

  const handleDevTriggerMission8Counter = useCallback(
    (prevHeroId: 'drake' | 'emily' | 'kai' | 'brian', outcome: 'spared' | 'absorbed') => {
      engineRef.current?.devTriggerMission8Counter(prevHeroId, outcome);
    },
    [],
  );

  const handleDevTeleportStratosphere = useCallback(() => {
    engineRef.current?.devTeleportStratosphere();
  }, []);

  const handleDevToggleThinAir = useCallback(() => {
    engineRef.current?.devToggleThinAir();
  }, []);

  const handleDevToggleAirDebug = useCallback(() => {
    engineRef.current?.devToggleAirDebug();
  }, []);

  const handleDevToggleLearningDebug = useCallback(() => {
    engineRef.current?.devToggleLearningDebug();
  }, []);

  const handleDevSetMarkOutcome = useCallback((outcome: 'spared' | 'absorbed') => {
    engineRef.current?.devSetMarkOutcome(outcome);
  }, []);

  const handleDevOpenLoadoutOverflow = useCallback(() => {
    engineRef.current?.devOpenLoadoutOverflow();
  }, []);

  const handleDevTeleportServiceAnnex = useCallback(() => {
    engineRef.current?.devTeleportServiceAnnex();
  }, []);

  const handleDevTeleportBayTarget = useCallback((targetId: string) => {
    engineRef.current?.devTeleportToBayTarget(targetId);
  }, []);

  const handleDevToggleIslandFogGate = useCallback(() => {
    engineRef.current?.devToggleIslandFogGate();
  }, []);

  const handleDevToggleWaterRoutesOverlay = useCallback(() => {
    engineRef.current?.devToggleWaterRoutesOverlay();
  }, []);

  const handleDevSpawnPatrolBoat = useCallback(() => {
    engineRef.current?.devSpawnPatrolBoat();
  }, []);

  const handleDevToggleBoatRadii = useCallback(() => {
    engineRef.current?.devToggleBoatRadii();
  }, []);

  const handleDevToggleInfiniteBreath = useCallback(() => {
    engineRef.current?.devToggleInfiniteBreath();
  }, []);

  const handleDevTeleportCampusAnnexRoof = useCallback(() => {
    engineRef.current?.devTeleportCampusAnnexRoof();
  }, []);

  const handleDevTeleportFoundersLanding = useCallback(() => {
    engineRef.current?.devTeleportFoundersLanding();
  }, []);

  const handleDevTeleportArenaTunnel = useCallback(() => {
    engineRef.current?.devTeleportArenaTunnel();
  }, []);

  const handleDevTeleportAscentShaft = useCallback(() => {
    engineRef.current?.devTeleportAscentShaft();
  }, []);

  const handleAdvanceDialogue = useCallback(() => {
    engineRef.current?.advanceMissionDialogue();
  }, []);

  const handleTouchInteractHold = useCallback((pressed: boolean) => {
    engineRef.current?.setTouchInteractHeld(pressed);
  }, []);

  const handleCloseHideoutModal = useCallback(() => {
    setHideoutModalTab(null);
  }, []);

  const handleLaunchAct2Mission = useCallback((id: Act2MissionId) => {
    setHideoutModalTab(null);
    engineRef.current?.launchAct2Mission(id);
  }, []);

  const handlePurchaseUpgrade = useCallback((id: UpgradeId) => {
    engineRef.current?.purchaseUpgrade(id);
    setSaveRev((r) => r + 1);
  }, []);

  const handleToggleRevealFiles = useCallback((revealed: boolean) => {
    engineRef.current?.setFilesRevealedOnMap(revealed);
  }, []);

  const handleStartFlightChallenge = useCallback((courseId: string) => {
    engineRef.current?.startFlightChallenge(courseId, true);
  }, []);

  const handleCancelFlightChallenge = useCallback(() => {
    engineRef.current?.cancelFlightChallenge();
  }, []);

  const handleCloseShopModal = useCallback(() => {
    engineRef.current?.closeShopModal();
  }, []);

  const handleBuyShopItem = useCallback((shopId: string, itemId: string) => {
    engineRef.current?.buyShopItem(shopId, itemId);
  }, []);

  const handleStartShopCourier = useCallback((shopId: string) => {
    engineRef.current?.startShopCourier(shopId);
  }, []);

  const handleUseMedkit = useCallback(() => {
    engineRef.current?.useMedkit();
  }, []);

  const handleDevAddEmbers = useCallback(() => {
    engineRef.current?.devAddEmbers(500);
    setSaveRev((r) => r + 1);
  }, []);

  const handleDevCollectAllFiles = useCallback(() => {
    engineRef.current?.devCollectAllKillaFiles();
    setSaveRev((r) => r + 1);
  }, []);

  const handleDevToggleAct2Complete = useCallback((id: Act2MissionId) => {
    engineRef.current?.devToggleAct2MissionComplete(id);
    setSaveRev((r) => r + 1);
  }, []);

  const handleOpenShowroom = useCallback(() => {
    setVehicleShowroomOpen(true);
  }, []);

  const handleCloseShowroom = useCallback(() => {
    setVehicleShowroomOpen(false);
  }, []);

  const handleCloseDevMenu = useCallback(() => {
    setDevMenuOpen(false);
  }, []);

  const getSavedStatsSummary = useCallback(
    () => engineRef.current?.getSavedStatsSummary() ?? null,
    [],
  );

  const isTitleScreen = shell.isTitleScreen;
  const isStoryTransition = shell.isStoryTransition;
  const modalOpen =
    controlsExpanded ||
    mapOpen ||
    customizeOpen ||
    pauseOpen ||
    devMenuOpen ||
    vehicleShowroomOpen ||
    hideoutModalTab !== null ||
    shell.hasActiveShopModal ||
    shell.gameOver ||
    shell.hasBossChoice ||
    shell.toBeContinued;

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-slate-950 select-none">
      {/* Dedicated isolated WebGL mount container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Title Screen Overlay */}
      {!initError && isTitleScreen && (
        <LiveTitleScreen
          store={telemetryStore}
          saveRev={saveRev}
          onNewGame={handleNewGame}
          onContinue={handleContinue}
          onDeleteSave={handleDeleteSave}
          onChangeMouseSensitivity={handleSetMouseSensitivity}
          onChangeMasterVolume={handleSetMasterVolume}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Semantic DOM HUD Overlay (subscribes directly to TelemetryStore — isolated from App shell) */}
      {!initError && !isTitleScreen && !isStoryTransition && (
        <LiveGameHud
          store={telemetryStore}
          controlsExpanded={controlsExpanded}
          showPerfCounter={showPerfCounter}
          hudHidden={hudHidden}
          onToggleHudHidden={() => {
            setHudHidden((prev) => {
              const next = !prev;
              try {
                window.localStorage.setItem('phonix_hud_hidden', next ? '1' : '0');
              } catch {
                // ignore storage errors
              }
              return next;
            });
          }}
          isFullscreen={isFullscreen}
          fullscreenSupported={fullscreenSupported}
          onToggleControls={handleToggleControls}
          onResetPlayer={handleResetPlayer}
          onLockMouse={handleLockMouse}
          onSelectAbility={handleSelectAbility}
          onTogglePermanentEnergy={handleTogglePermanentEnergy}
          onToggleMute={handleToggleMute}
          onSetAudioVolume={handleSetAudioVolume}
          onPlayUiClick={handlePlayUiClick}
          onOpenMap={handleOpenMap}
          onOpenCustomize={handleOpenCustomize}
          onCycleEmote={handleCycleEmote}
          onSetGraphicsQuality={handleSetGraphicsQuality}
          onSetShadowsOverride={handleSetShadowsOverride}
          onSetAdaptiveResEnabled={handleSetAdaptiveResEnabled}
          onSetDestructionLevel={handleSetDestructionLevel}
          onSetCharacterQuality={handleSetCharacterQuality}
          onUpdateMobileSettings={handleUpdateMobileSettings}
          onUpdateCameraComfort={handleUpdateCameraComfort}
          onToggleReducedMotion={handleToggleReducedMotion}
          onToggleFullscreen={handleToggleFullscreen}
          onReturnToTitle={handleReturnToTitle}
          onCancelFlightChallenge={handleCancelFlightChallenge}
          onSetNightModeOverride={handleSetNightModeOverride}
          onSetWeatherOverride={handleSetWeatherOverride}
          onUseMedkit={handleUseMedkit}
          onTriggerHeroPower={handleTriggerHeroPower}
          onTriggerHeroCallIn={handleTriggerHeroCallIn}
          onAssignLoadoutSlot={handleAssignLoadoutSlot}
          onSelectDialogueTone={handleSelectDialogueTone}
          onSelectConfessionChoice={handleSelectConfessionChoice}
          onDismissConfessionComingSoon={handleDismissConfessionComingSoon}
          onDismissVaultComingSoon={handleDismissVaultComingSoon}
          onExitVault={handleExitVault}
          onDismissMission7RooftopEnding={handleDismissMission7RooftopEnding}
          onDismissMission8Ending={handleDismissMission8Ending}
          onCloseLoadoutOverflow={handleCloseLoadoutOverflow}
        />
      )}

      {/* Stylised Breaking News Broadcast Overlay */}
      {!initError &&
        !isTitleScreen &&
        !isStoryTransition &&
        !pauseOpen &&
        shell.hasNewsBroadcast && (
          <LiveNewsBroadcastOverlay store={telemetryStore} />
        )}

      {/* Expandable Cutscene & Comms Dialogue Overlay */}
      {!initError &&
        !isTitleScreen &&
        !isStoryTransition &&
        !pauseOpen &&
        !shell.gameOver &&
        shell.hasDialogue && (
          <LiveDialogueOverlay
            store={telemetryStore}
            onAdvance={handleAdvanceDialogue}
          />
        )}

      {/* Reusable Boss Choice Screen (Hold E Spare / Hold Q Absorb) */}
      {!initError &&
        !isTitleScreen &&
        !isStoryTransition &&
        !pauseOpen &&
        shell.hasBossChoice && (
          <LiveBossChoiceOverlay
            store={telemetryStore}
            onCutString={handleCutKaiChoiceString}
          />
        )}

      {/* Mission Complete -> Story Transition / Open World */}
      {!initError &&
        (shell.missionComplete || isStoryTransition || shell.toBeContinued) && (
          <LiveMissionCompleteOverlay
            store={telemetryStore}
            getSavedStatsSummary={getSavedStatsSummary}
            isStoryTransitionMode={isStoryTransition}
            onAdvanceToNextChapter={handleAdvanceToNextChapter}
            onStartMission2PartA={handleStartMission2PartA}
            onContinueToOpenWorld={handleContinueToOpenWorld}
            onCompleteMission3ToCity={handleCompleteMission3ToCity}
            onCompleteMission4ToCity={handleCompleteMission4ToCity}
            onCompleteMission5ToCity={handleCompleteMission5ToCity}
            onCompleteMission6ToCity={handleCompleteMission6ToCity}
            onReturnToTitle={handleReturnToTitle}
          />
        )}

      {/* Game Over Overlay (Active when Rebirth is locked) */}
      {!initError && !isTitleScreen && shell.gameOver && (
        <LiveGameOverOverlay
          store={telemetryStore}
          onRestartCheckpoint={handleRestartCheckpoint}
          onQuitToTitle={handleReturnToTitle}
        />
      )}

      {/* Mobile Multi-Touch Controls Overlay */}
      {!initError &&
        !contextLost &&
        !isTitleScreen &&
        !isStoryTransition &&
        !shell.gameOver &&
        shell.isMobileMode && (
          <LiveMobileTouchControls
            store={telemetryStore}
            isFullscreen={isFullscreen}
            fullscreenSupported={fullscreenSupported}
            modalOpen={modalOpen}
            onToggleFullscreen={handleToggleFullscreen}
            onToggleTouchControlsVisible={handleToggleTouchControlsVisible}
            onOpenSettings={handleToggleControls}
            onResetPlayer={handleResetPlayer}
            onSelectAbility={handleSelectAbility}
            onToggleFlight={handleToggleFlight}
            onMoveStick={handleMoveStick}
            onLookDelta={handleLookDelta}
            onJumpChange={handleJumpChange}
            onDescendChange={handleDescendChange}
            onSprintToggle={handleSprintToggle}
            onAttackDown={handleAttackDown}
            onAttackUp={handleAttackUp}
            onMelee={handleTouchMelee}
            onGuard={handleTouchGuard}
            onInteract={handleTouchInteract}
            onInteractHoldChange={handleTouchInteractHold}
            onSpecial={handleTouchSpecial}
            onFlashTravel={handleTouchFlashTravel}
            onDriveInput={handleDriveInput}
            onHonkHorn={handleHonkHorn}
            onToggleRideCamera={handleToggleRideCamera}
          />
        )}

      {/* Pause Menu (Escape) — unmounted & unsubscribed when closed */}
      {!initError && !isTitleScreen && !isStoryTransition && pauseOpen && (
        <LivePauseMenuModal
          store={telemetryStore}
          open={pauseOpen}
          onResume={handleResumeFromPause}
          onRestartCheckpoint={handleRestartCheckpoint}
          onChangeMouseSensitivity={handleSetMouseSensitivity}
          onChangeAudioVolume={handleSetAudioVolume}
          onUpdateCameraComfort={handleUpdateCameraComfort}
          onToggleReducedMotion={handleToggleReducedMotion}
          onToggleMute={handleToggleMute}
          onToggleTutorialPrompts={handleToggleTutorialPrompts}
          onQuitToTitle={handleReturnToTitle}
        />
      )}

      {/* Hidden Developer Testing Menu (Backtick `) — unmounted & unsubscribed when closed */}
      {!initError && devMenuOpen && (
        <LiveDevMenuModal
          store={telemetryStore}
          open={devMenuOpen}
          onJumpTo={handleDevJump}
          onToggleInvincibility={handleDevToggleInvincible}
          onUnlockAllPowers={handleDevUnlockAllPowers}
          onToggleShowHitboxes={handleDevToggleShowHitboxes}
          onUnlockAllMoves={handleDevUnlockAllMoves}
          onAddEmbers={handleDevAddEmbers}
          onCollectAllFiles={handleDevCollectAllFiles}
          onToggleAct2Complete={handleDevToggleAct2Complete}
          onSetHeroChoice={handleDevSetHeroChoice}
          onOpenShowroom={handleOpenShowroom}
          onUpdateCameraDebug={handleUpdateCameraDebug}
          onFillEmberGauge={handleDevFillEmberGauge}
          onEmptyEmberGauge={handleDevEmptyEmberGauge}
          onAdjustEmberSegments={handleDevAdjustEmberSegments}
          onSetBurnout={handleDevSetBurnout}
          onTriggerAshed={handleDevTriggerAshed}
          onToggleRebirthUnbound={handleDevToggleRebirthUnbound}
          onTriggerIgniteInstant={handleDevTriggerIgniteInstant}
          onToggleDevFusions={handleDevToggleDevFusions}
          onSetToneCounts={handleDevSetToneCounts}
          onResetTutorialPrompts={handleDevResetTutorialPrompts}
          onSetBossOrder={handleDevSetBossOrder}
          onToggleVaultFragment={handleDevToggleVaultFragment}
          onTriggerMarkSightingNow={handleDevTriggerMarkSightingNow}
          onTriggerChoiceMoment={handleDevTriggerChoiceMoment}
          onTriggerForeshadow={handleDevTriggerForeshadow}
          onJumpToFakeHale={handleDevJumpToFakeHale}
          onFightBossWithPrevious={handleDevFightBossWithPrevious}
          onUnlockBrianPower={handleDevUnlockBrianPower}
          onTriggerSonicBoom={handleDevTriggerSonicBoom}
          onToggleInfiniteHeat={handleDevToggleInfiniteHeat}
          onInstantOverheat={handleDevInstantOverheat}
          onTriggerDaybreak={handleDevTriggerDaybreak}
          onToggleSungazeForm={handleDevToggleSungazeForm}
          onToggleShowHeatValues={handleDevToggleShowHeatValues}
          onToggleShowCollision={handleDevToggleShowCollision}
          onRunSkywayValidator={handleDevRunSkywayValidator}
          onTeleportSkywaySegment={handleDevTeleportSkywaySegment}
          onTeleportSkywayBridgeMiddle={handleDevTeleportSkywayBridgeMiddle}
          onRunSkywayFallTest={handleDevRunSkywayFallTest}
          onSetTrafficDensity={handleDevSetTrafficDensity}
          onToggleWorldPlanOverlay={handleDevToggleWorldPlanOverlay}
          onRunWorldValidator={handleDevRunWorldValidator}
          onJumpToVaultRoom={handleDevJumpToVaultRoom}
          onToggleUndergroundOverlay={handleDevToggleUndergroundOverlay}
          onToggleUnlockSealedDoors={handleDevToggleUnlockSealedDoors}
          onToggleRooftopRain={handleDevToggleRooftopRain}
          onToggleMission8Storm={handleDevToggleMission8Storm}
          onTeleportServiceAnnex={handleDevTeleportServiceAnnex}
          onTeleportCampusAnnexRoof={handleDevTeleportCampusAnnexRoof}
          onTeleportFoundersLanding={handleDevTeleportFoundersLanding}
          onTeleportArenaTunnel={handleDevTeleportArenaTunnel}
          onTeleportAscentShaft={handleDevTeleportAscentShaft}
          onTriggerConfessionNow={handleDevTriggerConfessionNow}
          onTriggerConfessionChoice={handleDevTriggerConfessionChoice}
          onSetNestTimeOfDay={handleDevSetNestTimeOfDay}
          onToggleNestDayCycle={handleDevToggleNestDayCycle}
          onUnlockAllNestSpaces={handleDevUnlockAllNestSpaces}
          onReplayBroadcast={handleDevReplayBroadcast}
          onJumpToVaultSublevel={handleDevJumpToVaultSublevel}
          onSpawnTrainingYardDiscard={handleDevSpawnTrainingYardDiscard}
          onToggleVaultDiscardAi={handleDevToggleVaultDiscardAi}
          onToggleVaultDiscardDebug={handleDevToggleVaultDiscardDebug}
          onToggleVaultNoiseMeter={handleDevToggleVaultNoiseMeter}
          onGiveOrRemoveVaultLogs={handleDevGiveOrRemoveVaultLogs}
          onCalmAllVaultDiscards={handleDevCalmAllVaultDiscards}
          onKnockOutAllVaultDiscards={handleDevKnockOutAllVaultDiscards}
          onPlayVaultFinalLog={handleDevPlayVaultFinalLog}
          onToggleVaultRosaState={handleDevToggleVaultRosaState}
          onToggleVaultShowAllPodNotes={handleDevToggleVaultShowAllPodNotes}
          onSetKaiChoice={handleDevSetKaiChoice}
          onStartMission7PartC={handleDevStartMission7PartC}
          onStartMission7RooftopEnding={handleDevStartMission7RooftopEnding}
          onSetHollowAgitation={handleDevSetHollowAgitation}
          onToggleRosaCalmed={handleDevToggleRosaCalmed}
          onSetHaleConfession={handleDevSetHaleConfession}
          onSetHeroChoiceForTest={handleDevSetHeroChoiceForTest}
          onStartMission8={handleDevStartMission8}
          onJumpMission8Phase={handleDevJumpMission8Phase}
          onTriggerMission8Counter={handleDevTriggerMission8Counter}
          onTeleportStratosphere={handleDevTeleportStratosphere}
          onToggleThinAir={handleDevToggleThinAir}
          onToggleAirDebug={handleDevToggleAirDebug}
          onToggleLearningDebug={handleDevToggleLearningDebug}
          onSetMarkOutcome={handleDevSetMarkOutcome}
          onOpenLoadoutOverflow={handleDevOpenLoadoutOverflow}
          onTeleportBayTarget={handleDevTeleportBayTarget}
          onToggleIslandFogGate={handleDevToggleIslandFogGate}
          onToggleWaterRoutesOverlay={handleDevToggleWaterRoutesOverlay}
          onSpawnPatrolBoat={handleDevSpawnPatrolBoat}
          onToggleBoatRadii={handleDevToggleBoatRadii}
          onToggleInfiniteBreath={handleDevToggleInfiniteBreath}
          onClose={handleCloseDevMenu}
        />
      )}

      {/* Developer 2030 Vehicle Showroom Turntable */}
      {!initError && (
        <MemoVehicleShowroomModal
          open={vehicleShowroomOpen}
          onClose={handleCloseShowroom}
        />
      )}

      {/* THE NEST Interactive Station Modal */}
      {!initError && shell.mode === 'hales_hideout' && (
        <LiveHideoutOverlayModal
          store={telemetryStore}
          activeStation={hideoutModalTab}
          onClose={handleCloseHideoutModal}
          onSwitchTab={setHideoutModalTab}
          onLaunchAct2Mission={handleLaunchAct2Mission}
          onPurchaseUpgrade={handlePurchaseUpgrade}
          onToggleRevealFiles={handleToggleRevealFiles}
          onAssignLoadoutSlot={handleAssignLoadoutSlot}
          onWatchBroadcast={handleWatchBroadcast}
        />
      )}

      {/* Enterable City Shop Counter Modal */}
      {!initError &&
        shell.mode === 'open_world' &&
        shell.hasActiveShopModal && (
          <LiveShopOverlayModal
            store={telemetryStore}
            onClose={handleCloseShopModal}
            onBuyItem={handleBuyShopItem}
            onStartCourier={handleStartShopCourier}
            onPurchaseUpgrade={handlePurchaseUpgrade}
          />
        )}

      {/* Hero Appearance Customization Drawer (K) */}
      {!initError && customizeOpen && (
        <LiveCharacterCustomizeModal
          store={telemetryStore}
          previewExpression={previewExpression}
          viewerZoom={viewerZoom}
          onChangeCustomization={handleUpdateCustomization}
          onChangeCharacterQuality={handleSetCharacterQuality}
          onChangePreviewExpression={handleChangePreviewExpression}
          onRotateCharacter={handleRotatePreviewCharacter}
          onChangeZoom={handleChangeViewerZoom}
          onPlayEmote={handlePlayEmote}
          onClose={handleCloseCustomize}
        />
      )}

      {/* Interactive Country World Map (M) */}
      {!initError && mapOpen && (
        <LiveWorldMapModal
          store={telemetryStore}
          onClose={handleCloseMap}
          onFastTravel={handleFastTravel}
          onFastTravelHouse={handleFastTravelHouse}
          onFastTravelNest={handleFastTravelNest}
          onSetActiveHome={handleSetActiveHome}
          onAdvanceTime={handleAdvanceTime}
          onSetNightModeOverride={handleSetNightModeOverride}
          onSetWeatherOverride={handleSetWeatherOverride}
          onStartFlightChallenge={handleStartFlightChallenge}
          onToggleRevealFiles={handleToggleRevealFiles}
        />
      )}

      {/* WebGL Error / Context Loss Fallback */}
      {(initError || contextLost) && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/90 p-6">
          <div className="max-w-md rounded-lg border border-white/15 bg-slate-900 p-6 text-center shadow-xl">
            <h2 className="font-display text-xl font-bold text-white">
              PHONIX — 3D Viewport Unavailable
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {initError ??
                'The WebGL graphics context was interrupted. Attempting recovery or reload the window.'}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
