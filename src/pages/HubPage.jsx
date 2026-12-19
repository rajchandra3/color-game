import React, { useMemo, useRef, useState } from 'react';
import {
  Clock,
  Gamepad2,
  Play,
  Search,
  Star,
  X,
} from 'lucide-react';
import { AdSlot } from '../components/AdSlot.jsx';
import { AppShell } from '../components/AppShell.jsx';
import { CgpaWelcomeBanner } from '../components/CgpaWelcomeBanner.jsx';
import {
  GAME_CATEGORIES,
  STUDY_BREAK_GAMES,
  filterGames,
  filterGamesByCategory,
  getFeaturedGameOfDay,
  getRecentlyPlayed,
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

function formatGameCategoryMeta(game) {
  const catLabel = CATEGORY_LABELS[game.category] || game.category;
  return game.is3D ? `3D · ${catLabel}` : catLabel;
}

function HeroGamepadIllustration() {
  return (
    <svg
      viewBox="0 0 180 132"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="h-24 w-32 sm:h-28 sm:w-40 md:h-32 md:w-44 shrink-0 select-none drop-shadow-[0_6px_12px_rgba(24,43,73,0.16)]"
    >
      {/* Sparkles & playful dots */}
      <path
        d="M24 22L26.4 27.6L32 30L26.4 32.4L24 38L21.6 32.4L16 30L21.6 27.6L24 22Z"
        fill="#FFC943"
      />
      <path
        d="M156 18L158 22.8L163 24.8L158 26.8L156 31.6L154 26.8L149 24.8L154 22.8L156 18Z"
        fill="#FFC943"
      />
      <circle cx="152" cy="108" r="5" fill="#A9DCC4" />
      <circle cx="28" cy="106" r="4" fill="#FFF9EC" fillOpacity="0.9" />
      <circle cx="136" cy="18" r="3" fill="#FFF9EC" fillOpacity="0.85" />

      {/* Gamepad tilted playfully */}
      <g transform="rotate(-7 92 68)">
        {/* Drop shadow base */}
        <path
          d="M42 48C42 36.954 50.954 28 62 28H122C133.046 28 142 36.954 142 48L149 85C151.2 96.4 142.4 107 130.8 107C123.6 107 117 102.9 113.8 96.4L109 87H75L70.2 96.4C67 102.9 60.4 107 53.2 107C41.6 107 32.8 96.4 35 85L42 48Z"
          fill="#182B49"
          fillOpacity="0.22"
          transform="translate(0 6)"
        />
        {/* Controller body */}
        <path
          d="M42 48C42 36.954 50.954 28 62 28H122C133.046 28 142 36.954 142 48L149 85C151.2 96.4 142.4 107 130.8 107C123.6 107 117 102.9 113.8 96.4L109 87H75L70.2 96.4C67 102.9 60.4 107 53.2 107C41.6 107 32.8 96.4 35 85L42 48Z"
          fill="#F5FAFF"
          stroke="#182B49"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        {/* Soft inner top highlight */}
        <path
          d="M58 35H126C131.5 35 136 39 137 44.5"
          stroke="#FFFFFF"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Soft blue grip shading */}
        <path
          d="M43 86C44.5 94 50 99 56.5 99C61.5 99 65.5 96 68 91L73 81H111L116 91C118.5 96 122.5 99 127.5 99C134 99 139.5 94 141 86"
          stroke="#CBEAF9"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Arcade Yellow D-pad */}
        <rect
          x="54"
          y="55"
          width="24"
          height="9"
          rx="3"
          fill="#FFC943"
          stroke="#182B49"
          strokeWidth="2.8"
        />
        <rect
          x="61.5"
          y="47.5"
          width="9"
          height="24"
          rx="3"
          fill="#FFC943"
          stroke="#182B49"
          strokeWidth="2.8"
        />
        <rect x="62.8" y="56.3" width="6.4" height="6.4" fill="#FFC943" />

        {/* Center pill buttons */}
        <rect x="84" y="61" width="7" height="3.5" rx="1.75" fill="#94A3B8" />
        <rect x="94" y="61" width="7" height="3.5" rx="1.75" fill="#94A3B8" />

        {/* Right ABXY buttons */}
        <circle cx="119" cy="51" r="4.8" fill="#72C9EC" stroke="#182B49" strokeWidth="2.5" />
        <circle cx="129" cy="60" r="4.8" fill="#182B49" />
        <circle cx="119" cy="69" r="4.8" fill="#A9DCC4" stroke="#182B49" strokeWidth="2.5" />
        <circle cx="109" cy="60" r="4.8" fill="#FFC943" stroke="#182B49" strokeWidth="2.5" />
      </g>
    </svg>
  );
}

export function HubPage() {
  const auth = useAuth();
  const [activeCategory, setActiveCategory] = useState(() => readInitialCategory());
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef(null);

  const categoryCounts = useMemo(() => {
    const counts = {};
    for (const cat of GAME_CATEGORIES) {
      counts[cat.key] = filterGamesByCategory(cat.key).length;
    }
    return counts;
  }, []);

  const featuredGame = useMemo(() => getFeaturedGameOfDay(), []);
  const recentGames = useMemo(() => getRecentlyPlayed(6), []);

  const filteredGames = useMemo(
    () => filterGames({ category: activeCategory, query: searchQuery }),
    [activeCategory, searchQuery]
  );

  const hasActiveSearch = searchQuery.trim().length > 0;
  const showGameOfDay = !hasActiveSearch && activeCategory === 'all' && Boolean(featuredGame);
  const showRecentlyPlayed = !hasActiveSearch && recentGames.length > 0;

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
      <div className="space-y-6 sm:space-y-8 pt-1 sm:pt-2 min-w-0">
        <CgpaWelcomeBanner />

        {/* Compact Playful Editorial Arcade Hero Banner */}
        <section
          data-testid="hub-hero-banner"
          aria-labelledby="hub-hero-heading"
          className="relative overflow-hidden rounded-[22px] border-[1.5px] border-[#5BB9E0]/60 dark:border-[#2E4D7A] bg-gradient-to-br from-[#72C9EC] via-[#90D9F5] to-[#D4F2FC] dark:from-[#1B3358] dark:via-[#1E3B66] dark:to-[#172844] p-4 sm:p-6 shadow-[0_6px_18px_rgba(24,43,73,0.08)]"
        >
          {/* Soft decorative sky clouds */}
          <svg
            viewBox="0 0 400 120"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 sm:h-16 w-full opacity-55 dark:opacity-15"
          >
            <path
              d="M0 120V82C26 66 56 68 82 82C106 54 152 50 184 74C214 58 254 64 278 84C308 56 356 54 400 78V120H0Z"
              fill="#FFFFFF"
            />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-3 sm:gap-6">
            <div className="min-w-0 space-y-2 sm:space-y-2.5">
              <span className="inline-flex items-center rounded-full bg-[#FFC943] px-3 py-0.5 text-[11px] font-extrabold tracking-wide uppercase text-[#182B49] border border-[#182B49]/20 shadow-[0_2px_0_rgba(24,43,73,0.16)]">
                YOUR MINI ARCADE
              </span>

              <h1
                id="hub-hero-heading"
                className="font-display text-[26px] sm:text-4xl font-bold leading-[1.08] tracking-tight text-[#182B49] dark:text-[#F8FAFC]"
              >
                Take a break.
                <br />
                Play a little.
              </h1>

              <p className="max-w-[28ch] text-xs sm:text-sm font-semibold leading-snug text-[#182B49]/85 dark:text-[#CBD5E1]">
                Discover something fun. No downloads. Just play.
              </p>
            </div>

            <HeroGamepadIllustration />
          </div>
        </section>

        {/* Search, Category Filter Pills, Game of the Day, Recently Played & Explore All Games */}
        <section data-testid="hub-arcade-grid" className="space-y-6">
          <div data-testid="hub-app-launcher" className="space-y-3.5">
            <div role="search" aria-label="Search games">
              <form action="/" method="GET" onSubmit={handleSearchSubmit}>
                <label htmlFor="hub-game-search" className="sr-only">
                  Search games
                </label>
                <div className="relative flex items-center">
                  <Search
                    strokeWidth={2}
                    className="pointer-events-none absolute left-4 h-4 w-4 text-[var(--gh-muted)]"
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
                    placeholder="Find your next game..."
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="search"
                    className="gh-hub-search-input h-11 sm:h-12 w-full rounded-2xl border-[1.5px] border-[var(--gh-border)] bg-[var(--gh-surface-alt)] focus:bg-[var(--gh-surface)] pl-11 pr-10 text-base sm:text-sm font-medium text-[var(--gh-ink)] placeholder:text-[var(--gh-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] transition-colors"
                  />
                  {searchQuery.length > 0 && (
                    <button
                      type="button"
                      data-testid="hub-search-clear"
                      onClick={handleClearSearch}
                      aria-label="Clear search"
                      className="sb-touch-hit absolute right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--gh-muted)] hover:bg-[var(--gh-surface)] hover:text-[var(--gh-ink)] transition-colors"
                    >
                      <X strokeWidth={2} className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div
              role="tablist"
              aria-label="Filter games by category"
              className="gh-hub-tablist flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5"
            >
              {GAME_CATEGORIES.map((cat) => {
                const active = activeCategory === cat.key;
                const count = categoryCounts[cat.key] ?? 0;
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
                    className={`gh-hub-tab sb-touch-hit flex-none inline-flex h-8 sm:h-9 items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 text-xs sm:text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] ${
                      active ? 'gh-pill-active' : 'gh-pill-idle'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      data-testid={`category-count-${cat.key}`}
                      className={`text-[11px] font-bold tabular-nums ${
                        active ? 'opacity-80' : 'text-[var(--gh-muted)]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Game of the Day (hidden when searching or filtering by category) */}
          {showGameOfDay && (
            <div data-testid="hub-game-of-day" className="space-y-3">
              <div className="flex items-center gap-2">
                <Star
                  className="h-5 w-5 shrink-0 fill-[#FFC943] text-[#182B49] dark:text-[#FFC943]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--gh-ink)]">
                  Game of the Day
                </h2>
              </div>

              <article className="gh-card relative overflow-hidden p-3.5 sm:p-5 bg-gradient-to-br from-[#F3FAFE] via-[var(--gh-surface)] to-[#FFF9EC] dark:from-[#1B2D4A] dark:via-[#1B263E] dark:to-[#172236]">
                <div className="flex flex-row items-center gap-3.5 sm:gap-5">
                  <a
                    href={featuredGame.href}
                    aria-label={`Play ${featuredGame.title}`}
                    onClick={() => handleLaunchGame(featuredGame, 'game_of_day')}
                    className="gh-app-squircle h-24 w-24 sm:h-32 sm:w-32 shrink-0 rounded-[18px] sm:rounded-[20px] block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)]"
                  >
                    <img
                      src={featuredGame.iconSrc}
                      alt=""
                      width="128"
                      height="128"
                      decoding="async"
                      draggable={false}
                      className="block h-full w-full object-cover select-none"
                    />
                  </a>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="space-y-0.5">
                      <h3 className="font-display text-lg sm:text-2xl font-bold leading-tight text-[var(--gh-ink)] truncate">
                        {featuredGame.title}
                      </h3>
                      <p className="text-xs sm:text-sm leading-snug text-[var(--gh-muted)] line-clamp-2">
                        {featuredGame.description}
                      </p>
                    </div>

                    <div className="pt-0.5">
                      <a
                        href={featuredGame.href}
                        data-testid="hub-featured-play-btn"
                        onClick={() => handleLaunchGame(featuredGame, 'game_of_day')}
                        className="gh-btn-primary px-4 sm:px-5 py-2 text-sm sm:text-base"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        <span>Play Now</span>
                      </a>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          )}

          {/* Recently Played Strip (only when >= 1 recent game & no active search) */}
          {showRecentlyPlayed && (
            <div data-testid="hub-recently-played" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Clock
                    className="h-5 w-5 shrink-0 text-[var(--gh-ink)]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--gh-ink)] truncate">
                    Recently Played
                  </h2>
                </div>

                <a
                  href="#explore-all-games"
                  className="shrink-0 text-xs sm:text-sm font-bold text-[#2563EB] dark:text-[#72C9EC] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] rounded"
                >
                  See all →
                </a>
              </div>

              <div className="gh-hub-tablist flex items-stretch gap-2.5 sm:gap-3 overflow-x-auto pb-1 snap-x snap-mandatory">
                {recentGames.map((game) => (
                  <a
                    key={game.id}
                    href={game.href}
                    data-testid={`recent-game-${game.id}`}
                    onClick={() => handleLaunchGame(game, 'recently_played')}
                    className={`${
                      game.cardTint || 'gh-tint-blue'
                    } flex-none snap-start flex items-center gap-2.5 rounded-2xl border-[1.5px] p-2 sm:p-2.5 min-w-[144px] sm:min-w-[164px] max-w-[190px] transition-transform duration-150 sm:hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)]`}
                  >
                    <div className="gh-app-squircle h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-xl">
                      <img
                        src={game.iconSrc}
                        alt=""
                        width="48"
                        height="48"
                        decoding="async"
                        draggable={false}
                        className="block h-full w-full object-cover select-none"
                      />
                    </div>
                    <span className="font-display text-sm font-bold leading-tight text-[var(--gh-ink)] line-clamp-2 min-w-0">
                      {game.shortTitle || game.title}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Explore All Games Grid */}
          <div id="explore-all-games" className="space-y-3.5 scroll-mt-20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Gamepad2
                  className="h-5 w-5 shrink-0 text-[var(--gh-ink)]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--gh-ink)]">
                  Explore All Games
                </h2>
              </div>
            </div>

            {filteredGames.length > 0 ? (
              <div
                data-testid="hub-app-grid"
                className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-5"
              >
                {filteredGames.map((game) => (
                  <article
                    key={game.id}
                    data-testid={`game-card-${game.id}`}
                    className="min-w-0"
                  >
                    <a
                      href={game.href}
                      aria-label={game.title}
                      data-testid={`play-game-${game.id}`}
                      onClick={() =>
                        handleLaunchGame(
                          game,
                          hasActiveSearch ? 'app_search' : 'arcade_grid'
                        )
                      }
                      className="gh-app-shortcut group flex w-full flex-col items-center rounded-2xl p-1 text-center transition-transform duration-150 sm:hover:-translate-y-1 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)]"
                    >
                      <div className="gh-app-squircle aspect-square w-full rounded-[18px] sm:rounded-[20px]">
                        <img
                          src={game.iconSrc}
                          alt=""
                          width="160"
                          height="160"
                          decoding="async"
                          draggable={false}
                          className="block h-full w-full object-cover select-none"
                        />
                      </div>

                      <span className="mt-2 block w-full truncate text-[13px] sm:text-sm font-semibold leading-snug text-[var(--gh-ink)]">
                        {game.shortTitle || game.title}
                      </span>

                      <span className="mt-0.5 block w-full truncate text-[11px] font-medium leading-tight text-[var(--gh-muted)]">
                        {formatGameCategoryMeta(game)}
                      </span>
                    </a>
                  </article>
                ))}
              </div>
            ) : (
              <div
                data-testid="hub-empty-state"
                className="gh-card flex flex-col items-center justify-center px-6 py-10 text-center space-y-3.5"
              >
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--gh-surface-alt)] text-[var(--gh-muted)]">
                  <Search className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-[var(--gh-muted)] max-w-sm">
                  {hasActiveSearch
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
                  className="gh-btn-primary px-5 py-2 text-sm"
                >
                  Show all games
                </button>
              </div>
            )}
          </div>

          <p className="sr-only" role="status" aria-live="polite" data-testid="hub-filter-status">
            {`${filteredGames.length} of ${STUDY_BREAK_GAMES.length} games shown`}
          </p>
        </section>

        {/* Policy-Safe Mid-Hub Horizontal Google AdSense Slot */}
        <div className="ad-section-wrap my-6 py-4 border-y border-[var(--gh-border)]">
          <AdSlot
            testId="hub-mid-ad"
            location="hub-mid-horizontal"
            load="eager"
            slot={AD_SLOTS.horizontal}
            format="horizontal"
            variant="horizontal"
          />
        </div>

        {/* Common Questions (AEO / Visible FAQ matching FAQPage JSON-LD) */}
        <section
          data-testid="hub-faq-section"
          aria-labelledby="hub-faq-heading"
          className="gh-card p-5 sm:p-6 space-y-4"
        >
          <h2
            id="hub-faq-heading"
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--gh-ink)]"
          >
            Common questions
          </h2>

          <div className="divide-y divide-[var(--gh-border)]">
            {HUB_FAQS.map((faq, idx) => (
              <details
                key={faq.question}
                open={idx === 0}
                className="group py-3 first:pt-1 last:pb-1"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-[var(--gh-ink)]">
                  <span>{faq.question}</span>
                  <span
                    aria-hidden="true"
                    className="font-mono text-sm font-bold text-[var(--gh-muted)] transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-2 max-w-[65ch] text-xs sm:text-sm leading-relaxed text-[var(--gh-muted)]">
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
