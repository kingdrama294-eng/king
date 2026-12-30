/**
 * Permanent Drift Island Location Builder (Mission 8A & 8B preparation).
 * Warm, patched-together stilt village & lashed rusted barges in Meridian Bay,
 * wrapped in a permanent swirling fog bank with gentle current pushback until
 * the Blackout mission is completed. Zero new real-time lights; repeated props,
 * planks, barrels, lanterns, ropes, villagers, and dive crates are instanced.
 */

import * as THREE from 'three';
import { BALANCE } from '../config/BalanceConfig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { getTerrainHeight, WATER_SURFACE_Y } from './TerrainHeight';

export interface DriftIslandPlaceHandle {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
}

export interface DriftIslandResult {
  group: THREE.Group;
  silhouetteGroup: THREE.Group;
  places: DriftIslandPlaceHandle[];
  update: (
    dt: number,
    playerPos: THREE.Vector3,
    fogGateActive: boolean,
    timeSec: number,
  ) => {
    fogPushX: number;
    fogPushZ: number;
    fogPushRatio: number;
    insideIsland: boolean;
    nearLighthouseLamp: boolean;
    nearestDiveSiteLabel: string | null;
  };
  setLighthouseLit: (lit: boolean) => void;
  isLighthouseLit: () => boolean;
  getColliderIds: () => string[];
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createFogTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const rng = seededRand(8817);
    for (let i = 0; i < 48; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const r = 34 + rng() * 68;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, 'rgba(186, 206, 214, 0.22)');
      g.addColorStop(0.55, 'rgba(148, 174, 186, 0.11)');
      g.addColorStop(1, 'rgba(120, 148, 160, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrackedMirrorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 128, 192);
    grad.addColorStop(0, '#9db4bd');
    grad.addColorStop(0.45, '#cfdce0');
    grad.addColorStop(1, '#586c74');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 192);

    ctx.strokeStyle = 'rgba(20, 26, 30, 0.78)';
    ctx.lineWidth = 2;
    const cx = 76;
    const cy = 62;
    const rays = [
      [12, 18],
      [118, 14],
      [124, 122],
      [32, 178],
      [18, 96],
      [96, 184],
    ];
    for (const [rx, ry] of rays) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo((cx + rx) * 0.5 + 4, (cy + ry) * 0.5 - 3);
      ctx.lineTo(rx, ry);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy + 2);
    ctx.lineTo(116, 120);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChalkPlanksTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#6f523a';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#7b5c42' : '#654932';
      ctx.fillRect(0, y + 2, 256, 28);
      ctx.fillStyle = '#382619';
      ctx.fillRect(0, y, 256, 2);
    }
    // Faint bare chalk space outline & dust smudges (no story drawing yet)
    ctx.strokeStyle = 'rgba(244, 240, 224, 0.22)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 26, 204, 204);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export function buildDriftIsland(collisionWorld: CollisionWorld): DriftIslandResult {
  const cfg = BALANCE.bay.driftIsland;
  const cx = cfg.centerX;
  const cz = cfg.centerZ;
  const deckY = cfg.deckY;
  const rng = seededRand(20841);

  const group = new THREE.Group();
  group.name = 'drift_island_root';
  const silhouetteGroup = new THREE.Group();
  silhouetteGroup.name = 'drift_island_silhouette';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const colliderIds: string[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const addBoxCollider = (
    id: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    blockCamera = true,
  ) => {
    collisionWorld.addBox({
      id,
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minY: y - h * 0.5,
      maxY: y + h * 0.5,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
      blockCamera,
      tag: 'drift_island',
    });
    colliderIds.push(id);
  };

  const addSolidBox = (
    parent: THREE.Object3D,
    id: string | null,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    ry = 0,
    withCollider = true,
    blockCamera = true,
  ): THREE.Mesh => {
    const geo = trackGeo(new THREE.BoxGeometry(w, h, d));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (ry !== 0) mesh.rotation.y = ry;
    parent.add(mesh);
    if (withCollider && id) {
      addBoxCollider(id, x, y, z, w, h, d, blockCamera);
    }
    return mesh;
  };

  // Shared warm lived-in material palette (distinct from cold steel city)
  const matTimber = trackMat(new THREE.MeshStandardMaterial({ color: 0x765539, roughness: 0.9, metalness: 0.04 }));
  const matTimberDark = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3523, roughness: 0.95, metalness: 0.05 }));
  const matTimberLight = trackMat(new THREE.MeshStandardMaterial({ color: 0x9b7652, roughness: 0.86, metalness: 0.02 }));
  const matTinRoof = trackMat(new THREE.MeshStandardMaterial({ color: 0x6f736a, roughness: 0.65, metalness: 0.45 }));
  const matRustHull = trackMat(new THREE.MeshStandardMaterial({ color: 0x6e3a28, roughness: 0.82, metalness: 0.52 }));
  const matRustTrim = trackMat(new THREE.MeshStandardMaterial({ color: 0x4e291d, roughness: 0.86, metalness: 0.48 }));
  const matAwningWarm = trackMat(new THREE.MeshStandardMaterial({ color: 0xc26e38, roughness: 0.88, side: THREE.DoubleSide }));
  const matAwningTeal = trackMat(new THREE.MeshStandardMaterial({ color: 0x4c7c77, roughness: 0.88, side: THREE.DoubleSide }));
  const matRope = trackMat(new THREE.MeshStandardMaterial({ color: 0xb79b6b, roughness: 0.96 }));
  const matRock = trackMat(new THREE.MeshStandardMaterial({ color: 0x525655, roughness: 0.94, metalness: 0.06 }));
  const matLanternGlow = trackMat(new THREE.MeshBasicMaterial({ color: 0xffc66e }));
  const matTankYellow = trackMat(new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.42, metalness: 0.35 }));
  const matKillaCrate = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4956, roughness: 0.72, metalness: 0.45 }));
  const matMatCanvas = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f4338, roughness: 0.92 }));
  const matLeather = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c2d23, roughness: 0.65 }));
  const matBrass = trackMat(new THREE.MeshStandardMaterial({ color: 0xc99c47, roughness: 0.32, metalness: 0.78 }));
  const matLighthouseWall = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.85 }));
  const matLighthouseStripe = trackMat(new THREE.MeshStandardMaterial({ color: 0x9b3e30, roughness: 0.82 }));
  const matSandbag = trackMat(new THREE.MeshStandardMaterial({ color: 0x9a8966, roughness: 0.96 }));
  const matMirror = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(createCrackedMirrorTexture()),
      roughness: 0.16,
      metalness: 0.72,
    }),
  );
  const matChalkDeck = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(createChalkPlanksTexture()),
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  const matHalo = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffba5c,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  // Subtle low-cost silhouette visible outside chunk range or inside fog bank
  const silMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x2f3b40,
      transparent: true,
      opacity: 0.52,
      depthWrite: true,
    }),
  );
  const silTower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.8, 4.4, 24, 8)), silMat);
  silTower.position.set(cfg.places.lighthouse.x, 12, cfg.places.lighthouse.z);
  silhouetteGroup.add(silTower);
  const silVillage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(86, 8.5, 62)), silMat);
  silVillage.position.set(cx, 4.2, cz);
  silhouetteGroup.add(silVillage);
  const silBargeL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 6.0, 58)), silMat);
  silBargeL.position.set(cx - 72, 3.0, cz + 14);
  silhouetteGroup.add(silBargeL);
  const silBargeR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 6.0, 54)), silMat);
  silBargeR.position.set(cx + 80, 3.0, cz - 12);
  silhouetteGroup.add(silBargeR);

  // Collect stilt anchor points so every deck connects solidly into the seabed
  const stiltPoints: { x: number; z: number; topY: number; r: number }[] = [];
  const registerStiltsForRect = (
    x: number,
    z: number,
    w: number,
    d: number,
    topY: number,
    step = 8.5,
  ) => {
    const nx = Math.max(2, Math.round(w / step) + 1);
    const nz = Math.max(2, Math.round(d / step) + 1);
    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        const px = x - w * 0.44 + (w * 0.88 * ix) / Math.max(1, nx - 1);
        const pz = z - d * 0.44 + (d * 0.88 * iz) / Math.max(1, nz - 1);
        stiltPoints.push({ x: px, z: pz, topY, r: 0.24 });
      }
    }
  };

  // --- MAIN CENTRAL WALKWAY HUB & PLATFORMS ---
  const platforms: { id: string; x: number; z: number; w: number; d: number; y: number }[] = [
    { id: 'plat-hub', x: cx, z: cz, w: 28, d: 28, y: deckY },
    { id: 'plat-dock', x: cfg.places.dock.x, z: 1848, w: 12, d: 66, y: deckY }, // z: 1815..1881
    { id: 'plat-shed', x: cfg.places.dive_shed.x, z: cfg.places.dive_shed.z, w: 14, d: 14, y: deckY },
    { id: 'plat-gym', x: cfg.places.dees_gym.x, z: cfg.places.dees_gym.z, w: 22, d: 18, y: deckY },
    { id: 'plat-kitchen', x: cfg.places.common_kitchen.x, z: cfg.places.common_kitchen.z, w: 24, d: 16, y: deckY },
    { id: 'plat-yard', x: cfg.places.boat_yard.x, z: cfg.places.boat_yard.z, w: 26, d: 22, y: deckY },
    { id: 'plat-pip-base', x: cfg.places.pips_roof.x, z: cfg.places.pips_roof.z, w: 16, d: 16, y: deckY },
    // Walkways linking every place cleanly (no dead ends)
    { id: 'walk-hub-shed', x: -350, z: 1898, w: 14, d: 6, y: deckY },
    { id: 'walk-shed-pip', x: -368, z: 1906, w: 10, d: 14, y: deckY },
    { id: 'walk-hub-gym', x: -316, z: 1874, w: 30, d: 6, y: deckY },
    { id: 'walk-hub-kitchen', x: -328, z: 1910, w: 22, d: 10, y: deckY },
    { id: 'walk-kitchen-yard', x: -296, z: 1920, w: 30, d: 6, y: deckY },
    { id: 'walk-gym-yard', x: -282, z: 1894, w: 8, d: 42, y: deckY },
    { id: 'walk-pip-lh', x: -405, z: 1938, w: 54, d: 5.5, y: deckY },
    { id: 'walk-dock-gym', x: -316, z: 1858, w: 38, d: 5, y: deckY },
    { id: 'walk-hub-dock', x: -340, z: 1882, w: 12, d: 18, y: deckY },
  ];

  for (const p of platforms) {
    addSolidBox(group, `di_${p.id}`, p.w, 0.55, p.d, p.x, p.y - 0.275, p.z, matTimber, 0, true, false);
    registerStiltsForRect(p.x, p.z, p.w, p.d, p.y - 0.45, 9.0);
  }

  // Stepped wood ladder/dock lip from water onto The Dock (west & north edges)
  addSolidBox(group, 'di_dock_step_n', 4.5, 0.3, 2.2, cfg.places.dock.x, 0.75, 1815.5, matTimberLight, 0, true, false);
  addSolidBox(group, 'di_dock_step_w', 2.2, 0.3, 4.5, cfg.places.dock.x - 6.8, 0.75, 1824, matTimberLight, 0, true, false);

  // --- 1. TOMAS'S HOUSE (drift_tomas_house) ---
  const th = cfg.places.tomas_house;
  const houseGroup = new THREE.Group();
  houseGroup.name = th.id;
  group.add(houseGroup);
  // Walls leaving open south/north doorway so player walks right inside
  addSolidBox(houseGroup, 'di_th_wall_w', 0.4, 3.8, 10, th.x - 5.2, deckY + 1.9, th.z, matTimberLight);
  addSolidBox(houseGroup, 'di_th_wall_e', 0.4, 3.8, 10, th.x + 5.2, deckY + 1.9, th.z, matTimberLight);
  addSolidBox(houseGroup, 'di_th_wall_s', 10.8, 3.8, 0.4, th.x, deckY + 1.9, th.z + 5, matTimberLight);
  addSolidBox(houseGroup, 'di_th_wall_nl', 3.4, 3.8, 0.4, th.x - 3.6, deckY + 1.9, th.z - 5, matTimberLight);
  addSolidBox(houseGroup, 'di_th_wall_nr', 3.4, 3.8, 0.4, th.x + 3.6, deckY + 1.9, th.z - 5, matTimberLight);
  addSolidBox(houseGroup, 'di_th_lintel', 4.2, 0.9, 0.45, th.x, deckY + 3.35, th.z - 5, matTimberDark);
  // Sloped corrugated roof
  const thRoofL = addSolidBox(houseGroup, 'di_th_roof_l', 6.4, 0.25, 12.2, th.x - 2.9, deckY + 4.35, th.z, matTinRoof, 0, false);
  thRoofL.rotation.z = 0.24;
  const thRoofR = addSolidBox(houseGroup, 'di_th_roof_r', 6.4, 0.25, 12.2, th.x + 2.9, deckY + 4.35, th.z, matTinRoof, 0, false);
  thRoofR.rotation.z = -0.24;
  // Kitchen counter + pot
  addSolidBox(houseGroup, 'di_th_kitchen', 3.8, 0.95, 1.1, th.x - 2.9, deckY + 0.475, th.z + 3.7, matTimberDark);
  const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.25, 0.34, 10)), matRustHull);
  pot.position.set(th.x - 3.4, deckY + 1.12, th.z + 3.6);
  houseGroup.add(pot);
  // Bunk bed
  addSolidBox(houseGroup, 'di_th_bunk', 1.4, 0.55, 2.8, th.x + 3.8, deckY + 0.275, th.z + 2.8, matTimberDark);
  addSolidBox(houseGroup, null, 1.3, 0.22, 2.6, th.x + 3.8, deckY + 0.65, th.z + 2.8, matMatCanvas, 0, false);
  addSolidBox(houseGroup, null, 1.3, 0.16, 2.6, th.x + 3.8, deckY + 2.15, th.z + 2.8, matMatCanvas, 0, false);
  // Windowsill + old shortwave radio
  addSolidBox(houseGroup, null, 2.4, 0.16, 0.55, th.x - 4.85, deckY + 1.25, th.z + 0.2, matTimberDark, 0, false);
  addSolidBox(houseGroup, null, 0.62, 0.4, 0.32, th.x - 4.82, deckY + 1.53, th.z + 0.2, matRustTrim, 0, false);
  const radioDial = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.14, 0.2)), matLanternGlow);
  radioDial.position.set(th.x - 4.5, deckY + 1.54, th.z + 0.2);
  houseGroup.add(radioDial);
  const radioAnt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.02, 0.9, 5)), matBrass);
  radioAnt.position.set(th.x - 4.82, deckY + 2.15, th.z + 0.32);
  houseGroup.add(radioAnt);
  // Cracked mirror on east interior wall framed straight for camera
  addSolidBox(houseGroup, null, 0.12, 1.85, 1.25, th.x + 4.92, deckY + 1.75, th.z - 1.2, matTimberDark, 0, false);
  addSolidBox(houseGroup, null, 0.05, 1.62, 1.02, th.x + 4.85, deckY + 1.75, th.z - 1.2, matMirror, 0, false);

  // --- 2. LOW CELLAR (drift_cellar, blockout under Tomas's house) ---
  const cel = cfg.places.cellar;
  const cellarGroup = new THREE.Group();
  cellarGroup.name = cel.id;
  group.add(cellarGroup);
  addSolidBox(cellarGroup, 'di_cellar_floor', 11.5, 0.35, 11.5, cel.x, cel.y - 0.175, cel.z, matTimberDark, 0, true, false);
  // Sloped timber ramp down from hub south-east into the low cellar
  const celRamp = addSolidBox(cellarGroup, 'di_cellar_ramp', 2.8, 0.28, 7.6, cel.x + 7.2, (deckY + cel.y) * 0.5, cel.z + 3.2, matTimber, 0, true, false);
  celRamp.rotation.x = 0.41;
  // Sandbags
  for (let i = 0; i < 6; i++) {
    addSolidBox(cellarGroup, null, 0.9, 0.32, 0.45, cel.x - 3.6 + (i % 3) * 0.95, cel.y + 0.16 + Math.floor(i / 3) * 0.3, cel.z + 2.8, matSandbag, 0, false);
  }
  // Heavy pulley beam & hanging rope rig (blockout only)
  addSolidBox(cellarGroup, null, 0.32, 0.36, 9.2, cel.x - 0.6, cel.y + 2.35, cel.z, matTimberDark, 0, false);
  const pulleyWheel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12)), matRustHull);
  pulleyWheel.rotation.z = Math.PI * 0.5;
  pulleyWheel.position.set(cel.x - 0.6, cel.y + 1.98, cel.z - 0.4);
  cellarGroup.add(pulleyWheel);
  const rigRope = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 6)), matRope);
  rigRope.position.set(cel.x - 0.6, cel.y + 1.0, cel.z - 0.4);
  cellarGroup.add(rigRope);

  // --- 3. TOMAS'S DIVE SHED (drift_dive_shed) ---
  const ds = cfg.places.dive_shed;
  const shedGroup = new THREE.Group();
  shedGroup.name = ds.id;
  group.add(shedGroup);
  addSolidBox(shedGroup, 'di_shed_back', 8.8, 3.3, 0.35, ds.x, deckY + 1.65, ds.z + 4.2, matTimber);
  addSolidBox(shedGroup, 'di_shed_w', 0.35, 3.3, 8.2, ds.x - 4.3, deckY + 1.65, ds.z + 0.2, matTimber);
  addSolidBox(shedGroup, 'di_shed_e', 0.35, 3.3, 8.2, ds.x + 4.3, deckY + 1.65, ds.z + 0.2, matTimber);
  addSolidBox(shedGroup, 'di_shed_roof', 10.2, 0.25, 9.4, ds.x, deckY + 3.45, ds.z + 0.2, matTinRoof, 0, false);
  // Workbench + coiled rope + tanks + hand lamps
  addSolidBox(shedGroup, 'di_shed_bench', 4.4, 0.92, 1.2, ds.x - 1.2, deckY + 0.46, ds.z + 3.0, matTimberDark);
  for (let i = 0; i < 4; i++) {
    const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 1.05, 10)), matTankYellow);
    tank.position.set(ds.x + 2.2 + (i % 2) * 0.48, deckY + 0.525, ds.z + 2.8 + Math.floor(i / 2) * 0.48);
    shedGroup.add(tank);
  }
  const ropeCoil = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.45, 0.11, 8, 14)), matRope);
  ropeCoil.rotation.x = Math.PI * 0.5;
  ropeCoil.position.set(ds.x - 2.6, deckY + 1.02, ds.z + 3.0);
  shedGroup.add(ropeCoil);
  for (let i = 0; i < 2; i++) {
    const lamp = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 0.32, 8)), matLanternGlow);
    lamp.position.set(ds.x - 0.6 + i * 1.4, deckY + 1.1, ds.z + 2.95);
    shedGroup.add(lamp);
  }

  // --- 4. THE DOCK (drift_dock) ---
  const dk = cfg.places.dock;
  const dockGroup = new THREE.Group();
  dockGroup.name = dk.id;
  group.add(dockGroup);
  // Bare chalk drawing planks section
  const chalkPatch = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 8.6)), matChalkDeck);
  chalkPatch.rotation.x = -Math.PI * 0.5;
  chalkPatch.position.set(dk.x, deckY + 0.02, 1834);
  dockGroup.add(chalkPatch);
  // Net-mending racks
  for (let side = -1; side <= 1; side += 2) {
    const rx = dk.x + side * 4.4;
    addSolidBox(dockGroup, null, 0.22, 2.2, 0.22, rx, deckY + 1.1, 1848, matTimberDark, 0, false);
    addSolidBox(dockGroup, null, 0.22, 2.2, 0.22, rx, deckY + 1.1, 1854, matTimberDark, 0, false);
    addSolidBox(dockGroup, null, 0.16, 0.16, 6.4, rx, deckY + 2.15, 1851, matTimberLight, 0, false);
    const netPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.0, 1.85)), matAwningTeal);
    netPlane.rotation.y = Math.PI * 0.5;
    netPlane.position.set(rx, deckY + 1.2, 1851);
    dockGroup.add(netPlane);
  }
  // Moored wooden skiff bobbing beside the dock
  const mooredSkiff = new THREE.Group();
  mooredSkiff.position.set(dk.x - 8.6, WATER_SURFACE_Y + 0.25, 1828);
  const skiffHull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.85, 6.2)), matTimberLight);
  mooredSkiff.add(skiffHull);
  const skiffSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 0.14, 0.6)), matTimberDark);
  skiffSeat.position.y = 0.25;
  mooredSkiff.add(skiffSeat);
  dockGroup.add(mooredSkiff);

  // --- 5. DEE'S GYM (drift_dees_gym) ---
  const gy = cfg.places.dees_gym;
  const gymGroup = new THREE.Group();
  gymGroup.name = gy.id;
  group.add(gymGroup);
  // Corner posts + warm canvas awning
  for (const [ox, oz] of [
    [-8.5, -6.5],
    [8.5, -6.5],
    [-8.5, 6.5],
    [8.5, 6.5],
  ]) {
    addSolidBox(gymGroup, null, 0.32, 4.4, 0.32, gy.x + ox, deckY + 2.2, gy.z + oz, matTimberDark, 0, false);
  }
  addSolidBox(gymGroup, 'di_gym_roof', 18.8, 0.22, 14.8, gy.x, deckY + 4.45, gy.z, matAwningWarm, 0, false);
  // Sparring mat
  addSolidBox(gymGroup, null, 7.6, 0.14, 7.6, gy.x - 2.4, deckY + 0.07, gy.z, matMatCanvas, 0, false);
  // Hanging heavy bag
  const bagChain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6)), matRustTrim);
  bagChain.position.set(gy.x + 4.6, deckY + 3.6, gy.z - 1.5);
  gymGroup.add(bagChain);
  const heavyBag = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 1.75, 12)), matLeather);
  heavyBag.position.set(gy.x + 4.6, deckY + 2.1, gy.z - 1.5);
  gymGroup.add(heavyBag);
  // Speed bag stand
  addSolidBox(gymGroup, null, 0.22, 2.5, 0.22, gy.x + 5.8, deckY + 1.25, gy.z + 2.6, matRustHull, 0, false);
  addSolidBox(gymGroup, null, 0.9, 0.12, 0.9, gy.x + 5.4, deckY + 2.45, gy.z + 2.6, matTimberDark, 0, false);
  const speedBag = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 10, 8)), matLeather);
  speedBag.scale.set(0.9, 1.25, 0.9);
  speedBag.position.set(gy.x + 5.4, deckY + 2.16, gy.z + 2.6);
  gymGroup.add(speedBag);
  // Worn boxing gloves hanging on post hook
  const gloveL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 8, 8)), matLeather);
  gloveL.position.set(gy.x - 8.2, deckY + 1.7, gy.z - 6.35);
  gymGroup.add(gloveL);
  const gloveR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 8, 8)), matLeather);
  gloveR.position.set(gy.x - 7.85, deckY + 1.66, gy.z - 6.35);
  gymGroup.add(gloveR);

  // --- 6. PIP'S ROOF (drift_pips_roof) ---
  const pr = cfg.places.pips_roof;
  const pipGroup = new THREE.Group();
  pipGroup.name = pr.id;
  group.add(pipGroup);
  // Lower cabin supporting the roof deck
  addSolidBox(pipGroup, 'di_pip_house', 10.4, pr.y - deckY, 10.4, pr.x, (deckY + pr.y) * 0.5, pr.z, matTimberLight);
  addSolidBox(pipGroup, 'di_pip_roofdeck', 11.4, 0.3, 11.4, pr.x, pr.y - 0.15, pr.z, matTimber, 0, true, false);
  // Solid stair ramp climbing from dock deck to Pip's Roof
  const pipRamp = addSolidBox(pipGroup, 'di_pip_ramp', 2.4, 0.32, 9.6, pr.x + 6.8, (deckY + pr.y) * 0.5, pr.z - 1.2, matTimberDark, 0, true, false);
  pipRamp.rotation.x = -0.45;
  // Mattress + pillow + old brass telescope on tripod aimed at the stars
  addSolidBox(pipGroup, null, 1.5, 0.28, 2.3, pr.x - 2.6, pr.y + 0.14, pr.z + 2.2, matAwningTeal, 0, false);
  addSolidBox(pipGroup, null, 1.1, 0.14, 0.55, pr.x - 2.6, pr.y + 0.34, pr.z + 3.0, matSandbag, 0, false);
  const scopeBase = new THREE.Group();
  scopeBase.position.set(pr.x + 1.8, pr.y, pr.z - 2.0);
  for (let i = 0; i < 3; i++) {
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.04, 1.45, 5)), matTimberDark);
    const a = (i / 3) * Math.PI * 2;
    leg.position.set(Math.cos(a) * 0.35, 0.65, Math.sin(a) * 0.35);
    leg.rotation.set(Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38);
    scopeBase.add(leg);
  }
  const scopeTube = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 1.55, 10)), matBrass);
  scopeTube.position.set(0, 1.45, 0);
  scopeTube.rotation.set(-0.62, 0.45, 0);
  scopeBase.add(scopeTube);
  pipGroup.add(scopeBase);

  // --- 7. DRIFT LIGHTHOUSE (drift_lighthouse) ---
  const lh = cfg.places.lighthouse;
  const lhGroup = new THREE.Group();
  lhGroup.name = lh.id;
  group.add(lhGroup);
  // Rocky outcrop foundation reaching deep into seabed
  const rockTopY = lh.y;
  const rockGeo = trackGeo(new THREE.CylinderGeometry(12.5, 22.0, rockTopY + 12.0, 11));
  const rockMesh = new THREE.Mesh(rockGeo, matRock);
  rockMesh.position.set(lh.x, (rockTopY - 12.0) * 0.5, lh.z);
  lhGroup.add(rockMesh);
  addBoxCollider('di_lh_rock', lh.x, rockTopY * 0.5, lh.z, 22, rockTopY, 22, false);
  // Sloped bridge ramp climbing from walkway deck onto rock outcrop
  const lhBridge = addSolidBox(lhGroup, 'di_lh_ramp', 4.6, 0.4, 24.0, (lh.x - 405) * 0.5 - 2, (deckY + rockTopY) * 0.5, (lh.z + 1938) * 0.5, matTimber, -0.78, true, false);
  lhBridge.rotation.x = 0.29;
  // Lighthouse tower shaft (striped coastal beacon)
  const lhBaseY = rockTopY;
  const towerH = 16.5;
  const towerSeg1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.5, 4.4, 5.5, 12)), matLighthouseWall);
  towerSeg1.position.set(lh.x, lhBaseY + 2.75, lh.z);
  lhGroup.add(towerSeg1);
  const towerSeg2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.9, 3.5, 5.5, 12)), matLighthouseStripe);
  towerSeg2.position.set(lh.x, lhBaseY + 8.25, lh.z);
  lhGroup.add(towerSeg2);
  const towerSeg3 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.5, 2.9, 5.5, 12)), matLighthouseWall);
  towerSeg3.position.set(lh.x, lhBaseY + 13.75, lh.z);
  lhGroup.add(towerSeg3);
  addBoxCollider('di_lh_tower', lh.x, lhBaseY + towerH * 0.5, lh.z, 6.2, towerH, 6.2, true);
  // Gallery deck & dark lamp room (relightable mechanism)
  const lampDeckY = lhBaseY + towerH;
  const gallery = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.0, 3.8, 0.45, 14)), matRustTrim);
  gallery.position.set(lh.x, lampDeckY, lh.z);
  lhGroup.add(gallery);
  addBoxCollider('di_lh_gallery', lh.x, lampDeckY - 0.1, lh.z, 7.6, 0.45, 7.6, false);
  const lampRoomGlassMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x3b4448,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  const lampRoom = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.2, 2.2, 3.0, 10)), lampRoomGlassMat);
  lampRoom.position.set(lh.x, lampDeckY + 1.65, lh.z);
  lhGroup.add(lampRoom);
  const lhCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.75, 2.2, 12)), matRustHull);
  lhCap.position.set(lh.x, lampDeckY + 4.15, lh.z);
  lhGroup.add(lhCap);
  const lhCoreMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x5d574c }));
  const lhCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.85, 10, 8)), lhCoreMat);
  lhCore.position.set(lh.x, lampDeckY + 1.65, lh.z);
  lhGroup.add(lhCore);
  const lhBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const lhBeamPivot = new THREE.Group();
  lhBeamPivot.position.set(lh.x, lampDeckY + 1.65, lh.z);
  const lhBeam = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(16, 120, 14, 1, true)), lhBeamMat);
  lhBeam.rotation.z = Math.PI * 0.5;
  lhBeam.position.x = 60;
  lhBeamPivot.add(lhBeam);
  lhGroup.add(lhBeamPivot);

  // Exterior stepped stair climb spiralling around tower
  const stepCount = 26;
  for (let i = 0; i < stepCount; i++) {
    const t = i / (stepCount - 1);
    const angle = t * Math.PI * 2.15;
    const rad = 4.35 - t * 0.9;
    const sx = lh.x + Math.cos(angle) * rad;
    const sz = lh.z + Math.sin(angle) * rad;
    const sy = lhBaseY + 0.4 + t * (towerH - 0.5);
    const step = addSolidBox(lhGroup, `di_lh_step_${i}`, 2.1, 0.25, 1.35, sx, sy, sz, matTimberDark, -angle, true, false);
    void step;
  }

  // --- 8. THE COMMON KITCHEN (drift_common_kitchen) ---
  const ck = cfg.places.common_kitchen;
  const kitchenGroup = new THREE.Group();
  kitchenGroup.name = ck.id;
  group.add(kitchenGroup);
  for (const [ox, oz] of [
    [-9.5, -5.5],
    [9.5, -5.5],
    [-9.5, 5.5],
    [9.5, 5.5],
  ]) {
    addSolidBox(kitchenGroup, null, 0.3, 3.8, 0.3, ck.x + ox, deckY + 1.9, ck.z + oz, matTimberDark, 0, false);
  }
  addSolidBox(kitchenGroup, null, 20.4, 0.22, 12.6, ck.x, deckY + 3.85, ck.z, matAwningTeal, 0, false);
  for (let t = -1; t <= 1; t += 2) {
    addSolidBox(kitchenGroup, `di_ck_table_${t}`, 9.6, 0.18, 1.6, ck.x + t * 4.4, deckY + 0.85, ck.z, matTimberLight, 0, true, false);
    addSolidBox(kitchenGroup, null, 9.6, 0.14, 0.5, ck.x + t * 4.4, deckY + 0.48, ck.z - 1.3, matTimberDark, 0, false);
    addSolidBox(kitchenGroup, null, 9.6, 0.14, 0.5, ck.x + t * 4.4, deckY + 0.48, ck.z + 1.3, matTimberDark, 0, false);
  }
  // Fire barrel stove
  const stove = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.65, 0.65, 1.1, 10)), matRustHull);
  stove.position.set(ck.x, deckY + 0.55, ck.z + 4.4);
  kitchenGroup.add(stove);
  const emberTop = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.45, 10)), matLanternGlow);
  emberTop.rotation.x = -Math.PI * 0.5;
  emberTop.position.set(ck.x, deckY + 1.12, ck.z + 4.4);
  kitchenGroup.add(emberTop);

  // --- 9. THE BOAT YARD (drift_boat_yard) ---
  const by = cfg.places.boat_yard;
  const yardGroup = new THREE.Group();
  yardGroup.name = by.id;
  group.add(yardGroup);
  for (let i = 0; i < 2; i++) {
    const bx = by.x + (i === 0 ? -4.5 : 5.2);
    const bz = by.z + (i === 0 ? -2.8 : 3.2);
    addSolidBox(yardGroup, `di_yard_boat_${i}`, 3.2, 1.15, 7.6, bx, deckY + 0.72, bz, matTimberLight, i === 0 ? 0.18 : -0.25, true, false);
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 6.2, 7)), matTimberDark);
    mast.position.set(bx, deckY + 3.4, bz);
    yardGroup.add(mast);
    const sail = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 4.2)), matAwningWarm);
    sail.position.set(bx + 1.2, deckY + 3.6, bz + 0.2);
    sail.rotation.y = 0.22;
    yardGroup.add(sail);
  }
  addSolidBox(yardGroup, null, 4.2, 0.85, 2.2, by.x + 6.5, deckY + 0.42, by.z - 6.8, matTimberDark, 0, false);

  // Second small fishing boat bobbing gently beside the Boat Yard
  const yardSkiff = new THREE.Group();
  yardSkiff.position.set(by.x + 15.5, WATER_SURFACE_Y + 0.25, by.z + 6.5);
  yardSkiff.rotation.y = 0.28;
  const yardSkiffHull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.82, 5.8)), matTimber);
  yardSkiff.add(yardSkiffHull);
  const yardSkiffSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.14, 0.55)), matTimberDark);
  yardSkiffSeat.position.y = 0.24;
  yardSkiff.add(yardSkiffSeat);
  const yardSkiffMast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 6)), matTimberDark);
  yardSkiffMast.position.set(0, 1.9, 0.35);
  yardSkiff.add(yardSkiffMast);
  yardGroup.add(yardSkiff);

  // --- LASHED RUSTED BARGES flanking the stilt village ---
  for (const bSpec of [
    { id: 'di_barge_w', x: cx - 72, z: cz + 14, w: 14, l: 54, yaw: 0.08 },
    { id: 'di_barge_e', x: cx + 78, z: cz - 10, w: 15, l: 48, yaw: -0.14 },
  ]) {
    addSolidBox(group, bSpec.id, bSpec.w, 3.6, bSpec.l, bSpec.x, 1.0, bSpec.z, matRustHull, bSpec.yaw, true, false);
    addSolidBox(group, null, bSpec.w - 1.2, 0.45, bSpec.l - 2.0, bSpec.x, 2.8, bSpec.z, matRustTrim, bSpec.yaw, false);
    addSolidBox(group, null, 7.2, 3.2, 8.6, bSpec.x, 4.4, bSpec.z + 14, matTimberLight, bSpec.yaw, false);
  }

  // --- WALKABLE ROPE BRIDGES linking walkways to both outer lashed barges ---
  const buildRopeBridge = (
    id: string,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    width = 2.6,
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz);
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const yaw = Math.atan2(dx, dz);
    const bridgeGroup = new THREE.Group();
    bridgeGroup.name = id;
    bridgeGroup.position.set(mx, my, mz);
    bridgeGroup.rotation.y = yaw;
    group.add(bridgeGroup);

    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, 0.18, len)), matTimberLight);
    bridgeGroup.add(deck);

    // Collider sized along world X/Z (bridges run primarily east-west)
    addBoxCollider(
      id,
      mx,
      my,
      mz,
      Math.max(width, Math.abs(dx) + 0.6),
      0.26,
      Math.max(width, Math.abs(dz) + 0.6),
      false,
    );

    // End timber posts & taut rope handrails
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 1.5, 6));
    const railGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, len, 5));
    railGeo.rotateX(Math.PI * 0.5);
    for (const side of [-1, 1]) {
      const sx = side * (width * 0.5 - 0.12);
      for (const ez of [-len * 0.48, len * 0.48]) {
        const post = new THREE.Mesh(postGeo, matTimberDark);
        post.position.set(sx, 0.72, ez);
        bridgeGroup.add(post);
      }
      const railTop = new THREE.Mesh(railGeo, matRope);
      railTop.position.set(sx, 1.24, 0);
      bridgeGroup.add(railTop);
      const railMid = new THREE.Mesh(railGeo, matRope);
      railMid.position.set(sx, 0.76, 0);
      bridgeGroup.add(railMid);
    }
  };

  buildRopeBridge('di_rope_bridge_w', -385.5, deckY + 0.15, 1916, cx - 65.5, deckY + 0.48, cz + 14, 2.8);
  buildRopeBridge('di_rope_bridge_e', -281.5, deckY + 0.15, 1874, cx + 70.5, deckY + 0.48, 1874, 2.8);

  // --- INSTANCED STILTS (solidly anchored into seabed) ---
  const stiltGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 1.0, 6));
  const stiltMesh = new THREE.InstancedMesh(stiltGeo, matTimberDark, Math.max(1, stiltPoints.length));
  stiltPoints.forEach((sp, i) => {
    const seaY = Math.min(-2.8, getTerrainHeight(sp.x, sp.z) - 0.8);
    const h = Math.max(2.0, sp.topY - seaY);
    _pos.set(sp.x, seaY + h * 0.5, sp.z);
    _quat.identity();
    _scale.set(1, h, 1);
    _mat4.compose(_pos, _quat, _scale);
    stiltMesh.setMatrixAt(i, _mat4);
  });
  stiltMesh.instanceMatrix.needsUpdate = true;
  group.add(stiltMesh);

  // --- INSTANCED PLANKS, BARRELS, HANGING LANTERNS & LAUNDRY ---
  const plankGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.08, 0.34));
  const plankMesh = new THREE.InstancedMesh(plankGeo, matTimberLight, cfg.plankCount);
  for (let i = 0; i < cfg.plankCount; i++) {
    const p = platforms[i % platforms.length];
    const px = p.x + (rng() - 0.5) * (p.w - 1.4);
    const pz = p.z + (rng() - 0.5) * (p.d - 1.4);
    _pos.set(px, p.y + 0.04, pz);
    _euler.set(0, (rng() - 0.5) * 0.08, 0);
    _quat.setFromEuler(_euler);
    _scale.set(0.9 + rng() * 0.3, 1, 0.85 + rng() * 0.35);
    _mat4.compose(_pos, _quat, _scale);
    plankMesh.setMatrixAt(i, _mat4);
  }
  plankMesh.instanceMatrix.needsUpdate = true;
  group.add(plankMesh);

  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.44, 0.96, 8));
  const barrelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x456270, roughness: 0.72, metalness: 0.28 }));
  const barrelMesh = new THREE.InstancedMesh(barrelGeo, barrelMat, cfg.barrelCount);
  for (let i = 0; i < cfg.barrelCount; i++) {
    const p = platforms[i % 7];
    const edgeX = rng() > 0.5 ? p.w * 0.42 : -p.w * 0.42;
    _pos.set(p.x + edgeX, p.y + 0.48, p.z + (rng() - 0.5) * p.d * 0.75);
    _quat.identity();
    _scale.set(1, 0.9 + rng() * 0.2, 1);
    _mat4.compose(_pos, _quat, _scale);
    barrelMesh.setMatrixAt(i, _mat4);
  }
  barrelMesh.instanceMatrix.needsUpdate = true;
  group.add(barrelMesh);

  // Warm lanterns + additive glow halos (zero real-time lights!)
  const lanternGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.38, 0.24));
  const lanternMesh = new THREE.InstancedMesh(lanternGeo, matLanternGlow, cfg.lanternCount);
  const haloGeo = trackGeo(new THREE.SphereGeometry(0.95, 8, 6));
  const haloMesh = new THREE.InstancedMesh(haloGeo, matHalo, cfg.lanternCount);
  for (let i = 0; i < cfg.lanternCount; i++) {
    const p = platforms[i % platforms.length];
    const lx = p.x + (rng() - 0.5) * (p.w * 0.8);
    const lz = p.z + (rng() - 0.5) * (p.d * 0.8);
    const ly = p.y + 2.85 + rng() * 0.9;
    _pos.set(lx, ly, lz);
    _quat.identity();
    _scale.set(1, 1, 1);
    _mat4.compose(_pos, _quat, _scale);
    lanternMesh.setMatrixAt(i, _mat4);
    haloMesh.setMatrixAt(i, _mat4);
  }
  lanternMesh.instanceMatrix.needsUpdate = true;
  haloMesh.instanceMatrix.needsUpdate = true;
  group.add(lanternMesh);
  group.add(haloMesh);

  // Overhead laundry lines & rope bridge rails
  const clothColors = [0xd8c3a5, 0xc26e38, 0x5c8c89, 0xe8d9be, 0x9b4d3f];
  const laundryMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  const laundryGeo = trackGeo(new THREE.PlaneGeometry(0.85, 1.1));
  const laundryMesh = new THREE.InstancedMesh(laundryGeo, laundryMat, cfg.ropeSegmentCount);
  for (let i = 0; i < cfg.ropeSegmentCount; i++) {
    const row = i % 4;
    const t = Math.floor(i / 4) / 11;
    const sx = cx - 42 + row * 24 + t * 18;
    const sz = cz - 28 + row * 14;
    _pos.set(sx, deckY + 4.2 + Math.sin(t * Math.PI) * -0.55, sz);
    _euler.set(0.08, row * 0.3, Math.sin(i) * 0.08);
    _quat.setFromEuler(_euler);
    _scale.set(0.85 + rng() * 0.3, 0.75 + rng() * 0.4, 1);
    _mat4.compose(_pos, _quat, _scale);
    laundryMesh.setMatrixAt(i, _mat4);
    _color.setHex(clothColors[i % clothColors.length]);
    laundryMesh.setColorAt(i, _color);
  }
  laundryMesh.instanceMatrix.needsUpdate = true;
  if (laundryMesh.instanceColor) laundryMesh.instanceColor.needsUpdate = true;
  group.add(laundryMesh);

  // --- 3 SEABED SALVAGE DIVE SITES (dive-site-1..3) ---
  for (const dsSite of cfg.diveSites) {
    const siteG = new THREE.Group();
    siteG.name = dsSite.id;
    group.add(siteG);
    // Surface buoy ring so player spots dive site easily from the boat lane
    const buoy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.65, 1.35, 8)), matTankYellow);
    buoy.position.set(dsSite.x, WATER_SURFACE_Y + 0.55, dsSite.z);
    siteG.add(buoy);
    // Anchor line to seabed
    const lineH = Math.max(2, WATER_SURFACE_Y - dsSite.y);
    const line = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, lineH, 5)), matRope);
    line.position.set(dsSite.x, dsSite.y + lineH * 0.5, dsSite.z);
    siteG.add(line);
    // Sunken rusted barge rib / junk frame
    addSolidBox(siteG, null, 7.6, 1.2, 3.2, dsSite.x - 1.5, dsSite.y + 0.5, dsSite.z + 1.0, matRustHull, 0.42, false);
    addSolidBox(siteG, null, 4.4, 0.9, 2.2, dsSite.x + 2.6, dsSite.y + 0.45, dsSite.z - 2.4, matRustTrim, -0.65, false);
    // Empty KILLA salvage crates (instanced cluster per site)
    const crateGeo = trackGeo(new THREE.BoxGeometry(1.4, 1.0, 1.9));
    const crateMesh = new THREE.InstancedMesh(crateGeo, matKillaCrate, dsSite.crateCount);
    for (let c = 0; c < dsSite.crateCount; c++) {
      const a = (c / dsSite.crateCount) * Math.PI * 2 + 0.3;
      const dist = 2.6 + (c % 2) * 1.9;
      _pos.set(dsSite.x + Math.cos(a) * dist, dsSite.y + 0.5, dsSite.z + Math.sin(a) * dist);
      _euler.set((rng() - 0.5) * 0.16, a, (rng() - 0.5) * 0.16);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      crateMesh.setMatrixAt(c, _mat4);
    }
    crateMesh.instanceMatrix.needsUpdate = true;
    siteG.add(crateMesh);
  }

  // --- ~12 INSTANCED BACKGROUND VILLAGERS (idle routines near player only) ---
  const villagerCount = cfg.villagerCount;
  const villagerBodyGeo = trackGeo(new THREE.CapsuleGeometry(0.28, 1.02, 4, 7));
  const villagerHeadGeo = trackGeo(new THREE.SphereGeometry(0.21, 8, 6));
  const villagerBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));
  const villagerHeadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc99c7c, roughness: 0.82 }));
  const villagerBodies = new THREE.InstancedMesh(villagerBodyGeo, villagerBodyMat, villagerCount);
  const villagerHeads = new THREE.InstancedMesh(villagerHeadGeo, villagerHeadMat, villagerCount);
  const vCoatColors = [0x9e5d3b, 0x4b6e78, 0x7d8a5a, 0x8f4842, 0x5c5368, 0xb5884a];
  const villagerAnchors = [
    { x: -339, z: 1844, r: 5.5, phase: 0.1 },
    { x: -341, z: 1862, r: 4.0, phase: 1.2 },
    { x: -322, z: 1916, r: 6.2, phase: 2.0 },
    { x: -319, z: 1922, r: 3.5, phase: 3.1 },
    { x: -326, z: 1914, r: 4.5, phase: 4.4 },
    { x: -292, z: 1867, r: 5.0, phase: 0.8 },
    { x: -288, z: 1872, r: 3.2, phase: 2.7 },
    { x: -272, z: 1919, r: 6.0, phase: 5.0 },
    { x: -276, z: 1927, r: 4.8, phase: 1.9 },
    { x: -358, z: 1891, r: 3.4, phase: 3.8 },
    { x: -376, z: 1916, r: 2.6, phase: 4.9 },
    { x: -346, z: 1898, r: 4.0, phase: 2.4 },
  ];
  for (let i = 0; i < villagerCount; i++) {
    _color.setHex(vCoatColors[i % vCoatColors.length]);
    villagerBodies.setColorAt(i, _color);
    const va = villagerAnchors[i % villagerAnchors.length];
    _pos.set(va.x, deckY + 0.85, va.z);
    _quat.identity();
    _scale.set(1, 1, 1);
    _mat4.compose(_pos, _quat, _scale);
    villagerBodies.setMatrixAt(i, _mat4);
    _pos.y = deckY + 1.66;
    _mat4.compose(_pos, _quat, _scale);
    villagerHeads.setMatrixAt(i, _mat4);
  }
  villagerBodies.instanceMatrix.needsUpdate = true;
  villagerHeads.instanceMatrix.needsUpdate = true;
  if (villagerBodies.instanceColor) villagerBodies.instanceColor.needsUpdate = true;
  group.add(villagerBodies);
  group.add(villagerHeads);

  // --- CINDER: one-eyed stray dog (idle / wander only) ---
  const cinderGroup = new THREE.Group();
  cinderGroup.name = 'drift_dog_cinder';
  const matDogFur = trackMat(new THREE.MeshStandardMaterial({ color: 0xb67438, roughness: 0.9 }));
  const matDogPatch = trackMat(new THREE.MeshStandardMaterial({ color: 0x261d17, roughness: 0.95 }));
  const dogBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.36, 0.82)), matDogFur);
  dogBody.position.y = 0.48;
  cinderGroup.add(dogBody);
  const dogHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.3, 0.34)), matDogFur);
  dogHead.position.set(0, 0.68, 0.46);
  cinderGroup.add(dogHead);
  // One-eyed dark patch on left eye
  const dogPatch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.12, 0.12)), matDogPatch);
  dogPatch.position.set(-0.14, 0.72, 0.56);
  cinderGroup.add(dogPatch);
  const dogEye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.06, 0.06)), matDogPatch);
  dogEye.position.set(0.13, 0.71, 0.62);
  cinderGroup.add(dogEye);
  const dogTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.32, 0.08)), matDogFur);
  dogTail.position.set(0, 0.68, -0.45);
  dogTail.rotation.x = -0.5;
  cinderGroup.add(dogTail);
  for (const [lx, lz] of [
    [-0.14, 0.28],
    [0.14, 0.28],
    [-0.14, -0.28],
    [0.14, -0.28],
  ]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.32, 0.1)), matDogFur);
    leg.position.set(lx, 0.16, lz);
    cinderGroup.add(leg);
  }
  cinderGroup.position.set(cx - 2, deckY, cz - 14);
  group.add(cinderGroup);

  // --- PERMANENT SWIRLING FOG BANK AROUND DRIFT ISLAND ---
  const fogTex = trackTex(createFogTexture());
  const fogWallMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: fogTex,
      color: 0xaec1c9,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const fogCurtainOuter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(cfg.fogOuterRadius, cfg.fogOuterRadius + 18, 64, 28, 1, true)),
    fogWallMat,
  );
  fogCurtainOuter.position.set(cx, 24, cz);
  group.add(fogCurtainOuter);

  const fogCurtainInner = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(cfg.fogInnerRadius, cfg.fogInnerRadius + 12, 42, 24, 1, true)),
    fogWallMat,
  );
  fogCurtainInner.position.set(cx, 16, cz);
  group.add(fogCurtainInner);

  let lighthouseLit = false;
  const setLighthouseLit = (lit: boolean) => {
    lighthouseLit = lit;
    lhCoreMat.color.setHex(lit ? 0xffe49e : 0x5d574c);
    lhBeamMat.opacity = lit ? 0.14 : 0.0;
    lampRoomGlassMat.color.setHex(lit ? 0xffe29c : 0x3b4448);
  };

  const places: DriftIslandPlaceHandle[] = Object.values(cfg.places).map((p) => ({
    id: p.id,
    name: p.name,
    x: p.x,
    y: p.y,
    z: p.z,
  }));

  const cinderPath = [
    { x: cx - 2, z: cz - 16 },
    { x: dk.x + 1.5, z: 1844 },
    { x: ck.x + 1, z: ck.z - 2.5 },
    { x: th.x - 1.8, z: th.z - 7.5 },
  ];

  const update: DriftIslandResult['update'] = (dt, playerPos, fogGateActive, timeSec) => {
    // Scroll swirling fog layers gently
    fogTex.offset.x = (timeSec * 0.012) % 1;
    fogCurtainOuter.rotation.y = timeSec * 0.02;
    fogCurtainInner.rotation.y = -timeSec * 0.028;

    // Gentle bob on moored skiffs
    mooredSkiff.position.y = WATER_SURFACE_Y + 0.24 + Math.sin(timeSec * 1.4) * 0.09;
    mooredSkiff.rotation.z = Math.sin(timeSec * 1.1) * 0.04;
    yardSkiff.position.y = WATER_SURFACE_Y + 0.24 + Math.sin(timeSec * 1.25 + 1.7) * 0.085;
    yardSkiff.rotation.z = Math.sin(timeSec * 0.98 + 0.9) * 0.038;

    if (lighthouseLit) {
      lhBeamPivot.rotation.y = timeSec * 0.65;
    }

    const dx = playerPos.x - cx;
    const dz = playerPos.z - cz;
    const dist = Math.hypot(dx, dz);
    const insideIsland = dist <= cfg.fogInnerRadius;

    // Gentle swirling current pushback when fog gate is active (NEVER an invisible wall)
    let fogPushX = 0;
    let fogPushZ = 0;
    let fogPushRatio = 0;
    if (fogGateActive && dist < cfg.fogOuterRadius && dist > 0.01) {
      fogPushRatio = Math.max(0, Math.min(1, 1 - (dist - cfg.fogInnerRadius) / (cfg.fogOuterRadius - cfg.fogInnerRadius)));
      const nx = dx / dist;
      const nz = dz / dist;
      const swirlX = -nz * 0.35;
      const swirlZ = nx * 0.35;
      const mag = cfg.fogPushStrength * (0.28 + fogPushRatio * 0.85);
      fogPushX = (nx + swirlX) * mag;
      fogPushZ = (nz + swirlZ) * mag;
    }

    // Simulate villagers & Cinder only when near the player
    if (dist <= cfg.villagerSimRadius + 140) {
      for (let i = 0; i < villagerCount; i++) {
        const va = villagerAnchors[i % villagerAnchors.length];
        const t = timeSec * 0.35 + va.phase;
        const vx = va.x + Math.sin(t) * (va.r * 0.38);
        const vz = va.z + Math.cos(t * 0.72) * (va.r * 0.38);
        _pos.set(vx, deckY + 0.85 + Math.abs(Math.sin(t * 2.2)) * 0.04, vz);
        _euler.set(0, Math.atan2(Math.cos(t), -Math.sin(t * 0.72)), 0);
        _quat.setFromEuler(_euler);
        _scale.set(1, 1, 1);
        _mat4.compose(_pos, _quat, _scale);
        villagerBodies.setMatrixAt(i, _mat4);
        _pos.y += 0.81;
        _mat4.compose(_pos, _quat, _scale);
        villagerHeads.setMatrixAt(i, _mat4);
      }
      villagerBodies.instanceMatrix.needsUpdate = true;
      villagerHeads.instanceMatrix.needsUpdate = true;

      // Cinder wanders gently along dock/kitchen/house loop
      const segTime = (timeSec * 0.08) % cinderPath.length;
      const idxA = Math.floor(segTime);
      const idxB = (idxA + 1) % cinderPath.length;
      const frac = segTime - idxA;
      const pa = cinderPath[idxA];
      const pb = cinderPath[idxB];
      cinderGroup.position.set(
        pa.x + (pb.x - pa.x) * frac,
        deckY,
        pa.z + (pb.z - pa.z) * frac,
      );
      cinderGroup.rotation.y = Math.atan2(pb.x - pa.x, pb.z - pa.z);
      dogTail.rotation.z = Math.sin(timeSec * 6.5) * 0.4;
    }

    // Check proximity to dark lamp room mechanism
    const lhDist = Math.hypot(
      playerPos.x - lh.x,
      playerPos.y - (lampDeckY + 1.4),
      playerPos.z - lh.z,
    );
    const nearLighthouseLamp = lhDist <= 5.5;

    // Nearest dive site label when underwater near one of the 3 salvage sites
    let nearestDiveSiteLabel: string | null = null;
    if (playerPos.y < WATER_SURFACE_Y - 0.8) {
      for (const dsSite of cfg.diveSites) {
        if (Math.hypot(playerPos.x - dsSite.x, playerPos.z - dsSite.z) <= 22) {
          nearestDiveSiteLabel = dsSite.name;
          break;
        }
      }
    }

    void dt;
    return {
      fogPushX,
      fogPushZ,
      fogPushRatio,
      insideIsland,
      nearLighthouseLamp,
      nearestDiveSiteLabel,
    };
  };

  const dispose = () => {
    if (colliderIds.length > 0) {
      collisionWorld.removeBoxes(colliderIds);
    }
    colliderIds.length = 0;
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
    group.removeFromParent();
    silhouetteGroup.removeFromParent();
  };

  return {
    group,
    silhouetteGroup,
    places,
    update,
    setLighthouseLit,
    isLighthouseLit: () => lighthouseLit,
    getColliderIds: () => [...colliderIds],
    dispose,
  };
}
