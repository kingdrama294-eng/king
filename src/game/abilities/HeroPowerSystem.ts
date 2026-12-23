import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { HeroChoiceOutcome } from '../mission/StorySave';
import { CollisionWorld } from '../physics/CollisionWorld';
import { HeroId, HeroPowerId, HeroPowerSlotState } from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';

export interface HeroPowerDef {
  slot: number;
  heroId: HeroId;
  powerId: HeroPowerId;
  name: string;
  cooldown: number;
  resonanceCooldown?: number;
  scorchedCooldown?: number;
  resonanceDesc: string;
  scorchedDesc: string;
}

export const HERO_POWER_DEFS: readonly HeroPowerDef[] = [
  {
    slot: 1,
    heroId: 'drake',
    powerId: 'phoenix_cry',
    name: 'Phoenix Cry',
    cooldown: 5.5,
    resonanceDesc: 'Sonic fire cone · Strong stagger, stuns enemies',
    scorchedDesc: 'Dark flame cone · Massive damage, wider blast',
  },
  {
    slot: 2,
    heroId: 'emily',
    powerId: 'blink_surge',
    name: 'Flashpoint',
    cooldown: 3.5,
    resonanceCooldown: 3.5,
    scorchedCooldown: 7.5,
    resonanceDesc: '15m blink · Teal/gold flame burst, knockback & stun',
    scorchedDesc: '15m blink · Dark red blast, huge radius & heavy damage',
  },
  {
    slot: 3,
    heroId: 'kai',
    powerId: 'hollow_pulse',
    name: 'Ember Link',
    cooldown: 8.0,
    resonanceCooldown: 8.0,
    scorchedCooldown: 10.5,
    resonanceDesc: 'Seize enemy (9.5s) · Purple/gold fire, releases dazed or calms creatures',
    scorchedDesc: 'Seize enemy (5s) · Dark red fire, explodes on expiry',
  },
  {
    slot: 4,
    heroId: 'brian',
    powerId: 'zero_freeze',
    name: 'Zero Second',
    cooldown: 9.0,
    resonanceDesc: 'Localized time slow bubble',
    scorchedDesc: 'Chrono-snap strike · Massive delay damage',
  },
  {
    slot: 5,
    heroId: 'mark',
    powerId: 'vanguard_slam',
    name: 'Vanguard Slam',
    cooldown: 8.0,
    resonanceDesc: 'Shockwave landing · Knocks back & shields',
    scorchedDesc: 'Meteor crash · Devastating crater impact',
  },
];

interface ActiveConeVfx {
  group: THREE.Group;
  elapsed: number;
  duration: number;
  maxScale: number;
  rings: THREE.Mesh[];
  mats: THREE.MeshBasicMaterial[];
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
  variant: 'resonance' | 'scorched';
}

export interface FlashpointHitResult {
  origin: THREE.Vector3;
  destination: THREE.Vector3;
  blastRadius: number;
  damage: number;
  knockback: number;
  stunDuration: number;
  variant: 'resonance' | 'scorched';
}

export interface EmberLinkHitResult {
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  range: number;
  durationSec: number;
  explosionRadius: number;
  explosionDamage: number;
  calmsCreatures: boolean;
  variant: 'resonance' | 'scorched';
}

/**
 * Reusable 5-slot Hero Power manager (Phoenix Cry + 4 future boss powers).
 * Tracks unlock state, Resonance (spared) vs Scorched (absorbed) variants,
 * cooldowns, and spawns cone VFX for Phoenix Cry.
 */
export class HeroPowerSystem {
  public readonly root = new THREE.Group();
  private cooldowns = new Map<HeroPowerId, number>();
  private activeVfx: ActiveConeVfx[] = [];
  private heroChoices: Record<string, HeroChoiceOutcome> = {};

  private readonly coneGeo: THREE.ConeGeometry;
  private readonly ringGeo: THREE.TorusGeometry;

  constructor(scene: THREE.Scene) {
    this.root.name = 'HeroPowerSystemVfx';
    scene.add(this.root);
    // Open-ended cone oriented along +Z
    this.coneGeo = new THREE.ConeGeometry(1, 1, 20, 1, true);
    this.coneGeo.translate(0, -0.5, 0);
    this.coneGeo.rotateX(-Math.PI / 2);

    this.ringGeo = new THREE.TorusGeometry(0.6, 0.055, 8, 28);
  }

  public syncChoices(choices: Record<string, HeroChoiceOutcome>): void {
    this.heroChoices = { ...choices };
  }

  public getSlotStates(): HeroPowerSlotState[] {
    return HERO_POWER_DEFS.map((def) => {
      const choice = this.heroChoices[def.heroId];
      const unlocked = choice === 'spared' || choice === 'absorbed';
      const variant: 'none' | 'resonance' | 'scorched' =
        choice === 'spared'
          ? 'resonance'
          : choice === 'absorbed'
            ? 'scorched'
            : 'none';
      const cdRem = this.cooldowns.get(def.powerId) ?? 0;
      const effectiveCd =
        variant === 'scorched'
          ? def.scorchedCooldown ?? def.cooldown
          : def.resonanceCooldown ?? def.cooldown;
      return {
        slot: def.slot,
        heroId: def.heroId,
        powerId: def.powerId,
        name: def.name,
        unlocked,
        variant,
        cooldown: effectiveCd,
        cooldownRemaining: Number(cdRem.toFixed(2)),
        description:
          variant === 'scorched' ? def.scorchedDesc : def.resonanceDesc,
      };
    });
  }

  public isSlotUnlocked(slot: number): boolean {
    const def = HERO_POWER_DEFS.find((d) => d.slot === slot);
    if (!def) return false;
    const c = this.heroChoices[def.heroId];
    return c === 'spared' || c === 'absorbed';
  }

  /**
   * Fires Phoenix Cry (Slot 1) in front of the player.
   * Returns hit volume parameters so the engine can apply damage/stagger/shield shatter.
   */
  public triggerPhoenixCry(
    playerPos: THREE.Vector3,
    forwardDir: THREE.Vector3,
    sound: SoundEffects,
    particles: ParticleEffects,
  ): PhoenixCryHitResult | null {
    const choice = this.heroChoices['drake'];
    if (choice !== 'spared' && choice !== 'absorbed') return null;

    const def = HERO_POWER_DEFS[0];
    const cd = this.cooldowns.get(def.powerId) ?? 0;
    if (cd > 0) return null;

    this.cooldowns.set(def.powerId, def.cooldown);
    const isScorched = choice === 'absorbed';
    const variant: 'resonance' | 'scorched' = isScorched
      ? 'scorched'
      : 'resonance';

    const dir = forwardDir.clone().normalize();
    const origin = playerPos.clone().add(new THREE.Vector3(0, 1.35, 0));

    const range = isScorched ? 21 : 17;
    const halfAngleRad = isScorched ? 0.78 : 0.62; // ~45° vs ~35°
    const damage = isScorched ? 64 : 28;
    const staggerDuration = isScorched ? 1.1 : 3.2;
    const knockback = isScorched ? 18 : 14;

    this.spawnPhoenixCryVfx(origin, dir, range, halfAngleRad, isScorched, particles);
    sound.playDrakeRumble();
    sound.playHeavyChunkHit();

    return {
      origin,
      direction: dir,
      range,
      halfAngleRad,
      damage,
      staggerDuration,
      knockback,
      shattersShields: true,
      variant,
    };
  }

  private spawnPhoenixCryVfx(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    halfAngleRad: number,
    isScorched: boolean,
    particles: ParticleEffects,
  ): void {
    const group = new THREE.Group();
    group.position.copy(origin);
    group.lookAt(origin.x + dir.x * 10, origin.y + dir.y * 10, origin.z + dir.z * 10);

    const primaryColor = isScorched ? 0x991b1b : 0xf59e0b;
    const secondaryColor = isScorched ? 0x111111 : 0xe0f2fe;
    const mats: THREE.MeshBasicMaterial[] = [];

    const coneMat = new THREE.MeshBasicMaterial({
      color: primaryColor,
      transparent: true,
      opacity: isScorched ? 0.68 : 0.56,
      blending: isScorched ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    mats.push(coneMat);

    const radiusEnd = Math.tan(halfAngleRad) * range;
    const cone = new THREE.Mesh(this.coneGeo, coneMat);
    cone.scale.set(radiusEnd * 0.25, radiusEnd * 0.25, range * 0.25);
    group.add(cone);

    // 3 expanding sonic/ember rings travelling down the cone
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: i === 1 ? secondaryColor : isScorched ? 0xef4444 : 0xbae6fd,
        transparent: true,
        opacity: 0.9,
        blending: isScorched ? THREE.NormalBlending : THREE.AdditiveBlending,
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
      rings,
      mats,
    });

    const burstOrigin = origin.clone().addScaledVector(dir, 3.2);
    particles.emitBurst(
      burstOrigin,
      isScorched ? 34 : 28,
      isScorched ? 0xdc2626 : 0xfbbf24,
      13.5,
      0.55,
      3.5,
      1.2,
    );
    particles.emitBurst(
      burstOrigin,
      14,
      isScorched ? 0x18181b : 0xbae6fd,
      10.5,
      0.48,
      1.5,
      0.8,
    );
  }

  /**
   * Fires Flashpoint (Slot 2): ~15m short-range teleport in aim/movement
   * direction, blocked by walls via CollisionWorld.raycastWorld, leaving a
   * flame explosion at the vanished origin spot.
   */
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
    const cd = this.cooldowns.get(def.powerId) ?? 0;
    if (cd > 0) return null;

    const isScorched = choice === 'absorbed';
    const variant: 'resonance' | 'scorched' = isScorched ? 'scorched' : 'resonance';
    const effectiveCd = isScorched
      ? def.scorchedCooldown ?? 7.5
      : def.resonanceCooldown ?? 3.5;
    this.cooldowns.set(def.powerId, effectiveCd);

    const dir = direction.clone();
    if (dir.lengthSq() < 0.0001) dir.set(0, 0, -1);
    dir.normalize();

    const maxRange = 15;
    const rayOrigin = playerPos.clone().add(new THREE.Vector3(0, 1.1, 0));
    const wallHit = collisionWorld.raycastWorld(rayOrigin, dir, maxRange);
    const travelDist = wallHit ? Math.max(0.8, wallHit.distance - 1.1) : maxRange;

    const destination = playerPos.clone().addScaledVector(dir, travelDist);
    // Keep player slightly above terrain/floor if blinking downward
    const groundY = collisionWorld.getTerrainY(destination.x, destination.z);
    if (destination.y < groundY) {
      destination.y = groundY + 0.05;
    }

    const originBurst = playerPos.clone().add(new THREE.Vector3(0, 1.1, 0));
    const destBurst = destination.clone().add(new THREE.Vector3(0, 1.1, 0));

    const blastRadius = isScorched ? 9.5 : 6.0;
    const damage = isScorched ? 92 : 34;
    const knockback = isScorched ? 16 : 22;
    const stunDuration = isScorched ? 1.2 : 2.8;

    // Vanished-spot flame explosion
    if (isScorched) {
      particles.emitBurst(originBurst, 46, 0x991b1b, 14.5, 0.72, 2.5, 2.2);
      particles.emitBurst(originBurst, 28, 0x18181b, 10.0, 0.65, 1.5, 1.8);
      particles.emitBurst(originBurst, 18, 0xef4444, 16.0, 0.52, 4.0, 1.4);
    } else {
      particles.emitBurst(originBurst, 30, 0x14b8a6, 12.0, 0.55, 3.0, 1.3);
      particles.emitBurst(originBurst, 22, 0xfbbf24, 11.0, 0.58, 4.2, 1.1);
    }

    // Arrival teal/gold or crimson flash
    particles.emitBurst(destBurst, isScorched ? 20 : 18, isScorched ? 0xdc2626 : 0x5eead4, 8.5, 0.36, 1.5, 0.9);
    sound.playEmilyTeleport();
    if (isScorched) {
      sound.playHeavyChunkHit();
    } else {
      sound.playGlassCascadeShatter();
    }

    return {
      origin: originBurst,
      destination,
      blastRadius,
      damage,
      knockback,
      stunDuration,
      variant,
    };
  }

  /**
   * Fires Ember Link (Slot 3): aims forward to seize control of an enemy
   * with purple/gold fire (Resonance: longer control, dazed safe release,
   * calms frightened/enraged creatures) or dark red fire (Scorched: shorter
   * control, explodes in damaging flame when it ends).
   */
  public triggerEmberLink(
    playerPos: THREE.Vector3,
    aimDir: THREE.Vector3,
    sound: SoundEffects,
    particles: ParticleEffects,
  ): EmberLinkHitResult | null {
    const choice = this.heroChoices['kai'];
    if (choice !== 'spared' && choice !== 'absorbed') return null;

    const def = HERO_POWER_DEFS[2];
    const cd = this.cooldowns.get(def.powerId) ?? 0;
    if (cd > 0) return null;

    const isScorched = choice === 'absorbed';
    const variant: 'resonance' | 'scorched' = isScorched ? 'scorched' : 'resonance';
    const effectiveCd = isScorched
      ? def.scorchedCooldown ?? 10.5
      : def.resonanceCooldown ?? 8.0;
    this.cooldowns.set(def.powerId, effectiveCd);

    const dir = aimDir.clone().normalize();
    const origin = playerPos.clone().add(new THREE.Vector3(0, 1.35, 0));
    const range = 26;
    const durationSec = isScorched ? 5.0 : 9.5;
    const explosionRadius = isScorched ? 7.5 : 0;
    const explosionDamage = isScorched ? 85 : 0;

    // Emit psychic-fire link tether burst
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
      range,
      durationSec,
      explosionRadius,
      explosionDamage,
      calmsCreatures: !isScorched,
      variant,
    };
  }

  public update(dt: number): void {
    for (const [id, rem] of this.cooldowns.entries()) {
      const next = Math.max(0, rem - dt);
      if (next <= 0) this.cooldowns.delete(id);
      else this.cooldowns.set(id, next);
    }

    for (let i = this.activeVfx.length - 1; i >= 0; i--) {
      const v = this.activeVfx[i];
      v.elapsed += dt;
      const t = Math.min(1, v.elapsed / v.duration);
      const cone = v.group.children[0] as THREE.Mesh;
      const s = 0.25 + t * 0.95;
      cone.scale.set(v.maxScale * s * 0.72, v.maxScale * s * 0.72, (v.maxScale * 1.45) * s);
      v.mats[0].opacity = Math.max(0, 0.65 * (1 - t));

      for (let r = 0; r < v.rings.length; r++) {
        const ring = v.rings[r];
        ring.position.z = 1.0 + (r * 2.4 + t * 14);
        const rs = 0.8 + t * (2.6 + r * 0.9);
        ring.scale.setScalar(rs);
        v.mats[r + 1].opacity = Math.max(0, 0.92 * (1 - t));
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
    this.root.parent?.remove(this.root);
  }
}
