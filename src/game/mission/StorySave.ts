import {
  AbilityId,
  Act2MissionId,
  UpgradeId,
  UpgradeLevels,
} from '../types';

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
  };
}

export interface StorySaveData {
  version: 1;
  currentMission: 'mission1' | 'mission2' | 'mission3' | 'mission4' | 'mission5' | 'open_world';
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
  embers: number;
  upgrades: UpgradeLevels;
  collectedKillaFiles: string[];
  hideoutVisited: boolean;
  act2Completed: Act2MissionId[];
  flightChallengeBestMs: Record<string, number>;
  filesRevealedOnMap: boolean;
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

    return {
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
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : Date.now(),
    };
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
    updatedAt: Date.now(),
  });
}

export function setHeroChoiceInSave(
  heroId: string,
  outcome: HeroChoiceOutcome | null,
): StorySaveData {
  const current = ensureStorySave();
  const nextHeroes = { ...current.choices.heroes };
  if (outcome === null) {
    delete nextHeroes[heroId];
  } else {
    nextHeroes[heroId] = outcome;
  }
  return saveStoryState({
    ...current,
    choices: {
      ...current.choices,
      heroes: nextHeroes,
    },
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
    case 'open_world':
      return 'Meridian City · Open World';
  }
}
