// ============================================================
// PenAutoWeb Sheet IDE — Keyboard shortcuts (v3.20.6 · P5)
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
  SHEET_READY_TEXT,
  clamp,
  setStatus,
  snapVisibleCol,
  snapVisibleRow,
  state
} from "./sheet.core.js";
import {
  clearExtras,
  refreshSelection,
  render,
  scrollIntoView
} from "./sheet.render.js";
import {
  reloadFromScenario
} from "./sheet.io.js";
import {
  redo,
  saveToDesigner,
  undo
} from "./sheet.history.js";
import {
  beginEdit,
  renderFormulaBar
} from "./sheet.edit.js";
import {
  clearSelectedCells,
  doCut
} from "./sheet.clipboard.js";
import {
  openBorderDialog,
  stopDrawBorder
} from "./sheet.borders.js";
import {
  switchSheet
} from "./sheet.layout.js";
import {
  openFindReplace,
  openNamedRangeDialog,
  toggleFormatBool
} from "./sheet.datatools.js";
import {
  clearTrace,
  mergeSelection,
  openCommentDialog,
  openConditionalFormatDialog,
  openValidationDialog,
  unmergeAtCursor
} from "./sheet.cells.js";
import {
  doFlashFill,
  fillSelectionFromLeft,
  fillSelectionFromTop,
  getUsedMax,
  jumpToEdge,
  openInsertFunctionDialog
} from "./sheet.interaction.js";

// ============================================================
// KEYBOARD
// ============================================================
document.addEventListener("keydown", (e) => {
    if (state.editing) return;
    if (document.activeElement?.matches("input, textarea, select")) return;
    if (!$("sizeDialog").hidden || !$("renameDialog").hidden || !$("sortDialog").hidden ||
        !$("findReplaceDialog").hidden || !$("infoDialog").hidden) return;
    if ($("borderDialog") && !$("borderDialog").hidden) return;
    if ($("removeDupesDialog") && !$("removeDupesDialog").hidden) return;
    if ($("textToColsDialog") && !$("textToColsDialog").hidden) return;
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const { focus } = state.selection;
    const shift = e.shiftKey;
    const ctrl = e.ctrlKey || e.metaKey;
    // ⭐ Excel End mode: chỉ End / phím mũi tên (KHÔNG Ctrl) giữ chế độ;
    // mọi phím khác hoặc tổ hợp Ctrl (Ctrl+Arrow / Ctrl+End…) đều tắt chế độ.
    if (state.endMode && (ctrl || (e.key !== "End" && !e.key.startsWith("Arrow")))) {
        state.endMode = false;
        setStatus("ok", SHEET_READY_TEXT);
    }
    if (ctrl) {
        const k = e.key.toLowerCase();
        if (k === "s") { e.preventDefault(); saveToDesigner(); return; }
        if (k === "z" && !shift) { e.preventDefault(); undo(); return; }
        if (k === "y" || (k === "z" && shift)) { e.preventDefault(); redo(); return; }
        if (k === "b" && !shift) { e.preventDefault(); toggleFormatBool("bold"); return; }
        if (k === "i") { e.preventDefault(); toggleFormatBool("italic"); return; }
        if (k === "u") { e.preventDefault(); toggleFormatBool("underline"); return; }
        if (k === "f") { e.preventDefault(); if (!s.isDoc) openFindReplace(); return; }
        if (k === "x") { e.preventDefault(); if (!s.isDoc) doCut(); return; }
        if (k === "m" && shift) { e.preventDefault(); if (!s.isDoc) mergeSelection(); return; }
        if (k === "m" && !shift) { e.preventDefault(); if (!s.isDoc) unmergeAtCursor(); return; }
        if (k === "k" && shift) { e.preventDefault(); if (!s.isDoc) openCommentDialog(); return; }
        if (k === "l" && shift) { e.preventDefault(); if (!s.isDoc) openValidationDialog(); return; }
        if (k === "q" && shift) { e.preventDefault(); if (!s.isDoc) openConditionalFormatDialog(); return; }
        if (k === "o" && shift) { e.preventDefault(); if (!s.isDoc) openNamedRangeDialog(); return; }
        if (k === "b" && shift) { e.preventDefault(); if (!s.isDoc) openBorderDialog(); return; }
        if (k === "l" && !shift) { e.preventDefault(); $("btnFilter")?.click(); return; }
        if (k === "r" && shift) { e.preventDefault(); reloadFromScenario(); return; }
        // ⭐ Excel: Ctrl+D Fill Down · Ctrl+R Fill Right
        if (k === "d" && !shift) { e.preventDefault(); if (!s.isDoc) fillSelectionFromTop(); return; }
        if (k === "r" && !shift) { e.preventDefault(); if (!s.isDoc) fillSelectionFromLeft(); return; }
        if (k === "a") {
            e.preventDefault();
            clearExtras();
            state.selection.anchor = { r: 0, c: 0 };
            state.selection.focus = { r: s.rows - 1, c: s.cols - 1 };
            refreshSelection();
            return;
        }
        if (e.key === "PageUp")   { e.preventDefault(); navigateSheet(-1); return; }
        if (e.key === "PageDown") { e.preventDefault(); navigateSheet(1); return; }
        if (e.key === "Home") {
            e.preventDefault();
            clearExtras();
            state.selection.anchor = { r: 0, c: 0 };
            state.selection.focus = { r: 0, c: 0 };
            refreshSelection();
            scrollIntoView(0, 0);
            return;
        }
        if (e.key === "End") {
            // ⭐ Excel: Ctrl+End → ô cuối vùng đã dùng (không phải cuối sheet)
            e.preventDefault();
            clearExtras();
            const um = getUsedMax(s);
            const eR = um.r, eC = um.c;
            state.selection.anchor = { r: eR, c: eC };
            state.selection.focus = { r: eR, c: eC };
            refreshSelection();
            scrollIntoView(eR, eC);
            return;
        }
        // ⭐ Excel: Ctrl+Space chọn cột, Ctrl+Shift+Space mở rộng
        if (e.key === " " || k === " ") {
            e.preventDefault();
            clearExtras();
            state.selection.anchor = { r: 0, c: focus.c };
            state.selection.focus = { r: s.rows - 1, c: focus.c };
            refreshSelection();
            return;
        }
        // ⭐ Excel: Ctrl+Arrow nhảy biên vùng dữ liệu, Ctrl+Shift+Arrow mở rộng vùng chọn
        if (e.key.startsWith("Arrow")) {
            e.preventDefault();
            const d = e.key === "ArrowUp" ? [-1, 0] : e.key === "ArrowDown" ? [1, 0]
                : e.key === "ArrowLeft" ? [0, -1] : [0, 1];
            const np = jumpToEdge(s, focus.r, focus.c, d[0], d[1]);
            np.r = snapVisibleRow(s, np.r);
            np.c = snapVisibleCol(s, np.c);
            if (shift) state.selection.focus = np;
            else { clearExtras(); state.selection.anchor = { ...np }; state.selection.focus = { ...np }; }
            refreshSelection();
            scrollIntoView(np.r, np.c);
            return;
        }
        if (k === "e" && !shift) { e.preventDefault(); if (!s.isDoc) doFlashFill(); return; }
        if (k === "g") {
            e.preventDefault();
            const addr = prompt("Nhập địa chỉ ô (VD: B5, AA10):", makeAddr(focus.r, focus.c));
            if (!addr) return;
            try {
                const p = parseAddr(addr);
                state.selection.anchor = { r: p.row, c: p.col };
                state.selection.focus = { r: p.row, c: p.col };
                refreshSelection();
                scrollIntoView(p.row, p.col);
                notify.toast("info", `Đã nhảy tới ${addr}`, null, { id: "sheet-goto", duration: 1500 });
            } catch {
                notify.toast("warn", "Địa chỉ không hợp lệ", addr, { id: "sheet-goto" });
            }
            return;
        }
        return;
    }
    const move = (dr, dc) => {
        // ⭐ Excel: phím mũi tên nhảy qua hàng/cột ẩn
        let nr = focus.r, nc = focus.c;
        for (let guard = 0; guard < Math.max(s.rows, s.cols) + 1; guard++) {
            const tr = clamp(nr + dr, 0, s.rows - 1);
            const tc = clamp(nc + dc, 0, s.cols - 1);
            if (tr === nr && tc === nc) break;
            nr = tr; nc = tc;
            if ((dr === 0 || !isRowHidden(s, nr)) && (dc === 0 || !isColHidden(s, nc))) break;
        }
        state.selection.focus = { r: nr, c: nc };
        if (!shift) { clearExtras(); state.selection.anchor = { r: nr, c: nc }; }
        refreshSelection();
        scrollIntoView(nr, nc);
    };
    // ⭐ Excel End mode: End + phím mũi tên → nhảy tới biên khối dữ liệu.
    const arrowMove = (dr, dc) => {
        if (state.endMode) {
            state.endMode = false;
            setStatus("ok", SHEET_READY_TEXT);
            const np = jumpToEdge(s, focus.r, focus.c, dr, dc);
            const nr = snapVisibleRow(s, np.r), nc = snapVisibleCol(s, np.c);
            if (shift) state.selection.focus = { r: nr, c: nc };
            else { clearExtras(); state.selection.anchor = { r: nr, c: nc }; state.selection.focus = { r: nr, c: nc }; }
            refreshSelection();
            scrollIntoView(nr, nc);
            return;
        }
        move(dr, dc);
    };
    switch (e.key) {
        case "ArrowUp": e.preventDefault(); arrowMove(-1, 0); return;
        case "ArrowDown": e.preventDefault(); arrowMove(1, 0); return;
        case "ArrowLeft": e.preventDefault(); arrowMove(0, -1); return;
        case "ArrowRight": e.preventDefault(); arrowMove(0, 1); return;
        case " ": {
            // ⭐ Excel: Shift+Space chọn cả hàng
            if (shift && !ctrl) {
                e.preventDefault();
                clearExtras();
                state.selection.anchor = { r: focus.r, c: 0 };
                state.selection.focus = { r: focus.r, c: s.cols - 1 };
                refreshSelection();
                return;
            }
            break;
        }
        case "Tab": e.preventDefault(); move(0, shift ? -1 : 1); return;
        case "Enter": e.preventDefault(); move(shift ? -1 : 1, 0); return;
        case "Home":
            e.preventDefault();
            state.selection.focus = { r: focus.r, c: 0 };
            if (!shift) state.selection.anchor = { ...state.selection.focus };
            refreshSelection();
            return;
        case "End":
            e.preventDefault();
            if (shift) {
                // Shift+End: mở rộng tới biên phải của khối dữ liệu (giống End + →)
                const np = jumpToEdge(s, focus.r, focus.c, 0, 1);
                const nc = snapVisibleCol(s, np.c);
                state.selection.focus = { r: focus.r, c: nc };
                refreshSelection();
                scrollIntoView(focus.r, nc);
                return;
            }
            // ⭐ Excel: End bật/tắt chế độ End — nhấn phím mũi tên để nhảy tới biên dữ liệu.
            state.endMode = !state.endMode;
            setStatus(state.endMode ? "info" : "ok",
                state.endMode ? "End — nhấn phím mũi tên để nhảy tới biên dữ liệu" : SHEET_READY_TEXT);
            return;
        case "PageUp": e.preventDefault(); move(-20, 0); return;
        case "PageDown": e.preventDefault(); move(20, 0); return;
        case "Delete":
        case "Backspace":
            e.preventDefault();
            if (!s.isDoc) clearSelectedCells();
            return;
        case "F2":
            e.preventDefault();
            if (!s.isDoc) beginEdit(focus.r, focus.c);
            return;
        case "F3":
            if (shift) { e.preventDefault(); if (!s.isDoc) openInsertFunctionDialog(); return; }
            break;
        case "Escape":
            e.preventDefault();
            if (state.drawing) stopDrawBorder();
            if (state.paintFormat) { state.paintFormat = null; document.body.style.cursor = ""; refreshSelection(); }
            if (state.trace) clearTrace();
            if ((state.selection.extraRanges || []).length || state.copyRange || state.cutRange) {
                clearExtras();
                state.copyRange = null;
                state.cutRange = null;
                refreshSelection();
                render();
            } else {
                renderFormulaBar();
            }
            return;
    }
    if (e.key.length === 1 && !ctrl && !e.altKey) {
        e.preventDefault();
        if (s.isDoc) return;
        beginEdit(focus.r, focus.c, e.key);
        return;
    }
});
function navigateSheet(dir) {
    const sheets = state.workbook.sheets;
    const idx = sheets.findIndex(s => s.name === state.workbook.activeSheet);
    if (idx < 0) return;
    const newIdx = clamp(idx + dir, 0, sheets.length - 1);
    if (newIdx === idx) return;
    switchSheet(sheets[newIdx].name);
}






// ============================================================
// EXPORTS
// ============================================================
export {
  navigateSheet
};
