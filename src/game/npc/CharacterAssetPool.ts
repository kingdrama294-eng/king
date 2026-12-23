import * as THREE from 'three';
import {
  buildBackpackGeometry,
  buildBeltGeometry,
  buildBootSoleGeometry,
  buildBootUpperGeometry,
  buildCalfGeometry,
  buildForearmGeometry,
  buildHairStyleGeometries,
  buildHandGeometry,
  buildNeckGeometry,
  buildPelvisGeometry,
  buildSculptedHeadGeometry,
  buildThighGeometry,
  buildUpperArmGeometry,
  HairBuildOutput,
  mergeCleanGeometries,
} from '../characters/StylizedBodyGeometry';
import {
  createOutlineMaterial,
  createStylizedToonGradientMap,
  createStylizedToonMaterial,
} from '../characters/StylizedCharacterMaterials';
import { HairStyle } from './CharacterAppearance';

export type MaterialBucket =
  | 'skin'
  | 'fabric'
  | 'outerFabric'
  | 'denim'
  | 'hair'
  | 'shoeLeather'
  | 'shoeSneaker'
  | 'rubberSole'
  | 'metal'
  | 'glassTint'
  | 'glassClear'
  | 'armor'
  | 'emissive'
  | 'sclera'
  | 'iris'
  | 'pupil'
  | 'lip'
  | 'mouthDark';

function createSoftContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(8, 10, 14, 0.56)');
  grad.addColorStop(0.55, 'rgba(8, 10, 14, 0.24)');
  grad.addColorStop(1, 'rgba(8, 10, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const ALL_HAIR_STYLES: HairStyle[] = [
  'shortCrop',
  'sidePart',
  'slickBack',
  'buzz',
  'curlyAfro',
  'bobCut',
  'longWavy',
  'ponytail',
  'bun',
  'undercut',
];

function buildCurvedTorso(isFemale: boolean): THREE.BufferGeometry {
  const chestR = isFemale ? 0.168 : 0.19;
  const waistR = isFemale ? 0.128 : 0.146;
  const hipR = isFemale ? 0.15 : 0.152;
  const topH = isFemale ? 0.36 : 0.38;

  const pts = [
    new THREE.Vector2(0.001, -0.015),
    new THREE.Vector2(hipR, -0.005),
    new THREE.Vector2(waistR, 0.085),
    new THREE.Vector2(chestR * 0.94, 0.19),
    new THREE.Vector2(chestR, 0.27),
    new THREE.Vector2(chestR * 0.68, 0.335),
    new THREE.Vector2(0.072, topH),
    new THREE.Vector2(0.001, topH + 0.004),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.scale(1.06, 1.0, 0.68);

  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const chestWeight = Math.exp(-((y - 0.24) * (y - 0.24)) / 0.006);
    if (z > 0.02) {
      pos.setZ(i, z + chestWeight * (isFemale ? 0.02 : 0.014));
    }
    if (y < 0.05) {
      const ripple = Math.cos(Math.atan2(z, x) * 6) * 0.003;
      pos.setX(i, x * (1 + ripple));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function buildFlaredSkirt(isDress: boolean): THREE.BufferGeometry {
  const bottomY = isDress ? -0.34 : -0.22;
  const bottomR = isDress ? 0.255 : 0.225;
  const pts = [
    new THREE.Vector2(0.001, bottomY + 0.02),
    new THREE.Vector2(bottomR, bottomY),
    new THREE.Vector2(bottomR * 0.88, bottomY * 0.55),
    new THREE.Vector2(0.168, 0.0),
    new THREE.Vector2(0.148, 0.085),
    new THREE.Vector2(0.001, 0.09),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.scale(1.04, 1.0, 0.78);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y < -0.04) {
      const ang = Math.atan2(z, x);
      const pleat = 1 + Math.sin(ang * 8) * 0.032;
      pos.setX(i, x * pleat);
      pos.setZ(i, z * pleat);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function buildSmoothSneaker(): {
  upper: THREE.BufferGeometry;
  sole: THREE.BufferGeometry;
} {
  const collar = new THREE.CylinderGeometry(0.048, 0.051, 0.055, 8);
  collar.translate(0, -0.005, -0.004);

  const vamp = new THREE.CapsuleGeometry(0.045, 0.085, 2, 6);
  vamp.rotateX(Math.PI / 2);
  vamp.scale(1.02, 0.68, 1.0);
  vamp.translate(0, -0.034, 0.044);

  const heel = new THREE.SphereGeometry(0.048, 6, 5);
  heel.scale(0.98, 0.72, 1.02);
  heel.translate(0, -0.032, -0.016);

  const sole = new THREE.CapsuleGeometry(0.049, 0.112, 2, 6);
  sole.rotateX(Math.PI / 2);
  sole.scale(1.06, 0.36, 1.0);
  sole.translate(0, -0.065, 0.034);
  sole.computeVertexNormals();

  return {
    upper: mergeCleanGeometries([collar, vamp, heel]),
    sole,
  };
}

function buildSmoothDressShoe(): {
  upper: THREE.BufferGeometry;
  sole: THREE.BufferGeometry;
} {
  const quarter = new THREE.CylinderGeometry(0.044, 0.047, 0.042, 8);
  quarter.translate(0, -0.012, -0.004);

  const toe = new THREE.CapsuleGeometry(0.041, 0.105, 2, 6);
  toe.rotateX(Math.PI / 2);
  toe.scale(0.95, 0.62, 1.0);
  toe.translate(0, -0.038, 0.05);

  const outsole = new THREE.CapsuleGeometry(0.044, 0.116, 2, 6);
  outsole.rotateX(Math.PI / 2);
  outsole.scale(0.98, 0.28, 1.0);
  outsole.translate(0, -0.07, 0.04);

  const heel = new THREE.CylinderGeometry(0.038, 0.035, 0.026, 7);
  heel.translate(0, -0.07, -0.018);

  return {
    upper: mergeCleanGeometries([quarter, toe]),
    sole: mergeCleanGeometries([outsole, heel]),
  };
}

function buildSmoothHeelShoe(): {
  upper: THREE.BufferGeometry;
  sole: THREE.BufferGeometry;
} {
  const body = new THREE.CapsuleGeometry(0.038, 0.1, 2, 6);
  body.rotateX(Math.PI / 2 + 0.14);
  body.scale(0.92, 0.56, 1.0);
  body.translate(0, -0.038, 0.045);

  const forefoot = new THREE.CapsuleGeometry(0.04, 0.048, 2, 5);
  forefoot.rotateX(Math.PI / 2);
  forefoot.scale(0.94, 0.28, 1.0);
  forefoot.translate(0, -0.071, 0.076);

  const post = new THREE.CylinderGeometry(0.016, 0.01, 0.056, 6);
  post.translate(0, -0.055, -0.022);

  return {
    upper: body,
    sole: mergeCleanGeometries([forefoot, post]),
  };
}

function buildArmorChestPlate(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0.02),
    new THREE.Vector2(0.162, 0.03),
    new THREE.Vector2(0.158, 0.1),
    new THREE.Vector2(0.198, 0.23),
    new THREE.Vector2(0.194, 0.31),
    new THREE.Vector2(0.118, 0.355),
    new THREE.Vector2(0.001, 0.36),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.scale(1.08, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

export class CharacterAssetPool {
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materialCache = new Map<string, THREE.Material>();
  private readonly textures: THREE.Texture[] = [];

  public readonly toonGradientMap: THREE.DataTexture;
  public readonly outlineMat: THREE.MeshBasicMaterial;
  public readonly contactShadowMat: THREE.MeshBasicMaterial;

  // Core anatomical & clothing LOD 0 geometries
  public readonly pelvis: THREE.BufferGeometry;
  public readonly belt: THREE.BufferGeometry;
  public readonly buckle: THREE.BufferGeometry;
  public readonly torsoMale: THREE.BufferGeometry;
  public readonly torsoFemale: THREE.BufferGeometry;
  public readonly shirtPanel: THREE.BufferGeometry;
  public readonly collarRing: THREE.BufferGeometry;
  public readonly lapel: THREE.BufferGeometry;
  public readonly necktie: THREE.BufferGeometry;
  public readonly hoodieHood: THREE.BufferGeometry;
  public readonly hoodiePocket: THREE.BufferGeometry;
  public readonly sportStripe: THREE.BufferGeometry;
  public readonly skirtFlared: THREE.BufferGeometry;
  public readonly dressSkirt: THREE.BufferGeometry;
  public readonly coatHem: THREE.BufferGeometry;

  // Limbs & joints LOD 0
  public readonly upperArm: THREE.BufferGeometry;
  public readonly forearm: THREE.BufferGeometry;
  public readonly handLeft: THREE.BufferGeometry;
  public readonly handRight: THREE.BufferGeometry;
  public readonly thigh: THREE.BufferGeometry;
  public readonly shin: THREE.BufferGeometry;
  public readonly cuffRing: THREE.BufferGeometry;

  // Head & facial structure LOD 0
  public readonly neck: THREE.BufferGeometry;
  public readonly sculptedHead: THREE.BufferGeometry;
  public readonly eyeSclera: THREE.BufferGeometry;
  public readonly eyeIris: THREE.BufferGeometry;
  public readonly eyePupil: THREE.BufferGeometry;
  public readonly eyeGlint: THREE.BufferGeometry;
  public readonly upperLid: THREE.BufferGeometry;
  public readonly brow: THREE.BufferGeometry;
  public readonly lip: THREE.BufferGeometry;
  public readonly mouthOpen: THREE.BufferGeometry;
  public readonly stubbleJaw: THREE.BufferGeometry;
  public readonly beardFull: THREE.BufferGeometry;
  public readonly goatee: THREE.BufferGeometry;

  // Hairstyles LOD 0
  public readonly hairCapBase: THREE.BufferGeometry;
  public readonly hairPeekBack: THREE.BufferGeometry;
  public readonly hairPeekPonytail: THREE.BufferGeometry;
  private readonly hairStyleCache = new Map<HairStyle, HairBuildOutput>();

  // Footwear LOD 0
  public readonly sneakerUpper: THREE.BufferGeometry;
  public readonly sneakerSole: THREE.BufferGeometry;
  public readonly dressShoeUpper: THREE.BufferGeometry;
  public readonly dressShoeSole: THREE.BufferGeometry;
  public readonly bootUpper: THREE.BufferGeometry;
  public readonly bootSole: THREE.BufferGeometry;
  public readonly heelUpper: THREE.BufferGeometry;
  public readonly heelSole: THREE.BufferGeometry;

  // Accessories LOD 0
  public readonly glassesRim: THREE.BufferGeometry;
  public readonly glassesBridge: THREE.BufferGeometry;
  public readonly glassesLens: THREE.BufferGeometry;
  public readonly watchBand: THREE.BufferGeometry;
  public readonly watchDial: THREE.BufferGeometry;
  public readonly backpackMerged: THREE.BufferGeometry;
  public readonly messengerBody: THREE.BufferGeometry;
  public readonly messengerStrap: THREE.BufferGeometry;
  public readonly capCrown: THREE.BufferGeometry;
  public readonly capBrim: THREE.BufferGeometry;
  public readonly beanieDome: THREE.BufferGeometry;
  public readonly beanieCuff: THREE.BufferGeometry;
  public readonly scarfWrap: THREE.BufferGeometry;
  public readonly scarfTail: THREE.BufferGeometry;
  public readonly earringStud: THREE.BufferGeometry;

  // Props & Tactical armor (shared with EnemyEntity & Emergency crews)
  public readonly phone: THREE.BufferGeometry;
  public readonly errandBag: THREE.BufferGeometry;
  public readonly errandCup: THREE.BufferGeometry;
  public readonly errandParcel: THREE.BufferGeometry;
  public readonly arVisorStrip: THREE.BufferGeometry;
  public readonly jacketLedPiping: THREE.BufferGeometry;
  public readonly techBadge: THREE.BufferGeometry;
  public readonly chestPlate: THREE.BufferGeometry;
  public readonly shoulderPad: THREE.BufferGeometry;
  public readonly visor: THREE.BufferGeometry;
  public readonly tacticalPack: THREE.BufferGeometry;
  public readonly tacticalFin: THREE.BufferGeometry;
  public readonly riotShield: THREE.BufferGeometry;
  public readonly carbineBody: THREE.BufferGeometry;
  public readonly carbineBarrel: THREE.BufferGeometry;
  public readonly baton: THREE.BufferGeometry;

  // LOD 1 (Mid-detail smooth articulated rig) & LOD 2 (Low-poly smooth distant proxy)
  public readonly lod1Torso: THREE.BufferGeometry;
  public readonly lod1Head: THREE.BufferGeometry;
  public readonly lod1HairCap: THREE.BufferGeometry;
  public readonly lod1Limb: THREE.BufferGeometry;
  public readonly lod1Shoe: THREE.BufferGeometry;
  public readonly lod2Torso: THREE.BufferGeometry;
  public readonly lod2Head: THREE.BufferGeometry;
  public readonly lod2Legs: THREE.BufferGeometry;

  // Contact shadow
  public readonly contactShadowPlane: THREE.BufferGeometry;

  constructor() {
    this.toonGradientMap = createStylizedToonGradientMap();
    this.textures.push(this.toonGradientMap);

    this.outlineMat = createOutlineMaterial(0x0b0f17);

    const shadowTex = createSoftContactShadowTexture();
    if (shadowTex) this.textures.push(shadowTex);
    this.contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      color: shadowTex ? 0xffffff : 0x090b10,
      transparent: true,
      opacity: shadowTex ? 0.52 : 0.25,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const g = <T extends THREE.BufferGeometry>(geo: T): T => {
      this.geometries.push(geo);
      return geo;
    };

    // Torso & Pelvis (Zero BoxGeometry!)
    this.pelvis = g(buildPelvisGeometry());
    this.belt = g(buildBeltGeometry());

    const buckleGeo = new THREE.CapsuleGeometry(0.015, 0.022, 2, 5);
    buckleGeo.rotateZ(Math.PI / 2);
    buckleGeo.scale(1.0, 0.85, 0.4);
    this.buckle = g(buckleGeo);

    this.torsoMale = g(buildCurvedTorso(false));
    this.torsoFemale = g(buildCurvedTorso(true));

    const shirtPanel = new THREE.CylinderGeometry(
      0.072,
      0.064,
      0.24,
      8,
      1,
      false,
      -0.75,
      1.5,
    );
    shirtPanel.scale(1.0, 1.0, 0.72);
    this.shirtPanel = g(shirtPanel);

    const collarRing = new THREE.TorusGeometry(0.084, 0.02, 5, 10);
    collarRing.rotateX(Math.PI / 2 + 0.1);
    collarRing.scale(1.06, 0.9, 1.0);
    this.collarRing = g(collarRing);

    const lapel = new THREE.CapsuleGeometry(0.019, 0.16, 2, 5);
    lapel.scale(1.08, 1.0, 0.5);
    this.lapel = g(lapel);

    const tieBlade = new THREE.CapsuleGeometry(0.015, 0.18, 2, 5);
    tieBlade.scale(1.15, 1.0, 0.42);
    tieBlade.translate(0, -0.08, 0);
    const tieKnot = new THREE.SphereGeometry(0.019, 6, 5);
    tieKnot.scale(1.05, 0.9, 0.65);
    tieKnot.translate(0, 0.02, 0.002);
    this.necktie = g(mergeCleanGeometries([tieBlade, tieKnot]));

    const hoodieHood = new THREE.TorusGeometry(0.102, 0.038, 5, 10, Math.PI * 1.35);
    hoodieHood.rotateX(Math.PI / 2 + 0.35);
    hoodieHood.rotateZ(-Math.PI * 0.175);
    this.hoodieHood = g(hoodieHood);

    const hoodiePocket = new THREE.CapsuleGeometry(0.042, 0.12, 2, 5);
    hoodiePocket.rotateZ(Math.PI / 2);
    hoodiePocket.scale(1.0, 1.0, 0.42);
    this.hoodiePocket = g(hoodiePocket);

    const sportStripe = new THREE.TorusGeometry(0.172, 0.016, 4, 12);
    sportStripe.rotateX(Math.PI / 2);
    sportStripe.scale(1.06, 0.7, 1.0);
    this.sportStripe = g(sportStripe);

    this.skirtFlared = g(buildFlaredSkirt(false));
    this.dressSkirt = g(buildFlaredSkirt(true));

    const coatHem = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -0.14),
        new THREE.Vector2(0.186, -0.135),
        new THREE.Vector2(0.166, 0.0),
        new THREE.Vector2(0.152, 0.06),
        new THREE.Vector2(0.001, 0.062),
      ],
      10,
    );
    coatHem.scale(1.06, 1.0, 0.74);
    this.coatHem = g(coatHem);

    // Sculpted Limbs & Hands
    this.upperArm = g(buildUpperArmGeometry());
    this.forearm = g(buildForearmGeometry());
    this.handLeft = g(buildHandGeometry(false));
    this.handRight = g(buildHandGeometry(true));
    this.thigh = g(buildThighGeometry());
    this.shin = g(buildCalfGeometry());

    const cuff = new THREE.TorusGeometry(0.052, 0.012, 4, 8);
    cuff.rotateX(Math.PI / 2);
    this.cuffRing = g(cuff);

    // Sculpted Head & Expressive Face
    this.neck = g(buildNeckGeometry());
    this.sculptedHead = g(buildSculptedHeadGeometry());

    const sclera = new THREE.SphereGeometry(0.0132, 7, 5);
    sclera.scale(1.16, 0.96, 0.52);
    this.eyeSclera = g(sclera);

    const iris = new THREE.SphereGeometry(0.0086, 6, 5);
    iris.scale(0.95, 1.08, 0.48);
    this.eyeIris = g(iris);

    const pupil = new THREE.SphereGeometry(0.0046, 5, 4);
    pupil.scale(1.0, 1.0, 0.45);
    this.eyePupil = g(pupil);

    this.eyeGlint = g(new THREE.SphereGeometry(0.0022, 4, 4));

    const upperLid = new THREE.SphereGeometry(
      0.0145,
      7,
      4,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.56,
    );
    upperLid.scale(1.18, 1.0, 0.72);
    this.upperLid = g(upperLid);

    const brow = new THREE.CapsuleGeometry(0.0048, 0.022, 2, 5);
    brow.rotateZ(Math.PI / 2);
    this.brow = g(brow);

    const lip = new THREE.CapsuleGeometry(0.004, 0.022, 2, 5);
    lip.rotateZ(Math.PI / 2);
    this.lip = g(lip);

    const mouthOpen = new THREE.SphereGeometry(0.011, 6, 5);
    mouthOpen.scale(1.22, 0.76, 0.45);
    this.mouthOpen = g(mouthOpen);

    // Curved Facial Hair
    const stub = new THREE.CylinderGeometry(
      0.072,
      0.058,
      0.058,
      10,
      1,
      false,
      -Math.PI * 0.42,
      Math.PI * 0.84,
    );
    stub.scale(0.94, 1.0, 1.05);
    this.stubbleJaw = g(stub);

    const beard = new THREE.CapsuleGeometry(0.058, 0.036, 3, 7);
    beard.scale(1.12, 1.0, 0.94);
    this.beardFull = g(beard);

    const goatee = new THREE.CapsuleGeometry(0.022, 0.032, 2, 5);
    goatee.scale(1.05, 1.0, 0.72);
    this.goatee = g(goatee);

    // 10 Smooth Hairstyles (prebuilt & shared cleanly)
    const hairCapBase = new THREE.SphereGeometry(
      1,
      10,
      7,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.6,
    );
    hairCapBase.scale(0.098, 0.096, 0.105);
    hairCapBase.rotateX(-0.24);
    hairCapBase.translate(0, 0.145, -0.01);
    this.hairCapBase = g(hairCapBase);

    const hairPeekBack = new THREE.CapsuleGeometry(0.068, 0.09, 2, 6);
    hairPeekBack.scale(1.25, 1.0, 0.56);
    this.hairPeekBack = g(hairPeekBack);

    const hairPeekPonytail = new THREE.CapsuleGeometry(0.03, 0.12, 2, 6);
    hairPeekPonytail.rotateX(0.35);
    this.hairPeekPonytail = g(hairPeekPonytail);

    for (const style of ALL_HAIR_STYLES) {
      const built = buildHairStyleGeometries(style);
      this.geometries.push(built.staticGeometry);
      if (built.tailGeometry) this.geometries.push(built.tailGeometry);
      this.hairStyleCache.set(style, built);
    }

    // Smooth Rounded Footwear
    const sneaker = buildSmoothSneaker();
    this.sneakerUpper = g(sneaker.upper);
    this.sneakerSole = g(sneaker.sole);

    const dressShoe = buildSmoothDressShoe();
    this.dressShoeUpper = g(dressShoe.upper);
    this.dressShoeSole = g(dressShoe.sole);

    this.bootUpper = g(buildBootUpperGeometry());
    this.bootSole = g(buildBootSoleGeometry());

    const heel = buildSmoothHeelShoe();
    this.heelUpper = g(heel.upper);
    this.heelSole = g(heel.sole);

    // Smooth Accessories
    this.glassesRim = g(new THREE.TorusGeometry(0.0155, 0.0028, 4, 8));

    const glassesBridge = new THREE.CapsuleGeometry(0.0024, 0.016, 1, 4);
    glassesBridge.rotateZ(Math.PI / 2);
    this.glassesBridge = g(glassesBridge);

    const glassesLens = new THREE.CylinderGeometry(0.0145, 0.0145, 0.004, 8);
    glassesLens.rotateX(Math.PI / 2);
    this.glassesLens = g(glassesLens);

    this.watchBand = g(new THREE.CylinderGeometry(0.039, 0.039, 0.022, 8));
    const watchDial = new THREE.CylinderGeometry(0.013, 0.013, 0.008, 8);
    watchDial.rotateZ(Math.PI / 2);
    this.watchDial = g(watchDial);

    this.backpackMerged = g(buildBackpackGeometry());

    const messengerBody = new THREE.CapsuleGeometry(0.082, 0.11, 2, 6);
    messengerBody.scale(0.42, 1.15, 1.05);
    this.messengerBody = g(messengerBody);
    this.messengerStrap = g(new THREE.TorusGeometry(0.205, 0.013, 4, 12));

    this.capCrown = g(
      new THREE.SphereGeometry(0.106, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.54),
    );
    this.capBrim = g(
      new THREE.CylinderGeometry(
        0.105,
        0.112,
        0.013,
        10,
        1,
        false,
        -Math.PI * 0.38,
        Math.PI * 0.76,
      ),
    );
    this.beanieDome = g(
      new THREE.SphereGeometry(0.108, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.58),
    );
    const beanieCuff = new THREE.TorusGeometry(0.102, 0.018, 4, 10);
    beanieCuff.rotateX(Math.PI / 2);
    this.beanieCuff = g(beanieCuff);

    const scarfWrap = new THREE.TorusGeometry(0.088, 0.032, 6, 12);
    scarfWrap.rotateX(Math.PI / 2);
    this.scarfWrap = g(scarfWrap);

    const scarfTail = new THREE.CapsuleGeometry(0.022, 0.14, 2, 5);
    scarfTail.scale(1.1, 1.0, 0.45);
    this.scarfTail = g(scarfTail);

    this.earringStud = g(new THREE.SphereGeometry(0.01, 5, 5));

    // Smooth Props & Tactical Armor
    const phone = new THREE.CapsuleGeometry(0.022, 0.072, 2, 5);
    phone.scale(1.25, 1.0, 0.25);
    this.phone = g(phone);

    this.errandBag = g(new THREE.BoxGeometry(0.14, 0.24, 0.2));
    this.errandCup = g(new THREE.CylinderGeometry(0.044, 0.032, 0.13, 8));
    this.errandParcel = g(new THREE.BoxGeometry(0.24, 0.17, 0.22));

    this.chestPlate = g(buildArmorChestPlate());

    const pad = new THREE.SphereGeometry(0.09, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.62);
    pad.scale(1.05, 0.85, 1.2);
    this.shoulderPad = g(pad);

    const visor = new THREE.CylinderGeometry(
      0.104,
      0.104,
      0.044,
      10,
      1,
      true,
      -0.78,
      1.56,
    );
    this.visor = g(visor);

    const arVisorStrip = new THREE.CylinderGeometry(
      0.106,
      0.106,
      0.026,
      10,
      1,
      true,
      -0.68,
      1.36,
    );
    this.arVisorStrip = g(arVisorStrip);

    const jacketLedPiping = new THREE.CapsuleGeometry(0.008, 0.21, 2, 5);
    this.jacketLedPiping = g(jacketLedPiping);

    const techBadge = new THREE.BoxGeometry(0.045, 0.024, 0.012);
    this.techBadge = g(techBadge);

    const tacticalPack = new THREE.CapsuleGeometry(0.095, 0.16, 2, 6);
    tacticalPack.scale(1.15, 1.0, 0.52);
    this.tacticalPack = g(tacticalPack);

    const tacticalFin = new THREE.BoxGeometry(0.022, 0.26, 0.11);
    this.tacticalFin = g(tacticalFin);

    const riotShield = new THREE.CylinderGeometry(
      0.24,
      0.24,
      0.66,
      8,
      1,
      true,
      -0.65,
      1.3,
    );
    this.riotShield = g(riotShield);

    const carbineBody = new THREE.CapsuleGeometry(0.034, 0.36, 2, 6);
    carbineBody.rotateX(Math.PI / 2);
    carbineBody.scale(0.82, 1.32, 1.0);
    this.carbineBody = g(carbineBody);
    this.carbineBarrel = g(new THREE.CylinderGeometry(0.015, 0.018, 0.26, 6));
    this.baton = g(new THREE.CylinderGeometry(0.03, 0.024, 0.54, 7));

    // LOD 1 (Mid-distance smooth articulated rig, zero cubes)
    const lod1Torso = new THREE.CylinderGeometry(0.168, 0.136, 0.4, 8);
    lod1Torso.scale(1.05, 1.0, 0.68);
    this.lod1Torso = g(lod1Torso);

    const lod1Head = new THREE.SphereGeometry(0.102, 8, 6);
    lod1Head.scale(0.92, 1.15, 1.0);
    this.lod1Head = g(lod1Head);

    const lod1HairCap = new THREE.SphereGeometry(
      0.108,
      7,
      5,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.58,
    );
    lod1HairCap.scale(0.95, 1.0, 1.02);
    this.lod1HairCap = g(lod1HairCap);

    this.lod1Limb = g(new THREE.CapsuleGeometry(0.046, 0.21, 2, 5));

    const lod1Shoe = new THREE.CapsuleGeometry(0.046, 0.1, 2, 5);
    lod1Shoe.rotateX(Math.PI / 2);
    lod1Shoe.scale(1.0, 0.68, 1.0);
    this.lod1Shoe = g(lod1Shoe);

    // LOD 2 (Smooth capsule/sphere distant proxy, ~180 tris total)
    const lod2Torso = new THREE.CapsuleGeometry(0.155, 0.24, 2, 6);
    lod2Torso.scale(1.05, 1.0, 0.68);
    this.lod2Torso = g(lod2Torso);

    const lod2Head = new THREE.SphereGeometry(0.098, 6, 5);
    lod2Head.scale(0.94, 1.15, 1.0);
    this.lod2Head = g(lod2Head);

    const lod2Legs = new THREE.CapsuleGeometry(0.118, 0.54, 2, 6);
    lod2Legs.scale(1.05, 1.0, 0.7);
    this.lod2Legs = g(lod2Legs);

    this.contactShadowPlane = g(new THREE.PlaneGeometry(0.92, 0.92));
  }

  public getHairStyle(style: HairStyle): HairBuildOutput {
    return (
      this.hairStyleCache.get(style) ?? this.hairStyleCache.get('shortCrop')!
    );
  }

  public getMaterial(bucket: MaterialBucket, colorHex: number): THREE.Material {
    const key = `${bucket}:${colorHex}`;
    const existing = this.materialCache.get(key);
    if (existing) return existing;

    let mat: THREE.Material;
    switch (bucket) {
      case 'skin':
        mat = createStylizedToonMaterial(this.toonGradientMap, {
          color: colorHex,
          rimColor: 0xffe4cc,
          rimStrength: 0.26,
          sssColor: 0xff6b4a,
          sssStrength: 0.2,
        });
        break;
      case 'fabric':
        mat = createStylizedToonMaterial(this.toonGradientMap, {
          color: colorHex,
          rimColor: 0xe2e8f0,
          rimStrength: 0.2,
        });
        break;
      case 'outerFabric':
        mat = createStylizedToonMaterial(this.toonGradientMap, {
          color: colorHex,
          rimColor: 0xcbe7ff,
          rimStrength: 0.28,
          sssColor: 0x3b4d68,
          sssStrength: 0.06,
        });
        break;
      case 'denim':
        mat = createStylizedToonMaterial(this.toonGradientMap, {
          color: colorHex,
          rimColor: 0x94a3b8,
          rimStrength: 0.22,
        });
        break;
      case 'hair':
        mat = createStylizedToonMaterial(this.toonGradientMap, {
          color: colorHex,
          rimColor: 0xdbeafe,
          rimStrength: 0.28,
        });
        break;
      case 'shoeLeather':
        mat = createStylizedToonMaterial(this.toonGradientMap, {
          color: colorHex,
          rimColor: 0xcbd5e1,
          rimStrength: 0.3,
        });
        break;
      case 'shoeSneaker':
        mat = createStylizedToonMaterial(this.toonGradientMap, {
          color: colorHex,
          rimColor: 0xf8fafc,
          rimStrength: 0.24,
        });
        break;
      case 'rubberSole':
        mat = createStylizedToonMaterial(this.toonGradientMap, {
          color: colorHex,
          rimColor: 0x94a3b8,
          rimStrength: 0.14,
        });
        break;
      case 'metal':
        mat = createStylizedToonMaterial(this.toonGradientMap, {
          color: colorHex,
          rimColor: 0xf8fafc,
          rimStrength: 0.4,
        });
        break;
      case 'armor':
        mat = createStylizedToonMaterial(this.toonGradientMap, {
          color: colorHex,
          rimColor: 0x93c5fd,
          rimStrength: 0.34,
        });
        break;
      case 'glassTint':
        mat = new THREE.MeshBasicMaterial({ color: colorHex });
        break;
      case 'glassClear':
        mat = new THREE.MeshBasicMaterial({
          color: 0xdbeafe,
          transparent: true,
          opacity: 0.45,
        });
        break;
      case 'emissive':
        mat = new THREE.MeshBasicMaterial({ color: colorHex });
        break;
      case 'sclera':
        mat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
        break;
      case 'iris':
        mat = new THREE.MeshBasicMaterial({ color: colorHex });
        break;
      case 'pupil':
        mat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
        break;
      case 'lip':
        mat = new THREE.MeshBasicMaterial({ color: colorHex });
        break;
      case 'mouthDark':
        mat = new THREE.MeshBasicMaterial({ color: 0x3b1518 });
        break;
    }

    this.materialCache.set(key, mat);
    return mat;
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materialCache.forEach((m) => m.dispose());
    this.materialCache.clear();
    this.hairStyleCache.clear();
    this.textures.forEach((t) => t.dispose());
    this.outlineMat.dispose();
    this.contactShadowMat.dispose();
  }
}
