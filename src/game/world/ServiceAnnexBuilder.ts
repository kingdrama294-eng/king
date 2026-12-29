import * as THREE from 'three';
import { BALANCE } from '../config/BalanceConfig';
import { CollisionWorld } from '../physics/CollisionWorld';

const ORIGIN = new THREE.Vector3(
  BALANCE.locations.serviceAnnexInterior.originX,
  BALANCE.locations.serviceAnnexInterior.originY,
  BALANCE.locations.serviceAnnexInterior.originZ,
);

function makeAnnexSign(top: string, bottom: string, accent: string, bg = '#0f172a'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 152);
  ctx.fillStyle = accent;
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(top, 256, 66);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(bottom, 256, 114);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeTerminalScreenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#07111a';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 156);
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('KILLA OS · OFFLINE', 16, 36);
  ctx.fillStyle = '#f59e0b';
  ctx.font = '14px monospace';
  ctx.fillText('SUBLEVELS 10-30', 16, 72);
  ctx.fillText('STATUS: SEALED', 16, 98);
  ctx.fillStyle = '#475569';
  ctx.fillText('NO SIGNAL > 14 YRS', 16, 130);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Lazy-loaded interior for the KILLA Tower Service Annex Freight Elevator Hall.
 * Fully disposed on exit (geometries, materials, textures, colliders, lights).
 */
export class ServiceAnnexController {
  public readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly texs: THREE.Texture[] = [];
  private readonly colliderIds: string[] = [];

  private readonly exitDoorLocal = new THREE.Vector3(0, 0.25, 7.6);
  private readonly elevatorLocal = new THREE.Vector3(0, 0.25, -6.2);
  private readonly deadTerminalLocal = new THREE.Vector3(-6.2, 0.25, -0.5);

  private readonly flickerMats: THREE.MeshBasicMaterial[] = [];
  private elapsed = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly collision: CollisionWorld,
  ) {
    this.root.name = 'ServiceAnnexInterior';
    this.root.position.copy(ORIGIN);
    scene.add(this.root);

    const cfg = BALANCE.locations.serviceAnnexInterior;
    const hw = cfg.width * 0.5;
    const hd = cfg.depth * 0.5;
    const h = cfg.height;

    // Minimal lighting: 1 dim Hemisphere + 2 PointLights
    const hemi = new THREE.HemisphereLight(0x475569, 0x0f172a, 0.48);
    this.root.add(hemi);

    const pMain = new THREE.PointLight(0xe2e8f0, 16, 26, 1.5);
    pMain.position.set(0, h - 0.9, 1.0);
    this.root.add(pMain);

    const pElev = new THREE.PointLight(0xf59e0b, 14, 18, 1.6);
    pElev.position.set(0, h - 1.2, -5.8);
    this.root.add(pElev);

    const concreteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92, metalness: 0.08 }));
    const floorMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.84, metalness: 0.14 }));
    const ceilingMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x141a22, roughness: 0.95 }));
    const steelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.44, metalness: 0.72 }));
    const darkSteelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5, metalness: 0.65 }));
    const hazardMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72, metalness: 0.1 }));

    // Shell floor, ceiling, walls + solid collision
    this.addStaticBox('srv_floor', -hw - 0.5, hw + 0.5, -1.2, 0, -hd - 0.5, hd + 0.5, floorMat, 'floor');
    this.addStaticBox('srv_ceil', -hw - 0.5, hw + 0.5, h, h + 0.5, -hd - 0.5, hd + 0.5, ceilingMat, 'building');
    this.addStaticBox('srv_wall_n', -hw - 0.5, hw + 0.5, 0, h, -hd - 0.6, -hd, concreteMat, 'building');
    this.addStaticBox('srv_wall_s', -hw - 0.5, hw + 0.5, 0, h, hd, hd + 0.6, concreteMat, 'building');
    this.addStaticBox('srv_wall_w', -hw - 0.6, -hw, 0, h, -hd, hd, concreteMat, 'building');
    this.addStaticBox('srv_wall_e', hw, hw + 0.6, 0, h, -hd, hd, concreteMat, 'building');

    // Structural concrete pilasters (2 x 3)
    const pilasterGeo = this.trackGeo(new THREE.BoxGeometry(0.9, h, 0.9));
    [-hw + 0.45, hw - 0.45].forEach((px) => {
      [-4.8, 0.5, 5.2].forEach((pz) => {
        const p = new THREE.Mesh(pilasterGeo, steelMat);
        p.position.set(px, h * 0.5, pz);
        this.root.add(p);
      });
    });

    // Overhead fluorescent light strips
    const stripGeo = this.trackGeo(new THREE.BoxGeometry(2.6, 0.1, 0.34));
    [-4.5, 0, 4.5].forEach((lx) => {
      [-3.2, 3.0].forEach((lz, j) => {
        const fm = this.trackMat(new THREE.MeshBasicMaterial({ color: j === 0 && lx === 0 ? 0xfef3c7 : 0xdbeafe }));
        const m = new THREE.Mesh(stripGeo, fm);
        m.position.set(lx, h - 0.08, lz);
        this.root.add(m);
        this.flickerMats.push(fm);
      });
    });

    // Giant Freight Elevator Car on the North wall (launches THE VAULT)
    const elevFrame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.2, 4.8, 3.2)), darkSteelMat);
    elevFrame.position.set(0, 2.4, -hd + 1.6);
    this.root.add(elevFrame);
    this.addCollider('srv_elev_body', -3.6, 3.6, 0, 4.8, -hd, -hd + 3.0, 'building');

    // Yellow-amber hazard curb strip in front of elevator
    const curb = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.8, 0.08, 0.55)), hazardMat);
    curb.position.set(0, 0.04, -hd + 3.4);
    this.root.add(curb);

    // Split steel elevator doors with center seam
    const doorGeo = this.trackGeo(new THREE.BoxGeometry(2.9, 4.1, 0.25));
    const doorL = new THREE.Mesh(doorGeo, steelMat);
    doorL.position.set(-1.52, 2.05, -hd + 3.22);
    const doorR = new THREE.Mesh(doorGeo, steelMat);
    doorR.position.set(1.52, 2.05, -hd + 3.22);
    this.root.add(doorL, doorR);

    // Elevator sign
    const elevTex = this.trackTex(makeAnnexSign('FREIGHT ELEVATOR · SUBLEVELS 10-30', 'PRESS [E] TO DESCEND TO THE VAULT', '#f59e0b'));
    const elevSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(5.6, 1.5)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: elevTex })),
    );
    elevSign.position.set(0, 5.2, -hd + 3.28);
    this.root.add(elevSign);

    // Security Desk + Dead Terminal (West side)
    this.addStaticBox('srv_desk', -8.0, -4.6, 0, 1.15, -2.1, 0.7, darkSteelMat, 'building');
    const deskTop = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.6, 0.12, 3.0)), concreteMat);
    deskTop.position.set(-6.3, 1.18, -0.7);
    this.root.add(deskTop);

    // Dead terminal monitor
    const monBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.65, 0.18)), darkSteelMat);
    monBody.position.set(-6.2, 1.62, -0.9);
    monBody.rotation.y = 0.55;
    this.root.add(monBody);
    const monTex = this.trackTex(makeTerminalScreenTexture());
    const monScreen = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.84, 0.54)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: monTex })),
    );
    monScreen.position.set(-6.14, 1.62, -0.82);
    monScreen.rotation.y = 0.55;
    this.root.add(monScreen);

    // Employee lockers (East wall)
    const lockerGeo = this.trackGeo(new THREE.BoxGeometry(0.85, 2.5, 1.25));
    const lockerMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4858, roughness: 0.6, metalness: 0.5 }));
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(lockerGeo, lockerMat);
      m.position.set(hw - 0.5, 1.25, -4.2 + i * 1.4);
      this.root.add(m);
    }
    this.addCollider('srv_lockers', hw - 1.0, hw, 0, 2.5, -4.9, 3.5, 'building');

    // Warning plaque on West wall
    const warnTex = this.trackTex(makeAnnexSign('AUTHORIZED PERSONNEL ONLY', 'DECOMMISSIONED ACCESS · KILLA CAMPUS', '#ef4444', '#181014'));
    const warnSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(4.4, 1.35)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: warnTex })),
    );
    warnSign.position.set(-hw + 0.08, 3.1, 2.4);
    warnSign.rotation.y = Math.PI / 2;
    this.root.add(warnSign);

    // Exit rolling dock door on South wall
    const exitDoor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.4, 3.4, 0.25)), steelMat);
    exitDoor.position.set(0, 1.7, hd - 0.14);
    this.root.add(exitDoor);
    const exitTex = this.trackTex(makeAnnexSign('EXIT TO LOADING DOCK', 'KILLA TOWER SERVICE ANNEX', '#38bdf8'));
    const exitSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(3.8, 1.05)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: exitTex })),
    );
    exitSign.position.set(0, 4.1, hd - 0.18);
    exitSign.rotation.y = Math.PI;
    this.root.add(exitSign);

    // Ceiling pipe runs
    const pipeGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, cfg.depth - 0.6, 8));
    pipeGeo.rotateX(Math.PI / 2);
    [-6.5, 6.5].forEach((px) => {
      const pipe = new THREE.Mesh(pipeGeo, steelMat);
      pipe.position.set(px, h - 0.35, 0);
      this.root.add(pipe);
    });
  }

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

  private addCollider(
    id: string,
    lMinX: number,
    lMaxX: number,
    lMinY: number,
    lMaxY: number,
    lMinZ: number,
    lMaxZ: number,
    tag = 'building',
  ): void {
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
    this.addCollider(id, lMinX, lMaxX, lMinY, lMaxY, lMinZ, lMaxZ, tag);
  }

  public getSpawnWorldPos(): THREE.Vector3 {
    return new THREE.Vector3(ORIGIN.x, ORIGIN.y + 0.25, ORIGIN.z + 5.8);
  }

  public update(dt: number): void {
    this.elapsed += dt;
    for (let i = 0; i < this.flickerMats.length; i++) {
      const m = this.flickerMats[i];
      const f = Math.sin(this.elapsed * 7.5 + i * 2.1) * Math.sin(this.elapsed * 19.2 + i);
      const val = f > 0.84 ? 0.35 : 0.94;
      m.color.setScalar(val);
    }
  }

  public getNearestPrompt(playerWorldPos: THREE.Vector3): { prompt: string; action: 'vault' | 'exit' | 'terminal' } | null {
    const lx = playerWorldPos.x - ORIGIN.x;
    const ly = playerWorldPos.y - ORIGIN.y;
    const lz = playerWorldPos.z - ORIGIN.z;
    const local = new THREE.Vector3(lx, ly, lz);
    if (local.distanceTo(this.elevatorLocal) <= 3.8) {
      return { prompt: '[E] Descend Freight Elevator · THE VAULT (Sublevels -10 to -20)', action: 'vault' };
    }
    if (local.distanceTo(this.exitDoorLocal) <= 3.4) {
      return { prompt: '[E] Exit to KILLA Tower Service Annex Loading Dock', action: 'exit' };
    }
    if (local.distanceTo(this.deadTerminalLocal) <= 3.0) {
      return { prompt: '[E] Check Decommissioned Access Terminal', action: 'terminal' };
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
