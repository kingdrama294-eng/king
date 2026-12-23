import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';

export interface TerminalFlightStatusRow {
  flightCode: string;
  destination: string;
  gate: string;
  status: string;
  accentColor: string;
}

interface AutoSlidingDoor {
  id: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  leftPanel: THREE.Mesh;
  rightPanel: THREE.Mesh;
  baseCenterOffset: number;
  openProgress: number;
  holdTimer: number;
  colliderId: string;
}

interface CarouselSuitcase {
  mesh: THREE.Group;
  angle: number;
  speed: number;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
}

export const TERMINAL_BOUNDS = {
  minX: 110,
  maxX: 139,
  minZ: 565,
  maxZ: 735,
  groundY: 0.18,
  upperY: 5.4,
  roofY: 14.0,
} as const;

export const GATE_WORLD_Z = [590, 650, 710] as const;

function createAirportSignCanvas(
  mainText: string,
  subText: string,
  bgHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 1008, 176);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mainText, 512, 76);

  ctx.fillStyle = accentHex;
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText(subText, 512, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawFidsBoard(
  ctx: CanvasRenderingContext2D,
  rows: readonly TerminalFlightStatusRow[],
): void {
  ctx.fillStyle = '#050a14';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#0c1b33';
  ctx.fillRect(0, 0, 512, 46);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('PHONIX SKYPORT · DEPARTURES / ARRIVALS', 18, 24);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 14px monospace';
  ctx.fillText('FLIGHT', 18, 66);
  ctx.fillText('ROUTE', 120, 66);
  ctx.fillText('GATE', 310, 66);
  ctx.fillText('STATUS', 385, 66);

  rows.forEach((r, idx) => {
    const y = 104 + idx * 46;
    ctx.fillStyle = idx % 2 === 0 ? '#0b1424' : '#08101d';
    ctx.fillRect(10, y - 18, 492, 38);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 18px monospace';
    ctx.fillText(r.flightCode, 18, y);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(r.destination, 120, y);

    ctx.fillStyle = '#facc15';
    ctx.font = '800 18px monospace';
    ctx.fillText(r.gate, 316, y);

    ctx.fillStyle = r.accentColor;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(r.status, 385, y);
  });
}

export class AirportTerminalBuilder {
  public readonly root = new THREE.Group();
  private readonly doors: AutoSlidingDoor[] = [];
  private readonly suitcases: CarouselSuitcase[] = [];
  private readonly gateBeaconMats: THREE.MeshStandardMaterial[] = [];
  private readonly interiorGlowMats: THREE.MeshStandardMaterial[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private fidsCanvas!: HTMLCanvasElement;
  private fidsCtx!: CanvasRenderingContext2D;
  private fidsTex!: THREE.CanvasTexture;
  private fidsRefreshTimer = 0;
  private lastFidsSignature = '';

  constructor(
    parent: THREE.Group,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly sound?: SoundEffects,
  ) {
    this.root.name = 'PhonixInternationalTerminal';
    parent.add(this.root);
    this.buildTerminal();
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

  private buildTerminal(): void {
    const minX = TERMINAL_BOUNDS.minX; // 110
    const maxX = TERMINAL_BOUNDS.maxX; // 139
    const minZ = TERMINAL_BOUNDS.minZ; // 565
    const maxZ = TERMINAL_BOUNDS.maxZ; // 735
    const w = maxX - minX; // 29
    const d = maxZ - minZ; // 170
    const cx = (minX + maxX) * 0.5; // 124.5
    const cz = (minZ + maxZ) * 0.5; // 650

    // Materials tailored for sleek international aviation architecture
    const terrazzoMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdbe3ec,
        roughness: 0.34,
        metalness: 0.08,
      }),
    );
    const upperFloorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.42,
        metalness: 0.1,
      }),
    );
    const carpetMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e3a5f,
        roughness: 0.88,
        metalness: 0.02,
      }),
    );
    const intWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.65,
        metalness: 0.08,
      }),
    );
    const curtainGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xb7e4ff,
        roughness: 0.08,
        metalness: 0.12,
        transparent: true,
        opacity: 0.28,
        clearcoat: 0.9,
        depthWrite: false,
      }),
    );
    const railingGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x99d6ff,
        roughness: 0.1,
        metalness: 0.1,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    const ceilingStripMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfde68a,
        emissiveIntensity: 1.05,
        roughness: 0.2,
      }),
    );
    this.interiorGlowMats.push(ceilingStripMat);

    // -----------------------------------------------------------------
    // 1. GROUND FLOOR SLAB + CURBSIDE PLAZA + PERIMETER SEAL WINGS
    // -----------------------------------------------------------------
    const groundSlab = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(w, 0.24, d)),
      terrazzoMat,
    );
    groundSlab.position.set(cx, 0.06, cz);
    groundSlab.receiveShadow = true;
    this.root.add(groundSlab);
    this.collision.addCenteredBox('term-ground-floor', cx, -0.06, cz, w, 0.24, d, {
      blockCamera: false,
      tag: 'floor',
    });

    // Subtle terrazzo concourse lane accents
    const floorBandGeo = this.trackGeo(new THREE.BoxGeometry(2.2, 0.015, d - 12));
    const floorBand = new THREE.Mesh(floorBandGeo, carpetMat);
    floorBand.position.set(117.5, 0.185, cz);
    floorBand.receiveShadow = true;
    this.root.add(floorBand);

    // East Curbside Drop-off & Arrivals Plaza (x=139..142.4, z=563..737)
    const curbPlaza = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.4, 0.22, d + 4)),
      this.materialLib.sidewalk,
    );
    curbPlaza.position.set(140.7, 0.05, cz);
    curbPlaza.receiveShadow = true;
    this.root.add(curbPlaza);
    this.collision.addCenteredBox('term-curb-plaza', 140.7, -0.06, cz, 3.4, 0.22, d + 4, {
      blockCamera: false,
      tag: 'sidewalk',
    });

    // -----------------------------------------------------------------
    // 2. SOLID NORTH / SOUTH END WALLS + CURBSIDE / AIRSIDE GLASS WALLS
    // -----------------------------------------------------------------
    // North End Wall (z = 565) & South End Wall (z = 735)
    for (const [wid, wz] of [
      ['term-wall-n', minZ],
      ['term-wall-s', maxZ],
    ] as const) {
      const wall = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(w, 13.8, 0.55)),
        this.materialLib.scifiWhitePanel,
      );
      wall.position.set(cx, 6.9, wz);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.root.add(wall);
      this.collision.addCenteredBox(wid, cx, 0, wz, w, 13.8, 0.65, {
        blockCamera: true,
        tag: 'building',
      });
    }

    // Exterior Structural Mullion Pillars every 12m along East (x=139) & West (x=110)
    const colGeo = this.trackGeo(new THREE.BoxGeometry(0.65, 13.8, 0.65));
    for (let z = minZ; z <= maxZ + 0.1; z += 14.16) {
      for (const sx of [minX + 0.3, maxX - 0.3]) {
        const col = new THREE.Mesh(colGeo, this.materialLib.scifiNavyPanel);
        col.position.set(sx, 6.9, z);
        col.castShadow = true;
        this.root.add(col);
      }
    }

    // East Curbside Wall (x = 139) with 3 wide Automatic Sliding Glass Doorways (z=612, 650, 688)
    const eastDoorsZ = [612, 650, 688];
    this.buildWallWithAutoDoors({
      wallX: maxX,
      zStart: minZ,
      zEnd: maxZ,
      doorCentersZ: eastDoorsZ,
      doorWidth: 4.8,
      doorHeight: 3.5,
      wallHeight: 13.8,
      glassMat: curtainGlassMat,
      solidBaseMat: this.materialLib.scifiWhitePanel,
      idPrefix: 'east-curb',
      doorIds: ['door-term-departures', 'door-term-central', 'door-term-arrivals'],
    });

    // East Curbside Overhanging Canopy (x=139..143.4, y=6.1) + Departures/Arrivals Sign
    const curbCanopy = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.6, 0.38, d - 16)),
      this.materialLib.scifiNavyPanel,
    );
    curbCanopy.position.set(141.3, 5.9, cz);
    curbCanopy.castShadow = true;
    this.root.add(curbCanopy);

    const facadeSignTex = this.trackTex(
      createAirportSignCanvas(
        'PHONIX INTERNATIONAL AIRPORT',
        'DEPARTURES  ·  TICKETING  ·  GATES A1 - C3  ·  ARRIVALS',
        '#091224',
        '#00f0ff',
      ),
    );
    const facadeSignMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: facadeSignTex,
        emissive: 0x00f0ff,
        emissiveMap: facadeSignTex,
        emissiveIntensity: 0.72,
        roughness: 0.3,
      }),
    );
    const curbSign = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 2.2, 46)),
      facadeSignMat,
    );
    curbSign.position.set(143.65, 6.2, cz);
    this.root.add(curbSign);

    // Roof Fascia Sign facing BOTH East (City/Road) & West (Runway/Airside)
    for (const [sx, ry] of [
      [142.8, Math.PI / 2],
      [107.2, -Math.PI / 2],
    ] as const) {
      const rSign = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(54, 3.0)),
        facadeSignMat,
      );
      rSign.position.set(sx, 14.3, cz);
      rSign.rotation.y = ry;
      this.root.add(rSign);
    }

    // West Airside Curtain Wall (x = 110): Ground Floor Airside Gate Door (z=650) +
    // Upper Floor Jetbridge Boarding Portals at Gates A1 (590), B2 (650), C3 (710)
    this.buildWallWithAutoDoors({
      wallX: minX,
      zStart: minZ,
      zEnd: maxZ,
      doorCentersZ: [650],
      doorWidth: 4.4,
      doorHeight: 3.4,
      wallHeight: 5.2,
      glassMat: curtainGlassMat,
      solidBaseMat: this.materialLib.scifiWhitePanel,
      idPrefix: 'west-ground',
      doorIds: ['door-term-apron'],
    });

    // West Upper Wall (y=5.4..13.8) with open Jetbridge Gate Portals at z = 590, 650, 710
    const westUpperSegments: [number, number][] = [
      [minZ, 588.2],
      [591.8, 648.2],
      [651.8, 708.2],
      [711.8, maxZ],
    ];
    westUpperSegments.forEach(([z0, z1], idx) => {
      const segLen = z1 - z0;
      const segZ = (z0 + z1) * 0.5;
      const pane = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.32, 8.4, segLen)),
        curtainGlassMat,
      );
      pane.position.set(minX, 9.6, segZ);
      this.root.add(pane);
      this.collision.addCenteredBox(
        `term-west-upper-seg-${idx}`,
        minX,
        5.4,
        segZ,
        0.55,
        8.4,
        segLen,
        { blockCamera: true, tag: 'building' },
      );
    });
    // Lintel headers above the 3 Jetbridge Portals (y=8.6..13.8)
    for (const gz of GATE_WORLD_Z) {
      const lintel = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.36, 5.2, 3.6)),
        curtainGlassMat,
      );
      lintel.position.set(minX, 11.2, gz);
      this.root.add(lintel);
      this.collision.addCenteredBox(`term-west-lintel-${gz}`, minX, 8.6, gz, 0.55, 5.2, 3.6, {
        blockCamera: true,
        tag: 'building',
      });
    }

    // -----------------------------------------------------------------
    // 3. SECOND FLOOR CONCOURSE DECK (y = 5.4), STAIRWELLS & ROOF WING
    // -----------------------------------------------------------------
    // West Airside Upper Concourse (x in [110, 121.5], z in [565, 735]) — continuous!
    const upperWest = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(11.5, 0.36, d)),
      upperFloorMat,
    );
    upperWest.position.set(115.75, 5.22, cz);
    upperWest.receiveShadow = true;
    upperWest.castShadow = true;
    this.root.add(upperWest);
    this.collision.addCenteredBox('term-upper-west', 115.75, 5.04, cz, 11.5, 0.36, d, {
      blockCamera: false,
      tag: 'floor',
    });

    // Upper Concourse Strip alongside stairwells (x in [121.5, 125.5]), broken ONLY at stairs
    // North Stairwell: z in [606, 624]; South Stairwell: z in [676, 694]
    const upperEastSegs: [number, number][] = [
      [minZ, 606],
      [624, 676],
      [694, maxZ],
    ];
    upperEastSegs.forEach(([z0, z1], idx) => {
      const segLen = z1 - z0;
      const segZ = (z0 + z1) * 0.5;
      const deck = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(4.0, 0.36, segLen)),
        upperFloorMat,
      );
      deck.position.set(123.5, 5.22, segZ);
      deck.receiveShadow = true;
      this.root.add(deck);
      this.collision.addCenteredBox(
        `term-upper-mid-${idx}`,
        123.5,
        5.04,
        segZ,
        4.0,
        0.36,
        segLen,
        { blockCamera: false, tag: 'floor' },
      );

      // Glass Atrium Balustrade along x=125.4 overlooking Ground Floor Atrium
      const rail = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.12, 1.15, segLen)),
        railingGlassMat,
      );
      rail.position.set(125.4, 5.98, segZ);
      const cap = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.16, 0.08, segLen)),
        this.materialLib.brushedAluminum,
      );
      cap.position.set(125.4, 6.56, segZ);
      this.root.add(rail, cap);
      this.collision.addCenteredBox(`term-rail-mid-${idx}`, 125.4, 5.4, segZ, 0.28, 1.2, segLen, {
        blockCamera: false,
        tag: 'fence',
      });
    });

    // North & South Mezzanine Observation Lounges spanning East (x in [125.5, 139])
    for (const [mz0, mz1, tag] of [
      [minZ, 594, 'n'],
      [706, maxZ, 's'],
    ] as const) {
      const mLen = mz1 - mz0;
      const mZ = (mz0 + mz1) * 0.5;
      const mez = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(13.5, 0.36, mLen)),
        upperFloorMat,
      );
      mez.position.set(132.25, 5.22, mZ);
      mez.receiveShadow = true;
      this.root.add(mez);
      this.collision.addCenteredBox(`term-mez-${tag}`, 132.25, 5.04, mZ, 13.5, 0.36, mLen, {
        blockCamera: false,
        tag: 'floor',
      });

      const railEdgeZ = tag === 'n' ? mz1 - 0.1 : mz0 + 0.1;
      const rail = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(13.5, 1.15, 0.12)),
        railingGlassMat,
      );
      rail.position.set(132.25, 5.98, railEdgeZ);
      this.root.add(rail);
      this.collision.addCenteredBox(
        `term-mez-rail-${tag}`,
        132.25,
        5.4,
        railEdgeZ,
        13.5,
        1.2,
        0.28,
        { blockCamera: false, tag: 'fence' },
      );
    }

    // Dual Walkable Escalator / Grand Staircase Wells connecting Ground (y=0.18) <-> Floor 2 (y=5.4)
    this.buildGrandStaircase('stair-north', 123.5, 623.0, 608.0);
    this.buildGrandStaircase('stair-south', 123.5, 677.0, 692.0);

    // Sweeping Composite Gullwing Roof & Central Atrium Skylight (y=14.0..14.7)
    const roofWLeft = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(16.0, 0.65, d + 6)),
      this.materialLib.scifiNavyPanel,
    );
    roofWLeft.position.set(114.5, 14.05, cz);
    roofWLeft.rotation.z = 0.04;
    roofWLeft.castShadow = true;

    const roofWRight = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(14.5, 0.65, d + 6)),
      this.materialLib.scifiNavyPanel,
    );
    roofWRight.position.set(136.0, 14.05, cz);
    roofWRight.rotation.z = -0.04;
    roofWRight.castShadow = true;

    const skylight = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(8.5, 0.25, d - 10)),
      curtainGlassMat,
    );
    skylight.position.set(125.5, 14.45, cz);
    this.root.add(roofWLeft, roofWRight, skylight);

    // Solid walkable Roof Deck Collider so PHONIX can fly up and land on the Terminal Roof!
    this.collision.addCenteredBox('term-roof-deck', 125.0, 13.7, cz, 36.5, 0.9, d + 6, {
      blockCamera: true,
      tag: 'building',
    });

    // Illuminated Linear Architectural Ceiling Lighting Ribbons
    const stripGeo = this.trackGeo(new THREE.BoxGeometry(0.45, 0.12, d - 16));
    for (const lx of [115.5, 125.5, 133.5]) {
      const strip = new THREE.Mesh(stripGeo, ceilingStripMat);
      strip.position.set(lx, 13.6, cz);
      this.root.add(strip);
    }

    // -----------------------------------------------------------------
    // 4. INTERIOR FUNCTIONAL ZONES (GROUND FLOOR & 2ND FLOOR GATES)
    // -----------------------------------------------------------------
    this.buildSecurityCheckpoint(intWallMat, curtainGlassMat);
    this.buildTicketingAndCheckIn(intWallMat);
    this.buildBaggageClaimCarousels();
    this.buildSkyportCafeAndDutyFree(intWallMat);
    this.buildUpperGateLoungesAndJetbridges(carpetMat, railingGlassMat, curtainGlassMat);
    this.buildFidsBoard();
  }

  private buildWallWithAutoDoors(opts: {
    wallX: number;
    zStart: number;
    zEnd: number;
    doorCentersZ: number[];
    doorWidth: number;
    doorHeight: number;
    wallHeight: number;
    glassMat: THREE.Material;
    solidBaseMat: THREE.Material;
    idPrefix: string;
    doorIds: string[];
  }): void {
    const {
      wallX,
      zStart,
      zEnd,
      doorCentersZ,
      doorWidth,
      doorHeight,
      wallHeight,
      glassMat,
      solidBaseMat,
      idPrefix,
      doorIds,
    } = opts;
    const halfD = doorWidth * 0.5;
    let cursorZ = zStart;

    for (let i = 0; i < doorCentersZ.length; i++) {
      const dz = doorCentersZ[i];
      const gapStart = dz - halfD;
      const gapEnd = dz + halfD;

      if (gapStart > cursorZ + 0.1) {
        const segLen = gapStart - cursorZ;
        const segZ = (cursorZ + gapStart) * 0.5;
        this.addCurtainWallSegment(
          `${idPrefix}-seg-${i}`,
          wallX,
          segZ,
          segLen,
          wallHeight,
          glassMat,
          solidBaseMat,
        );
      }

      // Lintel header above doorway
      const lintelH = wallHeight - doorHeight;
      if (lintelH > 0.2) {
        const lintel = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.32, lintelH, doorWidth)),
          glassMat,
        );
        lintel.position.set(wallX, doorHeight + lintelH * 0.5, dz);
        this.root.add(lintel);
        this.collision.addCenteredBox(
          `term-${idPrefix}-lintel-${i}`,
          wallX,
          doorHeight,
          dz,
          0.55,
          lintelH,
          doorWidth,
          { blockCamera: true, tag: 'building' },
        );
      }

      // Door Header Beam + Sensor Strip + Bi-parting Auto Sliding Glass Panels
      const header = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.55, 0.35, doorWidth + 0.4)),
        this.materialLib.scifiNavyPanel,
      );
      header.position.set(wallX, doorHeight + 0.15, dz);
      this.root.add(header);

      const leafGeo = this.trackGeo(new THREE.BoxGeometry(0.1, doorHeight - 0.1, halfD));
      const leftPanel = new THREE.Mesh(leafGeo, glassMat);
      leftPanel.position.set(wallX, (doorHeight - 0.1) * 0.5 + 0.18, dz - halfD * 0.5);
      const rightPanel = new THREE.Mesh(leafGeo, glassMat);
      rightPanel.position.set(wallX, (doorHeight - 0.1) * 0.5 + 0.18, dz + halfD * 0.5);
      this.root.add(leftPanel, rightPanel);

      const colliderId = `term-door-col-${doorIds[i] ?? `${idPrefix}-${i}`}`;
      this.collision.addCenteredBox(colliderId, wallX, 0, dz, 0.42, doorHeight, doorWidth, {
        blockCamera: false,
        tag: 'door',
      });

      this.doors.push({
        id: doorIds[i] ?? `${idPrefix}-${i}`,
        worldX: wallX,
        worldY: 0.18,
        worldZ: dz,
        leftPanel,
        rightPanel,
        baseCenterOffset: halfD * 0.5,
        openProgress: 0,
        holdTimer: 0,
        colliderId,
      });

      cursorZ = gapEnd;
    }

    if (zEnd > cursorZ + 0.1) {
      const segLen = zEnd - cursorZ;
      const segZ = (cursorZ + zEnd) * 0.5;
      this.addCurtainWallSegment(
        `${idPrefix}-seg-tail`,
        wallX,
        segZ,
        segLen,
        wallHeight,
        glassMat,
        solidBaseMat,
      );
    }
  }

  private addCurtainWallSegment(
    id: string,
    x: number,
    z: number,
    len: number,
    height: number,
    glassMat: THREE.Material,
    solidBaseMat: THREE.Material,
  ): void {
    const kickwall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.42, 0.72, len)),
      solidBaseMat,
    );
    kickwall.position.set(x, 0.36, z);
    const glass = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.28, height - 0.72, len)),
      glassMat,
    );
    glass.position.set(x, 0.72 + (height - 0.72) * 0.5, z);
    this.root.add(kickwall, glass);

    this.collision.addCenteredBox(`term-${id}`, x, 0, z, 0.55, height, len, {
      blockCamera: true,
      tag: 'building',
    });
  }

  private buildGrandStaircase(
    id: string,
    x: number,
    bottomZ: number,
    topZ: number,
  ): void {
    const steps = 14;
    const width = 3.8;
    const totalRise = TERMINAL_BOUNDS.upperY - TERMINAL_BOUNDS.groundY;
    const dzTotal = topZ - bottomZ;
    const stepD = Math.abs(dzTotal) / steps;

    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const stepTopY = TERMINAL_BOUNDS.groundY + totalRise * t;
      const sz = THREE.MathUtils.lerp(bottomZ, topZ, t);
      const tread = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(width, 0.32, stepD + 0.16)),
        this.materialLib.concreteMid,
      );
      tread.position.set(x, stepTopY - 0.16, sz);
      this.root.add(tread);

      this.collision.addCenteredBox(
        `term-${id}-step-${s}`,
        x,
        stepTopY - 0.45,
        sz,
        width,
        0.45,
        stepD + 0.25,
        { blockCamera: false, tag: 'ramp' },
      );
    }

    // Side metallic escalator balustrades
    const len = Math.hypot(dzTotal, totalRise);
    const pitch = Math.atan2(totalRise, Math.abs(dzTotal)) * (dzTotal < 0 ? 1 : -1);
    const midZ = (bottomZ + topZ) * 0.5;
    const midY = (TERMINAL_BOUNDS.groundY + TERMINAL_BOUNDS.upperY) * 0.5 + 0.55;
    for (const sx of [-width * 0.5 + 0.08, width * 0.5 - 0.08]) {
      const rail = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.14, 0.95, len)),
        this.materialLib.scifiNavyPanel,
      );
      rail.position.set(x + sx, midY, midZ);
      rail.rotation.x = pitch;
      this.root.add(rail);
    }
  }

  private buildSecurityCheckpoint(
    intWallMat: THREE.Material,
    glassMat: THREE.Material,
  ): void {
    // Divides Landside Hall (x > 125.6) from Airside Lower Lounge (x < 125.6)
    // Open Screening Archways at z = 638..662
    for (const [z0, z1, sid] of [
      [576, 636, 'sec-part-n'],
      [664, 724, 'sec-part-s'],
    ] as const) {
      const len = z1 - z0;
      const cz = (z0 + z1) * 0.5;
      const lowWall = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.32, 1.2, len)),
        intWallMat,
      );
      lowWall.position.set(126.2, 0.78, cz);
      const topGlass = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.14, 2.3, len)),
        glassMat,
      );
      topGlass.position.set(126.2, 2.53, cz);
      this.root.add(lowWall, topGlass);
      this.collision.addCenteredBox(`term-${sid}`, 126.2, 0.18, cz, 0.36, 3.6, len, {
        blockCamera: false,
        tag: 'wall',
      });
    }

    // 3 TSA Screening Walk-Through Metal Detector Archways + X-Ray Baggage Scanners
    const archGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: 1.4,
      }),
    );
    this.interiorGlowMats.push(archGlowMat);

    for (const az of [640, 648, 656]) {
      const pillarL = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.55, 2.5, 0.22)),
        this.materialLib.scifiWhitePanel,
      );
      pillarL.position.set(126.2, 1.43, az - 0.9);
      const pillarR = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.55, 2.5, 0.22)),
        this.materialLib.scifiWhitePanel,
      );
      pillarR.position.set(126.2, 1.43, az + 0.9);
      const topBar = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.6, 0.32, 2.02)),
        this.materialLib.scifiNavyPanel,
      );
      topBar.position.set(126.2, 2.75, az);
      const statusLed = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.64, 0.09, 1.6)),
        archGlowMat,
      );
      statusLed.position.set(126.2, 2.78, az);

      // X-Ray Scanner Belt beside arch
      const xray = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(3.4, 1.35, 1.15)),
        this.materialLib.scifiCharcoal,
      );
      xray.position.set(126.2, 0.85, az + 2.4);
      this.root.add(pillarL, pillarR, topBar, statusLed, xray);
      this.collision.addCenteredBox(`term-xray-${az}`, 126.2, 0.18, az + 2.4, 3.4, 1.35, 1.15, {
        blockCamera: false,
        tag: 'prop',
      });
    }
  }

  private buildTicketingAndCheckIn(intWallMat: THREE.Material): void {
    // Check-In Desk Island along North Landside Hall (x = 131.5, z = 584..616)
    const counter = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.8, 1.08, 28)),
      this.materialLib.scifiWhitePanel,
    );
    counter.position.set(131.5, 0.72, 600);
    counter.castShadow = true;
    const counterTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.05, 0.1, 28.2)),
      this.materialLib.scifiNavyPanel,
    );
    counterTop.position.set(131.5, 1.28, 600);
    this.root.add(counter, counterTop);
    this.collision.addCenteredBox('term-checkin-island', 131.5, 0.18, 600, 2.0, 1.25, 28, {
      blockCamera: false,
      tag: 'prop',
    });

    // Check-in Monitors & Backwall Airline Header
    const monMat = this.materialLib.neonCyan;
    for (let mz = 589; mz <= 611; mz += 5.5) {
      const mon = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.12, 0.45, 0.72)),
        monMat,
      );
      mon.position.set(131.8, 1.56, mz);
      this.root.add(mon);
    }

    const backWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.35, 3.4, 24)),
      intWallMat,
    );
    backWall.position.set(129.0, 1.88, 600);
    this.root.add(backWall);

    const checkInTex = this.trackTex(
      createAirportSignCanvas(
        'PHONIX AIRLINES · CHECK-IN',
        'BAG DROP  ·  PRIORITY BOARDING  ·  SELF-SERVICE',
        '#0c1b33',
        '#38bdf8',
      ),
    );
    const checkInSignMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: checkInTex,
        emissive: 0x38bdf8,
        emissiveMap: checkInTex,
        emissiveIntensity: 0.55,
      }),
    );
    const checkInSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(20, 1.8)),
      checkInSignMat,
    );
    checkInSign.position.set(129.22, 3.1, 600);
    checkInSign.rotation.y = Math.PI / 2;
    this.root.add(checkInSign);

    // Self-Service Check-In Kiosks near Curbside Departures Doors (x=135.5, z=606..626)
    for (let kz = 605; kz <= 623; kz += 4.5) {
      const pedestal = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.65, 1.55, 0.72)),
        this.materialLib.scifiNavyPanel,
      );
      pedestal.position.set(135.5, 0.95, kz);
      const screen = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.08, 0.55, 0.58)),
        this.materialLib.neonCyan,
      );
      screen.position.set(135.85, 1.38, kz);
      this.root.add(pedestal, screen);
    }
  }

  private buildBaggageClaimCarousels(): void {
    const beltMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.2 }),
    );
    const bagColors = [0xdc2626, 0x0284c7, 0xd97706, 0x0f766e, 0x475569, 0x7c3aed];

    for (const [idx, bz] of [696, 718].entries()) {
      const bx = 132.2;
      const base = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(4.2, 0.52, 12.6)),
        this.materialLib.brushedAluminum,
      );
      base.position.set(bx, 0.44, bz);
      const belt = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(3.8, 0.1, 12.2)),
        beltMat,
      );
      belt.position.set(bx, 0.74, bz);
      const island = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.8, 1.4, 8.6)),
        this.materialLib.scifiNavyPanel,
      );
      island.position.set(bx, 0.88, bz);
      const beacon = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 10)),
        this.materialLib.neonCyan,
      );
      beacon.position.set(bx, 1.72, bz);
      this.root.add(base, belt, island, beacon);

      this.collision.addCenteredBox(`term-bag-claim-${idx}`, bx, 0.18, bz, 4.2, 1.2, 12.6, {
        blockCamera: false,
        tag: 'prop',
      });

      // Moving Suitcases orbiting each carousel!
      for (let s = 0; s < 6; s++) {
        const bagGroup = new THREE.Group();
        const col = bagColors[(idx * 3 + s) % bagColors.length];
        const bodyMat = this.trackMat(
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.48, metalness: 0.15 }),
        );
        const body = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.55, 0.38, 0.75)),
          bodyMat,
        );
        body.position.y = 0.2;
        const handle = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.1, 0.08, 0.24)),
          this.materialLib.darkSteel,
        );
        handle.position.y = 0.42;
        bagGroup.add(body, handle);
        bagGroup.position.set(bx, 0.79, bz);
        this.root.add(bagGroup);

        this.suitcases.push({
          mesh: bagGroup,
          angle: (s / 6) * Math.PI * 2,
          speed: idx % 2 === 0 ? 0.52 : -0.48,
          centerX: bx,
          centerZ: bz,
          radiusX: 1.4,
          radiusZ: 5.35,
        });
      }
    }
  }

  private buildSkyportCafeAndDutyFree(intWallMat: THREE.Material): void {
    // 1. Ground Floor Skyport Café (x = 116.5, z = 682)
    const cafeBase = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.2, 1.1, 9.0)),
      this.materialLib.woodBench,
    );
    cafeBase.position.set(116.5, 0.73, 682);
    const cafeRoof = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.8, 0.26, 9.6)),
      this.materialLib.scifiNavyPanel,
    );
    cafeRoof.position.set(116.5, 3.6, 682);
    const cafeSign = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.14, 0.65, 6.2)),
      this.materialLib.neonOrange,
    );
    cafeSign.position.set(118.9, 3.45, 682);
    this.root.add(cafeBase, cafeRoof, cafeSign);
    this.collision.addCenteredBox('term-cafe-counter', 116.5, 0.18, 682, 4.2, 1.3, 9.0, {
      blockCamera: false,
      tag: 'prop',
    });

    // 2. Floor 2 Duty-Free Boutique & Observation Lounge (x = 117.5, y = 5.4, z = 620)
    const dfWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.8, 3.0, 10.5)),
      intWallMat,
    );
    dfWall.position.set(117.5, 6.9, 620);
    const dfTrim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(5.0, 0.35, 10.7)),
      this.materialLib.neonCyan,
    );
    dfTrim.position.set(117.5, 8.45, 620);
    this.root.add(dfWall, dfTrim);
    this.collision.addCenteredBox('term-dutyfree', 117.5, 5.4, 620, 4.8, 3.2, 10.5, {
      blockCamera: false,
      tag: 'prop',
    });
  }

  private buildUpperGateLoungesAndJetbridges(
    carpetMat: THREE.Material,
    railingGlassMat: THREE.Material,
    curtainGlassMat: THREE.Material,
  ): void {
    const seatGeo = this.trackGeo(new THREE.BoxGeometry(0.65, 0.5, 2.8));
    const backGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.58, 2.8));
    const podiumGeo = this.trackGeo(new THREE.BoxGeometry(1.1, 1.15, 2.2));
    const planterGeo = this.trackGeo(new THREE.CylinderGeometry(0.55, 0.45, 0.72, 10));
    const treeGeo = this.trackGeo(new THREE.ConeGeometry(0.85, 2.1, 8));

    for (let idx = 0; idx < GATE_WORLD_Z.length; idx++) {
      const gz = GATE_WORLD_Z[idx];
      const gateCode = idx === 0 ? 'GATE A1' : idx === 1 ? 'GATE B2' : 'GATE C3';

      // Gate Lounge Carpet Zone
      const pad = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(8.5, 0.02, 18.0)),
        carpetMat,
      );
      pad.position.set(115.2, 5.41, gz);
      this.root.add(pad);

      // Gate Boarding Desk Podium + Illuminated Gate Sign Header
      const podium = new THREE.Mesh(podiumGeo, this.materialLib.scifiNavyPanel);
      podium.position.set(112.4, 5.98, gz - 3.6);
      this.root.add(podium);
      this.collision.addCenteredBox(`term-podium-${idx}`, 112.4, 5.4, gz - 3.6, 1.1, 1.2, 2.2, {
        blockCamera: false,
        tag: 'prop',
      });

      const gateBeaconMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x00f0ff,
          emissive: 0x00f0ff,
          emissiveIntensity: 1.4,
        }),
      );
      this.gateBeaconMats.push(gateBeaconMat);

      const gateTex = this.trackTex(
        createAirportSignCanvas(gateCode, 'PASSENGER BOARDING BRIDGE', '#0b1424', '#00f0ff'),
      );
      const gateSignMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: gateTex,
          emissive: 0x00f0ff,
          emissiveMap: gateTex,
          emissiveIntensity: 0.65,
        }),
      );
      const gateSign = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(3.8, 0.9)),
        gateSignMat,
      );
      gateSign.position.set(110.45, 8.2, gz);
      gateSign.rotation.y = Math.PI / 2;
      this.root.add(gateSign);

      // Two rows of waiting lounge benches facing Apron Window
      for (const rowX of [115.2, 117.6]) {
        for (const rowZ of [gz - 5.5, gz + 5.5]) {
          const seat = new THREE.Mesh(seatGeo, this.materialLib.scifiCharcoal);
          seat.position.set(rowX, 5.65, rowZ);
          const back = new THREE.Mesh(backGeo, this.materialLib.scifiNavyPanel);
          back.position.set(rowX + 0.28, 6.08, rowZ);
          this.root.add(seat, back);
        }
      }

      // Indoor Ornamental Planter beside Lounge
      const pot = new THREE.Mesh(planterGeo, this.materialLib.concreteLight);
      pot.position.set(119.5, 5.76, gz - 8.0);
      const ficus = new THREE.Mesh(treeGeo, this.materialLib.foliageLight);
      ficus.position.set(119.5, 7.1, gz - 8.0);
      this.root.add(pot, ficus);

      // Walkable Enclosed Glass-Walled Jetbridge extending West from x=110 to x=96.5
      // Slopes smoothly from Floor 2 (y=5.4) down to Jet Cabin Door Height (y=4.55)
      const jbLen = 13.8;
      const jbCenterX = 103.2;
      const jbMidY = 4.98;
      const jbPitch = -0.062; // slopes downward West (-X)

      const jbFloor = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(jbLen, 0.28, 3.0)),
        this.materialLib.concreteLight,
      );
      jbFloor.position.set(jbCenterX, jbMidY - 0.14, gz);
      jbFloor.rotation.z = jbPitch;
      jbFloor.castShadow = true;

      const jbRoof = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(jbLen, 0.24, 3.2)),
        this.materialLib.scifiWhitePanel,
      );
      jbRoof.position.set(jbCenterX, jbMidY + 2.85, gz);
      jbRoof.rotation.z = jbPitch;
      jbRoof.castShadow = true;

      for (const sideZ of [-1.45, 1.45]) {
        const glassSide = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(jbLen, 2.75, 0.12)),
          curtainGlassMat,
        );
        glassSide.position.set(jbCenterX, jbMidY + 1.38, gz + sideZ);
        glassSide.rotation.z = jbPitch;
        this.root.add(glassSide);
      }

      const jbTrim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(jbLen, 0.14, 3.28)),
        gateBeaconMat,
      );
      jbTrim.position.set(jbCenterX, jbMidY + 2.75, gz);
      jbTrim.rotation.z = jbPitch;

      const post = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 4.5, 10)),
        this.materialLib.darkSteel,
      );
      post.position.set(97.5, 2.25, gz);
      this.root.add(jbFloor, jbRoof, jbTrim, post);

      // Stepped walkable colliders along Jetbridge floor + guard rails
      for (let s = 0; s < 5; s++) {
        const f = (s + 0.5) / 5;
        const sx = THREE.MathUtils.lerp(110.0, 96.4, f);
        const sy = THREE.MathUtils.lerp(5.4, 4.55, f);
        this.collision.addCenteredBox(`term-jb-${idx}-${s}`, sx, sy - 0.3, gz, 2.85, 0.32, 3.0, {
          blockCamera: false,
          tag: 'bridge',
        });
      }
      this.collision.addCenteredBox(`term-jb-post-${idx}`, 97.5, 0, gz, 0.85, 4.5, 0.85, {
        blockCamera: false,
        tag: 'pillar',
      });
      void railingGlassMat;
    }
  }

  private buildFidsBoard(): void {
    this.fidsCanvas = document.createElement('canvas');
    this.fidsCanvas.width = 512;
    this.fidsCanvas.height = 256;
    this.fidsCtx = this.fidsCanvas.getContext('2d')!;
    drawFidsBoard(this.fidsCtx, [
      { flightCode: 'PA-740', destination: 'MERIDIAN LOOP', gate: 'A1', status: 'BOARDING', accentColor: '#22c55e' },
      { flightCode: 'PA-880', destination: 'ALPINE NORTH', gate: 'B2', status: 'ON TIME', accentColor: '#38bdf8' },
      { flightCode: 'MX-310', destination: 'COASTAL BAY', gate: 'C3', status: 'APPROACH', accentColor: '#facc15' },
    ]);

    this.fidsTex = this.trackTex(new THREE.CanvasTexture(this.fidsCanvas));
    this.fidsTex.colorSpace = THREE.SRGBColorSpace;
    const fidsMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.fidsTex,
        emissive: 0xffffff,
        emissiveMap: this.fidsTex,
        emissiveIntensity: 0.88,
        roughness: 0.25,
      }),
    );

    const frame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.28, 3.2, 6.4)),
      this.materialLib.darkSteel,
    );
    frame.position.set(126.4, 4.2, 650);
    const screen = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(6.0, 2.9)),
      fidsMat,
    );
    screen.position.set(126.58, 4.2, 650);
    screen.rotation.y = Math.PI / 2;
    this.root.add(frame, screen);
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    dayFactor: number,
    flightRows: readonly TerminalFlightStatusRow[],
    gateActiveFlags: readonly boolean[],
    extraActorPositions?: readonly THREE.Vector3[],
  ): void {
    // 1. Auto-Sliding Glass Terminal Doors (open cleanly when player OR passengers approach)
    const triggerSq = 6.2 * 6.2;
    for (let i = 0; i < this.doors.length; i++) {
      const door = this.doors[i];
      const pSq = (playerPos.x - door.worldX) ** 2 + (playerPos.z - door.worldZ) ** 2;
      let someoneNear = pSq <= triggerSq && Math.abs(playerPos.y - door.worldY) < 3.4;

      if (!someoneNear && extraActorPositions) {
        for (let a = 0; a < extraActorPositions.length; a++) {
          const ap = extraActorPositions[a];
          const aSq = (ap.x - door.worldX) ** 2 + (ap.z - door.worldZ) ** 2;
          if (aSq <= 4.8 * 4.8 && Math.abs(ap.y - door.worldY) < 2.2) {
            someoneNear = true;
            break;
          }
        }
      }

      if (someoneNear) {
        door.holdTimer = 0.85;
      } else if (door.holdTimer > 0) {
        door.holdTimer = Math.max(0, door.holdTimer - dt);
      }

      const targetOpen = door.holdTimer > 0 ? 1 : 0;
      const prevOpen = door.openProgress;
      door.openProgress = THREE.MathUtils.damp(door.openProgress, targetOpen, 7.5, dt);
      if (prevOpen < 0.08 && door.openProgress >= 0.08 && pSq <= 16 * 16) {
        this.sound?.playGuardDeflect();
      }

      const slide = door.openProgress * 2.1;
      door.leftPanel.position.z = door.worldZ - door.baseCenterOffset - slide;
      door.rightPanel.position.z = door.worldZ + door.baseCenterOffset + slide;

      this.collision.setBoxEnabled(door.colliderId, door.openProgress < 0.55);
    }

    // 2. Orbiting Suitcases on Baggage Claim Carousels
    for (let i = 0; i < this.suitcases.length; i++) {
      const s = this.suitcases[i];
      s.angle += s.speed * dt;
      s.mesh.position.x = s.centerX + Math.cos(s.angle) * s.radiusX;
      s.mesh.position.z = s.centerZ + Math.sin(s.angle) * s.radiusZ;
      s.mesh.rotation.y = -s.angle;
    }

    // 3. Gate Jetbridge Lights & Interior Lighting Intensity
    const nightBoost = THREE.MathUtils.lerp(0.95, 1.85, 1 - dayFactor);
    for (let i = 0; i < this.interiorGlowMats.length; i++) {
      this.interiorGlowMats[i].emissiveIntensity = nightBoost;
    }
    for (let i = 0; i < this.gateBeaconMats.length; i++) {
      const active = gateActiveFlags[i] ?? false;
      this.gateBeaconMats[i].color.setHex(active ? 0x22c55e : 0x00f0ff);
      this.gateBeaconMats[i].emissive.setHex(active ? 0x22c55e : 0x00f0ff);
      this.gateBeaconMats[i].emissiveIntensity = active ? nightBoost * 1.45 : nightBoost * 0.55;
    }

    // 4. Refresh Live Flight Information Display Board periodically when status changes
    this.fidsRefreshTimer -= dt;
    if (this.fidsRefreshTimer <= 0) {
      this.fidsRefreshTimer = 1.25;
      let sig = '';
      for (let i = 0; i < flightRows.length; i++) {
        sig += `${flightRows[i].flightCode}:${flightRows[i].status}|`;
      }
      if (sig !== this.lastFidsSignature) {
        this.lastFidsSignature = sig;
        drawFidsBoard(this.fidsCtx, flightRows);
        this.fidsTex.needsUpdate = true;
      }
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
