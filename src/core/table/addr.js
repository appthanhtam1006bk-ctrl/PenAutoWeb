// Địa chỉ ô: A1 ↔ (row, col) 0-based. Hỗ trợ parse sheet ref.

export function colToNum(col) {
  let n = 0;
  for (const c of String(col).toUpperCase()) {
    const code = c.charCodeAt(0);
    if (code < 65 || code > 90) throw new Error("Cột không hợp lệ: " + col);
    n = n * 26 + (code - 64);
  }
  return n - 1;
}

export function numToCol(n) {
  let v = Number(n);
  if (!Number.isFinite(v) || v < 0) throw new Error("Số cột không hợp lệ: " + n);
  let s = "";
  v++;
  while (v > 0) {
    const m = (v - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    v = Math.floor((v - 1) / 26);
  }
  return s;
}

export function parseAddr(addr) {
  const m = /^([A-Z]+)(\d+)$/i.exec(String(addr).trim());
  if (!m) throw new Error("Địa chỉ ô không hợp lệ: " + addr);
  return { row: parseInt(m[2], 10) - 1, col: colToNum(m[1]) };
}

export function makeAddr(row, col) {
  return numToCol(col) + (row + 1);
}

export function normalizeAddr(a) {
  const p = parseAddr(a);
  return makeAddr(p.row, p.col);
}

export function parseRange(range) {
  const m = /^([A-Z]+\d+):([A-Z]+\d+)$/i.exec(String(range).trim());
  if (!m) throw new Error("Vùng không hợp lệ: " + range);
  const a = parseAddr(m[1]), b = parseAddr(m[2]);
  return {
    r1: Math.min(a.row, b.row), r2: Math.max(a.row, b.row),
    c1: Math.min(a.col, b.col), c2: Math.max(a.col, b.col)
  };
}

// "Sheet1!A1" → { sheet: "Sheet1", addr: "A1" }
export function parseSheetAddr(s) {
  const i = String(s).indexOf("!");
  if (i < 0) throw new Error("Thiếu tên sheet (vd Sheet1!A1): " + s);
  return { sheet: s.slice(0, i), addr: s.slice(i + 1) };
}

export function parseSheetRange(s) {
  const i = String(s).indexOf("!");
  if (i < 0) throw new Error("Thiếu tên sheet: " + s);
  return { sheet: s.slice(0, i), range: s.slice(i + 1) };
}

export function parseSheetRow(s) {
  // "Sheet1!3" → { sheet: "Sheet1", row: 2 }
  const i = String(s).indexOf("!");
  if (i < 0) throw new Error("Thiếu tên sheet: " + s);
  const n = parseInt(s.slice(i + 1), 10);
  if (!Number.isFinite(n) || n < 1) throw new Error("Số hàng không hợp lệ: " + s);
  return { sheet: s.slice(0, i), row: n - 1 };
}

export function parseSheetCol(s) {
  // "Sheet1!B" → { sheet: "Sheet1", col: 1 }
  const i = String(s).indexOf("!");
  if (i < 0) throw new Error("Thiếu tên sheet: " + s);
  return { sheet: s.slice(0, i), col: colToNum(s.slice(i + 1)) };
}