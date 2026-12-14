import { isSoundMuted } from './sound.js';

export const MUSIC_MUTE_STORAGE_KEY = 'study_break_music_muted';
export const AUDIO_CHANGE_EVENT = 'sb-audio-change';

const MOOD_PRESETS = Object.freeze({
  chill: Object.freeze({ filterFreq: 720, bpm: 72 }),
  focus: Object.freeze({ filterFreq: 580, bpm: 66 }),
  arcade: Object.freeze({ filterFreq: 860, bpm: 82 }),
});

// Warm Fmaj9 -> Em7 -> Dm9 -> Cmaj9 Rhodes-style voicings
const CHORD_PROGRESSION = Object.freeze([
  Object.freeze({ bass: 87.31, notes: [174.61, 220.0, 261.63, 329.63, 392.0] }),
  Object.freeze({ bass: 82.41, notes: [164.81, 196.0, 246.94, 293.66, 392.0] }),
  Object.freeze({ bass: 73.42, notes: [146.83, 174.61, 220.0, 261.63, 329.63] }),
  Object.freeze({ bass: 65.41, notes: [130.81, 164.81, 196.0, 246.94, 293.66] }),
]);

const PENTATONIC_CHIMES = [523.25, 587.33, 659.25, 783.99, 880.0];

const engine = {
  ctx: null,
  masterGain: null,
  filterNode: null,
  timerId: null,
  stepIndex: 0,
  playing: false,
  wanted: false,
  pausedByHidden: false,
  pausedByAd: false,
  mood: 'chill',
  win: null,
  listenersAttached: false,
  onAudioChange: null,
  onVisibilityChange: null,
  onAdPause: null,
  onAdResume: null,
};

function resolveWin(explicitWin) {
  if (explicitWin !== undefined) return explicitWin;
  return typeof window !== 'undefined' ? window : null;
}

function getOrCreateAudioContext(win) {
  if (!win) return null;
  if (engine.ctx) return engine.ctx;
  const Ctx = win.AudioContext || win.webkitAudioContext;
  if (typeof Ctx !== 'function') return null;
  try {
    engine.ctx = new Ctx();
    return engine.ctx;
  } catch {
    return null;
  }
}

export function isMusicMuted(win = typeof window !== 'undefined' ? window : null) {
  try {
    return win?.localStorage?.getItem(MUSIC_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMusicMuted(muted, win = typeof window !== 'undefined' ? window : null) {
  const next = Boolean(muted);
  try {
    if (next) {
      win?.localStorage?.setItem(MUSIC_MUTE_STORAGE_KEY, '1');
    } else {
      win?.localStorage?.removeItem(MUSIC_MUTE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }

  try {
    const CustomEvt = win?.CustomEvent || (typeof CustomEvent === 'function' ? CustomEvent : null);
    if (win && typeof win.dispatchEvent === 'function' && typeof CustomEvt === 'function') {
      win.dispatchEvent(new CustomEvt(AUDIO_CHANGE_EVENT, { detail: { musicMuted: next } }));
    }
  } catch {
    // Ignore dispatch errors
  }
  return next;
}

export function toggleMusicMuted(win = typeof window !== 'undefined' ? window : null) {
  return setMusicMuted(!isMusicMuted(win), win);
}

export function isMusicPlaying() {
  return engine.playing;
}

export function getMusicState() {
  const win = engine.win || (typeof window !== 'undefined' ? window : null);
  return {
    playing: engine.playing,
    wanted: engine.wanted,
    paused: engine.wanted && !engine.playing,
    mood: engine.mood,
    muted: isMusicMuted(win),
    soundMuted: isSoundMuted(win),
  };
}

function scheduleChordStep(ctx, destination, preset, stepIdx) {
  const chord = CHORD_PROGRESSION[stepIdx % CHORD_PROGRESSION.length];
  const beatSec = 60 / preset.bpm;
  const barSec = beatSec * 4;
  const now = ctx.currentTime || 0;

  // Soft sub-bass root
  try {
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(chord.bass, now);
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.linearRampToValueAtTime?.(0.055, now + 0.14);
    bassGain.gain.linearRampToValueAtTime?.(0.0001, now + barSec * 0.94);
    bassOsc.connect(bassGain);
    bassGain.connect(destination);
    bassOsc.start(now);
    bassOsc.stop(now + barSec);
  } catch {
    // Ignore Web Audio node errors
  }

  // Warm detuned Rhodes pad voices
  chord.notes.forEach((freq, idx) => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      const detuneFactor = idx % 2 === 0 ? 1.0018 : 0.9982;
      osc.frequency.setValueAtTime(freq * detuneFactor, now + idx * 0.03);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.03);
      gain.gain.linearRampToValueAtTime?.(0.022, now + idx * 0.03 + 0.18);
      gain.gain.linearRampToValueAtTime?.(0.0001, now + barSec * 0.92);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now + idx * 0.03);
      osc.stop(now + barSec);
    } catch {
      // Ignore Web Audio node errors
    }
  });

  // Subtle occasional pentatonic overtone chime
  if (stepIdx % 2 === 1) {
    try {
      const chimeFreq = PENTATONIC_CHIMES[stepIdx % PENTATONIC_CHIMES.length];
      const chimeStart = now + beatSec * 2;
      const chimeOsc = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chimeOsc.type = 'sine';
      chimeOsc.frequency.setValueAtTime(chimeFreq, chimeStart);
      chimeGain.gain.setValueAtTime(0.0001, chimeStart);
      chimeGain.gain.linearRampToValueAtTime?.(0.025, chimeStart + 0.06);
      chimeGain.gain.linearRampToValueAtTime?.(0.0001, chimeStart + beatSec * 1.6);
      chimeOsc.connect(chimeGain);
      chimeGain.connect(destination);
      chimeOsc.start(chimeStart);
      chimeOsc.stop(chimeStart + beatSec * 1.7);
    } catch {
      // Ignore Web Audio node errors
    }
  }
}

function teardownAudioPlayback() {
  if (engine.timerId !== null) {
    const clear = engine.win?.clearInterval || clearInterval;
    clear(engine.timerId);
    engine.timerId = null;
  }

  if (engine.masterGain && engine.ctx) {
    try {
      const now = engine.ctx.currentTime || 0;
      engine.masterGain.gain.cancelScheduledValues?.(now);
      engine.masterGain.gain.linearRampToValueAtTime?.(0.0001, now + 0.35);
    } catch {
      // Ignore fade-out errors
    }
  }

  engine.playing = false;
}

function startPlaybackIfPermitted() {
  const win = engine.win;
  if (!engine.wanted || !win) {
    teardownAudioPlayback();
    return false;
  }
  if (engine.pausedByHidden || engine.pausedByAd || isMusicMuted(win) || isSoundMuted(win)) {
    teardownAudioPlayback();
    return false;
  }

  const ctx = getOrCreateAudioContext(win);
  if (!ctx) {
    engine.playing = false;
    return false;
  }

  try {
    if (ctx.state === 'suspended') {
      ctx.resume?.().catch?.(() => {});
    }

    const preset = MOOD_PRESETS[engine.mood] || MOOD_PRESETS.chill;

    if (!engine.masterGain) {
      engine.masterGain = ctx.createGain();
      if (typeof ctx.createBiquadFilter === 'function') {
        engine.filterNode = ctx.createBiquadFilter();
        engine.filterNode.type = 'lowpass';
        engine.filterNode.frequency.setValueAtTime?.(preset.filterFreq, ctx.currentTime || 0);
        engine.masterGain.connect(engine.filterNode);
        engine.filterNode.connect(ctx.destination);
      } else {
        engine.masterGain.connect(ctx.destination);
      }
    } else if (engine.filterNode?.frequency?.setValueAtTime) {
      engine.filterNode.frequency.setValueAtTime(preset.filterFreq, ctx.currentTime || 0);
    }

    const now = ctx.currentTime || 0;
    engine.masterGain.gain.cancelScheduledValues?.(now);
    engine.masterGain.gain.setValueAtTime?.(0.0001, now);
    engine.masterGain.gain.linearRampToValueAtTime?.(1, now + 0.5);

    if (engine.timerId !== null) {
      const clear = win.clearInterval || clearInterval;
      clear(engine.timerId);
      engine.timerId = null;
    }

    const targetDest = engine.masterGain;
    scheduleChordStep(ctx, targetDest, preset, engine.stepIndex);
    engine.stepIndex += 1;

    const barMs = Math.round((60 / preset.bpm) * 4 * 1000);
    const setInt = win.setInterval || setInterval;
    engine.timerId = setInt(() => {
      if (!engine.playing) return;
      scheduleChordStep(ctx, targetDest, preset, engine.stepIndex);
      engine.stepIndex += 1;
    }, barMs);

    engine.playing = true;
    return true;
  } catch {
    engine.playing = false;
    return false;
  }
}

function detachListeners() {
  if (!engine.listenersAttached) return;
  const win = engine.win;
  const doc = win?.document || (typeof document !== 'undefined' ? document : null);
  if (win && typeof win.removeEventListener === 'function') {
    if (engine.onAudioChange) win.removeEventListener(AUDIO_CHANGE_EVENT, engine.onAudioChange);
    if (engine.onAdPause) win.removeEventListener('ct-ad-pause', engine.onAdPause);
    if (engine.onAdResume) win.removeEventListener('ct-ad-resume', engine.onAdResume);
  }
  if (doc && typeof doc.removeEventListener === 'function' && engine.onVisibilityChange) {
    doc.removeEventListener('visibilitychange', engine.onVisibilityChange);
  }
  engine.listenersAttached = false;
  engine.onAudioChange = null;
  engine.onVisibilityChange = null;
  engine.onAdPause = null;
  engine.onAdResume = null;
}

function attachListeners(win) {
  if (engine.listenersAttached || !win) return;
  const doc = win.document || (typeof document !== 'undefined' ? document : null);

  engine.onAudioChange = () => {
    if (!engine.wanted) return;
    startPlaybackIfPermitted();
  };
  engine.onVisibilityChange = () => {
    engine.pausedByHidden = Boolean(doc?.hidden);
    if (engine.pausedByHidden) {
      teardownAudioPlayback();
    } else if (engine.wanted) {
      startPlaybackIfPermitted();
    }
  };
  engine.onAdPause = () => {
    engine.pausedByAd = true;
    teardownAudioPlayback();
  };
  engine.onAdResume = () => {
    engine.pausedByAd = false;
    if (engine.wanted) {
      startPlaybackIfPermitted();
    }
  };

  if (typeof win.addEventListener === 'function') {
    win.addEventListener(AUDIO_CHANGE_EVENT, engine.onAudioChange);
    win.addEventListener('ct-ad-pause', engine.onAdPause);
    win.addEventListener('ct-ad-resume', engine.onAdResume);
  }
  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('visibilitychange', engine.onVisibilityChange);
  }
  engine.listenersAttached = true;
}

export function startGameplayMusic({ mood = 'chill', win } = {}) {
  const resolvedWin = resolveWin(win);
  const nextMood = Object.hasOwn(MOOD_PRESETS, mood) ? mood : 'chill';
  if (engine.win && engine.win !== resolvedWin) {
    detachListeners();
    engine.ctx = null;
    engine.masterGain = null;
    engine.filterNode = null;
  }
  engine.win = resolvedWin;
  engine.mood = nextMood;
  engine.wanted = true;
  engine.pausedByHidden = Boolean(resolvedWin?.document?.hidden);

  if (resolvedWin) {
    attachListeners(resolvedWin);
  }

  return startPlaybackIfPermitted();
}

export function stopGameplayMusic() {
  engine.wanted = false;
  engine.pausedByAd = false;
  teardownAudioPlayback();
  detachListeners();
}

export function resetMusicEngineForTest() {
  stopGameplayMusic();
  engine.ctx = null;
  engine.masterGain = null;
  engine.filterNode = null;
  engine.stepIndex = 0;
  engine.pausedByHidden = false;
  engine.pausedByAd = false;
  engine.mood = 'chill';
  engine.win = null;
}
