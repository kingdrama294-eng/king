import { Home, RotateCcw, Skull } from 'lucide-react';
import { useEffect } from 'react';

interface GameOverOverlayProps {
  partLabel: string;
  onRestartCheckpoint: () => void;
  onQuitToTitle: () => void;
}

export function GameOverOverlay({
  partLabel,
  onRestartCheckpoint,
  onQuitToTitle,
}: GameOverOverlayProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' && !e.repeat) {
        e.preventDefault();
        onRestartCheckpoint();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onRestartCheckpoint]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Over"
      className="pointer-events-auto fixed inset-0 z-[70] flex items-center justify-center bg-[#060306]/88 p-4 select-none"
      style={{
        boxShadow: 'inset 0 0 140px rgba(220, 38, 38, 0.35)',
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-rose-500/45 bg-[#0a0b12]/96 p-6 text-center shadow-[0_0_55px_rgba(225,29,72,0.28)] sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-rose-500/60 bg-rose-500/15 text-rose-400">
          <Skull className="h-6 w-6" />
        </div>

        <div className="mt-3 font-mono-tabular text-[11px] font-semibold tracking-[0.26em] text-rose-400/85 uppercase">
          {partLabel || 'Mission Failed'}
        </div>

        <h2 className="mt-1 font-display text-3xl font-extrabold tracking-widest text-white uppercase sm:text-4xl">
          DEFEATED
        </h2>

        <p className="mt-2 text-sm text-slate-300">
          Vitals dropped to zero. Resume from your last checkpoint to continue.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRestartCheckpoint();
            }}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-orange-400/70 bg-gradient-to-r from-orange-600 to-amber-500 px-5 py-3 font-display text-xs font-bold tracking-widest text-white uppercase shadow-[0_0_24px_rgba(255,107,0,0.4)] transition-transform hover:scale-[1.01]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Restart from Last Checkpoint</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuitToTitle();
            }}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-900/90 px-5 py-2.5 font-display text-xs font-bold tracking-widest text-slate-200 uppercase transition-colors hover:border-white/35 hover:text-white"
          >
            <Home className="h-4 w-4 text-slate-400" />
            <span>Quit to Title</span>
          </button>
        </div>
      </div>
    </div>
  );
}
