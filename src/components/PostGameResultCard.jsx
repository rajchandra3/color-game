import React from 'react';
import { Crown, Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { getLevelProgress, readStudyBreakProfile } from '../services/studyBreakProfile.js';

export function PostGameResultCard({
  gameTitle = '',
  headline = 'Great Run',
  score = 0,
  scoreUnit = 'pts',
  personalBest = null,
  isNewBest = false,
  newBestTestId = '',
  highlights = [],
  playAgainLabel = 'Play Again',
  playAgainTestId = 'postgame-play-again-btn',
  onPlayAgain = null,
  onRevive = null,
  reviveTestId = 'postgame-revive-btn',
  reviveLabel = 'Continue Run',
  extraActions = null,
  showBackToGames = true,
  backHref = '/',
}) {
  const localProfile = readStudyBreakProfile();
  const levelProgress = getLevelProgress(localProfile?.xp || 0);
  const formattedScore = typeof score === 'number' ? score.toLocaleString() : String(score);
  const resolvedBest =
    personalBest !== null && personalBest !== undefined
      ? typeof personalBest === 'number'
        ? personalBest.toLocaleString()
        : String(personalBest)
      : null;

  return (
    <div
      data-testid="postgame-result-card"
      className="gh-card relative w-full max-w-md max-h-[82dvh] overflow-y-auto p-5 sm:p-6 text-center space-y-4"
    >
      {/* Golden Trophy + subtle confetti dots */}
      <div className="relative mx-auto flex h-16 w-32 items-center justify-center">
        <span aria-hidden="true" className="absolute left-3 top-2 h-2 w-2 rounded-full bg-[#72C9EC]" />
        <span aria-hidden="true" className="absolute right-4 top-3 h-2 w-2 rounded-full bg-[#F97316]" />
        <span aria-hidden="true" className="absolute left-6 bottom-2 h-1.5 w-3 -rotate-12 rounded-full bg-[#A9DCC4]" />
        <span aria-hidden="true" className="absolute right-2 bottom-3 h-2 w-2 rounded-full bg-[#FFC943]" />
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-b from-[#FFE680] to-[#FFC943] text-[#182B49] border border-[#E5A91A] shadow-[0_6px_16px_rgba(245,174,15,0.34)]">
          <Trophy className="h-7 w-7" aria-hidden="true" />
        </span>
      </div>

      {/* Headline */}
      <div className="space-y-1">
        <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-paper-ink dark:text-graphite-ink">
          {headline}
        </h2>
        {gameTitle && (
          <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">
            You played <span className="font-bold text-paper-ink dark:text-graphite-ink">{gameTitle}</span>
          </p>
        )}
      </div>

      {/* Score Hero + Personal Best */}
      <div className={`grid gap-2.5 ${resolvedBest !== null ? 'grid-cols-1 sm:grid-cols-[1.2fr_1fr]' : 'grid-cols-1'}`}>
        <div className="rounded-2xl border border-[#F6DF9F] dark:border-[#FFC943]/30 bg-[#FFF6D6] dark:bg-[#2A2838] px-4 py-3 flex flex-col items-center justify-center gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#975A16] dark:text-[#FFE066]">
            Your Score
          </span>
          <span className="font-display text-3xl sm:text-4xl font-bold tabular-nums leading-none text-[#182B49] dark:text-[#F8FAFC]">
            {formattedScore}
          </span>
          {scoreUnit && (
            <span className="font-mono text-[11px] font-semibold text-[#744210] dark:text-[#CBD5E1]">
              {scoreUnit}
            </span>
          )}
          {isNewBest && (
            <span
              data-testid={newBestTestId || 'postgame-new-best'}
              className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-[#22C55E] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm"
            >
              <Crown className="h-3 w-3" aria-hidden="true" />
              <span>New personal best</span>
            </span>
          )}
        </div>

        {resolvedBest !== null && (
          <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75 px-4 py-3 flex flex-col items-center justify-center gap-1">
            <span className="text-[11px] font-bold text-paper-muted dark:text-graphite-muted">
              Personal Best
            </span>
            <span className="font-display text-2xl font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
              {resolvedBest}
            </span>
            {scoreUnit && (
              <span className="font-mono text-[11px] text-paper-muted dark:text-graphite-muted">
                {scoreUnit}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Real Level XP Progression Bar */}
      <div className="rounded-2xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/70 dark:bg-graphite-surface/70 px-3.5 py-2.5 space-y-1.5 text-left">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-display font-bold text-paper-ink dark:text-graphite-ink">
            Level {levelProgress.level}
          </span>
          <span className="font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
            {levelProgress.currentLevelXp} / {levelProgress.nextLevelXp} XP
          </span>
        </div>
        <progress
          aria-label="Level XP progress"
          value={levelProgress.currentLevelXp}
          max={levelProgress.nextLevelXp}
          className="gh-xp-progress block h-2 w-full"
        />
      </div>

      {/* Highlights */}
      {Array.isArray(highlights) && highlights.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {highlights.map((h) => (
            <div
              key={h.label}
              className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/70 dark:bg-graphite-surface/70 px-2.5 py-2 text-center"
            >
              <div className="text-[10px] font-semibold text-paper-muted dark:text-graphite-muted">
                {h.label}
              </div>
              <div className="font-mono text-sm font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                {h.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        {onPlayAgain && (
          <button
            type="button"
            data-testid={playAgainTestId}
            onClick={onPlayAgain}
            className="gh-btn-primary min-h-[44px] px-5 py-2 text-sm"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{playAgainLabel}</span>
          </button>
        )}
        {onRevive && (
          <button
            type="button"
            data-testid={reviveTestId}
            onClick={onRevive}
            className="gh-btn-secondary min-h-[44px] px-4 py-2 text-xs font-bold"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{reviveLabel}</span>
          </button>
        )}
        {extraActions}
        {showBackToGames && (
          <a
            href={backHref}
            data-testid="postgame-back-to-games-link"
            className="gh-btn-secondary min-h-[42px] px-4 py-2 text-xs font-bold"
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Games</span>
          </a>
        )}
      </div>
    </div>
  );
}
