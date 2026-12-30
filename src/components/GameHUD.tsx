import { useState } from 'react';
import {
  AlertTriangle,
  CloudFog,
  CloudLightning,
  CloudRain,
  Eye,
  EyeOff,
  Flame,
  HeartPulse,
  HelpCircle,
  Infinity as InfinityIcon,
  KeyRound,
  Lock,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Moon,
  Orbit,
  Package,
  RotateCcw,
  Shield,
  Siren,
  Smartphone,
  Smile,
  UserRoundCog,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { AudioBusVolumes } from '../game/audio/SoundManifest';
import {
  VAULT_PART_B_CARD_SUB20,
  VAULT_PART_B_CARD_SUB30,
  VAULT_PART_B_TBC_SUBTITLE,
  VAULT_PART_B_TBC_TITLE,
} from '../game/mission/Mission7PartBContent';
import {
  HOLLOW_BOSS_LABEL,
  HOLLOW_CALMED_BADGE,
  MISSION_7_COMPLETE_TITLE,
  MISSION_7_PART_C_TBC,
  MISSION_8_SUBTITLE,
  MISSION_8_TITLE_CARD,
} from '../game/mission/Mission7PartCContent';
import {
  MISSION_8_ACT3_COMPLETE_TITLE,
  MISSION_8_COMPLETE_TITLE,
  MISSION_8_CRY_THIN_AIR_HINT,
  MISSION_8_DAYS_LATER_CARD,
  MISSION_8_LEARNING_BADGE,
  MISSION_8_LOADOUT_OVERFLOW_SUB,
  MISSION_8_LOADOUT_OVERFLOW_TITLE,
  MISSION_8_TBC_CARD,
} from '../game/mission/Mission8Content';
import {
  AbilityId,
  CharacterQualityLevel,
  ControlModePreference,
  DestructionLevel,
  DialogueTone,
  GraphicsQualityPreference,
  MobileControlSettings,
  NightModeOverride,
  PlayerTelemetry,
  ShadowsOverride,
  WeatherOverride,
} from '../game/types';
import { DialogueChoiceOverlay } from './DialogueChoiceOverlay';
import { EmberGaugeHUD } from './EmberGaugeHUD';
import { HeroPowerBar } from './HeroPowerBar';
import { LoadoutQuickWheel } from './LoadoutQuickWheel';
import { MinimapHUD } from './MinimapHUD';
import { ObjectiveHUD } from './ObjectiveHUD';

interface GameHUDProps {
  telemetry: PlayerTelemetry;
  controlsExpanded: boolean;
  showPerfCounter: boolean;
  hudHidden?: boolean;
  onToggleHudHidden?: () => void;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onToggleControls: () => void;
  onResetPlayer: () => void;
  onLockMouse: () => void;
  onSelectAbility: (id: AbilityId) => void;
  onTogglePermanentEnergy: () => void;
  onToggleMute: () => void;
  onSetAudioVolume: (bus: keyof AudioBusVolumes, value: number) => void;
  onPlayUiClick: () => void;
  onOpenMap: () => void;
  onOpenCustomize: () => void;
  onCycleEmote: () => void;
  onSetGraphicsQuality: (pref: GraphicsQualityPreference) => void;
  onSetShadowsOverride: (mode: ShadowsOverride) => void;
  onSetAdaptiveResEnabled: (enabled: boolean) => void;
  onSetDestructionLevel: (level: DestructionLevel) => void;
  onSetCharacterQuality: (level: CharacterQualityLevel) => void;
  onUpdateMobileSettings: (patch: Partial<MobileControlSettings>) => void;
  onUpdateCameraComfort?: (patch: Partial<NonNullable<PlayerTelemetry['cameraComfort']>>) => void;
  onToggleReducedMotion?: (enabled: boolean) => void;
  onToggleFullscreen: () => void;
  onReturnToTitle: () => void;
  onCancelFlightChallenge?: () => void;
  onSetNightModeOverride?: (mode: NightModeOverride) => void;
  onSetWeatherOverride?: (mode: WeatherOverride) => void;
  onUseMedkit?: () => void;
  onTriggerHeroPower?: (slot: number) => void;
  onTriggerHeroCallIn?: (slot: number) => void;
  onAssignLoadoutSlot?: (slotIndex: number, powerId: import('../game/types').HeroPowerId | null) => void;
  onSelectDialogueTone?: (tone: DialogueTone) => void;
  onSelectConfessionChoice?: (choice: import('../game/types').HaleConfessionChoice) => void;
  onDismissConfessionComingSoon?: () => void;
  onDismissVaultComingSoon?: () => void;
  onExitVault?: () => void;
  onDismissMission7RooftopEnding?: () => void;
  onDismissMission8Ending?: () => void;
  onCloseLoadoutOverflow?: () => void;
}

const AUDIO_SLIDERS: { key: keyof AudioBusVolumes; label: string }[] = [
  { key: 'master', label: 'Master' },
  { key: 'music', label: 'Music' },
  { key: 'effects', label: 'Effects' },
  { key: 'vehicles', label: 'Vehicles' },
  { key: 'voices', label: 'Voices' },
  { key: 'ambience', label: 'Ambience' },
  { key: 'ui', label: 'UI' },
];

const QUALITY_OPTIONS: { value: GraphicsQualityPreference; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'ultra_low', label: 'Lite' },
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Med' },
  { value: 'high', label: 'High' },
];

const SHADOW_OPTIONS: { value: ShadowsOverride; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
];

const DESTRUCTION_OPTIONS: { value: DestructionLevel; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Med' },
  { value: 'high', label: 'High' },
];

const CHAR_QUALITY_OPTIONS: { value: CharacterQualityLevel; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Med' },
  { value: 'high', label: 'High' },
];

const CONTROL_MODE_OPTIONS: { value: ControlModePreference; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'mobile', label: 'Mobile' },
  { value: 'desktop', label: 'Desktop' },
];

const CONTROL_GROUPS: {
  title: string;
  items: { keys: string; label: string }[];
}[] = [
  {
    title: 'Movement & Flight',
    items: [
      { keys: 'WASD', label: 'Move' },
      { keys: 'Mouse', label: 'Look / Aim' },
      { keys: 'Shift', label: 'Flame Dash (Ground) / Boost (Flight)' },
      { keys: 'Space / 2x Space', label: 'Jump / Fly (Ledge Pop-Up)' },
      { keys: 'F', label: 'Stop Flying' },
      { keys: 'C', label: 'Crouch / Descend / Dive (Fast Air)' },
      { keys: 'A / D (2x Air)', label: 'Wing Roll Dodge' },
    ],
  },
  {
    title: 'Combat & Starting Kit',
    items: [
      { keys: 'LMB (Tap)', label: '5-Hit Combo (Ember Finisher)' },
      { keys: 'LMB (Hold)', label: 'Blaze Fist (Breaks Armor/Guard)' },
      { keys: 'RMB', label: 'Grab Enemy, Car, Lamppost or Debris' },
      { keys: 'LMB (Holding)', label: 'Throw (Stuns Non-Lethally)' },
      { keys: 'E', label: 'Interact / Takedown / Pin Held Enemy' },
      { keys: 'Q (Hold)', label: 'Guard Burn (0.2s Perfect Parry)' },
      { keys: 'X', label: 'Quake Ground Pound' },
      { keys: 'R (Tap / Hold)', label: 'Spark Burst Fire Bolt' },
      { keys: 'V', label: 'Toggle Heat Sight' },
    ],
  },
  {
    title: 'Powers & Vehicles',
    items: [
      { keys: '1–4', label: 'Hero Powers (4-Slot Loadout)' },
      { keys: 'Hold G', label: 'Ignite (Flare Time, full Ember)' },
      { keys: 'Hold Tab', label: 'Loadout Quick Wheel (Slow-Mo)' },
      { keys: 'Alt + 1–4', label: 'Ally Call-In (Spared Heroes)' },
      { keys: 'Enter / E', label: 'Enter or Exit Vehicle' },
      { keys: 'Tab', label: 'Camera View (Riding)' },
      { keys: 'MMB', label: 'Recentre Camera' },
    ],
  },
  {
    title: 'Menus',
    items: [
      { keys: 'Esc', label: 'Pause Menu & Controls' },
      { keys: '`', label: 'Developer Menu' },
      { keys: 'M / K / P', label: 'Map / Customize / Settings' },
      { keys: 'U', label: 'Hide / Show All UI' },
      { keys: 'F3', label: 'Perf Diagnostics' },
    ],
  },
];

function getAbilityIcon(id: AbilityId) {
  switch (id) {
    case 'flight':
      return <Wind className="h-3.5 w-3.5 shrink-0" />;
    case 'telekinesis':
      return <Orbit className="h-3.5 w-3.5 shrink-0" />;
    case 'lightning':
      return <Zap className="h-3.5 w-3.5 shrink-0" />;
    case 'fire':
      return <Flame className="h-3.5 w-3.5 shrink-0" />;
  }
}

export function GameHUD({
  telemetry,
  controlsExpanded,
  showPerfCounter,
  hudHidden = false,
  onToggleHudHidden,
  isFullscreen,
  fullscreenSupported,
  onToggleControls,
  onResetPlayer,
  onLockMouse,
  onSelectAbility,
  onTogglePermanentEnergy,
  onToggleMute,
  onSetAudioVolume,
  onPlayUiClick,
  onOpenMap,
  onOpenCustomize,
  onCycleEmote,
  onSetGraphicsQuality,
  onSetShadowsOverride,
  onSetAdaptiveResEnabled,
  onSetDestructionLevel,
  onSetCharacterQuality,
  onUpdateMobileSettings,
  onUpdateCameraComfort,
  onToggleReducedMotion,
  onToggleFullscreen,
  onReturnToTitle,
  onCancelFlightChallenge,
  onSetNightModeOverride,
  onSetWeatherOverride,
  onUseMedkit,
  onTriggerHeroPower,
  onTriggerHeroCallIn,
  onAssignLoadoutSlot,
  onSelectDialogueTone,
  onSelectConfessionChoice,
  onDismissConfessionComingSoon,
  onDismissVaultComingSoon,
  onExitVault,
  onDismissMission7RooftopEnding,
  onDismissMission8Ending,
  onCloseLoadoutOverflow,
}: GameHUDProps) {
  const [hudPanels, setHudPanels] = useState<{
    playerCard: boolean;
    minimap: boolean;
    alerts: boolean;
    vitals: boolean;
    bottomBars: boolean;
    reticle: boolean;
  }>(() => {
    const defaults = {
      playerCard: true,
      minimap: true,
      alerts: true,
      vitals: true,
      bottomBars: true,
      reticle: true,
    };
    try {
      const raw = window.localStorage.getItem('phonix_hud_panels');
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return { ...defaults, ...parsed };
    } catch {
      return defaults;
    }
  });
  const [hudMenuOpen, setHudMenuOpen] = useState(false);

  const toggleHudPanel = (key: keyof typeof hudPanels) => {
    setHudPanels((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem('phonix_hud_panels', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const showAllPanels = () => {
    const next = {
      playerCard: true,
      minimap: true,
      alerts: true,
      vitals: true,
      bottomBars: true,
      reticle: true,
    };
    setHudPanels(next);
    try {
      window.localStorage.setItem('phonix_hud_panels', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };
  const isMissionMode =
    telemetry.mission.mode === 'mission1_part_a' ||
    telemetry.mission.mode === 'mission1_part_b' ||
    telemetry.mission.mode === 'mission2_part_a' ||
    telemetry.mission.mode === 'mission2_part_b' ||
    telemetry.mission.mode === 'mission3_part_a' ||
    telemetry.mission.mode === 'mission3_part_b' ||
    telemetry.mission.mode === 'mission4_part_a' ||
    telemetry.mission.mode === 'mission4_part_b' ||
    telemetry.mission.mode === 'mission5_part_a' ||
    telemetry.mission.mode === 'mission5_part_b' ||
    telemetry.mission.mode === 'mission6_part_a' ||
    telemetry.mission.mode === 'mission6_part_b';
  const isHideoutMode = telemetry.mission.mode === 'hales_hideout';
  const isPartB = telemetry.mission.mode === 'mission1_part_b';
  const isMission2 = telemetry.mission.mode === 'mission2_part_a';
  const isMission2B = telemetry.mission.mode === 'mission2_part_b';
  const isMission3A = telemetry.mission.mode === 'mission3_part_a';
  const isMission3B = telemetry.mission.mode === 'mission3_part_b';
  const isMission4A = telemetry.mission.mode === 'mission4_part_a';
  const isMission5A = telemetry.mission.mode === 'mission5_part_a';
  const isMission5B = telemetry.mission.mode === 'mission5_part_b';
  const isMission6A = telemetry.mission.mode === 'mission6_part_a';
  const isMission6B = telemetry.mission.mode === 'mission6_part_b';
  void isMission6A;
  void isMission6B;
  const isCutscene = telemetry.mission.cutsceneActive;

  const healthPct = Math.max(
    0,
    Math.min(100, (telemetry.health / telemetry.maxHealth) * 100),
  );
  const staminaPct = Math.max(
    0,
    Math.min(100, (telemetry.stamina / telemetry.maxStamina) * 100),
  );
  const energyPct = telemetry.permanentEnergy
    ? 100
    : Math.max(
        0,
        Math.min(100, (telemetry.energy / telemetry.maxEnergy) * 100),
      );

  const showReticle =
    !isCutscene &&
    (telemetry.pointerLocked ||
      telemetry.isFlying ||
      telemetry.selectedAbility === 'telekinesis' ||
      telemetry.selectedAbility === 'lightning' ||
      telemetry.selectedAbility === 'fire');

  const { combat, world, destruction, emergency, act2 } = telemetry;
  const activeTarget = combat.activeTarget;
  const targetHpPct = activeTarget
    ? Math.max(0, Math.min(100, (activeTarget.health / activeTarget.maxHealth) * 100))
    : 0;

  const missionPrompt = telemetry.mission.interactionPrompt;
  const cityMarkerPrompt = telemetry.mission.activeCityMarkerLabel
    ? `Enter marker to start: ${telemetry.mission.activeCityMarkerLabel}`
    : null;
  const contextualHint =
    missionPrompt ??
    cityMarkerPrompt ??
    telemetry.transit.drivingPrompt ??
    telemetry.transit.boardingPrompt ??
    telemetry.shops.activePrompt ??
    telemetry.homes.activePrompt ??
    world.activePrompt?.label ??
    null;

  const contextualSublabel = missionPrompt
    ? isHideoutMode
      ? 'Press E to interact'
      : missionPrompt.includes('Collect')
        ? 'Decrypts KILLA archive & grants +40 Kindling'
        : missionPrompt.includes('knock out')
          ? 'Hold E (1s) for non-lethal takedown'
          : missionPrompt.includes('keycard')
            ? "Pick up Dr. Hale's keycard"
            : missionPrompt.includes('console')
              ? 'Pull Spire extraction route'
              : missionPrompt.includes('Evacuate')
                ? 'Hold E to calm civilians and guide them to the open exit'
                : missionPrompt.includes('Exit Blocked')
                  ? 'Destroy the exit amplifier tower to drop its barrier'
                  : 'Rips blast door open'
    : cityMarkerPrompt
      ? 'Walk or fly inside the glowing beacon'
      : !telemetry.transit.drivingPrompt &&
          !telemetry.transit.boardingPrompt &&
          !telemetry.shops.activePrompt &&
          !telemetry.homes.activePrompt
        ? world.activePrompt?.sublabel ?? null
        : null;

  const bossBar = !isCutscene ? telemetry.mission.bossBar ?? null : null;

  const hasCenterAlert =
    Boolean(bossBar) ||
    Boolean(world.recentBanner) ||
    Boolean(telemetry.mission.missionAlert) ||
    Boolean(telemetry.mission.towers && telemetry.mission.towers.length > 0) ||
    Boolean(telemetry.mission.rebirthUnlockBanner) ||
    Boolean(telemetry.mission.powerUnlockBanner) ||
    Boolean(telemetry.mission.openWorldUnlockBanner) ||
    Boolean(telemetry.mission.comingSoonBanner) ||
    Boolean(telemetry.mission.hazardWarning) ||
    Boolean(telemetry.mission.blinkScarTutorial) ||
    Boolean(telemetry.mission.perfectCounterBanner) ||
    Boolean(telemetry.mission.trainCars && telemetry.mission.trainCars.length > 0) ||
    Boolean(telemetry.mission.cityTickerText) ||
    Boolean(act2.interludeComingSoon) ||
    Boolean(act2.activeStreetEvent) ||
    Boolean(telemetry.shops.courier) ||
    Boolean(telemetry.shops.holdUp) ||
    Boolean(act2.flightChallenge.activeChallengeId) ||
    Boolean(act2.flightChallenge.resultBanner) ||
    (telemetry.mission.rebirthUnlocked && telemetry.mission.rebirthNotice) ||
    telemetry.health <= 0 ||
    emergency.wantedLevel > 0 ||
    emergency.activeFireTrucks > 0 ||
    emergency.activeAmbulances > 0 ||
    combat.isTargeted ||
    combat.isGuarding ||
    Boolean(activeTarget);

  const showTouchControls =
    !isCutscene &&
    telemetry.mobile.isMobileMode &&
    telemetry.mobile.settings.touchControlsVisible;

  return (
    <>
      {/* Explosion bright thermal screen flash */}
      {destruction.screenFlash > 0.01 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            background: `radial-gradient(circle, rgba(255, 237, 213, ${(
              destruction.screenFlash * 0.45
            ).toFixed(3)}) 0%, rgba(249, 115, 22, ${(
              destruction.screenFlash * 0.24
            ).toFixed(3)}) 55%, rgba(249, 115, 22, 0) 100%)`,
          }}
        />
      )}

      {/* Glass shard impact orange flash vignette */}
      {telemetry.mission.shardDamageFlash > 0.01 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            background: `radial-gradient(circle, rgba(255, 162, 66, ${(
              telemetry.mission.shardDamageFlash * 0.16
            ).toFixed(3)}) 35%, rgba(255, 102, 0, ${(
              telemetry.mission.shardDamageFlash * 0.42
            ).toFixed(3)}) 100%)`,
            boxShadow: `inset 0 0 110px rgba(255, 115, 0, ${(
              telemetry.mission.shardDamageFlash * 0.68
            ).toFixed(3)})`,
          }}
        />
      )}

      {/* Brian time-freeze warm yellow tint */}
      {telemetry.mission.yellowTintStrength > 0.01 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            backgroundColor: `rgba(250, 204, 21, ${(
              telemetry.mission.yellowTintStrength * 0.14
            ).toFixed(3)})`,
            boxShadow: `inset 0 0 120px rgba(234, 179, 8, ${(
              telemetry.mission.yellowTintStrength * 0.28
            ).toFixed(3)})`,
          }}
        />
      )}

      {/* Screen-edge combat hit flash vignette */}
      {combat.lastDamageFlash > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            boxShadow: `inset 0 0 110px rgba(239, 68, 68, ${(
              combat.lastDamageFlash * 0.55
            ).toFixed(3)})`,
          }}
        />
      )}

      {/* Broken film reel glitch overlay for Blink final phase teleports */}
      {(telemetry.mission.filmGlitchIntensity ?? 0) > 0.02 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
          style={{
            opacity: Math.min(1, telemetry.mission.filmGlitchIntensity ?? 0),
            background:
              'repeating-linear-gradient(0deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 2px, rgba(0,0,0,0.22) 2px, rgba(0,0,0,0.22) 5px)',
            boxShadow: 'inset 0 0 140px rgba(45, 212, 191, 0.55)',
            transform: `translateY(${Math.round(
              Math.sin(performance.now() * 0.08) * 6 * (telemetry.mission.filmGlitchIntensity ?? 0),
            )}px)`,
          }}
        >
          <div className="absolute inset-0 bg-teal-300/20 mix-blend-screen" />
          <div
            className="absolute inset-x-0 h-12 bg-white/35"
            style={{
              top: `${Math.abs(Math.sin(performance.now() * 0.025)) * 88}%`,
            }}
          />
        </div>
      )}

      {/* Mission 5 Part A: Hollow City District Alert Meter */}
      {isMission5A && !isCutscene && (
        <div className="pointer-events-none fixed inset-x-0 top-3 z-20 flex justify-center px-3">
          <div className="w-[min(320px,80vw)] rounded-lg border border-purple-400/55 bg-[#090514]/92 px-3.5 py-2 shadow-2xl">
            <div className="flex items-center justify-between text-[10px] font-bold tracking-[0.2em] uppercase">
              <span className="text-purple-300">District Alert</span>
              <span
                className={`font-mono-tabular ${
                  (telemetry.mission.alertLevel ?? 0) >= 75
                    ? 'text-rose-400'
                    : (telemetry.mission.alertLevel ?? 0) >= 35
                      ? 'text-amber-300'
                      : 'text-purple-200'
                }`}
              >
                {telemetry.mission.alertLevel ?? 0}%
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-slate-900">
              <div
                className={`h-full origin-left transition-transform duration-100 ${
                  (telemetry.mission.alertLevel ?? 0) >= 75
                    ? 'bg-rose-500'
                    : 'bg-purple-500'
                }`}
                style={{
                  transform: `scaleX(${Math.max(0, Math.min(1, (telemetry.mission.alertLevel ?? 0) / 100))})`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Mission 5 Part A: Compromised Hale Comms Static Card */}
      {isMission5A && telemetry.mission.commsStaticActive && (
        <div className="pointer-events-none fixed top-24 left-3 z-30 rounded-lg border border-purple-400/50 bg-[#0b0614]/95 px-3.5 py-2 shadow-xl">
          <div className="font-mono-tabular text-[10px] font-bold tracking-[0.24em] text-purple-300 uppercase">
            HALE · COMMS STATIC — SIGNAL LOST
          </div>
        </div>
      )}

      {/* Mission 5 Part A: Emergency Passphrase Test Prompt */}
      {isMission5A && telemetry.mission.passphrasePromptActive && !isCutscene && (
        <div className="pointer-events-none fixed top-44 left-3 z-30 rounded-md border border-emerald-400/55 bg-[#05110c]/94 px-3 py-1.5 shadow-lg sm:left-4">
          <div className="flex items-center gap-2 font-mono-tabular text-[10px] font-bold tracking-wider text-emerald-200 uppercase">
            <span className="rounded border border-emerald-400/70 bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-100">
              H
            </span>
            <span>Ask Passphrase</span>
          </div>
        </div>
      )}

      {/* Mission 3: Arena Power Outage subtle emergency vignette (zero backdrop-blur) */}
      {telemetry.mission.arenaPowerOutage && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 42%, rgba(2,6,18,0.58) 100%)',
          }}
        />
      )}

      {/* Mission 3: Glowing Red LIVE Broadcast Badge */}
      {telemetry.mission.liveBroadcastBadge && (
        <div className="pointer-events-none fixed top-4 right-4 z-30 flex items-center gap-2 rounded border border-red-500/80 bg-[#1a0406]/92 px-3 py-1 shadow-[0_0_20px_rgba(239,68,68,0.45)]">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500 shadow-[0_0_10px_#ef4444]"
          />
          <span className="font-mono-tabular text-xs font-black tracking-[0.22em] text-red-200 uppercase">
            LIVE
          </span>
        </div>
      )}

      {/* Mission 5 Part A: Status Banner */}
      {isMission5A && telemetry.mission.statusBanner && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-30 flex justify-center px-4">
          <div className="rounded-lg border border-purple-300/60 bg-[#0b0517]/95 px-5 py-2 text-center text-xs font-bold tracking-wider text-purple-100 uppercase shadow-2xl">
            {telemetry.mission.statusBanner}
          </div>
        </div>
      )}

      {/* Mission 5 Part A: Freed Civilian Confused Chatter */}
      {isMission5A && telemetry.mission.freedSpeechBubble && !isCutscene && (
        <div className="pointer-events-none fixed inset-x-0 bottom-36 z-20 flex justify-center px-4">
          <div className="rounded-md border border-slate-400/40 bg-slate-950/90 px-4 py-1.5 text-xs italic text-slate-200 shadow-lg">
            {telemetry.mission.freedSpeechBubble}
          </div>
        </div>
      )}

      {/* Mission 5 Part A: Hostage / Alert Fail Banner */}
      {telemetry.mission.failReasonBanner && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="rounded-xl border border-rose-500/80 bg-[#1a050b]/95 px-8 py-5 text-center shadow-2xl">
            <div className="font-display text-2xl font-black tracking-wider text-rose-300 uppercase">
              {telemetry.mission.failReasonBanner}
            </div>
            <div className="mt-1.5 text-xs font-medium tracking-widest text-rose-200/80 uppercase">
              Restarting from last checkpoint...
            </div>
          </div>
        </div>
      )}

      {/* Mission 5 Part A: Purple Light Flood into Flame Climax */}
      {isMission5A && (telemetry.mission.purpleFloodOpacity ?? 0) > 0.01 && !telemetry.mission.toBeContinued && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40"
          style={{
            opacity: Math.min(1, telemetry.mission.purpleFloodOpacity ?? 0),
            background:
              'radial-gradient(circle at 50% 45%, #fef3c7 0%, #a855f7 38%, #f97316 74%, #09040f 100%)',
          }}
        />
      )}

      {/* Mission 5 Part B: Mindscape Memory Effects (zero backdrop-blur) */}
      {isMission5B && telemetry.mission.mindscapeMemoryEffect === 'screaming' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(244,63,94,0.12) 0%, rgba(120,0,40,0.48) 65%, rgba(10,0,12,0.78) 100%)',
            boxShadow: 'inset 0 0 110px rgba(244, 63, 94, 0.65)',
          }}
        />
      )}
      {isMission5B && telemetry.mission.mindscapeMemoryEffect === 'cold' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(186,230,253,0.06) 38%, rgba(125,211,252,0.34) 76%, rgba(224,242,254,0.62) 100%)',
            boxShadow: 'inset 0 0 90px rgba(186, 230, 253, 0.68)',
          }}
        />
      )}
      {isMission5B &&
        (telemetry.mission.mindscapeMemoryEffect === 'hand_glass' ||
          telemetry.mission.handGlassForeshadow) && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
            style={{
              opacity: Math.max(0.25, Math.min(1, telemetry.mission.handGlassOpacity ?? 0.65)),
              background:
                'radial-gradient(circle at 50% 50%, rgba(226,232,240,0.08) 25%, rgba(15,23,42,0.72) 100%)',
              boxShadow: 'inset 0 0 110px rgba(186,230,253,0.45)',
            }}
          >
            <svg
              viewBox="0 0 220 260"
              className="h-64 w-56 text-slate-200/75"
              fill="currentColor"
            >
              <path d="M96 142c-6-26-18-58-16-66 3-8 13-6 18 14 4 17 8 34 8 34s-1-68 7-74c8-6 15 4 16 20 1 18 1 52 1 52s10-61 20-62c9-1 14 10 10 28-4 20-10 42-10 42s18-41 26-38c8 3 8 16-2 36-9 19-16 36-18 48 6-6 20-14 25-6 5 8-12 31-24 44-16 17-34 28-49 23-18-6-26-26-23-47-6-4-14-14-11-22 3-7 13-2 23 14z" />
              <line x1="88" y1="185" x2="88" y2="245" stroke="rgba(226,232,240,0.55)" strokeWidth="4" strokeLinecap="round" />
              <line x1="112" y1="190" x2="112" y2="250" stroke="rgba(226,232,240,0.55)" strokeWidth="5" strokeLinecap="round" />
              <line x1="138" y1="186" x2="138" y2="246" stroke="rgba(226,232,240,0.48)" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>
        )}
      {isMission5B && telemetry.mission.mindscapeMemoryLabel && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-30 flex justify-center px-4">
          <div className="rounded-md border border-purple-300/50 bg-[#080414]/92 px-4 py-1.5 font-mono-tabular text-[11px] font-bold tracking-[0.26em] text-purple-200 uppercase shadow-xl">
            {telemetry.mission.mindscapeMemoryLabel}
          </div>
        </div>
      )}
      {isMission5B && telemetry.mission.statusBanner && !isCutscene && (
        <div className="pointer-events-none fixed inset-x-0 top-14 z-30 flex justify-center px-4">
          <div className="rounded-lg border border-purple-300/55 bg-[#0a0417]/95 px-5 py-2 text-center text-xs font-bold tracking-wider text-purple-100 uppercase shadow-2xl">
            {telemetry.mission.statusBanner}
          </div>
        </div>
      )}
      {isMission5B && (telemetry.mission.mindscapeShatterFlash ?? 0) > 0.02 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40"
          style={{
            opacity: Math.min(1, telemetry.mission.mindscapeShatterFlash ?? 0),
            background:
              'radial-gradient(circle at 50% 50%, #ffffff 0%, #e9d5ff 42%, #7e22ce 85%, #09040f 100%)',
          }}
        />
      )}

      {/* Travelling fight location arrival banner */}
      {telemetry.mission.travelLocationBanner && (
        <div className="pointer-events-none fixed inset-x-0 top-24 z-30 flex justify-center">
          <div className="rounded-lg border border-teal-400/65 bg-[#051117]/95 px-6 py-2.5 text-center shadow-2xl">
            <div className="font-mono-tabular text-[10px] font-semibold tracking-[0.35em] text-teal-300 uppercase">
              Blink Transfer
            </div>
            <div className="mt-0.5 font-display text-lg font-extrabold tracking-[0.18em] text-white uppercase sm:text-2xl">
              {telemetry.mission.travelLocationBanner}
            </div>
          </div>
        </div>
      )}

      {/* D-12 Redacted KILLA Document close-up */}
      {telemetry.mission.d12FileCloseUp && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-md border border-slate-300/50 bg-[#eceae3] p-6 font-mono text-slate-900 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-2">
              <span className="text-[11px] font-bold tracking-[0.24em] text-red-700 uppercase">
                KILLA INC. · CLASSIFIED
              </span>
              <span className="text-[11px] font-bold text-slate-600">FILE K-04-D12</span>
            </div>
            <div className="mt-5 space-y-3 text-sm leading-relaxed">
              <div className="h-4 w-4/5 bg-slate-950" />
              <div className="font-bold tracking-wide text-slate-950">
                SUBJECT 04. LINEAGE: DERIVED FROM DISCARD D-12.
              </div>
              <div className="h-4 w-full bg-slate-950" />
              <div className="h-4 w-11/12 bg-slate-950" />
              <div className="h-4 w-3/4 bg-slate-950" />
              <div className="h-4 w-5/6 bg-slate-950" />
              <div className="h-4 w-2/3 bg-slate-950" />
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-slate-400 pt-3 text-[11px] text-slate-600">
              <span>ADDED TO FILES TERMINAL</span>
              <span className="font-bold text-slate-900">PRESS ENTER / SPACE</span>
            </div>
          </div>
        </div>
      )}

      {/* End-of-mission fade-to-black curtain */}
      {telemetry.mission.fadeOutAlpha > 0.01 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 bg-black"
          style={{ opacity: telemetry.mission.fadeOutAlpha }}
        />
      )}

      {/* Minimal corner button to restore UI when hidden (or quick-hide UI anytime) */}
      {!isCutscene && (hudHidden || !hudPanels.playerCard) && (
        <div className="safe-area-hud pointer-events-none fixed top-0 left-0 z-20 flex items-center gap-1.5">
          {onToggleHudHidden && (
            <button
              type="button"
              title={hudHidden ? 'Show UI (U)' : 'Hide All UI (U)'}
              onClick={(e) => {
                onToggleHudHidden();
                e.currentTarget.blur();
              }}
              className={`pointer-events-auto inline-flex items-center gap-1 rounded-md border border-white/15 bg-slate-950/75 px-2 py-1 text-[10px] font-semibold text-slate-200 transition-opacity hover:opacity-100 ${
                hudHidden ? 'opacity-25' : 'opacity-80'
              }`}
            >
              {hudHidden ? <Eye className="h-3 w-3 text-sky-300" /> : <EyeOff className="h-3 w-3 text-slate-300" />}
              <span>{hudHidden ? 'UI' : 'Hide'}</span>
              <kbd className="font-mono-tabular text-[9px] text-slate-400">U</kbd>
            </button>
          )}
          {!hudHidden && !hudPanels.playerCard && (
            <button
              type="button"
              onClick={(e) => {
                showAllPanels();
                e.currentTarget.blur();
              }}
              className="pointer-events-auto rounded-md border border-sky-400/35 bg-slate-950/80 px-2 py-1 text-[10px] font-semibold text-sky-200 opacity-75 hover:opacity-100"
            >
              Show Panels
            </button>
          )}
        </div>
      )}

      {!hudHidden && (
      <div className="safe-area-hud pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
        {/* Top HUD Grid: Left (Player Card + Minimap), Center (Dynamic Alerts), Right (Vitals + Compact F3) */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1.5 sm:gap-x-3 lg:grid-cols-[auto_minmax(220px,1fr)_auto]">
          {/* Top-Left: Compact Player Card (Hidden cleanly during opening cutscene) */}
          {!isCutscene && hudPanels.playerCard && (
            <div className="col-start-1 row-start-1 min-w-0">
              <div className="pointer-events-auto w-full max-w-[244px] rounded-lg border border-cyan-400/20 bg-[#060d18]/92 px-2 py-1.5 shadow-lg sm:max-w-[268px] sm:px-3 sm:py-2">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="min-w-0">
                    <h1 className="font-display text-sm leading-none font-bold tracking-wider text-white sm:text-lg">
                      PHONIX
                    </h1>
                    <div className="mt-0.5 font-mono-tabular text-[9px] tracking-widest text-cyan-400/80 uppercase">
                      {isMissionMode
                        ? telemetry.mission.partLabel || 'Mission 1 · Labs'
                        : isHideoutMode
                          ? 'THE NEST · Line 4'
                          : 'Meridian 2030'}
                    </div>
                  </div>
                  {isMissionMode ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        onReturnToTitle();
                        e.currentTarget.blur();
                      }}
                      className="inline-flex items-center gap-1 rounded border border-white/20 bg-slate-900/85 px-2 py-1 text-[10px] font-semibold text-slate-200 transition-colors hover:border-orange-400/60 hover:text-white"
                    >
                      Title
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="Hero Customization (K)"
                        onClick={(e) => {
                          onOpenCustomize();
                          e.currentTarget.blur();
                        }}
                        className="inline-flex items-center gap-1 rounded border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 whitespace-nowrap sm:text-[11px]"
                      >
                        <UserRoundCog className="h-3 w-3 shrink-0" />
                        <span className="hidden sm:inline">Hero</span>
                        <span className="font-mono-tabular text-[10px] text-amber-300/90">
                          K
                        </span>
                      </button>
                      <button
                        type="button"
                        title="Cycle Emote (B or 5-8)"
                        onClick={(e) => {
                          onCycleEmote();
                          e.currentTarget.blur();
                        }}
                        className="inline-flex items-center gap-1 rounded border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 whitespace-nowrap sm:text-[11px]"
                      >
                        <Smile className="h-3 w-3 shrink-0" />
                        <span className="font-mono-tabular text-[10px] text-emerald-300/90">
                          B
                        </span>
                      </button>
                      {!isHideoutMode && (
                        <button
                          type="button"
                          title="World Map (M)"
                          onClick={(e) => {
                            onOpenMap();
                            e.currentTarget.blur();
                          }}
                          className="inline-flex items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 whitespace-nowrap sm:text-[11px]"
                        >
                          <MapIcon className="h-3 w-3 shrink-0" />
                          <span className="hidden sm:inline">Map</span>
                          <span className="font-mono-tabular text-[10px] text-sky-300/90">
                            M
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        title="Hide or customize UI panels (U hides all)"
                        onClick={(e) => {
                          setHudMenuOpen((prev) => !prev);
                          e.currentTarget.blur();
                        }}
                        className="inline-flex items-center justify-center rounded border border-white/20 bg-slate-800/80 p-1 text-slate-200 transition-colors hover:border-sky-400/50 hover:text-white"
                      >
                        <EyeOff className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>

                {hudMenuOpen && (
                  <div className="mt-1.5 rounded-md border border-white/15 bg-slate-950/95 p-2 text-[10px] text-slate-200 shadow-xl">
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                      <span className="font-semibold tracking-wider text-sky-300 uppercase">
                        UI Visibility
                      </span>
                      {onToggleHudHidden && (
                        <button
                          type="button"
                          onClick={(e) => {
                            setHudMenuOpen(false);
                            onToggleHudHidden();
                            e.currentTarget.blur();
                          }}
                          className="rounded border border-sky-400/45 bg-sky-500/20 px-1.5 py-0.5 font-semibold text-sky-200 hover:bg-sky-500/30"
                        >
                          Hide All (U)
                        </button>
                      )}
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-1">
                      {(
                        [
                          ['playerCard', 'Player Card'],
                          ['minimap', 'Minimap'],
                          ['alerts', 'Events / 911'],
                          ['vitals', 'Vitals'],
                          ['bottomBars', 'Ability Bars'],
                          ['reticle', 'Crosshair'],
                        ] as const
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => toggleHudPanel(k)}
                          className={`rounded border px-1.5 py-0.5 text-left font-medium transition-colors ${
                            hudPanels[k]
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                              : 'border-white/10 bg-slate-900 text-slate-500'
                          }`}
                        >
                          {hudPanels[k] ? '● ' : '○ '}
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {isMissionMode ? (
                  <p className="mt-1.5 text-[11px] leading-snug text-slate-300">
                    {isMission4A
                      ? 'Maglev Express · Blinkstorm Vault Train'
                      : isMission3B
                        ? 'Meridian Arena · Klaxon Boss Fight'
                        : isMission3A
                          ? 'Meridian Arena · Dead Air'
                          : isMission2B
                            ? 'Meridian Skyline · Freefall & Chase'
                            : isMission2
                              ? 'KILLA Tower · Server Spire'
                              : isPartB
                                ? 'KILLA Tower Atrium · Reach the Skybridge'
                                : 'KILLA Tower Sublevel Labs · Non-Lethal Escape'}
                  </p>
                ) : isHideoutMode ? (
                  <>
                    <p className="mt-1 text-[11px] leading-snug text-emerald-300">
                      Underground Hub · Safe Zone
                    </p>
                    <div className="mt-1 flex items-center gap-2 border-t border-white/10 pt-1 text-[10px] sm:text-[11px]">
                      <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-orange-300">
                        <Flame className="h-3 w-3 text-orange-400" />
                        {act2.embers} Kindling
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="font-mono-tabular text-cyan-300">
                        Files {act2.filesCollectedCount}/{act2.totalKillaFiles}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="mt-1 truncate text-[10px] leading-tight sm:text-[11px]">
                      <span className="font-semibold text-sky-300">
                        {world.currentRegionName}
                      </span>
                      {world.currentDistrictName && (
                        <span className="hidden text-slate-400 sm:inline">
                          {' '}
                          · {world.currentDistrictName}
                        </span>
                      )}
                    </p>

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] leading-tight text-slate-300 sm:gap-x-2 sm:text-[11px]">
                      <span className="font-mono-tabular">{world.timeOfDayLabel}</span>
                      <span className="text-slate-600">·</span>
                      <span className="font-mono-tabular">
                        Sites {world.discoveredCount}/{world.totalLocations}
                      </span>
                      <span className="hidden text-slate-600 sm:inline">·</span>
                      <span className="hidden font-mono-tabular text-cyan-300 sm:inline">
                        Files {act2.filesCollectedCount}/{act2.totalKillaFiles}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-1.5 border-t border-white/10 pt-1 text-[10px] leading-tight text-slate-300 sm:gap-2 sm:text-[11px]">
                      <span className="inline-flex items-center gap-0.5 font-mono-tabular font-semibold text-orange-300">
                        <Flame className="h-3 w-3 text-orange-400" />
                        {act2.embers}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="font-mono-tabular font-semibold text-emerald-300">
                        ${telemetry.homes.credits.toLocaleString('en-US')}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="font-mono-tabular text-sky-200">
                        Homes {telemetry.homes.ownedCount}/{telemetry.homes.totalHouses}
                      </span>
                      {(telemetry.homes.insideHouseName || telemetry.shops.insideShopName) && (
                        <>
                          <span className="text-slate-600">·</span>
                          <span className="truncate font-semibold text-emerald-400">
                            {telemetry.shops.insideShopName
                              ? `Inside ${telemetry.shops.insideShopName}`
                              : 'Inside'}
                          </span>
                        </>
                      )}
                    </div>

                    {(world.isBlackoutNight ||
                      destruction.activeWeather !== 'clear' ||
                      destruction.rainIntensity > 0.15 ||
                      destruction.activeFires > 0) && (
                      <div className="mt-1 flex flex-wrap items-center gap-2 border-t border-white/10 pt-1 text-[10px] leading-tight">
                        {world.isBlackoutNight && (
                          <span className="inline-flex items-center gap-1 text-indigo-300">
                            <Moon className="h-3 w-3 shrink-0" />
                            <span>Blackout</span>
                          </span>
                        )}
                        {destruction.activeWeather === 'hurricane' ? (
                          <span className="inline-flex items-center gap-1 font-medium text-cyan-300">
                            <CloudLightning className="h-3 w-3 shrink-0" />
                            <span className="font-mono-tabular">
                              Hurricane {Math.round(destruction.windSpeedMs)}m/s
                            </span>
                          </span>
                        ) : destruction.activeWeather === 'foggy' ? (
                          <span className="inline-flex items-center gap-1 text-slate-300">
                            <CloudFog className="h-3 w-3 shrink-0" />
                            <span>Dense Fog</span>
                          </span>
                        ) : destruction.rainIntensity > 0.15 ? (
                          <span className="inline-flex items-center gap-1 text-sky-300">
                            <CloudRain className="h-3 w-3 shrink-0" />
                            <span>Rain</span>
                          </span>
                        ) : null}
                        {destruction.activeFires > 0 && (
                          <span className="inline-flex items-center gap-1 font-medium text-orange-300">
                            <Flame className="h-3 w-3 shrink-0" />
                            <span className="font-mono-tabular">
                              {destruction.activeFires} Fires
                            </span>
                          </span>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* Minimap directly beneath Top-Left Card (Open World only) */}
          {!isMissionMode && !isHideoutMode && hudPanels.minimap && (
            <div className="col-start-1 row-start-2 hidden justify-self-start sm:block">
              <MinimapHUD telemetry={telemetry} onOpenMap={onOpenMap} />
            </div>
          )}

          {/* Top-Center: Boss Bar, Banners, Emergency Status & Active Enemy Target */}
          {hasCenterAlert && hudPanels.alerts && (
            <div
              className={`col-span-2 row-start-3 flex w-full flex-col items-center gap-1.5 justify-self-center sm:row-start-2 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:row-span-2 ${
                bossBar ? 'max-w-[380px]' : 'max-w-[280px]'
              }`}
            >
              {bossBar && (
                <div
                  aria-label={`${bossBar.label} boss health`}
                  className="w-full rounded-lg border border-sky-400/55 bg-[#050c18]/92 px-3.5 py-2 shadow-[0_0_26px_rgba(56,189,248,0.28)]"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-xs font-extrabold tracking-[0.26em] text-sky-300 uppercase sm:text-sm">
                      {bossBar.label}
                    </span>
                    <span className="font-mono-tabular text-[11px] font-semibold text-slate-200">
                      {Math.round(bossBar.health)} / {bossBar.maxHealth}
                      {bossBar.phaseText ? ` · ${bossBar.phaseText}` : ''}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-sm border border-sky-300/25 bg-slate-900">
                    <div
                      className="h-full origin-left bg-gradient-to-r from-blue-600 via-sky-400 to-cyan-300 transition-transform duration-100"
                      style={{
                        transform: `scaleX(${Math.max(
                          0,
                          Math.min(1, bossBar.health / Math.max(1, bossBar.maxHealth)),
                        )})`,
                      }}
                    />
                  </div>
                </div>
              )}

              {world.recentBanner && (
                <div className="rounded-md border border-sky-400/50 bg-slate-950/94 px-3 py-1 text-center text-[11px] font-semibold tracking-wide text-sky-200 shadow-lg">
                  {world.recentBanner}
                </div>
              )}

              {telemetry.mission.missionAlert && (
                <div
                  className={`rounded-md border px-3.5 py-1.5 text-center font-display text-xs font-extrabold tracking-[0.18em] uppercase shadow-lg ${
                    telemetry.mission.missionAlert.includes('hurt')
                      ? 'border-rose-400/80 bg-slate-950/96 text-rose-300'
                      : 'border-sky-300/80 bg-slate-950/96 text-sky-200'
                  }`}
                >
                  {telemetry.mission.missionAlert}
                </div>
              )}

              {telemetry.mission.perfectCounterBanner && (
                <div className="rounded-md border border-teal-300 bg-slate-950/95 px-4 py-1.5 text-center font-display text-sm font-black tracking-[0.26em] text-teal-200 uppercase shadow-[0_0_28px_rgba(94,234,212,0.55)]">
                  PERFECT COUNTER
                </div>
              )}

              {telemetry.mission.hazardWarning && (
                <div className="rounded-md border border-amber-400 bg-rose-950/90 px-3.5 py-1 text-center font-mono-tabular text-[11px] font-bold tracking-[0.16em] text-amber-200 uppercase shadow-lg">
                  {telemetry.mission.hazardWarning}
                </div>
              )}

              {telemetry.mission.counterPhaseHint && !isCutscene && (
                <div className="max-w-[440px] rounded-md border border-violet-400/75 bg-[#120722]/94 px-3.5 py-1.5 text-center font-mono-tabular text-[10px] font-bold tracking-wider text-violet-100 uppercase shadow-lg">
                  COUNTER · {telemetry.mission.counterPhaseHint}
                </div>
              )}

              {telemetry.mission.bossReactionLine && !isCutscene && (
                <div className="max-w-[520px] rounded-md border border-amber-300/60 bg-slate-950/94 px-4 py-1.5 text-center text-xs font-medium italic text-amber-100 shadow-lg">
                  {telemetry.mission.bossReactionLine}
                </div>
              )}

              {telemetry.mission.genesisDashboardText && (
                <div className="max-w-[460px] rounded-md border border-sky-400/75 bg-[#05121d]/95 px-4 py-2 text-center shadow-[0_0_24px_rgba(56,189,248,0.28)]">
                  <div className="font-mono-tabular text-[9px] font-bold tracking-[0.26em] text-sky-300 uppercase">
                    DASHBOARD // GENESIS
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-sky-50">
                    {telemetry.mission.genesisDashboardText}
                  </div>
                </div>
              )}

              {telemetry.mission.foreshadowText && (
                <div className="max-w-[520px] rounded-md border border-cyan-400/60 bg-[#06131c]/95 px-4 py-2 text-center font-mono-tabular text-[11px] font-semibold text-cyan-100 shadow-xl">
                  {telemetry.mission.foreshadowText}
                </div>
              )}

              {telemetry.mission.cryoCarPrompt && !isCutscene && (
                <div className="max-w-[460px] rounded-md border border-slate-300/55 bg-slate-950/92 px-3.5 py-1.5 text-center font-mono-tabular text-[10px] font-bold tracking-wider text-slate-100 uppercase shadow-lg">
                  {telemetry.mission.cryoCarPrompt}
                </div>
              )}

              {telemetry.mission.blinkScarTutorial && (
                <div className="max-w-[360px] rounded-lg border border-teal-400 bg-[#051218]/96 px-4 py-3 text-center shadow-[0_0_32px_rgba(20,184,166,0.5)]">
                  <div className="font-display text-xs font-extrabold tracking-[0.2em] text-teal-300 uppercase">
                    BLINK SCAR
                  </div>
                  <p className="mt-1 text-xs leading-snug text-slate-100">
                    Emily is about to appear here. Dodge, or hit her the moment she arrives.
                  </p>
                  <div className="mt-2 font-mono-tabular text-[10px] text-teal-200/80 uppercase">
                    Shift: Flame Dash · Left Click: Perfect Counter · Enter: Resume
                  </div>
                </div>
              )}

              {!isCutscene &&
                telemetry.mission.trainCars &&
                telemetry.mission.trainCars.length > 0 && (
                  <div className="w-full max-w-[360px] rounded-lg border border-teal-400/50 bg-[#051018]/92 px-3 py-2 shadow-lg">
                    <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase">
                      <span className="text-teal-300">Vault Train · Rear → Front</span>
                      <span className="font-mono-tabular text-slate-200">
                        {Math.round((telemetry.mission.trainProgress ?? 0) * 100)}%
                      </span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-8 gap-1">
                      {telemetry.mission.trainCars.map((car) => (
                        <div
                          key={car.index}
                          className={`relative flex h-5 items-center justify-center rounded-xs border font-mono-tabular text-[9px] font-bold ${
                            car.playerHere
                              ? 'border-orange-300 bg-orange-500/40 text-white'
                              : car.emilyHere
                                ? 'border-teal-300 bg-teal-500/40 text-teal-100'
                                : car.cleared
                                  ? 'border-emerald-500/60 bg-emerald-600/35 text-emerald-200'
                                  : 'border-slate-600 bg-slate-800/85 text-slate-400'
                          }`}
                        >
                          {car.numberLabel}
                        </div>
                      ))}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[9px] text-slate-400">
                      <span className="text-orange-300">Orange: You</span>
                      <span className="text-teal-300">Teal: Emily</span>
                      <span>Car 01: Front</span>
                    </div>
                  </div>
                )}

              {!isCutscene &&
                telemetry.mission.towers &&
                telemetry.mission.towers.length > 0 && (
                  <div className="w-full max-w-[360px] rounded-lg border border-sky-400/45 bg-[#050c18]/92 px-3 py-2 shadow-lg">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="font-mono-tabular text-sky-200">
                        Civilians evacuated: {telemetry.mission.civiliansEvacuated ?? 0} /{' '}
                        {telemetry.mission.civiliansTotal ?? 200}
                      </span>
                      <span className="font-mono-tabular text-amber-300">
                        Score {telemetry.mission.missionScore ?? 10000}
                      </span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                      {telemetry.mission.towers.map((t) => (
                        <div key={t.id} className="min-w-0">
                          <div className="truncate font-mono-tabular text-[9px] font-semibold text-slate-300">
                            {t.label}
                          </div>
                          <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-xs bg-slate-800">
                            <div
                              className={`h-full origin-left transition-transform duration-75 ${
                                t.destroyed ? 'bg-slate-600' : 'bg-sky-400'
                              }`}
                              style={{
                                transform: `scaleX(${
                                  t.destroyed ? 0 : Math.max(0, t.health / Math.max(1, t.maxHealth))
                                })`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {telemetry.mission.rebirthUnlockBanner && (
                <div className="flex items-center gap-2 rounded-lg border border-orange-400 bg-slate-950/95 px-3.5 py-2 text-center text-xs font-bold tracking-wide text-orange-200 shadow-[0_0_28px_rgba(255,107,0,0.5)]">
                  <Flame className="h-4 w-4 shrink-0 text-orange-400" />
                  <span>
                    REBIRTH UNLOCKED: Fill the Ember gauge through combat &amp; rescues to rise automatically at 0 HP, or hold G to Ignite. Once per encounter.
                  </span>
                </div>
              )}

              {telemetry.mission.powerUnlockBanner && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-400 bg-slate-950/95 px-3.5 py-2 text-center font-display text-xs font-extrabold tracking-wider text-amber-200 uppercase shadow-[0_0_26px_rgba(251,191,36,0.45)]">
                  <Flame className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>{telemetry.mission.powerUnlockBanner}</span>
                </div>
              )}

              {telemetry.mission.cityTickerText && !isMissionMode && (
                <div className="rounded border border-amber-400/50 bg-[#050b14]/90 px-3 py-1 text-center font-mono-tabular text-[10px] font-bold tracking-[0.2em] text-amber-200 uppercase shadow-md">
                  {telemetry.mission.cityTickerText}
                </div>
              )}

              {telemetry.mission.openWorldUnlockBanner && (
                <div className="rounded-lg border border-cyan-400/80 bg-slate-950/95 px-4 py-1.5 text-center font-display text-xs font-extrabold tracking-[0.22em] text-cyan-200 uppercase shadow-[0_0_24px_rgba(34,211,238,0.38)]">
                  MERIDIAN CITY UNLOCKED
                </div>
              )}

              {(telemetry.mission.comingSoonBanner || act2.interludeComingSoon) && (
                <div className="rounded-lg border border-orange-400/80 bg-slate-950/95 px-4 py-1.5 text-center font-display text-xs font-extrabold tracking-[0.2em] text-orange-200 uppercase shadow-[0_0_24px_rgba(249,115,22,0.42)]">
                  {telemetry.mission.comingSoonBanner ?? 'ACT II MISSION LEADS · COMING SOON'}
                </div>
              )}

              {telemetry.mission.districtBanner && !isMissionMode && (
                <div
                  className="rounded-lg border bg-[#050b14]/94 px-4 py-1.5 text-center shadow-lg"
                  style={{ borderColor: `${telemetry.mission.districtBanner.colorHex}cc` }}
                >
                  <div
                    className="font-display text-xs font-extrabold tracking-[0.24em] uppercase"
                    style={{ color: telemetry.mission.districtBanner.colorHex }}
                  >
                    {telemetry.mission.districtBanner.name}
                  </div>
                  <div className="font-mono-tabular text-[9px] tracking-[0.2em] text-slate-300 uppercase">
                    {telemetry.mission.districtBanner.heroName}&apos;s Territory
                  </div>
                </div>
              )}

              {act2.flightChallenge.activeChallengeId && (
                <div className="pointer-events-auto w-full rounded-lg border border-yellow-400/70 bg-slate-950/92 px-3 py-2 text-center shadow-[0_0_22px_rgba(250,204,21,0.32)]">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-yellow-200">
                    <span className="truncate uppercase">
                      {act2.flightChallenge.activeTitle}
                    </span>
                    <span className="font-mono-tabular text-sm text-white">
                      {(act2.flightChallenge.elapsedMs / 1000).toFixed(2)}s
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-300">
                    <span className="font-mono-tabular text-cyan-300">
                      Rings {act2.flightChallenge.passedRings}/{act2.flightChallenge.totalRings}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-amber-300">
                      Gold {(act2.flightChallenge.goldMs / 1000).toFixed(0)}s
                    </span>
                    {onCancelFlightChallenge && (
                      <button
                        type="button"
                        onClick={onCancelFlightChallenge}
                        className="rounded border border-white/20 bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-slate-700"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              )}

              {act2.flightChallenge.resultBanner && (
                <div className="rounded-lg border border-amber-400/75 bg-slate-950/94 px-3.5 py-1.5 text-center text-xs font-bold text-amber-200 shadow-lg">
                  {act2.flightChallenge.resultBanner}
                </div>
              )}

              {act2.activeStreetEvent && (
                <div className="w-full rounded-lg border border-rose-400/60 bg-slate-950/90 px-3 py-1.5 text-left shadow-[0_0_20px_rgba(244,63,94,0.28)]">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="truncate text-rose-300 uppercase">
                      {act2.activeStreetEvent.title}
                    </span>
                    <span className="shrink-0 font-mono-tabular text-orange-300">
                      +{act2.activeStreetEvent.rewardEmbers} Kindling
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-slate-300">
                    <span className="truncate">{act2.activeStreetEvent.detail}</span>
                    <span className="shrink-0 font-mono-tabular text-amber-300">
                      {act2.activeStreetEvent.distanceMeters}m
                    </span>
                  </div>
                  {act2.activeStreetEvent.progress > 0 && (
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full origin-left bg-orange-400 transition-transform duration-75"
                        style={{ transform: `scaleX(${act2.activeStreetEvent.progress})` }}
                      />
                    </div>
                  )}
                </div>
              )}

              {telemetry.shops.courier && (
                <div className="w-full rounded-lg border border-amber-400/65 bg-slate-950/94 px-3 py-1.5 text-left shadow-lg">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="inline-flex min-w-0 items-center gap-1 truncate text-amber-300 uppercase">
                      <Package className="h-3 w-3 shrink-0" />
                      <span className="truncate">
                        {telemetry.shops.courier.targetShopName}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono-tabular text-white">
                      {telemetry.shops.courier.timeRemaining}s
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-slate-300">
                    <span className="font-mono-tabular text-sky-300">
                      {telemetry.shops.courier.distanceMeters}m away
                    </span>
                    <span className="font-mono-tabular text-emerald-300">
                      +${telemetry.shops.courier.rewardCredits} · +{telemetry.shops.courier.rewardEmbers}K
                    </span>
                  </div>
                </div>
              )}

              {telemetry.shops.holdUp && (
                <div className="w-full rounded-lg border border-rose-500/75 bg-slate-950/94 px-3 py-1.5 text-left shadow-lg">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="truncate text-rose-300 uppercase">
                      Hold-Up · {telemetry.shops.holdUp.shopName}
                    </span>
                    <span className="shrink-0 font-mono-tabular text-amber-300">
                      {telemetry.shops.holdUp.timeRemaining}s
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-slate-300">
                    <span className="truncate">{telemetry.shops.holdUp.district}</span>
                    <span className="shrink-0 font-mono-tabular text-emerald-300">
                      +${telemetry.shops.holdUp.rewardCredits} · 25% Off
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-slate-800">
                    <div
                      className="h-full origin-left bg-rose-500 transition-transform duration-75"
                      style={{
                        transform: `scaleX(${Math.max(
                          0,
                          Math.min(
                            1,
                            telemetry.shops.holdUp.suspectHealth /
                              Math.max(1, telemetry.shops.holdUp.suspectMaxHealth),
                          ),
                        )})`,
                      }}
                    />
                  </div>
                </div>
              )}

              {telemetry.mission.rebirthUnlocked && telemetry.mission.rebirthNotice && (
                <div className="flex items-center gap-1.5 rounded-md border border-orange-400/80 bg-slate-950/92 px-3 py-1 text-xs font-bold tracking-wider text-orange-300 uppercase shadow-[0_0_20px_rgba(255,123,0,0.45)]">
                  <Flame className="h-3.5 w-3.5 text-orange-400" />
                  <span>Phoenix Rebirth · Vitals Restored</span>
                </div>
              )}

              {telemetry.health <= 0 && !isMissionMode && (
                <div className="rounded-md border border-rose-500/80 bg-slate-950/92 px-3 py-1 text-xs font-semibold text-rose-300 shadow-lg">
                  Defeated · Respawning...
                </div>
              )}

              {telemetry.health > 0 &&
                (emergency.wantedLevel > 0 ||
                  emergency.activeFireTrucks > 0 ||
                  emergency.activeAmbulances > 0) && (
                  <div className="flex flex-wrap items-center justify-center gap-2 rounded-md border border-blue-400/45 bg-slate-950/94 px-3 py-1 text-[11px] shadow-lg">
                    {emergency.wantedLevel > 0 ? (
                      <div className="flex items-center gap-1.5">
                        <Siren className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                        <div
                          className="flex items-center gap-0.5"
                          aria-label={`Wanted level ${emergency.wantedLevel}`}
                        >
                          {[1, 2, 3, 4].map((star) => (
                            <span
                              key={star}
                              className={`inline-block h-2 w-2 rounded-xs ${
                                star <= emergency.wantedLevel
                                  ? star >= 3
                                    ? 'bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.85)]'
                                    : 'bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.8)]'
                                  : 'bg-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="font-semibold text-slate-100">
                          {emergency.alertLabel}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 font-semibold text-amber-200">
                        <Siren className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        <span>{emergency.alertLabel}</span>
                      </div>
                    )}
                    {(emergency.activePolice > 0 ||
                      emergency.activeFireTrucks > 0 ||
                      emergency.activeAmbulances > 0) && (
                      <div className="flex items-center gap-1.5 border-l border-white/15 pl-2 font-mono-tabular text-[10px] font-medium">
                        {emergency.activePolice > 0 && (
                          <span className="text-sky-300">
                            PD {emergency.activePolice}
                          </span>
                        )}
                        {emergency.activeFireTrucks > 0 && (
                          <span className="text-orange-300">
                            FD {emergency.activeFireTrucks}
                          </span>
                        )}
                        {emergency.activeAmbulances > 0 && (
                          <span className="text-emerald-300">
                            EMS {emergency.activeAmbulances}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

              {telemetry.health > 0 && combat.isTargeted && (
                <div className="flex items-center gap-1.5 rounded-md border border-rose-500/60 bg-slate-950/90 px-2.5 py-1 text-[11px] font-semibold text-rose-300 shadow-lg">
                  <AlertTriangle className="h-3 w-3 shrink-0 text-rose-400" />
                  <span>
                    Target Lock ({combat.attackerCount}) · Guard (G)
                  </span>
                </div>
              )}

              {telemetry.health > 0 && combat.isGuarding && (
                <div className="flex items-center gap-1.5 rounded-md border border-sky-400/70 bg-slate-950/90 px-2.5 py-1 text-[11px] font-semibold text-sky-300 shadow-lg">
                  <Shield className="h-3 w-3 shrink-0" />
                  <span>Kinetic Guard</span>
                </div>
              )}

              {activeTarget && (
                <div className="w-full max-w-[236px] rounded-lg border border-white/15 bg-slate-950/92 px-3 py-1.5 shadow-lg">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-semibold text-white">
                      {activeTarget.name}
                    </span>
                    <span className="font-mono-tabular text-[10px] font-medium text-amber-300">
                      {activeTarget.aiState}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-slate-800">
                    <div
                      className={`h-full origin-left transition-transform duration-75 ${
                        activeTarget.enemyClass === 'heavy'
                          ? 'bg-amber-500'
                          : activeTarget.enemyClass === 'elite'
                            ? 'bg-rose-500'
                            : 'bg-red-500'
                      }`}
                      style={{ transform: `scaleX(${targetHpPct / 100})` }}
                    />
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-300">
                    <span className="font-mono-tabular">
                      {Math.round(activeTarget.health)} / {activeTarget.maxHealth}
                    </span>
                    <span className="font-mono-tabular text-slate-400">
                      {activeTarget.distance.toFixed(0)} m
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Top-Right: Objective + Stat Panel + Compact F3 */}
          <div className="col-start-2 row-start-1 flex flex-col items-end gap-1.5 justify-self-end lg:col-start-3">
            {isMissionMode && hudPanels.vitals && <ObjectiveHUD mission={telemetry.mission} />}
            {!isCutscene && hudPanels.vitals && (
              <div className="pointer-events-auto w-[150px] rounded-lg border border-white/15 bg-slate-950/90 px-2.5 py-1.5 shadow-lg sm:w-[204px] sm:px-3 sm:py-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[10px] font-medium text-slate-400 sm:text-[11px]">
                  State
                </span>
                <span className="truncate font-mono-tabular text-[10px] font-semibold text-amber-400 sm:text-[11px]">
                  {telemetry.movementState}
                </span>
              </div>

              {/* Health Bar */}
              <div className="mt-1.5">
                <div className="flex items-center justify-between text-[10px] sm:text-[11px]">
                  <div className="flex items-center gap-1">
                    <span className="text-slate-300">Health</span>
                    {telemetry.mission.rebirthUnlocked && (
                      <span
                        title="Rebirth Unlocked: Rise once per encounter when health hits 0"
                        className="inline-flex items-center gap-0.5 rounded border border-orange-400/60 bg-orange-500/20 px-1 py-px text-[9px] font-bold text-orange-300"
                      >
                        <Flame className="h-2.5 w-2.5 text-orange-400" />
                      </span>
                    )}
                  </div>
                  <span
                    className={`font-mono-tabular font-semibold ${
                      healthPct <= 30 ? 'text-rose-400' : 'text-slate-200'
                    }`}
                  >
                    {Math.round(telemetry.health)}/{telemetry.maxHealth}
                  </span>
                </div>
                <div className="mt-0.5 flex h-1.5 w-full overflow-hidden rounded-sm bg-slate-950">
                  <div
                    className={`h-full overflow-hidden rounded-sm bg-slate-800 transition-all duration-200 ${
                      telemetry.ember?.burnoutActive ? 'w-3/4 border-r border-red-400/80' : 'w-full'
                    }`}
                  >
                    <div
                      className={`h-full origin-left transition-transform duration-150 ${
                        telemetry.ember?.burnoutActive
                          ? 'bg-orange-600'
                          : healthPct <= 30
                            ? 'bg-rose-500'
                            : 'bg-emerald-500'
                      }`}
                      style={{ transform: `scaleX(${healthPct / 100})` }}
                    />
                  </div>
                </div>
              </div>

              {/* Stamina Bar */}
              <div className="mt-1">
                <div className="flex items-center justify-between text-[10px] sm:text-[11px]">
                  <span className="text-slate-300">Stamina</span>
                  <span className="font-mono-tabular text-slate-200">
                    {Math.round(telemetry.stamina)}/{telemetry.maxStamina}
                  </span>
                </div>
                <div className="mt-0.5 h-1 w-full overflow-hidden rounded-sm bg-slate-800">
                  <div
                    className="h-full origin-left bg-amber-500 transition-transform duration-100"
                    style={{ transform: `scaleX(${staminaPct / 100})` }}
                  />
                </div>
              </div>

              {/* Energy Bar + Inline Permanent Energy Toggle */}
              <div className="mt-1">
                <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px]">
                  <div className="flex items-center gap-1">
                    <span className="font-medium text-sky-300">Energy</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        onTogglePermanentEnergy();
                        e.currentTarget.blur();
                      }}
                      aria-pressed={telemetry.permanentEnergy}
                      aria-label="Toggle Permanent Energy"
                      title="Toggle infinite supernatural energy"
                      className={`inline-flex items-center gap-0.5 rounded border px-1 py-px text-[9px] font-semibold transition-colors ${
                        telemetry.permanentEnergy
                          ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                          : 'border-white/15 bg-slate-900/80 text-slate-400 hover:border-white/30 hover:text-slate-200'
                      }`}
                    >
                      <InfinityIcon className="h-2.5 w-2.5 shrink-0" />
                      <span>{telemetry.permanentEnergy ? 'ON' : '∞'}</span>
                    </button>
                  </div>
                  <span
                    className={`font-mono-tabular font-semibold ${
                      telemetry.permanentEnergy ? 'text-amber-300' : 'text-sky-200'
                    }`}
                  >
                    {telemetry.permanentEnergy
                      ? `∞/${telemetry.maxEnergy}`
                      : `${Math.floor(telemetry.energy)}/${telemetry.maxEnergy}`}
                  </span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-sm bg-slate-800">
                  <div
                    className={`h-full origin-left transition-transform duration-75 ${
                      telemetry.permanentEnergy ? 'bg-amber-400' : 'bg-sky-400'
                    }`}
                    style={{ transform: `scaleX(${energyPct / 100})` }}
                  />
                </div>
              </div>

              {/* Speed & Elevation */}
              <div className="mt-1.5 flex items-center justify-between border-t border-white/10 pt-1 text-[10px] text-slate-300 sm:text-[11px]">
                <span>
                  <span className="text-slate-400">Spd </span>
                  <strong className="font-mono-tabular font-semibold text-white">
                    {telemetry.horizontalSpeed.toFixed(1)}
                  </strong>
                  <span className="hidden text-slate-400 sm:inline"> m/s</span>
                </span>
                <span>
                  <span className="text-slate-400">Alt </span>
                  <strong className="font-mono-tabular font-semibold text-white">
                    {telemetry.altitude.toFixed(0)}m
                  </strong>
                </span>
              </div>

              {/* Active Consumables & Portable Nano-Medkit */}
              {!isMissionMode && (
                <div className="mt-1 flex flex-wrap items-center justify-between gap-1 border-t border-white/10 pt-1 text-[10px]">
                  <button
                    type="button"
                    disabled={telemetry.shops.buffs.medkitCharges <= 0}
                    onClick={(e) => {
                      onUseMedkit?.();
                      e.currentTarget.blur();
                    }}
                    title="Use Nano-Medkit (N)"
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono-tabular font-semibold transition-colors ${
                      telemetry.shops.buffs.medkitCharges > 0
                        ? 'border-teal-400/55 bg-teal-500/15 text-teal-200 hover:bg-teal-500/25'
                        : 'cursor-not-allowed border-white/10 bg-slate-900 text-slate-500'
                    }`}
                  >
                    <HeartPulse className="h-2.5 w-2.5 shrink-0" />
                    <span>
                      N · {telemetry.shops.buffs.medkitCharges}/
                      {telemetry.shops.buffs.maxMedkitCharges}
                    </span>
                  </button>
                  <div className="flex items-center gap-1.5 font-mono-tabular text-[9px] font-semibold">
                    {telemetry.shops.buffs.vitalityRegenSec > 0 && (
                      <span className="text-emerald-300">
                        HP+{telemetry.shops.buffs.vitalityRegenSec}s
                      </span>
                    )}
                    {telemetry.shops.buffs.energySurgeSec > 0 && (
                      <span className="text-sky-300">
                        EN+{telemetry.shops.buffs.energySurgeSec}s
                      </span>
                    )}
                    {telemetry.shops.buffs.kineticBoostSec > 0 && (
                      <span className="text-orange-300">
                        ATK+{telemetry.shops.buffs.kineticBoostSec}s
                      </span>
                    )}
                  </div>
                </div>
              )}
              </div>
            )}

            {/* Small Corner Keycard Badge (Visible while carrying Hale's keycard) */}
            {telemetry.mission.hasKeycard && (
              <div
                aria-label="Keycard Acquired"
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400/70 bg-slate-950/90 px-2.5 py-1 text-[11px] font-bold tracking-wider text-emerald-300 uppercase shadow-[0_0_16px_rgba(52,211,153,0.35)]"
              >
                <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                <span>Keycard</span>
              </div>
            )}

            {/* Compact F3 Performance Panel directly beneath Top-Right Stat Panel */}
            {showPerfCounter && (
              <div className="mt-0.5 max-w-[240px]">
              <div
                aria-label="Performance metrics"
                className="inline-flex flex-wrap items-center justify-end gap-x-1.5 gap-y-0.5 rounded border border-white/12 bg-slate-950/85 px-2 py-0.5 font-mono-tabular text-[10px] text-slate-200 shadow-md"
              >
                <span
                  className={
                    telemetry.perf.fps >= 50
                      ? 'font-semibold text-emerald-400'
                      : telemetry.perf.fps >= 30
                        ? 'font-semibold text-amber-300'
                        : 'font-semibold text-rose-400'
                  }
                >
                  {telemetry.perf.fps} FPS
                </span>
                <span className="text-slate-600">·</span>
                <span>{telemetry.perf.frameTimeMs.toFixed(1)}ms</span>
                {telemetry.perf.peakFrameTimeMs !== undefined &&
                  telemetry.perf.peakFrameTimeMs > telemetry.perf.frameTimeMs + 4 && (
                    <span className="hidden text-amber-300/90 md:inline">
                      (pk {telemetry.perf.peakFrameTimeMs.toFixed(0)})
                    </span>
                  )}
                <span className="hidden text-slate-600 sm:inline">·</span>
                <span className="hidden text-slate-400 sm:inline">
                  {telemetry.perf.drawCalls}dc
                </span>
                {telemetry.perf.triangles !== undefined && (
                  <>
                    <span className="hidden text-slate-600 sm:inline">·</span>
                    <span className="hidden text-slate-400 sm:inline">
                      {telemetry.perf.triangles >= 1000
                        ? `${(telemetry.perf.triangles / 1000).toFixed(telemetry.perf.triangles >= 10000 ? 0 : 1)}k`
                        : telemetry.perf.triangles}
                      △
                    </span>
                  </>
                )}
                {(telemetry.perf.heapUsedMb !== undefined ||
                  telemetry.perf.geometries !== undefined) && (
                  <>
                    <span className="hidden text-slate-600 md:inline">·</span>
                    <span className="hidden text-slate-400 md:inline">
                      {telemetry.perf.heapUsedMb !== undefined
                        ? `${Math.round(telemetry.perf.heapUsedMb)}MB`
                        : ''}
                      {telemetry.perf.heapUsedMb !== undefined &&
                      telemetry.perf.geometries !== undefined
                        ? ' '
                        : ''}
                      {telemetry.perf.geometries !== undefined
                        ? `g${telemetry.perf.geometries}/t${telemetry.perf.textures ?? 0}`
                        : ''}
                    </span>
                  </>
                )}
                {telemetry.perf.loadedChunkCount !== undefined && (
                  <>
                    <span className="hidden text-slate-600 sm:inline">·</span>
                    <span className="hidden text-slate-400 sm:inline">
                      {telemetry.perf.loadedChunkCount}c
                    </span>
                  </>
                )}
                {telemetry.perf.skywayColliders !== undefined && (
                  <>
                    <span className="hidden text-slate-600 sm:inline">·</span>
                    <span className="hidden text-cyan-300/90 sm:inline">
                      SKY {telemetry.perf.skywayActiveVehicles ?? 0}v/{telemetry.perf.skywayColliders}c
                    </span>
                  </>
                )}
                {telemetry.perf.worldColliderCount !== undefined && (
                  <>
                    <span className="hidden text-slate-600 sm:inline">·</span>
                    <span className="hidden text-slate-400 sm:inline">
                      {telemetry.perf.worldColliderCount}col
                    </span>
                  </>
                )}
                <span className="text-slate-600">·</span>
                <span className="text-sky-300 uppercase">
                  {telemetry.perf.resolvedQuality === 'ultra_low'
                    ? 'LITE'
                    : telemetry.perf.resolvedQuality}
                </span>
                {telemetry.perf.effectivePixelRatio !== undefined && (
                  <>
                    <span className="hidden text-slate-600 sm:inline">·</span>
                    <span className="hidden text-slate-400 sm:inline">
                      {telemetry.perf.effectivePixelRatio.toFixed(2)}x
                    </span>
                  </>
                )}
                {telemetry.perf.shadowsEnabled === false && (
                  <>
                    <span className="hidden text-slate-600 sm:inline">·</span>
                    <span className="hidden text-amber-300 sm:inline">NO-SHD</span>
                  </>
                )}
                <span className="text-slate-500">F3</span>
              </div>
              {telemetry.mission.stratosphere && (
                <div className="mt-0.5 rounded border border-indigo-400/25 bg-slate-950/88 px-2 py-0.5 font-mono-tabular text-[9px] text-indigo-200/90">
                  STRAT {telemetry.mission.stratosphere.memoryMb.toFixed(0)}MB (pk{' '}
                  {telemetry.mission.stratosphere.peakMemoryMb.toFixed(0)}MB) ·{' '}
                  {telemetry.mission.stratosphere.climbsCompleted} climbs ·{' '}
                  {Math.round(telemetry.mission.stratosphere.altitudeMeters)}m
                </div>
              )}
              </div>
            )}
          </div>
        </div>

        {/* Center Reticle + Context-Only Aim Hints */}
        {showReticle && hudPanels.reticle && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
          >
            <div className="relative flex h-16 w-16 items-center justify-center">
              {(() => {
                const sg = telemetry.sungaze;
                if (!sg) return null;
                const shouldShowArc =
                  sg.heat > 0.5 ||
                  sg.overheated ||
                  sg.activeForm !== 'none' ||
                  sg.burnoutShrunk ||
                  sg.daybreakCooldownSec > 0.1 ||
                  sg.showDebugValues;
                if (!shouldShowArc) return null;

                const r = 21;
                const circ = 2 * Math.PI * r;
                // Full arc spans 240 deg (2/3 of circle), Burnout shrinks max arc by 25%
                const fullSpanFrac = 240 / 360;
                const capRatio =
                  sg.baseMaxHeat > 0 ? Math.min(1, sg.maxHeat / sg.baseMaxHeat) : 1;
                const maxArcLen = circ * fullSpanFrac * capRatio;
                const heatFrac =
                  sg.maxHeat > 0 ? Math.max(0, Math.min(1, sg.heat / sg.maxHeat)) : 0;
                const fillLen = maxArcLen * heatFrac;
                // Center bottom gap cleanly: start at 150deg; during Burnout shift slightly to stay centered
                const baseStartDeg = 150 + (1 - capRatio) * 120;
                const strokeColor = sg.overheated
                  ? '#ef4444'
                  : sg.activeForm === 'daybreak' || sg.activeForm === 'charging_daybreak'
                    ? '#fff3c4'
                    : heatFrac > 0.78
                      ? '#f97316'
                      : '#fb923c';

                const cdR = 26;
                const cdCirc = 2 * Math.PI * cdR;
                const cdSpan = cdCirc * (120 / 360);
                const dbCharge = Math.max(0, Math.min(1, sg.daybreakChargeProgress));
                const dbCdFrac =
                  sg.daybreakMaxCooldownSec > 0
                    ? Math.max(0, Math.min(1, sg.daybreakCooldownSec / sg.daybreakMaxCooldownSec))
                    : 0;

                return (
                  <svg
                    viewBox="0 0 64 64"
                    className={`pointer-events-none absolute inset-0 h-16 w-16 ${
                      sg.overheated ? 'animate-pulse' : ''
                    }`}
                  >
                    {/* Heat Track */}
                    <circle
                      cx="32"
                      cy="32"
                      r={r}
                      fill="none"
                      stroke={sg.burnoutShrunk ? 'rgba(239,68,68,0.35)' : 'rgba(255,255,255,0.18)'}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={`${maxArcLen} ${circ}`}
                      transform={`rotate(${baseStartDeg} 32 32)`}
                    />
                    {/* Heat Fill */}
                    {(heatFrac > 0.005 || sg.overheated) && (
                      <circle
                        cx="32"
                        cy="32"
                        r={r}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeDasharray={`${sg.overheated ? maxArcLen : fillLen} ${circ}`}
                        transform={`rotate(${baseStartDeg} 32 32)`}
                      />
                    )}
                    {/* Daybreak Charge Outer Top Arc */}
                    {sg.activeForm === 'charging_daybreak' && dbCharge > 0.01 && (
                      <circle
                        cx="32"
                        cy="32"
                        r={cdR}
                        fill="none"
                        stroke="#fff8dc"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray={`${cdSpan * dbCharge} ${cdCirc}`}
                        transform="rotate(210 32 32)"
                      />
                    )}
                    {/* Daybreak Cooldown Outer Bottom Tick */}
                    {dbCdFrac > 0.005 && sg.activeForm !== 'charging_daybreak' && (
                      <circle
                        cx="32"
                        cy="32"
                        r={cdR}
                        fill="none"
                        stroke="rgba(253,224,71,0.55)"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeDasharray={`${cdCirc * (72 / 360) * dbCdFrac} ${cdCirc}`}
                        transform="rotate(54 32 32)"
                      />
                    )}
                  </svg>
                );
              })()}
              <div
                className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                  telemetry.sungaze?.overheated
                    ? 'border-red-400/90'
                    : telemetry.sungaze?.activeForm === 'charging_daybreak'
                      ? 'border-yellow-200/90'
                      : telemetry.selectedAbility === 'fire'
                        ? 'border-orange-300/60'
                        : telemetry.selectedAbility === 'lightning'
                          ? 'border-sky-300/60'
                          : telemetry.selectedAbility === 'telekinesis'
                            ? 'border-cyan-300/65'
                            : 'border-white/45'
                }`}
              >
                <div
                  className={`h-1.5 w-1.5 rounded-full ${
                    telemetry.sungaze?.overheated
                      ? 'bg-red-400'
                      : telemetry.sungaze?.activeForm === 'charging_daybreak'
                        ? 'bg-yellow-100'
                        : telemetry.selectedAbility === 'fire'
                          ? 'bg-orange-400'
                          : telemetry.selectedAbility === 'lightning'
                            ? 'bg-sky-300'
                            : telemetry.selectedAbility === 'telekinesis'
                              ? 'bg-cyan-300'
                              : 'bg-white'
                  }`}
                />
              </div>
            </div>
            {telemetry.sungaze?.beamCutOffActive && (
              <div className="mt-0.5 rounded border border-amber-400/75 bg-slate-950/92 px-2 py-0.5 font-mono-tabular text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                BEAM CUT OFF
              </div>
            )}
            {telemetry.sungaze?.overheated && (
              <div className="mt-0.5 rounded border border-red-500/75 bg-slate-950/92 px-2 py-0.5 font-mono-tabular text-[10px] font-bold tracking-wider text-red-300 uppercase">
                OVERHEAT {telemetry.sungaze.overheatRemainingSec.toFixed(1)}s
              </div>
            )}
            {telemetry.sungaze?.daybreakBlockedReason && (
              <div className="mt-0.5 rounded border border-orange-400/70 bg-slate-950/92 px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-orange-200 uppercase">
                {telemetry.sungaze.daybreakBlockedReason}
              </div>
            )}
            {telemetry.sungaze?.showDebugValues && (
              <div className="mt-0.5 rounded border border-cyan-400/50 bg-slate-950/92 px-2 py-0.5 font-mono-tabular text-[9px] text-cyan-200">
                HEAT {telemetry.sungaze.heat.toFixed(1)}/{telemetry.sungaze.maxHeat.toFixed(0)} · DB{' '}
                {telemetry.sungaze.daybreakCooldownSec.toFixed(1)}s · {telemetry.sungaze.activeForm}
              </div>
            )}
            {telemetry.mission.stratosphere &&
              (telemetry.mission.stratosphere.thinAirActive ||
                telemetry.mission.stratosphere.showAirDebug ||
                telemetry.mission.stratosphere.softCeilingActive) && (() => {
                const st = telemetry.mission.stratosphere;
                const pct = Math.max(0, Math.min(100, st.airRatio * 100));
                return (
                  <div className="mt-1.5 flex flex-col items-center gap-0.5">
                    <div className="w-28 rounded border border-sky-300/45 bg-slate-950/90 px-1.5 py-1">
                      <div className="flex items-center justify-between font-mono-tabular text-[8px] font-bold tracking-wider text-sky-200 uppercase">
                        <span>Thin Air</span>
                        <span>{Math.round(pct)}%</span>
                      </div>
                      <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full transition-all duration-100 ${
                            pct < 25
                              ? 'bg-rose-400'
                              : pct < 55
                                ? 'bg-amber-300'
                                : 'bg-sky-300'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    {st.softCeilingActive && (
                      <div className="rounded border border-indigo-300/50 bg-slate-950/92 px-1.5 py-0.5 font-mono-tabular text-[8px] font-bold tracking-wider text-indigo-200 uppercase">
                        Atmosphere Ceiling · {Math.round(st.altitudeMeters)}m
                      </div>
                    )}
                    {st.showAirDebug && (
                      <div className="rounded border border-cyan-400/50 bg-slate-950/92 px-1.5 py-0.5 font-mono-tabular text-[8px] text-cyan-200">
                        AIR {st.air.toFixed(1)}/{st.maxAir.toFixed(0)} · ALT {Math.round(st.altitudeMeters)}m · PULL {(st.softCeilingPullRatio * 100).toFixed(0)}%
                      </div>
                    )}
                  </div>
                );
              })()}
            {telemetry.bay && (telemetry.bay.inWater || telemetry.bay.patrolDetectRatio > 0.02 || telemetry.bay.nearLighthouseLamp) && (() => {
              const bay = telemetry.bay;
              const pct = Math.max(0, Math.min(100, bay.breathRatio * 100));
              const detPct = Math.max(0, Math.min(100, bay.patrolDetectRatio * 100));
              return (
                <div className="mt-1.5 flex flex-col items-center gap-0.5">
                  {bay.submerged && (
                    <div
                      className="pointer-events-none fixed inset-0 z-0 bg-cyan-950/32"
                      aria-hidden="true"
                    />
                  )}
                  {bay.sonarPingFlash > 0.05 && (
                    <div
                      className="pointer-events-none fixed inset-0 z-0 border-4 border-cyan-300/60"
                      style={{ opacity: bay.sonarPingFlash * 0.7 }}
                      aria-hidden="true"
                    />
                  )}
                  {(bay.submerged || pct < 99.5) && (
                    <div className="w-28 rounded border border-cyan-300/45 bg-slate-950/90 px-1.5 py-1">
                      <div className="flex items-center justify-between font-mono-tabular text-[8px] font-bold tracking-wider text-cyan-200 uppercase">
                        <span>{bay.gasping ? 'GASP' : 'Breath'}</span>
                        <span>{bay.infiniteBreath ? '∞' : `${Math.round(pct)}%`}</span>
                      </div>
                      <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full transition-all duration-100 ${
                            pct < 25
                              ? 'bg-rose-400'
                              : pct < 55
                                ? 'bg-amber-300'
                                : 'bg-cyan-300'
                          }`}
                          style={{ width: `${bay.infiniteBreath ? 100 : pct}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {bay.hideSpotKind && (
                    <div className="rounded border border-emerald-400/50 bg-slate-950/90 px-1.5 py-0.5 font-mono-tabular text-[8px] font-bold tracking-wider text-emerald-200 uppercase">
                      Hidden · {bay.hideSpotKind}
                    </div>
                  )}
                  {bay.fireFizzledFlash && (
                    <div className="rounded border border-sky-300/45 bg-slate-950/90 px-1.5 py-0.5 font-mono-tabular text-[8px] font-bold tracking-wider text-sky-200 uppercase">
                      Fire Fizzled Underwater
                    </div>
                  )}
                  {bay.nearestDiveSiteLabel && (
                    <div className="rounded border border-amber-300/45 bg-slate-950/90 px-1.5 py-0.5 font-mono-tabular text-[8px] text-amber-200">
                      {bay.nearestDiveSiteLabel}
                    </div>
                  )}
                  {detPct > 2 && (
                    <div className="w-28 rounded border border-rose-400/60 bg-slate-950/92 px-1.5 py-1">
                      <div className="flex items-center justify-between font-mono-tabular text-[8px] font-bold tracking-wider text-rose-200 uppercase">
                        <span>{bay.patrolAlertState}</span>
                        <span>{Math.round(detPct)}%</span>
                      </div>
                      <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-rose-400 transition-all duration-100"
                          style={{ width: `${detPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {bay.nearLighthouseLamp && (
                    <div className="rounded border border-amber-300/70 bg-slate-950/92 px-2 py-0.5 font-mono-tabular text-[9px] font-bold tracking-wider text-amber-200 uppercase">
                      [E] {bay.lighthouseLit ? 'Extinguish' : 'Relight'} Lighthouse
                    </div>
                  )}
                </div>
              );
            })()}
            {telemetry.mission.showIgnitePrompt && (
              <div className="mt-2 rounded border border-amber-400 bg-slate-950/95 px-3 py-1 font-display text-xs font-extrabold tracking-[0.22em] text-amber-300 uppercase shadow-lg">
                HOLD G: IGNITE
              </div>
            )}
            {telemetry.mission.spareSprintTimer && (
              <div className="mt-3 flex flex-col items-center">
                <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-slate-950/88">
                  <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke="rgba(255,255,255,0.16)"
                      strokeWidth="5"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke="#facc15"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={163.36}
                      strokeDashoffset={
                        163.36 *
                        (1 -
                          Math.max(
                            0,
                            Math.min(
                              1,
                              telemetry.mission.spareSprintTimer.remaining /
                                Math.max(0.01, telemetry.mission.spareSprintTimer.max),
                            ),
                          ))
                      }
                    />
                  </svg>
                  <span className="absolute font-mono-tabular text-sm font-extrabold text-amber-300">
                    {telemetry.mission.spareSprintTimer.remaining.toFixed(1)}
                  </span>
                </div>
                <span className="mt-1 rounded bg-slate-950/90 px-2 py-0.5 font-mono-tabular text-[10px] font-bold tracking-widest text-amber-200 uppercase">
                  RACE TO SOLID GROUND
                </span>
              </div>
            )}
            {telemetry.mission.bridgeHazardText && (
              <div className="mt-1.5 rounded border border-amber-400/80 bg-slate-950/92 px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                {telemetry.mission.bridgeHazardText}
              </div>
            )}
            {telemetry.telekinesisTarget && (
              <div className="mt-3.5 rounded-md border border-white/15 bg-slate-950/90 px-2.5 py-1 text-[11px] whitespace-nowrap text-slate-100 shadow-lg">
                <span className="font-semibold text-sky-300">
                  {telemetry.telekinesisTarget.name}
                </span>
                <span className="mx-1.5 text-slate-600">·</span>
                {telemetry.telekinesisTarget.isHeld ? (
                  <span className="font-medium text-amber-300">
                    LMB Throw · Hold E Pin · RMB Drop
                  </span>
                ) : (
                  <span
                    className={
                      telemetry.telekinesisTarget.canAfford
                        ? 'font-medium text-sky-200'
                        : 'font-medium text-rose-400'
                    }
                  >
                    RMB Grab
                  </span>
                )}
              </div>
            )}
            {telemetry.flightFlash && (
              <div className="mt-2.5 rounded-md border border-sky-400/35 bg-slate-950/90 px-2.5 py-1 text-[11px] whitespace-nowrap text-slate-100 shadow-lg">
                <span className="font-semibold text-amber-300">
                  LMB
                </span>
                <span className="mx-1.5 text-slate-600">·</span>
                <span className="font-medium text-sky-200">
                  Flash {telemetry.flightFlash.targetDistance}m
                </span>
                <span className="mx-1.5 text-slate-600">·</span>
                {telemetry.flightFlash.cooldownRemaining > 0 ? (
                  <span className="font-mono-tabular text-amber-300">
                    {telemetry.flightFlash.cooldownRemaining.toFixed(1)}s
                  </span>
                ) : telemetry.flightFlash.canAfford ? (
                  <span className="font-medium text-sky-300">
                    {telemetry.flightFlash.energyCost} Energy
                  </span>
                ) : (
                  <span className="font-medium text-rose-400">Low Energy</span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Heat Sight Cheap Thermal Overlay & Projected Markers */}
        {telemetry.combat.heatSightActive && !isCutscene && (
          <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at center, rgba(255,110,20,0.08) 0%, rgba(160,35,0,0.24) 70%, rgba(45,8,0,0.42) 100%)',
              }}
            />
            <div className="absolute top-3 left-1/2 -translate-x-1/2 rounded border border-orange-400/70 bg-black/75 px-3 py-0.5 font-mono-tabular text-[10px] font-bold tracking-[0.2em] text-orange-300 uppercase">
              HEAT SIGHT ACTIVE · [V] OFF
            </div>
            {telemetry.combat.heatSightMarkers?.map((m) => (
              <div
                key={m.id}
                style={{ left: `${m.screenX}%`, top: `${m.screenY}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
              >
                <div
                  className={`h-4 w-4 rotate-45 border-2 ${
                    m.kind === 'danger_person'
                      ? 'border-amber-300 bg-amber-400/35'
                      : m.kind === 'hidden_enemy'
                        ? 'border-yellow-300 bg-red-500/40'
                        : 'border-orange-400 bg-orange-500/30'
                  }`}
                />
                {m.label && (
                  <div className="mt-1 whitespace-nowrap rounded bg-black/75 px-1 text-[9px] font-bold text-orange-200 uppercase">
                    {m.label}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Guard Burn Perfect Parry Flash */}
        {(telemetry.combat.parryFlash ?? 0) > 0.02 && (
          <div
            className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center"
            style={{
              backgroundColor: `rgba(255, 165, 30, ${(telemetry.combat.parryFlash ?? 0) * 0.22})`,
            }}
          >
            <span className="font-display text-lg font-extrabold tracking-[0.22em] text-amber-200 uppercase drop-shadow-[0_0_16px_rgba(255,140,0,0.95)]">
              GUARD BURN PARRY
            </span>
          </div>
        )}

        {/* Starting Kit Compact Status Cues (Blaze Fist, Spark Charge, Combo Window, Dive Charge, Held Enemy) */}
        {!isCutscene && (
          <div className="pointer-events-none fixed bottom-24 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1.5">
            {telemetry.combat.comboWindowActive && (
              <div className="rounded border border-orange-400 bg-orange-950/90 px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold tracking-wider text-orange-200 uppercase shadow-[0_0_18px_rgba(255,115,0,0.7)]">
                LMB NOW · HIT {(telemetry.combat.comboCount ?? 3) + 1}/5
              </div>
            )}
            {telemetry.combat.diveCharged && (
              <div className="rounded border border-amber-400 bg-amber-950/90 px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold tracking-wider text-amber-200 uppercase shadow-[0_0_16px_rgba(255,170,0,0.65)]">
                DIVE CHARGED · NEXT BLAZE FIST / QUAKE BOOSTED
              </div>
            )}
            {(telemetry.combat.blazeFistCharge ?? 0) > 0.05 && (
              <div className="w-40 overflow-hidden rounded border border-orange-400/80 bg-black/80 p-0.5">
                <div className="mb-0.5 text-center font-mono-tabular text-[9px] font-bold text-orange-300 uppercase">
                  Blaze Fist
                </div>
                <div className="h-1.5 w-full rounded bg-slate-800">
                  <div
                    className="h-full rounded bg-gradient-to-r from-orange-500 to-amber-300"
                    style={{ width: `${Math.round((telemetry.combat.blazeFistCharge ?? 0) * 100)}%` }}
                  />
                </div>
              </div>
            )}
            {(telemetry.combat.sparkCharge ?? 0) > 0.05 && (
              <div className="w-36 overflow-hidden rounded border border-amber-400/80 bg-black/80 p-0.5">
                <div className="mb-0.5 text-center font-mono-tabular text-[9px] font-bold text-amber-300 uppercase">
                  Spark Burst
                </div>
                <div className="h-1.5 w-full rounded bg-slate-800">
                  <div
                    className="h-full rounded bg-orange-400"
                    style={{ width: `${Math.round((telemetry.combat.sparkCharge ?? 0) * 100)}%` }}
                  />
                </div>
              </div>
            )}
            {telemetry.combat.grabbedLabel && (
              <div className="rounded border border-orange-400/75 bg-slate-950/92 px-3 py-1 font-mono-tabular text-[10px] font-bold text-orange-200 uppercase">
                Holding: {telemetry.combat.grabbedLabel} · LMB Throw
                {telemetry.combat.isHoldingEnemy ? ' · Hold E Pin' : ''} · RMB Drop
              </div>
            )}
          </div>
        )}

        {/* Bottom HUD: Contextual Hints (Only When Needed) + Slim Ability Bar + ? Controls Button */}
        <div
          className={`flex flex-col items-center gap-1.5 ${
            showTouchControls ? 'pb-14 sm:pb-16' : ''
          }`}
        >
          {telemetry.transit.activeRide && (
            <div className="rounded-md border border-sky-400/50 bg-slate-950/94 px-3 py-1.5 text-[11px] text-slate-100 shadow-lg">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="font-semibold text-sky-300">
                  {telemetry.transit.activeRide.label}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-medium text-amber-300">
                  Next: {telemetry.transit.activeRide.nextStop}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-tabular text-slate-300">
                  {Math.round(telemetry.transit.activeRide.speedMs * 3.6)} km/h
                </span>
                {!showTouchControls && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-300">
                      <kbd className="rounded border border-white/20 bg-slate-800 px-1 py-px font-mono-tabular text-[10px] text-white">
                        C
                      </kbd>{' '}
                      View ·{' '}
                      <kbd className="rounded border border-white/20 bg-slate-800 px-1 py-px font-mono-tabular text-[10px] text-white">
                        E
                      </kbd>{' '}
                      Exit
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          {telemetry.mission.pullUpPrompt && (
            <div className="rounded-md border border-orange-400/80 bg-[#070f1d]/94 px-3.5 py-1.5 text-center shadow-[0_0_24px_rgba(255,107,0,0.4)]">
              <div className="font-display text-xs font-extrabold tracking-wider text-orange-300 uppercase">
                Press SPACE to Pull Up into Flight
              </div>
            </div>
          )}

          {telemetry.mission.billboardBreakPrompt && (
            <div className="rounded-md border border-orange-400/80 bg-[#070f1d]/94 px-3.5 py-1.5 text-center shadow-[0_0_24px_rgba(255,107,0,0.4)]">
              <div className="font-display text-xs font-extrabold tracking-wider text-orange-300 uppercase">
                Attack (LMB or hold LMB Blaze Fist) to Break Out!
              </div>
            </div>
          )}

          {contextualHint && (
            <div className="max-w-[92vw] rounded-md border border-cyan-400/55 bg-[#060d18]/94 px-3 py-1.5 text-center shadow-lg">
              <div className="text-xs font-semibold text-cyan-200">
                {contextualHint}
              </div>
              {contextualSublabel && (
                <div className="mt-0.5 text-[10px] font-medium text-slate-300">
                  {contextualSublabel}
                </div>
              )}
              {telemetry.mission.holdInteractProgress && (
                <div className="mt-1.5 h-1.5 w-36 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full origin-left bg-purple-400 transition-transform duration-75"
                    style={{
                      transform: `scaleX(${telemetry.mission.holdInteractProgress.progress})`,
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {!isCutscene && telemetry.mission.beatPulse !== undefined && (
            <div className="pointer-events-none mb-1 flex items-center gap-2 rounded-md border border-sky-400/45 bg-[#050c18]/90 px-3 py-1 shadow-lg">
              <span className="font-mono-tabular text-[10px] font-semibold tracking-[0.22em] text-sky-200 uppercase">
                BEAT
              </span>
              <div className="flex items-center gap-1">
                {[0, 1, 2, 3].map((dot) => {
                  const activeBeat = (telemetry.mission.beatIndex ?? 0) % 4 === dot;
                  const p = activeBeat ? telemetry.mission.beatPulse ?? 0 : 0;
                  return (
                    <span
                      key={dot}
                      className="inline-block h-2.5 w-2.5 rounded-full border border-sky-300/60"
                      style={{
                        backgroundColor: activeBeat
                          ? `rgba(186, 230, 253, ${(0.35 + p * 0.65).toFixed(2)})`
                          : 'rgba(15, 23, 42, 0.9)',
                        transform: `scale(${(1 + p * 0.45).toFixed(2)})`,
                      }}
                    />
                  );
                })}
              </div>
              <span className="font-mono-tabular text-[10px] text-sky-300/80">
                120 BPM
              </span>
            </div>
          )}

          {!isCutscene && telemetry.ember && hudPanels.bottomBars && (
            <EmberGaugeHUD ember={telemetry.ember} />
          )}

          {telemetry.ember && (
            <LoadoutQuickWheel
              open={telemetry.ember.quickWheelOpen}
              selectedSlot={telemetry.ember.quickWheelSelectedSlot}
              slots={telemetry.heroPowers}
              allPowers={telemetry.allHeroPowers ?? telemetry.heroPowers}
              onSelectSlot={() => {}}
              onAssignPower={(slotIdx, powerId) => onAssignLoadoutSlot?.(slotIdx, powerId)}
            />
          )}

          {!isCutscene &&
            !showTouchControls &&
            (telemetry.mission.mode === 'open_world' ||
              telemetry.mission.mode === 'training_yard' ||
              telemetry.mission.mode === 'hales_hideout' ||
              telemetry.mission.mode === 'mission3_part_b' ||
              telemetry.mission.mode === 'mission4_part_a' ||
              telemetry.mission.mode === 'mission4_part_b' ||
              telemetry.mission.mode === 'mission5_part_a' ||
              telemetry.mission.mode === 'mission5_part_b' ||
              telemetry.mission.mode === 'mission6_part_a' ||
              telemetry.mission.mode === 'mission6_part_b') &&
            telemetry.heroPowers.length > 0 &&
            hudPanels.bottomBars && (
              <HeroPowerBar
                powers={telemetry.heroPowers}
                onTriggerSlot={(slot) => onTriggerHeroPower?.(slot)}
                onTriggerCallIn={(slot) => onTriggerHeroCallIn?.(slot)}
              />
            )}

          {!isCutscene && !showTouchControls && (
            <div className="relative flex w-full flex-col items-center gap-1.5 lg:block">
            {/* Slim Ability Selection Bar */}
            {hudPanels.bottomBars && (
            <div className="pointer-events-auto mx-auto grid w-full max-w-[440px] grid-cols-4 gap-1 sm:flex sm:w-fit sm:max-w-full sm:items-stretch sm:justify-center sm:gap-1.5">
              {telemetry.abilities.map((ability) => {
                const isLocked = Boolean(ability.isLocked);
                const cdFraction =
                  !isLocked && ability.cooldown > 0
                    ? Math.min(1, ability.cooldownRemaining / ability.cooldown)
                    : 0;
                return (
                  <button
                    key={ability.id}
                    type="button"
                    disabled={isLocked}
                    onClick={(e) => {
                      if (!isLocked) {
                        onSelectAbility(ability.id);
                      }
                      e.currentTarget.blur();
                    }}
                    className={`relative flex items-center gap-1.5 overflow-hidden rounded-lg border px-1.5 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 sm:w-[122px] sm:gap-2 sm:px-2.5 sm:py-1.5 ${
                      isLocked
                        ? 'cursor-not-allowed border-white/10 bg-slate-950/60 text-slate-500 opacity-65'
                        : ability.isSelected
                          ? 'border-sky-400 bg-slate-900/95 text-white shadow-lg'
                          : 'border-white/15 bg-slate-950/82 text-slate-300 hover:border-white/30 hover:text-white'
                    }`}
                  >
                    {cdFraction > 0 && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 origin-bottom bg-sky-500/20"
                        style={{ transform: `scaleY(${cdFraction})` }}
                      />
                    )}

                    <div
                      className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded border sm:h-7 sm:w-7 ${
                        isLocked
                          ? 'border-white/10 bg-slate-950 text-slate-600'
                          : ability.isActive
                            ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                            : ability.isSelected
                              ? 'border-sky-400/60 bg-sky-500/15 text-sky-300'
                              : 'border-white/10 bg-slate-900 text-slate-400'
                      }`}
                    >
                      {isLocked ? (
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        getAbilityIcon(ability.id)
                      )}
                    </div>

                    <div className="relative min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[11px] font-semibold tracking-tight sm:text-xs">
                          <span className="font-mono-tabular text-slate-400">
                            {ability.slot}.
                          </span>{' '}
                          {ability.id === 'telekinesis' ? (
                            <>
                              <span className="sm:hidden">Telek</span>
                              <span className="hidden sm:inline">{ability.name}</span>
                            </>
                          ) : (
                            ability.name
                          )}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px]">
                        <span
                          className={`truncate ${
                            isLocked
                              ? 'text-slate-500'
                              : ability.isActive
                                ? 'font-semibold text-amber-300'
                                : 'text-slate-400'
                          }`}
                        >
                          {isLocked
                            ? 'Locked'
                            : ability.isActive
                              ? 'Active'
                              : ability.statusText}
                        </span>
                        <span
                          className={`hidden font-mono-tabular sm:inline ${
                            isLocked
                              ? 'text-slate-600'
                              : ability.isActive
                                ? 'text-amber-300'
                                : 'text-sky-300'
                          }`}
                        >
                          {ability.energyLabel}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            )}

            {/* Small "? Controls" Button (P key) */}
            <button
              type="button"
              onClick={(e) => {
                onToggleControls();
                e.currentTarget.blur();
              }}
              aria-expanded={controlsExpanded}
              title="Open Controls & Graphics Settings (P)"
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 shadow-lg transition-colors hover:border-white/30 hover:bg-slate-900 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400 whitespace-nowrap shrink-0 lg:absolute lg:right-0 lg:bottom-0"
            >
              <HelpCircle className="h-3.5 w-3.5 shrink-0 text-sky-300" />
              <span>Controls</span>
              <kbd className="rounded border border-white/15 bg-slate-900 px-1 py-px font-mono-tabular text-[10px] text-slate-400">
                P
              </kbd>
            </button>
          </div>
          )}
        </div>
      </div>
      )}

      {/* Grouped Controls & Graphics Popup Modal (H) */}
      {controlsExpanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Controls and Graphics Settings"
          onClick={onToggleControls}
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-3 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="touch-pan-y max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-white/15 bg-slate-950/95 p-4 text-slate-100 shadow-2xl sm:p-5"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold tracking-wide text-white">
                  Controls & Settings
                </h2>
                <p className="text-xs text-slate-400">
                  Press P or Esc to return · U hides/shows ALL UI · H hides/shows Mobile UI
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleControls}
                aria-label="Close Controls"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* UI Visibility Controls */}
            <section className="mt-3 rounded-lg border border-sky-400/25 bg-slate-900/75 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold tracking-wider text-sky-300 uppercase">
                  HUD & UI Visibility
                </h3>
                {onToggleHudHidden && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleControls();
                      onToggleHudHidden();
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-sky-400/45 bg-sky-500/20 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30"
                  >
                    <EyeOff className="h-3 w-3" />
                    <span>{hudHidden ? 'Show All UI (U)' : 'Hide All UI (U)'}</span>
                  </button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {(
                  [
                    ['playerCard', 'Player Card'],
                    ['minimap', 'Minimap'],
                    ['alerts', 'Events & 911'],
                    ['vitals', 'Vitals & Stats'],
                    ['bottomBars', 'Ability Bars'],
                    ['reticle', 'Crosshair'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => toggleHudPanel(k)}
                    className={`rounded border px-2 py-1 text-left text-[11px] font-medium transition-colors ${
                      hudPanels[k]
                        ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/10 bg-slate-950 text-slate-400'
                    }`}
                  >
                    {hudPanels[k] ? 'Shown: ' : 'Hidden: '}
                    {label}
                  </button>
                ))}
              </div>
            </section>

            {/* Grouped Keybinds: Movement, Abilities, Vehicles, Interaction */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {CONTROL_GROUPS.map((group) => (
                <section
                  key={group.title}
                  className="rounded-lg border border-white/10 bg-slate-900/65 p-3"
                >
                  <h3 className="text-xs font-semibold tracking-wider text-sky-300 uppercase">
                    {group.title}
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {group.items.map((item) => (
                      <li
                        key={`${group.title}-${item.keys}`}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-slate-300">{item.label}</span>
                        <kbd className="rounded border border-white/15 bg-slate-950 px-1.5 py-0.5 font-mono-tabular text-[11px] text-white whitespace-nowrap shrink-0">
                          {item.keys}
                        </kbd>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            {/* Graphics & Session Settings */}
            <section className="mt-3 rounded-lg border border-white/10 bg-slate-900/65 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold tracking-wider text-sky-300 uppercase">
                  Graphics & Session
                </h3>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  Active:{' '}
                  {telemetry.perf.resolvedQuality === 'ultra_low'
                    ? 'LITE'
                    : telemetry.perf.resolvedQuality.toUpperCase()}{' '}
                  · {telemetry.perf.fps} FPS
                  {telemetry.perf.effectivePixelRatio !== undefined
                    ? ` · ${telemetry.perf.effectivePixelRatio.toFixed(2)}x`
                    : ''}
                  {telemetry.perf.shadowsEnabled === false ? ' · Shadows Off' : ''}
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <span className="block text-[11px] font-medium text-slate-300">
                    Graphics Quality
                  </span>
                  <div
                    role="group"
                    aria-label="Graphics quality preset"
                    className="mt-1 grid grid-cols-5 overflow-hidden rounded-md border border-white/15 bg-slate-950"
                  >
                    {QUALITY_OPTIONS.map((opt) => {
                      const active = telemetry.perf.qualityPreference === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={(e) => {
                            onSetGraphicsQuality(opt.value);
                            e.currentTarget.blur();
                          }}
                          className={`border-r border-white/10 py-1 text-[10px] font-semibold transition-colors last:border-r-0 ${
                            active
                              ? 'bg-sky-500/25 text-sky-200'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-slate-300">
                    Destruction FX
                  </span>
                  <div
                    role="group"
                    aria-label="Destruction detail setting"
                    className="mt-1 grid grid-cols-3 overflow-hidden rounded-md border border-white/15 bg-slate-950"
                  >
                    {DESTRUCTION_OPTIONS.map((opt) => {
                      const active = destruction.destructionLevel === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={(e) => {
                            onSetDestructionLevel(opt.value);
                            e.currentTarget.blur();
                          }}
                          className={`border-r border-white/10 py-1 text-[11px] font-semibold transition-colors last:border-r-0 ${
                            active
                              ? 'bg-orange-500/25 text-orange-200'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-slate-300">
                    Character Detail
                  </span>
                  <div
                    role="group"
                    aria-label="Character quality setting"
                    className="mt-1 grid grid-cols-3 overflow-hidden rounded-md border border-white/15 bg-slate-950"
                  >
                    {CHAR_QUALITY_OPTIONS.map((opt) => {
                      const active = telemetry.perf.characterQuality === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={(e) => {
                            onSetCharacterQuality(opt.value);
                            e.currentTarget.blur();
                          }}
                          className={`border-r border-white/10 py-1 text-[11px] font-semibold transition-colors last:border-r-0 ${
                            active
                              ? 'bg-emerald-500/25 text-emerald-200'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <span className="block text-[11px] font-medium text-slate-300">
                    Shadows
                  </span>
                  <div
                    role="group"
                    aria-label="Shadows setting"
                    className="mt-1 grid grid-cols-3 overflow-hidden rounded-md border border-white/15 bg-slate-950"
                  >
                    {SHADOW_OPTIONS.map((opt) => {
                      const active = (telemetry.perf.shadowsOverride ?? 'auto') === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={(e) => {
                            onSetShadowsOverride(opt.value);
                            e.currentTarget.blur();
                          }}
                          className={`border-r border-white/10 py-1 text-[11px] font-semibold transition-colors last:border-r-0 ${
                            active
                              ? 'bg-amber-500/25 text-amber-200'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-slate-300">
                    Adaptive Resolution
                  </span>
                  <div
                    role="group"
                    aria-label="Adaptive resolution setting"
                    className="mt-1 grid grid-cols-2 overflow-hidden rounded-md border border-white/15 bg-slate-950"
                  >
                    {[
                      { value: true, label: 'On' },
                      { value: false, label: 'Off' },
                    ].map((opt) => {
                      const active =
                        (telemetry.perf.adaptiveResolutionEnabled ?? true) === opt.value;
                      return (
                        <button
                          key={String(opt.value)}
                          type="button"
                          aria-pressed={active}
                          onClick={(e) => {
                            onSetAdaptiveResEnabled(opt.value);
                            e.currentTarget.blur();
                          }}
                          className={`border-r border-white/10 py-1 text-[11px] font-semibold transition-colors last:border-r-0 ${
                            active
                              ? 'bg-cyan-500/25 text-cyan-200'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Dynamic Night Mode & Weather Controls */}
              {(onSetNightModeOverride || onSetWeatherOverride) && (
                <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-white/10 pt-2.5 sm:grid-cols-2">
                  {onSetNightModeOverride && (
                    <div>
                      <span className="block text-[11px] font-medium text-slate-300">
                        Night Lighting ({world.timeOfDayLabel})
                      </span>
                      <div
                        role="group"
                        aria-label="Night lighting mode"
                        className="mt-1 grid grid-cols-3 overflow-hidden rounded-md border border-white/15 bg-slate-950"
                      >
                        {(
                          [
                            { value: 'auto', label: 'Auto' },
                            { value: 'normal', label: 'Normal Night' },
                            { value: 'blackout', label: 'Blackout' },
                          ] as const
                        ).map((opt) => {
                          const active = world.nightModeOverride === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              aria-pressed={active}
                              onClick={(e) => {
                                onPlayUiClick();
                                onSetNightModeOverride(opt.value);
                                e.currentTarget.blur();
                              }}
                              className={`border-r border-white/10 py-1 text-[11px] font-semibold transition-colors last:border-r-0 ${
                                active
                                  ? 'bg-indigo-500/30 text-indigo-200'
                                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {onSetWeatherOverride && (
                    <div>
                      <span className="block text-[11px] font-medium text-slate-300">
                        Dynamic Weather ({destruction.activeWeather.toUpperCase()})
                      </span>
                      <div
                        role="group"
                        aria-label="Dynamic weather mode"
                        className="mt-1 grid grid-cols-5 overflow-hidden rounded-md border border-white/15 bg-slate-950"
                      >
                        {(
                          [
                            { value: 'auto', label: 'Auto' },
                            { value: 'clear', label: 'Clear' },
                            { value: 'foggy', label: 'Fog' },
                            { value: 'rain', label: 'Rain' },
                            { value: 'hurricane', label: 'Storm' },
                          ] as const
                        ).map((opt) => {
                          const active = destruction.weatherOverride === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              aria-pressed={active}
                              onClick={(e) => {
                                onPlayUiClick();
                                onSetWeatherOverride(opt.value);
                                e.currentTarget.blur();
                              }}
                              className={`border-r border-white/10 py-1 text-[11px] font-semibold transition-colors last:border-r-0 ${
                                active
                                  ? 'bg-cyan-500/30 text-cyan-200'
                                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Audio Mixer Volume Sliders */}
              <div className="mt-3 border-t border-white/10 pt-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold tracking-wider text-sky-300 uppercase">
                    Audio Mixer
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      onToggleMute();
                      onPlayUiClick();
                      e.currentTarget.blur();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
                  >
                    {combat.soundMuted ? (
                      <VolumeX className="h-3 w-3 text-slate-400" />
                    ) : (
                      <Volume2 className="h-3 w-3 text-sky-300" />
                    )}
                    <span>{combat.soundMuted ? 'Muted' : 'Audio On'}</span>
                  </button>
                </div>

                <div className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
                  {AUDIO_SLIDERS.map((slider) => {
                    const pct = Math.round((combat.audioVolumes[slider.key] ?? 0.8) * 100);
                    return (
                      <label
                        key={slider.key}
                        className="flex items-center gap-2 text-[11px] text-slate-300"
                      >
                        <span className="w-16 shrink-0 font-medium">{slider.label}</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={pct}
                          aria-label={`${slider.label} Volume`}
                          onChange={(e) => {
                            onSetAudioVolume(
                              slider.key,
                              Number(e.currentTarget.value) / 100,
                            );
                          }}
                          className="h-1.5 w-full cursor-pointer accent-sky-400"
                        />
                        <span className="w-8 shrink-0 text-right font-mono-tabular text-[10px] text-slate-400">
                          {pct}%
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Mobile & Touch Controls */}
              <div className="mt-3 border-t border-white/10 pt-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-sky-300 uppercase">
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>Input & Touch Controls</span>
                  </span>
                  <span className="font-mono-tabular text-[10px] text-slate-400">
                    {telemetry.mobile.isTouchDevice ? 'Touch Detected' : 'Desktop Input'} ·{' '}
                    {showTouchControls
                      ? 'Mobile UI'
                      : telemetry.mobile.isMobileMode
                        ? 'Mobile UI Hidden (H)'
                        : 'Desktop UI'}
                  </span>
                </div>

                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <span className="block text-[11px] font-medium text-slate-300">
                      Control Mode (Touch + Keyboard Supported)
                    </span>
                    <div
                      role="group"
                      aria-label="Control mode preference"
                      className="mt-1 grid grid-cols-3 overflow-hidden rounded-md border border-white/15 bg-slate-950"
                    >
                      {CONTROL_MODE_OPTIONS.map((opt) => {
                        const active =
                          telemetry.mobile.settings.modePreference === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={active}
                            onClick={(e) => {
                              onPlayUiClick();
                              onUpdateMobileSettings({ modePreference: opt.value });
                              e.currentTarget.blur();
                            }}
                            className={`border-r border-white/10 py-1 text-[11px] font-semibold transition-colors last:border-r-0 ${
                              active
                                ? 'bg-sky-500/25 text-sky-200'
                                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-300">
                      <span>Touch Camera Sensitivity</span>
                      <span className="font-mono-tabular text-[10px] text-sky-300">
                        {Math.round(telemetry.mobile.settings.cameraSensitivity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={250}
                      value={Math.round(telemetry.mobile.settings.cameraSensitivity * 100)}
                      aria-label="Touch Camera Sensitivity"
                      onChange={(e) => {
                        onUpdateMobileSettings({
                          cameraSensitivity: Number(e.currentTarget.value) / 100,
                        });
                      }}
                      className="mt-2 h-1.5 w-full cursor-pointer accent-sky-400"
                    />
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-pressed={telemetry.mobile.settings.invertCameraY}
                    onClick={(e) => {
                      onPlayUiClick();
                      onUpdateMobileSettings({
                        invertCameraY: !telemetry.mobile.settings.invertCameraY,
                      });
                      e.currentTarget.blur();
                    }}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      telemetry.mobile.settings.invertCameraY
                        ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                        : 'border-white/15 bg-slate-950 text-slate-300'
                    }`}
                  >
                    Invert Look Y: {telemetry.mobile.settings.invertCameraY ? 'On' : 'Off'}
                  </button>

                  <button
                    type="button"
                    aria-pressed={telemetry.mobile.settings.hapticsEnabled}
                    onClick={(e) => {
                      onPlayUiClick();
                      onUpdateMobileSettings({
                        hapticsEnabled: !telemetry.mobile.settings.hapticsEnabled,
                      });
                      e.currentTarget.blur();
                    }}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      telemetry.mobile.settings.hapticsEnabled
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/15 bg-slate-950 text-slate-300'
                    }`}
                  >
                    Vibration: {telemetry.mobile.settings.hapticsEnabled ? 'On' : 'Off'}
                  </button>

                  <button
                    type="button"
                    aria-pressed={telemetry.mobile.settings.tiltToSteer}
                    onClick={(e) => {
                      onPlayUiClick();
                      onUpdateMobileSettings({
                        tiltToSteer: !telemetry.mobile.settings.tiltToSteer,
                      });
                      e.currentTarget.blur();
                    }}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      telemetry.mobile.settings.tiltToSteer
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                        : 'border-white/15 bg-slate-950 text-slate-300'
                    }`}
                  >
                    Tilt-to-Steer: {telemetry.mobile.settings.tiltToSteer ? 'On' : 'Off'}
                  </button>

                  {telemetry.mobile.isMobileMode && (
                    <button
                      type="button"
                      aria-pressed={telemetry.mobile.settings.touchControlsVisible}
                      onClick={(e) => {
                        onPlayUiClick();
                        onUpdateMobileSettings({
                          touchControlsVisible:
                            !telemetry.mobile.settings.touchControlsVisible,
                        });
                        e.currentTarget.blur();
                      }}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                        telemetry.mobile.settings.touchControlsVisible
                          ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                          : 'border-white/15 bg-slate-950 text-slate-300'
                      }`}
                    >
                      Touch Overlay (H):{' '}
                      {telemetry.mobile.settings.touchControlsVisible ? 'Shown' : 'Hidden'}
                    </button>
                  )}
                </div>
              </div>

              {onUpdateCameraComfort && telemetry.cameraComfort && (
                <div className="mt-3 border-t border-white/10 pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-cyan-300 uppercase">
                      Camera Comfort
                    </span>
                    {onToggleReducedMotion && (
                      <button
                        type="button"
                        aria-pressed={telemetry.cameraComfort.reducedMotion}
                        onClick={(e) => {
                          onPlayUiClick();
                          onToggleReducedMotion(!telemetry.cameraComfort!.reducedMotion);
                          e.currentTarget.blur();
                        }}
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          telemetry.cameraComfort.reducedMotion
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-white/15 bg-slate-950 text-slate-300'
                        }`}
                      >
                        Reduced Motion: {telemetry.cameraComfort.reducedMotion ? 'On' : 'Off'}
                      </button>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(['off', 'low', 'normal', 'high'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        aria-pressed={telemetry.cameraComfort!.followStrength === lvl}
                        onClick={(e) => {
                          onPlayUiClick();
                          onUpdateCameraComfort({ followStrength: lvl });
                          e.currentTarget.blur();
                        }}
                        className={`rounded border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          telemetry.cameraComfort!.followStrength === lvl
                            ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                            : 'border-white/15 bg-slate-950 text-slate-400'
                        }`}
                      >
                        Follow: {lvl}
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-pressed={telemetry.cameraComfort.fovEffects}
                      onClick={(e) => {
                        onPlayUiClick();
                        onUpdateCameraComfort({
                          fovEffects: !telemetry.cameraComfort!.fovEffects,
                        });
                        e.currentTarget.blur();
                      }}
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                        telemetry.cameraComfort.fovEffects
                          ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                          : 'border-white/15 bg-slate-950 text-slate-400'
                      }`}
                    >
                      FOV FX: {telemetry.cameraComfort.fovEffects ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      aria-pressed={telemetry.cameraComfort.rollWithBank}
                      onClick={(e) => {
                        onPlayUiClick();
                        onUpdateCameraComfort({
                          rollWithBank: !telemetry.cameraComfort!.rollWithBank,
                        });
                        e.currentTarget.blur();
                      }}
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                        telemetry.cameraComfort.rollWithBank
                          ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                          : 'border-white/15 bg-slate-950 text-slate-400'
                      }`}
                    >
                      Roll Bank: {telemetry.cameraComfort.rollWithBank ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      aria-pressed={telemetry.cameraComfort.lookAhead}
                      onClick={(e) => {
                        onPlayUiClick();
                        onUpdateCameraComfort({
                          lookAhead: !telemetry.cameraComfort!.lookAhead,
                        });
                        e.currentTarget.blur();
                      }}
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                        telemetry.cameraComfort.lookAhead
                          ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                          : 'border-white/15 bg-slate-950 text-slate-400'
                      }`}
                    >
                      Look-Ahead: {telemetry.cameraComfort.lookAhead ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      aria-pressed={telemetry.cameraComfort.autoFollowOnFoot}
                      onClick={(e) => {
                        onPlayUiClick();
                        onUpdateCameraComfort({
                          autoFollowOnFoot: !telemetry.cameraComfort!.autoFollowOnFoot,
                        });
                        e.currentTarget.blur();
                      }}
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                        telemetry.cameraComfort.autoFollowOnFoot
                          ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                          : 'border-white/15 bg-slate-950 text-slate-400'
                      }`}
                    >
                      Foot Follow: {telemetry.cameraComfort.autoFollowOnFoot ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      onPlayUiClick();
                      onResetPlayer();
                      onToggleControls();
                      e.currentTarget.blur();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Respawn (R)</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      onPlayUiClick();
                      onToggleControls();
                      onReturnToTitle();
                      e.currentTarget.blur();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-orange-400/40 bg-orange-500/15 px-2.5 py-1 text-xs font-medium text-orange-200 transition-colors hover:bg-orange-500/25 hover:text-white"
                  >
                    <span>Title Screen</span>
                  </button>

                  {fullscreenSupported && (
                    <button
                      type="button"
                      onClick={(e) => {
                        onPlayUiClick();
                        onToggleFullscreen();
                        e.currentTarget.blur();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-slate-950 px-2.5 py-1 text-xs font-medium text-sky-200 transition-colors hover:bg-slate-800 hover:text-white"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="h-3.5 w-3.5" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" />
                      )}
                      <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    onPlayUiClick();
                    onToggleControls();
                    if (!showTouchControls) {
                      onLockMouse();
                    }
                    e.currentTarget.blur();
                  }}
                  className="rounded-md bg-amber-600 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-amber-500"
                >
                  {showTouchControls
                    ? 'Resume Game'
                    : 'Lock Mouse & Resume'}
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Non-blocking one-time tutorial prompt card */}
      {telemetry.mission.activeTutorialPrompt &&
        !telemetry.mission.activeDialogueChoice && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-28 left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-4"
          >
            <div className="rounded-xl border border-amber-400/65 bg-[#060d18]/94 px-4 py-2.5 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold tracking-[0.16em] text-amber-300 uppercase">
                  {telemetry.mission.activeTutorialPrompt.title}
                </span>
                <span className="rounded border border-amber-300/45 bg-amber-500/20 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-amber-100">
                  {telemetry.mission.activeTutorialPrompt.keyHint}
                </span>
              </div>
              <p className="mt-1 text-xs leading-snug text-slate-200">
                {telemetry.mission.activeTutorialPrompt.detail}
              </p>
            </div>
          </div>
        )}

      {/* Compact Training Ground Readout (only inside THE NEST Training Ground) */}
      {!hudHidden &&
        telemetry.mission.mode === 'hales_hideout' &&
        telemetry.act2.nest?.activeSpace === 'Training Ground' && (
          <div className="pointer-events-none fixed bottom-24 right-4 z-20 w-52 rounded-lg border border-orange-400/40 bg-[#080f18]/92 px-3 py-2 text-xs text-slate-100 shadow-lg">
            <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-orange-300 uppercase">
              <span>Training Ground</span>
              <span className="font-mono-tabular text-amber-200">
                {telemetry.act2.nest.training.dps} DPS
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between font-mono-tabular text-[11px]">
              <span>Combo {telemetry.act2.nest.training.comboCount}/5</span>
              <span>Parry {telemetry.act2.nest.training.parryCount}</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-orange-400 transition-[width] duration-75"
                style={{ width: `${Math.round(telemetry.act2.nest.training.comboWindowRatio * 100)}%` }}
              />
            </div>
          </div>
        )}

      {/* Three-Tone PHONIX Dialogue Choice Overlay (or neutral white Confession choice) */}
      {telemetry.mission.activeDialogueChoice && onSelectDialogueTone && (
        <DialogueChoiceOverlay
          choice={telemetry.mission.activeDialogueChoice}
          onSelectTone={onSelectDialogueTone}
          onSelectNeutral={onSelectConfessionChoice}
        />
      )}

      {/* Interlude: Confession Coming Soon card (triggered on next entry to THE NEST with 4/4 Vault fragments) */}
      {telemetry.mission.confessionComingSoon && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confession Coming Soon"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-amber-400/70 bg-[#070d19]/96 p-6 text-center text-slate-100 shadow-2xl">
            <div className="font-mono-tabular text-[10px] font-bold tracking-[0.26em] text-amber-400 uppercase">
              All 4 Vault Key Fragments Assembled
            </div>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-wider text-white uppercase">
              Confession
            </h2>
            <div className="mt-1 inline-block rounded border border-amber-400/45 bg-amber-500/15 px-3 py-0.5 font-mono-tabular text-xs font-bold tracking-[0.2em] text-amber-200 uppercase">
              Coming Soon
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              All four fragments sit on Hale&apos;s table inside THE NEST. The route to Sublevel -30 is unlocked beneath KILLA Tower.
            </p>
            <button
              type="button"
              onClick={() => onDismissConfessionComingSoon?.()}
              className="mt-5 w-full rounded-lg bg-amber-500 px-4 py-2.5 font-display text-xs font-bold tracking-wider text-slate-950 uppercase transition-colors hover:bg-amber-400"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* Mission 7: THE VAULT Coming Soon card */}
      {telemetry.mission.vaultComingSoon && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="The Vault Coming Soon"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-rose-500/75 bg-[#0a070f]/96 p-6 text-center text-slate-100 shadow-2xl">
            <div className="font-mono-tabular text-[10px] font-bold tracking-[0.26em] text-rose-400 uppercase">
              KILLA Tower · Sublevel -30
            </div>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-wider text-white uppercase">
              THE VAULT
            </h2>
            <div className="mt-1 inline-block rounded border border-rose-400/50 bg-rose-500/15 px-3 py-0.5 font-mono-tabular text-xs font-bold tracking-[0.2em] text-rose-200 uppercase">
              Coming Soon
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              The four key fragments decode the elevator beneath KILLA Tower. Mission 7 arrives in the next chapter.
            </p>
            <button
              type="button"
              onClick={() => onDismissVaultComingSoon?.()}
              className="mt-5 w-full rounded-lg bg-rose-600 px-4 py-2.5 font-display text-xs font-bold tracking-wider text-white uppercase transition-colors hover:bg-rose-500"
            >
              Return to City
            </button>
          </div>
        </div>
      )}

      {/* Mission 7 Parts A & B: THE VAULT Minimal Diegetic Overlays */}
      {!hudHidden && telemetry.mission.mode === 'mission7_part_a' && telemetry.mission.vault && (() => {
        const v = telemetry.mission.vault;
        const hideForCard =
          v.showSublevel20Card ||
          Boolean(v.showSublevel20IntroCard) ||
          Boolean(v.showSublevel30Card) ||
          v.showToBeContinued ||
          Boolean(v.showPartBTbc) ||
          Boolean(v.touchCutsceneActive) ||
          Boolean(v.ascentActive);
        const rosaStatusLabel =
          v.rosaStatus === 'calmed'
            ? 'Calmed'
            : v.rosaStatus === 'following'
              ? 'Following'
              : v.rosaStatus === 'at_lift'
                ? 'Safe at Lift'
                : v.rosaStatus === 'knocked_out'
                  ? 'Resting'
                  : v.rosaCalmed
                    ? 'Calmed'
                    : v.rosaHurt
                      ? 'Startled'
                      : 'Left Waiting';
        return (
          <>
            {/* Top-left compact Sublevel & Flashlight badge */}
            {!hideForCard && !v.finalLogPlaying && (
              <div className="pointer-events-none fixed left-4 top-20 z-20 flex flex-col gap-1.5">
                <div className="rounded-lg border border-rose-500/35 bg-[#09070d]/92 px-3 py-1.5 text-xs text-slate-100 shadow-lg">
                  <div className="flex items-center gap-2 font-mono-tabular text-[11px] font-bold tracking-wider text-rose-300 uppercase">
                    <span>SUBLEVEL {v.sublevel}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-200">{v.sublevelTitle}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2.5 text-[10px] text-slate-400">
                    <span className={v.flashlightOn ? 'text-amber-300' : 'text-slate-500'}>
                      [L] Light {v.flashlightOn ? 'ON' : 'OFF'}
                    </span>
                    <span className={v.flightAllowed ? 'text-emerald-300' : 'text-slate-500'}>
                      {v.flightAllowed ? 'Flight Open' : 'Low Ceiling'}
                    </span>
                    <span className="font-mono-tabular text-rose-200">
                      Logs {v.logsFound}/{v.logsTotal}
                    </span>
                  </div>
                </div>

                {v.partBActive && v.sublevel === -26 && typeof v.archivePylonsTotal === 'number' && (
                  <div className="w-fit rounded border border-sky-400/40 bg-[#071018]/92 px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold tracking-wider text-sky-200 uppercase">
                    Pylons {v.archivePylonsLit ?? 0}/{v.archivePylonsTotal}
                  </div>
                )}

                {(v.commsStaticLevel > 0.08 || v.commsDead) && (
                  <div className="w-fit rounded border border-amber-400/35 bg-[#120c08]/90 px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                    {v.commsDead
                      ? 'COMMS SIGNAL LOST'
                      : `COMMS STATIC ${Math.round(v.commsStaticLevel * 100)}%`}
                  </div>
                )}

                {v.hazardActive && (
                  <div className="w-fit rounded border border-sky-400/50 bg-sky-950/90 px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold tracking-wider text-sky-200 uppercase">
                    Electrified Water — Jump or Wait
                  </div>
                )}
              </div>
            )}

            {/* Low ceiling warning toast */}
            {v.lowCeilingToast && !hideForCard && (
              <div className="pointer-events-none fixed left-1/2 top-24 z-30 -translate-x-1/2 rounded-lg border border-amber-400/50 bg-[#120d08]/95 px-4 py-1.5 font-mono-tabular text-xs font-semibold text-amber-200 shadow-lg">
                {v.lowCeilingToast}
              </div>
            )}

            {/* Rosa status toast */}
            {v.rosaToast && !hideForCard && (
              <div className="pointer-events-none fixed left-1/2 top-24 z-30 max-w-md -translate-x-1/2 rounded-lg border border-amber-200/45 bg-[#110e0a]/95 px-4 py-2 text-center text-xs font-medium text-amber-100 shadow-lg">
                {v.rosaToast}
              </div>
            )}

            {/* Foreshadowing caption banner */}
            {v.foreShadowBanner && !hideForCard && !v.finalLogPlaying && (
              <div className="pointer-events-none fixed left-1/2 top-36 z-30 max-w-lg -translate-x-1/2 rounded-lg border border-rose-400/40 bg-[#0b0710]/94 px-4 py-2 text-center text-xs leading-snug text-rose-100 shadow-xl">
                {v.foreShadowBanner}
              </div>
            )}

            {/* Active Sealed-Pod Note Card */}
            {v.activePodNote && !hideForCard && !v.finalLogPlaying && (
              <div className="pointer-events-none fixed right-4 top-24 z-30 w-[min(90vw,20rem)] rounded-lg border border-slate-500/45 bg-[#090b10]/95 p-3.5 text-left text-slate-100 shadow-2xl">
                <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10px] font-bold tracking-wider uppercase">
                  <span className="text-rose-300">Pod {v.activePodNote.subjectCode}</span>
                  <span
                    className={
                      v.activePodNote.status === 'sealed'
                        ? 'text-amber-300'
                        : v.activePodNote.status === 'cracked'
                          ? 'text-rose-300'
                          : 'text-slate-400'
                    }
                  >
                    {v.activePodNote.status}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                  {v.activePodNote.note}
                </p>
              </div>
            )}

            {/* Subtle Noise Meter (appears when moving noisily or debug forced) */}
            {v.showNoiseMeter && !hideForCard && !v.finalLogPlaying && (
              <div className="pointer-events-none fixed bottom-24 left-1/2 z-20 w-52 -translate-x-1/2 rounded-md border border-white/15 bg-[#080a10]/90 px-3 py-1.5">
                <div className="flex items-center justify-between font-mono-tabular text-[10px] text-slate-300 uppercase">
                  <span>Noise</span>
                  <span className={v.noiseLevel > 55 ? 'text-rose-300' : v.noiseLevel > 25 ? 'text-amber-300' : 'text-emerald-300'}>
                    {v.noiseLevel}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      v.noiseLevel > 55 ? 'bg-rose-400' : v.noiseLevel > 25 ? 'bg-amber-400' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, v.noiseLevel))}%` }}
                  />
                </div>
              </div>
            )}

            {/* Rosa crouch-quietly calming progress */}
            {(v.rosaCrouchCalmProgress ?? 0) > 0 && !hideForCard && (
              <div className="pointer-events-none fixed bottom-36 left-1/2 z-30 w-60 -translate-x-1/2 rounded-lg border border-amber-200/45 bg-[#12100a]/94 px-3 py-2 text-center shadow-lg">
                <div className="text-[11px] font-semibold text-amber-100">Sitting quietly with Rosa...</div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-amber-300 transition-[width] duration-75"
                    style={{ width: `${Math.round((v.rosaCrouchCalmProgress ?? 0) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Slow Hold-E Soothe Progress */}
            {v.sootheProgress > 0 && v.sootheTargetLabel && !hideForCard && (
              <div className="pointer-events-none fixed bottom-36 left-1/2 z-30 w-56 -translate-x-1/2 rounded-lg border border-emerald-400/50 bg-[#07120e]/94 px-3 py-2 text-center shadow-lg">
                <div className="text-[11px] font-semibold text-emerald-200">{v.sootheTargetLabel}</div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-emerald-400 transition-[width] duration-75"
                    style={{ width: `${Math.round(v.sootheProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* GENESIS Audio Log Subtitle */}
            {v.activeLogSubtitle && !hideForCard && !v.finalLogPlaying && (
              <div className="pointer-events-none fixed bottom-36 left-1/2 z-30 w-[min(92vw,38rem)] -translate-x-1/2 rounded-xl border border-rose-400/45 bg-[#09060d]/95 px-5 py-3 text-center shadow-2xl">
                <div className="font-mono-tabular text-[10px] font-bold tracking-[0.2em] text-rose-300 uppercase">
                  {v.activeLogSubtitle.speaker} · {v.activeLogSubtitle.code}
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-100">
                  &ldquo;{v.activeLogSubtitle.text}&rdquo;
                </p>
              </div>
            )}

            {/* Final Log (#12) Cutscene Framing & Subtitles */}
            {v.finalLogPlaying && (
              <div className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-between">
                <div className="h-16 w-full bg-black/92" />
                <div className="flex min-h-24 w-full items-center justify-center bg-black/94 px-4 py-4">
                  {v.finalLogLine && (
                    <div className="w-[min(92vw,42rem)] text-center">
                      <div
                        className={`font-mono-tabular text-[10px] font-bold tracking-[0.22em] uppercase ${
                          v.finalLogLine.speaker === 'PHONIX' ? 'text-orange-300' : 'text-sky-200'
                        }`}
                      >
                        {v.finalLogLine.speaker}
                        {v.finalLogLine.code ? ` · ${v.finalLogLine.code}` : ''}
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-100 sm:text-base">
                        &ldquo;{v.finalLogLine.text}&rdquo;
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Sublevel -20 Blackout Card (Part A ending / Part B entry) */}
            {(v.showSublevel20Card || v.showSublevel20IntroCard) && (
              <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black text-center">
                <div className="font-mono-tabular text-xs font-bold tracking-[0.35em] text-rose-400 uppercase">
                  {v.showSublevel20IntroCard
                    ? VAULT_PART_B_CARD_SUB20.eyebrow
                    : 'KILLA Tower · Sealed Sector'}
                </div>
                <h2 className="mt-3 font-display text-4xl font-extrabold tracking-[0.18em] text-white uppercase sm:text-5xl">
                  {v.showSublevel20IntroCard ? VAULT_PART_B_CARD_SUB20.title : 'SUBLEVEL -20'}
                </h2>
              </div>
            )}

            {/* Sublevel -30 Blackout Card */}
            {v.showSublevel30Card && (
              <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black text-center">
                <div className="font-mono-tabular text-xs font-bold tracking-[0.35em] text-rose-400 uppercase">
                  {VAULT_PART_B_CARD_SUB30.eyebrow}
                </div>
                <h2 className="mt-3 font-display text-4xl font-extrabold tracking-[0.18em] text-white uppercase sm:text-5xl">
                  {VAULT_PART_B_CARD_SUB30.title}
                </h2>
              </div>
            )}

            {/* Mission 7 Part A End Summary */}
            {v.showToBeContinued && !v.showPartBTbc && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Mission 7 Part A Complete"
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4"
              >
                <div className="w-full max-w-md rounded-xl border border-rose-500/60 bg-[#09070e] p-6 text-center text-slate-100 shadow-2xl">
                  <div className="font-mono-tabular text-[10px] font-bold tracking-[0.28em] text-rose-400 uppercase">
                    Mission 7 · Part A — THE VAULT
                  </div>
                  <h2 className="mt-2 font-display text-3xl font-extrabold tracking-wider text-white uppercase">
                    TO BE CONTINUED
                  </h2>
                  <div className="mt-5 grid grid-cols-2 gap-2.5 text-left text-xs">
                    <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                      <div className="text-[10px] text-slate-400 uppercase">Discards Calmed</div>
                      <div className="mt-0.5 font-mono-tabular text-lg font-bold text-emerald-300">
                        {v.discardsCalmed}
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                      <div className="text-[10px] text-slate-400 uppercase">Discards Knocked Out</div>
                      <div className="mt-0.5 font-mono-tabular text-lg font-bold text-amber-300">
                        {v.discardsKnockedOut}
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                      <div className="text-[10px] text-slate-400 uppercase">GENESIS Logs</div>
                      <div className="mt-0.5 font-mono-tabular text-lg font-bold text-rose-300">
                        {v.logsFound} / {v.logsTotal}
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                      <div className="text-[10px] text-slate-400 uppercase">Lethality</div>
                      <div className="mt-0.5 font-mono-tabular text-lg font-bold text-white">
                        No kills
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onExitVault?.()}
                    className="mt-6 w-full rounded-lg bg-rose-600 px-4 py-2.5 font-display text-xs font-bold tracking-wider text-white uppercase transition-colors hover:bg-rose-500"
                  >
                    Return to Meridian City
                  </button>
                </div>
              </div>
            )}

            {/* Mission 7 Part B End Summary */}
            {v.showPartBTbc && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Mission 7 Part B Complete"
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/94 p-4"
              >
                <div className="w-full max-w-md rounded-xl border border-rose-500/60 bg-[#09070e] p-6 text-center text-slate-100 shadow-2xl">
                  <div className="font-mono-tabular text-[10px] font-bold tracking-[0.28em] text-rose-400 uppercase">
                    Mission 7 · Part B — {VAULT_PART_B_TBC_SUBTITLE}
                  </div>
                  <h2 className="mt-2 font-display text-3xl font-extrabold tracking-wider text-white uppercase">
                    {VAULT_PART_B_TBC_TITLE}
                  </h2>
                  <div className="mt-5 grid grid-cols-2 gap-2.5 text-left text-xs">
                    <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                      <div className="text-[10px] text-slate-400 uppercase">Discards Calmed</div>
                      <div className="mt-0.5 font-mono-tabular text-lg font-bold text-emerald-300">
                        {v.discardsCalmed}
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                      <div className="text-[10px] text-slate-400 uppercase">Discards Knocked Out</div>
                      <div className="mt-0.5 font-mono-tabular text-lg font-bold text-amber-300">
                        {v.discardsKnockedOut}
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                      <div className="text-[10px] text-slate-400 uppercase">Rosa (D-03)</div>
                      <div className="mt-0.5 font-mono-tabular text-base font-bold text-amber-200">
                        {rosaStatusLabel}
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                      <div className="text-[10px] text-slate-400 uppercase">GENESIS Logs</div>
                      <div className="mt-0.5 font-mono-tabular text-lg font-bold text-rose-300">
                        {v.logsFound} / {v.logsTotal}
                      </div>
                    </div>
                    <div className="col-span-2 rounded-lg border border-white/10 bg-slate-950/90 px-3 py-2 text-center">
                      <span className="text-[10px] text-slate-400 uppercase">Lethality: </span>
                      <span className="font-mono-tabular text-sm font-bold text-white">No kills</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onExitVault?.()}
                    className="mt-6 w-full rounded-lg bg-rose-600 px-4 py-2.5 font-display text-xs font-bold tracking-wider text-white uppercase transition-colors hover:bg-rose-500"
                  >
                    Return to Meridian City
                  </button>
                </div>
              </div>
            )}

            {/* Mission 7 Part C: Hollow AGITATION Bar & Hints */}
            {v.hollowVisible && !v.touchCutsceneActive && !v.ascentActive && (() => {
              const ag = Math.max(0, v.hollowAgitation ?? 0);
              const agMax = Math.max(1, v.hollowAgitationMax ?? 100);
              const pct = Math.min(100, (ag / agMax) * 100);
              const calmRatio = 1 - pct / 100;
              const barColor =
                calmRatio > 0.66
                  ? '#fb923c'
                  : calmRatio > 0.33
                    ? '#f97316'
                    : '#ef4444';
              const phaseLabel =
                v.hollowPhase === 'phase3'
                  ? 'Phase 3 · The Reach'
                  : v.hollowPhase === 'phase2'
                    ? 'Phase 2 · Restraints'
                    : 'Phase 1 · Agitated';
              return (
                <div className="pointer-events-none fixed inset-x-0 top-14 z-30 flex flex-col items-center gap-2 px-4">
                  <div className="w-full max-w-md rounded-lg border border-orange-400/35 bg-[#0b070c]/92 px-3.5 py-2 shadow-xl">
                    <div className="flex items-center justify-between text-[10px] font-bold tracking-[0.2em] uppercase">
                      <span className="font-display text-orange-100">{HOLLOW_BOSS_LABEL}</span>
                      <span className="font-mono-tabular text-orange-300/90">
                        {phaseLabel} · Agitation {Math.round(ag)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-900">
                      <div
                        className="h-full transition-all duration-150"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                    {v.hollowPlateStates && (
                      <div className="mt-1.5 flex items-center justify-center gap-2 text-[9px] font-mono-tabular uppercase">
                        {(['shoulder', 'back', 'arm'] as const).map((plate) => {
                          const broken = Boolean(v.hollowPlateStates?.[plate]);
                          return (
                            <span
                              key={plate}
                              className={`rounded border px-1.5 py-0.5 ${
                                broken
                                  ? 'border-amber-300/50 bg-amber-500/20 text-amber-200'
                                  : 'border-white/15 bg-black/50 text-slate-400'
                              }`}
                            >
                              {plate}: {broken ? 'OPEN' : 'SEALED'}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {v.hollowHintToast && (
                    <div className="rounded-md border border-amber-300/40 bg-[#120b09]/92 px-3 py-1.5 text-xs font-medium text-amber-100 shadow-lg">
                      {v.hollowHintToast}
                    </div>
                  )}
                  {v.hollowPrompt && (
                    <div className="rounded-md border border-orange-300/50 bg-[#180d07]/95 px-3.5 py-1.5 font-display text-xs font-bold tracking-wider text-orange-100 uppercase shadow-lg">
                      {v.hollowPrompt}
                    </div>
                  )}
                  {typeof v.hollowHoldProgress === 'number' && v.hollowHoldProgress > 0 && (
                    <div className="w-64 rounded-md border border-amber-300/50 bg-[#120b07]/95 px-3 py-2 shadow-xl">
                      <div className="text-center font-mono-tabular text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                        Reaching Him · {Math.round(v.hollowHoldProgress * 100)}%
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-900">
                        <div
                          className="h-full bg-amber-300 transition-all duration-75"
                          style={{ width: `${Math.min(100, v.hollowHoldProgress * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Mission 7 Part C: Hollow Calmed Badge */}
            {v.hollowCalmed && v.partCActive && !v.touchCutsceneActive && !v.ascentActive && (
              <div className="pointer-events-none fixed left-4 top-20 z-30 rounded border border-amber-300/45 bg-[#160f08]/90 px-2.5 py-1 font-mono-tabular text-[10px] font-bold tracking-[0.2em] text-amber-200 uppercase shadow-lg">
                {HOLLOW_CALMED_BADGE}
              </div>
            )}

            {/* Mission 7 Part C: The Touch (Warm Amber Letterbox Memory Reveal) */}
            {v.touchCutsceneActive && (
              <div
                role="dialog"
                aria-label="The Touch Memory Reveal"
                className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-between"
              >
                <div className="h-[11vh] w-full bg-black/95" />
                <div className="flex flex-1 flex-col items-center justify-end px-6 pb-6">
                  {v.touchMemoryTitle && !v.touchSubtitle && (
                    <div className="max-w-xl rounded-lg border border-amber-300/40 bg-[#160d06]/90 px-5 py-3 text-center shadow-2xl">
                      <div className="font-mono-tabular text-[10px] font-bold tracking-[0.26em] text-amber-300 uppercase">
                        Memory {(v.touchMemoryIndex ?? 0) + 1} / 6 · {v.touchMemoryTitle}
                      </div>
                      {v.touchMemoryCaption && (
                        <p className="mt-1 text-sm text-amber-50">{v.touchMemoryCaption}</p>
                      )}
                    </div>
                  )}
                  {v.touchSubtitle && (
                    <div className="max-w-xl rounded-lg border border-amber-300/45 bg-[#120b05]/92 px-5 py-3 text-center shadow-2xl">
                      <div className="font-mono-tabular text-[10px] font-bold tracking-[0.24em] text-amber-300 uppercase">
                        {v.touchSubtitle.speaker}
                      </div>
                      <p className="mt-1 font-display text-lg font-semibold text-amber-50">
                        &ldquo;{v.touchSubtitle.text}&rdquo;
                      </p>
                    </div>
                  )}
                </div>
                <div className="h-[11vh] w-full bg-black/95" />
              </div>
            )}

            {/* Mission 7 Part C: Ascent Shaft Quiet Progress */}
            {v.ascentActive && (
              <div className="pointer-events-none fixed inset-x-0 bottom-8 z-30 flex flex-col items-center px-4">
                <div className="w-full max-w-sm rounded-lg border border-amber-200/30 bg-[#0b0a0f]/88 px-4 py-2.5 text-center shadow-xl">
                  <div className="font-mono-tabular text-[10px] font-bold tracking-[0.25em] text-amber-200/90 uppercase">
                    Ascent Shaft · Sublevel {Math.round(-30 + 30 * (v.ascentProgress ?? 0))}
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                    <div
                      className="h-full bg-amber-300 transition-all duration-150"
                      style={{ width: `${Math.min(100, Math.max(0, (v.ascentProgress ?? 0) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        );
      })()}

      {/* Mission 7 Rooftop Ending: Complete Summary -> MISSION 8: GRAVITY -> TO BE CONTINUED */}
      {telemetry.mission.mission7RooftopEnding?.active && (() => {
        const re = telemetry.mission.mission7RooftopEnding;
        const s = re.summary;
        const mins = Math.floor((s?.elapsedSeconds ?? 0) / 60);
        const secs = Math.floor((s?.elapsedSeconds ?? 0) % 60);
        if (re.stage === 'mark') return null;
        if (re.stage === 'summary' && s) {
          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Mission 7 Complete"
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
            >
              <div className="w-full max-w-md rounded-xl border border-amber-300/50 bg-[#0a080d] p-6 text-center text-slate-100 shadow-2xl">
                <div className="font-mono-tabular text-[10px] font-bold tracking-[0.28em] text-amber-300 uppercase">
                  Campus Annex Roof
                </div>
                <h2 className="mt-2 font-display text-2xl font-extrabold tracking-wider text-white uppercase">
                  {MISSION_7_COMPLETE_TITLE}
                </h2>
                <div className="mt-5 grid grid-cols-2 gap-2.5 text-left text-xs">
                  <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                    <div className="text-[10px] text-slate-400 uppercase">Time</div>
                    <div className="mt-0.5 font-mono-tabular text-lg font-bold text-slate-100">
                      {mins}:{secs.toString().padStart(2, '0')}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                    <div className="text-[10px] text-slate-400 uppercase">GENESIS Logs</div>
                    <div className="mt-0.5 font-mono-tabular text-lg font-bold text-amber-300">
                      {s.logsFound} / {s.logsTotal}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                    <div className="text-[10px] text-slate-400 uppercase">Discards Calmed</div>
                    <div className="mt-0.5 font-mono-tabular text-lg font-bold text-emerald-300">
                      {s.discardsCalmed}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                    <div className="text-[10px] text-slate-400 uppercase">Discards KO&apos;d</div>
                    <div className="mt-0.5 font-mono-tabular text-lg font-bold text-amber-200">
                      {s.discardsKnockedOut}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-slate-950/90 px-3 py-2">
                    <div className="text-[10px] text-slate-400 uppercase">Rosa Calmed</div>
                    <div className="mt-0.5 font-mono-tabular text-sm font-bold text-amber-200">
                      {s.rosaCalmed ? 'Yes' : 'No'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-slate-950/90 px-3 py-2">
                    <div className="text-[10px] text-slate-400 uppercase">Discards Harmed</div>
                    <div className="mt-0.5 font-mono-tabular text-sm font-bold text-emerald-300 uppercase">
                      {s.discardsHarmed}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        }
        if (re.stage === 'm8_title') {
          return (
            <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-6 text-center">
              <div className="font-mono-tabular text-xs font-bold tracking-[0.34em] text-amber-300/80 uppercase">
                Next Chapter
              </div>
              <h2 className="mt-3 font-display text-5xl font-extrabold tracking-[0.16em] text-white uppercase">
                {MISSION_8_TITLE_CARD}
              </h2>
              <p className="mt-3 text-sm tracking-widest text-slate-300 uppercase">
                {MISSION_8_SUBTITLE}
              </p>
            </div>
          );
        }
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="To Be Continued"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4"
          >
            <div className="w-full max-w-sm rounded-xl border border-white/20 bg-[#07070b] p-7 text-center text-slate-100 shadow-2xl">
              <h2 className="font-display text-3xl font-extrabold tracking-[0.2em] text-white uppercase">
                {MISSION_7_PART_C_TBC}
              </h2>
              <p className="mt-2 text-xs text-slate-400">
                THE VAULT remains open beneath KILLA Tower in a quiet, safe state.
              </p>
              <button
                type="button"
                onClick={() => onDismissMission7RooftopEnding?.()}
                className="mt-6 w-full rounded-lg bg-amber-500 px-4 py-2.5 font-display text-xs font-bold tracking-wider text-slate-950 uppercase transition-colors hover:bg-amber-400"
              >
                Continue Free Roam
              </button>
            </div>
          </div>
        );
      })()}

      {/* Mission 8: GRAVITY Overlays */}
      {telemetry.mission.mission8?.active && (() => {
        const m8 = telemetry.mission.mission8;
        return (
          <>
            {/* Lightning Warning Flash */}
            {m8.lightningWarning && (
              <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 z-30 border-4 border-amber-200/75 bg-amber-100/8"
              />
            )}

            {/* Combat Status Badges (He's learning, Daybreak locked, Cry hint, Counter hint) */}
            {(m8.phase === 'phase1' || m8.phase === 'phase2' || m8.phase === 'phase3') && (
              <div className="pointer-events-none fixed inset-x-0 top-24 z-30 flex flex-col items-center gap-1.5 px-4">
                {m8.heIsLearning && (
                  <div className="rounded border border-amber-400/75 bg-slate-950/92 px-3 py-1 font-display text-xs font-bold tracking-[0.18em] text-amber-300 uppercase shadow-lg">
                    {MISSION_8_LEARNING_BADGE}
                  </div>
                )}
                {m8.showLearningDebug && (
                  <div className="rounded border border-cyan-400/50 bg-slate-950/92 px-2.5 py-0.5 font-mono-tabular text-[10px] text-cyan-200">
                    LEARN: {m8.learningMoveName || 'none'} ×{m8.learningRepeatCount} · MARK AIR{' '}
                    {Math.round(m8.markAirRatio * 100)}%
                    {m8.markRecoveringAir ? ' (RECOVER)' : ''}
                  </div>
                )}
                {m8.counterActive && m8.counterHint && (
                  <div className="rounded border border-rose-400/75 bg-[#190910]/94 px-3.5 py-1.5 text-center font-mono-tabular text-xs font-bold text-rose-200 shadow-xl">
                    {m8.counterHint}
                  </div>
                )}
                {m8.daybreakLocked && (
                  <div className="rounded border border-slate-500/70 bg-slate-950/90 px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                    Daybreak Offline · Thin Air
                  </div>
                )}
                {m8.cryWeakHint && (
                  <div className="rounded border border-sky-300/60 bg-slate-950/92 px-3 py-1 font-mono-tabular text-[11px] font-semibold text-sky-200">
                    {MISSION_8_CRY_THIN_AIR_HINT}
                  </div>
                )}
              </div>
            )}

            {/* The Choice: The Fall (Gold / Red Split Tone) */}
            {m8.phase === 'choice' && (
              <div
                aria-label="The Fall Choice"
                className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-end"
              >
                <div className="pointer-events-none fixed inset-0 flex">
                  <div className="h-full w-1/2 bg-gradient-to-r from-amber-500/22 via-amber-400/6 to-transparent" />
                  <div className="h-full w-1/2 bg-gradient-to-l from-red-700/26 via-red-600/8 to-transparent" />
                </div>
                <div className="relative z-10 mx-auto mb-16 flex w-full max-w-2xl flex-col items-center gap-3 px-4">
                  <div className="font-mono-tabular text-[11px] font-bold tracking-[0.3em] text-white uppercase drop-shadow">
                    The Fall
                  </div>
                  <div className="grid w-full grid-cols-2 gap-4">
                    <div className="rounded-lg border border-amber-300/70 bg-[#141008]/92 p-3.5 text-center shadow-xl">
                      <div className="font-display text-sm font-extrabold tracking-wider text-amber-300 uppercase">
                        Hold E (1s) · Spare
                      </div>
                      <div className="mt-1 text-[11px] text-amber-100/85">
                        Dive to catch Mark
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-900">
                        <div
                          className="h-full bg-amber-300 transition-all duration-75"
                          style={{ width: `${Math.min(100, Math.max(0, m8.choiceHoldSpare * 100))}%` }}
                        />
                      </div>
                    </div>
                    <div className="rounded-lg border border-red-400/70 bg-[#180709]/92 p-3.5 text-center shadow-xl">
                      <div className="font-display text-sm font-extrabold tracking-wider text-red-400 uppercase">
                        Hold Q (2s) · Absorb
                      </div>
                      <div className="mt-1 text-[11px] text-red-100/85">
                        Take his power
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-900">
                        <div
                          className="h-full bg-red-500 transition-all duration-75"
                          style={{ width: `${Math.min(100, Math.max(0, m8.choiceHoldAbsorb * 100))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Freefall Dive Ring & Countdown */}
            {m8.phase === 'dive' && (() => {
              const target = Math.max(1, m8.diveTargetMeters);
              const progress = Math.max(
                0,
                Math.min(1, 1 - m8.diveDistanceMeters / target),
              );
              const ringCirc = 2 * Math.PI * 36;
              return (
                <div className="pointer-events-none fixed inset-x-0 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-2">
                  <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-slate-950/75">
                    <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
                      <circle
                        cx="44"
                        cy="44"
                        r="36"
                        fill="none"
                        stroke="rgba(255,255,255,0.16)"
                        strokeWidth="6"
                      />
                      <circle
                        cx="44"
                        cy="44"
                        r="36"
                        fill="none"
                        stroke={m8.diveBoostActive ? '#fef08a' : '#fbbf24'}
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={ringCirc}
                        strokeDashoffset={ringCirc * (1 - progress)}
                      />
                    </svg>
                    <div className="absolute flex flex-col items-center">
                      <span className="font-mono-tabular text-base font-extrabold text-white">
                        {Math.round(m8.diveDistanceMeters)}m
                      </span>
                      <span className="font-mono-tabular text-[10px] font-bold text-amber-300">
                        {m8.diveTimeRemaining.toFixed(1)}s
                      </span>
                    </div>
                  </div>
                  <div className="rounded border border-amber-300/60 bg-slate-950/90 px-3 py-1 font-mono-tabular text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                    WASD / Mouse Steer · Shift Boost · Catch Mark
                  </div>
                  {m8.diveFailedFlash && (
                    <div className="rounded border border-rose-400 bg-rose-950/95 px-3 py-1 font-display text-xs font-bold tracking-wider text-rose-200 uppercase">
                      Missed — Retrying Dive
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Mission 8 Complete Card */}
            {m8.phase === 'complete' && m8.stats && (() => {
              const s = m8.stats;
              const mins = Math.floor(s.elapsedSeconds / 60);
              const secs = Math.floor(s.elapsedSeconds % 60);
              return (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Mission 8 Complete"
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4"
                >
                  <div className="w-full max-w-md rounded-xl border border-amber-300/50 bg-[#0a080f] p-6 text-center text-slate-100 shadow-2xl">
                    <div className="font-mono-tabular text-[10px] font-bold tracking-[0.28em] text-amber-300 uppercase">
                      Act III Finale
                    </div>
                    <h2 className="mt-2 font-display text-2xl font-extrabold tracking-wider text-white uppercase">
                      {MISSION_8_COMPLETE_TITLE}
                    </h2>
                    <div className="mt-5 grid grid-cols-2 gap-2.5 text-left text-xs">
                      <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                        <div className="text-[10px] text-slate-400 uppercase">Time</div>
                        <div className="mt-0.5 font-mono-tabular text-lg font-bold text-white">
                          {mins}:{secs.toString().padStart(2, '0')}
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                        <div className="text-[10px] text-slate-400 uppercase">Parries</div>
                        <div className="mt-0.5 font-mono-tabular text-lg font-bold text-amber-300">
                          {s.parries}
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                        <div className="text-[10px] text-slate-400 uppercase">Highest Altitude</div>
                        <div className="mt-0.5 font-mono-tabular text-lg font-bold text-sky-300">
                          {Math.round(s.highestAltitude)}m
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/10 bg-slate-950/90 p-3">
                        <div className="text-[10px] text-slate-400 uppercase">Choice</div>
                        <div
                          className={`mt-0.5 font-mono-tabular text-lg font-bold uppercase ${
                            s.choice === 'spared' ? 'text-amber-300' : 'text-red-400'
                          }`}
                        >
                          {s.choice}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* ACT III COMPLETE */}
            {m8.phase === 'act3_end' && (
              <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/94 p-6 text-center">
                <h2 className="font-display text-4xl font-extrabold tracking-[0.22em] text-amber-300 uppercase">
                  {MISSION_8_ACT3_COMPLETE_TITLE}
                </h2>
              </div>
            )}

            {/* DAYS LATER... */}
            {m8.phase === 'days_later' && (
              <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/96 p-6 text-center">
                <h2 className="font-display text-3xl font-bold tracking-[0.3em] text-slate-100 uppercase">
                  {MISSION_8_DAYS_LATER_CARD}
                </h2>
              </div>
            )}

            {/* TO BE CONTINUED */}
            {m8.phase === 'tbc' && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="To Be Continued"
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/94 p-4"
              >
                <div className="w-full max-w-sm rounded-xl border border-white/20 bg-[#07070b] p-7 text-center text-slate-100 shadow-2xl">
                  <h2 className="font-display text-3xl font-extrabold tracking-[0.2em] text-white uppercase">
                    {MISSION_8_TBC_CARD}
                  </h2>
                  <p className="mt-2 text-xs text-slate-400">
                    The skies over Meridian are quiet. Return to THE NEST or soar into THE STRATOSPHERE.
                  </p>
                  <button
                    type="button"
                    onClick={() => onDismissMission8Ending?.()}
                    className="mt-6 w-full rounded-lg bg-amber-500 px-4 py-2.5 font-display text-xs font-bold tracking-wider text-slate-950 uppercase transition-colors hover:bg-amber-400"
                  >
                    Continue Free Roam
                  </button>
                </div>
              </div>
            )}
          </>
        );
      })()}

      {/* Loadout Overflow Modal: FIVE POWERS, FOUR SLOTS */}
      {telemetry.mission.loadoutOverflowOpen && (() => {
        const allPowers = (telemetry.allHeroPowers ?? telemetry.heroPowers).filter(
          (p) => p.unlocked,
        );
        const equipped = telemetry.heroPowers.filter((p) => p.equipped);
        const equippedIds = new Set(equipped.map((p) => p.powerId));
        const unequipped = allPowers.filter((p) => !equippedIds.has(p.powerId));
        const swapCandidate = unequipped[0] ?? null;
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Loadout Overflow"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/86 p-4"
          >
            <div className="w-full max-w-lg rounded-xl border border-amber-400/55 bg-[#090c14] p-6 text-slate-100 shadow-2xl">
              <div className="text-center">
                <h2 className="font-display text-xl font-extrabold tracking-wider text-amber-300 uppercase">
                  {MISSION_8_LOADOUT_OVERFLOW_TITLE}
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  {MISSION_8_LOADOUT_OVERFLOW_SUB}
                </p>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {equipped.map((slotPower, idx) => (
                  <button
                    key={`ov-${idx}-${slotPower.powerId}`}
                    type="button"
                    onClick={() => {
                      if (swapCandidate) {
                        onAssignLoadoutSlot?.(idx, swapCandidate.powerId);
                      }
                    }}
                    className="flex flex-col items-start rounded-lg border border-white/15 bg-slate-900/90 p-3 text-left transition-colors hover:border-amber-300/70 hover:bg-slate-800/90"
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="font-mono-tabular text-[10px] font-bold text-amber-300">
                        SLOT {idx + 1}
                      </span>
                      <span className="text-[10px] text-rose-300 uppercase">
                        {swapCandidate ? 'Leave Out' : 'Equipped'}
                      </span>
                    </div>
                    <div className="mt-1 font-display text-sm font-bold text-white">
                      {slotPower.name}
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-[10px] text-slate-400 uppercase">
                      {slotPower.variant === 'scorched'
                        ? 'Absorbed Form'
                        : slotPower.variant === 'resonance'
                          ? 'Spared Form'
                          : slotPower.heroId}
                    </div>
                  </button>
                ))}
              </div>
              {swapCandidate && (
                <div className="mt-3 rounded-lg border border-sky-400/40 bg-sky-950/35 p-3 text-xs">
                  <div className="font-mono-tabular text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                    Waiting to Equip (click any slot above to swap in)
                  </div>
                  <div className="mt-1 font-display text-sm font-bold text-white">
                    {swapCandidate.name}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-slate-300 uppercase">
                    {swapCandidate.variant === 'scorched'
                      ? 'Absorbed Form'
                      : swapCandidate.variant === 'resonance'
                        ? 'Spared Form'
                        : swapCandidate.heroId}
                  </div>
                </div>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => onCloseLoadoutOverflow?.()}
                  className="rounded-lg bg-amber-500 px-4 py-2 font-display text-xs font-bold tracking-wider text-slate-950 uppercase hover:bg-amber-400"
                >
                  Confirm Loadout
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
