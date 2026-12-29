import * as THREE from 'three';
import {
  buildFortniteAccentTrimGeometry,
  buildFortniteBackpackGeometry,
  buildFortniteBeltGeometry,
  buildFortniteBootSoleGeometry,
  buildFortniteBootUpperGeometry,
  buildFortniteBuckleGeometry,
  buildFortniteCalfGeometry,
  buildFortniteCapGeometry,
  buildFortniteChestHarnessGeometry,
  buildFortniteFacialHairGeometry,
  buildFortniteForearmGeometry,
  buildFortniteGloveCuffGeometry,
  buildFortniteHairGeometries,
  buildFortniteHandGeometry,
  buildFortniteHeadGeometry,
  buildFortniteInnerShirtGeometry,
  buildFortniteKneePadGeometry,
  buildFortniteNeckGeometry,
  buildFortnitePelvisGeometry,
  buildFortniteThighGeometry,
  buildFortniteTorsoGeometry,
  buildFortniteUpperArmGeometry,
  buildFortniteVisorGeometry,
  buildFortniteWaistGeometry,
} from '../characters/FortniteHeroGeometry';
import { countGeometryTriangles } from '../characters/StylizedBodyGeometry';
import {
  attachOutlineMesh,
  createOutlineMaterial,
  createStylizedToonGradientMap,
  createStylizedToonMaterial,
} from '../characters/StylizedCharacterMaterials';
import { DEFAULT_PLAYER_CUSTOMIZATION } from '../QualitySettings';
import {
  AbilityId,
  CharacterExpression,
  CharacterQualityLevel,
  EmoteId,
  PlayerCustomization,
} from '../types';

function createContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(8, 10, 14, 0.56)');
  grad.addColorStop(0.55, 'rgba(8, 10, 14, 0.25)');
  grad.addColorStop(1, 'rgba(8, 10, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface AbilityAnimationState {
  isFlying: boolean;
  isFastFlight: boolean;
  isChannelingTelekinesis: boolean;
  lightningCastTimer: number;
  isLightningSelected?: boolean;
  lightningForceLevel?: number;
  fireCastTimer?: number;
  isFireSelected?: boolean;
  meleeAnimTimer?: number;
  meleeCombo?: number;
  isGuarding?: boolean;
  selectedAbility?: AbilityId;
  isCrouching?: boolean;
  damageFlash?: number;
  lookYawOffset?: number;
  lookPitch?: number;
  forcedExpression?: CharacterExpression | null;
  flightPitchSlope?: number;
  flightBankRoll?: number;
}

const ABILITY_ACCENT_HEX: Record<AbilityId, number> = {
  flight: 0xf59e0b,
  telekinesis: 0x22d3ee,
  lightning: 0x7dd3fc,
  fire: 0xf97316,
};

const EMOTE_DURATIONS: Record<EmoteId, number> = {
  wave: 2.5,
  dance: 4.4,
  victory: 3.1,
  taunt: 2.8,
};

const _targetAccentColor = new THREE.Color();
const _activeAccentColor = new THREE.Color(0xf59e0b);
const _handGlowColor = new THREE.Color();
const _tmpAshTarget = new THREE.Color();

export class PlayerCharacter {
  public readonly root = new THREE.Group();

  // Articulated bone hierarchy (~6.7 heads tall, 1.75m height, feet flush at y = 0)
  private readonly bodyRig = new THREE.Group(); // Pelvis / hips center (y = 0.88m)
  private readonly spineGroup = new THREE.Group(); // Waist bridge
  private readonly torsoGroup = new THREE.Group(); // Broad V-taper chest / shoulders
  private readonly neckGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();

  private readonly leftShoulderPivot = new THREE.Group();
  private readonly rightShoulderPivot = new THREE.Group();
  private readonly leftElbowPivot = new THREE.Group();
  private readonly rightElbowPivot = new THREE.Group();
  private readonly leftWristPivot = new THREE.Group();
  private readonly rightWristPivot = new THREE.Group();
  private readonly leftHandAnchor = new THREE.Object3D();
  private readonly rightHandAnchor = new THREE.Object3D();

  private readonly leftHipPivot = new THREE.Group();
  private readonly rightHipPivot = new THREE.Group();
  private readonly leftKneePivot = new THREE.Group();
  private readonly rightKneePivot = new THREE.Group();
  private readonly leftAnklePivot = new THREE.Group();
  private readonly rightAnklePivot = new THREE.Group();

  // Accessories & secondary motion pivots
  private readonly jacketHemPivot = new THREE.Group();
  private readonly packPivot = new THREE.Group();
  private readonly hairAnchorGroup = new THREE.Group();
  private readonly hairTailPivot = new THREE.Group();
  private hairStaticMesh: THREE.Mesh | null = null;
  private hairTailMesh: THREE.Mesh | null = null;
  private hairStaticGeo: THREE.BufferGeometry | null = null;
  private hairTailGeo: THREE.BufferGeometry | null = null;

  private facialHairMesh: THREE.Mesh | null = null;
  private facialHairGeo: THREE.BufferGeometry | null = null;
  private readonly visorMesh: THREE.Mesh;
  private readonly capMesh: THREE.Mesh;
  private readonly leftKneePadMesh: THREE.Mesh;
  private readonly rightKneePadMesh: THREE.Mesh;

  // Facial rig meshes
  private readonly faceDetailGroup = new THREE.Group();
  private readonly leftUpperLid: THREE.Mesh;
  private readonly rightUpperLid: THREE.Mesh;
  private readonly leftBrowPivot = new THREE.Group();
  private readonly rightBrowPivot = new THREE.Group();
  private readonly mouthClosedMesh: THREE.Mesh;
  private readonly mouthOpenMesh: THREE.Mesh;
  private readonly mouthSmileTeeth: THREE.Mesh;
  private readonly eyeGlowMat: THREE.MeshBasicMaterial;
  private readonly leftIrisMesh: THREE.Mesh;
  private readonly rightIrisMesh: THREE.Mesh;

  // Stylized glossy-painted toon materials
  private readonly gradientMap: THREE.DataTexture;
  private readonly outlineMat: THREE.MeshBasicMaterial;
  private readonly matJacket: THREE.MeshToonMaterial;
  private readonly matShirt: THREE.MeshToonMaterial;
  private readonly matPants: THREE.MeshToonMaterial;
  private readonly matBoots: THREE.MeshToonMaterial;
  private readonly matBootSole: THREE.MeshToonMaterial;
  private readonly matSkin: THREE.MeshToonMaterial;
  private readonly matHair: THREE.MeshToonMaterial;
  private readonly matPack: THREE.MeshToonMaterial;
  private readonly matMetal: THREE.MeshToonMaterial;
  private readonly matAccentGlow: THREE.MeshToonMaterial;
  private readonly matGlove: THREE.MeshToonMaterial;
  private readonly matVisor: THREE.MeshToonMaterial;
  private readonly matSclera: THREE.MeshBasicMaterial;
  private readonly matPupil: THREE.MeshBasicMaterial;
  private readonly matMouthDark: THREE.MeshBasicMaterial;
  private readonly matMouthLine: THREE.MeshBasicMaterial;

  private readonly outlineMeshes: THREE.Mesh[] = [];
  private readonly shadowCasterMeshes: THREE.Mesh[] = [];

  // Ability & contact VFX
  private readonly contactShadow: THREE.Mesh;
  private readonly contactShadowMat: THREE.MeshBasicMaterial;
  private readonly leftHandAuraMesh: THREE.Mesh;
  private readonly leftHandAuraMat: THREE.MeshBasicMaterial;
  private readonly handAuraMesh: THREE.Mesh;
  private readonly handAuraMat: THREE.MeshBasicMaterial;
  private readonly tkOrbitGroup = new THREE.Group();
  private readonly tkMotes: THREE.Mesh[] = [];
  private readonly tkMoteMat: THREE.MeshBasicMaterial;
  private readonly flightAuraMesh: THREE.Mesh;
  private readonly flightAuraMat: THREE.MeshBasicMaterial;
  private readonly flightRibbonGroup = new THREE.Group();
  private readonly flightRibbons: THREE.Mesh[] = [];
  private readonly flightRibbonMat: THREE.MeshBasicMaterial;

  private readonly electricForceGroup = new THREE.Group();
  private readonly electricShellMesh: THREE.Mesh;
  private readonly electricShellMat: THREE.MeshBasicMaterial;
  private readonly electricCageMesh: THREE.Mesh;
  private readonly electricCageMat: THREE.MeshBasicMaterial;
  private readonly electricRing1: THREE.Mesh;
  private readonly electricRing2: THREE.Mesh;
  private readonly electricRingMat: THREE.MeshBasicMaterial;
  private readonly electricBodyArcs: THREE.LineSegments;
  private readonly electricArcMat: THREE.LineBasicMaterial;
  private readonly electricArcPositions: Float32Array;
  private readonly electricLight: THREE.PointLight;
  private readonly burnoutCracksGroup = new THREE.Group();
  private readonly burnoutCrackMat: THREE.MeshBasicMaterial;
  private burnoutActive = false;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private customization: PlayerCustomization = { ...DEFAULT_PLAYER_CUSTOMIZATION };
  private characterQuality: CharacterQualityLevel = 'high';
  private baseTriangleCount = 0;

  // Procedural animation, landing cushion, blink & emote state (zero GC)
  private stridePhase = 0;
  private idleTime = 0;
  private wasGrounded = true;
  private landingCompression = 0;
  private airRiseStretch = 0;
  private blinkTimer = 2.6;
  private blinkProgress = 0;
  private isBlinking = false;
  private prevDamageFlash = 0;
  private hitRecoilTimer = 0;
  private prevHorizSpeed = 0;
  private prevRootYaw = Math.PI;

  private activeEmote: EmoteId | null = null;
  private emoteElapsed = 0;
  private emoteDuration = 0;

  // Spring physics states
  private hairSpringPitch = 0;
  private hairSpringVel = 0;
  private hemSpringPitch = 0;
  private hemSpringVel = 0;
  private packBounce = 0;
  private packBounceVel = 0;
  private expressionSmileTimer = 0;
  private divePitchOverride: number | null = null;
  private lieFlatPose = false;
  private ashAmount = 0;
  private fistGlowLevel = 0;
  private fistGlowColorHex = 0xff6a00;

  constructor(
    initialCustomization?: PlayerCustomization,
    initialQuality: CharacterQualityLevel = 'high',
  ) {
    this.root.name = 'PhonixPlayer';
    if (initialCustomization) {
      this.customization = { ...DEFAULT_PLAYER_CUSTOMIZATION, ...initialCustomization };
    }
    this.characterQuality = initialQuality;

    this.gradientMap = createStylizedToonGradientMap();
    this.textures.push(this.gradientMap);

    // Very subtle dark navy toon outline
    this.outlineMat = this.trackMat(createOutlineMaterial(0x0b101b));

    this.matJacket = this.trackMat(
      createStylizedToonMaterial(this.gradientMap, {
        color: this.customization.jacketColor,
        rimColor: 0xcbe8ff,
        rimStrength: 0.34,
        sssColor: 0x3b4d68,
        sssStrength: 0.08,
        glossStrength: 0.2,
        glossPower: 16,
      }),
    );
    this.matShirt = this.trackMat(
      createStylizedToonMaterial(this.gradientMap, {
        color: this.customization.shirtColor,
        rimColor: 0xffffff,
        rimStrength: 0.22,
        glossStrength: 0.1,
        glossPower: 14,
      }),
    );
    this.matPants = this.trackMat(
      createStylizedToonMaterial(this.gradientMap, {
        color: this.customization.pantsColor,
        rimColor: 0x94a3b8,
        rimStrength: 0.24,
        glossStrength: 0.12,
        glossPower: 16,
      }),
    );
    this.matBoots = this.trackMat(
      createStylizedToonMaterial(this.gradientMap, {
        color: this.customization.bootColor,
        rimColor: 0xd8e4f2,
        rimStrength: 0.34,
        glossStrength: 0.28,
        glossPower: 26,
      }),
    );
    this.matBootSole = this.trackMat(
      createStylizedToonMaterial(this.gradientMap, {
        color: 0x334155,
        rimColor: 0x94a3b8,
        rimStrength: 0.18,
        glossStrength: 0.14,
        glossPower: 18,
      }),
    );
    this.matSkin = this.trackMat(
      createStylizedToonMaterial(this.gradientMap, {
        color: this.customization.skinColor,
        rimColor: 0xffe8d6,
        rimStrength: 0.28,
        sssColor: 0xff6b4a,
        sssStrength: 0.22,
        glossStrength: 0.18,
        glossPower: 22,
      }),
    );
    this.matHair = this.trackMat(
      createStylizedToonMaterial(this.gradientMap, {
        color: this.customization.hairColor,
        rimColor: 0xe0f2fe,
        rimStrength: 0.34,
        glossStrength: 0.26,
        glossPower: 24,
      }),
    );
    this.matPack = this.trackMat(
      createStylizedToonMaterial(this.gradientMap, {
        color: 0x2a3444,
        rimColor: 0x94a3b8,
        rimStrength: 0.26,
        glossStrength: 0.18,
        glossPower: 20,
      }),
    );
    this.matGlove = this.trackMat(
      createStylizedToonMaterial(this.gradientMap, {
        color: 0x1b222e,
        rimColor: 0x93c5fd,
        rimStrength: 0.32,
        glossStrength: 0.26,
        glossPower: 24,
      }),
    );
    this.matMetal = this.trackMat(
      createStylizedToonMaterial(this.gradientMap, {
        color: 0xbcc6d4,
        rimColor: 0xffffff,
        rimStrength: 0.45,
        glossStrength: 0.42,
        glossPower: 34,
      }),
    );
    this.matVisor = this.trackMat(
      createStylizedToonMaterial(this.gradientMap, {
        color: 0x0f172a,
        emissive: 0x1e293b,
        emissiveIntensity: 0.35,
        rimColor: 0x7dd3fc,
        rimStrength: 0.55,
        glossStrength: 0.5,
        glossPower: 38,
      }),
    );

    const initAccent =
      this.customization.accentColor === 'ability'
        ? ABILITY_ACCENT_HEX.flight
        : this.customization.accentColor;
    _activeAccentColor.setHex(initAccent);

    this.matAccentGlow = this.trackMat(
      createStylizedToonMaterial(this.gradientMap, {
        color: initAccent,
        emissive: initAccent,
        emissiveIntensity: 0.65,
        rimColor: 0xffffff,
        rimStrength: 0.48,
        glossStrength: 0.32,
        glossPower: 28,
      }),
    );

    this.matSclera = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    this.eyeGlowMat = this.trackMat(new THREE.MeshBasicMaterial({ color: initAccent }));
    this.matPupil = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
    this.matMouthDark = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x3b1518 }));
    this.matMouthLine = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x5c2f2c }));

    // 1. Body Rig (pelvis center at 0.88m above boot sole y = 0)
    this.bodyRig.position.set(0, 0.88, 0);
    this.root.add(this.bodyRig);

    const pelvisMesh = this.makeMesh(
      this.trackGeo(buildFortnitePelvisGeometry()),
      this.matPants,
      true,
      true,
      1.022,
    );
    this.bodyRig.add(pelvisMesh);

    const beltMesh = this.makeMesh(
      this.trackGeo(buildFortniteBeltGeometry()),
      this.matGlove,
      false,
      true,
      1.02,
    );
    beltMesh.position.set(0, 0.065, 0);
    this.bodyRig.add(beltMesh);

    const buckleMesh = this.makeMesh(
      this.trackGeo(buildFortniteBuckleGeometry()),
      this.matMetal,
      false,
      false,
    );
    buckleMesh.position.set(0, 0.065, 0);
    this.bodyRig.add(buckleMesh);

    // 2. Spine -> Broad V-Taper Chest Torso
    this.spineGroup.position.set(0, 0.06, 0);
    this.bodyRig.add(this.spineGroup);

    const waistMesh = this.makeMesh(
      this.trackGeo(buildFortniteWaistGeometry()),
      this.matShirt,
      true,
      false,
    );
    this.spineGroup.add(waistMesh);

    this.torsoGroup.position.set(0, 0.13, 0);
    this.spineGroup.add(this.torsoGroup);

    const torsoMesh = this.makeMesh(
      this.trackGeo(buildFortniteTorsoGeometry()),
      this.matJacket,
      true,
      true,
      1.021,
    );
    this.torsoGroup.add(torsoMesh);

    const shirtMesh = this.makeMesh(
      this.trackGeo(buildFortniteInnerShirtGeometry()),
      this.matShirt,
      false,
      false,
    );
    this.torsoGroup.add(shirtMesh);

    const harnessMesh = this.makeMesh(
      this.trackGeo(buildFortniteChestHarnessGeometry()),
      this.matGlove,
      false,
      false,
    );
    this.torsoGroup.add(harnessMesh);

    // Jacket hem articulated back tail for dynamic bounce
    this.jacketHemPivot.position.set(0, 0.015, -0.095);
    this.torsoGroup.add(this.jacketHemPivot);
    const hemFlapGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.15, 0.168, 0.088, 8, 1, false, Math.PI * 0.62, Math.PI * 0.76),
    );
    hemFlapGeo.scale(1.04, 1.0, 0.56);
    hemFlapGeo.translate(0, -0.036, 0.064);
    const hemFlapMesh = this.makeMesh(hemFlapGeo, this.matJacket, false, true, 1.02);
    this.jacketHemPivot.add(hemFlapMesh);

    const accentTrimMesh = this.makeMesh(
      this.trackGeo(buildFortniteAccentTrimGeometry()),
      this.matAccentGlow,
      false,
      false,
    );
    this.torsoGroup.add(accentTrimMesh);

    // Chunky Backpack on back (-Z) with toggle & spring bounce
    this.packPivot.position.set(0, 0.02, 0);
    this.packPivot.visible = this.customization.showBackpack;
    this.torsoGroup.add(this.packPivot);
    const packMesh = this.makeMesh(
      this.trackGeo(buildFortniteBackpackGeometry()),
      this.matPack,
      true,
      true,
      1.022,
    );
    this.packPivot.add(packMesh);

    const packBeaconGeo = this.trackGeo(new THREE.CapsuleGeometry(0.013, 0.105, 1, 5));
    packBeaconGeo.rotateZ(Math.PI / 2);
    packBeaconGeo.translate(0, 0.248, -0.228);
    const packBeacon = this.makeMesh(packBeaconGeo, this.matAccentGlow, false, false);
    this.packPivot.add(packBeacon);

    // 3. Neck & Larger Expressive Stylized Head (~0.262m tall)
    this.neckGroup.position.set(0, 0.325, 0);
    this.torsoGroup.add(this.neckGroup);

    const neckMesh = this.makeMesh(
      this.trackGeo(buildFortniteNeckGeometry()),
      this.matSkin,
      false,
      false,
    );
    this.neckGroup.add(neckMesh);

    this.headGroup.position.set(0, 0.08, 0);
    this.neckGroup.add(this.headGroup);

    const headMesh = this.makeMesh(
      this.trackGeo(buildFortniteHeadGeometry()),
      this.matSkin,
      true,
      true,
      1.021,
    );
    this.headGroup.add(headMesh);

    // Expressive Fortnite Face Group (+Z forward)
    this.headGroup.add(this.faceDetailGroup);

    const scleraGeo = this.trackGeo(new THREE.SphereGeometry(0.0225, 8, 6));
    scleraGeo.scale(1.1, 0.92, 0.56);

    const irisGeo = this.trackGeo(new THREE.SphereGeometry(0.0138, 8, 6));
    irisGeo.scale(1.0, 1.0, 0.45);

    const pupilGeo = this.trackGeo(new THREE.SphereGeometry(0.0074, 6, 5));
    pupilGeo.scale(1.0, 1.0, 0.42);

    const glintMainGeo = this.trackGeo(new THREE.SphereGeometry(0.004, 5, 4));
    const glintSubGeo = this.trackGeo(new THREE.SphereGeometry(0.0021, 4, 4));

    const leftSclera = new THREE.Mesh(scleraGeo, this.matSclera);
    leftSclera.position.set(-0.04, 0.123, 0.091);
    leftSclera.rotation.y = -0.18;

    const rightSclera = new THREE.Mesh(scleraGeo, this.matSclera);
    rightSclera.position.set(0.04, 0.123, 0.091);
    rightSclera.rotation.y = 0.18;

    this.leftIrisMesh = new THREE.Mesh(irisGeo, this.eyeGlowMat);
    this.leftIrisMesh.position.set(-0.039, 0.123, 0.1);

    this.rightIrisMesh = new THREE.Mesh(irisGeo, this.eyeGlowMat);
    this.rightIrisMesh.position.set(0.039, 0.123, 0.1);

    const leftPupil = new THREE.Mesh(pupilGeo, this.matPupil);
    leftPupil.position.set(-0.039, 0.123, 0.105);

    const rightPupil = new THREE.Mesh(pupilGeo, this.matPupil);
    rightPupil.position.set(0.039, 0.123, 0.105);

    const leftGlintMain = new THREE.Mesh(glintMainGeo, this.matSclera);
    leftGlintMain.position.set(-0.034, 0.129, 0.1085);
    const leftGlintSub = new THREE.Mesh(glintSubGeo, this.matSclera);
    leftGlintSub.position.set(-0.044, 0.118, 0.108);

    const rightGlintMain = new THREE.Mesh(glintMainGeo, this.matSclera);
    rightGlintMain.position.set(0.044, 0.129, 0.1085);
    const rightGlintSub = new THREE.Mesh(glintSubGeo, this.matSclera);
    rightGlintSub.position.set(0.034, 0.118, 0.108);

    // Eyelids for blinking & expressions
    const lidGeo = this.trackGeo(new THREE.SphereGeometry(0.024, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55));
    lidGeo.scale(1.12, 0.94, 0.62);

    this.leftUpperLid = new THREE.Mesh(lidGeo, this.matSkin);
    this.leftUpperLid.position.set(-0.04, 0.125, 0.092);
    this.leftUpperLid.rotation.y = -0.18;
    this.leftUpperLid.rotation.x = -0.98;

    this.rightUpperLid = new THREE.Mesh(lidGeo, this.matSkin);
    this.rightUpperLid.position.set(0.04, 0.125, 0.092);
    this.rightUpperLid.rotation.y = 0.18;
    this.rightUpperLid.rotation.x = -0.98;

    // Thick stylized eyebrows
    const browGeo = this.trackGeo(new THREE.CapsuleGeometry(0.0064, 0.028, 2, 5));
    browGeo.rotateZ(Math.PI / 2);

    this.leftBrowPivot.position.set(-0.04, 0.154, 0.101);
    const leftBrow = new THREE.Mesh(browGeo, this.matHair);
    leftBrow.rotation.y = -0.18;
    this.leftBrowPivot.add(leftBrow);

    this.rightBrowPivot.position.set(0.04, 0.154, 0.101);
    const rightBrow = new THREE.Mesh(browGeo, this.matHair);
    rightBrow.rotation.y = 0.18;
    this.rightBrowPivot.add(rightBrow);

    // Expressive Mouth (neutral/smile/smirk line + open mouth + happy grin tooth patch)
    const mouthLineGeo = this.trackGeo(new THREE.CapsuleGeometry(0.0046, 0.028, 2, 5));
    mouthLineGeo.rotateZ(Math.PI / 2);
    this.mouthClosedMesh = new THREE.Mesh(mouthLineGeo, this.matMouthLine);
    this.mouthClosedMesh.position.set(0, 0.06, 0.096);

    const mouthOpenGeo = this.trackGeo(new THREE.SphereGeometry(0.014, 7, 5));
    mouthOpenGeo.scale(1.28, 0.78, 0.45);
    this.mouthOpenMesh = new THREE.Mesh(mouthOpenGeo, this.matMouthDark);
    this.mouthOpenMesh.position.set(0, 0.059, 0.094);
    this.mouthOpenMesh.visible = false;

    const teethGeo = this.trackGeo(new THREE.CapsuleGeometry(0.0055, 0.024, 1, 4));
    teethGeo.rotateZ(Math.PI / 2);
    teethGeo.scale(1.0, 0.9, 0.4);
    this.mouthSmileTeeth = new THREE.Mesh(teethGeo, this.matSclera);
    this.mouthSmileTeeth.position.set(0, 0.061, 0.097);
    this.mouthSmileTeeth.visible = false;

    this.headGroup.add(
      leftSclera,
      rightSclera,
      this.leftIrisMesh,
      this.rightIrisMesh,
      leftPupil,
      rightPupil,
    );
    this.faceDetailGroup.add(
      leftGlintMain,
      leftGlintSub,
      rightGlintMain,
      rightGlintSub,
      this.leftUpperLid,
      this.rightUpperLid,
      this.leftBrowPivot,
      this.rightBrowPivot,
      this.mouthClosedMesh,
      this.mouthOpenMesh,
      this.mouthSmileTeeth,
    );

    // Head Accessories (Visor & Cap)
    this.visorMesh = this.makeMesh(
      this.trackGeo(buildFortniteVisorGeometry()),
      this.matVisor,
      false,
      true,
      1.024,
    );
    this.visorMesh.visible = this.customization.showVisor;
    this.headGroup.add(this.visorMesh);

    this.capMesh = this.makeMesh(
      this.trackGeo(buildFortniteCapGeometry()),
      this.matJacket,
      true,
      true,
      1.022,
    );
    this.capMesh.visible = this.customization.showCap;
    this.headGroup.add(this.capMesh);

    // Hair & Facial Hair
    this.headGroup.add(this.hairAnchorGroup);
    this.hairAnchorGroup.add(this.hairTailPivot);
    this.rebuildHairMeshes();
    this.rebuildFacialHairMesh();

    // 4. Arms (Broad Shoulders -> Elbow -> Wrist/Chunky Hand)
    const upperArmGeo = this.trackGeo(buildFortniteUpperArmGeometry());
    const forearmGeo = this.trackGeo(buildFortniteForearmGeometry());
    const cuffGeo = this.trackGeo(buildFortniteGloveCuffGeometry());
    const leftHandGeo = this.trackGeo(buildFortniteHandGeometry(false));
    const rightHandGeo = this.trackGeo(buildFortniteHandGeometry(true));

    this.buildArm(
      this.leftShoulderPivot,
      this.leftElbowPivot,
      this.leftWristPivot,
      -0.228,
      upperArmGeo,
      forearmGeo,
      cuffGeo,
      leftHandGeo,
    );
    this.buildArm(
      this.rightShoulderPivot,
      this.rightElbowPivot,
      this.rightWristPivot,
      0.228,
      upperArmGeo,
      forearmGeo,
      cuffGeo,
      rightHandGeo,
    );

    // Burnout glowing ember cracks (hidden unless Burnout is active)
    this.burnoutCrackMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff5a00,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const crackGeo = this.trackGeo(new THREE.BoxGeometry(0.024, 0.34, 0.024));
    const crackSpecs: [number, number, number, number, number, number][] = [
      [0, 0.14, 0.14, 0.2, 0, 0.42],
      [-0.08, 0.04, 0.14, 0.1, 0, -0.58],
      [0.09, -0.02, 0.135, -0.1, 0, 0.65],
      [0, 0.08, -0.145, -0.1, 0, -0.35],
      [-0.07, -0.08, -0.14, 0.1, 0, 0.5],
      [0.08, 0.14, -0.135, 0.0, 0, -0.62],
    ];
    for (let i = 0; i < crackSpecs.length; i++) {
      const [cx, cy, cz, rx, ry, rz] = crackSpecs[i];
      const crack = new THREE.Mesh(crackGeo, this.burnoutCrackMat);
      crack.position.set(cx, cy, cz);
      crack.rotation.set(rx, ry, rz);
      this.burnoutCracksGroup.add(crack);
    }
    this.burnoutCracksGroup.visible = false;
    this.torsoGroup.add(this.burnoutCracksGroup);

    // 5. Legs (Hip -> Knee + Pad -> Ankle/Big Chunky Boots)
    const thighGeo = this.trackGeo(buildFortniteThighGeometry());
    const calfGeo = this.trackGeo(buildFortniteCalfGeometry());
    const kneePadGeo = this.trackGeo(buildFortniteKneePadGeometry());
    const bootUpperGeo = this.trackGeo(buildFortniteBootUpperGeometry());
    const bootSoleGeo = this.trackGeo(buildFortniteBootSoleGeometry());

    this.leftKneePadMesh = this.makeMesh(kneePadGeo, this.matGlove, false, true, 1.024);
    this.rightKneePadMesh = this.makeMesh(kneePadGeo, this.matGlove, false, true, 1.024);
    this.leftKneePadMesh.visible = this.customization.showKneePads;
    this.rightKneePadMesh.visible = this.customization.showKneePads;

    this.buildLeg(
      this.leftHipPivot,
      this.leftKneePivot,
      this.leftAnklePivot,
      -0.1,
      thighGeo,
      calfGeo,
      this.leftKneePadMesh,
      bootUpperGeo,
      bootSoleGeo,
    );
    this.buildLeg(
      this.rightHipPivot,
      this.rightKneePivot,
      this.rightAnklePivot,
      0.1,
      thighGeo,
      calfGeo,
      this.rightKneePadMesh,
      bootUpperGeo,
      bootSoleGeo,
    );

    // 6. Contact Shadow
    const shadowTex = createContactShadowTexture();
    if (shadowTex) {
      this.textures.push(shadowTex);
    }
    this.contactShadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
      }),
    );
    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(0.98, 0.98));
    this.contactShadow = new THREE.Mesh(shadowGeo, this.contactShadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.set(0, 0.018, 0);
    this.root.add(this.contactShadow);

    // 7. Hand Anchors, Telekinesis Motes & Ability Auras
    this.leftHandAnchor.position.set(0, -0.072, 0.03);
    this.leftWristPivot.add(this.leftHandAnchor);

    this.leftHandAuraMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.leftHandAuraMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.115, 10, 8)),
      this.leftHandAuraMat,
    );
    this.leftHandAnchor.add(this.leftHandAuraMesh);

    this.rightHandAnchor.position.set(0, -0.072, 0.03);
    this.rightWristPivot.add(this.rightHandAnchor);

    this.handAuraMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.handAuraMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.115, 10, 8)),
      this.handAuraMat,
    );
    this.rightHandAnchor.add(this.handAuraMesh);

    // Floating Telekinesis Orbit Motes (pooled 6 spheres around right hand)
    this.tkMoteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const moteGeo = this.trackGeo(new THREE.SphereGeometry(0.022, 6, 4));
    this.tkOrbitGroup.visible = false;
    this.rightHandAnchor.add(this.tkOrbitGroup);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(moteGeo, this.tkMoteMat);
      this.tkOrbitGroup.add(m);
      this.tkMotes.push(m);
    }

    // Flight Aura + Sleek Wind Ribbons
    this.flightAuraMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.flightAuraMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.47, 12, 10)),
      this.flightAuraMat,
    );
    this.flightAuraMesh.scale.set(1.0, 1.85, 0.9);
    this.flightAuraMesh.position.set(0, 0.1, 0);
    this.bodyRig.add(this.flightAuraMesh);

    this.flightRibbonMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    );
    const ribbonGeo = this.trackGeo(new THREE.PlaneGeometry(0.06, 0.9, 1, 4));
    ribbonGeo.translate(0, -0.45, 0);
    ribbonGeo.rotateX(Math.PI / 2);
    const ribbonOffsets: [number, number, number][] = [
      [-0.25, 0.36, -0.06],
      [0.25, 0.36, -0.06],
      [-0.13, -0.6, -0.04],
      [0.13, -0.6, -0.04],
    ];
    this.flightRibbonGroup.visible = false;
    this.bodyRig.add(this.flightRibbonGroup);
    for (const [rx, ry, rz] of ribbonOffsets) {
      const m = new THREE.Mesh(ribbonGeo, this.flightRibbonMat);
      m.position.set(rx, ry, rz);
      this.flightRibbonGroup.add(m);
      this.flightRibbons.push(m);
    }

    // Electrical Force Cage + Crackling Body Arcs
    this.electricForceGroup.position.set(0, 0.12, 0);
    this.electricForceGroup.visible = false;
    this.bodyRig.add(this.electricForceGroup);

    this.electricShellMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.electricShellMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.64, 14, 10)),
      this.electricShellMat,
    );
    this.electricShellMesh.scale.set(1.05, 1.75, 1.0);
    this.electricForceGroup.add(this.electricShellMesh);

    this.electricCageMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0,
        wireframe: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.electricCageMesh = new THREE.Mesh(
      this.trackGeo(new THREE.IcosahedronGeometry(0.7, 1)),
      this.electricCageMat,
    );
    this.electricCageMesh.scale.set(1.05, 1.7, 1.05);
    this.electricForceGroup.add(this.electricCageMesh);

    this.electricRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const electricRingGeo = this.trackGeo(new THREE.TorusGeometry(0.7, 0.018, 5, 24));
    this.electricRing1 = new THREE.Mesh(electricRingGeo, this.electricRingMat);
    this.electricRing1.rotation.x = Math.PI / 2.6;
    this.electricRing2 = new THREE.Mesh(electricRingGeo, this.electricRingMat);
    this.electricRing2.rotation.x = -Math.PI / 2.6;
    this.electricRing2.rotation.y = Math.PI / 3;
    this.electricForceGroup.add(this.electricRing1, this.electricRing2);

    // 18 dynamic lightning segments snapping across torso & limbs (zero GC)
    this.electricArcPositions = new Float32Array(18 * 2 * 3);
    const arcGeo = this.trackGeo(new THREE.BufferGeometry());
    arcGeo.setAttribute('position', new THREE.BufferAttribute(this.electricArcPositions, 3));
    this.electricArcMat = this.trackMat(
      new THREE.LineBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.electricBodyArcs = new THREE.LineSegments(arcGeo, this.electricArcMat);
    this.electricForceGroup.add(this.electricBodyArcs);

    this.electricLight = new THREE.PointLight(0x7dd3fc, 0, 12, 2);
    this.electricLight.position.set(0, 0.25, 0.1);
    this.electricForceGroup.add(this.electricLight);

    this.applyQualityMode();
  }

  private makeMesh(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow: boolean,
    withOutline: boolean,
    outlineScale = 1.022,
  ): THREE.Mesh {
    this.baseTriangleCount += countGeometryTriangles(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    if (castShadow) {
      this.shadowCasterMeshes.push(mesh);
    }
    if (withOutline) {
      const outline = attachOutlineMesh(mesh, this.outlineMat, outlineScale);
      this.outlineMeshes.push(outline);
    }
    return mesh;
  }

  private buildArm(
    shoulderPivot: THREE.Group,
    elbowPivot: THREE.Group,
    wristPivot: THREE.Group,
    xOffset: number,
    upperArmGeo: THREE.BufferGeometry,
    forearmGeo: THREE.BufferGeometry,
    cuffGeo: THREE.BufferGeometry,
    handGeo: THREE.BufferGeometry,
  ): void {
    shoulderPivot.position.set(xOffset, 0.275, 0);
    this.torsoGroup.add(shoulderPivot);

    const upperArm = this.makeMesh(upperArmGeo, this.matJacket, true, true, 1.022);
    shoulderPivot.add(upperArm);

    elbowPivot.position.set(0, -0.245, 0);
    shoulderPivot.add(elbowPivot);

    const forearm = this.makeMesh(forearmGeo, this.matJacket, true, true, 1.022);
    elbowPivot.add(forearm);

    wristPivot.position.set(0, -0.225, 0);
    elbowPivot.add(wristPivot);

    const cuff = this.makeMesh(cuffGeo, this.matGlove, false, false);
    wristPivot.add(cuff);

    const hand = this.makeMesh(handGeo, this.matGlove, false, true, 1.026);
    wristPivot.add(hand);
  }

  private buildLeg(
    hipPivot: THREE.Group,
    kneePivot: THREE.Group,
    anklePivot: THREE.Group,
    xOffset: number,
    thighGeo: THREE.BufferGeometry,
    calfGeo: THREE.BufferGeometry,
    kneePadMesh: THREE.Mesh,
    bootUpperGeo: THREE.BufferGeometry,
    bootSoleGeo: THREE.BufferGeometry,
  ): void {
    hipPivot.position.set(xOffset, -0.01, 0);
    this.bodyRig.add(hipPivot);

    const thigh = this.makeMesh(thighGeo, this.matPants, true, true, 1.022);
    hipPivot.add(thigh);

    kneePivot.position.set(0, -0.4, 0);
    hipPivot.add(kneePivot);

    const calf = this.makeMesh(calfGeo, this.matPants, true, true, 1.022);
    kneePivot.add(calf);

    kneePivot.add(kneePadMesh);

    // Ankle at 0.88 - 0.01 - 0.40 - 0.37 = 0.10m world; sole bottom is -0.100m => flush at y = 0!
    anklePivot.position.set(0, -0.37, 0);
    kneePivot.add(anklePivot);

    const bootUpper = this.makeMesh(bootUpperGeo, this.matBoots, true, true, 1.022);
    anklePivot.add(bootUpper);

    const bootSole = this.makeMesh(bootSoleGeo, this.matBootSole, false, false);
    anklePivot.add(bootSole);
  }

  private disposeHairMeshes(): void {
    if (this.hairStaticMesh) {
      this.hairAnchorGroup.remove(this.hairStaticMesh);
      this.removeOutlineFromList(this.hairStaticMesh);
      this.hairStaticMesh = null;
    }
    if (this.hairTailMesh) {
      this.hairTailPivot.remove(this.hairTailMesh);
      this.removeOutlineFromList(this.hairTailMesh);
      this.hairTailMesh = null;
    }
    this.hairStaticGeo?.dispose();
    this.hairStaticGeo = null;
    this.hairTailGeo?.dispose();
    this.hairTailGeo = null;
  }

  private disposeFacialHairMesh(): void {
    if (this.facialHairMesh) {
      this.headGroup.remove(this.facialHairMesh);
      this.removeOutlineFromList(this.facialHairMesh);
      this.facialHairMesh = null;
    }
    this.facialHairGeo?.dispose();
    this.facialHairGeo = null;
  }

  private removeOutlineFromList(parentMesh: THREE.Mesh): void {
    for (let i = this.outlineMeshes.length - 1; i >= 0; i--) {
      if (this.outlineMeshes[i].parent === parentMesh) {
        this.outlineMeshes.splice(i, 1);
      }
    }
    for (let i = this.shadowCasterMeshes.length - 1; i >= 0; i--) {
      if (this.shadowCasterMeshes[i] === parentMesh) {
        this.shadowCasterMeshes.splice(i, 1);
      }
    }
  }

  private rebuildHairMeshes(): void {
    this.disposeHairMeshes();

    const built = buildFortniteHairGeometries(this.customization.hairStyle);
    this.hairStaticGeo = built.staticGeometry;

    this.hairStaticMesh = new THREE.Mesh(this.hairStaticGeo, this.matHair);
    this.hairStaticMesh.visible = this.customization.hairStyle !== 'bald';
    this.hairStaticMesh.castShadow =
      this.characterQuality !== 'low' && this.customization.hairStyle !== 'bald';
    this.hairStaticMesh.receiveShadow = true;
    this.shadowCasterMeshes.push(this.hairStaticMesh);
    const staticOutline = attachOutlineMesh(this.hairStaticMesh, this.outlineMat, 1.023);
    staticOutline.visible = this.characterQuality !== 'low';
    this.outlineMeshes.push(staticOutline);
    this.hairAnchorGroup.add(this.hairStaticMesh);

    this.hairTailPivot.position.set(
      built.tailPivotOffset[0],
      built.tailPivotOffset[1],
      built.tailPivotOffset[2],
    );
    this.hairTailPivot.rotation.set(0, 0, 0);

    if (built.tailGeometry) {
      this.hairTailGeo = built.tailGeometry;
      this.hairTailMesh = new THREE.Mesh(this.hairTailGeo, this.matHair);
      this.hairTailMesh.castShadow = this.characterQuality !== 'low';
      this.hairTailMesh.receiveShadow = true;
      this.shadowCasterMeshes.push(this.hairTailMesh);
      const tailOutline = attachOutlineMesh(this.hairTailMesh, this.outlineMat, 1.024);
      tailOutline.visible = this.characterQuality !== 'low';
      this.outlineMeshes.push(tailOutline);
      this.hairTailPivot.add(this.hairTailMesh);
    }
  }

  private rebuildFacialHairMesh(): void {
    this.disposeFacialHairMesh();

    const geo = buildFortniteFacialHairGeometry(this.customization.facialHair);
    if (!geo) return;

    this.facialHairGeo = geo;
    this.facialHairMesh = new THREE.Mesh(geo, this.matHair);
    this.facialHairMesh.castShadow = false;
    this.facialHairMesh.receiveShadow = true;
    const outline = attachOutlineMesh(this.facialHairMesh, this.outlineMat, 1.022);
    outline.visible = this.characterQuality !== 'low';
    this.outlineMeshes.push(outline);
    this.headGroup.add(this.facialHairMesh);
  }

  public getTriangleEstimate(): number {
    let tris = this.baseTriangleCount;
    if (this.hairStaticGeo && this.customization.hairStyle !== 'bald') {
      tris += countGeometryTriangles(this.hairStaticGeo);
    }
    if (this.hairTailGeo) {
      tris += countGeometryTriangles(this.hairTailGeo);
    }
    if (this.facialHairGeo) {
      tris += countGeometryTriangles(this.facialHairGeo);
    }
    return tris;
  }

  public getCustomization(): PlayerCustomization {
    return { ...this.customization };
  }

  public setCustomization(next: PlayerCustomization): void {
    const hairChanged = next.hairStyle !== this.customization.hairStyle;
    const facialHairChanged = next.facialHair !== this.customization.facialHair;
    this.customization = { ...DEFAULT_PLAYER_CUSTOMIZATION, ...next };

    this.matSkin.color.setHex(this.customization.skinColor);
    this.matHair.color.setHex(this.customization.hairColor);
    this.matJacket.color.setHex(this.customization.jacketColor);
    this.matShirt.color.setHex(this.customization.shirtColor);
    this.matPants.color.setHex(this.customization.pantsColor);
    this.matBoots.color.setHex(this.customization.bootColor);

    this.packPivot.visible = this.customization.showBackpack;
    this.leftKneePadMesh.visible = this.customization.showKneePads;
    this.rightKneePadMesh.visible = this.customization.showKneePads;
    this.visorMesh.visible = this.customization.showVisor;
    this.capMesh.visible = this.customization.showCap;

    if (this.customization.accentColor !== 'ability') {
      _activeAccentColor.setHex(this.customization.accentColor);
      this.matAccentGlow.color.copy(_activeAccentColor);
      this.matAccentGlow.emissive.copy(_activeAccentColor);
      this.eyeGlowMat.color.copy(_activeAccentColor);
    }

    if (hairChanged) {
      this.rebuildHairMeshes();
    }
    if (facialHairChanged) {
      this.rebuildFacialHairMesh();
    }

    this.expressionSmileTimer = 1.4;
    if (this.ashAmount > 0) {
      this.setAshState(this.ashAmount);
    }
  }

  public setCustomDivePose(pitchX: number | null, lieFlat = false): void {
    this.divePitchOverride = pitchX;
    this.lieFlatPose = lieFlat;
  }

  private sungazeEyeState: 'normal' | 'charging' | 'firing' | 'daybreak_flash' | 'overheat' = 'normal';
  private sungazeEyeIntensity = 0;

  public setSungazeEyeState(
    state: 'normal' | 'charging' | 'firing' | 'daybreak_flash' | 'overheat',
    intensity = 0,
  ): void {
    this.sungazeEyeState = state;
    this.sungazeEyeIntensity = THREE.MathUtils.clamp(intensity, 0, 1);
  }

  public getEyeWorldPositions(outLeft: THREE.Vector3, outRight: THREE.Vector3): boolean {
    this.root.updateMatrixWorld(true);
    if (this.leftIrisMesh && this.rightIrisMesh) {
      this.leftIrisMesh.getWorldPosition(outLeft);
      this.rightIrisMesh.getWorldPosition(outRight);
      return true;
    }
    outLeft.copy(this.root.position).add(new THREE.Vector3(-0.08, 1.56, 0.14));
    outRight.copy(this.root.position).add(new THREE.Vector3(0.08, 1.56, 0.14));
    return false;
  }

  public setAshState(amount: number): void {
    const a = THREE.MathUtils.clamp(amount, 0, 1);
    if (Math.abs(a - this.ashAmount) < 0.005) return;
    this.ashAmount = a;
    const ashGray = 0x525864;
    const ashGlow = 0x3b3f47;
    const lerpHex = (baseHex: number, targetHex: number, outColor: THREE.Color) => {
      outColor.setHex(baseHex);
      _tmpAshTarget.setHex(targetHex);
      outColor.lerp(_tmpAshTarget, a);
    };
    lerpHex(this.customization.skinColor, ashGray, this.matSkin.color);
    lerpHex(this.customization.hairColor, ashGray, this.matHair.color);
    lerpHex(this.customization.jacketColor, ashGray, this.matJacket.color);
    lerpHex(this.customization.shirtColor, ashGray, this.matShirt.color);
    lerpHex(this.customization.pantsColor, ashGray, this.matPants.color);
    lerpHex(this.customization.bootColor, ashGray, this.matBoots.color);
    if (a > 0.02) {
      this.matAccentGlow.color.lerp(_tmpAshTarget.setHex(ashGlow), a);
      this.matAccentGlow.emissive.lerp(_tmpAshTarget.setHex(0xff5500), Math.max(0, a - 0.5) * 0.4);
    }
  }

  public setBurnoutState(active: boolean, elapsedSec = 0): void {
    this.burnoutActive = active;
    this.burnoutCracksGroup.visible = active;
    if (active) {
      const pulse = 0.62 + 0.34 * Math.sin(elapsedSec * 5.2);
      this.burnoutCrackMat.opacity = pulse;
      this.burnoutCrackMat.color.setHex(pulse > 0.8 ? 0xffaa33 : 0xff4500);
    }
  }

  public playEmote(emote: EmoteId): void {
    this.activeEmote = emote;
    this.emoteElapsed = 0;
    this.emoteDuration = EMOTE_DURATIONS[emote];
  }

  public stopEmote(): void {
    this.activeEmote = null;
    this.emoteElapsed = 0;
    this.emoteDuration = 0;
  }

  public getActiveEmote(): EmoteId | null {
    return this.activeEmote;
  }

  public setCharacterQuality(level: CharacterQualityLevel): void {
    if (this.characterQuality === level) return;
    this.characterQuality = level;
    this.applyQualityMode();
  }

  private applyQualityMode(): void {
    const isLow = this.characterQuality === 'low';
    const isHigh = this.characterQuality === 'high';

    for (let i = 0; i < this.outlineMeshes.length; i++) {
      this.outlineMeshes[i].visible = !isLow;
    }
    for (let i = 0; i < this.shadowCasterMeshes.length; i++) {
      this.shadowCasterMeshes[i].castShadow = !isLow;
    }

    this.faceDetailGroup.visible = !isLow;
    if (!isHigh) {
      this.hairSpringPitch = 0;
      this.hairSpringVel = 0;
      this.hemSpringPitch = 0;
      this.hemSpringVel = 0;
      this.hairTailPivot.rotation.set(0, 0, 0);
      this.jacketHemPivot.rotation.set(0, 0, 0);
      this.packPivot.position.y = 0.02;
    }
  }

  public getRightHandWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    return this.rightHandAnchor.getWorldPosition(out);
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private updateFacialExpression(
    dt: number,
    expression: CharacterExpression,
    abilityGlowBoost: number,
    isChannelingTk: boolean,
  ): void {
    if (this.characterQuality === 'low') {
      return;
    }

    // Periodic blinking every ~2.7 - 4.7 seconds
    if (!this.isBlinking) {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.isBlinking = true;
        this.blinkProgress = 0;
        this.blinkTimer = 2.7 + (Math.sin(this.idleTime * 13.7) * 0.5 + 0.5) * 2.0;
      }
    }

    let blinkAmount = 0;
    if (this.isBlinking) {
      this.blinkProgress += dt / 0.14;
      if (this.blinkProgress >= 1) {
        this.isBlinking = false;
        this.blinkProgress = 0;
      } else {
        blinkAmount = Math.sin(this.blinkProgress * Math.PI);
      }
    }

    let targetLidOpen = -0.98;
    let targetBrowY = 0.154;
    let targetBrowTiltL = 0;
    let targetBrowTiltR = 0;
    let mouthScaleX = 1.0;
    let mouthScaleY = 1.0;
    let mouthRotZ = 0;
    let openMouth = false;
    let showHappyTeeth = false;

    switch (expression) {
      case 'happy':
        targetLidOpen = -0.78;
        targetBrowY = 0.16;
        targetBrowTiltL = 0.14;
        targetBrowTiltR = -0.14;
        mouthScaleX = 1.38;
        mouthScaleY = 1.32;
        showHappyTeeth = true;
        break;
      case 'determined':
        targetLidOpen = -0.7;
        targetBrowY = 0.149;
        targetBrowTiltL = -0.22;
        targetBrowTiltR = 0.22;
        mouthScaleX = 1.08;
        mouthScaleY = 1.05;
        mouthRotZ = 0.12;
        break;
      case 'angry':
        targetLidOpen = -0.66;
        targetBrowY = 0.146;
        targetBrowTiltL = -0.34;
        targetBrowTiltR = 0.34;
        mouthScaleX = 0.92;
        mouthScaleY = 0.85;
        break;
      case 'scared':
        targetLidOpen = -1.16;
        targetBrowY = 0.164;
        targetBrowTiltL = 0.28;
        targetBrowTiltR = -0.28;
        openMouth = true;
        break;
      case 'surprised':
        targetLidOpen = -1.2;
        targetBrowY = 0.168;
        targetBrowTiltL = 0.12;
        targetBrowTiltR = -0.12;
        openMouth = true;
        break;
      case 'neutral':
      default:
        break;
    }

    const lidClosedRot = 0.08;
    const lidRot = THREE.MathUtils.lerp(targetLidOpen, lidClosedRot, blinkAmount);
    this.leftUpperLid.rotation.x = THREE.MathUtils.damp(this.leftUpperLid.rotation.x, lidRot, 26, dt);
    this.rightUpperLid.rotation.x = THREE.MathUtils.damp(this.rightUpperLid.rotation.x, lidRot, 26, dt);

    this.leftBrowPivot.position.y = THREE.MathUtils.damp(this.leftBrowPivot.position.y, targetBrowY, 16, dt);
    this.rightBrowPivot.position.y = THREE.MathUtils.damp(this.rightBrowPivot.position.y, targetBrowY, 16, dt);
    this.leftBrowPivot.rotation.z = THREE.MathUtils.damp(this.leftBrowPivot.rotation.z, targetBrowTiltL, 16, dt);
    this.rightBrowPivot.rotation.z = THREE.MathUtils.damp(this.rightBrowPivot.rotation.z, targetBrowTiltR, 16, dt);

    this.mouthClosedMesh.visible = !openMouth && !showHappyTeeth;
    this.mouthSmileTeeth.visible = showHappyTeeth;
    this.mouthOpenMesh.visible = openMouth;
    if (this.mouthClosedMesh.visible) {
      this.mouthClosedMesh.scale.set(mouthScaleX, mouthScaleY, 1);
      this.mouthClosedMesh.rotation.z = mouthRotZ;
    } else if (openMouth) {
      const openScale = expression === 'surprised' ? 1.15 : 0.94;
      this.mouthOpenMesh.scale.setScalar(openScale);
    }

    const sgBoost =
      this.sungazeEyeState === 'daybreak_flash'
        ? 0.55
        : this.sungazeEyeState === 'firing'
          ? 0.32
          : this.sungazeEyeState === 'charging'
            ? 0.12 + this.sungazeEyeIntensity * 0.28
            : 0;
    const eyeScale = 1 + abilityGlowBoost * 0.18 + (isChannelingTk ? 0.12 : 0) + sgBoost;
    this.leftIrisMesh.scale.setScalar(eyeScale);
    this.rightIrisMesh.scale.setScalar(eyeScale);
  }

  private updateSecondaryMotion(
    dt: number,
    horizontalSpeed: number,
    verticalVelocity: number,
    isFlying: boolean,
  ): void {
    if (this.characterQuality === 'low') return;

    const accelH = (horizontalSpeed - this.prevHorizSpeed) / Math.max(dt, 0.008);
    this.prevHorizSpeed = horizontalSpeed;

    const curYaw = this.root.rotation.y;
    let yawDelta = curYaw - this.prevRootYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    this.prevRootYaw = curYaw;
    const turnRate = yawDelta / Math.max(dt, 0.008);

    // Hair tail / braids / long hair spring physics (active on Medium and High)
    const flutter = isFlying
      ? Math.sin(this.idleTime * 20) * 0.18
      : Math.sin(this.idleTime * 8.5) * 0.045 * Math.min(1, horizontalSpeed / 6);
    const targetHairPitch = THREE.MathUtils.clamp(
      0.06 +
        horizontalSpeed * 0.036 +
        accelH * 0.009 -
        verticalVelocity * 0.038 +
        flutter,
      -0.35,
      1.2,
    );
    const hairForce = (targetHairPitch - this.hairSpringPitch) * 78;
    this.hairSpringVel = (this.hairSpringVel + hairForce * dt) * Math.exp(-9.5 * dt);
    this.hairSpringPitch += this.hairSpringVel * dt;
    this.hairTailPivot.rotation.x = THREE.MathUtils.clamp(this.hairSpringPitch, -0.45, 1.28);
    this.hairTailPivot.rotation.z = THREE.MathUtils.damp(
      this.hairTailPivot.rotation.z,
      THREE.MathUtils.clamp(-turnRate * 0.065, -0.38, 0.38),
      10,
      dt,
    );

    // Jacket hem tail spring
    const targetHemPitch = THREE.MathUtils.clamp(
      0.04 + horizontalSpeed * 0.028 - verticalVelocity * 0.028 + flutter * 0.55,
      -0.12,
      0.78,
    );
    const hemForce = (targetHemPitch - this.hemSpringPitch) * 65;
    this.hemSpringVel = (this.hemSpringVel + hemForce * dt) * Math.exp(-10 * dt);
    this.hemSpringPitch += this.hemSpringVel * dt;
    this.jacketHemPivot.rotation.x = THREE.MathUtils.clamp(this.hemSpringPitch, -0.15, 0.8);

    if (this.characterQuality === 'high') {
      const targetPackY = THREE.MathUtils.clamp(-verticalVelocity * 0.003, -0.024, 0.026);
      const packForce = (targetPackY - this.packBounce) * 90;
      this.packBounceVel = (this.packBounceVel + packForce * dt) * Math.exp(-11 * dt);
      this.packBounce += this.packBounceVel * dt;
      this.packPivot.position.y = 0.02 + this.packBounce;
    }
  }

  private updateLightningBodyArcs(lightningForce: number): void {
    if (lightningForce <= 0.04) return;
    const arr = this.electricArcPositions;
    const t = this.idleTime * 28;
    // 6 multi-segment arcs crackling across shoulders, torso, and arms
    for (let a = 0; a < 6; a++) {
      const seed = Math.floor(t + a * 3.7);
      const side = a % 2 === 0 ? -1 : 1;
      const sx = side * (0.14 + Math.sin(seed * 1.9) * 0.09);
      const sy = 0.42 - (a % 3) * 0.24;
      const sz = Math.cos(seed * 2.3) * 0.14;

      const mx = sx * 1.15 + Math.sin(seed * 5.1) * 0.12;
      const my = sy - 0.12 + Math.cos(seed * 4.3) * 0.06;
      const mz = sz + Math.sin(seed * 3.1) * 0.12;

      const ex = side * (0.1 + Math.cos(seed * 7.2) * 0.12);
      const ey = sy - 0.28;
      const ez = Math.sin(seed * 6.4) * 0.14;

      const idx = a * 18;
      // seg 1: start -> mid
      arr[idx] = sx;
      arr[idx + 1] = sy;
      arr[idx + 2] = sz;
      arr[idx + 3] = mx;
      arr[idx + 4] = my;
      arr[idx + 5] = mz;
      // seg 2: mid -> end
      arr[idx + 6] = mx;
      arr[idx + 7] = my;
      arr[idx + 8] = mz;
      arr[idx + 9] = ex;
      arr[idx + 10] = ey;
      arr[idx + 11] = ez;
      // seg 3: extra cross-spark
      arr[idx + 12] = mx;
      arr[idx + 13] = my;
      arr[idx + 14] = mz;
      arr[idx + 15] = mx * 0.7;
      arr[idx + 16] = my + 0.09;
      arr[idx + 17] = mz + 0.08;
    }
    this.electricBodyArcs.geometry.attributes.position.needsUpdate = true;
  }

  private applyEmotePose(dt: number, emote: EmoteId, t: number): void {
    this.bodyRig.rotation.x = THREE.MathUtils.damp(this.bodyRig.rotation.x, 0, 14, dt);
    this.neckGroup.rotation.set(0, 0, 0);

    if (emote === 'wave') {
      const wave = Math.sin(t * 10.5);
      this.bodyRig.position.y = THREE.MathUtils.damp(this.bodyRig.position.y, 0.89 + Math.sin(t * 3.5) * 0.015, 14, dt);
      this.bodyRig.rotation.z = THREE.MathUtils.damp(this.bodyRig.rotation.z, 0.04, 12, dt);
      this.spineGroup.rotation.set(0.03, 0.18, -0.05);
      this.torsoGroup.rotation.set(-0.04, 0.24, -0.06);
      this.headGroup.rotation.set(-0.06, -0.15, 0.08);

      // Right arm raised high waving
      this.rightShoulderPivot.rotation.set(-2.45, 0, 0.42 + wave * 0.24);
      this.rightElbowPivot.rotation.set(-0.35 + wave * 0.18, 0, 0);
      this.rightWristPivot.rotation.set(0, 0, wave * 0.25);

      // Left arm relaxed on hip
      this.leftShoulderPivot.rotation.set(0.1, 0, -0.35);
      this.leftElbowPivot.rotation.set(-0.85, 0, 0);
      this.leftWristPivot.rotation.set(0, 0, 0);

      this.leftHipPivot.rotation.x = -0.04;
      this.rightHipPivot.rotation.x = 0.04;
      this.leftKneePivot.rotation.x = 0.06;
      this.rightKneePivot.rotation.x = 0.04;
      this.leftAnklePivot.rotation.x = -0.02;
      this.rightAnklePivot.rotation.x = -0.02;
      return;
    }

    if (emote === 'dance') {
      const beat = t * 7.2;
      const bounce = Math.abs(Math.sin(beat));
      const sway = Math.sin(beat * 0.5);
      const pop = Math.sin(beat);

      this.bodyRig.position.y = 0.83 + bounce * 0.075;
      this.bodyRig.rotation.z = sway * 0.08;
      this.spineGroup.rotation.set(0.06 + bounce * 0.05, sway * 0.22, -sway * 0.07);
      this.torsoGroup.rotation.set(0.05, -sway * 0.28, sway * 0.1);
      this.headGroup.rotation.set(Math.sin(beat) * 0.1, sway * 0.16, -sway * 0.1);

      this.leftShoulderPivot.rotation.set(-0.7 + pop * 0.48, 0, -0.45 - bounce * 0.25);
      this.leftElbowPivot.rotation.set(-1.15 - pop * 0.25, 0, 0);
      this.rightShoulderPivot.rotation.set(-0.7 - pop * 0.48, 0, 0.45 + bounce * 0.25);
      this.rightElbowPivot.rotation.set(-1.15 + pop * 0.25, 0, 0);
      this.leftWristPivot.rotation.set(0, 0, 0);
      this.rightWristPivot.rotation.set(0, 0, 0);

      this.leftHipPivot.rotation.x = -0.18 + sway * 0.22;
      this.rightHipPivot.rotation.x = -0.18 - sway * 0.22;
      this.leftKneePivot.rotation.x = 0.34 - sway * 0.2;
      this.rightKneePivot.rotation.x = 0.34 + sway * 0.2;
      this.leftAnklePivot.rotation.x = -0.14;
      this.rightAnklePivot.rotation.x = -0.14;
      return;
    }

    if (emote === 'victory') {
      const intro = Math.min(1, t / 0.45);
      const pulse = Math.sin(Math.max(0, t - 0.45) * 6.0) * 0.06;
      const leapY = t < 0.45 ? Math.sin(intro * Math.PI) * 0.22 : 0.02 + pulse * 0.2;

      this.bodyRig.position.y = 0.88 + leapY;
      this.bodyRig.rotation.z = 0;
      this.spineGroup.rotation.set(-0.08 * intro, 0, 0);
      this.torsoGroup.rotation.set(-0.1 * intro, 0, 0);
      this.headGroup.rotation.set(-0.14 * intro, 0, 0);

      // Twin triumphant V-pose fists raised overhead
      this.leftShoulderPivot.rotation.set(-2.65 * intro, 0, -0.48 * intro + pulse);
      this.leftElbowPivot.rotation.set(-0.42 * intro, 0, 0);
      this.rightShoulderPivot.rotation.set(-2.65 * intro, 0, 0.48 * intro - pulse);
      this.rightElbowPivot.rotation.set(-0.42 * intro, 0, 0);
      this.leftWristPivot.rotation.set(0, 0, 0);
      this.rightWristPivot.rotation.set(0, 0, 0);

      this.leftHipPivot.rotation.x = -0.06;
      this.rightHipPivot.rotation.x = 0.08;
      this.leftKneePivot.rotation.x = 0.1;
      this.rightKneePivot.rotation.x = 0.05;
      this.leftAnklePivot.rotation.x = -0.04;
      this.rightAnklePivot.rotation.x = -0.04;
      return;
    }

    // 'taunt' - confident "bring it on" beckon + hands-on-hips swagger
    const beckon = Math.sin(t * 9.0);
    this.bodyRig.position.y = THREE.MathUtils.damp(this.bodyRig.position.y, 0.87, 14, dt);
    this.bodyRig.rotation.z = THREE.MathUtils.damp(this.bodyRig.rotation.z, -0.05, 12, dt);
    this.spineGroup.rotation.set(0.05, -0.22, 0.04);
    this.torsoGroup.rotation.set(0.06, -0.24, 0.05);
    this.headGroup.rotation.set(-0.04, 0.34, -0.1);

    this.leftShoulderPivot.rotation.set(0.18, 0, -0.46);
    this.leftElbowPivot.rotation.set(-1.18, 0, 0);
    this.leftWristPivot.rotation.set(0, 0, 0);

    this.rightShoulderPivot.rotation.set(-1.15, 0, 0.16);
    this.rightElbowPivot.rotation.set(-0.55 - Math.max(0, beckon) * 0.55, 0, 0);
    this.rightWristPivot.rotation.set(beckon * 0.35, 0, 0);

    this.leftHipPivot.rotation.x = -0.08;
    this.rightHipPivot.rotation.x = 0.12;
    this.leftKneePivot.rotation.x = 0.14;
    this.rightKneePivot.rotation.x = 0.06;
    this.leftAnklePivot.rotation.x = -0.06;
    this.rightAnklePivot.rotation.x = -0.06;
  }

  public updateAnimation(
    delta: number,
    horizontalSpeed: number,
    sprintSpeed: number,
    isGrounded: boolean,
    verticalVelocity: number,
    heightAboveGround: number,
    abilityAnim?: AbilityAnimationState,
  ): void {
    const dt = Math.min(delta, 0.05);
    this.idleTime += dt;
    if (this.expressionSmileTimer > 0) {
      this.expressionSmileTimer = Math.max(0, this.expressionSmileTimer - dt);
    }

    // Soft landing cushion compression & jump rise stretch
    if (!this.wasGrounded && isGrounded) {
      this.landingCompression = 0.15;
    }
    this.wasGrounded = isGrounded;
    this.landingCompression = THREE.MathUtils.damp(this.landingCompression, 0, 14, dt);

    const targetStretch = !isGrounded && verticalVelocity > 2.5 ? 0.045 : 0;
    this.airRiseStretch = THREE.MathUtils.damp(this.airRiseStretch, targetStretch, 12, dt);
    const squashFactor = THREE.MathUtils.clamp(this.landingCompression * 0.45, 0, 0.08);
    this.bodyRig.scale.set(
      1 + squashFactor - this.airRiseStretch * 0.4,
      1 - squashFactor + this.airRiseStretch,
      1 + squashFactor - this.airRiseStretch * 0.4,
    );

    const curDmgFlash = abilityAnim?.damageFlash ?? 0;
    if (curDmgFlash > this.prevDamageFlash + 0.12) {
      this.hitRecoilTimer = 0.34;
    }
    this.prevDamageFlash = curDmgFlash;
    if (this.hitRecoilTimer > 0) {
      this.hitRecoilTimer = Math.max(0, this.hitRecoilTimer - dt);
    }

    const speedRatio = Math.min(1, horizontalSpeed / Math.max(sprintSpeed, 0.1));
    const isMoving = horizontalSpeed > 0.25;
    const isCrouching =
      (abilityAnim?.isCrouching ?? false) && isGrounded && !(abilityAnim?.isFlying ?? false);

    // Contact shadow
    const heightFade = THREE.MathUtils.clamp(1 - heightAboveGround / 6.0, 0.08, 1);
    this.contactShadowMat.opacity = 0.6 * heightFade;
    const shadowScale = 1 + Math.min(heightAboveGround * 0.18, 0.85);
    this.contactShadow.scale.setScalar(shadowScale);
    this.contactShadow.position.y = Math.max(0.016, -heightAboveGround + 0.016);

    // Ability reactive visuals
    const isFlying = abilityAnim?.isFlying ?? false;
    const isFastFlight = abilityAnim?.isFastFlight ?? false;
    const isChannelingTk = abilityAnim?.isChannelingTelekinesis ?? false;
    const lightningTimer = abilityAnim?.lightningCastTimer ?? 0;
    const isLightningSelected = abilityAnim?.isLightningSelected ?? false;
    const fireTimer = abilityAnim?.fireCastTimer ?? 0;
    const isFireSelected = abilityAnim?.isFireSelected ?? false;
    const lightningForce = Math.max(
      abilityAnim?.lightningForceLevel ?? 0,
      isLightningSelected ? 0.38 : 0,
    );
    const meleeTimer = abilityAnim?.meleeAnimTimer ?? 0;

    // Cancel active emote smoothly on movement, flight, airborne, combat, or ability use
    if (
      this.activeEmote &&
      (isMoving ||
        isFlying ||
        !isGrounded ||
        isCrouching ||
        isChannelingTk ||
        lightningTimer > 0 ||
        fireTimer > 0 ||
        meleeTimer > 0 ||
        abilityAnim?.isGuarding)
    ) {
      this.stopEmote();
    } else if (this.activeEmote) {
      this.emoteElapsed += dt;
      if (this.emoteElapsed >= this.emoteDuration) {
        this.stopEmote();
      }
    }

    const selectedAbility: AbilityId =
      abilityAnim?.selectedAbility ??
      (isLightningSelected
        ? 'lightning'
        : isFireSelected
          ? 'fire'
          : isFlying
            ? 'flight'
            : 'telekinesis');

    let accentTargetHex =
      this.customization.accentColor === 'ability'
        ? ABILITY_ACCENT_HEX[selectedAbility]
        : this.customization.accentColor;
    if (this.customization.accentColor === 'ability' && isFlying && isFastFlight) {
      accentTargetHex = 0x38bdf8;
    }
    _targetAccentColor.setHex(accentTargetHex);
    _activeAccentColor.lerp(_targetAccentColor, 1 - Math.exp(-10 * dt));

    const abilityPowerGlow = Math.max(
      isFlying ? (isFastFlight ? 0.95 : 0.55) : 0,
      isChannelingTk ? 0.95 : 0,
      lightningTimer > 0 ? 1.0 : lightningForce,
      fireTimer > 0 ? 1.0 : isFireSelected ? 0.6 : 0,
    );

    this.matAccentGlow.color.copy(_activeAccentColor);
    this.matAccentGlow.emissive.copy(_activeAccentColor);
    let chestBoost = abilityPowerGlow * 1.25;
    if (this.sungazeEyeState === 'daybreak_flash') {
      this.eyeGlowMat.color.setHex(0xffffff);
      chestBoost = Math.max(chestBoost, 3.2);
      this.matAccentGlow.emissive.setHex(0xfff7d6);
    } else if (this.sungazeEyeState === 'charging') {
      const t = this.sungazeEyeIntensity;
      this.eyeGlowMat.color.setRGB(
        1.0,
        THREE.MathUtils.lerp(0.55, 0.97, t),
        THREE.MathUtils.lerp(0.1, 0.86, t),
      );
      chestBoost = Math.max(chestBoost, 1.0 + t * 1.8);
      if (t > 0.35) {
        this.matAccentGlow.emissive.setHex(0xffd27d);
      }
    } else if (this.sungazeEyeState === 'firing') {
      this.eyeGlowMat.color.setHex(0xfff3c4);
      chestBoost = Math.max(chestBoost, 1.45);
    } else if (this.sungazeEyeState === 'overheat') {
      this.eyeGlowMat.color.setHex(0x7c2d12);
    } else {
      // Ember-orange eyes normally (canon Sungaze idle look)
      this.eyeGlowMat.color.setHex(0xff6b1a);
    }
    this.matAccentGlow.emissiveIntensity = 0.52 + chestBoost;

    // Flight Aura + Wind Ribbons
    const targetFlightAura = isFlying ? (isFastFlight ? 0.22 : 0.1) : 0;
    this.flightAuraMat.opacity = THREE.MathUtils.damp(
      this.flightAuraMat.opacity,
      targetFlightAura,
      10,
      dt,
    );
    this.flightAuraMat.color.setHex(isFastFlight ? 0x38bdf8 : 0xf59e0b);

    const showRibbons = isFlying && horizontalSpeed > 3.5 && this.characterQuality !== 'low';
    const targetRibbonOp = showRibbons
      ? THREE.MathUtils.clamp((horizontalSpeed - 3.5) / 14, 0.12, 0.48)
      : 0;
    this.flightRibbonMat.opacity = THREE.MathUtils.damp(
      this.flightRibbonMat.opacity,
      targetRibbonOp,
      12,
      dt,
    );
    this.flightRibbonMat.color.setHex(isFastFlight ? 0x7dd3fc : 0xe0f2fe);
    this.flightRibbonGroup.visible = this.flightRibbonMat.opacity > 0.015;
    if (this.flightRibbonGroup.visible) {
      const stretch = 0.7 + Math.min(1.6, horizontalSpeed / 14);
      for (let i = 0; i < this.flightRibbons.length; i++) {
        const rib = this.flightRibbons[i];
        rib.scale.set(1, 1, stretch + Math.sin(this.idleTime * 18 + i * 1.6) * 0.18);
      }
    }

    // Electrical Force Cage + Crackling Body Arcs
    if (lightningForce > 0.02) {
      this.electricForceGroup.visible = true;
      const flicker = 0.85 + Math.sin(this.idleTime * 42) * 0.15;
      const surgeScale =
        0.95 + lightningForce * 0.22 + Math.sin(this.idleTime * 28) * 0.04;
      this.electricForceGroup.scale.setScalar(surgeScale);

      this.electricShellMat.opacity = (0.07 + lightningForce * 0.16) * flicker;
      this.electricCageMat.opacity = (0.14 + lightningForce * 0.42) * flicker;
      this.electricRingMat.opacity = (0.24 + lightningForce * 0.56) * flicker;
      this.electricArcMat.opacity = Math.min(0.95, (0.35 + lightningForce * 0.75) * flicker);
      this.updateLightningBodyArcs(lightningForce);

      this.electricCageMesh.rotation.y += dt * (1.8 + lightningForce * 6.5);
      this.electricCageMesh.rotation.z = Math.sin(this.idleTime * 11) * 0.18;
      this.electricRing1.rotation.z += dt * (3.2 + lightningForce * 8.0);
      this.electricRing2.rotation.z -= dt * (2.6 + lightningForce * 7.2);
      this.electricRing1.rotation.y += dt * 1.4;
      this.electricLight.intensity = (0.8 + lightningForce * 4.2) * flicker;
    } else {
      this.electricShellMat.opacity = THREE.MathUtils.damp(this.electricShellMat.opacity, 0, 12, dt);
      this.electricCageMat.opacity = THREE.MathUtils.damp(this.electricCageMat.opacity, 0, 12, dt);
      this.electricRingMat.opacity = THREE.MathUtils.damp(this.electricRingMat.opacity, 0, 12, dt);
      this.electricArcMat.opacity = THREE.MathUtils.damp(this.electricArcMat.opacity, 0, 16, dt);
      this.electricLight.intensity = THREE.MathUtils.damp(this.electricLight.intensity, 0, 12, dt);
      if (this.electricCageMat.opacity < 0.01) {
        this.electricForceGroup.visible = false;
      }
    }

    // Hand Auras & Telekinesis Orbit Motes
    const tkOrbitActive = isChannelingTk || selectedAbility === 'telekinesis';
    if (tkOrbitActive && this.characterQuality !== 'low') {
      this.tkOrbitGroup.visible = true;
      const targetOp = isChannelingTk ? 0.92 : 0.42;
      this.tkMoteMat.opacity = THREE.MathUtils.damp(this.tkMoteMat.opacity, targetOp, 14, dt);
      const orbitR = isChannelingTk ? 0.16 : 0.11;
      const speed = isChannelingTk ? 5.2 : 2.4;
      for (let i = 0; i < this.tkMotes.length; i++) {
        const ang = this.idleTime * speed + i * (Math.PI / 3);
        const tilt = Math.sin(this.idleTime * 3.1 + i) * 0.06;
        this.tkMotes[i].position.set(
          Math.cos(ang) * orbitR,
          tilt,
          Math.sin(ang) * orbitR,
        );
      }
    } else {
      this.tkMoteMat.opacity = THREE.MathUtils.damp(this.tkMoteMat.opacity, 0, 14, dt);
      if (this.tkMoteMat.opacity < 0.02) {
        this.tkOrbitGroup.visible = false;
      }
    }

    if (this.fistGlowLevel > 0.02) {
      this.handAuraMat.color.setHex(this.fistGlowColorHex);
      this.leftHandAuraMat.color.setHex(0xffaa22);
      const op = Math.min(0.98, 0.35 + this.fistGlowLevel * 0.65);
      this.handAuraMat.opacity = op;
      this.leftHandAuraMat.opacity = op * 0.85;
      const pulse = 1.05 + this.fistGlowLevel * 0.9 + Math.sin(this.idleTime * 34) * 0.22;
      this.handAuraMesh.scale.setScalar(pulse);
      this.leftHandAuraMesh.scale.setScalar(pulse * 0.9);
    } else if (lightningTimer > 0 || lightningForce > 0.02) {
      _handGlowColor.setHex(0x7dd3fc);
      this.handAuraMat.color.copy(_handGlowColor);
      this.leftHandAuraMat.color.copy(_handGlowColor);
      const handOp = Math.min(0.92, Math.max(lightningTimer * 3.8, lightningForce * 0.65));
      this.handAuraMat.opacity = handOp;
      this.leftHandAuraMat.opacity = handOp * 0.85;
      const pulse = 1.05 + Math.sin(this.idleTime * 36) * 0.25 + lightningForce * 0.35;
      this.handAuraMesh.scale.setScalar(pulse);
      this.leftHandAuraMesh.scale.setScalar(pulse * 0.9);
    } else if (fireTimer > 0 || isFireSelected) {
      this.handAuraMat.color.setHex(0xf97316);
      this.leftHandAuraMat.color.setHex(0xfbbf24);
      const handOp = Math.min(0.95, Math.max(fireTimer * 3.6, isFireSelected ? 0.55 : 0));
      this.handAuraMat.opacity = handOp;
      this.leftHandAuraMat.opacity = handOp * 0.72;
      const pulse = 1.1 + Math.sin(this.idleTime * 28) * 0.28 + (fireTimer > 0 ? 0.45 : 0);
      this.handAuraMesh.scale.setScalar(pulse);
      this.leftHandAuraMesh.scale.setScalar(pulse * 0.88);
    } else if (isChannelingTk) {
      this.handAuraMat.color.setHex(0x38bdf8);
      this.handAuraMat.opacity = 0.72;
      this.handAuraMesh.scale.setScalar(1.0 + Math.sin(this.idleTime * 10) * 0.16);
      this.leftHandAuraMat.opacity = THREE.MathUtils.damp(this.leftHandAuraMat.opacity, 0, 14, dt);
    } else {
      this.handAuraMat.opacity = THREE.MathUtils.damp(this.handAuraMat.opacity, 0, 14, dt);
      this.leftHandAuraMat.opacity = THREE.MathUtils.damp(this.leftHandAuraMat.opacity, 0, 14, dt);
    }

    // Determine Facial Expression (6 expressions including 'determined')
    let expression: CharacterExpression = abilityAnim?.forcedExpression ?? 'neutral';
    if (!abilityAnim?.forcedExpression) {
      if (this.activeEmote === 'wave' || this.activeEmote === 'dance') {
        expression = 'happy';
      } else if (this.activeEmote === 'victory' || this.activeEmote === 'taunt') {
        expression = 'determined';
      } else if (this.hitRecoilTimer > 0.16) {
        expression = 'scared';
      } else if (!isGrounded && !isFlying && verticalVelocity < -13) {
        expression = 'surprised';
      } else if (meleeTimer > 0 || fireTimer > 0) {
        expression = 'angry';
      } else if (
        lightningTimer > 0 ||
        abilityAnim?.isGuarding ||
        isChannelingTk ||
        speedRatio > 0.65
      ) {
        expression = 'determined';
      } else if (this.expressionSmileTimer > 0 || (isFlying && isFastFlight)) {
        expression = 'happy';
      }
    }
    this.updateFacialExpression(dt, expression, abilityPowerGlow, isChannelingTk);
    this.updateSecondaryMotion(dt, horizontalSpeed, verticalVelocity, isFlying);

    // Execute active Emote choreography if active
    if (this.activeEmote) {
      this.applyEmotePose(dt, this.activeEmote, this.emoteElapsed);
      return;
    }

    const rawLookYaw = abilityAnim?.lookYawOffset ?? 0;
    const rawLookPitch = abilityAnim?.lookPitch ?? 0;
    const targetHeadYaw = isFlying ? 0 : THREE.MathUtils.clamp(rawLookYaw, -0.72, 0.72);
    const targetNeckYaw = targetHeadYaw * 0.35;
    const targetFinalHeadYaw = targetHeadYaw * 0.65;
    const targetHeadPitch = isFlying ? 0 : THREE.MathUtils.clamp(rawLookPitch, -0.35, 0.38);

    const hitWave =
      this.hitRecoilTimer > 0 ? Math.sin((this.hitRecoilTimer / 0.34) * Math.PI) : 0;
    const hitPitchBack = -hitWave * 0.28;
    const hitRoll = hitWave * 0.14;

    if (isFlying) {
      const flySpeedNorm = THREE.MathUtils.clamp(horizontalSpeed / 22, 0, 1);
      const climbSlope = abilityAnim?.flightPitchSlope ?? 0;
      const bankRoll = abilityAnim?.flightBankRoll ?? 0;
      const basePitch =
        flySpeedNorm > 0.12 ? THREE.MathUtils.lerp(0.18, 1.04, flySpeedNorm) : 0.06;
      const forwardPitch = THREE.MathUtils.clamp(
        basePitch - climbSlope * 0.68,
        -0.42,
        1.38,
      );
      const hoverBob = Math.sin(this.idleTime * 2.8) * 0.045 * (1 - flySpeedNorm);

      this.bodyRig.position.y = THREE.MathUtils.damp(this.bodyRig.position.y, 0.9 + hoverBob, 10, dt);
      this.bodyRig.rotation.x = THREE.MathUtils.damp(this.bodyRig.rotation.x, forwardPitch, 9, dt);
      this.bodyRig.rotation.z = THREE.MathUtils.damp(this.bodyRig.rotation.z, hitRoll + bankRoll, 11, dt);

      this.spineGroup.rotation.x = THREE.MathUtils.damp(this.spineGroup.rotation.x, 0.02 + hitPitchBack * 0.4, 10, dt);
      this.spineGroup.rotation.y = THREE.MathUtils.damp(this.spineGroup.rotation.y, 0, 10, dt);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 0.03 + hitPitchBack * 0.6, 10, dt);
      this.torsoGroup.rotation.y = THREE.MathUtils.damp(this.torsoGroup.rotation.y, 0, 10, dt);

      this.neckGroup.rotation.set(
        THREE.MathUtils.damp(this.neckGroup.rotation.x, -forwardPitch * 0.25, 10, dt),
        THREE.MathUtils.damp(this.neckGroup.rotation.y, 0, 10, dt),
        0,
      );
      this.headGroup.rotation.set(
        THREE.MathUtils.damp(this.headGroup.rotation.x, -forwardPitch * 0.48, 10, dt),
        THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 10, dt),
        0,
      );

      this.leftHipPivot.rotation.x = THREE.MathUtils.damp(this.leftHipPivot.rotation.x, 0.16 + flySpeedNorm * 0.1, 10, dt);
      this.rightHipPivot.rotation.x = THREE.MathUtils.damp(this.rightHipPivot.rotation.x, 0.06 + flySpeedNorm * 0.1, 10, dt);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, 0.22 * (1 - flySpeedNorm * 0.7), 10, dt);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, 0.14 * (1 - flySpeedNorm * 0.7), 10, dt);
      this.leftAnklePivot.rotation.x = THREE.MathUtils.damp(this.leftAnklePivot.rotation.x, 0.35 * flySpeedNorm, 10, dt);
      this.rightAnklePivot.rotation.x = THREE.MathUtils.damp(this.rightAnklePivot.rotation.x, 0.35 * flySpeedNorm, 10, dt);

      this.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.x, 0.45 * flySpeedNorm - 0.1, 10, dt);
      this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, -0.26 + flySpeedNorm * 0.1, 10, dt);
      this.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.leftElbowPivot.rotation.x, -0.15, 10, dt);
      this.leftWristPivot.rotation.x = THREE.MathUtils.damp(this.leftWristPivot.rotation.x, 0.18 * flySpeedNorm, 10, dt);

      if (isChannelingTk || lightningTimer > 0 || fireTimer > 0) {
        this.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.x, -1.45 - forwardPitch * 0.5, 16, dt);
        this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, 0.08, 14, dt);
        this.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.rightElbowPivot.rotation.x, -0.08, 16, dt);
        this.rightWristPivot.rotation.x = THREE.MathUtils.damp(this.rightWristPivot.rotation.x, -0.12, 16, dt);
      } else {
        this.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.x, 0.45 * flySpeedNorm - 0.1, 10, dt);
        this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, 0.26 - flySpeedNorm * 0.1, 10, dt);
        this.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.rightElbowPivot.rotation.x, -0.15, 10, dt);
        this.rightWristPivot.rotation.x = THREE.MathUtils.damp(this.rightWristPivot.rotation.x, 0.18 * flySpeedNorm, 10, dt);
      }
      return;
    }

    if (this.lieFlatPose) {
      this.bodyRig.position.y = 0.24;
      this.bodyRig.rotation.x = Math.PI * 0.48;
      this.bodyRig.rotation.z = 0;
      this.spineGroup.rotation.set(0.05, 0, 0);
      this.torsoGroup.rotation.set(0.06, 0, 0);
      this.neckGroup.rotation.set(0.1, 0, 0);
      this.headGroup.rotation.set(0.08, 0.25, 0);
      this.leftShoulderPivot.rotation.set(0.18, 0, -0.58);
      this.rightShoulderPivot.rotation.set(-0.22, 0, 0.72);
      this.leftElbowPivot.rotation.set(-0.28, 0, 0);
      this.rightElbowPivot.rotation.set(-0.42, 0, 0);
      this.leftHipPivot.rotation.x = 0.06;
      this.rightHipPivot.rotation.x = -0.08;
      this.leftKneePivot.rotation.x = 0.14;
      this.rightKneePivot.rotation.x = 0.24;
      return;
    }

    if (this.divePitchOverride !== null) {
      const dp = this.divePitchOverride;
      this.bodyRig.position.y = 0.9;
      this.bodyRig.rotation.x = THREE.MathUtils.damp(this.bodyRig.rotation.x, dp, 12, dt);
      this.bodyRig.rotation.z = THREE.MathUtils.damp(this.bodyRig.rotation.z, 0, 12, dt);
      this.spineGroup.rotation.set(-0.08, 0, 0);
      this.torsoGroup.rotation.set(-0.1, 0, 0);
      this.neckGroup.rotation.set(-0.35, 0, 0);
      this.headGroup.rotation.set(-0.42, 0, 0);
      this.leftShoulderPivot.rotation.set(0.32, 0, -0.32);
      this.rightShoulderPivot.rotation.set(0.32, 0, 0.32);
      this.leftElbowPivot.rotation.set(-0.18, 0, 0);
      this.rightElbowPivot.rotation.set(-0.18, 0, 0);
      this.leftHipPivot.rotation.x = 0.08;
      this.rightHipPivot.rotation.x = 0.04;
      this.leftKneePivot.rotation.x = 0.12;
      this.rightKneePivot.rotation.x = 0.12;
      return;
    }

    this.bodyRig.rotation.x = THREE.MathUtils.damp(this.bodyRig.rotation.x, 0, 12, dt);
    this.bodyRig.rotation.z = THREE.MathUtils.damp(this.bodyRig.rotation.z, hitRoll, 14, dt);
    this.neckGroup.rotation.y = THREE.MathUtils.damp(this.neckGroup.rotation.y, targetNeckYaw, 10, dt);
    this.neckGroup.rotation.x = THREE.MathUtils.damp(this.neckGroup.rotation.x, targetHeadPitch * 0.35, 10, dt);
    this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, targetFinalHeadYaw, 10, dt);
    this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, targetHeadPitch * 0.65, 10, dt);
    this.headGroup.rotation.z = THREE.MathUtils.damp(this.headGroup.rotation.z, 0, 10, dt);

    if (!isGrounded) {
      const riseFactor = THREE.MathUtils.clamp(verticalVelocity / 9, -1, 1);
      const targetTorsoPitch = 0.08 - riseFactor * 0.08;
      this.spineGroup.rotation.x = THREE.MathUtils.damp(this.spineGroup.rotation.x, targetTorsoPitch * 0.4 + hitPitchBack * 0.4, 10, dt);
      this.spineGroup.rotation.y = THREE.MathUtils.damp(this.spineGroup.rotation.y, 0, 10, dt);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, targetTorsoPitch * 0.6 + hitPitchBack * 0.6, 10, dt);
      this.torsoGroup.rotation.y = THREE.MathUtils.damp(this.torsoGroup.rotation.y, 0, 10, dt);
      this.bodyRig.position.y = THREE.MathUtils.damp(this.bodyRig.position.y, 0.89, 10, dt);

      this.leftHipPivot.rotation.x = THREE.MathUtils.damp(this.leftHipPivot.rotation.x, -0.45, 10, dt);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, 0.78, 10, dt);
      this.leftAnklePivot.rotation.x = THREE.MathUtils.damp(this.leftAnklePivot.rotation.x, 0.15, 10, dt);
      this.rightHipPivot.rotation.x = THREE.MathUtils.damp(this.rightHipPivot.rotation.x, 0.25, 10, dt);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, 0.35, 10, dt);
      this.rightAnklePivot.rotation.x = THREE.MathUtils.damp(this.rightAnklePivot.rotation.x, 0.22, 10, dt);

      this.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.x, -0.46, 10, dt);
      this.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.x, -0.46, 10, dt);
      this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, -0.28, 10, dt);
      this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, 0.28, 10, dt);
      this.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.leftElbowPivot.rotation.x, -0.35, 10, dt);
      this.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.rightElbowPivot.rotation.x, -0.35, 10, dt);
      this.leftWristPivot.rotation.x = THREE.MathUtils.damp(this.leftWristPivot.rotation.x, 0, 10, dt);
      this.rightWristPivot.rotation.x = THREE.MathUtils.damp(this.rightWristPivot.rotation.x, 0, 10, dt);
      return;
    }

    if (isCrouching) {
      if (isMoving) {
        this.stridePhase += dt * 7.2;
      }
      const s = isMoving ? Math.sin(this.stridePhase) : 0;
      const c = isMoving ? Math.cos(this.stridePhase) : 0;

      this.bodyRig.position.y = THREE.MathUtils.damp(
        this.bodyRig.position.y,
        0.62 + (isMoving ? Math.abs(c) * 0.018 : Math.sin(this.idleTime * 2.2) * 0.006),
        14,
        dt,
      );
      this.spineGroup.rotation.x = THREE.MathUtils.damp(this.spineGroup.rotation.x, 0.22 + hitPitchBack * 0.4, 12, dt);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 0.24 + hitPitchBack * 0.6, 12, dt);
      this.spineGroup.rotation.y = THREE.MathUtils.damp(this.spineGroup.rotation.y, s * 0.08, 12, dt);
      this.torsoGroup.rotation.y = THREE.MathUtils.damp(this.torsoGroup.rotation.y, s * 0.08, 12, dt);

      this.leftHipPivot.rotation.x = THREE.MathUtils.damp(this.leftHipPivot.rotation.x, -0.92 + s * 0.34, 14, dt);
      this.rightHipPivot.rotation.x = THREE.MathUtils.damp(this.rightHipPivot.rotation.x, -0.86 - s * 0.34, 14, dt);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, 1.48 - s * 0.22, 14, dt);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, 1.42 + s * 0.22, 14, dt);
      this.leftAnklePivot.rotation.x = THREE.MathUtils.damp(this.leftAnklePivot.rotation.x, -0.45, 14, dt);
      this.rightAnklePivot.rotation.x = THREE.MathUtils.damp(this.rightAnklePivot.rotation.x, -0.45, 14, dt);

      this.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.x, -0.25 - s * 0.2, 12, dt);
      this.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.x, -0.25 + s * 0.2, 12, dt);
      this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, -0.16, 12, dt);
      this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, 0.16, 12, dt);
      this.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.leftElbowPivot.rotation.x, -0.78, 12, dt);
      this.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.rightElbowPivot.rotation.x, -0.78, 12, dt);
    } else if (isMoving) {
      // Snappy bouncy Fortnite Walk -> Jog -> Sprint cycle
      const freq = THREE.MathUtils.lerp(7.8, 12.8, speedRatio);
      this.stridePhase += dt * freq;

      const legSwing = THREE.MathUtils.lerp(0.5, 0.94, speedRatio);
      const armSwing = THREE.MathUtils.lerp(0.46, 1.0, speedRatio);
      const bobAmp = THREE.MathUtils.lerp(0.028, 0.062, speedRatio);

      const s = Math.sin(this.stridePhase);
      const c = Math.cos(this.stridePhase);

      this.leftHipPivot.rotation.x = s * legSwing;
      this.rightHipPivot.rotation.x = -s * legSwing;

      this.leftKneePivot.rotation.x = Math.max(0, -c) * (0.68 + speedRatio * 0.52) + 0.05;
      this.rightKneePivot.rotation.x = Math.max(0, c) * (0.68 + speedRatio * 0.52) + 0.05;

      this.leftAnklePivot.rotation.x = THREE.MathUtils.clamp(-s * 0.26 - Math.max(0, -c) * 0.22, -0.38, 0.38);
      this.rightAnklePivot.rotation.x = THREE.MathUtils.clamp(s * 0.26 - Math.max(0, c) * 0.22, -0.38, 0.38);

      this.leftShoulderPivot.rotation.x = -s * armSwing;
      this.rightShoulderPivot.rotation.x = s * armSwing;
      this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, -0.14, 12, dt);
      this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, 0.14, 12, dt);
      this.leftElbowPivot.rotation.x = -(0.34 + speedRatio * 0.72);
      this.rightElbowPivot.rotation.x = -(0.34 + speedRatio * 0.72);
      this.leftWristPivot.rotation.set(0.06, 0, 0);
      this.rightWristPivot.rotation.set(0.06, 0, 0);

      const lean = 0.06 + speedRatio * 0.24;
      this.spineGroup.rotation.x = THREE.MathUtils.damp(this.spineGroup.rotation.x, lean * 0.45 + hitPitchBack * 0.4, 12, dt);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, lean * 0.55 + hitPitchBack * 0.6, 12, dt);
      this.spineGroup.rotation.y = s * (0.05 + speedRatio * 0.05);
      this.torsoGroup.rotation.y = s * (0.06 + speedRatio * 0.06);

      this.bodyRig.position.y = 0.88 + Math.abs(c) * bobAmp - this.landingCompression;
    } else {
      // Heroic bouncy idle posture
      const breathe = Math.sin(this.idleTime * 2.2);
      const shift = Math.sin(this.idleTime * 0.9) * 0.018;
      const landKnee = this.landingCompression * 2.6;
      this.bodyRig.position.y = 0.88 + breathe * 0.01 - this.landingCompression;
      this.spineGroup.rotation.x = THREE.MathUtils.damp(this.spineGroup.rotation.x, 0.015 + hitPitchBack * 0.4, 10, dt);
      this.spineGroup.rotation.y = THREE.MathUtils.damp(this.spineGroup.rotation.y, shift, 8, dt);
      this.spineGroup.rotation.z = THREE.MathUtils.damp(this.spineGroup.rotation.z, 0, 10, dt);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 0.014 + breathe * 0.014 + hitPitchBack * 0.6, 10, dt);
      this.torsoGroup.rotation.y = THREE.MathUtils.damp(this.torsoGroup.rotation.y, -shift, 8, dt);
      this.torsoGroup.rotation.z = THREE.MathUtils.damp(this.torsoGroup.rotation.z, 0, 10, dt);

      this.leftHipPivot.rotation.x = THREE.MathUtils.damp(this.leftHipPivot.rotation.x, -0.03 - landKnee * 0.4, 12, dt);
      this.rightHipPivot.rotation.x = THREE.MathUtils.damp(this.rightHipPivot.rotation.x, 0.03 - landKnee * 0.4, 12, dt);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, 0.06 + landKnee, 12, dt);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, 0.04 + landKnee, 12, dt);
      this.leftAnklePivot.rotation.x = THREE.MathUtils.damp(this.leftAnklePivot.rotation.x, -0.03 - landKnee * 0.4, 12, dt);
      this.rightAnklePivot.rotation.x = THREE.MathUtils.damp(this.rightAnklePivot.rotation.x, -0.03 - landKnee * 0.4, 12, dt);

      this.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.x, breathe * 0.035, 10, dt);
      this.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.x, -breathe * 0.035, 10, dt);
      this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, -0.14, 10, dt);
      this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, 0.14, 10, dt);
      this.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.leftElbowPivot.rotation.x, -0.18, 10, dt);
      this.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.rightElbowPivot.rotation.x, -0.18, 10, dt);
      this.leftWristPivot.rotation.set(0, 0, 0);
      this.rightWristPivot.rotation.set(0, 0, 0);
    }

    if (isChannelingTk || lightningTimer > 0 || fireTimer > 0) {
      this.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(
        this.rightShoulderPivot.rotation.x,
        lightningTimer > 0 || fireTimer > 0 ? -1.52 : -1.35,
        18,
        dt,
      );
      this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, 0.08, 16, dt);
      this.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.rightElbowPivot.rotation.x, -0.1, 18, dt);
      this.rightWristPivot.rotation.x = THREE.MathUtils.damp(this.rightWristPivot.rotation.x, -0.18, 18, dt);
    }

    if (abilityAnim?.isGuarding) {
      this.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.x, -1.15, 20, dt);
      this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, 0.34, 20, dt);
      this.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.leftElbowPivot.rotation.x, -1.12, 20, dt);
      this.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.x, -1.1, 20, dt);
      this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, -0.34, 20, dt);
      this.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.rightElbowPivot.rotation.x, -1.12, 20, dt);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 0.14, 16, dt);
    }

    if (meleeTimer > 0) {
      const progress = Math.max(0, Math.min(1, 1 - meleeTimer / 0.28));
      const swing = Math.sin(progress * Math.PI);
      const useLeft = (abilityAnim?.meleeCombo ?? 0) % 2 === 1;
      if (useLeft) {
        this.leftShoulderPivot.rotation.x = -1.75 * swing - 0.2;
        this.leftElbowPivot.rotation.x = -0.15;
        this.torsoGroup.rotation.y = -0.45 * swing;
        this.spineGroup.rotation.y = -0.22 * swing;
      } else {
        this.rightShoulderPivot.rotation.x = -1.8 * swing - 0.2;
        this.rightElbowPivot.rotation.x = -0.15;
        this.torsoGroup.rotation.y = 0.45 * swing;
        this.spineGroup.rotation.y = 0.22 * swing;
      }
      this.torsoGroup.rotation.x = 0.22 * swing;
    }
  }

  public setFistGlow(level: number, colorHex = 0xff6a00): void {
    this.fistGlowLevel = Math.max(0, Math.min(1, level));
    this.fistGlowColorHex = colorHex;
  }

  public dispose(): void {
    this.disposeHairMeshes();
    this.disposeFacialHairMesh();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
