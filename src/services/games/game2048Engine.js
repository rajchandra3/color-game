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
