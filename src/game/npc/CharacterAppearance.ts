import { RegionId } from '../types';

export type BodyGender = 'male' | 'female';
export type BodyType =
  | 'slim'
  | 'average'
  | 'athletic'
  | 'broad'
  | 'curvy'
  | 'tall'
  | 'short'
  | 'elderly'
  | 'child';
export type FaceStructure = 'oval' | 'square' | 'heart' | 'long' | 'round';
export type FacialHairStyle = 'none' | 'stubble' | 'beard' | 'goatee';
export type HairStyle =
  | 'shortCrop'
  | 'sidePart'
  | 'slickBack'
  | 'buzz'
  | 'curlyAfro'
  | 'bobCut'
  | 'longWavy'
  | 'ponytail'
  | 'bun'
  | 'undercut';

export type ClothingCategory =
  | 'casual'
  | 'office'
  | 'smartCasual'
  | 'sportswear'
  | 'streetwear'
  | 'formal';

export type LowerGarmentType = 'pants' | 'shorts' | 'skirt' | 'dress' | 'dressPants';
export type FootwearType = 'sneakers' | 'dressShoes' | 'boots' | 'loafers' | 'heels';
export type AccessoryType =
  | 'glasses'
  | 'sunglasses'
  | 'watch'
  | 'backpack'
  | 'messengerBag'
  | 'cap'
  | 'beanie'
  | 'scarf'
  | 'earrings';

export interface HumanoidAppearance {
  // Core identity & body variation
  gender?: BodyGender;
  bodyType?: BodyType;
  faceShape?: FaceStructure;
  facialHair?: FacialHairStyle;
  hairStyle?: HairStyle;
  clothingCategory?: ClothingCategory;
  lowerGarment?: LowerGarmentType;
  footwear?: FootwearType;
  accessories?: AccessoryType[];
  signature?: string;

  // Colors
  skinColor: number;
  shirtColor: number;
  jacketColor: number;
  pantsColor: number;
  hairColor: number;
  shoeColor?: number;
  accentColor?: number;
  accessoryColor?: number;
  eyeColor?: number;
  lipColor?: number;

  // Proportions
  scaleX?: number;
  scaleY?: number;
  scaleZ?: number;
  shoulderScale?: number;
  hipScale?: number;
  waistScale?: number;
  headScale?: number;
  postureSlouch?: number;

  // Outfit / Tactical state & 2030 Cyber traits
  hasOuterLayer?: boolean;
  hasHood?: boolean;
  hasTieOrNeckline?: boolean;
  armorStyle?: 'civilian' | 'standard' | 'heavy' | 'elite';
  hasPhone?: boolean;
  hasArVisor?: boolean;
  hasNeonTrim?: boolean;
  hasCyberArm?: boolean;
  cyberArmColor?: number;
  techBadge?: boolean;
  mindControlled?: boolean;
}

export interface NpcAppearanceOptions {
  role?: 'walker' | 'talker' | 'sitter' | 'phone' | 'commuter';
  walkSpeed?: number;
  regionId?: RegionId;
  avoidSignatures?: Set<string>;
}

const SKIN_PALETTE = [
  0xf6d5be, // Fair warm
  0xefc5a7, // Light peach
  0xe3b18c, // Light-medium olive
  0xd49c76, // Tan warm
  0xc3845a, // Golden brown
  0x9e6440, // Rich caramel
  0x7a492e, // Deep umber
  0x573320, // Espresso
];

const HAIR_PALETTE_NATURAL = [
  0x141210, // Jet black
  0x241c17, // Dark espresso
  0x3d281a, // Chestnut brown
  0x664026, // Warm brown
  0x8a5829, // Auburn / golden brown
  0xc49a52, // Honey blonde
  0xd9ba7c, // Platinum wheat
  0x702418, // Copper red
  0x6c727a, // Silver / salt-pepper
];

const HAIR_PALETTE_ELDERLY = [
  0xd1d5db, // Silver white
  0x9ca3af, // Ash grey
  0x6c727a, // Salt & pepper
  0xe5e7eb, // Warm white
];

const HAIR_PALETTE_DYED = [
  0x00b4d8, // Cyber cyan streak
  0x7c3aed, // Electric violet
  0xe61c38, // KILLA crimson
  0x0f766e, // Deep teal
  0xff2ec4, // Neon magenta
];

const EYE_PALETTE = [0x2a1d15, 0x3f2c1c, 0x294b63, 0x3b593f, 0x4b5563];

const MALE_HAIRSTYLES: HairStyle[] = [
  'shortCrop',
  'sidePart',
  'slickBack',
  'buzz',
  'curlyAfro',
  'undercut',
];

const FEMALE_HAIRSTYLES: HairStyle[] = [
  'bobCut',
  'longWavy',
  'ponytail',
  'bun',
  'curlyAfro',
  'sidePart',
];

const CLOTHING_CATEGORIES: ClothingCategory[] = [
  'casual',
  'office',
  'smartCasual',
  'sportswear',
  'streetwear',
  'formal',
];

interface OutfitTemplate {
  topColors: number[];
  innerColors: number[];
  bottomColors: number[];
  shoeColors: number[];
  accentColors: number[];
  footwear: FootwearType[];
  lowerGarmentsMale: LowerGarmentType[];
  lowerGarmentsFemale: LowerGarmentType[];
  hasOuterChance: number;
  hasHoodChance: number;
  tieChance: number;
  accessories: AccessoryType[];
}

const OUTFIT_TEMPLATES: Record<ClothingCategory, OutfitTemplate> = {
  casual: {
    topColors: [0x1c314e, 0x24344d, 0x0f5f73, 0x4c2f6e, 0x7a283b, 0x334155, 0xcbd5e1],
    innerColors: [0xeef4fc, 0xe0f7ff, 0xf3e8ff, 0xe2e8f0, 0x13223b],
    bottomColors: [0x13223b, 0x1e293b, 0x27303f, 0x334155, 0x0f172a],
    shoeColors: [0xeef4fc, 0x171e29, 0x00b4d8, 0x1e3a5f],
    accentColors: [0x00f0ff, 0xff7b00, 0xe61c38, 0x4ade80],
    footwear: ['sneakers', 'loafers', 'boots'],
    lowerGarmentsMale: ['pants', 'shorts'],
    lowerGarmentsFemale: ['pants', 'skirt', 'dress', 'shorts'],
    hasOuterChance: 0.62,
    hasHoodChance: 0.0,
    tieChance: 0.0,
    accessories: ['backpack', 'glasses', 'sunglasses', 'watch', 'cap', 'earrings'],
  },
  office: {
    topColors: [0x0b1526, 0x13223b, 0x1e293b, 0xdce4f0, 0x29253a],
    innerColors: [0xf8fafc, 0xe0f2fe, 0xf1f5f9, 0x171e29],
    bottomColors: [0x0f172a, 0x18202c, 0x232730, 0x13223b],
    shoeColors: [0x111318, 0x1e293b, 0x222630],
    accentColors: [0xe61c38, 0x00f0ff, 0x2563ff, 0x9d4edd],
    footwear: ['dressShoes', 'loafers', 'heels'],
    lowerGarmentsMale: ['dressPants'],
    lowerGarmentsFemale: ['dressPants', 'skirt'],
    hasOuterChance: 0.92,
    hasHoodChance: 0.0,
    tieChance: 0.74,
    accessories: ['messengerBag', 'glasses', 'sunglasses', 'watch', 'earrings'],
  },
  smartCasual: {
    topColors: [0x1b2e4b, 0x2b3648, 0x0d5466, 0x452759, 0x3b4554, 0xd6dee8],
    innerColors: [0xf8fafc, 0xe0f7ff, 0xe2e8f0, 0x13223b],
    bottomColors: [0x13223b, 0x1f2937, 0x27272a, 0x2f3b4d],
    shoeColors: [0x171e29, 0x334155, 0xeef4fc],
    accentColors: [0x00b4d8, 0xe61c38, 0x9d4edd, 0x2563ff],
    footwear: ['loafers', 'dressShoes', 'sneakers', 'boots'],
    lowerGarmentsMale: ['pants', 'dressPants'],
    lowerGarmentsFemale: ['pants', 'skirt', 'dress', 'dressPants'],
    hasOuterChance: 0.8,
    hasHoodChance: 0.0,
    tieChance: 0.14,
    accessories: ['glasses', 'sunglasses', 'watch', 'scarf', 'messengerBag', 'earrings'],
  },
  sportswear: {
    topColors: [0x0096c7, 0xe61c38, 0x059669, 0xff7b00, 0x13223b, 0x6d28d9],
    innerColors: [0xf8fafc, 0x0b1526, 0xe0f7ff],
    bottomColors: [0x0b1526, 0x171e29, 0x1e293b, 0x27303f],
    shoeColors: [0xeef4fc, 0x00f0ff, 0xff7b00, 0x4ade80],
    accentColors: [0x00f0ff, 0x4ade80, 0xff2ec4, 0xff7b00],
    footwear: ['sneakers'],
    lowerGarmentsMale: ['pants', 'shorts'],
    lowerGarmentsFemale: ['pants', 'shorts'],
    hasOuterChance: 0.65,
    hasHoodChance: 0.3,
    tieChance: 0.0,
    accessories: ['cap', 'watch', 'sunglasses', 'backpack'],
  },
  streetwear: {
    topColors: [0x111827, 0x13223b, 0x3b1768, 0x7f1d32, 0x0c4a6e, 0x1f2937, 0xeef4fc],
    innerColors: [0xf8fafc, 0x0b1526, 0xe0f7ff, 0x27272a],
    bottomColors: [0x0b1526, 0x171e29, 0x18181b, 0x1e293b, 0x2e2a3b],
    shoeColors: [0xeef4fc, 0x111827, 0xe61c38, 0x00b4d8],
    accentColors: [0x00f0ff, 0xff2ec4, 0x4ade80, 0xff7b00],
    footwear: ['sneakers', 'boots'],
    lowerGarmentsMale: ['pants'],
    lowerGarmentsFemale: ['pants', 'skirt'],
    hasOuterChance: 0.88,
    hasHoodChance: 0.68,
    tieChance: 0.0,
    accessories: ['beanie', 'cap', 'sunglasses', 'backpack', 'earrings'],
  },
  formal: {
    topColors: [0x0b1526, 0x14171f, 0x2b1228, 0x132c33, 0xeef4fc],
    innerColors: [0xf8fafc, 0xe0f7ff, 0x111827],
    bottomColors: [0x0b1526, 0x14171f, 0x261224, 0x12262b],
    shoeColors: [0x0b0d12, 0x1f2937],
    accentColors: [0x00f0ff, 0xe61c38, 0xcbd5e1, 0x9d4edd],
    footwear: ['dressShoes', 'heels'],
    lowerGarmentsMale: ['dressPants'],
    lowerGarmentsFemale: ['dress', 'skirt', 'dressPants'],
    hasOuterChance: 0.94,
    hasHoodChance: 0.0,
    tieChance: 0.82,
    accessories: ['watch', 'earrings', 'glasses', 'sunglasses'],
  },
};

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function pickClothingCategory(
  rng: () => number,
  options?: NpcAppearanceOptions,
): ClothingCategory {
  if (options?.walkSpeed && options.walkSpeed >= 1.98 && rng() < 0.55) {
    return 'sportswear';
  }
  if (options?.role === 'commuter') {
    const commuterPool: ClothingCategory[] = [
      'office',
      'office',
      'smartCasual',
      'casual',
      'formal',
    ];
    return pick(commuterPool, rng);
  }
  if (options?.regionId === 'industrial') {
    const indPool: ClothingCategory[] = ['streetwear', 'casual', 'smartCasual', 'sportswear'];
    return pick(indPool, rng);
  }
  if (options?.regionId === 'commercial') {
    const commPool: ClothingCategory[] = [
      'streetwear',
      'office',
      'smartCasual',
      'streetwear',
      'casual',
    ];
    return pick(commPool, rng);
  }
  if (options?.regionId === 'suburbs') {
    const subPool: ClothingCategory[] = [
      'casual',
      'casual',
      'sportswear',
      'smartCasual',
    ];
    return pick(subPool, rng);
  }
  if (options?.regionId === 'coastal') {
    const coastPool: ClothingCategory[] = [
      'casual',
      'smartCasual',
      'sportswear',
      'streetwear',
      'formal',
    ];
    return pick(coastPool, rng);
  }
  if (options?.regionId === 'rural' || options?.regionId === 'mountain') {
    const rurPool: ClothingCategory[] = ['casual', 'smartCasual', 'streetwear', 'sportswear'];
    return pick(rurPool, rng);
  }
  return pick(CLOTHING_CATEGORIES, rng);
}

export function generateNpcAppearance(
  seedKey: string,
  options?: NpcAppearanceOptions,
): HumanoidAppearance {
  let profile: HumanoidAppearance | null = null;

  for (let attempt = 0; attempt < 12; attempt++) {
    const rng = createRng(hashSeed(`${seedKey}#${attempt}`));
    const gender: BodyGender = rng() < 0.5 ? 'male' : 'female';

    const allowChild = options?.role === 'walker' || options?.role === 'talker' || options?.role === 'sitter';
    const bodyPool: BodyType[] =
      gender === 'male'
        ? allowChild
          ? ['slim', 'average', 'athletic', 'broad', 'tall', 'short', 'elderly', 'child', 'average']
          : ['slim', 'average', 'athletic', 'broad', 'tall', 'short', 'elderly', 'average']
        : allowChild
          ? ['slim', 'average', 'athletic', 'curvy', 'tall', 'short', 'elderly', 'child', 'average']
          : ['slim', 'average', 'athletic', 'curvy', 'tall', 'short', 'elderly', 'average'];
    const bodyType = pick(bodyPool, rng);

    const facePool: FaceStructure[] = ['oval', 'square', 'heart', 'long', 'round'];
    const faceShape = pick(facePool, rng);

    // Adult height variation ~ 1.56m to 1.96m relative to 1.76m baseline, children ~1.28-1.40m
    const baseHeight = gender === 'male' ? 1.01 : 0.96;
    let heightScale = baseHeight + (rng() - 0.5) * 0.09;

    let widthScale = 1.0;
    let depthScale = 1.0;
    let shoulderScale = gender === 'male' ? 1.04 : 0.91;
    let hipScale = gender === 'male' ? 0.95 : 1.04;
    let waistScale = gender === 'male' ? 0.98 : 0.89;
    let headScale = 1.0;
    let postureSlouch = 0;

    switch (bodyType) {
      case 'slim':
        widthScale = 0.91;
        depthScale = 0.9;
        shoulderScale *= 0.93;
        waistScale *= 0.9;
        break;
      case 'athletic':
        widthScale = 1.03;
        depthScale = 1.02;
        shoulderScale *= 1.1;
        waistScale *= 0.94;
        break;
      case 'broad':
        widthScale = 1.13;
        depthScale = 1.12;
        shoulderScale *= 1.11;
        hipScale *= 1.06;
        waistScale *= 1.12;
        break;
      case 'curvy':
        widthScale = 1.02;
        depthScale = 1.06;
        hipScale *= 1.13;
        waistScale *= 0.92;
        break;
      case 'tall':
        heightScale = 1.08 + rng() * 0.05;
        widthScale = 0.97;
        depthScale = 0.97;
        shoulderScale *= 0.98;
        break;
      case 'short':
        heightScale = 0.88 + rng() * 0.04;
        widthScale = 1.01;
        headScale = 1.04;
        break;
      case 'elderly':
        heightScale *= 0.96;
        widthScale = 0.98;
        depthScale = 1.02;
        shoulderScale *= 0.95;
        waistScale *= 1.06;
        postureSlouch = 0.075 + rng() * 0.045;
        break;
      case 'child':
        heightScale = 0.72 + rng() * 0.08;
        widthScale = 0.8;
        depthScale = 0.82;
        shoulderScale = 0.88;
        hipScale = 0.92;
        waistScale = 0.96;
        headScale = 1.16;
        break;
      case 'average':
      default:
        break;
    }

    const skinColor = pick(SKIN_PALETTE, rng);
    const useDyedHair = bodyType !== 'elderly' && bodyType !== 'child' && rng() < 0.16;
    const hairColor =
      bodyType === 'elderly' && rng() < 0.85
        ? pick(HAIR_PALETTE_ELDERLY, rng)
        : useDyedHair
          ? pick(HAIR_PALETTE_DYED, rng)
          : pick(HAIR_PALETTE_NATURAL, rng);
    const hairStyle =
      gender === 'male' ? pick(MALE_HAIRSTYLES, rng) : pick(FEMALE_HAIRSTYLES, rng);

    let facialHair: FacialHairStyle = 'none';
    if (gender === 'male' && bodyType !== 'child' && rng() < (bodyType === 'elderly' ? 0.5 : 0.36)) {
      facialHair = pick(['stubble', 'beard', 'goatee'] as const, rng);
    }

    let clothingCategory = pickClothingCategory(rng, options);
    if (bodyType === 'child') {
      clothingCategory = pick(['casual', 'sportswear', 'streetwear'] as const, rng);
    } else if (bodyType === 'elderly' && clothingCategory === 'streetwear') {
      clothingCategory = 'smartCasual';
    }
    const tpl = OUTFIT_TEMPLATES[clothingCategory];

    const topColor = pick(tpl.topColors, rng);
    const innerColor = pick(tpl.innerColors, rng);
    const bottomColor = pick(tpl.bottomColors, rng);
    const shoeColor = pick(tpl.shoeColors, rng);
    const accentColor = pick(tpl.accentColors, rng);
    const eyeColor = pick(EYE_PALETTE, rng);

    const lipShade = THREE_ColorLikeTint(
      skinColor,
      gender === 'female' && bodyType !== 'child' && rng() < 0.45,
    );
    let lowerGarment =
      gender === 'male'
        ? pick(tpl.lowerGarmentsMale, rng)
        : pick(tpl.lowerGarmentsFemale, rng);
    let footwear = pick(tpl.footwear, rng);

    if (bodyType === 'child') {
      footwear = 'sneakers';
      if (lowerGarment === 'dressPants') lowerGarment = 'pants';
    }

    const hasOuterLayer = rng() < tpl.hasOuterChance;
    const hasHood = hasOuterLayer && rng() < tpl.hasHoodChance;
    const hasTieOrNeckline = bodyType !== 'child' && rng() < tpl.tieChance;

    // 0 to 2 compatible accessories (plus elderly glasses & child student backpacks)
    const accessories: AccessoryType[] = [];
    const accCount = bodyType === 'child' ? 1 : rng() < 0.25 ? 0 : rng() < 0.72 ? 1 : 2;
    let hasHeadwear = false;
    let hasEyewear = false;
    let hasBag = false;

    if (bodyType === 'child' && rng() < 0.72) {
      accessories.push('backpack');
      hasBag = true;
    } else if (bodyType === 'elderly' && rng() < 0.58) {
      accessories.push('glasses');
      hasEyewear = true;
    }

    for (let k = 0; k < accCount * 2 && accessories.length < accCount; k++) {
      const candidate = pick(tpl.accessories, rng);
      if (accessories.includes(candidate)) continue;
      if ((candidate === 'cap' || candidate === 'beanie') && hasHeadwear) continue;
      if ((candidate === 'glasses' || candidate === 'sunglasses') && hasEyewear) continue;
      if ((candidate === 'backpack' || candidate === 'messengerBag') && hasBag) continue;
      if (bodyType === 'child' && (candidate === 'watch' || candidate === 'sunglasses' || candidate === 'earrings')) {
        continue;
      }
      if (candidate === 'cap' || candidate === 'beanie') hasHeadwear = true;
      if (candidate === 'glasses' || candidate === 'sunglasses') hasEyewear = true;
      if (candidate === 'backpack' || candidate === 'messengerBag') hasBag = true;
      accessories.push(candidate);
    }

    // Coastal & Desert sunny bias for sunglasses
    if (
      bodyType !== 'child' &&
      (options?.regionId === 'coastal' || options?.regionId === 'desert') &&
      !hasEyewear &&
      rng() < 0.35
    ) {
      accessories.push('sunglasses');
    }
    // Mountain cool climate bias for scarf/beanie
    if (
      options?.regionId === 'mountain' &&
      !accessories.includes('scarf') &&
      rng() < 0.45
    ) {
      accessories.push('scarf');
    }

    const accessoryColor =
      rng() < 0.5 ? accentColor : pick([0x1e293b, 0x5c3a24, 0x475569, 0x991b1b], rng);

    // 2030 Meridian City Cyber-Fashion Traits (region-biased)
    const reg = options?.regionId ?? 'central';
    const visorChance =
      bodyType === 'child'
        ? 0.08
        : reg === 'central' || reg === 'commercial'
          ? 0.34
          : reg === 'industrial'
            ? 0.24
            : 0.14;
    const hasArVisor = !hasEyewear && rng() < visorChance;

    const neonTrimChance =
      clothingCategory === 'sportswear' || clothingCategory === 'streetwear'
        ? 0.58
        : reg === 'commercial' || reg === 'central'
          ? 0.34
          : 0.18;
    const hasNeonTrim = rng() < neonTrimChance;

    const cyberArmChance =
      bodyType === 'child'
        ? 0
        : reg === 'industrial'
          ? 0.28
          : reg === 'commercial' || reg === 'central'
            ? 0.16
            : 0.09;
    const hasCyberArm = rng() < cyberArmChance;
    const cyberArmColor = pick([0x94a3b8, 0x334155, 0xcbd5e1, 0x1e293b], rng);

    const techBadge =
      (clothingCategory === 'office' || clothingCategory === 'formal' || options?.role === 'commuter') &&
      (reg === 'central' || reg === 'industrial') &&
      rng() < 0.65;

    const sig = `${gender}|${bodyType}|${clothingCategory}|${hairStyle}|${topColor.toString(16)}|${skinColor.toString(16)}`;
    profile = {
      gender,
      bodyType,
      faceShape,
      facialHair,
      hairStyle,
      clothingCategory,
      lowerGarment,
      footwear,
      accessories,
      signature: sig,
      skinColor,
      shirtColor: innerColor,
      jacketColor: topColor,
      pantsColor: bottomColor,
      hairColor,
      shoeColor,
      accentColor,
      accessoryColor,
      eyeColor,
      lipColor: lipShade,
      scaleX: widthScale,
      scaleY: heightScale,
      scaleZ: depthScale,
      shoulderScale,
      hipScale,
      waistScale,
      headScale,
      postureSlouch,
      hasOuterLayer,
      hasHood,
      hasTieOrNeckline,
      armorStyle: 'civilian',
      hasPhone: bodyType !== 'child' && options?.role === 'phone',
      hasArVisor,
      hasNeonTrim,
      hasCyberArm,
      cyberArmColor,
      techBadge,
    };

    if (!options?.avoidSignatures || !options.avoidSignatures.has(sig)) {
      options?.avoidSignatures?.add(sig);
      break;
    }
  }

  return profile!;
}

function THREE_ColorLikeTint(skinHex: number, cosmeticTint: boolean): number {
  const r = (skinHex >> 16) & 0xff;
  const g = (skinHex >> 8) & 0xff;
  const b = skinHex & 0xff;
  const nr = cosmeticTint ? Math.min(255, Math.round(r * 0.85 + 42)) : Math.round(r * 0.78);
  const ng = cosmeticTint ? Math.round(g * 0.56) : Math.round(g * 0.62);
  const nb = cosmeticTint ? Math.round(b * 0.58) : Math.round(b * 0.62);
  return (nr << 16) | (ng << 8) | nb;
}
