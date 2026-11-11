// ============================================================
// Lookup module
// ⭐ v3.18.0 — MASTER UPGRADE
//   · LRU cache formula value (bounded per workbook)
//   · Reuse depgraph range-level invalidation
//   · Giữ 100% API: lookupSheet/Cell/Row/Col/Range/DataRows,
//     resolveCellValue, clearFormulaCache, ensureDepGraph,
//     rebuildDepGraph, invalidateCell, invalidateCells,
//     updateCellDeps, removeCellDeps, setCellAndInvalidate,
//     precomputeAll
// ============================================================

import {
  parseAddr, parseRange, parseSheetAddr, parseSheetRange,
  parseSheetRow, parseSheetCol, makeAddr, numToCol
} from "./addr.js";
import { isFormula, evaluateFormula, FERR } from "./formula.js";
import { expandStructuredRefs } from "./tables.js";
import {
  getDepGraph, invalidateDependents, invalidateDependentsMulti
} from "./depgraph.js";
import { LIMITS } from "../../shared/constants.js";

// ============================================================
// SHEET LOOKUP
// ============================================================
export function lookupSheet(wb, name) {
  if (!wb || !wb.sheets) return null;
  const eqName = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();
  // ⭐ v3.109.0 — Excel so tên sheet KHÔNG phân biệt hoa thường
  // Canonical shape: sheets là mảng (createWorkbook/normalizeWorkbook) + activeSheet là tên
  if (Array.isArray(wb.sheets)) {
    if (name) return wb.sheets.find(s => s && eqName(s.name, name)) || null;
    return wb.sheets.find(s => s && eqName(s.name, wb.activeSheet)) || wb.sheets[0] || null;
  }
  // Legacy shape: sheets là map { name: sheet }
  if (name) {
    if (wb.sheets[name]) return wb.sheets[name];
    const key = Object.keys(wb.sheets).find(k => eqName(k, name));
    return key ? wb.sheets[key] : null;
  }
  return wb.sheets[wb.activeSheet] || null;
}

// ============================================================
// NAMED RANGE RESOLUTION
// ============================================================
function getNamedRangeValue(wb, name) {
  const nr = wb?.namedRanges?.[name];
  if (!nr) return undefined;
  const s = lookupSheet(wb, nr.sheet);
  if (!s) return undefined;
  let p;
  try { p = parseRange(nr.range); }
  catch { return undefined; }
  const out = [];
  for (let r = p.r1; r <= p.r2; r++) {
    const line = [];
    for (let c = p.c1; c <= p.c2; c++) {
      line.push(resolveCellValue(wb, nr.sheet, r, c));
    }
    out.push(line);
  }
  if (out.length === 1 && out[0].length === 1) return out[0][0];
  if (out.length === 1) return out[0];
  if (out[0].length === 1) return out.map(row => row[0]);
  return out;
}

// ============================================================
// LRU CACHE (formula value per workbook)
// ============================================================
class LRUMap {
  constructor(max) {
    this.max = Math.max(1, max);
    this._map = new Map();
    // `_stack` gắn tạm để cycle detection (không persist)
    this._stack = null;
  }
  get(k) {
    if (!this._map.has(k)) return undefined;
    const v = this._map.get(k);
    this._map.delete(k);
    this._map.set(k, v);
    return v;
  }
  set(k, v) {
    if (this._map.has(k)) this._map.delete(k);
    this._map.set(k, v);
    if (this._map.size > this.max) {
      const firstKey = this._map.keys().next().value;
      this._map.delete(firstKey);
    }
  }
  has(k) { return this._map.has(k); }
  delete(k) { return this._map.delete(k); }
  clear() { this._map.clear(); this._stack = null; }
  get size() { return this._map.size; }
}

const _defaultCache = new WeakMap();
const FORMULA_CACHE_MAX = LIMITS.DEP_RANGE_EXPAND_LIMIT * 10; // 100k entries

function getCache(wb, cache) {
  if (cache instanceof LRUMap) return cache;
  if (cache instanceof Map) return cache;
  let m = _defaultCache.get(wb);
  if (!m) {
    m = new LRUMap(FORMULA_CACHE_MAX);
    _defaultCache.set(wb, m);
  }
  return m;
}

// ============================================================
// MAIN RESOLVE
// ============================================================
export function resolveCellValue(wb, sheetName, row, col, _cache) {
  const s = lookupSheet(wb, sheetName);
  if (!s) return FERR.REF;
  const key = makeAddr(row, col);
  const raw = s.cells?.[key];
  if (raw == null) return "";
  if (!isFormula(raw)) return raw;

  // ⭐ v3.109.0 — dùng tên canonical để cache/invalidation khớp nhau khi
  // công thức ghi sai hoa thường (danhmuc!A1 ↔ sheet "DanhMuc").
  const cacheKey = s.name + "!" + key;
  const cache = getCache(wb, _cache);
  const cached = cache.get(cacheKey);
  if (cached !== undefined) return cached;

  if (!cache._stack) cache._stack = new Set();
  if (cache._stack.has(cacheKey)) return FERR.CIRCULAR;
  if (cache._stack.size > 500) return FERR.REF;

  cache._stack.add(cacheKey);
  let result;
  try {
    const ctx = {
      currentSheet: s.name,
      getCell: (r, c, sheet) => resolveCellValue(wb, sheet || s.name, r, c, cache),
      getNamedRange: (name) => getNamedRangeValue(wb, name),
      // ⭐ v3.104.0 — tham chiếu 3-D (Sheet1:Sheet3!A1) cần thứ tự sheet
      getSheetNames: () => (Array.isArray(wb?.sheets) ? wb.sheets.map(x => x.name) : []),
      // ⭐ v3.109.0 — biên cho A:A / 1:1
      getSheetBounds: (sheet) => {
        const sh = lookupSheet(wb, sheet || sheetName);
        return { rows: (sh && sh.rows) || 0, cols: (sh && sh.cols) || 0 };
      }
    };
    // ⭐ v3.106: nở structured refs (Table1[Col]) trước khi parse
    const expr = expandStructuredRefs(raw.slice(1), wb, ctx.currentSheet, key);
    result = evaluateFormula(expr, ctx);
  } catch (e) {
    result = (e && e.message && e.message.startsWith("#")) ? e.message : FERR.PARSE;
  } finally {
    cache._stack.delete(cacheKey);
  }
  cache.set(cacheKey, result);
  return result;
}

// ============================================================
// CLEAR CACHE
// ============================================================
export function clearFormulaCache(wb) {
  if (wb) {
    _defaultCache.delete(wb);
    const g = getDepGraph(wb);
    g.clear();
  }
}

// ============================================================
// DEP GRAPH WRAPPERS
// ============================================================
export function ensureDepGraph(wb) {
  const g = getDepGraph(wb);
  if (g.size === 0) g.build(wb);
  return g;
}

export function rebuildDepGraph(wb) {
  const g = getDepGraph(wb);
  g.build(wb);
  return g;
}

// ============================================================
// INVALIDATION
// ============================================================
export function invalidateCell(wb, sheetName, row, col) {
  const cache = getCache(wb);
  const sh = lookupSheet(wb, sheetName);
  const canon = sh ? sh.name : sheetName;
  const key = canon + "!" + makeAddr(row, col);

  let count = 0;
  if (cache.delete(key)) count++;

  ensureDepGraph(wb);
  count += invalidateDependents(wb, cache, canon, row, col);

  return count;
}

export function invalidateCells(wb, changes) {
  if (!Array.isArray(changes) || !changes.length) return 0;
  const cache = getCache(wb);

  let count = 0;
  for (const ch of changes) {
    if (typeof ch === "string") {
      if (cache.delete(ch)) count++;
      continue;
    }
    const sh = lookupSheet(wb, ch.sheet);
    const key = (sh ? sh.name : ch.sheet) + "!" + makeAddr(ch.row, ch.col);
    if (cache.delete(key)) count++;
  }

  ensureDepGraph(wb);
  count += invalidateDependentsMulti(wb, cache, changes);
  return count;
}

export function updateCellDeps(wb, sheetName, row, col, raw) {
  ensureDepGraph(wb);
  const g = getDepGraph(wb);
  g.updateCell(wb, sheetName, row, col, raw);
}

export function removeCellDeps(wb, sheetName, row, col) {
  const g = getDepGraph(wb);
  g.removeCell(sheetName, row, col);
}

export function setCellAndInvalidate(wb, sheetName, row, col, value) {
  const s = lookupSheet(wb, sheetName);
  if (!s) return 0;

  const addr = makeAddr(row, col);
  if (value === "" || value == null) {
    delete s.cells[addr];
  } else {
    s.cells[addr] = value;
  }

  updateCellDeps(wb, sheetName, row, col, value);
  return invalidateCell(wb, sheetName, row, col);
}

// ============================================================
// PRECOMPUTE ALL
// ============================================================
export function precomputeAll(wb) {
  const cache = new LRUMap(FORMULA_CACHE_MAX);
  if (!wb || !Array.isArray(wb.sheets)) return cache;

  ensureDepGraph(wb);

  for (const s of wb.sheets) {
    if (s.isDoc) continue;
    if (!s.cells) continue;
    for (const addr of Object.keys(s.cells)) {
      const raw = s.cells[addr];
      if (!isFormula(raw)) continue;
      const p = parseAddr(addr);
      if (!p) continue;
      resolveCellValue(wb, s.name, p.row, p.col, cache);
    }
  }
  return cache;
}

// ============================================================
// 7 HELPER TRUY XUẤT CHO EVALUATOR
// ============================================================
export function lookupCellAt(wb, sheetName, addr) {
  const s = lookupSheet(wb, sheetName);
  if (!s) return null;
  const p = parseAddr(addr);
  if (!p) return null;
  return resolveCellValue(wb, sheetName, p.row, p.col);
}

export function lookupCell(wb, ref) {
  const { sheet, addr } = parseSheetAddr(ref);
  return lookupCellAt(wb, sheet, addr);
}

export function lookupRow(wb, ref) {
  const { sheet, row } = parseSheetRow(ref);
  const s = lookupSheet(wb, sheet);
  if (!s) return [];
  const out = [];
  for (let c = 0; c < s.cols; c++) out.push(resolveCellValue(wb, sheet, row, c));
  return out;
}

export function lookupCol(wb, ref) {
  const { sheet, col } = parseSheetCol(ref);
  const s = lookupSheet(wb, sheet);
  if (!s) return [];
  const out = [];
  for (let r = 0; r < s.rows; r++) out.push(resolveCellValue(wb, sheet, r, col));
  return out;
}

export function lookupRange(wb, ref) {
  const { sheet, range } = parseSheetRange(ref);
  const s = lookupSheet(wb, sheet);
  if (!s) return [];
  const { r1, r2, c1, c2 } = parseRange(range);
  const out = [];
  for (let r = r1; r <= r2; r++) {
    const line = [];
    for (let c = c1; c <= c2; c++) line.push(resolveCellValue(wb, sheet, r, c));
    out.push(line);
  }
  return out;
}

export function lookupDataRows(wb, sheetName) {
  const s = lookupSheet(wb, sheetName);
  if (!s) return [];
  const headers = s.headers;
  const startRow = s.hasHeader ? 1 : 0;
  const out = [];
  for (let r = startRow; r < s.rows; r++) {
    const vals = [];
    let hasData = false;
    for (let c = 0; c < s.cols; c++) {
      const v = resolveCellValue(wb, sheetName, r, c);
      vals.push(v);
      if (v !== "" && v != null) hasData = true;
    }
    if (!hasData) continue;
    if (headers) {
      const obj = {};
      for (let c = 0; c < s.cols; c++) obj[headers[c] || numToCol(c)] = vals[c];
      out.push(obj);
    } else {
      out.push(vals);
    }
  }
  return out;
}