import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Check,
  ChevronDown,
  Download,
  Flame,
  Gamepad2,
  HelpCircle,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Share2,
  Sun,
  Trophy,
  User,
  UserPlus,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { useTheme } from '../hooks/useTheme.js';
import {
  APP_VERSION,
  initAnalytics,
  startGameUsageTracker,
  startSessionMilestones,
  trackEvent,
  trackUsageAction,
} from '../services/analytics.js';
import { configureH5Ads, initH5AdsPlacement } from '../services/h5Ads.js';
import { PERSONAL_PROMOS_ENABLED } from '../services/promos.js';
import {
  getInstallInstructions,
  isRunningAsInstalledPwa,
  shareTwoMinuteBreak,
} from '../services/pwaInstall.js';
import { loadVault } from '../services/rewardsVault.js';
import { isSoundMuted, setSoundMuted } from '../services/sound.js';
import {
  STUDY_BREAK_PROFILE_EVENT,
  getLevelProgress,
  readStudyBreakProfile,
} from '../services/studyBreakProfile.js';
import { ChallengeBanner } from './ChallengeBanner.jsx';
import { GameSwitcherPS5 } from './GameSwitcherPS5.jsx';
import { LivePresencePill } from './LivePresencePill.jsx';
import { OnboardingGuide } from './OnboardingGuide.jsx';
import { PlayerAvatar, resolveUserAvatarUrl } from './PlayerAvatar.jsx';
import { PowerUpVaultModal } from './PowerUpVault.jsx';
import { ProfileDrawer } from './ProfileDrawer.jsx';
import { PromoCard } from './PromoCard.jsx';
import { SoftBlockOverlay } from './SoftBlockOverlay.jsx';
import { StudyBreakLogo } from './StudyBreakLogo.jsx';
import { StudioDrawer } from './StudioDrawer.jsx';

const PRIMARY_NAV_ITEMS = [
  { href: '/', key: 'hub', label: 'Games' },
  { href: '/?category=3d', key: 'hub-3d', label: '3D' },
  { href: '/leaderboard/', key: 'leaderboard', label: 'Leaderboard' },
];

const DRAWER_NAV_ITEMS = [
  { href: '/', key: 'hub', label: 'All Games', icon: Gamepad2 },
  { href: '/leaderboard/', key: 'leaderboard', label: 'Global Leaderboard', icon: Trophy },
  { href: '/how-to-play/', key: 'how-to-play', label: 'How to Play', icon: HelpCircle },
];

const QUICK_SWITCH_GAMES = [
  { href: '/games/cube-runner-3d/', key: 'game-cube-runner-3d', label: 'Prism Rush', tag: '3D', dot: '#00E5FF' },
  { href: '/games/snake-zen/', key: 'game-snake-zen', label: 'Snake Zen', tag: 'Reflex', dot: '#16A34A' },
  { href: '/games/2048/', key: 'game-2048', label: '2048 Chill', tag: 'Puzzle', dot: '#F59E0B' },
  { href: '/games/stack-tower-3d/', key: 'game-stack-tower-3d', label: 'Stack Tower 3D', tag: '3D', dot: '#D97706' },
  { href: '/games/word-sprint/', key: 'game-word-sprint', label: 'Word Sprint', tag: 'Words', dot: '#10B981' },
  { href: '/color-tile/', key: 'classic', label: 'Color Tile', tag: 'RGB', dot: '#E5484D' },
  { href: '/games/marble-tilt-3d/', key: 'game-marble-tilt-3d', label: 'Marble Tilt 3D', tag: '3D', dot: '#2D6A4F' },
  { href: '/games/world-cricket-league/', key: 'game-world-cricket-league', label: 'World Cricket League', tag: '3D', dot: '#15803D' },
  { href: '/games/block-fit/', key: 'game-block-fit', label: 'Block Fit', tag: 'Puzzle', dot: '#0D9488' },
  { href: '/games/tile-match/', key: 'game-tile-match', label: 'Tile Match', tag: 'Zen', dot: '#2563EB' },
  { href: '/games/memory-pulse/', key: 'game-memory-pulse', label: 'Memory Pulse', tag: 'Zen', dot: '#2F9E66' },
  { href: '/games/reaction-tap/', key: 'game-reaction-tap', label: 'Reaction Tap', tag: 'Reflex', dot: '#8B5CF6' },
];

const CANONICAL_HOST = 'games.rajchandra.me';

function QuickSwitchGamesCard({ activeRouteKey }) {
  return (
    <section
      data-testid="quick-switch-games-card"
      aria-label="Two Minute Break Games"
      className="gh-card p-4 space-y-3"
    >
      <div className="flex items-center gap-1.5">
        <Gamepad2 className="h-4 w-4 text-paper-ink dark:text-gh-yellow" aria-hidden="true" />
        <h2 className="font-display text-sm font-bold text-paper-ink dark:text-graphite-ink">
          Games
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-1.5">
        {QUICK_SWITCH_GAMES.map((game) => {
          const isCurrent = game.key === activeRouteKey;
          return (
            <a
              key={game.key}
              href={game.href}
              aria-current={isCurrent ? 'page' : undefined}
              onClick={() =>
                trackUsageAction('quick_switch_game', {
                  target_key: game.key,
                  from_route: activeRouteKey,
                })
              }
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                isCurrent
                  ? 'border-[var(--gh-pill-active-bg)] bg-[var(--gh-pill-active-bg)] text-[var(--gh-pill-active-ink)]'
                  : 'border-paper-border dark:border-graphite-border bg-paper-surface/70 dark:bg-graphite-surface/70 text-paper-ink dark:text-graphite-ink hover:bg-paper-surface dark:hover:bg-graphite-surface hover:border-paper-ink/30 dark:hover:border-graphite-ink/30'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: game.dot }}
                  aria-hidden="true"
                />
                <span className="truncate">{game.label}</span>
              </span>
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                  isCurrent
                    ? 'bg-white/20 text-current dark:bg-black/15'
                    : 'bg-paper-card dark:bg-graphite-card text-paper-muted dark:text-graphite-muted'
                }`}
              >
                {game.tag}
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}

const SHARE_ROUTE_GAME_IDS = Object.freeze({
  classic: 'color-tile',
  daily: 'color-tile-daily',
  blitz: 'color-tile-blitz',
});

export function getShareGameIdForRoute(routeKey = '') {
  if (SHARE_ROUTE_GAME_IDS[routeKey]) return SHARE_ROUTE_GAME_IDS[routeKey];
  return routeKey.startsWith('game-') ? routeKey.slice(5) : '';
}

export function AppShell({
  routeKey = 'classic',
  contentGroup = 'color_tile_classic',
  gameId = '',
  auth,
  localSessionStats,
  suppressShellRailAds = false,
  children,
}) {
  const { theme, isDark, isOverride, toggleTheme, setThemeScheme, resetToAutoTheme } = useTheme();
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [profileOpen, setProfileOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingSource, setOnboardingSource] = useState('manual');
  const [localProfile, setLocalProfile] = useState(() => readStudyBreakProfile());
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const [isInstalledPwa, setIsInstalledPwa] = useState(() => isRunningAsInstalledPwa());
  const [installHintOpen, setInstallHintOpen] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');
  const accountMenuRef = useRef(null);
  const shareTimerRef = useRef(null);

  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const userFullName =
    auth?.user?.name?.fullName ||
    auth?.user?.name?.firstName ||
    (typeof auth?.user?.name === 'string' ? auth.user.name : '') ||
    auth?.user?.displayName ||
    'Player';
  const userShortName = String(userFullName).trim().split(/\s+/)[0] || 'Player';
  const userAvatarSrc = isAuthenticated ? resolveUserAvatarUrl(auth?.user) : '';
  const localLevelProgress = getLevelProgress(localProfile?.xp || 0);
  const displayLevel =
    Number(auth?.user?.level) > 0 ? Number(auth.user.level) : localLevelProgress.level;
  const displayStreak =
    Number(localSessionStats?.streak) > 0
      ? Number(localSessionStats.streak)
      : Number(localProfile?.dailyStreak || 0);

  useEffect(() => {
    const syncLocal = () => setLocalProfile(readStudyBreakProfile());
    window.addEventListener(STUDY_BREAK_PROFILE_EVENT, syncLocal);
    return () => window.removeEventListener(STUDY_BREAK_PROFILE_EVENT, syncLocal);
  }, []);

  useEffect(() => {
    const onBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
      setInstallHintOpen(false);
    };
    const onAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setIsInstalledPwa(true);
      setInstallHintOpen(false);
      trackUsageAction('pwa_installed', { route: routeKey });
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
    };
  }, [routeKey]);

  const handleInstallApp = async (source = 'drawer') => {
    trackUsageAction('pwa_install_clicked', {
      route: routeKey,
      source,
      has_prompt: Boolean(deferredInstallPrompt),
    });
    if (deferredInstallPrompt && typeof deferredInstallPrompt.prompt === 'function') {
      try {
        await deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setDeferredInstallPrompt(null);
          setIsInstalledPwa(true);
          setInstallHintOpen(false);
        }
      } catch {
        setInstallHintOpen(true);
      }
      return;
    }
    setInstallHintOpen((prev) => !prev);
    if (source === 'footer' || source === 'account_menu') {
      setAccountMenuOpen(false);
      setMobileMenuOpen(true);
      setInstallHintOpen(true);
    }
  };

  const handleShareApp = async (source = 'drawer') => {
    trackUsageAction('app_share_clicked', {
      route: routeKey,
      source,
      is_pwa: isInstalledPwa,
    });
    const res = await shareTwoMinuteBreak({ win: window });
    if (res?.ok && res.method === 'clipboard') {
      setShareFeedback('copied');
      if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
      shareTimerRef.current = window.setTimeout(() => setShareFeedback(''), 2200);
    }
  };

  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    const onDocClick = (e) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountMenuOpen]);

  const is3dCategory =
    routeKey === 'hub' &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('category') === '3d';

  useEffect(() => {
    initAnalytics({ contentGroup, appVersion: APP_VERSION, gameId });
    initH5AdsPlacement();
    const stopMilestones = startSessionMilestones();
    const stopUsageTracker = startGameUsageTracker({ routeKey, gameId });

    const onOpenVault = () => setVaultOpen(true);
    const onOpenOnboarding = () => {
      setOnboardingSource('manual');
      setOnboardingOpen(true);
    };
    window.addEventListener('ct-open-vault', onOpenVault);
    window.addEventListener('ct-open-onboarding', onOpenOnboarding);
    loadVault({ syncRemote: true, bestStreak: localSessionStats?.streak || 0 }).catch(() => {});

    const host = window.location.hostname;
    if ('serviceWorker' in navigator && (host === CANONICAL_HOST || host === 'color-tile.rajchandra.me')) {
      navigator.serviceWorker.register('/serviceWorker.js').catch(() => {});
    }
    return () => {
      stopMilestones();
      stopUsageTracker();
      window.removeEventListener('ct-open-vault', onOpenVault);
      window.removeEventListener('ct-open-onboarding', onOpenOnboarding);
    };
  }, [contentGroup, routeKey, gameId]);

  const handleToggleMute = () => {
    const next = !muted;
    setSoundMuted(next);
    setMuted(next);
    configureH5Ads({ sound: next ? 'off' : 'on' });
    trackUsageAction('sound_toggled', { route: routeKey, muted: next });
  };

  const handleToggleTheme = () => {
    const nextTheme = isDark ? 'light' : 'dark';
    toggleTheme();
    trackUsageAction('theme_toggled', { route: routeKey, next_theme: nextTheme });
  };

  const handleOpenMobileMenu = () => {
    setMobileMenuOpen(true);
    trackUsageAction('mobile_menu_opened', { route: routeKey, viewer: isAuthenticated ? 'auth' : 'guest' });
  };

  const handleSignIn = (source = 'header') => {
    trackEvent('sign_in_clicked', { route: routeKey, source });
    auth?.signIn?.();
  };

  const handleCreateAccount = (source = 'drawer') => {
    trackEvent('sign_up_clicked', { route: routeKey, source });
    if (typeof auth?.createAccount === 'function') {
      auth.createAccount();
    } else {
      auth?.signIn?.();
    }
  };

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    trackUsageAction('account_signout_clicked', { route: routeKey });
    await auth?.signOut?.();
  };

  return (
    <div className="min-h-dvh flex flex-col sb-desk-canvas text-paper-ink dark:text-graphite-ink">
      {/* Two Minute Break — Minimal Header (Guest vs Authenticated) */}
      <header className="relative z-30 border-b border-paper-border dark:border-graphite-border bg-paper-bg/95 dark:bg-graphite-bg/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1520px] items-center justify-between gap-3 px-3.5 sm:px-6">
          <a
            href="/"
            onClick={() => trackUsageAction('nav_game_clicked', { target_key: 'hub', from_route: routeKey })}
            className="flex items-center gap-2 shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] rounded-xl"
            aria-label="Two Minute Break Home"
          >
            <StudyBreakLogo size={30} showWordmark={true} compact />
          </a>

          {/* Mobile (< lg): minimal brand left, auth badge (or compact Sign In) + optional PWA share + hamburger right */}
          <div className="flex lg:hidden items-center gap-2 shrink-0">
            {isInstalledPwa && (
              <button
                type="button"
                onClick={() => handleShareApp('mobile_header')}
                data-testid="mobile-header-share-btn"
                aria-label="Share Two Minute Break"
                className="gh-btn-secondary h-9 w-9 !p-0 rounded-full shrink-0"
              >
                {shareFeedback === 'copied' ? (
                  <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}
            {isAuthenticated ? (
              <>
                <span
                  data-testid="mobile-header-level-pill"
                  className="hidden min-[390px]:inline-flex items-center gap-1 rounded-full bg-[#163A34] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#FFE066] dark:bg-[#FFC943] dark:text-[#182B49]"
                >
                  <Zap className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>Lv {displayLevel}</span>
                </span>
                <a
                  href="/profile/"
                  aria-label="View Profile"
                  data-testid="mobile-header-avatar-link"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full ring-2 ring-[#FFC943] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)]"
                >
                  <PlayerAvatar
                    src={userAvatarSrc}
                    name={userFullName}
                    sizeClass="h-8 w-8 text-[11px]"
                  />
                </a>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleSignIn('mobile_header')}
                data-testid="mobile-header-signin-btn"
                className="gh-btn-primary h-8 px-3 text-xs shrink-0 whitespace-nowrap"
              >
                <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenMobileMenu}
              data-testid="mobile-menu-btn"
              aria-label="Open Two Minute Break Menu"
              aria-expanded={mobileMenuOpen}
              className="gh-btn-secondary h-9 w-9 !p-0 rounded-full"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Desktop Center Navigation (Games · 3D · Leaderboard only) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:block min-w-0"
          >
            <ul className="flex flex-nowrap items-center gap-1.5">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const active =
                  item.key === 'hub-3d'
                    ? is3dCategory
                    : item.key === 'hub'
                      ? routeKey === 'hub' && !is3dCategory
                      : item.key === routeKey;
                return (
                  <li key={item.key} className="flex-none">
                    <a
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      onClick={() =>
                        trackUsageAction('nav_game_clicked', {
                          target_key: item.key,
                          from_route: routeKey,
                        })
                      }
                      className={`inline-flex min-h-[34px] items-center whitespace-nowrap rounded-full px-4 py-1.5 text-sm transition-colors ${
                        active
                          ? 'bg-[#FFC943] text-[#182B49] font-bold shadow-[0_2px_8px_rgba(245,174,15,0.28)]'
                          : 'font-semibold text-paper-muted hover:bg-paper-surface hover:text-paper-ink dark:text-graphite-muted dark:hover:bg-graphite-surface dark:hover:text-graphite-ink'
                      }`}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Desktop Right Account Area (Guest: yellow Sign In ONLY; Authed: Lv + Avatar Dropdown; PWA: Share button) */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {isInstalledPwa && (
              <button
                type="button"
                onClick={() => handleShareApp('desktop_header')}
                data-testid="header-share-btn"
                aria-label="Share Two Minute Break"
                className="gh-btn-secondary h-9 px-3 text-xs font-semibold shrink-0 whitespace-nowrap"
              >
                {shareFeedback === 'copied' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{shareFeedback === 'copied' ? 'Copied' : 'Share'}</span>
              </button>
            )}
            {isAuthenticated ? (
              <div ref={accountMenuRef} className="relative flex items-center gap-2">
                <span
                  data-testid="header-level-pill"
                  className="inline-flex items-center gap-1 rounded-full bg-[#163A34] px-2.5 py-1 font-mono text-xs font-bold text-[#FFE066] dark:bg-[#FFC943] dark:text-[#182B49]"
                >
                  <Zap className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Lv {displayLevel}</span>
                </span>
                <button
                  type="button"
                  data-testid="account-dropdown-btn"
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  className="gh-btn-secondary h-9 pl-1.5 pr-3 text-xs font-bold shrink-0 whitespace-nowrap"
                >
                  <PlayerAvatar
                    src={userAvatarSrc}
                    name={userFullName}
                    sizeClass="h-6 w-6 text-[10px]"
                  />
                  <span className="max-w-[100px] truncate">{userShortName}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${accountMenuOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    data-testid="account-dropdown-menu"
                    className="gh-card absolute right-0 top-full mt-2 w-56 p-1.5 z-50"
                  >
                    <a
                      role="menuitem"
                      href="/profile/"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:bg-paper-surface dark:hover:bg-graphite-surface"
                    >
                      <User className="h-4 w-4 text-paper-muted dark:text-graphite-muted" aria-hidden="true" />
                      <span>View Profile</span>
                    </a>
                    <a
                      role="menuitem"
                      href="/leaderboard/"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:bg-paper-surface dark:hover:bg-graphite-surface"
                    >
                      <Trophy className="h-4 w-4 text-amber-500" aria-hidden="true" />
                      <span>Global Leaderboard</span>
                    </a>
                    <div className="my-1 border-t border-paper-border dark:border-graphite-border" />
                    {!isInstalledPwa && (
                      <button
                        role="menuitem"
                        type="button"
                        data-testid="account-install-app-btn"
                        onClick={() => handleInstallApp('account_menu')}
                        className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:bg-paper-surface dark:hover:bg-graphite-surface"
                      >
                        <Download className="h-4 w-4 text-paper-muted dark:text-graphite-muted" aria-hidden="true" />
                        <span>Install App</span>
                      </button>
                    )}
                    <button
                      role="menuitem"
                      type="button"
                      data-testid="account-share-app-btn"
                      onClick={() => handleShareApp('account_menu')}
                      className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:bg-paper-surface dark:hover:bg-graphite-surface"
                    >
                      {shareFeedback === 'copied' ? (
                        <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Share2 className="h-4 w-4 text-paper-muted dark:text-graphite-muted" aria-hidden="true" />
                      )}
                      <span>{shareFeedback === 'copied' ? 'Link Copied' : 'Share App'}</span>
                    </button>
                    <button
                      role="menuitem"
                      type="button"
                      data-testid="sound-toggle-btn"
                      onClick={handleToggleMute}
                      className="flex w-full min-h-[38px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:bg-paper-surface dark:hover:bg-graphite-surface"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        {muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
                        <span>Sound</span>
                      </span>
                      <span className="font-mono text-[11px] text-paper-muted dark:text-graphite-muted">
                        {muted ? 'Off' : 'On'}
                      </span>
                    </button>
                    <button
                      role="menuitem"
                      type="button"
                      data-testid="theme-toggle-btn"
                      onClick={handleToggleTheme}
                      className="flex w-full min-h-[38px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:bg-paper-surface dark:hover:bg-graphite-surface"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
                        <span>Theme</span>
                      </span>
                      <span className="font-mono text-[11px] text-paper-muted dark:text-graphite-muted">
                        {isDark ? 'Dark' : 'Light'}
                      </span>
                    </button>
                    <div className="my-1 border-t border-paper-border dark:border-graphite-border" />
                    <button
                      role="menuitem"
                      type="button"
                      data-testid="account-signout-btn"
                      onClick={handleSignOut}
                      className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleSignIn('desktop_header')}
                data-testid="header-signin-btn"
                className="gh-btn-primary h-9 px-4 text-xs shrink-0 whitespace-nowrap"
              >
                <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Layout: Clean Ad-Free Arcade Shell — Desktop (>=1280px) [Stage | Quick-Switch Rail]; Mobile (<1280px) stage-first */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-3 sm:px-6 sm:py-6">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_256px] xl:items-start">
          {/* Center Stage */}
          <div className="min-w-0 space-y-6">
            {getShareGameIdForRoute(routeKey) && (
              <ChallengeBanner gameId={getShareGameIdForRoute(routeKey)} />
            )}
            {children}

            {routeKey !== 'hub' &&
              routeKey !== 'how-to-play' &&
              routeKey !== 'leaderboard' &&
              routeKey !== 'profile' && (
                <GameSwitcherPS5 activeRouteKey={routeKey} />
              )}

            {/* Mobile (<1280px) Personal Promo Slot */}
            {PERSONAL_PROMOS_ENABLED && (
              <div className="xl:hidden space-y-4">
                <PromoCard route={routeKey} />
              </div>
            )}
          </div>

          {/* Desktop (>=1280px) Quick-Switch Games Sidebar (Zero Page Ads) */}
          <aside className="hidden xl:flex flex-col gap-5 xl:sticky xl:top-4" aria-label="Right studio rail">
            <QuickSwitchGamesCard activeRouteKey={routeKey} />
            {PERSONAL_PROMOS_ENABLED && <PromoCard route={routeKey} />}
          </aside>
        </div>
      </main>

      <footer className="border-t border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75 pb-20 lg:pb-0">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-paper-muted dark:text-graphite-muted sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display font-bold text-paper-ink dark:text-graphite-ink">Two Minute Break</span>
            <span aria-hidden="true">·</span>
            <span>Free browser games</span>
            <span aria-hidden="true">·</span>
            <span>© 2026</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
            <a href="/how-to-play/" className="font-sans hover:underline">How to Play</a>
            {!isInstalledPwa && (
              <button
                type="button"
                data-testid="footer-install-app-btn"
                onClick={() => handleInstallApp('footer')}
                className="inline-flex items-center gap-1 font-sans font-semibold text-paper-ink dark:text-graphite-ink hover:underline"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Install App</span>
              </button>
            )}
            <button
              type="button"
              data-testid="footer-share-app-btn"
              onClick={() => handleShareApp('footer')}
              className="inline-flex items-center gap-1 font-sans font-semibold text-paper-ink dark:text-graphite-ink hover:underline"
            >
              {shareFeedback === 'copied' ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{shareFeedback === 'copied' ? 'Link Copied' : 'Share'}</span>
            </button>
            <span>games.rajchandra.me</span>
            <a href="/llms.txt" className="hover:underline">llms.txt</a>
            <span>{`v${APP_VERSION}`}</span>
          </div>
        </div>
      </footer>

      {/* Fixed Mobile Bottom Navigation Bar (< lg) — 3 primary destinations */}
      <nav
        data-testid="mobile-bottom-nav"
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 lg:hidden border-t border-paper-border/90 dark:border-graphite-border/90 bg-paper-card/95 dark:bg-graphite-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(24,43,73,0.06)]"
      >
        <div className="mx-auto grid h-[58px] max-w-md grid-cols-3 items-center px-3">
          {[
            { key: 'hub', label: 'Games', href: '/', icon: Gamepad2 },
            { key: 'hub-3d', label: '3D', href: '/?category=3d', icon: Box },
            { key: 'leaderboard', label: 'Leaderboard', href: '/leaderboard/', icon: Trophy },
          ].map((item) => {
            const Icon = item.icon;
            const active =
              item.key === 'hub-3d'
                ? is3dCategory
                : item.key === 'hub'
                  ? routeKey === 'hub' && !is3dCategory
                  : item.key === routeKey;
            return (
              <a
                key={item.key}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={() =>
                  trackUsageAction('nav_game_clicked', {
                    target_key: item.key,
                    from_route: routeKey,
                  })
                }
                className={`mx-auto flex min-w-[78px] flex-col items-center justify-center gap-0.5 rounded-2xl px-3 py-1.5 text-[11px] transition-colors ${
                  active
                    ? 'bg-[#FFE680]/85 dark:bg-[#FFC943]/20 text-[#182B49] dark:text-[#FFC943] font-bold'
                    : 'font-semibold text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="leading-none">{item.label}</span>
              </a>
            );
          })}
        </div>
      </nav>

      {/* Mobile Navigation Drawer — Simplified Guest & Authenticated States (no 12-game list) */}
      <StudioDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="Two Minute Break"
        titleId="mobile-menu-drawer-title"
        testId="mobile-menu-drawer"
        closeButtonTestId="mobile-menu-close-btn"
        maxWidthClass="md:w-[min(86vw,360px)]"
      >
        <div className="space-y-5">
          {isAuthenticated ? (
            <section
              data-testid="mobile-drawer-authed"
              className="gh-card gh-tint-yellow p-4 space-y-3"
            >
              <div className="flex items-center gap-3">
                <PlayerAvatar
                  src={userAvatarSrc}
                  name={userFullName}
                  sizeClass="h-12 w-12 text-sm ring-2 ring-[#FFC943]"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-base font-bold text-paper-ink dark:text-graphite-ink truncate">
                    {userFullName}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-paper-muted dark:text-graphite-muted">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#182B49] px-2 py-0.5 font-mono text-[11px] font-bold text-[#FFC943] dark:bg-[#FFC943] dark:text-[#182B49]">
                      <Zap className="h-3 w-3" aria-hidden="true" />
                      Lv {displayLevel}
                    </span>
                    {displayStreak > 0 && (
                      <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold">
                        <Flame className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                        {displayStreak}d streak
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <a
                href="/profile/"
                onClick={() => {
                  setMobileMenuOpen(false);
                  trackUsageAction('drawer_nav_clicked', { target_key: 'profile', from_route: routeKey });
                }}
                data-testid="drawer-view-profile-btn"
                className="gh-btn-primary w-full min-h-[42px] px-4 py-2 text-xs"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span>View Profile</span>
              </a>
            </section>
          ) : (
            <section
              data-testid="mobile-drawer-guest"
              className="gh-card gh-tint-blue p-4 space-y-3"
            >
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-paper-ink dark:text-graphite-ink leading-tight">
                  Make your play count
                </h2>
                <p className="text-xs leading-relaxed text-paper-muted dark:text-graphite-muted">
                  Sign in to save your scores, track progress and compete on the leaderboard.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  data-testid="drawer-signin-btn"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleSignIn('mobile_drawer');
                  }}
                  className="gh-btn-primary w-full min-h-[42px] px-4 py-2 text-sm"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  data-testid="drawer-signup-btn"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleCreateAccount('mobile_drawer');
                  }}
                  className="gh-btn-secondary w-full min-h-[40px] px-4 py-2 text-xs"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Create Account</span>
                </button>
              </div>
            </section>
          )}

          {/* Navigation — 3 concise destinations only */}
          <nav aria-label="Drawer navigation" className="space-y-1.5">
            <div className="text-xs font-semibold text-paper-muted dark:text-graphite-muted">
              Navigate
            </div>
            <div className="space-y-1.5">
              {DRAWER_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.key === routeKey && !(item.key === 'hub' && is3dCategory);
                return (
                  <a
                    key={item.key}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      trackUsageAction('drawer_nav_clicked', {
                        target_key: item.key,
                        from_route: routeKey,
                      });
                    }}
                    className={`flex min-h-[44px] items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                      active
                        ? 'border-[var(--gh-pill-active-bg)] bg-[var(--gh-pill-active-bg)] text-[var(--gh-pill-active-ink)]'
                        : 'border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-ink dark:text-graphite-ink hover:bg-paper-surface dark:hover:bg-graphite-surface'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </div>
          </nav>

          {/* App — Install PWA & Share */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-paper-muted dark:text-graphite-muted">
              App
            </div>
            <div className="grid grid-cols-1 gap-2">
              {!isInstalledPwa && (
                <button
                  type="button"
                  data-testid="drawer-install-app-btn"
                  onClick={() => handleInstallApp('drawer')}
                  className="gh-btn-secondary w-full min-h-[42px] px-4 py-2 text-xs font-semibold justify-start"
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Install App</span>
                </button>
              )}
              {!isInstalledPwa && installHintOpen && (
                <p
                  data-testid="drawer-install-hint"
                  className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75 px-3 py-2 text-xs leading-relaxed text-paper-muted dark:text-graphite-muted"
                >
                  {getInstallInstructions()}
                </p>
              )}
              <button
                type="button"
                data-testid="drawer-share-app-btn"
                onClick={() => handleShareApp('drawer')}
                className="gh-btn-secondary w-full min-h-[42px] px-4 py-2 text-xs font-semibold justify-start"
              >
                {shareFeedback === 'copied' ? (
                  <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{shareFeedback === 'copied' ? 'Link Copied' : 'Share Two Minute Break'}</span>
              </button>
            </div>
          </div>

          {/* Preferences */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-paper-muted dark:text-graphite-muted">
              Preferences
            </div>
            <button
              type="button"
              data-testid="drawer-sound-toggle"
              onClick={handleToggleMute}
              className="flex w-full min-h-[42px] items-center justify-between gap-2 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3.5 py-2 text-xs font-semibold"
            >
              <span className="inline-flex items-center gap-2">
                {muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
                <span>Sound</span>
              </span>
              <span className="font-mono text-[11px] text-paper-muted dark:text-graphite-muted">
                {muted ? 'Off' : 'On'}
              </span>
            </button>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { key: 'light', label: 'Light', active: isOverride && theme === 'light' },
                { key: 'dark', label: 'Dark', active: isOverride && theme === 'dark' },
                { key: 'auto', label: 'Auto', active: !isOverride },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  data-testid={`mobile-theme-${opt.key}`}
                  onClick={() => {
                    if (opt.key === 'auto') resetToAutoTheme();
                    else setThemeScheme(opt.key);
                    trackUsageAction('theme_toggled', {
                      route: routeKey,
                      next_theme: opt.key,
                    });
                  }}
                  className={`min-h-[38px] rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors ${
                    opt.active
                      ? 'bg-[var(--gh-pill-active-bg)] text-[var(--gh-pill-active-ink)] border-transparent'
                      : 'border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {isAuthenticated && (
            <div className="pt-2 border-t border-paper-border dark:border-graphite-border">
              <button
                type="button"
                data-testid="drawer-signout-btn"
                onClick={handleSignOut}
                className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </StudioDrawer>

      {getShareGameIdForRoute(routeKey) && (
        <div data-testid="floating-presence-anchor" className="gh-floating-presence">
          <LivePresencePill gameId={getShareGameIdForRoute(routeKey)} auth={auth} />
        </div>
      )}

      <ProfileDrawer
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        user={auth?.user}
        isAuthenticated={auth?.isAuthenticated}
        onSignIn={handleSignIn}
        onSignOut={auth?.signOut}
        localSessionStats={localSessionStats}
      />

      <PowerUpVaultModal
        open={vaultOpen}
        onClose={() => setVaultOpen(false)}
        bestStreak={localSessionStats?.streak || 0}
      />

      <OnboardingGuide
        open={onboardingOpen}
        routeKey={routeKey}
        source={onboardingSource}
        onClose={() => setOnboardingOpen(false)}
      />

      <SoftBlockOverlay routeKey={routeKey} auth={auth} />
    </div>
  );
}
