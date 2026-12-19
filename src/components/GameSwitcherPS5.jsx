import React, { useMemo } from 'react';
import { ArrowRight, Gamepad2 } from 'lucide-react';
import { getRelatedGames, STUDY_BREAK_GAMES } from '../config/gamesCatalog.js';
import { trackUsageAction } from '../services/analytics.js';

const CATEGORY_LABELS = {
  puzzle: 'Puzzle',
  zen: 'Zen',
  reflex: 'Reflex',
};

function resolveActiveGameId(activeRouteKey, explicitGameId = '') {
  if (explicitGameId) {
    const direct = STUDY_BREAK_GAMES.find((game) => game.id === explicitGameId);
    if (direct) return direct.id;
  }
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

function formatCategoryMeta(game) {
  const cat = CATEGORY_LABELS[game.category] || game.category;
  return game.is3D ? `3D · ${cat}` : cat;
}

export function GameSwitcherPS5({ activeRouteKey = '', gameId = '', maxItems = 8 }) {
  const activeRouteGameId = useMemo(
    () => resolveActiveGameId(activeRouteKey, gameId),
    [activeRouteKey, gameId]
  );

  const visibleGames = useMemo(() => {
    const related = activeRouteGameId ? getRelatedGames(activeRouteGameId, 4) : [];
    const seen = new Set(related.map((g) => g.id));
    if (activeRouteGameId) seen.add(activeRouteGameId);
    const remaining = STUDY_BREAK_GAMES.filter((g) => !seen.has(g.id));
    const ordered = [...related, ...remaining];
    const cap = Math.max(1, Number(maxItems) || 8);
    return ordered.slice(0, cap);
  }, [activeRouteGameId, maxItems]);

  const handleNavigate = (game, source = 'tile') => {
    trackUsageAction('ps5_switcher_game', {
      target_key: game.id,
      from_route: activeRouteKey || activeRouteGameId || '',
      source,
    });
  };

  return (
    <section
      data-testid="ps5-game-switcher"
      aria-label="More games to explore"
      className="min-w-0 max-w-full space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFC943]/30 dark:bg-[#FFC943]/20 text-[#182B49] dark:text-[#FFC943]">
            <Gamepad2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-base sm:text-lg font-semibold text-paper-ink dark:text-graphite-ink truncate">
            More games to explore
          </h2>
        </div>

        <a
          href="/"
          data-testid="ps5-switcher-see-all"
          className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-[#182B49] dark:text-[#72C9EC] hover:opacity-80 transition-opacity"
        >
          <span>See all</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </a>
      </div>

      <div
        data-testid="ps5-switcher-track"
        className="gh-hub-tablist flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1.5 -mx-1 px-1 md:mx-0 md:px-0 md:pb-0 md:grid md:grid-cols-2 lg:grid-cols-4 md:overflow-visible"
      >
        {visibleGames.map((game) => (
          <a
            key={game.id}
            href={game.href}
            data-testid={`ps5-tile-${game.id}`}
            onClick={() => handleNavigate(game, 'tile')}
            className={`${game.cardTint || 'gh-tint-blue'} group snap-start shrink-0 w-[156px] sm:w-[172px] md:w-auto flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 shadow-sm`}
          >
            <div className="gh-app-squircle relative h-12 w-12 shrink-0 rounded-xl overflow-hidden">
              <img
                src={game.iconSrc}
                alt=""
                aria-hidden="true"
                width="48"
                height="48"
                loading="lazy"
                className="h-full w-full object-cover"
              />
              {game.is3D && (
                <span
                  data-testid={`ps5-tile-3d-${game.id}`}
                  className="sr-only"
                >
                  3D
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-xs sm:text-[13px] font-semibold leading-snug text-paper-ink dark:text-graphite-ink line-clamp-2">
                {game.title}
              </div>
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted truncate">
                {formatCategoryMeta(game)}
              </div>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
