/**
 * Generates clean, zero-click procedural AudioBuffers once on demand for any
 * sound category not yet supplied by an external audio file.
 */
function seededNoise(seed: number): () => number {
  let s = seed | 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) / 0xffffffff) * 2 - 1;
  };
}

function createSeamlessFilteredNoise(
  ctx: BaseAudioContext,
  durationSec: number,
  seed: number,
  lpAlpha: number,
  hpAlpha = 0.015,
  modFreqHz = 0,
  modDepth = 0,
): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.max(1024, Math.floor(sr * durationSec));
  const buf = ctx.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);
  const rand = seededNoise(seed);

  let lp = 0;
  let hp = 0;
  let prev = 0;

  // Generate raw filtered signal with extra wrap tail so boundary crossfade is seamless
  const fadeSamples = Math.min(Math.floor(len * 0.12), Math.floor(sr * 0.25));
  const raw = new Float32Array(len + fadeSamples);
  for (let i = 0; i < raw.length; i++) {
    const w = rand();
    lp += (w - lp) * lpAlpha;
    hp = hp * (1 - hpAlpha) + (lp - prev);
    prev = lp;
    const t = i / sr;
    const mod = modFreqHz > 0 ? 1 + Math.sin(Math.PI * 2 * modFreqHz * t) * modDepth : 1;
    raw[i] = hp * mod;
  }

  for (let i = 0; i < len; i++) {
    let val = raw[i];
    if (i < fadeSamples) {
      const k = i / fadeSamples;
      val = val * k + raw[len + i] * (1 - k);
    }
    out[i] = Math.max(-0.95, Math.min(0.95, val));
  }
  return buf;
}

export function generateProceduralBuffer(
  ctx: BaseAudioContext,
  id: string,
): AudioBuffer | null {
  const sr = ctx.sampleRate;

  switch (id) {
    case 'phx_engine_idle_loop': {
      // Seamless 1.0s multi-harmonic engine hum (fundamental 56 Hz, integer cycles)
      const dur = 1.0;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const rand = seededNoise(101);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const p = Math.PI * 2 * 56 * t;
        const harmonic =
          Math.sin(p) * 0.48 +
          Math.sin(p * 2) * 0.28 +
          Math.sin(p * 3) * 0.14 +
          Math.sin(p * 4) * 0.08;
        lp += (rand() - lp) * 0.04;
        const chug = 0.86 + 0.14 * Math.sin(Math.PI * 2 * 14 * t);
        ch[i] = (harmonic * 0.55 + lp * 0.18) * chug;
      }
      return buf;
    }

    case 'phx_siren_fire_loop': {
      // 2.0s seamless air horn pulse + mid wail
      const dur = 2.0;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const sweep = 0.5 - 0.5 * Math.cos(Math.PI * 2 * 0.5 * t);
        const freq = 380 + sweep * 260;
        phase += (Math.PI * 2 * freq) / sr;
        const wail = Math.sin(phase) * 0.55 + Math.sin(phase * 2) * 0.16;
        const hornEnv = t < 0.42 ? Math.sin((t / 0.42) * Math.PI) : 0;
        const horn =
          (Math.sin(Math.PI * 2 * 220 * t) + Math.sin(Math.PI * 2 * 277 * t) * 0.7) *
          0.32 *
          hornEnv;
        ch[i] = (wail * 0.6 + horn) * 0.65;
      }
      return buf;
    }

    case 'phx_siren_amb_loop': {
      // 1.0s seamless hi-lo two-tone medical siren
      const dur = 1.0;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const isHi = t < 0.5;
        const freq = isHi ? 820 : 615;
        phase += (Math.PI * 2 * freq) / sr;
        const edge = Math.min(1, Math.min(t % 0.5, 0.5 - (t % 0.5)) / 0.025);
        ch[i] = (Math.sin(phase) * 0.75 + Math.sin(phase * 3) * 0.1) * edge * 0.5;
      }
      return buf;
    }

    case 'phx_crash_light':
    case 'phx_crash_heavy': {
      const heavy = id === 'phx_crash_heavy';
      const dur = heavy ? 0.58 : 0.32;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const rand = seededNoise(heavy ? 302 : 301);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * (heavy ? 7.5 : 14));
        const thud = Math.sin(Math.PI * 2 * (heavy ? 68 : 95) * Math.exp(-t * 4) * t) * 0.7;
        const clang =
          Math.sin(Math.PI * 2 * 410 * t) * 0.2 +
          Math.sin(Math.PI * 2 * 735 * t) * 0.14;
        lp += (rand() - lp) * (heavy ? 0.35 : 0.25);
        ch[i] = Math.max(-0.95, Math.min(0.95, (thud + clang * 0.4 + lp * 0.9) * env));
      }
      return buf;
    }

    case 'phx_footstep_hard_1':
    case 'phx_footstep_hard_2':
    case 'phx_footstep_soft_1':
    case 'phx_footstep_soft_2':
    case 'phx_footstep_land': {
      const isLand = id === 'phx_footstep_land';
      const isSoft = id.includes('soft');
      const dur = isLand ? 0.22 : 0.12;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const seed = id.endsWith('2') ? 409 : isLand ? 415 : 401;
      const rand = seededNoise(seed);
      let lp = 0;
      const alpha = isSoft ? 0.14 : 0.38;
      const pitch = isLand ? 78 : isSoft ? 92 : id.endsWith('2') ? 132 : 118;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * (isLand ? 19 : 34));
        lp += (rand() - lp) * alpha;
        const tap = Math.sin(Math.PI * 2 * pitch * Math.exp(-t * 8) * t) * (isSoft ? 0.35 : 0.65);
        ch[i] = (tap + lp * (isSoft ? 0.8 : 0.55)) * env;
      }
      return buf;
    }

    case 'phx_chatter_casual_1':
    case 'phx_chatter_casual_2':
    case 'phx_chatter_casual_3':
    case 'phx_chatter_panic_1':
    case 'phx_chatter_panic_2': {
      const isPanic = id.includes('panic');
      const variant = id.endsWith('2') ? 2 : id.endsWith('3') ? 3 : 1;
      const dur = isPanic ? 0.46 : 0.58;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const baseFreq = isPanic
        ? variant === 1
          ? 270
          : 330
        : variant === 1
          ? 145
          : variant === 2
            ? 195
            : 168;
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const norm = t / dur;
        // Two-syllable natural stylized cadence
        const syl1 = Math.sin(Math.min(1, norm / 0.42) * Math.PI);
        const syl2 = norm > 0.46 ? Math.sin(Math.min(1, (norm - 0.46) / 0.46) * Math.PI) : 0;
        const env = Math.max(syl1, syl2 * 0.85);
        const contour = isPanic
          ? 1 + 0.32 * Math.sin(norm * Math.PI * 1.4)
          : 1 + 0.14 * Math.sin(norm * Math.PI * 2 + variant);
        const f = baseFreq * contour;
        phase += (Math.PI * 2 * f) / sr;
        // Formant-like buzz + warmth
        const voice =
          Math.sin(phase) * 0.5 +
          Math.sin(phase * 2) * 0.32 +
          Math.sin(phase * 3) * 0.18 +
          Math.sin(phase * 5) * 0.08;
        ch[i] = voice * env * 0.48;
      }
      return buf;
    }

    case 'phx_ability_flight_takeoff': {
      const dur = 0.42;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const rand = seededNoise(501);
      let lp = 0;
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const norm = t / dur;
        const f = 140 + norm * 360;
        phase += (Math.PI * 2 * f) / sr;
        lp += (rand() - lp) * 0.16;
        const env = Math.sin(Math.min(1, norm * 4) * (Math.PI / 2)) * (1 - norm);
        ch[i] = (Math.sin(phase) * 0.45 + lp * 0.75) * env;
      }
      return buf;
    }

    case 'phx_ability_flight_wind':
      return createSeamlessFilteredNoise(ctx, 2.2, 502, 0.11, 0.025, 0.9, 0.2);

    case 'phx_ability_flash_warp': {
      const dur = 0.34;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const rand = seededNoise(503);
      let lp = 0;
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const norm = t / dur;
        const f = 260 + norm * 920;
        phase += (Math.PI * 2 * f) / sr;
        lp += (rand() - lp) * 0.35;
        const boom = Math.sin(Math.PI * 2 * 85 * t) * Math.exp(-t * 14) * 0.65;
        const env = Math.exp(-t * 9);
        ch[i] = (Math.sin(phase) * 0.35 + lp * 0.65 + boom) * env;
      }
      return buf;
    }

    case 'phx_ability_tk_lift': {
      const dur = 0.28;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const norm = t / dur;
        phase += (Math.PI * 2 * (210 + norm * 300)) / sr;
        const env = Math.sin(norm * Math.PI);
        ch[i] = (Math.sin(phase) * 0.6 + Math.sin(phase * 1.5) * 0.25) * env * 0.65;
      }
      return buf;
    }

    case 'phx_ability_tk_throw': {
      const dur = 0.26;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const rand = seededNoise(505);
      let lp = 0;
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const norm = t / dur;
        phase += (Math.PI * 2 * (380 - norm * 250)) / sr;
        lp += (rand() - lp) * 0.24;
        const env = Math.exp(-t * 11);
        ch[i] = (Math.sin(phase) * 0.45 + lp * 0.7) * env;
      }
      return buf;
    }

    case 'phx_ability_lightning':
    case 'phx_ability_chain_arc': {
      const isChain = id === 'phx_ability_chain_arc';
      const dur = isChain ? 0.14 : 0.25;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const rand = seededNoise(isChain ? 507 : 506);
      let prev = 0;
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const w = rand();
        const hp = w - prev * 0.7;
        prev = w;
        const f = isChain ? 960 - t * 2200 : 760 - t * 2100;
        phase += (Math.PI * 2 * Math.max(90, f)) / sr;
        const crackle = Math.abs(w) > 0.85 ? w * 1.1 : hp * 0.55;
        const env = Math.exp(-t * (isChain ? 20 : 12));
        ch[i] = Math.max(-0.95, Math.min(0.95, (crackle + Math.sin(phase) * 0.35) * env));
      }
      return buf;
    }

    case 'phx_combat_melee_swing': {
      const dur = 0.14;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const rand = seededNoise(601);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        lp += (rand() - lp) * 0.2;
        const env = Math.sin((t / dur) * Math.PI);
        ch[i] = lp * env * 0.9;
      }
      return buf;
    }

    case 'phx_combat_melee_hit':
    case 'phx_combat_heavy_slam': {
      const heavy = id === 'phx_combat_heavy_slam';
      const dur = heavy ? 0.34 : 0.18;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const rand = seededNoise(heavy ? 603 : 602);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        lp += (rand() - lp) * 0.28;
        const body = Math.sin(Math.PI * 2 * (heavy ? 76 : 128) * Math.exp(-t * 6) * t);
        const env = Math.exp(-t * (heavy ? 9.5 : 19));
        ch[i] = (body * 0.72 + lp * 0.65) * env;
      }
      return buf;
    }

    case 'phx_combat_guard': {
      const dur = 0.2;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 14);
        ch[i] =
          (Math.sin(Math.PI * 2 * 640 * t) * 0.55 +
            Math.sin(Math.PI * 2 * 960 * t) * 0.35) *
          env;
      }
      return buf;
    }

    case 'phx_fire_cast':
    case 'phx_fire_ignite': {
      const isCast = id === 'phx_fire_cast';
      const dur = isCast ? 0.32 : 0.24;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const rand = seededNoise(isCast ? 701 : 702);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const w = rand();
        lp += (w - lp) * (isCast ? 0.14 : 0.22);
        const pop = Math.abs(w) > 0.9 ? w * 0.45 : 0;
        const env = Math.sin(Math.min(1, (t / dur) * 3) * (Math.PI / 2)) * Math.exp(-t * 7);
        ch[i] = (lp * 0.9 + pop) * env;
      }
      return buf;
    }

    case 'phx_fire_loop': {
      // 2.0s warm roaring & crackling blaze loop
      const dur = 2.0;
      const buf = createSeamlessFilteredNoise(ctx, dur, 703, 0.12, 0.02, 1.5, 0.16);
      const ch = buf.getChannelData(0);
      const rand = seededNoise(704);
      for (let i = 0; i < ch.length; i++) {
        if (Math.abs(rand()) > 0.996) {
          // Subtle ember crackle pop
          for (let k = 0; k < 24 && i + k < ch.length; k++) {
            ch[i + k] += rand() * 0.26 * (1 - k / 24);
          }
        }
      }
      return buf;
    }

    case 'phx_explosion_small':
    case 'phx_explosion_large': {
      const large = id === 'phx_explosion_large';
      const dur = large ? 0.95 : 0.55;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const rand = seededNoise(large ? 802 : 801);
      let lp = 0;
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const f = (large ? 92 : 122) * Math.exp(-t * 3.8) + 26;
        phase += (Math.PI * 2 * f) / sr;
        lp += (rand() - lp) * (large ? 0.16 : 0.22);
        const attack = Math.min(1, t / 0.015);
        const subEnv = Math.exp(-t * (large ? 3.5 : 6.2));
        const noiseEnv = Math.exp(-t * (large ? 2.8 : 4.8));
        ch[i] = Math.max(
          -0.95,
          Math.min(0.95, attack * (Math.sin(phase) * 0.72 * subEnv + lp * 0.95 * noiseEnv)),
        );
      }
      return buf;
    }

    case 'phx_water_spray':
      return createSeamlessFilteredNoise(ctx, 0.35, 805, 0.32, 0.14);

    case 'phx_amb_urban':
      return createSeamlessFilteredNoise(ctx, 3.0, 901, 0.045, 0.008, 0.33, 0.12);

    case 'phx_amb_suburbs': {
      const buf = createSeamlessFilteredNoise(ctx, 4.0, 902, 0.075, 0.02, 0.25, 0.22);
      const ch = buf.getChannelData(0);
      // Add two soft distant bird chirps inside the 4s bed
      const chirps = [0.85, 2.55];
      for (let c = 0; c < chirps.length; c++) {
        const start = Math.floor(chirps[c] * sr);
        const cLen = Math.floor(0.16 * sr);
        const base = c === 0 ? 2350 : 2720;
        for (let i = 0; i < cLen && start + i < ch.length; i++) {
          const t = i / sr;
          const env = Math.sin((i / cLen) * Math.PI);
          ch[start + i] += Math.sin(Math.PI * 2 * (base + t * 1400) * t) * env * 0.055;
        }
      }
      return buf;
    }

    case 'phx_amb_coastal':
      return createSeamlessFilteredNoise(ctx, 4.0, 903, 0.06, 0.01, 0.25, 0.45);

    case 'phx_amb_industrial': {
      const dur = 2.0;
      const buf = createSeamlessFilteredNoise(ctx, dur, 904, 0.05, 0.01, 0.5, 0.1);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        const t = i / sr;
        ch[i] += (Math.sin(Math.PI * 2 * 60 * t) + Math.sin(Math.PI * 2 * 120 * t) * 0.4) * 0.14;
      }
      return buf;
    }

    case 'phx_amb_wind':
      return createSeamlessFilteredNoise(ctx, 3.5, 905, 0.095, 0.025, 0.28, 0.38);

    case 'phx_amb_night': {
      const dur = 3.0;
      const len = Math.floor(sr * dur);
      const buf = createSeamlessFilteredNoise(ctx, dur, 906, 0.03, 0.01);
      const ch = buf.getChannelData(0);
      // Subtle rhythmic cricket pulses (low amplitude)
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const pulse = Math.max(0, Math.sin(Math.PI * 2 * 2.0 * t)) ** 4;
        const trill = 0.5 + 0.5 * Math.sin(Math.PI * 2 * 28 * t);
        const cricket = Math.sin(Math.PI * 2 * 3950 * t) * pulse * trill * 0.032;
        ch[i] = ch[i] * 0.35 + cricket;
      }
      return buf;
    }

    case 'phx_amb_rain':
      return createSeamlessFilteredNoise(ctx, 2.5, 907, 0.24, 0.06, 0.4, 0.08);

    case 'phx_music_explore': {
      // Seamless 8.0s warm ambient synth pad (Am7 -> Fmaj7 -> Cmaj7 -> G6)
      const dur = 8.0;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      const chords = [
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 261.63, 329.63, 493.88], // Cmaj7
        [196.0, 246.94, 293.66, 329.63], // G6
      ];
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const bar = Math.floor(t / 2.0) % 4;
        const barLocal = (t % 2.0) / 2.0;
        const chordEnv = Math.sin(barLocal * Math.PI) * 0.6 + 0.4;
        const notes = chords[bar];
        let sum = 0;
        for (let n = 0; n < notes.length; n++) {
          const f = notes[n];
          sum += Math.sin(Math.PI * 2 * f * t) * 0.24;
          sum += Math.sin(Math.PI * 2 * (f * 0.5) * t) * 0.1;
        }
        // Gentle shimmer pulse
        const shimmer = 0.85 + 0.15 * Math.sin(Math.PI * 2 * 0.5 * t);
        ch[i] = sum * chordEnv * shimmer * 0.5;
      }
      return buf;
    }

    case 'phx_ui_click': {
      const dur = 0.06;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 68);
        ch[i] =
          (Math.sin(Math.PI * 2 * 980 * t) * 0.55 +
            Math.sin(Math.PI * 2 * 1470 * t) * 0.25) *
          env *
          0.6;
      }
      return buf;
    }

    case 'phx_ui_toggle': {
      const dur = 0.12;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const f = t < 0.055 ? 587.33 : 880.0;
        const env = Math.exp(-t * 28);
        ch[i] = Math.sin(Math.PI * 2 * f * t) * env * 0.45;
      }
      return buf;
    }

    case 'phx_ui_dispatch': {
      const dur = 0.16;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const f = 740 + (t / dur) * 220;
        const env = Math.sin(Math.min(1, (t / dur) * 6) * (Math.PI / 2)) * Math.exp(-t * 14);
        ch[i] = Math.sin(Math.PI * 2 * f * t) * env * 0.5;
      }
      return buf;
    }

    default:
      return null;
  }
}
