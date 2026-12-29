import { BALANCE } from '../config/BalanceConfig';

/**
 * Lightweight procedural Web Audio horror soundscape for THE VAULT.
 * Fully disposable on exit with zero leftover oscillators or timers.
 */
export class VaultAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private humOsc: OscillatorNode | null = null;
  private humGain: GainNode | null = null;
  private staticGain: GainNode | null = null;
  private staticSource: AudioBufferSourceNode | null = null;
  private muted = false;
  private disposed = false;

  private beatTimer = 0;
  private dripTimer = 1.6;
  private groanTimer = 6.5;

  public start(muted = false): void {
    if (this.disposed || this.ctx) return;
    this.muted = muted;
    try {
      const AudioCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      this.ctx = new AudioCtor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      // Subtle low machinery hum
      this.humOsc = this.ctx.createOscillator();
      this.humOsc.type = 'sawtooth';
      this.humOsc.frequency.value = 46;
      const humFilter = this.ctx.createBiquadFilter();
      humFilter.type = 'lowpass';
      humFilter.frequency.value = 110;
      this.humGain = this.ctx.createGain();
      this.humGain.gain.value = 0.025;
      this.humOsc.connect(humFilter);
      humFilter.connect(this.humGain);
      this.humGain.connect(this.masterGain);
      this.humOsc.start();

      // Looped white-noise static buffer for depth-scaled comms crackle
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * 0.4;
      }
      this.staticSource = this.ctx.createBufferSource();
      this.staticSource.buffer = buf;
      this.staticSource.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1650;
      bp.Q.value = 1.2;
      this.staticGain = this.ctx.createGain();
      this.staticGain.gain.value = 0;
      this.staticSource.connect(bp);
      bp.connect(this.staticGain);
      this.staticGain.connect(this.masterGain);
      this.staticSource.start();
    } catch {
      this.ctx = null;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.05);
    }
  }

  /**
   * @param dt frame delta seconds
   * @param depthRatio 0 at Sublevel -10, 1 at Sublevel -20
   * @param commsStatic 0..1 comms static intensity
   */
  public update(dt: number, depthRatio: number, commsStatic: number): void {
    if (!this.ctx || !this.masterGain || this.disposed) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    const clampedDepth = Math.max(0, Math.min(1, depthRatio));
    const hb = BALANCE.vault.heartbeat;
    const bpm = hb.minBpm + (hb.maxBpm - hb.minBpm) * clampedDepth;
    const beatPeriod = 60 / bpm;

    this.beatTimer -= dt;
    if (this.beatTimer <= 0) {
      this.beatTimer = beatPeriod;
      const gain = hb.baseGain + (hb.maxGain - hb.baseGain) * clampedDepth;
      this.triggerHeartbeat(gain);
    }

    if (this.humGain) {
      this.humGain.gain.setTargetAtTime(0.02 + clampedDepth * 0.022, this.ctx.currentTime, 0.2);
    }
    if (this.staticGain) {
      this.staticGain.gain.setTargetAtTime(commsStatic * 0.045, this.ctx.currentTime, 0.08);
    }

    this.dripTimer -= dt;
    if (this.dripTimer <= 0) {
      this.dripTimer = 2.0 + Math.random() * 4.2 - clampedDepth * 0.9;
      this.triggerDrip();
    }

    this.groanTimer -= dt;
    if (this.groanTimer <= 0) {
      this.groanTimer = 9.0 + Math.random() * 11.0;
      this.triggerMetalGroan();
    }
  }

  private triggerHeartbeat(volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const pulse = (offset: number, peak: number, freq: number) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.16);
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(peak, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.22);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.24);
    };
    pulse(0, volume, 62);
    pulse(0.18, volume * 0.62, 54);
  }

  private triggerDrip(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 980 + Math.random() * 480;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.075);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.028, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  private triggerMetalGroan(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(76 + Math.random() * 18, now);
    osc.frequency.linearRampToValueAtTime(52, now + 2.4);
    filter.type = 'bandpass';
    filter.frequency.value = 180;
    filter.Q.value = 3.2;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.032, now + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.7);
  }

  public playFrostedHandDrag(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.linearRampToValueAtTime(118, now + 1.8);
    filter.type = 'lowpass';
    filter.frequency.value = 540;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.2);
  }

  public playCalmChime(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [392, 523.25].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      g.gain.setValueAtTime(0.0001, now + idx * 0.12);
      g.gain.linearRampToValueAtTime(0.055, now + idx * 0.12 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.9);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.95);
    });
  }

  public playNoisePing(intensity = 0.5): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.04 * intensity, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playPowerCutThud(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.65);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  /** Soft slow lullaby hum for Rosa (D-03) scaled by proximity (0..1) */
  public playRosaHum(proximity = 1): void {
    if (!this.ctx || !this.masterGain || this.disposed) return;
    const vol = BALANCE.vaultPartB.rosa.humGain * Math.max(0.1, Math.min(1, proximity));
    const notes = BALANCE.vaultPartB.rosa.humNotesHz;
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.78;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(vol, start + 0.16);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.74);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.78);
    });
  }

  /** Low slow inhale/exhale behind Sublevel -30 round steel door */
  public playHeavyBreathing(): void {
    if (!this.ctx || !this.masterGain || this.disposed) return;
    const now = this.ctx.currentTime;
    const dur = 2.6;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(210, now);
    filter.frequency.linearRampToValueAtTime(340, now + 0.9);
    filter.frequency.linearRampToValueAtTime(160, now + dur);
    filter.Q.value = 2.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(BALANCE.vaultPartB.sub30.breathingGain, now + 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  public playDoorCrack(): void {
    if (!this.ctx || !this.masterGain || this.disposed) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.linearRampToValueAtTime(42, now + 0.9);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.0);
  }

  public playPodNoteBeep(): void {
    if (!this.ctx || !this.masterGain || this.disposed) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.09);
    g.gain.setValueAtTime(0.03, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playHollowRoar(): void {
    if (!this.ctx || !this.masterGain || this.disposed) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 1.45);
    sub.type = 'sine';
    sub.frequency.setValueAtTime(58, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.5);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.linearRampToValueAtTime(180, now + 1.45);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
    osc.connect(filter);
    sub.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    sub.start(now);
    osc.stop(now + 1.7);
    sub.stop(now + 1.7);
  }

  public playHollowShockwave(): void {
    if (!this.ctx || !this.masterGain || this.disposed) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.66);
  }

  public playHollowPlateBreak(): void {
    if (!this.ctx || !this.masterGain || this.disposed) return;
    const now = this.ctx.currentTime;
    [280, 175, 420].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = idx === 1 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + idx * 0.03);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.35, now + 0.36 + idx * 0.05);
      g.gain.setValueAtTime(0.065, now + idx * 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.44 + idx * 0.05);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.03);
      osc.stop(now + 0.48 + idx * 0.05);
    });
  }

  public playTouchWarmChord(): void {
    if (!this.ctx || !this.masterGain || this.disposed) return;
    const now = this.ctx.currentTime;
    [220, 277.18, 329.63, 440].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      g.gain.setValueAtTime(0.0001, now + i * 0.14);
      g.gain.linearRampToValueAtTime(0.048, now + i * 0.14 + 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.14);
      osc.stop(now + 3.7);
    });
  }

  public playAscentLevelClick(): void {
    if (!this.ctx || !this.masterGain || this.disposed) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.06);
    g.gain.setValueAtTime(0.025, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playHeartbeatTick(intensity = 0.5): void {
    if (!this.ctx || !this.masterGain || this.disposed || intensity <= 0.02) return;
    const now = this.ctx.currentTime;
    [0, 0.22].forEach((offset, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 58 : 48, now + offset);
      osc.frequency.exponentialRampToValueAtTime(32, now + offset + 0.14);
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(0.075 * intensity * (i === 0 ? 1 : 0.7), now + offset + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.16);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    });
  }

  public playDistantThunder(): void {
    if (!this.ctx || !this.masterGain || this.disposed) return;
    const now = this.ctx.currentTime;
    const bufLen = Math.floor(this.ctx.sampleRate * 2.2);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.exponentialRampToValueAtTime(55, now + 2.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.15);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 2.2);
  }

  public dispose(): void {
    this.disposed = true;
    try { this.humOsc?.stop(); } catch {}
    try { this.staticSource?.stop(); } catch {}
    try { this.ctx?.close(); } catch {}
    this.humOsc = null;
    this.humGain = null;
    this.staticSource = null;
    this.staticGain = null;
    this.masterGain = null;
    this.ctx = null;
  }
}
