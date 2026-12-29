import { DialogueChoiceState, NestBroadcastDef } from '../types';
import { DialogueScriptLine } from './DialogueTypes';

export const MISSION_8_TITLE = 'MISSION 8: GRAVITY';
export const MISSION_8_BOSS_LABEL = 'VANGUARD';
export const MISSION_8_LEARNING_BADGE = "He's learning";
export const MISSION_8_CRY_THIN_AIR_HINT = 'Sound dies quickly in thin air.';
export const MISSION_8_LOADOUT_OVERFLOW_TITLE = 'FIVE POWERS, FOUR SLOTS.';
export const MISSION_8_LOADOUT_OVERFLOW_SUB = 'Choose which one to leave out.';
export const MISSION_8_UNLOCK_STANDARD_SPARE = 'NEW POWER UNLOCKED · TITANFALL';
export const MISSION_8_UNLOCK_STANDARD_ABSORB = 'NEW POWER UNLOCKED · METEOR';

export const MISSION_8_COMPLETE_TITLE = 'MISSION 8: GRAVITY - COMPLETE';
export const MISSION_8_ACT3_COMPLETE_TITLE = 'ACT III COMPLETE';
export const MISSION_8_DAYS_LATER_CARD = 'DAYS LATER...';
export const MISSION_8_TBC_CARD = 'TO BE CONTINUED';
export const MISSION_8_NEWS_TICKER = 'VANGUARD DOWN. SKIES OVER MERIDIAN QUIET.';

export const MISSION_8_OPENING_MARK_LINE: DialogueScriptLine = {
  id: 'm8_open_mark_1',
  speaker: 'MARK',
  mode: 'cutscene',
  text: "Hale found you. Hale found the truth. Doesn't change anything. They'll still replace us, and you'll still be the one they love.",
  commsDurationSec: 6.5,
};

export const MISSION_8_OPENING_SHOW_ME: DialogueScriptLine = {
  id: 'm8_open_mark_show',
  speaker: 'MARK',
  mode: 'cutscene',
  text: 'Then show me.',
  commsDurationSec: 2.8,
};

export const MISSION_8_OPENING_CHOICE: DialogueChoiceState = {
  id: 'm8_opening_tone',
  promptSpeaker: 'PHONIX',
  promptLabel: 'How do you answer Mark?',
  options: [
    {
      tone: 'spark',
      label: 'SPARK',
      text: "I've seen what's under this tower. I don't want to fight you, Mark.",
    },
    {
      tone: 'ash',
      label: 'ASH',
      text: 'Round two? You know I come back, right?',
    },
    {
      tone: 'flame',
      label: 'FLAME',
      text: "You're fighting the wrong monster, and you know it.",
    },
  ],
};

export const MISSION_8_SPARE_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'm8_spare_mark',
    speaker: 'MARK',
    mode: 'cutscene',
    text: 'I bled for them for six years. You know what they called it in my file? Wear and tear.',
    commsDurationSec: 5.2,
  },
  {
    id: 'm8_spare_phonix',
    speaker: 'PHONIX',
    mode: 'cutscene',
    text: 'Then stop bleeding for them. Bleed with me.',
    commsDurationSec: 4.0,
  },
];

export const MISSION_8_ABSORB_LINE: DialogueScriptLine = {
  id: 'm8_absorb_mark',
  speaker: 'MARK',
  mode: 'cutscene',
  text: '...Wear and tear.',
  commsDurationSec: 3.4,
};

export const MISSION_8_CALLIN_LINE = 'Vanguard, airborne.';

export const MISSION_8_KILLA_BROADCAST: NestBroadcastDef = {
  id: 'm8_vanguard_down_killa',
  missionKey: 'mission8',
  outcome: 'any',
  headline: 'VANGUARD DOWN. SKIES OVER MERIDIAN QUIET.',
  banner: 'CORPORATE BULLETIN · MERIDIAN EVENING DESK',
  anchor: 'ANCHOR V. SATO',
  body: 'Meteorological sensors recorded severe localized turbulence above KILLA Campus before clearing over Founders Square. Speaking on behalf of the board, Mr. Voss confirmed that Vanguard has stepped down from active aerial patrol pending structural review of rooftop facilities.',
  ticker: 'VANGUARD DOWN. SKIES OVER MERIDIAN QUIET. · KILLA CAMPUS ROOFTOP CLOSED FOR REPAIR · MR. VOSS: "STABILITY FIRST." ·',
};

export const MISSION_8_SPARED_BROADCAST: NestBroadcastDef = {
  id: 'm8_vanguard_spared',
  missionKey: 'mission8',
  outcome: 'spared',
  headline: 'CROWD WITNESSES FOUNDERS SQUARE RESCUE',
  banner: 'STREET FEED · DOWNTOWN MERIDIAN',
  anchor: 'REPORTER L. CHO',
  body: 'Dozens gathered in Founders Square as a blazing figure dropped from the storm clouds carrying Vanguard and set him down safely on the plaza stones. Bystanders say the rain stopped almost immediately afterward.',
  ticker: 'WITNESSES REPORT VANGUARD SET DOWN ALIVE IN FOUNDERS SQUARE · KILLA OFFERS NO COMMENT ·',
};

export const MISSION_8_ABSORBED_BROADCAST: NestBroadcastDef = {
  id: 'm8_vanguard_absorbed',
  missionKey: 'mission8',
  outcome: 'absorbed',
  headline: 'STORM OVER KILLA CAMPUS ENDS IN SILENCE',
  banner: 'CITY DESK · NIGHT EDITION',
  anchor: 'REPORTER L. CHO',
  body: 'Residents reported a single streak of dark red light rising through the clouds above the annex before the sky fell completely quiet. Vanguard has not been sighted since.',
  ticker: 'VANGUARD UNACCOUNTED FOR AFTER CAMPUS STORM · NO OFFICIAL STATEMENT ·',
};

export const NEST_MARK_IDLE_LINES: readonly string[] = [
  "I used to count everyone I saved. Now I'm counting everyone I'm going to.",
  "It's quiet here. I don't know what to do with quiet.",
  "You don't have to keep thanking me. I'm not good at it.",
  'The cape still smells like rain and ozone. Good. Keeps me honest.',
  'My ribs stopped clicking this morning. Hale calls that progress.',
  'Strange watching trains stay on tracks. I spent six years forgetting gravity existed.',
];

export const NEST_MARK_TONE_LINES: Record<'spark' | 'ash' | 'flame', string> = {
  spark: "You keep reaching out before throwing a punch. That's harder than flying.",
  ash: "You crack jokes right when the floor's giving out. Must be nice not to care—no, you care too much.",
  flame: "You're angry at the right people. Just don't burn yourself out trying to pull the tower down alone.",
};

export const NEST_MARK_DRAKE_LINE =
  'Drake sang at three in the morning. I listened from the hall. I never told him.';

export const NEST_HALE_MARK_SPARED_LINES: readonly string[] = [
  "He's alive. I wasn't sure he would be.",
  'Neither was he.',
];

export const NEST_HALE_MARK_ABSORBED_LINES: readonly string[] = [
  'He was the first. I watched him wake up.',
  'I told myself he was strong enough for anything.',
];
