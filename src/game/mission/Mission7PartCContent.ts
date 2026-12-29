import { DialogueScriptLine } from './DialogueTypes';
import { DialogueChoiceState, DialogueTone, HaleConfessionChoice, HeroId, NestBroadcastDef } from '../types';

export const VAULT_PART_C_CHAMBER_TITLE = "HOLLOW'S CHAMBER";
export const VAULT_PART_C_SUBTITLE = 'Sublevel -30 · Discard Zero';

export const HOLLOW_BOSS_LABEL = 'HOLLOW';
export const HOLLOW_CALMED_BADGE = 'HOLLOW: CALMED';

export const HOLLOW_ENTRANCE_LINE = '...Sibling.';
export const HOLLOW_PHASE2_LINE = 'Not... them. Not... again.';
export const HOLLOW_BOUNCE_HINT = "He isn't the enemy. Reach him.";
export const HOLLOW_PUPPET_FIRE_LINE = "That's not how you help someone who's hurting.";
export const HOLLOW_REACH_PROMPT = 'Lower your guard.';
export const HOLLOW_HOLD_E_PROMPT = '[Hold E 3s] Place your hand on his chest';
export const HOLLOW_POST_MISSION_PROMPT = 'Hollow rests quietly beside the warm pod.';
export const HOLLOW_ROSA_DOOR_CAPTION = 'A figure stands quietly by the open door, humming a familiar tune.';

export interface TouchMemoryBeat {
  index: number;
  title: string;
  caption: string;
  durationSec: number;
  tintHex: string;
}

export const TOUCH_MEMORY_BEATS: readonly TouchMemoryBeat[] = [
  {
    index: 1,
    title: 'MEMORY 01 · THE BIRTHDAY PARTY',
    caption: 'The children have faces now, each lit in a different warm color. One small girl hums softly.',
    durationSec: 4.4,
    tintHex: '#fbbf24',
  },
  {
    index: 2,
    title: 'MEMORY 02 · THE STAFF WOMAN',
    caption: 'A woman in a pale uniform bends close, humming the same quiet tune drifting through the Vault.',
    durationSec: 4.4,
    tintHex: '#fde68a',
  },
  {
    index: 3,
    title: 'MEMORY 03 · THE TANKS',
    caption: 'Every glass cylinder bears a number. Inside, quiet shapes turn and look straight back at PHONIX.',
    durationSec: 4.2,
    tintHex: '#93c5fd',
  },
  {
    index: 4,
    title: 'MEMORY 04 · THE VOICES',
    caption: 'The roar separates into individual voices—each one calling out for someone they miss.',
    durationSec: 4.0,
    tintHex: '#fca5a5',
  },
  {
    index: 5,
    title: 'MEMORY 05 · THE COLD',
    caption: 'Across the frost, one hand reaches out and meets a smaller hand pressing back from the other side.',
    durationSec: 4.2,
    tintHex: '#bae6fd',
  },
  {
    index: 6,
    title: 'MEMORY 06 · THE HAND ON THE GLASS',
    caption: "The malformed hand from the prologue is Hollow's—reaching patiently toward another pod.",
    durationSec: 4.8,
    tintHex: '#fb923c',
  },
];

export const TOUCH_DIALOGUE_LINES: readonly {
  speaker: 'PHONIX' | 'HOLLOW';
  text: string;
  durationSec: number;
}[] = [
  {
    speaker: 'PHONIX',
    text: "They're not mine. They're theirs.",
    durationSec: 3.4,
  },
  {
    speaker: 'PHONIX',
    text: 'Every one of them is in me.',
    durationSec: 3.4,
  },
  {
    speaker: 'HOLLOW',
    text: "You carry us. Don't let it wear you.",
    durationSec: 4.6,
  },
];

export const HOLLOW_FILES_TERMINAL_NOTE = {
  id: 'vault_hollow_d00_note',
  code: 'D-00 · LABEL',
  title: 'HOLLOW (D-00): a last note on a pod label',
  sublevel: -30,
  body: 'Peeling thermal label taped inside the frame of Pod D-00:\n\n"First draft. Too gentle for the armor. Keeps tapping the glass whenever the lights drop so the younger ones know someone is still awake."',
};

export const GENOME_MAP_STOLEN_MEMORIES_NOTE = {
  id: 'genome_note_stolen_memories',
  code: 'GENOME NOTE',
  title: 'The stolen memories were never yours.',
  body: 'Cross-referenced across Sublevels -10 to -30 after contact with Discard Zero. Every flash PHONIX carried through the Mindscape belongs to the first cohort who waited below.',
};

export const HALE_RETURN_OPENER: DialogueScriptLine = {
  id: 'm7c_hale_return_open',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 5.5,
  text: 'Phonix? Phonix, thank god. I lost you for... Are you all right? What did you find?',
};

export const HALE_RETURN_CHOICE: DialogueChoiceState = {
  id: 'm7c_hale_return_choice',
  promptSpeaker: 'PHONIX',
  promptLabel: 'PHONIX · ASCENT SHAFT COMMS',
  options: [
    {
      tone: 'spark',
      label: 'SPARK',
      text: 'The truth. And someone who needed a friend.',
    },
    {
      tone: 'ash',
      label: 'ASH',
      text: "Nothing that wasn't in the blueprints. Mostly.",
    },
    {
      tone: 'flame',
      label: 'FLAME',
      text: "Everything you didn't tell me.",
    },
  ],
};

export const HALE_RETURN_REPLY_BY_TONE: Record<DialogueTone, string> = {
  spark: '...I\'m so sorry.',
  ash: "I'll take that.",
  flame: 'I know. I know.',
};

export const HALE_RETURN_CONFESSION_FOLLOWUP: Record<HaleConfessionChoice, string> = {
  forgive: 'You gave me more grace than I earned. When you get up here, I will answer everything.',
  question: 'Keep asking. You deserve real answers this time, not silence.',
  walk_away: "I won't chase you if you need space. I'll just leave the door open.",
};

export const ASCENT_SPARED_HERO_LINES: Partial<Record<HeroId, string>> = {
  drake: "Signal's back! Man, don't scare us like that again—we're watching the sky.",
  emily: "Hey. You're really coming up. I'll keep the coffee warm down here.",
  kai: "The static finally cleared. Whatever you met down there... I'm glad it's quiet now.",
  brian: "Clock says you were gone too long. Glad you're still moving, Phonix.",
};

export const HALE_ROOFTOP_MARK_LINE: DialogueScriptLine = {
  id: 'm7c_rooftop_mark',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 4.8,
  text: "Phonix... there's someone on the roof.",
};

export const HALE_POST_VAULT_FIRST_VISIT_LINE = "You came back. I wasn't sure you would.";
export const HALE_POST_VAULT_CONFESSION_LINES: Record<HaleConfessionChoice, string> = {
  forgive: 'I meant what I said. No more locked drawers between us.',
  question: "Sit down whenever you're ready. I owe you the whole ledger.",
  walk_away: "Thank you for walking back through the door anyway.",
};

export const MISSION_7_COMPLETE_TITLE = 'MISSION 7: THE VAULT - COMPLETE';
export const MISSION_8_TITLE_CARD = 'MISSION 8: GRAVITY';
export const MISSION_8_SUBTITLE = 'Campus Annex Roof · Storm Incoming';
export const MISSION_7_PART_C_TBC = 'TO BE CONTINUED';

export const MISSION_7_NEWS_TICKER = 'KILLA TOWER LOCKDOWN: SUBLEVELS UNDER INVESTIGATION.';

export const MISSION_7_KILLA_BROADCAST: NestBroadcastDef = {
  id: 'm7_vault_lockdown',
  missionKey: 'mission7',
  outcome: 'any',
  headline: 'KILLA TOWER LOCKDOWN: SUBLEVELS UNDER INVESTIGATION',
  banner: 'CORPORATE BULLETIN · MERIDIAN EVENING DESK',
  anchor: 'ANCHOR V. SATO',
  body: 'KILLA Corporation has suspended non-essential access to its lower tower campus following an unscheduled power surge deep beneath the service annex. Speaking briefly before entering the tower, Mr. Voss described the sealed levels as "legacy infrastructure undergoing routine audit" and denied rumors of unauthorized archival facilities.',
  ticker: 'KILLA TOWER LOCKDOWN: SUBLEVELS UNDER INVESTIGATION. · SERVICE ANNEX GATE RESTRICTED · MR. VOSS DECLINES FURTHER QUESTIONS ·',
};
