export type CombatEventName =
  | 'damage_dealt'
  | 'combo_hit'
  | 'parry'
  | 'civilian_saved';

export interface DamageDealtPayload {
  amount: number;
  source: string;
  targetId: string;
  armorBroken?: boolean;
  shieldBroken?: boolean;
  x: number;
  y: number;
  z: number;
}

export interface ComboHitPayload {
  comboCount: number;
  isFinisher: boolean;
  isAirborne: boolean;
  damage: number;
  targetId: string;
}

export interface ParryPayload {
  attackerId: string;
  perfect: boolean;
  burnApplied: boolean;
  x: number;
  y: number;
  z: number;
}

export interface CivilianSavedPayload {
  civilianId: string;
  source: string;
  x: number;
  y: number;
  z: number;
}

export interface CombatEventPayloadMap {
  damage_dealt: DamageDealtPayload;
  combo_hit: ComboHitPayload;
  parry: ParryPayload;
  civilian_saved: CivilianSavedPayload;
}

export type CombatEventListener<K extends CombatEventName> = (
  payload: CombatEventPayloadMap[K],
) => void;

/**
 * Lightweight event bus for PHONIX combat hooks.
 * Emits damage_dealt, combo_hit, parry, and civilian_saved for future systems
 * (such as the Ember gauge) without introducing any UI coupling or per-frame GC.
 */
export class CombatEventBus {
  private readonly listeners: {
    [K in CombatEventName]: CombatEventListener<K>[];
  } = {
    damage_dealt: [],
    combo_hit: [],
    parry: [],
    civilian_saved: [],
  };

  public on<K extends CombatEventName>(
    event: K,
    listener: CombatEventListener<K>,
  ): () => void {
    const arr = this.listeners[event];
    arr.push(listener);
    return () => {
      const idx = arr.indexOf(listener);
      if (idx >= 0) arr.splice(idx, 1);
    };
  }

  public emit<K extends CombatEventName>(
    event: K,
    payload: CombatEventPayloadMap[K],
  ): void {
    const arr = this.listeners[event];
    for (let i = 0; i < arr.length; i++) {
      arr[i](payload);
    }
  }

  public clear(): void {
    this.listeners.damage_dealt.length = 0;
    this.listeners.combo_hit.length = 0;
    this.listeners.parry.length = 0;
    this.listeners.civilian_saved.length = 0;
  }
}

export type MoveId =
  | 'combo'
  | 'blaze_fist'
  | 'quake'
  | 'grab_throw'
  | 'flame_dash'
  | 'spark_burst'
  | 'guard_burn'
  | 'heat_sight'
  | 'sungaze_pinpoint'
  | 'sungaze_sunbeam'
  | 'sungaze_daybreak'
  | 'wing_roll'
  | 'hover_brake'
  | 'ledge_grab'
  | 'dive';

export const ALL_MOVE_IDS: readonly MoveId[] = [
  'combo',
  'blaze_fist',
  'quake',
  'grab_throw',
  'flame_dash',
  'spark_burst',
  'guard_burn',
  'heat_sight',
  'sungaze_pinpoint',
  'sungaze_sunbeam',
  'sungaze_daybreak',
  'wing_roll',
  'hover_brake',
  'ledge_grab',
  'dive',
];

/**
 * Toggleable move-unlock flags so story chapters and the developer menu
 * can enable or restrict any Starting Kit move cleanly.
 */
export class MoveUnlockState {
  private readonly flags: Record<MoveId, boolean> = {
    combo: true,
    blaze_fist: true,
    quake: true,
    grab_throw: true,
    flame_dash: true,
    spark_burst: true,
    guard_burn: true,
    heat_sight: true,
    sungaze_pinpoint: true,
    sungaze_sunbeam: true,
    sungaze_daybreak: true,
    wing_roll: true,
    hover_brake: true,
    ledge_grab: true,
    dive: true,
  };

  public isEnabled(move: MoveId): boolean {
    return this.flags[move];
  }

  public setEnabled(move: MoveId, enabled: boolean): void {
    this.flags[move] = enabled;
  }

  public unlockAll(): void {
    for (let i = 0; i < ALL_MOVE_IDS.length; i++) {
      this.flags[ALL_MOVE_IDS[i]] = true;
    }
  }

  public setAll(enabled: boolean): void {
    for (let i = 0; i < ALL_MOVE_IDS.length; i++) {
      this.flags[ALL_MOVE_IDS[i]] = enabled;
    }
  }

  public snapshot(): Record<MoveId, boolean> {
    return { ...this.flags };
  }
}

export const combatEvents = new CombatEventBus();
export const moveUnlocks = new MoveUnlockState();
