import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  REFLEX_ROUNDS,
  applyReactionHitMechanics,
  applyReactionPerk,
  bankReactionPot,
  bustReactionPot,
  createReactionMechanicsState,
  createReflexDecoyThreat,
  evaluateDoubleTapShortcut,
  evaluateEliteReflex,
  evaluatePulseRing,
  getClosingPulseBand,
  getPulseRingSpeed,
  getRandomDelayMs,
  getReflexRankLabel,
  pickPulseTargetCounter,
  spendReactionEnergy,
  stepReflexDecoyThreat,
  summarizeReflexTimes,
  tickReactionMechanics,
} from '../services/games/reactionTapEngine.js';
import {
  GameReactionTapPage,
  buildReactionPulseShareMoment,
  buildReactionReflexShareMoment,
} from '../pages/GameReactionTapPage.jsx';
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

  it('supports all 20 game-feel mechanics primitives in reactionTapEngine', () => {
    // #4 Elite <=100ms reflex 3x
    const elite = evaluateEliteReflex(85);
    expect(elite.isElite).toBe(true);
    expect(elite.multiplier).toBe(3);
    expect(evaluateEliteReflex(190).isElite).toBe(false);

    // #7 Hard Counters
    expect(pickPulseTargetCounter(0).type).toBe('swift');
    expect(pickPulseTargetCounter(1).type).toBe('ranged');
    expect(pickPulseTargetCounter(2).type).toBe('heavy');

    // #9 Telegraphed Danger decoy wind-up -> strike -> recover
    let decoy = createReflexDecoyThreat('d1');
    expect(decoy.phase).toBe('windup');
    decoy = stepReflexDecoyThreat(decoy, 0.65);
    expect(decoy.phase).toBe('strike');
    decoy = stepReflexDecoyThreat(decoy, 0.2);
    expect(decoy.punishable).toBe(true);

    // #12 Closing Space shrinking target band
    const earlyBand = getClosingPulseBand(0, 0);
    const lateBand = getClosingPulseBand(65, 10);
    expect(earlyBand.targetMax - earlyBand.targetMin).toBeCloseTo(0.16, 2);
    expect(lateBand.targetMax - lateBand.targetMin).toBeLessThan(earlyBand.targetMax - earlyBand.targetMin);

    // #17 Hidden Shortcut double-tap glint
    expect(evaluateDoubleTapShortcut(150, true).triggered).toBe(true);
    expect(evaluateDoubleTapShortcut(500, true).triggered).toBe(false);

    // Full hit, pot bank/bust, energy survive/overdrive, perk synergy, tick
    let mech = createReactionMechanicsState();
    const hit1 = applyReactionHitMechanics(mech, { grade: 'perfect', basePoints: 100, streak: 3, elapsedSec: 12, bestScore: 300 });
    expect(hit1.mechanics.pot.unbanked).toBeGreaterThan(0);
    expect(hit1.mechanics.pendingPerks).toHaveLength(3);
    const banked = bankReactionPot(hit1.mechanics);
    expect(banked.bankedDelta).toBeGreaterThan(0);
    expect(banked.mechanics.pot.unbanked).toBe(0);

    const charged = { ...banked.mechanics, energy: { ...banked.mechanics.energy, current: 100 } };
    const surv = spendReactionEnergy(charged, 'survive');
    expect(surv.spent).toBe(true);
    expect(surv.mechanics.slowMoCharges).toBe(1);
    const over = spendReactionEnergy({ ...surv.mechanics, energy: { ...surv.mechanics.energy, current: 100 } }, 'overdrive');
    expect(over.spent).toBe(true);
    expect(over.mechanics.powerSpike.active).toBe(true);

    const perked = applyReactionPerk(over.mechanics, over.mechanics.pendingPerks[0]);
    expect(perked.ownedPerks).toHaveLength(1);
    expect(perked.pendingPerks).toBeNull();
    const ticked = tickReactionMechanics(perked, 1, 15);
    expect(ticked.powerSpike.remainingSec).toBeLessThan(8);
    expect(bustReactionPot(hit1.mechanics).pot.unbanked).toBe(0);
  });
});

describe('GameReactionTapPage', () => {
  it('opens Start Screen (GameIntroOverlay), runs edge-to-edge Green Light Reflex 5-round flow with HUD, Pause, speed bar, CelebrationBurst, and GA4', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<GameReactionTapPage />);
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'idle');

    // Inline mode locks Spacebar play outside full screen
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'idle');

    // Play Now enters fullscreen onto Screen 1 (reaction-intro-overlay) without auto-starting
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const arena = screen.getByTestId('game-play-arena');
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(arena).toHaveAttribute('data-edge-to-edge', 'true');
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    expect(screen.getByTestId('reaction-intro-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('reaction-start-btn')).toHaveTextContent('Start 5-Round Reflex');
    expect(trackGameStarted).not.toHaveBeenCalled();

    // Spacebar while on Start Screen does not bypass GameIntroOverlay
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'idle');

    // Click Start 5-Round Reflex -> enters Screen 2 waiting state with HUD and Pause button
    fireEvent.click(screen.getByTestId('reaction-start-btn'));
    expect(screen.queryByTestId('reaction-intro-overlay')).not.toBeInTheDocument();
    const fsPad = screen.getByTestId('reflex-pad');
    expect(fsPad).toHaveAttribute('data-phase', 'waiting');
    expect(fsPad).toHaveClass('rounded-none', 'border-0', 'w-full', 'h-full', 'sb-pad-pulse', 'touch-none');
    expect(screen.getByTestId('reaction-playing-hud')).toBeInTheDocument();
    expect(screen.getByTestId('reflex-hud-round')).toHaveTextContent('0 / 5');
    expect(screen.getByTestId('reflex-hud-best')).toBeInTheDocument();
    expect(screen.getByTestId('reaction-pause-btn')).toBeInTheDocument();
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'reaction-tap',
      mode: 'reflex',
      restart: false,
    });

    // Tapping Pause in Green Light Reflex NEVER triggers a false start!
    fireEvent.click(screen.getByTestId('reaction-pause-btn'));
    expect(screen.getByTestId('reflex-paused-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'waiting');
    fireEvent.click(screen.getByTestId('reflex-resume-btn'));
    expect(screen.queryByTestId('reflex-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'waiting');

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
        expect(screen.getByTestId('reflex-hud-round')).toHaveTextContent(`${r + 1} / 5`);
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

    const reflexShareBtn = screen.getByTestId('reflex-share-btn');
    expect(reflexShareBtn).toHaveTextContent('Share time');
    fireEvent.click(reflexShareBtn);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
    expect(screen.getByTestId('share-score-text-fallback')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('share-score-close-btn'));
    expect(screen.queryByTestId('share-score-sheet')).not.toBeInTheDocument();

    // Restart from summary via Spacebar
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('reflex-pad')).toHaveAttribute('data-phase', 'waiting');
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'reaction-tap',
      mode: 'reflex',
      restart: true,
    });
  });

  it('toggles to Pulse Ring on Start Screen, displays dynamic combo awardedPoints, shockwave ring, Revive Streak, and restart', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<GameReactionTapPage />);

    // Mode switcher tabs are inside fullscreen Start Screen; landing shows leaderboard tabs instead
    expect(screen.queryByTestId('mode-tab-pulse')).not.toBeInTheDocument();
    expect(screen.getByTestId('reaction-leaderboard-tabs')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('reaction-lb-tab-pulse'));
    expect(screen.getByTestId('reaction-lb-tab-pulse')).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByTestId('reaction-lb-tab-reflex'));

    // Play Now enters fullscreen Start Screen -> switch to Pulse Ring tab -> Start Pulse Ring
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('reaction-intro-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('mode-tab-reflex')).toHaveTextContent('Green Light Reflex');
    expect(screen.getByTestId('mode-tab-pulse')).toHaveTextContent('Pulse Ring');
    fireEvent.click(screen.getByTestId('mode-tab-pulse'));
    expect(screen.getByTestId('reaction-start-btn')).toHaveTextContent('Start Pulse Ring');
    expect(trackGameStarted).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('reaction-start-btn'));
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'reaction-tap',
      mode: 'pulse',
      restart: false,
    });
    expect(screen.getByTestId('pulse-ring-svg')).toBeInTheDocument();
    expect(screen.getByTestId('pulse-ring-svg')).toHaveClass('w-[min(84vw,50dvh)]', 'h-[min(84vw,50dvh)]');
    const pulsePad = screen.getByTestId('pulse-tap-pad');
    expect(pulsePad).toHaveAttribute('data-phase', 'playing');
    expect(pulsePad).toHaveClass('rounded-none', 'border-0', 'w-full', 'h-full');
    expect(screen.getByTestId('reaction-playing-hud')).toBeInTheDocument();
    expect(screen.getByTestId('pulse-hud-score')).toHaveTextContent('0');
    expect(screen.getByTestId('pulse-hud-streak')).toHaveTextContent('0x');

    // Hit #1 (streak 1 -> +100): ~70 ticks -> r ~0.50 (perfect)
    for (let i = 0; i < 70; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(16);
      });
    }
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('pulse-hud-streak')).toHaveTextContent('1x');
    expect(screen.getByTestId('pulse-feedback')).toHaveTextContent('Perfect +100');
    expect(screen.getByTestId('pulse-float-delta')).toHaveTextContent('+100');
    expect(screen.getByTestId('pulse-shockwave-ring')).toBeInTheDocument();

    // Hit #2 (streak 2, comboBonus = +10 -> Perfect +110)
    for (let i = 0; i < 66; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(16);
      });
    }
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('pulse-hud-streak')).toHaveTextContent('2x');
    expect(screen.getByTestId('pulse-feedback')).toHaveTextContent('Perfect +110');
    expect(screen.getByTestId('pulse-float-delta')).toHaveTextContent('+110');
    expect(screen.getByTestId('pulse-hud-score')).toHaveTextContent('210');

    // Let hitPopup timer expire cleanly
    await act(async () => {
      vi.advanceTimersByTime(800);
    });

    // Tap immediately at r > 0.58 -> miss -> gameover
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

    const pulseShareBtn = screen.getByTestId('pulse-share-btn');
    expect(pulseShareBtn).toHaveTextContent('Share score');
    fireEvent.click(pulseShareBtn);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
    expect(screen.getByTestId('share-score-text-fallback')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('share-score-close-btn'));
    expect(screen.queryByTestId('share-score-sheet')).not.toBeInTheDocument();

    // Revive Streak via RewardedVideoModal -> 3-2-1-GO countdown preserving 210 pts
    expect(screen.getByTestId('pulse-ring-revive-btn')).toHaveTextContent('Revive Streak');
    await act(async () => {
      fireEvent.click(screen.getByTestId('pulse-ring-revive-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(10500);
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
    });
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'playing');
    expect(screen.getByTestId('pulse-countdown-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('pulse-hud-score')).toHaveTextContent('210');

    // Finish countdown and miss again -> Play Again instant 1-tap restart
    await act(async () => {
      vi.advanceTimersByTime(2600);
    });
    fireEvent.click(screen.getByTestId('pulse-tap-pad'));
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'gameover');
    expect(trackGameCompleted).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('pulse-restart-btn'));
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'playing');
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'reaction-tap',
      mode: 'pulse',
      restart: true,
    });
  }, 15000);

  it('ends Pulse Ring run when ring shrinks past target zone without tap', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<GameReactionTapPage initialMode="pulse" />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('reaction-start-btn'));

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

  it('pauses Pulse Ring in-fullscreen without triggering a missed tap and runs 3-2-1-GO! resume countdown', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<GameReactionTapPage initialMode="pulse" />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('reaction-start-btn'));
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'playing');

    for (let i = 0; i < 15; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(16);
      });
    }

    // Tapping reaction-pause-btn outside the sweet spot does NOT trigger a missed ring tap
    fireEvent.click(screen.getByTestId('reaction-pause-btn'));
    expect(screen.getByTestId('pulse-paused-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'playing');

    fireEvent.click(screen.getByTestId('pulse-resume-btn'));
    expect(screen.queryByTestId('pulse-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('pulse-countdown-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('pulse-countdown-value')).toHaveTextContent('3');

    // Taps during countdown are ignored so run does not falsely miss
    fireEvent.click(screen.getByTestId('pulse-tap-pad'));
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'playing');

    await act(async () => {
      vi.advanceTimersByTime(700);
    });
    expect(screen.getByTestId('pulse-countdown-value')).toHaveTextContent('2');

    await act(async () => {
      vi.advanceTimersByTime(700);
    });
    expect(screen.getByTestId('pulse-countdown-value')).toHaveTextContent('1');

    await act(async () => {
      vi.advanceTimersByTime(700);
    });
    expect(screen.getByTestId('pulse-countdown-value')).toHaveTextContent('GO!');

    await act(async () => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.queryByTestId('pulse-countdown-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('pulse-tap-pad')).toHaveAttribute('data-phase', 'playing');
  });

  it('handles Pause -> Change Mode, Restart, and End Game at 0 vs >0 progress in BOTH Reflex and Pulse Ring', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<GameReactionTapPage />);
    const arena = screen.getByTestId('game-play-arena');

    // 1. Reflex at 0 completed rounds: Pause -> End Game exits fullscreen cleanly
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('reaction-start-btn'));
    fireEvent.click(screen.getByTestId('reaction-pause-btn'));
    expect(screen.getByTestId('reflex-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('reaction-pause-end-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.queryByTestId('reflex-summary')).not.toBeInTheDocument();

    // 2. Reflex with 1 completed round (>0 progress): Pause -> End Game shows PostGameResultCard ("Session Complete")
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('reaction-start-btn'));
    await act(async () => {
      vi.advanceTimersByTime(2500);
    });
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    fireEvent.click(screen.getByTestId('reflex-pad'));
    expect(screen.getByTestId('reflex-hud-round')).toHaveTextContent('1 / 5');

    fireEvent.click(screen.getByTestId('reaction-pause-btn'));
    fireEvent.click(screen.getByTestId('reaction-pause-end-btn'));
    const reflexSummary = screen.getByTestId('reflex-summary');
    expect(reflexSummary).toHaveTextContent('Session Complete');
    expect(reflexSummary).toHaveTextContent('R1:');
    fireEvent.click(screen.getByTestId('postgame-exit-fullscreen-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');

    // 3. Reflex Pause -> Change Mode -> switch to Pulse Ring -> Start -> Pause at 0 score -> End Game exits fullscreen
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('reaction-start-btn'));
    fireEvent.click(screen.getByTestId('reaction-pause-btn'));
    fireEvent.click(screen.getByTestId('reaction-pause-mode-btn'));
    expect(screen.getByTestId('reaction-intro-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('mode-tab-pulse'));
    fireEvent.click(screen.getByTestId('reaction-start-btn'));
    fireEvent.click(screen.getByTestId('reaction-pause-btn'));
    expect(screen.getByTestId('pulse-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('reaction-pause-end-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');

    // 4. Pulse Ring with score > 0: Pause -> End Game shows PostGameResultCard ("Session Complete", no Revive)
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('reaction-start-btn'));
    for (let i = 0; i < 70; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(16);
      });
    }
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByTestId('pulse-hud-score')).toHaveTextContent('100');

    fireEvent.click(screen.getByTestId('reaction-pause-btn'));
    fireEvent.click(screen.getByTestId('reaction-pause-end-btn'));
    const pulseSummary = screen.getByTestId('pulse-ring-gameover-card');
    expect(pulseSummary).toHaveTextContent('Session Complete');
    expect(screen.queryByTestId('pulse-ring-revive-btn')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('postgame-exit-fullscreen-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
  });
});

describe('Reaction Tap share moment helpers', () => {
  it('builds honest 250ms-anchored reflex moments including very low 21ms runs', () => {
    const ultraFast = buildReactionReflexShareMoment({ bestMs: 21, avgMs: 95, rankLabel: 'Lightning' });
    expect(ultraFast.headline).toBe('Unreal 21 ms reflex');
    expect(ultraFast.highlight).toBe('229 ms faster than the typical 250 ms human reaction');
    expect(ultraFast.stats).toEqual([
      { label: 'Best', value: '21 ms' },
      { label: 'Average', value: '95 ms' },
      { label: 'Rank', value: 'Lightning' },
    ]);

    expect(buildReactionReflexShareMoment({ bestMs: 184, avgMs: 196, rankLabel: 'Lightning' })).toMatchObject({
      headline: 'Lightning reflexes',
      highlight: '66 ms faster than the typical 250 ms human reaction',
    });

    expect(buildReactionReflexShareMoment({ bestMs: 220, avgMs: 232, rankLabel: 'Sharp' }, { isNewBest: true }).headline).toBe(
      'New best · Sharp reflexes'
    );
    expect(buildReactionReflexShareMoment({ bestMs: 220, avgMs: 232, rankLabel: 'Sharp' }).headline).toBe(
      'Sharp reflexes'
    );

    expect(buildReactionReflexShareMoment({ bestMs: 250, avgMs: 260, rankLabel: 'Quick' }, { isNewBest: true })).toMatchObject({
      headline: 'New personal best',
      highlight: 'Right on the typical 250 ms human visual reaction mark',
    });

    expect(buildReactionReflexShareMoment({ bestMs: 280, avgMs: 295, rankLabel: 'Quick' })).toMatchObject({
      headline: 'Steady reflexes',
      highlight: '30 ms slower than 250 ms avg · 295 ms 5-round mean',
    });

    expect(buildReactionReflexShareMoment({ bestMs: 340, avgMs: 360, rankLabel: 'Chill' }).headline).toBe(
      'Chill reflexes'
    );
    expect(buildReactionReflexShareMoment().stats[0]).toEqual({ label: 'Best', value: '1 ms' });
  });

  it('builds Pulse Ring share moments across streak and score tiers', () => {
    expect(buildReactionPulseShareMoment({ score: 1250, bestStreak: 11, isNewBest: true })).toEqual({
      headline: 'Unstoppable pulse rhythm',
      highlight: 'Hit 11x streak as the ring tempo ramped up (1250 pts)',
      stats: [
        { label: 'Score', value: '1250 pts' },
        { label: 'Best Streak', value: '11x' },
        { label: 'Mode', value: 'Pulse Ring' },
      ],
    });

    expect(buildReactionPulseShareMoment({ score: 540, bestStreak: 5 })).toMatchObject({
      headline: 'Locked-in pulse flow',
      highlight: 'Chained a 5x streak for 540 points in Pulse Ring',
    });

    expect(buildReactionPulseShareMoment({ score: 210, bestStreak: 2, isNewBest: true })).toMatchObject({
      headline: 'New Pulse Ring best',
      highlight: 'Scored 210 points with a 2x best streak in Pulse Ring',
    });

    expect(buildReactionPulseShareMoment({ score: 100, bestStreak: 1 }).headline).toBe('Pulse Ring run');

    expect(buildReactionPulseShareMoment()).toMatchObject({
      headline: 'Missed the ring',
      highlight: 'Chasing the sweet spot in Pulse Ring — try to beat the tempo',
    });
  });
});
