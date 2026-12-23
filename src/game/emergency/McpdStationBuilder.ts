import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { DetailLevel, HumanoidPose, HumanoidRig } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { CharacterQualityLevel } from '../types';
import { mergeStaticGroupMeshes } from '../world/GeometryBatcher';
import { HumanoidAppearance } from '../npc/CharacterAppearance';

export interface McpdPrisonCell {
  id: string;
  index: number;
  centerX: number;
  centerZ: number;
  gateX: number;
  gateZ: number;
  bunkX: number;
  bunkZ: number;
  floorY: number;
  gateMesh: THREE.Group;
  gateColliderId: string;
  statusMat: THREE.MeshStandardMaterial;
  openProgress: number;
  autoHoldTimer: number;
  manualLocked: boolean;
  occupied: boolean;
  occupantLabel: string;
}

export interface McpdGarageDoor {
  id: string;
  x: number;
  y: number;
  z: number;
  panel: THREE.Group;
  colliderId: string;
  openProgress: number;
  holdTimer: number;
}

export interface McpdSlidingDoor {
  id: string;
  x: number;
  y: number;
  z: number;
  axis: 'x' | 'z';
  leftLeaf: THREE.Mesh;
  rightLeaf: THREE.Mesh;
  baseOffset: number;
  slideDist: number;
  colliderId: string;
  openProgress: number;
  holdTimer: number;
}

interface StationStaffActor {
  id: string;
  rig: HumanoidRig;
  position: THREE.Vector3;
  homePos: THREE.Vector3;
  yaw: number;
  homeYaw: number;
  pose: HumanoidPose;
  waypoints?: { x: number; y: number; z: number }[];
  wpIdx: number;
  walkSpeed: number;
  pauseTimer: number;
  lodAccum: number;
}

export interface McpdLiveStatus {
  activePolice: number;
  activeCrimes: number;
  arrestsTotal: number;
  inmatesCount: number;
  wantedLevel: number;
  cruiserCoords: { x: number; z: number; state: string }[];
  crimeCoords: { x: number; z: number; label: string }[];
}

export const MCPD_STATION_LAYOUT = {
  centerX: -164,
  centerZ: 154,
  groundY: 0.22,
  upperY: 5.0,
  roofY: 9.8,
  helipad: { x: -174, y: 9.86, z: 156, radius: 8.5 },
  // Sally port bays (facing North out of z=134 onto Inner South Ring z=118)
  garageBays: [
    { x: -139.0, y: 0.14, z: 147.0, yaw: Math.PI },
    { x: -132.5, y: 0.14, z: 147.0, yaw: Math.PI },
    { x: -132.5, y: 0.14, z: 162.5, yaw: Math.PI },
  ],
  sallyPortNorthExit: { x: -135.8, y: 0.14, z: 127.0 },
  sallyPortStreetJoin: { x: -135.8, y: 0.0, z: 118.0 },
  sallyPortSouthIntake: { x: -135.8, y: 0.14, z: 181.5 },
  sallyPortDropoffWalk: { x: -143.0, y: 0.22, z: 158.0 },
  bookingCounterSpot: { x: -166.0, y: 0.22, z: 158.0 },
  cellCorridorMid: { x: -183.5, y: 0.22, z: 158.0 },
  dispatchConsolePos: { x: -152.0, y: 0.22, z: 160.0 },
  cellConsolePos: { x: -180.5, y: 0.22, z: 143.0 },
  bookingConsolePos: { x: -166.0, y: 0.22, z: 155.5 },
} as const;

const _frustum = new THREE.Frustum();
const _projMat = new THREE.Matrix4();
const _sphere = new THREE.Sphere(new THREE.Vector3(), 1.3);

function createSignTexture(
  title: string,
  subtitle: string,
  bg: string,
  border: string,
  accent: string,
  w = 1024,
  h = 224,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Subtle badge chevron left
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(48, h * 0.26);
  ctx.lineTo(86, h * 0.26);
  ctx.lineTo(96, h * 0.56);
  ctx.lineTo(67, h * 0.78);
  ctx.lineTo(38, h * 0.56);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 ${Math.round(h * 0.26)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w * 0.52, h * 0.38);

  ctx.fillStyle = accent;
  ctx.font = `700 ${Math.round(h * 0.14)}px system-ui, sans-serif`;
  ctx.fillText(subtitle, w * 0.52, h * 0.72);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEvidenceBoardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#6f4e37';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.strokeRect(0, 0, 512, 256);

  // Polaroids & reports
  const cards = [
    { x: 34, y: 28, w: 72, h: 86, col: '#f8fafc', hdr: '#e11d48' },
    { x: 150, y: 42, w: 86, h: 98, col: '#fef3c7', hdr: '#0284c7' },
    { x: 280, y: 24, w: 78, h: 92, col: '#f1f5f9', hdr: '#f59e0b' },
    { x: 396, y: 44, w: 82, h: 84, col: '#e2e8f0', hdr: '#0ea5e9' },
    { x: 78, y: 146, w: 96, h: 74, col: '#f8fafc', hdr: '#dc2626' },
    { x: 230, y: 144, w: 112, h: 80, col: '#e0f2fe', hdr: '#1e3a8a' },
    { x: 382, y: 150, w: 90, h: 74, col: '#fef2f2', hdr: '#ef4444' },
  ];
  for (const cd of cards) {
    ctx.fillStyle = cd.col;
    ctx.fillRect(cd.x, cd.y, cd.w, cd.h);
    ctx.fillStyle = cd.hdr;
    ctx.fillRect(cd.x + 6, cd.y + 6, cd.w - 12, 16);
    ctx.fillStyle = '#334155';
    ctx.fillRect(cd.x + 8, cd.y + 30, cd.w - 16, cd.h - 42);
  }

  // Red investigation string
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(70, 62);
  ctx.lineTo(192, 82);
  ctx.lineTo(318, 66);
  ctx.lineTo(436, 86);
  ctx.moveTo(192, 82);
  ctx.lineTo(126, 178);
  ctx.lineTo(286, 180);
  ctx.lineTo(426, 182);
  ctx.lineTo(192, 82);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMugshotBackdropTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MCPD BOOKING · ID DIVISION', 256, 42);

  ctx.strokeStyle = '#64748b';
  ctx.fillStyle = '#334155';
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'left';
  for (let i = 0; i < 8; i++) {
    const y = 100 + i * 50;
    ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(482, y);
    ctx.stroke();
    const ft = 6 - Math.floor(i * 0.4);
    const inches = (12 - ((i * 5) % 12)) % 12;
    ctx.fillText(`${ft}'${inches}"`, 14, y - 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawDispatchWall(
  ctx: CanvasRenderingContext2D,
  status: McpdLiveStatus,
): void {
  ctx.fillStyle = '#040a16';
  ctx.fillRect(0, 0, 512, 256);

  // Header
  ctx.fillStyle = '#0c1d3a';
  ctx.fillRect(0, 0, 512, 38);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MCPD 911 TACTICAL DISPATCH · PRECINCT 01', 14, 19);

  // Radar Grid Left
  const mapX = 14;
  const mapY = 48;
  const mapW = 248;
  const mapH = 194;
  ctx.fillStyle = '#071327';
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 2;
  ctx.strokeRect(mapX, mapY, mapW, mapH);

  // Crosshair city rings
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
  ctx.lineWidth = 1;
  for (let gx = 1; gx < 4; gx++) {
    const lx = mapX + (mapW * gx) / 4;
    ctx.beginPath();
    ctx.moveTo(lx, mapY);
    ctx.lineTo(lx, mapY + mapH);
    ctx.stroke();
  }
  for (let gy = 1; gy < 4; gy++) {
    const ly = mapY + (mapH * gy) / 4;
    ctx.beginPath();
    ctx.moveTo(mapX, ly);
    ctx.lineTo(mapX + mapW, ly);
    ctx.stroke();
  }

  const toGrid = (wx: number, wz: number) => ({
    px: mapX + THREE.MathUtils.clamp((wx + 320) / 640, 0.04, 0.96) * mapW,
    py: mapY + THREE.MathUtils.clamp((wz + 320) / 640, 0.04, 0.96) * mapH,
  });

  // HQ Anchor
  const hq = toGrid(-164, 154);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(hq.px - 5, hq.py - 5, 10, 10);

  // Patrol cruisers
  for (const c of status.cruiserCoords) {
    const p = toGrid(c.x, c.z);
    ctx.fillStyle = c.state === 'enroute' ? '#facc15' : '#60a5fa';
    ctx.beginPath();
    ctx.arc(p.px, p.py, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active Crimes
  for (const cr of status.crimeCoords) {
    const p = toGrid(cr.x, cr.z);
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.px, p.py, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(p.px, p.py, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Right Telemetry Panel
  const rx = 276;
  ctx.fillStyle = '#081429';
  ctx.fillRect(rx, 48, 222, 194);
  ctx.strokeStyle = '#1e3a5f';
  ctx.strokeRect(rx, 48, 222, 194);

  const rows: [string, string, string][] = [
    ['ACTIVE CRUISERS', `${status.activePolice} UNITS`, '#60a5fa'],
    ['OPEN 911 CALLS', `${status.activeCrimes} LIVE`, status.activeCrimes > 0 ? '#fb7185' : '#34d399'],
    ['BOOKED TODAY', `${status.arrestsTotal}`, '#facc15'],
    ['CELL BLOCK A', `${status.inmatesCount} / 5`, '#38bdf8'],
    [
      'ALERT STATUS',
      status.wantedLevel > 0 ? `CODE ${status.wantedLevel}` : 'PATROL',
      status.wantedLevel > 0 ? '#ef4444' : '#34d399',
    ],
  ];
  rows.forEach(([lbl, val, col], idx) => {
    const y = 74 + idx * 35;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 12px monospace';
    ctx.fillText(lbl, rx + 12, y);
    ctx.fillStyle = col;
    ctx.font = '900 15px monospace';
    ctx.fillText(val, rx + 145, y);
  });
}

function makeStaffAppearance(
  role: 'officer' | 'sergeant' | 'detective' | 'chief' | 'civilian',
  seed: number,
): HumanoidAppearance {
  const skins = [0xf1c7a6, 0xd8a07a, 0xb87852, 0x845234];
  const hairs = [0x1c1917, 0x3b2618, 0x5c3c22, 0x475569];
  const skinColor = skins[seed % skins.length];
  const hairColor = hairs[(seed + 1) % hairs.length];

  if (role === 'civilian') {
    const jackets = [0x334155, 0x7c2d12, 0x0f766e, 0x4338ca];
    return {
      gender: seed % 2 === 0 ? 'female' : 'male',
      bodyType: 'average',
      hairStyle: seed % 2 === 0 ? 'ponytail' : 'shortCrop',
      clothingCategory: 'casual',
      lowerGarment: 'pants',
      footwear: 'sneakers',
      accessories: seed % 2 === 0 ? ['watch'] : ['glasses'],
      skinColor,
      hairColor,
      shirtColor: 0xe2e8f0,
      jacketColor: jackets[seed % jackets.length],
      pantsColor: 0x1e293b,
      shoeColor: 0x111827,
      accentColor: 0x38bdf8,
      accessoryColor: 0x94a3b8,
      hasOuterLayer: true,
      hasTieOrNeckline: false,
      armorStyle: 'civilian',
      scaleY: 0.99,
    };
  }
  if (role === 'detective') {
    return {
      gender: seed % 2 === 0 ? 'male' : 'female',
      bodyType: 'athletic',
      hairStyle: seed % 2 === 0 ? 'shortCrop' : 'ponytail',
      clothingCategory: 'office',
      lowerGarment: 'dressPants',
      footwear: 'boots',
      accessories: ['watch', 'glasses'],
      skinColor,
      hairColor,
      shirtColor: 0xe2e8f0,
      jacketColor: seed % 2 === 0 ? 0x475569 : 0x78350f,
      pantsColor: 0x1e293b,
      shoeColor: 0x0f172a,
      accentColor: 0xfacc15,
      accessoryColor: 0xfacc15,
      hasOuterLayer: true,
      hasTieOrNeckline: true,
      armorStyle: 'civilian',
      scaleY: 1.0,
    };
  }
  if (role === 'chief') {
    return {
      gender: 'male',
      bodyType: 'broad',
      hairStyle: 'buzz',
      clothingCategory: 'office',
      lowerGarment: 'dressPants',
      footwear: 'boots',
      accessories: ['watch'],
      skinColor,
      hairColor: 0x94a3b8,
      shirtColor: 0xf8fafc,
      jacketColor: 0x0f172a,
      pantsColor: 0x0f172a,
      shoeColor: 0x020617,
      accentColor: 0xfbbf24,
      accessoryColor: 0xfbbf24,
      hasOuterLayer: true,
      hasTieOrNeckline: true,
      armorStyle: 'civilian',
      scaleY: 1.03,
    };
  }
  return {
    gender: seed % 2 === 0 ? 'male' : 'female',
    bodyType: 'athletic',
    hairStyle: seed % 2 === 0 ? 'shortCrop' : 'ponytail',
    clothingCategory: 'office',
    lowerGarment: 'dressPants',
    footwear: 'boots',
    accessories: role === 'sergeant' ? ['cap', 'watch'] : ['sunglasses', 'cap'],
    skinColor,
    hairColor,
    shirtColor: 0x1e3a8a,
    jacketColor: 0x0b1526,
    pantsColor: 0x0b1526,
    shoeColor: 0x111827,
    accentColor: 0x38bdf8,
    accessoryColor: 0x0b1526,
    hasOuterLayer: true,
    hasTieOrNeckline: true,
    armorStyle: 'civilian',
    scaleY: 1.01,
  };
}

export class McpdStationBuilder {
  public readonly root = new THREE.Group();
  private readonly staticRoot = new THREE.Group();
  private readonly dynamicRoot = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  public readonly cells: McpdPrisonCell[] = [];
  private readonly garageDoors: McpdGarageDoor[] = [];
  private readonly slidingDoors: McpdSlidingDoor[] = [];
  private readonly glowMats: THREE.MeshStandardMaterial[] = [];
  private readonly helipadLights: THREE.MeshStandardMaterial[] = [];
  private readonly interiorLightAnchors: { x: number; y: number; z: number; color: number; distance: number }[] = [];
  private readonly staff: StationStaffActor[] = [];

  private dispatchCanvas!: HTMLCanvasElement;
  private dispatchCtx!: CanvasRenderingContext2D;
  private dispatchTex!: THREE.CanvasTexture;
  private dispatchRefreshTimer = 0;
  private radarMesh: THREE.Group | null = null;
  private cellManualOverride: boolean | null = null;
  private activeBannerNotice: string | null = null;
  private characterQuality: CharacterQualityLevel = 'high';

  constructor(
    parent: THREE.Object3D,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly characterPool: CharacterAssetPool,
    private readonly sound?: SoundEffects,
  ) {
    this.root.name = 'MCPD_Headquarters';
    this.staticRoot.name = 'MCPD_StaticShell';
    this.dynamicRoot.name = 'MCPD_AnimatedSystems';
    this.root.add(this.staticRoot, this.dynamicRoot);
    parent.add(this.root);

    this.buildPlazaAndApron();
    this.buildMainBuildingShell();
    this.buildInteriorsGroundFloor();
    this.buildCellBlock();
    this.buildInteriorsUpperFloor();
    this.buildRooftopAndHelipad();
    this.buildSallyPortGarage();
    this.buildLiveDispatchBoards();
    this.populateStationStaff();

    mergeStaticGroupMeshes(this.staticRoot, {
      spatialCellSize: 48,
      trackGeo: this.trackGeo,
    });
  }

  private trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    this.geometries.push(g);
    return g;
  };

  private trackMat = <T extends THREE.Material>(m: T): T => {
    this.materials.push(m);
    return m;
  };

  private trackTex = <T extends THREE.Texture>(t: T): T => {
    this.textures.push(t);
    return t;
  };

  private addBoxMesh(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    castShadow = false,
    receiveShadow = true,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    this.staticRoot.add(mesh);
    return mesh;
  }

  private addCollider(
    id: string,
    cx: number,
    minY: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    blockCamera = true,
    tag = 'building',
  ): void {
    this.collision.addCenteredBox(id, cx, minY, cz, w, h, d, {
      blockCamera,
      tag,
    });
  }

  private buildPlazaAndApron(): void {
    // Granite Civic Plaza & Apron under whole MCPD compound (x: -203..-125, z: 125..181)
    this.addBoxMesh(54, 0.22, 54, -172, 0.11, 154, this.materialLib.plazaTile, false, true);
    this.addCollider('mcpd-plaza-pad', -172, 0, 154, 54, 0.22, 54, false, 'sidewalk');

    // East Asphalt Sally-Port Driveway Apron connecting to Inner South Ring (z=118) and Inner West Ring (x=-118)
    this.addBoxMesh(22, 0.14, 58, -135.5, 0.07, 152, this.materialLib.asphalt, false, true);
    this.addBoxMesh(20, 0.14, 14, -135.5, 0.07, 121, this.materialLib.asphalt, false, true);
    this.addCollider('mcpd-drive-apron', -135.5, 0, 152, 22, 0.14, 58, false, 'road');

    // Glowing cobalt driveway guide lines
    const laneGlow = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.9,
        roughness: 0.3,
      }),
    );
    this.glowMats.push(laneGlow);
    for (const bx of [-139.0, -132.5]) {
      this.addBoxMesh(0.2, 0.03, 52, bx, 0.15, 151, laneGlow, false, false);
    }

    // Main Entrance Sidewalk Steps (North entrance x=-164, z=135.5..138)
    this.addBoxMesh(14, 0.11, 2.5, -164, 0.055, 134.8, this.materialLib.concreteLight);
    this.addBoxMesh(12, 0.18, 2.2, -164, 0.09, 136.6, this.materialLib.plazaTile);

    // Architectural Security Bollards along Plaza Edge (x: -196..-148, z=127.5, skipping entrance path)
    const bollardGeo = this.trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.95, 10));
    const capGeo = this.trackGeo(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 10));
    for (let bx = -196; bx <= -149; bx += 3.2) {
      if (bx > -168.5 && bx < -159.5) continue; // Keep front plaza walk clear!
      const post = new THREE.Mesh(bollardGeo, this.materialLib.darkSteel);
      post.position.set(bx, 0.62, 127.5);
      post.castShadow = true;
      const cap = new THREE.Mesh(capGeo, laneGlow);
      cap.position.set(bx, 1.12, 127.5);
      this.staticRoot.add(post, cap);
      this.addCollider(`mcpd-bollard-${bx}`, bx, 0.22, 127.5, 0.45, 1.0, 0.45, false, 'prop');
    }

    // Monumental MCPD Precinct 01 Pylon Sign on Plaza NW (-180, 129.5)
    this.addBoxMesh(9.4, 2.9, 0.9, -181, 1.65, 129.5, this.materialLib.scifiNavyPanel, true);
    this.addBoxMesh(9.8, 0.35, 1.1, -181, 3.22, 129.5, laneGlow);
    this.addCollider('mcpd-monument-sign', -181, 0.22, 129.5, 9.6, 3.2, 1.1, false, 'prop');

    const monumentTex = this.trackTex(
      createSignTexture(
        'MERIDIAN CITY POLICE DEPT',
        'PRECINCT 01 HEADQUARTERS · PROTECT & SERVE',
        '#091324',
        '#38bdf8',
        '#38bdf8',
      ),
    );
    const monumentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: monumentTex,
        emissive: 0x38bdf8,
        emissiveMap: monumentTex,
        emissiveIntensity: 0.68,
      }),
    );
    const mFace = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(8.6, 2.1)), monumentMat);
    mFace.position.set(-181, 1.85, 128.98);
    mFace.rotation.y = Math.PI;
    this.staticRoot.add(mFace);

    // Plaza Planters & Benches
    for (const px of [-173, -155]) {
      this.addBoxMesh(4.4, 0.55, 1.6, px, 0.5, 132.5, this.materialLib.concreteMid, true);
      this.addBoxMesh(3.8, 0.14, 1.2, px, 0.82, 132.5, this.materialLib.grass);
      this.addCollider(`mcpd-planter-${px}`, px, 0.22, 132.5, 4.4, 0.85, 1.6, false, 'prop');
    }

    // Exterior Flagpoles beside entrance
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 7.4, 8));
    const flagMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x0f172a, roughness: 0.55 }),
    );
    for (const fx of [-171, -157]) {
      const pole = new THREE.Mesh(poleGeo, this.materialLib.brushedAluminum);
      pole.position.set(fx, 3.9, 134.8);
      const flag = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.7, 1.0, 0.06)), flagMat);
      flag.position.set(fx + 0.9, 6.8, 134.8);
      this.staticRoot.add(pole, flag);
    }
  }

  private buildMainBuildingShell(): void {
    // Main HQ footprint: x in [-198, -146] (W=52m), z in [138, 178] (D=40m)
    const wallMat = this.materialLib.scifiWhitePanel;
    const trimMat = this.materialLib.scifiNavyPanel;
    const darkTrim = this.materialLib.scifiCharcoal;
    const curtainGlass = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        roughness: 0.12,
        metalness: 0.2,
        transmission: 0.45,
        transparent: true,
        opacity: 0.42,
      }),
    );

    const policeBlueGlow = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.1,
        roughness: 0.2,
      }),
    );
    this.glowMats.push(policeBlueGlow);

    // 1. GROUND FLOOR SLAB (top at y = 0.22)
    this.addBoxMesh(52.4, 0.26, 40.4, -172, 0.09, 158, this.materialLib.concreteLight, false, true);
    this.addCollider('mcpd-f1-slab', -172, -0.04, 158, 52.4, 0.26, 40.4, false, 'floor');

    // 2. SECOND FLOOR SLAB (y = 4.65 .. 5.00), leaving open:
    //    - 2-story Lobby Atrium cutout: x in [-173.5, -157], z in [138.5, 149.5]
    //    - Main Atrium Staircase cutout: x in [-156, -147], z in [139.0, 150.5]
    const f2Slabs: [string, number, number, number, number][] = [
      ['mcpd-f2-west', -185.75, 158, 24.5, 40], // x: -198 .. -173.5
      ['mcpd-f2-mid-s', -165.25, 163.75, 16.5, 28.5], // x: -173.5 .. -157, z: 149.5 .. 178
      ['mcpd-f2-east-s', -151.5, 164.25, 11.0, 27.5], // x: -157 .. -146, z: 150.5 .. 178
    ];
    for (const [id, cx, cz, w, d] of f2Slabs) {
      this.addBoxMesh(w, 0.35, d, cx, 4.825, cz, this.materialLib.concreteMid, true, true);
      this.addCollider(id, cx, 4.65, cz, w, 0.35, d, false, 'floor');
    }

    // Mezzanine Glass Balustrade overlooking the 2-Story Atrium (x=-173.5.. -157, z=149.5)
    this.addBoxMesh(16.6, 1.05, 0.14, -165.25, 5.52, 149.5, curtainGlass);
    this.addBoxMesh(16.6, 0.12, 0.22, -165.25, 6.06, 149.5, this.materialLib.brushedAluminum);
    this.addCollider('mcpd-mezz-rail-s', -165.25, 5.0, 149.5, 16.6, 1.1, 0.25, false, 'fence');
    this.addBoxMesh(0.14, 1.05, 11.0, -173.45, 5.52, 144.0, curtainGlass);
    this.addBoxMesh(0.22, 0.12, 11.0, -173.45, 6.06, 144.0, this.materialLib.brushedAluminum);
    this.addCollider('mcpd-mezz-rail-w', -173.45, 5.0, 144.0, 0.25, 1.1, 11.0, false, 'fence');
    this.addBoxMesh(0.14, 1.05, 11.0, -157.0, 5.52, 144.0, curtainGlass);
    this.addCollider('mcpd-mezz-rail-e', -157.0, 5.0, 144.0, 0.25, 1.1, 11.0, false, 'fence');

    // 3. ROOF SLAB (y = 9.45 .. 9.80), leaving cutout for Upper Stairwell (x: -156..-147, z: 168..177)
    const roofSlabs: [string, number, number, number, number][] = [
      ['mcpd-roof-w', -177, 158, 42, 40], // x: -198 .. -156
      ['mcpd-roof-e-n', -151, 153, 10, 30], // x: -156 .. -146, z: 138 .. 168
    ];
    for (const [id, cx, cz, w, d] of roofSlabs) {
      this.addBoxMesh(w, 0.35, d, cx, 9.625, cz, this.materialLib.roofMembrane, true, true);
      this.addCollider(id, cx, 9.45, cz, w, 0.35, d, true, 'roof');
    }

    // 4. EXTERIOR WALLS (height 9.6m from y=0.22 to y=9.82)
    // North Front Facade (z = 138): leave Main Entrance opening at x in [-166.6, -161.4], y: 0.22..3.6
    // West front solid wall + upper facade
    this.addBoxMesh(31.4, 9.6, 0.55, -182.3, 5.0, 138.0, wallMat, true, true);
    this.addCollider('mcpd-ext-n-w', -182.3, 0.22, 138.0, 31.4, 9.6, 0.6, true, 'wall');
    // East front solid wall
    this.addBoxMesh(15.4, 9.6, 0.55, -153.7, 5.0, 138.0, wallMat, true, true);
    this.addCollider('mcpd-ext-n-e', -153.7, 0.22, 138.0, 15.4, 9.6, 0.6, true, 'wall');
    // Lintel / upper glass over North Main Entrance (x: -166.6 .. -161.4, y: 3.6 .. 9.8)
    this.addBoxMesh(5.4, 6.2, 0.5, -164.0, 6.7, 138.0, curtainGlass);
    this.addCollider('mcpd-ext-n-lintel', -164.0, 3.6, 138.0, 5.4, 6.2, 0.55, true, 'wall');

    // Architectural glazing bands on North Front
    this.addBoxMesh(16.0, 7.2, 0.18, -164.0, 5.6, 137.78, curtainGlass);
    for (const wx of [-190, -182, -154]) {
      this.addBoxMesh(5.5, 2.2, 0.16, wx, 7.2, 137.72, curtainGlass);
    }

    // South Rear Wall (z = 178): solid 52m wall
    this.addBoxMesh(52.0, 9.6, 0.55, -172.0, 5.0, 178.0, wallMat, true, true);
    this.addCollider('mcpd-ext-s', -172.0, 0.22, 178.0, 52.0, 9.6, 0.6, true, 'wall');

    // West Exterior Wall (x = -198): solid 40m wall with upper detective windows
    this.addBoxMesh(0.55, 9.6, 40.0, -198.0, 5.0, 158.0, wallMat, true, true);
    this.addCollider('mcpd-ext-w', -198.0, 0.22, 158.0, 0.6, 9.6, 40.0, true, 'wall');
    for (const wz of [146, 158, 170]) {
      this.addBoxMesh(0.16, 2.4, 7.5, -198.26, 7.2, wz, curtainGlass);
    }

    // East Partition Wall bordering Sally Port Garage (x = -146, z: 138..178)
    // Leave open Booking-to-Garage corridor door at z in [156.2, 159.8], y: 0.22..3.2
    this.addBoxMesh(0.55, 9.6, 18.2, -146.0, 5.0, 147.1, wallMat, true, true);
    this.addCollider('mcpd-ext-e-n', -146.0, 0.22, 147.1, 0.6, 9.6, 18.2, true, 'wall');
    this.addBoxMesh(0.55, 9.6, 18.2, -146.0, 5.0, 168.9, wallMat, true, true);
    this.addCollider('mcpd-ext-e-s', -146.0, 0.22, 168.9, 0.6, 9.6, 18.2, true, 'wall');
    this.addBoxMesh(0.55, 6.6, 3.8, -146.0, 6.5, 158.0, wallMat, true, true);
    this.addCollider('mcpd-ext-e-lintel', -146.0, 3.2, 158.0, 0.6, 3.8, 6.6, true, 'wall');

    // Cantilevered Portico Canopy & Glowing Illuminated MCPD Facade Marquee
    this.addBoxMesh(12.5, 0.48, 4.6, -164.0, 4.05, 135.7, trimMat, true);
    this.addBoxMesh(12.8, 0.18, 4.8, -164.0, 4.32, 135.7, policeBlueGlow);
    this.addCollider('mcpd-portico', -164.0, 3.8, 135.7, 12.6, 0.55, 4.6, true, 'building');
    for (const px of [-169.4, -158.6]) {
      this.addBoxMesh(0.42, 3.8, 0.42, px, 2.0, 133.9, darkTrim, true);
      this.addCollider(`mcpd-portico-col-${px}`, px, 0.22, 133.9, 0.5, 3.8, 0.5, false, 'pillar');
    }

    // Blue neon police cornice ribbon wrapped around top edge
    this.addBoxMesh(52.6, 0.35, 0.25, -172.0, 9.65, 137.7, policeBlueGlow);
    this.addBoxMesh(52.6, 0.35, 0.25, -172.0, 9.65, 178.3, policeBlueGlow);
    this.addBoxMesh(0.25, 0.35, 40.6, -198.3, 9.65, 158.0, policeBlueGlow);
    this.addBoxMesh(0.25, 0.35, 40.6, -145.7, 9.65, 158.0, policeBlueGlow);

    // Big Illuminated Building Header Sign (facing North above Portico!)
    const facadeTex = this.trackTex(
      createSignTexture(
        'MERIDIAN CITY POLICE DEPARTMENT',
        'PRECINCT 01  ·  CENTRAL OPERATIONS & DETENTION',
        '#071226',
        '#38bdf8',
        '#00f0ff',
      ),
    );
    const facadeSignMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: facadeTex,
        emissive: 0x38bdf8,
        emissiveMap: facadeTex,
        emissiveIntensity: 0.78,
      }),
    );
    const signBack = this.addBoxMesh(22.5, 2.8, 0.4, -172.0, 8.2, 137.55, darkTrim);
    void signBack;
    const signFace = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(21.8, 2.4)), facadeSignMat);
    signFace.position.set(-172.0, 8.2, 137.33);
    signFace.rotation.y = Math.PI;
    this.staticRoot.add(signFace);

    // Automatic Sliding Glass Doors: Main Front Entrance (-164, 138) & Garage Security Door (-146, 158)
    this.createAutoSlidingDoor('mcpd-door-main', -164.0, 0.22, 138.0, 'x', 2.4, 3.2, curtainGlass);
    this.createAutoSlidingDoor(
      'mcpd-door-sally',
      -146.0,
      0.22,
      158.0,
      'z',
      1.7,
      2.9,
      this.materialLib.brushedAluminum,
    );
  }

  private createAutoSlidingDoor(
    id: string,
    x: number,
    y: number,
    z: number,
    axis: 'x' | 'z',
    leafWidth: number,
    height: number,
    mat: THREE.Material,
  ): void {
    const geo =
      axis === 'x'
        ? this.trackGeo(new THREE.BoxGeometry(leafWidth, height, 0.14))
        : this.trackGeo(new THREE.BoxGeometry(0.14, height, leafWidth));

    const leftLeaf = new THREE.Mesh(geo, mat);
    const rightLeaf = new THREE.Mesh(geo, mat);
    const half = leafWidth * 0.5;
    if (axis === 'x') {
      leftLeaf.position.set(x - half, y + height * 0.5, z);
      rightLeaf.position.set(x + half, y + height * 0.5, z);
    } else {
      leftLeaf.position.set(x, y + height * 0.5, z - half);
      rightLeaf.position.set(x, y + height * 0.5, z + half);
    }
    this.dynamicRoot.add(leftLeaf, rightLeaf);

    const colliderId = `col-${id}`;
    this.addCollider(
      colliderId,
      x,
      y,
      z,
      axis === 'x' ? leafWidth * 2 : 0.36,
      height,
      axis === 'z' ? leafWidth * 2 : 0.36,
      false,
      'door',
    );

    this.slidingDoors.push({
      id,
      x,
      y,
      z,
      axis,
      leftLeaf,
      rightLeaf,
      baseOffset: half,
      slideDist: leafWidth * 0.9,
      colliderId,
      openProgress: 0,
      holdTimer: 0,
    });
  }

  private buildInteriorsGroundFloor(): void {
    const partMat = this.materialLib.concreteMid;
    const navyMat = this.materialLib.scifiNavyPanel;
    const glassMat = this.materialLib.glassStorefront;

    // Ground Floor Interior Ceiling Lights (pooled warm/cool civic fixtures)
    for (const [lx, lz] of [
      [-164, 144],
      [-167, 158],
      [-186, 158],
      [-152, 160],
    ]) {
      this.interiorLightAnchors.push({ x: lx, y: 4.3, z: lz, color: 0xdbeafe, distance: 26 });
    }

    // 1. LOBBY RECEPTION COUNTER (x=-164, z=146.5) + Metal Detectors (z=141.5)
    this.addBoxMesh(8.4, 1.15, 1.3, -164.0, 0.8, 146.5, navyMat, true);
    this.addBoxMesh(8.6, 0.12, 1.5, -164.0, 1.42, 146.5, this.materialLib.concreteLight);
    // Bulletproof reception glazing with center pass-through gap
    this.addBoxMesh(3.2, 1.25, 0.1, -166.4, 2.1, 146.5, glassMat);
    this.addBoxMesh(3.2, 1.25, 0.1, -161.6, 2.1, 146.5, glassMat);
    this.addCollider('mcpd-lobby-counter', -164.0, 0.22, 146.5, 8.6, 2.4, 1.5, false, 'prop');

    // Lobby Security Metal Detector Archways
    const greenLed = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.4 }),
    );
    this.glowMats.push(greenLed);
    for (const ax of [-166.2, -161.8]) {
      this.addBoxMesh(0.24, 2.4, 0.55, ax - 0.85, 1.42, 141.5, this.materialLib.scifiWhitePanel);
      this.addBoxMesh(0.24, 2.4, 0.55, ax + 0.85, 1.42, 141.5, this.materialLib.scifiWhitePanel);
      this.addBoxMesh(1.94, 0.28, 0.6, ax, 2.66, 141.5, navyMat);
      this.addBoxMesh(1.4, 0.08, 0.62, ax, 2.7, 141.5, greenLed);
    }

    // Waiting Benches in West Lobby
    for (const bz of [142.5, 145.5]) {
      this.addBoxMesh(3.4, 0.45, 0.75, -172.0, 0.45, bz, this.materialLib.woodBench, true);
      this.addCollider(`mcpd-wait-bench-${bz}`, -172.0, 0.22, bz, 3.4, 0.65, 0.75, false, 'prop');
    }

    // Lobby Reception Header Sign
    const deskTex = this.trackTex(
      createSignTexture('MCPD PUBLIC RECEPTION & REPORTS', 'CHECK-IN · LOST PROPERTY · BAIL', '#0b1526', '#38bdf8', '#00f0ff', 512, 128),
    );
    const deskMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: deskTex, emissive: 0x38bdf8, emissiveMap: deskTex, emissiveIntensity: 0.6 }),
    );
    const deskSign = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(6.8, 1.2)), deskMat);
    deskSign.position.set(-164.0, 3.3, 146.5);
    deskSign.rotation.y = Math.PI;
    this.staticRoot.add(deskSign);

    // 2. INTERIOR PARTITION WALLS (Ground Floor)
    // Lobby -> Booking partition at z = 150.5 (open arch x in [-166.5, -161.5] + x in [-158..-155] stairs access)
    this.addBoxMesh(7.5, 4.4, 0.35, -172.25, 2.42, 150.5, partMat, true);
    this.addCollider('mcpd-part-lobby-w', -172.25, 0.22, 150.5, 7.5, 4.4, 0.4, false, 'wall');
    this.addBoxMesh(4.0, 4.4, 0.35, -159.5, 2.42, 150.5, partMat, true);
    this.addCollider('mcpd-part-lobby-e', -159.5, 0.22, 150.5, 4.0, 4.4, 0.4, false, 'wall');

    // Central Wing / East Dispatch Wing partition at x = -157.5, z: 150.5..178 (open doorway z: 156..160)
    this.addBoxMesh(0.35, 4.4, 5.5, -157.5, 2.42, 153.25, partMat, true);
    this.addCollider('mcpd-part-disp-n', -157.5, 0.22, 153.25, 0.4, 4.4, 5.5, false, 'wall');
    this.addBoxMesh(0.35, 4.4, 18.0, -157.5, 2.42, 169.0, partMat, true);
    this.addCollider('mcpd-part-disp-s', -157.5, 0.22, 169.0, 0.4, 4.4, 18.0, false, 'wall');

    // Booking / Armory partition at z = 164.0 (x: -176..-157.5, open vault doorway x: -168..-164)
    this.addBoxMesh(8.0, 4.4, 0.35, -172.0, 2.42, 164.0, partMat, true);
    this.addCollider('mcpd-part-arm-w', -172.0, 0.22, 164.0, 8.0, 4.4, 0.4, false, 'wall');
    this.addBoxMesh(6.5, 4.4, 0.35, -160.75, 2.42, 164.0, partMat, true);
    this.addCollider('mcpd-part-arm-e', -160.75, 0.22, 164.0, 6.5, 4.4, 0.4, false, 'wall');

    // 3. BOOKING & MUGSHOT STATION (x: -175..-159, z: 151..164)
    const mugTex = this.trackTex(createMugshotBackdropTexture());
    const mugMat = this.trackMat(new THREE.MeshStandardMaterial({ map: mugTex, roughness: 0.45 }));
    const mugWall = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(3.2, 2.8)), mugMat);
    mugWall.position.set(-161.2, 1.85, 163.75);
    mugWall.rotation.y = Math.PI;
    this.staticRoot.add(mugWall);
    // Booking desk
    this.addBoxMesh(4.6, 1.05, 1.1, -168.5, 0.74, 155.5, navyMat, true);
    this.addBoxMesh(0.65, 0.42, 0.4, -168.5, 1.48, 155.5, this.materialLib.neonCyan);
    this.addCollider('mcpd-booking-desk', -168.5, 0.22, 155.5, 4.6, 1.2, 1.1, false, 'prop');

    // 4. ARMORY & EVIDENCE LOCKER (x: -175..-159, z: 164.5..177.5)
    for (const ax of [-173.2, -160.2]) {
      for (const az of [168, 173]) {
        this.addBoxMesh(1.4, 2.3, 3.6, ax, 1.37, az, this.materialLib.darkSteel, true);
        this.addCollider(`mcpd-armory-rack-${ax}-${az}`, ax, 0.22, az, 1.4, 2.3, 3.6, false, 'prop');
      }
    }
    this.addBoxMesh(2.2, 1.0, 2.2, -166.5, 0.72, 172.0, this.materialLib.scifiCharcoal, true);
    this.addBoxMesh(1.0, 0.75, 1.0, -166.5, 1.6, 172.0, this.materialLib.hydrantRed);
    this.addCollider('mcpd-evidence-table', -166.5, 0.22, 172.0, 2.2, 1.8, 2.2, false, 'prop');

    // 5. 911 DISPATCH COMMAND CONSOLES (x: -156..-147, z: 155..175)
    for (const [cx, cz] of [
      [-152.5, 160.5],
      [-152.5, 166.5],
      [-149.2, 163.5],
    ]) {
      this.addBoxMesh(2.4, 0.92, 1.0, cx, 0.68, cz, navyMat, true);
      this.addBoxMesh(1.8, 0.55, 0.1, cx, 1.42, cz + 0.35, this.materialLib.neonCyan);
      this.addCollider(`mcpd-disp-desk-${cx}-${cz}`, cx, 0.22, cz, 2.4, 1.4, 1.0, false, 'prop');
    }

    // 6. GRAND ATRIUM STAIRCASE (Ground y=0.22 -> Floor 2 y=5.0, x in [-156, -147], z in [138.6, 149.5])
    // Flight 1 (x = -153.8, width 3.0m, rises North from z=149.5 y=0.22 to z=141.5 y=2.6)
    const steps1 = 10;
    for (let s = 0; s < steps1; s++) {
      const t = (s + 0.5) / steps1;
      const sy = THREE.MathUtils.lerp(0.22, 2.6, t);
      const sz = THREE.MathUtils.lerp(149.5, 141.5, t);
      this.addBoxMesh(3.0, 0.26, 0.88, -153.8, sy - 0.13, sz, this.materialLib.concreteMid, true);
      this.addCollider(`mcpd-stair1-${s}`, -153.8, sy - 0.26, sz, 3.0, 0.28, 0.9, false, 'ramp');
    }
    // Mid-landing at y = 2.6 (z: 138.5..141.5, x: -155.8..-147.0)
    this.addBoxMesh(8.8, 0.3, 3.0, -151.4, 2.45, 140.0, this.materialLib.concreteMid, true);
    this.addCollider('mcpd-stair-mid', -151.4, 2.3, 140.0, 8.8, 0.3, 3.0, false, 'floor');
    // Flight 2 (x = -149.0, width 3.0m, rises South from z=141.5 y=2.6 to z=149.5 y=5.0)
    for (let s = 0; s < steps1; s++) {
      const t = (s + 0.5) / steps1;
      const sy = THREE.MathUtils.lerp(2.6, 5.0, t);
      const sz = THREE.MathUtils.lerp(141.5, 149.5, t);
      this.addBoxMesh(3.0, 0.26, 0.88, -149.0, sy - 0.13, sz, this.materialLib.concreteMid, true);
      this.addCollider(`mcpd-stair2-${s}`, -149.0, sy - 0.26, sz, 3.0, 0.28, 0.9, false, 'ramp');
    }
  }

  private buildCellBlock(): void {
    // Cell Block A: x in [-197.7, -176.0], z in [138.5, 177.5]
    // Security Wall along x = -176.0 with automatic door at z = 158 (z: 156..160 open!)
    this.addBoxMesh(0.4, 4.4, 17.5, -176.0, 2.42, 147.25, this.materialLib.concreteMid, true);
    this.addCollider('mcpd-cellblock-wall-n', -176.0, 0.22, 147.25, 0.45, 4.4, 17.5, false, 'wall');
    this.addBoxMesh(0.4, 4.4, 17.5, -176.0, 2.42, 168.75, this.materialLib.concreteMid, true);
    this.addCollider('mcpd-cellblock-wall-s', -176.0, 0.22, 168.75, 0.45, 4.4, 17.5, false, 'wall');
    this.addBoxMesh(0.4, 1.4, 4.2, -176.0, 3.92, 158.0, this.materialLib.concreteMid);

    this.createAutoSlidingDoor(
      'mcpd-door-cellblock',
      -176.0,
      0.22,
      158.0,
      'z',
      1.85,
      3.0,
      this.materialLib.darkSteel,
    );

    // Cell Block Guard Console at (-180.5, 0.22, 143.0)
    this.addBoxMesh(1.4, 1.1, 2.4, -180.5, 0.77, 143.0, this.materialLib.scifiNavyPanel, true);
    this.addBoxMesh(0.15, 0.65, 1.4, -180.5, 1.62, 143.0, this.materialLib.neonCyan);
    this.addCollider('mcpd-cell-console', -180.5, 0.22, 143.0, 1.4, 1.6, 2.4, false, 'prop');

    // 5 Individual Detention Cells along West Wall (x: -197.6 .. -190.5)
    const cellZs = [142.5, 150.0, 157.5, 165.0, 172.5];
    const barGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 3.1, 6));
    const doorBarGeo = this.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.85, 6));

    // Side concrete dividers between cells
    for (let d = 0; d <= cellZs.length; d++) {
      const divZ = d === 0 ? 138.8 : d === cellZs.length ? 176.2 : (cellZs[d - 1] + cellZs[d]) * 0.5;
      this.addBoxMesh(7.2, 4.3, 0.28, -194.1, 2.37, divZ, this.materialLib.concreteMid, true);
      this.addCollider(`mcpd-cell-div-${d}`, -194.1, 0.22, divZ, 7.2, 4.3, 0.3, false, 'wall');
    }

    cellZs.forEach((cz, idx) => {
      const cellId = `CELL-0${idx + 1}`;

      // Fixed front bar screen (south half of cell front, z: cz+0.4..cz+3.6) + header beam
      this.addBoxMesh(0.28, 1.25, 7.2, -190.5, 4.0, cz, this.materialLib.concreteMid);
      this.addBoxMesh(0.26, 0.14, 3.4, -190.5, 0.29, cz + 1.9, this.materialLib.darkSteel);
      for (let bz = cz + 0.65; bz <= cz + 3.4; bz += 0.36) {
        const bar = new THREE.Mesh(barGeo, this.materialLib.darkSteel);
        bar.position.set(-190.5, 1.85, bz);
        this.staticRoot.add(bar);
      }
      this.addCollider(`mcpd-cell-fixed-${idx}`, -190.5, 0.22, cz + 1.95, 0.32, 3.3, 3.4, false, 'fence');

      // Cell furniture: Bunk + Stainless Toilet/Sink
      this.addBoxMesh(1.1, 0.5, 2.2, -196.7, 0.47, cz - 1.6, this.materialLib.darkSteel);
      this.addBoxMesh(0.95, 0.14, 2.0, -196.7, 0.78, cz - 1.6, this.materialLib.concreteLight);
      this.addBoxMesh(0.55, 0.7, 0.7, -196.8, 0.57, cz + 2.1, this.materialLib.brushedAluminum);
      this.addCollider(`mcpd-cell-bunk-${idx}`, -196.7, 0.22, cz - 1.6, 1.15, 0.85, 2.25, false, 'prop');

      // Overhead cell status beacon
      const statusMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x22c55e,
          emissiveIntensity: 1.25,
        }),
      );
      const beacon = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 0.18, 0.7)), statusMat);
      beacon.position.set(-190.3, 3.55, cz - 1.4);
      this.dynamicRoot.add(beacon);

      // Motorized Sliding Cell Gate (north opening z: cz-3.2..cz-0.2)
      const gateGroup = new THREE.Group();
      gateGroup.position.set(-190.5, 0.22, cz - 1.65);
      const frameTop = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.12, 0.12, 2.85)),
        this.materialLib.darkSteel,
      );
      frameTop.position.y = 2.95;
      const frameBot = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.12, 0.12, 2.85)),
        this.materialLib.darkSteel,
      );
      frameBot.position.y = 0.08;
      gateGroup.add(frameTop, frameBot);
      for (let gb = -1.2; gb <= 1.21; gb += 0.34) {
        const gbar = new THREE.Mesh(doorBarGeo, this.materialLib.brushedAluminum);
        gbar.position.set(0, 1.5, gb);
        gateGroup.add(gbar);
      }
      this.dynamicRoot.add(gateGroup);

      const gateColliderId = `mcpd-cell-gate-col-${idx}`;
      this.addCollider(gateColliderId, -190.5, 0.22, cz - 1.65, 0.28, 3.2, 2.95, false, 'door');

      this.cells.push({
        id: cellId,
        index: idx,
        centerX: -194.1,
        centerZ: cz,
        gateX: -190.5,
        gateZ: cz - 1.65,
        bunkX: -195.0,
        bunkZ: cz - 0.5,
        floorY: 0.22,
        gateMesh: gateGroup,
        gateColliderId,
        statusMat,
        openProgress: 0,
        autoHoldTimer: 0,
        manualLocked: false,
        occupied: false,
        occupantLabel: 'VACANT',
      });
    });
  }

  private buildInteriorsUpperFloor(): void {
    const partMat = this.materialLib.concreteMid;
    const navyMat = this.materialLib.scifiNavyPanel;
    const glassMat = this.materialLib.glassStorefront;

    for (const [lx, lz] of [
      [-185, 144],
      [-182, 165],
      [-155, 164],
    ]) {
      this.interiorLightAnchors.push({ x: lx, y: 9.0, z: lz, color: 0xe0f2fe, distance: 24 });
    }

    // 1. ROLL-CALL BRIEFING AUDITORIUM (NW Floor 2: x: -197..-174, z: 139..151)
    // Open entrance on South side (z=151, x: -183..-179)
    this.addBoxMesh(12.5, 4.2, 0.28, -191.2, 7.1, 151.0, partMat, true);
    this.addCollider('mcpd-f2-brief-s1', -191.2, 5.0, 151.0, 12.5, 4.2, 0.3, false, 'wall');
    this.addBoxMesh(5.5, 4.2, 0.28, -176.8, 7.1, 151.0, partMat, true);
    this.addCollider('mcpd-f2-brief-s2', -176.8, 5.0, 151.0, 5.5, 4.2, 0.3, false, 'wall');

    // Captain's Lectern + Giant Briefing Screen
    this.addBoxMesh(1.4, 1.15, 0.9, -193.8, 5.58, 144.8, this.materialLib.woodBench);
    this.addBoxMesh(0.2, 2.3, 5.6, -197.1, 7.1, 144.8, navyMat);
    this.addBoxMesh(0.12, 2.0, 5.2, -196.95, 7.1, 144.8, this.materialLib.neonCyan);
    for (const bx of [-188.5, -184.5, -180.5]) {
      this.addBoxMesh(0.85, 0.52, 6.2, bx, 5.26, 144.8, navyMat);
      this.addCollider(`mcpd-brief-bench-${bx}`, bx, 5.0, 144.8, 0.85, 0.7, 6.2, false, 'prop');
    }

    // 2. DETECTIVE SQUAD BULLPEN (SW Floor 2: x: -197..-163, z: 152..177)
    const deskPositions: [number, number][] = [
      [-190, 160],
      [-182, 160],
      [-190, 170],
      [-182, 170],
      [-172, 160],
      [-172, 170],
    ];
    for (const [dx, dz] of deskPositions) {
      this.addBoxMesh(2.2, 0.78, 1.1, dx, 5.39, dz, this.materialLib.woodBench, true);
      this.addBoxMesh(0.65, 0.42, 0.08, dx - 0.35, 6.02, dz, this.materialLib.neonCyan);
      this.addBoxMesh(0.65, 0.42, 0.08, dx + 0.35, 6.02, dz, this.materialLib.neonCyan);
      this.addCollider(`mcpd-det-desk-${dx}-${dz}`, dx, 5.0, dz, 2.2, 1.1, 1.1, false, 'prop');
    }

    // Red-String Murder & Five Investigation Case Board on South Wall
    const evTex = this.trackTex(createEvidenceBoardTexture());
    const evMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: evTex, emissive: 0x1e293b, emissiveIntensity: 0.25 }),
    );
    const evBoard = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(5.6, 2.6)), evMat);
    evBoard.position.set(-182.0, 7.1, 177.55);
    evBoard.rotation.y = Math.PI;
    this.staticRoot.add(evBoard);

    // 3. INTERROGATION ROOMS 1 & 2 (x: -162..-147, z: 152..165) + Observation Window
    this.addBoxMesh(0.26, 4.2, 13.0, -162.5, 7.1, 158.5, partMat, true);
    this.addBoxMesh(0.18, 1.6, 4.2, -162.5, 7.0, 156.0, glassMat); // Two-way mirror glass
    this.addCollider('mcpd-f2-interr-w1', -162.5, 5.0, 156.5, 0.3, 4.2, 8.5, false, 'wall');
    // Divider between Room 1 & 2
    this.addBoxMesh(15.5, 4.2, 0.26, -154.5, 7.1, 158.8, partMat, true);
    this.addCollider('mcpd-f2-interr-mid', -154.5, 5.0, 158.8, 15.5, 4.2, 0.3, false, 'wall');
    // Steel Interrogation tables
    for (const tz of [155.4, 162.0]) {
      this.addBoxMesh(1.8, 0.76, 1.2, -156.5, 5.38, tz, this.materialLib.brushedAluminum);
      this.addCollider(`mcpd-interr-tbl-${tz}`, -156.5, 5.0, tz, 1.8, 0.9, 1.2, false, 'prop');
    }

    // 4. CHIEF OF POLICE EXECUTIVE OFFICE (SE Floor 2: x: -162..-147, z: 165.5..177)
    this.addBoxMesh(12.0, 4.2, 0.28, -156.5, 7.1, 165.5, partMat, true);
    this.addCollider('mcpd-f2-chief-n', -156.5, 5.0, 165.5, 12.0, 4.2, 0.3, false, 'wall');
    this.addBoxMesh(2.8, 0.82, 1.3, -156.5, 5.41, 173.5, this.materialLib.woodBench, true);
    this.addBoxMesh(0.7, 0.42, 0.1, -156.5, 6.02, 173.2, this.materialLib.neonCyan);
    this.addCollider('mcpd-chief-desk', -156.5, 5.0, 173.5, 2.8, 1.1, 1.3, false, 'prop');

    // 5. ROOF ACCESS STAIRCASE (Floor 2 y=5.0 -> Roof y=9.8, x: -155.5..-147, z: 168..177)
    const rSteps = 12;
    for (let s = 0; s < rSteps; s++) {
      const t = (s + 0.5) / rSteps;
      const sy = THREE.MathUtils.lerp(5.0, 9.8, t);
      const sz = THREE.MathUtils.lerp(168.5, 176.8, t);
      this.addBoxMesh(2.8, 0.26, 0.82, -148.8, sy - 0.13, sz, this.materialLib.concreteMid, true);
      this.addCollider(`mcpd-rstair-${s}`, -148.8, sy - 0.26, sz, 2.8, 0.28, 0.85, false, 'ramp');
    }
  }

  private buildRooftopAndHelipad(): void {
    const ry = MCPD_STATION_LAYOUT.roofY;
    const paraMat = this.materialLib.scifiNavyPanel;

    // Parapets around outer roof perimeter
    this.addBoxMesh(52.4, 1.05, 0.45, -172.0, ry + 0.52, 138.0, paraMat, true);
    this.addBoxMesh(52.4, 1.05, 0.45, -172.0, ry + 0.52, 178.0, paraMat, true);
    this.addBoxMesh(0.45, 1.05, 40.0, -198.0, ry + 0.52, 158.0, paraMat, true);
    this.addBoxMesh(0.45, 1.05, 40.0, -146.0, ry + 0.52, 158.0, paraMat, true);
    this.addCollider('mcpd-para-n', -172.0, ry, 138.0, 52.4, 1.1, 0.5, false, 'fence');
    this.addCollider('mcpd-para-s', -172.0, ry, 178.0, 52.4, 1.1, 0.5, false, 'fence');
    this.addCollider('mcpd-para-w', -198.0, ry, 158.0, 0.5, 1.1, 40.0, false, 'fence');
    this.addCollider('mcpd-para-e', -146.0, ry, 158.0, 0.5, 1.1, 40.0, false, 'fence');

    // Stairwell Penthouse Housing with Open North Exit Door (x: -152..-147, z: 168..177.5)
    this.addBoxMesh(0.35, 3.2, 9.5, -152.2, ry + 1.6, 172.8, this.materialLib.scifiWhitePanel, true);
    this.addBoxMesh(5.8, 0.3, 9.6, -149.3, ry + 3.2, 172.8, this.materialLib.concreteDark, true);
    this.addCollider('mcpd-pent-w', -152.2, ry, 172.8, 0.4, 3.2, 9.5, false, 'wall');
    this.addCollider('mcpd-pent-roof', -149.3, ry + 3.05, 172.8, 5.8, 0.35, 9.6, false, 'roof');

    // Rooftop HVAC Units & Comms Radar Mast
    for (const [hx, hz] of [
      [-192, 144],
      [-192, 170],
    ]) {
      this.addBoxMesh(4.4, 2.0, 3.2, hx, ry + 1.0, hz, this.materialLib.brushedAluminum, true);
      this.addCollider(`mcpd-hvac-${hx}-${hz}`, hx, ry, hz, 4.4, 2.0, 3.2, false, 'prop');
    }

    // Animated Radar Dish Tower on SW Roof
    this.addBoxMesh(1.4, 5.5, 1.4, -193.0, ry + 2.75, 157.5, this.materialLib.darkSteel, true);
    const radar = new THREE.Group();
    radar.position.set(-193.0, ry + 6.0, 157.5);
    const dishBar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.2, 0.45, 0.35)),
      this.materialLib.neonCyan,
    );
    radar.add(dishBar);
    this.dynamicRoot.add(radar);
    this.radarMesh = radar;

    // MCPD ROOFTOP HELIPAD (-174, 9.86, 156)
    const pad = MCPD_STATION_LAYOUT.helipad;
    const padDisc = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(pad.radius, pad.radius + 0.35, 0.14, 32)),
      this.materialLib.scifiCharcoal,
    );
    padDisc.position.set(pad.x, pad.y - 0.02, pad.z);
    padDisc.receiveShadow = true;
    this.staticRoot.add(padDisc);

    // Bold glowing "H" + perimeter ring
    const padMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.35,
      }),
    );
    this.glowMats.push(padMat);
    const ring = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(pad.radius - 0.7, 0.18, 6, 32)), padMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(pad.x, pad.y + 0.06, pad.z);
    this.staticRoot.add(ring);

    this.addBoxMesh(0.85, 0.06, 5.4, pad.x - 1.9, pad.y + 0.06, pad.z, padMat, false, false);
    this.addBoxMesh(0.85, 0.06, 5.4, pad.x + 1.9, pad.y + 0.06, pad.z, padMat, false, false);
    this.addBoxMesh(3.8, 0.06, 0.85, pad.x, pad.y + 0.06, pad.z, padMat, false, false);

    // 8 animated perimeter landing strobes
    const bulbGeo = this.trackGeo(new THREE.SphereGeometry(0.22, 8, 6));
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const bMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0x38bdf8 : 0xfacc15,
          emissive: i % 2 === 0 ? 0x38bdf8 : 0xfacc15,
          emissiveIntensity: 1.4,
        }),
      );
      this.helipadLights.push(bMat);
      const bulb = new THREE.Mesh(bulbGeo, bMat);
      bulb.position.set(
        pad.x + Math.cos(ang) * (pad.radius - 0.35),
        pad.y + 0.16,
        pad.z + Math.sin(ang) * (pad.radius - 0.35),
      );
      this.dynamicRoot.add(bulb);
    }
  }

  private buildSallyPortGarage(): void {
    // Attached Patrol Garage / Sally Port: x in [-146, -126], z in [134, 178], roof y=6.0
    const wallMat = this.materialLib.scifiCharcoal;
    const trimMat = this.materialLib.scifiNavyPanel;

    // Garage Roof Slab
    this.addBoxMesh(20.6, 0.45, 44.6, -136.0, 6.15, 156.0, trimMat, true, true);
    this.addCollider('mcpd-garage-roof', -136.0, 5.92, 156.0, 20.6, 0.48, 44.6, true, 'roof');

    // East Garage Wall (x = -126.0, z: 134..178) leaving a side personnel entry door at z: 156..159
    this.addBoxMesh(0.55, 6.0, 22.0, -126.0, 3.1, 145.0, wallMat, true);
    this.addCollider('mcpd-gar-e-n', -126.0, 0.14, 145.0, 0.6, 6.0, 22.0, true, 'wall');
    this.addBoxMesh(0.55, 6.0, 19.0, -126.0, 3.1, 168.5, wallMat, true);
    this.addCollider('mcpd-gar-e-s', -126.0, 0.14, 168.5, 0.6, 6.0, 19.0, true, 'wall');
    this.addBoxMesh(0.55, 3.0, 3.2, -126.0, 4.6, 157.5, wallMat);

    // North & South Portals (x in [-141.5, -130.5] clear 11m vehicle bay opening!)
    for (const [pz, tag] of [
      [134.0, 'n'],
      [178.0, 's'],
    ] as [number, string][]) {
      this.addBoxMesh(4.5, 6.0, 0.55, -143.75, 3.1, pz, wallMat, true);
      this.addCollider(`mcpd-gar-${tag}-wl`, -143.75, 0.14, pz, 4.5, 6.0, 0.6, true, 'wall');
      this.addBoxMesh(4.5, 6.0, 0.55, -128.25, 3.1, pz, wallMat, true);
      this.addCollider(`mcpd-gar-${tag}-wr`, -128.25, 0.14, pz, 4.5, 6.0, 0.6, true, 'wall');
      this.addBoxMesh(11.2, 1.8, 0.55, -136.0, 5.2, pz, trimMat, true);
      this.addCollider(`mcpd-gar-${tag}-hdr`, -136.0, 4.3, pz, 11.2, 1.8, 0.6, false, 'wall');

      // Animated Motorized Roll-Up Garage Shutter Door (11m x 4.1m)
      const doorGroup = new THREE.Group();
      doorGroup.position.set(-136.0, 2.2, pz);
      const shutterMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.4,
          metalness: 0.55,
        }),
      );
      const slat = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(10.8, 4.1, 0.22)), shutterMat);
      const stripe = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(10.85, 0.32, 0.26)),
        this.materialLib.neonCyan,
      );
      stripe.position.y = -0.8;
      doorGroup.add(slat, stripe);
      this.dynamicRoot.add(doorGroup);

      const colId = `mcpd-gar-door-col-${tag}`;
      this.addCollider(colId, -136.0, 0.14, pz, 10.9, 4.15, 0.32, false, 'door');
      this.garageDoors.push({
        id: `mcpd-gar-door-${tag}`,
        x: -136.0,
        y: 2.2,
        z: pz,
        panel: doorGroup,
        colliderId: colId,
        openProgress: 0,
        holdTimer: 0,
      });
    }

    // Garage Sign above North Roll-Up Portal
    const garTex = this.trackTex(
      createSignTexture('MCPD SALLY PORT & MOTOR POOL', 'PATROL BAYS 01–03 · PRISONER INTAKE', '#0b1526', '#facc15', '#38bdf8', 512, 128),
    );
    const garSignMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: garTex, emissive: 0x38bdf8, emissiveMap: garTex, emissiveIntensity: 0.58 }),
    );
    const garSign = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(9.6, 1.35)), garSignMat);
    garSign.position.set(-136.0, 5.2, 133.68);
    garSign.rotation.y = Math.PI;
    this.staticRoot.add(garSign);

    // Interior Sally Port Tool Chests & Bay Strip Lights
    for (const tz of [144, 156, 168]) {
      this.addBoxMesh(1.1, 1.2, 2.2, -127.0, 0.74, tz, this.materialLib.hydrantRed, true);
      this.addCollider(`mcpd-gar-tool-${tz}`, -127.0, 0.14, tz, 1.1, 1.2, 2.2, false, 'prop');
    }
    this.interiorLightAnchors.push({ x: -136.0, y: 5.3, z: 156.0, color: 0xe0f2fe, distance: 28 });
  }

  private buildLiveDispatchBoards(): void {
    this.dispatchCanvas = document.createElement('canvas');
    this.dispatchCanvas.width = 512;
    this.dispatchCanvas.height = 256;
    this.dispatchCtx = this.dispatchCanvas.getContext('2d')!;
    drawDispatchWall(this.dispatchCtx, {
      activePolice: 2,
      activeCrimes: 0,
      arrestsTotal: 0,
      inmatesCount: 2,
      wantedLevel: 0,
      cruiserCoords: [],
      crimeCoords: [],
    });

    this.dispatchTex = this.trackTex(new THREE.CanvasTexture(this.dispatchCanvas));
    this.dispatchTex.colorSpace = THREE.SRGBColorSpace;
    const wallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.dispatchTex,
        emissive: 0xffffff,
        emissiveMap: this.dispatchTex,
        emissiveIntensity: 0.85,
      }),
    );

    // Giant 911 Wall Display inside Dispatch Room (-146.4, 2.8, 163.5 facing West)
    const dispScreen = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(7.6, 3.4)), wallMat);
    dispScreen.position.set(-146.36, 2.85, 164.0);
    dispScreen.rotation.y = -Math.PI / 2;
    this.dynamicRoot.add(dispScreen);

    // Second live dispatch display behind Reception Desk in Public Lobby!
    const lobbyScreen = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(4.4, 2.0)), wallMat);
    lobbyScreen.position.set(-171.8, 2.9, 150.25);
    lobbyScreen.rotation.y = Math.PI;
    this.dynamicRoot.add(lobbyScreen);
  }

  private populateStationStaff(): void {
    const specs: {
      id: string;
      role: 'officer' | 'sergeant' | 'detective' | 'chief' | 'civilian';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pose: HumanoidPose;
      waypoints?: { x: number; y: number; z: number }[];
    }[] = [
      // Ground Floor Lobby Sergeants & Reporting Civilians
      { id: 'desk-sgt-1', role: 'sergeant', x: -165.4, y: 0.22, z: 147.8, yaw: Math.PI, pose: 'interact' },
      { id: 'desk-sgt-2', role: 'sergeant', x: -162.4, y: 0.22, z: 147.8, yaw: Math.PI, pose: 'talk' },
      { id: 'lobby-civ-1', role: 'civilian', x: -162.4, y: 0.22, z: 145.3, yaw: 0, pose: 'talk' },
      { id: 'lobby-civ-2', role: 'civilian', x: -172.0, y: 0.22, z: 142.5, yaw: Math.PI / 2, pose: 'sit' },
      { id: 'lobby-guard', role: 'officer', x: -168.0, y: 0.22, z: 140.5, yaw: Math.PI, pose: 'idle' },
      // 911 Dispatch Operators
      { id: 'dispatch-1', role: 'officer', x: -152.5, y: 0.22, z: 159.4, yaw: 0, pose: 'interact' },
      { id: 'dispatch-2', role: 'sergeant', x: -152.5, y: 0.22, z: 165.4, yaw: 0, pose: 'interact' },
      // Booking Officer & Cell Block Patrol Officer
      { id: 'booking-off', role: 'officer', x: -168.5, y: 0.22, z: 156.6, yaw: Math.PI, pose: 'interact' },
      {
        id: 'cellblock-guard',
        role: 'officer',
        x: -185.0,
        y: 0.22,
        z: 146.0,
        yaw: 0,
        pose: 'walk',
        waypoints: [
          { x: -185.0, y: 0.22, z: 144.0 },
          { x: -185.0, y: 0.22, z: 173.0 },
          { x: -188.0, y: 0.22, z: 173.0 },
          { x: -188.0, y: 0.22, z: 144.0 },
        ],
      },
      // Sally Port Motor Pool Officer
      { id: 'garage-off', role: 'officer', x: -129.0, y: 0.14, z: 156.0, yaw: -Math.PI / 2, pose: 'phone' },
      // Floor 2 Detectives, Briefing Captain, Chief of Police
      { id: 'detective-1', role: 'detective', x: -190.0, y: 5.0, z: 159.0, yaw: 0, pose: 'interact' },
      { id: 'detective-2', role: 'detective', x: -182.0, y: 5.0, z: 174.5, yaw: 0, pose: 'talk' },
      { id: 'detective-3', role: 'detective', x: -180.8, y: 5.0, z: 174.8, yaw: -0.4, pose: 'talk' },
      { id: 'brief-cpt', role: 'sergeant', x: -193.0, y: 5.0, z: 144.8, yaw: Math.PI / 2, pose: 'talk' },
      { id: 'brief-cadet-1', role: 'officer', x: -188.5, y: 5.0, z: 143.5, yaw: -Math.PI / 2, pose: 'sit' },
      { id: 'police-chief', role: 'chief', x: -156.5, y: 5.0, z: 174.8, yaw: Math.PI, pose: 'phone' },
    ];

    specs.forEach((s, idx) => {
      const app = makeStaffAppearance(s.role, idx);
      const rig = new HumanoidRig(this.characterPool, app, false);
      rig.setCharacterQuality(this.characterQuality);
      rig.root.position.set(s.x, s.y, s.z);
      rig.root.rotation.y = s.yaw;
      this.dynamicRoot.add(rig.root);

      this.staff.push({
        id: s.id,
        rig,
        position: new THREE.Vector3(s.x, s.y, s.z),
        homePos: new THREE.Vector3(s.x, s.y, s.z),
        yaw: s.yaw,
        homeYaw: s.yaw,
        pose: s.pose,
        waypoints: s.waypoints,
        wpIdx: 0,
        walkSpeed: 1.45,
        pauseTimer: 0,
        lodAccum: 0,
      });
    });
  }

  public setCharacterQuality(level: CharacterQualityLevel): void {
    this.characterQuality = level;
    for (let i = 0; i < this.staff.length; i++) {
      this.staff[i].rig.setCharacterQuality(level);
    }
  }

  public triggerGarageDoorOpenNear(x: number, z: number): void {
    for (let i = 0; i < this.garageDoors.length; i++) {
      const gd = this.garageDoors[i];
      const dSq = (x - gd.x) ** 2 + (z - gd.z) ** 2;
      if (dSq <= 15.5 * 15.5) {
        gd.holdTimer = Math.max(gd.holdTimer, 2.2);
      }
    }
  }

  public triggerCellGateOpen(cellIndex: number, holdSec = 3.0): void {
    const cell = this.cells[cellIndex];
    if (!cell) return;
    cell.autoHoldTimer = Math.max(cell.autoHoldTimer, holdSec);
  }

  public getInteractPrompt(playerPos: THREE.Vector3): string | null {
    if (Math.abs(playerPos.y - MCPD_STATION_LAYOUT.groundY) > 2.2) return null;

    const cc = MCPD_STATION_LAYOUT.cellConsolePos;
    if ((playerPos.x - cc.x) ** 2 + (playerPos.z - cc.z) ** 2 <= 3.4 * 3.4) {
      return this.cellManualOverride
        ? 'E · Lock Cell Block A Gates'
        : 'E · Cycle Cell Block A Security Gates';
    }
    const dc = MCPD_STATION_LAYOUT.dispatchConsolePos;
    if ((playerPos.x - dc.x) ** 2 + (playerPos.z - dc.z) ** 2 <= 3.4 * 3.4) {
      return 'E · Inspect 911 Tactical Dispatch Terminal';
    }
    const bc = MCPD_STATION_LAYOUT.bookingConsolePos;
    if ((playerPos.x - bc.x) ** 2 + (playerPos.z - bc.z) ** 2 <= 3.2 * 3.2) {
      return 'E · Inspect Custody & Booking Roster';
    }
    return null;
  }

  public tryInteract(playerPos: THREE.Vector3, status: McpdLiveStatus): string | null {
    if (Math.abs(playerPos.y - MCPD_STATION_LAYOUT.groundY) > 2.2) return null;

    const cc = MCPD_STATION_LAYOUT.cellConsolePos;
    if ((playerPos.x - cc.x) ** 2 + (playerPos.z - cc.z) ** 2 <= 3.4 * 3.4) {
      this.cellManualOverride = !this.cellManualOverride;
      this.sound?.playUiClick();
      return this.cellManualOverride
        ? `Cell Block A Override · All ${this.cells.length} Cell Gates Opened`
        : 'Cell Block A Security Engaged · Gates Secured';
    }

    const dc = MCPD_STATION_LAYOUT.dispatchConsolePos;
    if ((playerPos.x - dc.x) ** 2 + (playerPos.z - dc.z) ** 2 <= 3.4 * 3.4) {
      this.sound?.playUiClick();
      return `MCPD Dispatch · ${status.activePolice} Active Cruisers · ${status.activeCrimes} Open 911 Calls`;
    }

    const bc = MCPD_STATION_LAYOUT.bookingConsolePos;
    if ((playerPos.x - bc.x) ** 2 + (playerPos.z - bc.z) ** 2 <= 3.2 * 3.2) {
      this.sound?.playUiClick();
      return `Custody Roster · ${status.inmatesCount} / ${this.cells.length} Cells Occupied (${status.arrestsTotal} Booked)`;
    }

    void this.activeBannerNotice;
    return null;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    camera: THREE.Camera | null,
    dayFactor: number,
    liveStatus: McpdLiveStatus,
    extraActorPositions?: readonly THREE.Vector3[],
    extraVehiclePositions?: readonly THREE.Vector3[],
  ): void {
    // 1. Auto-Sliding Glass & Security Doors
    for (let i = 0; i < this.slidingDoors.length; i++) {
      const door = this.slidingDoors[i];
      let near =
        (playerPos.x - door.x) ** 2 + (playerPos.z - door.z) ** 2 <= 5.5 * 5.5 &&
        Math.abs(playerPos.y - door.y) < 3.0;

      if (!near && extraActorPositions) {
        for (let a = 0; a < extraActorPositions.length; a++) {
          const ap = extraActorPositions[a];
          if (
            (ap.x - door.x) ** 2 + (ap.z - door.z) ** 2 <= 4.4 * 4.4 &&
            Math.abs(ap.y - door.y) < 2.2
          ) {
            near = true;
            break;
          }
        }
      }

      if (near) door.holdTimer = 0.9;
      else if (door.holdTimer > 0) door.holdTimer = Math.max(0, door.holdTimer - dt);

      const prev = door.openProgress;
      door.openProgress = THREE.MathUtils.damp(door.openProgress, door.holdTimer > 0 ? 1 : 0, 7.5, dt);
      if (prev < 0.08 && door.openProgress >= 0.08) {
        if ((playerPos.x - door.x) ** 2 + (playerPos.z - door.z) ** 2 <= 18 * 18) {
          this.sound?.playGuardDeflect();
        }
      }

      const delta = door.baseOffset + door.openProgress * door.slideDist;
      if (door.axis === 'x') {
        door.leftLeaf.position.x = door.x - delta;
        door.rightLeaf.position.x = door.x + delta;
      } else {
        door.leftLeaf.position.z = door.z - delta;
        door.rightLeaf.position.z = door.z + delta;
      }
      this.collision.setBoxEnabled(door.colliderId, door.openProgress < 0.55);
    }

    // 2. Motorized Roll-Up Garage Doors
    for (let i = 0; i < this.garageDoors.length; i++) {
      const gd = this.garageDoors[i];
      let near =
        (playerPos.x - gd.x) ** 2 + (playerPos.z - gd.z) ** 2 <= 10.5 * 10.5 &&
        Math.abs(playerPos.y - 0.14) < 4.5;

      if (!near && extraVehiclePositions) {
        for (let v = 0; v < extraVehiclePositions.length; v++) {
          const vp = extraVehiclePositions[v];
          if ((vp.x - gd.x) ** 2 + (vp.z - gd.z) ** 2 <= 14.5 * 14.5) {
            near = true;
            break;
          }
        }
      }

      if (near) gd.holdTimer = Math.max(gd.holdTimer, 1.5);
      else if (gd.holdTimer > 0) gd.holdTimer = Math.max(0, gd.holdTimer - dt);

      gd.openProgress = THREE.MathUtils.damp(gd.openProgress, gd.holdTimer > 0 ? 1 : 0, 5.0, dt);
      gd.panel.position.y = gd.y + gd.openProgress * 3.7;
      this.collision.setBoxEnabled(gd.colliderId, gd.openProgress < 0.6);
    }

    // 3. Detention Cell Sliding Bar Gates & Status Lights
    for (let i = 0; i < this.cells.length; i++) {
      const cell = this.cells[i];
      if (cell.autoHoldTimer > 0) {
        cell.autoHoldTimer = Math.max(0, cell.autoHoldTimer - dt);
      }
      const openRequested = Boolean(this.cellManualOverride) || cell.autoHoldTimer > 0;
      cell.openProgress = THREE.MathUtils.damp(cell.openProgress, openRequested ? 1 : 0, 6.2, dt);
      cell.gateMesh.position.z = cell.gateZ + cell.openProgress * 2.55;
      this.collision.setBoxEnabled(cell.gateColliderId, cell.openProgress < 0.6);

      if (cell.autoHoldTimer > 0) {
        cell.statusMat.color.setHex(0xfacc15);
        cell.statusMat.emissive.setHex(0xfacc15);
      } else if (cell.occupied) {
        cell.statusMat.color.setHex(0x38bdf8);
        cell.statusMat.emissive.setHex(0x0284c7);
      } else {
        cell.statusMat.color.setHex(0x22c55e);
        cell.statusMat.emissive.setHex(0x16a34a);
      }
    }

    // 4. Rooftop Radar & Night Glow Boost
    if (this.radarMesh) {
      this.radarMesh.rotation.y += dt * 1.15;
    }
    const nightFactor = 1 - dayFactor;
    const glowScale = THREE.MathUtils.lerp(0.75, 1.85, nightFactor);
    for (let i = 0; i < this.glowMats.length; i++) {
      this.glowMats[i].emissiveIntensity = glowScale;
    }
    const now = performance.now() * 0.004;
    for (let i = 0; i < this.helipadLights.length; i++) {
      const pulse = 0.6 + 0.4 * Math.sin(now + i * 0.8);
      this.helipadLights[i].emissiveIntensity = glowScale * pulse * 1.2;
    }
    const nearHQ =
      (playerPos.x - MCPD_STATION_LAYOUT.centerX) ** 2 +
        (playerPos.z - MCPD_STATION_LAYOUT.centerZ) ** 2 <
      85 * 85;

    // 5. Refresh 911 Command Wall Board
    this.dispatchRefreshTimer -= dt;
    if (this.dispatchRefreshTimer <= 0 && nearHQ) {
      this.dispatchRefreshTimer = 1.0;
      drawDispatchWall(this.dispatchCtx, liveStatus);
      this.dispatchTex.needsUpdate = true;
    }

    // 6. Animate MCPD Station Staff with Distance & Frustum Culling
    const camPos = camera ? camera.position : playerPos;
    if (camera) {
      camera.updateMatrixWorld();
      _projMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projMat);
    }

    const outlineDistSq =
      this.characterQuality === 'high' ? 24 * 24 : this.characterQuality === 'medium' ? 16 * 16 : -1;

    for (let i = 0; i < this.staff.length; i++) {
      const st = this.staff[i];
      const dSq =
        (st.position.x - camPos.x) ** 2 +
        (st.position.y - camPos.y) ** 2 +
        (st.position.z - camPos.z) ** 2;

      let visible = dSq < 92 * 92;
      if (visible && camera) {
        _sphere.center.set(st.position.x, st.position.y + 0.95, st.position.z);
        visible = dSq < 18 * 18 || _frustum.intersectsSphere(_sphere);
      }
      st.rig.root.visible = visible;
      if (!visible) continue;

      const lod: DetailLevel = dSq < 22 * 22 ? 0 : dSq < 50 * 50 ? 1 : 2;
      st.rig.setDetailLevel(lod);
      st.rig.setOutlinesActive(lod === 0 && dSq <= outlineDistSq);

      let speed = 0;
      let pose: HumanoidPose = st.pose;

      if (st.waypoints && st.waypoints.length > 1) {
        if (st.pauseTimer > 0) {
          st.pauseTimer -= dt;
          pose = 'idle';
        } else {
          const wp = st.waypoints[st.wpIdx];
          const dx = wp.x - st.position.x;
          const dz = wp.z - st.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.45) {
            st.wpIdx = (st.wpIdx + 1) % st.waypoints.length;
            st.pauseTimer = 1.6;
          } else {
            const inv = 1 / dist;
            st.position.x += dx * inv * st.walkSpeed * dt;
            st.position.z += dz * inv * st.walkSpeed * dt;
            st.position.y = wp.y;
            st.yaw = Math.atan2(dx, dz);
            speed = st.walkSpeed;
            pose = 'walk';
          }
        }
        st.rig.root.position.copy(st.position);
        st.rig.root.rotation.y = st.yaw;
      }

      if (lod === 2) {
        st.lodAccum += dt;
        if (st.lodAccum >= 0.14) {
          st.rig.updatePose(st.lodAccum, pose, speed, 0, 0);
          st.lodAccum = 0;
        }
      } else {
        st.lodAccum = 0;
        st.rig.updatePose(dt, pose, speed, 0, 0);
      }
    }
  }

  public submitInteriorLights(
    pool: { submit: (x: number, y: number, z: number, color: number, intensity: number, distance?: number, decay?: number) => void },
    dayFactor: number,
  ): void {
    const intensity = THREE.MathUtils.lerp(1.4, 2.8, 1 - dayFactor);
    for (let i = 0; i < this.interiorLightAnchors.length; i++) {
      const a = this.interiorLightAnchors[i];
      pool.submit(a.x, a.y, a.z, a.color, intensity, a.distance, 1.4);
    }
  }

  public dispose(): void {
    for (const st of this.staff) {
      st.rig.dispose();
    }
    this.staff.length = 0;
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}
