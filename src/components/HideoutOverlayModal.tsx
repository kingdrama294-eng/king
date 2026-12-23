import {
  FileText,
  Flame,
  HeartPulse,
  Lock,
  MapPin,
  Orbit,
  Radio,
  Shield,
  Sparkles,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { UPGRADE_DEFS, getUpgradeMultipliers } from '../game/mission/StorySave';
import {
  Act2MissionId,
  PlayerTelemetry,
  UpgradeId,
} from '../game/types';

export type HideoutModalTab =
  | 'mission_board'
  | 'upgrade_station'
  | 'files_terminal';

interface HideoutOverlayModalProps {
  activeStation: HideoutModalTab | null;
  telemetry: PlayerTelemetry;
  onClose: () => void;
  onSwitchTab: (tab: HideoutModalTab) => void;
  onLaunchAct2Mission: (id: Act2MissionId) => void;
  onPurchaseUpgrade: (id: UpgradeId) => void;
  onToggleRevealFiles: (revealed: boolean) => void;
}

function getUpgradeIcon(id: UpgradeId) {
  switch (id) {
    case 'punch_damage':
      return <Zap className="h-4 w-4 text-orange-400" />;
    case 'health':
      return <Shield className="h-4 w-4 text-emerald-400" />;
    case 'flight_speed':
      return <Wind className="h-4 w-4 text-sky-400" />;
    case 'boost_duration':
      return <Flame className="h-4 w-4 text-amber-400" />;
    case 'arc_overload':
      return <Zap className="h-4 w-4 text-cyan-300" />;
    case 'pyro_surge':
      return <Flame className="h-4 w-4 text-rose-400" />;
    case 'tk_mastery':
      return <Orbit className="h-4 w-4 text-violet-400" />;
    case 'rebirth_mastery':
      return <HeartPulse className="h-4 w-4 text-emerald-300" />;
  }
}

export function HideoutOverlayModal({
  activeStation,
  telemetry,
  onClose,
  onSwitchTab,
  onLaunchAct2Mission,
  onPurchaseUpgrade,
  onToggleRevealFiles,
}: HideoutOverlayModalProps) {
  const { act2 } = telemetry;
  const [selectedFileId, setSelectedFileId] = useState<string>(
    () => act2.killaFiles[0]?.id ?? 'kf-01',
  );

  useEffect(() => {
    const firstCollected = act2.killaFiles.find((f) => f.collected);
    if (firstCollected && !act2.killaFiles.some((f) => f.id === selectedFileId && f.collected)) {
      setSelectedFileId(firstCollected.id);
    }
  }, [activeStation, act2.killaFiles, selectedFileId]);

  if (!activeStation) return null;

  const mult = getUpgradeMultipliers(act2.upgrades);
  const selectedFile =
    act2.killaFiles.find((f) => f.id === selectedFileId) ?? act2.killaFiles[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hale's Hideout Operations Console"
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/84 p-3 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-emerald-400/35 bg-[#080f18]/96 text-slate-100 shadow-2xl"
      >
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#050a11] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
              <Radio className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold tracking-wider text-white uppercase sm:text-lg">
                Hale&apos;s Hideout · Operations
              </h2>
              <p className="text-[11px] text-slate-400">
                Subway Station Line 4 · Press Esc or E to exit console
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-orange-400/45 bg-orange-500/15 px-3 py-1.5">
              <Flame className="h-3.5 w-3.5 text-orange-400" />
              <span className="font-mono-tabular text-xs font-bold text-orange-200">
                {act2.embers.toLocaleString('en-US')} Embers
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Hideout Console"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Station Tabs */}
        <div className="grid grid-cols-3 border-b border-white/10 bg-slate-950/80 text-xs font-semibold">
          <button
            type="button"
            onClick={() => onSwitchTab('mission_board')}
            className={`flex items-center justify-center gap-1.5 border-r border-white/10 px-3 py-2.5 transition-colors ${
              activeStation === 'mission_board'
                ? 'bg-orange-500/18 text-orange-200'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`}
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span>Mission Board</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('upgrade_station')}
            className={`flex items-center justify-center gap-1.5 border-r border-white/10 px-3 py-2.5 transition-colors ${
              activeStation === 'upgrade_station'
                ? 'bg-amber-500/18 text-amber-200'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>Upgrades</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('files_terminal')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2.5 transition-colors ${
              activeStation === 'files_terminal'
                ? 'bg-cyan-500/18 text-cyan-200'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`}
          >
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span>
              KILLA Files ({act2.filesCollectedCount}/{act2.totalKillaFiles})
            </span>
          </button>
        </div>

        {/* Station Body */}
        <div className="touch-pan-y flex-1 overflow-y-auto p-4 sm:p-5">
          {activeStation === 'mission_board' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-orange-400/25 bg-orange-950/20 px-3.5 py-2.5 text-xs text-slate-300">
                <span className="font-semibold text-orange-300">
                  HALE&apos;S INVESTIGATION BOARD:
                </span>{' '}
                Track the Five across Meridian City. Intercept{' '}
                <span className="font-semibold text-purple-300">Drake</span> at Meridian
                Arena first to uncover where Kai, Brian, and Emily are hiding.
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {act2.act2Missions.map((m) => {
                  const locked = m.status === 'locked';
                  const completed = m.status === 'completed';
                  return (
                    <div
                      key={m.id}
                      className={`relative flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                        locked
                          ? 'border-white/10 bg-slate-900/55 opacity-75'
                          : completed
                            ? 'border-emerald-400/45 bg-emerald-950/20'
                            : 'border-white/20 bg-slate-900/85'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: m.colorHex }}
                            />
                            <h3 className="font-display text-sm font-bold tracking-wide text-white uppercase">
                              {m.title}
                            </h3>
                          </div>
                          <span
                            className={`rounded px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase ${
                              completed
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : locked
                                  ? 'bg-slate-800 text-slate-400'
                                  : 'bg-orange-500/20 text-orange-300'
                            }`}
                          >
                            {completed ? 'Completed' : locked ? 'Locked' : 'Available'}
                          </span>
                        </div>

                        <div className="mt-1.5 text-xs font-semibold text-slate-200">
                          Target: {m.hero}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {m.district}
                        </div>
                        <div className="mt-1 font-mono-tabular text-[10px] text-slate-500">
                          Beacon Coords: ({Math.round(m.x)}, {Math.round(m.z)})
                        </div>
                      </div>

                      <div className="mt-3 pt-2 border-t border-white/10">
                        {locked ? (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                            <span>Complete Dead Air to triangulate signal</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onLaunchAct2Mission(m.id)}
                            className="w-full rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-orange-500"
                          >
                            {completed
                              ? 'Replay Mission'
                              : m.id === 'dead_air' || m.id === 'blinkstorm'
                                ? 'Start Mission'
                                : 'Inspect Mission Lead'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeStation === 'upgrade_station' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/25 bg-amber-950/20 px-3.5 py-2.5 text-xs text-slate-300">
                <span>
                  Earn <strong className="text-orange-300">Embers</strong> from Street
                  Events, Flight Ring Trials, and KILLA Files across Meridian City.
                </span>
                <span className="font-mono-tabular text-[11px] text-amber-200">
                  DMG {Math.round(mult.punchDamageMult * 100)}% · HP {mult.maxHealth} ·
                  SPD {Math.round(mult.flightSpeedMult * 100)}%
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {UPGRADE_DEFS.map((def) => {
                  const lvl = act2.upgrades[def.id] ?? 0;
                  const maxed = lvl >= 3;
                  const cost = maxed ? 0 : def.costs[lvl];
                  const canAfford = !maxed && act2.embers >= cost;
                  const nextLabel = maxed ? 'Maximum Tier Reached' : def.levelLabels[lvl];

                  return (
                    <div
                      key={def.id}
                      className="flex flex-col justify-between rounded-xl border border-white/15 bg-slate-900/85 p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {getUpgradeIcon(def.id)}
                            <h3 className="text-sm font-bold text-white">{def.name}</h3>
                          </div>
                          <div className="flex items-center gap-1" aria-label={`Level ${lvl} of 3`}>
                            {[0, 1, 2].map((pip) => (
                              <span
                                key={pip}
                                className={`h-2 w-4 rounded-xs ${
                                  pip < lvl ? 'bg-amber-400' : 'bg-slate-700'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-300">{def.description}</p>
                        <div className="mt-2 font-mono-tabular text-[11px] font-semibold text-amber-300">
                          {maxed ? nextLabel : `Next Tier: ${nextLabel}`}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={maxed || !canAfford}
                        onClick={() => onPurchaseUpgrade(def.id)}
                        className={`mt-3 w-full rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                          maxed
                            ? 'cursor-default border border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                            : canAfford
                              ? 'bg-amber-600 text-white hover:bg-amber-500'
                              : 'cursor-not-allowed border border-white/10 bg-slate-800 text-slate-400'
                        }`}
                      >
                        {maxed
                          ? 'MAXED (Lv 3)'
                          : `Upgrade Lv ${lvl + 1} · ${cost} Embers`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeStation === 'files_terminal' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-400/25 bg-cyan-950/20 px-3.5 py-2.5">
                <div className="text-xs text-slate-300">
                  Recovered drives decrypt KILLA&apos;s Project Phonix logs and grant{' '}
                  <strong className="text-orange-300">+40 Embers</strong> each.
                </div>
                <button
                  type="button"
                  aria-pressed={act2.filesRevealedOnMap}
                  onClick={() => onToggleRevealFiles(!act2.filesRevealedOnMap)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    act2.filesRevealedOnMap
                      ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                      : 'border-white/15 bg-slate-900 text-slate-300 hover:border-cyan-400/50'
                  }`}
                >
                  {act2.filesRevealedOnMap
                    ? 'Uncollected Files Shown on Map'
                    : 'Reveal Uncollected Files on Map'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-[270px_1fr]">
                {/* Document List */}
                <div className="max-h-[340px] divide-y divide-white/5 overflow-y-auto rounded-lg border border-white/10 bg-slate-950/85">
                  {act2.killaFiles.map((file) => {
                    const active = file.id === selectedFile?.id;
                    return (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => setSelectedFileId(file.id)}
                        className={`block w-full px-3 py-2.5 text-left transition-colors ${
                          active
                            ? 'bg-cyan-500/18 text-white'
                            : 'text-slate-300 hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                          <span className="truncate font-mono-tabular">
                            {file.code}
                          </span>
                          <span
                            className={`text-[10px] uppercase ${
                              file.collected ? 'text-emerald-400' : 'text-slate-500'
                            }`}
                          >
                            {file.collected ? 'Decrypted' : 'Locked'}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs font-medium">
                          {file.collected ? file.title : `Encrypted Signal · ${file.regionName}`}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Reader Pane */}
                {selectedFile && (
                  <div className="flex flex-col justify-between rounded-lg border border-white/15 bg-slate-950/90 p-4">
                    {selectedFile.collected ? (
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                          <div>
                            <div className="font-mono-tabular text-[11px] font-bold text-cyan-300">
                              {selectedFile.code} · {selectedFile.category}
                            </div>
                            <h3 className="mt-0.5 text-base font-bold text-white">
                              {selectedFile.title}
                            </h3>
                          </div>
                          <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-emerald-300 uppercase">
                            Decrypted
                          </span>
                        </div>
                        <div className="mt-2.5 text-[11px] text-slate-400">
                          Author: <span className="text-slate-200">{selectedFile.author}</span> ·{' '}
                          Recovered: <span className="text-slate-200">{selectedFile.locationHint}</span>
                        </div>
                        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-200">
                          {selectedFile.body}
                        </p>
                      </div>
                    ) : (
                      <div className="flex h-full min-h-[200px] flex-col items-center justify-center text-center">
                        <Lock className="h-8 w-8 text-slate-500" />
                        <h3 className="mt-3 font-mono-tabular text-sm font-bold text-slate-200">
                          {selectedFile.code} — FILE ENCRYPTED
                        </h3>
                        <p className="mt-1.5 max-w-sm text-xs text-slate-400">
                          Signal Sector: <span className="text-cyan-300">{selectedFile.regionName}</span>
                          <br />
                          Hint: {selectedFile.locationHint}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
