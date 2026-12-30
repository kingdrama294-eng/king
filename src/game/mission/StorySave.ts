import {
  AbilityId,
  Act2MissionId,
  BossOrderEntry,
  ChoiceWitnessType,
  DialogueTone,
  HaleConfessionChoice,
  HeroId,
  HeroPowerId,
  ReputationEventRecord,
  ToneCounts,
  UpgradeId,
  UpgradeLevels,
  VaultFragmentId,
} from '../types';
import { BALANCE } from '../config/BalanceConfig';
import { NEST_DEFAULT_UNLOCKED_SPACES } from './NestContent';

export type StoryCheckpointId =
  | 'mission1_part_a_cutscene'
  | 'mission1_part_a_labs'
  | 'mission1_part_a_security'
  | 'mission1_part_b_atrium'
  | 'mission1_part_b_climb'
  | 'mission1_complete'
  | 'mission2_part_a_entry'
  | 'mission2_part_a_boss'
  | 'mission2_part_a_complete'
  | 'mission2_part_b_freefall'
  | 'mission2_part_b_emily1'
  | 'mission2_part_b_emily2'
  | 'mission2_part_b_emily3'
  | 'mission2_part_b_founders'
  | 'mission3_part_a_intro'
  | 'mission3_part_a_t1'
  | 'mission3_part_a_t2'
  | 'mission3_part_a_t3'
  | 'mission3_part_a_t4'
  | 'mission3_part_b_boss'
  | 'mission3_part_b_defeat'
  | 'mission4_part_a_intro'
  | 'mission4_part_a_car3'
  | 'mission4_part_a_car6'
  | 'mission4_part_a_vault'
  | 'mission4_part_b_boss'
  | 'mission4_part_b_defeat'
  | 'mission5_part_a_intro'
  | 'mission5_part_a_b1'
  | 'mission5_part_a_b2'
  | 'mission5_part_a_b3'
  | 'mission5_part_b_mindscape'
  | 'mission5_part_b_boss'
  | 'mission5_part_b_defeat'
  | 'mission6_part_a_intro'
  | 'mission6_part_a_convoy'
  | 'mission6_part_a_t1'
  | 'mission6_part_a_t2'
  | 'mission6_part_a_t3'
  | 'mission6_part_b_boss'
  | 'mission6_part_b_sync'
  | 'mission6_part_b_phase3'
  | 'mission6_part_b_choice'
  | 'mission7_part_a_entry'
  | 'mission7_part_a_checkpoint'
  | 'mission7_part_a_atrium'
  | 'mission7_part_a_sub20'
  | 'mission7_part_b_entry'
  | 'mission7_part_b_cleaners'
  | 'mission7_part_b_archive'
  | 'mission7_part_b_gallery'
  | 'mission7_part_b_atrium'
  | 'mission7_part_b_sub30'
  | 'mission7_part_c_chamber'
  | 'mission7_part_c_phase2'
  | 'mission7_part_c_reach'
  | 'mission7_part_c_ascent'
  | 'mission7_part_c_rooftop'
  | 'mission8_opening'
  | 'mission8_phase1'
  | 'mission8_phase2'
  | 'mission8_phase3'
  | 'mission8_choice'
  | 'mission8_dive'
  | 'mission8_complete'
  | 'open_world';

export type HeroChoiceOutcome = 'spared' | 'absorbed';

export interface Mission3SavedStats {
  elapsedSeconds: number;
  civiliansSaved: number;
  civiliansHurt: number;
  choice?: HeroChoiceOutcome;
}

export interface Mission4SavedStats {
  elapsedSeconds: number;
  perfectCounters: number;
  choice?: HeroChoiceOutcome;
}

export interface Mission5SavedStats {
  elapsedSeconds: number;
  timesSpotted: number;
  blocksFreed: number;
  choice?: HeroChoiceOutcome;
}

export interface Mission6SavedStats {
  elapsedSeconds: number;
  parries: number;
  choice?: HeroChoiceOutcome;
}

export interface Mission7SavedStats {
  elapsedSeconds: number;
  discardsCalmed: number;
  discardsKnockedOut: number;
  logsFound: number;
  noKill: true;
}

export interface Mission1SavedStats {
  elapsedSeconds: number;
  guardsNeutralized: number;
  totalGuards: number;
  doorsBreached: number;
  rebirthUsed: boolean;
}

export interface Mission2SavedStats {
  elapsedSeconds: number;
  timesCaught: number;
  ringsPassed: number;
  totalRings: number;
}

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  description: string;
  costs: readonly [number, number, number];
  levelLabels: readonly [string, string, string];
}

export const UPGRADE_DEFS: readonly UpgradeDefinition[] = [
  {
    id: 'punch_damage',
    name: 'Strike Kinetics',
    description: 'Amplifies melee & slam impact force against armor and shields.',
    costs: [120, 260, 480],
    levelLabels: ['+28% Strike DMG', '+58% Strike DMG', '+95% Strike DMG'],
  },
  {
    id: 'health',
    name: 'Cellular Resilience',
    description: 'Increases maximum cellular integrity and vitality capacity.',
    costs: [100, 240, 440],
    levelLabels: ['125 Max HP', '155 Max HP', '190 Max HP'],
  },
  {
    id: 'flight_speed',
    name: 'Thermal Aerojets',
    description: 'Raises cruise, supersonic boost, and carve turn impulse speed.',
    costs: [110, 250, 460],
    levelLabels: ['+16% Flight Speed', '+32% Flight Speed', '+50% Flight Speed'],
  },
  {
    id: 'boost_duration',
    name: 'Afterburner Reserve',
    description: 'Extends high-speed flight boost sustain before draining energy.',
    costs: [100, 220, 420],
    levelLabels: ['+35% Boost Window', '+70% Boost Window', '+110% Boost Window'],
  },
  {
    id: 'arc_overload',
    name: 'Arc Overload Coils',
    description: 'Extends Lightning chain jumps, conductivity radius, and arc voltage.',
    costs: [130, 270, 500],
    levelLabels: ['+1 Chain · +15% Arc', '+2 Chains · +32% Arc', '+3 Chains · +50% Arc'],
  },
  {
    id: 'pyro_surge',
    name: 'Pyro Core Injector',
    description: 'Widens Fireball & Flame Nova blast radius and thermal intensity.',
    costs: [130, 270, 500],
    levelLabels: ['+16% Radius · +18% DMG', '+32% Radius · +38% DMG', '+50% Radius · +65% DMG'],
  },
  {
    id: 'tk_mastery',
    name: 'Graviton Amplifier',
    description: 'Increases Telekinesis grab range, pulse radius, and throw velocity.',
    costs: [115, 245, 455],
    levelLabels: ['+16% Reach · +18% Throw', '+32% Reach · +38% Throw', '+50% Reach · +60% Throw'],
  },
  {
    id: 'rebirth_mastery',
    name: 'Phoenix Core Lattice',
    description: 'Shortens Rebirth recovery and restores bonus protective health on revival.',
    costs: [145, 295, 540],
    levelLabels: ['-18% CD · +35 Bonus HP', '-32% CD · +60 Bonus HP', '-48% CD · +95 Bonus HP'],
  },
  {
    id: 'sungaze_heat_capacity',
    name: 'Sungaze Heat Capacity',
    description: 'Raises maximum Sungaze Heat capacity before overheat locks your eye beams.',
    costs: [110, 240, 440],
    levelLabels: ['+20% Heat Capacity', '+42% Heat Capacity', '+68% Heat Capacity'],
  },
  {
    id: 'sungaze_heat_recovery',
    name: 'Sungaze Heat Recovery',
    description: 'Speeds up passive Heat cooling whenever Sungaze is not firing.',
    costs: [105, 230, 420],
    levelLabels: ['+25% Cooling Speed', '+52% Cooling Speed', '+85% Cooling Speed'],
  },
  {
    id: 'sungaze_daybreak_cooldown',
    name: 'Daybreak Cooldown',
    description: 'Reduces recovery time between airborne Daybreak beams.',
    costs: [140, 290, 520],
    levelLabels: ['-15% Cooldown (38s)', '-28% Cooldown (32s)', '-42% Cooldown (26s)'],
  },
];

export const DEFAULT_UPGRADES: UpgradeLevels = {
  punch_damage: 0,
  health: 0,
  flight_speed: 0,
  boost_duration: 0,
  arc_overload: 0,
  pyro_surge: 0,
  tk_mastery: 0,
  rebirth_mastery: 0,
  sungaze_heat_capacity: 0,
  sungaze_heat_recovery: 0,
  sungaze_daybreak_cooldown: 0,
};

export interface UpgradeMultipliers {
  punchDamageMult: number;
  maxHealth: number;
  flightSpeedMult: number;
  boostDrainMult: number;
  lightningChainHops: number;
  lightningRadiusMult: number;
  lightningDamageMult: number;
  fireRadiusMult: number;
  fireDamageMult: number;
  tkRangeMult: number;
  tkThrowMult: number;
  rebirthCooldownMult: number;
  rebirthBonusShield: number;
  sungazeHeatCapacityMult: number;
  sungazeHeatRecoveryMult: number;
  sungazeDaybreakCooldownMult: number;
}

export function getUpgradeMultipliers(upgrades?: Partial<UpgradeLevels>): UpgradeMultipliers {
  const clampLvl = (v?: number) => Math.max(0, Math.min(3, Math.floor(v ?? 0)));
  const lvlPunch = clampLvl(upgrades?.punch_damage);
  const lvlHealth = clampLvl(upgrades?.health);
  const lvlSpeed = clampLvl(upgrades?.flight_speed);
  const lvlBoost = clampLvl(upgrades?.boost_duration);
  const lvlArc = clampLvl(upgrades?.arc_overload);
  const lvlPyro = clampLvl(upgrades?.pyro_surge);
  const lvlTk = clampLvl(upgrades?.tk_mastery);
  const lvlRebirth = clampLvl(upgrades?.rebirth_mastery);
  const lvlSgCap = clampLvl(upgrades?.sungaze_heat_capacity);
  const lvlSgRec = clampLvl(upgrades?.sungaze_heat_recovery);
  const lvlSgDb = clampLvl(upgrades?.sungaze_daybreak_cooldown);

  const punchTable = [1.0, 1.28, 1.58, 1.95];
  const healthTable = [100, 125, 155, 190];
  const speedTable = [1.0, 1.16, 1.32, 1.5];
  const boostDrainTable = [1.0, 0.74, 0.59, 0.47];
  const arcHopsTable = [0, 1, 2, 3];
  const arcRadiusTable = [1.0, 1.15, 1.32, 1.5];
  const arcDmgTable = [1.0, 1.18, 1.38, 1.62];
  const fireRadiusTable = [1.0, 1.16, 1.32, 1.5];
  const fireDmgTable = [1.0, 1.18, 1.38, 1.65];
  const tkRangeTable = [1.0, 1.16, 1.32, 1.5];
  const tkThrowTable = [1.0, 1.18, 1.38, 1.6];
  const rebirthCdTable = [1.0, 0.82, 0.68, 0.52];
  const rebirthShieldTable = [0, 35, 60, 95];

  return {
    punchDamageMult: punchTable[lvlPunch],
    maxHealth: healthTable[lvlHealth],
    flightSpeedMult: speedTable[lvlSpeed],
    boostDrainMult: boostDrainTable[lvlBoost],
    lightningChainHops: arcHopsTable[lvlArc],
    lightningRadiusMult: arcRadiusTable[lvlArc],
    lightningDamageMult: arcDmgTable[lvlArc],
    fireRadiusMult: fireRadiusTable[lvlPyro],
    fireDamageMult: fireDmgTable[lvlPyro],
    tkRangeMult: tkRangeTable[lvlTk],
    tkThrowMult: tkThrowTable[lvlTk],
    rebirthCooldownMult: rebirthCdTable[lvlRebirth],
    rebirthBonusShield: rebirthShieldTable[lvlRebirth],
    sungazeHeatCapacityMult: BALANCE.sungaze.upgrades.heatCapacityMult[lvlSgCap],
    sungazeHeatRecoveryMult: BALANCE.sungaze.upgrades.heatRecoveryMult[lvlSgRec],
    sungazeDaybreakCooldownMult: BALANCE.sungaze.upgrades.daybreakCooldownMult[lvlSgDb],
  };
}

export interface StorySaveData {
  version: 1;
  currentMission: 'mission1' | 'mission2' | 'mission3' | 'mission4' | 'mission5' | 'mission6' | 'mission7' | 'mission8' | 'open_world';
  checkpoint: StoryCheckpointId;
  completedMissions: string[];
  openWorldUnlocked: boolean;
  rebirthUnlocked: boolean;
  unlockedPowers: AbilityId[];
  choices: {
    heroes: Record<string, HeroChoiceOutcome>;
    storyFlags: Record<string, string | boolean>;
  };
  mission1Stats?: Mission1SavedStats;
  mission2Stats?: Mission2SavedStats;
  mission3Stats?: Mission3SavedStats;
  mission4Stats?: Mission4SavedStats;
  mission5Stats?: Mission5SavedStats;
  mission6Stats?: Mission6SavedStats;
  mission7Stats?: Mission7SavedStats;
  mission8Stats?: {
    elapsedSeconds: number;
    parries: number;
    highestAltitude: number;
    choice: HeroChoiceOutcome;
  };
  mission8Complete: boolean;
  markRoomUnlocked: boolean;
  markWoundStage: number;
  markSightingsDisabled: boolean;
  loadoutOverflowShown: boolean;
  embers: number;
  upgrades: UpgradeLevels;
  collectedKillaFiles: string[];
  hideoutVisited: boolean;
  act2Completed: Act2MissionId[];
  flightChallengeBestMs: Record<string, number>;
  filesRevealedOnMap: boolean;
  /** 4-slot hero power loadout saved across sessions */
  equippedLoadout: (HeroPowerId | null)[];
  /** True after player completes Hale's Ignite lesson in the hideout */
  igniteLearned: boolean;
  /** One-time Ember gauge tutorial flags */
  emberTutorials: {
    oneSegment: boolean;
    fullGauge: boolean;
  };
  /** Unspent Kindling dropped in open world when Ashed */
  ashedKindlingDrop: { x: number; y: number; z: number; amount: number } | null;
  /** Save migration version (3 = canon toneCounts, bossOrder, vaultFragments, tutorials, Mark sightings) */
  powerMigrationVersion: number;
  /** Counts of PHONIX's dialogue tones chosen across story scenes */
  toneCounts: ToneCounts;
  /** Ordered list of Act II bosses defeated and whether spared or absorbed */
  bossOrder: BossOrderEntry[];
  /** Collected Vault key fragments from Missions 3-6 */
  vaultFragments: VaultFragmentId[];
  /** Whether the Confession interlude placeholder has already been shown at THE NEST */
  confessionShown: boolean;
  /** Count of rare open-world Mark sightings triggered */
  markSightingsCount: number;
  /** IDs of one-time tutorial prompts already shown */
  seenTutorials: string[];
  /** User setting: show one-time tutorial prompts (default true) */
  showTutorialPrompts: boolean;
  /** Recorded witnessed choice events for the future Reputation meter */
  reputationEvents: ReputationEventRecord[];
  /** Permanent blink scar on THE NEST wall if Emily was spared */
  emilyNestScar: boolean;
  /** Bonus flag if player passed the passphrase test before following fake Hale */
  hollowCityPassphraseBonus: boolean;
  /** Brian's convoy manifest trailing note */
  mission6ConvoyManifestNote: string;
  /** Skyway Bridge post-Mission 6 ticker status */
  skywayBridgeStatus: 'open' | 'closed' | 'reopened';
  /** Unlocked spaces inside THE NEST */
  nestUnlockedSpaces: string[];
  /** Resident hero IDs already talked to inside THE NEST */
  nestMetResidents: string[];
  /** Broadcast IDs watched at the News Terminal */
  watchedBroadcasts: string[];
  /** Hero power strand IDs whose Genome Map wake-up pulse has played */
  wokenGenomeStrands: string[];
  /** Future absorbed-hero objects placed on the Memory Wall (0 / 5 initially) */
  memoryWallItems: string[];
  /** Player choice during Dr. Hale's Confession interlude */
  haleConfession: HaleConfessionChoice | null;
  /** Timestamp (ms) when the 4th vault fragment was collected (hidden stat) */
  fourthFragmentCollectedAt: number | null;
  /** Hidden seconds waited between collecting the 4th fragment and entering THE NEST */
  timeToConfessionSec: number | null;
  /** Normalized Nest day/night clock (0..1; ~10 real minutes per cycle) */
  nestTimeOfDay: number;
  /** Optional dev toggle to pause Nest day/night clock */
  nestDayCyclePaused: boolean;
  /** Mission 7 Part A (The Vault) collected GENESIS audio log IDs */
  vaultLogsFound: string[];
  /** Mission 7 Part A non-lethal counters */
  vaultDiscardsCalmed: number;
  vaultDiscardsKnockedOut: number;
  /** Saved flashlight toggle state inside THE VAULT */
  vaultFlashlightOn: boolean;
  /** Mission 7 story & foreshadowing flags */
  calmedFirstDiscard: boolean;
  sawArenaScratches: boolean;
  sawD00Cradle: boolean;
  sawD12Drawing: boolean;
  sawFrostedHand: boolean;
  observationRoomTone: DialogueTone | null;
  emilySawDrawing: boolean;
  emilyDrawingEchoPending: boolean;
  vaultCheckpointPos: { x: number; y: number; z: number } | null;
  /** Mission 7 Part B flags & state */
  rosaCalmed: boolean;
  rosaHurt: boolean;
  rosaEncounterResolved: boolean;
  rosaTerminalRevealed: boolean;
  harborLullabyHeard: boolean;
  vesselRevealed: boolean;
  personalPodTone: DialogueTone | null;
  vaultPodsInspected: string[];
  vaultPartBComplete: boolean;
  /** Mission 7 Part C save flags */
  hollowCalmed: boolean;
  memoriesExplained: boolean;
  vaultMission7Complete: boolean;
  vaultPostMissionSafe: boolean;
  vaultMission7TimeSec: number;
  vaultHollowNoteUnlocked: boolean;
  vaultGenomeNoteUnlocked: boolean;
  halePostVaultFirstVisitShown: boolean;
  haleReturnTone: DialogueTone | null;
  /** Mission 7 & 8 permanent location discovery/unlock flags */
  vaultEntered: boolean;
  arenaTunnelExplored: boolean;
  rooftopElevatorUnlocked: boolean;
  /** Mission 8A/8B Drift Island & Meridian Bay permanent location flags */
  blackoutCompleted: boolean;
  driftIslandReached: boolean;
  updatedAt: number;
}

export const STORY_SAVE_STORAGE_KEY = 'phonix_story_save_v1';
const LEGACY_MISSION1_COMPLETE_KEY = 'phonix_mission1_complete_v1';

const VALID_CHECKPOINTS: ReadonlySet<string> = new Set([
  'mission1_part_a_cutscene',
  'mission1_part_a_labs',
  'mission1_part_a_security',
  'mission1_part_b_atrium',
  'mission1_part_b_climb',
  'mission1_complete',
  'mission2_part_a_entry',
  'mission2_part_a_boss',
  'mission2_part_a_complete',
  'mission2_part_b_freefall',
  'mission2_part_b_emily1',
  'mission2_part_b_emily2',
  'mission2_part_b_emily3',
  'mission2_part_b_founders',
  'mission3_part_a_intro',
  'mission3_part_a_t1',
  'mission3_part_a_t2',
  'mission3_part_a_t3',
  'mission3_part_a_t4',
  'mission3_part_b_boss',
  'mission3_part_b_defeat',
  'mission4_part_a_intro',
  'mission4_part_a_car3',
  'mission4_part_a_car6',
  'mission4_part_a_vault',
  'mission4_part_b_boss',
  'mission4_part_b_defeat',
  'mission5_part_a_intro',
  'mission5_part_a_b1',
  'mission5_part_a_b2',
  'mission5_part_a_b3',
  'mission5_part_b_mindscape',
  'mission5_part_b_boss',
  'mission5_part_b_defeat',
  'mission6_part_a_intro',
  'mission6_part_a_convoy',
  'mission6_part_a_t1',
  'mission6_part_a_t2',
  'mission6_part_a_t3',
  'mission6_part_b_boss',
  'mission6_part_b_sync',
  'mission6_part_b_phase3',
  'mission6_part_b_choice',
  'mission7_part_a_entry',
  'mission7_part_a_checkpoint',
  'mission7_part_a_atrium',
  'mission7_part_a_sub20',
  'mission7_part_b_entry',
  'mission7_part_b_cleaners',
  'mission7_part_b_archive',
  'mission7_part_b_gallery',
  'mission7_part_b_atrium',
  'mission7_part_b_sub30',
  'mission7_part_c_chamber',
  'mission7_part_c_phase2',
  'mission7_part_c_reach',
  'mission7_part_c_ascent',
  'mission7_part_c_rooftop',
  'mission8_opening',
  'mission8_phase1',
  'mission8_phase2',
  'mission8_phase3',
  'mission8_choice',
  'mission8_dive',
  'mission8_complete',
  'open_world',
]);

const VALID_ABILITIES: ReadonlySet<AbilityId> = new Set([
  'flight',
  'telekinesis',
  'lightning',
  'fire',
]);

const VALID_ACT2_MISSIONS: ReadonlySet<string> = new Set([
  'dead_air',
  'blinkstorm',
  'hollow_city',
  'zero_second',
]);

const VALID_HERO_IDS: ReadonlySet<HeroId> = new Set([
  'drake',
  'emily',
  'kai',
  'brian',
  'mark',
]);

const VALID_VAULT_FRAGMENTS: ReadonlySet<VaultFragmentId> = new Set([
  'drake_broadcast',
  'emily_subject04',
  'kai_vault_codes',
  'brian_manifest',
]);

export function createDefaultStorySave(): StorySaveData {
  return {
    version: 1,
    currentMission: 'mission1',
    checkpoint: 'mission1_part_a_cutscene',
    completedMissions: [],
    openWorldUnlocked: false,
    rebirthUnlocked: false,
    unlockedPowers: ['telekinesis'],
    choices: {
      heroes: {},
      storyFlags: {},
    },
    embers: 0,
    upgrades: { ...DEFAULT_UPGRADES },
    collectedKillaFiles: [],
    hideoutVisited: false,
    act2Completed: [],
    flightChallengeBestMs: {},
    filesRevealedOnMap: false,
    equippedLoadout: [null, null, null, null],
    igniteLearned: false,
    emberTutorials: { oneSegment: false, fullGauge: false },
    ashedKindlingDrop: null,
    powerMigrationVersion: 5,
    toneCounts: { spark: 0, ash: 0, flame: 0 },
    bossOrder: [],
    vaultFragments: [],
    confessionShown: false,
    markSightingsCount: 0,
    seenTutorials: [],
    showTutorialPrompts: true,
    reputationEvents: [],
    emilyNestScar: false,
    hollowCityPassphraseBonus: false,
    mission6ConvoyManifestNote: 'Vessel compatibility: confirmed.',
    skywayBridgeStatus: 'open',
    nestUnlockedSpaces: [...NEST_DEFAULT_UNLOCKED_SPACES],
    nestMetResidents: [],
    watchedBroadcasts: [],
    wokenGenomeStrands: [],
    memoryWallItems: [],
    haleConfession: null,
    fourthFragmentCollectedAt: null,
    timeToConfessionSec: null,
    nestTimeOfDay: BALANCE.nest.morningResetTime,
    nestDayCyclePaused: false,
    vaultLogsFound: [],
    vaultDiscardsCalmed: 0,
    vaultDiscardsKnockedOut: 0,
    vaultFlashlightOn: BALANCE.vault.flashlight.defaultOn,
    calmedFirstDiscard: false,
    sawArenaScratches: false,
    sawD00Cradle: false,
    sawD12Drawing: false,
    sawFrostedHand: false,
    observationRoomTone: null,
    emilySawDrawing: false,
    emilyDrawingEchoPending: false,
    vaultCheckpointPos: null,
    rosaCalmed: false,
    rosaHurt: false,
    rosaEncounterResolved: false,
    rosaTerminalRevealed: false,
    harborLullabyHeard: false,
    vesselRevealed: false,
    personalPodTone: null,
    vaultPodsInspected: [],
    vaultPartBComplete: false,
    hollowCalmed: false,
    memoriesExplained: false,
    vaultMission7Complete: false,
    vaultPostMissionSafe: false,
    vaultMission7TimeSec: 0,
    vaultHollowNoteUnlocked: false,
    vaultGenomeNoteUnlocked: false,
    halePostVaultFirstVisitShown: false,
    haleReturnTone: null,
    vaultEntered: false,
    arenaTunnelExplored: false,
    rooftopElevatorUnlocked: false,
    mission8Complete: false,
    markRoomUnlocked: false,
    markWoundStage: 0,
    markSightingsDisabled: false,
    loadoutOverflowShown: false,
    blackoutCompleted: false,
    driftIslandReached: false,
    updatedAt: Date.now(),
  };
}

let cachedStorySaveRaw: string | null = null;
let cachedStorySaveValue: StorySaveData | null = null;
let cachedStorySaveValid = false;

export function loadStorySaveCached(): Readonly<StorySaveData> | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORY_SAVE_STORAGE_KEY);
    if (cachedStorySaveValid && raw === cachedStorySaveRaw) {
      return cachedStorySaveValue;
    }
    const parsed = loadStorySave();
    cachedStorySaveRaw = raw;
    cachedStorySaveValue = parsed;
    cachedStorySaveValid = true;
    return parsed;
  } catch {
    return null;
  }
}

export function loadStorySave(): StorySaveData | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORY_SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StorySaveData>;
    if (!parsed || typeof parsed !== 'object') return null;

    const checkpoint: StoryCheckpointId =
      typeof parsed.checkpoint === 'string' && VALID_CHECKPOINTS.has(parsed.checkpoint)
        ? (parsed.checkpoint as StoryCheckpointId)
        : 'mission1_part_a_cutscene';

    const unlockedPowers: AbilityId[] = Array.isArray(parsed.unlockedPowers)
      ? parsed.unlockedPowers.filter((p): p is AbilityId => VALID_ABILITIES.has(p as AbilityId))
      : ['telekinesis'];
    if (!unlockedPowers.includes('telekinesis')) {
      unlockedPowers.push('telekinesis');
    }

    const completedMissions = Array.isArray(parsed.completedMissions)
      ? parsed.completedMissions.filter((m): m is string => typeof m === 'string')
      : [];

    const heroes: Record<string, HeroChoiceOutcome> = {};
    if (parsed.choices?.heroes && typeof parsed.choices.heroes === 'object') {
      for (const [k, v] of Object.entries(parsed.choices.heroes)) {
        if (v === 'spared' || v === 'absorbed') {
          heroes[k] = v;
        }
      }
    }

    const storyFlags: Record<string, string | boolean> = {};
    if (parsed.choices?.storyFlags && typeof parsed.choices.storyFlags === 'object') {
      for (const [k, v] of Object.entries(parsed.choices.storyFlags)) {
        if (typeof v === 'string' || typeof v === 'boolean') {
          storyFlags[k] = v;
        }
      }
    }

    const currentMission: StorySaveData['currentMission'] =
      parsed.currentMission === 'mission2' ||
      parsed.currentMission === 'mission3' ||
      parsed.currentMission === 'mission4' ||
      parsed.currentMission === 'mission5' ||
      parsed.currentMission === 'mission6' ||
      parsed.currentMission === 'mission7' ||
      parsed.currentMission === 'mission8' ||
      parsed.currentMission === 'open_world'
        ? parsed.currentMission
        : 'mission1';

    const upgrades: UpgradeLevels = {
      punch_damage: Math.max(0, Math.min(3, Math.floor(parsed.upgrades?.punch_damage ?? 0))),
      health: Math.max(0, Math.min(3, Math.floor(parsed.upgrades?.health ?? 0))),
      flight_speed: Math.max(0, Math.min(3, Math.floor(parsed.upgrades?.flight_speed ?? 0))),
      boost_duration: Math.max(0, Math.min(3, Math.floor(parsed.upgrades?.boost_duration ?? 0))),
      arc_overload: Math.max(0, Math.min(3, Math.floor(parsed.upgrades?.arc_overload ?? 0))),
      pyro_surge: Math.max(0, Math.min(3, Math.floor(parsed.upgrades?.pyro_surge ?? 0))),
      tk_mastery: Math.max(0, Math.min(3, Math.floor(parsed.upgrades?.tk_mastery ?? 0))),
      rebirth_mastery: Math.max(0, Math.min(3, Math.floor(parsed.upgrades?.rebirth_mastery ?? 0))),
      sungaze_heat_capacity: Math.max(0, Math.min(3, Math.floor(parsed.upgrades?.sungaze_heat_capacity ?? 0))),
      sungaze_heat_recovery: Math.max(0, Math.min(3, Math.floor(parsed.upgrades?.sungaze_heat_recovery ?? 0))),
      sungaze_daybreak_cooldown: Math.max(0, Math.min(3, Math.floor(parsed.upgrades?.sungaze_daybreak_cooldown ?? 0))),
    };

    const collectedKillaFiles = Array.isArray(parsed.collectedKillaFiles)
      ? Array.from(
          new Set(parsed.collectedKillaFiles.filter((f): f is string => typeof f === 'string')),
        )
      : [];

    const act2Completed = Array.isArray(parsed.act2Completed)
      ? Array.from(
          new Set(
            parsed.act2Completed.filter(
              (m): m is Act2MissionId => typeof m === 'string' && VALID_ACT2_MISSIONS.has(m),
            ),
          ),
        )
      : [];

    const flightChallengeBestMs: Record<string, number> = {};
    if (parsed.flightChallengeBestMs && typeof parsed.flightChallengeBestMs === 'object') {
      for (const [k, v] of Object.entries(parsed.flightChallengeBestMs)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          flightChallengeBestMs[k] = v;
        }
      }
    }

    const HERO_TO_POWER: Record<string, HeroPowerId> = {
      drake: 'phoenix_cry',
      emily: 'blink_surge',
      kai: 'hollow_pulse',
      brian: 'zero_freeze',
      mark: 'vanguard_slam',
    };
    const VALID_POWER_IDS = new Set<HeroPowerId>([
      'phoenix_cry',
      'blink_surge',
      'hollow_pulse',
      'zero_freeze',
      'vanguard_slam',
    ]);
    const POWER_TO_HERO: Record<HeroPowerId, string> = {
      phoenix_cry: 'drake',
      blink_surge: 'emily',
      hollow_pulse: 'kai',
      zero_freeze: 'brian',
      vanguard_slam: 'mark',
    };

    const rawLoadout = Array.isArray(parsed.equippedLoadout)
      ? parsed.equippedLoadout.slice(0, 4)
      : [null, null, null, null];
    const equippedLoadout: (HeroPowerId | null)[] = [null, null, null, null];
    const seen = new Set<HeroPowerId>();
    for (let i = 0; i < 4; i++) {
      const p = rawLoadout[i];
      if (
        typeof p === 'string' &&
        VALID_POWER_IDS.has(p as HeroPowerId) &&
        !seen.has(p as HeroPowerId)
      ) {
        const heroKey = POWER_TO_HERO[p as HeroPowerId];
        if (heroes[heroKey] === 'spared' || heroes[heroKey] === 'absorbed') {
          equippedLoadout[i] = p as HeroPowerId;
          seen.add(p as HeroPowerId);
        }
      }
    }
    // Auto-migrate any unlocked hero powers from old saves into the first empty slots
    let didMigrate = (parsed.powerMigrationVersion ?? 1) < 2;
    for (const [heroKey, outcome] of Object.entries(heroes)) {
      if (outcome !== 'spared' && outcome !== 'absorbed') continue;
      const pid = HERO_TO_POWER[heroKey];
      if (!pid || seen.has(pid)) continue;
      const emptyIdx = equippedLoadout.indexOf(null);
      if (emptyIdx >= 0) {
        equippedLoadout[emptyIdx] = pid;
        seen.add(pid);
        didMigrate = true;
      }
    }

    const ashedDropRaw = parsed.ashedKindlingDrop;
    const ashedKindlingDrop =
      ashedDropRaw &&
      typeof ashedDropRaw.x === 'number' &&
      typeof ashedDropRaw.y === 'number' &&
      typeof ashedDropRaw.z === 'number' &&
      typeof ashedDropRaw.amount === 'number' &&
      ashedDropRaw.amount > 0
        ? {
            x: ashedDropRaw.x,
            y: ashedDropRaw.y,
            z: ashedDropRaw.z,
            amount: Math.floor(ashedDropRaw.amount),
          }
        : null;

    const toneCounts: ToneCounts = {
      spark:
        typeof parsed.toneCounts?.spark === 'number' && Number.isFinite(parsed.toneCounts.spark)
          ? Math.max(0, Math.floor(parsed.toneCounts.spark))
          : 0,
      ash:
        typeof parsed.toneCounts?.ash === 'number' && Number.isFinite(parsed.toneCounts.ash)
          ? Math.max(0, Math.floor(parsed.toneCounts.ash))
          : 0,
      flame:
        typeof parsed.toneCounts?.flame === 'number' && Number.isFinite(parsed.toneCounts.flame)
          ? Math.max(0, Math.floor(parsed.toneCounts.flame))
          : 0,
    };

    const bossOrder: BossOrderEntry[] = [];
    const seenBossHeroes = new Set<HeroId>();
    if (Array.isArray(parsed.bossOrder)) {
      for (const entry of parsed.bossOrder) {
        if (
          entry &&
          VALID_HERO_IDS.has(entry.heroId) &&
          (entry.outcome === 'spared' || entry.outcome === 'absorbed') &&
          !seenBossHeroes.has(entry.heroId)
        ) {
          bossOrder.push({ heroId: entry.heroId, outcome: entry.outcome });
          seenBossHeroes.add(entry.heroId);
        }
      }
    }
    // Migrate legacy saves with defeated heroes not yet present in bossOrder
    const act2HeroMap: Record<Act2MissionId, HeroId> = {
      dead_air: 'drake',
      blinkstorm: 'emily',
      hollow_city: 'kai',
      zero_second: 'brian',
    };
    if ((parsed.powerMigrationVersion ?? 1) < 3) {
      didMigrate = true;
      for (const mId of act2Completed) {
        const hId = act2HeroMap[mId];
        if (!seenBossHeroes.has(hId)) {
          const outcome = heroes[hId];
          if (outcome === 'spared' || outcome === 'absorbed') {
            bossOrder.push({ heroId: hId, outcome });
            seenBossHeroes.add(hId);
          }
        }
      }
    }

    const vaultFragments: VaultFragmentId[] = Array.isArray(parsed.vaultFragments)
      ? Array.from(
          new Set(
            parsed.vaultFragments.filter((f): f is VaultFragmentId =>
              typeof f === 'string' && VALID_VAULT_FRAGMENTS.has(f as VaultFragmentId),
            ),
          ),
        )
      : [];
    // Backfill vault fragments for already-completed Missions 3-6 on older saves
    if ((parsed.powerMigrationVersion ?? 1) < 3) {
      const mToFrag: Record<Act2MissionId, VaultFragmentId> = {
        dead_air: 'drake_broadcast',
        blinkstorm: 'emily_subject04',
        hollow_city: 'kai_vault_codes',
        zero_second: 'brian_manifest',
      };
      for (const mId of act2Completed) {
        const f = mToFrag[mId];
        if (!vaultFragments.includes(f)) {
          vaultFragments.push(f);
        }
      }
    }

    const seenTutorials = Array.isArray(parsed.seenTutorials)
      ? Array.from(new Set(parsed.seenTutorials.filter((t): t is string => typeof t === 'string')))
      : [];

    const migrated: StorySaveData = {
      version: 1,
      currentMission,
      checkpoint,
      completedMissions,
      openWorldUnlocked: Boolean(parsed.openWorldUnlocked),
      rebirthUnlocked: Boolean(parsed.rebirthUnlocked),
      unlockedPowers,
      choices: { heroes, storyFlags },
      mission1Stats: parsed.mission1Stats,
      mission2Stats: parsed.mission2Stats,
      mission3Stats: parsed.mission3Stats,
      mission4Stats: parsed.mission4Stats,
      mission5Stats: parsed.mission5Stats,
      mission6Stats: parsed.mission6Stats,
      embers:
        typeof parsed.embers === 'number' && Number.isFinite(parsed.embers)
          ? Math.max(0, Math.floor(parsed.embers))
          : 0,
      upgrades,
      collectedKillaFiles,
      hideoutVisited: Boolean(parsed.hideoutVisited),
      act2Completed,
      flightChallengeBestMs,
      filesRevealedOnMap: Boolean(parsed.filesRevealedOnMap),
      equippedLoadout,
      igniteLearned: Boolean(parsed.igniteLearned),
      emberTutorials: {
        oneSegment: Boolean(parsed.emberTutorials?.oneSegment),
        fullGauge: Boolean(parsed.emberTutorials?.fullGauge),
      },
      ashedKindlingDrop,
      powerMigrationVersion: 5,
      toneCounts,
      bossOrder,
      vaultFragments,
      confessionShown: Boolean(parsed.confessionShown),
      markSightingsCount:
        typeof parsed.markSightingsCount === 'number' && Number.isFinite(parsed.markSightingsCount)
          ? Math.max(0, Math.floor(parsed.markSightingsCount))
          : 0,
      seenTutorials,
      showTutorialPrompts:
        typeof parsed.showTutorialPrompts === 'boolean' ? parsed.showTutorialPrompts : true,
      reputationEvents: Array.isArray(parsed.reputationEvents) ? parsed.reputationEvents : [],
      emilyNestScar: Boolean(parsed.emilyNestScar),
      hollowCityPassphraseBonus: Boolean(parsed.hollowCityPassphraseBonus),
      mission6ConvoyManifestNote:
        typeof parsed.mission6ConvoyManifestNote === 'string' && parsed.mission6ConvoyManifestNote.length > 0
          ? parsed.mission6ConvoyManifestNote
          : 'Vessel compatibility: confirmed.',
      skywayBridgeStatus:
        parsed.skywayBridgeStatus === 'closed' || parsed.skywayBridgeStatus === 'reopened'
          ? parsed.skywayBridgeStatus
          : 'open',
      nestUnlockedSpaces: Array.isArray(parsed.nestUnlockedSpaces)
        ? Array.from(
            new Set([
              ...NEST_DEFAULT_UNLOCKED_SPACES,
              ...parsed.nestUnlockedSpaces.filter((s): s is string => typeof s === 'string'),
            ]),
          )
        : [...NEST_DEFAULT_UNLOCKED_SPACES],
      nestMetResidents: Array.isArray(parsed.nestMetResidents)
        ? Array.from(new Set(parsed.nestMetResidents.filter((s): s is string => typeof s === 'string')))
        : [],
      watchedBroadcasts: Array.isArray(parsed.watchedBroadcasts)
        ? Array.from(new Set(parsed.watchedBroadcasts.filter((s): s is string => typeof s === 'string')))
        : [],
      wokenGenomeStrands: Array.isArray(parsed.wokenGenomeStrands)
        ? Array.from(new Set(parsed.wokenGenomeStrands.filter((s): s is string => typeof s === 'string')))
        : [],
      memoryWallItems: Array.isArray(parsed.memoryWallItems)
        ? Array.from(new Set(parsed.memoryWallItems.filter((s): s is string => typeof s === 'string')))
        : [],
      haleConfession:
        parsed.haleConfession === 'forgive' ||
        parsed.haleConfession === 'question' ||
        parsed.haleConfession === 'walk_away'
          ? parsed.haleConfession
          : null,
      fourthFragmentCollectedAt:
        typeof parsed.fourthFragmentCollectedAt === 'number' &&
        Number.isFinite(parsed.fourthFragmentCollectedAt)
          ? parsed.fourthFragmentCollectedAt
          : null,
      timeToConfessionSec:
        typeof parsed.timeToConfessionSec === 'number' &&
        Number.isFinite(parsed.timeToConfessionSec)
          ? Math.max(0, parsed.timeToConfessionSec)
          : null,
      nestTimeOfDay:
        typeof parsed.nestTimeOfDay === 'number' && Number.isFinite(parsed.nestTimeOfDay)
          ? ((parsed.nestTimeOfDay % 1) + 1) % 1
          : BALANCE.nest.morningResetTime,
      nestDayCyclePaused: Boolean(parsed.nestDayCyclePaused),
      vaultLogsFound: Array.isArray(parsed.vaultLogsFound)
        ? Array.from(new Set(parsed.vaultLogsFound.filter((s): s is string => typeof s === 'string')))
        : [],
      vaultDiscardsCalmed:
        typeof parsed.vaultDiscardsCalmed === 'number' && Number.isFinite(parsed.vaultDiscardsCalmed)
          ? Math.max(0, Math.floor(parsed.vaultDiscardsCalmed))
          : 0,
      vaultDiscardsKnockedOut:
        typeof parsed.vaultDiscardsKnockedOut === 'number' && Number.isFinite(parsed.vaultDiscardsKnockedOut)
          ? Math.max(0, Math.floor(parsed.vaultDiscardsKnockedOut))
          : 0,
      vaultFlashlightOn:
        typeof parsed.vaultFlashlightOn === 'boolean'
          ? parsed.vaultFlashlightOn
          : BALANCE.vault.flashlight.defaultOn,
      calmedFirstDiscard: Boolean(parsed.calmedFirstDiscard),
      sawArenaScratches: Boolean(parsed.sawArenaScratches),
      sawD00Cradle: Boolean(parsed.sawD00Cradle),
      sawD12Drawing: Boolean(parsed.sawD12Drawing),
      sawFrostedHand: Boolean(parsed.sawFrostedHand),
      vaultEntered: Boolean(parsed.vaultEntered),
      arenaTunnelExplored: Boolean(parsed.arenaTunnelExplored),
      rooftopElevatorUnlocked: Boolean(parsed.rooftopElevatorUnlocked),
      observationRoomTone:
        parsed.observationRoomTone === 'spark' ||
        parsed.observationRoomTone === 'ash' ||
        parsed.observationRoomTone === 'flame'
          ? parsed.observationRoomTone
          : null,
      emilySawDrawing: Boolean(parsed.emilySawDrawing),
      emilyDrawingEchoPending: Boolean(parsed.emilyDrawingEchoPending),
      vaultCheckpointPos:
        parsed.vaultCheckpointPos &&
        typeof parsed.vaultCheckpointPos === 'object' &&
        typeof parsed.vaultCheckpointPos.x === 'number' &&
        typeof parsed.vaultCheckpointPos.y === 'number' &&
        typeof parsed.vaultCheckpointPos.z === 'number'
          ? {
              x: parsed.vaultCheckpointPos.x,
              y: parsed.vaultCheckpointPos.y,
              z: parsed.vaultCheckpointPos.z,
            }
          : null,
      rosaCalmed: Boolean(parsed.rosaCalmed),
      rosaHurt: Boolean(parsed.rosaHurt),
      rosaEncounterResolved: Boolean(parsed.rosaEncounterResolved),
      rosaTerminalRevealed: Boolean(parsed.rosaTerminalRevealed),
      harborLullabyHeard: Boolean(parsed.harborLullabyHeard),
      vesselRevealed: Boolean(parsed.vesselRevealed),
      personalPodTone:
        parsed.personalPodTone === 'spark' ||
        parsed.personalPodTone === 'ash' ||
        parsed.personalPodTone === 'flame'
          ? parsed.personalPodTone
          : null,
      vaultPodsInspected: Array.isArray(parsed.vaultPodsInspected)
        ? Array.from(new Set(parsed.vaultPodsInspected.filter((s): s is string => typeof s === 'string')))
        : [],
      vaultPartBComplete: Boolean(parsed.vaultPartBComplete),
      hollowCalmed: Boolean(parsed.hollowCalmed),
      memoriesExplained: Boolean(parsed.memoriesExplained),
      vaultMission7Complete: Boolean(parsed.vaultMission7Complete),
      vaultPostMissionSafe: Boolean(parsed.vaultPostMissionSafe),
      vaultMission7TimeSec:
        typeof parsed.vaultMission7TimeSec === 'number' && Number.isFinite(parsed.vaultMission7TimeSec)
          ? Math.max(0, parsed.vaultMission7TimeSec)
          : 0,
      vaultHollowNoteUnlocked: Boolean(parsed.vaultHollowNoteUnlocked),
      vaultGenomeNoteUnlocked: Boolean(parsed.vaultGenomeNoteUnlocked),
      halePostVaultFirstVisitShown: Boolean(parsed.halePostVaultFirstVisitShown),
      haleReturnTone:
        parsed.haleReturnTone === 'spark' ||
        parsed.haleReturnTone === 'ash' ||
        parsed.haleReturnTone === 'flame'
          ? parsed.haleReturnTone
          : null,
      mission8Complete: Boolean(parsed.mission8Complete),
      mission8Stats:
        parsed.mission8Stats &&
        typeof parsed.mission8Stats === 'object' &&
        typeof parsed.mission8Stats.elapsedSeconds === 'number'
          ? {
              elapsedSeconds: Math.max(0, parsed.mission8Stats.elapsedSeconds),
              parries: Math.max(0, Number(parsed.mission8Stats.parries) || 0),
              highestAltitude: Math.max(0, Number(parsed.mission8Stats.highestAltitude) || 0),
              choice: parsed.mission8Stats.choice === 'absorbed' ? 'absorbed' : 'spared',
            }
          : undefined,
      markRoomUnlocked: Boolean(parsed.markRoomUnlocked),
      markWoundStage:
        typeof parsed.markWoundStage === 'number' && Number.isFinite(parsed.markWoundStage)
          ? Math.max(0, Math.min(4, Math.floor(parsed.markWoundStage)))
          : 0,
      markSightingsDisabled: Boolean(parsed.markSightingsDisabled),
      loadoutOverflowShown: Boolean(parsed.loadoutOverflowShown),
      blackoutCompleted: Boolean(parsed.blackoutCompleted),
      driftIslandReached: Boolean(parsed.driftIslandReached),
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : Date.now(),
    };
    if (didMigrate && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORY_SAVE_STORAGE_KEY, JSON.stringify(migrated));
      } catch {
        // Ignore quota errors
      }
    }
    return migrated;
  } catch {
    return null;
  }
}

export function hasStorySave(): boolean {
  return loadStorySave() !== null;
}

export function saveStoryState(data: StorySaveData): StorySaveData {
  const stamped: StorySaveData = {
    ...data,
    version: 1,
    updatedAt: Date.now(),
  };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const json = JSON.stringify(stamped);
      window.localStorage.setItem(STORY_SAVE_STORAGE_KEY, json);
      cachedStorySaveRaw = json;
      cachedStorySaveValue = stamped;
      cachedStorySaveValid = true;
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
  return stamped;
}

export function startNewStorySave(): StorySaveData {
  return saveStoryState(createDefaultStorySave());
}

export function ensureStorySave(): StorySaveData {
  const existing = loadStorySave();
  if (existing) return existing;
  const created = createDefaultStorySave();
  created.currentMission = 'open_world';
  created.checkpoint = 'open_world';
  created.openWorldUnlocked = true;
  created.rebirthUnlocked = true;
  created.unlockedPowers = ['telekinesis', 'flight'];
  return saveStoryState(created);
}

export function updateStoryCheckpoint(
  checkpoint: StoryCheckpointId,
  patch?: {
    currentMission?: StorySaveData['currentMission'];
    addCompletedMission?: string;
    unlockPowers?: AbilityId[];
    openWorldUnlocked?: boolean;
    rebirthUnlocked?: boolean;
    mission1Stats?: Mission1SavedStats;
    mission2Stats?: Mission2SavedStats;
    mission3Stats?: Mission3SavedStats;
    mission4Stats?: Mission4SavedStats;
    mission5Stats?: Mission5SavedStats;
    mission6Stats?: Mission6SavedStats;
    skywayBridgeStatus?: 'open' | 'closed' | 'reopened';
    heroChoice?: { heroId: string; outcome: HeroChoiceOutcome };
    storyFlag?: { key: string; value: string | boolean };
  },
): StorySaveData {
  const current = loadStorySave() ?? createDefaultStorySave();

  const completedSet = new Set(current.completedMissions);
  if (patch?.addCompletedMission) {
    completedSet.add(patch.addCompletedMission);
  }

  const powerSet = new Set<AbilityId>(current.unlockedPowers);
  if (patch?.unlockPowers) {
    for (const p of patch.unlockPowers) {
      powerSet.add(p);
    }
  }

  const nextHeroes = { ...current.choices.heroes };
  if (patch?.heroChoice) {
    nextHeroes[patch.heroChoice.heroId] = patch.heroChoice.outcome;
  }

  const nextFlags = { ...current.choices.storyFlags };
  if (patch?.storyFlag) {
    nextFlags[patch.storyFlag.key] = patch.storyFlag.value;
  }

  return saveStoryState({
    ...current,
    currentMission: patch?.currentMission ?? current.currentMission,
    checkpoint,
    completedMissions: Array.from(completedSet),
    openWorldUnlocked: patch?.openWorldUnlocked ?? current.openWorldUnlocked,
    rebirthUnlocked: patch?.rebirthUnlocked ?? current.rebirthUnlocked,
    unlockedPowers: Array.from(powerSet),
    choices: {
      heroes: nextHeroes,
      storyFlags: nextFlags,
    },
    mission1Stats: patch?.mission1Stats ?? current.mission1Stats,
    mission2Stats: patch?.mission2Stats ?? current.mission2Stats,
    mission3Stats: patch?.mission3Stats ?? current.mission3Stats,
    mission4Stats: patch?.mission4Stats ?? current.mission4Stats,
    mission5Stats: patch?.mission5Stats ?? current.mission5Stats,
    mission6Stats: patch?.mission6Stats ?? current.mission6Stats,
    skywayBridgeStatus: patch?.skywayBridgeStatus ?? current.skywayBridgeStatus,
    updatedAt: Date.now(),
  });
}

export function setHeroChoiceInSave(
  heroId: string,
  outcome: HeroChoiceOutcome | null,
): StorySaveData {
  const current = ensureStorySave();
  const nextHeroes = { ...current.choices.heroes };
  const mapHeroToPower: Record<string, HeroPowerId> = {
    drake: 'phoenix_cry',
    emily: 'blink_surge',
    kai: 'hollow_pulse',
    brian: 'zero_freeze',
    mark: 'vanguard_slam',
  };
  const nextLoadout: (HeroPowerId | null)[] = [...current.equippedLoadout];
  const powerId = mapHeroToPower[heroId];

  if (outcome === null) {
    delete nextHeroes[heroId];
    if (powerId) {
      for (let i = 0; i < nextLoadout.length; i++) {
        if (nextLoadout[i] === powerId) nextLoadout[i] = null;
      }
    }
  } else {
    nextHeroes[heroId] = outcome;
    if (powerId && !nextLoadout.includes(powerId)) {
      const emptyIdx = nextLoadout.indexOf(null);
      if (emptyIdx >= 0) nextLoadout[emptyIdx] = powerId;
    }
  }
  return saveStoryState({
    ...current,
    choices: {
      ...current.choices,
      heroes: nextHeroes,
    },
    equippedLoadout: nextLoadout,
  });
}

export function setEquippedLoadoutSlotInSave(
  slotIndex: number,
  powerId: HeroPowerId | null,
): StorySaveData {
  const current = ensureStorySave();
  if (slotIndex < 0 || slotIndex >= 4) return current;
  const next: (HeroPowerId | null)[] = [
    current.equippedLoadout[0] ?? null,
    current.equippedLoadout[1] ?? null,
    current.equippedLoadout[2] ?? null,
    current.equippedLoadout[3] ?? null,
  ];
  if (powerId !== null) {
    // Move existing occurrence if already equipped elsewhere (swap)
    const prevIdx = next.indexOf(powerId);
    const displaced = next[slotIndex];
    if (prevIdx >= 0 && prevIdx !== slotIndex) {
      next[prevIdx] = displaced;
    }
  }
  next[slotIndex] = powerId;
  return saveStoryState({
    ...current,
    equippedLoadout: next,
  });
}

export function markIgniteLearnedInSave(): StorySaveData {
  const current = ensureStorySave();
  if (current.igniteLearned) return current;
  return saveStoryState({
    ...current,
    igniteLearned: true,
  });
}

export function markEmberTutorialSeenInSave(
  key: 'oneSegment' | 'fullGauge',
): StorySaveData {
  const current = ensureStorySave();
  if (current.emberTutorials[key]) return current;
  return saveStoryState({
    ...current,
    emberTutorials: {
      ...current.emberTutorials,
      [key]: true,
    },
  });
}

export function setAshedKindlingDropInSave(
  drop: { x: number; y: number; z: number; amount: number } | null,
): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    ashedKindlingDrop: drop,
  });
}

export function getSparedAllies(save?: StorySaveData | null): string[] {
  const s = save ?? loadStorySave();
  if (!s) return [];
  return Object.entries(s.choices.heroes)
    .filter(([, outcome]) => outcome === 'spared')
    .map(([heroId]) => heroId);
}

export function addEmbersToSave(amount: number): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    embers: Math.max(0, current.embers + Math.round(amount)),
  });
}

export function purchaseUpgradeInSave(id: UpgradeId): {
  ok: boolean;
  save: StorySaveData;
} {
  const current = ensureStorySave();
  const def = UPGRADE_DEFS.find((d) => d.id === id);
  if (!def) return { ok: false, save: current };
  const lvl = current.upgrades[id] ?? 0;
  if (lvl >= 3) return { ok: false, save: current };
  const cost = def.costs[lvl];
  if (current.embers < cost) return { ok: false, save: current };

  const updated = saveStoryState({
    ...current,
    embers: current.embers - cost,
    upgrades: {
      ...current.upgrades,
      [id]: lvl + 1,
    },
  });
  return { ok: true, save: updated };
}

export function collectKillaFileInSave(fileId: string, rewardEmbers: number): {
  newlyCollected: boolean;
  save: StorySaveData;
} {
  const current = ensureStorySave();
  if (current.collectedKillaFiles.includes(fileId)) {
    return { newlyCollected: false, save: current };
  }
  const updated = saveStoryState({
    ...current,
    collectedKillaFiles: [...current.collectedKillaFiles, fileId],
    embers: current.embers + Math.max(0, Math.round(rewardEmbers)),
  });
  return { newlyCollected: true, save: updated };
}

export function markHideoutVisitedInSave(): {
  firstVisit: boolean;
  save: StorySaveData;
} {
  const current = ensureStorySave();
  if (current.hideoutVisited) {
    return { firstVisit: false, save: current };
  }
  const updated = saveStoryState({
    ...current,
    hideoutVisited: true,
    openWorldUnlocked: true,
    currentMission: 'open_world',
    checkpoint: 'open_world',
  });
  return { firstVisit: true, save: updated };
}

export function toggleAct2MissionCompleteInSave(
  missionId: Act2MissionId,
  forceState?: boolean,
): StorySaveData {
  const current = ensureStorySave();
  const set = new Set<Act2MissionId>(current.act2Completed);
  const nextVal = forceState !== undefined ? forceState : !set.has(missionId);
  if (nextVal) set.add(missionId);
  else set.delete(missionId);
  return saveStoryState({
    ...current,
    hideoutVisited: true,
    act2Completed: Array.from(set),
  });
}

export function saveFlightChallengeBestTimeInSave(
  challengeId: string,
  elapsedMs: number,
  rewardEmbers: number,
): StorySaveData {
  const current = ensureStorySave();
  const prevBest = current.flightChallengeBestMs[challengeId];
  const nextBest =
    prevBest === undefined ? elapsedMs : Math.min(prevBest, elapsedMs);
  return saveStoryState({
    ...current,
    embers: current.embers + Math.max(0, Math.round(rewardEmbers)),
    flightChallengeBestMs: {
      ...current.flightChallengeBestMs,
      [challengeId]: nextBest,
    },
  });
}

export function setFilesRevealedInSave(revealed: boolean): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    filesRevealedOnMap: revealed,
  });
}

export function incrementToneCountInSave(tone: DialogueTone): StorySaveData {
  const current = loadStorySave() ?? createDefaultStorySave();
  return saveStoryState({
    ...current,
    toneCounts: {
      ...current.toneCounts,
      [tone]: (current.toneCounts[tone] ?? 0) + 1,
    },
  });
}

export function setToneCountsInSave(counts: ToneCounts): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    toneCounts: {
      spark: Math.max(0, Math.floor(counts.spark)),
      ash: Math.max(0, Math.floor(counts.ash)),
      flame: Math.max(0, Math.floor(counts.flame)),
    },
  });
}

export function recordBossDefeatInSave(
  heroId: HeroId,
  outcome: HeroChoiceOutcome,
  witnessType: ChoiceWitnessType = 'unseen',
  witnessWeight = 0.15,
): StorySaveData {
  const current = ensureStorySave();
  const nextOrder = current.bossOrder.filter((e) => e.heroId !== heroId);
  nextOrder.push({ heroId, outcome });
  const nextHeroes = { ...current.choices.heroes, [heroId]: outcome };
  const mapHeroToPower: Record<string, HeroPowerId> = {
    drake: 'phoenix_cry',
    emily: 'blink_surge',
    kai: 'hollow_pulse',
    brian: 'zero_freeze',
    mark: 'vanguard_slam',
  };
  const nextLoadout: (HeroPowerId | null)[] = [...current.equippedLoadout];
  const powerId = mapHeroToPower[heroId];
  if (powerId && !nextLoadout.includes(powerId)) {
    const emptyIdx = nextLoadout.indexOf(null);
    if (emptyIdx >= 0) nextLoadout[emptyIdx] = powerId;
  }
  const repEvent: ReputationEventRecord = {
    id: `boss_choice_${heroId}_${outcome}`,
    heroId,
    outcome,
    witnessType,
    weight: witnessWeight,
    timestamp: Date.now(),
  };
  const nextRepEvents = current.reputationEvents.filter((r) => r.heroId !== heroId);
  nextRepEvents.push(repEvent);
  const nextEmilyScar = heroId === 'emily' ? outcome === 'spared' : current.emilyNestScar;
  return saveStoryState({
    ...current,
    choices: { ...current.choices, heroes: nextHeroes },
    equippedLoadout: nextLoadout,
    bossOrder: nextOrder,
    reputationEvents: nextRepEvents,
    emilyNestScar: nextEmilyScar,
  });
}

export function setEmilyNestScarInSave(present: boolean): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    emilyNestScar: present,
  });
}

export function setHollowCityPassphraseBonusInSave(earned: boolean): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    hollowCityPassphraseBonus: earned,
  });
}

export function setBossOrderInSave(order: BossOrderEntry[]): StorySaveData {
  const current = ensureStorySave();
  const deduped: BossOrderEntry[] = [];
  const seen = new Set<HeroId>();
  const nextHeroes: Record<string, HeroChoiceOutcome> = { ...current.choices.heroes };
  for (const h of ['drake', 'emily', 'kai', 'brian', 'mark'] as HeroId[]) {
    delete nextHeroes[h];
  }
  for (const entry of order) {
    if (!seen.has(entry.heroId)) {
      seen.add(entry.heroId);
      deduped.push({ heroId: entry.heroId, outcome: entry.outcome });
      nextHeroes[entry.heroId] = entry.outcome;
    }
  }
  const mapHeroToPower: Record<string, HeroPowerId> = {
    drake: 'phoenix_cry',
    emily: 'blink_surge',
    kai: 'hollow_pulse',
    brian: 'zero_freeze',
    mark: 'vanguard_slam',
  };
  const nextLoadout: (HeroPowerId | null)[] = [null, null, null, null];
  for (const e of deduped) {
    const pid = mapHeroToPower[e.heroId];
    if (pid) {
      const idx = nextLoadout.indexOf(null);
      if (idx >= 0) nextLoadout[idx] = pid;
    }
  }
  return saveStoryState({
    ...current,
    choices: { ...current.choices, heroes: nextHeroes },
    equippedLoadout: nextLoadout,
    bossOrder: deduped,
  });
}

export function addVaultFragmentInSave(fragmentId: VaultFragmentId): {
  newlyCollected: boolean;
  save: StorySaveData;
} {
  const current = ensureStorySave();
  if (current.vaultFragments.includes(fragmentId)) {
    return { newlyCollected: false, save: current };
  }
  const nextFragments = [...current.vaultFragments, fragmentId];
  const fourthAt =
    nextFragments.length >= 4 && current.fourthFragmentCollectedAt == null
      ? Date.now()
      : current.fourthFragmentCollectedAt;
  const updated = saveStoryState({
    ...current,
    vaultFragments: nextFragments,
    fourthFragmentCollectedAt: fourthAt,
  });
  return { newlyCollected: true, save: updated };
}

export function toggleVaultFragmentInSave(
  fragmentId: VaultFragmentId,
  forceState?: boolean,
): StorySaveData {
  const current = ensureStorySave();
  const set = new Set<VaultFragmentId>(current.vaultFragments);
  const nextVal = forceState !== undefined ? forceState : !set.has(fragmentId);
  if (nextVal) set.add(fragmentId);
  else set.delete(fragmentId);
  const nextFragments = Array.from(set);
  const fourthAt =
    nextFragments.length >= 4
      ? current.fourthFragmentCollectedAt ?? Date.now()
      : current.fourthFragmentCollectedAt;
  return saveStoryState({
    ...current,
    vaultFragments: nextFragments,
    fourthFragmentCollectedAt: fourthAt,
  });
}

export function markConfessionShownInSave(shown = true): StorySaveData {
  const current = ensureStorySave();
  const waitSec =
    shown && current.timeToConfessionSec == null && current.fourthFragmentCollectedAt != null
      ? Math.max(0, (Date.now() - current.fourthFragmentCollectedAt) / 1000)
      : current.timeToConfessionSec;
  return saveStoryState({
    ...current,
    confessionShown: shown,
    timeToConfessionSec: waitSec,
  });
}

export function setHaleConfessionInSave(choice: HaleConfessionChoice | null): StorySaveData {
  const current = ensureStorySave();
  const waitSec =
    choice !== null &&
    current.timeToConfessionSec == null &&
    current.fourthFragmentCollectedAt != null
      ? Math.max(0, (Date.now() - current.fourthFragmentCollectedAt) / 1000)
      : current.timeToConfessionSec;
  return saveStoryState({
    ...current,
    haleConfession: choice,
    confessionShown: choice !== null ? true : current.confessionShown,
    timeToConfessionSec: waitSec,
  });
}

export function unlockNestSpaceInSave(spaceId: string): StorySaveData {
  const current = ensureStorySave();
  if (current.nestUnlockedSpaces.includes(spaceId)) return current;
  return saveStoryState({
    ...current,
    nestUnlockedSpaces: [...current.nestUnlockedSpaces, spaceId],
  });
}

export function unlockAllNestSpacesInSave(): StorySaveData {
  const current = ensureStorySave();
  const all = [
    ...NEST_DEFAULT_UNLOCKED_SPACES,
    'room_drake',
    'room_emily',
    'room_kai',
    'room_brian',
    'room_mark',
  ];
  return saveStoryState({
    ...current,
    nestUnlockedSpaces: Array.from(new Set([...current.nestUnlockedSpaces, ...all])),
  });
}

export function markResidentMetInSave(residentId: string): StorySaveData {
  const current = ensureStorySave();
  if (current.nestMetResidents.includes(residentId)) return current;
  return saveStoryState({
    ...current,
    nestMetResidents: [...current.nestMetResidents, residentId],
  });
}

export function markBroadcastWatchedInSave(broadcastId: string): StorySaveData {
  const current = ensureStorySave();
  if (current.watchedBroadcasts.includes(broadcastId)) return current;
  return saveStoryState({
    ...current,
    watchedBroadcasts: [...current.watchedBroadcasts, broadcastId],
  });
}

export function markGenomeStrandWokenInSave(strandId: string): StorySaveData {
  const current = ensureStorySave();
  if (current.wokenGenomeStrands.includes(strandId)) return current;
  return saveStoryState({
    ...current,
    wokenGenomeStrands: [...current.wokenGenomeStrands, strandId],
  });
}

export function addMemoryWallItemInSave(itemId: string): StorySaveData {
  const current = ensureStorySave();
  if (current.memoryWallItems.includes(itemId)) return current;
  return saveStoryState({
    ...current,
    memoryWallItems: [...current.memoryWallItems, itemId],
  });
}

export function setNestTimeOfDayInSave(timeOfDay: number): StorySaveData {
  const current = ensureStorySave();
  const normalized = ((timeOfDay % 1) + 1) % 1;
  return saveStoryState({
    ...current,
    nestTimeOfDay: normalized,
  });
}

export function setNestDayCyclePausedInSave(paused: boolean): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    nestDayCyclePaused: paused,
  });
}

export function recordVaultLogInSave(logId: string): StorySaveData {
  const current = ensureStorySave();
  if (current.vaultLogsFound.includes(logId)) return current;
  return saveStoryState({
    ...current,
    vaultLogsFound: [...current.vaultLogsFound, logId],
  });
}

export function setAllVaultLogsInSave(logIds: readonly string[]): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    vaultLogsFound: Array.from(new Set(logIds)),
  });
}

export function setVaultFlashlightInSave(on: boolean): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    vaultFlashlightOn: on,
  });
}

export function setVaultFlagInSave(
  flag:
    | 'calmedFirstDiscard'
    | 'sawArenaScratches'
    | 'sawD00Cradle'
    | 'sawD12Drawing'
    | 'sawFrostedHand'
    | 'emilySawDrawing'
    | 'emilyDrawingEchoPending',
  value: boolean,
): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    [flag]: value,
  });
}

export function setLocationFlagInSave(
  flag: 'vaultEntered' | 'arenaTunnelExplored' | 'rooftopElevatorUnlocked',
  value: boolean,
): StorySaveData {
  const current = ensureStorySave();
  if (current[flag] === value) return current;
  return saveStoryState({
    ...current,
    [flag]: value,
  });
}

export function setObservationRoomToneInSave(tone: DialogueTone): StorySaveData {
  const current = ensureStorySave();
  const emilySpared = current.choices.heroes['emily'] === 'spared';
  const emilyAbsorbed = current.choices.heroes['emily'] === 'absorbed';
  return saveStoryState({
    ...current,
    sawD12Drawing: true,
    observationRoomTone: tone,
    toneCounts: {
      ...current.toneCounts,
      [tone]: (current.toneCounts[tone] ?? 0) + 1,
    },
    emilySawDrawing: emilySpared || current.emilySawDrawing,
    emilyDrawingEchoPending: emilyAbsorbed || current.emilyDrawingEchoPending,
  });
}

export function setPersonalPodToneInSave(tone: DialogueTone): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    personalPodTone: tone,
    toneCounts: {
      ...current.toneCounts,
      [tone]: (current.toneCounts[tone] ?? 0) + 1,
    },
  });
}

export function setRosaStateInSave(patch: {
  calmed?: boolean;
  hurt?: boolean;
  resolved?: boolean;
  terminalRevealed?: boolean;
  harborLullabyHeard?: boolean;
}): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    rosaCalmed: patch.calmed ?? current.rosaCalmed,
    rosaHurt: patch.hurt ?? current.rosaHurt,
    rosaEncounterResolved: patch.resolved ?? current.rosaEncounterResolved,
    rosaTerminalRevealed: patch.terminalRevealed ?? current.rosaTerminalRevealed,
    harborLullabyHeard: patch.harborLullabyHeard ?? current.harborLullabyHeard,
  });
}

export function setVesselRevealedInSave(revealed = true): StorySaveData {
  const current = ensureStorySave();
  if (current.vesselRevealed === revealed) return current;
  return saveStoryState({
    ...current,
    vesselRevealed: revealed,
  });
}

export function recordVaultPodInspectedInSave(podId: string): StorySaveData {
  const current = ensureStorySave();
  if (current.vaultPodsInspected.includes(podId)) return current;
  return saveStoryState({
    ...current,
    vaultPodsInspected: [...current.vaultPodsInspected, podId],
  });
}

export function updateVaultProgressInSave(patch: {
  checkpoint?: StoryCheckpointId;
  discardsCalmed?: number;
  discardsKnockedOut?: number;
  pos?: { x: number; y: number; z: number } | null;
  elapsedSeconds?: number;
  completedPartA?: boolean;
  completedPartB?: boolean;
}): StorySaveData {
  const current = ensureStorySave();
  const nextCalmed =
    typeof patch.discardsCalmed === 'number'
      ? Math.max(current.vaultDiscardsCalmed, patch.discardsCalmed)
      : current.vaultDiscardsCalmed;
  const nextKO =
    typeof patch.discardsKnockedOut === 'number'
      ? Math.max(current.vaultDiscardsKnockedOut, patch.discardsKnockedOut)
      : current.vaultDiscardsKnockedOut;
  let completedMissions = current.completedMissions;
  if (patch.completedPartA && !completedMissions.includes('mission7_part_a')) {
    completedMissions = [...completedMissions, 'mission7_part_a'];
  }
  if (patch.completedPartB && !completedMissions.includes('mission7_part_b')) {
    completedMissions = [...completedMissions, 'mission7_part_b'];
  }
  return saveStoryState({
    ...current,
    currentMission: patch.checkpoint ? 'mission7' : current.currentMission,
    checkpoint: patch.checkpoint ?? current.checkpoint,
    vaultDiscardsCalmed: nextCalmed,
    vaultDiscardsKnockedOut: nextKO,
    vaultCheckpointPos: patch.pos !== undefined ? patch.pos : current.vaultCheckpointPos,
    vaultPartBComplete: patch.completedPartB ? true : current.vaultPartBComplete,
    completedMissions,
    mission7Stats: {
      elapsedSeconds: patch.elapsedSeconds ?? current.mission7Stats?.elapsedSeconds ?? 0,
      discardsCalmed: nextCalmed,
      discardsKnockedOut: nextKO,
      logsFound: current.vaultLogsFound.length,
      noKill: true,
    },
  });
}

export function setHollowCalmedInSave(calmed = true): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    hollowCalmed: calmed,
    vaultHollowNoteUnlocked: calmed ? true : current.vaultHollowNoteUnlocked,
  });
}

export function setMemoriesExplainedInSave(explained = true): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    memoriesExplained: explained,
    vaultGenomeNoteUnlocked: explained ? true : current.vaultGenomeNoteUnlocked,
  });
}

export function setHaleReturnToneInSave(tone: DialogueTone): StorySaveData {
  const current = ensureStorySave();
  const nextTones = { ...current.toneCounts, [tone]: (current.toneCounts[tone] ?? 0) + 1 };
  return saveStoryState({
    ...current,
    haleReturnTone: tone,
    toneCounts: nextTones,
  });
}

export function markHalePostVaultFirstVisitInSave(): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    halePostVaultFirstVisitShown: true,
  });
}

export function completeMission7InSave(elapsedSeconds: number): StorySaveData {
  const current = ensureStorySave();
  const completedMissions = Array.from(
    new Set([...current.completedMissions, 'mission7_part_a', 'mission7_part_b', 'mission7_part_c', 'mission7']),
  );
  return saveStoryState({
    ...current,
    currentMission: 'mission8',
    checkpoint: 'mission7_part_c_rooftop',
    hollowCalmed: true,
    memoriesExplained: true,
    vaultHollowNoteUnlocked: true,
    vaultGenomeNoteUnlocked: true,
    vaultMission7Complete: true,
    vaultPostMissionSafe: true,
    rooftopElevatorUnlocked: true,
    vaultMission7TimeSec: Math.max(current.vaultMission7TimeSec, Math.floor(elapsedSeconds)),
    completedMissions,
    mission7Stats: {
      elapsedSeconds: Math.max(current.mission7Stats?.elapsedSeconds ?? 0, Math.floor(elapsedSeconds)),
      discardsCalmed: current.vaultDiscardsCalmed,
      discardsKnockedOut: current.vaultDiscardsKnockedOut,
      logsFound: current.vaultLogsFound.length,
      noKill: true,
    },
  });
}

export function incrementMarkSightingsInSave(): StorySaveData {
  const current = ensureStorySave();
  return saveStoryState({
    ...current,
    markSightingsCount: (current.markSightingsCount ?? 0) + 1,
  });
}

export function setMarkSightingsDisabledInSave(disabled: boolean): StorySaveData {
  const current = ensureStorySave();
  if (current.markSightingsDisabled === disabled) return current;
  return saveStoryState({
    ...current,
    markSightingsDisabled: disabled,
  });
}

export function setLoadoutOverflowShownInSave(shown: boolean): StorySaveData {
  const current = ensureStorySave();
  if (current.loadoutOverflowShown === shown) return current;
  return saveStoryState({
    ...current,
    loadoutOverflowShown: shown,
  });
}

export function setMarkOutcomeInSave(
  outcome: HeroChoiceOutcome,
  woundStage?: number,
): StorySaveData {
  const current = ensureStorySave();
  const nextSpaces =
    outcome === 'spared'
      ? Array.from(new Set([...current.nestUnlockedSpaces, 'room_mark']))
      : current.nestUnlockedSpaces.filter((s) => s !== 'room_mark');
  const nextMemory =
    outcome === 'absorbed'
      ? Array.from(new Set([...current.memoryWallItems, 'mark']))
      : current.memoryWallItems.filter((s) => s !== 'mark');
  return saveStoryState({
    ...current,
    choices: {
      ...current.choices,
      heroes: {
        ...current.choices.heroes,
        mark: outcome,
      },
    },
    markRoomUnlocked: outcome === 'spared',
    markWoundStage:
      typeof woundStage === 'number'
        ? Math.max(0, Math.min(4, Math.floor(woundStage)))
        : outcome === 'spared'
          ? Math.max(1, current.markWoundStage || 1)
          : 0,
    nestUnlockedSpaces: nextSpaces,
    memoryWallItems: nextMemory,
  });
}

export function completeMission8InSave(
  choice: HeroChoiceOutcome,
  stats: { elapsedSeconds: number; parries: number; highestAltitude: number },
): StorySaveData {
  const current = ensureStorySave();
  const completedMissions = Array.from(new Set([...current.completedMissions, 'mission8']));
  const alreadyInOrder = current.bossOrder.some((b) => b.heroId === 'mark');
  const nextBossOrder = alreadyInOrder
    ? current.bossOrder.map((b) => (b.heroId === 'mark' ? { ...b, outcome: choice } : b))
    : [...current.bossOrder, { heroId: 'mark' as HeroId, outcome: choice }];
  const witnessed: 'crowd' | 'unseen' = choice === 'spared' ? 'crowd' : 'unseen';
  const nextReputation: ReputationEventRecord[] = [
    ...current.reputationEvents.filter((e) => e.id !== 'm8_mark_fall'),
    {
      id: 'm8_mark_fall',
      heroId: 'mark',
      outcome: choice,
      witnessType: witnessed,
      weight: 1,
      timestamp: Date.now(),
    },
  ];
  const nextSpaces =
    choice === 'spared'
      ? Array.from(new Set([...current.nestUnlockedSpaces, 'room_mark']))
      : current.nestUnlockedSpaces.filter((s) => s !== 'room_mark');
  const nextMemory =
    choice === 'absorbed'
      ? Array.from(new Set([...current.memoryWallItems, 'mark']))
      : current.memoryWallItems.filter((s) => s !== 'mark');
  return saveStoryState({
    ...current,
    currentMission: 'open_world',
    checkpoint: 'mission8_complete',
    openWorldUnlocked: true,
    completedMissions,
    choices: {
      ...current.choices,
      heroes: {
        ...current.choices.heroes,
        mark: choice,
      },
      storyFlags: {
        ...current.choices.storyFlags,
        markOutcome: choice,
        act3Complete: true,
      },
    },
    bossOrder: nextBossOrder,
    reputationEvents: nextReputation,
    mission8Complete: true,
    mission8Stats: {
      elapsedSeconds: Math.max(0, Math.floor(stats.elapsedSeconds)),
      parries: Math.max(0, Math.floor(stats.parries)),
      highestAltitude: Math.max(0, Math.round(stats.highestAltitude)),
      choice,
    },
    markRoomUnlocked: choice === 'spared',
    markWoundStage: choice === 'spared' ? 1 : 0,
    markSightingsDisabled: true,
    nestUnlockedSpaces: nextSpaces,
    memoryWallItems: nextMemory,
  });
}

export function markTutorialSeenInSave(tutorialId: string): StorySaveData {
  const current = loadStorySave() ?? createDefaultStorySave();
  if (current.seenTutorials.includes(tutorialId)) return current;
  return saveStoryState({
    ...current,
    seenTutorials: [...current.seenTutorials, tutorialId],
  });
}

export function resetTutorialPromptsInSave(): StorySaveData {
  const current = loadStorySave() ?? createDefaultStorySave();
  return saveStoryState({
    ...current,
    seenTutorials: [],
    emberTutorials: { oneSegment: false, fullGauge: false },
    showTutorialPrompts: true,
  });
}

export function setShowTutorialPromptsInSave(show: boolean): StorySaveData {
  const current = loadStorySave() ?? createDefaultStorySave();
  return saveStoryState({
    ...current,
    showTutorialPrompts: show,
  });
}

export function setBlackoutCompletedInSave(completed: boolean): StorySaveData {
  const current = loadStorySave() ?? createDefaultStorySave();
  if (current.blackoutCompleted === completed) return current;
  return saveStoryState({
    ...current,
    blackoutCompleted: completed,
  });
}

export function setDriftIslandReachedInSave(reached: boolean): StorySaveData {
  const current = loadStorySave() ?? createDefaultStorySave();
  if (current.driftIslandReached === reached) return current;
  return saveStoryState({
    ...current,
    driftIslandReached: reached,
  });
}

export function deleteStorySave(): void {
  cachedStorySaveRaw = null;
  cachedStorySaveValue = null;
  cachedStorySaveValid = true;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORY_SAVE_STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_MISSION1_COMPLETE_KEY);
    }
  } catch {
    // Ignore private-mode storage restrictions
  }
}

export function getCheckpointDisplayLabel(checkpoint: StoryCheckpointId): string {
  switch (checkpoint) {
    case 'mission1_part_a_cutscene':
      return 'Mission 1: Ignition · Lab 7 Awakening';
    case 'mission1_part_a_labs':
      return 'Mission 1: Ignition · Sublevel Labs';
    case 'mission1_part_a_security':
      return 'Mission 1: Ignition · Security Hub';
    case 'mission1_part_b_atrium':
      return 'Mission 1: Ignition · KILLA Atrium';
    case 'mission1_part_b_climb':
      return 'Mission 1: Ignition · The Glass Fall';
    case 'mission1_complete':
      return 'Mission 2: Freefall · Server Spire';
    case 'mission2_part_a_entry':
      return 'Mission 2: Freefall · Server Spire';
    case 'mission2_part_a_boss':
      return 'Mission 2: Freefall · Vanguard Fight';
    case 'mission2_part_a_complete':
    case 'mission2_part_b_freefall':
      return 'Mission 2: Freefall · Tower Drop';
    case 'mission2_part_b_emily1':
      return 'Mission 2: Freefall · Skyline Chase';
    case 'mission2_part_b_emily2':
      return 'Mission 2: Freefall · Billboard Ambush';
    case 'mission2_part_b_emily3':
      return 'Mission 2: Freefall · Harbor Drop';
    case 'mission2_part_b_founders':
      return 'Mission 2: Freefall · Founders Square';
    case 'mission3_part_a_intro':
      return 'Mission 3: Dead Air · Meridian Arena';
    case 'mission3_part_a_t1':
      return 'Mission 3: Dead Air · Tower 1 Down';
    case 'mission3_part_a_t2':
      return 'Mission 3: Dead Air · Tower 2 Down';
    case 'mission3_part_a_t3':
      return 'Mission 3: Dead Air · Tower 3 Down';
    case 'mission3_part_a_t4':
      return 'Mission 3: Dead Air · All Towers Down';
    case 'mission3_part_b_boss':
      return 'Mission 3: Dead Air · Klaxon Boss Fight';
    case 'mission3_part_b_defeat':
      return 'Mission 3: Dead Air · The Choice';
    case 'mission4_part_a_intro':
      return 'Mission 4: Blinkstorm · Vault Train';
    case 'mission4_part_a_car3':
      return 'Mission 4: Blinkstorm · Mid-Train Cars';
    case 'mission4_part_a_car6':
      return 'Mission 4: Blinkstorm · Front Vault Cars';
    case 'mission4_part_a_vault':
      return 'Mission 4: Blinkstorm · KILLA Vault Station';
    case 'mission4_part_b_boss':
      return 'Mission 4: Blinkstorm · Blink Boss Fight';
    case 'mission4_part_b_defeat':
      return 'Mission 4: Blinkstorm · The Choice';
    case 'mission5_part_a_intro':
      return 'Mission 5: Hollow City · Lowell District';
    case 'mission5_part_a_b1':
      return 'Mission 5: Hollow City · 1/4 Blocks Freed';
    case 'mission5_part_a_b2':
      return 'Mission 5: Hollow City · 2/4 Blocks Freed';
    case 'mission5_part_a_b3':
      return 'Mission 5: Hollow City · 3/4 Blocks Freed';
    case 'mission5_part_b_mindscape':
      return 'Mission 5: Hollow City · The Mindscape';
    case 'mission5_part_b_boss':
      return 'Mission 5: Hollow City · Marionette Boss Fight';
    case 'mission5_part_b_defeat':
      return 'Mission 5: Hollow City · The Choice';
    case 'mission6_part_a_intro':
      return 'Mission 6: Zero Second · Meridian Skyway';
    case 'mission6_part_a_convoy':
      return 'Mission 6: Zero Second · The Convoy';
    case 'mission6_part_a_t1':
      return 'Mission 6: Zero Second · 1/3 Decoys Checked';
    case 'mission6_part_a_t2':
      return 'Mission 6: Zero Second · 2/3 Decoys Checked';
    case 'mission6_part_a_t3':
      return 'Mission 6: Zero Second · Skyway Bridge';
    case 'mission6_part_b_boss':
      return 'Mission 6: Zero Second · Tempo Boss Fight';
    case 'mission6_part_b_sync':
      return 'Mission 6: Zero Second · The Frozen Duel';
    case 'mission6_part_b_phase3':
      return 'Mission 6: Zero Second · The Collapse';
    case 'mission6_part_b_choice':
      return 'Mission 6: Zero Second · The Bridge';
    case 'mission7_part_a_entry':
      return 'Mission 7: The Vault · Sublevel -10';
    case 'mission7_part_a_checkpoint':
      return 'Mission 7: The Vault · Sublevel -12';
    case 'mission7_part_a_atrium':
      return 'Mission 7: The Vault · Atrium Shaft (-15)';
    case 'mission7_part_a_sub20':
      return 'Mission 7: The Vault · Sublevel -20 Elevator';
    case 'mission7_part_b_entry':
      return 'Mission 7B: The Vault · Sublevel -20';
    case 'mission7_part_b_cleaners':
      return "Mission 7B: The Vault · The Cleaner's Wing (-22)";
    case 'mission7_part_b_archive':
      return 'Mission 7B: The Vault · The Discard Archive (-26)';
    case 'mission7_part_b_gallery':
      return 'Mission 7B: The Vault · Archive Control Gallery (-26)';
    case 'mission7_part_b_atrium':
      return 'Mission 7B: The Vault · Lower Atrium (-28)';
    case 'mission7_part_b_sub30':
      return 'Mission 7B: The Vault · Sublevel -30';
    case 'mission7_part_c_chamber':
      return "Mission 7C: The Vault · Hollow's Chamber";
    case 'mission7_part_c_phase2':
      return "Mission 7C: The Vault · Hollow (Phase 2)";
    case 'mission7_part_c_reach':
      return "Mission 7C: The Vault · The Reach";
    case 'mission7_part_c_ascent':
      return "Mission 7C: The Vault · Ascent Shaft";
    case 'mission7_part_c_rooftop':
      return 'Mission 8: Gravity · Campus Annex Roof';
    case 'mission8_opening':
      return 'Mission 8: Gravity · Opening';
    case 'mission8_phase1':
      return 'Mission 8: Gravity · Rooftops';
    case 'mission8_phase2':
      return 'Mission 8: Gravity · Storm Clouds';
    case 'mission8_phase3':
      return 'Mission 8: Gravity · The Ascent';
    case 'mission8_choice':
      return 'Mission 8: Gravity · The Fall';
    case 'mission8_dive':
      return 'Mission 8: Gravity · Freefall Dive';
    case 'mission8_complete':
      return 'Act III Complete · Meridian City';
    case 'open_world':
      return 'Meridian City · Open World';
  }
}
