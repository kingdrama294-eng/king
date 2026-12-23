import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { CollisionWorld } from '../physics/CollisionWorld';
import { HomeTelemetry, OwnedHouseSummary, RegionId } from '../types';
import {
  BuiltInteriorHouse,
  createInteriorizedResidence,
  HouseArchitectureStyle,
} from './HouseInteriorBuilder';
import { InteriorLightPool } from './InteriorLightPool';
import { getTerrainHeight } from './TerrainHeight';

export interface OwnableHouseDefinition {
  id: string;
  name: string;
  district: string;
  regionId: RegionId;
  price: number;
  x: number;
  z: number;
  rotY: number;
  style: HouseArchitectureStyle;
  wallColor: number;
  roofColor: number;
  accentColor: number;
}

export const OWNABLE_HOUSE_DEFS: OwnableHouseDefinition[] = [
  {
    id: 'house-westgate',
    name: 'Westgate Starter Villa',
    district: 'Westgate Boulevard',
    regionId: 'central',
    price: 45000,
    x: -192,
    z: 48,
    rotY: -Math.PI / 2,
    style: 'suburban',
    wallColor: 0xe7e5e4,
    roofColor: 0x475569,
    accentColor: 0x0284c7,
  },
  {
    id: 'house-oakridge-creek',
    name: 'Oakridge Creek Homestead',
    district: 'Oakridge Village',
    regionId: 'rural',
    price: 55000,
    x: -526,
    z: -110,
    rotY: -Math.PI / 2,
    style: 'country',
    wallColor: 0xfde68a,
    roofColor: 0x78553a,
    accentColor: 0x15803d,
  },
  {
    id: 'house-parkside',
    name: 'Central Parkside Residence',
    district: 'South Park District',
    regionId: 'central',
    price: 65000,
    x: -28,
    z: 152,
    rotY: Math.PI,
    style: 'suburban',
    wallColor: 0xfef3c7,
    roofColor: 0x475569,
    accentColor: 0xd97706,
  },
  {
    id: 'house-eastbrook',
    name: 'Eastbrook Modern House',
    district: 'Eastbrook Boulevard',
    regionId: 'central',
    price: 70000,
    x: 252,
    z: 48,
    rotY: -Math.PI / 2,
    style: 'modern',
    wallColor: 0xf1f5f9,
    roofColor: 0x1e293b,
    accentColor: 0x0ea5e9,
  },
  {
    id: 'house-oaklawn',
    name: 'Oaklawn Manor',
    district: 'Oaklawn West',
    regionId: 'central',
    price: 75000,
    x: -252,
    z: -86,
    rotY: Math.PI / 2,
    style: 'suburban',
    wallColor: 0xfce7f3,
    roofColor: 0x3f3f46,
    accentColor: 0x7c3aed,
  },
  {
    id: 'house-sapphire-coast',
    name: 'Sapphire Coast Beach Villa',
    district: 'Sapphire Bay Bluff',
    regionId: 'coastal',
    price: 95000,
    x: -585,
    z: 325,
    rotY: 0,
    style: 'coastal',
    wallColor: 0xf8fafc,
    roofColor: 0x0369a1,
    accentColor: 0x06b6d4,
  },
];

const STORAGE_KEY = 'phonix_home_economy_v1';
const STARTING_CREDITS = 150000;
const INTERIOR_VISIBLE_RADIUS_SQ = 42 * 42;

interface PersistedHomeState {
  credits: number;
  ownedIds: string[];
  activeHomeId: string | null;
}

interface ManagedHouse {
  def: OwnableHouseDefinition;
  built: BuiltInteriorHouse;
  owned: boolean;
  doorOpen: boolean;
  doorAngle: number;
}

function formatMoney(v: number): string {
  return `$${Math.max(0, Math.round(v)).toLocaleString('en-US')}`;
}

export class HomeSystem {
  public readonly root = new THREE.Group();
  private readonly houses: ManagedHouse[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private credits = STARTING_CREDITS;
  private activeHomeId: string | null = null;
  private insideHouse: ManagedHouse | null = null;
  private activePrompt: string | null = null;
  private onBanner?: (text: string, duration?: number) => void;

  constructor(
    scene: THREE.Scene,
    private readonly materialLib: MaterialLibrary,
    private readonly collision: CollisionWorld,
    private readonly sound?: SoundEffects,
    onBanner?: (text: string, duration?: number) => void,
  ) {
    this.root.name = 'PhonixOwnableHouses';
    this.onBanner = onBanner;
    scene.add(this.root);

    const saved = this.loadState();
    this.credits = saved.credits;
    this.activeHomeId = saved.activeHomeId;
    const ownedSet = new Set(saved.ownedIds);

    for (const def of OWNABLE_HOUSE_DEFS) {
      const groundY = getTerrainHeight(def.x, def.z);
      const built = createInteriorizedResidence({
        id: def.id,
        name: def.name,
        x: def.x,
        y: groundY,
        z: def.z,
        rotY: def.rotY,
        style: def.style,
        wallColor: def.wallColor,
        roofColor: def.roofColor,
        accentColor: def.accentColor,
        materials: this.materialLib,
        collision: this.collision,
        trackGeo: this.trackGeo,
        trackMat: this.trackMat,
      });
      this.root.add(built.root);
      const owned = ownedSet.has(def.id);
      const managed: ManagedHouse = {
        def,
        built,
        owned,
        doorOpen: false,
        doorAngle: 0,
      };
      this.syncSignAppearance(managed);
      this.houses.push(managed);
    }

    if (this.activeHomeId && !ownedSet.has(this.activeHomeId)) {
      this.activeHomeId = saved.ownedIds[0] ?? null;
    }
  }

  private trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    this.geometries.push(g);
    return g;
  };

  private trackMat = <T extends THREE.Material>(m: T): T => {
    this.materials.push(m);
    return m;
  };

  private loadState(): PersistedHomeState {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return { credits: STARTING_CREDITS, ownedIds: [], activeHomeId: null };
      }
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { credits: STARTING_CREDITS, ownedIds: [], activeHomeId: null };
      }
      const parsed = JSON.parse(raw) as Partial<PersistedHomeState>;
      const credits =
        typeof parsed.credits === 'number' && Number.isFinite(parsed.credits) && parsed.credits >= 0
          ? parsed.credits
          : STARTING_CREDITS;
      const ownedIds = Array.isArray(parsed.ownedIds)
        ? parsed.ownedIds.filter((x): x is string => typeof x === 'string')
        : [];
      const activeHomeId =
        typeof parsed.activeHomeId === 'string' ? parsed.activeHomeId : null;
      return { credits, ownedIds, activeHomeId };
    } catch {
      return { credits: STARTING_CREDITS, ownedIds: [], activeHomeId: null };
    }
  }

  private saveState(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const payload: PersistedHomeState = {
        credits: this.credits,
        ownedIds: this.houses.filter((h) => h.owned).map((h) => h.def.id),
        activeHomeId: this.activeHomeId,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors in sandboxed frames
    }
  }

  private syncSignAppearance(house: ManagedHouse): void {
    const mat = house.built.signStatusMat;
    if (!house.owned) {
      // For Sale amber glow
      mat.color.setHex(0xf59e0b);
      mat.emissive.setHex(0xd97706);
      mat.emissiveIntensity = 0.85;
    } else if (this.activeHomeId === house.def.id) {
      // Primary Home emerald-cyan glow
      mat.color.setHex(0x10b981);
      mat.emissive.setHex(0x059669);
      mat.emissiveIntensity = 1.1;
    } else {
      // Owned residence emerald glow
      mat.color.setHex(0x34d399);
      mat.emissive.setHex(0x10b981);
      mat.emissiveIntensity = 0.75;
    }
  }

  public getCredits(): number {
    return this.credits;
  }

  public addCredits(amount: number, reason?: string): void {
    if (!Number.isFinite(amount) || amount <= 0) return;
    this.credits += Math.round(amount);
    this.saveState();
    if (reason) {
      this.onBanner?.(`+${formatMoney(amount)} · ${reason}`, 3.0);
    }
  }

  public setActiveHome(houseId: string): boolean {
    const house = this.houses.find((h) => h.def.id === houseId);
    if (!house || !house.owned) return false;
    this.activeHomeId = house.def.id;
    for (const h of this.houses) {
      this.syncSignAppearance(h);
    }
    this.saveState();
    this.onBanner?.(`Active Respawn Home: ${house.def.name}`, 3.0);
    return true;
  }

  public getActiveSpawnPoint(): { x: number; y: number; z: number; yaw: number } | null {
    if (!this.activeHomeId) return null;
    const house = this.houses.find((h) => h.def.id === this.activeHomeId && h.owned);
    if (!house) return null;
    return {
      x: house.built.spawnEntryPos.x,
      y: house.built.spawnEntryPos.y,
      z: house.built.spawnEntryPos.z,
      yaw: house.built.spawnEntryYaw,
    };
  }

  public getHouseSpawnTarget(houseId: string): {
    id: string;
    name: string;
    regionId: RegionId;
    x: number;
    y: number;
    z: number;
    yaw: number;
  } | null {
    const house = this.houses.find((h) => h.def.id === houseId);
    if (!house || !house.owned) return null;
    return {
      id: house.def.id,
      name: house.def.name,
      regionId: house.def.regionId,
      x: house.built.spawnEntryPos.x,
      y: house.built.spawnEntryPos.y,
      z: house.built.spawnEntryPos.z,
      yaw: house.built.spawnEntryYaw,
    };
  }

  public spendCredits(amount: number): boolean {
    if (amount <= 0) return true;
    if (this.credits < amount) return false;
    this.credits -= Math.round(amount);
    this.saveState();
    return true;
  }

  public isPositionInsideHouse(pos: THREE.Vector3): boolean {
    for (let i = 0; i < this.houses.length; i++) {
      const b = this.houses[i].built;
      if (
        pos.y >= b.floorY - 0.35 &&
        pos.y <= b.ceilingY + 0.15 &&
        Math.abs(pos.x - b.boundsCenterX) <= b.halfWidthWorld + 0.2 &&
        Math.abs(pos.z - b.boundsCenterZ) <= b.halfDepthWorld + 0.2
      ) {
        return true;
      }
    }
    return false;
  }

  private findInteractionTarget(playerPos: THREE.Vector3): {
    house: ManagedHouse;
    mode: 'buy_or_door' | 'sign';
  } | null {
    let best: { house: ManagedHouse; mode: 'buy_or_door' | 'sign'; dSq: number } | null = null;

    for (let i = 0; i < this.houses.length; i++) {
      const h = this.houses[i];
      const dDoor =
        (playerPos.x - h.built.doorWorldPos.x) ** 2 +
        (playerPos.z - h.built.doorWorldPos.z) ** 2;
      const dyDoor = Math.abs(playerPos.y - h.built.doorWorldPos.y);
      if (dyDoor < 2.8 && dDoor <= 3.35 * 3.35) {
        if (!best || dDoor < best.dSq) {
          best = { house: h, mode: 'buy_or_door', dSq: dDoor };
        }
      }

      const dSign =
        (playerPos.x - h.built.signWorldPos.x) ** 2 +
        (playerPos.z - h.built.signWorldPos.z) ** 2;
      const dySign = Math.abs(playerPos.y - h.built.signWorldPos.y);
      if (dySign < 2.8 && dSign <= 3.2 * 3.2) {
        if (!best || dSign < best.dSq) {
          best = { house: h, mode: 'sign', dSq: dSign };
        }
      }
    }

    return best ? { house: best.house, mode: best.mode } : null;
  }

  public purchaseHouse(house: ManagedHouse): boolean {
    if (house.owned) return false;
    if (this.credits < house.def.price) {
      const short = house.def.price - this.credits;
      this.onBanner?.(
        `Need ${formatMoney(short)} more to buy ${house.def.name}`,
        3.2,
      );
      return false;
    }

    this.credits -= house.def.price;
    house.owned = true;
    house.doorOpen = true;
    this.collision.setBoxEnabled(house.built.doorColliderId, false);

    if (!this.activeHomeId) {
      this.activeHomeId = house.def.id;
    }
    for (const h of this.houses) {
      this.syncSignAppearance(h);
    }
    this.saveState();
    this.sound?.playFlightTakeoff();
    this.onBanner?.(
      `Purchased ${house.def.name} (${formatMoney(house.def.price)})! Walk inside!`,
      4.2,
    );
    return true;
  }

  public tryInteract(playerPos: THREE.Vector3): boolean {
    const target = this.findInteractionTarget(playerPos);
    if (!target) return false;

    const { house, mode } = target;
    if (!house.owned) {
      this.purchaseHouse(house);
      return true;
    }

    if (mode === 'sign' && this.activeHomeId !== house.def.id) {
      this.setActiveHome(house.def.id);
      this.sound?.playGuardDeflect();
      return true;
    }

    house.doorOpen = !house.doorOpen;
    this.collision.setBoxEnabled(house.built.doorColliderId, !house.doorOpen);
    this.sound?.playGuardDeflect();
    this.onBanner?.(
      `${house.def.name}: Door ${house.doorOpen ? 'Opened' : 'Closed'}`,
      2.0,
    );
    return true;
  }

  public update(dt: number, playerPos: THREE.Vector3): void {
    this.insideHouse = null;

    for (let i = 0; i < this.houses.length; i++) {
      const h = this.houses[i];
      const b = h.built;

      const targetAngle = h.doorOpen ? Math.PI * 0.56 : 0;
      h.doorAngle = THREE.MathUtils.damp(h.doorAngle, targetAngle, 12, dt);
      b.doorHinge.rotation.y = h.doorAngle;

      const dx = playerPos.x - b.boundsCenterX;
      const dz = playerPos.z - b.boundsCenterZ;
      const dSq = dx * dx + dz * dz;

      // Distance cull interior furniture for strict 60 FPS (lighting served by InteriorLightPool)
      b.interiorGroup.visible = dSq <= INTERIOR_VISIBLE_RADIUS_SQ;

      if (
        playerPos.y >= b.floorY - 0.35 &&
        playerPos.y <= b.ceilingY + 0.15 &&
        Math.abs(dx) <= b.halfWidthWorld + 0.2 &&
        Math.abs(dz) <= b.halfDepthWorld + 0.2
      ) {
        this.insideHouse = h;
      }
    }

    const target = this.findInteractionTarget(playerPos);
    if (!target) {
      this.activePrompt = null;
      return;
    }

    const { house, mode } = target;
    if (!house.owned) {
      const priceLabel = formatMoney(house.def.price);
      if (this.credits >= house.def.price) {
        this.activePrompt = `E · Buy ${house.def.name} (${priceLabel})`;
      } else {
        this.activePrompt = `${house.def.name} · Costs ${priceLabel} (Need ${formatMoney(house.def.price - this.credits)} more)`;
      }
    } else if (mode === 'sign' && this.activeHomeId !== house.def.id) {
      this.activePrompt = `E · Set ${house.def.name} as Respawn Home`;
    } else {
      this.activePrompt = `E · ${house.doorOpen ? 'Close' : 'Open'} ${house.def.name} Door`;
    }
  }

  public submitInteriorLights(pool: InteriorLightPool): void {
    for (let i = 0; i < this.houses.length; i++) {
      const b = this.houses[i].built;
      if (!b.interiorGroup.visible) continue;
      pool.submit(
        b.lightWorldPos.x,
        b.lightWorldPos.y,
        b.lightWorldPos.z,
        0xffedd5,
        2.3,
        19,
        1.25,
      );
    }
  }

  public getTelemetry(): HomeTelemetry {
    const summaries: OwnedHouseSummary[] = this.houses.map((h) => ({
      id: h.def.id,
      name: h.def.name,
      district: h.def.district,
      regionId: h.def.regionId,
      price: h.def.price,
      owned: h.owned,
      isActiveHome: this.activeHomeId === h.def.id,
      x: h.def.x,
      y: h.built.floorY,
      z: h.def.z,
      style: h.def.style,
    }));

    return {
      credits: this.credits,
      ownedCount: this.houses.filter((h) => h.owned).length,
      totalHouses: this.houses.length,
      activeHomeId: this.activeHomeId,
      insideHouseName: this.insideHouse ? this.insideHouse.def.name : null,
      activePrompt: this.activePrompt,
      houses: summaries,
    };
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
