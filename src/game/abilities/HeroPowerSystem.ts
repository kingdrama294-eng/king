import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { BALANCE } from '../config/BalanceConfig';
import { HeroChoiceOutcome } from '../mission/StorySave';
import { CollisionWorld } from '../physics/CollisionWorld';
import { HeroId, HeroPowerId, HeroPowerSlotState } from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';

export interface HeroPowerDef {
  defaultSlot: number;
  heroId: HeroId;
  powerId: HeroPowerId;
  spareName: string;
  absorbName: string;
  spareCooldown: number;
  absorbCooldown: number;
  callInCooldown: number;
  callInLine: string;
  spareDesc: string;
  absorbDesc: string;
}

export const HERO_POWER_DEFS: readonly HeroPowerDef[] = [
  {
    defaultSlot: 1,
    heroId: 'drake',
    powerId: 'phoenix_cry',
    spareName: BALANCE.heroPowers.drake.spare.name,
    absorbName: BALANCE.heroPowers.drake.absorb.name,
    spareCooldown: BALANCE.heroPowers.drake.spare.cooldownSeconds,
    absorbCooldown: BALANCE.heroPowers.drake.absorb.cooldownSeconds,
    callInCooldown: BALANCE.callIns.drake.cooldownSeconds,
    callInLine: BALANCE.callIns.drake.line,
    spareDesc: BALANCE.heroPowers.drake.spare.description,
    absorbDesc: BALANCE.heroPowers.drake.absorb.description,
  },
  {
    defaultSlot: 2,
    heroId: 'emily',
    powerId: 'blink_surge',
    spareName: BALANCE.heroPowers.emily.spare.name,
    absorbName: BALANCE.heroPowers.emily.absorb.name,
    spareCooldown: BALANCE.heroPowers.emily.spare.cooldownSeconds,
    absorbCooldown: BALANCE.heroPowers.emily.absorb.cooldownSeconds,
    callInCooldown: BALANCE.callIns.emily.cooldownSeconds,
    callInLine: BALANCE.callIns.emily.line,
    spareDesc: BALANCE.heroPowers.emily.spare.description,
    absorbDesc: BALANCE.heroPowers.emily.absorb.description,
  },
  {
    defaultSlot: 3,
    heroId: 'kai',
    powerId: 'hollow_pulse',
    spareName: BALANCE.heroPowers.kai.spare.name,
    absorbName: BALANCE.heroPowers.kai.absorb.name,
    spareCooldown: BALANCE.heroPowers.kai.spare.cooldownSeconds,
    absorbCooldown: BALANCE.heroPowers.kai.absorb.cooldownSeconds,
    callInCooldown: BALANCE.callIns.kai.cooldownSeconds,
    callInLine: BALANCE.callIns.kai.line,
    spareDesc: BALANCE.heroPowers.kai.spare.description,
    absorbDesc: BALANCE.heroPowers.kai.absorb.description,
  },
  {
    defaultSlot: 4,
    heroId: 'brian',
    powerId: 'zero_freeze',
    spareName: BALANCE.heroPowers.brian.spare.name,
    absorbName: BALANCE.heroPowers.brian.absorb.name,
    spareCooldown: BALANCE.heroPowers.brian.spare.cooldownSeconds,
    absorbCooldown: BALANCE.heroPowers.brian.absorb.cooldownSeconds,
    callInCooldown: BALANCE.callIns.brian.cooldownSeconds,
    callInLine: BALANCE.callIns.brian.line,
    spareDesc: BALANCE.heroPowers.brian.spare.description,
    absorbDesc: BALANCE.heroPowers.brian.absorb.description,
  },
  {
    defaultSlot: 5,
    heroId: 'mark',
    powerId: 'vanguard_slam',
    spareName: BALANCE.heroPowers.mark.spare.name,
    absorbName: BALANCE.heroPowers.mark.absorb.name,
    spareCooldown: BALANCE.heroPowers.mark.spare.cooldownSeconds,
    absorbCooldown: BALANCE.heroPowers.mark.absorb.cooldownSeconds,
    callInCooldown: BALANCE.callIns.mark.cooldownSeconds,
    callInLine: BALANCE.callIns.mark.line,
    spareDesc: BALANCE.heroPowers.mark.spare.description,
    absorbDesc: BALANCE.heroPowers.mark.absorb.description,
  },
];

interface ActiveConeVfx {
  group: THREE.Group;
  elapsed: number;
  duration: number;
  maxScale: number;
  is360: boolean;
  rings: THREE.Mesh[];
  mats: THREE.MeshBasicMaterial[];
}

export interface BurningDecoyState {
  active: boolean;
  position: THREE.Vector3;
  remainingSec: number;
  mesh: THREE.Group;
}

export interface PhoenixCryHitResult {
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  range: number;
  halfAngleRad: number;
  damage: number;
  staggerDuration: number;
  knockback: number;
  shattersShields: boolean;
  shattersGlassAndLocks: boolean;
  is360Firestorm: boolean;
  variant: 'resonance' | 'scorched';
}

export interface FlashpointHitResult {
  origin: THREE.Vector3;
  destination: THREE.Vector3;
  blastRadius: number;
  damage: number;
  knockback: number;
  stunDuration: number;
  spawnsDecoy: boolean;
  canCarryCivilian: boolean;
  isChainPyre: boolean;
  maxChains: number;
  chainRange: number;
  variant: 'resonance' | 'scorched';
}

export interface EmberLinkHitResult {
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  range: number;
  maxTargets: number;
  durationSec: number;
  explosionRadius: number;
  explosionDamage: number;
  calmsCreatures: boolean;
  variant: 'resonance' | 'scorched';
}

export interface CallInResult {
  heroId: HeroId;
  line: string;
  colorHex: string;
}

export interface AfterburnResult {
  durationSec: number;
  sprintSpeedMult: number;
  worldTimeScale: number;
  trailDamagePerSec: number;
  trailRadius: number;
  variant: 'resonance';
}

export interface StoppedClockResult {
  durationSec: number;
  damageScale: number;
  variant: 'scorched';
}

export interface VanguardSlamResult {
  origin: THREE.Vector3;
  blastRadius: number;
  damage: number;
  staggerSeconds: number;
  armorBreak: boolean;
  shieldCiviliansDuration: number;
  damageScale: number;
  variant: 'resonance' | 'scorched';
}

/**
 * Rebuilt 4-Slot Hero Power System reading all tuning from BALANCE config.
 * - Distinct Spare (Resonance) and Absorb (Scorched) powers & names.
 * - Auto-equips newly unlocked powers into the first empty slot (1..4).
 * - Supports Alt + slot Ally Call-Ins (spared heroes only) with long cooldowns.
 * - Pooled burning decoy rig for Flashpoint.
 */
export class HeroPowerSystem {
  public readonly root = new THREE.Group();
  private cooldowns = new Map<HeroPowerId, number>();
  private callInCooldowns = new Map<HeroId, number>();
  private activeVfx: ActiveConeVfx[] = [];
  private heroChoices: Record<string, HeroChoiceOutcome> = {};
  private equippedLoadout: (HeroPowerId | null)[] = [null, null, null, null];

  private readonly coneGeo: THREE.ConeGeometry;
  private readonly ringGeo: THREE.TorusGeometry;
  private readonly decoyGeo: THREE.CylinderGeometry;
  private readonly decoyHeadGeo: THREE.SphereGeometry;
  private readonly decoyMat: THREE.MeshBasicMaterial;
  public readonly decoy: BurningDecoyState;

  constructor(scene: THREE.Scene) {
    this.root.name = 'HeroPowerSystemVfx';
    scene.add(this.root);

    this.coneGeo = new THREE.ConeGeometry(1, 1, 20, 1, true);
    this.coneGeo.translate(0, -0.5, 0);
    this.coneGeo.rotateX(-Math.PI / 2);

    this.ringGeo = new THREE.TorusGeometry(0.6, 0.055, 8, 28);

    // Pooled burning decoy for Flashpoint (spared Emily)
    this.decoyGeo = new THREE.CylinderGeometry(0.28, 0.34, 1.35, 10);
    this.decoyHeadGeo = new THREE.SphereGeometry(0.22, 10, 8);
    this.decoyMat = new THREE.MeshBasicMaterial({
      color: 0x14b8a6,
      transparent: true,
      opacity: 0.78,
      wireframe: true,
    });
    const decoyGroup = new THREE.Group();
    const body = new THREE.Mesh(this.decoyGeo, this.decoyMat);
    body.position.y = 0.7;
    const head = new THREE.Mesh(this.decoyHeadGeo, this.decoyMat);
    head.position.y = 1.62;
    decoyGroup.add(body, head);
    decoyGroup.visible = false;
    this.root.add(decoyGroup);
    this.decoy = {
      active: false,
      position: new THREE.Vector3(),
      remainingSec: 0,
      mesh: decoyGroup,
    };
  }

  public syncChoices(
    choices: Record<string, HeroChoiceOutcome>,
    loadout?: (HeroPowerId | null)[],
  ): boolean {
    this.heroChoices = { ...choices };
    if (loadout) {
      this.equippedLoadout = [
        loadout[0] ?? null,
        loadout[1] ?? null,
        loadout[2] ?? null,
        loadout[3] ?? null,
      ];
    }
    // Clean any locked entries & auto-equip newly unlocked powers into first empty slot
    // When all 5 powers are unlocked and 4 slots are already full, do NOT auto-equip the 5th.
    for (let i = 0; i < 4; i++) {
      const pid = this.equippedLoadout[i];
      if (!pid) continue;
      const def = HERO_POWER_DEFS.find((d) => d.powerId === pid);
      const outcome = def ? this.heroChoices[def.heroId] : undefined;
      if (outcome !== 'spared' && outcome !== 'absorbed') {
        this.equippedLoadout[i] = null;
      }
    }
    let overflowed = false;
    for (const def of HERO_POWER_DEFS) {
      const outcome = this.heroChoices[def.heroId];
      if (outcome === 'spared' || outcome === 'absorbed') {
        if (!this.equippedLoadout.includes(def.powerId)) {
          const empty = this.equippedLoadout.indexOf(null);
          if (empty >= 0) {
            this.equippedLoadout[empty] = def.powerId;
          } else {
            overflowed = true;
          }
        }
      }
    }
    return overflowed;
  }

  public hasLoadoutOverflow(): boolean {
    let unlocked = 0;
    for (const def of HERO_POWER_DEFS) {
      const o = this.heroChoices[def.heroId];
      if (o === 'spared' || o === 'absorbed') unlocked++;
    }
    const equippedCount = this.equippedLoadout.filter((x) => x !== null).length;
    return unlocked >= 5 && equippedCount >= 4 && !this.equippedLoadout.includes('vanguard_slam');
  }

  public hasMarkAbsorbedPassive(): boolean {
    return this.heroChoices['mark'] === 'absorbed';
  }

  public getMarkPassiveFlightSpeedMult(): number {
    return this.heroChoices['mark'] === 'absorbed'
      ? BALANCE.heroPowers.mark.absorb.passiveFlightSpeedMult
      : 1.0;
  }

  public getMarkPassiveDamageMult(): number {
    return this.heroChoices['mark'] === 'absorbed'
      ? BALANCE.heroPowers.mark.absorb.damageScale
      : 1.0;
  }

  public getExtraEmberSegments(): number {
    return this.heroChoices['mark'] === 'absorbed'
      ? BALANCE.heroPowers.mark.absorb.extraEmberSegments
      : 0;
  }

  public getEquippedLoadout(): (HeroPowerId | null)[] {
    return [...this.equippedLoadout];
  }

  public getPowerIdInSlot(slot: number): HeroPowerId | null {
    if (slot < 1 || slot > 4) return null;
    return this.equippedLoadout[slot - 1] ?? null;
  }

  public getSlotNumberForPower(powerId: HeroPowerId): number {
    const idx = this.equippedLoadout.indexOf(powerId);
    return idx >= 0 ? idx + 1 : 0;
  }

  public getDef(powerId: HeroPowerId): HeroPowerDef | undefined {
    return HERO_POWER_DEFS.find((d) => d.powerId === powerId);
  }

  public getOutcome(heroId: HeroId): HeroChoiceOutcome | null {
    const c = this.heroChoices[heroId];
    return c === 'spared' || c === 'absorbed' ? c : null;
  }

  public hasAbsorbedPassive(heroId: 'drake' | 'emily' | 'kai'): boolean {
    return this.heroChoices[heroId] === 'absorbed';
  }

  public getAbsorbedCount(): number {
    let count = 0;
    for (const def of HERO_POWER_DEFS) {
      if (this.heroChoices[def.heroId] === 'absorbed') count++;
    }
    return count;
  }

  private buildStateForDef(def: HeroPowerDef, slot: number): HeroPowerSlotState {
    const choice = this.heroChoices[def.heroId];
    const unlocked = choice === 'spared' || choice === 'absorbed';
    const variant: 'none' | 'resonance' | 'scorched' =
      choice === 'spared' ? 'resonance' : choice === 'absorbed' ? 'scorched' : 'none';
    const cd = variant === 'scorched' ? def.absorbCooldown : def.spareCooldown;
    const cdRem = this.cooldowns.get(def.powerId) ?? 0;
    const callInCdRem = this.callInCooldowns.get(def.heroId) ?? 0;
    const canCallIn =
      choice === 'spared' &&
      (def.heroId === 'drake' || def.heroId === 'emily' || def.heroId === 'kai' || def.heroId === 'mark');
    return {
      slot,
      heroId: def.heroId,
      powerId: def.powerId,
      name: variant === 'scorched' ? def.absorbName : def.spareName,
      spareName: def.spareName,
      absorbName: def.absorbName,
      unlocked,
      equipped: this.equippedLoadout.includes(def.powerId),
      variant,
      cooldown: cd,
      cooldownRemaining: Number(cdRem.toFixed(2)),
      callInCooldown: def.callInCooldown,
      callInCooldownRemaining: Number(callInCdRem.toFixed(1)),
      canCallIn,
      callInLine: def.callInLine,
      description: variant === 'scorched' ? def.absorbDesc : def.spareDesc,
    };
  }

  /** Returns the 4 equipped slots (1..4) for the HUD power bar */
  public getSlotStates(): HeroPowerSlotState[] {
    const out: HeroPowerSlotState[] = [];
    for (let i = 0; i < 4; i++) {
      const slotNum = i + 1;
      const pid = this.equippedLoadout[i];
      if (!pid) {
        out.push({
          slot: slotNum,
          heroId: HERO_POWER_DEFS[i]?.heroId ?? 'drake',
          powerId: HERO_POWER_DEFS[i]?.powerId ?? 'phoenix_cry',
          name: 'Empty Slot',
          unlocked: false,
          equipped: false,
          variant: 'none',
          cooldown: 1,
          cooldownRemaining: 0,
          callInCooldown: 1,
          callInCooldownRemaining: 0,
          canCallIn: false,
          description: 'Hold Tab or visit Genome Map in Hale’s lab to equip a power',
        });
        continue;
      }
      const def = this.getDef(pid);
      if (def) out.push(this.buildStateForDef(def, slotNum));
    }
    return out;
  }

  /** Returns all 5 hero power definitions (for Genome Map & Hold Tab quick wheel) */
  public getAllPowerStates(): HeroPowerSlotState[] {
    return HERO_POWER_DEFS.map((def) => {
      const slot = this.getSlotNumberForPower(def.powerId);
      return this.buildStateForDef(def, slot || def.defaultSlot);
    });
  }

  public isSlotUnlocked(slot: number): boolean {
    const pid = this.getPowerIdInSlot(slot);
    if (!pid) return false;
    const def = this.getDef(pid);
    if (!def) return false;
    const c = this.heroChoices[def.heroId];
    return c === 'spared' || c === 'absorbed';
  }

  public canCallInSlot(slot: number): boolean {
    const pid = this.getPowerIdInSlot(slot);
    if (!pid) return false;
    const def = this.getDef(pid);
    if (!def) return false;
    if (this.heroChoices[def.heroId] !== 'spared') return false;
    if (def.heroId !== 'drake' && def.heroId !== 'emily' && def.heroId !== 'kai' && def.heroId !== 'mark') {
      return false;
    }
    return (this.callInCooldowns.get(def.heroId) ?? 0) <= 0;
  }

  public consumeCallInCooldown(heroId: HeroId): CallInResult | null {
    const def = HERO_POWER_DEFS.find((d) => d.heroId === heroId);
    if (!def) return null;
    if (this.heroChoices[heroId] !== 'spared') return null;
    if ((this.callInCooldowns.get(heroId) ?? 0) > 0) return null;
    this.callInCooldowns.set(heroId, def.callInCooldown);
    const cfg = BALANCE.callIns[heroId];
    return {
      heroId,
      line: cfg.line,
      colorHex: cfg.colorHex,
    };
  }

  public spawnDecoy(pos: THREE.Vector3, durationSec: number): void {
    this.decoy.active = true;
    this.decoy.position.copy(pos);
    this.decoy.remainingSec = durationSec;
    this.decoy.mesh.position.set(pos.x, pos.y, pos.z);
    this.decoy.mesh.visible = true;
  }

  public triggerPhoenixCry(
    playerPos: THREE.Vector3,
    forwardDir: THREE.Vector3,
    sound: SoundEffects,
    particles: ParticleEffects,
  ): PhoenixCryHitResult | null {
    const choice = this.heroChoices['drake'];
    if (choice !== 'spared' && choice !== 'absorbed') return null;
    const def = HERO_POWER_DEFS[0];
    if ((this.cooldowns.get(def.powerId) ?? 0) > 0) return null;

    const isScorched = choice === 'absorbed';
    const spareCfg = BALANCE.heroPowers.drake.spare;
    const absorbCfg = BALANCE.heroPowers.drake.absorb;
    this.cooldowns.set(
      def.powerId,
      isScorched ? absorbCfg.cooldownSeconds : spareCfg.cooldownSeconds,
    );

    const dir = forwardDir.clone().normalize();
    const origin = playerPos.clone().add(new THREE.Vector3(0, 1.35, 0));

    if (isScorched) {
      // KLAXON INFERNO: 360-degree sonic firestorm
      this.spawnFirestormVfx(origin, absorbCfg.radiusMeters, particles);
      sound.playDrakeRumble();
      sound.playRebirthFlame();
      return {
        origin,
        direction: dir,
        range: absorbCfg.radiusMeters,
        halfAngleRad: Math.PI,
        damage: absorbCfg.damage,
        staggerDuration: absorbCfg.staggerSeconds,
        knockback: absorbCfg.knockback,
        shattersShields: true,
        shattersGlassAndLocks: true,
        is360Firestorm: true,
        variant: 'scorched',
      };
    }

    // PHOENIX CRY: cone of sonic fire
    this.spawnPhoenixCryVfx(origin, dir, spareCfg.rangeMeters, spareCfg.halfAngleRad, particles);
    sound.playDrakeRumble();
    sound.playHeavyChunkHit();
    return {
      origin,
      direction: dir,
      range: spareCfg.rangeMeters,
      halfAngleRad: spareCfg.halfAngleRad,
      damage: spareCfg.damage,
      staggerDuration: spareCfg.staggerSeconds,
      knockback: spareCfg.knockback,
      shattersShields: true,
      shattersGlassAndLocks: true,
      is360Firestorm: false,
      variant: 'resonance',
    };
  }

  private spawnFirestormVfx(
    origin: THREE.Vector3,
    radius: number,
    particles: ParticleEffects,
  ): void {
    const group = new THREE.Group();
    group.position.copy(origin);
    const mats: THREE.MeshBasicMaterial[] = [];
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 1 ? 0xef4444 : 0x991b1b,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      mats.push(mat);
      const ring = new THREE.Mesh(this.ringGeo, mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = (i - 1) * 0.55;
      group.add(ring);
      rings.push(ring);
    }
    this.root.add(group);
    this.activeVfx.push({
      group,
      elapsed: 0,
      duration: 0.72,
      maxScale: radius,
      is360: true,
      rings,
      mats,
    });
    particles.emitBurst(origin, 48, 0xdc2626, 16, 0.7, 3.0, 2.0);
    particles.emitBurst(origin, 26, 0x18181b, 12, 0.65, 2.0, 1.5);
  }

  private spawnPhoenixCryVfx(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    halfAngleRad: number,
    particles: ParticleEffects,
  ): void {
    const group = new THREE.Group();
    group.position.copy(origin);
    group.lookAt(origin.x + dir.x * 10, origin.y + dir.y * 10, origin.z + dir.z * 10);

    const mats: THREE.MeshBasicMaterial[] = [];
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    mats.push(coneMat);

    const radiusEnd = Math.tan(halfAngleRad) * range;
    const cone = new THREE.Mesh(this.coneGeo, coneMat);
    cone.scale.set(radiusEnd * 0.25, radiusEnd * 0.25, range * 0.25);
    group.add(cone);

    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: i === 1 ? 0xe0f2fe : 0xbae6fd,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      mats.push(rMat);
      const ring = new THREE.Mesh(this.ringGeo, rMat);
      ring.position.z = 1.2 + i * 2.2;
      group.add(ring);
      rings.push(ring);
    }

    this.root.add(group);
    this.activeVfx.push({
      group,
      elapsed: 0,
      duration: 0.62,
      maxScale: radiusEnd,
      is360: false,
      rings,
      mats,
    });

    const burstOrigin = origin.clone().addScaledVector(dir, 3.2);
    particles.emitBurst(burstOrigin, 28, 0xfbbf24, 13.5, 0.55, 3.5, 1.2);
    particles.emitBurst(burstOrigin, 14, 0xbae6fd, 10.5, 0.48, 1.5, 0.8);
  }

  public triggerFlashpoint(
    playerPos: THREE.Vector3,
    direction: THREE.Vector3,
    collisionWorld: CollisionWorld,
    sound: SoundEffects,
    particles: ParticleEffects,
  ): FlashpointHitResult | null {
    const choice = this.heroChoices['emily'];
    if (choice !== 'spared' && choice !== 'absorbed') return null;

    const def = HERO_POWER_DEFS[1];
    if ((this.cooldowns.get(def.powerId) ?? 0) > 0) return null;

    const isScorched = choice === 'absorbed';
    const spareCfg = BALANCE.heroPowers.emily.spare;
    const absorbCfg = BALANCE.heroPowers.emily.absorb;
    this.cooldowns.set(
      def.powerId,
      isScorched ? absorbCfg.cooldownSeconds : spareCfg.cooldownSeconds,
    );

    const dir = direction.clone();
    if (dir.lengthSq() < 0.0001) dir.set(0, 0, -1);
    dir.normalize();

    const maxRange = spareCfg.rangeMeters;
    const rayOrigin = playerPos.clone().add(new THREE.Vector3(0, 1.1, 0));
    const wallHit = collisionWorld.raycastWorld(rayOrigin, dir, maxRange);
    const travelDist = wallHit ? Math.max(0.8, wallHit.distance - 1.1) : maxRange;

    const destination = playerPos.clone().addScaledVector(dir, travelDist);
    const groundY = collisionWorld.getTerrainY(destination.x, destination.z);
    if (destination.y < groundY) {
      destination.y = groundY + 0.05;
    }

    const originBurst = playerPos.clone().add(new THREE.Vector3(0, 1.1, 0));
    const destBurst = destination.clone().add(new THREE.Vector3(0, 1.1, 0));

    if (!isScorched) {
      this.spawnDecoy(playerPos, spareCfg.decoyDurationSeconds);
      particles.emitBurst(originBurst, 30, 0x14b8a6, 12.0, 0.55, 3.0, 1.3);
      particles.emitBurst(originBurst, 22, 0xfbbf24, 11.0, 0.58, 4.2, 1.1);
      particles.emitBurst(destBurst, 18, 0x5eead4, 8.5, 0.36, 1.5, 0.9);
      sound.playEmilyTeleport();
      sound.playGlassCascadeShatter();
      return {
        origin: originBurst,
        destination,
        blastRadius: spareCfg.blastRadiusMeters,
        damage: spareCfg.damage,
        knockback: spareCfg.knockback,
        stunDuration: spareCfg.stunSeconds,
        spawnsDecoy: true,
        canCarryCivilian: true,
        isChainPyre: false,
        maxChains: 1,
        chainRange: spareCfg.rangeMeters,
        variant: 'resonance',
      };
    }

    // BLINK PYRE: chain-teleport between up to 3 enemies, exploding at each
    particles.emitBurst(originBurst, 36, 0x991b1b, 14.0, 0.65, 2.5, 1.9);
    particles.emitBurst(destBurst, 20, 0xdc2626, 9.0, 0.38, 1.5, 1.1);
    sound.playEmilyTeleport();
    sound.playHeavyChunkHit();
    return {
      origin: originBurst,
      destination,
      blastRadius: absorbCfg.blastRadiusMeters,
      damage: absorbCfg.damagePerBlast,
      knockback: absorbCfg.knockback,
      stunDuration: absorbCfg.stunSeconds,
      spawnsDecoy: false,
      canCarryCivilian: false,
      isChainPyre: true,
      maxChains: absorbCfg.maxChains,
      chainRange: absorbCfg.chainRangeMeters,
      variant: 'scorched',
    };
  }

  public triggerEmberLink(
    playerPos: THREE.Vector3,
    aimDir: THREE.Vector3,
    sound: SoundEffects,
    particles: ParticleEffects,
  ): EmberLinkHitResult | null {
    const choice = this.heroChoices['kai'];
    if (choice !== 'spared' && choice !== 'absorbed') return null;

    const def = HERO_POWER_DEFS[2];
    if ((this.cooldowns.get(def.powerId) ?? 0) > 0) return null;

    const isScorched = choice === 'absorbed';
    const spareCfg = BALANCE.heroPowers.kai.spare;
    const absorbCfg = BALANCE.heroPowers.kai.absorb;
    this.cooldowns.set(
      def.powerId,
      isScorched ? absorbCfg.cooldownSeconds : spareCfg.cooldownSeconds,
    );

    const dir = aimDir.clone().normalize();
    const origin = playerPos.clone().add(new THREE.Vector3(0, 1.35, 0));

    for (let i = 1; i <= 4; i++) {
      const p = origin.clone().addScaledVector(dir, i * 2.8);
      particles.emitBurst(
        p,
        10,
        isScorched ? 0x991b1b : i % 2 === 0 ? 0xfbbf24 : 0xa855f7,
        5.5,
        0.48,
        0.8,
        0.9,
      );
    }
    sound.playGlassCascadeShatter();

    return {
      origin,
      direction: dir,
      range: isScorched ? absorbCfg.rangeMeters : spareCfg.rangeMeters,
      maxTargets: isScorched ? absorbCfg.maxTargets : spareCfg.maxTargets,
      durationSec: isScorched ? absorbCfg.durationSeconds : spareCfg.durationSeconds,
      explosionRadius: isScorched ? absorbCfg.explosionRadiusMeters : 0,
      explosionDamage: isScorched ? absorbCfg.explosionDamage : 0,
      calmsCreatures: !isScorched,
      variant: isScorched ? 'scorched' : 'resonance',
    };
  }

  public getPassiveSpeedMultiplier(): number {
    return this.heroChoices['brian'] === 'absorbed'
      ? BALANCE.heroPowers.brian.absorb.passiveSpeedMult
      : 1.0;
  }

  public hasBothAfterburnAndPhoenixCry(): boolean {
    const brian = this.heroChoices['brian'];
    const drake = this.heroChoices['drake'];
    return brian === 'spared' && (drake === 'spared' || drake === 'absorbed');
  }

  public triggerBrianPower(
    playerPos: THREE.Vector3,
    sound: SoundEffects,
    particles: ParticleEffects,
  ): { kind: 'afterburn'; res: AfterburnResult } | { kind: 'stopped_clock'; res: StoppedClockResult } | null {
    const choice = this.heroChoices['brian'];
    if (choice !== 'spared' && choice !== 'absorbed') return null;

    const def = HERO_POWER_DEFS[3];
    if ((this.cooldowns.get(def.powerId) ?? 0) > 0) return null;

    if (choice === 'spared') {
      const cfg = BALANCE.heroPowers.brian.spare;
      this.cooldowns.set(def.powerId, cfg.cooldownSeconds);
      particles.emitBurst(playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 28, 0xfacc15, 11.0, 0.45, 2.0, 1.2);
      particles.spawnShockwave(playerPos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0xf97316, 0.8, 7.5, 0.35);
      sound.playFlightTakeoff();
      sound.playFireCast();
      return {
        kind: 'afterburn',
        res: {
          durationSec: cfg.durationSeconds,
          sprintSpeedMult: cfg.sprintSpeedMult,
          worldTimeScale: cfg.worldTimeScale,
          trailDamagePerSec: cfg.trailDamagePerSec,
          trailRadius: cfg.trailRadiusMeters,
          variant: 'resonance',
        },
      };
    }

    const cfg = BALANCE.heroPowers.brian.absorb;
    this.cooldowns.set(def.powerId, cfg.cooldownSeconds);
    particles.emitBurst(playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 36, 0xef4444, 14.0, 0.65, 1.0, 1.5);
    particles.spawnShockwave(playerPos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0xdc2626, 1.2, 22.0, 0.65);
    sound.playTimeFreezeSnap();
    return {
      kind: 'stopped_clock',
      res: {
        durationSec: cfg.durationSeconds,
        damageScale: cfg.damageScale,
        variant: 'scorched',
      },
    };
  }

  public triggerVanguardSlam(
    playerPos: THREE.Vector3,
    groundY: number,
    sound: SoundEffects,
    particles: ParticleEffects,
  ): VanguardSlamResult | null {
    const choice = this.heroChoices['mark'];
    if (choice !== 'spared' && choice !== 'absorbed') return null;

    const def = HERO_POWER_DEFS[4];
    if ((this.cooldowns.get(def.powerId) ?? 0) > 0) return null;

    const altitudeAboveGround = Math.max(0, playerPos.y - groundY);
    const isScorched = choice === 'absorbed';
    const spareCfg = BALANCE.heroPowers.mark.spare;
    const absorbCfg = BALANCE.heroPowers.mark.absorb;

    const minAlt = isScorched ? absorbCfg.minAltitudeMeters : spareCfg.minAltitudeMeters;
    const impactScale = altitudeAboveGround >= minAlt ? 1.0 : 0.65;
    this.cooldowns.set(
      def.powerId,
      isScorched ? absorbCfg.cooldownSeconds : spareCfg.cooldownSeconds,
    );

    const impactPos = new THREE.Vector3(playerPos.x, groundY + 0.25, playerPos.z);
    if (isScorched) {
      const altBonus = Math.min(1.35, 0.75 + altitudeAboveGround / 65);
      const radius = absorbCfg.blastRadiusMeters * altBonus;
      const damage = absorbCfg.damage * impactScale * altBonus;
      particles.spawnShockwave(impactPos, 0xef4444, 1.5, radius, 0.62);
      particles.spawnShockwave(impactPos.clone().add(new THREE.Vector3(0, 0.35, 0)), 0x18181b, 1.0, radius * 0.8, 0.55);
      particles.emitBurst(impactPos, 54, 0xdc2626, 18.0, 0.78, 5.0, 2.2);
      particles.emitBurst(impactPos, 28, 0x27272a, 14.0, 0.7, 3.0, 1.6);
      sound.playHeavyChunkHit();
      sound.playRebirthFlame();
      return {
        origin: impactPos,
        blastRadius: radius,
        damage,
        staggerSeconds: absorbCfg.staggerSeconds,
        armorBreak: true,
        shieldCiviliansDuration: 0,
        damageScale: absorbCfg.damageScale,
        variant: 'scorched',
      };
    }

    const radius = spareCfg.blastRadiusMeters * impactScale;
    const damage = spareCfg.damage * impactScale;
    particles.spawnShockwave(impactPos, 0x38bdf8, 1.2, radius, 0.56);
    particles.spawnShockwave(impactPos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xfbbf24, 0.9, radius * 0.72, 0.48);
    particles.emitBurst(impactPos, 42, 0x38bdf8, 15.0, 0.65, 4.0, 1.6);
    particles.emitBurst(impactPos, 24, 0xfbbf24, 12.0, 0.6, 3.0, 1.2);
    sound.playHeavyChunkHit();
    sound.playFlightTakeoff();
    return {
      origin: impactPos,
      blastRadius: radius,
      damage,
      staggerSeconds: spareCfg.staggerSeconds,
      armorBreak: false,
      shieldCiviliansDuration: spareCfg.shieldDurationSeconds,
      damageScale: 1.0,
      variant: 'resonance',
    };
  }

  public update(dt: number): void {
    for (const [id, rem] of this.cooldowns.entries()) {
      const next = Math.max(0, rem - dt);
      if (next <= 0) this.cooldowns.delete(id);
      else this.cooldowns.set(id, next);
    }
    for (const [heroId, rem] of this.callInCooldowns.entries()) {
      const next = Math.max(0, rem - dt);
      if (next <= 0) this.callInCooldowns.delete(heroId);
      else this.callInCooldowns.set(heroId, next);
    }

    if (this.decoy.active) {
      this.decoy.remainingSec -= dt;
      this.decoy.mesh.rotation.y += dt * 2.8;
      this.decoyMat.opacity = Math.max(0.15, Math.min(0.85, this.decoy.remainingSec * 0.5));
      if (this.decoy.remainingSec <= 0) {
        this.decoy.active = false;
        this.decoy.mesh.visible = false;
      }
    }

    for (let i = this.activeVfx.length - 1; i >= 0; i--) {
      const v = this.activeVfx[i];
      v.elapsed += dt;
      const t = Math.min(1, v.elapsed / v.duration);
      if (v.is360) {
        for (let r = 0; r < v.rings.length; r++) {
          const ring = v.rings[r];
          const rs = 0.8 + t * (v.maxScale * (1.25 + r * 0.25));
          ring.scale.setScalar(rs);
          v.mats[r].opacity = Math.max(0, 0.92 * (1 - t));
        }
      } else {
        const cone = v.group.children[0] as THREE.Mesh;
        const s = 0.25 + t * 0.95;
        cone.scale.set(v.maxScale * s * 0.72, v.maxScale * s * 0.72, v.maxScale * 1.45 * s);
        v.mats[0].opacity = Math.max(0, 0.65 * (1 - t));
        for (let r = 0; r < v.rings.length; r++) {
          const ring = v.rings[r];
          ring.position.z = 1.0 + (r * 2.4 + t * 14);
          const rs = 0.8 + t * (2.6 + r * 0.9);
          ring.scale.setScalar(rs);
          v.mats[r + 1].opacity = Math.max(0, 0.92 * (1 - t));
        }
      }

      if (t >= 1) {
        this.root.remove(v.group);
        v.mats.forEach((m) => m.dispose());
        this.activeVfx.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    for (const v of this.activeVfx) {
      this.root.remove(v.group);
      v.mats.forEach((m) => m.dispose());
    }
    this.activeVfx.length = 0;
    this.coneGeo.dispose();
    this.ringGeo.dispose();
    this.decoyGeo.dispose();
    this.decoyHeadGeo.dispose();
    this.decoyMat.dispose();
    this.root.parent?.remove(this.root);
  }
}
