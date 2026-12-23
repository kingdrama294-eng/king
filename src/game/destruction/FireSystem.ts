import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { DisturbanceBus } from '../events/DisturbanceBus';
import { CollisionWorld } from '../physics/CollisionWorld';
import {
  DestructionBudgetConfig,
  getDestructionBudgetConfig,
} from '../QualitySettings';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { DynamicObjectManager, DynamicProp } from '../world/DynamicObjectManager';
import {
  ExplosionSize,
  FireSlotSnapshot,
  FlammabilityKind,
  WorldHazardTarget,
} from './DestructionTypes';

interface FireSlot {
  active: boolean;
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  intensity: number;
  age: number;
  maxDuration: number;
  prop?: DynamicProp;
  hazard?: WorldHazardTarget;
  smokeTimer: number;
  emberTimer: number;
  spreadCooldown: number;
  seed: number;
}

export interface FireVehicleTarget {
  id: string;
  position: THREE.Vector3;
  isBurning: boolean;
  isWrecked: boolean;
}

export interface FireCallbacks {
  onTriggerExplosion?: (
    position: THREE.Vector3,
    size: ExplosionSize,
    customDebrisColor?: number,
  ) => void;
  onSpawnScorchMark?: (
    x: number,
    yHint: number,
    z: number,
    radius: number,
  ) => void;
  onIgniteTrafficRadius?: (
    origin: THREE.Vector3,
    radius: number,
    heat: number,
  ) => void;
  onSyncVehicleFire?: (
    vehicleId: string,
    x: number,
    y: number,
    z: number,
  ) => void;
  onPedestrianHeatCheck?: (
    origin: THREE.Vector3,
    radius: number,
    damage: number,
  ) => void;
}

const MAX_TOTAL_FIRES = 28;
const MAX_DETAILED_FIRES = 12;
const FLAMES_PER_DETAILED = 4;
const MAX_FLAME_INSTANCES = MAX_DETAILED_FIRES * FLAMES_PER_DETAILED;
const MAX_SIMPLE_GLOW_INSTANCES = MAX_TOTAL_FIRES;
const MAX_FIRE_LIGHTS = 2;

const _tmpVec = new THREE.Vector3();
const _tmpDummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

function getBurnRateMultiplier(kind: FlammabilityKind): number {
  switch (kind) {
    case 'explosive':
      return 2.4;
    case 'foliage':
      return 1.85;
    case 'wood':
      return 1.55;
    case 'plastic':
      return 1.25;
    case 'vehicle':
      return 0.72;
    case 'metal':
      return 0.34;
    default:
      return 0;
  }
}

export class FireSystem {
  public readonly root = new THREE.Group();

  private readonly slots: FireSlot[] = [];
  private readonly snapshots: FireSlotSnapshot[] = [];
  private readonly flameGeo: THREE.ConeGeometry;
  private readonly flameMat: THREE.MeshBasicMaterial;
  private readonly flameInst: THREE.InstancedMesh;

  private readonly simpleGeo: THREE.SphereGeometry;
  private readonly simpleMat: THREE.MeshBasicMaterial;
  private readonly simpleInst: THREE.InstancedMesh;

  private readonly fireLights: THREE.PointLight[] = [];

  // Shared charred materials (never mutate MaterialLibrary globals!)
  private readonly charredWoodMat: THREE.MeshStandardMaterial;
  private readonly charredMetalMat: THREE.MeshStandardMaterial;
  private readonly charredFoliageMat: THREE.MeshStandardMaterial;

  private budget: DestructionBudgetConfig = getDestructionBudgetConfig('medium');
  private callbacks: FireCallbacks = {};
  private nextFireId = 1;
  private elapsed = 0;
  private spreadCursor = 0;
  private activeCount = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly particles: ParticleEffects,
    private readonly dynamicObjects: DynamicObjectManager,
    private readonly disturbances: DisturbanceBus,
    private readonly sound: SoundEffects,
  ) {
    this.root.name = 'PhonixFires';
    scene.add(this.root);

    this.charredWoodMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.96,
      metalness: 0.04,
    });
    this.charredMetalMat = new THREE.MeshStandardMaterial({
      color: 0x22252a,
      roughness: 0.85,
      metalness: 0.42,
    });
    this.charredFoliageMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.95,
      metalness: 0.02,
    });

    for (let i = 0; i < MAX_TOTAL_FIRES; i++) {
      this.slots.push({
        active: false,
        id: 0,
        x: 0,
        y: -100,
        z: 0,
        radius: 1.0,
        intensity: 0,
        age: 0,
        maxDuration: 12,
        smokeTimer: 0,
        emberTimer: 0,
        spreadCooldown: 1.0,
        seed: i * 1.731,
      });
    }

    // 1. Detailed flame tongue InstancedMesh (4 additive cones per detailed fire)
    this.flameGeo = new THREE.ConeGeometry(0.46, 1.55, 5);
    this.flameGeo.translate(0, 0.72, 0);
    this.flameMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.flameInst = new THREE.InstancedMesh(
      this.flameGeo,
      this.flameMat,
      MAX_FLAME_INSTANCES,
    );
    this.flameInst.frustumCulled = false;
    this.flameInst.renderOrder = 3;
    this.flameInst.count = 0;
    for (let i = 0; i < MAX_FLAME_INSTANCES; i++) {
      this.flameInst.setColorAt(i, _tmpColor.setHex(0xf97316));
    }
    this.root.add(this.flameInst);

    // 2. Simplified distant / overflow ember glow InstancedMesh
    this.simpleGeo = new THREE.SphereGeometry(0.65, 6, 5);
    this.simpleGeo.translate(0, 0.55, 0);
    this.simpleMat = new THREE.MeshBasicMaterial({
      color: 0xff7b22,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.simpleInst = new THREE.InstancedMesh(
      this.simpleGeo,
      this.simpleMat,
      MAX_SIMPLE_GLOW_INSTANCES,
    );
    this.simpleInst.frustumCulled = false;
    this.simpleInst.renderOrder = 3;
    this.simpleInst.count = 0;
    this.root.add(this.simpleInst);

    // 3. Up to 2 pooled flickering warm lights for nearby fires
    for (let i = 0; i < MAX_FIRE_LIGHTS; i++) {
      const light = new THREE.PointLight(0xff7722, 0, 22, 1.8);
      light.position.set(0, -100, 0);
      this.root.add(light);
      this.fireLights.push(light);
    }
  }

  public setCallbacks(callbacks: FireCallbacks): void {
    this.callbacks = callbacks;
  }

  public setDestructionBudget(budget: DestructionBudgetConfig): void {
    this.budget = budget;
  }

  public getActiveFireCount(): number {
    return this.activeCount;
  }

  public getActiveFires(): readonly FireSlotSnapshot[] {
    return this.snapshots;
  }

  public getCharredMaterial(kind: FlammabilityKind): THREE.MeshStandardMaterial {
    if (kind === 'foliage') return this.charredFoliageMat;
    if (kind === 'wood') return this.charredWoodMat;
    return this.charredMetalMat;
  }

  public applyCharAppearance(prop: DynamicProp): void {
    if (prop.damageState === 'charred' || prop.damageState === 'destroyed') return;
    prop.damageState = 'charred';
    const flam = prop.destruction?.flammability ?? 'metal';
    const fallbackMat = this.getCharredMaterial(flam);
    prop.mesh.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (flam === 'foliage') {
        // Keep bark dark wood and crown dark charcoal
        const col = (mesh.material as THREE.MeshStandardMaterial)?.color;
        if (col && col.g > col.r * 1.08) {
          mesh.material = this.charredFoliageMat;
        } else {
          mesh.material = this.charredWoodMat;
        }
      } else {
        mesh.material = fallbackMat;
      }
    });
  }

  private allocateSlot(
    x: number,
    y: number,
    z: number,
    radius: number,
    duration: number,
    prop?: DynamicProp,
    hazard?: WorldHazardTarget,
  ): FireSlot | null {
    const cap = Math.min(MAX_TOTAL_FIRES, Math.max(4, this.budget.maxTotalFires));

    // Merge if an active fire is already very close or bound to the same target
    for (let i = 0; i < cap; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      if (prop && s.prop === prop) {
        s.intensity = Math.min(1.35, s.intensity + 0.35);
        return s;
      }
      if (hazard && s.hazard === hazard) {
        s.intensity = Math.min(1.35, s.intensity + 0.35);
        return s;
      }
      if (!prop && !hazard && !s.prop && !s.hazard) {
        const dSq = (s.x - x) ** 2 + (s.z - z) ** 2 + (s.y - y) ** 2;
        if (dSq < 2.2 * 2.2) {
          s.intensity = Math.min(1.35, Math.max(s.intensity, 0.85));
          s.age = Math.min(s.age, duration * 0.25);
          return s;
        }
      }
    }

    let chosen: FireSlot | null = null;
    for (let i = 0; i < cap; i++) {
      const s = this.slots[i];
      if (!s.active) {
        chosen = s;
        break;
      }
    }
    if (!chosen) {
      // Steal oldest non-prop fire if full
      for (let i = 0; i < cap; i++) {
        const s = this.slots[i];
        if (!s.prop && (!chosen || s.age > chosen.age)) {
          chosen = s;
        }
      }
    }
    if (!chosen) return null;

    chosen.active = true;
    chosen.id = this.nextFireId++;
    chosen.x = x;
    chosen.y = y;
    chosen.z = z;
    chosen.radius = THREE.MathUtils.clamp(radius, 0.7, 3.0);
    chosen.intensity = 0.55;
    chosen.age = 0;
    chosen.maxDuration = duration;
    chosen.prop = prop;
    chosen.hazard = hazard;
    chosen.smokeTimer = 0.08;
    chosen.emberTimer = 0.05;
    chosen.spreadCooldown = 0.9 + Math.random() * 0.8;
    return chosen;
  }

  public igniteProp(prop: DynamicProp, initialHeat = 30): boolean {
    if (prop.isDestroyed) return false;
    const flam = prop.destruction?.flammability ?? 'metal';
    if (flam === 'none') return false;

    const rate = getBurnRateMultiplier(flam);
    if (rate <= 0) return false;

    if (prop.burnHealth === undefined) {
      prop.burnHealth = prop.destruction?.burnHealth ?? (flam === 'metal' ? 95 : 42);
      prop.maxBurnHealth = prop.burnHealth;
    }
    prop.burnHeat = (prop.burnHeat ?? 0) + initialHeat * rate;

    // Require enough heat threshold to ignite metal/vehicles, instant on wood/foliage/explosive
    const threshold = flam === 'metal' ? 24 : flam === 'vehicle' ? 18 : 8;
    if (!prop.isBurning && (prop.burnHeat ?? 0) < threshold) {
      return false;
    }

    const alreadyBurning = Boolean(prop.isBurning);
    prop.isBurning = true;
    prop.damageState = 'burning';

    const radius = THREE.MathUtils.clamp(Math.max(prop.width, prop.depth) * 0.65, 0.85, 2.6);
    const slot = this.allocateSlot(
      prop.mesh.position.x,
      prop.mesh.position.y + Math.min(0.45, prop.height * 0.25),
      prop.mesh.position.z,
      radius,
      16,
      prop,
      undefined,
    );

    if (!alreadyBurning && slot) {
      this.sound.playFireIgnite(prop.mesh.position);
      this.disturbances.emit(
        prop.mesh.position.x,
        prop.mesh.position.y,
        prop.mesh.position.z,
        16,
        'fire',
        'player',
      );
    }
    return Boolean(slot);
  }

  public igniteHazard(hazard: WorldHazardTarget, initialHeat = 35): boolean {
    if (hazard.detonated) return false;
    const slot = this.allocateSlot(
      hazard.position.x,
      hazard.position.y - 0.35,
      hazard.position.z,
      Math.max(1.0, hazard.radius * 0.7),
      7.5,
      undefined,
      hazard,
    );
    hazard.health -= initialHeat * 0.45;
    if (hazard.health <= 0 && !hazard.detonated) {
      this.detonateHazard(hazard);
      return true;
    }
    if (slot) {
      this.sound.playFireIgnite(hazard.position);
    }
    return Boolean(slot);
  }

  private detonateHazard(hazard: WorldHazardTarget): void {
    if (hazard.detonated) return;
    hazard.detonated = true;
    hazard.onDetonate?.();
    this.callbacks.onTriggerExplosion?.(
      hazard.position.clone(),
      hazard.explosionSize,
      0x475569,
    );
  }

  public ignitePoint(pos: THREE.Vector3, radius = 1.4, duration = 9.0): boolean {
    const groundY = this.collision.findGroundHeight(
      pos.x,
      pos.z,
      0.25,
      pos.y + 1.5,
      { walkableOnly: true },
    );
    const fireY = Math.abs(pos.y - groundY) < 1.2 ? groundY + 0.04 : pos.y;
    const slot = this.allocateSlot(pos.x, fireY, pos.z, radius, duration);
    if (slot) {
      this.disturbances.emit(pos.x, fireY, pos.z, 14, 'fire', 'player');
      return true;
    }
    return false;
  }

  public igniteRadius(origin: THREE.Vector3, radius: number, heat: number): void {
    const rSq = radius * radius;

    // 1. Ignite dynamic props in radius
    const props = this.dynamicObjects.getProps();
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      if (prop.isDestroyed || prop.isHeld) continue;
      const dx = prop.mesh.position.x - origin.x;
      const dz = prop.mesh.position.z - origin.z;
      const reach = radius + prop.boundingRadius;
      if (dx * dx + dz * dz <= reach * reach) {
        const dy = Math.abs(prop.mesh.position.y - origin.y);
        if (dy < 6.0) {
          this.igniteProp(prop, heat);
        }
      }
    }

    // 2. Ignite world hazard targets (gas pumps, etc.)
    const hazards = this.dynamicObjects.getHazards();
    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i];
      if (h.detonated) continue;
      const dSq =
        (h.position.x - origin.x) ** 2 + (h.position.z - origin.z) ** 2;
      if (dSq <= (radius + h.radius) ** 2 && Math.abs(h.position.y - origin.y) < 6.5) {
        this.igniteHazard(h, heat);
      }
    }

    // 3. Ignite traffic vehicles
    this.callbacks.onIgniteTrafficRadius?.(origin, radius, heat);

    // 4. Spawn 1-2 surface ground fires near impact center
    if (rSq > 1.5) {
      this.ignitePoint(origin, Math.min(2.2, radius * 0.35), 8.5);
    }
  }

  public applyWaterSuppression(
    x: number,
    y: number,
    z: number,
    radius: number,
    strength = 1.0,
  ): number {
    const rSq = radius * radius;
    let extinguished = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      const dx = s.x - x;
      const dy = s.y - y;
      const dz = s.z - z;
      if (dx * dx + dy * dy + dz * dz <= rSq) {
        s.intensity -= 0.75 * strength;
        s.age += 2.4 * strength;
        if (s.prop) {
          s.prop.burnHeat = Math.max(0, (s.prop.burnHeat ?? 0) - 25 * strength);
        }
        _tmpVec.set(s.x, s.y + 0.6, s.z);
        this.particles.emitBurst(_tmpVec, 6, 0xe2e8f0, 3.2, 0.55, -1.5, 2.2);
        if (s.intensity <= 0.12) {
          this.extinguishSlot(s);
          extinguished++;
        }
      }
    }
    return extinguished;
  }

  private extinguishSlot(s: FireSlot): void {
    if (s.prop && !s.prop.isDestroyed) {
      s.prop.isBurning = false;
      if (s.prop.damageState === 'burning') {
        s.prop.damageState =
          (s.prop.burnHealth ?? 10) < (s.prop.maxBurnHealth ?? 40) * 0.45
            ? 'charred'
            : 'damaged';
      }
    }
    s.active = false;
    s.prop = undefined;
    s.hazard = undefined;
  }

  private trySpreadFromSlot(s: FireSlot): void {
    const spreadR = 5.4;
    const spreadRSq = spreadR * spreadR;
    _tmpVec.set(s.x, s.y, s.z);

    const props = this.dynamicObjects.getProps();
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p === s.prop || p.isDestroyed || p.isBurning || p.isHeld) continue;
      const flam = p.destruction?.flammability ?? 'metal';
      if (flam === 'none' || flam === 'metal') continue;
      const dx = p.mesh.position.x - s.x;
      const dz = p.mesh.position.z - s.z;
      if (dx * dx + dz * dz <= spreadRSq && Math.abs(p.mesh.position.y - s.y) < 4.5) {
        this.igniteProp(p, 14);
        break;
      }
    }

    const hazards = this.dynamicObjects.getHazards();
    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i];
      if (h === s.hazard || h.detonated) continue;
      const dSq = (h.position.x - s.x) ** 2 + (h.position.z - s.z) ** 2;
      if (dSq <= spreadRSq) {
        this.igniteHazard(h, 16);
        break;
      }
    }
  }

  public update(
    dt: number,
    cameraPos: THREE.Vector3,
    dayFactor: number,
    rainIntensity: number,
  ): void {
    this.elapsed += dt;
    this.snapshots.length = 0;

    let detailedCount = 0;
    let flameInstanceCount = 0;
    let simpleInstanceCount = 0;
    let activeFires = 0;

    // Collect up to 2 nearest active fires for flickering point lights
    let bestD1 = Infinity;
    let bestD2 = Infinity;
    let best1: FireSlot | null = null;
    let best2: FireSlot | null = null;

    const detailedCap = Math.min(MAX_DETAILED_FIRES, this.budget.maxDetailedFires);
    const rainSuppress = rainIntensity > 0.14 ? rainIntensity : 0;

    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;

      s.age += dt;

      // Sync position with attached prop / hazard
      if (s.prop) {
        if (s.prop.isDestroyed || !s.prop.mesh.visible) {
          this.extinguishSlot(s);
          continue;
        }
        s.x = s.prop.mesh.position.x;
        s.y = s.prop.mesh.position.y + Math.min(0.4, s.prop.height * 0.22);
        s.z = s.prop.mesh.position.z;

        const flam = s.prop.destruction?.flammability ?? 'metal';
        const burnMult = getBurnRateMultiplier(flam);

        if (rainSuppress > 0) {
          s.intensity -= dt * rainSuppress * 0.45;
          if (s.intensity <= 0.14) {
            this.extinguishSlot(s);
            continue;
          }
        } else {
          // Ramp up intensity during initial ignite -> grow phase
          s.intensity = Math.min(1.25, s.intensity + dt * 0.24 * burnMult);
          const burnDamage = dt * 6.5 * burnMult * Math.max(0.4, s.intensity);
          s.prop.burnHealth = (s.prop.burnHealth ?? 40) - burnDamage;

          if ((s.prop.burnHealth ?? 0) <= 0) {
            const expSpec = s.prop.destruction?.explosive;
            if (expSpec) {
              const expPos = s.prop.mesh.position.clone();
              expPos.y += s.prop.height * 0.5;
              const debrisCol = s.prop.destruction?.debrisColor;
              this.dynamicObjects.damageProp(s.prop, 99999);
              this.extinguishSlot(s);
              this.callbacks.onTriggerExplosion?.(expPos, expSpec.size, debrisCol);
              continue;
            } else if (s.prop.destruction?.collapseOnBurnOut) {
              this.applyCharAppearance(s.prop);
              this.dynamicObjects.triggerTopple(s.prop, 3.6);
              this.callbacks.onSpawnScorchMark?.(
                s.x,
                s.prop.mesh.position.y,
                s.z,
                s.radius * 1.1,
              );
              this.extinguishSlot(s);
              continue;
            } else {
              this.applyCharAppearance(s.prop);
              if (s.prop.destructible && flam === 'wood') {
                this.dynamicObjects.damageProp(s.prop, 99999);
              }
              this.callbacks.onSpawnScorchMark?.(
                s.x,
                s.prop.mesh.position.y,
                s.z,
                s.radius * 1.0,
              );
              this.extinguishSlot(s);
              continue;
            }
          }
        }
      } else if (s.hazard) {
        if (s.hazard.detonated) {
          this.extinguishSlot(s);
          continue;
        }
        if (rainSuppress > 0) {
          s.intensity -= dt * rainSuppress * 0.5;
          if (s.intensity <= 0.14) {
            this.extinguishSlot(s);
            continue;
          }
        } else {
          s.intensity = Math.min(1.3, s.intensity + dt * 0.35);
          s.hazard.health -= dt * 11.5;
          if (s.hazard.health <= 0) {
            this.detonateHazard(s.hazard);
            this.extinguishSlot(s);
            continue;
          }
        }
      } else {
        // Surface / ground fire lifecycle: ignite (0..1.5s) -> grow -> burnOut -> scorch
        if (rainSuppress > 0) {
          s.age += dt * rainSuppress * 3.8;
          s.intensity -= dt * rainSuppress * 0.55;
        } else if (s.age < 1.8) {
          s.intensity = Math.min(1.15, 0.45 + (s.age / 1.8) * 0.7);
        } else if (s.age > s.maxDuration * 0.65) {
          const fadeT =
            (s.age - s.maxDuration * 0.65) / Math.max(0.5, s.maxDuration * 0.35);
          s.intensity = Math.max(0.05, 1.15 * (1 - fadeT));
        }

        if (s.age >= s.maxDuration || s.intensity <= 0.1) {
          this.callbacks.onSpawnScorchMark?.(s.x, s.y, s.z, s.radius * 1.05);
          this.extinguishSlot(s);
          continue;
        }
      }

      // Amortized fire spread
      s.spreadCooldown -= dt;
      if (s.spreadCooldown <= 0 && rainSuppress < 0.35 && s.intensity > 0.48) {
        s.spreadCooldown = 1.6 + Math.random() * 1.2;
        if ((i + this.spreadCursor) % 2 === 0) {
          this.trySpreadFromSlot(s);
        }
      }

      // Smoke & glowing embers particles
      s.smokeTimer -= dt;
      if (s.smokeTimer <= 0) {
        s.smokeTimer = detailedCount < detailedCap ? 0.18 : 0.42;
        this.particles.spawnParticle(
          s.x + (Math.random() - 0.5) * s.radius * 0.6,
          s.y + 0.9 * s.intensity,
          s.z + (Math.random() - 0.5) * s.radius * 0.6,
          (Math.random() - 0.5) * 0.7,
          2.2 + Math.random() * 1.4,
          (Math.random() - 0.5) * 0.7,
          0x292524,
          1.15,
          -0.6,
        );
      }

      s.emberTimer -= dt;
      if (s.emberTimer <= 0 && detailedCount < detailedCap) {
        s.emberTimer = 0.24;
        this.particles.spawnParticle(
          s.x + (Math.random() - 0.5) * s.radius * 0.5,
          s.y + 0.55,
          s.z + (Math.random() - 0.5) * s.radius * 0.5,
          (Math.random() - 0.5) * 1.4,
          3.4 + Math.random() * 2.0,
          (Math.random() - 0.5) * 1.4,
          0xfbbf24,
          0.75,
          1.5,
        );
      }

      // Periodically notify nearby pedestrians / hazards of heat
      if ((i + this.spreadCursor) % 5 === 0) {
        _tmpVec.set(s.x, s.y, s.z);
        this.callbacks.onPedestrianHeatCheck?.(_tmpVec, s.radius + 2.2, 6 * dt);
      }

      activeFires++;
      this.snapshots.push({
        id: s.id,
        x: s.x,
        y: s.y,
        z: s.z,
        intensity: s.intensity,
        radius: s.radius,
      });

      const dSq =
        (s.x - cameraPos.x) ** 2 +
        (s.y - cameraPos.y) ** 2 +
        (s.z - cameraPos.z) ** 2;

      if (dSq < bestD1) {
        bestD2 = bestD1;
        best2 = best1;
        bestD1 = dSq;
        best1 = s;
      } else if (dSq < bestD2) {
        bestD2 = dSq;
        best2 = s;
      }

      // Render detailed animated flame tongues for up to 12 fires within 120m
      if (detailedCount < detailedCap && dSq < 120 * 120) {
        detailedCount++;
        for (let t = 0; t < FLAMES_PER_DETAILED; t++) {
          if (flameInstanceCount >= MAX_FLAME_INSTANCES) break;
          const angle = t * (Math.PI * 0.5) + s.seed + this.elapsed * 2.6;
          const offsetR = s.radius * (t === 0 ? 0.08 : 0.34);
          const ox = s.x + Math.cos(angle) * offsetR;
          const oz = s.z + Math.sin(angle) * offsetR;
          const flicker =
            0.82 + Math.sin(this.elapsed * 14.5 + s.seed + t * 1.9) * 0.24;
          const sx = s.radius * (t === 0 ? 0.95 : 0.65) * s.intensity;
          const sy =
            (0.95 + s.radius * 0.55) * s.intensity * flicker * (t === 0 ? 1.25 : 0.92);

          _tmpDummy.position.set(ox, s.y - 0.05, oz);
          _tmpDummy.rotation.set(
            Math.sin(this.elapsed * 9 + t) * 0.14,
            angle,
            Math.cos(this.elapsed * 11 + t) * 0.14,
          );
          _tmpDummy.scale.set(sx, sy, sx);
          _tmpDummy.updateMatrix();
          this.flameInst.setMatrixAt(flameInstanceCount, _tmpDummy.matrix);

          if (t === 0) {
            _tmpColor.setHex(0xfef08a); // bright hot inner yellow core
          } else if (t % 2 === 1) {
            _tmpColor.setHex(0xf97316); // vibrant orange flame
          } else {
            _tmpColor.setHex(0xef4444); // red outer tip
          }
          this.flameInst.setColorAt(flameInstanceCount, _tmpColor);
          flameInstanceCount++;
        }
      } else if (simpleInstanceCount < MAX_SIMPLE_GLOW_INSTANCES && dSq < 280 * 280) {
        // Simplified ember glow for extra / distant fires
        const flicker = 0.85 + Math.sin(this.elapsed * 9 + s.seed) * 0.18;
        _tmpDummy.position.set(s.x, s.y, s.z);
        _tmpDummy.rotation.set(0, 0, 0);
        _tmpDummy.scale.setScalar(s.radius * 0.95 * s.intensity * flicker);
        _tmpDummy.updateMatrix();
        this.simpleInst.setMatrixAt(simpleInstanceCount++, _tmpDummy.matrix);
      }
    }

    this.spreadCursor = (this.spreadCursor + 1) % MAX_TOTAL_FIRES;
    this.activeCount = activeFires;

    this.flameInst.count = flameInstanceCount;
    if (flameInstanceCount > 0) {
      this.flameInst.instanceMatrix.needsUpdate = true;
      if (this.flameInst.instanceColor) {
        this.flameInst.instanceColor.needsUpdate = true;
      }
    }

    this.simpleInst.count = simpleInstanceCount;
    if (simpleInstanceCount > 0) {
      this.simpleInst.instanceMatrix.needsUpdate = true;
    }

    // Flickering night-reactive fire PointLights
    const nightBoost = 1.0 + (1.0 - THREE.MathUtils.clamp(dayFactor, 0, 1)) * 1.45;
    const nearest = [best1, best2];
    for (let l = 0; l < MAX_FIRE_LIGHTS; l++) {
      const target = nearest[l];
      const light = this.fireLights[l];
      if (target && (l === 0 ? bestD1 : bestD2) < 95 * 95) {
        const flick = 0.82 + Math.sin(this.elapsed * 21 + l * 3.1) * 0.18;
        light.position.set(target.x, target.y + 1.2, target.z);
        light.intensity = target.intensity * 4.8 * nightBoost * flick;
      } else {
        light.intensity = 0;
      }
    }
  }

  public dispose(): void {
    this.flameGeo.dispose();
    this.flameMat.dispose();
    this.simpleGeo.dispose();
    this.simpleMat.dispose();
    this.charredWoodMat.dispose();
    this.charredMetalMat.dispose();
    this.charredFoliageMat.dispose();
    this.scene.remove(this.root);
  }
}
