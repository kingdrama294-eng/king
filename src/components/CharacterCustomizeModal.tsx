import {
  RotateCcw,
  RotateCw,
  Smile,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DEFAULT_PLAYER_CUSTOMIZATION } from '../game/QualitySettings';
import {
  CharacterExpression,
  CharacterQualityLevel,
  EmoteId,
  PlayerCustomization,
  PlayerFacialHair,
  PlayerHairStyle,
} from '../game/types';

interface CharacterCustomizeModalProps {
  customization: PlayerCustomization;
  characterQuality: CharacterQualityLevel;
  previewExpression: CharacterExpression | null;
  viewerZoom: number;
  onChangeCustomization: (next: PlayerCustomization) => void;
  onChangeCharacterQuality: (level: CharacterQualityLevel) => void;
  onChangePreviewExpression: (expr: CharacterExpression | null) => void;
  onRotateCharacter: (deltaRad: number) => void;
  onChangeZoom: (distance: number) => void;
  onPlayEmote: (emote: EmoteId) => void;
  onClose: () => void;
}

const HAIR_OPTIONS: { id: PlayerHairStyle; label: string }[] = [
  { id: 'swoop', label: 'Hero Swoop' },
  { id: 'spiky', label: 'Spiky Crest' },
  { id: 'short', label: 'Short Fade' },
  { id: 'curly', label: 'Bouncy Curls' },
  { id: 'afro', label: 'Big Afro' },
  { id: 'braids', label: 'Twin Braids' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'buns', label: 'Space Buns' },
  { id: 'long', label: 'Long Flow' },
  { id: 'bald', label: 'Clean Bald' },
];

const FACIAL_HAIR_OPTIONS: { id: PlayerFacialHair; label: string }[] = [
  { id: 'none', label: 'Clean' },
  { id: 'stubble', label: 'Stubble' },
  { id: 'goatee', label: 'Goatee' },
  { id: 'beard', label: 'Full Beard' },
];

const SKIN_SWATCHES: { hex: number; label: string }[] = [
  { hex: 0xf4d2bd, label: 'Porcelain' },
  { hex: 0xe6b89c, label: 'Warm Fair' },
  { hex: 0xe2a882, label: 'Hero Tan' },
  { hex: 0xc28763, label: 'Olive Bronze' },
  { hex: 0x9b6547, label: 'Caramel Brown' },
  { hex: 0x71462e, label: 'Deep Umber' },
  { hex: 0x4c2d1d, label: 'Rich Espresso' },
];

const HAIR_COLOR_SWATCHES: { hex: number; label: string }[] = [
  { hex: 0x1e1a18, label: 'Jet Black' },
  { hex: 0x463226, label: 'Chestnut' },
  { hex: 0x7a4b2a, label: 'Auburn' },
  { hex: 0xc89648, label: 'Hero Blonde' },
  { hex: 0xb93f28, label: 'Flame Copper' },
  { hex: 0xdce4ee, label: 'Frost Silver' },
  { hex: 0x2563eb, label: 'Electric Blue' },
  { hex: 0xec4899, label: 'Neon Pink' },
];

const JACKET_SWATCHES: { hex: number; label: string }[] = [
  { hex: 0x2255a4, label: 'Hero Blue' },
  { hex: 0x1b2230, label: 'Stealth Navy' },
  { hex: 0xb91c1c, label: 'Crimson' },
  { hex: 0x0f766e, label: 'Teal Squad' },
  { hex: 0xd97706, label: 'Solar Gold' },
  { hex: 0x6d28d9, label: 'Storm Violet' },
  { hex: 0xe2e8f0, label: 'Arctic White' },
];

const SHIRT_SWATCHES: { hex: number; label: string }[] = [
  { hex: 0xf1f5f9, label: 'Ivory' },
  { hex: 0x1e242e, label: 'Charcoal' },
  { hex: 0x3b82f6, label: 'Azure' },
  { hex: 0xf59e0b, label: 'Amber' },
  { hex: 0xef4444, label: 'Scarlet' },
  { hex: 0x10b981, label: 'Mint' },
];

const PANTS_SWATCHES: { hex: number; label: string }[] = [
  { hex: 0x1d2432, label: 'Tactical Slate' },
  { hex: 0x2b4162, label: 'Hero Denim' },
  { hex: 0x3a3f47, label: 'Graphite' },
  { hex: 0x6b5842, label: 'Cargo Khaki' },
  { hex: 0x141418, label: 'Obsidian' },
  { hex: 0x581c2c, label: 'Burgundy' },
];

const BOOT_SWATCHES: { hex: number; label: string }[] = [
  { hex: 0x181d27, label: 'Obsidian' },
  { hex: 0x5c3824, label: 'Combat Brown' },
  { hex: 0xdbe3ee, label: 'High-Top White' },
  { hex: 0x991b1b, label: 'Crimson Kicks' },
  { hex: 0x1e3a8a, label: 'Cobalt Boots' },
  { hex: 0xb45309, label: 'Amber Trail' },
];

const ACCENT_SWATCHES: { hex: number; label: string }[] = [
  { hex: 0x38bdf8, label: 'Sky Cyan' },
  { hex: 0xf59e0b, label: 'Solar Amber' },
  { hex: 0xf97316, label: 'Ember Orange' },
  { hex: 0x7dd3fc, label: 'Arc Blue' },
  { hex: 0x34d399, label: 'Emerald' },
  { hex: 0xf43f5e, label: 'Crimson Pulse' },
  { hex: 0xc084fc, label: 'Violet' },
];

const EXPRESSION_OPTIONS: { id: CharacterExpression | null; label: string }[] = [
  { id: null, label: 'Auto' },
  { id: 'neutral', label: 'Neutral' },
  { id: 'happy', label: 'Happy' },
  { id: 'determined', label: 'Determined' },
  { id: 'angry', label: 'Fierce' },
  { id: 'surprised', label: 'Surprised' },
  { id: 'scared', label: 'Scared' },
];

const EMOTE_OPTIONS: { id: EmoteId; label: string; keyHint: string }[] = [
  { id: 'wave', label: 'Wave', keyHint: '5' },
  { id: 'dance', label: 'Dance', keyHint: '6' },
  { id: 'victory', label: 'Victory', keyHint: '7' },
  { id: 'taunt', label: 'Taunt', keyHint: '8' },
];

const QUALITY_OPTIONS: { id: CharacterQualityLevel; label: string }[] = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];

function toCssHex(num: number): string {
  return `#${num.toString(16).padStart(6, '0')}`;
}

function SwatchRow({
  label,
  swatches,
  selectedHex,
  onSelect,
}: {
  label: string;
  swatches: { hex: number; label: string }[];
  selectedHex: number;
  onSelect: (hex: number) => void;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-300">
        <span>{label}</span>
        <span className="font-mono-tabular text-[11px] text-slate-400">
          {swatches.find((s) => s.hex === selectedHex)?.label ?? toCssHex(selectedHex)}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {swatches.map((s) => {
          const active = selectedHex === s.hex;
          return (
            <button
              key={s.hex}
              type="button"
              aria-label={`${label}: ${s.label}`}
              aria-pressed={active}
              title={s.label}
              onClick={() => onSelect(s.hex)}
              className={`h-7 w-7 rounded-md transition-transform focus-visible:outline-2 focus-visible:outline-sky-400 ${
                active
                  ? 'scale-110 ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950'
                  : 'border border-white/25 hover:scale-105'
              }`}
              style={{ backgroundColor: toCssHex(s.hex) }}
            />
          );
        })}
      </div>
    </div>
  );
}

export function CharacterCustomizeModal({
  customization,
  characterQuality,
  previewExpression,
  viewerZoom,
  onChangeCustomization,
  onChangeCharacterQuality,
  onChangePreviewExpression,
  onRotateCharacter,
  onChangeZoom,
  onPlayEmote,
  onClose,
}: CharacterCustomizeModalProps) {
  const updateField = <K extends keyof PlayerCustomization>(
    key: K,
    val: PlayerCustomization[K],
  ) => {
    onChangeCustomization({ ...customization, [key]: val });
  };

  return (
    <aside
      aria-label="Hero Appearance Customizer"
      className="pointer-events-auto fixed top-4 right-4 bottom-4 z-30 flex w-full max-w-[375px] flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-950/94 text-slate-100 shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <h2 className="font-display text-base font-bold tracking-wide text-white">
            Hero Locker &amp; Viewer
          </h2>
          <p className="text-[11px] text-slate-400">
            Drag character to orbit · Scroll wheel to zoom
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close appearance menu"
          className="rounded-md border border-white/15 bg-slate-900 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Interactive Viewer Controls: Rotate & Zoom */}
      <div className="space-y-2 border-b border-white/10 bg-slate-900/75 px-4 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onRotateCharacter(-Math.PI / 4)}
              className="inline-flex items-center gap-1 rounded border border-white/15 bg-slate-900 px-2 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Turn Left</span>
            </button>
            <button
              type="button"
              onClick={() => onRotateCharacter(Math.PI / 4)}
              className="inline-flex items-center gap-1 rounded border border-white/15 bg-slate-900 px-2 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>Turn Right</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => onChangeCustomization({ ...DEFAULT_PLAYER_CUSTOMIZATION })}
            className="rounded border border-white/15 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            Reset
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            title="Face Close-up"
            onClick={() => onChangeZoom(1.55)}
            className="inline-flex items-center gap-1 rounded border border-white/15 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
          >
            <ZoomIn className="h-3 w-3 text-sky-300" />
            <span>Face</span>
          </button>
          <input
            aria-label="Viewer camera zoom"
            type="range"
            min={1.4}
            max={4.8}
            step={0.05}
            value={Math.min(4.8, Math.max(1.4, viewerZoom))}
            onChange={(e) => onChangeZoom(parseFloat(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer accent-sky-400"
          />
          <button
            type="button"
            title="Full Body View"
            onClick={() => onChangeZoom(3.6)}
            className="inline-flex items-center gap-1 rounded border border-white/15 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
          >
            <ZoomOut className="h-3 w-3 text-sky-300" />
            <span>Full</span>
          </button>
        </div>
      </div>

      {/* Scrollable Sections */}
      <div className="touch-pan-y flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
        {/* Emotes Test */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Smile className="h-3.5 w-3.5 text-amber-300" />
              <span>Hero Emotes</span>
            </span>
            <span className="text-[11px] text-slate-400">In-game: B or 5–8</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {EMOTE_OPTIONS.map((em) => (
              <button
                key={em.id}
                type="button"
                onClick={() => onPlayEmote(em.id)}
                className="rounded-md border border-amber-400/35 bg-amber-500/12 px-2 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors"
              >
                {em.label}
              </button>
            ))}
          </div>
        </div>

        {/* Character Quality */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-300">
            <span>Character Detail</span>
            <span className="text-[11px] text-slate-400">
              {characterQuality === 'high'
                ? 'Outlines + Springs + Face'
                : characterQuality === 'medium'
                  ? 'Outlines + Expressions'
                  : 'Lightweight Mode'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {QUALITY_OPTIONS.map((opt) => {
              const active = characterQuality === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeCharacterQuality(opt.id)}
                  className={`rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-white/10 bg-slate-900 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Expression Preview */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-300">
            <span>Facial Expression</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {EXPRESSION_OPTIONS.map((expr) => {
              const active = previewExpression === expr.id;
              return (
                <button
                  key={expr.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangePreviewExpression(expr.id)}
                  className={`rounded-md border px-1.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-white/10 bg-slate-900 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {expr.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hairstyle Selector */}
        <div>
          <div className="mb-1.5 text-xs font-medium text-slate-300">
            Hairstyle
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {HAIR_OPTIONS.map((h) => {
              const active = customization.hairStyle === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateField('hairStyle', h.id)}
                  className={`rounded-md border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-white/10 bg-slate-900 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {h.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Facial Hair */}
        <div>
          <div className="mb-1.5 text-xs font-medium text-slate-300">
            Beard &amp; Facial Hair
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {FACIAL_HAIR_OPTIONS.map((fh) => {
              const active = customization.facialHair === fh.id;
              return (
                <button
                  key={fh.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateField('facialHair', fh.id)}
                  className={`rounded-md border px-2 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-white/10 bg-slate-900 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {fh.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Accessories & Gear */}
        <div>
          <div className="mb-1.5 text-xs font-medium text-slate-300">
            Gear &amp; Accessories
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { key: 'showBackpack' as const, label: 'Hero Backpack' },
              { key: 'showKneePads' as const, label: 'Knee Pads' },
              { key: 'showVisor' as const, label: 'Tactical Visor' },
              { key: 'showCap' as const, label: 'Street Cap' },
            ].map((acc) => {
              const active = customization[acc.key];
              return (
                <button
                  key={acc.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateField(acc.key, !active)}
                  className={`rounded-md border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/10 bg-slate-900 text-slate-400 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {acc.label}: {active ? 'ON' : 'OFF'}
                </button>
              );
            })}
          </div>
        </div>

        <SwatchRow
          label="Skin Tone"
          swatches={SKIN_SWATCHES}
          selectedHex={customization.skinColor}
          onSelect={(hex) => updateField('skinColor', hex)}
        />

        <SwatchRow
          label="Hair &amp; Beard Color"
          swatches={HAIR_COLOR_SWATCHES}
          selectedHex={customization.hairColor}
          onSelect={(hex) => updateField('hairColor', hex)}
        />

        <SwatchRow
          label="Jacket Color"
          swatches={JACKET_SWATCHES}
          selectedHex={customization.jacketColor}
          onSelect={(hex) => updateField('jacketColor', hex)}
        />

        <SwatchRow
          label="Inner Shirt"
          swatches={SHIRT_SWATCHES}
          selectedHex={customization.shirtColor}
          onSelect={(hex) => updateField('shirtColor', hex)}
        />

        <SwatchRow
          label="Pants Color"
          swatches={PANTS_SWATCHES}
          selectedHex={customization.pantsColor}
          onSelect={(hex) => updateField('pantsColor', hex)}
        />

        <SwatchRow
          label="Chunky Boots"
          swatches={BOOT_SWATCHES}
          selectedHex={customization.bootColor}
          onSelect={(hex) => updateField('bootColor', hex)}
        />

        {/* Hero Glow / Trim Accent */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-300">
            <span>Suit Glow &amp; Eyes</span>
            <button
              type="button"
              aria-pressed={customization.accentColor === 'ability'}
              onClick={() => updateField('accentColor', 'ability')}
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                customization.accentColor === 'ability'
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-white/15 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              <span>Match Ability</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {ACCENT_SWATCHES.map((s) => {
              const active = customization.accentColor === s.hex;
              return (
                <button
                  key={s.hex}
                  type="button"
                  aria-label={`Accent glow: ${s.label}`}
                  aria-pressed={active}
                  title={s.label}
                  onClick={() => updateField('accentColor', s.hex)}
                  className={`h-7 w-7 rounded-md transition-transform focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    active
                      ? 'scale-110 ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950'
                      : 'border border-white/25 hover:scale-105'
                  }`}
                  style={{ backgroundColor: toCssHex(s.hex) }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-white/10 bg-slate-900/80 px-4 py-2.5">
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-md bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          Done (K / Esc)
        </button>
      </div>
    </aside>
  );
}
