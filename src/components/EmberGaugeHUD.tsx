import { Flame, ShieldAlert, Zap } from 'lucide-react';
import { EmberRebirthTelemetry } from '../game/types';

interface EmberGaugeHUDProps {
  ember: EmberRebirthTelemetry;
  onTriggerIgniteHint?: () => void;
}

/**
 * Renders the 3-segment Ember Gauge ring (plus +1 dark-red segment per absorbed hero),
 * Burnout countdown chip, Ignite hold progress ring around crosshair, Flare Time
 * warm vignette, Ashed death-screen overlay, and fusion/call-in/tutorial toasts.
 *
 * Uses zero backdrop-blur to stay fast over WebGL.
 */
export function EmberGaugeHUD({ ember }: EmberGaugeHUDProps) {
  const total = Math.max(1, ember.totalSegments);
  const r = 24;
  const cx = 32;
  const cy = 32;
  const circ = 2 * Math.PI * r;
  const gapPx = 4.5;
  const segArc = Math.max(4, (circ - total * gapPx) / total);

  const flareActive = ember.flareTimeRemaining > 0;

  return (
    <>
      {/* Flare Time warm tint edge vignette */}
      {flareActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-20"
          style={{
            background:
              'radial-gradient(circle at center, transparent 48%, rgba(249,115,22,0.28) 82%, rgba(185,28,28,0.42) 100%)',
          }}
        />
      )}

      {/* Ignite Hold Ring around screen center crosshair */}
      {ember.igniteHoldProgress > 0.02 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
        >
          <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90 drop-shadow-[0_0_8px_rgba(249,115,22,0.85)]">
            <circle
              cx="32"
              cy="32"
              r="24"
              fill="none"
              stroke="rgba(15,23,42,0.65)"
              strokeWidth="4"
            />
            <circle
              cx="32"
              cy="32"
              r="24"
              fill="none"
              stroke="#fb923c"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - Math.min(1, ember.igniteHoldProgress))}
            />
          </svg>
          <span className="absolute mt-20 font-mono-tabular text-[11px] font-bold tracking-widest text-orange-300 uppercase drop-shadow">
            Ignite
          </span>
        </div>
      )}

      {/* Ashed full-screen burnout fade + ticker */}
      {ember.ashedOverlayTimer > 0 && (
        <div
          aria-live="assertive"
          className="pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/82"
        >
          <Flame className="h-12 w-12 text-orange-500 animate-pulse" />
          <div className="mt-3 font-display text-3xl font-extrabold tracking-[0.22em] text-orange-200 uppercase">
            Ashed
          </div>
          <p className="mt-1.5 text-xs tracking-wider text-slate-300 uppercase">
            Reforming at THE NEST…
          </p>
        </div>
      )}

      {/* News ticker after Ashed */}
      {ember.ashedTickerText && ember.ashedOverlayTimer <= 0 && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-30 -translate-x-1/2 rounded border border-red-500/60 bg-red-950/92 px-3.5 py-1 font-mono-tabular text-[11px] font-bold tracking-wider text-red-100 uppercase shadow-lg">
          {ember.ashedTickerText}
        </div>
      )}

      {/* Fusion / Call-In / Tutorial Toasts */}
      {(ember.fusionBanner || ember.callInBanner || ember.tutorialToast) && (
        <div className="pointer-events-none fixed bottom-36 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1.5">
          {ember.fusionBanner && (
            <div className="inline-flex items-center gap-2 rounded-lg border border-sky-400/75 bg-slate-950/92 px-4 py-1.5 font-display text-xs font-extrabold tracking-widest text-sky-200 uppercase shadow-lg">
              <Zap className="h-4 w-4 text-amber-400" />
              {ember.fusionBanner}
            </div>
          )}
          {ember.callInBanner && (
            <div className="rounded-lg border border-amber-400/75 bg-slate-950/92 px-4 py-1.5 font-mono-tabular text-xs font-bold tracking-wide text-amber-200 shadow-lg">
              {ember.callInBanner}
            </div>
          )}
          {ember.tutorialToast && (
            <div className="max-w-md rounded-lg border border-orange-400/65 bg-[#070d16]/94 px-4 py-1.5 text-center text-xs font-semibold text-orange-100 shadow-lg">
              {ember.tutorialToast}
            </div>
          )}
        </div>
      )}

      {/* Compact Ember Gauge Ring (sits directly above the 4-slot bar) */}
      {ember.visible && (
        <div className="pointer-events-none flex flex-col items-center gap-1">
          <div className="flex items-center gap-2">
            {/* Burnout badge */}
            {ember.burnoutActive && (
              <div className="inline-flex items-center gap-1.5 rounded-md border border-red-500/70 bg-red-950/90 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-red-200 uppercase">
                <ShieldAlert className="h-3.5 w-3.5 text-red-400" />
                <span>
                  Burnout {Math.max(0, Math.ceil(ember.burnoutDuration - ember.burnoutTimer))}s ·{' '}
                  {ember.burnoutSegmentsRefilled}/1 seg
                </span>
              </div>
            )}

            {/* Flare Time indicator */}
            {flareActive && (
              <div className="inline-flex items-center gap-1 rounded-md border border-orange-400/80 bg-orange-950/90 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-orange-200 uppercase">
                <Flame className="h-3.5 w-3.5 text-orange-400" />
                <span>Flare {ember.flareTimeRemaining.toFixed(1)}s</span>
              </div>
            )}
          </div>

          <div
            aria-label={`Ember Gauge ${Math.round(ember.fillRatio * 100)}%`}
            className="relative flex h-16 w-16 items-center justify-center rounded-full border border-white/12 bg-[#050b14]/90 shadow-lg"
          >
            <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
              {Array.from({ length: total }).map((_, idx) => {
                const isExtra = idx >= ember.baseSegments;
                const segFill = Math.max(0, Math.min(1, ember.fillUnits - idx));
                const dashOffset = -(idx * (segArc + gapPx));
                const fillLen = segArc * segFill;
                return (
                  <g key={idx}>
                    {/* Track */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill="none"
                      stroke={isExtra ? 'rgba(127,29,29,0.45)' : 'rgba(51,65,85,0.65)'}
                      strokeWidth="5"
                      strokeDasharray={`${segArc} ${circ - segArc}`}
                      strokeDashoffset={dashOffset}
                    />
                    {/* Active fire fill */}
                    {segFill > 0.005 && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill="none"
                        stroke={
                          isExtra
                            ? '#dc2626'
                            : ember.isFull
                              ? '#fde047'
                              : '#f97316'
                        }
                        strokeWidth={ember.isFull ? '5.6' : '5'}
                        strokeLinecap="butt"
                        strokeDasharray={`${fillLen} ${circ - fillLen}`}
                        strokeDashoffset={dashOffset}
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            <div className="pointer-events-none absolute flex flex-col items-center justify-center text-center">
              <Flame
                className={`h-4 w-4 ${
                  ember.isFull
                    ? 'text-yellow-300'
                    : ember.burnoutActive
                      ? 'text-red-400'
                      : 'text-orange-400'
                }`}
              />
              <span className="font-mono-tabular text-[9px] font-bold text-slate-100">
                {ember.isFull
                  ? ember.rebirthUnbound
                    ? 'G FREE'
                    : 'HOLD G'
                  : `${ember.fillUnits.toFixed(1)}/${total}`}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
