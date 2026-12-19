import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GAME_IDENTITY_SPECS,
  GameIdentityMark,
  getGameIdentitySpec,
} from '../components/GameIdentityMark.jsx';
import {
  GameCountdownOverlay,
  GameIntroOverlay,
  GamePauseOverlay,
  useGameResumeCountdown,
} from '../components/GameArcadeLifecycle.jsx';
import { PostGameResultCard } from '../components/PostGameResultCard.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { STUDY_BREAK_GAMES } from '../config/gamesCatalog.js';

function CountdownHarness({ onComplete, onTabHidden }) {
  const { isCountingDown, countdownStep, countdownProgress, startCountdown, cancelCountdown } =
    useGameResumeCountdown({
      numberMs: 400,
      goMs: 200,
      onComplete,
      onTabHidden,
    });
  return (
    <div>
      <button type="button" data-testid="start-cd" onClick={startCountdown}>
        Start
      </button>
      <button type="button" data-testid="cancel-cd" onClick={cancelCountdown}>
        Cancel
      </button>
      <span data-testid="cd-active">{String(isCountingDown)}</span>
      {isCountingDown && (
        <GameCountdownOverlay
          step={countdownStep}
          progressFraction={countdownProgress}
          testId="harness-cd-overlay"
          valueTestId="harness-cd-val"
        />
      )}
    </div>
  );
}

describe('GameIdentityMark & 12-game identity specs', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
  });

  afterEach(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('defines bespoke identity specs, marks, tiles, and lockups for all 12 catalog games + sub-modes', () => {
    expect(STUDY_BREAK_GAMES.length).toBe(12);
    for (const game of STUDY_BREAK_GAMES) {
      const spec = getGameIdentitySpec(game.id);
      expect(spec.id).toBe(game.id);
      expect(spec.tagline.length).toBeGreaterThan(5);
      expect(GAME_IDENTITY_SPECS[game.id]).toBeDefined();

      const { unmount: u1 } = render(
        <GameIdentityMark gameId={game.id} variant="mark" size={40} />
      );
      expect(screen.getByTestId(`game-identity-mark-${game.id}`)).toBeInTheDocument();
      u1();

      const { unmount: u2 } = render(
        <GameIdentityMark gameId={game.id} variant="tile" size={64} />
      );
      expect(screen.getByTestId(`game-identity-tile-${game.id}`)).toBeInTheDocument();
      u2();

      const { unmount: u3 } = render(
        <GameIdentityMark gameId={game.id} variant="lockup" size={48} showTagline={true} />
      );
      expect(screen.getByTestId(`game-identity-lockup-${game.id}`)).toHaveTextContent(spec.tagline);
      u3();
    }

    // Sub-modes & fallback
    expect(getGameIdentitySpec('color-tile-daily').id).toBe('color-tile-daily');
    expect(getGameIdentitySpec('color-tile-blitz').id).toBe('color-tile-blitz');
    expect(getGameIdentitySpec('unknown-id').id).toBe('cube-runner-3d');
  });

  it('renders GameIntroOverlay and GamePauseOverlay in dark and adaptive surfaces with callbacks', () => {
    const onStart = vi.fn();
    const onResume = vi.fn();
    const onRestart = vi.fn();
    const onExit = vi.fn();

    const { rerender } = render(
      <GameIntroOverlay
        gameId="snake-zen"
        heading="Ready to glide"
        objective="Collect apples across the 16x16 grid."
        controlsHint="Swipe or press Arrow keys"
        modeSelector={<span data-testid="custom-modes">Zen / Classic</span>}
        onStart={onStart}
        surface="dark"
      />
    );
    expect(screen.getByTestId('game-intro-overlay')).toHaveTextContent('Glide. Grow. Flow.');
    expect(screen.getByTestId('custom-modes')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arcade-intro-start-btn'));
    expect(onStart).toHaveBeenCalledTimes(1);

    rerender(
      <GamePauseOverlay
        gameId="2048"
        onResume={onResume}
        onRestart={onRestart}
        onExit={onExit}
        surface="adaptive"
      />
    );
    expect(screen.getByTestId('game-paused-overlay')).toHaveTextContent('Paused');
    fireEvent.click(screen.getByTestId('game-resume-btn'));
    expect(onResume).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('game-pause-restart-btn'));
    expect(onRestart).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('game-pause-exit-btn'));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('runs useGameResumeCountdown 3 -> 2 -> 1 -> GO!, blocks duplicate starts, and cancels on tab blur', () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    const onTabHidden = vi.fn();

    render(<CountdownHarness onComplete={onComplete} onTabHidden={onTabHidden} />);
    expect(screen.getByTestId('cd-active')).toHaveTextContent('false');

    fireEvent.click(screen.getByTestId('start-cd'));
    // Duplicate click while counting down is ignored
    fireEvent.click(screen.getByTestId('start-cd'));
    expect(screen.getByTestId('harness-cd-val')).toHaveTextContent('3');

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByTestId('harness-cd-val')).toHaveTextContent('2');

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByTestId('harness-cd-val')).toHaveTextContent('1');

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByTestId('harness-cd-val')).toHaveTextContent('GO!');
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('cd-active')).toHaveTextContent('false');

    // Start again and simulate tab visibility loss -> cancels countdown and fires onTabHidden
    fireEvent.click(screen.getByTestId('start-cd'));
    expect(screen.getByTestId('cd-active')).toHaveTextContent('true');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(onTabHidden).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('cd-active')).toHaveTextContent('false');
  });

  it('supports dark variant PostGameResultCard with gameId emblem, xpEarned, primaryAction, and GamePlayArena onPause', () => {
    const onPause = vi.fn();
    render(
      <GamePlayArena
        active={true}
        gameId="stack-tower-3d"
        title="Stack Tower 3D"
        onPause={onPause}
        onEndGame={() => {}}
        onExit={() => {}}
      >
        <PostGameResultCard
          variant="dark"
          gameId="stack-tower-3d"
          gameTitle="Stack Tower 3D"
          headline="Tower complete"
          subheadline="24 floors stacked"
          scoreLabel="Tower Score"
          score={840}
          scoreUnit="pts"
          personalBest={920}
          xpEarned={15}
          highlights={[
            { label: 'Floor', value: '24' },
            { label: 'Streak', value: '6x' },
            { label: 'Mode', value: 'Zen' },
            { label: 'Rank', value: '#3' },
          ]}
          primaryAction={<button type="button" data-testid="next-action">Next</button>}
        >
          <div data-testid="custom-child-slot">Bonus detail</div>
        </PostGameResultCard>
      </GamePlayArena>
    );

    fireEvent.click(screen.getByTestId('arena-pause-btn'));
    expect(onPause).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('postgame-result-card')).toHaveTextContent('+15 XP');
    expect(screen.getByTestId('custom-child-slot')).toBeInTheDocument();
    expect(screen.getByTestId('next-action')).toBeInTheDocument();
  });
});
