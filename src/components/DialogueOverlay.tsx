import { Radio } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DialogueLineState, DialogueSpeaker } from '../game/types';

interface DialogueOverlayProps {
  dialogue: DialogueLineState;
  commsIconOverride?: 'amber' | 'violet' | 'dark' | null;
  onAdvance: () => void;
}

const SPEAKER_INITIALS: Record<DialogueSpeaker, string> = {
  GENESIS: 'G',
  VOSS: 'V',
  HALE: 'H',
  KAI: 'K',
  BRIAN: 'B',
  MARK: 'M',
  EMILY: 'E',
  DRAKE: 'D',
  ANCHOR: 'TV',
  PHONIX: 'P',
  ROSA: 'R',
  HOLLOW: 'H0',
};

const CHARS_PER_SEC = 48;

const COMMS_ICON_COLORS: Record<'amber' | 'violet' | 'dark', string> = {
  amber: '#f59e0b',
  violet: '#a855f7',
  dark: '#334155',
};

export function DialogueOverlay({
  dialogue,
  commsIconOverride,
  onAdvance,
}: DialogueOverlayProps) {
  const [visibleChars, setVisibleChars] = useState(0);

  useEffect(() => {
    setVisibleChars(0);
    const total = dialogue.text.length;
    if (total === 0) return;

    const start = performance.now();
    let timer = 0;
    const step = () => {
      const elapsedSec = (performance.now() - start) / 1000;
      const nextCount = Math.min(total, Math.floor(elapsedSec * CHARS_PER_SEC));
      setVisibleChars(nextCount);
      if (nextCount < total) {
        timer = window.setTimeout(step, 24);
      }
    };
    timer = window.setTimeout(step, 24);
    return () => window.clearTimeout(timer);
  }, [dialogue.id, dialogue.text]);

  const isFinished = visibleChars >= dialogue.text.length;
  const shownText = dialogue.text.slice(0, visibleChars);
  const accentColor = dialogue.colorHex;

  const handleInteract = () => {
    if (!isFinished) {
      setVisibleChars(dialogue.text.length);
    } else {
      onAdvance();
    }
  };

  if (dialogue.mode === 'comms') {
    return (
      <div
        role="status"
        aria-live="polite"
        onClick={handleInteract}
        className="pointer-events-auto fixed top-24 left-3 z-30 w-[min(360px,calc(100vw-24px))] cursor-pointer rounded-lg border bg-[#060d18]/92 p-3 shadow-2xl backdrop-blur-none transition-colors hover:bg-[#081222]/95 sm:top-28 sm:left-4"
        style={{
          borderColor: `${accentColor}75`,
          boxShadow: `0 0 24px ${accentColor}24`,
        }}
      >
        <div className="flex items-start gap-3">
          {/* Holographic Caller Portrait Frame */}
          <div
            className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded border"
            style={{
              borderColor: `${accentColor}aa`,
              backgroundColor: `${accentColor}18`,
              boxShadow: `inset 0 0 14px ${accentColor}35`,
            }}
          >
            <svg
              viewBox="0 0 36 36"
              aria-hidden="true"
              className="h-9 w-9"
              style={{ color: accentColor }}
            >
              <circle cx="18" cy="12" r="5.5" fill="currentColor" opacity="0.88" />
              <path
                d="M7 31c0-6 4.9-10.2 11-10.2S29 25 29 31"
                fill="currentColor"
                opacity="0.72"
              />
            </svg>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.22) 2px, rgba(255,255,255,0.22) 3px)',
              }}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Radio
                  className="h-3.5 w-3.5 shrink-0 transition-colors duration-300"
                  style={{
                    color: commsIconOverride
                      ? COMMS_ICON_COLORS[commsIconOverride]
                      : accentColor,
                  }}
                />
                {commsIconOverride && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300"
                    style={{
                      backgroundColor: COMMS_ICON_COLORS[commsIconOverride],
                      boxShadow:
                        commsIconOverride === 'dark'
                          ? 'none'
                          : `0 0 6px ${COMMS_ICON_COLORS[commsIconOverride]}`,
                    }}
                  />
                )}
                <span
                  className="font-display text-xs font-bold tracking-wider uppercase"
                  style={{ color: accentColor }}
                >
                  {dialogue.speakerLabel}
                </span>
              </div>
              <span className="font-mono-tabular text-[9px] tracking-widest text-slate-400 uppercase">
                COMMS
              </span>
            </div>

            <p className="mt-1 text-xs leading-relaxed text-slate-100 sm:text-[13px]">
              {shownText}
              {!isFinished && (
                <span
                  aria-hidden="true"
                  className="ml-0.5 inline-block h-3 w-1.5 align-middle opacity-80"
                  style={{ backgroundColor: accentColor }}
                />
              )}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Cutscene bottom dialogue box
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4 sm:bottom-8">
      <button
        type="button"
        onClick={handleInteract}
        className="pointer-events-auto flex w-full max-w-3xl items-start gap-4 rounded-xl border bg-[#060b14]/94 p-4 text-left shadow-[0_12px_40px_rgba(0,0,0,0.75)] backdrop-blur-sm transition-colors hover:bg-[#09111f]/96 focus-visible:outline-2 focus-visible:outline-white sm:p-5"
        style={{
          borderColor: `${accentColor}80`,
        }}
      >
        {/* Colored Portrait Square */}
        <div
          aria-hidden="true"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border font-display text-xl font-bold shadow-inner sm:h-16 sm:w-16"
          style={{
            backgroundColor: `${accentColor}22`,
            borderColor: accentColor,
            color: accentColor,
            boxShadow: `0 0 18px ${accentColor}30`,
          }}
        >
          {SPEAKER_INITIALS[dialogue.speaker]}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <span
              className="font-display text-sm font-bold tracking-widest uppercase sm:text-base"
              style={{ color: accentColor }}
            >
              {dialogue.speakerLabel}
            </span>
            <span className="font-mono-tabular text-[10px] tracking-wider text-slate-400 uppercase">
              {isFinished ? 'Enter / Click to advance' : 'Click / Enter'}
            </span>
          </div>

          <p className="mt-1.5 min-h-[2.75rem] text-sm leading-relaxed text-slate-100 sm:text-base">
            {shownText}
            {!isFinished && (
              <span
                aria-hidden="true"
                className="ml-0.5 inline-block h-4 w-1.5 align-middle opacity-85"
                style={{ backgroundColor: accentColor }}
              />
            )}
          </p>
        </div>
      </button>
    </div>
  );
}
