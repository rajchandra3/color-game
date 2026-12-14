import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { getChannelStrengthMeta, getFriendlyColorName } from '../services/colorEngine.js';
import { getEquippedSkinId } from '../services/rewardsVault.js';

const SKIN_FRAME_ACCENTS = {
  classic: '',
  brass: 'ring-1 ring-amber-500/45 border-amber-500/50',
  obsidian: 'ring-1 ring-slate-700/70 dark:ring-slate-400/35 border-slate-700/60',
  prism: 'ring-1 ring-sky-400/50 border-sky-400/50',
};

const CHANNEL_STYLE = {
  red: { label: 'Red', short: 'R', bar: 'bg-pigment-red', text: 'text-pigment-red', rgb: (v) => `rgb(${v}, 0, 0)` },
  green: { label: 'Green', short: 'G', bar: 'bg-pigment-green', text: 'text-pigment-green', rgb: (v) => `rgb(0, ${v}, 0)` },
  blue: { label: 'Blue', short: 'B', bar: 'bg-pigment-blue', text: 'text-pigment-blue', rgb: (v) => `rgb(0, 0, ${v})` },
};

export function Board2DLite({
  round,
  eliminatedIds = [],
  revealedMisses = {},
  winnerTileId = null,
  outcome = undefined,
  selectedTileId = null,
  pressedTileId = null,
  streak = 0,
  skinId,
  disabled = false,
  focusMode = false,
  onSelectTile,
}) {
  const effectiveOutcome = outcome ?? (winnerTileId ? 'win' : 'idle');
  const [equippedSkin, setEquippedSkin] = useState(() => skinId || getEquippedSkinId());
  const activeSkin = skinId || equippedSkin;
  useEffect(() => {
    const onSkinChange = (e) => {
      if (e?.detail?.skinId) setEquippedSkin(e.detail.skinId);
    };
    window.addEventListener('ct-skin-change', onSkinChange);
    return () => window.removeEventListener('ct-skin-change', onSkinChange);
  }, []);
  const skinFrameAccent = SKIN_FRAME_ACCENTS[activeSkin] || '';
  const channels = round?.clue?.channels || [];
  const tiles = round?.tiles || [];
  const gridCols = tiles.length === 6 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2';
  const stageOutcomeClass =
    effectiveOutcome === 'win'
      ? 'ct-win-stage-glow rounded-2xl'
      : effectiveOutcome === 'loss'
        ? 'ct-loss-stage-flash rounded-2xl'
        : '';

  const diamondTile = winnerTileId ? tiles.find((t) => t.id === winnerTileId) : null;
  const diamondColor = diamondTile
    ? `rgb(${diamondTile.rgb.r}, ${diamondTile.rgb.g}, ${diamondTile.rgb.b})`
    : null;

  return (
    <div
      className={`${
        focusMode
          ? 'flex flex-1 flex-col justify-between min-h-full gap-3 px-2.5 pt-[max(3.5rem,calc(env(safe-area-inset-top)+3rem))] pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-0'
          : 'space-y-2.5 sm:space-y-4'
      } ${stageOutcomeClass}`}
      data-testid="board-2d-lite"
      data-outcome={effectiveOutcome}
      data-skin={activeSkin}
    >
      {/* 2D Chromatic Orbs + Central Mystery Diamond (Zero Jargon) */}
      <div
        className={`${
          focusMode
            ? 'rounded-none border-0 sm:rounded-2xl sm:border flex-1 flex flex-col justify-center'
            : 'rounded-2xl border'
        } border-paper-border dark:border-graphite-border bg-[#f7f7f7] dark:bg-[#161616] p-2.5 sm:p-4 space-y-2 sm:space-y-3`}
        aria-label="RGB target mixture"
      >
        <div className="grid grid-cols-3 gap-2 sm:gap-4 items-center">
          {channels.map((ch) => {
            const style = CHANNEL_STYLE[ch.channel] || CHANNEL_STYLE.red;
            const pct = Math.max(0, Math.min(100, Number(ch.percentage) || 0));
            const byteVal = Math.max(24, Math.min(255, Number(ch.value) || Math.round((pct / 100) * 255)));
            const strength = getChannelStrengthMeta(byteVal);
            const orbPx = Math.round(24 + (pct / 100) * 24);
            const floorByte =
              ch.channel === 'red'
                ? Math.round(175 + pct * 0.8)
                : ch.channel === 'green'
                  ? Math.round(155 + pct * 1.0)
                  : Math.round(185 + pct * 0.7);
            const glowColor = style.rgb(Math.min(255, floorByte));
            return (
              <div key={ch.channel} className="flex flex-col items-center gap-1.5 sm:gap-2">
                <div className="flex h-11 sm:h-14 items-center justify-center" aria-hidden="true">
                  <div
                    data-testid={`clue-orb-${ch.channel}`}
                    className="rounded-full transition-all duration-300 border border-white/30"
                    style={{
                      width: `${orbPx}px`,
                      height: `${orbPx}px`,
                      backgroundColor: glowColor,
                      boxShadow: `0 0 ${Math.round(8 + (pct / 100) * 14)}px ${glowColor}`,
                    }}
                  />
                </div>
                <div className="flex flex-col items-center gap-1">
                  <div className={`text-xs font-semibold ${style.text}`}>{style.label}</div>
                  <div
                    className="flex items-center gap-1"
                    data-testid={`clue-pips-${ch.channel}`}
                    aria-label={`${style.label} strength: ${strength.label}`}
                  >
                    {[1, 2, 3, 4, 5].map((pip) => (
                      <span
                        key={pip}
                        className={`h-1.5 w-1.5 rounded-full ${
                          pip <= strength.pips ? style.bar : 'bg-paper-border dark:bg-graphite-border'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Converging beam connectors + Mystery Diamond */}
        <div className="flex flex-col items-center gap-1" aria-hidden="true">
          <div className="flex items-center justify-center gap-6 opacity-45">
            <span className="h-3 w-0.5 rotate-[-24deg] rounded-full bg-pigment-red" />
            <span className="h-3 w-0.5 rounded-full bg-pigment-green" />
            <span className="h-3 w-0.5 rotate-[24deg] rounded-full bg-pigment-blue" />
          </div>
          <div
            data-testid="mystery-diamond"
            className="h-6 w-6 rotate-45 rounded-md border border-paper-border dark:border-graphite-border transition-colors duration-300 shadow-sm"
            style={{
              backgroundColor: diamondColor || 'rgba(128, 128, 128, 0.25)',
            }}
          />
        </div>
      </div>

      {/* Tactile 2D Color Swatch Grid */}
      <div className={`grid ${gridCols} gap-2 sm:gap-4`} role="group" aria-label="Color tile choices">
        {tiles.map((tile, idx) => {
          const isEliminated = eliminatedIds.includes(tile.id);
          const miss = revealedMisses[tile.id];
          const isWinner = effectiveOutcome === 'win' && winnerTileId === tile.id;
          const isAnswerReveal = effectiveOutcome === 'loss' && winnerTileId === tile.id;
          const isSelectedWrong =
            (effectiveOutcome === 'loss' || effectiveOutcome === 'miss') &&
            selectedTileId === tile.id;
          const exactBg = `rgb(${tile.rgb.r}, ${tile.rgb.g}, ${tile.rgb.b})`;
          const isDisabled =
            disabled || isEliminated || Boolean(miss) || Boolean(winnerTileId) || effectiveOutcome === 'loss';
          const isPressed = pressedTileId === tile.id;

          const cardStateClass = isWinner
            ? `ct-win-pop ${
                streak >= 3
                  ? 'border-amber-500 ring-2 ring-amber-400/50'
                  : 'border-emerald-500 ring-2 ring-emerald-500/30'
              } bg-paper-card dark:bg-graphite-card`
            : isAnswerReveal
              ? 'border-paper-ink/60 dark:border-graphite-ink/60 ring-2 ring-paper-ink/20 dark:ring-graphite-ink/25 bg-paper-card dark:bg-graphite-card'
              : effectiveOutcome === 'loss'
                ? `${isSelectedWrong ? 'ct-loss-shake border-pigment-red/70' : 'ct-loss-droop border-paper-border dark:border-graphite-border'} bg-paper-surface dark:bg-graphite-surface opacity-65 cursor-not-allowed`
                : miss || isEliminated
                  ? `${isSelectedWrong ? 'ct-loss-shake ' : ''}border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface opacity-60 cursor-not-allowed`
                  : isPressed
                    ? 'translate-y-[2px] scale-[0.98] shadow-none border-paper-ink dark:border-graphite-ink ring-2 ring-paper-ink/35 dark:ring-graphite-ink/40 bg-paper-surface dark:bg-graphite-surface transition-[transform,box-shadow,border-color,background-color] duration-75'
                    : `border-paper-border dark:border-graphite-border bg-white dark:bg-[#1a1a1a] hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 shadow-[0_3px_0_0_rgba(24,25,29,0.12)] dark:shadow-[0_3px_0_0_rgba(0,0,0,0.45)] active:translate-y-[2px] active:scale-[0.98] active:shadow-none transition-[transform,box-shadow,border-color,background-color] duration-75 ${skinFrameAccent}`;

          return (
            <button
              key={tile.id}
              type="button"
              disabled={isDisabled}
              onClick={() => onSelectTile?.(tile.id)}
              data-testid={`tile-card-${idx + 1}`}
              data-pressed={isPressed ? 'true' : 'false'}
              aria-label={`Tile ${idx + 1}${isWinner ? ' (Winner)' : isAnswerReveal ? ' (Answer)' : miss ? ' (Wrong guess)' : isEliminated ? ' (Eliminated)' : ''}`}
              className={`ct-card-flip group relative flex ${
                tiles.length === 6 ? 'min-h-[82px] sm:min-h-[124px]' : 'min-h-[48px]'
              } flex-col rounded-2xl border p-1.5 sm:p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${cardStateClass}`}
            >
              {miss ? (
                <div
                  className={`flex ${
                    tiles.length === 6 ? 'h-14 sm:h-24' : 'h-24 sm:h-28'
                  } w-full flex-col items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-1.5 sm:p-2 text-center gap-1`}
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-pigment-red">
                    <X className="h-3.5 w-3.5" aria-hidden="true" /> Not this one
                  </span>
                  <span className="text-xs font-semibold text-paper-ink dark:text-graphite-ink">
                    {getFriendlyColorName(tile.rgb)}
                  </span>
                  <div className="w-full max-w-[110px] space-y-1" aria-hidden="true">
                    {[
                      { cls: 'bg-pigment-red', w: Math.max(8, Math.round(((tile.rgb?.r || 0) / 255) * 100)) },
                      { cls: 'bg-pigment-green', w: Math.max(8, Math.round(((tile.rgb?.g || 0) / 255) * 100)) },
                      { cls: 'bg-pigment-blue', w: Math.max(8, Math.round(((tile.rgb?.b || 0) / 255) * 100)) },
                    ].map((b, bIdx) => (
                      <div key={bIdx} className="h-1 w-full rounded-full bg-paper-border/60 dark:bg-graphite-border/60 overflow-hidden">
                        <div className={`h-full rounded-full ${b.cls}`} style={{ width: `${b.w}%` }} />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div
                  className={`relative ${
                    tiles.length === 6 ? 'h-12 sm:h-24' : 'h-24 sm:h-28'
                  } w-full rounded-xl border border-black/10`}
                  style={{ backgroundColor: exactBg }}
                >
                  {isWinner && (
                    <span className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </span>
                  )}
                  {isAnswerReveal && (
                    <span className="absolute right-2 top-2 rounded-full bg-paper-ink/85 dark:bg-graphite-ink/90 px-2 py-0.5 text-[11px] font-semibold text-white dark:text-graphite-bg shadow">
                      Answer
                    </span>
                  )}
                  {isEliminated && !miss && (
                    <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/35 text-xs font-semibold text-white">
                      Eliminated
                    </span>
                  )}
                </div>
              )}

              <div className="mt-1.5 sm:mt-2 flex items-center justify-between px-1">
                <span className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                  Tile {idx + 1}
                </span>
                <kbd
                  className={`hidden sm:inline-flex items-center justify-center min-w-[20px] rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums leading-none transition-colors ${
                    isPressed
                      ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg border-transparent'
                      : 'border-paper-border dark:border-graphite-border text-paper-muted dark:text-graphite-muted'
                  }`}
                >
                  {idx + 1}
                </kbd>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
