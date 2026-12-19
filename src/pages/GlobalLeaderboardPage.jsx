import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Award, Crown, Flame, Gamepad2, LogIn, RefreshCw, Trophy, User, Zap } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { PlayerAvatar, derivePlayerInitials } from '../components/PlayerAvatar.jsx';
import { GlobalLeaderboardSkeleton } from '../components/Skeletons.jsx';
import { STUDY_BREAK_GAMES } from '../config/gamesCatalog.js';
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

function renderRankBadge(rank) {
  if (rank === 1) {
    return (
      <span className="inline-flex h-7 min-w-[2.25rem] items-center justify-center gap-0.5 rounded-full bg-[#FFE680] text-[#744210] dark:bg-[#FFC943]/25 dark:text-[#FFE066] px-2 font-mono text-xs font-bold shadow-[0_2px_6px_rgba(245,174,15,0.28)]">
        <Crown className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true" />
        <span>#{rank}</span>
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex h-7 min-w-[2.25rem] items-center justify-center gap-0.5 rounded-full bg-[#E2E8F0] text-[#334155] dark:bg-[#475569]/40 dark:text-[#E2E8F0] px-2 font-mono text-xs font-bold">
        <Crown className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>#{rank}</span>
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex h-7 min-w-[2.25rem] items-center justify-center gap-0.5 rounded-full bg-[#FDE4CF] text-[#9A3412] dark:bg-[#B45309]/30 dark:text-[#FDBA74] px-2 font-mono text-xs font-bold">
        <Crown className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>#{rank}</span>
      </span>
    );
  }
  return <span className="font-mono text-xs sm:text-sm font-bold tabular-nums text-paper-muted dark:text-graphite-muted">#{rank}</span>;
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
            {/* Sky-Cloud Trophy Hero Banner */}
            <section className="relative overflow-hidden rounded-[22px] border border-[#77C7EB]/50 dark:border-[#2E4D7A] bg-gradient-to-br from-[#EAF7FD] via-[#DDF2FC] to-[#FFF9EC] dark:from-[#1B3358] dark:via-[#1B263E] dark:to-[#172844] p-5 sm:p-6">
              <svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-14 w-full opacity-70 dark:opacity-15">
                <path d="M0 120V66C65 44 130 58 200 72C280 88 340 42 420 56C490 68 545 48 600 62V120H0Z" fill="#FFFFFF" />
              </svg>
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FFC943] text-[#182B49] shadow-[0_6px_14px_rgba(245,174,15,0.32)]">
                    <Trophy className="h-7 w-7" aria-hidden="true" />
                  </span>
                  <div className="space-y-0.5 min-w-0">
                    <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-paper-ink dark:text-graphite-ink">
                      Global Leaderboard
                    </h1>
                    <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">
                      Top 50 Two Minutes Break players ranked by Break XP, wins, and daily streaks.
                    </p>
                  </div>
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
            </section>

            {/* Stacked Your Standing + full-width Table on 1280-1599px (beside ad rails); 2-col on 2xl+ */}
            <div className="grid grid-cols-1 2xl:grid-cols-[260px_minmax(0,1fr)] gap-5 items-start">
              <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr] 2xl:grid-cols-1 gap-4">
                <section
                  data-testid="global-leaderboard-spotlight"
                  aria-label="Your Global Standing"
                  className="gh-card p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-paper-muted dark:text-graphite-muted">
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Your Standing</span>
                  </div>

                  {auth.isAuthenticated && currentUserRank !== null ? (
                    <div className="space-y-3.5">
                      <div className="flex items-center gap-3">
                        <PlayerAvatar
                          src={currentUserEntry?.avatarUrl || auth?.user?.picture}
                          name={currentUserEntry?.displayName || auth?.user?.name || 'Player'}
                          sizeClass="h-12 w-12 text-sm ring-2 ring-[#FFC943]"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="font-display text-base font-bold truncate text-paper-ink dark:text-graphite-ink">
                            {currentUserEntry?.displayName || auth?.user?.name || 'You'}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#163A34] px-2 py-0.5 font-mono text-[10px] font-bold text-[#FFE066] dark:bg-[#FFC943] dark:text-[#182B49]">
                              <Zap className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                              Lv {currentUserEntry?.level || 1}
                            </span>
                            <span className="rounded-full bg-[#FFF3C4] dark:bg-[#FFC943]/20 px-2 py-0.5 font-mono text-[10px] font-bold text-[#744210] dark:text-[#FFE066]">
                              #{currentUserRank} of {totalPlayers}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-2xl gh-tint-yellow border px-3.5 py-2.5">
                        <div className="text-[11px] font-semibold text-[#744210] dark:text-[#FFE066]">
                          Total Break XP
                        </div>
                        <div className="font-display text-2xl font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                          {currentUserEntry?.xp ?? 0} XP
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-paper-muted dark:text-graphite-muted">Level &amp; Tier</span>
                          <span className="font-semibold text-paper-ink dark:text-graphite-ink">
                            Lv {currentUserEntry?.level || 1} · {currentUserEntry?.tierTitle || getLevelTierTitle(currentUserEntry?.level || 1)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-paper-muted dark:text-graphite-muted">Streak &amp; Wins</span>
                          <span className="font-mono font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                            {currentUserEntry?.dailyStreak ?? 0}d · {currentUserEntry?.totalWins ?? 0}W
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-paper-muted dark:text-graphite-muted">Global Rank</span>
                          <span className="font-mono font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                            #{currentUserRank}
                          </span>
                        </div>
                      </div>

                      <a
                        href="/profile/"
                        className="gh-btn-secondary w-full min-h-[38px] px-3.5 py-2 text-xs font-bold"
                      >
                        View My Profile →
                      </a>
                    </div>
                  ) : auth.isAuthenticated ? (
                    <div className="space-y-3">
                      <p className="text-xs leading-relaxed text-paper-muted dark:text-graphite-muted">
                        Unranked — complete a game while signed in to enter the Top 50 standings.
                      </p>
                      <a
                        href="/"
                        className="gh-btn-primary w-full min-h-[38px] px-4 py-2 text-xs"
                      >
                        Play a Game
                      </a>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="text-sm font-bold text-paper-ink dark:text-graphite-ink">
                        Compete Globally
                      </div>
                      <p className="text-xs leading-relaxed text-paper-muted dark:text-graphite-muted">
                        Sign in to save your Break XP, claim your global rank, and share your profile.
                      </p>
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
                        className="gh-btn-primary w-full min-h-[40px] px-4 py-2 text-xs"
                      >
                        <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sign In</span>
                      </button>
                    </div>
                  )}
                </section>

                {/* Desktop Popular Games quick-jump */}
                <aside className="hidden md:block gh-card p-4 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-paper-ink dark:text-graphite-ink">
                    <Gamepad2 className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                    <span>Popular Games</span>
                  </div>
                  <div className="space-y-2">
                    {STUDY_BREAK_GAMES.slice(0, 3).map((g) => (
                      <a
                        key={g.id}
                        href={g.href}
                        className="flex items-center gap-2.5 rounded-xl p-1.5 hover:bg-paper-surface dark:hover:bg-graphite-surface transition-colors"
                      >
                        <span className="gh-app-squircle h-8 w-8 shrink-0 rounded-lg block">
                          <img src={g.iconSrc} alt="" width="32" height="32" loading="lazy" className="block h-full w-full object-cover" />
                        </span>
                        <span className="text-xs font-bold truncate text-paper-ink dark:text-graphite-ink">
                          {g.title}
                        </span>
                      </a>
                    ))}
                  </div>
                  <a
                    href="/"
                    className="gh-btn-secondary w-full min-h-[34px] px-3 py-1.5 text-xs font-bold"
                  >
                    View All Games →
                  </a>
                </aside>
              </div>

              <div className="min-w-0">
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
                          <th scope="col" className="px-3 sm:px-4 py-3 w-16">
                            Rank
                          </th>
                          <th scope="col" className="px-3 sm:px-4 py-3">
                            Player
                          </th>
                          <th scope="col" className="hidden sm:table-cell px-3 py-3 text-right whitespace-nowrap">
                            Wins / Games
                          </th>
                          <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">
                            Streak
                          </th>
                          <th scope="col" className="px-3 sm:px-4 py-3 text-right whitespace-nowrap">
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
                                ? 'bg-[#FFF7D6] dark:bg-amber-500/15 text-paper-ink dark:text-graphite-ink'
                                : 'text-paper-ink dark:text-graphite-ink hover:bg-paper-surface/50 dark:hover:bg-graphite-surface/50 transition-colors'
                            }
                          >
                            <th
                              scope="row"
                              className="px-3 sm:px-4 py-3 whitespace-nowrap"
                            >
                              {renderRankBadge(entry.rank)}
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
                            className="border-t-2 border-paper-border dark:border-graphite-border bg-[#FFF7D6] dark:bg-amber-500/15 text-paper-ink dark:text-graphite-ink"
                          >
                            <th
                              scope="row"
                              className="px-3 sm:px-4 py-3 whitespace-nowrap"
                            >
                              {renderRankBadge(currentUserEntry.rank)}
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
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
