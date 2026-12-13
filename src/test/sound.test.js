import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isSoundMuted,
  playCardFlipSound,
  playClickSound,
  playEatFruitSound,
  playHintSound,
  playKeyTapSound,
  playLineClearSound,
  playLossSound,
  playMissSound,
  playNoteSound,
  playPulseHitSound,
  playSlideSound,
  playTilePressSound,
  playWinSound,
  resetAudioContextForTest,
  setSoundMuted,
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
    expect(playTilePressSound(0, win)).toBe(true);
    expect(playTilePressSound(5, win)).toBe(true);
    expect(vibrate).toHaveBeenCalledWith(10);
    expect(playWinSound(1, win)).toBe(true);
    expect(playWinSound(3, win)).toBe(true);
    expect(playMissSound(win)).toBe(true);
    expect(playLossSound(win)).toBe(true);
    expect(playHintSound(win)).toBe(true);
    expect(osc.start).toHaveBeenCalled();
    expect(osc.frequency.exponentialRampToValueAtTime).toHaveBeenCalled();

    setSoundMuted(true, win);
    expect(isSoundMuted(win)).toBe(true);
    expect(playClickSound(win)).toBe(false);
    expect(playTilePressSound(1, win)).toBe(false);
    expect(playLossSound(win)).toBe(false);
    expect(vibrate).toHaveBeenCalledTimes(2);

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

    const { win, osc } = createMockAudioWin();

    // Pentatonic notes (0..8 + wrapping)
    expect(playNoteSound(0, win)).toBe(true);
    expect(osc.frequency.setValueAtTime).toHaveBeenCalledWith(261.63, expect.any(Number));
    expect(playNoteSound(8, win)).toBe(true);
    expect(osc.frequency.setValueAtTime).toHaveBeenCalledWith(783.99, expect.any(Number));
    expect(playNoteSound(-1, win)).toBe(true);
    expect(osc.frequency.setValueAtTime).toHaveBeenCalledWith(783.99, expect.any(Number));

    // 2048 slides & merges
    expect(playSlideSound(false, 1, win)).toBe(true);
    expect(playSlideSound(true, 4, win)).toBe(true);

    // Tile match flips & combo chimes
    expect(playCardFlipSound(false, 1, win)).toBe(true);
    expect(playCardFlipSound(true, 3, win)).toBe(true);

    // Reaction & Pulse Ring hit tones
    expect(playPulseHitSound('perfect', 5, win)).toBe(true);
    expect(playPulseHitSound('good', 2, win)).toBe(true);
    expect(playPulseHitSound('miss', 0, win)).toBe(true);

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
    expect(playLineClearSound(3, 2, win)).toBe(true);
    expect(playKeyTapSound(win)).toBe(true);
    expect(playEatFruitSound(false, 2, win)).toBe(true);
    expect(playEatFruitSound(true, 5, win)).toBe(true);
  });
});
