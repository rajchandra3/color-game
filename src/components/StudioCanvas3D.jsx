import React, { useEffect, useRef, useState } from 'react';
import { ColorStudioScene, isWebGLAvailable } from '../scene/ColorStudioScene.js';
import { getChannelStrengthMeta, getFriendlyColorName } from '../services/colorEngine.js';
import { getEquippedSkinId } from '../services/rewardsVault.js';
import { Board2DLite } from './Board2DLite.jsx';

const CHANNEL_META = {
  red: { label: 'R', name: 'Red', dotClass: 'bg-pigment-red', rgb: (v) => `rgb(${v}, 0, 0)` },
  green: { label: 'G', name: 'Green', dotClass: 'bg-pigment-green', rgb: (v) => `rgb(0, ${v}, 0)` },
  blue: { label: 'B', name: 'Blue', dotClass: 'bg-pigment-blue', rgb: (v) => `rgb(0, 0, ${v})` },
};

export function StudioCanvas3D({
  round,
  isDark = false,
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
  onFallback2D,
}) {
  const effectiveOutcome = outcome ?? (winnerTileId ? 'win' : 'idle');
  const [equippedSkin, setEquippedSkin] = useState(() => skinId || getEquippedSkinId());
  const activeSkin = skinId || equippedSkin;
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(() => !isWebGLAvailable());
  const onSelectRef = useRef(onSelectTile);
  onSelectRef.current = onSelectTile;

  useEffect(() => {
    const onSkinChange = (e) => {
      if (e?.detail?.skinId) setEquippedSkin(e.detail.skinId);
    };
    window.addEventListener('ct-skin-change', onSkinChange);
    return () => window.removeEventListener('ct-skin-change', onSkinChange);
  }, []);

  useEffect(() => {
    if (webglFailed || !containerRef.current) return undefined;
    try {
      const studio = new ColorStudioScene(containerRef.current, {
        isDark,
        skinId: activeSkin,
        onSelectTile: (tileId) => onSelectRef.current?.(tileId),
      });
      sceneRef.current = studio;
      return () => {
        studio.dispose();
        sceneRef.current = null;
      };
    } catch {
      setWebglFailed(true);
      onFallback2D?.('webgl_init_failed');
      return undefined;
    }
  }, [webglFailed]);

  useEffect(() => {
    sceneRef.current?.setTheme(isDark);
  }, [isDark]);

  useEffect(() => {
    sceneRef.current?.setSkin?.(activeSkin);
  }, [activeSkin]);

  useEffect(() => {
    if (!sceneRef.current || !round) return;
    sceneRef.current.setRound({
      tiles: round.tiles || [],
      clue: round.clue,
      eliminatedIds,
      revealedMissIds: Object.keys(revealedMisses),
      winnerTileId,
      outcome: effectiveOutcome,
      selectedTileId,
      streak,
    });
  }, [round?.roundId]);

  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.updateRoundState({
      eliminatedIds,
      revealedMissIds: Object.keys(revealedMisses),
      winnerTileId,
      outcome: effectiveOutcome,
      selectedTileId,
      streak,
    });
  }, [eliminatedIds, revealedMisses, winnerTileId, effectiveOutcome, selectedTileId, streak]);

  useEffect(() => {
    if (pressedTileId) {
      sceneRef.current?.pressTile?.(pressedTileId);
    }
  }, [pressedTileId]);

  if (webglFailed) {
    return (
      <Board2DLite
        round={round}
        eliminatedIds={eliminatedIds}
        revealedMisses={revealedMisses}
        winnerTileId={winnerTileId}
        outcome={effectiveOutcome}
        selectedTileId={selectedTileId}
        pressedTileId={pressedTileId}
        streak={streak}
        skinId={activeSkin}
        disabled={disabled}
        onSelectTile={onSelectTile}
      />
    );
  }

  const channels = round?.clue?.channels || [];
  const tiles = round?.tiles || [];
  const tileGridCols =
    tiles.length <= 2
      ? 'grid-cols-2'
      : tiles.length <= 4
        ? 'grid-cols-2 sm:grid-cols-4'
        : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-6';
  const stageOutcomeClass =
    effectiveOutcome === 'win'
      ? 'ct-win-stage-glow rounded-2xl'
      : effectiveOutcome === 'loss'
        ? 'ct-loss-stage-flash rounded-2xl'
        : '';

  return (
    <div
      className={`${focusMode ? 'flex flex-1 flex-col gap-3 min-h-0' : 'space-y-3'} ${stageOutcomeClass}`}
      data-testid="studio-3d-stage"
      data-outcome={effectiveOutcome}
      data-skin={activeSkin}
    >
      {/* Overflow-proof 5-segment RGB clue cards */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-3" aria-label="RGB target clue channels">
        {channels.map((ch) => {
          const meta = CHANNEL_META[ch.channel] || CHANNEL_META.red;
          const pct = Math.max(0, Math.min(100, Number(ch.percentage) || 0));
          const byteVal = Math.max(24, Math.min(255, Number(ch.value) || Math.round((pct / 100) * 255)));
          const strength = getChannelStrengthMeta(byteVal);
          return (
            <div
              key={ch.channel}
              className="min-w-0 overflow-hidden rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-2 sm:px-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-1 min-w-0">
                <span className="flex items-center gap-1.5 min-w-0 text-[11px] sm:text-xs font-semibold text-paper-ink dark:text-graphite-ink">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                  <span className="truncate">{meta.name}</span>
                </span>
                <span className="hidden sm:inline shrink-0 text-[10px] font-medium text-paper-muted dark:text-graphite-muted">
                  {strength.label}
                </span>
              </div>
              <div
                className="flex items-center gap-1 w-full"
                data-testid={`clue-segments-${ch.channel}`}
                aria-label={`${meta.name} strength: ${strength.label}`}
              >
                {[0, 1, 2, 3, 4].map((i) => {
                  const segPct = Math.max(0, Math.min(100, (pct - i * 20) * 5));
                  return (
                    <div
                      key={i}
                      className="flex-1 h-2 rounded-full bg-paper-border/60 dark:bg-graphite-border/60 overflow-hidden"
                    >
                      <div
                        className={`h-full rounded-full ${meta.dotClass} transition-[width] duration-300`}
                        style={{ width: `${segPct}%` }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Three.js WebGL Stage */}
      <div
        ref={containerRef}
        className={`relative w-full rounded-2xl border border-paper-border dark:border-graphite-border overflow-hidden bg-[#f7f7f7] dark:bg-[#161616] ${
          focusMode ? 'flex-1 min-h-[260px]' : 'h-[220px] sm:h-[310px]'
        }`}
      />

      {/* Accessible Tile Selection Strip (Thumb-friendly >=48px on mobile, keyboard 1-6 on desktop) */}
      <div
        data-testid="studio-tile-strip"
        className={`grid ${tileGridCols} gap-2`}
        role="group"
        aria-label="Color tile choices"
      >
        {tiles.map((tile, idx) => {
          const isEliminated = eliminatedIds.includes(tile.id);
          const miss = revealedMisses[tile.id];
          const isWinner = winnerTileId === tile.id;
          const isPressed = pressedTileId === tile.id;
          return (
            <button
              key={tile.id}
              type="button"
              disabled={disabled || isEliminated || Boolean(miss) || Boolean(winnerTileId)}
              onClick={() => onSelectTile?.(tile.id)}
              data-testid={`tile-btn-${idx + 1}`}
              data-pressed={isPressed ? 'true' : 'false'}
              aria-label={`Tile ${idx + 1}${isWinner ? ' (Correct match)' : miss ? ' (Incorrect)' : isEliminated ? ' (Eliminated)' : ''}`}
              className={`min-h-[48px] flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-[transform,box-shadow,background-color,border-color] duration-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isWinner
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : miss || isEliminated
                    ? 'border-paper-border dark:border-graphite-border opacity-45 cursor-not-allowed bg-paper-surface dark:bg-graphite-surface'
                    : isPressed
                      ? 'translate-y-[2px] scale-[0.98] shadow-none border-paper-ink dark:border-graphite-ink ring-2 ring-paper-ink/35 dark:ring-graphite-ink/40 bg-paper-surface dark:bg-graphite-surface'
                      : 'border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 shadow-[0_3px_0_0_rgba(24,25,29,0.16)] dark:shadow-[0_3px_0_0_rgba(0,0,0,0.55)] active:translate-y-[2px] active:scale-[0.98] active:shadow-none'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span
                  className="h-5 w-5 sm:h-4 sm:w-4 rounded border border-black/15 shrink-0"
                  style={{ backgroundColor: `rgb(${tile.rgb.r}, ${tile.rgb.g}, ${tile.rgb.b})` }}
                  aria-hidden="true"
                />
                <span className={miss ? 'truncate font-medium' : 'whitespace-nowrap font-medium'}>
                  {miss ? getFriendlyColorName(miss.rgb || tile.rgb) : `Tile ${idx + 1}`}
                </span>
              </span>
              <kbd
                className={`inline-flex items-center justify-center min-w-[22px] rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none transition-colors ${
                  isPressed
                    ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg border-transparent'
                    : 'border-paper-border dark:border-graphite-border text-paper-muted dark:text-graphite-muted'
                }`}
              >
                {idx + 1}
              </kbd>
            </button>
          );
        })}
      </div>
    </div>
  );
}
