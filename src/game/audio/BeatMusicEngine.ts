import { SoundEffects } from '../audio/SoundEffects';

/**
 * Procedural ~120 BPM electronic concert synthesizer (Web Audio API).
 * Reusable across Mission 3 Part A and Part B.
 * Connects directly to the game's music bus so volume/mute sliders apply cleanly.
 */
export class BeatMusicEngine {
  private readonly bpm: number;
  private readonly beatIntervalSec: number;
  private readonly sound: SoundEffects;
  private running = false;
  private intensity = 0.85;
  private elapsedInBeat = 0;
  private stepIndex = 0;
  private beatIndex = 0;
  private beatPulse = 0;
  private lastScheduledStep = -1;
  private stepAccumSec = 0;
  private beatListeners: Array<(beatIndex: number, isDownbeat: boolean) => void> = [];

  // A minor driving concert progression (MIDI note numbers -> Hz)
  private static readonly BASS_PATTERN = [
    45, 45, 48, 45, 43, 43, 45, 43,
    41, 41, 45, 41, 40, 40, 43, 40,
  ];
  private static readonly ARP_PATTERN = [
    69, 72, 76, 72, 67, 71, 74, 71,
    65, 69, 72, 69, 64, 67, 71, 76,
  ];

  private noiseBuffer: AudioBuffer | null = null;

  constructor(sound: SoundEffects, bpm = 120) {
    this.sound = sound;
    this.bpm = bpm;
    this.beatIntervalSec = 60 / bpm;
  }

  public onBeat(cb: (beatIndex: number, isDownbeat: boolean) => void): void {
    this.beatListeners.push(cb);
  }

  public clearListeners(): void {
    this.beatListeners.length = 0;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.elapsedInBeat = 0;
    this.stepAccumSec = 0;
    this.stepIndex = 0;
    this.beatIndex = 0;
    this.lastScheduledStep = -1;
    this.beatPulse = 1.0;
    this.ensureNoiseBuffer();
    this.triggerStep(0);
  }

  public stop(): void {
    this.running = false;
    this.beatPulse = 0;
    this.lastScheduledStep = -1;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public setIntensity(intensity: number): void {
    this.intensity = Math.max(0.15, Math.min(1.0, intensity));
  }

  public getBeatPulse(): number {
    return this.beatPulse;
  }

  public getBeatIndex(): number {
    return this.beatIndex;
  }

  public getBeatIntervalSec(): number {
    return this.beatIntervalSec;
  }

  public update(dt: number): void {
    if (!this.running) {
      this.beatPulse = Math.max(0, this.beatPulse - dt * 6);
      return;
    }

    // 16th-note step duration = beatInterval / 4 (at 120 BPM, 1 beat = 0.5s, 1 step = 0.125s)
    const stepDur = this.beatIntervalSec * 0.25;
    this.stepAccumSec += dt;
    this.elapsedInBeat += dt;
    this.beatPulse = Math.max(0, this.beatPulse - dt * 3.1);

    while (this.stepAccumSec >= stepDur) {
      this.stepAccumSec -= stepDur;
      this.stepIndex++;
      if (this.stepIndex !== this.lastScheduledStep) {
        this.lastScheduledStep = this.stepIndex;
        this.triggerStep(this.stepIndex);
      }
      if (this.stepIndex % 4 === 0) {
        this.elapsedInBeat = 0;
        this.beatIndex++;
        this.beatPulse = 1.0;
        const isDownbeat = this.beatIndex % 4 === 0;
        for (let i = 0; i < this.beatListeners.length; i++) {
          this.beatListeners[i](this.beatIndex, isDownbeat);
        }
      }
    }
  }

  private midiToHz(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private ensureNoiseBuffer(): void {
    if (this.noiseBuffer) return;
    const ctx = this.sound.getAudioContext();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * 0.18);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private triggerStep(step: number): void {
    if (this.sound.isMuted()) return;
    const ctx = this.sound.getAudioContext();
    const bus = this.sound.getMusicBus();
    if (!ctx || !bus || ctx.state !== 'running') return;
    this.ensureNoiseBuffer();

    const now = ctx.currentTime;
    const step16 = step % 16;
    const masterAmp = 0.24 + this.intensity * 0.22;

    // 4-on-the-floor punchy kick drum
    if (step16 % 4 === 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(148, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      g.gain.setValueAtTime(masterAmp * 0.95, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + 0.25);
    }

    // Crisp backbeat clap / snare on beats 2 and 4
    if ((step16 === 4 || step16 === 12) && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      bp.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(masterAmp * 0.52, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      src.connect(bp);
      bp.connect(g);
      g.connect(bus);
      src.start(now);
      src.stop(now + 0.14);
    }

    // Energetic offbeat closed hi-hat
    if (step16 % 2 === 1 && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(masterAmp * (step16 % 4 === 2 ? 0.28 : 0.16), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      src.connect(hp);
      hp.connect(g);
      g.connect(bus);
      src.start(now);
      src.stop(now + 0.05);
    }

    // Pulsing synth bassline on 8th notes
    if (step16 % 2 === 0) {
      const note = BeatMusicEngine.BASS_PATTERN[Math.floor(step16 / 2) * 2 % 16];
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(this.midiToHz(note), now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340 + this.intensity * 620, now);
      lp.frequency.exponentialRampToValueAtTime(140, now + 0.18);
      g.gain.setValueAtTime(masterAmp * 0.34, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      osc.connect(lp);
      lp.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + 0.22);
    }

    // Bright stadium lead arpeggio on every 16th at higher intensity
    if (step16 % 2 === 0 || this.intensity > 0.55) {
      const midi = BeatMusicEngine.ARP_PATTERN[step16];
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.midiToHz(midi), now);
      const amp = masterAmp * (0.09 + this.intensity * 0.11);
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + 0.12);
    }
  }

  public dispose(): void {
    this.stop();
    this.clearListeners();
    this.noiseBuffer = null;
  }
}
