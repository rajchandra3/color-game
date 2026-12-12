import React, { useEffect, useState } from 'react';
import { LogIn, Trophy } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { LeaderboardSkeleton } from '../components/Skeletons.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { trackEvent } from '../services/analytics.js';
import { getLeaderboard } from '../services/api.js';

const SCOPES = [
  { key: 'all', label: 'All-Time' },
  { key: 'daily', label: 'Daily' },
  { key: 'blitz', label: 'Blitz 60s' },
];

export function LeaderboardPage() {
  const auth = useAuth();
  const [scope, setScope] = useState('all');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getLeaderboard(scope)
      .then((res) => {
        if (!active) return;
        setData(res);
        trackEvent('leaderboard_viewed', { scope });
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load leaderboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [scope]);

  const entries = data?.entries || [];
  const currentUserRank = data?.currentUserRank;

  return (
    <AppShell routeKey="leaderboard" contentGroup="color_tile_leaderboard" auth={auth}>
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-paper-ink dark:text-graphite-ink">
              Global Rankings
            </h1>
            <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">
              Top 25 studio players across Classic, Daily Challenge, and 60s Blitz.
            </p>
          </div>

          <div
            className="inline-flex rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-1"
            role="tablist"
            aria-label="Leaderboard scope"
          >
            {SCOPES.map((s) => {
              const active = scope === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setScope(s.key)}
                  data-testid={`scope-tab-${s.key}`}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                      : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        {!auth.isAuthenticated && !auth.loading && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4">
            <div>
              <p className="text-sm font-semibold">Want your name on the board?</p>
              <p className="text-xs text-paper-muted dark:text-graphite-muted">
                Sign in with Raj Chandra Identity to track verified scores and streaks.
              </p>
            </div>
            <button
              type="button"
              onClick={auth.signIn}
              className="inline-flex items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign In</span>
            </button>
          </div>
        )}

        {loading ? (
          <LeaderboardSkeleton />
        ) : error ? (
          <div className="rounded-2xl border border-pigment-red/40 bg-pigment-red/10 p-4 text-xs text-pigment-red">
            {error}
          </div>
        ) : (
          <div className="space-y-4">
            {currentUserRank && (
              <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  <span>Your Current Rank</span>
                </div>
                <span className="font-mono text-base font-bold tabular-nums">
                  #{currentUserRank}
                </span>
              </div>
            )}

            <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card overflow-hidden">
              {entries.length === 0 ? (
                <div className="p-8 text-center text-sm text-paper-muted dark:text-graphite-muted">
                  No rankings recorded yet for this scope. Play a round to set the first score!
                </div>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="leaderboard-caption"
                  className="ct-table-wrapper max-h-[600px]"
                >
                  <table className="ct-table text-left text-xs sm:text-sm">
                    <caption id="leaderboard-caption" className="sr-only">
                      Top 25 Color Tile players
                    </caption>
                    <thead>
                      <tr className="border-b border-paper-border dark:border-graphite-border text-[11px] uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                        <th scope="col" className="px-4 py-3 font-semibold">Rank</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Player</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Games</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Win %</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Best Streak</th>
                        <th scope="col" className="px-4 py-3 font-semibold text-right">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-paper-border dark:divide-graphite-border">
                      {entries.slice(0, 25).map((entry) => (
                        <tr
                          key={`${entry.rank}-${entry.displayName}`}
                          className={
                            entry.isCurrentUser
                              ? 'bg-emerald-500/10 font-semibold'
                              : 'hover:bg-paper-surface/70 dark:hover:bg-graphite-surface/70'
                          }
                        >
                          <th
                            scope="row"
                            className="px-4 py-3 font-mono tabular-nums text-paper-ink dark:text-graphite-ink"
                          >
                            #{entry.rank}
                          </th>
                          <td data-label="Player" className="px-4 py-3">
                            {entry.displayName}
                            {entry.isCurrentUser && (
                              <span className="ml-2 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] text-white">
                                You
                              </span>
                            )}
                          </td>
                          <td data-label="Games" className="px-4 py-3 font-mono tabular-nums">
                            {entry.gamesPlayed}
                          </td>
                          <td data-label="Win %" className="px-4 py-3 font-mono tabular-nums">
                            {Math.round(entry.winRate || 0)}%
                          </td>
                          <td data-label="Best Streak" className="px-4 py-3 font-mono tabular-nums">
                            {entry.bestStreak}
                          </td>
                          <td
                            data-label="Score"
                            className="px-4 py-3 font-mono font-bold tabular-nums sm:text-right"
                          >
                            {entry.score}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </AppShell>
  );
}
