import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  ChefHat,
  Copy,
  Flame,
  Gamepad2,
  LogIn,
  RefreshCw,
  Trophy,
  Zap,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { ProfilePageSkeleton } from '../components/Skeletons.jsx';
import { getGameById } from '../config/gamesCatalog.js';
import { useAuth } from '../hooks/useAuth.js';
import { getMyProfile, getPublicProfile, syncMyProfile } from '../services/api.js';
import { trackUsageAction } from '../services/analytics.js';
import {
  STUDY_BREAK_PROFILE_EVENT,
  getLevelProgress,
  getLevelTierTitle,
  readStudyBreakProfile,
} from '../services/studyBreakProfile.js';

function readTargetUserId() {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get('u')?.trim() || '';
}

function deriveInitials(name = 'Player') {
  const parts = String(name || 'Player')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'PL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function resolveUserDisplayName(user) {
  if (!user) return 'Gaming Hub Player';
  if (typeof user.displayName === 'string' && user.displayName.trim()) {
    return user.displayName.trim();
  }
  if (typeof user.name === 'string' && user.name.trim()) {
    return user.name.trim();
  }
  if (user.name && typeof user.name === 'object') {
    const full =
      user.name.fullName ||
      [user.name.firstName, user.name.lastName].filter(Boolean).join(' ').trim();
    if (full) return full;
  }
  return 'Gaming Hub Player';
}

function buildLocalGameBests(bestScores = {}) {
  return Object.entries(bestScores || {})
    .map(([gameId, entry]) => {
      const meta = getGameById(gameId);
      const numeric = Number(entry?.score);
      if (!Number.isFinite(numeric)) return null;
      return {
        gameId,
        gameName: meta?.title || gameId,
        href: meta?.href || '/',
        accent: meta?.accent || '#2D6A4F',
        is3D: Boolean(meta?.is3D),
        score: numeric,
        label: entry?.label || `${numeric}${meta?.bestUnit ? ` ${meta.bestUnit}` : ''}`,
        lowerIsBetter: Boolean(entry?.lowerIsBetter || meta?.lowerIsBetter),
        updatedAt: entry?.updatedAt || '',
      };
    })
    .filter(Boolean);
}

function normalizeServerProfile(raw, fallbackName = 'Gaming Hub Player') {
  const data = raw?.profile || raw || {};
  const xp = Math.max(0, Math.floor(Number(data.xp) || 0));
  const levelInfo = getLevelProgress(xp);
  const level = Math.max(1, Math.floor(Number(data.level) || levelInfo.level));
  const totalGames = Math.max(0, Math.floor(Number(data.totalGames) || 0));
  const totalWins = Math.max(0, Math.floor(Number(data.totalWins) || 0));
  const totalLosses = Math.max(0, Math.floor(Number(data.totalLosses) || 0));
  const winRate =
    typeof data.winRate === 'number' && Number.isFinite(data.winRate)
      ? Math.round(data.winRate)
      : totalWins + totalLosses > 0
        ? Math.round((totalWins / (totalWins + totalLosses)) * 100)
        : 0;

  const gameBests = Array.isArray(data.gameBests)
    ? data.gameBests.map((item) => {
        const meta = getGameById(item.gameId);
        return {
          ...item,
          gameName: item.gameName || meta?.title || item.gameId,
          href: item.href || meta?.href || '/',
          accent: meta?.accent || '#2D6A4F',
          is3D: Boolean(meta?.is3D),
          label: item.label || String(item.score ?? ''),
        };
      })
    : buildLocalGameBests(data.bestScores || {});

  const recentActivity = Array.isArray(data.recentActivity)
    ? data.recentActivity.map((item) => {
        const meta = getGameById(item.gameId);
        return {
          ...item,
          gameName: item.gameName || meta?.title || item.gameId,
          href: item.href || meta?.href || '/',
        };
      })
    : [];

  const displayName = data.displayName || fallbackName;
  return {
    userId: data.userId || '',
    displayName,
    initials: data.initials || deriveInitials(displayName),
    avatarColor: data.avatarColor || '#2D6A4F',
    xp,
    level,
    tierTitle: data.tierTitle || getLevelTierTitle(level),
    levelProgress: data.levelProgress || levelInfo,
    globalRank: typeof data.globalRank === 'number' ? data.globalRank : null,
    totalPlayers: Math.max(0, Math.floor(Number(data.totalPlayers) || 0)),
    totalGames,
    totalWins,
    totalLosses,
    winRate,
    dailyStreak: Math.max(0, Math.floor(Number(data.dailyStreak) || 0)),
    bestDailyStreak: Math.max(
      Math.floor(Number(data.bestDailyStreak) || 0),
      Math.floor(Number(data.dailyStreak) || 0)
    ),
    gameBests,
    recentActivity,
  };
}

function buildGuestProfile(localProfile) {
  const xp = Math.max(0, Math.floor(Number(localProfile?.xp) || 0));
  const levelInfo = getLevelProgress(xp);
  const totalWins = Math.max(0, Math.floor(Number(localProfile?.totalWins) || 0));
  const totalLosses = Math.max(0, Math.floor(Number(localProfile?.totalLosses) || 0));
  const totalGames = Math.max(
    totalWins + totalLosses,
    Math.floor(Number(localProfile?.totalSessions) || 0)
  );
  const winRate =
    totalWins + totalLosses > 0 ? Math.round((totalWins / (totalWins + totalLosses)) * 100) : 0;
  const dailyStreak = Math.max(0, Math.floor(Number(localProfile?.dailyStreak) || 0));

  return {
    userId: '',
    displayName: 'Guest Player',
    initials: 'GP',
    avatarColor: '#2D6A4F',
    xp,
    level: levelInfo.level,
    tierTitle: getLevelTierTitle(levelInfo.level),
    levelProgress: levelInfo,
    globalRank: null,
    totalPlayers: 0,
    totalGames,
    totalWins,
    totalLosses,
    winRate,
    dailyStreak,
    bestDailyStreak: dailyStreak,
    gameBests: buildLocalGameBests(localProfile?.bestScores || {}),
    recentActivity: [],
  };
}

export function ProfilePage() {
  const auth = useAuth();
  const targetUserId = readTargetUserId();
  const isPublicMode = Boolean(targetUserId);

  const [localProfile, setLocalProfile] = useState(() => readStudyBreakProfile());
  const [serverProfile, setServerProfile] = useState(null);
  const [loading, setLoading] = useState(() => isPublicMode || true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const syncLocal = () => setLocalProfile(readStudyBreakProfile());
    window.addEventListener(STUDY_BREAK_PROFILE_EVENT, syncLocal);
    window.addEventListener('storage', syncLocal);
    return () => {
      window.removeEventListener(STUDY_BREAK_PROFILE_EVENT, syncLocal);
      window.removeEventListener('storage', syncLocal);
    };
  }, []);

  const loadPublic = useCallback(async () => {
    if (!targetUserId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getPublicProfile(targetUserId);
      setServerProfile(normalizeServerProfile(data));
    } catch (err) {
      setError(err);
      setServerProfile(null);
    } finally {
      setLoading(false);
    }
  }, [targetUserId]);

  const loadOwnProfile = useCallback(async () => {
    if (isPublicMode) return;
    if (auth.loading) {
      setLoading(true);
      return;
    }
    if (!auth.isAuthenticated) {
      setServerProfile(null);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const local = readStudyBreakProfile();
    const fallbackName = resolveUserDisplayName(auth.user);
    const hasLocalProgress =
      local.xp > 0 ||
      local.totalSessions > 0 ||
      Object.keys(local.bestScores || {}).length > 0;

    try {
      let data;
      if (hasLocalProgress) {
        try {
          data = await syncMyProfile({
            xp: local.xp,
            level: local.level,
            dailyStreak: local.dailyStreak,
            totalSessions: local.totalSessions,
            totalWins: local.totalWins,
            totalLosses: local.totalLosses,
            bestScores: local.bestScores,
          });
        } catch {
          data = await getMyProfile();
        }
      } else {
        try {
          data = await getMyProfile();
        } catch (err) {
          if (err?.status === 404) {
            data = await syncMyProfile({
              xp: 0,
              level: 1,
              dailyStreak: 0,
              totalSessions: 0,
              totalWins: 0,
              totalLosses: 0,
              bestScores: {},
            });
          } else {
            throw err;
          }
        }
      }
      setServerProfile(normalizeServerProfile(data, fallbackName));
    } catch {
      // Graceful fallback to local progress when API is unreachable
      setServerProfile({
        ...buildGuestProfile(local),
        userId: auth.user?.id || auth.user?._id || '',
        displayName: fallbackName,
        initials: deriveInitials(fallbackName),
      });
    } finally {
      setLoading(false);
    }
  }, [isPublicMode, auth.loading, auth.isAuthenticated, auth.user]);

  useEffect(() => {
    if (isPublicMode) {
      loadPublic();
    }
  }, [isPublicMode, loadPublic]);

  useEffect(() => {
    if (!isPublicMode) {
      loadOwnProfile();
    }
  }, [isPublicMode, loadOwnProfile]);

  const profile = useMemo(() => {
    if (isPublicMode) return serverProfile;
    if (auth.isAuthenticated && serverProfile) return serverProfile;
    return buildGuestProfile(localProfile);
  }, [isPublicMode, auth.isAuthenticated, serverProfile, localProfile]);

  const handleCopyProfileLink = async () => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://games.rajchandra.me';
    const uid =
      profile?.userId || targetUserId || auth?.user?.id || auth?.user?._id || '';
    const shareUrl = uid
      ? `${origin}/profile/?u=${encodeURIComponent(uid)}`
      : `${origin}/profile/`;
    try {
      await navigator.clipboard?.writeText?.(shareUrl);
    } catch {
      // Ignore clipboard permission denials in non-HTTPS or test environments
    }
    setCopied(true);
    trackUsageAction('profile_link_copied', { is_public: isPublicMode });
    window.setTimeout(() => setCopied(false), 2200);
  };

  const isGuestView = !isPublicMode && !auth.loading && !auth.isAuthenticated;

  return (
    <AppShell
      routeKey="profile"
      contentGroup="gaming_hub_profile"
      showVaultRail={false}
      auth={auth}
    >
      <div className="space-y-6">
        {loading ? (
          <ProfilePageSkeleton />
        ) : error && isPublicMode ? (
          <section
            data-testid="profile-error"
            className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-6 text-center space-y-3"
          >
            <h1 className="font-display text-xl font-medium text-paper-ink dark:text-graphite-ink">
              {error?.status === 404 ? 'Player profile not found' : 'Unable to load player profile'}
            </h1>
            <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted max-w-md mx-auto">
              {error?.status === 404
                ? 'This Gaming Hub profile is unavailable or has not synced any games yet.'
                : error?.message || 'Please check your connection and try again.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {error?.status !== 404 && (
                <button
                  type="button"
                  data-testid="profile-retry-btn"
                  onClick={loadPublic}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-2 text-xs font-medium text-paper-ink dark:text-graphite-ink"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
              <a
                href="/leaderboard/"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)]"
              >
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Global Leaderboard</span>
              </a>
              <a
                href="/"
                className="inline-flex min-h-[38px] items-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-2 text-xs font-medium text-paper-ink dark:text-graphite-ink"
              >
                Browse Games
              </a>
            </div>
          </section>
        ) : (
          profile && (
            <>
              {isGuestView && (
                <div
                  data-testid="profile-guest-banner"
                  className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-medium text-paper-ink dark:text-graphite-ink">
                      Viewing local Guest profile
                    </p>
                    <p className="text-xs text-paper-muted dark:text-graphite-muted">
                      Sign in to sync your Break XP, get a public shareable profile link, and place on the Global Leaderboard.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="profile-signin-btn"
                    onClick={() => auth?.signIn?.()}
                    className="inline-flex shrink-0 min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
                  >
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign In to Sync</span>
                  </button>
                </div>
              )}

              {/* Hero Identity + Level & XP Progress */}
              <section
                data-testid="profile-hero"
                className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-5 space-y-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full font-mono text-lg font-semibold text-white"
                      style={{ backgroundColor: profile.avatarColor }}
                      aria-hidden="true"
                    >
                      {profile.initials}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h1 className="font-display text-xl sm:text-2xl font-medium tracking-tight truncate text-paper-ink dark:text-graphite-ink">
                        {profile.displayName}
                      </h1>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          data-testid="profile-level-badge"
                          className="inline-flex items-center gap-1 rounded-full bg-paper-surface dark:bg-graphite-surface border border-paper-border dark:border-graphite-border px-2.5 py-0.5 font-mono text-xs font-medium text-paper-ink dark:text-graphite-ink"
                        >
                          <Zap className="h-3 w-3 text-pigment-green" aria-hidden="true" />
                          <span>Lv {profile.level}</span>
                        </span>
                        <span
                          data-testid="profile-tier-badge"
                          className="inline-flex items-center rounded-full bg-[var(--accent-primary)]/15 px-2.5 py-0.5 text-xs font-medium text-[var(--accent-primary)]"
                        >
                          {profile.tierTitle}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href="/leaderboard/"
                      data-testid="profile-global-rank-link"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-medium text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
                    >
                      <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                      <span>
                        {profile.globalRank !== null
                          ? `Global Rank #${profile.globalRank}${profile.totalPlayers ? ` of ${profile.totalPlayers}` : ''}`
                          : 'Global Leaderboard'}
                      </span>
                    </a>
                    <button
                      type="button"
                      data-testid="profile-copy-link-btn"
                      onClick={handleCopyProfileLink}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-medium text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-pigment-green" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{copied ? 'Link Copied' : 'Copy Profile Link'}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-paper-muted dark:text-graphite-muted">
                      Break XP Progress
                    </span>
                    <span className="font-mono tabular-nums text-paper-ink dark:text-graphite-ink">
                      {profile.levelProgress.currentLevelXp} / {profile.levelProgress.nextLevelXp} XP · Total {profile.xp} XP
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Level XP progress"
                    aria-valuenow={profile.levelProgress.pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2 w-full overflow-hidden rounded-full bg-paper-surface dark:bg-graphite-surface border border-paper-border dark:border-graphite-border"
                  >
                    <div
                      className="h-full rounded-full bg-pigment-green transition-[width] duration-300"
                      style={{ width: `${profile.levelProgress.pct}%` }}
                    />
                  </div>
                </div>
              </section>

              {/* 4-Stat Summary Grid */}
              <section
                data-testid="profile-stats-grid"
                aria-label="Player summary statistics"
                className="grid grid-cols-2 sm:grid-cols-4 gap-3"
              >
                <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-paper-muted dark:text-graphite-muted">
                    <Gamepad2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Games Played</span>
                  </div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-paper-ink dark:text-graphite-ink">
                    {profile.totalGames}
                  </div>
                  <div className="text-[11px] text-paper-muted dark:text-graphite-muted">
                    Across {profile.gameBests.length} {profile.gameBests.length === 1 ? 'title' : 'titles'}
                  </div>
                </div>

                <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-paper-muted dark:text-graphite-muted">
                    <Award className="h-3.5 w-3.5 text-pigment-green" aria-hidden="true" />
                    <span>Wins / Losses</span>
                  </div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-paper-ink dark:text-graphite-ink">
                    {profile.totalWins} / {profile.totalLosses}
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-paper-muted dark:text-graphite-muted">
                    {profile.winRate}% win rate
                  </div>
                </div>

                <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-paper-muted dark:text-graphite-muted">
                    <Flame className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                    <span>Daily Streak</span>
                  </div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-paper-ink dark:text-graphite-ink">
                    {profile.dailyStreak}d
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-paper-muted dark:text-graphite-muted">
                    Best Streak {profile.bestDailyStreak}d
                  </div>
                </div>

                <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-paper-muted dark:text-graphite-muted">
                    <Zap className="h-3.5 w-3.5 text-pigment-green" aria-hidden="true" />
                    <span>Total Break XP</span>
                  </div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-paper-ink dark:text-graphite-ink">
                    {profile.xp}
                  </div>
                  <div className="text-[11px] text-paper-muted dark:text-graphite-muted">
                    {profile.tierTitle} tier
                  </div>
                </div>
              </section>

              {/* What they've been cooking: Game Bests + Recent Runs */}
              <section
                data-testid="profile-cooking-section"
                aria-labelledby="profile-cooking-heading"
                className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-5 space-y-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ChefHat className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                    <h2
                      id="profile-cooking-heading"
                      className="font-display text-lg font-medium text-paper-ink dark:text-graphite-ink"
                    >
                      What they&apos;ve been cooking
                    </h2>
                  </div>
                  <a
                    href="/"
                    className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    Play Games
                  </a>
                </div>

                <div data-testid="profile-game-bests" className="space-y-2.5">
                  <h3 className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                    Game Personal Bests
                  </h3>
                  {profile.gameBests.length === 0 ? (
                    <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-4 text-xs text-paper-muted dark:text-graphite-muted">
                      No recorded game bests yet. Finish a quick round on any Gaming Hub title to add it here.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {profile.gameBests.map((item) => (
                        <a
                          key={item.gameId}
                          href={item.href}
                          className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3.5 flex flex-col justify-between gap-2 hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-medium text-paper-ink dark:text-graphite-ink truncate">
                              {item.gameName}
                            </span>
                            {item.is3D && (
                              <span className="rounded-full bg-[var(--accent-primary)]/15 px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--accent-primary)] shrink-0">
                                3D
                              </span>
                            )}
                          </div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono text-base font-semibold tabular-nums text-[var(--accent-primary)]">
                              {item.label}
                            </span>
                            {typeof item.gamesPlayed === 'number' && (
                              <span className="font-mono text-[11px] tabular-nums text-paper-muted dark:text-graphite-muted">
                                {item.gamesPlayed} {item.gamesPlayed === 1 ? 'run' : 'runs'}
                              </span>
                            )}
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <div data-testid="profile-recent-runs" className="space-y-2.5 pt-2 border-t border-paper-border dark:border-graphite-border">
                  <h3 className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                    Recent Runs
                  </h3>
                  {profile.recentActivity.length === 0 ? (
                    <p className="text-xs text-paper-muted dark:text-graphite-muted">
                      Recent run history appears here as games are completed while signed in.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {profile.recentActivity.slice(0, 10).map((run, idx) => (
                        <li
                          key={`${run.gameId}-${run.at || idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <a
                              href={run.href}
                              className="font-medium text-paper-ink dark:text-graphite-ink hover:underline truncate"
                            >
                              {run.gameName}
                            </a>
                            <span
                              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                                run.won === false
                                  ? 'bg-pigment-red/10 text-pigment-red'
                                  : 'bg-pigment-green/10 text-pigment-green'
                              }`}
                            >
                              {run.won === false ? 'Loss' : 'Win'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 font-mono tabular-nums">
                            <span className="font-medium text-paper-ink dark:text-graphite-ink">
                              {run.label || run.score}
                            </span>
                            {typeof run.xpEarned === 'number' && run.xpEarned > 0 && (
                              <span className="text-pigment-green">+{run.xpEarned} XP</span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </>
          )
        )}
      </div>
    </AppShell>
  );
}
