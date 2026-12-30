import { useState } from 'react';
import { Camera, Car, Eye, FileCheck2, Flame, Globe2, ShieldCheck, Sparkles, Sun, Terminal, X } from 'lucide-react';
import {
  Act2MissionId,
  Act2MissionSummary,
  BossOrderEntry,
  CameraDebugTelemetry,
  CameraForceMode,
  HeroId,
  SkywayDebugTelemetry,
  SungazeTelemetry,
  ToneCounts,
  VaultFragmentId,
} from '../game/types';
import { VAULT_FRAGMENT_DEFS } from '../game/mission/BossOrderSystem';
import {
  VAULT_SKELETON_ROOM_IDS,
  VaultSkeletonRoomId,
} from '../game/world/TheVaultBuilder';

export type DevJumpTargetId =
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
  | 'mission7_part_a'
  | 'mission7_part_b'
  | 'mission7_part_c'
  | 'open_city'
  | 'hales_hideout'
  | 'training_yard';

interface DevMissionEntry {
  id: DevJumpTargetId;
  label: string;
  sublabel: string;
}

const DEV_MISSION_JUMPS: readonly DevMissionEntry[] = [
  {
    id: 'mission1_part_a',
    label: 'Mission 1 · Part A',
    sublabel: 'KILLA Labs (Lab 7 opening)',
  },
  {
    id: 'mission1_part_b',
    label: 'Mission 1 · Part B',
    sublabel: 'The Atrium & Glass Fall',
  },
  {
    id: 'mission2_part_a',
    label: 'Mission 2 · Part A',
    sublabel: 'Server Spire · Console & Intro Cutscene',
  },
  {
    id: 'mission2_part_a_boss',
    label: 'Mission 2 · Part A (Boss)',
    sublabel: 'Vanguard Boss Fight Checkpoint',
  },
  {
    id: 'mission2_part_b',
    label: 'Mission 2 · Part B',
    sublabel: 'Freefall, Skyline Chase & First Rebirth',
  },
  {
    id: 'mission3_part_a',
    label: 'Mission 3 · Part A',
    sublabel: 'Dead Air · Meridian Arena & Drake',
  },
  {
    id: 'mission3_part_b',
    label: 'Mission 3 · Part B',
    sublabel: 'Klaxon Boss Fight & Choice',
  },
  {
    id: 'mission4_part_a',
    label: 'Mission 4 · Part A',
    sublabel: 'Blinkstorm · Armored Vault Train',
  },
  {
    id: 'mission4_part_b',
    label: 'Mission 4 · Part B',
    sublabel: 'Blink Boss Fight & Travelling Fight',
  },
  {
    id: 'mission4_loc_vault_station',
    label: 'M4B · 1. Vault Station',
    sublabel: 'Jump straight to Vault Station phase',
  },
  {
    id: 'mission4_loc_halcyon_rooftop',
    label: 'M4B · 2. Halcyon Rooftop',
    sublabel: 'Jump straight to Halcyon Tower Rooftop',
  },
  {
    id: 'mission4_loc_storm_drains',
    label: 'M4B · 3. Storm Drains',
    sublabel: 'Jump straight to Storm Drains (No Flight)',
  },
  {
    id: 'mission4_loc_halcyon_face',
    label: 'M4B · 4. Halcyon Face',
    sublabel: 'Jump straight to Skyscraper Face (Aerial)',
  },
  {
    id: 'mission4_loc_vault_train',
    label: 'M4B · 5. Moving Vault Train',
    sublabel: 'Jump straight to Vault Train rooftop',
  },
  {
    id: 'mission5_part_a',
    label: 'Mission 5 · Part A',
    sublabel: 'Hollow City · Lowell District Stealth',
  },
  {
    id: 'mission5_free_market',
    label: 'M5A · Free Market Block',
    sublabel: 'Instantly free The Market (live)',
  },
  {
    id: 'mission5_free_apartments',
    label: 'M5A · Free Apartments Block',
    sublabel: 'Instantly free The Apartments (live)',
  },
  {
    id: 'mission5_free_park',
    label: 'M5A · Free Park Block',
    sublabel: 'Instantly free The Park (live)',
  },
  {
    id: 'mission5_free_clocktower',
    label: 'M5A · Free Clocktower Square',
    sublabel: 'Instantly free Clocktower Square (ending)',
  },
  {
    id: 'mission5_part_b',
    label: 'Mission 5 · Part B',
    sublabel: 'The Mindscape & 5 Stolen Memories',
  },
  {
    id: 'mission5_part_b_boss',
    label: 'M5B · Marionette Boss',
    sublabel: 'Jump straight to Marionette copy fight',
  },
  {
    id: 'mission6_part_a',
    label: 'Mission 6 · Part A',
    sublabel: 'Zero Second · Meridian Skyway & Brian',
  },
  {
    id: 'mission6_part_b',
    label: 'Mission 6 · Part B',
    sublabel: 'TEMPO Boss Fight on Skyway Bridge',
  },
  {
    id: 'mission6_sync',
    label: 'M6B · Jump to Sync',
    sublabel: 'Scripted Ignite & Frozen World Duel',
  },
  {
    id: 'mission6_phase3',
    label: 'M6B · Phase 3 Collapse',
    sublabel: 'Bridge falling chunks & leaning towers',
  },
  {
    id: 'mission6_choice',
    label: 'M6B · The Bridge Choice',
    sublabel: 'Spare (8s sprint) vs Absorb choice',
  },
  {
    id: 'mission7_part_a',
    label: 'Mission 7 · Part A (THE VAULT)',
    sublabel: 'Sublevels -10 to -20 horror lab descent',
  },
  {
    id: 'mission7_part_b',
    label: 'Mission 7 · Part B (Sublevels -20 to -30)',
    sublabel: "Cleaner's Wing, Archive, Final Log & -30 door",
  },
  {
    id: 'mission7_part_c',
    label: 'Mission 7 · Part C (Hollow & Ascent)',
    sublabel: "Hollow's Chamber, The Touch, Ascent Shaft & Rooftop",
  },
  {
    id: 'mission6_spare_sprint',
    label: 'M6B · Spare Sprint Solo',
    sublabel: 'Test the 8-second rescue sprint',
  },
];

const HERO_FATE_LIST: readonly { id: HeroId; label: string }[] = [
  { id: 'drake', label: 'Drake (Klaxon)' },
  { id: 'emily', label: 'Emily (Blink)' },
  { id: 'kai', label: 'Kai (Hollow)' },
  { id: 'brian', label: 'Brian (Zero)' },
  { id: 'mark', label: 'Mark (Vanguard)' },
];

interface DevMenuModalProps {
  open: boolean;
  invincible: boolean;
  allPowersUnlocked: boolean;
  embers: number;
  filesCollectedCount: number;
  totalKillaFiles: number;
  act2Missions: readonly Act2MissionSummary[];
  heroChoices: Record<string, 'spared' | 'absorbed'>;
  onJumpTo: (target: DevJumpTargetId) => void;
  onToggleInvincibility: () => void;
  onUnlockAllPowers: () => void;
  onToggleShowHitboxes?: () => void;
  showHitboxes?: boolean;
  onUnlockAllMoves?: () => void;
  allMovesUnlocked?: boolean;
  onAddEmbers: () => void;
  onCollectAllFiles: () => void;
  onToggleAct2Complete: (id: Act2MissionId) => void;
  onSetHeroChoice: (heroId: HeroId, outcome: 'spared' | 'absorbed' | null) => void;
  onOpenShowroom?: () => void;
  cameraDebug?: CameraDebugTelemetry;
  onUpdateCameraDebug?: (patch: {
    showVectors?: boolean;
    showCollisionRays?: boolean;
    autoFollowEnabled?: boolean;
    forceMode?: CameraForceMode;
    stiffnessOverride?: number | null;
  }) => void;
  emberTelemetry?: import('../game/types').EmberRebirthTelemetry;
  onFillEmberGauge?: () => void;
  onEmptyEmberGauge?: () => void;
  onAdjustEmberSegments?: (delta: number) => void;
  onSetBurnout?: (active: boolean) => void;
  onTriggerAshed?: () => void;
  onToggleRebirthUnbound?: () => void;
  onTriggerIgniteInstant?: () => void;
  onToggleDevFusions?: () => void;
  toneCounts?: ToneCounts;
  bossOrder?: readonly BossOrderEntry[];
  vaultFragments?: readonly VaultFragmentId[];
  markSightingsCount?: number;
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
  sungazeTelemetry?: SungazeTelemetry;
  onToggleInfiniteHeat?: () => void;
  onInstantOverheat?: () => void;
  onTriggerDaybreak?: () => void;
  onToggleSungazeForm?: (form: 'sungaze_pinpoint' | 'sungaze_sunbeam' | 'sungaze_daybreak') => void;
  onToggleShowHeatValues?: () => void;
  skywayDebug?: SkywayDebugTelemetry;
  onToggleShowCollision?: () => void;
  onRunSkywayValidator?: () => void;
  onTeleportSkywaySegment?: (index: number) => void;
  onTeleportSkywayBridgeMiddle?: () => void;
  onRunSkywayFallTest?: () => void;
  onSetTrafficDensity?: (density: number) => void;
  worldPlanDebug?: import('../game/types').WorldPlanDebugTelemetry;
  onToggleWorldPlanOverlay?: () => void;
  onRunWorldValidator?: () => void;
  nestTelemetry?: import('../game/types').NestTelemetry;
  onTriggerConfessionNow?: () => void;
  onTriggerConfessionChoice?: (choice: import('../game/types').HaleConfessionChoice) => void;
  onSetNestTimeOfDay?: (t: number) => void;
  onToggleNestDayCycle?: () => void;
  onUnlockAllNestSpaces?: () => void;
  onReplayBroadcast?: (broadcastId: string) => void;
  vaultTelemetry?: import('../game/types').VaultTelemetry;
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
  onJumpToVaultRoom?: (roomId: VaultSkeletonRoomId) => void;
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
  stratosphereThinAirEnabled?: boolean;
  stratosphereShowAirDebug?: boolean;
  mission8ShowLearningDebug?: boolean;
  onStartMission8?: (phase?: 'opening' | 'phase1' | 'phase2' | 'phase3' | 'choice' | 'dive' | 'complete') => void;
  onJumpMission8Phase?: (phase: 'opening' | 'phase1' | 'phase2' | 'phase3' | 'choice' | 'dive' | 'complete') => void;
  onTriggerMission8Counter?: (prevHeroId: 'drake' | 'emily' | 'kai' | 'brian', outcome: 'spared' | 'absorbed') => void;
  onTeleportStratosphere?: () => void;
  onToggleThinAir?: () => void;
  onToggleAirDebug?: () => void;
  onToggleLearningDebug?: () => void;
  onSetMarkOutcome?: (outcome: 'spared' | 'absorbed') => void;
  onOpenLoadoutOverflow?: () => void;
  bayTelemetry?: import('../game/types').BayTelemetry;
  onTeleportBayTarget?: (targetId: string) => void;
  onToggleIslandFogGate?: () => void;
  onToggleWaterRoutesOverlay?: () => void;
  onSpawnPatrolBoat?: () => void;
  onToggleBoatRadii?: () => void;
  onToggleInfiniteBreath?: () => void;
  onClose: () => void;
}

export function DevMenuModal({
  open,
  invincible,
  allPowersUnlocked,
  embers,
  filesCollectedCount,
  totalKillaFiles,
  act2Missions,
  heroChoices,
  onJumpTo,
  onToggleInvincibility,
  onUnlockAllPowers,
  onToggleShowHitboxes,
  showHitboxes = false,
  onUnlockAllMoves,
  allMovesUnlocked = true,
  onAddEmbers,
  onCollectAllFiles,
  onToggleAct2Complete,
  onSetHeroChoice,
  onOpenShowroom,
  cameraDebug,
  onUpdateCameraDebug,
  emberTelemetry,
  onFillEmberGauge,
  onEmptyEmberGauge,
  onAdjustEmberSegments,
  onSetBurnout,
  onTriggerAshed,
  onToggleRebirthUnbound,
  onTriggerIgniteInstant,
  onToggleDevFusions,
  toneCounts,
  bossOrder = [],
  vaultFragments = [],
  markSightingsCount = 0,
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
  sungazeTelemetry,
  onToggleInfiniteHeat,
  onInstantOverheat,
  onTriggerDaybreak,
  onToggleSungazeForm,
  onToggleShowHeatValues,
  skywayDebug,
  onToggleShowCollision,
  onRunSkywayValidator,
  onTeleportSkywaySegment,
  onTeleportSkywayBridgeMiddle,
  onRunSkywayFallTest,
  onSetTrafficDensity,
  worldPlanDebug,
  onToggleWorldPlanOverlay,
  onRunWorldValidator,
  nestTelemetry,
  onTriggerConfessionNow,
  onTriggerConfessionChoice,
  onSetNestTimeOfDay,
  onToggleNestDayCycle,
  onUnlockAllNestSpaces,
  onReplayBroadcast,
  vaultTelemetry,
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
  stratosphereThinAirEnabled,
  stratosphereShowAirDebug,
  mission8ShowLearningDebug,
  onStartMission8,
  onJumpMission8Phase,
  onTriggerMission8Counter,
  onTeleportStratosphere,
  onToggleThinAir,
  onToggleAirDebug,
  onToggleLearningDebug,
  onSetMarkOutcome,
  onOpenLoadoutOverflow,
  bayTelemetry,
  onTeleportBayTarget,
  onToggleIslandFogGate,
  onToggleWaterRoutesOverlay,
  onSpawnPatrolBoat,
  onToggleBoatRadii,
  onToggleInfiniteBreath,
  onClose,
}: DevMenuModalProps) {
  const [foreshadowLevel, setForeshadowLevel] = useState<1 | 2 | 3 | 4>(4);
  const [sandboxBoss, setSandboxBoss] = useState<'drake' | 'emily' | 'kai' | 'brian'>('brian');
  const [sandboxPrevHero, setSandboxPrevHero] = useState<HeroId | 'none'>('drake');
  const [sandboxPrevOutcome, setSandboxPrevOutcome] = useState<'spared' | 'absorbed'>('spared');
  const [m8CounterHero, setM8CounterHero] = useState<'drake' | 'emily' | 'kai' | 'brian'>('drake');
  const [m8CounterOutcome, setM8CounterOutcome] = useState<'spared' | 'absorbed'>('spared');
  const [skywaySegInput, setSkywaySegInput] = useState<number>(0);
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Developer Testing Menu"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-emerald-400/45 bg-[#050b12]/96 p-5 text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <h2 className="font-mono-tabular text-sm font-bold tracking-wider text-emerald-300 uppercase">
              Dev Jump &amp; Testing
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Developer Menu"
            className="inline-flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-slate-900 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Mission / Chapter Jumps */}
          <div>
            <div className="font-mono-tabular text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Mission Jumps
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2">
              {DEV_MISSION_JUMPS.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    onJumpTo(entry.id);
                    onClose();
                  }}
                  className="flex items-center justify-between rounded-lg border border-white/15 bg-slate-900/85 px-3.5 py-2 text-left transition-colors hover:border-emerald-400/55 hover:bg-slate-800"
                >
                  <div>
                    <div className="text-xs font-bold text-white">
                      {entry.label}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {entry.sublabel}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-[10px] font-semibold text-emerald-300 uppercase">
                    Jump
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Open City & Hideout Jumps */}
          <div>
            <div className="font-mono-tabular text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              World Sandbox &amp; Act II Hub
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  onJumpTo('open_city');
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg border border-cyan-400/45 bg-cyan-950/30 px-3.5 py-2.5 text-left transition-colors hover:border-cyan-300 hover:bg-cyan-950/50"
              >
                <div className="flex items-center gap-2.5">
                  <Globe2 className="h-4 w-4 text-cyan-300" />
                  <div>
                    <div className="text-xs font-bold text-cyan-100">
                      Jump to Open City
                    </div>
                    <div className="text-[11px] text-cyan-300/75">
                      Meridian City · Mission markers active
                    </div>
                  </div>
                </div>
                <span className="font-mono-tabular text-[10px] font-semibold text-cyan-300 uppercase">
                  Go
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onJumpTo('hales_hideout');
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg border border-emerald-400/45 bg-emerald-950/30 px-3.5 py-2.5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-950/50"
              >
                <div>
                  <div className="text-xs font-bold text-emerald-100">
                    Jump to THE NEST
                  </div>
                  <div className="text-[11px] text-emerald-300/75">
                    Abandoned Subway Hub · Intro Cutscene &amp; Upgrades
                  </div>
                </div>
                <span className="font-mono-tabular text-[10px] font-semibold text-emerald-300 uppercase">
                  Enter
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onJumpTo('training_yard');
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg border border-orange-400/50 bg-orange-950/30 px-3.5 py-2.5 text-left transition-colors hover:border-orange-300 hover:bg-orange-950/50"
              >
                <div className="flex items-center gap-2.5">
                  <Flame className="h-4 w-4 text-orange-400" />
                  <div>
                    <div className="text-xs font-bold text-orange-100">
                      Training Yard (Starting Kit)
                    </div>
                    <div className="text-[11px] text-orange-300/75">
                      Dummies · Throwables · Beacons · Ledge &amp; Dive Towers
                    </div>
                  </div>
                </div>
                <span className="font-mono-tabular text-[10px] font-semibold text-orange-300 uppercase">
                  Test
                </span>
              </button>

              {onOpenShowroom && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenShowroom();
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-sky-400/50 bg-sky-950/35 px-3.5 py-2.5 text-left transition-colors hover:border-sky-300 hover:bg-sky-950/55"
                >
                  <div className="flex items-center gap-2.5">
                    <Car className="h-4 w-4 text-sky-300" />
                    <div>
                      <div className="text-xs font-bold text-sky-100">
                        2030 Vehicle Showroom
                      </div>
                      <div className="text-[11px] text-sky-300/75">
                        Turntable · Day/Dusk/Night · Wireframe · LOD · Scale Audit
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-[10px] font-semibold text-sky-300 uppercase">
                    Inspect
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Act II Currencies & Completion Toggles */}
          <div className="border-t border-white/10 pt-3">
            <div className="font-mono-tabular text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Act II Progression Tools
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onAddEmbers}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-orange-400/45 bg-orange-500/15 px-3 py-2 text-xs font-bold text-orange-200 transition-colors hover:bg-orange-500/25"
              >
                <Flame className="h-3.5 w-3.5 text-orange-400" />
                <span>+500 Kindling ({embers})</span>
              </button>

              <button
                type="button"
                onClick={onCollectAllFiles}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-2 text-xs font-bold text-cyan-200 transition-colors hover:bg-cyan-500/25"
              >
                <FileCheck2 className="h-3.5 w-3.5 text-cyan-300" />
                <span>
                  All Files ({filesCollectedCount}/{totalKillaFiles})
                </span>
              </button>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {act2Missions.map((m) => {
                const done = m.status === 'completed';
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onToggleAct2Complete(m.id)}
                    className={`rounded border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors ${
                      done
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {m.title}: {done ? 'DONE' : m.status.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hero Fates (Testing) */}
          <div className="border-t border-white/10 pt-3">
            <div className="font-mono-tabular text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Hero Fates (Testing)
            </div>
            <div className="mt-2 space-y-1.5">
              {HERO_FATE_LIST.map((hero) => {
                const status = heroChoices[hero.id] ?? null;
                return (
                  <div
                    key={hero.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/75 px-2.5 py-1.5"
                  >
                    <span className="truncate text-[11px] font-semibold text-slate-200">
                      {hero.label}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSetHeroChoice(hero.id, 'spared')}
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                          status === 'spared'
                            ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                            : 'border-white/10 bg-slate-950 text-slate-400 hover:text-amber-200'
                        }`}
                      >
                        Spared
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetHeroChoice(hero.id, 'absorbed')}
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                          status === 'absorbed'
                            ? 'border-red-500 bg-red-600/25 text-red-200'
                            : 'border-white/10 bg-slate-950 text-slate-400 hover:text-red-300'
                        }`}
                      >
                        Absorbed
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetHeroChoice(hero.id, null)}
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                          status === null
                            ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                            : 'border-white/10 bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                      >
                        Unfought
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ember Gauge, Rebirth & Ignite Testing */}
          {emberTelemetry && (
            <div className="border-t border-white/10 pt-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold tracking-wider text-orange-300 uppercase">
                  <Flame className="h-3.5 w-3.5" />
                  <span>Ember &amp; Rebirth</span>
                </span>
                <span className="font-mono-tabular text-[10px] text-slate-300">
                  {emberTelemetry.fillUnits.toFixed(2)}/{emberTelemetry.totalSegments} seg ·{' '}
                  {emberTelemetry.fillRatePerSec.toFixed(3)}/s
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onFillEmberGauge}
                  className="rounded border border-orange-400/60 bg-orange-500/20 px-2 py-1.5 text-[10px] font-bold text-orange-200 hover:bg-orange-500/30"
                >
                  Fill Gauge
                </button>
                <button
                  type="button"
                  onClick={onEmptyEmberGauge}
                  className="rounded border border-white/15 bg-slate-900 px-2 py-1.5 text-[10px] font-bold text-slate-300 hover:bg-slate-800"
                >
                  Empty Gauge
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustEmberSegments?.(1)}
                  className="rounded border border-red-500/60 bg-red-950/40 px-2 py-1.5 text-[10px] font-bold text-red-200 hover:bg-red-900/50"
                >
                  +1 Extra Segment
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustEmberSegments?.(-1)}
                  className="rounded border border-white/15 bg-slate-900 px-2 py-1.5 text-[10px] font-bold text-slate-300 hover:bg-slate-800"
                >
                  -1 Extra Segment
                </button>
                <button
                  type="button"
                  onClick={() => onSetBurnout?.(!emberTelemetry.burnoutActive)}
                  className={`rounded border px-2 py-1.5 text-[10px] font-bold ${
                    emberTelemetry.burnoutActive
                      ? 'border-red-400 bg-red-600/30 text-red-100'
                      : 'border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Burnout: {emberTelemetry.burnoutActive ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={onTriggerIgniteInstant}
                  className="rounded border border-amber-400/60 bg-amber-500/20 px-2 py-1.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/30"
                >
                  Trigger Ignite
                </button>
                <button
                  type="button"
                  onClick={onToggleRebirthUnbound}
                  className={`rounded border px-2 py-1.5 text-[10px] font-bold ${
                    emberTelemetry.rebirthUnbound
                      ? 'border-yellow-300 bg-yellow-500/25 text-yellow-100'
                      : 'border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Unbound: {emberTelemetry.rebirthUnbound ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={onTriggerAshed}
                  className="rounded border border-rose-500/60 bg-rose-950/50 px-2 py-1.5 text-[10px] font-bold text-rose-200 hover:bg-rose-900/60"
                >
                  Trigger Ashed
                </button>
                <button
                  type="button"
                  onClick={onToggleDevFusions}
                  className={`col-span-2 rounded border px-2 py-1.5 text-[10px] font-bold ${
                    emberTelemetry.devFusionsEnabled
                      ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                      : 'border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Dev Test Fusion (Cry→Flash): {emberTelemetry.devFusionsEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}

          {/* Camera Debug Tools */}
          {cameraDebug && onUpdateCameraDebug && (
            <div className="border-t border-white/10 pt-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold tracking-wider text-cyan-300 uppercase">
                  <Camera className="h-3.5 w-3.5" />
                  <span>Camera Debug</span>
                </span>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {cameraDebug.activeMode}
                  {cameraDebug.vehicleClass ? ` · ${cameraDebug.vehicleClass}` : ''} ·{' '}
                  {cameraDebug.viewMode}
                </span>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg border border-white/10 bg-slate-950/75 p-2 font-mono-tabular text-[10px]">
                <div>
                  <div className="text-slate-400">Yaw Err</div>
                  <div className="font-bold text-cyan-300">
                    {cameraDebug.yawErrorDeg.toFixed(1)}°
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Stiffness</div>
                  <div className="font-bold text-emerald-300">
                    {cameraDebug.effectiveStiffness.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">FOV / Dist</div>
                  <div className="font-bold text-amber-200">
                    {cameraDebug.fov.toFixed(0)}° / {cameraDebug.distance.toFixed(1)}m
                  </div>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-pressed={cameraDebug.autoFollowEnabled}
                  onClick={() =>
                    onUpdateCameraDebug({
                      autoFollowEnabled: !cameraDebug.autoFollowEnabled,
                    })
                  }
                  className={`rounded border px-2 py-1 text-[10px] font-bold ${
                    cameraDebug.autoFollowEnabled
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/15 bg-slate-900 text-slate-400'
                  }`}
                >
                  Auto-Follow: {cameraDebug.autoFollowEnabled ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  aria-pressed={cameraDebug.showVectors}
                  onClick={() =>
                    onUpdateCameraDebug({ showVectors: !cameraDebug.showVectors })
                  }
                  className={`rounded border px-2 py-1 text-[10px] font-bold ${
                    cameraDebug.showVectors
                      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                      : 'border-white/15 bg-slate-900 text-slate-400'
                  }`}
                >
                  Vectors: {cameraDebug.showVectors ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  aria-pressed={cameraDebug.showCollisionRays}
                  onClick={() =>
                    onUpdateCameraDebug({
                      showCollisionRays: !cameraDebug.showCollisionRays,
                    })
                  }
                  className={`rounded border px-2 py-1 text-[10px] font-bold ${
                    cameraDebug.showCollisionRays
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : 'border-white/15 bg-slate-900 text-slate-400'
                  }`}
                >
                  Rays: {cameraDebug.showCollisionRays ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="mt-2">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>Force Mode</span>
                </div>
                <div className="mt-1 grid grid-cols-5 overflow-hidden rounded border border-white/15 bg-slate-950">
                  {(
                    [
                      ['auto', 'Auto'],
                      ['foot', 'Foot'],
                      ['flight', 'Flight'],
                      ['ground_vehicle', 'Car'],
                      ['transit', 'Ride'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateCameraDebug({ forceMode: val })}
                      className={`border-r border-white/10 py-1 text-[10px] font-semibold last:border-r-0 ${
                        cameraDebug.forceMode === val
                          ? 'bg-cyan-500/25 text-cyan-200'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-2">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>Stiffness Override</span>
                  <span className="flex items-center gap-2 font-mono-tabular">
                    <span className="text-cyan-300">
                      {cameraDebug.stiffnessOverride === null
                        ? 'Auto'
                        : cameraDebug.stiffnessOverride.toFixed(1)}
                    </span>
                    {cameraDebug.stiffnessOverride !== null && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCameraDebug({ stiffnessOverride: null })
                        }
                        className="rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 text-[9px] text-slate-300 hover:text-white"
                      >
                        Reset
                      </button>
                    )}
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={Math.round((cameraDebug.stiffnessOverride ?? 3.6) * 10)}
                  aria-label="Camera Stiffness Override"
                  onChange={(e) =>
                    onUpdateCameraDebug({
                      stiffnessOverride: Number(e.currentTarget.value) / 10,
                    })
                  }
                  className="mt-1 h-1.5 w-full cursor-pointer accent-cyan-400"
                />
              </div>
            </div>
          )}

          {/* Canon Story, Choices, Boss Order, Vault Fragments & Mark Sightings */}
          {(onSetToneCounts ||
            onResetTutorialPrompts ||
            onSetBossOrder ||
            onToggleVaultFragment ||
            onTriggerMarkSightingNow) && (
            <div className="space-y-3 border-t border-white/10 pt-3">
              <div className="font-mono-tabular text-[10px] font-semibold tracking-wider text-amber-300 uppercase">
                Canon Story &amp; Open World
              </div>

              {onSetToneCounts && toneCounts && (
                <div className="rounded-lg border border-white/10 bg-slate-900/75 p-2.5">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-slate-300 uppercase">
                    <span>Dialogue Tone Counts (Dev Only)</span>
                    <button
                      type="button"
                      onClick={() => onSetToneCounts({ spark: 0, ash: 0, flame: 0 })}
                      className="rounded border border-white/15 bg-slate-950 px-1.5 py-0.5 text-[9px] text-slate-300 hover:text-white"
                    >
                      Zero
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['spark', 'Spark', 'text-amber-300 border-amber-400/40'],
                        ['ash', 'Ash', 'text-slate-300 border-slate-400/40'],
                        ['flame', 'Flame', 'text-orange-300 border-orange-400/40'],
                      ] as const
                    ).map(([key, label, cls]) => (
                      <div
                        key={key}
                        className={`flex items-center justify-between rounded border bg-slate-950/90 px-2 py-1 ${cls}`}
                      >
                        <span className="text-[10px] font-bold">{label}</span>
                        <span className="flex items-center gap-1 font-mono-tabular text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              onSetToneCounts({
                                ...toneCounts,
                                [key]: Math.max(0, toneCounts[key] - 1),
                              })
                            }
                            className="h-4 w-4 rounded bg-slate-800 text-center leading-4 text-slate-200 hover:bg-slate-700"
                          >
                            -
                          </button>
                          <span className="w-3 text-center">{toneCounts[key]}</span>
                          <button
                            type="button"
                            onClick={() =>
                              onSetToneCounts({
                                ...toneCounts,
                                [key]: toneCounts[key] + 1,
                              })
                            }
                            className="h-4 w-4 rounded bg-slate-800 text-center leading-4 text-slate-200 hover:bg-slate-700"
                          >
                            +
                          </button>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {onResetTutorialPrompts && (
                  <button
                    type="button"
                    onClick={onResetTutorialPrompts}
                    className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-2 text-[11px] font-bold text-amber-200 transition-colors hover:bg-amber-500/25"
                  >
                    Reset Tutorial Prompts
                  </button>
                )}
                {onTriggerMarkSightingNow && (
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerMarkSightingNow();
                      onClose();
                    }}
                    className="rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-2 text-[11px] font-bold text-sky-200 transition-colors hover:bg-sky-500/25"
                  >
                    Trigger Mark Sighting ({markSightingsCount})
                  </button>
                )}
              </div>

              {onToggleVaultFragment && (
                <div className="rounded-lg border border-white/10 bg-slate-900/75 p-2.5">
                  <div className="text-[10px] font-semibold text-slate-300 uppercase">
                    Vault Key Fragments ({vaultFragments.length}/4)
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {VAULT_FRAGMENT_DEFS.map((f) => {
                      const has = vaultFragments.includes(f.id);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => onToggleVaultFragment(f.id)}
                          className={`rounded border px-2 py-1 text-left text-[10px] font-semibold transition-colors ${
                            has
                              ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                              : 'border-white/15 bg-slate-950 text-slate-400 hover:text-white'
                          }`}
                        >
                          {has ? '✓ ' : '○ '}
                          {f.shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {onSetBossOrder && (
                <div className="rounded-lg border border-white/10 bg-slate-900/75 p-2.5">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-slate-300 uppercase">
                    <span>Boss Defeat Order ({bossOrder.length})</span>
                    {bossOrder.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onSetBossOrder([])}
                        className="rounded border border-white/15 bg-slate-950 px-1.5 py-0.5 text-[9px] text-slate-300 hover:text-white"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  {bossOrder.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {bossOrder.map((entry, idx) => (
                        <span
                          key={entry.heroId}
                          className="inline-flex items-center gap-1 rounded border border-white/15 bg-slate-950 px-1.5 py-0.5 font-mono-tabular text-[10px] text-slate-200"
                        >
                          {idx + 1}. {entry.heroId} ({entry.outcome === 'spared' ? 'S' : 'A'})
                          <button
                            type="button"
                            onClick={() =>
                              onSetBossOrder(bossOrder.filter((e) => e.heroId !== entry.heroId))
                            }
                            className="text-rose-300 hover:text-rose-100"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-2 grid grid-cols-2 gap-1">
                    {(['drake', 'emily', 'kai', 'brian'] as HeroId[]).map((hid) => (
                      <div key={hid} className="flex items-center justify-between gap-1 rounded border border-white/10 bg-slate-950/80 px-1.5 py-1 text-[10px]">
                        <span className="font-semibold capitalize text-slate-300">{hid}</span>
                        <span className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const next = bossOrder.filter((e) => e.heroId !== hid);
                              next.push({ heroId: hid, outcome: 'spared' });
                              onSetBossOrder(next);
                            }}
                            className="rounded border border-emerald-400/40 bg-emerald-500/15 px-1.5 text-[9px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                          >
                            S
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = bossOrder.filter((e) => e.heroId !== hid);
                              next.push({ heroId: hid, outcome: 'absorbed' });
                              onSetBossOrder(next);
                            }}
                            className="rounded border border-rose-400/40 bg-rose-500/15 px-1.5 text-[9px] font-bold text-rose-200 hover:bg-rose-500/30"
                          >
                            A
                          </button>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(onTriggerChoiceMoment ||
                onTriggerForeshadow ||
                onJumpToFakeHale ||
                onFightBossWithPrevious) && (
                <div className="space-y-2 rounded-lg border border-violet-400/35 bg-violet-950/20 p-2.5">
                  <div className="text-[10px] font-bold tracking-wider text-violet-200 uppercase">
                    Choices, Foreshadowing &amp; Boss Sandbox
                  </div>

                  {onTriggerChoiceMoment && (
                    <div>
                      <div className="text-[9px] text-slate-400 uppercase">
                        Trigger Choice Moment
                      </div>
                      <div className="mt-1 grid grid-cols-4 gap-1">
                        {(['drake', 'emily', 'kai', 'brian'] as const).map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => {
                              onTriggerChoiceMoment(h);
                              onClose();
                            }}
                            className="rounded border border-amber-400/45 bg-amber-500/15 px-2 py-1 text-[10px] font-bold capitalize text-amber-200 hover:bg-amber-500/30"
                          >
                            {h === 'drake'
                              ? 'Last Note'
                              : h === 'emily'
                                ? 'The File'
                                : h === 'kai'
                                  ? 'Strings'
                                  : 'The Bridge'}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {onTriggerForeshadow && (
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] text-slate-400 uppercase">
                          Foreshadowing Level
                        </span>
                        <div className="flex gap-1">
                          {([1, 2, 3, 4] as const).map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setForeshadowLevel(lvl)}
                              className={`rounded border px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold ${
                                foreshadowLevel === lvl
                                  ? 'border-cyan-300 bg-cyan-500/30 text-cyan-100'
                                  : 'border-white/15 bg-slate-950 text-slate-400'
                              }`}
                            >
                              L{lvl}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="mt-1 grid grid-cols-4 gap-1">
                        {(['m3', 'm4', 'm5', 'm6'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              onTriggerForeshadow(m, foreshadowLevel);
                              onClose();
                            }}
                            className="rounded border border-cyan-400/45 bg-cyan-500/15 px-2 py-1 font-mono-tabular text-[10px] font-bold uppercase text-cyan-200 hover:bg-cyan-500/30"
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {onJumpToFakeHale && (
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToFakeHale();
                        onClose();
                      }}
                      className="w-full rounded border border-purple-400/50 bg-purple-500/20 px-2.5 py-1.5 text-[10px] font-bold text-purple-100 hover:bg-purple-500/35"
                    >
                      Jump to M5 Fake Hale (Passphrase H)
                    </button>
                  )}

                  {onFightBossWithPrevious && (
                    <div className="space-y-1.5 border-t border-white/10 pt-2">
                      <div className="text-[9px] text-slate-400 uppercase">
                        Fight Boss With Previous Choice
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <select
                          value={sandboxBoss}
                          onChange={(e) => setSandboxBoss(e.currentTarget.value as 'drake' | 'emily' | 'kai' | 'brian')}
                          className="rounded border border-white/15 bg-slate-950 px-1.5 py-1 text-[10px] text-slate-200"
                        >
                          <option value="drake">Boss: Drake</option>
                          <option value="emily">Boss: Emily</option>
                          <option value="kai">Boss: Kai</option>
                          <option value="brian">Boss: Brian</option>
                        </select>
                        <select
                          value={sandboxPrevHero}
                          onChange={(e) => setSandboxPrevHero(e.currentTarget.value as HeroId | 'none')}
                          className="rounded border border-white/15 bg-slate-950 px-1.5 py-1 text-[10px] text-slate-200"
                        >
                          <option value="none">Prev: None</option>
                          <option value="drake">Prev: Drake</option>
                          <option value="emily">Prev: Emily</option>
                          <option value="kai">Prev: Kai</option>
                          <option value="brian">Prev: Brian</option>
                        </select>
                        <select
                          value={sandboxPrevOutcome}
                          onChange={(e) => setSandboxPrevOutcome(e.currentTarget.value as 'spared' | 'absorbed')}
                          className="rounded border border-white/15 bg-slate-950 px-1.5 py-1 text-[10px] text-slate-200"
                        >
                          <option value="spared">Spared</option>
                          <option value="absorbed">Absorbed</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onFightBossWithPrevious(
                            sandboxBoss,
                            sandboxPrevHero === 'none' ? null : sandboxPrevHero,
                            sandboxPrevOutcome,
                          );
                          onClose();
                        }}
                        className="w-full rounded border border-rose-400/50 bg-rose-500/20 px-2.5 py-1 text-[10px] font-bold text-rose-100 hover:bg-rose-500/35"
                      >
                        Launch Boss Sandbox
                      </button>
                    </div>
                  )}

                  {(onUnlockBrianPower || onTriggerSonicBoom) && (
                    <div className="space-y-1.5 border-t border-white/10 pt-2">
                      <div className="text-[9px] text-amber-300 uppercase">
                        Mission 6B · Brian Powers &amp; Fusion
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {onUnlockBrianPower && (
                          <>
                            <button
                              type="button"
                              onClick={() => onUnlockBrianPower('spared')}
                              className="rounded border border-amber-400/45 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/30"
                            >
                              Unlock Afterburn
                            </button>
                            <button
                              type="button"
                              onClick={() => onUnlockBrianPower('absorbed')}
                              className="rounded border border-red-400/45 bg-red-500/15 px-2 py-1 text-[10px] font-bold text-red-200 hover:bg-red-500/30"
                            >
                              Unlock Stopped Clock
                            </button>
                          </>
                        )}
                        {onTriggerSonicBoom && (
                          <button
                            type="button"
                            onClick={() => {
                              onTriggerSonicBoom();
                              onClose();
                            }}
                            className="rounded border border-orange-400/55 bg-orange-500/20 px-2 py-1 text-[10px] font-bold text-orange-100 hover:bg-orange-500/35"
                          >
                            Test Sonic Boom
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Toggles */}
          <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={onToggleInvincibility}
              aria-pressed={invincible}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors ${
                invincible
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Infinite HP: {invincible ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={onUnlockAllPowers}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors ${
                allPowersUnlocked
                  ? 'border-emerald-400/75 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/15 bg-slate-900 text-slate-200 hover:border-emerald-400/50 hover:bg-slate-800'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              <span>{allPowersUnlocked ? 'Powers Unlocked' : 'Unlock All Powers'}</span>
            </button>

            {onUnlockAllMoves && (
              <button
                type="button"
                onClick={onUnlockAllMoves}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                  allMovesUnlocked
                    ? 'border-orange-400/75 bg-orange-500/20 text-orange-200'
                    : 'border-white/15 bg-slate-900 text-slate-200 hover:border-orange-400/50 hover:bg-slate-800'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>{allMovesUnlocked ? 'All Moves ON' : 'Unlock All Moves'}</span>
              </button>
            )}

            {onToggleShowHitboxes && (
              <button
                type="button"
                onClick={onToggleShowHitboxes}
                aria-pressed={showHitboxes}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                  showHitboxes
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span>Show Hitboxes: {showHitboxes ? 'ON' : 'OFF'}</span>
              </button>
            )}
          </div>

          {/* Sungaze Eye Beams (Testing) */}
          {(onToggleInfiniteHeat ||
            onInstantOverheat ||
            onTriggerDaybreak ||
            onToggleSungazeForm ||
            onToggleShowHeatValues) && (
            <div className="mt-3 border-t border-white/10 pt-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold tracking-wider text-orange-300 uppercase">
                  <Eye className="h-3.5 w-3.5" />
                  <span>Sungaze (Z)</span>
                </div>
                {sungazeTelemetry && (
                  <span className="font-mono-tabular text-[10px] text-slate-400">
                    {sungazeTelemetry.heat.toFixed(0)}/{sungazeTelemetry.maxHeat.toFixed(0)}
                    {sungazeTelemetry.overheated ? ' · OVH' : ''}
                  </span>
                )}
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {onToggleInfiniteHeat && (
                  <button
                    type="button"
                    onClick={onToggleInfiniteHeat}
                    aria-pressed={Boolean(sungazeTelemetry?.infiniteHeat)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                      sungazeTelemetry?.infiniteHeat
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    Infinite Heat: {sungazeTelemetry?.infiniteHeat ? 'ON' : 'OFF'}
                  </button>
                )}
                {onToggleShowHeatValues && (
                  <button
                    type="button"
                    onClick={onToggleShowHeatValues}
                    aria-pressed={Boolean(sungazeTelemetry?.showDebugValues)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                      sungazeTelemetry?.showDebugValues
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    Heat Values: {sungazeTelemetry?.showDebugValues ? 'ON' : 'OFF'}
                  </button>
                )}
                {onInstantOverheat && (
                  <button
                    type="button"
                    onClick={onInstantOverheat}
                    className="rounded-lg border border-red-500/50 bg-red-950/35 px-2.5 py-1.5 text-[11px] font-bold text-red-200 transition-colors hover:bg-red-900/45"
                  >
                    Instant Overheat
                  </button>
                )}
                {onTriggerDaybreak && (
                  <button
                    type="button"
                    onClick={onTriggerDaybreak}
                    className="flex items-center justify-center gap-1 rounded-lg border border-yellow-300/60 bg-yellow-500/20 px-2.5 py-1.5 text-[11px] font-bold text-yellow-100 transition-colors hover:bg-yellow-500/30"
                  >
                    <Sun className="h-3.5 w-3.5" />
                    <span>Trigger Daybreak</span>
                  </button>
                )}
              </div>

              {onToggleSungazeForm && (
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleSungazeForm('sungaze_pinpoint')}
                    aria-pressed={sungazeTelemetry?.unlockedPinpoint ?? true}
                    className={`rounded border px-2 py-1 text-[10px] font-bold transition-colors ${
                      (sungazeTelemetry?.unlockedPinpoint ?? true)
                        ? 'border-orange-400/70 bg-orange-500/20 text-orange-200'
                        : 'border-white/10 bg-slate-900 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    Pinpoint: {(sungazeTelemetry?.unlockedPinpoint ?? true) ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSungazeForm('sungaze_sunbeam')}
                    aria-pressed={sungazeTelemetry?.unlockedSunbeam ?? true}
                    className={`rounded border px-2 py-1 text-[10px] font-bold transition-colors ${
                      (sungazeTelemetry?.unlockedSunbeam ?? true)
                        ? 'border-orange-400/70 bg-orange-500/20 text-orange-200'
                        : 'border-white/10 bg-slate-900 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    Sunbeam: {(sungazeTelemetry?.unlockedSunbeam ?? true) ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSungazeForm('sungaze_daybreak')}
                    aria-pressed={sungazeTelemetry?.unlockedDaybreak ?? true}
                    className={`rounded border px-2 py-1 text-[10px] font-bold transition-colors ${
                      (sungazeTelemetry?.unlockedDaybreak ?? true)
                        ? 'border-yellow-300/70 bg-yellow-500/20 text-yellow-100'
                        : 'border-white/10 bg-slate-900 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    Daybreak: {(sungazeTelemetry?.unlockedDaybreak ?? true) ? 'ON' : 'OFF'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Skyway Repair & Collision Debug */}
          {(onToggleShowCollision || onRunSkywayValidator || onTeleportSkywaySegment) && (
            <div className="mt-4 rounded-xl border border-cyan-400/25 bg-slate-900/75 p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-cyan-300 uppercase">
                  <Car className="h-3.5 w-3.5" />
                  <span>Skyway Repair &amp; Debug</span>
                </div>
                {skywayDebug && (
                  <span className="font-mono-tabular text-[10px] text-slate-400">
                    {skywayDebug.segmentCount} seg · {skywayDebug.safetyNetSaves} save(s)
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {onToggleShowCollision && (
                  <button
                    type="button"
                    onClick={onToggleShowCollision}
                    aria-pressed={skywayDebug?.showCollision ?? false}
                    className={`rounded border px-2 py-1.5 text-[10px] font-bold transition-colors ${
                      skywayDebug?.showCollision
                        ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/15 bg-slate-950/70 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    Show collision: {skywayDebug?.showCollision ? 'ON' : 'OFF'}
                  </button>
                )}
                {onRunSkywayValidator && (
                  <button
                    type="button"
                    onClick={onRunSkywayValidator}
                    className="rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-1.5 text-[10px] font-bold text-cyan-200 transition-colors hover:bg-cyan-500/25"
                  >
                    Skyway validator
                  </button>
                )}
                {onTeleportSkywayBridgeMiddle && (
                  <button
                    type="button"
                    onClick={() => {
                      onTeleportSkywayBridgeMiddle();
                      onClose();
                    }}
                    className="rounded border border-sky-400/40 bg-sky-500/15 px-2 py-1.5 text-[10px] font-bold text-sky-200 transition-colors hover:bg-sky-500/25"
                  >
                    Bridge middle
                  </button>
                )}
                {onRunSkywayFallTest && (
                  <button
                    type="button"
                    onClick={() => {
                      onRunSkywayFallTest();
                      onClose();
                    }}
                    className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-1.5 text-[10px] font-bold text-amber-200 transition-colors hover:bg-amber-500/25"
                  >
                    Fall-through test
                  </button>
                )}
                {onTeleportSkywaySegment && (
                  <div className="col-span-2 flex items-center gap-1.5">
                    <label className="text-[10px] font-semibold text-slate-400">
                      Seg
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, (skywayDebug?.segmentCount ?? 11) - 1)}
                      value={skywaySegInput}
                      onChange={(e) =>
                        setSkywaySegInput(
                          Math.max(
                            0,
                            Math.min(
                              Math.max(0, (skywayDebug?.segmentCount ?? 11) - 1),
                              Number(e.target.value) || 0,
                            ),
                          ),
                        )
                      }
                      className="w-14 rounded border border-white/15 bg-slate-950 px-1.5 py-1 text-[10px] font-mono-tabular text-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onTeleportSkywaySegment(skywaySegInput);
                        onClose();
                      }}
                      className="flex-1 rounded border border-white/20 bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-200 transition-colors hover:bg-slate-700"
                    >
                      Teleport to Skyway segment {skywaySegInput}
                    </button>
                  </div>
                )}
              </div>

              {onSetTrafficDensity && (
                <div className="mt-2.5 flex items-center gap-2">
                  <span className="text-[10px] font-semibold text-slate-300">
                    Traffic density
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={150}
                    step={5}
                    value={Math.round((skywayDebug?.trafficDensity ?? 1) * 100)}
                    onChange={(e) => onSetTrafficDensity(Number(e.target.value) / 100)}
                    className="flex-1 accent-cyan-400"
                  />
                  <span className="w-10 text-right font-mono-tabular text-[10px] text-cyan-200">
                    {Math.round((skywayDebug?.trafficDensity ?? 1) * 100)}%
                  </span>
                </div>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
                <span><span className="font-bold text-emerald-400">■</span> Road/Deck</span>
                <span><span className="font-bold text-blue-400">■</span> Vehicles</span>
                <span><span className="font-bold text-yellow-400">■</span> Props/Gantries</span>
                <span><span className="font-bold text-rose-400">■</span> Validator Issues</span>
                {skywayDebug?.fallTestResult && (
                  <span
                    className={`font-mono-tabular font-bold ${
                      skywayDebug.fallTestResult.startsWith('PASS')
                        ? 'text-emerald-300'
                        : skywayDebug.fallTestResult.startsWith('FAIL')
                          ? 'text-rose-300'
                          : 'text-amber-300'
                    }`}
                  >
                    Fall test: {skywayDebug.fallTestResult}
                  </span>
                )}
              </div>

              {skywayDebug && (
                <div className="mt-2 rounded border border-white/10 bg-slate-950/80 p-2 font-mono-tabular text-[10px]">
                  <div className="mb-1 flex items-center justify-between text-slate-300">
                    <span>
                      Disconnected:{' '}
                      <strong className={skywayDebug.disconnectedCount > 0 ? 'text-rose-300' : 'text-emerald-300'}>
                        {skywayDebug.disconnectedCount}
                      </strong>
                      {' · '}Corridor hits:{' '}
                      <strong className={skywayDebug.corridorViolationCount > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                        {skywayDebug.corridorViolationCount}
                      </strong>
                    </span>
                  </div>
                  {skywayDebug.validationLines.length > 0 ? (
                    <div className="max-h-24 overflow-y-auto space-y-0.5 text-slate-400">
                      {skywayDebug.validationLines.map((line, i) => (
                        <div key={i} className="truncate">{line}</div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-emerald-300/80">No active Skyway validator or landmark issues.</div>
                  )}
                </div>
              )}
            </div>
          )}

          {(onToggleWorldPlanOverlay || onRunWorldValidator) && (
            <div className="mt-4 rounded-lg border border-sky-400/25 bg-slate-900/75 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  World Master Plan (7680×7680m · ~2.94× Area)
                </div>
                {worldPlanDebug && (
                  <span className="font-mono-tabular text-[10px] text-slate-400">
                    {worldPlanDebug.roadNodes}n · {worldPlanDebug.roadEdges}e · {worldPlanDebug.futureExpansionGates} gates
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {onToggleWorldPlanOverlay && (
                  <button
                    type="button"
                    aria-pressed={worldPlanDebug?.showOverlay ?? false}
                    onClick={onToggleWorldPlanOverlay}
                    className={`rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      worldPlanDebug?.showOverlay
                        ? 'border-sky-300 bg-sky-500/25 text-sky-100'
                        : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    Show world plan overlay: {worldPlanDebug?.showOverlay ? 'ON' : 'OFF'}
                  </button>
                )}
                {onRunWorldValidator && (
                  <button
                    type="button"
                    onClick={onRunWorldValidator}
                    className="rounded border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 transition-colors hover:bg-emerald-500/30"
                  >
                    Run world validator
                  </button>
                )}
              </div>
              {worldPlanDebug && (
                <div className="mt-2 rounded border border-white/10 bg-slate-950/80 p-2 font-mono-tabular text-[10px] text-slate-300">
                  <div>
                    Islands:{' '}
                    <strong className={worldPlanDebug.connectedComponents > 1 ? 'text-rose-300' : 'text-emerald-300'}>
                      {worldPlanDebug.connectedComponents}
                    </strong>
                    {' · '}Disconnected:{' '}
                    <strong className={worldPlanDebug.disconnectedEdges > 0 ? 'text-rose-300' : 'text-emerald-300'}>
                      {worldPlanDebug.disconnectedEdges}
                    </strong>
                    {' · '}Dead ends:{' '}
                    <strong className={worldPlanDebug.deadEnds > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                      {worldPlanDebug.deadEnds}
                    </strong>
                    {' · '}Anchors:{' '}
                    <strong className={worldPlanDebug.anchorsOutsideActive > 0 ? 'text-rose-300' : 'text-emerald-300'}>
                      {worldPlanDebug.anchorsChecked - worldPlanDebug.anchorsOutsideActive}/{worldPlanDebug.anchorsChecked}
                    </strong>
                    {' · '}6B Bridge:{' '}
                    <strong className={worldPlanDebug.mission6BBridgeReady ? 'text-emerald-300' : 'text-rose-300'}>
                      {worldPlanDebug.mission6BBridgeReady ? 'READY' : 'MISSING'}
                    </strong>
                  </div>
                  {worldPlanDebug.issues.length > 0 ? (
                    <div className="mt-1 max-h-24 overflow-y-auto space-y-0.5 text-amber-300">
                      {worldPlanDebug.issues.map((issue, idx) => (
                        <div key={idx} className="truncate">{issue}</div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-1 text-emerald-300/80">
                      All road connections, anchors, and Skyway Bridge Mission 6B checks passed.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* THE NEST Hub & Confession Dev Controls */}
          <div className="mt-4 rounded-lg border border-amber-400/30 bg-slate-900/75 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                THE NEST · Hub, Routines &amp; Confession
              </div>
              {nestTelemetry && (
                <span className="font-mono-tabular text-[10px] text-slate-300">
                  {nestTelemetry.clockText} ({nestTelemetry.phase}) · {nestTelemetry.dayCyclePaused ? 'PAUSED' : 'LIVE'}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onJumpTo('hales_hideout');
                  onClose();
                }}
                className="rounded border border-emerald-400/45 bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-100 hover:bg-emerald-500/30"
              >
                Jump to THE NEST
              </button>
              {onTriggerConfessionNow && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerConfessionNow();
                    onClose();
                  }}
                  className="rounded border border-amber-400/45 bg-amber-500/20 px-2.5 py-1 text-[10px] font-bold text-amber-100 hover:bg-amber-500/30"
                >
                  Trigger Confession
                </button>
              )}
              {onTriggerConfessionChoice && (
                <>
                  <button
                    type="button"
                    onClick={() => { onTriggerConfessionChoice('forgive'); onClose(); }}
                    className="rounded border border-white/25 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-white hover:bg-slate-700"
                  >
                    Confession: Forgive
                  </button>
                  <button
                    type="button"
                    onClick={() => { onTriggerConfessionChoice('question'); onClose(); }}
                    className="rounded border border-white/25 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-white hover:bg-slate-700"
                  >
                    Confession: Question
                  </button>
                  <button
                    type="button"
                    onClick={() => { onTriggerConfessionChoice('walk_away'); onClose(); }}
                    className="rounded border border-white/25 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-white hover:bg-slate-700"
                  >
                    Confession: Walk Away
                  </button>
                </>
              )}
              {onUnlockAllNestSpaces && (
                <button
                  type="button"
                  onClick={onUnlockAllNestSpaces}
                  className="rounded border border-violet-400/40 bg-violet-500/20 px-2 py-1 text-[10px] font-bold text-violet-100 hover:bg-violet-500/30"
                >
                  Unlock All Spaces
                </button>
              )}
              {onToggleNestDayCycle && (
                <button
                  type="button"
                  onClick={onToggleNestDayCycle}
                  className="rounded border border-sky-400/40 bg-sky-500/20 px-2 py-1 text-[10px] font-bold text-sky-100 hover:bg-sky-500/30"
                >
                  {nestTelemetry?.dayCyclePaused ? 'Resume Nest Clock' : 'Pause Nest Clock'}
                </button>
              )}
            </div>

            {onSetNestTimeOfDay && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="text-slate-400">Nest Time:</span>
                {[
                  { label: 'Morning', t: 0.28 },
                  { label: 'Afternoon', t: 0.56 },
                  { label: 'Evening', t: 0.8 },
                  { label: 'Night', t: 0.96 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onSetNestTimeOfDay(opt.t)}
                    className="rounded border border-white/15 bg-slate-800 px-2 py-0.5 text-slate-200 hover:bg-slate-700"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {onReplayBroadcast && nestTelemetry && nestTelemetry.availableBroadcasts.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1 text-[10px]">
                <span className="text-slate-400">News TV:</span>
                {nestTelemetry.availableBroadcasts.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      onReplayBroadcast(b.id);
                      onClose();
                    }}
                    className="rounded border border-red-400/35 bg-red-950/35 px-2 py-0.5 text-red-200 hover:bg-red-900/50"
                  >
                    {b.id}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Mission 7 Part A: THE VAULT */}
          <div className="mt-4 rounded-xl border border-rose-500/35 bg-[#12080e]/75 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono-tabular text-[11px] font-bold tracking-wider text-rose-300 uppercase">
                Mission 7 Parts A &amp; B · THE VAULT
              </div>
              {vaultTelemetry && (
                <span className="font-mono-tabular text-[10px] text-rose-200/80">
                  Sublevel {vaultTelemetry.sublevel} · Logs {vaultTelemetry.logsFound}/{vaultTelemetry.logsTotal} · AI {vaultTelemetry.discardAiEnabled ? 'ON' : 'OFF'}
                </span>
              )}
            </div>

            {onJumpToVaultSublevel && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="text-slate-400">Jump Sublevel:</span>
                {([-10, -12, -14, -15, -16, -17, -18, -19, -20] as const).map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => {
                      onJumpToVaultSublevel(sub);
                      onClose();
                    }}
                    className="rounded border border-rose-400/35 bg-rose-950/50 px-2 py-0.5 font-mono-tabular font-bold text-rose-100 hover:bg-rose-800/50"
                  >
                    {sub}
                  </button>
                ))}
              </div>
            )}

            {onSpawnTrainingYardDiscard && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="text-slate-400">Spawn in Training Yard:</span>
                {(['wanderer', 'climber', 'hulk'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => {
                      onSpawnTrainingYardDiscard(kind);
                      onClose();
                    }}
                    className="rounded border border-amber-400/35 bg-amber-950/40 px-2 py-0.5 font-bold text-amber-100 capitalize hover:bg-amber-800/50"
                  >
                    {kind}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
              {onToggleVaultDiscardAi && (
                <button
                  type="button"
                  onClick={onToggleVaultDiscardAi}
                  className="rounded border border-white/15 bg-slate-800 px-2 py-1 font-bold text-slate-100 hover:bg-slate-700"
                >
                  {vaultTelemetry?.discardAiEnabled === false ? 'Enable Discard AI' : 'Pause Discard AI'}
                </button>
              )}
              {onToggleVaultDiscardDebug && (
                <button
                  type="button"
                  onClick={onToggleVaultDiscardDebug}
                  className="rounded border border-cyan-400/35 bg-cyan-950/40 px-2 py-1 font-bold text-cyan-100 hover:bg-cyan-900/50"
                >
                  {vaultTelemetry?.showDiscardDebug ? 'Hide Sight/Hearing' : 'Show Sight/Hearing'}
                </button>
              )}
              {onToggleVaultNoiseMeter && (
                <button
                  type="button"
                  onClick={onToggleVaultNoiseMeter}
                  className="rounded border border-emerald-400/35 bg-emerald-950/40 px-2 py-1 font-bold text-emerald-100 hover:bg-emerald-900/50"
                >
                  Toggle Noise Meter
                </button>
              )}
              {onGiveOrRemoveVaultLogs && (
                <>
                  <button
                    type="button"
                    onClick={() => onGiveOrRemoveVaultLogs(true)}
                    className="rounded border border-rose-400/35 bg-rose-950/40 px-2 py-1 font-bold text-rose-100 hover:bg-rose-900/50"
                  >
                    Give All 12 Logs
                  </button>
                  <button
                    type="button"
                    onClick={() => onGiveOrRemoveVaultLogs(false)}
                    className="rounded border border-white/15 bg-slate-800 px-2 py-1 font-bold text-slate-200 hover:bg-slate-700"
                  >
                    Remove All Logs
                  </button>
                </>
              )}
              {onCalmAllVaultDiscards && (
                <button
                  type="button"
                  onClick={onCalmAllVaultDiscards}
                  className="rounded border border-emerald-400/45 bg-emerald-900/40 px-2 py-1 font-bold text-emerald-100 hover:bg-emerald-800/50"
                >
                  Calm All in Room
                </button>
              )}
              {onKnockOutAllVaultDiscards && (
                <button
                  type="button"
                  onClick={onKnockOutAllVaultDiscards}
                  className="rounded border border-orange-400/45 bg-orange-900/40 px-2 py-1 font-bold text-orange-100 hover:bg-orange-800/50"
                >
                  KO All in Room
                </button>
              )}
            </div>

            {(onPlayVaultFinalLog || onToggleVaultRosaState || onToggleVaultShowAllPodNotes || onSetKaiChoice) && (
              <div className="mt-2.5 border-t border-rose-500/20 pt-2">
                <div className="mb-1.5 font-mono-tabular text-[10px] font-bold tracking-wider text-rose-200/80 uppercase">
                  Mission 7 Part B · Controls
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  {onPlayVaultFinalLog && (
                    <button
                      type="button"
                      onClick={() => {
                        onPlayVaultFinalLog();
                        onClose();
                      }}
                      className="rounded border border-sky-400/45 bg-sky-950/50 px-2 py-1 font-bold text-sky-100 hover:bg-sky-800/50"
                    >
                      Play Final Log (#12)
                    </button>
                  )}
                  {onToggleVaultRosaState && (
                    <button
                      type="button"
                      onClick={onToggleVaultRosaState}
                      className="rounded border border-amber-300/45 bg-amber-950/45 px-2 py-1 font-bold text-amber-100 hover:bg-amber-800/50"
                    >
                      Toggle Rosa State{vaultTelemetry?.rosaStatus ? ` (${vaultTelemetry.rosaStatus})` : ''}
                    </button>
                  )}
                  {onToggleVaultShowAllPodNotes && (
                    <button
                      type="button"
                      onClick={onToggleVaultShowAllPodNotes}
                      className={`rounded border px-2 py-1 font-bold ${
                        vaultTelemetry?.showAllPodNotes
                          ? 'border-emerald-300 bg-emerald-700/40 text-emerald-50'
                          : 'border-white/15 bg-slate-800 text-slate-100 hover:bg-slate-700'
                      }`}
                    >
                      Toggle Pod Note Beacons
                    </button>
                  )}
                  {onSetKaiChoice && (
                    <>
                      <button
                        type="button"
                        onClick={() => onSetKaiChoice('spared')}
                        className="rounded border border-purple-400/45 bg-purple-950/45 px-2 py-1 font-bold text-purple-100 hover:bg-purple-800/50"
                      >
                        Kai: Spared
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetKaiChoice('absorbed')}
                        className="rounded border border-fuchsia-400/45 bg-fuchsia-950/45 px-2 py-1 font-bold text-fuchsia-100 hover:bg-fuchsia-800/50"
                      >
                        Kai: Absorbed
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {(onStartMission7PartC ||
              onStartMission7RooftopEnding ||
              onSetHollowAgitation ||
              onToggleRosaCalmed ||
              onSetHaleConfession ||
              onSetHeroChoiceForTest) && (
              <div className="mt-2.5 border-t border-amber-400/25 pt-2">
                <div className="mb-1.5 font-mono-tabular text-[10px] font-bold tracking-wider text-amber-200/90 uppercase">
                  Mission 7 Part C · Hollow &amp; Ending
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  {onStartMission7PartC && (
                    <>
                      <button
                        type="button"
                        onClick={() => { onStartMission7PartC('chamber'); onClose(); }}
                        className="rounded border border-amber-300/45 bg-amber-950/45 px-2 py-1 font-bold text-amber-100 hover:bg-amber-800/50"
                      >
                        Chamber
                      </button>
                      <button
                        type="button"
                        onClick={() => { onStartMission7PartC('phase1'); onClose(); }}
                        className="rounded border border-orange-400/45 bg-orange-950/45 px-2 py-1 font-bold text-orange-100 hover:bg-orange-800/50"
                      >
                        Phase 1
                      </button>
                      <button
                        type="button"
                        onClick={() => { onStartMission7PartC('phase2'); onClose(); }}
                        className="rounded border border-orange-400/45 bg-orange-950/45 px-2 py-1 font-bold text-orange-100 hover:bg-orange-800/50"
                      >
                        Phase 2
                      </button>
                      <button
                        type="button"
                        onClick={() => { onStartMission7PartC('phase3'); onClose(); }}
                        className="rounded border border-amber-300/45 bg-amber-950/45 px-2 py-1 font-bold text-amber-100 hover:bg-amber-800/50"
                      >
                        Phase 3 (Reach)
                      </button>
                      <button
                        type="button"
                        onClick={() => { onStartMission7PartC('touch'); onClose(); }}
                        className="rounded border border-yellow-300/45 bg-yellow-950/45 px-2 py-1 font-bold text-yellow-100 hover:bg-yellow-800/50"
                      >
                        Play Touch
                      </button>
                      <button
                        type="button"
                        onClick={() => { onStartMission7PartC('ascent'); onClose(); }}
                        className="rounded border border-emerald-300/45 bg-emerald-950/45 px-2 py-1 font-bold text-emerald-100 hover:bg-emerald-800/50"
                      >
                        Play Ascent
                      </button>
                    </>
                  )}
                  {onStartMission7RooftopEnding && (
                    <button
                      type="button"
                      onClick={() => { onStartMission7RooftopEnding(); onClose(); }}
                      className="rounded border border-sky-300/45 bg-sky-950/45 px-2 py-1 font-bold text-sky-100 hover:bg-sky-800/50"
                    >
                      Jump Rooftop
                    </button>
                  )}
                  {onSetHollowAgitation && (
                    <>
                      <button
                        type="button"
                        onClick={() => onSetHollowAgitation(100)}
                        className="rounded border border-rose-400/45 bg-rose-950/45 px-2 py-1 font-bold text-rose-100 hover:bg-rose-800/50"
                      >
                        Fill Agitation (100)
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetHollowAgitation(0)}
                        className="rounded border border-emerald-400/45 bg-emerald-950/45 px-2 py-1 font-bold text-emerald-100 hover:bg-emerald-800/50"
                      >
                        Drain Agitation (0)
                      </button>
                    </>
                  )}
                  {onToggleRosaCalmed && (
                    <button
                      type="button"
                      onClick={onToggleRosaCalmed}
                      className="rounded border border-amber-300/45 bg-slate-900 px-2 py-1 font-bold text-amber-100 hover:bg-slate-800"
                    >
                      Toggle rosaCalmed{vaultTelemetry?.rosaCalmed ? ' (ON)' : ' (OFF)'}
                    </button>
                  )}
                </div>
                {onSetHaleConfession && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px]">
                    <span className="text-slate-400">haleConfession:</span>
                    {(['forgive', 'question', 'walk_away'] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => onSetHaleConfession(c)}
                        className="rounded border border-white/15 bg-slate-800 px-1.5 py-0.5 font-bold text-slate-100 hover:bg-slate-700"
                      >
                        {c}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => onSetHaleConfession(null)}
                      className="rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 text-slate-300 hover:bg-slate-800"
                    >
                      clear
                    </button>
                  </div>
                )}
                {onSetHeroChoiceForTest && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px]">
                    {(['drake', 'emily', 'kai', 'brian'] as const).map((h) => (
                      <span key={h} className="inline-flex items-center gap-0.5 rounded border border-white/10 bg-black/30 px-1 py-0.5">
                        <span className="mr-0.5 uppercase text-slate-400">{h}:</span>
                        <button
                          type="button"
                          onClick={() => onSetHeroChoiceForTest(h, 'spared')}
                          className="rounded bg-emerald-900/60 px-1 text-emerald-100 hover:bg-emerald-700"
                        >
                          S
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetHeroChoiceForTest(h, 'absorbed')}
                          className="rounded bg-rose-900/60 px-1 text-rose-100 hover:bg-rose-700"
                        >
                          A
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Locations & Underground (M7–M8) */}
          <div className="mt-4 rounded-xl border border-cyan-500/35 bg-[#08131d]/80 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono-tabular text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
                Locations &amp; Underground · M7–M8 Prep
              </div>
              {worldPlanDebug && (
                <span className="font-mono-tabular text-[10px] text-cyan-200/80">
                  UG {worldPlanDebug.undergroundVolumes ?? 0} vols · M7 Annex{' '}
                  {worldPlanDebug.mission7AnnexReady ? 'OK' : 'WARN'} · M8 Sky{' '}
                  {worldPlanDebug.mission8SkyReady ? 'OK' : 'WARN'}
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
              {onTeleportServiceAnnex && (
                <button
                  type="button"
                  onClick={() => { onTeleportServiceAnnex(); onClose(); }}
                  className="rounded border border-amber-400/35 bg-amber-950/45 px-2 py-1 font-bold text-amber-100 hover:bg-amber-800/50"
                >
                  Service Annex Dock
                </button>
              )}
              {onTeleportCampusAnnexRoof && (
                <button
                  type="button"
                  onClick={() => { onTeleportCampusAnnexRoof(); onClose(); }}
                  className="rounded border border-sky-400/35 bg-sky-950/45 px-2 py-1 font-bold text-sky-100 hover:bg-sky-800/50"
                >
                  Campus Annex Roof
                </button>
              )}
              {onTeleportFoundersLanding && (
                <button
                  type="button"
                  onClick={() => { onTeleportFoundersLanding(); onClose(); }}
                  className="rounded border border-emerald-400/35 bg-emerald-950/45 px-2 py-1 font-bold text-emerald-100 hover:bg-emerald-800/50"
                >
                  Founders Landing
                </button>
              )}
              {onTeleportArenaTunnel && (
                <button
                  type="button"
                  onClick={() => { onTeleportArenaTunnel(); onClose(); }}
                  className="rounded border border-purple-400/35 bg-purple-950/45 px-2 py-1 font-bold text-purple-100 hover:bg-purple-800/50"
                >
                  Arena Service Tunnel
                </button>
              )}
              {onTeleportAscentShaft && (
                <button
                  type="button"
                  onClick={() => { onTeleportAscentShaft(); onClose(); }}
                  className="rounded border border-emerald-400/35 bg-emerald-950/45 px-2 py-1 font-bold text-emerald-100 hover:bg-emerald-800/50"
                >
                  Ascent Shaft (-30)
                </button>
              )}
            </div>

            {onJumpToVaultRoom && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="text-slate-400">Vault Skeleton (-20..-30):</span>
                {VAULT_SKELETON_ROOM_IDS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => { onJumpToVaultRoom(r.id); onClose(); }}
                    className="rounded border border-cyan-400/30 bg-cyan-950/45 px-2 py-0.5 font-mono-tabular font-semibold text-cyan-100 hover:bg-cyan-800/50"
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
              {onToggleUndergroundOverlay && (
                <button
                  type="button"
                  onClick={onToggleUndergroundOverlay}
                  className={`rounded border px-2 py-1 font-bold ${
                    worldPlanDebug?.undergroundOverlayVisible
                      ? 'border-cyan-300 bg-cyan-600/40 text-cyan-50'
                      : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  Underground Overlay: {worldPlanDebug?.undergroundOverlayVisible ? 'ON' : 'OFF'}
                </button>
              )}
              {onToggleUnlockSealedDoors && (
                <button
                  type="button"
                  onClick={onToggleUnlockSealedDoors}
                  className={`rounded border px-2 py-1 font-bold ${
                    worldPlanDebug?.sealedDoorsUnlocked
                      ? 'border-emerald-300 bg-emerald-600/40 text-emerald-50'
                      : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  Unlock All Sealed Doors: {worldPlanDebug?.sealedDoorsUnlocked ? 'ON' : 'OFF'}
                </button>
              )}
              {onToggleRooftopRain && (
                <button
                  type="button"
                  onClick={onToggleRooftopRain}
                  className={`rounded border px-2 py-1 font-bold ${
                    worldPlanDebug?.rooftopRainEnabled
                      ? 'border-sky-300 bg-sky-600/40 text-sky-50'
                      : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  Rooftop Rain: {worldPlanDebug?.rooftopRainEnabled ? 'ON' : 'OFF'}
                </button>
              )}
              {onToggleMission8Storm && (
                <button
                  type="button"
                  onClick={onToggleMission8Storm}
                  className={`rounded border px-2 py-1 font-bold ${
                    worldPlanDebug?.mission8StormEnabled
                      ? 'border-amber-300 bg-amber-600/40 text-amber-50'
                      : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  Mission 8 Storm Sky: {worldPlanDebug?.mission8StormEnabled ? 'ON' : 'OFF'}
                </button>
              )}
            </div>

            {worldPlanDebug?.undergroundIssues && worldPlanDebug.undergroundIssues.length > 0 && (
              <div className="mt-2 rounded border border-rose-500/35 bg-rose-950/40 p-2 text-[10px] text-rose-200">
                {worldPlanDebug.undergroundIssues.map((iss, i) => (
                  <div key={i}>• {iss}</div>
                ))}
              </div>
            )}
          </div>

          {/* Meridian Bay & Drift Island (Mission 8A/8B Locations) */}
          <div className="rounded-lg border border-cyan-400/35 bg-cyan-950/20 p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
                Meridian Bay &amp; Drift Island
              </span>
              <span className="font-mono-tabular text-[10px] text-slate-400">
                {bayTelemetry?.bayChunksLoaded ?? 0} chunks · {bayTelemetry?.patrolActiveCount ?? 0} boats
              </span>
            </div>

            {onTeleportBayTarget && (
              <div className="mt-2 grid grid-cols-3 gap-1 text-[9px]">
                {[
                  ['barge_graveyard', 'Graveyard'],
                  ['patrol_station', 'Patrol Stn'],
                  ['drift_tomas_house', "Tomas's House"],
                  ['drift_dive_shed', 'Dive Shed'],
                  ['drift_dock', 'The Dock'],
                  ['drift_dees_gym', "Dee's Gym"],
                  ['drift_pips_roof', "Pip's Roof"],
                  ['drift_lighthouse', 'Lighthouse'],
                  ['drift_common_kitchen', 'Kitchen'],
                  ['drift_boat_yard', 'Boat Yard'],
                  ['drift_cellar', 'Low Cellar'],
                  ['dive-site-1', 'Dive Site 1'],
                  ['dive-site-2', 'Dive Site 2'],
                  ['dive-site-3', 'Dive Site 3'],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onTeleportBayTarget(id)}
                    className="rounded border border-cyan-400/30 bg-slate-900/70 px-1.5 py-1 font-semibold text-cyan-100 hover:bg-cyan-800/40"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px]">
              {onToggleIslandFogGate && (
                <button
                  type="button"
                  onClick={onToggleIslandFogGate}
                  className={`rounded border px-2 py-1 font-bold ${
                    bayTelemetry?.driftFogActive
                      ? 'border-amber-300/70 bg-amber-600/35 text-amber-50'
                      : 'border-emerald-400/50 bg-emerald-700/35 text-emerald-100'
                  }`}
                >
                  Fog Gate: {bayTelemetry?.driftFogActive ? 'SEALED' : 'OPEN'}
                </button>
              )}
              {onToggleWaterRoutesOverlay && (
                <button
                  type="button"
                  onClick={onToggleWaterRoutesOverlay}
                  className={`rounded border px-2 py-1 font-bold ${
                    bayTelemetry?.showWaterRoutes
                      ? 'border-cyan-300 bg-cyan-600/40 text-cyan-50'
                      : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  Water/UW Overlay: {bayTelemetry?.showWaterRoutes ? 'ON' : 'OFF'}
                </button>
              )}
              {onSpawnPatrolBoat && (
                <button
                  type="button"
                  onClick={onSpawnPatrolBoat}
                  className="rounded border border-rose-400/50 bg-rose-700/35 px-2 py-1 font-bold text-rose-100 hover:bg-rose-600/45"
                >
                  Spawn Patrol Boat
                </button>
              )}
              {onToggleBoatRadii && (
                <button
                  type="button"
                  onClick={onToggleBoatRadii}
                  className={`rounded border px-2 py-1 font-bold ${
                    bayTelemetry?.showBoatRadii
                      ? 'border-rose-300 bg-rose-600/40 text-rose-50'
                      : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  Boat Sight/Sonar: {bayTelemetry?.showBoatRadii ? 'ON' : 'OFF'}
                </button>
              )}
              {onToggleInfiniteBreath && (
                <button
                  type="button"
                  onClick={onToggleInfiniteBreath}
                  className={`col-span-2 rounded border px-2 py-1 font-bold ${
                    bayTelemetry?.infiniteBreath
                      ? 'border-emerald-300 bg-emerald-600/40 text-emerald-50'
                      : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  Infinite Breath: {bayTelemetry?.infiniteBreath ? 'ON' : 'OFF'}
                </button>
              )}
            </div>
            {bayTelemetry?.underwaterIssues && bayTelemetry.underwaterIssues.length > 0 && (
              <div className="mt-2 rounded border border-rose-500/35 bg-rose-950/40 p-2 text-[10px] text-rose-200">
                {bayTelemetry.underwaterIssues.map((iss, i) => (
                  <div key={i}>• {iss}</div>
                ))}
              </div>
            )}
          </div>

          {/* Mission 8: GRAVITY & THE STRATOSPHERE */}
          <div className="rounded-lg border border-sky-400/35 bg-sky-950/20 p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular text-[11px] font-bold tracking-wider text-sky-300 uppercase">
                Mission 8 · GRAVITY &amp; Stratosphere
              </span>
              <span className="font-mono-tabular text-[10px] text-slate-400">
                {heroChoices?.mark ? heroChoices.mark.toUpperCase() : 'UNRESOLVED'}
              </span>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px]">
              {onStartMission8 && (
                <button
                  type="button"
                  onClick={() => onStartMission8('opening')}
                  className="rounded border border-amber-300/60 bg-amber-600/30 px-2 py-1 font-bold text-amber-100 hover:bg-amber-600/45"
                >
                  Start Mission 8
                </button>
              )}
              {onTeleportStratosphere && (
                <button
                  type="button"
                  onClick={onTeleportStratosphere}
                  className="rounded border border-indigo-300/60 bg-indigo-600/30 px-2 py-1 font-bold text-indigo-100 hover:bg-indigo-600/45"
                >
                  Stratosphere (540m)
                </button>
              )}
              {onOpenLoadoutOverflow && (
                <button
                  type="button"
                  onClick={onOpenLoadoutOverflow}
                  className="col-span-2 rounded border border-amber-400/50 bg-slate-900 px-2 py-1 font-bold text-amber-200 hover:bg-slate-800"
                >
                  Open 5-Powers Loadout Screen
                </button>
              )}
            </div>

            {onJumpMission8Phase && (
              <div className="mt-2">
                <div className="mb-1 text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                  Jump to Phase
                </div>
                <div className="grid grid-cols-4 gap-1 text-[10px]">
                  {(['opening', 'phase1', 'phase2', 'phase3', 'choice', 'dive', 'complete'] as const).map((ph) => (
                    <button
                      key={ph}
                      type="button"
                      onClick={() => onJumpMission8Phase(ph)}
                      className="rounded border border-white/15 bg-slate-800 px-1.5 py-1 font-bold text-slate-200 uppercase hover:bg-slate-700"
                    >
                      {ph === 'dive' ? 'Spare Dive' : ph}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {onTriggerMission8Counter && (
              <div className="mt-2 rounded border border-white/10 bg-slate-950/60 p-2 text-[10px]">
                <div className="mb-1 text-[9px] font-bold tracking-wider text-rose-300 uppercase">
                  Mid-Fight Counter Phase
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <select
                    aria-label="Counter previous boss"
                    value={m8CounterHero}
                    onChange={(e) => setM8CounterHero(e.target.value as 'drake' | 'emily' | 'kai' | 'brian')}
                    className="rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 text-slate-200"
                  >
                    <option value="drake">Drake</option>
                    <option value="emily">Emily</option>
                    <option value="kai">Kai</option>
                    <option value="brian">Brian</option>
                  </select>
                  <select
                    aria-label="Counter previous outcome"
                    value={m8CounterOutcome}
                    onChange={(e) => setM8CounterOutcome(e.target.value as 'spared' | 'absorbed')}
                    className="rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 text-slate-200"
                  >
                    <option value="spared">Spared</option>
                    <option value="absorbed">Absorbed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => onTriggerMission8Counter(m8CounterHero, m8CounterOutcome)}
                    className="rounded border border-rose-400/60 bg-rose-600/35 px-2 py-0.5 font-bold text-rose-100 hover:bg-rose-600/50"
                  >
                    Trigger Counter
                  </button>
                </div>
              </div>
            )}

            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px]">
              {onToggleThinAir && (
                <button
                  type="button"
                  onClick={onToggleThinAir}
                  className={`rounded border px-2 py-1 font-bold ${
                    stratosphereThinAirEnabled
                      ? 'border-sky-300 bg-sky-600/40 text-sky-50'
                      : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  Thin Air: {stratosphereThinAirEnabled ? 'ON' : 'OFF'}
                </button>
              )}
              {onToggleAirDebug && (
                <button
                  type="button"
                  onClick={onToggleAirDebug}
                  className={`rounded border px-2 py-1 font-bold ${
                    stratosphereShowAirDebug
                      ? 'border-cyan-300 bg-cyan-600/40 text-cyan-50'
                      : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  Air Values: {stratosphereShowAirDebug ? 'ON' : 'OFF'}
                </button>
              )}
              {onToggleLearningDebug && (
                <button
                  type="button"
                  onClick={onToggleLearningDebug}
                  className={`col-span-2 rounded border px-2 py-1 font-bold ${
                    mission8ShowLearningDebug
                      ? 'border-amber-300 bg-amber-600/40 text-amber-50'
                      : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  Mark Learning Counter: {mission8ShowLearningDebug ? 'ON' : 'OFF'}
                </button>
              )}
              {onSetMarkOutcome && (
                <>
                  <button
                    type="button"
                    onClick={() => onSetMarkOutcome('spared')}
                    className="rounded border border-amber-300/60 bg-amber-600/25 px-2 py-1 font-bold text-amber-100 hover:bg-amber-600/45"
                  >
                    Set Mark Spared
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetMarkOutcome('absorbed')}
                    className="rounded border border-red-400/60 bg-red-700/25 px-2 py-1 font-bold text-red-100 hover:bg-red-700/45"
                  >
                    Set Mark Absorbed
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
