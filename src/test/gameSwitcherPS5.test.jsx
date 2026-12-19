import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/AppShell.jsx';
import { GameSwitcherPS5 } from '../components/GameSwitcherPS5.jsx';
import { getRelatedGames, STUDY_BREAK_GAMES } from '../config/gamesCatalog.js';
import * as analytics from '../services/analytics.js';

beforeEach(() => {
  window.localStorage?.clear?.();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline in unit test')));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('GameSwitcherPS5 (More games to explore)', () => {
  it('renders More games to explore heading, See all link, related-first cards, responsive track classes, and excludes current game', () => {
    render(<GameSwitcherPS5 activeRouteKey="game-2048" />);

    const section = screen.getByTestId('ps5-game-switcher');
    expect(section).toHaveAttribute('aria-label', 'More games to explore');
    expect(section).toHaveTextContent('More games to explore');
    expect(section.textContent).not.toContain('!');

    const seeAll = screen.getByTestId('ps5-switcher-see-all');
    expect(seeAll).toHaveAttribute('href', '/');
    expect(seeAll).toHaveTextContent('See all');

    const track = screen.getByTestId('ps5-switcher-track');
    expect(track).toHaveClass('snap-x', 'md:grid', 'md:grid-cols-2', 'lg:grid-cols-4');

    // Excludes active game (2048) and caps at default 8 items
    expect(screen.queryByTestId('ps5-tile-2048')).not.toBeInTheDocument();
    const tiles = track.querySelectorAll('a[data-testid^="ps5-tile-"]');
    expect(tiles).toHaveLength(8);

    // Related games appear first in deterministic order
    const relatedIds = getRelatedGames('2048', 4).map((g) => `ps5-tile-${g.id}`);
    const renderedFirstFour = Array.from(tiles)
      .slice(0, 4)
      .map((el) => el.getAttribute('data-testid'));
    expect(renderedFirstFour).toEqual(relatedIds);

    // 3D games expose accessible 3D label
    const first3D = STUDY_BREAK_GAMES.find(
      (g) => g.is3D && track.querySelector(`[data-testid="ps5-tile-${g.id}"]`)
    );
    expect(first3D).toBeDefined();
    expect(screen.getByTestId(`ps5-tile-3d-${first3D.id}`)).toHaveTextContent('3D');
  });

  it('maps Color Tile routes (classic, daily, blitz), explicit gameId, maxItems, and unknown routes cleanly', () => {
    const { rerender } = render(<GameSwitcherPS5 activeRouteKey="daily" />);
    expect(screen.queryByTestId('ps5-tile-color-tile')).not.toBeInTheDocument();

    rerender(<GameSwitcherPS5 activeRouteKey="blitz" />);
    expect(screen.queryByTestId('ps5-tile-color-tile')).not.toBeInTheDocument();

    rerender(<GameSwitcherPS5 activeRouteKey="game-world-cricket-league" maxItems={4} />);
    expect(screen.queryByTestId('ps5-tile-world-cricket-league')).not.toBeInTheDocument();
    expect(screen.getByTestId('ps5-switcher-track').querySelectorAll('a[data-testid^="ps5-tile-"]')).toHaveLength(4);

    rerender(<GameSwitcherPS5 gameId="snake-zen" />);
    expect(screen.queryByTestId('ps5-tile-snake-zen')).not.toBeInTheDocument();

    rerender(<GameSwitcherPS5 activeRouteKey="unknown-route" maxItems={12} />);
    expect(screen.getByTestId('ps5-tile-cube-runner-3d')).toBeInTheDocument();
    expect(screen.getByTestId('ps5-switcher-track').querySelectorAll('a[data-testid^="ps5-tile-"]')).toHaveLength(12);
  });

  it('tracks ps5_switcher_game analytics on tile click', () => {
    const usageSpy = vi.spyOn(analytics, 'trackUsageAction');
    render(<GameSwitcherPS5 activeRouteKey="game-2048" />);

    const blockFitTile = screen.getByTestId('ps5-tile-block-fit');
    blockFitTile.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(blockFitTile);
    expect(usageSpy).toHaveBeenCalledWith('ps5_switcher_game', {
      target_key: 'block-fit',
      from_route: 'game-2048',
      source: 'tile',
    });
  });

  it('integrates inside AppShell on game routes, hides on hub, how-to-play, leaderboard, and profile', async () => {
    const { rerender } = render(
      <AppShell routeKey="game-snake-zen" contentGroup="gaming_hub_snake_zen" gameId="snake-zen" showVaultRail={false}>
        <div data-testid="stage-child">Snake</div>
      </AppShell>
    );
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId('ps5-game-switcher')).toBeInTheDocument();
    expect(screen.queryByTestId('ps5-tile-snake-zen')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('quick-switch-games-card')).toHaveLength(1);
    expect(screen.getByText('v5.42.0')).toBeInTheDocument();
    expect(screen.getByTestId('floating-presence-anchor')).toBeInTheDocument();

    // Color Tile classic route shows More games to explore without self-tile, and drops obsolete Focus Mode drawer button
    rerender(
      <AppShell routeKey="classic" contentGroup="color_tile_classic" gameId="color-tile">
        <div data-testid="stage-child">Color Tile</div>
      </AppShell>
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId('ps5-game-switcher')).toBeInTheDocument();
    expect(screen.queryByTestId('ps5-tile-color-tile')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('mobile-menu-btn'));
    const drawer = screen.getByTestId('mobile-menu-drawer');
    expect(within(drawer).queryByText('Focus Mode')).not.toBeInTheDocument();
    expect(within(drawer).queryByText('3D / 2D Lite')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('mobile-menu-close-btn'));

    // Hidden on hub, how-to-play, leaderboard, and profile
    for (const [routeKey, contentGroup] of [
      ['hub', 'gaming_hub'],
      ['how-to-play', 'gaming_hub_guide'],
      ['leaderboard', 'gaming_hub_leaderboard'],
      ['profile', 'gaming_hub_profile'],
    ]) {
      rerender(
        <AppShell routeKey={routeKey} contentGroup={contentGroup} showVaultRail={false}>
          <div data-testid="stage-child">{routeKey}</div>
        </AppShell>
      );
      await act(async () => {
        await Promise.resolve();
      });
      expect(screen.queryByTestId('ps5-game-switcher')).not.toBeInTheDocument();
    }
  });
});
