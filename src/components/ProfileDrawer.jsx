import React, { useEffect, useState } from 'react';
import { Award, Flame, LogIn, LogOut, Trophy, User, Zap } from 'lucide-react';
import { getMyStats } from '../services/api.js';
import {
  STUDY_BREAK_PROFILE_EVENT,
  getLevelProgress,
  readStudyBreakProfile,
} from '../services/studyBreakProfile.js';
import { ProfileDrawerSkeleton } from './Skeletons.jsx';
import { PlayerAvatar, resolveUserAvatarUrl } from './PlayerAvatar.jsx';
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
  const [sbProfile, setSbProfile] = useState(() => readStudyBreakProfile());

  useEffect(() => {
    const syncLocal = () => setSbProfile(readStudyBreakProfile());
    if (open) syncLocal();
    window.addEventListener(STUDY_BREAK_PROFILE_EVENT, syncLocal);
    window.addEventListener('storage', syncLocal);
    return () => {
      window.removeEventListener(STUDY_BREAK_PROFILE_EVENT, syncLocal);
      window.removeEventListener('storage', syncLocal);
    };
  }, [open]);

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
  const displayName = user?.name?.fullName || user?.name || 'Two Minutes Break Player';
  const levelInfo = getLevelProgress(sbProfile?.xp || 0);

  return (
    <StudioDrawer
      open={open}
      onClose={onClose}
      title="Player Profile & History"
      titleId="profile-drawer-title"
      testId="profile-drawer"
      closeButtonTestId="profile-drawer-close-btn"
    >
      <div className="space-y-4">
        <div
          data-testid="profile-local-progress"
          className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 space-y-2"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-paper-ink dark:text-graphite-ink">
              <Zap className="h-3.5 w-3.5 text-pigment-green" aria-hidden="true" />
              <span>Lv {levelInfo.level}</span>
              <span className="font-mono text-[11px] text-paper-muted dark:text-graphite-muted">
                {sbProfile?.xp || 0} Break XP
              </span>
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-amber-700 dark:text-amber-400">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              {sbProfile?.dailyStreak || 0}d Daily Streak
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-border dark:bg-graphite-border">
            <div
              className="h-full rounded-full bg-pigment-green transition-[width] duration-300"
              style={{ width: `${levelInfo.pct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <a
            href="/profile/"
            data-testid="drawer-open-profile-page"
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-xs font-medium text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
          >
            <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>View Full Profile</span>
          </a>
          <a
            href="/leaderboard/"
            data-testid="drawer-open-leaderboard-page"
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-xs font-medium text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
          >
            <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
            <span>Global Leaderboard</span>
          </a>
        </div>

        {!isAuthenticated ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-4">
              <p className="text-sm font-medium text-paper-ink dark:text-graphite-ink">
                Playing as Guest
              </p>
              <p className="mt-1 text-xs text-paper-muted dark:text-graphite-muted">
                Sign in with your Two Minutes Break account to save streaks, unlock global rankings, and sync Daily Challenge history across devices.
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
                <PlayerAvatar
                  testId="drawer-player-avatar"
                  src={resolveUserAvatarUrl(user)}
                  name={displayName}
                  sizeClass="h-10 w-10 text-xs"
                />
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-semibold text-paper-ink dark:text-graphite-ink">
                    {displayName}
                  </div>
                  <div className="text-xs text-paper-muted dark:text-graphite-muted">
                    Synced Two Minutes Break Account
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
              <h2 className="text-xs font-semibold text-paper-muted dark:text-graphite-muted mb-2">
                Recent Rounds
              </h2>
              {recent.length === 0 ? (
                <p className="text-xs text-paper-muted dark:text-graphite-muted">
                  Complete a round to build your play history.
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
