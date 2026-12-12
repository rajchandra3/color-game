import React, { useEffect, useState } from 'react';
import {
  Eye,
  Flame,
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
import { useTheme } from '../hooks/useTheme.js';
import { AD_SLOTS, initAds } from '../services/adsManager.js';
import { initAnalytics, startSessionMilestones, trackEvent } from '../services/analytics.js';
import { configureH5Ads, initH5AdsPlacement } from '../services/h5Ads.js';
import { loadVault, readLocalVault } from '../services/rewardsVault.js';
import { isSoundMuted, setSoundMuted } from '../services/sound.js';
import { OnboardingGuide } from './OnboardingGuide.jsx';
import { PowerUpVaultModal, VaultRailCard } from './PowerUpVault.jsx';
import { ProfileDrawer } from './ProfileDrawer.jsx';
import { PromoCard } from './PromoCard.jsx';

const NAV_ITEMS = [
  { href: '/', key: 'classic', label: 'Classic' },
  { href: '/daily/', key: 'daily', label: 'Daily' },
  { href: '/blitz/', key: 'blitz', label: 'Blitz 60s' },
  { href: '/leaderboard/', key: 'leaderboard', label: 'Leaderboard' },
  { href: '/how-to-play/', key: 'how-to-play', label: 'Color Lab' },
];

export function AppShell({
  routeKey = 'classic',
  contentGroup = 'color_tile_classic',
  auth,
  localSessionStats,
  children,
}) {
  const { theme, isDark, isOverride, toggleTheme, setThemeScheme, resetToAutoTheme } = useTheme();
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [profileOpen, setProfileOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingSource, setOnboardingSource] = useState('manual');
  const [vault, setVault] = useState(() => readLocalVault());

  useEffect(() => {
    initAnalytics({ contentGroup, appVersion: '2.5.0' });
    initH5AdsPlacement();
    initAds({ trigger: 'boot' });
    const stopMilestones = startSessionMilestones();

    const onVaultChange = (e) => {
      if (e?.detail) setVault(e.detail);
    };
    const onOpenVault = () => setVaultOpen(true);
    const onOpenOnboarding = () => {
      setOnboardingSource('manual');
      setOnboardingOpen(true);
    };
    window.addEventListener('ct-vault-change', onVaultChange);
    window.addEventListener('ct-open-vault', onOpenVault);
    window.addEventListener('ct-open-onboarding', onOpenOnboarding);
    loadVault({ syncRemote: true, bestStreak: localSessionStats?.streak || 0 })
      .then(setVault)
      .catch(() => {});

    if ('serviceWorker' in navigator && window.location.hostname === 'color-tile.rajchandra.me') {
      navigator.serviceWorker.register('/serviceWorker.js').catch(() => {});
    }
    return () => {
      stopMilestones();
      window.removeEventListener('ct-vault-change', onVaultChange);
      window.removeEventListener('ct-open-vault', onOpenVault);
      window.removeEventListener('ct-open-onboarding', onOpenOnboarding);
    };
  }, [contentGroup, routeKey]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleToggleMute = () => {
    const next = !muted;
    setSoundMuted(next);
    setMuted(next);
    configureH5Ads({ sound: next ? 'off' : 'on' });
  };

  const handleSignIn = () => {
    trackEvent('sign_in_clicked', { route: routeKey });
    auth?.signIn?.();
  };

  return (
    <div className="min-h-dvh flex flex-col bg-paper-bg text-paper-ink dark:bg-graphite-bg dark:text-graphite-ink">
      {/* Studio Top Bar: slim 48px mobile bar [Logo | Score/Streak | Menu] + full desktop studio header */}
      <header className="border-b border-paper-border dark:border-graphite-border bg-paper-surface/95 dark:bg-graphite-surface/95 backdrop-blur">
        <div className="mx-auto flex h-12 lg:h-auto max-w-[1520px] items-center justify-between gap-2 px-3 lg:py-2.5 sm:px-6">
          <a
            href="/"
            className="flex items-center gap-1.5 sm:gap-2 font-display text-sm sm:text-base font-bold tracking-tight text-paper-ink dark:text-graphite-ink shrink-0"
          >
            <span className="grid grid-cols-3 gap-0.5 rounded-md border border-paper-border dark:border-graphite-border p-1" aria-hidden="true">
              <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-sm bg-pigment-red" />
              <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-sm bg-pigment-green" />
              <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-sm bg-pigment-blue" />
            </span>
            <span>Color Tile</span>
            <span className="rounded border border-paper-border dark:border-graphite-border px-1.5 py-0.5 font-mono text-[10px] font-medium text-paper-muted dark:text-graphite-muted">
              3D
            </span>
          </a>

          {/* Mobile (< lg) live score/streak pill + single Menu button */}
          <div className="flex lg:hidden items-center gap-2 shrink-0">
            <div
              data-testid="mobile-score-pill"
              className="inline-flex h-8 items-center gap-2 rounded-full border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2.5 font-mono text-[11px] font-semibold tabular-nums text-paper-ink dark:text-graphite-ink"
            >
              <span>{localSessionStats?.score ?? 0} pts</span>
              <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                <Flame className="h-3 w-3" aria-hidden="true" />
                {localSessionStats?.streak ?? 0}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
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
            className="hidden lg:block w-auto"
          >
            <ul className="flex flex-nowrap items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = item.key === routeKey;
                return (
                  <li key={item.key} className="flex-none">
                    <a
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`inline-flex min-h-[36px] items-center whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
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
              <span className="rounded-full bg-paper-card dark:bg-graphite-card px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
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
              onClick={toggleTheme}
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

      {/* Main Layout: Desktop (>=1280px) 3-column [260px | Stage | 300px]; Mobile (<1280px) stage-first above the fold */}
      <main className="mx-auto w-full max-w-[1520px] flex-1 px-3 py-3 sm:px-6 sm:py-6">
        {/* Desktop (>=1280px) Top Horizontal Leaderboard */}
        <div className="hidden xl:block mb-5">
          <div
            className="ad-slot"
            data-ad-managed="true"
            data-ad-load="eager"
            data-ad-location="desktop-top-leaderboard"
            data-ad-slot={AD_SLOTS.horizontal}
            data-ad-min-width="1280"
            data-ad-format="horizontal"
          >
            <div className="ad-frame" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[260px_minmax(0,1fr)_300px] xl:items-start">
          {/* Desktop (>=1280px) Left Rail (260px): Eager + Lazy */}
          <aside className="hidden xl:flex flex-col gap-5" aria-label="Left studio rail">
            <div
              className="ad-slot"
              data-ad-managed="true"
              data-ad-load="eager"
              data-ad-location="desktop-left-rail-primary"
              data-ad-slot={AD_SLOTS.desktopRail}
              data-ad-min-width="1280"
              data-ad-format="vertical"
            >
              <div className="ad-frame" />
            </div>

            <div
              className="ad-slot"
              data-ad-managed="true"
              data-ad-load="lazy"
              data-ad-location="desktop-left-rail-lazy"
              data-ad-slot={AD_SLOTS.desktopRail}
              data-ad-min-width="1280"
              data-ad-format="vertical"
            >
              <div className="ad-frame" />
            </div>
          </aside>

          {/* Center Stage */}
          <div className="min-w-0 space-y-6">
            {children}

            {/* Mobile (<1280px) Padded Action-Unlocked Post-Run Slot (>=24px below controls, zero overlap) */}
            <div className="xl:hidden mt-6 pt-6 border-t border-paper-border dark:border-graphite-border">
              <div
                className="ad-slot"
                data-ad-managed="true"
                data-ad-load="action"
                data-ad-location="mobile-post-run"
                data-ad-slot={AD_SLOTS.horizontal}
                data-ad-max-width="1279"
                data-ad-format="horizontal"
              >
                <div className="ad-frame" />
              </div>
            </div>

            {/* Mobile (<1280px) Power-Up Vault + Shuffled Promo Spotlight */}
            <div className="xl:hidden space-y-4">
              <VaultRailCard vault={vault} onOpen={() => setVaultOpen(true)} />
              <PromoCard route={routeKey} />
            </div>

            {/* Below-stage Horizontal Ad Unit */}
            <div className="mt-6 pt-6 border-t border-paper-border dark:border-graphite-border">
              <div
                className="ad-slot"
                data-ad-managed="true"
                data-ad-load="eager"
                data-ad-location="below-stage-horizontal"
                data-ad-slot={AD_SLOTS.horizontal}
                data-ad-format="horizontal"
              >
                <div className="ad-frame" />
              </div>
            </div>
          </div>

          {/* Desktop (>=1280px) Right Rail (300px): VaultRailCard + Shuffled PromoCard + Eager + Lazy */}
          <div className="hidden xl:flex flex-col gap-5">
            <VaultRailCard vault={vault} onOpen={() => setVaultOpen(true)} />
            <PromoCard route={routeKey} />

            <div
              className="ad-slot"
              data-ad-managed="true"
              data-ad-load="eager"
              data-ad-location="desktop-right-rail"
              data-ad-slot={AD_SLOTS.desktopRail}
              data-ad-min-width="1280"
              data-ad-format="vertical"
            >
              <div className="ad-frame" />
            </div>

            <div
              className="ad-slot"
              data-ad-managed="true"
              data-ad-load="lazy"
              data-ad-location="desktop-right-rail-lazy"
              data-ad-slot={AD_SLOTS.desktopRail}
              data-ad-min-width="1280"
              data-ad-format="vertical"
            >
              <div className="ad-frame" />
            </div>
          </div>
        </div>

        {/* Footer Lazy Horizontal Ad Unit */}
        <div className="mt-6 pt-6 border-t border-paper-border dark:border-graphite-border">
          <div
            className="ad-slot"
            data-ad-managed="true"
            data-ad-load="lazy"
            data-ad-location="footer-lazy-horizontal"
            data-ad-slot={AD_SLOTS.horizontal}
            data-ad-format="horizontal"
          >
            <div className="ad-frame" />
          </div>
        </div>
      </main>

      <footer className="border-t border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface">
        <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-paper-muted dark:text-graphite-muted sm:px-6">
          <div className="flex items-center gap-3">
            <span>Color Tile 3D Studio</span>
            <span aria-hidden="true">·</span>
            <span>Built by Raj Chandra</span>
          </div>
          <div className="flex items-center gap-3 font-mono tabular-nums">
            <a href="/how-to-play/" className="hover:underline">Color Lab</a>
            <a href="/leaderboard/" className="hover:underline">Leaderboard</a>
            <span>v2.5.0</span>
          </div>
        </div>
      </footer>

      {/* Mobile Slide-Over Studio Menu Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Studio Menu"
            data-testid="mobile-menu-drawer"
            className="relative z-10 flex h-full w-[min(86vw,340px)] flex-col bg-paper-card dark:bg-graphite-card border-l border-paper-border dark:border-graphite-border shadow-2xl overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-paper-border dark:border-graphite-border px-4 py-3.5">
              <span className="font-display text-base font-bold">Studio Menu</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close Studio Menu"
                data-testid="mobile-menu-close-btn"
                className="rounded-lg p-1.5 text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 p-4">
              {/* Modes */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                  Modes
                </div>
                <div className="grid grid-cols-1 gap-1">
                  {NAV_ITEMS.map((item) => {
                    const active = item.key === routeKey;
                    return (
                      <a
                        key={item.key}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex min-h-[40px] items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold ${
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
                <div className="text-[11px] font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                  Classic Difficulty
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
                          window.location.href = `/?difficulty=${d.key}`;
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
                <div className="text-[11px] font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                  Studio Tools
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
              </div>

              {/* Theme: Light / Dark / Auto */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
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
          </aside>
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
    </div>
  );
}
