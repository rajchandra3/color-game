import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/AppShell.jsx';
import { FocusArenaOverlay } from '../components/FocusArenaOverlay.jsx';
import { StudioCanvas3D } from '../components/StudioCanvas3D.jsx';
import {
  AUTO_NEXT_STORAGE_KEY,
  readAutoNextPreference,
  useAutoNext,
  writeAutoNextPreference,
} from '../hooks/useAutoNext.js';
import { BlitzPage, buildBlitzShareMoment } from '../pages/BlitzPage.jsx';
import { ClassicPage, buildClassicShareMoment, getFlowDifficulty } from '../pages/ClassicPage.jsx';
import { DailyPage, buildDailyShareMoment } from '../pages/DailyPage.jsx';
import * as colorEngine from '../services/colorEngine.js';
import * as h5Ads from '../services/h5Ads.js';
import { markOnboardingSeen, resetOnboardingSeen } from '../services/onboarding.js';
import { readStudyBreakProfile, resetStudyBreakProfileForTest } from '../services/studyBreakProfile.js';
import * as studioSceneModule from '../scene/ColorStudioScene.js';

vi.mock('../scene/ColorStudioScene.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    isWebGLAvailable: vi.fn(() => actual.isWebGLAvailable()),
    ColorStudioScene: vi.fn(function ColorStudioSceneProxy(...args) {
      return new actual.ColorStudioScene(...args);
    }),
  };
});

beforeEach(() => {
  localStorage.removeItem(AUTO_NEXT_STORAGE_KEY);
  resetStudyBreakProfileForTest();
  document.body.style.overflow = '';
  markOnboardingSeen();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.removeItem(AUTO_NEXT_STORAGE_KEY);
  resetStudyBreakProfileForTest();
  document.body.style.overflow = '';
  resetOnboardingSeen();
});

describe('Study Break · Color Tile v3.0.0 UX optimizations', () => {
  it('defaults useAutoNext to true, persists 1/0, handles storage errors, and syncs across hooks', () => {
    expect(readAutoNextPreference()).toBe(true);
    expect(writeAutoNextPreference(false)).toBe(false);
    expect(localStorage.getItem(AUTO_NEXT_STORAGE_KEY)).toBe('0');
    expect(readAutoNextPreference()).toBe(false);
    expect(writeAutoNextPreference(true)).toBe(true);
    expect(localStorage.getItem(AUTO_NEXT_STORAGE_KEY)).toBe('1');
    expect(readAutoNextPreference()).toBe(true);

    localStorage.removeItem(AUTO_NEXT_STORAGE_KEY);
    const brokenWin = {
      get localStorage() {
        throw new Error('blocked');
      },
    };
    expect(readAutoNextPreference(brokenWin)).toBe(true);
    expect(writeAutoNextPreference(true, brokenWin)).toBe(true);

    const { result } = renderHook(() => useAutoNext());
    expect(result.current.autoNext).toBe(true);

    act(() => {
      result.current.toggleAutoNext();
    });
    expect(result.current.autoNext).toBe(false);

    act(() => {
      writeAutoNextPreference(true);
    });
    expect(result.current.autoNext).toBe(true);
  });

  it('renders FocusArenaOverlay via document.body portal with z-[60], body scroll lock, and /color-tile/?focus=1', () => {
    const onExit = vi.fn();
    document.body.style.overflow = 'auto';

    const { container, rerender, unmount } = render(
      <FocusArenaOverlay open={true} activeMode="classic" score={120} streak={3} onExit={onExit}>
        <div data-testid="focus-child">Stage</div>
      </FocusArenaOverlay>
    );

    const overlay = screen.getByTestId('focus-arena-overlay');
    expect(overlay.parentElement).toBe(document.body);
    expect(container.querySelector('[data-testid="focus-arena-overlay"]')).toBeNull();
    expect(overlay).toHaveClass('z-[60]', '!m-0');
    expect(screen.getByTestId('focus-stage-container')).toHaveClass('min-h-full', 'touch-pan-y');
    expect(screen.getByTestId('focus-stage-container')).not.toHaveClass('min-h-0');
    expect(screen.getByTestId('focus-hud-row-2')).toBeInTheDocument();
    expect(screen.getByText('Classic').closest('a')).toHaveAttribute('href', '/color-tile/?focus=1');
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <FocusArenaOverlay open={false} activeMode="classic" score={120} streak={3} onExit={onExit}>
        <div data-testid="focus-child">Stage</div>
      </FocusArenaOverlay>
    );
    expect(screen.queryByTestId('focus-arena-overlay')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('auto');
    unmount();
  });

  it('falls back to 2D when WebGL fails and renders direct 3D stage without duplicate studio-tile-strip', () => {
    const makeRound = (count) => ({
      roundId: `seg-r-${count}`,
      clue: {
        channels: [
          { channel: 'red', value: 255, percentage: 100 },
          { channel: 'green', value: 128, percentage: 50 },
          { channel: 'blue', value: 0, percentage: 0 },
        ],
      },
      tiles: Array.from({ length: count }, (_, i) => ({
        id: `t${i + 1}`,
        rgb: { r: 20 * (i + 1), g: 128, b: 40 },
      })),
    });

    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = vi.fn((type) => {
      if (type === 'webgl2' || type === 'webgl') {
        return {};
      }
      return origGetContext ? origGetContext.call(this, type) : null;
    });
    window.WebGLRenderingContext = window.WebGLRenderingContext || function () {};

    const onFallback2D = vi.fn();
    const { unmount } = render(<StudioCanvas3D round={makeRound(2)} onFallback2D={onFallback2D} />);
    expect(onFallback2D).toHaveBeenCalledWith('webgl_init_failed');
    unmount();
    HTMLCanvasElement.prototype.getContext = origGetContext;

    const setRoundSpy = vi.fn();
    vi.mocked(studioSceneModule.isWebGLAvailable).mockReturnValue(true);
    vi.mocked(studioSceneModule.ColorStudioScene).mockImplementation(function MockStudio() {
      return {
        setTheme: vi.fn(),
        setSkin: vi.fn(),
        setRound: setRoundSpy,
        updateRoundState: vi.fn(),
        pressTile: vi.fn(),
        dispose: vi.fn(),
      };
    });

    const { rerender } = render(<StudioCanvas3D round={makeRound(2)} />);
    expect(screen.getByTestId('studio-3d-stage')).toBeInTheDocument();
    expect(screen.queryByTestId('studio-tile-strip')).not.toBeInTheDocument();
    expect(screen.getByTestId('clue-segments-red')).toBeInTheDocument();
    expect(setRoundSpy).toHaveBeenCalledTimes(1);

    rerender(<StudioCanvas3D round={makeRound(4)} />);
    expect(screen.queryByTestId('studio-tile-strip')).not.toBeInTheDocument();
    expect(setRoundSpy).toHaveBeenCalledTimes(2);

    rerender(<StudioCanvas3D round={makeRound(6)} />);
    expect(screen.queryByTestId('studio-tile-strip')).not.toBeInTheDocument();
    expect(setRoundSpy).toHaveBeenCalledTimes(3);
  });

  it('cycles Easy/Medium/Hard/Flow without skeleton flash via Start & Pause screens and ramps Flow difficulty', async () => {
    expect(getFlowDifficulty(0)).toBe('easy');
    expect(getFlowDifficulty(1)).toBe('easy');
    expect(getFlowDifficulty(2)).toBe('medium');
    expect(getFlowDifficulty(4)).toBe('medium');
    expect(getFlowDifficulty(5)).toBe('hard');

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('mobile-stage-difficulty-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('hint-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cross-game-chill-bar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-intro-overlay')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('hint-btn')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('classic-diff-medium'));
    expect(screen.queryByTestId('studio-stage-skeleton')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('tile-card-4')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('classic-diff-hard'));
    await waitFor(() => {
      expect(screen.getByTestId('tile-card-6')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('classic-diff-flow'));
    await waitFor(() => {
      expect(screen.queryByTestId('tile-card-4')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-playing-hud')).toBeInTheDocument();
      expect(screen.getByTestId('hint-btn')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('next-round-btn')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('hint-btn')).not.toBeInTheDocument();
  });

  it('triggers 950ms Auto-Next on win, shows BLAZING/FEVER/NEW BEST, preserves Blazing across rewarded ad breaks, and warmth tip on miss', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    vi.spyOn(colorEngine, 'generateLocalRound').mockImplementation(({ mode, difficulty }) => ({
      roundId: `auto-round-${Math.random().toString(36).slice(2, 7)}`,
      mode,
      difficulty,
      maxAttempts: 1,
      isLocal: true,
      clue: {
        channels: [
          { channel: 'red', value: 240, percentage: 94 },
          { channel: 'green', value: 40, percentage: 16 },
          { channel: 'blue', value: 40, percentage: 16 },
        ],
      },
      tiles: [
        { id: 'win-tile', rgb: { r: 240, g: 40, b: 40 } },
        { id: 'lose-tile', rgb: { r: 40, g: 40, b: 240 } },
      ],
    }));

    vi.spyOn(colorEngine, 'submitLocalGuess').mockImplementation((_rid, tileId, { streak }) => {
      const correct = tileId === 'win-tile';
      return {
        gameOver: true,
        correct,
        pointsAwarded: correct ? 50 : 0,
        streak: correct ? streak + 1 : 0,
        guessedTile: {
          id: tileId,
          rgb: correct ? { r: 240, g: 40, b: 40 } : { r: 40, g: 40, b: 240 },
        },
        revealedAnswer: { tileId: 'win-tile', rgb: { r: 240, g: 40, b: 40 } },
      };
    });

    const breakSpy = vi.spyOn(h5Ads, 'requestInterRunBreak').mockResolvedValue({ supported: false, shown: false });

    render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('desktop-auto-next-toggle')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-intro-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-playing-hud')).toBeInTheDocument();
    });

    vi.useFakeTimers();

    // Watch a 10s rewarded 2x Points ad before solving Round 1 — adBreakMs is refunded so <2.5s Blazing still triggers!
    await act(async () => {
      vi.advanceTimersByTime(800);
      fireEvent.click(screen.getByTestId('rewarded-2x-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(10500);
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
      await Promise.resolve();
      await Promise.resolve();
    });

    // Win rounds 1..3 to trigger BLAZING!, NEW BEST!, FEVER meter, and 950ms auto-next
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        fireEvent.click(screen.getByTestId('tile-card-1'));
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(screen.getByTestId('speed-callout')).toHaveTextContent('Blazing +50');
      expect(screen.getByTestId('new-best-pill')).toHaveTextContent('New best');
      expect(screen.getByTestId('auto-next-indicator')).toHaveTextContent('Auto-next…');

      if (i < 2) {
        await act(async () => {
          vi.advanceTimersByTime(960);
          await Promise.resolve();
          await Promise.resolve();
        });
      }
    }

    expect(screen.getByTestId('fever-meter')).toHaveTextContent('Fever');
    expect(readStudyBreakProfile().bestScores['color-tile'].score).toBe(150);

    // Advance into round 4, win rounds 4..7, then lose round 8 to trigger requestInterRunBreak
    for (let i = 3; i < 7; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(960);
        await Promise.resolve();
        await Promise.resolve();
      });
      await act(async () => {
        fireEvent.click(screen.getByTestId('tile-card-1'));
        await Promise.resolve();
        await Promise.resolve();
      });
    }

    await act(async () => {
      vi.advanceTimersByTime(960);
      await Promise.resolve();
      await Promise.resolve();
    });

    // Lose round 8 -> warmth tip + inter-run break
    await act(async () => {
      fireEvent.click(screen.getByTestId('tile-card-2'));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByTestId('round-result-banner')).toHaveTextContent(/% close —/);
    expect(breakSpy).toHaveBeenCalledTimes(1);

    // Toggle auto-next off via Pause menu inside FocusArenaOverlay
    fireEvent.click(screen.getByTestId('classic-pause-btn'));
    expect(screen.getByTestId('classic-paused-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('focus-auto-next-toggle')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('focus-auto-next-toggle'));
    expect(screen.getByTestId('focus-auto-next-toggle')).toHaveAttribute('aria-pressed', 'false');
    expect(readAutoNextPreference()).toBe(false);
  });

  it('ramps ClassicPage Flow mode tiles (2 -> 4 -> 6) and shows SNAP! callout for 2.5s-4.5s wins', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    writeAutoNextPreference(false);

    vi.spyOn(colorEngine, 'generateLocalRound').mockImplementation(({ mode, difficulty }) => {
      const count = difficulty === 'hard' ? 6 : difficulty === 'medium' ? 4 : 2;
      return {
        roundId: `flow-${difficulty}-${Math.random().toString(36).slice(2, 7)}`,
        mode,
        difficulty,
        maxAttempts: 1,
        isLocal: true,
        clue: {
          channels: [
            { channel: 'red', value: 240, percentage: 94 },
            { channel: 'green', value: 40, percentage: 16 },
            { channel: 'blue', value: 40, percentage: 16 },
          ],
        },
        tiles: Array.from({ length: count }, (_, i) => ({
          id: i === 0 ? 'win-tile' : `lose-${i}`,
          rgb: { r: 240 - i * 30, g: 40, b: 40 },
        })),
      };
    });

    vi.spyOn(colorEngine, 'submitLocalGuess').mockImplementation((_rid, tileId, { streak }) => ({
      gameOver: true,
      correct: tileId === 'win-tile',
      pointsAwarded: 45,
      streak: streak + 1,
      revealedAnswer: { tileId: 'win-tile', rgb: { r: 240, g: 40, b: 40 } },
    }));

    render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('classic-diff-flow')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-intro-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('classic-diff-flow'));
    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
    });

    vi.useFakeTimers();
    // Streak 0 -> 1 (Easy 2 tiles), advance 3000ms for SNAP! callout
    await act(async () => {
      vi.advanceTimersByTime(3000);
      fireEvent.click(screen.getByTestId('tile-card-1'));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId('speed-callout')).toHaveTextContent('Snap +45');

    // Streak 1 -> 2 (still Easy 2 tiles before round 2, then ramps to Medium 4 tiles on round 3)
    await act(async () => {
      fireEvent.click(screen.getByTestId('next-round-btn'));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.queryByTestId('tile-card-4')).not.toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId('tile-card-1'));
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('next-round-btn'));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId('tile-card-4')).toBeInTheDocument();
    expect(screen.queryByTestId('tile-card-6')).not.toBeInTheDocument();

    // Win streaks 3, 4, 5 -> ramps to Hard 6 tiles
    for (let s = 2; s < 5; s += 1) {
      await act(async () => {
        fireEvent.click(screen.getByTestId('tile-card-1'));
        await Promise.resolve();
        await Promise.resolve();
      });
      await act(async () => {
        fireEvent.click(screen.getByTestId('next-round-btn'));
        await Promise.resolve();
        await Promise.resolve();
      });
    }
    expect(screen.getByTestId('tile-card-6')).toBeInTheDocument();
  });

  it('records BlitzPage personal best, shows NEW BEST!, and triggers 3-2-1-GO! countdown after +15s Extra Time revive', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.spyOn(colorEngine, 'submitLocalGuess').mockReturnValue({
      gameOver: true,
      correct: true,
      pointsAwarded: 75,
      streak: 1,
      revealedAnswer: { tileId: 'tile-1', rgb: { r: 200, g: 50, b: 50 } },
    });

    render(<BlitzPage />);
    expect(screen.queryByTestId('blitz-best-score')).not.toBeInTheDocument();

    vi.useFakeTimers();
    await act(async () => {
      fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('blitz-intro-overlay')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId('blitz-start-btn'));
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('tile-card-1'));
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      vi.advanceTimersByTime(60000);
      await Promise.resolve();
    });

    expect(screen.getByTestId('blitz-summary-card')).toBeInTheDocument();
    expect(screen.getByTestId('blitz-new-best-pill')).toHaveTextContent('New best');
    expect(screen.getByTestId('blitz-revive-btn')).toHaveTextContent('+15s Extra Time');
    expect(screen.queryByText('More Gaming Hub games')).not.toBeInTheDocument();
    expect(readStudyBreakProfile().bestScores['color-tile'].score).toBe(75);

    // Claim +15s Extra Time revive -> returns to playing phase with 3-2-1-GO! countdown freezing the 15s clock!
    await act(async () => {
      fireEvent.click(screen.getByTestId('blitz-revive-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(10500);
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
      await Promise.resolve();
    });
    expect(screen.queryByTestId('blitz-summary-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('blitz-bonus-flash')).toHaveTextContent('+15s Bonus Time!');
    expect(screen.getByTestId('game-countdown-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('game-countdown-value')).toHaveTextContent('3');
    expect(screen.getByTestId('blitz-hud-time')).toHaveTextContent('15s');

    // Advance 2000ms mid-countdown -> clock is STILL 15s!
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId('blitz-hud-time')).toHaveTextContent('15s');

    // Finish GO! step (total 2380ms)
    await act(async () => {
      vi.advanceTimersByTime(450);
    });
    expect(screen.queryByTestId('game-countdown-overlay')).not.toBeInTheDocument();

    // Advance 15s back into summary
    await act(async () => {
      vi.advanceTimersByTime(15000);
      await Promise.resolve();
    });
    expect(screen.getByTestId('blitz-summary-card')).toBeInTheDocument();

    vi.useRealTimers();
    const blitzShareBtn = screen.getByTestId('blitz-share-btn');
    expect(blitzShareBtn).toBeInTheDocument();
    fireEvent.click(blitzShareBtn);
    await waitFor(() => {
      expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
    });
    expect(screen.getByTestId('share-score-text-fallback')).toBeInTheDocument();
  });

  it('renders daily-summary-card immediately on live Puzzle #5 completion and records Study Break profile', async () => {
    const breakSpy = vi.spyOn(h5Ads, 'requestInterRunBreak').mockResolvedValue({ supported: false, shown: false });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.spyOn(colorEngine, 'submitLocalGuess').mockReturnValue({
      gameOver: true,
      correct: true,
      pointsAwarded: 60,
      streak: 1,
      revealedAnswer: { tileId: 'tile-1', rgb: { r: 100, g: 180, b: 70 } },
    });

    render(<DailyPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-intro-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('daily-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('daily-playing-hud')).toBeInTheDocument();
    });

    for (let i = 0; i < 5; i += 1) {
      fireEvent.click(screen.getByTestId('tile-card-1'));
      if (i < 4) {
        await waitFor(() => {
          expect(screen.getByTestId('daily-next-puzzle-btn')).toBeInTheDocument();
        });
        fireEvent.click(screen.getByTestId('daily-next-puzzle-btn'));
        await waitFor(() => {
          expect(screen.getByText(new RegExp(`Puzzle ${i + 2} of 5`, 'i'))).toBeInTheDocument();
        });
      }
    }

    await waitFor(() => {
      expect(breakSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('daily-summary-card')).toBeInTheDocument();
    });
    expect(readStudyBreakProfile().bestScores['color-tile'].score).toBe(300);
    const dailyShareBtn = screen.getByTestId('daily-share-btn');
    expect(dailyShareBtn).toBeInTheDocument();
    expect(screen.getByTestId('daily-copy-grid-btn')).toBeInTheDocument();
    fireEvent.click(dailyShareBtn);
    await waitFor(() => {
      expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
    });
  });

  it('renders and toggles HowToPlayCard below ClassicPage, DailyPage, and BlitzPage', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const { unmount: unmountClassic } = render(<ClassicPage />);
    const classicBtn = await screen.findByRole('button', { name: /how to play/i });
    expect(classicBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Read the Red, Green, and Blue channel levels/i)).toBeInTheDocument();
    fireEvent.click(classicBtn);
    expect(classicBtn).toHaveAttribute('aria-expanded', 'false');
    expect(localStorage.getItem('sb_htp_color-tile')).toBe('0');
    unmountClassic();

    const { unmount: unmountDaily } = render(<DailyPage />);
    const dailyBtn = await screen.findByRole('button', { name: /how to play/i });
    expect(dailyBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Solve all 5 daily color puzzles in order/i)).toBeInTheDocument();
    unmountDaily();

    render(<BlitzPage />);
    const blitzBtn = await screen.findByRole('button', { name: /how to play/i });
    expect(blitzBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('how-to-play-body-blitz')).toHaveTextContent(/Match as many colors as you can in 60 seconds/i);
  });

  it('enforces 4-screen Arcade Lifecycle across Blitz/Classic/Daily: Intro -> Gameplay -> Pause -> End Game Summary or Exit', async () => {
    localStorage.clear();
    markOnboardingSeen();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.spyOn(colorEngine, 'submitLocalGuess').mockReturnValue({
      gameOver: true,
      correct: true,
      pointsAwarded: 55,
      streak: 1,
      revealedAnswer: { tileId: 'tile-1', rgb: { r: 100, g: 180, b: 70 } },
    });

    // 1. BlitzPage: Pause -> End Game with 0 rounds exits fullscreen; with >=1 round opens summary without +15s revive
    const { unmount: unmountBlitz } = render(<BlitzPage />);
    expect(screen.queryByTestId('focus-arena-overlay')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('blitz-intro-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('blitz-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('blitz-pause-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('blitz-pause-btn'));
    expect(screen.getByTestId('blitz-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('blitz-pause-end-btn'));
    expect(screen.queryByTestId('focus-arena-overlay')).not.toBeInTheDocument();

    // Start again, play 1 round, Pause -> End Game -> blitz-summary-card without +15s revive
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => expect(screen.getByTestId('blitz-start-btn')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('blitz-start-btn'));
    await waitFor(() => expect(screen.getByTestId('tile-card-1')).not.toBeDisabled());
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => expect(screen.getByTestId('blitz-hud-score')).toHaveTextContent('55 pts'));
    fireEvent.click(screen.getByTestId('blitz-pause-btn'));
    fireEvent.click(screen.getByTestId('blitz-pause-end-btn'));
    expect(screen.getByTestId('blitz-summary-card')).toBeInTheDocument();
    expect(screen.queryByTestId('blitz-revive-btn')).not.toBeInTheDocument();
    unmountBlitz();

    // 2. ClassicPage: Pause -> End Game with 0 rounds exits; with >=1 round opens classic-summary-card -> Play Again / Exit
    const { unmount: unmountClassic } = render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('tile-card-1'));
    expect(screen.queryByTestId('focus-arena-overlay')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => expect(screen.getByTestId('classic-start-btn')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => expect(screen.getByTestId('classic-pause-btn')).toBeInTheDocument());

    // Escape opens classic-paused-overlay; End Game at 0 rounds closes fullscreen back to game page
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('classic-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('classic-pause-end-btn'));
    expect(screen.queryByTestId('focus-arena-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('focus-inline-gate')).toBeInTheDocument();

    // Re-enter, play 1 round, Pause -> End Game -> classic-summary-card
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => expect(screen.getByTestId('classic-start-btn')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => expect(screen.getByTestId('tile-card-1')).not.toBeDisabled());
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => expect(screen.getByTestId('next-round-btn')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('classic-pause-btn'));
    fireEvent.click(screen.getByTestId('classic-pause-end-btn'));
    expect(screen.getByTestId('classic-summary-card')).toBeInTheDocument();
    expect(screen.getByTestId('classic-summary-share-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('classic-play-again-btn'));
    await waitFor(() => expect(screen.getByTestId('classic-playing-hud')).toBeInTheDocument());
    expect(screen.getByTestId('classic-hud-score')).toHaveTextContent('0 pts');
    unmountClassic();

    // 3. DailyPage: Pause -> End Game at 0 puzzles exits; at >=1 puzzle opens daily-summary-card
    render(<DailyPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => expect(screen.getByTestId('daily-start-btn')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('daily-start-btn'));
    await waitFor(() => expect(screen.getByTestId('daily-pause-btn')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('daily-pause-btn'));
    expect(screen.getByTestId('daily-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('daily-pause-end-btn'));
    expect(screen.queryByTestId('focus-arena-overlay')).not.toBeInTheDocument();

    // Re-enter, solve Puzzle #1, Pause -> End Game -> daily-summary-card
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => expect(screen.getByTestId('daily-start-btn')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('daily-start-btn'));
    await waitFor(() => expect(screen.getByTestId('tile-card-1')).not.toBeDisabled());
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => expect(screen.getByTestId('daily-next-puzzle-btn')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('daily-pause-btn'));
    fireEvent.click(screen.getByTestId('daily-pause-end-btn'));
    expect(screen.getByTestId('daily-summary-card')).toBeInTheDocument();
  });

  it('renders AppShell non-classic mobile menu without Classic-only Auto-Next toggle', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(
      <AppShell routeKey="daily" contentGroup="color_tile_daily">
        <div>Daily</div>
      </AppShell>
    );
    fireEvent.click(screen.getByTestId('mobile-menu-btn'));
    expect(screen.queryByTestId('auto-next-toggle')).not.toBeInTheDocument();
  });

  it('shows ClassicPage ShareScoreButton on new best and opens share-score-sheet', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.spyOn(colorEngine, 'submitLocalGuess').mockReturnValue({
      gameOver: true,
      correct: true,
      pointsAwarded: 120,
      streak: 1,
      revealedAnswer: { tileId: 'tile-1', rgb: { r: 200, g: 100, b: 80 } },
    });

    render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-intro-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-playing-hud')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('tile-card-1'));
    const shareBtn = await screen.findByTestId('classic-share-btn');
    expect(shareBtn).toBeInTheDocument();
    fireEvent.click(shareBtn);
    await waitFor(() => {
      expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
    });
  });

  it('builds share moments for Classic, Daily, and Blitz across all tier branches', () => {
    // Classic branches
    const cBestHard = buildClassicShareMoment({
      score: 420,
      streak: 7,
      bestStreak: 7,
      difficulty: 'hard',
      roundsWon: 7,
      roundsCompleted: 8,
      isNewBest: true,
    });
    expect(cBestHard.headline).toBe('New Color Tile best');
    expect(cBestHard.highlight).toContain('raw 0-255 RGB');
    expect(cBestHard.stats[2].value).toBe('88%');

    const cSeven = buildClassicShareMoment({
      score: 300,
      streak: 7,
      difficulty: 'medium',
      roundsWon: 7,
      roundsCompleted: 7,
      isNewBest: false,
    });
    expect(cSeven.headline).toBe('7 colors in a row');
    expect(cSeven.highlight).toContain('Medium');

    const cThree = buildClassicShareMoment({
      score: 120,
      streak: 3,
      difficulty: 'flow',
      roundDifficulty: 'easy',
      roundsWon: 3,
      roundsCompleted: 4,
    });
    expect(cThree.headline).toBe('3-round color streak');
    expect(cThree.stats[1].value).toBe('Flow');

    const cHardLow = buildClassicShareMoment({
      score: 80,
      streak: 1,
      difficulty: 'hard',
      roundsWon: 1,
      roundsCompleted: 2,
    });
    expect(cHardLow.headline).toBe('Sharp color eye');
    expect(cHardLow.highlight).toContain('raw 0-255 RGB');

    const cDefault = buildClassicShareMoment({});
    expect(cDefault.headline).toBe('Sharp color eye');
    expect(cDefault.stats[2].value).toBe('100%');

    // Daily branches
    const dPerfect = buildDailyShareMoment({
      dayNumber: 12,
      results: { 0: { correct: true }, 1: { correct: true }, 2: { correct: true }, 3: { correct: true }, 4: { correct: true } },
      totalScore: 500,
      isNewBest: true,
    });
    expect(dPerfect.headline).toBe('Daily #12 · 5/5 perfect');
    expect(dPerfect.isPerfect).toBe(true);
    expect(dPerfect.isNewBest).toBe(true);

    const dThree = buildDailyShareMoment({
      dayNumber: 12,
      results: [{ correct: true }, { correct: true }, { correct: true }, { correct: false }, { correct: false }],
      totalScore: 280,
    });
    expect(dThree.headline).toBe('Daily #12 · 3/5 solved');
    expect(dThree.accuracy).toBe(60);

    const dLow = buildDailyShareMoment({
      dayNumber: 12,
      results: [{ correct: true }, { correct: false }],
      totalScore: 90,
    });
    expect(dLow.headline).toBe('Daily #12 · 1/5');
    expect(dLow.accuracy).toBe(50);

    const dEmpty = buildDailyShareMoment({});
    expect(dEmpty.headline).toBe('Daily #1 · 0/5');
    expect(dEmpty.accuracy).toBe(0);

    // Blitz branches
    const bBest = buildBlitzShareMoment({
      score: 900,
      roundsWon: 22,
      roundsPlayed: 24,
      bestStreak: 12,
      isNewBest: true,
    });
    expect(bBest.headline).toBe('New Blitz 60s best');
    expect(bBest.highlight).toContain('22 correct picks in 60s');
    expect(bBest.stats[2].value).toBe('0.37/s');

    const bTwenty = buildBlitzShareMoment({
      score: 700,
      roundsWon: 20,
      roundsPlayed: 21,
      bestStreak: 8,
    });
    expect(bTwenty.headline).toBe('20 colors in 60 seconds');

    const bCombo = buildBlitzShareMoment({
      score: 400,
      roundsWon: 10,
      roundsPlayed: 12,
      bestStreak: 5,
    });
    expect(bCombo.headline).toBe('5-color Blitz combo');
    expect(bCombo.highlight).toContain('with a 5 combo');

    const bDefault = buildBlitzShareMoment({ roundsWon: 0, roundsPlayed: 2, durationSec: 0 });
    expect(bDefault.headline).toBe('60-second color sprint');
    expect(bDefault.highlight).toContain('2 picks');
  });
});
