import { Flame, Play, RotateCcw, Settings, Trash2, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { StoryCheckpointId, getCheckpointDisplayLabel } from '../game/mission/StorySave';

interface TitleScreenProps {
  hasSave: boolean;
  savedCheckpoint: StoryCheckpointId | null;
  mouseSensitivity: number;
  masterVolume: number;
  soundMuted: boolean;
  onNewGame: () => void;
  onContinue: () => void;
  onDeleteSave: () => void;
  onChangeMouseSensitivity: (value: number) => void;
  onChangeMasterVolume: (value: number) => void;
  onToggleMute: () => void;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  hueShift: number;
}

export function TitleScreen({
  hasSave,
  savedCheckpoint,
  mouseSensitivity,
  masterVolume,
  soundMuted,
  onNewGame,
  onContinue,
  onDeleteSave,
  onChangeMouseSensitivity,
  onChangeMasterVolume,
  onToggleMute,
}: TitleScreenProps) {
  const emberCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const canvas = emberCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const EMBER_COUNT = 76;
    const embers: EmberParticle[] = [];

    const spawnEmber = (randomY: boolean): EmberParticle => ({
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + Math.random() * 40,
      vx: (Math.random() - 0.5) * 18,
      vy: -(24 + Math.random() * 48),
      size: 1.4 + Math.random() * 3.2,
      alpha: 0.45 + Math.random() * 0.55,
      life: randomY ? Math.random() * 4 : 0,
      maxLife: 4.5 + Math.random() * 5.5,
      hueShift: Math.random(),
    });

    for (let i = 0; i < EMBER_COUNT; i++) {
      embers.push(spawnEmber(true));
    }

    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        e.life += dt;
        e.x += e.vx * dt + Math.sin(now * 0.0014 + i) * 10 * dt;
        e.y += e.vy * dt;

        const lifeRatio = e.life / e.maxLife;
        const fade =
          lifeRatio < 0.15
            ? lifeRatio / 0.15
            : lifeRatio > 0.72
              ? Math.max(0, (1 - lifeRatio) / 0.28)
              : 1;

        if (e.life >= e.maxLife || e.y < -20) {
          embers[i] = spawnEmber(false);
          continue;
        }

        const r = Math.round(255);
        const g = Math.round(105 + e.hueShift * 95);
        const b = Math.round(12 + e.hueShift * 34);
        const a = e.alpha * fade;

        // Soft outer ember glow
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(a * 0.26).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size * 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Bright core spark
        ctx.fillStyle = `rgba(255, ${Math.min(255, g + 70)}, ${Math.min(255, b + 80)}, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(tick);
    };
    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const checkpointLabel = savedCheckpoint
    ? getCheckpointDisplayLabel(savedCheckpoint)
    : 'Saved Progress';

  return (
    <div
      role="dialog"
      aria-label="PHONIX Title Screen"
      className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden px-6 select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 58%, rgba(255, 92, 0, 0.16) 0%, rgba(16, 10, 14, 0.88) 42%, rgba(5, 7, 13, 0.96) 100%)',
      }}
    >
      {/* Drifting Orange Embers Layer */}
      <canvas
        ref={emberCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full"
      />

      {/* Compact Settings Button (Top-Right) */}
      <div className="fixed top-4 right-4 z-20 sm:top-6 sm:right-6">
        <button
          type="button"
          onClick={() => {
            setConfirmDelete(false);
            setSettingsOpen(true);
          }}
          aria-label="Open Title Settings"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/80 px-3 py-2 text-xs font-medium text-slate-300 shadow-lg backdrop-blur-sm transition-colors hover:border-orange-400/55 hover:text-white"
        >
          <Settings className="h-3.5 w-3.5 text-orange-400" />
          <span>Settings</span>
        </button>
      </div>

      {/* Centered Hero Title & Story Menu */}
      <div className="relative z-10 flex w-full max-w-xl flex-col items-center text-center">
        <div className="mb-3 flex items-center gap-2 font-mono-tabular text-xs font-semibold tracking-[0.34em] text-orange-300/80 uppercase">
          <Flame className="h-3.5 w-3.5 text-orange-400" />
          <span>Meridian City · 2030</span>
        </div>

        <h1
          className="font-display text-6xl font-extrabold tracking-[0.18em] uppercase sm:text-8xl"
          style={{
            background:
              'linear-gradient(180deg, #fff3d6 0%, #ffb347 36%, #ff6b00 78%, #ea3800 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter:
              'drop-shadow(0 0 28px rgba(255, 115, 0, 0.65)) drop-shadow(0 0 68px rgba(255, 72, 0, 0.35))',
          }}
        >
          PHONIX
        </h1>

        <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300/90 sm:text-base">
          Awaken inside KILLA Tower&apos;s sublevel labs and ignite the uprising
          above Meridian City.
        </p>

        {/* Primary Story Buttons */}
        <div className="mt-10 flex w-full max-w-sm flex-col gap-3.5">
          {hasSave && (
            <button
              type="button"
              onClick={onContinue}
              className="group relative flex items-center justify-between rounded-lg border border-orange-400/80 bg-gradient-to-r from-orange-600/92 via-orange-500/88 to-amber-500/88 px-6 py-4 text-left text-white shadow-[0_0_28px_rgba(255,107,0,0.38)] transition-all duration-150 hover:scale-[1.015] hover:border-orange-300 hover:shadow-[0_0_36px_rgba(255,123,0,0.58)] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-orange-300"
            >
              <div>
                <div className="font-display text-lg font-bold tracking-wider uppercase">
                  Continue
                </div>
                <div className="mt-0.5 text-xs font-medium text-orange-100/90">
                  {checkpointLabel}
                </div>
              </div>
              <Play className="h-5 w-5 shrink-0 text-white transition-transform duration-150 group-hover:translate-x-0.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onNewGame}
            className={`group relative flex items-center justify-between rounded-lg border px-6 py-4 text-left transition-all duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-orange-300 ${
              hasSave
                ? 'border-white/20 bg-slate-950/88 text-slate-100 shadow-lg hover:border-orange-400/60 hover:bg-slate-900'
                : 'border-orange-400/75 bg-gradient-to-r from-orange-600/90 via-orange-500/85 to-amber-500/85 text-white shadow-[0_0_28px_rgba(255,107,0,0.35)] hover:scale-[1.015] hover:border-orange-300 hover:shadow-[0_0_36px_rgba(255,123,0,0.55)]'
            }`}
          >
            <div>
              <div className="font-display text-lg font-bold tracking-wider uppercase">
                New Game
              </div>
              <div
                className={`mt-0.5 text-xs font-medium ${
                  hasSave ? 'text-slate-400' : 'text-orange-100/90'
                }`}
              >
                Begin story from Lab 7 containment
              </div>
            </div>
            {hasSave ? (
              <RotateCcw className="h-4 w-4 shrink-0 text-orange-400 transition-transform duration-150 group-hover:-rotate-45" />
            ) : (
              <Play className="h-5 w-5 shrink-0 text-white transition-transform duration-150 group-hover:translate-x-0.5" />
            )}
          </button>
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-slate-400">
          <span>WASD Move</span>
          <span className="text-slate-700">·</span>
          <span>RMB Pick Up</span>
          <span className="text-slate-700">·</span>
          <span>LMB Throw / Strike</span>
          <span className="text-slate-700">·</span>
          <span>E Tear / Knock Out</span>
        </div>
      </div>

      {/* Title Screen Settings Modal (Volume, Mouse Sensitivity & Delete Save) */}
      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Title Settings"
          onClick={() => setSettingsOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-white/15 bg-[#070d18]/96 p-5 text-left text-slate-100 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-base font-bold tracking-wider text-white uppercase">
                Settings
              </h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close Settings"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-slate-900 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Mouse Sensitivity */}
              <div>
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="font-medium">Mouse Sensitivity</span>
                  <span className="font-mono-tabular text-orange-300">
                    {Math.round(mouseSensitivity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={250}
                  value={Math.round(mouseSensitivity * 100)}
                  aria-label="Mouse Sensitivity"
                  onChange={(e) =>
                    onChangeMouseSensitivity(Number(e.currentTarget.value) / 100)
                  }
                  className="mt-1.5 h-1.5 w-full cursor-pointer accent-orange-400"
                />
              </div>

              {/* Master Volume */}
              <div>
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Volume2 className="h-3.5 w-3.5 text-orange-400" />
                    <span>Master Volume</span>
                  </span>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className="rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 font-mono-tabular text-[10px] text-slate-300 hover:text-white"
                  >
                    {soundMuted ? 'Muted' : `${Math.round(masterVolume * 100)}%`}
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(masterVolume * 100)}
                  aria-label="Master Volume"
                  onChange={(e) =>
                    onChangeMasterVolume(Number(e.currentTarget.value) / 100)
                  }
                  className="mt-1.5 h-1.5 w-full cursor-pointer accent-orange-400"
                />
              </div>

              {/* Save Management */}
              <div className="border-t border-white/10 pt-3.5">
                <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  Save Data
                </div>
                {!hasSave ? (
                  <p className="mt-1.5 text-xs text-slate-500">
                    No story save stored in this browser.
                  </p>
                ) : !confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/45 bg-rose-500/12 px-3 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/22 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete Save</span>
                  </button>
                ) : (
                  <div className="mt-2 rounded-lg border border-rose-500/50 bg-rose-950/35 p-3">
                    <p className="text-xs text-rose-100">
                      Erase all saved checkpoints, unlocked powers, and story
                      choices?
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteSave();
                          setConfirmDelete(false);
                        }}
                        className="flex-1 rounded-md bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-500"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="flex-1 rounded-md border border-white/20 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
