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

function playTone({ freq = 440, endFreq = null, duration = 0.08, type = 'sine', gain = 0.08, delay = 0 } = {}, win) {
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
    if (typeof endFreq === 'number' && typeof osc.frequency.exponentialRampToValueAtTime === 'function') {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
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

/**
 * Crisp 2-layer mechanical switch sound + subtle 10ms haptic pulse on tile selection.
 */
export function playTilePressSound(tileIndex = 0, win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const idx = Math.max(0, Math.min(5, Number(tileIndex) || 0));
  const played = playTone(
    { freq: 210 + idx * 10, endFreq: 92, duration: 0.055, type: 'sine', gain: 0.085, delay: 0 },
    win
  );
  playTone(
    { freq: 920 + idx * 48, endFreq: 420, duration: 0.032, type: 'triangle', gain: 0.06, delay: 0.004 },
    win
  );
  try {
    win?.navigator?.vibrate?.(10);
  } catch {
    // Ignore vibration errors
  }
  return played;
}

/**
 * Sparkling 4-note major arpeggio (+ octave sparkle chime at streak >= 3).
 */
export function playWinSound(streak = 1, win = typeof window !== 'undefined' ? window : null) {
  const boost = Math.min(streak, 6) * 16;
  const a = playTone({ freq: 523.25 + boost, duration: 0.1, type: 'sine', gain: 0.08, delay: 0 }, win);
  playTone({ freq: 659.25 + boost, duration: 0.1, type: 'sine', gain: 0.08, delay: 0.055 }, win);
  playTone({ freq: 783.99 + boost, duration: 0.11, type: 'triangle', gain: 0.075, delay: 0.11 }, win);
  playTone({ freq: 1046.5 + boost, duration: 0.2, type: 'sine', gain: 0.085, delay: 0.165 }, win);
  if (streak >= 3) {
    playTone({ freq: 1318.5 + boost, duration: 0.22, type: 'triangle', gain: 0.065, delay: 0.22 }, win);
  }
  return a;
}

/**
 * Non-fatal miss thud (remaining attempt available).
 */
export function playMissSound(win = typeof window !== 'undefined' ? window : null) {
  const a = playTone({ freq: 240, duration: 0.1, type: 'sawtooth', gain: 0.045, delay: 0 }, win);
  playTone({ freq: 185, duration: 0.13, type: 'sine', gain: 0.055, delay: 0.06 }, win);
  return a;
}

/**
 * Descending 3-note power-down glide (260Hz -> 196Hz -> 130.8Hz) on round loss.
 */
export function playLossSound(win = typeof window !== 'undefined' ? window : null) {
  const a = playTone({ freq: 260, endFreq: 210, duration: 0.12, type: 'triangle', gain: 0.07, delay: 0 }, win);
  playTone({ freq: 196, endFreq: 165, duration: 0.14, type: 'triangle', gain: 0.065, delay: 0.1 }, win);
  playTone({ freq: 130.8, endFreq: 98, duration: 0.24, type: 'sine', gain: 0.075, delay: 0.2 }, win);
  return a;
}

export function playHintSound(win = typeof window !== 'undefined' ? window : null) {
  return playTone({ freq: 698.46, duration: 0.1, type: 'sine', gain: 0.06 }, win);
}

export function resetAudioContextForTest() {
  audioCtx = null;
}
