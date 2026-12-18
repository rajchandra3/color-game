import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
} from 'lucide-react';
import { AdSlot } from '../components/AdSlot.jsx';
import { AppShell } from '../components/AppShell.jsx';
import { CgpaWelcomeBanner } from '../components/CgpaWelcomeBanner.jsx';
import {
  GAME_CATEGORIES,
  STUDY_BREAK_GAMES,
  filterGames,
} from '../config/gamesCatalog.js';
import { HUB_FAQS } from '../config/seoMetadata.js';
import { useAuth } from '../hooks/useAuth.js';
import { AD_SLOTS } from '../services/adsManager.js';
import { trackEvent, trackUsageAction } from '../services/analytics.js';
import { playClickSound } from '../services/sound.js';

const CATEGORY_LABELS = {
  all: 'All',
  '3d': '3D',
  puzzle: 'Puzzle',
  zen: 'Zen',
  reflex: 'Reflex',
};

const VALID_CATEGORIES = new Set(['all', '3d', 'puzzle', 'zen', 'reflex']);

function readInitialCategory() {
  if (typeof window === 'undefined') return 'all';
  const raw = new URLSearchParams(window.location.search).get('category');
  return raw && VALID_CATEGORIES.has(raw) ? raw : 'all';
}

export function HubPage() {
  const auth = useAuth();
  const [activeCategory, setActiveCategory] = useState(() => readInitialCategory());
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef(null);

  const filteredGames = useMemo(
    () => filterGames({ category: activeCategory, query: searchQuery }),
    [activeCategory, searchQuery]
  );

  const handleLaunchGame = (game, source) => {
    playClickSound();
    trackEvent('hub_game_selected', {
      game_id: game.id,
      source,
      category: game.category,
    });
  };

  const handleSearchSubmit = (event) => {
    if (event.nativeEvent?.isComposing) return;
    event.preventDefault();
    searchInputRef.current?.blur?.();
    trackUsageAction('hub_search_submitted', {
      category: activeCategory,
      result_count: filteredGames.length,
    });
  };

  const handleClearSearch = () => {
    playClickSound();
    setSearchQuery('');
    searchInputRef.current?.focus?.();
    trackUsageAction('hub_search_cleared', { category: activeCategory });
  };

  const handleResetFilters = () => {
    playClickSound();
    setSearchQuery('');
    setActiveCategory('all');
    trackUsageAction('hub_filters_reset');
  };

  return (
    <AppShell
      routeKey="hub"
      contentGroup="gaming_hub"
      showVaultRail={false}
      auth={auth}
    >
      <div className="space-y-10 pt-1 sm:pt-2">
        <CgpaWelcomeBanner />

        {/* Unboxed Home-Screen App Launcher: Quiet Search + Neutral Filter Strip + Full-Bleed Squircle App Grid */}
        <section data-testid="hub-arcade-grid" className="space-y-5">
          <h1 className="sr-only">Gaming Hub</h1>

          <div data-testid="hub-app-launcher" className="space-y-3">
            <div role="search" aria-label="Search games">
              <form action="/" method="GET" onSubmit={handleSearchSubmit}>
                <label htmlFor="hub-game-search" className="sr-only">
                  Search games
                </label>
                <div className="relative flex items-center">
                  <Search
                    strokeWidth={1.5}
                    className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--ink-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    id="hub-game-search"
                    data-testid="hub-search-input"
                    type="search"
                    name="q"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search games"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="search"
                    className="gh-hub-search-input h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-10 pr-10 text-base sm:text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] transition-colors"
                  />
                  {searchQuery.length > 0 && (
                    <button
                      type="button"
                      data-testid="hub-search-clear"
                      onClick={handleClearSearch}
                      aria-label="Clear search"
                      className="sb-touch-hit absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
                    >
                      <X strokeWidth={1.5} className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div
              role="tablist"
              aria-label="Filter games by category"
              className="gh-hub-tablist flex items-center gap-1 overflow-x-auto"
            >
              {GAME_CATEGORIES.map((cat) => {
                const active = activeCategory === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`category-tab-${cat.key}`}
                    onClick={() => {
                      playClickSound();
                      setActiveCategory(cat.key);
                      trackUsageAction('hub_category_filtered', { category: cat.key });
                    }}
                    className={`gh-hub-tab sb-touch-hit flex-none inline-flex h-8 items-center rounded-lg px-3 text-[13px] font-medium transition-colors ${
                      active
                        ? 'bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                        : 'text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredGames.length > 0 ? (
            <div
              data-testid="hub-app-grid"
              className="grid grid-cols-3 min-[360px]:grid-cols-4 md:grid-cols-6 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-7 pt-1"
            >
              {filteredGames.map((game) => (
                <article
                  key={game.id}
                  data-testid={`game-card-${game.id}`}
                  className="flex flex-col items-center"
                >
                  <a
                    href={game.href}
                    aria-label={game.title}
                    data-testid={`play-game-${game.id}`}
                    onClick={() =>
                      handleLaunchGame(
                        game,
                        searchQuery.trim() ? 'app_search' : 'arcade_grid'
                      )
                    }
                    className="gh-app-shortcut group flex w-full flex-col items-center rounded-xl py-0.5 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)]"
                  >
                    <div className="gh-app-squircle h-16 w-16 sm:h-[72px] sm:w-[72px] md:h-[76px] md:w-[76px] shrink-0 rounded-[16px] sm:rounded-[18px]">
                      <img
                        src={game.iconSrc}
                        alt=""
                        width="76"
                        height="76"
                        decoding="async"
                        draggable={false}
                        className="block h-full w-full object-cover select-none"
                      />
                    </div>

                    <span className="mt-2 block max-w-full text-xs leading-4 font-normal text-[var(--ink-primary)] min-[360px]:whitespace-nowrap">
                      {game.shortTitle || game.title}
                    </span>
                  </a>
                </article>
              ))}
            </div>
          ) : (
            <div
              data-testid="hub-empty-state"
              className="flex flex-col items-center justify-center py-12 text-center space-y-3"
            >
              <p className="text-sm text-[var(--ink-muted)]">
                {searchQuery.trim()
                  ? `No games match "${searchQuery.trim()}"${
                      activeCategory !== 'all'
                        ? ` in ${CATEGORY_LABELS[activeCategory] || activeCategory}`
                        : ''
                    }`
                  : 'No games in this category'}
              </p>
              <button
                type="button"
                data-testid="hub-search-reset"
                onClick={handleResetFilters}
                className="inline-flex h-9 items-center rounded-lg bg-[var(--ink-primary)] px-3.5 text-xs font-medium text-[var(--bg-canvas)] hover:opacity-90 transition-opacity"
              >
                Show all games
              </button>
            </div>
          )}

          <p className="sr-only" role="status" aria-live="polite" data-testid="hub-filter-status">
            {`${filteredGames.length} of ${STUDY_BREAK_GAMES.length} games shown`}
          </p>
        </section>

        {/* Policy-Safe Mid-Hub Horizontal Google AdSense Slot */}
        <div className="ad-section-wrap my-6 py-4 border-y border-[var(--border-hairline)]">
          <AdSlot
            testId="hub-mid-ad"
            location="hub-mid-horizontal"
            load="eager"
            slot={AD_SLOTS.horizontal}
            format="horizontal"
            variant="horizontal"
          />
        </div>

        {/* Common Questions (AEO / Visible FAQ matching FAQPage JSON-LD — unboxed, calm rhythm) */}
        <section
          data-testid="hub-faq-section"
          aria-labelledby="hub-faq-heading"
          className="border-t border-[var(--border-hairline)] pt-8 space-y-4"
        >
          <h2
            id="hub-faq-heading"
            className="font-display text-base sm:text-lg font-medium tracking-tight text-[var(--ink-primary)]"
          >
            Common questions
          </h2>

          <div className="divide-y divide-[var(--border-hairline)]">
            {HUB_FAQS.map((faq, idx) => (
              <details
                key={faq.question}
                open={idx === 0}
                className="group py-3 first:pt-1 last:pb-1"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-normal text-[var(--ink-primary)]">
                  <span>{faq.question}</span>
                  <span
                    aria-hidden="true"
                    className="font-mono text-xs text-[var(--ink-muted)] transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-2 max-w-[65ch] text-xs sm:text-sm leading-relaxed text-[var(--ink-muted)]">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
