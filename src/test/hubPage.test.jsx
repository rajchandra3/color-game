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
  it('defines STUDY_BREAK_GAMES with Color Tile first and covers catalog helpers', () => {
    expect(GAME_CATEGORIES.map((c) => c.key)).toEqual(['all', 'puzzle', 'zen', 'reflex']);
    expect(STUDY_BREAK_GAMES).toHaveLength(5);
    expect(STUDY_BREAK_GAMES[0].id).toBe('color-tile');
    expect(STUDY_BREAK_GAMES[0].href).toBe('/color-tile/');
    expect(STUDY_BREAK_GAMES[0].featured).toBe(true);
    expect(STUDY_BREAK_GAMES[0].accent).toBe('#E5484D');
    expect(STUDY_BREAK_GAMES[0].quickLinks.map((q) => q.href)).toEqual([
      '/color-tile/',
      '/daily/',
      '/blitz/',
    ]);

    expect(STUDY_BREAK_GAMES.slice(1).map((g) => ({
      id: g.id,
      href: g.href,
      category: g.category,
      bestUnit: g.bestUnit,
    }))).toEqual([
      { id: '2048', href: '/games/2048/', category: 'puzzle', bestUnit: 'pts' },
      { id: 'memory-pulse', href: '/games/memory-pulse/', category: 'zen', bestUnit: 'lvl' },
      { id: 'tile-match', href: '/games/tile-match/', category: 'zen', bestUnit: 'pts' },
      { id: 'reaction-tap', href: '/games/reaction-tap/', category: 'reflex', bestUnit: 'ms' },
    ]);

    expect(getGameById('2048')?.href).toBe('/games/2048/');
    expect(getGameById('missing')).toBeNull();

    expect(filterGamesByCategory('all')).toHaveLength(5);
    expect(filterGamesByCategory('puzzle').map((g) => g.id)).toEqual(['color-tile', '2048']);
    expect(filterGamesByCategory('zen').map((g) => g.id)).toEqual(['memory-pulse', 'tile-match']);
    expect(filterGamesByCategory('reflex').map((g) => g.id)).toEqual(['reaction-tap']);

    expect(pickRandomGame({ excludeId: 'color-tile', random: () => 0 }).id).toBe('2048');
    expect(pickRandomGame({ random: () => 0.99 }).id).toBe('reaction-tap');

    const reaction = getGameById('reaction-tap');
    expect(formatGameBestBadge(null, null)).toBe('New');
    expect(formatGameBestBadge(reaction, null)).toBe('New');
    expect(formatGameBestBadge(reaction, { score: 195 })).toBe('195 ms');
    expect(formatGameBestBadge(reaction, { score: 195, label: '195 ms' })).toBe('195 ms');
  });

  it('renders HubPage welcome strip, Hero Color Tile card, AdSense slot, and Chill Arcade grid with zero personal promos', async () => {
    recordGameResult({ gameId: 'color-tile', score: 340, label: '340 pts', xpEarned: 45 });
    recordGameResult({ gameId: 'reaction-tap', score: 212, label: '212 ms', xpEarned: 20, lowerIsBetter: true });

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

    // Featured #1 Hero Card — Color Tile
    const hero = screen.getByTestId('hub-hero-color-tile');
    expect(hero).toHaveTextContent('Featured #1');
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

    // Arcade Grid shows all 5 games
    expect(screen.getByTestId('game-card-color-tile')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-2048')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-memory-pulse')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-tile-match')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-reaction-tap')).toBeInTheDocument();
    expect(screen.getByTestId('game-best-reaction-tap')).toHaveTextContent('212 ms');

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

  it('filters Chill Arcade Grid by category, syncs live profile updates, tracks hub_game_selected, and launches Surprise Me', async () => {
    const trackSpy = vi.spyOn(analytics, 'trackEvent');
    const onLaunchGame = vi.fn();
    render(<HubPage onLaunchGame={onLaunchGame} />);
    await act(async () => {
      await Promise.resolve();
    });

    // Filter Puzzle (2 games)
    fireEvent.click(screen.getByTestId('category-tab-puzzle'));
    expect(screen.getByTestId('game-card-color-tile')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-2048')).toBeInTheDocument();
    expect(screen.queryByTestId('game-card-memory-pulse')).not.toBeInTheDocument();

    // Filter Zen (2 games)
    fireEvent.click(screen.getByTestId('category-tab-zen'));
    expect(screen.getByTestId('game-card-memory-pulse')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-tile-match')).toBeInTheDocument();
    expect(screen.queryByTestId('game-card-2048')).not.toBeInTheDocument();

    // Filter Reflex (1 game)
    fireEvent.click(screen.getByTestId('category-tab-reflex'));
    expect(screen.getByTestId('game-card-reaction-tap')).toBeInTheDocument();
    expect(screen.queryByTestId('game-card-tile-match')).not.toBeInTheDocument();

    // Back to All (5 games)
    fireEvent.click(screen.getByTestId('category-tab-all'));
    expect(screen.getByTestId('game-card-color-tile')).toBeInTheDocument();
    expect(screen.getByTestId('game-card-reaction-tap')).toBeInTheDocument();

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
    const grid2048 = screen.getByTestId('play-game-2048');
    heroPlay.addEventListener('click', (e) => e.preventDefault());
    grid2048.addEventListener('click', (e) => e.preventDefault());

    fireEvent.click(heroPlay);
    expect(trackSpy).toHaveBeenCalledWith('hub_game_selected', {
      game_id: 'color-tile',
      source: 'hero_cta',
      category: 'puzzle',
    });

    fireEvent.click(grid2048);
    expect(trackSpy).toHaveBeenCalledWith('hub_game_selected', {
      game_id: '2048',
      source: 'arcade_grid',
      category: 'puzzle',
    });
  });
});
