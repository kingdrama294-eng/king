import * as THREE from 'three';
import { BALANCE } from '../config/BalanceConfig';
import { CollisionWorld } from '../physics/CollisionWorld';

const ORIGIN = new THREE.Vector3(
  BALANCE.locations.arenaServiceTunnel.originX,
  BALANCE.locations.arenaServiceTunnel.originY,
  BALANCE.locations.arenaServiceTunnel.originZ,
);

function makeTunnelSign(top: string, bottom: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c1016';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 152);
  ctx.fillStyle = accent;
  ctx.font = 'bold 30px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(top, 256, 66);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(bottom, 256, 114);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Lazy-loaded concrete maintenance tunnel linking Meridian Arena's stage shaft (North end)
 * to THE VAULT Sublevel -16 (South end). No enemy content yet — structural & visual pass only.
 * Fully disposed on exit.
 */
export class ArenaServiceTunnelController {
  public readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly texs: THREE.Texture[] = [];
  private readonly colliderIds: string[] = [];

  private readonly northEndZ = -BALANCE.locations.arenaServiceTunnel.length * 0.5;
  private readonly southEndZ = BALANCE.locations.arenaServiceTunnel.length * 0.5;
  private readonly lampMats: THREE.MeshBasicMaterial[] = [];
  private elapsed = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly collision: CollisionWorld,
  ) {
    this.root.name = 'ArenaServiceTunnelInterior';
    this.root.position.copy(ORIGIN);
    scene.add(this.root);

    const cfg = BALANCE.locations.arenaServiceTunnel;
    const hw = cfg.width * 0.5;
    const hl = cfg.length * 0.5;
    const h = cfg.height;

    // Minimal lighting: 1 dim Hemi + 2 moving pooled PointLights
    const hemi = new THREE.HemisphereLight(0x334155, 0x0b0f14, 0.36);
    this.root.add(hemi);
    this.pooledA = new THREE.PointLight(0xf59e0b, 14, 24, 1.6);
    this.pooledB = new THREE.PointLight(0xf59e0b, 10, 22, 1.6);
    this.root.add(this.pooledA, this.pooledB);

    const wallMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.94, metalness: 0.08 }));
    const floorMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x181e24, roughness: 0.52, metalness: 0.25 }));
    const ceilMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x14181e, roughness: 0.95 }));
    const pipeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.68 }));
    const doorMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.72 }));

    // Long concrete shell + thick collision
    this.addStaticBox('ast_floor', -hw - 0.5, hw + 0.5, -1.2, 0, -hl - 0.5, hl + 0.5, floorMat, 'floor');
    this.addStaticBox('ast_ceil', -hw - 0.5, hw + 0.5, h, h + 0.5, -hl - 0.5, hl + 0.5, ceilMat, 'building');
    this.addStaticBox('ast_wall_w', -hw - 0.6, -hw, 0, h, -hl, hl, wallMat, 'building');
    this.addStaticBox('ast_wall_e', hw, hw + 0.6, 0, h, -hl, hl, wallMat, 'building');
    this.addStaticBox('ast_wall_n', -hw - 0.6, hw + 0.6, 0, h, -hl - 0.6, -hl, wallMat, 'building');
    this.addStaticBox('ast_wall_s', -hw - 0.6, hw + 0.6, 0, h, hl, hl + 0.6, wallMat, 'building');

    // Instanced concrete arch ribs every 8m
    const ribCount = Math.floor(cfg.length / 8);
    const dummy = new THREE.Object3D();
    const ribSideGeo = this.trackGeo(new THREE.BoxGeometry(0.45, h, 0.55));
    const ribSideInst = new THREE.InstancedMesh(ribSideGeo, wallMat, ribCount * 2);
    const ribTopGeo = this.trackGeo(new THREE.BoxGeometry(cfg.width, 0.42, 0.55));
    const ribTopInst = new THREE.InstancedMesh(ribTopGeo, wallMat, ribCount);

    let si = 0;
    for (let i = 0; i < ribCount; i++) {
      const z = -hl + 4 + i * 8;
      dummy.position.set(-hw + 0.22, h * 0.5, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      ribSideInst.setMatrixAt(si++, dummy.matrix);
      dummy.position.set(hw - 0.22, h * 0.5, z);
      dummy.updateMatrix();
      ribSideInst.setMatrixAt(si++, dummy.matrix);
      dummy.position.set(0, h - 0.21, z);
      dummy.updateMatrix();
      ribTopInst.setMatrixAt(i, dummy.matrix);
    }
    ribSideInst.computeBoundingSphere();
    ribTopInst.computeBoundingSphere();
    this.root.add(ribSideInst, ribTopInst);

    // Side pipe racks along both walls
    const pipeGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, cfg.length - 2, 7));
    pipeGeo.rotateX(Math.PI / 2);
    const pipeHeights = [2.4, 2.85, 3.3];
    [-hw + 0.28, hw - 0.28].forEach((px) => {
      pipeHeights.forEach((py) => {
        const pipe = new THREE.Mesh(pipeGeo, pipeMat);
        pipe.position.set(px, py, 0);
        this.root.add(pipe);
      });
    });

    // Amber cage light strips along the ceiling (emissive only, cheap!)
    const lampGeo = this.trackGeo(new THREE.BoxGeometry(0.85, 0.1, 0.28));
    for (let z = -hl + 6; z <= hl - 6; z += 10) {
      const m = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
      const mesh = new THREE.Mesh(lampGeo, m);
      mesh.position.set(0, h - 0.45, z);
      this.root.add(mesh);
      this.lampMats.push(m);
    }

    // Damp centerline drainage grate
    const grateMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.8 }));
    const grate = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.75, 0.03, cfg.length - 2)), grateMat);
    grate.position.set(0, 0.015, 0);
    this.root.add(grate);

    // North bulkhead door: Meridian Arena Stage Shaft
    const northDoor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 3.4, 0.35)), doorMat);
    northDoor.position.set(0, 1.7, -hl + 0.2);
    this.root.add(northDoor);
    const nTex = this.trackTex(makeTunnelSign('MERIDIAN ARENA STAGE SHAFT', 'SEALED BULKHEAD · NORTH END', '#38bdf8'));
    const nSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(4.2, 1.25)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: nTex })),
    );
    nSign.position.set(0, 3.6, -hl + 0.45);
    this.root.add(nSign);

    // South bulkhead door: Vault Sublevel -16
    const southDoor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 3.4, 0.35)), doorMat);
    southDoor.position.set(0, 1.7, hl - 0.2);
    this.root.add(southDoor);
    const sTex = this.trackTex(makeTunnelSign('ARENA QUARTER SERVICE · -16', 'THE VAULT ACCESS · SEALED', '#f59e0b'));
    const sSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(4.2, 1.25)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: sTex })),
    );
    sSign.position.set(0, 3.6, hl - 0.45);
    sSign.rotation.y = Math.PI;
    this.root.add(sSign);
  }

  private readonly pooledA: THREE.PointLight;
  private readonly pooledB: THREE.PointLight;

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.texs.push(t);
    return t;
  }

  private addStaticBox(
    id: string,
    lMinX: number,
    lMaxX: number,
    lMinY: number,
    lMaxY: number,
    lMinZ: number,
    lMaxZ: number,
    mat: THREE.Material,
    tag = 'building',
  ): void {
    const m = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(lMaxX - lMinX, lMaxY - lMinY, lMaxZ - lMinZ)),
      mat,
    );
    m.position.set((lMinX + lMaxX) * 0.5, (lMinY + lMaxY) * 0.5, (lMinZ + lMaxZ) * 0.5);
    this.root.add(m);
    this.collision.addBox({
      id,
      minX: ORIGIN.x + lMinX,
      maxX: ORIGIN.x + lMaxX,
      minY: ORIGIN.y + lMinY,
      maxY: ORIGIN.y + lMaxY,
      minZ: ORIGIN.z + lMinZ,
      maxZ: ORIGIN.z + lMaxZ,
      blockCamera: tag === 'building',
      tag,
    });
    this.colliderIds.push(id);
  }

  public getSpawnWorldPos(entry: 'arena' | 'vault'): THREE.Vector3 {
    const lz = entry === 'arena' ? this.northEndZ + 4.5 : this.southEndZ - 4.5;
    return new THREE.Vector3(ORIGIN.x, ORIGIN.y + 0.25, ORIGIN.z + lz);
  }

  public update(dt: number, playerWorldPos: THREE.Vector3): void {
    this.elapsed += dt;
    const lz = THREE.MathUtils.clamp(
      playerWorldPos.z - ORIGIN.z,
      this.northEndZ + 4,
      this.southEndZ - 4,
    );
    this.pooledA.position.set(0, 3.6, lz - 6);
    this.pooledB.position.set(0, 3.6, lz + 10);

    for (let i = 0; i < this.lampMats.length; i++) {
      const f = Math.sin(this.elapsed * 5.2 + i * 1.9);
      this.lampMats[i].color.setRGB(
        0.96 * (f > 0.9 ? 0.55 : 0.9),
        0.62 * (f > 0.9 ? 0.55 : 0.9),
        0.05,
      );
    }
  }

  public getNearestPrompt(
    playerWorldPos: THREE.Vector3,
    doorsUnlocked: boolean,
  ): { prompt: string; action: 'exit_arena' | 'exit_vault' } | null {
    const lz = playerWorldPos.z - ORIGIN.z;
    if (Math.abs(lz - this.northEndZ) <= 4.6) {
      return {
        prompt: doorsUnlocked
          ? '[E] Exit to Meridian Arena Stage Shaft'
          : 'MERIDIAN ARENA STAGE SHAFT · SEALED',
        action: 'exit_arena',
      };
    }
    if (Math.abs(lz - this.southEndZ) <= 4.6) {
      return {
        prompt: doorsUnlocked
          ? '[E] Enter THE VAULT · Sublevel -16 (Arena Quarter Service)'
          : 'ARENA QUARTER SERVICE · SUBLEVEL -16 · SEALED',
        action: 'exit_vault',
      };
    }
    return null;
  }

  public dispose(): void {
    if (this.root.parent) this.root.parent.remove(this.root);
    for (const id of this.colliderIds) this.collision.removeBox(id);
    this.colliderIds.length = 0;
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.texs.length = 0;
  }
}
