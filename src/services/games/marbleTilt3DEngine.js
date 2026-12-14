export const BOARD_HALF_SIZE = 5;
export const MARBLE_RADIUS = 0.34;
export const HOLE_RADIUS = 0.44;
export const GOAL_RADIUS = 0.5;
export const STAR_PICKUP_RADIUS = 0.68;

const ACCEL = 18.0;
const DAMPING = 2.6;
const MAX_SPEED = 9.5;
const RESTITUTION = 0.35;

export const MARBLE_LEVELS = Object.freeze([
  Object.freeze({
    id: 1,
    name: 'Sunlit Study',
    parSec: 18,
    halfSize: BOARD_HALF_SIZE,
    start: Object.freeze({ x: -3.6, z: 3.6 }),
    goal: Object.freeze({ x: 3.6, z: -3.6, r: GOAL_RADIUS }),
    walls: Object.freeze([
      Object.freeze({ x: -1.4, z: 1.5, w: 5.2, h: 0.45 }),
      Object.freeze({ x: 1.4, z: -1.5, w: 5.2, h: 0.45 }),
    ]),
    holes: Object.freeze([]),
    stars: Object.freeze([
      Object.freeze({ id: 'l1-s1', x: 3.2, z: 3.0 }),
      Object.freeze({ id: 'l1-s2', x: 0, z: 0 }),
      Object.freeze({ id: 'l1-s3', x: -3.2, z: -3.0 }),
    ]),
  }),
  Object.freeze({
    id: 2,
    name: 'Birch Corner',
    parSec: 22,
    halfSize: BOARD_HALF_SIZE,
    start: Object.freeze({ x: -3.8, z: -3.8 }),
    goal: Object.freeze({ x: 3.8, z: 3.8, r: GOAL_RADIUS }),
    walls: Object.freeze([
      Object.freeze({ x: -1.6, z: -1.6, w: 0.45, h: 4.8 }),
      Object.freeze({ x: 1.6, z: 1.4, w: 0.45, h: 5.2 }),
    ]),
    holes: Object.freeze([
      Object.freeze({ x: 0, z: 0.6, r: HOLE_RADIUS }),
    ]),
    stars: Object.freeze([
      Object.freeze({ id: 'l2-s1', x: -3.5, z: 3.2 }),
      Object.freeze({ id: 'l2-s2', x: 0, z: -3.0 }),
      Object.freeze({ id: 'l2-s3', x: 3.5, z: -3.2 }),
    ]),
  }),
  Object.freeze({
    id: 3,
    name: 'Twin Bridges',
    parSec: 25,
    halfSize: BOARD_HALF_SIZE,
    start: Object.freeze({ x: -3.8, z: 0 }),
    goal: Object.freeze({ x: 3.8, z: 0, r: GOAL_RADIUS }),
    walls: Object.freeze([
      Object.freeze({ x: -1.5, z: -2.6, w: 0.45, h: 3.2 }),
      Object.freeze({ x: -1.5, z: 2.6, w: 0.45, h: 3.2 }),
      Object.freeze({ x: 1.5, z: 0, w: 0.45, h: 4.4 }),
    ]),
    holes: Object.freeze([
      Object.freeze({ x: 0, z: -1.6, r: HOLE_RADIUS }),
      Object.freeze({ x: 0, z: 1.6, r: HOLE_RADIUS }),
    ]),
    stars: Object.freeze([
      Object.freeze({ id: 'l3-s1', x: -3.2, z: -3.2 }),
      Object.freeze({ id: 'l3-s2', x: 0, z: 0 }),
      Object.freeze({ id: 'l3-s3', x: 3.2, z: 3.2 }),
    ]),
  }),
  Object.freeze({
    id: 4,
    name: 'Spiral Desk',
    parSec: 30,
    halfSize: BOARD_HALF_SIZE,
    start: Object.freeze({ x: -3.8, z: 3.8 }),
    goal: Object.freeze({ x: 0, z: 0, r: GOAL_RADIUS }),
    walls: Object.freeze([
      Object.freeze({ x: -0.6, z: 2.2, w: 6.4, h: 0.45 }),
      Object.freeze({ x: 2.4, z: -0.4, w: 0.45, h: 4.8 }),
      Object.freeze({ x: -0.2, z: -2.4, w: 4.8, h: 0.45 }),
      Object.freeze({ x: -2.4, z: 0.1, w: 0.45, h: 3.0 }),
    ]),
    holes: Object.freeze([
      Object.freeze({ x: 3.7, z: 0.5, r: HOLE_RADIUS }),
      Object.freeze({ x: 0.2, z: -3.7, r: HOLE_RADIUS }),
      Object.freeze({ x: -1.3, z: 0.9, r: HOLE_RADIUS }),
    ]),
    stars: Object.freeze([
      Object.freeze({ id: 'l4-s1', x: 3.6, z: 3.6 }),
      Object.freeze({ id: 'l4-s2', x: 3.6, z: -3.6 }),
      Object.freeze({ id: 'l4-s3', x: -3.6, z: -1.2 }),
    ]),
  }),
  Object.freeze({
    id: 5,
    name: 'Switchback',
    parSec: 32,
    halfSize: BOARD_HALF_SIZE,
    start: Object.freeze({ x: -3.8, z: -3.8 }),
    goal: Object.freeze({ x: 3.8, z: -3.8, r: GOAL_RADIUS }),
    walls: Object.freeze([
      Object.freeze({ x: -2.0, z: -0.8, w: 0.45, h: 6.4 }),
      Object.freeze({ x: 0, z: 0.8, w: 0.45, h: 6.4 }),
      Object.freeze({ x: 2.0, z: -0.8, w: 0.45, h: 6.4 }),
    ]),
    holes: Object.freeze([
      Object.freeze({ x: -3.4, z: 0.4, r: HOLE_RADIUS }),
      Object.freeze({ x: -1.0, z: -0.8, r: HOLE_RADIUS }),
      Object.freeze({ x: 1.0, z: 0.8, r: HOLE_RADIUS }),
      Object.freeze({ x: 3.4, z: 0.4, r: HOLE_RADIUS }),
    ]),
    stars: Object.freeze([
      Object.freeze({ id: 'l5-s1', x: -3.4, z: 3.6 }),
      Object.freeze({ id: 'l5-s2', x: -1.0, z: -3.6 }),
      Object.freeze({ id: 'l5-s3', x: 1.0, z: 3.6 }),
    ]),
  }),
  Object.freeze({
    id: 6,
    name: 'Walnut Vault',
    parSec: 36,
    halfSize: BOARD_HALF_SIZE,
    start: Object.freeze({ x: -3.8, z: 3.8 }),
    goal: Object.freeze({ x: 3.8, z: -3.8, r: GOAL_RADIUS }),
    walls: Object.freeze([
      Object.freeze({ x: -2.2, z: 1.2, w: 3.6, h: 0.45 }),
      Object.freeze({ x: 1.4, z: 2.2, w: 0.45, h: 3.6 }),
      Object.freeze({ x: -0.6, z: -1.4, w: 4.4, h: 0.45 }),
      Object.freeze({ x: 2.2, z: -1.2, w: 0.45, h: 3.8 }),
    ]),
    holes: Object.freeze([
      Object.freeze({ x: -3.4, z: -0.2, r: HOLE_RADIUS }),
      Object.freeze({ x: 0.2, z: 3.2, r: HOLE_RADIUS }),
      Object.freeze({ x: 3.4, z: 2.4, r: HOLE_RADIUS }),
      Object.freeze({ x: 0.8, z: -3.2, r: HOLE_RADIUS }),
      Object.freeze({ x: -2.0, z: -3.4, r: HOLE_RADIUS }),
    ]),
    stars: Object.freeze([
      Object.freeze({ id: 'l6-s1', x: 0, z: 1.2 }),
      Object.freeze({ id: 'l6-s2', x: 3.6, z: 0.2 }),
      Object.freeze({ id: 'l6-s3', x: -3.6, z: -3.6 }),
    ]),
  }),
]);

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function getMarbleLevel(levelIndex = 0) {
  const safeIdx = Math.max(0, Math.min(MARBLE_LEVELS.length - 1, Math.floor(Number(levelIndex) || 0)));
  return MARBLE_LEVELS[safeIdx];
}

export function createMarbleState(levelIndex = 0, { carryScore = 0 } = {}) {
  const safeIdx = Math.max(0, Math.min(MARBLE_LEVELS.length - 1, Math.floor(Number(levelIndex) || 0)));
  const level = MARBLE_LEVELS[safeIdx];
  return {
    levelIndex: safeIdx,
    levelId: level.id,
    x: level.start.x,
    z: level.start.z,
    vx: 0,
    vz: 0,
    tiltX: 0,
    tiltZ: 0,
    collectedStarIds: [],
    falls: 0,
    elapsedSec: 0,
    score: Math.max(0, Math.round(Number(carryScore) || 0)),
    clearBonus: 0,
    status: 'playing', // 'playing' | 'cleared'
  };
}

export function stepMarblePhysics(state, { tiltX = 0, tiltZ = 0, dt = 1 / 60 } = {}) {
  if (!state || state.status !== 'playing') {
    return { state, events: [] };
  }

  const level = getMarbleLevel(state.levelIndex);
  const halfSize = level.halfSize || BOARD_HALF_SIZE;
  const safeDt = clamp(Number(dt) || 1 / 60, 0.001, 0.05);
  const clampedTiltX = clamp(Number(tiltX) || 0, -1, 1);
  const clampedTiltZ = clamp(Number(tiltZ) || 0, -1, 1);

  const dampFactor = Math.exp(-DAMPING * safeDt);
  let vx = (state.vx + clampedTiltX * ACCEL * safeDt) * dampFactor;
  let vz = (state.vz + clampedTiltZ * ACCEL * safeDt) * dampFactor;

  const speed = Math.hypot(vx, vz);
  if (speed > MAX_SPEED) {
    const scale = MAX_SPEED / speed;
    vx *= scale;
    vz *= scale;
  }

  let x = state.x + vx * safeDt;
  let z = state.z + vz * safeDt;
  const events = [];
  let wallHit = false;

  // Outer perimeter containment
  const limit = halfSize - MARBLE_RADIUS;
  if (x < -limit) {
    if (Math.abs(vx) > 1.2) wallHit = true;
    x = -limit;
    vx = Math.abs(vx) * RESTITUTION;
  } else if (x > limit) {
    if (Math.abs(vx) > 1.2) wallHit = true;
    x = limit;
    vx = -Math.abs(vx) * RESTITUTION;
  }

  if (z < -limit) {
    if (Math.abs(vz) > 1.2) wallHit = true;
    z = -limit;
    vz = Math.abs(vz) * RESTITUTION;
  } else if (z > limit) {
    if (Math.abs(vz) > 1.2) wallHit = true;
    z = limit;
    vz = -Math.abs(vz) * RESTITUTION;
  }

  // Interior AABB maze walls
  for (const wall of level.walls) {
    const minX = wall.x - wall.w / 2;
    const maxX = wall.x + wall.w / 2;
    const minZ = wall.z - wall.h / 2;
    const maxZ = wall.z + wall.h / 2;

    const closestX = clamp(x, minX, maxX);
    const closestZ = clamp(z, minZ, maxZ);
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < MARBLE_RADIUS * MARBLE_RADIUS) {
      let nx = 0;
      let nz = 0;
      let overlap = 0;

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        nx = dx / dist;
        nz = dz / dist;
        overlap = MARBLE_RADIUS - dist;
      } else {
        // Center landed directly inside AABB; push out along shallowest axis
        const penLeft = Math.abs(x - minX);
        const penRight = Math.abs(maxX - x);
        const penTop = Math.abs(z - minZ);
        const penBottom = Math.abs(maxZ - z);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) {
          nx = -1;
          overlap = penLeft + MARBLE_RADIUS;
        } else if (minPen === penRight) {
          nx = 1;
          overlap = penRight + MARBLE_RADIUS;
        } else if (minPen === penTop) {
          nz = -1;
          overlap = penTop + MARBLE_RADIUS;
        } else {
          nz = 1;
          overlap = penBottom + MARBLE_RADIUS;
        }
      }

      x += nx * overlap;
      z += nz * overlap;

      const vn = vx * nx + vz * nz;
      if (vn < 0) {
        if (Math.abs(vn) > 1.2) wallHit = true;
        vx -= (1 + RESTITUTION) * vn * nx;
        vz -= (1 + RESTITUTION) * vn * nz;
      }
    }
  }

  if (wallHit) {
    events.push({ type: 'wall' });
  }

  // Star collection
  let nextScore = state.score;
  let nextStars = state.collectedStarIds;
  for (const star of level.stars) {
    if (nextStars.includes(star.id)) continue;
    if (Math.hypot(x - star.x, z - star.z) <= STAR_PICKUP_RADIUS) {
      nextStars = nextStars === state.collectedStarIds ? [...nextStars, star.id] : [...nextStars, star.id];
      nextScore += 100;
      events.push({ type: 'star', starId: star.id, points: 100 });
    }
  }

  const nextElapsed = state.elapsedSec + safeDt;

  // Hole fall reset (keeps elapsedSec and collected stars cleanly)
  for (const hole of level.holes) {
    const triggerRadius = (hole.r || HOLE_RADIUS) - 0.08;
    if (Math.hypot(x - hole.x, z - hole.z) <= triggerRadius) {
      events.push({ type: 'hole' });
      return {
        state: {
          ...state,
          x: level.start.x,
          z: level.start.z,
          vx: 0,
          vz: 0,
          tiltX: clampedTiltX,
          tiltZ: clampedTiltZ,
          collectedStarIds: nextStars,
          falls: state.falls + 1,
          elapsedSec: nextElapsed,
          score: nextScore,
        },
        events,
      };
    }
  }

  // Goal pocket capture
  const goalRadius = (level.goal.r || GOAL_RADIUS) - 0.04;
  if (Math.hypot(x - level.goal.x, z - level.goal.z) <= goalRadius) {
    const timeBonus = Math.max(0, Math.round((level.parSec - nextElapsed) * 15));
    const clearBonus = 250 + timeBonus;
    nextScore += clearBonus;
    events.push({ type: 'goal', clearBonus, timeBonus });
    return {
      state: {
        ...state,
        x: level.goal.x,
        z: level.goal.z,
        vx: 0,
        vz: 0,
        tiltX: clampedTiltX,
        tiltZ: clampedTiltZ,
        collectedStarIds: nextStars,
        elapsedSec: nextElapsed,
        score: nextScore,
        clearBonus,
        status: 'cleared',
      },
      events,
    };
  }

  return {
    state: {
      ...state,
      x,
      z,
      vx,
      vz,
      tiltX: clampedTiltX,
      tiltZ: clampedTiltZ,
      collectedStarIds: nextStars,
      elapsedSec: nextElapsed,
      score: nextScore,
    },
    events,
  };
}
