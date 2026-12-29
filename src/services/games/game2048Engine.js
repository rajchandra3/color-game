import {
  TOOL_UNLOCK_DEFS,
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

export const GRID_SIZE = 4;

export function cloneBoard(board) {
  if (!Array.isArray(board) || board.length !== GRID_SIZE) {
    return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
  }
  return board.map((row) =>
    Array.isArray(row) && row.length === GRID_SIZE
      ? row.map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0))
      : Array(GRID_SIZE).fill(0)
  );
}

export function getEmptyCells(board) {
  const cells = [];
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      if ((board?.[r]?.[c] || 0) === 0) {
        cells.push([r, c]);
      }
    }
  }
  return cells;
}

export function spawnTile(board, rng = Math.random) {
  const next = cloneBoard(board);
  const empty = getEmptyCells(next);
  if (empty.length === 0) return next;

  const pickIdx = Math.min(empty.length - 1, Math.floor(rng() * empty.length));
  const [row, col] = empty[pickIdx];
  next[row][col] = rng() < 0.9 ? 2 : 4;
  return next;
}

export function createInitialBoard(rng = Math.random) {
  const empty = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
  return spawnTile(spawnTile(empty, rng), rng);
}

function slideAndMergeLine(line) {
  const nonZero = line.filter((v) => v !== 0);
  const merged = [];
  const mergedIndices = [];
  let scoreDelta = 0;

  let i = 0;
  while (i < nonZero.length) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const nextVal = nonZero[i] * 2;
      merged.push(nextVal);
      mergedIndices.push(merged.length - 1);
      scoreDelta += nextVal;
      i += 2;
    } else {
      merged.push(nonZero[i]);
      i += 1;
    }
  }

  while (merged.length < GRID_SIZE) {
    merged.push(0);
  }

  return { line: merged, mergedIndices, scoreDelta };
}

export function moveBoard(board, dir) {
  const normalizedDir = String(dir || '').toLowerCase();
  const base = cloneBoard(board);
  if (!['left', 'right', 'up', 'down'].includes(normalizedDir)) {
    return { board: base, moved: false, scoreDelta: 0, mergedCells: [] };
  }

  const next = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
  const mergedCells = [];
  let scoreDelta = 0;

  if (normalizedDir === 'left' || normalizedDir === 'right') {
    for (let r = 0; r < GRID_SIZE; r += 1) {
      const raw = normalizedDir === 'right' ? [...base[r]].reverse() : [...base[r]];
      const res = slideAndMergeLine(raw);
      scoreDelta += res.scoreDelta;
      const finalRow = normalizedDir === 'right' ? [...res.line].reverse() : res.line;
      next[r] = finalRow;
      for (const idx of res.mergedIndices) {
        const col = normalizedDir === 'right' ? GRID_SIZE - 1 - idx : idx;
        mergedCells.push({ row: r, col, value: finalRow[col] });
      }
    }
  } else {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      const colVals = [base[0][c], base[1][c], base[2][c], base[3][c]];
      const raw = normalizedDir === 'down' ? [...colVals].reverse() : colVals;
      const res = slideAndMergeLine(raw);
      scoreDelta += res.scoreDelta;
      const finalCol = normalizedDir === 'down' ? [...res.line].reverse() : res.line;
      for (let r = 0; r < GRID_SIZE; r += 1) {
        next[r][c] = finalCol[r];
      }
      for (const idx of res.mergedIndices) {
        const row = normalizedDir === 'down' ? GRID_SIZE - 1 - idx : idx;
        mergedCells.push({ row, col: c, value: finalCol[row] });
      }
    }
  }

  let moved = false;
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      if (next[r][c] !== base[r][c]) {
        moved = true;
        break;
      }
    }
    if (moved) break;
  }

  return { board: next, moved, scoreDelta, mergedCells };
}

export function getBoardFromTiles(tiles) {
  const list = Array.isArray(tiles) ? tiles : Array.isArray(tiles?.tiles) ? tiles.tiles : [];
  const grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
  for (const tile of list) {
    if (!tile) continue;
    const r = Number(tile.row);
    const c = Number(tile.col);
    const val = Number(tile.value) || 0;
    if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE && val > 0) {
      grid[r][c] = val;
    }
  }
  return grid;
}

export function cloneTileState(state) {
  const tiles = Array.isArray(state?.tiles)
    ? state.tiles.map((t) => ({
        id: t.id,
        value: t.value,
        row: t.row,
        col: t.col,
        mergedFrom: Array.isArray(t.mergedFrom) ? [...t.mergedFrom] : null,
        isNew: Boolean(t.isNew),
      }))
    : [];
  const maxId = tiles.reduce((acc, t) => Math.max(acc, Number(t.id) || 0), 0);
  const nextId = Math.max(maxId + 1, Number(state?.nextId) || 1);
  return { tiles, nextId };
}

function spawnEntityOnTiles(tiles, nextId, rng = Math.random) {
  const board = getBoardFromTiles(tiles);
  const empty = getEmptyCells(board);
  if (empty.length === 0) {
    return { tiles, spawned: null, nextId };
  }
  const pickIdx = Math.min(empty.length - 1, Math.floor(rng() * empty.length));
  const [row, col] = empty[pickIdx];
  const value = rng() < 0.9 ? 2 : 4;
  const spawned = {
    id: nextId,
    value,
    row,
    col,
    mergedFrom: null,
    isNew: true,
  };
  return {
    tiles: [...tiles, spawned],
    spawned,
    nextId: nextId + 1,
  };
}

export function createTileStateFromBoard(board, startId = 1) {
  const grid = cloneBoard(board);
  const tiles = [];
  let cursor = Math.max(1, Number(startId) || 1);
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      if (grid[r][c] > 0) {
        tiles.push({
          id: cursor,
          value: grid[r][c],
          row: r,
          col: c,
          mergedFrom: null,
          isNew: true,
        });
        cursor += 1;
      }
    }
  }
  return { tiles, nextId: cursor };
}

export function createTileState(rng = Math.random) {
  let state = { tiles: [], nextId: 1 };
  const first = spawnEntityOnTiles(state.tiles, state.nextId, rng);
  const second = spawnEntityOnTiles(first.tiles, first.nextId, rng);
  return {
    tiles: second.tiles,
    nextId: second.nextId,
  };
}

function getLineCoords(dir, lineIdx, posIdx) {
  if (dir === 'left') return { row: lineIdx, col: posIdx };
  if (dir === 'right') return { row: lineIdx, col: GRID_SIZE - 1 - posIdx };
  if (dir === 'up') return { row: posIdx, col: lineIdx };
  return { row: GRID_SIZE - 1 - posIdx, col: lineIdx };
}

export function moveTileState(state, dir, rng = Math.random) {
  const normalizedDir = String(dir || '').toLowerCase();
  const baseState = cloneTileState(state);
  const clearedBase = baseState.tiles.map((t) => ({
    ...t,
    mergedFrom: null,
    isNew: false,
  }));

  if (!['left', 'right', 'up', 'down'].includes(normalizedDir)) {
    return {
      state: { tiles: clearedBase, nextId: baseState.nextId },
      board: getBoardFromTiles(clearedBase),
      moved: false,
      scoreDelta: 0,
      mergedCells: [],
    };
  }

  const gridMap = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
  for (const tile of clearedBase) {
    if (tile.row >= 0 && tile.row < GRID_SIZE && tile.col >= 0 && tile.col < GRID_SIZE) {
      gridMap[tile.row][tile.col] = tile;
    }
  }

  const nextTiles = [];
  const mergedCells = [];
  let scoreDelta = 0;
  let moved = false;
  let cursorId = baseState.nextId;

  for (let lineIdx = 0; lineIdx < GRID_SIZE; lineIdx += 1) {
    const lineTiles = [];
    for (let posIdx = 0; posIdx < GRID_SIZE; posIdx += 1) {
      const { row, col } = getLineCoords(normalizedDir, lineIdx, posIdx);
      if (gridMap[row][col]) {
        lineTiles.push(gridMap[row][col]);
      }
    }

    let targetPos = 0;
    let i = 0;
    while (i < lineTiles.length) {
      const dest = getLineCoords(normalizedDir, lineIdx, targetPos);
      const a = lineTiles[i];
      const b = i + 1 < lineTiles.length ? lineTiles[i + 1] : null;

      if (b && a.value === b.value) {
        const mergedVal = a.value * 2;
        scoreDelta += mergedVal;
        moved = true;
        mergedCells.push({ row: dest.row, col: dest.col, value: mergedVal });
        nextTiles.push({
          id: cursorId,
          value: mergedVal,
          row: dest.row,
          col: dest.col,
          mergedFrom: [a.id, b.id],
          isNew: false,
        });
        cursorId += 1;
        i += 2;
      } else {
        if (a.row !== dest.row || a.col !== dest.col) {
          moved = true;
        }
        nextTiles.push({
          id: a.id,
          value: a.value,
          row: dest.row,
          col: dest.col,
          mergedFrom: null,
          isNew: false,
        });
        i += 1;
      }
      targetPos += 1;
    }
  }

  if (!moved) {
    return {
      state: { tiles: clearedBase, nextId: baseState.nextId },
      board: getBoardFromTiles(clearedBase),
      moved: false,
      scoreDelta: 0,
      mergedCells: [],
    };
  }

  const afterSpawn = spawnEntityOnTiles(nextTiles, cursorId, rng);
  return {
    state: {
      tiles: afterSpawn.tiles,
      nextId: afterSpawn.nextId,
    },
    board: getBoardFromTiles(afterSpawn.tiles),
    moved: true,
    scoreDelta,
    mergedCells,
  };
}

export function hasMovesRemaining(board) {
  const grid = cloneBoard(board);
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      const val = grid[r][c];
      if (val === 0) return true;
      if (c + 1 < GRID_SIZE && grid[r][c + 1] === val) return true;
      if (r + 1 < GRID_SIZE && grid[r + 1][c] === val) return true;
    }
  }
  return false;
}

export function getHighestTile(board) {
  let max = 0;
  if (!Array.isArray(board)) return 0;
  for (let r = 0; r < board.length; r += 1) {
    const row = board[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < row.length; c += 1) {
      const val = Number(row[c]) || 0;
      if (val > max) max = val;
    }
  }
  return max;
}

export function getTileTier(value) {
  if (!value || value < 2) return 0;
  return Math.max(1, Math.round(Math.log2(value)));
}

export const CERAMIC_TILE_CLASSES = {
  0: 'bg-paper-surface/70 dark:bg-graphite-surface/70 border-paper-border/60 dark:border-graphite-border/60 text-transparent',
  2: 'bg-[#F5F2EA] dark:bg-[#252831] border-[#DDD7C8] dark:border-[#343946] text-[#18191D] dark:text-[#F3F2EE]',
  4: 'bg-[#EDE6D6] dark:bg-[#2D313C] border-[#D3C8B2] dark:border-[#3E4453] text-[#18191D] dark:text-[#F3F2EE]',
  8: 'bg-[#F3C69F] dark:bg-[#7C4A21] border-[#E4A978] dark:border-[#9E602E] text-[#18191D] dark:text-[#FFF7ED]',
  16: 'bg-[#EE9B69] dark:bg-[#A64E22] border-[#DC7E49] dark:border-[#C76230] text-white',
  32: 'bg-[#E56B55] dark:bg-[#B8392E] border-[#CF513B] dark:border-[#D44A3D] text-white',
  64: 'bg-[#E5484D] dark:bg-[#C72B32] border-[#C93338] dark:border-[#E5484D] text-white',
  128: 'bg-[#EAB308] dark:bg-[#A16207] border-[#CA9604] dark:border-[#CA8A04] text-[#18191D] dark:text-[#FEF9C3]',
  256: 'bg-[#D99B06] dark:bg-[#854D0E] border-[#B88004] dark:border-[#B45309] text-white',
  512: 'bg-[#2F9E66] dark:bg-[#1E7A4D] border-[#248252] dark:border-[#2F9E66] text-white',
  1024: 'bg-[#2563EB] dark:bg-[#1D4ED8] border-[#1D4ED8] dark:border-[#3B82F6] text-white',
  2048: 'bg-[#18191D] dark:bg-[#F3F2EE] border-[#18191D] dark:border-[#F3F2EE] text-[#FDE047] dark:text-[#18191D] ring-2 ring-amber-400/70',
};

export function getTileClassName(value) {
  if (CERAMIC_TILE_CLASSES[value]) return CERAMIC_TILE_CLASSES[value];
  return 'bg-[#6D28D9] dark:bg-[#7C3AED] border-[#5B21B6] dark:border-[#8B5CF6] text-white ring-2 ring-violet-400/70';
}

/* ============================================================================
 * 2048 Chill — 20 Game-Feel Mechanics Engine Integration
 * ============================================================================ */
export const TILE_ELEMENTS_2048 = Object.freeze({
  fire: Object.freeze({ id: 'fire', label: 'Fire', counterType: 'heavy', color: '#F97316' }),
  frost: Object.freeze({ id: 'frost', label: 'Frost', counterType: 'swift', color: '#38BDF8' }),
  shock: Object.freeze({ id: 'shock', label: 'Spark', counterType: 'ranged', color: '#A855F7' }),
});

const ELEMENT_KEYS_2048 = Object.freeze(['fire', 'frost', 'shock']);
const PERK_TILE_MILESTONES_2048 = Object.freeze([64, 128, 256, 512, 1024, 2048]);

export function resolve2048ElementReaction(elA, elB) {
  if (!elA || !elB || elA === elB) {
    return { collided: false, label: '', multiplier: 1, counter: evaluateHardCounter(null, null) };
  }
  const metaA = TILE_ELEMENTS_2048[elA];
  const metaB = TILE_ELEMENTS_2048[elB];
  const counter = evaluateHardCounter(metaA?.counterType, metaB?.counterType);
  const direct = resolveSystemCollision(elA, elB);
  if (direct.collided) {
    return {
      collided: true,
      label: direct.label,
      multiplier: Number((direct.multiplier * (counter.outcome === 'advantage' ? 1.15 : 1)).toFixed(2)),
      counter,
    };
  }
  // Fire + Frost => Thermal Surge, Fire + Spark => Plasma Arc
  const pair = [elA, elB].sort().join('+');
  if (pair === 'fire+frost') {
    return { collided: true, label: 'Thermal Melt', multiplier: 1.5, counter };
  }
  return { collided: true, label: 'Arc Flare', multiplier: 1.6, counter };
}

export function create2048MechanicsState(rng = Math.random) {
  const laneAxis = rng() < 0.5 ? 'row' : 'col';
  const laneIdx = Math.min(GRID_SIZE - 1, Math.floor(rng() * GRID_SIZE));
  return {
    pot: createPressYourLuckPot({ baseStep: 12, maxStepMultiplier: 16 }),
    combo: createComboMeter({ decaySec: 4.5, maxMultiplier: 5, maxRepeatSameMove: 3 }),
    energy: createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 }),
    powerSpike: createPowerSpike({ durationSec: 12, warningSec: 3 }),
    closingSpaceCfg: createClosingSpace({
      steps: [
        { atSec: 40, radius: 0.85, penalty: 1 },
        { atSec: 80, radius: 0.7, penalty: 2 },
        { atSec: 120, radius: 0.55, penalty: 3 },
      ],
      initialRadius: 1,
      announceLeadSec: 8,
    }),
    closingSpace: tickClosingSpace(null, 0),
    ownedPerks: [],
    pendingPerks: null,
    milestoneIndex: 0,
    unlockedToolIds: [],
    lockedToolPreview: TOOL_UNLOCK_DEFS[0],
    chargedTile: null,
    elementTags: {},
    shortcutLane: { axis: laneAxis, index: laneIdx },
    telegraph: null,
    lockedCorner: null,
    lastMergeAtMs: 0,
    movesSinceMerge: 0,
    shieldUsed: false,
    pacing: evaluateSessionPacing(0),
    comeback: computeComebackAssist({ currentScore: 0, targetOrBest: 0, livesRemaining: 4, maxLives: 4 }),
    lastEventLabel: '',
  };
}

export function tick2048Mechanics(mech, dt = 0, elapsedSec = 0) {
  if (!mech) return create2048MechanicsState();
  const nextCombo = tickComboMeter(mech.combo, dt);
  const nextSpike = tickPowerSpike(mech.powerSpike, dt);
  const nextClosing = tickClosingSpace(mech.closingSpaceCfg, elapsedSec);
  const nextPacing = evaluateSessionPacing(elapsedSec, { peakSec: 24, restSec: 8, climaxWave: 3 });
  const nextTelegraph = mech.telegraph ? stepTelegraphedThreat(mech.telegraph, dt) : null;
  const activeTelegraph = nextTelegraph && nextTelegraph.phase !== 'done' ? nextTelegraph : null;

  return {
    ...mech,
    combo: nextCombo,
    powerSpike: nextSpike,
    closingSpace: nextClosing,
    pacing: nextPacing,
    telegraph: activeTelegraph,
  };
}

export function step2048MechanicsMove(
  mech,
  {
    prevTiles = [],
    nextTiles = [],
    mergedCells = [],
    scoreDelta = 0,
    dir = 'left',
    nowMs = Date.now(),
    elapsedSec = 0,
    board = [],
    bestScore = 0,
    score = 0,
    rng = Math.random,
  } = {}
) {
  const base = mech || create2048MechanicsState(rng);
  const hasMerge = Array.isArray(mergedCells) && mergedCells.length > 0;
  const synergy = computeSynergyMultiplier(base.ownedPerks);
  const ownedIds = new Set(base.ownedPerks.map((p) => p.id));

  let nextPot = base.pot;
  let nextCombo = base.combo;
  let nextEnergy = base.energy;
  let nextSpike = base.powerSpike;
  let nextMovesSinceMerge = hasMerge ? 0 : base.movesSinceMerge + 1;
  let nextShieldUsed = base.shieldUsed;
  let bonusScore = 0;
  let perfectTiming = null;
  let reaction = null;
  let riskResult = null;
  let shortcutResult = null;
  let bustedPot = false;
  let lastEventLabel = '';

  // Carry forward element tags for surviving tiles & check merged elemental reactions (#7 + #20)
  const prevTagMap = base.elementTags || {};
  const nextElementTags = {};
  for (const tile of nextTiles) {
    if (Array.isArray(tile.mergedFrom) && tile.mergedFrom.length === 2) {
      const [idA, idB] = tile.mergedFrom;
      const elA = prevTagMap[idA] || null;
      const elB = prevTagMap[idB] || null;
      if (elA && elB && elA !== elB) {
        reaction = resolve2048ElementReaction(elA, elB);
        if (reaction.collided) {
          nextPot = stepPressYourLuck(nextPot, Math.max(12, Math.round(scoreDelta * reaction.multiplier)));
          lastEventLabel = `${reaction.label} x${reaction.multiplier}`;
        }
      }
      if (elA || elB) {
        nextElementTags[tile.id] = elA || elB;
      }
    } else if (prevTagMap[tile.id]) {
      nextElementTags[tile.id] = prevTagMap[tile.id];
    } else if (tile.isNew && rng() < 0.38) {
      const elKey = ELEMENT_KEYS_2048[Math.min(2, Math.floor(rng() * 3))];
      nextElementTags[tile.id] = elKey;
    }
  }

  // #1 Risk & Reward: charged volatile tile countdown & 3x merge bonus
  let nextChargedTile = base.chargedTile ? { ...base.chargedTile } : null;
  if (nextChargedTile) {
    const mergedCharged = nextTiles.some(
      (t) => Array.isArray(t.mergedFrom) && t.mergedFrom.includes(nextChargedTile.id)
    );
    if (mergedCharged) {
      riskResult = evaluateRiskReward({ risky: true, basePoints: Math.max(16, scoreDelta), riskMultiplier: 3 });
      bonusScore += riskResult.points - scoreDelta;
      nextPot = stepPressYourLuck(nextPot, riskResult.points);
      lastEventLabel = 'Charged Merge x3';
      nextChargedTile = null;
    } else {
      nextChargedTile.turnsLeft -= 1;
      const stillPresent = nextTiles.some((t) => t.id === nextChargedTile.id);
      if (!stillPresent || nextChargedTile.turnsLeft <= 0) {
        nextChargedTile = null;
      }
    }
  }
  if (!nextChargedTile && nextTiles.length >= 4 && rng() < 0.25) {
    const newTile = nextTiles.find((t) => t.isNew) || nextTiles[nextTiles.length - 1];
    if (newTile) {
      nextChargedTile = { id: newTile.id, turnsLeft: 4 };
    }
  }

  // #17 Hidden Shortcut: glinting chain-merge lane
  let nextShortcutLane = base.shortcutLane;
  if (hasMerge && nextShortcutLane) {
    const hitLane = mergedCells.some((cell) =>
      nextShortcutLane.axis === 'row'
        ? cell.row === nextShortcutLane.index
        : cell.col === nextShortcutLane.index
    );
    if (hitLane) {
      shortcutResult = evaluateHiddenShortcut({
        spotted: true,
        skillScore: Math.min(1, 0.72 + mergedCells.length * 0.12),
      });
      if (shortcutResult.triggered) {
        nextPot = stepPressYourLuck(nextPot, Math.max(12, Math.round((scoreDelta * shortcutResult.bonusPct) / 100) + 12));
        if (!lastEventLabel) lastEventLabel = shortcutResult.label;
        nextShortcutLane = {
          axis: rng() < 0.5 ? 'row' : 'col',
          index: Math.min(GRID_SIZE - 1, Math.floor(rng() * GRID_SIZE)),
        };
      }
    }
  }

  // #3 Combo Meter, #2 Press Your Luck, #4 Perfect Timing, #8 Dual-Use Energy
  let nextLastMergeAtMs = base.lastMergeAtMs;
  if (hasMerge) {
    nextCombo = registerComboHit(nextCombo, dir);
    const potBase = Math.max(12, Math.round(scoreDelta * synergy.multiplier));
    nextPot = stepPressYourLuck(nextPot, potBase);
    const energyGain = Math.min(30, 8 + mergedCells.length * 5 + (ownedIds.has('overdrive-core') ? 6 : 0));
    nextEnergy = earnEnergy(nextEnergy, energyGain);

    // #4 Perfect Timing: snappy follow-up merge around ~1.1s rhythm window
    if (base.lastMergeAtMs > 0) {
      const gapMs = Math.max(0, nowMs - base.lastMergeAtMs);
      const offsetMs = gapMs - 950;
      const evalTiming = evaluatePerfectTiming(offsetMs, {
        perfectWindowMs: ownedIds.has('metronome-edge') ? 160 : 120,
        goodWindowMs: 450,
      });
      if (evalTiming.tier === 'perfect') {
        perfectTiming = evalTiming;
        nextPot = stepPressYourLuck(nextPot, Math.max(15, scoreDelta * 2));
        if (!lastEventLabel) lastEventLabel = 'Perfect Rhythm x3';
      }
    }
    nextLastMergeAtMs = nowMs;

    // #10 Power Spike: active 2x bonus or rare overdrive trigger at high combo
    if (nextSpike.active) {
      bonusScore += Math.round(scoreDelta * synergy.multiplier);
    } else if (nextCombo.count >= 5 && rng() < 0.25) {
      nextSpike = triggerPowerSpike(nextSpike, { durationSec: ownedIds.has('overdrive-core') ? 15 : 12 });
      lastEventLabel = 'Wild Overdrive Surge';
    }
  } else if (nextMovesSinceMerge >= 3 && nextPot.unbanked > 0) {
    if (ownedIds.has('aegis-buffer') && !nextShieldUsed) {
      nextShieldUsed = true;
      lastEventLabel = 'Aegis saved unbanked pot';
    } else {
      nextPot = bustPressYourLuck(nextPot);
      bustedPot = true;
      lastEventLabel = 'Chain slipped — unbanked pot lost';
    }
    nextMovesSinceMerge = 0;
  }

  // #11 Comeback: crowded board / score deficit assist metadata
  const emptyCount = getEmptyCells(board).length;
  const comeback = computeComebackAssist({
    currentScore: score + scoreDelta + bonusScore,
    targetOrBest: bestScore,
    livesRemaining: Math.min(4, emptyCount),
    maxLives: 4,
  });

  // #12 Closing Space & #9 Telegraphed Danger: announced corner lock preview
  const closingSpace = tickClosingSpace(base.closingSpaceCfg, elapsedSec);
  let nextTelegraph = base.telegraph;
  if (closingSpace.warningActive && !nextTelegraph) {
    nextTelegraph = createTelegraphedThreat({
      id: `corner-lock-${closingSpace.stepIndex}`,
      kind: 'corner-pressure',
      windupSec: 2.5,
      strikeSec: 0.4,
      recoverSec: 1.5,
    });
  }

  // #5 Pick One of Three: milestone high-tile choice (triggers only when newly crossing a milestone below 2048)
  const prevHighest = getHighestTile(getBoardFromTiles(prevTiles));
  const highest = getHighestTile(board);
  let nextMilestoneIndex = base.milestoneIndex;
  let pendingPerks = base.pendingPerks;
  while (
    nextMilestoneIndex < PERK_TILE_MILESTONES_2048.length &&
    PERK_TILE_MILESTONES_2048[nextMilestoneIndex] <= prevHighest
  ) {
    nextMilestoneIndex += 1;
  }
  const nextMilestone = PERK_TILE_MILESTONES_2048[nextMilestoneIndex];
  if (nextMilestone && nextMilestone < 2048 && highest >= nextMilestone && prevHighest < nextMilestone && !pendingPerks) {
    pendingPerks = rollPickOneOfThree(
      base.ownedPerks.map((p) => p.id),
      rng
    );
    nextMilestoneIndex += 1;
  }

  // #19 Tools That Open the World
  const toolEval = evaluateToolUnlocks(score + scoreDelta + bonusScore, base.unlockedToolIds);
  const unlockedToolIds = toolEval.unlocked.map((t) => t.id);
  const lockedToolPreview = toolEval.lockedPreview[0] || null;
  if (toolEval.newlyUnlocked.length > 0 && !lastEventLabel) {
    lastEventLabel = `Unlocked ${toolEval.newlyUnlocked[0].name}`;
  }

  const pacing = evaluateSessionPacing(elapsedSec, { peakSec: 24, restSec: 8, climaxWave: 3 });

  return {
    mech: {
      ...base,
      pot: nextPot,
      combo: nextCombo,
      energy: nextEnergy,
      powerSpike: nextSpike,
      closingSpace,
      pendingPerks,
      milestoneIndex: nextMilestoneIndex,
      unlockedToolIds,
      lockedToolPreview,
      chargedTile: nextChargedTile,
      elementTags: nextElementTags,
      shortcutLane: nextShortcutLane,
      telegraph: nextTelegraph,
      lastMergeAtMs: nextLastMergeAtMs,
      movesSinceMerge: nextMovesSinceMerge,
      shieldUsed: nextShieldUsed,
      pacing,
      comeback,
      lastEventLabel,
    },
    bonusScore,
    perfectTiming,
    reaction,
    riskResult,
    shortcutResult,
    bustedPot,
    synergy,
  };
}

export function bank2048Pot(mech) {
  const base = mech || create2048MechanicsState();
  const bankedPot = bankPressYourLuck(base.pot);
  return {
    mech: {
      ...base,
      pot: bankedPot,
      lastEventLabel: bankedPot.bankedDelta > 0 ? `Banked +${bankedPot.bankedDelta}` : '',
    },
    bankedDelta: bankedPot.bankedDelta,
  };
}

export function select2048Perk(mech, perk) {
  const base = mech || create2048MechanicsState();
  if (!perk) return { ...base, pendingPerks: null };
  const ownedPerks = base.ownedPerks.some((p) => p.id === perk.id)
    ? base.ownedPerks
    : [...base.ownedPerks, perk];
  return {
    ...base,
    ownedPerks,
    pendingPerks: null,
    lastEventLabel: `Equipped ${perk.name}`,
  };
}

export function spend2048Energy(mech, mode, tileState) {
  const base = mech || create2048MechanicsState();
  const spent = spendEnergy(base.energy, mode);
  if (!spent.spent) {
    return { mech: base, spent: false, tileState, notice: '' };
  }
  if (mode === 'overdrive') {
    const nextSpike = triggerPowerSpike(base.powerSpike, { durationSec: 12, warningSec: 3 });
    return {
      mech: {
        ...base,
        energy: spent,
        powerSpike: nextSpike,
        lastEventLabel: '2x Score Surge active',
      },
      spent: true,
      tileState,
      notice: '2x Score Surge active for 12s.',
    };
  }
  // Survive: clear the lowest-value tile to open board breathing room
  const cloned = cloneTileState(tileState);
  if (cloned.tiles.length > 2) {
    let minIdx = 0;
    for (let i = 1; i < cloned.tiles.length; i += 1) {
      if (cloned.tiles[i].value < cloned.tiles[minIdx].value) {
        minIdx = i;
      }
    }
    cloned.tiles.splice(minIdx, 1);
  }
  return {
    mech: {
      ...base,
      energy: spent,
      lastEventLabel: 'Cleared lowest tile',
    },
    spent: true,
    tileState: cloned,
    notice: 'Energy Rescue cleared the lowest tile.',
  };
}
