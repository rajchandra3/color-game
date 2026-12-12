import React, { useEffect, useState } from 'react';
import { Award, Flame, LogIn, LogOut, Trophy } from 'lucide-react';
import { getMyStats } from '../services/api.js';
import { ProfileDrawerSkeleton } from './Skeletons.jsx';
import { StudioDrawer } from './StudioDrawer.jsx';

export function ProfileDrawer({
  open,
  onClose,
  user,
  isAuthenticated,
  onSignIn,
  onSignOut,
  localSessionStats,
}) {
  const [loading, setLoading] = useState(false);
  const [statsData, setStatsData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !isAuthenticated) return;
    let active = true;
    setLoading(true);
    setError('');
    getMyStats()
      .then((data) => {
        if (active) setStatsData(data);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load stats');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, isAuthenticated]);

  const stats = statsData?.stats || null;
  const recent = statsData?.recentGameplays || [];
  const displayName = user?.name?.fullName || user?.name || 'Studio Player';

  return (
    <StudioDrawer
      open={open}
      onClose={onClose}
      title="Player Profile & History"
      titleId="profile-drawer-title"
      testId="profile-drawer"
      closeButtonTestId="profile-drawer-close-btn"
    >
      <div>
        {!isAuthenticated ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-4">
              <p className="text-sm font-medium text-paper-ink dark:text-graphite-ink">
                Playing as Guest
              </p>
              <p className="mt-1 text-xs text-paper-muted dark:text-graphite-muted">
                Sign in with your Raj Chandra account to save streaks, unlock global rankings, and sync Daily Challenge history across devices.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Sign In to Sync Stats
              </button>
            </div>

            {localSessionStats && (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-paper-border dark:border-graphite-border p-3">
                  <div className="text-xs text-paper-muted dark:text-graphite-muted">Session Score</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
                    {localSessionStats.score}
                  </div>
                </div>
                <div className="rounded-xl border border-paper-border dark:border-graphite-border p-3">
                  <div className="text-xs text-paper-muted dark:text-graphite-muted">Session Streak</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
                    {localSessionStats.streak}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : loading ? (
          <ProfileDrawerSkeleton />
        ) : error ? (
          <div className="rounded-xl border border-pigment-red/40 bg-pigment-red/10 p-4 text-xs text-pigment-red">
            {error}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-paper-border dark:border-graphite-border">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-paper-ink dark:bg-graphite-ink text-sm font-semibold text-paper-card dark:text-graphite-bg">
                  {String(displayName).slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-semibold text-paper-ink dark:text-graphite-ink">
                    {displayName}
                  </div>
                  <div className="text-xs text-paper-muted dark:text-graphite-muted">
                    Synced Identity v2 Profile
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1.5 text-xs font-medium text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>

            {stats && (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3">
                  <div className="flex items-center gap-1 text-xs text-paper-muted dark:text-graphite-muted">
                    <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" /> Total Score
                  </div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
                    {stats.score ?? 0}
                  </div>
                </div>
                <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3">
                  <div className="flex items-center gap-1 text-xs text-paper-muted dark:text-graphite-muted">
                    <Award className="h-3.5 w-3.5 text-pigment-green" aria-hidden="true" /> Win Rate
                  </div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
                    {Math.round(stats.winRate ?? 0)}%
                  </div>
                </div>
                <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3">
                  <div className="flex items-center gap-1 text-xs text-paper-muted dark:text-graphite-muted">
                    <Flame className="h-3.5 w-3.5 text-pigment-red" aria-hidden="true" /> Current Streak
                  </div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
                    {stats.currentStreak ?? 0}
                  </div>
                </div>
                <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3">
                  <div className="text-xs text-paper-muted dark:text-graphite-muted">
                    Best Streak / Blitz
                  </div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
                    {stats.bestStreak ?? 0} / {stats.blitzBestScore ?? 0}
                  </div>
                </div>
              </div>
            )}

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted mb-2">
                Recent Rounds
              </h2>
              {recent.length === 0 ? (
                <p className="text-xs text-paper-muted dark:text-graphite-muted">
                  Complete a round to build your studio history.
                </p>
              ) : (
                <ul className="space-y-2">
                  {recent.slice(0, 6).map((item, i) => (
                    <li
                      key={item.id || i}
                      className="flex items-center justify-between rounded-xl border border-paper-border dark:border-graphite-border px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-medium capitalize text-paper-ink dark:text-graphite-ink">
                          {item.mode || 'classic'} · {item.difficulty || 'easy'}
                        </span>
                        <span className="ml-2 font-mono text-paper-muted dark:text-graphite-muted">
                          {item.attemptsUsed || 1} try
                        </span>
                      </div>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          item.won ? 'text-pigment-green' : 'text-pigment-red'
                        }`}
                      >
                        {item.won ? `+${item.pointsAwarded || 0}` : 'Missed'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </StudioDrawer>
  );
}
