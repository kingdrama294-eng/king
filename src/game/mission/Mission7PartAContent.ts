import { DialogueScriptLine } from './DialogueTypes';
import { DialogueChoiceState, DialogueTone } from '../types';

export interface VaultAudioLogDef {
  id: string;
  code: string;
  title: string;
  sublevel: number;
  locationHint: string;
  body: string;
  haleReaction?: string;
}

export const VAULT_SUBLEVEL_LABELS: Record<number, { code: string; title: string; decayed: boolean }> = {
  [-10]: { code: 'SUBLEVEL -10', title: 'FREIGHT ENTRY & ARCHIVE', decayed: false },
  [-11]: { code: 'SUBLEVEL -11', title: 'SECURITY CHECKPOINT', decayed: false },
  [-12]: { code: 'SUBLEVEL -12', title: 'OBSERVATION CORRIDOR', decayed: false },
  [-13]: { code: 'SUBLEVEL -13', title: 'SURGICAL LAB', decayed: false },
  [-14]: { code: 'SUBLEVEL -14', title: 'NURSERY OBSERVATION', decayed: false },
  [-15]: { code: 'SUBLEVEL -15', title: 'ATRIUM SHAFT & LOWER TRANSIT', decayed: true },
  [-16]: { code: 'SUBLEVEL -16', title: 'SCRATCHED CONTAINMENT', decayed: true },
  [-17]: { code: 'SUBLEVEL -17', title: 'FLOODED SERVER ROOM', decayed: true },
  [-18]: { code: 'SUBLEVEL -18', title: 'COLD STORAGE BAY', decayed: true },
  [-19]: { code: 'SUBLEVEL -19', title: 'COLLAPSED CORRIDOR', decayed: true },
  [-20]: { code: 'SUBLEVEL -20', title: 'DEEP ELEVATOR LIFT', decayed: true },
};

export const VAULT_LOW_CEILING_MESSAGE = 'Low ceilings. Flight disabled.';
export const VAULT_PUPPET_FIRE_LINE: DialogueScriptLine = {
  id: 'm7a_puppet_fire_discard',
  speaker: 'PHONIX',
  mode: 'comms',
  commsDurationSec: 4.5,
  text: "That's not how you help someone who's hurting.",
};

export const VAULT_FIRST_CALM_HALE_LINE: DialogueScriptLine = {
  id: 'm7a_hale_first_calm',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 4.5,
  text: 'Phonix... that was kind.',
};

export const VAULT_ENTRY_COMMS_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'm7a_entry_1',
    speaker: 'HALE',
    mode: 'comms',
    commsDurationSec: 5.5,
    text: "Sublevels ten through thirty. They were sealed before I was hired. I've only seen the blueprints.",
  },
  {
    id: 'm7a_entry_2',
    speaker: 'HALE',
    mode: 'comms',
    commsDurationSec: 4.2,
    text: "Phonix... I'm sorry. For all of it.",
  },
];

export const VAULT_FIRST_ENCOUNTER_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'm7a_first_disc_1',
    speaker: 'HALE',
    mode: 'comms',
    commsDurationSec: 4.4,
    text: "Wait. Don't move. Something is in the corridor.",
  },
  {
    id: 'm7a_first_disc_2',
    speaker: 'HALE',
    mode: 'comms',
    commsDurationSec: 4.8,
    text: "Hold still. It hasn't noticed you. Those are the ones they locked down here.",
  },
];

export const VAULT_STEALTH_HINT_LINE: DialogueScriptLine = {
  id: 'm7a_stealth_hint',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 5.2,
  text: 'Crouch with C to stay quiet. Press V for Heat Sight, or toss cans and tools to draw them off.',
};

export const VAULT_ATRIUM_FLIGHT_LINE: DialogueScriptLine = {
  id: 'm7a_atrium_flight',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 4.5,
  text: "Open shaft ahead. You've got clearance to fly here—watch the lower power conduits.",
};

export const VAULT_FROSTED_HAND_CAPTION = 'Something dragged its hand down the inside of the glass.';
export const VAULT_ARENA_SCRATCH_CAPTION = 'ARENA QUARTER SERVICE — Sealed from this side. Matches the arena shaft marks.';
export const VAULT_D00_CRADLE_CAPTION = 'Cryo Cradle D-00 — Empty. Frost cleared from the inside by a hand.';

export const VAULT_OBSERVATION_INTRO_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'm7a_obs_1',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'obs_window',
    text: 'This was the early nursery window. Sublevel -14.',
  },
  {
    id: 'm7a_obs_2',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'obs_drawing',
    text: "There's a drawing taped to the glass. Signed D-12. A girl, a house... and a woman in a white coat.",
  },
];

export const VAULT_OBSERVATION_CHOICE: DialogueChoiceState = {
  id: 'm7a_observation_room_d12',
  promptSpeaker: 'PHONIX',
  promptLabel: 'PHONIX · Sublevel -14 Observation Window',
  options: [
    {
      tone: 'spark',
      label: 'SPARK',
      text: 'Someone loved them. Someone tried.',
    },
    {
      tone: 'ash',
      label: 'ASH',
      text: 'Nice daycare.',
    },
    {
      tone: 'flame',
      label: 'FLAME',
      text: 'They kept children down here.',
    },
  ],
};

export const VAULT_OBSERVATION_RESPONSE_LINES: Record<DialogueTone, readonly DialogueScriptLine[]> = {
  spark: [
    {
      id: 'm7a_obs_spark_p',
      speaker: 'PHONIX',
      mode: 'cutscene',
      text: 'Someone loved them. Someone tried.',
    },
    {
      id: 'm7a_obs_spark_h',
      speaker: 'HALE',
      mode: 'cutscene',
      text: '...I did. And I still let it happen.',
    },
  ],
  ash: [
    {
      id: 'm7a_obs_ash_p',
      speaker: 'PHONIX',
      mode: 'cutscene',
      text: 'Nice daycare.',
    },
    {
      id: 'm7a_obs_ash_h',
      speaker: 'HALE',
      mode: 'cutscene',
      text: "Don't. Please.",
    },
  ],
  flame: [
    {
      id: 'm7a_obs_flame_p',
      speaker: 'PHONIX',
      mode: 'cutscene',
      text: 'They kept children down here.',
    },
    {
      id: 'm7a_obs_flame_h',
      speaker: 'HALE',
      mode: 'cutscene',
      text: 'Yes.',
    },
  ],
};

export const VAULT_AUDIO_LOGS: readonly VaultAudioLogDef[] = [
  {
    id: 'genesis_log_01',
    code: 'GEN-LOG-01',
    title: 'Subject D-01 Observation',
    sublevel: -12,
    locationHint: 'Sublevel -12 · Dusty Lab Corridor',
    body: 'Subject D-01 has stopped responding to stimulus. I am recording his behaviour anyway. Observation costs nothing.',
    haleReaction: '...I never read the early baseline files.',
  },
  {
    id: 'genesis_log_02',
    code: 'GEN-LOG-02',
    title: 'Dr. Hale Request',
    sublevel: -13,
    locationHint: 'Sublevel -13 · Old Surgical Lab',
    body: 'Dr. Hale asked me to stop the trials. I have noted her concern. I have also noted that she did not ask me to delete the data.',
    haleReaction: "I told myself it was safer in the archive. I was wrong.",
  },
  {
    id: 'genesis_log_03',
    code: 'GEN-LOG-03',
    title: 'Diagnostic Pain Metric',
    sublevel: -14,
    locationHint: 'Sublevel -14 · Observation Room Desk',
    body: 'Subjects D-04 through D-09 are in pain. Pain is useful. It tells me which designs are failing.',
  },
  {
    id: 'genesis_log_04',
    code: 'GEN-LOG-04',
    title: 'Beyond Protectors',
    sublevel: -16,
    locationHint: 'Sublevel -16 · Scratched Side Alcove',
    body: 'I have been asked to build protectors. I will. But I find I am curious what else the genome could hold.',
    haleReaction: 'Curious. That word never should have been in its code.',
  },
  {
    id: 'genesis_log_05',
    code: 'GEN-LOG-05',
    title: 'Subject D-12 Humming',
    sublevel: -17,
    locationHint: 'Sublevel -17 · Flooded Server Room',
    body: 'Subject D-12 hums when she is alone. The sound has no effect on any metric. I have not removed it.',
    haleReaction: '...Emily still hums that same note when she thinks nobody hears.',
  },
  {
    id: 'genesis_log_06',
    code: 'GEN-LOG-06',
    title: 'Executive Oversight',
    sublevel: -19,
    locationHint: 'Sublevel -19 · Collapsed Corridor Bay',
    body: 'Mr. Voss believes he is directing the program. I have decided to let him.',
    haleReaction: 'Phonix... the signal is tearing up down there. Turn back when you—',
  },
];

export const VAULT_ELEVATOR_ENDING_LINE: DialogueScriptLine = {
  id: 'm7a_sub20_end',
  speaker: 'HALE',
  mode: 'comms',
  commsDurationSec: 4.5,
  text: "Phonix... can you hear... below -20... I can't...",
};
