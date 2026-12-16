import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Award, LogIn, RefreshCw, Trophy } from 'lucide-react';
import { getGameLeaderboard, submitGameScore } from '../services/api.js';
import { trackUsageAction } from '../services/analytics.js';
import {
  GAMING_HUB_RUN_COMPLETED_EVENT,
  readStudyBreakProfile,
} from '../services/studyBreakProfile.js';
import { GameLeaderboardSkeleton } from './Skeletons.jsx';

const SERVER_AUTHORITATIVE_GAMES = new Set(['color-tile', 'color-tile-daily']);

function isScoreValidForGame(gameId, score) {
  const num = Number(score);
  if (!Number.isFinite(num)) return false;
  if (gameId === 'reaction-tap') return num >= 1 && num <= 10000;
  if (gameId === '2048') return num >= 2 && num <= 1000000;
  if (gameId === 'memory-pulse') return num >= 1 && num <= 500;
  if (gameId === 'color-tile-blitz') return num >= 1 && num <= 100000;
  if (
    gameId === 'world-cricket-league' ||
    gameId === 'world-cricket-league-league' ||
    gameId === 'world-cricket-league-endless'
  ) {
    return num >= 1 && num <= 5000;
  }
  return num >= 1 && num <= 500000;
}

function formatLocalBest(gameId, score) {
  const num = Number(score);
  if (!Number.isFinite(num) || num <= 0) return null;
  if (gameId === 'reaction-tap') return `${Math.round(num)} ms`;
  if (gameId === 'memory-pulse') return `Lvl ${Math.round(num)}`;
  if (
    gameId === 'world-cricket-league' ||
    gameId === 'world-cricket-league-league' ||
    gameId === 'world-cricket-league-endless'
  ) {
    return `${Math.round(num)} runs`;
  }
  return `${Math.round(num)} pts`;
}

export function GameLeaderboard({
  gameId,
  gameName,
  auth = null,
  localBest = null,
  refreshKey = 0,
  className = '',
}) {
  const headingId = useId();
  const captionId = useId();
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const syncedLocalForRef = useRef(new Set());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const isServerAuthGame = SERVER_AUTHORITATIVE_GAMES.has(gameId);

  const loadLeaderboard = useCallback(
    async ({ silent = false } = {}) => {
      if (!gameId) return null;
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const data = await getGameLeaderboard(gameId);
        if (!mountedRef.current) return null;
        setBoard(data);
        return data;
      } catch (err) {
        if (!mountedRef.current) return null;
        setError(err?.message || 'Unable to load leaderboard');
        return null;
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [gameId]
  );

  // Initial load + reload when gameId, refreshKey, or auth state changes
  useEffect(() => {
    let active = true;
    (async () => {
      const data = await loadLeaderboard({ silent: false });
      if (!active || !data) return;

      // Auto-sync an existing valid local personal best when signed in and unranked or strictly better than server best
      if (
        isAuthenticated &&
        !isServerAuthGame &&
        !syncedLocalForRef.current.has(gameId)
      ) {
        const localRecord = readStudyBreakProfile()?.bestScores?.[gameId];
        const candidateScore = localRecord?.score ?? localBest;
        const serverScore = data.currentUserEntry?.score;
        const isStrictlyBetterThanServer =
          typeof serverScore === 'number' && Number.isFinite(Number(candidateScore))
            ? data.lowerIsBetter
              ? Number(candidateScore) < serverScore
              : Number(candidateScore) > serverScore
            : false;
        const shouldBackfill = data.currentUserRank === null || isStrictlyBetterThanServer;

        if (shouldBackfill && isScoreValidForGame(gameId, candidateScore)) {
          syncedLocalForRef.current.add(gameId);
          try {
            await submitGameScore(gameId, {
              score: Math.round(Number(candidateScore)),
              label: localRecord?.label || formatLocalBest(gameId, candidateScore),
            });
            if (active) {
              await loadLeaderboard({ silent: true });
            }
          } catch {
            // Keep UI clean if background backfill fails
          }
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [gameId, refreshKey, isAuthenticated, isServerAuthGame, localBest, loadLeaderboard]);

  // Listen for completed runs to submit score & refresh live rank
  useEffect(() => {
    if (typeof window === 'undefined' || !gameId) return undefined;

    let timerId = null;
    const onRunCompleted = async (event) => {
      const detail = event?.detail;
      if (!detail || detail.gameId !== gameId) return;

      if (isServerAuthGame) {
        if (!isAuthenticated) return;
        timerId = window.setTimeout(() => {
          loadLeaderboard({ silent: true });
        }, 350);
        return;
      }

      if (!isAuthenticated || !isScoreValidForGame(gameId, detail.score)) return;
      try {
        await submitGameScore(gameId, {
          score: Math.round(Number(detail.score)),
          label: detail.label || formatLocalBest(gameId, detail.score),
        });
        await loadLeaderboard({ silent: true });
      } catch {
        // Offline / rate-limit failure does not interrupt gameplay
      }
    };

    window.addEventListener(GAMING_HUB_RUN_COMPLETED_EVENT, onRunCompleted);
    return () => {
      window.removeEventListener(GAMING_HUB_RUN_COMPLETED_EVENT, onRunCompleted);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [gameId, isAuthenticated, isServerAuthGame, loadLeaderboard]);

  const displayGameName = board?.gameName || gameName || 'Game';
  const entries = Array.isArray(board?.entries) ? board.entries : [];
  const totalPlayers = Number(board?.totalPlayers) || entries.length;
  const currentUserRank =
    typeof board?.currentUserRank === 'number' ? board.currentUserRank : null;
  const currentUserEntry = board?.currentUserEntry || null;
  const showPinnedRow = Boolean(
    currentUserRank !== null &&
      currentUserEntry &&
      !entries.some((entry) => entry.isCurrentUser)
  );
  const localBestFormatted = formatLocalBest(gameId, localBest);

  if (loading && !board) {
    return (
      <section aria-labelledby={headingId} className={className}>
        <h2 id={headingId} className="sr-only">
          {displayGameName} Leaderboard
        </h2>
        <GameLeaderboardSkeleton rows={5} />
      </section>
    );
  }

  return (
    <section
      data-testid="game-leaderboard"
      data-game-id={gameId}
      aria-labelledby={headingId}
      className={`rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 sm:p-5 space-y-4 shadow-sm ${className}`.trim()}
    >
      <div className="flex items-start sm:items-center justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
            <h2
              id={headingId}
              className="font-display text-base sm:text-lg font-medium text-paper-ink dark:text-graphite-ink"
            >
              {displayGameName} Leaderboard
            </h2>
          </div>
          <p className="text-xs text-paper-muted dark:text-graphite-muted">
            {board?.lowerIsBetter
              ? 'Fastest reaction time wins · Top 25 players'
              : board?.date
                ? `Today (${board.date}) · Top 25 players`
                : 'Highest verified best score · Top 25 players'}
          </p>
        </div>

        <button
          type="button"
          data-testid="game-leaderboard-refresh-btn"
          onClick={() => loadLeaderboard({ silent: true })}
          disabled={refreshing}
          aria-label={`Refresh ${displayGameName} leaderboard`}
          className="inline-flex shrink-0 min-h-[36px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-medium text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Player Position Spotlight */}
      <div
        data-testid="game-leaderboard-user-position"
        className={
          isAuthenticated && currentUserRank !== null
            ? 'rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-2.5 sm:p-3 grid grid-cols-2 gap-2.5 w-full'
            : isAuthenticated
              ? 'rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5'
              : 'rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3'
        }
      >
        {isAuthenticated && currentUserRank !== null ? (
          <>
            <div className="rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card px-3 py-2.5 min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <Award className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Your rank</span>
              </div>
              <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
                <span className="font-mono text-base sm:text-lg font-medium tabular-nums text-paper-ink dark:text-graphite-ink">
                  #{currentUserRank}
                </span>{' '}
                <span className="text-xs font-medium tabular-nums text-paper-muted dark:text-graphite-muted">
                  of {totalPlayers}
                </span>
              </div>
            </div>
            <div className="rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card px-3 py-2.5 min-w-0 text-left">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                Your best
              </div>
              <div className="mt-1 font-mono text-base sm:text-lg font-medium tabular-nums text-[var(--accent-primary)] truncate">
                {currentUserEntry?.label || localBestFormatted || 'Ranked'}
              </div>
            </div>
          </>
        ) : isAuthenticated ? (
          <>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                Your position on {displayGameName}
              </div>
              <div className="text-xs sm:text-sm font-medium text-paper-ink dark:text-graphite-ink">
                Unranked — finish a round to place on this leaderboard
              </div>
            </div>
            {localBestFormatted && (
              <div className="inline-flex sm:block items-center gap-2 self-start sm:self-auto rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card px-2.5 py-1.5 text-left sm:text-right shrink-0">
                <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  Local best
                </div>
                <div className="font-mono text-xs sm:text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink">
                  {localBestFormatted}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                Compete on {displayGameName}
              </div>
              <div className="text-xs sm:text-sm font-medium text-paper-ink dark:text-graphite-ink">
                {localBestFormatted
                  ? `Local best ${localBestFormatted} — sign in to see your rank`
                  : 'Sign in to post your score and see your rank'}
              </div>
            </div>
            {typeof auth?.signIn === 'function' && (
              <button
                type="button"
                data-testid="game-leaderboard-signin-btn"
                onClick={() => {
                  trackUsageAction('leaderboard_signin_clicked', { game_id: gameId });
                  auth.signIn();
                }}
                className="inline-flex w-full sm:w-auto shrink-0 min-h-[36px] items-center justify-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-3.5 py-1.5 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}
          </>
        )}
      </div>

      {error && !board ? (
        <div
          data-testid="game-leaderboard-error"
          className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-5 text-center space-y-2.5"
        >
          <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">{error}</p>
          <button
            type="button"
            data-testid="game-leaderboard-retry-btn"
            onClick={() => loadLeaderboard({ silent: false })}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3.5 py-1.5 text-xs font-medium text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : entries.length === 0 ? (
        <div
          data-testid="game-leaderboard-empty"
          className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-5 text-center text-xs sm:text-sm text-paper-muted dark:text-graphite-muted"
        >
          No scores posted yet on {displayGameName}. Finish a run to claim #1.
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={captionId}
          className="gh-lb-table-wrap rounded-xl border border-paper-border dark:border-graphite-border"
        >
          <table className="gh-lb-table text-left text-xs sm:text-sm">
            <caption id={captionId} className="sr-only">
              Top {displayGameName} player rankings
            </caption>
            <thead>
              <tr className="border-b border-paper-border dark:border-graphite-border text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <th scope="col" className="px-2.5 sm:px-3.5 py-2.5 w-14 sm:w-16">
                  Rank
                </th>
                <th scope="col" className="px-2.5 sm:px-3.5 py-2.5">
                  Player
                </th>
                <th scope="col" className="gh-lb-col-runs px-2.5 sm:px-3.5 py-2.5 text-right w-20">
                  Runs
                </th>
                <th scope="col" className="px-2.5 sm:px-3.5 py-2.5 text-right w-24 sm:w-28">
                  Best
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-border dark:divide-graphite-border">
              {entries.map((entry) => (
                <tr
                  key={`${entry.rank}-${entry.displayName}`}
                  data-testid={entry.isCurrentUser ? 'game-leaderboard-current-row' : undefined}
                  className={
                    entry.isCurrentUser
                      ? 'bg-[var(--accent-primary)]/10 text-paper-ink dark:text-graphite-ink'
                      : 'text-paper-ink dark:text-graphite-ink'
                  }
                >
                  <th
                    scope="row"
                    className="px-2.5 sm:px-3.5 py-2.5 font-mono font-semibold tabular-nums whitespace-nowrap"
                  >
                    #{entry.rank}
                  </th>
                  <td className="px-2.5 sm:px-3.5 py-2.5 max-w-[136px] sm:max-w-[220px] font-medium">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate">{entry.displayName}</span>
                      {entry.isCurrentUser && (
                        <span className="shrink-0 inline-flex items-center rounded-md bg-[var(--accent-primary)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                          You
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="gh-lb-col-runs px-2.5 sm:px-3.5 py-2.5 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
                    {entry.gamesPlayed}
                  </td>
                  <td className="px-2.5 sm:px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                    {entry.label}
                  </td>
                </tr>
              ))}
              {showPinnedRow && (
                <tr
                  data-testid="game-leaderboard-pinned-user-row"
                  className="border-t-2 border-paper-border dark:border-graphite-border bg-[var(--accent-primary)]/10 text-paper-ink dark:text-graphite-ink"
                >
                  <th
                    scope="row"
                    className="px-2.5 sm:px-3.5 py-2.5 font-mono font-semibold tabular-nums whitespace-nowrap"
                  >
                    #{currentUserEntry.rank}
                  </th>
                  <td className="px-2.5 sm:px-3.5 py-2.5 max-w-[136px] sm:max-w-[220px] font-medium">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate">{currentUserEntry.displayName}</span>
                      <span className="shrink-0 inline-flex items-center rounded-md bg-[var(--accent-primary)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                        You
                      </span>
                    </div>
                  </td>
                  <td className="gh-lb-col-runs px-2.5 sm:px-3.5 py-2.5 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
                    {currentUserEntry.gamesPlayed}
                  </td>
                  <td className="px-2.5 sm:px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                    {currentUserEntry.label}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
