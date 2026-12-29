import { generateProceduralBuffer } from './ProceduralBuffers';
import {
  AudioBusVolumes,
  AudioMixerBus,
  DEFAULT_AUDIO_VOLUMES,
  getManifestEntry,
  SOUND_MANIFEST,
  SoundManifestEntry,
} from './SoundManifest';

export interface SpatialPos {
  x: number;
  y: number;
  z: number;
}

export interface EngineVehicleCandidate {
  id: string;
  kind: 'player_car' | 'traffic' | 'bus' | 'train' | 'jet' | 'helicopter';
  x: number;
  y: number;
  z: number;
  speed: number;
  isPlayerControlled?: boolean;
}

export interface SirenCandidate {
  role: 'police' | 'firetruck' | 'ambulance';
  x: number;
  y: number;
  z: number;
}

export interface OneShotOptions {
  position?: SpatialPos;
  volumeScale?: number;
  playbackRate?: number;
  cooldownMs?: number;
  priority?: 'low' | 'normal' | 'high';
}

const MAX_ACTIVE_VOICES = 28;
const MAX_ENGINE_SLOTS = 7; // Strictly within 6–8 nearest cars rule
const MAX_SIREN_SLOTS = 2;
const ENGINE_AUDIBLE_RANGE = 68;
const ENGINE_AUDIBLE_RANGE_SQ = ENGINE_AUDIBLE_RANGE * ENGINE_AUDIBLE_RANGE;
const SIREN_AUDIBLE_RANGE = 145;

interface ContinuousSlot {
  panner: PannerNode | null;
  filter: BiquadFilterNode | null;
  gain: GainNode;
  source: AudioBufferSourceNode | null;
  bufferId: string | null;
  loadingStarted: boolean;
  targetGain: number;
  targetRate: number;
  targetFilterHz: number;
  assignedEntityId: string | null;
  posX: number;
  posY: number;
  posZ: number;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private clockTickGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private buses: Record<AudioMixerBus, GainNode> | null = null;
  private graphReady = false;

  private muted = false;
  private muffled = false;
  private timeFrozenSound = false;
  private volumes: AudioBusVolumes = { ...DEFAULT_AUDIO_VOLUMES };

  private readonly bufferCache = new Map<string, AudioBuffer>();
  private readonly loadingPromises = new Map<string, Promise<AudioBuffer | null>>();
  private readonly lastPlayedMs = new Map<string, number>();
  private readonly lastGroupChoice = new Map<string, string>();

  private activeOneShots = 0;
  private activeContinuousCount = 0;

  private listenerX = 0;
  private listenerY = 2;
  private listenerZ = 14;

  // Pre-allocated continuous voice pools (zero per-frame node creation!)
  private readonly engineSlots: ContinuousSlot[] = [];
  private readonly sirenSlots: ContinuousSlot[] = [];
  private readonly crowdSlots: ContinuousSlot[] = [];
  private readonly ambienceSlots: ContinuousSlot[] = [];
  private nightSlot: ContinuousSlot | null = null;
  private rainSlot: ContinuousSlot | null = null;
  private readonly musicSlots: ContinuousSlot[] = [];
  private fireSlot: ContinuousSlot | null = null;
  private flightWindSlot: ContinuousSlot | null = null;

  // Scratch arrays for top-K nearest engine/siren scans (zero GC per frame)
  private readonly topEngineIdx: number[] = new Array(MAX_ENGINE_SLOTS).fill(-1);
  private readonly topEngineDistSq: number[] = new Array(MAX_ENGINE_SLOTS).fill(Infinity);
  private readonly topSirenIdx: number[] = new Array(MAX_SIREN_SLOTS).fill(-1);
  private readonly topSirenDistSq: number[] = new Array(MAX_SIREN_SLOTS).fill(Infinity);

  private activeMusicTrack: 'explore' | 'drive' = 'explore';
  private activeAmbienceKey: string = 'phx_amb_urban';
  private ambientCrossfadeSlot = 0;
  private ambientIds: [string, string] = ['phx_amb_urban', 'phx_amb_suburbs'];
  private crowdIds: [string, string] = ['crowd_muffled_chatter', 'crowd_lively_chatter'];
  private passByCooldown = 0;
  private distantSirenCooldown = 22;

  constructor(initialVolumes?: Partial<AudioBusVolumes>) {
    if (initialVolumes) {
      this.volumes = { ...DEFAULT_AUDIO_VOLUMES, ...initialVolumes };
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyBusVolumes();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.applyBusVolumes();
    return this.muted;
  }

  public getVolumes(): AudioBusVolumes {
    return { ...this.volumes };
  }

  public setVolumes(next: Partial<AudioBusVolumes>): void {
    this.volumes = {
      master: clamp01(next.master ?? this.volumes.master),
      music: clamp01(next.music ?? this.volumes.music),
      effects: clamp01(next.effects ?? this.volumes.effects),
      vehicles: clamp01(next.vehicles ?? this.volumes.vehicles),
      voices: clamp01(next.voices ?? this.volumes.voices),
      ambience: clamp01(next.ambience ?? this.volumes.ambience),
      ui: clamp01(next.ui ?? this.volumes.ui),
    };
    this.applyBusVolumes();
  }

  public getActiveVoiceCount(): number {
    return this.activeOneShots + this.activeContinuousCount;
  }

  public getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  public getMusicBus(): GainNode | null {
    return this.buses?.music ?? null;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.graphReady && this.ctx) {
      this.initAudioGraph(this.ctx);
    }
  }

  private isRunning(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running' && this.graphReady);
  }

  private initAudioGraph(ctx: AudioContext): void {
    this.graphReady = true;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -12;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.2;

    this.masterGain = ctx.createGain();
    this.masterFilter = ctx.createBiquadFilter();
    this.masterFilter.type = 'lowpass';
    this.masterFilter.frequency.value = 20000;
    this.masterFilter.Q.value = 0.85;

    this.clockTickGain = ctx.createGain();
    this.clockTickGain.gain.value = 0.24;
    this.clockTickGain.connect(this.compressor);

    this.masterGain.connect(this.masterFilter);
    this.masterFilter.connect(this.compressor);
    this.compressor.connect(ctx.destination);

    this.buses = {
      music: ctx.createGain(),
      effects: ctx.createGain(),
      vehicles: ctx.createGain(),
      voices: ctx.createGain(),
      ambience: ctx.createGain(),
      ui: ctx.createGain(),
    };
    (Object.keys(this.buses) as AudioMixerBus[]).forEach((busKey) => {
      this.buses![busKey].connect(this.masterGain!);
    });

    this.applyBusVolumes();

    // Pre-allocate 7 spatial vehicle engine slots (zero per-frame node creation)
    for (let i = 0; i < MAX_ENGINE_SLOTS; i++) {
      this.engineSlots.push(
        this.createContinuousSlot(ctx, 'vehicles', true, true, 5, 68, 1.4, 2400),
      );
    }

    // Pre-allocate 2 spatial siren slots
    for (let i = 0; i < MAX_SIREN_SLOTS; i++) {
      this.sirenSlots.push(
        this.createContinuousSlot(ctx, 'vehicles', true, false, 10, SIREN_AUDIBLE_RANGE, 1.15),
      );
    }

    // Pre-allocate 2 spatial crowd bed slots (muffled plaza + lively event/market)
    this.crowdSlots.push(
      this.createContinuousSlot(ctx, 'voices', true, false, 12, 95, 1.1),
      this.createContinuousSlot(ctx, 'voices', true, false, 12, 95, 1.1),
    );

    // Pre-allocate 2 region ambience crossfade slots + night + rain
    this.ambienceSlots.push(
      this.createContinuousSlot(ctx, 'ambience', false, false, 1, 1000, 0),
      this.createContinuousSlot(ctx, 'ambience', false, false, 1, 1000, 0),
    );
    this.nightSlot = this.createContinuousSlot(ctx, 'ambience', false, false, 1, 1000, 0);
    this.rainSlot = this.createContinuousSlot(ctx, 'ambience', false, false, 1, 1000, 0);

    // Pre-allocate 2 music crossfade slots (explore pad + car/action track)
    this.musicSlots.push(
      this.createContinuousSlot(ctx, 'music', false, false, 1, 1000, 0),
      this.createContinuousSlot(ctx, 'music', false, false, 1, 1000, 0),
    );

    // Pre-allocate 1 spatial fire crackle slot + 1 flight wind loop slot
    this.fireSlot = this.createContinuousSlot(ctx, 'effects', true, false, 6, 65, 1.3);
    this.flightWindSlot = this.createContinuousSlot(ctx, 'effects', false, true, 1, 1000, 0, 1400);

    // Warm up instant procedural buffers used by loops without blocking network
    this.ensureLoopSlotBound(this.ambienceSlots[0], 'phx_amb_urban');
    this.ensureLoopSlotBound(this.ambienceSlots[1], 'phx_amb_suburbs');
    this.ensureLoopSlotBound(this.nightSlot, 'phx_amb_night');
    this.ensureLoopSlotBound(this.rainSlot, 'phx_amb_rain');
    this.ensureLoopSlotBound(this.musicSlots[0], 'phx_music_explore');
    this.ensureLoopSlotBound(this.fireSlot, 'phx_fire_loop');
    this.ensureLoopSlotBound(this.flightWindSlot, 'phx_ability_flight_wind');
  }

  private createContinuousSlot(
    ctx: AudioContext,
    bus: AudioMixerBus,
    spatial: boolean,
    withLowpass: boolean,
    refDistance: number,
    maxDistance: number,
    rolloffFactor: number,
    initialFilterHz = 4000,
  ): ContinuousSlot {
    const gain = ctx.createGain();
    gain.gain.value = 0;

    let panner: PannerNode | null = null;
    if (spatial && typeof ctx.createPanner === 'function') {
      panner = ctx.createPanner();
      panner.panningModel = 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = refDistance;
      panner.maxDistance = maxDistance;
      panner.rolloffFactor = rolloffFactor;
    }

    let filter: BiquadFilterNode | null = null;
    if (withLowpass) {
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = initialFilterHz;
      filter.Q.value = 0.7;
    }

    const targetBus = this.buses![bus];
    if (filter && panner) {
      filter.connect(panner);
      panner.connect(gain);
    } else if (panner) {
      panner.connect(gain);
    } else if (filter) {
      filter.connect(gain);
    }
    gain.connect(targetBus);

    return {
      panner,
      filter,
      gain,
      source: null,
      bufferId: null,
      loadingStarted: false,
      targetGain: 0,
      targetRate: 1,
      targetFilterHz: initialFilterHz,
      assignedEntityId: null,
      posX: 0,
      posY: 0,
      posZ: 0,
    };
  }

  public setMuffled(muffled: boolean): void {
    if (this.muffled === muffled) return;
    this.muffled = muffled;
    if (!this.ctx || !this.masterFilter) return;
    const now = this.ctx.currentTime;
    this.masterFilter.frequency.setTargetAtTime(muffled ? 420 : 20000, now, 0.08);
    this.masterFilter.Q.setTargetAtTime(muffled ? 1.35 : 0.85, now, 0.08);
  }

  public setTimeFrozenSound(frozen: boolean): void {
    if (this.timeFrozenSound === frozen) return;
    this.timeFrozenSound = frozen;
    this.applyBusVolumes();
  }

  private applyBusVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.buses) return;
    const now = this.ctx.currentTime;
    const masterTarget =
      this.muted || this.timeFrozenSound ? 0 : this.volumes.master;
    this.masterGain.gain.setTargetAtTime(
      masterTarget,
      now,
      this.timeFrozenSound ? 0.015 : 0.035,
    );
    if (this.clockTickGain) {
      this.clockTickGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.28 * this.volumes.master,
        now,
        0.02,
      );
    }
    this.buses.music.gain.setTargetAtTime(this.volumes.music, now, 0.03);
    this.buses.effects.gain.setTargetAtTime(this.volumes.effects, now, 0.03);
    this.buses.vehicles.gain.setTargetAtTime(this.volumes.vehicles, now, 0.03);
    this.buses.voices.gain.setTargetAtTime(this.volumes.voices, now, 0.03);
    this.buses.ambience.gain.setTargetAtTime(this.volumes.ambience, now, 0.03);
    this.buses.ui.gain.setTargetAtTime(this.volumes.ui, now, 0.03);
  }

  /**
   * Lazy-loads external MP3 once or generates procedural buffer once, caching forever.
   */
  private loadBuffer(id: string): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(id);
    if (cached) return Promise.resolve(cached);

    const existingPromise = this.loadingPromises.get(id);
    if (existingPromise) return existingPromise;

    const entry = getManifestEntry(id);
    const ctx = this.ctx;
    if (!entry || !ctx) return Promise.resolve(null);

    if (entry.source === 'procedural') {
      const buf = generateProceduralBuffer(ctx, entry.id);
      if (buf) {
        this.bufferCache.set(id, buf);
      }
      return Promise.resolve(buf);
    }

    const promise = fetch(entry.url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.bufferCache.set(id, decoded);
        return decoded;
      })
      .catch(() => null);

    this.loadingPromises.set(id, promise);
    return promise;
  }

  /**
   * Binds a continuous slot to a manifest buffer asynchronously once (never per frame).
   */
  private ensureLoopSlotBound(slot: ContinuousSlot, soundId: string): void {
    if (!this.ctx || (slot.bufferId === soundId && (slot.source || slot.loadingStarted))) {
      return;
    }
    const entry = getManifestEntry(soundId);
    if (!entry) return;

    slot.bufferId = soundId;
    slot.loadingStarted = true;

    const attach = (buffer: AudioBuffer | null) => {
      if (!buffer || !this.ctx || slot.bufferId !== soundId) return;
      if (slot.source) {
        try {
          slot.source.stop();
          slot.source.disconnect();
        } catch {
          // Ignore already stopped
        }
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      if (
        entry.loopStart !== undefined &&
        entry.loopEnd !== undefined &&
        entry.loopEnd <= buffer.duration &&
        entry.loopStart < entry.loopEnd
      ) {
        src.loopStart = entry.loopStart;
        src.loopEnd = entry.loopEnd;
      }
      src.playbackRate.value = slot.targetRate;

      if (slot.filter) {
        src.connect(slot.filter);
      } else if (slot.panner) {
        src.connect(slot.panner);
      } else {
        src.connect(slot.gain);
      }

      // Random phase offset for multi-slot engines/crowds so loops never phase-stack
      const startOffset =
        src.loopStart > 0
          ? src.loopStart + Math.random() * Math.max(0.05, src.loopEnd - src.loopStart)
          : Math.random() * Math.min(2.0, buffer.duration * 0.5);
      try {
        src.start(0, startOffset);
      } catch {
        src.start(0);
      }
      slot.source = src;
    };

    const cached = this.bufferCache.get(soundId);
    if (cached) {
      attach(cached);
    } else {
      this.loadBuffer(soundId).then(attach);
    }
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
    this.listenerX = pos.x;
    this.listenerY = pos.y;
    this.listenerZ = pos.z;

    if (!this.isRunning() || !this.ctx) return;
    const listener = this.ctx.listener;
    const now = this.ctx.currentTime;

    if (listener.positionX) {
      listener.positionX.setTargetAtTime(pos.x, now, 0.02);
      listener.positionY.setTargetAtTime(pos.y, now, 0.02);
      listener.positionZ.setTargetAtTime(pos.z, now, 0.02);
      listener.forwardX.setTargetAtTime(fwdX, now, 0.02);
      listener.forwardY.setTargetAtTime(fwdY, now, 0.02);
      listener.forwardZ.setTargetAtTime(fwdZ, now, 0.02);
      listener.upX.setTargetAtTime(upX, now, 0.02);
      listener.upY.setTargetAtTime(upY, now, 0.02);
      listener.upZ.setTargetAtTime(upZ, now, 0.02);
    } else if (typeof listener.setPosition === 'function') {
      listener.setPosition(pos.x, pos.y, pos.z);
      listener.setOrientation(fwdX, fwdY, fwdZ, upX, upY, upZ);
    }
  }

  public playOneShot(id: string, opts?: OneShotOptions): void {
    if (this.muted || !this.isRunning() || !this.ctx) return;
    const entry = getManifestEntry(id);
    if (!entry) return;
    if (this.timeFrozenSound && entry.bus !== 'ui') return;

    const minInterval = opts?.cooldownMs ?? 45;
    const nowMs = performance.now();
    const prevMs = this.lastPlayedMs.get(id) ?? 0;
    if (nowMs - prevMs < minInterval) return;

    // Distance culling BEFORE voice count / buffer loading
    const pos = opts?.position;
    if (entry.spatial && pos) {
      const dx = pos.x - this.listenerX;
      const dy = pos.y - this.listenerY;
      const dz = pos.z - this.listenerZ;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq > entry.maxDistance * entry.maxDistance) return;
    }

    const priority = opts?.priority ?? (entry.bus === 'ui' ? 'high' : 'normal');
    const maxAllowed = priority === 'high' ? MAX_ACTIVE_VOICES + 2 : MAX_ACTIVE_VOICES;
    if (this.getActiveVoiceCount() >= maxAllowed) {
      return;
    }

    this.lastPlayedMs.set(id, nowMs);

    const startBuffer = (buffer: AudioBuffer | null) => {
      if (!buffer || !this.ctx || !this.buses || this.muted || this.ctx.state !== 'running') {
        return;
      }
      if (this.getActiveVoiceCount() >= maxAllowed + 2) return;

      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      if (opts?.playbackRate !== undefined) {
        src.playbackRate.value = opts.playbackRate;
      }

      const gain = ctx.createGain();
      gain.gain.value = entry.volume * (opts?.volumeScale ?? 1);

      let panner: PannerNode | null = null;
      if (entry.spatial && pos && typeof ctx.createPanner === 'function') {
        panner = ctx.createPanner();
        panner.panningModel = 'equalpower';
        panner.distanceModel = 'inverse';
        panner.refDistance = entry.refDistance;
        panner.maxDistance = entry.maxDistance;
        panner.rolloffFactor = entry.rolloffFactor;
        panner.positionX.value = pos.x;
        panner.positionY.value = pos.y;
        panner.positionZ.value = pos.z;
        src.connect(panner);
        panner.connect(gain);
      } else {
        src.connect(gain);
      }

      gain.connect(this.buses[entry.bus]);

      this.activeOneShots++;
      src.onended = () => {
        this.activeOneShots = Math.max(0, this.activeOneShots - 1);
        try {
          src.disconnect();
          panner?.disconnect();
          gain.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      };

      src.start(0);
    };

    const cached = this.bufferCache.get(id);
    if (cached) {
      startBuffer(cached);
    } else {
      this.loadBuffer(id).then(startBuffer);
    }
  }

  /**
   * Plays a sound from a candidate list without ever repeating the same clip twice in a row.
   */
  public playRandomNoRepeat(
    groupKey: string,
    candidateIds: readonly string[],
    opts?: OneShotOptions,
  ): string | null {
    if (candidateIds.length === 0) return null;
    const last = this.lastGroupChoice.get(groupKey);
    let chosen = candidateIds[0];

    if (candidateIds.length > 1) {
      let idx = Math.floor(Math.random() * candidateIds.length);
      if (candidateIds[idx] === last) {
        idx = (idx + 1 + Math.floor(Math.random() * (candidateIds.length - 1))) % candidateIds.length;
      }
      chosen = candidateIds[idx];
    }

    this.lastGroupChoice.set(groupKey, chosen);
    this.playOneShot(chosen, opts);
    return chosen;
  }

  /**
   * Updates the nearest 6–8 vehicle engine slots, sirens, crowd beds, region ambience,
   * fire loop, flight wind, and adaptive music without creating any audio nodes.
   */
  public updateWorldFrame(params: {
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
    sirens: readonly SirenCandidate[];
    nearestFire?: { x: number; y: number; z: number; radius: number } | null;
  }): void {
    if (!this.isRunning() || !this.ctx) return;

    const now = this.ctx.currentTime;
    const dt = params.dt;
    let audibleContinuous = 0;

    // ---------------------------------------------------------------------
    // 1. NEAREST 7 VEHICLES ENGINE POOL (strict 6–8 limit, zero node alloc)
    // ---------------------------------------------------------------------
    for (let s = 0; s < MAX_ENGINE_SLOTS; s++) {
      this.topEngineIdx[s] = -1;
      this.topEngineDistSq[s] = Infinity;
    }

    const vList = params.vehicles;
    for (let i = 0; i < vList.length; i++) {
      const v = vList[i];
      if (!v.isPlayerControlled && v.speed < 0.8) continue;
      const dx = v.x - this.listenerX;
      const dy = v.y - this.listenerY;
      const dz = v.z - this.listenerZ;
      const dSq = dx * dx + dy * dy + dz * dz;
      const maxRangeSq =
        v.kind === 'jet' ? 175 * 175 : v.kind === 'helicopter' ? 130 * 130 : ENGINE_AUDIBLE_RANGE_SQ;
      if (!v.isPlayerControlled && dSq > maxRangeSq) continue;

      const scoreDistSq = v.isPlayerControlled ? -1 : dSq;
      // Insertion into top-7 closest
      for (let s = 0; s < MAX_ENGINE_SLOTS; s++) {
        if (scoreDistSq < this.topEngineDistSq[s]) {
          for (let k = MAX_ENGINE_SLOTS - 1; k > s; k--) {
            this.topEngineIdx[k] = this.topEngineIdx[k - 1];
            this.topEngineDistSq[k] = this.topEngineDistSq[k - 1];
          }
          this.topEngineIdx[s] = i;
          this.topEngineDistSq[s] = scoreDistSq;
          break;
        }
      }
    }

    this.passByCooldown = Math.max(0, this.passByCooldown - dt);

    for (let s = 0; s < MAX_ENGINE_SLOTS; s++) {
      const slot = this.engineSlots[s];
      const vIdx = this.topEngineIdx[s];
      if (vIdx < 0) {
        slot.targetGain = 0;
        slot.assignedEntityId = null;
        slot.gain.gain.setTargetAtTime(0, now, 0.08);
        continue;
      }

      const v = vList[vIdx];
      // Use real inside-car engine recording for player vehicle + closest 2 traffic cars,
      // and steady combustion hum loop for other traffic slots so sound stays rich & varied.
      const desiredBufferId =
        v.isPlayerControlled || s <= 1 ? 'vehicle_engine_inside_accel' : 'phx_engine_idle_loop';
      this.ensureLoopSlotBound(slot, desiredBufferId);

      const speedAbs = Math.abs(v.speed);
      const speedNorm = Math.min(1.4, speedAbs / 34);

      // Pitch smoothly follows vehicle speed
      const rate =
        v.kind === 'helicopter'
          ? 0.92 + speedNorm * 0.25
          : v.kind === 'jet'
            ? 1.15 + speedNorm * 0.55
            : v.kind === 'bus' || v.kind === 'train'
              ? 0.62 + speedNorm * 0.6
              : 0.72 + speedNorm * 0.92;

      const baseEntry = getManifestEntry(desiredBufferId);
      const baseVol = baseEntry ? baseEntry.volume : 0.36;
      const idleFactor = v.isPlayerControlled
        ? 0.42 + Math.min(0.68, speedNorm * 0.65)
        : Math.min(1.0, 0.35 + speedNorm * 0.65);

      const gainTarget =
        (v.isPlayerControlled ? baseVol * 0.85 : baseVol * 0.68) * idleFactor;
      const filterHz = v.isPlayerControlled
        ? 1400 + speedNorm * 2600
        : 900 + speedNorm * 1400;

      slot.assignedEntityId = v.id;
      slot.targetGain = gainTarget;
      slot.targetRate = rate;
      slot.targetFilterHz = filterHz;

      this.syncSlotTransformAndAudio(slot, v.x, v.y, v.z, now, 0.06);
      audibleContinuous++;

      // Occasional Doppler car pass-by whoosh when fast traffic passes very close
      if (
        !v.isPlayerControlled &&
        v.kind === 'traffic' &&
        speedAbs > 14 &&
        this.topEngineDistSq[s] < 13 * 13 &&
        this.passByCooldown <= 0
      ) {
        this.passByCooldown = 5.5;
        this.playOneShot('vehicle_pass_by', {
          position: { x: v.x, y: v.y, z: v.z },
          volumeScale: 0.85,
          cooldownMs: 3500,
        });
      }
    }

    // ---------------------------------------------------------------------
    // 2. EMERGENCY SIRENS (Nearest 2 active emergency units + distant city)
    // ---------------------------------------------------------------------
    for (let s = 0; s < MAX_SIREN_SLOTS; s++) {
      this.topSirenIdx[s] = -1;
      this.topSirenDistSq[s] = Infinity;
    }
    for (let i = 0; i < params.sirens.length; i++) {
      const em = params.sirens[i];
      const dx = em.x - this.listenerX;
      const dy = em.y - this.listenerY;
      const dz = em.z - this.listenerZ;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq > SIREN_AUDIBLE_RANGE * SIREN_AUDIBLE_RANGE) continue;
      for (let s = 0; s < MAX_SIREN_SLOTS; s++) {
        if (dSq < this.topSirenDistSq[s]) {
          for (let k = MAX_SIREN_SLOTS - 1; k > s; k--) {
            this.topSirenIdx[k] = this.topSirenIdx[k - 1];
            this.topSirenDistSq[k] = this.topSirenDistSq[k - 1];
          }
          this.topSirenIdx[s] = i;
          this.topSirenDistSq[s] = dSq;
          break;
        }
      }
    }

    for (let s = 0; s < MAX_SIREN_SLOTS; s++) {
      const slot = this.sirenSlots[s];
      const idx = this.topSirenIdx[s];
      if (idx < 0) {
        slot.targetGain = 0;
        slot.gain.gain.setTargetAtTime(0, now, 0.12);
        continue;
      }
      const em = params.sirens[idx];
      const soundId =
        em.role === 'police'
          ? 'siren_police_loop'
          : em.role === 'firetruck'
            ? 'phx_siren_fire_loop'
            : 'phx_siren_amb_loop';
      this.ensureLoopSlotBound(slot, soundId);
      const entry = getManifestEntry(soundId);
      slot.targetGain = entry ? entry.volume : 0.45;
      slot.targetRate = 1.0 + s * 0.03;
      this.syncSlotTransformAndAudio(slot, em.x, em.y, em.z, now, 0.08);
      audibleContinuous++;
    }

    // Occasional distant passing siren ambience in dense urban districts when no close siren is playing
    this.distantSirenCooldown -= dt;
    if (
      this.distantSirenCooldown <= 0 &&
      this.topSirenIdx[0] < 0 &&
      !params.isIndoors &&
      (params.regionId === 'central' || params.regionId === 'commercial')
    ) {
      this.distantSirenCooldown = 36 + Math.random() * 28;
      const ang = Math.random() * Math.PI * 2;
      this.playOneShot('siren_passing_distant', {
        position: {
          x: this.listenerX + Math.cos(ang) * 75,
          y: this.listenerY,
          z: this.listenerZ + Math.sin(ang) * 75,
        },
        volumeScale: 0.75,
        priority: 'low',
      });
    }

    // ---------------------------------------------------------------------
    // 3. CROWD LAYERS (weighted by NPC density & district)
    // ---------------------------------------------------------------------
    const isBusyDistrict =
      params.regionId === 'central' ||
      params.regionId === 'commercial' ||
      Boolean(params.districtId?.includes('stadium') || params.districtId?.includes('arena') || params.districtId?.includes('market'));
    const npcFactor = Math.min(1, params.nearbyNpcCount / 10);
    const indoorAtten = params.isIndoors ? 0.28 : 1.0;

    if (npcFactor > 0.15 || isBusyDistrict) {
      this.ensureLoopSlotBound(this.crowdSlots[0], this.crowdIds[0]);
      this.crowdSlots[0].targetGain =
        (isBusyDistrict ? 0.14 + npcFactor * 0.18 : npcFactor * 0.16) * indoorAtten;
      this.syncSlotTransformAndAudio(
        this.crowdSlots[0],
        this.listenerX + 12,
        this.listenerY,
        this.listenerZ,
        now,
        0.4,
      );
      if (this.crowdSlots[0].targetGain > 0.01) audibleContinuous++;

      const livelyGain =
        (params.nearbyNpcCount >= 6
          ? Math.min(0.28, (params.nearbyNpcCount - 4) * 0.032)
          : 0) * indoorAtten;
      if (livelyGain > 0.01) {
        this.ensureLoopSlotBound(
          this.crowdSlots[1],
          isBusyDistrict ? 'crowd_lively_chatter' : 'crowd_generic_bg',
        );
      }
      this.crowdSlots[1].targetGain = livelyGain;
      this.syncSlotTransformAndAudio(
        this.crowdSlots[1],
        this.listenerX - 10,
        this.listenerY,
        this.listenerZ + 8,
        now,
        0.4,
      );
      if (livelyGain > 0.01) audibleContinuous++;
    } else {
      this.crowdSlots[0].gain.gain.setTargetAtTime(0, now, 0.35);
      this.crowdSlots[1].gain.gain.setTargetAtTime(0, now, 0.35);
    }

    // ---------------------------------------------------------------------
    // 4. REGION AMBIENCE CROSSFADE + NIGHT + RAIN
    // ---------------------------------------------------------------------
    const targetAmbId = this.getRegionAmbienceId(params.regionId);
    if (targetAmbId !== this.activeAmbienceKey) {
      this.activeAmbienceKey = targetAmbId;
      this.ambientCrossfadeSlot = 1 - this.ambientCrossfadeSlot;
      this.ambientIds[this.ambientCrossfadeSlot] = targetAmbId;
      this.ensureLoopSlotBound(this.ambienceSlots[this.ambientCrossfadeSlot], targetAmbId);
    }

    for (let i = 0; i < 2; i++) {
      const active = i === this.ambientCrossfadeSlot;
      const entry = getManifestEntry(this.ambientIds[i]);
      const baseVol = entry ? entry.volume : 0.32;
      const target = active ? baseVol * (params.isIndoors ? 0.32 : 1.0) : 0;
      this.ambienceSlots[i].gain.gain.setTargetAtTime(target, now, 0.6);
      if (target > 0.01) audibleContinuous++;
    }

    if (this.nightSlot) {
      const nightTarget =
        params.nightFactor > 0.2 && !params.isIndoors
          ? params.nightFactor * (params.regionId === 'suburbs' || params.regionId === 'rural' ? 0.28 : 0.14)
          : 0;
      this.nightSlot.gain.gain.setTargetAtTime(nightTarget, now, 0.6);
      if (nightTarget > 0.01) audibleContinuous++;
    }

    const stormAmt = clamp01(params.stormIntensity ?? 0);
    if (this.rainSlot) {
      const indoorFactor = params.isIndoors ? 0.34 : 1.0;
      const rainTarget =
        params.rainIntensity > 0.05 || stormAmt > 0.05
          ? Math.max(params.rainIntensity * 0.36, stormAmt * 0.54) * indoorFactor
          : 0;
      this.rainSlot.gain.gain.setTargetAtTime(rainTarget, now, 0.35);
      if (this.rainSlot.source) {
        this.rainSlot.source.playbackRate.setTargetAtTime(1.0 + stormAmt * 0.14, now, 0.3);
      }
      if (rainTarget > 0.01) audibleContinuous++;
    }

    // ---------------------------------------------------------------------
    // 5. NEAREST FIRE CRACKLE LOOP & FLIGHT / HURRICANE WIND LOOP
    // ---------------------------------------------------------------------
    if (this.fireSlot) {
      if (params.nearestFire) {
        const f = params.nearestFire;
        const dSq =
          (f.x - this.listenerX) ** 2 +
          (f.y - this.listenerY) ** 2 +
          (f.z - this.listenerZ) ** 2;
        if (dSq < 62 * 62) {
          this.fireSlot.targetGain = Math.min(0.5, 0.25 + f.radius * 0.08);
          this.fireSlot.targetRate = 0.95 + Math.min(0.25, f.radius * 0.05);
          this.syncSlotTransformAndAudio(this.fireSlot, f.x, f.y, f.z, now, 0.15);
          audibleContinuous++;
        } else {
          this.fireSlot.gain.gain.setTargetAtTime(0, now, 0.2);
        }
      } else {
        this.fireSlot.gain.gain.setTargetAtTime(0, now, 0.2);
      }
    }

    if (this.flightWindSlot) {
      const flyWindActive = params.isPlayerFlying && params.playerSpeedMs > 2.5;
      const stormWindGain = !params.isIndoors && stormAmt > 0.12 ? stormAmt * 0.24 : 0;
      if (flyWindActive || stormWindGain > 0.01) {
        const speedNorm = flyWindActive ? Math.min(1.0, (params.playerSpeedMs - 2.5) / 22) : 0;
        const flyGain = flyWindActive ? 0.05 + speedNorm * 0.26 : 0;
        this.flightWindSlot.targetGain = Math.max(flyGain, stormWindGain);
        this.flightWindSlot.targetRate = Math.max(0.8 + speedNorm * 0.55, 0.72 + stormAmt * 0.42);
        this.flightWindSlot.targetFilterHz = Math.max(
          600 + speedNorm * 1600,
          480 + stormAmt * 1150,
        );
        this.flightWindSlot.gain.gain.setTargetAtTime(this.flightWindSlot.targetGain, now, 0.12);
        this.flightWindSlot.source?.playbackRate.setTargetAtTime(
          this.flightWindSlot.targetRate,
          now,
          0.12,
        );
        this.flightWindSlot.filter?.frequency.setTargetAtTime(
          this.flightWindSlot.targetFilterHz,
          now,
          0.12,
        );
        audibleContinuous++;
      } else {
        this.flightWindSlot.gain.gain.setTargetAtTime(0, now, 0.15);
      }
    }

    // ---------------------------------------------------------------------
    // 6. ADAPTIVE MUSIC CROSSFADE (Driving/Combat vs Calm Exploration)
    // ---------------------------------------------------------------------
    const wantDriveTrack = params.isPlayerDriving || params.inCombat;
    if (wantDriveTrack && this.activeMusicTrack !== 'drive') {
      this.activeMusicTrack = 'drive';
      this.ensureLoopSlotBound(this.musicSlots[1], 'music_car_drive');
    } else if (!wantDriveTrack && this.activeMusicTrack !== 'explore') {
      this.activeMusicTrack = 'explore';
    }

    const exploreTarget = wantDriveTrack ? 0 : 0.22;
    const driveTarget = wantDriveTrack ? 0.3 : 0;
    this.musicSlots[0].gain.gain.setTargetAtTime(exploreTarget, now, 0.85);
    this.musicSlots[1].gain.gain.setTargetAtTime(driveTarget, now, 0.85);
    if (exploreTarget > 0.01 || driveTarget > 0.01) audibleContinuous++;

    this.activeContinuousCount = audibleContinuous;
  }

  private getRegionAmbienceId(regionId: string): string {
    switch (regionId) {
      case 'coastal':
        return 'phx_amb_coastal';
      case 'industrial':
        return 'phx_amb_industrial';
      case 'mountain':
      case 'desert':
        return 'phx_amb_wind';
      case 'suburbs':
      case 'rural':
        return 'phx_amb_suburbs';
      case 'central':
      case 'commercial':
      default:
        return 'phx_amb_urban';
    }
  }

  private syncSlotTransformAndAudio(
    slot: ContinuousSlot,
    x: number,
    y: number,
    z: number,
    now: number,
    smoothSec: number,
  ): void {
    slot.posX = x;
    slot.posY = y;
    slot.posZ = z;
    if (slot.panner) {
      slot.panner.positionX.setTargetAtTime(x, now, 0.04);
      slot.panner.positionY.setTargetAtTime(y, now, 0.04);
      slot.panner.positionZ.setTargetAtTime(z, now, 0.04);
    }
    slot.gain.gain.setTargetAtTime(slot.targetGain, now, smoothSec);
    if (slot.source) {
      slot.source.playbackRate.setTargetAtTime(slot.targetRate, now, smoothSec);
    }
    if (slot.filter) {
      slot.filter.frequency.setTargetAtTime(slot.targetFilterHz, now, smoothSec);
    }
  }

  public playAtriumSynthEvent(
    kind:
      | 'keycard'
      | 'drake_rumble'
      | 'shatter_cascade'
      | 'shard_hit'
      | 'chunk_hit'
      | 'freeze_snap'
      | 'clock_tick'
      | 'crash_resume'
      | 'rebirth'
      | 'emily_teleport'
      | 'maglev_pass'
      | 'billboard_shatter'
      | 'water_splash'
      | 'rebirth_roar'
      | 'news_chime'
      | 'upgrade_buy'
      | 'killa_file'
      | 'ring_pass'
      | 'turn_boost'
      | 'challenge_win'
      | 'event_clear'
      | 'thunder'
      | 'heartbeat',
  ): void {
    if (this.muted || !this.isRunning() || !this.ctx || !this.buses) return;
    if (
      this.timeFrozenSound &&
      kind !== 'clock_tick' &&
      kind !== 'freeze_snap' &&
      kind !== 'heartbeat'
    ) {
      return;
    }

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const targetEffects = this.buses.effects;

    if (kind === 'clock_tick') {
      if (!this.clockTickGain) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1420, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.026);
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
      osc.connect(g);
      g.connect(this.clockTickGain);
      osc.start(now);
      osc.stop(now + 0.045);
      return;
    }

    if (kind === 'heartbeat') {
      // Soft double-thump lub-dub pulse for the frozen Sync duel
      for (let i = 0; i < 2; i++) {
        const start = now + i * 0.2;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 0 ? 74 : 62, start);
        osc.frequency.exponentialRampToValueAtTime(34, start + 0.14);
        g.gain.setValueAtTime(i === 0 ? 0.34 : 0.22, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
        osc.connect(g);
        g.connect(targetEffects);
        osc.start(start);
        osc.stop(start + 0.2);
      }
      return;
    }

    if (kind === 'keycard') {
      const freqs = [880, 1174.66];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const t = now + idx * 0.07;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g);
        g.connect(this.buses!.ui);
        osc.start(t);
        osc.stop(t + 0.24);
      });
      return;
    }

    if (kind === 'drake_rumble') {
      const sub = ctx.createOscillator();
      const g = ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(64, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 1.5);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(160, now);
      g.gain.setValueAtTime(0.02, now);
      g.gain.linearRampToValueAtTime(0.36, now + 0.6);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
      sub.connect(lp);
      lp.connect(g);
      g.connect(targetEffects);
      sub.start(now);
      sub.stop(now + 1.7);
      return;
    }

    if (kind === 'shatter_cascade') {
      // Sonic boom + bright crystalline glass burst
      const boom = ctx.createOscillator();
      const boomG = ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(220, now);
      boom.frequency.exponentialRampToValueAtTime(42, now + 0.8);
      boomG.gain.setValueAtTime(0.42, now);
      boomG.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      boom.connect(boomG);
      boomG.connect(targetEffects);
      boom.start(now);
      boom.stop(now + 0.9);

      const dur = 1.1;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.42));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2600, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.38, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(targetEffects);
      noise.start(now);
      return;
    }

    if (kind === 'shard_hit') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1650 + Math.random() * 450, now);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.12);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(targetEffects);
      osc.start(now);
      osc.stop(now + 0.15);
      return;
    }

    if (kind === 'chunk_hit') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(g);
      g.connect(targetEffects);
      osc.start(now);
      osc.stop(now + 0.32);
      return;
    }

    if (kind === 'freeze_snap') {
      if (!this.clockTickGain) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.26);
      g.gain.setValueAtTime(0.5, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.clockTickGain);
      osc.start(now);
      osc.stop(now + 0.3);
      return;
    }

    if (kind === 'crash_resume') {
      const dur = 1.45;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.45));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1950, now);
      bp.Q.setValueAtTime(0.6, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.55, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(targetEffects);
      noise.start(now);

      const bass = ctx.createOscillator();
      const bg = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(150, now);
      bass.frequency.exponentialRampToValueAtTime(34, now + 0.65);
      bg.gain.setValueAtTime(0.45, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      bass.connect(bg);
      bg.connect(targetEffects);
      bass.start(now);
      bass.stop(now + 0.75);
      return;
    }

    if (kind === 'rebirth') {
      const freqs = [220, 330, 523.25];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f * 0.7, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.65);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        osc.connect(g);
        g.connect(targetEffects);
        osc.start(now);
        osc.stop(now + 0.9);
      });
      return;
    }

    if (kind === 'emily_teleport') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(1950, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.28);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(g);
      g.connect(targetEffects);
      osc.start(now);
      osc.stop(now + 0.34);
      return;
    }

    if (kind === 'maglev_pass') {
      const dur = 0.85;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const env = Math.sin((i / data.length) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(1600, now + 0.35);
      bp.frequency.exponentialRampToValueAtTime(240, now + dur);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.4, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(targetEffects);
      noise.start(now);
      return;
    }

    if (kind === 'billboard_shatter') {
      const dur = 0.9;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.26));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1850, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.45, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(targetEffects);
      noise.start(now);

      const spark = ctx.createOscillator();
      const sg = ctx.createGain();
      spark.type = 'sawtooth';
      spark.frequency.setValueAtTime(620, now);
      spark.frequency.exponentialRampToValueAtTime(110, now + 0.35);
      sg.gain.setValueAtTime(0.28, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      spark.connect(sg);
      sg.connect(targetEffects);
      spark.start(now);
      spark.stop(now + 0.38);
      return;
    }

    if (kind === 'water_splash') {
      const dur = 1.25;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.38));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1100, now);
      lp.frequency.exponentialRampToValueAtTime(220, now + dur);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.55, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(lp);
      lp.connect(ng);
      ng.connect(targetEffects);
      noise.start(now);
      return;
    }

    if (kind === 'rebirth_roar') {
      const dur = 2.2;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const rise = Math.min(1, i / (ctx.sampleRate * 0.18));
        const fall = Math.exp(-i / (ctx.sampleRate * 0.95));
        data[i] = (Math.random() * 2 - 1) * rise * fall;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340, now);
      bp.frequency.exponentialRampToValueAtTime(760, now + 0.4);
      bp.frequency.exponentialRampToValueAtTime(210, now + dur);
      bp.Q.setValueAtTime(0.8, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.65, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(targetEffects);
      noise.start(now);

      const chord = [110, 220, 330];
      chord.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f * 0.85, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.5, now + 1.4);
        g.gain.setValueAtTime(0.22, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.75);
        osc.connect(g);
        g.connect(targetEffects);
        osc.start(now);
        osc.stop(now + 1.8);
      });
      return;
    }

    if (kind === 'news_chime') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.11;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        osc.connect(g);
        g.connect(this.buses!.ui);
        osc.start(t);
        osc.stop(t + 0.35);
      });
      return;
    }

    if (kind === 'upgrade_buy') {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.055;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(this.buses!.ui);
        osc.start(t);
        osc.stop(t + 0.26);
      });
      return;
    }

    if (kind === 'killa_file') {
      const notes = [740, 987.77, 1318.5];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const t = now + i * 0.05;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g);
        g.connect(this.buses!.ui);
        osc.start(t);
        osc.stop(t + 0.24);
      });
      return;
    }

    if (kind === 'ring_pass') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(targetEffects);
      osc.start(now);
      osc.stop(now + 0.2);
      return;
    }

    if (kind === 'turn_boost') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.24);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(bp);
      bp.connect(g);
      g.connect(targetEffects);
      osc.start(now);
      osc.stop(now + 0.3);
      return;
    }

    if (kind === 'challenge_win' || kind === 'event_clear') {
      const chord = kind === 'challenge_win' ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
      chord.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.075;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.22, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        osc.connect(g);
        g.connect(this.buses!.ui);
        osc.start(t);
        osc.stop(t + 0.42);
      });
      return;
    }

    if (kind === 'thunder') {
      const dur = 2.6;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const t = i / ctx.sampleRate;
        const crack = t < 0.18 ? Math.exp(-t * 14) * 0.85 : 0;
        const rumble = Math.exp(-t * 0.95) * (0.65 + 0.35 * Math.sin(t * 13.5));
        data[i] = (Math.random() * 2 - 1) * (crack + rumble);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980, now);
      lp.frequency.exponentialRampToValueAtTime(115, now + 0.55);
      lp.frequency.exponentialRampToValueAtTime(68, now + dur);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.58, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(lp);
      lp.connect(ng);
      ng.connect(targetEffects);
      noise.start(now);
    }
  }

  // -------------------------------------------------------------------------
  // Sungaze Procedural Audio (Zero external files needed, clean cleanup)
  // -------------------------------------------------------------------------
  private sungazeChargeOsc: OscillatorNode | null = null;
  private sungazeChargeOsc2: OscillatorNode | null = null;
  private sungazeChargeGain: GainNode | null = null;
  private sungazeBeamNoise: AudioBufferSourceNode | null = null;
  private sungazeBeamOsc: OscillatorNode | null = null;
  private sungazeBeamGain: GainNode | null = null;
  private sungazeBeamFilter: BiquadFilterNode | null = null;
  private sungazeNoiseBuffer: AudioBuffer | null = null;

  private ensureSungazeNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.sungazeNoiseBuffer) return this.sungazeNoiseBuffer;
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.sungazeNoiseBuffer = buf;
    return buf;
  }

  public playSungazePinpoint(): void {
    if (this.muted || !this.isRunning() || !this.ctx || !this.buses) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const target = this.buses.effects;

    // Sharp laser crackle
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(target);
    osc.start(now);
    osc.stop(now + 0.18);

    const n = ctx.createBufferSource();
    n.buffer = this.ensureSungazeNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3400, now);
    bp.Q.setValueAtTime(2.2, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.22, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(target);
    n.start(now);
    n.stop(now + 0.13);
  }

  public updateSungazeChargeHum(progress01: number): void {
    if (this.muted || !this.isRunning() || !this.ctx || !this.buses) {
      this.stopSungazeChargeHum();
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const p = clamp01(progress01);

    if (!this.sungazeChargeOsc || !this.sungazeChargeOsc2 || !this.sungazeChargeGain) {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(120, now);
      osc2.frequency.setValueAtTime(240, now);
      g.gain.setValueAtTime(0.001, now);
      osc.connect(g);
      osc2.connect(g);
      g.connect(this.buses.effects);
      osc.start(now);
      osc2.start(now);
      this.sungazeChargeOsc = osc;
      this.sungazeChargeOsc2 = osc2;
      this.sungazeChargeGain = g;
    }

    this.sungazeChargeOsc.frequency.setTargetAtTime(135 + p * 540, now, 0.04);
    this.sungazeChargeOsc2.frequency.setTargetAtTime(270 + p * 810, now, 0.04);
    this.sungazeChargeGain.gain.setTargetAtTime(0.06 + p * 0.2, now, 0.04);
  }

  public stopSungazeChargeHum(): void {
    if (this.sungazeChargeOsc) {
      try {
        this.sungazeChargeOsc.stop();
        this.sungazeChargeOsc.disconnect();
      } catch {
        // Ignore
      }
      this.sungazeChargeOsc = null;
    }
    if (this.sungazeChargeOsc2) {
      try {
        this.sungazeChargeOsc2.stop();
        this.sungazeChargeOsc2.disconnect();
      } catch {
        // Ignore
      }
      this.sungazeChargeOsc2 = null;
    }
    if (this.sungazeChargeGain) {
      try {
        this.sungazeChargeGain.disconnect();
      } catch {
        // Ignore
      }
      this.sungazeChargeGain = null;
    }
  }

  public updateSungazeBeamLoop(active: boolean, intensity01 = 1): void {
    if (!active || this.muted || !this.isRunning() || !this.ctx || !this.buses) {
      this.stopSungazeBeamLoop();
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const k = clamp01(intensity01);

    if (!this.sungazeBeamNoise || !this.sungazeBeamOsc || !this.sungazeBeamGain || !this.sungazeBeamFilter) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.ensureSungazeNoiseBuffer(ctx);
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(620, now);
      filter.Q.setValueAtTime(0.85, now);

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);

      noise.connect(filter);
      filter.connect(gain);
      osc.connect(gain);
      gain.connect(this.buses.effects);

      noise.start(now);
      osc.start(now);
      this.sungazeBeamNoise = noise;
      this.sungazeBeamOsc = osc;
      this.sungazeBeamFilter = filter;
      this.sungazeBeamGain = gain;
    }

    this.sungazeBeamFilter.frequency.setTargetAtTime(520 + k * 540, now, 0.05);
    this.sungazeBeamOsc.frequency.setTargetAtTime(84 + k * 52, now, 0.05);
    this.sungazeBeamGain.gain.setTargetAtTime(0.16 + k * 0.14, now, 0.04);
  }

  public stopSungazeBeamLoop(): void {
    if (this.sungazeBeamNoise) {
      try {
        this.sungazeBeamNoise.stop();
        this.sungazeBeamNoise.disconnect();
      } catch {
        // Ignore
      }
      this.sungazeBeamNoise = null;
    }
    if (this.sungazeBeamOsc) {
      try {
        this.sungazeBeamOsc.stop();
        this.sungazeBeamOsc.disconnect();
      } catch {
        // Ignore
      }
      this.sungazeBeamOsc = null;
    }
    if (this.sungazeBeamFilter) {
      try {
        this.sungazeBeamFilter.disconnect();
      } catch {
        // Ignore
      }
      this.sungazeBeamFilter = null;
    }
    if (this.sungazeBeamGain) {
      try {
        this.sungazeBeamGain.disconnect();
      } catch {
        // Ignore
      }
      this.sungazeBeamGain = null;
    }
  }

  public playSungazeDaybreak(): void {
    if (this.muted || !this.isRunning() || !this.ctx || !this.buses) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const target = this.buses.effects;

    // Deep resonant boom
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.85);
    subG.gain.setValueAtTime(0.55, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    sub.connect(subG);
    subG.connect(target);
    sub.start(now);
    sub.stop(now + 2.3);

    // Wide solar roar + long echo tail
    const dur = 2.8;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      const env = Math.exp(-t * 1.15) * (0.75 + 0.25 * Math.sin(t * 22));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2800, now);
    lp.frequency.exponentialRampToValueAtTime(320, now + dur);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.42, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(lp);
    lp.connect(ng);
    ng.connect(target);
    noise.start(now);
    noise.stop(now + dur + 0.05);

    // High crystalline chime echo
    const echo = ctx.createOscillator();
    const echoG = ctx.createGain();
    echo.type = 'triangle';
    echo.frequency.setValueAtTime(880, now);
    echo.frequency.exponentialRampToValueAtTime(440, now + 2.1);
    echoG.gain.setValueAtTime(0.14, now);
    echoG.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    echo.connect(echoG);
    echoG.connect(target);
    echo.start(now);
    echo.stop(now + 2.3);
  }

  public playSungazeOverheatHiss(): void {
    if (this.muted || !this.isRunning() || !this.ctx || !this.buses) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const target = this.buses.effects;

    const dur = 1.45;
    const n = ctx.createBufferSource();
    n.buffer = this.ensureSungazeNoiseBuffer(ctx);
    n.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2200, now);
    hp.frequency.exponentialRampToValueAtTime(900, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    n.connect(hp);
    hp.connect(g);
    g.connect(target);
    n.start(now);
    n.stop(now + dur + 0.05);
  }

  public dispose(): void {
    this.stopSungazeChargeHum();
    this.stopSungazeBeamLoop();
    this.sungazeNoiseBuffer = null;
    this.masterFilter?.disconnect();
    this.clockTickGain?.disconnect();
    const allSlots: (ContinuousSlot | null)[] = [
      ...this.engineSlots,
      ...this.sirenSlots,
      ...this.crowdSlots,
      ...this.ambienceSlots,
      this.nightSlot,
      this.rainSlot,
      ...this.musicSlots,
      this.fireSlot,
      this.flightWindSlot,
    ];
    for (const slot of allSlots) {
      if (!slot) continue;
      if (slot.source) {
        try {
          slot.source.stop();
          slot.source.disconnect();
        } catch {
          // Ignore stop errors
        }
      }
      slot.filter?.disconnect();
      slot.panner?.disconnect();
      slot.gain.disconnect();
    }
    this.bufferCache.clear();
    this.loadingPromises.clear();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.graphReady = false;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}
