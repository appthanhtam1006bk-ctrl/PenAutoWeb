// ============================================================
// PenAutoWeb Sheet IDE — Status bar (v3.20.6 · P5)
// ============================================================

import {
    createWorkbook, normalizeWorkbook, findSheet, getActiveSheet,
    getDataSheets, addSheet, removeSheet, renameSheet,
    setActiveSheet, checkSoftCaps,
    addNamedRange, removeNamedRange, listNamedRanges, resolveNamedRange,
    addMerge, removeMerge, findMergeAt,
    setComment, removeComment, getComment,
    setValidation, removeValidation, getValidation, validateValue,
    addConditionalFormat, removeConditionalFormat, getFormatsForCell,
    BORDER_STYLES, BORDER_EDGES,
    applyBorders, getBorder, borderStyleForCell,
    clearBorder, clearAllBorders,
    hideRows, showRows, hideCols, showCols,
    isRowHidden, isColHidden,
    setFreeze, isRowFrozen, isColFrozen,
    setPrintArea, clearPrintArea,
    getVisibleRowCount, getVisibleColCount
} from "../core/table/workbook.js";
import {
    getCellAt, setCellAt,
    insertRow, insertCol, deleteRow, deleteCol
} from "../core/table/sparse.js";
import { makeAddr, parseAddr, numToCol, colToNum, parseRange } from "../core/table/addr.js";
import { parseClipboard, toTSV, toHTML } from "../core/table/clipboard.js";
import { isFormula, evaluateFormula, FERR, listFunctions } from "../core/table/formula.js";
import { readXLSX, writeXLSX, isXlsxAvailable } from "../core/table/xlsx.js";
import { MSG } from "../shared/constants.js";
import { notify } from "../shared/notify.js";
import {
  $,
  computeCell,
  state,
  warnBanner
} from "./sheet.core.js";
import {
  getSelectionRange
} from "./sheet.render.js";

// ============================================================
// STATUS BAR
// ============================================================
function updateStatusMeta() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    $("sbSize").textContent = `${s.rows}×${s.cols}`;
    $("sbSheets").textContent = `${state.workbook.sheets.length} sheet`;
    $("sbCount").textContent = `${Object.keys(s.cells || {}).length} ô`;
    $("sbRange").textContent = selectionLabel();
}
function selectionLabel() {
    const { anchor, focus } = state.selection;
    const r1 = Math.min(anchor.r, focus.r), r2 = Math.max(anchor.r, focus.r);
    const c1 = Math.min(anchor.c, focus.c), c2 = Math.max(anchor.c, focus.c);
    const a = makeAddr(r1, c1);
    if (r1 === r2 && c1 === c2) return a;
    return `${a}:${makeAddr(r2, c2)}`;
}
function updateSelectionStats() {
    const el = $("sbStats");
    if (!el) return;
    const s = getActiveSheet(state.workbook);
    if (!s) { el.textContent = ""; return; }
    const { r1, r2, c1, c2 } = getSelectionRange();
    const count = (r2 - r1 + 1) * (c2 - c1 + 1);
    if (count < 2) { el.textContent = ""; return; }
    let sum = 0, numCount = 0, min = Infinity, max = -Infinity, filled = 0, textCount = 0;
    for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
            const v = computeCell(s.name, r, c);
            if (v !== "" && v != null) filled++;
            if (typeof v === "string" && v !== "") textCount++;
            const n = typeof v === "number" ? v : Number(v);
            if (Number.isFinite(n) && v !== "" && v != null && typeof v !== "boolean") {
                sum += n; numCount++;
                if (n < min) min = n;
                if (n > max) max = n;
            }
        }
    }
    const parts = [`${count} ô`, `đầy ${filled}`];
    if (textCount > 0) parts.push(`text ${textCount}`);
    if (numCount > 0) {
        parts.push(`Σ ${fmtStat(sum)}`);
        parts.push(`μ ${fmtStat(sum / numCount)}`);
        parts.push(`↓ ${fmtStat(min)}`);
        parts.push(`↑ ${fmtStat(max)}`);
    }
    el.textContent = parts.join("  ·  ");
}
function fmtStat(n) {
    if (!Number.isFinite(n)) return "—";
    if (Number.isInteger(n)) return String(n);
    return n.toFixed(2).replace(/\.?0+$/, "");
}
function showWarnings() {
    const s = getActiveSheet(state.workbook);
    const warns = s ? checkSoftCaps(s) : [];
    if (warns.length) {
        warnBanner.hidden = false;
        warnBanner.textContent = warns.join(" · ") + " — PenAutoWeb vẫn cho phép nhưng có thể treo trình duyệt.";
    } else {
        warnBanner.hidden = true;
    }
}






// ============================================================
// EXPORTS
// ============================================================
export {
  updateStatusMeta,
  selectionLabel,
  updateSelectionStats,
  fmtStat,
  showWarnings
};
