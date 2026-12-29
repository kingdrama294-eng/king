import * as THREE from 'three';
import { BALANCE } from '../config/BalanceConfig';

export interface MarkSightingWatchSpot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly isSky: boolean;
}

/**
 * Curated rooftops and skyline vantage points across Meridian City
 * where Vanguard (Mark) may rarely appear watching PHONIX from afar.
 */
const WATCH_SPOTS: readonly MarkSightingWatchSpot[] = [
  { x: -75, y: 42, z: -245, isSky: false },
  { x: 118, y: 54, z: -85, isSky: false },
  { x: -165, y: 38, z: 95, isSky: false },
  { x: 64, y: 46, z: 185, isSky: false },
  { x: -55, y: 68, z: 15, isSky: true },
  { x: 85, y: 74, z: 24, isSky: true },
  { x: 12, y: 66, z: -155, isSky: true },
  { x: -110, y: 52, z: -115, isSky: false },
  { x: 145, y: 48, z: 120, isSky: false },
  { x: -30, y: 72, z: 225, isSky: true },
];

type SightingState = 'hidden' | 'watching' | 'fleeing';

/**
 * Pooled, zero-allocation distant Mark sighting silhouette for open-world free roam.
 * Strictly zero extra lights; spawns rarely after Mission 2, never during missions.
 */
export class MarkSightingSystem {
  public readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly capePivot: THREE.Group;
  private readonly pos = new THREE.Vector3();
  private readonly fleeDir = new THREE.Vector3(0, 0.55, -0.83).normalize();

  private state: SightingState = 'hidden';
  private nextSpawnTimer = this.rollNextInterval();
  private activeTimer = 0;
  private onSightingCounted?: () => void;
  private hasCountedCurrent = false;
  private disposed = false;

  constructor(scene: THREE.Scene, onSightingCounted?: () => void) {
    this.root.name = 'MarkSightingFigure';
    this.root.visible = false;
    this.onSightingCounted = onSightingCounted;

    const suitMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x0b1628 }),
    );
    const chestMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    const capeMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x1e3a8a, side: THREE.DoubleSide }),
    );
    const eyeMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
    );

    const torso = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.66, 0.88, 0.36)),
      suitMat,
    );
    torso.position.y = 1.48;
    this.root.add(torso);

    const chestEmblem = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.28, 0.22, 0.05)),
      chestMat,
    );
    chestEmblem.position.set(0, 1.58, 0.2);
    this.root.add(chestEmblem);

    const head = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.32)),
      suitMat,
    );
    head.position.y = 2.12;
    this.root.add(head);

    const visor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 0.06, 0.04)),
      eyeMat,
    );
    visor.position.set(0, 2.14, 0.17);
    this.root.add(visor);

    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.96, 0.24));
    const legL = new THREE.Mesh(legGeo, suitMat);
    legL.position.set(-0.17, 0.5, 0);
    const legR = new THREE.Mesh(legGeo, suitMat);
    legR.position.set(0.17, 0.5, 0);
    this.root.add(legL, legR);

    const armGeo = this.trackGeo(new THREE.BoxGeometry(0.2, 0.82, 0.22));
    const armL = new THREE.Mesh(armGeo, suitMat);
    armL.position.set(-0.46, 1.46, 0);
    const armR = new THREE.Mesh(armGeo, suitMat);
    armR.position.set(0.46, 1.46, 0);
    this.root.add(armL, armR);

    this.capePivot = new THREE.Group();
    this.capePivot.position.set(0, 1.88, -0.2);
    const capeMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.85, 1.55)),
      capeMat,
    );
    capeMesh.position.y = -0.78;
    this.capePivot.add(capeMesh);
    this.root.add(this.capePivot);

    // Slight heroic scale so silhouette reads cleanly at 70-110m
    this.root.scale.setScalar(1.35);
    scene.add(this.root);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private rollNextInterval(): number {
    const { minIntervalSec, maxIntervalSec } = BALANCE.markSightings;
    return minIntervalSec + Math.random() * (maxIntervalSec - minIntervalSec);
  }

  public isActive(): boolean {
    return this.state !== 'hidden';
  }

  public forceHide(): void {
    this.state = 'hidden';
    this.root.visible = false;
    this.activeTimer = 0;
  }

  /**
   * Immediately spawns a visible Mark sighting near the player (used by Dev Menu).
   */
  public triggerNow(playerPos: THREE.Vector3, playerYaw: number): boolean {
    if (this.disposed) return false;
    const dist = 62;
    const fx = -Math.sin(playerYaw);
    const fz = -Math.cos(playerYaw);
    this.pos.set(
      playerPos.x + fx * dist,
      Math.max(36, playerPos.y + 24),
      playerPos.z + fz * dist,
    );
    this.beginWatching(playerPos);
    return true;
  }

  private tryPickSpawnSpot(playerPos: THREE.Vector3): boolean {
    const { spawnMinDistMeters, spawnMaxDistMeters } = BALANCE.markSightings;
    let bestSpot: MarkSightingWatchSpot | null = null;
    let bestDelta = Infinity;
    const targetDist = (spawnMinDistMeters + spawnMaxDistMeters) * 0.5;

    for (let i = 0; i < WATCH_SPOTS.length; i++) {
      const s = WATCH_SPOTS[i];
      const d = Math.hypot(s.x - playerPos.x, s.z - playerPos.z);
      if (d < spawnMinDistMeters || d > spawnMaxDistMeters) continue;
      const delta = Math.abs(d - targetDist);
      if (delta < bestDelta) {
        bestDelta = delta;
        bestSpot = s;
      }
    }

    if (bestSpot) {
      this.pos.set(bestSpot.x, bestSpot.y, bestSpot.z);
      this.beginWatching(playerPos);
      return true;
    }

    // Fallback: spawn high in the skyline offset from player
    const angle = Math.random() * Math.PI * 2;
    const dist = spawnMinDistMeters + 14;
    this.pos.set(
      playerPos.x + Math.cos(angle) * dist,
      Math.max(58, playerPos.y + 28),
      playerPos.z + Math.sin(angle) * dist,
    );
    this.beginWatching(playerPos);
    return true;
  }

  private beginWatching(playerPos: THREE.Vector3): void {
    this.state = 'watching';
    this.activeTimer = 0;
    this.hasCountedCurrent = false;
    this.root.position.copy(this.pos);
    this.root.rotation.y = Math.atan2(
      playerPos.x - this.pos.x,
      playerPos.z - this.pos.z,
    );
    this.root.visible = true;
    if (!this.hasCountedCurrent) {
      this.hasCountedCurrent = true;
      this.onSightingCounted?.();
    }
  }

  public update(
    dt: number,
    elapsed: number,
    enabled: boolean,
    playerPos: THREE.Vector3,
  ): void {
    if (!enabled) {
      if (this.state !== 'hidden') {
        this.forceHide();
      }
      return;
    }

    if (this.state === 'hidden') {
      this.nextSpawnTimer -= dt;
      if (this.nextSpawnTimer <= 0) {
        this.tryPickSpawnSpot(playerPos);
      }
      return;
    }

    this.activeTimer += dt;
    this.capePivot.rotation.x = 0.25 + Math.sin(elapsed * 3.8) * 0.14;

    if (this.state === 'watching') {
      const dx = playerPos.x - this.pos.x;
      const dy = playerPos.y - this.pos.y;
      const dz = playerPos.z - this.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      this.root.rotation.y = Math.atan2(dx, dz);
      this.root.position.y = this.pos.y + Math.sin(elapsed * 1.4) * 0.35;

      if (
        dist <= BALANCE.markSightings.fleeDistanceMeters ||
        this.activeTimer >= BALANCE.markSightings.maxVisibleDurationSec
      ) {
        this.state = 'fleeing';
        this.activeTimer = 0;
        const len = Math.max(1, Math.hypot(dx, dz));
        this.fleeDir.set(-dx / len, 0.72, -dz / len).normalize();
        this.root.rotation.y = Math.atan2(this.fleeDir.x, this.fleeDir.z);
        this.capePivot.rotation.x = 0.95;
      }
      return;
    }

    // Fleeing state: rocket upward into the night sky and vanish
    const speed = BALANCE.markSightings.fleeSpeedMs;
    this.pos.addScaledVector(this.fleeDir, speed * dt);
    this.root.position.copy(this.pos);
    if (this.activeTimer >= 4.2 || this.pos.y > 220) {
      this.forceHide();
      this.nextSpawnTimer = this.rollNextInterval();
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.forceHide();
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}
