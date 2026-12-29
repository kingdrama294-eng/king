import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { HumanoidPose, HumanoidRig, SharedHumanoidGeometries } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import {
  DamageableTarget,
  DamageEvent,
  EnemyAIState,
  EnemyClass,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';

export interface EnemyClassStats {
  label: string;
  maxHealth: number;
  moveSpeed: number;
  detectionRange: number;
  attackRange: number;
  preferredRange: number;
  damageMultiplier: number;
  reactionDelay: number;
  attackCooldown: number;
  attackDamage: number;
  retreatRatio: number;
  tkWeight: number;
  tkWeightLabel: 'Medium' | 'Heavy';
  tkLiftCost: number;
  height: number;
  radius: number;
}

export const ENEMY_CLASS_CONFIG: Record<EnemyClass, EnemyClassStats> = {
  standard: {
    label: 'KILLA Security Trooper',
    maxHealth: 100,
    moveSpeed: 4.2,
    detectionRange: 26,
    attackRange: 19,
    preferredRange: 11.5,
    damageMultiplier: 1.0,
    reactionDelay: 0.35,
    attackCooldown: 1.15,
    attackDamage: 9,
    retreatRatio: 0.2,
    tkWeight: 1.8,
    tkWeightLabel: 'Medium',
    tkLiftCost: 18,
    height: 1.78,
    radius: 0.36,
  },
  heavy: {
    label: 'KILLA Riot Juggernaut',
    maxHealth: 220,
    moveSpeed: 2.75,
    detectionRange: 22,
    attackRange: 3.1,
    preferredRange: 2.2,
    damageMultiplier: 0.7,
    reactionDelay: 0.45,
    attackCooldown: 1.55,
    attackDamage: 22,
    retreatRatio: 0.0,
    tkWeight: 3.6,
    tkWeightLabel: 'Heavy',
    tkLiftCost: 30,
    height: 2.04,
    radius: 0.46,
  },
  elite: {
    label: 'KILLA Cyber-Operative',
    maxHealth: 150,
    moveSpeed: 5.5,
    detectionRange: 34,
    attackRange: 24,
    preferredRange: 12.5,
    damageMultiplier: 0.9,
    reactionDelay: 0.16,
    attackCooldown: 0.72,
    attackDamage: 13,
    retreatRatio: 0.18,
    tkWeight: 2.1,
    tkWeightLabel: 'Medium',
    tkLiftCost: 22,
    height: 1.84,
    radius: 0.38,
  },
};

export interface EnemyAttackCallback {
  fireProjectile: (
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    speed: number,
    damage: number,
    isElite: boolean,
    attackerId: string,
  ) => void;
  heavySlam: (
    origin: THREE.Vector3,
    radius: number,
    damage: number,
    attackerId: string,
  ) => void;
  onDefeated: (enemy: EnemyEntity) => void;
}

const _eyePos = new THREE.Vector3();
const _targetEye = new THREE.Vector3();
const _toPlayer = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _probeDir = new THREE.Vector3();
const _muzzlePos = new THREE.Vector3();

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export class EnemyEntity implements DamageableTarget {
  public readonly id: string;
  public readonly enemyClass: EnemyClass;
  public readonly stats: EnemyClassStats;
  public readonly rig: HumanoidRig;
  public readonly position = new THREE.Vector3();
  public readonly velocity = new THREE.Vector3();
  public readonly homePosition = new THREE.Vector3();
  public readonly patrolPoints: THREE.Vector3[];

  public health: number;
  public maxHealth: number;
  public aiState: EnemyAIState = 'Patrolling';
  public facingYaw = 0;

  // Telekinesis & Starting Kit combat properties
  public isHeld = false;
  public isThrown = false;
  public nonLethalThrowFlag = false;
  public armor = 0;
  public maxArmor = 0;
  public guardActive = false;
  public shieldActive = false;
  public readonly weakPointOffset = new THREE.Vector3(0, 1.48, 0);
  public grabbable = true;
  public isHidden = false;
  public isDiscardPlaceholder = false;
  public burnTimer = 0;
  private burnTickAccum = 0;
  public overloadTimer = 0;
  public staggerTimer = 0;
  public awareness = 0;
  public deathTimer = 0;
  public isRemoved = false;

  public lastKnownPlayerPos = new THREE.Vector3();
  public hasSeenPlayer = false;

  private patrolIndex = 0;
  private idleTimer = 0;
  private reactionTimer = 0;
  private attackCooldownTimer = 0;
  private attackAnimTimer = 0;
  private attackHitTriggered = false;
  private strafeSign = Math.random() < 0.5 ? 1 : -1;
  private strafeTimer = 2.0;
  private investigatePos = new THREE.Vector3();
  private investigateTimer = 0;
  private memoryTimer = 0;
  private lastAttackedAt = 999;
  public aiAccumDt = 0;
  public readonly isMindControlled: boolean;
  public readonly nonLethalOnly: boolean;
  public frozen: boolean;
  private mindEyeFade = 1;
  private syncClock = 0;
  private worldBounds = { minX: -910, maxX: 910, minZ: -930, maxZ: 930 };

  // 3D overhead awareness / health bar sprite
  private readonly hudCanvas: HTMLCanvasElement;
  private readonly hudCtx: CanvasRenderingContext2D | null;
  private readonly hudTex: THREE.CanvasTexture;
  private readonly hudMat: THREE.SpriteMaterial;
  private readonly hudSprite: THREE.Sprite;
  private lastHudSignature = '';

  constructor(
    id: string,
    enemyClass: EnemyClass,
    spawnPos: THREE.Vector3,
    patrolPoints: THREE.Vector3[],
    sharedGeos: SharedHumanoidGeometries,
    private readonly collision: CollisionWorld,
    private readonly particles: ParticleEffects,
    private readonly sound: SoundEffects,
    private readonly callbacks: EnemyAttackCallback,
    options?: {
      mindControlled?: boolean;
      nonLethalOnly?: boolean;
      frozen?: boolean;
      syncClockOffset?: number;
      worldBounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
    },
  ) {
    this.id = id;
    this.enemyClass = enemyClass;
    this.stats = ENEMY_CLASS_CONFIG[enemyClass];
    this.maxHealth = this.stats.maxHealth;
    this.health = this.maxHealth;
    this.position.copy(spawnPos);
    this.homePosition.copy(spawnPos);
    this.patrolPoints = patrolPoints.length > 0 ? patrolPoints : [spawnPos.clone()];
    this.isMindControlled = Boolean(options?.mindControlled);
    this.nonLethalOnly = Boolean(options?.nonLethalOnly);
    this.frozen = Boolean(options?.frozen);
    this.syncClock = options?.syncClockOffset ?? 0;
    if (options?.worldBounds) {
      this.worldBounds = { ...options.worldBounds };
    }

    const appearance =
      enemyClass === 'heavy'
        ? {
            skinColor: 0xc2987c,
            shirtColor: 0x1c2b45,
            jacketColor: 0x171e29,
            pantsColor: 0x0b1526,
            hairColor: 0x111111,
            accentColor: 0xff5500,
            scaleX: 1.24,
            scaleY: 1.15,
            scaleZ: 1.24,
            shoulderScale: 1.14,
            hipScale: 1.05,
            armorStyle: 'heavy' as const,
          }
        : enemyClass === 'elite'
          ? {
              skinColor: 0xc99d80,
              shirtColor: 0x13223b,
              jacketColor: 0x141628,
              pantsColor: 0x0b1020,
              hairColor: 0x111111,
              accentColor: 0xff2ec4,
              scaleX: 1.02,
              scaleY: 1.04,
              scaleZ: 1.02,
              shoulderScale: 1.08,
              hipScale: 0.96,
              armorStyle: 'elite' as const,
            }
          : {
              skinColor: 0xd0a284,
              shirtColor: 0x1e293b,
              jacketColor: 0x13223b,
              pantsColor: 0x0f172a,
              hairColor: 0x1c1917,
              accentColor: 0xff2446,
              scaleX: 1.0,
              scaleY: 1.0,
              scaleZ: 1.0,
              shoulderScale: 1.04,
              hipScale: 0.96,
              armorStyle: 'standard' as const,
            };

    this.rig = new HumanoidRig(
      sharedGeos,
      { ...appearance, mindControlled: this.isMindControlled },
      false,
    );
    this.rig.setShadowCasting(false);
    this.rig.root.position.copy(this.position);

    // Overhead world-space awareness & HP bar sprite
    this.hudCanvas = document.createElement('canvas');
    this.hudCanvas.width = 128;
    this.hudCanvas.height = 48;
    this.hudCtx = this.hudCanvas.getContext('2d');
    this.hudTex = new THREE.CanvasTexture(this.hudCanvas);
    this.hudTex.colorSpace = THREE.SRGBColorSpace;
    this.hudMat = new THREE.SpriteMaterial({
      map: this.hudTex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    this.hudSprite = new THREE.Sprite(this.hudMat);
    this.hudSprite.position.set(0, this.stats.height + 0.55, 0);
    this.hudSprite.scale.set(1.35, 0.5, 1);
    this.hudSprite.visible = false;
    this.rig.root.add(this.hudSprite);
  }

  public isAlive(): boolean {
    return (
      this.aiState !== 'Defeated' &&
      this.aiState !== 'Stunned' &&
      this.aiState !== 'KnockedOut' &&
      this.health > 0
    );
  }

  public isStunned(): boolean {
    return this.aiState === 'Stunned';
  }

  public isKnockedOut(): boolean {
    return this.aiState === 'KnockedOut';
  }

  public canBeKnockedOut(): boolean {
    if (this.aiState === 'KnockedOut' || this.aiState === 'Defeated') return false;
    if (this.aiState === 'Stunned') return true;
    return (
      this.nonLethalOnly &&
      (this.aiState === 'Patrolling' ||
        this.aiState === 'Idle' ||
        this.aiState === 'Suspicious')
    );
  }

  public knockOut(): void {
    if (this.aiState === 'KnockedOut' || this.aiState === 'Defeated') return;
    this.aiState = 'KnockedOut';
    this.health = 0;
    this.isHeld = false;
    this.isThrown = false;
    this.frozen = false;
    this.hudSprite.visible = false;
    this.sound?.playEnemyDefeat(this.position);
    this.particles.emitBurst(
      new THREE.Vector3(this.position.x, this.position.y + 0.55, this.position.z),
      10,
      0xa855f7,
      3.5,
      0.45,
      6.0,
      1.0,
    );
    this.callbacks.onDefeated(this);
  }

  public isActivelyHostile(): boolean {
    return (
      this.isAlive() &&
      (this.aiState === 'Alert' ||
        this.aiState === 'Pursuit' ||
        this.aiState === 'Combat' ||
        this.aiState === 'Retreat')
    );
  }

  public getWorldCenter(out: THREE.Vector3): THREE.Vector3 {
    return out.set(
      this.position.x,
      this.position.y + this.stats.height * 0.55,
      this.position.z,
    );
  }

  public beginTelekinesisHold(): void {
    if (!this.isAlive()) return;
    this.isHeld = true;
    this.isThrown = false;
    this.velocity.set(0, 0, 0);
    this.aiState = 'Alert';
    this.hasSeenPlayer = true;
    this.awareness = 1;
  }

  public launchFromTelekinesis(launchVelocity?: THREE.Vector3): void {
    this.isHeld = false;
    if (launchVelocity) {
      this.isThrown = true;
      this.velocity.copy(launchVelocity);
    } else {
      this.isThrown = true;
      this.velocity.set(0, -1, 0);
    }
  }

  public receiveDisturbance(x: number, y: number, z: number, severity: string): void {
    if (!this.isAlive() || this.isHeld) return;
    if (
      this.aiState === 'Patrolling' ||
      this.aiState === 'Idle' ||
      this.aiState === 'Suspicious'
    ) {
      this.investigatePos.set(x, y, z);
      this.investigateTimer = 5.5;
      this.aiState = 'Suspicious';
      this.awareness = Math.max(
        this.awareness,
        severity === 'combat' || severity === 'explosion' ? 0.72 : 0.45,
      );
    }
  }

  public alertToPosition(playerPos: THREE.Vector3): void {
    if (!this.isAlive()) return;
    this.lastKnownPlayerPos.copy(playerPos);
    this.hasSeenPlayer = true;
    this.awareness = 1;
    this.memoryTimer = 8.0;
    if (
      this.aiState === 'Patrolling' ||
      this.aiState === 'Idle' ||
      this.aiState === 'Suspicious'
    ) {
      this.aiState = 'Alert';
      this.reactionTimer = this.stats.reactionDelay;
      this.sound.playEnemyAlert(this.position);
    }
  }

  public applyBurn(durationSec: number): void {
    this.burnTimer = Math.max(this.burnTimer, durationSec);
  }

  public stunNonLethal(durationSec = 3.0): void {
    if (this.aiState === 'Defeated' || this.aiState === 'KnockedOut') return;
    this.isHeld = false;
    this.isThrown = false;
    this.nonLethalThrowFlag = false;
    this.staggerTimer = Math.max(this.staggerTimer, durationSec);
    if (this.health <= 1) {
      this.aiState = 'Stunned';
      this.velocity.set(0, 0, 0);
    }
    this.particles.emitBurst(
      new THREE.Vector3(this.position.x, this.position.y + this.stats.height * 0.85, this.position.z),
      8,
      0xfbbf24,
      3.5,
      0.35,
      4.0,
      0.8,
    );
  }

  /**
   * Sungaze helper: melts armor smoothly without Blaze Fist, breaks shields on Daybreak,
   * and strictly stuns/knocks out guards (never lethal).
   */
  public applySungazeHit(
    damage: number,
    armorMelt: number,
    breaksShield: boolean,
    staggerSec: number,
  ): { armorBroken: boolean; shieldBroken: boolean; knockedOut: boolean } {
    let armorBroken = false;
    let shieldBroken = false;
    let knockedOut = false;

    if (!this.isAlive() || this.isHeld) {
      return { armorBroken, shieldBroken, knockedOut };
    }

    if (this.shieldActive) {
      if (breaksShield) {
        this.shieldActive = false;
        shieldBroken = true;
        this.particles.emitBurst(this.position, 18, 0x38bdf8, 6.5, 0.4, 0.9, 0.8);
        this.sound.playHeavyChunkHit();
      } else {
        this.staggerTimer = Math.max(this.staggerTimer, Math.min(0.2, staggerSec));
        this.sound.playGuardDeflect();
        return { armorBroken, shieldBroken, knockedOut };
      }
    }

    if (this.armor > 0 && armorMelt > 0) {
      this.armor = Math.max(0, this.armor - armorMelt);
      if (this.armor === 0) {
        armorBroken = true;
        this.particles.emitBurst(this.position, 16, 0xff8c1a, 6.0, 0.42, 0.8, 0.85);
        this.sound.playHeavyChunkHit();
      }
    }

    if (staggerSec > 0) {
      this.staggerTimer = Math.max(this.staggerTimer, staggerSec);
    }

    // Apply damage while preserving non-lethal knockout rule on guards
    const effDmg = this.armor > 0 ? damage * 0.4 : damage;
    this.health = Math.max(0, this.health - effDmg);

    if (this.health <= 0) {
      if (this.nonLethalOnly) {
        this.knockOut();
        knockedOut = true;
      } else {
        this.health = 0;
        this.aiState = 'Defeated';
        this.callbacks.onDefeated(this);
      }
    }
    return { armorBroken, shieldBroken, knockedOut };
  }

  public onDamage(event: DamageEvent): void {
    if (!this.isAlive()) return;

    const hitVec = new THREE.Vector3(
      event.hitPoint.x,
      event.hitPoint.y,
      event.hitPoint.z,
    );

    // Shielded enemies (e.g. Shielded Dummy / Drone-type) deflect standard attacks unless shattered by Phoenix Cry
    if (this.shieldActive && !event.isHeavyBreak) {
      this.particles.emitBurst(hitVec, 10, 0x38bdf8, 4.5, 0.28, 3.0, 0.6);
      this.sound.playGuardDeflect();
      return;
    }

    // Armored enemies require Blaze Fist or dive-charged heavy break to shatter armor
    let armorDamageMult = 1.0;
    if (this.armor > 0) {
      if (event.isHeavyBreak) {
        this.armor = 0;
        this.particles.emitBurst(hitVec, 18, 0xffaa00, 7.2, 0.45, 9.0, 1.5);
        this.sound.playHeavyChunkHit();
        this.staggerTimer = Math.max(this.staggerTimer, 0.9);
      } else {
        armorDamageMult = 0.25;
        this.armor = Math.max(0, this.armor - Math.round(event.amount * 0.15));
        this.particles.emitBurst(hitVec, 6, 0x94a3b8, 3.8, 0.22, 5.0, 0.6);
      }
    }

    // Guarded enemies reduce incoming damage until broken
    if (this.guardActive && event.isHeavyBreak) {
      this.guardActive = false;
      this.staggerTimer = Math.max(this.staggerTimer, 1.0);
    }
    const guardMult = this.guardActive ? 0.35 : 1.0;

    const resist =
      event.sourceAbility === 'telekinesis_impact'
        ? 1.0
        : this.stats.damageMultiplier;
    const finalDamage = Math.max(1, Math.round(event.amount * resist * armorDamageMult * guardMult));
    this.health = Math.max(0, this.health - finalDamage);
    this.lastAttackedAt = 0;

    if (event.sourceAbility === 'lightning') {
      this.overloadTimer = 1.4;
      this.staggerTimer = Math.max(this.staggerTimer, 0.38);
      this.particles.emitBurst(hitVec, 14, 0x7dd3fc, 6.5, 0.4, 9.0, 1.5);
    } else if (event.sourceAbility === 'telekinesis_impact') {
      this.staggerTimer = Math.max(this.staggerTimer, 0.85);
      this.particles.emitBurst(hitVec, 14, 0xfbbf24, 6.0, 0.42, 10.0, 1.8);
    } else {
      this.staggerTimer = Math.max(
        this.staggerTimer,
        event.isHeavyBreak ? 0.65 : this.enemyClass === 'heavy' ? 0.18 : 0.34,
      );
      this.particles.emitBurst(hitVec, 10, event.isHeavyBreak ? 0xff7b00 : 0xf87171, 5.2, 0.35, 9.0, 1.2);
    }

    // Knockback on non-held ground targets
    if (!this.isHeld && !this.isThrown) {
      const kbScale = event.isHeavyBreak ? 10.5 : this.enemyClass === 'heavy' ? 2.4 : 4.6;
      this.velocity.x += event.direction.x * kbScale;
      this.velocity.z += event.direction.z * kbScale;
      if (event.isHeavyBreak) {
        this.velocity.y = Math.max(this.velocity.y, 4.2);
      }
    }

    if (this.health <= 0) {
      this.isHeld = false;
      this.isThrown = false;
      this.hudSprite.visible = false;
      if (this.nonLethalOnly || this.nonLethalThrowFlag) {
        this.nonLethalThrowFlag = false;
        this.aiState = 'Stunned';
        this.velocity.set(0, 0, 0);
        this.sound?.playImpactCrash(this.position, false);
        this.particles.emitBurst(
          new THREE.Vector3(this.position.x, this.position.y + 0.75, this.position.z),
          12,
          0xc084fc,
          3.8,
          0.45,
          6.0,
          1.2,
        );
      } else {
        this.aiState = 'Defeated';
        this.deathTimer = 4.5;
        this.sound?.playEnemyDefeat(this.position);
        this.particles.emitBurst(
          new THREE.Vector3(this.position.x, this.position.y + 1.0, this.position.z),
          18,
          0x94a3b8,
          4.5,
          0.55,
          9.0,
          1.5,
        );
        this.callbacks.onDefeated(this);
      }
      return;
    }

    // Check Retreat threshold
    if (
      this.stats.retreatRatio > 0 &&
      this.health / this.maxHealth <= this.stats.retreatRatio
    ) {
      this.aiState = 'Retreat';
    } else if (
      this.aiState === 'Patrolling' ||
      this.aiState === 'Idle' ||
      this.aiState === 'Suspicious'
    ) {
      this.aiState = 'Alert';
      this.reactionTimer = Math.min(0.2, this.stats.reactionDelay);
      this.awareness = 1;
      this.hasSeenPlayer = true;
    }
  }

  public canSeePlayer(playerPos: THREE.Vector3): boolean {
    _eyePos.set(
      this.position.x,
      this.position.y + this.stats.height * 0.85,
      this.position.z,
    );
    _targetEye.set(playerPos.x, playerPos.y + 1.35, playerPos.z);
    _toPlayer.subVectors(_targetEye, _eyePos);
    const dist = _toPlayer.length();
    if (dist > this.stats.detectionRange) return false;
    if (dist < 0.05) return true;
    _toPlayer.divideScalar(dist);

    // Vision cone check when unaware (145 degree front arc, or within 5m proximity sense)
    if (
      this.aiState === 'Patrolling' ||
      this.aiState === 'Idle'
    ) {
      const fwdX = Math.sin(this.facingYaw);
      const fwdZ = Math.cos(this.facingYaw);
      const dot = fwdX * _toPlayer.x + fwdZ * _toPlayer.z;
      if (dot < 0.25 && dist > 5.0) return false;
    }

    const wallHit = this.collision.raycastWorld(_eyePos, _toPlayer, dist);
    if (wallHit && wallHit.distance < dist - 0.55) {
      return false;
    }
    return true;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    isPlayerAlive: boolean,
  ): void {
    if (this.isRemoved) return;

    // 1. Stunned / Knocked Out / Defeated states
    if (this.aiState === 'Stunned') {
      this.hudSprite.visible = false;
      this.rig.root.position.copy(this.position);
      this.rig.updatePose(dt, 'defeated');
      if (this.isMindControlled) {
        this.syncClock += dt;
        this.rig.setMindControlGlow(0.75 + Math.sin(this.syncClock * 5) * 0.25);
      }
      return;
    }

    if (this.aiState === 'KnockedOut') {
      this.hudSprite.visible = false;
      this.mindEyeFade = Math.max(0, this.mindEyeFade - dt * 1.6);
      this.rig.setMindControlGlow(this.mindEyeFade);
      this.rig.root.position.copy(this.position);
      this.rig.updatePose(dt, 'defeated');
      return;
    }

    if (this.aiState === 'Defeated') {
      this.deathTimer -= dt;
      this.rig.updatePose(dt, 'defeated');
      if (this.deathTimer <= 0.8) {
        const s = Math.max(0.01, this.deathTimer / 0.8);
        this.rig.root.scale.setScalar(s);
      }
      if (this.deathTimer <= 0) {
        this.isRemoved = true;
      }
      return;
    }

    if (this.frozen) {
      this.hudSprite.visible = false;
      this.rig.root.position.copy(this.position);
      this.rig.root.rotation.y = this.facingYaw;
      this.rig.updatePose(dt, 'idle', 0, 0, 0);
      if (this.isMindControlled) {
        this.rig.setMindControlGlow(1.0);
      }
      return;
    }

    this.lastAttackedAt += dt;
    if (this.overloadTimer > 0) this.overloadTimer = Math.max(0, this.overloadTimer - dt);
    if (this.attackCooldownTimer > 0) {
      this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);
    }

    // Burn DOT tick (orange flame particles, non-lethal friendly)
    if (this.burnTimer > 0 && this.isAlive()) {
      this.burnTimer = Math.max(0, this.burnTimer - dt);
      this.burnTickAccum += dt;
      if (this.burnTickAccum >= 0.48) {
        this.burnTickAccum = 0;
        this.particles.emitBurst(
          new THREE.Vector3(this.position.x, this.position.y + 1.15, this.position.z),
          4,
          0xff7b00,
          2.6,
          0.26,
          2.0,
          0.5,
        );
        if (this.health > 4) {
          this.health = Math.max(1, this.health - 4);
        }
      }
    }

    // 2. Telekinesis held or thrown physics override
    if (this.isHeld) {
      this.rig.root.position.copy(this.position);
      this.rig.updatePose(dt, 'held');
      this.updateOverheadHud(playerPos);
      return;
    }

    if (this.isThrown) {
      this.velocity.y -= 22.0 * dt;
      this.position.addScaledVector(this.velocity, dt);
      this.position.x = THREE.MathUtils.clamp(
        this.position.x,
        this.worldBounds.minX,
        this.worldBounds.maxX,
      );
      this.position.z = THREE.MathUtils.clamp(
        this.position.z,
        this.worldBounds.minZ,
        this.worldBounds.maxZ,
      );

      const res = this.collision.resolvePropBox(
        this.position,
        this.velocity,
        this.stats.radius,
        this.stats.height,
        this.stats.radius,
        '',
        0.22,
      );

      if (res.hit && res.impactSpeed > 6.0) {
        const impactDamage = Math.round(res.impactSpeed * 2.8);
        this.sound.playImpactCrash(this.position, res.impactSpeed > 13);
        this.onDamage({
          targetId: this.id,
          amount: impactDamage,
          sourceAbility: 'telekinesis_impact',
          hitPoint: {
            x: this.position.x,
            y: this.position.y + this.stats.height * 0.5,
            z: this.position.z,
          },
          direction: {
            x: -Math.sign(this.velocity.x || 1),
            y: 0.4,
            z: -Math.sign(this.velocity.z || 1),
          },
          chainDepth: 0,
        });
      }

      if (res.grounded && Math.hypot(this.velocity.x, this.velocity.z) < 2.2) {
        this.isThrown = false;
        this.nonLethalThrowFlag = false;
        this.velocity.set(0, 0, 0);
      }

      this.rig.root.position.copy(this.position);
      this.rig.updatePose(dt, 'stagger');
      this.updateOverheadHud(playerPos);
      return;
    }

    // 3. Stagger recovery
    if (this.staggerTimer > 0) {
      this.staggerTimer = Math.max(0, this.staggerTimer - dt);
      this.applyGroundMovement(dt, 0, 0);
      this.rig.root.position.copy(this.position);
      this.rig.root.rotation.y = this.facingYaw;
      this.rig.updatePose(dt, 'stagger');
      this.updateOverheadHud(playerPos);
      return;
    }

    // 4. Sensory perception check
    const canSee = isPlayerAlive && this.canSeePlayer(playerPos);
    const distToPlayer = Math.hypot(
      playerPos.x - this.position.x,
      playerPos.z - this.position.z,
    );
    const altDiff = playerPos.y - this.position.y;

    if (canSee) {
      this.lastKnownPlayerPos.copy(playerPos);
      this.hasSeenPlayer = true;
      this.memoryTimer = 8.5;

      if (
        this.aiState === 'Patrolling' ||
        this.aiState === 'Idle' ||
        this.aiState === 'Suspicious'
      ) {
        const sightGain = distToPlayer < 12 ? 2.4 : 1.35;
        this.awareness = Math.min(1, this.awareness + sightGain * dt);
        if (this.awareness >= 1) {
          this.aiState = 'Alert';
          this.reactionTimer = this.stats.reactionDelay;
          this.sound.playEnemyAlert(this.position);
        } else if (this.awareness > 0.25 && this.aiState !== 'Suspicious') {
          this.aiState = 'Suspicious';
          this.investigatePos.copy(playerPos);
          this.investigateTimer = 4.5;
        }
      }
    } else {
      if (this.memoryTimer > 0) {
        this.memoryTimer = Math.max(0, this.memoryTimer - dt);
      }
      if (this.aiState === 'Patrolling' || this.aiState === 'Idle') {
        this.awareness = Math.max(0, this.awareness - 0.35 * dt);
      }
    }

    // Reset to patrol if player respawned/far gone
    if (!isPlayerAlive && this.isActivelyHostile()) {
      this.aiState = 'Patrolling';
      this.awareness = 0;
      this.hasSeenPlayer = false;
    }

    // 5. State Machine Behavior
    let desiredMoveX = 0;
    let desiredMoveZ = 0;
    let desiredSpeed = 0;
    let pose: HumanoidPose = 'idle';
    let attackProgress = 0;

    if (this.attackAnimTimer > 0) {
      this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
      const totalSwing = 0.45;
      attackProgress = 1 - this.attackAnimTimer / totalSwing;
      if (
        this.enemyClass === 'heavy' &&
        !this.attackHitTriggered &&
        attackProgress >= 0.48
      ) {
        this.attackHitTriggered = true;
        this.callbacks.heavySlam(
          this.position,
          this.stats.attackRange + 0.65,
          this.stats.attackDamage,
          this.id,
        );
      }
    }

    switch (this.aiState) {
      case 'Patrolling': {
        const wp = this.patrolPoints[this.patrolIndex];
        const dx = wp.x - this.position.x;
        const dz = wp.z - this.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.8) {
          this.patrolIndex = (this.patrolIndex + 1) % this.patrolPoints.length;
          this.aiState = 'Idle';
          this.idleTimer = this.isMindControlled ? 1.8 : 1.6 + Math.random() * 1.8;
        } else {
          desiredMoveX = dx / d;
          desiredMoveZ = dz / d;
          desiredSpeed = this.stats.moveSpeed * (this.isMindControlled ? 0.44 : 0.42);
          pose = 'walk';
        }
        break;
      }

      case 'Idle': {
        this.idleTimer -= dt;
        pose = 'idle';
        if (this.idleTimer <= 0) {
          this.aiState = 'Patrolling';
        }
        break;
      }

      case 'Suspicious': {
        this.investigateTimer -= dt;
        const dx = this.investigatePos.x - this.position.x;
        const dz = this.investigatePos.z - this.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 2.2) {
          desiredMoveX = dx / d;
          desiredMoveZ = dz / d;
          desiredSpeed = this.stats.moveSpeed * 0.56;
          pose = 'walk';
        } else {
          pose = 'idle';
        }
        if (this.investigateTimer <= 0) {
          this.awareness = 0;
          this.aiState = 'Patrolling';
        }
        break;
      }

      case 'Alert': {
        this.reactionTimer -= dt;
        this.facePoint(this.lastKnownPlayerPos, dt, 12);
        pose = 'combatAim';
        if (this.reactionTimer <= 0) {
          if (
            this.stats.retreatRatio > 0 &&
            this.health / this.maxHealth <= this.stats.retreatRatio
          ) {
            this.aiState = 'Retreat';
          } else {
            this.aiState = 'Pursuit';
          }
        }
        break;
      }

      case 'Pursuit': {
        if (!canSee && this.memoryTimer <= 0) {
          this.aiState = 'Suspicious';
          this.investigatePos.copy(this.lastKnownPlayerPos);
          this.investigateTimer = 4.0;
          this.awareness = 0.6;
          break;
        }

        const targetPt = canSee ? playerPos : this.lastKnownPlayerPos;
        const dx = targetPt.x - this.position.x;
        const dz = targetPt.z - this.position.z;
        const d = Math.hypot(dx, dz);

        if (canSee && d <= this.stats.attackRange) {
          // If Heavy and player is flying high out of melee reach, stay alert/reposition rather than impossible slam
          if (!(this.enemyClass === 'heavy' && altDiff > 3.2)) {
            this.aiState = 'Combat';
            break;
          }
        }

        if (d > 1.2) {
          const steered = this.steerAroundObstacles(dx / d, dz / d);
          desiredMoveX = steered.x;
          desiredMoveZ = steered.z;
          desiredSpeed = this.stats.moveSpeed;
          pose = 'run';
        }
        break;
      }

      case 'Combat': {
        if (!canSee) {
          if (this.memoryTimer > 0) {
            this.aiState = 'Pursuit';
          } else {
            this.aiState = 'Patrolling';
          }
          break;
        }

        if (
          this.stats.retreatRatio > 0 &&
          this.health / this.maxHealth <= this.stats.retreatRatio
        ) {
          this.aiState = 'Retreat';
          break;
        }

        this.facePoint(playerPos, dt, 14);
        const dx = playerPos.x - this.position.x;
        const dz = playerPos.z - this.position.z;
        const d = Math.max(0.01, Math.hypot(dx, dz));
        const nx = dx / d;
        const nz = dz / d;

        if (this.enemyClass === 'heavy') {
          if (altDiff > 3.2) {
            // Player is flying overhead — Heavy circles cleanly instead of impossible vertical slam
            desiredMoveX = -nz * this.strafeSign;
            desiredMoveZ = nx * this.strafeSign;
            desiredSpeed = this.stats.moveSpeed * 0.7;
            pose = 'walk';
          } else if (d > this.stats.attackRange) {
            this.aiState = 'Pursuit';
          } else if (this.attackCooldownTimer <= 0 && this.attackAnimTimer <= 0) {
            this.attackAnimTimer = 0.45;
            this.attackHitTriggered = false;
            this.attackCooldownTimer = this.stats.attackCooldown;
          }
          if (this.attackAnimTimer > 0) {
            pose = 'meleeStrike';
          } else if (pose === 'idle') {
            pose = 'combatAim';
          }
        } else {
          // Ranged Standard & Elite combat spacing & strafing
          this.strafeTimer -= dt;
          if (this.strafeTimer <= 0) {
            this.strafeSign *= -1;
            this.strafeTimer = 1.6 + Math.random() * 1.4;
          }

          if (d > this.stats.attackRange + 2.0) {
            this.aiState = 'Pursuit';
            break;
          }

          const strafeX = -nz * this.strafeSign;
          const strafeZ = nx * this.strafeSign;

          if (d < 5.0) {
            // Back away while shooting (Elite backs off quicker)
            const backSpeed = this.enemyClass === 'elite' ? 0.85 : 0.55;
            desiredMoveX = -nx * 0.85 + strafeX * 0.45;
            desiredMoveZ = -nz * 0.85 + strafeZ * 0.45;
            desiredSpeed = this.stats.moveSpeed * backSpeed;
            pose = 'walk';
          } else if (d > this.stats.preferredRange + 2.5) {
            desiredMoveX = nx * 0.65 + strafeX * 0.45;
            desiredMoveZ = nz * 0.65 + strafeZ * 0.45;
            desiredSpeed = this.stats.moveSpeed * 0.7;
            pose = 'walk';
          } else {
            desiredMoveX = strafeX;
            desiredMoveZ = strafeZ;
            desiredSpeed = this.stats.moveSpeed * 0.48;
            pose = 'combatAim';
          }

          // Fire only if elevation angle is realistic & LOS clear
          const totalDist3D = Math.hypot(d, altDiff);
          const elevAngle = Math.abs(Math.atan2(altDiff, d));
          if (
            this.attackCooldownTimer <= 0 &&
            elevAngle < 1.05 &&
            totalDist3D <= this.stats.attackRange + 4
          ) {
            this.rig.getMuzzleWorldPosition(_muzzlePos);
            const aimTarget = new THREE.Vector3(
              playerPos.x,
              playerPos.y + 1.25,
              playerPos.z,
            );
            const shotDir = aimTarget.sub(_muzzlePos).normalize();
            // Slight realistic spread (Elite tighter than Standard)
            const spread = this.enemyClass === 'elite' ? 0.028 : 0.06;
            shotDir.x += (Math.random() - 0.5) * spread;
            shotDir.y += (Math.random() - 0.5) * spread * 0.6;
            shotDir.z += (Math.random() - 0.5) * spread;
            shotDir.normalize();

            this.callbacks.fireProjectile(
              _muzzlePos.clone(),
              shotDir,
              this.enemyClass === 'elite' ? 29 : 23,
              this.stats.attackDamage,
              this.enemyClass === 'elite',
              this.id,
            );
            this.attackCooldownTimer = this.stats.attackCooldown;
          }
          if (desiredSpeed > 0.2 && pose === 'walk') {
            pose = 'combatAim';
          }
        }
        break;
      }

      case 'Retreat': {
        const dx = this.position.x - playerPos.x;
        const dz = this.position.z - playerPos.z;
        const d = Math.max(0.01, Math.hypot(dx, dz));
        if (d < 24) {
          const steered = this.steerAroundObstacles(dx / d, dz / d);
          desiredMoveX = steered.x;
          desiredMoveZ = steered.z;
          desiredSpeed = this.stats.moveSpeed * 0.95;
          pose = 'run';
        } else {
          // Hold at safe distance & fire opportunistically if LOS is open
          this.facePoint(playerPos, dt, 10);
          pose = 'combatAim';
          if (canSee && this.attackCooldownTimer <= 0 && this.enemyClass !== 'heavy') {
            this.rig.getMuzzleWorldPosition(_muzzlePos);
            const aimDir = new THREE.Vector3(
              playerPos.x - _muzzlePos.x,
              playerPos.y + 1.2 - _muzzlePos.y,
              playerPos.z - _muzzlePos.z,
            ).normalize();
            this.callbacks.fireProjectile(
              _muzzlePos.clone(),
              aimDir,
              24,
              this.stats.attackDamage,
              this.enemyClass === 'elite',
              this.id,
            );
            this.attackCooldownTimer = this.stats.attackCooldown * 1.3;
          }
        }
        break;
      }
    }

    this.applyGroundMovement(dt, desiredMoveX * desiredSpeed, desiredMoveZ * desiredSpeed);

    const prevYaw = this.facingYaw;
    if (
      desiredSpeed > 0.2 &&
      this.aiState !== 'Combat' &&
      this.aiState !== 'Alert'
    ) {
      const moveYaw = Math.atan2(desiredMoveX, desiredMoveZ);
      this.facingYaw += shortestAngleDiff(this.facingYaw, moveYaw) * (1 - Math.exp(-10 * dt));
    }

    const lod =
      this.isActivelyHostile() || distToPlayer < 28
        ? 0
        : distToPlayer < 60
          ? 1
          : 2;
    this.rig.setDetailLevel(lod);

    const turnRate = dt > 1e-4 ? shortestAngleDiff(prevYaw, this.facingYaw) / dt : 0;
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.facingYaw;
    this.rig.updatePose(
      dt,
      pose,
      Math.hypot(this.velocity.x, this.velocity.z),
      attackProgress,
      turnRate,
    );
    this.updateOverheadHud(playerPos);
  }

  private facePoint(pt: THREE.Vector3, dt: number, rate: number): void {
    const yaw = Math.atan2(pt.x - this.position.x, pt.z - this.position.z);
    this.facingYaw += shortestAngleDiff(this.facingYaw, yaw) * (1 - Math.exp(-rate * dt));
  }

  private steerAroundObstacles(dirX: number, dirZ: number): { x: number; z: number } {
    _eyePos.set(this.position.x, this.position.y + 0.9, this.position.z);
    _probeDir.set(dirX, 0, dirZ).normalize();
    const frontHit = this.collision.raycastWorld(_eyePos, _probeDir, 2.2);
    if (!frontHit) {
      return { x: dirX, z: dirZ };
    }

    // Test +/- 45 degree whiskers to steer cleanly around buildings/props
    const cos45 = 0.7071;
    const sin45 = 0.7071;
    const leftX = dirX * cos45 - dirZ * sin45;
    const leftZ = dirX * sin45 + dirZ * cos45;
    _probeDir.set(leftX, 0, leftZ).normalize();
    const leftHit = this.collision.raycastWorld(_eyePos, _probeDir, 2.6);

    const rightX = dirX * cos45 + dirZ * sin45;
    const rightZ = -dirX * sin45 + dirZ * cos45;
    _probeDir.set(rightX, 0, rightZ).normalize();
    const rightHit = this.collision.raycastWorld(_eyePos, _probeDir, 2.6);

    const leftClear = leftHit ? leftHit.distance : 2.6;
    const rightClear = rightHit ? rightHit.distance : 2.6;
    if (leftClear >= rightClear) {
      return { x: leftX, z: leftZ };
    }
    return { x: rightX, z: rightZ };
  }

  private applyGroundMovement(dt: number, targetVx: number, targetVz: number): void {
    const blend = 1 - Math.exp(-10 * dt);
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVx, blend);
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVz, blend);
    this.velocity.y = Math.max(-24, this.velocity.y - 22 * dt);

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    this.position.y += this.velocity.y * dt;

    this.position.x = THREE.MathUtils.clamp(
      this.position.x,
      this.worldBounds.minX,
      this.worldBounds.maxX,
    );
    this.position.z = THREE.MathUtils.clamp(
      this.position.z,
      this.worldBounds.minZ,
      this.worldBounds.maxZ,
    );

    this.collision.resolveCharacter(
      this.position,
      this.velocity,
      this.stats.radius,
      this.stats.height,
      0.28,
      true,
      true,
    );
  }

  private updateOverheadHud(playerPos: THREE.Vector3): void {
    if (!this.isAlive() || !this.hudCtx) {
      this.hudSprite.visible = false;
      return;
    }

    const distSq =
      (playerPos.x - this.position.x) ** 2 +
      (playerPos.z - this.position.z) ** 2;
    const showHp = this.health < this.maxHealth || this.isActivelyHostile();
    const showAwareness = this.aiState === 'Suspicious' || this.aiState === 'Alert';

    if (distSq > 38 * 38 || (!showHp && !showAwareness)) {
      this.hudSprite.visible = false;
      return;
    }

    this.hudSprite.visible = true;
    const hpRatio = Math.max(0, Math.min(1, this.health / this.maxHealth));
    const sig = `${this.aiState}:${Math.round(hpRatio * 40)}:${showAwareness}`;
    if (sig === this.lastHudSignature) return;
    this.lastHudSignature = sig;

    const ctx = this.hudCtx;
    ctx.clearRect(0, 0, 128, 48);

    // Awareness marker (? or !)
    if (this.aiState === 'Suspicious') {
      ctx.font = 'bold 17px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('? SCAN', 64, 18);
    } else if (this.aiState === 'Alert' || this.aiState === 'Combat' || this.aiState === 'Pursuit') {
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = this.aiState === 'Alert' ? '#fbbf24' : '#ff2446';
      ctx.fillText(
        this.enemyClass === 'heavy'
          ? '! JUGGERNAUT'
          : this.enemyClass === 'elite'
            ? '! OPERATIVE'
            : '! KILLA-SEC',
        64,
        17,
      );
    }

    // Compact tactical health bar
    if (showHp) {
      ctx.fillStyle = 'rgba(11, 21, 38, 0.9)';
      ctx.fillRect(14, 26, 100, 12);
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(14.5, 26.5, 99, 11);
      ctx.fillStyle =
        this.enemyClass === 'heavy'
          ? '#ff7b00'
          : this.enemyClass === 'elite'
            ? '#ff2ec4'
            : '#ff2446';
      ctx.fillRect(17, 29, Math.round(94 * hpRatio), 6);
    }

    this.hudTex.needsUpdate = true;
  }

  public dispose(): void {
    this.rig.dispose();
    this.hudTex.dispose();
    this.hudMat.dispose();
  }
}
