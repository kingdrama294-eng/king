import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { generateNpcAppearance, HumanoidAppearance } from '../npc/CharacterAppearance';
import { CharacterAssetPool } from '../npc/CharacterAssetPool';
import { DetailLevel, HumanoidPose, HumanoidRig } from '../npc/HumanoidRig';
import { CollisionWorld } from '../physics/CollisionWorld';
import {
  ActiveBuffsTelemetry,
  ActiveCourierRunState,
  ActiveShopHoldUpState,
  ShopCatalogItem,
  ShopCategory,
  ShopSummary,
  ShopsTelemetry,
} from '../types';
import { HomeSystem } from './HomeSystem';
import { InteriorLightPool } from './InteriorLightPool';
import {
  buildEnterableShop,
  BuiltEnterableShop,
  ShopDefinition,
} from './ShopInteriorBuilder';
import { getTerrainHeight } from './TerrainHeight';

export const CITY_SHOP_DEFS: readonly ShopDefinition[] = [
  {
    id: 'shop-mall',
    name: 'Meridian Grand Mall',
    subtitle: 'Central Atrium & Concourse',
    category: 'mall',
    district: 'North Downtown',
    regionId: 'central',
    x: 42,
    y: 0,
    z: -155,
    w: 36,
    h: 9.0,
    d: 24,
    rotY: 0,
    wallColor: 0xe2e8f0,
    awningColor: 0x0369a1,
    accentColor: 0x0ea5e9,
  },
  {
    id: 'shop-bistro',
    name: 'Redline Bistro',
    subtitle: 'Brick-Oven & Grills',
    category: 'bistro',
    district: 'North Plaza',
    regionId: 'central',
    x: -54,
    y: 0,
    z: -148,
    w: 18,
    h: 5.5,
    d: 14,
    rotY: 0,
    wallColor: 0x991b1b,
    awningColor: 0x7f1d1d,
    accentColor: 0xf97316,
  },
  {
    id: 'shop-cafe',
    name: 'Emerald Roastery',
    subtitle: 'Espresso & Pastries',
    category: 'cafe',
    district: 'South Boulevard',
    regionId: 'central',
    x: -55,
    y: 0,
    z: 148,
    w: 18,
    h: 5.5,
    d: 14,
    rotY: Math.PI,
    wallColor: 0x065f46,
    awningColor: 0x047857,
    accentColor: 0x34d399,
  },
  {
    id: 'shop-apparel',
    name: 'Apex Outfitters',
    subtitle: 'Streetwear & Gear',
    category: 'apparel',
    district: 'North Market Row',
    regionId: 'central',
    x: -24,
    y: 0,
    z: -148,
    w: 16,
    h: 5.6,
    d: 13,
    rotY: 0,
    wallColor: 0x4c1d95,
    awningColor: 0x6d28d9,
    accentColor: 0xc084fc,
  },
  {
    id: 'shop-tech',
    name: 'Volt & Circuit Tech',
    subtitle: 'Suit Mods & Hardware',
    category: 'tech',
    district: 'West Midtown',
    regionId: 'central',
    x: -172,
    y: 0,
    z: -18,
    w: 15,
    h: 5.4,
    d: 13,
    rotY: Math.PI / 2,
    wallColor: 0x1e293b,
    awningColor: 0x0f172a,
    accentColor: 0x38bdf8,
    supportsUpgrades: true,
  },
  {
    id: 'shop-medmart',
    name: 'Eastbrook Med-Mart',
    subtitle: 'Nano-Meds & Supplies',
    category: 'medmart',
    district: 'Eastbrook',
    regionId: 'central',
    x: 158,
    y: 0,
    z: 92,
    w: 18,
    h: 5.8,
    d: 14,
    rotY: -Math.PI / 2,
    wallColor: 0xf1f5f9,
    awningColor: 0x0f766e,
    accentColor: 0x14b8a6,
  },
  {
    id: 'shop-coast-bistro',
    name: 'Sapphire Coast Bistro',
    subtitle: 'Waterfront Dining',
    category: 'bistro',
    district: 'Sapphire Boardwalk',
    regionId: 'coastal',
    x: -480,
    y: 0, // populated at construction via terrain height
    z: 470,
    w: 20,
    h: 6.2,
    d: 14,
    rotY: 0,
    wallColor: 0xf8fafc,
    awningColor: 0x0284c7,
    accentColor: 0x06b6d4,
  },
  {
    id: 'shop-oakridge',
    name: 'Oakridge General',
    subtitle: 'Provisions & Coffee',
    category: 'general',
    district: 'Oakridge Valley',
    regionId: 'rural',
    x: -526,
    y: 0, // populated at construction via terrain height
    z: -24,
    w: 14,
    h: 5.2,
    d: 11,
    rotY: -Math.PI / 2,
    wallColor: 0xd6bfa6,
    awningColor: 0x92400e,
    accentColor: 0xf59e0b,
  },
];

const SHOP_CATALOG_BY_CATEGORY: Record<ShopCategory, readonly ShopCatalogItem[]> = {
  cafe: [
    {
      id: 'cafe-espresso',
      name: 'Meridian Double Espresso',
      description: 'Restores 25 HP and boosts suit energy regeneration for 40s.',
      price: 45,
      healAmount: 25,
      energySurgeSec: 40,
    },
    {
      id: 'cafe-croissant',
      name: 'Glazed Brioche Plate',
      description: 'Fresh baked meal that restores 40 HP instantly.',
      price: 35,
      healAmount: 40,
    },
    {
      id: 'cafe-thermos',
      name: 'Thermal Roast Thermos',
      description: 'Sustains elevated suit energy recharge for 75s.',
      price: 115,
      healAmount: 20,
      energySurgeSec: 75,
    },
  ],
  bistro: [
    {
      id: 'bistro-steak',
      name: 'Wood-Fired Ribeye Plate',
      description: 'Restores 65 HP and increases strike damage for 50s.',
      price: 85,
      healAmount: 65,
      kineticBoostSec: 50,
    },
    {
      id: 'bistro-tonic',
      name: 'Citrus Recovery Tonic',
      description: 'Restores 25 HP and enables passive cellular healing for 50s.',
      price: 60,
      healAmount: 25,
      vitalityRegenSec: 50,
    },
    {
      id: 'bistro-feast',
      name: 'Chef Reserve Bento',
      description: 'Full recovery: +85 HP plus 55s of passive regen and strike power.',
      price: 145,
      healAmount: 85,
      vitalityRegenSec: 55,
      kineticBoostSec: 55,
    },
  ],
  apparel: [
    {
      id: 'apparel-sleeve',
      name: 'Kinetic Compression Wrap',
      description: 'Boosts melee & slam damage by 25% for 80s.',
      price: 155,
      healAmount: 15,
      kineticBoostSec: 80,
    },
    {
      id: 'apparel-pack',
      name: 'Stormrunner Hydration Kit',
      description: 'Restores 40 HP and triggers 65s of dual vitality & energy regen.',
      price: 185,
      healAmount: 40,
      vitalityRegenSec: 65,
      energySurgeSec: 65,
    },
  ],
  tech: [
    {
      id: 'tech-cell',
      name: 'Arc-Cell Overcharger',
      description: 'Turbocharges suit energy regen for 95s.',
      price: 175,
      energySurgeSec: 95,
    },
    {
      id: 'tech-stim',
      name: 'Hydraulic Servo Stim',
      description: 'Amplifies melee & slam kinetics by 25% for 95s.',
      price: 205,
      kineticBoostSec: 95,
    },
    {
      id: 'tech-medpack',
      name: 'Nano-Medkit Twin Pack',
      description: 'Adds 2 portable Nano-Medkit field charges (max 4 held).',
      price: 240,
      medkitCharges: 2,
    },
  ],
  medmart: [
    {
      id: 'med-kit-1',
      name: 'Nano-Medkit Charge',
      description: 'Portable field injector (+65 HP on use, max 4 charges).',
      price: 125,
      medkitCharges: 1,
    },
    {
      id: 'med-kit-2',
      name: 'Trauma Response Bundle',
      description: '+40 HP now plus 2 Nano-Medkit field charges.',
      price: 240,
      healAmount: 40,
      medkitCharges: 2,
    },
    {
      id: 'med-drip',
      name: 'Cellular Regen Elixir',
      description: '+35 HP and sustained passive HP regeneration for 85s.',
      price: 180,
      healAmount: 35,
      vitalityRegenSec: 85,
    },
  ],
  general: [
    {
      id: 'gen-cider',
      name: 'Valley Provisions Pack',
      description: 'Restores 50 HP and boosts melee force for 45s.',
      price: 65,
      healAmount: 50,
      kineticBoostSec: 45,
    },
    {
      id: 'gen-coffee',
      name: 'Campfire Roast Coffee',
      description: 'Restores 20 HP and accelerates suit energy recovery for 50s.',
      price: 50,
      healAmount: 20,
      energySurgeSec: 50,
    },
    {
      id: 'gen-aid',
      name: 'Trail First-Aid Kit',
      description: 'Adds 1 Nano-Medkit charge and heals 30 HP.',
      price: 140,
      healAmount: 30,
      medkitCharges: 1,
    },
  ],
  mall: [
    {
      id: 'mall-bowl',
      name: 'Atrium Protein Bowl',
      description: 'Restores 65 HP and boosts strike impact for 60s.',
      price: 95,
      healAmount: 65,
      kineticBoostSec: 60,
    },
    {
      id: 'mall-matcha',
      name: 'Grand Matcha Reserve',
      description: 'Restores 25 HP and grants 65s suit energy surge.',
      price: 75,
      healAmount: 25,
      energySurgeSec: 65,
    },
    {
      id: 'mall-medkit',
      name: 'Concourse Nano-Medkit',
      description: 'Adds 1 Nano-Medkit field charge and heals 20 HP.',
      price: 135,
      healAmount: 20,
      medkitCharges: 1,
    },
    {
      id: 'mall-elixir',
      name: 'Executive Bio-Restorative',
      description: 'Restores 55 HP and grants 80s cellular health regeneration.',
      price: 205,
      healAmount: 55,
      vitalityRegenSec: 80,
    },
  ],
};

interface ShopBrowsingNpc {
  rig: HumanoidRig;
  spotIdx: number;
  phaseOffset: number;
  lodAccum: number;
}

interface ManagedShop {
  def: ShopDefinition;
  built: BuiltEnterableShop;
  clerkRig: HumanoidRig;
  clerkLodAccum: number;
  shoppers: ShopBrowsingNpc[];
  doorOpen: boolean;
  doorAngle: number;
  npcDoorTimer: number;
  discountPct: number;
  discountTimer: number;
}

interface ActiveCourierInternal {
  id: string;
  fromShopId: string;
  fromShopName: string;
  targetShopId: string;
  targetShopName: string;
  targetPos: THREE.Vector3;
  rewardCredits: number;
  rewardEmbers: number;
  timeRemaining: number;
  totalTime: number;
}

interface ActiveHoldUpInternal {
  shop: ManagedShop;
  robberRig: HumanoidRig;
  position: THREE.Vector3;
  facingYaw: number;
  health: number;
  maxHealth: number;
  rewardCredits: number;
  rewardEmbers: number;
  timeRemaining: number;
  alertPulseAccum: number;
  hitFlashTimer: number;
}

export interface CityShopCallbacks {
  onHealPlayer?: (amount: number) => void;
  onAddEmbers?: (amount: number) => void;
  onImpactVfx?: (pos: THREE.Vector3, colorHex: number) => void;
  onDispatchCrime?: (pos: THREE.Vector3, label: string) => void;
  onBanner?: (text: string, duration?: number) => void;
}

const INTERIOR_VISIBLE_RADIUS_SQ = 46 * 46;
const DOOR_AUTO_OPEN_DIST_SQ = 4.6 * 4.6;
const SUPPLIES_STORAGE_KEY = 'phonix_shop_supplies_v1';
const MAX_MEDKIT_CHARGES = 4;

export interface ShopNavigationTarget {
  shopId: string;
  name: string;
  doorPos: THREE.Vector3;
  counterPos: THREE.Vector3;
  browsePos: THREE.Vector3;
  floorY: number;
}

export class CityShopSystem {
  public readonly root = new THREE.Group();
  private readonly shops: ManagedShop[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private activeShopModalId: string | null = null;
  private insideShop: ManagedShop | null = null;
  private activePrompt: string | null = null;
  private nearestCounterShop: ManagedShop | null = null;

  // Player buffs & portable medkits
  private vitalityRegenSec = 0;
  private energySurgeSec = 0;
  private kineticBoostSec = 0;
  private medkitCharges = 1;

  // Express Courier Run
  private activeCourier: ActiveCourierInternal | null = null;
  private readonly courierBeaconGroup = new THREE.Group();
  private readonly courierBeamMesh: THREE.Mesh;
  private readonly courierRingMesh: THREE.Mesh;
  private courierAnimTime = 0;

  // Shop Hold-Up Events
  private activeHoldUp: ActiveHoldUpInternal | null = null;
  private robberRig: HumanoidRig;
  private holdUpCooldown = 38;

  private readonly navTargets: ShopNavigationTarget[] = [];

  constructor(
    scene: THREE.Scene,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly assetPool: CharacterAssetPool,
    private readonly homeSystem: HomeSystem,
    private readonly sound?: SoundEffects,
    private readonly callbacks: CityShopCallbacks = {},
  ) {
    this.root.name = 'PhonixCityShops';
    scene.add(this.root);

    this.medkitCharges = this.loadMedkitCharges();

    for (let i = 0; i < CITY_SHOP_DEFS.length; i++) {
      const raw = CITY_SHOP_DEFS[i];
      const groundY =
        raw.regionId === 'coastal'
          ? Math.max(0.8, getTerrainHeight(raw.x, raw.z))
          : raw.regionId === 'rural'
            ? getTerrainHeight(raw.x, raw.z)
            : 0;
      const def: ShopDefinition = { ...raw, y: groundY };
      const built = buildEnterableShop(
        def,
        this.materialLib,
        this.collision,
        this.trackGeo,
        this.trackMat,
        this.trackTex,
      );
      this.root.add(built.root);

      const clerkApp = this.buildClerkAppearance(i, def.category, def.accentColor);
      const clerkRig = new HumanoidRig(this.assetPool, clerkApp, false);
      clerkRig.setCharacterQuality('medium');
      clerkRig.setOutlinesActive(false);
      clerkRig.setShadowCasting(false);
      clerkRig.root.position.copy(built.clerkWorldPos);
      clerkRig.root.rotation.set(0, built.clerkYaw, 0);
      built.interiorGroup.add(clerkRig.root);

      const shoppers: ShopBrowsingNpc[] = [];
      const maxShoppers = def.category === 'mall' ? 3 : 2;
      for (let s = 0; s < Math.min(maxShoppers, built.browseSpots.length); s++) {
        const spot = built.browseSpots[s];
        const app = generateNpcAppearance(`shopper-${def.id}-${s}`, {
          role: 'walker',
        });
        const rig = new HumanoidRig(this.assetPool, app, false);
        rig.setCharacterQuality('medium');
        rig.setOutlinesActive(false);
        rig.setShadowCasting(false);
        rig.root.position.copy(spot.pos);
        rig.root.rotation.set(0, spot.yaw, 0);
        if (s % 2 === 0) {
          rig.setHeldErrandProp(def.category === 'cafe' ? 'cup' : 'bag');
        }
        built.interiorGroup.add(rig.root);
        shoppers.push({
          rig,
          spotIdx: s,
          phaseOffset: i * 1.7 + s * 2.4,
          lodAccum: 0,
        });
      }

      this.shops.push({
        def,
        built,
        clerkRig,
        clerkLodAccum: 0,
        shoppers,
        doorOpen: false,
        doorAngle: 0,
        npcDoorTimer: 0,
        discountPct: 0,
        discountTimer: 0,
      });

      this.navTargets.push({
        shopId: def.id,
        name: def.name,
        doorPos: built.doorWorldPos.clone(),
        counterPos: built.counterInteractWorldPos.clone(),
        browsePos:
          built.browseSpots[0]?.pos.clone() ??
          built.insideEntryWorldPos.clone(),
        floorY: built.floorY,
      });
    }

    // Courier sky beacon & landing ring (zero PointLights, pure emissive MeshBasicMaterial)
    this.courierBeaconGroup.visible = false;
    const beamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.courierBeamMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.1, 1.5, 28, 16, 1, true)),
      beamMat,
    );
    this.courierBeamMesh.position.y = 14;

    const ringMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.courierRingMesh = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(1.5, 2.35, 28)),
      ringMat,
    );
    this.courierRingMesh.rotation.x = -Math.PI / 2;
    this.courierRingMesh.position.y = 0.12;
    this.courierBeaconGroup.add(this.courierBeamMesh, this.courierRingMesh);
    this.root.add(this.courierBeaconGroup);

    // Pooled robber rig for hold-up encounters
    const robberApp: HumanoidAppearance = {
      gender: 'male',
      bodyType: 'athletic',
      hairStyle: 'buzz',
      clothingCategory: 'streetwear',
      lowerGarment: 'pants',
      footwear: 'boots',
      accessories: ['sunglasses', 'beanie'],
      skinColor: 0xc68a65,
      hairColor: 0x1c1917,
      shirtColor: 0x7f1d1d,
      jacketColor: 0x111827,
      pantsColor: 0x18181b,
      shoeColor: 0x09090b,
      accentColor: 0xef4444,
      accessoryColor: 0x0f172a,
      hasOuterLayer: true,
      armorStyle: 'civilian',
    };
    this.robberRig = new HumanoidRig(this.assetPool, robberApp, true);
    this.robberRig.setCharacterQuality('medium');
    this.robberRig.setOutlinesActive(false);
    this.robberRig.root.visible = false;
    this.root.add(this.robberRig.root);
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

  private buildClerkAppearance(
    idx: number,
    category: ShopCategory,
    accentHex: number,
  ): HumanoidAppearance {
    const base = generateNpcAppearance(`shop-clerk-${idx}-${category}`, {
      role: 'commuter',
    });
    const shirtColor =
      category === 'bistro'
        ? 0x991b1b
        : category === 'cafe'
          ? 0x065f46
          : category === 'medmart'
            ? 0xf8fafc
            : category === 'tech'
              ? 0x0f172a
              : 0x1e293b;
    return {
      ...base,
      clothingCategory: category === 'tech' || category === 'medmart' ? 'office' : 'smartCasual',
      shirtColor,
      jacketColor: category === 'medmart' ? 0xe2e8f0 : shirtColor,
      accentColor: accentHex,
      hasOuterLayer: category === 'medmart' || category === 'tech',
      accessories: ['watch'],
    };
  }

  private loadMedkitCharges(): number {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return 1;
      const raw = window.localStorage.getItem(SUPPLIES_STORAGE_KEY);
      if (!raw) return 1;
      const parsed = JSON.parse(raw) as { medkitCharges?: number };
      if (typeof parsed.medkitCharges === 'number' && Number.isFinite(parsed.medkitCharges)) {
        return Math.max(0, Math.min(MAX_MEDKIT_CHARGES, Math.floor(parsed.medkitCharges)));
      }
      return 1;
    } catch {
      return 1;
    }
  }

  private saveMedkitCharges(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(
        SUPPLIES_STORAGE_KEY,
        JSON.stringify({ medkitCharges: this.medkitCharges }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  public getShopNavigationTargets(): readonly ShopNavigationTarget[] {
    return this.navTargets;
  }

  public notifyNpcDoorApproach(x: number, z: number): void {
    for (let i = 0; i < this.shops.length; i++) {
      const s = this.shops[i];
      const dx = x - s.built.doorWorldPos.x;
      const dz = z - s.built.doorWorldPos.z;
      if (dx * dx + dz * dz <= 5.4 * 5.4) {
        s.npcDoorTimer = 2.6;
      }
    }
  }

  public isPositionInsideShop(pos: THREE.Vector3): boolean {
    for (let i = 0; i < this.shops.length; i++) {
      const b = this.shops[i].built;
      if (
        pos.y >= b.floorY - 0.35 &&
        pos.y <= b.ceilingY + 0.25 &&
        Math.abs(pos.x - b.boundsCenterX) <= b.halfWidthWorld + 0.25 &&
        Math.abs(pos.z - b.boundsCenterZ) <= b.halfDepthWorld + 0.25
      ) {
        return true;
      }
    }
    return false;
  }

  public getActiveShopModalId(): string | null {
    return this.activeShopModalId;
  }

  public closeShopModal(): void {
    this.activeShopModalId = null;
  }

  public getKineticDamageMultiplier(): number {
    return this.kineticBoostSec > 0 ? 1.25 : 1.0;
  }

  public getEnergyRegenMultiplier(): number {
    return this.energySurgeSec > 0 ? 1.65 : 1.0;
  }

  public getVitalityRegenPerSec(): number {
    return this.vitalityRegenSec > 0 ? 3.5 : 0;
  }

  public useMedkit(): boolean {
    if (this.medkitCharges <= 0) {
      this.callbacks.onBanner?.('No Nano-Medkit charges left — visit Med-Mart or Tech!', 2.4);
      return false;
    }
    this.medkitCharges -= 1;
    this.saveMedkitCharges();
    this.callbacks.onHealPlayer?.(65);
    this.sound?.playGuardDeflect();
    this.callbacks.onBanner?.(
      `Nano-Medkit Injected (+65 HP · ${this.medkitCharges} left)`,
      2.4,
    );
    return true;
  }

  public getActiveHoldUpTargetPosition(): THREE.Vector3 | null {
    return this.activeHoldUp ? this.activeHoldUp.position : null;
  }

  public applyDamageAt(
    center: THREE.Vector3,
    radius: number,
    damage: number,
  ): boolean {
    const hu = this.activeHoldUp;
    if (!hu || damage <= 0) return false;
    const dx = hu.position.x - center.x;
    const dy = hu.position.y + 0.9 - center.y;
    const dz = hu.position.z - center.z;
    const hitR = radius + 0.85;
    if (dx * dx + dy * dy + dz * dz > hitR * hitR) return false;

    hu.health = Math.max(0, hu.health - damage);
    hu.hitFlashTimer = 0.25;
    this.callbacks.onImpactVfx?.(
      new THREE.Vector3(hu.position.x, hu.position.y + 1.15, hu.position.z),
      0xef4444,
    );

    if (hu.health <= 0) {
      const shop = hu.shop;
      const cash = hu.rewardCredits;
      const embers = hu.rewardEmbers;
      this.homeSystem.addCredits(cash);
      this.callbacks.onAddEmbers?.(embers);
      shop.discountPct = 25;
      shop.discountTimer = 180;
      this.robberRig.root.visible = false;
      this.activeHoldUp = null;
      this.holdUpCooldown = 95;
      this.sound?.playFlightTakeoff();
      this.callbacks.onBanner?.(
        `Hold-Up Thwarted at ${shop.def.name}! +$${cash} · +${embers} Kindling · 25% Store Discount!`,
        5.0,
      );
    }
    return true;
  }

  public buyCatalogItem(shopId: string, itemId: string): boolean {
    const shop = this.shops.find((s) => s.def.id === shopId);
    if (!shop) return false;
    if (this.activeHoldUp && this.activeHoldUp.shop.def.id === shopId) {
      this.callbacks.onBanner?.('Register locked during active hold-up — stop the robber first!', 2.6);
      return false;
    }

    const catalog = SHOP_CATALOG_BY_CATEGORY[shop.def.category];
    const item = catalog.find((c) => c.id === itemId);
    if (!item) return false;

    if (item.medkitCharges && this.medkitCharges >= MAX_MEDKIT_CHARGES && !item.healAmount) {
      this.callbacks.onBanner?.(`Nano-Medkits already full (${MAX_MEDKIT_CHARGES}/${MAX_MEDKIT_CHARGES})`, 2.4);
      return false;
    }

    const effectivePrice = this.getEffectivePrice(shop, item.price);
    if (!this.homeSystem.spendCredits(effectivePrice)) {
      this.callbacks.onBanner?.(`Need $${effectivePrice} Credits for ${item.name}`, 2.6);
      return false;
    }

    if (item.healAmount) {
      this.callbacks.onHealPlayer?.(item.healAmount);
    }
    if (item.vitalityRegenSec) {
      this.vitalityRegenSec = Math.max(this.vitalityRegenSec, item.vitalityRegenSec);
    }
    if (item.energySurgeSec) {
      this.energySurgeSec = Math.max(this.energySurgeSec, item.energySurgeSec);
    }
    if (item.kineticBoostSec) {
      this.kineticBoostSec = Math.max(this.kineticBoostSec, item.kineticBoostSec);
    }
    if (item.medkitCharges) {
      this.medkitCharges = Math.min(
        MAX_MEDKIT_CHARGES,
        this.medkitCharges + item.medkitCharges,
      );
      this.saveMedkitCharges();
    }

    this.sound?.playGuardDeflect();
    this.callbacks.onBanner?.(`Purchased ${item.name} (-$${effectivePrice})`, 2.6);
    return true;
  }

  public startCourierRun(fromShopId: string): boolean {
    if (this.activeCourier) {
      this.callbacks.onBanner?.(
        `Finish current courier run to ${this.activeCourier.targetShopName} first!`,
        2.8,
      );
      return false;
    }
    const origin = this.shops.find((s) => s.def.id === fromShopId);
    if (!origin) return false;

    const candidates = this.shops.filter((s) => s.def.id !== fromShopId);
    if (candidates.length === 0) return false;

    // Pick a shop at least 110m away when available so traversal is rewarding
    const far = candidates.filter((c) => {
      const dx = c.built.doorWorldPos.x - origin.built.doorWorldPos.x;
      const dz = c.built.doorWorldPos.z - origin.built.doorWorldPos.z;
      return dx * dx + dz * dz > 110 * 110;
    });
    const pool = far.length > 0 ? far : candidates;
    const dest = pool[Math.floor(Math.random() * pool.length)];

    const dist = origin.built.doorWorldPos.distanceTo(dest.built.doorWorldPos);
    const totalTime = Math.round(Math.max(48, Math.min(105, 32 + dist * 0.085)));
    const rewardCredits = Math.round(350 + Math.min(650, dist * 0.85));
    const rewardEmbers = dist > 380 ? 2 : 1;

    this.activeCourier = {
      id: `courier-${Date.now()}`,
      fromShopId: origin.def.id,
      fromShopName: origin.def.name,
      targetShopId: dest.def.id,
      targetShopName: dest.def.name,
      targetPos: dest.built.doorWorldPos.clone(),
      rewardCredits,
      rewardEmbers,
      timeRemaining: totalTime,
      totalTime,
    };

    this.courierBeaconGroup.position.copy(dest.built.doorWorldPos);
    this.courierBeaconGroup.visible = true;
    this.activeShopModalId = null;
    this.sound?.playFlightTakeoff();
    this.callbacks.onBanner?.(
      `Express Courier: Deliver parcel to ${dest.def.name} in ${totalTime}s (+$${rewardCredits})!`,
      4.5,
    );
    return true;
  }

  public tryInteract(playerPos: THREE.Vector3): boolean {
    // 1. Check counter interaction inside/near shop
    if (this.nearestCounterShop) {
      const shop = this.nearestCounterShop;
      if (this.activeHoldUp && this.activeHoldUp.shop.def.id === shop.def.id) {
        this.callbacks.onBanner?.('Stop the armed suspect before accessing the register!', 2.4);
        return true;
      }
      this.activeShopModalId = shop.def.id;
      this.sound?.playGuardDeflect();
      return true;
    }

    // 2. Manual door toggle if right next to a shop doorway
    for (let i = 0; i < this.shops.length; i++) {
      const s = this.shops[i];
      const dx = playerPos.x - s.built.doorWorldPos.x;
      const dz = playerPos.z - s.built.doorWorldPos.z;
      if (Math.abs(playerPos.y - s.built.floorY) < 2.8 && dx * dx + dz * dz <= 3.6 * 3.6) {
        s.doorOpen = !s.doorOpen;
        this.collision.setBoxEnabled(s.built.doorColliderId, !s.doorOpen);
        this.sound?.playGuardDeflect();
        return true;
      }
    }

    return false;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    isOpenWorld: boolean,
  ): void {
    // Tick timed buffs
    if (this.vitalityRegenSec > 0) this.vitalityRegenSec = Math.max(0, this.vitalityRegenSec - dt);
    if (this.energySurgeSec > 0) this.energySurgeSec = Math.max(0, this.energySurgeSec - dt);
    if (this.kineticBoostSec > 0) this.kineticBoostSec = Math.max(0, this.kineticBoostSec - dt);

    if (this.vitalityRegenSec > 0) {
      this.callbacks.onHealPlayer?.(3.5 * dt);
    }

    this.insideShop = null;
    this.nearestCounterShop = null;
    this.activePrompt = null;

    if (!isOpenWorld) {
      this.activeShopModalId = null;
      return;
    }

    // Tick courier mission
    if (this.activeCourier) {
      this.courierAnimTime += dt;
      this.activeCourier.timeRemaining -= dt;
      const scalePulse = 1 + Math.sin(this.courierAnimTime * 5.2) * 0.14;
      this.courierRingMesh.scale.set(scalePulse, scalePulse, 1);

      const dx = playerPos.x - this.activeCourier.targetPos.x;
      const dy = Math.abs(playerPos.y - this.activeCourier.targetPos.y);
      const dz = playerPos.z - this.activeCourier.targetPos.z;
      if (dy < 4.5 && dx * dx + dz * dz <= 4.6 * 4.6) {
        const done = this.activeCourier;
        this.homeSystem.addCredits(done.rewardCredits);
        this.callbacks.onAddEmbers?.(done.rewardEmbers);
        this.activeCourier = null;
        this.courierBeaconGroup.visible = false;
        this.sound?.playFlightTakeoff();
        this.callbacks.onBanner?.(
          `Express Delivery Complete at ${done.targetShopName}! +$${done.rewardCredits} · +${done.rewardEmbers} Kindling`,
          4.5,
        );
      } else if (this.activeCourier.timeRemaining <= 0) {
        const failed = this.activeCourier;
        this.activeCourier = null;
        this.courierBeaconGroup.visible = false;
        this.callbacks.onBanner?.(
          `Express Courier to ${failed.targetShopName} expired`,
          3.2,
        );
      }
    }

    // Tick Hold-Up Event spawner & suspect
    if (this.activeHoldUp) {
      const hu = this.activeHoldUp;
      hu.timeRemaining -= dt;
      hu.alertPulseAccum += dt;
      if (hu.hitFlashTimer > 0) hu.hitFlashTimer = Math.max(0, hu.hitFlashTimer - dt);

      const distSq =
        (hu.position.x - playerPos.x) ** 2 + (hu.position.z - playerPos.z) ** 2;
      if (distSq < 110 * 110) {
        this.robberRig.root.visible = true;
        this.robberRig.setDetailLevel(distSq < 28 * 28 ? 0 : 1);
        const targetYaw = Math.atan2(
          hu.shop.built.clerkWorldPos.x - hu.position.x,
          hu.shop.built.clerkWorldPos.z - hu.position.z,
        );
        hu.facingYaw = targetYaw;
        this.robberRig.root.position.copy(hu.position);
        this.robberRig.root.rotation.set(0, hu.facingYaw, 0);
        this.robberRig.updatePose(
          dt,
          hu.hitFlashTimer > 0 ? 'stagger' : 'combatAim',
          0,
          0,
          0,
        );
      } else {
        this.robberRig.root.visible = false;
      }

      if (hu.timeRemaining <= 0) {
        this.robberRig.root.visible = false;
        this.activeHoldUp = null;
        this.holdUpCooldown = 90;
        this.callbacks.onBanner?.('Shop hold-up suspect fled the scene before capture.', 3.2);
      }
    } else {
      this.holdUpCooldown -= dt;
      if (this.holdUpCooldown <= 0 && !this.activeShopModalId) {
        this.trySpawnHoldUp(playerPos);
        this.holdUpCooldown = 105;
      }
    }

    let bestCounterDistSq = 3.1 * 3.1;
    let doorPromptCandidate: ManagedShop | null = null;
    let bestDoorDistSq = 3.6 * 3.6;

    for (let i = 0; i < this.shops.length; i++) {
      const s = this.shops[i];
      const b = s.built;

      if (s.discountTimer > 0) {
        s.discountTimer = Math.max(0, s.discountTimer - dt);
        if (s.discountTimer <= 0) s.discountPct = 0;
      }

      if (s.npcDoorTimer > 0) {
        s.npcDoorTimer = Math.max(0, s.npcDoorTimer - dt);
      }

      const dDoorSq =
        (playerPos.x - b.doorWorldPos.x) ** 2 +
        (playerPos.z - b.doorWorldPos.z) ** 2;
      const nearDoorY = Math.abs(playerPos.y - b.floorY) < 2.8;
      const shouldOpenDoor =
        (nearDoorY && dDoorSq <= DOOR_AUTO_OPEN_DIST_SQ) || s.npcDoorTimer > 0;

      if (shouldOpenDoor !== s.doorOpen) {
        s.doorOpen = shouldOpenDoor;
        this.collision.setBoxEnabled(b.doorColliderId, !s.doorOpen);
      }

      const targetAngle = s.doorOpen ? Math.PI * 0.48 : 0;
      s.doorAngle = THREE.MathUtils.damp(s.doorAngle, targetAngle, 11, dt);
      b.leftDoorHinge.rotation.y = -s.doorAngle;
      b.rightDoorHinge.rotation.y = s.doorAngle;

      const dx = playerPos.x - b.boundsCenterX;
      const dz = playerPos.z - b.boundsCenterZ;
      const dCenterSq = dx * dx + dz * dz;

      const isVisible = dCenterSq <= INTERIOR_VISIBLE_RADIUS_SQ;
      b.interiorGroup.visible = isVisible;

      if (isVisible) {
        const lod: DetailLevel =
          dCenterSq < 22 * 22 ? 0 : dCenterSq < 34 * 34 ? 1 : 2;
        s.clerkLodAccum += dt;
        if (lod === 0 || s.clerkLodAccum >= 0.06) {
          const step = lod === 0 ? dt : s.clerkLodAccum;
          s.clerkLodAccum = 0;
          s.clerkRig.setDetailLevel(lod);
          const isHeldUp = this.activeHoldUp?.shop.def.id === s.def.id;
          const clerkPose: HumanoidPose = isHeldUp ? 'flee' : 'interact';
          s.clerkRig.updatePose(step, clerkPose, 0, 0, 0);
        }

        for (let k = 0; k < s.shoppers.length; k++) {
          const sh = s.shoppers[k];
          sh.lodAccum += dt;
          if (lod === 0 || sh.lodAccum >= 0.07) {
            const step = lod === 0 ? dt : sh.lodAccum;
            sh.lodAccum = 0;
            sh.rig.setDetailLevel(lod);
            const pose: HumanoidPose =
              Math.sin(sh.phaseOffset + performance.now() * 0.001) > 0.25
                ? 'talk'
                : 'idle';
            sh.rig.updatePose(step, pose, 0, 0, 0);
          }
        }
      }

      if (
        playerPos.y >= b.floorY - 0.35 &&
        playerPos.y <= b.ceilingY + 0.2 &&
        Math.abs(dx) <= b.halfWidthWorld + 0.2 &&
        Math.abs(dz) <= b.halfDepthWorld + 0.2
      ) {
        this.insideShop = s;
      }

      const dCounterSq =
        (playerPos.x - b.counterInteractWorldPos.x) ** 2 +
        (playerPos.z - b.counterInteractWorldPos.z) ** 2;
      if (nearDoorY && dCounterSq < bestCounterDistSq) {
        bestCounterDistSq = dCounterSq;
        this.nearestCounterShop = s;
      }

      if (nearDoorY && dDoorSq < bestDoorDistSq) {
        bestDoorDistSq = dDoorSq;
        doorPromptCandidate = s;
      }
    }

    if (this.nearestCounterShop) {
      this.activePrompt = `E · ${this.nearestCounterShop.def.name} Counter`;
    } else if (doorPromptCandidate && !this.insideShop) {
      this.activePrompt = `${doorPromptCandidate.def.name} · Walk Inside`;
    }

    // Auto-close shop modal if player somehow walks far away from counter
    if (this.activeShopModalId) {
      const openShop = this.shops.find((s) => s.def.id === this.activeShopModalId);
      if (openShop) {
        const distSq =
          (playerPos.x - openShop.built.counterInteractWorldPos.x) ** 2 +
          (playerPos.z - openShop.built.counterInteractWorldPos.z) ** 2;
        if (distSq > 7.5 * 7.5) {
          this.activeShopModalId = null;
        }
      } else {
        this.activeShopModalId = null;
      }
    }
  }

  private trySpawnHoldUp(playerPos: THREE.Vector3): void {
    // Pick an open shop between 35m and 320m of the player
    const eligible = this.shops.filter((s) => {
      if (s.def.id === this.activeCourier?.targetShopId) return false;
      const dx = s.built.doorWorldPos.x - playerPos.x;
      const dz = s.built.doorWorldPos.z - playerPos.z;
      const dSq = dx * dx + dz * dz;
      return dSq >= 35 * 35 && dSq <= 340 * 340;
    });
    const pool = eligible.length > 0 ? eligible : this.shops;
    const shop = pool[Math.floor(Math.random() * pool.length)];
    if (!shop) return;

    const pos = shop.built.counterInteractWorldPos.clone();
    pos.y = shop.built.floorY;

    this.activeHoldUp = {
      shop,
      robberRig: this.robberRig,
      position: pos,
      facingYaw: shop.built.clerkYaw + Math.PI,
      health: 120,
      maxHealth: 120,
      rewardCredits: 650,
      rewardEmbers: 2,
      timeRemaining: 75,
      alertPulseAccum: 0,
      hitFlashTimer: 0,
    };

    this.callbacks.onDispatchCrime?.(pos, `Store Hold-Up · ${shop.def.name}`);
    this.callbacks.onBanner?.(
      `ALERT: Armed Hold-Up at ${shop.def.name} (${shop.def.district})!`,
      4.5,
    );
  }

  public submitInteriorLights(pool: InteriorLightPool): void {
    for (let i = 0; i < this.shops.length; i++) {
      const b = this.shops[i].built;
      if (!b.interiorGroup.visible) continue;
      pool.submit(
        b.lightWorldPos.x,
        b.lightWorldPos.y,
        b.lightWorldPos.z,
        b.lightColor,
        2.5,
        22,
        1.2,
      );
    }
  }

  private getEffectivePrice(shop: ManagedShop, basePrice: number): number {
    if (shop.discountPct <= 0) return basePrice;
    return Math.max(5, Math.round(basePrice * (1 - shop.discountPct / 100)));
  }

  public getTelemetry(playerPos?: THREE.Vector3): ShopsTelemetry {
    const activeShop = this.activeShopModalId
      ? this.shops.find((s) => s.def.id === this.activeShopModalId) ?? null
      : null;

    const catalog: ShopCatalogItem[] = activeShop
      ? SHOP_CATALOG_BY_CATEGORY[activeShop.def.category].map((item) => ({
          ...item,
          price: this.getEffectivePrice(activeShop, item.price),
        }))
      : [];

    const shops: ShopSummary[] = this.shops.map((s) => ({
      id: s.def.id,
      name: s.def.name,
      subtitle: s.def.subtitle,
      category: s.def.category,
      district: s.def.district,
      regionId: s.def.regionId,
      x: s.def.x,
      y: s.built.floorY,
      z: s.def.z,
      supportsUpgrades: Boolean(s.def.supportsUpgrades),
      discountPct: s.discountPct,
      hasHoldUp: this.activeHoldUp?.shop.def.id === s.def.id,
    }));

    const buffs: ActiveBuffsTelemetry = {
      vitalityRegenSec: Math.ceil(this.vitalityRegenSec),
      energySurgeSec: Math.ceil(this.energySurgeSec),
      kineticBoostSec: Math.ceil(this.kineticBoostSec),
      medkitCharges: this.medkitCharges,
      maxMedkitCharges: MAX_MEDKIT_CHARGES,
    };

    const courier: ActiveCourierRunState | null = this.activeCourier
      ? {
          id: this.activeCourier.id,
          fromShopName: this.activeCourier.fromShopName,
          targetShopId: this.activeCourier.targetShopId,
          targetShopName: this.activeCourier.targetShopName,
          targetX: this.activeCourier.targetPos.x,
          targetZ: this.activeCourier.targetPos.z,
          distanceMeters: playerPos
            ? Math.round(
                Math.hypot(
                  playerPos.x - this.activeCourier.targetPos.x,
                  playerPos.z - this.activeCourier.targetPos.z,
                ),
              )
            : 0,
          timeRemaining: Math.max(0, Math.ceil(this.activeCourier.timeRemaining)),
          totalTime: this.activeCourier.totalTime,
          rewardCredits: this.activeCourier.rewardCredits,
          rewardEmbers: this.activeCourier.rewardEmbers,
        }
      : null;

    const holdUp: ActiveShopHoldUpState | null = this.activeHoldUp
      ? {
          shopId: this.activeHoldUp.shop.def.id,
          shopName: this.activeHoldUp.shop.def.name,
          district: this.activeHoldUp.shop.def.district,
          x: this.activeHoldUp.position.x,
          z: this.activeHoldUp.position.z,
          suspectHealth: Math.round(this.activeHoldUp.health),
          suspectMaxHealth: this.activeHoldUp.maxHealth,
          timeRemaining: Math.max(0, Math.ceil(this.activeHoldUp.timeRemaining)),
          rewardCredits: this.activeHoldUp.rewardCredits,
          rewardEmbers: this.activeHoldUp.rewardEmbers,
        }
      : null;

    return {
      credits: this.homeSystem.getCredits(),
      insideShopId: this.insideShop ? this.insideShop.def.id : null,
      insideShopName: this.insideShop ? this.insideShop.def.name : null,
      activePrompt: this.activePrompt,
      activeShopModalId: this.activeShopModalId,
      activeShopName: activeShop ? activeShop.def.name : null,
      activeShopSubtitle: activeShop ? activeShop.def.subtitle : null,
      activeShopCategory: activeShop ? activeShop.def.category : null,
      activeShopSupportsUpgrades: Boolean(activeShop?.def.supportsUpgrades),
      activeShopDiscountPct: activeShop ? activeShop.discountPct : 0,
      catalog,
      buffs,
      courier,
      holdUp,
      shops,
    };
  }

  public dispose(): void {
    for (let i = 0; i < this.shops.length; i++) {
      this.shops[i].clerkRig.dispose();
      for (let k = 0; k < this.shops[i].shoppers.length; k++) {
        this.shops[i].shoppers[k].rig.dispose();
      }
    }
    this.robberRig.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
