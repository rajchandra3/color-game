import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Coffee,
  Flame,
  Gamepad2,
  Gift,
  HelpCircle,
  Layers,
  Maximize2,
  Menu,
  Moon,
  Sun,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAutoNext } from '../hooks/useAutoNext.js';
import { useTheme } from '../hooks/useTheme.js';
import {
  AD_DUMMY_CHANGE_EVENT,
  AD_SLOTS,
  getDummyContainersEnabled,
  initAds,
  setDummyContainersEnabled,
} from '../services/adsManager.js';
import {
  initAnalytics,
  startGameUsageTracker,
  startSessionMilestones,
  trackEvent,
  trackUsageAction,
} from '../services/analytics.js';
import { configureH5Ads, initH5AdsPlacement } from '../services/h5Ads.js';
import { PERSONAL_PROMOS_ENABLED } from '../services/promos.js';
import { loadVault, readLocalVault } from '../services/rewardsVault.js';
import { isSoundMuted, setSoundMuted } from '../services/sound.js';
import {
  STUDY_BREAK_PROFILE_EVENT,
  getLevelProgress,
  readStudyBreakProfile,
} from '../services/studyBreakProfile.js';
import { AdSlot } from './AdSlot.jsx';
import { OnboardingGuide } from './OnboardingGuide.jsx';
import { PowerUpVaultModal, VaultRailCard } from './PowerUpVault.jsx';
import { ProfileDrawer } from './ProfileDrawer.jsx';
import { PromoCard } from './PromoCard.jsx';
import { StudyBreakLogo } from './StudyBreakLogo.jsx';
import { StudioDrawer } from './StudioDrawer.jsx';

const PRIMARY_NAV_ITEMS = [
  { href: '/', key: 'hub', label: 'Games' },
  { href: '/color-tile/', key: 'classic', label: 'Color Tile' },
  { href: '/daily/', key: 'daily', label: 'Daily' },
  { href: '/games/2048/', key: 'game-2048', label: '2048' },
  { href: '/games/block-fit/', key: 'game-block-fit', label: 'Blocks' },
  { href: '/games/word-sprint/', key: 'game-word-sprint', label: 'Words' },
];

const MORE_NAV_ITEMS = [
  { href: '/blitz/', key: 'blitz', label: 'Blitz 60s', tag: '60s' },
  { href: '/games/stack-tower-3d/', key: 'game-stack-tower-3d', label: 'Stack Tower 3D', tag: '3D' },
  { href: '/games/marble-tilt-3d/', key: 'game-marble-tilt-3d', label: 'Marble Tilt 3D', tag: '3D' },
  { href: '/games/cube-runner-3d/', key: 'game-cube-runner-3d', label: 'Cube Runner 3D', tag: '3D' },
  { href: '/games/memory-pulse/', key: 'game-memory-pulse', label: 'Memory Pulse', tag: 'Zen' },
  { href: '/games/tile-match/', key: 'game-tile-match', label: 'Tile Match', tag: 'Zen' },
  { href: '/games/reaction-tap/', key: 'game-reaction-tap', label: 'Reaction Tap', tag: 'Reflex' },
  { href: '/games/snake-zen/', key: 'game-snake-zen', label: 'Snake Zen', tag: 'Reflex' },
  { href: '/leaderboard/', key: 'leaderboard', label: 'Leaderboard', tag: 'Ranks' },
  { href: '/how-to-play/', key: 'how-to-play', label: 'Color Lab', tag: 'Lab' },
];

const MORE_NAV_KEYS = new Set(MORE_NAV_ITEMS.map((item) => item.key));

const MOBILE_ALL_GAMES = [
  { href: '/', key: 'hub', label: 'All Games' },
  { href: '/color-tile/', key: 'classic', label: 'Color Tile' },
  { href: '/daily/', key: 'daily', label: 'Daily 5' },
  { href: '/blitz/', key: 'blitz', label: 'Blitz 60s' },
  { href: '/games/2048/', key: 'game-2048', label: '2048 Chill' },
  { href: '/games/stack-tower-3d/', key: 'game-stack-tower-3d', label: 'Stack Tower 3D' },
  { href: '/games/marble-tilt-3d/', key: 'game-marble-tilt-3d', label: 'Marble Tilt 3D' },
  { href: '/games/cube-runner-3d/', key: 'game-cube-runner-3d', label: 'Cube Runner 3D' },
  { href: '/games/block-fit/', key: 'game-block-fit', label: 'Block Fit' },
  { href: '/games/word-sprint/', key: 'game-word-sprint', label: 'Word Sprint' },
  { href: '/games/memory-pulse/', key: 'game-memory-pulse', label: 'Memory Pulse' },
  { href: '/games/tile-match/', key: 'game-tile-match', label: 'Tile Match' },
  { href: '/games/reaction-tap/', key: 'game-reaction-tap', label: 'Reaction Tap' },
  { href: '/games/snake-zen/', key: 'game-snake-zen', label: 'Snake Zen' },
  { href: '/leaderboard/', key: 'leaderboard', label: 'Leaderboard' },
  { href: '/how-to-play/', key: 'how-to-play', label: 'Color Lab' },
];

const QUICK_SWITCH_GAMES = [
  { href: '/color-tile/', key: 'classic', label: 'Color Tile 3D', tag: 'RGB', dot: '#E5484D' },
  { href: '/daily/', key: 'daily', label: 'Daily 5', tag: 'Daily', dot: '#10B981' },
  { href: '/blitz/', key: 'blitz', label: 'Blitz 60s', tag: '60s', dot: '#F97316' },
  { href: '/games/2048/', key: 'game-2048', label: '2048 Chill', tag: 'Puzzle', dot: '#F59E0B' },
  { href: '/games/stack-tower-3d/', key: 'game-stack-tower-3d', label: 'Stack Tower 3D', tag: '3D', dot: '#D97706' },
  { href: '/games/marble-tilt-3d/', key: 'game-marble-tilt-3d', label: 'Marble Tilt 3D', tag: '3D', dot: '#2D6A4F' },
  { href: '/games/cube-runner-3d/', key: 'game-cube-runner-3d', label: 'Cube Runner 3D', tag: '3D', dot: '#0D9488' },
  { href: '/games/block-fit/', key: 'game-block-fit', label: 'Block Fit', tag: 'Puzzle', dot: '#0D9488' },
  { href: '/games/word-sprint/', key: 'game-word-sprint', label: 'Word Sprint', tag: 'Words', dot: '#10B981' },
  { href: '/games/memory-pulse/', key: 'game-memory-pulse', label: 'Memory Pulse', tag: 'Zen', dot: '#2F9E66' },
  { href: '/games/tile-match/', key: 'game-tile-match', label: 'Tile Match', tag: 'Zen', dot: '#2563EB' },
  { href: '/games/reaction-tap/', key: 'game-reaction-tap', label: 'Reaction Tap', tag: 'Reflex', dot: '#8B5CF6' },
  { href: '/games/snake-zen/', key: 'game-snake-zen', label: 'Snake Zen', tag: 'Reflex', dot: '#16A34A' },
];

const CANONICAL_HOST = 'games.rajchandra.me';
const COLOR_TILE_ROUTES = new Set(['classic', 'daily', 'blitz', 'leaderboard', 'how-to-play']);

function QuickSwitchGamesCard({ activeRouteKey, profile }) {
  const levelInfo = getLevelProgress(profile?.xp || 0);
  return (
    <section
      data-testid="quick-switch-games-card"
      aria-label="Study Break Quick-switch games"
      className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Gamepad2 className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="font-display text-sm font-medium text-paper-ink dark:text-graphite-ink">
            Quick switch
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-paper-surface dark:bg-graphite-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-paper-muted dark:text-graphite-muted">
          Lvl {levelInfo.level}
        </span>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-paper-muted dark:text-graphite-muted">
            Break XP ({levelInfo.currentLevelXp}/{levelInfo.nextLevelXp})
          </span>
          <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-amber-600 dark:text-amber-400">
            <Flame className="h-3 w-3" aria-hidden="true" />
            {profile?.dailyStreak || 0}d
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-border/70 dark:bg-graphite-border/70">
          <div
            className="h-full rounded-full bg-pigment-green transition-[width] duration-300"
            style={{ width: `${levelInfo.pct}%` }}
          />
        </div>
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
                  ? 'border-paper-ink/40 bg-paper-ink text-paper-card dark:border-graphite-ink/40 dark:bg-graphite-ink dark:text-graphite-bg'
                  : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/35 dark:hover:border-graphite-ink/35'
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
                    ? 'bg-white/15 text-current'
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

export function AppShell({
  routeKey = 'classic',
  contentGroup = 'color_tile_classic',
  gameId = '',
  auth,
  localSessionStats,
  showVaultRail,
  children,
}) {
  const { theme, isDark, isOverride, toggleTheme, setThemeScheme, resetToAutoTheme } = useTheme();
  const { autoNext, toggleAutoNext } = useAutoNext();
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [profileOpen, setProfileOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingSource, setOnboardingSource] = useState('manual');
  const [vault, setVault] = useState(() => readLocalVault());
  const [sbProfile, setSbProfile] = useState(() => readStudyBreakProfile());
  const [dummyAdsOn, setDummyAdsOn] = useState(() => getDummyContainersEnabled());
  const [stickyAnchorDismissed, setStickyAnchorDismissed] = useState(false);
  const moreMenuRef = useRef(null);

  const shouldShowVault =
    typeof showVaultRail === 'boolean' ? showVaultRail : COLOR_TILE_ROUTES.has(routeKey);
  const sbLevel = getLevelProgress(sbProfile?.xp || 0);
  const isMoreActive = MORE_NAV_KEYS.has(routeKey);

  useEffect(() => {
    initAnalytics({ contentGroup, appVersion: '5.5.0', gameId });
    initH5AdsPlacement();
    initAds({ trigger: 'boot' });
    const stopMilestones = startSessionMilestones();
    const stopUsageTracker = startGameUsageTracker({ routeKey, gameId });

    const onVaultChange = (e) => {
      if (e?.detail) setVault(e.detail);
    };
    const onProfileChange = (e) => {
      if (e?.detail) setSbProfile(e.detail);
      else setSbProfile(readStudyBreakProfile());
    };
    const onDummyChange = (e) => {
      setDummyAdsOn(Boolean(e?.detail?.enabled ?? getDummyContainersEnabled()));
    };
    const onOpenVault = () => setVaultOpen(true);
    const onOpenOnboarding = () => {
      setOnboardingSource('manual');
      setOnboardingOpen(true);
    };
    window.addEventListener('ct-vault-change', onVaultChange);
    window.addEventListener(STUDY_BREAK_PROFILE_EVENT, onProfileChange);
    window.addEventListener(AD_DUMMY_CHANGE_EVENT, onDummyChange);
    window.addEventListener('ct-open-vault', onOpenVault);
    window.addEventListener('ct-open-onboarding', onOpenOnboarding);
    loadVault({ syncRemote: true, bestStreak: localSessionStats?.streak || 0 })
      .then(setVault)
      .catch(() => {});

    const host = window.location.hostname;
    if ('serviceWorker' in navigator && (host === CANONICAL_HOST || host === 'color-tile.rajchandra.me')) {
      navigator.serviceWorker.register('/serviceWorker.js').catch(() => {});
    }
    return () => {
      stopMilestones();
      stopUsageTracker();
      window.removeEventListener('ct-vault-change', onVaultChange);
      window.removeEventListener(STUDY_BREAK_PROFILE_EVENT, onProfileChange);
      window.removeEventListener(AD_DUMMY_CHANGE_EVENT, onDummyChange);
      window.removeEventListener('ct-open-vault', onOpenVault);
      window.removeEventListener('ct-open-onboarding', onOpenOnboarding);
    };
  }, [contentGroup, routeKey, gameId]);

  useEffect(() => {
    if (!moreMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setMoreMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreMenuOpen]);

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
    trackUsageAction('mobile_menu_opened', { route: routeKey });
  };

  const handleSignIn = () => {
    trackEvent('sign_in_clicked', { route: routeKey });
    auth?.signIn?.();
  };

  return (
    <div className="min-h-dvh flex flex-col sb-desk-canvas text-paper-ink dark:text-graphite-ink">
      {/* Studio Top Bar: slim 48px mobile bar [Logo | Score/Streak | Menu] + full desktop studio header */}
      <header className="relative z-30 border-b border-paper-border dark:border-graphite-border bg-paper-surface/95 dark:bg-graphite-surface/95 backdrop-blur">
        <div className="mx-auto flex h-12 lg:h-auto max-w-[1520px] items-center justify-between gap-2 px-3 lg:py-2.5 sm:px-6">
          <a
            href="/"
            onClick={() => trackUsageAction('nav_game_clicked', { target_key: 'hub', from_route: routeKey })}
            className="flex items-center gap-2 shrink-0 whitespace-nowrap"
            aria-label="Study Break Home"
          >
            <StudyBreakLogo size={28} showWordmark={true} compact />
          </a>

          {/* Mobile (< lg) live score/streak pill + single Menu button */}
          <div className="flex lg:hidden items-center gap-2 shrink-0">
            <div
              data-testid="mobile-score-pill"
              className="inline-flex h-8 items-center gap-2 rounded-full border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2.5 font-mono text-[11px] font-semibold tabular-nums text-paper-ink dark:text-graphite-ink"
            >
              {localSessionStats ? (
                <>
                  <span>{localSessionStats.score ?? 0} pts</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                    <Flame className="h-3 w-3" aria-hidden="true" />
                    {localSessionStats.streak ?? 0}
                  </span>
                </>
              ) : (
                <>
                  <span>Lvl {sbLevel.level}</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                    <Flame className="h-3 w-3" aria-hidden="true" />
                    {sbProfile.dailyStreak || 0}d
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleOpenMobileMenu}
              data-testid="mobile-menu-btn"
              aria-label="Open Studio Menu"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-ink dark:text-graphite-ink"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:block min-w-0"
          >
            <ul className="flex flex-nowrap items-center gap-0.5 xl:gap-1">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const active = item.key === routeKey;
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
                      className={`inline-flex min-h-[34px] items-center whitespace-nowrap rounded-lg px-2.5 xl:px-3 py-1.5 text-xs xl:text-sm font-medium transition-colors ${
                        active
                          ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                          : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                      }`}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}

              <li className="relative flex-none" ref={moreMenuRef}>
                <button
                  type="button"
                  data-testid="nav-more-btn"
                  aria-haspopup="menu"
                  aria-expanded={moreMenuOpen}
                  onClick={() => setMoreMenuOpen((prev) => !prev)}
                  className={`inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg px-2.5 xl:px-3 py-1.5 text-xs xl:text-sm font-medium transition-colors ${
                    isMoreActive
                      ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                      : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                  }`}
                >
                  <span>More</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${moreMenuOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {moreMenuOpen && (
                  <div
                    role="menu"
                    data-testid="nav-more-menu"
                    aria-label="More games and studio tools"
                    className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-1.5 shadow-lg z-50"
                  >
                    {MORE_NAV_ITEMS.map((item) => {
                      const active = item.key === routeKey;
                      return (
                        <a
                          key={item.key}
                          role="menuitem"
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => {
                            setMoreMenuOpen(false);
                            trackUsageAction('nav_game_clicked', {
                              target_key: item.key,
                              from_route: routeKey,
                            });
                          }}
                          className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                              : 'text-paper-ink dark:text-graphite-ink hover:bg-paper-surface dark:hover:bg-graphite-surface'
                          }`}
                        >
                          <span>{item.label}</span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                              active
                                ? 'bg-white/15 text-current'
                                : 'bg-paper-surface dark:bg-graphite-surface text-paper-muted dark:text-graphite-muted'
                            }`}
                          >
                            {item.tag}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                )}
              </li>
            </ul>
          </nav>

          <div className="hidden lg:flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setOnboardingSource('manual');
                setOnboardingOpen(true);
              }}
              data-testid="onboarding-guide-btn"
              aria-label="Open Lumi Interactive Guide"
              className="inline-flex h-9 px-2.5 items-center justify-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-xs font-semibold text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink transition-colors"
            >
              <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Guide</span>
            </button>

            <button
              type="button"
              onClick={() => setVaultOpen(true)}
              data-testid="header-vault-btn"
              aria-label="Open Power-Up Vault"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 transition-colors shrink-0"
            >
              <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Vault</span>
              <span className="rounded-full bg-paper-card dark:bg-graphite-card px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-paper-ink dark:text-graphite-ink">
                {(vault.hints || 0) + (vault.shields || 0) + (vault.boosters || 0)}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              aria-pressed={muted}
              data-testid="sound-toggle-btn"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink transition-colors"
            >
              {muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={isDark ? 'Switch to Warm Paper light theme' : 'Switch to Graphite dark theme'}
              data-testid="theme-toggle-btn"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink transition-colors"
            >
              {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              data-testid="profile-drawer-btn"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors shrink-0 whitespace-nowrap"
            >
              <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{auth?.isAuthenticated ? 'Profile' : 'Sign In'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout: Desktop (>=1280px) 3-column [Rail | Stage | Rail]; Mobile (<1280px) stage-first above the fold */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-3 sm:px-6 sm:py-6">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[240px_minmax(0,1fr)_280px] min-[1440px]:grid-cols-[300px_minmax(0,1fr)_300px] xl:items-start">
          {/* Desktop (>=1280px) Left Rail */}
          <aside className="hidden xl:flex flex-col gap-5 xl:sticky xl:top-4" aria-label="Left studio rail">
            <AdSlot
              testId="shell-left-rail-ad"
              location="desktop-left-rail-primary"
              slot={AD_SLOTS.desktopRail}
              minWidth={1280}
              format="vertical"
              variant="sidebar-tall"
              title="Desktop Left Rail"
              sizeLabel="300×600 Half Page"
            />
          </aside>

          {/* Center Stage */}
          <div className="min-w-0 space-y-6">
            {children}

            {/* Mobile (<1280px) Padded Action-Unlocked Post-Run Slot (>=24px below controls, zero overlap) */}
            <div className="xl:hidden mt-6 pt-6 border-t border-paper-border dark:border-graphite-border">
              <AdSlot
                testId="shell-mobile-post-run-ad"
                location="mobile-post-run"
                load="action"
                slot={AD_SLOTS.horizontal}
                maxWidth={1279}
                format="horizontal"
                variant="post-run"
                title="Mobile Post-Run"
                sizeLabel="300×250 Rectangle"
              />
            </div>

            {/* Mobile (<1280px) Power-Up Vault or Quick-Switch Games */}
            <div className="xl:hidden space-y-4">
              {shouldShowVault ? (
                <VaultRailCard vault={vault} onOpen={() => setVaultOpen(true)} />
              ) : (
                <QuickSwitchGamesCard activeRouteKey={routeKey} profile={sbProfile} />
              )}
              {PERSONAL_PROMOS_ENABLED && <PromoCard route={routeKey} />}
            </div>

            {/* Below-stage Horizontal Ad Unit */}
            <div className="mt-6 pt-6 border-t border-paper-border dark:border-graphite-border">
              <AdSlot
                testId="shell-below-stage-ad"
                location="below-stage-horizontal"
                slot={AD_SLOTS.horizontal}
                format="horizontal"
                variant="horizontal"
                title="Below-Stage Banner"
                sizeLabel="728×90 / 320×100"
              />
            </div>
          </div>

          {/* Desktop (>=1280px) Right Rail: VaultRailCard/Quick-Switch + Primary Unit */}
          <div className="hidden xl:flex flex-col gap-5 xl:sticky xl:top-4">
            {shouldShowVault ? (
              <VaultRailCard vault={vault} onOpen={() => setVaultOpen(true)} />
            ) : (
              <QuickSwitchGamesCard activeRouteKey={routeKey} profile={sbProfile} />
            )}
            {PERSONAL_PROMOS_ENABLED && <PromoCard route={routeKey} />}

            <AdSlot
              testId="shell-right-rail-ad"
              location="desktop-right-rail"
              slot={AD_SLOTS.desktopRail}
              minWidth={1280}
              format="vertical"
              variant="sidebar-rect"
              title="Desktop Right Rail"
              sizeLabel="300×250 / Vertical"
            />
          </div>
        </div>

        {/* Footer Lazy Horizontal Ad Unit */}
        <div className="mt-6 pt-6 border-t border-paper-border dark:border-graphite-border">
          <AdSlot
            testId="shell-footer-ad"
            location="footer-lazy-horizontal"
            load="lazy"
            slot={AD_SLOTS.horizontal}
            format="horizontal"
            variant="horizontal"
            title="Footer Banner"
            sizeLabel="728×90 / 320×100"
          />
        </div>
      </main>

      <footer
        className={`border-t border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface ${
          stickyAnchorDismissed ? '' : 'pb-[108px] md:pb-[152px]'
        }`.trim()}
      >
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-paper-muted dark:text-graphite-muted sm:px-6">
          <div className="flex items-center gap-2">
            <span className="font-medium text-paper-ink dark:text-graphite-ink">Study Break</span>
            <span aria-hidden="true">·</span>
            <span>Quiet desk resets</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
            <a href="/" className="hover:underline">All games</a>
            <a href="/color-tile/" className="hover:underline">Color Tile</a>
            <a href="/leaderboard/" className="hover:underline">Leaderboard</a>
            <a href="/how-to-play/" className="hover:underline">How to Play</a>
            <a href="/llms.txt" className="hover:underline">llms.txt</a>
            <button
              type="button"
              data-testid="ad-dummy-toggle-btn"
              onClick={() => setDummyAdsOn(setDummyContainersEnabled(!dummyAdsOn))}
              className="rounded-md border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2 py-0.5 text-[11px] font-medium text-paper-ink dark:text-graphite-ink hover:opacity-85 transition-opacity"
            >
              {dummyAdsOn ? 'Ad Boxes: On' : 'Ad Boxes: Off'}
            </button>
            <span>v5.5.0</span>
          </div>
        </div>
      </footer>

      {!stickyAnchorDismissed && (
        <div
          data-testid="sticky-bottom-anchor"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-paper-border dark:border-graphite-border bg-paper-surface/95 dark:bg-graphite-surface/95 backdrop-blur px-2.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-sm"
        >
          <div className="mx-auto flex w-full max-w-[780px] items-start gap-2">
            <AdSlot
              testId="sticky-bottom-anchor-ad"
              location="sticky-bottom-anchor"
              slot={AD_SLOTS.horizontal}
              format="horizontal"
              variant="anchor"
              title="Sticky Anchor Banner"
              sizeLabel="728×90 / 320×50"
              className="flex-1"
            />
            <button
              type="button"
              data-testid="sticky-ad-dismiss-btn"
              onClick={() => setStickyAnchorDismissed(true)}
              aria-label="Hide bottom advertisement"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink transition-colors"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Studio Menu Drawer (StudioDrawer bottom sheet on mobile) */}
      <StudioDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="Study Break"
        titleId="mobile-menu-drawer-title"
        testId="mobile-menu-drawer"
        closeButtonTestId="mobile-menu-close-btn"
        maxWidthClass="md:w-[min(86vw,340px)]"
      >
        <div className="space-y-5">
              {/* Study Break XP & Streak */}
              <div
                data-testid="mobile-study-break-stats"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-paper-ink dark:text-graphite-ink">
                    <Coffee className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Level {sbLevel.level}</span>
                    <span className="font-mono text-[11px] text-paper-muted dark:text-graphite-muted">
                      ({sbProfile.xp} XP)
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-amber-700 dark:text-amber-400">
                    <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                    {sbProfile.dailyStreak || 0}d streak
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-border dark:bg-graphite-border">
                  <div
                    className="h-full rounded-full bg-pigment-green transition-[width] duration-300"
                    style={{ width: `${sbLevel.pct}%` }}
                  />
                </div>
              </div>

              {/* All Games */}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                  All games
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {MOBILE_ALL_GAMES.map((item) => {
                    const active = item.key === routeKey;
                    return (
                      <a
                        key={item.key}
                        href={item.href}
                        onClick={() => {
                          setMobileMenuOpen(false);
                          trackUsageAction('nav_game_clicked', {
                            target_key: item.key,
                            from_route: routeKey,
                          });
                        }}
                        className={`flex min-h-[38px] items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold ${
                          active
                            ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                            : 'bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink'
                        }`}
                      >
                        <span>{item.label}</span>
                      </a>
                    );
                  })}
                </div>
              </div>

              {/* Difficulty */}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                  Classic difficulty
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { key: 'easy', label: 'Easy (2)' },
                    { key: 'medium', label: 'Med (4)' },
                    { key: 'hard', label: 'Hard (6)' },
                  ].map((d) => (
                    <button
                      key={d.key}
                      type="button"
                      data-testid={`mobile-difficulty-${d.key}`}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        if (routeKey === 'classic') {
                          window.dispatchEvent(new CustomEvent('ct-set-difficulty', { detail: { difficulty: d.key } }));
                        } else {
                          window.location.href = `/color-tile/?difficulty=${d.key}`;
                        }
                      }}
                      className="min-h-[38px] rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 py-1.5 text-xs font-semibold"
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Actions: Vault, Guide, Focus, 3D/2D, Sound */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                  Desk tools
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setVaultOpen(true);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
                  >
                    <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Vault ({(vault.hints || 0) + (vault.shields || 0) + (vault.boosters || 0)})</span>
                  </button>

                  <button
                    type="button"
                    data-testid="mobile-guide-btn"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setOnboardingSource('manual');
                      setOnboardingOpen(true);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2 text-xs font-semibold"
                  >
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Lumi Guide</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      window.dispatchEvent(new CustomEvent('ct-toggle-focus'));
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2 text-xs font-semibold"
                  >
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Focus Mode</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      window.dispatchEvent(new CustomEvent('ct-toggle-view-mode'));
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2 text-xs font-semibold"
                  >
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>3D / 2D Lite</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2 text-xs font-semibold"
                  >
                    {muted ? <VolumeX className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{muted ? 'Unmute' : 'Sound On'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setProfileOpen(true);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2 text-xs font-semibold"
                  >
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{auth?.isAuthenticated ? 'Profile' : 'Sign In'}</span>
                  </button>
                </div>

                {routeKey === 'classic' && (
                  <button
                    type="button"
                    onClick={toggleAutoNext}
                    data-testid="auto-next-toggle"
                    aria-pressed={autoNext}
                    className={`mt-1 w-full inline-flex min-h-[40px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      autoNext
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink'
                    }`}
                  >
                    <span>Auto-Next on Win (0.95s)</span>
                    <span className="font-mono text-[11px]">{autoNext ? 'On' : 'Off'}</span>
                  </button>
                )}
              </div>

              {/* Theme: Light / Dark / Auto */}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                  Theme
                </div>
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
                      className={`min-h-[38px] rounded-xl border px-2 py-1.5 text-xs font-semibold ${
                        opt.active
                          ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg border-transparent'
                          : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
        </div>
      </StudioDrawer>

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
    </div>
  );
}
