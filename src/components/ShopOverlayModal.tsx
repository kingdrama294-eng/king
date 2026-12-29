import {
  Activity,
  Cpu,
  Eye,
  Flame,
  Gauge,
  HeartPulse,
  Orbit,
  Package,
  Shield,
  ShoppingBag,
  Sparkles,
  Sun,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { UPGRADE_DEFS, getUpgradeMultipliers } from '../game/mission/StorySave';
import { PlayerTelemetry, ShopCatalogItem, UpgradeId } from '../game/types';

interface ShopOverlayModalProps {
  activeShopModalId: string | null;
  telemetry: PlayerTelemetry;
  onClose: () => void;
  onBuyItem: (shopId: string, itemId: string) => void;
  onStartCourier: (shopId: string) => void;
  onPurchaseUpgrade: (id: UpgradeId) => void;
}

type ShopModalTab = 'counter' | 'upgrades';

function getUpgradeIcon(id: UpgradeId) {
  switch (id) {
    case 'punch_damage':
      return <Zap className="h-4 w-4 text-orange-400" />;
    case 'health':
      return <Shield className="h-4 w-4 text-emerald-400" />;
    case 'flight_speed':
      return <Wind className="h-4 w-4 text-sky-400" />;
    case 'boost_duration':
      return <Flame className="h-4 w-4 text-amber-400" />;
    case 'arc_overload':
      return <Zap className="h-4 w-4 text-cyan-300" />;
    case 'pyro_surge':
      return <Flame className="h-4 w-4 text-rose-400" />;
    case 'tk_mastery':
      return <Orbit className="h-4 w-4 text-violet-400" />;
    case 'rebirth_mastery':
      return <HeartPulse className="h-4 w-4 text-emerald-300" />;
    case 'sungaze_heat_capacity':
      return <Eye className="h-4 w-4 text-orange-300" />;
    case 'sungaze_heat_recovery':
      return <Gauge className="h-4 w-4 text-amber-300" />;
    case 'sungaze_daybreak_cooldown':
      return <Sun className="h-4 w-4 text-yellow-300" />;
  }
}

function getItemEffectTags(item: ShopCatalogItem): { label: string; colorClass: string }[] {
  const tags: { label: string; colorClass: string }[] = [];
  if (item.healAmount) {
    tags.push({ label: `+${item.healAmount} HP`, colorClass: 'text-emerald-300' });
  }
  if (item.medkitCharges) {
    tags.push({
      label: `+${item.medkitCharges} Medkit`,
      colorClass: 'text-teal-300',
    });
  }
  if (item.vitalityRegenSec) {
    tags.push({
      label: `Regen ${item.vitalityRegenSec}s`,
      colorClass: 'text-emerald-200',
    });
  }
  if (item.energySurgeSec) {
    tags.push({
      label: `Energy ${item.energySurgeSec}s`,
      colorClass: 'text-sky-300',
    });
  }
  if (item.kineticBoostSec) {
    tags.push({
      label: `Strike +25% ${item.kineticBoostSec}s`,
      colorClass: 'text-orange-300',
    });
  }
  return tags;
}

export function ShopOverlayModal({
  activeShopModalId,
  telemetry,
  onClose,
  onBuyItem,
  onStartCourier,
  onPurchaseUpgrade,
}: ShopOverlayModalProps) {
  const [tab, setTab] = useState<ShopModalTab>('counter');
  const { shops, act2 } = telemetry;

  useEffect(() => {
    setTab('counter');
  }, [activeShopModalId]);

  if (!activeShopModalId) return null;

  const mult = getUpgradeMultipliers(act2.upgrades);
  const canUpgradeHere = shops.activeShopSupportsUpgrades;
  const medkitsFull = shops.buffs.medkitCharges >= shops.buffs.maxMedkitCharges;
  const activeCourier = shops.courier;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${shops.activeShopName ?? 'City Shop'} Counter`}
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/78 p-4"
    >
      <div className="relative flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-cyan-400/35 bg-[#080f18]/98 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <ShoppingBag className="h-4.5 w-4.5 shrink-0 text-sky-400" />
              <h2 className="font-display text-lg font-bold tracking-wider text-white uppercase">
                {shops.activeShopName ?? 'City Storefront'}
              </h2>
              {shops.activeShopDiscountPct > 0 && (
                <span className="font-mono-tabular text-[11px] font-bold tracking-wide text-emerald-300 uppercase">
                  · {shops.activeShopDiscountPct}% Off Hero Discount
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {shops.activeShopSubtitle ?? 'Meridian City Retail'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-3 text-right sm:flex">
              <div>
                <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                  Cash
                </div>
                <div className="font-mono-tabular text-sm font-bold text-emerald-300">
                  ${shops.credits.toLocaleString('en-US')}
                </div>
              </div>
              <div className="h-6 w-px bg-white/10" />
              <div>
                <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                  Kindling
                </div>
                <div className="inline-flex items-center gap-1 font-mono-tabular text-sm font-bold text-orange-300">
                  <Flame className="h-3.5 w-3.5 text-orange-400" />
                  {act2.embers}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Shop Counter"
              className="rounded-lg border border-white/15 bg-slate-900 p-1.5 text-slate-300 transition-colors hover:border-sky-400/50 hover:text-white"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs (shown when store also offers suit upgrades) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950/70 px-5 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('counter')}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'counter'
                  ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                  : 'border-white/10 bg-slate-900 text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Store Counter
            </button>
            {canUpgradeHere && (
              <button
                type="button"
                onClick={() => setTab('upgrades')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'upgrades'
                    ? 'border-orange-400/70 bg-orange-500/20 text-orange-200'
                    : 'border-white/10 bg-slate-900 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <Cpu className="h-3.5 w-3.5" />
                Suit Mods ({UPGRADE_DEFS.length})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1 font-mono-tabular text-teal-300">
              <HeartPulse className="h-3.5 w-3.5" />
              Medkits {shops.buffs.medkitCharges}/{shops.buffs.maxMedkitCharges}
            </span>
            <span className="inline-flex items-center gap-1 font-mono-tabular text-emerald-300 sm:hidden">
              ${shops.credits.toLocaleString('en-US')}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {tab === 'counter' ? (
            <div className="space-y-4">
              {/* Catalog Items */}
              <div className="grid gap-3 sm:grid-cols-2">
                {shops.catalog.map((item) => {
                  const canAfford = shops.credits >= item.price;
                  const alreadyFullMedkit =
                    Boolean(item.medkitCharges) && !item.healAmount && medkitsFull;
                  const disabled = !canAfford || alreadyFullMedkit;
                  const tags = getItemEffectTags(item);

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between rounded-lg border border-white/10 bg-slate-900/80 p-3.5 transition-colors hover:border-sky-400/35"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-white">
                            {item.name}
                          </h3>
                          <span className="shrink-0 font-mono-tabular text-sm font-bold text-emerald-300">
                            ${item.price.toLocaleString('en-US')}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">
                          {item.description}
                        </p>
                        {tags.length > 0 && (
                          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold">
                            {tags.map((tag) => (
                              <span key={tag.label} className={tag.colorClass}>
                                {tag.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onBuyItem(activeShopModalId, item.id)}
                        className={`mt-3 w-full rounded-md border px-3 py-1.5 text-xs font-bold tracking-wide uppercase transition-colors ${
                          disabled
                            ? 'cursor-not-allowed border-white/10 bg-slate-800/70 text-slate-500'
                            : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30 hover:text-white'
                        }`}
                      >
                        {alreadyFullMedkit
                          ? 'Medkits Full'
                          : !canAfford
                            ? 'Insufficient Cash'
                            : 'Purchase'}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Express Courier Run Dispatch */}
              <div className="rounded-lg border border-amber-400/30 bg-slate-900/90 p-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Package className="h-4 w-4 shrink-0 text-amber-400" />
                      <h3 className="font-display text-sm font-bold tracking-wider text-amber-200 uppercase">
                        Express Courier Run
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      {activeCourier
                        ? `Active delivery to ${activeCourier.targetShopName} (${activeCourier.distanceMeters}m · ${activeCourier.timeRemaining}s left).`
                        : 'Carry a sealed parcel across Meridian City to another open storefront before the clock expires for cash and Kindling.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(activeCourier)}
                    onClick={() => onStartCourier(activeShopModalId)}
                    className={`shrink-0 rounded-md border px-4 py-2 text-xs font-bold tracking-wide uppercase transition-colors ${
                      activeCourier
                        ? 'cursor-not-allowed border-white/10 bg-slate-800 text-slate-500'
                        : 'border-amber-400/70 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 hover:text-white'
                    }`}
                  >
                    {activeCourier ? 'Run Active' : 'Accept Run'}
                  </button>
                </div>
              </div>

              {/* Active Buffs Strip */}
              {(shops.buffs.vitalityRegenSec > 0 ||
                shops.buffs.energySurgeSec > 0 ||
                shops.buffs.kineticBoostSec > 0) && (
                <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-3 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-400">
                    <Activity className="h-3.5 w-3.5" />
                    Active Effects:
                  </span>
                  {shops.buffs.vitalityRegenSec > 0 && (
                    <span className="font-mono-tabular text-emerald-300">
                      Regen {shops.buffs.vitalityRegenSec}s
                    </span>
                  )}
                  {shops.buffs.energySurgeSec > 0 && (
                    <span className="font-mono-tabular text-sky-300">
                      Energy Surge {shops.buffs.energySurgeSec}s
                    </span>
                  )}
                  {shops.buffs.kineticBoostSec > 0 && (
                    <span className="font-mono-tabular text-orange-300">
                      Kinetic +25% {shops.buffs.kineticBoostSec}s
                    </span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span>
                  Suit mods installed at Volt &amp; Circuit Tech sync permanently with Hale&apos;s Hideout.
                </span>
                <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-orange-300">
                  <Sparkles className="h-3.5 w-3.5 text-orange-400" />
                  {act2.embers} Kindling Available
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {UPGRADE_DEFS.map((def) => {
                  const level = act2.upgrades[def.id] ?? 0;
                  const maxed = level >= 3;
                  const cost = maxed ? 0 : def.costs[level];
                  const canAfford = !maxed && act2.embers >= cost;

                  return (
                    <div
                      key={def.id}
                      className="flex flex-col justify-between rounded-lg border border-white/10 bg-slate-900/80 p-3.5"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {getUpgradeIcon(def.id)}
                            <h3 className="text-sm font-bold text-white">
                              {def.name}
                            </h3>
                          </div>
                          <span className="font-mono-tabular text-xs font-bold text-cyan-300">
                            Tier {level}/3
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          {def.description}
                        </p>
                        <div className="mt-2 flex items-center gap-1">
                          {[0, 1, 2].map((idx) => (
                            <span
                              key={idx}
                              className={`h-1.5 flex-1 rounded-sm ${
                                idx < level ? 'bg-orange-400' : 'bg-slate-800'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="mt-1.5 font-mono-tabular text-[11px] text-emerald-300">
                          {level > 0
                            ? def.levelLabels[level - 1]
                            : `Next: ${def.levelLabels[0]}`}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={maxed || !canAfford}
                        onClick={() => onPurchaseUpgrade(def.id)}
                        className={`mt-3 w-full rounded-md border px-3 py-1.5 text-xs font-bold tracking-wide uppercase transition-colors ${
                          maxed
                            ? 'cursor-default border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                            : !canAfford
                              ? 'cursor-not-allowed border-white/10 bg-slate-800/70 text-slate-500'
                              : 'border-orange-400/70 bg-orange-500/20 text-orange-200 hover:bg-orange-500/30 hover:text-white'
                        }`}
                      >
                        {maxed ? 'Maxed Out' : `Install · ${cost} Kindling`}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/10 pt-3 font-mono-tabular text-[11px] text-slate-400">
                <span>Melee {Math.round(mult.punchDamageMult * 100)}%</span>
                <span>HP {mult.maxHealth}</span>
                <span>Flight {Math.round(mult.flightSpeedMult * 100)}%</span>
                <span>Arc +{mult.lightningChainHops} hops</span>
                <span>Fire {Math.round(mult.fireRadiusMult * 100)}%</span>
                <span>TK {Math.round(mult.tkRangeMult * 100)}%</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-slate-950/80 px-5 py-2.5 text-[11px] text-slate-400">
          <span>Walk away or press Esc to leave the counter</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-white/15 bg-slate-900 px-3 py-1 font-semibold text-slate-200 transition-colors hover:border-white/35 hover:text-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
