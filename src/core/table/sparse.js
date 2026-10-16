// Ô lưu dạng sparse dict { "A1": value }. Không pad ô rỗng.

import { parseAddr, makeAddr, normalizeAddr } from "./addr.js";

export function getCell(cells, addr) {
  return cells?.[normalizeAddr(addr)] ?? null;
}

export function setCell(cells, addr, value) {
  const key = normalizeAddr(addr);
  if (value === "" || value == null) delete cells[key];
  else cells[key] = value;
}

export function getCellAt(cells, row, col) {
  return cells?.[makeAddr(row, col)] ?? null;
}

export function setCellAt(cells, row, col, value) {
  const key = makeAddr(row, col);
  if (value === "" || value == null) delete cells[key];
  else cells[key] = value;
}

export function getRowValues(cells, row, cols) {
  const out = [];
  for (let c = 0; c < cols; c++) out.push(cells?.[makeAddr(row, c)] ?? "");
  return out;
}

export function getColValues(cells, col, rows) {
  const out = [];
  for (let r = 0; r < rows; r++) out.push(cells?.[makeAddr(r, col)] ?? "");
  return out;
}

export function sparseToDense(cells, rows, cols, defval = "") {
  const grid = [];
  for (let r = 0; r < rows; r++) {
    const line = [];
    for (let c = 0; c < cols; c++) line.push(cells?.[makeAddr(r, c)] ?? defval);
    grid.push(line);
  }
  return grid;
}

export function denseToSparse(grid) {
  const cells = {};
  let rows = 0, cols = 0;
  for (let r = 0; r < (grid || []).length; r++) {
    const line = grid[r] || [];
    if (r + 1 > rows) rows = r + 1;
    for (let c = 0; c < line.length; c++) {
      if (c + 1 > cols) cols = c + 1;
      const v = line[c];
      if (v !== "" && v != null) cells[makeAddr(r, c)] = v;
    }
  }
  return { cells, rows, cols };
}

function shiftCells(cells, { rowsAt = null, rowsDelta = 0, rowsDelCount = 0, colsAt = null, colsDelta = 0, colsDelCount = 0 }) {
  const out = {};
  for (const [addr, val] of Object.entries(cells || {})) {
    const { row, col } = parseAddr(addr);
    let r = row, c = col;

    if (rowsAt != null) {
      if (rowsDelCount > 0) {
        if (row >= rowsAt && row < rowsAt + rowsDelCount) continue;
        if (row >= rowsAt + rowsDelCount) r = row - rowsDelCount;
      } else if (rowsDelta > 0) {
        if (row >= rowsAt) r = row + rowsDelta;
      }
    }
    if (colsAt != null) {
      if (colsDelCount > 0) {
        if (col >= colsAt && col < colsAt + colsDelCount) continue;
        if (col >= colsAt + colsDelCount) c = col - colsDelCount;
      } else if (colsDelta > 0) {
        if (col >= colsAt) c = col + colsDelta;
      }
    }
    out[makeAddr(r, c)] = val;
  }
  return out;
}

export function insertRow(cells, atRow, count = 1) {
  return shiftCells(cells, { rowsAt: atRow, rowsDelta: count });
}
export function insertCol(cells, atCol, count = 1) {
  return shiftCells(cells, { colsAt: atCol, colsDelta: count });
}
export function deleteRow(cells, atRow, count = 1) {
  return shiftCells(cells, { rowsAt: atRow, rowsDelCount: count });
}
export function deleteCol(cells, atCol, count = 1) {
  return shiftCells(cells, { colsAt: atCol, colsDelCount: count });
}