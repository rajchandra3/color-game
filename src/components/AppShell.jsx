import React, { useEffect, useState } from 'react';
import { Gift, HelpCircle, Moon, Sun, User, Volume2, VolumeX } from 'lucide-react';
import { useTheme } from '../hooks/useTheme.js';
import { AD_SLOTS, initAds } from '../services/adsManager.js';
import { initAnalytics, startSessionMilestones, trackEvent } from '../services/analytics.js';
import { configureH5Ads, initH5AdsPlacement } from '../services/h5Ads.js';
import { shouldAutoShowOnboarding } from '../services/onboarding.js';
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
  const { isDark, toggleTheme } = useTheme();
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [profileOpen, setProfileOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingSource, setOnboardingSource] = useState('manual');
  const [vault, setVault] = useState(() => readLocalVault());

  useEffect(() => {
    initAnalytics({ contentGroup, appVersion: '2.4.1' });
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

    let onboardingTimer = null;
    if (shouldAutoShowOnboarding({ routeKey })) {
      onboardingTimer = window.setTimeout(() => {
        setOnboardingSource('auto');
        setOnboardingOpen(true);
      }, 350);
    }

    if ('serviceWorker' in navigator && window.location.hostname === 'color-tile.rajchandra.me') {
      navigator.serviceWorker.register('/serviceWorker.js').catch(() => {});
    }
    return () => {
      stopMilestones();
      if (onboardingTimer !== null) window.clearTimeout(onboardingTimer);
      window.removeEventListener('ct-vault-change', onVaultChange);
      window.removeEventListener('ct-open-vault', onOpenVault);
      window.removeEventListener('ct-open-onboarding', onOpenOnboarding);
    };
  }, [contentGroup, routeKey]);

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
      {/* Studio Top Bar: single-row responsive header + >=44px mode tabs */}
      <header className="border-b border-paper-border dark:border-graphite-border bg-paper-surface/95 dark:bg-graphite-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-y-2 gap-x-2 px-3 py-2.5 sm:px-6 lg:flex-nowrap">
          <a
            href="/"
            className="order-1 flex min-h-[40px] items-center gap-1.5 sm:gap-2 font-display text-sm sm:text-base font-bold tracking-tight text-paper-ink dark:text-graphite-ink shrink-0"
          >
            <span className="grid grid-cols-3 gap-0.5 rounded-md border border-paper-border dark:border-graphite-border p-1" aria-hidden="true">
              <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-sm bg-pigment-red" />
              <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-sm bg-pigment-green" />
              <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-sm bg-pigment-blue" />
            </span>
            <span>Color Tile</span>
            <span className="hidden sm:inline-flex rounded border border-paper-border dark:border-graphite-border px-1.5 py-0.5 font-mono text-[10px] font-medium text-paper-muted dark:text-graphite-muted">
              3D
            </span>
          </a>

          <div className="order-2 lg:order-3 flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setOnboardingSource('manual');
                setOnboardingOpen(true);
              }}
              data-testid="onboarding-guide-btn"
              aria-label="Open Lumi Interactive Guide"
              className="inline-flex h-9 w-8 sm:w-auto sm:px-2.5 items-center justify-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-xs font-semibold text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink transition-colors"
            >
              <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Guide</span>
            </button>

            <button
              type="button"
              onClick={() => setVaultOpen(true)}
              data-testid="header-vault-btn"
              aria-label="Open Power-Up Vault"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-1.5 sm:px-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 transition-colors shrink-0"
            >
              <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Vault</span>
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
              className="inline-flex h-9 w-8 sm:w-9 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink transition-colors"
            >
              {muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to Warm Paper light theme' : 'Switch to Graphite dark theme'}
              data-testid="theme-toggle-btn"
              className="inline-flex h-9 w-8 sm:w-9 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink transition-colors"
            >
              {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              data-testid="profile-drawer-btn"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2 sm:px-3 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors shrink-0 whitespace-nowrap"
            >
              <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{auth?.isAuthenticated ? 'Profile' : 'Sign In'}</span>
            </button>
          </div>

          <nav
            aria-label="Primary navigation"
            className="order-3 w-full overflow-x-auto scroll-px-3 lg:order-2 lg:w-auto"
            style={{ scrollSnapType: 'inline proximity' }}
          >
            <ul className="flex flex-nowrap items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = item.key === routeKey;
                return (
                  <li key={item.key} className="flex-none" style={{ scrollSnapAlign: 'start' }}>
                    <a
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`inline-flex min-h-[44px] lg:min-h-[36px] items-center whitespace-nowrap rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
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
        </div>
      </header>

      {/* Main Layout: Desktop (>=1280px) 3-column [260px | Stage | 300px]; Mobile (<1280px) single-column */}
      <main className="mx-auto w-full max-w-[1520px] flex-1 px-3 py-4 sm:px-6 sm:py-6">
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

        {/* Mobile (<1280px) Compact Top Horizontal (>=16px above stage) */}
        <div className="xl:hidden mb-4">
          <div
            className="ad-slot"
            data-ad-managed="true"
            data-ad-load="eager"
            data-ad-location="mobile-top-horizontal"
            data-ad-slot={AD_SLOTS.horizontal}
            data-ad-max-width="1279"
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
            <span>v2.4.1</span>
          </div>
        </div>
      </footer>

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
