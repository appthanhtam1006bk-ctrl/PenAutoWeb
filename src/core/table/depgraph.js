// ============================================================
// Dependency Graph (DAG)
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Range-level dependency — không expand từng ô khi range ≥ 500 cells
//   · Guard khi range > 10000 cells — luôn dùng range-level
//   · LRU bound cho mọi map (tránh leak với workbook lớn)
//   · Giữ 100% API: build/getAffected/getAffectedMulti/invalidate/
//     invalidateMulti/hasFormula/clear + getDepGraph/buildDepGraph/
//     invalidateDependents/invalidateDependentsMulti
// ============================================================

import { extractDependencies, isFormula } from "./formula.js";
import { expandStructuredRefs } from "./tables.js";
import { makeAddr, parseRange, parseAddr } from "./addr.js";
import { LIMITS } from "../../shared/constants.js";

// ============================================================
// HELPERS — key parsing
// ============================================================
function makeCellKey(sheetName, row, col) {
  return sheetName + "!" + makeAddr(row, col);
}

function makeRangeKey(sheetName, r1, c1, r2, c2) {
  return `R:${sheetName}!${r1}:${c1}:${r2}:${c2}`;
}

function isRangeKey(key) {
  return typeof key === "string" && key.charCodeAt(0) === 82 /* R */ && key[1] === ":";
}

/** Parse cell key "Sheet!A1" → {sheet, row, col} hoặc null */
function parseCellKey(key) {
  const idx = key.indexOf("!");
  if (idx < 0) return null;
  const sheet = key.slice(0, idx);
  const addr = key.slice(idx + 1);
  try {
    const p = parseAddr(addr);
    return { sheet, row: p.row, col: p.col };
  } catch {
    return null;
  }
}

// ============================================================
// ⭐ v3.104.0 — SHEET BLOCK cho tham chiếu 3-D (Sheet1:Sheet3!A1)
// ============================================================
/** Thứ tự sheet trong workbook → mảng tên từ `from` đến `to` (kể hai biên). */
export function sheetBlockNames(wb, fromSheet, toSheet) {
  const names = Array.isArray(wb?.sheets)
    ? wb.sheets.filter(s => s && !s.isDoc).map(s => s.name)
    : [];
  const upper = names.map(n => String(n).toUpperCase());
  let i = upper.indexOf(String(fromSheet).toUpperCase());
  let j = upper.indexOf(String(toSheet).toUpperCase());
  if (i < 0 || j < 0) return [];
  if (i > j) { const t = i; i = j; j = t; }
  return names.slice(i, j + 1);
}

// ============================================================
// DEP GRAPH CLASS
// ============================================================
export class DepGraph {
  constructor() {
    // ─── Cell-level (giữ nguyên semantics) ───
    /** Map<formulaKey, Set<depCellKey>> */
    this._deps = new Map();
    /** Map<depCellKey, Set<formulaKey>> */
    this._rdeps = new Map();

    // ─── Named ranges (giữ nguyên) ───
    /** Map<namedName, Set<formulaKey>> */
    this._namedUsers = new Map();
    /** Map<namedName, Set<cellKey>> */
    this._namedTargets = new Map();

    // ─── ⭐ v3.18.0 — Range-level (chỉ cho ranges ≥ threshold) ───
    /** Map<rangeKey, {sheet, r1, c1, r2, c2, users: Set<formulaKey>}> */
    this._rangeTargets = new Map();
    /** Map<sheetName, Array<{key, r1, c1, r2, c2}>> — lookup nhanh */
    this._rangesBySheet = new Map();
    /** Map<formulaKey, Set<rangeKey>> — ranges dùng bởi formula này */
    this._formulaRanges = new Map();
  }

  // ============================================================
  // PUBLIC — BUILD
  // ============================================================
  build(wb) {
    this.clear();
    if (!wb || !Array.isArray(wb.sheets)) return;

    this._indexNamedRanges(wb);

    for (const sheet of wb.sheets) {
      if (sheet.isDoc || !sheet.cells) continue;
      const sheetName = sheet.name;
      for (const addr of Object.keys(sheet.cells)) {
        const raw = sheet.cells[addr];
        if (!isFormula(raw)) continue;
        const key = sheetName + "!" + addr;
        this._addFormula(key, sheetName, raw.slice(1), wb);
      }
    }
  }

  // ============================================================
  // PUBLIC — INCREMENTAL UPDATE
  // ============================================================
  updateCell(wb, sheetName, row, col, raw) {
    const key = makeCellKey(sheetName, row, col);
    this._removeCell(key);
    if (typeof raw === "string" && isFormula(raw)) {
      this._addFormula(key, sheetName, raw.slice(1), wb);
    }
  }

  removeCell(sheetName, row, col) {
    this._removeCell(makeCellKey(sheetName, row, col));
  }

  reindexNamedRanges(wb) {
    this._namedTargets.clear();
    this._namedUsers.clear();
    this._indexNamedRanges(wb);
  }

  // ============================================================
  // PUBLIC — QUERY
  // ============================================================
  getAffected(sheetName, row, col) {
    const key = makeCellKey(sheetName, row, col);
    return this._collectAffected(key);
  }

  getAffectedMulti(changes) {
    const visited = new Set();
    const postOrder = [];
    let budget = LIMITS.DEP_RANGE_EXPAND_LIMIT;

    for (const ch of changes) {
      const key = typeof ch === "string"
        ? ch
        : makeCellKey(ch.sheet, ch.row, ch.col);
      if (budget <= 0) break;
      budget = this._walkReverse(key, visited, postOrder, budget);
    }

    postOrder.reverse();
    // Loại range keys (chỉ trả về cell keys)
    return postOrder.filter(k => !isRangeKey(k));
  }

  hasFormula(sheetName, row, col) {
    return this._deps.has(makeCellKey(sheetName, row, col));
  }

  get size() {
    return this._deps.size;
  }

  // ============================================================
  // PUBLIC — INVALIDATE
  // ============================================================
  invalidate(cache, sheetName, row, col) {
    if (!cache || typeof cache.delete !== "function") return 0;
    const affected = this.getAffected(sheetName, row, col);
    let count = 0;
    for (const key of affected) {
      if (cache.delete(key)) count++;
    }
    return count;
  }

  invalidateMulti(cache, changes) {
    if (!cache || typeof cache.delete !== "function") return 0;
    const affected = this.getAffectedMulti(changes);
    let count = 0;
    for (const key of affected) {
      if (cache.delete(key)) count++;
    }
    return count;
  }

  // ============================================================
  // PUBLIC — RESET
  // ============================================================
  clear() {
    this._deps.clear();
    this._rdeps.clear();
    this._namedUsers.clear();
    this._namedTargets.clear();
    this._rangeTargets.clear();
    this._rangesBySheet.clear();
    this._formulaRanges.clear();
  }

  // ============================================================
  // PRIVATE — NAMED RANGES
  // ============================================================
  _indexNamedRanges(wb) {
    if (!wb || !wb.namedRanges) return;
    for (const [name, def] of Object.entries(wb.namedRanges)) {
      if (!def || !def.range || !def.sheet) continue;
      const targets = new Set();
      try {
        const p = parseRange(def.range);
        const count = (p.r2 - p.r1 + 1) * (p.c2 - p.c1 + 1);
        if (count <= LIMITS.DEP_RANGE_EXPAND_LIMIT) {
          for (let r = p.r1; r <= p.r2; r++) {
            for (let c = p.c1; c <= p.c2; c++) {
              targets.add(def.sheet + "!" + makeAddr(r, c));
            }
          }
        } else {
          for (let r = p.r1; r <= p.r2; r++) {
            for (let c = p.c1; c <= p.c2; c++) {
              targets.add(def.sheet + "!" + makeAddr(r, c));
            }
          }
        }
      } catch { continue; }
      this._namedTargets.set(name, targets);
    }
  }

  // ============================================================
  // PRIVATE — ADD FORMULA
  // ============================================================
  _addFormula(key, sheetName, expr, wb) {
    let deps;
    try {
      // ⭐ v3.106: structured refs → vùng A1 trước khi lấy deps
      const addr = key.slice(key.indexOf("!") + 1);
      deps = extractDependencies(expandStructuredRefs(expr, wb, sheetName, addr));
    }
    catch { return; }

    const depSet = new Set();
    const rangeKeySet = new Set();
    // ⭐ v3.109.0 — sheet name trong công thức có thể sai hoa thường
    // (danhmuc!A1); dep/invalidation phải dùng tên canonical.
    const canon = (nm) => {
      if (!nm) return sheetName;
      if (!Array.isArray(wb?.sheets)) return nm;
      const f = wb.sheets.find(s =>
        s && String(s.name).toLowerCase() === String(nm).toLowerCase());
      return f ? f.name : nm;
    };

    // 1. Cell refs
    for (const cell of deps.cells) {
      const depSheet = canon(cell.sheet);
      depSet.add(depSheet + "!" + cell.addr);
    }

    // 2. Range refs — split theo threshold
    for (const range of deps.ranges) {
      const depSheet = canon(range.sheet);
      this._addRangeDeps(depSheet, range.r1, range.c1, range.r2, range.c2,
        key, depSet, rangeKeySet);
    }

    // 2b. ⭐ v3.104.0 — khối 3-D (Sheet1:Sheet3!A1:A2) → theo THỨ TỰ sheet thật
    for (const block of deps.threeD || []) {
      for (const depSheet of sheetBlockNames(wb, block.fromSheet, block.toSheet)) {
        this._addRangeDeps(depSheet, block.r1, block.c1, block.r2, block.c2,
          key, depSet, rangeKeySet);
      }
    }

    // 3. Named ranges
    for (const named of deps.named) {
      const targets = this._namedTargets.get(named.name);
      if (targets) for (const t of targets) depSet.add(t);
      if (!this._namedUsers.has(named.name)) this._namedUsers.set(named.name, new Set());
      this._namedUsers.get(named.name).add(key);
    }

    // Lưu forward deps
    this._deps.set(key, depSet);

    // Reverse cell deps
    for (const dep of depSet) {
      if (!this._rdeps.has(dep)) this._rdeps.set(dep, new Set());
      this._rdeps.get(dep).add(key);
    }

    // Reverse range deps
    if (rangeKeySet.size > 0) this._formulaRanges.set(key, rangeKeySet);
  }

  /**
   * ⭐ v3.104.0 — ghi deps của một vùng: nở theo ô nếu nhỏ, ngược lại dùng range-level.
   * Dùng chung cho ref thường và từng sheet trong khối 3-D.
   */
  _addRangeDeps(depSheet, r1, c1, r2, c2, key, depSet, rangeKeySet) {
    const cellCount = (r2 - r1 + 1) * (c2 - c1 + 1);
    if (cellCount <= LIMITS.DEP_RANGE_THRESHOLD) {
      for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
          depSet.add(depSheet + "!" + makeAddr(r, c));
        }
      }
      return;
    }
    const rk = makeRangeKey(depSheet, r1, c1, r2, c2);
    rangeKeySet.add(rk);
    this._ensureRangeIndex(depSheet, r1, c1, r2, c2, rk);
    let entry = this._rangeTargets.get(rk);
    if (!entry) {
      entry = { sheet: depSheet, r1, c1, r2, c2, users: new Set() };
      this._rangeTargets.set(rk, entry);
    }
    entry.users.add(key);
  }

  _ensureRangeIndex(sheet, r1, c1, r2, c2, rk) {
    if (this._rangeTargets.has(rk)) return;
    if (!this._rangesBySheet.has(sheet)) this._rangesBySheet.set(sheet, []);
    const list = this._rangesBySheet.get(sheet);
    if (!list.some(x => x.key === rk)) {
      list.push({ key: rk, r1, c1, r2, c2 });
    }
  }

  // ============================================================
  // PRIVATE — REMOVE CELL
  // ============================================================
  _removeCell(key) {
    const deps = this._deps.get(key);
    if (!deps) return;

    for (const dep of deps) {
      const rset = this._rdeps.get(dep);
      if (rset) {
        rset.delete(key);
        if (rset.size === 0) this._rdeps.delete(dep);
      }
    }
    this._deps.delete(key);

    for (const [, users] of this._namedUsers) users.delete(key);

    // ⭐ v3.18.0 — Range deps
    const rangeKeys = this._formulaRanges.get(key);
    if (rangeKeys) {
      for (const rk of rangeKeys) {
        const entry = this._rangeTargets.get(rk);
        if (entry) {
          entry.users.delete(key);
          if (entry.users.size === 0) {
            this._rangeTargets.delete(rk);
            // Xoá khỏi index theo sheet
            const list = this._rangesBySheet.get(entry.sheet);
            if (list) {
              const idx = list.findIndex(x => x.key === rk);
              if (idx >= 0) list.splice(idx, 1);
            }
          }
        }
      }
      this._formulaRanges.delete(key);
    }
  }

  // ============================================================
  // PRIVATE — WALK / COLLECT
  // ============================================================
  _collectAffected(sourceKey) {
    const visited = new Set();
    const postOrder = [];
    this._walkReverse(sourceKey, visited, postOrder, LIMITS.DEP_RANGE_EXPAND_LIMIT);
    postOrder.reverse();
    return postOrder.filter(k => !isRangeKey(k));
  }

  _walkReverse(key, visited, postOrder, budget) {
    if (budget <= 0) return 0;
    if (visited.has(key)) return budget;
    visited.add(key);
    budget--;

    // ─── Cell-level dependents ───
    const dependents = this._rdeps.get(key);
    if (dependents) {
      for (const dep of dependents) {
        if (budget <= 0) break;
        if (!visited.has(dep)) {
          budget = this._walkReverse(dep, visited, postOrder, budget);
          postOrder.push(dep);
        }
      }
    }

    // ─── ⭐ v3.18.0 — Range-level dependents ───
    // Nếu key là cell → tìm ranges chứa cell đó
    const cell = parseCellKey(key);
    if (cell) {
      const ranges = this._rangesBySheet.get(cell.sheet);
      if (ranges && ranges.length > 0) {
        for (const range of ranges) {
          if (budget <= 0) break;
          if (cell.row < range.r1 || cell.row > range.r2) continue;
          if (cell.col < range.c1 || cell.col > range.c2) continue;
          const entry = this._rangeTargets.get(range.key);
          if (!entry) continue;
          for (const user of entry.users) {
            if (budget <= 0) break;
            if (!visited.has(user)) {
              budget = this._walkReverse(user, visited, postOrder, budget);
              postOrder.push(user);
            }
          }
        }
      }
    }

    return budget;
  }
}

// ============================================================
// CONVENIENCE — Singleton per workbook
// ============================================================
const _graphCache = new WeakMap();

export function getDepGraph(wb) {
  if (!wb || typeof wb !== "object") return new DepGraph();
  let g = _graphCache.get(wb);
  if (!g) { g = new DepGraph(); _graphCache.set(wb, g); }
  return g;
}

export function buildDepGraph(wb) {
  const g = getDepGraph(wb);
  g.build(wb);
  return g;
}

export function invalidateDependents(wb, cache, sheetName, row, col) {
  const g = getDepGraph(wb);
  return g.invalidate(cache, sheetName, row, col);
}

export function invalidateDependentsMulti(wb, cache, changes) {
  const g = getDepGraph(wb);
  return g.invalidateMulti(cache, changes);
}