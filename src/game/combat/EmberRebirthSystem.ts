import { BALANCE } from '../config/BalanceConfig';
import { combatEvents } from './CombatEvents';

export interface AshedDropState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  amount: number;
}

export interface EmberRebirthSnapshot {
  visible: boolean;
  baseSegments: number;
  extraSegments: number;
  totalSegments: number;
  fillUnits: number;
  fillRatio: number;
  isFull: boolean;
  fillRatePerSec: number;
  rebirthUsedThisEncounter: boolean;
  burnoutActive: boolean;
  burnoutTimer: number;
  burnoutDuration: number;
  burnoutSegmentsRefilled: number;
  igniteHoldProgress: number;
  flareTimeRemaining: number;
  flareTimeDuration: number;
  rebirthUnbound: boolean;
  ashedDrop: AshedDropState | null;
}

/**
 * Manages the Ember Gauge, reworked Auto-Rebirth, Encounter limit,
 * Burnout, Ignite / Flare Time, and Ashed open-world drops.
 *
 * Performance Rules:
 * - Zero per-frame object allocations in update().
 * - Fills strictly from CombatEventBus events (never from standing still).
 * - Scales world time via getWorldTimeScale() without extra work.
 */
export class EmberRebirthSystem {
  public visible = false;
  public extraSegments = 0;
  public fillUnits = 0;
  public rebirthUsedThisEncounter = false;

  public burnoutActive = false;
  public burnoutTimer = 0;
  public burnoutMaxHealthPenaltyActive = false;

  public igniteHoldProgress = 0;
  public flareTimeRemaining = 0;
  public rebirthUnbound: boolean = BALANCE.ignite.rebirthUnbound;
  /** Strictly for Mission 6B Sync: Burnout starts when the fight ends, not when Ignite fires */
  public deferBurnout = false;
  private burnoutDeferredPending = false;
  /** Strictly for Mission 6B Sync: Flare Time persists for the whole duel */
  public infiniteFlareTime = false;

  public ashedDrop: AshedDropState = {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    amount: 0,
  };

  /** Smoothed fill rate readout for Developer Menu */
  private fillWindowAccum = 0;
  private fillRatePerSec = 0;
  private fillRateSampleTimer = 0;

  /** Open-world encounter reset timer (20s after last enemy is down) */
  private openWorldPeaceTimer = 0;
  private openWorldInEncounter = false;

  /** One-time tutorial callbacks */
  public onOneSegmentTutorial?: () => void;
  public onFullGaugeTutorial?: () => void;
  public onBurnoutEnded?: () => void;
  public seenOneSegment = false;
  public seenFullGauge = false;

  private readonly unsubscribers: (() => void)[] = [];

  constructor() {
    const rates = BALANCE.emberGauge.fillRates;
    this.unsubscribers.push(
      combatEvents.on('damage_dealt', (ev) => {
        if (!this.visible) return;
        const amount = Math.min(
          rates.damageDealtCapPerHit,
          rates.damageDealtBase + ev.amount * rates.damageDealtPerHp,
        );
        this.addFill(amount);
      }),
      combatEvents.on('combo_hit', (ev) => {
        if (!this.visible) return;
        const bonus = ev.isFinisher ? rates.comboFinisherBonus : 0;
        this.addFill(rates.comboHit + bonus);
      }),
      combatEvents.on('parry', () => {
        if (!this.visible) return;
        this.addFill(rates.parry);
      }),
      combatEvents.on('civilian_saved', () => {
        if (!this.visible) return;
        this.addFill(rates.civilianSaved);
      }),
    );
  }

  public getBaseSegments(): number {
    return BALANCE.emberGauge.baseSegments;
  }

  public getTotalSegments(): number {
    return Math.max(1, BALANCE.emberGauge.baseSegments + this.extraSegments);
  }

  public syncAbsorbedHeroCount(absorbedCount: number): void {
    const targetExtra = Math.max(
      0,
      absorbedCount * BALANCE.emberGauge.extraSegmentPerAbsorbedHero,
    );
    this.extraSegments = targetExtra;
    const total = this.getTotalSegments();
    if (this.fillUnits > total) {
      this.fillUnits = total;
    }
  }

  public addExtraSegments(delta: number): void {
    this.extraSegments = Math.max(0, Math.min(5, this.extraSegments + delta));
    const total = this.getTotalSegments();
    if (this.fillUnits > total) {
      this.fillUnits = total;
    }
  }

  public isFull(): boolean {
    return this.fillUnits >= this.getTotalSegments() - 0.0001;
  }

  public canAutoRebirth(): boolean {
    return (
      this.visible &&
      !this.rebirthUsedThisEncounter &&
      !this.burnoutActive &&
      this.isFull()
    );
  }

  public canIgnite(): boolean {
    if (this.rebirthUnbound) return true;
    return (
      this.visible &&
      !this.rebirthUsedThisEncounter &&
      !this.burnoutActive &&
      this.isFull()
    );
  }

  public addFill(units: number): void {
    if (!this.visible || units <= 0) return;
    const prev = this.fillUnits;
    const total = this.getTotalSegments();
    this.fillUnits = Math.min(total, this.fillUnits + units);
    const added = this.fillUnits - prev;
    if (added > 0) {
      this.fillWindowAccum += added;
    }
    if (!this.seenOneSegment && prev < 1.0 && this.fillUnits >= 1.0) {
      this.seenOneSegment = true;
      this.onOneSegmentTutorial?.();
    }
    if (!this.seenFullGauge && prev < total - 0.001 && this.isFull()) {
      this.seenFullGauge = true;
      this.onFullGaugeTutorial?.();
    }
  }

  public fillFull(): void {
    this.visible = true;
    this.addFill(this.getTotalSegments());
  }

  public emptyGauge(): void {
    this.fillUnits = 0;
    this.igniteHoldProgress = 0;
  }

  public markEncounterReset(): void {
    this.rebirthUsedThisEncounter = false;
    this.openWorldInEncounter = false;
    this.openWorldPeaceTimer = 0;
  }

  public notifyEncounterCombatState(hasNearbyActiveEnemies: boolean, dt: number): void {
    if (hasNearbyActiveEnemies) {
      this.openWorldInEncounter = true;
      this.openWorldPeaceTimer = 0;
    } else if (this.openWorldInEncounter) {
      this.openWorldPeaceTimer += dt;
      if (this.openWorldPeaceTimer >= BALANCE.rebirth.openWorldEncounterResetSeconds) {
        this.markEncounterReset();
      }
    }
  }

  public startBurnout(): void {
    this.burnoutActive = true;
    this.burnoutTimer = 0;
    this.burnoutMaxHealthPenaltyActive = true;
  }

  public endBurnout(): void {
    this.burnoutActive = false;
    this.burnoutTimer = 0;
    this.burnoutMaxHealthPenaltyActive = false;
    this.onBurnoutEnded?.();
  }

  public getEffectiveMaxHealth(baseMaxHealth: number): number {
    if (!this.burnoutActive) return baseMaxHealth;
    return Math.max(25, Math.round(baseMaxHealth * (1 - BALANCE.burnout.maxHealthPenaltyRatio)));
  }

  /** Consumes full gauge & marks encounter Rebirth used for auto-Rebirth */
  public consumeAutoRebirth(): void {
    this.fillUnits = 0;
    this.igniteHoldProgress = 0;
    this.rebirthUsedThisEncounter = true;
    this.startBurnout();
  }

  /** Consumes gauge (unless Rebirth Unbound) & starts Flare Time for Ignite */
  public consumeIgnite(currentHealth: number): { newHealth: number; paidCost: boolean } {
    this.igniteHoldProgress = 0;
    this.flareTimeRemaining = this.infiniteFlareTime
      ? BALANCE.mission6PartB.syncInfiniteFlareValue
      : BALANCE.ignite.flareTimeSeconds;
    if (this.rebirthUnbound) {
      return { newHealth: currentHealth, paidCost: false };
    }
    this.fillUnits = 0;
    this.rebirthUsedThisEncounter = true;
    if (this.deferBurnout) {
      this.burnoutDeferredPending = true;
    } else {
      this.startBurnout();
    }
    const cost = Math.floor(currentHealth * BALANCE.ignite.currentHealthCostRatio);
    return {
      newHealth: Math.max(1, currentHealth - cost),
      paidCost: true,
    };
  }

  public beginScriptedSyncFlare(): void {
    this.infiniteFlareTime = true;
    this.flareTimeRemaining = BALANCE.mission6PartB.syncInfiniteFlareValue;
  }

  public endScriptedFlareTime(): void {
    this.infiniteFlareTime = false;
    this.flareTimeRemaining = 0;
  }

  public flushDeferredBurnout(): boolean {
    const pending = this.burnoutDeferredPending;
    this.burnoutDeferredPending = false;
    this.deferBurnout = false;
    if (pending) {
      this.startBurnout();
      return true;
    }
    return false;
  }

  public tickIgniteHold(
    dt: number,
    isHoldingG: boolean,
    currentHealth: number,
  ): { triggered: boolean; newHealth: number; paidCost: boolean } {
    if (!isHoldingG || !this.canIgnite()) {
      this.igniteHoldProgress = Math.max(0, this.igniteHoldProgress - dt * 3.5);
      return { triggered: false, newHealth: currentHealth, paidCost: false };
    }
    this.igniteHoldProgress += dt / BALANCE.ignite.holdSeconds;
    if (this.igniteHoldProgress >= 1.0) {
      const res = this.consumeIgnite(currentHealth);
      return { triggered: true, ...res };
    }
    return { triggered: false, newHealth: currentHealth, paidCost: false };
  }

  public setAshedDrop(x: number, y: number, z: number, amount: number): void {
    this.ashedDrop.active = amount > 0;
    this.ashedDrop.x = x;
    this.ashedDrop.y = y;
    this.ashedDrop.z = z;
    this.ashedDrop.amount = amount;
  }

  public clearAshedDrop(): void {
    this.ashedDrop.active = false;
    this.ashedDrop.amount = 0;
  }

  public update(realDt: number): void {
    if (this.flareTimeRemaining > 0 && !this.infiniteFlareTime) {
      this.flareTimeRemaining = Math.max(0, this.flareTimeRemaining - realDt);
    }

    if (this.burnoutActive) {
      this.burnoutTimer += realDt;
      if (
        this.burnoutTimer >= BALANCE.burnout.durationSeconds &&
        this.fillUnits >= BALANCE.burnout.requiredRefilledSegments
      ) {
        this.endBurnout();
      }
    }

    // Update smoothed fill rate over 1.0s windows (for Developer Menu readout)
    this.fillRateSampleTimer += realDt;
    if (this.fillRateSampleTimer >= 1.0) {
      this.fillRatePerSec = this.fillWindowAccum / this.fillRateSampleTimer;
      this.fillWindowAccum = 0;
      this.fillRateSampleTimer = 0;
    }
  }

  public getWorldTimeScale(quickWheelOpen: boolean): number {
    let scale = 1.0;
    if (this.flareTimeRemaining > 0) {
      scale = Math.min(scale, BALANCE.ignite.flareWorldTimeScale);
    }
    if (quickWheelOpen) {
      scale = Math.min(scale, BALANCE.loadout.quickWheelTimeScale);
    }
    return scale;
  }

  public getSnapshot(out?: EmberRebirthSnapshot): EmberRebirthSnapshot {
    const total = this.getTotalSegments();
    const target: EmberRebirthSnapshot = out ?? {
      visible: false,
      baseSegments: 3,
      extraSegments: 0,
      totalSegments: 3,
      fillUnits: 0,
      fillRatio: 0,
      isFull: false,
      fillRatePerSec: 0,
      rebirthUsedThisEncounter: false,
      burnoutActive: false,
      burnoutTimer: 0,
      burnoutDuration: BALANCE.burnout.durationSeconds,
      burnoutSegmentsRefilled: 0,
      igniteHoldProgress: 0,
      flareTimeRemaining: 0,
      flareTimeDuration: BALANCE.ignite.flareTimeSeconds,
      rebirthUnbound: false,
      ashedDrop: null,
    };
    target.visible = this.visible;
    target.baseSegments = BALANCE.emberGauge.baseSegments;
    target.extraSegments = this.extraSegments;
    target.totalSegments = total;
    target.fillUnits = this.fillUnits;
    target.fillRatio = total > 0 ? Math.min(1, this.fillUnits / total) : 0;
    target.isFull = this.isFull();
    target.fillRatePerSec = this.fillRatePerSec;
    target.rebirthUsedThisEncounter = this.rebirthUsedThisEncounter;
    target.burnoutActive = this.burnoutActive;
    target.burnoutTimer = this.burnoutTimer;
    target.burnoutDuration = BALANCE.burnout.durationSeconds;
    target.burnoutSegmentsRefilled = Math.min(
      BALANCE.burnout.requiredRefilledSegments,
      Math.floor(this.fillUnits),
    );
    target.igniteHoldProgress = this.igniteHoldProgress;
    target.flareTimeRemaining = this.flareTimeRemaining;
    target.flareTimeDuration = BALANCE.ignite.flareTimeSeconds;
    target.rebirthUnbound = this.rebirthUnbound;
    target.ashedDrop = this.ashedDrop.active ? { ...this.ashedDrop } : null;
    return target;
  }

  public dispose(): void {
    for (let i = 0; i < this.unsubscribers.length; i++) {
      this.unsubscribers[i]();
    }
    this.unsubscribers.length = 0;
  }
}
