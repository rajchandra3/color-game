const MUTE_STORAGE_KEY = 'color_tile_sound_muted';

export const HAPTIC_COOLDOWN_MS = 45;
export const HAPTIC_PATTERNS = Object.freeze({
  tap: 10,
  confirm: 14,
  miss: 18,
  perfect: [10, 35, 16],
  loss: [22, 45, 28],
});

const HAPTIC_PRIORITY = Object.freeze({
  tap: 1,
  confirm: 2,
  miss: 2,
  perfect: 3,
  loss: 3,
});

let audioCtx = null;
let lastHapticAt = 0;
let lastHapticPriority = 0;

export function triggerHaptic(
  preset = 'tap',
  win = typeof window !== 'undefined' ? window : null,
  { force = false, now = Date.now() } = {}
) {
  if (!win || isSoundMuted(win)) return false;
  const vibrateFn = win?.navigator?.vibrate;
  if (typeof vibrateFn !== 'function') return false;

  const key = Object.prototype.hasOwnProperty.call(HAPTIC_PATTERNS, preset) ? preset : 'tap';
  const pattern = HAPTIC_PATTERNS[key];
  const priority = HAPTIC_PRIORITY[key] || 1;

  if (!force && lastHapticAt > 0 && now - lastHapticAt < HAPTIC_COOLDOWN_MS && priority <= lastHapticPriority) {
    return false;
  }

  try {
    vibrateFn.call(win.navigator, pattern);
    lastHapticAt = now;
    lastHapticPriority = priority;
    return true;
  } catch {
    return false;
  }
}

export function resetHapticsForTest() {
  lastHapticAt = 0;
  lastHapticPriority = 0;
}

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
  const next = Boolean(muted);
  try {
    if (next) {
      win?.localStorage?.setItem(MUTE_STORAGE_KEY, '1');
    } else {
      win?.localStorage?.removeItem(MUTE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  try {
    const CustomEvt = win?.CustomEvent || (typeof CustomEvent === 'function' ? CustomEvent : null);
    if (win && typeof win.dispatchEvent === 'function' && typeof CustomEvt === 'function') {
      win.dispatchEvent(new CustomEvt('sb-audio-change', { detail: { soundMuted: next } }));
    }
  } catch {
    // Ignore dispatch errors
  }
  return next;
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
  triggerHaptic('tap', win);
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
  triggerHaptic('perfect', win);
  return a;
}

/**
 * Non-fatal miss thud (remaining attempt available).
 */
export function playMissSound(win = typeof window !== 'undefined' ? window : null) {
  const a = playTone({ freq: 240, duration: 0.1, type: 'sawtooth', gain: 0.045, delay: 0 }, win);
  playTone({ freq: 185, duration: 0.13, type: 'sine', gain: 0.055, delay: 0.06 }, win);
  triggerHaptic('miss', win);
  return a;
}

/**
 * Descending 3-note power-down glide (260Hz -> 196Hz -> 130.8Hz) on round loss.
 */
export function playLossSound(win = typeof window !== 'undefined' ? window : null) {
  const a = playTone({ freq: 260, endFreq: 210, duration: 0.12, type: 'triangle', gain: 0.07, delay: 0 }, win);
  playTone({ freq: 196, endFreq: 165, duration: 0.14, type: 'triangle', gain: 0.065, delay: 0.1 }, win);
  playTone({ freq: 130.8, endFreq: 98, duration: 0.24, type: 'sine', gain: 0.075, delay: 0.2 }, win);
  triggerHaptic('loss', win);
  return a;
}

export function playHintSound(win = typeof window !== 'undefined' ? window : null) {
  return playTone({ freq: 698.46, duration: 0.1, type: 'sine', gain: 0.06 }, win);
}

const PENTATONIC_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

/**
 * Warm C-major pentatonic synth pad note for Memory Pulse (0..8).
 */
export function playNoteSound(padIndex = 0, win = typeof window !== 'undefined' ? window : null) {
  const rawIdx = Math.floor(Number(padIndex) || 0);
  const idx = ((rawIdx % PENTATONIC_NOTES.length) + PENTATONIC_NOTES.length) % PENTATONIC_NOTES.length;
  const freq = PENTATONIC_NOTES[idx];
  const played = playTone({ freq, duration: 0.22, type: 'sine', gain: 0.075, delay: 0 }, win);
  playTone({ freq: freq * 2, duration: 0.12, type: 'triangle', gain: 0.025, delay: 0.01 }, win);
  return played;
}

/**
 * Soft ceramic slide or tier-scaled harmonic merge chime for 2048 Chill.
 */
export function playSlideSound(
  merged = false,
  tier = 1,
  win = typeof window !== 'undefined' ? window : null
) {
  if (!merged) {
    return playTone({ freq: 240, endFreq: 175, duration: 0.045, type: 'sine', gain: 0.045 }, win);
  }
  const safeTier = Math.max(1, Math.min(11, Number(tier) || 1));
  const baseFreq = 329.63 * Math.pow(1.06, safeTier - 1);
  const played = playTone({ freq: baseFreq, duration: 0.12, type: 'sine', gain: 0.07, delay: 0 }, win);
  playTone({ freq: baseFreq * 1.5, duration: 0.14, type: 'triangle', gain: 0.05, delay: 0.04 }, win);
  triggerHaptic(safeTier >= 7 ? 'perfect' : 'tap', win);
  return played;
}

/**
 * Tactile paper card flip tick or rising harmonic match chime for Tile Match.
 */
export function playCardFlipSound(
  matched = false,
  combo = 1,
  win = typeof window !== 'undefined' ? window : null
) {
  if (!matched) {
    return playTone({ freq: 420, endFreq: 610, duration: 0.036, type: 'triangle', gain: 0.045 }, win);
  }
  const boost = Math.min(Math.max(1, Number(combo) || 1), 8) * 32;
  const played = playTone({ freq: 523.25 + boost, duration: 0.11, type: 'sine', gain: 0.07, delay: 0 }, win);
  playTone({ freq: 659.25 + boost, duration: 0.14, type: 'triangle', gain: 0.06, delay: 0.045 }, win);
  triggerHaptic('confirm', win);
  return played;
}

/**
 * Reaction / Pulse Ring feedback tone ('perfect' | 'good' | 'miss').
 */
export function playPulseHitSound(
  quality = 'good',
  streak = 1,
  win = typeof window !== 'undefined' ? window : null
) {
  const safeStreak = Math.min(Math.max(0, Number(streak) || 0), 8);
  if (quality === 'miss') {
    const played = playTone({ freq: 196, endFreq: 130.8, duration: 0.15, type: 'sawtooth', gain: 0.045 }, win);
    triggerHaptic('miss', win);
    return played;
  }
  if (quality === 'perfect') {
    const base = 783.99 + safeStreak * 18;
    const played = playTone({ freq: base, duration: 0.12, type: 'sine', gain: 0.075, delay: 0 }, win);
    playTone({ freq: base * 1.334, duration: 0.15, type: 'triangle', gain: 0.055, delay: 0.035 }, win);
    triggerHaptic('perfect', win);
    return played;
  }
  const played = playTone({ freq: 523.25 + safeStreak * 14, duration: 0.085, type: 'sine', gain: 0.065 }, win);
  triggerHaptic('tap', win);
  return played;
}

/**
 * Cascading ascending line-clear chime for Block Fit.
 */
export function playLineClearSound(
  lines = 1,
  combo = 1,
  win = typeof window !== 'undefined' ? window : null
) {
  const safeLines = Math.max(1, Math.min(4, Math.floor(Number(lines) || 1)));
  const boost = Math.min(Math.max(1, Number(combo) || 1) - 1, 5) * 28;
  const notes = [392.0, 493.88, 587.33, 783.99];
  let played = false;
  for (let i = 0; i < safeLines; i += 1) {
    const ok = playTone(
      {
        freq: notes[i] + boost,
        duration: 0.14,
        type: i % 2 === 0 ? 'sine' : 'triangle',
        gain: 0.07,
        delay: i * 0.045,
      },
      win
    );
    if (i === 0) played = ok;
  }
  triggerHaptic(safeLines >= 2 ? 'perfect' : 'confirm', win);
  return played;
}

/**
 * Crisp mechanical keystroke tick for Word Sprint.
 */
export function playKeyTapSound(win = typeof window !== 'undefined' ? window : null) {
  return playTone({ freq: 580, endFreq: 340, duration: 0.032, type: 'triangle', gain: 0.04 }, win);
}

/**
 * Juicy apple / bonus fruit sound for Snake Zen.
 */
export function playEatFruitSound(
  bonus = false,
  streak = 1,
  win = typeof window !== 'undefined' ? window : null
) {
  const lift = Math.min(Math.max(0, Number(streak) || 0), 8) * 16;
  if (bonus) {
    const ok = playTone({ freq: 587.33 + lift, duration: 0.1, type: 'sine', gain: 0.075, delay: 0 }, win);
    playTone({ freq: 880 + lift, duration: 0.11, type: 'triangle', gain: 0.065, delay: 0.045 }, win);
    playTone({ freq: 1174.66 + lift, duration: 0.16, type: 'sine', gain: 0.06, delay: 0.09 }, win);
    triggerHaptic('perfect', win);
    return ok;
  }
  const ok = playTone({ freq: 440 + lift, duration: 0.08, type: 'sine', gain: 0.065, delay: 0 }, win);
  playTone({ freq: 659.25 + lift, duration: 0.1, type: 'triangle', gain: 0.055, delay: 0.035 }, win);
  triggerHaptic('tap', win);
  return ok;
}

const COMBO_SCALE_NOTES = [
  329.63, 369.99, 415.3, 440.0, 493.88, 554.37,
  622.25, 659.25, 739.99, 830.61, 880.0, 987.77,
];

/**
 * Rising musical pitch per combo step (#3 Combo Meter).
 */
export function playComboStepSound(step = 1, win = typeof window !== 'undefined' ? window : null) {
  const safeStep = Math.max(1, Math.min(COMBO_SCALE_NOTES.length, Math.floor(Number(step) || 1)));
  const freq = COMBO_SCALE_NOTES[safeStep - 1];
  const played = playTone({ freq, duration: 0.09, type: 'triangle', gain: 0.065, delay: 0 }, win);
  playTone({ freq: freq * 1.5, duration: 0.075, type: 'sine', gain: 0.035, delay: 0.025 }, win);
  triggerHaptic(safeStep >= 4 ? 'confirm' : 'tap', win);
  return played;
}

/**
 * Crisp bell-flash harmonic cue for ~100ms Perfect Timing (#4 Perfect Timing).
 */
export function playPerfectTimingSound(win = typeof window !== 'undefined' ? window : null) {
  const played = playTone({ freq: 880, duration: 0.11, type: 'sine', gain: 0.08, delay: 0 }, win);
  playTone({ freq: 1318.51, duration: 0.15, type: 'triangle', gain: 0.06, delay: 0.03 }, win);
  triggerHaptic('perfect', win);
  return played;
}

/**
 * Warm lock-in chime when manually banking an unbanked Press Your Luck pot (#2).
 */
export function playBankPotSound(win = typeof window !== 'undefined' ? window : null) {
  const played = playTone({ freq: 523.25, duration: 0.09, type: 'sine', gain: 0.075, delay: 0 }, win);
  playTone({ freq: 659.25, duration: 0.1, type: 'triangle', gain: 0.065, delay: 0.05 }, win);
  playTone({ freq: 1046.5, duration: 0.16, type: 'sine', gain: 0.07, delay: 0.1 }, win);
  triggerHaptic('confirm', win);
  return played;
}

/**
 * Dramatic rising triad for Power Spike activation (#10 Power Spike).
 */
export function playPowerSpikeSound(win = typeof window !== 'undefined' ? window : null) {
  const played = playTone({ freq: 392.0, endFreq: 523.25, duration: 0.12, type: 'triangle', gain: 0.075, delay: 0 }, win);
  playTone({ freq: 523.25, endFreq: 783.99, duration: 0.14, type: 'sine', gain: 0.08, delay: 0.07 }, win);
  playTone({ freq: 783.99, endFreq: 1174.66, duration: 0.2, type: 'triangle', gain: 0.075, delay: 0.14 }, win);
  triggerHaptic('perfect', win);
  return played;
}

/**
 * Celebratory 5-note golden fanfare for rare Jackpot surprise reward (#15).
 */
export function playJackpotSound(win = typeof window !== 'undefined' ? window : null) {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  let played = false;
  notes.forEach((freq, i) => {
    const ok = playTone(
      {
        freq,
        duration: i === notes.length - 1 ? 0.26 : 0.11,
        type: i % 2 === 0 ? 'sine' : 'triangle',
        gain: 0.08,
        delay: i * 0.055,
      },
      win
    );
    if (i === 0) played = ok;
  });
  triggerHaptic('perfect', win);
  return played;
}

/**
 * Distinct 2-pulse alert ping for 0.6s Telegraphed Danger wind-up (#9).
 */
export function playTelegraphWarningSound(win = typeof window !== 'undefined' ? window : null) {
  const played = playTone({ freq: 620, endFreq: 740, duration: 0.065, type: 'sawtooth', gain: 0.04, delay: 0 }, win);
  playTone({ freq: 740, endFreq: 880, duration: 0.075, type: 'triangle', gain: 0.045, delay: 0.09 }, win);
  return played;
}

export function resetAudioContextForTest() {
  audioCtx = null;
  resetHapticsForTest();
}
