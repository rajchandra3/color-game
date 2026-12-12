import React, { useEffect, useState } from 'react';
import { Moon, Sun, User, Volume2, VolumeX } from 'lucide-react';
import { useTheme } from '../hooks/useTheme.js';
import { AD_SLOTS, initAds } from '../services/adsManager.js';
import { initAnalytics } from '../services/analytics.js';
import { isSoundMuted, setSoundMuted } from '../services/sound.js';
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

  useEffect(() => {
    initAnalytics({ contentGroup, appVersion: '2.0.0' });
    initAds({ trigger: 'boot' });

    if ('serviceWorker' in navigator && window.location.hostname === 'color-tile.rajchandra.me') {
      navigator.serviceWorker.register('/serviceWorker.js').catch(() => {});
    }
  }, [contentGroup]);

  const handleToggleMute = () => {
    const next = !muted;
    setSoundMuted(next);
    setMuted(next);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-paper-bg text-paper-ink dark:bg-graphite-bg dark:text-graphite-ink">
      {/* Studio Top Bar */}
      <header className="border-b border-paper-border dark:border-graphite-border bg-paper-surface/95 dark:bg-graphite-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a
            href="/"
            className="flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-paper-ink dark:text-graphite-ink"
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

          <nav aria-label="Primary navigation" className="order-3 w-full overflow-x-auto pb-1 sm:order-2 sm:w-auto sm:pb-0">
            <ul className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = item.key === routeKey;
                return (
                  <li key={item.key} className="shrink-0">
                    <a
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`inline-flex items-center rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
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

          <div className="order-2 flex items-center gap-1.5 sm:order-3">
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

      {/* Main Layout: Stage + Desktop (>=1200px) 300px Non-Sticky Rail */}
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
          <div className="min-w-0 space-y-6">
            {children}

            {/* Mobile (<1200px) Padded Action-Unlocked Post-Run Slot (>=24px below controls, zero overlap) */}
            <div className="xl:hidden mt-6 pt-6 border-t border-paper-border dark:border-graphite-border">
              <div
                className="ad-slot"
                data-ad-managed="true"
                data-ad-load="action"
                data-ad-location="mobile-post-run"
                data-ad-slot={AD_SLOTS.horizontal}
                data-ad-max-width="1199"
                data-ad-format="horizontal"
              >
                <div className="ad-frame" />
              </div>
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

          {/* Non-sticky 300px Desktop Rail (>= 1200px) */}
          <div className="space-y-4">
            <PromoCard route={routeKey} />

            <div className="hidden xl:block">
              <div
                className="ad-slot"
                data-ad-managed="true"
                data-ad-load="eager"
                data-ad-location="desktop-right-rail"
                data-ad-slot={AD_SLOTS.desktopRail}
                data-ad-min-width="1200"
                data-ad-format="vertical"
              >
                <div className="ad-frame" />
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-paper-muted dark:text-graphite-muted sm:px-6">
          <div className="flex items-center gap-3">
            <span>Color Tile 3D Studio</span>
            <span aria-hidden="true">·</span>
            <span>Built by Raj Chandra</span>
          </div>
          <div className="flex items-center gap-3 font-mono tabular-nums">
            <a href="/how-to-play/" className="hover:underline">Color Lab</a>
            <a href="/leaderboard/" className="hover:underline">Leaderboard</a>
            <span>v2.0.0</span>
          </div>
        </div>
      </footer>

      <ProfileDrawer
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        user={auth?.user}
        isAuthenticated={auth?.isAuthenticated}
        onSignIn={auth?.signIn}
        onSignOut={auth?.signOut}
        localSessionStats={localSessionStats}
      />
    </div>
  );
}
