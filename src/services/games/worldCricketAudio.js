import { isSoundMuted, triggerHaptic } from '../sound.js';

let cricketAudioCtx = null;
let cachedWhiteBuffer = null;
let cachedPinkBuffer = null;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function getCricketAudioContext(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return null;
  if (cricketAudioCtx) return cricketAudioCtx;
  const Ctx = win.AudioContext || win.webkitAudioContext;
  if (typeof Ctx !== 'function') return null;
  try {
    cricketAudioCtx = new Ctx();
    return cricketAudioCtx;
  } catch {
    return null;
  }
}

function wakeContext(ctx) {
  if (ctx.state === 'suspended') {
    ctx.resume?.().catch(() => {});
  }
}

function getNoiseBuffer(ctx, kind = 'white') {
  if (kind === 'pink' && cachedPinkBuffer) return cachedPinkBuffer;
  if (kind === 'white' && cachedWhiteBuffer) return cachedWhiteBuffer;
  if (typeof ctx.createBuffer !== 'function') return null;

  const sampleRate = Number(ctx.sampleRate) || 44100;
  const length = Math.max(1024, Math.floor(sampleRate * 1.5));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer?.getChannelData?.(0);
  if (!data) return null;

  if (kind === 'pink') {
    // Paul Kellet pink-noise approximation for warm organic stadium crowd roar
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = clamp((b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11, -1, 1);
      b6 = white * 0.115926;
    }
    cachedPinkBuffer = buffer;
    return cachedPinkBuffer;
  }

  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedWhiteBuffer = buffer;
  return cachedWhiteBuffer;
}

function scheduleTone(
  ctx,
  {
    freq = 320,
    endFreq = null,
    duration = 0.08,
    type = 'sine',
    gain = 0.08,
    delay = 0,
    attack = 0.006,
  } = {}
) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(30, freq), now);
  if (typeof endFreq === 'number' && typeof osc.frequency.exponentialRampToValueAtTime === 'function') {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
  }
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + Math.min(attack, duration * 0.45));
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function scheduleFilteredNoise(
  ctx,
  {
    kind = 'white',
    filterType = 'bandpass',
    freq = 900,
    endFreq = null,
    q = 1.2,
    duration = 0.12,
    attack = 0.015,
    peakGain = 0.08,
    delay = 0,
  } = {}
) {
  if (typeof ctx.createBufferSource !== 'function' || typeof ctx.createBiquadFilter !== 'function') {
    return false;
  }
  const buffer = getNoiseBuffer(ctx, kind);
  if (!buffer) return false;

  const now = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(Math.max(60, freq), now);
  if (typeof endFreq === 'number' && typeof filter.frequency.exponentialRampToValueAtTime === 'function') {
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + duration);
  }
  if (filter.Q && typeof filter.Q.setValueAtTime === 'function') {
    filter.Q.setValueAtTime(q, now);
  }

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), now + Math.min(attack, duration * 0.45));
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(g);
  g.connect(ctx.destination);
  src.start(now);
  src.stop(now + duration + 0.03);
  return true;
}

/**
 * Rolled-clay pitch turf impact thud + short grit transient.
 */
export function playPitchBounceSound(
  intensity = 0.75,
  win = typeof window !== 'undefined' ? window : null
) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  const level = clamp(Number(intensity) || 0.75, 0.2, 1.0);
  try {
    wakeContext(ctx);
    scheduleTone(ctx, {
      freq: 135 + level * 42,
      endFreq: 54,
      duration: 0.062,
      type: 'sine',
      gain: 0.055 + level * 0.055,
      attack: 0.004,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 680 + level * 260,
      endFreq: 340,
      q: 1.5,
      duration: 0.042,
      attack: 0.004,
      peakGain: 0.035 + level * 0.04,
    });
    if (level >= 0.35) {
      triggerHaptic('tap', win);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Physical English willow bat strike synthesizer:
 * - Sweet-spot / clean middle ('perfect' | 'good' | contactQuality 'middle'): deep woody knock + resonant willow body + crisp leather crack
 * - Defensive dead-bat tap ('Forward Defense' | 'Backward Defense' | 'Defensive Push' | 'Defend'): soft muffled block
 * - Mishit / splice / top-edge ('mishit' | 'top_edge' | 'leading_edge' | 'very_early' | 'very_late'): hollow off-center woody clunk + rattle
 * - Edge nick ('early' | 'late' | 'slightly_early' | 'slightly_late' | 'edge' | 'outside_edge' | 'inside_edge'): crisp high-pitched wooden nick
 * - Miss ('miss'): subtle bat swing whoosh + crowd gasp
 */
export function playWillowHitSound(
  { timingGrade = 'good', timingCategory = '', loft = false, shotName = '', contactQuality = '', contactType = '' } = {},
  win = typeof window !== 'undefined' ? window : null
) {
  if (isSoundMuted(win)) return false;
  if (shotName === 'Leave' || shotName === 'Left Alone') return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  const qualityKey = String(contactQuality || contactType || '').trim().toLowerCase();
  const timingKey = String(timingCategory || timingGrade || 'good').trim().toLowerCase();
  const isDefense =
    qualityKey === 'defensive' ||
    shotName === 'Forward Defense' ||
    shotName === 'Backward Defense' ||
    shotName === 'Defensive Push' ||
    shotName === 'Defend';
  const isMiss = timingKey === 'miss' || qualityKey === 'miss';
  const isMishit =
    qualityKey === 'mishit' ||
    qualityKey === 'top_edge' ||
    qualityKey === 'leading_edge' ||
    qualityKey === 'splice' ||
    timingKey === 'mishit' ||
    timingKey === 'very_early' ||
    timingKey === 'very_late';
  const isEdgeQuality =
    qualityKey === 'edge' ||
    qualityKey === 'outside_edge' ||
    qualityKey === 'inside_edge';
  const isSweet =
    !isMishit &&
    !isEdgeQuality &&
    (qualityKey === 'middle' || qualityKey === 'sweet' || timingKey === 'perfect' || timingKey === 'good');
  const isPerfect = isSweet && (timingKey === 'perfect' || qualityKey === 'middle');
  const isHelicopter = shotName === 'Helicopter Shot';

  try {
    wakeContext(ctx);
    if (isDefense && !isMiss) {
      scheduleTone(ctx, {
        freq: 210,
        endFreq: 95,
        duration: 0.06,
        type: 'triangle',
        gain: 0.055,
        attack: 0.002,
      });
      scheduleFilteredNoise(ctx, {
        kind: 'white',
        filterType: 'lowpass',
        freq: 780,
        endFreq: 320,
        q: 1.2,
        duration: 0.032,
        attack: 0.002,
        peakGain: 0.035,
      });
      triggerHaptic('tap', win);
      return true;
    }
    if (isMiss) {
      scheduleFilteredNoise(ctx, {
        kind: 'white',
        filterType: 'bandpass',
        freq: 540,
        endFreq: 210,
        q: 1.8,
        duration: 0.095,
        attack: 0.02,
        peakGain: 0.04,
      });
      scheduleTone(ctx, {
        freq: 210,
        endFreq: 125,
        duration: 0.08,
        type: 'sine',
        gain: 0.025,
      });
      // Subtle stadium crowd gasp ("oooh") on play-and-miss
      scheduleFilteredNoise(ctx, {
        kind: 'pink',
        filterType: 'bandpass',
        freq: 620,
        endFreq: 360,
        q: 2.3,
        duration: 0.36,
        attack: 0.05,
        peakGain: 0.055,
        delay: 0.05,
      });
      scheduleTone(ctx, {
        freq: 330,
        endFreq: 230,
        duration: 0.28,
        type: 'sine',
        gain: 0.018,
        delay: 0.06,
      });
      triggerHaptic('miss', win);
      return true;
    }

    if (isSweet) {
      const loftBoost = loft || isHelicopter ? 1.12 : 1.0;
      const bodyGain = (isPerfect ? 0.13 : 0.095) * loftBoost;
      // Deep willow core resonance
      scheduleTone(ctx, {
        freq: (isPerfect ? 310 : 275) * loftBoost,
        endFreq: 112,
        duration: isPerfect ? 0.115 : 0.085,
        type: 'triangle',
        gain: bodyGain,
        attack: 0.003,
      });
      // Extra deep lofted willow chest resonance (amplified for Helicopter Shot)
      if (loft || isHelicopter) {
        scheduleTone(ctx, {
          freq: isHelicopter ? 190 : 172,
          endFreq: 68,
          duration: isHelicopter ? 0.16 : 0.135,
          type: 'sine',
          gain: isHelicopter ? 0.11 : 0.08,
          attack: 0.003,
        });
      }
      // Warm wooden harmonic ring
      scheduleTone(ctx, {
        freq: isPerfect ? 640 : 540,
        endFreq: 245,
        duration: 0.068,
        type: 'sine',
        gain: isPerfect ? 0.075 : 0.05,
        delay: 0.002,
        attack: 0.003,
      });
      // Crisp leather-on-willow crack transient
      scheduleTone(ctx, {
        freq: isPerfect ? 1480 : 1220,
        endFreq: 480,
        duration: 0.028,
        type: 'triangle',
        gain: isPerfect ? 0.08 : 0.055,
        attack: 0.002,
      });
      scheduleFilteredNoise(ctx, {
        kind: 'white',
        filterType: 'bandpass',
        freq: isPerfect ? 1950 : 1650,
        endFreq: 850,
        q: 2.2,
        duration: 0.026,
        attack: 0.002,
        peakGain: isPerfect ? 0.095 : 0.065,
      });
      if (isHelicopter) {
        // Signature Helicopter wrist-whip whoosh + crack
        scheduleFilteredNoise(ctx, {
          kind: 'white',
          filterType: 'bandpass',
          freq: 2350,
          endFreq: 980,
          q: 1.9,
          duration: 0.065,
          attack: 0.004,
          peakGain: 0.07,
          delay: 0.01,
        });
      }
      triggerHaptic('confirm', win);
      return true;
    }

    if (isMishit) {
      // Hollow off-center splice/toe-end mishit clunk + woody rattle
      scheduleTone(ctx, {
        freq: 198,
        endFreq: 86,
        duration: 0.075,
        type: 'triangle',
        gain: 0.08,
        attack: 0.003,
      });
      scheduleTone(ctx, {
        freq: 430,
        endFreq: 185,
        duration: 0.052,
        type: 'sawtooth',
        gain: 0.036,
        delay: 0.004,
        attack: 0.003,
      });
      scheduleFilteredNoise(ctx, {
        kind: 'white',
        filterType: 'bandpass',
        freq: 1020,
        endFreq: 480,
        q: 2.0,
        duration: 0.048,
        attack: 0.003,
        peakGain: 0.068,
      });
      triggerHaptic('miss', win);
      return true;
    }

    // Crisp outside/inside edge nick clack + collective stadium "oooh" gasp
    scheduleTone(ctx, {
      freq: 1720,
      endFreq: 840,
      duration: 0.034,
      type: 'triangle',
      gain: 0.065,
      attack: 0.002,
    });
    scheduleTone(ctx, {
      freq: 2680,
      endFreq: 1480,
      duration: 0.018,
      type: 'sine',
      gain: 0.038,
      attack: 0.001,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'highpass',
      freq: 2200,
      q: 1.4,
      duration: 0.024,
      attack: 0.002,
      peakGain: 0.06,
    });
    // Two-formant pink-noise stadium crowd "oooh" gasp on close edges
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 740,
      endFreq: 350,
      q: 2.5,
      duration: 0.42,
      attack: 0.045,
      peakGain: 0.068,
      delay: 0.035,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 1180,
      endFreq: 540,
      q: 2.6,
      duration: 0.34,
      attack: 0.055,
      peakGain: 0.034,
      delay: 0.05,
    });
    triggerHaptic('miss', win);
    return true;
  } catch {
    return false;
  }
}

/**
 * Multi-transient ash-wood timber knock + glowing LED Zing bail metallic chime.
 */
export function playStumpShatterSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  try {
    wakeContext(ctx);
    // 3 staggered ash timber strikes
    scheduleTone(ctx, { freq: 660, endFreq: 210, duration: 0.075, type: 'triangle', gain: 0.12, delay: 0 });
    scheduleTone(ctx, { freq: 520, endFreq: 175, duration: 0.08, type: 'sawtooth', gain: 0.075, delay: 0.028 });
    scheduleTone(ctx, { freq: 790, endFreq: 260, duration: 0.065, type: 'triangle', gain: 0.085, delay: 0.062 });
    // Timber clatter transient
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 1350,
      endFreq: 520,
      q: 1.6,
      duration: 0.11,
      attack: 0.004,
      peakGain: 0.09,
    });
    // Metallic LED Zing bail chime
    scheduleTone(ctx, { freq: 2480, endFreq: 2120, duration: 0.22, type: 'sine', gain: 0.048, delay: 0.012 });
    scheduleTone(ctx, { freq: 3720, endFreq: 3180, duration: 0.16, type: 'triangle', gain: 0.03, delay: 0.02 });
    triggerHaptic('loss', win);
    return true;
  } catch {
    return false;
  }
}

/**
 * Bandpass-filtered pink-noise stadium crowd swell + musical accent for 4s, 6s, wickets & milestones.
 */
export function playCrowdCheerSound(
  { kind = 'four', shotName = '' } = {},
  win = typeof window !== 'undefined' ? window : null
) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  try {
    wakeContext(ctx);
    if (kind === 'six') {
      const isHelicopter = shotName === 'Helicopter Shot';
      scheduleFilteredNoise(ctx, {
        kind: 'pink',
        filterType: 'bandpass',
        freq: 520,
        endFreq: 1420,
        q: 0.82,
        duration: 1.45,
        attack: 0.14,
        peakGain: 0.155,
      });
      scheduleFilteredNoise(ctx, {
        kind: 'pink',
        filterType: 'bandpass',
        freq: 1120,
        endFreq: 760,
        q: 1.05,
        duration: 1.22,
        attack: 0.2,
        peakGain: 0.092,
        delay: 0.1,
      });
      // Stadium applause & upper terrace cheer shimmer
      scheduleFilteredNoise(ctx, {
        kind: 'white',
        filterType: 'bandpass',
        freq: 1950,
        endFreq: 1320,
        q: 1.15,
        duration: 1.15,
        attack: 0.16,
        peakGain: 0.052,
        delay: 0.08,
      });
      // Deep lofted willow echo resonance + celebratory boom
      scheduleTone(ctx, {
        freq: isHelicopter ? 185 : 160,
        endFreq: 64,
        duration: 0.18,
        type: 'sine',
        gain: isHelicopter ? 0.1 : 0.075,
        delay: 0,
      });
      // Triumphant 3-note stadium horn lift
      scheduleTone(ctx, { freq: 523.25, duration: 0.12, type: 'triangle', gain: 0.065, delay: 0.04 });
      scheduleTone(ctx, { freq: 659.25, duration: 0.14, type: 'triangle', gain: 0.07, delay: 0.13 });
      scheduleTone(ctx, { freq: 1046.5, duration: 0.26, type: 'sine', gain: 0.08, delay: 0.23 });
      triggerHaptic('perfect', win);
      return true;
    }

    if (kind === 'milestone') {
      scheduleFilteredNoise(ctx, {
        kind: 'pink',
        filterType: 'bandpass',
        freq: 680,
        endFreq: 1180,
        q: 0.9,
        duration: 1.35,
        attack: 0.2,
        peakGain: 0.13,
      });
      scheduleFilteredNoise(ctx, {
        kind: 'white',
        filterType: 'bandpass',
        freq: 1820,
        endFreq: 1260,
        q: 1.2,
        duration: 1.1,
        attack: 0.18,
        peakGain: 0.046,
        delay: 0.08,
      });
      scheduleTone(ctx, { freq: 523.25, duration: 0.11, type: 'sine', gain: 0.07, delay: 0 });
      scheduleTone(ctx, { freq: 659.25, duration: 0.11, type: 'sine', gain: 0.07, delay: 0.09 });
      scheduleTone(ctx, { freq: 783.99, duration: 0.12, type: 'triangle', gain: 0.075, delay: 0.18 });
      scheduleTone(ctx, { freq: 1046.5, duration: 0.28, type: 'sine', gain: 0.085, delay: 0.28 });
      triggerHaptic('perfect', win);
      return true;
    }

    if (kind === 'wicket') {
      scheduleFilteredNoise(ctx, {
        kind: 'pink',
        filterType: 'bandpass',
        freq: 940,
        endFreq: 440,
        q: 1.0,
        duration: 1.15,
        attack: 0.08,
        peakGain: 0.12,
      });
      scheduleFilteredNoise(ctx, {
        kind: 'white',
        filterType: 'bandpass',
        freq: 1740,
        endFreq: 980,
        q: 1.35,
        duration: 0.88,
        attack: 0.12,
        peakGain: 0.042,
        delay: 0.06,
      });
      scheduleTone(ctx, { freq: 290, endFreq: 196, duration: 0.18, type: 'triangle', gain: 0.055, delay: 0.08 });
      triggerHaptic('loss', win);
      return true;
    }

    // Default: 'four' — multi-layered crowd roar + crisp boundary applause swell
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 600,
      endFreq: 1120,
      q: 0.88,
      duration: 1.02,
      attack: 0.1,
      peakGain: 0.122,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 1060,
      endFreq: 1420,
      q: 1.1,
      duration: 0.86,
      attack: 0.15,
      peakGain: 0.065,
      delay: 0.07,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 1860,
      endFreq: 1280,
      q: 1.2,
      duration: 0.8,
      attack: 0.12,
      peakGain: 0.044,
      delay: 0.06,
    });
    scheduleTone(ctx, { freq: 587.33, duration: 0.1, type: 'sine', gain: 0.055, delay: 0.03 });
    scheduleTone(ctx, { freq: 880, duration: 0.16, type: 'triangle', gain: 0.06, delay: 0.11 });
    triggerHaptic('confirm', win);
    return true;
  } catch {
    return false;
  }
}

function playSingleRunTap(win) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;
  try {
    wakeContext(ctx);
    scheduleTone(ctx, { freq: 480, endFreq: 660, duration: 0.065, type: 'sine', gain: 0.045 });
    triggerHaptic('tap', win);
    return true;
  } catch {
    return false;
  }
}

function playBowlerReleaseSound(win) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;
  try {
    wakeContext(ctx);
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'highpass',
      freq: 1400,
      q: 1.0,
      duration: 0.038,
      attack: 0.006,
      peakGain: 0.025,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Subtle stadium crowd gasp ("oooh") for close LBW appeals and near-misses.
 */
export function playCrowdGaspSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;
  try {
    wakeContext(ctx);
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 640,
      endFreq: 350,
      q: 2.4,
      duration: 0.42,
      attack: 0.05,
      peakGain: 0.07,
    });
    scheduleTone(ctx, {
      freq: 345,
      endFreq: 235,
      duration: 0.3,
      type: 'sine',
      gain: 0.022,
      delay: 0.02,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Sharp leather-in-palms fielder catch clap transient.
 */
export function playCatchClapSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;
  try {
    wakeContext(ctx);
    scheduleTone(ctx, {
      freq: 220,
      endFreq: 88,
      duration: 0.042,
      type: 'triangle',
      gain: 0.085,
      attack: 0.002,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 1580,
      endFreq: 760,
      q: 1.7,
      duration: 0.038,
      attack: 0.002,
      peakGain: 0.11,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Warm stadium applause swell when a 6-ball over concludes.
 */
export function playOverCompleteSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;
  try {
    wakeContext(ctx);
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 920,
      endFreq: 1320,
      q: 0.9,
      duration: 0.92,
      attack: 0.14,
      peakGain: 0.085,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 1850,
      endFreq: 1220,
      q: 1.2,
      duration: 0.68,
      attack: 0.1,
      peakGain: 0.04,
      delay: 0.08,
    });
    scheduleTone(ctx, { freq: 440, duration: 0.12, type: 'sine', gain: 0.035, delay: 0.05 });
    scheduleTone(ctx, { freq: 554.37, duration: 0.18, type: 'sine', gain: 0.04, delay: 0.15 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Soft grass-scoop + leather-in-hand thud when a fielder gathers the ball off the outfield.
 */
export function playFielderPickupSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;
  try {
    wakeContext(ctx);
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 920,
      endFreq: 420,
      q: 1.4,
      duration: 0.055,
      attack: 0.005,
      peakGain: 0.055,
    });
    scheduleTone(ctx, {
      freq: 195,
      endFreq: 82,
      duration: 0.04,
      type: 'triangle',
      gain: 0.06,
      delay: 0.015,
      attack: 0.003,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Crisp overarm whip-whoosh as a fielder fires a return throw toward the stumps.
 */
export function playFielderThrowSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;
  try {
    wakeContext(ctx);
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 780,
      endFreq: 2100,
      q: 2.0,
      duration: 0.085,
      attack: 0.018,
      peakGain: 0.055,
    });
    scheduleTone(ctx, {
      freq: 260,
      endFreq: 460,
      duration: 0.065,
      type: 'sine',
      gain: 0.025,
      attack: 0.01,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Padded wicketkeeper/bowler glove pop when the return throw is gathered at the stumps.
 */
export function playKeeperGatherSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;
  try {
    wakeContext(ctx);
    scheduleTone(ctx, {
      freq: 175,
      endFreq: 68,
      duration: 0.05,
      type: 'triangle',
      gain: 0.09,
      attack: 0.002,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 1420,
      endFreq: 620,
      q: 1.8,
      duration: 0.036,
      attack: 0.002,
      peakGain: 0.085,
    });
    triggerHaptic('tap', win);
    return true;
  } catch {
    return false;
  }
}

/**
 * High-speed Doppler air whoosh as a short bouncer whistles past the ducking batsman's helmet.
 */
export function playBouncerWhooshSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;
  try {
    wakeContext(ctx);
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 1650,
      endFreq: 420,
      q: 2.6,
      duration: 0.14,
      attack: 0.018,
      peakGain: 0.065,
    });
    scheduleTone(ctx, {
      freq: 380,
      endFreq: 170,
      duration: 0.11,
      type: 'sine',
      gain: 0.022,
      attack: 0.01,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Celebratory "Aha!" boundary fanfare for 4s & 6s:
 * Resonant willow chest boom + uplifting major harmonic chord/chime sparkle.
 */
export function playBoundaryFanfareSound(
  { isSix = false, shotName = '' } = {},
  win = typeof window !== 'undefined' ? window : null
) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  const isHelicopter = shotName === 'Helicopter Shot';
  try {
    wakeContext(ctx);
    // Resonant willow boom foundation
    scheduleTone(ctx, {
      freq: isSix ? (isHelicopter ? 198 : 176) : 158,
      endFreq: isSix ? 58 : 74,
      duration: isSix ? 0.22 : 0.14,
      type: 'triangle',
      gain: isSix ? 0.115 : 0.085,
      attack: 0.004,
    });
    if (isSix) {
      // Bright C-major celebratory fanfare chime arpeggio (C5 -> E5 -> G5 -> C6)
      scheduleTone(ctx, { freq: 523.25, duration: 0.14, type: 'triangle', gain: 0.068, delay: 0.02 });
      scheduleTone(ctx, { freq: 659.25, duration: 0.16, type: 'sine', gain: 0.072, delay: 0.085 });
      scheduleTone(ctx, { freq: 783.99, duration: 0.18, type: 'triangle', gain: 0.076, delay: 0.15 });
      scheduleTone(ctx, { freq: 1046.5, duration: 0.34, type: 'sine', gain: 0.088, delay: 0.22 });
      scheduleTone(ctx, { freq: 1567.98, duration: 0.26, type: 'sine', gain: 0.042, delay: 0.25 });
      return true;
    }

    // Crisp uplifting D-major 4-run chime (D5 -> F#5 -> A5)
    scheduleTone(ctx, { freq: 587.33, duration: 0.11, type: 'sine', gain: 0.058, delay: 0.02 });
    scheduleTone(ctx, { freq: 739.99, duration: 0.13, type: 'triangle', gain: 0.062, delay: 0.085 });
    scheduleTone(ctx, { freq: 880, duration: 0.22, type: 'sine', gain: 0.07, delay: 0.15 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Muted dull woody thud + soft disappointed crowd sigh on dot/miss ball resolutions.
 */
export function playDotBallSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  try {
    wakeContext(ctx);
    // Low muted dull woody thud
    scheduleTone(ctx, {
      freq: 142,
      endFreq: 62,
      duration: 0.11,
      type: 'triangle',
      gain: 0.062,
      attack: 0.008,
    });
    scheduleTone(ctx, {
      freq: 98,
      endFreq: 52,
      duration: 0.13,
      type: 'sine',
      gain: 0.048,
      delay: 0.015,
      attack: 0.01,
    });
    // Soft disappointed stadium crowd sigh
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 480,
      endFreq: 240,
      q: 2.1,
      duration: 0.34,
      attack: 0.06,
      peakGain: 0.045,
      delay: 0.04,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Low dull descending muted brass/bass groan + deflated stadium "ohhh" on wicket dismissals.
 */
export function playWicketDullSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  try {
    wakeContext(ctx);
    // Descending muted brass/bass groan layered cleanly after timber/catch impact
    scheduleTone(ctx, {
      freq: 196,
      endFreq: 138,
      duration: 0.24,
      type: 'sawtooth',
      gain: 0.042,
      delay: 0.09,
      attack: 0.025,
    });
    scheduleTone(ctx, {
      freq: 146.83,
      endFreq: 92.5,
      duration: 0.36,
      type: 'triangle',
      gain: 0.065,
      delay: 0.24,
      attack: 0.03,
    });
    // Deflated stadium "ohhh" exhale
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 520,
      endFreq: 210,
      q: 1.9,
      duration: 0.62,
      attack: 0.08,
      peakGain: 0.08,
      delay: 0.1,
    });
    triggerHaptic('loss', win);
    return true;
  } catch {
    return false;
  }
}

const STADIUM_HORN_TIERS = Object.freeze({
  four: {
    hornNotes: [293.66, 440, 587.33],
    buzzFreq: 296.5,
    hornDuration: 0.26,
    hornGain: 0.048,
    secondBlastDelay: null,
    sparkleFreq: null,
    dholDelays: [0, 0.11],
    roarStart: 560,
    roarEnd: 1080,
    roarDuration: 0.78,
    roarGain: 0.095,
    extraShimmer: false,
    haptic: 'confirm',
  },
  six: {
    hornNotes: [261.63, 392.0, 523.25],
    buzzFreq: 264.4,
    hornDuration: 0.36,
    hornGain: 0.056,
    secondBlastDelay: null,
    sparkleFreq: 659.25,
    dholDelays: [0, 0.11, 0.21],
    roarStart: 500,
    roarEnd: 1360,
    roarDuration: 1.2,
    roarGain: 0.13,
    extraShimmer: false,
    haptic: 'perfect',
  },
  onFire: {
    hornNotes: [329.63, 493.88, 659.25],
    buzzFreq: 333.0,
    hornDuration: 0.3,
    hornGain: 0.058,
    secondBlastDelay: 0.22,
    sparkleFreq: 987.77,
    dholDelays: [0, 0.095, 0.19],
    roarStart: 580,
    roarEnd: 1480,
    roarDuration: 1.28,
    roarGain: 0.135,
    extraShimmer: false,
    haptic: 'perfect',
  },
  victory: {
    hornNotes: [261.63, 329.63, 392.0, 523.25],
    buzzFreq: 264.5,
    hornDuration: 0.34,
    hornGain: 0.06,
    secondBlastDelay: 0.28,
    sparkleFreq: 1046.5,
    dholDelays: [0, 0.11, 0.22, 0.33],
    roarStart: 480,
    roarEnd: 1420,
    roarDuration: 1.48,
    roarGain: 0.15,
    extraShimmer: true,
    haptic: 'perfect',
  },
});

const PRACTICE_SUCCESS_NOTES = Object.freeze([523.25, 587.33, 659.25, 783.99, 880, 1046.5]);

/**
 * Layered stadium brass/vuvuzela celebratory horn chord + rhythmic dhol/drum double-tap
 * + swelling crowd roar for 6s, 4s, onFire streaks, and victories.
 */
export function playStadiumHornFanfareSound(
  tier = 'six',
  win = typeof window !== 'undefined' ? window : null
) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  const cfg = STADIUM_HORN_TIERS[tier] || STADIUM_HORN_TIERS.six;

  try {
    wakeContext(ctx);
    // Layered brass / vuvuzela celebratory horn chord
    for (const freq of cfg.hornNotes) {
      scheduleTone(ctx, {
        freq,
        endFreq: freq * 1.006,
        duration: cfg.hornDuration,
        type: 'sawtooth',
        gain: cfg.hornGain * 0.62,
        delay: 0.03,
        attack: 0.022,
      });
      scheduleTone(ctx, {
        freq,
        duration: cfg.hornDuration + 0.04,
        type: 'triangle',
        gain: cfg.hornGain * 0.72,
        delay: 0.035,
        attack: 0.02,
      });
    }
    // Detuned vuvuzela chorus buzz voice
    scheduleTone(ctx, {
      freq: cfg.buzzFreq,
      endFreq: cfg.buzzFreq * 1.01,
      duration: cfg.hornDuration,
      type: 'sawtooth',
      gain: cfg.hornGain * 0.45,
      delay: 0.03,
      attack: 0.025,
    });

    // Optional second stadium horn blast for onFire streaks and victories
    if (cfg.secondBlastDelay !== null) {
      for (const freq of cfg.hornNotes) {
        scheduleTone(ctx, {
          freq,
          endFreq: freq * 1.008,
          duration: cfg.hornDuration + 0.06,
          type: 'triangle',
          gain: cfg.hornGain * 0.75,
          delay: cfg.secondBlastDelay,
          attack: 0.018,
        });
      }
    }

    // Bright upper brass lift accent
    if (cfg.sparkleFreq !== null) {
      scheduleTone(ctx, {
        freq: cfg.sparkleFreq,
        duration: 0.32,
        type: 'sine',
        gain: 0.062,
        delay: (cfg.secondBlastDelay ?? 0.14) + 0.04,
        attack: 0.014,
      });
    }

    // Rhythmic stadium dhol / drum double-tap hits
    for (let i = 0; i < cfg.dholDelays.length; i += 1) {
      const d = cfg.dholDelays[i];
      const isAccent = i === 0 || i === cfg.dholDelays.length - 1;
      scheduleTone(ctx, {
        freq: isAccent ? 122 : 108,
        endFreq: 52,
        duration: isAccent ? 0.11 : 0.085,
        type: 'sine',
        gain: isAccent ? 0.105 : 0.075,
        delay: d,
        attack: 0.004,
      });
      scheduleTone(ctx, {
        freq: isAccent ? 345 : 310,
        endFreq: 185,
        duration: 0.05,
        type: 'triangle',
        gain: isAccent ? 0.055 : 0.04,
        delay: d,
        attack: 0.003,
      });
      scheduleFilteredNoise(ctx, {
        kind: 'white',
        filterType: 'bandpass',
        freq: 1480,
        endFreq: 720,
        q: 1.8,
        duration: 0.035,
        attack: 0.002,
        peakGain: isAccent ? 0.06 : 0.042,
        delay: d,
      });
    }

    // Swelling stadium crowd roar
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: cfg.roarStart,
      endFreq: cfg.roarEnd,
      q: 0.85,
      duration: cfg.roarDuration,
      attack: 0.15,
      peakGain: cfg.roarGain,
      delay: 0.02,
    });
    if (cfg.extraShimmer) {
      scheduleFilteredNoise(ctx, {
        kind: 'pink',
        filterType: 'bandpass',
        freq: 1050,
        endFreq: 1520,
        q: 1.0,
        duration: 1.25,
        attack: 0.2,
        peakGain: 0.075,
        delay: 0.14,
      });
    }

    triggerHaptic(cfg.haptic, win);
    return true;
  } catch {
    return false;
  }
}

/**
 * Extended triumphant standing-ovation roar + ascending 4-note broadcast fanfare
 * for 50 / 100 / 150 milestones.
 */
export function playMilestoneRoarSound(
  milestone = 50,
  win = typeof window !== 'undefined' ? window : null
) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  const score = Number(milestone) || 50;
  const isDoubleTier = score >= 150;
  const isCentury = score >= 100;
  const notes = isDoubleTier
    ? [659.25, 830.61, 987.77, 1318.51]
    : isCentury
      ? [587.33, 739.99, 880.0, 1174.66]
      : [523.25, 659.25, 783.99, 1046.5];

  try {
    wakeContext(ctx);
    // Extended standing-ovation stadium roar (warm body + upper cheer + applause shimmer)
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 520,
      endFreq: isDoubleTier ? 1480 : isCentury ? 1380 : 1220,
      q: 0.85,
      duration: isDoubleTier ? 1.5 : isCentury ? 1.45 : 1.35,
      attack: 0.2,
      peakGain: isDoubleTier ? 0.15 : isCentury ? 0.14 : 0.125,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 1950,
      endFreq: 1350,
      q: 1.1,
      duration: isCentury ? 1.25 : 1.05,
      attack: 0.18,
      peakGain: isCentury ? 0.055 : 0.045,
      delay: 0.1,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 980,
      endFreq: 1460,
      q: 1.0,
      duration: 1.15,
      attack: 0.22,
      peakGain: 0.07,
      delay: 0.16,
    });

    // Ascending 4-note broadcast fanfare
    const delays = [0.02, 0.12, 0.22, 0.33];
    for (let i = 0; i < notes.length; i += 1) {
      const isFinal = i === notes.length - 1;
      scheduleTone(ctx, {
        freq: notes[i],
        duration: isFinal ? 0.42 : 0.14,
        type: isFinal ? 'sine' : 'triangle',
        gain: isFinal ? 0.092 : 0.072,
        delay: delays[i],
        attack: 0.01,
      });
    }

    // Grand harmonic brass underlay & shimmer for 100 / 150 milestones
    if (isCentury) {
      scheduleTone(ctx, {
        freq: notes[0] * 0.5,
        duration: 0.44,
        type: 'sawtooth',
        gain: 0.036,
        delay: 0.33,
        attack: 0.022,
      });
      scheduleTone(ctx, {
        freq: notes[3] * 1.5,
        duration: 0.36,
        type: 'sine',
        gain: 0.032,
        delay: 0.36,
        attack: 0.015,
      });
    }

    triggerHaptic('perfect', win);
    return true;
  } catch {
    return false;
  }
}

/**
 * Subtle low cinematic heartbeat/timpani double-thump + tense crowd murmur
 * for hat-trick balls and final-over close chases.
 */
export function playTensionPulseSound(
  intensity = 0.7,
  win = typeof window !== 'undefined' ? window : null
) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  const level = clamp(Number(intensity) || 0.7, 0.2, 1.0);

  try {
    wakeContext(ctx);
    // Heartbeat / timpani double-thump ("lub-DUB")
    scheduleTone(ctx, {
      freq: 76 + level * 14,
      endFreq: 38,
      duration: 0.16,
      type: 'sine',
      gain: 0.055 + level * 0.05,
      delay: 0,
      attack: 0.012,
    });
    scheduleTone(ctx, {
      freq: 138 + level * 18,
      endFreq: 68,
      duration: 0.09,
      type: 'triangle',
      gain: 0.022 + level * 0.02,
      delay: 0,
      attack: 0.006,
    });
    scheduleTone(ctx, {
      freq: 88 + level * 16,
      endFreq: 40,
      duration: 0.24,
      type: 'sine',
      gain: 0.072 + level * 0.058,
      delay: 0.21,
      attack: 0.01,
    });
    scheduleTone(ctx, {
      freq: 156 + level * 22,
      endFreq: 74,
      duration: 0.12,
      type: 'triangle',
      gain: 0.028 + level * 0.024,
      delay: 0.21,
      attack: 0.006,
    });

    // Tense hushed stadium crowd murmur
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 270,
      endFreq: 360 + level * 130,
      q: 1.55,
      duration: 0.68,
      attack: 0.15,
      peakGain: 0.03 + level * 0.032,
      delay: 0.04,
    });

    if (level >= 0.5) {
      triggerHaptic('tap', win);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Collective stadium "Oooooh!" bandpass-swept crowd gasp + sharp leather-past-edge zip
 * on beaten edges & close calls.
 */
export function playNearMissGaspSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  try {
    wakeContext(ctx);
    // Sharp leather-past-edge zip transient
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 2650,
      endFreq: 1120,
      q: 3.1,
      duration: 0.072,
      attack: 0.004,
      peakGain: 0.068,
      delay: 0,
    });
    scheduleTone(ctx, {
      freq: 1520,
      endFreq: 740,
      duration: 0.058,
      type: 'sine',
      gain: 0.022,
      delay: 0,
      attack: 0.003,
    });

    // Collective stadium "Oooooh!" two-formant bandpass-swept crowd gasp
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 780,
      endFreq: 330,
      q: 2.8,
      duration: 0.56,
      attack: 0.055,
      peakGain: 0.095,
      delay: 0.032,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 1220,
      endFreq: 560,
      q: 2.9,
      duration: 0.44,
      attack: 0.065,
      peakGain: 0.045,
      delay: 0.048,
    });
    scheduleTone(ctx, {
      freq: 375,
      endFreq: 220,
      duration: 0.38,
      type: 'sine',
      gain: 0.026,
      delay: 0.04,
      attack: 0.035,
    });

    triggerHaptic('miss', win);
    return true;
  } catch {
    return false;
  }
}

/**
 * Crisp soft chime ping when the guided practice slow-mo sweet-spot cue opens.
 */
export function playPracticeCueSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  try {
    wakeContext(ctx);
    scheduleTone(ctx, {
      freq: 880,
      endFreq: 886,
      duration: 0.24,
      type: 'sine',
      gain: 0.058,
      delay: 0,
      attack: 0.004,
    });
    scheduleTone(ctx, {
      freq: 587.33,
      duration: 0.16,
      type: 'triangle',
      gain: 0.022,
      delay: 0,
      attack: 0.006,
    });
    scheduleTone(ctx, {
      freq: 1760,
      duration: 0.17,
      type: 'sine',
      gain: 0.024,
      delay: 0.01,
      attack: 0.004,
    });
    triggerHaptic('tap', win);
    return true;
  } catch {
    return false;
  }
}

/**
 * Bright ascending positive 2-note confirmation chime when a player nails a coached practice shot.
 */
export function playPracticeSuccessSound(
  ballIndex = 0,
  win = typeof window !== 'undefined' ? window : null
) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  const idx = clamp(Math.floor(Number(ballIndex) || 0), 0, PRACTICE_SUCCESS_NOTES.length - 1);
  const firstFreq = PRACTICE_SUCCESS_NOTES[idx];
  const secondFreq = firstFreq * 1.25;

  try {
    wakeContext(ctx);
    scheduleTone(ctx, {
      freq: firstFreq,
      duration: 0.13,
      type: 'sine',
      gain: 0.068,
      delay: 0,
      attack: 0.004,
    });
    scheduleTone(ctx, {
      freq: secondFreq,
      duration: 0.24,
      type: 'sine',
      gain: 0.082,
      delay: 0.095,
      attack: 0.005,
    });
    scheduleTone(ctx, {
      freq: secondFreq * 1.5,
      duration: 0.2,
      type: 'triangle',
      gain: 0.032,
      delay: 0.105,
      attack: 0.006,
    });
    triggerHaptic('confirm', win);
    return true;
  } catch {
    return false;
  }
}

const LED_PULSE_PROFILES = Object.freeze({
  four: {
    notes: [587.33, 880.0],
    durations: [0.09, 0.14],
    gains: [0.028, 0.032],
    delays: [0, 0.085],
    type: 'sine',
    pulseNoiseFreq: 1450,
    pulseNoiseEnd: 2100,
    pulseNoiseGain: 0.02,
  },
  six: {
    notes: [523.25, 783.99, 1046.5],
    durations: [0.085, 0.1, 0.2],
    gains: [0.032, 0.036, 0.04],
    delays: [0, 0.075, 0.155],
    type: 'triangle',
    pulseNoiseFreq: 1200,
    pulseNoiseEnd: 2450,
    pulseNoiseGain: 0.026,
  },
  milestone: {
    notes: [523.25, 659.25, 783.99, 1046.5],
    durations: [0.09, 0.09, 0.11, 0.24],
    gains: [0.03, 0.032, 0.036, 0.042],
    delays: [0, 0.08, 0.16, 0.25],
    type: 'sine',
    pulseNoiseFreq: 1100,
    pulseNoiseEnd: 2300,
    pulseNoiseGain: 0.024,
  },
  wicket: {
    notes: [261.63, 207.65, 196.0],
    durations: [0.1, 0.11, 0.18],
    gains: [0.038, 0.034, 0.042],
    delays: [0, 0.12, 0.24],
    type: 'triangle',
    pulseNoiseFreq: 980,
    pulseNoiseEnd: 460,
    pulseNoiseGain: 0.028,
  },
  celebrate: {
    notes: [440.0, 554.37, 659.25],
    durations: [0.09, 0.1, 0.18],
    gains: [0.028, 0.032, 0.036],
    delays: [0, 0.08, 0.16],
    type: 'triangle',
    pulseNoiseFreq: 1320,
    pulseNoiseEnd: 1980,
    pulseNoiseGain: 0.022,
  },
});

/**
 * Subtle rhythmic LED stadium ribbon fanfare pulse layered on boundaries, wickets, and milestones.
 */
export function playLedFanfarePulseSound(
  mood = 'four',
  win = typeof window !== 'undefined' ? window : null
) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  const key = String(mood || 'four').toLowerCase();
  const profile = LED_PULSE_PROFILES[key] || LED_PULSE_PROFILES.four;

  try {
    wakeContext(ctx);
    for (let i = 0; i < profile.notes.length; i += 1) {
      scheduleTone(ctx, {
        freq: profile.notes[i],
        duration: profile.durations[i],
        type: profile.type,
        gain: profile.gains[i],
        delay: profile.delays[i],
        attack: 0.008,
      });
    }
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: profile.pulseNoiseFreq,
      endFreq: profile.pulseNoiseEnd,
      q: 2.2,
      duration: 0.26,
      attack: 0.02,
      peakGain: profile.pulseNoiseGain,
      delay: 0.02,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Erupting stadium crowd roar layer for wicket breakthroughs with deep reverberant body.
 */
export function playWicketCrowdRoarSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  try {
    wakeContext(ctx);
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 620,
      endFreq: 1260,
      q: 0.85,
      duration: 1.05,
      attack: 0.08,
      peakGain: 0.095,
      delay: 0.02,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 1180,
      endFreq: 680,
      q: 1.25,
      duration: 0.85,
      attack: 0.14,
      peakGain: 0.055,
      delay: 0.12,
    });
    scheduleTone(ctx, {
      freq: 155,
      endFreq: 72,
      duration: 0.2,
      type: 'sine',
      gain: 0.06,
      delay: 0.02,
      attack: 0.01,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Rising stadium crowd anticipation murmur swell during bowler run-up.
 */
export function playRunupAnticipationSound(
  intensity = 0.65,
  win = typeof window !== 'undefined' ? window : null
) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  const level = clamp(Number(intensity) || 0.65, 0.2, 1.0);
  try {
    wakeContext(ctx);
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 310,
      endFreq: 680 + level * 220,
      q: 1.25,
      duration: 0.68,
      attack: 0.26,
      peakGain: 0.038 + level * 0.032,
    });
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 1420,
      endFreq: 1880,
      q: 1.6,
      duration: 0.52,
      attack: 0.22,
      peakGain: 0.016 + level * 0.016,
      delay: 0.08,
    });
    scheduleTone(ctx, {
      freq: 92,
      endFreq: 126 + level * 24,
      duration: 0.42,
      type: 'sine',
      gain: 0.022 + level * 0.018,
      attack: 0.14,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Rich multi-layered stadium roar + team-huddle applause swell for team wicket celebrations.
 */
export function playTeamCelebrationRoarSound(
  { celebration = 'fist_pump', isCatch = false, emitHaptic = true } = {},
  win = typeof window !== 'undefined' ? window : null
) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  const celebKey = String(celebration || 'fist_pump').toLowerCase();
  const isHighEnergy =
    celebKey === 'chainsaw' ||
    celebKey === 'knee_slide' ||
    celebKey === 'star_jump' ||
    celebKey === 'huddle_sky' ||
    celebKey === 'roar' ||
    celebKey === 'airplane';

  try {
    wakeContext(ctx);
    // Warm lower-bowl stadium eruption body
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 460,
      endFreq: isHighEnergy ? 1380 : 1180,
      q: 0.78,
      duration: 1.55,
      attack: 0.12,
      peakGain: isHighEnergy ? 0.145 : 0.125,
    });
    // Mid-tier crowd voice swell
    scheduleFilteredNoise(ctx, {
      kind: 'pink',
      filterType: 'bandpass',
      freq: 920,
      endFreq: 1480,
      q: 1.05,
      duration: 1.32,
      attack: 0.22,
      peakGain: 0.082,
      delay: 0.1,
    });
    // Upper-tier hand-clap applause shimmer
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 1920,
      endFreq: 1360,
      q: 1.15,
      duration: 1.18,
      attack: 0.18,
      peakGain: isCatch ? 0.056 : 0.048,
      delay: 0.12,
    });
    // Deep stadium PA sub-boom + huddle sting
    scheduleTone(ctx, {
      freq: isCatch ? 168 : 148,
      endFreq: 64,
      duration: 0.24,
      type: 'sine',
      gain: 0.072,
      attack: 0.008,
    });
    scheduleTone(ctx, {
      freq: 392.0,
      endFreq: 523.25,
      duration: 0.22,
      type: 'triangle',
      gain: 0.042,
      delay: 0.08,
      attack: 0.02,
    });
    if (emitHaptic) {
      triggerHaptic('confirm', win);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Unique subtle bowler & team wicket celebration sting matching all 14 celebration styles.
 */
export function playBowlerCelebrationStingSound(
  celebration = 'fist_pump',
  win = typeof window !== 'undefined' ? window : null
) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;

  const key = String(celebration || 'fist_pump').toLowerCase();

  try {
    wakeContext(ctx);
    switch (key) {
      case 'airplane':
        scheduleFilteredNoise(ctx, {
          kind: 'white',
          filterType: 'bandpass',
          freq: 480,
          endFreq: 2150,
          q: 1.9,
          duration: 0.28,
          attack: 0.06,
          peakGain: 0.045,
        });
        scheduleTone(ctx, { freq: 392.0, endFreq: 523.25, duration: 0.22, type: 'triangle', gain: 0.04, delay: 0.04 });
        break;
      case 'roar':
        scheduleTone(ctx, { freq: 146.83, endFreq: 196.0, duration: 0.24, type: 'sawtooth', gain: 0.036, attack: 0.015 });
        scheduleFilteredNoise(ctx, {
          kind: 'pink',
          filterType: 'bandpass',
          freq: 540,
          endFreq: 1120,
          q: 1.1,
          duration: 0.55,
          attack: 0.08,
          peakGain: 0.075,
        });
        break;
      case 'shush':
        scheduleFilteredNoise(ctx, {
          kind: 'white',
          filterType: 'bandpass',
          freq: 2600,
          endFreq: 1400,
          q: 2.8,
          duration: 0.22,
          attack: 0.02,
          peakGain: 0.035,
        });
        scheduleTone(ctx, { freq: 196.0, endFreq: 146.83, duration: 0.16, type: 'sine', gain: 0.038 });
        break;
      case 'salute':
        scheduleTone(ctx, { freq: 523.25, duration: 0.08, type: 'triangle', gain: 0.04, delay: 0 });
        scheduleTone(ctx, { freq: 783.99, duration: 0.18, type: 'sine', gain: 0.045, delay: 0.09 });
        scheduleFilteredNoise(ctx, {
          kind: 'white',
          filterType: 'highpass',
          freq: 1900,
          q: 1.6,
          duration: 0.04,
          attack: 0.004,
          peakGain: 0.038,
        });
        break;
      case 'finger_point':
        scheduleTone(ctx, { freq: 440.0, duration: 0.09, type: 'sine', gain: 0.04, delay: 0 });
        scheduleTone(ctx, { freq: 880.0, duration: 0.18, type: 'triangle', gain: 0.046, delay: 0.075 });
        break;
      case 'chainsaw':
        scheduleTone(ctx, { freq: 165, endFreq: 245, duration: 0.11, type: 'sawtooth', gain: 0.042, delay: 0 });
        scheduleTone(ctx, { freq: 185, endFreq: 310, duration: 0.14, type: 'sawtooth', gain: 0.048, delay: 0.11 });
        scheduleFilteredNoise(ctx, { kind: 'pink', filterType: 'bandpass', freq: 720, endFreq: 1380, q: 1.4, duration: 0.34, attack: 0.04, peakGain: 0.055 });
        break;
      case 'knee_slide':
        scheduleFilteredNoise(ctx, { kind: 'white', filterType: 'bandpass', freq: 1450, endFreq: 620, q: 1.5, duration: 0.36, attack: 0.03, peakGain: 0.058 });
        scheduleTone(ctx, { freq: 349.23, endFreq: 523.25, duration: 0.22, type: 'triangle', gain: 0.044, delay: 0.05 });
        break;
      case 'sky_arms':
        scheduleTone(ctx, { freq: 392.0, duration: 0.12, type: 'sine', gain: 0.042, delay: 0 });
        scheduleTone(ctx, { freq: 587.33, duration: 0.22, type: 'triangle', gain: 0.048, delay: 0.09 });
        break;
      case 'thigh_slap':
        scheduleFilteredNoise(ctx, { kind: 'white', filterType: 'bandpass', freq: 1680, endFreq: 840, q: 1.8, duration: 0.042, attack: 0.002, peakGain: 0.085 });
        scheduleTone(ctx, { freq: 190, endFreq: 84, duration: 0.06, type: 'triangle', gain: 0.072, attack: 0.002 });
        break;
      case 'heart_hands':
        scheduleTone(ctx, { freq: 523.25, duration: 0.12, type: 'sine', gain: 0.04, delay: 0 });
        scheduleTone(ctx, { freq: 659.25, duration: 0.18, type: 'sine', gain: 0.046, delay: 0.08 });
        break;
      case 'bow_crowd':
        scheduleTone(ctx, { freq: 440.0, endFreq: 329.63, duration: 0.16, type: 'triangle', gain: 0.04, delay: 0 });
        scheduleTone(ctx, { freq: 659.25, duration: 0.2, type: 'sine', gain: 0.044, delay: 0.12 });
        break;
      case 'star_jump':
        scheduleTone(ctx, { freq: 329.63, endFreq: 659.25, duration: 0.18, type: 'triangle', gain: 0.048, attack: 0.008 });
        scheduleFilteredNoise(ctx, { kind: 'pink', filterType: 'bandpass', freq: 680, endFreq: 1240, q: 1.1, duration: 0.36, attack: 0.05, peakGain: 0.058 });
        break;
      case 'huddle_sky':
        scheduleTone(ctx, { freq: 261.63, duration: 0.1, type: 'triangle', gain: 0.042, delay: 0 });
        scheduleTone(ctx, { freq: 392.0, duration: 0.12, type: 'triangle', gain: 0.045, delay: 0.07 });
        scheduleTone(ctx, { freq: 523.25, duration: 0.22, type: 'sine', gain: 0.052, delay: 0.14 });
        break;
      case 'fist_pump':
      default:
        scheduleTone(ctx, { freq: 128, endFreq: 56, duration: 0.12, type: 'sine', gain: 0.075, attack: 0.004 });
        scheduleTone(ctx, { freq: 329.63, duration: 0.12, type: 'triangle', gain: 0.042, delay: 0.05 });
        break;
    }
    triggerHaptic('confirm', win);
    return true;
  } catch {
    return false;
  }
}

/**
 * Subtle broadcast TV replay transition whoosh + crisp two-tone stinger.
 */
export function playReplayWhooshSound(win = typeof window !== 'undefined' ? window : null) {
  if (isSoundMuted(win)) return false;
  const ctx = getCricketAudioContext(win);
  if (!ctx) return false;
  try {
    wakeContext(ctx);
    scheduleFilteredNoise(ctx, {
      kind: 'white',
      filterType: 'bandpass',
      freq: 420,
      endFreq: 2200,
      q: 1.8,
      duration: 0.18,
      attack: 0.035,
      peakGain: 0.048,
    });
    scheduleTone(ctx, { freq: 523.25, endFreq: 783.99, duration: 0.14, type: 'sine', gain: 0.028, delay: 0.04 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Dispatches any simulation event (or array of events) from stepCricketSimulation to physical foley audio.
 */
export function playCricketEventAudio(event, win = typeof window !== 'undefined' ? window : null) {
  if (!event) return false;
  if (Array.isArray(event)) {
    let playedAny = false;
    for (const item of event) {
      if (playCricketEventAudio(item, win)) {
        playedAny = true;
      }
    }
    return playedAny;
  }

  switch (event.type) {
    case 'runup_anticipation':
    case 'bowler_runup':
      return playRunupAnticipationSound(event.intensity, win);
    case 'bowler_release':
      return playBowlerReleaseSound(win);
    case 'pitch_bounce':
      return playPitchBounceSound(event.intensity, win);
    case 'bat_sweet':
      return playWillowHitSound(
        {
          timingGrade: event.timingGrade || 'perfect',
          timingCategory: event.timingCategory || '',
          loft: Boolean(event.loft),
          shotName: event.shotName || '',
          contactQuality: event.contactQuality || '',
          contactType: event.contactType || '',
        },
        win
      );
    case 'bat_edge':
      return playWillowHitSound(
        {
          timingGrade: 'edge',
          timingCategory: event.timingCategory || '',
          loft: Boolean(event.loft),
          shotName: event.shotName || '',
          contactQuality: event.contactQuality || event.contactType || 'outside_edge',
        },
        win
      );
    case 'bat_mishit':
      return playWillowHitSound(
        {
          timingGrade: event.timingGrade || 'mishit',
          timingCategory: event.timingCategory || '',
          loft: Boolean(event.loft),
          shotName: event.shotName || '',
          contactQuality: event.contactQuality || event.contactType || 'mishit',
        },
        win
      );
    case 'bat_miss':
      return playWillowHitSound({ timingGrade: 'miss' }, win);
    case 'runs_scored':
      return playSingleRunTap(win);
    case 'dot_ball':
      return playDotBallSound(win);
    case 'boundary_4': {
      const cheer = playCrowdCheerSound({ kind: 'four', shotName: event.shotName || '' }, win);
      playBoundaryFanfareSound({ isSix: false, shotName: event.shotName || '' }, win);
      playLedFanfarePulseSound('four', win);
      return cheer;
    }
    case 'boundary_6':
    case 'six': {
      const cheer = playCrowdCheerSound({ kind: 'six', shotName: event.shotName || '' }, win);
      playBoundaryFanfareSound({ isSix: true, shotName: event.shotName || '' }, win);
      playStadiumHornFanfareSound('six', win);
      playLedFanfarePulseSound('six', win);
      return cheer;
    }
    case 'wicket_bowled': {
      const timber = playStumpShatterSound(win);
      playCrowdCheerSound({ kind: 'wicket' }, win);
      playWicketCrowdRoarSound(win);
      playTeamCelebrationRoarSound(
        { celebration: event.bowlerCelebration || 'fist_pump', isCatch: false, emitHaptic: false },
        win
      );
      playWicketDullSound(win);
      playLedFanfarePulseSound('wicket', win);
      if (event.bowlerCelebration) {
        playBowlerCelebrationStingSound(event.bowlerCelebration, win);
      }
      return timber;
    }
    case 'wicket_caught':
    case 'wicket_caught_behind':
    case 'wicket_slip_catch': {
      const clap = playCatchClapSound(win);
      playCrowdCheerSound({ kind: 'wicket' }, win);
      playWicketCrowdRoarSound(win);
      playTeamCelebrationRoarSound(
        { celebration: event.bowlerCelebration || 'fist_pump', isCatch: true, emitHaptic: false },
        win
      );
      playWicketDullSound(win);
      playLedFanfarePulseSound('wicket', win);
      if (event.bowlerCelebration) {
        playBowlerCelebrationStingSound(event.bowlerCelebration, win);
      }
      return clap;
    }
    case 'wicket_lbw': {
      const gasp = playCrowdGaspSound(win);
      playCrowdCheerSound({ kind: 'wicket' }, win);
      playWicketCrowdRoarSound(win);
      playTeamCelebrationRoarSound(
        { celebration: event.bowlerCelebration || 'fist_pump', isCatch: false, emitHaptic: false },
        win
      );
      playWicketDullSound(win);
      playLedFanfarePulseSound('wicket', win);
      if (event.bowlerCelebration) {
        playBowlerCelebrationStingSound(event.bowlerCelebration, win);
      }
      return gasp;
    }
    case 'team_celebration':
    case 'live_celebration':
      return playTeamCelebrationRoarSound(
        {
          celebration: event.celebration || event.bowlerCelebration || 'fist_pump',
          isCatch: Boolean(event.isCatch),
        },
        win
      );
    case 'bowler_celebration':
      return playBowlerCelebrationStingSound(event.celebration || event.bowlerCelebration, win);
    case 'led_pulse':
    case 'led_fanfare':
      return playLedFanfarePulseSound(event.mood || 'six', win);
    case 'over_complete':
      return playOverCompleteSound(win);
    case 'fielder_pickup':
      return playFielderPickupSound(win);
    case 'fielder_throw':
    case 'return_throw':
    case 'return_to_keeper':
      return playFielderThrowSound(win);
    case 'throw_caught':
    case 'keeper_take':
    case 'keeper_received':
      return playKeeperGatherSound(win);
    case 'bouncer_duck':
      return playBouncerWhooshSound(win);
    case 'near_miss_gasp':
    case 'catch_dropped':
      return playNearMissGaspSound(win);
    case 'hat_trick_tension':
    case 'hat_trick_ball':
      return playTensionPulseSound(0.85, win);
    case 'close_chase_tension':
    case 'close_chase':
      return playTensionPulseSound(0.7, win);
    case 'milestone_50': {
      const roar = playMilestoneRoarSound(50, win);
      playLedFanfarePulseSound('milestone', win);
      return roar;
    }
    case 'milestone_100': {
      const roar = playMilestoneRoarSound(100, win);
      playLedFanfarePulseSound('milestone', win);
      return roar;
    }
    case 'practice_cue':
      return playPracticeCueSound(win);
    case 'practice_success':
      return playPracticeSuccessSound(event.ballIndex, win);
    case 'replay_start':
    case 'replay_whoosh':
      return playReplayWhooshSound(win);
    case 'milestone':
    case 'stage_won':
      return playCrowdCheerSound({ kind: 'milestone' }, win);
    default:
      return false;
  }
}

export const SPEAKER_VOICE_PROFILES = Object.freeze({
  storyteller: Object.freeze({
    speakerId: 'storyteller',
    rate: 0.96,
    pitch: 0.94,
    volume: 0.94,
    preferredLocales: Object.freeze(['en-gb', 'en-au', 'en-in', 'en-us']),
    fallbackLang: 'en-GB',
  }),
  tactician: Object.freeze({
    speakerId: 'tactician',
    rate: 1.02,
    pitch: 0.97,
    volume: 0.92,
    preferredLocales: Object.freeze(['en-in', 'en-gb', 'en-au', 'en-us']),
    fallbackLang: 'en-IN',
  }),
  hype: Object.freeze({
    speakerId: 'hype',
    rate: 1.09,
    pitch: 1.08,
    volume: 0.96,
    preferredLocales: Object.freeze(['en-au', 'en-gb', 'en-in', 'en-us']),
    fallbackLang: 'en-AU',
  }),
});

const HIGH_PRIORITY_SPEECH_TAGS = new Set(['high', 'wicket', 'six', 'four', 'milestone', 'out']);
const NATURAL_VOICE_HINTS = [
  'natural',
  'neural',
  'google',
  'enhanced',
  'premium',
  'daniel',
  'rishi',
  'karen',
  'oliver',
  'arthur',
  'lee',
  'samantha',
];

function resolveSpeakerVoiceProfile(speaker = 'storyteller') {
  const key = String(speaker || 'storyteller').trim().toLowerCase();
  if (key === 'hype' || key.includes('tariq')) return SPEAKER_VOICE_PROFILES.hype;
  if (key === 'tactician' || key.includes('vikram')) return SPEAKER_VOICE_PROFILES.tactician;
  return SPEAKER_VOICE_PROFILES.storyteller;
}

/**
 * Selects the best natural English sports broadcast voice from `speechSynthesis.getVoices()`
 * matching the commentator persona (`en-GB`, `en-AU`, `en-IN`, `en-US`).
 */
export function selectCricketCommentaryVoice(voices = [], speaker = 'storyteller') {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const profile = resolveSpeakerVoiceProfile(speaker);
  const englishVoices = voices.filter((v) => {
    const lang = String(v?.lang || '').trim().toLowerCase();
    return lang.startsWith('en');
  });
  if (englishVoices.length === 0) {
    return null;
  }

  let bestVoice = englishVoices[0];
  let bestScore = -Infinity;
  for (const voice of englishVoices) {
    const lang = String(voice?.lang || '').trim().toLowerCase().replace(/_/g, '-');
    const name = String(voice?.name || '').trim().toLowerCase();
    let score = 0;

    const localeIdx = profile.preferredLocales.findIndex((loc) => lang === loc || lang.startsWith(`${loc}-`));
    if (localeIdx >= 0) {
      score += (profile.preferredLocales.length - localeIdx) * 25;
    } else if (lang.startsWith('en')) {
      score += 10;
    }

    for (const hint of NATURAL_VOICE_HINTS) {
      if (name.includes(hint)) {
        score += 12;
        break;
      }
    }
    if (voice?.localService === false) {
      score += 4;
    }
    if (voice?.default) {
      score += 2;
    }

    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }
  return bestVoice;
}

/**
 * Immediately stops any active or queued Web Speech broadcast commentary.
 * Safely no-ops and returns `false` when `speechSynthesis` is unavailable.
 */
export function stopCricketCommentarySpeech(win = typeof window !== 'undefined' ? window : null) {
  const synth = win?.speechSynthesis || null;
  if (!synth || typeof synth.cancel !== 'function') {
    return false;
  }
  try {
    synth.cancel();
    return true;
  } catch {
    return false;
  }
}

/**
 * Speaks TV broadcast cricket commentary aloud using `window.speechSynthesis` + `SpeechSynthesisUtterance`.
 * - Selects natural English sports voices (`en-GB`, `en-AU`, `en-IN`, `en-US`) when available
 * - Varies pitch & rate subtly across `storyteller`, `tactician`, and `hype`
 * - Cancels stale speech on high-priority events (`wicket`, `six`, `four`, `milestone`, `high`)
 * - Immediately cancels speech and returns `false` when muted
 * - Safely no-ops when `speechSynthesis` or `SpeechSynthesisUtterance` is unsupported
 */
export function speakCricketCommentary(
  text,
  { speaker = 'storyteller', priority = 'normal', isMuted = false, win: optWin } = {},
  win = typeof window !== 'undefined' ? window : null
) {
  const targetWin = optWin !== undefined ? optWin : win;
  if (Boolean(isMuted) || isSoundMuted(targetWin)) {
    stopCricketCommentarySpeech(targetWin);
    return false;
  }

  const cleanedText = String(text ?? '')
    .replace(/!+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleanedText) {
    return false;
  }

  const synth = targetWin?.speechSynthesis || null;
  const UtteranceCtor =
    targetWin?.SpeechSynthesisUtterance ||
    (typeof SpeechSynthesisUtterance === 'function' ? SpeechSynthesisUtterance : null);
  if (!synth || typeof synth.speak !== 'function' || typeof UtteranceCtor !== 'function') {
    return false;
  }

  const normPriority = String(priority || 'normal').trim().toLowerCase();
  const isHighPriority = HIGH_PRIORITY_SPEECH_TAGS.has(normPriority);
  const isLowPriority = normPriority === 'low';

  if (isLowPriority && (Boolean(synth.speaking) || Boolean(synth.pending))) {
    return false;
  }

  try {
    if (isHighPriority || Boolean(synth.pending)) {
      if (typeof synth.cancel === 'function') {
        synth.cancel();
      }
    }

    const profile = resolveSpeakerVoiceProfile(speaker);
    const utterance = new UtteranceCtor(cleanedText);
    utterance.rate = profile.rate;
    utterance.pitch = profile.pitch;
    utterance.volume = profile.volume;

    const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
    const selectedVoice = selectCricketCommentaryVoice(voices, profile.speakerId);
    if (selectedVoice) {
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang || profile.fallbackLang;
    } else {
      utterance.lang = profile.fallbackLang;
    }

    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function resetCricketAudioForTest(win = typeof window !== 'undefined' ? window : null) {
  stopCricketCommentarySpeech(win);
  cricketAudioCtx = null;
  cachedWhiteBuffer = null;
  cachedPinkBuffer = null;
}
