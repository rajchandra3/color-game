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
    startGameUsageTracker: vi.fn(() => () => {}),
    trackEvent: vi.fn(),
    trackGameStarted: vi.fn(),
    trackGameCompleted: vi.fn(),
    trackUsageAction: vi.fn(),
  };
});

import { unlockActionAds } from '../services/adsManager.js';
import {
  trackGameCompleted,
  trackGameStarted,
  trackUsageAction,
} from '../services/analytics.js';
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
  it('runs Green Light Reflex 5-round flow with glow, speed comparison bar, CelebrationBurst, and GA4', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<GameReactionTapPage />);
    const pad = screen.getByTestId('reflex-pad');
    expect(pad).toHaveAttribute('data-phase', 'idle');

    // Cross-game links include new v3.1.0 games
    const wordSprintLink = screen.getByRole('link', { name: 'Word Sprint' });
    expect(wordSprintLink).toHaveAttribute('href', '/games/word-sprint/');
    expect(screen.getByRole('link', { name: 'Block Fit' })).toHaveAttribute('href', '/games/block-fit/');
    expect(screen.getByRole('link', { name: 'Snake Zen' })).toHaveAttribute('href', '/games/snake-zen/');
    fireEvent.click(wordSprintLink);
    expect(trackUsageAction).toHaveBeenCalledWith('cross_game_clicked', {
      from_game: 'reaction_tap',
      to_game: 'word-sprint',
    });

    // Inline mode locks Spacebar play outside full screen
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'idle');

    // Play Full Screen starts Reflex directly into waiting breathing glow
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'waiting');
    expect(screen.getByTestId('reflex-pad')).toHaveClass('sb-pad-pulse', 'sb-play-surface', 'touch-none');

    // v5.2.0 Minimal Active Controls & Music Mood assertions (Reflex)
    const fsHeader = screen.getByTestId('arena-fullscreen-header');
    expect(fsHeader).toHaveTextContent('Round');
    expect(fsHeader).toHaveTextContent('Best');
    expect(screen.queryByTestId('arena-controls')).not.toBeInTheDocument();
    expect(screen.queryByTestId('arena-native-fs-btn')).not.toBeInTheDocument();
    const musicBtn = screen.getByTestId('arena-music-btn');
    const initialPressed = musicBtn.getAttribute('aria-pressed');
    fireEvent.click(musicBtn);
    expect(musicBtn).toHaveAttribute('aria-pressed', initialPressed === 'true' ? 'false' : 'true');
    fireEvent.click(musicBtn);
    expect(musicBtn).toHaveAttribute('aria-pressed', initialPressed);

    expect(screen.getByTestId('arena-hud-end-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'reaction-tap',
      mode: 'reflex',
      restart: false,
    });

    // False start tap while waiting -> ct-loss-shake
    fireEvent.click(screen.getByTestId('reflex-pad'));
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'false_start');
    expect(screen.getByTestId('reflex-pad')).toHaveClass('ct-loss-shake');
    expect(screen.getByTestId('reflex-pad')).toHaveTextContent('Too early');

    // Retry waiting
    fireEvent.click(screen.getByTestId('reflex-pad'));
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'waiting');

    // Complete 5 rounds
    for (let r = 0; r < REFLEX_ROUNDS; r += 1) {
      await act(async () => {
        vi.advanceTimersByTime(2500);
      });
      expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'ready');
      expect(screen.getByTestId('reflex-pad')).toHaveClass('sb-tile-pop');
      expect(screen.getByTestId('reflex-pad')).toHaveTextContent('Tap now');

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
    expect(screen.getByTestId('reflex-speed-bar')).toHaveTextContent('<200ms Lightning');
    expect(screen.getByTestId('reflex-speed-bar')).toHaveTextContent('250ms Avg');
    expect(screen.getByTestId('reflex-new-best')).toBeInTheDocument();
    expect(screen.getByTestId('celebration-burst')).toBeInTheDocument();
    expect(unlockActionAds).toHaveBeenCalledWith({ trigger: 'reaction_tap_over' });
    expect(requestInterRunBreak).toHaveBeenCalledTimes(1);
    expect(trackGameCompleted).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'reaction-tap',
        mode: 'reflex',
        won: true,
        isNewBest: true,
      })
    );

    // Restart from summary via Spacebar, then switch to Pulse and back to Reflex
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'waiting');
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'reaction-tap',
      mode: 'reflex',
      restart: true,
    });
    fireEvent.click(screen.getByTestId('mode-tab-pulse'));
    fireEvent.click(screen.getByTestId('mode-tab-reflex'));
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'idle');
  });

  it('toggles to Pulse Ring, displays dynamic combo awardedPoints, shockwave ring, and restart', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<GameReactionTapPage />);

    // Switch to Pulse Ring tab (even after previously exiting Reflex fullscreen)
    expect(screen.getByRole('tab', { name: /Green Light Reflex/i })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('mode-tab-pulse'));
    expect(screen.getByTestId('pulse-ring-svg')).toBeInTheDocument();

    // Play Full Screen starts Pulse Ring immediately with larger target ring SVG
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('pulse-ring-svg')).toHaveClass('w-[min(84vw,50dvh)]', 'h-[min(84vw,50dvh)]');
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'playing');
    const pulseHeader = screen.getByTestId('arena-fullscreen-header');
    expect(pulseHeader).toHaveTextContent('Score');
    expect(pulseHeader).toHaveTextContent('Streak');
    expect(screen.queryByTestId('arena-controls')).not.toBeInTheDocument();
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'reaction-tap',
      mode: 'pulse',
      restart: false,
    });

    // Hit #1 (streak 1 -> +100): ~70 ticks -> r ~0.50 (perfect)
    for (let i = 0; i < 70; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(16);
      });
    }
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('pulse-streak-hud')).toHaveTextContent('1x');
    expect(screen.getByTestId('pulse-feedback')).toHaveTextContent('Perfect +100');
    expect(screen.getByTestId('pulse-float-delta')).toHaveTextContent('+100');
    expect(screen.getByTestId('pulse-shockwave-ring')).toBeInTheDocument();

    // Hit #2 (streak 2, comboBonus = +10, speed = 0.472 -> ~66 ticks -> r ~0.50 -> Perfect +110)
    for (let i = 0; i < 66; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(16);
      });
    }
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('pulse-streak-hud')).toHaveTextContent('2x');
    expect(screen.getByTestId('pulse-feedback')).toHaveTextContent('Perfect +110');
    expect(screen.getByTestId('pulse-float-delta')).toHaveTextContent('+110');
    expect(screen.getByTestId('pulse-score-hud')).toHaveTextContent('210');

    // Let hitPopup timer expire cleanly
    await act(async () => {
      vi.advanceTimersByTime(800);
    });

    // Now tap immediately at r > 0.58 -> miss -> gameover
    fireEvent.click(screen.getByTestId('pulse-tap-pad'));
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'gameover');
    expect(screen.getByTestId('celebration-burst')).toBeInTheDocument();
    expect(unlockActionAds).toHaveBeenCalledWith({ trigger: 'reaction_tap_over' });
    expect(requestInterRunBreak).toHaveBeenCalled();
    expect(trackGameCompleted).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'reaction-tap',
        mode: 'pulse',
        score: 210,
        won: true,
        isNewBest: true,
      })
    );

    // Instant 1-tap restart
    fireEvent.click(screen.getByTestId('pulse-restart-btn'));
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'playing');
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'reaction-tap',
      mode: 'pulse',
      restart: true,
    });
  });

  it('ends Pulse Ring run when ring shrinks past target zone without tap', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<GameReactionTapPage initialMode="pulse" />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    for (let i = 0; i < 110; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(16);
      });
    }

    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'gameover');
    expect(screen.getByTestId('pulse-feedback')).toHaveTextContent(/Missed|Too late/i);

    // HowToPlayCard renders goal, controls, tips, and toggles cleanly
    const htpToggle = screen.getByTestId('how-to-play-toggle-reaction');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('how-to-play-body-reaction')).toHaveTextContent('median reaction time');
    expect(screen.getByTestId('how-to-play-body-reaction')).toHaveTextContent('Press Space');
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('how-to-play-body-reaction')).not.toBeInTheDocument();
  });
});
