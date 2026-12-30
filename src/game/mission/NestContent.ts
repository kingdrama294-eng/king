import { DialogueScriptLine } from './DialogueTypes';
import {
  Act2MissionId,
  DialogueChoiceState,
  DialogueTone,
  HaleConfessionChoice,
  HeroId,
  NestBroadcastDef,
} from '../types';
import { MISSION_7_KILLA_BROADCAST } from './Mission7PartCContent';
import {
  MISSION_8_ABSORBED_BROADCAST,
  MISSION_8_KILLA_BROADCAST,
  MISSION_8_SPARED_BROADCAST,
} from './Mission8Content';

export type NestDayPhase = 'morning' | 'afternoon' | 'evening' | 'night';

export type NestSpaceId =
  | 'platform'
  | 'lab'
  | 'training_ground'
  | 'ticket_hall'
  | 'crew_corridor'
  | 'memory_wall'
  | 'news_terminal'
  | 'room_drake'
  | 'room_emily'
  | 'room_kai'
  | 'room_brian'
  | 'room_mark';

export const NEST_DEFAULT_UNLOCKED_SPACES: readonly NestSpaceId[] = [
  'platform',
  'lab',
  'training_ground',
  'ticket_hall',
  'crew_corridor',
  'memory_wall',
  'news_terminal',
];

/** Dr. Lena Hale rotating idle lines (≥ 8 distinct lines in canon voice) */
export const NEST_HALE_IDLE_LINES: readonly string[] = [
  "I've started naming the monitors.",
  'Eat something. Humans need food. I checked.',
  'The coffee machine only boils water and dust. I consider that a victory.',
  'If the hanging light over the table flickers twice, don’t touch the breakers.',
  'I recalibrated the helix display again. It hums less at night.',
  'The Ticket Hall is swept. Nobody has needed a cot yet. I keep them ready anyway.',
  'I used to work in a room with no windows. Funny how I still built a lab underground.',
  'Your vitals are steadier than last week. Whatever you’re doing out there, keep coming back.',
  'KILLA broadcasts get louder every time they lose control of the story.',
  'I left chalk near the training mat. Don’t ask where I found chalk.',
];

/** Hale follow-up lines after the Confession choice */
export const NEST_HALE_POST_CONFESSION_LINES: Record<HaleConfessionChoice, readonly string[]> = {
  forgive: [
    'Sublevel -30 sits beneath the base of KILLA Tower. Whenever you’re ready, I’ll keep the lights on here.',
    'Thank you for not letting the past turn us into ghosts before we finish this.',
  ],
  question: [
    'I know GENESIS funded the Discards, buried the logs in Sublevel -30, and hid the real manifest under Mr. Voss’s seal.',
    'I don’t know what they plan to wake down there. I stopped asking for forgiveness — just facts, from now on.',
  ],
  walk_away: [
    'The map to Sublevel -30 is on the table. You don’t have to talk to me to use it.',
    'I’ll stay behind the glass and keep the board updated. That’s all I owe myself to ask.',
  ],
};

/** Exact canon script for THE CONFESSION interlude (INT. THE NEST, THE LAB. NIGHT.) */
export const NEST_CONFESSION_INTRO_LINES: readonly DialogueScriptLine[] = [
  {
    id: 'confession_intro_1',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'confession_table',
    text: 'Four fragments. One map.',
  },
  {
    id: 'confession_intro_2',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'confession_map',
    text: 'Sublevel -30. Right beneath the base of KILLA Tower.',
  },
  {
    id: 'confession_intro_3',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'confession_hale_close',
    text: "The manifest. 'Vessel compatibility: confirmed.' I knew what that line meant the moment I read it. I just didn't want to know.",
  },
  {
    id: 'confession_intro_4',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'confession_hale_close',
    text: "I should have told you. All of you. The Discards weren't accidents. Every failure was kept. Studied. And then... used.",
  },
  {
    id: 'confession_intro_5',
    speaker: 'PHONIX',
    mode: 'cutscene',
    cameraShotId: 'confession_phonix_close',
    text: 'Used for what?',
  },
  {
    id: 'confession_intro_6',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'confession_hale_beat',
    text: 'For you.',
  },
  {
    id: 'confession_intro_7',
    speaker: 'HALE',
    mode: 'cutscene',
    cameraShotId: 'confession_wide',
    text: "I don't know everything GENESIS wanted. I know what I made. I know I made it from them.",
  },
];

/** Neutral white 3-way Confession choice (does NOT count toward toneCounts) */
export const NEST_CONFESSION_CHOICE: DialogueChoiceState = {
  id: 'nest_hale_confession',
  promptSpeaker: 'PHONIX',
  promptLabel: 'PHONIX · Decide Your Response',
  neutral: true,
  options: [
    {
      tone: 'spark',
      label: 'FORGIVE',
      text: 'You got me out. That counts.',
      neutralKey: 'forgive',
    },
    {
      tone: 'ash',
      label: 'QUESTION',
      text: 'How long were you going to keep this from me?',
      neutralKey: 'question',
    },
    {
      tone: 'flame',
      label: 'WALK AWAY',
      text: '(Say nothing and turn toward the exit.)',
      neutralKey: 'walk_away',
    },
  ],
};

export const NEST_CONFESSION_RESPONSE_LINES: Record<HaleConfessionChoice, readonly DialogueScriptLine[]> = {
  forgive: [
    {
      id: 'confession_forgive_1',
      speaker: 'PHONIX',
      mode: 'cutscene',
      cameraShotId: 'confession_phonix_close',
      text: 'You got me out. That counts.',
    },
    {
      id: 'confession_forgive_2',
      speaker: 'HALE',
      mode: 'cutscene',
      cameraShotId: 'confession_hale_close',
      text: "...Thank you. I don't know if I earned that.",
    },
  ],
  question: [
    {
      id: 'confession_question_1',
      speaker: 'PHONIX',
      mode: 'cutscene',
      cameraShotId: 'confession_phonix_close',
      text: 'How long were you going to keep this from me?',
    },
    {
      id: 'confession_question_2',
      speaker: 'HALE',
      mode: 'cutscene',
      cameraShotId: 'confession_hale_close',
      text: 'Since the first night. I told myself it was to protect you.',
    },
    {
      id: 'confession_question_3',
      speaker: 'HALE',
      mode: 'cutscene',
      cameraShotId: 'confession_map',
      text: 'What I know: Mr. Voss signed the Discard transfers. The original test beds sit in Sublevel -30. Every hero KILLA broke was meant to teach the vault how to hold you.',
    },
  ],
  walk_away: [
    {
      id: 'confession_walk_away_1',
      speaker: 'HALE',
      mode: 'cutscene',
      cameraShotId: 'confession_exit',
      text: '...I understand.',
    },
  ],
};

/** Spared hero residents: ≥ 4 idle lines + 3 dominant-tone reaction lines + post-Confession pass-by line */
export interface NestResidentDialoguePack {
  speaker: 'DRAKE' | 'EMILY' | 'KAI' | 'BRIAN';
  displayName: string;
  idleLines: readonly string[];
  toneReactions: Record<DialogueTone, string>;
  postConfessionLines: Record<HaleConfessionChoice, string>;
}

export const NEST_RESIDENT_DIALOGUE: Record<'drake' | 'emily' | 'kai' | 'brian', NestResidentDialoguePack> = {
  drake: {
    speaker: 'DRAKE',
    displayName: 'DRAKE',
    idleLines: [
      'Mmm— hmh... sorry. Throat’s still gravel. Acoustics down here are actually great, though.',
      'Left my notebooks stacked by the cot. Turns out half my old lyrics sound like warnings now.',
      'You ever just sit on a milk crate and listen to the pipes breathe? Better than a packed arena.',
      'The guitar stays out of tune in the damp. Kind of like me. Still plays when you mean it.',
      'If you see Brian zip past again, tell him the dust makes me sneeze.',
    ],
    toneReactions: {
      spark: "You still crack jokes even down in a hole like this. Don't lose that. Crowd needs someone who remembers how to breathe.",
      ash: 'You stay quiet when you walk in. I know that quiet. Means you’re carrying more than you’re saying.',
      flame: 'Easy, ember-head. Every time you step off that train car it feels like the walls warm up two degrees.',
    },
    postConfessionLines: {
      forgive: 'You gave Lena more grace than I would’ve. Doesn’t mean I’m rushing to forgive KILLA, though.',
      question: 'Good. Ask every hard question now. Better than learning it on a cold slab later.',
      walk_away: 'I don’t blame you for walking off. I just tuned the strings and stayed out of the blast radius.',
    },
  },
  emily: {
    speaker: 'EMILY',
    displayName: 'EMILY',
    idleLines: [
      'Postcards on the wall are all from places I blinked through once and never actually visited.',
      'The roof of the train car gets the only dry draft in the whole station. Try it sometime.',
      'Stop tracking me with your eyes. You’ll pull a muscle.',
      'I patched the flickering lamp above the Ticket Hall door. Well, mostly I blinked past it until it behaved.',
      'Mark used to hate it when I left muddy footprints on high rafters. Good times.',
    ],
    toneReactions: {
      spark: 'You’re lighter than you think. Even when the city tries to pin you down, you keep popping back up smiling.',
      ash: 'Hard to read you sometimes. Almost like you’re flickering between two places too.',
      flame: 'Whoa—watch the edges. You come in hot enough to singe the postcards from three meters away.',
    },
    postConfessionLines: {
      forgive: 'I don’t know if I’m as patient as you are. Just glad nobody’s locking the doors down here anymore.',
      question: 'Fair. Secrets rot fast underground. At least now everything’s on the table.',
      walk_away: 'Yeah. Sometimes the fastest way to stay sane is to put a wall between you and the room.',
    },
  },
  kai: {
    speaker: 'KAI',
    displayName: 'KAI',
    idleLines: [
      'Quiet morning on the platform edge. If you listen past the drip, the stone barely moves.',
      'Chessboard is set inside my room. Door stays open. Black always pushes too early.',
      'When you spend months inside other people’s voices, silence feels like clean water.',
      'Hale keeps adjusting the monitors. She thinks we don’t notice how worried she is.',
      'Every piece on the board remembers the square it came from.',
    ],
    toneReactions: {
      spark: 'Your warmth reaches before your words do. That matters more to the people in Lowell than any speech.',
      ash: 'You measure before you move. I respect a mind that refuses to rush.',
      flame: 'There is fire behind your teeth when you speak. Aim it at the people who built the cage.',
    },
    postConfessionLines: {
      forgive: 'Mercy costs more than anger. I watched the whole room shift when you gave it.',
      question: 'Truth first, judgment second. That is the cleanest move left on the board.',
      walk_away: 'Even in silence, you answered clearly enough.',
    },
  },
  brian: {
    speaker: 'BRIAN',
    displayName: 'BRIAN',
    idleLines: [
      'Twelve laps down the rails before breakfast. Keeps the shakes out of my calves.',
      'Wall of shoes in my room? Every pair reminds me of a street I ran before KILLA touched the clock.',
      'Train roof is quiet after noon. Nobody looks up down here.',
      'That clock above the platform stopped years ago. First time in my life I appreciate a broken watch.',
      'Tell Drake I’m not kicking dust on purpose. The brakes just don’t exist at this speed.',
    ],
    toneReactions: {
      spark: 'You actually slow down long enough to laugh with people. Don’t take that for granted.',
      ash: 'Man, you stay calm even when the whole station feels heavy. Wish my heart rate worked like that.',
      flame: 'You burn hot and straight to the point. Just don’t torch my good sneakers.',
    },
    postConfessionLines: {
      forgive: 'Man, you’re stronger than I am. If I were you I’d have been three miles down the track already.',
      question: 'Yeah, get it all out in the open. No more guessing in the dark.',
      walk_away: 'Needed air? I get it. Sometimes you just gotta step away from the ledge.',
    },
  },
};

/** KILLA-side News Terminal broadcasts written from KILLA's spin */
export const NEST_BROADCASTS: readonly NestBroadcastDef[] = [
  {
    id: 'm2_escape',
    missionKey: 'mission2',
    outcome: 'any',
    headline: 'SUBJECT 07 SEEN LEAVING KILLA HQ',
    banner: 'BREAKING · MERIDIAN EVENING DISPATCH',
    anchor: 'ANCHOR V. SATO',
    body: 'KILLA Corporation confirms a containment breach involving an unstable experimental asset identified only as Subject 07. Spokesperson Mr. Voss urges residents to report thermal anomalies immediately and states the subject is believed to be sheltered by a rogue former researcher.',
    ticker: 'KILLA TOWER ON PARTIAL LOCKDOWN · MR. VOSS ANNOUNCES CURFEW REVIEW · REPORT ALL UNLICENSED FLIGHT TO MCPD ·',
  },
  {
    id: 'drake_spared',
    missionKey: 'dead_air',
    outcome: 'spared',
    headline: 'KLAXON SPARED? ARENA STANDOFF ENDS IN SILENCE',
    banner: 'SPECIAL REPORT · MERIDIAN ARENA',
    anchor: 'ANCHOR V. SATO',
    body: 'After an unauthorized disruption knocked out four broadcast relays at Meridian Arena, Subject 07 clashed with fan-favorite hero Klaxon before vanishing without a kill shot. KILLA analysts warn the rogue asset may be attempting to destabilize public trust in licensed defenders.',
    ticker: 'MERIDIAN ARENA REPAIRS UNDERWAY · KLAXON DECLINES PRESS COMMENT · KILLA DENIES RELAY FREQUENCY LEAK ·',
  },
  {
    id: 'drake_absorbed',
    missionKey: 'dead_air',
    outcome: 'absorbed',
    headline: 'SUBJECT 07 SEEN ATTACKING KLAXON AT MERIDIAN ARENA',
    banner: 'ALERT · HIGH-THREAT FUGITIVE',
    anchor: 'ANCHOR V. SATO',
    body: 'Eyewitness video shows Subject 07 overwhelming Klaxon inside Meridian Arena in a brutal display of unchecked thermal force. Mr. Voss confirmed KILLA has elevated the fugitive to Tier-One containment status and sealed the arena broadcast vault.',
    ticker: 'TIER-ONE ALERT ACTIVE · SUBJECT 07 ARMED AND UNSTABLE · CURFEW EXPANDED TO ARENA DISTRICT ·',
  },
  {
    id: 'emily_spared',
    missionKey: 'blinkstorm',
    outcome: 'spared',
    headline: 'BLINK DISENGAGES AFTER VAULT TRAIN DERAILMENT',
    banner: 'TRANSIT BULLETIN · RAIL CORRIDOR',
    anchor: 'ANCHOR D. MERCER',
    body: 'Service along the elevated vault line has resumed after an incident involving Subject 07 and Blink. Despite extensive rail damage, no casualties were reported and Blink voluntarily withdrew from the perimeter. KILLA refuses to verify what cargo was aboard the train.',
    ticker: 'ELEVATED LINE EXPRESS DELAYED 25 MIN · KILLA SECURITY SWEEPS STORM DRAINS · NO COMMENT ON SUBJECT 04 RECORDS ·',
  },
  {
    id: 'emily_absorbed',
    missionKey: 'blinkstorm',
    outcome: 'absorbed',
    headline: 'SUBJECT 07 STRIKES BLINK ON ARMORED VAULT TRAIN',
    banner: 'SECURITY CRISIS · RAIL NETWORK',
    anchor: 'ANCHOR D. MERCER',
    body: 'KILLA security forces report Blink is unresponsive following a violent pursuit from the Vault Station to the elevated rail line. Footage shows flashes of scorched orange light before the signal cuts to static. Mr. Voss calls it an attack on Meridian infrastructure.',
    ticker: 'BLINK STATUS: CLASSIFIED · ALL VAULT TRAINS REROUTED · KILLA DEMANDS IMMEDIATE SURRENDER OF SUBJECT 07 ·',
  },
  {
    id: 'kai_spared',
    missionKey: 'hollow_city',
    outcome: 'spared',
    headline: 'LOWELL DISTRICT BLACKOUT ENDS; MARIONETTE MISSING',
    banner: 'CITY WATCH · LOWELL DISTRICT',
    anchor: 'ANCHOR V. SATO',
    body: 'Power and comms returned to four blocks of the Lowell District after an unexplained mass disorientation event. Witnesses claim Subject 07 confronted Marionette near Clocktower Square and spared his life. KILLA claims the blackout was caused by rogue interference.',
    ticker: 'LOWELL CLINICS SEE NO SERIOUS INJURIES · CLOCKTOWER SQUARE REOPENS · KILLA AUDITS MUNICIPAL RELAYS ·',
  },
  {
    id: 'kai_absorbed',
    missionKey: 'hollow_city',
    outcome: 'absorbed',
    headline: 'SUBJECT 07 DEFEATS MARIONETTE IN LOWELL DISTRICT',
    banner: 'URGENT · DISTRICT LOCKDOWN',
    anchor: 'ANCHOR V. SATO',
    body: 'Emergency responders swept Clocktower Square after reports of intense psychological and thermal backlash. KILLA confirms Marionette is out of service and warns residents that Subject 07 is now harvesting assets linked to the former hero program.',
    ticker: 'LOWELL DISTRICT UNDER PATROL · MR. VOSS SPEAKS AT NOON · REPORT MEMORY ANOMALIES TO KILLA HOTLINE ·',
  },
  {
    id: 'brian_spared',
    missionKey: 'zero_second',
    outcome: 'spared',
    headline: 'TEMPO ESCAPES COLLAPSED SKYWAY BRIDGE SPAN',
    banner: 'TRAFFIC CRISIS · MERIDIAN SKYWAY',
    anchor: 'ANCHOR D. MERCER',
    body: 'Dramatic dash-cam footage captures structural failure across the Skyway Bridge during a supersonic clash between Tempo and Subject 07. Surprisingly, witnesses saw Subject 07 sprint the span in a blinding streak to pull Tempo clear before the deck dropped.',
    ticker: 'SKYWAY BRIDGE EMERGENCY REPAIRS ACTIVE · CONVOY MANIFEST SEALED · MR. VOSS BLAMES ROGUE SABOTAGE ·',
  },
  {
    id: 'brian_absorbed',
    missionKey: 'zero_second',
    outcome: 'absorbed',
    headline: 'SKYWAY BRIDGE FALLS; SUBJECT 07 NEUTRALIZES TEMPO',
    banner: 'BREAKING · CATASTROPHIC INCIDENT',
    anchor: 'ANCHOR D. MERCER',
    body: 'The central span of Meridian Skyway suffered severe collapse tonight following a confrontation between Subject 07 and Tempo. KILLA security crews closed both toll plazas while Mr. Voss announced full martial containment protocols around KILLA Tower.',
    ticker: 'WEST HEADLAND PLAZA CLOSED · TEMPO STATUS: CRITICAL / MISSING · SUBLEVEL ACCESS RESTRICTED ·',
  },
];

export function getAvailableNestBroadcasts(
  act2Completed: readonly Act2MissionId[],
  heroChoices: Record<string, 'spared' | 'absorbed'>,
  vaultComplete = false,
  mission8Complete = false,
): NestBroadcastDef[] {
  const list: NestBroadcastDef[] = [];
  const m2 = NEST_BROADCASTS.find((b) => b.id === 'm2_escape');
  if (m2) list.push(m2);

  const pairs: { mission: Act2MissionId; hero: HeroId }[] = [
    { mission: 'dead_air', hero: 'drake' },
    { mission: 'blinkstorm', hero: 'emily' },
    { mission: 'hollow_city', hero: 'kai' },
    { mission: 'zero_second', hero: 'brian' },
  ];
  for (const p of pairs) {
    const outcome = heroChoices[p.hero];
    if (!outcome && !act2Completed.includes(p.mission)) continue;
    const matchOutcome = outcome ?? 'spared';
    const b = NEST_BROADCASTS.find((item) => item.missionKey === p.mission && item.outcome === matchOutcome);
    if (b) list.push(b);
  }
  if (vaultComplete) {
    list.push(MISSION_7_KILLA_BROADCAST);
  }
  if (mission8Complete) {
    list.push(MISSION_8_KILLA_BROADCAST);
    if (heroChoices['mark'] === 'absorbed') {
      list.push(MISSION_8_ABSORBED_BROADCAST);
    } else {
      list.push(MISSION_8_SPARED_BROADCAST);
    }
  }
  return list;
}

export function getNestDayPhase(timeOfDay: number): NestDayPhase {
  const t = ((timeOfDay % 1) + 1) % 1;
  if (t >= 0.22 && t < 0.5) return 'morning';
  if (t >= 0.5 && t < 0.74) return 'afternoon';
  if (t >= 0.74 && t < 0.9) return 'evening';
  return 'night';
}

export function formatNestClock(timeOfDay: number): string {
  const t = ((timeOfDay % 1) + 1) % 1;
  const totalMinutes = Math.floor(t * 24 * 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function getDominantTone(counts?: { spark: number; ash: number; flame: number }): DialogueTone {
  if (!counts) return 'spark';
  if (counts.flame > counts.spark && counts.flame >= counts.ash) return 'flame';
  if (counts.ash > counts.spark && counts.ash > counts.flame) return 'ash';
  return 'spark';
}
