import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GAME_CATEGORIES,
  STUDY_BREAK_GAMES,
  filterGames,
  filterGamesByCategory,
  formatGameBestBadge,
  getFeaturedGameOfDay,
  getGameById,
  getRecentlyPlayed,
  getRecentlyPlayedIds,
  getRelatedGames,
  pickRandomGame,
  recordRecentlyPlayed,
} from '../config/gamesCatalog.js';
import { CgpaWelcomeBanner, readCgpaArrivalContext } from '../components/CgpaWelcomeBanner.jsx';
import { HubPage } from '../pages/HubPage.jsx';
import * as analytics from '../services/analytics.js';
import {
  recordGameResult,
  resetStudyBreakProfileForTest,
} from '../services/studyBreakProfile.js';

beforeEach(() => {
  window.localStorage?.clear?.();
  window.sessionStorage?.clear?.();
  window.history.replaceState({}, '', '/');
  resetStudyBreakProfileForTest();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline in unit test')));
});

afterEach(() => {
  window.sessionStorage?.clear?.();
  window.history.replaceState({}, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('gamesCatalog & HubPage', () => {
  it('defines all 12 STUDY_BREAK_GAMES in familiar-first order with 3D flags and covers catalog helpers', () => {
    expect(GAME_CATEGORIES.map((c) => c.key)).toEqual(['all', '3d', 'puzzle', 'zen', 'reflex']);
    expect(STUDY_BREAK_GAMES).toHaveLength(12);
    expect(STUDY_BREAK_GAMES.filter((g) => g.featured).map((g) => g.id)).toEqual(['cube-runner-3d']);

    expect(
      STUDY_BREAK_GAMES.map((g) => ({
        id: g.id,
        href: g.href,
        category: g.category,
        is3D: g.is3D,
        bestUnit: g.bestUnit,
      }))
    ).toEqual([
      { id: 'cube-runner-3d', href: '/games/cube-runner-3d/', category: 'reflex', is3D: true, bestUnit: 'pts' },
      { id: 'snake-zen', href: '/games/snake-zen/', category: 'reflex', is3D: false, bestUnit: 'pts' },
      { id: '2048', href: '/games/2048/', category: 'puzzle', is3D: false, bestUnit: 'pts' },
      { id: 'stack-tower-3d', href: '/games/stack-tower-3d/', category: 'reflex', is3D: true, bestUnit: 'pts' },
      { id: 'word-sprint', href: '/games/word-sprint/', category: 'puzzle', is3D: false, bestUnit: 'pts' },
      { id: 'color-tile', href: '/color-tile/', category: 'puzzle', is3D: true, bestUnit: 'pts' },
      { id: 'marble-tilt-3d', href: '/games/marble-tilt-3d/', category: 'zen', is3D: true, bestUnit: 'pts' },
      { id: 'world-cricket-league', href: '/games/world-cricket-league/', category: 'reflex', is3D: true, bestUnit: 'runs' },
      { id: 'block-fit', href: '/games/block-fit/', category: 'puzzle', is3D: false, bestUnit: 'pts' },
      { id: 'tile-match', href: '/games/tile-match/', category: 'zen', is3D: false, bestUnit: 'pts' },
      { id: 'memory-pulse', href: '/games/memory-pulse/', category: 'zen', is3D: false, bestUnit: 'lvl' },
      { id: 'reaction-tap', href: '/games/reaction-tap/', category: 'reflex', is3D: false, bestUnit: 'ms' },
    ]);

    expect(getGameById('color-tile')?.quickLinks?.map((q) => q.href)).toEqual([
      '/daily/',
      '/blitz/',
    ]);
    expect(getGameById('stack-tower-3d')?.href).toBe('/games/stack-tower-3d/');
    expect(getGameById('marble-tilt-3d')?.href).toBe('/games/marble-tilt-3d/');
    expect(getGameById('cube-runner-3d')?.href).toBe('/games/cube-runner-3d/');
    expect(getGameById('world-cricket-league')?.href).toBe('/games/world-cricket-league/');
    expect(getGameById('missing')).toBeNull();

    expect(filterGamesByCategory('all')).toHaveLength(12);
    expect(filterGamesByCategory('3d').map((g) => g.id)).toEqual([
      'cube-runner-3d',
      'stack-tower-3d',
      'color-tile',
      'marble-tilt-3d',
      'world-cricket-league',
    ]);
    expect(filterGamesByCategory('puzzle').map((g) => g.id)).toEqual([
      '2048',
      'word-sprint',
      'color-tile',
      'block-fit',
    ]);
    expect(filterGamesByCategory('zen').map((g) => g.id)).toEqual([
      'marble-tilt-3d',
      'tile-match',
      'memory-pulse',
    ]);
    expect(filterGamesByCategory('reflex').map((g) => g.id)).toEqual([
      'cube-runner-3d',
      'snake-zen',
      'stack-tower-3d',
      'world-cricket-league',
      'reaction-tap',
    ]);

    expect(pickRandomGame({ excludeId: 'cube-runner-3d', random: () => 0 }).id).toBe('snake-zen');
    expect(pickRandomGame({ random: () => 0.99 }).id).toBe('reaction-tap');

    const reaction = getGameById('reaction-tap');
    const cricket = getGameById('world-cricket-league');
    expect(formatGameBestBadge(null, null)).toBe('New');
    expect(formatGameBestBadge(reaction, null)).toBe('New');
    expect(formatGameBestBadge(reaction, { score: 195 })).toBe('195 ms');
    expect(formatGameBestBadge(reaction, { score: 195, label: '195 ms' })).toBe('195 ms');
    expect(formatGameBestBadge(cricket, { score: 64 })).toBe('64 runs');

    expect(filterGames()).toHaveLength(12);
    expect(filterGames({ query: '   ' })).toHaveLength(12);
    expect(filterGames({ query: 'cricket 3d' }).map((g) => g.id)).toEqual(['world-cricket-league']);
    expect(filterGames({ query: 'blitz 60s' }).map((g) => g.id)).toEqual(['color-tile']);
    expect(filterGames({ category: 'puzzle', query: '2048' }).map((g) => g.id)).toEqual(['2048']);
    expect(filterGames({ category: 'zen', query: 'cricket' })).toEqual([]);
  });

  it('renders HubPage subtle Gaming Hub header, 5-link nav, equal-weight 12-game grid with 3D badges, AdSense slot, and zero personal promos', async () => {
    recordGameResult({ gameId: 'color-tile', score: 340, label: '340 pts', xpEarned: 45 });
    recordGameResult({
      gameId: 'reaction-tap',
      score: 212,
      label: '212 ms',
      xpEarned: 20,
      lowerIsBetter: true,
    });

    render(<HubPage />);
    await act(async () => {
      await Promise.resolve();
    });

    // Subtle unboxed Gaming Hub header (no welcome strip, streak badge, XP bar, surprise me, or mobile score pill)
    expect(screen.queryByTestId('cgpa-welcome-banner')).not.toBeInTheDocument();
    expect(screen.queryByTestId('hub-welcome-strip')).not.toBeInTheDocument();
    expect(screen.queryByTestId('hub-streak-badge')).not.toBeInTheDocument();
    expect(screen.queryByTestId('hub-level-progress')).not.toBeInTheDocument();
    expect(screen.queryByTestId('surprise-me-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('hub-hero-color-tile')).not.toBeInTheDocument();
    expect(screen.queryByTestId('mobile-score-pill')).not.toBeInTheDocument();
    expect(screen.queryByTestId('onboarding-guide-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('header-vault-btn')).not.toBeInTheDocument();

    const hero = screen.getByTestId('hub-hero-banner');
    expect(hero).toBeInTheDocument();
    expect(within(hero).getByText('YOUR MINI ARCADE')).toBeInTheDocument();
    expect(
      within(hero).getByRole('heading', { level: 1, name: 'Take a two-minute break.' })
    ).toBeInTheDocument();
    expect(hero.textContent).not.toContain('!');

    const grid = screen.getByTestId('hub-arcade-grid');
    expect(grid.textContent).not.toContain('!');
    expect(screen.getByTestId('hub-app-grid')).toHaveClass('grid-cols-3', 'sm:grid-cols-4', 'xl:grid-cols-5');

    // Category pill counts
    expect(screen.getByTestId('category-count-all')).toHaveTextContent('12');
    expect(screen.getByTestId('category-count-3d')).toHaveTextContent('5');
    expect(screen.getByTestId('category-count-puzzle')).toHaveTextContent('4');
    expect(screen.getByTestId('category-count-zen')).toHaveTextContent('3');
    expect(screen.getByTestId('category-count-reflex')).toHaveTextContent('5');

    // Game of the Day featured spotlight card
    const gameOfDay = screen.getByTestId('hub-game-of-day');
    expect(gameOfDay).toBeInTheDocument();
    const featuredBtn = screen.getByTestId('hub-featured-play-btn');
    expect(featuredBtn).toHaveTextContent('Play Now');
    expect(featuredBtn).toHaveClass('gh-btn-primary');

    // Policy-safe mid-hub horizontal Google AdSense slot wrapped in .ad-section-wrap
    const midAd = document.querySelector('[data-ad-location="hub-mid-horizontal"]');
    expect(midAd).not.toBeNull();
    expect(midAd.closest('.ad-section-wrap')).not.toBeNull();
    expect(midAd).toHaveAttribute('data-ad-managed', 'true');
    expect(midAd).toHaveAttribute('data-ad-load', 'eager');
    expect(midAd).toHaveAttribute('data-ad-slot', '5996761391');
    expect(within(midAd).getAllByText('Advertisement').length).toBeGreaterThanOrEqual(1);

    // Competing shell slots deduplicated
    expect(document.querySelector('[data-ad-location="desktop-top-leaderboard"]')).toBeNull();
    expect(document.querySelector('[data-ad-location="desktop-left-rail-lazy"]')).toBeNull();
    expect(document.querySelector('[data-ad-location="desktop-right-rail-lazy"]')).toBeNull();
    expect(document.querySelector('[data-ad-location="desktop-left-rail-primary"]')).not.toBeNull();
    expect(document.querySelector('[data-ad-location="desktop-right-rail"]')).not.toBeNull();

    // Equal-weight Arcade Grid shows all 12 games in familiar-first order
    const cardIds = Array.from(grid.querySelectorAll('article[data-testid^="game-card-"]')).map((el) =>
      el.getAttribute('data-testid')
    );
    expect(cardIds).toEqual([
      'game-card-cube-runner-3d',
      'game-card-snake-zen',
      'game-card-2048',
      'game-card-stack-tower-3d',
      'game-card-word-sprint',
      'game-card-color-tile',
      'game-card-marble-tilt-3d',
      'game-card-world-cricket-league',
      'game-card-block-fit',
      'game-card-tile-match',
      'game-card-memory-pulse',
      'game-card-reaction-tap',
    ]);
    for (const game of STUDY_BREAK_GAMES) {
      const card = screen.getByTestId(`game-card-${game.id}`);
      const link = screen.getByTestId(`play-game-${game.id}`);
      expect(link).toHaveAttribute('aria-label', game.title);
      expect(card).toHaveTextContent(game.shortTitle);
      const img = card.querySelector('img');
      expect(img).not.toBeNull();
      expect(img).toHaveAttribute('src', `/images/app-icons/${game.id}.webp`);
      // Unslopped launcher: zero corner badge stickers and zero repeated trophy clutter under icons
      expect(screen.queryByTestId(`game-3d-badge-${game.id}`)).not.toBeInTheDocument();
      expect(screen.queryByTestId(`game-featured-badge-${game.id}`)).not.toBeInTheDocument();
      expect(screen.queryByTestId(`game-best-${game.id}`)).not.toBeInTheDocument();
    }

    expect(screen.queryByTestId('hub-match-count')).not.toBeInTheDocument();
    expect(screen.queryByTestId('hub-quick-modes-dock')).not.toBeInTheDocument();
    expect(screen.getByTestId('hub-app-launcher')).toBeInTheDocument();
    expect(screen.getByTestId('hub-search-input')).toHaveAttribute('type', 'search');
    expect(screen.getByTestId('hub-search-input')).toHaveAttribute('placeholder', 'Find your next game...');
    expect(screen.getByTestId('hub-search-input').closest('search')).not.toBeNull();

    // Standard non-repetitive footer & zero ad-dummy toggle
    expect(screen.getByText('v5.45.0')).toBeInTheDocument();
    expect(screen.getByText('Free browser games')).toBeInTheDocument();
    expect(screen.getByText('games.rajchandra.me')).toBeInTheDocument();
    expect(screen.queryByTestId('ad-dummy-toggle-btn')).not.toBeInTheDocument();

    const stickyAnchor = screen.getByTestId('sticky-bottom-anchor');
    expect(stickyAnchor).toHaveClass('sb-sticky-anchor', 'xl:hidden');
    expect(within(stickyAnchor).getAllByText('Advertisement').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByTestId('sticky-ad-dismiss-btn'));
    expect(screen.queryByTestId('sticky-bottom-anchor')).not.toBeInTheDocument();

    // Symmetric permanent desktop rails + lean Hub slot discipline
    const leftRailAd = screen.getByTestId('shell-left-rail-ad');
    const rightRailAd = screen.getByTestId('shell-right-rail-ad');
    expect(leftRailAd).toHaveAttribute('data-ad-slot', '7637288848');
    expect(leftRailAd).toHaveAttribute('data-ad-permanent', 'true');
    expect(rightRailAd).toHaveAttribute('data-ad-slot', '6993669367');
    expect(rightRailAd).toHaveAttribute('data-ad-permanent', 'true');
    expect(screen.queryByTestId('shell-footer-ad')).not.toBeInTheDocument();
    expect(screen.queryByTestId('shell-below-stage-ad')).not.toBeInTheDocument();

    expect(screen.getByTestId('hub-mood-picks')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('mood-pick-zen'));
    expect(screen.getByTestId('category-tab-zen')).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByTestId('hub-mood-picks')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('category-tab-all'));
    expect(screen.getByTestId('hub-mood-picks')).toBeInTheDocument();

    // Minimal 3-link primary desktop nav (Profile & How to Play live in account dropdown / mobile drawer / footer)
    expect(screen.queryByTestId('nav-more-btn')).not.toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    const navLinks = within(nav).getAllByRole('link');
    expect(navLinks.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Games', '/'],
      ['3D', '/?category=3d'],
      ['Leaderboard', '/leaderboard/'],
    ]);

    // Zero personal promo cards or external rajchandra.me promo links and VaultRailCard is hidden
    expect(screen.queryByTestId('promo-shuffle-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('vault-rail-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('ps5-game-switcher')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('quick-switch-games-card')).toHaveLength(1);
    const externalPromoHref = Array.from(document.querySelectorAll('a[href]')).find((a) =>
      /(day20|forkfolio|cgpa-calculator|lia|interact)\.rajchandra\.me|https:\/\/rajchandra\.me/i.test(
        a.getAttribute('href') || ''
      )
    );
    expect(externalPromoHref).toBeUndefined();
  });

  it('initializes category from ?category=3d, filters Chill Arcade Grid, tracks GA4, and syncs live scores', async () => {
    const trackSpy = vi.spyOn(analytics, 'trackEvent');
    const usageSpy = vi.spyOn(analytics, 'trackUsageAction');

    window.history.replaceState({}, '', '/?category=3d');
    render(<HubPage />);
    await act(async () => {
      await Promise.resolve();
    });

    // Initialized directly into 3D filter from query param
    expect(screen.getByTestId('category-tab-3d')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('game-card-stack-tower-3d')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-color-tile')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-marble-tilt-3d')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-cube-runner-3d')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-world-cricket-league')).toBeInTheDocument();
    expect(screen.queryByTestId('game-card-2048')).not.toBeInTheDocument();

    // Filter Puzzle (4 games)
    fireEvent.click(screen.getByTestId('category-tab-puzzle'));
    expect(usageSpy).toHaveBeenCalledWith('hub_category_filtered', { category: 'puzzle' });
    expect(screen.getByTestId('game-card-color-tile')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-2048')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-block-fit')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-word-sprint')).toBeInTheDocument();
    expect(screen.queryByTestId('game-card-memory-pulse')).not.toBeInTheDocument();

    // Filter Zen (3 games)
    fireEvent.click(screen.getByTestId('category-tab-zen'));
    expect(usageSpy).toHaveBeenCalledWith('hub_category_filtered', { category: 'zen' });
    expect(screen.getByTestId('game-card-marble-tilt-3d')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-memory-pulse')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-tile-match')).toBeInTheDocument();
    expect(screen.queryByTestId('game-card-2048')).not.toBeInTheDocument();

    // Filter Reflex (5 games)
    fireEvent.click(screen.getByTestId('category-tab-reflex'));
    expect(usageSpy).toHaveBeenCalledWith('hub_category_filtered', { category: 'reflex' });
    expect(screen.getByTestId('game-card-stack-tower-3d')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-cube-runner-3d')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-world-cricket-league')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-reaction-tap')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-snake-zen')).toBeInTheDocument();
    expect(screen.queryByTestId('game-card-tile-match')).not.toBeInTheDocument();

    // Back to All (12 games)
    fireEvent.click(screen.getByTestId('category-tab-all'));
    expect(usageSpy).toHaveBeenCalledWith('hub_category_filtered', { category: 'all' });
    expect(screen.getByTestId('game-card-color-tile')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-snake-zen')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-stack-tower-3d')).toBeInTheDocument();

    // Prevent jsdom anchor navigation while verifying GA4 tracking
    const playColorTile = screen.getByTestId('play-game-color-tile');
    const gridStackTower = screen.getByTestId('play-game-stack-tower-3d');
    playColorTile.addEventListener('click', (e) => e.preventDefault());
    gridStackTower.addEventListener('click', (e) => e.preventDefault());

    fireEvent.click(playColorTile);
    expect(trackSpy).toHaveBeenCalledWith('hub_game_selected', {
      game_id: 'color-tile',
      source: 'arcade_grid',
      category: 'puzzle',
    });

    fireEvent.click(gridStackTower);
    expect(trackSpy).toHaveBeenCalledWith('hub_game_selected', {
      game_id: 'stack-tower-3d',
      source: 'arcade_grid',
      category: 'reflex',
    });
  });

  it('filters app-launcher grid via instant search, handles IME-safe submit, clears query, and recovers from empty matches', async () => {
    const trackSpy = vi.spyOn(analytics, 'trackEvent');
    const usageSpy = vi.spyOn(analytics, 'trackUsageAction');

    render(<HubPage />);
    await act(async () => {
      await Promise.resolve();
    });

    const searchInput = screen.getByTestId('hub-search-input');
    expect(screen.queryByTestId('hub-search-clear')).not.toBeInTheDocument();

    // Filter down to World Cricket League
    fireEvent.change(searchInput, { target: { value: 'cricket' } });
    expect(screen.getByTestId('hub-filter-status')).toHaveTextContent('1 of 12 games shown');
    expect(screen.getByTestId('game-card-world-cricket-league')).toBeInTheDocument();
    expect(screen.queryByTestId('game-card-color-tile')).not.toBeInTheDocument();

    // IME composing submit is ignored
    const form = searchInput.closest('form');
    const composingEvent = new Event('submit', { bubbles: true, cancelable: true });
    Object.defineProperty(composingEvent, 'isComposing', { value: true });
    form.dispatchEvent(composingEvent);
    expect(usageSpy).not.toHaveBeenCalledWith('hub_search_submitted', expect.anything());

    // Normal submit logs zero-PII result_count only
    fireEvent.submit(form);
    expect(usageSpy).toHaveBeenCalledWith('hub_search_submitted', {
      category: 'all',
      result_count: 1,
    });

    // Launching from search tags source as app_search
    const playCricket = screen.getByTestId('play-game-world-cricket-league');
    playCricket.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(playCricket);
    expect(trackSpy).toHaveBeenCalledWith('hub_game_selected', {
      game_id: 'world-cricket-league',
      source: 'app_search',
      category: 'reflex',
    });

    // Clear button restores all 12 apps
    fireEvent.click(screen.getByTestId('hub-search-clear'));
    expect(usageSpy).toHaveBeenCalledWith('hub_search_cleared', { category: 'all' });
    expect(searchInput).toHaveValue('');
    expect(screen.getByTestId('hub-filter-status')).toHaveTextContent('12 of 12 games shown');

    // Empty state inside a specific category + 1-tap reset back to All 12 apps
    fireEvent.click(screen.getByTestId('category-tab-zen'));
    fireEvent.change(searchInput, { target: { value: 'spaceship' } });
    expect(screen.getByTestId('hub-filter-status')).toHaveTextContent('0 of 12 games shown');
    const emptyState = screen.getByTestId('hub-empty-state');
    expect(emptyState).toHaveTextContent('No games match "spaceship" in Zen');

    fireEvent.click(screen.getByTestId('hub-search-reset'));
    expect(usageSpy).toHaveBeenCalledWith('hub_filters_reset');
    expect(searchInput).toHaveValue('');
    expect(screen.getByTestId('category-tab-all')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('hub-filter-status')).toHaveTextContent('12 of 12 games shown');
  });

  it('renders CgpaWelcomeBanner for UTM arrival, tracks CTAs, persists dismissal, and keeps Sunlit Desk rules', async () => {
    const trackSpy = vi.spyOn(analytics, 'trackEvent');
    window.history.replaceState(
      {},
      '',
      '/?utm_source=cgpa-calculator&utm_medium=game_shelf&ref_uni=vit'
    );

    const { unmount } = render(<HubPage />);
    await act(async () => {
      await Promise.resolve();
    });

    const banner = screen.getByTestId('cgpa-welcome-banner');
    expect(banner).toBeInTheDocument();
    expect(banner).toHaveTextContent('Welcome from VIT CGPA Calculator — pick a quick game to recharge.');
    expect(banner.textContent).not.toContain('!');
    expect(banner.innerHTML).not.toMatch(/font-bold|uppercase|tracking-wider/);

    const cricketCta = screen.getByTestId('cgpa-welcome-cta-cricket');
    const reactionCta = screen.getByTestId('cgpa-welcome-cta-reaction');
    expect(cricketCta).toHaveAttribute('href', '/games/world-cricket-league/');
    expect(cricketCta).toHaveTextContent('Play Cricket 3D');
    expect(reactionCta).toHaveAttribute('href', '/games/reaction-tap/');
    expect(reactionCta).toHaveTextContent('Beat Reaction Tap');

    cricketCta.addEventListener('click', (e) => e.preventDefault());
    reactionCta.addEventListener('click', (e) => e.preventDefault());

    fireEvent.click(cricketCta);
    expect(trackSpy).toHaveBeenCalledWith('cgpa_welcome_cta_clicked', {
      game_id: 'world-cricket-league',
      ref_uni: 'vit',
    });

    fireEvent.click(reactionCta);
    expect(trackSpy).toHaveBeenCalledWith('cgpa_welcome_cta_clicked', {
      game_id: 'reaction-tap',
      ref_uni: 'vit',
    });

    const dismissBtn = screen.getByTestId('cgpa-welcome-dismiss');
    fireEvent.click(dismissBtn);
    expect(trackSpy).toHaveBeenCalledWith('cgpa_welcome_dismissed', { ref_uni: 'vit' });
    expect(window.sessionStorage.getItem('gh_cgpa_welcome_dismissed')).toBe('1');
    expect(screen.queryByTestId('cgpa-welcome-banner')).not.toBeInTheDocument();

    // Remains hidden across remount in the same session
    unmount();
    render(<HubPage />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByTestId('cgpa-welcome-banner')).not.toBeInTheDocument();
  });

  it('renders CgpaWelcomeBanner for cgpa-calculator referrer without query params and keeps zero external links', async () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://cgpa-calculator.rajchandra.me/');

    render(<HubPage />);
    await act(async () => {
      await Promise.resolve();
    });

    const banner = screen.getByTestId('cgpa-welcome-banner');
    expect(banner).toHaveTextContent('Welcome from CGPA Calculator — pick a quick game to recharge.');
    expect(banner.textContent).not.toContain('!');

    const externalCgpaLink = Array.from(document.querySelectorAll('a[href]')).find((a) =>
      /cgpa-calculator\.rajchandra\.me/i.test(a.getAttribute('href') || '')
    );
    expect(externalCgpaLink).toBeUndefined();
  });

  it('supports stored session attribution, all university labels, and blocked storage fallbacks', () => {
    window.sessionStorage.setItem(
      'ct_funnel_attribution',
      JSON.stringify({ source: 'other', ref_uni: 'vit' })
    );
    expect(readCgpaArrivalContext()).toBeNull();

    window.sessionStorage.setItem(
      'ct_funnel_attribution',
      JSON.stringify({ source: 'cgpa-calculator' })
    );
    expect(readCgpaArrivalContext()).toEqual({ source: 'cgpa-calculator', ref_uni: '' });

    window.sessionStorage.setItem(
      'ct_funnel_attribution',
      JSON.stringify({ source: 'cgpa-calculator', ref_uni: 'anna' })
    );
    const { unmount } = render(<CgpaWelcomeBanner />);
    expect(screen.getByTestId('cgpa-welcome-banner')).toHaveTextContent(
      'Welcome from Anna University CGPA Calculator — pick a quick game to recharge.'
    );
    unmount();

    window.history.replaceState({}, '', '/?utm_source=cgpa-calculator&ref_uni=srm');
    const srmRender = render(<CgpaWelcomeBanner />);
    expect(screen.getByTestId('cgpa-welcome-banner')).toHaveTextContent(
      'Welcome from SRMIST CGPA Calculator — pick a quick game to recharge.'
    );
    srmRender.unmount();

    expect(readCgpaArrivalContext(null, null)).toBeNull();
    expect(
      readCgpaArrivalContext(
        { location: { search: '' }, sessionStorage: null },
        { referrer: 'cgpa-calculator.rajchandra.me' }
      )
    ).toEqual({ source: 'cgpa-calculator', ref_uni: '' });
    expect(
      readCgpaArrivalContext(
        {
          get location() {
            throw new Error('blocked');
          },
        },
        null
      )
    ).toBeNull();

    // Blocked sessionStorage during mount & dismiss
    const storageProto = Object.getPrototypeOf(window.sessionStorage);
    vi.spyOn(storageProto, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    vi.spyOn(storageProto, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    window.history.replaceState({}, '', '/?utm_source=cgpa-calculator&ref_uni=ktu');
    render(<CgpaWelcomeBanner />);
    expect(screen.getByTestId('cgpa-welcome-banner')).toHaveTextContent(
      'Welcome from KTU CGPA Calculator — pick a quick game to recharge.'
    );
    fireEvent.click(screen.getByTestId('cgpa-welcome-dismiss'));
    expect(screen.queryByTestId('cgpa-welcome-banner')).not.toBeInTheDocument();
  });

  it('covers Game of the Day determinism, Recently Played strip, and related games catalog helpers', async () => {
    const trackSpy = vi.spyOn(analytics, 'trackEvent');
    const featuredA = getFeaturedGameOfDay(new Date('2026-12-19T06:00:00Z'));
    const featuredB = getFeaturedGameOfDay(new Date('2026-12-19T12:00:00Z'));
    expect(featuredA.id).toBe(featuredB.id);
    expect(STUDY_BREAK_GAMES.some((g) => g.id === featuredA.id)).toBe(true);

    expect(getRelatedGames('cube-runner-3d', 4)).toHaveLength(4);
    expect(getRelatedGames('cube-runner-3d', 4).some((g) => g.id === 'cube-runner-3d')).toBe(false);
    expect(getRelatedGames('nonexistent', 4)).toEqual([]);

    // Initially empty recently played
    expect(getRecentlyPlayedIds()).toEqual([]);
    expect(getRecentlyPlayed()).toEqual([]);

    recordRecentlyPlayed('snake-zen');
    recordRecentlyPlayed('2048');
    recordRecentlyPlayed('snake-zen');
    expect(getRecentlyPlayedIds()).toEqual(['snake-zen', '2048']);
    expect(getRecentlyPlayed(2).map((g) => g.id)).toEqual(['snake-zen', '2048']);

    render(<HubPage />);
    await act(async () => {
      await Promise.resolve();
    });

    const recentSection = screen.getByTestId('hub-recently-played');
    expect(recentSection).toBeInTheDocument();
    const recentSnake = screen.getByTestId('recent-game-snake-zen');
    expect(recentSnake).toHaveAttribute('href', '/games/snake-zen/');
    recentSnake.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(recentSnake);
    expect(trackSpy).toHaveBeenCalledWith('hub_game_selected', {
      game_id: 'snake-zen',
      source: 'recently_played',
      category: 'reflex',
    });

    const featuredPlay = screen.getByTestId('hub-featured-play-btn');
    featuredPlay.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(featuredPlay);
    expect(trackSpy).toHaveBeenCalledWith(
      'hub_game_selected',
      expect.objectContaining({ source: 'game_of_day' })
    );

    // Game of the Day hides when a category filter is active
    fireEvent.click(screen.getByTestId('category-tab-3d'));
    expect(screen.queryByTestId('hub-game-of-day')).not.toBeInTheDocument();

    // Recently Played hides during active search
    fireEvent.click(screen.getByTestId('category-tab-all'));
    fireEvent.change(screen.getByTestId('hub-search-input'), { target: { value: 'snake' } });
    expect(screen.queryByTestId('hub-recently-played')).not.toBeInTheDocument();
    expect(screen.queryByTestId('hub-game-of-day')).not.toBeInTheDocument();
  });

  it('initializes searchQuery directly from ?q= URL param for Schema.org SearchAction deep links', async () => {
    window.history.replaceState({}, '', '/?q=prism');
    render(<HubPage />);
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId('hub-search-input')).toHaveValue('prism');
    expect(screen.getByTestId('game-card-cube-runner-3d')).toBeInTheDocument();
    expect(screen.queryByTestId('game-card-snake-zen')).not.toBeInTheDocument();
  });
});
