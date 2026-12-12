import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isSoundMuted,
  playClickSound,
  playHintSound,
  playLossSound,
  playMissSound,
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
});
