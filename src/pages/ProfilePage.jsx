import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Clock,
  Compass,
  Copy,
  Crown,
  Flame,
  Gamepad2,
  Layers,
  Lock,
  LogIn,
  Medal,
  RefreshCw,
  Shield,
  Star,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import {
  PlayerAvatar,
  derivePlayerInitials,
  resolveUserAvatarUrl,
  sanitizeAvatarUrl,
} from '../components/PlayerAvatar.jsx';
import { ProfilePageSkeleton } from '../components/Skeletons.jsx';
import { STUDY_BREAK_GAMES, getGameById } from '../config/gamesCatalog.js';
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

function resolveUserDisplayName(user) {
  if (!user) return 'Two Minutes Break Player';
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
  return 'Two Minutes Break Player';
}

export function formatJoinedMonth(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return '';
  const ts = Date.parse(isoStr);
  if (!Number.isFinite(ts)) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(ts));
}

export function formatMatchTimestamp(isoStr, nowMs = Date.now()) {
  if (!isoStr || typeof isoStr !== 'string') return '';
  const ts = Date.parse(isoStr);
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 86400 * 7) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(ts));
}

function resolveCatalogGame(gameId) {
  if (!gameId || typeof gameId !== 'string') return null;
  return (
    getGameById(gameId) ||
    STUDY_BREAK_GAMES.find((game) => gameId.startsWith(`${game.id}-`)) ||
    null
  );
}

function countDistinctCatalogGames(gameBests = []) {
  if (!Array.isArray(gameBests) || gameBests.length === 0) return 0;
  const ids = new Set();
  for (const item of gameBests) {
    const meta = resolveCatalogGame(item?.gameId);
    ids.add(meta ? meta.id : String(item?.gameId || ''));
  }
  ids.delete('');
  return Math.min(STUDY_BREAK_GAMES.length, ids.size);
}

export function computeProfileAchievements(profile) {
  const totalWins = Math.max(0, Number(profile?.totalWins) || 0);
  const totalGames = Math.max(0, Number(profile?.totalGames) || 0);
  const distinctTitles = countDistinctCatalogGames(profile?.gameBests);
  const bestStreak = Math.max(
    Number(profile?.bestDailyStreak) || 0,
    Number(profile?.dailyStreak) || 0
  );
  const level = Math.max(1, Number(profile?.level) || 1);
  const globalRank = typeof profile?.globalRank === 'number' ? profile.globalRank : null;
  const inTopTen = globalRank !== null && globalRank >= 1 && globalRank <= 10;

  return [
    {
      id: 'first-win',
      title: 'First Win',
      description: 'Win your first completed game',
      icon: Trophy,
      unlocked: totalWins >= 1,
      progressLabel: `${Math.min(1, totalWins)} / 1 win`,
    },
    {
      id: 'explorer',
      title: 'Arcade Explorer',
      description: 'Set personal bests in 3 games',
      icon: Compass,
      unlocked: distinctTitles >= 3,
      progressLabel: `${Math.min(3, distinctTitles)} / 3 games`,
    },
    {
      id: 'streak-keeper',
      title: 'Streak Keeper',
      description: 'Reach a 3-day daily streak',
      icon: Flame,
      unlocked: bestStreak >= 3,
      progressLabel: `${Math.min(3, bestStreak)} / 3 days`,
    },
    {
      id: 'all-rounder',
      title: 'All-Rounder',
      description: 'Compete across 8 Two Minutes Break games',
      icon: Layers,
      unlocked: distinctTitles >= 8,
      progressLabel: `${Math.min(8, distinctTitles)} / 8 games`,
    },
    {
      id: 'veteran',
      title: 'Veteran',
      description: 'Complete 25 matches across any games',
      icon: Shield,
      unlocked: totalGames >= 25,
      progressLabel: `${Math.min(25, totalGames)} / 25 matches`,
    },
    {
      id: 'top-contender',
      title: 'Top Contender',
      description: 'Reach Level 10 or Global Top 10',
      icon: Crown,
      unlocked: level >= 10 || inTopTen,
      progressLabel: inTopTen ? `Rank #${globalRank}` : `Lv ${Math.min(10, level)} / 10`,
    },
  ];
}

function pickFavoriteGame(gameBests = []) {
  if (!Array.isArray(gameBests) || gameBests.length === 0) return null;
  return [...gameBests].sort((a, b) => {
    const gpDiff = (Number(b.gamesPlayed) || 0) - (Number(a.gamesPlayed) || 0);
    if (gpDiff !== 0) return gpDiff;
    const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
    const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
    return tb - ta;
  })[0];
}

function buildLocalGameBests(bestScores = {}) {
  return Object.entries(bestScores || {})
    .map(([gameId, entry]) => {
      const meta = resolveCatalogGame(gameId);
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

function normalizeServerProfile(
  raw,
  fallbackName = 'Two Minutes Break Player',
  fallbackAvatarUrl = null
) {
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
        const meta = resolveCatalogGame(item.gameId);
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
        const meta = resolveCatalogGame(item.gameId);
        return {
          ...item,
          gameName: item.gameName || meta?.title || item.gameId,
          href: item.href || meta?.href || '/',
          playedAt: item.playedAt || item.at || '',
        };
      })
    : [];

  const displayName = data.displayName || fallbackName;
  const resolvedLevelProgress = data.levelProgress || levelInfo;

  return {
    userId: data.userId || '',
    displayName,
    initials: data.initials || derivePlayerInitials(displayName),
    avatarColor: data.avatarColor || '#2D6A4F',
    avatarUrl:
      sanitizeAvatarUrl(data.avatarUrl) || sanitizeAvatarUrl(fallbackAvatarUrl),
    xp,
    level,
    tierTitle: data.tierTitle || getLevelTierTitle(level),
    levelProgress: resolvedLevelProgress,
    xpToNextLevel: Math.max(
      0,
      (Number(resolvedLevelProgress.nextLevelXp) || 150) -
        (Number(resolvedLevelProgress.currentLevelXp) || 0)
    ),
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
    createdAt: data.createdAt || '',
    isCurrentUser: Boolean(data.isCurrentUser),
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
    avatarUrl: null,
    xp,
    level: levelInfo.level,
    tierTitle: getLevelTierTitle(levelInfo.level),
    levelProgress: levelInfo,
    xpToNextLevel: Math.max(0, levelInfo.nextLevelXp - levelInfo.currentLevelXp),
    globalRank: null,
    totalPlayers: 0,
    totalGames,
    totalWins,
    totalLosses,
    winRate,
    dailyStreak,
    bestDailyStreak: dailyStreak,
    createdAt: '',
    isCurrentUser: false,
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
  const [activeTab, setActiveTab] = useState('overview');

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
    try {
      const data = await getPublicProfile(targetUserId);
      setServerProfile(normalizeServerProfile(data));
    } catch (err) {
      setError(err);
      setServerProfile(null);
    } finally {
      setLoading(false);
    }
  }, [targetUserId, auth.loading, auth.isAuthenticated]);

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
    const fallbackAvatar = resolveUserAvatarUrl(auth.user);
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
      setServerProfile(normalizeServerProfile(data, fallbackName, fallbackAvatar));
    } catch {
      // Graceful fallback to local progress when API is unreachable
      setServerProfile({
        ...buildGuestProfile(local),
        userId: auth.user?.id || auth.user?._id || '',
        displayName: fallbackName,
        initials: derivePlayerInitials(fallbackName),
        avatarUrl: fallbackAvatar,
        isCurrentUser: true,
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

  const achievements = useMemo(
    () => (profile ? computeProfileAchievements(profile) : []),
    [profile]
  );
  const unlockedAchievementCount = useMemo(
    () => achievements.filter((item) => item.unlocked).length,
    [achievements]
  );
  const favoriteGame = useMemo(
    () => pickFavoriteGame(profile?.gameBests || []),
    [profile]
  );
  const joinedMonth = useMemo(
    () => formatJoinedMonth(profile?.createdAt),
    [profile]
  );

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
  const isPublicAuthRequired =
    isPublicMode &&
    !auth.loading &&
    (!auth.isAuthenticated || error?.status === 401);
  const totalCatalogGames = STUDY_BREAK_GAMES.length;
  const catalogGamesPlayed = useMemo(
    () => countDistinctCatalogGames(profile?.gameBests || []),
    [profile]
  );
  const profileViewedKeyRef = useRef('');

  useEffect(() => {
    if (
      loading ||
      !profile ||
      isPublicAuthRequired ||
      (error && isPublicMode) ||
      (!isPublicMode && auth.loading)
    ) {
      return;
    }
    const viewType = isPublicMode ? 'public' : auth.isAuthenticated ? 'own' : 'guest';
    const viewKey = `${viewType}:${targetUserId || 'self'}`;
    if (profileViewedKeyRef.current === viewKey) return;
    profileViewedKeyRef.current = viewKey;
    trackUsageAction('profile_viewed', {
      view_type: viewType,
      level: profile.level || 1,
      achievements_unlocked: unlockedAchievementCount,
    });
  }, [
    auth.isAuthenticated,
    auth.loading,
    error,
    isPublicMode,
    loading,
    profile,
    targetUserId,
    unlockedAchievementCount,
  ]);

  return (
    <AppShell
      routeKey="profile"
      contentGroup="gaming_hub_profile"
      showVaultRail={false}
      auth={auth}
    >
      <div className="space-y-5">
        {loading || (isPublicMode && auth.loading) ? (
          <ProfilePageSkeleton />
        ) : isPublicAuthRequired ? (
          <section
            data-testid="profile-auth-required"
            className="gh-card p-6 text-center space-y-3.5"
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="font-display text-xl font-bold text-paper-ink dark:text-graphite-ink">
                Sign in to view player profiles
              </h1>
              <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted max-w-md mx-auto">
                Player profiles, avatars, and match histories are restricted to signed-in Two Minutes Break members.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                data-testid="profile-public-signin-btn"
                onClick={() => {
                  trackUsageAction('profile_public_signin_clicked');
                  auth?.signIn?.();
                }}
                className="gh-btn-primary min-h-[38px] px-4 py-2 text-xs"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </button>
              <a
                href="/leaderboard/"
                className="gh-btn-secondary min-h-[38px] px-4 py-2 text-xs"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span>Global Leaderboard</span>
              </a>
              <a
                href="/"
                className="gh-btn-secondary min-h-[38px] px-4 py-2 text-xs"
              >
                Browse Games
              </a>
            </div>
          </section>
        ) : error && isPublicMode ? (
          <section
            data-testid="profile-error"
            className="gh-card p-6 text-center space-y-3"
          >
            <h1 className="font-display text-xl font-bold text-paper-ink dark:text-graphite-ink">
              {error?.status === 404 ? 'Player profile not found' : 'Unable to load player profile'}
            </h1>
            <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted max-w-md mx-auto">
              {error?.status === 404
                ? 'This Two Minutes Break profile is unavailable or has not synced any games yet.'
                : error?.message || 'Please check your connection and try again.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {error?.status !== 404 && (
                <button
                  type="button"
                  data-testid="profile-retry-btn"
                  onClick={loadPublic}
                  className="gh-btn-secondary min-h-[38px] px-4 py-2 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
              <a
                href="/leaderboard/"
                className="gh-btn-primary min-h-[38px] px-4 py-2 text-xs"
              >
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Global Leaderboard</span>
              </a>
              <a
                href="/"
                className="gh-btn-secondary min-h-[38px] px-4 py-2 text-xs"
              >
                Browse Games
              </a>
            </div>
          </section>
        ) : isGuestView ? (
          <section
            data-testid="profile-guest-onboarding"
            className="gh-card relative overflow-hidden p-6 sm:p-8 max-w-2xl mx-auto text-center space-y-6"
          >
            {/* Friendly Cloud + Arcade Gamepad SVG */}
            <div className="relative mx-auto flex h-24 w-44 items-center justify-center">
              <svg viewBox="0 0 180 104" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="h-24 w-44 select-none">
                <path d="M22 76C14 76 8 70 8 62C8 54 14 48 22 48C25 36 36 28 49 28C57 28 64 31 69 36C75 24 88 16 102 16C121 16 136 30 138 48C148 48 156 56 156 66C156 76 148 84 138 84H22V76Z" fill="#DDF3FC" />
                <path d="M36 20L38 25L43 27L38 29L36 34L34 29L29 27L34 25L36 20Z" fill="#FFC943" />
                <path d="M148 24L150 28L154 30L150 32L148 36L146 32L142 30L146 28L148 24Z" fill="#FFA94D" />
                <g transform="rotate(-8 90 58)">
                  <path d="M52 44C52 36.268 58.268 30 66 30H114C121.732 30 128 36.268 128 44L133 70C134.5 78.2 128.2 86 119.8 86C114.6 86 109.8 83 107.4 78.4L104 72H76L72.6 78.4C70.2 83 65.4 86 60.2 86C51.8 86 45.5 78.2 47 70L52 44Z" fill="#FFFFFF" stroke="#182B49" strokeWidth="4" strokeLinejoin="round" />
                  <path d="M54 71C55.4 76.5 59.5 80 64 80H69L73 72H107L111 80H116C120.5 80 124.6 76.5 126 71" stroke="#CBEAF9" strokeWidth="4" strokeLinecap="round" />
                  <rect x="61" y="50" width="18" height="6.5" rx="2.5" fill="#FFC943" stroke="#182B49" strokeWidth="2.2" />
                  <rect x="66.7" y="44.3" width="6.5" height="18" rx="2.5" fill="#FFC943" stroke="#182B49" strokeWidth="2.2" />
                  <rect x="67.5" y="51" width="5" height="4.5" fill="#FFC943" />
                  <circle cx="111" cy="46.5" r="3.6" fill="#72C9EC" stroke="#182B49" strokeWidth="2" />
                  <circle cx="119" cy="53.5" r="3.6" fill="#182B49" />
                  <circle cx="111" cy="60.5" r="3.6" fill="#A9DCC4" stroke="#182B49" strokeWidth="2" />
                  <circle cx="103" cy="53.5" r="3.6" fill="#FFC943" stroke="#182B49" strokeWidth="2" />
                </g>
              </svg>
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-paper-ink dark:text-graphite-ink leading-tight">
                Your gaming journey starts here.
              </h1>
              <p className="text-sm text-paper-muted dark:text-graphite-muted max-w-md mx-auto">
                Create an account to save your scores, earn XP, unlock achievements and compete with other players.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              {[
                { icon: Trophy, title: 'Climb leaderboards', desc: 'See how you rank globally.', iconBg: 'bg-[#FFF3C4] text-[#B7791F] dark:bg-[#FFC943]/20 dark:text-[#FFE066]' },
                { icon: Zap, title: 'Earn XP and level up', desc: 'Unlock higher arcade levels.', iconBg: 'bg-[#E5F6EE] text-[#186A4B] dark:bg-[#A9DCC4]/20 dark:text-[#A9DCC4]' },
                { icon: Medal, title: 'Unlock achievements', desc: 'Complete goals and earn badges.', iconBg: 'bg-[#FCEEE6] text-[#B45309] dark:bg-[#F59E0B]/20 dark:text-[#FCD34D]' },
                { icon: Target, title: 'Track your progress', desc: 'Keep personal bests and streaks.', iconBg: 'bg-[#E7F6FD] text-[#0E7490] dark:bg-[#72C9EC]/20 dark:text-[#72C9EC]' },
              ].map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div
                    key={benefit.title}
                    className="gh-card flex items-start gap-3 rounded-2xl p-3.5"
                  >
                    <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${benefit.iconBg}`}>
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-paper-ink dark:text-graphite-ink">
                        {benefit.title}
                      </div>
                      <div className="text-xs text-paper-muted dark:text-graphite-muted">
                        {benefit.desc}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="relative z-10 space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  data-testid="profile-guest-signin-btn"
                  onClick={() => {
                    trackUsageAction('profile_guest_signin_clicked');
                    auth?.signIn?.();
                  }}
                  className="gh-btn-primary min-h-[46px] px-7 py-2.5 text-sm sm:text-base"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Sign In / Create Account</span>
                </button>
                <a
                  href="/"
                  className="gh-btn-secondary min-h-[44px] px-5 py-2.5 text-xs"
                >
                  Browse Games
                </a>
              </div>
              <p className="text-xs text-paper-muted dark:text-graphite-muted">
                You can keep playing without an account.
                {profile && profile.totalGames > 0 && (
                  <> Signing in will sync {profile.totalGames} local game{profile.totalGames === 1 ? '' : 's'} from this browser.</>
                )}
              </p>
            </div>

            {/* Subtle sunny hills + trophy footer vignette */}
            <svg viewBox="0 0 640 72" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="pointer-events-none -mx-6 -mb-6 sm:-mx-8 sm:-mb-8 mt-2 block w-[calc(100%+3rem)] sm:w-[calc(100%+4rem)] h-14 sm:h-16 select-none opacity-90 dark:opacity-25">
              <path d="M0 44C110 18 220 26 320 42C430 58 540 20 640 38V72H0V44Z" fill="#DDF3E4" />
              <path d="M0 54C130 34 260 62 390 42C500 26 575 46 640 50V72H0V54Z" fill="#BDE7CE" />
              <circle cx="320" cy="40" r="18" fill="#FFF3C4" />
              <path d="M312 31H328V39C328 43.4 324.4 47 320 47C315.6 47 312 43.4 312 39V31Z" fill="#FFC943" stroke="#D99B16" strokeWidth="1.5" />
              <rect x="317" y="47" width="6" height="5" fill="#D99B16" />
              <rect x="313" y="51" width="14" height="3.5" rx="1.75" fill="#B7791F" />
            </svg>
          </section>
        ) : (
          profile && (
            <>
              {/* 1. Player Hero Card + Level Progression */}
              <section
                data-testid="profile-hero"
                className="gh-card relative overflow-hidden p-5 sm:p-6 space-y-5"
              >
                {/* Decorative cloud + gamepad accent (desktop/tablet right) */}
                <svg viewBox="0 0 220 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="hidden sm:block pointer-events-none select-none absolute right-24 top-2 h-20 w-44 opacity-50 dark:opacity-15">
                  <path d="M18 70C10 70 4 64 4 56C4 48 10 42 18 42C22 30 34 22 48 22C62 22 74 30 78 42H144C152 24 170 16 188 22C202 26 212 38 214 52C218 54 220 58 220 62C220 68 215 72 209 72H18V70Z" fill="#CBEAF9" />
                  <g transform="rotate(-10 112 52)">
                    <path d="M84 40C84 34 89 29 95 29H129C135 29 140 34 140 40L143 59C144 65 139.5 70 133.5 70C130 70 126.5 68 125 65L122 60H102L99 65C97.5 68 94 70 90.5 70C84.5 70 80 65 81 59L84 40Z" fill="#FFFFFF" stroke="#182B49" strokeWidth="3" strokeLinejoin="round" />
                    <rect x="92" y="45" width="12" height="4.5" rx="1.5" fill="#FFC943" />
                    <rect x="95.75" y="41.25" width="4.5" height="12" rx="1.5" fill="#FFC943" />
                    <circle cx="127" cy="43" r="2.6" fill="#72C9EC" />
                    <circle cx="132" cy="48" r="2.6" fill="#182B49" />
                    <circle cx="127" cy="53" r="2.6" fill="#A9DCC4" />
                    <circle cx="122" cy="48" r="2.6" fill="#FFC943" />
                  </g>
                </svg>

                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="relative shrink-0 pb-2">
                      <PlayerAvatar
                        testId="profile-avatar"
                        src={profile.avatarUrl}
                        name={profile.displayName}
                        initials={profile.initials}
                        avatarColor={profile.avatarColor}
                        sizeClass="h-16 w-16 sm:h-20 sm:w-20 text-lg sm:text-xl"
                        ringClass="ring-[3px] ring-[#FFC943] ring-offset-2 ring-offset-paper-card dark:ring-offset-graphite-card"
                      />
                      <span
                        data-testid="profile-level-badge"
                        className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full bg-[#163A34] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#FFE066] dark:bg-[#FFC943] dark:text-[#182B49] shadow-sm whitespace-nowrap"
                      >
                        <Zap className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                        <span>Lv {profile.level}</span>
                      </span>
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight truncate text-paper-ink dark:text-graphite-ink">
                          {profile.displayName}
                        </h1>
                        {((!isPublicMode && auth.isAuthenticated) || profile.isCurrentUser) && (
                          <span className="inline-flex items-center rounded-md bg-[#FFC943]/25 px-2 py-0.5 text-[11px] font-bold text-[#182B49] dark:text-[#FFE066]">
                            You
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          data-testid="profile-tier-badge"
                          className="inline-flex items-center gap-1 rounded-full bg-paper-surface dark:bg-graphite-surface border border-paper-border dark:border-graphite-border px-2.5 py-0.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink"
                        >
                          <Shield className="h-3 w-3 shrink-0 text-[#2D6A4F] dark:text-[#A9DCC4]" aria-hidden="true" />
                          <span>{profile.tierTitle}</span>
                        </span>

                        {profile.globalRank !== null && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5A91A]/50 bg-[#FFF3C4] dark:bg-[#FFC943]/20 px-2.5 py-0.5 font-mono text-xs font-bold text-[#744210] dark:text-[#FFE066]">
                            <Trophy className="h-3 w-3 shrink-0 text-[#D99B16] dark:text-[#FFC943]" aria-hidden="true" />
                            <span>Global Rank #{profile.globalRank}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-paper-muted dark:text-graphite-muted">
                        {joinedMonth ? (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>Joined {joinedMonth}</span>
                          </span>
                        ) : isGuestView ? (
                          <span>Local browser profile</span>
                        ) : null}

                        {favoriteGame && (
                          <a
                            href={favoriteGame.href}
                            data-testid="profile-favorite-game"
                            className="inline-flex items-center gap-1 hover:text-paper-ink dark:hover:text-graphite-ink transition-colors"
                          >
                            <Star className="h-3 w-3 shrink-0 text-amber-500" aria-hidden="true" />
                            <span>Top game: {favoriteGame.gameName}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    <a
                      href="/leaderboard/"
                      data-testid="profile-global-rank-link"
                      className="gh-btn-secondary min-h-[38px] px-3.5 py-1.5 text-xs font-bold"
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
                      className="gh-btn-secondary min-h-[38px] px-3.5 py-1.5 text-xs font-bold"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-pigment-green" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{copied ? 'Link Copied' : 'Share Profile'}</span>
                    </button>
                  </div>
                </div>

                {/* Golden Level & XP Progression Bar */}
                <div className="rounded-2xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/75 dark:bg-graphite-surface/75 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-display text-sm font-bold text-paper-ink dark:text-graphite-ink">
                      Level {profile.level} Progress
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
                        <span className="font-bold text-paper-ink dark:text-graphite-ink">
                          {profile.levelProgress.currentLevelXp} / {profile.levelProgress.nextLevelXp} XP
                        </span>
                        {' · '}
                        {profile.xpToNextLevel} XP to Lv {profile.level + 1}
                      </span>
                      <span className="hidden sm:inline-flex items-center rounded-full border border-[#E5A91A]/40 bg-[#FFF3C4] dark:bg-[#FFC943]/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#744210] dark:text-[#FFE066]">
                        Level {profile.level + 1}
                      </span>
                    </div>
                  </div>
                  <progress
                    aria-label="Level XP progress"
                    value={profile.levelProgress.currentLevelXp}
                    max={profile.levelProgress.nextLevelXp}
                    className="gh-xp-progress block h-3 w-full"
                  />
                </div>
              </section>

              {/* 2. 5-Card Career Overview Stats Strip */}
              <section
                data-testid="profile-stats-grid"
                aria-label="Career statistics"
                className="grid grid-cols-2 sm:grid-cols-5 gap-3"
              >
                <div className="gh-card p-3 flex flex-col justify-between gap-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#E5F6EE] text-[#186A4B] dark:bg-[#A9DCC4]/20 dark:text-[#A9DCC4]">
                      <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>Matches</span>
                  </div>
                  <div className="font-display text-2xl font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                    {profile.totalGames}
                  </div>
                  <div className="text-[11px] leading-tight text-paper-muted dark:text-graphite-muted">
                    {catalogGamesPlayed} of {totalCatalogGames} games played
                  </div>
                </div>

                <div className="gh-card p-3 flex flex-col justify-between gap-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFF3C4] text-[#B7791F] dark:bg-[#FFC943]/20 dark:text-[#FFE066]">
                      <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>Wins</span>
                  </div>
                  <div className="font-display text-2xl font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                    {profile.totalWins}
                  </div>
                  <div className="font-mono text-[10px] leading-tight tabular-nums text-paper-muted dark:text-graphite-muted">
                    {profile.totalWins}W – {profile.totalLosses}L record
                  </div>
                </div>

                <div className="gh-card p-3 flex flex-col justify-between gap-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#F0EBFC] text-[#6D28D9] dark:bg-[#8B5CF6]/20 dark:text-[#C4B5FD]">
                      <Target className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>Win Rate</span>
                  </div>
                  <div className="font-display text-2xl font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                    {profile.winRate}%
                  </div>
                  <div className="font-mono text-[10px] leading-tight tabular-nums text-paper-muted dark:text-graphite-muted">
                    {profile.xp} total Break XP
                  </div>
                </div>

                <div className="gh-card p-3 flex flex-col justify-between gap-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FCEEE6] text-[#C2410C] dark:bg-[#F97316]/20 dark:text-[#FDBA74]">
                      <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>Streak</span>
                  </div>
                  <div className="font-display text-2xl font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                    {profile.dailyStreak}d
                  </div>
                  <div className="text-[11px] leading-tight text-paper-muted dark:text-graphite-muted">
                    Daily streak
                  </div>
                </div>

                <div className="gh-card col-span-2 sm:col-span-1 p-3 flex flex-col justify-between gap-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFF3C4] text-[#D97706] dark:bg-[#FFC943]/20 dark:text-[#FCD34D]">
                      <Star className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>Best</span>
                  </div>
                  <div className="font-display text-2xl font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                    {profile.bestDailyStreak}d
                  </div>
                  <div className="font-mono text-[10px] leading-tight tabular-nums text-paper-muted dark:text-graphite-muted">
                    Best streak {profile.bestDailyStreak}d
                  </div>
                </div>
              </section>

              {/* Section Filter Tabs */}
              <div
                data-testid="profile-section-tabs"
                role="tablist"
                aria-label="Profile sections"
                className="gh-hub-tablist flex items-center gap-2 overflow-x-auto pb-0.5"
              >
                {[
                  { key: 'overview', label: 'Overview' },
                  { key: 'achievements', label: 'Achievements' },
                  { key: 'bests', label: 'Personal Bests' },
                  { key: 'history', label: 'Match History' },
                ].map((tab) => {
                  const selected = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      data-testid={`profile-tab-${tab.key}`}
                      onClick={() => setActiveTab(tab.key)}
                      className={`flex-none px-4 py-1.5 text-xs sm:text-sm transition-colors ${
                        selected ? 'gh-pill-active' : 'gh-pill-idle'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* 3. Achievements + Your Tier Spotlight */}
              {(activeTab === 'overview' || activeTab === 'achievements') && (
                <div className="space-y-4">
                  {activeTab === 'overview' && (
                    <aside className="gh-card gh-tint-yellow px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFC943] text-[#182B49] shadow-[0_4px_12px_rgba(245,174,15,0.28)]">
                          <Crown className="h-6 w-6" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#975A16] dark:text-[#FFE066]">
                            Your Tier
                          </div>
                          <div className="font-display text-xl sm:text-2xl font-bold text-[#182B49] dark:text-[#F8FAFC] leading-tight">
                            {profile.tierTitle}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs font-semibold text-[#6B5B2E] dark:text-[#CBD5E1] font-mono tabular-nums">
                        Lv {profile.level} · {profile.xp} Break XP
                        {profile.globalRank !== null ? ` · Rank #${profile.globalRank}` : ''}
                      </p>
                    </aside>
                  )}

                  <section
                    data-testid="profile-achievements-section"
                    aria-labelledby="profile-achievements-heading"
                    className="gh-card p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Medal className="h-4 w-4 text-amber-500" aria-hidden="true" />
                        <h2
                          id="profile-achievements-heading"
                          className="font-display text-lg font-bold text-paper-ink dark:text-graphite-ink"
                        >
                          Achievements
                        </h2>
                      </div>
                      <span
                        data-testid="profile-achievements-count"
                        className="rounded-full border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-paper-muted dark:text-graphite-muted"
                      >
                        {unlockedAchievementCount} / {achievements.length} unlocked
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {achievements.map((badge) => {
                        const BadgeIcon = badge.icon;
                        return (
                          <div
                            key={badge.id}
                            data-testid={`profile-badge-${badge.id}`}
                            data-unlocked={badge.unlocked ? 'true' : 'false'}
                            className={`rounded-2xl border p-3.5 flex items-start gap-3 transition-colors ${
                              badge.unlocked
                                ? 'border-[#F6DF9F] dark:border-[#FFC943]/35 bg-[#FFFBEB] dark:bg-[#FFC943]/10'
                                : 'border-paper-border dark:border-graphite-border bg-paper-surface/60 dark:bg-graphite-surface/60 opacity-75'
                            }`}
                          >
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                badge.unlocked
                                  ? 'bg-[#FFE680] text-[#744210] dark:bg-[#FFC943]/25 dark:text-[#FFE066]'
                                  : 'bg-paper-border/60 dark:bg-graphite-border/60 text-paper-muted dark:text-graphite-muted'
                              }`}
                            >
                              {badge.unlocked ? (
                                <BadgeIcon className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span className="font-display text-sm font-bold text-paper-ink dark:text-graphite-ink">
                                  {badge.title}
                                </span>
                                <span
                                  className={`shrink-0 font-mono text-[10px] font-semibold tabular-nums ${
                                    badge.unlocked
                                      ? 'text-[#186A4B] dark:text-[#A9DCC4]'
                                      : 'text-paper-muted dark:text-graphite-muted'
                                  }`}
                                >
                                  {badge.unlocked ? 'Unlocked' : badge.progressLabel}
                                </span>
                              </div>
                              <p className="text-xs text-paper-muted dark:text-graphite-muted leading-snug">
                                {badge.description}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              )}

              {/* 4 & 5. Personal Bests + Match History (2-col split on Overview) */}
              {(activeTab === 'overview' || activeTab === 'bests' || activeTab === 'history') && (
                <div className={activeTab === 'overview' ? 'grid grid-cols-1 lg:grid-cols-2 gap-4 items-start' : ''}>
                  {(activeTab === 'overview' || activeTab === 'bests') && (
                    <section
                      data-testid="profile-game-bests"
                      aria-labelledby="profile-bests-heading"
                      className="gh-card p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Trophy className="h-4 w-4 text-amber-500" aria-hidden="true" />
                          <h2
                            id="profile-bests-heading"
                            className="font-display text-lg font-bold text-paper-ink dark:text-graphite-ink"
                          >
                            Personal Bests
                          </h2>
                          <span className="font-mono text-xs tabular-nums text-paper-muted dark:text-graphite-muted">
                            ({profile.gameBests.length} {profile.gameBests.length === 1 ? 'record' : 'records'})
                          </span>
                        </div>
                        <a
                          href="/"
                          className="text-xs font-bold text-[#2563EB] dark:text-[#72C9EC] hover:underline"
                        >
                          Browse Games
                        </a>
                      </div>

                      {profile.gameBests.length === 0 ? (
                        <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-4 text-xs text-paper-muted dark:text-graphite-muted">
                          No personal bests recorded yet. Complete a match in any Two Minutes Break game to post your first record.
                        </div>
                      ) : (
                        <div className={activeTab === 'overview' ? 'space-y-2' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'}>
                          {profile.gameBests.map((item) => {
                            const gameMeta = getGameById(item.gameId);
                            const isFavorite =
                              favoriteGame?.gameId === item.gameId &&
                              (Number(item.gamesPlayed) || 0) >= 2;
                            return (
                              <a
                                key={item.gameId}
                                href={item.href}
                                className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface/65 dark:bg-graphite-surface/65 p-3 flex items-center justify-between gap-3 hover:border-[#E5A91A] transition-colors"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  {gameMeta?.iconSrc ? (
                                    <span className="gh-app-squircle h-9 w-9 shrink-0 rounded-xl block">
                                      <img
                                        src={gameMeta.iconSrc}
                                        alt=""
                                        width="36"
                                        height="36"
                                        loading="lazy"
                                        className="block h-full w-full object-cover"
                                      />
                                    </span>
                                  ) : (
                                    <span
                                      className="h-3 w-3 rounded-full shrink-0"
                                      style={{ backgroundColor: item.accent || '#2D6A4F' }}
                                      aria-hidden="true"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <span className="font-display text-sm font-bold text-paper-ink dark:text-graphite-ink truncate">
                                        {item.gameName}
                                      </span>
                                      {isFavorite && (
                                        <span className="hidden sm:inline rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300 shrink-0">
                                          Most Played
                                        </span>
                                      )}
                                      {item.is3D && (
                                        <span className="rounded-full bg-[var(--gh-surface)] border border-[var(--gh-border)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-paper-muted dark:text-graphite-muted shrink-0">
                                          3D
                                        </span>
                                      )}
                                    </div>
                                    {typeof item.gamesPlayed === 'number' && (
                                      <span className="font-mono text-[11px] tabular-nums text-paper-muted dark:text-graphite-muted">
                                        {item.gamesPlayed} {item.gamesPlayed === 1 ? 'match' : 'matches'}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <span className="font-mono text-sm sm:text-base font-bold tabular-nums text-paper-ink dark:text-graphite-ink shrink-0">
                                  {item.label}
                                </span>
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  )}

                  {(activeTab === 'overview' || activeTab === 'history') && (
                    <section
                      data-testid="profile-recent-runs"
                      aria-labelledby="profile-history-heading"
                      className="gh-card p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-paper-muted dark:text-graphite-muted" aria-hidden="true" />
                          <h2
                            id="profile-history-heading"
                            className="font-display text-lg font-bold text-paper-ink dark:text-graphite-ink"
                          >
                            Match History
                          </h2>
                        </div>
                        {profile.recentActivity.length > 0 && (
                          <span className="font-mono text-xs tabular-nums text-paper-muted dark:text-graphite-muted">
                            Last {Math.min(10, profile.recentActivity.length)}{' '}
                            {profile.recentActivity.length === 1 ? 'match' : 'matches'}
                          </span>
                        )}
                      </div>

                      {profile.recentActivity.length === 0 ? (
                        <p className="text-xs text-paper-muted dark:text-graphite-muted">
                          Completed matches appear here automatically when you play while signed in.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {profile.recentActivity.slice(0, 10).map((run, idx) => {
                            const gameMeta = getGameById(run.gameId);
                            const isLoss = run.won === false;
                            const relTime = formatMatchTimestamp(run.playedAt);
                            return (
                              <li
                                key={`${run.gameId}-${run.playedAt || idx}`}
                                className="flex items-center justify-between gap-3 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface/65 dark:bg-graphite-surface/65 px-3 py-2.5 text-xs"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {gameMeta?.iconSrc && (
                                    <span className="gh-app-squircle h-9 w-9 shrink-0 rounded-xl block">
                                      <img
                                        src={gameMeta.iconSrc}
                                        alt=""
                                        width="36"
                                        height="36"
                                        loading="lazy"
                                        className="block h-full w-full object-cover"
                                      />
                                    </span>
                                  )}
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <a
                                        href={run.href}
                                        className="font-display text-sm font-bold text-paper-ink dark:text-graphite-ink hover:underline truncate"
                                      >
                                        {run.gameName}
                                      </a>
                                      <span
                                        className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                          isLoss
                                            ? 'bg-pigment-red/10 text-pigment-red'
                                            : 'bg-pigment-green/10 text-pigment-green'
                                        }`}
                                      >
                                        {isLoss ? 'Loss' : 'Win'}
                                      </span>
                                    </div>
                                    {relTime && (
                                      <span className="text-[11px] text-paper-muted dark:text-graphite-muted">
                                        {relTime}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <div className="flex flex-col items-end font-mono tabular-nums shrink-0">
                                  <span className="font-bold text-paper-ink dark:text-graphite-ink">
                                    {run.label || run.score}
                                  </span>
                                  {typeof run.xpEarned === 'number' && run.xpEarned > 0 && (
                                    <span className="text-[11px] font-semibold text-pigment-green">+{run.xpEarned} XP</span>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </section>
                  )}
                </div>
              )}
            </>
          )
        )}
      </div>
    </AppShell>
  );
}
