import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { CollisionWorld } from '../physics/CollisionWorld';
import { ParticleEffects } from '../vfx/ParticleEffects';

export interface HunterDroneRuntime {
  id: string;
  group: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  health: number;
  maxHealth: number;
  shieldActive: boolean;
  shieldMesh: THREE.Mesh;
  shieldMat: THREE.MeshBasicMaterial;
  eyeMat: THREE.MeshBasicMaterial;
  stripMat: THREE.MeshBasicMaterial;
  lockLine: THREE.Line;
  lockLineGeo: THREE.BufferGeometry;
  lockLineMat: THREE.LineBasicMaterial;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  lockTimer: number;       // 0 -> 1.0s before heavy beam fires
  fireCooldown: number;
  beamFlashTimer: number;
  staggerTimer: number;
  emberLinkTimer: number;
  emberLinkVariant: 'resonance' | 'scorched';
  emberAttackTimer: number;
  falling: boolean;
  fallVel: THREE.Vector3;
  fallSpin: THREE.Vector3;
  dead: boolean;
  bobPhase: number;
  orbitAngle: number;
  turnedAwayTimer: number;
  trailLine: THREE.Line;
  trailGeo: THREE.BufferGeometry;
  trailPositions: Float32Array;
  trailCount: number;
  trailAccum: number;
}

const _toPlayer = new THREE.Vector3();
const _toOther = new THREE.Vector3();
const _sep = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const UP_VEC = new THREE.Vector3(0, 1, 0);

/**
 * Reusable KILLA Hunter Drones enemy system.
 * - Sleek fast black drones with a single glowing red eye and red light strips.
 * - Pack pursuit (3-5 drones).
 * - Energy shields block normal punches; Phoenix Cry shatters shields;
 *   Flashpoint explosions deal heavy damage; Ember Link turns one against the pack.
 * - Lock-on targeting line traces the player for 1.0s before firing a heavy beam;
 *   cancelled by breaking line of sight or dashing.
 */
export class KillaHunterDrones {
  public readonly root = new THREE.Group();
  public readonly drones: HunterDroneRuntime[] = [];

  private nextId = 1;
  private timeFrozen = false;
  private heatSightActive = false;
  private animTime = 0;

  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];

  private bodyGeo!: THREE.BufferGeometry;
  private wingGeo!: THREE.BufferGeometry;
  private eyeGeo!: THREE.BufferGeometry;
  private stripGeo!: THREE.BufferGeometry;
  private ringGeo!: THREE.BufferGeometry;
  private shieldGeo!: THREE.BufferGeometry;
  private beamGeo!: THREE.BufferGeometry;
  private bodyMat!: THREE.MeshStandardMaterial;
  private accentMat!: THREE.MeshStandardMaterial;

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly particles: ParticleEffects,
    private readonly sound: SoundEffects,
  ) {
    this.root.name = 'KillaHunterDrones';
    scene.add(this.root);
    this.initSharedAssets();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private initSharedAssets(): void {
    this.bodyGeo = this.trackGeo(new THREE.OctahedronGeometry(0.92, 1));
    this.bodyGeo.scale(1.2, 0.56, 1.55);
    this.wingGeo = this.trackGeo(new THREE.BoxGeometry(2.75, 0.16, 0.85));
    this.eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.24, 10, 8));
    this.stripGeo = this.trackGeo(new THREE.BoxGeometry(2.55, 0.08, 0.12));
    this.ringGeo = this.trackGeo(new THREE.TorusGeometry(0.55, 0.08, 6, 14));
    this.shieldGeo = this.trackGeo(new THREE.IcosahedronGeometry(1.75, 1));
    this.beamGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 1.0, 8));
    this.beamGeo.rotateX(Math.PI * 0.5);

    this.bodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x090b10,
        roughness: 0.26,
        metalness: 0.88,
      }),
    );
    this.accentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e2430,
        roughness: 0.42,
        metalness: 0.72,
      }),
    );
  }

  public setTimeFrozen(frozen: boolean): void {
    this.timeFrozen = frozen;
  }

  public setHeatSightActive(active: boolean): void {
    this.heatSightActive = active;
    for (let i = 0; i < this.drones.length; i++) {
      this.drones[i].trailLine.visible = active && !this.drones[i].dead;
    }
  }

  public getAliveCount(): number {
    let n = 0;
    for (let i = 0; i < this.drones.length; i++) {
      if (!this.drones[i].dead && !this.drones[i].falling) n++;
    }
    return n;
  }

  public spawnPack(center: THREE.Vector3, count = 4): HunterDroneRuntime[] {
    const spawned: HunterDroneRuntime[] = [];
    const n = Math.max(1, Math.min(8, count));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const offset = new THREE.Vector3(Math.cos(a) * 9, 4.5 + (i % 2) * 3.2, Math.sin(a) * 9);
      spawned.push(this.spawnOne(center.clone().add(offset), a));
    }
    return spawned;
  }

  private spawnOne(pos: THREE.Vector3, orbitAngle: number): HunterDroneRuntime {
    const group = new THREE.Group();
    group.position.copy(pos);

    const hull = new THREE.Mesh(this.bodyGeo, this.bodyMat);
    group.add(hull);

    const wings = new THREE.Mesh(this.wingGeo, this.accentMat);
    wings.position.set(0, 0.08, -0.15);
    group.add(wings);

    const rearRing = new THREE.Mesh(this.ringGeo, this.accentMat);
    rearRing.position.set(0, 0, -1.22);
    group.add(rearRing);

    const eyeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff1e3c }));
    const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
    eye.position.set(0, -0.02, 1.18);
    group.add(eye);

    const stripMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff1e3c }));
    const stripL = new THREE.Mesh(this.stripGeo, stripMat);
    stripL.position.set(0, 0.14, 0.28);
    group.add(stripL);

    const shieldMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff3b5c,
        transparent: true,
        opacity: 0.22,
        wireframe: true,
        depthWrite: false,
      }),
    );
    const shieldMesh = new THREE.Mesh(this.shieldGeo, shieldMat);
    group.add(shieldMesh);

    const lockLineGeo = this.trackGeo(new THREE.BufferGeometry());
    lockLineGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 1], 3),
    );
    const lockLineMat = this.trackMat(
      new THREE.LineBasicMaterial({
        color: 0xff1e3c,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const lockLine = new THREE.Line(lockLineGeo, lockLineMat);
    lockLine.visible = false;
    lockLine.frustumCulled = false;
    this.root.add(lockLine);

    const beamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff3b5c,
        transparent: true,
        opacity: 0.95,
      }),
    );
    const beamMesh = new THREE.Mesh(this.beamGeo, beamMat);
    beamMesh.visible = false;
    beamMesh.frustumCulled = false;
    this.root.add(beamMesh);

    const trailPositions = new Float32Array(18 * 3);
    for (let t = 0; t < 18; t++) {
      trailPositions[t * 3] = pos.x;
      trailPositions[t * 3 + 1] = pos.y;
      trailPositions[t * 3 + 2] = pos.z;
    }
    const trailGeo = this.trackGeo(new THREE.BufferGeometry());
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    const trailMat = this.trackMat(
      new THREE.LineBasicMaterial({
        color: 0xff6b00,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const trailLine = new THREE.Line(trailGeo, trailMat);
    trailLine.visible = this.heatSightActive;
    trailLine.frustumCulled = false;
    this.root.add(trailLine);

    this.root.add(group);

    const drone: HunterDroneRuntime = {
      id: `hunter-drone-${this.nextId++}`,
      group,
      position: pos.clone(),
      velocity: new THREE.Vector3(),
      health: 95,
      maxHealth: 95,
      shieldActive: true,
      shieldMesh,
      shieldMat,
      eyeMat,
      stripMat,
      lockLine,
      lockLineGeo,
      lockLineMat,
      beamMesh,
      beamMat,
      lockTimer: 0,
      fireCooldown: 1.6 + Math.random() * 1.4,
      beamFlashTimer: 0,
      staggerTimer: 0,
      emberLinkTimer: 0,
      emberLinkVariant: 'resonance',
      emberAttackTimer: 0,
      falling: false,
      fallVel: new THREE.Vector3(),
      fallSpin: new THREE.Vector3(),
      dead: false,
      bobPhase: Math.random() * Math.PI * 2,
      orbitAngle,
      turnedAwayTimer: 0,
      trailLine,
      trailGeo,
      trailPositions,
      trailCount: 1,
      trailAccum: 0,
    };
    this.drones.push(drone);
    return drone;
  }

  public clearAll(): void {
    for (const d of this.drones) {
      if (d.group.parent) d.group.parent.remove(d.group);
      if (d.lockLine.parent) d.lockLine.parent.remove(d.lockLine);
      if (d.beamMesh.parent) d.beamMesh.parent.remove(d.beamMesh);
      if (d.trailLine.parent) d.trailLine.parent.remove(d.trailLine);
    }
    this.drones.length = 0;
  }

  /**
   * Normal punch / generic hit: blocked by energy shields!
   */
  public handleNormalHit(
    hitPos: THREE.Vector3,
    radius: number,
    damage: number,
  ): { hitAny: boolean; blockedByShield: boolean; killed: number } {
    let hitAny = false;
    let blockedByShield = false;
    let killed = 0;

    for (const d of this.drones) {
      if (d.dead || d.falling) continue;
      if (d.position.distanceTo(hitPos) > radius + 1.8) continue;
      hitAny = true;
      if (d.shieldActive) {
        blockedByShield = true;
        d.shieldMat.opacity = 0.65;
        this.particles.emitBurst(d.position, 8, 0xff3b5c, 4.5, 0.25, 0.45, 0.5);
        this.sound.playUiClick();
        continue;
      }
      if (this.applyDirectDamage(d, damage)) killed++;
    }
    return { hitAny, blockedByShield, killed };
  }

  /**
   * Phoenix Cry: shatters energy shields in cone and staggers drones.
   */
  public handlePhoenixCry(
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    halfAngleRad: number,
    range: number,
    damage: number,
  ): { shattered: number; killed: number } {
    let shattered = 0;
    let killed = 0;
    for (const d of this.drones) {
      if (d.dead || d.falling) continue;
      _toOther.copy(d.position).sub(origin);
      const dist = _toOther.length();
      if (dist > range + 2) continue;
      if (dist > 0.01) {
        _toOther.multiplyScalar(1 / dist);
        if (_toOther.angleTo(forward) > halfAngleRad + 0.16) continue;
      }
      if (d.shieldActive) {
        d.shieldActive = false;
        d.shieldMesh.visible = false;
        shattered++;
        this.particles.emitBurst(d.position, 22, 0x38bdf8, 8.5, 0.5, 1.1, 1.0);
        this.sound.playHeavyChunkHit();
      }
      d.staggerTimer = 2.6;
      d.lockTimer = 0;
      d.lockLine.visible = false;
      if (this.applyDirectDamage(d, damage * 0.55)) killed++;
    }
    return { shattered, killed };
  }

  /**
   * Flashpoint explosion: bypasses shields and deals heavy damage.
   */
  public handleFlashpointBlast(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
  ): number {
    let killed = 0;
    for (const d of this.drones) {
      if (d.dead || d.falling) continue;
      if (d.position.distanceTo(origin) > radius + 2.2) continue;
      d.shieldActive = false;
      d.shieldMesh.visible = false;
      d.lockTimer = 0;
      d.lockLine.visible = false;
      if (this.applyDirectDamage(d, damage * 1.15)) killed++;
    }
    return killed;
  }

  /**
   * Sungaze vs Hunter Drones:
   * - Pinpoint & Sunbeam do NOT break energy shields (must use Phoenix Cry or Daybreak).
   * - Once shields are down, damages normally with bonus damage on drone eye weak point.
   * - Daybreak breaks shields and deals heavy damage.
   */
  public handleSungazeHit(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    endPoint: THREE.Vector3,
    form: 'pinpoint' | 'sunbeam' | 'daybreak',
    damage: number,
    weakPointMult: number,
  ): { hitAny: boolean; blockedByShield: boolean; shattered: number; killed: number } {
    let hitAny = false;
    let blockedByShield = false;
    let shattered = 0;
    let killed = 0;

    const abx = endPoint.x - origin.x;
    const aby = endPoint.y - origin.y;
    const abz = endPoint.z - origin.z;
    const lenSq = Math.max(0.0001, abx * abx + aby * aby + abz * abz);
    const hitRadius = form === 'daybreak' ? 6.2 : 1.75;

    for (let i = 0; i < this.drones.length; i++) {
      const d = this.drones[i];
      if (d.dead || d.falling) continue;
      const t = Math.max(
        0,
        Math.min(1, ((d.position.x - origin.x) * abx + (d.position.y - origin.y) * aby + (d.position.z - origin.z) * abz) / lenSq),
      );
      const cx = origin.x + abx * t;
      const cy = origin.y + aby * t;
      const cz = origin.z + abz * t;
      const dist = Math.hypot(d.position.x - cx, d.position.y - cy, d.position.z - cz);
      if (dist > hitRadius) continue;

      hitAny = true;
      if (d.shieldActive && form !== 'daybreak') {
        blockedByShield = true;
        d.shieldMat.opacity = 0.72;
        this.particles.emitBurst(d.position, 4, 0xff3b5c, 4.0, 0.2, 0.35, 0.45);
        continue;
      }
      if (d.shieldActive && form === 'daybreak') {
        d.shieldActive = false;
        d.shieldMesh.visible = false;
        shattered++;
        this.particles.emitBurst(d.position, 22, 0x38bdf8, 8.5, 0.5, 1.1, 1.0);
        this.sound.playHeavyChunkHit();
      }
      // Bonus damage if beam hits front red eye weak point
      _toOther.copy(origin).sub(d.position).normalize();
      _tmpDir.set(0, 0, 1).applyQuaternion(d.group.quaternion);
      const hitFrontEye = _toOther.dot(_tmpDir) > 0.35;
      const finalDmg = hitFrontEye ? damage * weakPointMult : damage;
      d.staggerTimer = Math.max(d.staggerTimer, form === 'daybreak' ? 2.0 : 0.25);
      if (this.applyDirectDamage(d, finalDmg)) killed++;
    }
    void direction;
    return { hitAny, blockedByShield, shattered, killed };
  }

  /**
   * Ember Link: turns one aimed hunter drone against its pack.
   */
  public tryEmberLink(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    range: number,
    durationSec: number,
    variant: 'resonance' | 'scorched',
  ): HunterDroneRuntime | null {
    let best: HunterDroneRuntime | null = null;
    let bestScore = Infinity;
    for (const d of this.drones) {
      if (d.dead || d.falling || d.emberLinkTimer > 0) continue;
      _toOther.copy(d.position).sub(origin);
      const dist = _toOther.length();
      if (dist > range + 6) continue;
      _tmpDir.copy(_toOther).multiplyScalar(1 / Math.max(0.01, dist));
      const angle = _tmpDir.angleTo(direction);
      if (angle > 0.65) continue;
      const score = dist + angle * 16;
      if (score < bestScore) {
        bestScore = score;
        best = d;
      }
    }
    if (!best) return null;
    best.emberLinkTimer = durationSec;
    best.emberLinkVariant = variant;
    best.emberAttackTimer = 0.35;
    best.lockTimer = 0;
    best.lockLine.visible = false;
    best.eyeMat.color.setHex(variant === 'scorched' ? 0x991b1b : 0xa855f7);
    best.stripMat.color.setHex(variant === 'scorched' ? 0xef4444 : 0xfacc15);
    this.particles.emitBurst(
      best.position,
      20,
      variant === 'scorched' ? 0x991b1b : 0xa855f7,
      7.0,
      0.55,
      1.2,
      1.0,
    );
    return best;
  }

  private applyDirectDamage(d: HunterDroneRuntime, amount: number): boolean {
    d.health -= amount;
    this.particles.emitBurst(d.position, 10, 0xff7b00, 5.5, 0.35, 0.65, 0.7);
    if (d.health <= 0) {
      this.destroyDrone(d);
      return true;
    }
    return false;
  }

  public destroyDrone(d: HunterDroneRuntime): void {
    if (d.falling || d.dead) return;
    d.falling = true;
    d.lockLine.visible = false;
    d.beamMesh.visible = false;
    d.shieldMesh.visible = false;
    d.fallVel.set(
      d.velocity.x * 0.4 + (Math.random() - 0.5) * 8,
      6.5,
      d.velocity.z * 0.4 + (Math.random() - 0.5) * 8,
    );
    d.fallSpin.set(5 + Math.random() * 6, 3 + Math.random() * 4, 4 + Math.random() * 5);
    this.particles.emitBurst(d.position, 26, 0xff7b00, 11, 0.65, 1.5, 1.4);
    this.sound.playExplosionAt(0, 'medium');
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerIsDashing: boolean,
    skywayDeckY: number,
    onDamagePlayer: (amount: number, knockDir: THREE.Vector3) => void,
    onLockOnWarning?: (locking: boolean) => void,
  ): void {
    if (this.timeFrozen) {
      // Everything hangs mid-air during Brian's time freeze!
      return;
    }
    this.animTime += dt;
    let anyLocking = false;

    for (let i = this.drones.length - 1; i >= 0; i--) {
      const d = this.drones[i];
      if (d.dead) {
        this.drones.splice(i, 1);
        continue;
      }

      // Tumbling wreck falling onto Skyway deck
      if (d.falling) {
        d.fallVel.y -= 28 * dt;
        d.position.addScaledVector(d.fallVel, dt);
        d.group.position.copy(d.position);
        d.group.rotation.x += d.fallSpin.x * dt;
        d.group.rotation.y += d.fallSpin.y * dt;
        d.group.rotation.z += d.fallSpin.z * dt;
        if (d.position.y <= skywayDeckY + 0.6) {
          this.particles.emitBurst(d.position, 20, 0xffa500, 8, 0.45, 1.1, 0.9);
          this.sound.playHeavyChunkHit();
          if (d.group.parent) d.group.parent.remove(d.group);
          if (d.lockLine.parent) d.lockLine.parent.remove(d.lockLine);
          if (d.beamMesh.parent) d.beamMesh.parent.remove(d.beamMesh);
          if (d.trailLine.parent) d.trailLine.parent.remove(d.trailLine);
          d.dead = true;
        }
        continue;
      }

      // Update shield visual fade
      if (d.shieldActive) {
        d.shieldMat.opacity = THREE.MathUtils.damp(d.shieldMat.opacity, 0.22, 6, dt);
        d.shieldMesh.rotation.y += dt * 0.9;
      }

      // Beam flash fade
      if (d.beamFlashTimer > 0) {
        d.beamFlashTimer -= dt;
        d.beamMesh.visible = true;
        d.beamMat.opacity = Math.max(0, d.beamFlashTimer / 0.26);
        if (d.beamFlashTimer <= 0) d.beamMesh.visible = false;
      }

      // Ember Link ally AI: hunt nearest enemy drone!
      if (d.emberLinkTimer > 0) {
        d.emberLinkTimer -= dt;
        d.emberAttackTimer -= dt;
        let allyTarget: HunterDroneRuntime | null = null;
        let bestDist = Infinity;
        for (const other of this.drones) {
          if (other === d || other.dead || other.falling) continue;
          const dist = other.position.distanceTo(d.position);
          if (dist < bestDist) {
            bestDist = dist;
            allyTarget = other;
          }
        }
        if (allyTarget) {
          d.group.lookAt(allyTarget.position);
          if (d.emberAttackTimer <= 0) {
            d.emberAttackTimer = 0.8;
            this.showBeam(d, d.position, allyTarget.position, 0xa855f7);
            allyTarget.shieldActive = false;
            allyTarget.shieldMesh.visible = false;
            this.applyDirectDamage(allyTarget, 48);
          }
        }
        if (d.emberLinkTimer <= 0) {
          if (d.emberLinkVariant === 'scorched') {
            this.destroyDrone(d);
            continue;
          }
          d.eyeMat.color.setHex(0xff1e3c);
          d.stripMat.color.setHex(0xff1e3c);
        }
        continue;
      }

      // Staggered after Phoenix Cry
      if (d.staggerTimer > 0) {
        d.staggerTimer -= dt;
        d.group.rotation.z += Math.sin(this.animTime * 28) * dt * 4;
        d.lockLine.visible = false;
        continue;
      }

      // High-speed pack orbit + chase
      d.orbitAngle += dt * 0.72;
      _desired.set(
        playerPos.x + Math.cos(d.orbitAngle) * 20,
        playerPos.y + 4.5 + Math.sin(this.animTime * 2.1 + d.bobPhase) * 2.8,
        playerPos.z + Math.sin(d.orbitAngle) * 20,
      );

      // Pack separation
      _sep.set(0, 0, 0);
      for (const other of this.drones) {
        if (other === d || other.dead || other.falling) continue;
        _toOther.copy(d.position).sub(other.position);
        const dist = _toOther.length();
        if (dist > 0.01 && dist < 8.5) {
          _sep.addScaledVector(_toOther, (8.5 - dist) / dist);
        }
      }
      _desired.addScaledVector(_sep, 2.2);

      _tmpDir.copy(_desired).sub(d.position);
      const distToDesired = _tmpDir.length();
      if (distToDesired > 0.5) {
        _tmpDir.multiplyScalar(1 / distToDesired);
        const targetSpeed = Math.min(54, Math.max(18, distToDesired * 2.1));
        d.velocity.lerp(_tmpDir.multiplyScalar(targetSpeed), Math.min(1, dt * 4.5));
      }
      d.position.addScaledVector(d.velocity, dt);
      d.group.position.copy(d.position);

      // Update pooled glowing trail history (shown when Heat Sight is toggled ON)
      d.trailAccum += dt;
      if (d.trailAccum >= 0.08) {
        d.trailAccum = 0;
        const arr = d.trailPositions;
        for (let k = arr.length - 1; k >= 3; k--) {
          arr[k] = arr[k - 3];
        }
        arr[0] = d.position.x;
        arr[1] = d.position.y;
        arr[2] = d.position.z;
        const attr = d.trailGeo.getAttribute('position') as THREE.BufferAttribute;
        attr.needsUpdate = true;
      }
      d.trailLine.visible = this.heatSightActive && !d.dead;

      if (d.turnedAwayTimer > 0) {
        d.turnedAwayTimer -= dt;
      } else {
        _lookTarget.set(playerPos.x, playerPos.y + 1.2, playerPos.z);
        d.group.lookAt(_lookTarget);
      }

      // Lock-on targeting line (1.0s) -> heavy beam
      _toPlayer.copy(playerPos).add(UP_VEC).sub(d.position);
      const distToPlayer = _toPlayer.length();
      d.fireCooldown = Math.max(0, d.fireCooldown - dt);

      if (distToPlayer < 105 && d.fireCooldown <= 0) {
        // Check line of sight break or dash cancel
        _tmpA.copy(d.position);
        _tmpB.copy(_toPlayer).multiplyScalar(1 / Math.max(0.01, distToPlayer));
        const hit = this.collision.raycastWorld(_tmpA, _tmpB, distToPlayer - 1.2);
        const blocked = Boolean(hit && hit.distance < distToPlayer - 2.0);

        if (playerIsDashing || blocked) {
          if (d.lockTimer > 0) {
            d.lockTimer = 0;
            d.lockLine.visible = false;
            d.fireCooldown = 1.1;
          }
        } else {
          anyLocking = true;
          d.lockTimer += dt;
          const posAttr = d.lockLineGeo.getAttribute('position') as THREE.BufferAttribute;
          posAttr.setXYZ(0, d.position.x, d.position.y, d.position.z);
          posAttr.setXYZ(1, playerPos.x, playerPos.y + 1.1, playerPos.z);
          posAttr.needsUpdate = true;
          d.lockLine.visible = true;
          d.lockLineMat.opacity = 0.45 + Math.sin(this.animTime * 28) * 0.35;

          if (d.lockTimer >= 1.0) {
            d.lockTimer = 0;
            d.lockLine.visible = false;
            d.fireCooldown = 2.8 + Math.random() * 1.4;
            this.showBeam(d, d.position, _lookTarget, 0xff1e3c);
            this.sound.playExplosionAt(0, 'small');
            onDamagePlayer(11, _tmpB);
          }
        }
      } else {
        d.lockLine.visible = false;
      }
    }

    onLockOnWarning?.(anyLocking);
  }

  private showBeam(
    d: HunterDroneRuntime,
    from: THREE.Vector3,
    to: THREE.Vector3,
    colorHex: number,
  ): void {
    const dist = Math.max(0.5, from.distanceTo(to));
    d.beamMesh.position.copy(from).add(to).multiplyScalar(0.5);
    d.beamMesh.scale.set(1, 1, dist);
    d.beamMesh.lookAt(to);
    d.beamMat.color.setHex(colorHex);
    d.beamMat.opacity = 0.95;
    d.beamMesh.visible = true;
    d.beamFlashTimer = 0.26;
  }

  public dispose(): void {
    this.clearAll();
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}
