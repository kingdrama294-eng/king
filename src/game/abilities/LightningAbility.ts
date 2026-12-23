import * as THREE from 'three';
import { EnemyEntity } from '../enemies/EnemyEntity';
import { AbilitySlotInfo, DamageEvent } from '../types';
import { DynamicProp, ElectricalTarget } from '../world/DynamicObjectManager';
import { AbilityContext, SupernaturalAbility } from './AbilityTypes';

const LIGHTNING_RANGE = 50.0;
const LIGHTNING_ENERGY_COST = 8;
const BASE_DAMAGE = 36;
const CHAIN_BASE_RADIUS = 19.0;
const MAX_CHAIN_HOPS = 4;
const MAX_TOTAL_ARCS = 11;
const BRANCHES_PER_NODE = 2;
const STREAM_INTERVAL = 0.13;
const FORCE_FIELD_DURATION = 2.2;
const STATIC_SHOCK_RADIUS = 2.75;
const STATIC_SHOCK_DAMAGE = 10;
const STATIC_SHOCK_COOLDOWN = 0.65;

const _camDir = new THREE.Vector3();
const _handPos = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _playerCenter = new THREE.Vector3();
const _enemyPos = new THREE.Vector3();

type ChainNode =
  | {
      kind: 'enemy';
      id: string;
      enemy: EnemyEntity;
      bonus: number;
      pos: THREE.Vector3;
    }
  | {
      kind: 'elec';
      id: string;
      elec: ElectricalTarget;
      bonus: number;
      pos: THREE.Vector3;
    }
  | {
      kind: 'prop';
      id: string;
      prop: DynamicProp;
      bonus: number;
      pos: THREE.Vector3;
    };

function raySphereDistance(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  center: THREE.Vector3,
  radius: number,
  maxDist: number,
): number | null {
  _toTarget.subVectors(center, origin);
  const proj = _toTarget.dot(dir);
  if (proj < 0 || proj > maxDist) return null;
  const perpSq = _toTarget.lengthSq() - proj * proj;
  const rSq = radius * radius;
  if (perpSq > rSq) return null;
  const thc = Math.sqrt(rSq - perpSq);
  const t = proj - thc;
  return t >= 0 ? t : proj;
}

export class LightningAbility extends SupernaturalAbility {
  public readonly id = 'lightning' as const;
  public readonly name = 'Lightning';
  public readonly slot = 3;
  public readonly cooldown = 0;

  public castAnimTimer = 0;
  public chainHopBonus = 0;
  public chainRadiusMult = 1.0;
  public damageMult = 1.0;
  private forceFieldTimer = 0;
  private forceArcTickTimer = 0;
  private streamHeld = false;
  private streamTimer = 0;
  private readonly staticShockCooldowns = new Map<string, number>();

  public setStreamHeld(held: boolean): void {
    this.streamHeld = held;
    if (!held) {
      this.streamTimer = 0;
    }
  }

  public getForceLevel(isSelected: boolean): number {
    if (this.forceFieldTimer > 0) {
      return Math.min(
        1,
        0.62 + (this.forceFieldTimer / FORCE_FIELD_DURATION) * 0.38,
      );
    }
    return isSelected ? 0.42 : 0;
  }

  public resetVisualState(): void {
    this.castAnimTimer = 0;
    this.forceFieldTimer = 0;
    this.forceArcTickTimer = 0;
    this.streamHeld = false;
    this.streamTimer = 0;
    this.isActive = false;
    this.cooldownRemaining = 0;
    this.staticShockCooldowns.clear();
  }

  public override onDeselect(_ctx: AbilityContext): void {
    this.streamHeld = false;
    this.streamTimer = 0;
  }

  public onPrimaryFire(ctx: AbilityContext): void {
    const cost = Math.max(
      5,
      Math.round(LIGHTNING_ENERGY_COST / (1 + (this.level - 1) * 0.12)),
    );
    if (!ctx.energy.consume(cost)) return;

    this.cooldownRemaining = 0;
    this.streamTimer = STREAM_INTERVAL;
    this.castAnimTimer = 0.28;
    this.forceFieldTimer = FORCE_FIELD_DURATION;
    this.isActive = true;

    const camOrigin = ctx.camera.position;
    ctx.camera.getWorldDirection(_camDir).normalize();
    const camYaw = Math.atan2(-_camDir.x, -_camDir.z);
    ctx.playerController.faceCameraAim(camYaw, 0.28);

    ctx.playerCharacter.getRightHandWorldPosition(_handPos);
    ctx.sound?.playLightningZap();

    // Character Electrical Force surge around player on discharge
    const pPos = ctx.playerController.position;
    _playerCenter.set(pPos.x, pPos.y + 0.95, pPos.z);
    ctx.particles.spawnPlayerElectricForceArcs(pPos, 1.0);
    ctx.particles.spawnShockwave(_playerCenter, 0x38bdf8, 0.35, 2.25, 0.22);

    // 1. World geometry raycast
    const worldHit = ctx.collisionWorld.raycastWorld(
      camOrigin,
      _camDir,
      LIGHTNING_RANGE,
    );
    let maxSearchDist = worldHit ? worldHit.distance : LIGHTNING_RANGE;

    // 2. Hostile Enemies along aim ray
    let hitEnemy: EnemyEntity | null = null;
    const enemies = ctx.getEnemies?.();
    if (enemies) {
      for (let i = 0; i < enemies.length; i++) {
        const enemy = enemies[i];
        if (!enemy.isAlive()) continue;
        enemy.getWorldCenter(_targetPos);
        const t = raySphereDistance(
          camOrigin,
          _camDir,
          _targetPos,
          enemy.stats.radius + 0.65,
          maxSearchDist + 0.6,
        );
        if (t !== null && t < maxSearchDist) {
          maxSearchDist = t;
          hitEnemy = enemy;
        }
      }
    }

    // 3. ElectricalTargets along aim ray
    let hitElec: ElectricalTarget | null = null;
    const elecTargets = ctx.dynamicObjects.getElectricalTargets();
    for (let i = 0; i < elecTargets.length; i++) {
      const target = elecTargets[i];
      target.getWorldCenter(_targetPos);
      const t = raySphereDistance(
        camOrigin,
        _camDir,
        _targetPos,
        target.hitRadius + 0.45,
        maxSearchDist + 0.6,
      );
      if (t !== null && t < maxSearchDist) {
        maxSearchDist = t;
        hitElec = target;
        hitEnemy = null;
      }
    }

    // 4. Non-conductive DynamicProps along aim ray
    let hitProp: DynamicProp | null = null;
    if (!hitEnemy && !hitElec) {
      const props = ctx.dynamicObjects.getProps();
      for (let i = 0; i < props.length; i++) {
        const prop = props[i];
        if (prop.isHeld) continue;
        _targetPos.set(
          prop.mesh.position.x,
          prop.mesh.position.y + prop.height * 0.5,
          prop.mesh.position.z,
        );
        const t = raySphereDistance(
          camOrigin,
          _camDir,
          _targetPos,
          prop.boundingRadius + 0.35,
          maxSearchDist + 0.4,
        );
        if (t !== null && t < maxSearchDist) {
          maxSearchDist = t;
          hitProp = prop;
        }
      }
    }

    const impactPoint = new THREE.Vector3();
    if (hitEnemy) {
      hitEnemy.getWorldCenter(impactPoint);
    } else if (hitElec) {
      hitElec.getWorldCenter(impactPoint);
    } else if (hitProp) {
      impactPoint.set(
        hitProp.mesh.position.x,
        hitProp.mesh.position.y + hitProp.height * 0.5,
        hitProp.mesh.position.z,
      );
    } else if (worldHit) {
      impactPoint.copy(worldHit.point);
    } else {
      impactPoint.copy(camOrigin).addScaledVector(_camDir, LIGHTNING_RANGE);
    }

    ctx.particles.spawnLightningArc(
      _handPos,
      impactPoint,
      0x7dd3fc,
      0.22,
      true,
      5.5,
    );
    ctx.particles.emitBurst(_handPos, 8, 0xbae6fd, 3.8, 0.24, 0, 0);
    ctx.particles.emitBurst(impactPoint, 18, 0x7dd3fc, 7.5, 0.42, 9.0, 2.0);
    ctx.particles.spawnShockwave(impactPoint, 0x38bdf8, 0.35, 3.2, 0.28);

    ctx.disturbances?.emit(
      impactPoint.x,
      impactPoint.y,
      impactPoint.z,
      26,
      'supernatural',
      'player',
    );

    const damageAmount =
      BASE_DAMAGE * (1 + (this.level - 1) * 0.15) * this.damageMult;
    const dir = impactPoint.clone().sub(_handPos).normalize();
    let initialVisitedId: string | null = null;
    let initialBonus = worldHit ? 3.5 : 1.0;

    if (hitEnemy) {
      initialVisitedId = hitEnemy.id;
      initialBonus = 2.0;
      hitEnemy.onDamage({
        targetId: hitEnemy.id,
        amount: damageAmount,
        sourceAbility: 'lightning',
        hitPoint: { x: impactPoint.x, y: impactPoint.y, z: impactPoint.z },
        direction: { x: dir.x, y: dir.y, z: dir.z },
        chainDepth: 0,
      });
    } else if (hitElec) {
      initialVisitedId = hitElec.id;
      initialBonus = hitElec.chainRadiusBonus;
      const event: DamageEvent = {
        targetId: hitElec.id,
        amount: damageAmount,
        sourceAbility: 'lightning',
        hitPoint: { x: impactPoint.x, y: impactPoint.y, z: impactPoint.z },
        direction: { x: dir.x, y: dir.y, z: dir.z },
        chainDepth: 0,
      };
      hitElec.onDamage(event);
      if (hitElec.prop) {
        const p = hitElec.prop;
        if (p.destruction?.explosive || p.destruction?.breakHealth) {
          ctx.dynamicObjects.damageProp(p, damageAmount * 0.72);
        }
        if (!p.isDestroyed) {
          ctx.onIgniteProp?.(p, 26);
        }
      }
    } else if (hitProp) {
      initialVisitedId = `prop-${hitProp.id}`;
      initialBonus = 2.5;
      const broke =
        Boolean(hitProp.destructible || hitProp.destruction?.breakHealth) &&
        ctx.dynamicObjects.damageProp(hitProp, damageAmount);
      if (!broke) {
        ctx.onIgniteProp?.(hitProp, 28);
        ctx.dynamicObjects.releaseProp(
          hitProp,
          dir
            .clone()
            .multiplyScalar(Math.max(4, 10 / hitProp.weight))
            .add(new THREE.Vector3(0, 2.5, 0)),
        );
      }
    } else if (worldHit) {
      // Lightning strike on fuel pump / flammable surroundings can spark a small fire
      ctx.onIgniteRadius?.(impactPoint, 3.6, 26);
      if (Math.random() < 0.4) {
        ctx.onIgnitePoint?.(impactPoint, 1.25, 7.5);
      }
    }

    this.conductElectricity(
      impactPoint,
      initialVisitedId,
      initialBonus,
      damageAmount,
      ctx,
    );
  }

  private buildCandidatePool(ctx: AbilityContext): ChainNode[] {
    const pool: ChainNode[] = [];
    const representedProps = new Set<string>();

    const enemies = ctx.getEnemies?.() ?? [];
    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy.isAlive()) continue;
      pool.push({
        kind: 'enemy',
        id: enemy.id,
        enemy,
        bonus: 2.0,
        pos: enemy.getWorldCenter(new THREE.Vector3()),
      });
    }

    const elecTargets = ctx.dynamicObjects.getElectricalTargets();
    for (let i = 0; i < elecTargets.length; i++) {
      const elec = elecTargets[i];
      if (elec.prop) {
        if (elec.prop.isHeld) continue;
        representedProps.add(elec.prop.id);
      }
      pool.push({
        kind: 'elec',
        id: elec.id,
        elec,
        bonus: elec.chainRadiusBonus,
        pos: elec.getWorldCenter(new THREE.Vector3()),
      });
    }

    const props = ctx.dynamicObjects.getProps();
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      if (prop.isHeld || representedProps.has(prop.id)) continue;
      pool.push({
        kind: 'prop',
        id: `prop-${prop.id}`,
        prop,
        bonus: 1.5,
        pos: new THREE.Vector3(
          prop.mesh.position.x,
          prop.mesh.position.y + prop.height * 0.5,
          prop.mesh.position.z,
        ),
      });
    }

    return pool;
  }

  private conductElectricity(
    startPoint: THREE.Vector3,
    initialVisitedId: string | null,
    initialBonus: number,
    baseDamage: number,
    ctx: AbilityContext,
  ): void {
    const candidates = this.buildCandidatePool(ctx);
    const visited = new Set<string>();
    if (initialVisitedId) {
      visited.add(initialVisitedId);
    }

    interface QueueEntry {
      pos: THREE.Vector3;
      bonus: number;
      hop: number;
    }

    const queue: QueueEntry[] = [
      { pos: startPoint.clone(), bonus: initialBonus, hop: 0 },
    ];
    let arcsSpawned = 0;

    const maxHops = MAX_CHAIN_HOPS + this.chainHopBonus;
    const maxArcs = MAX_TOTAL_ARCS + this.chainHopBonus * 2;

    while (queue.length > 0 && arcsSpawned < maxArcs) {
      const current = queue.shift()!;
      if (current.hop >= maxHops) continue;

      const searchRadius = (CHAIN_BASE_RADIUS + current.bonus) * this.chainRadiusMult;
      const nearby: { node: ChainNode; dist: number }[] = [];

      for (let i = 0; i < candidates.length; i++) {
        const candidate = candidates[i];
        if (visited.has(candidate.id)) continue;
        const d = current.pos.distanceTo(candidate.pos);
        if (d <= searchRadius) {
          nearby.push({ node: candidate, dist: d });
        }
      }

      if (nearby.length === 0) continue;

      // Sort by closest conductor first (with slight priority toward enemies/conductive objects)
      nearby.sort((a, b) => {
        const aBias = a.node.kind === 'enemy' ? -1.5 : 0;
        const bBias = b.node.kind === 'enemy' ? -1.5 : 0;
        return a.dist + aBias - (b.dist + bBias);
      });

      const nextHop = current.hop + 1;
      const branchLimit =
        current.hop === 0 ? BRANCHES_PER_NODE : current.hop === 1 ? 2 : 1;

      for (
        let b = 0;
        b < Math.min(branchLimit, nearby.length) && arcsSpawned < maxArcs;
        b++
      ) {
        const { node } = nearby[b];
        if (visited.has(node.id)) continue;
        visited.add(node.id);
        arcsSpawned++;

        ctx.particles.spawnLightningArc(
          current.pos,
          node.pos,
          node.kind === 'enemy' ? 0x7dd3fc : 0x38bdf8,
          0.24,
          false,
          3.2,
        );
        ctx.particles.spawnShockwave(node.pos, 0x7dd3fc, 0.28, 2.4, 0.24);
        if (arcsSpawned <= 3) {
          ctx.sound?.playChainArc(node.pos);
        }

        const jumpDir = node.pos.clone().sub(current.pos);
        if (jumpDir.lengthSq() > 1e-5) {
          jumpDir.normalize();
        } else {
          jumpDir.set(0, 1, 0);
        }

        const jumpDamage = Math.max(
          8,
          Math.round(baseDamage * Math.pow(0.76, nextHop)),
        );
        const evt: DamageEvent = {
          targetId: node.id,
          amount: jumpDamage,
          sourceAbility: 'lightning',
          hitPoint: { x: node.pos.x, y: node.pos.y, z: node.pos.z },
          direction: { x: jumpDir.x, y: jumpDir.y, z: jumpDir.z },
          chainDepth: nextHop,
        };

        if (node.kind === 'enemy') {
          node.enemy.onDamage(evt);
        } else if (node.kind === 'elec') {
          node.elec.onDamage(evt);
          if (node.elec.prop) {
            if (node.elec.prop.destruction?.explosive) {
              ctx.dynamicObjects.damageProp(node.elec.prop, jumpDamage * 0.75);
            } else if (!node.elec.prop.isDestroyed) {
              ctx.onIgniteProp?.(node.elec.prop, 18);
            }
          }
        } else {
          const hasBreak = Boolean(
            node.prop.destructible || node.prop.destruction?.breakHealth,
          );
          if (!hasBreak || !ctx.dynamicObjects.damageProp(node.prop, jumpDamage)) {
            ctx.onIgniteProp?.(node.prop, 18);
            ctx.dynamicObjects.releaseProp(
              node.prop,
              jumpDir
                .clone()
                .multiplyScalar(Math.max(3, 7 / node.prop.weight))
                .add(new THREE.Vector3(0, 1.8, 0)),
            );
          }
        }

        queue.push({
          pos: node.pos,
          bonus: node.bonus,
          hop: nextHop,
        });
      }
    }
  }

  public update(
    dt: number,
    ctx?: AbilityContext,
    isSelected = false,
  ): void {
    if (this.castAnimTimer > 0) {
      this.castAnimTimer = Math.max(0, this.castAnimTimer - dt);
    }

    if (this.forceFieldTimer > 0) {
      this.forceFieldTimer = Math.max(0, this.forceFieldTimer - dt);
    }

    this.isActive = this.castAnimTimer > 0 || this.forceFieldTimer > 0;

    // Tick down per-enemy reactive static shock cooldowns
    if (this.staticShockCooldowns.size > 0) {
      for (const [id, cd] of this.staticShockCooldowns.entries()) {
        if (cd - dt <= 0) {
          this.staticShockCooldowns.delete(id);
        } else {
          this.staticShockCooldowns.set(id, cd - dt);
        }
      }
    }

    if (!ctx) return;

    // Continuous rapid-fire stream while holding LMB with Lightning selected
    if (this.streamHeld && isSelected) {
      this.streamTimer -= dt;
      if (this.streamTimer <= 0) {
        this.onPrimaryFire(ctx);
      }
    } else if (this.streamTimer > 0) {
      this.streamTimer = Math.max(0, this.streamTimer - dt);
    }

    // Character Electrical Force field arcs + close-range reactive static shock
    const forceLevel = this.getForceLevel(isSelected);
    if (forceLevel > 0.02) {
      this.forceArcTickTimer -= dt;
      if (this.forceArcTickTimer <= 0) {
        this.forceArcTickTimer = this.forceFieldTimer > 0 ? 0.11 : 0.34;
        ctx.particles.spawnPlayerElectricForceArcs(
          ctx.playerController.position,
          forceLevel,
        );
      }

      // Reactive shock to melee-range enemies when surging with lightning power
      if (this.forceFieldTimer > 0) {
        const enemies = ctx.getEnemies?.();
        if (enemies && enemies.length > 0) {
          const pPos = ctx.playerController.position;
          _playerCenter.set(pPos.x, pPos.y + 0.95, pPos.z);
          for (let i = 0; i < enemies.length; i++) {
            const enemy = enemies[i];
            if (!enemy.isAlive() || this.staticShockCooldowns.has(enemy.id)) {
              continue;
            }
            enemy.getWorldCenter(_enemyPos);
            const distSq = _playerCenter.distanceToSquared(_enemyPos);
            if (distSq <= STATIC_SHOCK_RADIUS * STATIC_SHOCK_RADIUS) {
              this.staticShockCooldowns.set(enemy.id, STATIC_SHOCK_COOLDOWN);
              const dir = _enemyPos.clone().sub(_playerCenter);
              if (dir.lengthSq() > 1e-5) dir.normalize();
              else dir.set(0, 1, 0);

              ctx.particles.spawnLightningArc(
                _playerCenter,
                _enemyPos,
                0x7dd3fc,
                0.18,
                false,
                2.5,
              );
              ctx.particles.emitBurst(_enemyPos, 10, 0x7dd3fc, 5.5, 0.3, 6, 1.5);
              ctx.sound?.playChainArc();

              enemy.onDamage({
                targetId: enemy.id,
                amount: STATIC_SHOCK_DAMAGE,
                sourceAbility: 'lightning',
                hitPoint: { x: _enemyPos.x, y: _enemyPos.y, z: _enemyPos.z },
                direction: { x: dir.x, y: dir.y, z: dir.z },
                chainDepth: 1,
              });
            }
          }
        }
      }
    }
  }

  public getSlotInfo(isSelected: boolean): AbilitySlotInfo {
    const cost = Math.max(
      5,
      Math.round(LIGHTNING_ENERGY_COST / (1 + (this.level - 1) * 0.12)),
    );
    return {
      id: this.id,
      slot: this.slot,
      name: this.name,
      isSelected,
      isActive: this.isActive,
      cooldown: 0,
      cooldownRemaining: 0,
      energyLabel: `${cost} Energy`,
      statusText:
        this.forceFieldTimer > 0 ? 'Charged (LMB)' : 'Ready · No Cooldown',
    };
  }
}
