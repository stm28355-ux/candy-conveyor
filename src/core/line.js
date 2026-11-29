// 床とライン（へびの形）。床は rows 行 × cols 列。ラインは床を全部通る。
// 1行目は左→右、2行目は右→左、3行目は左→右…。入口は1行目の左、出荷口は最後の行の端。
export const ROWS = 3;
export const MIN_COLS = 2;
export const MAX_COLS = 6;

export function pathCells(cols, rows = ROWS) {
  const cells = [];
  for (let r = 0; r < rows; r++) {
    if (r % 2 === 0) for (let c = 0; c < cols; c++) cells.push({ r, c });
    else for (let c = cols - 1; c >= 0; c--) cells.push({ r, c });
  }
  return cells;
}

// ラインの上の位置（0 から）→ マス
export function cellAt(index, cols, rows = ROWS) {
  return pathCells(cols, rows)[index];
}

// マス → ラインの上の位置
export function indexOf(r, c, cols) {
  return r % 2 === 0 ? r * cols + c : r * cols + (cols - 1 - c);
}

// 上下左右の隣のマス
export function neighbors(r, c, cols, rows = ROWS) {
  const out = [];
  if (r > 0) out.push({ r: r - 1, c });
  if (r < rows - 1) out.push({ r: r + 1, c });
  if (c > 0) out.push({ r, c: c - 1 });
  if (c < cols - 1) out.push({ r, c: c + 1 });
  return out;
}

// 出荷口のマス（最後の行の端）
export function exitSide(rows = ROWS) {
  return (rows - 1) % 2 === 0 ? 'right' : 'left';
}

// 床（grid）を作る。grid[r][c] は機械か null
export function emptyGrid(cols, rows = ROWS) {
  return Array.from({ length: rows }, () => Array(cols).fill(null));
}

// 列を足す（右に1列）。機械の位置は変えない
export function widen(grid) {
  return grid.map((row) => [...row, null]);
}
