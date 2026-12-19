import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Award, ChevronDown, Crown, Globe, LogIn, RefreshCw, Trophy } from 'lucide-react';
import { getGameLeaderboard, submitGameScore, syncMyProfile } from '../services/api.js';
import { trackUsageAction } from '../services/analytics.js';
import {
  GAMING_HUB_RUN_COMPLETED_EVENT,
  readStudyBreakProfile,
} from '../services/studyBreakProfile.js';
import { GameLeaderboardSkeleton } from './Skeletons.jsx';

const SERVER_AUTHORITATIVE_GAMES = new Set(['color-tile', 'color-tile-daily']);
const WIN_RATE_GAMES = new Set([
  'world-cricket-league',
  'world-cricket-league-world-cup',
  'world-cricket-league-test-series',
]);

function isWinRateBoard(gameId, board) {
  if (board?.mode === 'win_rate' || board?.unit === '%') return true;
  if (board?.unit && board.unit !== '%') return false;
  return WIN_RATE_GAMES.has(gameId);
}

function isScoreValidForGame(gameId, score, winRate = false) {
  if (score === null || score === undefined || score === '') return false;
  const num = Number(score);
  if (!Number.isFinite(num)) return false;
  if (winRate || WIN_RATE_GAMES.has(gameId)) return num >= 0 && num <= 100;
  if (gameId === 'reaction-tap') return num >= 1 && num <= 10000;
  if (gameId === '2048') return num >= 2 && num <= 1000000;
  if (gameId === 'memory-pulse') return num >= 1 && num <= 500;
  if (gameId === 'color-tile-blitz') return num >= 1 && num <= 100000;
  return num >= 1 && num <= 500000;
}

function formatLocalBest(gameId, score, winRate = false) {
  if (score === null || score === undefined || score === '') return null;
  const num = Number(score);
  if (!Number.isFinite(num)) return null;
  if (winRate || WIN_RATE_GAMES.has(gameId)) {
    return num >= 0 && num <= 100 ? `${Math.round(num)}%` : null;
  }
  if (num <= 0) return null;
  if (gameId === 'reaction-tap') return `${Math.round(num)} ms`;
  if (gameId === 'memory-pulse') return `Lvl ${Math.round(num)}`;
  return `${Math.round(num)} pts`;
}

function formatEntryLabel(entry, winRate = false) {
  if (typeof entry?.label === 'string' && entry.label.trim()) {
    return entry.label;
  }
  const num = Number(entry?.score);
  if (winRate && Number.isFinite(num)) {
    const pct = Math.round(num);
    if (typeof entry?.wins === 'number' && typeof entry?.losses === 'number') {
      return `${pct}% (${entry.wins}W-${entry.losses}L)`;
    }
    return `${pct}%`;
  }
  return Number.isFinite(num) ? String(Math.round(num)) : '';
}

function renderRankBadge(rank) {
  if (rank === 1) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <Crown className="h-3.5 w-3.5 shrink-0 text-amber-500 fill-amber-400" aria-hidden="true" />
        <span>#1</span>
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <Crown className="h-3.5 w-3.5 shrink-0 text-slate-400 fill-slate-300 dark:text-slate-300" aria-hidden="true" />
        <span>#2</span>
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <Crown className="h-3.5 w-3.5 shrink-0 text-amber-700 fill-amber-600/80 dark:text-amber-500" aria-hidden="true" />
        <span>#3</span>
      </span>
    );
  }
  return <span>#{rank}</span>;
}

export function GameLeaderboard({
  gameId,
  gameName,
  title = '',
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
  const [showAllMobile, setShowAllMobile] = useState(false);
  const syncedLocalForRef = useRef(new Set());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setShowAllMobile(false);
  }, [gameId]);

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

      // Auto-sync an existing valid local personal best when signed in and unranked or strictly better than server best.
      // Win-rate standings accumulate per-match outcomes, so never backfill an aggregate percentage on mount.
      if (
        isAuthenticated &&
        !isServerAuthGame &&
        !isWinRateBoard(gameId, data) &&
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

  const isWinRate = isWinRateBoard(gameId, board);

  // Listen for completed runs to submit score & refresh live rank
  useEffect(() => {
    if (typeof window === 'undefined' || !gameId) return undefined;

    let timerId = null;
    const onRunCompleted = async (event) => {
      const detail = event?.detail;
      if (!detail || detail.gameId !== gameId) return;

      const resolvedLabel =
        detail.label || formatLocalBest(gameId, detail.score, isWinRate) || '';
      const runPayload = {
        gameId,
        score: Number.isFinite(Number(detail.score)) ? Math.round(Number(detail.score)) : 0,
        label: resolvedLabel,
        ...(typeof detail.won === 'boolean' ? { won: detail.won } : {}),
      };

      if (isServerAuthGame) {
        if (!isAuthenticated) return;
        syncMyProfile({ run: runPayload }).catch(() => {});
        timerId = window.setTimeout(() => {
          loadLeaderboard({ silent: true });
        }, 350);
        return;
      }

      if (!isAuthenticated) return;
      if (!isScoreValidForGame(gameId, detail.score, isWinRate)) {
        if (Number.isFinite(Number(detail.score)) && Number(detail.score) === 0) {
          syncMyProfile({ run: runPayload }).catch(() => {});
        }
        return;
      }
      try {
        const submitRes = await submitGameScore(gameId, {
          score: Math.round(Number(detail.score)),
          label: detail.label || formatLocalBest(gameId, detail.score, isWinRate),
          ...(typeof detail.won === 'boolean' ? { won: detail.won } : {}),
        });
        if (submitRes && submitRes.updated === false && submitRes.isNewBest === false) {
          syncMyProfile({ run: runPayload }).catch(() => {});
        }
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
  }, [gameId, isAuthenticated, isServerAuthGame, isWinRate, loadLeaderboard]);

  const displayGameName = board?.gameName || gameName || 'Game';
  const trimmedTitle = typeof title === 'string' ? title.trim() : '';
  const headingText = trimmedTitle || 'Leaderboard';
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
  const localBestFormatted = formatLocalBest(gameId, localBest, isWinRate);
  const bestDisplayValue =
    isAuthenticated && currentUserEntry
      ? formatEntryLabel(currentUserEntry, isWinRate) || localBestFormatted || 'Ranked'
      : localBestFormatted || '—';
  const hasOverflowMobileRows = entries.length > 3;

  if (loading && !board) {
    return (
      <section aria-labelledby={headingId} className={className}>
        <h2 id={headingId} className="sr-only">
          {headingText}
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
      className={`space-y-3 ${className}`.trim()}
    >
      {/* Personal Performance Summary Cards */}
      <div
        data-testid="game-leaderboard-user-position"
        className="space-y-2.5 w-full"
      >
        <div
          data-testid="game-leaderboard-perf-cards"
          className="grid grid-cols-2 gap-2.5 w-full"
        >
          <div className="gh-card px-3.5 py-3 min-w-0 flex items-center gap-2.5 bg-gradient-to-br from-paper-card to-[#FFF8E4] dark:from-graphite-card dark:to-[#222B42]">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFC943]/25 dark:bg-[#FFC943]/15 text-amber-600 dark:text-[#FFC943]">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-paper-muted dark:text-graphite-muted truncate">
                {isWinRate
                  ? isAuthenticated && currentUserRank !== null
                    ? 'Your win %'
                    : 'Local win %'
                  : isAuthenticated && currentUserRank !== null
                    ? 'Your Best'
                    : localBestFormatted
                      ? 'Local best'
                      : 'Your Best'}
              </div>
              <div className="mt-0.5 font-mono text-base sm:text-lg font-semibold tabular-nums text-paper-ink dark:text-graphite-ink truncate">
                {bestDisplayValue}
              </div>
            </div>
          </div>

          <div className="gh-card px-3.5 py-3 min-w-0 flex items-center gap-2.5 bg-gradient-to-br from-paper-card to-[#EEF8FE] dark:from-graphite-card dark:to-[#1B2B46]">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#72C9EC]/25 dark:bg-[#72C9EC]/15 text-[#182B49] dark:text-[#72C9EC]">
              <Award className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-paper-muted dark:text-graphite-muted truncate">
                Your Rank
              </div>
              {isAuthenticated && currentUserRank !== null ? (
                <div className="mt-0.5 flex items-baseline gap-1 flex-wrap">
                  <span className="font-mono text-base sm:text-lg font-semibold tabular-nums text-paper-ink dark:text-graphite-ink">
                    #{currentUserRank}
                  </span>{' '}
                  <span className="text-[11px] font-medium tabular-nums text-paper-muted dark:text-graphite-muted">
                    of {totalPlayers} {totalPlayers === 1 ? 'player' : 'players'}
                  </span>
                </div>
              ) : (
                <div className="mt-0.5 font-mono text-sm sm:text-base font-semibold text-paper-muted dark:text-graphite-muted truncate">
                  {isAuthenticated ? 'Unranked' : 'Guest'}
                </div>
              )}
            </div>
          </div>
        </div>

        {isAuthenticated && currentUserRank === null && (
          <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75 px-3.5 py-2.5 text-xs font-medium text-paper-muted dark:text-graphite-muted">
            {isWinRate
              ? 'Unranked — finish a match to place in these standings'
              : 'Unranked — finish a round to place on this leaderboard'}
          </div>
        )}

        {!isAuthenticated && (
          <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/80 dark:bg-graphite-surface/80 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="text-xs font-medium text-paper-ink dark:text-graphite-ink min-w-0">
              {localBestFormatted
                ? isWinRate
                  ? `Local win rate ${localBestFormatted} — sign in to see your rank`
                  : `Local best ${localBestFormatted} — sign in to see your rank`
                : isWinRate
                  ? 'Sign in to record your match results and see your rank'
                  : 'Sign in to post your score and see your rank'}
            </div>
            {typeof auth?.signIn === 'function' && (
              <button
                type="button"
                data-testid="game-leaderboard-signin-btn"
                onClick={() => {
                  trackUsageAction('leaderboard_signin_clicked', { game_id: gameId });
                  auth.signIn();
                }}
                className="gh-btn-primary w-full sm:w-auto shrink-0 min-h-[36px] px-4 py-1.5 text-xs justify-center"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Leaderboard Card */}
      <div className="gh-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
              <h2
                id={headingId}
                className="font-display text-base sm:text-lg font-semibold text-paper-ink dark:text-graphite-ink"
              >
                {headingText}
              </h2>
            </div>
            <p className="text-xs text-paper-muted dark:text-graphite-muted">
              {board?.lowerIsBetter
                ? 'Fastest reaction time wins · Top 25 players'
                : board?.date
                  ? `Today (${board.date}) · Top 25 players`
                  : isWinRate
                    ? 'Highest match win rate · Top 25 players'
                    : 'Highest verified best score · Top 25 players'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/leaderboard/"
              data-testid="game-leaderboard-global-link"
              className="gh-btn-secondary shrink-0 min-h-[34px] px-3 py-1 text-xs"
            >
              <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Global</span>
            </a>

            <button
              type="button"
              data-testid="game-leaderboard-refresh-btn"
              onClick={() => loadLeaderboard({ silent: true })}
              disabled={refreshing}
              aria-label={trimmedTitle ? `Refresh ${trimmedTitle}` : `Refresh ${displayGameName} leaderboard`}
              className="gh-btn-secondary shrink-0 min-h-[34px] px-3 py-1 text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>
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
              className="gh-btn-secondary min-h-[36px] px-3.5 py-1.5 text-xs"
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
            {isWinRate
              ? `No matches recorded yet on ${displayGameName}. Finish a match to claim #1.`
              : `No scores posted yet on ${displayGameName}. Finish a run to claim #1.`}
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby={captionId}
            className="gh-lb-table-wrap rounded-2xl border border-paper-border dark:border-graphite-border overflow-hidden"
          >
            <table className="gh-lb-table text-left text-xs sm:text-sm">
              <caption id={captionId} className="sr-only">
                Top {displayGameName} player rankings
              </caption>
              <thead>
                <tr className="border-b border-paper-border dark:border-graphite-border bg-paper-surface/65 dark:bg-graphite-surface/65 text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                  <th scope="col" className="px-2.5 sm:px-3.5 py-2.5 w-16 sm:w-20">
                    Rank
                  </th>
                  <th scope="col" className="px-2.5 sm:px-3.5 py-2.5">
                    Player
                  </th>
                  <th scope="col" className="gh-lb-col-runs px-2.5 sm:px-3.5 py-2.5 text-right w-20">
                    {isWinRate ? 'Matches' : 'Runs'}
                  </th>
                  <th
                    scope="col"
                    className={`px-2.5 sm:px-3.5 py-2.5 text-right ${isWinRate ? 'w-28 sm:w-36' : 'w-24 sm:w-28'}`}
                  >
                    {isWinRate ? 'Win %' : 'Best'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-border dark:divide-graphite-border">
                {entries.map((entry, idx) => {
                  const hideOnMobile = !showAllMobile && idx >= 3 && !entry.isCurrentUser;
                  return (
                    <tr
                      key={`${entry.rank}-${entry.displayName}`}
                      data-testid={entry.isCurrentUser ? 'game-leaderboard-current-row' : undefined}
                      className={`${
                        entry.isCurrentUser
                          ? 'bg-[#FFF3C4] dark:bg-amber-500/15 text-paper-ink dark:text-graphite-ink'
                          : 'text-paper-ink dark:text-graphite-ink hover:bg-paper-surface/50 dark:hover:bg-graphite-surface/40'
                      } ${hideOnMobile ? 'hidden md:table-row' : ''}`.trim()}
                    >
                      <th
                        scope="row"
                        className="px-2.5 sm:px-3.5 py-2.5 md:py-3 font-mono font-semibold tabular-nums whitespace-nowrap"
                      >
                        {renderRankBadge(entry.rank)}
                      </th>
                      <td className="px-2.5 sm:px-3.5 py-2.5 md:py-3 max-w-[136px] sm:max-w-[220px] font-medium">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {entry.userId ? (
                            <a
                              href={`/profile/?u=${encodeURIComponent(entry.userId)}`}
                              data-testid="leaderboard-player-link"
                              onClick={() =>
                                trackUsageAction('leaderboard_player_clicked', {
                                  source: 'game',
                                  game_id: gameId,
                                  rank: entry.rank,
                                })
                              }
                              className="truncate hover:underline hover:text-[var(--accent-primary)] transition-colors"
                            >
                              {entry.displayName}
                            </a>
                          ) : (
                            <span className="truncate">{entry.displayName}</span>
                          )}
                          <span className="rounded-full bg-paper-surface dark:bg-graphite-surface border border-paper-border/70 dark:border-graphite-border/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-paper-muted dark:text-graphite-muted shrink-0">
                            Lv {entry.level || 1}
                          </span>
                          {entry.isCurrentUser && (
                            <span className="shrink-0 inline-flex items-center rounded-full bg-[#182B49]/10 dark:bg-[#FFC943]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#182B49] dark:text-[#FFC943]">
                              You
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="gh-lb-col-runs px-2.5 sm:px-3.5 py-2.5 md:py-3 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
                        {entry.gamesPlayed}
                      </td>
                      <td className="px-2.5 sm:px-3.5 py-2.5 md:py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        {formatEntryLabel(entry, isWinRate)}
                      </td>
                    </tr>
                  );
                })}
                {showPinnedRow && (
                  <tr
                    data-testid="game-leaderboard-pinned-user-row"
                    className="border-t-2 border-paper-border dark:border-graphite-border bg-[#FFF3C4] dark:bg-amber-500/15 text-paper-ink dark:text-graphite-ink"
                  >
                    <th
                      scope="row"
                      className="px-2.5 sm:px-3.5 py-2.5 md:py-3 font-mono font-semibold tabular-nums whitespace-nowrap"
                    >
                      {renderRankBadge(currentUserEntry.rank)}
                    </th>
                    <td className="px-2.5 sm:px-3.5 py-2.5 md:py-3 max-w-[136px] sm:max-w-[220px] font-medium">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {currentUserEntry.userId ? (
                          <a
                            href={`/profile/?u=${encodeURIComponent(currentUserEntry.userId)}`}
                            data-testid="leaderboard-player-link"
                            onClick={() =>
                              trackUsageAction('leaderboard_player_clicked', {
                                source: 'game',
                                game_id: gameId,
                                rank: currentUserEntry.rank,
                              })
                            }
                            className="truncate hover:underline hover:text-[var(--accent-primary)] transition-colors"
                          >
                            {currentUserEntry.displayName}
                          </a>
                        ) : (
                          <span className="truncate">{currentUserEntry.displayName}</span>
                        )}
                        <span className="rounded-full bg-paper-surface dark:bg-graphite-surface border border-paper-border/70 dark:border-graphite-border/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-paper-muted dark:text-graphite-muted shrink-0">
                          Lv {currentUserEntry.level || 1}
                        </span>
                        <span className="shrink-0 inline-flex items-center rounded-full bg-[#182B49]/10 dark:bg-[#FFC943]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#182B49] dark:text-[#FFC943]">
                          You
                        </span>
                      </div>
                    </td>
                    <td className="gh-lb-col-runs px-2.5 sm:px-3.5 py-2.5 md:py-3 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
                      {currentUserEntry.gamesPlayed}
                    </td>
                    <td className="px-2.5 sm:px-3.5 py-2.5 md:py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      {formatEntryLabel(currentUserEntry, isWinRate)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {hasOverflowMobileRows && (
              <div className="md:hidden border-t border-paper-border dark:border-graphite-border bg-paper-surface/50 dark:bg-graphite-surface/50 px-3 py-2 text-center">
                <button
                  type="button"
                  data-testid="game-leaderboard-expand-btn"
                  aria-expanded={showAllMobile}
                  onClick={() => setShowAllMobile((prev) => !prev)}
                  className="inline-flex items-center justify-center gap-1 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:opacity-80 transition-opacity"
                >
                  <span>{showAllMobile ? 'Show top 3' : `Show all (${entries.length})`}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      showAllMobile ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            )}

            {(!isAuthenticated || board?.viewerAuthenticated === false) && (
              <div
                data-testid="game-leaderboard-privacy-note"
                className="border-t border-paper-border dark:border-graphite-border bg-paper-surface/60 dark:bg-graphite-surface/60 px-3 py-2 text-[11px] text-paper-muted dark:text-graphite-muted"
              >
                Player names and profile links are masked with ** while signed out.
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
