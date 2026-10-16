// ============================================================
// PenAutoWeb Sheet IDE — History / persistence (v3.20.4 · P3)
// ------------------------------------------------------------
// Tách từ sheet.js: UNDO/REDO + UNDO HISTORY PANEL + SAVE/REVERT.
// Phụ thuộc sheet.core.js + sheet.render.js + sheet.io.js.
// Gọi ngược feature (formula-tip/edit) qua sheet.hooks.js (H.*?.()).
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
  MAX_UNDO,
  clone,
  ensureAllSizes,
  esc,
  invalidateFormulaCache,
  setStatus,
  state
} from "./sheet.core.js";
import { render } from "./sheet.render.js";
import {
  send
} from "./sheet.io.js";
import { H } from "./sheet.hooks.js";

// ============================================================
// UNDO / REDO + UNDO HISTORY PANEL
// ============================================================
function snapshot(label = "") {
    return {
        workbook: clone(state.workbook),
        selection: clone(state.selection),
        label,
        ts: Date.now()
    };
}
function pushHistory(label = "") {
    let totalCells = 0;
    for (const s of state.workbook.sheets) totalCells += Object.keys(s.cells || {}).length;
    const limit = totalCells > 25000
        ? Math.max(10, Math.floor(50000 / totalCells) * 5)
        : MAX_UNDO;
    state.history.past.push(snapshot(label));
    if (state.history.past.length > limit) state.history.past.shift();
    state.history.future.length = 0;
    updateUndoButtons();
    renderUndoPanel();
}
function undo() {
    if (!state.history.past.length) return;
    state.history.future.push(snapshot());
    const prev = state.history.past.pop();
    state.workbook = prev.workbook;
    state.selection.anchor = { ...prev.selection.anchor };
    state.selection.focus = { ...prev.selection.focus };
    state.selection.extraRanges = Array.isArray(prev.selection.extraRanges) ? prev.selection.extraRanges.map(r => ({ ...r })) : [];
    state.selection.selecting = false;
    state.selection.headerDrag = null;
    state.cutRange = null;
    state.copyRange = null;
    state.moving = null;
    state.drawing = null;
    document.body.style.cursor = "";
    state.editing = null;
    H.hideFormulaTip?.();
    H.clearFxRefs?.();
    invalidateFormulaCache();
    ensureAllSizes();
    markDirty();
    render();
    notify.toast("info", "Hoàn tác", prev.label || null, { id: "sheet-undo", duration: 2000 });
    updateUndoButtons();
    renderUndoPanel();
}
function redo() {
    if (!state.history.future.length) return;
    state.history.past.push(snapshot());
    const next = state.history.future.pop();
    state.workbook = next.workbook;
    state.selection.anchor = { ...next.selection.anchor };
    state.selection.focus = { ...next.selection.focus };
    state.selection.extraRanges = Array.isArray(next.selection.extraRanges) ? next.selection.extraRanges.map(r => ({ ...r })) : [];
    state.selection.selecting = false;
    state.selection.headerDrag = null;
    state.drawing = null;
    document.body.style.cursor = "";
    state.editing = null;
    H.hideFormulaTip?.();
    H.clearFxRefs?.();
    invalidateFormulaCache();
    ensureAllSizes();
    markDirty();
    render();
    notify.toast("info", "Làm lại", null, { id: "sheet-redo", duration: 2000 });
    updateUndoButtons();
    renderUndoPanel();
}
function updateUndoButtons() {
    const u = $("btnUndo"), r = $("btnRedo");
    if (u) {
        u.disabled = state.history.past.length === 0;
        const last = state.history.past[state.history.past.length - 1];
        u.title = u.disabled ? "Hoàn tác (Ctrl+Z)" : "Hoàn tác: " + (last?.label || "thao tác");
    }
    if (r) {
        r.disabled = state.history.future.length === 0;
        const last = state.history.future[state.history.future.length - 1];
        r.title = r.disabled ? "Làm lại (Ctrl+Y)" : "Làm lại: " + (last?.label || "thao tác");
    }
}
function renderUndoPanel() {
    const body = $("undoPanelBody");
    if (!body) return;
    const panel = $("undoPanel");
    if (!panel || panel.hidden) return;
    const items = state.history.past;
    if (!items.length) {
        body.innerHTML = `<div class="up-empty">Chưa có thao tác nào</div>`;
        return;
    }
    body.innerHTML = items.slice().reverse().map((item, i) => {
        const ts = new Date(item.ts).toTimeString().slice(0, 8);
        const idx = items.length - i;
        return `<div class="up-item">
            <span class="up-idx">#${idx}</span>
            <span class="up-label">${esc(item.label || "Thao tác")}</span>
            <span class="up-time">${ts}</span>
        </div>`;
    }).join("");
}
function toggleUndoPanel() {
    const panel = $("undoPanel");
    if (!panel) return;
    panel.hidden = !panel.hidden;
    if (!panel.hidden) renderUndoPanel();
}




// ============================================================
// SAVE / REVERT
// ============================================================
function markDirty() {
    if (!state.dirty) {
        state.dirty = true;
        setStatus("warn", "Có thay đổi chưa lưu");
    }
}
$("btnSave").onclick = saveToDesigner;
$("btnRevert").onclick = () => {
    if (state.dirty && !confirm("Bỏ mọi thay đổi chưa lưu?")) return;
    if (state.originalWorkbook) {
        pushHistory("Khôi phục bản đầu");
        state.workbook = clone(state.originalWorkbook);
        ensureAllSizes();
        state.dirty = false;
        state.editing = null;
        state.selection.anchor = { r: 0, c: 0 };
        state.selection.focus = { r: 0, c: 0 };
        invalidateFormulaCache();
        render();
        setStatus("ok", "Đã khôi phục");
        notify.toast("ok", "Đã khôi phục", "Về bản đầu phiên", { id: "sheet-revert", duration: 2500 });
    }
};
async function saveToDesigner() {
    if (!state.scenarioId || !state.blockId) {
        notify.toast("error", "Thiếu scenario/block id", null, { id: "sheet-save" });
        return;
    }
    if (state.editing) H.commitEdit?.();
    setStatus("busy", "Đang lưu...");
    const wb = clone(state.workbook);
    wb.sheets = (wb.sheets || []).filter(s => !s.isDoc);
    if (!wb.sheets.some(s => s.name === wb.activeSheet)) {
        wb.activeSheet = wb.sheets[0]?.name || "Sheet1";
    }
    const r = await send({
        type: MSG.SHEET_UPDATE,
        scenarioId: state.scenarioId,
        blockId: state.blockId,
        workbook: wb
    });
    if (r.ok) {
        state.dirty = false;
        state.originalWorkbook = clone(state.workbook);
        setStatus("ok", "Đã cập nhật");
        notify.toast("ok", "Đã cập nhật vào kịch bản", state.blockId, { id: "sheet-save", duration: 2500 });
    } else {
        setStatus("err", "Lỗi lưu");
        notify.toast("error", "Lưu thất bại", r.error, {
            id: "sheet-save",
            duration: 8000,
            actions: [
                { label: "Thử lại", variant: "primary", onClick: () => saveToDesigner() }
            ]
        });
    }
}




// ============================================================
// EXPORTS
// ============================================================
export {
  snapshot,
  pushHistory,
  undo,
  redo,
  updateUndoButtons,
  renderUndoPanel,
  toggleUndoPanel,
  markDirty,
  saveToDesigner
};
