import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { EnemyEntity } from '../enemies/EnemyEntity';
import { DisturbanceBus } from '../events/DisturbanceBus';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerController } from '../player/PlayerController';
import {
  DestructionBudgetConfig,
  getDestructionBudgetConfig,
} from '../QualitySettings';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { DynamicObjectManager, DynamicProp } from '../world/DynamicObjectManager';
import { ExplosionSize, IncidentEvent } from './DestructionTypes';

interface ExplosionVisualSlot {
  active: boolean;
  flashMesh: THREE.Mesh;
  flashMat: THREE.MeshBasicMaterial;
  fireballMesh: THREE.Mesh;
  fireballMat: THREE.MeshBasicMaterial;
  smokeMesh: THREE.Mesh;
  smokeMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxRadius: number;
  x: number;
  y: number;
  z: number;
}

interface DebrisSlot {
  active: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  avx: number;
  avy: number;
  avz: number;
  scale: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

interface ScorchSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  radius: number;
  age: number;
  maxAge: number;
  seq: number;
}

export interface ExplosionTriggerOptions {
  position: THREE.Vector3;
  size: ExplosionSize;
  source?: 'player' | 'world';
  skipIgnite?: boolean;
  customDebrisColor?: number;
}

export interface ExplosionCallbacks {
  onIgniteRadius?: (
    origin: THREE.Vector3,
    radius: number,
    heat: number,
  ) => void;
  onBlastTrafficVehicles?: (
    origin: THREE.Vector3,
    radius: number,
    damage: number,
    impulse: number,
  ) => void;
  onBlastDrivenVehicle?: (
    origin: THREE.Vector3,
    radius: number,
    damage: number,
    impulse: number,
  ) => void;
  onBlastPedestrians?: (
    origin: THREE.Vector3,
    radius: number,
    damage: number,
  ) => void;
  onBlastHazardCheck?: (
    origin: THREE.Vector3,
    radius: number,
    damage: number,
  ) => void;
  onShakeCamera?: (amount: number) => void;
  onIncident?: (event: IncidentEvent) => void;
}

const MAX_EXPLOSION_SLOTS = 8;
const MAX_DEBRIS_POOL = 96;
const MAX_SCORCH_POOL = 28;

const _blastDir = new THREE.Vector3();
const _tmpPos = new THREE.Vector3();
const _tmpDummy = new THREE.Object3D();
const _zeroScale = new THREE.Matrix4().makeScale(0, 0, 0);
const _tmpColor = new THREE.Color();

function createScorchCraterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Outer radial soot & heat-blistered asphalt gradient
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0.0, 'rgba(10, 8, 7, 0.94)');
  grad.addColorStop(0.32, 'rgba(20, 16, 14, 0.84)');
  grad.addColorStop(0.65, 'rgba(34, 28, 24, 0.45)');
  grad.addColorStop(0.88, 'rgba(24, 20, 18, 0.14)');
  grad.addColorStop(1.0, 'rgba(15, 12, 10, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();

  // Radial blast fracture cracks from center
  ctx.strokeStyle = 'rgba(6, 5, 5, 0.72)';
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + (i % 3) * 0.18;
    const len = 24 + ((i * 19) % 28);
    ctx.lineWidth = i % 2 === 0 ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(angle) * 4, 64 + Math.sin(angle) * 4);
    ctx.lineTo(
      64 + Math.cos(angle + 0.08) * (len * 0.55),
      64 + Math.sin(angle + 0.08) * (len * 0.55),
    );
    ctx.lineTo(64 + Math.cos(angle - 0.06) * len, 64 + Math.sin(angle - 0.06) * len);
    ctx.stroke();
  }

  // Subtle warm inner crater rim highlight
  const emberGrad = ctx.createRadialGradient(64, 64, 4, 64, 64, 20);
  emberGrad.addColorStop(0.0, 'rgba(120, 53, 15, 0.35)');
  emberGrad.addColorStop(1.0, 'rgba(120, 53, 15, 0.0)');
  ctx.fillStyle = emberGrad;
  ctx.beginPath();
  ctx.arc(64, 64, 20, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ExplosionSystem {
  public readonly root = new THREE.Group();

  private readonly explosionSlots: ExplosionVisualSlot[] = [];
  private readonly flashGeo: THREE.SphereGeometry;
  private readonly fireballGeo: THREE.IcosahedronGeometry;
  private readonly smokeGeo: THREE.IcosahedronGeometry;
  private readonly explosionLight: THREE.PointLight;
  private lightLife = 0;
  private lightMaxLife = 0.5;
  private lightPeakIntensity = 0;

  private readonly debrisSlots: DebrisSlot[] = [];
  private readonly debrisGeo: THREE.DodecahedronGeometry;
  private readonly debrisMat: THREE.MeshStandardMaterial;
  private readonly debrisInst: THREE.InstancedMesh;
  private debrisCursor = 0;

  private readonly scorchSlots: ScorchSlot[] = [];
  private readonly scorchTex: THREE.CanvasTexture;
  private readonly scorchGeo: THREE.PlaneGeometry;
  private readonly scorchMat: THREE.MeshBasicMaterial;
  private readonly scorchInst: THREE.InstancedMesh;
  private scorchSeq = 1;
  private activeScorchCount = 0;

  private budget: DestructionBudgetConfig = getDestructionBudgetConfig('medium');
  private screenFlash = 0;
  private nextIncidentId = 1;
  private callbacks: ExplosionCallbacks = {};

  constructor(
    private readonly scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly particles: ParticleEffects,
    private readonly dynamicObjects: DynamicObjectManager,
    private readonly disturbances: DisturbanceBus,
    private readonly sound: SoundEffects,
  ) {
    this.root.name = 'PhonixExplosions';
    scene.add(this.root);

    // 1. Pooled Explosion Fireballs & Shock Clouds
    this.flashGeo = new THREE.SphereGeometry(1.0, 12, 10);
    this.fireballGeo = new THREE.IcosahedronGeometry(1.0, 1);
    this.smokeGeo = new THREE.IcosahedronGeometry(1.0, 1);

    for (let i = 0; i < MAX_EXPLOSION_SLOTS; i++) {
      const flashMat = new THREE.MeshBasicMaterial({
        color: 0xfffbeb,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const fireballMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const smokeMat = new THREE.MeshBasicMaterial({
        color: 0x262626,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });

      const flashMesh = new THREE.Mesh(this.flashGeo, flashMat);
      const fireballMesh = new THREE.Mesh(this.fireballGeo, fireballMat);
      const smokeMesh = new THREE.Mesh(this.smokeGeo, smokeMat);
      flashMesh.visible = false;
      fireballMesh.visible = false;
      smokeMesh.visible = false;
      flashMesh.frustumCulled = false;
      fireballMesh.frustumCulled = false;
      smokeMesh.frustumCulled = false;

      this.root.add(flashMesh, fireballMesh, smokeMesh);
      this.explosionSlots.push({
        active: false,
        flashMesh,
        flashMat,
        fireballMesh,
        fireballMat,
        smokeMesh,
        smokeMat,
        life: 0,
        maxLife: 1,
        maxRadius: 4,
        x: 0,
        y: 0,
        z: 0,
      });
    }

    this.explosionLight = new THREE.PointLight(0xff7b29, 0, 42, 1.8);
    this.root.add(this.explosionLight);

    // 2. Pooled Flying Debris Chunks (InstancedMesh)
    this.debrisGeo = new THREE.DodecahedronGeometry(0.24, 0);
    this.debrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.25,
    });
    this.debrisInst = new THREE.InstancedMesh(
      this.debrisGeo,
      this.debrisMat,
      MAX_DEBRIS_POOL,
    );
    this.debrisInst.frustumCulled = false;
    this.debrisInst.castShadow = false;
    this.debrisInst.count = 0;
    for (let i = 0; i < MAX_DEBRIS_POOL; i++) {
      this.debrisInst.setMatrixAt(i, _zeroScale);
      this.debrisInst.setColorAt(i, _tmpColor.setHex(0x475569));
      this.debrisSlots.push({
        active: false,
        px: 0,
        py: -100,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        avx: 0,
        avy: 0,
        avz: 0,
        scale: 1,
        life: 0,
        maxLife: 1,
        color: new THREE.Color(0x475569),
      });
    }
    this.debrisInst.instanceMatrix.needsUpdate = true;
    if (this.debrisInst.instanceColor) this.debrisInst.instanceColor.needsUpdate = true;
    this.root.add(this.debrisInst);

    // 3. Pooled Ground Scorch / Crater Decals (InstancedMesh with polygonOffset)
    this.scorchTex = createScorchCraterTexture();
    this.scorchGeo = new THREE.PlaneGeometry(1, 1);
    this.scorchGeo.rotateX(-Math.PI / 2);
    this.scorchMat = new THREE.MeshBasicMaterial({
      map: this.scorchTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.scorchInst = new THREE.InstancedMesh(
      this.scorchGeo,
      this.scorchMat,
      MAX_SCORCH_POOL,
    );
    this.scorchInst.frustumCulled = false;
    this.scorchInst.renderOrder = 2;
    this.scorchInst.count = 0;
    for (let i = 0; i < MAX_SCORCH_POOL; i++) {
      this.scorchInst.setMatrixAt(i, _zeroScale);
      this.scorchSlots.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        yaw: 0,
        radius: 1,
        age: 0,
        maxAge: 60,
        seq: 0,
      });
    }
    this.scorchInst.instanceMatrix.needsUpdate = true;
    this.root.add(this.scorchInst);
  }

  public setCallbacks(callbacks: ExplosionCallbacks): void {
    this.callbacks = callbacks;
  }

  public setDestructionBudget(budget: DestructionBudgetConfig): void {
    this.budget = budget;
    // Trim excess scorch decals cleanly if user switches to lower destruction setting
    if (this.activeScorchCount > budget.maxScorchMarks) {
      let kept = 0;
      const sorted = this.scorchSlots
        .filter((s) => s.active)
        .sort((a, b) => b.seq - a.seq);
      for (const slot of sorted) {
        if (kept >= budget.maxScorchMarks) {
          slot.active = false;
        } else {
          kept++;
        }
      }
      this.rebuildScorchInstances();
    }
  }

  public getScreenFlash(): number {
    return this.screenFlash;
  }

  public triggerScreenFlash(strength: number): void {
    this.screenFlash = Math.min(1, Math.max(this.screenFlash, strength));
  }

  public getActiveExplosionCount(): number {
    let count = 0;
    for (let i = 0; i < this.explosionSlots.length; i++) {
      if (this.explosionSlots[i].active) count++;
    }
    return count;
  }

  public getScorchedCount(): number {
    return this.activeScorchCount;
  }

  public spawnDebrisBurst(
    origin: THREE.Vector3,
    count: number,
    baseColorHex: number,
    speed: number,
    scaleMultiplier = 1.0,
  ): void {
    const scaledCount = Math.max(
      2,
      Math.round(count * this.budget.explosionDebrisMultiplier),
    );
    const cap = this.budget.maxDebrisChunks;
    for (let i = 0; i < scaledCount; i++) {
      const slot = this.debrisSlots[this.debrisCursor % cap];
      this.debrisCursor = (this.debrisCursor + 1) % cap;

      const angle = Math.random() * Math.PI * 2;
      const horiz = speed * (0.35 + Math.random() * 0.85);
      slot.active = true;
      slot.px = origin.x + (Math.random() - 0.5) * 0.9;
      slot.py = origin.y + 0.35 + Math.random() * 0.7;
      slot.pz = origin.z + (Math.random() - 0.5) * 0.9;
      slot.vx = Math.cos(angle) * horiz;
      slot.vy = speed * (0.45 + Math.random() * 0.75);
      slot.vz = Math.sin(angle) * horiz;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
      slot.rz = Math.random() * Math.PI;
      slot.avx = (Math.random() - 0.5) * 14;
      slot.avy = (Math.random() - 0.5) * 14;
      slot.avz = (Math.random() - 0.5) * 14;
      slot.scale = (0.55 + Math.random() * 1.15) * scaleMultiplier;
      slot.maxLife = 4.6 + Math.random() * 2.4;
      slot.life = slot.maxLife;
      slot.color.setHex(baseColorHex).offsetHSL(0, 0, (Math.random() - 0.5) * 0.14);
    }
  }

  public spawnScorchMark(x: number, yHint: number, z: number, radius: number): void {
    const cap = Math.max(4, this.budget.maxScorchMarks);
    let chosen: ScorchSlot | null = null;

    for (let i = 0; i < cap; i++) {
      const s = this.scorchSlots[i];
      if (!s.active) {
        chosen = s;
        break;
      }
      if (!chosen || s.seq < chosen.seq) {
        chosen = s;
      }
    }
    if (!chosen) return;

    const surfaceY = this.collision.findGroundHeight(
      x,
      z,
      0.25,
      yHint + 2.5,
      { walkableOnly: true },
    );
    chosen.active = true;
    chosen.x = x;
    chosen.y = surfaceY + 0.03;
    chosen.z = z;
    chosen.yaw = Math.random() * Math.PI * 2;
    chosen.radius = radius;
    chosen.age = 0;
    chosen.maxAge = 75;
    chosen.seq = this.scorchSeq++;

    this.rebuildScorchInstances();
  }

  private rebuildScorchInstances(): void {
    let idx = 0;
    for (let i = 0; i < this.scorchSlots.length; i++) {
      const s = this.scorchSlots[i];
      if (!s.active) continue;
      _tmpDummy.position.set(s.x, s.y, s.z);
      _tmpDummy.rotation.set(0, s.yaw, 0);
      const diam = s.radius * 2.0;
      _tmpDummy.scale.set(diam, 1, diam);
      _tmpDummy.updateMatrix();
      this.scorchInst.setMatrixAt(idx++, _tmpDummy.matrix);
    }
    this.activeScorchCount = idx;
    this.scorchInst.count = idx;
    this.scorchInst.instanceMatrix.needsUpdate = true;
  }

  public triggerExplosion(
    opts: ExplosionTriggerOptions,
    playerController: PlayerController,
    enemies?: readonly EnemyEntity[],
    listenerPos?: THREE.Vector3,
  ): void {
    const pos = opts.position;
    const size = opts.size;

    const radius = size === 'large' ? 14.5 : size === 'medium' ? 9.0 : 5.2;
    const damage = size === 'large' ? 115 : size === 'medium' ? 72 : 42;
    const propImpulse = size === 'large' ? 42 : size === 'medium' ? 28 : 16;
    const fireballRadius = size === 'large' ? 5.6 : size === 'medium' ? 3.5 : 2.1;
    const duration = size === 'large' ? 1.25 : size === 'medium' ? 0.92 : 0.65;

    // 1. Acquire pooled explosion visual slot
    let slot = this.explosionSlots.find((s) => !s.active);
    if (!slot) {
      slot = this.explosionSlots.reduce((a, b) => (a.life < b.life ? a : b));
    }
    slot.active = true;
    slot.life = duration;
    slot.maxLife = duration;
    slot.maxRadius = fireballRadius;
    slot.x = pos.x;
    slot.y = pos.y + 0.35;
    slot.z = pos.z;

    slot.flashMesh.position.set(slot.x, slot.y, slot.z);
    slot.flashMesh.scale.setScalar(fireballRadius * 0.45);
    slot.flashMat.opacity = 1.0;
    slot.flashMesh.visible = true;

    slot.fireballMesh.position.set(slot.x, slot.y, slot.z);
    slot.fireballMesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    slot.fireballMesh.scale.setScalar(fireballRadius * 0.35);
    slot.fireballMat.color.setHex(0xff7b29);
    slot.fireballMat.opacity = 0.96;
    slot.fireballMesh.visible = true;

    slot.smokeMesh.position.set(slot.x, slot.y + 0.4, slot.z);
    slot.smokeMesh.scale.setScalar(fireballRadius * 0.3);
    slot.smokeMat.opacity = 0.0;
    slot.smokeMesh.visible = true;

    // 2. Pooled transient explosion light
    this.explosionLight.position.set(pos.x, pos.y + 1.8, pos.z);
    this.lightPeakIntensity = size === 'large' ? 18 : size === 'medium' ? 12 : 7;
    this.lightMaxLife = duration * 0.55;
    this.lightLife = this.lightMaxLife;
    this.explosionLight.intensity = this.lightPeakIntensity;

    // 3. Shockwaves, spark plumes, flying debris & scorch mark
    this.particles.spawnShockwave(
      _tmpPos.set(pos.x, pos.y + 0.14, pos.z),
      0xf97316,
      0.5,
      radius * 1.1,
      size === 'large' ? 0.56 : 0.42,
    );
    this.particles.spawnShockwave(
      _tmpPos.set(pos.x, pos.y + 0.35, pos.z),
      0xfef08a,
      0.35,
      fireballRadius * 1.65,
      0.32,
      Math.PI / 2,
    );
    const sparkCount = size === 'large' ? 32 : size === 'medium' ? 22 : 14;
    this.particles.emitBurst(
      _tmpPos.set(pos.x, pos.y + 0.6, pos.z),
      sparkCount,
      0xfbbf24,
      size === 'large' ? 14 : 10,
      0.65,
      11,
      4.5,
    );
    this.particles.emitBurst(
      _tmpPos.set(pos.x, pos.y + 0.9, pos.z),
      Math.round(sparkCount * 0.7),
      0xf97316,
      size === 'large' ? 9 : 6.5,
      0.85,
      -1.8, // Rises cleanly like hot soot/smoke plume
      3.8,
    );

    const debrisCount = size === 'large' ? 22 : size === 'medium' ? 14 : 8;
    this.spawnDebrisBurst(
      pos,
      debrisCount,
      opts.customDebrisColor ?? 0x3f3f46,
      size === 'large' ? 13 : 9.5,
      size === 'large' ? 1.25 : 0.95,
    );
    this.spawnScorchMark(pos.x, pos.y, pos.z, fireballRadius * 1.25);

    // 4. Camera shake, HUD screen flash & distance-delayed Web Audio boom
    const refPos = listenerPos ?? playerController.position;
    const dist = Math.hypot(
      pos.x - refPos.x,
      pos.y - refPos.y,
      pos.z - refPos.z,
    );
    const shakeMax = size === 'large' ? 0.44 : size === 'medium' ? 0.32 : 0.18;
    const shakeAtten = Math.max(0, 1 - dist / (radius * 4.5));
    if (shakeAtten > 0.03) {
      this.callbacks.onShakeCamera?.(shakeMax * shakeAtten);
    }
    if (dist < radius * 3.2) {
      const flashAmt =
        (1 - dist / (radius * 3.2)) * (size === 'large' ? 0.85 : size === 'medium' ? 0.6 : 0.35);
      this.screenFlash = Math.min(1, Math.max(this.screenFlash, flashAmt));
    }
    this.sound.playExplosionAt(dist, size, pos);

    // 5. World Disturbance + Incident hook
    this.disturbances.emit(
      pos.x,
      pos.y,
      pos.z,
      radius * 2.8,
      'explosion',
      opts.source === 'player' ? 'player' : 'enemy',
    );
    this.callbacks.onIncident?.({
      id: this.nextIncidentId++,
      kind: 'explosion',
      x: pos.x,
      y: pos.y,
      z: pos.z,
      severity: size,
      age: 0,
      source: opts.source ?? 'world',
    });

    // 6. Radial Physics & Damage to Dynamic Props
    const props = this.dynamicObjects.getProps();
    const hitPropsSnapshot: DynamicProp[] = [];
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      if (prop.isHeld || prop.isDestroyed) continue;
      const dx = prop.mesh.position.x - pos.x;
      const dy = prop.mesh.position.y + prop.height * 0.45 - pos.y;
      const dz = prop.mesh.position.z - pos.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      const reach = radius + prop.boundingRadius;
      if (dSq <= reach * reach) {
        hitPropsSnapshot.push(prop);
      }
    }

    for (let i = 0; i < hitPropsSnapshot.length; i++) {
      const prop = hitPropsSnapshot[i];
      if (prop.isDestroyed) continue;
      _blastDir.set(
        prop.mesh.position.x - pos.x,
        prop.mesh.position.y + prop.height * 0.45 - pos.y,
        prop.mesh.position.z - pos.z,
      );
      const d = Math.max(0.25, _blastDir.length());
      _blastDir.divideScalar(d);
      const falloff = Math.max(0.15, 1 - d / (radius + prop.boundingRadius));
      const propDmg = damage * falloff;

      if (prop.destructible) {
        const broke = this.dynamicObjects.damageProp(prop, propDmg);
        if (broke) continue;
      }
      if (!prop.isDestroyed && !prop.isHeld) {
        const impulse = (propImpulse * falloff) / Math.max(0.7, prop.weight * 0.72);
        this.dynamicObjects.releaseProp(
          prop,
          _tmpPos.set(
            _blastDir.x * impulse,
            Math.max(3.8, impulse * 0.55),
            _blastDir.z * impulse,
          ),
        );
      }
    }

    // 7. Damage & launch enemies
    if (enemies) {
      for (let i = 0; i < enemies.length; i++) {
        const enemy = enemies[i];
        if (!enemy.isAlive() || enemy.isHeld) continue;
        enemy.getWorldCenter(_tmpPos);
        _blastDir.subVectors(_tmpPos, pos);
        const d = _blastDir.length();
        if (d > radius + enemy.stats.radius) continue;
        const falloff = Math.max(0.2, 1 - d / (radius + enemy.stats.radius));
        if (d > 0.05) _blastDir.divideScalar(d);
        else _blastDir.set(0, 1, 0);
        enemy.onDamage({
          targetId: enemy.id,
          amount: Math.round(damage * falloff),
          sourceAbility: 'explosion',
          hitPoint: { x: _tmpPos.x, y: _tmpPos.y, z: _tmpPos.z },
          direction: { x: _blastDir.x, y: Math.max(0.35, _blastDir.y), z: _blastDir.z },
          chainDepth: 0,
        });
      }
    }

    // 8. Push & singe player gently if right next to blast
    const pPos = playerController.position;
    const pDx = pPos.x - pos.x;
    const pDy = pPos.y + 0.9 - pos.y;
    const pDz = pPos.z - pos.z;
    const pDist = Math.hypot(pDx, pDy, pDz);
    if (pDist < radius && !playerController.isRiding()) {
      const falloff = Math.max(0.15, 1 - pDist / radius);
      const push = (size === 'large' ? 14 : 9) * falloff;
      const inv = pDist > 0.1 ? 1 / pDist : 1;
      playerController.velocity.x += pDx * inv * push;
      playerController.velocity.y += Math.max(3.2, push * 0.45);
      playerController.velocity.z += pDz * inv * push;
      playerController.health = Math.max(
        5,
        playerController.health - Math.round(damage * 0.18 * falloff),
      );
    }

    // 9. Notify vehicles, NPCs, hazards & fire ignition
    this.callbacks.onBlastTrafficVehicles?.(pos, radius, damage, propImpulse);
    this.callbacks.onBlastDrivenVehicle?.(pos, radius, damage, propImpulse);
    this.callbacks.onBlastPedestrians?.(pos, radius, damage);
    this.callbacks.onBlastHazardCheck?.(pos, radius, damage);
    if (!opts.skipIgnite) {
      this.callbacks.onIgniteRadius?.(
        pos,
        radius * 0.85,
        size === 'large' ? 60 : size === 'medium' ? 42 : 26,
      );
    }
  }

  public update(dt: number): void {
    if (this.screenFlash > 0) {
      this.screenFlash = Math.max(0, this.screenFlash - dt * 2.8);
    }

    // Update explosion fireballs & rising smoke
    for (let i = 0; i < this.explosionSlots.length; i++) {
      const s = this.explosionSlots[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.flashMesh.visible = false;
        s.fireballMesh.visible = false;
        s.smokeMesh.visible = false;
        continue;
      }

      const t = 1 - s.life / s.maxLife;
      const expand = 1 - Math.pow(1 - Math.min(1, t * 2.2), 3);

      // Flash peaks immediately and fades fast
      if (t < 0.28) {
        const ft = t / 0.28;
        s.flashMesh.visible = true;
        s.flashMesh.scale.setScalar(s.maxRadius * (0.4 + ft * 0.85));
        s.flashMat.opacity = (1 - ft) * 0.95;
      } else {
        s.flashMesh.visible = false;
      }

      // Fiery core expands, rises slightly, shifts orange -> deep crimson, then dissipates
      const fireScale = s.maxRadius * (0.38 + expand * 0.72);
      s.fireballMesh.scale.set(fireScale, fireScale * 1.08, fireScale);
      s.fireballMesh.position.y = s.y + t * s.maxRadius * 0.85;
      s.fireballMesh.rotation.y += dt * 1.4;
      s.fireballMat.opacity = Math.max(0, 1 - t * 1.35);
      if (t < 0.35) {
        s.fireballMat.color.setHex(0xffb703).lerp(_tmpColor.setHex(0xf97316), t / 0.35);
      } else {
        s.fireballMat.color.setHex(0xf97316).lerp(_tmpColor.setHex(0x7f1d1d), (t - 0.35) / 0.65);
      }

      // Billowing dark smoke dome rises over fireball
      s.smokeMesh.position.y = s.y + s.maxRadius * (0.35 + t * 1.85);
      const smokeScale = s.maxRadius * (0.35 + t * 1.15);
      s.smokeMesh.scale.set(smokeScale, smokeScale * 0.92, smokeScale);
      s.smokeMesh.rotation.y -= dt * 0.7;
      s.smokeMat.opacity =
        t < 0.25 ? (t / 0.25) * 0.65 : Math.max(0, (1 - (t - 0.25) / 0.75) * 0.65);
    }

    // Update explosion point light
    if (this.lightLife > 0) {
      this.lightLife = Math.max(0, this.lightLife - dt);
      const ratio = this.lightLife / Math.max(0.01, this.lightMaxLife);
      this.explosionLight.intensity = this.lightPeakIntensity * ratio * ratio;
    } else if (this.explosionLight.intensity > 0) {
      this.explosionLight.intensity = 0;
    }

    // Update flying debris chunks
    let activeDebris = 0;
    const debrisCap = this.budget.maxDebrisChunks;
    for (let i = 0; i < debrisCap; i++) {
      const d = this.debrisSlots[i];
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        continue;
      }

      d.vy -= 22.0 * dt;
      d.px += d.vx * dt;
      d.py += d.vy * dt;
      d.pz += d.vz * dt;
      d.rx += d.avx * dt;
      d.ry += d.avy * dt;
      d.rz += d.avz * dt;

      const groundY = this.collision.findGroundHeight(
        d.px,
        d.pz,
        0.18,
        d.py + 0.8,
        { walkableOnly: true },
      );
      if (d.py <= groundY + 0.14) {
        d.py = groundY + 0.14;
        if (d.vy < -2.2) {
          d.vy = -d.vy * 0.36;
          d.vx *= 0.68;
          d.vz *= 0.68;
          d.avx *= 0.65;
          d.avy *= 0.65;
          d.avz *= 0.65;
        } else {
          d.vy = 0;
          d.vx *= Math.exp(-9 * dt);
          d.vz *= Math.exp(-9 * dt);
          d.avx *= Math.exp(-8 * dt);
          d.avy *= Math.exp(-8 * dt);
          d.avz *= Math.exp(-8 * dt);
        }
      }

      const fadeScale = d.life < 1.0 ? d.life : 1.0;
      _tmpDummy.position.set(d.px, d.py, d.pz);
      _tmpDummy.rotation.set(d.rx, d.ry, d.rz);
      _tmpDummy.scale.setScalar(d.scale * fadeScale);
      _tmpDummy.updateMatrix();
      this.debrisInst.setMatrixAt(activeDebris, _tmpDummy.matrix);
      this.debrisInst.setColorAt(activeDebris, d.color);
      activeDebris++;
    }
    this.debrisInst.count = activeDebris;
    if (activeDebris > 0) {
      this.debrisInst.instanceMatrix.needsUpdate = true;
      if (this.debrisInst.instanceColor) this.debrisInst.instanceColor.needsUpdate = true;
    }

    // Age & slowly retire old scorch marks cleanly
    let scorchDirty = false;
    for (let i = 0; i < this.scorchSlots.length; i++) {
      const s = this.scorchSlots[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        scorchDirty = true;
      }
    }
    if (scorchDirty) {
      this.rebuildScorchInstances();
    }
  }

  public dispose(): void {
    this.flashGeo.dispose();
    this.fireballGeo.dispose();
    this.smokeGeo.dispose();
    for (const s of this.explosionSlots) {
      s.flashMat.dispose();
      s.fireballMat.dispose();
      s.smokeMat.dispose();
    }
    this.debrisGeo.dispose();
    this.debrisMat.dispose();
    this.scorchTex.dispose();
    this.scorchGeo.dispose();
    this.scorchMat.dispose();
    this.scene.remove(this.root);
  }
}
