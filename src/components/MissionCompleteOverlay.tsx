import { ArrowRight, CheckCircle2, Flame, Home } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Mission1SavedStats } from '../game/mission/StorySave';
import { MissionTelemetry } from '../game/types';

interface MissionCompleteOverlayProps {
  mission: MissionTelemetry;
  savedStats: Mission1SavedStats | null;
  isStoryTransitionMode: boolean;
  onAdvanceToNextChapter: () => void;
  onStartMission2PartA: () => void;
  onContinueToOpenWorld: () => void;
  onCompleteMission3ToCity?: () => void;
  onCompleteMission4ToCity?: () => void;
  onCompleteMission5ToCity?: () => void;
  onCompleteMission6ToCity?: () => void;
  onReturnToTitle: () => void;
}

type TransitionStage =
  | 'summary'
  | 'fade_black'
  | 'mission2_card'
  | 'to_be_continued';

const SUMMARY_DURATION_MS = 4500;
const FADE_DURATION_MS = 850;
const MISSION2_CARD_DURATION_MS = 2300;

export function MissionCompleteOverlay({
  mission,
  savedStats,
  isStoryTransitionMode,
  onAdvanceToNextChapter,
  onStartMission2PartA,
  onContinueToOpenWorld,
  onCompleteMission3ToCity,
  onCompleteMission4ToCity,
  onCompleteMission5ToCity,
  onCompleteMission6ToCity,
  onReturnToTitle,
}: MissionCompleteOverlayProps) {
  const isMission2Summary =
    mission.mode === 'mission2_part_b' && mission.missionComplete;
  const isMission3Summary =
    mission.mode === 'mission3_part_b' && mission.missionComplete;
  const isMission4Summary =
    mission.mode === 'mission4_part_b' && mission.missionComplete;
  const isMission5Summary =
    mission.mode === 'mission5_part_b' && mission.missionComplete;
  const isMission6Summary =
    mission.mode === 'mission6_part_b' && mission.missionComplete;
  const isEndToBeContinued = Boolean(mission.toBeContinued);
  const active =
    mission.missionComplete || isStoryTransitionMode || isEndToBeContinued;
  const [stage, setStage] = useState<TransitionStage>('summary');
  const [summaryPct, setSummaryPct] = useState(0);

  useEffect(() => {
    if (!active) {
      setStage('summary');
      setSummaryPct(0);
      return;
    }
    if (isEndToBeContinued) {
      setStage('to_be_continued');
      return;
    }
    if (isStoryTransitionMode && !mission.missionComplete) {
      setStage('mission2_card');
      return;
    }
    setStage('summary');
    setSummaryPct(0);
  }, [active, isEndToBeContinued, isStoryTransitionMode, mission.missionComplete]);

  useEffect(() => {
    if (!active) return;

    if (stage === 'summary') {
      const start = performance.now();
      let raf = 0;
      const tick = (now: number) => {
        const elapsed = now - start;
        setSummaryPct(Math.min(100, (elapsed / SUMMARY_DURATION_MS) * 100));
        if (elapsed >= SUMMARY_DURATION_MS) {
          setStage('fade_black');
          return;
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }

    if (stage === 'fade_black') {
      const t = window.setTimeout(() => {
        if (isMission6Summary && onCompleteMission6ToCity) {
          onCompleteMission6ToCity();
        } else if (isMission5Summary && onCompleteMission5ToCity) {
          onCompleteMission5ToCity();
        } else if (isMission4Summary && onCompleteMission4ToCity) {
          onCompleteMission4ToCity();
        } else if (isMission3Summary && onCompleteMission3ToCity) {
          onCompleteMission3ToCity();
        } else if (isMission2Summary) {
          onContinueToOpenWorld();
        } else {
          onAdvanceToNextChapter();
          setStage('mission2_card');
        }
      }, FADE_DURATION_MS);
      return () => window.clearTimeout(t);
    }

    if (stage === 'mission2_card') {
      const t = window.setTimeout(() => {
        onStartMission2PartA();
      }, MISSION2_CARD_DURATION_MS);
      return () => window.clearTimeout(t);
    }
  }, [
    active,
    stage,
    isMission2Summary,
    isMission3Summary,
    isMission4Summary,
    isMission5Summary,
    isMission6Summary,
    onAdvanceToNextChapter,
    onStartMission2PartA,
    onContinueToOpenWorld,
    onCompleteMission3ToCity,
    onCompleteMission4ToCity,
    onCompleteMission5ToCity,
    onCompleteMission6ToCity,
  ]);

  if (!active) return null;

  const elapsedSeconds = mission.missionComplete
    ? mission.elapsedSeconds
    : (savedStats?.elapsedSeconds ?? mission.elapsedSeconds);
  const guardsNeutralized = mission.missionComplete
    ? mission.guardsNeutralized
    : (savedStats?.guardsNeutralized ?? mission.guardsNeutralized);
  const totalGuards = mission.missionComplete
    ? mission.totalGuards
    : (savedStats?.totalGuards ?? mission.totalGuards);
  const rebirthUsed = mission.missionComplete
    ? mission.rebirthUsed
    : (savedStats?.rebirthUsed ?? mission.rebirthUsed);

  if (stage === 'mission2_card' || stage === 'to_be_continued') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          stage === 'to_be_continued' ? 'To Be Continued' : 'Mission 2: Freefall'
        }
        className="fixed inset-0 z-50 flex items-center justify-center bg-black px-6 text-center select-none"
      >
        <div className="flex max-w-lg flex-col items-center">
          <div className="font-mono-tabular text-xs font-semibold tracking-[0.38em] text-orange-400/85 uppercase">
            {stage === 'to_be_continued' && mission.toBeContinuedSubtitle
              ? mission.toBeContinuedSubtitle
              : 'Chapter Two'}
          </div>
          <h2
            className="mt-3 font-display text-4xl font-extrabold tracking-[0.16em] text-white uppercase sm:text-6xl"
            style={{
              textShadow:
                stage === 'to_be_continued' && mission.toBeContinuedTitle
                  ? '0 0 36px rgba(56, 189, 248, 0.55)'
                  : '0 0 36px rgba(255, 107, 0, 0.5)',
            }}
          >
            {stage === 'to_be_continued' && mission.toBeContinuedTitle
              ? mission.toBeContinuedTitle
              : 'MISSION 2: FREEFALL'}
          </h2>
          <div className="mt-5 h-px w-40 bg-gradient-to-r from-transparent via-orange-500/70 to-transparent" />

          {stage === 'to_be_continued' && (
            <div className="mt-7 flex flex-col items-center">
              <div className="font-mono-tabular text-base font-bold tracking-[0.42em] text-amber-300 uppercase sm:text-lg">
                TO BE CONTINUED
              </div>
              <p className="mt-2.5 max-w-sm text-xs leading-relaxed text-slate-400">
                Your story checkpoint has been saved automatically.
              </p>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="mt-7 inline-flex items-center gap-2 rounded-lg border border-white/20 bg-slate-900/90 px-5 py-2.5 font-display text-xs font-bold tracking-widest text-slate-100 uppercase transition-colors hover:border-orange-400/65 hover:text-white"
              >
                <Home className="h-3.5 w-3.5 text-orange-400" />
                <span>Return to Title</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (isMission6Summary) {
    const s6 = mission.mission6Stats;
    const isSpared = s6?.choice === 'spared';
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mission 6: Zero Second - Complete"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#090704]/95 p-4 select-none"
      >
        <div
          className={`w-full max-w-md rounded-xl border bg-[#120d05]/96 p-6 text-center shadow-2xl sm:p-8 ${
            isSpared ? 'border-amber-400/70' : 'border-red-500/70'
          }`}
        >
          <div
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border ${
              isSpared
                ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                : 'border-red-500/70 bg-red-600/20 text-red-300'
            }`}
          >
            <Flame className="h-6 w-6" />
          </div>
          <div className="mt-3 font-mono-tabular text-[11px] font-semibold tracking-[0.26em] text-amber-300 uppercase">
            Meridian Skyway Bridge · Act II
          </div>
          <h2 className="mt-1 font-display text-2xl font-extrabold tracking-wider text-white uppercase sm:text-3xl">
            MISSION 6: ZERO SECOND - COMPLETE
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            {isSpared
              ? 'TEMPO spared. Afterburn unlocked and the convoy manifest recovered.'
              : 'TEMPO absorbed. Stopped Clock unlocked and the convoy manifest recovered.'}
          </p>
          <div className="mt-6 grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-slate-950/85 p-3">
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">Time</div>
              <div className="mt-0.5 font-mono-tabular text-sm font-bold text-white">
                {(s6?.elapsedSeconds ?? mission.elapsedSeconds).toFixed(1)}s
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">Parries</div>
              <div className="mt-0.5 font-mono-tabular text-sm font-bold text-amber-300">
                {s6?.parries ?? 0}
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">Choice</div>
              <div
                className={`mt-0.5 font-display text-xs font-extrabold uppercase ${
                  isSpared ? 'text-amber-300' : 'text-red-400'
                }`}
              >
                {isSpared ? 'Spared' : 'Absorbed'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onCompleteMission6ToCity?.()}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 font-display text-xs font-extrabold tracking-widest text-slate-950 uppercase transition-colors hover:bg-amber-400"
          >
            <span>Return to Meridian City</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (isMission5Summary) {
    const s5 = mission.mission5Stats;
    const isSpared = s5?.choice === 'spared';
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mission 5: Hollow City - Complete"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#06030d]/95 p-4 select-none"
      >
        <div
          className={`w-full max-w-md rounded-xl border bg-[#0b0518]/96 p-6 text-center shadow-2xl sm:p-8 ${
            isSpared ? 'border-purple-400/65' : 'border-red-500/65'
          }`}
        >
          <div
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border ${
              isSpared
                ? 'border-purple-400/70 bg-purple-500/20 text-purple-200'
                : 'border-red-500/70 bg-red-600/20 text-red-300'
            }`}
          >
            <Flame className="h-6 w-6" />
          </div>
          <div className="mt-3 font-mono-tabular text-[11px] font-semibold tracking-[0.26em] text-purple-300 uppercase">
            Lowell Clocktower · Act II
          </div>
          <h2 className="mt-1 font-display text-2xl font-extrabold tracking-wider text-white uppercase sm:text-3xl">
            MISSION 5: HOLLOW CITY - COMPLETE
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Marionette defeated. Ember Link (Slot 3) unlocked and the Lowell District is free.
          </p>
          <div className="mt-6 grid grid-cols-4 gap-2 rounded-lg border border-white/10 bg-slate-950/85 p-3">
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">Time</div>
              <div className="mt-0.5 font-mono-tabular text-sm font-bold text-white">
                {(s5?.elapsedSeconds ?? mission.elapsedSeconds).toFixed(1)}s
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">Spotted</div>
              <div className="mt-0.5 font-mono-tabular text-sm font-bold text-purple-200">
                {s5?.timesSpotted ?? 0}
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">Blocks</div>
              <div className="mt-0.5 font-mono-tabular text-sm font-bold text-amber-300">
                {s5?.blocksFreed ?? 4}/4
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">Choice</div>
              <div
                className={`mt-0.5 font-display text-xs font-extrabold uppercase ${
                  isSpared ? 'text-purple-300' : 'text-red-400'
                }`}
              >
                {isSpared ? 'Spared' : 'Absorbed'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onCompleteMission5ToCity?.()}
            className="mt-6 inline-flex items-center gap-2 rounded-lg border border-purple-400/60 bg-purple-500/20 px-5 py-2.5 font-display text-xs font-bold tracking-widest text-purple-100 uppercase transition-colors hover:bg-purple-500/30"
          >
            <span>Return to Lowell Clocktower</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (isMission4Summary) {
    const s4 = mission.mission4Stats;
    const isSpared = s4?.choice === 'spared';
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mission 4: Blinkstorm - Complete"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#040811]/95 p-4 select-none"
      >
        <div
          className={`w-full max-w-md rounded-xl border bg-[#061019]/96 p-6 text-center shadow-2xl sm:p-8 ${
            isSpared ? 'border-teal-400/65' : 'border-red-500/65'
          }`}
        >
          <div
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border ${
              isSpared
                ? 'border-teal-400/70 bg-teal-500/20 text-teal-300'
                : 'border-red-500/70 bg-red-600/20 text-red-300'
            }`}
          >
            <Flame className="h-6 w-6" />
          </div>
          <div className="mt-3 font-mono-tabular text-[11px] font-semibold tracking-[0.26em] text-teal-300 uppercase">
            Halcyon Tower · Act II
          </div>
          <h2 className="mt-1 font-display text-2xl font-extrabold tracking-wider text-white uppercase sm:text-3xl">
            MISSION 4: BLINKSTORM - COMPLETE
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Blink defeated. Flashpoint (Slot 2) unlocked and D-12 archive added to Files Terminal.
          </p>
          <div className="mt-6 grid grid-cols-3 gap-2.5 rounded-lg border border-white/10 bg-slate-950/85 p-3">
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                Time
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-bold text-white">
                {(s4?.elapsedSeconds ?? mission.elapsedSeconds).toFixed(1)}s
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                Counters
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-bold text-teal-300">
                {s4?.perfectCounters ?? 0}
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                Choice
              </div>
              <div
                className={`mt-0.5 font-display text-sm font-extrabold uppercase ${
                  isSpared ? 'text-teal-300' : 'text-red-400'
                }`}
              >
                {isSpared ? 'Spared' : 'Absorbed'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onCompleteMission4ToCity?.()}
            className="mt-6 inline-flex items-center gap-2 rounded-lg border border-teal-400/60 bg-teal-500/20 px-5 py-2.5 font-display text-xs font-bold tracking-widest text-teal-100 uppercase transition-colors hover:bg-teal-500/30"
          >
            <span>Return to Halcyon Tower</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (isMission3Summary) {
    const s3 = mission.mission3Stats;
    const isSpared = s3?.choice === 'spared';
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mission 3: Dead Air - Complete"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#040811]/95 p-4 select-none"
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 z-20 bg-black transition-opacity duration-700 ${
            stage === 'fade_black' ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <div
          className={`w-full max-w-md rounded-xl border bg-[#070e1b]/96 p-6 text-center shadow-2xl sm:p-8 ${
            isSpared ? 'border-amber-400/60' : 'border-red-500/60'
          }`}
        >
          <div
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border ${
              isSpared
                ? 'border-amber-400/70 bg-amber-500/20 text-amber-300'
                : 'border-red-500/70 bg-red-600/20 text-red-300'
            }`}
          >
            <Flame className="h-6 w-6" />
          </div>

          <div className="mt-3 font-mono-tabular text-[11px] font-semibold tracking-[0.26em] text-sky-300 uppercase">
            Meridian Arena · Act II
          </div>

          <h2 className="mt-1 font-display text-2xl font-extrabold tracking-wider text-white uppercase sm:text-3xl">
            MISSION 3: DEAD AIR - COMPLETE
          </h2>

          <p className="mt-2 text-sm text-slate-300">
            Klaxon defeated. Blinkstorm, Hollow City, and Zero Second are now unlocked.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-2.5 rounded-lg border border-white/10 bg-slate-950/85 p-3">
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                Time Taken
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-bold text-white">
                {(s3?.elapsedSeconds ?? mission.elapsedSeconds).toFixed(1)}s
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                Choice Made
              </div>
              <div
                className={`mt-0.5 font-display text-base font-extrabold uppercase ${
                  isSpared ? 'text-amber-300' : 'text-red-400'
                }`}
              >
                {isSpared ? 'Spared' : 'Absorbed'}
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                Civilians Saved
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-bold text-emerald-300">
                {s3?.civiliansSaved ?? 200}
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                Civilians Hurt
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-bold text-rose-300">
                {s3?.civiliansHurt ?? 0}
              </div>
            </div>
          </div>

          <div className="mt-6">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
              <span>Returning outside Meridian Arena...</span>
              <button
                type="button"
                onClick={() => setStage('fade_black')}
                className={`inline-flex items-center gap-1 font-semibold ${
                  isSpared
                    ? 'text-amber-300 hover:text-amber-200'
                    : 'text-red-300 hover:text-red-200'
                }`}
              >
                <span>Return to City</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full origin-left transition-all duration-75 ${
                  isSpared
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                    : 'bg-gradient-to-r from-red-700 to-rose-400'
                }`}
                style={{ width: `${summaryPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isMission2Summary) {
    const stats = mission.partBStats;
    const m2Time = stats?.elapsedSeconds ?? mission.elapsedSeconds;
    const caught = stats?.timesCaught ?? 0;
    const rings = stats?.ringsPassed ?? 0;
    const totalRings = stats?.totalRings ?? 16;

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mission 2: Freefall - Complete"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#040811]/95 p-4 select-none"
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 z-20 bg-black transition-opacity duration-700 ${
            stage === 'fade_black' ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <div className="w-full max-w-md rounded-xl border border-orange-400/55 bg-[#070e1b]/96 p-6 text-center shadow-[0_0_55px_rgba(255,107,0,0.28)] sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-orange-400/60 bg-orange-500/20 text-orange-300">
            <Flame className="h-6 w-6" />
          </div>

          <div className="mt-3 font-mono-tabular text-[11px] font-semibold tracking-[0.26em] text-orange-300 uppercase">
            Meridian City · Founders Square
          </div>

          <h2 className="mt-1 font-display text-2xl font-extrabold tracking-wider text-white uppercase sm:text-3xl">
            MISSION 2: FREEFALL - COMPLETE
          </h2>

          <p className="mt-2 text-sm text-slate-300">
            PHONIX survived Vanguard and unlocked Rebirth. Meridian City is now open.
          </p>

          <div className="mt-6 grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-slate-950/85 p-3">
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                Time Taken
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-bold text-white">
                {m2Time.toFixed(1)}s
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                Times Caught
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-bold text-rose-300">
                {caught}
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                Rings Passed
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-bold text-orange-300">
                {rings}/{totalRings}
              </div>
            </div>
          </div>

          <div className="mt-6">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
              <span>Entering Meridian City...</span>
              <button
                type="button"
                onClick={() => setStage('fade_black')}
                className="inline-flex items-center gap-1 font-semibold text-orange-300 hover:text-orange-200"
              >
                <span>Explore City</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full origin-left bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-75"
                style={{ width: `${summaryPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mission 1: Ignition - Complete"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040811]/94 p-4 backdrop-blur-sm select-none"
    >
      {/* Smooth Fade-to-Black Transition Veil */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-20 bg-black transition-opacity duration-700 ${
          stage === 'fade_black' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <div className="w-full max-w-md rounded-xl border border-orange-400/55 bg-[#070e1b]/96 p-6 text-center shadow-[0_0_55px_rgba(255,107,0,0.28)] sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/55 bg-emerald-500/15 text-emerald-300">
          <CheckCircle2 className="h-6 w-6" />
        </div>

        <div className="mt-3 font-mono-tabular text-[11px] font-semibold tracking-[0.26em] text-orange-300 uppercase">
          KILLA Tower · Labs &amp; Atrium
        </div>

        <h2 className="mt-1 font-display text-2xl font-extrabold tracking-wider text-white uppercase sm:text-3xl">
          MISSION 1: IGNITION - COMPLETE
        </h2>

        <p className="mt-2 text-sm text-slate-300">
          PHONIX survived Drake&apos;s shockwave and reached the upper skybridge.
        </p>

        {/* Tabular Run Summary */}
        <div className="mt-6 grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-slate-950/85 p-3">
          <div>
            <div className="text-[10px] tracking-wider text-slate-400 uppercase">
              Time Taken
            </div>
            <div className="mt-0.5 font-mono-tabular text-base font-bold text-white">
              {elapsedSeconds.toFixed(1)}s
            </div>
          </div>
          <div>
            <div className="text-[10px] tracking-wider text-slate-400 uppercase">
              Guards KO&apos;d
            </div>
            <div className="mt-0.5 font-mono-tabular text-base font-bold text-cyan-300">
              {guardsNeutralized}/{totalGuards}
            </div>
          </div>
          <div>
            <div className="text-[10px] tracking-wider text-slate-400 uppercase">
              Rebirth Used
            </div>
            <div
              className={`mt-0.5 inline-flex items-center justify-center gap-1 font-mono-tabular text-base font-bold ${
                rebirthUsed ? 'text-orange-400' : 'text-emerald-300'
              }`}
            >
              {rebirthUsed && <Flame className="h-3.5 w-3.5" />}
              <span>{rebirthUsed ? 'Yes' : 'No'}</span>
            </div>
          </div>
        </div>

        {/* Continuous Story Progress Bar */}
        <div className="mt-6">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
            <span>Continuing to next chapter...</span>
            <button
              type="button"
              onClick={() => setStage('fade_black')}
              className="inline-flex items-center gap-1 font-semibold text-orange-300 hover:text-orange-200"
            >
              <span>Continue</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full origin-left bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-75"
              style={{ width: `${summaryPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
