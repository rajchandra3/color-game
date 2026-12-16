export const LANE_WIDTH = 2.4;
export const RUNNER_LANES = Object.freeze([-1, 0, 1]);
export const PLAYER_HALF_SIZE = 0.42;
export const LOW_HURDLE_HEIGHT = 0.85;
export const PILLAR_HEIGHT = 2.4;
export const JUMP_VELOCITY = 11.2;
export const GRAVITY = 30.0;
export const SPAWN_Z = -62;
export const DESPAWN_Z = 7;
export const PRISM_POINTS = 25;
export const NEAR_MISS_POINTS = 25;

export const RUNNER_MODES = Object.freeze({
  zen: Object.freeze({
    key: 'zen',
    label: 'Zen Glide',
    description: 'Steady pace along the sunlit runway',
    baseSpeed: 13.5,
    maxSpeed: 24,
    speedRamp: 0.14,
    scoreMultiplier: 1,
  }),
  sprint: Object.freeze({
    key: 'sprint',
    label: 'Sprint 1.5x',
    description: 'Brisk tempo with 1.5x score',
    baseSpeed: 18,
    maxSpeed: 31,
    speedRamp: 0.22,
    scoreMultiplier: 1.5,
  }),
});

export function getRunnerMode(mode = 'zen') {
  return RUNNER_MODES[mode] || RUNNER_MODES.zen;
}

function safeRng(rng) {
  const val = Number(rng?.());
  if (!Number.isFinite(val)) return 0.5;
  return Math.min(Math.max(val, 0), 0.999999999);
}

/**
 * Generates an obstacle + prism wave strictly guaranteeing at least 1 passable
 * open lane or jumpable low hurdle so no impossible wall is ever spawned.
 */
export function generateObstacleWave(waveIndex = 0, spawnZ = SPAWN_Z, rng = Math.random) {
  const safeIdx = Math.floor(safeRng(rng) * RUNNER_LANES.length);
  const safeLane = RUNNER_LANES[safeIdx];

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
      // Early waves keep the guaranteed lane fully open; later waves allow open or jumpable hurdle
      kind = waveIndex >= 3 && roll > 0.65 ? 'hurdle' : 'empty';
    } else if (roll < 0.44) {
      kind = 'pillar';
    } else if (roll < 0.74) {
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
        scored: false,
      });
    }

    if (!prismPlaced && (kind === 'empty' || kind === 'hurdle') && safeRng(rng) > 0.45) {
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
  };
}

export function createRunnerState(mode = 'zen', rng = Math.random) {
  const cfg = getRunnerMode(mode);
  const initialWave = generateObstacleWave(0, -44, rng);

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
    speed: cfg.baseSpeed,
    bonusScore: 0,
    score: 0,
    prisms: 0,
    streak: 0,
    nearMisses: 0,
    waveCounter: 1,
    nextWaveIn: 17,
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

  const nextDistance = state.distance + state.speed * dt;
  const nextSpeed = Math.min(
    cfg.maxSpeed,
    cfg.baseSpeed + nextDistance * cfg.speedRamp * 0.05
  );
  const travel = state.speed * dt;

  let nextBonusScore = state.bonusScore;
  let nextPrisms = state.prisms;
  let nextStreak = state.streak;
  let nextNearMisses = state.nearMisses;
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

    let scored = obs.scored;
    if (!collisionReason && !scored && nz > 0.78) {
      scored = true;
      const jumpedOver = obs.lane === state.lane && nextPlayerY >= obs.height - 0.1;
      const closePass = Math.abs(obsX - nextPlayerX) <= LANE_WIDTH * 1.1;
      if (jumpedOver || closePass) {
        const pts = Math.round(NEAR_MISS_POINTS * cfg.scoreMultiplier);
        nextBonusScore += pts;
        nextNearMisses += 1;
        nextStreak += 1;
        events.push({ type: 'near_miss', points: pts, lane: obs.lane });
      }
    }

    nextObstacles.push({ ...obs, z: nz, scored });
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
      const pts = Math.round(PRISM_POINTS * cfg.scoreMultiplier);
      nextBonusScore += pts;
      nextPrisms += 1;
      nextStreak += 1;
      events.push({ type: 'prism', points: pts, x: itemX, y: item.y, z: nz });
      continue;
    }

    nextCollectibles.push({ ...item, z: nz });
  }

  let nextWaveCounter = state.waveCounter;
  let nextWaveIn = state.nextWaveIn - travel;
  if (!collisionReason && nextWaveIn <= 0) {
    const wave = generateObstacleWave(nextWaveCounter, SPAWN_Z, rng);
    nextObstacles.push(...wave.obstacles);
    nextCollectibles.push(...wave.collectibles);
    nextWaveCounter += 1;
    nextWaveIn = Math.max(10.5, 17.5 - (nextSpeed - cfg.baseSpeed) * 0.25);
  }

  const nextScore = Math.floor(nextDistance * cfg.scoreMultiplier) + nextBonusScore;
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
      speed: nextSpeed,
      bonusScore: nextBonusScore,
      score: nextScore,
      prisms: nextPrisms,
      streak: nextStreak,
      nearMisses: nextNearMisses,
      waveCounter: nextWaveCounter,
      nextWaveIn,
      obstacles: nextObstacles,
      collectibles: nextCollectibles,
      reason: collisionReason,
    },
    events,
  };
}
