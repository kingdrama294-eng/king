import * as THREE from 'three';
import { AbilitySlotInfo } from '../types';
import { AbilityContext, SupernaturalAbility } from './AbilityTypes';

interface FireballProjectile {
  active: boolean;
  coreMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  trailTimer: number;
}

const MAX_FIREBALL_POOL = 10;
const FIREBALL_ENERGY_COST = 10;
const FLAME_BURST_COST = 18;
const FIREBALL_SPEED = 42;
const STREAM_INTERVAL = 0.27;

const _camDir = new THREE.Vector3();
const _handPos = new THREE.Vector3();
const _nextPos = new THREE.Vector3();
const _stepVec = new THREE.Vector3();
const _enemyCenter = new THREE.Vector3();
const _burstOrigin = new THREE.Vector3();

export class FireAbility extends SupernaturalAbility {
  public readonly id = 'fire' as const;
  public readonly name = 'Fire';
  public readonly slot = 4;
  public readonly cooldown = 0;

  public castAnimTimer = 0;
  public radiusMult = 1.0;
  public damageMult = 1.0;
  private streamHeld = false;
  private streamTimer = 0;
  private burstCooldown = 0;

  private readonly pool: FireballProjectile[] = [];
  private coreGeo: THREE.SphereGeometry | null = null;
  private haloGeo: THREE.SphereGeometry | null = null;
  private coreMat: THREE.MeshBasicMaterial | null = null;
  private haloMat: THREE.MeshBasicMaterial | null = null;
  private poolInitialized = false;

  private ensurePool(scene: THREE.Scene): void {
    if (this.poolInitialized) return;
    this.poolInitialized = true;

    this.coreGeo = new THREE.SphereGeometry(0.24, 10, 8);
    this.haloGeo = new THREE.SphereGeometry(0.42, 10, 8);
    this.coreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
    });
    this.haloMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    for (let i = 0; i < MAX_FIREBALL_POOL; i++) {
      const coreMesh = new THREE.Mesh(this.coreGeo, this.coreMat);
      const haloMesh = new THREE.Mesh(this.haloGeo, this.haloMat);
      coreMesh.visible = false;
      haloMesh.visible = false;
      coreMesh.frustumCulled = false;
      haloMesh.frustumCulled = false;
      scene.add(coreMesh, haloMesh);
      this.pool.push({
        active: false,
        coreMesh,
        haloMesh,
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        life: 0,
        trailTimer: 0,
      });
    }
  }

  public setStreamHeld(held: boolean): void {
    this.streamHeld = held;
    if (!held) {
      this.streamTimer = 0;
    }
  }

  public resetVisualState(ctx?: AbilityContext): void {
    this.castAnimTimer = 0;
    this.streamHeld = false;
    this.streamTimer = 0;
    this.burstCooldown = 0;
    this.isActive = false;
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      p.active = false;
      p.coreMesh.visible = false;
      p.haloMesh.visible = false;
      if (ctx && !p.coreMesh.parent) {
        ctx.scene.add(p.coreMesh, p.haloMesh);
      }
    }
  }

  public override onDeselect(): void {
    this.streamHeld = false;
    this.streamTimer = 0;
  }

  public override onPrimaryFire(ctx: AbilityContext): void {
    const pPos = ctx.playerController.position;
    if (ctx.playerController.isSubmerged() || ctx.isWaterAt?.(pPos.x, pPos.y + 1.0, pPos.z)) {
      this.streamHeld = false;
      this.streamTimer = 0;
      ctx.onFireFizzle?.(pPos);
      return;
    }
    if (!ctx.energy.consume(FIREBALL_ENERGY_COST)) return;
    this.ensurePool(ctx.scene);

    this.streamTimer = STREAM_INTERVAL;
    this.castAnimTimer = 0.28;
    this.isActive = true;

    ctx.camera.getWorldDirection(_camDir).normalize();
    const camYaw = Math.atan2(-_camDir.x, -_camDir.z);
    ctx.playerController.faceCameraAim(camYaw, 0.28);
    ctx.playerCharacter.getRightHandWorldPosition(_handPos);

    // Find a distant aim point from camera so fireball converges on reticle
    const worldAim = ctx.collisionWorld.raycastWorld(
      ctx.camera.position,
      _camDir,
      85,
    );
    const aimPoint = worldAim
      ? worldAim.point
      : _nextPos.copy(ctx.camera.position).addScaledVector(_camDir, 60);

    const dir = aimPoint.clone().sub(_handPos).normalize();

    let slot = this.pool.find((s) => !s.active);
    if (!slot) {
      slot = this.pool[0];
    }
    slot.active = true;
    slot.position.copy(_handPos);
    slot.velocity.copy(dir).multiplyScalar(FIREBALL_SPEED);
    slot.life = 2.6;
    slot.trailTimer = 0;
    slot.coreMesh.position.copy(slot.position);
    slot.haloMesh.position.copy(slot.position);
    slot.coreMesh.visible = true;
    slot.haloMesh.visible = true;

    ctx.particles.emitBurst(_handPos, 10, 0xf97316, 4.5, 0.28, 1.0, 0.5);
    ctx.sound?.playFireCast();
  }

  public performFlameBurst(ctx: AbilityContext): void {
    if (this.burstCooldown > 0) return;
    const pPosCheck = ctx.playerController.position;
    if (ctx.playerController.isSubmerged() || ctx.isWaterAt?.(pPosCheck.x, pPosCheck.y + 1.0, pPosCheck.z)) {
      this.burstCooldown = 0.6;
      ctx.onFireFizzle?.(pPosCheck);
      return;
    }
    if (!ctx.energy.consume(FLAME_BURST_COST)) return;

    this.burstCooldown = 1.6;
    this.castAnimTimer = 0.36;
    this.isActive = true;

    const pPos = ctx.playerController.position;
    _burstOrigin.set(pPos.x, pPos.y + 0.9, pPos.z);

    const novaRadius = 8.5 * this.radiusMult;
    ctx.sound?.playFireIgnite();
    ctx.particles.spawnShockwave(_burstOrigin, 0xf97316, 0.4, novaRadius * 0.96, 0.44);
    ctx.particles.spawnShockwave(_burstOrigin, 0xfef08a, 0.3, novaRadius * 0.62, 0.32);
    ctx.particles.emitBurst(_burstOrigin, 28, 0xf97316, 10.5, 0.65, 2.5, 2.2);

    ctx.onIgniteRadius?.(_burstOrigin, novaRadius, Math.round(48 * this.damageMult));
    ctx.disturbances?.emit(_burstOrigin.x, _burstOrigin.y, _burstOrigin.z, 24, 'fire', 'player');

    // Also launch and scorch nearby enemies directly
    const enemies = ctx.getEnemies?.();
    if (enemies) {
      for (let i = 0; i < enemies.length; i++) {
        const enemy = enemies[i];
        if (!enemy.isAlive() || enemy.isHeld) continue;
        enemy.getWorldCenter(_enemyCenter);
        const dx = _enemyCenter.x - _burstOrigin.x;
        const dy = _enemyCenter.y - _burstOrigin.y;
        const dz = _enemyCenter.z - _burstOrigin.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > novaRadius) continue;
        const inv = dist > 0.1 ? 1 / dist : 1;
        enemy.onDamage({
          targetId: enemy.id,
          amount: Math.round(32 * this.damageMult * (1 - dist / (novaRadius + 1.0))),
          sourceAbility: 'fire',
          hitPoint: { x: _enemyCenter.x, y: _enemyCenter.y, z: _enemyCenter.z },
          direction: { x: dx * inv, y: 0.42, z: dz * inv },
          chainDepth: 0,
        });
      }
    }
  }

  private detonateFireball(
    fb: FireballProjectile,
    hitPos: THREE.Vector3,
    ctx: AbilityContext,
  ): void {
    fb.active = false;
    fb.coreMesh.visible = false;
    fb.haloMesh.visible = false;

    if (ctx.onTriggerExplosion) {
      ctx.onTriggerExplosion(hitPos, 'small', 0x7c2d12);
    } else {
      ctx.particles.spawnShockwave(hitPos, 0xf97316, 0.4, 4.5, 0.35);
      ctx.particles.emitBurst(hitPos, 20, 0xfbbf24, 8.0, 0.55, 8.0, 2.5);
    }
    ctx.onIgniteRadius?.(hitPos, 5.4 * this.radiusMult, Math.round(42 * this.damageMult));
    ctx.onIgnitePoint?.(hitPos, 1.8 * this.radiusMult, 10);
  }

  public update(dt: number, ctx: AbilityContext, isSelected = false): void {
    if (this.castAnimTimer > 0) {
      this.castAnimTimer = Math.max(0, this.castAnimTimer - dt);
    }
    if (this.burstCooldown > 0) {
      this.burstCooldown = Math.max(0, this.burstCooldown - dt);
    }

    if (this.streamHeld && isSelected) {
      this.streamTimer -= dt;
      if (this.streamTimer <= 0) {
        this.onPrimaryFire(ctx);
      }
    } else if (this.streamTimer > 0) {
      this.streamTimer = Math.max(0, this.streamTimer - dt);
    }

    let anyFlying = false;
    for (let i = 0; i < this.pool.length; i++) {
      const fb = this.pool[i];
      if (!fb.active) continue;
      anyFlying = true;
      fb.life -= dt;
      if (fb.life <= 0) {
        this.detonateFireball(fb, fb.position, ctx);
        continue;
      }

      fb.velocity.y -= 4.2 * dt;
      _stepVec.copy(fb.velocity).multiplyScalar(dt);
      const stepDist = _stepVec.length();
      _nextPos.copy(fb.position).add(_stepVec);

      // Fizzle immediately if projectile enters water
      if (ctx.isWaterAt?.(_nextPos.x, _nextPos.y, _nextPos.z)) {
        fb.active = false;
        fb.coreMesh.visible = false;
        fb.haloMesh.visible = false;
        ctx.onFireFizzle?.(_nextPos);
        continue;
      }

      // 1. Check hostile enemy hit
      let hitPoint: THREE.Vector3 | null = null;
      const enemies = ctx.getEnemies?.();
      if (enemies) {
        for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
          const enemy = enemies[eIdx];
          if (!enemy.isAlive() || enemy.isHeld) continue;
          enemy.getWorldCenter(_enemyCenter);
          if (_nextPos.distanceToSquared(_enemyCenter) <= (enemy.stats.radius + 0.65) ** 2) {
            hitPoint = _enemyCenter.clone();
            break;
          }
        }
      }

      // 2. Check dynamic prop / fuel barrel / car hit
      if (!hitPoint) {
        const props = ctx.dynamicObjects.getProps();
        for (let pIdx = 0; pIdx < props.length; pIdx++) {
          const prop = props[pIdx];
          if (prop.isHeld || prop.isDestroyed) continue;
          const dx = _nextPos.x - prop.mesh.position.x;
          const dy = _nextPos.y - (prop.mesh.position.y + prop.height * 0.5);
          const dz = _nextPos.z - prop.mesh.position.z;
          const r = prop.boundingRadius + 0.38;
          if (dx * dx + dy * dy + dz * dz <= r * r) {
            hitPoint = _nextPos.clone();
            break;
          }
        }
      }

      // 3. Check world hazard target (fuel pump) hit
      if (!hitPoint) {
        const hazards = ctx.dynamicObjects.getHazards();
        for (let hIdx = 0; hIdx < hazards.length; hIdx++) {
          const h = hazards[hIdx];
          if (h.detonated) continue;
          if (_nextPos.distanceToSquared(h.position) <= (h.radius + 0.5) ** 2) {
            hitPoint = h.position.clone();
            break;
          }
        }
      }

      // 4. World terrain / building raycast along trajectory step
      if (!hitPoint && stepDist > 1e-4) {
        const dir = _stepVec.clone().divideScalar(stepDist);
        const worldHit = ctx.collisionWorld.raycastWorld(
          fb.position,
          dir,
          stepDist + 0.25,
        );
        if (worldHit) {
          hitPoint = worldHit.point;
        }
      }

      if (hitPoint) {
        this.detonateFireball(fb, hitPoint, ctx);
        continue;
      }

      fb.position.copy(_nextPos);
      fb.coreMesh.position.copy(fb.position);
      fb.haloMesh.position.copy(fb.position);
      const pulse = 0.92 + Math.sin(fb.life * 32) * 0.16;
      fb.haloMesh.scale.setScalar(pulse);

      fb.trailTimer -= dt;
      if (fb.trailTimer <= 0) {
        fb.trailTimer = 0.025;
        ctx.particles.spawnParticle(
          fb.position.x,
          fb.position.y,
          fb.position.z,
          (Math.random() - 0.5) * 1.2,
          1.4,
          (Math.random() - 0.5) * 1.2,
          Math.random() < 0.5 ? 0xf97316 : 0xfef08a,
          0.32,
          -1.2,
        );
      }
    }

    this.isActive = this.castAnimTimer > 0 || anyFlying;
  }

  public getSlotInfo(isSelected: boolean): AbilitySlotInfo {
    return {
      id: this.id,
      slot: this.slot,
      name: this.name,
      isSelected,
      isActive: this.isActive,
      cooldown: 0,
      cooldownRemaining: 0,
      energyLabel: `${FIREBALL_ENERGY_COST} Energy`,
      statusText:
        this.burstCooldown > 0
          ? 'Nova Cooling · LMB Fire'
          : 'LMB Fireball · T Flame Nova',
    };
  }

  public override dispose(): void {
    this.coreGeo?.dispose();
    this.haloGeo?.dispose();
    this.coreMat?.dispose();
    this.haloMat?.dispose();
    for (const p of this.pool) {
      p.coreMesh.parent?.remove(p.coreMesh);
      p.haloMesh.parent?.remove(p.haloMesh);
    }
    this.pool.length = 0;
  }
}
