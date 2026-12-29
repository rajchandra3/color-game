import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HAPTIC_COOLDOWN_MS,
  HAPTIC_PATTERNS,
  isSoundMuted,
  playBankPotSound,
  playCardFlipSound,
  playClickSound,
  playComboStepSound,
  playEatFruitSound,
  playHintSound,
  playJackpotSound,
  playKeyTapSound,
  playLineClearSound,
  playLossSound,
  playMissSound,
  playNoteSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playPulseHitSound,
  playSlideSound,
  playTelegraphWarningSound,
  playTilePressSound,
  playWinSound,
  resetAudioContextForTest,
  resetHapticsForTest,
  setSoundMuted,
  triggerHaptic,
} from '../services/sound.js';

function createMockAudioWin() {
  const store = new Map();
  const osc = {
    type: 'sine',
    frequency: {
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
  const gain = {
    gain: {
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
  };
  class MockAudioContext {
    constructor() {
      this.state = 'suspended';
      this.currentTime = 0;
      this.destination = {};
    }
    resume() {
      return Promise.resolve();
    }
    createOscillator() {
      return osc;
    }
    createGain() {
      return gain;
    }
  }
  const vibrate = vi.fn();
  return {
    win: {
      AudioContext: MockAudioContext,
      navigator: { vibrate },
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
      },
    },
    osc,
    vibrate,
  };
}

beforeEach(() => {
  resetAudioContextForTest();
});

describe('sound service', () => {
  it('plays synth tones when unmuted, suppresses when muted, and handles missing AudioContext', () => {
    expect(playClickSound(null)).toBe(false);
    expect(playClickSound({})).toBe(false);
    expect(playTilePressSound(0, null)).toBe(false);
    expect(playTilePressSound(2, {})).toBe(false);

    const { win, osc, vibrate } = createMockAudioWin();

    expect(isSoundMuted(win)).toBe(false);
    expect(playClickSound(win)).toBe(true);
    expect(vibrate).not.toHaveBeenCalled();

    expect(playTilePressSound(0, win)).toBe(true);
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.tap);
    expect(vibrate).toHaveBeenCalledTimes(1);

    // Higher-priority preset (perfect) overrides same-frame tap cooldown; rapid equal tap cools down
    expect(playTilePressSound(5, win)).toBe(true);
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(playWinSound(1, win)).toBe(true);
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.perfect);
    expect(vibrate).toHaveBeenCalledTimes(2);

    resetHapticsForTest();
    expect(playWinSound(3, win)).toBe(true);
    resetHapticsForTest();
    expect(playMissSound(win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.miss);
    resetHapticsForTest();
    expect(playLossSound(win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.loss);
    expect(playHintSound(win)).toBe(true);
    expect(osc.start).toHaveBeenCalled();
    expect(osc.frequency.exponentialRampToValueAtTime).toHaveBeenCalled();

    const callsBeforeMute = vibrate.mock.calls.length;
    setSoundMuted(true, win);
    expect(isSoundMuted(win)).toBe(true);
    expect(playClickSound(win)).toBe(false);
    expect(playTilePressSound(1, win)).toBe(false);
    expect(playLossSound(win)).toBe(false);
    expect(triggerHaptic('confirm', win)).toBe(false);
    expect(vibrate).toHaveBeenCalledTimes(callsBeforeMute);

    setSoundMuted(false, win);
    expect(isSoundMuted(win)).toBe(false);

    // Storage and AudioContext error fallbacks
    resetAudioContextForTest();
    const badWin = {
      get localStorage() {
        throw new Error('blocked');
      },
      AudioContext: function BadAudioContext() {
        throw new Error('audio disabled');
      },
    };
    expect(isSoundMuted(badWin)).toBe(false);
    expect(setSoundMuted(true, badWin)).toBe(true);
    expect(playClickSound(badWin)).toBe(false);
    expect(playTilePressSound(0, {
      AudioContext: createMockAudioWin().win.AudioContext,
      navigator: { vibrate: () => { throw new Error('vibrate blocked'); } },
    })).toBe(true);
  });

  it('plays Study Break mini-game synth sounds (notes, slides, flips, pulse hits) and respects mute', () => {
    expect(playNoteSound(0, null)).toBe(false);
    expect(playSlideSound(false, 1, null)).toBe(false);
    expect(playCardFlipSound(false, 1, null)).toBe(false);
    expect(playPulseHitSound('good', 1, null)).toBe(false);

    const { win, osc, vibrate } = createMockAudioWin();

    // Pentatonic notes (0..8 + wrapping) — NO haptics on passive/pad sequence notes
    expect(playNoteSound(0, win)).toBe(true);
    expect(osc.frequency.setValueAtTime).toHaveBeenCalledWith(261.63, expect.any(Number));
    expect(playNoteSound(8, win)).toBe(true);
    expect(osc.frequency.setValueAtTime).toHaveBeenCalledWith(783.99, expect.any(Number));
    expect(playNoteSound(-1, win)).toBe(true);
    expect(osc.frequency.setValueAtTime).toHaveBeenCalledWith(783.99, expect.any(Number));
    expect(vibrate).not.toHaveBeenCalled();

    // 2048 slides: NO haptic on plain slide, tap on merge, perfect on tier >= 7
    expect(playSlideSound(false, 1, win)).toBe(true);
    expect(vibrate).not.toHaveBeenCalled();
    resetHapticsForTest();
    expect(playSlideSound(true, 4, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.tap);
    resetHapticsForTest();
    expect(playSlideSound(true, 8, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    // Tile match: NO haptic on single flip, confirm on pair match
    const countAfterSlide = vibrate.mock.calls.length;
    expect(playCardFlipSound(false, 1, win)).toBe(true);
    expect(vibrate).toHaveBeenCalledTimes(countAfterSlide);
    resetHapticsForTest();
    expect(playCardFlipSound(true, 3, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.confirm);

    // Reaction & Pulse Ring hit tones + haptics
    resetHapticsForTest();
    expect(playPulseHitSound('perfect', 5, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);
    resetHapticsForTest();
    expect(playPulseHitSound('good', 2, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.tap);
    resetHapticsForTest();
    expect(playPulseHitSound('miss', 0, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.miss);

    setSoundMuted(true, win);
    expect(playNoteSound(2, win)).toBe(false);
    expect(playSlideSound(true, 2, win)).toBe(false);
    expect(playCardFlipSound(true, 2, win)).toBe(false);
    expect(playPulseHitSound('perfect', 2, win)).toBe(false);
    expect(playLineClearSound(2, 1, win)).toBe(false);
    expect(playKeyTapSound(win)).toBe(false);
    expect(playEatFruitSound(true, 1, win)).toBe(false);

    setSoundMuted(false, win);
    expect(playLineClearSound(1, 1, null)).toBe(false);
    expect(playKeyTapSound(null)).toBe(false);
    expect(playEatFruitSound(false, 1, null)).toBe(false);

    // Block Fit line clears & Snake fruit + Word Sprint letter tap (no haptic on letter key tap)
    resetHapticsForTest();
    expect(playLineClearSound(1, 1, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.confirm);
    resetHapticsForTest();
    expect(playLineClearSound(3, 2, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    const beforeKeyTap = vibrate.mock.calls.length;
    expect(playKeyTapSound(win)).toBe(true);
    expect(vibrate).toHaveBeenCalledTimes(beforeKeyTap);

    resetHapticsForTest();
    expect(playEatFruitSound(false, 2, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.tap);
    resetHapticsForTest();
    expect(playEatFruitSound(true, 5, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);
  });

  it('enforces triggerHaptic cooldown window, force bypass, unknown preset fallback, and missing vibrate', () => {
    const { win, vibrate } = createMockAudioWin();
    expect(triggerHaptic('tap', { localStorage: win.localStorage })).toBe(false);
    expect(triggerHaptic('tap', win, { now: 1000 })).toBe(true);
    expect(triggerHaptic('unknown_preset', win, { now: 1010 })).toBe(false);
    expect(triggerHaptic('tap', win, { now: 1010, force: true })).toBe(true);
    expect(triggerHaptic('confirm', win, { now: 1010 + HAPTIC_COOLDOWN_MS })).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.confirm);
  });

  it('plays game-feel mechanics synth cues (combo step, perfect timing, bank pot, power spike, jackpot, telegraph) and respects mute', () => {
    expect(playComboStepSound(1, null)).toBe(false);
    expect(playPerfectTimingSound(null)).toBe(false);
    expect(playBankPotSound(null)).toBe(false);
    expect(playPowerSpikeSound(null)).toBe(false);
    expect(playJackpotSound(null)).toBe(false);
    expect(playTelegraphWarningSound(null)).toBe(false);

    const { win, osc, vibrate } = createMockAudioWin();

    // Rising pitch across combo steps
    expect(playComboStepSound(1, win)).toBe(true);
    expect(osc.frequency.setValueAtTime).toHaveBeenCalledWith(329.63, expect.any(Number));
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.tap);

    resetHapticsForTest();
    expect(playComboStepSound(5, win)).toBe(true);
    expect(osc.frequency.setValueAtTime).toHaveBeenCalledWith(493.88, expect.any(Number));
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.confirm);

    resetHapticsForTest();
    expect(playPerfectTimingSound(win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    resetHapticsForTest();
    expect(playBankPotSound(win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.confirm);

    resetHapticsForTest();
    expect(playPowerSpikeSound(win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    resetHapticsForTest();
    expect(playJackpotSound(win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    const beforeTelegraph = vibrate.mock.calls.length;
    expect(playTelegraphWarningSound(win)).toBe(true);
    expect(vibrate).toHaveBeenCalledTimes(beforeTelegraph);

    // Muted suppresses all new cues
    setSoundMuted(true, win);
    expect(playComboStepSound(3, win)).toBe(false);
    expect(playPerfectTimingSound(win)).toBe(false);
    expect(playBankPotSound(win)).toBe(false);
    expect(playPowerSpikeSound(win)).toBe(false);
    expect(playJackpotSound(win)).toBe(false);
    expect(playTelegraphWarningSound(win)).toBe(false);
  });
});
