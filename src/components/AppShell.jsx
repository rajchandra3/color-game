import React, { useEffect, useState } from 'react';
import { Gift, Moon, Sun, User, Volume2, VolumeX } from 'lucide-react';
import { useTheme } from '../hooks/useTheme.js';
import { AD_SLOTS, initAds } from '../services/adsManager.js';
import { initAnalytics, startSessionMilestones, trackEvent } from '../services/analytics.js';
import { configureH5Ads, initH5AdsPlacement } from '../services/h5Ads.js';
import { loadVault, readLocalVault } from '../services/rewardsVault.js';
import { isSoundMuted, setSoundMuted } from '../services/sound.js';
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
  const [vault, setVault] = useState(() => readLocalVault());

  useEffect(() => {
    initAnalytics({ contentGroup, appVersion: '2.3.0' });
    initAds({ trigger: 'boot' });
    initH5AdsPlacement();
    const stopMilestones = startSessionMilestones();

    const onVaultChange = (e) => {
      if (e?.detail) setVault(e.detail);
    };
    const onOpenVault = () => setVaultOpen(true);
    window.addEventListener('ct-vault-change', onVaultChange);
    window.addEventListener('ct-open-vault', onOpenVault);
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
    };
  }, [contentGroup]);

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
      {/* Studio Top Bar: single-row mobile header + horizontally scrollable >=44px mode tabs */}
      <header className="border-b border-paper-border dark:border-graphite-border bg-paper-surface/95 dark:bg-graphite-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1520px] flex-col gap-2 px-3 py-2.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-2">
            <a
              href="/"
              className="flex min-h-[44px] items-center gap-2 font-display text-base font-bold tracking-tight text-paper-ink dark:text-graphite-ink shrink-0"
            >
              <span className="grid grid-cols-3 gap-0.5 rounded-md border border-paper-border dark:border-graphite-border p-1" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-sm bg-pigment-red" />
                <span className="h-2.5 w-2.5 rounded-sm bg-pigment-green" />
                <span className="h-2.5 w-2.5 rounded-sm bg-pigment-blue" />
              </span>
              <span>Color Tile</span>
              <span className="rounded border border-paper-border dark:border-graphite-border px-1.5 py-0.5 font-mono text-[10px] font-medium text-paper-muted dark:text-graphite-muted">
                3D
              </span>
            </a>

            <div className="flex items-center gap-1.5 lg:hidden">
              <button
                type="button"
                onClick={() => setVaultOpen(true)}
                aria-label="Open Power-Up Vault"
                data-testid="mobile-header-vault-btn"
                className="inline-flex h-11 items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300"
              >
                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-mono tabular-nums">
                  {(vault.hints || 0) + (vault.shields || 0) + (vault.boosters || 0)}
                </span>
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
                aria-pressed={muted}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
              >
                {muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to Warm Paper light theme' : 'Switch to Graphite dark theme'}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
              >
                {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
              </button>

              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 text-xs font-semibold text-paper-ink dark:text-graphite-ink"
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{auth?.isAuthenticated ? 'Profile' : 'Sign In'}</span>
              </button>
            </div>
          </div>

          <nav
            aria-label="Primary navigation"
            className="w-full overflow-x-auto scroll-px-3 lg:w-auto"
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

          <div className="hidden lg:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setVaultOpen(true)}
              data-testid="header-vault-btn"
              aria-label="Open Power-Up Vault"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 transition-colors"
            >
              <Gift className="h-3.5 w-3.5" aria-hidden="true" />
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
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{auth?.isAuthenticated ? 'Profile' : 'Sign In'}</span>
            </button>
          </div>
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
            <span>v2.3.0</span>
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
    </div>
  );
}
