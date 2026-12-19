import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Award, Flame, LogIn, RefreshCw, Trophy, User, Zap } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { PlayerAvatar, derivePlayerInitials } from '../components/PlayerAvatar.jsx';
import { GlobalLeaderboardSkeleton } from '../components/Skeletons.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { getGlobalLeaderboard } from '../services/api.js';
import { trackUsageAction } from '../services/analytics.js';
import { getLevelTierTitle } from '../services/studyBreakProfile.js';

function renderPlayerCell(entry) {
  const level = entry.level || 1;
  const tierTitle = entry.tierTitle || getLevelTierTitle(level);
  const initials = entry.initials || derivePlayerInitials(entry.displayName);
  const avatarColor = entry.avatarColor || '#2D6A4F';

  return (
    <div className="flex items-center gap-2 min-w-0">
      <PlayerAvatar
        src={entry.avatarUrl}
        name={entry.displayName}
        initials={initials}
        avatarColor={avatarColor}
        sizeClass="h-7 w-7 text-[10px]"
      />
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        {entry.userId ? (
          <a
            href={`/profile/?u=${encodeURIComponent(entry.userId)}`}
            data-testid="leaderboard-player-link"
            onClick={() =>
              trackUsageAction('leaderboard_player_clicked', {
                source: 'global',
                rank: entry.rank,
              })
            }
            className="truncate font-medium hover:underline hover:text-[var(--accent-primary)] transition-colors"
          >
            {entry.displayName}
          </a>
        ) : (
          <span className="truncate font-medium">{entry.displayName}</span>
        )}
        <span className="rounded bg-paper-surface dark:bg-graphite-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-paper-muted dark:text-graphite-muted shrink-0">
          Lv {level}
        </span>
        <span className="hidden md:inline-flex rounded bg-[var(--accent-primary)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-primary)] shrink-0">
          {tierTitle}
        </span>
        {entry.isCurrentUser && (
          <span className="shrink-0 inline-flex items-center rounded-md bg-[var(--accent-primary)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
            You
          </span>
        )}
      </div>
    </div>
  );
}

export function GlobalLeaderboardPage() {
  const auth = useAuth();
  const captionId = useId();
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const mountedRef = useRef(true);
  const viewedTrackedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadGlobalLeaderboard = useCallback(async ({ silent = false } = {}) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const data = await getGlobalLeaderboard();
      if (!mountedRef.current) return null;
      setBoard(data);
      if (!viewedTrackedRef.current) {
        viewedTrackedRef.current = true;
        trackUsageAction('leaderboard_viewed', {
          scope: 'global',
          total_players: Number(data?.totalPlayers) || (data?.entries?.length ?? 0),
        });
      }
      return data;
    } catch (err) {
      if (!mountedRef.current) return null;
      setError(err?.message || 'Unable to load global leaderboard');
      return null;
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!auth.loading) {
      loadGlobalLeaderboard({ silent: false });
    }
  }, [auth.loading, auth.isAuthenticated, loadGlobalLeaderboard]);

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

  return (
    <AppShell
      routeKey="leaderboard"
      contentGroup="gaming_hub_leaderboard"
      showVaultRail={false}
      auth={auth}
    >
      <div className="space-y-6">
        {loading && !board ? (
          <GlobalLeaderboardSkeleton rows={8} />
        ) : (
          <>
            {/* Header */}
            <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFC943]/25 text-amber-600 dark:text-[#FFC943]">
                    <Trophy className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-paper-ink dark:text-graphite-ink">
                    Global Leaderboard
                  </h1>
                </div>
                <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">
                  Top 50 Two Minutes Break players ranked by Break XP, wins, and daily streaks.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href="/profile/"
                  data-testid="global-leaderboard-my-profile-link"
                  className="gh-btn-secondary min-h-[38px] px-3.5 py-1.5 text-xs font-bold"
                >
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>My Profile</span>
                </a>
                <button
                  type="button"
                  data-testid="global-leaderboard-refresh-btn"
                  onClick={() => loadGlobalLeaderboard({ silent: true })}
                  disabled={refreshing}
                  aria-label="Refresh Global Leaderboard"
                  className="gh-btn-secondary min-h-[38px] px-3.5 py-1.5 text-xs font-bold disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* Your Global Standing Spotlight */}
            <section
              data-testid="global-leaderboard-spotlight"
              aria-label="Your Global Standing"
              className="gh-card p-4 sm:p-5"
            >
              {auth.isAuthenticated && currentUserRank !== null ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="gh-tint-yellow rounded-2xl border border-paper-border/70 dark:border-graphite-border/70 px-3.5 py-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                      <Award className="h-3.5 w-3.5 text-amber-600 dark:text-[#FFC943]" aria-hidden="true" />
                      <span>Your Global Standing</span>
                    </div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                      #{currentUserRank}{' '}
                      <span className="font-sans text-xs font-medium text-paper-muted dark:text-graphite-muted">
                        of {totalPlayers}
                      </span>
                    </div>
                  </div>
                  <div className="gh-tint-mint rounded-2xl border border-paper-border/70 dark:border-graphite-border/70 px-3.5 py-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                      <Zap className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>Level &amp; Tier</span>
                    </div>
                    <div className="mt-1 font-display text-base font-bold text-paper-ink dark:text-graphite-ink truncate">
                      Lv {currentUserEntry?.level || 1} ·{' '}
                      {currentUserEntry?.tierTitle ||
                        getLevelTierTitle(currentUserEntry?.level || 1)}
                    </div>
                  </div>
                  <div className="gh-tint-blue rounded-2xl border border-paper-border/70 dark:border-graphite-border/70 px-3.5 py-3">
                    <div className="text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                      Total Break XP
                    </div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                      {currentUserEntry?.xp ?? 0} XP
                    </div>
                  </div>
                  <div className="gh-tint-peach rounded-2xl border border-paper-border/70 dark:border-graphite-border/70 px-3.5 py-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                      <Flame className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                      <span>Streak &amp; Wins</span>
                    </div>
                    <div className="mt-1 font-display text-base font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                      {currentUserEntry?.dailyStreak ?? 0}d · {currentUserEntry?.totalWins ?? 0}W
                    </div>
                  </div>
                </div>
              ) : auth.isAuthenticated ? (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-paper-muted dark:text-graphite-muted">
                      Your Global Standing
                    </div>
                    <div className="text-sm font-semibold text-paper-ink dark:text-graphite-ink">
                      Unranked — complete a game while signed in to enter the Top 50 standings.
                    </div>
                  </div>
                  <a
                    href="/"
                    className="gh-btn-primary shrink-0 min-h-[38px] px-4 py-2 text-xs"
                  >
                    Play a Game
                  </a>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-paper-muted dark:text-graphite-muted">
                      Compete Globally
                    </div>
                    <div className="text-sm font-semibold text-paper-ink dark:text-graphite-ink">
                      Sign in to save your Break XP, claim your global rank, and share your profile.
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="global-leaderboard-signin-btn"
                    onClick={() => {
                      trackUsageAction('leaderboard_signin_clicked', {
                        game_id: 'global',
                        source: 'global_leaderboard',
                      });
                      auth?.signIn?.();
                    }}
                    className="gh-btn-primary shrink-0 min-h-[38px] px-4 py-2 text-xs"
                  >
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign In</span>
                  </button>
                </div>
              )}
            </section>

            {/* Rankings Table / Error / Empty */}
            {error && !board ? (
              <div
                data-testid="global-leaderboard-error"
                className="gh-card px-4 py-6 text-center space-y-3"
              >
                <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">
                  {error}
                </p>
                <button
                  type="button"
                  data-testid="global-leaderboard-retry-btn"
                  onClick={() => loadGlobalLeaderboard({ silent: false })}
                  className="gh-btn-secondary min-h-[38px] px-4 py-2 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            ) : entries.length === 0 ? (
              <div
                data-testid="global-leaderboard-empty"
                className="gh-card px-4 py-6 text-center text-xs sm:text-sm text-paper-muted dark:text-graphite-muted"
              >
                No ranked players yet. Finish a game while signed in to claim #1 on the Global Leaderboard.
              </div>
            ) : (
              <div
                data-testid="global-leaderboard-table"
                tabIndex={0}
                role="region"
                aria-labelledby={captionId}
                className="gh-card overflow-x-auto"
              >
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <caption id={captionId} className="sr-only">
                    Top 50 Two Minutes Break players ranked by Break XP
                  </caption>
                  <thead>
                    <tr className="border-b border-paper-border dark:border-graphite-border bg-paper-surface/80 dark:bg-graphite-surface/80 text-[11px] font-bold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                      <th scope="col" className="px-3 sm:px-4 py-3 w-14">
                        Rank
                      </th>
                      <th scope="col" className="px-3 sm:px-4 py-3">
                        Player
                      </th>
                      <th scope="col" className="hidden sm:table-cell px-3 sm:px-4 py-3 text-right">
                        Wins / Games
                      </th>
                      <th scope="col" className="px-3 sm:px-4 py-3 text-right">
                        Streak
                      </th>
                      <th scope="col" className="px-3 sm:px-4 py-3 text-right">
                        Total XP
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-paper-border dark:divide-graphite-border">
                    {entries.map((entry) => (
                      <tr
                        key={`${entry.rank}-${entry.userId || entry.displayName}`}
                        data-testid={
                          entry.isCurrentUser ? 'global-leaderboard-current-row' : undefined
                        }
                        className={
                          entry.isCurrentUser
                            ? 'bg-[#FFF3C4]/80 dark:bg-amber-500/15 text-paper-ink dark:text-graphite-ink'
                            : 'text-paper-ink dark:text-graphite-ink hover:bg-paper-surface/50 dark:hover:bg-graphite-surface/50 transition-colors'
                        }
                      >
                        <th
                          scope="row"
                          className="px-3 sm:px-4 py-3 font-mono font-bold tabular-nums whitespace-nowrap"
                        >
                          #{entry.rank}
                        </th>
                        <td className="px-3 sm:px-4 py-3 max-w-[180px] sm:max-w-[300px]">
                          {renderPlayerCell(entry)}
                        </td>
                        <td className="hidden sm:table-cell px-3 sm:px-4 py-3 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted whitespace-nowrap">
                          {entry.totalWins ?? 0}W / {entry.totalGames ?? 0}
                        </td>
                        <td className="px-3 sm:px-4 py-3 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted whitespace-nowrap">
                          {entry.dailyStreak ?? 0}d
                        </td>
                        <td className="px-3 sm:px-4 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap text-paper-ink dark:text-graphite-ink">
                          {entry.xp ?? 0} XP
                        </td>
                      </tr>
                    ))}
                    {showPinnedRow && (
                      <tr
                        data-testid="global-leaderboard-pinned-user-row"
                        className="border-t-2 border-paper-border dark:border-graphite-border bg-[#FFF3C4]/80 dark:bg-amber-500/15 text-paper-ink dark:text-graphite-ink"
                      >
                        <th
                          scope="row"
                          className="px-3 sm:px-4 py-3 font-mono font-bold tabular-nums whitespace-nowrap"
                        >
                          #{currentUserEntry.rank}
                        </th>
                        <td className="px-3 sm:px-4 py-3 max-w-[180px] sm:max-w-[300px]">
                          {renderPlayerCell({ ...currentUserEntry, isCurrentUser: true })}
                        </td>
                        <td className="hidden sm:table-cell px-3 sm:px-4 py-3 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted whitespace-nowrap">
                          {currentUserEntry.totalWins ?? 0}W / {currentUserEntry.totalGames ?? 0}
                        </td>
                        <td className="px-3 sm:px-4 py-3 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted whitespace-nowrap">
                          {currentUserEntry.dailyStreak ?? 0}d
                        </td>
                        <td className="px-3 sm:px-4 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap text-paper-ink dark:text-graphite-ink">
                          {currentUserEntry.xp ?? 0} XP
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                {(!auth.isAuthenticated || board?.viewerAuthenticated === false) && (
                  <div
                    data-testid="global-leaderboard-privacy-note"
                    className="border-t border-paper-border dark:border-graphite-border bg-paper-surface/60 dark:bg-graphite-surface/60 px-3.5 py-2.5 text-[11px] text-paper-muted dark:text-graphite-muted"
                  >
                    Player names, avatars, and profile links are masked with ** while signed out.
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
