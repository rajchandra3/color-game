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
  createTelegraphedThreat,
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
  stepTelegraphedThreat,
  tickClosingSpace,
  tickComboMeter,
  tickPowerSpike,
  triggerPowerSpike,
} from '../gameFeelMechanics.js';

export const BOARD_HALF_SIZE = 5;
export const MARBLE_RADIUS = 0.34;
export const HOLE_RADIUS = 0.44;
export const GOAL_RADIUS = 0.5;
export const STAR_PICKUP_RADIUS = 0.68;
export const MARBLE_FEATURED_LEVEL_COUNT = 50;

const ACCEL = 18.0;
const DAMPING = 2.6;
const MAX_SPEED = 9.5;
const RESTITUTION = 0.35;

const GRID_STEP = 0.25;
const GRID_MIN = -4.5;
const GRID_DIM = 37;
const GRID_TOTAL = GRID_DIM * GRID_DIM;
const BFS_CLEARANCE_RADIUS = MARBLE_RADIUS * 1.15; // 2 * 1.15 = 2.3x radius (>= 2.1x diameter clearance)
const DIRS_4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const ROT_COS = [1, 0, -1, 0];
const ROT_SIN = [0, 1, 0, -1];

const FEATURED_STAGE_NAMES = [
  'Cedar Crossing',
  'Maple Alcove',
  'Oak Corridor',
  'Teak Terrace',
  'Ashwood Loop',
  'Pine Hollow',
  'Elm Switchback',
  'Cherry Chamber',
  'Alder Promenade',
  'Hickory Turn',
  'Bamboo Drift',
  'Redwood Spire',
  'Chestnut Gate',
  'Sycamore Ridge',
  'Cypress Vault',
  'Willow Detour',
  'Linden Bridge',
  'Juniper Bend',
  'Sequoia Maze',
  'Aspen Split',
  'Spruce Pocket',
  'Hazel Arch',
  'Poplar Run',
  'Rowan Pass',
  'Magnolia Ring',
  'Acacia Slalom',
  'Balsa Trail',
  'Boxwood Keep',
  'Ebony Trench',
  'Mahogany Arc',
  'Rosewood Fork',
  'Sandalwood Grid',
  'Banyan Curve',
  'Ironwood Hall',
  'Hemlock Path',
  'Dogwood Lane',
  'Tamarack Basin',
  'Locust Crossing',
  'Beech Gallery',
  'Birch Labyrinth',
  'Laurel Circuit',
  'Olive Courtyard',
  'Figwood Crest',
  'Summit Chamber',
];

const ENDLESS_ADJECTIVES = [
  'Amber',
  'Brass',
  'Cedar',
  'Dusk',
  'Emerald',
  'Flint',
  'Gilded',
  'Ivory',
  'Jade',
  'Ochre',
  'Quartz',
  'Sable',
  'Timber',
  'Umber',
  'Velvet',
  'Walnut',
];

const ENDLESS_NOUNS = [
  'Arcade',
  'Basin',
  'Circuit',
  'Corridor',
  'Drift',
  'Gallery',
  'Labyrinth',
  'Passage',
  'Promenade',
  'Ring',
  'Slalom',
  'Vault',
];

const HANDCRAFTED_LEVELS = [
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
];

function createSeededRng(levelNumber) {
  let state = (Math.imul(levelNumber ^ 0x9e3779b9, 0x85ebca6b) >>> 0);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng(items, rng) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function roundCoord(val) {
  return Math.round(val * 100) / 100;
}

function rotateVec(x, z, rotIdx) {
  const c = ROT_COS[rotIdx & 3];
  const s = ROT_SIN[rotIdx & 3];
  return { x: roundCoord(x * c - z * s), z: roundCoord(x * s + z * c) };
}

function rotateWall(wall, rotIdx) {
  const p = rotateVec(wall.x, wall.z, rotIdx);
  const swap = (rotIdx & 1) === 1;
  return {
    x: p.x,
    z: p.z,
    w: roundCoord(swap ? wall.h : wall.w),
    h: roundCoord(swap ? wall.w : wall.h),
  };
}

function distSqToWall(x, z, wall) {
  const hw = wall.w / 2;
  const hh = wall.h / 2;
  const dx = Math.max(wall.x - hw - x, 0, x - (wall.x + hw));
  const dz = Math.max(wall.z - hh - z, 0, z - (wall.z + hh));
  return dx * dx + dz * dz;
}

function minWallDist(x, z, walls) {
  let minSq = Infinity;
  for (const wall of walls) {
    const dSq = distSqToWall(x, z, wall);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

function gridCoord(idx) {
  return GRID_MIN + idx * GRID_STEP;
}

function toGridIndex(val) {
  return Math.max(0, Math.min(GRID_DIM - 1, Math.round((val - GRID_MIN) / GRID_STEP)));
}

function buildWallClearanceMask(walls, clearanceRadius) {
  const mask = new Uint8Array(GRID_TOTAL);
  const maxCoord = BOARD_HALF_SIZE - clearanceRadius;
  const clearSq = clearanceRadius * clearanceRadius;
  for (let gz = 0; gz < GRID_DIM; gz += 1) {
    const z = gridCoord(gz);
    if (Math.abs(z) > maxCoord) continue;
    for (let gx = 0; gx < GRID_DIM; gx += 1) {
      const x = gridCoord(gx);
      if (Math.abs(x) > maxCoord) continue;
      let clear = true;
      for (const wall of walls) {
        if (distSqToWall(x, z, wall) < clearSq) {
          clear = false;
          break;
        }
      }
      if (clear) {
        mask[gz * GRID_DIM + gx] = 1;
      }
    }
  }
  return mask;
}

function isGridNodeClear(wallMask, x, z, holes, clearanceRadius) {
  for (const hole of holes) {
    if (Math.hypot(x - hole.x, z - hole.z) < (hole.r || HOLE_RADIUS) + clearanceRadius) {
      return false;
    }
  }
  return wallMask !== 0;
}

function runGridBfs(wallMask, holes, start, goal, clearanceRadius) {
  const sx = toGridIndex(start.x);
  const sz = toGridIndex(start.z);
  const gx = toGridIndex(goal.x);
  const gz = toGridIndex(goal.z);
  const startKey = sz * GRID_DIM + sx;
  const goalKey = gz * GRID_DIM + gx;

  const dist = new Int16Array(GRID_TOTAL);
  dist.fill(-1);

  if (!isGridNodeClear(wallMask[startKey], gridCoord(sx), gridCoord(sz), holes, clearanceRadius)) {
    return { goalReachable: false, reachable: [] };
  }

  const queue = new Int32Array(GRID_TOTAL);
  let head = 0;
  let tail = 0;
  queue[tail++] = startKey;
  dist[startKey] = 0;

  const reachable = [];
  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % GRID_DIM;
    const cz = (cur - cx) / GRID_DIM;
    const curX = gridCoord(cx);
    const curZ = gridCoord(cz);
    reachable.push({ x: curX, z: curZ, d: dist[cur] });

    for (const [dx, dz] of DIRS_4) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nx >= GRID_DIM || nz < 0 || nz >= GRID_DIM) continue;
      const nKey = nz * GRID_DIM + nx;
      if (dist[nKey] !== -1) continue;
      if (!isGridNodeClear(wallMask[nKey], gridCoord(nx), gridCoord(nz), holes, clearanceRadius)) continue;
      dist[nKey] = dist[cur] + 1;
      queue[tail++] = nKey;
    }
  }

  return {
    goalReachable: dist[goalKey] >= 0,
    reachable,
  };
}

function buildGridMazeLayout(gridCount, centers, wallLines, wallThick, braidRate, rng) {
  const visited = Array.from({ length: gridCount }, () => Array(gridCount).fill(false));
  const openRight = Array.from({ length: gridCount }, () => Array(gridCount - 1).fill(false));
  const openDown = Array.from({ length: gridCount - 1 }, () => Array(gridCount).fill(false));

  const stack = [[Math.floor(rng() * gridCount), Math.floor(rng() * gridCount)]];
  visited[stack[0][0]][stack[0][1]] = true;

  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1];
    const neighbors = [];
    for (const [dr, dc] of DIRS_4) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < gridCount && nc >= 0 && nc < gridCount && !visited[nr][nc]) {
        neighbors.push([nr, nc]);
      }
    }
    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }
    const [nr, nc] = neighbors[Math.floor(rng() * neighbors.length)];
    if (nr === r) {
      openRight[r][Math.min(c, nc)] = true;
    } else {
      openDown[Math.min(r, nr)][c] = true;
    }
    visited[nr][nc] = true;
    stack.push([nr, nc]);
  }

  for (let r = 0; r < gridCount; r += 1) {
    for (let c = 0; c < gridCount - 1; c += 1) {
      if (!openRight[r][c] && rng() < braidRate) openRight[r][c] = true;
    }
  }
  for (let r = 0; r < gridCount - 1; r += 1) {
    for (let c = 0; c < gridCount; c += 1) {
      if (!openDown[r][c] && rng() < braidRate) openDown[r][c] = true;
    }
  }

  const cellSpan = centers[1] - centers[0];
  const walls = [];
  // Merge vertical runs along each interior column divider
  for (let c = 0; c < gridCount - 1; c += 1) {
    let runStart = -1;
    for (let r = 0; r <= gridCount; r += 1) {
      const closed = r < gridCount && !openRight[r][c];
      if (closed && runStart === -1) {
        runStart = r;
      } else if (!closed && runStart !== -1) {
        const len = r - runStart;
        const zCenter = (centers[runStart] + centers[r - 1]) / 2;
        walls.push({
          x: roundCoord(wallLines[c]),
          z: roundCoord(zCenter),
          w: wallThick,
          h: roundCoord(len * cellSpan + wallThick * 0.9),
        });
        runStart = -1;
      }
    }
  }
  // Merge horizontal runs along each interior row divider
  for (let r = 0; r < gridCount - 1; r += 1) {
    let runStart = -1;
    for (let c = 0; c <= gridCount; c += 1) {
      const closed = c < gridCount && !openDown[r][c];
      if (closed && runStart === -1) {
        runStart = c;
      } else if (!closed && runStart !== -1) {
        const len = c - runStart;
        const xCenter = (centers[runStart] + centers[c - 1]) / 2;
        walls.push({
          x: roundCoord(xCenter),
          z: roundCoord(wallLines[r]),
          w: roundCoord(len * cellSpan + wallThick * 0.9),
          h: wallThick,
        });
        runStart = -1;
      }
    }
  }

  const corners = [
    [{ x: centers[0], z: centers[gridCount - 1] }, { x: centers[gridCount - 1], z: centers[0] }],
    [{ x: centers[0], z: centers[0] }, { x: centers[gridCount - 1], z: centers[gridCount - 1] }],
    [{ x: centers[gridCount - 1], z: centers[0] }, { x: centers[0], z: centers[gridCount - 1] }],
    [{ x: centers[gridCount - 1], z: centers[gridCount - 1] }, { x: centers[0], z: centers[0] }],
  ];
  const [start, goal] = corners[Math.floor(rng() * corners.length)];
  return { walls, start, goal };
}

function buildSwitchbackLayout(levelNumber, rng) {
  const rotIdx = Math.floor(rng() * 4);
  const useFour = levelNumber >= 18 && rng() > 0.35;
  const xs = useFour ? [-2.75, -0.9, 0.9, 2.75] : [-2.25, 0, 2.25];
  const rawWalls = xs.map((x, idx) => {
    const dir = idx % 2 === 0 ? -1 : 1;
    return { x, z: dir * 0.9, w: 0.42, h: 6.4 };
  });
  const startRaw = { x: -3.75, z: -3.75 };
  const endZ = xs.length % 2 === 0 ? 3.75 : -3.75;
  const goalRaw = { x: 3.75, z: endZ };
  return {
    walls: rawWalls.map((w) => rotateWall(w, rotIdx)),
    start: rotateVec(startRaw.x, startRaw.z, rotIdx),
    goal: rotateVec(goalRaw.x, goalRaw.z, rotIdx),
  };
}

function buildSpiralVaultLayout(rng) {
  const rotIdx = Math.floor(rng() * 4);
  const rawWalls = [
    { x: -0.6, z: 2.3, w: 6.6, h: 0.44 },
    { x: 2.5, z: -0.2, w: 0.44, h: 5.0 },
    { x: -0.1, z: -2.5, w: 5.2, h: 0.44 },
    { x: -2.5, z: -0.4, w: 0.44, h: 2.4 },
    { x: 0.1, z: 0.9, w: 2.4, h: 0.42 },
  ];
  const toCenter = rng() > 0.35;
  const startRaw = { x: -3.75, z: 3.75 };
  const goalRaw = toCenter ? { x: 0, z: -0.5 } : { x: 3.75, z: -3.75 };
  return {
    walls: rawWalls.map((w) => rotateWall(w, rotIdx)),
    start: rotateVec(startRaw.x, startRaw.z, rotIdx),
    goal: rotateVec(goalRaw.x, goalRaw.z, rotIdx),
  };
}

function buildStageLayout(levelNumber, rng) {
  const archetype = (levelNumber - 7) % 4;
  if (archetype === 0) {
    return buildGridMazeLayout(5, [-4, -2, 0, 2, 4], [-3, -1, 1, 3], 0.42, 0.3, rng);
  }
  if (archetype === 1) {
    return buildSwitchbackLayout(levelNumber, rng);
  }
  if (archetype === 2) {
    return buildGridMazeLayout(4, [-3.75, -1.25, 1.25, 3.75], [-2.5, 0, 2.5], 0.44, 0.35, rng);
  }
  return buildSpiralVaultLayout(rng);
}

function stageNameFor(levelNumber) {
  if (levelNumber <= MARBLE_FEATURED_LEVEL_COUNT) {
    return FEATURED_STAGE_NAMES[levelNumber - 7];
  }
  const offset = levelNumber - MARBLE_FEATURED_LEVEL_COUNT - 1;
  const adj = ENDLESS_ADJECTIVES[offset % ENDLESS_ADJECTIVES.length];
  const noun = ENDLESS_NOUNS[Math.floor(offset / ENDLESS_ADJECTIVES.length) % ENDLESS_NOUNS.length];
  return `${adj} ${noun}`;
}

function freezeLevel(level) {
  return Object.freeze({
    ...level,
    start: Object.freeze({ ...level.start }),
    goal: Object.freeze({ ...level.goal }),
    walls: Object.freeze(level.walls.map((w) => Object.freeze({ ...w }))),
    holes: Object.freeze(level.holes.map((h) => Object.freeze({ ...h }))),
    stars: Object.freeze(level.stars.map((s) => Object.freeze({ ...s }))),
  });
}

const generatedLevelCache = new Map();

export function generateMarbleLevel(levelNumber) {
  const safeNum = Math.max(1, Math.floor(Number(levelNumber) || 1));
  if (safeNum <= HANDCRAFTED_LEVELS.length) {
    return HANDCRAFTED_LEVELS[safeNum - 1];
  }
  if (generatedLevelCache.has(safeNum)) {
    return generatedLevelCache.get(safeNum);
  }

  const rng = createSeededRng(safeNum);
  const { walls, start, goal } = buildStageLayout(safeNum, rng);
  const goalObj = { x: goal.x, z: goal.z, r: GOAL_RADIUS };
  const wallMask = buildWallClearanceMask(walls, BFS_CLEARANCE_RADIUS);
  const baseBfs = runGridBfs(wallMask, [], start, goalObj, BFS_CLEARANCE_RADIUS);

  const holeEdgeMargin = BOARD_HALF_SIZE - HOLE_RADIUS - 0.38;
  const holeCandidates = shuffleWithRng(
    baseBfs.reachable.filter(
      (pt) =>
        Math.abs(pt.x) <= holeEdgeMargin &&
        Math.abs(pt.z) <= holeEdgeMargin &&
        minWallDist(pt.x, pt.z, walls) >= HOLE_RADIUS + 0.28 &&
        Math.hypot(pt.x - start.x, pt.z - start.z) >= HOLE_RADIUS + MARBLE_RADIUS + 0.85 &&
        Math.hypot(pt.x - goalObj.x, pt.z - goalObj.z) >= HOLE_RADIUS + GOAL_RADIUS + 0.7
    ),
    rng
  );

  const targetHoles = Math.min(9, 2 + Math.floor((safeNum - 5) / 5));
  const minKeep = Math.max(18, Math.floor(baseBfs.reachable.length * 0.72));
  const holes = [];

  for (let i = 0; i < holeCandidates.length && holes.length < targetHoles && i < 42; i += 1) {
    const cand = holeCandidates[i];
    const farFromOtherHoles = holes.every(
      (h) => Math.hypot(cand.x - h.x, cand.z - h.z) >= HOLE_RADIUS * 2 + 0.65
    );
    if (!farFromOtherHoles) continue;

    const trialHoles = [...holes, { x: cand.x, z: cand.z, r: HOLE_RADIUS }];
    const trialBfs = runGridBfs(wallMask, trialHoles, start, goalObj, BFS_CLEARANCE_RADIUS);
    if (trialBfs.goalReachable && trialBfs.reachable.length >= minKeep) {
      holes.push({ x: cand.x, z: cand.z, r: HOLE_RADIUS });
    }
  }

  const finalBfs = runGridBfs(wallMask, holes, start, goalObj, BFS_CLEARANCE_RADIUS);
  const starPool = finalBfs.reachable.filter(
    (pt) =>
      Math.hypot(pt.x - start.x, pt.z - start.z) >= 1.35 &&
      Math.hypot(pt.x - goalObj.x, pt.z - goalObj.z) >= 1.35 &&
      minWallDist(pt.x, pt.z, walls) >= MARBLE_RADIUS + 0.24 &&
      holes.every((h) => Math.hypot(pt.x - h.x, pt.z - h.z) >= HOLE_RADIUS + MARBLE_RADIUS + 0.35)
  );

  const pickedStars = [];
  const buckets = [0.22, 0.52, 0.82];
  for (const frac of buckets) {
    const idealIdx = Math.min(starPool.length - 1, Math.floor(starPool.length * frac));
    let chosen = null;
    for (let offset = 0; offset < starPool.length; offset += 1) {
      const idx = (idealIdx + offset) % starPool.length;
      const cand = starPool[idx];
      if (pickedStars.every((s) => Math.hypot(cand.x - s.x, cand.z - s.z) >= 1.8)) {
        chosen = cand;
        break;
      }
    }
    pickedStars.push(chosen || starPool[idealIdx]);
  }

  const level = freezeLevel({
    id: safeNum,
    name: stageNameFor(safeNum),
    parSec: Math.min(54, 24 + Math.floor((safeNum - 6) * 0.55)),
    halfSize: BOARD_HALF_SIZE,
    start,
    goal: goalObj,
    walls,
    holes,
    stars: pickedStars.map((pt, idx) => ({
      id: `l${safeNum}-s${idx + 1}`,
      x: pt.x,
      z: pt.z,
    })),
  });

  if (generatedLevelCache.size >= 64) {
    const oldestKey = generatedLevelCache.keys().next().value;
    generatedLevelCache.delete(oldestKey);
  }
  generatedLevelCache.set(safeNum, level);
  return level;
}

export const MARBLE_LEVELS = Object.freeze([
  ...HANDCRAFTED_LEVELS,
  ...Array.from(
    { length: MARBLE_FEATURED_LEVEL_COUNT - HANDCRAFTED_LEVELS.length },
    (_, idx) => generateMarbleLevel(HANDCRAFTED_LEVELS.length + idx + 1)
  ),
]);

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function getMarbleLevel(levelIndex = 0) {
  const safeIdx = Math.max(0, Math.floor(Number(levelIndex) || 0));
  if (safeIdx < MARBLE_LEVELS.length) {
    return MARBLE_LEVELS[safeIdx];
  }
  return generateMarbleLevel(safeIdx + 1);
}

export function createMarbleState(levelIndex = 0, { carryScore = 0 } = {}) {
  const safeIdx = Math.max(0, Math.floor(Number(levelIndex) || 0));
  const level = getMarbleLevel(safeIdx);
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
    pot: createPressYourLuckPot({ baseStep: 20, maxStepMultiplier: 16 }),
    combo: createComboMeter({ decaySec: 4.5, maxMultiplier: 5, maxRepeatSameMove: 5 }),
    energy: createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 }),
    brakeShieldActive: false,
    powerSpike: createPowerSpike({ durationSec: 8, warningSec: 3 }),
    ownedPerks: [],
    pendingPerkChoices: null,
    synergy: computeSynergyMultiplier([]),
    unlockedTools: [],
    closingSpace: createClosingSpace({ initialRadius: 1, announceLeadSec: 8 }),
    telegraph: createTelegraphedThreat({
      id: `gust-l${level.id}`,
      kind: 'wind_gust',
      windupSec: 0.6,
      strikeSec: 0.14,
      recoverSec: 2.4,
    }),
    pacing: evaluateSessionPacing(0),
    shortcutUsed: false,
    lastReaction: null,
  };
}

export function bankMarblePot(state) {
  if (!state || !state.pot || state.pot.unbanked <= 0) return state;
  const nextPot = bankPressYourLuck(state.pot);
  const banked = nextPot.bankedDelta || 0;
  if (banked <= 0) return state;
  return {
    ...state,
    pot: nextPot,
    score: (state.score || 0) + banked,
  };
}

export function spendMarbleEnergy(state, mode = 'survive') {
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
        brakeShieldActive: true,
        vx: (state.vx || 0) * 0.4,
        vz: (state.vz || 0) * 0.4,
      },
    };
  }
  return {
    spent: true,
    mode: 'overdrive',
    state: {
      ...state,
      energy: res.state,
      powerSpike: triggerPowerSpike(
        state.powerSpike || createPowerSpike({ durationSec: 8, warningSec: 3 })
      ),
    },
  };
}

export function applyMarblePerk(state, perk) {
  if (!state || !perk) return state;
  const ownedPerks = [...(state.ownedPerks || []), perk];
  return {
    ...state,
    ownedPerks,
    synergy: computeSynergyMultiplier(ownedPerks),
    pendingPerkChoices: null,
  };
}

export function triggerMarbleShortcutBoost(state) {
  if (!state || state.status !== 'playing' || state.shortcutUsed) return state;
  const sc = evaluateHiddenShortcut({ spotted: true, skillScore: 0.85, baseBonusPct: 14 });
  if (!sc.triggered) return state;
  const level = getMarbleLevel(state.levelIndex);
  const dx = level.goal.x - state.x;
  const dz = level.goal.z - state.z;
  const dist = Math.max(0.01, Math.hypot(dx, dz));
  return {
    ...state,
    shortcutUsed: true,
    vx: clamp(state.vx + (dx / dist) * 3.2, -MAX_SPEED, MAX_SPEED),
    vz: clamp(state.vz + (dz / dist) * 3.2, -MAX_SPEED, MAX_SPEED),
    score: (state.score || 0) + Math.round(60 * (1 + sc.bonusPct / 100)),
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
  let nextPot = state.pot || createPressYourLuckPot({ baseStep: 20, maxStepMultiplier: 16 });
  let nextCombo = tickComboMeter(
    state.combo || createComboMeter({ decaySec: 4.5, maxMultiplier: 5, maxRepeatSameMove: 5 }),
    safeDt
  );
  let nextEnergy = state.energy || createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 });
  let nextBrakeShield = Boolean(state.brakeShieldActive);
  let nextPowerSpike = tickPowerSpike(
    state.powerSpike || createPowerSpike({ durationSec: 8, warningSec: 3 }),
    safeDt
  );
  const nextElapsed = state.elapsedSec + safeDt;
  const closingCfg =
    state.closingSpace?.steps ? state.closingSpace : createClosingSpace({ initialRadius: 1, announceLeadSec: 8 });
  const nextClosingSpace = {
    ...closingCfg,
    ...tickClosingSpace(closingCfg, nextElapsed),
  };
  const nextPacing = evaluateSessionPacing(nextElapsed);
  let nextTelegraph = state.telegraph ? stepTelegraphedThreat(state.telegraph, safeDt) : null;
  if (!nextTelegraph || nextTelegraph.phase === 'done') {
    nextTelegraph = createTelegraphedThreat({
      id: `gust-l${level.id}-${Math.floor(nextElapsed)}`,
      kind: 'wind_gust',
      windupSec: 0.6,
      strikeSec: 0.14,
      recoverSec: 2.6,
    });
  }
  const synergy = state.synergy || computeSynergyMultiplier(state.ownedPerks || []);
  let nextLastReaction = state.lastReaction || null;

  for (const star of level.stars) {
    if (nextStars.includes(star.id)) continue;
    if (Math.hypot(x - star.x, z - star.z) <= STAR_PICKUP_RADIUS) {
      nextStars = nextStars === state.collectedStarIds ? [...nextStars, star.id] : [...nextStars, star.id];
      const nearHole = (level.holes || []).some(
        (h) => Math.hypot(star.x - h.x, star.z - h.z) <= 2.0
      );
      const riskEval = evaluateRiskReward({
        risky: nearHole,
        basePoints: 100,
        riskMultiplier: nearHole ? 1.5 : 1,
        safeMultiplier: 1,
      });
      nextPot = stepPressYourLuck(nextPot, nearHole ? 35 : 20);
      nextCombo = registerComboHit(nextCombo, nearHole ? 'risk-star' : 'star');
      nextEnergy = earnEnergy(nextEnergy, nearHole ? 38 : 28);
      if (nextPowerSpike.active) {
        const react = resolveSystemCollision('wind', 'fire');
        if (react.collided) nextLastReaction = react;
      }
      const spikeMult = nextPowerSpike.active ? 2 : 1;
      const pts = Math.round(riskEval.points * spikeMult * synergy.multiplier);
      nextScore += pts;
      events.push({
        type: 'star',
        starId: star.id,
        points: pts,
        risky: nearHole,
        comboStep: nextCombo.pitchStep,
      });
    }
  }

  // Hole fall reset (keeps elapsedSec and collected stars cleanly)
  for (const hole of level.holes) {
    const triggerRadius = (hole.r || HOLE_RADIUS) - 0.08;
    if (Math.hypot(x - hole.x, z - hole.z) <= triggerRadius) {
      if (nextBrakeShield) {
        nextBrakeShield = false;
        const pushDx = x - hole.x || 0.2;
        const pushDz = z - hole.z || 0.2;
        const pushLen = Math.max(0.01, Math.hypot(pushDx, pushDz));
        x = hole.x + (pushDx / pushLen) * ((hole.r || HOLE_RADIUS) + 0.24);
        z = hole.z + (pushDz / pushLen) * ((hole.r || HOLE_RADIUS) + 0.24);
        vx *= -0.35;
        vz *= -0.35;
        events.push({ type: 'shield_save' });
        break;
      }
      events.push({ type: 'hole' });
      const bustedPot = bustPressYourLuck(nextPot);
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
          pot: bustedPot,
          combo: nextCombo,
          energy: nextEnergy,
          brakeShieldActive: false,
          powerSpike: nextPowerSpike,
          closingSpace: nextClosingSpace,
          telegraph: nextTelegraph,
          pacing: nextPacing,
          lastReaction: nextLastReaction,
        },
        events,
      };
    }
  }

  // Goal pocket capture
  const goalRadius = (level.goal.r || GOAL_RADIUS) - 0.04;
  if (Math.hypot(x - level.goal.x, z - level.goal.z) <= goalRadius) {
    const timeBonus = Math.max(0, Math.round((level.parSec - nextElapsed) * 15));
    const timingEval = evaluatePerfectTiming(
      Math.max(0, (nextElapsed - level.parSec * 0.55) * 20),
      { perfectWindowMs: 120, goodWindowMs: 300 }
    );
    const comeback = computeComebackAssist({
      currentScore: nextScore,
      targetOrBest: nextScore + 200,
      livesRemaining: Math.max(1, 3 - state.falls),
      maxLives: 3,
    });
    const clearBonus = Math.round(
      (250 + timeBonus) * (nextPowerSpike.active ? 1.5 : 1) * synergy.multiplier
    );
    nextScore += clearBonus;
    const toolEval = evaluateToolUnlocks(nextScore, state.unlockedTools || []);
    const nextPendingPerks =
      (state.ownedPerks || []).length < 3
        ? rollPickOneOfThree((state.ownedPerks || []).map((p) => p.id))
        : null;
    events.push({
      type: 'goal',
      clearBonus,
      timeBonus,
      timingTier: timingEval.tier,
      comebackActive: comeback.active,
    });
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
        pot: nextPot,
        combo: nextCombo,
        energy: nextEnergy,
        brakeShieldActive: nextBrakeShield,
        powerSpike: nextPowerSpike,
        closingSpace: nextClosingSpace,
        telegraph: nextTelegraph,
        pacing: nextPacing,
        unlockedTools: toolEval.unlocked.map((t) => t.id),
        pendingPerkChoices: nextPendingPerks,
        lastReaction: nextLastReaction,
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
      pot: nextPot,
      combo: nextCombo,
      energy: nextEnergy,
      brakeShieldActive: nextBrakeShield,
      powerSpike: nextPowerSpike,
      closingSpace: nextClosingSpace,
      telegraph: nextTelegraph,
      pacing: nextPacing,
      lastReaction: nextLastReaction,
    },
    events,
  };
}
