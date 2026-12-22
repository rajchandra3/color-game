export const SNAKE_GRID_SIZE = 16;

export const SNAKE_MODES = Object.freeze({
  zen: Object.freeze({
    key: 'zen',
    label: 'Zen Wrap',
    description: 'Wrap-around walls & chill rhythm',
    wrapWalls: true,
    speedMs: 145,
    minSpeedMs: 92,
    scoreMultiplier: 1,
    applePoints: 10,
    bonusPoints: 35,
  }),
  classic: Object.freeze({
    key: 'classic',
    label: 'Classic Walls',
    description: 'Solid studio walls & 1.5x score',
    wrapWalls: false,
    speedMs: 132,
    minSpeedMs: 78,
    scoreMultiplier: 1.5,
    applePoints: 15,
    bonusPoints: 50,
  }),
});

export const DIRECTIONS = Object.freeze({
  up: Object.freeze({ dx: 0, dy: -1 }),
  down: Object.freeze({ dx: 0, dy: 1 }),
  left: Object.freeze({ dx: -1, dy: 0 }),
  right: Object.freeze({ dx: 1, dy: 0 }),
});

const OPPOSITE_DIR = Object.freeze({
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
});

export const BONUS_FRUIT_INTERVAL = 5;
export const BONUS_FRUIT_TTL_TICKS = 32;

export function getSnakeMode(mode = 'zen') {
  return SNAKE_MODES[mode] || SNAKE_MODES.zen;
}

export function isOppositeDirection(dirA, dirB) {
  return OPPOSITE_DIR[dirA] === dirB;
}

export function spawnFoodCell(snake = [], excludeCells = [], rng = Math.random, gridSize = SNAKE_GRID_SIZE) {
  const occupied = new Set();
  for (const seg of snake) {
    occupied.add(`${seg.x},${seg.y}`);
  }
  for (const cell of excludeCells) {
    if (cell && typeof cell.x === 'number' && typeof cell.y === 'number') {
      occupied.add(`${cell.x},${cell.y}`);
    }
  }

  const empty = [];
  for (let y = 0; y < gridSize; y += 1) {
    for (let x = 0; x < gridSize; x += 1) {
      if (!occupied.has(`${x},${y}`)) {
        empty.push({ x, y });
      }
    }
  }

  if (empty.length === 0) return null;
  const roll = Math.min(Math.max(Number(rng?.()) || 0, 0), 0.999999999);
  return empty[Math.floor(roll * empty.length)];
}

export function createSnakeState(mode = 'zen', rng = Math.random) {
  const cfg = getSnakeMode(mode);
  const midY = Math.floor(SNAKE_GRID_SIZE / 2);
  const snake = [
    { x: 7, y: midY },
    { x: 6, y: midY },
    { x: 5, y: midY },
  ];
  const food = spawnFoodCell(snake, [], rng, SNAKE_GRID_SIZE) || { x: 11, y: midY };

  return {
    mode: cfg.key,
    gridSize: SNAKE_GRID_SIZE,
    snake,
    direction: 'right',
    turnQueue: [],
    food,
    bonusFood: null,
    score: 0,
    applesEaten: 0,
    bonusEaten: 0,
    status: 'ready', // 'ready' | 'playing' | 'paused' | 'gameover' | 'won'
    reason: '',
    revivedUsed: false,
  };
}

/**
 * 2-turn input buffer preventing 180-degree self-reversal even when two keys are pressed within one tick.
 */
export function queueDirection(state, nextDir) {
  if (!state || !DIRECTIONS[nextDir]) return state;
  const queue = Array.isArray(state.turnQueue) ? state.turnQueue : [];
  if (queue.length >= 2) return state;

  const anchorDir = queue.length > 0 ? queue[queue.length - 1] : state.direction;
  if (nextDir === anchorDir || isOppositeDirection(nextDir, anchorDir)) {
    return state;
  }

  return {
    ...state,
    turnQueue: [...queue, nextDir],
  };
}

export function getTickIntervalMs(state) {
  const cfg = getSnakeMode(state?.mode);
  const apples = Math.max(0, Number(state?.applesEaten) || 0);
  const reduction = Math.min(cfg.speedMs - cfg.minSpeedMs, Math.floor(apples * 2.2));
  return Math.max(cfg.minSpeedMs, cfg.speedMs - reduction);
}

export function stepSnake(state, rng = Math.random) {
  if (!state || state.status === 'gameover' || state.status === 'won') {
    return { state, ate: null, gameOver: false, won: false };
  }

  const cfg = getSnakeMode(state.mode);
  const gridSize = state.gridSize || SNAKE_GRID_SIZE;
  const queue = Array.isArray(state.turnQueue) ? state.turnQueue : [];
  const nextDir = queue.length > 0 && DIRECTIONS[queue[0]] ? queue[0] : state.direction;
  const restQueue = queue.length > 0 ? queue.slice(1) : [];

  const vec = DIRECTIONS[nextDir] || DIRECTIONS.right;
  const head = state.snake[0];
  let nextX = head.x + vec.dx;
  let nextY = head.y + vec.dy;

  if (cfg.wrapWalls) {
    nextX = (nextX + gridSize) % gridSize;
    nextY = (nextY + gridSize) % gridSize;
  } else if (nextX < 0 || nextX >= gridSize || nextY < 0 || nextY >= gridSize) {
    return {
      state: {
        ...state,
        direction: nextDir,
        turnQueue: restQueue,
        status: 'gameover',
        reason: 'wall',
      },
      ate: null,
      gameOver: true,
      won: false,
    };
  }

  const nextHead = { x: nextX, y: nextY };
  const ateRegular = Boolean(state.food && nextHead.x === state.food.x && nextHead.y === state.food.y);
  const ateBonus = Boolean(
    state.bonusFood && nextHead.x === state.bonusFood.x && nextHead.y === state.bonusFood.y
  );
  const growing = ateRegular || ateBonus;

  // Tail vacates unless growing on this tick
  const bodyToCheck = growing ? state.snake : state.snake.slice(0, -1);
  const hitSelf = bodyToCheck.some((seg) => seg.x === nextHead.x && seg.y === nextHead.y);
  if (hitSelf) {
    return {
      state: {
        ...state,
        direction: nextDir,
        turnQueue: restQueue,
        status: 'gameover',
        reason: 'self',
      },
      ate: null,
      gameOver: true,
      won: false,
    };
  }

  const nextSnake = growing
    ? [nextHead, ...state.snake]
    : [nextHead, ...state.snake.slice(0, -1)];

  let nextScore = state.score;
  let nextApples = state.applesEaten;
  let nextBonusEaten = state.bonusEaten || 0;
  let nextFood = state.food;
  let nextBonusFood = state.bonusFood
    ? { ...state.bonusFood, ttl: state.bonusFood.ttl - 1 }
    : null;

  if (nextBonusFood && nextBonusFood.ttl <= 0) {
    nextBonusFood = null;
  }

  let ate = null;
  if (ateRegular) {
    nextApples += 1;
    nextScore += cfg.applePoints;
    ate = { type: 'apple', points: cfg.applePoints, cell: nextHead };
    if (nextApples % BONUS_FRUIT_INTERVAL === 0 && !nextBonusFood) {
      const bonusCell = spawnFoodCell(nextSnake, [], rng, gridSize);
      if (bonusCell) {
        nextBonusFood = { ...bonusCell, ttl: BONUS_FRUIT_TTL_TICKS };
      }
    }
    nextFood = spawnFoodCell(nextSnake, nextBonusFood ? [nextBonusFood] : [], rng, gridSize);
  } else if (ateBonus) {
    nextBonusEaten += 1;
    nextScore += cfg.bonusPoints;
    nextBonusFood = null;
    ate = { type: 'bonus', points: cfg.bonusPoints, cell: nextHead };
  }

  const won = nextSnake.length >= gridSize * gridSize || (ateRegular && !nextFood);
  const nextStatus = won ? 'won' : state.status === 'ready' ? 'playing' : state.status;

  return {
    state: {
      ...state,
      snake: nextSnake,
      direction: nextDir,
      turnQueue: restQueue,
      food: nextFood,
      bonusFood: nextBonusFood,
      score: nextScore,
      applesEaten: nextApples,
      bonusEaten: nextBonusEaten,
      status: nextStatus,
      reason: won ? 'board_full' : '',
    },
    ate,
    gameOver: false,
    won,
  };
}

/**
 * Revives an ended Snake Zen run any number of times by trimming up to 3 tail segments
 * (preserving min length 3) and choosing a safe immediate heading (or relocating to board
 * center if completely coiled/cornered) so the player never instantly re-collides.
 */
export function reviveSnakeState(state) {
  if (!state || state.status !== 'gameover') return state;
  const cfg = getSnakeMode(state.mode);
  const gridSize = state.gridSize || SNAKE_GRID_SIZE;
  const trimmedCount = Math.max(3, state.snake.length - 3);
  let nextSnake = state.snake.slice(0, trimmedCount);
  const head = nextSnake[0];
  const body = nextSnake.slice(1);

  const candidateDirs = [state.direction, 'up', 'right', 'down', 'left'];
  let safeDir = null;
  for (const dir of candidateDirs) {
    if (body.length > 0 && isOppositeDirection(dir, state.direction)) continue;
    const vec = DIRECTIONS[dir];
    let nx = head.x + vec.dx;
    let ny = head.y + vec.dy;
    if (cfg.wrapWalls) {
      nx = (nx + gridSize) % gridSize;
      ny = (ny + gridSize) % gridSize;
    } else if (nx < 0 || nx >= gridSize || ny < 0 || ny >= gridSize) {
      continue;
    }
    if (!body.some((seg) => seg.x === nx && seg.y === ny)) {
      safeDir = dir;
      break;
    }
  }

  // If the head was completely boxed in by walls + body coils, uncoil safely near center
  if (!safeDir) {
    const midY = Math.floor(gridSize / 2);
    const midX = Math.max(trimmedCount, Math.floor(gridSize / 2));
    nextSnake = Array.from({ length: Math.min(trimmedCount, midX) }, (_, idx) => ({
      x: midX - idx,
      y: midY,
    }));
    safeDir = 'right';
  }

  return {
    ...state,
    snake: nextSnake,
    direction: safeDir,
    turnQueue: [],
    status: 'playing',
    reason: '',
    revivedUsed: true,
    reviveCount: Math.max(0, Number(state.reviveCount) || 0) + 1,
  };
}
