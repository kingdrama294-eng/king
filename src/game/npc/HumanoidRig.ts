import * as THREE from 'three';
import { attachOutlineMesh } from '../characters/StylizedCharacterMaterials';
import { CharacterExpression, CharacterQualityLevel } from '../types';
import { HumanoidAppearance } from './CharacterAppearance';
import { CharacterAssetPool, MaterialBucket } from './CharacterAssetPool';

export type { HumanoidAppearance } from './CharacterAppearance';
export { CharacterAssetPool as SharedHumanoidGeometries } from './CharacterAssetPool';

export type HumanoidPose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sit'
  | 'drive'
  | 'rideBike'
  | 'talk'
  | 'phone'
  | 'interact'
  | 'lookUp'
  | 'cheer'
  | 'film'
  | 'flee'
  | 'combatAim'
  | 'meleeStrike'
  | 'stagger'
  | 'held'
  | 'defeated';

export type ErrandPropKind = 'none' | 'bag' | 'cup' | 'parcel';

export type DetailLevel = 0 | 1 | 2;

export class HumanoidRig {
  public readonly root = new THREE.Group();

  // LOD 0 (High detail sculpted articulated rig)
  public readonly lod0Root = new THREE.Group();
  public readonly bodyRig = new THREE.Group();
  public readonly torsoGroup = new THREE.Group();
  public readonly headGroup = new THREE.Group();
  public readonly leftArmPivot = new THREE.Group();
  public readonly rightArmPivot = new THREE.Group();
  public readonly leftForearmPivot = new THREE.Group();
  public readonly rightForearmPivot = new THREE.Group();
  public readonly leftLegPivot = new THREE.Group();
  public readonly rightLegPivot = new THREE.Group();
  public readonly leftShinPivot = new THREE.Group();
  public readonly rightShinPivot = new THREE.Group();
  public readonly muzzleAnchor = new THREE.Object3D();

  // Optional articulated hair tail & facial rig (civilian / uniform faces in LOD 0)
  private hairTailPivot: THREE.Group | null = null;
  private faceDetailGroup: THREE.Group | null = null;
  private leftUpperLid: THREE.Mesh | null = null;
  private rightUpperLid: THREE.Mesh | null = null;
  private leftBrowPivot: THREE.Group | null = null;
  private rightBrowPivot: THREE.Group | null = null;
  private mouthClosedMesh: THREE.Mesh | null = null;
  private mouthOpenMesh: THREE.Mesh | null = null;
  private mindEyeMat: THREE.MeshBasicMaterial | null = null;
  private mindEyeL: THREE.Mesh | null = null;
  private mindEyeR: THREE.Mesh | null = null;
  private readonly assetPool: CharacterAssetPool;
  private errandBagMesh: THREE.Mesh | null = null;
  private errandCupMesh: THREE.Mesh | null = null;
  private errandParcelMesh: THREE.Mesh | null = null;
  private activeErrandProp: ErrandPropKind = 'none';

  // LOD 1 (Mid-distance smooth articulated rig)
  private readonly lod1Root = new THREE.Group();
  private readonly lod1Body = new THREE.Group();
  private readonly lod1Torso = new THREE.Group();
  private readonly lod1Head = new THREE.Group();
  private readonly lod1LeftArm = new THREE.Group();
  private readonly lod1RightArm = new THREE.Group();
  private readonly lod1LeftLeg = new THREE.Group();
  private readonly lod1RightLeg = new THREE.Group();

  // LOD 2 (Far distance 3-part smooth capsule/sphere proxy)
  private readonly lod2Root = new THREE.Group();
  private readonly lod2LegsMesh: THREE.Mesh;
  private readonly lod2TorsoMesh: THREE.Mesh;
  private readonly lod2HeadMesh: THREE.Mesh;

  private readonly contactShadow: THREE.Mesh;
  private readonly shadowCasters: THREE.Mesh[] = [];
  private readonly outlineMeshes: THREE.Mesh[] = [];
  private shadowCastingEnabled: boolean;
  private outlinesAllowed = false;
  private characterQuality: CharacterQualityLevel = 'high';
  private currentLod: DetailLevel = 0;

  // Animation & facial expression primitives (zero allocations)
  private stridePhase = Math.random() * Math.PI * 2;
  private idleTime = Math.random() * 10;
  private blinkTimer = 1.6 + Math.random() * 3.2;
  private blinkProgress = 0;
  private isBlinking = false;
  private readonly postureSlouch: number;

  constructor(
    pool: CharacterAssetPool,
    appearance: HumanoidAppearance,
    castShadows = true,
  ) {
    this.assetPool = pool;
    this.shadowCastingEnabled = castShadows;
    const armorStyle = appearance.armorStyle ?? 'civilian';
    const isTacticalHelmet = armorStyle === 'standard' || armorStyle === 'heavy' || armorStyle === 'elite';
    const isCivilian = armorStyle === 'civilian';
    const gender = appearance.gender ?? 'male';
    const clothingCategory = appearance.clothingCategory ?? 'casual';
    const lowerGarment = appearance.lowerGarment ?? 'pants';
    const footwear = appearance.footwear ?? 'sneakers';
    const hairStyle = appearance.hairStyle ?? 'shortCrop';
    const faceShape = appearance.faceShape ?? 'oval';
    const facialHair = appearance.facialHair ?? 'none';
    const accessories = appearance.accessories ?? [];
    this.postureSlouch = appearance.postureSlouch ?? 0;

    const sx = appearance.scaleX ?? 1;
    const sy = appearance.scaleY ?? 1;
    const sz = appearance.scaleZ ?? 1;
    this.root.scale.set(sx, sy, sz);

    const shoulderScale =
      appearance.shoulderScale ?? (gender === 'male' ? 1.04 : 0.92);
    const hipScale = appearance.hipScale ?? (gender === 'male' ? 0.95 : 1.04);
    const waistScale =
      appearance.waistScale ?? (gender === 'male' ? 0.98 : 0.9);
    const headScale = appearance.headScale ?? 1.0;

    const hasOuter = appearance.hasOuterLayer ?? true;
    const hasCap = accessories.includes('cap');
    const hasBeanie = accessories.includes('beanie');
    const hasHeadwear = hasCap || hasBeanie;

    // Pooled Stylized Toon Materials
    const matSkin = pool.getMaterial('skin', appearance.skinColor);
    const matShirt = pool.getMaterial('fabric', appearance.shirtColor);
    const matOuter = pool.getMaterial(
      !isTacticalHelmet ? 'outerFabric' : 'armor',
      appearance.jacketColor,
    );
    const pantsBucket: MaterialBucket =
      lowerGarment === 'pants' && clothingCategory === 'casual'
        ? 'denim'
        : 'fabric';
    const isDress = lowerGarment === 'dress';
    const matPants = isDress
      ? matOuter
      : pool.getMaterial(pantsBucket, appearance.pantsColor);
    const matHair = pool.getMaterial('hair', appearance.hairColor);
    const matShoe = pool.getMaterial(
      footwear === 'sneakers' ? 'shoeSneaker' : 'shoeLeather',
      appearance.shoeColor ?? 0x181b20,
    );
    const matSole = pool.getMaterial('rubberSole', 0xe2e8f0);
    const matDarkSole = pool.getMaterial('rubberSole', 0x18181b);
    const matBelt = pool.getMaterial('shoeLeather', 0x1e1815);
    const matMetal = pool.getMaterial('metal', 0xb0bac5);
    const matAccent = pool.getMaterial(
      'fabric',
      appearance.accentColor ?? 0xd97706,
    );
    const matAccessory = pool.getMaterial(
      'outerFabric',
      appearance.accessoryColor ?? 0x334155,
    );

    const addOutline = (mesh: THREE.Mesh, scale = 1.035): void => {
      const outline = attachOutlineMesh(mesh, pool.outlineMat, scale);
      outline.visible = false;
      this.outlineMeshes.push(outline);
    };

    // Contact shadow grounded at y = 0.018
    this.contactShadow = new THREE.Mesh(
      pool.contactShadowPlane,
      pool.contactShadowMat,
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.set(0, 0.018, 0);
    this.contactShadow.renderOrder = -1;
    this.root.add(this.contactShadow);

    // =========================================================
    // LOD 0: HIGH DETAIL SCULPTED ARTICULATED CHARACTER
    // =========================================================
    this.root.add(this.lod0Root);
    this.bodyRig.position.set(0, 0.88, 0);
    this.lod0Root.add(this.bodyRig);

    const pelvis = new THREE.Mesh(pool.pelvis, matPants);
    pelvis.position.set(0, 0.01, 0);
    pelvis.scale.set(hipScale, 1, 0.98);
    pelvis.castShadow = castShadows;
    this.bodyRig.add(pelvis);

    if (isCivilian) {
      const belt = new THREE.Mesh(pool.belt, matBelt);
      belt.position.set(0, 0.068, 0);
      belt.scale.set(hipScale * 0.98, 1, 0.98);
      this.bodyRig.add(belt);

      const buckle = new THREE.Mesh(pool.buckle, matMetal);
      buckle.position.set(0, 0.068, 0.114);
      this.bodyRig.add(buckle);

      if (lowerGarment === 'skirt' || isDress) {
        const skirtGeo = isDress ? pool.dressSkirt : pool.skirtFlared;
        const skirt = new THREE.Mesh(skirtGeo, isDress ? matOuter : matPants);
        skirt.position.set(0, -0.02, 0);
        skirt.scale.set(hipScale, 1, 0.96);
        skirt.castShadow = castShadows;
        skirt.receiveShadow = true;
        addOutline(skirt, 1.03);
        this.bodyRig.add(skirt);
      }
    }

    // Torso Group (starts at y = 0.085 inside bodyRig -> 0.965m world)
    this.torsoGroup.position.set(0, 0.085, 0);
    this.bodyRig.add(this.torsoGroup);

    const torsoGeo = gender === 'female' ? pool.torsoFemale : pool.torsoMale;
    const torsoBaseMat = !isCivilian || hasOuter ? matOuter : matShirt;
    const torso = new THREE.Mesh(torsoGeo, torsoBaseMat);
    torso.scale.set(shoulderScale, 1, 0.72 * waistScale + 0.28);
    torso.castShadow = castShadows;
    torso.receiveShadow = true;
    addOutline(torso, 1.032);
    this.torsoGroup.add(torso);

    if (isCivilian) {
      const collar = new THREE.Mesh(
        pool.collarRing,
        hasOuter ? matOuter : matShirt,
      );
      collar.position.set(0, 0.368, -0.005);
      this.torsoGroup.add(collar);

      if (hasOuter) {
        const shirt = new THREE.Mesh(pool.shirtPanel, matShirt);
        shirt.position.set(0, 0.21, 0.056);
        this.torsoGroup.add(shirt);

        if (
          clothingCategory === 'office' ||
          clothingCategory === 'formal' ||
          clothingCategory === 'smartCasual'
        ) {
          const lapelL = new THREE.Mesh(pool.lapel, matOuter);
          lapelL.position.set(-0.062, 0.24, 0.114);
          lapelL.rotation.z = 0.22;
          const lapelR = new THREE.Mesh(pool.lapel, matOuter);
          lapelR.position.set(0.062, 0.24, 0.114);
          lapelR.rotation.z = -0.22;
          this.torsoGroup.add(lapelL, lapelR);

          if (clothingCategory === 'formal' && !isDress) {
            const coatHem = new THREE.Mesh(pool.coatHem, matOuter);
            coatHem.position.set(0, -0.03, 0);
            coatHem.scale.set(hipScale * 1.02, 1, 0.92);
            coatHem.castShadow = castShadows;
            this.torsoGroup.add(coatHem);
          }
        }

        if (appearance.hasTieOrNeckline) {
          const tie = new THREE.Mesh(pool.necktie, matAccent);
          tie.position.set(0, 0.32, 0.122);
          this.torsoGroup.add(tie);
        }

        if (appearance.hasHood) {
          const hood = new THREE.Mesh(pool.hoodieHood, matOuter);
          hood.position.set(0, 0.36, -0.03);
          hood.castShadow = castShadows;
          this.torsoGroup.add(hood);

          const pocket = new THREE.Mesh(pool.hoodiePocket, matOuter);
          pocket.position.set(0, 0.08, 0.106);
          this.torsoGroup.add(pocket);
        }
      }

      if (clothingCategory === 'sportswear') {
        const stripe = new THREE.Mesh(pool.sportStripe, matAccent);
        stripe.position.set(0, 0.245, 0.005);
        stripe.scale.set(shoulderScale * 0.96, 1, 0.72 * waistScale + 0.28);
        this.torsoGroup.add(stripe);
      }

      if (appearance.hasNeonTrim) {
        const matNeonPiping = pool.getMaterial(
          'emissive',
          appearance.accentColor ?? 0x00f0ff,
        );
        const pipL = new THREE.Mesh(pool.jacketLedPiping, matNeonPiping);
        pipL.position.set(-0.072 * shoulderScale, 0.19, 0.118);
        pipL.rotation.z = 0.06;
        const pipR = new THREE.Mesh(pool.jacketLedPiping, matNeonPiping);
        pipR.position.set(0.072 * shoulderScale, 0.19, 0.118);
        pipR.rotation.z = -0.06;
        this.torsoGroup.add(pipL, pipR);
      }

      if (appearance.techBadge) {
        const matBadge = pool.getMaterial('emissive', 0x38bdf8);
        const badge = new THREE.Mesh(pool.techBadge, matBadge);
        badge.position.set(-0.095 * shoulderScale, 0.265, 0.125);
        this.torsoGroup.add(badge);
      }

      if (accessories.includes('scarf')) {
        const wrap = new THREE.Mesh(pool.scarfWrap, matAccessory);
        wrap.position.set(0, 0.39, 0.004);
        const tail = new THREE.Mesh(pool.scarfTail, matAccessory);
        tail.position.set(0.048, 0.26, 0.118);
        tail.rotation.z = -0.08;
        this.torsoGroup.add(wrap, tail);
      }

      if (accessories.includes('backpack')) {
        const pack = new THREE.Mesh(pool.backpackMerged, matAccessory);
        pack.position.set(0, 0.02, 0);
        pack.castShadow = castShadows;
        this.torsoGroup.add(pack);
      } else if (accessories.includes('messengerBag')) {
        const bag = new THREE.Mesh(pool.messengerBody, matAccessory);
        bag.position.set(0.185, 0.0, -0.02);
        bag.castShadow = castShadows;
        const strap = new THREE.Mesh(pool.messengerStrap, matBelt);
        strap.rotation.y = Math.PI * 0.22;
        strap.rotation.z = 0.55;
        strap.position.set(0.01, 0.19, 0.01);
        this.torsoGroup.add(bag, strap);
      }
    } else {
      // Tactical Armor / KILLA Security Exo-Vest
      const matArmor = pool.getMaterial(
        'armor',
        armorStyle === 'heavy'
          ? 0x171e29
          : isTacticalHelmet
            ? 0x13223b
            : appearance.jacketColor,
      );
      const matVisor = pool.getMaterial(
        'emissive',
        appearance.accentColor ?? 0xff2446,
      );

      const plate = new THREE.Mesh(pool.chestPlate, matArmor);
      plate.scale.set(shoulderScale, 1, 1);
      plate.castShadow = castShadows;
      addOutline(plate, 1.03);
      this.torsoGroup.add(plate);

      const chestCore = new THREE.Mesh(pool.buckle, matVisor);
      chestCore.scale.set(1.5, 0.72, 1.35);
      chestCore.position.set(0, 0.255, 0.132);
      this.torsoGroup.add(chestCore);

      const padX = 0.215 * shoulderScale;
      const leftPad = new THREE.Mesh(pool.shoulderPad, matArmor);
      leftPad.position.set(-padX, 0.34, 0);
      leftPad.rotation.z = 0.22;
      leftPad.castShadow = castShadows;
      const rightPad = new THREE.Mesh(pool.shoulderPad, matArmor);
      rightPad.position.set(padX, 0.34, 0);
      rightPad.rotation.z = -0.22;
      rightPad.castShadow = castShadows;
      this.torsoGroup.add(leftPad, rightPad);

      if (isTacticalHelmet) {
        const visor = new THREE.Mesh(pool.visor, matVisor);
        visor.position.set(0, 0.118, 0.008);
        this.headGroup.add(visor);
      }

      if (appearance.mindControlled) {
        this.mindEyeMat = new THREE.MeshBasicMaterial({
          color: 0xc084fc,
          transparent: true,
          opacity: 0.98,
        });
        this.mindEyeL = new THREE.Mesh(pool.eyeIris, this.mindEyeMat);
        this.mindEyeL.position.set(-0.036, 0.119, 0.106);
        this.mindEyeL.scale.set(1.45, 1.35, 1.4);
        this.mindEyeR = new THREE.Mesh(pool.eyeIris, this.mindEyeMat);
        this.mindEyeR.position.set(0.036, 0.119, 0.106);
        this.mindEyeR.scale.set(1.45, 1.35, 1.4);
        this.headGroup.add(this.mindEyeL, this.mindEyeR);
      }

      if (armorStyle === 'heavy') {
        const backPack = new THREE.Mesh(pool.tacticalPack, matArmor);
        backPack.position.set(0, 0.22, -0.145);
        const packCore = new THREE.Mesh(pool.buckle, matVisor);
        packCore.scale.set(1.25, 1.25, 1.25);
        packCore.position.set(0, 0.22, -0.205);
        this.torsoGroup.add(backPack, packCore);

        const shieldShell = new THREE.Mesh(pool.riotShield, matArmor);
        shieldShell.position.set(-0.08, -0.14, 0.06);
        shieldShell.rotation.y = -Math.PI * 0.45;
        const shieldRim = new THREE.Mesh(pool.techBadge, matVisor);
        shieldRim.scale.set(0.55, 12, 0.7);
        shieldRim.position.set(-0.26, -0.14, 0.12);
        this.leftForearmPivot.add(shieldShell, shieldRim);

        const heavyBaton = new THREE.Mesh(pool.baton, matArmor);
        heavyBaton.rotation.x = Math.PI / 2;
        heavyBaton.position.set(0, -0.23, 0.16);
        this.rightForearmPivot.add(heavyBaton);
        const tip = new THREE.Mesh(pool.eyeIris, matVisor);
        tip.scale.set(2.2, 2.2, 4.0);
        tip.position.set(0, -0.23, 0.42);
        this.rightForearmPivot.add(tip);
      } else {
        if (armorStyle === 'elite') {
          const finL = new THREE.Mesh(pool.tacticalFin, matArmor);
          finL.position.set(-0.085, 0.25, -0.155);
          finL.rotation.set(-0.22, 0, 0.14);
          const finR = new THREE.Mesh(pool.tacticalFin, matArmor);
          finR.position.set(0.085, 0.25, -0.155);
          finR.rotation.set(-0.22, 0, -0.14);
          const core = new THREE.Mesh(pool.techBadge, matVisor);
          core.position.set(0, 0.24, -0.145);
          this.torsoGroup.add(finL, finR, core);
        }

        const gunBody = new THREE.Mesh(pool.carbineBody, matArmor);
        gunBody.position.set(0, -0.23, 0.15);
        const barrel = new THREE.Mesh(pool.carbineBarrel, matDarkSole);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, -0.22, 0.41);
        const cell = new THREE.Mesh(pool.techBadge, matVisor);
        cell.scale.set(0.7, 0.85, 1.8);
        cell.position.set(0, -0.21, 0.22);
        this.rightForearmPivot.add(gunBody, barrel, cell);
        this.muzzleAnchor.position.set(0, -0.22, 0.56);
        this.rightForearmPivot.add(this.muzzleAnchor);
      }
    }

    // Head Group (base at jaw-neck junction: y = 0.46 in torsoGroup -> ~1.425m world)
    this.headGroup.position.set(0, 0.46, 0);
    this.headGroup.scale.setScalar(headScale);
    this.torsoGroup.add(this.headGroup);

    const neck = new THREE.Mesh(pool.neck, matSkin);
    neck.position.set(0, -0.08, 0);
    neck.scale.set(1, 1.15, 1);
    this.headGroup.add(neck);

    const headMat = isTacticalHelmet
      ? pool.getMaterial('armor', armorStyle === 'heavy' ? 0x2b323d : 0x1c222b)
      : matSkin;

    const headMesh = new THREE.Mesh(pool.sculptedHead, headMat);
    switch (faceShape) {
      case 'square':
        headMesh.scale.set(1.06, 0.98, 1.0);
        break;
      case 'heart':
        headMesh.scale.set(0.95, 0.98, 0.97);
        break;
      case 'long':
        headMesh.scale.set(0.93, 1.07, 0.98);
        break;
      case 'round':
        headMesh.scale.set(1.07, 0.96, 1.02);
        break;
      default:
        headMesh.scale.set(1.0, 1.0, 1.0);
        break;
    }
    headMesh.castShadow = castShadows;
    headMesh.receiveShadow = true;
    addOutline(headMesh, 1.036);
    this.headGroup.add(headMesh);

    if (!isTacticalHelmet) {
      // Sculpted Expressive Eyes, Brows, Eyelids & Mouth aligned with buildSculptedHeadGeometry
      const matSclera = pool.getMaterial('sclera', 0xf8fafc);
      const matIris = pool.getMaterial('iris', appearance.eyeColor ?? 0x2a1d15);
      const matPupil = pool.getMaterial('pupil', 0x0f172a);
      const matLip = pool.getMaterial('lip', appearance.lipColor ?? 0xb87664);
      const matMouthDark = pool.getMaterial('mouthDark', 0x3b1518);

      const eyeLX = -0.035;
      const eyeRX = 0.035;
      const eyeY = 0.116;
      const eyeZ = 0.082;

      const scleraL = new THREE.Mesh(pool.eyeSclera, matSclera);
      scleraL.position.set(eyeLX, eyeY, eyeZ);
      scleraL.rotation.y = -0.18;
      const scleraR = new THREE.Mesh(pool.eyeSclera, matSclera);
      scleraR.position.set(eyeRX, eyeY, eyeZ);
      scleraR.rotation.y = 0.18;

      const irisL = new THREE.Mesh(pool.eyeIris, matIris);
      irisL.position.set(eyeLX, eyeY, eyeZ + 0.004);
      irisL.rotation.y = -0.18;
      const irisR = new THREE.Mesh(pool.eyeIris, matIris);
      irisR.position.set(eyeRX, eyeY, eyeZ + 0.004);
      irisR.rotation.y = 0.18;

      const pupilL = new THREE.Mesh(pool.eyePupil, matPupil);
      pupilL.position.set(eyeLX, eyeY, eyeZ + 0.0065);
      const pupilR = new THREE.Mesh(pool.eyePupil, matPupil);
      pupilR.position.set(eyeRX, eyeY, eyeZ + 0.0065);

      this.headGroup.add(scleraL, scleraR, irisL, irisR, pupilL, pupilR);

      // Animated Face Detail Group (glints, blinking lids, brows, expressive mouth)
      this.faceDetailGroup = new THREE.Group();
      this.headGroup.add(this.faceDetailGroup);

      const glintL = new THREE.Mesh(pool.eyeGlint, matSclera);
      glintL.position.set(eyeLX + 0.0045, eyeY + 0.0045, eyeZ + 0.0082);
      const glintR = new THREE.Mesh(pool.eyeGlint, matSclera);
      glintR.position.set(eyeRX + 0.0045, eyeY + 0.0045, eyeZ + 0.0082);

      this.leftUpperLid = new THREE.Mesh(pool.upperLid, matSkin);
      this.leftUpperLid.position.set(eyeLX, eyeY, eyeZ + 0.001);
      this.leftUpperLid.rotation.set(-0.98, -0.18, 0);

      this.rightUpperLid = new THREE.Mesh(pool.upperLid, matSkin);
      this.rightUpperLid.position.set(eyeRX, eyeY, eyeZ + 0.001);
      this.rightUpperLid.rotation.set(-0.98, 0.18, 0);

      this.leftBrowPivot = new THREE.Group();
      this.leftBrowPivot.position.set(eyeLX, 0.14, 0.089);
      const browL = new THREE.Mesh(pool.brow, matHair);
      browL.rotation.y = -0.18;
      this.leftBrowPivot.add(browL);

      this.rightBrowPivot = new THREE.Group();
      this.rightBrowPivot.position.set(eyeRX, 0.14, 0.089);
      const browR = new THREE.Mesh(pool.brow, matHair);
      browR.rotation.y = 0.18;
      this.rightBrowPivot.add(browR);

      this.mouthClosedMesh = new THREE.Mesh(pool.lip, matLip);
      this.mouthClosedMesh.position.set(0, 0.056, 0.085);

      this.mouthOpenMesh = new THREE.Mesh(pool.mouthOpen, matMouthDark);
      this.mouthOpenMesh.position.set(0, 0.055, 0.083);
      this.mouthOpenMesh.visible = false;

      this.faceDetailGroup.add(
        glintL,
        glintR,
        this.leftUpperLid,
        this.rightUpperLid,
        this.leftBrowPivot,
        this.rightBrowPivot,
        this.mouthClosedMesh,
        this.mouthOpenMesh,
      );

      // Smooth Curved Facial Hair
      if (facialHair === 'stubble') {
        const stub = new THREE.Mesh(pool.stubbleJaw, matHair);
        stub.position.set(0, 0.042, 0.018);
        this.headGroup.add(stub);
      } else if (facialHair === 'beard') {
        const beard = new THREE.Mesh(pool.beardFull, matHair);
        beard.position.set(0, 0.032, 0.028);
        beard.castShadow = castShadows;
        this.headGroup.add(beard);
      } else if (facialHair === 'goatee') {
        const goatee = new THREE.Mesh(pool.goatee, matHair);
        goatee.position.set(0, 0.034, 0.072);
        this.headGroup.add(goatee);
      }

      // Smooth Pooled Hairstyles (10 styles + dynamic ponytail/longWavy spring tail)
      this.buildHairstyle(
        pool,
        hairStyle,
        matHair,
        hasHeadwear,
        castShadows,
        addOutline,
      );

      // Head accessories: Smooth Eyewear, Headwear, Earrings
      if (accessories.includes('glasses') || accessories.includes('sunglasses')) {
        const isSun = accessories.includes('sunglasses');
        const matFrame = pool.getMaterial('metal', 0x1e293b);
        const matLens = isSun
          ? pool.getMaterial('glassTint', 0x090d16)
          : pool.getMaterial('glassClear', 0xdbeafe);

        const rimL = new THREE.Mesh(pool.glassesRim, matFrame);
        rimL.position.set(eyeLX, eyeY, eyeZ + 0.016);
        const rimR = new THREE.Mesh(pool.glassesRim, matFrame);
        rimR.position.set(eyeRX, eyeY, eyeZ + 0.016);
        const bridge = new THREE.Mesh(pool.glassesBridge, matFrame);
        bridge.position.set(0, eyeY + 0.004, eyeZ + 0.016);
        const lensL = new THREE.Mesh(pool.glassesLens, matLens);
        lensL.position.set(eyeLX, eyeY, eyeZ + 0.015);
        const lensR = new THREE.Mesh(pool.glassesLens, matLens);
        lensR.position.set(eyeRX, eyeY, eyeZ + 0.015);
        this.headGroup.add(rimL, rimR, bridge, lensL, lensR);
      }

      if (hasCap) {
        const crown = new THREE.Mesh(pool.capCrown, matAccessory);
        crown.position.set(0, 0.145, 0.0);
        crown.castShadow = castShadows;
        const brim = new THREE.Mesh(pool.capBrim, matAccessory);
        brim.position.set(0, 0.155, 0.068);
        brim.rotation.x = 0.08;
        this.headGroup.add(crown, brim);
      } else if (hasBeanie) {
        const dome = new THREE.Mesh(pool.beanieDome, matAccessory);
        dome.position.set(0, 0.148, -0.002);
        dome.castShadow = castShadows;
        const cuff = new THREE.Mesh(pool.beanieCuff, matAccent);
        cuff.position.set(0, 0.15, 0.002);
        this.headGroup.add(dome, cuff);
      }

      if (appearance.hasArVisor) {
        const matAr = pool.getMaterial(
          'emissive',
          appearance.accentColor ?? 0x00f0ff,
        );
        const arStrip = new THREE.Mesh(pool.arVisorStrip, matAr);
        arStrip.position.set(0, eyeY + 0.002, 0.009);
        this.headGroup.add(arStrip);
      }

      if (accessories.includes('earrings')) {
        const studL = new THREE.Mesh(pool.earringStud, matMetal);
        studL.position.set(-0.092, 0.082, -0.006);
        const studR = new THREE.Mesh(pool.earringStud, matMetal);
        studR.position.set(0.092, 0.082, -0.006);
        this.headGroup.add(studL, studR);
      }
    }

    // Arms (Sculpted upper arm + forearm + rounded hand with thumb; optional bionic cyber-arm)
    const isShortSleeve =
      isCivilian &&
      !hasOuter &&
      (clothingCategory === 'casual' || clothingCategory === 'sportswear');
    const upperArmMat = !isCivilian || hasOuter ? matOuter : matShirt;
    const forearmMat = isShortSleeve ? matSkin : upperArmMat;
    const armX = 0.214 * shoulderScale;
    const hasCyberRight = Boolean(isCivilian && appearance.hasCyberArm);
    const matCyberArm = hasCyberRight
      ? pool.getMaterial('armor', appearance.cyberArmColor ?? 0x94a3b8)
      : forearmMat;

    this.buildArm(
      pool,
      this.leftArmPivot,
      this.leftForearmPivot,
      -armX,
      false,
      upperArmMat,
      forearmMat,
      matSkin,
      castShadows,
      addOutline,
    );
    this.buildArm(
      pool,
      this.rightArmPivot,
      this.rightForearmPivot,
      armX,
      true,
      upperArmMat,
      hasCyberRight ? matCyberArm : forearmMat,
      hasCyberRight ? matCyberArm : matSkin,
      castShadows,
      addOutline,
    );

    if (hasCyberRight) {
      const cyberRing = new THREE.Mesh(
        pool.cuffRing,
        pool.getMaterial('emissive', appearance.accentColor ?? 0x00f0ff),
      );
      cyberRing.scale.setScalar(0.86);
      cyberRing.position.set(0, -0.14, 0);
      this.rightForearmPivot.add(cyberRing);
    }

    if (!this.muzzleAnchor.parent) {
      this.muzzleAnchor.position.set(0, -0.22, 0.34);
      this.rightForearmPivot.add(this.muzzleAnchor);
    }

    if (!isTacticalHelmet && accessories.includes('watch')) {
      const band = new THREE.Mesh(pool.watchBand, matBelt);
      band.position.set(0, -0.21, 0);
      const dial = new THREE.Mesh(pool.watchDial, matMetal);
      dial.position.set(-0.038, -0.21, 0.005);
      this.leftForearmPivot.add(band, dial);
    }

    if (appearance.hasPhone && !isTacticalHelmet) {
      const phoneMat = pool.getMaterial('emissive', 0x38bdf8);
      const phone = new THREE.Mesh(pool.phone, phoneMat);
      phone.position.set(0, -0.255, 0.048);
      phone.rotation.x = -0.5;
      this.rightForearmPivot.add(phone);
    }

    // Legs (Sculpted thigh + calf + rounded footwear flush at y = 0.00m)
    const hipX = 0.095 * hipScale;
    const isShorts = lowerGarment === 'shorts';
    const isSkirtOrDress = lowerGarment === 'skirt' || isDress;
    const thighMat = isShorts || isSkirtOrDress ? matSkin : matPants;
    const shinMat = isShorts || isSkirtOrDress ? matSkin : matPants;

    this.buildLeg(
      pool,
      this.leftLegPivot,
      this.leftShinPivot,
      -hipX,
      thighMat,
      shinMat,
      !isShorts && !isSkirtOrDress,
      footwear,
      matShoe,
      footwear === 'sneakers' ? matSole : matDarkSole,
      castShadows,
      addOutline,
    );
    this.buildLeg(
      pool,
      this.rightLegPivot,
      this.rightShinPivot,
      hipX,
      thighMat,
      shinMat,
      !isShorts && !isSkirtOrDress,
      footwear,
      matShoe,
      footwear === 'sneakers' ? matSole : matDarkSole,
      castShadows,
      addOutline,
    );

    // =========================================================
    // LOD 1: MID-DISTANCE SMOOTH ARTICULATED RIG (26m - 58m)
    // =========================================================
    this.lod1Root.visible = false;
    this.root.add(this.lod1Root);

    this.lod1Body.position.set(0, 0.88, 0);
    this.lod1Root.add(this.lod1Body);

    this.lod1Torso.position.set(0, 0.085, 0);
    this.lod1Body.add(this.lod1Torso);

    const lod1Chest = new THREE.Mesh(pool.lod1Torso, torsoBaseMat);
    lod1Chest.position.set(0, 0.19, 0);
    lod1Chest.scale.set(shoulderScale, 1, 1);
    this.lod1Torso.add(lod1Chest);

    this.lod1Head.position.set(0, 0.46, 0);
    this.lod1Torso.add(this.lod1Head);
    const lod1HeadMesh = new THREE.Mesh(pool.lod1Head, headMat);
    lod1HeadMesh.position.set(0, 0.115, 0);
    this.lod1Head.add(lod1HeadMesh);
    if (!isTacticalHelmet) {
      const lod1Hair = new THREE.Mesh(
        pool.lod1HairCap,
        hasHeadwear ? matAccessory : matHair,
      );
      lod1Hair.position.set(0, 0.155, -0.002);
      this.lod1Head.add(lod1Hair);
    } else {
      const lod1VisorMat = pool.getMaterial(
        'emissive',
        appearance.accentColor ?? 0xff2446,
      );
      const lod1Visor = new THREE.Mesh(pool.visor, lod1VisorMat);
      lod1Visor.position.set(0, 0.118, 0.01);
      this.lod1Head.add(lod1Visor);
    }

    this.lod1LeftArm.position.set(-armX, 0.335, 0);
    const l1ArmMeshL = new THREE.Mesh(pool.lod1Limb, upperArmMat);
    l1ArmMeshL.position.set(0, -0.23, 0);
    l1ArmMeshL.scale.set(0.95, 1.55, 0.95);
    this.lod1LeftArm.add(l1ArmMeshL);
    this.lod1Torso.add(this.lod1LeftArm);

    this.lod1RightArm.position.set(armX, 0.335, 0);
    const l1ArmMeshR = new THREE.Mesh(pool.lod1Limb, upperArmMat);
    l1ArmMeshR.position.set(0, -0.23, 0);
    l1ArmMeshR.scale.set(0.95, 1.55, 0.95);
    this.lod1RightArm.add(l1ArmMeshR);
    this.lod1Torso.add(this.lod1RightArm);

    this.lod1LeftLeg.position.set(-hipX, -0.02, 0);
    const l1LegMeshL = new THREE.Mesh(pool.lod1Limb, thighMat);
    l1LegMeshL.position.set(0, -0.37, 0);
    l1LegMeshL.scale.set(1.22, 2.35, 1.22);
    const l1ShoeL = new THREE.Mesh(pool.lod1Shoe, matShoe);
    l1ShoeL.position.set(0, -0.825, 0.03);
    this.lod1LeftLeg.add(l1LegMeshL, l1ShoeL);
    this.lod1Body.add(this.lod1LeftLeg);

    this.lod1RightLeg.position.set(hipX, -0.02, 0);
    const l1LegMeshR = new THREE.Mesh(pool.lod1Limb, thighMat);
    l1LegMeshR.position.set(0, -0.37, 0);
    l1LegMeshR.scale.set(1.22, 2.35, 1.22);
    const l1ShoeR = new THREE.Mesh(pool.lod1Shoe, matShoe);
    l1ShoeR.position.set(0, -0.825, 0.03);
    this.lod1RightLeg.add(l1LegMeshR, l1ShoeR);
    this.lod1Body.add(this.lod1RightLeg);

    // =========================================================
    // LOD 2: ULTRA-LIGHT SMOOTH DISTANT PROXY (> 58m)
    // =========================================================
    this.lod2Root.visible = false;
    this.root.add(this.lod2Root);

    this.lod2LegsMesh = new THREE.Mesh(pool.lod2Legs, thighMat);
    this.lod2LegsMesh.position.set(0, 0.39, 0);
    this.lod2TorsoMesh = new THREE.Mesh(pool.lod2Torso, torsoBaseMat);
    this.lod2TorsoMesh.position.set(0, 1.09, 0);
    this.lod2HeadMesh = new THREE.Mesh(
      pool.lod2Head,
      !isTacticalHelmet ? matHair : headMat,
    );
    this.lod2HeadMesh.position.set(0, 1.54, 0);
    this.lod2Root.add(this.lod2LegsMesh, this.lod2TorsoMesh, this.lod2HeadMesh);

    this.lod0Root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj.castShadow) {
        this.shadowCasters.push(obj as THREE.Mesh);
      }
    });
  }

  public setShadowCasting(enabled: boolean): void {
    if (this.shadowCastingEnabled === enabled) return;
    this.shadowCastingEnabled = enabled;
    for (let i = 0; i < this.shadowCasters.length; i++) {
      this.shadowCasters[i].castShadow = enabled;
    }
  }

  public setCharacterQuality(level: CharacterQualityLevel): void {
    if (this.characterQuality === level) return;
    this.characterQuality = level;
    this.refreshVisualQuality();
  }

  public setOutlinesActive(active: boolean): void {
    if (this.outlinesAllowed === active) return;
    this.outlinesAllowed = active;
    this.refreshVisualQuality();
  }

  private refreshVisualQuality(): void {
    const isLow = this.characterQuality === 'low';
    const showOutlines = !isLow && this.currentLod === 0 && this.outlinesAllowed;
    for (let i = 0; i < this.outlineMeshes.length; i++) {
      this.outlineMeshes[i].visible = showOutlines;
    }
    if (this.faceDetailGroup) {
      this.faceDetailGroup.visible = !isLow && this.currentLod === 0;
    }
  }

  private buildHairstyle(
    pool: CharacterAssetPool,
    style: NonNullable<HumanoidAppearance['hairStyle']>,
    matHair: THREE.Material,
    underHeadwear: boolean,
    castShadows: boolean,
    addOutline: (mesh: THREE.Mesh, scale?: number) => void,
  ): void {
    if (underHeadwear) {
      const cap = new THREE.Mesh(pool.hairCapBase, matHair);
      cap.castShadow = false;
      this.headGroup.add(cap);

      if (style === 'bobCut' || style === 'longWavy') {
        const backPeek = new THREE.Mesh(pool.hairPeekBack, matHair);
        backPeek.position.set(
          0,
          style === 'longWavy' ? 0.02 : 0.075,
          -0.075,
        );
        this.headGroup.add(backPeek);
      } else if (style === 'ponytail') {
        const tail = new THREE.Mesh(pool.hairPeekPonytail, matHair);
        tail.position.set(0, 0.08, -0.11);
        this.headGroup.add(tail);
      }
      return;
    }

    const built = pool.getHairStyle(style);
    const staticHair = new THREE.Mesh(built.staticGeometry, matHair);
    staticHair.castShadow = castShadows;
    addOutline(staticHair, 1.032);
    this.headGroup.add(staticHair);

    if (built.tailGeometry) {
      this.hairTailPivot = new THREE.Group();
      this.hairTailPivot.position.set(
        built.tailPivotOffset[0],
        built.tailPivotOffset[1],
        built.tailPivotOffset[2],
      );
      const tailMesh = new THREE.Mesh(built.tailGeometry, matHair);
      tailMesh.castShadow = castShadows;
      addOutline(tailMesh, 1.032);
      this.hairTailPivot.add(tailMesh);
      this.headGroup.add(this.hairTailPivot);
    }
  }

  private buildArm(
    pool: CharacterAssetPool,
    shoulder: THREE.Group,
    forearm: THREE.Group,
    xOffset: number,
    isRight: boolean,
    upperMat: THREE.Material,
    forearmMat: THREE.Material,
    skinMat: THREE.Material,
    castShadows: boolean,
    addOutline: (mesh: THREE.Mesh, scale?: number) => void,
  ): void {
    shoulder.position.set(xOffset, 0.335, 0);
    this.torsoGroup.add(shoulder);

    const upper = new THREE.Mesh(pool.upperArm, upperMat);
    upper.castShadow = castShadows;
    addOutline(upper, 1.04);
    shoulder.add(upper);

    forearm.position.set(0, -0.255, 0);
    shoulder.add(forearm);

    const lower = new THREE.Mesh(pool.forearm, forearmMat);
    lower.castShadow = castShadows;
    addOutline(lower, 1.04);
    forearm.add(lower);

    const hand = new THREE.Mesh(
      isRight ? pool.handRight : pool.handLeft,
      skinMat,
    );
    hand.position.set(0, -0.235, 0);
    forearm.add(hand);
  }

  private buildLeg(
    pool: CharacterAssetPool,
    hip: THREE.Group,
    shinPivot: THREE.Group,
    xOffset: number,
    thighMat: THREE.Material,
    shinMat: THREE.Material,
    hasPantsCuff: boolean,
    footwear: NonNullable<HumanoidAppearance['footwear']>,
    shoeMat: THREE.Material,
    soleMat: THREE.Material,
    castShadows: boolean,
    addOutline: (mesh: THREE.Mesh, scale?: number) => void,
  ): void {
    hip.position.set(xOffset, -0.02, 0);
    this.bodyRig.add(hip);

    const thigh = new THREE.Mesh(pool.thigh, thighMat);
    thigh.castShadow = castShadows;
    addOutline(thigh, 1.038);
    hip.add(thigh);

    shinPivot.position.set(0, -0.415, 0);
    hip.add(shinPivot);

    const shin = new THREE.Mesh(pool.shin, shinMat);
    shin.castShadow = castShadows;
    addOutline(shin, 1.038);
    shinPivot.add(shin);

    if (hasPantsCuff) {
      const cuff = new THREE.Mesh(pool.cuffRing, shinMat);
      cuff.position.set(0, -0.32, 0);
      shinPivot.add(cuff);
    }

    // Ankle sits at -0.3625 inside shinPivot:
    // 0.88 (bodyRig) - 0.02 (hip) - 0.415 (shinPivot) - 0.3625 (ankle) - 0.0825 (sole) = 0.00m flush!
    const ankleY = -0.3625;
    let upperGeo: THREE.BufferGeometry;
    let soleGeo: THREE.BufferGeometry;

    switch (footwear) {
      case 'sneakers':
        upperGeo = pool.sneakerUpper;
        soleGeo = pool.sneakerSole;
        break;
      case 'boots':
        upperGeo = pool.bootUpper;
        soleGeo = pool.bootSole;
        break;
      case 'heels':
        upperGeo = pool.heelUpper;
        soleGeo = pool.heelSole;
        break;
      case 'loafers':
      case 'dressShoes':
      default:
        upperGeo = pool.dressShoeUpper;
        soleGeo = pool.dressShoeSole;
        break;
    }

    const shoeUpper = new THREE.Mesh(upperGeo, shoeMat);
    shoeUpper.position.set(0, ankleY, 0);
    shoeUpper.castShadow = castShadows;
    shinPivot.add(shoeUpper);

    const shoeSole = new THREE.Mesh(soleGeo, soleMat);
    shoeSole.position.set(0, ankleY, 0);
    shinPivot.add(shoeSole);
  }

  public setDetailLevel(lod: DetailLevel): void {
    if (this.currentLod === lod) return;
    this.currentLod = lod;
    this.lod0Root.visible = lod === 0;
    this.lod1Root.visible = lod === 1;
    this.lod2Root.visible = lod === 2;
    this.contactShadow.visible = lod !== 2;
    this.refreshVisualQuality();
  }

  public getDetailLevel(): DetailLevel {
    return this.currentLod;
  }

  public getMuzzleWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    return this.muzzleAnchor.getWorldPosition(out);
  }

  public updatePose(
    dt: number,
    pose: HumanoidPose,
    speed = 0,
    attackProgress = 0,
    turnRate = 0,
  ): void {
    this.idleTime += dt;
    const clampedTurn = THREE.MathUtils.clamp(turnRate, -4, 4);

    // Ultra-light LOD 2 distant animation
    if (this.currentLod === 2) {
      if (pose === 'walk' || pose === 'run' || pose === 'flee') {
        const isFast = pose === 'run' || pose === 'flee';
        this.stridePhase += dt * (isFast ? 11.0 : Math.max(5.5, speed * 3.8));
        this.lod2TorsoMesh.position.y =
          1.09 + Math.abs(Math.cos(this.stridePhase)) * 0.035;
        this.lod2TorsoMesh.rotation.z = Math.sin(this.stridePhase) * 0.04;
      } else if (pose === 'sit' || pose === 'drive' || pose === 'rideBike') {
        this.lod2TorsoMesh.position.y = pose === 'rideBike' ? 0.84 : 0.78;
        this.lod2HeadMesh.position.y = pose === 'rideBike' ? 1.28 : 1.22;
      } else {
        this.lod2TorsoMesh.position.y = 1.09;
        this.lod2HeadMesh.position.y = 1.54;
        this.lod2TorsoMesh.rotation.z = 0;
      }
      return;
    }

    if (pose === 'defeated') {
      this.bodyRig.position.y = THREE.MathUtils.damp(
        this.bodyRig.position.y,
        0.16,
        10,
        dt,
      );
      this.bodyRig.rotation.x = THREE.MathUtils.damp(
        this.bodyRig.rotation.x,
        -Math.PI * 0.48,
        10,
        dt,
      );
      this.torsoGroup.rotation.set(0, 0, 0);
      this.leftArmPivot.rotation.set(-0.3, 0, -0.45);
      this.rightArmPivot.rotation.set(-0.2, 0, 0.45);
      this.leftLegPivot.rotation.x = 0.05;
      this.rightLegPivot.rotation.x = -0.1;
      this.leftShinPivot.rotation.x = 0.1;
      this.rightShinPivot.rotation.x = 0.2;
      this.updateFacialState(dt, 'neutral', true);
      this.syncLod1IfNeeded();
      return;
    }

    if (pose === 'held') {
      const flail = Math.sin(this.idleTime * 11);
      this.bodyRig.position.y = THREE.MathUtils.damp(
        this.bodyRig.position.y,
        0.88,
        12,
        dt,
      );
      this.bodyRig.rotation.x = Math.sin(this.idleTime * 4) * 0.18;
      this.torsoGroup.rotation.x = 0.12 + this.postureSlouch;
      this.leftArmPivot.rotation.set(-1.9 + flail * 0.45, 0, -0.5);
      this.rightArmPivot.rotation.set(-1.9 - flail * 0.45, 0, 0.5);
      this.leftLegPivot.rotation.x = flail * 0.5;
      this.rightLegPivot.rotation.x = -flail * 0.5;
      this.leftShinPivot.rotation.x = 0.55;
      this.rightShinPivot.rotation.x = 0.55;
      this.updateFacialState(dt, 'scared', false);
      this.syncLod1IfNeeded();
      return;
    }

    if (pose === 'sit' || pose === 'drive' || pose === 'rideBike') {
      const isDrive = pose === 'drive';
      const isBike = pose === 'rideBike';
      const targetBodyY = isBike ? 0.52 : isDrive ? 0.48 : 0.5;
      this.bodyRig.position.y = THREE.MathUtils.damp(
        this.bodyRig.position.y,
        targetBodyY,
        14,
        dt,
      );
      this.bodyRig.rotation.x = THREE.MathUtils.damp(
        this.bodyRig.rotation.x,
        0,
        12,
        dt,
      );
      this.bodyRig.rotation.z = THREE.MathUtils.damp(
        this.bodyRig.rotation.z,
        isBike ? -clampedTurn * 0.14 : 0,
        10,
        dt,
      );

      if (isDrive) {
        const steer = THREE.MathUtils.clamp(clampedTurn * 0.45, -0.5, 0.5);
        this.torsoGroup.rotation.x = THREE.MathUtils.damp(
          this.torsoGroup.rotation.x,
          0.05 + this.postureSlouch * 0.45,
          10,
          dt,
        );
        this.torsoGroup.rotation.y = steer * 0.14;
        this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0.03, 8, dt);
        this.headGroup.rotation.y =
          Math.sin(this.idleTime * 0.85) * 0.12 + steer * 0.32;
        this.leftLegPivot.rotation.set(-1.38, 0, -0.06);
        this.rightLegPivot.rotation.set(-1.38, 0, 0.06);
        this.leftShinPivot.rotation.x = 1.32;
        this.rightShinPivot.rotation.x = 1.32;
        this.leftArmPivot.rotation.set(-0.98 - steer * 0.18, 0.16, -0.14);
        this.rightArmPivot.rotation.set(-0.98 + steer * 0.18, -0.16, 0.14);
        this.leftForearmPivot.rotation.x = -0.58;
        this.rightForearmPivot.rotation.x = -0.58;
      } else if (isBike) {
        const steer = THREE.MathUtils.clamp(clampedTurn * 0.45, -0.45, 0.45);
        this.torsoGroup.rotation.x = THREE.MathUtils.damp(
          this.torsoGroup.rotation.x,
          0.32 + this.postureSlouch * 0.3,
          12,
          dt,
        );
        this.torsoGroup.rotation.y = steer * 0.18;
        this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, -0.22, 10, dt);
        this.headGroup.rotation.y = steer * 0.36;
        this.leftLegPivot.rotation.set(-0.88, 0, -0.22);
        this.rightLegPivot.rotation.set(-0.88, 0, 0.22);
        this.leftShinPivot.rotation.x = 1.18;
        this.rightShinPivot.rotation.x = 1.18;
        this.leftArmPivot.rotation.set(-0.96 - steer * 0.14, 0.08, -0.22);
        this.rightArmPivot.rotation.set(-0.96 + steer * 0.14, -0.08, 0.22);
        this.leftForearmPivot.rotation.x = -0.35;
        this.rightForearmPivot.rotation.x = -0.35;
      } else {
        this.torsoGroup.rotation.x = THREE.MathUtils.damp(
          this.torsoGroup.rotation.x,
          -0.06 + this.postureSlouch * 0.6,
          10,
          dt,
        );
        this.torsoGroup.rotation.y = Math.sin(this.idleTime * 0.8) * 0.08;
        this.headGroup.rotation.x = THREE.MathUtils.damp(
          this.headGroup.rotation.x,
          0.04,
          8,
          dt,
        );
        this.headGroup.rotation.y = Math.sin(this.idleTime * 0.7) * 0.18;
        this.leftLegPivot.rotation.set(-1.42, 0, 0);
        this.rightLegPivot.rotation.set(-1.42, 0, 0);
        this.leftShinPivot.rotation.x = 1.42;
        this.rightShinPivot.rotation.x = 1.42;
        this.leftArmPivot.rotation.set(-0.35, 0, -0.06);
        this.rightArmPivot.rotation.set(-0.35, 0, 0.06);
        this.leftForearmPivot.rotation.x = -0.55;
        this.rightForearmPivot.rotation.x = -0.55;
      }
      this.updateFacialState(dt, 'neutral', false);
      this.syncLod1IfNeeded();
      return;
    }

    // Upright poses
    this.bodyRig.rotation.x = THREE.MathUtils.damp(
      this.bodyRig.rotation.x,
      0,
      12,
      dt,
    );

    if (pose === 'walk' || pose === 'run' || pose === 'flee') {
      const isFast = pose === 'run' || pose === 'flee';
      const freq = isFast ? 11.5 : Math.max(5.5, speed * 3.8);
      this.stridePhase += dt * freq;
      const s = Math.sin(this.stridePhase);
      const c = Math.cos(this.stridePhase);
      const legAmp = isFast ? 0.76 : 0.48;
      const armAmp = isFast ? 0.74 : 0.38;

      this.bodyRig.position.y = 0.88 + Math.abs(c) * (isFast ? 0.045 : 0.02);
      this.bodyRig.rotation.z = THREE.MathUtils.damp(
        this.bodyRig.rotation.z,
        -clampedTurn * (isFast ? 0.045 : 0.028),
        10,
        dt,
      );
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(
        this.torsoGroup.rotation.x,
        (isFast ? 0.2 : 0.05) + this.postureSlouch,
        10,
        dt,
      );
      this.torsoGroup.rotation.y = s * 0.07 + clampedTurn * 0.04;
      this.headGroup.rotation.x = THREE.MathUtils.damp(
        this.headGroup.rotation.x,
        -this.postureSlouch * 0.45,
        10,
        dt,
      );
      this.headGroup.rotation.y = THREE.MathUtils.damp(
        this.headGroup.rotation.y,
        clampedTurn * 0.09,
        10,
        dt,
      );

      this.leftLegPivot.rotation.x = s * legAmp;
      this.rightLegPivot.rotation.x = -s * legAmp;
      this.leftShinPivot.rotation.x = Math.max(0, -c) * 0.65;
      this.rightShinPivot.rotation.x = Math.max(0, c) * 0.65;

      if (pose === 'flee') {
        this.leftArmPivot.rotation.set(-1.45 + s * 0.35, 0, -0.35);
        this.rightArmPivot.rotation.set(-1.45 - s * 0.35, 0, 0.35);
        this.leftForearmPivot.rotation.x = -0.4;
        this.rightForearmPivot.rotation.x = -0.4;
      } else {
        this.leftArmPivot.rotation.set(-s * armAmp, 0, -0.08);
        this.rightArmPivot.rotation.set(s * armAmp, 0, 0.08);
        this.leftForearmPivot.rotation.x = isFast ? -0.65 : -0.22;
        this.rightForearmPivot.rotation.x = isFast ? -0.65 : -0.22;
      }

      if (this.hairTailPivot && this.currentLod === 0) {
        this.hairTailPivot.rotation.x =
          (isFast ? 0.28 : 0.08) + Math.abs(c) * (isFast ? 0.14 : 0.05);
        this.hairTailPivot.rotation.z = s * (isFast ? 0.1 : 0.04);
      }

      this.updateFacialState(dt, pose === 'flee' ? 'scared' : 'neutral', false);
      this.syncLod1IfNeeded();
      return;
    }

    // Stationary poses
    const breathe = Math.sin(this.idleTime * 2.0);
    this.bodyRig.position.y = THREE.MathUtils.damp(
      this.bodyRig.position.y,
      0.88 + breathe * 0.008,
      10,
      dt,
    );
    this.bodyRig.rotation.z = THREE.MathUtils.damp(
      this.bodyRig.rotation.z,
      0,
      10,
      dt,
    );
    this.leftLegPivot.rotation.x = THREE.MathUtils.damp(
      this.leftLegPivot.rotation.x,
      0,
      12,
      dt,
    );
    this.rightLegPivot.rotation.x = THREE.MathUtils.damp(
      this.rightLegPivot.rotation.x,
      0,
      12,
      dt,
    );
    this.leftShinPivot.rotation.x = THREE.MathUtils.damp(
      this.leftShinPivot.rotation.x,
      0.03,
      12,
      dt,
    );
    this.rightShinPivot.rotation.x = THREE.MathUtils.damp(
      this.rightShinPivot.rotation.x,
      0.03,
      12,
      dt,
    );

    if (this.hairTailPivot && this.currentLod === 0) {
      this.hairTailPivot.rotation.x = THREE.MathUtils.damp(
        this.hairTailPivot.rotation.x,
        0,
        8,
        dt,
      );
      this.hairTailPivot.rotation.z = THREE.MathUtils.damp(
        this.hairTailPivot.rotation.z,
        0,
        8,
        dt,
      );
    }

    let expr: CharacterExpression = 'neutral';
    if (pose === 'combatAim') {
      expr = 'angry';
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(
        this.torsoGroup.rotation.x,
        0.08 + this.postureSlouch * 0.5,
        12,
        dt,
      );
      this.torsoGroup.rotation.y = THREE.MathUtils.damp(
        this.torsoGroup.rotation.y,
        -0.18,
        12,
        dt,
      );
      this.headGroup.rotation.x = 0;
      this.headGroup.rotation.y = THREE.MathUtils.damp(
        this.headGroup.rotation.y,
        0.16,
        12,
        dt,
      );
      this.rightArmPivot.rotation.set(-1.28, -0.15, 0.05);
      this.rightForearmPivot.rotation.x = -0.25;
      this.leftArmPivot.rotation.set(-1.05, 0.35, -0.12);
      this.leftForearmPivot.rotation.x = -0.75;
    } else if (pose === 'meleeStrike') {
      expr = 'angry';
      const swing = Math.sin(attackProgress * Math.PI);
      this.torsoGroup.rotation.x = 0.22 * swing + this.postureSlouch * 0.5;
      this.torsoGroup.rotation.y =
        (attackProgress < 0.45 ? -0.45 : 0.5) * swing;
      this.rightArmPivot.rotation.set(-1.65 * swing - 0.3, 0.2, 0.25);
      this.rightForearmPivot.rotation.x = -0.2;
      this.leftArmPivot.rotation.set(-0.6, 0, -0.25);
      this.leftForearmPivot.rotation.x = -0.45;
    } else if (pose === 'stagger') {
      expr = 'scared';
      this.torsoGroup.rotation.x = -0.28;
      this.torsoGroup.rotation.y = Math.sin(this.idleTime * 22) * 0.12;
      this.leftArmPivot.rotation.set(-0.6, 0, -0.45);
      this.rightArmPivot.rotation.set(-0.6, 0, 0.45);
    } else if (pose === 'phone') {
      this.torsoGroup.rotation.x = 0.04 + this.postureSlouch;
      this.torsoGroup.rotation.y = 0;
      this.headGroup.rotation.x = 0.32;
      this.headGroup.rotation.y = 0;
      this.rightArmPivot.rotation.set(-0.72, 0, 0.08);
      this.rightForearmPivot.rotation.x = -1.15;
      this.leftArmPivot.rotation.set(breathe * 0.03, 0, -0.07);
      this.leftForearmPivot.rotation.x = -0.15;
    } else if (pose === 'interact') {
      const reach = 0.5 + 0.5 * Math.sin(this.idleTime * 5.2);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(
        this.torsoGroup.rotation.x,
        0.09 + this.postureSlouch,
        10,
        dt,
      );
      this.torsoGroup.rotation.y = -0.1;
      this.headGroup.rotation.x = 0.08;
      this.headGroup.rotation.y = 0.05;
      this.rightArmPivot.rotation.set(-0.85 - reach * 0.28, -0.08, 0.06);
      this.rightForearmPivot.rotation.x = -0.35 + reach * 0.15;
      this.leftArmPivot.rotation.set(breathe * 0.04, 0, -0.08);
      this.leftForearmPivot.rotation.x = -0.2;
    } else if (pose === 'talk') {
      expr = 'happy';
      const gesture = Math.sin(this.idleTime * 3.8);
      this.torsoGroup.rotation.x = 0.02 + this.postureSlouch;
      this.torsoGroup.rotation.y = Math.sin(this.idleTime * 1.4) * 0.1;
      this.headGroup.rotation.x = Math.sin(this.idleTime * 2.4) * 0.08;
      this.headGroup.rotation.y = Math.cos(this.idleTime * 1.5) * 0.14;
      this.rightArmPivot.rotation.set(-0.55 + gesture * 0.25, 0, 0.12);
      this.rightForearmPivot.rotation.x = -0.75 + gesture * 0.2;
      this.leftArmPivot.rotation.set(-0.2 + gesture * 0.12, 0, -0.08);
      this.leftForearmPivot.rotation.x = -0.4;
    } else if (pose === 'lookUp') {
      expr = 'surprised';
      this.torsoGroup.rotation.x = -0.08;
      this.torsoGroup.rotation.y = 0;
      this.headGroup.rotation.x = -0.52;
      this.headGroup.rotation.y = Math.sin(this.idleTime * 1.6) * 0.15;
      this.rightArmPivot.rotation.set(-0.95, 0, 0.1);
      this.rightForearmPivot.rotation.x = -0.85;
      this.leftArmPivot.rotation.set(0.05, 0, -0.1);
    } else if (pose === 'cheer') {
      expr = 'happy';
      const pump = Math.sin(this.idleTime * 9.5);
      this.torsoGroup.rotation.x = -0.06 + Math.abs(pump) * 0.04;
      this.torsoGroup.rotation.y = Math.sin(this.idleTime * 2.2) * 0.12;
      this.headGroup.rotation.x = -0.34;
      this.headGroup.rotation.y = Math.sin(this.idleTime * 2.1) * 0.1;
      this.rightArmPivot.rotation.set(-2.55 + pump * 0.36, 0, 0.28);
      this.rightForearmPivot.rotation.x = -0.25 + pump * 0.18;
      this.leftArmPivot.rotation.set(-2.45 - pump * 0.36, 0, -0.28);
      this.leftForearmPivot.rotation.x = -0.28 - pump * 0.18;
    } else if (pose === 'film') {
      expr = 'surprised';
      this.torsoGroup.rotation.x = -0.05;
      this.torsoGroup.rotation.y = 0.08;
      this.headGroup.rotation.x = -0.4;
      this.headGroup.rotation.y = Math.sin(this.idleTime * 1.3) * 0.08;
      this.rightArmPivot.rotation.set(-1.45, -0.18, 0.1);
      this.rightForearmPivot.rotation.x = -0.92;
      this.leftArmPivot.rotation.set(-0.45, 0.2, -0.1);
      this.leftForearmPivot.rotation.x = -0.55;
    } else {
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(
        this.torsoGroup.rotation.x,
        0.02 + this.postureSlouch,
        8,
        dt,
      );
      this.torsoGroup.rotation.y = Math.sin(this.idleTime * 0.7) * 0.04;
      this.headGroup.rotation.x = THREE.MathUtils.damp(
        this.headGroup.rotation.x,
        -this.postureSlouch * 0.4,
        8,
        dt,
      );
      this.headGroup.rotation.y =
        Math.sin(this.idleTime * 0.9) * 0.14 + clampedTurn * 0.08;
      this.leftArmPivot.rotation.set(breathe * 0.03, 0, -0.07);
      this.rightArmPivot.rotation.set(-breathe * 0.03, 0, 0.07);
      this.leftForearmPivot.rotation.x = -0.12;
      this.rightForearmPivot.rotation.x = -0.12;
    }

    this.updateFacialState(dt, expr, false);
    this.syncLod1IfNeeded();
  }

  private updateFacialState(
    dt: number,
    expression: CharacterExpression,
    eyesClosed: boolean,
  ): void {
    if (
      this.currentLod !== 0 ||
      this.characterQuality === 'low' ||
      !this.faceDetailGroup ||
      !this.leftUpperLid ||
      !this.rightUpperLid ||
      !this.leftBrowPivot ||
      !this.rightBrowPivot ||
      !this.mouthClosedMesh ||
      !this.mouthOpenMesh
    ) {
      return;
    }

    if (!this.isBlinking) {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.isBlinking = true;
        this.blinkProgress = 0;
        this.blinkTimer =
          2.6 + (Math.sin(this.idleTime * 11.3) * 0.5 + 0.5) * 2.2;
      }
    }

    let blinkAmount = eyesClosed ? 1 : 0;
    if (!eyesClosed && this.isBlinking) {
      this.blinkProgress += dt / 0.14;
      if (this.blinkProgress >= 1) {
        this.isBlinking = false;
        this.blinkProgress = 0;
      } else {
        blinkAmount = Math.sin(this.blinkProgress * Math.PI);
      }
    }

    let targetLidOpen = -0.98;
    let targetBrowY = 0.14;
    let targetBrowTilt = 0;
    let mouthScaleX = 1.0;
    let mouthScaleY = 1.0;
    let openMouth = false;

    switch (expression) {
      case 'happy':
        targetLidOpen = -0.78;
        targetBrowY = 0.146;
        targetBrowTilt = -0.14;
        mouthScaleX = 1.3;
        mouthScaleY = 1.25;
        break;
      case 'angry':
        targetLidOpen = -0.68;
        targetBrowY = 0.136;
        targetBrowTilt = 0.34;
        mouthScaleX = 0.92;
        mouthScaleY = 0.85;
        break;
      case 'scared':
        targetLidOpen = -1.16;
        targetBrowY = 0.15;
        targetBrowTilt = -0.28;
        openMouth = true;
        break;
      case 'surprised':
        targetLidOpen = -1.2;
        targetBrowY = 0.153;
        targetBrowTilt = -0.12;
        openMouth = true;
        break;
      case 'neutral':
      default:
        break;
    }

    const lidRot = THREE.MathUtils.lerp(targetLidOpen, 0.08, blinkAmount);
    this.leftUpperLid.rotation.x = THREE.MathUtils.damp(
      this.leftUpperLid.rotation.x,
      lidRot,
      24,
      dt,
    );
    this.rightUpperLid.rotation.x = THREE.MathUtils.damp(
      this.rightUpperLid.rotation.x,
      lidRot,
      24,
      dt,
    );

    this.leftBrowPivot.position.y = THREE.MathUtils.damp(
      this.leftBrowPivot.position.y,
      targetBrowY,
      16,
      dt,
    );
    this.rightBrowPivot.position.y = THREE.MathUtils.damp(
      this.rightBrowPivot.position.y,
      targetBrowY,
      16,
      dt,
    );
    this.leftBrowPivot.rotation.z = THREE.MathUtils.damp(
      this.leftBrowPivot.rotation.z,
      -targetBrowTilt,
      16,
      dt,
    );
    this.rightBrowPivot.rotation.z = THREE.MathUtils.damp(
      this.rightBrowPivot.rotation.z,
      targetBrowTilt,
      16,
      dt,
    );

    this.mouthClosedMesh.visible = !openMouth;
    this.mouthOpenMesh.visible = openMouth;
    if (!openMouth) {
      this.mouthClosedMesh.scale.set(mouthScaleX, mouthScaleY, 1);
    } else {
      this.mouthOpenMesh.scale.setScalar(
        expression === 'surprised' ? 1.12 : 0.92,
      );
    }
  }

  private syncLod1IfNeeded(): void {
    if (this.currentLod !== 1) return;
    this.lod1Body.position.copy(this.bodyRig.position);
    this.lod1Body.rotation.copy(this.bodyRig.rotation);
    this.lod1Torso.rotation.copy(this.torsoGroup.rotation);
    this.lod1Head.rotation.copy(this.headGroup.rotation);
    this.lod1LeftArm.rotation.copy(this.leftArmPivot.rotation);
    this.lod1RightArm.rotation.copy(this.rightArmPivot.rotation);
    this.lod1LeftLeg.rotation.copy(this.leftLegPivot.rotation);
    this.lod1RightLeg.rotation.copy(this.rightLegPivot.rotation);
  }

  public setHeldErrandProp(kind: ErrandPropKind): void {
    if (this.activeErrandProp === kind) return;
    this.activeErrandProp = kind;

    if (kind === 'bag' && !this.errandBagMesh) {
      const mat = this.assetPool.getMaterial('outerFabric', 0x0ea5e9);
      this.errandBagMesh = new THREE.Mesh(this.assetPool.errandBag, mat);
      this.errandBagMesh.position.set(0.03, -0.34, 0.03);
      this.rightForearmPivot.add(this.errandBagMesh);
    }
    if (kind === 'cup' && !this.errandCupMesh) {
      const mat = this.assetPool.getMaterial('fabric', 0xf8fafc);
      this.errandCupMesh = new THREE.Mesh(this.assetPool.errandCup, mat);
      this.errandCupMesh.position.set(0, -0.24, 0.06);
      this.errandCupMesh.rotation.x = Math.PI * 0.45;
      this.rightForearmPivot.add(this.errandCupMesh);
    }
    if (kind === 'parcel' && !this.errandParcelMesh) {
      const mat = this.assetPool.getMaterial('outerFabric', 0xb45309);
      this.errandParcelMesh = new THREE.Mesh(this.assetPool.errandParcel, mat);
      this.errandParcelMesh.position.set(0.02, -0.28, 0.08);
      this.rightForearmPivot.add(this.errandParcelMesh);
    }

    if (this.errandBagMesh) this.errandBagMesh.visible = kind === 'bag';
    if (this.errandCupMesh) this.errandCupMesh.visible = kind === 'cup';
    if (this.errandParcelMesh) this.errandParcelMesh.visible = kind === 'parcel';
  }

  public setMindControlGlow(strength: number): void {
    if (!this.mindEyeMat || !this.mindEyeL || !this.mindEyeR) return;
    const clamped = Math.max(0, Math.min(1, strength));
    const visible = clamped > 0.02;
    this.mindEyeL.visible = visible;
    this.mindEyeR.visible = visible;
    if (visible) {
      this.mindEyeMat.opacity = clamped;
      this.mindEyeMat.color.setRGB(0.75 * clamped, 0.42 * clamped, 1.0 * clamped);
    }
  }

  public dispose(): void {
    this.mindEyeMat?.dispose();
    // Pooled geometries, textures, and materials are owned by CharacterAssetPool.
  }
}
