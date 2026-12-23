import { AbilityId, AbilitySlotInfo, FlightFlashInfo, TelekinesisTargetInfo } from '../types';
import { AbilityAnimationState } from '../player/PlayerCharacter';
import { AbilityContext, EnergyPool, SupernaturalAbility } from './AbilityTypes';
import { FireAbility } from './FireAbility';
import { FlightAbility } from './FlightAbility';
import { LightningAbility } from './LightningAbility';
import { TelekinesisAbility } from './TelekinesisAbility';

const MAX_ENERGY = 100;
const ENERGY_REGEN_PER_SEC = 14.5;
const ENERGY_REGEN_DELAY = 0.75;

export class AbilityManager implements EnergyPool {
  public readonly max = MAX_ENERGY;
  private _current = MAX_ENERGY;
  private _permanentEnergy = false;
  public energyRegenMultiplier = 1.0;
  private regenDelayTimer = 0;

  private readonly abilities: SupernaturalAbility[] = [];
  private readonly abilityMap = new Map<AbilityId, SupernaturalAbility>();
  private selectedId: AbilityId = 'flight';
  private readonly unlockedPowers = new Set<AbilityId>([
    'flight',
    'telekinesis',
    'lightning',
    'fire',
  ]);

  public readonly flight: FlightAbility;
  public readonly telekinesis: TelekinesisAbility;
  public readonly lightning: LightningAbility;
  public readonly fire: FireAbility;

  constructor() {
    this.flight = new FlightAbility();
    this.telekinesis = new TelekinesisAbility();
    this.lightning = new LightningAbility();
    this.fire = new FireAbility();

    this.register(this.flight);
    this.register(this.telekinesis);
    this.register(this.lightning);
    this.register(this.fire);
  }

  public get current(): number {
    return this._current;
  }

  public get isPermanentEnergy(): boolean {
    return this._permanentEnergy;
  }

  public setPermanentEnergy(enabled: boolean): void {
    this._permanentEnergy = enabled;
    if (enabled) {
      this._current = this.max;
      this.regenDelayTimer = 0;
    }
  }

  public togglePermanentEnergy(): boolean {
    this.setPermanentEnergy(!this._permanentEnergy);
    return this._permanentEnergy;
  }

  public register(ability: SupernaturalAbility): void {
    this.abilities.push(ability);
    this.abilityMap.set(ability.id, ability);
  }

  public canAfford(amount: number): boolean {
    if (this._permanentEnergy) return true;
    return this._current >= amount;
  }

  public consume(amount: number): boolean {
    if (amount <= 0) return true;
    if (this._permanentEnergy) {
      this._current = this.max;
      this.regenDelayTimer = 0;
      return true;
    }
    if (this._current < amount) return false;
    this._current = Math.max(0, this._current - amount);
    this.regenDelayTimer = ENERGY_REGEN_DELAY;
    return true;
  }

  public restoreEnergy(amount: number): void {
    if (amount <= 0) return;
    this._current = Math.min(this.max, this._current + amount);
    this.regenDelayTimer = 0;
  }

  public setUnlockedPowers(ids: readonly AbilityId[], ctx?: AbilityContext): void {
    this.unlockedPowers.clear();
    for (const id of ids) {
      this.unlockedPowers.add(id);
    }
    if (!this.unlockedPowers.has('flight') && this.flight.isActive && ctx) {
      this.flight.deactivate(ctx);
    }
    if (!this.unlockedPowers.has(this.selectedId)) {
      const firstUnlocked = this.abilities.find((a) => this.unlockedPowers.has(a.id));
      if (firstUnlocked && ctx) {
        this.selectById(firstUnlocked.id, ctx);
      } else if (firstUnlocked) {
        this.selectedId = firstUnlocked.id;
      }
    }
  }

  public unlockPower(id: AbilityId): void {
    this.unlockedPowers.add(id);
  }

  public isPowerUnlocked(id: AbilityId): boolean {
    return this.unlockedPowers.has(id);
  }

  public getUnlockedPowers(): AbilityId[] {
    return Array.from(this.unlockedPowers);
  }

  public selectBySlot(slot: number, ctx: AbilityContext): void {
    const found = this.abilities.find((a) => a.slot === slot);
    if (found && this.unlockedPowers.has(found.id)) {
      this.selectById(found.id, ctx);
    }
  }

  public selectById(id: AbilityId, ctx: AbilityContext): void {
    if (!this.unlockedPowers.has(id)) return;
    if (this.selectedId === id) return;
    const prev = this.abilityMap.get(this.selectedId);
    if (prev) {
      prev.onDeselect(ctx);
      if (prev.id === 'telekinesis') {
        (prev as TelekinesisAbility).clearVisuals(ctx);
      }
    }
    this.selectedId = id;
    const next = this.abilityMap.get(id);
    next?.onSelect(ctx);
  }

  public getSelectedId(): AbilityId {
    return this.selectedId;
  }

  public handleKeyDown(code: string, ctx: AbilityContext): void {
    switch (code) {
      case 'Digit1':
        this.selectById('flight', ctx);
        break;
      case 'Digit2':
        this.selectById('telekinesis', ctx);
        break;
      case 'Digit3':
        this.selectById('lightning', ctx);
        break;
      case 'Digit4':
        this.selectById('fire', ctx);
        break;
      case 'KeyF':
        // F exits flight when airborne; double-tap Space handles takeoff/landing toggle
        if (this.flight.isActive) {
          this.flight.deactivate(ctx);
        }
        break;
      case 'KeyE':
        if (!this.unlockedPowers.has('telekinesis')) break;
        if (this.selectedId !== 'telekinesis') {
          this.selectById('telekinesis', ctx);
        }
        this.telekinesis.onInteract(ctx);
        break;
      case 'KeyT':
        if (this.selectedId === 'fire' && this.unlockedPowers.has('fire')) {
          this.fire.performFlameBurst(ctx);
        } else if (this.unlockedPowers.has('telekinesis')) {
          if (this.selectedId !== 'telekinesis') {
            this.selectById('telekinesis', ctx);
          }
          this.telekinesis.performForcePulse(ctx);
        }
        break;
      case 'KeyX':
        if (this.unlockedPowers.has('flight') && this.flight.isActive) {
          this.flight.performFlashTravel(ctx);
        }
        break;
      case 'BracketRight':
        if (this.unlockedPowers.has('flight')) {
          this.flight.adjustSpeedScale(0.15);
        }
        break;
      case 'BracketLeft':
        if (this.unlockedPowers.has('flight')) {
          this.flight.adjustSpeedScale(-0.15);
        }
        break;
    }
  }

  public handlePrimaryClick(ctx: AbilityContext): boolean {
    // Throw lifted Telekinesis object regardless of slot, or fire Lightning / Flight Flash when selected
    if (this.telekinesis.hasHeldObject()) {
      this.telekinesis.onPrimaryFire(ctx);
      return true;
    }
    if (this.selectedId === 'lightning') {
      this.lightning.onPrimaryFire(ctx);
      return true;
    }
    if (this.selectedId === 'fire') {
      this.fire.onPrimaryFire(ctx);
      return true;
    }
    if (this.selectedId === 'flight' && this.flight.isActive) {
      this.flight.performFlashTravel(ctx);
      return true;
    }
    return false;
  }

  public reset(ctx: AbilityContext): void {
    this.flight.deactivate(ctx);
    this.telekinesis.onDeselect(ctx);
    this.telekinesis.clearVisuals(ctx);
    this.lightning.resetVisualState();
    this.fire.resetVisualState(ctx);
    this._current = this.max;
    this.regenDelayTimer = 0;
  }

  public update(dt: number, ctx: AbilityContext): void {
    // Tick cooldowns for all registered abilities
    for (let i = 0; i < this.abilities.length; i++) {
      this.abilities[i].tickCooldown(dt);
    }

    // Flight runs whenever active (even while using Telekinesis or Lightning mid-air!)
    this.flight.update(dt, ctx);

    // Update Telekinesis when selected OR actively holding an object
    if (this.selectedId === 'telekinesis' || this.telekinesis.hasHeldObject()) {
      this.telekinesis.update(dt, ctx);
    } else {
      this.telekinesis.clearVisuals(ctx);
    }

    this.lightning.update(dt, ctx, this.selectedId === 'lightning');
    this.fire.update(dt, ctx, this.selectedId === 'fire');

    // Keep energy full when permanent energy dev mode is active, otherwise regen gradually
    if (this._permanentEnergy) {
      this._current = this.max;
      this.regenDelayTimer = 0;
    } else if (this.regenDelayTimer > 0) {
      this.regenDelayTimer = Math.max(0, this.regenDelayTimer - dt);
    } else if (!this.flight.isActive && !this.telekinesis.hasHeldObject()) {
      this._current = Math.min(
        this.max,
        this._current + ENERGY_REGEN_PER_SEC * this.energyRegenMultiplier * dt,
      );
    }
    // Safety clamp
    if (this._current < 0) this._current = 0;
  }

  public getAnimationState(): AbilityAnimationState {
    const isLightningSelected = this.selectedId === 'lightning';
    const isFireSelected = this.selectedId === 'fire';
    return {
      isFlying: this.flight.isActive,
      isFastFlight: this.flight.isFastFlight,
      isChannelingTelekinesis: this.telekinesis.hasHeldObject(),
      lightningCastTimer: this.lightning.castAnimTimer,
      isLightningSelected,
      lightningForceLevel: this.lightning.getForceLevel(isLightningSelected),
      fireCastTimer: this.fire.castAnimTimer,
      isFireSelected,
      selectedAbility: this.selectedId,
    };
  }

  public getSlotInfos(): AbilitySlotInfo[] {
    return this.abilities.map((a) => {
      const locked = !this.unlockedPowers.has(a.id);
      const info = a.getSlotInfo(!locked && a.id === this.selectedId);
      return locked
        ? {
            ...info,
            isSelected: false,
            isActive: false,
            isLocked: true,
            statusText: 'Locked',
            energyLabel: 'Story',
          }
        : { ...info, isLocked: false };
    });
  }

  public getTelekinesisTargetInfo(
    ctx: AbilityContext,
  ): TelekinesisTargetInfo | null {
    if (this.selectedId !== 'telekinesis' && !this.telekinesis.hasHeldObject()) {
      return null;
    }
    return this.telekinesis.getTargetInfo(ctx);
  }

  public getFlightFlashInfo(ctx: AbilityContext): FlightFlashInfo | null {
    return this.flight.getFlashInfo(ctx);
  }

  public dispose(): void {
    this.abilities.forEach((a) => a.dispose());
  }
}
