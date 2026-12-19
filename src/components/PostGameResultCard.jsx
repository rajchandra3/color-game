import React from 'react';
import { Crown, Home, Play, RotateCcw, TrendingUp, Trophy } from 'lucide-react';
import { GameIdentityMark } from './GameIdentityMark.jsx';
import { getLevelProgress, readStudyBreakProfile } from '../services/studyBreakProfile.js';

export function PostGameResultCard({
  gameId = '',
  gameTitle = '',
  headline = 'Great Run',
  subheadline = '',
  scoreLabel = 'Your Score',
  score = 0,
  scoreUnit = 'pts',
  personalBest = null,
  isNewBest = false,
  newBestTestId = '',
  newBestLabel = 'New personal best',
  highlights = [],
  xpEarned = null,
  playAgainLabel = 'Play Again',
  playAgainTestId = 'postgame-play-again-btn',
  onPlayAgain = null,
  primaryAction = null,
  onRevive = null,
  reviveTestId = 'postgame-revive-btn',
  reviveLabel = 'Continue Run',
  extraActions = null,
  showBackToGames = true,
  backHref = '/',
  variant = 'adaptive', // 'adaptive' | 'dark'
  testId = 'postgame-result-card',
  role = undefined,
  className = '',
  children = null,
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
  const isDark = variant === 'dark';

  return (
    <div
      data-testid={testId}
      role={role}
      className={
        isDark
          ? `relative w-full max-w-[384px] max-h-[86dvh] overflow-y-auto rounded-[24px] border border-[#986BFF]/45 bg-gradient-to-b from-[#16204A]/95 to-[#0B122E]/95 p-5 sm:p-6 text-center text-[#F7F9FF] shadow-[0_0_36px_rgba(0,229,255,0.16),0_22px_54px_rgba(3,7,20,0.8)] space-y-3.5 ${className}`.trim()
          : `gh-card relative w-full max-w-md max-h-[84dvh] overflow-y-auto p-5 sm:p-6 text-center space-y-3.5 ${className}`.trim()
      }
    >
      {/* Golden Trophy + Bespoke Game Identity Emblem */}
      <div className="relative mx-auto flex h-14 w-40 items-center justify-center gap-2.5">
        <span aria-hidden="true" className="absolute left-3 top-1.5 h-2 w-2 rounded-full bg-[#72C9EC]" />
        <span aria-hidden="true" className="absolute right-4 top-2.5 h-2 w-2 rounded-full bg-[#F97316]" />
        <span aria-hidden="true" className="absolute left-5 bottom-1.5 h-1.5 w-3 -rotate-12 rounded-full bg-[#A9DCC4]" />
        <span aria-hidden="true" className="absolute right-2 bottom-2 h-2 w-2 rounded-full bg-[#FFC943]" />
        {gameId && <GameIdentityMark gameId={gameId} variant="mark" size={38} />}
        <span className="inline-flex h-13 w-13 p-3 items-center justify-center rounded-2xl bg-gradient-to-b from-[#FFE680] to-[#FFC943] text-[#182B49] border border-[#E5A91A] shadow-[0_6px_16px_rgba(245,174,15,0.34)]">
          <Trophy className="h-6 w-6" aria-hidden="true" />
        </span>
      </div>

      {/* Headline & Game Identity */}
      <div className="space-y-0.5">
        <h2
          className={`font-display text-2xl sm:text-[28px] font-bold leading-tight ${
            isDark ? 'text-[#F7F9FF]' : 'text-paper-ink dark:text-graphite-ink'
          }`}
        >
          {headline}
        </h2>
        {gameTitle && (
          <p className={`text-xs sm:text-sm ${isDark ? 'text-[#A8B3CE]' : 'text-paper-muted dark:text-graphite-muted'}`}>
            You played{' '}
            <span className={`font-bold ${isDark ? 'text-[#F7F9FF]' : 'text-paper-ink dark:text-graphite-ink'}`}>
              {gameTitle}
            </span>
          </p>
        )}
        {subheadline && (
          <p className={`text-xs ${isDark ? 'text-[#A8B3CE]' : 'text-paper-muted dark:text-graphite-muted'}`}>
            {subheadline}
          </p>
        )}
      </div>

      {/* Score Hero + Personal Best Comparison */}
      <div
        className={`grid gap-2.5 ${
          resolvedBest !== null ? 'grid-cols-1 sm:grid-cols-[1.25fr_1fr]' : 'grid-cols-1'
        }`}
      >
        <div
          className={
            isDark
              ? 'rounded-2xl border border-[#986BFF]/50 bg-gradient-to-b from-[#2B1E63]/90 to-[#191542]/95 px-4 py-3 flex flex-col items-center justify-center gap-0.5 shadow-[0_0_24px_rgba(152,107,255,0.2)]'
              : 'rounded-2xl border border-[#F6DF9F] dark:border-[#FFC943]/30 bg-[#FFF6D6] dark:bg-[#2A2838] px-4 py-3 flex flex-col items-center justify-center gap-0.5'
          }
        >
          <span
            className={`text-[11px] font-bold tracking-wide ${
              isDark ? 'text-[#FFC928]' : 'text-[#975A16] dark:text-[#FFE066]'
            }`}
          >
            {scoreLabel}
          </span>
          <div className="flex items-baseline justify-center gap-1">
            <span
              className={`font-display text-3xl sm:text-4xl font-bold tabular-nums leading-none ${
                isDark ? 'text-[#F7F9FF]' : 'text-[#182B49] dark:text-[#F8FAFC]'
              }`}
            >
              {formattedScore}
            </span>
            {scoreUnit && (
              <span
                className={`font-mono text-xs font-semibold ${
                  isDark ? 'text-[#CBD5E1]' : 'text-[#744210] dark:text-[#CBD5E1]'
                }`}
              >
                {scoreUnit}
              </span>
            )}
          </div>
          {isNewBest && (
            <span
              data-testid={newBestTestId || 'postgame-new-best'}
              className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#22C55E] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm"
            >
              <TrendingUp className="h-3 w-3" aria-hidden="true" />
              <span>{newBestLabel}</span>
            </span>
          )}
        </div>

        {resolvedBest !== null && (
          <div
            className={
              isDark
                ? 'rounded-2xl border border-[#986BFF]/30 bg-[#111B3D]/90 px-4 py-3 flex flex-col items-center justify-center gap-0.5'
                : 'rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75 px-4 py-3 flex flex-col items-center justify-center gap-0.5'
            }
          >
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                isDark ? 'text-[#A8B3CE]' : 'text-paper-muted dark:text-graphite-muted'
              }`}
            >
              <Crown className="h-3.5 w-3.5 text-[#FFC943]" aria-hidden="true" />
              <span>Personal Best</span>
            </span>
            <div className="flex items-baseline justify-center gap-1">
              <span
                className={`font-display text-2xl font-bold tabular-nums ${
                  isDark ? 'text-[#F7F9FF]' : 'text-paper-ink dark:text-graphite-ink'
                }`}
              >
                {resolvedBest}
              </span>
              {scoreUnit && (
                <span
                  className={`font-mono text-[11px] ${
                    isDark ? 'text-[#A8B3CE]' : 'text-paper-muted dark:text-graphite-muted'
                  }`}
                >
                  {scoreUnit}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Game-Specific Highlights */}
      {Array.isArray(highlights) && highlights.length > 0 && (
        <div
          className={`grid gap-2 ${
            highlights.length === 2
              ? 'grid-cols-2'
              : highlights.length >= 4
                ? 'grid-cols-2 sm:grid-cols-4'
                : 'grid-cols-3'
          }`}
        >
          {highlights.map((h) => (
            <div
              key={h.label}
              data-testid={h.testId || undefined}
              className={
                isDark
                  ? 'rounded-xl border border-[#986BFF]/30 bg-[#111B3D]/90 px-2.5 py-2 text-center'
                  : 'rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75 px-2.5 py-2 text-center'
              }
            >
              <div
                className={`text-[10px] font-semibold truncate ${
                  isDark ? 'text-[#A8B3CE]' : 'text-paper-muted dark:text-graphite-muted'
                }`}
              >
                {h.label}
              </div>
              <div
                className={`font-mono text-xs sm:text-sm font-bold tabular-nums truncate ${
                  isDark ? 'text-[#F7F9FF]' : 'text-paper-ink dark:text-graphite-ink'
                }`}
              >
                {h.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Optional Game-Specific Custom Detail Slot (e.g., 3-star rating, reflex benchmark bar) */}
      {children}

      {/* Real Level XP Progression Bar */}
      <div
        className={
          isDark
            ? 'rounded-2xl border border-[#986BFF]/30 bg-[#111B3D]/90 px-3.5 py-2.5 space-y-1.5 text-left'
            : 'rounded-2xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/70 dark:bg-graphite-surface/70 px-3.5 py-2.5 space-y-1.5 text-left'
        }
      >
        <div className="flex items-center justify-between text-[11px]">
          <span
            className={`font-display font-bold ${
              isDark ? 'text-[#F7F9FF]' : 'text-paper-ink dark:text-graphite-ink'
            }`}
          >
            Level {levelProgress.level}
          </span>
          <span
            className={`font-mono tabular-nums ${
              isDark ? 'text-[#A8B3CE]' : 'text-paper-muted dark:text-graphite-muted'
            }`}
          >
            {xpEarned !== null && Number(xpEarned) > 0 ? `+${xpEarned} XP · ` : ''}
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

      {/* Standardized Actions */}
      <div className="space-y-2 pt-0.5">
        {(primaryAction || onPlayAgain) && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {primaryAction}
            {onPlayAgain && (
              <button
                type="button"
                data-testid={playAgainTestId}
                onClick={onPlayAgain}
                className={`gh-btn-primary min-h-[46px] px-6 py-2.5 text-sm sm:text-base ${
                  !primaryAction ? 'w-full' : 'flex-1'
                }`}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{playAgainLabel}</span>
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          {onRevive && (
            <button
              type="button"
              data-testid={reviveTestId}
              onClick={onRevive}
              className={
                isDark
                  ? 'inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#FFC928]/55 bg-[#FFC928]/15 px-4 py-2 text-xs font-bold text-[#FFE066] transition-colors hover:bg-[#FFC928]/25'
                  : 'gh-btn-secondary min-h-[42px] px-4 py-2 text-xs font-bold'
              }
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>{reviveLabel}</span>
            </button>
          )}
          {extraActions}
          {showBackToGames && (
            <a
              href={backHref}
              data-testid="postgame-back-to-games-link"
              className={
                isDark
                  ? 'inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#986BFF]/40 bg-[#121A3D]/90 px-4 py-2 text-xs font-semibold text-[#F7F9FF] transition-colors hover:border-[#00E5FF]/55 hover:bg-[#1A2554]'
                  : 'gh-btn-secondary min-h-[42px] px-4 py-2 text-xs font-bold'
              }
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Games</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
