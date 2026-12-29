import {
  bankPressYourLuck,
  bustPressYourLuck,
  computeComebackAssist,
  computeSynergyMultiplier,
  createClosingSpace,
  createComboMeter,
  createDualUseEnergy,
  createPowerSpike,
  createPressYourLuckPot,
  earnEnergy,
  evaluateHiddenShortcut,
  evaluatePerfectTiming,
  evaluateRiskReward,
  evaluateSessionPacing,
  evaluateToolUnlocks,
  registerComboHit,
  resolveSystemCollision,
  rollPickOneOfThree,
  spendEnergy,
  stepPressYourLuck,
  tickClosingSpace,
  tickComboMeter,
  tickPowerSpike,
  triggerPowerSpike,
} from '../gameFeelMechanics.js';

export const STACK_PALETTE = Object.freeze([
  '#C96D4B',
  '#D99152',
  '#D4AE5E',
  '#7BA37F',
  '#2D6A4F',
  '#4B838E',
  '#7C7297',
  '#B85C52',
]);

export const STACK_MODES = Object.freeze({
  zen: Object.freeze({
    key: 'zen',
    label: 'Zen',
    description: 'Gentle rhythm with forgiving snap',
    baseSize: 2.6,
    slabHeight: 0.42,
    baseSpeed: 2.35,
    speedStep: 0.055,
    maxSpeed: 4.8,
    perfectThreshold: 0.14,
    widenBonus: 0.14,
    widenInterval: 5,
    scoreMultiplier: 1,
    swingRange: 3.1,
  }),
  precision: Object.freeze({
    key: 'precision',
    label: 'Precision',
    description: 'Crisper pace, tighter snap, 1.5x score',
    baseSize: 2.4,
    slabHeight: 0.42,
    baseSpeed: 2.95,
    speedStep: 0.075,
    maxSpeed: 5.8,
    perfectThreshold: 0.09,
    widenBonus: 0.1,
    widenInterval: 5,
    scoreMultiplier: 1.5,
    swingRange: 3.2,
  }),
});

export function getStackMode(mode = 'zen') {
  return STACK_MODES[mode] || STACK_MODES.zen;
}

export function getSlabColorForFloor(floor = 0) {
  const safeFloor = Math.max(0, Math.floor(Number(floor) || 0));
  return STACK_PALETTE[safeFloor % STACK_PALETTE.length];
}

export function isPerfectDrop(offset, threshold = STACK_MODES.zen.perfectThreshold) {
  return Math.abs(Number(offset) || 0) <= Math.max(0, Number(threshold) || 0);
}

export function computeOverlapSlice(prevSlab, currentSlab, axis = 'x') {
  const safeAxis = axis === 'z' ? 'z' : 'x';
  const isX = safeAxis === 'x';
  const prevCenter = isX ? Number(prevSlab?.x) || 0 : Number(prevSlab?.z) || 0;
  const prevLen = isX ? Number(prevSlab?.width) || 0 : Number(prevSlab?.depth) || 0;
  const currCenter = isX ? Number(currentSlab?.x) || 0 : Number(currentSlab?.z) || 0;
  const currLen = isX ? Number(currentSlab?.width) || 0 : Number(currentSlab?.depth) || 0;

  const prevMin = prevCenter - prevLen / 2;
  const prevMax = prevCenter + prevLen / 2;
  const currMin = currCenter - currLen / 2;
  const currMax = currCenter + currLen / 2;

  const overlapMin = Math.max(prevMin, currMin);
  const overlapMax = Math.min(prevMax, currMax);
  const overlapLen = overlapMax - overlapMin;

  if (overlapLen <= 0.02) {
    return {
      hit: false,
      overlapWidth: isX ? 0 : Number(currentSlab?.width) || 0,
      overlapDepth: isX ? Number(currentSlab?.depth) || 0 : 0,
      placedX: Number(currentSlab?.x) || 0,
      placedZ: Number(currentSlab?.z) || 0,
      debris: {
        x: Number(currentSlab?.x) || 0,
        z: Number(currentSlab?.z) || 0,
        width: Number(currentSlab?.width) || 0,
        depth: Number(currentSlab?.depth) || 0,
        vx: isX ? (currCenter >= prevCenter ? 1.3 : -1.3) : 0,
        vz: isX ? 0 : currCenter >= prevCenter ? 1.3 : -1.3,
      },
    };
  }

  const placedCenter = (overlapMin + overlapMax) / 2;
  const cutLen = currLen - overlapLen;
  let debris = null;

  if (cutLen > 0.002) {
    const sign = currCenter >= prevCenter ? 1 : -1;
    const debrisCenter = sign > 0 ? overlapMax + cutLen / 2 : overlapMin - cutLen / 2;
    debris = {
      x: isX ? debrisCenter : Number(currentSlab?.x) || 0,
      z: isX ? Number(currentSlab?.z) || 0 : debrisCenter,
      width: isX ? cutLen : Number(currentSlab?.width) || 0,
      depth: isX ? Number(currentSlab?.depth) || 0 : cutLen,
      vx: isX ? sign * 1.45 : 0,
      vz: isX ? 0 : sign * 1.45,
    };
  }

  return {
    hit: true,
    overlapWidth: isX ? overlapLen : Number(currentSlab?.width) || 0,
    overlapDepth: isX ? Number(currentSlab?.depth) || 0 : overlapLen,
    placedX: isX ? placedCenter : Number(currentSlab?.x) || 0,
    placedZ: isX ? Number(currentSlab?.z) || 0 : placedCenter,
    debris,
  };
}

export function createInitialStackState(mode = 'zen', bestScore = 0) {
  const cfg = getStackMode(mode);
  const baseSlab = {
    id: 0,
    floor: 0,
    x: 0,
    z: 0,
    width: cfg.baseSize,
    depth: cfg.baseSize,
    height: cfg.slabHeight,
    colorHex: getSlabColorForFloor(0),
  };

  return {
    mode: cfg.key,
    status: 'ready', // 'ready' | 'playing' | 'gameover'
    stack: [baseSlab],
    current: {
      id: 1,
      floor: 1,
      axis: 'x',
      x: -cfg.swingRange,
      z: 0,
      width: cfg.baseSize,
      depth: cfg.baseSize,
      height: cfg.slabHeight,
      dir: 1,
      speed: cfg.baseSpeed,
      colorHex: getSlabColorForFloor(1),
      isGoldBonus: false,
      hasGlintShortcut: false,
    },
    debris: [],
    floor: 0,
    score: 0,
    bestScore: Math.max(0, Number(bestScore) || 0),
    perfectStreak: 0,
    maxPerfectStreak: 0,
    lastDrop: null,
    gameOver: false,
    elapsedSec: 0,
    pot: createPressYourLuckPot({ baseStep: 15, maxStepMultiplier: 16 }),
    combo: createComboMeter({ decaySec: 3.4, maxMultiplier: 5, maxRepeatSameMove: 5 }),
    energy: createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 }),
    stabilizeActive: false,
    powerSpike: createPowerSpike({ durationSec: 9, warningSec: 3 }),
    ownedPerks: [],
    pendingPerkChoices: null,
    synergy: computeSynergyMultiplier([]),
    unlockedTools: [],
    closingSpace: createClosingSpace({ initialRadius: 1, announceLeadSec: 8 }),
    pacing: evaluateSessionPacing(0),
    shortcutsTaken: 0,
    lastReaction: null,
    comeback: computeComebackAssist({ currentScore: 0, targetOrBest: Math.max(0, Number(bestScore) || 0) }),
  };
}

export function bankStackPot(state) {
  if (!state || !state.pot || state.pot.unbanked <= 0) return state;
  const nextPot = bankPressYourLuck(state.pot);
  const banked = nextPot.bankedDelta || 0;
  if (banked <= 0) return state;
  const nextScore = (state.score || 0) + banked;
  return {
    ...state,
    pot: nextPot,
    score: nextScore,
    bestScore: Math.max(state.bestScore || 0, nextScore),
  };
}

export function spendStackEnergy(state, mode = 'survive') {
  if (!state || !state.energy) return { state, spent: false };
  const res = spendEnergy(state.energy, mode);
  if (!res.spent) return { state, spent: false };
  if (mode === 'survive') {
    return {
      spent: true,
      mode: 'survive',
      state: {
        ...state,
        energy: res.state,
        stabilizeActive: true,
      },
    };
  }
  const nextSpike = triggerPowerSpike(
    state.powerSpike || createPowerSpike({ durationSec: 9, warningSec: 3 })
  );
  return {
    spent: true,
    mode: 'overdrive',
    state: {
      ...state,
      energy: res.state,
      powerSpike: nextSpike,
    },
  };
}

export function applyStackPerk(state, perk) {
  if (!state || !perk) return state;
  const ownedPerks = [...(state.ownedPerks || []), perk];
  const synergy = computeSynergyMultiplier(ownedPerks);
  return {
    ...state,
    ownedPerks,
    synergy,
    pendingPerkChoices: null,
  };
}

export function stepStackOscillation(state, dtSec) {
  if (!state || state.status !== 'playing' || !state.current || state.gameOver) {
    return state;
  }

  const cfg = getStackMode(state.mode);
  const dt = Math.min(0.05, Math.max(0, Number(dtSec) || 0));
  if (dt <= 0) return state;

  const curr = state.current;
  const axis = curr.axis === 'z' ? 'z' : 'x';
  let pos = (Number(curr[axis]) || 0) + (curr.dir >= 0 ? 1 : -1) * curr.speed * dt;
  let nextDir = curr.dir >= 0 ? 1 : -1;

  if (pos >= cfg.swingRange) {
    pos = cfg.swingRange;
    nextDir = -1;
  } else if (pos <= -cfg.swingRange) {
    pos = -cfg.swingRange;
    nextDir = 1;
  }

  const nextElapsedSec = (state.elapsedSec || 0) + dt;
  const nextCombo = tickComboMeter(
    state.combo || createComboMeter({ decaySec: 3.4, maxMultiplier: 5, maxRepeatSameMove: 5 }),
    dt
  );
  const nextPowerSpike = tickPowerSpike(
    state.powerSpike || createPowerSpike({ durationSec: 9, warningSec: 3 }),
    dt
  );
  const closingCfg =
    state.closingSpace?.steps ? state.closingSpace : createClosingSpace({ initialRadius: 1, announceLeadSec: 8 });
  const nextClosingSpace = {
    ...closingCfg,
    ...tickClosingSpace(closingCfg, nextElapsedSec),
  };
  const nextPacing = evaluateSessionPacing(nextElapsedSec);

  return {
    ...state,
    elapsedSec: nextElapsedSec,
    combo: nextCombo,
    powerSpike: nextPowerSpike,
    closingSpace: nextClosingSpace,
    pacing: nextPacing,
    current: {
      ...curr,
      [axis]: pos,
      dir: nextDir,
    },
  };
}

export function dropCurrentSlab(state) {
  if (!state || state.gameOver || !state.current) {
    return {
      state,
      placed: null,
      debris: null,
      perfect: false,
      widened: false,
      points: 0,
      gameOver: Boolean(state?.gameOver),
    };
  }

  const cfg = getStackMode(state.mode);
  const prevSlab = state.stack[state.stack.length - 1];
  const curr = state.current;
  const axis = curr.axis === 'z' ? 'z' : 'x';
  const offset = axis === 'x' ? curr.x - prevSlab.x : curr.z - prevSlab.z;
  const offsetMs = (Math.abs(offset) / Math.max(0.5, curr.speed || cfg.baseSpeed)) * 1000;
  const timingEval = evaluatePerfectTiming(offsetMs, { perfectWindowMs: 100, goodWindowMs: 260 });
  const closingTighten = state.closingSpace?.stepIndex ? Math.max(0.75, 1 - state.closingSpace.stepIndex * 0.06) : 1;
  const effectiveThreshold =
    state.stabilizeActive || state.powerSpike?.active
      ? cfg.perfectThreshold * 1.45
      : cfg.perfectThreshold * closingTighten;
  const perfect = isPerfectDrop(offset, effectiveThreshold);

  let placedX = prevSlab.x;
  let placedZ = prevSlab.z;
  let placedWidth = curr.width;
  let placedDepth = curr.depth;
  let nextPerfectStreak = state.perfectStreak || 0;
  let widened = false;
  let points = 0;
  let debrisChunk = null;
  let nextPot = state.pot || createPressYourLuckPot({ baseStep: 15, maxStepMultiplier: 16 });
  let nextCombo = state.combo || createComboMeter({ decaySec: 3.4, maxMultiplier: 5, maxRepeatSameMove: 5 });
  let nextEnergy = state.energy || createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 });
  let nextStabilize = Boolean(state.stabilizeActive);
  const synergy = state.synergy || computeSynergyMultiplier(state.ownedPerks || []);
  const spikeMult = state.powerSpike?.active ? 2 : 1;
  let nextShortcutsTaken = state.shortcutsTaken || 0;
  let nextLastReaction = state.lastReaction || null;
  let shortcutTriggered = false;

  if (perfect) {
    nextPerfectStreak += 1;
    if (nextPerfectStreak % cfg.widenInterval === 0) {
      const nextWidth = Math.min(cfg.baseSize, Number((placedWidth + cfg.widenBonus).toFixed(4)));
      const nextDepth = Math.min(cfg.baseSize, Number((placedDepth + cfg.widenBonus).toFixed(4)));
      widened = nextWidth > placedWidth || nextDepth > placedDepth;
      placedWidth = nextWidth;
      placedDepth = nextDepth;
    }
    const streakBonus = Math.min(nextPerfectStreak, 10) * 5;
    const basePts = Math.round((15 + streakBonus) * cfg.scoreMultiplier);
    const riskEval = evaluateRiskReward({
      risky: Boolean(curr.isGoldBonus),
      basePoints: basePts,
      riskMultiplier: 3,
      safeMultiplier: 1,
    });
    const timingMult = timingEval.tier === 'perfect' && curr.isGoldBonus ? 1.5 : 1;
    nextPot = stepPressYourLuck(nextPot, curr.isGoldBonus ? 30 : 15);
    nextCombo = registerComboHit(nextCombo, curr.isGoldBonus ? 'gold-perfect' : 'perfect');
    nextEnergy = earnEnergy(nextEnergy, curr.isGoldBonus ? 28 : 20);
    if (state.powerSpike?.active) {
      const react = resolveSystemCollision('fire', 'oil');
      if (react.collided) nextLastReaction = react;
    }
    points = Math.round(riskEval.points * timingMult * spikeMult * synergy.multiplier);
    if (curr.hasGlintShortcut) {
      const sc = evaluateHiddenShortcut({ spotted: true, skillScore: 0.9 });
      if (sc.triggered) {
        shortcutTriggered = true;
        nextShortcutsTaken += 1;
        points = Math.round(points * (1 + sc.bonusPct / 100));
      }
    }
    nextStabilize = false;
  } else {
    const slice = computeOverlapSlice(prevSlab, curr, axis);
    if (!slice.hit && !nextStabilize) {
      debrisChunk = {
        ...slice.debris,
        id: curr.id * 1000 + curr.floor,
        y: curr.floor * cfg.slabHeight,
        height: cfg.slabHeight,
        colorHex: curr.colorHex,
        axis,
      };
      const bustedPot = bustPressYourLuck(nextPot);
      const nextState = {
        ...state,
        status: 'gameover',
        gameOver: true,
        perfectStreak: 0,
        pot: bustedPot,
        debris: [...(state.debris || []).slice(-6), debrisChunk],
        lastDrop: {
          perfect: false,
          widened: false,
          points: 0,
          offset,
          floor: curr.floor,
          timingTier: 'miss',
        },
      };
      return {
        state: nextState,
        placed: null,
        debris: debrisChunk,
        perfect: false,
        widened: false,
        points: 0,
        gameOver: true,
      };
    }

    if (nextStabilize) {
      // #8 Survive spend: catch overhang without shrinking slab
      placedX = prevSlab.x;
      placedZ = prevSlab.z;
      placedWidth = curr.width;
      placedDepth = curr.depth;
      nextStabilize = false;
    } else {
      placedX = slice.placedX;
      placedZ = slice.placedZ;
      placedWidth = slice.overlapWidth;
      placedDepth = slice.overlapDepth;
    }
    nextPerfectStreak = 0;
    nextCombo = registerComboHit(nextCombo, 'good-drop');
    nextEnergy = earnEnergy(nextEnergy, 8);
    points = Math.round(10 * cfg.scoreMultiplier * spikeMult * synergy.multiplier);
    if (!state.stabilizeActive && slice.debris) {
      debrisChunk = {
        ...slice.debris,
        id: curr.id * 1000 + curr.floor,
        y: curr.floor * cfg.slabHeight,
        height: cfg.slabHeight,
        colorHex: curr.colorHex,
        axis,
      };
    }
  }

  const placedSlab = {
    id: curr.id,
    floor: curr.floor,
    x: placedX,
    z: placedZ,
    width: placedWidth,
    depth: placedDepth,
    height: cfg.slabHeight,
    colorHex: curr.colorHex,
  };

  const nextFloor = curr.floor + 1;
  const nextAxis = nextFloor % 2 === 1 ? 'x' : 'z';
  const isGoldBonus = nextFloor > 0 && nextFloor % 5 === 0;
  const hasGlintShortcut = nextFloor > 0 && nextFloor % 7 === 0;
  const rawNextSpeed = Math.min(cfg.maxSpeed, Number((cfg.baseSpeed + nextFloor * cfg.speedStep).toFixed(4)));
  const nextSpeed = isGoldBonus ? Number(Math.min(cfg.maxSpeed * 1.15, rawNextSpeed * 1.15).toFixed(4)) : rawNextSpeed;
  const startSign = nextFloor % 4 < 2 ? -1 : 1;

  const nextCurrent = {
    id: curr.id + 1,
    floor: nextFloor,
    axis: nextAxis,
    x: nextAxis === 'x' ? startSign * cfg.swingRange : placedX,
    z: nextAxis === 'z' ? startSign * cfg.swingRange : placedZ,
    width: placedWidth,
    depth: placedDepth,
    height: cfg.slabHeight,
    dir: -startSign,
    speed: nextSpeed,
    colorHex: isGoldBonus ? '#FFC928' : getSlabColorForFloor(nextFloor),
    isGoldBonus,
    hasGlintShortcut,
  };

  const nextScore = state.score + points;
  const nextBest = Math.max(state.bestScore || 0, nextScore);
  const nextMaxStreak = Math.max(state.maxPerfectStreak || 0, nextPerfectStreak);
  const nextDebris = debrisChunk
    ? [...(state.debris || []).slice(-6), debrisChunk]
    : state.debris || [];
  const toolEval = evaluateToolUnlocks(nextScore, state.unlockedTools || []);
  const nextPendingPerks =
    curr.floor > 0 &&
    curr.floor % 6 === 0 &&
    (state.ownedPerks || []).length < 3 &&
    !state.pendingPerkChoices
      ? rollPickOneOfThree((state.ownedPerks || []).map((p) => p.id))
      : state.pendingPerkChoices || null;

  const nextState = {
    ...state,
    status: 'playing',
    stack: [...state.stack, placedSlab],
    current: nextCurrent,
    debris: nextDebris,
    floor: curr.floor,
    score: nextScore,
    bestScore: nextBest,
    perfectStreak: nextPerfectStreak,
    maxPerfectStreak: nextMaxStreak,
    pot: nextPot,
    combo: nextCombo,
    energy: nextEnergy,
    stabilizeActive: nextStabilize,
    pendingPerkChoices: nextPendingPerks,
    unlockedTools: toolEval.unlocked.map((t) => t.id),
    shortcutsTaken: nextShortcutsTaken,
    lastReaction: nextLastReaction,
    comeback: computeComebackAssist({ currentScore: nextScore, targetOrBest: nextBest }),
    lastDrop: {
      perfect,
      widened,
      points,
      offset,
      floor: curr.floor,
      timingTier: perfect ? 'perfect' : timingEval.tier,
      isGoldBonus: Boolean(curr.isGoldBonus),
      shortcutTriggered,
    },
    gameOver: false,
  };

  return {
    state: nextState,
    placed: placedSlab,
    debris: debrisChunk,
    perfect,
    widened,
    points,
    gameOver: false,
  };
}

/**
 * Revives a missed Stack Tower 3D drop any number of times:
 * - Restores active play over the top settled slab, preserving floor & score.
 * - Grants a forgiving minimum width/depth floor (at least 35% of baseSize) if the top slab was shaved razor-thin.
 */
export function reviveStackTowerState(state) {
  if (!state || !state.gameOver) return state;
  const cfg = getStackMode(state.mode);
  const topSlab = state.stack?.[state.stack.length - 1] || {
    floor: 0,
    x: 0,
    z: 0,
    width: cfg.baseSize,
    depth: cfg.baseSize,
    height: cfg.slabHeight,
  };

  const minPlayableSize = Number((cfg.baseSize * 0.38).toFixed(4));
  const nextWidth = Math.min(cfg.baseSize, Math.max(minPlayableSize, Number(topSlab.width) || minPlayableSize));
  const nextDepth = Math.min(cfg.baseSize, Math.max(minPlayableSize, Number(topSlab.depth) || minPlayableSize));
  const nextFloor = (Number(topSlab.floor) || 0) + 1;
  const nextAxis = nextFloor % 2 === 1 ? 'x' : 'z';
  const startSign = nextFloor % 4 < 2 ? -1 : 1;
  const nextSpeed = Math.min(cfg.maxSpeed, Number((cfg.baseSpeed + nextFloor * cfg.speedStep).toFixed(4)));

  const nextStack =
    nextWidth > topSlab.width || nextDepth > topSlab.depth
      ? [
          ...state.stack.slice(0, -1),
          {
            ...topSlab,
            width: nextWidth,
            depth: nextDepth,
          },
        ]
      : state.stack;

  return {
    ...state,
    status: 'playing',
    gameOver: false,
    stack: nextStack,
    current: {
      id: (state.current?.id || nextFloor) + 1,
      floor: nextFloor,
      axis: nextAxis,
      x: nextAxis === 'x' ? startSign * cfg.swingRange : topSlab.x,
      z: nextAxis === 'z' ? startSign * cfg.swingRange : topSlab.z,
      width: nextWidth,
      depth: nextDepth,
      height: cfg.slabHeight,
      dir: -startSign,
      speed: nextSpeed,
      colorHex: getSlabColorForFloor(nextFloor),
    },
    reviveCount: Math.max(0, Number(state.reviveCount) || 0) + 1,
  };
}
