const MUTE_STORAGE_KEY = 'color_tile_sound_muted';

let audioCtx = null;

function getAudioContext(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return null;
  if (audioCtx) return audioCtx;
  const Ctx = win.AudioContext || win.webkitAudioContext;
  if (typeof Ctx !== 'function') return null;
  try {
    audioCtx = new Ctx();
    return audioCtx;
  } catch {
    return null;
  }
}

export function isSoundMuted(win = typeof window !== 'undefined' ? window : null) {
  try {
    return win?.localStorage?.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted, win = typeof window !== 'undefined' ? window : null) {
  try {
    if (muted) {
      win?.localStorage?.setItem(MUTE_STORAGE_KEY, '1');
    } else {
      win?.localStorage?.removeItem(MUTE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  return Boolean(muted);
}

function playTone({ freq = 440, duration = 0.08, type = 'sine', gain = 0.08, delay = 0 } = {}, win) {
  if (isSoundMuted(win)) return false;
  const ctx = getAudioContext(win);
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      ctx.resume?.().catch(() => {});
    }
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
    return true;
  } catch {
    return false;
  }
}

export function playClickSound(win = typeof window !== 'undefined' ? window : null) {
  return playTone({ freq: 520, duration: 0.045, type: 'triangle', gain: 0.05 }, win);
}

export function playWinSound(streak = 1, win = typeof window !== 'undefined' ? window : null) {
  const boost = Math.min(streak, 6) * 18;
  const a = playTone({ freq: 523.25 + boost, duration: 0.11, type: 'sine', gain: 0.08, delay: 0 }, win);
  playTone({ freq: 659.25 + boost, duration: 0.12, type: 'sine', gain: 0.08, delay: 0.06 }, win);
  playTone({ freq: 783.99 + boost, duration: 0.18, type: 'triangle', gain: 0.07, delay: 0.12 }, win);
  return a;
}

export function playMissSound(win = typeof window !== 'undefined' ? window : null) {
  const a = playTone({ freq: 240, duration: 0.11, type: 'sawtooth', gain: 0.045, delay: 0 }, win);
  playTone({ freq: 185, duration: 0.15, type: 'sine', gain: 0.06, delay: 0.07 }, win);
  return a;
}

export function playHintSound(win = typeof window !== 'undefined' ? window : null) {
  return playTone({ freq: 698.46, duration: 0.1, type: 'sine', gain: 0.06 }, win);
}

export function resetAudioContextForTest() {
  audioCtx = null;
}
