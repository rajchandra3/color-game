import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/AppShell.jsx';
import { GameSwitcherPS5 } from '../components/GameSwitcherPS5.jsx';
import { STUDY_BREAK_GAMES } from '../config/gamesCatalog.js';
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

function mockTrackGeometry(track, tileEls, { centerOnIndex = 0, tileWidth = 108, gap = 12 } = {}) {
  const step = tileWidth + gap;
  const trackWidth = 360;
  const trackCenter = trackWidth / 2;
  const targetCenter = centerOnIndex * step + tileWidth / 2;
  const offset = trackCenter - targetCenter;

  track.getBoundingClientRect = () => ({
    left: 0,
    right: trackWidth,
    width: trackWidth,
    top: 0,
    bottom: 130,
    height: 130,
  });

  tileEls.forEach((slideEl, idx) => {
    const left = offset + idx * step;
    slideEl.getBoundingClientRect = () => ({
      left,
      right: left + tileWidth,
      width: tileWidth,
      top: 0,
      bottom: 120,
      height: 120,
    });
  });
}

describe('GameSwitcherPS5', () => {
  it('renders semantic carousel markup, all 12 games, 3D badges, zero font-bold, zero exclamation marks, and empty initial status', () => {
    const { container } = render(<GameSwitcherPS5 activeRouteKey="game-2048" />);

    const section = screen.getByTestId('ps5-game-switcher');
    expect(section).toHaveAttribute('aria-roledescription', 'carousel');
    expect(section).toHaveAttribute('aria-label', 'Switch games');
    expect(section.textContent).not.toContain('!');
    expect(container.querySelectorAll('.font-bold')).toHaveLength(0);

    const slides = within(section).getAllByRole('group', { hidden: false }).filter(
      (el) => el.getAttribute('aria-roledescription') === 'slide'
    );
    expect(slides).toHaveLength(12);
    slides.forEach((slide, idx) => {
      expect(slide).toHaveAttribute('aria-label', `${idx + 1} of 12`);
    });

    for (const game of STUDY_BREAK_GAMES) {
      const tile = screen.getByTestId(`ps5-tile-${game.id}`);
      expect(tile).toHaveAttribute('href', game.href);
      if (game.is3D) {
        expect(screen.getByTestId(`ps5-tile-3d-${game.id}`)).toHaveTextContent('3D');
      } else {
        expect(screen.queryByTestId(`ps5-tile-3d-${game.id}`)).not.toBeInTheDocument();
      }
    }

    // Active route 2048 Chill highlighted and marked aria-current="page"
    const tile2048 = screen.getByTestId('ps5-tile-2048');
    expect(tile2048).toHaveAttribute('aria-current', 'page');
    expect(tile2048).toHaveAttribute('data-highlighted', 'true');
    expect(screen.getByTestId('ps5-tile-active-bar-2048')).toHaveClass('opacity-100');
    expect(screen.getByTestId('ps5-tile-active-bar-snake-zen')).toHaveClass('opacity-0');
    expect(screen.getByTestId('ps5-switcher-counter')).toHaveTextContent('3 / 12');

    // Spotlight bar matches 2048 Chill
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('2048 Chill');
    expect(screen.getByTestId('ps5-spotlight-meta')).toHaveTextContent('Tactile number merge');
    expect(screen.getByTestId('ps5-spotlight-meta')).toHaveTextContent('Puzzle · 3 min');
    const playLink = screen.getByTestId('ps5-switcher-play-link');
    expect(playLink).toHaveAttribute('href', '/games/2048/');
    expect(playLink).toHaveTextContent('Play');
    expect(playLink.querySelector('svg')).toHaveClass('fill-current');

    // Status region starts silent on load
    const status = screen.getByTestId('ps5-switcher-status');
    expect(status).toHaveAttribute('role', 'status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveClass('sr-only');
    expect(status).toHaveTextContent('');
  });

  it('maps Color Tile routes (classic, daily, blitz) and falls back cleanly on unknown routes', () => {
    const { rerender } = render(<GameSwitcherPS5 activeRouteKey="daily" />);
    expect(screen.getByTestId('ps5-tile-color-tile')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('Color Tile');

    rerender(<GameSwitcherPS5 activeRouteKey="blitz" />);
    expect(screen.getByTestId('ps5-tile-color-tile')).toHaveAttribute('aria-current', 'page');

    rerender(<GameSwitcherPS5 activeRouteKey="game-world-cricket-league" />);
    expect(screen.getByTestId('ps5-tile-world-cricket-league')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('World Cricket League');

    rerender(<GameSwitcherPS5 activeRouteKey="unknown-route" />);
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('Cube Runner 3D');
    expect(screen.getByTestId('ps5-tile-cube-runner-3d')).not.toHaveAttribute('aria-current');
  });

  it('supports continuous looping via track.scrollBy (never scrollIntoView) and updates spotlight on hover, focus, and arrow keys', () => {
    const scrollIntoViewSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewSpy;
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }));

    render(<GameSwitcherPS5 activeRouteKey="game-cube-runner-3d" />);
    const track = screen.getByTestId('ps5-switcher-track');
    const scrollBySpy = vi.fn();
    track.scrollBy = scrollBySpy;

    const slideEls = Array.from(track.querySelectorAll('[aria-roledescription="slide"]'));
    mockTrackGeometry(track, slideEls, { centerOnIndex: 0 });

    // Prev from index 0 wraps continuously to index 11 (Reaction Tap)
    fireEvent.click(screen.getByTestId('ps5-switcher-prev'));
    expect(screen.getByTestId('ps5-switcher-counter')).toHaveTextContent('12 / 12');
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('Reaction Tap');
    expect(screen.getByTestId('ps5-switcher-play-link')).toHaveAttribute('href', '/games/reaction-tap/');
    expect(scrollBySpy).toHaveBeenCalledTimes(1);
    expect(scrollBySpy.mock.calls[0][0]).toEqual({ left: 1320, behavior: 'smooth' });
    expect(scrollIntoViewSpy).not.toHaveBeenCalled();

    // Next from index 11 wraps continuously back to index 0 (Cube Runner 3D)
    mockTrackGeometry(track, slideEls, { centerOnIndex: 11 });
    fireEvent.click(screen.getByTestId('ps5-switcher-next'));
    expect(screen.getByTestId('ps5-switcher-counter')).toHaveTextContent('1 / 12');
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('Cube Runner 3D');
    expect(scrollBySpy).toHaveBeenCalledTimes(2);
    expect(scrollBySpy.mock.calls[1][0]).toEqual({ left: -1320, behavior: 'smooth' });
    expect(scrollIntoViewSpy).not.toHaveBeenCalled();

    // Hover and focus update spotlight without navigating away
    fireEvent.mouseEnter(screen.getByTestId('ps5-tile-marble-tilt-3d'));
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('Marble Tilt 3D');
    expect(screen.getByTestId('ps5-switcher-counter')).toHaveTextContent('7 / 12');

    fireEvent.focus(screen.getByTestId('ps5-tile-word-sprint'));
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('Word Sprint');
    expect(screen.getByTestId('ps5-switcher-counter')).toHaveTextContent('5 / 12');

    // Keyboard ArrowRight / ArrowLeft on focused tile updates spotlight and moves focus
    const tileWord = screen.getByTestId('ps5-tile-word-sprint');
    act(() => {
      tileWord.focus();
    });
    fireEvent.keyDown(track, { key: 'ArrowRight' });
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('Color Tile');
    expect(document.activeElement).toBe(screen.getByTestId('ps5-tile-color-tile'));

    fireEvent.keyDown(track, { key: 'ArrowLeft' });
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('Word Sprint');
    expect(document.activeElement).toBe(tileWord);

    // ArrowRight when focus is on track itself updates spotlight without forcing focus onto tiles
    act(() => {
      track.focus();
    });
    fireEvent.keyDown(track, { key: 'ArrowRight' });
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('Color Tile');
    expect(document.activeElement).toBe(track);
    fireEvent.keyDown(track, { key: 'Enter' });
    expect(scrollIntoViewSpy).not.toHaveBeenCalled();
  });

  it('respects prefers-reduced-motion and handles zero-delta or layoutless jsdom scrollBy calls', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
    render(<GameSwitcherPS5 activeRouteKey="game-snake-zen" />);
    const track = screen.getByTestId('ps5-switcher-track');
    const scrollBySpy = vi.fn();
    track.scrollBy = scrollBySpy;

    // Layoutless fallback (getBoundingClientRect width 0) still calculates non-zero delta and uses behavior: 'auto'
    fireEvent.click(screen.getByTestId('ps5-switcher-next'));
    expect(scrollBySpy).toHaveBeenCalledWith({ left: 124, behavior: 'auto' });

    // Zero delta when already centered immediately updates polite status without waiting for scrollend
    const slideEls = Array.from(track.querySelectorAll('[aria-roledescription="slide"]'));
    mockTrackGeometry(track, slideEls, { centerOnIndex: 3 });
    fireEvent.click(screen.getByTestId('ps5-switcher-next'));
    expect(screen.getByTestId('ps5-switcher-status')).toHaveTextContent('Stack Tower 3D, 4 of 12');
  });

  it('updates polite status region on scrollend when supported and falls back to debounced scroll when unsupported', () => {
    // Case 1: scrollend supported
    window.onscrollend = null;
    const { unmount } = render(<GameSwitcherPS5 activeRouteKey="game-snake-zen" />);
    const track1 = screen.getByTestId('ps5-switcher-track');
    track1.scrollBy = vi.fn();
    const slideEls1 = Array.from(track1.querySelectorAll('[aria-roledescription="slide"]'));
    mockTrackGeometry(track1, slideEls1, { centerOnIndex: 1 });

    fireEvent.click(screen.getByTestId('ps5-switcher-next'));
    expect(screen.getByTestId('ps5-switcher-status')).toHaveTextContent('');
    fireEvent(track1, new Event('scrollend'));
    expect(screen.getByTestId('ps5-switcher-status')).toHaveTextContent('2048 Chill, 3 of 12');

    // Manual scroll settles to nearest slide on scrollend
    mockTrackGeometry(track1, slideEls1, { centerOnIndex: 5 });
    fireEvent(track1, new Event('scrollend'));
    expect(screen.getByTestId('ps5-switcher-status')).toHaveTextContent('Color Tile, 6 of 12');
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('Color Tile');
    unmount();
    delete window.onscrollend;

    // Case 2: scrollend unsupported -> debounced scroll fallback
    vi.useFakeTimers();
    render(<GameSwitcherPS5 activeRouteKey="game-cube-runner-3d" />);
    const track2 = screen.getByTestId('ps5-switcher-track');
    const slideEls2 = Array.from(track2.querySelectorAll('[aria-roledescription="slide"]'));
    mockTrackGeometry(track2, slideEls2, { centerOnIndex: 2 });

    // Rapid consecutive scroll events reset debounce timer before settling
    mockTrackGeometry(track2, slideEls2, { centerOnIndex: 1 });
    fireEvent.scroll(track2);
    act(() => {
      vi.advanceTimersByTime(60);
    });
    mockTrackGeometry(track2, slideEls2, { centerOnIndex: 3 });
    fireEvent.scroll(track2);
    expect(screen.getByTestId('ps5-switcher-status')).toHaveTextContent('');
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(screen.getByTestId('ps5-switcher-status')).toHaveTextContent('Stack Tower 3D, 4 of 12');
  });

  it('tracks ps5_switcher_game analytics on tile click and spotlight Play click', () => {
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

    fireEvent.mouseEnter(screen.getByTestId('ps5-tile-cube-runner-3d'));
    const playLink = screen.getByTestId('ps5-switcher-play-link');
    playLink.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(playLink);
    expect(usageSpy).toHaveBeenCalledWith('ps5_switcher_game', {
      target_key: 'cube-runner-3d',
      from_route: 'game-2048',
      source: 'spotlight',
    });
  });

  it('integrates inside AppShell on game routes, hides on hub and how-to-play, removes duplicate mobile QuickSwitch, and drops obsolete Focus Mode drawer button', async () => {
    const { rerender } = render(
      <AppShell routeKey="game-snake-zen" contentGroup="gaming_hub_snake_zen" gameId="snake-zen" showVaultRail={false}>
        <div data-testid="stage-child">Snake</div>
      </AppShell>
    );
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId('ps5-game-switcher')).toBeInTheDocument();
    expect(screen.getByTestId('ps5-spotlight-title')).toHaveTextContent('Snake Zen');
    // Only the desktop right-rail QuickSwitchGamesCard remains (no duplicate mobile card)
    expect(screen.getAllByTestId('quick-switch-games-card')).toHaveLength(1);
    expect(screen.getByText('v5.28.1')).toBeInTheDocument();
    expect(screen.getByTestId('floating-presence-anchor')).toBeInTheDocument();

    // Color Tile classic route shows PS5 switcher, Vault, and mobile drawer without obsolete Focus Mode button
    rerender(
      <AppShell routeKey="classic" contentGroup="color_tile_classic" gameId="color-tile">
        <div data-testid="stage-child">Color Tile</div>
      </AppShell>
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId('ps5-game-switcher')).toBeInTheDocument();
    expect(screen.getByTestId('ps5-tile-color-tile')).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByTestId('mobile-menu-btn'));
    const drawer = screen.getByTestId('mobile-menu-drawer');
    expect(within(drawer).queryByText('Focus Mode')).not.toBeInTheDocument();
    expect(within(drawer).queryByText('3D / 2D Lite')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('mobile-menu-close-btn'));

    // Hidden on hub and how-to-play
    rerender(
      <AppShell routeKey="hub" contentGroup="gaming_hub" showVaultRail={false}>
        <div data-testid="stage-child">Hub</div>
      </AppShell>
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByTestId('ps5-game-switcher')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('quick-switch-games-card')).toHaveLength(1);

    rerender(
      <AppShell routeKey="how-to-play" contentGroup="gaming_hub_guide" showVaultRail={false}>
        <div data-testid="stage-child">How To Play</div>
      </AppShell>
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByTestId('ps5-game-switcher')).not.toBeInTheDocument();

    rerender(
      <AppShell routeKey="leaderboard" contentGroup="gaming_hub_leaderboard" showVaultRail={false}>
        <div data-testid="stage-child">Leaderboard</div>
      </AppShell>
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByTestId('ps5-game-switcher')).not.toBeInTheDocument();
    expect(screen.queryByTestId('floating-presence-anchor')).not.toBeInTheDocument();

    rerender(
      <AppShell routeKey="profile" contentGroup="gaming_hub_profile" showVaultRail={false}>
        <div data-testid="stage-child">Profile</div>
      </AppShell>
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByTestId('ps5-game-switcher')).not.toBeInTheDocument();
    expect(screen.queryByTestId('floating-presence-anchor')).not.toBeInTheDocument();
  });
});
