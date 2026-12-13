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
  it('defines all 8 STUDY_BREAK_GAMES in familiar-first order with equal weight and covers catalog helpers', () => {
    expect(GAME_CATEGORIES.map((c) => c.key)).toEqual(['all', 'puzzle', 'zen', 'reflex']);
    expect(STUDY_BREAK_GAMES).toHaveLength(8);
    expect(STUDY_BREAK_GAMES.every((g) => g.featured === false)).toBe(true);

    expect(
      STUDY_BREAK_GAMES.map((g) => ({
        id: g.id,
        href: g.href,
        category: g.category,
        bestUnit: g.bestUnit,
      }))
    ).toEqual([
      { id: 'snake-zen', href: '/games/snake-zen/', category: 'reflex', bestUnit: 'pts' },
      { id: '2048', href: '/games/2048/', category: 'puzzle', bestUnit: 'pts' },
      { id: 'word-sprint', href: '/games/word-sprint/', category: 'puzzle', bestUnit: 'pts' },
      { id: 'color-tile', href: '/color-tile/', category: 'puzzle', bestUnit: 'pts' },
      { id: 'block-fit', href: '/games/block-fit/', category: 'puzzle', bestUnit: 'pts' },
      { id: 'tile-match', href: '/games/tile-match/', category: 'zen', bestUnit: 'pts' },
      { id: 'memory-pulse', href: '/games/memory-pulse/', category: 'zen', bestUnit: 'lvl' },
      { id: 'reaction-tap', href: '/games/reaction-tap/', category: 'reflex', bestUnit: 'ms' },
    ]);

    expect(getGameById('color-tile')?.quickLinks?.map((q) => q.href)).toEqual([
      '/daily/',
      '/blitz/',
    ]);
    expect(getGameById('block-fit')?.href).toBe('/games/block-fit/');
    expect(getGameById('word-sprint')?.href).toBe('/games/word-sprint/');
    expect(getGameById('snake-zen')?.href).toBe('/games/snake-zen/');
    expect(getGameById('missing')).toBeNull();

    expect(filterGamesByCategory('all')).toHaveLength(8);
    expect(filterGamesByCategory('puzzle').map((g) => g.id)).toEqual([
      '2048',
      'word-sprint',
      'color-tile',
      'block-fit',
    ]);
    expect(filterGamesByCategory('zen').map((g) => g.id)).toEqual(['tile-match', 'memory-pulse']);
    expect(filterGamesByCategory('reflex').map((g) => g.id)).toEqual([
      'snake-zen',
      'reaction-tap',
    ]);

    expect(pickRandomGame({ excludeId: 'snake-zen', random: () => 0 }).id).toBe('2048');
    expect(pickRandomGame({ random: () => 0.99 }).id).toBe('reaction-tap');

    const reaction = getGameById('reaction-tap');
    expect(formatGameBestBadge(null, null)).toBe('New');
    expect(formatGameBestBadge(reaction, null)).toBe('New');
    expect(formatGameBestBadge(reaction, { score: 195 })).toBe('195 ms');
    expect(formatGameBestBadge(reaction, { score: 195, label: '195 ms' })).toBe('195 ms');
  });

  it('renders HubPage calm 2-line header, equal-weight 8-game grid without oversized hero, AdSense slot, and zero personal promos', async () => {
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

    // Welcome strip & profile (calm copy, no exclamation marks)
    const welcome = screen.getByTestId('hub-welcome-strip');
    expect(within(welcome).getByRole('heading', { level: 1, name: 'Study Break' })).toBeInTheDocument();
    expect(welcome).toHaveTextContent(
      'Take five between chapters. Eight quiet browser games with zero accounts.'
    );
    expect(welcome.textContent).not.toContain('!');
    expect(screen.getByTestId('hub-streak-badge')).toHaveTextContent('1d Streak');
    expect(screen.getByTestId('hub-level-progress')).toHaveTextContent('Lv 1');
    expect(screen.getByTestId('hub-level-progress')).toHaveTextContent('65/150 XP');

    // No oversized Featured #1 Color Tile hero block
    expect(screen.queryByTestId('hub-hero-color-tile')).not.toBeInTheDocument();

    // Policy-safe mid-hub horizontal Google AdSense slot
    const midAd = document.querySelector('[data-ad-location="hub-mid-horizontal"]');
    expect(midAd).not.toBeNull();
    expect(midAd).toHaveAttribute('data-ad-managed', 'true');
    expect(midAd).toHaveAttribute('data-ad-load', 'eager');
    expect(midAd).toHaveAttribute('data-ad-slot', '5996761391');

    // Equal-weight Arcade Grid shows all 8 games in familiar-first order
    const grid = screen.getByTestId('hub-arcade-grid');
    const cardIds = Array.from(grid.querySelectorAll('article[data-testid^="game-card-"]')).map((el) =>
      el.getAttribute('data-testid')
    );
    expect(cardIds).toEqual([
      'game-card-snake-zen',
      'game-card-2048',
      'game-card-word-sprint',
      'game-card-color-tile',
      'game-card-block-fit',
      'game-card-tile-match',
      'game-card-memory-pulse',
      'game-card-reaction-tap',
    ]);

    for (const game of STUDY_BREAK_GAMES) {
      const card = screen.getByTestId(`game-card-${game.id}`);
      expect(card).toHaveClass('sb-card-enter', 'sb-card-hover');
    }

    // Color Tile card includes inline Daily 5 & Blitz 60s links and neutral artwork stage
    const colorTileCard = screen.getByTestId('game-card-color-tile');
    expect(within(colorTileCard).getByText('Daily 5').closest('a')).toHaveAttribute('href', '/daily/');
    expect(within(colorTileCard).getByText('Blitz 60s').closest('a')).toHaveAttribute('href', '/blitz/');
    expect(screen.getByTestId('game-best-color-tile')).toHaveTextContent('340 pts');
    expect(screen.getByTestId('game-best-reaction-tap')).toHaveTextContent('212 ms');

    expect(screen.getByText('v4.1.0')).toBeInTheDocument();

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

    // Visible FAQ section matching Hub FAQPage JSON-LD
    const faqSection = screen.getByTestId('hub-faq-section');
    expect(within(faqSection).getByRole('heading', { level: 2, name: 'Common questions' })).toBeInTheDocument();
    expect(within(faqSection).getByText('What is Study Break?')).toBeInTheDocument();
    expect(within(faqSection).getByText('How do you play Color Tile?')).toBeInTheDocument();
    expect(within(faqSection).getByText('Are Study Break games free?')).toBeInTheDocument();

    const externalPromoHref = Array.from(document.querySelectorAll('a[href]')).find((a) =>
      /(day20|forkfolio|cgpa-calculator|lia|interact)\.rajchandra\.me|https:\/\/rajchandra\.me/i.test(
        a.getAttribute('href') || ''
      )
    );
    expect(externalPromoHref).toBeUndefined();
  });

  it('filters Chill Arcade Grid by category, tracks hub_category_filtered & hub_game_selected, syncs profile, and launches Surprise me', async () => {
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

    // Click Surprise me
    fireEvent.click(screen.getByTestId('surprise-me-btn'));
    expect(onLaunchGame).toHaveBeenCalledTimes(1);
    expect(STUDY_BREAK_GAMES.map((g) => g.id)).toContain(onLaunchGame.mock.calls[0][0].id);
    expect(trackSpy).toHaveBeenCalledWith(
      'hub_game_selected',
      expect.objectContaining({ source: 'surprise_me' })
    );

    // Prevent jsdom anchor navigation while verifying GA4 tracking
    const playColorTile = screen.getByTestId('play-game-color-tile');
    const gridBlockFit = screen.getByTestId('play-game-block-fit');
    playColorTile.addEventListener('click', (e) => e.preventDefault());
    gridBlockFit.addEventListener('click', (e) => e.preventDefault());

    fireEvent.click(playColorTile);
    expect(trackSpy).toHaveBeenCalledWith('hub_game_selected', {
      game_id: 'color-tile',
      source: 'arcade_grid',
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
