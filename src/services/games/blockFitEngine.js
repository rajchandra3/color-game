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

export const BOARD_SIZE = 8;

export const PIECE_SHAPES = Object.freeze([
  Object.freeze({
    key: 'dot',
    label: 'Single Dot',
    cells: Object.freeze([[0, 0]]),
    color: '#E5484D',
  }),
  Object.freeze({
    key: 'domino-h',
    label: '2-Tile Bar',
    cells: Object.freeze([[0, 0], [0, 1]]),
    color: '#2563EB',
  }),
  Object.freeze({
    key: 'domino-v',
    label: '2-Tile Pillar',
    cells: Object.freeze([[0, 0], [1, 0]]),
    color: '#2F9E66',
  }),
  Object.freeze({
    key: 'line-3h',
    label: '3-Tile Bar',
    cells: Object.freeze([[0, 0], [0, 1], [0, 2]]),
    color: '#F59E0B',
  }),
  Object.freeze({
    key: 'line-3v',
    label: '3-Tile Pillar',
    cells: Object.freeze([[0, 0], [1, 0], [2, 0]]),
    color: '#8B5CF6',
  }),
  Object.freeze({
    key: 'corner-3',
    label: 'Mini Corner',
    cells: Object.freeze([[0, 0], [1, 0], [1, 1]]),
    color: '#0D9488',
  }),
  Object.freeze({
    key: 'square-2',
    label: '2×2 Block',
    cells: Object.freeze([[0, 0], [0, 1], [1, 0], [1, 1]]),
    color: '#E5484D',
  }),
  Object.freeze({
    key: 't-4',
    label: 'T-Block',
    cells: Object.freeze([[0, 0], [0, 1], [0, 2], [1, 1]]),
    color: '#2563EB',
  }),
  Object.freeze({
    key: 'l-4',
    label: 'L-Block',
    cells: Object.freeze([[0, 0], [1, 0], [2, 0], [2, 1]]),
    color: '#2F9E66',
  }),
  Object.freeze({
    key: 'j-4',
    label: 'J-Block',
    cells: Object.freeze([[0, 1], [1, 1], [2, 1], [2, 0]]),
    color: '#F59E0B',
  }),
  Object.freeze({
    key: 'line-4h',
    label: '4-Tile Bar',
    cells: Object.freeze([[0, 0], [0, 1], [0, 2], [0, 3]]),
    color: '#0D9488',
  }),
  Object.freeze({
    key: 'z-4',
    label: 'Z-Step',
    cells: Object.freeze([[0, 0], [0, 1], [1, 1], [1, 2]]),
    color: '#8B5CF6',
  }),
]);

let pieceCounter = 0;

function instantiatePiece(shape) {
  pieceCounter += 1;
  let maxR = 0;
  let maxC = 0;
  for (const [r, c] of shape.cells) {
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  return {
    uid: `bf-${shape.key}-${pieceCounter}`,
    key: shape.key,
    label: shape.label,
    cells: shape.cells.map(([r, c]) => [r, c]),
    color: shape.color,
    rows: maxR + 1,
    cols: maxC + 1,
  };
}

export function createEmptyGrid(size = BOARD_SIZE) {
  return Array.from({ length: size }, () => Array(size).fill(null));
}

export function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

export function canPlacePiece(grid, piece, row, col) {
  if (!Array.isArray(grid) || grid.length === 0) return false;
  if (!piece || !Array.isArray(piece.cells) || piece.cells.length === 0) return false;
  const height = grid.length;
  const width = grid[0].length;

  for (const [dr, dc] of piece.cells) {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || r >= height || c < 0 || c >= width) {
      return false;
    }
    if (grid[r][c] !== null && grid[r][c] !== undefined) {
      return false;
    }
  }
  return true;
}

export function getPreviewClearLines(grid, piece, row, col) {
  if (!canPlacePiece(grid, piece, row, col)) {
    return { rows: [], cols: [] };
  }
  const height = grid.length;
  const width = grid[0].length;
  const virtualSet = new Set(piece.cells.map(([dr, dc]) => `${row + dr}:${col + dc}`));

  const rows = [];
  for (let r = 0; r < height; r += 1) {
    let full = true;
    for (let c = 0; c < width; c += 1) {
      if ((grid[r][c] === null || grid[r][c] === undefined) && !virtualSet.has(`${r}:${c}`)) {
        full = false;
        break;
      }
    }
    if (full) rows.push(r);
  }

  const cols = [];
  for (let c = 0; c < width; c += 1) {
    let full = true;
    for (let r = 0; r < height; r += 1) {
      if ((grid[r][c] === null || grid[r][c] === undefined) && !virtualSet.has(`${r}:${c}`)) {
        full = false;
        break;
      }
    }
    if (full) cols.push(c);
  }

  return { rows, cols };
}

export function placePiece(grid, piece, row, col, combo = 1) {
  if (!canPlacePiece(grid, piece, row, col)) {
    return {
      valid: false,
      grid,
      placedCells: [],
      clearedRows: [],
      clearedCols: [],
      linesCleared: 0,
      scoreDelta: 0,
    };
  }

  const nextGrid = cloneGrid(grid);
  const placedCells = [];
  const fill = piece.color || '#0D9488';

  for (const [dr, dc] of piece.cells) {
    const r = row + dr;
    const c = col + dc;
    nextGrid[r][c] = fill;
    placedCells.push({ row: r, col: c });
  }

  const { rows: clearedRows, cols: clearedCols } = getPreviewClearLines(grid, piece, row, col);
  const width = nextGrid[0].length;
  const height = nextGrid.length;

  for (const r of clearedRows) {
    for (let c = 0; c < width; c += 1) {
      nextGrid[r][c] = null;
    }
  }
  for (const c of clearedCols) {
    for (let r = 0; r < height; r += 1) {
      nextGrid[r][c] = null;
    }
  }

  const linesCleared = clearedRows.length + clearedCols.length;
  const placementPoints = piece.cells.length * 10;
  const clearPoints =
    linesCleared > 0
      ? linesCleared * 100 + (linesCleared > 1 ? (linesCleared - 1) * 60 : 0)
      : 0;
  const comboMult = linesCleared > 0 ? Math.max(1, Number(combo) || 1) : 1;
  const scoreDelta = placementPoints + Math.round(clearPoints * comboMult);

  return {
    valid: true,
    grid: nextGrid,
    placedCells,
    clearedRows,
    clearedCols,
    linesCleared,
    scoreDelta,
  };
}

export function canPlacePieceAnywhere(grid, piece) {
  if (!Array.isArray(grid) || !piece) return false;
  for (let r = 0; r < grid.length; r += 1) {
    for (let c = 0; c < grid[r].length; c += 1) {
      if (canPlacePiece(grid, piece, r, c)) {
        return true;
      }
    }
  }
  return false;
}

export function hasAnyValidPlacement(grid, tray = []) {
  if (!Array.isArray(tray)) return false;
  return tray.some((piece) => Boolean(piece) && canPlacePieceAnywhere(grid, piece));
}

export function generateTray(grid, rng = Math.random) {
  const pickShape = () => {
    const idx = Math.min(
      PIECE_SHAPES.length - 1,
      Math.max(0, Math.floor(rng() * PIECE_SHAPES.length))
    );
    return PIECE_SHAPES[idx];
  };

  const tray = [
    instantiatePiece(pickShape()),
    instantiatePiece(pickShape()),
    instantiatePiece(pickShape()),
  ];

  if (Array.isArray(grid) && !hasAnyValidPlacement(grid, tray)) {
    const candidates = PIECE_SHAPES.filter((shape) => canPlacePieceAnywhere(grid, shape));
    if (candidates.length > 0) {
      const idx = Math.min(
        candidates.length - 1,
        Math.max(0, Math.floor(rng() * candidates.length))
      );
      tray[0] = instantiatePiece(candidates[idx]);
    }
  }

  return tray;
}

/**
 * Generates a rescue tray guaranteed to be placeable on a crowded 8x8 board.
 * Every empty cell can accept a 1x1 dot; if at least 2 shapes fit, slots 0 & 1 are guaranteed playable.
 * If the board has zero empty cells (impossible during normal play), clears the center 2x2 pocket cleanly.
 */
export function generateRescueTray(grid, rng = Math.random) {
  let workingGrid = Array.isArray(grid) ? cloneGrid(grid) : createEmptyGrid();
  let fitShapes = PIECE_SHAPES.filter((shape) => canPlacePieceAnywhere(workingGrid, shape));

  if (fitShapes.length === 0) {
    const mid = Math.floor(workingGrid.length / 2);
    for (let r = Math.max(0, mid - 1); r <= Math.min(workingGrid.length - 1, mid); r += 1) {
      for (let c = Math.max(0, mid - 1); c <= Math.min(workingGrid[r].length - 1, mid); c += 1) {
        workingGrid[r][c] = null;
      }
    }
    fitShapes = PIECE_SHAPES.filter((shape) => canPlacePieceAnywhere(workingGrid, shape));
  }

  const pickFit = (fallbackIdx = 0) => {
    if (fitShapes.length === 0) return PIECE_SHAPES[0];
    const idx = Math.min(
      fitShapes.length - 1,
      Math.max(0, Math.floor(rng() * fitShapes.length) || fallbackIdx % fitShapes.length)
    );
    return fitShapes[idx];
  };

  const dotShape = PIECE_SHAPES[0];
  const tray = [
    instantiatePiece(dotShape),
    instantiatePiece(pickFit(1)),
    instantiatePiece(pickFit(2)),
  ];

  return { grid: workingGrid, tray };
}

/* ============================================================================
 * Block Fit — 20 Game-Feel Mechanics Engine Integration
 * ============================================================================ */
export const RISKY_PIECE_SHAPES = Object.freeze([
  Object.freeze({
    key: 'plus-5',
    label: 'Plus Cross',
    cells: Object.freeze([[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]]),
    color: '#F97316',
    risky: true,
    element: 'fire',
  }),
  Object.freeze({
    key: 'u-5',
    label: 'U-Vault',
    cells: Object.freeze([[0, 0], [1, 0], [1, 1], [1, 2], [0, 2]]),
    color: '#38BDF8',
    risky: true,
    element: 'frost',
  }),
  Object.freeze({
    key: 'big-l-5',
    label: 'Grand L',
    cells: Object.freeze([[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]]),
    color: '#A855F7',
    risky: true,
    element: 'shock',
  }),
]);

export const BLOCK_ELEMENTS = Object.freeze({
  fire: Object.freeze({ id: 'fire', label: 'Fire', counterType: 'heavy', color: '#F97316' }),
  frost: Object.freeze({ id: 'frost', label: 'Frost', counterType: 'swift', color: '#38BDF8' }),
  shock: Object.freeze({ id: 'shock', label: 'Spark', counterType: 'ranged', color: '#A855F7' }),
});

const BLOCK_ELEMENT_KEYS = Object.freeze(['fire', 'frost', 'shock']);

export function generateRiskyPiece(rng = Math.random) {
  const idx = Math.min(RISKY_PIECE_SHAPES.length - 1, Math.max(0, Math.floor(rng() * RISKY_PIECE_SHAPES.length)));
  const shape = RISKY_PIECE_SHAPES[idx];
  const piece = instantiatePiece(shape);
  return { ...piece, risky: true, element: shape.element };
}

export function resolveBlockElementReaction(elA, elB) {
  if (!elA || !elB || elA === elB) {
    return { collided: false, label: '', multiplier: 1, counter: evaluateHardCounter(null, null) };
  }
  const metaA = BLOCK_ELEMENTS[elA];
  const metaB = BLOCK_ELEMENTS[elB];
  const counter = evaluateHardCounter(metaA?.counterType, metaB?.counterType);
  const direct = resolveSystemCollision(elA, elB);
  if (direct.collided) {
    return { collided: true, label: direct.label, multiplier: direct.multiplier, counter };
  }
  const pair = [elA, elB].sort().join('+');
  if (pair === 'fire+frost') {
    return { collided: true, label: 'Thermal Burst', multiplier: 1.5, counter };
  }
  return { collided: true, label: 'Arc Surge', multiplier: 1.6, counter };
}

export function createBlockFitMechanicsState(rng = Math.random) {
  const crossRow = 2 + Math.floor(rng() * 4);
  const crossCol = 2 + Math.floor(rng() * 4);
  const hazardIdx = Math.min(RISKY_PIECE_SHAPES.length - 1, Math.floor(rng() * RISKY_PIECE_SHAPES.length));
  return {
    pot: createPressYourLuckPot({ baseStep: 20, maxStepMultiplier: 16 }),
    combo: createComboMeter({ decaySec: 6.0, maxMultiplier: 5, maxRepeatSameMove: 3 }),
    energy: createDualUseEnergy({ max: 100, initial: 0, surviveCost: 50, overdriveCost: 60 }),
    powerSpike: createPowerSpike({ durationSec: 12, warningSec: 3 }),
    closingSpaceCfg: createClosingSpace({
      steps: [
        { atSec: 45, radius: 0.85, penalty: 1 },
        { atSec: 90, radius: 0.72, penalty: 2 },
        { atSec: 135, radius: 0.6, penalty: 3 },
      ],
      initialRadius: 1,
      announceLeadSec: 8,
    }),
    closingSpace: tickClosingSpace(null, 0),
    ownedPerks: [],
    pendingPerks: null,
    nextPerkLines: 3,
    unlockedToolIds: [],
    lockedToolPreview: TOOL_UNLOCK_DEFS[0],
    telegraphedHazard: {
      shapeKey: RISKY_PIECE_SHAPES[hazardIdx].key,
      label: RISKY_PIECE_SHAPES[hazardIdx].label,
      turnsUntilSpawn: 2,
      threat: createTelegraphedThreat({ id: 'bf-hazard', kind: 'oversized-piece', windupSec: 2, strikeSec: 0.3, recoverSec: 1.2 }),
    },
    shortcutCrossCell: { row: crossRow, col: crossCol },
    lastElement: null,
    lastClearAtMs: 0,
    movesSinceClear: 0,
    shieldUsed: false,
    pacing: evaluateSessionPacing(0),
    comeback: computeComebackAssist({ currentScore: 0, targetOrBest: 0, livesRemaining: 4, maxLives: 4 }),
    lastEventLabel: '',
  };
}

export function tickBlockFitMechanics(mech, dt = 0, elapsedSec = 0) {
  if (!mech) return createBlockFitMechanicsState();
  return {
    ...mech,
    combo: tickComboMeter(mech.combo, dt),
    powerSpike: tickPowerSpike(mech.powerSpike, dt),
    closingSpace: tickClosingSpace(mech.closingSpaceCfg, elapsedSec),
    pacing: evaluateSessionPacing(elapsedSec, { peakSec: 24, restSec: 8, climaxWave: 3 }),
    telegraphedHazard: mech.telegraphedHazard
      ? {
          ...mech.telegraphedHazard,
          threat: stepTelegraphedThreat(mech.telegraphedHazard.threat, dt),
        }
      : null,
  };
}

export function stepBlockFitMechanics(
  mech,
  {
    piece = null,
    row = 0,
    col = 0,
    clearedRows = [],
    clearedCols = [],
    linesCleared = 0,
    totalLinesCleared = 0,
    scoreDelta = 0,
    nowMs = Date.now(),
    elapsedSec = 0,
    grid = [],
    score = 0,
    bestScore = 0,
    rng = Math.random,
  } = {}
) {
  const base = mech || createBlockFitMechanicsState(rng);
  const synergy = computeSynergyMultiplier(base.ownedPerks);
  const ownedIds = new Set(base.ownedPerks.map((p) => p.id));

  let nextPot = base.pot;
  let nextCombo = base.combo;
  let nextEnergy = base.energy;
  let nextSpike = base.powerSpike;
  let nextMovesSinceClear = linesCleared > 0 ? 0 : base.movesSinceClear + 1;
  let nextShieldUsed = base.shieldUsed;
  let bonusScore = 0;
  let perfectTiming = null;
  let reaction = null;
  let riskResult = null;
  let shortcutResult = null;
  let bustedPot = false;
  let lastEventLabel = '';

  const pieceElement = piece?.element || BLOCK_ELEMENT_KEYS[(piece?.cells?.length || 1) % 3];

  if (linesCleared > 0) {
    nextCombo = registerComboHit(nextCombo, piece?.key || 'clear');
    const energyGain = Math.min(35, 14 * linesCleared + (ownedIds.has('overdrive-core') ? 8 : 0));
    nextEnergy = earnEnergy(nextEnergy, energyGain);

    // #1 Risk & Reward: oversized risky polyomino pays 3x line-clear bonus
    if (piece?.risky) {
      riskResult = evaluateRiskReward({ risky: true, basePoints: scoreDelta, riskMultiplier: 3 });
      bonusScore += Math.max(0, riskResult.points - scoreDelta);
      lastEventLabel = 'Risky Piece Clear x3';
    }

    // #20 Systems That Collide + #7 Hard Counters
    if (base.lastElement && base.lastElement !== pieceElement) {
      reaction = resolveBlockElementReaction(base.lastElement, pieceElement);
      if (reaction.collided) {
        nextPot = stepPressYourLuck(nextPot, Math.max(20, Math.round(linesCleared * 25 * reaction.multiplier)));
        if (!lastEventLabel) lastEventLabel = `${reaction.label} x${reaction.multiplier}`;
      }
    }

    // #2 Press Your Luck pot escalation
    nextPot = stepPressYourLuck(nextPot, Math.max(20, Math.round(linesCleared * 25 * synergy.multiplier)));

    // #4 Perfect Timing: snappy follow-up clear window (routed to pot so base scoreDelta stays exact)
    if (base.lastClearAtMs > 0) {
      const gapMs = Math.max(0, nowMs - base.lastClearAtMs);
      if (gapMs > 0) {
        const evalTiming = evaluatePerfectTiming(gapMs - 1400, {
          perfectWindowMs: ownedIds.has('metronome-edge') ? 220 : 150,
          goodWindowMs: 600,
        });
        if (evalTiming.tier === 'perfect') {
          perfectTiming = evalTiming;
          nextPot = stepPressYourLuck(nextPot, 40);
          if (!lastEventLabel) lastEventLabel = 'Perfect Tempo x3';
        }
      }
    }

    // #17 Hidden Shortcut: multi-line cross-clear hitting glinting intersection
    const cross = base.shortcutCrossCell;
    const hitCross =
      cross && clearedRows.includes(cross.row) && clearedCols.includes(cross.col);
    if (hitCross) {
      shortcutResult = evaluateHiddenShortcut({ spotted: true, skillScore: 0.9 });
      if (shortcutResult.triggered) {
        nextPot = stepPressYourLuck(nextPot, 60);
        lastEventLabel = shortcutResult.label;
      }
    }

    // #10 Power Spike: active 2x bonus or rare overdrive trigger
    if (nextSpike.active) {
      bonusScore += Math.round(scoreDelta * synergy.multiplier);
    } else if (linesCleared >= 3 && rng() < 0.5) {
      nextSpike = triggerPowerSpike(nextSpike, { durationSec: ownedIds.has('overdrive-core') ? 15 : 12 });
      lastEventLabel = 'Overdrive Surge';
    }
  } else if (nextMovesSinceClear >= 4 && nextPot.unbanked > 0) {
    if (ownedIds.has('aegis-buffer') && !nextShieldUsed) {
      nextShieldUsed = true;
      lastEventLabel = 'Aegis saved unbanked pot';
    } else {
      nextPot = bustPressYourLuck(nextPot);
      bustedPot = true;
      lastEventLabel = 'Streak cooled — unbanked pot lost';
    }
    nextMovesSinceClear = 0;
  }

  // #9 Telegraphed Danger: countdown upcoming hazard piece 2 turns ahead
  let nextHazard = base.telegraphedHazard ? { ...base.telegraphedHazard } : null;
  let spawnHazardNow = false;
  if (nextHazard) {
    nextHazard.turnsUntilSpawn -= 1;
    if (nextHazard.turnsUntilSpawn <= 0) {
      spawnHazardNow = true;
      const nextIdx = Math.min(RISKY_PIECE_SHAPES.length - 1, Math.floor(rng() * RISKY_PIECE_SHAPES.length));
      nextHazard = {
        shapeKey: RISKY_PIECE_SHAPES[nextIdx].key,
        label: RISKY_PIECE_SHAPES[nextIdx].label,
        turnsUntilSpawn: 3,
        threat: createTelegraphedThreat({ id: `bf-hazard-${nowMs}`, kind: 'oversized-piece', windupSec: 2, strikeSec: 0.3, recoverSec: 1.2 }),
      };
    }
  }

  // #11 Comeback: crowded grid assist
  let emptyCells = 0;
  for (const r of grid) {
    if (!Array.isArray(r)) continue;
    for (const c of r) {
      if (c === null || c === undefined) emptyCells += 1;
    }
  }
  const fullness = Math.max(0, 1 - emptyCells / (BOARD_SIZE * BOARD_SIZE));
  const comeback = computeComebackAssist({
    currentScore: score + scoreDelta + bonusScore,
    targetOrBest: bestScore,
    livesRemaining: fullness > 0.65 ? 1 : fullness > 0.4 ? 2 : 4,
    maxLives: 4,
  });

  // #5 Pick One of Three: milestone every 3 cleared lines
  let pendingPerks = base.pendingPerks;
  let nextPerkLines = base.nextPerkLines;
  if (totalLinesCleared >= nextPerkLines && !pendingPerks) {
    pendingPerks = rollPickOneOfThree(
      base.ownedPerks.map((p) => p.id),
      rng
    );
    nextPerkLines += 3;
  }

  // #19 Tools That Open the World
  const toolEval = evaluateToolUnlocks(score + scoreDelta + bonusScore, base.unlockedToolIds);
  const unlockedToolIds = toolEval.unlocked.map((t) => t.id);
  const lockedToolPreview = toolEval.lockedPreview[0] || null;

  const closingSpace = tickClosingSpace(base.closingSpaceCfg, elapsedSec);
  const pacing = evaluateSessionPacing(elapsedSec, { peakSec: 24, restSec: 8, climaxWave: 3 });
  const nextCrossCell = shortcutResult?.triggered
    ? { row: 1 + Math.floor(rng() * 6), col: 1 + Math.floor(rng() * 6) }
    : base.shortcutCrossCell;

  return {
    mech: {
      ...base,
      pot: nextPot,
      combo: nextCombo,
      energy: nextEnergy,
      powerSpike: nextSpike,
      closingSpace,
      pendingPerks,
      nextPerkLines,
      unlockedToolIds,
      lockedToolPreview,
      telegraphedHazard: nextHazard,
      shortcutCrossCell: nextCrossCell,
      lastElement: linesCleared > 0 ? pieceElement : base.lastElement,
      lastClearAtMs: linesCleared > 0 ? nowMs : base.lastClearAtMs,
      movesSinceClear: nextMovesSinceClear,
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
    spawnHazardNow,
    synergy,
  };
}

export function bankBlockFitPot(mech) {
  const base = mech || createBlockFitMechanicsState();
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

export function selectBlockFitPerk(mech, perk) {
  const base = mech || createBlockFitMechanicsState();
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

export function spendBlockFitEnergy(mech, mode, grid) {
  const base = mech || createBlockFitMechanicsState();
  const spent = spendEnergy(base.energy, mode);
  if (!spent.spent) {
    return { mech: base, spent: false, grid, clearedRow: -1, notice: '' };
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
      grid,
      clearedRow: -1,
      notice: '2x Score Surge active for 12s.',
    };
  }
  // Survive: clear the fullest row on the 8x8 board
  const nextGrid = cloneGrid(grid);
  let bestRow = -1;
  let maxFilled = 0;
  for (let r = 0; r < nextGrid.length; r += 1) {
    const filled = nextGrid[r].filter((cell) => cell !== null && cell !== undefined).length;
    if (filled > maxFilled) {
      maxFilled = filled;
      bestRow = r;
    }
  }
  if (bestRow >= 0) {
    for (let c = 0; c < nextGrid[bestRow].length; c += 1) {
      nextGrid[bestRow][c] = null;
    }
  }
  return {
    mech: {
      ...base,
      energy: spent,
      lastEventLabel: bestRow >= 0 ? `Cleared Row ${bestRow + 1}` : 'Board already clear',
    },
    spent: true,
    grid: nextGrid,
    clearedRow: bestRow,
    notice: bestRow >= 0 ? `Energy Rescue cleared row ${bestRow + 1}.` : 'Board already clear.',
  };
}
