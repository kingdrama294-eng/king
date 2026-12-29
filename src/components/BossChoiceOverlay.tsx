import { BossChoiceTelemetry } from '../game/types';

interface BossChoiceOverlayProps {
  choice: BossChoiceTelemetry;
  onCutString?: (index: number) => void;
}

const RING_RADIUS = 38;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const KAI_STRING_POSITIONS = [
  { x: 18, tilt: -8 },
  { x: 31, tilt: -4 },
  { x: 44, tilt: -1 },
  { x: 56, tilt: 1 },
  { x: 69, tilt: 4 },
  { x: 82, tilt: 8 },
] as const;

/**
 * Reusable Choice Moment Framework used by every boss fight.
 * - Warm gold / deep red split tone, zero CSS backdrop-blur over WebGL.
 * - Supports hold-E / hold-Q actions as well as Kai's 6 clickable strings.
 * - No timer. Releasing early cancels progress so the player can change their mind.
 */
export function BossChoiceOverlay({ choice, onCutString }: BossChoiceOverlayProps) {
  const spareProgress = Math.max(0, Math.min(1, choice.spareHoldProgress));
  const absorbProgress = Math.max(0, Math.min(1, choice.absorbHoldProgress));
  const spareOffset = RING_CIRCUMFERENCE * (1 - spareProgress);
  const absorbOffset = RING_CIRCUMFERENCE * (1 - absorbProgress);

  const isCutStrings = choice.spareMode === 'cut_strings';
  const stringsTotal = choice.stringsTotal ?? 6;
  const stringsCut = choice.stringsCut ?? [];
  const cutCount = stringsCut.filter(Boolean).length;
  const roomLightAlpha = isCutStrings ? (cutCount / Math.max(1, stringsTotal)) * 0.42 : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Choose ${choice.bossLabel}'s fate`}
      className={`${isCutStrings ? 'pointer-events-auto' : 'pointer-events-none'} fixed inset-0 z-30 flex flex-col items-center justify-between select-none`}
    >
      {/* Subtle split-tone screen wash: warm gold left, deep red right */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(245, 158, 11, 0.24) 0%, rgba(245, 158, 11, 0.06) 38%, rgba(0,0,0,0) 50%, rgba(185, 28, 28, 0.08) 62%, rgba(153, 27, 27, 0.28) 100%)',
        }}
      />

      {/* Kai white-room brightening overlay as strings are cut */}
      {isCutStrings && roomLightAlpha > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle at 50% 42%, rgba(255, 252, 240, ${roomLightAlpha}) 0%, rgba(255, 247, 224, ${roomLightAlpha * 0.45}) 55%, rgba(255, 255, 255, 0) 100%)`,
          }}
        />
      )}

      {/* Top Title + Witness / LIVE indicator */}
      <div className="pointer-events-none relative z-10 mt-8 flex flex-col items-center text-center">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <span className="font-mono-tabular text-[11px] font-semibold tracking-[0.34em] text-slate-200/90 uppercase">
            The Choice · {choice.bossLabel}
          </span>
          {choice.isLiveBroadcast && (
            <span className="inline-flex items-center gap-1.5 rounded border border-red-400/80 bg-red-950/90 px-2 py-0.5 font-mono-tabular text-[10px] font-extrabold tracking-[0.22em] text-red-200 uppercase shadow-[0_0_16px_rgba(239,68,68,0.55)]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
              LIVE
            </span>
          )}
        </div>
        <div className="mt-1 font-display text-lg font-extrabold tracking-[0.18em] text-white uppercase sm:text-2xl">
          {choice.powerName}
        </div>
        {choice.witnessLabel && (
          <div className="mt-1 font-mono-tabular text-[10px] font-semibold tracking-[0.24em] text-amber-200/75 uppercase">
            {choice.witnessLabel}
          </div>
        )}
      </div>

      {/* Center Interactive Strings Layer (Kai Spare: The Strings) */}
      {isCutStrings && (
        <div className="relative z-20 flex w-full max-w-2xl flex-1 items-center justify-center px-6">
          <div className="relative h-64 w-full">
            {KAI_STRING_POSITIONS.slice(0, stringsTotal).map((cfg, idx) => {
              const cut = Boolean(stringsCut[idx]);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={cut}
                  onClick={() => onCutString?.(idx)}
                  aria-label={cut ? `String ${idx + 1} cut` : `Cut string ${idx + 1}`}
                  className={`group absolute top-0 h-full w-12 -translate-x-1/2 focus:outline-none ${
                    cut ? 'pointer-events-none opacity-25' : 'cursor-crosshair'
                  }`}
                  style={{ left: `${cfg.x}%` }}
                >
                  <span
                    className="mx-auto block h-full w-[3px] rounded-full transition-all duration-150 group-hover:w-[5px] group-hover:shadow-[0_0_18px_rgba(251,191,36,0.95)]"
                    style={{
                      transform: `rotate(${cfg.tilt}deg)`,
                      background: cut
                        ? 'linear-gradient(180deg, rgba(251,191,36,0.2) 0%, transparent 45%, transparent 55%, rgba(251,191,36,0.15) 100%)'
                        : 'linear-gradient(180deg, rgba(254,243,199,0.95) 0%, rgba(251,191,36,0.95) 50%, rgba(245,158,11,0.65) 100%)',
                      boxShadow: cut ? 'none' : '0 0 12px rgba(251,191,36,0.7)',
                    }}
                  />
                  {!cut && (
                    <span className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded border border-amber-300/75 bg-[#191103]/92 px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold text-amber-200 opacity-0 transition-opacity group-hover:opacity-100">
                      CUT
                    </span>
                  )}
                </button>
              );
            })}
            <div className="pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 rounded border border-amber-400/50 bg-[#140e04]/90 px-3 py-1 font-mono-tabular text-[11px] font-bold tracking-[0.2em] text-amber-200 uppercase">
              Strings Cut: {cutCount} / {stringsTotal}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Split Choice Cards */}
      <div className="pointer-events-none relative z-10 mb-12 grid w-full max-w-3xl grid-cols-1 gap-4 px-5 sm:grid-cols-2 sm:gap-10">
        {/* LEFT: SPARE */}
        <div
          className={`flex flex-col items-center rounded-xl border px-5 py-4 text-center transition-colors ${
            spareProgress > 0.02 || cutCount > 0
              ? 'border-amber-300 bg-[#1a1304]/92 shadow-[0_0_32px_rgba(251,191,36,0.42)]'
              : 'border-amber-400/55 bg-[#120d04]/90'
          }`}
        >
          <div className="relative flex h-24 w-24 items-center justify-center">
            <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
              <circle
                cx="48"
                cy="48"
                r={RING_RADIUS}
                stroke="rgba(251, 191, 36, 0.22)"
                strokeWidth="5"
                fill="none"
              />
              <circle
                cx="48"
                cy="48"
                r={RING_RADIUS}
                stroke="#fbbf24"
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={
                  isCutStrings
                    ? RING_CIRCUMFERENCE * (1 - cutCount / Math.max(1, stringsTotal))
                    : spareOffset
                }
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="font-display text-xl font-extrabold text-amber-300">
                {isCutStrings ? `${cutCount}/${stringsTotal}` : 'E'}
              </span>
              <span className="font-mono-tabular text-[9px] font-bold tracking-widest text-amber-200/80 uppercase">
                {isCutStrings ? 'Click' : 'Hold 2s'}
              </span>
            </div>
          </div>

          <div className="mt-2 font-display text-sm font-extrabold tracking-[0.18em] text-amber-200 uppercase sm:text-base">
            {choice.spareLabel || 'HOLD E: SPARE'}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-amber-100/85">
            {choice.spareActionText ||
              'Gain the Resonance version of their power. They live, and may stand with you at the end.'}
          </p>
        </div>

        {/* RIGHT: ABSORB (HOLD Q) */}
        <div
          className={`flex flex-col items-center rounded-xl border px-5 py-4 text-center transition-colors ${
            absorbProgress > 0.02
              ? 'border-red-400 bg-[#1c0507]/92 shadow-[0_0_32px_rgba(220,38,38,0.48)]'
              : 'border-red-500/55 bg-[#120406]/90'
          }`}
        >
          <div className="relative flex h-24 w-24 items-center justify-center">
            <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
              <circle
                cx="48"
                cy="48"
                r={RING_RADIUS}
                stroke="rgba(239, 68, 68, 0.22)"
                strokeWidth="5"
                fill="none"
              />
              <circle
                cx="48"
                cy="48"
                r={RING_RADIUS}
                stroke="#dc2626"
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={absorbOffset}
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="font-display text-2xl font-extrabold text-red-400">
                Q
              </span>
              <span className="font-mono-tabular text-[9px] font-bold tracking-widest text-red-300/80 uppercase">
                Hold 2s
              </span>
            </div>
          </div>

          <div className="mt-2 font-display text-sm font-extrabold tracking-[0.18em] text-red-300 uppercase sm:text-base">
            {choice.absorbLabel || 'HOLD Q: ABSORB'}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-red-100/85">
            {choice.absorbActionText ||
              'Gain the Scorched version of their power. Stronger. But they are gone for good.'}
          </p>
        </div>
      </div>
    </div>
  );
}
