import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_ATTEMPTS,
  VALID_WORDS,
  WORD_LENGTH,
  WORD_LIST,
  buildWordShareText,
  computeWordScore,
  evaluateWordGuess,
  getDailyWord,
  getDayNumber,
  getIstDateKey,
  isValidGuess,
  mergeKeyboardStates,
  pickHintIndex,
  pickRandomWord,
} from '../services/games/wordSprintEngine.js';
import * as adsManager from '../services/adsManager.js';
import * as analytics from '../services/analytics.js';
import * as h5Ads from '../services/h5Ads.js';
import * as sound from '../services/sound.js';
import * as profileSvc from '../services/studyBreakProfile.js';
import { markOnboardingSeen } from '../services/onboarding.js';
import { GameWordSprintPage, buildWordSprintShareMoment } from '../pages/GameWordSprintPage.jsx';

describe('wordSprintEngine', () => {
  it('curates 220+ unique 5-letter answer words and includes all answers in VALID_WORDS', () => {
    expect(WORD_LIST.length).toBeGreaterThanOrEqual(220);
    expect(VALID_WORDS.size).toBeGreaterThan(WORD_LIST.length);
    const unique = new Set(WORD_LIST);
    expect(unique.size).toBe(WORD_LIST.length);
    for (const word of WORD_LIST) {
      expect(word).toMatch(/^[A-Z]{5}$/);
      expect(VALID_WORDS.has(word)).toBe(true);
    }
    expect(isValidGuess('crane')).toBe(true);
    expect(isValidGuess('zzzzz')).toBe(false);
    expect(isValidGuess('abc')).toBe(false);
  });

  it('deterministically computes IST date keys, day numbers, daily words, and random picks', () => {
    const key = getIstDateKey(new Date('2026-12-13T18:45:00Z')); // 2026-12-14 in IST (+05:30)
    expect(key).toBe('2026-12-14');
    expect(getDayNumber('2026-01-01')).toBe(1);
    expect(getDayNumber('invalid')).toBe(1);
    expect(getDayNumber('2026-12-14')).toBeGreaterThan(340);

    const w1 = getDailyWord('2026-12-13');
    const w2 = getDailyWord('2026-12-13');
    expect(w1).toBe(w2);
    expect(WORD_LIST).toContain(w1);

    const rand1 = pickRandomWord(() => 0, w1);
    expect(rand1).not.toBe(w1);
    expect(WORD_LIST).toContain(pickRandomWord(() => 0.99));
  });

  it('evaluateWordGuess implements exact two-pass Wordle duplicate-letter logic', () => {
    // Exact win
    expect(evaluateWordGuess('CRANE', 'CRANE')).toEqual({
      statuses: ['correct', 'correct', 'correct', 'correct', 'correct'],
      isWin: true,
    });

    // Duplicate letter in guess where target has only 1 E (at index 4)
    // SPEED vs ABIDE -> S:absent, P:absent, E(2):present, E(3):absent, D(4):present
    expect(evaluateWordGuess('SPEED', 'ABIDE')).toEqual({
      statuses: ['absent', 'absent', 'present', 'absent', 'present'],
      isWin: false,
    });

    // Target has 2 E's (CREEP) vs guess with 3 E's (EERIE)
    expect(evaluateWordGuess('EERIE', 'CREEP')).toEqual({
      statuses: ['present', 'present', 'present', 'absent', 'absent'],
      isWin: false,
    });

    // Exact match consumes duplicate before misplaced pass (FLOOR vs ROBOT)
    expect(evaluateWordGuess('FLOOR', 'ROBOT')).toEqual({
      statuses: ['absent', 'absent', 'present', 'correct', 'present'],
      isWin: false,
    });

    // Guess has duplicate where second occurrence is exact match (ALLEY vs GLASS -> L(1):absent, L(2):absent? wait: GLASS has L at 1! ALLEY vs APPLE)
    // ALLEY vs APPLE -> A(0):correct, L(1):absent, L(2):absent, E(3):present, Y(4):absent
    // BERRY vs ABBEY -> B(0):present, E(1):present, R(2):absent, R(3):absent, Y(4):correct
    expect(evaluateWordGuess('BERRY', 'ABBEY')).toEqual({
      statuses: ['present', 'present', 'absent', 'absent', 'correct'],
      isWin: false,
    });

    // Invalid lengths safely return all absent
    expect(evaluateWordGuess('BAD', 'CRANE')).toEqual({
      statuses: ['absent', 'absent', 'absent', 'absent', 'absent'],
      isWin: false,
    });
  });

  it('mergeKeyboardStates never downgrades key priority (correct > present > absent)', () => {
    let map = mergeKeyboardStates({}, 'SPEED', ['absent', 'absent', 'present', 'absent', 'present']);
    expect(map).toEqual({ S: 'absent', P: 'absent', E: 'present', D: 'present' });

    map = mergeKeyboardStates(map, 'ABIDE', ['absent', 'absent', 'absent', 'correct', 'absent']);
    expect(map.E).toBe('present'); // not downgraded by absent
    expect(map.D).toBe('correct'); // upgraded from present -> correct

    map = mergeKeyboardStates(map, 'BADGE', ['absent', 'absent', 'present', 'absent', 'absent']);
    expect(map.D).toBe('correct'); // not downgraded by present
  });

  it('computeWordScore, buildWordShareText, and pickHintIndex handle wins, losses, and hints', () => {
    expect(computeWordScore({ attempts: 1, mode: 'daily', streak: 1, won: true })).toBe(1100);
    expect(computeWordScore({ attempts: 6, mode: 'endless', streak: 3, won: true })).toBe(300);
    expect(computeWordScore({ attempts: 4, mode: 'daily', streak: 1, won: false })).toBe(0);
    expect(computeWordScore({ attempts: 0, mode: 'daily', streak: 1, won: true })).toBe(0);

    const share = buildWordShareText({
      dayNumber: 42,
      rows: [
        { statuses: ['absent', 'present', 'correct', 'absent', 'absent'] },
        { statuses: ['correct', 'correct', 'correct', 'correct', 'correct'] },
      ],
      won: true,
      mode: 'daily',
    });
    expect(share).toContain('Word Sprint #42 2/6');
    expect(share).toContain('⬜🟨🟩⬜⬜');
    expect(share).toContain('🟩🟩🟩🟩🟩');
    expect(share).toContain('https://games.rajchandra.me/games/word-sprint/');

    const lossShare = buildWordShareText({
      dayNumber: 42,
      rows: [{ statuses: ['absent', 'absent', 'absent', 'absent', 'absent'] }],
      won: false,
      mode: 'endless',
    });
    expect(lossShare).toContain('(Endless) X/6');

    expect(
      pickHintIndex([{ statuses: ['correct', 'absent', 'absent', 'absent', 'absent'] }], 'CRANE', [1])
    ).toEqual({ index: 2, letter: 'A' });
    expect(
      pickHintIndex([{ statuses: ['correct', 'correct', 'correct', 'correct', 'correct'] }], 'CRANE', [])
    ).toBeNull();
    expect(pickHintIndex([], 'BAD', [])).toBeNull();
  });
});

describe('GameWordSprintPage interactive flows', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    markOnboardingSeen();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('handles typing, backspace, short/invalid word shake, rewarded hint, win, share, and GA4', async () => {
    vi.useFakeTimers();
    const keySoundSpy = vi.spyOn(sound, 'playKeyTapSound').mockReturnValue(true);
    const winSoundSpy = vi.spyOn(sound, 'playWinSound').mockReturnValue(true);
    const lossSoundSpy = vi.spyOn(sound, 'playLossSound').mockReturnValue(true);
    const unlockSpy = vi.spyOn(adsManager, 'unlockActionAds');
    const interRunSpy = vi.spyOn(h5Ads, 'requestInterRunBreak').mockResolvedValue({ supported: false, shown: false });
    const recordSpy = vi.spyOn(profileSvc, 'recordGameResult');
    const startSpy = vi.spyOn(analytics, 'trackGameStarted');
    const completeSpy = vi.spyOn(analytics, 'trackGameCompleted');
    const usageSpy = vi.spyOn(analytics, 'trackUsageAction');

    await act(async () => {
      render(<GameWordSprintPage initialMode="daily" initialTargetWord="CRANE" dateKeyOverride="2026-12-13" />);
    });

    expect(startSpy).not.toHaveBeenCalled();

    // Enter full screen before interacting with keyboard/board
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(startSpy).toHaveBeenCalledWith(expect.objectContaining({ gameId: 'word-sprint', mode: 'daily', restart: false }));

    // Short guess triggers shake
    fireEvent.click(screen.getByTestId('word-key-C'));
    fireEvent.click(screen.getByTestId('word-key-R'));
    fireEvent.click(screen.getByTestId('word-key-ENTER'));
    expect(lossSoundSpy).toHaveBeenCalled();
    expect(screen.getByTestId('word-row-0')).toHaveClass('ct-loss-shake');
    expect(screen.getByTestId('word-sprint-status')).toHaveTextContent('Enter all 5 letters first');

    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByTestId('word-row-0')).not.toHaveClass('ct-loss-shake');

    // Backspace removes letter, then type invalid word ZZZZZ
    fireEvent.click(screen.getByTestId('word-key-BACKSPACE'));
    fireEvent.keyDown(window, { key: 'Backspace' });
    expect(keySoundSpy).toHaveBeenCalled();

    for (const ch of ['z', 'z', 'z', 'z', 'z']) {
      fireEvent.keyDown(window, { key: ch });
    }
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getByTestId('word-sprint-status')).toHaveTextContent('not in the word list');
    for (let i = 0; i < 5; i += 1) {
      fireEvent.keyDown(window, { key: 'Backspace' });
    }

    // Submit valid non-winning guess SLATE
    for (const ch of ['S', 'L', 'A', 'T', 'E']) {
      fireEvent.keyDown(window, { key: ch });
    }
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getByTestId('word-tile-0-2')).toHaveAttribute('data-status', 'correct');
    expect(screen.getByTestId('word-tile-0-2')).toHaveClass('sb-word-flip');
    expect(screen.getByTestId('word-tile-0-4')).toHaveAttribute('data-status', 'correct');
    expect(screen.getByTestId('word-key-A')).toHaveAttribute('data-state', 'correct');

    // Opt-in Rewarded Hint reveals position 0 ('C')
    await act(async () => {
      fireEvent.click(screen.getByTestId('word-hint-btn'));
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
    expect(screen.getByTestId('word-tile-1-0')).toHaveAttribute('data-status', 'hint');
    expect(screen.getByTestId('word-tile-1-0')).toHaveTextContent('C');
    expect(usageSpy).toHaveBeenCalledWith('word_sprint_hint_used', expect.objectContaining({ mode: 'daily' }));

    // Solve with CRANE on row 1
    for (const ch of ['C', 'R', 'A', 'N', 'E']) {
      fireEvent.keyDown(window, { key: ch });
    }
    fireEvent.keyDown(window, { key: 'Enter' });

    expect(winSoundSpy).toHaveBeenCalled();
    const resultCard = screen.getByTestId('word-sprint-result');
    expect(resultCard).toHaveTextContent('Solved in 2/6');
    expect(resultCard).toHaveTextContent('Attempts');
    expect(resultCard).toHaveTextContent('Streak');
    expect(resultCard).toHaveTextContent('Mode');
    expect(resultCard).toHaveTextContent('Personal Best');
    expect(screen.getByTestId('word-sprint-new-best')).toBeInTheDocument();
    expect(screen.getByTestId('celebration-burst')).toBeInTheDocument();
    expect(unlockSpy).toHaveBeenCalledWith({ trigger: 'word_sprint_over' });
    expect(interRunSpy).toHaveBeenCalled();
    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({ gameId: 'word-sprint', xpEarned: 15 })
    );
    expect(completeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ gameId: 'word-sprint', won: true, moves: 2 })
    );

    // Share Grid copies emoji grid and resets Copied! label after timeout
    await act(async () => {
      fireEvent.click(screen.getByTestId('word-share-btn'));
      await Promise.resolve();
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining('Word Sprint'));
    expect(usageSpy).toHaveBeenCalledWith('word_sprint_shared', expect.objectContaining({ won: true }));
    expect(screen.getByTestId('word-share-btn')).toHaveTextContent('Copied');

    await act(async () => {
      vi.advanceTimersByTime(2300);
    });
    expect(screen.getByTestId('word-share-btn')).toHaveTextContent('Share Grid');

    // Switch to Endless Chill mode and click New Word button inside fullscreen header
    fireEvent.click(screen.getByTestId('word-play-endless-cta'));
    expect(screen.getByTestId('word-mode-endless')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('word-new-endless-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('word-new-endless-btn'));
    expect(screen.getByTestId('word-mode-endless')).toHaveAttribute('aria-selected', 'true');

    // HowToPlayCard renders goal/controls/tips and toggles persistence
    const htpToggle = screen.getByTestId('how-to-play-toggle-word-sprint');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Find the hidden 5-letter word within 6 guesses/i)).toBeInTheDocument();
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('sb_htp_word-sprint')).toBe('0');
  }, 15000);

  it('handles 6-attempt loss in Endless mode, Extra Try (+1 Guess) revive, and switching back to Daily', async () => {
    vi.useFakeTimers();
    const lossSoundSpy = vi.spyOn(sound, 'playLossSound').mockReturnValue(true);
    const winSoundSpy = vi.spyOn(sound, 'playWinSound').mockReturnValue(true);
    const completeSpy = vi.spyOn(analytics, 'trackGameCompleted');
    const usageSpy = vi.spyOn(analytics, 'trackUsageAction');

    await act(async () => {
      render(<GameWordSprintPage initialMode="endless" initialTargetWord="ZEBRA" dateKeyOverride="2026-12-13" />);
    });

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      for (const ch of ['S', 'L', 'A', 'T', 'E']) {
        fireEvent.keyDown(window, { key: ch });
      }
      fireEvent.keyDown(window, { key: 'Enter' });
    }

    expect(lossSoundSpy).toHaveBeenCalled();
    expect(screen.getByTestId('word-sprint-result')).toHaveTextContent('Out of tries (6/6)');
    expect(screen.getByTestId('word-sprint-revive-btn')).toHaveTextContent('Extra Try (+1 Guess)');
    expect(completeSpy).toHaveBeenCalledTimes(1);
    expect(completeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ gameId: 'word-sprint', mode: 'endless', won: false, moves: 6 })
    );

    // Claim Extra Try (+1 Guess) -> reopens board on row 5 with revealed clue and lets player solve!
    await act(async () => {
      fireEvent.click(screen.getByTestId('word-sprint-revive-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(10500);
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
    });

    expect(screen.queryByTestId('word-sprint-result')).not.toBeInTheDocument();
    expect(usageSpy).toHaveBeenCalledWith('word_sprint_extra_try', { mode: 'endless' });
    expect(screen.getByTestId('word-sprint-status')).toHaveTextContent(/Extra try unlocked/i);

    // Solve with ZEBRA on the rescued 6th try without double-firing trackGameCompleted
    for (const ch of ['Z', 'E', 'B', 'R', 'A']) {
      fireEvent.keyDown(window, { key: ch });
    }
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(winSoundSpy).toHaveBeenCalled();
    expect(screen.getByTestId('word-sprint-result')).toHaveTextContent('Solved in 6/6');
    expect(completeSpy).toHaveBeenCalledTimes(1);

    // Next Word resets board
    fireEvent.click(screen.getByTestId('word-next-endless-btn'));
    expect(screen.queryByTestId('word-sprint-result')).not.toBeInTheDocument();

    // Toggle back to Daily Word and also test dismissing rewarded hint modal
    fireEvent.click(screen.getByTestId('word-mode-daily'));
    expect(screen.getByTestId('word-mode-daily')).toHaveAttribute('aria-selected', 'true');

    await act(async () => {
      fireEvent.click(screen.getByTestId('word-hint-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('rewarded-video-close-btn'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId('word-hint-btn')).toBeEnabled();
  });

  it('restores saved Daily Word progress from localStorage and handles Daily loss', async () => {
    window.localStorage.setItem(
      'sb_word_sprint_daily_2026-12-13',
      JSON.stringify({
        rows: [
          { guess: 'SLATE', statuses: ['absent', 'absent', 'present', 'absent', 'absent'] },
          { guess: 'CRANE', statuses: ['absent', 'absent', 'present', 'absent', 'absent'] },
          { guess: 'AUDIO', statuses: ['present', 'absent', 'absent', 'absent', 'absent'] },
          { guess: 'BLINK', statuses: ['present', 'absent', 'absent', 'absent', 'absent'] },
          { guess: 'GHOST', statuses: ['absent', 'absent', 'absent', 'absent', 'absent'] },
        ],
        keyStates: { A: 'present' },
        status: 'playing',
        score: 0,
        hintedLetters: {},
        hintUsed: false,
      })
    );

    await act(async () => {
      render(<GameWordSprintPage initialMode="daily" initialTargetWord="ZEBRA" dateKeyOverride="2026-12-13" />);
    });

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    expect(screen.getByTestId('word-tile-0-2')).toHaveAttribute('data-status', 'present');
    expect(screen.getByTestId('word-tile-0-2').className).toContain('text-[#182B49]');
    // In Daily mode, Pause overlay hides Restart button so Daily progress cannot be wiped
    fireEvent.click(screen.getByTestId('arena-pause-btn'));
    expect(screen.getByTestId('word-sprint-paused-overlay')).toBeInTheDocument();
    expect(screen.queryByTestId('game-pause-restart-btn')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('word-sprint-resume-btn'));
    expect(screen.queryByTestId('word-sprint-paused-overlay')).not.toBeInTheDocument();
    for (const ch of ['M', 'U', 'S', 'I', 'C']) {
      fireEvent.keyDown(window, { key: ch });
    }
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getByTestId('word-sprint-result')).toHaveTextContent('Out of tries (6/6)');
    expect(screen.getByTestId('word-sprint-revive-btn')).toBeInTheDocument();
  });

  it('auto-enters fullscreen on first typed letter, keeps QWERTY controls active, and exits on Escape', async () => {
    await act(async () => {
      render(<GameWordSprintPage initialMode="endless" initialTargetWord="ZEBRA" />);
    });

    const arena = screen.getByTestId('game-play-arena');
    const board = screen.getByTestId('word-sprint-board');
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.queryByTestId('word-sprint-keyboard')).not.toBeInTheDocument();
    expect(screen.queryByTestId('word-fullscreen-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('word-hint-btn')).not.toBeInTheDocument();

    // Inline mode blocks typing until full screen is opened
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Z' });
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('word-tile-0-0')).toHaveTextContent('');

    // Opening Full Screen renders QWERTY keyboard plus Hint & New Word inside arena-fullscreen-header
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('word-sprint-keyboard')).toHaveClass('sb-play-surface', 'px-0.5');
    fireEvent.click(screen.getByTestId('word-key-Z'));
    expect(board).toHaveClass('max-w-[min(92vw,48dvh)]');
    expect(screen.getByTestId('word-tile-0-0')).toHaveTextContent('Z');
    const fsHeader = screen.getByTestId('arena-fullscreen-header');
    expect(fsHeader).toHaveTextContent('Tries');
    expect(fsHeader).toContainElement(screen.getByTestId('word-hint-btn'));
    expect(fsHeader).toContainElement(screen.getByTestId('word-new-endless-btn'));
    expect(screen.getByTestId('word-hint-btn')).toHaveTextContent('Hint');
    expect(screen.getByTestId('arena-hud-end-btn')).toBeInTheDocument();

    const musicBtn = screen.getByTestId('arena-music-btn');
    expect(musicBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(musicBtn);
    expect(musicBtn).toHaveAttribute('aria-pressed', 'false');

    // Escape pauses inline with paused overlay; Resume Full Screen re-enters cleanly
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');

    // QWERTY keys continue typing cleanly inside fullscreen controls, in-place Pause + Endless Restart work, and End exits cleanly
    fireEvent.click(screen.getByTestId('word-key-E'));
    expect(screen.getByTestId('word-tile-0-1')).toHaveTextContent('E');

    fireEvent.click(screen.getByTestId('arena-pause-btn'));
    expect(screen.getByTestId('word-sprint-paused-overlay')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'B' });
    expect(screen.getByTestId('word-tile-0-2')).toHaveTextContent('');
    fireEvent.click(screen.getByTestId('word-sprint-resume-btn'));
    expect(screen.queryByTestId('word-sprint-paused-overlay')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('arena-pause-btn'));
    fireEvent.click(screen.getByTestId('game-pause-restart-btn'));
    expect(screen.queryByTestId('word-sprint-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('word-tile-0-0')).toHaveTextContent('');

    fireEvent.click(screen.getByTestId('arena-hud-end-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
  });

  it('opens share-score-sheet from word-sprint-share-btn without leaking the Daily answer', async () => {
    vi.spyOn(sound, 'playWinSound').mockReturnValue(true);

    await act(async () => {
      render(<GameWordSprintPage initialMode="daily" initialTargetWord="CRANE" dateKeyOverride="2026-12-13" />);
    });

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    for (const ch of ['C', 'R', 'A', 'N', 'E']) {
      fireEvent.keyDown(window, { key: ch });
    }
    fireEvent.keyDown(window, { key: 'Enter' });

    const shareBtn = screen.getByTestId('word-sprint-share-btn');
    expect(shareBtn).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(shareBtn);
      await Promise.resolve();
    });

    const sheet = screen.getByTestId('share-score-sheet');
    expect(sheet).toBeInTheDocument();
    expect(sheet).toHaveTextContent('Solved in 1 guess');
    expect(sheet.textContent).not.toContain('CRANE');
  });
});

describe('buildWordSprintShareMoment', () => {
  it('covers 1-guess, 2-guess, streak, standard win, and loss branches without spoilers', () => {
    const holeInOne = buildWordSprintShareMoment({
      status: 'won',
      attempts: 1,
      maxAttempts: 6,
      mode: 'daily',
      dayNumber: 42,
      streak: 1,
    });
    expect(holeInOne.headline).toBe('Solved in 1 guess');
    expect(holeInOne.highlight).toContain('Daily #42');
    expect(holeInOne.stats[0]).toEqual({ label: 'Guesses', value: '1/6' });

    const twoGuess = buildWordSprintShareMoment({
      status: 'won',
      attempts: 2,
      mode: 'endless',
      dayNumber: 42,
      streak: 2,
    });
    expect(twoGuess.headline).toBe('Solved in 2 guesses');
    expect(twoGuess.highlight).toContain('Endless');

    const hotStreak = buildWordSprintShareMoment({
      status: 'won',
      attempts: 4,
      mode: 'daily',
      dayNumber: 42,
      streak: 5,
    });
    expect(hotStreak.headline).toBe('Solved in 4/6');
    expect(hotStreak.highlight).toContain('5-win streak');

    const standardWin = buildWordSprintShareMoment({
      status: 'won',
      attempts: 5,
      mode: 'endless',
      dayNumber: 42,
      streak: 1,
    });
    expect(standardWin.headline).toBe('Solved in 5/6');
    expect(standardWin.highlight).toContain('5/6 guesses');

    const loss = buildWordSprintShareMoment({
      status: 'lost',
      attempts: 6,
      mode: 'daily',
      dayNumber: 42,
      streak: 0,
    });
    expect(loss.headline).toBe('6/6 tough word');
    expect(loss.stats[0]).toEqual({ label: 'Guesses', value: 'X/6' });
  });

  it('never leaks solved Daily Word result card onto inline landing page and resets Endless on post-game Exit', async () => {
    window.localStorage.setItem(
      'sb_word_sprint_daily_2026-12-19',
      JSON.stringify({
        rows: [{ guess: 'ZEBRA', statuses: ['correct', 'correct', 'correct', 'correct', 'correct'] }],
        keyStates: { Z: 'correct' },
        status: 'won',
        score: 500,
        hintedLetters: {},
        hintUsed: false,
      })
    );

    let unmount;
    await act(async () => {
      const res = render(
        <GameWordSprintPage initialMode="daily" initialTargetWord="ZEBRA" dateKeyOverride="2026-12-19" />
      );
      unmount = res.unmount;
    });

    // Landing page must keep result card completely unmounted behind inline gate
    expect(screen.queryByTestId('word-sprint-result')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // Entering fullscreen displays the solved Daily summary cleanly without overlapping header actions
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('word-sprint-result')).toHaveTextContent('Solved in 1/6');
    expect(screen.queryByTestId('arena-header-actions')).not.toBeInTheDocument();

    // Exiting fullscreen returns cleanly to inline gate without inline result bleed
    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    expect(screen.queryByTestId('word-sprint-result')).not.toBeInTheDocument();
    unmount();

    // In Endless mode, exiting fullscreen after solving resets the ended run
    await act(async () => {
      render(<GameWordSprintPage initialMode="endless" initialTargetWord="ZEBRA" />);
    });
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    for (const ch of ['Z', 'E', 'B', 'R', 'A']) {
      fireEvent.keyDown(window, { key: ch });
    }
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getByTestId('word-sprint-result')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    expect(screen.queryByTestId('word-sprint-result')).not.toBeInTheDocument();
  });
});
