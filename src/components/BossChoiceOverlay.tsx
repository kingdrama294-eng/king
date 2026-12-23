import { BossChoiceTelemetry } from '../game/types';

interface BossChoiceOverlayProps {
  choice: BossChoiceTelemetry;
}

const RING_RADIUS = 38;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Reusable boss decision screen used across all five boss fights.
 * Subtle split-tone framing: warm gold on left (SPARE), deep red on right (ABSORB).
 * Holding E or Q for 2 seconds fills the corresponding ring. No timer.
 */
export function BossChoiceOverlay({ choice }: BossChoiceOverlayProps) {
  const spareOffset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, choice.spareHoldProgress)));
  const absorbOffset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, choice.absorbHoldProgress)));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Choose ${choice.bossLabel}'s fate`}
      className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between select-none"
    >
      {/* Subtle split-tone screen wash: warm gold left, deep red right */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(245, 158, 11, 0.22) 0%, rgba(245, 158, 11, 0.06) 38%, rgba(0,0,0,0) 50%, rgba(185, 28, 28, 0.08) 62%, rgba(153, 27, 27, 0.26) 100%)',
        }}
      />

      {/* Top Subtle Title */}
      <div className="relative z-10 mt-10 text-center">
        <div className="font-mono-tabular text-[11px] font-semibold tracking-[0.34em] text-slate-200/85 uppercase">
          The Choice · {choice.bossLabel}
        </div>
        <div className="mt-1 font-display text-lg font-extrabold tracking-[0.18em] text-white uppercase sm:text-2xl">
          {choice.powerName}
        </div>
      </div>

      {/* Bottom Split Choice Cards */}
      <div className="relative z-10 mb-14 grid w-full max-w-3xl grid-cols-1 gap-4 px-5 sm:grid-cols-2 sm:gap-10">
        {/* LEFT: SPARE (HOLD E) */}
        <div
          className={`flex flex-col items-center rounded-xl border px-5 py-4 text-center transition-colors ${
            choice.spareHoldProgress > 0.02
              ? 'border-amber-300 bg-[#1a1304]/92 shadow-[0_0_36px_rgba(251,191,36,0.45)]'
              : 'border-amber-400/55 bg-[#120d04]/88'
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
                strokeDashoffset={spareOffset}
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="font-display text-2xl font-extrabold text-amber-300">
                E
              </span>
              <span className="font-mono-tabular text-[9px] font-bold tracking-widest text-amber-200/80 uppercase">
                Hold 2s
              </span>
            </div>
          </div>

          <div className="mt-2 font-display text-sm font-extrabold tracking-[0.2em] text-amber-200 uppercase sm:text-base">
            HOLD E: SPARE
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-amber-100/85">
            Gain the Resonance version of their power. They live, and may stand with you at the end.
          </p>
        </div>

        {/* RIGHT: ABSORB (HOLD Q) */}
        <div
          className={`flex flex-col items-center rounded-xl border px-5 py-4 text-center transition-colors ${
            choice.absorbHoldProgress > 0.02
              ? 'border-red-400 bg-[#1c0507]/92 shadow-[0_0_36px_rgba(220,38,38,0.5)]'
              : 'border-red-500/55 bg-[#120406]/88'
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

          <div className="mt-2 font-display text-sm font-extrabold tracking-[0.2em] text-red-300 uppercase sm:text-base">
            HOLD Q: ABSORB
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-red-100/85">
            Gain the Scorched version of their power. Stronger. But they are gone for good.
          </p>
        </div>
      </div>
    </div>
  );
}
