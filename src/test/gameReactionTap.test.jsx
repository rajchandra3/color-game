import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  REFLEX_ROUNDS,
  evaluatePulseRing,
  getPulseRingSpeed,
  getRandomDelayMs,
  getReflexRankLabel,
  summarizeReflexTimes,
} from '../services/games/reactionTapEngine.js';
import { GameReactionTapPage } from '../pages/GameReactionTapPage.jsx';
import { markOnboardingSeen } from '../services/onboarding.js';

vi.mock('../services/adsManager.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    initAds: vi.fn(),
    unlockActionAds: vi.fn(),
  };
});

vi.mock('../services/h5Ads.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    initH5AdsPlacement: vi.fn(),
    requestInterRunBreak: vi.fn().mockResolvedValue({ supported: false, shown: false }),
  };
});

vi.mock('../services/analytics.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    initAnalytics: vi.fn(),
    startSessionMilestones: vi.fn(() => () => {}),
    trackEvent: vi.fn(),
  };
});

import { unlockActionAds } from '../services/adsManager.js';
import { trackEvent } from '../services/analytics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';

beforeEach(() => {
  window.localStorage?.clear?.();
  markOnboardingSeen();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('reactionTapEngine', () => {
  it('generates bounded delay between 1400 and 3600ms', () => {
    expect(REFLEX_ROUNDS).toBe(5);
    expect(getRandomDelayMs(() => 0)).toBe(1400);
    expect(getRandomDelayMs(() => 1)).toBe(3600);
    expect(getRandomDelayMs(() => 0.5)).toBe(2500);
    expect(getRandomDelayMs(() => NaN)).toBe(2500);
  });

  it('summarizes reflex times and assigns rank labels', () => {
    expect(summarizeReflexTimes([])).toEqual({ avgMs: 0, bestMs: 0, rankLabel: 'Chill', count: 0 });
    expect(getReflexRankLabel(0)).toBe('Chill');
    expect(getReflexRankLabel(180)).toBe('Lightning');
    expect(getReflexRankLabel(230)).toBe('Sharp');
    expect(getReflexRankLabel(290)).toBe('Quick');
    expect(getReflexRankLabel(350)).toBe('Chill');

    const res = summarizeReflexTimes([180, 195, 210, 175, 190]);
    expect(res).toEqual({ avgMs: 190, bestMs: 175, rankLabel: 'Lightning', count: 5 });
  });

  it('evaluates pulse ring sweet-spot hits and misses', () => {
    expect(evaluatePulseRing(0.5)).toEqual({ hit: true, grade: 'perfect', points: 100 });
    expect(evaluatePulseRing(0.43)).toEqual({ hit: true, grade: 'good', points: 50 });
    expect(evaluatePulseRing(0.57)).toEqual({ hit: true, grade: 'good', points: 50 });
    expect(evaluatePulseRing(0.35)).toEqual({ hit: false, grade: 'miss', points: 0 });
    expect(evaluatePulseRing(0.8)).toEqual({ hit: false, grade: 'miss', points: 0 });
    expect(evaluatePulseRing(NaN)).toEqual({ hit: false, grade: 'miss', points: 0 });
    expect(getPulseRingSpeed(0)).toBeCloseTo(0.44, 2);
    expect(getPulseRingSpeed(50)).toBeLessThanOrEqual(0.92);
  });
});

describe('GameReactionTapPage', () => {
  it('runs Green Light Reflex 5-round flow including anti-false-start and summary', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5); // deterministic 2500ms delay
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<GameReactionTapPage />);
    const pad = screen.getByTestId('reflex-pad');
    expect(pad).toHaveAttribute('data-phase', 'idle');

    // Start via Spacebar
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'waiting');
    expect(trackEvent).toHaveBeenCalledWith('game_started', { game_id: 'reaction-tap', mode: 'reflex' });

    // False start tap while waiting
    fireEvent.click(screen.getByTestId('reflex-pad'));
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'false_start');
    expect(screen.getByTestId('reflex-pad')).toHaveTextContent('Too early!');

    // Retry waiting
    fireEvent.click(screen.getByTestId('reflex-pad'));
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'waiting');

    // Complete 5 rounds
    for (let r = 0; r < REFLEX_ROUNDS; r += 1) {
      await act(async () => {
        vi.advanceTimersByTime(2500);
      });
      expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'ready');
      expect(screen.getByTestId('reflex-pad')).toHaveTextContent('TAP NOW!');

      await act(async () => {
        vi.advanceTimersByTime(185);
      });
      fireEvent.click(screen.getByTestId('reflex-pad'));

      if (r < REFLEX_ROUNDS - 1) {
        expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'round_result');
        fireEvent.click(screen.getByTestId('reflex-pad'));
      }
    }

    expect(screen.getByTestId('reflex-summary')).toBeInTheDocument();
    expect(screen.getByTestId('reflex-rank-badge')).toHaveTextContent('Lightning');
    expect(screen.getByTestId('reflex-new-best')).toBeInTheDocument();
    expect(unlockActionAds).toHaveBeenCalledWith({ trigger: 'reaction_tap_over' });
    expect(requestInterRunBreak).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith(
      'game_completed',
      expect.objectContaining({ game_id: 'reaction-tap', mode: 'reflex' })
    );

    // Restart from summary via Spacebar, then switch to Pulse and back to Reflex
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'waiting');
    fireEvent.click(screen.getByTestId('mode-tab-pulse'));
    fireEvent.click(screen.getByTestId('mode-tab-reflex'));
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'idle');
  });

  it('toggles to Pulse Ring mode, scores PERFECT hits, and handles miss + instant restart', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<GameReactionTapPage />);

    // Switch to Pulse Ring tab
    fireEvent.click(screen.getByTestId('mode-tab-pulse'));
    expect(screen.getByTestId('pulse-ring-svg')).toBeInTheDocument();

    // Start Pulse Ring
    fireEvent.click(screen.getByTestId('pulse-tap-pad'));
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'playing');
    expect(trackEvent).toHaveBeenCalledWith('game_started', { game_id: 'reaction-tap', mode: 'pulse' });

    // Advance ~1120ms via 16ms rAF ticks so radius shrinks from 1.0 to ~0.50 (sweet spot)
    for (let i = 0; i < 70; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(16);
      });
    }

    // Tap inside sweet spot
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('pulse-streak-hud')).toHaveTextContent('1x');
    expect(screen.getByTestId('pulse-feedback')).toHaveTextContent(/PERFECT! \+100|GOOD! \+50/);

    // Now tap immediately at r=1.0 -> miss -> gameover
    fireEvent.click(screen.getByTestId('pulse-tap-pad'));
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'gameover');
    expect(unlockActionAds).toHaveBeenCalledWith({ trigger: 'reaction_tap_over' });
    expect(requestInterRunBreak).toHaveBeenCalled();
    expect(trackEvent).toHaveBeenCalledWith(
      'game_completed',
      expect.objectContaining({ game_id: 'reaction-tap', mode: 'pulse' })
    );

    // Instant 1-tap restart
    fireEvent.click(screen.getByTestId('pulse-restart-btn'));
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'playing');
  });

  it('ends Pulse Ring run when ring shrinks past target zone without tap', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<GameReactionTapPage initialMode="pulse" />);
    fireEvent.click(screen.getByTestId('pulse-tap-pad'));

    // Let ring shrink all the way past 0.30 (~1.7s)
    for (let i = 0; i < 110; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(16);
      });
    }

    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'gameover');
    expect(screen.getByTestId('pulse-feedback')).toHaveTextContent(/Missed|Too late/i);
  });
});
