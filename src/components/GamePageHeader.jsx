import React, { useEffect } from 'react';
import { ChevronLeft } from 'lucide-react';
import { getGameById, recordRecentlyPlayed } from '../config/gamesCatalog.js';

const CATEGORY_LABELS = {
  puzzle: 'Puzzle',
  zen: 'Zen',
  reflex: 'Reflex',
};

const DIFFICULTY_STYLES = {
  Easy: 'bg-[#A9DCC4]/45 text-[#182B49] border-[#A9DCC4] dark:bg-[#183B35] dark:text-[#A9DCC4] dark:border-[#265A50]',
  Medium: 'bg-[#72C9EC]/35 text-[#182B49] border-[#72C9EC] dark:bg-[#193552] dark:text-[#72C9EC] dark:border-[#265078]',
  Relaxed: 'bg-[#A9DCC4]/35 text-[#182B49] border-[#A9DCC4]/80 dark:bg-[#18363E] dark:text-[#A9DCC4] dark:border-[#25525C]',
};

export function GamePageHeader({
  gameId = '',
  icon: Icon,
  iconClassName = '',
  title,
  description,
  difficulty = '',
  showBackLink = true,
}) {
  const catalogGame = gameId ? getGameById(gameId) : null;

  useEffect(() => {
    if (gameId && catalogGame) {
      recordRecentlyPlayed(gameId);
    }
  }, [gameId, catalogGame]);

  const resolvedTitle = title || catalogGame?.title || '';
  const resolvedDescription = description ?? catalogGame?.description ?? '';
  const resolvedDifficulty = difficulty || catalogGame?.difficulty || '';
  const artworkSrc = catalogGame?.iconSrc || '';

  const metaParts = [];
  if (catalogGame) {
    if (catalogGame.is3D) metaParts.push('3D');
    const catLabel = CATEGORY_LABELS[catalogGame.category] || catalogGame.category;
    if (catLabel) metaParts.push(catLabel);
    if (catalogGame.duration) metaParts.push(catalogGame.duration);
  }
  const metaLine = metaParts.join(' · ');

  const difficultyClass =
    DIFFICULTY_STYLES[resolvedDifficulty] ||
    'bg-paper-surface text-paper-ink border-paper-border dark:bg-graphite-surface dark:text-graphite-ink dark:border-graphite-border';

  return (
    <div className="space-y-2.5">
      {showBackLink && (
        <div className="flex items-center">
          <a
            href="/"
            data-testid="game-page-back-link"
            className="inline-flex items-center gap-1 rounded-full py-0.5 pr-2 text-xs font-semibold text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink transition-colors"
          >
            <ChevronLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>All Games</span>
          </a>
        </div>
      )}

      <div
        data-testid="game-page-header"
        className="flex items-start gap-3 sm:gap-3.5 pb-3.5 border-b border-paper-border dark:border-graphite-border"
      >
        {artworkSrc ? (
          <div
            data-testid="game-page-artwork"
            className="gh-app-squircle h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-[16px] overflow-hidden"
          >
            <img
              src={artworkSrc}
              alt=""
              aria-hidden="true"
              width="64"
              height="64"
              className="h-full w-full object-cover"
            />
          </div>
        ) : Icon ? (
          <span
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${iconClassName}`.trim()}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        ) : null}

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-semibold leading-tight tracking-tight text-balance text-paper-ink dark:text-graphite-ink">
                {resolvedTitle}
              </h1>
              {metaLine && (
                <p
                  data-testid="game-page-meta"
                  className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-paper-muted dark:text-graphite-muted"
                >
                  <span>{metaLine}</span>
                  {catalogGame?.subtitle && (
                    <span className="text-paper-ink/80 dark:text-[#FFC943] font-bold">
                      · {catalogGame.subtitle}
                    </span>
                  )}
                </p>
              )}
            </div>

            {resolvedDifficulty && (
              <span
                data-testid="game-difficulty-pill"
                className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight ${difficultyClass}`}
              >
                {resolvedDifficulty}
              </span>
            )}
          </div>

          {resolvedDescription && (
            <p className="text-xs sm:text-[13px] leading-relaxed text-paper-muted dark:text-graphite-muted text-pretty">
              {resolvedDescription}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
