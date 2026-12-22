import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PAD_COLORS,
  PULSE_MODES,
  computeCompletedLevels,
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
import { GameMemoryPulsePage, buildMemoryPulseShareMoment } from '../pages/GameMemoryPulsePage.jsx';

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

  it('computePulseScore and computeCompletedLevels calculate scores and completed rounds', () => {
    expect(computePulseScore(0, 'zen')).toBe(0);
    expect(computePulseScore(3, 'zen')).toBe(300);
    expect(computePulseScore(3, 'speed')).toBe(450);

    expect(computeCompletedLevels(0)).toBe(0);
    expect(computeCompletedLevels(1)).toBe(0);
    expect(computeCompletedLevels(4)).toBe(3);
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

  it('allows free pad preview, handles rapid repeat [2, 2] pulse & LEVEL UP bursts in Speed mode, and supports Peek Replay', async () => {
    vi.useFakeTimers();
    vi.spyOn(pulseEngine, 'createSequence').mockReturnValue([2]);
    vi.spyOn(pulseEngine, 'extendSequence').mockImplementation((seq) => [...seq, 2]);

    const noteSpy = vi.spyOn(sound, 'playNoteSound').mockReturnValue(true);
    const winSpy = vi.spyOn(sound, 'playWinSound').mockReturnValue(true);
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const trackStartSpy = vi.spyOn(analytics, 'trackGameStarted');

    await act(async () => {
      render(<GameMemoryPulsePage />);
    });

    // Inline preview pad is locked until full screen is opened; obsolete outside buttons removed
    expect(screen.queryByTestId('memory-fullscreen-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pulse-start-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('pulse-pad-0'));
    expect(noteSpy).not.toHaveBeenCalled();

    // Play CTA auto-enters fullscreen arena where Speed mode switcher lives
    expect(screen.queryByTestId('pulse-mode-speed')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');

    // Switch to Speed mode inside fullscreen header & start Speed sequence
    fireEvent.click(screen.getByTestId('pulse-mode-speed'));
    expect(screen.getByTestId('memory-turn-pill')).toHaveTextContent('Brisk tempo');
    fireEvent.click(screen.getByTestId('pulse-start-btn'));
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Level');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Best');
    expect(trackStartSpy).toHaveBeenCalledWith({
      gameId: 'memory-pulse',
      mode: 'speed',
      restart: false,
    });

    // v5.2.0 Minimal Active Controls & Music Mood assertions
    const fsHeader = screen.getByTestId('arena-fullscreen-header');
    expect(fsHeader).toHaveTextContent('Level');
    expect(fsHeader).toHaveTextContent('Best');
    expect(fsHeader).not.toHaveTextContent('Score');
    expect(screen.queryByTestId('arena-controls')).not.toBeInTheDocument();
    expect(screen.queryByTestId('arena-native-fs-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pulse-arena-peek-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pulse-arena-restart-btn')).not.toBeInTheDocument();
    const musicBtn = screen.getByTestId('arena-music-btn');
    const initialPressed = musicBtn.getAttribute('aria-pressed');
    fireEvent.click(musicBtn);
    expect(musicBtn).toHaveAttribute('aria-pressed', initialPressed === 'true' ? 'false' : 'true');
    fireEvent.click(musicBtn);
    expect(musicBtn).toHaveAttribute('aria-pressed', initialPressed);

    expect(screen.getByTestId('memory-turn-pill')).toHaveTextContent('Listen closely · 1 note');
    expect(screen.getByTestId('pulse-pad-0').querySelector('kbd')).toHaveClass('hidden', 'sm:inline-flex');
    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('arena-hud-end-btn')).toBeInTheDocument();

    // Wait for playback to finish (speed: 260 + 1*340 + 120 = 720ms)
    await act(async () => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByTestId('memory-turn-pill')).toHaveTextContent('Your turn');
    expect(screen.getByTestId('memory-turn-pill')).toHaveTextContent('Your turn · 0 / 1');
    expect(screen.getByTestId('arena-fullscreen-header')).toContainElement(screen.getByTestId('pulse-peek-btn'));

    // Tap pad 2 via keyboard '3' -> completes Level 1, shows LEVEL UP! +150 & syncs mid-run best
    fireEvent.keyDown(window, { key: '3' });
    expect(winSpy).toHaveBeenCalled();
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Level2');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Best1');
    expect(screen.getByTestId('pulse-levelup-burst')).toHaveTextContent('Level up +150');
    expect(screen.getByTestId('memory-turn-pill')).toHaveTextContent('Nice — Level 2');
    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'memory-pulse',
        score: 1,
        label: 'Lvl 1',
        xpEarned: 0,
        incrementSession: false,
      })
    );

    // Wait for Level 2 sequence playback [2, 2]
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    // Opt-in Peek Replay during input
    await act(async () => {
      fireEvent.click(screen.getByTestId('pulse-peek-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();

    for (let i = 0; i < 10; i += 1) {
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
    expect(screen.getByTestId('memory-turn-pill')).toHaveTextContent('Your turn');

    // Rapid same-pad consecutive taps [2, 2] should flash and advance cleanly
    fireEvent.click(screen.getByTestId('pulse-pad-2'));
    expect(screen.getByTestId('pulse-pad-2').querySelector('.sb-pad-pulse')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('pulse-pad-2'));
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Level3');
    expect(screen.getByTestId('celebration-burst')).toBeInTheDocument();

    // Switch back to Zen mode resets run cleanly and unlocks idle free pad preview while fullscreen
    fireEvent.click(screen.getByTestId('pulse-mode-zen'));
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Level0');
    fireEvent.click(screen.getByTestId('pulse-pad-0'));
    expect(noteSpy).toHaveBeenCalledWith(0);
    expect(screen.getByTestId('memory-turn-pill')).toHaveTextContent('Previewing');

    // HowToPlayCard renders goal, controls, tips, and toggles cleanly
    const htpToggle = screen.getByTestId('how-to-play-toggle-memory');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('how-to-play-body-memory')).toHaveTextContent('repeat it in order');
    expect(screen.getByTestId('how-to-play-body-memory')).toHaveTextContent('Press 1 through 9');
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('how-to-play-body-memory')).not.toBeInTheDocument();
  });

  it('does NOT record bestLevel on Level 1 immediate miss (0 completed levels), and supports Second Chance -> Level 2 record', async () => {
    vi.useFakeTimers();
    vi.spyOn(pulseEngine, 'createSequence').mockReturnValue([1]);
    vi.spyOn(pulseEngine, 'extendSequence').mockImplementation((seq) => [...seq, 3]);

    const unlockSpy = vi.spyOn(adsManager, 'unlockActionAds');
    const interRunSpy = vi.spyOn(h5Ads, 'requestInterRunBreak').mockResolvedValue({ supported: false, shown: false });
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const lossSpy = vi.spyOn(sound, 'playLossSound').mockReturnValue(true);
    const trackCompleteSpy = vi.spyOn(analytics, 'trackGameCompleted');

    await act(async () => {
      render(<GameMemoryPulsePage />);
    });
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // Zen playback: 260 + 580 + 120 = 960ms
    await act(async () => {
      vi.advanceTimersByTime(1100);
    });

    // Tap wrong pad (0 instead of 1) on Level 1 -> 0 completed levels!
    fireEvent.click(screen.getByTestId('pulse-pad-0'));
    expect(screen.getByTestId('pulse-gameover-card')).toBeInTheDocument();
    expect(screen.getByTestId('pulse-gameover-card')).toHaveTextContent('Missed at Level 1 (0 completed)');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Best0');
    expect(window.localStorage.getItem('sb_memory_pulse_best')).toBeNull();
    expect(lossSpy).toHaveBeenCalled();
    expect(unlockSpy).toHaveBeenCalledWith({ trigger: 'memory_pulse_over' });
    expect(interRunSpy).toHaveBeenCalled();
    expect(recordSpy).not.toHaveBeenCalled();
    expect(trackCompleteSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'memory-pulse',
        level: 0,
        won: false,
        isNewBest: false,
      })
    );

    // Second Chance rewarded video revives run
    await act(async () => {
      fireEvent.click(screen.getByTestId('pulse-second-chance-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();

    for (let i = 0; i < 10; i += 1) {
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

    // Tap correct pad 1 -> clears Level 1 and advances to Level 2
    fireEvent.click(screen.getByTestId('pulse-pad-1'));
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Level2');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Best1');

    // Wait for Level 2 playback [1, 3] (650ms + 260 + 2*580 + 120 = 2190ms)
    await act(async () => {
      vi.advanceTimersByTime(2400);
    });

    // Miss on Level 2 -> 1 completed level recorded with incrementSession: true
    fireEvent.click(screen.getByTestId('pulse-pad-8'));
    expect(screen.getByTestId('pulse-gameover-card')).toHaveTextContent('Cleared 1 Level (Missed Lvl 2)');
    expect(screen.getByTestId('pulse-share-btn')).toBeInTheDocument();
    // Second miss on Level 2 STILL offers Second Chance (unlimited revives)
    expect(screen.getByTestId('pulse-second-chance-btn')).toBeInTheDocument();
    expect(trackCompleteSpy).toHaveBeenCalledTimes(1);
    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'memory-pulse',
        score: 1,
        label: 'Lvl 1',
        xpEarned: 15,
        incrementSession: true,
      })
    );

    // Clicking pulse-share-btn opens share-score-sheet
    await act(async () => {
      fireEvent.click(screen.getByTestId('pulse-share-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();

    // Play Again inside fullscreen game-over restarts cleanly
    fireEvent.click(screen.getByTestId('pulse-play-again-btn'));
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Level1');
  });

  it('pauses in-fullscreen via arena-pause-btn during sequence or input and resumes via memory-pulse-resume-btn', async () => {
    vi.useFakeTimers();
    vi.spyOn(pulseEngine, 'createSequence').mockReturnValue([4]);

    await act(async () => {
      render(<GameMemoryPulsePage />);
    });
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // Pause while showing sequence -> shows memory-pulse-paused-overlay
    fireEvent.click(screen.getByTestId('arena-pause-btn'));
    expect(screen.getByTestId('memory-pulse-paused-overlay')).toBeInTheDocument();

    // Resume replays sequence cleanly
    fireEvent.click(screen.getByTestId('memory-pulse-resume-btn'));
    expect(screen.queryByTestId('memory-pulse-paused-overlay')).not.toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(1100);
    });
    expect(screen.getByTestId('memory-turn-pill')).toHaveTextContent('Your turn');

    // Pause during input phase -> ignores taps while paused, then resumes
    fireEvent.click(screen.getByTestId('arena-pause-btn'));
    expect(screen.getByTestId('memory-pulse-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('pulse-pad-0'));
    expect(screen.queryByTestId('pulse-gameover-card')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('memory-pulse-resume-btn'));
    expect(screen.queryByTestId('memory-pulse-paused-overlay')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('pulse-pad-4'));
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Level2');
  });
});

describe('buildMemoryPulseShareMoment', () => {
  it('covers master, sharp, new best, streak, and 0-level branches', () => {
    const master = buildMemoryPulseShareMoment({
      completedLevels: 12,
      modeLabel: 'Speed',
      isNewBest: true,
      score: 1800,
    });
    expect(master.headline).toBe('Master-tier recall');
    expect(master.highlight).toBe('Remembered a 12-note sequence in Speed');
    expect(master.stats[0]).toEqual({ label: 'Sequence', value: '12 notes' });

    const sharp = buildMemoryPulseShareMoment({
      completedLevels: 7,
      modeLabel: 'Zen',
      isNewBest: false,
      score: 700,
    });
    expect(sharp.headline).toBe('Sharp studio recall');
    expect(sharp.highlight).toBe('Held a 7-note pattern without a slip');

    const newBest = buildMemoryPulseShareMoment({
      completedLevels: 3,
      modeLabel: 'Zen',
      isNewBest: true,
      score: 300,
    });
    expect(newBest.headline).toBe('New personal best');
    expect(newBest.highlight).toBe('Locked in 3 levels on Zen');

    const singleLevel = buildMemoryPulseShareMoment({
      completedLevels: 1,
      modeLabel: 'Speed',
      isNewBest: false,
      score: 150,
    });
    expect(singleLevel.headline).toBe('1-note streak');
    expect(singleLevel.highlight).toBe('Locked in 1 level on Speed');

    const zero = buildMemoryPulseShareMoment({
      completedLevels: 0,
      modeLabel: 'Zen',
      isNewBest: false,
      score: 0,
    });
    expect(zero.headline).toBe('Warm-up round');
    expect(zero.highlight).toBe('Missed the opening note on Zen');
  });
});
