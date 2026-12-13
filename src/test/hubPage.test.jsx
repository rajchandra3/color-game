import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GAME_CATEGORIES,
  STUDY_BREAK_GAMES,
  filterGamesByCategory,
  formatGameBestBadge,
  getGameById,
  pickRandomGame,
} from '../config/gamesCatalog.js';
import { HubPage } from '../pages/HubPage.jsx';
import * as analytics from '../services/analytics.js';
import {
  recordGameResult,
  resetStudyBreakProfileForTest,
} from '../services/studyBreakProfile.js';

beforeEach(() => {
  window.localStorage?.clear?.();
  resetStudyBreakProfileForTest();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline in unit test')));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('gamesCatalog & HubPage', () => {
  it('defines all 8 STUDY_BREAK_GAMES with Color Tile first and covers catalog helpers', () => {
    expect(GAME_CATEGORIES.map((c) => c.key)).toEqual(['all', 'puzzle', 'zen', 'reflex']);
    expect(STUDY_BREAK_GAMES).toHaveLength(8);
    expect(STUDY_BREAK_GAMES[0].id).toBe('color-tile');
    expect(STUDY_BREAK_GAMES[0].href).toBe('/color-tile/');
    expect(STUDY_BREAK_GAMES[0].featured).toBe(true);
    expect(STUDY_BREAK_GAMES[0].accent).toBe('#E5484D');
    expect(STUDY_BREAK_GAMES[0].quickLinks.map((q) => q.href)).toEqual([
      '/color-tile/',
      '/daily/',
      '/blitz/',
    ]);

    expect(
      STUDY_BREAK_GAMES.slice(1).map((g) => ({
        id: g.id,
        href: g.href,
        category: g.category,
        bestUnit: g.bestUnit,
      }))
    ).toEqual([
      { id: '2048', href: '/games/2048/', category: 'puzzle', bestUnit: 'pts' },
      { id: 'block-fit', href: '/games/block-fit/', category: 'puzzle', bestUnit: 'pts' },
      { id: 'word-sprint', href: '/games/word-sprint/', category: 'puzzle', bestUnit: 'pts' },
      { id: 'memory-pulse', href: '/games/memory-pulse/', category: 'zen', bestUnit: 'lvl' },
      { id: 'tile-match', href: '/games/tile-match/', category: 'zen', bestUnit: 'pts' },
      { id: 'reaction-tap', href: '/games/reaction-tap/', category: 'reflex', bestUnit: 'ms' },
      { id: 'snake-zen', href: '/games/snake-zen/', category: 'reflex', bestUnit: 'pts' },
    ]);

    expect(getGameById('block-fit')?.href).toBe('/games/block-fit/');
    expect(getGameById('word-sprint')?.href).toBe('/games/word-sprint/');
    expect(getGameById('snake-zen')?.href).toBe('/games/snake-zen/');
    expect(getGameById('missing')).toBeNull();

    expect(filterGamesByCategory('all')).toHaveLength(8);
    expect(filterGamesByCategory('puzzle').map((g) => g.id)).toEqual([
      'color-tile',
      '2048',
      'block-fit',
      'word-sprint',
    ]);
    expect(filterGamesByCategory('zen').map((g) => g.id)).toEqual(['memory-pulse', 'tile-match']);
    expect(filterGamesByCategory('reflex').map((g) => g.id)).toEqual([
      'reaction-tap',
      'snake-zen',
    ]);

    expect(pickRandomGame({ excludeId: 'color-tile', random: () => 0 }).id).toBe('2048');
    expect(pickRandomGame({ random: () => 0.99 }).id).toBe('snake-zen');

    const reaction = getGameById('reaction-tap');
    expect(formatGameBestBadge(null, null)).toBe('New');
    expect(formatGameBestBadge(reaction, null)).toBe('New');
    expect(formatGameBestBadge(reaction, { score: 195 })).toBe('195 ms');
    expect(formatGameBestBadge(reaction, { score: 195, label: '195 ms' })).toBe('195 ms');
  });

  it('renders HubPage welcome strip, Hero Color Tile card with animated RGB orbs, AdSense slot, and 8-game Chill Arcade grid', async () => {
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

    // Welcome strip & profile
    const welcome = screen.getByTestId('hub-welcome-strip');
    expect(within(welcome).getByRole('heading', { level: 1, name: 'Study Break' })).toBeInTheDocument();
    expect(screen.getByTestId('hub-streak-badge')).toHaveTextContent('1d Streak');
    expect(screen.getByTestId('hub-level-progress')).toHaveTextContent('Lv 1');
    expect(screen.getByTestId('hub-level-progress')).toHaveTextContent('65/150 XP');

    // Featured #1 Hero Card — Color Tile + floating RGB orbs
    const hero = screen.getByTestId('hub-hero-color-tile');
    expect(hero).toHaveTextContent('Featured #1');
    expect(hero.querySelector('.sb-orb-float-1')).not.toBeNull();
    expect(hero.querySelector('.sb-orb-float-2')).not.toBeNull();
    expect(hero.querySelector('.sb-orb-float-3')).not.toBeNull();
    expect(screen.getByTestId('hero-best-badge')).toHaveTextContent('Best: 340 pts');
    expect(screen.getByTestId('hero-play-color-tile')).toHaveAttribute('href', '/color-tile/');
    expect(within(hero).getByText('Daily 5').closest('a')).toHaveAttribute('href', '/daily/');
    expect(within(hero).getByText('Blitz 60s').closest('a')).toHaveAttribute('href', '/blitz/');
    expect(within(hero).getByText('Leaderboard').closest('a')).toHaveAttribute('href', '/leaderboard/');

    // Policy-safe mid-hub horizontal Google AdSense slot
    const midAd = document.querySelector('[data-ad-location="hub-mid-horizontal"]');
    expect(midAd).not.toBeNull();
    expect(midAd).toHaveAttribute('data-ad-managed', 'true');
    expect(midAd).toHaveAttribute('data-ad-load', 'eager');
    expect(midAd).toHaveAttribute('data-ad-slot', '5996761391');

    // Arcade Grid shows all 8 games with stagger & lift classes
    expect(screen.getByText(/Eight fast, distraction-free games/i)).toBeInTheDocument();
    for (const game of STUDY_BREAK_GAMES) {
      const card = screen.getByTestId(`game-card-${game.id}`);
      expect(card).toBeInTheDocument();
      expect(card).toHaveClass('sb-card-enter', 'sb-card-hover');
    }
    expect(screen.getByTestId('game-best-reaction-tap')).toHaveTextContent('212 ms');

    expect(screen.getByText('v3.1.0')).toBeInTheDocument();

    // More dropdown in AppShell lists remaining games & tools without wrapping primary nav
    fireEvent.click(screen.getByTestId('nav-more-btn'));
    const moreMenu = screen.getByTestId('nav-more-menu');
    expect(moreMenu).toBeInTheDocument();
    expect(within(moreMenu).getByText('Snake Zen').closest('a')).toHaveAttribute('href', '/games/snake-zen/');
    expect(within(moreMenu).getByText('Memory Pulse').closest('a')).toHaveAttribute('href', '/games/memory-pulse/');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('nav-more-menu')).not.toBeInTheDocument();

    // Zero personal promo cards or external rajchandra.me promo links and VaultRailCard is hidden
    expect(screen.queryByTestId('promo-shuffle-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('vault-rail-card')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('quick-switch-games-card').length).toBeGreaterThanOrEqual(1);
    const externalPromoHref = Array.from(document.querySelectorAll('a[href]')).find((a) =>
      /(day20|forkfolio|cgpa-calculator|lia|interact)\.rajchandra\.me|https:\/\/rajchandra\.me/i.test(
        a.getAttribute('href') || ''
      )
    );
    expect(externalPromoHref).toBeUndefined();
  });

  it('filters Chill Arcade Grid by category, tracks hub_category_filtered & hub_game_selected, syncs profile, and launches Surprise Me', async () => {
    const trackSpy = vi.spyOn(analytics, 'trackEvent');
    const usageSpy = vi.spyOn(analytics, 'trackUsageAction');
    const onLaunchGame = vi.fn();
    render(<HubPage onLaunchGame={onLaunchGame} />);
    await act(async () => {
      await Promise.resolve();
    });

    // Filter Puzzle (4 games)
    fireEvent.click(screen.getByTestId('category-tab-puzzle'));
    expect(usageSpy).toHaveBeenCalledWith('hub_category_filtered', { category: 'puzzle' });
    expect(screen.getByTestId('game-card-color-tile')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-2048')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-block-fit')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-word-sprint')).toBeInTheDocument();
    expect(screen.queryByTestId('game-card-memory-pulse')).not.toBeInTheDocument();

    // Filter Zen (2 games)
    fireEvent.click(screen.getByTestId('category-tab-zen'));
    expect(usageSpy).toHaveBeenCalledWith('hub_category_filtered', { category: 'zen' });
    expect(screen.getByTestId('game-card-memory-pulse')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-tile-match')).toBeInTheDocument();
    expect(screen.queryByTestId('game-card-2048')).not.toBeInTheDocument();

    // Filter Reflex (2 games)
    fireEvent.click(screen.getByTestId('category-tab-reflex'));
    expect(usageSpy).toHaveBeenCalledWith('hub_category_filtered', { category: 'reflex' });
    expect(screen.getByTestId('game-card-reaction-tap')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-snake-zen')).toBeInTheDocument();
    expect(screen.queryByTestId('game-card-tile-match')).not.toBeInTheDocument();

    // Back to All (8 games)
    fireEvent.click(screen.getByTestId('category-tab-all'));
    expect(usageSpy).toHaveBeenCalledWith('hub_category_filtered', { category: 'all' });
    expect(screen.getByTestId('game-card-color-tile')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-snake-zen')).toBeInTheDocument();

    // Live profile update via sb-profile-change event
    act(() => {
      recordGameResult({ gameId: '2048', score: 1024, label: '1,024 pts', xpEarned: 160 });
    });
    expect(screen.getByTestId('hub-level-progress')).toHaveTextContent('Lv 2');
    expect(screen.getByTestId('game-best-2048')).toHaveTextContent('1,024 pts');

    // Click Surprise Me
    fireEvent.click(screen.getByTestId('surprise-me-btn'));
    expect(onLaunchGame).toHaveBeenCalledTimes(1);
    expect(STUDY_BREAK_GAMES.map((g) => g.id)).toContain(onLaunchGame.mock.calls[0][0].id);
    expect(trackSpy).toHaveBeenCalledWith(
      'hub_game_selected',
      expect.objectContaining({ source: 'surprise_me' })
    );

    // Prevent jsdom anchor navigation while verifying GA4 tracking
    const heroPlay = screen.getByTestId('hero-play-color-tile');
    const gridBlockFit = screen.getByTestId('play-game-block-fit');
    heroPlay.addEventListener('click', (e) => e.preventDefault());
    gridBlockFit.addEventListener('click', (e) => e.preventDefault());

    fireEvent.click(heroPlay);
    expect(trackSpy).toHaveBeenCalledWith('hub_game_selected', {
      game_id: 'color-tile',
      source: 'hero_cta',
      category: 'puzzle',
    });

    fireEvent.click(gridBlockFit);
    expect(trackSpy).toHaveBeenCalledWith('hub_game_selected', {
      game_id: 'block-fit',
      source: 'arcade_grid',
      category: 'puzzle',
    });
  });
});
