import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { HumanoidAppearance } from '../npc/CharacterAppearance';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { DetailLevel, HumanoidPose, HumanoidRig } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import { CharacterQualityLevel } from '../types';
import { mergeStaticGroupMeshes } from '../world/GeometryBatcher';

export interface McfdGarageDoor {
  id: string;
  stationId: 's1' | 's2';
  x: number;
  y: number;
  z: number;
  doorHeight: number;
  panel: THREE.Group;
  colliderId: string;
  openProgress: number;
  holdTimer: number;
}

export interface McfdSlidingDoor {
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

interface FireStationActor {
  id: string;
  stationId: 's1' | 's2';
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
  // Commuter / shift cycle state
  isCommuter?: boolean;
  shiftPhase: 'on_duty' | 'commuting_in' | 'commuting_out' | 'off_duty';
  shiftTimer: number;
  scrambleTimer: number;
  scrambleTarget?: { x: number; y: number; z: number };
}

export interface McfdLiveStatus {
  activeFireEngines: number;
  activeRescueTow: number;
  activeAmbulances: number;
  activeWorldRescues: number;
  rescuesCompleted: number;
  firesExtinguished: number;
  s1AlarmActive: boolean;
  s2AlarmActive: boolean;
  engineLocations: { id: string; label: string; state: string; x: number; z: number }[];
  rescueSummaries: { kind: string; label: string; x: number; z: number }[];
}

export const MCFD_STATION_LAYOUT = {
  station1: {
    id: 's1' as const,
    name: 'MCFD Headquarters · Station 01',
    centerX: 180,
    centerZ: -253,
    groundY: 0.22,
    upperY: 6.22,
    roofY: 11.22,
    helipad: { x: 169, y: 11.34, z: -253, radius: 8.4 },
    // 3 Drive-Through Apparatus Bays (facing South out of z=-240 onto North Belt z=-216)
    bays: [
      { x: 161.5, y: 0.14, z: -253.0, yaw: 0, label: 'Engine 01' },
      { x: 170.5, y: 0.14, z: -253.0, yaw: 0, label: 'Rescue Tow 01' },
      { x: 179.5, y: 0.14, z: -253.0, yaw: 0, label: 'Medic 01' },
    ],
    frontDoorZ: -240.0,
    rearDoorZ: -266.0,
    streetJoin: { x: 170.5, y: 0.0, z: -216.0 },
    rearReturnEntry: { x: 150.0, y: 0.0, z: -216.0 },
    watchConsolePos: { x: 189.0, y: 0.22, z: -247.5 },
    firePoleTopPos: { x: 186.5, y: 6.22, z: -252.0 },
    firePoleBottomPos: { x: 186.5, y: 0.22, z: -252.0 },
    bellPedestalPos: { x: 194.0, y: 0.22, z: -234.5 },
    towDepotDropPos: { x: 151.0, y: 0.05, z: -232.0 },
  },
  station2: {
    id: 's2' as const,
    name: 'MCFD Station 02 · Eastside',
    centerX: 496,
    centerZ: 211,
    groundY: 0.22,
    bays: [
      { x: 485.0, y: 0.14, z: 211.0, yaw: Math.PI, label: 'Engine 02' },
      { x: 494.0, y: 0.14, z: 211.0, yaw: Math.PI, label: 'Rescue Tow 02' },
    ],
    frontDoorZ: 198.0,
    rearDoorZ: 224.0,
    streetJoin: { x: 490.0, y: 0.0, z: 182.0 },
    watchConsolePos: { x: 505.5, y: 0.22, z: 204.0 },
    towDepotDropPos: { x: 472.0, y: 0.05, z: 206.0 },
  },
} as const;

const _frustum = new THREE.Frustum();
const _projMat = new THREE.Matrix4();
const _sphere = new THREE.Sphere(new THREE.Vector3(), 1.3);

function createFireSignTexture(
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

  // Maltese Cross Fire Emblem on left
  ctx.save();
  ctx.translate(64, h * 0.5);
  ctx.fillStyle = accent;
  const r = h * 0.26;
  for (let a = 0; a < 4; a++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-r * 0.55, -r);
    ctx.lineTo(r * 0.55, -r);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 ${Math.round(h * 0.25)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w * 0.54, h * 0.38);

  ctx.fillStyle = accent;
  ctx.font = `700 ${Math.round(h * 0.14)}px system-ui, sans-serif`;
  ctx.fillText(subtitle, w * 0.54, h * 0.72);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFireDistrictMapTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 256);

  // District grid
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  for (let x = 24; x < 512; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, 236);
    ctx.stroke();
  }
  for (let y = 24; y < 256; y += 36) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(492, y);
    ctx.stroke();
  }

  // Hydrant & Response Zones
  const zones = [
    { x: 165, y: 84, col: '#ef4444', txt: 'HQ · ST-01' },
    { x: 372, y: 162, col: '#f97316', txt: 'EAST · ST-02' },
    { x: 120, y: 155, col: '#38bdf8', txt: 'LOWELL' },
    { x: 256, y: 122, col: '#facc15', txt: 'DOWNTOWN' },
  ];
  for (const z of zones) {
    ctx.strokeStyle = z.col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(z.x, z.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = z.col;
    ctx.beginPath();
    ctx.arc(z.x, z.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(z.txt, z.x, z.y - 32);
  }

  ctx.fillStyle = '#fca5a5';
  ctx.font = '800 15px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('MCFD BATTALION RESPONSE SECTORS', 20, 22);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFirefighterAppearance(
  role: 'turnout' | 'station_polo' | 'chief' | 'medic' | 'civilian',
  variant: number,
): HumanoidAppearance {
  const skins = [0xf1c7a6, 0xd8a07a, 0xb87852, 0x7e4d30];
  const hairs = [0x1c1917, 0x3b2618, 0x6b4423, 0x292524];
  const skinColor = skins[variant % skins.length];
  const hairColor = hairs[(variant + 2) % hairs.length];
  const female = variant % 3 === 1;

  if (role === 'civilian') {
    return {
      gender: female ? 'female' : 'male',
      bodyType: 'average',
      hairStyle: female ? 'ponytail' : 'shortCrop',
      clothingCategory: 'casual',
      lowerGarment: 'pants',
      footwear: 'sneakers',
      accessories: ['watch'],
      skinColor,
      hairColor,
      shirtColor: 0x38bdf8,
      jacketColor: 0x1e293b,
      pantsColor: 0x1e293b,
      shoeColor: 0x0f172a,
      accentColor: 0xf59e0b,
      accessoryColor: 0x334155,
      hasOuterLayer: false,
      hasTieOrNeckline: true,
      armorStyle: 'civilian',
      scaleY: 0.99,
    };
  }

  if (role === 'chief') {
    return {
      gender: variant % 2 === 0 ? 'male' : 'female',
      bodyType: 'athletic',
      hairStyle: 'shortCrop',
      clothingCategory: 'office',
      lowerGarment: 'dressPants',
      footwear: 'boots',
      accessories: ['cap', 'watch', 'glasses'],
      skinColor,
      hairColor,
      shirtColor: 0xf8fafc,
      jacketColor: 0x0f172a,
      pantsColor: 0x0f172a,
      shoeColor: 0x111827,
      accentColor: 0xfacc15,
      accessoryColor: 0xf59e0b,
      hasOuterLayer: true,
      hasTieOrNeckline: true,
      armorStyle: 'civilian',
      scaleY: 1.02,
    };
  }

  if (role === 'medic') {
    return {
      gender: female ? 'female' : 'male',
      bodyType: 'average',
      hairStyle: female ? 'ponytail' : 'shortCrop',
      clothingCategory: 'smartCasual',
      lowerGarment: 'pants',
      footwear: 'boots',
      accessories: ['watch'],
      skinColor,
      hairColor,
      shirtColor: 0x0284c7,
      jacketColor: 0xf8fafc,
      pantsColor: 0x0f172a,
      shoeColor: 0x111827,
      accentColor: 0x38bdf8,
      accessoryColor: 0x0284c7,
      hasOuterLayer: true,
      hasTieOrNeckline: true,
      armorStyle: 'civilian',
      scaleY: 1.0,
    };
  }

  if (role === 'station_polo') {
    return {
      gender: female ? 'female' : 'male',
      bodyType: 'broad',
      hairStyle: female ? 'ponytail' : 'buzz',
      clothingCategory: 'casual',
      lowerGarment: 'pants',
      footwear: 'boots',
      accessories: ['watch'],
      skinColor,
      hairColor,
      shirtColor: 0xb91c1c,
      jacketColor: 0x1e293b,
      pantsColor: 0x1e293b,
      shoeColor: 0x111827,
      accentColor: 0xfacc15,
      accessoryColor: 0xfacc15,
      hasOuterLayer: false,
      hasTieOrNeckline: true,
      armorStyle: 'civilian',
      scaleY: 1.01,
    };
  }

  // Full turnout bunker gear
  return {
    gender: female ? 'female' : 'male',
    bodyType: 'broad',
    hairStyle: 'buzz',
    clothingCategory: 'sportswear',
    lowerGarment: 'pants',
    footwear: 'boots',
    accessories: ['cap', 'sunglasses'],
    skinColor,
    hairColor,
    shirtColor: 0x1e293b,
    jacketColor: 0xdc2626,
    pantsColor: 0x1e293b,
    shoeColor: 0x111318,
    accentColor: 0xfacc15,
    accessoryColor: 0xf97316,
    hasOuterLayer: true,
    armorStyle: 'civilian',
    scaleY: 1.02,
  };
}

export class McfdStationBuilder {
  public readonly root = new THREE.Group();
  public readonly station1Root = new THREE.Group();
  public readonly station2Root = new THREE.Group();
  public readonly garageDoors: McfdGarageDoor[] = [];
  public readonly slidingDoors: McfdSlidingDoor[] = [];

  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly colliderIds: string[] = [];
  private readonly staff: FireStationActor[] = [];
  private readonly klaxonDomes: THREE.Mesh[] = [];

  // Live dispatch boards (Station 1 Watch Desk + Station 2 Desk)
  private dispatchCanvas!: HTMLCanvasElement;
  private dispatchCtx!: CanvasRenderingContext2D;
  private dispatchTex!: THREE.CanvasTexture;
  private dispatchRedrawAccum = 0;

  // TV screen in Floor 2 Dayroom
  private tvCanvas!: HTMLCanvasElement;
  private tvCtx!: CanvasRenderingContext2D;
  private tvTex!: THREE.CanvasTexture;

  private s1AlarmTimer = 0;
  private s2AlarmTimer = 0;
  private firePoleCooldown = 0;
  private bellCooldown = 0;
  private elapsed = 0;
  private characterQuality: CharacterQualityLevel = 'high';

  private readonly beaconMat: THREE.MeshStandardMaterial;
  private readonly klaxonMat: THREE.MeshStandardMaterial;

  constructor(
    scene: THREE.Scene,
    private readonly materials: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly characterPool: CharacterAssetPool,
    private readonly sound: SoundEffects,
  ) {
    this.root.name = 'MCFD_FireStations';
    this.station1Root.name = 'MCFD_Station01_HQ';
    this.station2Root.name = 'MCFD_Station02_Eastside';
    this.root.add(this.station1Root, this.station2Root);
    scene.add(this.root);

    this.beaconMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xef4444,
        emissiveIntensity: 1.4,
        roughness: 0.25,
      }),
    );
    this.klaxonMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: 0xef4444,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      }),
    );

    this.initDispatchTexture();
    this.initDayroomTvTexture();

    this.buildStation1HQ();
    this.buildStation2Eastside();
    this.buildStationCrew();

    mergeStaticGroupMeshes(this.station1Root, {
      spatialCellSize: 48,
      trackGeo: this.trackGeo,
    });
    mergeStaticGroupMeshes(this.station2Root, {
      spatialCellSize: 48,
      trackGeo: this.trackGeo,
    });
  }

  private trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    this.geos.push(g);
    return g;
  };

  private trackMat = <T extends THREE.Material>(m: T): T => {
    this.mats.push(m);
    return m;
  };

  private trackTex = <T extends THREE.Texture>(t: T): T => {
    this.textures.push(t);
    return t;
  };

  private addBox(
    id: string,
    cx: number,
    by: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    tag = 'building',
    blockCamera = true,
  ): void {
    this.collision.addBox({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minY: by,
      maxY: by + h,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      blockCamera,
      tag,
    });
    this.colliderIds.push(id);
  }

  private initDispatchTexture(): void {
    this.dispatchCanvas = document.createElement('canvas');
    this.dispatchCanvas.width = 512;
    this.dispatchCanvas.height = 256;
    this.dispatchCtx = this.dispatchCanvas.getContext('2d')!;
    this.dispatchTex = this.trackTex(new THREE.CanvasTexture(this.dispatchCanvas));
    this.dispatchTex.colorSpace = THREE.SRGBColorSpace;
  }

  private initDayroomTvTexture(): void {
    this.tvCanvas = document.createElement('canvas');
    this.tvCanvas.width = 512;
    this.tvCanvas.height = 256;
    this.tvCtx = this.tvCanvas.getContext('2d')!;
    this.tvTex = this.trackTex(new THREE.CanvasTexture(this.tvCanvas));
    this.tvTex.colorSpace = THREE.SRGBColorSpace;
  }

  private redrawDispatchScreen(status: McfdLiveStatus): void {
    const ctx = this.dispatchCtx;
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = status.s1AlarmActive || status.s2AlarmActive ? '#991b1b' : '#7f1d1d';
    ctx.fillRect(0, 0, 512, 38);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MCFD 911 FIRE & RESCUE COMMAND', 16, 19);

    ctx.fillStyle = status.activeWorldRescues > 0 ? '#facc15' : '#4ade80';
    ctx.font = '800 13px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      status.s1AlarmActive || status.s2AlarmActive ? 'TURNOUT KLAXON' : 'READY STATUS',
      496,
      19,
    );

    const kpis = [
      { label: 'ENGINES OUT', val: `${status.activeFireEngines}`, col: '#f87171' },
      { label: 'TOW/RESCUE', val: `${status.activeRescueTow}`, col: '#fb923c' },
      { label: 'ACTIVE CALLS', val: `${status.activeWorldRescues}`, col: '#facc15' },
      { label: 'TOTAL SAVES', val: `${status.rescuesCompleted + status.firesExtinguished}`, col: '#34d399' },
    ];
    kpis.forEach((k, idx) => {
      const x = 14 + idx * 123;
      ctx.fillStyle = '#151923';
      ctx.fillRect(x, 48, 114, 54);
      ctx.strokeStyle = k.col;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 48, 114, 54);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(k.label, x + 57, 63);
      ctx.fillStyle = k.col;
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.fillText(k.val, x + 57, 86);
    });

    ctx.fillStyle = '#131722';
    ctx.fillRect(14, 112, 236, 130);
    ctx.fillRect(262, 112, 236, 130);

    ctx.fillStyle = '#fca5a5';
    ctx.font = '700 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('APPARATUS FLEET STATUS', 24, 128);
    status.engineLocations.slice(0, 4).forEach((u, idx) => {
      ctx.fillStyle = u.state === 'station_parked' ? '#94a3b8' : '#fef08a';
      ctx.font = '600 12px monospace';
      ctx.fillText(
        `${u.label.slice(0, 12)}: ${u.state.replace('_', ' ').toUpperCase()}`,
        24,
        150 + idx * 21,
      );
    });

    ctx.fillStyle = '#fdba74';
    ctx.fillText('DISPATCHED INCIDENTS', 272, 128);
    if (status.rescueSummaries.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.fillText('Stations standing by.', 272, 168);
    } else {
      status.rescueSummaries.slice(0, 4).forEach((r, idx) => {
        ctx.fillStyle = '#fef3c7';
        ctx.font = '600 12px monospace';
        ctx.fillText(`• ${r.label.slice(0, 22)}`, 272, 150 + idx * 21);
      });
    }

    this.dispatchTex.needsUpdate = true;

    // Update Dayroom Weather/News TV cleanly on same cadence
    const tv = this.tvCtx;
    tv.fillStyle = '#07111e';
    tv.fillRect(0, 0, 512, 256);
    tv.fillStyle = '#dc2626';
    tv.fillRect(0, 0, 512, 34);
    tv.fillStyle = '#ffffff';
    tv.font = '800 16px system-ui, sans-serif';
    tv.fillText('MERIDIAN LIVE · EMERGENCY NETWORK', 16, 22);
    tv.fillStyle = '#38bdf8';
    tv.font = '700 20px system-ui, sans-serif';
    tv.fillText(
      status.activeWorldRescues > 0
        ? `ACTIVE FIELD CALLS: ${status.activeWorldRescues}`
        : 'ALL BATTALIONS STANDBY · CLEAR',
      24,
      96,
    );
    tv.fillStyle = '#e2e8f0';
    tv.font = '600 15px monospace';
    tv.fillText(
      `CREW SAVES TODAY: ${status.rescuesCompleted + status.firesExtinguished}`,
      24,
      140,
    );
    tv.fillStyle = '#facc15';
    tv.fillRect(0, 212, 512, 44);
    tv.fillStyle = '#090b10';
    tv.font = '800 15px system-ui, sans-serif';
    tv.fillText('DIAL 911 FOR FIRE, RESCUE & ROADSIDE SUPPORT', 24, 239);
    this.tvTex.needsUpdate = true;
  }

  private buildStation1HQ(): void {
    const L = MCFD_STATION_LAYOUT.station1;
    const brickMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.78, metalness: 0.08 }),
    );
    const creamPanelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.16 }),
    );
    const charcoalMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.35 }),
    );
    const bayFloorMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2a313e, roughness: 0.62, metalness: 0.2 }),
    );
    const safetyRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.38 }),
    );
    const safetyYellowMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, metalness: 0.25 }),
    );
    const interiorFloorMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68, metalness: 0.12 }),
    );
    const woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.58, metalness: 0.06 }),
    );
    const brassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0x78350f,
        emissiveIntensity: 0.22,
        roughness: 0.16,
        metalness: 0.92,
      }),
    );
    const mattressMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.8 }),
    );
    const poolFeltMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
    );
    const hoseYellowMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5, metalness: 0.1 }),
    );

    const g = this.station1Root;

    // 1. Grounds, Aprons & Driveways (x in [148..208], z in [-280..-218])
    const mainApron = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(62, 0.22, 62)),
      this.materials.sidewalk,
    );
    mainApron.position.set(178, 0.11, -249);
    mainApron.receiveShadow = true;
    g.add(mainApron);
    this.addBox('mcfd1-ground', 178, 0, -249, 62, 0.22, 62, 'sidewalk', false);

    // Asphalt front apron joining out-ring-n3 (z = -216) cleanly!
    const frontDrive = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(36, 0.06, 22)),
      this.materials.asphalt,
    );
    frontDrive.position.set(170.5, 0.21, -228);
    frontDrive.receiveShadow = true;
    g.add(frontDrive);

    // Apparatus bay epoxy floor + yellow hazard bay guides
    const bayFloor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(28.4, 0.24, 26.4)),
      bayFloorMat,
    );
    bayFloor.position.set(170.5, 0.12, -253);
    bayFloor.receiveShadow = true;
    g.add(bayFloor);

    for (const bx of L.bays) {
      const stripL = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.18, 0.02, 22)),
        safetyYellowMat,
      );
      stripL.position.set(bx.x - 3.0, 0.25, -253);
      const stripR = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.18, 0.02, 22)),
        safetyYellowMat,
      );
      stripR.position.set(bx.x + 3.0, 0.25, -253);
      g.add(stripL, stripR);
    }

    // 2. Ground Floor Outer Walls & Bay Structural Piers (y = 0.22 .. 6.02, H = 5.8m)
    const wallH = 5.8;
    const westWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.6, wallH, 27)),
      brickMat,
    );
    westWall.position.set(156.2, L.groundY + wallH * 0.5, -253);
    westWall.castShadow = true;
    westWall.receiveShadow = true;
    g.add(westWall);
    this.addBox('mcfd1-f1-westwall', 156.2, L.groundY, -253, 0.6, wallH, 27, 'wall');

    // Bay separation piers (front z=-240 & rear z=-266 between the 3 6.2m-wide bay doors)
    // Bays centered at 161.5, 170.5, 179.5 -> piers at 156.5, 166.0, 175.0, 184.5
    const pierXs = [156.8, 166.0, 175.0, 184.5];
    for (const pz of [L.frontDoorZ, L.rearDoorZ]) {
      for (const px of pierXs) {
        const pierW = px === 156.8 || px === 184.5 ? 1.4 : 1.8;
        const pier = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(pierW, wallH, 0.7)),
          creamPanelMat,
        );
        pier.position.set(px, L.groundY + wallH * 0.5, pz);
        pier.castShadow = true;
        g.add(pier);
        this.addBox(`mcfd1-pier-${pz}-${px}`, px, L.groundY, pz, pierW, wallH, 0.7, 'wall');
      }
      // Header beams above the 3 bay doors (y = 4.6 .. 6.02)
      const hdr = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(28.5, 1.4, 0.7)),
        safetyRedMat,
      );
      hdr.position.set(170.5, L.groundY + 5.1, pz);
      g.add(hdr);
      this.addBox(`mcfd1-hdr-${pz}`, 170.5, L.groundY + 4.4, pz, 28.5, 1.4, 0.7, 'wall');
    }

    // Motorized Roll-Up Apparatus Doors (Front z=-240 and Rear z=-266)
    L.bays.forEach((bx, bi) => {
      for (const [endName, pz] of [
        ['front', L.frontDoorZ],
        ['rear', L.rearDoorZ],
      ] as ['front' | 'rear', number][]) {
        const panel = new THREE.Group();
        panel.userData.noMerge = true;
        const doorH = 4.35;
        const doorW = 7.0;

        const basePlate = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(doorW, doorH, 0.16)),
          safetyRedMat,
        );
        basePlate.position.y = doorH * 0.5;
        const glassRow = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(doorW - 0.8, 0.9, 0.2)),
          this.materials.glassStorefront,
        );
        glassRow.position.y = doorH * 0.58;
        const bottomTrim = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(doorW, 0.25, 0.22)),
          safetyYellowMat,
        );
        bottomTrim.position.y = 0.15;
        panel.add(basePlate, glassRow, bottomTrim);
        panel.position.set(bx.x, L.groundY, pz);
        g.add(panel);

        const colId = `mcfd1-baydoor-${endName}-${bi}`;
        this.addBox(colId, bx.x, L.groundY, pz, doorW, doorH, 0.25, 'door', false);
        this.garageDoors.push({
          id: colId,
          stationId: 's1',
          x: bx.x,
          y: L.groundY,
          z: pz,
          doorHeight: doorH,
          panel,
          colliderId: colId,
          openProgress: 0,
          holdTimer: 0,
        });
      }
    });

    // Apparatus Bay Interior Equipment (Exhaust hoses, Lockers, Tool bench, SCBA Cascade)
    for (const bx of L.bays) {
      const pipe = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 1.9, 8)),
        hoseYellowMat,
      );
      pipe.position.set(bx.x + 1.2, L.groundY + 4.8, -253);
      g.add(pipe);
    }
    // West wall turnout gear racks & helmets
    for (let i = 0; i < 6; i++) {
      const lz = -261 + i * 3.2;
      const cage = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.85, 2.2, 1.3)),
        charcoalMat,
      );
      cage.position.set(157.0, L.groundY + 1.1, lz);
      const coat = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.45, 1.15, 0.7)),
        safetyRedMat,
      );
      coat.position.set(157.05, L.groundY + 1.05, lz);
      const helmet = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.22, 8, 6)),
        safetyYellowMat,
      );
      helmet.position.set(157.05, L.groundY + 1.95, lz);
      g.add(cage, coat, helmet);
    }
    // SCBA Oxygen Refill Wall + Compressor Bench
    const scbaPanel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.8, 1.8, 4.2)),
      creamPanelMat,
    );
    scbaPanel.position.set(157.1, L.groundY + 0.9, -243.5);
    g.add(scbaPanel);
    for (let t = 0; t < 4; t++) {
      const tank = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 1.25, 10)),
        safetyYellowMat,
      );
      tank.position.set(157.55, L.groundY + 0.95, -244.8 + t * 0.85);
      g.add(tank);
    }

    // 3. Watch Room & Operations Wing (x in [184.5..204], z in [-266..-240])
    const watchFloor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(20, 0.22, 26.6)),
      interiorFloorMat,
    );
    watchFloor.position.set(194.2, 0.11, -253);
    watchFloor.receiveShadow = true;
    g.add(watchFloor);

    // Divider wall between Apparatus Hall & Watch Wing (with 2 wide open archways)
    for (const [dz, dl, wid] of [
      [-241.8, 3.6, 'div-s'],
      [-253.0, 9.6, 'div-m'],
      [-264.2, 3.6, 'div-n'],
    ] as [number, number, string][]) {
      const wall = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.5, wallH, dl)),
        creamPanelMat,
      );
      wall.position.set(184.5, L.groundY + wallH * 0.5, dz);
      g.add(wall);
      this.addBox(`mcfd1-${wid}`, 184.5, L.groundY, dz, 0.5, wallH, dl, 'wall');
    }

    // East Outer Wall & North Wall of Watch Wing
    const eastWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.6, wallH, 27)),
      brickMat,
    );
    eastWall.position.set(204.2, L.groundY + wallH * 0.5, -253);
    eastWall.castShadow = true;
    g.add(eastWall);
    this.addBox('mcfd1-f1-eastwall', 204.2, L.groundY, -253, 0.6, wallH, 27, 'wall');

    const northWatchWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(19.6, wallH, 0.6)),
      brickMat,
    );
    northWatchWall.position.set(194.4, L.groundY + wallH * 0.5, -266);
    g.add(northWatchWall);
    this.addBox('mcfd1-f1-nwatch', 194.4, L.groundY, -266, 19.6, wallH, 0.6, 'wall');

    // Front Lobby Wall of Watch Wing with Glass Automatic Sliding Entrance at x = 194, z = -240
    for (const [fx, fw, fid] of [
      [187.8, 6.2, 'f1-lob-w'],
      [200.8, 6.8, 'f1-lob-e'],
    ] as [number, number, string][]) {
      const m = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(fw, wallH, 0.6)),
        brickMat,
      );
      m.position.set(fx, L.groundY + wallH * 0.5, -240);
      g.add(m);
      this.addBox(`mcfd1-${fid}`, fx, L.groundY, -240, fw, wallH, 0.6, 'wall');
    }
    const lobHeader = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.0, 2.8, 0.6)),
      creamPanelMat,
    );
    lobHeader.position.set(194.2, L.groundY + 4.4, -240);
    g.add(lobHeader);
    this.addBox('mcfd1-lob-hdr', 194.2, L.groundY + 3.0, -240, 4.0, 2.8, 0.6, 'wall');

    // Lobby Canopy
    const lobCanopy = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(7.2, 0.28, 3.6)),
      safetyRedMat,
    );
    lobCanopy.position.set(194.2, L.groundY + 3.4, -238.2);
    g.add(lobCanopy);

    // Automatic Sliding Glass Lobby Door
    const lLeaf = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.75, 2.85, 0.14)),
      this.materials.glassStorefront,
    );
    lLeaf.userData.noMerge = true;
    lLeaf.position.set(194.2 - 0.88, L.groundY + 1.45, -240);
    const rLeaf = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.75, 2.85, 0.14)),
      this.materials.glassStorefront,
    );
    rLeaf.userData.noMerge = true;
    rLeaf.position.set(194.2 + 0.88, L.groundY + 1.45, -240);
    g.add(lLeaf, rLeaf);
    this.addBox('mcfd1-lobby-door', 194.2, L.groundY, -240, 3.6, 2.9, 0.25, 'door', false);
    this.slidingDoors.push({
      id: 'mcfd1-lobby-door',
      x: 194.2,
      y: L.groundY,
      z: -240,
      axis: 'x',
      leftLeaf: lLeaf,
      rightLeaf: rLeaf,
      baseOffset: 194.2,
      slideDist: 1.45,
      colliderId: 'mcfd1-lobby-door',
      openProgress: 0,
      holdTimer: 0,
    });

    // Watch Desk + Live 911 Fire Telemetry Board (Floor 1 Watch Room)
    const watchDesk = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.2, 1.05, 1.4)),
      charcoalMat,
    );
    watchDesk.position.set(190.5, L.groundY + 0.52, -246.5);
    g.add(watchDesk);
    this.addBox('mcfd1-watch-desk', 190.5, L.groundY, -246.5, 4.2, 1.05, 1.4, 'prop');

    const dispScreen = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(5.6, 2.6)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: this.dispatchTex })),
    );
    dispScreen.position.set(184.82, L.groundY + 2.75, -252.5);
    dispScreen.rotation.y = Math.PI / 2;
    g.add(dispScreen);

    // Watch Alarm Klaxon Domes (Apparatus Hall + Watch Room + Floor 2)
    for (const [kx, ky, kz] of [
      [170.5, 5.4, -240.6],
      [188.5, 4.6, -252.5],
      [172.0, 9.6, -250.0],
    ]) {
      const dome = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.28, 10, 8)),
        this.klaxonMat,
      );
      dome.userData.noMerge = true;
      dome.position.set(kx, ky, kz);
      g.add(dome);
      this.klaxonDomes.push(dome);
    }

    // 4. Interactive Brass Fire Pole (x = 186.5, z = -252, connecting Floor 2 y=6.22 <-> Floor 1 y=0.22)
    const firePole = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 9.6, 12)),
      brassMat,
    );
    firePole.position.set(L.firePoleBottomPos.x, L.groundY + 4.8, L.firePoleBottomPos.z);
    const polePad = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.95, 1.0, 0.18, 16)),
      safetyRedMat,
    );
    polePad.position.set(L.firePoleBottomPos.x, L.groundY + 0.09, L.firePoleBottomPos.z);
    g.add(firePole, polePad);

    // Floor 2 Fire Pole Safety Guardrail around opening
    for (const [rx, rz, rw, rd] of [
      [186.5, -253.05, 2.0, 0.12],
      [186.5, -250.95, 2.0, 0.12],
      [187.45, -252.0, 0.12, 2.0],
    ]) {
      const rail = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(rw, 1.0, rd)),
        safetyYellowMat,
      );
      rail.position.set(rx, L.upperY + 0.5, rz);
      g.add(rail);
    }

    // 5. Industrial Staircases (Floor 1 -> Floor 2, AND Floor 2 -> Rooftop!)
    // Staircase well sits along East wall: x = 199.5..203.2, z = -244 -> -258
    const buildFlight = (xCenter: number, zStart: number, zEnd: number, yStart: number, yEnd: number, stepsCount: number, tagPrefix: string) => {
      for (let s = 0; s < stepsCount; s++) {
        const t = (s + 0.5) / stepsCount;
        const sz = THREE.MathUtils.lerp(zStart, zEnd, t);
        const sy = THREE.MathUtils.lerp(yStart, yEnd, t);
        const stepMesh = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(3.4, 0.24, Math.abs(zEnd - zStart) / stepsCount + 0.12)),
          charcoalMat,
        );
        stepMesh.position.set(xCenter, sy - 0.12, sz);
        g.add(stepMesh);
        this.addBox(`${tagPrefix}-${s}`, xCenter, sy - 0.24, sz, 3.4, 0.24, 1.35, 'ramp', false);
      }
    };
    buildFlight(201.4, -243.5, -257.5, L.groundY, L.upperY, 16, 'mcfd1-stair-f1');
    buildFlight(201.4, -243.5, -257.5, L.upperY, L.roofY, 14, 'mcfd1-stair-f2');

    // 6. Floor 2 Slab (Split cleanly around Stairwell & Fire Pole Shaft! top = L.upperY = 6.22)
    const slabH = 0.34;
    const f2Slabs: [number, number, number, number, string][] = [
      [170.8, -253.0, 29.6, 26.6, 'f2-west'], // x in [156..185.6], z in [-266.3..-239.7]
      [191.8, -245.35, 12.4, 11.3, 'f2-mid-s'], // x in [185.6..198], z in [-251..-239.7]
      [191.8, -259.65, 12.4, 13.3, 'f2-mid-n'], // x in [185.6..198], z in [-266.3..-253]
      [192.7, -252.0, 10.6, 2.0, 'f2-pole-br'], // x in [187.4..198], z in [-253..-251]
      [201.0, -262.15, 6.0, 8.3, 'f2-east-n'], // x in [198..204], z in [-266.3..-258]
      [201.0, -241.35, 6.0, 3.3, 'f2-east-s'], // x in [198..204], z in [-243..-239.7]
    ];
    for (const [sx, sz, sw, sd, sid] of f2Slabs) {
      const m = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(sw, slabH, sd)),
        interiorFloorMat,
      );
      m.position.set(sx, L.upperY - slabH * 0.5, sz);
      m.receiveShadow = true;
      g.add(m);
      this.addBox(`mcfd1-${sid}`, sx, L.upperY - slabH, sz, sw, slabH, sd, 'floor');
    }

    // Floor 2 Perimeter Walls (y = 6.22 .. 10.9, H = 4.68m)
    const f2WallH = 4.68;
    for (const [wx, wz, ww, wd, wid] of [
      [156.2, -253.0, 0.6, 26.8, 'f2-wall-w'],
      [204.2, -253.0, 0.6, 26.8, 'f2-wall-e'],
      [180.2, -266.1, 48.0, 0.6, 'f2-wall-n'],
      [180.2, -239.9, 48.0, 0.6, 'f2-wall-s'],
    ] as [number, number, number, number, string][]) {
      const wMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(ww, f2WallH, wd)),
        brickMat,
      );
      wMesh.position.set(wx, L.upperY + f2WallH * 0.5, wz);
      wMesh.castShadow = true;
      g.add(wMesh);
      this.addBox(`mcfd1-${wid}`, wx, L.upperY, wz, ww, f2WallH, wd, 'wall');
    }
    // Panoramic upper glass window ribbon on South facade overlooking North Belt Ave
    const f2Glass = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(38, 2.2, 0.66)),
      this.materials.glassStorefront,
    );
    f2Glass.position.set(178, L.upperY + 2.4, -239.9);
    g.add(f2Glass);

    // 7. Floor 2 Living Quarters Interiors!
    // (a) Firehouse Kitchen & Dining Hall (x in [172..185], z in [-256..-242])
    const diningTable = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.2, 0.85, 6.2)),
      woodMat,
    );
    diningTable.position.set(177.5, L.upperY + 0.42, -248.5);
    g.add(diningTable);
    this.addBox('mcfd1-dining-table', 177.5, L.upperY, -248.5, 2.2, 0.85, 6.2, 'prop');
    for (const bx of [175.8, 179.2]) {
      const bench = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.55, 0.48, 5.6)),
        woodMat,
      );
      bench.position.set(bx, L.upperY + 0.24, -248.5);
      g.add(bench);
    }
    // Kitchen counter + stainless stove + double fridge against partition
    const kitchenCounter = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(6.8, 0.96, 1.2)),
      creamPanelMat,
    );
    kitchenCounter.position.set(178, L.upperY + 0.48, -241.2);
    const stove = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.6, 1.0, 1.25)),
      this.materials.brushedAluminum,
    );
    stove.position.set(182.6, L.upperY + 0.5, -241.2);
    const fridge = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.5, 2.35, 1.2)),
      this.materials.brushedAluminum,
    );
    fridge.position.set(173.4, L.upperY + 1.18, -241.2);
    g.add(kitchenCounter, stove, fridge);

    // (b) Dayroom Lounge (x in [158..170], z in [-254..-242])
    const sofaMain = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(5.2, 0.88, 1.4)),
      charcoalMat,
    );
    sofaMain.position.set(164.5, L.upperY + 0.44, -246.5);
    const coffeeTable = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.8, 0.48, 1.2)),
      woodMat,
    );
    coffeeTable.position.set(164.5, L.upperY + 0.24, -243.5);
    const dayTv = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(4.2, 2.1)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: this.tvTex })),
    );
    dayTv.position.set(164.5, L.upperY + 2.4, -240.3);
    dayTv.rotation.y = Math.PI;
    const poolTable = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.8, 0.85, 1.7)),
      woodMat,
    );
    poolTable.position.set(164.5, L.upperY + 0.42, -251.5);
    const poolTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.5, 0.08, 1.4)),
      poolFeltMat,
    );
    poolTop.position.set(164.5, L.upperY + 0.88, -251.5);
    g.add(sofaMain, coffeeTable, dayTv, poolTable, poolTop);
    this.addBox('mcfd1-pooltable', 164.5, L.upperY, -251.5, 2.8, 0.9, 1.7, 'prop');

    // (c) Bunk Dormitory (x in [158..180], z in [-265..-258])
    for (let b = 0; b < 4; b++) {
      const bx = 160 + b * 5.2;
      const frame = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(2.3, 2.1, 1.35)),
        charcoalMat,
      );
      frame.position.set(bx, L.upperY + 1.05, -264.2);
      const mattLo = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(2.15, 0.22, 1.25)),
        mattressMat,
      );
      mattLo.position.set(bx, L.upperY + 0.52, -264.2);
      const mattHi = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(2.15, 0.22, 1.25)),
        mattressMat,
      );
      mattHi.position.set(bx, L.upperY + 1.65, -264.2);
      g.add(frame, mattLo, mattHi);
      this.addBox(`mcfd1-bunk-${b}`, bx, L.upperY, -264.2, 2.3, 2.1, 1.35, 'prop');
    }

    // (d) Gym & Chief Office (x in [188..197], z in [-264..-242])
    const treadmill1 = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.1, 1.3, 2.2)),
      charcoalMat,
    );
    treadmill1.position.set(190.5, L.upperY + 0.65, -261.0);
    const treadmill2 = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.1, 1.3, 2.2)),
      charcoalMat,
    );
    treadmill2.position.set(193.0, L.upperY + 0.65, -261.0);
    const chiefDesk = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.8, 0.85, 1.4)),
      woodMat,
    );
    chiefDesk.position.set(192.5, L.upperY + 0.42, -245.5);
    const chiefMapBoard = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(3.8, 1.9)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: this.trackTex(createFireDistrictMapTexture()) })),
    );
    chiefMapBoard.position.set(192.5, L.upperY + 2.35, -240.3);
    chiefMapBoard.rotation.y = Math.PI;
    g.add(treadmill1, treadmill2, chiefDesk, chiefMapBoard);

    // 8. Rooftop Slab & Illuminated MCFD Helipad (roofY = 11.22, leaving Stairwell open!)
    const roofSlabs: [number, number, number, number, string][] = [
      [177.0, -253.0, 42.0, 26.8, 'roof-main'], // x in [156..198], z in [-266.4..-239.6]
      [201.0, -262.15, 6.0, 8.3, 'roof-e-n'],
      [201.0, -241.35, 6.0, 3.3, 'roof-e-s'],
    ];
    for (const [rx, rz, rw, rd, rid] of roofSlabs) {
      const m = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(rw, 0.34, rd)),
        charcoalMat,
      );
      m.position.set(rx, L.roofY - 0.17, rz);
      m.receiveShadow = true;
      g.add(m);
      this.addBox(`mcfd1-${rid}`, rx, L.roofY - 0.34, rz, rw, 0.34, rd, 'roof');
    }
    // Roof safety parapet
    for (const [px, pz, pw, pd, pid] of [
      [156.2, -253.0, 0.45, 26.8, 'par-w'],
      [204.2, -253.0, 0.45, 26.8, 'par-e'],
      [180.2, -266.2, 48.0, 0.45, 'par-n'],
      [180.2, -239.8, 48.0, 0.45, 'par-s'],
    ] as [number, number, number, number, string][]) {
      const p = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(pw, 0.95, pd)),
        creamPanelMat,
      );
      p.position.set(px, L.roofY + 0.48, pz);
      g.add(p);
      this.addBox(`mcfd1-${pid}`, px, L.roofY, pz, pw, 0.95, pd, 'wall');
    }

    // Illuminated Helipad (x=169, y=11.34, z=-253)
    const padDisc = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(8.2, 8.2, 0.22, 24)),
      charcoalMat,
    );
    padDisc.position.set(L.helipad.x, L.roofY + 0.11, L.helipad.z);
    const padRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(7.7, 0.2, 6, 28)),
      this.beaconMat,
    );
    padRing.rotation.x = Math.PI / 2;
    padRing.position.set(L.helipad.x, L.roofY + 0.24, L.helipad.z);
    const hLeft = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.75, 0.06, 5.4)), safetyYellowMat);
    hLeft.position.set(L.helipad.x - 1.75, L.roofY + 0.25, L.helipad.z);
    const hRight = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.75, 0.06, 5.4)), safetyYellowMat);
    hRight.position.set(L.helipad.x + 1.75, L.roofY + 0.25, L.helipad.z);
    const hMid = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.5, 0.06, 0.75)), safetyYellowMat);
    hMid.position.set(L.helipad.x, L.roofY + 0.25, L.helipad.z);
    g.add(padDisc, padRing, hLeft, hRight, hMid);

    // Rooftop Red Water Reserve Tanks & HVAC Units
    for (const tz of [-244, -249]) {
      const tank = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(1.4, 1.4, 2.5, 14)),
        safetyRedMat,
      );
      tank.position.set(187, L.roofY + 1.25, tz);
      g.add(tank);
      this.addBox(`mcfd1-rooftank-${tz}`, 187, L.roofY, tz, 2.8, 2.5, 2.8, 'prop');
    }

    // 9. 4-Story Hose Drying & Training Tower (x=201.5, z=-266.5, H=19.5m)
    const hoseTower = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(6.8, 19.5, 6.6)),
      brickMat,
    );
    hoseTower.position.set(201.5, 9.75, -267.0);
    hoseTower.castShadow = true;
    const towerGlass = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.5, 15.5, 0.24)),
      this.materials.glassStorefront,
    );
    towerGlass.position.set(201.5, 10.2, -263.65);
    const towerCrown = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(7.2, 0.45, 7.0)),
      this.beaconMat,
    );
    towerCrown.position.set(201.5, 19.7, -267.0);
    g.add(hoseTower, towerGlass, towerCrown);
    this.addBox('mcfd1-hosetower', 201.5, 0, -267.0, 6.8, 19.8, 6.6, 'building');

    // Illuminated MCFD HQ Banner & Forecourt Monument + Memorial Bell
    const facadeTex = this.trackTex(
      createFireSignTexture(
        'MERIDIAN CITY FIRE DEPARTMENT',
        'STATION 01 HQ · ENGINE · RESCUE TOW · AERO VTOL',
        '#1a0808',
        '#ef4444',
        '#facc15',
      ),
    );
    const facadeSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(24.0, 3.6)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: facadeTex })),
    );
    facadeSign.position.set(175, 9.1, -239.48);
    facadeSign.rotation.y = Math.PI;
    g.add(facadeSign);

    const bladeTex = this.trackTex(
      createFireSignTexture('MCFD HQ', 'STATION 01', '#7f1d1d', '#facc15', '#ffffff', 512, 224),
    );
    const bladeSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(5.6, 2.2)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: bladeTex })),
    );
    bladeSign.position.set(201.5, 17.5, -263.48);
    bladeSign.rotation.y = Math.PI;
    g.add(bladeSign);

    // Forecourt Monument + Interactive Memorial Bell Pedestal + Drill Hydrant
    const monPlinth = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(6.2, 2.2, 0.7)),
      brickMat,
    );
    monPlinth.position.set(194.2, 1.1, -226.5);
    const monSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(5.6, 1.5)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: facadeTex })),
    );
    monSign.position.set(194.2, 1.2, -226.1);
    monSign.rotation.y = Math.PI;
    g.add(monPlinth, monSign);
    this.addBox('mcfd1-monument', 194.2, 0, -226.5, 6.2, 2.2, 0.7, 'prop');

    // Interactive Fire Station Bell Pedestal (x=194.0, z=-234.5)
    const bellBase = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.0, 1.1, 1.0)),
      brickMat,
    );
    bellBase.position.set(L.bellPedestalPos.x, L.groundY + 0.55, L.bellPedestalPos.z);
    const bellDome = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.38, 0.45, 14)),
      brassMat,
    );
    bellDome.position.set(L.bellPedestalPos.x, L.groundY + 1.32, L.bellPedestalPos.z);
    g.add(bellBase, bellDome);
    this.addBox('mcfd1-bell', L.bellPedestalPos.x, L.groundY, L.bellPedestalPos.z, 1.0, 1.55, 1.0, 'prop');

    // Exterior Drill Hydrant & Warm Interior Lighting
    const hydBody = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 0.95, 10)),
      safetyRedMat,
    );
    hydBody.position.set(154.0, 0.7, -234.0);
    g.add(hydBody);
  }

  private buildStation2Eastside(): void {
    const L = MCFD_STATION_LAYOUT.station2;
    const brickMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.76, metalness: 0.1 }),
    );
    const creamPanelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.45, metalness: 0.2 }),
    );
    const charcoalMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.56, metalness: 0.35 }),
    );
    const safetyRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.36 }),
    );
    const safetyYellowMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, metalness: 0.25 }),
    );
    const g = this.station2Root;

    // Ground Apron (x in [468..516], z in [186..232]) connecting North onto South Freight Bypass z=182
    const apron = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(48, 0.22, 46)),
      this.materials.sidewalk,
    );
    apron.position.set(492, 0.11, 209);
    apron.receiveShadow = true;
    g.add(apron);
    this.addBox('mcfd2-ground', 492, 0, 209, 48, 0.22, 46, 'sidewalk', false);

    const driveApron = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(24, 0.06, 18)),
      this.materials.asphalt,
    );
    driveApron.position.set(490, 0.21, 190);
    g.add(driveApron);

    const wallH = 5.8;
    // West outer wall (x=478) & East outer wall (x=514)
    const westWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.6, wallH, 26.8)), brickMat);
    westWall.position.set(478.2, L.groundY + wallH * 0.5, 211);
    westWall.castShadow = true;
    const eastWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.6, wallH, 26.8)), brickMat);
    eastWall.position.set(513.8, L.groundY + wallH * 0.5, 211);
    eastWall.castShadow = true;
    const southWatchWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(14.6, wallH, 0.6)), brickMat);
    southWatchWall.position.set(506.5, L.groundY + wallH * 0.5, 224);
    g.add(westWall, eastWall, southWatchWall);
    this.addBox('mcfd2-wall-w', 478.2, L.groundY, 211, 0.6, wallH, 26.8, 'wall');
    this.addBox('mcfd2-wall-e', 513.8, L.groundY, 211, 0.6, wallH, 26.8, 'wall');
    this.addBox('mcfd2-wall-s', 506.5, L.groundY, 224, 14.6, wallH, 0.6, 'wall');

    // Partition wall between bays (x=499) with middle open doorway
    for (const [dz, dl, pid] of [
      [201.5, 7.0, 'div-n'],
      [220.5, 7.0, 'div-s'],
    ] as [number, number, string][]) {
      const m = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.5, wallH, dl)), creamPanelMat);
      m.position.set(499.0, L.groundY + wallH * 0.5, dz);
      g.add(m);
      this.addBox(`mcfd2-${pid}`, 499.0, L.groundY, dz, 0.5, wallH, dl, 'wall');
    }

    // North & South Apparatus Piers & Motorized Roll-Up Doors
    const pierXs = [479.4, 489.5, 499.0];
    for (const pz of [L.frontDoorZ, L.rearDoorZ]) {
      for (const px of pierXs) {
        const pier = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.5, wallH, 0.7)), creamPanelMat);
        pier.position.set(px, L.groundY + wallH * 0.5, pz);
        g.add(pier);
        this.addBox(`mcfd2-pier-${pz}-${px}`, px, L.groundY, pz, 1.5, wallH, 0.7, 'wall');
      }
      const hdr = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(20.5, 1.4, 0.7)), safetyRedMat);
      hdr.position.set(489.0, L.groundY + 5.1, pz);
      g.add(hdr);
      this.addBox(`mcfd2-hdr-${pz}`, 489.0, L.groundY + 4.4, pz, 20.5, 1.4, 0.7, 'wall');
    }

    L.bays.forEach((bx, bi) => {
      for (const [endName, pz] of [
        ['front', L.frontDoorZ],
        ['rear', L.rearDoorZ],
      ] as ['front' | 'rear', number][]) {
        const panel = new THREE.Group();
        panel.userData.noMerge = true;
        const doorH = 4.35;
        const doorW = 7.2;
        const base = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(doorW, doorH, 0.16)), safetyRedMat);
        base.position.y = doorH * 0.5;
        const trim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(doorW, 0.25, 0.22)), safetyYellowMat);
        trim.position.y = 0.15;
        panel.add(base, trim);
        panel.position.set(bx.x, L.groundY, pz);
        g.add(panel);

        const colId = `mcfd2-baydoor-${endName}-${bi}`;
        this.addBox(colId, bx.x, L.groundY, pz, doorW, doorH, 0.25, 'door', false);
        this.garageDoors.push({
          id: colId,
          stationId: 's2',
          x: bx.x,
          y: L.groundY,
          z: pz,
          doorHeight: doorH,
          panel,
          colliderId: colId,
          openProgress: 0,
          holdTimer: 0,
        });
      }
    });

    // North Lobby Wall & Automatic Sliding Glass Entrance (x=506.5, z=198)
    for (const [fx, fw, fid] of [
      [501.5, 4.8, 'lob-w'],
      [511.5, 4.8, 'lob-e'],
    ] as [number, number, string][]) {
      const m = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(fw, wallH, 0.6)), brickMat);
      m.position.set(fx, L.groundY + wallH * 0.5, L.frontDoorZ);
      g.add(m);
      this.addBox(`mcfd2-${fid}`, fx, L.groundY, L.frontDoorZ, fw, wallH, 0.6, 'wall');
    }
    const l2 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.7, 2.85, 0.14)), this.materials.glassStorefront);
    l2.userData.noMerge = true;
    l2.position.set(506.5 - 0.85, L.groundY + 1.45, L.frontDoorZ);
    const r2 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.7, 2.85, 0.14)), this.materials.glassStorefront);
    r2.userData.noMerge = true;
    r2.position.set(506.5 + 0.85, L.groundY + 1.45, L.frontDoorZ);
    g.add(l2, r2);
    this.addBox('mcfd2-lobby-door', 506.5, L.groundY, L.frontDoorZ, 3.4, 2.9, 0.25, 'door', false);
    this.slidingDoors.push({
      id: 'mcfd2-lobby-door',
      x: 506.5,
      y: L.groundY,
      z: L.frontDoorZ,
      axis: 'x',
      leftLeaf: l2,
      rightLeaf: r2,
      baseOffset: 506.5,
      slideDist: 1.4,
      colliderId: 'mcfd2-lobby-door',
      openProgress: 0,
      holdTimer: 0,
    });

    // Station 2 Watch Desk, Screen, Kitchenette, Cots & Roof
    const desk = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.4, 1.0, 1.2)), charcoalMat);
    desk.position.set(505.5, L.groundY + 0.5, 204.5);
    const screen = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(4.2, 2.0)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: this.dispatchTex })),
    );
    screen.position.set(499.32, L.groundY + 2.6, 211.0);
    screen.rotation.y = Math.PI / 2;
    const cot1 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.1, 0.65, 1.1)), charcoalMat);
    cot1.position.set(509.5, L.groundY + 0.32, 219.5);
    const cot2 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.1, 0.65, 1.1)), charcoalMat);
    cot2.position.set(509.5, L.groundY + 0.32, 222.0);
    g.add(desk, screen, cot1, cot2);
    this.addBox('mcfd2-desk', 505.5, L.groundY, 204.5, 3.4, 1.0, 1.2, 'prop');

    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(36.2, 0.45, 27.2)), charcoalMat);
    roof.position.set(496.0, L.groundY + wallH + 0.22, 211.0);
    roof.castShadow = true;
    g.add(roof);
    this.addBox('mcfd2-roof', 496.0, L.groundY + wallH, 211.0, 36.2, 0.45, 27.2, 'roof');

    const s2SignTex = this.trackTex(
      createFireSignTexture(
        'MCFD STATION 02 · EASTSIDE',
        'INDUSTRIAL & HARBOR BATTALION · RESCUE TOW',
        '#1a0808',
        '#ef4444',
        '#facc15',
      ),
    );
    const s2Sign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(18.0, 2.8)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: s2SignTex })),
    );
    s2Sign.position.set(494.0, L.groundY + wallH - 0.1, 197.5);
    g.add(s2Sign);

    const klaxonS2 = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.28, 10, 8)), this.klaxonMat);
    klaxonS2.userData.noMerge = true;
    klaxonS2.position.set(494.0, 5.2, 201.0);
    g.add(klaxonS2);
    this.klaxonDomes.push(klaxonS2);
  }

  private buildStationCrew(): void {
    const S1 = MCFD_STATION_LAYOUT.station1;
    const S2 = MCFD_STATION_LAYOUT.station2;

    interface CrewSpec {
      id: string;
      stationId: 's1' | 's2';
      role: 'turnout' | 'station_polo' | 'chief' | 'medic' | 'civilian';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pose: HumanoidPose;
      waypoints?: { x: number; y: number; z: number }[];
      speed?: number;
      isCommuter?: boolean;
      shiftDelay?: number;
      scrambleTarget?: { x: number; y: number; z: number };
    }

    const specs: CrewSpec[] = [
      // Station 01 HQ Staff
      {
        id: 's1-watch-1',
        stationId: 's1',
        role: 'station_polo',
        x: 190.5,
        y: S1.groundY,
        z: -248.2,
        yaw: -Math.PI * 0.4,
        pose: 'interact',
        scrambleTarget: { x: 181.5, y: S1.groundY, z: -244 },
      },
      {
        id: 's1-bay-mech-1',
        stationId: 's1',
        role: 'turnout',
        x: 158.8,
        y: S1.groundY,
        z: -250.0,
        yaw: Math.PI / 2,
        pose: 'interact',
        waypoints: [
          { x: 158.5, y: S1.groundY, z: -244.0 },
          { x: 158.5, y: S1.groundY, z: -259.5 },
          { x: 165.0, y: S1.groundY, z: -259.5 },
        ],
        speed: 1.55,
        scrambleTarget: { x: 164.0, y: S1.groundY, z: -248.0 },
      },
      {
        id: 's1-medic-1',
        stationId: 's1',
        role: 'medic',
        x: 182.2,
        y: S1.groundY,
        z: -255.0,
        yaw: -Math.PI / 2,
        pose: 'phone',
        scrambleTarget: { x: 181.0, y: S1.groundY, z: -251.0 },
      },
      {
        id: 's1-chef-f2',
        stationId: 's1',
        role: 'station_polo',
        x: 178.0,
        y: S1.upperY,
        z: -242.5,
        yaw: Math.PI,
        pose: 'interact',
        scrambleTarget: { x: S1.firePoleTopPos.x, y: S1.upperY, z: S1.firePoleTopPos.z },
      },
      {
        id: 's1-diner-f2',
        stationId: 's1',
        role: 'station_polo',
        x: 176.0,
        y: S1.upperY,
        z: -248.5,
        yaw: Math.PI / 2,
        pose: 'sit',
        scrambleTarget: { x: S1.firePoleTopPos.x, y: S1.upperY, z: S1.firePoleTopPos.z },
      },
      {
        id: 's1-dayroom-f2',
        stationId: 's1',
        role: 'station_polo',
        x: 164.5,
        y: S1.upperY,
        z: -247.5,
        yaw: 0,
        pose: 'sit',
        scrambleTarget: { x: S1.firePoleTopPos.x, y: S1.upperY, z: S1.firePoleTopPos.z },
      },
      {
        id: 's1-gym-f2',
        stationId: 's1',
        role: 'station_polo',
        x: 190.5,
        y: S1.upperY,
        z: -259.5,
        yaw: Math.PI,
        pose: 'walk',
        waypoints: [
          { x: 190.5, y: S1.upperY, z: -259.2 },
          { x: 193.0, y: S1.upperY, z: -259.2 },
        ],
        speed: 1.4,
        scrambleTarget: { x: S1.firePoleTopPos.x, y: S1.upperY, z: S1.firePoleTopPos.z },
      },
      {
        id: 's1-chief-f2',
        stationId: 's1',
        role: 'chief',
        x: 192.5,
        y: S1.upperY,
        z: -243.5,
        yaw: 0,
        pose: 'talk',
      },
      // Commuting / shift-rotating Firefighters (arrive along North Belt sidewalk -> enter lobby -> close off shift)
      {
        id: 's1-commuter-1',
        stationId: 's1',
        role: 'station_polo',
        x: 194.2,
        y: S1.groundY,
        z: -234.0,
        yaw: Math.PI,
        pose: 'walk',
        isCommuter: true,
        shiftDelay: 4.0,
      },
      {
        id: 's1-commuter-2',
        stationId: 's1',
        role: 'turnout',
        x: 158.0,
        y: S1.groundY,
        z: -245.5,
        yaw: 0,
        pose: 'idle',
        isCommuter: true,
        shiftDelay: 32.0,
      },
      // Station 02 Eastside Staff
      {
        id: 's2-watch-1',
        stationId: 's2',
        role: 'station_polo',
        x: 505.5,
        y: S2.groundY,
        z: 206.0,
        yaw: -Math.PI / 2,
        pose: 'interact',
        scrambleTarget: { x: 497.0, y: S2.groundY, z: 208.0 },
      },
      {
        id: 's2-bay-1',
        stationId: 's2',
        role: 'turnout',
        x: 481.2,
        y: S2.groundY,
        z: 211.0,
        yaw: Math.PI / 2,
        pose: 'walk',
        waypoints: [
          { x: 481.2, y: S2.groundY, z: 204.0 },
          { x: 481.2, y: S2.groundY, z: 218.0 },
        ],
        speed: 1.5,
        scrambleTarget: { x: 485.0, y: S2.groundY, z: 205.0 },
      },
      {
        id: 's2-lounge-1',
        stationId: 's2',
        role: 'station_polo',
        x: 508.5,
        y: S2.groundY,
        z: 216.5,
        yaw: Math.PI,
        pose: 'sit',
        scrambleTarget: { x: 497.0, y: S2.groundY, z: 212.0 },
      },
      {
        id: 's2-commuter-1',
        stationId: 's2',
        role: 'station_polo',
        x: 506.5,
        y: S2.groundY,
        z: 212.0,
        yaw: Math.PI,
        pose: 'idle',
        isCommuter: true,
        shiftDelay: 18.0,
      },
    ];

    specs.forEach((sp, idx) => {
      const rig = new HumanoidRig(
        this.characterPool,
        makeFirefighterAppearance(sp.role, idx),
        false,
      );
      rig.setCharacterQuality(this.characterQuality);
      rig.root.position.set(sp.x, sp.y, sp.z);
      rig.root.rotation.y = sp.yaw;
      this.root.add(rig.root);

      this.staff.push({
        id: sp.id,
        stationId: sp.stationId,
        rig,
        position: new THREE.Vector3(sp.x, sp.y, sp.z),
        homePos: new THREE.Vector3(sp.x, sp.y, sp.z),
        yaw: sp.yaw,
        homeYaw: sp.yaw,
        pose: sp.pose,
        waypoints: sp.waypoints,
        wpIdx: 0,
        walkSpeed: sp.speed ?? 1.65,
        pauseTimer: 0,
        lodAccum: (idx % 4) * 0.04,
        isCommuter: sp.isCommuter,
        shiftPhase: sp.isCommuter && sp.shiftDelay && sp.shiftDelay < 10 ? 'commuting_in' : 'on_duty',
        shiftTimer: sp.shiftDelay ?? 40,
        scrambleTimer: 0,
        scrambleTarget: sp.scrambleTarget,
      });
    });
  }

  public setCharacterQuality(level: CharacterQualityLevel): void {
    this.characterQuality = level;
    for (const s of this.staff) {
      s.rig.setCharacterQuality(level);
    }
  }

  public triggerStationAlarm(stationId: 's1' | 's2', withSound = true): void {
    if (stationId === 's1') {
      this.s1AlarmTimer = 7.5;
      this.triggerGarageDoorOpenNear(170.5, MCFD_STATION_LAYOUT.station1.frontDoorZ);
    } else {
      this.s2AlarmTimer = 7.5;
      this.triggerGarageDoorOpenNear(490.0, MCFD_STATION_LAYOUT.station2.frontDoorZ);
    }
    for (const s of this.staff) {
      if (s.stationId === stationId && s.scrambleTarget && s.shiftPhase === 'on_duty') {
        s.scrambleTimer = 6.5;
      }
    }
    if (withSound) {
      this.sound.playDispatchChime(1);
    }
  }

  public triggerGarageDoorOpenNear(x: number, z: number): void {
    for (const d of this.garageDoors) {
      if (Math.hypot(d.x - x, d.z - z) < 16) {
        d.holdTimer = Math.max(d.holdTimer, 3.8);
      }
    }
  }

  public getInteractPrompt(playerPos: THREE.Vector3): string | null {
    const S1 = MCFD_STATION_LAYOUT.station1;
    const S2 = MCFD_STATION_LAYOUT.station2;

    if (
      Math.hypot(playerPos.x - S1.watchConsolePos.x, playerPos.z - S1.watchConsolePos.z) < 2.6 &&
      Math.abs(playerPos.y - S1.watchConsolePos.y) < 2.2
    ) {
      return 'E · MCFD HQ 911 Command & Test Klaxon';
    }
    if (
      Math.hypot(playerPos.x - S1.firePoleTopPos.x, playerPos.z - S1.firePoleTopPos.z) < 2.4 &&
      Math.abs(playerPos.y - S1.firePoleTopPos.y) < 2.4
    ) {
      return 'E · Slide Fire Pole to Apparatus Bay';
    }
    if (
      Math.hypot(playerPos.x - S1.bellPedestalPos.x, playerPos.z - S1.bellPedestalPos.z) < 2.5 &&
      Math.abs(playerPos.y - S1.bellPedestalPos.y) < 2.2
    ) {
      return 'E · Ring MCFD Honor Bell';
    }
    if (
      Math.hypot(playerPos.x - S2.watchConsolePos.x, playerPos.z - S2.watchConsolePos.z) < 2.6 &&
      Math.abs(playerPos.y - S2.watchConsolePos.y) < 2.2
    ) {
      return 'E · Station 02 Dispatch Console';
    }
    return null;
  }

  public tryInteract(
    playerPos: THREE.Vector3,
    status: McfdLiveStatus,
    onSlideFirePole?: (targetX: number, targetY: number, targetZ: number) => void,
  ): string | null {
    const S1 = MCFD_STATION_LAYOUT.station1;
    const S2 = MCFD_STATION_LAYOUT.station2;

    if (
      Math.hypot(playerPos.x - S1.watchConsolePos.x, playerPos.z - S1.watchConsolePos.z) < 2.6 &&
      Math.abs(playerPos.y - S1.watchConsolePos.y) < 2.2
    ) {
      this.triggerStationAlarm('s1', true);
      return `MCFD HQ · Active Calls ${status.activeWorldRescues} | Engines Out ${status.activeFireEngines} | Rescues ${status.rescuesCompleted}`;
    }

    if (
      this.firePoleCooldown <= 0 &&
      Math.hypot(playerPos.x - S1.firePoleTopPos.x, playerPos.z - S1.firePoleTopPos.z) < 2.4 &&
      Math.abs(playerPos.y - S1.firePoleTopPos.y) < 2.4
    ) {
      this.firePoleCooldown = 1.4;
      this.sound.playLandThud(5.5);
      onSlideFirePole?.(
        S1.firePoleBottomPos.x,
        S1.firePoleBottomPos.y + 0.05,
        S1.firePoleBottomPos.z,
      );
      return 'Slid down MCFD Fire Pole to Apparatus Hall';
    }

    if (
      this.bellCooldown <= 0 &&
      Math.hypot(playerPos.x - S1.bellPedestalPos.x, playerPos.z - S1.bellPedestalPos.z) < 2.5 &&
      Math.abs(playerPos.y - S1.bellPedestalPos.y) < 2.2
    ) {
      this.bellCooldown = 2.0;
      this.sound.playNewsChime();
      return 'MCFD Station 01 Honor Bell Rung';
    }

    if (
      Math.hypot(playerPos.x - S2.watchConsolePos.x, playerPos.z - S2.watchConsolePos.z) < 2.6 &&
      Math.abs(playerPos.y - S2.watchConsolePos.y) < 2.2
    ) {
      this.triggerStationAlarm('s2', true);
      return `MCFD Station 02 Eastside · Active Calls ${status.activeWorldRescues} | Total Saves ${status.rescuesCompleted}`;
    }

    return null;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    camera: THREE.Camera | null,
    dayFactor: number,
    liveStatus: McfdLiveStatus,
    extraActorPositions: readonly THREE.Vector3[],
    extraVehiclePositions: readonly THREE.Vector3[],
  ): void {
    this.elapsed += dt;
    this.firePoleCooldown = Math.max(0, this.firePoleCooldown - dt);
    this.bellCooldown = Math.max(0, this.bellCooldown - dt);
    this.s1AlarmTimer = Math.max(0, this.s1AlarmTimer - dt);
    this.s2AlarmTimer = Math.max(0, this.s2AlarmTimer - dt);

    const nightBoost = 1 + (1 - dayFactor) * 0.7;
    this.beaconMat.emissiveIntensity = (1.1 + Math.sin(this.elapsed * 3.4) * 0.35) * nightBoost;
    const alarmFlash = Math.sin(this.elapsed * 14) > 0;
    const anyAlarm = this.s1AlarmTimer > 0 || this.s2AlarmTimer > 0;
    this.klaxonMat.emissiveIntensity = anyAlarm && alarmFlash ? 2.6 : 0.28;

    this.dispatchRedrawAccum += dt;
    if (this.dispatchRedrawAccum >= 1.2) {
      this.dispatchRedrawAccum = 0;
      liveStatus.s1AlarmActive = this.s1AlarmTimer > 0;
      liveStatus.s2AlarmActive = this.s2AlarmTimer > 0;
      this.redrawDispatchScreen(liveStatus);
    }

    // 1. Motorized Roll-Up Apparatus Bay Doors
    for (const door of this.garageDoors) {
      door.holdTimer = Math.max(0, door.holdTimer - dt);
      let near = door.holdTimer > 0;
      if (!near && Math.abs(playerPos.y - door.y) < 3.4) {
        if (Math.hypot(playerPos.x - door.x, playerPos.z - door.z) < 4.5) near = true;
      }
      if (!near) {
        for (let i = 0; i < extraVehiclePositions.length; i++) {
          const vp = extraVehiclePositions[i];
          if (Math.hypot(vp.x - door.x, vp.z - door.z) < 9.5) {
            near = true;
            break;
          }
        }
      }
      if (!near) {
        for (let i = 0; i < extraActorPositions.length; i++) {
          const ap = extraActorPositions[i];
          if (Math.hypot(ap.x - door.x, ap.z - door.z) < 3.5) {
            near = true;
            break;
          }
        }
      }
      const target = near ? 1 : 0;
      door.openProgress = THREE.MathUtils.damp(door.openProgress, target, 5.5, dt);
      door.panel.position.y = door.y + door.openProgress * (door.doorHeight - 0.3);
      door.panel.scale.y = Math.max(0.08, 1 - door.openProgress * 0.85);
      this.collision.setBoxEnabled(door.colliderId, door.openProgress < 0.55);
    }

    // 2. Automatic Glass Lobby Sliding Doors
    for (const sd of this.slidingDoors) {
      sd.holdTimer = Math.max(0, sd.holdTimer - dt);
      let near = sd.holdTimer > 0;
      if (!near && Math.abs(playerPos.y - sd.y) < 2.8) {
        if (Math.hypot(playerPos.x - sd.x, playerPos.z - sd.z) < 3.8) near = true;
      }
      if (!near) {
        for (const s of this.staff) {
          if (
            s.rig.root.visible &&
            Math.abs(s.position.y - sd.y) < 2.0 &&
            Math.hypot(s.position.x - sd.x, s.position.z - sd.z) < 3.4
          ) {
            near = true;
            break;
          }
        }
      }
      const target = near ? 1 : 0;
      sd.openProgress = THREE.MathUtils.damp(sd.openProgress, target, 8.0, dt);
      const slide = sd.openProgress * sd.slideDist;
      sd.leftLeaf.position.x = sd.baseOffset - 0.86 - slide;
      sd.rightLeaf.position.x = sd.baseOffset + 0.86 + slide;
      this.collision.setBoxEnabled(sd.colliderId, sd.openProgress < 0.55);
    }

    // 3. Living Firefighter Jobs, Shifts, Commuters & Alarm Scrambles
    if (camera) {
      _projMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projMat);
    }
    const outlineDistSq =
      this.characterQuality === 'high' ? 24 * 24 : this.characterQuality === 'medium' ? 16 * 16 : -1;

    for (const s of this.staff) {
      const distSq = camera
        ? (s.position.x - camera.position.x) ** 2 + (s.position.z - camera.position.z) ** 2
        : 0;
      if (distSq > 98 * 98) {
        s.rig.root.visible = false;
        continue;
      }

      this.updateActorShiftOrTask(s, dt);

      if (s.shiftPhase === 'off_duty') {
        s.rig.root.visible = false;
        continue;
      }
      s.rig.root.visible = true;

      s.lodAccum += dt;
      if (distSq > 34 * 34 && s.lodAccum < 0.08) continue;
      const effDt = s.lodAccum;
      s.lodAccum = 0;

      if (camera) {
        _sphere.center.set(s.position.x, s.position.y + 0.9, s.position.z);
        if (!_frustum.intersectsSphere(_sphere)) {
          s.rig.root.visible = false;
          continue;
        }
      }

      const lod: DetailLevel = distSq < 22 * 22 ? 0 : distSq < 54 * 54 ? 1 : 2;
      s.rig.setDetailLevel(lod);
      s.rig.setOutlinesActive(lod === 0 && distSq <= outlineDistSq);

      const activeSpeed =
        s.scrambleTimer > 0
          ? 3.8
          : s.isCommuter && (s.shiftPhase === 'commuting_in' || s.shiftPhase === 'commuting_out')
            ? s.walkSpeed
            : s.waypoints && s.pauseTimer <= 0
              ? s.walkSpeed
              : 0;
      const animPose: HumanoidPose =
        s.scrambleTimer > 0
          ? 'run'
          : activeSpeed > 0.2
            ? 'walk'
            : s.pose;

      s.rig.root.position.copy(s.position);
      s.rig.root.rotation.y = s.yaw;
      s.rig.updatePose(effDt, animPose, activeSpeed, 0, 0);
    }
  }

  private updateActorShiftOrTask(s: FireStationActor, dt: number): void {
    // 1. Commuter Firefighters arriving at & leaving Station!
    if (s.isCommuter) {
      s.shiftTimer -= dt;
      const isS1 = s.stationId === 's1';
      const streetSpot = isS1 ? { x: 185, y: 0.14, z: -222 } : { x: 506.5, y: 0.14, z: 186 };
      const lobbyDoor = isS1 ? { x: 194.2, y: 0.22, z: -239.5 } : { x: 506.5, y: 0.22, z: 198.0 };
      const baySpot = isS1 ? { x: 158.2, y: 0.22, z: -246.5 } : { x: 505.5, y: 0.22, z: 212.0 };

      if (s.shiftPhase === 'on_duty' && s.shiftTimer <= 0) {
        s.shiftPhase = 'commuting_out';
        s.waypoints = [lobbyDoor, streetSpot];
        s.wpIdx = 0;
      } else if (s.shiftPhase === 'off_duty' && s.shiftTimer <= 0) {
        s.shiftPhase = 'commuting_in';
        s.position.set(streetSpot.x, streetSpot.y, streetSpot.z);
        s.waypoints = [lobbyDoor, baySpot];
        s.wpIdx = 0;
      }

      if (s.shiftPhase === 'commuting_in' || s.shiftPhase === 'commuting_out') {
        const target = s.waypoints?.[s.wpIdx];
        if (!target) return;
        const dx = target.x - s.position.x;
        const dz = target.z - s.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.55) {
          s.wpIdx++;
          if (s.wpIdx >= (s.waypoints?.length ?? 0)) {
            if (s.shiftPhase === 'commuting_in') {
              s.shiftPhase = 'on_duty';
              s.shiftTimer = 42 + Math.random() * 20;
              s.pose = 'interact';
              s.waypoints = undefined;
            } else {
              s.shiftPhase = 'off_duty';
              s.shiftTimer = 18 + Math.random() * 14;
              s.waypoints = undefined;
            }
          }
          return;
        }
        const step = Math.min(d, s.walkSpeed * dt);
        s.position.x += (dx / d) * step;
        s.position.z += (dz / d) * step;
        s.position.y = THREE.MathUtils.lerp(s.position.y, target.y, 1 - Math.exp(-8 * dt));
        s.yaw = Math.atan2(dx, dz);
        return;
      }
    }

    // 2. Klaxon Scramble Response -> Floor 2 crew sprint to Fire Pole & drop to Floor 1!
    if (s.scrambleTimer > 0 && s.scrambleTarget) {
      s.scrambleTimer -= dt;
      const dx = s.scrambleTarget.x - s.position.x;
      const dz = s.scrambleTarget.z - s.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.5) {
        const step = Math.min(d, 3.8 * dt);
        s.position.x += (dx / d) * step;
        s.position.z += (dz / d) * step;
        s.yaw = Math.atan2(dx, dz);
      } else if (
        s.stationId === 's1' &&
        Math.abs(s.position.y - MCFD_STATION_LAYOUT.station1.upperY) < 0.5
      ) {
        // Drop down the Brass Fire Pole to Apparatus Bay!
        s.position.y = MCFD_STATION_LAYOUT.station1.groundY;
      }
      if (s.scrambleTimer <= 0) {
        s.position.copy(s.homePos);
        s.yaw = s.homeYaw;
      }
      return;
    }

    // 3. Routine Station Patrol / Workout Waypoints
    if (s.waypoints && s.waypoints.length > 0) {
      if (s.pauseTimer > 0) {
        s.pauseTimer -= dt;
        return;
      }
      const wp = s.waypoints[s.wpIdx];
      const dx = wp.x - s.position.x;
      const dz = wp.z - s.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.4) {
        s.wpIdx = (s.wpIdx + 1) % s.waypoints.length;
        s.pauseTimer = 1.6 + (s.wpIdx % 2) * 1.4;
        return;
      }
      const step = Math.min(dist, s.walkSpeed * dt);
      s.position.x += (dx / dist) * step;
      s.position.z += (dz / dist) * step;
      s.position.y = wp.y;
      s.yaw = Math.atan2(dx, dz);
    }
  }

  public submitInteriorLights(
    pool: { submit: (x: number, y: number, z: number, color: number, intensity: number, distance?: number, decay?: number) => void },
    dayFactor: number,
  ): void {
    const intensity = THREE.MathUtils.lerp(1.5, 2.7, 1 - dayFactor);
    pool.submit(170.5, 5.2, -253, 0xffe4c4, intensity, 34, 1.5);
    pool.submit(175.0, 9.8, -250, 0xfef3c7, intensity * 0.9, 28, 1.5);
    pool.submit(496.0, 5.0, 211.0, 0xffe4c4, intensity * 0.95, 30, 1.5);
  }

  public dispose(): void {
    for (const s of this.staff) {
      s.rig.dispose();
    }
    this.staff.length = 0;
    for (const id of this.colliderIds) {
      this.collision.removeBox?.(id);
    }
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
