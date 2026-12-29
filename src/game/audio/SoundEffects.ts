import {
  AudioEngine,
  EngineVehicleCandidate,
  SirenCandidate,
  SpatialPos,
} from './AudioEngine';
import { AudioBusVolumes, DEFAULT_AUDIO_VOLUMES } from './SoundManifest';

const CASUAL_CHATTER_IDS = [
  'phx_chatter_casual_1',
  'phx_chatter_casual_2',
  'phx_chatter_casual_3',
] as const;

const EXCITED_CHATTER_IDS = [
  'chatter_hell_yeah',
  'phx_chatter_casual_3',
  'phx_chatter_casual_2',
] as const;

const PANIC_CHATTER_IDS = [
  'phx_chatter_panic_1',
  'phx_chatter_panic_2',
] as const;

const HARD_FOOTSTEP_IDS = [
  'phx_footstep_hard_1',
  'phx_footstep_hard_2',
] as const;

const SOFT_FOOTSTEP_IDS = [
  'phx_footstep_soft_1',
  'phx_footstep_soft_2',
] as const;

const HORN_IDS = ['horn_single', 'horn_double'] as const;

/**
 * High-level game audio facade powered by the Web Audio API mixer & manifest.
 * Preserves backwards-compatible method signatures across all gameplay subsystems
 * while adding 3D spatialization, lazy-loaded MP3 assets, pooled car engines,
 * non-repeating NPC chatter, and category volume buses.
 */
export class SoundEffects {
  private readonly engine: AudioEngine;
  private sirenCandidatesScratch: SirenCandidate[] = [];
  private readonly pendingTimeouts = new Set<number>();

  constructor(initialVolumes?: Partial<AudioBusVolumes>) {
    this.engine = new AudioEngine(initialVolumes ?? DEFAULT_AUDIO_VOLUMES);
  }

  public isMuted(): boolean {
    return this.engine.isMuted();
  }

  public setMuted(muted: boolean): void {
    this.engine.setMuted(muted);
  }

  public toggleMute(): boolean {
    return this.engine.toggleMute();
  }

  public getVolumes(): AudioBusVolumes {
    return this.engine.getVolumes();
  }

  public setVolumes(next: Partial<AudioBusVolumes>): void {
    this.engine.setVolumes(next);
  }

  public unlock(): void {
    this.engine.unlock();
  }

  public getAudioContext(): AudioContext | null {
    return this.engine.getAudioContext();
  }

  public getMusicBus(): GainNode | null {
    return this.engine.getMusicBus();
  }

  public updateListener(
    pos: SpatialPos,
    fwdX: number,
    fwdY: number,
    fwdZ: number,
    upX = 0,
    upY = 1,
    upZ = 0,
  ): void {
    this.engine.updateListener(pos, fwdX, fwdY, fwdZ, upX, upY, upZ);
  }

  public updateWorldAudio(params: {
    dt: number;
    regionId: string;
    districtId?: string;
    isIndoors: boolean;
    rainIntensity: number;
    stormIntensity?: number;
    nightFactor: number;
    playerSpeedMs: number;
    isPlayerFlying: boolean;
    isPlayerDriving: boolean;
    inCombat: boolean;
    nearbyNpcCount: number;
    vehicles: readonly EngineVehicleCandidate[];
    nearestFire?: { x: number; y: number; z: number; radius: number } | null;
  }): void {
    this.engine.updateWorldFrame({
      ...params,
      sirens: this.sirenCandidatesScratch,
    });
  }

  // -------------------------------------------------------------------------
  // Player Abilities & Combat
  // -------------------------------------------------------------------------
  public playFlightTakeoff(): void {
    this.engine.playOneShot('phx_ability_flight_takeoff', { cooldownMs: 220 });
  }

  public playFlashTravel(): void {
    this.engine.playOneShot('phx_ability_flash_warp', { cooldownMs: 180 });
  }

  public playTelekinesisLift(): void {
    this.engine.playOneShot('phx_ability_tk_lift', { cooldownMs: 150 });
  }

  public playTelekinesisThrow(): void {
    this.engine.playOneShot('phx_ability_tk_throw', { cooldownMs: 140 });
  }

  public playLightningZap(pos?: SpatialPos): void {
    this.engine.playOneShot('phx_ability_lightning', {
      position: pos,
      cooldownMs: 100,
    });
  }

  public playChainArc(pos?: SpatialPos): void {
    this.engine.playOneShot('phx_ability_chain_arc', {
      position: pos,
      cooldownMs: 75,
    });
  }

  public playMeleeSwing(): void {
    this.engine.playOneShot('phx_combat_melee_swing', { cooldownMs: 130 });
  }

  public playMeleeHit(pos?: SpatialPos): void {
    this.engine.playOneShot('phx_combat_melee_hit', {
      position: pos,
      cooldownMs: 75,
    });
  }

  public playGuardDeflect(): void {
    this.engine.playOneShot('phx_combat_guard', { cooldownMs: 140 });
  }

  public playEnemyShot(isElite: boolean, pos?: SpatialPos): void {
    this.engine.playOneShot('combat_pistol_shot', {
      position: pos,
      playbackRate: isElite ? 1.14 : 0.94 + Math.random() * 0.12,
      volumeScale: isElite ? 1.05 : 0.9,
      cooldownMs: 70,
    });
  }

  public playHeavySlam(pos?: SpatialPos): void {
    this.engine.playOneShot('phx_combat_heavy_slam', {
      position: pos,
      cooldownMs: 200,
    });
  }

  public playPlayerHit(): void {
    this.engine.playOneShot('phx_crash_light', {
      playbackRate: 0.78,
      volumeScale: 0.75,
      cooldownMs: 160,
    });
  }

  public playEnemyAlert(pos?: SpatialPos): void {
    this.engine.playRandomNoRepeat('enemy-alert', PANIC_CHATTER_IDS, {
      position: pos,
      playbackRate: 0.75,
      volumeScale: 0.7,
      cooldownMs: 650,
    });
  }

  public playEnemyDefeat(pos?: SpatialPos): void {
    this.engine.playOneShot('phx_ui_toggle', {
      position: pos,
      playbackRate: 0.72,
      volumeScale: 0.65,
      cooldownMs: 180,
    });
  }

  public playImpactCrash(pos?: SpatialPos, heavy = false): void {
    this.engine.playOneShot(heavy ? 'phx_crash_heavy' : 'phx_crash_light', {
      position: pos,
      playbackRate: 0.92 + Math.random() * 0.16,
      cooldownMs: 110,
    });
  }

  public playFireCast(): void {
    this.engine.playOneShot('phx_fire_cast', { cooldownMs: 120 });
  }

  public playFireIgnite(pos?: SpatialPos): void {
    this.engine.playOneShot('phx_fire_ignite', {
      position: pos,
      cooldownMs: 170,
    });
  }

  public playPropShatter(pos?: SpatialPos): void {
    this.engine.playOneShot('phx_crash_heavy', {
      position: pos,
      playbackRate: 1.25 + Math.random() * 0.18,
      volumeScale: 0.72,
      cooldownMs: 90,
    });
  }

  public playExplosionAt(
    distanceMeters: number,
    size: 'small' | 'medium' | 'large',
    pos?: SpatialPos,
  ): void {
    const maxRange = size === 'large' ? 320 : size === 'medium' ? 240 : 180;
    if (distanceMeters > maxRange) return;

    const soundId = size === 'small' ? 'phx_explosion_small' : 'phx_explosion_large';
    const atten = Math.max(0.12, 1 - distanceMeters / maxRange);
    const sizeScale = size === 'large' ? 1.05 : size === 'medium' ? 0.85 : 0.75;
    const delayMs = Math.min(480, Math.round((distanceMeters / 343) * 1000));

    const fire = () => {
      this.engine.playOneShot(soundId, {
        position: pos,
        volumeScale: pos ? sizeScale : sizeScale * atten,
        playbackRate: 0.94 + Math.random() * 0.12,
        cooldownMs: 50,
        priority: 'high',
      });
    };

    if (delayMs <= 14) {
      fire();
    } else {
      const tid = window.setTimeout(() => {
        this.pendingTimeouts.delete(tid);
        fire();
      }, delayMs);
      this.pendingTimeouts.add(tid);
    }
  }

  // -------------------------------------------------------------------------
  // Footsteps, Horns, Chatter, Emotes, UI
  // -------------------------------------------------------------------------
  public playFootstep(softSurface: boolean, sprinting: boolean): void {
    const pool = softSurface ? SOFT_FOOTSTEP_IDS : HARD_FOOTSTEP_IDS;
    this.engine.playRandomNoRepeat(
      softSurface ? 'step-soft' : 'step-hard',
      pool,
      {
        volumeScale: sprinting ? 1.0 : 0.7,
        playbackRate: (sprinting ? 1.08 : 0.94) + (Math.random() - 0.5) * 0.12,
        cooldownMs: sprinting ? 190 : 280,
      },
    );
  }

  public playLandThud(impactSpeed: number): void {
    const scale = Math.min(1.15, Math.max(0.35, impactSpeed / 14));
    this.engine.playOneShot('phx_footstep_land', {
      volumeScale: scale,
      cooldownMs: 160,
    });
  }

  public playHorn(doubleHorn?: boolean, pos?: SpatialPos): void {
    if (doubleHorn === undefined) {
      this.engine.playRandomNoRepeat('car-horn', HORN_IDS, {
        position: pos,
        playbackRate: 0.95 + Math.random() * 0.1,
        cooldownMs: 650,
      });
      return;
    }
    this.engine.playOneShot(doubleHorn ? 'horn_double' : 'horn_single', {
      position: pos,
      playbackRate: 0.96 + Math.random() * 0.08,
      cooldownMs: 500,
    });
  }

  public playNpcChatter(
    mood: 'casual' | 'excited' | 'panic',
    pos: SpatialPos,
  ): void {
    const pool =
      mood === 'panic'
        ? PANIC_CHATTER_IDS
        : mood === 'excited'
          ? EXCITED_CHATTER_IDS
          : CASUAL_CHATTER_IDS;
    this.engine.playRandomNoRepeat(`npc-${mood}`, pool, {
      position: pos,
      playbackRate: mood === 'excited' ? 1.0 : 0.9 + Math.random() * 0.2,
      cooldownMs: mood === 'panic' ? 950 : 1800,
    });
  }

  public playEmoteReaction(emote: 'wave' | 'dance' | 'victory' | 'taunt'): void {
    if (emote === 'victory' || emote === 'taunt') {
      this.engine.playOneShot('chatter_hell_yeah', {
        volumeScale: 0.85,
        cooldownMs: 1200,
      });
    } else {
      this.engine.playRandomNoRepeat('player-emote', CASUAL_CHATTER_IDS, {
        volumeScale: 0.75,
        cooldownMs: 600,
      });
    }
  }

  public playUiClick(): void {
    this.engine.playOneShot('phx_ui_click', { cooldownMs: 40, priority: 'high' });
  }

  public playUiToggle(): void {
    this.engine.playOneShot('phx_ui_toggle', { cooldownMs: 60, priority: 'high' });
  }

  public playDispatchChime(_wantedLevel: number): void {
    this.engine.playOneShot('phx_ui_dispatch', { cooldownMs: 900, priority: 'high' });
  }

  public playWaterSprayHiss(distanceMeters: number, pos?: SpatialPos): void {
    if (distanceMeters > 55) return;
    this.engine.playOneShot('phx_water_spray', {
      position: pos,
      volumeScale: pos ? 0.9 : Math.max(0.15, 1 - distanceMeters / 55),
      cooldownMs: 240,
    });
  }

  // -------------------------------------------------------------------------
  // Compatibility Hooks Updated Cleanly by Emergency / PhonixEngine
  // -------------------------------------------------------------------------
  public updateTransitAmbience(
    _listenerPos: SpatialPos,
    _emitters: readonly unknown[],
  ): void {
    // Handled natively via pooled nearest-7 engine slots in updateWorldAudio()
  }

  public updateEmergencySirens(
    _listenerPos: SpatialPos,
    emitters: readonly {
      role: 'police' | 'firetruck' | 'ambulance';
      x: number;
      y: number;
      z: number;
      sirenActive: boolean;
    }[],
    _sirenPhaseSec: number,
  ): void {
    this.sirenCandidatesScratch.length = 0;
    for (let i = 0; i < emitters.length; i++) {
      const em = emitters[i];
      if (!em.sirenActive) continue;
      this.sirenCandidatesScratch.push({
        role: em.role,
        x: em.x,
        y: em.y,
        z: em.z,
      });
    }
  }

  public updateRegionAmbience(
    _regionId: string,
    _dt: number,
    _speedMs: number,
    _isIndoors: boolean,
  ): void {
    // Handled natively via smooth crossfading ambience buses in updateWorldAudio()
  }

  public setMuffled(muffled: boolean): void {
    this.engine.setMuffled(muffled);
  }

  public setTimeFrozenSound(frozen: boolean): void {
    this.engine.setTimeFrozenSound(frozen);
  }

  public playKeycardPickup(): void {
    this.engine.playAtriumSynthEvent('keycard');
  }

  public playDrakeRumble(): void {
    this.engine.playAtriumSynthEvent('drake_rumble');
  }

  public playGlassCascadeShatter(): void {
    this.engine.playAtriumSynthEvent('shatter_cascade');
  }

  public playShardHit(): void {
    this.engine.playAtriumSynthEvent('shard_hit');
  }

  public playHeavyChunkHit(): void {
    this.engine.playAtriumSynthEvent('chunk_hit');
  }

  public playTimeFreezeSnap(): void {
    this.engine.playAtriumSynthEvent('freeze_snap');
  }

  public playClockTick(): void {
    this.engine.playAtriumSynthEvent('clock_tick');
  }

  public playHeartbeat(): void {
    this.engine.playAtriumSynthEvent('heartbeat');
  }

  public playTimeResumeCrash(): void {
    this.engine.playAtriumSynthEvent('crash_resume');
  }

  public playRebirthFlame(): void {
    this.engine.playAtriumSynthEvent('rebirth');
  }

  public playEmilyTeleport(): void {
    this.engine.playAtriumSynthEvent('emily_teleport');
  }

  public playMaglevWhoosh(): void {
    this.engine.playAtriumSynthEvent('maglev_pass');
  }

  public playBillboardShatter(): void {
    this.engine.playAtriumSynthEvent('billboard_shatter');
  }

  public playBaySplash(): void {
    this.engine.playAtriumSynthEvent('water_splash');
  }

  public playRebirthColumnRoar(): void {
    this.engine.playAtriumSynthEvent('rebirth_roar');
  }

  public playNewsChime(): void {
    this.engine.playAtriumSynthEvent('news_chime');
  }

  public playUpgradePurchase(): void {
    this.engine.playAtriumSynthEvent('upgrade_buy');
  }

  public playKillaFilePickup(): void {
    this.engine.playAtriumSynthEvent('killa_file');
  }

  public playRingPass(): void {
    this.engine.playAtriumSynthEvent('ring_pass');
  }

  public playTurnBoost(): void {
    this.engine.playAtriumSynthEvent('turn_boost');
  }

  public playChallengeWin(): void {
    this.engine.playAtriumSynthEvent('challenge_win');
  }

  public playEventClear(): void {
    this.engine.playAtriumSynthEvent('event_clear');
  }

  public playThunder(): void {
    this.engine.playAtriumSynthEvent('thunder');
  }

  // -------------------------------------------------------------------------
  // PHONIX Starting Kit Audio Cues
  // -------------------------------------------------------------------------
  public playComboFinisher(): void {
    this.engine.playAtriumSynthEvent('chunk_hit');
    this.engine.playAtriumSynthEvent('rebirth_roar');
  }

  public playBlazeFist(fullCharge: boolean): void {
    this.engine.playAtriumSynthEvent(fullCharge ? 'rebirth' : 'chunk_hit');
  }

  public playQuake(diveBoosted: boolean): void {
    this.engine.playAtriumSynthEvent(diveBoosted ? 'crash_resume' : 'drake_rumble');
  }

  public playSparkBurst(charged: boolean): void {
    this.engine.playAtriumSynthEvent(charged ? 'ring_pass' : 'emily_teleport');
  }

  public playSparkTargetHit(kind: 'beacon' | 'switch'): void {
    this.engine.playAtriumSynthEvent(kind === 'beacon' ? 'upgrade_buy' : 'keycard');
  }

  public playGrabSound(): void {
    this.playUiClick();
  }

  public playThrowSound(): void {
    this.engine.playAtriumSynthEvent('turn_boost');
  }

  public playParryBurn(): void {
    this.engine.playAtriumSynthEvent('ring_pass');
    this.engine.playAtriumSynthEvent('chunk_hit');
  }

  public playHeatSightToggle(active: boolean): void {
    this.engine.playAtriumSynthEvent(active ? 'freeze_snap' : 'clock_tick');
  }

  public playWingRoll(): void {
    this.engine.playAtriumSynthEvent('turn_boost');
  }

  public playLedgeGrab(): void {
    this.playLandThud(5.5);
  }

  // -------------------------------------------------------------------------
  // Sungaze Eye Beam Audio Cues
  // -------------------------------------------------------------------------
  public playSungazePinpoint(): void {
    this.engine.playSungazePinpoint();
  }

  public updateSungazeChargeHum(progress01: number): void {
    this.engine.updateSungazeChargeHum(progress01);
  }

  public stopSungazeChargeHum(): void {
    this.engine.stopSungazeChargeHum();
  }

  public updateSungazeBeamLoop(active: boolean, intensity01 = 1): void {
    this.engine.updateSungazeBeamLoop(active, intensity01);
  }

  public stopSungazeBeamLoop(): void {
    this.engine.stopSungazeBeamLoop();
  }

  public playSungazeDaybreak(): void {
    this.engine.playSungazeDaybreak();
  }

  public playSungazeOverheatHiss(): void {
    this.engine.playSungazeOverheatHiss();
  }

  public dispose(): void {
    this.engine.stopSungazeChargeHum();
    this.engine.stopSungazeBeamLoop();
    for (const tid of this.pendingTimeouts) {
      window.clearTimeout(tid);
    }
    this.pendingTimeouts.clear();
    this.engine.dispose();
  }
}
