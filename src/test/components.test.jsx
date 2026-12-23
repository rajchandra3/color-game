import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Board2DLite } from '../components/Board2DLite.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import {
  GlobalLeaderboardSkeleton,
  HubPageSkeleton,
  GameLeaderboardSkeleton,
  MiniGameStageSkeleton,
  ProfileDrawerSkeleton,
  ProfilePageSkeleton,
  StudioStageSkeleton,
} from '../components/Skeletons.jsx';
import { ClassicPage } from '../pages/ClassicPage.jsx';
import { FocusArenaOverlay } from '../components/FocusArenaOverlay.jsx';
import { useTheme, getTimeBasedScheme } from '../hooks/useTheme.js';
import { markOnboardingSeen } from '../services/onboarding.js';

beforeEach(() => {
  window.localStorage?.clear?.();
  markOnboardingSeen();
});

function ThemeSiblingProbe() {
  const { isDark, isOverride, toggleTheme, setThemeScheme, resetToAutoTheme } = useTheme();
  return (
    <div>
      <span data-testid="probe-dark">{String(isDark)}</span>
      <span data-testid="probe-override">{String(isOverride)}</span>
      <button type="button" data-testid="probe-toggle" onClick={toggleTheme}>
        Toggle
      </button>
      <button type="button" data-testid="probe-auto" onClick={resetToAutoTheme}>
        Auto
      </button>
      <button type="button" data-testid="probe-dark-btn" onClick={() => setThemeScheme('dark')}>
        Dark
      </button>
    </div>
  );
}

describe('UI components', () => {
  it('renders Board2DLite tiles, handles clicks, misses, eliminations, and winner state', () => {
    const onSelect = vi.fn();
    const round = {
      roundId: 'r-1',
      difficulty: 'medium',
      clue: {
        channels: [
          { channel: 'red', value: 200, percentage: 78, showPercentage: true },
          { channel: 'green', value: 50, percentage: 20, showPercentage: false },
          { channel: 'blue', value: 100, percentage: 39, showPercentage: false },
        ],
      },
      tiles: [
        { id: 'tile-1', rgb: { r: 200, g: 50, b: 100 } },
        { id: 'tile-2', rgb: { r: 40, g: 180, b: 90 } },
        { id: 'tile-3', rgb: { r: 120, g: 80, b: 220 } },
        { id: 'tile-4', rgb: { r: 220, g: 210, b: 30 } },
      ],
    };

    const { rerender } = render(
      <Board2DLite
        round={round}
        eliminatedIds={['tile-3']}
        revealedMisses={{ 'tile-2': { percentage: { r: 16, g: 71, b: 35 } } }}
        onSelectTile={onSelect}
      />
    );

    const board = screen.getByTestId('board-2d-lite');
    expect(screen.getByTestId('clue-orb-red')).toBeInTheDocument();
    expect(screen.getByTestId('clue-orb-green')).toBeInTheDocument();
    expect(screen.getByTestId('clue-orb-blue')).toBeInTheDocument();
    expect(screen.getByTestId('clue-pips-red')).toHaveAttribute('aria-label', 'Red strength: Rich');
    expect(screen.getByTestId('mystery-diamond')).toBeInTheDocument();
    expect(screen.getByText('Eliminated')).toBeInTheDocument();
    expect(screen.getByText('Mint Leaf')).toBeInTheDocument();
    // Zero technical jargon (no %, #, or /255)
    expect(board.textContent).not.toMatch(/[%#]|\/255/);

    fireEvent.click(screen.getByTestId('tile-card-1'));
    expect(onSelect).toHaveBeenCalledWith('tile-1');

    expect(screen.getByTestId('tile-card-2')).toBeDisabled();
    expect(screen.getByTestId('tile-card-3')).toBeDisabled();

    rerender(
      <Board2DLite
        round={round}
        winnerTileId="tile-1"
        onSelectTile={onSelect}
      />
    );
    expect(screen.getByTestId('board-2d-lite')).toHaveAttribute('data-outcome', 'win');
    expect(screen.getByTestId('board-2d-lite')).toHaveClass('ct-win-stage-glow');
    expect(screen.getByLabelText('Tile 1 (Winner)')).toBeDisabled();
    expect(screen.getByLabelText('Tile 1 (Winner)')).toHaveClass('ct-win-pop');

    // Streak >= 3 win gold ring
    rerender(
      <Board2DLite
        round={round}
        winnerTileId="tile-1"
        outcome="win"
        streak={3}
        onSelectTile={onSelect}
      />
    );
    expect(screen.getByLabelText('Tile 1 (Winner)')).toHaveClass('border-amber-500');

    // Intermediate miss state
    rerender(
      <Board2DLite
        round={round}
        outcome="miss"
        selectedTileId="tile-2"
        revealedMisses={{ 'tile-2': { percentage: { r: 16, g: 71, b: 35 } } }}
        onSelectTile={onSelect}
      />
    );
    expect(screen.getByTestId('board-2d-lite')).toHaveAttribute('data-outcome', 'miss');
    expect(screen.getByTestId('tile-card-2')).toHaveClass('ct-loss-shake');

    // Loss state: NEVER renders win celebration even when winnerTileId is revealed
    rerender(
      <Board2DLite
        round={round}
        outcome="loss"
        selectedTileId="tile-2"
        winnerTileId="tile-1"
        revealedMisses={{ 'tile-2': { percentage: { r: 16, g: 71, b: 35 } } }}
        onSelectTile={onSelect}
      />
    );
    const lossBoard = screen.getByTestId('board-2d-lite');
    expect(lossBoard).toHaveAttribute('data-outcome', 'loss');
    expect(lossBoard).toHaveClass('ct-loss-stage-flash');
    expect(screen.queryByLabelText('Tile 1 (Winner)')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Tile 1 (Answer)')).toBeDisabled();
    expect(screen.getByLabelText('Tile 1 (Answer)')).not.toHaveClass('ct-win-pop');
    expect(screen.getByTestId('tile-card-2')).toHaveClass('ct-loss-shake');
    expect(screen.getByTestId('tile-card-4')).toHaveClass('ct-loss-droop');
  });

  it('renders structurally matched Skeletons without crashing', () => {
    render(
      <div>
        <StudioStageSkeleton />
        <StudioStageSkeleton />
        <GameLeaderboardSkeleton rows={4} />
        <ProfileDrawerSkeleton />
        <HubPageSkeleton />
        <MiniGameStageSkeleton cells={9} />
        <ProfilePageSkeleton />
        <GlobalLeaderboardSkeleton rows={3} />
      </div>
    );

    expect(screen.getAllByTestId('studio-stage-skeleton')).toHaveLength(2);
    expect(screen.getByTestId('game-leaderboard-skeleton')).toBeInTheDocument();
    expect(screen.getByTestId('profile-drawer-skeleton')).toBeInTheDocument();
    const hubSkeleton = screen.getByTestId('hub-page-skeleton');
    expect(hubSkeleton).toBeInTheDocument();
    expect(screen.getByTestId('hub-skeleton-app-grid').children).toHaveLength(12);
    expect(screen.getByTestId('mini-game-stage-skeleton')).toBeInTheDocument();
    expect(screen.getByTestId('profile-page-skeleton')).toBeInTheDocument();
    expect(screen.getByTestId('global-leaderboard-skeleton')).toBeInTheDocument();
  });

  it('plays ClassicPage in 2D fallback with Start Screen difficulty picker, chromeless HUD, Pause menu, and Next Round', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('offline in unit test'))
    );

    render(<ClassicPage />);

    await waitFor(() => {
      expect(screen.getByTestId('board-2d-lite')).toBeInTheDocument();
    });

    // Classic landing page keeps difficulty/hint/next controls strictly inside Focus Mode
    expect(screen.queryByTestId('classic-diff-medium')).not.toBeInTheDocument();
    expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('focus-arena-overlay')).toHaveAttribute('data-chromeless', 'true');
      expect(screen.getByTestId('classic-intro-overlay')).toBeInTheDocument();
    });

    // Switch to medium (4 tiles) on Start Screen without page reload
    fireEvent.click(screen.getByTestId('classic-diff-medium'));
    await waitFor(() => {
      expect(screen.getByTestId('tile-card-4')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-playing-hud')).toBeInTheDocument();
    });

    // No shortcut <kbd> clutter in action footer, and mobile rewarded buttons are inline-flex
    expect(screen.getByTestId('hint-btn')).toHaveTextContent('50/50 Hint');
    expect(screen.getByTestId('hint-btn')).not.toHaveTextContent('(H)');
    expect(screen.getByTestId('rewarded-hint-btn')).toHaveClass('inline-flex');
    expect(screen.getByTestId('rewarded-2x-btn')).toHaveClass('inline-flex');

    // Use 50/50 hint
    fireEvent.click(screen.getByTestId('hint-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('hint-btn')).toHaveTextContent('50/50 Used');
    });

    // Open Pause -> switch to Easy -> Resume -> play a round -> click Next Round
    fireEvent.click(screen.getByTestId('classic-pause-btn'));
    expect(screen.getByTestId('classic-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('classic-diff-easy'));
    fireEvent.click(screen.getByTestId('classic-resume-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('tile-card-2')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('next-round-btn')).toBeInTheDocument();
    });
    expect(screen.getByTestId('next-round-btn').querySelector('kbd')).toBeNull();

    fireEvent.click(screen.getByTestId('next-round-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('next-round-btn')).not.toBeInTheDocument();
    });

    vi.unstubAllGlobals();
  });

  it('uses time-of-day auto-theme (6am-7pm light, 7pm-6am dark), syncs across siblings, and resets to auto', () => {
    expect(getTimeBasedScheme(new Date('2026-12-12T06:00:00'))).toBe('light');
    expect(getTimeBasedScheme(new Date('2026-12-12T18:59:00'))).toBe('light');
    expect(getTimeBasedScheme(new Date('2026-12-12T19:00:00'))).toBe('dark');
    expect(getTimeBasedScheme(new Date('2026-12-12T02:00:00'))).toBe('dark');

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T12:00:00'));

    render(
      <div>
        <ThemeSiblingProbe />
        <ThemeSiblingProbe />
      </div>
    );

    const probes = screen.getAllByTestId('probe-dark');
    const overrides = screen.getAllByTestId('probe-override');
    expect(probes[0]).toHaveTextContent('false');
    expect(probes[1]).toHaveTextContent('false');
    expect(overrides[0]).toHaveTextContent('false');

    fireEvent.click(screen.getAllByTestId('probe-toggle')[0]);
    expect(probes[0]).toHaveTextContent('true');
    expect(probes[1]).toHaveTextContent('true');
    expect(overrides[0]).toHaveTextContent('true');
    expect(document.documentElement.dataset.theme).toBe('dark');

    // Reset back to time-of-day auto (noon -> light)
    fireEvent.click(screen.getAllByTestId('probe-auto')[1]);
    expect(probes[0]).toHaveTextContent('false');
    expect(probes[1]).toHaveTextContent('false');
    expect(overrides[0]).toHaveTextContent('false');

    vi.useRealTimers();
  });

  it('renders FocusArenaOverlay with mode switcher (?focus=1) and supports chromeless Escape -> onPause', () => {
    const onExit = vi.fn();
    const onPause = vi.fn();
    const { unmount } = render(
      <FocusArenaOverlay
        open={true}
        activeMode="classic"
        score={120}
        streak={3}
        multiplier="1.3"
        onExit={onExit}
      >
        <div>Stage Body</div>
      </FocusArenaOverlay>
    );

    const overlay = screen.getByTestId('focus-arena-overlay');
    expect(overlay).toBeInTheDocument();
    expect(screen.getAllByText('Classic')[0].closest('a')).toHaveAttribute('href', '/color-tile/?focus=1');
    expect(screen.getAllByText('Daily')[0].closest('a')).toHaveAttribute('href', '/daily/?focus=1');
    expect(screen.getAllByText('Blitz')[0].closest('a')).toHaveAttribute('href', '/blitz/?focus=1');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onExit).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('exit-focus-mode-btn'));
    expect(onExit).toHaveBeenCalledTimes(2);
    unmount();

    render(
      <FocusArenaOverlay
        open={true}
        chromeless={true}
        activeMode="classic"
        onPause={onPause}
        onExit={onExit}
        hudOverlay={<div data-testid="custom-hud">HUD</div>}
        lifecycleOverlay={<div data-testid="custom-lifecycle">Lifecycle</div>}
      >
        <div>Chromeless Stage</div>
      </FocusArenaOverlay>
    );
    expect(screen.getByTestId('focus-arena-overlay')).toHaveAttribute('data-chromeless', 'true');
    expect(screen.getByTestId('custom-hud')).toBeInTheDocument();
    expect(screen.getByTestId('custom-lifecycle')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it('renders CelebrationBurst on trigger > 0 and auto-clears after 1100ms', () => {
    vi.useFakeTimers();
    const { rerender } = render(<CelebrationBurst trigger={0} variant="win" />);
    expect(screen.queryByTestId('celebration-burst')).not.toBeInTheDocument();

    rerender(<CelebrationBurst trigger={1} variant="milestone" />);
    const burst = screen.getByTestId('celebration-burst');
    expect(burst).toHaveAttribute('data-variant', 'milestone');
    expect(burst.querySelectorAll('.sb-confetti-fall')).toHaveLength(16);

    act(() => {
      vi.advanceTimersByTime(1150);
    });
    expect(screen.queryByTestId('celebration-burst')).not.toBeInTheDocument();
    vi.useRealTimers();
  });
});
