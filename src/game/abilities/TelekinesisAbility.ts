import * as THREE from 'three';
import { EnemyEntity } from '../enemies/EnemyEntity';
import { AbilitySlotInfo, TelekinesisTargetInfo } from '../types';
import { DynamicProp } from '../world/DynamicObjectManager';
import { AbilityContext, SupernaturalAbility } from './AbilityTypes';

const TK_RANGE = 34.0;
const HOLD_DISTANCE = 4.4;
const THROW_EXTRA_COST = 5;
const PULSE_RADIUS = 18.0;
const PULSE_STRENGTH = 26.0;
const PULSE_ENERGY_COST = 14;
const PULSE_COOLDOWN = 1.2;

const _camDir = new THREE.Vector3();
const _toProp = new THREE.Vector3();
const _propCenter = new THREE.Vector3();
const _desiredCenter = new THREE.Vector3();
const _handPos = new THREE.Vector3();
const _playerOrigin = new THREE.Vector3();
const _throwDir = new THREE.Vector3();
const _upDir = new THREE.Vector3(0, 1, 0);

type TargetSelection =
  | { kind: 'prop'; prop: DynamicProp }
  | { kind: 'enemy'; enemy: EnemyEntity };

export class TelekinesisAbility extends SupernaturalAbility {
  public readonly id = 'telekinesis' as const;
  public readonly name = 'Telekinesis';
  public readonly slot = 2;
  public readonly cooldown = 0.25;

  public rangeMult = 1.0;
  public throwMult = 1.0;
  private candidateTarget: TargetSelection | null = null;
  private heldTarget: TargetSelection | null = null;
  private pulseCooldown = 0;

  public hasHeldObject(): boolean {
    return this.heldTarget !== null;
  }

  public onDeselect(ctx: AbilityContext): void {
    if (this.heldTarget) {
      this.releaseSafely(ctx);
    }
    this.candidateTarget = null;
  }

  public onInteract(ctx: AbilityContext): void {
    if (this.heldTarget) {
      this.releaseSafely(ctx);
      return;
    }

    const target = this.findBestTarget(ctx);
    if (!target) return;

    const baseCost =
      target.kind === 'prop'
        ? target.prop.liftCost
        : target.enemy.stats.tkLiftCost;
    const liftCost = this.getEffectiveCost(baseCost);
    if (!ctx.energy.consume(liftCost)) return;

    this.heldTarget = target;
    this.isActive = true;
    ctx.playerController.faceCameraAim(this.getCameraYaw(ctx), 0.35);
    ctx.sound?.playTelekinesisLift();

    if (target.kind === 'prop') {
      ctx.dynamicObjects.beginLift(target.prop);
      _propCenter.set(
        target.prop.mesh.position.x,
        target.prop.mesh.position.y + target.prop.height * 0.5,
        target.prop.mesh.position.z,
      );
      if (target.prop.weight >= 3) {
        ctx.disturbances?.emit(
          _propCenter.x,
          _propCenter.y,
          _propCenter.z,
          20,
          'supernatural',
          'player',
        );
      }
    } else {
      target.enemy.beginTelekinesisHold();
      target.enemy.getWorldCenter(_propCenter);
      ctx.disturbances?.emit(
        _propCenter.x,
        _propCenter.y,
        _propCenter.z,
        20,
        'combat',
        'player',
      );
    }

    ctx.particles.emitBurst(_propCenter, 14, 0x38bdf8, 4.5, 0.45, 0, 0.8);
  }

  public tryLiftPropWithRightClick(ctx: AbilityContext): boolean {
    if (this.heldTarget) {
      this.releaseSafely(ctx);
      return true;
    }

    const camPos = ctx.camera.position;
    ctx.camera.getWorldDirection(_camDir).normalize();
    const playerPos = ctx.playerController.position;

    let bestProp: DynamicProp | null = null;
    let bestScore = -Infinity;
    const props = ctx.dynamicObjects.getProps();
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      if (prop.isHeld) continue;
      _propCenter.set(
        prop.mesh.position.x,
        prop.mesh.position.y + prop.height * 0.5,
        prop.mesh.position.z,
      );
      const distToPlayer = _propCenter.distanceTo(playerPos);
      if (distToPlayer > 18) continue;

      _toProp.subVectors(_propCenter, camPos);
      const distToCam = _toProp.length();
      if (distToCam < 0.7) continue;
      _toProp.divideScalar(distToCam);

      const dot = _toProp.dot(_camDir);
      if (dot < 0.68 && distToPlayer > 3.6) continue;

      const score = dot * 12 - distToPlayer * 0.25;
      if (score > bestScore) {
        bestScore = score;
        bestProp = prop;
      }
    }

    if (!bestProp) return false;
    const liftCost = this.getEffectiveCost(bestProp.liftCost);
    if (!ctx.energy.consume(liftCost)) return false;

    this.heldTarget = { kind: 'prop', prop: bestProp };
    this.isActive = true;
    ctx.playerController.faceCameraAim(this.getCameraYaw(ctx), 0.3);
    ctx.sound?.playTelekinesisLift();
    ctx.dynamicObjects.beginLift(bestProp);
    _propCenter.set(
      bestProp.mesh.position.x,
      bestProp.mesh.position.y + bestProp.height * 0.5,
      bestProp.mesh.position.z,
    );
    ctx.particles.emitBurst(_propCenter, 12, 0x38bdf8, 4.2, 0.4, 0, 0.75);
    return true;
  }

  public onPrimaryFire(ctx: AbilityContext): void {
    if (!this.heldTarget) return;
    const held = this.heldTarget;

    ctx.energy.consume(THROW_EXTRA_COST);
    this.heldTarget = null;
    this.isActive = false;
    this.cooldownRemaining = this.cooldown;

    ctx.playerController.faceCameraAim(this.getCameraYaw(ctx), 0.3);
    ctx.camera.getWorldDirection(_throwDir).normalize();
    _throwDir.y += 0.1;
    _throwDir.normalize();

    ctx.sound?.playTelekinesisThrow();

    if (held.kind === 'prop') {
      const prop = held.prop;
      const throwSpeed =
        (34.0 / (0.65 + prop.weight * 0.2)) * (1 + (this.level - 1) * 0.1) * this.throwMult;
      const launchVel = _throwDir.clone().multiplyScalar(throwSpeed);
      ctx.dynamicObjects.releaseProp(prop, launchVel);

      _propCenter.set(
        prop.mesh.position.x,
        prop.mesh.position.y + prop.height * 0.5,
        prop.mesh.position.z,
      );
      ctx.disturbances?.emit(
        _propCenter.x,
        _propCenter.y,
        _propCenter.z,
        prop.weight >= 3 ? 28 : 18,
        'supernatural',
        'player',
      );
    } else {
      const enemy = held.enemy;
      const throwSpeed =
        (30.0 / (0.68 + enemy.stats.tkWeight * 0.2)) *
        (1 + (this.level - 1) * 0.1) *
        this.throwMult;
      const launchVel = _throwDir.clone().multiplyScalar(throwSpeed);
      enemy.launchFromTelekinesis(launchVel);
      enemy.getWorldCenter(_propCenter);
      ctx.disturbances?.emit(
        _propCenter.x,
        _propCenter.y,
        _propCenter.z,
        24,
        'combat',
        'player',
      );
    }

    ctx.particles.spawnShockwave(
      _propCenter,
      0x38bdf8,
      0.45,
      3.8,
      0.3,
      Math.PI / 2,
    );
    ctx.particles.emitBurst(_propCenter, 18, 0x7dd3fc, 8.5, 0.45, 2.0, 0.5);
  }

  public performForcePulse(ctx: AbilityContext): boolean {
    if (this.pulseCooldown > 0) return false;
    const cost = this.getEffectiveCost(PULSE_ENERGY_COST);
    if (!ctx.energy.consume(cost)) return false;

    this.pulseCooldown = PULSE_COOLDOWN;
    const p = ctx.playerController.position;
    _playerOrigin.set(p.x, p.y + 1.15, p.z);

    const pulseRadius = PULSE_RADIUS * (1 + (this.level - 1) * 0.1) * this.rangeMult;
    const pulseStrength = PULSE_STRENGTH * (1 + (this.level - 1) * 0.12) * this.throwMult;
    ctx.dynamicObjects.applyRadialPulse(
      _playerOrigin,
      pulseRadius,
      pulseStrength,
      ctx.getEnemies?.(),
    );

    ctx.sound?.playTelekinesisThrow();
    ctx.particles.spawnShockwave(
      _playerOrigin,
      0x38bdf8,
      0.8,
      pulseRadius * 0.95,
      0.42,
    );
    ctx.particles.emitBurst(_playerOrigin, 26, 0x7dd3fc, 11.5, 0.5, 2.5, 0.75);
    ctx.disturbances?.emit(
      _playerOrigin.x,
      _playerOrigin.y,
      _playerOrigin.z,
      26,
      'supernatural',
      'player',
    );
    return true;
  }

  public override tickCooldown(dt: number): void {
    super.tickCooldown(dt);
    if (this.pulseCooldown > 0) {
      this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
    }
  }

  private releaseSafely(ctx: AbilityContext): void {
    if (!this.heldTarget) return;
    if (this.heldTarget.kind === 'prop') {
      ctx.dynamicObjects.releaseProp(this.heldTarget.prop);
    } else {
      this.heldTarget.enemy.launchFromTelekinesis();
    }
    this.heldTarget = null;
    this.isActive = false;
  }

  private getEffectiveCost(baseCost: number): number {
    return Math.max(4, Math.round(baseCost / (1 + (this.level - 1) * 0.12)));
  }

  private getCameraYaw(ctx: AbilityContext): number {
    ctx.camera.getWorldDirection(_camDir);
    return Math.atan2(-_camDir.x, -_camDir.z);
  }

  private findBestTarget(ctx: AbilityContext): TargetSelection | null {
    const camPos = ctx.camera.position;
    ctx.camera.getWorldDirection(_camDir).normalize();
    const playerPos = ctx.playerController.position;

    let best: TargetSelection | null = null;
    let bestScore = -Infinity;

    // 1. Dynamic world props
    const props = ctx.dynamicObjects.getProps();
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      if (prop.isHeld) continue;

      _propCenter.set(
        prop.mesh.position.x,
        prop.mesh.position.y + prop.height * 0.5,
        prop.mesh.position.z,
      );

      const distToPlayer = _propCenter.distanceTo(playerPos);
      if (distToPlayer > TK_RANGE * this.rangeMult) continue;

      _toProp.subVectors(_propCenter, camPos);
      const distToCam = _toProp.length();
      if (distToCam < 1.0) continue;
      _toProp.divideScalar(distToCam);

      const dot = _toProp.dot(_camDir);
      if (dot < 0.84) continue;

      const score = dot * 12 - distToPlayer * 0.15;
      if (score > bestScore) {
        bestScore = score;
        best = { kind: 'prop', prop };
      }
    }

    // 2. Hostile Enemies (slightly higher priority when directly aimed at)
    const enemies = ctx.getEnemies?.();
    if (enemies) {
      for (let i = 0; i < enemies.length; i++) {
        const enemy = enemies[i];
        if (
          !enemy.isAlive() ||
          enemy.isHeld ||
          (enemy as unknown as { isBoss?: boolean }).isBoss ||
          enemy.stats.tkLiftCost >= 900
        ) {
          continue;
        }

        enemy.getWorldCenter(_propCenter);
        const distToPlayer = _propCenter.distanceTo(playerPos);
        if (distToPlayer > TK_RANGE * this.rangeMult) continue;

        _toProp.subVectors(_propCenter, camPos);
        const distToCam = _toProp.length();
        if (distToCam < 1.0) continue;
        _toProp.divideScalar(distToCam);

        const dot = _toProp.dot(_camDir);
        if (dot < 0.84) continue;

        const score = dot * 12.6 - distToPlayer * 0.15;
        if (score > bestScore) {
          bestScore = score;
          best = { kind: 'enemy', enemy };
        }
      }
    }

    return best;
  }

  public update(dt: number, ctx: AbilityContext): void {
    ctx.playerCharacter.getRightHandWorldPosition(_handPos);

    if (this.heldTarget) {
      if (this.heldTarget.kind === 'enemy' && !this.heldTarget.enemy.isAlive()) {
        this.releaseSafely(ctx);
        return;
      }

      const holdCostPerSec =
        this.heldTarget.kind === 'prop'
          ? this.heldTarget.prop.holdCostPerSec
          : 4.5 + this.heldTarget.enemy.stats.tkWeight * 1.1;
      const drain = (holdCostPerSec / (1 + (this.level - 1) * 0.12)) * dt;
      if (!ctx.energy.consume(drain)) {
        this.releaseSafely(ctx);
        return;
      }

      const targetRadius =
        this.heldTarget.kind === 'prop'
          ? this.heldTarget.prop.boundingRadius
          : 0.72;
      const targetHeight =
        this.heldTarget.kind === 'prop'
          ? this.heldTarget.prop.height
          : this.heldTarget.enemy.stats.height;
      const weight =
        this.heldTarget.kind === 'prop'
          ? this.heldTarget.prop.weight
          : this.heldTarget.enemy.stats.tkWeight;
      const ignoreColliderId =
        this.heldTarget.kind === 'prop' ? this.heldTarget.prop.colliderIds[0] : '';

      const playerPos = ctx.playerController.position;
      _playerOrigin.set(playerPos.x, playerPos.y + 1.55, playerPos.z);
      ctx.camera.getWorldDirection(_camDir).normalize();

      const desiredDist = HOLD_DISTANCE + targetRadius * 0.85;
      const wallHit = ctx.collisionWorld.raycastWorld(
        _playerOrigin,
        _camDir,
        desiredDist + targetRadius * 0.5,
        ignoreColliderId,
      );
      const clampedDist = wallHit
        ? Math.max(2.0, wallHit.distance - targetRadius * 0.8)
        : desiredDist;

      _desiredCenter
        .copy(_playerOrigin)
        .addScaledVector(_camDir, clampedDist);

      const groundBelow = ctx.collisionWorld.findGroundHeight(
        _desiredCenter.x,
        _desiredCenter.z,
        targetRadius * 0.6,
        _desiredCenter.y + 0.5,
      );
      const minCenterY = groundBelow + targetHeight * 0.5 + 0.45;
      if (_desiredCenter.y < minCenterY) {
        _desiredCenter.y = minCenterY;
      }
      const ceilHit = ctx.collisionWorld.raycastWorld(
        _playerOrigin,
        _upDir,
        3.2,
        ignoreColliderId,
      );
      if (ceilHit) {
        const maxCenterY = _playerOrigin.y + ceilHit.distance - targetHeight * 0.5 - 0.2;
        if (_desiredCenter.y > maxCenterY) {
          _desiredCenter.y = Math.max(minCenterY, maxCenterY);
        }
      }

      const responsiveness = THREE.MathUtils.clamp(
        14 / (0.6 + weight * 0.35),
        4.5,
        14,
      );
      const targetBaseY = _desiredCenter.y - targetHeight * 0.5;

      const targetPos =
        this.heldTarget.kind === 'prop'
          ? this.heldTarget.prop.mesh.position
          : this.heldTarget.enemy.position;

      targetPos.x = THREE.MathUtils.damp(
        targetPos.x,
        _desiredCenter.x,
        responsiveness,
        dt,
      );
      targetPos.y = THREE.MathUtils.damp(
        targetPos.y,
        targetBaseY,
        responsiveness,
        dt,
      );
      targetPos.z = THREE.MathUtils.damp(
        targetPos.z,
        _desiredCenter.z,
        responsiveness,
        dt,
      );

      if (this.heldTarget.kind === 'prop') {
        const mesh = this.heldTarget.prop.mesh;
        mesh.rotation.y += (0.55 / Math.sqrt(weight)) * dt;
        mesh.rotation.x = THREE.MathUtils.damp(
          mesh.rotation.x,
          Math.sin(performance.now() * 0.003) * 0.06,
          6,
          dt,
        );
        mesh.rotation.z = THREE.MathUtils.damp(
          mesh.rotation.z,
          Math.cos(performance.now() * 0.0025) * 0.06,
          6,
          dt,
        );
      } else {
        this.heldTarget.enemy.rig.root.position.copy(targetPos);
        this.heldTarget.enemy.facingYaw += 1.1 * dt;
        this.heldTarget.enemy.rig.root.rotation.y = this.heldTarget.enemy.facingYaw;
      }

      _propCenter.set(
        targetPos.x,
        targetPos.y + targetHeight * 0.5,
        targetPos.z,
      );
      ctx.particles.updateTelekinesisVisuals(
        true,
        _handPos,
        _propCenter,
        targetRadius,
        null,
        1,
        true,
        ctx.camera.position,
      );
      return;
    }

    // Scanning mode when Telekinesis slot is active
    this.candidateTarget = this.findBestTarget(ctx);
    if (this.candidateTarget) {
      let targetRadius = 0.8;
      let baseCost = 10;
      if (this.candidateTarget.kind === 'prop') {
        const p = this.candidateTarget.prop;
        _propCenter.set(
          p.mesh.position.x,
          p.mesh.position.y + p.height * 0.5,
          p.mesh.position.z,
        );
        targetRadius = p.boundingRadius;
        baseCost = p.liftCost;
      } else {
        const e = this.candidateTarget.enemy;
        e.getWorldCenter(_propCenter);
        targetRadius = 0.72;
        baseCost = e.stats.tkLiftCost;
      }

      const cost = this.getEffectiveCost(baseCost);
      ctx.particles.updateTelekinesisVisuals(
        false,
        _handPos,
        null,
        1,
        _propCenter,
        targetRadius,
        ctx.energy.canAfford(cost),
        ctx.camera.position,
      );
    } else {
      ctx.particles.updateTelekinesisVisuals(
        false,
        _handPos,
        null,
        1,
        null,
        1,
        false,
        ctx.camera.position,
      );
    }
  }

  public clearVisuals(ctx: AbilityContext): void {
    ctx.particles.updateTelekinesisVisuals(
      false,
      _handPos,
      null,
      1,
      null,
      1,
      false,
      ctx.camera.position,
    );
  }

  public getTargetInfo(ctx: AbilityContext): TelekinesisTargetInfo | null {
    if (this.heldTarget) {
      if (this.heldTarget.kind === 'prop') {
        const p = this.heldTarget.prop;
        return {
          name: p.name,
          weightLabel: p.weightLabel,
          liftCost: this.getEffectiveCost(p.liftCost),
          canAfford: true,
          isHeld: true,
        };
      }
      const e = this.heldTarget.enemy;
      return {
        name: e.stats.label,
        weightLabel: e.stats.tkWeightLabel,
        liftCost: this.getEffectiveCost(e.stats.tkLiftCost),
        canAfford: true,
        isHeld: true,
      };
    }

    if (!this.candidateTarget) return null;
    if (this.candidateTarget.kind === 'prop') {
      const p = this.candidateTarget.prop;
      const cost = this.getEffectiveCost(p.liftCost);
      return {
        name: p.name,
        weightLabel: p.weightLabel,
        liftCost: cost,
        canAfford: ctx.energy.canAfford(cost),
        isHeld: false,
      };
    }
    const e = this.candidateTarget.enemy;
    const cost = this.getEffectiveCost(e.stats.tkLiftCost);
    return {
      name: e.stats.label,
      weightLabel: e.stats.tkWeightLabel,
      liftCost: cost,
      canAfford: ctx.energy.canAfford(cost),
      isHeld: false,
    };
  }

  public getSlotInfo(isSelected: boolean): AbilitySlotInfo {
    return {
      id: this.id,
      slot: this.slot,
      name: this.name,
      isSelected,
      isActive: this.isActive,
      cooldown: this.cooldown,
      cooldownRemaining: this.cooldownRemaining,
      energyLabel: '5–40 Lift',
      statusText: this.heldTarget ? 'Holding (LMB Throw)' : 'E Lift · T Pulse',
    };
  }
}
