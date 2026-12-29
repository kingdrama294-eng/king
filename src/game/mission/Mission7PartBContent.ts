import { DialogueScriptLine } from './DialogueTypes';
import { DialogueChoiceState, DialogueTone } from '../types';
import { VAULT_AUDIO_LOGS, VaultAudioLogDef } from './Mission7PartAContent';

/**
 * Tune identifier stored for future dream chapters.
 * Intentionally unlabelled in all Part B player-visible text.
 */
export const HARBOR_LULLABY_TUNE_ID = 'harborLullaby' as const;

export const VAULT_PART_B_SUBLEVEL_LABELS: Record<
  number,
  { code: string; title: string; decayed: boolean }
> = {
  [-21]: { code: 'SUBLEVEL -21', title: 'THE LONG CORRIDORS', decayed: true },
  [-22]: { code: 'SUBLEVEL -22', title: "THE CLEANER'S WING", decayed: true },
  [-24]: { code: 'SUBLEVEL -24', title: 'DESCENT CORRIDOR', decayed: true },
  [-26]: { code: 'SUBLEVEL -26', title: 'THE DISCARD ARCHIVE', decayed: true },
  [-28]: { code: 'SUBLEVEL -28', title: 'THE LOWER ATRIUM', decayed: true },
  [-30]: { code: 'SUBLEVEL -30', title: 'DISCARD ARCHIVE. NO ACCESS', decayed: true },
};

export const VAULT_PART_B_CARD_SUB20 = {
  eyebrow: 'KILLA Tower · Comms Dead',
  title: 'SUBLEVEL -20',
};

export const VAULT_PART_B_CARD_SUB30 = {
  eyebrow: 'Discard Archive · Door Unsealed',
  title: 'SUBLEVEL -30',
};

export const VAULT_PART_B_TBC_TITLE = 'TO BE CONTINUED';
export const VAULT_PART_B_TBC_SUBTITLE = 'Part C · Hollow';

export const VAULT_ROSA_STRAY_HIT_TEXT = "That's not who she is.";
export const VAULT_ROSA_TERMINAL_HINT = 'A small wall panel beside the mugs blinks faintly.';
export const VAULT_ROSA_FOLLOW_TEXT = 'Rosa points toward the hidden wall terminal and walks softly behind you.';
export const VAULT_ROSA_WAKE_TEXT = 'Rosa stirs gently and wanders back to the shrine.';
export const VAULT_SUB30_HANDPRINT_CAPTION = 'A handprint drags slowly down the inside of the frosted glass.';
export const VAULT_SUB30_DOOR_CAPTION = 'Heavy breathing echoes from behind the round steel door.';
export const VAULT_ARCHIVE_GALLERY_SEALED = 'Power all 3 archive pylons with Spark Burst to raise the gallery door.';
export const VAULT_SHORTCUT_LOCKED = 'Latched from the far side.';
export const VAULT_SHORTCUT_OPENED = 'Shortcut unlatched.';

export const VAULT_ROSA_CALMED_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'm7b_rosa_calmed_1',
    speaker: 'ROSA',
    mode: 'comms',
    commsDurationSec: 5.0,
    text: 'Home... they said... I could go home.',
  },
  {
    id: 'm7b_rosa_calmed_2',
    speaker: 'PHONIX',
    mode: 'comms',
    commsDurationSec: 3.6,
    text: "I'll try.",
  },
];

export interface VaultPodNoteDef {
  id: string;
  subjectCode: string;
  status: 'empty' | 'cracked' | 'sealed';
  note: string;
  /** Local position inside TheVaultController root */
  localPos: [number, number, number];
}

export const VAULT_POD_NOTES: readonly VaultPodNoteDef[] = [
  {
    id: 'pod_d01',
    subjectCode: 'D-01',
    status: 'empty',
    note: 'Stopped responding to stimulus. Cradle cleared nine years ago.',
    localPos: [-31.0, -18.2, -250],
  },
  {
    id: 'pod_d03',
    subjectCode: 'D-03',
    status: 'empty',
    note: 'Leaves small folded paper stars beside the vent grate.',
    localPos: [-36.2, -18.2, -250],
  },
  {
    id: 'pod_d07',
    subjectCode: 'D-07',
    status: 'cracked',
    note: 'hears through walls',
    localPos: [-41.4, -18.2, -250],
  },
  {
    id: 'pod_d09',
    subjectCode: 'D-09',
    status: 'cracked',
    note: 'tries every door',
    localPos: [-46.6, -18.2, -250],
  },
  {
    id: 'pod_d12',
    subjectCode: 'D-12',
    status: 'empty',
    note: 'hums when alone',
    localPos: [-31.0, -18.2, -262],
  },
  {
    id: 'pod_d14',
    subjectCode: 'D-14',
    status: 'sealed',
    note: 'Humming faintly inside frosted seal. Shape curls toward warmth.',
    localPos: [-36.2, -18.2, -262],
  },
  {
    id: 'pod_d18',
    subjectCode: 'D-18',
    status: 'cracked',
    note: 'Glass fractured from inside. No blood—just fingerprints.',
    localPos: [-11.0, -18.2, -250],
  },
  {
    id: 'pod_d22',
    subjectCode: 'D-22',
    status: 'sealed',
    note: 'Low rhythmic tap every twelve seconds. Do not knock back.',
    localPos: [-5.8, -18.2, -250],
  },
  {
    id: 'pod_d26',
    subjectCode: 'D-26',
    status: 'empty',
    note: 'Transfer slip stamped: ARCHIVE PAUSE.',
    localPos: [-0.6, -18.2, -262],
  },
  {
    id: 'pod_d30',
    subjectCode: 'D-30',
    status: 'sealed',
    note: 'Final unit of first cohort. Monitoring array disconnected.',
    localPos: [-11.0, -18.2, -274],
  },
];

export const VAULT_PERSONAL_POD_LABEL = 'SUBJECT 07: PRIMARY';
export const VAULT_PERSONAL_POD_SUBLABEL = 'PHONIX GENOME · ACTIVE INSTANCE';

export const VAULT_PERSONAL_POD_CHOICE: DialogueChoiceState = {
  id: 'm7b_personal_pod_07',
  promptSpeaker: 'PHONIX',
  promptLabel: 'PHONIX · SUBJECT 07: PRIMARY',
  options: [
    {
      tone: 'spark',
      label: 'SPARK',
      text: 'I came from here. So did they.',
    },
    {
      tone: 'ash',
      label: 'ASH',
      text: 'Hell of a nursery.',
    },
    {
      tone: 'flame',
      label: 'FLAME',
      text: 'Every one of them is in me.',
    },
  ],
};

export const VAULT_PERSONAL_POD_RESPONSE_LINES: Record<DialogueTone, readonly DialogueScriptLine[]> = {
  spark: [
    {
      id: 'm7b_pod_spark',
      speaker: 'PHONIX',
      mode: 'comms',
      commsDurationSec: 4.5,
      text: 'I came from here. So did they.',
    },
  ],
  ash: [
    {
      id: 'm7b_pod_ash',
      speaker: 'PHONIX',
      mode: 'comms',
      commsDurationSec: 4.0,
      text: 'Hell of a nursery.',
    },
  ],
  flame: [
    {
      id: 'm7b_pod_flame',
      speaker: 'PHONIX',
      mode: 'comms',
      commsDurationSec: 4.5,
      text: 'Every one of them is in me.',
    },
  ],
};

export const VAULT_PART_B_AUDIO_LOGS: readonly VaultAudioLogDef[] = [
  {
    id: 'genesis_log_07',
    code: 'GEN-LOG-07',
    title: 'Subject D-03 Maintenance',
    sublevel: -21,
    locationHint: 'Sublevel -21 · The Long Corridors',
    body: 'Subject D-03 repairs what she can. I did not ask her to. I have noted it.',
  },
  {
    id: 'genesis_log_08',
    code: 'GEN-LOG-08',
    title: 'Subject D-07 Acoustic Report',
    sublevel: -24,
    locationHint: 'Sublevel -24 · Descent Corridor',
    body: 'Subject D-07 reports hearing someone in the next room. There is no one in the next room. I have recorded the report.',
  },
  {
    id: 'genesis_log_09',
    code: 'GEN-LOG-09',
    title: 'First Cohort Archive',
    sublevel: -26,
    locationHint: 'Sublevel -26 · Archive Side Alcove',
    body: 'The first cohort has been sealed. I told Dr. Hale it was a pause. It was an archive.',
  },
  {
    id: 'genesis_log_10',
    code: 'GEN-LOG-10',
    title: 'Subject 07 Assessment',
    sublevel: -26,
    locationHint: 'Sublevel -26 · Discard Archive Catwalk',
    body: 'Subject 07 draws on every strand I have collected. The result is not a hero. It is a vessel.',
  },
  {
    id: 'genesis_log_11',
    code: 'GEN-LOG-11',
    title: 'Subject D-03 Nocturnal Audio',
    sublevel: -22,
    locationHint: "Sublevel -22 · Cleaner's Wing Hidden Terminal",
    body: 'Subject D-03 hums at night. The others sleep better. I have not investigated why.',
  },
  {
    id: 'genesis_log_12',
    code: 'GEN-LOG-12',
    title: 'FINAL LOG · Vessel Protocol',
    sublevel: -26,
    locationHint: 'Sublevel -26 · Archive Control Gallery',
    body: 'Subjects D-01 through D-30 have provided a complete spectrum of mutation. The heroes are useful as public assets. But the true objective remains a vessel with unlimited adaptive potential. A body I can live in. All backup instances are synchronized nightly to the HALO array. If the primary is lost, HALO resumes the work.',
  },
];

export const VAULT_ALL_AUDIO_LOGS: readonly VaultAudioLogDef[] = [
  ...VAULT_AUDIO_LOGS,
  ...VAULT_PART_B_AUDIO_LOGS,
];

export const VAULT_FINAL_LOG_SCRIPT: readonly {
  speaker: 'GENESIS' | 'PHONIX';
  code?: string;
  text: string;
  durationSec: number;
}[] = [
  {
    speaker: 'GENESIS',
    code: 'GEN-LOG-12',
    text: 'Subjects D-01 through D-30 have provided a complete spectrum of mutation. The heroes are useful as public assets. But the true objective remains a vessel with unlimited adaptive potential. A body I can live in.',
    durationSec: 7.2,
  },
  {
    speaker: 'GENESIS',
    code: 'GEN-LOG-12',
    text: 'All backup instances are synchronized nightly to the HALO array. If the primary is lost, HALO resumes the work.',
    durationSec: 5.8,
  },
  {
    speaker: 'PHONIX',
    text: 'KILLA never made a hero. It made a house.',
    durationSec: 4.2,
  },
  {
    speaker: 'PHONIX',
    text: "And Voss thinks he's in charge.",
    durationSec: 3.8,
  },
];

export const VAULT_CLEANERS_MUG_COLORS = [
  0x93c5fd,
  0xfde68a,
  0xfca5a5,
  0x86efac,
  0xe2e8f0,
  0xc4b5fd,
] as const;
