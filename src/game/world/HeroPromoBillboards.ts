import * as THREE from 'three';
import type { CollisionWorld } from '../physics/CollisionWorld';
import type { NightGlowPool } from './NightGlowPool';
import { getTerrainHeight } from './TerrainHeight';

export type HeroPosterId =
  | 'meridian'
  | 'vanguard_heroes'
  | 'new_era'
  | 'vanguard_carry';

interface HeroPosterSpec {
  id: HeroPosterId;
  url: string;
  accentHex: number;
  accentCss: string;
  bannerBgCss: string;
  bannerHeadline: string;
  bannerSubline: string;
  bannerKicker: string;
  fallbackTitle: string;
}

const HERO_POSTERS: readonly HeroPosterSpec[] = [
  {
    id: 'meridian',
    url: '/assets/aistudio/The_Five__Heroes_of_Meridian-5_f2251df0.png',
    accentHex: 0x38bdf8,
    accentCss: '#38bdf8',
    bannerBgCss: '#0b1426',
    bannerHeadline: 'THE FIVE · HEROES OF MERIDIAN',
    bannerSubline: 'A BRIGHTER, SAFER MERIDIAN — THANKS TO KILLA INC.',
    bannerKicker: 'KILLA INC.',
    fallbackTitle: 'THE FIVE',
  },
  {
    id: 'vanguard_heroes',
    url: '/assets/aistudio/The_Five__Heroes_of_Vanguard-3_ba2851ec.png',
    accentHex: 0xa855f7,
    accentCss: '#a855f7',
    bannerBgCss: '#110d22',
    bannerHeadline: 'PHONIX · THE REPLACEMENT',
    bannerSubline: 'FIVE HEROES. ONE CITY. A THREAT BEYOND THEM ALL.',
    bannerKicker: 'VANGUARD',
    fallbackTitle: 'THE REPLACEMENT',
  },
  {
    id: 'new_era',
    url: '/assets/aistudio/PHONIX__Heroes_of_a_New_Era-4_70d9aae1.png',
    accentHex: 0xf59e0b,
    accentCss: '#f59e0b',
    bannerBgCss: '#1b1108',
    bannerHeadline: 'PHONIX · THE FINAL EVOLUTION',
    bannerSubline: 'MORE THAN A HERO. A LEGEND IN THE MAKING.',
    bannerKicker: 'NEW ERA',
    fallbackTitle: 'PHONIX',
  },
  {
    id: 'vanguard_carry',
    url: '/assets/aistudio/Vanguard__Built_to_Carry_the_World-1_419a512c.png',
    accentHex: 0xef4444,
    accentCss: '#ef4444',
    bannerBgCss: '#1b090d',
    bannerHeadline: 'VANGUARD · BUILT TO CARRY THE WORLD',
    bannerSubline: 'NOW WITH 100% MORE LOYALTY · KILLA INC.',
    bannerKicker: 'HEROISM',
    fallbackTitle: 'VANGUARD',
  },
] as const;

type BillboardKind =
  | 'pylon_double'
  | 'rooftop_truss'
  | 'facade_monolith'
  | 'street_kiosk';

interface BillboardPlacement {
  id: string;
  poster: HeroPosterId;
  kind: BillboardKind;
  x: number;
  z: number;
  /** Optional explicit ground/roof Y. When omitted, uses getTerrainHeight(x, z). */
  baseY?: number;
  /** Width & height of the square/near-square artwork panel (keeps 1:1 ratio unstretched). */
  size: number;
  /** Pole or pedestal height from baseY to the bottom edge of the sign frame. */
  liftY: number;
  rotY: number;
  doubleSided?: boolean;
}

const BILLBOARD_PLACEMENTS: readonly BillboardPlacement[] = [
  // ── Central Core (Downtown Meridian) ────────────────────────────────────
  {
    id: 'hp-cen-plaza-se',
    poster: 'meridian',
    kind: 'pylon_double',
    x: 68,
    z: 86,
    size: 13.5,
    liftY: 11.5,
    rotY: -Math.PI * 0.22,
    doubleSided: true,
  },
  {
    id: 'hp-cen-avenue-sw',
    poster: 'vanguard_carry',
    kind: 'facade_monolith',
    x: -74,
    z: 96,
    size: 15.0,
    liftY: 14.0,
    rotY: Math.PI * 0.12,
  },
  {
    id: 'hp-cen-overlook-n',
    poster: 'new_era',
    kind: 'rooftop_truss',
    x: 118,
    z: -128,
    baseY: 22,
    size: 14.5,
    liftY: 3.6,
    rotY: -Math.PI * 0.72,
    doubleSided: true,
  },
  {
    id: 'hp-cen-kiosk-e',
    poster: 'vanguard_heroes',
    kind: 'street_kiosk',
    x: 24,
    z: 48,
    size: 4.5,
    liftY: 1.15,
    rotY: -Math.PI * 0.5,
    doubleSided: true,
  },
  {
    id: 'hp-cen-kiosk-w',
    poster: 'meridian',
    kind: 'street_kiosk',
    x: -26,
    z: -38,
    size: 4.5,
    liftY: 1.15,
    rotY: Math.PI * 0.5,
    doubleSided: true,
  },
  {
    id: 'hp-cen-halcyon-plaza',
    poster: 'new_era',
    kind: 'street_kiosk',
    x: 156,
    z: 42,
    size: 4.8,
    liftY: 1.2,
    rotY: -Math.PI * 0.65,
    doubleSided: true,
  },

  // ── Lowell District Approach ────────────────────────────────────────────
  {
    id: 'hp-lowell-gate-ne',
    poster: 'vanguard_heroes',
    kind: 'pylon_double',
    x: -252,
    z: 214,
    size: 12.0,
    liftY: 10.5,
    rotY: Math.PI * 0.25,
    doubleSided: true,
  },
  {
    id: 'hp-lowell-market-kiosk',
    poster: 'meridian',
    kind: 'street_kiosk',
    x: -286,
    z: 248,
    size: 4.4,
    liftY: 1.1,
    rotY: Math.PI * 0.42,
    doubleSided: true,
  },

  // ── Commercial Galleria (West) ──────────────────────────────────────────
  {
    id: 'hp-com-galleria-main',
    poster: 'vanguard_carry',
    kind: 'facade_monolith',
    x: -1020,
    z: -92,
    size: 16.5,
    liftY: 16.0,
    rotY: Math.PI * 0.48,
  },
  {
    id: 'hp-com-boulevard-n',
    poster: 'new_era',
    kind: 'pylon_double',
    x: -1190,
    z: -210,
    size: 14.0,
    liftY: 12.5,
    rotY: 0,
    doubleSided: true,
  },
  {
    id: 'hp-com-boulevard-s',
    poster: 'meridian',
    kind: 'pylon_double',
    x: -1345,
    z: 185,
    size: 13.5,
    liftY: 12.0,
    rotY: Math.PI * 0.16,
    doubleSided: true,
  },
  {
    id: 'hp-com-promenade-kiosk',
    poster: 'vanguard_heroes',
    kind: 'street_kiosk',
    x: -1085,
    z: 28,
    size: 4.6,
    liftY: 1.15,
    rotY: Math.PI * 0.5,
    doubleSided: true,
  },

  // ── Coastal Bayfront (South-West) ───────────────────────────────────────
  {
    id: 'hp-coast-pier-gate',
    poster: 'meridian',
    kind: 'pylon_double',
    x: -365,
    z: 418,
    size: 13.0,
    liftY: 11.0,
    rotY: Math.PI * 0.1,
    doubleSided: true,
  },
  {
    id: 'hp-coast-boardwalk-kiosk',
    poster: 'new_era',
    kind: 'street_kiosk',
    x: -515,
    z: 452,
    size: 4.4,
    liftY: 1.1,
    rotY: Math.PI,
    doubleSided: true,
  },
  {
    id: 'hp-coast-marina-roof',
    poster: 'vanguard_carry',
    kind: 'rooftop_truss',
    x: -690,
    z: 365,
    size: 13.5,
    liftY: 8.5,
    rotY: Math.PI * 0.35,
    doubleSided: true,
  },

  // ── Industrial Grid (East-North) ────────────────────────────────────────
  {
    id: 'hp-ind-highway-w',
    poster: 'vanguard_carry',
    kind: 'pylon_double',
    x: 415,
    z: -145,
    size: 14.0,
    liftY: 12.5,
    rotY: -Math.PI * 0.45,
    doubleSided: true,
  },
  {
    id: 'hp-ind-foundry-e',
    poster: 'vanguard_heroes',
    kind: 'pylon_double',
    x: 685,
    z: 118,
    size: 13.5,
    liftY: 12.0,
    rotY: -Math.PI * 0.6,
    doubleSided: true,
  },
  {
    id: 'hp-ind-cargo-wall',
    poster: 'new_era',
    kind: 'facade_monolith',
    x: 560,
    z: -245,
    size: 15.5,
    liftY: 13.5,
    rotY: -Math.PI * 0.08,
  },

  // ── Residential Suburbs (Far East) ──────────────────────────────────────
  {
    id: 'hp-sub-parkway-entry',
    poster: 'meridian',
    kind: 'pylon_double',
    x: 1020,
    z: -86,
    size: 12.5,
    liftY: 11.0,
    rotY: -Math.PI * 0.5,
    doubleSided: true,
  },
  {
    id: 'hp-sub-civic-kiosk-a',
    poster: 'vanguard_heroes',
    kind: 'street_kiosk',
    x: 1285,
    z: 64,
    size: 4.5,
    liftY: 1.15,
    rotY: -Math.PI * 0.2,
    doubleSided: true,
  },
  {
    id: 'hp-sub-civic-kiosk-b',
    poster: 'vanguard_carry',
    kind: 'street_kiosk',
    x: 1510,
    z: -140,
    size: 4.5,
    liftY: 1.15,
    rotY: Math.PI * 0.8,
    doubleSided: true,
  },

  // ── Eco-Agritech Rural (North-West) ─────────────────────────────────────
  {
    id: 'hp-rural-valley-hwy',
    poster: 'new_era',
    kind: 'pylon_double',
    x: -512,
    z: -195,
    size: 12.5,
    liftY: 10.8,
    rotY: Math.PI * 0.3,
    doubleSided: true,
  },
  {
    id: 'hp-rural-hub-kiosk',
    poster: 'meridian',
    kind: 'street_kiosk',
    x: -645,
    z: -48,
    size: 4.3,
    liftY: 1.1,
    rotY: Math.PI * 0.12,
    doubleSided: true,
  },

  // ── Alpine Mountain Pass (North) ────────────────────────────────────────
  {
    id: 'hp-mtn-pass-overlook',
    poster: 'vanguard_heroes',
    kind: 'rooftop_truss',
    x: 84,
    z: -520,
    size: 13.0,
    liftY: 7.2,
    rotY: 0,
    doubleSided: true,
  },

  // ── Solar Basin / Airport Approach (South-East, clear of runway box) ────
  // Runway graded box sits roughly at x [-24..170], z [418..910].
  {
    id: 'hp-airport-approach-e',
    poster: 'vanguard_carry',
    kind: 'pylon_double',
    x: 245,
    z: 488,
    size: 14.0,
    liftY: 12.5,
    rotY: -Math.PI * 0.25,
    doubleSided: true,
  },
  {
    id: 'hp-desert-solar-hwy',
    poster: 'new_era',
    kind: 'pylon_double',
    x: 470,
    z: 585,
    size: 13.5,
    liftY: 12.0,
    rotY: -Math.PI * 0.4,
    doubleSided: true,
  },
] as const;

interface BannerFlightCorridor {
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  altitude: number;
  speed: number;
  curveAmp: number;
}

const BANNER_CORRIDORS: readonly BannerFlightCorridor[] = [
  // Across downtown skyline (west to east)
  { startX: -780, startZ: 85, endX: 820, endZ: -65, altitude: 118, speed: 27, curveAmp: 38 },
  // Coastal bayfront panoramic sweep (east to west)
  { startX: 680, startZ: 410, endX: -880, endZ: 470, altitude: 96, speed: 26, curveAmp: 46 },
  // North skyline & Halcyon Tower flank
  { startX: 740, startZ: -260, endX: -760, endZ: -110, altitude: 128, speed: 29, curveAmp: -32 },
  // Commercial Galleria to Central diagonal
  { startX: -1450, startZ: 180, endX: 380, endZ: -160, altitude: 112, speed: 28, curveAmp: 42 },
  // Airport approach & Solar Basin to Suburbs
  { startX: -240, startZ: 640, endX: 1420, endZ: 90, altitude: 108, speed: 27, curveAmp: -45 },
  // Mountain ridge sweep toward downtown
  { startX: -480, startZ: -580, endX: 660, endZ: 240, altitude: 136, speed: 28, curveAmp: 36 },
] as const;

interface GlowAnchorRecord {
  x: number;
  y: number;
  z: number;
  groundY: number;
  colorHex: number;
  size: number;
  poolSize: number;
}

function makeFallbackPosterTexture(spec: HeroPosterSpec): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, spec.bannerBgCss);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = spec.accentCss;
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, 472, 472);

    ctx.fillStyle = spec.accentCss;
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(spec.bannerKicker, 256, 210);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText(spec.fallbackTitle, 256, 286);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('MERIDIAN CITY 2030', 256, 336);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawWideBannerCanvas(
  canvas: HTMLCanvasElement,
  spec: HeroPosterSpec,
  img: HTMLImageElement | null,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Fabric base gradient
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, spec.bannerBgCss);
  grad.addColorStop(0.65, '#0f172a');
  grad.addColorStop(1, spec.bannerBgCss);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle top/bottom reinforced banner trim bars
  ctx.fillStyle = spec.accentCss;
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 14, w, 14);

  // Diagonal subtle speed chevrons on far trailing end
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = spec.accentCss;
  for (let x = w - 180; x < w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x - 16, h);
    ctx.lineTo(x - 40, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Leading unstretched square poster artwork (left side closest to aircraft tow bar)
  const artPad = 18;
  const artSize = h - artPad * 2;
  if (img && img.width > 0 && img.height > 0) {
    ctx.save();
    ctx.fillStyle = '#020617';
    ctx.fillRect(artPad - 4, artPad - 4, artSize + 8, artSize + 8);
    ctx.drawImage(img, artPad, artPad, artSize, artSize);
    ctx.strokeStyle = spec.accentCss;
    ctx.lineWidth = 4;
    ctx.strokeRect(artPad - 2, artPad - 2, artSize + 4, artSize + 4);
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = '#020617';
    ctx.fillRect(artPad, artPad, artSize, artSize);
    ctx.strokeStyle = spec.accentCss;
    ctx.lineWidth = 4;
    ctx.strokeRect(artPad, artPad, artSize, artSize);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(spec.fallbackTitle, artPad + artSize / 2, h / 2 + 10);
    ctx.restore();
  }

  // Right-side bold headline copy sized for long-distance aerial legibility
  const textStartX = artPad + artSize + 36;
  const maxTextW = w - textStartX - 36;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = spec.accentCss;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(`${spec.bannerKicker}  //  MERIDIAN SKY CAMPAIGN`, textStartX, 76);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(spec.bannerHeadline, textStartX, 148, maxTextW);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText(spec.bannerSubline, textStartX, 206, maxTextW);

  // Subtle divider line
  ctx.fillStyle = spec.accentCss;
  ctx.fillRect(textStartX, 228, Math.min(420, maxTextW), 5);
  ctx.restore();
}

export class HeroPromoBillboards {
  public readonly root = new THREE.Group();
  public readonly bannerPlaneRoot = new THREE.Group();

  private readonly collisionWorld: CollisionWorld;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly posterMaterials = new Map<HeroPosterId, THREE.MeshStandardMaterial>();
  private readonly accentStripMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly bannerTextures = new Map<HeroPosterId, THREE.CanvasTexture>();
  private readonly bannerCanvases = new Map<HeroPosterId, HTMLCanvasElement>();
  private readonly glowAnchors: GlowAnchorRecord[] = [];
  private readonly registeredColliderIds: string[] = [];

  // Shared materials/geometries for billboard structures
  private readonly frameMat: THREE.MeshStandardMaterial;
  private readonly steelMat: THREE.MeshStandardMaterial;
  private readonly concreteMat: THREE.MeshStandardMaterial;
  private readonly lightHoodMat: THREE.MeshStandardMaterial;
  private readonly backPanelMat: THREE.MeshStandardMaterial;
  private readonly unitBoxGeo: THREE.BoxGeometry;
  private readonly unitCylGeo: THREE.CylinderGeometry;
  private readonly unitPlaneGeo: THREE.PlaneGeometry;

  // Occasional banner-towing aircraft
  private readonly planeGroup = new THREE.Group();
  private readonly propellerGroup = new THREE.Group();
  private readonly navStrobeMat: THREE.MeshBasicMaterial;
  private readonly bannerGeo: THREE.PlaneGeometry;
  private readonly bannerMat: THREE.MeshStandardMaterial;
  private readonly bannerBaseY: Float32Array;
  private readonly bannerBaseZ: Float32Array;

  private bannerActive = false;
  // First rare flyby appears smoothly after ~32s so players can witness it,
  // then subsequent flybys occur infrequently (every 3.5 to 6 minutes).
  private bannerCooldownSec = 32;
  private bannerFlightTime = 0;
  private bannerFlightDuration = 54;
  private bannerCorridorIdx = 0;
  private bannerPosterIdx = 0;
  private currentCorridor: BannerFlightCorridor = BANNER_CORRIDORS[0];
  private planePosScratch = new THREE.Vector3();
  private planeNextScratch = new THREE.Vector3();
  private nightGlowLevel = 0.25;
  private disposed = false;

  constructor(scene: THREE.Scene, collisionWorld: CollisionWorld) {
    this.collisionWorld = collisionWorld;
    this.root.name = 'HeroPromoBillboards';
    this.bannerPlaneRoot.name = 'HeroPromoBannerPlane';
    scene.add(this.root);
    scene.add(this.bannerPlaneRoot);

    this.frameMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.36,
        metalness: 0.78,
      }),
    );
    this.steelMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.48,
        metalness: 0.74,
      }),
    );
    this.concreteMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.88,
        metalness: 0.08,
      }),
    );
    this.backPanelMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.62,
        metalness: 0.52,
      }),
    );
    this.lightHoodMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: new THREE.Color(0xe0f2fe),
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0.1,
      }),
    );
    this.unitBoxGeo = this.track(new THREE.BoxGeometry(1, 1, 1));
    this.unitCylGeo = this.track(new THREE.CylinderGeometry(0.5, 0.58, 1, 10));
    this.unitPlaneGeo = this.track(new THREE.PlaneGeometry(1, 1));

    // Create poster materials & wide aerial banner canvases with fallbacks immediately
    const loader = new THREE.TextureLoader();
    for (const spec of HERO_POSTERS) {
      const fallbackTex = this.track(makeFallbackPosterTexture(spec));
      const posterMat = this.track(
        new THREE.MeshStandardMaterial({
          map: fallbackTex,
          emissiveMap: fallbackTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.45,
          roughness: 0.32,
          metalness: 0.08,
        }),
      );
      this.posterMaterials.set(spec.id, posterMat);

      const bannerCanvas = document.createElement('canvas');
      bannerCanvas.width = 1024;
      bannerCanvas.height = 288;
      drawWideBannerCanvas(bannerCanvas, spec, null);
      const bannerTex = this.track(new THREE.CanvasTexture(bannerCanvas));
      bannerTex.colorSpace = THREE.SRGBColorSpace;
      bannerTex.anisotropy = 4;
      this.bannerCanvases.set(spec.id, bannerCanvas);
      this.bannerTextures.set(spec.id, bannerTex);

      loader.load(
        spec.url,
        (loadedTex) => {
          if (this.disposed) {
            loadedTex.dispose();
            return;
          }
          loadedTex.colorSpace = THREE.SRGBColorSpace;
          loadedTex.anisotropy = 4;
          loadedTex.needsUpdate = true;
          this.track(loadedTex);

          posterMat.map = loadedTex;
          posterMat.emissiveMap = loadedTex;
          posterMat.needsUpdate = true;

          const img = loadedTex.image as HTMLImageElement | undefined;
          if (img) {
            drawWideBannerCanvas(bannerCanvas, spec, img);
            bannerTex.needsUpdate = true;
          }
        },
        undefined,
        () => {
          // Keep clean fallback canvas texture on failure
        },
      );
    }

    // Build all world-space hero promo billboards across all 8 regions
    for (const placement of BILLBOARD_PLACEMENTS) {
      this.buildBillboard(placement);
    }

    // Build occasional banner-towing aircraft
    this.navStrobeMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
      }),
    );
    this.bannerGeo = this.track(new THREE.PlaneGeometry(36, 10, 18, 3));
    const posAttr = this.bannerGeo.attributes.position as THREE.BufferAttribute;
    this.bannerBaseY = new Float32Array(posAttr.count);
    this.bannerBaseZ = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i++) {
      this.bannerBaseY[i] = posAttr.getY(i);
      this.bannerBaseZ[i] = posAttr.getZ(i);
    }
    this.bannerMat = this.track(
      new THREE.MeshStandardMaterial({
        map: this.bannerTextures.get('meridian') ?? null,
        emissiveMap: this.bannerTextures.get('meridian') ?? null,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.25,
        roughness: 0.78,
        metalness: 0.04,
        side: THREE.DoubleSide,
      }),
    );
    this.buildBannerPlane();
    this.bannerPlaneRoot.visible = false;
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private getPosterSpec(id: HeroPosterId): HeroPosterSpec {
    return HERO_POSTERS.find((p) => p.id === id) ?? HERO_POSTERS[0];
  }

  private buildBillboard(p: BillboardPlacement): void {
    const spec = this.getPosterSpec(p.poster);
    const posterMat = this.posterMaterials.get(p.poster)!;
    const accentMat = this.track(
      new THREE.MeshStandardMaterial({
        color: spec.accentHex,
        emissive: new THREE.Color(spec.accentHex),
        emissiveIntensity: 0.75,
        roughness: 0.22,
        metalness: 0.25,
      }),
    );
    this.accentStripMaterials.push(accentMat);

    const groundY = p.baseY ?? getTerrainHeight(p.x, p.z);
    const g = new THREE.Group();
    g.name = p.id;
    g.position.set(p.x, groundY, p.z);
    g.rotation.y = p.rotY;
    this.root.add(g);

    const s = p.size;
    const frameThick = p.kind === 'street_kiosk' ? 0.24 : 0.62;
    const frameDepth = p.kind === 'street_kiosk' ? 0.42 : 0.92;
    const boardCenterY = p.liftY + s * 0.5 + frameThick * 0.5;

    // Board housing
    const housing = new THREE.Mesh(this.unitBoxGeo, this.frameMat);
    housing.scale.set(s + frameThick * 2, s + frameThick * 2, frameDepth);
    housing.position.set(0, boardCenterY, 0);
    g.add(housing);

    // Front artwork face (square, unstretched)
    const frontArt = new THREE.Mesh(this.unitPlaneGeo, posterMat);
    frontArt.scale.set(s, s, 1);
    frontArt.position.set(0, boardCenterY, frameDepth * 0.5 + 0.03);
    g.add(frontArt);

    if (p.doubleSided) {
      const backArt = new THREE.Mesh(this.unitPlaneGeo, posterMat);
      backArt.scale.set(s, s, 1);
      backArt.position.set(0, boardCenterY, -frameDepth * 0.5 - 0.03);
      backArt.rotation.y = Math.PI;
      g.add(backArt);
    } else {
      const rearBacking = new THREE.Mesh(this.unitBoxGeo, this.backPanelMat);
      rearBacking.scale.set(s * 0.96, s * 0.96, 0.14);
      rearBacking.position.set(0, boardCenterY, -frameDepth * 0.5 - 0.07);
      g.add(rearBacking);
    }

    // Sleek glowing accent strips along top & bottom edges
    const stripH = p.kind === 'street_kiosk' ? 0.12 : 0.26;
    const topStrip = new THREE.Mesh(this.unitBoxGeo, accentMat);
    topStrip.scale.set(s + frameThick * 1.4, stripH, frameDepth + 0.14);
    topStrip.position.set(0, boardCenterY + s * 0.5 + frameThick * 0.65, 0);
    g.add(topStrip);

    const botStrip = new THREE.Mesh(this.unitBoxGeo, accentMat);
    botStrip.scale.set(s + frameThick * 1.4, stripH, frameDepth + 0.14);
    botStrip.position.set(0, boardCenterY - s * 0.5 - frameThick * 0.65, 0);
    g.add(botStrip);

    // Kind-specific structural mounting hardware
    if (p.kind === 'pylon_double') {
      // Concrete footing plinth sunk into ground
      const plinth = new THREE.Mesh(this.unitBoxGeo, this.concreteMat);
      plinth.scale.set(3.2, 1.5, 3.2);
      plinth.position.set(0, 0.25, 0);
      g.add(plinth);

      // Steel monopole column
      const pole = new THREE.Mesh(this.unitCylGeo, this.steelMat);
      pole.scale.set(1.25, p.liftY + 0.8, 1.25);
      pole.position.set(0, (p.liftY + 0.8) * 0.5, 0);
      g.add(pole);

      // Horizontal steel neck yoke & collar ring
      const yoke = new THREE.Mesh(this.unitBoxGeo, this.frameMat);
      yoke.scale.set(s * 0.52, 0.75, 1.35);
      yoke.position.set(0, p.liftY - 0.12, 0);
      g.add(yoke);

      // Overhead LED downlight fixture hood bars (front & back)
      for (const side of p.doubleSided ? [1, -1] : [1]) {
        const boom = new THREE.Mesh(this.unitBoxGeo, this.steelMat);
        boom.scale.set(s * 0.84, 0.16, 1.65);
        boom.position.set(0, boardCenterY + s * 0.5 + frameThick + 0.3, side * 0.95);
        g.add(boom);

        const bar = new THREE.Mesh(this.unitBoxGeo, this.lightHoodMat);
        bar.scale.set(s * 0.76, 0.12, 0.28);
        bar.position.set(0, boardCenterY + s * 0.5 + frameThick + 0.18, side * 1.55);
        g.add(bar);
      }

      // Register realistic pole + elevated board colliders
      const poleId = `${p.id}-pole`;
      this.collisionWorld.addCenteredBox(poleId, p.x, groundY - 0.5, p.z, 1.5, p.liftY + 0.8, 1.5, {
        blockCamera: false,
        tag: 'billboard-pole',
      });
      this.registeredColliderIds.push(poleId);
    } else if (p.kind === 'rooftop_truss') {
      const legOffset = s * 0.34;
      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(this.unitBoxGeo, this.steelMat);
        leg.scale.set(0.55, p.liftY + 1.0, 0.55);
        leg.position.set(sx * legOffset, (p.liftY + 0.4) * 0.5, 0);
        g.add(leg);

        const brace = new THREE.Mesh(this.unitBoxGeo, this.steelMat);
        brace.scale.set(0.32, Math.hypot(p.liftY + 1.0, 2.2), 0.32);
        brace.position.set(sx * legOffset, p.liftY * 0.5, -1.25);
        brace.rotation.x = 0.28;
        g.add(brace);

        const foot = new THREE.Mesh(this.unitBoxGeo, this.concreteMat);
        foot.scale.set(1.6, 0.8, 3.2);
        foot.position.set(sx * legOffset, 0.1, -0.75);
        g.add(foot);
      }

      const crossBeam = new THREE.Mesh(this.unitBoxGeo, this.steelMat);
      crossBeam.scale.set(s * 0.72, 0.42, 0.42);
      crossBeam.position.set(0, p.liftY * 0.52, 0);
      g.add(crossBeam);

      // Top aviation strobe pair
      const lightBar = new THREE.Mesh(this.unitBoxGeo, this.lightHoodMat);
      lightBar.scale.set(s * 0.8, 0.16, 0.32);
      lightBar.position.set(0, boardCenterY + s * 0.5 + frameThick + 0.18, 0.75);
      g.add(lightBar);
    } else if (p.kind === 'facade_monolith') {
      // Twin architectural rear support piers down to ground
      const legOffset = s * 0.38;
      for (const sx of [-1, 1]) {
        const pier = new THREE.Mesh(this.unitBoxGeo, this.steelMat);
        pier.scale.set(0.95, p.liftY + 1.2, 1.05);
        pier.position.set(sx * legOffset, (p.liftY + 0.6) * 0.5, -0.45);
        g.add(pier);

        const foot = new THREE.Mesh(this.unitBoxGeo, this.concreteMat);
        foot.scale.set(2.1, 1.0, 2.4);
        foot.position.set(sx * legOffset, 0.2, -0.45);
        g.add(foot);
      }

      const lowerShelf = new THREE.Mesh(this.unitBoxGeo, this.frameMat);
      lowerShelf.scale.set(s + frameThick * 2.2, 0.8, 1.6);
      lowerShelf.position.set(0, p.liftY, -0.1);
      g.add(lowerShelf);
    } else {
      // street_kiosk — sleek 2030 sidewalk backlit totem
      const foot = new THREE.Mesh(this.unitBoxGeo, this.concreteMat);
      foot.scale.set(s * 0.62, 0.32, 1.2);
      foot.position.set(0, 0.1, 0);
      g.add(foot);

      const pedestal = new THREE.Mesh(this.unitBoxGeo, this.frameMat);
      pedestal.scale.set(s * 0.42, p.liftY + 0.2, 0.48);
      pedestal.position.set(0, (p.liftY + 0.2) * 0.5, 0);
      g.add(pedestal);

      const kioskId = `${p.id}-base`;
      const cosR = Math.abs(Math.cos(p.rotY));
      const sinR = Math.abs(Math.sin(p.rotY));
      const bw = s + frameThick * 2;
      const colW = Math.max(1.1, bw * cosR + 0.6 * sinR);
      const colD = Math.max(1.1, bw * sinR + 0.6 * cosR);
      this.collisionWorld.addCenteredBox(
        kioskId,
        p.x,
        groundY,
        p.z,
        colW,
        p.liftY + s + frameThick * 2,
        colD,
        { blockCamera: true, tag: 'billboard' },
      );
      this.registeredColliderIds.push(kioskId);
    }

    // Elevated board collider for non-kiosk signs
    if (p.kind !== 'street_kiosk') {
      const cosR = Math.abs(Math.cos(p.rotY));
      const sinR = Math.abs(Math.sin(p.rotY));
      const bw = s + frameThick * 2;
      const colW = bw * cosR + frameDepth * sinR;
      const colD = bw * sinR + frameDepth * cosR;
      const boardId = `${p.id}-board`;
      this.collisionWorld.addCenteredBox(
        boardId,
        p.x,
        groundY + p.liftY,
        p.z,
        colW,
        s + frameThick * 2,
        colD,
        { blockCamera: true, tag: 'billboard' },
      );
      this.registeredColliderIds.push(boardId);
    }

    // Subtle night glow anchor
    this.glowAnchors.push({
      x: p.x,
      y: groundY + boardCenterY,
      z: p.z,
      groundY,
      colorHex: spec.accentHex,
      size: p.kind === 'street_kiosk' ? 4.2 : 11.5,
      poolSize: p.kind === 'street_kiosk' ? 4.8 : 0,
    });
  }

  private buildBannerPlane(): void {
    const whiteMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.3,
        metalness: 0.45,
      }),
    );
    const crimsonMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.35,
        metalness: 0.35,
      }),
    );
    const glassMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: new THREE.Color(0x38bdf8),
        emissiveIntensity: 0.35,
        roughness: 0.12,
        metalness: 0.85,
      }),
    );
    const cableMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x1e293b,
      }),
    );
    const navRedMat = this.track(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    const navGreenMat = this.track(new THREE.MeshBasicMaterial({ color: 0x22c55e }));

    // Aircraft body faces +X in local space; towed banner trails behind along -X
    this.bannerPlaneRoot.add(this.planeGroup);

    // Sleek fuselage
    const fuselage = new THREE.Mesh(this.unitBoxGeo, whiteMat);
    fuselage.scale.set(9.2, 1.55, 1.65);
    this.planeGroup.add(fuselage);

    // Tapered nose cone
    const nose = new THREE.Mesh(this.unitBoxGeo, crimsonMat);
    nose.scale.set(2.4, 1.15, 1.25);
    nose.position.set(5.4, -0.08, 0);
    this.planeGroup.add(nose);

    // Tinted panoramic canopy
    const canopy = new THREE.Mesh(this.unitBoxGeo, glassMat);
    canopy.scale.set(3.2, 0.9, 1.25);
    canopy.position.set(1.8, 0.82, 0);
    this.planeGroup.add(canopy);

    // High main wing
    const wing = new THREE.Mesh(this.unitBoxGeo, whiteMat);
    wing.scale.set(2.3, 0.28, 13.6);
    wing.position.set(0.9, 0.65, 0);
    this.planeGroup.add(wing);

    const wingStripe = new THREE.Mesh(this.unitBoxGeo, crimsonMat);
    wingStripe.scale.set(0.55, 0.31, 13.2);
    wingStripe.position.set(0.35, 0.66, 0);
    this.planeGroup.add(wingStripe);

    // Tail boom, horizontal stabilizer & vertical tail fin
    const tailFin = new THREE.Mesh(this.unitBoxGeo, crimsonMat);
    tailFin.scale.set(2.1, 2.5, 0.24);
    tailFin.position.set(-4.1, 1.35, 0);
    tailFin.rotation.z = -0.22;
    this.planeGroup.add(tailFin);

    const hStab = new THREE.Mesh(this.unitBoxGeo, whiteMat);
    hStab.scale.set(1.4, 0.2, 4.6);
    hStab.position.set(-4.2, 0.32, 0);
    this.planeGroup.add(hStab);

    // Wingtip nav beacons & tail strobe
    const leftNav = new THREE.Mesh(this.unitBoxGeo, navRedMat);
    leftNav.scale.set(0.45, 0.45, 0.45);
    leftNav.position.set(0.9, 0.72, -6.95);
    this.planeGroup.add(leftNav);

    const rightNav = new THREE.Mesh(this.unitBoxGeo, navGreenMat);
    rightNav.scale.set(0.45, 0.45, 0.45);
    rightNav.position.set(0.9, 0.72, 6.95);
    this.planeGroup.add(rightNav);

    const strobe = new THREE.Mesh(this.unitBoxGeo, this.navStrobeMat);
    strobe.scale.set(0.52, 0.52, 0.52);
    strobe.position.set(-4.4, 2.75, 0);
    this.planeGroup.add(strobe);

    // Spinning twin-blade prop + hub at nose
    this.propellerGroup.position.set(6.75, -0.05, 0);
    const propBladeA = new THREE.Mesh(this.unitBoxGeo, this.steelMat);
    propBladeA.scale.set(0.14, 3.3, 0.32);
    this.propellerGroup.add(propBladeA);
    const propBladeB = new THREE.Mesh(this.unitBoxGeo, this.steelMat);
    propBladeB.scale.set(0.14, 0.32, 3.3);
    this.propellerGroup.add(propBladeB);
    this.planeGroup.add(this.propellerGroup);

    // Tow cable linking tail to vertical banner spreader pole
    const cableLen = 14.0;
    const cable = new THREE.Mesh(this.unitBoxGeo, cableMat);
    cable.scale.set(cableLen, 0.14, 0.14);
    cable.position.set(-4.6 - cableLen * 0.5, -0.1, 0);
    this.planeGroup.add(cable);

    // Vertical spreader bar at front of banner
    const barX = -4.6 - cableLen;
    const spreader = new THREE.Mesh(this.unitBoxGeo, this.steelMat);
    spreader.scale.set(0.32, 10.6, 0.32);
    spreader.position.set(barX, -0.1, 0);
    this.planeGroup.add(spreader);

    // Upper & lower bridle lines from cable end to spreader tips
    for (const sy of [-1, 1]) {
      const bridle = new THREE.Mesh(this.unitBoxGeo, cableMat);
      bridle.scale.set(3.2, 0.11, 0.11);
      bridle.position.set(barX + 1.4, -0.1 + sy * 2.55, 0);
      bridle.rotation.z = sy * -0.95;
      this.planeGroup.add(bridle);
    }

    // Wide waving double-sided cloth banner trailing behind spreader bar
    const bannerMesh = new THREE.Mesh(this.bannerGeo, this.bannerMat);
    bannerMesh.position.set(barX - 18.0, -0.1, 0);
    // Flip horizontal orientation so front poster sits right next to the spreader pole
    bannerMesh.rotation.y = Math.PI;
    this.planeGroup.add(bannerMesh);
  }

  private startNextBannerFlyby(): void {
    const posterSpec = HERO_POSTERS[this.bannerPosterIdx % HERO_POSTERS.length];
    this.bannerPosterIdx++;
    this.currentCorridor = BANNER_CORRIDORS[this.bannerCorridorIdx % BANNER_CORRIDORS.length];
    this.bannerCorridorIdx++;

    const tex = this.bannerTextures.get(posterSpec.id) ?? null;
    this.bannerMat.map = tex;
    this.bannerMat.emissiveMap = tex;
    this.bannerMat.needsUpdate = true;

    const dx = this.currentCorridor.endX - this.currentCorridor.startX;
    const dz = this.currentCorridor.endZ - this.currentCorridor.startZ;
    const dist = Math.hypot(dx, dz);
    this.bannerFlightDuration = Math.max(36, dist / this.currentCorridor.speed);
    this.bannerFlightTime = 0;
    this.bannerActive = true;
    this.bannerPlaneRoot.visible = true;
  }

  private evaluateCorridorPoint(t: number, out: THREE.Vector3): void {
    const c = this.currentCorridor;
    const dx = c.endX - c.startX;
    const dz = c.endZ - c.startZ;
    const len = Math.max(1, Math.hypot(dx, dz));
    const perpX = -dz / len;
    const perpZ = dx / len;
    const curve = Math.sin(t * Math.PI) * c.curveAmp;
    out.set(
      c.startX + dx * t + perpX * curve,
      c.altitude + Math.sin(t * Math.PI * 3.0) * 2.4,
      c.startZ + dz * t + perpZ * curve,
    );
  }

  public update(
    dt: number,
    dayFactor: number,
    elapsedSec: number,
    allowBannerPlane: boolean,
  ): void {
    const night = THREE.MathUtils.clamp(1 - dayFactor, 0, 1);
    if (Math.abs(night - this.nightGlowLevel) > 0.012) {
      this.nightGlowLevel = night;
      // Gentle emissive boost at dusk/night so hero posters stay crisp without blowing out
      const posterEmissive = 0.24 + night * 0.72;
      for (const mat of this.posterMaterials.values()) {
        mat.emissiveIntensity = posterEmissive;
      }
      const stripEmissive = 0.35 + night * 1.15;
      for (let i = 0; i < this.accentStripMaterials.length; i++) {
        this.accentStripMaterials[i].emissiveIntensity = stripEmissive;
      }
      this.lightHoodMat.emissiveIntensity = 0.25 + night * 1.4;
      this.bannerMat.emissiveIntensity = 0.16 + night * 0.62;
    }

    if (!allowBannerPlane) {
      this.bannerPlaneRoot.visible = false;
      return;
    }

    if (!this.bannerActive) {
      this.bannerCooldownSec -= dt;
      if (this.bannerCooldownSec <= 0) {
        this.startNextBannerFlyby();
      }
      return;
    }

    this.bannerFlightTime += dt;
    const t = this.bannerFlightTime / this.bannerFlightDuration;
    if (t >= 1.0) {
      this.bannerActive = false;
      this.bannerPlaneRoot.visible = false;
      // Infrequent, special-event cooldown: 3.5 to 6 minutes between flybys
      this.bannerCooldownSec = 210 + Math.random() * 150;
      return;
    }

    this.evaluateCorridorPoint(t, this.planePosScratch);
    this.evaluateCorridorPoint(Math.min(1, t + 0.01), this.planeNextScratch);
    this.planeGroup.position.copy(this.planePosScratch);

    const vx = this.planeNextScratch.x - this.planePosScratch.x;
    const vz = this.planeNextScratch.z - this.planePosScratch.z;
    const heading = Math.atan2(-vz, vx);
    this.planeGroup.rotation.set(
      Math.sin(elapsedSec * 1.2) * 0.025,
      heading,
      Math.sin(elapsedSec * 0.7) * 0.02,
    );

    // Fast propeller spin & aviation tail strobe blink
    this.propellerGroup.rotation.x += dt * 36;
    const blinkPhase = elapsedSec % 1.4;
    this.navStrobeMat.opacity = blinkPhase < 0.12 ? 1.0 : 0.14;

    // Undulating sine cloth wave along the towed banner trailing length
    const posAttr = this.bannerGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const localX = posAttr.getX(i);
      // With bannerMesh.rotation.y = Math.PI, localX = -18 sits against the spreader pole
      // and localX = +18 is the free trailing edge that flutters in the slipstream.
      const distFromPole = THREE.MathUtils.clamp((localX + 18) / 36, 0, 1);
      const amp = distFromPole * distFromPole * 0.92;
      const wave =
        Math.sin(elapsedSec * 5.2 - distFromPole * 8.4) * amp +
        Math.sin(elapsedSec * 8.1 - distFromPole * 13.0) * (amp * 0.25);
      posAttr.setZ(i, this.bannerBaseZ[i] + wave);
      posAttr.setY(i, this.bannerBaseY[i] + Math.sin(elapsedSec * 2.6 - distFromPole * 4.0) * amp * 0.28);
    }
    posAttr.needsUpdate = true;
  }

  public submitNightGlowAnchors(pool: NightGlowPool): void {
    if (!this.root.visible || this.nightGlowLevel <= 0.04) return;
    for (let i = 0; i < this.glowAnchors.length; i++) {
      const a = this.glowAnchors[i];
      pool.submitAnchor(a.x, a.y, a.z, a.groundY, a.colorHex, a.size, a.poolSize);
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (const id of this.registeredColliderIds) {
      this.collisionWorld.removeBox?.(id);
    }
    this.registeredColliderIds.length = 0;
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;
    this.root.parent?.remove(this.root);
    this.bannerPlaneRoot.parent?.remove(this.bannerPlaneRoot);
  }
}
