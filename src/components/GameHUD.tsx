import {
  AlertTriangle,
  CloudFog,
  CloudLightning,
  CloudRain,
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
  AbilityId,
  CharacterQualityLevel,
  ControlModePreference,
  DestructionLevel,
  GraphicsQualityPreference,
  MobileControlSettings,
  NightModeOverride,
  PlayerTelemetry,
  ShadowsOverride,
  WeatherOverride,
} from '../game/types';
import { HeroPowerBar } from './HeroPowerBar';
import { MinimapHUD } from './MinimapHUD';
import { ObjectiveHUD } from './ObjectiveHUD';

interface GameHUDProps {
  telemetry: PlayerTelemetry;
  controlsExpanded: boolean;
  showPerfCounter: boolean;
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
    title: 'Movement',
    items: [
      { keys: 'WASD', label: 'Move' },
      { keys: 'Shift', label: 'Dash (Tap) / Sprint / Boost' },
      { keys: 'Space / Ctrl', label: 'Jump / Crouch / Alt' },
      { keys: 'R', label: 'Respawn' },
    ],
  },
  {
    title: 'Abilities',
    items: [
      { keys: '1–4', label: 'Select Ability' },
      { keys: 'LMB', label: 'Cast / Throw / Flash' },
      { keys: '2x Space / F', label: 'Toggle / Exit Flight' },
      { keys: 'X', label: 'Flash Travel (Air)' },
      { keys: 'T', label: 'TK / Flame Nova' },
      { keys: 'Q / RMB', label: 'Melee Strike' },
      { keys: 'G', label: 'Kinetic Guard' },
    ],
  },
  {
    title: 'Vehicles',
    items: [
      { keys: 'Enter / E', label: 'Enter or Exit Vehicle' },
      { keys: 'F', label: 'Car Horn (Driving)' },
      { keys: 'C / Tab', label: 'Follow / Wide / Cockpit' },
      { keys: 'MMB', label: 'Recentre Camera' },
    ],
  },
  {
    title: 'Interaction',
    items: [
      { keys: 'E', label: 'Lift / Sync Node / Interact' },
      { keys: 'M', label: 'Meridian Telemetry Map' },
      { keys: 'K', label: 'Hero Customize' },
      { keys: 'B / 5–8', label: 'Emotes' },
      { keys: 'H', label: 'Hide / Show Mobile UI' },
      { keys: 'P', label: 'Controls & Settings' },
      { keys: 'F3', label: 'Perf Panel' },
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
}: GameHUDProps) {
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
    telemetry.mission.mode === 'mission5_part_b';
  const isHideoutMode = telemetry.mission.mode === 'hales_hideout';
  const isPartB = telemetry.mission.mode === 'mission1_part_b';
  const isMission2 = telemetry.mission.mode === 'mission2_part_a';
  const isMission2B = telemetry.mission.mode === 'mission2_part_b';
  const isMission3A = telemetry.mission.mode === 'mission3_part_a';
  const isMission3B = telemetry.mission.mode === 'mission3_part_b';
  const isMission4A = telemetry.mission.mode === 'mission4_part_a';
  const isMission5A = telemetry.mission.mode === 'mission5_part_a';
  const isMission5B = telemetry.mission.mode === 'mission5_part_b';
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
        ? 'Decrypts KILLA archive & grants +40 Embers'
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

      <div className="safe-area-hud pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
        {/* Top HUD Grid: Left (Player Card + Minimap), Center (Dynamic Alerts), Right (Vitals + Compact F3) */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1.5 sm:gap-x-3 md:grid-cols-[auto_minmax(0,1fr)_auto]">
          {/* Top-Left: Compact Player Card (Hidden cleanly during opening cutscene) */}
          {!isCutscene && (
            <div className="col-start-1 row-start-1 min-w-0">
              <div className="pointer-events-auto w-full max-w-[234px] rounded-lg border border-cyan-400/20 bg-[#060d18]/92 px-2 py-1.5 shadow-lg sm:max-w-[258px] sm:px-3 sm:py-2">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="min-w-0">
                    <h1 className="font-display text-sm leading-none font-bold tracking-wider text-white sm:text-lg">
                      PHONIX
                    </h1>
                    <div className="mt-0.5 font-mono-tabular text-[9px] tracking-widest text-cyan-400/80 uppercase">
                      {isMissionMode
                        ? telemetry.mission.partLabel || 'Mission 1 · Labs'
                        : isHideoutMode
                          ? "Hale's Hideout · Line 4"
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
                    </div>
                  )}
                </div>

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
                        {act2.embers} Embers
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
          {!isMissionMode && !isHideoutMode && (
            <div className="col-start-1 row-start-2 hidden justify-self-start sm:block">
              <MinimapHUD telemetry={telemetry} onOpenMap={onOpenMap} />
            </div>
          )}

          {/* Top-Center: Boss Bar, Banners, Emergency Status & Active Enemy Target */}
          {hasCenterAlert && (
            <div
              className={`col-span-2 row-start-3 flex w-full flex-col items-center gap-1.5 justify-self-center sm:row-start-2 md:col-span-1 md:col-start-2 md:row-start-1 md:row-span-2 ${
                bossBar ? 'max-w-[380px]' : 'max-w-[260px]'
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

              {telemetry.mission.blinkScarTutorial && (
                <div className="max-w-[360px] rounded-lg border border-teal-400 bg-[#051218]/96 px-4 py-3 text-center shadow-[0_0_32px_rgba(20,184,166,0.5)]">
                  <div className="font-display text-xs font-extrabold tracking-[0.2em] text-teal-300 uppercase">
                    BLINK SCAR
                  </div>
                  <p className="mt-1 text-xs leading-snug text-slate-100">
                    Emily is about to appear here. Dodge, or hit her the moment she arrives.
                  </p>
                  <div className="mt-2 font-mono-tabular text-[10px] text-teal-200/80 uppercase">
                    Shift: Dodge · Left-Click / Q: Perfect Counter · Press Enter to resume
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
                    REBIRTH UNLOCKED: When your health reaches zero, you rise again. Once per encounter.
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
                      +{act2.activeStreetEvent.rewardEmbers} Embers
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
                      +${telemetry.shops.courier.rewardCredits} · +{telemetry.shops.courier.rewardEmbers}E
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
          <div className="col-start-2 row-start-1 flex flex-col items-end gap-1.5 justify-self-end md:col-start-3">
            {isMissionMode && <ObjectiveHUD mission={telemetry.mission} />}
            {!isCutscene && (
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
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-sm bg-slate-800">
                  <div
                    className={`h-full origin-left transition-transform duration-150 ${
                      healthPct <= 30 ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                    style={{ transform: `scaleX(${healthPct / 100})` }}
                  />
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
                    title="Use Nano-Medkit (Z)"
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono-tabular font-semibold transition-colors ${
                      telemetry.shops.buffs.medkitCharges > 0
                        ? 'border-teal-400/55 bg-teal-500/15 text-teal-200 hover:bg-teal-500/25'
                        : 'cursor-not-allowed border-white/10 bg-slate-900 text-slate-500'
                    }`}
                  >
                    <HeartPulse className="h-2.5 w-2.5 shrink-0" />
                    <span>
                      Z · {telemetry.shops.buffs.medkitCharges}/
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
              <div className="mt-0.5">
              <div
                aria-label="Performance metrics"
                className="inline-flex flex-wrap items-center justify-end gap-x-1.5 gap-y-0.5 rounded border border-white/12 bg-slate-950/85 px-2 py-0.5 font-mono-tabular text-[10px] text-slate-200 shadow-md whitespace-nowrap"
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
              </div>
            )}
          </div>
        </div>

        {/* Center Reticle + Context-Only Aim Hints */}
        {showReticle && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
          >
            <div
              className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                telemetry.selectedAbility === 'fire'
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
                  telemetry.selectedAbility === 'fire'
                    ? 'bg-orange-400'
                    : telemetry.selectedAbility === 'lightning'
                      ? 'bg-sky-300'
                      : telemetry.selectedAbility === 'telekinesis'
                        ? 'bg-cyan-300'
                        : 'bg-white'
                }`}
              />
            </div>
            {telemetry.telekinesisTarget && (
              <div className="mt-3.5 rounded-md border border-white/15 bg-slate-950/90 px-2.5 py-1 text-[11px] whitespace-nowrap text-slate-100 shadow-lg">
                <span className="font-semibold text-sky-300">
                  {telemetry.telekinesisTarget.name}
                </span>
                <span className="mx-1.5 text-slate-600">·</span>
                {telemetry.telekinesisTarget.isHeld ? (
                  <span className="font-medium text-amber-300">
                    LMB Throw · {isMissionMode ? 'RMB' : 'E'} Drop
                  </span>
                ) : (
                  <span
                    className={
                      telemetry.telekinesisTarget.canAfford
                        ? 'font-medium text-sky-200'
                        : 'font-medium text-rose-400'
                    }
                  >
                    {isMissionMode ? 'RMB Pick Up' : `E Lift (${telemetry.telekinesisTarget.liftCost})`}
                  </span>
                )}
              </div>
            )}
            {telemetry.flightFlash && (
              <div className="mt-2.5 rounded-md border border-sky-400/35 bg-slate-950/90 px-2.5 py-1 text-[11px] whitespace-nowrap text-slate-100 shadow-lg">
                <span className="font-semibold text-amber-300">
                  {telemetry.selectedAbility === 'flight' ? 'LMB / X' : 'X'}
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
                Punch / Attack (LMB or Q) to Break Out!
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

          {!isCutscene &&
            !showTouchControls &&
            (telemetry.mission.mode === 'open_world' ||
              telemetry.mission.mode === 'mission3_part_b') &&
            telemetry.heroPowers.length > 0 && (
              <HeroPowerBar
                powers={telemetry.heroPowers}
                onTriggerSlot={(slot) => onTriggerHeroPower?.(slot)}
              />
            )}

          {!isCutscene && !showTouchControls && (
            <div className="relative flex w-full flex-col items-center gap-1.5 lg:block">
            {/* Slim Ability Selection Bar */}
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
                  Press P or Esc to return to gameplay · H hides/shows Mobile UI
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
    </>
  );
}
