import { DialogueScriptLine } from './DialogueTypes';

/**
 * Canonical dialogue & UI copy for Mission 6, Part B ("ZERO SECOND" — TEMPO)
 * and the post-mission Nest scenes, ticker strings, and call-in / fusion prompts.
 */
export const MISSION6B_LINES = {
  halePhase1Hint: {
    id: 'm6b-hale-p1',
    speaker: 'HALE',
    text: "You can't hit what you can't see. Your gauge, Phonix. Fill it.",
    mode: 'comms',
  } satisfies DialogueScriptLine,

  halePhase1Failsafe: {
    id: 'm6b-hale-failsafe',
    speaker: 'HALE',
    text: "I'm pushing your gauge. Now, Phonix. Hold G.",
    mode: 'comms',
  } satisfies DialogueScriptLine,

  brianSync: {
    id: 'm6b-brian-sync',
    speaker: 'BRIAN',
    text: '...Oh. You can see me. Nobody can see me.',
    mode: 'cutscene',
  } satisfies DialogueScriptLine,

  brianFallExchange: [
    {
      id: 'm6b-fall-1',
      speaker: 'BRIAN',
      text: "You know what it's like being the fastest man alive? Everyone else is a statue. You're always alone. A thousand miles an hour and nobody to talk to.",
      mode: 'cutscene',
    },
    {
      id: 'm6b-fall-2',
      speaker: 'PHONIX',
      text: "You're talking to me now.",
      mode: 'cutscene',
    },
  ] satisfies readonly DialogueScriptLine[],

  brianSpareEnding: {
    id: 'm6b-spare-end',
    speaker: 'BRIAN',
    text: 'Okay. Okay. That was fast. Even for me.',
    mode: 'cutscene',
  } satisfies DialogueScriptLine,

  brianAbsorbEnding: {
    id: 'm6b-absorb-end',
    speaker: 'BRIAN',
    text: "Tell 'em I was fast.",
    mode: 'cutscene',
  } satisfies DialogueScriptLine,

  driveManifestNote: 'Vessel compatibility: confirmed.',
  sonicBoomTutorial: 'FUSION UNLOCKED: Press 1 then 2 within one second.',
  tickerClosed: 'TEMPO DEFEATED. SKYWAY BRIDGE CLOSED FOR REPAIRS.',
  tickerReopened: 'SKYWAY BRIDGE REOPENS.',
} as const;

export const HIDEOUT_BRIAN_SPARED_BASE_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'nest-brian-1',
    speaker: 'BRIAN',
    text: "Your place has an echo. I counted. Eleven seconds. For you, that's nothing. For me it's a very long goodbye every time I say anything.",
    mode: 'comms',
  },
  {
    id: 'nest-brian-2',
    speaker: 'BRIAN',
    text: "I made a tea. By the time it was ready, I'd read a book and had four thoughts about it. I've never felt so slow.",
    mode: 'comms',
  },
  {
    id: 'nest-brian-3',
    speaker: 'BRIAN',
    text: "Hey. When you slow time down, can you take me with you? Sometimes. Just so I'm not in the quiet by myself.",
    mode: 'comms',
  },
];

export const HIDEOUT_BRIAN_DRAKE_LINE: DialogueScriptLine = {
  id: 'nest-brian-drake',
  speaker: 'BRIAN',
  text: 'Drake sang something this morning. I heard the whole thing. Every note. Weirdly, it was really good.',
  mode: 'comms',
};

export const HIDEOUT_HALE_BRIAN_ABSORBED_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'nest-hale-brian-abs-1',
    speaker: 'HALE',
    text: 'He wanted proof so badly.',
    mode: 'comms',
  },
  {
    id: 'nest-hale-brian-abs-2',
    speaker: 'HALE',
    text: 'I wish I could tell him we found it.',
    mode: 'comms',
  },
];

export const HIDEOUT_HALE_MANIFEST_LINE: DialogueScriptLine = {
  id: 'nest-hale-manifest',
  speaker: 'HALE',
  text: "The manifest. 'Vessel compatibility.' Phonix, I need to show you something. Not here. Not yet.",
  mode: 'comms',
};
