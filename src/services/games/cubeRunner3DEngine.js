import {
  HARD_COUNTER_TYPES,
  bankPressYourLuck,
  bustPressYourLuck,
  computeComebackAssist,
  computeSynergyMultiplier,
  createClosingSpace,
  createComboMeter,
  createDualUseEnergy,
  createPowerSpike,
  createPressYourLuckPot,
  createTelegraphedThreat,
  earnEnergy,
  evaluateHardCounter,
  evaluateHiddenShortcut,
  evaluatePerfectTiming,
  evaluateRiskReward,
  evaluateSessionPacing,
  registerComboHit,
  resolveSystemCollision,
  rollPickOneOfThree,
  spendEnergy,
  stepPressYourLuck,
  stepTelegraphedThreat,
  tickClosingSpace,
  tickComboMeter,
  tickPowerSpike,
  triggerPowerSpike,
  evaluateToolUnlocks,
} from '../gameFeelMechanics.js';

export const LANE_WIDTH = 2.4;
export const RUNNER_LANES = Object.freeze([-1, 0, 1]);
export const PLAYER_HALF_SIZE = 0.42;
export const LOW_HURDLE_HEIGHT = 0.85;
export const PILLAR_HEIGHT = 2.4;
export const JUMP_VELOCITY = 11.2;
export const GRAVITY = 30.0;
export const JUMP_AIR_TIME_SEC = (2 * JUMP_VELOCITY) / GRAVITY;
export const SPAWN_Z = -74;
export const DESPAWN_Z = 7;
export const PRISM_POINTS = 25;

export const PRISM_RUSH_STATES = Object.freeze({
  INTRO: 'INTRO',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  RESUMING_COUNTDOWN: 'RESUMING_COUNTDOWN',
  GAME_OVER: 'GAME_OVER',
});

const LEGACY_STATUS_MAP = Object.freeze({
  INTRO: PRISM_RUSH_STATES.INTRO,
  ready: PRISM_RUSH_STATES.INTRO,
  PLAYING: PRISM_RUSH_STATES.PLAYING,
  playing: PRISM_RUSH_STATES.PLAYING,
  PAUSED: PRISM_RUSH_STATES.PAUSED,
  paused: PRISM_RUSH_STATES.PAUSED,
  RESUMING_COUNTDOWN: PRISM_RUSH_STATES.RESUMING_COUNTDOWN,
  countdown: PRISM_RUSH_STATES.RESUMING_COUNTDOWN,
  GAME_OVER: PRISM_RUSH_STATES.GAME_OVER,
  gameover: PRISM_RUSH_STATES.GAME_OVER,
});

export function normalizeRunnerStatus(status) {
  return LEGACY_STATUS_MAP[status] || PRISM_RUSH_STATES.INTRO;
}

export const VALID_RUNNER_TRANSITIONS = Object.freeze({
  [PRISM_RUSH_STATES.INTRO]: Object.freeze([PRISM_RUSH_STATES.PLAYING]),
  [PRISM_RUSH_STATES.PLAYING]: Object.freeze([
    PRISM_RUSH_STATES.PAUSED,
    PRISM_RUSH_STATES.GAME_OVER,
  ]),
  [PRISM_RUSH_STATES.PAUSED]: Object.freeze([
    PRISM_RUSH_STATES.RESUMING_COUNTDOWN,
    PRISM_RUSH_STATES.PLAYING,
  ]),
  [PRISM_RUSH_STATES.RESUMING_COUNTDOWN]: Object.freeze([
    PRISM_RUSH_STATES.PLAYING,
    PRISM_RUSH_STATES.PAUSED,
  ]),
  [PRISM_RUSH_STATES.GAME_OVER]: Object.freeze([
    PRISM_RUSH_STATES.PLAYING,
    PRISM_RUSH_STATES.INTRO,
  ]),
});

export function canTransitionRunnerStatus(fromStatus, toStatus) {
  const from = normalizeRunnerStatus(fromStatus);
  const to = normalizeRunnerStatus(toStatus);
  return Boolean(VALID_RUNNER_TRANSITIONS[from]?.includes(to));
}

export function transitionRunnerStatus(state, toStatus) {
  if (!state) return state;
  const from = normalizeRunnerStatus(state.status);
  const to = normalizeRunnerStatus(toStatus);
  if (from === to) {
    return state.status === to ? state : { ...state, status: to };
  }
  if (!canTransitionRunnerStatus(from, to)) {
    return state;
  }
  return {
    ...state,
    status: to,
  };
}

export const RUNNER_MODES = Object.freeze({
  zen: Object.freeze({
    key: 'zen',
    label: 'Zen Glide',
    description: 'Steady pace along the sunlit runway',
    baseSpeed: 14,
    maxSpeed: 30,
    speedRamp: 0.15,
    difficultyDistance: 2400,
    scoreMultiplier: 1,
  }),
  sprint: Object.freeze({
    key: 'sprint',
    label: 'Sprint 1.5x',
    description: 'Brisk tempo with 1.5x base score',
    baseSpeed: 18.5,
    maxSpeed: 38,
    speedRamp: 0.22,
    difficultyDistance: 1800,
    scoreMultiplier: 1.5,
  }),
});

export function getRunnerMode(mode = 'zen') {
  return RUNNER_MODES[mode] || RUNNER_MODES.zen;
}

/**
 * Smooth, gradual difficulty progression (0.0 at start -> 1.0 at peak).
 * Never spikes abruptly; starts welcoming and steadily escalates pattern density and tempo.
 */
export function computeDifficultyLevel(distance = 0, mode = 'zen') {
  const cfg = getRunnerMode(mode);
  const safeDist = Math.max(0, Number.isFinite(Number(distance)) ? Number(distance) : 0);
  const target = Math.max(400, cfg.difficultyDistance || 2400);
  const linear = Math.min(1, safeDist / target);
  // Gentle ease-in-out feel: approachable early, steadily tighter through mid/late run
  return Math.round((linear * (1.25 - 0.25 * linear)) * 1000) / 1000;
}

/**
 * Dynamic speed + endurance multiplier:
 * - Scales smoothly from 1.0x at baseSpeed up to 2.5x at maxSpeed.
 * - Continues climbing past 2.5x with long survival (+0.1x per 400m beyond difficultyDistance,
 *   up to 6.0x) so skilled runs past 3000+ never plateau.
 */
export function computeSpeedMultiplier(speed, mode = 'zen', distance = 0) {
  const cfg = getRunnerMode(mode);
  const safeSpeed = Number.isFinite(Number(speed)) ? Number(speed) : cfg.baseSpeed;
  const span = Math.max(1, cfg.maxSpeed - cfg.baseSpeed);
  const ratio = Math.min(1, Math.max(0, (safeSpeed - cfg.baseSpeed) / span));
  const speedMult = 1 + ratio * 1.5;

  const safeDist = Math.max(0, Number.isFinite(Number(distance)) ? Number(distance) : 0);
  const threshold = cfg.difficultyDistance || 2400;
  const enduranceBonus = safeDist > threshold ? Math.min(3.5, ((safeDist - threshold) / 400) * 0.1) : 0;
  return Math.round((speedMult + enduranceBonus) * 10) / 10;
}

/**
 * Computes jump-aware Z-spacing before the next obstacle wave based on speed & difficulty.
 * - Pure weave waves (open lane available): snappy slalom cadence tightening smoothly with difficulty.
 * - Jump waves (safe lane is a hurdle or all 3 lanes blocked): strictly guarantees
 *   gap >= jumpAirDistance + landing recovery runway so you never land directly into the next row.
 */
export function computeWaveSpacing(
  speed,
  mode = 'zen',
  { isBreather = false, requiresJump = false, difficulty = null } = {}
) {
  const cfg = getRunnerMode(mode);
  const safeSpeed = Math.max(cfg.baseSpeed, Number.isFinite(Number(speed)) ? Number(speed) : cfg.baseSpeed);
  const span = Math.max(1, cfg.maxSpeed - cfg.baseSpeed);
  const speedRatio = Math.min(1, Math.max(0, (safeSpeed - cfg.baseSpeed) / span));
  const diff =
    difficulty !== null && Number.isFinite(Number(difficulty))
      ? Math.min(1, Math.max(0, Number(difficulty)))
      : speedRatio;

  let baseGap;
  if (requiresJump) {
    // Full jump air time (~0.75s) + clean landing recovery runway so jumping is always fair
    const recoveryTimeSec =
      cfg.key === 'sprint'
        ? 0.34 - diff * 0.14 // 0.34s -> 0.20s after landing (~7.6m+ runway at max speed)
        : 0.38 - diff * 0.14; // 0.38s -> 0.24s after landing (~7.2m+ runway at max speed)
    baseGap = Math.max(17, safeSpeed * (JUMP_AIR_TIME_SEC + recoveryTimeSec));
  } else {
    // Brisk rhythmic slalom spacing when an open lane is available
    const weaveTimeSec =
      cfg.key === 'sprint'
        ? 0.76 - diff * 0.32 // 0.76s -> 0.44s
        : 0.9 - diff * 0.4; // 0.90s -> 0.50s
    baseGap = Math.max(13.5, safeSpeed * weaveTimeSec);
  }

  const breatherExtra = isBreather ? 3.5 : 0;
  return Math.round((baseGap + breatherExtra) * 10) / 10;
}

function safeRng(rng) {
  const val = Number(rng?.());
  if (!Number.isFinite(val)) return 0.5;
  return Math.min(Math.max(val, 0), 0.999999999);
}

/**
 * Generates an obstacle + prism wave with gradual difficulty escalation:
 * - Always guarantees >= 1 passable lane (open or jumpable hurdle), never 3 pillars.
 * - Reachable within 1 lane step of prevSafeLane, actively weaving away from prevSafeLane as difficulty rises.
 * - Escalates smoothly from 1-2 sparse blocks -> 2-pillar squeezes -> 3-lane hurdle barricades.
 */
export function generateObstacleWave(
  waveIndex = 0,
  spawnZ = SPAWN_Z,
  rng = Math.random,
  prevSafeLane = null,
  difficulty = 0
) {
  const d = Math.min(1, Math.max(0, Number.isFinite(Number(difficulty)) ? Number(difficulty) : 0));
  const candidateLanes =
    prevSafeLane !== null && RUNNER_LANES.includes(prevSafeLane)
      ? RUNNER_LANES.filter((lane) => Math.abs(lane - prevSafeLane) <= 1)
      : RUNNER_LANES;

  // Gradually increase lane-switching frequency to prevent camping in one lane
  const switchBias = waveIndex >= 3 ? 0.45 + d * 0.4 : 0.25;
  const shiftedLanes =
    prevSafeLane !== null ? candidateLanes.filter((lane) => lane !== prevSafeLane) : candidateLanes;
  const pool =
    shiftedLanes.length > 0 && safeRng(rng) < switchBias ? shiftedLanes : candidateLanes;
  const safeIdx = Math.floor(safeRng(rng) * pool.length);
  const safeLane = pool[safeIdx];

  // Earned milestone breather: every 10th wave spawns a celebratory 3-prism ribbon
  if (waveIndex > 0 && waveIndex % 10 === 0) {
    const collectibles = [0, 1, 2].map((step) => ({
      id: `prism-breather-${waveIndex}-${step}`,
      lane: safeLane,
      y: 0.72,
      z: spawnZ - step * 3.1,
      collected: false,
    }));
    return {
      obstacles: [],
      collectibles,
      passableCount: RUNNER_LANES.length,
      safeLane,
      isBreather: true,
      requiresJump: false,
    };
  }

  const obstacles = [];
  const collectibles = [];

  // Smoothly ramp obstacle density & forced-jump hurdle probability with difficulty
  const pillarChance = 0.36 + d * 0.28; // 36% -> 64%
  const hurdleCutoff = Math.min(0.94, pillarChance + 0.22 + d * 0.14); // total obstacle chance 58% -> 94%
  const safeHurdleChance = waveIndex >= 4 ? 0.12 + d * 0.36 : 0; // 0% warmup -> 12%..48%

  let passableCount = 0;
  let openCount = 0;
  let safeKind = 'empty';
  let prismPlaced = false;

  for (let i = 0; i < RUNNER_LANES.length; i += 1) {
    const lane = RUNNER_LANES[i];
    const roll = safeRng(rng);
    let kind = 'empty';

    if (lane === safeLane) {
      kind = roll < safeHurdleChance ? 'hurdle' : 'empty';
      safeKind = kind;
    } else if (roll < pillarChance) {
      kind = 'pillar';
    } else if (roll < hurdleCutoff) {
      kind = 'hurdle';
    }

    if (kind === 'empty') {
      openCount += 1;
      passableCount += 1;
    } else if (kind === 'hurdle') {
      passableCount += 1;
    }

    if (kind === 'pillar' || kind === 'hurdle') {
      const counterCycle = [
        HARD_COUNTER_TYPES.SWIFT,
        HARD_COUNTER_TYPES.RANGED,
        HARD_COUNTER_TYPES.HEAVY,
      ];
      const counterType = counterCycle[(waveIndex + i) % counterCycle.length];
      const elementCycle = ['spark', 'wind', 'ice'];
      obstacles.push({
        id: `obs-${waveIndex}-${lane}`,
        lane,
        kind,
        counterType,
        elementTag: elementCycle[(waveIndex + i) % elementCycle.length],
        height: kind === 'hurdle' ? LOW_HURDLE_HEIGHT : PILLAR_HEIGHT,
        z: spawnZ,
      });
    }

    // Risk-reward prisms: at mid/high difficulty, reward jumping hurdles or weaving to side lanes
    const wantsRiskyPrism = d >= 0.25 && kind === 'hurdle';
    const isRiskyLane = kind === 'hurdle' || (lane !== safeLane && kind === 'empty');
    const prismRoll = safeRng(rng);
    if (
      !prismPlaced &&
      (kind === 'empty' || kind === 'hurdle') &&
      (wantsRiskyPrism ? prismRoll > 0.28 : prismRoll > 0.45)
    ) {
      prismPlaced = true;
      const isShortcut = waveIndex > 0 && waveIndex % 7 === 0 && kind === 'empty';
      collectibles.push({
        id: `prism-${waveIndex}-${lane}`,
        lane,
        y: kind === 'hurdle' ? LOW_HURDLE_HEIGHT + 0.85 : 0.72,
        z: spawnZ,
        collected: false,
        risky: isRiskyLane || isShortcut,
        isShortcut,
        elementTag: isShortcut ? 'oil' : isRiskyLane ? 'fire' : 'spark',
      });
      // Mid/high difficulty: occasional 2-prism mini-chain down an open weave lane
      if (d >= 0.4 && kind === 'empty' && waveIndex % 4 === 0) {
        collectibles.push({
          id: `prism-${waveIndex}-${lane}-chain`,
          lane,
          y: 0.72,
          z: spawnZ - 3.2,
          collected: false,
          risky: false,
          isShortcut: false,
          elementTag: 'spark',
        });
      }
    }
  }

  const requiresJump = safeKind === 'hurdle' || openCount === 0;

  return {
    obstacles,
    collectibles,
    passableCount,
    safeLane,
    isBreather: false,
    requiresJump,
  };
}

export function createRunnerState(mode = 'zen', rng = Math.random) {
  const cfg = getRunnerMode(mode);
  const initialWave = generateObstacleWave(0, -46, rng, 0);

  return {
    mode: cfg.key,
    status: PRISM_RUSH_STATES.INTRO,
    lane: 0,
    playerX: 0,
    playerY: 0,
    vy: 0,
    isGrounded: true,
    leanAngle: 0,
    distance: 0,
    distanceScore: 0,
    speed: cfg.baseSpeed,
    speedMultiplier: 1,
    bonusScore: 0,
    score: 0,
    prisms: 0,
    streak: 0,
    waveCounter: 1,
    lastSafeLane: initialWave.safeLane,
    nextWaveIn: computeWaveSpacing(cfg.baseSpeed, cfg.key),
    obstacles: initialWave.obstacles,
    collectibles: initialWave.collectibles,
    reason: '',
    elapsedSec: 0,
    pot: createPressYourLuckPot({ baseStep: 15, maxStepMultiplier: 16 }),
    combo: createComboMeter({ decaySec: 2.8, maxMultiplier: 5, maxRepeatSameMove: 3 }),
    energy: createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 }),
    shieldActive: false,
    powerSpike: createPowerSpike({ durationSec: 9, warningSec: 3 }),
    ownedPerks: [],
    pendingPerkChoices: null,
    synergy: computeSynergyMultiplier([]),
    unlockedTools: [],
    closingSpace: createClosingSpace({ initialRadius: 1, announceLeadSec: 6 }),
    telegraph: null,
    pacing: evaluateSessionPacing(0),
    playerStance: HARD_COUNTER_TYPES.SWIFT,
    perfectCount: 0,
    shortcutsTaken: 0,
    lastReaction: null,
    comeback: computeComebackAssist({ currentScore: 0, targetOrBest: 0 }),
  };
}

export function bankRunnerPot(state) {
  if (!state || !state.pot || state.pot.unbanked <= 0) return state;
  const nextPot = bankPressYourLuck(state.pot);
  const banked = nextPot.bankedDelta || 0;
  if (banked <= 0) return state;
  const nextBonusScore = (state.bonusScore || 0) + banked;
  const nextScore = Math.floor(state.distanceScore || 0) + nextBonusScore;
  return {
    ...state,
    pot: nextPot,
    bonusScore: nextBonusScore,
    score: nextScore,
  };
}

export function spendRunnerEnergy(state, mode = 'survive') {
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
        shieldActive: true,
      },
    };
  }
  const nextSpike = triggerPowerSpike(state.powerSpike || createPowerSpike({ durationSec: 9, warningSec: 3 }));
  return {
    spent: true,
    mode: 'overdrive',
    state: {
      ...state,
      energy: res.state,
      powerSpike: nextSpike,
      playerStance: HARD_COUNTER_TYPES.HEAVY,
    },
  };
}

export function applyRunnerPerk(state, perk) {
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

export function switchRunnerLane(state, delta) {
  if (!state) return state;
  const status = normalizeRunnerStatus(state.status);
  if (status !== PRISM_RUSH_STATES.PLAYING) return state;
  const dir = Number(delta);
  if (dir !== -1 && dir !== 1) return state;
  const nextLane = Math.max(-1, Math.min(1, state.lane + dir));
  if (nextLane === state.lane) return state;
  return {
    ...state,
    status,
    lane: nextLane,
    playerStance: HARD_COUNTER_TYPES.SWIFT,
  };
}

export function triggerRunnerJump(state) {
  if (!state) return state;
  const status = normalizeRunnerStatus(state.status);
  if (status !== PRISM_RUSH_STATES.PLAYING || !state.isGrounded) return state;
  // #4 Perfect Timing: check if jumping right before an incoming hurdle in the current lane
  const upcomingHurdle = (state.obstacles || []).find(
    (o) => o.kind === 'hurdle' && o.lane === state.lane && o.z < 0 && o.z > -Math.max(4.5, (state.speed || 14) * 0.25)
  );
  let nextPerfectCount = state.perfectCount || 0;
  let nextCombo = state.combo || createComboMeter({ decaySec: 2.8, maxMultiplier: 5, maxRepeatSameMove: 3 });
  let nextEnergy = state.energy || createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 });
  let nextPot = state.pot || createPressYourLuckPot({ baseStep: 15, maxStepMultiplier: 16 });
  let lastJumpTiming = null;
  if (upcomingHurdle) {
    const idealZ = -Math.max(2.0, (state.speed || 14) * 0.14);
    const offsetMs = (Math.abs(upcomingHurdle.z - idealZ) / Math.max(10, state.speed || 14)) * 1000;
    lastJumpTiming = evaluatePerfectTiming(offsetMs, { perfectWindowMs: 110, goodWindowMs: 260 });
    if (lastJumpTiming.tier === 'perfect') {
      nextPerfectCount += 1;
      nextCombo = registerComboHit(nextCombo, 'perfect-jump');
      nextEnergy = earnEnergy(nextEnergy, 18);
      nextPot = stepPressYourLuck(nextPot, 25);
    }
  }
  return {
    ...state,
    status,
    vy: JUMP_VELOCITY,
    isGrounded: false,
    playerStance: HARD_COUNTER_TYPES.RANGED,
    perfectCount: nextPerfectCount,
    combo: nextCombo,
    energy: nextEnergy,
    pot: nextPot,
    lastJumpTiming,
  };
}

/**
 * Revives a ended Prism Rush run any number of times:
 * - Preserves score, distance, distanceScore, bonusScore, prisms, speed, and wave progression.
 * - Clears immediate obstacles/collectibles in the collision & landing runway (z > -32) so the player gets a fair open track.
 * - Transitions into RESUMING_COUNTDOWN (3 -> 2 -> 1 -> GO!) before simulation resumes.
 */
export function reviveRunnerState(state) {
  if (!state) return state;
  const status = normalizeRunnerStatus(state.status);
  if (status !== PRISM_RUSH_STATES.GAME_OVER) return state;

  const cfg = getRunnerMode(state.mode);
  const safeLane = RUNNER_LANES.includes(state.lane) ? state.lane : 0;
  const clearedObstacles = (state.obstacles || []).filter((obs) => obs.z <= -32);
  const clearedCollectibles = (state.collectibles || []).filter(
    (item) => !item.collected && item.z <= -16
  );
  const minWaveGap = Math.max(
    Number(state.nextWaveIn) || 0,
    computeWaveSpacing(state.speed || cfg.baseSpeed, cfg.key) * 0.75
  );

  return {
    ...state,
    status: PRISM_RUSH_STATES.RESUMING_COUNTDOWN,
    lane: safeLane,
    playerX: safeLane * LANE_WIDTH,
    playerY: 0,
    vy: 0,
    isGrounded: true,
    leanAngle: 0,
    obstacles: clearedObstacles,
    collectibles: clearedCollectibles,
    nextWaveIn: minWaveGap,
    reason: '',
    reviveCount: Math.max(0, Number(state.reviveCount) || 0) + 1,
  };
}

export function stepRunnerSimulation(state, dtSec, rng = Math.random) {
  if (!state || normalizeRunnerStatus(state.status) !== PRISM_RUSH_STATES.PLAYING) {
    return { state, events: [] };
  }

  const dt = Math.min(0.05, Math.max(0, Number(dtSec) || 0));
  if (dt <= 0) {
    return { state, events: [] };
  }

  const cfg = getRunnerMode(state.mode);
  const events = [];

  // Snappy lateral lane interpolation + gentle banking lean
  const targetX = state.lane * LANE_WIDTH;
  const dx = targetX - state.playerX;
  const nextPlayerX = Math.abs(dx) < 0.01 ? targetX : state.playerX + dx * Math.min(1, dt * 17);
  const nextLean = Math.max(-0.24, Math.min(0.24, -dx * 0.12));

  // Vertical jump physics
  let nextPlayerY = state.playerY;
  let nextVy = state.vy;
  let nextGrounded = state.isGrounded;
  if (!nextGrounded || nextVy > 0 || nextPlayerY > 0) {
    nextVy -= GRAVITY * dt;
    nextPlayerY += nextVy * dt;
    if (nextPlayerY <= 0) {
      nextPlayerY = 0;
      nextVy = 0;
      if (!state.isGrounded) {
        events.push({ type: 'landed' });
      }
      nextGrounded = true;
    }
  }

  const travel = state.speed * dt;
  const nextDistance = state.distance + travel;
  const nextSpeed = Math.min(
    cfg.maxSpeed,
    cfg.baseSpeed + nextDistance * cfg.speedRamp * 0.05
  );
  const nextSpeedMultiplier = computeSpeedMultiplier(nextSpeed, cfg.key, nextDistance);
  const effectiveMultiplier = cfg.scoreMultiplier * nextSpeedMultiplier;

  const baseDistanceScore =
    typeof state.distanceScore === 'number' && Number.isFinite(state.distanceScore)
      ? state.distanceScore
      : state.distance * cfg.scoreMultiplier;
  const nextDistanceScore = baseDistanceScore + travel * effectiveMultiplier;

  let nextBonusScore = state.bonusScore;
  let nextPrisms = state.prisms;
  let nextStreak = state.streak;
  let collisionReason = '';

  const nextElapsedSec = (state.elapsedSec || 0) + dt;
  let nextCombo = tickComboMeter(
    state.combo || createComboMeter({ decaySec: 2.8, maxMultiplier: 5, maxRepeatSameMove: 3 }),
    dt
  );
  let nextPot = state.pot || createPressYourLuckPot({ baseStep: 15, maxStepMultiplier: 16 });
  let nextEnergy = state.energy || createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 });
  let nextShieldActive = Boolean(state.shieldActive);
  let nextPowerSpike = tickPowerSpike(
    state.powerSpike || createPowerSpike({ durationSec: 9, warningSec: 3 }),
    dt
  );
  const closingCfg =
    state.closingSpace?.steps ? state.closingSpace : createClosingSpace({ initialRadius: 1, announceLeadSec: 6 });
  const nextClosingSpace = {
    ...closingCfg,
    ...tickClosingSpace(closingCfg, nextElapsedSec),
  };
  const nextPacing = evaluateSessionPacing(nextElapsedSec);
  let nextTelegraph = state.telegraph ? stepTelegraphedThreat(state.telegraph, dt) : null;
  if (nextTelegraph && nextTelegraph.phase === 'done') {
    nextTelegraph = null;
  }
  const synergy = state.synergy || computeSynergyMultiplier(state.ownedPerks || []);
  let nextShortcutsTaken = state.shortcutsTaken || 0;
  let nextLastReaction = state.lastReaction || null;
  let nextPendingPerks = state.pendingPerkChoices || null;

  const nextObstacles = [];
  for (const obs of state.obstacles) {
    const nz = obs.z + travel;
    if (nz > DESPAWN_Z) continue;

    const obsX = obs.lane * LANE_WIDTH;
    const zOverlap = Math.abs(nz) < 0.68;
    const xOverlap = Math.abs(obsX - nextPlayerX) < 0.72;

    if (!collisionReason && zOverlap && xOverlap && nextPlayerY < obs.height - 0.1) {
      if (nextPowerSpike.active) {
        // #10 Power Spike: smash obstacle for bonus points
        const counter = evaluateHardCounter(state.playerStance || HARD_COUNTER_TYPES.HEAVY, obs.counterType);
        const smashPts = Math.round(35 * counter.multiplier * synergy.multiplier);
        nextBonusScore += smashPts;
        events.push({ type: 'smash', points: smashPts, x: obsX, z: nz });
        continue;
      }
      if (nextShieldActive) {
        nextShieldActive = false;
        events.push({ type: 'shield_save', x: obsX, z: nz });
        continue;
      }
      collisionReason = obs.kind === 'hurdle' ? 'hurdle' : 'pillar';
    }

    nextObstacles.push({ ...obs, z: nz });
  }

  const nextCollectibles = [];
  for (const item of state.collectibles) {
    const nz = item.z + travel;
    if (nz > DESPAWN_Z) continue;

    const itemX = item.lane * LANE_WIDTH;
    const hitPrism =
      !item.collected &&
      !collisionReason &&
      Math.abs(nz) < 0.85 &&
      Math.abs(itemX - nextPlayerX) < 0.86 &&
      Math.abs(item.y - (nextPlayerY + PLAYER_HALF_SIZE)) < 0.95;

    if (hitPrism) {
      const riskEval = evaluateRiskReward({
        risky: Boolean(item.risky),
        basePoints: PRISM_POINTS,
        riskMultiplier: item.isShortcut ? 3 : 2,
        safeMultiplier: 1,
      });
      nextCombo = registerComboHit(nextCombo, item.risky ? 'risk-prism' : 'prism');
      nextPot = stepPressYourLuck(nextPot, item.risky ? 25 : 15);
      nextEnergy = earnEnergy(nextEnergy, item.risky ? 22 : 14);
      const reaction =
        item.risky || nextPowerSpike.active
          ? resolveSystemCollision(
              item.elementTag || 'spark',
              nextPowerSpike.active ? 'fire' : 'wind'
            )
          : { collided: false, multiplier: 1 };
      if (reaction.collided) {
        nextLastReaction = reaction;
      }
      const spikeMult = nextPowerSpike.active ? 2 : 1;
      const comboMult =
        item.risky || nextPrisms >= 1 ? Math.max(1, nextCombo.multiplier || 1) : 1;
      const reactMult = reaction.collided ? reaction.multiplier : 1;
      let pts = Math.round(
        riskEval.points * effectiveMultiplier * comboMult * spikeMult * synergy.multiplier * reactMult
      );
      if (item.isShortcut) {
        const sc = evaluateHiddenShortcut({
          spotted: true,
          skillScore: Math.min(1, 0.72 + nextSpeedMultiplier * 0.08),
        });
        if (sc.triggered) {
          nextShortcutsTaken += 1;
          pts = Math.round(pts * (1 + sc.bonusPct / 100));
          events.push({ type: 'shortcut', bonusPct: sc.bonusPct, points: pts, x: itemX, y: item.y, z: nz });
        }
      }
      nextBonusScore += pts;
      nextPrisms += 1;
      nextStreak += 1;
      events.push({
        type: 'prism',
        points: pts,
        risky: Boolean(item.risky),
        comboStep: nextCombo.pitchStep,
        x: itemX,
        y: item.y,
        z: nz,
      });
      if (
        nextPrisms > 0 &&
        nextPrisms % 6 === 0 &&
        (state.ownedPerks || []).length < 3 &&
        !nextPendingPerks
      ) {
        nextPendingPerks = rollPickOneOfThree(
          (state.ownedPerks || []).map((p) => p.id),
          rng
        );
        events.push({ type: 'perk_offer' });
      }
      continue;
    }

    nextCollectibles.push({ ...item, z: nz });
  }

  let nextWaveCounter = state.waveCounter;
  let nextLastSafeLane =
    state.lastSafeLane !== undefined ? state.lastSafeLane : 0;
  let nextWaveIn = state.nextWaveIn - travel;
  const nextDifficulty = computeDifficultyLevel(nextDistance, cfg.key);
  if (!collisionReason && nextWaveIn <= 0) {
    const wave = generateObstacleWave(
      nextWaveCounter,
      SPAWN_Z,
      rng,
      nextLastSafeLane,
      nextDifficulty
    );
    nextObstacles.push(...wave.obstacles);
    nextCollectibles.push(...wave.collectibles);
    if (nextWaveCounter > 0 && nextWaveCounter % 5 === 0 && !nextTelegraph) {
      nextTelegraph = createTelegraphedThreat({
        id: `telegraph-w${nextWaveCounter}`,
        kind: 'laser-lane',
        windupSec: 0.6,
        strikeSec: 0.14,
        recoverSec: 0.8,
      });
      events.push({ type: 'telegraph', lane: wave.safeLane });
    }
    nextWaveCounter += 1;
    nextLastSafeLane = wave.safeLane;
    nextWaveIn = computeWaveSpacing(nextSpeed, cfg.key, {
      isBreather: wave.isBreather || nextPacing.phase === 'breathe',
      requiresJump: wave.requiresJump,
      difficulty: nextDifficulty,
    });
  }

  if (collisionReason) {
    nextPot = bustPressYourLuck(nextPot);
  }

  const nextScore = Math.floor(nextDistanceScore) + nextBonusScore;
  const toolEval = evaluateToolUnlocks(nextScore, state.unlockedTools || []);
  const nextUnlockedTools = toolEval.unlocked.map((t) => t.id);
  const nextStatus = collisionReason
    ? PRISM_RUSH_STATES.GAME_OVER
    : PRISM_RUSH_STATES.PLAYING;
  if (collisionReason) {
    events.push({ type: 'collision', reason: collisionReason });
  }

  return {
    state: {
      ...state,
      status: nextStatus,
      playerX: nextPlayerX,
      playerY: nextPlayerY,
      vy: nextVy,
      isGrounded: nextGrounded,
      leanAngle: nextLean,
      distance: nextDistance,
      distanceScore: nextDistanceScore,
      speed: nextSpeed,
      speedMultiplier: nextSpeedMultiplier,
      bonusScore: nextBonusScore,
      score: nextScore,
      prisms: nextPrisms,
      streak: nextStreak,
      waveCounter: nextWaveCounter,
      lastSafeLane: nextLastSafeLane,
      nextWaveIn,
      obstacles: nextObstacles,
      collectibles: nextCollectibles,
      reason: collisionReason,
      elapsedSec: nextElapsedSec,
      pot: nextPot,
      combo: nextCombo,
      energy: nextEnergy,
      shieldActive: nextShieldActive,
      powerSpike: nextPowerSpike,
      pendingPerkChoices: nextPendingPerks,
      unlockedTools: nextUnlockedTools,
      closingSpace: nextClosingSpace,
      telegraph: nextTelegraph,
      pacing: nextPacing,
      shortcutsTaken: nextShortcutsTaken,
      lastReaction: nextLastReaction,
    },
    events,
  };
}
