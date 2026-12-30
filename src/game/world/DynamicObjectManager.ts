import * as THREE from 'three';
import {
  DestructionPropConfig,
  ExplosionSize,
  PropDamageState,
  WorldHazardTarget,
} from '../destruction/DestructionTypes';
import { EnemyEntity } from '../enemies/EnemyEntity';
import { CollisionWorld } from '../physics/CollisionWorld';
import { DamageableTarget, DamageEvent } from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { VehicleModelKind } from './VehicleModels';
import { WORLD_COUNTRY_BOUNDS } from './WorldRegions';

export interface ParkedVehicleMeta {
  kind: VehicleModelKind;
  label: string;
  colorHex: number;
  wheelRadius: number;
  width: number;
  height: number;
  length: number;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  claimedForDriving?: boolean;
}

export interface DynamicPropConfig {
  id: string;
  name: string;
  mesh: THREE.Group;
  colliderIds: string[];
  width: number;
  height: number;
  depth: number;
  weight: number;
  weightLabel: 'Light' | 'Medium' | 'Heavy';
  liftCost: number;
  holdCostPerSec: number;
  conductive?: boolean;
  emissiveMat?: THREE.MeshStandardMaterial;
  chainRadiusBonus?: number;
  vehicleInfo?: ParkedVehicleMeta;
  onBeginLift?: () => void;
  destructible?: {
    health: number;
    debrisColor: number;
    onBreak?: () => void;
  };
  destruction?: DestructionPropConfig;
}

export interface DynamicProp extends DynamicPropConfig {
  velocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  isHeld: boolean;
  isSimulating: boolean;
  isDestroyed: boolean;
  health: number;
  maxHealth: number;
  restingHeight: number;
  boundingRadius: number;
  damageState: PropDamageState;
  burnHealth?: number;
  maxBurnHealth?: number;
  burnHeat?: number;
  isBurning?: boolean;
  isToppling?: boolean;
  toppleTimer?: number;
  toppleAxis?: 'x' | 'z';
  toppleSign?: number;
  cullCulled?: boolean;
  cachedCastShadow?: boolean;
}

export interface ElectricalTarget extends DamageableTarget {
  name: string;
  getWorldCenter: (out: THREE.Vector3) => THREE.Vector3;
  hitRadius: number;
  chainRadiusBonus: number;
  overloadTimer: number;
  sparkTimer: number;
  emissiveMat?: THREE.MeshStandardMaterial;
  baseEmissiveIntensity?: number;
  prop?: DynamicProp;
}

const _tmpCenterA = new THREE.Vector3();
const _tmpCenterB = new THREE.Vector3();
const _tmpSparkPos = new THREE.Vector3();
const _projScreenMatrix = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _propSphere = new THREE.Sphere();

function setGroupShadowCasting(obj: THREE.Object3D, castShadow: boolean): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      (child as THREE.Mesh).castShadow = castShadow;
    }
  });
}

export class DynamicObjectManager {
  private readonly props: DynamicProp[] = [];
  private readonly electricalTargets: ElectricalTarget[] = [];
  private readonly hazards: WorldHazardTarget[] = [];
  private propCaptureHook: ((id: string) => void) | null = null;
  private electricalCaptureHook: ((id: string) => void) | null = null;
  private hazardCaptureHook: ((id: string) => void) | null = null;
  private worldBounds: { minX: number; maxX: number; minZ: number; maxZ: number } =
    WORLD_COUNTRY_BOUNDS;
  private cullFrameCounter = 0;

  public onPropImpact?: (
    prop: DynamicProp,
    impactSpeed: number,
    hitPoint: THREE.Vector3,
  ) => void;
  public onPropBroken?: (
    prop: DynamicProp,
    pos: THREE.Vector3,
    debrisColor: number,
  ) => void;
  public onPropExplode?: (
    prop: DynamicProp,
    pos: THREE.Vector3,
    size: ExplosionSize,
    debrisColor?: number,
  ) => void;
  public onWaterSplash?: (
    x: number,
    z: number,
    speed: number,
    weight: number,
  ) => void;
  public waterSurfaceY = -0.35;

  constructor(
    private readonly collisionWorld: CollisionWorld,
    private readonly particles: ParticleEffects,
  ) {}

  public setCaptureHooks(
    onProp: ((id: string) => void) | null,
    onElec: ((id: string) => void) | null,
    onHazard: ((id: string) => void) | null = null,
  ): void {
    this.propCaptureHook = onProp;
    this.electricalCaptureHook = onElec;
    this.hazardCaptureHook = onHazard;
  }

  public setWorldBounds(bounds?: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  }): void {
    this.worldBounds = bounds ?? WORLD_COUNTRY_BOUNDS;
  }

  public registerHazard(cfg: WorldHazardTarget): WorldHazardTarget {
    this.hazards.push(cfg);
    this.hazardCaptureHook?.(cfg.id);
    return cfg;
  }

  public unregisterHazard(id: string): void {
    const idx = this.hazards.findIndex((h) => h.id === id);
    if (idx >= 0) {
      this.hazards.splice(idx, 1);
    }
  }

  public getHazards(): readonly WorldHazardTarget[] {
    return this.hazards;
  }

  public registerProp(cfg: DynamicPropConfig): DynamicProp {
    const breakHp = cfg.destructible?.health ?? cfg.destruction?.breakHealth ?? 9999;
    const burnHp = cfg.destruction?.burnHealth;
    const prop: DynamicProp = {
      ...cfg,
      velocity: new THREE.Vector3(),
      angularVelocity: new THREE.Vector3(),
      isHeld: false,
      isSimulating: false,
      isDestroyed: false,
      health: breakHp,
      maxHealth: breakHp,
      restingHeight: cfg.height,
      boundingRadius: Math.max(cfg.width, cfg.height, cfg.depth) * 0.55,
      damageState: 'clean',
      burnHealth: burnHp,
      maxBurnHealth: burnHp,
    };
    this.props.push(prop);
    this.propCaptureHook?.(prop.id);

    if (cfg.conductive) {
      this.registerElectricalTarget({
        id: `elec-${cfg.id}`,
        name: cfg.name,
        hitRadius: Math.max(0.95, prop.boundingRadius),
        chainRadiusBonus: cfg.chainRadiusBonus ?? (cfg.weight >= 3 ? 3.5 : 1.8),
        emissiveMat: cfg.emissiveMat,
        getWorldCenter: (out) =>
          out.set(
            prop.mesh.position.x,
            prop.mesh.position.y + prop.height * 0.5,
            prop.mesh.position.z,
          ),
        prop,
      });
    }

    return prop;
  }

  public registerElectricalTarget(cfg: {
    id: string;
    name: string;
    hitRadius: number;
    chainRadiusBonus?: number;
    getWorldCenter: (out: THREE.Vector3) => THREE.Vector3;
    emissiveMat?: THREE.MeshStandardMaterial;
    prop?: DynamicProp;
  }): ElectricalTarget {
    const target: ElectricalTarget = {
      id: cfg.id,
      name: cfg.name,
      hitRadius: cfg.hitRadius,
      chainRadiusBonus: cfg.chainRadiusBonus ?? 0,
      getWorldCenter: cfg.getWorldCenter,
      overloadTimer: 0,
      sparkTimer: 0,
      emissiveMat: cfg.emissiveMat,
      baseEmissiveIntensity: cfg.emissiveMat?.emissiveIntensity,
      prop: cfg.prop,
      onDamage: (event: DamageEvent) => this.handleTargetDamage(target, event),
    };
    this.electricalTargets.push(target);
    this.electricalCaptureHook?.(target.id);
    return target;
  }

  private handleTargetDamage(target: ElectricalTarget, event: DamageEvent): void {
    target.overloadTimer = 3.0;
    target.sparkTimer = 0.05;

    const hitVec = new THREE.Vector3(
      event.hitPoint.x,
      event.hitPoint.y,
      event.hitPoint.z,
    );
    this.particles.emitBurst(hitVec, 16, 0x7dd3fc, 7.5, 0.45, 9.5, 2.2);

    // If attached to a movable conductive prop, impart physical impulse
    if (target.prop && !target.prop.isHeld) {
      const impulse = Math.max(3.5, (event.amount * 0.35) / target.prop.weight);
      this.setPropColliderActive(target.prop, false);
      target.prop.isSimulating = true;
      target.prop.velocity.x += event.direction.x * impulse;
      target.prop.velocity.y += Math.max(2.2, impulse * 0.38);
      target.prop.velocity.z += event.direction.z * impulse;
      target.prop.angularVelocity.set(
        (Math.random() - 0.5) * 3.5,
        (Math.random() - 0.5) * 4.0,
        (Math.random() - 0.5) * 3.5,
      );
    }
  }

  public getProps(): readonly DynamicProp[] {
    return this.props;
  }

  public getElectricalTargets(): readonly ElectricalTarget[] {
    return this.electricalTargets;
  }

  public unregisterProp(id: string): void {
    const idx = this.props.findIndex((p) => p.id === id);
    if (idx >= 0) {
      const p = this.props[idx];
      this.setPropColliderActive(p, false);
      this.props.splice(idx, 1);
    }
    this.unregisterElectricalTarget(`elec-${id}`);
  }

  public unregisterElectricalTarget(id: string): void {
    const idx = this.electricalTargets.findIndex((t) => t.id === id);
    if (idx >= 0) {
      this.electricalTargets.splice(idx, 1);
    }
  }

  public triggerTopple(prop: DynamicProp, duration = 3.2): void {
    if (prop.isDestroyed || prop.isToppling) return;
    prop.isToppling = true;
    prop.isHeld = false;
    prop.isSimulating = false;
    prop.damageState = 'destroyed';
    prop.toppleTimer = duration;
    prop.toppleAxis = Math.random() < 0.5 ? 'x' : 'z';
    prop.toppleSign = Math.random() < 0.5 ? 1 : -1;
    this.setPropColliderActive(prop, false);
  }

  public damageProp(prop: DynamicProp, amount: number): boolean {
    const hasBreakable = Boolean(prop.destructible || prop.destruction?.breakHealth);
    if (prop.isDestroyed || !hasBreakable) return false;
    prop.health -= amount;
    if (prop.health > 0) {
      if (prop.damageState === 'clean' && prop.health < prop.maxHealth * 0.72) {
        prop.damageState = 'damaged';
      }
      return false;
    }

    _tmpSparkPos.set(
      prop.mesh.position.x,
      prop.mesh.position.y + prop.height * 0.5,
      prop.mesh.position.z,
    );
    const debrisCol =
      prop.destructible?.debrisColor ??
      prop.destruction?.debrisColor ??
      0x475569;

    if (prop.destruction?.toppleOnBreak && !prop.isToppling) {
      if (prop.emissiveMat) {
        prop.emissiveMat.userData.brokenByDamage = true;
        prop.emissiveMat.emissiveIntensity = 0;
      }
      this.particles.emitBurst(_tmpSparkPos, 10, debrisCol, 4.8, 0.4, 9.0, 1.8);
      this.onPropBroken?.(prop, _tmpSparkPos, debrisCol);
      this.triggerTopple(prop, 3.0);
      return true;
    }

    if (prop.emissiveMat) {
      prop.emissiveMat.userData.brokenByDamage = true;
      prop.emissiveMat.emissiveIntensity = 0;
    }
    prop.isDestroyed = true;
    prop.isHeld = false;
    prop.isSimulating = false;
    prop.damageState = 'destroyed';
    prop.mesh.visible = false;
    this.setPropColliderActive(prop, false);

    this.particles.emitBurst(
      _tmpSparkPos,
      18,
      debrisCol,
      6.5,
      0.55,
      14.0,
      2.5,
    );
    this.particles.spawnShockwave(_tmpSparkPos, debrisCol, 0.25, 2.2, 0.22);
    prop.destructible?.onBreak?.();
    this.onPropBroken?.(prop, _tmpSparkPos, debrisCol);

    if (prop.destruction?.explosive) {
      this.onPropExplode?.(
        prop,
        _tmpSparkPos,
        prop.destruction.explosive.size,
        debrisCol,
      );
    }

    this.unregisterProp(prop.id);
    return true;
  }

  public beginLift(prop: DynamicProp): void {
    prop.onBeginLift?.();
    prop.isHeld = true;
    prop.isSimulating = false;
    prop.velocity.set(0, 0, 0);
    prop.angularVelocity.set(0, 0, 0);
    this.setPropColliderActive(prop, false);
  }

  public applyRadialPulse(
    origin: THREE.Vector3,
    radius: number,
    strength: number,
    enemies?: readonly EnemyEntity[],
  ): { propsAffected: number; enemiesAffected: number } {
    let propsAffected = 0;
    let enemiesAffected = 0;
    const dir = new THREE.Vector3();

    for (let i = 0; i < this.props.length; i++) {
      const prop = this.props[i];
      if (prop.isHeld || prop.isDestroyed) continue;
      dir.set(
        prop.mesh.position.x - origin.x,
        prop.mesh.position.y + prop.height * 0.45 - origin.y,
        prop.mesh.position.z - origin.z,
      );
      const dist = dir.length();
      if (dist > radius || dist < 0.05) continue;

      const falloff = 1 - (dist / radius) * 0.6;
      dir.normalize();
      const impulse = (strength * falloff) / Math.max(0.65, prop.weight * 0.72);
      this.setPropColliderActive(prop, false);
      prop.isSimulating = true;
      prop.velocity.x += dir.x * impulse;
      prop.velocity.y += Math.max(4.5, impulse * 0.45);
      prop.velocity.z += dir.z * impulse;
      prop.angularVelocity.set(
        (Math.random() - 0.5) * 4.5,
        (Math.random() - 0.5) * 5.0,
        (Math.random() - 0.5) * 4.5,
      );
      propsAffected++;
    }

    if (enemies) {
      for (let i = 0; i < enemies.length; i++) {
        const enemy = enemies[i];
        if (!enemy.isAlive() || enemy.isHeld) continue;
        enemy.getWorldCenter(_tmpCenterB);
        dir.subVectors(_tmpCenterB, origin);
        const dist = dir.length();
        if (dist > radius || dist < 0.05) continue;
        const falloff = 1 - (dist / radius) * 0.55;
        dir.normalize();
        enemy.onDamage({
          targetId: enemy.id,
          amount: Math.round(24 * falloff),
          sourceAbility: 'telekinesis_impact',
          hitPoint: { x: _tmpCenterB.x, y: _tmpCenterB.y, z: _tmpCenterB.z },
          direction: { x: dir.x, y: 0.45, z: dir.z },
          chainDepth: 0,
        });
        enemiesAffected++;
      }
    }

    return { propsAffected, enemiesAffected };
  }

  public releaseProp(prop: DynamicProp, throwVelocity?: THREE.Vector3): void {
    prop.isHeld = false;
    prop.isSimulating = true;
    this.setPropColliderActive(prop, false);
    if (throwVelocity) {
      prop.velocity.copy(throwVelocity);
      prop.angularVelocity.set(
        (Math.random() - 0.5) * (4.5 / prop.weight),
        (Math.random() - 0.5) * (5.5 / prop.weight),
        (Math.random() - 0.5) * (4.5 / prop.weight),
      );
    }
  }

  private setPropColliderActive(prop: DynamicProp, active: boolean): void {
    for (let i = 0; i < prop.colliderIds.length; i++) {
      this.collisionWorld.setBoxEnabled(prop.colliderIds[i], active);
    }
  }

  private syncPropColliders(prop: DynamicProp): void {
    const px = prop.mesh.position.x;
    const py = prop.mesh.position.y;
    const pz = prop.mesh.position.z;

    if (prop.colliderIds.length === 1) {
      const rot = prop.mesh.rotation.y;
      const cos = Math.abs(Math.cos(rot));
      const sin = Math.abs(Math.sin(rot));
      const effW = prop.width * cos + prop.depth * sin;
      const effD = prop.width * sin + prop.depth * cos;
      this.collisionWorld.updateCenteredBox(
        prop.colliderIds[0],
        px,
        py,
        pz,
        effW,
        prop.height,
        effD,
      );
      this.collisionWorld.setBoxEnabled(prop.colliderIds[0], true);
    } else if (prop.colliderIds.length >= 2) {
      // Multi-collider vehicles: update lower body and roof deck
      const rot = prop.mesh.rotation.y;
      const cos = Math.abs(Math.cos(rot));
      const sin = Math.abs(Math.sin(rot));
      const effW = prop.width * cos + prop.depth * sin;
      const effD = prop.width * sin + prop.depth * cos;
      this.collisionWorld.updateCenteredBox(
        prop.colliderIds[0],
        px,
        py,
        pz,
        effW,
        0.86,
        effD,
      );
      this.collisionWorld.updateCenteredBox(
        prop.colliderIds[1],
        px,
        py + 0.86,
        pz,
        effW * 0.72,
        0.5,
        effD * 0.72,
      );
      this.setPropColliderActive(prop, true);
    }
  }

  public update(dt: number, enemies?: readonly EnemyEntity[]): void {
    // 1. Update simulating (thrown/falling) dynamic props
    for (let i = 0; i < this.props.length; i++) {
      const prop = this.props[i];
      if (!prop.isSimulating || prop.isHeld) continue;

      prop.velocity.y -= 22.0 * dt;
      // Subtle air drag
      const drag = Math.exp(-0.35 * dt);
      prop.velocity.x *= drag;
      prop.velocity.z *= drag;

      const prevPropY = prop.mesh.position.y;
      prop.mesh.position.addScaledVector(prop.velocity, dt);
      if (
        prevPropY > this.waterSurfaceY &&
        prop.mesh.position.y <= this.waterSurfaceY &&
        prop.velocity.y < -1.2
      ) {
        this.onWaterSplash?.(
          prop.mesh.position.x,
          prop.mesh.position.z,
          prop.velocity.length(),
          prop.weight,
        );
      }
      prop.mesh.rotation.x += prop.angularVelocity.x * dt;
      prop.mesh.rotation.y += prop.angularVelocity.y * dt;
      prop.mesh.rotation.z += prop.angularVelocity.z * dt;

      // Active zone bounds clamp (meridian landmass or isolated mission interior)
      prop.mesh.position.x = THREE.MathUtils.clamp(
        prop.mesh.position.x,
        this.worldBounds.minX + 1.0,
        this.worldBounds.maxX - 1.0,
      );
      prop.mesh.position.z = THREE.MathUtils.clamp(
        prop.mesh.position.z,
        this.worldBounds.minZ + 1.0,
        this.worldBounds.maxZ - 1.0,
      );

      const primaryColliderId = prop.colliderIds[0] ?? '';
      const res = this.collisionWorld.resolvePropBox(
        prop.mesh.position,
        prop.velocity,
        prop.width * 0.5,
        prop.height,
        prop.depth * 0.5,
        primaryColliderId,
        0.34,
      );

      // Prop-to-prop collision check
      _tmpCenterA.set(
        prop.mesh.position.x,
        prop.mesh.position.y + prop.height * 0.5,
        prop.mesh.position.z,
      );
      for (let j = 0; j < this.props.length; j++) {
        if (i === j) continue;
        const other = this.props[j];
        if (other.isHeld) continue;
        _tmpCenterB.set(
          other.mesh.position.x,
          other.mesh.position.y + other.height * 0.5,
          other.mesh.position.z,
        );
        const dx = _tmpCenterA.x - _tmpCenterB.x;
        const dy = _tmpCenterA.y - _tmpCenterB.y;
        const dz = _tmpCenterA.z - _tmpCenterB.z;
        const minDist = (prop.boundingRadius + other.boundingRadius) * 0.72;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < minDist * minDist && distSq > 1e-5) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const relSpeed = prop.velocity.length();
          if (relSpeed > 3.5) {
            this.setPropColliderActive(other, false);
            other.isSimulating = true;
            const transfer = (relSpeed * 0.65 * prop.weight) / other.weight;
            other.velocity.x -= nx * transfer;
            other.velocity.y += Math.min(5, transfer * 0.35);
            other.velocity.z -= nz * transfer;
          }
          prop.mesh.position.x += nx * (minDist - dist) * 0.5;
          prop.mesh.position.z += nz * (minDist - dist) * 0.5;
          prop.velocity.multiplyScalar(0.55);
        }
      }

      if (res.hit && res.impactSpeed > 6.0) {
        _tmpSparkPos.set(
          prop.mesh.position.x,
          prop.mesh.position.y + prop.height * 0.35,
          prop.mesh.position.z,
        );
        this.particles.emitBurst(
          _tmpSparkPos,
          12,
          prop.conductive ? 0xfbbf24 : 0xcbd5e1,
          5.5,
          0.45,
          12,
          2.0,
        );
        if (res.impactSpeed > 13.0) {
          this.particles.spawnShockwave(_tmpSparkPos, 0x38bdf8, 0.4, 3.8, 0.32);
        }
        this.onPropImpact?.(prop, res.impactSpeed, _tmpSparkPos);
        if (prop.isDestroyed) continue;
        if (
          (prop.destructible || prop.destruction?.breakHealth) &&
          res.impactSpeed > 9.5
        ) {
          this.damageProp(prop, res.impactSpeed * 4.5);
          if (prop.isDestroyed) continue;
        }
      }

      // Check thrown prop collision against enemies
      if (enemies && prop.velocity.lengthSq() > 16) {
        for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
          const enemy = enemies[eIdx];
          if (!enemy.isAlive() || enemy.isHeld) continue;
          enemy.getWorldCenter(_tmpCenterB);
          const dx = _tmpCenterA.x - _tmpCenterB.x;
          const dy = _tmpCenterA.y - _tmpCenterB.y;
          const dz = _tmpCenterA.z - _tmpCenterB.z;
          const hitDist = prop.boundingRadius + enemy.stats.radius + 0.36;
          if (dx * dx + dy * dy + dz * dz <= hitDist * hitDist) {
            const spd = prop.velocity.length();
            const dmg = Math.round(Math.min(130, spd * (2.6 + prop.weight * 0.95)));
            const hitDir = prop.velocity.clone().normalize();
            enemy.onDamage({
              targetId: enemy.id,
              amount: dmg,
              sourceAbility: 'telekinesis_impact',
              hitPoint: { x: _tmpCenterB.x, y: _tmpCenterB.y, z: _tmpCenterB.z },
              direction: { x: hitDir.x, y: 0.45, z: hitDir.z },
              chainDepth: 0,
            });
            prop.velocity.multiplyScalar(0.38);
            this.particles.spawnShockwave(_tmpCenterB, 0xfbbf24, 0.35, 3.2, 0.28);
            break;
          }
        }
      }

      if (res.grounded) {
        const friction = Math.exp(-8.5 * dt);
        prop.velocity.x *= friction;
        prop.velocity.z *= friction;
        prop.angularVelocity.multiplyScalar(Math.exp(-7.0 * dt));

        // Gently upright pitch & roll when settling on ground
        prop.mesh.rotation.x = THREE.MathUtils.damp(prop.mesh.rotation.x, 0, 10, dt);
        prop.mesh.rotation.z = THREE.MathUtils.damp(prop.mesh.rotation.z, 0, 10, dt);

        if (
          prop.velocity.lengthSq() < 0.04 &&
          Math.abs(prop.mesh.rotation.x) < 0.03 &&
          Math.abs(prop.mesh.rotation.z) < 0.03
        ) {
          prop.velocity.set(0, 0, 0);
          prop.angularVelocity.set(0, 0, 0);
          prop.mesh.rotation.x = 0;
          prop.mesh.rotation.z = 0;
          prop.isSimulating = false;
          this.syncPropColliders(prop);
        }
      }
    }

    // 1b. Update toppling poles/signs/trees cleanly until hidden
    for (let i = this.props.length - 1; i >= 0; i--) {
      const prop = this.props[i];
      if (!prop.isToppling || prop.toppleTimer === undefined) continue;
      prop.toppleTimer -= dt;
      const targetAngle = (Math.PI * 0.48) * (prop.toppleSign ?? 1);
      if (prop.toppleAxis === 'z') {
        prop.mesh.rotation.z = THREE.MathUtils.damp(prop.mesh.rotation.z, targetAngle, 7.5, dt);
      } else {
        prop.mesh.rotation.x = THREE.MathUtils.damp(prop.mesh.rotation.x, targetAngle, 7.5, dt);
      }
      if (prop.toppleTimer <= 0) {
        prop.isToppling = false;
        prop.isDestroyed = true;
        prop.mesh.visible = false;
        this.unregisterProp(prop.id);
      }
    }

    // 2. Update overloaded electrical targets (flicker & sparks)
    for (let i = 0; i < this.electricalTargets.length; i++) {
      const target = this.electricalTargets[i];
      if (target.overloadTimer <= 0) {
        if (target.emissiveMat && target.emissiveMat.userData.overloaded) {
          target.emissiveMat.userData.overloaded = false;
          if (
            !target.emissiveMat.userData.isStreetLamp &&
            target.baseEmissiveIntensity !== undefined
          ) {
            target.emissiveMat.emissiveIntensity = target.baseEmissiveIntensity;
          }
        }
        continue;
      }

      target.overloadTimer = Math.max(0, target.overloadTimer - dt);
      target.sparkTimer -= dt;

      if (target.emissiveMat) {
        target.emissiveMat.userData.overloaded = true;
        target.emissiveMat.emissiveIntensity =
          0.3 + Math.abs(Math.sin(target.overloadTimer * 36)) * 3.2;
      }

      if (target.sparkTimer <= 0) {
        target.sparkTimer = 0.14 + Math.random() * 0.16;
        target.getWorldCenter(_tmpCenterA);
        this.particles.emitBurst(_tmpCenterA, 6, 0x93c5fd, 4.2, 0.35, 11, 1.5);
      }
    }
  }

  public updateVisibilityAndShadows(
    camera: THREE.Camera | undefined,
    playerPos: THREE.Vector3,
    cullDistance: number,
    shadowDistance: number,
  ): void {
    const hasCamera = Boolean(camera);
    if (camera) {
      camera.updateMatrixWorld();
      _projScreenMatrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
      _frustum.setFromProjectionMatrix(_projScreenMatrix);
    }

    this.cullFrameCounter = (this.cullFrameCounter + 1) % 3;
    const refX = camera ? camera.position.x : playerPos.x;
    const refZ = camera ? camera.position.z : playerPos.z;
    const cullSq = cullDistance * cullDistance;
    const shadowSq = shadowDistance * shadowDistance;
    const nearSq = 64 * 64;

    for (let i = 0; i < this.props.length; i++) {
      const prop = this.props[i];
      if (prop.isDestroyed) continue;
      // Moving traffic pool vehicles manage their own InstancedMesh & detached visibility
      if (prop.id.startsWith('traffic-')) continue;

      if (prop.isHeld || prop.isSimulating) {
        if (!prop.mesh.visible) prop.mesh.visible = true;
        prop.cullCulled = false;
        const wantShadow = shadowDistance > 0;
        if (prop.cachedCastShadow !== wantShadow) {
          prop.cachedCastShadow = wantShadow;
          setGroupShadowCasting(prop.mesh, wantShadow);
        }
        continue;
      }

      const dx = prop.mesh.position.x - refX;
      const dz = prop.mesh.position.z - refZ;
      const distSq = dx * dx + dz * dz;

      // Stagger far idle props (>64m) across 3 frames to save frustum & traversal work
      if (distSq > nearSq && i % 3 !== this.cullFrameCounter) {
        continue;
      }

      let visible = distSq <= cullSq;
      if (visible && hasCamera && distSq > 18 * 18) {
        _propSphere.center.set(
          prop.mesh.position.x,
          prop.mesh.position.y + prop.height * 0.5,
          prop.mesh.position.z,
        );
        _propSphere.radius = prop.boundingRadius + 1.2;
        visible = _frustum.intersectsSphere(_propSphere);
      }

      if (prop.mesh.visible !== visible) {
        prop.mesh.visible = visible;
      }
      prop.cullCulled = !visible;

      const wantShadow = visible && shadowDistance > 0 && distSq <= shadowSq;
      if (prop.cachedCastShadow !== wantShadow) {
        prop.cachedCastShadow = wantShadow;
        setGroupShadowCasting(prop.mesh, wantShadow);
      }
    }
  }
}
