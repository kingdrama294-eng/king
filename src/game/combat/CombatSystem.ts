import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { EnemyEntity } from '../enemies/EnemyEntity';
import { DisturbanceBus } from '../events/DisturbanceBus';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerController } from '../player/PlayerController';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { DynamicObjectManager } from '../world/DynamicObjectManager';
import { combatEvents, moveUnlocks } from './CombatEvents';
import { StartingKitSystem } from './StartingKitSystem';

interface ActiveProjectile {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  damage: number;
  isElite: boolean;
  life: number;
  attackerId: string;
}

const MELEE_COOLDOWN = 0.34;
const MELEE_RANGE = 3.2;
const MELEE_DAMAGES = [22, 26, 34, 42, 64]; // Hits 1-3 base, 4-5 timing-extended (5 = Ember Finisher)
const BLAZE_FIST_CHARGE_TIME = 1.0;
const PERFECT_PARRY_WINDOW = 0.2;
const GUARD_MAX_METER = 100;
const HEALTH_REGEN_DELAY = 4.5;
const HEALTH_REGEN_PER_SEC = 6.5;

const _camDir = new THREE.Vector3();
const _flatAim = new THREE.Vector3();
const _toEnemy = new THREE.Vector3();
const _enemyCenter = new THREE.Vector3();
const _playerCenter = new THREE.Vector3();
const _strikePt = new THREE.Vector3();
const _stepVec = new THREE.Vector3();
const _stepDir = new THREE.Vector3();
const _knockVec = new THREE.Vector3();

const _dmgEvt = {
  amount: 0,
  source: '',
  targetId: '',
  armorBroken: false,
  shieldBroken: false,
  x: 0,
  y: 0,
  z: 0,
};
const _comboEvt = {
  comboCount: 0,
  isFinisher: false,
  isAirborne: false,
  damage: 0,
  targetId: '',
};
const _parryEvt = {
  attackerId: '',
  perfect: false,
  burnApplied: false,
  x: 0,
  y: 0,
  z: 0,
};

export class CombatSystem {
  public readonly root = new THREE.Group();
  public invincible = false;
  public damageMultiplier = 1.0;
  public rebirthRecoveryMult = 1.0;
  public diveCharged = false;
  public startingKit?: StartingKitSystem;
  public onPlayerHit?: (guarded: boolean) => void;
  public onMeleeHit?: () => void;
  public onMeleeStrikeAt?: (pos: THREE.Vector3, radius: number, damage: number) => boolean;
  public onAttackHitsCivilian?: (pos: THREE.Vector3, radius: number, source: string) => boolean;
  public onQuakeStunDrones?: (pos: THREE.Vector3, radius: number) => void;

  private readonly projectiles: ActiveProjectile[] = [];
  private readonly boltGeo = new THREE.SphereGeometry(0.11, 8, 6);
  private readonly stdBoltMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  private readonly eliteBoltMat = new THREE.MeshBasicMaterial({ color: 0xff2ec4 });

  private meleeCooldownTimer = 0;
  private meleeAnimTimer = 0;
  private meleeCombo = 0; // 0..4 next hit index
  private comboResetTimer = 0;
  private comboWindowTimer = 0; // Glowing timing window to extend hit 3->4->5
  private comboWindowOpen = false;

  private isChargingBlazeFist = false;
  private blazeFistChargeTime = 0;

  private isHoldingGuard = false;
  private guardPressElapsed = 0; // Tracks 0.2s perfect parry window
  private guardMeter = GUARD_MAX_METER;
  private parryFlashTimer = 0;
  private quakeCooldownTimer = 0;

  private healthRegenDelay = 0;
  private damageFlashTimer = 0;
  private cameraShakeRequested = 0;
  private respawnTimer = 0;

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly particles: ParticleEffects,
    private readonly disturbances: DisturbanceBus,
    private readonly sound: SoundEffects,
  ) {
    this.root.name = 'PhonixProjectiles';
    scene.add(this.root);
  }

  public getMeleeAnimTimer(): number {
    return this.meleeAnimTimer;
  }

  public getMeleeCombo(): number {
    return this.meleeCombo;
  }

  public isComboWindowActive(): boolean {
    return this.comboWindowOpen && this.comboWindowTimer > 0;
  }

  public getBlazeFistChargeRatio(): number {
    return this.isChargingBlazeFist
      ? Math.min(1, this.blazeFistChargeTime / BLAZE_FIST_CHARGE_TIME)
      : 0;
  }

  public isBlazeFistCharging(): boolean {
    return this.isChargingBlazeFist;
  }

  public isGuarding(): boolean {
    return this.isHoldingGuard && this.guardMeter > 0;
  }

  public getGuardMeterRatio(): number {
    return Math.max(0, Math.min(1, this.guardMeter / GUARD_MAX_METER));
  }

  public getParryFlash(): number {
    return Math.max(0, Math.min(1, this.parryFlashTimer / 0.35));
  }

  public getMeleeCooldownRatio(): number {
    return MELEE_COOLDOWN > 0
      ? Math.max(0, Math.min(1, this.meleeCooldownTimer / MELEE_COOLDOWN))
      : 0;
  }

  public getDamageFlash(): number {
    return Math.max(0, Math.min(1, this.damageFlashTimer / 0.45));
  }

  public consumeCameraShake(): number {
    const val = this.cameraShakeRequested;
    this.cameraShakeRequested = 0;
    return val;
  }

  // -------------------------------------------------------------------------
  // Blaze Fist charge (hold LMB ~1s)
  // -------------------------------------------------------------------------
  public beginBlazeFistCharge(): void {
    if (!moveUnlocks.isEnabled('blaze_fist')) return;
    this.isChargingBlazeFist = true;
    this.blazeFistChargeTime = 0;
  }

  public cancelBlazeFistCharge(): void {
    this.isChargingBlazeFist = false;
    this.blazeFistChargeTime = 0;
  }

  public releaseBlazeFistOrCombo(
    camera: THREE.PerspectiveCamera,
    playerController: PlayerController,
    enemies: readonly EnemyEntity[],
    dynamicObjects: DynamicObjectManager,
  ): boolean {
    const heldTime = this.blazeFistChargeTime;
    const wasCharging = this.isChargingBlazeFist;
    this.isChargingBlazeFist = false;
    this.blazeFistChargeTime = 0;

    if (wasCharging && heldTime >= 0.32 && moveUnlocks.isEnabled('blaze_fist')) {
      const chargeRatio = Math.min(1, heldTime / BLAZE_FIST_CHARGE_TIME);
      return this.performBlazeFist(camera, playerController, enemies, dynamicObjects, chargeRatio);
    }
    return this.performMeleeAttack(camera, playerController, enemies, dynamicObjects);
  }

  public performBlazeFist(
    camera: THREE.PerspectiveCamera,
    playerController: PlayerController,
    enemies: readonly EnemyEntity[],
    dynamicObjects: DynamicObjectManager,
    chargeRatio: number,
  ): boolean {
    if (playerController.health <= 0) return false;
    const fullCharge = chargeRatio >= 0.85;
    const diveBoost = this.diveCharged ? 1.55 : 1.0;
    this.diveCharged = false;

    this.meleeCooldownTimer = 0.48;
    this.meleeAnimTimer = 0.42;
    this.meleeCombo = 0;
    this.comboWindowOpen = false;
    this.comboWindowTimer = 0;

    const baseDamage = Math.round((56 + chargeRatio * 54) * diveBoost * this.damageMultiplier);
    camera.getWorldDirection(_camDir).normalize();
    _flatAim.set(_camDir.x, 0, _camDir.z);
    if (_flatAim.lengthSq() > 0.001) _flatAim.normalize();
    else _flatAim.set(0, 0, -1);

    const camYaw = Math.atan2(-_camDir.x, -_camDir.z);
    playerController.faceCameraAim(camYaw, 0.38);

    const pPos = playerController.position;
    _playerCenter.set(pPos.x, pPos.y + 1.05, pPos.z);
    _strikePt.copy(_playerCenter).addScaledVector(_flatAim, 2.2);

    this.sound.playBlazeFist(fullCharge);
    this.cameraShakeRequested = Math.max(this.cameraShakeRequested, fullCharge ? 0.4 : 0.25);
    this.startingKit?.spawnShockRing(_strikePt, 0xff6a00, 0.5, fullCharge ? 5.6 : 3.8, 0.38);
    this.startingKit?.showDebugHitbox(_strikePt, fullCharge ? 3.8 : 2.8, 0.32);
    this.particles.emitBurst(_strikePt, fullCharge ? 24 : 14, 0xff7b00, 8.5, 0.45, 8.0, 1.4);

    let hitAny = false;
    const reach = fullCharge ? 4.4 : 3.6;

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.isAlive() || e.isHeld) continue;
      e.getWorldCenter(_enemyCenter);
      _toEnemy.subVectors(_enemyCenter, _playerCenter);
      const dist = _toEnemy.length();
      if (dist > reach + e.stats.radius) continue;
      const hadArmor = e.armor > 0;
      const hadShield = e.shieldActive;
      hitAny = true;
      e.onDamage({
        targetId: e.id,
        amount: baseDamage,
        sourceAbility: 'melee',
        hitPoint: { x: _enemyCenter.x, y: _enemyCenter.y, z: _enemyCenter.z },
        direction: { x: _flatAim.x * 1.4, y: 0.42, z: _flatAim.z * 1.4 },
        chainDepth: 0,
        isHeavyBreak: true,
      });
      e.applyBurn(3.2);
      _dmgEvt.amount = baseDamage;
      _dmgEvt.source = 'blaze_fist';
      _dmgEvt.targetId = e.id;
      _dmgEvt.armorBroken = hadArmor && e.armor <= 0;
      _dmgEvt.shieldBroken = hadShield && !e.shieldActive;
      _dmgEvt.x = _enemyCenter.x;
      _dmgEvt.y = _enemyCenter.y;
      _dmgEvt.z = _enemyCenter.z;
      combatEvents.emit('damage_dealt', _dmgEvt);
    }

    // Dynamic props launched hard
    const props = dynamicObjects.getProps();
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      if (prop.isHeld) continue;
      _enemyCenter.set(prop.mesh.position.x, prop.mesh.position.y + prop.height * 0.5, prop.mesh.position.z);
      if (_enemyCenter.distanceTo(_strikePt) <= 3.0 + prop.boundingRadius) {
        hitAny = true;
        dynamicObjects.releaseProp(
          prop,
          _knockVec.set(_flatAim.x * 18, 5.5, _flatAim.z * 18),
        );
      }
    }

    this.onAttackHitsCivilian?.(_strikePt, reach * 0.85, 'blaze_fist');
    if (this.onMeleeStrikeAt?.(_strikePt, 2.8, baseDamage)) {
      hitAny = true;
    }

    if (hitAny) {
      this.startingKit?.addHitstop(fullCharge ? 0.08 : 0.05);
      this.onMeleeHit?.();
    }
    this.disturbances.emit(pPos.x, pPos.y + 1, pPos.z, 26, 'combat', 'player');
    return true;
  }

  // -------------------------------------------------------------------------
  // Quake (X): radial ground pound stun ring (bigger when dive-charged!)
  // -------------------------------------------------------------------------
  public triggerQuake(
    playerController: PlayerController,
    enemies: readonly EnemyEntity[],
  ): boolean {
    if (!moveUnlocks.isEnabled('quake') || this.quakeCooldownTimer > 0 || playerController.health <= 0) {
      return false;
    }
    const diveBoosted = this.diveCharged;
    this.diveCharged = false;
    this.quakeCooldownTimer = 1.65;

    const p = playerController.position;
    const radius = diveBoosted ? 13.5 : 8.5;
    const damage = Math.round((diveBoosted ? 52 : 28) * this.damageMultiplier);

    this.sound.playQuake(diveBoosted);
    this.cameraShakeRequested = Math.max(this.cameraShakeRequested, diveBoosted ? 0.52 : 0.34);
    this.startingKit?.spawnShockRing(p, 0xff6a00, 0.7, radius, diveBoosted ? 0.55 : 0.42);
    this.startingKit?.showDebugHitbox(_playerCenter.set(p.x, p.y + 0.8, p.z), radius * 0.8, 0.38);
    this.particles.emitBurst(p, diveBoosted ? 28 : 16, 0xff8c1a, 7.5, 0.45, 9.5, 1.4);

    let hitAny = false;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.isAlive() || e.isHeld) continue;
      const dist = Math.hypot(e.position.x - p.x, e.position.z - p.z);
      if (dist <= radius && Math.abs(e.position.y - p.y) <= 4.0) {
        hitAny = true;
        e.stunNonLethal(diveBoosted ? 3.8 : 2.5);
        const nx = (e.position.x - p.x) / Math.max(0.1, dist);
        const nz = (e.position.z - p.z) / Math.max(0.1, dist);
        e.onDamage({
          targetId: e.id,
          amount: damage,
          sourceAbility: 'melee',
          hitPoint: { x: e.position.x, y: e.position.y + 1.0, z: e.position.z },
          direction: { x: nx, y: 0.35, z: nz },
          chainDepth: 0,
          isHeavyBreak: diveBoosted,
        });
        _dmgEvt.amount = damage;
        _dmgEvt.source = 'quake';
        _dmgEvt.targetId = e.id;
        _dmgEvt.armorBroken = diveBoosted;
        _dmgEvt.shieldBroken = false;
        _dmgEvt.x = e.position.x;
        _dmgEvt.y = e.position.y + 1.0;
        _dmgEvt.z = e.position.z;
        combatEvents.emit('damage_dealt', _dmgEvt);
      }
    }

    this.onQuakeStunDrones?.(p, radius);
    // Quake never hurts civilians; Lowell District still monitors hostage rule
    this.onAttackHitsCivilian?.(p, radius, 'quake');

    if (hitAny) {
      this.startingKit?.addHitstop(diveBoosted ? 0.08 : 0.05);
    }
    this.disturbances.emit(p.x, p.y + 0.5, p.z, 30, 'combat', 'player');
    return true;
  }

  // -------------------------------------------------------------------------
  // Guard Burn (Q hold; 0.2s perfect parry window!)
  // -------------------------------------------------------------------------
  public setGuardHeld(held: boolean): void {
    if (!moveUnlocks.isEnabled('guard_burn')) {
      this.isHoldingGuard = false;
      return;
    }
    if (held && !this.isHoldingGuard) {
      this.isHoldingGuard = true;
      this.guardPressElapsed = 0;
    } else if (!held) {
      this.isHoldingGuard = false;
      this.guardPressElapsed = 0;
    }
  }

  public triggerGuard(playerController: PlayerController): boolean {
    if (!moveUnlocks.isEnabled('guard_burn') || playerController.health <= 0) {
      return false;
    }
    this.setGuardHeld(true);
    const p = playerController.position;
    this.startingKit?.spawnShockRing(p, 0xffaa22, 0.45, 1.9, 0.25);
    return true;
  }

  public fireEnemyProjectile(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    speed: number,
    damage: number,
    isElite: boolean,
    attackerId: string,
  ): void {
    const mesh = new THREE.Mesh(
      this.boltGeo,
      isElite ? this.eliteBoltMat : this.stdBoltMat,
    );
    mesh.position.copy(origin);
    this.root.add(mesh);

    this.projectiles.push({
      mesh,
      position: origin.clone(),
      velocity: direction.clone().normalize().multiplyScalar(speed),
      damage,
      isElite,
      life: 2.6,
      attackerId,
    });

    this.sound.playEnemyShot(isElite, origin);
    this.particles.emitBurst(
      origin,
      5,
      isElite ? 0xff2ec4 : 0xff3b30,
      3.0,
      0.18,
      0,
      0,
    );
    this.disturbances.emit(origin.x, origin.y, origin.z, 22, 'combat', 'enemy');
  }

  public executeHeavySlam(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
    playerController: PlayerController,
    attacker?: EnemyEntity,
  ): void {
    this.sound.playHeavySlam(origin);
    this.particles.spawnShockwave(
      new THREE.Vector3(origin.x, origin.y + 0.12, origin.z),
      0xf59e0b,
      0.5,
      radius * 1.3,
      0.38,
    );
    this.particles.emitBurst(origin, 14, 0xfbbf24, 5.5, 0.4, 8, 2.5);
    this.disturbances.emit(origin.x, origin.y, origin.z, 22, 'combat', 'enemy');

    const dist = Math.hypot(
      playerController.position.x - origin.x,
      playerController.position.z - origin.z,
    );
    const altDiff = Math.abs(playerController.position.y - origin.y);
    if (dist <= radius && altDiff <= 2.4) {
      _knockVec.set(
        playerController.position.x - origin.x,
        0.3,
        playerController.position.z - origin.z,
      ).normalize();
      this.damagePlayer(damage, playerController, _knockVec, attacker);
    }
  }

  public performMeleeAttack(
    camera: THREE.PerspectiveCamera,
    playerController: PlayerController,
    enemies: readonly EnemyEntity[],
    dynamicObjects: DynamicObjectManager,
  ): boolean {
    if (!moveUnlocks.isEnabled('combo')) return false;
    if (this.meleeCooldownTimer > 0 || playerController.health <= 0) {
      return false;
    }

    // Combo extension rules:
    // Hits 1 -> 2 -> 3 always chain freely.
    // Hits 4 & 5 (Ember Finisher) require pressing inside the glowing timing window!
    let hitIndex = this.meleeCombo;
    if (hitIndex >= 3 && !this.isComboWindowActive()) {
      hitIndex = 0; // Mistimed press resets combo
    }

    const isFinisher = hitIndex === 4;
    const isAirborne = !playerController.isGrounded;
    this.meleeCooldownTimer = isFinisher ? 0.5 : MELEE_COOLDOWN;
    this.meleeAnimTimer = isFinisher ? 0.42 : 0.28;

    const baseDamage = MELEE_DAMAGES[hitIndex];
    const hitDamage = Math.round(baseDamage * this.damageMultiplier);

    this.meleeCombo = (hitIndex + 1) % MELEE_DAMAGES.length;
    this.comboResetTimer = 1.35;

    // Open glowing timing window after Hit 3 (index 2) and Hit 4 (index 3)
    if (hitIndex === 2 || hitIndex === 3) {
      this.comboWindowOpen = true;
      this.comboWindowTimer = 0.62;
    } else {
      this.comboWindowOpen = false;
      this.comboWindowTimer = 0;
    }

    camera.getWorldDirection(_camDir).normalize();
    _flatAim.set(_camDir.x, 0, _camDir.z);
    if (_flatAim.lengthSq() > 0.001) _flatAim.normalize();
    else _flatAim.set(0, 0, -1);

    const camYaw = Math.atan2(-_camDir.x, -_camDir.z);
    playerController.faceCameraAim(camYaw, 0.3);
    this.sound.playMeleeSwing();

    const pPos = playerController.position;
    _playerCenter.set(pPos.x, pPos.y + 1.0, pPos.z);
    _strikePt.copy(_playerCenter).addScaledVector(_flatAim, 1.5);
    this.startingKit?.showDebugHitbox(_strikePt, isFinisher ? 2.6 : 1.7, 0.2);

    let hitAnything = false;
    let firstTargetId = '';

    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy.isAlive() || enemy.isHeld) continue;
      enemy.getWorldCenter(_enemyCenter);
      _toEnemy.subVectors(_enemyCenter, _playerCenter);
      const dist = _toEnemy.length();
      if (dist > (isFinisher ? MELEE_RANGE + 1.0 : MELEE_RANGE) + enemy.stats.radius) continue;

      const horizLen = Math.hypot(_toEnemy.x, _toEnemy.z);
      const dot = horizLen > 0.001 ? (_toEnemy.x * _flatAim.x + _toEnemy.z * _flatAim.z) / horizLen : 1;
      if (dot < 0.2 && dist > 1.3) continue;

      hitAnything = true;
      if (!firstTargetId) firstTargetId = enemy.id;
      const hadArmor = enemy.armor > 0;
      enemy.onDamage({
        targetId: enemy.id,
        amount: hitDamage,
        sourceAbility: 'melee',
        hitPoint: { x: _enemyCenter.x, y: _enemyCenter.y, z: _enemyCenter.z },
        direction: { x: _flatAim.x, y: isFinisher ? 0.38 : 0.22, z: _flatAim.z },
        chainDepth: 0,
        isHeavyBreak: isFinisher,
      });
      if (isFinisher) enemy.applyBurn(2.4);

      _dmgEvt.amount = hitDamage;
      _dmgEvt.source = isFinisher ? 'ember_finisher' : 'combo';
      _dmgEvt.targetId = enemy.id;
      _dmgEvt.armorBroken = hadArmor && enemy.armor <= 0;
      _dmgEvt.shieldBroken = false;
      _dmgEvt.x = _enemyCenter.x;
      _dmgEvt.y = _enemyCenter.y;
      _dmgEvt.z = _enemyCenter.z;
      combatEvents.emit('damage_dealt', _dmgEvt);
    }

    const props = dynamicObjects.getProps();
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      if (prop.isHeld) continue;
      _enemyCenter.set(prop.mesh.position.x, prop.mesh.position.y + prop.height * 0.5, prop.mesh.position.z);
      const dist = _enemyCenter.distanceTo(_playerCenter);
      if (dist > MELEE_RANGE + prop.boundingRadius) continue;
      hitAnything = true;
      if (prop.destructible && dynamicObjects.damageProp(prop, hitDamage)) continue;
      const launchSpeed = Math.max(3.5, (isFinisher ? 17 : 11) / prop.weight);
      dynamicObjects.releaseProp(
        prop,
        _knockVec.set(_flatAim.x * launchSpeed, Math.max(2.2, launchSpeed * 0.35), _flatAim.z * launchSpeed),
      );
    }

    this.onAttackHitsCivilian?.(_strikePt, isFinisher ? 2.8 : 1.9, isFinisher ? 'ember_finisher' : 'combo');
    if (this.onMeleeStrikeAt?.(_strikePt, isFinisher ? 2.5 : 2.05, hitDamage)) {
      hitAnything = true;
    }

    if (hitAnything) {
      if (isFinisher) {
        this.sound.playComboFinisher();
        this.cameraShakeRequested = Math.max(this.cameraShakeRequested, 0.3);
        this.startingKit?.spawnShockRing(_strikePt, 0xff6a00, 0.4, 4.2, 0.36);
        this.startingKit?.addHitstop(0.065);
        this.particles.emitBurst(_strikePt, 20, 0xff8c1a, 7.2, 0.4, 7.0, 1.2);
      } else {
        this.sound.playMeleeHit(_strikePt);
        this.cameraShakeRequested = Math.max(this.cameraShakeRequested, 0.14);
        this.startingKit?.spawnShockRing(_strikePt, 0xff8c1a, 0.25, 2.1, 0.22);
      }

      _comboEvt.comboCount = hitIndex + 1;
      _comboEvt.isFinisher = isFinisher;
      _comboEvt.isAirborne = isAirborne;
      _comboEvt.damage = hitDamage;
      _comboEvt.targetId = firstTargetId || 'world';
      combatEvents.emit('combo_hit', _comboEvt);

      this.disturbances.emit(pPos.x, pPos.y + 1, pPos.z, 18, 'combat', 'player');
      this.onMeleeHit?.();
    }

    return true;
  }

  public damagePlayer(
    rawAmount: number,
    playerController: PlayerController,
    knockDir?: THREE.Vector3,
    attacker?: EnemyEntity,
  ): void {
    if (this.invincible || playerController.health <= 0) return;

    const p = playerController.position;
    const hitOrigin = _strikePt.set(p.x, p.y + 1.15, p.z);

    // Check Guard Burn:
    // Within 0.2s of pressing Q -> PERFECT PARRY (zero damage, burns + staggers attacker!)
    if (this.isHoldingGuard && this.guardMeter > 0) {
      if (this.guardPressElapsed <= PERFECT_PARRY_WINDOW) {
        this.parryFlashTimer = 0.35;
        this.sound.playParryBurn();
        this.cameraShakeRequested = Math.max(this.cameraShakeRequested, 0.22);
        this.startingKit?.addHitstop(0.06);
        this.startingKit?.spawnShockRing(p, 0xffaa00, 0.5, 4.4, 0.34);
        this.particles.emitBurst(hitOrigin, 18, 0xff9900, 7.0, 0.38, 4.0, 1.0);
        if (attacker && attacker.isAlive()) {
          attacker.applyBurn(3.5);
          attacker.stunNonLethal(2.1);
        }
        _parryEvt.attackerId = attacker?.id ?? 'unknown';
        _parryEvt.perfect = true;
        _parryEvt.burnApplied = true;
        _parryEvt.x = p.x;
        _parryEvt.y = p.y + 1.1;
        _parryEvt.z = p.z;
        combatEvents.emit('parry', _parryEvt);
        this.onPlayerHit?.(true);
        return;
      }

      // Normal block: reduces damage, drains stamina & guard meter
      const blockDamage = Math.max(1, Math.round(rawAmount * 0.28));
      playerController.health = Math.max(0, playerController.health - blockDamage);
      playerController.stamina = Math.max(0, playerController.stamina - 12);
      this.guardMeter = Math.max(0, this.guardMeter - 22);
      this.sound.playGuardDeflect();
      this.particles.emitBurst(hitOrigin, 10, 0xff8c1a, 4.8, 0.26, 3.0, 0.8);
      this.cameraShakeRequested = Math.max(this.cameraShakeRequested, 0.08);
      this.onPlayerHit?.(true);
      if (playerController.health <= 0) {
        this.respawnTimer = 1.8 * this.rebirthRecoveryMult;
      }
      return;
    }

    playerController.health = Math.max(0, playerController.health - rawAmount);
    this.healthRegenDelay = HEALTH_REGEN_DELAY;
    this.damageFlashTimer = 0.45;
    this.cameraShakeRequested = Math.max(this.cameraShakeRequested, 0.26);
    this.sound.playPlayerHit();
    this.particles.emitBurst(hitOrigin, 12, 0xf87171, 5.0, 0.35, 8, 1.2);
    this.onPlayerHit?.(false);
    if (knockDir) {
      playerController.velocity.x += knockDir.x * 3.8;
      playerController.velocity.z += knockDir.z * 3.8;
    }

    if (playerController.health <= 0) {
      this.respawnTimer = 1.8 * this.rebirthRecoveryMult;
    }
  }

  public reset(): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      this.root.remove(this.projectiles[i].mesh);
    }
    this.projectiles.length = 0;
    this.meleeCooldownTimer = 0;
    this.meleeAnimTimer = 0;
    this.meleeCombo = 0;
    this.comboResetTimer = 0;
    this.comboWindowOpen = false;
    this.comboWindowTimer = 0;
    this.isChargingBlazeFist = false;
    this.blazeFistChargeTime = 0;
    this.isHoldingGuard = false;
    this.guardPressElapsed = 0;
    this.guardMeter = GUARD_MAX_METER;
    this.parryFlashTimer = 0;
    this.quakeCooldownTimer = 0;
    this.diveCharged = false;
    this.damageFlashTimer = 0;
    this.healthRegenDelay = 0;
    this.respawnTimer = 0;
  }

  public resetRespawnTimer(): void {
    this.respawnTimer = 0;
  }

  public update(
    dt: number,
    playerController: PlayerController,
    onAutoRespawn: () => void,
  ): void {
    if (this.meleeCooldownTimer > 0) this.meleeCooldownTimer = Math.max(0, this.meleeCooldownTimer - dt);
    if (this.meleeAnimTimer > 0) this.meleeAnimTimer = Math.max(0, this.meleeAnimTimer - dt);
    if (this.quakeCooldownTimer > 0) this.quakeCooldownTimer = Math.max(0, this.quakeCooldownTimer - dt);
    if (this.parryFlashTimer > 0) this.parryFlashTimer = Math.max(0, this.parryFlashTimer - dt);

    if (this.comboWindowTimer > 0) {
      this.comboWindowTimer = Math.max(0, this.comboWindowTimer - dt);
      if (this.comboWindowTimer <= 0) this.comboWindowOpen = false;
    }
    if (this.comboResetTimer > 0) {
      this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
      if (this.comboResetTimer <= 0) {
        this.meleeCombo = 0;
        this.comboWindowOpen = false;
      }
    }

    if (this.isChargingBlazeFist) {
      this.blazeFistChargeTime = Math.min(BLAZE_FIST_CHARGE_TIME, this.blazeFistChargeTime + dt);
    }

    if (this.isHoldingGuard) {
      this.guardPressElapsed += dt;
      this.guardMeter = Math.max(0, this.guardMeter - 6.5 * dt);
    } else {
      this.guardMeter = Math.min(GUARD_MAX_METER, this.guardMeter + 18 * dt);
    }

    if (this.damageFlashTimer > 0) {
      this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    }

    if (playerController.health <= 0) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) onAutoRespawn();
    } else if (this.healthRegenDelay > 0) {
      this.healthRegenDelay = Math.max(0, this.healthRegenDelay - dt);
    } else if (playerController.health < playerController.maxHealth) {
      playerController.health = Math.min(
        playerController.maxHealth,
        playerController.health + HEALTH_REGEN_PER_SEC * dt,
      );
    }

    const p = playerController.position;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      if (proj.life <= 0) {
        this.root.remove(proj.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      _stepVec.copy(proj.velocity).multiplyScalar(dt);
      const stepDist = _stepVec.length();
      if (stepDist > 0.001) {
        _stepDir.copy(_stepVec).divideScalar(stepDist);
        const wallHit = this.collision.raycastWorld(proj.position, _stepDir, stepDist);
        if (wallHit) {
          this.particles.emitBurst(wallHit.point, 8, proj.isElite ? 0xff2ec4 : 0xff3b30, 4.2, 0.25, 8, 1);
          this.root.remove(proj.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      proj.position.add(_stepVec);
      proj.mesh.position.copy(proj.position);

      // Human shield check when holding an enemy!
      if (this.startingKit?.tryInterceptProjectileWithHumanShield(proj.position, proj.damage)) {
        this.root.remove(proj.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (playerController.health > 0) {
        const horizDist = Math.hypot(proj.position.x - p.x, proj.position.z - p.z);
        if (horizDist <= 0.62 && proj.position.y >= p.y && proj.position.y <= p.y + 1.82) {
          this.damagePlayer(proj.damage, playerController, _stepDir);
          this.root.remove(proj.mesh);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  public dispose(): void {
    this.boltGeo.dispose();
    this.stdBoltMat.dispose();
    this.eliteBoltMat.dispose();
  }
}
