import { Flame } from 'lucide-react';
import { HeroPowerSlotState } from '../game/types';

interface HeroPowerBarProps {
  powers: readonly HeroPowerSlotState[];
  onTriggerSlot: (slot: number) => void;
  onTriggerCallIn?: (slot: number) => void;
}

const CIRCLE_R = 20;
const CIRCLE_C = 2 * Math.PI * CIRCLE_R;
const CALLIN_R = 22.5;
const CALLIN_C = 2 * Math.PI * CALLIN_R;

function HeroSilhouetteSvg({ heroId, color }: { heroId: string; color: string }) {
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
 * 4-slot Hero Power Loadout Bar (Keys 1–4, Hold Tab to swap, Alt + slot for Ally Call-In).
 * - Empty slots show a dark silhouette.
 * - Spared hero slots glow warm gold and show an outer Ally Call-In cooldown ring.
 * - Absorbed hero slots burn dark red with the hero silhouette in flames.
 */
export function HeroPowerBar({ powers, onTriggerSlot, onTriggerCallIn }: HeroPowerBarProps) {
  return (
    <div
      aria-label="Hero Powers Loadout (Slots 1-4)"
      className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/15 bg-[#050b14]/88 px-2.5 py-1.5 shadow-xl"
    >
      {powers.slice(0, 4).map((p) => {
        const cdFrac =
          p.cooldown > 0 ? Math.max(0, Math.min(1, p.cooldownRemaining / p.cooldown)) : 0;
        const ringOffset = CIRCLE_C * cdFrac;
        const callInTotal = p.callInCooldown ?? 1;
        const callInRem = p.callInCooldownRemaining ?? 0;
        const callInFrac =
          callInTotal > 0 ? Math.max(0, Math.min(1, callInRem / callInTotal)) : 0;
        const callInOffset = CALLIN_C * callInFrac;
        const isSpared = p.unlocked && p.variant === 'resonance';
        const isAbsorbed = p.unlocked && p.variant === 'scorched';

        return (
          <button
            key={p.slot}
            type="button"
            disabled={!p.unlocked}
            title={
              p.unlocked
                ? `${p.name} (${isAbsorbed ? 'Absorbed' : 'Spared'}) — ${p.description}${p.canCallIn ? ` | Alt+${p.slot}: Call In ${p.heroId}` : ''}`
                : `Empty Slot ${p.slot} · Hold Tab or visit Genome Map`
            }
            onClick={(e) => {
              if (e.altKey && p.canCallIn && onTriggerCallIn) {
                onTriggerCallIn(p.slot);
              } else if (p.unlocked) {
                onTriggerSlot(p.slot);
              }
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
            {isAbsorbed && (
              <Flame
                aria-hidden="true"
                className="pointer-events-none absolute -top-1.5 h-5 w-5 text-red-500/80"
              />
            )}

            <HeroSilhouetteSvg
              heroId={p.heroId}
              color={!p.unlocked ? '#1e293b' : isSpared ? '#fde68a' : '#f87171'}
            />

            {/* Main + Ally Call-In Cooldown Rings */}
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
                  stroke={isSpared ? 'rgba(251, 191, 36, 0.22)' : 'rgba(239, 68, 68, 0.22)'}
                  strokeWidth="2.4"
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
                {p.canCallIn && (
                  <circle
                    cx="24"
                    cy="24"
                    r={CALLIN_R}
                    stroke={callInFrac > 0 ? '#38bdf8' : 'rgba(56,189,248,0.35)'}
                    strokeWidth="1.6"
                    fill="none"
                    strokeDasharray={CALLIN_C}
                    strokeDashoffset={callInOffset}
                  />
                )}
              </svg>
            )}

            <span
              className={`absolute top-0.5 left-1 font-mono-tabular text-[9px] font-bold ${
                !p.unlocked ? 'text-slate-500' : isSpared ? 'text-amber-300' : 'text-red-300'
              }`}
            >
              {p.slot}
            </span>

            {p.canCallIn && callInFrac <= 0 && (
              <span className="pointer-events-none absolute right-0.5 bottom-0.5 font-mono-tabular text-[7px] font-bold text-sky-300">
                ALT
              </span>
            )}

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
