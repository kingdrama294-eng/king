import { Flame, Lock } from 'lucide-react';
import { HeroPowerId, HeroPowerSlotState } from '../game/types';

interface LoadoutQuickWheelProps {
  open: boolean;
  selectedSlot: number;
  slots: readonly HeroPowerSlotState[];
  allPowers: readonly HeroPowerSlotState[];
  onSelectSlot: (slot: number) => void;
  onAssignPower: (slotIndex: number, powerId: HeroPowerId | null) => void;
}

/**
 * Hold-Tab Quick Wheel overlay (slows world to ~10%).
 * Press 1-4 (or click a slot tab) to pick target slot, then click a power to equip it.
 */
export function LoadoutQuickWheel({
  open,
  selectedSlot,
  slots,
  allPowers,
  onSelectSlot,
  onAssignPower,
}: LoadoutQuickWheelProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Loadout Quick Wheel"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/62 p-4 select-none"
    >
      <div className="w-full max-w-lg rounded-2xl border border-amber-400/50 bg-[#050b14]/96 p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h2 className="font-display text-sm font-bold tracking-[0.18em] text-amber-300 uppercase">
            Genome Loadout · Slow Motion
          </h2>
          <span className="font-mono-tabular text-[10px] font-semibold text-slate-400 uppercase">
            Release Tab to resume
          </span>
        </div>

        {/* 4 Equipped Slots */}
        <div className="mt-3 grid grid-cols-4 gap-2">
          {slots.map((s) => {
            const active = s.slot === selectedSlot;
            const isAbsorbed = s.unlocked && s.variant === 'scorched';
            return (
              <button
                key={s.slot}
                type="button"
                onClick={() => onSelectSlot(s.slot)}
                className={`flex flex-col items-center rounded-lg border px-2 py-2.5 text-center transition-colors ${
                  active
                    ? 'border-amber-400 bg-amber-500/20 text-white'
                    : 'border-white/15 bg-slate-900/80 text-slate-300 hover:border-white/30'
                }`}
              >
                <span className="font-mono-tabular text-[10px] font-bold text-amber-300">
                  SLOT {s.slot}
                </span>
                <span
                  className={`mt-1 truncate text-[11px] font-bold ${
                    !s.unlocked ? 'text-slate-500' : isAbsorbed ? 'text-red-300' : 'text-amber-100'
                  }`}
                >
                  {s.unlocked ? s.name : 'Empty'}
                </span>
              </button>
            );
          })}
        </div>

        {/* All 5 Hero Powers */}
        <div className="mt-4">
          <div className="mb-1.5 font-mono-tabular text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            Assign to Slot {selectedSlot} (Keys 1–4)
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {allPowers.map((p) => {
              const isAbsorbed = p.unlocked && p.variant === 'scorched';
              return (
                <button
                  key={p.powerId}
                  type="button"
                  disabled={!p.unlocked}
                  onClick={() => onAssignPower(selectedSlot - 1, p.powerId)}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    !p.unlocked
                      ? 'cursor-not-allowed border-white/10 bg-slate-900/50 text-slate-500'
                      : isAbsorbed
                        ? 'border-red-500/50 bg-red-950/35 text-red-100 hover:bg-red-900/50'
                        : 'border-amber-400/50 bg-amber-950/25 text-amber-100 hover:bg-amber-900/40'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {!p.unlocked ? (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                    ) : (
                      <Flame
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isAbsorbed ? 'text-red-400' : 'text-amber-300'
                        }`}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-bold">{p.name}</div>
                      <div className="truncate text-[10px] text-slate-400 capitalize">
                        {p.heroId} · {p.unlocked ? (isAbsorbed ? 'Absorbed' : 'Spared') : 'Locked'}
                      </div>
                    </div>
                  </div>
                  {p.equipped && (
                    <span className="ml-2 shrink-0 rounded bg-white/10 px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold uppercase text-amber-200">
                      Slot {p.slot}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => onAssignPower(selectedSlot - 1, null)}
            className="mt-2 w-full rounded-lg border border-white/15 bg-slate-900/70 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-800"
          >
            Clear Slot {selectedSlot}
          </button>
        </div>
      </div>
    </div>
  );
}
