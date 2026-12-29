import * as THREE from 'three';
import { BALANCE } from '../config/BalanceConfig';
import { VaultDiscardAIState, VaultDiscardKind } from '../types';

const _toPlayer = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _moveDir = new THREE.Vector3();

export interface VaultDiscardOptions {
  id: string;
  kind: VaultDiscardKind;
  roomId: string;
  position: THREE.Vector3;
  patrolPoints: THREE.Vector3[];
  scriptedPassOnly?: boolean;
  startOnCeiling?: boolean;
  hintItemPos?: THREE.Vector3;
}

/**
 * Stylized, non-gory composite Awakened Discard entity.
 * Reusable across Mission 7 Parts A/B/C and the Training Yard.
 * Discards are NEVER killed — hitting 0 HP knocks them out cleanly.
 */
export class VaultDiscardEntity {
  public readonly id: string;
  public readonly kind: VaultDiscardKind;
  public readonly roomId: string;
  public readonly root = new THREE.Group();
  public readonly bodyGroup = new THREE.Group();
  public readonly position = new THREE.Vector3();

  public hp: number;
  public readonly maxHp: number;
  public agitation = 0.25;
  public state: VaultDiscardAIState = 'patrol';
  public yaw = 0;

  public scriptedPassOnly: boolean;
  public readonly patrolPoints: THREE.Vector3[];
  public patrolIndex = 0;
  public readonly hintItemPos?: THREE.Vector3;

  private readonly investigateTarget = new THREE.Vector3();
  private searchTimer = 0;
  private attackCooldown = 0;
  private stunTimer = 0;
  private chargeTimer = 0;
  private chargeCooldown = 0;
  private chargeDir = new THREE.Vector3(0, 0, 1);
  private clingCeiling = false;
  private dropVelocityY = 0;
  private animPhase = Math.random() * Math.PI * 2;
  private hitFlashTimer = 0;
  private puppetTimer = 0;
  private puppetTriedNoticeSent = false;

  // Composite silhouette meshes
  private readonly torsoMesh: THREE.Mesh;
  private readonly headMesh: THREE.Mesh;
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly bodyMat: THREE.MeshStandardMaterial;
  private readonly clothMat: THREE.MeshStandardMaterial;

  // World-space rings (agitation + Heat Sight / Dev debug)
  private readonly agitationRing: THREE.Mesh;
  private readonly agitationMat: THREE.MeshBasicMaterial;
  private readonly hearRing: THREE.Mesh;
  private readonly sightCone: THREE.Mesh;
  private readonly debugMatHear: THREE.MeshBasicMaterial;
  private readonly debugMatSight: THREE.MeshBasicMaterial;

  // Owned resources for complete disposal
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];

  public readonly hearingRadius: number;
  public readonly sightRange: number;
  public readonly sightHalfAngleRad: number;
  public readonly damage: number;
  public readonly attackRange: number;
  public readonly calmRewardKindling: number;
  private readonly patrolSpeed: number;
  private readonly chaseSpeed: number;
  private readonly attackCooldownMax: number;
  private readonly searchDurationSec: number;
  private readonly baseY: number;

  constructor(opts: VaultDiscardOptions) {
    this.id = opts.id;
    this.kind = opts.kind;
    this.roomId = opts.roomId;
    this.scriptedPassOnly = Boolean(opts.scriptedPassOnly);
    this.patrolPoints = opts.patrolPoints.map((p) => p.clone());
    this.hintItemPos = opts.hintItemPos?.clone();
    this.baseY = opts.position.y;
    this.position.copy(opts.position);
    this.root.position.copy(opts.position);

    const cfg = BALANCE.vault.discards[opts.kind];
    this.maxHp = cfg.hp;
    this.hp = cfg.hp;
    this.hearingRadius = cfg.hearingRadius;
    this.sightRange = cfg.sightRange;
    this.sightHalfAngleRad = cfg.sightHalfAngleRad;
    this.damage = cfg.damage;
    this.attackRange = cfg.attackRange;
    this.calmRewardKindling = cfg.calmKindlingReward;
    this.patrolSpeed = cfg.patrolSpeed;
    this.chaseSpeed = cfg.chaseSpeed;
    this.attackCooldownMax = cfg.attackCooldownSec;
    this.searchDurationSec = cfg.searchDurationSec;

    const palette =
      opts.kind === 'wanderer'
        ? { skin: 0x3b3f4a, cloth: 0x62666e, eye: 0xfde68a, scale: 1.0 }
        : opts.kind === 'climber'
          ? { skin: 0x2f3742, cloth: 0x4b5563, eye: 0x99f6e4, scale: 0.92 }
          : { skin: 0x2c2832, cloth: 0x52525b, eye: 0xfb923c, scale: 1.48 };

    this.bodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: palette.skin,
        roughness: 0.88,
        metalness: 0.08,
      }),
    );
    this.clothMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: palette.cloth,
        roughness: 0.95,
        metalness: 0.02,
      }),
    );
    this.eyeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: palette.eye,
      }),
    );

    const s = palette.scale;
    // Primary silhouette: hunched torso + pelvis + tattered lab wrap
    const pelvis = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.46 * s, 0.24 * s, 0.28 * s)),
      this.clothMat,
    );
    pelvis.position.set(0, 0.92 * s, 0);

    const legGeo = this.trackGeo(new THREE.CapsuleGeometry(0.11 * s, 0.62 * s, 4, 8));
    const legL = new THREE.Mesh(legGeo, this.bodyMat);
    legL.position.set(-0.15 * s, 0.44 * s, 0);
    const legR = new THREE.Mesh(legGeo, this.bodyMat);
    legR.position.set(0.15 * s, 0.44 * s, 0);

    this.torsoMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(opts.kind === 'hulk' ? 0.82 * s : 0.56 * s, 0.72 * s, 0.36 * s)),
      this.bodyMat,
    );
    this.torsoMesh.position.set(0, 1.32 * s, 0.08 * s);
    this.torsoMesh.rotation.x = opts.kind === 'wanderer' ? 0.34 : opts.kind === 'climber' ? 0.52 : 0.22;

    const ragBand = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(opts.kind === 'hulk' ? 0.86 * s : 0.6 * s, 0.3 * s, 0.4 * s)),
      this.clothMat,
    );
    ragBand.position.set(0, 1.18 * s, 0.06 * s);

    // Head drooping slightly forward with two faint pale eyes
    this.headMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.2 * s, 10, 10)),
      this.bodyMat,
    );
    this.headMesh.scale.set(0.92, 1.05, 1.0);
    this.headMesh.position.set(0, 1.72 * s, 0.22 * s);

    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.032 * s, 6, 6));
    const eyeL = new THREE.Mesh(eyeGeo, this.eyeMat);
    eyeL.position.set(-0.07 * s, 0.03 * s, 0.16 * s);
    const eyeR = new THREE.Mesh(eyeGeo, this.eyeMat);
    eyeR.position.set(0.07 * s, 0.03 * s, 0.16 * s);
    this.headMesh.add(eyeL, eyeR);

    // Shoulders & long arms pivoted at top
    const armLen = opts.kind === 'hulk' ? 1.12 * s : opts.kind === 'climber' ? 0.92 * s : 0.68 * s;
    const armGeo = this.trackGeo(new THREE.CapsuleGeometry(opts.kind === 'hulk' ? 0.12 * s : 0.075 * s, armLen, 4, 8));
    armGeo.translate(0, -armLen * 0.5, 0);

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-(opts.kind === 'hulk' ? 0.52 * s : 0.35 * s), 1.56 * s, 0.1 * s);
    this.leftArm.add(new THREE.Mesh(armGeo, this.bodyMat));

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(opts.kind === 'hulk' ? 0.52 * s : 0.35 * s, 1.56 * s, 0.1 * s);
    this.rightArm.add(new THREE.Mesh(armGeo, this.bodyMat));

    // Faint ID collar tag for lore grounding (non-gory)
    const collar = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.18 * s, 0.025 * s, 6, 14)),
      this.clothMat,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 1.62 * s, 0.14 * s);

    this.bodyGroup.add(pelvis, legL, legR, this.torsoMesh, ragBand, this.headMesh, this.leftArm, this.rightArm, collar);
    this.root.add(this.bodyGroup);

    // Overhead Agitation Ring
    this.agitationMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const agGeo = this.trackGeo(new THREE.RingGeometry(0.32, 0.44, 24));
    agGeo.rotateX(-Math.PI / 2);
    this.agitationRing = new THREE.Mesh(agGeo, this.agitationMat);
    this.agitationRing.position.set(0, 2.35 * s, 0);
    this.agitationRing.visible = false;
    this.root.add(this.agitationRing);

    // Heat Sight / Debug: Hearing Radius Ring
    this.debugMatHear = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const hGeo = this.trackGeo(new THREE.RingGeometry(this.hearingRadius - 0.12, this.hearingRadius, 36));
    hGeo.rotateX(-Math.PI / 2);
    this.hearRing = new THREE.Mesh(hGeo, this.debugMatHear);
    this.hearRing.position.set(0, 0.08, 0);
    this.hearRing.visible = false;
    this.root.add(this.hearRing);

    // Heat Sight / Debug: Narrow Sight Cone
    this.debugMatSight = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const sGeo = this.trackGeo(
      new THREE.CircleGeometry(this.sightRange, 16, Math.PI * 0.5 - this.sightHalfAngleRad, this.sightHalfAngleRad * 2),
    );
    sGeo.rotateX(-Math.PI / 2);
    sGeo.rotateY(Math.PI);
    this.sightCone = new THREE.Mesh(sGeo, this.debugMatSight);
    this.sightCone.position.set(0, 0.11, 0);
    this.sightCone.visible = false;
    this.root.add(this.sightCone);

    if (opts.kind === 'climber' && opts.startOnCeiling) {
      this.clingCeiling = true;
      this.position.y = this.baseY + BALANCE.vault.discards.climber.dropHeight;
      this.bodyGroup.rotation.x = Math.PI;
      this.root.position.copy(this.position);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  public isActiveHostile(): boolean {
    return this.state !== 'calmed' && this.state !== 'knocked_out';
  }

  public canBeSoothedSlowly(): boolean {
    if (!this.isActiveHostile()) return false;
    return this.state === 'stunned' || this.state === 'patrol' || this.state === 'investigate' || this.state === 'search';
  }

  public hearNoise(origin: THREE.Vector3, level: number): void {
    if (!this.isActiveHostile() || this.scriptedPassOnly) return;
    if (this.state === 'chase' || this.state === 'stunned') return;
    const dist = this.position.distanceTo(origin);
    const effectiveHear = Math.max(this.hearingRadius, (level / 100) * BALANCE.vault.noise.maxHearRadiusMeters);
    if (dist <= effectiveHear && level >= 20) {
      this.investigateTarget.copy(origin);
      this.state = 'investigate';
      this.agitation = Math.min(1, this.agitation + 0.3);
      if (this.clingCeiling) this.dropFromCeiling();
    }
  }

  public dropFromCeiling(): void {
    if (!this.clingCeiling) return;
    this.clingCeiling = false;
    this.dropVelocityY = -2.0;
    this.bodyGroup.rotation.x = 0;
  }

  public applyDamage(amount: number, isHeavyOrDive = false): { knockedOut: boolean; staggered: boolean } {
    if (!this.isActiveHostile()) return { knockedOut: false, staggered: false };
    this.scriptedPassOnly = false;
    if (this.clingCeiling) this.dropFromCeiling();

    let effective = amount;
    let staggered = false;
    if (this.kind === 'hulk') {
      if (isHeavyOrDive) {
        this.stunTimer = 2.6;
        this.state = 'stunned';
        this.chargeTimer = 0;
        staggered = true;
      } else {
        effective *= 0.65;
      }
    } else if (isHeavyOrDive) {
      this.stunTimer = 2.0;
      this.state = 'stunned';
      staggered = true;
    }

    this.hp = Math.max(0, this.hp - effective);
    this.hitFlashTimer = 0.2;
    this.agitation = 1.0;

    if (this.hp <= 0) {
      this.knockOut();
      return { knockedOut: true, staggered: true };
    }
    if (this.state !== 'stunned') {
      this.state = 'chase';
    }
    return { knockedOut: false, staggered };
  }

  public calm(): boolean {
    if (!this.isActiveHostile()) return false;
    this.state = 'calmed';
    this.scriptedPassOnly = false;
    this.agitation = 0;
    this.clingCeiling = false;
    this.position.y = this.baseY;
    this.bodyGroup.rotation.x = 0;
    this.bodyGroup.position.y = -0.35;
    this.torsoMesh.rotation.x = 0.15;
    this.eyeMat.color.setHex(0x86efac);
    this.bodyMat.emissive.setHex(0x0a2e16);
    this.bodyMat.emissiveIntensity = 0.35;
    this.agitationRing.visible = false;
    this.hearRing.visible = false;
    this.sightCone.visible = false;
    return true;
  }

  public knockOut(): boolean {
    if (this.state === 'knocked_out') return false;
    this.state = 'knocked_out';
    this.hp = 0;
    this.agitation = 0;
    this.clingCeiling = false;
    this.position.y = this.baseY;
    // Curled up on the floor, never killed
    this.bodyGroup.rotation.set(Math.PI * 0.46, 0, 0.35);
    this.bodyGroup.position.y = 0.25;
    this.eyeMat.color.setHex(0x334155);
    this.agitationRing.visible = false;
    this.hearRing.visible = false;
    this.sightCone.visible = false;
    return true;
  }

  public applyPuppetControl(durationSec: number): boolean {
    if (!this.isActiveHostile()) return false;
    this.puppetTimer = durationSec;
    this.state = 'stunned';
    this.stunTimer = durationSec;
    this.eyeMat.color.setHex(0xef4444);
    const firstTry = !this.puppetTriedNoticeSent;
    this.puppetTriedNoticeSent = true;
    return firstTry;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerNoiseLevel: number,
    heatSightOn: boolean,
    debugOverlayOn: boolean,
    aiEnabled: boolean,
    clampPosition: (p: THREE.Vector3) => void,
    onAttackPlayer: (damage: number, attacker: VaultDiscardEntity) => void,
    onHulkBreakWall?: (pos: THREE.Vector3) => void,
  ): void {
    this.animPhase += dt * (this.state === 'chase' ? 6.5 : 2.1);

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      this.bodyMat.emissive.setHex(this.hitFlashTimer > 0 ? 0xf97316 : this.state === 'calmed' ? 0x0a2e16 : 0x000000);
      this.bodyMat.emissiveIntensity = this.hitFlashTimer > 0 ? 0.9 : this.state === 'calmed' ? 0.35 : 0;
    }

    if (this.puppetTimer > 0) {
      this.puppetTimer = Math.max(0, this.puppetTimer - dt);
      if (this.puppetTimer <= 0 && this.isActiveHostile()) {
        this.eyeMat.color.setHex(this.kind === 'climber' ? 0x99f6e4 : this.kind === 'hulk' ? 0xfb923c : 0xfde68a);
      }
    }

    // Update rings visibility
    const showDebug = this.isActiveHostile() && (heatSightOn || debugOverlayOn);
    this.hearRing.visible = showDebug;
    this.sightCone.visible = showDebug;
    this.agitationRing.visible =
      this.isActiveHostile() && (heatSightOn || debugOverlayOn || this.state === 'chase' || this.state === 'stunned' || this.agitation > 0.38);
    if (this.agitationRing.visible) {
      const s = 0.65 + this.agitation * 0.65;
      this.agitationRing.scale.set(s, s, 1);
      this.agitationMat.color.setHex(
        this.state === 'stunned' ? 0x38bdf8 : this.agitation > 0.72 ? 0xef4444 : 0xf59e0b,
      );
    }

    if (!this.isActiveHostile()) {
      // Gentle breathing motion for calmed / curled knocked-out Discard
      const breath = 1 + Math.sin(this.animPhase * 0.7) * 0.02;
      this.torsoMesh.scale.y = breath;
      return;
    }

    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.chargeCooldown > 0) this.chargeCooldown = Math.max(0, this.chargeCooldown - dt);

    // Handle ceiling drop gravity for Climber
    if (!this.clingCeiling && this.position.y > this.baseY) {
      this.dropVelocityY -= 16 * dt;
      this.position.y = Math.max(this.baseY, this.position.y + this.dropVelocityY * dt);
      if (this.position.y <= this.baseY) this.dropVelocityY = 0;
    }

    if (!aiEnabled) {
      this.root.position.copy(this.position);
      this.root.rotation.y = this.yaw;
      return;
    }

    _toPlayer.subVectors(playerPos, this.position);
    const distXZ = Math.hypot(_toPlayer.x, _toPlayer.z);

    // Climber ceiling ambush drop trigger
    if (this.clingCeiling && distXZ <= BALANCE.vault.discards.climber.dropTriggerRadius && !this.scriptedPassOnly) {
      this.dropFromCeiling();
      this.state = 'chase';
      this.agitation = 1.0;
    }

    // Passive hearing & narrow sight cone check
    if (!this.scriptedPassOnly && this.state !== 'stunned') {
      _forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      const flatLen = Math.max(0.001, distXZ);
      const dot = (_toPlayer.x * _forward.x + _toPlayer.z * _forward.z) / flatLen;
      const canSee =
        distXZ <= this.sightRange &&
        dot >= Math.cos(this.sightHalfAngleRad) &&
        Math.abs(playerPos.y - this.position.y) < 3.6;

      if (canSee) {
        this.state = 'chase';
        this.investigateTarget.copy(playerPos);
        this.agitation = Math.min(1, this.agitation + dt * 1.8);
      } else if (playerNoiseLevel > 15 && distXZ <= this.hearingRadius * (playerNoiseLevel / 65)) {
        this.investigateTarget.copy(playerPos);
        if (this.state === 'patrol' || this.state === 'search') {
          this.state = 'investigate';
        }
        this.agitation = Math.min(1, this.agitation + dt * 0.9);
      }
    }

    // AI State Machine
    if (this.state === 'stunned') {
      this.stunTimer -= dt;
      this.bodyGroup.rotation.z = Math.sin(this.animPhase * 3.5) * 0.08;
      if (this.stunTimer <= 0) {
        this.bodyGroup.rotation.z = 0;
        this.state = 'search';
        this.searchTimer = this.searchDurationSec * 0.6;
      }
    } else if (this.state === 'patrol') {
      this.agitation = Math.max(0.18, this.agitation - dt * 0.14);
      if (this.patrolPoints.length > 0) {
        const target = this.patrolPoints[this.patrolIndex % this.patrolPoints.length];
        _moveDir.subVectors(target, this.position);
        _moveDir.y = 0;
        const d = _moveDir.length();
        if (d < 0.7) {
          this.patrolIndex = (this.patrolIndex + 1) % this.patrolPoints.length;
        } else {
          _moveDir.divideScalar(d);
          this.position.addScaledVector(_moveDir, this.patrolSpeed * dt);
          this.yaw = Math.atan2(_moveDir.x, _moveDir.z);
        }
      }
    } else if (this.state === 'investigate') {
      _moveDir.subVectors(this.investigateTarget, this.position);
      _moveDir.y = 0;
      const d = _moveDir.length();
      if (d < 1.1) {
        this.state = 'search';
        this.searchTimer = this.searchDurationSec;
      } else {
        _moveDir.divideScalar(d);
        this.position.addScaledVector(_moveDir, this.patrolSpeed * 1.45 * dt);
        this.yaw = Math.atan2(_moveDir.x, _moveDir.z);
      }
    } else if (this.state === 'search') {
      this.searchTimer -= dt;
      this.yaw += Math.sin(this.animPhase * 0.9) * dt * 1.3;
      this.agitation = Math.max(0.25, this.agitation - dt * 0.22);
      if (this.searchTimer <= 0) {
        this.state = 'patrol';
      }
    } else if (this.state === 'chase') {
      this.agitation = 1.0;
      if (this.kind === 'hulk' && this.chargeTimer > 0) {
        this.chargeTimer = Math.max(0, this.chargeTimer - dt);
        this.position.addScaledVector(this.chargeDir, BALANCE.vault.discards.hulk.chargeSpeed * dt);
        onHulkBreakWall?.(this.position);
        if (distXZ <= this.attackRange + 0.45 && this.attackCooldown <= 0) {
          this.attackCooldown = 1.1;
          onAttackPlayer(BALANCE.vault.discards.hulk.chargeDamage, this);
        }
      } else if (distXZ > this.sightRange * 2.1) {
        this.state = 'search';
        this.searchTimer = this.searchDurationSec;
      } else {
        if (distXZ > this.attackRange * 0.85) {
          _moveDir.set(_toPlayer.x / Math.max(0.001, distXZ), 0, _toPlayer.z / Math.max(0.001, distXZ));
          this.position.addScaledVector(_moveDir, this.chaseSpeed * dt);
          this.yaw = Math.atan2(_moveDir.x, _moveDir.z);
          if (this.kind === 'hulk' && distXZ > 4.5 && distXZ < 14 && this.chargeCooldown <= 0) {
            this.chargeDir.copy(_moveDir);
            this.chargeTimer = BALANCE.vault.discards.hulk.chargeDurationSec;
            this.chargeCooldown = BALANCE.vault.discards.hulk.chargeCooldownSec;
          }
        }
        if (distXZ <= this.attackRange && this.attackCooldown <= 0) {
          this.attackCooldown = this.attackCooldownMax;
          onAttackPlayer(this.damage, this);
        }
      }
    }

    clampPosition(this.position);
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;

    // Stylized shambling arm/head sway
    const swing = this.state === 'chase' ? 0.55 : 0.25;
    this.leftArm.rotation.x = Math.sin(this.animPhase) * swing - (this.kind === 'wanderer' ? 0.4 : 0.15);
    this.rightArm.rotation.x = -Math.sin(this.animPhase) * swing - (this.kind === 'wanderer' ? 0.3 : 0.15);
    this.headMesh.rotation.z = Math.sin(this.animPhase * 0.5) * 0.12;
  }

  public dispose(): void {
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
  }
}
