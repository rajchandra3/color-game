import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUDIO_CHANGE_EVENT,
  MUSIC_MUTE_STORAGE_KEY,
  getMusicState,
  isMusicMuted,
  isMusicPlaying,
  resetMusicEngineForTest,
  setMusicMuted,
  startGameplayMusic,
  stopGameplayMusic,
  toggleMusicMuted,
} from '../services/music.js';
import { resetAudioContextForTest, setSoundMuted } from '../services/sound.js';

function createMockMusicEnv({ hidden = false, withFilter = true } = {}) {
  const store = new Map();
  const listeners = new Map();
  const docListeners = new Map();
  const oscCalls = [];
  const filterNodes = [];

  class MockAudioContext {
    constructor() {
      this.state = 'suspended';
      this.currentTime = 1.0;
      this.destination = { kind: 'destination' };
    }
    resume() {
      this.state = 'running';
      return Promise.resolve();
    }
    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscCalls.push(osc);
      return osc;
    }
    createGain() {
      return {
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          cancelScheduledValues: vi.fn(),
        },
        connect: vi.fn(),
      };
    }
  }

  if (withFilter) {
    MockAudioContext.prototype.createBiquadFilter = function () {
      const filter = {
        type: 'lowpass',
        frequency: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
      };
      filterNodes.push(filter);
      return filter;
    };
  }

  const doc = {
    hidden,
    addEventListener: vi.fn((ev, cb) => {
      if (!docListeners.has(ev)) docListeners.set(ev, new Set());
      docListeners.get(ev).add(cb);
    }),
    removeEventListener: vi.fn((ev, cb) => {
      docListeners.get(ev)?.delete(cb);
    }),
  };

  const win = {
    AudioContext: MockAudioContext,
    CustomEvent: typeof CustomEvent === 'function' ? CustomEvent : undefined,
    document: doc,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    setInterval: (...args) => globalThis.setInterval(...args),
    clearInterval: (...args) => globalThis.clearInterval(...args),
    addEventListener: vi.fn((ev, cb) => {
      if (!listeners.has(ev)) listeners.set(ev, new Set());
      listeners.get(ev).add(cb);
    }),
    removeEventListener: vi.fn((ev, cb) => {
      listeners.get(ev)?.delete(cb);
    }),
    dispatchEvent: vi.fn((evt) => {
      const set = listeners.get(evt?.type);
      if (set) {
        for (const cb of set) cb(evt);
      }
      return true;
    }),
  };

  const triggerDocEvent = (type) => {
    const set = docListeners.get(type);
    if (set) {
      for (const cb of set) cb();
    }
  };

  return { win, doc, store, oscCalls, filterNodes, triggerDocEvent };
}

beforeEach(() => {
  vi.useFakeTimers();
  resetMusicEngineForTest();
  resetAudioContextForTest();
});

afterEach(() => {
  resetMusicEngineForTest();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('music service', () => {
  it('manages mute storage, toggleMusicMuted, and sb-audio-change event cleanly', () => {
    const { win, store } = createMockMusicEnv();
    expect(isMusicMuted(win)).toBe(false);

    expect(setMusicMuted(true, win)).toBe(true);
    expect(store.get(MUSIC_MUTE_STORAGE_KEY)).toBe('1');
    expect(isMusicMuted(win)).toBe(true);
    expect(win.dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: AUDIO_CHANGE_EVENT, detail: { musicMuted: true } })
    );

    expect(toggleMusicMuted(win)).toBe(false);
    expect(store.has(MUSIC_MUTE_STORAGE_KEY)).toBe(false);

    // Storage & dispatch errors handled silently
    const brokenWin = {
      get localStorage() {
        throw new Error('blocked');
      },
      dispatchEvent: () => {
        throw new Error('dispatch blocked');
      },
    };
    expect(isMusicMuted(brokenWin)).toBe(false);
    expect(setMusicMuted(true, brokenWin)).toBe(true);
  });

  it('plays procedural Rhodes/bass/pentatonic chords for chill/focus/arcade moods and stops cleanly', () => {
    const { win, oscCalls, filterNodes } = createMockMusicEnv();

    expect(startGameplayMusic({ mood: 'chill', win })).toBe(true);
    expect(isMusicPlaying()).toBe(true);
    expect(filterNodes).toHaveLength(1);
    expect(filterNodes[0].frequency.setValueAtTime).toHaveBeenCalledWith(720, 1.0);
    // Step 0: 1 bass + 5 pad notes = 6 oscillators
    expect(oscCalls.length).toBe(6);

    // Advance one bar (~3.33s at 72 BPM) -> Step 1 schedules chime too (7 more oscillators)
    vi.advanceTimersByTime(3400);
    expect(oscCalls.length).toBe(13);

    // Switch to focus and arcade moods
    expect(startGameplayMusic({ mood: 'focus', win })).toBe(true);
    expect(filterNodes[0].frequency.setValueAtTime).toHaveBeenLastCalledWith(580, 1.0);

    expect(startGameplayMusic({ mood: 'arcade', win })).toBe(true);
    expect(filterNodes[0].frequency.setValueAtTime).toHaveBeenLastCalledWith(860, 1.0);

    // Unknown mood falls back to chill
    expect(startGameplayMusic({ mood: 'unknown', win })).toBe(true);
    expect(getMusicState().mood).toBe('chill');

    stopGameplayMusic();
    expect(isMusicPlaying()).toBe(false);
    expect(getMusicState()).toMatchObject({ playing: false, wanted: false });
  });

  it('respects music mute, sound mute, visibilitychange, and ad pause/resume events', () => {
    const { win, doc, triggerDocEvent } = createMockMusicEnv();

    // Start muted -> wanted=true but not playing
    setMusicMuted(true, win);
    expect(startGameplayMusic({ mood: 'chill', win })).toBe(false);
    expect(isMusicPlaying()).toBe(false);
    expect(getMusicState()).toMatchObject({ playing: false, wanted: true, paused: true, muted: true });

    // Unmuting resumes automatically via AUDIO_CHANGE_EVENT
    setMusicMuted(false, win);
    expect(isMusicPlaying()).toBe(true);

    // Sound mute pauses music, sound unmute resumes music
    setSoundMuted(true, win);
    expect(isMusicPlaying()).toBe(false);
    setSoundMuted(false, win);
    expect(isMusicPlaying()).toBe(true);

    // Tab hidden pauses, visible resumes
    doc.hidden = true;
    triggerDocEvent('visibilitychange');
    expect(isMusicPlaying()).toBe(false);
    doc.hidden = false;
    triggerDocEvent('visibilitychange');
    expect(isMusicPlaying()).toBe(true);

    // Ad pause & resume
    win.dispatchEvent(new CustomEvent('ct-ad-pause'));
    expect(isMusicPlaying()).toBe(false);
    win.dispatchEvent(new CustomEvent('ct-ad-resume'));
    expect(isMusicPlaying()).toBe(true);

    // After stopGameplayMusic, audio change does not restart
    stopGameplayMusic();
    setMusicMuted(true, win);
    setMusicMuted(false, win);
    expect(isMusicPlaying()).toBe(false);
  });

  it('handles missing AudioContext, missing BiquadFilter, and throwing AudioContext safely', () => {
    expect(startGameplayMusic({ win: null })).toBe(false);
    expect(startGameplayMusic({ win: {} })).toBe(false);

    // Missing BiquadFilter still connects masterGain directly to destination
    const noFilterEnv = createMockMusicEnv({ withFilter: false });
    expect(startGameplayMusic({ mood: 'chill', win: noFilterEnv.win })).toBe(true);
    stopGameplayMusic();

    // Throwing AudioContext returns false cleanly
    resetMusicEngineForTest();
    const throwingWin = {
      AudioContext: function BadCtx() {
        throw new Error('audio blocked');
      },
    };
    expect(startGameplayMusic({ win: throwingWin })).toBe(false);
  });
});
