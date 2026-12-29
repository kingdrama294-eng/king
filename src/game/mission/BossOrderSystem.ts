import { BALANCE } from '../config/BalanceConfig';
import { BossOrderEntry, HeroId, VaultFragmentId } from '../types';
import { loadStorySaveCached } from './StorySave';
import { getBossReactionLine } from './BossReactionsContent';

export interface VaultFragmentDef {
  readonly id: VaultFragmentId;
  readonly missionId: 'dead_air' | 'blinkstorm' | 'hollow_city' | 'zero_second';
  readonly heroId: HeroId;
  readonly districtName: string;
  readonly districtColor: string;
  readonly name: string;
  readonly shortName: string;
}

export const VAULT_FRAGMENT_DEFS: readonly VaultFragmentDef[] = [
  {
    id: 'drake_broadcast',
    missionId: 'dead_air',
    heroId: 'drake',
    districtName: 'ARENA QUARTER',
    districtColor: '#a855f7',
    name: "Drake's unaired broadcast master",
    shortName: 'Broadcast Master',
  },
  {
    id: 'emily_subject04',
    missionId: 'blinkstorm',
    heroId: 'emily',
    districtName: 'HARBOR RAIL YARDS',
    districtColor: '#14b8a6',
    name: "Emily's Subject 04 file",
    shortName: 'Subject 04 File',
  },
  {
    id: 'kai_vault_codes',
    missionId: 'hollow_city',
    heroId: 'kai',
    districtName: 'LOWELL DISTRICT',
    districtColor: '#8b5cf6',
    name: "Kai's vault access codes",
    shortName: 'Vault Access Codes',
  },
  {
    id: 'brian_manifest',
    missionId: 'zero_second',
    heroId: 'brian',
    districtName: 'MERIDIAN SKYWAY',
    districtColor: '#facc15',
    name: "Brian's convoy manifest",
    shortName: 'Convoy Manifest',
  },
];

export const MISSION_TO_FRAGMENT_ID: Record<
  'dead_air' | 'blinkstorm' | 'hollow_city' | 'zero_second',
  VaultFragmentId
> = {
  dead_air: 'drake_broadcast',
  blinkstorm: 'emily_subject04',
  hollow_city: 'kai_vault_codes',
  zero_second: 'brian_manifest',
};

export function getBossOrder(): BossOrderEntry[] {
  const save = loadStorySaveCached();
  return save?.bossOrder ? [...save.bossOrder] : [];
}

/**
 * Number of Act II bosses defeated so far (0 to 4).
 */
export function getBossesDefeatedCount(order?: readonly BossOrderEntry[]): number {
  const list = order ?? getBossOrder();
  return Math.min(4, list.length);
}

/**
 * Returns the most recently defeated boss entry, or null if none yet.
 */
export function getLastBossDefeated(
  order?: readonly BossOrderEntry[],
): BossOrderEntry | null {
  const list = order ?? getBossOrder();
  if (list.length === 0) return null;
  return list[list.length - 1];
}

/**
 * Returns the line a boss speaks referencing the previously defeated hero.
 */
export function getPreviousBossReferenceLine(
  heroId: HeroId,
  lastBoss?: BossOrderEntry | null,
): string {
  const target = lastBoss !== undefined ? lastBoss : getLastBossDefeated();
  return getBossReactionLine(heroId, target);
}

/**
 * Difficulty scaling multiplier from BALANCE.bossOrder so the 4th fight
 * is always the hardest regardless of order played.
 */
export function getBossDifficultyScale(defeatedBeforeFight?: number): {
  slotIndex: number;
  healthMultiplier: number;
  damageMultiplier: number;
} {
  const count = defeatedBeforeFight ?? getBossesDefeatedCount();
  const idx = Math.max(0, Math.min(3, Math.floor(count)));
  return {
    slotIndex: idx,
    healthMultiplier: BALANCE.bossOrder.healthMultipliers[idx] ?? 1.0,
    damageMultiplier: BALANCE.bossOrder.damageMultipliers[idx] ?? 1.0,
  };
}

/**
 * Foreshadow level (1 to 4) = bossesDefeated + 1 (capped at 4).
 */
export function getForeshadowLevel(defeatedCount?: number): 1 | 2 | 3 | 4 {
  const count = defeatedCount ?? getBossesDefeatedCount();
  const lvl = Math.max(1, Math.min(4, Math.floor(count) + 1));
  return lvl as 1 | 2 | 3 | 4;
}

/**
 * Canon district banner definitions for the four boss territories.
 */
export interface CanonDistrictDef {
  readonly id: 'arena_quarter' | 'harbor_rail_yards' | 'lowell_district' | 'meridian_skyway';
  readonly name: string;
  readonly heroId: HeroId;
  readonly heroName: string;
  readonly colorHex: string;
  readonly centerX: number;
  readonly centerZ: number;
  readonly bounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
}

export const CANON_BOSS_DISTRICTS: readonly CanonDistrictDef[] = [
  {
    id: 'arena_quarter',
    name: 'ARENA QUARTER',
    heroId: 'drake',
    heroName: 'Drake',
    colorHex: '#a855f7',
    centerX: -62,
    centerZ: -290,
    bounds: { minX: -145, maxX: 45, minZ: -380, maxZ: -195 },
  },
  {
    id: 'harbor_rail_yards',
    name: 'HARBOR RAIL YARDS',
    heroId: 'emily',
    heroName: 'Emily',
    colorHex: '#14b8a6',
    centerX: 140,
    centerZ: -45,
    bounds: { minX: 60, maxX: 280, minZ: -145, maxZ: 75 },
  },
  {
    id: 'lowell_district',
    name: 'LOWELL DISTRICT',
    heroId: 'kai',
    heroName: 'Kai',
    colorHex: '#8b5cf6',
    centerX: -194,
    centerZ: 135,
    bounds: { minX: -305, maxX: -82, minZ: 15, maxZ: 270 },
  },
  {
    id: 'meridian_skyway',
    name: 'MERIDIAN SKYWAY',
    heroId: 'brian',
    heroName: 'Brian',
    colorHex: '#facc15',
    centerX: 38,
    centerZ: 345,
    bounds: { minX: -280, maxX: 250, minZ: 270, maxZ: 455 },
  },
];

export function getCanonDistrictAtPosition(
  x: number,
  z: number,
): CanonDistrictDef | null {
  for (let i = 0; i < CANON_BOSS_DISTRICTS.length; i++) {
    const d = CANON_BOSS_DISTRICTS[i];
    if (
      x >= d.bounds.minX &&
      x <= d.bounds.maxX &&
      z >= d.bounds.minZ &&
      z <= d.bounds.maxZ
    ) {
      return d;
    }
  }
  return null;
}
