import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { rgbToHex } from '../services/colorEngine.js';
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
  streak = 0,
  skinId,
  disabled = false,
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

  return (
    <div
      className={`space-y-4 ${stageOutcomeClass}`}
      data-testid="board-2d-lite"
      data-outcome={effectiveOutcome}
      data-skin={activeSkin}
    >
      {/* 2D Mixing Vials / Meters + Horizontal Intensity Bars */}
      <div
        className="grid grid-cols-3 gap-2 sm:gap-3 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 sm:p-4"
        aria-label="RGB target mixture"
      >
        {channels.map((ch) => {
          const style = CHANNEL_STYLE[ch.channel] || CHANNEL_STYLE.red;
          const pct = Math.max(0, Math.min(100, Number(ch.percentage) || 0));
          const byteVal = Math.max(60, Math.min(255, Number(ch.value) || Math.round((pct / 100) * 255)));
          return (
            <div key={ch.channel} className="flex flex-col items-center gap-2">
              <div
                className="relative h-16 sm:h-20 w-7 sm:w-8 rounded-full border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card overflow-hidden flex items-end p-1"
                aria-hidden="true"
              >
                <div
                  className={`w-full rounded-full ${style.bar} transition-[height] duration-300`}
                  style={{ height: `${Math.max(8, pct)}%` }}
                />
              </div>
              <div className="w-full text-center space-y-1">
                <div className={`text-xs font-semibold ${style.text}`}>{style.label}</div>
                <div className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-paper-ink dark:text-graphite-ink">
                  {ch.showPercentage ? `${ch.percentage}%` : `${ch.value}/255`}
                </div>
                <div
                  className="h-1.5 w-full rounded-full bg-paper-border/60 dark:bg-graphite-border/60 overflow-hidden"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${Math.max(4, pct)}%`,
                      backgroundColor: style.rgb(byteVal),
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tactile 2D Color Swatch Grid */}
      <div className={`grid ${gridCols} gap-3 sm:gap-4`} role="group" aria-label="Color tile choices">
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
                  : `border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 shadow-sm ${skinFrameAccent}`;

          return (
            <button
              key={tile.id}
              type="button"
              disabled={isDisabled}
              onClick={() => onSelectTile?.(tile.id)}
              data-testid={`tile-card-${idx + 1}`}
              aria-label={`Tile ${idx + 1}${isWinner ? ' (Winner)' : isAnswerReveal ? ' (Answer)' : miss ? ' (Wrong guess)' : isEliminated ? ' (Eliminated)' : ''}`}
              className={`ct-card-flip group relative flex min-h-[48px] flex-col rounded-2xl border p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${cardStateClass}`}
            >
              {miss ? (
                <div className="flex h-24 sm:h-28 w-full flex-col items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-2 text-center">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-pigment-red mb-1">
                    <X className="h-3.5 w-3.5" aria-hidden="true" /> Not this one
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-paper-ink dark:text-graphite-ink">
                    R {miss.percentage.r}% · G {miss.percentage.g}% · B {miss.percentage.b}%
                  </span>
                  <span className="mt-1 font-mono text-[11px] tabular-nums text-paper-muted dark:text-graphite-muted">
                    {rgbToHex(tile.rgb)}
                  </span>
                </div>
              ) : (
                <div
                  className="relative h-24 sm:h-28 w-full rounded-xl border border-black/10"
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

              <div className="mt-2 flex items-center justify-between px-1">
                <span className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                  Tile {idx + 1}
                </span>
                <kbd className="hidden sm:inline-block rounded border border-paper-border dark:border-graphite-border px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-paper-muted dark:text-graphite-muted">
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
