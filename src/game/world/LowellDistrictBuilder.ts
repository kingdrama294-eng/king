import * as THREE from 'three';
import { CollisionWorld } from '../physics/CollisionWorld';

export type LowellBlockId = 'market' | 'apartments' | 'park' | 'clocktower';

export const LOWELL_CENTER_X = -328;
export const LOWELL_CENTER_Z = 282;
export const LOWELL_HALF_SIZE = 68; // 136m × 136m: x [-396..-260], z [214..350]
export const LOWELL_CLOCKTOWER_TOP_Y = 35.4;
export const LOWELL_DOME_RADIUS = 84;
export const LOWELL_DOME_MAX_Y = 42;

export interface LowellBlockDef {
  id: LowellBlockId;
  name: string;
  center: THREE.Vector3;
  hazeSize: { w: number; d: number };
  nodePos: THREE.Vector3;
  pylonPositions: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  decoyCrowdPos: THREE.Vector3;
  civilianSpots: {
    pos: THREE.Vector3;
    yaw: number;
    task: 'sweep' | 'walk' | 'stand' | 'watch';
    looksUpward?: boolean;
    patrolDelta?: THREE.Vector3;
  }[];
  distractionSpots: THREE.Vector3[];
}

export const LOWELL_BLOCK_DEFS: readonly LowellBlockDef[] = [
  {
    id: 'market',
    name: 'The Market',
    center: new THREE.Vector3(-364, 0, 246),
    hazeSize: { w: 62, d: 62 },
    nodePos: new THREE.Vector3(-364, 0, 246),
    pylonPositions: [
      new THREE.Vector3(-384, 0, 229),
      new THREE.Vector3(-345, 0, 227),
      new THREE.Vector3(-383, 0, 266),
    ],
    decoyCrowdPos: new THREE.Vector3(-361, 0, 256),
    civilianSpots: [
      { pos: new THREE.Vector3(-354, 0, 236), yaw: Math.PI * 0.5, task: 'sweep' },
      { pos: new THREE.Vector3(-374, 0, 237), yaw: 0.2, task: 'walk', patrolDelta: new THREE.Vector3(0, 0, 18) },
      { pos: new THREE.Vector3(-352, 0, 255), yaw: -Math.PI * 0.6, task: 'stand' },
      { pos: new THREE.Vector3(-376, 0, 258), yaw: Math.PI * 0.25, task: 'sweep' },
      { pos: new THREE.Vector3(-363, 0, 262), yaw: Math.PI, task: 'stand' },
      { pos: new THREE.Vector3(-345, 0, 244), yaw: -Math.PI * 0.5, task: 'walk', patrolDelta: new THREE.Vector3(0, 0, -14) },
      { pos: new THREE.Vector3(-382, 0, 247), yaw: Math.PI * 0.5, task: 'sweep' },
    ],
    distractionSpots: [
      new THREE.Vector3(-357, 0.25, 241),
      new THREE.Vector3(-371, 0.25, 252),
      new THREE.Vector3(-348, 0.25, 233),
    ],
  },
  {
    id: 'apartments',
    name: 'The Apartments',
    center: new THREE.Vector3(-292, 0, 246),
    hazeSize: { w: 62, d: 62 },
    nodePos: new THREE.Vector3(-292, 0, 246),
    pylonPositions: [
      new THREE.Vector3(-271, 0, 228),
      new THREE.Vector3(-312, 0, 229),
      new THREE.Vector3(-271, 0, 265),
    ],
    decoyCrowdPos: new THREE.Vector3(-284, 0, 252),
    civilianSpots: [
      { pos: new THREE.Vector3(-284, 0, 239), yaw: -Math.PI * 0.35, task: 'sweep' },
      { pos: new THREE.Vector3(-301, 0, 240), yaw: Math.PI * 0.4, task: 'walk', patrolDelta: new THREE.Vector3(16, 0, 0) },
      { pos: new THREE.Vector3(-284, 0, 255), yaw: Math.PI, task: 'stand' },
      { pos: new THREE.Vector3(-303, 0, 256), yaw: 0, task: 'sweep' },
      { pos: new THREE.Vector3(-292, 0, 264), yaw: -Math.PI * 0.5, task: 'walk', patrolDelta: new THREE.Vector3(-12, 0, 0) },
      // Balcony / rooftop upward-looking watchers
      { pos: new THREE.Vector3(-278, 8.2, 234), yaw: -Math.PI * 0.65, task: 'watch', looksUpward: true },
      { pos: new THREE.Vector3(-306, 12.2, 234), yaw: Math.PI * 0.55, task: 'watch', looksUpward: true },
      { pos: new THREE.Vector3(-278, 12.2, 258), yaw: -Math.PI * 0.25, task: 'watch', looksUpward: true },
    ],
    distractionSpots: [
      new THREE.Vector3(-288, 0.25, 242),
      new THREE.Vector3(-299, 0.25, 251),
      new THREE.Vector3(-275, 0.25, 248),
    ],
  },
  {
    id: 'park',
    name: 'The Park',
    center: new THREE.Vector3(-364, 0, 318),
    hazeSize: { w: 62, d: 62 },
    nodePos: new THREE.Vector3(-364, 0, 318),
    pylonPositions: [
      new THREE.Vector3(-348, 0, 336),
      new THREE.Vector3(-382, 0, 335),
      new THREE.Vector3(-378, 0, 297),
    ],
    decoyCrowdPos: new THREE.Vector3(-355, 0, 305),
    civilianSpots: [
      { pos: new THREE.Vector3(-354, 0, 305), yaw: Math.PI * 0.8, task: 'stand' },
      { pos: new THREE.Vector3(-372, 0, 305), yaw: -0.4, task: 'sweep' },
      { pos: new THREE.Vector3(-350, 0, 325), yaw: Math.PI, task: 'walk', patrolDelta: new THREE.Vector3(-18, 0, 0) },
      { pos: new THREE.Vector3(-376, 0, 325), yaw: 0.3, task: 'stand' },
      { pos: new THREE.Vector3(-364, 0, 337), yaw: 0, task: 'sweep' },
      { pos: new THREE.Vector3(-387, 0.9, 312), yaw: Math.PI * 0.5, task: 'watch', looksUpward: true },
    ],
    distractionSpots: [
      new THREE.Vector3(-358, 0.25, 311),
      new THREE.Vector3(-372, 0.25, 327),
      new THREE.Vector3(-349, 0.25, 321),
    ],
  },
  {
    id: 'clocktower',
    name: 'Clocktower Square',
    center: new THREE.Vector3(-310, 0, 302),
    hazeSize: { w: 66, d: 66 },
    nodePos: new THREE.Vector3(-328, 0, 292),
    pylonPositions: [
      new THREE.Vector3(-310, 0, 286),
      new THREE.Vector3(-308, 0, 328),
      new THREE.Vector3(-278, 0, 312),
    ],
    decoyCrowdPos: new THREE.Vector3(-296, 0, 318),
    civilianSpots: [
      { pos: new THREE.Vector3(-316, 0, 296), yaw: Math.PI * 0.7, task: 'sweep' },
      { pos: new THREE.Vector3(-328, 0, 304), yaw: 0, task: 'stand' },
      { pos: new THREE.Vector3(-300, 0, 316), yaw: -Math.PI * 0.5, task: 'walk', patrolDelta: new THREE.Vector3(0, 0, -18) },
      { pos: new THREE.Vector3(-290, 0, 326), yaw: Math.PI * 0.3, task: 'sweep' },
      { pos: new THREE.Vector3(-284, 0, 302), yaw: Math.PI, task: 'stand' },
      { pos: new THREE.Vector3(-314, 0, 322), yaw: -0.5, task: 'stand' },
      // Rooftop terrace watcher on SE annex
      { pos: new THREE.Vector3(-274, 9.2, 330), yaw: -Math.PI * 0.75, task: 'watch', looksUpward: true },
    ],
    distractionSpots: [
      new THREE.Vector3(-320, 0.25, 299),
      new THREE.Vector3(-295, 0.25, 312),
      new THREE.Vector3(-282, 0.25, 322),
    ],
  },
];

function makeHoloMenuTexture(title: string, items: string[], accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(8, 16, 28, 0.86)';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 180);
  ctx.fillStyle = accent;
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 42);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '18px monospace';
  items.forEach((line, idx) => {
    ctx.fillText(line, 128, 84 + idx * 32);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeClockFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fefce8';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#0d9488';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const inner = i % 3 === 0 ? 78 : 88;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = i % 3 === 0 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * inner, 128 + Math.sin(a) * inner);
    ctx.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100);
    ctx.stroke();
  }
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Permanent open-world build of THE LOWELL DISTRICT and the restored LOWELL CLOCKTOWER.
 * Features 4 blocks (Market, Apartments, Park, Clocktower Square) built in a sleek 2030
 * meets warm lived-in heritage aesthetic.
 */
export class LowellDistrictBuilder {
  public readonly root = new THREE.Group();
  public readonly stealthCoverZones: { minX: number; maxX: number; minZ: number; maxZ: number; maxY: number }[] = [];

  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private texs: THREE.Texture[] = [];

  private clockHands: { hour: THREE.Mesh; minute: THREE.Mesh }[] = [];
  private laundryGroups: THREE.Group[] = [];
  private lanternMats: THREE.MeshStandardMaterial[] = [];
  private holoMenuMats: THREE.MeshBasicMaterial[] = [];
  private fountainJet: THREE.Mesh | null = null;
  private monorailTrain: THREE.Group | null = null;
  private recoveredCiviliansGroup = new THREE.Group();
  private recoveredCivilians: { group: THREE.Group; basePos: THREE.Vector3; radius: number; speed: number; phase: number }[] = [];
  private animTime = 0;
  private lastNightGlow = -1;
  private farHidden = false;

  constructor(scene: THREE.Scene, private readonly collisionWorld: CollisionWorld) {
    this.root.name = 'LowellDistrictPermanent';
    scene.add(this.root);

    this.buildBaseStreetsAndConnector();
    this.buildMarketBlock();
    this.buildApartmentsBlock();
    this.buildParkAndMonorailBlock();
    this.buildClocktowerSquare();
    this.buildSmartStreetLights();
    this.buildRecoveredCivilians();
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

  private addBoxCollider(
    id: string,
    cx: number,
    baseY: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    kind: 'building' | 'wall' | 'prop' = 'building',
  ): void {
    this.collisionWorld.addBox({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minY: baseY,
      maxY: baseY + h,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      tag: kind,
    });
  }

  private buildBaseStreetsAndConnector(): void {
    const cobbleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b3f4a,
        roughness: 0.9,
        metalness: 0.08,
      }),
    );
    const roadMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x262932,
        roughness: 0.92,
        metalness: 0.06,
      }),
    );
    const curbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6b7280,
        roughness: 0.85,
      }),
    );
    const trimTeal = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf }),
    );

    // Main district base apron (slightly raised above terrain y=0)
    const base = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(138, 0.14, 138)),
      cobbleMat,
    );
    base.position.set(LOWELL_CENTER_X, 0.03, LOWELL_CENTER_Z);
    base.receiveShadow = true;
    this.root.add(base);

    // Cross streets dividing the 4 blocks
    const nsStreet = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(11, 0.16, 138)),
      roadMat,
    );
    nsStreet.position.set(LOWELL_CENTER_X, 0.04, LOWELL_CENTER_Z);
    nsStreet.receiveShadow = true;
    this.root.add(nsStreet);

    const ewStreet = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(138, 0.16, 11)),
      roadMat,
    );
    ewStreet.position.set(LOWELL_CENTER_X, 0.04, LOWELL_CENTER_Z);
    ewStreet.receiveShadow = true;
    this.root.add(ewStreet);

    // Subtle glowing crosswalk strips at the 4 central intersections
    const stripGeo = this.trackGeo(new THREE.BoxGeometry(0.9, 0.18, 0.18));
    for (const side of [-1, 1]) {
      for (let k = -4; k <= 4; k += 2) {
        const s1 = new THREE.Mesh(stripGeo, trimTeal);
        s1.position.set(LOWELL_CENTER_X + k, 0.05, LOWELL_CENTER_Z + side * 20);
        this.root.add(s1);
        const s2 = new THREE.Mesh(stripGeo, trimTeal);
        s2.rotation.y = Math.PI * 0.5;
        s2.position.set(LOWELL_CENTER_X + side * 20, 0.05, LOWELL_CENTER_Z + k);
        this.root.add(s2);
      }
    }

    // Perimeter low stone bollards & welcoming heritage connector pointing NE to Lowell Entrance
    const connPad = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(74, 0.14, 12)),
      roadMat,
    );
    connPad.position.set(-228, 0.03, 224);
    connPad.rotation.y = -0.32;
    this.root.add(connPad);

    const archSignTex = this.trackTex(
      makeHoloMenuTexture('LOWELL DISTRICT', ['MARKET · APTS', 'PARK · CLOCKTOWER'], '#2dd4bf'),
    );
    const archSignMat = this.trackMat(new THREE.MeshBasicMaterial({ map: archSignTex, side: THREE.DoubleSide }));
    this.holoMenuMats.push(archSignMat);
    const eastGateX = -260;
    const eastGateZ = 282;
    for (const dz of [-5.8, 5.8]) {
      const pier = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.4, 7.2, 1.4)),
        curbMat,
      );
      pier.position.set(eastGateX, 3.6, eastGateZ + dz);
      pier.castShadow = true;
      this.root.add(pier);
      this.addBoxCollider(`lowell-gate-${dz}`, eastGateX, 0, eastGateZ + dz, 1.4, 7.2, 1.4, 'wall');
    }
    const gateSign = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(9.6, 2.2)), archSignMat);
    gateSign.position.set(eastGateX + 0.2, 6.2, eastGateZ);
    gateSign.rotation.y = Math.PI * 0.5;
    this.root.add(gateSign);
  }

  private buildMarketBlock(): void {
    const cx = -364;
    const cz = 246;
    const roofSteelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.65 }),
    );
    const glassCanopyMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x99f6e4,
        transparent: true,
        opacity: 0.34,
        roughness: 0.12,
        metalness: 0.1,
      }),
    );
    const stallWoodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.85 }),
    );
    const stallColors = [0xb91c1c, 0x0f766e, 0xd97706, 0x1d4ed8, 0x9333ea, 0x15803d];
    const pillarGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 6.2, 0.55));

    // Covered street market canopy spanning across stalls (cover zone!)
    const canopyW = 44;
    const canopyD = 42;
    this.stealthCoverZones.push({
      minX: cx - canopyW * 0.5,
      maxX: cx + canopyW * 0.5,
      minZ: cz - canopyD * 0.5,
      maxZ: cz + canopyD * 0.5,
      maxY: 6.4,
    });

    for (const px of [cx - 20, cx - 7, cx + 7, cx + 20]) {
      for (const pz of [cz - 19, cz + 19]) {
        const post = new THREE.Mesh(pillarGeo, roofSteelMat);
        post.position.set(px, 3.1, pz);
        post.castShadow = true;
        this.root.add(post);
      }
    }
    const canopyFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(canopyW, 0.38, canopyD)),
      roofSteelMat,
    );
    canopyFrame.position.set(cx, 6.25, cz);
    this.root.add(canopyFrame);

    // Translucent arched solar glass skylight slats
    for (let zOff = -16; zOff <= 16; zOff += 8) {
      const glassStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(canopyW - 2.5, 0.14, 5.2)),
        glassCanopyMat,
      );
      glassStrip.position.set(cx, 6.52, cz + zOff);
      this.root.add(glassStrip);
    }

    // 8 market stalls arranged with generous center square for Relay Node #1 & walkways
    const stallCoords: [number, number, number][] = [
      [cx - 14, cz - 12, 0],
      [cx + 14, cz - 12, 0],
      [cx - 14, cz + 12, Math.PI],
      [cx + 14, cz + 12, Math.PI],
      [cx - 18, cz, Math.PI * 0.5],
      [cx + 18, cz, -Math.PI * 0.5],
      [cx, cz - 16, 0],
      [cx, cz + 16, Math.PI],
    ];
    stallCoords.forEach(([sx, sz, rot], idx) => {
      const sg = new THREE.Group();
      sg.position.set(sx, 0.1, sz);
      sg.rotation.y = rot;

      const awningMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: stallColors[idx % stallColors.length],
          roughness: 0.72,
        }),
      );
      const counter = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(6.8, 1.15, 2.2)),
        stallWoodMat,
      );
      counter.position.y = 0.58;
      counter.castShadow = true;
      sg.add(counter);

      const backboard = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(6.8, 2.6, 0.25)),
        stallWoodMat,
      );
      backboard.position.set(0, 1.3, -1.0);
      sg.add(backboard);

      const awning = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(7.2, 0.16, 3.2)),
        awningMat,
      );
      awning.position.set(0, 2.85, 0.25);
      awning.rotation.x = 0.22;
      sg.add(awning);

      // Hanging lantern on corner
      const lMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: idx % 2 === 0 ? 0xfbbf24 : 0xfb7185,
          emissive: idx % 2 === 0 ? 0xf59e0b : 0xf43f5e,
          emissiveIntensity: 0.8,
          roughness: 0.4,
        }),
      );
      this.lanternMats.push(lMat);
      const lantern = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.28, 8, 8)),
        lMat,
      );
      lantern.position.set(2.4, 2.45, 1.35);
      sg.add(lantern);

      this.root.add(sg);
      const isRot = Math.abs(Math.sin(rot)) > 0.5;
      this.addBoxCollider(
        `lowell-stall-${idx}`,
        sx,
        0,
        sz,
        isRot ? 2.4 : 6.8,
        2.9,
        isRot ? 6.8 : 2.4,
        'wall',
      );
    });

    // Overhead hanging lantern strings across the covered market (2 shared materials instead of 36)
    const cordMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x1e293b }));
    const lanternGeo = this.trackGeo(new THREE.SphereGeometry(0.24, 8, 6));
    const cordGeo = this.trackGeo(new THREE.BoxGeometry(38, 0.04, 0.04));
    const warmLanternMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
      }),
    );
    const tealLanternMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: 0x14b8a6,
        emissiveIntensity: 0.85,
      }),
    );
    this.lanternMats.push(warmLanternMat, tealLanternMat);
    for (let zOff = -12; zOff <= 12; zOff += 8) {
      const cord = new THREE.Mesh(cordGeo, cordMat);
      cord.position.set(cx, 5.15, cz + zOff);
      this.root.add(cord);
      for (let xOff = -16; xOff <= 16; xOff += 4) {
        const l = new THREE.Mesh(
          lanternGeo,
          (xOff + zOff) % 8 === 0 ? warmLanternMat : tealLanternMat,
        );
        l.position.set(cx + xOff, 4.92, cz + zOff);
        this.root.add(l);
      }
    }

    // Holographic market ramen/spice sign
    const marketSignTex = this.trackTex(
      makeHoloMenuTexture('NIGHT MARKET', ['RAMEN · ₵12', 'BAO BUNS · ₵8', 'MATCHA · ₵6'], '#fbbf24'),
    );
    const marketSignMat = this.trackMat(new THREE.MeshBasicMaterial({ map: marketSignTex, side: THREE.DoubleSide }));
    this.holoMenuMats.push(marketSignMat);
    const marketSign = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(5.6, 3.6)), marketSignMat);
    marketSign.position.set(cx + 21.5, 4.2, cz - 14);
    marketSign.rotation.y = Math.PI * 0.5;
    this.root.add(marketSign);
  }

  private buildApartmentsBlock(): void {
    const cx = -292;
    const cz = 246;
    const brickPalette = [0x8b4a3c, 0x9ca3af, 0x7c5a44, 0x64748b];
    const trimDark = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65, metalness: 0.45 }));
    const winLit = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xfde68a, emissiveIntensity: 0.35, roughness: 0.15 }),
    );
    const winCool = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.25, roughness: 0.15 }),
    );
    const laundryColors = [0xf8fafc, 0x93c5fd, 0xfca5a5, 0xfde047, 0x86efac];

    // 4 mid-rise apartment blocks framing a cozy central courtyard (-292, 246)
    const buildings: { x: number; z: number; w: number; h: number; d: number; rot: number; hasLaundry?: boolean }[] = [
      { x: cx - 15, z: cz - 15, w: 16, h: 16, d: 12, rot: 0 },
      { x: cx + 15, z: cz - 15, w: 16, h: 20, d: 12, rot: 0 },
      { x: cx - 15, z: cz + 15, w: 15, h: 14, d: 12, rot: Math.PI },
      { x: cx + 15, z: cz + 15, w: 16, h: 18, d: 12, rot: Math.PI },
    ];

    buildings.forEach((b, idx) => {
      const bodyMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: brickPalette[idx], roughness: 0.85 }),
      );
      const mesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(b.w, b.h, b.d)), bodyMat);
      mesh.position.set(b.x, b.h * 0.5, b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.addBoxCollider(`lowell-apt-${idx}`, b.x, 0, b.z, b.w, b.h, b.d, 'building');

      // Rooftop parapet trim
      const roof = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(b.w + 0.6, 0.7, b.d + 0.6)),
        trimDark,
      );
      roof.position.set(b.x, b.h + 0.35, b.z);
      this.root.add(roof);

      // Balconies & windows facing the courtyard
      const faceDir = b.z < cz ? 1 : -1;
      const floors = Math.floor(b.h / 4);
      for (let f = 1; f < floors; f++) {
        const fy = f * 4;
        for (const wx of [-4.2, 0, 4.2]) {
          const win = new THREE.Mesh(
            this.trackGeo(new THREE.PlaneGeometry(2.2, 1.9)),
            (f + idx + wx) % 2 === 0 ? winLit : winCool,
          );
          win.position.set(b.x + wx, fy + 1.6, b.z + faceDir * (b.d * 0.5 + 0.04));
          if (faceDir < 0) win.rotation.y = Math.PI;
          this.root.add(win);
        }
        // Projecting balcony + railing
        const balc = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(10.5, 0.25, 1.6)),
          trimDark,
        );
        balc.position.set(b.x, fy, b.z + faceDir * (b.d * 0.5 + 0.8));
        this.root.add(balc);
        const rail = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(10.5, 0.9, 0.14)),
          trimDark,
        );
        rail.position.set(b.x, fy + 0.55, b.z + faceDir * (b.d * 0.5 + 1.52));
        this.root.add(rail);
      }

      // Metal fire escape zigzag on outer side wall
      const escSide = b.x < cx ? -1 : 1;
      const escX = b.x + escSide * (b.w * 0.5 + 0.55);
      for (let f = 1; f < floors; f++) {
        const plat = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(1.1, 0.16, 4.2)),
          trimDark,
        );
        plat.position.set(escX, f * 4, b.z);
        this.root.add(plat);
        const ladder = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.14, 4.2, 0.7)),
          trimDark,
        );
        ladder.position.set(escX + escSide * 0.35, f * 4 - 2, b.z + (f % 2 === 0 ? 1.2 : -1.2));
        ladder.rotation.x = f % 2 === 0 ? 0.32 : -0.32;
        this.root.add(ladder);
      }
    });

    // Laundry lines strung between apartment buildings (cover / hiding visual landmark)
    const ropeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xe5e7eb }));
    const clothGeo = this.trackGeo(new THREE.BoxGeometry(0.95, 1.35, 0.08));
    for (const lz of [cz - 9, cz + 9, cz]) {
      const ropeY = lz === cz ? 6.8 : 9.4;
      const lGroup = new THREE.Group();
      lGroup.position.set(cx, ropeY, lz);
      const rope = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(28, 0.05, 0.05)), ropeMat);
      lGroup.add(rope);
      for (let i = -5; i <= 5; i++) {
        if (i === 0 && lz === cz) continue;
        const cMat = this.trackMat(
          new THREE.MeshStandardMaterial({
            color: laundryColors[Math.abs(i + Math.round(lz)) % laundryColors.length],
            roughness: 0.9,
          }),
        );
        const cloth = new THREE.Mesh(clothGeo, cMat);
        cloth.position.set(i * 2.1, -0.75, 0);
        lGroup.add(cloth);
      }
      this.laundryGroups.push(lGroup);
      this.root.add(lGroup);
    }

    // Laundromat neon storefront on NW building ground floor
    const laundTex = this.trackTex(
      makeHoloMenuTexture('LOWELL WASH', ['OPEN 24H · 2030', 'DRY · FOLD · STEAM', 'CREDITS / TAP'], '#38bdf8'),
    );
    const laundMat = this.trackMat(new THREE.MeshBasicMaterial({ map: laundTex }));
    this.holoMenuMats.push(laundMat);
    const laundSign = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(5.2, 3.0)), laundMat);
    laundSign.position.set(cx - 15, 2.7, cz - 8.85);
    this.root.add(laundSign);

    // Small café with holographic floating menu in NE courtyard corner
    const cafeTex = this.trackTex(
      makeHoloMenuTexture('CAFÉ SOLSTICE', ['ESPRESSO · ₵5', 'OAT LATTE · ₵6', 'CROISSANT · ₵4'], '#4ade80'),
    );
    const cafeMat = this.trackMat(new THREE.MeshBasicMaterial({ map: cafeTex, side: THREE.DoubleSide }));
    this.holoMenuMats.push(cafeMat);
    const cafeHolo = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(3.2, 2.2)), cafeMat);
    cafeHolo.position.set(cx + 9.5, 2.8, cz - 6.8);
    cafeHolo.rotation.y = -0.35;
    this.root.add(cafeHolo);

    // Café umbrella tables
    const tableMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }));
    const umbMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.7 }));
    for (const [tx, tz] of [[cx + 11, cz - 3], [cx + 14.5, cz - 5.5], [cx - 10, cz + 6]]) {
      const t = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 10)), tableMat);
      t.position.set(tx, 0.85, tz);
      this.root.add(t);
      const pole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6)), trimDark);
      pole.position.set(tx, 1.2, tz);
      this.root.add(pole);
      const umb = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(1.6, 0.7, 8)), umbMat);
      umb.position.set(tx, 2.65, tz);
      this.root.add(umb);
    }
  }

  private buildParkAndMonorailBlock(): void {
    const cx = -364;
    const cz = 318;
    const grassMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.95 }));
    const stoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 }));
    const woodMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.88 }));
    const foliageMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x40916c, roughness: 0.85 }));
    const waterMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78, roughness: 0.1 }),
    );
    const steelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.7 }));
    const tealMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x2dd4bf }));

    // Park turf pad
    const lawn = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(56, 0.16, 56)), grassMat);
    lawn.position.set(cx, 0.08, cz);
    lawn.receiveShadow = true;
    this.root.add(lawn);

    // Bandstand gazebo right at (-364, 0, 318) — Relay Node #3 hides under its open roof!
    const bandRoofMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.6 }));
    const bandBase = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(6.8, 7.2, 0.5, 8)), stoneMat);
    bandBase.position.set(cx, 0.25, cz);
    bandBase.receiveShadow = true;
    this.root.add(bandBase);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 4.6, 8)), woodMat);
      post.position.set(cx + Math.cos(a) * 5.8, 2.7, cz + Math.sin(a) * 5.8);
      post.castShadow = true;
      this.root.add(post);
    }
    const bandRoof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(7.6, 2.8, 8)), bandRoofMat);
    bandRoof.position.set(cx, 6.2, cz);
    bandRoof.castShadow = true;
    this.root.add(bandRoof);
    this.stealthCoverZones.push({
      minX: cx - 6.5,
      maxX: cx + 6.5,
      minZ: cz - 6.5,
      maxZ: cz + 6.5,
      maxY: 5.5,
    });

    // Small park fountain NE of bandstand
    const fx = cx + 16;
    const fz = cz - 14;
    const fBasin = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(3.8, 4.2, 0.9, 14)), stoneMat);
    fBasin.position.set(fx, 0.45, fz);
    this.root.add(fBasin);
    this.addBoxCollider('lowell-fountain', fx, 0, fz, 7.2, 1.0, 7.2, 'prop');
    const fWater = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(3.4, 3.4, 0.12, 14)), waterMat);
    fWater.position.set(fx, 0.88, fz);
    this.root.add(fWater);
    this.fountainJet = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.6, 2.6, 10)), waterMat);
    this.fountainJet.position.set(fx, 2.0, fz);
    this.root.add(this.fountainJet);

    // Community garden raised wooden planter beds (SE corner of park)
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const bx = cx + 10 + c * 4.5;
        const bz = cz + 13 + r * 4.5;
        const bed = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.4, 0.65, 2.6)), woodMat);
        bed.position.set(bx, 0.42, bz);
        this.root.add(bed);
        const crops = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.9, 0.45, 2.1)), foliageMat);
        crops.position.set(bx, 0.85, bz);
        this.root.add(crops);
      }
    }

    // Park benches & shade trees
    for (const [bx, bz, rot] of [[cx - 12, cz - 14, 0.4], [cx + 4, cz + 15, 0], [cx - 12, cz + 16, -0.3]]) {
      const bench = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.8, 0.55, 0.8)), woodMat);
      bench.position.set(bx, 0.42, bz);
      bench.rotation.y = rot;
      this.root.add(bench);
    }
    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.32, 0.48, 4.2, 6));
    const crownGeo = this.trackGeo(new THREE.DodecahedronGeometry(2.8, 0));
    for (const [tx, tz] of [[cx - 18, cz - 18], [cx - 4, cz - 20], [cx - 18, cz + 18], [cx + 22, cz + 2], [cx + 18, cz + 23]]) {
      const trunk = new THREE.Mesh(trunkGeo, woodMat);
      trunk.position.set(tx, 2.1, tz);
      trunk.castShadow = true;
      this.root.add(trunk);
      const crown = new THREE.Mesh(crownGeo, foliageMat);
      crown.position.set(tx, 5.4, tz);
      crown.castShadow = true;
      this.root.add(crown);
    }

    // Elevated sleek 2030 Monorail Stop along west park border (x = -389)
    const railX = -389;
    const beam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.4, 1.1, 130)), steelMat);
    beam.position.set(railX, 8.6, LOWELL_CENTER_Z);
    this.root.add(beam);
    const railGlow = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.55, 0.22, 130)), tealMat);
    railGlow.position.set(railX, 8.85, LOWELL_CENTER_Z);
    this.root.add(railGlow);
    for (let pz = 228; pz <= 338; pz += 26) {
      const pier = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.6, 8.4, 1.6)), stoneMat);
      pier.position.set(railX, 4.2, pz);
      this.root.add(pier);
      this.addBoxCollider(`lowell-mono-pier-${pz}`, railX, 0, pz, 1.6, 8.4, 1.6, 'building');
    }
    const plat = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.6, 0.6, 22)), stoneMat);
    plat.position.set(railX + 3.2, 8.1, cz);
    this.root.add(plat);
    const stopShelter = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(5.2, 0.24, 20)),
      this.trackMat(new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.42, roughness: 0.1 })),
    );
    stopShelter.position.set(railX + 3.2, 11.4, cz);
    this.root.add(stopShelter);

    // Compact sleek shuttle gliding along the monorail track
    const shuttle = new THREE.Group();
    const hull = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.6, 2.2, 12.5)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25, metalness: 0.55 })),
    );
    hull.position.y = 10.3;
    shuttle.add(hull);
    const strip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.72, 0.26, 12.6)), tealMat);
    strip.position.y = 9.8;
    shuttle.add(strip);
    shuttle.position.set(railX, 0, LOWELL_CENTER_Z);
    this.monorailTrain = shuttle;
    this.root.add(shuttle);
  }

  private buildClocktowerSquare(): void {
    const tx = LOWELL_CENTER_X;
    const tz = LOWELL_CENTER_Z;
    const stoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd6d3c9, roughness: 0.86 }));
    const stoneDark = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.88 }));
    const copperMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.35, metalness: 0.6 }));
    const glassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.48, roughness: 0.1, metalness: 0.2 }),
    );
    const tealNeon = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x2dd4bf }));
    const amberNeon = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));

    // Raised Clocktower Square plaza medallion
    const plaza = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(18, 19, 0.24, 16)), stoneDark);
    plaza.position.set(tx, 0.1, tz);
    plaza.receiveShadow = true;
    this.root.add(plaza);

    // Base plinth
    const plinth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(11.6, 5.2, 11.6)), stoneDark);
    plinth.position.set(tx, 2.6, tz);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.root.add(plinth);

    // Main restored stone shaft rising above the Lowell rooftops
    const shaft = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(9.2, 24.5, 9.2)), stoneMat);
    shaft.position.set(tx, 17.4, tz);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    this.root.add(shaft);

    // Modern vertical glass restoration strips along each wall
    for (const dir of [0, 1, 2, 3]) {
      const a = dir * Math.PI * 0.5;
      const glassPanel = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.6, 20, 0.24)), glassMat);
      glassPanel.position.set(tx + Math.sin(a) * 4.65, 16.5, tz + Math.cos(a) * 4.65);
      glassPanel.rotation.y = a;
      this.root.add(glassPanel);

      const ledLine = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 22, 0.28)), tealNeon);
      ledLine.position.set(tx + Math.sin(a + 0.36) * 4.82, 16.8, tz + Math.cos(a + 0.36) * 4.82);
      ledLine.rotation.y = a;
      this.root.add(ledLine);
    }

    // Clock chamber
    const chamber = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(10.0, 6.2, 10.0)), stoneMat);
    chamber.position.set(tx, 32.2, tz);
    chamber.castShadow = true;
    this.root.add(chamber);

    // Observation balcony ledge at y = 35.4 where Kai stands in the Part A ending
    const ledge = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12.0, 0.7, 12.0)), stoneDark);
    ledge.position.set(tx, 35.2, tz);
    this.root.add(ledge);

    // 4 illuminated clock faces with animated hands
    const clockTex = this.trackTex(makeClockFaceTexture());
    const clockFaceMat = this.trackMat(new THREE.MeshBasicMaterial({ map: clockTex }));
    const handMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI * 0.5;
      const cg = new THREE.Group();
      cg.position.set(tx + Math.sin(a) * 5.08, 32.2, tz + Math.cos(a) * 5.08);
      cg.rotation.y = a;
      const face = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(2.45, 24)), clockFaceMat);
      cg.add(face);
      const hour = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 1.35, 0.08)), handMat);
      hour.geometry.translate(0, 0.55, 0);
      hour.position.z = 0.06;
      cg.add(hour);
      const minute = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.11, 1.9, 0.08)), handMat);
      minute.geometry.translate(0, 0.82, 0);
      minute.position.z = 0.08;
      cg.add(minute);
      this.clockHands.push({ hour, minute });
      this.root.add(cg);
    }

    // Restored copper-teal spire crown
    const spire = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(6.6, 10.5, 4)), copperMat);
    spire.rotation.y = Math.PI * 0.25;
    spire.position.set(tx, 40.8, tz);
    spire.castShadow = true;
    this.root.add(spire);
    const beacon = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.55, 10, 8)), amberNeon);
    beacon.position.set(tx, 46.3, tz);
    this.root.add(beacon);

    this.addBoxCollider('lowell-clocktower-core', tx, 0, tz, 11.4, 36.0, 11.4, 'building');

    // SE Square Annex buildings framing Clocktower Square
    const annexMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.72 }));
    const annex1 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16, 9, 12)), annexMat);
    annex1.position.set(-274, 4.5, 330);
    annex1.castShadow = true;
    this.root.add(annex1);
    this.addBoxCollider('lowell-se-annex', -274, 0, 330, 16, 9, 12, 'building');

    const annex2 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12, 8, 12)), this.trackMat(new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 })));
    annex2.position.set(-276, 4.0, 298);
    annex2.castShadow = true;
    this.root.add(annex2);
    this.addBoxCollider('lowell-se-cafe', -276, 0, 298, 12, 8, 12, 'building');

    // SE holographic square café sign
    const sqMenuTex = this.trackTex(
      makeHoloMenuTexture('CLOCKTOWER BITES', ['NOODLES · ₵10', 'TEA HOUSE · ₵6', 'OPEN LATE'], '#a855f7'),
    );
    const sqMenuMat = this.trackMat(new THREE.MeshBasicMaterial({ map: sqMenuTex, side: THREE.DoubleSide }));
    this.holoMenuMats.push(sqMenuMat);
    const sqSign = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(4.2, 2.8)), sqMenuMat);
    sqSign.position.set(-282.3, 4.4, 298);
    sqSign.rotation.y = -Math.PI * 0.5;
    this.root.add(sqSign);
  }

  private buildSmartStreetLights(): void {
    const poleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 }));
    const lampGeo = this.trackGeo(new THREE.BoxGeometry(0.9, 0.16, 0.36));
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 5.4, 6));
    const spots: [number, number][] = [
      [-336, 232], [-320, 232], [-336, 260], [-320, 260],
      [-336, 304], [-320, 304], [-336, 332], [-320, 332],
      [-378, 276], [-348, 276], [-308, 276], [-278, 276],
      [-378, 288], [-348, 288], [-308, 288], [-278, 288],
    ];
    const sharedLampMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.7,
      }),
    );
    this.lanternMats.push(sharedLampMat);
    for (const [lx, lz] of spots) {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(lx, 2.7, lz);
      this.root.add(pole);
      const head = new THREE.Mesh(lampGeo, sharedLampMat);
      head.position.set(lx, 5.45, lz);
      this.root.add(head);
    }
  }

  private buildRecoveredCivilians(): void {
    this.recoveredCiviliansGroup.name = 'LowellRecoveredCivilians';
    this.recoveredCiviliansGroup.visible = false;
    const jacketColors = [0x0f766e, 0x3b82f6, 0xd97706, 0x64748b, 0x059669, 0xbe123c];
    const headMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe5c4a8, roughness: 0.6 }));
    const pantMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));
    const torsoGeo = this.trackGeo(new THREE.CapsuleGeometry(0.24, 0.56, 4, 8));
    const legsGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.72, 0.24));
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.18, 10, 8));

    const spots: [number, number, number][] = [
      [-358, 240, 4.2], [-370, 250, 3.8], [-350, 254, 2.5],
      [-288, 244, 3.6], [-298, 252, 2.8], [-282, 238, 2.2],
      [-362, 308, 4.5], [-372, 322, 3.2], [-352, 326, 3.0],
      [-318, 298, 4.0], [-302, 308, 3.4], [-328, 308, 2.8],
    ];
    spots.forEach(([x, z, r], i) => {
      const g = new THREE.Group();
      const torsoMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: jacketColors[i % jacketColors.length], roughness: 0.75 }),
      );
      const legs = new THREE.Mesh(legsGeo, pantMat);
      legs.position.y = 0.36;
      const torso = new THREE.Mesh(torsoGeo, torsoMat);
      torso.position.y = 1.04;
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = 1.56;
      g.add(legs, torso, head);
      g.position.set(x, 0.08, z);
      this.recoveredCiviliansGroup.add(g);
      this.recoveredCivilians.push({
        group: g,
        basePos: new THREE.Vector3(x, 0.08, z),
        radius: r,
        speed: 0.25 + (i % 4) * 0.09,
        phase: i * 1.15,
      });
    });
    this.root.add(this.recoveredCiviliansGroup);
  }

  public setRecoveredCiviliansVisible(visible: boolean): void {
    this.recoveredCiviliansGroup.visible = visible;
  }

  public setNightGlow(nightGlow: number): void {
    if (Math.abs(nightGlow - this.lastNightGlow) < 0.015) return;
    this.lastNightGlow = nightGlow;
    const e = THREE.MathUtils.lerp(0.35, 1.45, nightGlow);
    for (const m of this.lanternMats) m.emissiveIntensity = e;
    const op = THREE.MathUtils.lerp(0.75, 1.0, nightGlow);
    for (const m of this.holoMenuMats) m.opacity = op;
  }

  public update(dt: number, playerPos?: THREE.Vector3): void {
    this.animTime += dt;
    if (playerPos) {
      if (this.farHidden && this.root.visible) {
        this.farHidden = false;
      }
      const dx = playerPos.x - LOWELL_CENTER_X;
      const dz = playerPos.z - LOWELL_CENTER_Z;
      const dSq = dx * dx + dz * dz;
      // Hysteresis: hide entire low-rise district only well past horizon fog (~780m-860m)
      if (!this.farHidden && dSq > 860 * 860) {
        this.farHidden = true;
        this.root.visible = false;
      } else if (this.farHidden && dSq < 780 * 780) {
        this.farHidden = false;
        this.root.visible = true;
      }
      // Suspend fine street-level animations when player is > 420m away
      if (dSq > 420 * 420) return;
    }

    // Animate clock hands smoothly
    for (const h of this.clockHands) {
      h.minute.rotation.z = -this.animTime * 0.08;
      h.hour.rotation.z = -this.animTime * 0.008 - 0.8;
    }
    // Gently sway laundry lines in breeze
    for (let i = 0; i < this.laundryGroups.length; i++) {
      this.laundryGroups[i].rotation.x = Math.sin(this.animTime * 1.4 + i) * 0.07;
    }
    // Shimmer fountain jet height
    if (this.fountainJet) {
      const s = 0.88 + Math.sin(this.animTime * 6.5) * 0.14;
      this.fountainJet.scale.set(1, s, 1);
    }
    // Smooth monorail shuttle gliding along west stop
    if (this.monorailTrain) {
      this.monorailTrain.position.z = LOWELL_CENTER_Z + Math.sin(this.animTime * 0.28) * 52;
    }
    // Relaxed normal residents strolling post-Hollow City
    if (this.recoveredCiviliansGroup.visible) {
      for (const civ of this.recoveredCivilians) {
        const a = this.animTime * civ.speed + civ.phase;
        const nx = civ.basePos.x + Math.cos(a) * civ.radius;
        const nz = civ.basePos.z + Math.sin(a) * civ.radius;
        civ.group.rotation.y = Math.atan2(nx - civ.group.position.x, nz - civ.group.position.z);
        civ.group.position.set(nx, civ.basePos.y, nz);
      }
    }
  }

  public dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.texs.length = 0;
    this.root.parent?.remove(this.root);
  }
}
