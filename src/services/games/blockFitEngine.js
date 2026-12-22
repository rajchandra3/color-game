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
