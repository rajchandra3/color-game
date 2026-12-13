import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PAD_COLORS,
  PULSE_MODES,
  computePulseScore,
  createSequence,
  evaluateTap,
  extendSequence,
} from '../services/games/memoryPulseEngine.js';
import * as adsManager from '../services/adsManager.js';
import * as analytics from '../services/analytics.js';
import * as h5Ads from '../services/h5Ads.js';
import * as sound from '../services/sound.js';
import * as profileSvc from '../services/studyBreakProfile.js';
import * as pulseEngine from '../services/games/memoryPulseEngine.js';
import { GameMemoryPulsePage } from '../pages/GameMemoryPulsePage.jsx';

describe('memoryPulseEngine', () => {
  it('defines 9 studio pads and Zen/Speed modes', () => {
    expect(PAD_COLORS).toHaveLength(9);
    expect(PAD_COLORS.map((p) => p.id)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(PULSE_MODES.speed.scoreMultiplier).toBe(1.5);
  });

  it('createSequence and extendSequence produce deterministic non-mutating sequences', () => {
    const seq = createSequence(3, () => 0.5);
    expect(seq).toEqual([4, 4, 4]);
    expect(createSequence(0)).toEqual([]);

    const extended = extendSequence(seq, () => 0.1);
    expect(extended).toEqual([4, 4, 4, 0]);
    expect(seq).toEqual([4, 4, 4]);
  });

  it('evaluateTap validates taps, completion, misses, and invalid indices', () => {
    const seq = [2, 5];
    expect(evaluateTap(seq, 0, 2)).toEqual({
      correct: true,
      completed: false,
      nextIndex: 1,
      expectedPad: 2,
    });
    expect(evaluateTap(seq, 1, 5)).toEqual({
      correct: true,
      completed: true,
      nextIndex: 2,
      expectedPad: 5,
    });
    expect(evaluateTap(seq, 1, 3)).toEqual({
      correct: false,
      completed: false,
      nextIndex: 1,
      expectedPad: 5,
    });
    expect(evaluateTap(null, 0, 1)).toEqual({
      correct: false,
      completed: false,
      nextIndex: 0,
      expectedPad: null,
    });
  });

  it('computePulseScore scales Zen vs 1.5x Speed mode', () => {
    expect(computePulseScore(0, 'zen')).toBe(0);
    expect(computePulseScore(3, 'zen')).toBe(300);
    expect(computePulseScore(3, 'speed')).toBe(450);
  });
});

describe('GameMemoryPulsePage interactive flows', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('allows free pad preview in idle, plays sequence, advances levels in Speed mode, and handles Peek Replay', async () => {
    vi.useFakeTimers();
    vi.spyOn(pulseEngine, 'createSequence').mockReturnValue([2]);
    vi.spyOn(pulseEngine, 'extendSequence').mockImplementation((seq) => [...seq, 4]);

    const noteSpy = vi.spyOn(sound, 'playNoteSound').mockReturnValue(true);
    const winSpy = vi.spyOn(sound, 'playWinSound').mockReturnValue(true);

    await act(async () => {
      render(<GameMemoryPulsePage />);
    });

    // Preview pad in idle
    fireEvent.click(screen.getByTestId('pulse-pad-0'));
    expect(noteSpy).toHaveBeenCalledWith(0);
    expect(screen.getByTestId('pulse-status-text')).toHaveTextContent('Previewing');

    // Switch to Speed mode
    fireEvent.click(screen.getByTestId('pulse-mode-speed'));
    expect(screen.getByTestId('pulse-status-text')).toHaveTextContent('1.5x score');

    // Start run
    fireEvent.click(screen.getByTestId('pulse-start-btn'));
    expect(screen.getByTestId('pulse-level-badge')).toHaveTextContent('1');

    // Wait for playback to finish (speed: 260 + 1*340 + 120 = 720ms)
    await act(async () => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByTestId('pulse-status-text')).toHaveTextContent('Your turn');
    expect(screen.getByTestId('pulse-peek-btn')).toBeInTheDocument();

    // Tap pad 2 via keyboard '3' (1-indexed -> pad 2)
    fireEvent.keyDown(window, { key: '3' });
    expect(winSpy).toHaveBeenCalled();
    expect(screen.getByTestId('pulse-score-badge')).toHaveTextContent('150');
    expect(screen.getByTestId('pulse-level-badge')).toHaveTextContent('2');

    // Wait for Level 2 sequence playback (650ms pause + 260 + 2*340 + 120 = ~1710ms)
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    // Opt-in Peek Replay during input
    await act(async () => {
      fireEvent.click(screen.getByTestId('pulse-peek-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();

    for (let i = 0; i < 8; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
    }
    await act(async () => {
      fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
    });

    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(screen.getByTestId('pulse-status-text')).toHaveTextContent('Your turn');

    // Complete Level 2 sequence [2, 4] step-by-step (tests intermediate progress dot + completion)
    fireEvent.click(screen.getByTestId('pulse-pad-2'));
    expect(screen.getByTestId('pulse-level-badge')).toHaveTextContent('2');
    fireEvent.click(screen.getByTestId('pulse-pad-4'));
    expect(screen.getByTestId('pulse-level-badge')).toHaveTextContent('3');
    expect(screen.getByTestId('pulse-score-badge')).toHaveTextContent('300');

    // Switch back to Zen mode resets run cleanly
    fireEvent.click(screen.getByTestId('pulse-mode-zen'));
    expect(screen.getByTestId('pulse-level-badge')).toHaveTextContent('0');
  });

  it('triggers Game Over card on miss, records profile/ads/analytics, and supports Second Chance', async () => {
    vi.useFakeTimers();
    vi.spyOn(pulseEngine, 'createSequence').mockReturnValue([1]);

    const unlockSpy = vi.spyOn(adsManager, 'unlockActionAds');
    const interRunSpy = vi.spyOn(h5Ads, 'requestInterRunBreak').mockResolvedValue({ supported: false, shown: false });
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const lossSpy = vi.spyOn(sound, 'playLossSound').mockReturnValue(true);
    const trackSpy = vi.spyOn(analytics, 'trackEvent');

    await act(async () => {
      render(<GameMemoryPulsePage />);
    });
    fireEvent.click(screen.getByTestId('pulse-start-btn'));

    // Zen playback: 260 + 580 + 120 = 960ms
    await act(async () => {
      vi.advanceTimersByTime(1100);
    });

    // Tap wrong pad (0 instead of 1)
    fireEvent.click(screen.getByTestId('pulse-pad-0'));
    expect(screen.getByTestId('pulse-gameover-card')).toBeInTheDocument();
    expect(lossSpy).toHaveBeenCalled();
    expect(unlockSpy).toHaveBeenCalledWith({ trigger: 'memory_pulse_over' });
    expect(interRunSpy).toHaveBeenCalled();
    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'memory-pulse',
        score: 1,
        label: 'Lvl 1',
      })
    );
    expect(trackSpy).toHaveBeenCalledWith(
      'game_completed',
      expect.objectContaining({ game: 'memory_pulse', level: 1 })
    );

    // Second Chance rewarded video revives run
    await act(async () => {
      fireEvent.click(screen.getByTestId('pulse-second-chance-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();

    for (let i = 0; i < 8; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
    }
    await act(async () => {
      fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
    });

    expect(screen.queryByTestId('pulse-gameover-card')).not.toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(1100);
    });

    // Tap correct pad 1 -> advances to Level 2
    fireEvent.click(screen.getByTestId('pulse-pad-1'));
    expect(screen.getByTestId('pulse-level-badge')).toHaveTextContent('2');

    // Play Again resets cleanly
    fireEvent.click(screen.getByTestId('pulse-start-btn'));
    expect(screen.getByTestId('pulse-level-badge')).toHaveTextContent('1');
  });
});
