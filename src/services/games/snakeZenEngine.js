import {
  HARD_COUNTER_TYPES,
  computeComebackAssist,
  computeSynergyMultiplier,
  createClosingSpace,
  createComboMeter,
  createDualUseEnergy,
  createPowerSpike,
  createPressYourLuckPot,
  createTelegraphedThreat,
  evaluateHardCounter,
  evaluateHiddenShortcut,
  evaluatePerfectTiming,
  evaluateRiskReward,
  evaluateSessionPacing,
  evaluateToolUnlocks,
  earnEnergy,
  registerComboHit,
  resolveSystemCollision,
  rollPickOneOfThree,
  spendEnergy,
  stepPressYourLuck,
  stepTelegraphedThreat,
  bankPressYourLuck,
  bustPressYourLuck,
  tickClosingSpace,
  tickComboMeter,
  tickPowerSpike,
  triggerPowerSpike,
} from '../gameFeelMechanics.js';

export const SNAKE_GRID_SIZE = 16;
export const SNAKE_TARGET_CELLS = 520;
export const SNAKE_MIN_AXIS_CELLS = 12;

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

export function normalizeGridDimensions(grid = SNAKE_GRID_SIZE) {
  if (typeof grid === 'number' && Number.isFinite(grid)) {
    const size = Math.max(2, Math.floor(grid));
    return { cols: size, rows: size, hudExcludeCells: [] };
  }
  if (grid && typeof grid === 'object') {
    const cols = Math.max(
      2,
      Math.floor(Number(grid.cols || grid.gridCols || grid.gridSize) || SNAKE_GRID_SIZE)
    );
    const rows = Math.max(
      2,
      Math.floor(Number(grid.rows || grid.gridRows || grid.gridSize) || cols)
    );
    const hudExcludeCells = Array.isArray(grid.hudExcludeCells) ? grid.hudExcludeCells : [];
    return { cols, rows, hudExcludeCells };
  }
  return { cols: SNAKE_GRID_SIZE, rows: SNAKE_GRID_SIZE, hudExcludeCells: [] };
}

function buildHudExcludeCells(cols, rows, boardX, boardY, cellPx, cssW, cssH) {
  if (cssW <= 0 || cssH <= 0 || cellPx <= 0) return [];
  const zones = [
    // Top-left Apples HUD pill
    { x0: 0, y0: 0, x1: Math.min(cssW * 0.34, 118), y1: Math.min(cssH * 0.14, 68) },
    // Top-center Score HUD pill
    { x0: cssW / 2 - 84, y0: 0, x1: cssW / 2 + 84, y1: Math.min(cssH * 0.14, 70) },
    // Bottom-right circular Pause button
    { x0: Math.max(0, cssW - 88), y0: Math.max(0, cssH - 92), x1: cssW, y1: cssH },
  ];

  const excluded = [];
  for (let gy = 0; gy < rows; gy += 1) {
    const cy = boardY + (gy + 0.5) * cellPx;
    const r = cellPx * 0.38;
    for (let gx = 0; gx < cols; gx += 1) {
      const cx = boardX + (gx + 0.5) * cellPx;
      const overlapsHud = zones.some(
        (z) => cx + r > z.x0 && cx - r < z.x1 && cy + r > z.y0 && cy - r < z.y1
      );
      if (overlapsHud) {
        excluded.push({ x: gx, y: gy });
      }
    }
  }
  return excluded;
}

/**
 * Computes an edge-to-edge full-screen square-cell grid (cols x rows) that fills ~99-100%
 * of any portrait phone, tablet, or landscape desktop viewport while keeping total playable
 * cells balanced (~480-640) across devices and excluding floating HUD/Pause zones from food spawns.
 */
export function computeSnakeBoardLayout(viewportW, viewportH, fixedGrid = null) {
  const w = Number(viewportW) || 0;
  const h = Number(viewportH) || 0;
  if (w <= 0 || h <= 0) {
    const fallbackSize = 384;
    const cellPx = fallbackSize / SNAKE_GRID_SIZE;
    return {
      cols: SNAKE_GRID_SIZE,
      rows: SNAKE_GRID_SIZE,
      cellPx,
      boardW: fallbackSize,
      boardH: fallbackSize,
      boardX: 0,
      boardY: 0,
      cssW: fallbackSize,
      cssH: fallbackSize,
      hudExcludeCells: [],
    };
  }

  if (fixedGrid && fixedGrid.cols && fixedGrid.rows) {
    const cols = Math.max(2, Math.floor(fixedGrid.cols));
    const rows = Math.max(2, Math.floor(fixedGrid.rows));
    const cellPx = Math.min(w / cols, h / rows);
    const boardW = cols * cellPx;
    const boardH = rows * cellPx;
    const boardX = (w - boardW) / 2;
    const boardY = (h - boardH) / 2;
    return {
      cols,
      rows,
      cellPx,
      boardW,
      boardH,
      boardX,
      boardY,
      cssW: w,
      cssH: h,
      hudExcludeCells: buildHudExcludeCells(cols, rows, boardX, boardY, cellPx, w, h),
    };
  }

  const minAxis = Math.max(4, Math.min(SNAKE_MIN_AXIS_CELLS, Math.floor(Math.min(w, h) / 14)));
  const aspect = w / h;
  const idealCols = Math.max(minAxis, Math.round(Math.sqrt(SNAKE_TARGET_CELLS * aspect)));

  let best = null;
  const consider = (cols, rows, cellPx) => {
    if (cols < minAxis || rows < minAxis || cellPx <= 0) return;
    const boardW = cols * cellPx;
    const boardH = rows * cellPx;
    if (boardW > w + 0.05 || boardH > h + 0.05) return;
    const fillRatio = (boardW * boardH) / (w * h);
    const cellPenalty = Math.abs(cols * rows - SNAKE_TARGET_CELLS) * 0.00008;
    const score = fillRatio - cellPenalty;
    if (!best || score > best.score) {
      best = { cols, rows, cellPx, boardW, boardH, score };
    }
  };

  const minC = Math.max(minAxis, idealCols - 3);
  const maxC = idealCols + 3;
  for (let c = minC; c <= maxC; c += 1) {
    const cellFromW = w / c;
    const rFromW = Math.max(minAxis, Math.floor(h / cellFromW));
    consider(c, rFromW, cellFromW);

    const rTarget = Math.max(minAxis, Math.round(h / cellFromW));
    for (let r = Math.max(minAxis, rTarget - 1); r <= rTarget + 1; r += 1) {
      const cellFromH = h / r;
      const cFromH = Math.max(minAxis, Math.floor(w / cellFromH));
      consider(cFromH, r, cellFromH);
    }
  }

  const boardX = (w - best.boardW) / 2;
  const boardY = (h - best.boardH) / 2;
  return {
    cols: best.cols,
    rows: best.rows,
    cellPx: best.cellPx,
    boardW: best.boardW,
    boardH: best.boardH,
    boardX,
    boardY,
    cssW: w,
    cssH: h,
    hudExcludeCells: buildHudExcludeCells(
      best.cols,
      best.rows,
      boardX,
      boardY,
      best.cellPx,
      w,
      h
    ),
  };
}

export function spawnFoodCell(
  snake = [],
  excludeCells = [],
  rng = Math.random,
  grid = SNAKE_GRID_SIZE
) {
  const { cols, rows, hudExcludeCells } = normalizeGridDimensions(grid);
  const occupied = new Set();
  for (const seg of snake) {
    occupied.add(`${seg.x},${seg.y}`);
  }
  for (const cell of excludeCells) {
    if (cell && typeof cell.x === 'number' && typeof cell.y === 'number') {
      occupied.add(`${cell.x},${cell.y}`);
    }
  }

  const hudSet = new Set();
  for (const cell of hudExcludeCells) {
    if (cell && typeof cell.x === 'number' && typeof cell.y === 'number') {
      hudSet.add(`${cell.x},${cell.y}`);
    }
  }

  const preferredEmpty = [];
  const allEmpty = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const key = `${x},${y}`;
      if (!occupied.has(key)) {
        const pt = { x, y };
        allEmpty.push(pt);
        if (!hudSet.has(key)) {
          preferredEmpty.push(pt);
        }
      }
    }
  }

  const pool = preferredEmpty.length > 0 ? preferredEmpty : allEmpty;
  if (pool.length === 0) return null;
  const roll = Math.min(Math.max(Number(rng?.()) || 0, 0), 0.999999999);
  return pool[Math.floor(roll * pool.length)];
}

export function createSnakeState(mode = 'zen', rng = Math.random, grid = SNAKE_GRID_SIZE) {
  const cfg = getSnakeMode(mode);
  const { cols, rows, hudExcludeCells } = normalizeGridDimensions(grid);
  const midY = Math.floor(rows / 2);
  const headX = Math.max(2, Math.min(cols - 2, Math.floor(cols / 2) - 1));
  const snake = [
    { x: headX, y: midY },
    { x: headX - 1, y: midY },
    { x: headX - 2, y: midY },
  ];
  const food =
    spawnFoodCell(snake, [], rng, { cols, rows, hudExcludeCells }) || {
      x: Math.min(cols - 1, headX + 4),
      y: midY,
    };

  return {
    mode: cfg.key,
    gridSize: cols,
    gridCols: cols,
    gridRows: rows,
    hudExcludeCells,
    snake,
    direction: 'right',
    turnQueue: [],
    food,
    bonusFood: null,
    riskApple: null,
    hazard: null,
    warpPortal: cols >= 12 && rows >= 12
      ? {
          entry: { x: 0, y: Math.max(1, Math.floor(rows / 3)) },
          exit: { x: cols - 1, y: Math.min(rows - 2, Math.floor((rows * 2) / 3)) },
          cooldownTicks: 0,
        }
      : null,
    score: 0,
    applesEaten: 0,
    bonusEaten: 0,
    riskApplesEaten: 0,
    hazardsEaten: 0,
    warpsUsed: 0,
    ticksElapsed: 0,
    elapsedSec: 0,
    status: 'ready', // 'ready' | 'playing' | 'paused' | 'gameover' | 'won'
    reason: '',
    revivedUsed: false,
    // 20 Game-Feel Mechanics State
    pot: createPressYourLuckPot({ baseStep: 15, maxStepMultiplier: 16 }),
    combo: createComboMeter({ decaySec: 4.5, maxMultiplier: 5, maxRepeatSameMove: 4 }),
    energy: createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 }),
    shieldCharges: 0,
    powerSpike: createPowerSpike({ durationSec: 10, warningSec: 3 }),
    closingSpaceConfig: createClosingSpace({
      steps: [
        { atSec: 30, radius: 0.88, penalty: 1 },
        { atSec: 55, radius: 0.75, penalty: 2 },
        { atSec: 80, radius: 0.62, penalty: 3 },
      ],
      initialRadius: 1,
      announceLeadSec: 8,
    }),
    closingSpace: {
      currentRadius: 1,
      nextRadius: 0.88,
      warningActive: false,
      secondsToShrink: 30,
      stepIndex: 0,
      outsidePenalty: 0,
    },
    ownedPerks: [],
    pendingPerks: null,
    synergy: { multiplier: 1, activeSynergies: [], tagCounts: {} },
    unlockedToolIds: [],
    lastToolUnlock: null,
    comeback: computeComebackAssist({ currentScore: 0, targetOrBest: 0, livesRemaining: 1, maxLives: 1 }),
    pacing: evaluateSessionPacing(0),
    counterType: HARD_COUNTER_TYPES.SWIFT,
    lastReaction: null,
    lastPerfectTiming: null,
    lastShortcut: null,
    lastTurnTick: -99,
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
    lastTurnTick: Number(state.ticksElapsed) || 0,
  };
}

export function getTickIntervalMs(state) {
  const cfg = getSnakeMode(state?.mode);
  const apples = Math.max(0, Number(state?.applesEaten) || 0);
  const reduction = Math.min(cfg.speedMs - cfg.minSpeedMs, Math.floor(apples * 2.2));
  const base = Math.max(cfg.minSpeedMs, cfg.speedMs - reduction);
  return base;
}

export function bankSnakePot(state) {
  if (!state || !state.pot || state.pot.unbanked <= 0) {
    return { state, bankedDelta: 0 };
  }
  const nextPot = bankPressYourLuck(state.pot);
  const synergyMult = Math.max(1, Number(state.synergy?.multiplier) || 1);
  const payout = Math.round(nextPot.bankedDelta * synergyMult);
  const nextScore = (Number(state.score) || 0) + payout;
  const toolEval = evaluateToolUnlocks(nextScore, state.unlockedToolIds || []);
  return {
    state: {
      ...state,
      pot: nextPot,
      score: nextScore,
      unlockedToolIds: toolEval.unlocked.map((t) => t.id),
      lastToolUnlock: toolEval.newlyUnlocked[0] || state.lastToolUnlock,
    },
    bankedDelta: payout,
  };
}

export function spendSnakeEnergy(state, mode = 'survive') {
  if (!state || !state.energy) {
    return { state, spent: false, mode: null };
  }
  const res = spendEnergy(state.energy, mode);
  if (!res.spent) {
    return { state, spent: false, mode: null };
  }
  if (mode === 'survive') {
    return {
      state: {
        ...state,
        energy: res,
        shieldCharges: (Number(state.shieldCharges) || 0) + 1,
      },
      spent: true,
      mode: 'survive',
    };
  }
  // Overdrive triggers #10 Power Spike: 10s Ghost-Phase Hunter (eat hazards for points, 3s warning)
  const hasOverdriveCore = (state.ownedPerks || []).some((p) => p.id === 'overdrive-core');
  const nextSpike = triggerPowerSpike(state.powerSpike || createPowerSpike(), {
    durationSec: hasOverdriveCore ? 12 : 10,
    warningSec: 3,
  });
  return {
    state: {
      ...state,
      energy: res,
      powerSpike: nextSpike,
    },
    spent: true,
    mode: 'overdrive',
  };
}

export function applySnakePerk(state, perk) {
  if (!state || !perk) return state;
  const owned = Array.isArray(state.ownedPerks) ? state.ownedPerks : [];
  const nextOwned = owned.some((p) => p.id === perk.id) ? owned : [...owned, perk];
  const synergy = computeSynergyMultiplier(nextOwned);
  let nextShield = Number(state.shieldCharges) || 0;
  let nextCombo = state.combo || createComboMeter({ decaySec: 4.5, maxMultiplier: 5 });
  if (perk.id === 'aegis-buffer') {
    nextShield += 1;
  }
  if (perk.id === 'metronome-edge') {
    nextCombo = { ...nextCombo, decaySec: Math.max(nextCombo.decaySec || 4.5, 6.2) };
  }
  return {
    ...state,
    ownedPerks: nextOwned,
    pendingPerks: null,
    synergy,
    shieldCharges: nextShield,
    combo: nextCombo,
  };
}

export function spawnRiskAppleNearDanger(snake, excludeCells, hazard, rng, gridSpec) {
  const { cols, rows } = normalizeGridDimensions(gridSpec);
  const occupied = new Set(snake.map((s) => `${s.x},${s.y}`));
  for (const c of excludeCells || []) {
    if (c) occupied.add(`${c.x},${c.y}`);
  }
  const candidates = [];
  if (hazard && typeof hazard.x === 'number') {
    const offsets = [
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 },
    ];
    for (const o of offsets) {
      const x = hazard.x + o.dx;
      const y = hazard.y + o.dy;
      if (x >= 0 && x < cols && y >= 0 && y < rows && !occupied.has(`${x},${y}`)) {
        candidates.push({ x, y });
      }
    }
  }
  if (candidates.length === 0) {
    // Danger-adjacent along outer wall border
    for (let x = 1; x < cols - 1; x += 1) {
      if (!occupied.has(`${x},0`)) candidates.push({ x, y: 0 });
      if (!occupied.has(`${x},${rows - 1}`)) candidates.push({ x, y: rows - 1 });
    }
  }
  if (candidates.length === 0) return null;
  const roll = Math.min(0.999999, Math.max(0, Number(rng?.()) || 0));
  return { ...candidates[Math.floor(roll * candidates.length)], ttl: 26 };
}

export function stepSnake(state, rng = Math.random) {
  if (!state || state.status === 'gameover' || state.status === 'won') {
    return { state, ate: null, gameOver: false, won: false };
  }

  const cfg = getSnakeMode(state.mode);
  const cols = state.gridCols || state.gridSize || SNAKE_GRID_SIZE;
  const rows = state.gridRows || state.gridSize || SNAKE_GRID_SIZE;
  const gridSpec = {
    cols,
    rows,
    hudExcludeCells: Array.isArray(state.hudExcludeCells) ? state.hudExcludeCells : [],
  };
  const tickSec = getTickIntervalMs(state) / 1000;
  const nextTicks = (Number(state.ticksElapsed) || 0) + 1;
  const nextElapsedSec = Number(((Number(state.elapsedSec) || 0) + tickSec).toFixed(3));
  const queue = Array.isArray(state.turnQueue) ? state.turnQueue : [];
  const nextDir = queue.length > 0 && DIRECTIONS[queue[0]] ? queue[0] : state.direction;
  const restQueue = queue.length > 0 ? queue.slice(1) : [];

  const vec = DIRECTIONS[nextDir] || DIRECTIONS.right;
  const head = state.snake[0];
  let nextX = head.x + vec.dx;
  let nextY = head.y + vec.dy;

  let nextShield = Number(state.shieldCharges) || 0;
  let nextPot = state.pot || createPressYourLuckPot({ baseStep: 15, maxStepMultiplier: 16 });
  let nextCombo = tickComboMeter(
    state.combo || createComboMeter({ decaySec: 4.5, maxMultiplier: 5, maxRepeatSameMove: 4 }),
    tickSec
  );
  let nextEnergy = state.energy || createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 });
  let nextPowerSpike = tickPowerSpike(
    state.powerSpike || createPowerSpike({ durationSec: 10, warningSec: 3 }),
    tickSec
  );
  const nextClosingSpace = tickClosingSpace(state.closingSpaceConfig, nextElapsedSec);
  const nextPacing = evaluateSessionPacing(nextElapsedSec);

  const isGhostPhase = Boolean(nextPowerSpike.active);

  if (cfg.wrapWalls || isGhostPhase) {
    nextX = (nextX + cols) % cols;
    nextY = (nextY + rows) % rows;
  } else if (nextX < 0 || nextX >= cols || nextY < 0 || nextY >= rows) {
    if (nextShield > 0) {
      nextShield -= 1;
      nextX = (nextX + cols) % cols;
      nextY = (nextY + rows) % rows;
    } else {
      return {
        state: {
          ...state,
          direction: nextDir,
          turnQueue: restQueue,
          pot: bustPressYourLuck(nextPot),
          status: 'gameover',
          reason: 'wall',
        },
        ate: null,
        gameOver: true,
        won: false,
      };
    }
  }

  // #17 Hidden Shortcut: glinting edge warp portal
  let nextWarpPortal = state.warpPortal
    ? { ...state.warpPortal, cooldownTicks: Math.max(0, (state.warpPortal.cooldownTicks || 0) - 1) }
    : null;
  let lastShortcut = state.lastShortcut || null;
  let nextWarpsUsed = Number(state.warpsUsed) || 0;
  let shortcutBonus = 0;
  if (nextWarpPortal && nextWarpPortal.cooldownTicks === 0) {
    const onEntry = nextX === nextWarpPortal.entry.x && nextY === nextWarpPortal.entry.y;
    const onExit = nextX === nextWarpPortal.exit.x && nextY === nextWarpPortal.exit.y;
    if (onEntry || onExit) {
      const dest = onEntry ? nextWarpPortal.exit : nextWarpPortal.entry;
      nextX = dest.x;
      nextY = dest.y;
      nextWarpPortal = { ...nextWarpPortal, cooldownTicks: 10 };
      nextWarpsUsed += 1;
      lastShortcut = evaluateHiddenShortcut({ spotted: true, skillScore: 0.82 });
      shortcutBonus = lastShortcut.triggered ? 25 : 0;
    }
  }

  // #9 Telegraphed Danger: step hazard threat lifecycle (0.6s windup -> active strike -> 0.8s recover)
  let nextHazard = null;
  if (state.hazard) {
    const steppedThreat = stepTelegraphedThreat(state.hazard.threat, tickSec);
    if (steppedThreat.phase !== 'done') {
      nextHazard = { ...state.hazard, threat: steppedThreat };
    }
  }

  const nextHead = { x: nextX, y: nextY };
  const ateRegular = Boolean(state.food && nextHead.x === state.food.x && nextHead.y === state.food.y);
  const ateBonus = Boolean(
    state.bonusFood && nextHead.x === state.bonusFood.x && nextHead.y === state.bonusFood.y
  );
  const ateRiskApple = Boolean(
    state.riskApple && nextHead.x === state.riskApple.x && nextHead.y === state.riskApple.y
  );
  const hitHazard = Boolean(
    nextHazard && nextHead.x === nextHazard.x && nextHead.y === nextHazard.y
  );

  // Ghost-Phase Hunter (#10) eats active hazards for huge points + energy
  let ateHazard = false;
  if (hitHazard) {
    if (isGhostPhase || nextHazard.threat.punishable) {
      ateHazard = true;
      nextHazard = null;
    } else if (nextHazard.threat.dangerActive) {
      if (nextShield > 0) {
        nextShield -= 1;
        nextHazard = null;
      } else {
        return {
          state: {
            ...state,
            direction: nextDir,
            turnQueue: restQueue,
            pot: bustPressYourLuck(nextPot),
            status: 'gameover',
            reason: 'hazard',
          },
          ate: null,
          gameOver: true,
          won: false,
        };
      }
    }
  }

  const growing = ateRegular || ateBonus || ateRiskApple;

  // Tail vacates unless growing on this tick
  const bodyToCheck = growing ? state.snake : state.snake.slice(0, -1);
  const hitSelf = !isGhostPhase && bodyToCheck.some((seg) => seg.x === nextHead.x && seg.y === nextHead.y);
  if (hitSelf) {
    if (nextShield > 0) {
      nextShield -= 1;
    } else {
      return {
        state: {
          ...state,
          direction: nextDir,
          turnQueue: restQueue,
          pot: bustPressYourLuck(nextPot),
          status: 'gameover',
          reason: 'self',
        },
        ate: null,
        gameOver: true,
        won: false,
      };
    }
  }

  const nextSnake = growing
    ? [nextHead, ...state.snake]
    : [nextHead, ...state.snake.slice(0, -1)];

  let nextScore = (Number(state.score) || 0) + shortcutBonus;
  let nextApples = state.applesEaten;
  let nextBonusEaten = state.bonusEaten || 0;
  let nextRiskApplesEaten = state.riskApplesEaten || 0;
  let nextHazardsEaten = state.hazardsEaten || 0;
  let nextFood = state.food;
  let nextBonusFood = state.bonusFood
    ? { ...state.bonusFood, ttl: state.bonusFood.ttl - 1 }
    : null;
  let nextRiskApple = state.riskApple
    ? { ...state.riskApple, ttl: state.riskApple.ttl - 1 }
    : null;

  if (nextBonusFood && nextBonusFood.ttl <= 0) {
    nextBonusFood = null;
  }
  if (nextRiskApple && nextRiskApple.ttl <= 0) {
    nextRiskApple = null;
  }

  let nextPendingPerks = state.pendingPerks || null;
  let lastReaction = state.lastReaction || null;
  let lastPerfectTiming = null;
  let ate = null;

  if (ateRegular) {
    nextApples += 1;
    nextScore += cfg.applePoints;
    nextPot = stepPressYourLuck(nextPot, cfg.applePoints);
    nextCombo = registerComboHit(nextCombo, `dir-${nextDir}`);
    nextEnergy = earnEnergy(nextEnergy, 18);

    // #4 Perfect Timing: crisp turn right before impact
    const ticksSinceTurn = nextTicks - (Number(state.lastTurnTick) || -99);
    if (ticksSinceTurn >= 0 && ticksSinceTurn <= 1) {
      lastPerfectTiming = evaluatePerfectTiming(65);
    }

    ate = { type: 'apple', points: cfg.applePoints, cell: nextHead };
    if (nextApples % BONUS_FRUIT_INTERVAL === 0 && !nextBonusFood) {
      const bonusCell = spawnFoodCell(nextSnake, [], rng, gridSpec);
      if (bonusCell) {
        nextBonusFood = { ...bonusCell, ttl: BONUS_FRUIT_TTL_TICKS };
      }
      // #5 Pick One of Three: offer 3 upgrades every 5 apples
      nextPendingPerks = rollPickOneOfThree(
        (state.ownedPerks || []).map((p) => p.id),
        rng
      );
    }
    // Spawn #9 Telegraphed Danger hazard + #1 Risk & Reward golden danger-adjacent apple
    if (nextApples >= 3 && nextApples % 3 === 0 && !nextHazard) {
      const hzCell = spawnFoodCell(nextSnake, [nextFood, nextBonusFood].filter(Boolean), rng, gridSpec);
      if (hzCell) {
        nextHazard = {
          x: hzCell.x,
          y: hzCell.y,
          threat: createTelegraphedThreat({
            id: `hz-${nextTicks}`,
            kind: 'spike',
            windupSec: 0.6,
            strikeSec: 2.2,
            recoverSec: 0.8,
          }),
        };
      }
    }
    if (nextApples >= 2 && !nextRiskApple && nextApples % 2 === 0) {
      nextRiskApple = spawnRiskAppleNearDanger(
        nextSnake,
        [nextFood, nextBonusFood, nextHazard].filter(Boolean),
        nextHazard,
        rng,
        gridSpec
      );
    }
    nextFood = spawnFoodCell(
      nextSnake,
      [nextBonusFood, nextRiskApple, nextHazard].filter(Boolean),
      rng,
      gridSpec
    );
  } else if (ateBonus) {
    nextBonusEaten += 1;
    nextScore += cfg.bonusPoints;
    nextPot = stepPressYourLuck(nextPot, cfg.bonusPoints);
    nextCombo = registerComboHit(nextCombo, 'bonus');
    nextEnergy = earnEnergy(nextEnergy, 30);
    nextBonusFood = null;
    ate = { type: 'bonus', points: cfg.bonusPoints, cell: nextHead };
  } else if (ateRiskApple) {
    nextRiskApplesEaten += 1;
    const riskEval = evaluateRiskReward({ risky: true, basePoints: cfg.applePoints, riskMultiplier: 3 });
    const reaction = isGhostPhase ? resolveSystemCollision('surge', 'risk') : null;
    const totalPts = Math.round(riskEval.points * (reaction?.collided ? reaction.multiplier : 1));
    nextScore += totalPts;
    nextPot = stepPressYourLuck(nextPot, riskEval.points);
    nextCombo = registerComboHit(nextCombo, 'risk');
    nextEnergy = earnEnergy(nextEnergy, 35);
    nextRiskApple = null;
    if (reaction?.collided) lastReaction = reaction;
    ate = { type: 'risk', points: totalPts, cell: nextHead };
  } else if (ateHazard) {
    nextHazardsEaten += 1;
    const counter = evaluateHardCounter(HARD_COUNTER_TYPES.SWIFT, HARD_COUNTER_TYPES.RANGED);
    const pts = Math.round(40 * counter.multiplier);
    nextScore += pts;
    nextPot = stepPressYourLuck(nextPot, pts);
    nextCombo = registerComboHit(nextCombo, 'hunter');
    nextEnergy = earnEnergy(nextEnergy, 25);
    lastReaction = resolveSystemCollision('surge', 'risk');
    ate = { type: 'hazard_eaten', points: pts, cell: nextHead };
  }

  const toolEval = evaluateToolUnlocks(nextScore, state.unlockedToolIds || []);
  const nextComeback = computeComebackAssist({
    currentScore: nextScore,
    targetOrBest: Math.max(100, Number(state.targetBestScore) || 0),
    livesRemaining: nextShield > 0 ? 2 : 1,
    maxLives: 2,
  });

  const won = nextSnake.length >= cols * rows || (ateRegular && !nextFood);
  const nextStatus = won ? 'won' : state.status === 'ready' ? 'playing' : state.status;

  return {
    state: {
      ...state,
      gridCols: cols,
      gridRows: rows,
      snake: nextSnake,
      direction: nextDir,
      turnQueue: restQueue,
      food: nextFood,
      bonusFood: nextBonusFood,
      riskApple: nextRiskApple,
      hazard: nextHazard,
      warpPortal: nextWarpPortal,
      score: nextScore,
      applesEaten: nextApples,
      bonusEaten: nextBonusEaten,
      riskApplesEaten: nextRiskApplesEaten,
      hazardsEaten: nextHazardsEaten,
      warpsUsed: nextWarpsUsed,
      ticksElapsed: nextTicks,
      elapsedSec: nextElapsedSec,
      pot: nextPot,
      combo: nextCombo,
      energy: nextEnergy,
      shieldCharges: nextShield,
      powerSpike: nextPowerSpike,
      closingSpace: nextClosingSpace,
      pendingPerks: nextPendingPerks,
      unlockedToolIds: toolEval.unlocked.map((t) => t.id),
      lastToolUnlock: toolEval.newlyUnlocked[0] || state.lastToolUnlock,
      comeback: nextComeback,
      pacing: nextPacing,
      lastReaction,
      lastPerfectTiming,
      lastShortcut,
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
  const cols = state.gridCols || state.gridSize || SNAKE_GRID_SIZE;
  const rows = state.gridRows || state.gridSize || SNAKE_GRID_SIZE;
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
      nx = (nx + cols) % cols;
      ny = (ny + rows) % rows;
    } else if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) {
      continue;
    }
    if (!body.some((seg) => seg.x === nx && seg.y === ny)) {
      safeDir = dir;
      break;
    }
  }

  // If the head was completely boxed in by walls + body coils, uncoil safely near center
  if (!safeDir) {
    const midY = Math.floor(rows / 2);
    const midX = Math.max(trimmedCount, Math.floor(cols / 2));
    nextSnake = Array.from({ length: Math.min(trimmedCount, midX) }, (_, idx) => ({
      x: midX - idx,
      y: midY,
    }));
    safeDir = 'right';
  }

  return {
    ...state,
    gridCols: cols,
    gridRows: rows,
    snake: nextSnake,
    direction: safeDir,
    turnQueue: [],
    status: 'playing',
    reason: '',
    revivedUsed: true,
    reviveCount: Math.max(0, Number(state.reviveCount) || 0) + 1,
  };
}
