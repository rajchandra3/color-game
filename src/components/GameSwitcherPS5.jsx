import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioWaveform,
  Blocks,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cuboid,
  FlipHorizontal2,
  Grid2x2,
  Layers,
  Palette,
  Play,
  SpellCheck,
  Spline,
  Trophy,
  Zap,
} from 'lucide-react';
import { STUDY_BREAK_GAMES } from '../config/gamesCatalog.js';
import { trackUsageAction } from '../services/analytics.js';

const GAME_ICON_MAP = {
  'snake-zen': Spline,
  '2048': Grid2x2,
  'stack-tower-3d': Layers,
  'word-sprint': SpellCheck,
  'color-tile': Palette,
  'marble-tilt-3d': Compass,
  'cube-runner-3d': Cuboid,
  'world-cricket-league': Trophy,
  'block-fit': Blocks,
  'tile-match': FlipHorizontal2,
  'memory-pulse': AudioWaveform,
  'reaction-tap': Zap,
};

const CATEGORY_LABELS = {
  puzzle: 'Puzzle',
  zen: 'Zen',
  reflex: 'Reflex',
};

function resolveActiveGameId(activeRouteKey) {
  if (!activeRouteKey) return null;
  const targetId =
    activeRouteKey === 'classic' || activeRouteKey === 'daily' || activeRouteKey === 'blitz'
      ? 'color-tile'
      : activeRouteKey.startsWith('game-')
        ? activeRouteKey.slice(5)
        : activeRouteKey;
  const match = STUDY_BREAK_GAMES.find((game) => game.id === targetId);
  return match ? match.id : null;
}

function resolveActiveGameIndex(activeRouteKey) {
  const id = resolveActiveGameId(activeRouteKey);
  if (!id) return 0;
  const idx = STUDY_BREAK_GAMES.findIndex((game) => game.id === id);
  return idx >= 0 ? idx : 0;
}

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
}

function findNearestSlideIndex(track, slideEls) {
  if (!track || !slideEls.length) return 0;
  const trackRect = track.getBoundingClientRect();
  if (!trackRect || trackRect.width <= 0) return 0;
  const trackCenter = trackRect.left + trackRect.width / 2;
  let bestIdx = 0;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < slideEls.length; i += 1) {
    const el = slideEls[i];
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    const dist = Math.abs(center - trackCenter);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function GameSwitcherPS5({ activeRouteKey = '' }) {
  const total = STUDY_BREAK_GAMES.length;
  const initialIndex = useMemo(() => resolveActiveGameIndex(activeRouteKey), [activeRouteKey]);
  const [highlightedIndex, setHighlightedIndex] = useState(initialIndex);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  const trackRef = useRef(null);
  const slideRefs = useRef([]);
  const tileLinkRefs = useRef([]);
  const pendingTargetRef = useRef(null);
  const lastSettledIndexRef = useRef(initialIndex);

  useEffect(() => {
    setHighlightedIndex(initialIndex);
    lastSettledIndexRef.current = initialIndex;
  }, [initialIndex]);

  const activeRouteGameId = useMemo(() => resolveActiveGameId(activeRouteKey), [activeRouteKey]);
  const highlightedGame = STUDY_BREAK_GAMES[highlightedIndex] || STUDY_BREAK_GAMES[0];

  const announceGame = useCallback(
    (idx) => {
      const game = STUDY_BREAK_GAMES[idx];
      if (!game) return;
      setStatusAnnouncement(`${game.title}, ${idx + 1} of ${total}`);
    },
    [total]
  );

  const scrollToSlide = useCallback(
    (targetIdx, { fromIndex, focusTile = false } = {}) => {
      const safeIdx = ((targetIdx % total) + total) % total;
      setHighlightedIndex(safeIdx);
      const track = trackRef.current;
      const slideEl = slideRefs.current[safeIdx];

      if (focusTile) {
        tileLinkRefs.current[safeIdx]?.focus?.({ preventScroll: true });
      }

      if (!track || !slideEl) {
        lastSettledIndexRef.current = safeIdx;
        announceGame(safeIdx);
        return;
      }

      const trackRect = track.getBoundingClientRect();
      const slideRect = slideEl.getBoundingClientRect();
      const hasLayout = trackRect.width > 0 && slideRect.width > 0;
      const delta = hasLayout
        ? slideRect.left + slideRect.width / 2 - (trackRect.left + trackRect.width / 2)
        : (safeIdx - (typeof fromIndex === 'number' ? fromIndex : highlightedIndex)) * 124;

      const behavior = prefersReducedMotion() ? 'auto' : 'smooth';

      if (Math.abs(delta) < 1) {
        pendingTargetRef.current = null;
        lastSettledIndexRef.current = safeIdx;
        announceGame(safeIdx);
        return;
      }

      pendingTargetRef.current = safeIdx;
      if (typeof track.scrollBy === 'function') {
        track.scrollBy({ left: delta, behavior });
      }
    },
    [announceGame, highlightedIndex, total]
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof window === 'undefined') return undefined;

    let debounceTimer = null;
    const handleSettle = () => {
      const pending = pendingTargetRef.current;
      pendingTargetRef.current = null;
      const resolvedIdx =
        typeof pending === 'number'
          ? pending
          : findNearestSlideIndex(track, slideRefs.current);

      if (resolvedIdx !== lastSettledIndexRef.current) {
        lastSettledIndexRef.current = resolvedIdx;
        setHighlightedIndex(resolvedIdx);
        announceGame(resolvedIdx);
      } else if (typeof pending === 'number') {
        announceGame(resolvedIdx);
      }
    };

    const supportsScrollEnd = 'onscrollend' in window;
    if (supportsScrollEnd) {
      track.addEventListener('scrollend', handleSettle, { passive: true });
      return () => {
        track.removeEventListener('scrollend', handleSettle);
      };
    }

    const handleScroll = () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(handleSettle, 120);
    };
    track.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      track.removeEventListener('scroll', handleScroll);
    };
  }, [announceGame]);

  const handleStep = (direction, { focusTile = false } = {}) => {
    const nextIdx = (highlightedIndex + direction + total) % total;
    scrollToSlide(nextIdx, { fromIndex: highlightedIndex, focusTile });
  };

  const handleTrackKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const focusOnTile = tileLinkRefs.current.includes(document.activeElement);
      handleStep(1, { focusTile: focusOnTile });
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const focusOnTile = tileLinkRefs.current.includes(document.activeElement);
      handleStep(-1, { focusTile: focusOnTile });
    }
  };

  const handleNavigate = (game, source) => {
    trackUsageAction('ps5_switcher_game', {
      target_key: game.id,
      from_route: activeRouteKey,
      source,
    });
  };

  const categoryLabel = CATEGORY_LABELS[highlightedGame.category] || highlightedGame.category;

  return (
    <section
      data-testid="ps5-game-switcher"
      aria-roledescription="carousel"
      aria-label="Switch games"
      className="min-w-0 max-w-full rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3.5 sm:p-4 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="font-display text-sm sm:text-base font-medium text-paper-ink dark:text-graphite-ink">
            Switch games
          </h2>
          <span
            data-testid="ps5-switcher-counter"
            className="font-mono text-xs text-paper-muted dark:text-graphite-muted tabular-nums"
          >
            {highlightedIndex + 1} / {total}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="ps5-switcher-prev"
            aria-label="Previous game"
            onClick={() => handleStep(-1)}
            className="ps5-switcher-btn rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="ps5-switcher-next"
            aria-label="Next game"
            onClick={() => handleStep(1)}
            className="ps5-switcher-btn rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        data-testid="ps5-switcher-track"
        tabIndex={0}
        role="group"
        aria-label="Game tiles"
        onKeyDown={handleTrackKeyDown}
        className="ps5-switcher-track py-1.5 px-0.5"
      >
        {STUDY_BREAK_GAMES.map((game, index) => {
          const IconComponent = GAME_ICON_MAP[game.id] || Palette;
          const isHighlighted = index === highlightedIndex;
          const isCurrentRoute = game.id === activeRouteGameId;

          return (
            <div
              key={game.id}
              ref={(el) => {
                slideRefs.current[index] = el;
              }}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${total}`}
              className="ps5-switcher-slide"
            >
              <a
                ref={(el) => {
                  tileLinkRefs.current[index] = el;
                }}
                href={game.href}
                data-testid={`ps5-tile-${game.id}`}
                data-highlighted={isHighlighted ? 'true' : 'false'}
                aria-current={isCurrentRoute ? 'page' : undefined}
                onMouseEnter={() => setHighlightedIndex(index)}
                onFocus={() => setHighlightedIndex(index)}
                onClick={() => handleNavigate(game, 'tile')}
                style={{ '--tile-accent': game.accent }}
                className={`ps5-switcher-tile group relative flex w-[108px] sm:w-[118px] min-h-[112px] sm:min-h-[120px] flex-col justify-between rounded-2xl border p-2.5 text-left ${
                  isHighlighted
                    ? 'scale-[1.03] border-paper-ink/80 dark:border-graphite-ink/80 ring-2 ring-paper-ink/25 dark:ring-graphite-ink/25 shadow-sm'
                    : 'border-paper-border dark:border-graphite-border hover:border-paper-ink/35 dark:hover:border-graphite-ink/35'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-paper-border/60 dark:border-graphite-border/60 bg-paper-card/90 dark:bg-graphite-card/90"
                    style={{ color: game.accent }}
                  >
                    <IconComponent className="h-4 w-4" aria-hidden="true" />
                  </span>
                  {game.is3D && (
                    <span
                      data-testid={`ps5-tile-3d-${game.id}`}
                      className="rounded-md border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/90 dark:bg-graphite-card/90 px-1.5 py-0.5 font-mono text-[10px] font-medium text-paper-ink dark:text-graphite-ink"
                    >
                      3D
                    </span>
                  )}
                </div>

                <div className="mt-2 space-y-1.5">
                  <span className="block text-xs sm:text-[13px] font-medium leading-snug text-paper-ink dark:text-graphite-ink break-words">
                    {game.title}
                  </span>
                  <span
                    aria-hidden="true"
                    data-testid={`ps5-tile-active-bar-${game.id}`}
                    className={`block h-1 rounded-full transition-all ${
                      isHighlighted
                        ? 'w-8 bg-paper-ink dark:bg-graphite-ink opacity-100'
                        : 'w-3 bg-transparent opacity-0'
                    }`}
                  />
                </div>
              </a>
            </div>
          );
        })}
      </div>

      <div
        data-testid="ps5-switcher-spotlight"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/85 dark:bg-graphite-surface/85 px-3.5 py-2.5"
      >
        <div className="min-w-0 space-y-0.5">
          <div
            data-testid="ps5-spotlight-title"
            className="font-display text-sm sm:text-base font-medium text-paper-ink dark:text-graphite-ink"
          >
            {highlightedGame.title}
          </div>
          <div
            data-testid="ps5-spotlight-meta"
            className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-paper-muted dark:text-graphite-muted"
          >
            <span>{highlightedGame.subtitle}</span>
            <span aria-hidden="true">·</span>
            <span>
              {categoryLabel} · {highlightedGame.duration}
            </span>
          </div>
        </div>

        <a
          href={highlightedGame.href}
          data-testid="ps5-switcher-play-link"
          onClick={() => handleNavigate(highlightedGame, 'spotlight')}
          className="ps5-switcher-play-link sb-accent-btn inline-flex min-h-[36px] w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium transition-opacity hover:opacity-95"
        >
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          <span>Play</span>
        </a>
      </div>

      <p
        className="sr-only"
        role="status"
        aria-live="polite"
        data-testid="ps5-switcher-status"
      >
        {statusAnnouncement}
      </p>
    </section>
  );
}
