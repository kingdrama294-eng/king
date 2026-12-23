import * as THREE from 'three';
import { AbilitySlotInfo, FlightFlashInfo } from '../types';
import { WORLD_COUNTRY_BOUNDS } from '../world/WorldRegions';
import { AbilityContext, SupernaturalAbility } from './AbilityTypes';

const TAKEOFF_ENERGY_COST = 6;
const HOVER_ENERGY_PER_SEC = 3.2;
const FAST_FLIGHT_ENERGY_PER_SEC = 10.5;

const FLASH_BASE_RANGE = 90;
const FLASH_FAST_RANGE = 115;
const FLASH_ENERGY_COST = 14;
const FLASH_COOLDOWN = 1.1;
const FLASH_MAX_ALTITUDE = 425;

const _trailPos = new THREE.Vector3();
const _trailVel = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _origin = new THREE.Vector3();
const _dest = new THREE.Vector3();
const _startCenter = new THREE.Vector3();
const _destCenter = new THREE.Vector3();
const _zeroVel = new THREE.Vector3();

export class FlightAbility extends SupernaturalAbility {
  public readonly id = 'flight' as const;
  public readonly name = 'Flight';
  public readonly slot = 1;
  public readonly cooldown = 0.4;

  public speedScale = 1.0;
  public boostDrainMult = 1.0;
  public isFastFlight = false;
  private takeOffTimer = 0;
  private trailTimer = 0;
  private wasFastFlight = false;
  private flashCooldownRemaining = 0;
  public lockedReason: string | null = null;
  public onLockedAttempt?: (reason: string) => void;

  public setFlightLocked(reason: string | null, ctx?: AbilityContext): void {
    this.lockedReason = reason;
    if (reason && this.isActive && ctx) {
      this.deactivate(ctx);
    }
  }

  public onToggle(ctx: AbilityContext): void {
    if (this.isActive) {
      this.deactivate(ctx);
      return;
    }
    if (this.lockedReason) {
      this.onLockedAttempt?.(this.lockedReason);
      return;
    }
    this.activate(ctx);
  }

  public activate(ctx: AbilityContext): void {
    if (this.lockedReason) {
      this.onLockedAttempt?.(this.lockedReason);
      return;
    }
    if (this.isActive || this.cooldownRemaining > 0) return;
    if (!ctx.energy.consume(TAKEOFF_ENERGY_COST)) return;

    this.isActive = true;
    this.takeOffTimer = 0.28;
    this.cooldownRemaining = this.cooldown;
    ctx.playerController.triggerTakeOffImpulse(7.2);
    ctx.sound?.playFlightTakeoff();

    // Take-off shockwave and upward energy/wind burst
    const pos = ctx.playerController.position;
    ctx.disturbances?.emit(pos.x, pos.y + 0.5, pos.z, 12, 'minor', 'player');
    ctx.particles.spawnShockwave(
      new THREE.Vector3(pos.x, pos.y + 0.08, pos.z),
      0xf59e0b,
      0.5,
      5.2,
      0.45,
    );
    ctx.particles.emitBurst(
      new THREE.Vector3(pos.x, pos.y + 0.35, pos.z),
      22,
      0x38bdf8,
      6.5,
      0.65,
      2.5,
      4.5,
    );
  }

  public deactivate(ctx: AbilityContext): void {
    if (!this.isActive) return;
    this.isActive = false;
    this.isFastFlight = false;
    this.takeOffTimer = 0;
    this.wasFastFlight = false;
    this.flashCooldownRemaining = 0;
    ctx.playerController.setFlightState({
      isFlying: false,
      isTakingOff: false,
      isFastFlight: false,
      speedMultiplier: this.speedScale,
    });
  }

  public triggerTurnBoostFx(
    ctx: AbilityContext,
    pos: THREE.Vector3,
    moveDir: THREE.Vector3,
  ): void {
    ctx.sound?.playTurnBoost();
    ctx.particles.spawnShockwave(
      new THREE.Vector3(pos.x, pos.y + 0.95, pos.z),
      0x38bdf8,
      0.45,
      3.8,
      0.32,
      Math.PI * 0.5,
    );
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      ctx.particles.spawnParticle(
        pos.x + Math.cos(ang) * 0.5,
        pos.y + 0.9 + Math.sin(ang) * 0.45,
        pos.z + Math.sin(ang) * 0.5,
        -moveDir.x * 7.5 + Math.cos(ang) * 2.2,
        -moveDir.y * 4.5 + 0.6,
        -moveDir.z * 7.5 + Math.sin(ang) * 2.2,
        i % 2 === 0 ? 0x38bdf8 : 0xfbbf24,
        0.38,
        0,
      );
    }
  }

  public adjustSpeedScale(deltaScale: number): void {
    this.speedScale = THREE.MathUtils.clamp(this.speedScale + deltaScale, 0.7, 1.5);
  }

  public getFlashEnergyCost(): number {
    return Math.max(8, Math.round(FLASH_ENERGY_COST / (1 + (this.level - 1) * 0.12)));
  }

  public getFlashRange(): number {
    const base = this.isFastFlight ? FLASH_FAST_RANGE : FLASH_BASE_RANGE;
    return Math.round(base * (1 + (this.level - 1) * 0.12));
  }

  public performFlashTravel(ctx: AbilityContext): boolean {
    if (!this.isActive || this.flashCooldownRemaining > 0) return false;

    const cost = this.getFlashEnergyCost();
    if (!ctx.energy.consume(cost)) return false;

    this.flashCooldownRemaining = FLASH_COOLDOWN;

    const pos = ctx.playerController.position;
    _origin.set(pos.x, pos.y + 1.0, pos.z);
    _startCenter.copy(_origin);

    ctx.camera.getWorldDirection(_camDir);
    if (_camDir.lengthSq() < 1e-6) {
      _camDir.set(Math.sin(ctx.playerController.facingYaw), 0, Math.cos(ctx.playerController.facingYaw));
    }
    _camDir.normalize();

    const maxRange = this.getFlashRange();
    const hit = ctx.collisionWorld.raycastWorld(_origin, _camDir, maxRange);
    const travelDist = hit ? Math.max(3.5, hit.distance - 2.2) : maxRange;

    _dest.copy(_origin).addScaledVector(_camDir, travelDist);
    // Convert chest target back to character feet position
    _dest.y -= 1.0;

    // Clamp inside country boundaries and flight ceiling
    _dest.x = THREE.MathUtils.clamp(
      _dest.x,
      WORLD_COUNTRY_BOUNDS.minX + 8,
      WORLD_COUNTRY_BOUNDS.maxX - 8,
    );
    _dest.z = THREE.MathUtils.clamp(
      _dest.z,
      WORLD_COUNTRY_BOUNDS.minZ + 8,
      WORLD_COUNTRY_BOUNDS.maxZ - 8,
    );

    const safeGroundY = ctx.collisionWorld.findGroundHeight(
      _dest.x,
      _dest.z,
      0.35,
      _dest.y + 6,
    );
    _dest.y = THREE.MathUtils.clamp(
      Math.max(_dest.y, safeGroundY + 0.55),
      safeGroundY + 0.55,
      FLASH_MAX_ALTITUDE,
    );

    _zeroVel.set(0, 0, 0);
    ctx.collisionWorld.resolveCharacter(_dest, _zeroVel, 0.34, 1.78, 0.06, false);

    const targetYaw =
      Math.hypot(_camDir.x, _camDir.z) > 0.05
        ? Math.atan2(_camDir.x, _camDir.z)
        : ctx.playerController.facingYaw;

    ctx.playerController.teleportTo(_dest.x, _dest.y, _dest.z, targetYaw);
    ctx.onPositionWarped?.(ctx.playerController.position);

    // Run one post-stream collision push-out in case a new region chunk loaded at destination
    _zeroVel.set(0, 0, 0);
    ctx.collisionWorld.resolveCharacter(
      ctx.playerController.position,
      _zeroVel,
      0.34,
      1.78,
      0.06,
      false,
    );
    ctx.playerCharacter.root.position.copy(ctx.playerController.position);

    // Preserve forward aerial glide momentum out of the flash
    ctx.playerController.velocity.set(
      _camDir.x * 18,
      THREE.MathUtils.clamp(_camDir.y * 12, -5, 8),
      _camDir.z * 18,
    );

    _destCenter.set(
      ctx.playerController.position.x,
      ctx.playerController.position.y + 1.0,
      ctx.playerController.position.z,
    );

    ctx.particles.spawnFlashStreak(_startCenter, _destCenter, 0x38bdf8, 0xfbbf24);
    ctx.sound?.playFlashTravel();
    ctx.disturbances?.emit(
      _startCenter.x,
      _startCenter.y,
      _startCenter.z,
      20,
      'supernatural',
      'player',
    );
    ctx.disturbances?.emit(
      _destCenter.x,
      _destCenter.y,
      _destCenter.z,
      22,
      'supernatural',
      'player',
    );

    return true;
  }

  public getFlashInfo(ctx: AbilityContext): FlightFlashInfo | null {
    if (!this.isActive) return null;

    const pos = ctx.playerController.position;
    _origin.set(pos.x, pos.y + 1.0, pos.z);
    ctx.camera.getWorldDirection(_camDir);
    if (_camDir.lengthSq() < 1e-6) {
      _camDir.set(Math.sin(ctx.playerController.facingYaw), 0, Math.cos(ctx.playerController.facingYaw));
    }
    _camDir.normalize();

    const rangeMeters = this.getFlashRange();
    const hit = ctx.collisionWorld.raycastWorld(_origin, _camDir, rangeMeters);
    const targetDistance = hit ? Math.max(3.5, hit.distance - 2.2) : rangeMeters;
    const energyCost = this.getFlashEnergyCost();
    const canAfford = ctx.energy.canAfford(energyCost);

    return {
      ready: this.flashCooldownRemaining <= 0 && canAfford,
      cooldown: FLASH_COOLDOWN,
      cooldownRemaining: this.flashCooldownRemaining,
      energyCost,
      rangeMeters,
      targetDistance: Math.round(targetDistance),
      hasObstacle: hit !== null,
      canAfford,
    };
  }

  public override tickCooldown(dt: number): void {
    super.tickCooldown(dt);
    if (this.flashCooldownRemaining > 0) {
      this.flashCooldownRemaining = Math.max(0, this.flashCooldownRemaining - dt);
    }
  }

  public update(dt: number, ctx: AbilityContext): void {
    if (!this.isActive) return;

    if (this.takeOffTimer > 0) {
      this.takeOffTimer = Math.max(0, this.takeOffTimer - dt);
    }

    const input = ctx.playerController.getCombinedMoveFlags();
    const isMoving =
      input.hasHorizMove || input.jump || input.descend;
    const isFastFlight = input.sprint && isMoving;
    this.isFastFlight = isFastFlight;

    const drainRate = isFastFlight
      ? FAST_FLIGHT_ENERGY_PER_SEC * this.boostDrainMult
      : HOVER_ENERGY_PER_SEC;
    const efficiency = 1 / (1 + (this.level - 1) * 0.12);

    if (!ctx.energy.consume(drainRate * efficiency * dt)) {
      this.deactivate(ctx);
      return;
    }

    if (isFastFlight && !this.wasFastFlight) {
      const pos = ctx.playerController.position;
      ctx.particles.spawnShockwave(
        new THREE.Vector3(pos.x, pos.y + 1.0, pos.z),
        0x38bdf8,
        0.4,
        3.2,
        0.28,
        Math.PI / 2,
      );
    }
    this.wasFastFlight = isFastFlight;

    ctx.playerController.setFlightState({
      isFlying: true,
      isTakingOff: this.takeOffTimer > 0,
      isFastFlight,
      speedMultiplier: this.speedScale * (1 + (this.level - 1) * 0.1),
      onLandedFromDescend: () => this.deactivate(ctx),
      onTurnBoost: (pos, dir) => this.triggerTurnBoostFx(ctx, pos, dir),
    });

    // Wind & energy trail particles
    this.trailTimer -= dt;
    if (this.trailTimer <= 0) {
      const pos = ctx.playerController.position;
      const vel = ctx.playerController.velocity;
      if (isFastFlight) {
        this.trailTimer = 0.022;
        for (let k = 0; k < 2; k++) {
          _trailPos.set(
            pos.x + (Math.random() - 0.5) * 0.65,
            pos.y + 0.6 + Math.random() * 0.8,
            pos.z + (Math.random() - 0.5) * 0.65,
          );
          _trailVel.set(
            -vel.x * 0.18 + (Math.random() - 0.5) * 1.6,
            -vel.y * 0.15 + (Math.random() - 0.5) * 1.2,
            -vel.z * 0.18 + (Math.random() - 0.5) * 1.6,
          );
          ctx.particles.spawnParticle(
            _trailPos.x,
            _trailPos.y,
            _trailPos.z,
            _trailVel.x,
            _trailVel.y,
            _trailVel.z,
            k === 0 ? 0x38bdf8 : 0xfbbf24,
            0.42,
            0,
          );
        }
      } else {
        this.trailTimer = 0.085;
        ctx.particles.spawnParticle(
          pos.x + (Math.random() - 0.5) * 0.5,
          pos.y + 0.15,
          pos.z + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.8,
          -1.4 - Math.random() * 0.8,
          (Math.random() - 0.5) * 0.8,
          0xf59e0b,
          0.35,
          0,
        );
      }
    }
  }

  public getSlotInfo(isSelected: boolean): AbilitySlotInfo {
    const statusText = this.isActive
      ? this.flashCooldownRemaining > 0
        ? 'F Exit · Recharging'
        : 'F Exit · X Flash'
      : 'Ready (2x Space)';
    return {
      id: this.id,
      slot: this.slot,
      name: this.name,
      isSelected,
      isActive: this.isActive,
      cooldown: this.isActive ? FLASH_COOLDOWN : this.cooldown,
      cooldownRemaining: this.isActive
        ? this.flashCooldownRemaining
        : this.cooldownRemaining,
      energyLabel: this.isActive ? `${this.getFlashEnergyCost()} Flash` : `${TAKEOFF_ENERGY_COST} Lift`,
      statusText,
    };
  }
}
