import { Flame, Radio } from 'lucide-react';

interface NewsBroadcastOverlayProps {
  headline: string;
  ticker: string;
}

export function NewsBroadcastOverlay({
  headline,
  ticker,
}: NewsBroadcastOverlayProps) {
  return (
    <div
      aria-label="Meridian 24 Breaking News Broadcast"
      className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-gradient-to-b from-[#040914] via-[#061124] to-[#030710] px-4 pb-36 pt-6 select-none"
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-xl border border-sky-400/40 bg-[#050d1c] shadow-[0_0_70px_rgba(14,165,233,0.28)]">
        {/* Top Studio Chyron Bar */}
        <div className="flex items-center justify-between border-b border-sky-400/25 bg-[#0a1830] px-4 py-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded bg-rose-600 px-2 py-0.5 font-mono-tabular text-[11px] font-extrabold tracking-widest text-white uppercase">
              <Radio className="h-3 w-3 animate-pulse" />
              Breaking News
            </span>
            <span className="font-display text-xs font-bold tracking-[0.2em] text-sky-200 uppercase sm:text-sm">
              Meridian 24 Network
            </span>
          </div>
          <span className="font-mono-tabular text-[11px] font-semibold tracking-wider text-rose-400 uppercase">
            Live · Founders Square
          </span>
        </div>

        {/* Main Studio Split Visual: Live Fire Column Replay + KILLA Statement */}
        <div className="relative grid grid-cols-1 gap-4 p-4 sm:grid-cols-[1.25fr_1fr] sm:p-5">
          {/* Stylized Broadcast Feed Frame */}
          <div className="relative flex h-44 flex-col justify-between overflow-hidden rounded-lg border border-white/15 bg-gradient-to-b from-[#080d1d] via-[#220c08] to-[#3b1206] p-3 sm:h-52">
            {/* Rising Fire Column Illustration */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto h-full w-24 bg-gradient-to-t from-orange-500/85 via-amber-400/60 to-transparent blur-sm"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto h-full w-9 bg-gradient-to-t from-yellow-200 via-orange-400 to-transparent opacity-90"
            />

            <div className="relative z-10 flex items-center justify-between font-mono-tabular text-[10px] font-bold text-white/90">
              <span className="rounded bg-black/60 px-1.5 py-0.5 text-rose-400">
                ● CAM 04 · CITIZEN FEED
              </span>
              <span className="rounded bg-black/60 px-1.5 py-0.5 text-amber-300">
                THERMAL SPIKE
              </span>
            </div>

            <div className="relative z-10 flex items-center gap-2 rounded border border-orange-400/35 bg-black/70 px-2.5 py-1.5">
              <Flame className="h-4 w-4 shrink-0 text-orange-400" />
              <div className="text-[11px] font-semibold text-orange-100">
                Unidentified Flame Signature — Downtown Crater
              </div>
            </div>
          </div>

          {/* KILLA Corporate Desk Card */}
          <div className="flex flex-col justify-between rounded-lg border border-sky-400/20 bg-slate-950/85 p-3.5">
            <div>
              <div className="font-mono-tabular text-[10px] font-bold tracking-[0.2em] text-sky-400 uppercase">
                Official Bulletin
              </div>
              <h2 className="mt-1.5 font-display text-base leading-snug font-extrabold tracking-wide text-white uppercase sm:text-lg">
                {headline}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                KILLA Corp security cordons have locked down Spire District corridors as authorities pursue five rogue enhanced operatives.
              </p>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2 font-mono-tabular text-[10px] text-slate-400">
              <span>KILLA PR DESK</span>
              <span className="text-amber-300">PRIORITY ALERT</span>
            </div>
          </div>
        </div>

        {/* Bottom Scrolling Chyron Ticker */}
        <div className="overflow-hidden border-t border-rose-500/40 bg-rose-950/75 px-3 py-1.5">
          <div className="truncate font-mono-tabular text-[11px] font-bold tracking-wider text-rose-100 uppercase">
            {ticker}
          </div>
        </div>
      </div>
    </div>
  );
}
