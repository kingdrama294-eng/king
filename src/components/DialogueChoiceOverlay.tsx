import { useEffect } from 'react';
import { DialogueChoiceState, DialogueTone, HaleConfessionChoice } from '../game/types';

interface DialogueChoiceOverlayProps {
  choice: DialogueChoiceState;
  onSelectTone: (tone: DialogueTone) => void;
  onSelectNeutral?: (key: HaleConfessionChoice) => void;
}

const NEUTRAL_STYLE = {
  badge: 'text-slate-100',
  border: 'border-white/65',
  bg: 'bg-[#101620]/96',
  hover: 'hover:bg-white/15 hover:border-white',
  keyBg: 'bg-white text-slate-950',
  text: 'text-white',
};

const TONE_STYLE: Record<
  DialogueTone,
  {
    badge: string;
    border: string;
    bg: string;
    hover: string;
    keyBg: string;
    text: string;
  }
> = {
  spark: {
    badge: 'text-amber-200',
    border: 'border-amber-400/75',
    bg: 'bg-[#1a1407]/96',
    hover: 'hover:bg-amber-500/22 hover:border-amber-300',
    keyBg: 'bg-amber-400 text-slate-950',
    text: 'text-amber-50',
  },
  ash: {
    badge: 'text-slate-300',
    border: 'border-slate-400/70',
    bg: 'bg-[#0e1520]/96',
    hover: 'hover:bg-slate-500/25 hover:border-slate-300',
    keyBg: 'bg-slate-300 text-slate-950',
    text: 'text-slate-100',
  },
  flame: {
    badge: 'text-orange-300',
    border: 'border-orange-500/80',
    bg: 'bg-[#1c0c08]/96',
    hover: 'hover:bg-orange-500/24 hover:border-orange-300',
    keyBg: 'bg-orange-500 text-white',
    text: 'text-orange-50',
  },
};

/**
 * Three-tone PHONIX dialogue choice selector.
 * Color-coded: SPARK (warm gold), ASH (grey-blue), FLAME (red-orange),
 * or neutral crisp white when `choice.neutral` is true (Confession interlude).
 * Zero CSS backdrop-blur over WebGL. Keys 1, 2, 3 select immediately.
 */
export function DialogueChoiceOverlay({
  choice,
  onSelectTone,
  onSelectNeutral,
}: DialogueChoiceOverlayProps) {
  const triggerOption = (idx: 0 | 1 | 2) => {
    const opt = choice.options[idx];
    if (choice.neutral && opt.neutralKey && onSelectNeutral) {
      onSelectNeutral(opt.neutralKey);
      return;
    }
    onSelectTone(opt.tone);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Digit1') {
        e.preventDefault();
        e.stopPropagation();
        triggerOption(0);
      } else if (e.code === 'Digit2') {
        e.preventDefault();
        e.stopPropagation();
        triggerOption(1);
      } else if (e.code === 'Digit3') {
        e.preventDefault();
        e.stopPropagation();
        triggerOption(2);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choice, onSelectTone, onSelectNeutral]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PHONIX Dialogue Choice"
      className="pointer-events-auto fixed inset-x-0 bottom-8 z-50 flex flex-col items-center px-4"
    >
      <div className={`w-full max-w-2xl rounded-xl border p-4 shadow-2xl ${choice.neutral ? 'border-white/40 bg-[#070b12]/96' : 'border-white/20 bg-[#050911]/95'}`}>
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-2">
          <span className={`font-display text-xs font-bold tracking-[0.18em] uppercase ${choice.neutral ? 'text-white' : 'text-orange-300'}`}>
            {choice.promptLabel || 'PHONIX · Choose Response'}
          </span>
          <span className="font-mono-tabular text-[11px] text-slate-400">
            Click or Press 1 / 2 / 3
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {choice.options.map((opt, idx) => {
            const st = choice.neutral ? NEUTRAL_STYLE : TONE_STYLE[opt.tone];
            return (
              <button
                key={opt.neutralKey ?? opt.tone}
                type="button"
                onClick={() => triggerOption(idx as 0 | 1 | 2)}
                className={`group flex w-full items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${st.border} ${st.bg} ${st.hover}`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono-tabular text-xs font-extrabold ${st.keyBg}`}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`font-display text-[10px] font-bold tracking-[0.18em] uppercase ${st.badge}`}>
                    {opt.label}
                  </div>
                  <div className={`mt-0.5 text-sm font-medium ${st.text}`}>
                    {opt.text}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
