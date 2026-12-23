import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { DisturbanceBus } from '../events/DisturbanceBus';
import { DetailLevel, SharedHumanoidGeometries } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { CharacterQualityLevel, EnemyClass, EnemyHudTarget, RegionId } from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { RegionEncounterZoneSpec } from '../world/RegionBuilderTypes';
import { NightGlowPool } from '../world/NightGlowPool';
import { EnemyAttackCallback, EnemyEntity } from './EnemyEntity';
import { KillaSecurityDrones } from './KillaSecurityDrones';

export interface EncounterZoneConfig {
  id: string;
  regionId?: RegionId;
  label: string;
  center: THREE.Vector3;
  patrolPoints: THREE.Vector3[];
  composition: EnemyClass[];
  respawnInterval: number;
  maxDifficultyWeight: number;
}

interface ZoneRuntimeState {
  config: EncounterZoneConfig;
  respawnTimer: number;
  wasCleared: boolean;
}

const _camDir = new THREE.Vector3();
const _toEnemy = new THREE.Vector3();
const _enemyCenter = new THREE.Vector3();
const _projScreenMatrix = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _enemySphere = new THREE.Sphere(new THREE.Vector3(), 1.6);

export class EncounterManager {
  public readonly root = new THREE.Group();
  private readonly sharedGeos = new SharedHumanoidGeometries();
  private readonly enemies: EnemyEntity[] = [];
  private readonly zones: ZoneRuntimeState[] = [];
  private maxActiveEnemies = 14;
  private defeatedCount = 0;
  private spawnCounter = 1;
  private frameCounter = 0;
  private maxShadowCasters = 4;
  private cullDistance = 160;
  private characterQuality: CharacterQualityLevel = 'high';
  private readonly securityDrones = new KillaSecurityDrones();

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly particles: ParticleEffects,
    private readonly disturbances: DisturbanceBus,
    private readonly sound: SoundEffects,
    private readonly attackCallbacks: Omit<EnemyAttackCallback, 'onDefeated'>,
  ) {
    this.root.name = 'PhonixEnemies';
    this.root.add(this.securityDrones.root);
    scene.add(this.root);
    this.initZones();
    this.spawnInitialEncounters();
  }

  private initZones(): void {
    const zoneDefs: EncounterZoneConfig[] = [
      {
        id: 'zone-se-yard',
        label: 'SE Industrial Yard',
        center: new THREE.Vector3(26, 0.14, 28),
        patrolPoints: [
          new THREE.Vector3(25, 0.14, 26),
          new THREE.Vector3(31, 0.14, 34),
          new THREE.Vector3(24, 0.14, 42),
          new THREE.Vector3(18, 0.14, 32),
        ],
        composition: ['standard', 'heavy'],
        respawnInterval: 24,
        maxDifficultyWeight: 2,
      },
      {
        id: 'zone-ne-plaza',
        label: 'NE Civic Plaza',
        center: new THREE.Vector3(36, 0.18, -32),
        patrolPoints: [
          new THREE.Vector3(36, 0.18, -22),
          new THREE.Vector3(44, 0.18, -30),
          new THREE.Vector3(28, 0.18, -42),
          new THREE.Vector3(19, 0.18, -34),
        ],
        composition: ['standard', 'elite'],
        respawnInterval: 26,
        maxDifficultyWeight: 2,
      },
      {
        id: 'zone-nw-alley',
        label: 'NW Tower Perimeter',
        center: new THREE.Vector3(-44, 0.14, -46),
        patrolPoints: [
          new THREE.Vector3(-54, 0.14, -36),
          new THREE.Vector3(-56, 0.14, -56),
          new THREE.Vector3(-36, 0.14, -56),
          new THREE.Vector3(-28, 0.14, -42),
        ],
        composition: ['standard', 'heavy'],
        respawnInterval: 28,
        maxDifficultyWeight: 2,
      },
      {
        id: 'zone-sw-courtyard',
        label: 'SW Courtyard Patrol',
        center: new THREE.Vector3(-46, 0.14, 28),
        patrolPoints: [
          new THREE.Vector3(-54, 0.14, 20),
          new THREE.Vector3(-34, 0.14, 26),
          new THREE.Vector3(-28, 0.14, 38),
          new THREE.Vector3(-54, 0.14, 42),
        ],
        composition: ['standard', 'elite'],
        respawnInterval: 26,
        maxDifficultyWeight: 2,
      },
    ];

    for (const cfg of zoneDefs) {
      this.zones.push({
        config: cfg,
        respawnTimer: 0,
        wasCleared: false,
      });
    }
  }

  private spawnInitialEncounters(): void {
    for (const z of this.zones) {
      this.spawnZoneSquad(z.config);
    }
  }

  public registerRegionZones(
    regionId: RegionId,
    specs: RegionEncounterZoneSpec[],
  ): void {
    this.unregisterRegionZones(regionId);
    for (const s of specs) {
      const cfg: EncounterZoneConfig = {
        id: s.id,
        regionId,
        label: s.label,
        center: new THREE.Vector3(s.center.x, s.center.y, s.center.z),
        patrolPoints: s.patrolPoints.map((p) => {
          const maxProbeY = Math.max(this.collision.getTerrainY(p.x, p.z), p.y, 0) + 4.0;
          return new THREE.Vector3(
            p.x,
            this.collision.findGroundHeight(p.x, p.z, 0.35, maxProbeY, {
              walkableOnly: true,
            }),
            p.z,
          );
        }),
        composition: s.composition,
        respawnInterval: s.respawnInterval,
        maxDifficultyWeight: 2,
      };
      this.zones.push({
        config: cfg,
        respawnTimer: 0,
        wasCleared: false,
      });
      this.spawnZoneSquad(cfg);
    }
  }

  public unregisterRegionZones(regionId: RegionId): void {
    const removedPrefixIds = new Set<string>();
    for (let i = this.zones.length - 1; i >= 0; i--) {
      if (this.zones[i].config.regionId === regionId) {
        removedPrefixIds.add(this.zones[i].config.id);
        this.zones.splice(i, 1);
      }
    }
    if (removedPrefixIds.size === 0) return;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      let match = false;
      for (const zid of removedPrefixIds) {
        if (e.id.startsWith(zid)) {
          match = true;
          break;
        }
      }
      if (match) {
        this.root.remove(e.rig.root);
        e.dispose();
        this.enemies.splice(i, 1);
      }
    }
  }

  public spawnEnemy(
    enemyClass: EnemyClass,
    pos: THREE.Vector3,
    patrolPoints: THREE.Vector3[],
    zoneId?: string,
  ): EnemyEntity | null {
    if (this.getAliveCount() >= this.maxActiveEnemies) return null;

    const maxProbeY = Math.max(this.collision.getTerrainY(pos.x, pos.z), pos.y, 0) + 4.0;
    const groundY = this.collision.findGroundHeight(pos.x, pos.z, 0.35, maxProbeY, {
      walkableOnly: true,
    });
    const spawn = new THREE.Vector3(pos.x, groundY, pos.z);
    const id = `${zoneId ?? 'encounter'}-${enemyClass}-${this.spawnCounter++}`;

    const enemy = new EnemyEntity(
      id,
      enemyClass,
      spawn,
      patrolPoints,
      this.sharedGeos,
      this.collision,
      this.particles,
      this.sound,
      {
        ...this.attackCallbacks,
        onDefeated: (defeated) => {
          this.defeatedCount++;
          this.disturbances.emit(
            defeated.position.x,
            defeated.position.y + 1,
            defeated.position.z,
            20,
            'combat',
            'player',
          );
        },
      },
    );

    enemy.rig.setCharacterQuality(this.characterQuality);
    this.root.add(enemy.rig.root);
    this.enemies.push(enemy);
    return enemy;
  }

  private spawnZoneSquad(cfg: EncounterZoneConfig): void {
    cfg.composition.forEach((cls, idx) => {
      const wp = cfg.patrolPoints[idx % cfg.patrolPoints.length];
      const offsetX = idx * 2.2 - 1.0;
      const pos = new THREE.Vector3(wp.x + offsetX, wp.y, wp.z);
      const rotatedPatrol = cfg.patrolPoints
        .slice(idx)
        .concat(cfg.patrolPoints.slice(0, idx));
      this.spawnEnemy(cls, pos, rotatedPatrol, cfg.id);
    });
  }

  public getEnemies(): readonly EnemyEntity[] {
    return this.enemies;
  }

  public getAliveEnemies(): EnemyEntity[] {
    return this.enemies.filter((e) => e.isAlive());
  }

  public getAliveCount(): number {
    let count = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].isAlive()) count++;
    }
    return count;
  }

  public getDefeatedCount(): number {
    return this.defeatedCount;
  }

  public notifySquadAlert(sourceEnemy: EnemyEntity, playerPos: THREE.Vector3): void {
    for (let i = 0; i < this.enemies.length; i++) {
      const other = this.enemies[i];
      if (other === sourceEnemy || !other.isAlive()) continue;
      const dSq =
        (other.position.x - sourceEnemy.position.x) ** 2 +
        (other.position.z - sourceEnemy.position.z) ** 2;
      if (dSq <= 18 * 18) {
        other.alertToPosition(playerPos);
      }
    }
  }

  public getBestHudTarget(
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
  ): EnemyHudTarget | null {
    camera.getWorldDirection(_camDir).normalize();
    let best: EnemyEntity | null = null;
    let bestScore = -Infinity;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.isAlive()) continue;
      e.getWorldCenter(_enemyCenter);
      const dist = _enemyCenter.distanceTo(playerPos);
      if (dist > 40) continue;

      _toEnemy.subVectors(_enemyCenter, camera.position).normalize();
      const aimDot = _toEnemy.dot(_camDir);

      // Prefer aimed target, or currently engaged / damaged nearby enemy
      const isEngaged = e.isActivelyHostile() || e.health < e.maxHealth;
      if (aimDot < 0.82 && !isEngaged) continue;

      const score =
        aimDot * 10 +
        (e.health < e.maxHealth ? 3.5 : 0) +
        (e.isActivelyHostile() ? 2.5 : 0) -
        dist * 0.12;
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }

    if (!best) return null;
    return {
      id: best.id,
      name: best.stats.label,
      enemyClass: best.enemyClass,
      aiState: best.aiState,
      health: best.health,
      maxHealth: best.maxHealth,
      distance: Math.hypot(
        best.position.x - playerPos.x,
        best.position.z - playerPos.z,
      ),
    };
  }

  public setQualitySettings(
    maxShadowCasters: number,
    cullDistance: number,
    maxActiveEnemies = 14,
    maxDrones = 10,
  ): void {
    this.maxShadowCasters = Math.max(0, maxShadowCasters);
    this.cullDistance = Math.max(90, cullDistance);
    this.maxActiveEnemies = THREE.MathUtils.clamp(maxActiveEnemies, 4, 20);
    this.securityDrones.setQualityCap(maxDrones);
  }

  public setCharacterQuality(level: CharacterQualityLevel): void {
    this.characterQuality = level;
    for (let i = 0; i < this.enemies.length; i++) {
      this.enemies[i].rig.setCharacterQuality(level);
    }
  }

  public submitNightGlowAnchors(glowPool: NightGlowPool): void {
    this.securityDrones.submitNightGlowAnchors(glowPool);
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    isPlayerAlive: boolean,
    camera?: THREE.Camera,
    alertBoost = false,
  ): void {
    this.frameCounter++;
    const activeDisturbances = this.disturbances.getActive();
    let anyEnemyHostile = alertBoost;

    const hasCamera = Boolean(camera);
    if (camera) {
      camera.updateMatrixWorld();
      _projScreenMatrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
      _frustum.setFromProjectionMatrix(_projScreenMatrix);
    }
    const refX = camera ? camera.position.x : playerPos.x;
    const refZ = camera ? camera.position.z : playerPos.z;
    const cullSq = this.cullDistance * this.cullDistance;
    let shadowCastersUsed = 0;

    // 1. Update enemies + react to nearby disturbances + squad coordination
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.isRemoved) {
        this.root.remove(e.rig.root);
        e.dispose();
        this.enemies.splice(i, 1);
        continue;
      }

      const distToRefSq =
        (e.position.x - refX) ** 2 + (e.position.z - refZ) ** 2;
      const lod: DetailLevel =
        distToRefSq < 26 * 26 ? 0 : distToRefSq < 58 * 58 ? 1 : 2;
      e.rig.setDetailLevel(lod);

      let visible = distToRefSq <= cullSq;
      if (visible && hasCamera && distToRefSq > 18 * 18) {
        _enemySphere.center.set(e.position.x, e.position.y + 1.0, e.position.z);
        visible = _frustum.intersectsSphere(_enemySphere);
      }
      e.rig.root.visible = visible;

      const outlineDistSq =
        this.characterQuality === 'high'
          ? 26 * 26
          : this.characterQuality === 'medium'
            ? 18 * 18
            : -1;
      e.rig.setOutlinesActive(
        visible && lod === 0 && distToRefSq <= outlineDistSq,
      );

      const allowShadow =
        visible &&
        lod === 0 &&
        this.maxShadowCasters > 0 &&
        distToRefSq <= 26 * 26 &&
        shadowCastersUsed < this.maxShadowCasters;
      e.rig.setShadowCasting(allowShadow);
      if (allowShadow) shadowCastersUsed++;

      // Broadcast recent disturbances to unaware/patrolling enemies in hearing radius
      if (e.isAlive()) {
        for (let d = 0; d < activeDisturbances.length; d++) {
          const ev = activeDisturbances[d];
          if (ev.age > 0.25) continue;
          const dx = e.position.x - ev.x;
          const dz = e.position.z - ev.z;
          const r = ev.radius + (e.enemyClass === 'elite' ? 6 : 0);
          if (dx * dx + dz * dz <= r * r) {
            e.receiveDisturbance(ev.x, ev.y, ev.z, ev.severity);
          }
        }
      }

      const farPassive =
        distToRefSq > 52 * 52 &&
        !e.isActivelyHostile() &&
        !e.isHeld &&
        !e.isThrown;
      if (farPassive) {
        e.aiAccumDt += dt;
        if ((i + this.frameCounter) % 3 !== 0) {
          continue;
        }
      }

      const stepDt = farPassive ? e.aiAccumDt : dt;
      e.aiAccumDt = 0;

      const prevState = e.aiState;
      e.update(stepDt, playerPos, isPlayerAlive);

      if (e.isActivelyHostile()) {
        anyEnemyHostile = true;
      }
      if (
        prevState !== 'Alert' &&
        prevState !== 'Combat' &&
        (e.aiState === 'Alert' || e.aiState === 'Combat')
      ) {
        this.notifySquadAlert(e, playerPos);
      }
    }

    this.securityDrones.update(dt, playerPos, anyEnemyHostile);

    // 2. Encounter Zone Respawn Management (never spawns beside player!)
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      const prefix = z.config.id;
      let aliveInZone = 0;
      for (let k = 0; k < this.enemies.length; k++) {
        if (this.enemies[k].id.startsWith(prefix) && this.enemies[k].isAlive()) {
          aliveInZone++;
        }
      }

      if (aliveInZone === 0) {
        if (!z.wasCleared) {
          z.wasCleared = true;
          z.respawnTimer = z.config.respawnInterval;
        } else {
          z.respawnTimer -= dt;
          if (z.respawnTimer <= 0 && this.getAliveCount() < this.maxActiveEnemies) {
            const distFromPlayer = Math.hypot(
              z.config.center.x - playerPos.x,
              z.config.center.z - playerPos.z,
            );
            // Only respawn when player is at least 18m away from the zone center
            if (distFromPlayer >= 18) {
              this.spawnZoneSquad(z.config);
              z.wasCleared = false;
            }
          }
        }
      } else {
        z.wasCleared = false;
      }
    }
  }

  public dispose(): void {
    this.enemies.forEach((e) => e.dispose());
    this.enemies.length = 0;
    this.securityDrones.dispose();
    this.sharedGeos.dispose();
  }
}
