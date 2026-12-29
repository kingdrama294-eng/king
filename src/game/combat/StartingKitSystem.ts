import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { EnemyEntity } from '../enemies/EnemyEntity';
import { CollisionWorld } from '../physics/CollisionWorld';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { DynamicObjectManager, DynamicProp } from '../world/DynamicObjectManager';
import { combatEvents } from './CombatEvents';

export interface SparkTarget {
  id: string;
  kind: 'beacon' | 'switch';
  position: THREE.Vector3;
  radius: number;
  activated: boolean;
  label?: string;
  onActivate?: (activated: boolean) => void;
  indicatorMesh?: THREE.Mesh;
  indicatorMat?: THREE.MeshBasicMaterial;
}

export interface WorldThrowable {
  id: string;
  kind: 'car' | 'lamppost' | 'crate' | 'debris';
  label: string;
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  homePosition: THREE.Vector3;
  homeRotation: THREE.Euler;
  radius: number;
  height: number;
  mass: number;
  isHeld: boolean;
  isThrown: boolean;
  inYardOnly?: boolean;
}

export interface HeatSightMarkerTarget {
  id: string;
  kind: 'weak_point' | 'hidden_enemy' | 'danger_person' | 'drone_trail';
  position: THREE.Vector3;
  label?: string;
}

export interface GrabbedEntityState {
  kind: 'enemy' | 'prop' | 'world_throwable';
  enemy: EnemyEntity | null;
  prop: DynamicProp | null;
  throwable: WorldThrowable | null;
  label: string;
  pinHoldTimer: number;
}

interface FireTrailSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  damageTick: number;
  x: number;
  y: number;
  z: number;
}

interface SparkBoltSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  charged: boolean;
  damage: number;
  radius: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
}

interface HitboxWireSlot {
  mesh: THREE.Mesh;
  life: number;
}

interface ShockRingSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

const TRAIL_POOL_SIZE = 32;
const SPARK_POOL_SIZE = 20;
const RING_POOL_SIZE = 8;
const HITBOX_POOL_SIZE = 12;

const _tmpVec = new THREE.Vector3();
const _tmpVec2 = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _damagePayload = {
  amount: 0,
  source: '',
  targetId: '',
  armorBroken: false,
  shieldBroken: false,
  x: 0,
  y: 0,
  z: 0,
};

/**
 * Pooled Starting Kit VFX, Spark Burst interactive targets, Flame Dash fire trails,
 * Grab & Throw system (enemies, cars, lampposts, crates), hit-pause helper,
 * and optional hitbox debug wireframes. Zero per-frame mesh/geometry allocations.
 */
export class StartingKitSystem {
  public readonly root = new THREE.Group();
  public hitstopTimer = 0;
  public showHitboxes = false;
  public heatSightActive = false;

  public onAttackHitsCivilian?: (pos: THREE.Vector3, radius: number, source: string) => boolean;
  public onDamageHunterDrones?: (pos: THREE.Vector3, radius: number, damage: number, isHeavy: boolean) => boolean;
  public onDamageExtraTarget?: (pos: THREE.Vector3, radius: number, damage: number, isHeavy: boolean) => boolean;

  private readonly sparkTargets: SparkTarget[] = [];
  private readonly worldThrowables: WorldThrowable[] = [];
  private readonly extraHeatMarkers: HeatSightMarkerTarget[] = [];

  private readonly trailPool: FireTrailSlot[] = [];
  private readonly sparkPool: SparkBoltSlot[] = [];
  private readonly ringPool: ShockRingSlot[] = [];
  private readonly hitboxPool: HitboxWireSlot[] = [];

  private readonly trailGeo: THREE.PlaneGeometry;
  private readonly sparkGeo: THREE.SphereGeometry;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly hitboxGeo: THREE.SphereGeometry;
  private readonly hitboxMat: THREE.MeshBasicMaterial;

  private trailSpawnAccum = 0;
  private sparkCharge = 0;
  private isChargingSpark = false;
  private sparkCooldown = 0;

  private grabbed: GrabbedEntityState | null = null;
  private grabHoldCooldown = 0;

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly particles: ParticleEffects,
    private readonly sound: SoundEffects,
  ) {
    this.root.name = 'PhonixStartingKitVFX';
    scene.add(this.root);

    this.trailGeo = new THREE.PlaneGeometry(1.35, 1.35);
    this.trailGeo.rotateX(-Math.PI / 2);

    this.sparkGeo = new THREE.SphereGeometry(0.18, 8, 6);
    this.ringGeo = new THREE.RingGeometry(0.75, 1.0, 28);
    this.ringGeo.rotateX(-Math.PI / 2);

    this.hitboxGeo = new THREE.SphereGeometry(1, 10, 8);
    this.hitboxMat = new THREE.MeshBasicMaterial({
      color: 0xff6b00,
      wireframe: true,
      transparent: true,
      opacity: 0.65,
      depthTest: false,
    });

    // Pre-allocate Flame Dash fire trail pool
    for (let i = 0; i < TRAIL_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xff5a00 : 0xffaa00,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.trailGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.trailPool.push({
        mesh,
        mat,
        active: false,
        life: 0,
        maxLife: 2.0,
        damageTick: 0,
        x: 0,
        y: 0,
        z: 0,
      });
    }

    // Pre-allocate Spark Burst bolt pool
    for (let i = 0; i < SPARK_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff7b00,
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.sparkPool.push({
        mesh,
        mat,
        active: false,
        life: 0,
        charged: false,
        damage: 18,
        radius: 0.55,
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
      });
    }

    // Pre-allocate Quake / Finisher shockwave ring pool
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff6a00,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.ringPool.push({
        mesh,
        mat,
        active: false,
        life: 0,
        maxLife: 0.45,
        startScale: 0.6,
        endScale: 6.0,
      });
    }

    // Pre-allocate debug hitbox wireframe pool
    for (let i = 0; i < HITBOX_POOL_SIZE; i++) {
      const mesh = new THREE.Mesh(this.hitboxGeo, this.hitboxMat);
      mesh.visible = false;
      mesh.renderOrder = 999;
      this.root.add(mesh);
      this.hitboxPool.push({ mesh, life: 0 });
    }
  }

  public addHitstop(durationSec: number): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, Math.min(0.11, durationSec));
  }

  public spawnShockRing(
    pos: THREE.Vector3,
    colorHex: number,
    startRadius: number,
    endRadius: number,
    duration = 0.42,
  ): void {
    for (let i = 0; i < this.ringPool.length; i++) {
      const r = this.ringPool[i];
      if (!r.active) {
        r.active = true;
        r.life = duration;
        r.maxLife = duration;
        r.startScale = startRadius;
        r.endScale = endRadius;
        r.mat.color.setHex(colorHex);
        r.mat.opacity = 0.88;
        r.mesh.position.set(pos.x, pos.y + 0.14, pos.z);
        r.mesh.scale.setScalar(startRadius);
        r.mesh.visible = true;
        return;
      }
    }
  }

  public showDebugHitbox(pos: THREE.Vector3, radius: number, duration = 0.25): void {
    if (!this.showHitboxes) return;
    for (let i = 0; i < this.hitboxPool.length; i++) {
      const slot = this.hitboxPool[i];
      if (slot.life <= 0) {
        slot.life = duration;
        slot.mesh.position.copy(pos);
        slot.mesh.scale.setScalar(Math.max(0.25, radius));
        slot.mesh.visible = true;
        return;
      }
    }
  }

  public spawnFireTrailSegment(x: number, y: number, z: number): void {
    for (let i = 0; i < this.trailPool.length; i++) {
      const slot = this.trailPool[i];
      if (!slot.active) {
        slot.active = true;
        slot.life = 2.0;
        slot.maxLife = 2.0;
        slot.damageTick = 0;
        slot.x = x;
        slot.y = y + 0.08;
        slot.z = z;
        slot.mesh.position.set(slot.x, slot.y, slot.z);
        slot.mesh.rotation.z = Math.random() * Math.PI * 2;
        slot.mesh.scale.setScalar(0.85 + Math.random() * 0.45);
        slot.mat.opacity = 0.72;
        slot.mesh.visible = true;
        return;
      }
    }
    // Reuse oldest slot if full
    let oldest = this.trailPool[0];
    for (let i = 1; i < this.trailPool.length; i++) {
      if (this.trailPool[i].life < oldest.life) oldest = this.trailPool[i];
    }
    oldest.active = true;
    oldest.life = 2.0;
    oldest.damageTick = 0;
    oldest.x = x;
    oldest.y = y + 0.08;
    oldest.z = z;
    oldest.mesh.position.set(oldest.x, oldest.y, oldest.z);
    oldest.mat.opacity = 0.72;
    oldest.mesh.visible = true;
  }

  public registerSparkTarget(target: SparkTarget): void {
    this.sparkTargets.push(target);
  }

  public clearSparkTargetsByPrefix(prefix: string): void {
    for (let i = this.sparkTargets.length - 1; i >= 0; i--) {
      if (this.sparkTargets[i].id.startsWith(prefix)) {
        this.sparkTargets.splice(i, 1);
      }
    }
  }

  public getSparkTargets(): readonly SparkTarget[] {
    return this.sparkTargets;
  }

  public triggerSparkTargetsAt(point: THREE.Vector3, radius: number): boolean {
    let hitAny = false;
    for (let t = 0; t < this.sparkTargets.length; t++) {
      const tgt = this.sparkTargets[t];
      if (point.distanceTo(tgt.position) <= tgt.radius + radius) {
        tgt.activated = tgt.kind === 'switch' ? !tgt.activated : true;
        if (tgt.indicatorMat) {
          tgt.indicatorMat.color.setHex(tgt.activated ? 0xff7b00 : 0x334155);
        }
        tgt.onActivate?.(tgt.activated);
        this.sound.playSparkTargetHit(tgt.kind);
        this.particles.emitBurst(tgt.position, 14, 0xffaa22, 5.5, 0.38, 4, 0.7);
        hitAny = true;
      }
    }
    return hitAny;
  }

  public registerWorldThrowable(item: WorldThrowable): void {
    this.worldThrowables.push(item);
  }

  public clearWorldThrowablesByPrefix(prefix: string): void {
    for (let i = this.worldThrowables.length - 1; i >= 0; i--) {
      if (this.worldThrowables[i].id.startsWith(prefix)) {
        if (this.grabbed?.throwable === this.worldThrowables[i]) {
          this.grabbed = null;
        }
        this.worldThrowables.splice(i, 1);
      }
    }
  }

  public registerHeatSightMarker(marker: HeatSightMarkerTarget): void {
    this.extraHeatMarkers.push(marker);
  }

  public clearHeatSightMarkersByPrefix(prefix: string): void {
    for (let i = this.extraHeatMarkers.length - 1; i >= 0; i--) {
      if (this.extraHeatMarkers[i].id.startsWith(prefix)) {
        this.extraHeatMarkers.splice(i, 1);
      }
    }
  }

  public getHeatSightMarkers(): readonly HeatSightMarkerTarget[] {
    return this.extraHeatMarkers;
  }

  // -------------------------------------------------------------------------
  // Spark Burst (R: tap quick bolt, hold to charge bigger bolt)
  // -------------------------------------------------------------------------
  public beginSparkCharge(): void {
    if (this.sparkCooldown > 0) return;
    this.isChargingSpark = true;
    this.sparkCharge = 0;
  }

  public getSparkChargeRatio(): number {
    return this.isChargingSpark ? Math.min(1, this.sparkCharge / 0.85) : 0;
  }

  public isSparkCharging(): boolean {
    return this.isChargingSpark;
  }

  public releaseSparkBurst(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
  ): boolean {
    if (!this.isChargingSpark && this.sparkCooldown > 0) return false;
    const chargedRatio = Math.min(1, this.sparkCharge / 0.85);
    this.isChargingSpark = false;
    this.sparkCharge = 0;
    const isCharged = chargedRatio >= 0.45;
    this.sparkCooldown = isCharged ? 0.42 : 0.2;

    let slot: SparkBoltSlot | null = null;
    for (let i = 0; i < this.sparkPool.length; i++) {
      if (!this.sparkPool[i].active) {
        slot = this.sparkPool[i];
        break;
      }
    }
    if (!slot) slot = this.sparkPool[0];

    slot.active = true;
    slot.life = isCharged ? 2.4 : 1.7;
    slot.charged = isCharged;
    slot.damage = isCharged ? Math.round(36 + chargedRatio * 24) : 18;
    slot.radius = isCharged ? 0.95 : 0.55;
    slot.position.copy(origin);
    _tmpDir.copy(direction).normalize();
    slot.velocity.copy(_tmpDir).multiplyScalar(isCharged ? 42 : 52);
    slot.mesh.position.copy(origin);
    slot.mesh.scale.setScalar(isCharged ? 2.1 : 1.0);
    slot.mat.color.setHex(isCharged ? 0xffaa22 : 0xff6a00);
    slot.mesh.visible = true;

    this.sound.playSparkBurst(isCharged);
    this.particles.emitBurst(origin, isCharged ? 12 : 6, 0xff8c1a, 5.0, 0.24, 0, 0);
    this.showDebugHitbox(origin, slot.radius, 0.18);
    return true;
  }

  // -------------------------------------------------------------------------
  // Grab & Throw (RMB: grab; LMB: throw; Hold E: non-lethal pin)
  // -------------------------------------------------------------------------
  public hasGrabbed(): boolean {
    return this.grabbed !== null;
  }

  public isHoldingEnemy(): boolean {
    return this.grabbed !== null && this.grabbed.kind === 'enemy' && this.grabbed.enemy !== null;
  }

  public getGrabbedState(): GrabbedEntityState | null {
    return this.grabbed;
  }

  public getPinHoldProgress(): number {
    return this.grabbed?.kind === 'enemy'
      ? Math.min(1, this.grabbed.pinHoldTimer / 0.65)
      : 0;
  }

  public tryGrab(
    playerPos: THREE.Vector3,
    aimDir: THREE.Vector3,
    enemies: readonly EnemyEntity[],
    dynamicObjects: DynamicObjectManager,
  ): boolean {
    if (this.grabbed) {
      // Pressing RMB again drops gently
      this.dropGrabbed();
      return true;
    }
    if (this.grabHoldCooldown > 0) return false;

    const maxGrabDist = 6.2;
    let bestScore = Infinity;
    let bestEnemy: EnemyEntity | null = null;
    let bestProp: DynamicProp | null = null;
    let bestThrowable: WorldThrowable | null = null;

    _tmpVec.set(playerPos.x, playerPos.y + 1.15, playerPos.z);

    // 1. Enemies (grabbable check)
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.isAlive() || e.isHeld || !e.grabbable) continue;
      e.getWorldCenter(_tmpVec2);
      const dist = _tmpVec2.distanceTo(_tmpVec);
      if (dist > maxGrabDist) continue;
      _tmpDir.copy(_tmpVec2).sub(_tmpVec).divideScalar(Math.max(0.01, dist));
      const dot = _tmpDir.dot(aimDir);
      if (dot < 0.2 && dist > 2.2) continue;
      const score = dist - dot * 2.0;
      if (score < bestScore) {
        bestScore = score;
        bestEnemy = e;
        bestProp = null;
        bestThrowable = null;
      }
    }

    // 2. Registered world / Training Yard throwables (cars, lampposts, crates)
    for (let i = 0; i < this.worldThrowables.length; i++) {
      const t = this.worldThrowables[i];
      if (t.isHeld) continue;
      _tmpVec2.set(t.position.x, t.position.y + t.height * 0.45, t.position.z);
      const dist = _tmpVec2.distanceTo(_tmpVec);
      if (dist > maxGrabDist + t.radius * 0.65) continue;
      _tmpDir.copy(_tmpVec2).sub(_tmpVec).divideScalar(Math.max(0.01, dist));
      const dot = _tmpDir.dot(aimDir);
      if (dot < 0.15 && dist > 2.8) continue;
      const score = dist - dot * 1.8;
      if (score < bestScore) {
        bestScore = score;
        bestEnemy = null;
        bestProp = null;
        bestThrowable = t;
      }
    }

    // 3. Dynamic city props (crates, debris, barrels)
    const props = dynamicObjects.getProps();
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.isHeld) continue;
      _tmpVec2.set(p.mesh.position.x, p.mesh.position.y + p.height * 0.5, p.mesh.position.z);
      const dist = _tmpVec2.distanceTo(_tmpVec);
      if (dist > maxGrabDist + p.boundingRadius * 0.5) continue;
      _tmpDir.copy(_tmpVec2).sub(_tmpVec).divideScalar(Math.max(0.01, dist));
      const dot = _tmpDir.dot(aimDir);
      if (dot < 0.2 && dist > 2.5) continue;
      const score = dist - dot * 1.7;
      if (score < bestScore) {
        bestScore = score;
        bestEnemy = null;
        bestProp = p;
        bestThrowable = null;
      }
    }

    if (bestEnemy) {
      bestEnemy.beginTelekinesisHold();
      this.grabbed = {
        kind: 'enemy',
        enemy: bestEnemy,
        prop: null,
        throwable: null,
        label: bestEnemy.stats.label,
        pinHoldTimer: 0,
      };
      this.sound.playGrabSound();
      this.particles.emitBurst(bestEnemy.position, 8, 0xff8c1a, 4.0, 0.25, 0, 0);
      return true;
    }

    if (bestThrowable) {
      bestThrowable.isHeld = true;
      bestThrowable.isThrown = false;
      bestThrowable.velocity.set(0, 0, 0);
      this.grabbed = {
        kind: 'world_throwable',
        enemy: null,
        prop: null,
        throwable: bestThrowable,
        label: bestThrowable.label,
        pinHoldTimer: 0,
      };
      this.sound.playGrabSound();
      return true;
    }

    if (bestProp) {
      dynamicObjects.beginLift(bestProp);
      this.grabbed = {
        kind: 'prop',
        enemy: null,
        prop: bestProp,
        throwable: null,
        label: bestProp.name,
        pinHoldTimer: 0,
      };
      this.sound.playGrabSound();
      return true;
    }

    return false;
  }

  public dropGrabbed(dynamicObjects?: DynamicObjectManager): void {
    if (!this.grabbed) return;
    if (this.grabbed.kind === 'enemy' && this.grabbed.enemy) {
      this.grabbed.enemy.isHeld = false;
      this.grabbed.enemy.isThrown = false;
      this.grabbed.enemy.velocity.set(0, 0, 0);
    } else if (this.grabbed.kind === 'prop' && this.grabbed.prop) {
      if (dynamicObjects) {
        dynamicObjects.releaseProp(this.grabbed.prop, _tmpVec.set(0, 0, 0));
      } else {
        this.grabbed.prop.isHeld = false;
      }
    } else if (this.grabbed.kind === 'world_throwable' && this.grabbed.throwable) {
      this.grabbed.throwable.isHeld = false;
      this.grabbed.throwable.isThrown = false;
      this.grabbed.throwable.velocity.set(0, -1, 0);
    }
    this.grabbed = null;
    this.grabHoldCooldown = 0.22;
  }

  public throwGrabbed(
    aimDir: THREE.Vector3,
    dynamicObjects: DynamicObjectManager,
  ): boolean {
    if (!this.grabbed) return false;
    _tmpDir.copy(aimDir).normalize();
    _tmpDir.y = Math.max(0.14, _tmpDir.y + 0.16);
    _tmpDir.normalize();

    if (this.grabbed.kind === 'enemy' && this.grabbed.enemy) {
      const e = this.grabbed.enemy;
      // Throws STUN enemies, never kill them!
      e.nonLethalThrowFlag = true;
      e.launchFromTelekinesis(_tmpVec.copy(_tmpDir).multiplyScalar(22));
      this.sound.playThrowSound();
      this.particles.emitBurst(e.position, 10, 0xff7b00, 5.5, 0.3, 0, 0);
      this.grabbed = null;
      this.grabHoldCooldown = 0.26;
      return true;
    }

    if (this.grabbed.kind === 'world_throwable' && this.grabbed.throwable) {
      const t = this.grabbed.throwable;
      t.isHeld = false;
      t.isThrown = true;
      const throwSpeed = Math.max(17, 29 / Math.max(0.8, Math.sqrt(t.mass)));
      t.velocity.copy(_tmpDir).multiplyScalar(throwSpeed);
      this.sound.playThrowSound();
      this.particles.emitBurst(t.position, 12, 0xff8c1a, 5.5, 0.35, 0, 0);
      this.grabbed = null;
      this.grabHoldCooldown = 0.26;
      return true;
    }

    if (this.grabbed.kind === 'prop' && this.grabbed.prop) {
      const p = this.grabbed.prop;
      const throwSpeed = Math.max(18, 28 / Math.max(0.8, Math.sqrt(p.weight)));
      dynamicObjects.releaseProp(p, _tmpVec.copy(_tmpDir).multiplyScalar(throwSpeed));
      this.sound.playThrowSound();
      this.grabbed = null;
      this.grabHoldCooldown = 0.26;
      return true;
    }

    return false;
  }

  /**
   * Hold E while holding an enemy to pin them non-lethally (KnockedOut).
   */
  public tickPinHeldEnemy(dt: number, eHeld: boolean): boolean {
    if (!this.grabbed || this.grabbed.kind !== 'enemy' || !this.grabbed.enemy) {
      return false;
    }
    if (!eHeld) {
      this.grabbed.pinHoldTimer = Math.max(0, this.grabbed.pinHoldTimer - dt * 2.5);
      return false;
    }
    this.grabbed.pinHoldTimer += dt;
    if (this.grabbed.pinHoldTimer >= 0.65) {
      const e = this.grabbed.enemy;
      e.isHeld = false;
      e.knockOut();
      this.sound.playLandThud(10);
      this.particles.emitBurst(e.position, 12, 0xffaa00, 4.5, 0.35, 5, 0.8);
      this.grabbed = null;
      this.grabHoldCooldown = 0.3;
      return true;
    }
    return false;
  }

  /**
   * If holding an enemy in front of PHONIX, incoming frontal projectiles hit the enemy instead.
   */
  public tryInterceptProjectileWithHumanShield(
    projPos: THREE.Vector3,
    damage: number,
  ): boolean {
    if (!this.grabbed || this.grabbed.kind !== 'enemy' || !this.grabbed.enemy) {
      return false;
    }
    const e = this.grabbed.enemy;
    e.getWorldCenter(_tmpVec);
    if (projPos.distanceTo(_tmpVec) <= 1.35) {
      this.particles.emitBurst(projPos, 8, 0xffaa22, 4.0, 0.25, 0, 0);
      this.sound.playGuardDeflect();
      // Keep held enemy alive (non-lethal shield soak)
      if (e.health > 10) {
        e.health = Math.max(10, e.health - Math.round(damage * 0.45));
      }
      return true;
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // Per-frame update
  // -------------------------------------------------------------------------
  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerAimDir: THREE.Vector3,
    playerIsDashing: boolean,
    enemies: readonly EnemyEntity[],
  ): void {
    if (this.sparkCooldown > 0) this.sparkCooldown = Math.max(0, this.sparkCooldown - dt);
    if (this.grabHoldCooldown > 0) this.grabHoldCooldown = Math.max(0, this.grabHoldCooldown - dt);

    if (this.isChargingSpark) {
      this.sparkCharge = Math.min(1.0, this.sparkCharge + dt);
    }

    // 1. Spawn Flame Dash ground fire trail while dashing
    if (playerIsDashing) {
      this.trailSpawnAccum += dt;
      if (this.trailSpawnAccum >= 0.032) {
        this.trailSpawnAccum = 0;
        this.spawnFireTrailSegment(playerPos.x, playerPos.y, playerPos.z);
      }
    } else {
      this.trailSpawnAccum = 0.035;
    }

    // 2. Update active fire trail segments (2s burn damage to enemies crossing them)
    for (let i = 0; i < this.trailPool.length; i++) {
      const slot = this.trailPool[i];
      if (!slot.active) continue;
      slot.life -= dt;
      if (slot.life <= 0) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }
      const ratio = slot.life / slot.maxLife;
      slot.mat.opacity = 0.72 * ratio;
      slot.mesh.scale.setScalar(0.8 + (1 - ratio) * 0.45);
      slot.damageTick -= dt;
      if (slot.damageTick <= 0) {
        slot.damageTick = 0.35;
        for (let j = 0; j < enemies.length; j++) {
          const e = enemies[j];
          if (!e.isAlive() || e.isHeld) continue;
          const distSq = (e.position.x - slot.x) ** 2 + (e.position.z - slot.z) ** 2;
          if (distSq <= 1.25 * 1.25 && Math.abs(e.position.y - slot.y) < 1.8) {
            e.applyBurn(1.8);
            e.onDamage({
              targetId: e.id,
              amount: 6,
              sourceAbility: 'fire',
              hitPoint: { x: e.position.x, y: e.position.y + 0.9, z: e.position.z },
              direction: { x: 0, y: 0.15, z: 0 },
              chainDepth: 0,
            });
            _damagePayload.amount = 6;
            _damagePayload.source = 'flame_dash';
            _damagePayload.targetId = e.id;
            _damagePayload.armorBroken = false;
            _damagePayload.shieldBroken = false;
            _damagePayload.x = e.position.x;
            _damagePayload.y = e.position.y + 1.0;
            _damagePayload.z = e.position.z;
            combatEvents.emit('damage_dealt', _damagePayload);
          }
        }
      }
    }

    // 3. Update Spark Burst bolts
    for (let i = 0; i < this.sparkPool.length; i++) {
      const bolt = this.sparkPool[i];
      if (!bolt.active) continue;
      bolt.life -= dt;
      if (bolt.life <= 0) {
        bolt.active = false;
        bolt.mesh.visible = false;
        continue;
      }

      _tmpVec.copy(bolt.velocity).multiplyScalar(dt);
      const stepDist = _tmpVec.length();
      if (stepDist > 0.001) {
        _tmpDir.copy(_tmpVec).divideScalar(stepDist);
        const wall = this.collision.raycastWorld(bolt.position, _tmpDir, stepDist);
        if (wall) {
          this.particles.emitBurst(wall.point, bolt.charged ? 14 : 7, 0xff7b00, 5.2, 0.28, 6, 0.8);
          bolt.active = false;
          bolt.mesh.visible = false;
          continue;
        }
      }

      bolt.position.add(_tmpVec);
      bolt.mesh.position.copy(bolt.position);

      let consumed = false;

      // Interactive beacons & switches
      for (let t = 0; t < this.sparkTargets.length; t++) {
        const tgt = this.sparkTargets[t];
        if (bolt.position.distanceTo(tgt.position) <= tgt.radius + bolt.radius) {
          tgt.activated = tgt.kind === 'switch' ? !tgt.activated : true;
          if (tgt.indicatorMat) {
            tgt.indicatorMat.color.setHex(tgt.activated ? 0xff7b00 : 0x334155);
          }
          tgt.onActivate?.(tgt.activated);
          this.sound.playSparkTargetHit(tgt.kind);
          this.particles.emitBurst(tgt.position, 14, 0xffaa22, 5.5, 0.38, 4, 0.7);
          consumed = true;
          break;
        }
      }

      // Enemies
      if (!consumed) {
        for (let j = 0; j < enemies.length; j++) {
          const e = enemies[j];
          if (!e.isAlive() || e.isHeld) continue;
          e.getWorldCenter(_tmpVec2);
          if (_tmpVec2.distanceTo(bolt.position) <= e.stats.radius + bolt.radius + 0.45) {
            const brokeArmor = bolt.charged && e.armor > 0;
            e.onDamage({
              targetId: e.id,
              amount: bolt.damage,
              sourceAbility: 'fire',
              hitPoint: { x: _tmpVec2.x, y: _tmpVec2.y, z: _tmpVec2.z },
              direction: { x: _tmpDir.x, y: 0.2, z: _tmpDir.z },
              chainDepth: 0,
              isHeavyBreak: bolt.charged,
            });
            e.applyBurn(bolt.charged ? 3.0 : 1.5);
            this.onAttackHitsCivilian?.(bolt.position, bolt.radius + 0.5, 'spark_burst');
            _damagePayload.amount = bolt.damage;
            _damagePayload.source = 'spark_burst';
            _damagePayload.targetId = e.id;
            _damagePayload.armorBroken = brokeArmor && e.armor <= 0;
            _damagePayload.shieldBroken = false;
            _damagePayload.x = _tmpVec2.x;
            _damagePayload.y = _tmpVec2.y;
            _damagePayload.z = _tmpVec2.z;
            combatEvents.emit('damage_dealt', _damagePayload);
            this.particles.emitBurst(bolt.position, bolt.charged ? 18 : 10, 0xff8c1a, 6.0, 0.32, 6, 0.8);
            consumed = true;
            break;
          }
        }
      }

      // Hunter drones / extra targets
      if (!consumed && this.onDamageHunterDrones?.(bolt.position, bolt.radius + 0.9, bolt.damage, bolt.charged)) {
        consumed = true;
      }
      if (!consumed && this.onDamageExtraTarget?.(bolt.position, bolt.radius + 0.8, bolt.damage, bolt.charged)) {
        consumed = true;
      }

      if (consumed) {
        bolt.active = false;
        bolt.mesh.visible = false;
      }
    }

    // 4. Update shockwave rings
    for (let i = 0; i < this.ringPool.length; i++) {
      const r = this.ringPool[i];
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      const ease = 1 - (1 - p) * (1 - p);
      const scale = r.startScale + (r.endScale - r.startScale) * ease;
      r.mesh.scale.setScalar(scale);
      r.mat.opacity = 0.85 * (1 - p);
    }

    // 5. Update debug hitbox wireframes
    for (let i = 0; i < this.hitboxPool.length; i++) {
      const h = this.hitboxPool[i];
      if (h.life > 0) {
        h.life -= dt;
        if (h.life <= 0) h.mesh.visible = false;
      }
    }

    // 6. Position held grab target right in front of PHONIX (shielding incoming fire!)
    if (this.grabbed) {
      const holdDist = this.grabbed.kind === 'world_throwable' && this.grabbed.throwable?.kind === 'car' ? 3.8 : 2.1;
      _tmpVec.set(
        playerPos.x + playerAimDir.x * holdDist,
        playerPos.y + (this.grabbed.kind === 'enemy' ? 0.35 : 1.45),
        playerPos.z + playerAimDir.z * holdDist,
      );

      if (this.grabbed.kind === 'enemy' && this.grabbed.enemy) {
        if (!this.grabbed.enemy.isAlive()) {
          this.grabbed = null;
        } else {
          this.grabbed.enemy.position.copy(_tmpVec);
          this.grabbed.enemy.rig.root.position.copy(_tmpVec);
        }
      } else if (this.grabbed.kind === 'world_throwable' && this.grabbed.throwable) {
        this.grabbed.throwable.position.copy(_tmpVec);
        this.grabbed.throwable.mesh.position.copy(_tmpVec);
      } else if (this.grabbed.kind === 'prop' && this.grabbed.prop) {
        this.grabbed.prop.mesh.position.copy(_tmpVec);
      }
    }

    // 7. Update thrown worldThrowables (cars, lampposts, crates)
    for (let i = 0; i < this.worldThrowables.length; i++) {
      const t = this.worldThrowables[i];
      if (!t.isThrown) continue;
      t.velocity.y -= 24 * dt;
      t.position.addScaledVector(t.velocity, dt);
      t.mesh.position.copy(t.position);
      t.mesh.rotation.x += dt * 2.2;
      t.mesh.rotation.z += dt * 1.4;

      // Hit enemies -> STUN non-lethally!
      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j];
        if (!e.isAlive() || e.isHeld) continue;
        e.getWorldCenter(_tmpVec2);
        if (_tmpVec2.distanceTo(t.position) <= t.radius + e.stats.radius + 0.65) {
          e.stunNonLethal(3.2);
          e.velocity.x += t.velocity.x * 0.45;
          e.velocity.z += t.velocity.z * 0.45;
          this.sound.playImpactCrash(t.position, true);
          this.particles.emitBurst(t.position, 14, 0xff8c1a, 6.0, 0.38, 8, 1.0);
          this.addHitstop(0.04);
          this.onAttackHitsCivilian?.(t.position, t.radius + 0.9, 'throw');
          t.velocity.multiplyScalar(0.35);
          break;
        }
      }

      const groundY = this.collision.findGroundHeight(t.position.x, t.position.z, 0.4, t.position.y + 2);
      if (t.position.y <= groundY + 0.35) {
        t.position.y = groundY + 0.35;
        t.mesh.position.y = t.position.y;
        t.mesh.rotation.copy(t.homeRotation);
        if (Math.hypot(t.velocity.x, t.velocity.z) > 8) {
          this.sound.playImpactCrash(t.position, t.kind === 'car');
          this.particles.emitBurst(t.position, 12, 0xff8c1a, 5.0, 0.35, 8, 0.8);
          this.spawnShockRing(t.position, 0xff7b00, 0.6, t.kind === 'car' ? 5.5 : 3.2, 0.34);
        }
        t.isThrown = false;
        t.velocity.set(0, 0, 0);
      }
    }
  }

  public reset(): void {
    this.hitstopTimer = 0;
    this.isChargingSpark = false;
    this.sparkCharge = 0;
    this.sparkCooldown = 0;
    this.grabbed = null;
    for (let i = 0; i < this.trailPool.length; i++) {
      this.trailPool[i].active = false;
      this.trailPool[i].mesh.visible = false;
    }
    for (let i = 0; i < this.sparkPool.length; i++) {
      this.sparkPool[i].active = false;
      this.sparkPool[i].mesh.visible = false;
    }
    for (let i = 0; i < this.ringPool.length; i++) {
      this.ringPool[i].active = false;
      this.ringPool[i].mesh.visible = false;
    }
    for (let i = 0; i < this.hitboxPool.length; i++) {
      this.hitboxPool[i].life = 0;
      this.hitboxPool[i].mesh.visible = false;
    }
    for (let i = 0; i < this.worldThrowables.length; i++) {
      const t = this.worldThrowables[i];
      t.isHeld = false;
      t.isThrown = false;
      t.position.copy(t.homePosition);
      t.velocity.set(0, 0, 0);
      t.mesh.position.copy(t.homePosition);
      t.mesh.rotation.copy(t.homeRotation);
    }
  }

  public dispose(): void {
    this.reset();
    this.trailGeo.dispose();
    this.sparkGeo.dispose();
    this.ringGeo.dispose();
    this.hitboxGeo.dispose();
    this.hitboxMat.dispose();
    for (let i = 0; i < this.trailPool.length; i++) this.trailPool[i].mat.dispose();
    for (let i = 0; i < this.sparkPool.length; i++) this.sparkPool[i].mat.dispose();
    for (let i = 0; i < this.ringPool.length; i++) this.ringPool[i].mat.dispose();
    if (this.root.parent) this.root.parent.remove(this.root);
  }
}
