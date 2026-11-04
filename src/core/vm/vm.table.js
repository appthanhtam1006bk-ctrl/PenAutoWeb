// ============================================================
// PenAutoWeb — VM Table step (⭐ v3.103.0 tách từ vm.js)
//   _runTableStep + read/write binding (mode cell/range/named
//   range/lookup/append…). Lớp: VMControl ← VMTable ← VM.
//   Behavior-preserving: thân method copy nguyên từ vm.js.
// ============================================================

import { evaluate } from "../expression/evaluator.js";
import { RpaError, ErrCode } from "../exception/errors.js";
import { buildScopeValue, normalizeWorkbook, findSheet } from "../table/workbook.js";
import { parseAddr, parseRange, numToCol } from "../table/addr.js";
import { setCellAt } from "../table/sparse.js";
import {
  lookupSheet, lookupCell, lookupRow, lookupCol, lookupRange, lookupDataRows
} from "../table/lookup.js";
import { VMControl } from "./vm.control.js";
import {
  ensureWrapped, _getStepMeta, makeRowCtx, compareValues, getSortKey,
  splitAddrs, coerceForCell, normalizeWritePayload, makeEmptyWorkbook, findNextRow
} from "./vm.helpers.js";

export class VMTable extends VMControl {
  // ============================================================
  // TABLE STEP
  // ============================================================
  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
  _runTableStep(step, scope, ev) {
    const advanced = step.advanced || {};
    const startTime = Date.now();
    const strictWrite = !!advanced.strictWrite;

    const wbRaw = step.workbook || makeEmptyWorkbook();
    const wb = normalizeWorkbook(JSON.parse(JSON.stringify(wbRaw)));

    if (advanced.snapshotAtStart) {
      this.logger.debug(`[table] Snapshot workbook (${wb.sheets.length} sheets)`);
    }

    const writeBindings = Array.isArray(step.writeBindings) ? step.writeBindings : [];
    const readBindings = Array.isArray(step.readBindings) ? step.readBindings : [];
    const writeErrors = [];

    const handleWriteError = (bind, phase, e) => {
      if (strictWrite) {
        throw new RpaError(ErrCode.DATA,
          `Write binding "${bind.name}" (${phase}) lỗi: ${e.message}`);
      }
      writeErrors.push({ name: bind.name, when: phase, message: e.message });
    };

    for (const bind of writeBindings) {
      if (!bind.enabled) continue;
      if (bind.when !== "before") continue;
      try { this._applyWriteBinding(bind, wb, scope, advanced); }
      catch (e) { handleWriteError(bind, "before", e); }
    }

    let scopeValue = buildScopeValue(wb);
    if (step.as) scope.setClimbing(step.as, scopeValue);

    for (const rb of readBindings) {
      if (!rb.enabled) continue;
      try {
        const value = this._applyReadBinding(rb, scopeValue, scope, wb);
        scope.setClimbing(rb.as, value);
        if (advanced.logReads) {
          const preview = Array.isArray(value)
            ? `${value.length} phần tử`
            : typeof value === "object" && value !== null ? "object"
            : JSON.stringify(value);
          this.logger.debug(`[table] read "${rb.name}" → {{ ${rb.as} }} = ${preview}`);
        }
      } catch (e) {
        this.logger.warn(`[table] read "${rb.name}" lỗi: ${e.message}`);
      }
    }

    for (const bind of writeBindings) {
      if (!bind.enabled) continue;
      if (bind.when !== "after" && bind.when !== "on-success") continue;
      try { this._applyWriteBinding(bind, wb, scope, advanced); }
      catch (e) { handleWriteError(bind, bind.when, e); }
    }

    scopeValue = buildScopeValue(wb);
    if (step.as) scope.setClimbing(step.as, scopeValue);

    if (writeErrors.length > 0 && !strictWrite) {
      const summary = writeErrors.map(x => `"${x.name}" (${x.when}): ${x.message}`).join(" | ");
      this.logger.warn(`[table] ${writeErrors.length} write binding lỗi (đã skip): ${summary}`);
    }

    const hasWrite = writeBindings.some(b => b.enabled && !b.dryRun && !advanced.dryRunAll);
    if (hasWrite) {
      const newWb = JSON.parse(JSON.stringify(wb));
      const successWrites = writeBindings.filter(b =>
        b.enabled && !b.dryRun && !advanced.dryRunAll
      ).length;

      const scenarioId = scope.get("$scenario") || null;
      // ⭐ v3.18.0 — dùng WeakMap thay vì step.__stepIndex
      const meta = _getStepMeta(step);
      const blockId = step.__blockId || null;
      const cellCount = newWb.sheets.reduce((n, s) => n + Object.keys(s.cells || {}).length, 0);

      this.logger.info(
        `[DEBUG:TABLE] VM emit workbook-changed — ` +
        `flowId=${this.flowId}, scenarioId=${scenarioId}, blockId=${blockId}, ` +
        `sheets=${newWb.sheets.length}, cells=${cellCount}, ` +
        `writes=${successWrites}, writeErrors=${writeErrors.length}`
      );

      if (!scenarioId) {
        this.logger.warn(`[DEBUG:TABLE] VM emit — scenarioId NULL.`);
      }
      if (!blockId) {
        this.logger.warn(`[DEBUG:TABLE] VM emit — blockId NULL.`);
      }

      this.onEvent({
        type: "table.workbook-changed",
        flowId: this.flowId,
        scenarioId, blockId,
        stepIndex: meta ? meta.index : undefined,
        workbook: newWb,
        sheetCount: newWb.sheets.length,
        writes: successWrites,
        writeErrors: writeErrors.length,
        ts: Date.now()
      });
    }

    const elapsed = Date.now() - startTime;
    const totalCells = wb.sheets.reduce((n, s) => n + Object.keys(s.cells || {}).length, 0);
    this.logger.info(
      `[table] ${wb.sheets.length} sheet · ${totalCells} ô · ` +
      `${readBindings.filter(r => r.enabled).length}R/` +
      `${writeBindings.filter(w => w.enabled).length}W · ${elapsed}ms`
    );

    return scopeValue;
  }

  _applyReadBinding(rb, scopeValue, scope, wb) {
    let data;
    switch (rb.mode) {
      case "cell": {
        if (!rb.addr) throw new Error("Thiếu addr");
        const addrs = splitAddrs(rb.addr);
        if (addrs.length === 0) throw new Error("Không có addr hợp lệ");
        if (addrs.length === 1) {
          data = lookupCell(scopeValue, `${rb.sheet}!${addrs[0]}`);
        } else {
          data = addrs.map(a => {
            try { return lookupCell(scopeValue, `${rb.sheet}!${a}`); }
            catch { return null; }
          });
        }
        break;
      }
      case "row":   data = lookupRow(scopeValue, `${rb.sheet}!${rb.addr}`); break;
      case "col":   data = lookupCol(scopeValue, `${rb.sheet}!${rb.addr}`); break;
      case "range": data = lookupRange(scopeValue, `${rb.sheet}!${rb.range}`); break;
      case "dataRows": data = lookupDataRows(scopeValue, rb.sheet); break;
      case "all": {
        const sheet = lookupSheet(scopeValue, rb.sheet);
        if (!sheet) { data = []; break; }
        const maxRow = Math.max(1, sheet.rows || 100);
        const maxCol = Math.max(1, sheet.cols || 26);
        const lastCol = numToCol(maxCol - 1);
        try {
          data = lookupRange(scopeValue, `${rb.sheet}!A1:${lastCol}${maxRow}`);
        } catch (e) { data = []; }
        break;
      }
      default: throw new Error("Mode không hỗ trợ: " + rb.mode);
    }

    if (rb.filter && Array.isArray(data) && data.length) {
      const filterExpr = ensureWrapped(rb.filter.trim());
      if (filterExpr) {
        const beforeCount = data.length;
        data = data.filter(row => {
          try {
            const ctx = makeRowCtx(this, scope, row, wb);
            return !!evaluate(filterExpr, ctx);
          } catch (e) {
            this.logger.warn(`[table] filter error: ${e.message}`);
            return true;
          }
        });
        if (beforeCount !== data.length) {
          this.logger.debug(`[table] filter: ${beforeCount} → ${data.length}`);
        }
      }
    }

    if (rb.sortBy && Array.isArray(data) && data.length) {
      data = [...data].sort((a, b) => {
        const av = getSortKey(a, rb.sortBy);
        const bv = getSortKey(b, rb.sortBy);
        const cmp = compareValues(av, bv);
        return rb.sortDir === "desc" ? -cmp : cmp;
      });
    }

    if (rb.limit > 0 && Array.isArray(data)) data = data.slice(0, rb.limit);

    if (Array.isArray(rb.columns) && rb.columns.length && Array.isArray(data) && data.length) {
      const isObjectRows = data[0] && typeof data[0] === "object" && !Array.isArray(data[0]);
      if (isObjectRows) {
        data = data.map(row => {
          const picked = {};
          for (const col of rb.columns) picked[col] = row[col];
          return picked;
        });
      }
    }

    if (data == null || (Array.isArray(data) && data.length === 0)) {
      if (rb.defaultValue !== null && rb.defaultValue !== undefined) return rb.defaultValue;
    }
    return data;
  }

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
  _applyWriteBinding(bind, wb, scope, advanced) {
    const sheet = findSheet(wb, bind.sheet);
    if (!sheet) throw new Error(`Không tìm thấy sheet "${bind.sheet}"`);

    let data;
    try {
      data = evaluate(bind.data, this.ctx(scope));
      if (typeof data === "string") {
        const trimmed = data.trim();
        if ((trimmed.startsWith("[") && trimmed.endsWith("]")) ||
            (trimmed.startsWith("{") && trimmed.endsWith("}"))) {
          try {
            const parsed = JSON.parse(trimmed);
            data = parsed;
          } catch { data = coerceForCell(data); }
        } else {
          data = coerceForCell(data);
        }
      }
    } catch (e) {
      throw new Error(`eval data lỗi: ${e.message}`, { cause: e });
    }

    const isDryRun = bind.dryRun || advanced.dryRunAll;
    if (isDryRun) {
      const preview = typeof data === "object"
        ? JSON.stringify(data).slice(0, 120)
        : String(data).slice(0, 120);
      this.logger.info(`[table] DRY ${bind.name} → ${bind.sheet} (${bind.mode}): ${preview}`);
      return;
    }

    switch (bind.mode) {
      case "setCell": {
        const norm = normalizeWritePayload(data);

        if (norm.kind === "object") {
          const entries = Object.entries(norm.value);
          if (!entries.length) throw new Error("Object rỗng — không có ô nào để ghi");
          let written = 0;
          const errors = [];
          let maxRow = sheet.rows - 1, maxCol = sheet.cols - 1;
          for (const [addr, val] of entries) {
            try {
              const p = parseAddr(addr);
              if (!p) { errors.push(`${addr} (addr sai)`); continue; }
              setCellAt(sheet.cells, p.row, p.col, coerceForCell(val));
              if (p.row > maxRow) maxRow = p.row;
              if (p.col > maxCol) maxCol = p.col;
              written++;
            } catch (e) { errors.push(`${addr} (${e.message})`); }
          }
          if (maxRow >= sheet.rows) sheet.rows = maxRow + 1;
          if (maxCol >= sheet.cols) sheet.cols = maxCol + 1;
          if (errors.length) {
            this.logger.warn(`[table] write "${bind.name}": ghi ${written}/${entries.length} ô — lỗi: ${errors.slice(0, 3).join(", ")}`);
          }
          return;
        }

        if (norm.kind === "cellExpr") {
          const p = parseAddr(norm.addr);
          if (!p) throw new Error(`addr không hợp lệ trong data: ${norm.addr}`);
          setCellAt(sheet.cells, p.row, p.col, coerceForCell(norm.value));
          return;
        }

        if (norm.kind === "rangeExpr") {
          let grid = norm.value;
          if (typeof grid === "string") {
            try { grid = JSON.parse(grid); } catch { /* ignore */ }
          }
          if (!Array.isArray(grid) || !Array.isArray(grid[0])) {
            throw new Error(`range expr value không phải array 2D: ${norm.range}`);
          }
          const p = parseRange(norm.range);
          let maxRow = p.r1;
          grid.forEach((row, ri) => {
            row.forEach((v, ci) => setCellAt(sheet.cells, p.r1 + ri, p.c1 + ci, coerceForCell(v)));
            if (p.r1 + ri > maxRow) maxRow = p.r1 + ri;
          });
          if (maxRow >= sheet.rows) sheet.rows = maxRow + 1;
          return;
        }

        if (!bind.addr) {
          throw new Error(
            'Thiếu addr. Điền "Địa chỉ ô" hoặc dùng data dạng:\n' +
            '  · "A1 = 100"\n' +
            '  · {"A1": 100, "B1": 200}'
          );
        }
        const p = parseAddr(bind.addr);
        setCellAt(sheet.cells, p.row, p.col, coerceForCell(norm.value));
        break;
      }

      case "appendRow": {
        const arr = Array.isArray(data) ? data : [data];
        const nextRow = findNextRow(sheet);
        arr.forEach((v, i) => setCellAt(sheet.cells, nextRow, i, coerceForCell(v)));
        if (nextRow >= sheet.rows) sheet.rows = nextRow + 1;
        break;
      }

      case "writeRange": {
        let grid = data;
        if (typeof grid === "string") {
          try { grid = JSON.parse(grid.trim()); } catch { /* ignore */ }
        }
        const norm = normalizeWritePayload(grid);
        if (norm.kind === "rangeExpr") {
          if (typeof norm.value === "string") {
            try { norm.value = JSON.parse(norm.value); } catch {}
          }
          grid = norm.value;
          if (!bind.range) bind.range = norm.range;
        }
        if (!Array.isArray(grid) || !grid.length || !Array.isArray(grid[0])) {
          throw new Error('data phải là array 2D');
        }
        if (!bind.range) throw new Error("Thiếu range");
        const p = parseRange(bind.range);
        let maxRow = p.r1;
        grid.forEach((row, ri) => {
          row.forEach((v, ci) => setCellAt(sheet.cells, p.r1 + ri, p.c1 + ci, coerceForCell(v)));
          if (p.r1 + ri > maxRow) maxRow = p.r1 + ri;
        });
        if (maxRow >= sheet.rows) sheet.rows = maxRow + 1;
        break;
      }

      default:
        throw new Error("Mode không hỗ trợ: " + bind.mode);
    }
  }
}
