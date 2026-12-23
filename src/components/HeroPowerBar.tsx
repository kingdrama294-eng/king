import { Flame } from 'lucide-react';
import { HeroPowerSlotState } from '../game/types';

interface HeroPowerBarProps {
  powers: readonly HeroPowerSlotState[];
  onTriggerSlot: (slot: number) => void;
}

const CIRCLE_R = 20;
const CIRCLE_C = 2 * Math.PI * CIRCLE_R;

function HeroSilhouetteSvg({ heroId, color }: { heroId: string; color: string }) {
  // Simple distinctive silhouette per hero
  return (
    <svg viewBox="0 0 36 36" className="h-6 w-6">
      <circle cx="18" cy="10" r="5" fill={color} />
      {heroId === 'drake' && (
        <>
          <path d="M9 32 L12 16 L24 16 L27 32 Z" fill={color} />
          <path d="M6 12 Q18 6 30 12" stroke={color} strokeWidth="2" fill="none" opacity="0.65" />
        </>
      )}
      {heroId === 'emily' && (
        <path d="M11 32 L13 17 L10 15 L15 15 L21 15 L26 15 L23 17 L25 32 Z" fill={color} />
      )}
      {heroId === 'kai' && (
        <>
          <path d="M10 32 L12 16 L24 16 L26 32 Z" fill={color} />
          <circle cx="18" cy="10" r="8" stroke={color} strokeWidth="1.4" fill="none" opacity="0.5" />
        </>
      )}
      {heroId === 'brian' && (
        <path d="M12 32 L14 16 L22 16 L24 32 Z M24 16 L30 22" fill={color} stroke={color} strokeWidth="2" />
      )}
      {heroId === 'mark' && (
        <path d="M6 32 L9 15 L27 15 L30 32 Z" fill={color} />
      )}
    </svg>
  );
}

/**
 * Reusable 5-slot Hero Power Bar numbered 1 to 5.
 * - Locked slots show a dark silhouette.
 * - Spared hero slots glow warm gold.
 * - Absorbed hero slots burn dark red with the hero silhouette in flames.
 * - Cooldown renders as a circular filling progress ring around the slot.
 */
export function HeroPowerBar({ powers, onTriggerSlot }: HeroPowerBarProps) {
  return (
    <div
      aria-label="Hero Powers (Slots 1-5)"
      className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/15 bg-[#050b14]/88 px-2.5 py-1.5 shadow-xl"
    >
      {powers.map((p) => {
        const cdFrac =
          p.cooldown > 0 ? Math.max(0, Math.min(1, p.cooldownRemaining / p.cooldown)) : 0;
        const ringOffset = CIRCLE_C * cdFrac;
        const isSpared = p.unlocked && p.variant === 'resonance';
        const isAbsorbed = p.unlocked && p.variant === 'scorched';

        return (
          <button
            key={p.slot}
            type="button"
            disabled={!p.unlocked}
            title={
              p.unlocked
                ? `${p.name} (${isAbsorbed ? 'Scorched' : 'Resonance'}) — ${p.description}`
                : `${p.name} · Locked`
            }
            onClick={(e) => {
              if (p.unlocked) onTriggerSlot(p.slot);
              e.currentTarget.blur();
            }}
            className={`relative flex h-12 w-12 items-center justify-center rounded-lg border transition-transform ${
              !p.unlocked
                ? 'cursor-not-allowed border-white/10 bg-slate-950/90 opacity-60'
                : isSpared
                  ? 'border-amber-400/90 bg-gradient-to-b from-amber-500/25 to-slate-950/95 shadow-[0_0_16px_rgba(251,191,36,0.42)] hover:scale-105'
                  : 'border-red-600/90 bg-gradient-to-b from-red-900/55 via-red-950/90 to-black shadow-[0_0_18px_rgba(220,38,38,0.55)] hover:scale-105'
            }`}
          >
            {/* Absorbed flame aura behind silhouette */}
            {isAbsorbed && (
              <Flame
                aria-hidden="true"
                className="pointer-events-none absolute -top-1.5 h-5 w-5 text-red-500/80"
              />
            )}

            {/* Silhouette Icon */}
            <HeroSilhouetteSvg
              heroId={p.heroId}
              color={
                !p.unlocked
                  ? '#1e293b'
                  : isSpared
                    ? '#fde68a'
                    : '#f87171'
              }
            />

            {/* Filling Cooldown Circle */}
            {p.unlocked && (
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                viewBox="0 0 48 48"
              >
                <circle
                  cx="24"
                  cy="24"
                  r={CIRCLE_R}
                  stroke={
                    isSpared
                      ? 'rgba(251, 191, 36, 0.25)'
                      : 'rgba(239, 68, 68, 0.25)'
                  }
                  strokeWidth="2.5"
                  fill="none"
                />
                {cdFrac > 0 && (
                  <circle
                    cx="24"
                    cy="24"
                    r={CIRCLE_R}
                    stroke={isSpared ? '#fbbf24' : '#ef4444'}
                    strokeWidth="3"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={CIRCLE_C}
                    strokeDashoffset={ringOffset}
                  />
                )}
              </svg>
            )}

            {/* Slot Number Badge */}
            <span
              className={`absolute top-0.5 left-1 font-mono-tabular text-[9px] font-bold ${
                !p.unlocked
                  ? 'text-slate-500'
                  : isSpared
                    ? 'text-amber-300'
                    : 'text-red-300'
              }`}
            >
              {p.slot}
            </span>

            {/* Cooldown Seconds */}
            {cdFrac > 0 && (
              <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/55 font-mono-tabular text-xs font-extrabold text-white">
                {p.cooldownRemaining.toFixed(1)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
