import * as THREE from 'three';

export interface SoundCoverBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  destructible: boolean;
  hp: number;
  maxHp: number;
  broken: boolean;
  mesh?: THREE.Object3D;
  colliderId?: string;
  onBreak?: (box: SoundCoverBox) => void;
  onHit?: (box: SoundCoverBox) => void;
}

export interface SoundWaveSpawnOptions {
  origin: THREE.Vector3;
  kind: 'ring' | 'shell';
  maxRadius: number;
  speed: number;
  damage: number;
  knockback: number;
  colorHex?: number;
  thickness?: number;
  damagesPlayer?: boolean;
  sourceId?: string;
  yHeight?: number;
}

interface ActiveSoundWave {
  id: number;
  origin: THREE.Vector3;
  kind: 'ring' | 'shell';
  radius: number;
  maxRadius: number;
  speed: number;
  damage: number;
  knockback: number;
  thickness: number;
  damagesPlayer: boolean;
  sourceId: string;
  hitPlayer: boolean;
  hitCovers: Set<string>;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  secondaryMesh?: THREE.Mesh;
  secondaryMat?: THREE.MeshBasicMaterial;
}

const _dir = new THREE.Vector3();
const _hitVec = new THREE.Vector3();

/**
 * Reusable Visible Sound system for Mission 3 Part A & Part B.
 * Renders blue-white expanding rings and spherical shells of light.
 * Supports accurate cover occlusion (stage props, speaker stacks, crates, walls)
 * and destructible cover that cracks and breaks after repeated sound hits.
 */
export class VisibleSoundSystem {
  public readonly root = new THREE.Group();
  private waves: ActiveSoundWave[] = [];
  private covers: SoundCoverBox[] = [];
  private nextId = 1;

  private readonly ringGeo: THREE.TorusGeometry;
  private readonly shellGeo: THREE.SphereGeometry;
  private readonly innerRingGeo: THREE.RingGeometry;

  constructor() {
    this.ringGeo = new THREE.TorusGeometry(1, 0.065, 10, 48);
    this.ringGeo.rotateX(Math.PI / 2);

    this.innerRingGeo = new THREE.RingGeometry(0.84, 1.0, 48);
    this.innerRingGeo.rotateX(-Math.PI / 2);

    this.shellGeo = new THREE.SphereGeometry(1, 24, 16);
  }

  public addCover(cover: SoundCoverBox): void {
    this.covers.push(cover);
  }

  public clearCovers(): void {
    this.covers.length = 0;
  }

  public getCovers(): readonly SoundCoverBox[] {
    return this.covers;
  }

  public spawnWave(opts: SoundWaveSpawnOptions): void {
    const colorHex = opts.colorHex ?? 0xbae6fd;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    let mesh: THREE.Mesh;
    let secondaryMesh: THREE.Mesh | undefined;
    let secondaryMat: THREE.MeshBasicMaterial | undefined;

    if (opts.kind === 'shell') {
      mat.opacity = 0.42;
      mesh = new THREE.Mesh(this.shellGeo, mat);
      secondaryMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      secondaryMesh = new THREE.Mesh(this.ringGeo, secondaryMat);
      secondaryMesh.position.copy(opts.origin);
      this.root.add(secondaryMesh);
    } else {
      mesh = new THREE.Mesh(this.ringGeo, mat);
      secondaryMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      secondaryMesh = new THREE.Mesh(this.innerRingGeo, secondaryMat);
      secondaryMesh.position.set(opts.origin.x, opts.yHeight ?? opts.origin.y, opts.origin.z);
      this.root.add(secondaryMesh);
    }

    mesh.position.set(opts.origin.x, opts.yHeight ?? opts.origin.y, opts.origin.z);
    mesh.scale.setScalar(0.6);
    if (secondaryMesh) secondaryMesh.scale.setScalar(0.6);
    this.root.add(mesh);

    this.waves.push({
      id: this.nextId++,
      origin: opts.origin.clone(),
      kind: opts.kind,
      radius: 0.6,
      maxRadius: opts.maxRadius,
      speed: opts.speed,
      damage: opts.damage,
      knockback: opts.knockback,
      thickness: opts.thickness ?? 2.2,
      damagesPlayer: opts.damagesPlayer ?? true,
      sourceId: opts.sourceId ?? 'drake',
      hitPlayer: false,
      hitCovers: new Set<string>(),
      mesh,
      mat,
      secondaryMesh,
      secondaryMat,
    });
  }

  public clearWaves(): void {
    for (const w of this.waves) {
      this.root.remove(w.mesh);
      w.mat.dispose();
      if (w.secondaryMesh) this.root.remove(w.secondaryMesh);
      if (w.secondaryMat) w.secondaryMat.dispose();
    }
    this.waves.length = 0;
  }

  /**
   * Returns true if a straight segment from a to b is occluded by any unbroken cover box.
   */
  public findBlockingCover(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
  ): SoundCoverBox | null {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;

    for (let i = 0; i < this.covers.length; i++) {
      const c = this.covers[i];
      if (c.broken) continue;

      let tMin = 0;
      let tMax = 1;

      if (Math.abs(dx) < 1e-6) {
        if (ax < c.minX || ax > c.maxX) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (c.minX - ax) * inv;
        let t2 = (c.maxX - ax) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (Math.abs(dy) < 1e-6) {
        if (ay < c.minY || ay > c.maxY) continue;
      } else {
        const inv = 1 / dy;
        let t1 = (c.minY - ay) * inv;
        let t2 = (c.maxY - ay) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (Math.abs(dz) < 1e-6) {
        if (az < c.minZ || az > c.maxZ) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (c.minZ - az) * inv;
        let t2 = (c.maxZ - az) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      // Valid intersection strictly between source and player
      if (tMin > 0.02 && tMax < 0.99) {
        return c;
      }
    }
    return null;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    onPlayerHit: (damage: number, knockbackVel: THREE.Vector3, waveOrigin: THREE.Vector3) => void,
    onCoverBlocked?: (cover: SoundCoverBox, point: THREE.Vector3) => void,
  ): void {
    const pCenterY = playerPos.y + 1.0;

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.radius += w.speed * dt;
      const progress = Math.min(1, w.radius / Math.max(0.1, w.maxRadius));

      if (w.kind === 'shell') {
        w.mesh.scale.setScalar(w.radius);
        w.mat.opacity = Math.max(0, 0.42 * (1 - progress * progress));
        if (w.secondaryMesh && w.secondaryMat) {
          w.secondaryMesh.scale.setScalar(w.radius);
          w.secondaryMat.opacity = Math.max(0, 0.85 * (1 - progress));
        }
      } else {
        w.mesh.scale.set(w.radius, 1 + progress * 1.4, w.radius);
        w.mat.opacity = Math.max(0, 0.92 * (1 - progress * 0.85));
        if (w.secondaryMesh && w.secondaryMat) {
          w.secondaryMesh.scale.set(w.radius, w.radius, w.radius);
          w.secondaryMat.opacity = Math.max(0, 0.36 * (1 - progress));
        }
      }

      // Damage check against player
      if (w.damagesPlayer && !w.hitPlayer) {
        const dx = playerPos.x - w.origin.x;
        const dy = pCenterY - w.origin.y;
        const dz = playerPos.z - w.origin.z;

        const dist =
          w.kind === 'shell'
            ? Math.sqrt(dx * dx + dy * dy + dz * dz)
            : Math.sqrt(dx * dx + dz * dz);

        const withinVertical = w.kind === 'shell' || Math.abs(dy) < 4.2;

        if (withinVertical && Math.abs(dist - w.radius) <= w.thickness) {
          w.hitPlayer = true;
          const blocker = this.findBlockingCover(
            w.origin.x,
            w.origin.y,
            w.origin.z,
            playerPos.x,
            pCenterY,
            playerPos.z,
          );
          if (blocker) {
            if (blocker.destructible && !w.hitCovers.has(blocker.id)) {
              w.hitCovers.add(blocker.id);
              blocker.hp = Math.max(0, blocker.hp - 1);
              _hitVec.set(
                (blocker.minX + blocker.maxX) * 0.5,
                (blocker.minY + blocker.maxY) * 0.5,
                (blocker.minZ + blocker.maxZ) * 0.5,
              );
              blocker.onHit?.(blocker);
              onCoverBlocked?.(blocker, _hitVec);
              if (blocker.hp <= 0) {
                blocker.broken = true;
                blocker.onBreak?.(blocker);
              }
            }
          } else {
            _dir.set(dx, w.kind === 'shell' ? dy * 0.45 : 0.25, dz);
            if (_dir.lengthSq() < 0.001) _dir.set(0, 0.3, 1);
            _dir.normalize();
            onPlayerHit(w.damage, _dir.multiplyScalar(w.knockback).clone(), w.origin);
          }
        }
      }

      if (w.radius >= w.maxRadius) {
        this.root.remove(w.mesh);
        w.mat.dispose();
        if (w.secondaryMesh) this.root.remove(w.secondaryMesh);
        if (w.secondaryMat) w.secondaryMat.dispose();
        this.waves.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    this.clearWaves();
    this.ringGeo.dispose();
    this.innerRingGeo.dispose();
    this.shellGeo.dispose();
  }
}
