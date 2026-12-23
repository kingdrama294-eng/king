import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import { RegionId, ShopCategory } from '../types';
import { mergeStaticGroupMeshes } from './GeometryBatcher';

export interface ShopDefinition {
  id: string;
  name: string;
  subtitle: string;
  category: ShopCategory;
  district: string;
  regionId: RegionId;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  wallColor: number;
  awningColor: number;
  accentColor: number;
  supportsUpgrades?: boolean;
}

export interface BuiltEnterableShop {
  def: ShopDefinition;
  root: THREE.Group;
  interiorGroup: THREE.Group;
  leftDoorHinge: THREE.Group;
  rightDoorHinge: THREE.Group;
  doorColliderId: string;
  doorWorldPos: THREE.Vector3;
  insideEntryWorldPos: THREE.Vector3;
  counterInteractWorldPos: THREE.Vector3;
  clerkWorldPos: THREE.Vector3;
  clerkYaw: number;
  browseSpots: { pos: THREE.Vector3; yaw: number }[];
  lightWorldPos: THREE.Vector3;
  lightColor: number;
  boundsCenterX: number;
  boundsCenterZ: number;
  halfWidthWorld: number;
  halfDepthWorld: number;
  floorY: number;
  ceilingY: number;
  colliderIds: string[];
}

const FLOOR_Y = 0.16;
const DOOR_W = 3.4;
const DOOR_H = 3.05;

function localToWorld(
  originX: number,
  originZ: number,
  rotY: number,
  lx: number,
  lz: number,
): { x: number; z: number } {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return {
    x: originX + lx * cos + lz * sin,
    z: originZ - lx * sin + lz * cos,
  };
}

function createShopFasciaTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 36px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 256, 48);

  ctx.fillStyle = accentHex;
  ctx.font = '700 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle.toUpperCase(), 256, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function toCssHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export function buildEnterableShop(
  def: ShopDefinition,
  materials: MaterialLibrary,
  collision: CollisionWorld,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  trackTex: <T extends THREE.Texture>(t: T) => T,
): BuiltEnterableShop {
  const { id, name, subtitle, category, x, y, z, w, h, d, rotY } = def;
  const root = new THREE.Group();
  root.name = `Shop_${id}`;
  root.position.set(x, y, z);
  root.rotation.y = rotY;

  const shellStaticGroup = new THREE.Group();
  const glassGroup = new THREE.Group();
  const interiorGroup = new THREE.Group();
  root.add(shellStaticGroup, glassGroup, interiorGroup);

  const colliderIds: string[] = [];
  const absCos = Math.abs(Math.cos(rotY));
  const absSin = Math.abs(Math.sin(rotY));

  const addLocalCollider = (
    suffix: string,
    lx: number,
    baseY: number,
    lz: number,
    lw: number,
    lh: number,
    ld: number,
    blockCamera = true,
    tag = 'shop',
  ): string => {
    const cid = `shop-${id}-${suffix}`;
    const wp = localToWorld(x, z, rotY, lx, lz);
    const ww = lw * absCos + ld * absSin;
    const wd = lw * absSin + ld * absCos;
    collision.addCenteredBox(cid, wp.x, y + baseY, wp.z, ww, lh, wd, {
      blockCamera,
      tag,
    });
    colliderIds.push(cid);
    return cid;
  };

  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: def.wallColor,
      roughness: 0.72,
      metalness: 0.1,
    }),
  );
  const awningMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: def.awningColor,
      roughness: 0.45,
      metalness: 0.25,
    }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: def.accentColor,
      emissive: def.accentColor,
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.35,
    }),
  );
  const floorTileMat = trackMat(
    new THREE.MeshStandardMaterial({
      color:
        category === 'tech'
          ? 0x111827
          : category === 'medmart'
            ? 0xe2e8f0
            : category === 'general'
              ? 0x8c6239
              : category === 'apparel'
                ? 0x1e293b
                : 0xd6d3d1,
      roughness: category === 'general' ? 0.68 : 0.38,
      metalness: category === 'tech' ? 0.22 : 0.06,
    }),
  );
  const counterBaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color:
        category === 'bistro' || category === 'cafe' || category === 'general'
          ? 0x5c3a21
          : 0x1e293b,
      roughness: 0.55,
      metalness: 0.15,
    }),
  );
  const counterTopMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: category === 'tech' ? 0x0f172a : 0xf8fafc,
      roughness: 0.24,
      metalness: 0.2,
    }),
  );
  const openSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );

  // ---------------------------------------------------------------------------
  // 1. WALKABLE FLOOR SLAB & STEP-UP FRONT APRON
  // ---------------------------------------------------------------------------
  const floorSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w, FLOOR_Y + 0.35, d)),
    floorTileMat,
  );
  floorSlab.position.set(0, FLOOR_Y * 0.5 - 0.175, 0);
  floorSlab.receiveShadow = true;
  shellStaticGroup.add(floorSlab);
  addLocalCollider('floor', 0, -0.35, 0, w, FLOOR_Y + 0.35, d, false, 'floor');

  // Front concrete threshold apron for seamless walk-in
  const apron = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(DOOR_W + 2.4, FLOOR_Y + 0.25, 2.2)),
    materials.sidewalk,
  );
  apron.position.set(0, FLOOR_Y * 0.5 - 0.135, d * 0.5 + 1.05);
  apron.receiveShadow = true;
  shellStaticGroup.add(apron);
  addLocalCollider(
    'apron',
    0,
    -0.2,
    d * 0.5 + 1.05,
    DOOR_W + 2.4,
    FLOOR_Y + 0.2,
    2.2,
    false,
    'floor',
  );

  // ---------------------------------------------------------------------------
  // 2. PERIMETER WALLS, ROOF SLAB & ROOFTOP EQUIPMENT
  // ---------------------------------------------------------------------------
  const wallT = 0.34;
  const wallH = h - FLOOR_Y;
  const fZ = d * 0.5 - wallT * 0.5;
  const bZ = -d * 0.5 + wallT * 0.5;
  const sideSpan = Math.max(1.0, (w - DOOR_W) * 0.5);
  const sideCenterX = DOOR_W * 0.5 + sideSpan * 0.5;

  // Back wall
  const backWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w, wallH, wallT)),
    wallMat,
  );
  backWall.position.set(0, FLOOR_Y + wallH * 0.5, bZ);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  shellStaticGroup.add(backWall);
  addLocalCollider('wall-back', 0, FLOOR_Y, bZ, w, wallH, wallT, true, 'wall');

  // Left & Right side walls
  for (const [label, sx] of [
    ['wall-left', -w * 0.5 + wallT * 0.5],
    ['wall-right', w * 0.5 - wallT * 0.5],
  ] as const) {
    const sw = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(wallT, wallH, d)),
      wallMat,
    );
    sw.position.set(sx, FLOOR_Y + wallH * 0.5, 0);
    sw.castShadow = true;
    sw.receiveShadow = true;
    shellStaticGroup.add(sw);
    addLocalCollider(label, sx, FLOOR_Y, 0, wallT, wallH, d, true, 'wall');
  }

  // Front facade left & right bays: lower kickplate + header + glass window + dark steel mullions
  const kickH = 0.85;
  const winH = Math.max(1.6, DOOR_H - kickH);
  const headerY = FLOOR_Y + kickH + winH;
  const headerH = Math.max(0.5, h - headerY);

  for (const [sideTag, cx] of [
    ['front-l', -sideCenterX],
    ['front-r', sideCenterX],
  ] as const) {
    const kick = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(sideSpan, kickH, wallT)),
      materials.scifiCharcoal,
    );
    kick.position.set(cx, FLOOR_Y + kickH * 0.5, fZ);
    kick.castShadow = true;
    shellStaticGroup.add(kick);

    const upperWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(sideSpan, headerH, wallT)),
      wallMat,
    );
    upperWall.position.set(cx, headerY + headerH * 0.5, fZ);
    upperWall.castShadow = true;
    shellStaticGroup.add(upperWall);

    // Side storefront glazing (transparent, kept outside static opaque merge)
    const winGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(Math.max(0.6, sideSpan - 0.3), winH, 0.08)),
      materials.glassStorefront,
    );
    winGlass.position.set(cx, FLOOR_Y + kickH + winH * 0.5, fZ);
    glassGroup.add(winGlass);

    // Edge mullions
    const mullionGeo = trackGeo(new THREE.BoxGeometry(0.14, winH, wallT + 0.04));
    const mInner = new THREE.Mesh(mullionGeo, materials.darkSteel);
    mInner.position.set(cx < 0 ? -DOOR_W * 0.5 - 0.07 : DOOR_W * 0.5 + 0.07, FLOOR_Y + kickH + winH * 0.5, fZ);
    shellStaticGroup.add(mInner);

    addLocalCollider(sideTag, cx, FLOOR_Y, fZ, sideSpan, wallH, wallT, true, 'wall');
  }

  // Front transom above double doorway
  const transomH = Math.max(0.4, h - (FLOOR_Y + DOOR_H));
  const transom = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(DOOR_W, transomH, wallT)),
    wallMat,
  );
  transom.position.set(0, FLOOR_Y + DOOR_H + transomH * 0.5, fZ);
  transom.castShadow = true;
  shellStaticGroup.add(transom);
  addLocalCollider('front-transom', 0, FLOOR_Y + DOOR_H, fZ, DOOR_W, transomH, wallT, true, 'wall');

  // Roof slab + solid collider for flight landing
  const roofThick = 0.34;
  const roofSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w + 0.4, roofThick, d + 0.4)),
    materials.concreteDark,
  );
  roofSlab.position.set(0, h + roofThick * 0.5, 0);
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  shellStaticGroup.add(roofSlab);
  addLocalCollider('roof', 0, h, 0, w + 0.4, roofThick, d + 0.4, true, 'roof');

  // Parapet lip & glowing roof accent line
  const parapet = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w + 0.55, 0.42, d + 0.55)),
    materials.scifiNavyPanel,
  );
  parapet.position.set(0, h + roofThick + 0.2, 0);
  shellStaticGroup.add(parapet);

  const roofNeon = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w + 0.62, 0.14, 0.16)),
    accentMat,
  );
  roofNeon.position.set(0, h + roofThick + 0.18, d * 0.5 + 0.26);
  shellStaticGroup.add(roofNeon);

  // Rooftop HVAC unit
  const hvac = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.8, 1.1, 2.2)),
    materials.brushedAluminum,
  );
  hvac.position.set(-w * 0.25, h + roofThick + 0.55, -d * 0.2);
  hvac.castShadow = true;
  shellStaticGroup.add(hvac);
  addLocalCollider('hvac', -w * 0.25, h + roofThick, -d * 0.2, 2.8, 1.1, 2.2, false, 'prop');

  // Front Awning + Illuminated Marquee Sign + Window OPEN sign
  const awningW = Math.min(w - 0.8, DOOR_W + 7.2);
  const awning = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(awningW, 0.28, 2.15)),
    awningMat,
  );
  awning.position.set(0, FLOOR_Y + DOOR_H + 0.24, d * 0.5 + 0.98);
  awning.castShadow = true;
  shellStaticGroup.add(awning);

  const signW = Math.min(w - 1.4, Math.max(7.2, awningW * 0.92));
  const signTex = trackTex(
    createShopFasciaTexture(
      name,
      subtitle,
      '#0b1322',
      toCssHex(def.accentColor),
    ),
  );
  const signMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffffff,
      emissiveMap: signTex,
      emissiveIntensity: 0.72,
      roughness: 0.35,
    }),
  );
  const signBoard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(signW, 1.28)),
    signMat,
  );
  signBoard.position.set(0, FLOOR_Y + DOOR_H + 1.18, d * 0.5 + 0.12);
  root.add(signBoard);

  const openSign = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.92, 0.38, 0.08)),
    openSignMat,
  );
  openSign.position.set(DOOR_W * 0.5 + 1.35, FLOOR_Y + 1.85, fZ + 0.16);
  shellStaticGroup.add(openSign);

  // Merge static opaque shell parts into minimal batched draw calls
  mergeStaticGroupMeshes(shellStaticGroup, { trackGeo });

  // ---------------------------------------------------------------------------
  // 3. DOUBLE SWINGING GLASS DOORS
  // ---------------------------------------------------------------------------
  const leafW = DOOR_W * 0.48;
  const leafH = DOOR_H - 0.12;
  const buildDoorLeaf = (side: -1 | 1): THREE.Group => {
    const hinge = new THREE.Group();
    hinge.position.set(side * (DOOR_W * 0.5 - 0.03), FLOOR_Y, fZ);
    const dir = side < 0 ? 1 : -1;

    const glassLeaf = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(leafW - 0.12, leafH - 0.18, 0.06)),
      materials.glassStorefront,
    );
    glassLeaf.position.set(dir * (leafW * 0.5), leafH * 0.5, 0);

    const frameTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(leafW, 0.12, 0.1)),
      materials.brushedAluminum,
    );
    frameTop.position.set(dir * (leafW * 0.5), leafH - 0.06, 0);

    const frameBot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(leafW, 0.16, 0.1)),
      materials.brushedAluminum,
    );
    frameBot.position.set(dir * (leafW * 0.5), 0.08, 0);

    const frameOuter = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.1, leafH, 0.1)),
      materials.brushedAluminum,
    );
    frameOuter.position.set(dir * 0.05, leafH * 0.5, 0);

    const pushBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(leafW * 0.65, 0.07, 0.18)),
      accentMat,
    );
    pushBar.position.set(dir * (leafW * 0.56), 1.08, 0);

    hinge.add(glassLeaf, frameTop, frameBot, frameOuter, pushBar);
    root.add(hinge);
    return hinge;
  };

  const leftDoorHinge = buildDoorLeaf(-1);
  const rightDoorHinge = buildDoorLeaf(1);
  const doorColliderId = addLocalCollider(
    'front-doors',
    0,
    FLOOR_Y,
    fZ,
    DOOR_W - 0.1,
    DOOR_H,
    0.26,
    false,
    'door',
  );

  // ---------------------------------------------------------------------------
  // 4. INTERIOR FURNITURE, COUNTERS, CLERK ANCHORS & DISPLAYS
  // ---------------------------------------------------------------------------
  const addInteriorBox = (
    geom: THREE.BufferGeometry,
    mat: THREE.Material,
    lx: number,
    ly: number,
    lz: number,
    castShadow = false,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(trackGeo(geom), mat);
    m.position.set(lx, FLOOR_Y + ly, lz);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    interiorGroup.add(m);
    return m;
  };

  // Recessed glowing ceiling light strips inside shop
  const ceilStripGeo = new THREE.BoxGeometry(Math.min(w * 0.62, 10), 0.08, 0.36);
  for (const cz of [-d * 0.22, d * 0.16]) {
    addInteriorBox(
      ceilStripGeo,
      materials.warmEmissiveLamp,
      0,
      wallH - 0.1,
      cz,
      false,
    );
  }

  // Primary Service Counter placed near back-center (easy unobstructed path from doorway)
  const counterLz = category === 'mall' ? -d * 0.32 : -d * 0.5 + 2.55;
  const counterLen = category === 'mall' ? 6.4 : Math.min(w - 5.2, 5.2);
  addInteriorBox(
    new THREE.BoxGeometry(counterLen, 1.02, 0.95),
    counterBaseMat,
    0,
    0.51,
    counterLz,
    true,
  );
  addInteriorBox(
    new THREE.BoxGeometry(counterLen + 0.16, 0.1, 1.12),
    counterTopMat,
    0,
    1.07,
    counterLz,
    true,
  );
  // Register / POS monitor screen on counter
  addInteriorBox(
    new THREE.BoxGeometry(0.55, 0.42, 0.12),
    materials.darkSteel,
    -counterLen * 0.25,
    1.33,
    counterLz + 0.12,
  );
  addInteriorBox(
    new THREE.BoxGeometry(0.46, 0.32, 0.05),
    accentMat,
    -counterLen * 0.25,
    1.34,
    counterLz + 0.19,
  );
  addLocalCollider(
    'counter',
    0,
    FLOOR_Y,
    counterLz,
    counterLen + 0.16,
    1.25,
    1.12,
    false,
    'furniture',
  );

  const clerkLocalX = 0;
  const clerkLocalZ = counterLz - 1.1;
  const counterInteractLocalZ = counterLz + 1.25;
  const browseLocals: { lx: number; lz: number; yaw: number }[] = [];

  if (category === 'bistro' || category === 'cafe') {
    const boothMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: category === 'bistro' ? 0x991b1b : 0x065f46,
        roughness: 0.8,
      }),
    );
    const woodMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.6 }),
    );
    // Espresso / Kitchen Bar behind counter
    addInteriorBox(
      new THREE.BoxGeometry(0.85, 0.56, 0.62),
      materials.brushedAluminum,
      counterLen * 0.22,
      1.39,
      counterLz - 0.12,
    );
    addInteriorBox(
      new THREE.BoxGeometry(Math.min(w - 4, 6.2), 1.65, 0.18),
      accentMat,
      0,
      2.55,
      bZ + 0.24,
    );

    // Side dining tables & booths (strictly clear of central 5.4m walkway)
    for (const side of [-1, 1] as const) {
      const bx = side * (w * 0.5 - 2.35);
      for (const bz of [-1.2, 2.2]) {
        addInteriorBox(new THREE.BoxGeometry(1.4, 0.08, 1.1), woodMat, bx, 0.76, bz, true);
        addInteriorBox(new THREE.CylinderGeometry(0.1, 0.16, 0.76, 8), materials.darkSteel, bx, 0.38, bz);
        addInteriorBox(new THREE.BoxGeometry(1.3, 0.52, 0.56), boothMat, bx, 0.26, bz - 0.78);
        addInteriorBox(new THREE.BoxGeometry(1.3, 0.52, 0.56), boothMat, bx, 0.26, bz + 0.78);
        addLocalCollider(`booth-${side}-${bz}`, bx, FLOOR_Y, bz, 1.5, 0.9, 2.1, false, 'furniture');
      }
    }
    browseLocals.push(
      { lx: -2.0, lz: 0.6, yaw: Math.PI },
      { lx: 2.1, lz: 1.8, yaw: -Math.PI * 0.5 },
    );
  } else if (category === 'tech') {
    const holoMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      }),
    );
    // Twin glowing Holo-Display Pedestals left & right
    for (const px of [-w * 0.28, w * 0.28]) {
      addInteriorBox(new THREE.CylinderGeometry(0.65, 0.75, 1.0, 12), materials.scifiNavyPanel, px, 0.5, 0.6, true);
      addInteriorBox(new THREE.BoxGeometry(0.45, 0.45, 0.45), holoMat, px, 1.35, 0.6);
      addLocalCollider(`holo-${px}`, px, FLOOR_Y, 0.6, 1.4, 1.4, 1.4, false, 'furniture');
    }
    // PHONIX Suit Tech Workbench along West inner wall
    addInteriorBox(new THREE.BoxGeometry(1.1, 1.05, 3.2), materials.scifiNavyPanel, -w * 0.5 + 1.15, 0.525, -0.8, true);
    addInteriorBox(new THREE.BoxGeometry(0.14, 1.1, 2.4), holoMat, -w * 0.5 + 0.65, 1.65, -0.8);
    addLocalCollider('tech-bench', -w * 0.5 + 1.15, FLOOR_Y, -0.8, 1.2, 1.5, 3.2, false, 'furniture');
    browseLocals.push(
      { lx: -w * 0.26, lz: 2.0, yaw: Math.PI },
      { lx: w * 0.26, lz: -0.6, yaw: 0 },
    );
  } else if (category === 'apparel') {
    const clothColors = [0xec4899, 0x3b82f6, 0xf59e0b, 0x10b981];
    // Left & Right clothing racks + sneaker plinths
    for (const [idx, rx] of [
      [0, -w * 0.3],
      [1, w * 0.3],
    ] as const) {
      addInteriorBox(new THREE.BoxGeometry(0.85, 1.55, 3.4), materials.brushedAluminum, rx, 0.775, 0.4);
      const rackMat = trackMat(
        new THREE.MeshStandardMaterial({ color: clothColors[idx], roughness: 0.8 }),
      );
      addInteriorBox(new THREE.BoxGeometry(0.65, 0.95, 2.8), rackMat, rx, 1.0, 0.4, true);
      addLocalCollider(`rack-${idx}`, rx, FLOOR_Y, 0.4, 1.0, 1.6, 3.4, false, 'furniture');
    }
    browseLocals.push(
      { lx: -w * 0.18, lz: 0.5, yaw: -Math.PI * 0.5 },
      { lx: w * 0.18, lz: 0.8, yaw: Math.PI * 0.5 },
    );
  } else if (category === 'medmart' || category === 'general') {
    const shelfColor = category === 'medmart' ? 0xf1f5f9 : 0x78553a;
    const shelfMat = trackMat(new THREE.MeshStandardMaterial({ color: shelfColor, roughness: 0.65 }));
    const goodsMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: category === 'medmart' ? 0x14b8a6 : 0xd97706,
        roughness: 0.5,
      }),
    );
    for (const [idx, sx] of [
      [0, -w * 0.28],
      [1, w * 0.28],
    ] as const) {
      addInteriorBox(new THREE.BoxGeometry(0.95, 1.85, 3.8), shelfMat, sx, 0.925, 0.6, true);
      addInteriorBox(new THREE.BoxGeometry(1.02, 0.35, 3.5), goodsMat, sx, 1.25, 0.6);
      addInteriorBox(new THREE.BoxGeometry(1.02, 0.35, 3.5), goodsMat, sx, 0.72, 0.6);
      addLocalCollider(`aisle-${idx}`, sx, FLOOR_Y, 0.6, 1.05, 1.9, 3.9, false, 'furniture');
    }
    // Glowing Drink / Cooler Wall on side
    addInteriorBox(
      new THREE.BoxGeometry(0.55, 2.25, 3.8),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xbae6fd,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.55,
          roughness: 0.22,
        }),
      ),
      -w * 0.5 + 0.55,
      1.125,
      -0.4,
    );
    browseLocals.push(
      { lx: -w * 0.16, lz: 0.8, yaw: -Math.PI * 0.5 },
      { lx: w * 0.16, lz: 0.2, yaw: Math.PI * 0.5 },
    );
  } else if (category === 'mall') {
    // Grand Mall Concourse: central planter fountain, side boutique kiosks, skylight atrium beams, benches
    addInteriorBox(
      new THREE.CylinderGeometry(2.6, 2.8, 0.65, 16),
      materials.scifiNavyPanel,
      0,
      0.325,
      2.2,
      true,
    );
    addInteriorBox(
      new THREE.CylinderGeometry(2.1, 2.1, 0.18, 16),
      accentMat,
      0,
      0.7,
      2.2,
    );
    addInteriorBox(
      new THREE.CylinderGeometry(0.35, 0.45, 2.1, 10),
      materials.woodBench,
      0,
      1.6,
      2.2,
    );
    addInteriorBox(
      new THREE.DodecahedronGeometry(1.5, 0),
      materials.foliageLight,
      0,
      3.1,
      2.2,
      true,
    );
    addLocalCollider('mall-fountain', 0, FLOOR_Y, 2.2, 5.2, 1.4, 5.2, false, 'furniture');

    // Side boutique showcase pods inside Grand Mall
    for (const [tag, px, col] of [
      ['pod-w', -10.5, 0x38bdf8],
      ['pod-e', 10.5, 0xa855f7],
    ] as const) {
      const podMat = trackMat(
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55 }),
      );
      addInteriorBox(new THREE.BoxGeometry(4.6, 1.15, 7.2), materials.scifiNavyPanel, px, 0.575, -1.2, true);
      addInteriorBox(new THREE.BoxGeometry(4.2, 0.16, 6.8), podMat, px, 1.22, -1.2);
      addLocalCollider(`mall-${tag}`, px, FLOOR_Y, -1.2, 4.7, 1.4, 7.3, false, 'furniture');
    }

    // Mall Concourse Benches
    for (const bx of [-5.5, 5.5]) {
      addInteriorBox(new THREE.BoxGeometry(2.4, 0.52, 0.8), materials.woodBench, bx, 0.26, 4.8);
      addLocalCollider(`mall-bench-${bx}`, bx, FLOOR_Y, 4.8, 2.5, 0.65, 0.85, false, 'furniture');
    }
    browseLocals.push(
      { lx: -6.4, lz: -1.4, yaw: -Math.PI * 0.5 },
      { lx: 6.4, lz: -0.6, yaw: Math.PI * 0.5 },
      { lx: -3.2, lz: 4.0, yaw: Math.PI * 0.25 },
    );
  }

  const doorWorld2d = localToWorld(x, z, rotY, 0, fZ + 0.9);
  const insideEntry2d = localToWorld(x, z, rotY, 0, fZ - 2.0);
  const counterInteract2d = localToWorld(x, z, rotY, 0, counterInteractLocalZ);
  const clerkWorld2d = localToWorld(x, z, rotY, clerkLocalX, clerkLocalZ);
  const lightWorld2d = localToWorld(x, z, rotY, 0, 0.5);

  return {
    def,
    root,
    interiorGroup,
    leftDoorHinge,
    rightDoorHinge,
    doorColliderId,
    doorWorldPos: new THREE.Vector3(doorWorld2d.x, y + FLOOR_Y, doorWorld2d.z),
    insideEntryWorldPos: new THREE.Vector3(insideEntry2d.x, y + FLOOR_Y, insideEntry2d.z),
    counterInteractWorldPos: new THREE.Vector3(
      counterInteract2d.x,
      y + FLOOR_Y,
      counterInteract2d.z,
    ),
    clerkWorldPos: new THREE.Vector3(clerkWorld2d.x, y + FLOOR_Y, clerkWorld2d.z),
    clerkYaw: rotY,
    browseSpots: browseLocals.map((b) => {
      const wp = localToWorld(x, z, rotY, b.lx, b.lz);
      return {
        pos: new THREE.Vector3(wp.x, y + FLOOR_Y, wp.z),
        yaw: rotY + b.yaw,
      };
    }),
    lightWorldPos: new THREE.Vector3(
      lightWorld2d.x,
      y + Math.min(h - 0.6, 4.4),
      lightWorld2d.z,
    ),
    lightColor:
      category === 'tech'
        ? 0xdbeafe
        : category === 'medmart'
          ? 0xe0f2fe
          : 0xffedd5,
    boundsCenterX: x,
    boundsCenterZ: z,
    halfWidthWorld: (w * absCos + d * absSin) * 0.5,
    halfDepthWorld: (w * absSin + d * absCos) * 0.5,
    floorY: y + FLOOR_Y,
    ceilingY: y + h,
    colliderIds,
  };
}
