import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { EnemyEntity } from '../enemies/EnemyEntity';
import { DisturbanceBus } from '../events/DisturbanceBus';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerController } from '../player/PlayerController';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { DynamicObjectManager } from '../world/DynamicObjectManager';

interface ActiveProjectile {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  damage: number;
  isElite: boolean;
  life: number;
  attackerId: string;
}

const MELEE_COOLDOWN = 0.42;
const MELEE_RANGE = 3.0;
const MELEE_DAMAGES = [24, 28, 36];
const GUARD_DURATION = 0.65;
const GUARD_COOLDOWN = 0.9;
const HEALTH_REGEN_DELAY = 4.5;
const HEALTH_REGEN_PER_SEC = 6.5;

const _camDir = new THREE.Vector3();
const _toEnemy = new THREE.Vector3();
const _enemyCenter = new THREE.Vector3();
const _playerCenter = new THREE.Vector3();
const _stepVec = new THREE.Vector3();
const _stepDir = new THREE.Vector3();

export class CombatSystem {
  public readonly root = new THREE.Group();
  public invincible = false;
  public damageMultiplier = 1.0;
  public rebirthRecoveryMult = 1.0;
  public onPlayerHit?: (guarded: boolean) => void;
  public onMeleeHit?: () => void;
  public onMeleeStrikeAt?: (pos: THREE.Vector3, radius: number, damage: number) => boolean;
  private readonly projectiles: ActiveProjectile[] = [];
  private readonly boltGeo = new THREE.SphereGeometry(0.11, 8, 6);
  private readonly stdBoltMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  private readonly eliteBoltMat = new THREE.MeshBasicMaterial({ color: 0xff2ec4 });

  private meleeCooldownTimer = 0;
  private meleeAnimTimer = 0;
  private meleeCombo = 0;
  private comboResetTimer = 0;

  private guardTimer = 0;
  private guardCooldownTimer = 0;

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

  public isGuarding(): boolean {
    return this.guardTimer > 0;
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
      this.damagePlayer(
        damage,
        playerController,
        new THREE.Vector3(
          playerController.position.x - origin.x,
          0.3,
          playerController.position.z - origin.z,
        ).normalize(),
      );
    }
  }

  public performMeleeAttack(
    camera: THREE.PerspectiveCamera,
    playerController: PlayerController,
    enemies: readonly EnemyEntity[],
    dynamicObjects: DynamicObjectManager,
  ): boolean {
    if (this.meleeCooldownTimer > 0 || playerController.health <= 0) {
      return false;
    }

    this.meleeCooldownTimer = MELEE_COOLDOWN;
    this.meleeAnimTimer = 0.28;
    const baseDamage = MELEE_DAMAGES[this.meleeCombo % MELEE_DAMAGES.length];
    const hitDamage = Math.round(baseDamage * this.damageMultiplier);
    this.meleeCombo = (this.meleeCombo + 1) % MELEE_DAMAGES.length;
    this.comboResetTimer = 1.1;

    camera.getWorldDirection(_camDir).normalize();
    const flatAim = new THREE.Vector3(_camDir.x, 0, _camDir.z);
    if (flatAim.lengthSq() > 0.001) flatAim.normalize();
    else flatAim.set(0, 0, -1);

    const camYaw = Math.atan2(-_camDir.x, -_camDir.z);
    playerController.faceCameraAim(camYaw, 0.3);
    this.sound.playMeleeSwing();

    const pPos = playerController.position;
    _playerCenter.set(pPos.x, pPos.y + 1.0, pPos.z);

    let hitAnything = false;

    // 1. Check enemies inside melee reach & forward arc
    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy.isAlive() || enemy.isHeld) continue;
      enemy.getWorldCenter(_enemyCenter);
      _toEnemy.subVectors(_enemyCenter, _playerCenter);
      const dist = _toEnemy.length();
      if (dist > MELEE_RANGE + enemy.stats.radius) continue;

      const dir = _toEnemy.clone().divideScalar(Math.max(0.01, dist));
      const horizDir = new THREE.Vector3(dir.x, 0, dir.z);
      if (horizDir.lengthSq() > 0.001) horizDir.normalize();
      const dot = horizDir.dot(flatAim);
      if (dot < 0.25 && dist > 1.2) continue;

      hitAnything = true;
      enemy.onDamage({
        targetId: enemy.id,
        amount: hitDamage,
        sourceAbility: 'melee',
        hitPoint: { x: _enemyCenter.x, y: _enemyCenter.y, z: _enemyCenter.z },
        direction: { x: flatAim.x, y: 0.25, z: flatAim.z },
        chainDepth: 0,
      });
    }

    // 2. Check movable dynamic props (crates, barrels, benches)
    const props = dynamicObjects.getProps();
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      if (prop.isHeld) continue;
      _enemyCenter.set(
        prop.mesh.position.x,
        prop.mesh.position.y + prop.height * 0.5,
        prop.mesh.position.z,
      );
      const dist = _enemyCenter.distanceTo(_playerCenter);
      if (dist > MELEE_RANGE + prop.boundingRadius) continue;
      _toEnemy.subVectors(_enemyCenter, _playerCenter).normalize();
      if (_toEnemy.x * flatAim.x + _toEnemy.z * flatAim.z < 0.3 && dist > 1.3) {
        continue;
      }
      hitAnything = true;
      if (prop.destructible && dynamicObjects.damageProp(prop, hitDamage)) {
        continue;
      }
      const launchSpeed = Math.max(3.5, 11 / prop.weight);
      dynamicObjects.releaseProp(
        prop,
        new THREE.Vector3(
          flatAim.x * launchSpeed,
          Math.max(2.2, launchSpeed * 0.35),
          flatAim.z * launchSpeed,
        ),
      );
      this.particles.emitBurst(_enemyCenter, 10, 0xfbbf24, 5.0, 0.35, 8, 1.5);
    }

    // 3. Check external interactive targets (e.g. Store Hold-Up Suspects)
    const strikeProbe = _playerCenter.clone().addScaledVector(flatAim, 1.65);
    if (this.onMeleeStrikeAt?.(strikeProbe, 2.05, hitDamage)) {
      hitAnything = true;
    }

    if (hitAnything) {
      const strikePt = _playerCenter.clone().addScaledVector(flatAim, 1.4);
      this.sound.playMeleeHit(strikePt);
      this.cameraShakeRequested = Math.max(this.cameraShakeRequested, 0.14);
      this.particles.spawnShockwave(strikePt, 0xf59e0b, 0.25, 2.2, 0.22, Math.PI / 2);
      this.disturbances.emit(pPos.x, pPos.y + 1, pPos.z, 18, 'combat', 'player');
      this.onMeleeHit?.();
    }

    return true;
  }

  public triggerGuard(playerController: PlayerController): boolean {
    if (this.guardCooldownTimer > 0 || playerController.health <= 0) {
      return false;
    }
    this.guardTimer = GUARD_DURATION;
    this.guardCooldownTimer = GUARD_COOLDOWN;
    const p = playerController.position;
    this.particles.spawnShockwave(
      new THREE.Vector3(p.x, p.y + 1.05, p.z),
      0x38bdf8,
      0.4,
      1.7,
      0.28,
      Math.PI / 2,
    );
    return true;
  }

  public damagePlayer(
    rawAmount: number,
    playerController: PlayerController,
    knockDir?: THREE.Vector3,
  ): void {
    if (this.invincible || playerController.health <= 0) return;

    const guarded = this.guardTimer > 0;
    const finalDamage = guarded
      ? Math.max(1, Math.round(rawAmount * 0.3))
      : rawAmount;

    playerController.health = Math.max(0, playerController.health - finalDamage);
    this.healthRegenDelay = HEALTH_REGEN_DELAY;

    const p = playerController.position;
    const hitOrigin = new THREE.Vector3(p.x, p.y + 1.15, p.z);

    if (guarded) {
      this.sound.playGuardDeflect();
      this.particles.emitBurst(hitOrigin, 12, 0x38bdf8, 5.5, 0.3, 4, 1.0);
      this.cameraShakeRequested = Math.max(this.cameraShakeRequested, 0.08);
      this.onPlayerHit?.(true);
    } else {
      this.damageFlashTimer = 0.45;
      this.cameraShakeRequested = Math.max(this.cameraShakeRequested, 0.26);
      this.sound.playPlayerHit();
      this.particles.emitBurst(hitOrigin, 12, 0xf87171, 5.0, 0.35, 8, 1.2);
      this.onPlayerHit?.(false);
      if (knockDir) {
        playerController.velocity.x += knockDir.x * 3.8;
        playerController.velocity.z += knockDir.z * 3.8;
      }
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
    this.guardTimer = 0;
    this.guardCooldownTimer = 0;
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
    if (this.meleeCooldownTimer > 0) {
      this.meleeCooldownTimer = Math.max(0, this.meleeCooldownTimer - dt);
    }
    if (this.meleeAnimTimer > 0) {
      this.meleeAnimTimer = Math.max(0, this.meleeAnimTimer - dt);
    }
    if (this.comboResetTimer > 0) {
      this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
      if (this.comboResetTimer <= 0) this.meleeCombo = 0;
    }
    if (this.guardTimer > 0) {
      this.guardTimer = Math.max(0, this.guardTimer - dt);
    }
    if (this.guardCooldownTimer > 0) {
      this.guardCooldownTimer = Math.max(0, this.guardCooldownTimer - dt);
    }
    if (this.damageFlashTimer > 0) {
      this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    }

    // Player auto-respawn if defeated in combat
    if (playerController.health <= 0) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        onAutoRespawn();
      }
    } else if (this.healthRegenDelay > 0) {
      this.healthRegenDelay = Math.max(0, this.healthRegenDelay - dt);
    } else if (playerController.health < playerController.maxHealth) {
      playerController.health = Math.min(
        playerController.maxHealth,
        playerController.health + HEALTH_REGEN_PER_SEC * dt,
      );
    }

    // Update projectiles with building raycast and player collision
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
          this.particles.emitBurst(
            wallHit.point,
            8,
            proj.isElite ? 0xff2ec4 : 0xff3b30,
            4.2,
            0.25,
            8,
            1,
          );
          this.root.remove(proj.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      proj.position.add(_stepVec);
      proj.mesh.position.copy(proj.position);

      // Check player capsule hit
      if (playerController.health > 0) {
        const horizDist = Math.hypot(proj.position.x - p.x, proj.position.z - p.z);
        if (
          horizDist <= 0.62 &&
          proj.position.y >= p.y &&
          proj.position.y <= p.y + 1.82
        ) {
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
