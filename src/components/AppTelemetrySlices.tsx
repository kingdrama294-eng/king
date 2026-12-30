import { memo, useMemo } from 'react';
import { AudioBusVolumes } from '../game/audio/SoundManifest';
import { loadStorySave } from '../game/mission/StorySave';
import { loadSavedCameraComfort } from '../game/QualitySettings';
import {
  TelemetryStore,
  useTelemetry,
  useTelemetrySelector,
} from '../game/TelemetryStore';
import {
  AbilityId,
  Act2MissionId,
  BossOrderEntry,
  CameraComfortSettings,
  CameraDebugTelemetry,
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
  ShadowsOverride,
  ToneCounts,
  UpgradeId,
  VaultFragmentId,
  WeatherOverride,
} from '../game/types';
import { BossChoiceOverlay } from './BossChoiceOverlay';
import { CharacterCustomizeModal } from './CharacterCustomizeModal';
import { DevJumpTargetId, DevMenuModal } from './DevMenuModal';
import { DialogueOverlay } from './DialogueOverlay';
import { GameHUD } from './GameHUD';
import { GameOverOverlay } from './GameOverOverlay';
import { HideoutModalTab, HideoutOverlayModal } from './HideoutOverlayModal';
import { MissionCompleteOverlay } from './MissionCompleteOverlay';
import { MobileTouchControls } from './MobileTouchControls';
import { NewsBroadcastOverlay } from './NewsBroadcastOverlay';
import { PauseMenuModal } from './PauseMenuModal';
import { ShopOverlayModal } from './ShopOverlayModal';
import { TitleScreen } from './TitleScreen';
import { VehicleShowroomModal } from './VehicleShowroomModal';
import { WorldMapModal } from './WorldMapModal';

// Selective memoization so unrelated shell updates never reconcile heavy modals/overlays
export const MemoVehicleShowroomModal = memo(VehicleShowroomModal);
const MemoTitleScreen = memo(TitleScreen);
const MemoGameHUD = memo(GameHUD);
const MemoNewsBroadcastOverlay = memo(NewsBroadcastOverlay);
const MemoDialogueOverlay = memo(DialogueOverlay);
const MemoBossChoiceOverlay = memo(BossChoiceOverlay);
const MemoMissionCompleteOverlay = memo(MissionCompleteOverlay);
const MemoGameOverOverlay = memo(GameOverOverlay);
const MemoMobileTouchControls = memo(MobileTouchControls);
const MemoPauseMenuModal = memo(PauseMenuModal);
const MemoDevMenuModal = memo(DevMenuModal);
const MemoHideoutOverlayModal = memo(HideoutOverlayModal);
const MemoShopOverlayModal = memo(ShopOverlayModal);
const MemoCharacterCustomizeModal = memo(CharacterCustomizeModal);
const MemoWorldMapModal = memo(WorldMapModal);

export interface LiveTitleScreenProps {
  store: TelemetryStore;
  saveRev: number;
  onNewGame: () => void;
  onContinue: () => void;
  onDeleteSave: () => void;
  onChangeMouseSensitivity: (value: number) => void;
  onChangeMasterVolume: (value: number) => void;
  onToggleMute: () => void;
}

export const LiveTitleScreen = memo(function LiveTitleScreen({
  store,
  saveRev,
  ...handlers
}: LiveTitleScreenProps) {
  const mouseSensitivity = useTelemetrySelector(
    store,
    (t) => t.combat.mouseSensitivity,
  );
  const masterVolume = useTelemetrySelector(
    store,
    (t) => t.combat.audioVolumes.master,
  );
  const soundMuted = useTelemetrySelector(store, (t) => t.combat.soundMuted);
  const currentSave = useMemo(() => {
    void saveRev;
    return loadStorySave();
  }, [saveRev]);

  return (
    <MemoTitleScreen
      hasSave={currentSave !== null}
      savedCheckpoint={currentSave?.checkpoint ?? null}
      mouseSensitivity={mouseSensitivity}
      masterVolume={masterVolume}
      soundMuted={soundMuted}
      {...handlers}
    />
  );
});

export interface LiveGameHudProps {
  store: TelemetryStore;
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
  onUpdateCameraComfort: (patch: Partial<CameraComfortSettings>) => void;
  onToggleReducedMotion: (enabled: boolean) => void;
  onToggleFullscreen: () => void;
  onReturnToTitle: () => void;
  onCancelFlightChallenge: () => void;
  onSetNightModeOverride: (mode: NightModeOverride) => void;
  onSetWeatherOverride: (mode: WeatherOverride) => void;
  onUseMedkit: () => void;
  onTriggerHeroPower: (slot: number) => void;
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

export const LiveGameHud = memo(function LiveGameHud({
  store,
  ...props
}: LiveGameHudProps) {
  const telemetry = useTelemetry(store);
  return <MemoGameHUD telemetry={telemetry} {...props} />;
});

export const LiveNewsBroadcastOverlay = memo(function LiveNewsBroadcastOverlay({
  store,
}: {
  store: TelemetryStore;
}) {
  const news = useTelemetrySelector(
    store,
    (t) => t.mission.newsBroadcast,
    (a, b) => a?.headline === b?.headline && a?.ticker === b?.ticker,
  );
  if (!news) return null;
  return <MemoNewsBroadcastOverlay headline={news.headline} ticker={news.ticker} />;
});

export const LiveDialogueOverlay = memo(function LiveDialogueOverlay({
  store,
  onAdvance,
}: {
  store: TelemetryStore;
  onAdvance: () => void;
}) {
  const dialogue = useTelemetrySelector(
    store,
    (t) => t.mission.activeDialogue,
    (a, b) => a?.id === b?.id && a?.text === b?.text,
  );
  const hasChoice = useTelemetrySelector(
    store,
    (t) => Boolean(t.mission.activeDialogueChoice),
  );
  const commsIconOverride = useTelemetrySelector(
    store,
    (t) => t.mission.commsIconOverride ?? null,
  );
  if (!dialogue || hasChoice) return null;
  return (
    <MemoDialogueOverlay
      dialogue={dialogue}
      commsIconOverride={commsIconOverride}
      onAdvance={onAdvance}
    />
  );
});

export const LiveBossChoiceOverlay = memo(function LiveBossChoiceOverlay({
  store,
  onCutString,
}: {
  store: TelemetryStore;
  onCutString?: (index: number) => void;
}) {
  const choice = useTelemetrySelector(store, (t) => t.mission.bossChoice);
  if (!choice) return null;
  return <MemoBossChoiceOverlay choice={choice} onCutString={onCutString} />;
});

export const LiveMissionCompleteOverlay = memo(
  function LiveMissionCompleteOverlay({
    store,
    getSavedStatsSummary,
    isStoryTransitionMode,
    onAdvanceToNextChapter,
    onStartMission2PartA,
    onContinueToOpenWorld,
    onCompleteMission3ToCity,
    onCompleteMission4ToCity,
    onCompleteMission5ToCity,
    onCompleteMission6ToCity,
    onReturnToTitle,
  }: {
    store: TelemetryStore;
    getSavedStatsSummary: () => Parameters<
      typeof MissionCompleteOverlay
    >[0]['savedStats'];
    isStoryTransitionMode: boolean;
    onAdvanceToNextChapter: () => void;
    onStartMission2PartA: () => void;
    onContinueToOpenWorld: () => void;
    onCompleteMission3ToCity: () => void;
    onCompleteMission4ToCity: () => void;
    onCompleteMission5ToCity: () => void;
    onCompleteMission6ToCity: () => void;
    onReturnToTitle: () => void;
  }) {
    const mission = useTelemetrySelector(store, (t) => t.mission);
    return (
      <MemoMissionCompleteOverlay
        mission={mission}
        savedStats={getSavedStatsSummary()}
        isStoryTransitionMode={isStoryTransitionMode}
        onAdvanceToNextChapter={onAdvanceToNextChapter}
        onStartMission2PartA={onStartMission2PartA}
        onContinueToOpenWorld={onContinueToOpenWorld}
        onCompleteMission3ToCity={onCompleteMission3ToCity}
        onCompleteMission4ToCity={onCompleteMission4ToCity}
        onCompleteMission5ToCity={onCompleteMission5ToCity}
        onCompleteMission6ToCity={onCompleteMission6ToCity}
        onReturnToTitle={onReturnToTitle}
      />
    );
  },
);

export const LiveGameOverOverlay = memo(function LiveGameOverOverlay({
  store,
  onRestartCheckpoint,
  onQuitToTitle,
}: {
  store: TelemetryStore;
  onRestartCheckpoint: () => void;
  onQuitToTitle: () => void;
}) {
  const partLabel = useTelemetrySelector(store, (t) => t.mission.partLabel);
  return (
    <MemoGameOverOverlay
      partLabel={partLabel}
      onRestartCheckpoint={onRestartCheckpoint}
      onQuitToTitle={onQuitToTitle}
    />
  );
});

export interface LiveMobileTouchControlsProps {
  store: TelemetryStore;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  modalOpen: boolean;
  onToggleFullscreen: () => void;
  onToggleTouchControlsVisible: () => void;
  onOpenSettings: () => void;
  onResetPlayer: () => void;
  onSelectAbility: (id: AbilityId) => void;
  onToggleFlight: () => void;
  onMoveStick: (x: number, y: number, edgeSprint: boolean) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onJumpChange: (pressed: boolean) => void;
  onDescendChange: (pressed: boolean) => void;
  onSprintToggle: (pressed: boolean) => void;
  onAttackDown: () => void;
  onAttackUp: () => void;
  onMelee: () => void;
  onGuard: () => void;
  onInteract: () => void;
  onInteractHoldChange: (pressed: boolean) => void;
  onSpecial: () => void;
  onFlashTravel: () => void;
  onDriveInput: (patch: {
    throttle?: number;
    steer?: number;
    boost?: boolean;
    handbrake?: boolean;
  }) => void;
  onHonkHorn: () => void;
  onToggleRideCamera: () => void;
}

export const LiveMobileTouchControls = memo(function LiveMobileTouchControls({
  store,
  ...props
}: LiveMobileTouchControlsProps) {
  const telemetry = useTelemetry(store);
  return <MemoMobileTouchControls telemetry={telemetry} {...props} />;
});

export const LivePauseMenuModal = memo(function LivePauseMenuModal({
  store,
  open,
  onResume,
  onRestartCheckpoint,
  onChangeMouseSensitivity,
  onChangeAudioVolume,
  onUpdateCameraComfort,
  onToggleReducedMotion,
  onToggleMute,
  onToggleTutorialPrompts,
  onQuitToTitle,
}: {
  store: TelemetryStore;
  open: boolean;
  onResume: () => void;
  onRestartCheckpoint: () => void;
  onChangeMouseSensitivity: (value: number) => void;
  onChangeAudioVolume: (bus: keyof AudioBusVolumes, value: number) => void;
  onUpdateCameraComfort: (patch: Partial<CameraComfortSettings>) => void;
  onToggleReducedMotion: (enabled: boolean) => void;
  onToggleMute: () => void;
  onToggleTutorialPrompts?: (show: boolean) => void;
  onQuitToTitle: () => void;
}) {
  const mouseSensitivity = useTelemetrySelector(
    store,
    (t) => t.combat.mouseSensitivity,
  );
  const audioVolumes = useTelemetrySelector(store, (t) => t.combat.audioVolumes);
  const soundMuted = useTelemetrySelector(store, (t) => t.combat.soundMuted);
  const cameraComfort = useTelemetrySelector(
    store,
    (t) => t.cameraComfort,
  );
  const showTutorialPrompts = useTelemetrySelector(
    store,
    (t) => t.act2.showTutorialPrompts ?? true,
  );
  const nestClockLabel = useTelemetrySelector(store, (t) =>
    t.mission.mode === 'hales_hideout' && t.act2.nest
      ? `THE NEST · ${t.act2.nest.clockText} (${t.act2.nest.phase})`
      : null,
  );
  const fallbackComfort = useMemo(() => loadSavedCameraComfort(), []);
  if (!open) return null;
  return (
    <MemoPauseMenuModal
      open={open}
      mouseSensitivity={mouseSensitivity}
      audioVolumes={audioVolumes}
      soundMuted={soundMuted}
      cameraComfort={cameraComfort ?? fallbackComfort}
      showTutorialPrompts={showTutorialPrompts}
      onToggleTutorialPrompts={onToggleTutorialPrompts}
      nestClockLabel={nestClockLabel}
      onResume={onResume}
      onRestartCheckpoint={onRestartCheckpoint}
      onChangeMouseSensitivity={onChangeMouseSensitivity}
      onChangeAudioVolume={onChangeAudioVolume}
      onUpdateCameraComfort={onUpdateCameraComfort}
      onToggleReducedMotion={onToggleReducedMotion}
      onToggleMute={onToggleMute}
      onQuitToTitle={onQuitToTitle}
    />
  );
});

export const LiveDevMenuModal = memo(function LiveDevMenuModal({
  store,
  open,
  onJumpTo,
  onToggleInvincibility,
  onUnlockAllPowers,
  onToggleShowHitboxes,
  onUnlockAllMoves,
  onAddEmbers,
  onCollectAllFiles,
  onToggleAct2Complete,
  onSetHeroChoice,
  onOpenShowroom,
  onUpdateCameraDebug,
  onFillEmberGauge,
  onEmptyEmberGauge,
  onAdjustEmberSegments,
  onSetBurnout,
  onTriggerAshed,
  onToggleRebirthUnbound,
  onTriggerIgniteInstant,
  onToggleDevFusions,
  onSetToneCounts,
  onResetTutorialPrompts,
  onSetBossOrder,
  onToggleVaultFragment,
  onTriggerMarkSightingNow,
  onTriggerChoiceMoment,
  onTriggerForeshadow,
  onJumpToFakeHale,
  onFightBossWithPrevious,
  onUnlockBrianPower,
  onTriggerSonicBoom,
  onToggleInfiniteHeat,
  onInstantOverheat,
  onTriggerDaybreak,
  onToggleSungazeForm,
  onToggleShowHeatValues,
  onToggleShowCollision,
  onRunSkywayValidator,
  onTeleportSkywaySegment,
  onTeleportSkywayBridgeMiddle,
  onRunSkywayFallTest,
  onSetTrafficDensity,
  onToggleWorldPlanOverlay,
  onRunWorldValidator,
  onTriggerConfessionNow,
  onTriggerConfessionChoice,
  onSetNestTimeOfDay,
  onToggleNestDayCycle,
  onUnlockAllNestSpaces,
  onReplayBroadcast,
  onJumpToVaultSublevel,
  onSpawnTrainingYardDiscard,
  onToggleVaultDiscardAi,
  onToggleVaultDiscardDebug,
  onToggleVaultNoiseMeter,
  onGiveOrRemoveVaultLogs,
  onCalmAllVaultDiscards,
  onKnockOutAllVaultDiscards,
  onPlayVaultFinalLog,
  onToggleVaultRosaState,
  onToggleVaultShowAllPodNotes,
  onSetKaiChoice,
  onJumpToVaultRoom,
  onStartMission7PartC,
  onStartMission7RooftopEnding,
  onSetHollowAgitation,
  onToggleRosaCalmed,
  onSetHaleConfession,
  onSetHeroChoiceForTest,
  onToggleUndergroundOverlay,
  onToggleUnlockSealedDoors,
  onToggleRooftopRain,
  onToggleMission8Storm,
  onTeleportServiceAnnex,
  onTeleportCampusAnnexRoof,
  onTeleportFoundersLanding,
  onTeleportArenaTunnel,
  onTeleportAscentShaft,
  onStartMission8,
  onJumpMission8Phase,
  onTriggerMission8Counter,
  onTeleportStratosphere,
  onToggleThinAir,
  onToggleAirDebug,
  onToggleLearningDebug,
  onSetMarkOutcome,
  onOpenLoadoutOverflow,
  onTeleportBayTarget,
  onToggleIslandFogGate,
  onToggleWaterRoutesOverlay,
  onSpawnPatrolBoat,
  onToggleBoatRadii,
  onToggleInfiniteBreath,
  onClose,
}: {
  store: TelemetryStore;
  open: boolean;
  onJumpTo: (target: DevJumpTargetId) => void;
  onToggleInvincibility: () => void;
  onUnlockAllPowers: () => void;
  onToggleShowHitboxes?: () => void;
  onUnlockAllMoves?: () => void;
  onAddEmbers: () => void;
  onCollectAllFiles: () => void;
  onToggleAct2Complete: (id: Act2MissionId) => void;
  onSetHeroChoice: (heroId: HeroId, outcome: 'spared' | 'absorbed' | null) => void;
  onOpenShowroom: () => void;
  onUpdateCameraDebug: (patch: Partial<CameraDebugTelemetry>) => void;
  onFillEmberGauge?: () => void;
  onEmptyEmberGauge?: () => void;
  onAdjustEmberSegments?: (delta: number) => void;
  onSetBurnout?: (active: boolean) => void;
  onTriggerAshed?: () => void;
  onToggleRebirthUnbound?: () => void;
  onTriggerIgniteInstant?: () => void;
  onToggleDevFusions?: () => void;
  onSetToneCounts?: (counts: ToneCounts) => void;
  onResetTutorialPrompts?: () => void;
  onSetBossOrder?: (order: BossOrderEntry[]) => void;
  onToggleVaultFragment?: (fragmentId: VaultFragmentId) => void;
  onTriggerMarkSightingNow?: () => void;
  onTriggerChoiceMoment?: (hero: 'drake' | 'emily' | 'kai' | 'brian') => void;
  onTriggerForeshadow?: (mission: 'm3' | 'm4' | 'm5' | 'm6', level: 1 | 2 | 3 | 4) => void;
  onJumpToFakeHale?: () => void;
  onFightBossWithPrevious?: (
    boss: 'drake' | 'emily' | 'kai' | 'brian',
    prevHero: HeroId | null,
    prevOutcome: 'spared' | 'absorbed',
  ) => void;
  onUnlockBrianPower?: (outcome: 'spared' | 'absorbed') => void;
  onTriggerSonicBoom?: () => void;
  onToggleInfiniteHeat?: () => void;
  onInstantOverheat?: () => void;
  onTriggerDaybreak?: () => void;
  onToggleSungazeForm?: (form: 'sungaze_pinpoint' | 'sungaze_sunbeam' | 'sungaze_daybreak') => void;
  onToggleShowHeatValues?: () => void;
  onToggleShowCollision?: () => void;
  onRunSkywayValidator?: () => void;
  onTeleportSkywaySegment?: (index: number) => void;
  onTeleportSkywayBridgeMiddle?: () => void;
  onRunSkywayFallTest?: () => void;
  onSetTrafficDensity?: (density: number) => void;
  onToggleWorldPlanOverlay?: () => void;
  onRunWorldValidator?: () => void;
  onTriggerConfessionNow?: () => void;
  onTriggerConfessionChoice?: (choice: import('../game/types').HaleConfessionChoice) => void;
  onSetNestTimeOfDay?: (t: number) => void;
  onToggleNestDayCycle?: () => void;
  onUnlockAllNestSpaces?: () => void;
  onReplayBroadcast?: (broadcastId: string) => void;
  onJumpToVaultSublevel?: (sub: -10 | -12 | -14 | -15 | -16 | -17 | -18 | -19 | -20) => void;
  onSpawnTrainingYardDiscard?: (kind: import('../game/types').VaultDiscardKind) => void;
  onToggleVaultDiscardAi?: () => void;
  onToggleVaultDiscardDebug?: () => void;
  onToggleVaultNoiseMeter?: () => void;
  onGiveOrRemoveVaultLogs?: (giveAll: boolean) => void;
  onCalmAllVaultDiscards?: () => void;
  onKnockOutAllVaultDiscards?: () => void;
  onPlayVaultFinalLog?: () => void;
  onToggleVaultRosaState?: () => void;
  onToggleVaultShowAllPodNotes?: () => void;
  onSetKaiChoice?: (outcome: 'spared' | 'absorbed') => void;
  onJumpToVaultRoom?: (roomId: import('../game/world/TheVaultBuilder').VaultSkeletonRoomId) => void;
  onStartMission7PartC?: (phase?: 'chamber' | 'phase1' | 'phase2' | 'phase3' | 'touch' | 'ascent') => void;
  onStartMission7RooftopEnding?: () => void;
  onSetHollowAgitation?: (value: number) => void;
  onToggleRosaCalmed?: () => void;
  onSetHaleConfession?: (choice: import('../game/types').HaleConfessionChoice | null) => void;
  onSetHeroChoiceForTest?: (heroId: 'drake' | 'emily' | 'kai' | 'brian', outcome: 'spared' | 'absorbed') => void;
  onToggleUndergroundOverlay?: () => void;
  onToggleUnlockSealedDoors?: () => void;
  onToggleRooftopRain?: () => void;
  onToggleMission8Storm?: () => void;
  onTeleportServiceAnnex?: () => void;
  onTeleportCampusAnnexRoof?: () => void;
  onTeleportFoundersLanding?: () => void;
  onTeleportArenaTunnel?: () => void;
  onTeleportAscentShaft?: () => void;
  onStartMission8?: (phase?: 'opening' | 'phase1' | 'phase2' | 'phase3' | 'choice' | 'dive' | 'complete') => void;
  onJumpMission8Phase?: (phase: 'opening' | 'phase1' | 'phase2' | 'phase3' | 'choice' | 'dive' | 'complete') => void;
  onTriggerMission8Counter?: (prevHeroId: 'drake' | 'emily' | 'kai' | 'brian', outcome: 'spared' | 'absorbed') => void;
  onTeleportStratosphere?: () => void;
  onToggleThinAir?: () => void;
  onToggleAirDebug?: () => void;
  onToggleLearningDebug?: () => void;
  onSetMarkOutcome?: (outcome: 'spared' | 'absorbed') => void;
  onOpenLoadoutOverflow?: () => void;
  onTeleportBayTarget?: (targetId: string) => void;
  onToggleIslandFogGate?: () => void;
  onToggleWaterRoutesOverlay?: () => void;
  onSpawnPatrolBoat?: () => void;
  onToggleBoatRadii?: () => void;
  onToggleInfiniteBreath?: () => void;
  onClose: () => void;
}) {
  const invincible = useTelemetrySelector(store, (t) => t.combat.invincible);
  const showHitboxes = useTelemetrySelector(store, (t) => Boolean(t.combat.showHitboxes));
  const allMovesUnlocked = useTelemetrySelector(store, (t) => t.combat.allMovesUnlocked ?? true);
  const allPowersUnlocked = useTelemetrySelector(store, (t) =>
    t.abilities.every((a) => !a.isLocked),
  );
  const embers = useTelemetrySelector(store, (t) => t.act2.embers);
  const filesCollectedCount = useTelemetrySelector(
    store,
    (t) => t.act2.filesCollectedCount,
  );
  const totalKillaFiles = useTelemetrySelector(
    store,
    (t) => t.act2.totalKillaFiles,
  );
  const act2Missions = useTelemetrySelector(store, (t) => t.act2.act2Missions);
  const heroChoices = useTelemetrySelector(store, (t) => t.heroChoices);
  const cameraDebug = useTelemetrySelector(store, (t) => t.cameraDebug);
  const stratosphereThinAirEnabled = useTelemetrySelector(store, (t) => Boolean(t.mission.stratosphere?.thinAirEnabled));
  const stratosphereShowAirDebug = useTelemetrySelector(store, (t) => Boolean(t.mission.stratosphere?.showAirDebug));
  const mission8ShowLearningDebug = useTelemetrySelector(store, (t) => Boolean(t.mission.mission8?.showLearningDebug));
  const emberTelemetry = useTelemetrySelector(store, (t) => t.ember);
  const sungazeTelemetry = useTelemetrySelector(store, (t) => t.sungaze);
  const toneCounts = useTelemetrySelector(store, (t) => t.act2.toneCounts);
  const bossOrder = useTelemetrySelector(store, (t) => t.act2.bossOrder);
  const vaultFragments = useTelemetrySelector(store, (t) => t.act2.vaultFragments);
  const markSightingsCount = useTelemetrySelector(store, (t) => t.act2.markSightingsCount);
  const skywayDebug = useTelemetrySelector(store, (t) => t.skywayDebug);
  const worldPlanDebug = useTelemetrySelector(store, (t) => t.worldPlanDebug);
  const nestTelemetry = useTelemetrySelector(store, (t) => t.act2.nest);
  const vaultTelemetry = useTelemetrySelector(store, (t) => t.mission.vault);
  const bayTelemetry = useTelemetrySelector(store, (t) => t.bay);

  return (
    <MemoDevMenuModal
      open={open}
      invincible={invincible}
      allPowersUnlocked={allPowersUnlocked}
      embers={embers}
      filesCollectedCount={filesCollectedCount}
      totalKillaFiles={totalKillaFiles}
      act2Missions={act2Missions}
      heroChoices={heroChoices}
      onJumpTo={onJumpTo}
      onToggleInvincibility={onToggleInvincibility}
      onUnlockAllPowers={onUnlockAllPowers}
      onToggleShowHitboxes={onToggleShowHitboxes}
      showHitboxes={showHitboxes}
      onUnlockAllMoves={onUnlockAllMoves}
      allMovesUnlocked={allMovesUnlocked}
      onAddEmbers={onAddEmbers}
      onCollectAllFiles={onCollectAllFiles}
      onToggleAct2Complete={onToggleAct2Complete}
      onSetHeroChoice={onSetHeroChoice}
      onOpenShowroom={onOpenShowroom}
      cameraDebug={cameraDebug}
      onUpdateCameraDebug={onUpdateCameraDebug}
      emberTelemetry={emberTelemetry}
      onFillEmberGauge={onFillEmberGauge}
      onEmptyEmberGauge={onEmptyEmberGauge}
      onAdjustEmberSegments={onAdjustEmberSegments}
      onSetBurnout={onSetBurnout}
      onTriggerAshed={onTriggerAshed}
      onToggleRebirthUnbound={onToggleRebirthUnbound}
      onTriggerIgniteInstant={onTriggerIgniteInstant}
      onToggleDevFusions={onToggleDevFusions}
      toneCounts={toneCounts}
      bossOrder={bossOrder}
      vaultFragments={vaultFragments}
      markSightingsCount={markSightingsCount}
      onSetToneCounts={onSetToneCounts}
      onResetTutorialPrompts={onResetTutorialPrompts}
      onSetBossOrder={onSetBossOrder}
      onToggleVaultFragment={onToggleVaultFragment}
      onTriggerMarkSightingNow={onTriggerMarkSightingNow}
      onTriggerChoiceMoment={onTriggerChoiceMoment}
      onTriggerForeshadow={onTriggerForeshadow}
      onJumpToFakeHale={onJumpToFakeHale}
      onFightBossWithPrevious={onFightBossWithPrevious}
      onUnlockBrianPower={onUnlockBrianPower}
      onTriggerSonicBoom={onTriggerSonicBoom}
      sungazeTelemetry={sungazeTelemetry}
      onToggleInfiniteHeat={onToggleInfiniteHeat}
      onInstantOverheat={onInstantOverheat}
      onTriggerDaybreak={onTriggerDaybreak}
      onToggleSungazeForm={onToggleSungazeForm}
      onToggleShowHeatValues={onToggleShowHeatValues}
      skywayDebug={skywayDebug}
      onToggleShowCollision={onToggleShowCollision}
      onRunSkywayValidator={onRunSkywayValidator}
      onTeleportSkywaySegment={onTeleportSkywaySegment}
      onTeleportSkywayBridgeMiddle={onTeleportSkywayBridgeMiddle}
      onRunSkywayFallTest={onRunSkywayFallTest}
      onSetTrafficDensity={onSetTrafficDensity}
      worldPlanDebug={worldPlanDebug}
      onToggleWorldPlanOverlay={onToggleWorldPlanOverlay}
      onRunWorldValidator={onRunWorldValidator}
      nestTelemetry={nestTelemetry}
      onTriggerConfessionNow={onTriggerConfessionNow}
      onTriggerConfessionChoice={onTriggerConfessionChoice}
      onSetNestTimeOfDay={onSetNestTimeOfDay}
      onToggleNestDayCycle={onToggleNestDayCycle}
      onUnlockAllNestSpaces={onUnlockAllNestSpaces}
      onReplayBroadcast={onReplayBroadcast}
      vaultTelemetry={vaultTelemetry}
      onJumpToVaultSublevel={onJumpToVaultSublevel}
      onSpawnTrainingYardDiscard={onSpawnTrainingYardDiscard}
      onToggleVaultDiscardAi={onToggleVaultDiscardAi}
      onToggleVaultDiscardDebug={onToggleVaultDiscardDebug}
      onToggleVaultNoiseMeter={onToggleVaultNoiseMeter}
      onGiveOrRemoveVaultLogs={onGiveOrRemoveVaultLogs}
      onCalmAllVaultDiscards={onCalmAllVaultDiscards}
      onKnockOutAllVaultDiscards={onKnockOutAllVaultDiscards}
      onPlayVaultFinalLog={onPlayVaultFinalLog}
      onToggleVaultRosaState={onToggleVaultRosaState}
      onToggleVaultShowAllPodNotes={onToggleVaultShowAllPodNotes}
      onSetKaiChoice={onSetKaiChoice}
      onJumpToVaultRoom={onJumpToVaultRoom}
      onStartMission7PartC={onStartMission7PartC}
      onStartMission7RooftopEnding={onStartMission7RooftopEnding}
      onSetHollowAgitation={onSetHollowAgitation}
      onToggleRosaCalmed={onToggleRosaCalmed}
      onSetHaleConfession={onSetHaleConfession}
      onSetHeroChoiceForTest={onSetHeroChoiceForTest}
      onToggleUndergroundOverlay={onToggleUndergroundOverlay}
      onToggleUnlockSealedDoors={onToggleUnlockSealedDoors}
      onToggleRooftopRain={onToggleRooftopRain}
      onToggleMission8Storm={onToggleMission8Storm}
      onTeleportServiceAnnex={onTeleportServiceAnnex}
      onTeleportCampusAnnexRoof={onTeleportCampusAnnexRoof}
      onTeleportFoundersLanding={onTeleportFoundersLanding}
      onTeleportArenaTunnel={onTeleportArenaTunnel}
      onTeleportAscentShaft={onTeleportAscentShaft}
      stratosphereThinAirEnabled={stratosphereThinAirEnabled}
      stratosphereShowAirDebug={stratosphereShowAirDebug}
      mission8ShowLearningDebug={mission8ShowLearningDebug}
      onStartMission8={onStartMission8}
      onJumpMission8Phase={onJumpMission8Phase}
      onTriggerMission8Counter={onTriggerMission8Counter}
      onTeleportStratosphere={onTeleportStratosphere}
      onToggleThinAir={onToggleThinAir}
      onToggleAirDebug={onToggleAirDebug}
      onToggleLearningDebug={onToggleLearningDebug}
      onSetMarkOutcome={onSetMarkOutcome}
      onOpenLoadoutOverflow={onOpenLoadoutOverflow}
      bayTelemetry={bayTelemetry}
      onTeleportBayTarget={onTeleportBayTarget}
      onToggleIslandFogGate={onToggleIslandFogGate}
      onToggleWaterRoutesOverlay={onToggleWaterRoutesOverlay}
      onSpawnPatrolBoat={onSpawnPatrolBoat}
      onToggleBoatRadii={onToggleBoatRadii}
      onToggleInfiniteBreath={onToggleInfiniteBreath}
      onClose={onClose}
    />
  );
});

export const LiveHideoutOverlayModal = memo(function LiveHideoutOverlayModal({
  store,
  activeStation,
  onClose,
  onSwitchTab,
  onLaunchAct2Mission,
  onPurchaseUpgrade,
  onToggleRevealFiles,
  onAssignLoadoutSlot,
  onWatchBroadcast,
}: {
  store: TelemetryStore;
  activeStation: HideoutModalTab | null;
  onClose: () => void;
  onSwitchTab: (tab: HideoutModalTab) => void;
  onLaunchAct2Mission: (id: Act2MissionId) => void;
  onPurchaseUpgrade: (id: UpgradeId) => void;
  onToggleRevealFiles: (revealed: boolean) => void;
  onAssignLoadoutSlot?: (slotIndex: number, powerId: import('../game/types').HeroPowerId | null) => void;
  onWatchBroadcast?: (broadcastId: string) => void;
}) {
  const telemetry = useTelemetry(store);
  return (
    <MemoHideoutOverlayModal
      activeStation={activeStation}
      telemetry={telemetry}
      onClose={onClose}
      onSwitchTab={onSwitchTab}
      onLaunchAct2Mission={onLaunchAct2Mission}
      onPurchaseUpgrade={onPurchaseUpgrade}
      onToggleRevealFiles={onToggleRevealFiles}
      onAssignLoadoutSlot={onAssignLoadoutSlot}
      onWatchBroadcast={onWatchBroadcast}
    />
  );
});

export const LiveShopOverlayModal = memo(function LiveShopOverlayModal({
  store,
  onClose,
  onBuyItem,
  onStartCourier,
  onPurchaseUpgrade,
}: {
  store: TelemetryStore;
  onClose: () => void;
  onBuyItem: (shopId: string, itemId: string) => void;
  onStartCourier: (shopId: string) => void;
  onPurchaseUpgrade: (id: UpgradeId) => void;
}) {
  const telemetry = useTelemetry(store);
  const activeShopModalId = telemetry.shops.activeShopModalId;
  if (!activeShopModalId) return null;
  return (
    <MemoShopOverlayModal
      activeShopModalId={activeShopModalId}
      telemetry={telemetry}
      onClose={onClose}
      onBuyItem={onBuyItem}
      onStartCourier={onStartCourier}
      onPurchaseUpgrade={onPurchaseUpgrade}
    />
  );
});

export const LiveCharacterCustomizeModal = memo(
  function LiveCharacterCustomizeModal({
    store,
    previewExpression,
    viewerZoom,
    onChangeCustomization,
    onChangeCharacterQuality,
    onChangePreviewExpression,
    onRotateCharacter,
    onChangeZoom,
    onPlayEmote,
    onClose,
  }: {
    store: TelemetryStore;
    previewExpression: CharacterExpression | null;
    viewerZoom: number;
    onChangeCustomization: (config: PlayerCustomization) => void;
    onChangeCharacterQuality: (level: CharacterQualityLevel) => void;
    onChangePreviewExpression: (expr: CharacterExpression | null) => void;
    onRotateCharacter: (deltaRad: number) => void;
    onChangeZoom: (distance: number) => void;
    onPlayEmote: (emote: EmoteId) => void;
    onClose: () => void;
  }) {
    const customization = useTelemetrySelector(
      store,
      (t) => t.playerCustomization,
    );
    const characterQuality = useTelemetrySelector(
      store,
      (t) => t.perf.characterQuality,
    );
    return (
      <MemoCharacterCustomizeModal
        customization={customization}
        characterQuality={characterQuality}
        previewExpression={previewExpression}
        viewerZoom={viewerZoom}
        onChangeCustomization={onChangeCustomization}
        onChangeCharacterQuality={onChangeCharacterQuality}
        onChangePreviewExpression={onChangePreviewExpression}
        onRotateCharacter={onRotateCharacter}
        onChangeZoom={onChangeZoom}
        onPlayEmote={onPlayEmote}
        onClose={onClose}
      />
    );
  },
);

export const LiveWorldMapModal = memo(function LiveWorldMapModal({
  store,
  onClose,
  onFastTravel,
  onFastTravelHouse,
  onFastTravelNest,
  onSetActiveHome,
  onAdvanceTime,
  onSetNightModeOverride,
  onSetWeatherOverride,
  onStartFlightChallenge,
  onToggleRevealFiles,
}: {
  store: TelemetryStore;
  onClose: () => void;
  onFastTravel: (locationId: string) => void;
  onFastTravelHouse: (houseId: string) => void;
  onFastTravelNest?: () => void;
  onSetActiveHome: (houseId: string) => void;
  onAdvanceTime: () => void;
  onSetNightModeOverride: (mode: NightModeOverride) => void;
  onSetWeatherOverride: (mode: WeatherOverride) => void;
  onStartFlightChallenge: (courseId: string) => void;
  onToggleRevealFiles: (revealed: boolean) => void;
}) {
  const telemetry = useTelemetry(store);
  return (
    <MemoWorldMapModal
      telemetry={telemetry}
      onClose={onClose}
      onFastTravel={onFastTravel}
      onFastTravelHouse={onFastTravelHouse}
      onFastTravelNest={onFastTravelNest}
      onSetActiveHome={onSetActiveHome}
      onAdvanceTime={onAdvanceTime}
      onSetNightModeOverride={onSetNightModeOverride}
      onSetWeatherOverride={onSetWeatherOverride}
      onStartFlightChallenge={onStartFlightChallenge}
      onToggleRevealFiles={onToggleRevealFiles}
    />
  );
});
