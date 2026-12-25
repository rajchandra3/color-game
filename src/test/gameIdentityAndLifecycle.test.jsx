import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GAME_IDENTITY_SPECS,
  GameIdentityMark,
  getGameIdentitySpec,
} from '../components/GameIdentityMark.jsx';
import {
  ArcadeGameplayHud,
  ArcadePauseButton,
  GameCountdownOverlay,
  GameIntroOverlay,
  GamePauseOverlay,
  useGameResumeCountdown,
} from '../components/GameArcadeLifecycle.jsx';
import { FocusArenaOverlay } from '../components/FocusArenaOverlay.jsx';
import { PostGameResultCard } from '../components/PostGameResultCard.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { STUDY_BREAK_GAMES } from '../config/gamesCatalog.js';
import { resetMusicEngineForTest, setMusicMuted } from '../services/music.js';
import { setSoundMuted } from '../services/sound.js';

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

    // Verify Snake Zen renders the Cobra emblem (hood, golden belly scutes, white fangs & forked tongue)
    const { container: snakeContainer, unmount: uSnake } = render(
      <GameIdentityMark gameId="snake-zen" variant="tile" size={64} />
    );
    expect(snakeContainer.querySelector('path[fill="#FDE68A"]')).not.toBeNull();
    expect(snakeContainer.querySelector('path[stroke="#FB7185"]')).not.toBeNull();
    expect(snakeContainer.querySelectorAll('polygon[fill="#FFFFFF"]').length).toBe(2);
    uSnake();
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
    const startBtn = screen.getByTestId('arcade-intro-start-btn');
    const detailsCard = screen.getByTestId('arcade-intro-details');
    // Start button MUST appear above (before in DOM order) the details card
    expect(
      Boolean(startBtn.compareDocumentPosition(detailsCard) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
    fireEvent.click(startBtn);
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

  it('covers ArcadeGameplayHud, ArcadePauseButton, neutral/adaptive GameIntroOverlay + onBack, GamePauseOverlay audio/mode/end actions, and chromeless Escape-to-pause', async () => {
    resetMusicEngineForTest();
    setSoundMuted(false);

    const onBack = vi.fn();
    const onStart = vi.fn();
    const onPauseClick = vi.fn();
    const onResume = vi.fn();
    const onChangeMode = vi.fn();
    const onEndGame = vi.fn();
    const onExit = vi.fn();

    const { rerender, unmount } = render(
      <GameIntroOverlay
        gameId="color-tile"
        startLabel=""
        objective="Find the outlier tile."
        controlsHint="Tap the odd tile directly."
        onStart={onStart}
        onBack={onBack}
        surface="neutral"
      />
    );
    expect(screen.getByTestId('arcade-intro-brand')).toHaveTextContent('Two Minute Break');
    fireEvent.click(screen.getByTestId('arcade-intro-back-btn'));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('arcade-intro-start-btn')).toHaveTextContent('Start Color Tile');

    // DirectPlayShareButton: clipboard copy fallback & Web Share path
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const origShare = navigator.share;
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    window.history.replaceState({}, '', '/color-tile/play/');
    await act(async () => {
      fireEvent.click(screen.getByTestId('arcade-intro-share-btn'));
    });
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/color-tile/play/'));
    expect(screen.getByTestId('arcade-intro-share-btn')).toHaveAttribute(
      'aria-label',
      'Direct play link copied'
    );

    const shareMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: shareMock });
    await act(async () => {
      fireEvent.click(screen.getByTestId('arcade-intro-share-btn'));
    });
    expect(shareMock).toHaveBeenCalledWith(
      expect.objectContaining({ url: expect.stringContaining('/color-tile/play/') })
    );
    Object.defineProperty(navigator, 'share', { configurable: true, value: origShare });
    window.history.replaceState({}, '', '/');

    rerender(
      <GameIntroOverlay
        gameId="2048"
        objective="Merge tiles."
        controlsHint="Swipe board."
        onStart={onStart}
        surface="adaptive"
      />
    );
    expect(screen.queryByTestId('arcade-intro-back-btn')).not.toBeInTheDocument();

    // ArcadeGameplayHud across dark, neutral, and adaptive + dimmed + ArcadePauseButton placements
    const parentClick = vi.fn();
    rerender(
      <div onClick={parentClick} onPointerDown={parentClick} onTouchStart={parentClick}>
        <ArcadeGameplayHud
          surface="dark"
          dimmed={true}
          leftMetric={{ label: 'Dist', value: '120 m', testId: 'hud-dist', valueTestId: 'hud-dist-val' }}
          centerMetric={{ label: 'Score', value: '450', testId: 'hud-score', valueTestId: 'hud-score-val' }}
          rightSlot={<ArcadePauseButton placement="inline" testId="inline-pause-btn" onClick={onPauseClick} />}
        />
        <ArcadePauseButton placement="bottom-right" testId="floating-pause-btn" onClick={onPauseClick} />
      </div>
    );
    expect(screen.getByTestId('arcade-playing-hud')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('hud-dist-val')).toHaveTextContent('120 m');
    expect(screen.getByTestId('hud-score-val')).toHaveTextContent('450');

    fireEvent.pointerDown(screen.getByTestId('inline-pause-btn'));
    fireEvent.touchStart(screen.getByTestId('inline-pause-btn'));
    fireEvent.click(screen.getByTestId('inline-pause-btn'));
    fireEvent.click(screen.getByTestId('floating-pause-btn'));
    expect(onPauseClick).toHaveBeenCalledTimes(2);
    expect(parentClick).not.toHaveBeenCalled();

    rerender(
      <ArcadeGameplayHud
        surface="neutral"
        leftMetric={{ label: 'Round', value: '3' }}
        centerMetric={{ label: 'Score', value: '320', icon: null }}
      />
    );
    expect(screen.getByTestId('arcade-hud-left')).toHaveTextContent('3');
    expect(screen.getByTestId('arcade-hud-score')).toHaveTextContent('320');

    rerender(
      <ArcadeGameplayHud
        surface="adaptive"
        centerMetric={{ label: 'Best', value: '2048' }}
      />
    );
    expect(screen.getByTestId('arcade-hud-score')).toHaveTextContent('2048');

    // GamePauseOverlay with audio toggles, extraControls, onChangeMode, onEndGame, and default exitHref anchor
    rerender(
      <GamePauseOverlay
        gameId="marble-tilt-3d"
        surface="dark"
        onResume={onResume}
        onChangeMode={onChangeMode}
        changeModeLabel="Change Stage"
        onEndGame={onEndGame}
        onExit={null}
        exitHref="/games"
        extraControls={<div data-testid="pause-extra">Stage 4</div>}
      />
    );
    expect(screen.getByTestId('pause-extra')).toHaveTextContent('Stage 4');
    fireEvent.click(screen.getByTestId('pause-music-toggle'));
    expect(screen.getByTestId('pause-music-toggle')).toHaveTextContent('Music Off');
    act(() => {
      setMusicMuted(false);
    });
    expect(screen.getByTestId('pause-music-toggle')).toHaveTextContent('Music On');

    fireEvent.click(screen.getByTestId('pause-sfx-toggle'));
    expect(screen.getByTestId('pause-sfx-toggle')).toHaveTextContent('SFX Off');
    fireEvent.click(screen.getByTestId('pause-sfx-toggle'));
    expect(screen.getByTestId('pause-sfx-toggle')).toHaveTextContent('SFX On');

    fireEvent.click(screen.getByTestId('game-pause-mode-btn'));
    expect(onChangeMode).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('game-pause-end-btn'));
    expect(onEndGame).toHaveBeenCalledTimes(1);
    const exitAnchor = screen.getByTestId('game-pause-exit-btn');
    expect(exitAnchor).toHaveAttribute('href', '/games');
    exitAnchor.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(exitAnchor);

    // Adaptive pause overlay audio toggle branch
    rerender(
      <GamePauseOverlay
        gameId="2048"
        surface="adaptive"
        onResume={onResume}
        onExit={onExit}
      />
    );
    fireEvent.click(screen.getByTestId('pause-music-toggle'));
    fireEvent.click(screen.getByTestId('pause-music-toggle'));

    // Chromeless GamePlayArena: Escape triggers onPause when active & unpaused, then onExit when paused
    const arenaOnPause = vi.fn();
    const arenaOnExit = vi.fn();
    rerender(
      <GamePlayArena
        active={true}
        hideFullscreenHeader={true}
        paused={false}
        ended={false}
        onPause={arenaOnPause}
        onExit={arenaOnExit}
      >
        <div>Chromeless Stage</div>
      </GamePlayArena>
    );
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(arenaOnPause).toHaveBeenCalledTimes(1);
    expect(arenaOnExit).not.toHaveBeenCalled();

    rerender(
      <GamePlayArena
        active={true}
        hideFullscreenHeader={true}
        paused={true}
        ended={false}
        onPause={arenaOnPause}
        onExit={arenaOnExit}
      >
        <div>Chromeless Stage</div>
      </GamePlayArena>
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(arenaOnExit).toHaveBeenCalledTimes(1);

    // Chromeless FocusArenaOverlay: renders hudOverlay, lifecycleOverlay, bottomBar, and Escape -> onPause
    const focusOnPause = vi.fn();
    const focusOnExit = vi.fn();
    rerender(
      <FocusArenaOverlay
        open={true}
        chromeless={true}
        activeMode="classic"
        onPause={focusOnPause}
        onExit={focusOnExit}
        hudOverlay={<div data-testid="chromeless-hud">HUD</div>}
        lifecycleOverlay={<div data-testid="chromeless-lifecycle">Lifecycle</div>}
        bottomBar={<div data-testid="chromeless-bottom">Bottom</div>}
      >
        <div>Color Studio</div>
      </FocusArenaOverlay>
    );
    expect(screen.getByTestId('focus-arena-overlay')).toHaveAttribute('data-chromeless', 'true');
    expect(screen.getByTestId('chromeless-hud')).toBeInTheDocument();
    expect(screen.getByTestId('chromeless-lifecycle')).toBeInTheDocument();
    expect(screen.getByTestId('chromeless-bottom')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(focusOnPause).toHaveBeenCalledTimes(1);
    expect(focusOnExit).not.toHaveBeenCalled();

    rerender(
      <FocusArenaOverlay
        open={true}
        chromeless={true}
        activeMode="classic"
        onPause={null}
        onExit={focusOnExit}
      >
        <div>Color Studio</div>
      </FocusArenaOverlay>
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(focusOnExit).toHaveBeenCalledTimes(1);

    unmount();
    resetMusicEngineForTest();
    setSoundMuted(false);
  });
});
