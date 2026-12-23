import { Camera, Car, FileCheck2, Flame, Globe2, ShieldCheck, Sparkles, Terminal, X } from 'lucide-react';
import {
  Act2MissionId,
  Act2MissionSummary,
  CameraDebugTelemetry,
  CameraForceMode,
  HeroId,
} from '../game/types';

export type DevJumpTargetId =
  | 'mission1_part_a'
  | 'mission1_part_b'
  | 'mission2_part_a'
  | 'mission2_part_a_boss'
  | 'mission2_part_b'
  | 'mission3_part_a'
  | 'mission3_part_b'
  | 'mission4_part_a'
  | 'mission4_part_b'
  | 'mission4_loc_vault_station'
  | 'mission4_loc_halcyon_rooftop'
  | 'mission4_loc_storm_drains'
  | 'mission4_loc_halcyon_face'
  | 'mission4_loc_vault_train'
  | 'mission5_part_a'
  | 'mission5_free_market'
  | 'mission5_free_apartments'
  | 'mission5_free_park'
  | 'mission5_free_clocktower'
  | 'mission5_part_b'
  | 'mission5_part_b_boss'
  | 'open_city'
  | 'hales_hideout';

interface DevMissionEntry {
  id: DevJumpTargetId;
  label: string;
  sublabel: string;
}

const DEV_MISSION_JUMPS: readonly DevMissionEntry[] = [
  {
    id: 'mission1_part_a',
    label: 'Mission 1 · Part A',
    sublabel: 'KILLA Labs (Lab 7 opening)',
  },
  {
    id: 'mission1_part_b',
    label: 'Mission 1 · Part B',
    sublabel: 'The Atrium & Glass Fall',
  },
  {
    id: 'mission2_part_a',
    label: 'Mission 2 · Part A',
    sublabel: 'Server Spire · Console & Intro Cutscene',
  },
  {
    id: 'mission2_part_a_boss',
    label: 'Mission 2 · Part A (Boss)',
    sublabel: 'Vanguard Boss Fight Checkpoint',
  },
  {
    id: 'mission2_part_b',
    label: 'Mission 2 · Part B',
    sublabel: 'Freefall, Skyline Chase & First Rebirth',
  },
  {
    id: 'mission3_part_a',
    label: 'Mission 3 · Part A',
    sublabel: 'Dead Air · Meridian Arena & Drake',
  },
  {
    id: 'mission3_part_b',
    label: 'Mission 3 · Part B',
    sublabel: 'Klaxon Boss Fight & Choice',
  },
  {
    id: 'mission4_part_a',
    label: 'Mission 4 · Part A',
    sublabel: 'Blinkstorm · Armored Vault Train',
  },
  {
    id: 'mission4_part_b',
    label: 'Mission 4 · Part B',
    sublabel: 'Blink Boss Fight & Travelling Fight',
  },
  {
    id: 'mission4_loc_vault_station',
    label: 'M4B · 1. Vault Station',
    sublabel: 'Jump straight to Vault Station phase',
  },
  {
    id: 'mission4_loc_halcyon_rooftop',
    label: 'M4B · 2. Halcyon Rooftop',
    sublabel: 'Jump straight to Halcyon Tower Rooftop',
  },
  {
    id: 'mission4_loc_storm_drains',
    label: 'M4B · 3. Storm Drains',
    sublabel: 'Jump straight to Storm Drains (No Flight)',
  },
  {
    id: 'mission4_loc_halcyon_face',
    label: 'M4B · 4. Halcyon Face',
    sublabel: 'Jump straight to Skyscraper Face (Aerial)',
  },
  {
    id: 'mission4_loc_vault_train',
    label: 'M4B · 5. Moving Vault Train',
    sublabel: 'Jump straight to Vault Train rooftop',
  },
  {
    id: 'mission5_part_a',
    label: 'Mission 5 · Part A',
    sublabel: 'Hollow City · Lowell District Stealth',
  },
  {
    id: 'mission5_free_market',
    label: 'M5A · Free Market Block',
    sublabel: 'Instantly free The Market (live)',
  },
  {
    id: 'mission5_free_apartments',
    label: 'M5A · Free Apartments Block',
    sublabel: 'Instantly free The Apartments (live)',
  },
  {
    id: 'mission5_free_park',
    label: 'M5A · Free Park Block',
    sublabel: 'Instantly free The Park (live)',
  },
  {
    id: 'mission5_free_clocktower',
    label: 'M5A · Free Clocktower Square',
    sublabel: 'Instantly free Clocktower Square (ending)',
  },
  {
    id: 'mission5_part_b',
    label: 'Mission 5 · Part B',
    sublabel: 'The Mindscape & 5 Stolen Memories',
  },
  {
    id: 'mission5_part_b_boss',
    label: 'M5B · Marionette Boss',
    sublabel: 'Jump straight to Marionette copy fight',
  },
];

const HERO_FATE_LIST: readonly { id: HeroId; label: string }[] = [
  { id: 'drake', label: 'Drake (Klaxon)' },
  { id: 'emily', label: 'Emily (Blink)' },
  { id: 'kai', label: 'Kai (Hollow)' },
  { id: 'brian', label: 'Brian (Zero)' },
  { id: 'mark', label: 'Mark (Vanguard)' },
];

interface DevMenuModalProps {
  open: boolean;
  invincible: boolean;
  allPowersUnlocked: boolean;
  embers: number;
  filesCollectedCount: number;
  totalKillaFiles: number;
  act2Missions: readonly Act2MissionSummary[];
  heroChoices: Record<string, 'spared' | 'absorbed'>;
  onJumpTo: (target: DevJumpTargetId) => void;
  onToggleInvincibility: () => void;
  onUnlockAllPowers: () => void;
  onAddEmbers: () => void;
  onCollectAllFiles: () => void;
  onToggleAct2Complete: (id: Act2MissionId) => void;
  onSetHeroChoice: (heroId: HeroId, outcome: 'spared' | 'absorbed' | null) => void;
  onOpenShowroom?: () => void;
  cameraDebug?: CameraDebugTelemetry;
  onUpdateCameraDebug?: (patch: {
    showVectors?: boolean;
    showCollisionRays?: boolean;
    autoFollowEnabled?: boolean;
    forceMode?: CameraForceMode;
    stiffnessOverride?: number | null;
  }) => void;
  onClose: () => void;
}

export function DevMenuModal({
  open,
  invincible,
  allPowersUnlocked,
  embers,
  filesCollectedCount,
  totalKillaFiles,
  act2Missions,
  heroChoices,
  onJumpTo,
  onToggleInvincibility,
  onUnlockAllPowers,
  onAddEmbers,
  onCollectAllFiles,
  onToggleAct2Complete,
  onSetHeroChoice,
  onOpenShowroom,
  cameraDebug,
  onUpdateCameraDebug,
  onClose,
}: DevMenuModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Developer Testing Menu"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-emerald-400/45 bg-[#050b12]/96 p-5 text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <h2 className="font-mono-tabular text-sm font-bold tracking-wider text-emerald-300 uppercase">
              Dev Jump &amp; Testing
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Developer Menu"
            className="inline-flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-slate-900 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Mission / Chapter Jumps */}
          <div>
            <div className="font-mono-tabular text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Mission Jumps
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2">
              {DEV_MISSION_JUMPS.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    onJumpTo(entry.id);
                    onClose();
                  }}
                  className="flex items-center justify-between rounded-lg border border-white/15 bg-slate-900/85 px-3.5 py-2 text-left transition-colors hover:border-emerald-400/55 hover:bg-slate-800"
                >
                  <div>
                    <div className="text-xs font-bold text-white">
                      {entry.label}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {entry.sublabel}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-[10px] font-semibold text-emerald-300 uppercase">
                    Jump
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Open City & Hideout Jumps */}
          <div>
            <div className="font-mono-tabular text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              World Sandbox &amp; Act II Hub
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  onJumpTo('open_city');
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg border border-cyan-400/45 bg-cyan-950/30 px-3.5 py-2.5 text-left transition-colors hover:border-cyan-300 hover:bg-cyan-950/50"
              >
                <div className="flex items-center gap-2.5">
                  <Globe2 className="h-4 w-4 text-cyan-300" />
                  <div>
                    <div className="text-xs font-bold text-cyan-100">
                      Jump to Open City
                    </div>
                    <div className="text-[11px] text-cyan-300/75">
                      Meridian City · Mission markers active
                    </div>
                  </div>
                </div>
                <span className="font-mono-tabular text-[10px] font-semibold text-cyan-300 uppercase">
                  Go
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onJumpTo('hales_hideout');
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg border border-emerald-400/45 bg-emerald-950/30 px-3.5 py-2.5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-950/50"
              >
                <div>
                  <div className="text-xs font-bold text-emerald-100">
                    Jump to Hale&apos;s Hideout
                  </div>
                  <div className="text-[11px] text-emerald-300/75">
                    Abandoned Subway Hub · Intro Cutscene &amp; Upgrades
                  </div>
                </div>
                <span className="font-mono-tabular text-[10px] font-semibold text-emerald-300 uppercase">
                  Enter
                </span>
              </button>

              {onOpenShowroom && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenShowroom();
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-sky-400/50 bg-sky-950/35 px-3.5 py-2.5 text-left transition-colors hover:border-sky-300 hover:bg-sky-950/55"
                >
                  <div className="flex items-center gap-2.5">
                    <Car className="h-4 w-4 text-sky-300" />
                    <div>
                      <div className="text-xs font-bold text-sky-100">
                        2030 Vehicle Showroom
                      </div>
                      <div className="text-[11px] text-sky-300/75">
                        Turntable · Day/Dusk/Night · Wireframe · LOD · Scale Audit
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-[10px] font-semibold text-sky-300 uppercase">
                    Inspect
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Act II Currencies & Completion Toggles */}
          <div className="border-t border-white/10 pt-3">
            <div className="font-mono-tabular text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Act II Progression Tools
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onAddEmbers}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-orange-400/45 bg-orange-500/15 px-3 py-2 text-xs font-bold text-orange-200 transition-colors hover:bg-orange-500/25"
              >
                <Flame className="h-3.5 w-3.5 text-orange-400" />
                <span>+500 Embers ({embers})</span>
              </button>

              <button
                type="button"
                onClick={onCollectAllFiles}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-2 text-xs font-bold text-cyan-200 transition-colors hover:bg-cyan-500/25"
              >
                <FileCheck2 className="h-3.5 w-3.5 text-cyan-300" />
                <span>
                  All Files ({filesCollectedCount}/{totalKillaFiles})
                </span>
              </button>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {act2Missions.map((m) => {
                const done = m.status === 'completed';
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onToggleAct2Complete(m.id)}
                    className={`rounded border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors ${
                      done
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {m.title}: {done ? 'DONE' : m.status.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hero Fates (Testing) */}
          <div className="border-t border-white/10 pt-3">
            <div className="font-mono-tabular text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Hero Fates (Testing)
            </div>
            <div className="mt-2 space-y-1.5">
              {HERO_FATE_LIST.map((hero) => {
                const status = heroChoices[hero.id] ?? null;
                return (
                  <div
                    key={hero.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/75 px-2.5 py-1.5"
                  >
                    <span className="truncate text-[11px] font-semibold text-slate-200">
                      {hero.label}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSetHeroChoice(hero.id, 'spared')}
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                          status === 'spared'
                            ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                            : 'border-white/10 bg-slate-950 text-slate-400 hover:text-amber-200'
                        }`}
                      >
                        Spared
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetHeroChoice(hero.id, 'absorbed')}
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                          status === 'absorbed'
                            ? 'border-red-500 bg-red-600/25 text-red-200'
                            : 'border-white/10 bg-slate-950 text-slate-400 hover:text-red-300'
                        }`}
                      >
                        Absorbed
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetHeroChoice(hero.id, null)}
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                          status === null
                            ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                            : 'border-white/10 bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                      >
                        Unfought
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Camera Debug Tools */}
          {cameraDebug && onUpdateCameraDebug && (
            <div className="border-t border-white/10 pt-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold tracking-wider text-cyan-300 uppercase">
                  <Camera className="h-3.5 w-3.5" />
                  <span>Camera Debug</span>
                </span>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {cameraDebug.activeMode}
                  {cameraDebug.vehicleClass ? ` · ${cameraDebug.vehicleClass}` : ''} ·{' '}
                  {cameraDebug.viewMode}
                </span>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg border border-white/10 bg-slate-950/75 p-2 font-mono-tabular text-[10px]">
                <div>
                  <div className="text-slate-400">Yaw Err</div>
                  <div className="font-bold text-cyan-300">
                    {cameraDebug.yawErrorDeg.toFixed(1)}°
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Stiffness</div>
                  <div className="font-bold text-emerald-300">
                    {cameraDebug.effectiveStiffness.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">FOV / Dist</div>
                  <div className="font-bold text-amber-200">
                    {cameraDebug.fov.toFixed(0)}° / {cameraDebug.distance.toFixed(1)}m
                  </div>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-pressed={cameraDebug.autoFollowEnabled}
                  onClick={() =>
                    onUpdateCameraDebug({
                      autoFollowEnabled: !cameraDebug.autoFollowEnabled,
                    })
                  }
                  className={`rounded border px-2 py-1 text-[10px] font-bold ${
                    cameraDebug.autoFollowEnabled
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/15 bg-slate-900 text-slate-400'
                  }`}
                >
                  Auto-Follow: {cameraDebug.autoFollowEnabled ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  aria-pressed={cameraDebug.showVectors}
                  onClick={() =>
                    onUpdateCameraDebug({ showVectors: !cameraDebug.showVectors })
                  }
                  className={`rounded border px-2 py-1 text-[10px] font-bold ${
                    cameraDebug.showVectors
                      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                      : 'border-white/15 bg-slate-900 text-slate-400'
                  }`}
                >
                  Vectors: {cameraDebug.showVectors ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  aria-pressed={cameraDebug.showCollisionRays}
                  onClick={() =>
                    onUpdateCameraDebug({
                      showCollisionRays: !cameraDebug.showCollisionRays,
                    })
                  }
                  className={`rounded border px-2 py-1 text-[10px] font-bold ${
                    cameraDebug.showCollisionRays
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : 'border-white/15 bg-slate-900 text-slate-400'
                  }`}
                >
                  Rays: {cameraDebug.showCollisionRays ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="mt-2">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>Force Mode</span>
                </div>
                <div className="mt-1 grid grid-cols-5 overflow-hidden rounded border border-white/15 bg-slate-950">
                  {(
                    [
                      ['auto', 'Auto'],
                      ['foot', 'Foot'],
                      ['flight', 'Flight'],
                      ['ground_vehicle', 'Car'],
                      ['transit', 'Ride'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateCameraDebug({ forceMode: val })}
                      className={`border-r border-white/10 py-1 text-[10px] font-semibold last:border-r-0 ${
                        cameraDebug.forceMode === val
                          ? 'bg-cyan-500/25 text-cyan-200'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-2">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>Stiffness Override</span>
                  <span className="flex items-center gap-2 font-mono-tabular">
                    <span className="text-cyan-300">
                      {cameraDebug.stiffnessOverride === null
                        ? 'Auto'
                        : cameraDebug.stiffnessOverride.toFixed(1)}
                    </span>
                    {cameraDebug.stiffnessOverride !== null && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCameraDebug({ stiffnessOverride: null })
                        }
                        className="rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 text-[9px] text-slate-300 hover:text-white"
                      >
                        Reset
                      </button>
                    )}
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={Math.round((cameraDebug.stiffnessOverride ?? 3.6) * 10)}
                  aria-label="Camera Stiffness Override"
                  onChange={(e) =>
                    onUpdateCameraDebug({
                      stiffnessOverride: Number(e.currentTarget.value) / 10,
                    })
                  }
                  className="mt-1 h-1.5 w-full cursor-pointer accent-cyan-400"
                />
              </div>
            </div>
          )}

          {/* Toggles */}
          <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={onToggleInvincibility}
              aria-pressed={invincible}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors ${
                invincible
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Invincible: {invincible ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={onUnlockAllPowers}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors ${
                allPowersUnlocked
                  ? 'border-emerald-400/75 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/15 bg-slate-900 text-slate-200 hover:border-emerald-400/50 hover:bg-slate-800'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              <span>{allPowersUnlocked ? 'Powers Unlocked' : 'Unlock All Powers'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
