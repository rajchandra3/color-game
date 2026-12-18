import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { AdSlot } from '../components/AdSlot.jsx';
import { AppShell } from '../components/AppShell.jsx';
import { CgpaWelcomeBanner } from '../components/CgpaWelcomeBanner.jsx';
import {
  GAME_CATEGORIES,
  STUDY_BREAK_GAMES,
  filterGames,
  formatGameBestBadge,
  getGameById,
} from '../config/gamesCatalog.js';
import { HUB_FAQS } from '../config/seoMetadata.js';
import { useAuth } from '../hooks/useAuth.js';
import { AD_SLOTS } from '../services/adsManager.js';
import { trackEvent, trackUsageAction } from '../services/analytics.js';
import { playClickSound } from '../services/sound.js';
import { readStudyBreakProfile } from '../services/studyBreakProfile.js';

const CATEGORY_LABELS = {
  all: 'All',
  '3d': '3D',
  puzzle: 'Puzzle',
  zen: 'Zen',
  reflex: 'Reflex',
};

function GameAppIcon({ gameId }) {
  if (gameId === 'stack-tower-3d') {
    const layers = [
      { y: 54, cx: 38, half: 25, top: '#D97706', left: '#B45309', right: '#92400E' },
      { y: 43, cx: 38, half: 22, top: '#E5954A', left: '#C2742F', right: '#9A5A20' },
      { y: 32, cx: 38, half: 19, top: '#52B788', left: '#2D6A4F', right: '#1B4332' },
      { y: 20, cx: 41, half: 16, top: '#F59E0B', left: '#D97706', right: '#B45309' },
    ];
    return (
      <svg viewBox="0 0 76 76" className="block h-full w-full" aria-hidden="true">
        {layers.map((b, idx) => (
          <g key={idx}>
            <polygon
              points={`${b.cx},${b.y - 7} ${b.cx + b.half},${b.y} ${b.cx},${b.y + 7} ${b.cx - b.half},${b.y}`}
              fill={b.top}
            />
            <polygon
              points={`${b.cx - b.half},${b.y} ${b.cx},${b.y + 7} ${b.cx},${b.y + 15} ${b.cx - b.half},${b.y + 8}`}
              fill={b.left}
            />
            <polygon
              points={`${b.cx + b.half},${b.y} ${b.cx},${b.y + 7} ${b.cx},${b.y + 15} ${b.cx + b.half},${b.y + 8}`}
              fill={b.right}
            />
          </g>
        ))}
      </svg>
    );
  }

  if (gameId === 'marble-tilt-3d') {
    return (
      <svg viewBox="0 0 76 76" className="block h-full w-full" aria-hidden="true">
        <rect x="7" y="7" width="62" height="62" rx="12" fill="#E4DDD0" stroke="#B8894D" strokeWidth="3" />
        <rect x="20" y="16" width="6" height="28" rx="3" fill="#8A6538" />
        <rect x="34" y="32" width="26" height="6" rx="3" fill="#8A6538" />
        <rect x="42" y="46" width="6" height="16" rx="3" fill="#8A6538" />
        <circle cx="26" cy="54" r="5" fill="#1F2421" opacity="0.75" />
        <circle cx="55" cy="20" r="6" fill="#2D6A4F" />
        <circle cx="19" cy="20" r="6" fill="#D97706" />
        <circle cx="17.5" cy="18.5" r="2" fill="#FDE68A" />
      </svg>
    );
  }

  if (gameId === 'cube-runner-3d') {
    return (
      <svg viewBox="0 0 76 76" className="block h-full w-full" aria-hidden="true">
        <polygon points="24,10 52,10 68,66 8,66" fill="#0D9488" opacity="0.16" />
        <line x1="33" y1="10" x2="24" y2="66" stroke="#0D9488" strokeWidth="1.4" opacity="0.35" />
        <line x1="43" y1="10" x2="52" y2="66" stroke="#0D9488" strokeWidth="1.4" opacity="0.35" />
        <rect x="46" y="23" width="11" height="13" rx="2.5" fill="#D97706" opacity="0.9" />
        <polygon points="23,25 27,31 23,37 19,31" fill="#F59E0B" />
        <polygon points="38,39 51,45 38,51 25,45" fill="#52B788" />
        <polygon points="25,45 38,51 38,63 25,57" fill="#2D6A4F" />
        <polygon points="51,45 38,51 38,63 51,57" fill="#1B4332" />
      </svg>
    );
  }

  if (gameId === 'world-cricket-league') {
    return (
      <svg viewBox="0 0 76 76" className="block h-full w-full" aria-hidden="true">
        <circle cx="38" cy="38" r="30" fill="#15803D" opacity="0.18" />
        <polygon points="31,14 45,14 50,62 26,62" fill="#D4B483" opacity="0.92" />
        <line x1="28" y1="53" x2="48" y2="53" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.9" />
        <g stroke="#B45309" strokeWidth="2.2" strokeLinecap="round">
          <line x1="34" y1="45" x2="34" y2="59" />
          <line x1="38" y1="45" x2="38" y2="59" />
          <line x1="42" y1="45" x2="42" y2="59" />
        </g>
        <line x1="33" y1="45" x2="43" y2="45" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
        <g transform="translate(21 40) rotate(-26)">
          <rect x="-4" y="-12" width="8" height="22" rx="2" fill="#E8C99B" stroke="#9A6B37" strokeWidth="1.3" />
          <rect x="-1.5" y="-20" width="3" height="9" rx="1" fill="#1F2421" />
        </g>
        <circle cx="56" cy="22" r="6.5" fill="#991B1B" />
        <path d="M51 19.5 Q56 22 61 24.5" fill="none" stroke="#F8FAFC" strokeWidth="1.3" strokeDasharray="2 1.5" />
      </svg>
    );
  }

  if (gameId === 'color-tile') {
    return (
      <svg viewBox="0 0 76 76" className="block h-full w-full" aria-hidden="true">
        <circle cx="20" cy="25" r="11" fill="#E5484D" opacity="0.9" className="sb-orb-float-1" />
        <circle cx="38" cy="21" r="11" fill="#2F9E66" opacity="0.9" className="sb-orb-float-2" />
        <circle cx="56" cy="25" r="11" fill="#2563EB" opacity="0.9" className="sb-orb-float-3" />
        <rect x="9" y="45" width="17" height="17" rx="4.5" fill="#E5484D" />
        <rect x="29.5" y="45" width="17" height="17" rx="4.5" fill="#6D72F6" stroke="#F59E0B" strokeWidth="2" />
        <rect x="50" y="45" width="17" height="17" rx="4.5" fill="#2563EB" />
      </svg>
    );
  }

  if (gameId === 'block-fit') {
    const cells = [
      { r: 0, c: 0, fill: '#0D9488' },
      { r: 0, c: 1, fill: '#0D9488' },
      { r: 0, c: 2, fill: '#2563EB' },
      { r: 1, c: 0, fill: '#0D9488' },
      { r: 1, c: 1, fill: '#F59E0B' },
      { r: 1, c: 2, fill: '#2563EB' },
      { r: 2, c: 0, fill: '#2F9E66' },
      { r: 2, c: 1, fill: '#F59E0B' },
      { r: 2, c: 2, fill: '#F59E0B' },
    ];
    return (
      <svg viewBox="0 0 76 76" className="block h-full w-full" aria-hidden="true">
        {cells.map((cell) => (
          <rect
            key={`${cell.r}-${cell.c}`}
            x={10 + cell.c * 19.5}
            y={10 + cell.r * 19.5}
            width="17"
            height="17"
            rx="4.5"
            fill={cell.fill}
          />
        ))}
      </svg>
    );
  }

  if (gameId === 'word-sprint') {
    const tiles = [
      { x: 10, y: 10, ch: 'W', fill: '#2D6A4F', ink: '#FFFFFF' },
      { x: 40, y: 10, ch: 'O', fill: '#F59E0B', ink: '#FFFFFF' },
      { x: 10, y: 40, ch: 'R', fill: '#E4DDD0', ink: '#1F2421' },
      { x: 40, y: 40, ch: 'D', fill: '#2D6A4F', ink: '#FFFFFF' },
    ];
    return (
      <svg viewBox="0 0 76 76" className="block h-full w-full" aria-hidden="true">
        {tiles.map((t) => (
          <g key={t.ch}>
            <rect x={t.x} y={t.y} width="26" height="26" rx="6" fill={t.fill} />
            <text
              x={t.x + 13}
              y={t.y + 17.5}
              textAnchor="middle"
              fontSize="13.5"
              fontWeight="600"
              fontFamily="monospace"
              fill={t.ink}
            >
              {t.ch}
            </text>
          </g>
        ))}
      </svg>
    );
  }

  if (gameId === 'snake-zen') {
    const segs = [
      { x: 12, y: 48, fill: '#16A34A', op: 0.72 },
      { x: 26, y: 48, fill: '#16A34A', op: 0.84 },
      { x: 26, y: 34, fill: '#16A34A', op: 0.92 },
      { x: 40, y: 34, fill: '#22C55E', op: 1 },
    ];
    return (
      <svg viewBox="0 0 76 76" className="block h-full w-full" aria-hidden="true">
        {segs.map((s, idx) => (
          <rect
            key={idx}
            x={s.x}
            y={s.y}
            width="13"
            height="13"
            rx="4.5"
            fill={s.fill}
            opacity={s.op}
          />
        ))}
        <circle cx="49" cy="38" r="1.6" fill="#FFFFFF" />
        <circle cx="49" cy="43" r="1.6" fill="#FFFFFF" />
        <circle cx="60" cy="40.5" r="5.5" fill="#E5484D" />
        <circle cx="56" cy="18" r="4.5" fill="#F59E0B" />
      </svg>
    );
  }

  if (gameId === '2048') {
    const tiles = [
      { x: 9, y: 9, fill: '#FDE68A', text: '4', ink: '#78350F' },
      { x: 40, y: 9, fill: '#F59E0B', text: '16', ink: '#FFFFFF' },
      { x: 9, y: 40, fill: '#EA580C', text: '64', ink: '#FFFFFF' },
      { x: 40, y: 40, fill: '#D97706', text: '2K', ink: '#FFFFFF' },
    ];
    return (
      <svg viewBox="0 0 76 76" className="block h-full w-full" aria-hidden="true">
        {tiles.map((t) => (
          <g key={t.text}>
            <rect x={t.x} y={t.y} width="27" height="27" rx="6" fill={t.fill} />
            <text
              x={t.x + 13.5}
              y={t.y + 17.5}
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="600"
              fontFamily="monospace"
              fill={t.ink}
            >
              {t.text}
            </text>
          </g>
        ))}
      </svg>
    );
  }

  if (gameId === 'memory-pulse') {
    const pads = [
      { r: 0, c: 0, active: false, color: '#2F9E66' },
      { r: 0, c: 1, active: true, color: '#2F9E66' },
      { r: 0, c: 2, active: false, color: '#2563EB' },
      { r: 1, c: 0, active: true, color: '#F59E0B' },
      { r: 1, c: 1, active: false, color: '#2F9E66' },
      { r: 1, c: 2, active: true, color: '#2F9E66' },
      { r: 2, c: 0, active: false, color: '#2563EB' },
      { r: 2, c: 1, active: false, color: '#E5484D' },
      { r: 2, c: 2, active: false, color: '#2F9E66' },
    ];
    return (
      <svg viewBox="0 0 76 76" className="block h-full w-full" aria-hidden="true">
        {pads.map((p, idx) => (
          <rect
            key={idx}
            x={11 + p.c * 19}
            y={11 + p.r * 19}
            width="16"
            height="16"
            rx="4.5"
            fill={p.color}
            opacity={p.active ? 0.95 : 0.3}
          />
        ))}
      </svg>
    );
  }

  if (gameId === 'tile-match') {
    return (
      <svg viewBox="0 0 76 76" className="block h-full w-full" aria-hidden="true">
        <rect x="10" y="13" width="25" height="50" rx="6" fill="#2563EB" opacity="0.16" stroke="#2563EB" strokeWidth="2.2" />
        <polygon points="22.5,30 29.5,38 22.5,46 15.5,38" fill="#2563EB" />
        <rect x="41" y="13" width="25" height="50" rx="6" fill="#2563EB" opacity="0.92" />
        <polygon points="53.5,30 60.5,38 53.5,46 46.5,38" fill="#FFFFFF" opacity="0.9" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 76 76" className="block h-full w-full" aria-hidden="true">
      <circle cx="38" cy="38" r="27" fill="none" stroke="#2D6A4F" strokeWidth="2.2" opacity="0.3" />
      <circle cx="38" cy="38" r="18" fill="none" stroke="#2D6A4F" strokeWidth="2.6" opacity="0.6" />
      <circle cx="38" cy="38" r="9.5" fill="#2D6A4F" />
      <circle cx="38" cy="38" r="3.2" fill="#FFFFFF" />
    </svg>
  );
}

const VALID_CATEGORIES = new Set(['all', '3d', 'puzzle', 'zen', 'reflex']);

function readInitialCategory() {
  if (typeof window === 'undefined') return 'all';
  const raw = new URLSearchParams(window.location.search).get('category');
  return raw && VALID_CATEGORIES.has(raw) ? raw : 'all';
}

export function HubPage() {
  const auth = useAuth();
  const [profile, setProfile] = useState(() => readStudyBreakProfile());
  const [activeCategory, setActiveCategory] = useState(() => readInitialCategory());
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef(null);

  useEffect(() => {
    const syncProfile = () => {
      setProfile(readStudyBreakProfile());
    };
    window.addEventListener('sb-profile-change', syncProfile);
    window.addEventListener('storage', syncProfile);
    return () => {
      window.removeEventListener('sb-profile-change', syncProfile);
      window.removeEventListener('storage', syncProfile);
    };
  }, []);

  const filteredGames = useMemo(
    () => filterGames({ category: activeCategory, query: searchQuery }),
    [activeCategory, searchQuery]
  );

  const colorTileGame = useMemo(() => getGameById('color-tile'), []);
  const showColorTileQuickModes = useMemo(
    () =>
      Boolean(colorTileGame?.quickLinks?.length) &&
      filteredGames.some((game) => game.id === 'color-tile'),
    [colorTileGame, filteredGames]
  );

  const isFiltered = activeCategory !== 'all' || Boolean(searchQuery.trim());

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
      <div className="space-y-6">
        <CgpaWelcomeBanner />

        {/* Mobile App-Launcher Home Screen: Search + Category Filter + Compact App Icon Grid */}
        <section data-testid="hub-arcade-grid" className="space-y-3.5 sm:space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <h1
                style={{ textWrap: 'balance' }}
                className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[var(--ink-primary)]"
              >
                Gaming Hub
              </h1>
              <p className="text-xs sm:text-sm text-[var(--ink-muted)]">
                Twelve free browser games — pick one and play instantly.
              </p>
            </div>

            <span
              data-testid="hub-match-count"
              className="shrink-0 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1 font-mono text-[11px] font-medium tabular-nums text-[var(--ink-muted)]"
            >
              {isFiltered
                ? `${filteredGames.length} / ${STUDY_BREAK_GAMES.length}`
                : `${STUDY_BREAK_GAMES.length} apps`}
            </span>
          </div>

          <div
            data-testid="hub-app-launcher"
            className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5 sm:p-5 shadow-sm space-y-3.5 sm:space-y-4"
          >
            {/* Top Search + Single-Row Category Strip */}
            <div className="space-y-2.5">
              <div role="search" aria-label="Search games">
                <form action="/" method="GET" onSubmit={handleSearchSubmit}>
                  <label htmlFor="hub-game-search" className="sr-only">
                    Search games
                  </label>
                  <div className="relative flex items-center">
                    <Search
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
                      placeholder="Search games (Cricket, Snake, 2048, 3D…)"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="search"
                      className="gh-hub-search-input min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-10 pr-10 py-2 text-base sm:text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] transition-colors"
                    />
                    {searchQuery.length > 0 && (
                      <button
                        type="button"
                        data-testid="hub-search-clear"
                        onClick={handleClearSearch}
                        aria-label="Clear game search"
                        className="sb-touch-hit absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div
                role="tablist"
                aria-label="Filter games by category"
                className="gh-hub-tablist flex items-center gap-1.5 overflow-x-auto pb-0.5"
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
                      className={`gh-hub-tab sb-touch-hit flex-none inline-flex min-h-[34px] items-center rounded-xl border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Home-Screen App Icon Grid (4-across on modern phones >=360px, 3-across at 320px, 6-across on md+) */}
            {filteredGames.length > 0 ? (
              <div
                data-testid="hub-app-grid"
                className="grid grid-cols-3 min-[360px]:grid-cols-4 md:grid-cols-6 gap-x-2 gap-y-3.5 sm:gap-x-4 sm:gap-y-5 pt-1"
              >
                {filteredGames.map((game, idx) => {
                  const bestEntry = profile.bestScores?.[game.id];
                  const hasBestScore = typeof bestEntry?.score === 'number';
                  const bestText = formatGameBestBadge(game, bestEntry);
                  const isNeutralIcon = game.id === 'color-tile';

                  return (
                    <article
                      key={game.id}
                      data-testid={`game-card-${game.id}`}
                      style={{ animationDelay: `${idx * 24}ms` }}
                      className="sb-card-enter sb-card-hover flex flex-col items-center"
                    >
                      <a
                        href={game.href}
                        data-testid={`play-game-${game.id}`}
                        onClick={() =>
                          handleLaunchGame(
                            game,
                            searchQuery.trim() ? 'app_search' : 'arcade_grid'
                          )
                        }
                        className="gh-app-shortcut group flex w-full flex-col items-center rounded-2xl px-1 py-1 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)]"
                      >
                        <div
                          style={isNeutralIcon ? undefined : { '--app-tint': game.accent }}
                          className={`gh-app-icon relative flex h-[60px] w-[60px] sm:h-[68px] sm:w-[68px] md:h-[72px] md:w-[72px] shrink-0 items-center justify-center rounded-[18px] sm:rounded-[20px] border border-[var(--border-hairline)] p-2 ${
                            isNeutralIcon ? 'gh-app-icon--neutral' : ''
                          }`}
                        >
                          <GameAppIcon gameId={game.id} />

                          {game.featured && (
                            <span
                              data-testid={`game-featured-badge-${game.id}`}
                              className="pointer-events-none absolute -top-1.5 -left-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full border border-amber-500/45 bg-[var(--bg-card)] text-amber-600 shadow-sm dark:text-amber-400"
                            >
                              <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                              <span className="sr-only">Featured</span>
                            </span>
                          )}

                          {game.is3D && (
                            <span
                              data-testid={`game-3d-badge-${game.id}`}
                              className="pointer-events-none absolute -top-1.5 -right-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[9px] font-medium leading-none text-[#2D6A4F] shadow-sm dark:text-[#52B788]"
                            >
                              3D
                            </span>
                          )}
                        </div>

                        <span className="mt-1.5 block max-w-full text-[11px] sm:text-xs font-medium leading-tight text-[var(--ink-primary)]">
                          {game.title}
                        </span>

                        {hasBestScore && (
                          <span
                            data-testid={`game-best-${game.id}`}
                            className="mt-0.5 inline-flex max-w-full items-center gap-0.5 truncate font-mono text-[10px] font-medium leading-tight tabular-nums text-[var(--ink-muted)]"
                          >
                            <Trophy
                              className="h-2.5 w-2.5 shrink-0 text-amber-600 dark:text-amber-400"
                              aria-hidden="true"
                            />
                            <span className="truncate">{bestText}</span>
                          </span>
                        )}
                      </a>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div
                data-testid="hub-empty-state"
                className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/60 px-4 py-8 text-center space-y-2.5"
              >
                <p className="text-xs sm:text-sm font-medium text-[var(--ink-primary)]">
                  {searchQuery.trim()
                    ? `No games match "${searchQuery.trim()}"${
                        activeCategory !== 'all'
                          ? ` in ${CATEGORY_LABELS[activeCategory] || activeCategory}`
                          : ''
                      }.`
                    : 'No games found in this category.'}
                </p>
                <button
                  type="button"
                  data-testid="hub-search-reset"
                  onClick={handleResetFilters}
                  className="inline-flex min-h-[38px] items-center rounded-xl bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--accent-ink)] hover:opacity-90 transition-opacity"
                >
                  Show all 12 games
                </button>
              </div>
            )}

            {/* Slim Quick-Modes Dock for Color Tile sub-routes (/daily/ & /blitz/) */}
            {showColorTileQuickModes && (
              <div
                data-testid="hub-quick-modes-dock"
                className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3"
              >
                <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                  Color Tile modes
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {colorTileGame.quickLinks.map((ql) => (
                    <a
                      key={ql.href}
                      href={ql.href}
                      onClick={() =>
                        handleLaunchGame(
                          colorTileGame,
                          `card_quick_${ql.label.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
                        )
                      }
                      className="sb-touch-hit inline-flex min-h-[32px] items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--ink-muted)]/50 transition-colors"
                    >
                      {ql.label}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <p className="sr-only" role="status" aria-live="polite" data-testid="hub-filter-status">
              {`${filteredGames.length} of ${STUDY_BREAK_GAMES.length} games shown`}
            </p>
          </div>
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

        {/* Common Questions (AEO / Visible FAQ matching FAQPage JSON-LD) */}
        <section
          data-testid="hub-faq-section"
          aria-labelledby="hub-faq-heading"
          className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1">
            <h2
              id="hub-faq-heading"
              className="font-display text-lg sm:text-xl font-medium tracking-tight text-[var(--ink-primary)]"
            >
              Common questions
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Quick answers on how Gaming Hub works, saving scores, and offline play.
            </p>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {HUB_FAQS.map((faq, idx) => (
              <details
                key={faq.question}
                open={idx === 0}
                className="group py-3 first:pt-1 last:pb-1"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-[var(--ink-primary)]">
                  <span>{faq.question}</span>
                  <span
                    aria-hidden="true"
                    className="font-mono text-xs text-[var(--ink-muted)] transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[var(--ink-muted)]">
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
