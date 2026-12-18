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

export const RUNNER_MODES = Object.freeze({
  zen: Object.freeze({
    key: 'zen',
    label: 'Zen Glide',
    description: 'Steady pace along the sunlit runway',
    baseSpeed: 13.5,
    maxSpeed: 26,
    speedRamp: 0.1,
    scoreMultiplier: 1,
  }),
  sprint: Object.freeze({
    key: 'sprint',
    label: 'Sprint 1.5x',
    description: 'Brisk tempo with 1.5x base score',
    baseSpeed: 18,
    maxSpeed: 33,
    speedRamp: 0.16,
    scoreMultiplier: 1.5,
  }),
});

export function getRunnerMode(mode = 'zen') {
  return RUNNER_MODES[mode] || RUNNER_MODES.zen;
}

/**
 * Dynamic speed multiplier: scales smoothly from 1.0x at baseSpeed up to 2.5x
 * at maxSpeed so faster, longer runs earn proportionally more distance and prism points.
 */
export function computeSpeedMultiplier(speed, mode = 'zen') {
  const cfg = getRunnerMode(mode);
  const safeSpeed = Number.isFinite(Number(speed)) ? Number(speed) : cfg.baseSpeed;
  const span = Math.max(1, cfg.maxSpeed - cfg.baseSpeed);
  const ratio = Math.min(1, Math.max(0, (safeSpeed - cfg.baseSpeed) / span));
  return Math.round((1 + ratio * 1.5) * 10) / 10;
}

/**
 * Computes fair Z-spacing before the next obstacle wave based on current speed.
 * Strictly guarantees gap >= jumpAirDistance + safe landing/reaction runway
 * so jumping over a hurdle never drops the cube directly into the next row.
 */
export function computeWaveSpacing(speed, mode = 'zen', { isBreather = false } = {}) {
  const cfg = getRunnerMode(mode);
  const safeSpeed = Math.max(cfg.baseSpeed, Number.isFinite(Number(speed)) ? Number(speed) : cfg.baseSpeed);
  const span = Math.max(1, cfg.maxSpeed - cfg.baseSpeed);
  const ratio = Math.min(1, Math.max(0, (safeSpeed - cfg.baseSpeed) / span));

  // Generous reaction + landing recovery window on top of full jump air time (~0.75s)
  const recoveryTimeSec =
    cfg.key === 'sprint'
      ? 0.56 - ratio * 0.12 // 0.56s -> 0.44s after landing
      : 0.66 - ratio * 0.12; // 0.66s -> 0.54s after landing
  const totalTimeSec = JUMP_AIR_TIME_SEC + recoveryTimeSec;
  const baseGap = Math.max(19, safeSpeed * totalTimeSec);
  const breatherExtra = isBreather ? 6.5 : 0;
  return Math.round((baseGap + breatherExtra) * 10) / 10;
}

function safeRng(rng) {
  const val = Number(rng?.());
  if (!Number.isFinite(val)) return 0.5;
  return Math.min(Math.max(val, 0), 0.999999999);
}

/**
 * Generates an obstacle + prism wave strictly guaranteeing at least 1 passable
 * open lane (or occasional jumpable hurdle) reachable within 1 lane step of prevSafeLane.
 */
export function generateObstacleWave(
  waveIndex = 0,
  spawnZ = SPAWN_Z,
  rng = Math.random,
  prevSafeLane = null
) {
  const candidateLanes =
    prevSafeLane !== null && RUNNER_LANES.includes(prevSafeLane)
      ? RUNNER_LANES.filter((lane) => Math.abs(lane - prevSafeLane) <= 1)
      : RUNNER_LANES;
  const safeIdx = Math.floor(safeRng(rng) * candidateLanes.length);
  const safeLane = candidateLanes[safeIdx];

  // Dynamic flow pacing: every 6th wave spawns a celebratory 3-prism breather ribbon
  if (waveIndex > 0 && waveIndex % 6 === 0) {
    const collectibles = [0, 1, 2].map((step) => ({
      id: `prism-breather-${waveIndex}-${step}`,
      lane: safeLane,
      y: 0.72,
      z: spawnZ - step * 3.4,
      collected: false,
    }));
    return {
      obstacles: [],
      collectibles,
      passableCount: RUNNER_LANES.length,
      safeLane,
      isBreather: true,
    };
  }

  const obstacles = [];
  const collectibles = [];

  let passableCount = 0;
  let prismPlaced = false;

  for (let i = 0; i < RUNNER_LANES.length; i += 1) {
    const lane = RUNNER_LANES[i];
    const roll = safeRng(rng);
    let kind = 'empty';

    if (lane === safeLane) {
      // Keep the guaranteed safe lane open most of the time; occasional jumpable hurdle on later waves
      kind = waveIndex >= 4 && roll > 0.78 ? 'hurdle' : 'empty';
    } else if (roll < 0.42) {
      kind = 'pillar';
    } else if (roll < 0.7) {
      kind = 'hurdle';
    }

    if (kind === 'empty' || kind === 'hurdle') {
      passableCount += 1;
    }

    if (kind === 'pillar' || kind === 'hurdle') {
      obstacles.push({
        id: `obs-${waveIndex}-${lane}`,
        lane,
        kind,
        height: kind === 'hurdle' ? LOW_HURDLE_HEIGHT : PILLAR_HEIGHT,
        z: spawnZ,
      });
    }

    if (!prismPlaced && (kind === 'empty' || kind === 'hurdle') && safeRng(rng) > 0.42) {
      prismPlaced = true;
      collectibles.push({
        id: `prism-${waveIndex}-${lane}`,
        lane,
        y: kind === 'hurdle' ? LOW_HURDLE_HEIGHT + 0.85 : 0.72,
        z: spawnZ,
        collected: false,
      });
    }
  }

  return {
    obstacles,
    collectibles,
    passableCount,
    safeLane,
    isBreather: false,
  };
}

export function createRunnerState(mode = 'zen', rng = Math.random) {
  const cfg = getRunnerMode(mode);
  const initialWave = generateObstacleWave(0, -46, rng, 0);

  return {
    mode: cfg.key,
    status: 'ready', // 'ready' | 'playing' | 'paused' | 'gameover'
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
  };
}

export function switchRunnerLane(state, delta) {
  if (!state || state.status === 'gameover' || state.status === 'paused') return state;
  const dir = Number(delta);
  if (dir !== -1 && dir !== 1) return state;
  const nextLane = Math.max(-1, Math.min(1, state.lane + dir));
  if (nextLane === state.lane) return state;
  return {
    ...state,
    lane: nextLane,
  };
}

export function triggerRunnerJump(state) {
  if (!state || state.status !== 'playing' || !state.isGrounded) return state;
  return {
    ...state,
    vy: JUMP_VELOCITY,
    isGrounded: false,
  };
}

export function stepRunnerSimulation(state, dtSec, rng = Math.random) {
  if (!state || state.status !== 'playing') {
    return { state, events: [] };
  }

  const dt = Math.min(0.05, Math.max(0, Number(dtSec) || 0));
  if (dt <= 0) {
    return { state, events: [] };
  }

  const cfg = getRunnerMode(state.mode);
  const events = [];

  // Smooth lateral lane interpolation + gentle banking lean
  const targetX = state.lane * LANE_WIDTH;
  const dx = targetX - state.playerX;
  const nextPlayerX = Math.abs(dx) < 0.01 ? targetX : state.playerX + dx * Math.min(1, dt * 14);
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
  const nextSpeedMultiplier = computeSpeedMultiplier(nextSpeed, cfg.key);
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

  const nextObstacles = [];
  for (const obs of state.obstacles) {
    const nz = obs.z + travel;
    if (nz > DESPAWN_Z) continue;

    const obsX = obs.lane * LANE_WIDTH;
    const zOverlap = Math.abs(nz) < 0.68;
    const xOverlap = Math.abs(obsX - nextPlayerX) < 0.72;

    if (!collisionReason && zOverlap && xOverlap && nextPlayerY < obs.height - 0.1) {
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
      const pts = Math.round(PRISM_POINTS * effectiveMultiplier);
      nextBonusScore += pts;
      nextPrisms += 1;
      nextStreak += 1;
      events.push({ type: 'prism', points: pts, x: itemX, y: item.y, z: nz });
      continue;
    }

    nextCollectibles.push({ ...item, z: nz });
  }

  let nextWaveCounter = state.waveCounter;
  let nextLastSafeLane =
    state.lastSafeLane !== undefined ? state.lastSafeLane : 0;
  let nextWaveIn = state.nextWaveIn - travel;
  if (!collisionReason && nextWaveIn <= 0) {
    const wave = generateObstacleWave(
      nextWaveCounter,
      SPAWN_Z,
      rng,
      nextLastSafeLane
    );
    nextObstacles.push(...wave.obstacles);
    nextCollectibles.push(...wave.collectibles);
    nextWaveCounter += 1;
    nextLastSafeLane = wave.safeLane;
    nextWaveIn = computeWaveSpacing(nextSpeed, cfg.key, {
      isBreather: wave.isBreather,
    });
  }

  const nextScore = Math.floor(nextDistanceScore) + nextBonusScore;
  const nextStatus = collisionReason ? 'gameover' : 'playing';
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
    },
    events,
  };
}
