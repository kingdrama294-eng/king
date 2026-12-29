import {
  ArrowLeft,
  Camera,
  Home,
  Keyboard,
  Play,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import { AudioBusVolumes } from '../game/audio/SoundManifest';
import { DEFAULT_CAMERA_COMFORT } from '../game/camera/CameraBalanceConfig';
import {
  CameraComfortSettings,
  CameraFollowStrength,
  CameraShakeLevel,
} from '../game/types';

interface PauseMenuModalProps {
  open: boolean;
  mouseSensitivity: number;
  audioVolumes: AudioBusVolumes;
  soundMuted: boolean;
  cameraComfort?: CameraComfortSettings;
  onResume: () => void;
  onRestartCheckpoint: () => void;
  onChangeMouseSensitivity: (value: number) => void;
  onChangeAudioVolume: (bus: keyof AudioBusVolumes, value: number) => void;
  onUpdateCameraComfort?: (patch: Partial<CameraComfortSettings>) => void;
  onToggleReducedMotion?: (enabled: boolean) => void;
  onToggleMute: () => void;
  showTutorialPrompts?: boolean;
  onToggleTutorialPrompts?: (show: boolean) => void;
  nestClockLabel?: string | null;
  onQuitToTitle: () => void;
}

const VOLUME_SLIDERS: { key: keyof AudioBusVolumes; label: string }[] = [
  { key: 'master', label: 'Master Volume' },
  { key: 'music', label: 'Music' },
  { key: 'effects', label: 'Effects' },
  { key: 'voices', label: 'Voices' },
  { key: 'ambience', label: 'Ambience' },
];

const FOLLOW_STRENGTH_OPTS: { value: CameraFollowStrength; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Norm' },
  { value: 'high', label: 'High' },
];

const SHAKE_OPTS: { value: CameraShakeLevel; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Norm' },
];

const CONTROLS_REF: { keys: string; label: string }[] = [
  { keys: 'WASD', label: 'Move' },
  { keys: 'Mouse', label: 'Look / Aim' },
  { keys: 'Space / 2x Space', label: 'Jump / Fly (Ledge Pop-Up)' },
  { keys: 'F', label: 'Stop Flying' },
  { keys: 'Shift', label: 'Flame Dash (Ground) / Boost (Flight)' },
  { keys: 'C', label: 'Crouch / Descend / Dive (Fast Flight)' },
  { keys: 'A / D (2x Air)', label: 'Wing Roll Dodge' },
  { keys: 'LMB (Tap / Hold)', label: '5-Hit Combo / Blaze Fist / Throw' },
  { keys: 'RMB', label: 'Grab Enemy, Car, Lamppost or Debris' },
  { keys: 'E', label: 'Interact / Takedown / Pin Held Enemy' },
  { keys: 'Q (Hold)', label: 'Guard Burn (0.2s Perfect Parry)' },
  { keys: 'X', label: 'Quake Ground Pound' },
  { keys: 'R (Tap / Hold)', label: 'Spark Burst Fire Bolt' },
  { keys: 'Z (Tap / Hold / Fly 3s)', label: 'Sungaze: Pinpoint / Sunbeam / Daybreak' },
  { keys: 'V', label: 'Toggle Heat Sight' },
  { keys: 'L', label: 'Flashlight (THE VAULT)' },
  { keys: 'N', label: 'Use Nano-Medkit' },
  { keys: '1–4', label: 'Hero Powers' },
  { keys: 'Esc / `', label: 'Pause Menu / Developer Menu' },
];

export function PauseMenuModal({
  open,
  mouseSensitivity,
  audioVolumes,
  soundMuted,
  cameraComfort,
  onResume,
  onRestartCheckpoint,
  onChangeMouseSensitivity,
  onChangeAudioVolume,
  onUpdateCameraComfort,
  onToggleReducedMotion,
  onToggleMute,
  showTutorialPrompts = true,
  onToggleTutorialPrompts,
  nestClockLabel = null,
  onQuitToTitle,
}: PauseMenuModalProps) {
  const [view, setView] = useState<'main' | 'settings' | 'controls'>('main');
  const cam = cameraComfort ?? DEFAULT_CAMERA_COMFORT;

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/84 p-4 select-none"
    >
      <div className="max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-xl border border-orange-400/40 bg-[#070e1b]/96 p-6 text-slate-100 shadow-[0_0_50px_rgba(0,0,0,0.75)]">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <div className="font-mono-tabular text-[10px] tracking-[0.26em] text-orange-400 uppercase">
              PHONIX
            </div>
            <h2 className="font-display text-xl font-bold tracking-wider text-white uppercase">
              {view === 'settings'
                ? 'Settings'
                : view === 'controls'
                  ? 'Controls'
                  : 'Paused'}
            </h2>
            {nestClockLabel && (
              <div className="mt-0.5 font-mono-tabular text-[11px] text-amber-300/90">
                {nestClockLabel}
              </div>
            )}
          </div>
          {view !== 'main' && (
            <button
              type="button"
              onClick={() => setView('main')}
              className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          )}
        </div>

        {view === 'main' ? (
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="flex items-center justify-between rounded-lg border border-orange-400/75 bg-gradient-to-r from-orange-600/90 to-amber-500/85 px-4 py-3 font-display text-sm font-bold tracking-wider text-white uppercase shadow-lg transition-colors hover:brightness-110"
            >
              <span>Resume</span>
              <Play className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onRestartCheckpoint}
              className="flex items-center justify-between rounded-lg border border-white/15 bg-slate-900/90 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:bg-slate-800 hover:text-white"
            >
              <span>Restart from last checkpoint</span>
              <RotateCcw className="h-4 w-4 text-sky-300" />
            </button>

            <button
              type="button"
              onClick={() => setView('settings')}
              className="flex items-center justify-between rounded-lg border border-white/15 bg-slate-900/90 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:bg-slate-800 hover:text-white"
            >
              <span>Settings &amp; Camera</span>
              <Settings className="h-4 w-4 text-orange-300" />
            </button>

            <button
              type="button"
              onClick={() => setView('controls')}
              className="flex items-center justify-between rounded-lg border border-white/15 bg-slate-900/90 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:bg-slate-800 hover:text-white"
            >
              <span>Controls Reference</span>
              <Keyboard className="h-4 w-4 text-cyan-300" />
            </button>

            <button
              type="button"
              onClick={onQuitToTitle}
              className="flex items-center justify-between rounded-lg border border-rose-500/35 bg-rose-950/25 px-4 py-3 text-sm font-semibold text-rose-200 transition-colors hover:border-rose-400/60 hover:bg-rose-950/45 hover:text-white"
            >
              <span>Quit to Title</span>
              <Home className="h-4 w-4 text-rose-300" />
            </button>
          </div>
        ) : view === 'controls' ? (
          <div className="mt-4 space-y-2">
            {CONTROLS_REF.map((item) => (
              <div
                key={item.keys}
                className="flex items-center justify-between gap-2 rounded-md border border-white/10 bg-slate-900/75 px-3 py-1.5 text-xs"
              >
                <span className="text-slate-300">{item.label}</span>
                <span className="shrink-0 rounded border border-white/15 bg-slate-950 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-cyan-300">
                  {item.keys}
                </span>
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                setView('main');
                onResume();
              }}
              className="mt-3 w-full rounded-lg bg-orange-500 px-4 py-2.5 font-display text-xs font-bold tracking-wider text-white uppercase transition-colors hover:bg-orange-400"
            >
              Resume Game
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Mouse Sensitivity */}
            <div>
              <div className="flex items-center justify-between text-xs text-slate-200">
                <span className="font-semibold">Mouse Sensitivity</span>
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

            {onToggleTutorialPrompts && (
              <div className="flex items-center justify-between border-t border-white/10 pt-3">
                <span className="text-xs font-semibold text-slate-200">
                  Show tutorial prompts
                </span>
                <button
                  type="button"
                  aria-pressed={showTutorialPrompts}
                  onClick={() => onToggleTutorialPrompts(!showTutorialPrompts)}
                  className={`rounded border px-2.5 py-1 text-[10px] font-bold uppercase transition-colors ${
                    showTutorialPrompts
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-white/15 bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  {showTutorialPrompts ? 'On' : 'Off'}
                </button>
              </div>
            )}

            {/* Camera Comfort Settings */}
            {onUpdateCameraComfort && (
              <div className="space-y-2.5 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <Camera className="h-3.5 w-3.5 text-cyan-300" />
                    <span>Camera</span>
                  </span>
                  {onToggleReducedMotion && (
                    <button
                      type="button"
                      aria-pressed={cam.reducedMotion}
                      onClick={() => onToggleReducedMotion(!cam.reducedMotion)}
                      className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase transition-colors ${
                        cam.reducedMotion
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/15 bg-slate-900 text-slate-300 hover:text-white'
                      }`}
                    >
                      Reduced Motion: {cam.reducedMotion ? 'On' : 'Off'}
                    </button>
                  )}
                </div>

                <div>
                  <span className="block text-[11px] text-slate-300">
                    Auto-Follow Strength
                  </span>
                  <div className="mt-1 grid grid-cols-4 overflow-hidden rounded-md border border-white/15 bg-slate-950">
                    {FOLLOW_STRENGTH_OPTS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={cam.followStrength === opt.value}
                        onClick={() =>
                          onUpdateCameraComfort({ followStrength: opt.value })
                        }
                        className={`border-r border-white/10 py-1 text-[10px] font-semibold last:border-r-0 ${
                          cam.followStrength === opt.value
                            ? 'bg-cyan-500/25 text-cyan-200'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] text-slate-300">
                    Camera Shake
                  </span>
                  <div className="mt-1 grid grid-cols-3 overflow-hidden rounded-md border border-white/15 bg-slate-950">
                    {SHAKE_OPTS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={cam.shakeLevel === opt.value}
                        onClick={() =>
                          onUpdateCameraComfort({ shakeLevel: opt.value })
                        }
                        className={`border-r border-white/10 py-1 text-[10px] font-semibold last:border-r-0 ${
                          cam.shakeLevel === opt.value
                            ? 'bg-cyan-500/25 text-cyan-200'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-300">
                    <span>Recentre Delay</span>
                    <span className="font-mono-tabular text-[10px] text-cyan-300">
                      {cam.recentreDelaySec.toFixed(1)}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={50}
                    value={Math.round(cam.recentreDelaySec * 10)}
                    aria-label="Recentre Delay"
                    onChange={(e) =>
                      onUpdateCameraComfort({
                        recentreDelaySec: Number(e.currentTarget.value) / 10,
                      })
                    }
                    className="mt-1 h-1.5 w-full cursor-pointer accent-cyan-400"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-pressed={cam.fovEffects}
                    onClick={() =>
                      onUpdateCameraComfort({ fovEffects: !cam.fovEffects })
                    }
                    className={`rounded border px-2 py-1 text-[10px] font-semibold ${
                      cam.fovEffects
                        ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                        : 'border-white/15 bg-slate-950 text-slate-400'
                    }`}
                  >
                    FOV Effects: {cam.fovEffects ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={cam.lookAhead}
                    onClick={() =>
                      onUpdateCameraComfort({ lookAhead: !cam.lookAhead })
                    }
                    className={`rounded border px-2 py-1 text-[10px] font-semibold ${
                      cam.lookAhead
                        ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                        : 'border-white/15 bg-slate-950 text-slate-400'
                    }`}
                  >
                    Look-Ahead: {cam.lookAhead ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={cam.rollWithBank}
                    onClick={() =>
                      onUpdateCameraComfort({ rollWithBank: !cam.rollWithBank })
                    }
                    className={`rounded border px-2 py-1 text-[10px] font-semibold ${
                      cam.rollWithBank
                        ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                        : 'border-white/15 bg-slate-950 text-slate-400'
                    }`}
                  >
                    Roll w/ Bank: {cam.rollWithBank ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={cam.autoFollowOnFoot}
                    onClick={() =>
                      onUpdateCameraComfort({
                        autoFollowOnFoot: !cam.autoFollowOnFoot,
                      })
                    }
                    className={`rounded border px-2 py-1 text-[10px] font-semibold ${
                      cam.autoFollowOnFoot
                        ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                        : 'border-white/15 bg-slate-950 text-slate-400'
                    }`}
                  >
                    Follow on Foot: {cam.autoFollowOnFoot ? 'On' : 'Off'}
                  </button>
                </div>
              </div>
            )}

            {/* Audio Volume Controls */}
            <div className="border-t border-white/10 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  Volume
                </span>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-200 hover:text-white"
                >
                  {soundMuted ? (
                    <VolumeX className="h-3 w-3 text-rose-400" />
                  ) : (
                    <Volume2 className="h-3 w-3 text-sky-300" />
                  )}
                  <span>{soundMuted ? 'Muted' : 'Audio On'}</span>
                </button>
              </div>

              <div className="mt-2.5 space-y-2">
                {VOLUME_SLIDERS.map((s) => {
                  const pct = Math.round((audioVolumes[s.key] ?? 0.8) * 100);
                  return (
                    <label
                      key={s.key}
                      className="flex items-center gap-2 text-[11px] text-slate-300"
                    >
                      <span className="w-24 shrink-0">{s.label}</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={pct}
                        aria-label={s.label}
                        onChange={(e) =>
                          onChangeAudioVolume(
                            s.key,
                            Number(e.currentTarget.value) / 100,
                          )
                        }
                        className="h-1.5 w-full cursor-pointer accent-sky-400"
                      />
                      <span className="w-8 shrink-0 text-right font-mono-tabular text-[10px] text-slate-400">
                        {pct}%
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setView('main');
                onResume();
              }}
              className="mt-2 w-full rounded-lg bg-orange-500 px-4 py-2.5 font-display text-xs font-bold tracking-wider text-white uppercase transition-colors hover:bg-orange-400"
            >
              Resume Game
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
