import {
  bankPressYourLuck,
  bustPressYourLuck,
  computeComebackAssist,
  computeSynergyMultiplier,
  createComboMeter,
  createDualUseEnergy,
  createPowerSpike,
  createPressYourLuckPot,
  earnEnergy,
  evaluatePerfectTiming,
  evaluateRiskReward,
  evaluateSessionPacing,
  evaluateToolUnlocks,
  registerComboHit,
  resolveSystemCollision,
  rollPickOneOfThree,
  spendEnergy,
  stepPressYourLuck,
  triggerPowerSpike,
} from './gameFeelMechanics.js';

export const DIFFICULTIES = Object.freeze({
  easy: Object.freeze({
    key: 'easy',
    label: 'Easy',
    tileCount: 2,
    maxAttempts: 1,
    minDist: 110,
    maxDist: 450,
    basePoints: 50,
    visibleChannels: 3,
  }),
  medium: Object.freeze({
    key: 'medium',
    label: 'Medium',
    tileCount: 4,
    maxAttempts: 2,
    minDist: 60,
    maxDist: 165,
    basePoints: 100,
    visibleChannels: 1,
  }),
  hard: Object.freeze({
    key: 'hard',
    label: 'Hard',
    tileCount: 6,
    maxAttempts: 2,
    minDist: 32,
    maxDist: 115,
    basePoints: 160,
    visibleChannels: 0,
  }),
});

const DAILY_EPOCH_MS = Date.UTC(2026, 11, 1); // 2026-12-01
const localRounds = new Map();

export function redmeanDistance(c1, c2) {
  const rMean = (c1.r + c2.r) / 2;
  const dr = c1.r - c2.r;
  const dg = c1.g - c2.g;
  const db = c1.b - c2.b;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db
  );
}

const MAX_REDMEAN_DISTANCE = redmeanDistance({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 });

/**
 * Computes perceptual proximity percentage (0..99) and directional channel tip
 * comparing a player's guessed RGB color against the target RGB color.
 */
export function computeColorProximity(guessRgb, targetRgb) {
  if (!guessRgb || !targetRgb) {
    return { matchPct: 0, tip: '' };
  }
  const g = {
    r: Number(guessRgb.r) || 0,
    g: Number(guessRgb.g) || 0,
    b: Number(guessRgb.b) || 0,
  };
  const t = {
    r: Number(targetRgb.r) || 0,
    g: Number(targetRgb.g) || 0,
    b: Number(targetRgb.b) || 0,
  };
  const dist = redmeanDistance(g, t);
  const rawPct = Math.round((1 - dist / MAX_REDMEAN_DISTANCE) * 100);
  const matchPct = Math.max(0, Math.min(99, rawPct));

  const deltas = [
    { name: 'Red', delta: t.r - g.r },
    { name: 'Green', delta: t.g - g.g },
    { name: 'Blue', delta: t.b - g.b },
  ];
  let primary = deltas[0];
  for (let i = 1; i < deltas.length; i += 1) {
    if (Math.abs(deltas[i].delta) > Math.abs(primary.delta)) {
      primary = deltas[i];
    }
  }

  if (primary.delta === 0) {
    return { matchPct, tip: `${matchPct}% close — almost identical` };
  }
  const direction = primary.delta > 0 ? `needed more ${primary.name}` : `too much ${primary.name}`;
  return {
    matchPct,
    tip: `${matchPct}% close — ${direction}`,
  };
}

export function rgbToPercentage(rgb) {
  return {
    r: Math.round((rgb.r / 255) * 100),
    g: Math.round((rgb.g / 255) * 100),
    b: Math.round((rgb.b / 255) * 100),
  };
}

export function getChannelStrengthMeta(value = 0) {
  const ratio = Math.max(0, Math.min(1, Number(value || 0) / 255));
  if (ratio >= 0.82) return { pips: 5, label: 'Full' };
  if (ratio >= 0.62) return { pips: 4, label: 'Rich' };
  if (ratio >= 0.38) return { pips: 3, label: 'Medium' };
  if (ratio >= 0.16) return { pips: 2, label: 'Light' };
  return { pips: 1, label: 'Trace' };
}

export function getFriendlyColorName(rgb = { r: 128, g: 128, b: 128 }) {
  const r = Math.max(0, Math.min(255, Number(rgb?.r) || 0)) / 255;
  const g = Math.max(0, Math.min(255, Number(rgb?.g) || 0)) / 255;
  const b = Math.max(0, Math.min(255, Number(rgb?.b) || 0)) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0 || d / (1 - Math.abs(2 * l - 1) || 1) < 0.14) {
    if (l >= 0.82) return 'Pearl Mist';
    if (l <= 0.24) return 'Deep Slate';
    return l >= 0.56 ? 'Warm Sand' : 'Deep Slate';
  }

  let h = 0;
  if (max === r) {
    h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  } else if (max === g) {
    h = ((b - r) / d + 2) * 60;
  } else {
    h = ((r - g) / d + 4) * 60;
  }
  const s = d / (1 - Math.abs(2 * l - 1) || 1);

  if (s < 0.42 && h >= 20 && h <= 58 && l >= 0.5) return 'Warm Sand';
  if (h >= 335) {
    return l >= 0.64 ? 'Blush Pink' : 'Ruby Glow';
  }
  if (h < 14) {
    return l >= 0.56 ? 'Warm Coral' : 'Ruby Glow';
  }
  if (h < 32) return 'Warm Coral';
  if (h < 46) return 'Sunset Amber';
  if (h < 68) return 'Golden Lemon';
  if (h < 115) return 'Meadow Lime';
  if (h < 162) return 'Mint Leaf';
  if (h < 194) return 'Ocean Teal';
  if (h < 224) return 'Sky Blue';
  if (h < 258) return 'Cobalt Indigo';
  if (h < 296) return 'Soft Violet';
  return 'Berry Rose';
}

export function rgbToHex(rgb) {
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

export function rgbKey(rgb) {
  return `${rgb.r},${rgb.g},${rgb.b}`;
}

export function getIstDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date);
}

export function getDailyDayNumber(dateKey = getIstDateKey()) {
  const [y, m, d] = String(dateKey).split('-').map(Number);
  if (!y || !m || !d) return 1;
  const targetMs = Date.UTC(y, m - 1, d);
  return Math.max(1, Math.floor((targetMs - DAILY_EPOCH_MS) / 86400000) + 1);
}

export function getDailyDifficulty(dailyIndex = 0) {
  if (dailyIndex === 0) return 'easy';
  if (dailyIndex <= 2) return 'medium';
  return 'hard';
}

export function createSeededRng(seedStr) {
  let h = 2166136261;
  const str = String(seedStr || 'color-tile');
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomChannelValue(rng, min = 24, max = 236) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function randomRgb(rng) {
  return {
    r: randomChannelValue(rng),
    g: randomChannelValue(rng),
    b: randomChannelValue(rng),
  };
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function generateDistractor(target, existingKeys, cfg, rng) {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    const candidate =
      attempt < 160 && cfg.maxDist < 220
        ? {
            r: clampByte(target.r + (rng() * 2 - 1) * (cfg.maxDist * 0.72)),
            g: clampByte(target.g + (rng() * 2 - 1) * (cfg.maxDist * 0.62)),
            b: clampByte(target.b + (rng() * 2 - 1) * (cfg.maxDist * 0.72)),
          }
        : randomRgb(rng);

    const key = rgbKey(candidate);
    if (existingKeys.has(key)) continue;
    const dist = redmeanDistance(target, candidate);
    if (dist >= cfg.minDist && dist <= cfg.maxDist) {
      return candidate;
    }
  }

  // Bounded deterministic fallback so generation never loops infinitely
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const offset = 28 + attempt * 3;
    const candidate = {
      r: clampByte((target.r + (attempt % 2 === 0 ? offset : -offset)) % 256),
      g: clampByte((target.g + (attempt % 3 === 0 ? -offset : offset)) % 256),
      b: clampByte((target.b + (attempt % 5 === 0 ? offset : -Math.round(offset / 2))) % 256),
    };
    const key = rgbKey(candidate);
    if (!existingKeys.has(key) && redmeanDistance(target, candidate) >= 18) {
      return candidate;
    }
  }

  // Final deterministic unique guarantee
  for (let r = 20; r <= 240; r += 30) {
    const candidate = { r, g: (target.g + 60) % 250, b: (target.b + 90) % 250 };
    if (!existingKeys.has(rgbKey(candidate))) return candidate;
  }
  return { r: 255 - target.r, g: 255 - target.g, b: 255 - target.b };
}

function shuffleWithRng(items, rng) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateLocalRound({
  mode = 'classic',
  difficulty = 'easy',
  dailyIndex = 0,
  dateKey = getIstDateKey(),
  rng: customRng,
} = {}) {
  const effectiveDifficulty = mode === 'daily' ? getDailyDifficulty(dailyIndex) : difficulty;
  const cfg = DIFFICULTIES[effectiveDifficulty] || DIFFICULTIES.easy;
  const rng =
    customRng ||
    (mode === 'daily' ? createSeededRng(`${dateKey}:puzzle:${dailyIndex}`) : Math.random);

  const target = randomRgb(rng);
  const existingKeys = new Set([rgbKey(target)]);
  const rawTiles = [{ rgb: target, isTarget: true }];

  for (let i = 1; i < cfg.tileCount; i += 1) {
    const distractor = generateDistractor(target, existingKeys, cfg, rng);
    existingKeys.add(rgbKey(distractor));
    rawTiles.push({ rgb: distractor, isTarget: false });
  }

  const shuffled = shuffleWithRng(rawTiles, rng);
  const tiles = shuffled.map((item, idx) => ({
    id: `tile-${idx + 1}`,
    rgb: item.rgb,
  }));
  const correctIndex = shuffled.findIndex((item) => item.isTarget);
  const correctTileId = tiles[correctIndex].id;

  const pct = rgbToPercentage(target);
  const channelOrder = ['red', 'green', 'blue'];
  const visibleSet = new Set();
  if (cfg.visibleChannels >= 3) {
    channelOrder.forEach((c) => visibleSet.add(c));
  } else if (cfg.visibleChannels === 1) {
    const picked = channelOrder[Math.floor(rng() * channelOrder.length)];
    visibleSet.add(picked);
  }

  const clue = {
    channels: [
      { channel: 'red', value: target.r, percentage: pct.r, showPercentage: visibleSet.has('red') },
      { channel: 'green', value: target.g, percentage: pct.g, showPercentage: visibleSet.has('green') },
      { channel: 'blue', value: target.b, percentage: pct.b, showPercentage: visibleSet.has('blue') },
    ],
  };

  const roundId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const issuedAt = Date.now();

  localRounds.set(roundId, {
    roundId,
    mode,
    difficulty: cfg.key,
    dailyDate: mode === 'daily' ? dateKey : null,
    dailyIndex: mode === 'daily' ? dailyIndex : null,
    maxAttempts: cfg.maxAttempts,
    attemptsUsed: 0,
    hintUsed: false,
    hintSource: 'free',
    doublePoints: false,
    rewardClaimed: false,
    completed: false,
    eliminatedTileIds: [],
    correctTileId,
    targetRgb: target,
    clue,
    tiles,
    issuedAt,
  });

  return {
    roundId,
    mode,
    difficulty: cfg.key,
    dailyDate: mode === 'daily' ? dateKey : null,
    dailyIndex: mode === 'daily' ? dailyIndex : null,
    maxAttempts: cfg.maxAttempts,
    clue,
    tiles,
    issuedAt,
    isLocal: true,
  };
}

export function requestLocalHint(roundId, { source = 'free' } = {}) {
  const round = localRounds.get(roundId);
  if (!round) {
    const err = new Error('Round not found');
    err.code = 'ROUND_NOT_FOUND';
    throw err;
  }
  if (round.completed) {
    const err = new Error('Round already completed');
    err.code = 'ROUND_ALREADY_COMPLETED';
    throw err;
  }
  if (round.hintUsed) {
    const err = new Error('Hint already used');
    err.code = 'HINT_ALREADY_USED';
    throw err;
  }

  round.hintUsed = true;
  round.hintSource = source;

  if (round.tiles.length <= 2) {
    const hidden = round.clue.channels.find((c) => !c.showPercentage) || round.clue.channels[0];
    return {
      roundId,
      eliminatedTileIds: [],
      revealedChannel: {
        channel: hidden.channel,
        percentage: hidden.percentage,
      },
    };
  }

  const eliminateCount = Math.max(1, Math.floor((round.tiles.length - 1) / 2));
  const candidates = round.tiles.filter(
    (t) => t.id !== round.correctTileId && !round.eliminatedTileIds.includes(t.id)
  );
  const newlyEliminated = candidates.slice(0, eliminateCount).map((t) => t.id);
  round.eliminatedTileIds.push(...newlyEliminated);

  return {
    roundId,
    eliminatedTileIds: newlyEliminated,
    revealedChannel: null,
  };
}

export function claimLocalReward(roundId, { rewardType = 'double_points', streak = 0 } = {}) {
  if (rewardType === 'streak_revive') {
    if (streak < 1) {
      const err = new Error('Streak must be at least 1 to revive');
      err.code = 'STREAK_TOO_LOW';
      throw err;
    }
    return { granted: true, rewardType, restoredStreak: streak };
  }
  const round = localRounds.get(roundId);
  if (!round) {
    const err = new Error('Round not found');
    err.code = 'ROUND_NOT_FOUND';
    throw err;
  }
  if (round.completed) {
    const err = new Error('Round already completed');
    err.code = 'ROUND_ALREADY_COMPLETED';
    throw err;
  }
  if (round.rewardClaimed) {
    const err = new Error('Reward already claimed');
    err.code = 'REWARD_ALREADY_CLAIMED';
    throw err;
  }
  round.rewardClaimed = true;
  round.doublePoints = true;
  return { granted: true, rewardType: 'double_points', doublePoints: true };
}

export function computeLocalPoints({
  difficulty = 'easy',
  attemptsUsed = 1,
  elapsedMs = 2000,
  streak = 1,
  hintUsed = false,
  hintSource = 'free',
  doublePoints = false,
}) {
  const cfg = DIFFICULTIES[difficulty] || DIFFICULTIES.easy;
  const attemptMult = attemptsUsed <= 1 ? 1.0 : 0.6;
  const clampedMs = Math.max(500, Math.min(5000, elapsedMs));
  const speedBonus = Math.round(((5000 - clampedMs) / 4500) * 25);
  const streakMult = Math.min(2.0, 1 + Math.max(0, streak - 1) * 0.1);
  const waivePenalty =
    hintSource === 'rewarded_ad' ||
    hintSource === 'rewarded_video' ||
    hintSource === 'vault_hint';
  const hintMult = hintUsed && !waivePenalty ? 0.7 : 1.0;
  const doubleMult = doublePoints ? 2 : 1;
  return Math.max(
    5,
    Math.round((cfg.basePoints * attemptMult + speedBonus) * streakMult * hintMult * doubleMult)
  );
}

export function submitLocalGuess(roundId, tileId, { streak = 0, now = Date.now() } = {}) {
  const round = localRounds.get(roundId);
  if (!round) {
    const err = new Error('Round not found');
    err.code = 'ROUND_NOT_FOUND';
    throw err;
  }
  if (round.completed) {
    const err = new Error('Round already completed');
    err.code = 'ROUND_ALREADY_COMPLETED';
    throw err;
  }
  const tile = round.tiles.find((t) => t.id === tileId);
  if (!tile || round.eliminatedTileIds.includes(tileId)) {
    const err = new Error('Invalid tile selection');
    err.code = 'INVALID_TILE';
    throw err;
  }

  round.attemptsUsed += 1;
  const correct = tileId === round.correctTileId;

  if (!correct && round.attemptsUsed < round.maxAttempts) {
    round.eliminatedTileIds.push(tileId);
    return {
      correct: false,
      gameOver: false,
      attemptsUsed: round.attemptsUsed,
      attemptsRemaining: round.maxAttempts - round.attemptsUsed,
      guessedTile: {
        id: tile.id,
        rgb: tile.rgb,
        percentage: rgbToPercentage(tile.rgb),
      },
    };
  }

  round.completed = true;
  const nextStreak = correct ? streak + 1 : 0;
  const pointsAwarded = correct
    ? computeLocalPoints({
        difficulty: round.difficulty,
        attemptsUsed: round.attemptsUsed,
        elapsedMs: now - round.issuedAt,
        streak: nextStreak,
        hintUsed: round.hintUsed,
        hintSource: round.hintSource,
        doublePoints: round.doublePoints,
      })
    : 0;

  return {
    correct,
    gameOver: true,
    attemptsUsed: round.attemptsUsed,
    pointsAwarded,
    streak: nextStreak,
    guessedTile: {
      id: tile.id,
      rgb: tile.rgb,
      percentage: rgbToPercentage(tile.rgb),
    },
    revealedAnswer: {
      tileId: round.correctTileId,
      rgb: round.targetRgb,
      hex: rgbToHex(round.targetRgb),
      percentage: rgbToPercentage(round.targetRgb),
    },
    stats: null,
  };
}

export function clearLocalRounds() {
  localRounds.clear();
}

export function normalizeDailyResults(raw) {
  if (Array.isArray(raw)) {
    return [0, 1, 2, 3, 4].map((i) => raw[i] ?? null);
  }
  if (raw && typeof raw === 'object') {
    return [0, 1, 2, 3, 4].map((i) => raw[String(i)] ?? raw[i] ?? null);
  }
  return [null, null, null, null, null];
}

export function buildDailyShareText({ dayNumber = 1, results = [], totalScore = 0 } = {}) {
  const normalized = normalizeDailyResults(results);
  const cells = [];
  for (let i = 0; i < 5; i += 1) {
    const item = normalized[i];
    if (!item) {
      cells.push('⬜');
    } else if (item.correct) {
      cells.push(item.attemptsUsed <= 1 ? '🟩' : '🟨');
    } else {
      cells.push('🟥');
    }
  }
  const solvedCount = normalized.filter((r) => r && r.correct).length;
  return [
    `Two Minute Break · Color Tile Daily #${dayNumber} · ${solvedCount}/5 (${totalScore} pts)`,
    cells.join(''),
    'https://games.rajchandra.me/daily/',
  ].join('\n');
}

/**
 * Shared 20-mechanics session state for Color Tile (Classic / Daily / Blitz).
 * Keeps existing computeLocalPoints / submitLocalGuess contracts 100% intact.
 */
export function createColorMechanicsState({ mode = 'classic', bestScore = 0 } = {}) {
  return {
    mode,
    pot: createPressYourLuckPot({ baseStep: 15, maxStepMultiplier: 16 }),
    combo: createComboMeter({ decaySec: 6, maxMultiplier: 5, maxRepeatSameMove: 5 }),
    energy: createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 }),
    shieldActive: false,
    powerSpike: createPowerSpike({ durationSec: 10, warningSec: 3 }),
    volatileActive: false,
    ownedPerks: [],
    pendingPerkChoices: null,
    synergy: computeSynergyMultiplier([]),
    unlockedTools: [],
    winsInRun: 0,
    pacing: evaluateSessionPacing(0),
    lastTiming: null,
    lastReaction: null,
    comeback: computeComebackAssist({ currentScore: 0, targetOrBest: bestScore }),
  };
}

export function evaluateColorMatchMechanics(
  mechState,
  {
    correct = false,
    elapsedMs = 2000,
    difficulty = 'easy',
    streak = 0,
    volatile = false,
    scoreAfter = 0,
    bestScore = 0,
    rng = Math.random,
  } = {}
) {
  const base = mechState || createColorMechanicsState();
  const synergy = base.synergy || computeSynergyMultiplier(base.ownedPerks || []);

  if (!correct) {
    if (base.shieldActive) {
      return {
        state: {
          ...base,
          shieldActive: false,
          volatileActive: false,
          lastTiming: { tier: 'miss', multiplier: 0, label: 'Shielded' },
        },
        bonusPoints: 0,
        shieldConsumed: true,
        timing: { tier: 'miss', multiplier: 0, label: 'Shielded' },
        offeredPerks: false,
      };
    }
    const bustedPot = bustPressYourLuck(base.pot);
    return {
      state: {
        ...base,
        pot: bustedPot,
        volatileActive: false,
        lastTiming: { tier: 'miss', multiplier: 0, label: 'Miss' },
        comeback: computeComebackAssist({ currentScore: scoreAfter, targetOrBest: bestScore }),
      },
      bonusPoints: 0,
      shieldConsumed: false,
      timing: { tier: 'miss', multiplier: 0, label: 'Miss' },
      offeredPerks: false,
    };
  }

  // #4 Perfect Timing: fast-match precision window
  const offsetFromIdealMs = Math.max(0, Number(elapsedMs || 0) - 1600);
  const timing = evaluatePerfectTiming(offsetFromIdealMs, {
    perfectWindowMs: 450,
    goodWindowMs: 1800,
  });

  // #1 Risk & Reward: volatile double-or-nothing swatch
  const riskEval = evaluateRiskReward({
    risky: Boolean(volatile || base.volatileActive),
    basePoints: timing.tier === 'perfect' ? 35 : 10,
    riskMultiplier: 3,
    safeMultiplier: 1,
  });

  const nextPot = stepPressYourLuck(base.pot, volatile || base.volatileActive ? 30 : 15);
  const nextCombo = registerComboHit(base.combo, `${difficulty}-${timing.tier}`);
  const nextEnergy = earnEnergy(base.energy, timing.tier === 'perfect' ? 28 : 18);
  const nextWins = (base.winsInRun || 0) + 1;

  let nextReaction = base.lastReaction;
  if (base.powerSpike?.active || timing.tier === 'perfect') {
    const react = resolveSystemCollision(
      volatile || base.volatileActive ? 'fire' : 'spark',
      base.powerSpike?.active ? 'oil' : 'wind'
    );
    if (react.collided) nextReaction = react;
  }

  const spikeMult = base.powerSpike?.active ? 2 : 1;
  const bonusPoints = Math.round(
    (riskEval.points + (timing.tier === 'perfect' ? 25 : 0)) *
      spikeMult *
      synergy.multiplier *
      (nextReaction?.collided ? nextReaction.multiplier : 1)
  );

  const toolEval = evaluateToolUnlocks(scoreAfter + bonusPoints, base.unlockedTools || []);
  const shouldOfferPerks =
    nextWins > 0 &&
    nextWins % 4 === 0 &&
    (base.ownedPerks || []).length < 3 &&
    !base.pendingPerkChoices;
  const nextPendingPerks = shouldOfferPerks
    ? rollPickOneOfThree((base.ownedPerks || []).map((p) => p.id), rng)
    : base.pendingPerkChoices || null;

  return {
    state: {
      ...base,
      pot: nextPot,
      combo: nextCombo,
      energy: nextEnergy,
      volatileActive: false,
      winsInRun: nextWins,
      unlockedTools: toolEval.unlocked.map((t) => t.id),
      pendingPerkChoices: nextPendingPerks,
      pacing: evaluateSessionPacing(nextWins * 6),
      lastTiming: timing,
      lastReaction: nextReaction,
      comeback: computeComebackAssist({
        currentScore: scoreAfter + bonusPoints,
        targetOrBest: bestScore,
      }),
    },
    bonusPoints,
    shieldConsumed: false,
    timing,
    offeredPerks: shouldOfferPerks,
  };
}

export function bankColorPot(mechState) {
  if (!mechState || !mechState.pot || mechState.pot.unbanked <= 0) {
    return { state: mechState, banked: 0 };
  }
  const nextPot = bankPressYourLuck(mechState.pot);
  return {
    state: { ...mechState, pot: nextPot },
    banked: nextPot.bankedDelta || 0,
  };
}

export function spendColorEnergy(mechState, mode = 'survive') {
  if (!mechState || !mechState.energy) return { state: mechState, spent: false };
  const res = spendEnergy(mechState.energy, mode);
  if (!res.spent) return { state: mechState, spent: false };
  if (mode === 'survive') {
    return {
      spent: true,
      mode: 'survive',
      state: { ...mechState, energy: res.state, shieldActive: true },
    };
  }
  return {
    spent: true,
    mode: 'overdrive',
    state: {
      ...mechState,
      energy: res.state,
      powerSpike: triggerPowerSpike(
        mechState.powerSpike || createPowerSpike({ durationSec: 10, warningSec: 3 })
      ),
    },
  };
}

export function applyColorPerk(mechState, perk) {
  if (!mechState || !perk) return mechState;
  const ownedPerks = [...(mechState.ownedPerks || []), perk];
  return {
    ...mechState,
    ownedPerks,
    synergy: computeSynergyMultiplier(ownedPerks),
    pendingPerkChoices: null,
  };
}
