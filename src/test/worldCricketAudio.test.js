import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HAPTIC_PATTERNS,
  resetAudioContextForTest,
  resetHapticsForTest,
  setSoundMuted,
} from '../services/sound.js';
import {
  SPEAKER_VOICE_PROFILES,
  playBoundaryFanfareSound,
  playBouncerWhooshSound,
  playBowlerCelebrationStingSound,
  playCatchClapSound,
  playCricketEventAudio,
  playCrowdCheerSound,
  playCrowdGaspSound,
  playDotBallSound,
  playFielderPickupSound,
  playFielderThrowSound,
  playKeeperGatherSound,
  playLedFanfarePulseSound,
  playMilestoneRoarSound,
  playNearMissGaspSound,
  playOverCompleteSound,
  playPitchBounceSound,
  playPracticeCueSound,
  playPracticeSuccessSound,
  playReplayWhooshSound,
  playRunupAnticipationSound,
  playStadiumHornFanfareSound,
  playStumpShatterSound,
  playTeamCelebrationRoarSound,
  playTensionPulseSound,
  playWicketCrowdRoarSound,
  playWicketDullSound,
  playWillowHitSound,
  resetCricketAudioForTest,
  selectCricketCommentaryVoice,
  speakCricketCommentary,
  stopCricketCommentarySpeech,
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
    expect(playStadiumHornFanfareSound('six', null)).toBe(false);
    expect(playStadiumHornFanfareSound('victory', {})).toBe(false);
    expect(playMilestoneRoarSound(100, null)).toBe(false);
    expect(playMilestoneRoarSound(50, {})).toBe(false);
    expect(playTensionPulseSound(0.8, null)).toBe(false);
    expect(playTensionPulseSound(0.7, {})).toBe(false);
    expect(playNearMissGaspSound(null)).toBe(false);
    expect(playNearMissGaspSound({})).toBe(false);
    expect(playPracticeCueSound(null)).toBe(false);
    expect(playPracticeCueSound({})).toBe(false);
    expect(playPracticeSuccessSound(0, null)).toBe(false);
    expect(playPracticeSuccessSound(1, {})).toBe(false);
    // Default win (jsdom window without AudioContext) cleanly returns false with zero errors
    expect(playStadiumHornFanfareSound()).toBe(false);
    expect(playMilestoneRoarSound()).toBe(false);
    expect(playTensionPulseSound()).toBe(false);
    expect(playNearMissGaspSound()).toBe(false);
    expect(playPracticeCueSound()).toBe(false);
    expect(playPracticeSuccessSound()).toBe(false);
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
    expect(playStadiumHornFanfareSound('six', win)).toBe(false);
    expect(playMilestoneRoarSound(50, win)).toBe(false);
    expect(playTensionPulseSound(0.85, win)).toBe(false);
    expect(playNearMissGaspSound(win)).toBe(false);
    expect(playPracticeCueSound(win)).toBe(false);
    expect(playPracticeSuccessSound(2, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'runs_scored', runs: 1 }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'dot_ball', runs: 0 }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'bowler_release' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'over_complete', overNumber: 1 }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'fielder_pickup' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'fielder_throw' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'throw_caught' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'keeper_take' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'bouncer_duck' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'near_miss_gasp' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'hat_trick_tension' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'close_chase_tension' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'milestone_50' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'milestone_100' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'practice_cue' }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'practice_success', ballIndex: 1 }, win)).toBe(false);
    expect(playCricketEventAudio({ type: 'six' }, win)).toBe(false);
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

  it('synthesizes stadium horn fanfare, milestone roar, tension pulse, near-miss gasp, and practice cues', () => {
    const { win, oscCalls, noiseCalls, vibrate } = createMockCricketAudioWin({ state: 'running' });

    // Stadium horn fanfare across all tiers + fallback
    resetHapticsForTest();
    expect(playStadiumHornFanfareSound('four', win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.confirm);

    resetHapticsForTest();
    expect(playStadiumHornFanfareSound('six', win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    resetHapticsForTest();
    expect(playStadiumHornFanfareSound('onFire', win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    resetHapticsForTest();
    expect(playStadiumHornFanfareSound('victory', win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    // Unknown / omitted tier safely defaults to 'six'
    expect(playStadiumHornFanfareSound(undefined, win)).toBe(true);
    expect(playStadiumHornFanfareSound('unknown_tier', win)).toBe(true);

    // Milestone standing-ovation roar + 4-note broadcast fanfare for 50 / 100 / 150 + default
    resetHapticsForTest();
    expect(playMilestoneRoarSound(50, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    resetHapticsForTest();
    expect(playMilestoneRoarSound(100, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    resetHapticsForTest();
    expect(playMilestoneRoarSound(150, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.perfect);

    expect(playMilestoneRoarSound(undefined, win)).toBe(true);
    expect(playMilestoneRoarSound(0, win)).toBe(true);

    // Tension pulse: low intensity skips haptic; high intensity fires 'tap'
    vibrate.mockClear();
    resetHapticsForTest();
    expect(playTensionPulseSound(0.3, win)).toBe(true);
    expect(vibrate).not.toHaveBeenCalled();

    resetHapticsForTest();
    expect(playTensionPulseSound(0.85, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.tap);

    expect(playTensionPulseSound(undefined, win)).toBe(true);
    expect(playTensionPulseSound(0, win)).toBe(true);

    // Near-miss gasp: leather zip + collective crowd "Oooooh!" + 'miss' haptic
    resetHapticsForTest();
    expect(playNearMissGaspSound(win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.miss);

    // Guided practice cue chime -> 'tap' haptic
    resetHapticsForTest();
    expect(playPracticeCueSound(win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.tap);

    // Guided practice success ascending 2-note chime -> 'confirm' haptic + ascending pitch by ballIndex
    resetHapticsForTest();
    const oscStartIdx0 = oscCalls.length;
    expect(playPracticeSuccessSound(0, win)).toBe(true);
    const freqBall0 = oscCalls[oscStartIdx0].frequency.setValueAtTime.mock.calls[0][0];
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.confirm);

    const oscStartIdx3 = oscCalls.length;
    expect(playPracticeSuccessSound(3, win)).toBe(true);
    const freqBall3 = oscCalls[oscStartIdx3].frequency.setValueAtTime.mock.calls[0][0];
    expect(freqBall3).toBeGreaterThan(freqBall0);

    // Default / out-of-range ballIndex clamping
    expect(playPracticeSuccessSound(undefined, win)).toBe(true);
    expect(playPracticeSuccessSound(99, win)).toBe(true);

    expect(oscCalls.length).toBeGreaterThan(80);
    expect(noiseCalls.length).toBeGreaterThan(25);
  });

  it('dispatches all simulation events and event arrays via playCricketEventAudio', () => {
    const { win, oscCalls, noiseCalls, vibrate } = createMockCricketAudioWin({ state: 'running' });

    const eventList = [
      { type: 'bowler_release' },
      { type: 'pitch_bounce', intensity: 0.8 },
      { type: 'bat_sweet', timingGrade: 'perfect', loft: true, shotName: 'Helicopter Shot' },
      { type: 'bat_edge', timingGrade: 'late', loft: false },
      { type: 'bat_miss' },
      { type: 'runs_scored', runs: 1 },
      { type: 'dot_ball', runs: 0, shotName: 'Left Alone' },
      { type: 'boundary_4', shotName: 'Cover Drive' },
      { type: 'boundary_4' },
      { type: 'boundary_6', shotName: 'Helicopter Shot' },
      { type: 'six' },
      { type: 'wicket_bowled' },
      { type: 'wicket_caught' },
      { type: 'wicket_lbw' },
      { type: 'over_complete', overNumber: 1 },
      { type: 'fielder_pickup', fielderId: 'f3', fielderRole: 'Cover' },
      { type: 'fielder_throw', fielderId: 'f3', fielderRole: 'Cover' },
      { type: 'throw_caught', fielderId: 'f3', targetEnd: 'bowler' },
      { type: 'keeper_take', action: 'gather', standingUp: false },
      { type: 'bouncer_duck', speedKmh: 146, ballY: 1.32, length: 'short' },
      { type: 'near_miss_gasp' },
      { type: 'hat_trick_tension' },
      { type: 'close_chase_tension' },
      { type: 'milestone_50' },
      { type: 'milestone_100' },
      { type: 'practice_cue' },
      { type: 'practice_success', ballIndex: 2 },
      { type: 'milestone', milestone: 50 },
      { type: 'stage_won' },
      { type: 'unhandled_event' },
    ];

    expect(playCricketEventAudio(eventList, win)).toBe(true);
    expect(playCricketEventAudio([{ type: 'unhandled_event' }], win)).toBe(false);

    // Verify boundary_6 / six layers stadium horn fanfare (cheer + boundary fanfare + horn/dhol chord)
    const oscBeforeSix = oscCalls.length;
    const noiseBeforeSix = noiseCalls.length;
    expect(playCricketEventAudio({ type: 'six', shotName: 'Slog Sweep' }, win)).toBe(true);
    expect(oscCalls.length - oscBeforeSix).toBeGreaterThanOrEqual(20);
    expect(noiseCalls.length - noiseBeforeSix).toBeGreaterThanOrEqual(5);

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
    expect(playStadiumHornFanfareSound('six', minimalWin)).toBe(true);
    expect(playMilestoneRoarSound(100, minimalWin)).toBe(true);
    expect(playTensionPulseSound(0.7, minimalWin)).toBe(true);
    expect(playNearMissGaspSound(minimalWin)).toBe(true);
    expect(playPracticeCueSound(minimalWin)).toBe(true);
    expect(playPracticeSuccessSound(1, minimalWin)).toBe(true);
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
    expect(playStadiumHornFanfareSound('six', throwWin)).toBe(false);
    expect(playMilestoneRoarSound(100, throwWin)).toBe(false);
    expect(playTensionPulseSound(0.7, throwWin)).toBe(false);
    expect(playNearMissGaspSound(throwWin)).toBe(false);
    expect(playPracticeCueSound(throwWin)).toBe(false);
    expect(playPracticeSuccessSound(0, throwWin)).toBe(false);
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

  it('plays a soft dead-bat tap for defensive blocks and stays silent for Leave', () => {
    const { win, oscCalls, noiseCalls } = createMockCricketAudioWin();
    setSoundMuted(false, win);
    expect(playWillowHitSound({ timingGrade: 'good', shotName: 'Leave' }, win)).toBe(false);
    expect(playWillowHitSound({ timingGrade: 'perfect', shotName: 'Left Alone' }, win)).toBe(false);
    expect(playWillowHitSound({ timingGrade: 'good', shotName: 'Forward Defense' }, win)).toBe(true);
    expect(playWillowHitSound({ timingGrade: 'good', shotName: 'Backward Defense' }, win)).toBe(true);
    expect(oscCalls.length).toBeGreaterThanOrEqual(2);
    expect(noiseCalls.length).toBeGreaterThanOrEqual(2);
  });

  it('plays subtle LED fanfare pulse, wicket crowd roar, and all 6 bowler celebration stings with mute/error safety', () => {
    expect(playLedFanfarePulseSound('six', null)).toBe(false);
    expect(playWicketCrowdRoarSound(null)).toBe(false);
    expect(playBowlerCelebrationStingSound('roar', null)).toBe(false);
    expect(playLedFanfarePulseSound()).toBe(false);
    expect(playWicketCrowdRoarSound()).toBe(false);
    expect(playBowlerCelebrationStingSound()).toBe(false);

    const { win, oscCalls, noiseCalls } = createMockCricketAudioWin({ state: 'running' });
    setSoundMuted(true, win);
    expect(playLedFanfarePulseSound('four', win)).toBe(false);
    expect(playWicketCrowdRoarSound(win)).toBe(false);
    expect(playBowlerCelebrationStingSound('airplane', win)).toBe(false);

    setSoundMuted(false, win);
    for (const mood of ['four', 'six', 'milestone', 'wicket', 'celebrate', 'unknown', null]) {
      expect(playLedFanfarePulseSound(mood, win)).toBe(true);
    }
    expect(playWicketCrowdRoarSound(win)).toBe(true);

    for (const celeb of ['fist_pump', 'airplane', 'roar', 'shush', 'salute', 'finger_point', 'other', null]) {
      expect(playBowlerCelebrationStingSound(celeb, win)).toBe(true);
    }

    expect(playCricketEventAudio({ type: 'bowler_celebration', celebration: 'salute' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'bowler_celebration', bowlerCelebration: 'shush' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'led_pulse', mood: 'six' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'led_fanfare' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'hat_trick_ball' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'close_chase' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'wicket_bowled', bowlerCelebration: 'fist_pump' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'wicket_caught', bowlerCelebration: 'airplane' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'wicket_lbw', bowlerCelebration: 'roar' }, win)).toBe(true);

    expect(oscCalls.length).toBeGreaterThan(30);
    expect(noiseCalls.length).toBeGreaterThan(10);

    resetCricketAudioForTest();
    const { win: throwWin } = createMockCricketAudioWin({ throwOnCreateOsc: true });
    expect(playLedFanfarePulseSound('six', throwWin)).toBe(false);
    expect(playWicketCrowdRoarSound(throwWin)).toBe(false);
    expect(playBowlerCelebrationStingSound('roar', throwWin)).toBe(false);
  });

  it('distinguishes clean middle contact, crisp edge nick, mishit splice clunk, caught-behind/slip catches, and replay whoosh', () => {
    expect(playReplayWhooshSound(null)).toBe(false);
    expect(playReplayWhooshSound()).toBe(false);

    const { win, oscCalls, noiseCalls, vibrate } = createMockCricketAudioWin({ state: 'running' });
    setSoundMuted(true, win);
    expect(playReplayWhooshSound(win)).toBe(false);
    setSoundMuted(false, win);

    // Clean middle contact -> 'confirm' haptic
    resetHapticsForTest();
    expect(playWillowHitSound({ contactQuality: 'middle', timingGrade: 'perfect', shotName: 'Cover Drive' }, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.confirm);

    // Mishit / top-edge / very_early -> distinct hollow clunk + 'miss' haptic
    resetHapticsForTest();
    const oscBeforeMishit = oscCalls.length;
    expect(playWillowHitSound({ contactQuality: 'top_edge', timingGrade: 'very_early', shotName: 'Pull Shot' }, win)).toBe(true);
    expect(oscCalls.length - oscBeforeMishit).toBe(2);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.miss);

    // Crisp outside edge nick -> high-frequency nick + 'miss' haptic
    resetHapticsForTest();
    const oscBeforeEdge = oscCalls.length;
    expect(playWillowHitSound({ contactQuality: 'outside_edge', timingGrade: 'slightly_late' }, win)).toBe(true);
    expect(oscCalls.length - oscBeforeEdge).toBe(2);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.miss);

    // Defensive dead-bat tap via contactQuality or 'Defend'
    resetHapticsForTest();
    expect(playWillowHitSound({ contactQuality: 'defensive', shotName: 'Defend' }, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.tap);

    // Event dispatch for bat_mishit, wicket_caught_behind, wicket_slip_catch, replay_start, replay_whoosh
    expect(playCricketEventAudio({ type: 'bat_mishit', contactQuality: 'leading_edge' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'wicket_caught_behind', bowlerCelebration: 'roar' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'wicket_slip_catch' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'replay_start' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'replay_whoosh' }, win)).toBe(true);
    expect(noiseCalls.length).toBeGreaterThan(5);

    resetCricketAudioForTest();
    const { win: throwWin } = createMockCricketAudioWin({ throwOnCreateOsc: true });
    expect(playReplayWhooshSound(throwWin)).toBe(false);
  });

  it('synthesizes all 14 celebration stings, team celebration stadium roars, run-up anticipation swells, and return-throw events', () => {
    expect(playRunupAnticipationSound(0.7, null)).toBe(false);
    expect(playTeamCelebrationRoarSound({ celebration: 'chainsaw' }, null)).toBe(false);

    const { win, oscCalls, noiseCalls, vibrate } = createMockCricketAudioWin({ state: 'running' });
    setSoundMuted(true, win);
    expect(playRunupAnticipationSound(0.8, win)).toBe(false);
    expect(playTeamCelebrationRoarSound({ celebration: 'huddle_sky' }, win)).toBe(false);

    setSoundMuted(false, win);
    expect(playRunupAnticipationSound(0.75, win)).toBe(true);
    expect(playRunupAnticipationSound(undefined, win)).toBe(true);

    resetHapticsForTest();
    expect(playTeamCelebrationRoarSound({ celebration: 'huddle_sky', isCatch: true }, win)).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.confirm);
    expect(playTeamCelebrationRoarSound({ celebration: 'salute', isCatch: false, emitHaptic: false }, win)).toBe(true);
    expect(playTeamCelebrationRoarSound(undefined, win)).toBe(true);

    const all14Celebrations = [
      'fist_pump',
      'airplane',
      'roar',
      'shush',
      'salute',
      'finger_point',
      'chainsaw',
      'knee_slide',
      'sky_arms',
      'thigh_slap',
      'heart_hands',
      'bow_crowd',
      'star_jump',
      'huddle_sky',
    ];
    for (const style of all14Celebrations) {
      expect(playBowlerCelebrationStingSound(style, win)).toBe(true);
    }

    expect(playCricketEventAudio({ type: 'runup_anticipation', intensity: 0.8 }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'bowler_runup' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'team_celebration', celebration: 'chainsaw', isCatch: true }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'live_celebration', bowlerCelebration: 'star_jump' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'return_throw' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'return_to_keeper' }, win)).toBe(true);
    expect(playCricketEventAudio({ type: 'keeper_received' }, win)).toBe(true);

    expect(oscCalls.length).toBeGreaterThan(25);
    expect(noiseCalls.length).toBeGreaterThan(15);

    resetCricketAudioForTest();
    const { win: throwWin } = createMockCricketAudioWin({ throwOnCreateOsc: true });
    expect(playRunupAnticipationSound(0.7, throwWin)).toBe(false);
    expect(playTeamCelebrationRoarSound({ celebration: 'roar' }, throwWin)).toBe(false);
  });

  it('speaks broadcast commentary via speechSynthesis with English sports voice selection, speaker prosody, priority interruption, and mute/unsupported safety', () => {
    // 1. Safe no-op when speechSynthesis or SpeechSynthesisUtterance is unavailable
    expect(speakCricketCommentary('Clean cover drive for four.', {}, null)).toBe(false);
    expect(speakCricketCommentary('Clean cover drive for four.', {}, {})).toBe(false);
    expect(stopCricketCommentarySpeech(null)).toBe(false);
    expect(stopCricketCommentarySpeech({})).toBe(false);

    // 2. Natural English voice selector across GB / AU / IN / US locales
    expect(selectCricketCommentaryVoice([], 'storyteller')).toBeNull();
    expect(selectCricketCommentaryVoice([{ name: 'French', lang: 'fr-FR' }], 'storyteller')).toBeNull();

    const sampleVoices = [
      { name: 'Compact US', lang: 'en-US', localService: true, default: true },
      { name: 'Google UK English Male', lang: 'en-GB', localService: false, default: false },
      { name: 'Karen Natural', lang: 'en-AU', localService: true, default: false },
      { name: 'Rishi Neural', lang: 'en-IN', localService: false, default: false },
    ];
    expect(selectCricketCommentaryVoice(sampleVoices, 'storyteller')?.lang).toBe('en-GB');
    expect(selectCricketCommentaryVoice(sampleVoices, 'tactician')?.lang).toBe('en-IN');
    expect(selectCricketCommentaryVoice(sampleVoices, 'hype')?.lang).toBe('en-AU');

    // 3. Full mock speechSynthesis lifecycle
    const spokenUtterances = [];
    class MockUtterance {
      constructor(text) {
        this.text = text;
        this.rate = 1;
        this.pitch = 1;
        this.volume = 1;
        this.lang = '';
        this.voice = null;
      }
    }
    const synth = {
      speaking: false,
      pending: false,
      getVoices: vi.fn(() => sampleVoices),
      speak: vi.fn((u) => {
        synth.speaking = true;
        spokenUtterances.push(u);
      }),
      cancel: vi.fn(() => {
        synth.speaking = false;
        synth.pending = false;
      }),
    };
    const { win } = createMockCricketAudioWin();
    win.speechSynthesis = synth;
    win.SpeechSynthesisUtterance = MockUtterance;

    // Empty / whitespace text returns false cleanly
    expect(speakCricketCommentary('   ', { speaker: 'storyteller' }, win)).toBe(false);
    expect(synth.speak).not.toHaveBeenCalled();

    // Storyteller normal call
    expect(
      speakCricketCommentary(
        'Rohit Sharma leans into a silky Cover Drive!!',
        { speaker: 'storyteller', priority: 'normal' },
        win
      )
    ).toBe(true);
    expect(spokenUtterances).toHaveLength(1);
    expect(spokenUtterances[0].text).toBe('Rohit Sharma leans into a silky Cover Drive');
    expect(spokenUtterances[0].text).not.toContain('!');
    expect(spokenUtterances[0].rate).toBe(SPEAKER_VOICE_PROFILES.storyteller.rate);
    expect(spokenUtterances[0].pitch).toBe(SPEAKER_VOICE_PROFILES.storyteller.pitch);
    expect(spokenUtterances[0].voice?.lang).toBe('en-GB');

    // Low-priority filler skipped while actively speaking
    expect(
      speakCricketCommentary('Play continues quietly.', { speaker: 'tactician', priority: 'low' }, win)
    ).toBe(false);
    expect(spokenUtterances).toHaveLength(1);

    // High-priority event ('wicket' / 'six' / 'four') immediately cancels stale speech and speaks with energetic hype prosody
    expect(
      speakCricketCommentary(
        'Bumrah crashes through the gate and shatters the stumps.',
        { speaker: 'hype', priority: 'wicket' },
        win
      )
    ).toBe(true);
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    expect(spokenUtterances).toHaveLength(2);
    expect(spokenUtterances[1].rate).toBeGreaterThan(SPEAKER_VOICE_PROFILES.storyteller.rate);
    expect(spokenUtterances[1].pitch).toBeGreaterThan(SPEAKER_VOICE_PROFILES.tactician.pitch);
    expect(spokenUtterances[1].voice?.lang).toBe('en-AU');

    // Tactician call when queue is pending cancels stale pending queue and uses fallback lang when getVoices is empty
    synth.pending = true;
    synth.getVoices.mockReturnValueOnce([]);
    expect(
      speakCricketCommentary(
        'Zampa disguises the wrong-un cleanly.',
        { speaker: 'tactician', priority: 'normal', win }
      )
    ).toBe(true);
    expect(synth.cancel).toHaveBeenCalledTimes(2);
    expect(spokenUtterances[2].lang).toBe('en-IN');

    // Muted option or global mute immediately calls speechSynthesis.cancel() and returns false
    expect(
      speakCricketCommentary('Towering six over long-on.', { speaker: 'hype', priority: 'six', isMuted: true }, win)
    ).toBe(false);
    expect(synth.cancel).toHaveBeenCalledTimes(3);

    setSoundMuted(true, win);
    expect(
      speakCricketCommentary('Four through extra cover.', { speaker: 'hype', priority: 'four' }, win)
    ).toBe(false);
    expect(synth.cancel).toHaveBeenCalledTimes(4);
    setSoundMuted(false, win);

    // Explicit stopCricketCommentarySpeech cancels cleanly and catches synth exceptions safely
    expect(stopCricketCommentarySpeech(win)).toBe(true);
    expect(synth.cancel).toHaveBeenCalledTimes(5);

    synth.speak.mockImplementationOnce(() => {
      throw new Error('synth speak failed');
    });
    expect(speakCricketCommentary('Test failure guard.', { speaker: 'storyteller' }, win)).toBe(false);

    synth.cancel.mockImplementationOnce(() => {
      throw new Error('synth cancel failed');
    });
    expect(stopCricketCommentarySpeech(win)).toBe(false);
  });
});
