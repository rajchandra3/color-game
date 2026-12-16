import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HAPTIC_PATTERNS,
  resetAudioContextForTest,
  resetHapticsForTest,
  setSoundMuted,
} from '../services/sound.js';
import {
  playBoundaryFanfareSound,
  playBouncerWhooshSound,
  playCatchClapSound,
  playCricketEventAudio,
  playCrowdCheerSound,
  playCrowdGaspSound,
  playDotBallSound,
  playFielderPickupSound,
  playFielderThrowSound,
  playKeeperGatherSound,
  playOverCompleteSound,
  playPitchBounceSound,
  playStumpShatterSound,
  playWicketDullSound,
  playWillowHitSound,
  resetCricketAudioForTest,
} from '../services/games/worldCricketAudio.js';

function createMockCricketAudioWin({
  withBuffers = true,
  throwOnCreateOsc = false,
  useWebkit = false,
  state = 'suspended',
} = {}) {
  const store = new Map();
  const oscCalls = [];
  const noiseCalls = [];

  class MockAudioContext {
    constructor() {
      this.state = state;
      this.currentTime = 1.0;
      this.sampleRate = 8000;
      this.destination = { id: 'dest' };
      this.resume = vi.fn(() => Promise.resolve());
    }

    createOscillator() {
      if (throwOnCreateOsc) {
        throw new Error('osc failed');
      }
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
      oscCalls.push(osc);
      return osc;
    }

    createGain() {
      return {
        gain: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      };
    }

    createBuffer(channels, length, sampleRate) {
      if (!withBuffers) return null;
      const arr = new Float32Array(length);
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        getChannelData: () => arr,
      };
    }

    createBufferSource() {
      const src = {
        buffer: null,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      noiseCalls.push(src);
      return src;
    }

    createBiquadFilter() {
      return {
        type: 'bandpass',
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        Q: {
          setValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      };
    }
  }

  const vibrate = vi.fn();
  const win = {
    ...(useWebkit ? { webkitAudioContext: MockAudioContext } : { AudioContext: MockAudioContext }),
    navigator: { vibrate },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  };

  return { win, oscCalls, noiseCalls, vibrate };
}

beforeEach(() => {
  resetCricketAudioForTest();
  resetAudioContextForTest();
});

describe('worldCricketAudio', () => {
  it('gracefully no-ops in jsdom/missing AudioContext and respects mute state', () => {
    expect(playPitchBounceSound(0.8, null)).toBe(false);
    expect(playPitchBounceSound(0.8, {})).toBe(false);
    expect(playWillowHitSound({ timingGrade: 'perfect' }, null)).toBe(false);
    expect(playStumpShatterSound(null)).toBe(false);
    expect(playCrowdCheerSound({ kind: 'six' }, null)).toBe(false);
    expect(playCrowdGaspSound(null)).toBe(false);
    expect(playCatchClapSound(null)).toBe(false);
    expect(playOverCompleteSound(null)).toBe(false);
    expect(playFielderPickupSound(null)).toBe(false);
    expect(playFielderThrowSound(null)).toBe(false);
    expect(playKeeperGatherSound(null)).toBe(false);
    expect(playBouncerWhooshSound(null)).toBe(false);
    expect(playBoundaryFanfareSound({ isSix: true }, null)).toBe(false);
    expect(playDotBallSound(null)).toBe(false);
    expect(playWicketDullSound(null)).toBe(false);
    expect(playCricketEventAudio(null, null)).toBe(false);
    expect(playCricketEventAudio({ type: 'unknown' }, null)).toBe(false);

    const { win, vibrate } = createMockCricketAudioWin();
    setSoundMuted(true, win);

    expect(playPitchBounceSound(0.9, win)).toBe(false);
    expect(playWillowHitSound({ timingGrade: 'perfect', loft: true }, win)).toBe(false);
    expect(playStumpShatterSound(win)).toBe(false);
    expect(playCrowdCheerSound({ kind: 'six' }, win)).toBe(false);
    expect(playCrowdGaspSound(win)).toBe(false);
    expect(playCatchClapSound(win)).toBe(false);
    expect(playOverCompleteSound(win)).toBe(false);
    expect(playFielderPickupSound(win)).toBe(false);
    expect(playFielderThrowSound(win)).toBe(false);
    expect(playKeeperGatherSound(win)).toBe(false);
    expect(playBouncerWhooshSound(win)).toBe(false);
    expect(playBoundaryFanfareSound({ isSix: false }, win)).toBe(false);
    expect(playDotBallSound(win)).toBe(false);
    expect(playWicketDullSound(win)).toBe(false);
    expect(playCricketEventAudio({ type: 'runs_scored', runs: 1 }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'dot_ball', runs: 0 }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'bowler_release' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'over_complete', overNumber: 1 }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'fielder_pickup' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'fielder_throw' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'throw_caught' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'keeper_take' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'bouncer_duck' }, win)).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('synthesizes pitch bounce, willow hits (sweet/edge/miss), stump shatter, and crowd swells with exact haptics', () => {
    const { win, oscCalls, noiseCalls, vibrate } = createMockCricketAudioWin({ useWebkit: true });

    // Low-intensity bounce skips haptic, high-intensity bounce fires 'tap'
    expect(playPitchBounceSound(0.25, win)).toBe(true);
    expect(vibrate).not.toHaveBeenCalled();

    expect(playPitchBounceSound(0.85, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.tap);

    // Sweet-spot perfect loft & good ground -> 'confirm' haptic
    resetHapticsForTest();
    expect(playWillowHitSound({ timingGrade: 'perfect', loft: true, shotName: 'Helicopter Shot' }, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.confirm);

    resetHapticsForTest();
    expect(playWillowHitSound({ timingGrade: 'good', loft: false }, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.confirm);

    // Crowd gasp, fielder catch clap, over-complete applause, and fielding pickup/throw/gather
    expect(playCrowdGaspSound(win)).toBe(true);
    expect(playCatchClapSound(win)).toBe(true);
    expect(playOverCompleteSound(win)).toBe(true);
    expect(playFielderPickupSound(win)).toBe(true);
    expect(playFielderThrowSound(win)).toBe(true);
    resetHapticsForTest();
    expect(playKeeperGatherSound(win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.tap);
    expect(playBouncerWhooshSound(win)).toBe(true);

    // Edge / mistime & miss -> 'miss' haptic
    resetHapticsForTest();
    expect(playWillowHitSound({ timingGrade: 'edge' }, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.miss);

    resetHapticsForTest();
    expect(playWillowHitSound({ timingGrade: 'miss' }, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.miss);

    // Stump shatter -> timber knocks + Zing chime + 'loss' haptic
    resetHapticsForTest();
    expect(playStumpShatterSound(win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.loss);

    // Crowd cheers: four -> confirm, six -> perfect, milestone -> perfect, wicket -> loss
    resetHapticsForTest();
    expect(playCrowdCheerSound({ kind: 'four' }, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.confirm);

    resetHapticsForTest();
    expect(playCrowdCheerSound({ kind: 'six' }, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    resetHapticsForTest();
    expect(playCrowdCheerSound({ kind: 'milestone' }, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    resetHapticsForTest();
    expect(playCrowdCheerSound({ kind: 'wicket' }, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.loss);

    // Wave 5 joy fanfare (4s & 6s + Helicopter) & dull feel-bad foley (dot_ball & wicket)
    expect(playBoundaryFanfareSound({ isSix: false }, win)).toBe(true);
    expect(playBoundaryFanfareSound({ isSix: true, shotName: 'Helicopter Shot' }, win)).toBe(true);
    expect(playBoundaryFanfareSound({ isSix: true, shotName: 'Lofted Straight Drive' }, win)).toBe(true);
    expect(playBoundaryFanfareSound(undefined, win)).toBe(true);
    expect(playDotBallSound(win)).toBe(true);
    resetHapticsForTest();
    expect(playWicketDullSound(win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.loss);

    expect(oscCalls.length).toBeGreaterThan(25);
    expect(noiseCalls.length).toBeGreaterThan(10);
  });

  it('dispatches all simulation events and event arrays via playCricketEventAudio', () => {
    const { win, vibrate } = createMockCricketAudioWin({ state: 'running' });

    const eventList = [
      { type: 'bowler_release' },
      { type: 'pitch_bounce', intensity: 0.8 },
      { type: 'bat_sweet', timingGrade: 'perfect', loft: true, shotName: 'Helicopter Shot' },
      { type: 'bat_edge', timingGrade: 'late', loft: false },
      { type: 'bat_miss' },
      { type: 'runs_scored', runs: 1 },
      { type: 'dot_ball', runs: 0, shotName: 'Left Alone' },
      { type: 'boundary_4', shotName: 'Cover Drive' },
      { type: 'boundary_6', shotName: 'Helicopter Shot' },
      { type: 'wicket_bowled' },
      { type: 'wicket_caught' },
      { type: 'wicket_lbw' },
      { type: 'over_complete', overNumber: 1 },
      { type: 'fielder_pickup', fielderId: 'f3', fielderRole: 'Cover' },
      { type: 'fielder_throw', fielderId: 'f3', fielderRole: 'Cover' },
      { type: 'throw_caught', fielderId: 'f3', targetEnd: 'bowler' },
      { type: 'keeper_take', action: 'gather', standingUp: false },
      { type: 'bouncer_duck', speedKmh: 146, ballY: 1.32, length: 'short' },
      { type: 'milestone', milestone: 50 },
      { type: 'stage_won' },
      { type: 'unhandled_event' },
    ];

    expect(playCricketEventAudio(eventList, win)).toBe(true);
    expect(playCricketEventAudio([{ type: 'unhandled_event' }], win)).toBe(false);

    // Singles trigger 'tap' haptic
    resetHapticsForTest();
    expect(playCricketEventAudio({ type: 'runs_scored', runs: 2 }, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.tap);

    // Default timingGrade fallback on bat_sweet
    expect(playCricketEventAudio({ type: 'bat_sweet' }, win)).toBe(true);
    // Default args on helpers
    expect(playWillowHitSound(undefined, win)).toBe(true);
    expect(playCrowdCheerSound(undefined, win)).toBe(true);
  });

  it('handles broken AudioContext, missing noise nodes, and node exceptions gracefully', () => {
    // 1. Constructor throws
    const brokenWin = {
      AudioContext: function BrokenAudioContext() {
        throw new Error('blocked');
      },
    };
    expect(playPitchBounceSound(0.7, brokenWin)).toBe(false);

    // 2. Missing createBufferSource / createBiquadFilter still succeeds via oscillator layers
    resetCricketAudioForTest();
    const minimalWin = {
      AudioContext: class MinimalCtx {
        constructor() {
          this.state = 'running';
          this.currentTime = 0;
          this.destination = {};
        }
        createOscillator() {
          return {
            type: 'sine',
            frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
            connect: vi.fn(),
            start: vi.fn(),
            stop: vi.fn(),
          };
        }
        createGain() {
          return {
            gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
            connect: vi.fn(),
          };
        }
      },
    };
    expect(playPitchBounceSound(0.7, minimalWin)).toBe(true);
    expect(playCrowdCheerSound({ kind: 'four' }, minimalWin)).toBe(true);
    expect(playCricketEventAudio({ type: 'bowler_release' }, minimalWin)).toBe(true);

    // 3. createBuffer returning null / missing createBuffer
    resetCricketAudioForTest();
    const { win: nullBufWin } = createMockCricketAudioWin({ withBuffers: false });
    expect(playCrowdCheerSound({ kind: 'six' }, nullBufWin)).toBe(true);

    // 4. Node creation throwing mid-play returns false cleanly across all functions
    resetCricketAudioForTest();
    const { win: throwWin } = createMockCricketAudioWin({ throwOnCreateOsc: true });
    expect(playPitchBounceSound(0.8, throwWin)).toBe(false);
    expect(playWillowHitSound({ timingGrade: 'perfect' }, throwWin)).toBe(false);
    expect(playStumpShatterSound(throwWin)).toBe(false);
    expect(playCrowdCheerSound({ kind: 'four' }, throwWin)).toBe(false);
    expect(playCrowdGaspSound(throwWin)).toBe(false);
    expect(playCatchClapSound(throwWin)).toBe(false);
    expect(playOverCompleteSound(throwWin)).toBe(false);
    expect(playFielderPickupSound(throwWin)).toBe(false);
    expect(playFielderThrowSound(throwWin)).toBe(false);
    expect(playKeeperGatherSound(throwWin)).toBe(false);
    expect(playBouncerWhooshSound(throwWin)).toBe(false);
    expect(playBoundaryFanfareSound({ isSix: true }, throwWin)).toBe(false);
    expect(playDotBallSound(throwWin)).toBe(false);
    expect(playWicketDullSound(throwWin)).toBe(false);
    expect(playCricketEventAudio({ type: 'runs_scored', runs: 1 }, throwWin)).toBe(false);

    // 5. Missing ctx for runs_scored & bowler_release + throw in bowler_release noise path
    resetCricketAudioForTest();
    expect(playCricketEventAudio({ type: 'runs_scored', runs: 1 }, {})).toBe(false);
    expect(playCricketEventAudio({ type: 'bowler_release' }, {})).toBe(false);

    resetCricketAudioForTest();
    const throwNoiseWin = {
      AudioContext: class ThrowNoiseCtx {
        constructor() {
          this.state = 'running';
          this.currentTime = 0;
          this.destination = {};
        }
        createBuffer() {
          return { getChannelData: () => new Float32Array(1024) };
        }
        createBufferSource() {
          throw new Error('noise node failed');
        }
        createBiquadFilter() {
          return {};
        }
      },
    };
    expect(playCricketEventAudio({ type: 'bowler_release' }, throwNoiseWin)).toBe(false);
  });
});
