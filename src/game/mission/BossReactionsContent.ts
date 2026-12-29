import { BALANCE } from '../config/BalanceConfig';
import { BossOrderEntry, ChoiceWitnessType, HeroId } from '../types';

export interface BossCounterDef {
  readonly bossId: HeroId;
  readonly counterKey:
    | 'drake_sound_rings'
    | 'drake_anti_control'
    | 'emily_blink_dodge_sound'
    | 'emily_blink_dodge_link'
    | 'kai_deaf_copies'
    | 'kai_pullback_lattice'
    | 'brian_outrun_cone'
    | 'brian_wait_destination'
    | 'brian_too_fast_link'
    | 'brian_outrun_trail'
    | 'mark_thunder_drowns_sound'
    | 'mark_landing_pressure_ring'
    | 'mark_shrug_off_control'
    | 'mark_walk_through_fire';
  readonly hintText: string;
}

export interface BossChoiceMomentDef {
  readonly heroId: HeroId;
  readonly bossLabel: string;
  readonly witnessType: ChoiceWitnessType;
  readonly witnessLabel: string;
  readonly witnessWeight: number;
  readonly spareMode: 'hold_e' | 'cut_strings';
  readonly spareLabel: string;
  readonly spareActionText: string;
  readonly absorbLabel: string;
  readonly absorbActionText: string;
  readonly holdSeconds: number;
}

/**
 * Easy-to-edit canonical boss reaction lines based on the most recently
 * defeated hero and whether they were spared or absorbed.
 * Mark's lines are intentionally left empty for now.
 */
export const BOSS_REACTION_LINES: Partial<
  Record<HeroId, Partial<Record<`${HeroId}_${'spared' | 'absorbed'}`, string>>>
> = {
  drake: {
    emily_spared: "Heard you let Blink walk. Classy. Tonight's crowd is tougher.",
    emily_absorbed: "They say Blink never landed. Nobody heckles me like that.",
    kai_spared: "Marionette's free, huh? Good. I'm sick of hearing him in everyone's head. Now hear me.",
    kai_absorbed: "You took his strings. I've pulled on crowds for years, and I'd never go that far.",
    brian_spared: "Tempo's alive? Of course he is. Man ran from every encore.",
    brian_absorbed: "Heard Tempo broke into sparks. Grinning, they say. That's showmanship.",
  },
  emily: {
    drake_spared: "Drake's alive and humming again? Ugh. Fine. Good for him.",
    drake_absorbed: "Drake's voice went silent. Forty thousand people, and nobody left to scream.",
    kai_spared: "Kai's out of everyone's heads. I'd say thanks, but don't get comfortable.",
    kai_absorbed: "You pulled Kai's strings out. Not far enough to reach me, new kid.",
    brian_spared: "Brian says you caught him off a collapsing bridge. Hero stuff. Bleh.",
    brian_absorbed: "Brian's gone? Fastest man alive, and he still ran out of time.",
  },
  kai: {
    drake_spared: "You let Drake keep his voice. Interesting. Most people take the loudest thing in the room.",
    drake_absorbed: "I heard the broadcast. A voice, gone forever. Forty thousand people watched you do it.",
    emily_spared: "Emily vanished with her file. You gave it back. I'd like to know why.",
    emily_absorbed: "Emily never landed. I felt it from here. A blink with no end.",
    brian_spared: "Brian's alive. I heard his thoughts speed up the moment time snapped back. He was laughing.",
    brian_absorbed: "Brian turned to sparks. I've never heard a mind go that quietly.",
  },
  brian: {
    drake_spared: "Drake's got his voice, you've got his scream. Neat trick. I'll be quicker.",
    drake_absorbed: "Drake's voice, gone. Everyone's talking about it. I'm talking faster, but they're talking louder.",
    emily_spared: "Blink says you gave her file back. Real sweetheart move, new kid.",
    emily_absorbed: "Emily didn't land anywhere. You know how long a minute is for me? I thought about it the whole time.",
    kai_spared: "Kai woke up in the street himself again, I hear. Wish I could wake up slower.",
    kai_absorbed: "You took Kai's strings. Now you can pull mine too? Catch me first.",
  },
  mark: {
    drake_spared: "Drake still has his voice. I'm glad. Don't make me regret it.",
    drake_absorbed: 'Forty thousand people heard you take his voice. I heard it from the sky.',
    emily_spared: "Emily came to me last week and said thank you. I didn't know what to say.",
    emily_absorbed: 'Emily never landed. I looked for her in every sky I flew.',
    kai_spared: "Kai's out of my head. First time in six years. You did that.",
    kai_absorbed: "You took his strings. I wonder what you'll take from me.",
    brian_spared: "Brian caught his breath because of you. I watched from the Skyway. Don't expect a medal.",
    brian_absorbed: 'Brian was the fastest of us. You still caught him.',
  },
};

/**
 * Counter-phase table keyed by bossId -> previous defeated heroId.
 * Each boss activates this extra counter behavior around 50% HP.
 * The first boss fought has no counter phase.
 */
export const BOSS_COUNTER_TABLE: Partial<
  Record<HeroId, Partial<Record<HeroId, BossCounterDef>>>
> = {
  drake: {
    emily: {
      bossId: 'drake',
      counterKey: 'drake_sound_rings',
      hintText: 'Shockwave rings sweep the floor — blinking through them hurts.',
    },
    kai: {
      bossId: 'drake',
      counterKey: 'drake_anti_control',
      hintText: "Klaxon's screams shatter mind control and snap his aim onto you.",
    },
  },
  emily: {
    drake: {
      bossId: 'emily',
      counterKey: 'emily_blink_dodge_sound',
      hintText: 'Blink slips away before the cone lands.',
    },
    kai: {
      bossId: 'emily',
      counterKey: 'emily_blink_dodge_link',
      hintText: 'Blink jumps out of range the instant a link locks onto her.',
    },
  },
  kai: {
    drake: {
      bossId: 'kai',
      counterKey: 'kai_deaf_copies',
      hintText: 'The mirror copies have gone deaf to sonic blasts.',
    },
    emily: {
      bossId: 'kai',
      counterKey: 'kai_pullback_lattice',
      hintText: 'A violet lattice snaps teleporting attackers back to where they started.',
    },
  },
  brian: {
    drake: {
      bossId: 'brian',
      counterKey: 'brian_outrun_cone',
      hintText: 'Tempo outruns the cone and always arrives behind it.',
    },
    emily: {
      bossId: 'brian',
      counterKey: 'brian_wait_destination',
      hintText: 'Tempo is already waiting where your blink ends.',
    },
    kai: {
      bossId: 'brian',
      counterKey: 'brian_too_fast_link',
      hintText: 'Tempo moves too fast for mind control to hold.',
    },
    brian: {
      bossId: 'brian',
      counterKey: 'brian_outrun_trail',
      hintText: 'Tempo outruns the fire trail.',
    },
  },
  mark: {
    drake: {
      bossId: 'mark',
      counterKey: 'mark_thunder_drowns_sound',
      hintText: 'The thunder swallows the sound.',
    },
    emily: {
      bossId: 'mark',
      counterKey: 'mark_landing_pressure_ring',
      hintText: "He's read where you'll land.",
    },
    kai: {
      bossId: 'mark',
      counterKey: 'mark_shrug_off_control',
      hintText: 'Nothing holds him.',
    },
    brian: {
      bossId: 'mark',
      counterKey: 'mark_walk_through_fire',
      hintText: 'He walks through the fire.',
    },
  },
};

export function getBossReactionLine(
  bossId: HeroId,
  lastBoss: BossOrderEntry | null | undefined,
): string {
  if (!lastBoss || lastBoss.heroId === bossId) return '';
  const key = `${lastBoss.heroId}_${lastBoss.outcome}` as `${HeroId}_${'spared' | 'absorbed'}`;
  return BOSS_REACTION_LINES[bossId]?.[key] ?? '';
}

export function getBossCounterDef(
  bossId: HeroId,
  lastBoss: BossOrderEntry | null | undefined,
): BossCounterDef | null {
  if (!lastBoss || lastBoss.heroId === bossId) return null;
  return BOSS_COUNTER_TABLE[bossId]?.[lastBoss.heroId] ?? null;
}

export const CHOICE_MOMENT_DEFS: Record<'drake' | 'emily' | 'kai' | 'brian', BossChoiceMomentDef> = {
  drake: {
    heroId: 'drake',
    bossLabel: 'KLAXON · DRAKE',
    witnessType: 'live_broadcast',
    witnessLabel: 'LIVE BROADCAST · 40,000+ VIEWERS',
    witnessWeight: BALANCE.choiceMoment.witnessWeights.live_broadcast,
    spareMode: 'hold_e',
    spareLabel: 'HOLD E: SMOTHER THE WAVE',
    spareActionText: 'Step into the final scream and wrap it in fire. Drake keeps his voice.',
    absorbLabel: 'HOLD Q: PULL IT IN',
    absorbActionText: 'Pull the final scream into your hand. Drake turns to ash and silence.',
    holdSeconds: BALANCE.choiceMoment.holdSeconds,
  },
  emily: {
    heroId: 'emily',
    bossLabel: 'BLINK · EMILY',
    witnessType: 'camera',
    witnessLabel: 'ROOFTOP DRONE & TOWER CAMERAS',
    witnessWeight: BALANCE.choiceMoment.witnessWeights.camera,
    spareMode: 'hold_e',
    spareLabel: 'HOLD E: RETURN THE FILE',
    spareActionText: 'Take the D-12 file and press it back into her hand. She leaves one scar behind.',
    absorbLabel: 'HOLD Q: GRAB HER WRIST',
    absorbActionText: 'Catch her mid-blink. The file falls, and Emily never lands anywhere.',
    holdSeconds: BALANCE.choiceMoment.holdSeconds,
  },
  kai: {
    heroId: 'kai',
    bossLabel: 'MARIONETTE · KAI',
    witnessType: 'unseen',
    witnessLabel: 'MINDSCAPE · UNSEEN',
    witnessWeight: BALANCE.choiceMoment.witnessWeights.unseen,
    spareMode: 'cut_strings',
    spareLabel: 'CLICK: CUT THE STRINGS',
    spareActionText: 'Aim and click all six glowing strings to free Kai into the light.',
    absorbLabel: 'HOLD Q: GATHER & PULL',
    absorbActionText: 'Gather the strings in your fist and pull. His mind goes quiet forever.',
    holdSeconds: BALANCE.choiceMoment.holdSeconds,
  },
  brian: {
    heroId: 'brian',
    bossLabel: 'TEMPO · BRIAN',
    witnessType: 'unseen',
    witnessLabel: 'FROZEN TIME · UNSEEN',
    witnessWeight: BALANCE.choiceMoment.witnessWeights.unseen,
    spareMode: 'hold_e',
    spareLabel: 'HOLD E: GRAB & RUN',
    spareActionText: 'Grab Brian and sprint him off the collapsing Skyway Bridge before time snaps back.',
    absorbLabel: 'HOLD Q: TAKE HIS SPEED',
    absorbActionText: 'Take Brian’s speed as time restarts. He turns to a statue of light and sparks.',
    holdSeconds: BALANCE.choiceMoment.holdSeconds,
  },
};

export function getChoiceMomentDef(heroId: 'drake' | 'emily' | 'kai' | 'brian'): BossChoiceMomentDef {
  return CHOICE_MOMENT_DEFS[heroId];
}

export function getMission3Foreshadow(level: 1 | 2 | 3 | 4) {
  return BALANCE.foreshadow.mission3[level];
}

export function getMission4Foreshadow(level: 1 | 2 | 3 | 4) {
  return BALANCE.foreshadow.mission4[level];
}

export function getMission5Foreshadow(level: 1 | 2 | 3 | 4) {
  return BALANCE.foreshadow.mission5[level];
}

export function getMission6Foreshadow(level: 1 | 2 | 3 | 4) {
  return BALANCE.foreshadow.mission6[level];
}
