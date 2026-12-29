import * as THREE from 'three';
import { DialogueLineState, DialogueMode, DialogueSpeaker } from '../types';

export interface SpeakerVisualConfig {
  id: DialogueSpeaker;
  displayName: string;
  roleTitle: string;
  colorHex: string;
  bgTint: string;
  borderTint: string;
}

export const SPEAKER_CONFIG: Record<DialogueSpeaker, SpeakerVisualConfig> = {
  GENESIS: {
    id: 'GENESIS',
    displayName: 'GENESIS',
    roleTitle: 'KILLA Neural Core',
    colorHex: '#d6eaff',
    bgTint: 'rgba(214, 234, 255, 0.14)',
    borderTint: 'rgba(214, 234, 255, 0.55)',
  },
  VOSS: {
    id: 'VOSS',
    displayName: 'VOSS',
    roleTitle: 'Director · KILLA Inc.',
    colorHex: '#ff2446',
    bgTint: 'rgba(255, 36, 70, 0.16)',
    borderTint: 'rgba(255, 36, 70, 0.62)',
  },
  HALE: {
    id: 'HALE',
    displayName: 'HALE',
    roleTitle: 'Dr. Lena Hale · Comms',
    colorHex: '#4ade80',
    bgTint: 'rgba(74, 222, 128, 0.15)',
    borderTint: 'rgba(74, 222, 128, 0.58)',
  },
  KAI: {
    id: 'KAI',
    displayName: 'KAI',
    roleTitle: 'Neural Intrusion',
    colorHex: '#a855f7',
    bgTint: 'rgba(168, 85, 247, 0.17)',
    borderTint: 'rgba(168, 85, 247, 0.62)',
  },
  BRIAN: {
    id: 'BRIAN',
    displayName: 'BRIAN',
    roleTitle: 'Field Ally',
    colorHex: '#facc15',
    bgTint: 'rgba(250, 204, 21, 0.15)',
    borderTint: 'rgba(250, 204, 21, 0.58)',
  },
  MARK: {
    id: 'MARK',
    displayName: 'MARK',
    roleTitle: 'Vanguard · Prototype 01',
    colorHex: '#38bdf8',
    bgTint: 'rgba(56, 189, 248, 0.16)',
    borderTint: 'rgba(56, 189, 248, 0.62)',
  },
  EMILY: {
    id: 'EMILY',
    displayName: 'EMILY',
    roleTitle: 'Blink · Prototype 04',
    colorHex: '#14b8a6',
    bgTint: 'rgba(20, 184, 166, 0.18)',
    borderTint: 'rgba(20, 184, 166, 0.68)',
  },
  DRAKE: {
    id: 'DRAKE',
    displayName: 'DRAKE',
    roleTitle: 'Dead Air · Acoustic Striker',
    colorHex: '#e0f2fe',
    bgTint: 'rgba(224, 242, 254, 0.16)',
    borderTint: 'rgba(186, 230, 253, 0.72)',
  },
  ANCHOR: {
    id: 'ANCHOR',
    displayName: 'NEWS DESK',
    roleTitle: 'Meridian Evening Report',
    colorHex: '#60a5fa',
    bgTint: 'rgba(96, 165, 250, 0.16)',
    borderTint: 'rgba(96, 165, 250, 0.64)',
  },
  PHONIX: {
    id: 'PHONIX',
    displayName: 'PHONIX',
    roleTitle: 'Subject 07',
    colorHex: '#ff7b00',
    bgTint: 'rgba(255, 123, 0, 0.16)',
    borderTint: 'rgba(255, 123, 0, 0.64)',
  },
  ROSA: {
    id: 'ROSA',
    displayName: 'ROSA',
    roleTitle: 'Subject D-03',
    colorHex: '#fde68a',
    bgTint: 'rgba(253, 230, 138, 0.14)',
    borderTint: 'rgba(253, 230, 138, 0.56)',
  },
  HOLLOW: {
    id: 'HOLLOW',
    displayName: 'HOLLOW',
    roleTitle: 'Discard Zero · D-00',
    colorHex: '#fb923c',
    bgTint: 'rgba(251, 146, 60, 0.16)',
    borderTint: 'rgba(251, 146, 60, 0.62)',
  },
};

export interface CutsceneCameraShot {
  id: string;
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov?: number;
}

export type DialogueEventId =
  | 'tank_intro'
  | 'voss_appear'
  | 'hale_protest'
  | 'voss_fade'
  | 'kai_speak'
  | 'brian_enter'
  | 'brian_take_keycard'
  | 'brian_vanish'
  | 'mark_crash_in'
  | 'mark_overpower'
  | 'mark_window_burst'
  | 'emily_interrupt'
  | 'mark_stunned'
  | 'voss_office'
  | 'hale_hideout_turn'
  | 'drake_arena_exterior'
  | 'drake_arena_interior'
  | 'drake_mic_blast'
  | 'drake_ending_explode'
  | 'drake_kneel'
  | 'drake_spare_spark'
  | 'drake_absorb_ash'
  | 'emily_vault_raid'
  | 'emily_spot_phonix'
  | 'emily_blink_away'
  | 'emily_vault_reading'
  | 'emily_vault_explode';

export interface DialogueScriptLine {
  id: string;
  speaker: DialogueSpeaker;
  text: string;
  mode: DialogueMode;
  cameraShotId?: string;
  eventId?: DialogueEventId;
  /** Optional auto-advance duration (for comms lines, or 0 for manual click/Enter) */
  commsDurationSec?: number;
  /** Expandable audio hooks for future voiceover integration */
  audioId?: string;
  voiceClipUrl?: string;
}

/**
 * Expandable audio bridge interface so full voice tracks can be plugged
 * in cleanly later without touching DialogueOverlay or mission scripts.
 */
export interface DialogueAudioAdapter {
  playLine: (line: DialogueLineState) => void;
  stopLine: () => void;
}

export function toDialogueLineState(line: DialogueScriptLine): DialogueLineState {
  const cfg = SPEAKER_CONFIG[line.speaker];
  return {
    id: line.id,
    speaker: line.speaker,
    speakerLabel: cfg.displayName,
    colorHex: cfg.colorHex,
    text: line.text,
    mode: line.mode,
    audioId: line.audioId,
    voiceClipUrl: line.voiceClipUrl,
  };
}
