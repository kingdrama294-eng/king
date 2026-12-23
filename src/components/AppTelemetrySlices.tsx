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
  CameraComfortSettings,
  CameraDebugTelemetry,
  CharacterExpression,
  CharacterQualityLevel,
  DestructionLevel,
  EmoteId,
  GraphicsQualityPreference,
  HeroId,
  MobileControlSettings,
  NightModeOverride,
  PlayerCustomization,
  ShadowsOverride,
  UpgradeId,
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
  if (!dialogue) return null;
  return <MemoDialogueOverlay dialogue={dialogue} onAdvance={onAdvance} />;
});

export const LiveBossChoiceOverlay = memo(function LiveBossChoiceOverlay({
  store,
}: {
  store: TelemetryStore;
}) {
  const choice = useTelemetrySelector(store, (t) => t.mission.bossChoice);
  if (!choice) return null;
  return <MemoBossChoiceOverlay choice={choice} />;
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
  const fallbackComfort = useMemo(() => loadSavedCameraComfort(), []);
  if (!open) return null;
  return (
    <MemoPauseMenuModal
      open={open}
      mouseSensitivity={mouseSensitivity}
      audioVolumes={audioVolumes}
      soundMuted={soundMuted}
      cameraComfort={cameraComfort ?? fallbackComfort}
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
  onAddEmbers,
  onCollectAllFiles,
  onToggleAct2Complete,
  onSetHeroChoice,
  onOpenShowroom,
  onUpdateCameraDebug,
  onClose,
}: {
  store: TelemetryStore;
  open: boolean;
  onJumpTo: (target: DevJumpTargetId) => void;
  onToggleInvincibility: () => void;
  onUnlockAllPowers: () => void;
  onAddEmbers: () => void;
  onCollectAllFiles: () => void;
  onToggleAct2Complete: (id: Act2MissionId) => void;
  onSetHeroChoice: (heroId: HeroId, outcome: 'spared' | 'absorbed' | null) => void;
  onOpenShowroom: () => void;
  onUpdateCameraDebug: (patch: Partial<CameraDebugTelemetry>) => void;
  onClose: () => void;
}) {
  const invincible = useTelemetrySelector(store, (t) => t.combat.invincible);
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
      onAddEmbers={onAddEmbers}
      onCollectAllFiles={onCollectAllFiles}
      onToggleAct2Complete={onToggleAct2Complete}
      onSetHeroChoice={onSetHeroChoice}
      onOpenShowroom={onOpenShowroom}
      cameraDebug={cameraDebug}
      onUpdateCameraDebug={onUpdateCameraDebug}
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
}: {
  store: TelemetryStore;
  activeStation: HideoutModalTab | null;
  onClose: () => void;
  onSwitchTab: (tab: HideoutModalTab) => void;
  onLaunchAct2Mission: (id: Act2MissionId) => void;
  onPurchaseUpgrade: (id: UpgradeId) => void;
  onToggleRevealFiles: (revealed: boolean) => void;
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
      onSetActiveHome={onSetActiveHome}
      onAdvanceTime={onAdvanceTime}
      onSetNightModeOverride={onSetNightModeOverride}
      onSetWeatherOverride={onSetWeatherOverride}
      onStartFlightChallenge={onStartFlightChallenge}
      onToggleRevealFiles={onToggleRevealFiles}
    />
  );
});
