import { DialogueChoiceState, DialogueTone } from '../types';
import { DialogueScriptLine } from './DialogueTypes';

export const MISSION1_PARTA_OPENING_CUTSCENE: DialogueScriptLine[] = [
  {
    id: 'm1a-open-1',
    speaker: 'GENESIS',
    mode: 'cutscene',
    cameraShotId: 'tank_wide',
    eventId: 'tank_intro',
    audioId: 'vo_m1a_genesis_01',
    text: 'Subject 07 viability, one hundred percent. Every parameter exceeded. Flight. Strength. Regeneration. Adaptive potential: unlimited.',
  },
  {
    id: 'm1a-open-2',
    speaker: 'VOSS',
    mode: 'cutscene',
    cameraShotId: 'voss_holo',
    eventId: 'voss_appear',
    audioId: 'vo_m1a_voss_01',
    text: 'Then we no longer need the others. Begin retirement protocols for the Five.',
  },
  {
    id: 'm1a-open-3',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'tank_close',
    eventId: 'hale_protest',
    audioId: 'vo_m1a_hale_01',
    text: "Mr. Voss, they're people. They have names.",
  },
  {
    id: 'm1a-open-4',
    speaker: 'VOSS',
    mode: 'cutscene',
    cameraShotId: 'voss_holo',
    eventId: 'voss_fade',
    audioId: 'vo_m1a_voss_02',
    text: 'So did the prototypes, Lena.',
  },
  {
    id: 'm1a-open-5',
    speaker: 'KAI',
    mode: 'cutscene',
    cameraShotId: 'guard_corner',
    eventId: 'kai_speak',
    audioId: 'vo_m1a_kai_01',
    text: 'Did everyone hear that?',
  },
];

export const MISSION1_PARTA_WAKE_COMMS: DialogueScriptLine = {
  id: 'm1a-comms-wake',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 8.5,
  audioId: 'vo_m1a_hale_wake',
  text: "Can you hear me? Don't panic. You're safe. Okay, you're not safe, but you're alive, and that's a start. They call you Phonix. I'm going to get you out.",
};

export const MISSION1_HALE_NAME_CHOICE: DialogueChoiceState = {
  id: 'm1-hale-name-choice',
  promptSpeaker: 'HALE',
  promptLabel: "They call you Phonix. I'm going to get you out.",
  options: [
    { tone: 'spark', label: 'SPARK', text: 'Phonix. ...I like it.' },
    { tone: 'ash', label: 'ASH', text: 'Did somebody lose a bet when they named me?' },
    { tone: 'flame', label: 'FLAME', text: "Who's 'they'?" },
  ],
};

export const MISSION1_HALE_NAME_REPLIES: Record<DialogueTone, DialogueScriptLine[]> = {
  spark: [
    {
      id: 'm1-hale-reply-spark-1',
      speaker: 'PHONIX',
      mode: 'cutscene',
      text: 'Phonix. ...I like it.',
    },
    {
      id: 'm1-hale-reply-spark-2',
      speaker: 'HALE',
      mode: 'cutscene',
      text: 'Good. Hold onto that.',
    },
  ],
  ash: [
    {
      id: 'm1-hale-reply-ash-1',
      speaker: 'PHONIX',
      mode: 'cutscene',
      text: 'Did somebody lose a bet when they named me?',
    },
    {
      id: 'm1-hale-reply-ash-2',
      speaker: 'HALE',
      mode: 'cutscene',
      text: "...Someone's feeling better already.",
    },
  ],
  flame: [
    {
      id: 'm1-hale-reply-flame-1',
      speaker: 'PHONIX',
      mode: 'cutscene',
      text: "Who's 'they'?",
    },
    {
      id: 'm1-hale-reply-flame-2',
      speaker: 'HALE',
      mode: 'cutscene',
      text: 'Later. I promise. Move.',
    },
  ],
};

export const MISSION1_PARTA_FLIGHT_LOCKED_COMMS: DialogueScriptLine = {
  id: 'm1a-comms-no-flight',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 5.5,
  audioId: 'vo_m1a_hale_no_flight',
  text: "The ceilings are way too tight in here—you can't fly until we make it out to the Atrium.",
};

export const MISSION1_PARTA_FIRST_GUARD_COMMS: DialogueScriptLine = {
  id: 'm1a-comms-first-guard',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 7.5,
  audioId: 'vo_m1a_hale_nonlethal',
  text: "They're not the enemy. Someone's driving them. Knock them out, don't hurt them.",
};

export const MISSION1_PARTB_KEYCARD_COMMS: DialogueScriptLine = {
  id: 'm1b-comms-keycard',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 7.0,
  audioId: 'vo_m1b_hale_keycard',
  text: "There's a keycard on that desk. Mine. It'll open the skybridge. Grab it.",
};

export const MISSION1_PARTB_DRAKE_COMMS: DialogueScriptLine = {
  id: 'm1b-comms-drake',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 4.5,
  audioId: 'vo_m1b_hale_drake',
  text: "Oh no. That's Drake. Get down!",
};

export const MISSION1_PARTB_FLIGHT_COMMS: DialogueScriptLine = {
  id: 'm1b-comms-flight',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 7.5,
  audioId: 'vo_m1b_hale_flight',
  text: "Phonix, listen to me. You can fly. It's in your genome. I wrote it there. Go UP!",
};

export const MISSION1_PARTB_BRIAN_LINE_1: DialogueScriptLine = {
  id: 'm1b-brian-1',
  speaker: 'BRIAN',
  mode: 'cutscene',
  eventId: 'brian_enter',
  audioId: 'vo_m1b_brian_01',
  text: "So you're the upgrade. Huh. Thought you'd be taller.",
};

export const MISSION1_BRIAN_CHOICE: DialogueChoiceState = {
  id: 'm1-brian-freeze-choice',
  promptSpeaker: 'BRIAN',
  promptLabel: "So you're the upgrade. Huh. Thought you'd be taller.",
  options: [
    { tone: 'spark', label: 'SPARK', text: "Thought you'd be nicer." },
    { tone: 'ash', label: 'ASH', text: "Thought you'd be faster." },
    { tone: 'flame', label: 'FLAME', text: '[Reach for Brian]' },
  ],
};

export const MISSION1_BRIAN_REPLIES: Record<DialogueTone, DialogueScriptLine[]> = {
  spark: [
    {
      id: 'm1-brian-reply-spark-1',
      speaker: 'PHONIX',
      mode: 'cutscene',
      text: "Thought you'd be nicer.",
    },
  ],
  ash: [
    {
      id: 'm1-brian-reply-ash-1',
      speaker: 'PHONIX',
      mode: 'cutscene',
      text: "Thought you'd be faster.",
    },
    {
      id: 'm1-brian-reply-ash-2',
      speaker: 'BRIAN',
      mode: 'cutscene',
      text: '...Okay. That one stung.',
    },
  ],
  flame: [
    {
      id: 'm1-brian-reply-flame-1',
      speaker: 'PHONIX',
      mode: 'cutscene',
      text: '(You lunge forward—your fingers close on frozen air.)',
    },
  ],
};

export const MISSION1_PARTB_BRIAN_LINE_2: DialogueScriptLine = {
  id: 'm1b-brian-2',
  speaker: 'BRIAN',
  mode: 'cutscene',
  eventId: 'brian_take_keycard',
  audioId: 'vo_m1b_brian_02',
  text: 'Welcome to the family, new kid. Shame about the family.',
};

export const MISSION1_PARTB_TEMPO_COMMS: DialogueScriptLine = {
  id: 'm1b-comms-tempo',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 6.5,
  audioId: 'vo_m1b_hale_tempo',
  text: "Was that... Tempo? He took the keycard. Okay. Okay. Hold on, I'm finding you another way out.",
};

export const MISSION2_PARTA_CONSOLE_COMMS: DialogueScriptLine = {
  id: 'm2a-comms-console',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 6.0,
  audioId: 'vo_m2a_hale_console',
  text: "Okay. I'm pulling up an exit route. Give me ten seconds.",
};

export const MISSION2_PARTA_MARK_INTRO_LINES: DialogueScriptLine[] = [
  {
    id: 'm2a-mark-intro-1',
    speaker: 'MARK',
    mode: 'cutscene',
    cameraShotId: 'mark_landing',
    eventId: 'mark_crash_in',
    audioId: 'vo_m2a_mark_01',
    text: "Six years. Six years I bled for this company. And the day they finally make something that doesn't bleed, they schedule me for disposal.",
  },
];

export const MISSION2_MARK_CHOICE: DialogueChoiceState = {
  id: 'm2-mark-spire-choice',
  promptSpeaker: 'MARK',
  promptLabel: "Six years. Six years I bled for this company.",
  options: [
    { tone: 'spark', label: 'SPARK', text: "I'm not here to replace you." },
    { tone: 'ash', label: 'ASH', text: 'Can we skip to the part where you hit me?' },
    { tone: 'flame', label: 'FLAME', text: "I didn't ask to be made." },
  ],
};

export const MISSION2_MARK_REPLIES: Record<DialogueTone, DialogueScriptLine[]> = {
  spark: [
    {
      id: 'm2-mark-reply-spark-1',
      speaker: 'PHONIX',
      mode: 'cutscene',
      cameraShotId: 'phonix_standoff',
      text: "I'm not here to replace you.",
    },
    {
      id: 'm2-mark-reply-spark-2',
      speaker: 'MARK',
      mode: 'cutscene',
      cameraShotId: 'mark_closeup',
      text: "Doesn't matter. Nothing personal.",
    },
  ],
  ash: [
    {
      id: 'm2-mark-reply-ash-1',
      speaker: 'PHONIX',
      mode: 'cutscene',
      cameraShotId: 'phonix_standoff',
      text: 'Can we skip to the part where you hit me?',
    },
    {
      id: 'm2-mark-reply-ash-2',
      speaker: 'MARK',
      mode: 'cutscene',
      cameraShotId: 'mark_closeup',
      text: "Doesn't matter. Nothing personal.",
    },
  ],
  flame: [
    {
      id: 'm2-mark-reply-flame-1',
      speaker: 'PHONIX',
      mode: 'cutscene',
      cameraShotId: 'phonix_standoff',
      text: "I didn't ask to be made.",
    },
    {
      id: 'm2-mark-reply-flame-2',
      speaker: 'MARK',
      mode: 'cutscene',
      cameraShotId: 'mark_closeup',
      text: "Doesn't matter. Nothing personal.",
    },
  ],
};

export const MISSION2_PARTA_OVERPOWER_LINES: DialogueScriptLine[] = [
  {
    id: 'm2a-overpower-1',
    speaker: 'MARK',
    mode: 'cutscene',
    eventId: 'mark_overpower',
    audioId: 'vo_m2a_mark_op_01',
    text: 'That all they gave you?',
  },
  {
    id: 'm2a-overpower-2',
    speaker: 'MARK',
    mode: 'cutscene',
    eventId: 'mark_overpower',
    audioId: 'vo_m2a_mark_op_02',
    text: 'You hit like a press release.',
  },
  {
    id: 'm2a-overpower-3',
    speaker: 'MARK',
    mode: 'cutscene',
    eventId: 'mark_overpower',
    audioId: 'vo_m2a_mark_op_03',
    text: "I've been doing this since before you were a file.",
  },
];

export const MISSION2_PARTA_HALE_FALL_COMMS: DialogueScriptLine = {
  id: 'm2a-comms-fall',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 4.5,
  audioId: 'vo_m2a_hale_fall',
  text: 'Phonix! PHONIX!',
};

export const MISSION2_PARTB_FREEFALL_COMMS: DialogueScriptLine = {
  id: 'm2b-comms-freefall',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 5.5,
  audioId: 'vo_m2b_hale_pullup',
  text: 'Phonix, you can fly! Pull up! PULL UP!',
};

export const MISSION2_PARTB_EMILY_1_LINE: DialogueScriptLine = {
  id: 'm2b-emily-1',
  speaker: 'EMILY',
  mode: 'comms',
  commsDurationSec: 3.4,
  eventId: 'emily_interrupt',
  audioId: 'vo_m2b_emily_01',
  text: 'Haha! Mind the gap!',
};

export const MISSION2_PARTB_EMILY_2_LINE: DialogueScriptLine = {
  id: 'm2b-emily-2',
  speaker: 'EMILY',
  mode: 'comms',
  commsDurationSec: 3.4,
  eventId: 'emily_interrupt',
  audioId: 'vo_m2b_emily_02',
  text: "Hahaha! You're on TV!",
};

export const MISSION2_PARTB_EMILY_3_LINE: DialogueScriptLine = {
  id: 'm2b-emily-3',
  speaker: 'EMILY',
  mode: 'comms',
  commsDurationSec: 3.4,
  eventId: 'emily_interrupt',
  audioId: 'vo_m2b_emily_03',
  text: 'Bye, new kid! Hahaha!',
};

export const MISSION2_PARTB_MARK_STUNNED_LINE: DialogueScriptLine = {
  id: 'm2b-mark-stunned',
  speaker: 'MARK',
  mode: 'cutscene',
  eventId: 'mark_stunned',
  audioId: 'vo_m2b_mark_rebirth',
  text: "...So that's what they wanted.",
};

export const MISSION2_PARTB_NEWS_ANCHOR_LINE: DialogueScriptLine = {
  id: 'm2b-news-anchor',
  speaker: 'ANCHOR',
  mode: 'cutscene',
  audioId: 'vo_m2b_news_anchor',
  text: "Breaking tonight: KILLA Inc confirms that its five superhumans have gone rogue in an unprovoked attack on the company's headquarters. CEO Voss urges the public to stay calm and trust KILLA's newest protector.",
};

export const MISSION2_PARTB_VOSS_OFFICE_LINES: DialogueScriptLine[] = [
  {
    id: 'm2b-voss-office-1',
    speaker: 'GENESIS',
    mode: 'cutscene',
    cameraShotId: 'voss_office_wide',
    eventId: 'voss_office',
    audioId: 'vo_m2b_genesis_narrative',
    text: 'Public narrative secured.',
  },
  {
    id: 'm2b-voss-office-2',
    speaker: 'VOSS',
    mode: 'cutscene',
    cameraShotId: 'voss_office_close',
    eventId: 'voss_office',
    audioId: 'vo_m2b_voss_orders',
    text: 'Good. Find the Five. And find Hale.',
  },
];

export const OPEN_WORLD_HALE_COMMS: DialogueScriptLine = {
  id: 'ow-comms-hale-hideout',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 7.5,
  audioId: 'vo_ow_hale_hideout',
  text: "Phonix, it's me. You're all over the news. Get somewhere quiet. I'm sending you a location.",
};

export const HALES_HIDEOUT_INTRO_LINES: DialogueScriptLine[] = [
  {
    id: 'hideout-intro-1',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'hale_turn',
    eventId: 'hale_hideout_turn',
    audioId: 'vo_hideout_hale_01',
    text: "You made it. I... honestly wasn't sure you would.",
  },
  {
    id: 'hideout-intro-2',
    speaker: 'PHONIX',
    mode: 'cutscene',
    cameraShotId: 'phonix_closeup',
    audioId: 'vo_hideout_phonix_01',
    text: 'You made me.',
  },
  {
    id: 'hideout-intro-3',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'hale_closeup',
    audioId: 'vo_hideout_hale_02',
    text: "I grew you. That's not the same thing. I'm trying to make it not the same thing.",
  },
  {
    id: 'hideout-intro-4',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'hideout_wide',
    audioId: 'vo_hideout_hale_03',
    text: "The Five are out there, tearing the city apart looking for answers. KILLA is telling everyone you're the hero who'll stop them. Whatever happens next, it starts here.",
  },
];

export function getHaleHideoutAdviceLine(
  completedAct2: string[],
  collectedFilesCount: number,
): DialogueScriptLine {
  if (completedAct2.length >= 4) {
    return {
      id: 'hideout-hale-advice-all',
      speaker: 'HALE',
      mode: 'cutscene',
      audioId: 'vo_hideout_advice_all',
      text: "You've crossed paths with all four of them now. Sit down when you're ready—there's something about Genesis and Sublevel -30 I should have told you from the start.",
    };
  }
  if (completedAct2.length === 0) {
    return {
      id: 'hideout-hale-advice-any',
      speaker: 'HALE',
      mode: 'cutscene',
      audioId: 'vo_hideout_advice_any',
      text: "All four signals are live on your map—Drake in Arena Quarter, Emily in Harbor Rail Yards, Kai in Lowell District, and Brian on the Meridian Skyway. Hit them in any order.",
    };
  }
  if (collectedFilesCount < 5) {
    return {
      id: 'hideout-hale-advice-leads',
      speaker: 'HALE',
      mode: 'cutscene',
      audioId: 'vo_hideout_advice_leads',
      text: "Check the Mission Board for the remaining Vault key fragments, and grab any KILLA drives you spot across Meridian City.",
    };
  }
  return {
    id: 'hideout-hale-advice-files',
    speaker: 'HALE',
    mode: 'cutscene',
    audioId: 'vo_hideout_advice_files',
    text: "Check the Mission Board for the remaining leads, and spend your Kindling at the rig—we're running out of quiet nights in Meridian City.",
  };
}

export const MISSION3_PARTA_INTRO_LINES: DialogueScriptLine[] = [
  {
    id: 'm3a-intro-1',
    speaker: 'HALE',
    mode: 'comms',
    cameraShotId: 'arena_exterior',
    eventId: 'drake_arena_exterior',
    audioId: 'vo_m3a_hale_01',
    text: "Drake's hijacked the arena mid-concert. Forty thousand people in there. He wants to tell the world about KILLA live on air.",
  },
  {
    id: 'm3a-intro-2',
    speaker: 'DRAKE',
    mode: 'cutscene',
    cameraShotId: 'arena_stage',
    eventId: 'drake_arena_interior',
    audioId: 'vo_m3a_drake_01',
    text: 'Meridian! You chanted my name for six years! Now I need you to listen!',
  },
  {
    id: 'm3a-intro-3',
    speaker: 'HALE',
    mode: 'comms',
    cameraShotId: 'arena_wide_trapped',
    eventId: 'drake_mic_blast',
    audioId: 'vo_m3a_hale_02',
    text: "He's not trying to hurt them. He just doesn't know how to be quiet.",
  },
];

export const MISSION3_PARTA_DRAKE_TAUNTS: DialogueScriptLine[] = [
  {
    id: 'm3a-taunt-1',
    speaker: 'DRAKE',
    mode: 'comms',
    commsDurationSec: 3.4,
    audioId: 'vo_m3a_drake_taunt_1',
    text: "Can't hear you, Meridian!",
  },
  {
    id: 'm3a-taunt-2',
    speaker: 'DRAKE',
    mode: 'comms',
    commsDurationSec: 3.8,
    audioId: 'vo_m3a_drake_taunt_2',
    text: 'Ladies and gentlemen... the replacement!',
  },
  {
    id: 'm3a-taunt-3',
    speaker: 'DRAKE',
    mode: 'comms',
    commsDurationSec: 3.5,
    audioId: 'vo_m3a_drake_taunt_3',
    text: 'This next one goes out to KILLA!',
  },
  {
    id: 'm3a-taunt-4',
    speaker: 'DRAKE',
    mode: 'comms',
    commsDurationSec: 3.8,
    audioId: 'vo_m3a_drake_taunt_4',
    text: "You want an encore? You're getting an encore!",
  },
];

export const MISSION3_PARTA_ENDING_LINES: DialogueScriptLine[] = [
  {
    id: 'm3a-end-1',
    speaker: 'DRAKE',
    mode: 'cutscene',
    cameraShotId: 'arena_end_drake',
    audioId: 'vo_m3a_drake_end_1',
    text: 'You emptied my show.',
  },
  {
    id: 'm3a-end-2',
    speaker: 'DRAKE',
    mode: 'cutscene',
    cameraShotId: 'arena_end_close',
    eventId: 'drake_ending_explode',
    audioId: 'vo_m3a_drake_end_2',
    text: 'Nobody empties my show.',
  },
];

export const MISSION3_PARTB_DEFEAT_LINES: DialogueScriptLine[] = [
  {
    id: 'm3b-defeat-1',
    speaker: 'DRAKE',
    mode: 'cutscene',
    cameraShotId: 'drake_kneel_close',
    eventId: 'drake_kneel',
    audioId: 'vo_m3b_drake_defeat_1',
    text: "Forty thousand people screamed my name. And they're gonna forget it. They're gonna scream yours now.",
  },
];

export const MISSION3_PARTB_SPARE_LINES: DialogueScriptLine[] = [
  {
    id: 'm3b-spare-1',
    speaker: 'DRAKE',
    mode: 'cutscene',
    cameraShotId: 'drake_spare_close',
    eventId: 'drake_spare_spark',
    audioId: 'vo_m3b_drake_spare_1',
    text: 'Guess I owe you an encore.',
  },
];

export const HIDEOUT_DRAKE_SPARED_LINES: DialogueScriptLine[] = [
  {
    id: 'hideout-drake-spared-1',
    speaker: 'DRAKE',
    mode: 'cutscene',
    cameraShotId: 'drake_train_close',
    audioId: 'vo_hideout_drake_1',
    text: "Doc says I can't talk for a week. Worst week of my life.",
  },
  {
    id: 'hideout-drake-spared-2',
    speaker: 'DRAKE',
    mode: 'cutscene',
    cameraShotId: 'drake_train_close',
    audioId: 'vo_hideout_drake_2',
    text: "Funny. First time in six years nobody's chanting my name. It's... quiet. I don't hate it.",
  },
  {
    id: 'hideout-drake-spared-3',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'hale_closeup',
    audioId: 'vo_hideout_hale_drake_ok',
    text: "He'll be okay. I think you might be too.",
  },
];

export const HIDEOUT_HALE_DRAKE_ABSORBED_LINES: DialogueScriptLine[] = [
  {
    id: 'hideout-hale-absorbed-1',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'hale_closeup',
    audioId: 'vo_hideout_hale_gone_1',
    text: "He's gone, isn't he.",
  },
  {
    id: 'hideout-hale-absorbed-2',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'hale_closeup',
    audioId: 'vo_hideout_hale_gone_2',
    text: "I'm not judging you. I just... I knew him.",
  },
];

export const MISSION4_PARTA_INTRO_LINES: DialogueScriptLine[] = [
  {
    id: 'm4a-intro-1',
    speaker: 'HALE',
    mode: 'comms',
    cameraShotId: 'maglev_wide',
    eventId: 'emily_vault_raid',
    audioId: 'vo_m4a_hale_01',
    text: "KILLA moves its most sensitive records through the maglev network in armored vault cars. Emily's hitting them. She's not after money.",
  },
  {
    id: 'm4a-intro-2',
    speaker: 'EMILY',
    mode: 'cutscene',
    cameraShotId: 'emily_closeup',
    eventId: 'emily_spot_phonix',
    audioId: 'vo_m4a_emily_01',
    text: 'Oh good. The new kid. Did KILLA send you to bring me home?',
  },
  {
    id: 'm4a-intro-3',
    speaker: 'PHONIX',
    mode: 'cutscene',
    cameraShotId: 'phonix_closeup',
    audioId: 'vo_m4a_phonix_01',
    text: 'I came to talk.',
  },
  {
    id: 'm4a-intro-4',
    speaker: 'EMILY',
    mode: 'cutscene',
    cameraShotId: 'emily_closeup',
    eventId: 'emily_blink_away',
    audioId: 'vo_m4a_emily_02',
    text: "Talking's boring. Catch me first.",
  },
];

export const MISSION4_PARTA_EMILY_TAUNTS: DialogueScriptLine[] = [
  {
    id: 'm4a-taunt-1',
    speaker: 'EMILY',
    mode: 'comms',
    commsDurationSec: 2.6,
    audioId: 'vo_m4a_emily_taunt_1',
    text: 'Too slow!',
  },
  {
    id: 'm4a-taunt-2',
    speaker: 'EMILY',
    mode: 'comms',
    commsDurationSec: 3.1,
    audioId: 'vo_m4a_emily_taunt_2',
    text: 'Over here. No, here.',
  },
  {
    id: 'm4a-taunt-3',
    speaker: 'EMILY',
    mode: 'comms',
    commsDurationSec: 3.0,
    audioId: 'vo_m4a_emily_taunt_3',
    text: 'Do you ever blink? I blink.',
  },
  {
    id: 'm4a-taunt-4',
    speaker: 'EMILY',
    mode: 'comms',
    commsDurationSec: 4.5,
    audioId: 'vo_m4a_emily_taunt_4',
    text: "You know these trains go anywhere in the city? Still never been anywhere I wanted to stay.",
  },
];

export const MISSION4_PARTA_FIRST_COUNTER_LINE: DialogueScriptLine = {
  id: 'm4a-counter-1',
  speaker: 'EMILY',
  mode: 'comms',
  commsDurationSec: 3.2,
  audioId: 'vo_m4a_emily_counter_1',
  text: 'Okay. Ow. That one was fair.',
};

export const MISSION4_PARTA_ENDING_LINES: DialogueScriptLine[] = [
  {
    id: 'm4a-end-1',
    speaker: 'EMILY',
    mode: 'cutscene',
    cameraShotId: 'vault_emily_back',
    eventId: 'emily_vault_reading',
    audioId: 'vo_m4a_emily_end_1',
    text: 'Not now. Not you.',
  },
];

export const MISSION4_PARTB_DEFEAT_LINE_1: DialogueScriptLine = {
  id: 'm4b-defeat-1',
  speaker: 'EMILY',
  mode: 'cutscene',
  cameraShotId: 'emily_rooftop_kneel',
  audioId: 'vo_m4b_emily_defeat_1',
  text: 'Read it. Go on.',
};

export const MISSION4_PARTB_DEFEAT_LINE_2: DialogueScriptLine = {
  id: 'm4b-defeat-2',
  speaker: 'EMILY',
  mode: 'cutscene',
  cameraShotId: 'emily_rooftop_close',
  audioId: 'vo_m4b_emily_defeat_2',
  text: "We weren't the first, Phonix. We were just the first ones who looked good on TV.",
};

export const MISSION4_PARTB_SPARE_LINES: DialogueScriptLine[] = [
  {
    id: 'm4b-spare-1',
    speaker: 'EMILY',
    mode: 'cutscene',
    cameraShotId: 'emily_spare_close',
    audioId: 'vo_m4b_emily_spare_1',
    text: "Don't make it weird.",
  },
];

export const HIDEOUT_EMILY_SPARED_BASE_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'hideout-emily-1',
    speaker: 'EMILY',
    mode: 'cutscene',
    cameraShotId: 'emily_hideout_close',
    audioId: 'vo_hideout_emily_1',
    text: "Nice place. Smells like a basement. Because it's a basement.",
  },
  {
    id: 'hideout-emily-2',
    speaker: 'EMILY',
    mode: 'cutscene',
    cameraShotId: 'emily_hideout_close',
    audioId: 'vo_hideout_emily_2',
    text: "D-12. That's all I am to them. A number with good lighting.",
  },
];

export const HIDEOUT_EMILY_DRAKE_MIME_LINE: DialogueScriptLine = {
  id: 'hideout-emily-drake-3',
  speaker: 'EMILY',
  mode: 'cutscene',
  cameraShotId: 'emily_hideout_close',
  audioId: 'vo_hideout_emily_3',
  text: "Drake keeps trying to write me a song. I can't stop him because he can't talk. It's all mime.",
};

export const HIDEOUT_HALE_EMILY_ABSORBED_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'hideout-hale-emily-abs-1',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'hale_closeup',
    audioId: 'vo_hideout_hale_emily_abs_1',
    text: 'She was looking for her file. For where she came from.',
  },
  {
    id: 'hideout-hale-emily-abs-2',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'hale_closeup',
    audioId: 'vo_hideout_hale_emily_abs_2',
    text: 'I could have just told her.',
  },
];

export const HIDEOUT_HALE_D12_LINE: DialogueScriptLine = {
  id: 'hideout-hale-d12',
  speaker: 'HALE',
  mode: 'cutscene',
  cameraShotId: 'hale_closeup',
  audioId: 'vo_hideout_hale_d12',
  text: 'D-12. I... I need some time before we talk about that.',
};

export const HIDEOUT_HALE_HOLLOW_FIRST_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'hideout-hale-hollow-1',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'hale_closeup',
    audioId: 'vo_hideout_hale_hollow_1',
    text: 'He had my voice. Everything I said to you, he heard first. Did he show you anything? In there?',
  },
  {
    id: 'hideout-hale-hollow-2',
    speaker: 'PHONIX',
    mode: 'cutscene',
    cameraShotId: 'phonix_closeup',
    audioId: 'vo_hideout_phonix_hollow_2',
    text: 'A birthday party. A mother. Tanks.',
  },
  {
    id: 'hideout-hale-hollow-3',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'hale_closeup',
    audioId: 'vo_hideout_hale_hollow_3',
    text: "...Not yet. Please. I'll tell you, I promise. Just not yet.",
  },
];

export const HIDEOUT_HALE_KAI_ABSORBED_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'hideout-hale-kai-abs-1',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'hale_closeup',
    audioId: 'vo_hideout_hale_kai_abs_1',
    text: 'He was the cleverest of them. He saw it before any of us did.',
  },
  {
    id: 'hideout-hale-kai-abs-2',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'hale_closeup',
    audioId: 'vo_hideout_hale_kai_abs_2',
    text: 'I wonder what he saw at the end.',
  },
];

export const HIDEOUT_KAI_SPARED_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'hideout-kai-1',
    speaker: 'KAI',
    mode: 'cutscene',
    cameraShotId: 'kai_hideout_close',
    audioId: 'vo_hideout_kai_1',
    text: "I owe Lena an apology. I don't know how to start that sentence.",
  },
  {
    id: 'hideout-kai-2',
    speaker: 'KAI',
    mode: 'cutscene',
    cameraShotId: 'kai_hideout_close',
    audioId: 'vo_hideout_kai_2',
    text: 'I stopped reading minds for a while. The silence takes some getting used to.',
  },
  {
    id: 'hideout-kai-3',
    speaker: 'KAI',
    mode: 'cutscene',
    cameraShotId: 'kai_hideout_close',
    audioId: 'vo_hideout_kai_3',
    text: "Those children in your head. Talk to them sometime. I think they're waiting.",
  },
];
