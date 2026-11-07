// ============================================================
// PenAutoWeb Sheet IDE — Layout (resize · insert/delete · hide/unhide · freeze · sheet tabs · rename · size dialog · tab actions) (v3.20.5 · P4)
// ============================================================

import { findSheet, getActiveSheet,
    getDataSheets, addSheet, removeSheet, renameSheet,
    setActiveSheet, getBorder,
    hideRows, showRows, hideCols, showCols, isColHidden,
    setFreeze
} from "../core/table/workbook.js";
import {
    insertRow, insertCol, deleteRow, deleteCol
} from "../core/table/sparse.js";
import { makeAddr, parseAddr, numToCol } from "../core/table/addr.js";
import { notify } from "../shared/notify.js";
import {
  $,
  MAX_COL_W,
  MAX_ROW_H,
  MIN_COL_W,
  MIN_ROW_H,
  applyNumberFormat,
  clamp,
  clone,
  colHeadScroll,
  computeCell,
  esc,
  fbValue,
  getColWidth,
  getFormat,
  getRowHeight,
  gridScroll,
  invalidateFormulaCache,
  isRowVisible,
  rowHeadScroll,
  state,
  tabListEl
} from "./sheet.core.js";
import {
  getSelectionRange,
  render
} from "./sheet.render.js";
import {
  markDirty,
  pushHistory
} from "./sheet.history.js";
import { syncProtectUI } from "./sheet.protect.js";
import { H } from "./sheet.hooks.js";
import {
  commitEdit,
  isFormulaLike
} from "./sheet.edit.js";
import {
  clearGroup,
  extendGroupTo,
  isGrouped,
  toggleGroup
} from "./sheet.groups.js";

// ============================================================
// RESIZE (col/row)
// ============================================================
let _resize = null;
let _measureCtx = null;

/** Font CSS để đo text theo đúng định dạng ô (phông/cỡ/đậm/nghiêng). */
function autofitFont(fmt) {
    const style = fmt?.italic ? "italic " : "";
    const weight = fmt?.bold ? "700 " : "";
    const size = Number.isFinite(fmt?.size) ? fmt.size : 11;
    const raw = fmt?.font ? String(fmt.font) : "Calibri";
    const face = raw.replace(/[^A-Za-z0-9 .-]/g, "").slice(0, 60).trim() || "Calibri";
    return `${style}${weight}${size}pt '${face}', Calibri, 'Segoe UI', sans-serif`;
}

function measureTextWidth(text, fmt) {
    if (!_measureCtx) {
        const cv = document.createElement("canvas");
        _measureCtx = cv.getContext("2d");
    }
    if (!_measureCtx) return String(text).length * 7.5;
    _measureCtx.font = autofitFont(fmt);
    return _measureCtx.measureText(String(text)).width;
}

function calcAutofitWidth(s, c) {
    let maxW = 40;
    for (let r = 0; r < s.rows; r++) {
        if (!isRowVisible(s, r)) continue;
        const fmt = getFormat(s, r, c);
        const v = applyNumberFormat(computeCell(s.name, r, c), fmt);
        const str = String(v ?? "");
        if (!str) continue;
        maxW = Math.max(maxW, Math.min(400, measureTextWidth(str, fmt) + 14));
    }
    return Math.round(maxW / (state.zoom || 1));
}
function autofitColumn(c) {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    pushHistory(`Auto-fit cột ${numToCol(c)}`);
    s.colWidths[c] = calcAutofitWidth(s, c);
    markDirty();
    render();
}
function autofitSelectionCols() {
    // ⭐ Excel: right-click N cột → auto-fit đồng loạt, 1 entry undo
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const { c1, c2 } = getSelectionRange();
    pushHistory(c1 === c2 ? `Auto-fit cột ${numToCol(c1)}` : `Auto-fit ${c2 - c1 + 1} cột`);
    for (let c = c1; c <= c2; c++) s.colWidths[c] = calcAutofitWidth(s, c);
    markDirty();
    render();
}
function calcAutofitHeight(s, r) {
    let maxH = MIN_ROW_H;
    for (let c = 0; c < s.cols; c++) {
        if (isColHidden(s, c)) continue;
        const fmt = getFormat(s, r, c);
        const v = applyNumberFormat(computeCell(s.name, r, c), fmt);
        const str = String(v ?? "");
        if (!str) continue;
        const colW = Math.max(20, getColWidth(s, c) - 12);
        const textW = measureTextWidth(str, fmt);
        const size = Number.isFinite(fmt?.size) ? fmt.size : 11;
        const lineH = Math.max(18, Math.round((size * 4 / 3) * 1.35));
        const lines = fmt?.wrap ? Math.max(1, Math.ceil(textW / colW)) : 1;
        maxH = Math.max(maxH, Math.min(MAX_ROW_H, lines * lineH + 2));
    }
    return Math.round(maxH / (state.zoom || 1));
}
function autofitRow(r) {
    // ⭐ Excel: dblclick row-resizer → chiều cao vừa nội dung (ước lượng số dòng wrap)
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    pushHistory(`Auto-fit hàng ${r + 1}`);
    s.rowHeights[r] = calcAutofitHeight(s, r);
    markDirty();
    render();
}
function autofitSelectionRows() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const { r1, r2 } = getSelectionRange();
    pushHistory(r1 === r2 ? `Auto-fit hàng ${r1 + 1}` : `Auto-fit ${r2 - r1 + 1} hàng`);
    for (let r = r1; r <= r2; r++) s.rowHeights[r] = calcAutofitHeight(s, r);
    markDirty();
    render();
}
function resizeTargets(type, idx) {
    // ⭐ Excel: kéo 1 resizer khi đang chọn N cột/hàng → resize đồng loạt
    const sel = getSelectionRange();
    if (type === "col" && sel.c2 - sel.c1 >= 1 && idx >= sel.c1 && idx <= sel.c2) {
        const out = [];
        for (let c = sel.c1; c <= sel.c2; c++) out.push(c);
        return out;
    }
    if (type === "row" && sel.r2 - sel.r1 >= 1 && idx >= sel.r1 && idx <= sel.r2) {
        const out = [];
        for (let r = sel.r1; r <= sel.r2; r++) out.push(r);
        return out;
    }
    return [idx];
}
colHeadScroll.addEventListener("mousedown", (e) => {
    const h = e.target.closest(".col-resizer");
    if (!h) return;
    e.preventDefault();
    e.stopPropagation();
    const c = parseInt(h.dataset.col, 10);
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    h.classList.add("dragging");
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    _resize = { type: "col", c, cols: resizeTargets("col", c), startX: e.clientX, startW: getColWidth(s, c), sheet: s };
});
colHeadScroll.addEventListener("dblclick", (e) => {
    const h = e.target.closest(".col-resizer");
    if (!h) return;
    e.preventDefault();
    e.stopPropagation();
    autofitColumn(parseInt(h.dataset.col, 10));
});
rowHeadScroll.addEventListener("mousedown", (e) => {
    const h = e.target.closest(".row-resizer");
    if (!h) return;
    e.preventDefault();
    e.stopPropagation();
    const r = parseInt(h.dataset.row, 10);
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    h.classList.add("dragging");
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
    _resize = { type: "row", r, rows: resizeTargets("row", r), startY: e.clientY, startH: getRowHeight(s, r), sheet: s };
});
rowHeadScroll.addEventListener("dblclick", (e) => {
    const h = e.target.closest(".row-resizer");
    if (!h) return;
    e.preventDefault();
    e.stopPropagation();
    autofitRow(parseInt(h.dataset.row, 10));
});
document.addEventListener("mousemove", (e) => {
    if (!_resize) return;
    const z = state.zoom || 1;
    if (_resize.type === "col") {
        const dx = e.clientX - _resize.startX;
        const w = clamp(_resize.startW + dx, MIN_COL_W * z, MAX_COL_W * z);
        for (const c of (_resize.cols || [_resize.c])) _resize.sheet.colWidths[c] = Math.round(w / z);
        render();
    } else {
        const dy = e.clientY - _resize.startY;
        const h = clamp(_resize.startH + dy, MIN_ROW_H * z, MAX_ROW_H * z);
        for (const r of (_resize.rows || [_resize.r])) _resize.sheet.rowHeights[r] = Math.round(h / z);
        render();
    }
});
document.addEventListener("mouseup", () => {
    if (!_resize) return;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    document.querySelectorAll(".dragging").forEach(el => el.classList.remove("dragging"));
    if (_resize.type === "col") {
        const n = (_resize.cols || [_resize.c]).length;
        pushHistory(n > 1 ? `Rộng ${n} cột → ${_resize.sheet.colWidths[_resize.c]}px` : `Rộng cột ${numToCol(_resize.c)} → ${_resize.sheet.colWidths[_resize.c]}px`);
    } else {
        const n = (_resize.rows || [_resize.r]).length;
        pushHistory(n > 1 ? `Cao ${n} hàng → ${_resize.sheet.rowHeights[_resize.r]}px` : `Cao hàng ${_resize.r + 1} → ${_resize.sheet.rowHeights[_resize.r]}px`);
    }
    markDirty();
    _resize = null;
});





// ============================================================
// SHEET TABS
// ============================================================
function renderSheetTabs() {
    let html = "";
    for (const s of state.workbook.sheets.filter(x => !x.hidden)) {
        const isActive = s.name === state.workbook.activeSheet;
        const color = /^#[0-9a-f]{6}$/i.test(String(s.tabColor || "")) ? s.tabColor : "";
        const grouped = isGrouped(s.name);
        html += `<div class="sheet-tab ${isActive ? "active" : ""} ${grouped ? "grouped" : ""} ${s.isDoc ? "readonly" : ""}"
            data-sheet="${esc(s.name)}" data-tab-color="${color}" title="${esc(s.name)}"${color ? ` style="--tab-color:${color}"` : ""}>
            <span>${esc(s.name)}</span>
        </div>`;
    }
    tabListEl.innerHTML = html;
    tabListEl.querySelectorAll(".sheet-tab").forEach(el => {
        el.addEventListener("click", (e) => {
            const name = el.dataset.sheet;
            if (e.ctrlKey || e.metaKey) {
                toggleGroup(name);
                switchSheet(name);
                renderSheetTabs();
                return;
            }
            if (e.shiftKey) {
                extendGroupTo(name);
                switchSheet(name);
                renderSheetTabs();
                return;
            }
            switchSheet(name);
            clearGroup();
            render();
            return;
        });
        el.addEventListener("dblclick", () => {
            const name = el.dataset.sheet;
            const sheet = findSheet(state.workbook, name);
            if (sheet && sheet.isDoc) {
                notify.toast("warn", "Không đổi tên được", "Sheet hướng dẫn read-only", { id: "sheet-tab-rename" });
                return;
            }
            openRenameDialog(name);
        });
    });
    const active = tabListEl.querySelector(".sheet-tab.active");
    if (active?.scrollIntoView) {
        try { active.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch {}
    }
    updateTabNavButtons();
}
function updateTabNavButtons() {
    const left = $("tabNavLeft"), right = $("tabNavRight");
    const first = $("tabNavFirst"), last = $("tabNavLast");
    if (!left || !right) return;
    const atStart = tabListEl.scrollLeft <= 0;
    const atEnd = tabListEl.scrollLeft + tabListEl.clientWidth >= tabListEl.scrollWidth - 1;
    left.disabled = atStart;
    right.disabled = atEnd;
    if (first) first.disabled = atStart;
    if (last) last.disabled = atEnd;
}
tabListEl.addEventListener("scroll", updateTabNavButtons);
// ⭐ Excel: kéo tab để đổi thứ tự sheet
(function initTabDrag() {
    let drag = null;
    tabListEl.addEventListener("mousedown", (e) => {
        const tab = e.target.closest(".sheet-tab");
        if (!tab || e.target.closest(".close")) return;
        if (e.button !== 0) return;
        // ⭐ v3.104.0 — đang nhập công thức: chặn default để input không blur
        //   (blur sẽ commitEdit và mất chế độ pick chéo sheet).
        if (state.editing && isFormulaLike(state.editing.value)) e.preventDefault();
        drag = { name: tab.dataset.sheet, startX: e.clientX, active: false };
    });
    document.addEventListener("mousemove", (e) => {
        if (!drag) return;
        if (!drag.active && Math.abs(e.clientX - drag.startX) > 6) {
            drag.active = true;
            document.body.style.cursor = "grabbing";
        }
        if (!drag.active) return;
        const over = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".sheet-tab");
        if (!over || over.dataset.sheet === drag.name) return;
        const sheets = state.workbook.sheets;
        const from = sheets.findIndex(x => x.name === drag.name);
        const to = sheets.findIndex(x => x.name === over.dataset.sheet);
        if (from < 0 || to < 0 || from === to) return;
        const [mv] = sheets.splice(from, 1);
        sheets.splice(to, 0, mv);
        markDirty();
        renderSheetTabs();
    });
    document.addEventListener("mouseup", () => {
        if (!drag) return;
        if (drag.active) {
            pushHistory("Đổi thứ tự sheet");
            markDirty();
            render();
            notify.toast("ok", "Đã đổi thứ tự sheet", null, { id: "sheet-tab-drag", duration: 1500 });
        }
        drag = null;
        if (!state.moving && !state.filling && !_resize) document.body.style.cursor = "";
    });
})();
function switchSheet(name) {
    const target = findSheet(state.workbook, name);
    if (!target || target.hidden) return;
    if (name === state.workbook.activeSheet) return;
    // ⭐ v3.104.0 — Excel 2021: đang gõ công thức ("=...") mà bấm tab khác
    //   thì KHÔNG chốt ô; chuyển vùng nhìn để chọn tham chiếu chéo sheet
    //   (Sheet2!A1:B2). commitEdit/cancelEdit sẽ tự quay về sheet gốc.
    const picking = !!(state.editing && isFormulaLike(state.editing.value));
    if (state.editing && !picking) commitEdit();
    setActiveSheet(state.workbook, name);
    state.selection.anchor = { r: 0, c: 0 };
    state.selection.focus = { r: 0, c: 0 };
    if (!picking) state.editing = null;
    state.pick = null;
    gridScroll.scrollTop = 0;
    gridScroll.scrollLeft = 0;
    render();
    if (picking) {
        fbValue.value = String(state.editing?.value ?? "");
        fbValue.focus({ preventScroll: true });
        notify.toast("info", "Chọn tham chiếu chéo sheet",
            `Click/kéo ô trên “${name}” để chèn vào công thức · Enter để chốt`,
            { id: "sheet-xpick", duration: 3500 });
    }
}
$("tabNavLeft").onclick = () => { tabListEl.scrollLeft -= 120; setTimeout(updateTabNavButtons, 100); };
$("tabNavRight").onclick = () => { tabListEl.scrollLeft += 120; setTimeout(updateTabNavButtons, 100); };
$("tabNavFirst").onclick = () => { tabListEl.scrollLeft = 0; setTimeout(updateTabNavButtons, 100); };
$("tabNavLast").onclick = () => { tabListEl.scrollLeft = tabListEl.scrollWidth; setTimeout(updateTabNavButtons, 100); };
$("btnAddSheet").onclick = () => {
    let n = getDataSheets(state.workbook).length + 1;
    let name = "Sheet" + n;
    while (findSheet(state.workbook, name)) { n++; name = "Sheet" + n; }
    pushHistory(`Thêm sheet ${name}`);
    try {
        addSheet(state.workbook, name, 20, 5, false);
        setActiveSheet(state.workbook, name);
        markDirty();
        render();
        notify.toast("ok", "Đã thêm sheet", name, { id: "sheet-tab-add", duration: 2000 });
    } catch (err) {
        notify.toast("error", "Lỗi thêm sheet", err.message, { id: "sheet-tab-add" });
    }
};





// ============================================================
// RENAME DIALOG
// ============================================================
let _renameTarget = null;
function openRenameDialog(oldName) {
    _renameTarget = oldName;
    $("dlgNewName").value = oldName;
    $("renameDialog").hidden = false;
    setTimeout(() => { $("dlgNewName").focus(); $("dlgNewName").select(); }, 0);
}
$("dlgRenameCancel").onclick = () => { $("renameDialog").hidden = true; };
$("dlgRenameApply").onclick = () => {
    const newName = $("dlgNewName").value.trim();
    if (!newName || newName === _renameTarget) { $("renameDialog").hidden = true; return; }
    pushHistory(`Đổi tên ${_renameTarget} → ${newName}`);
    try {
        renameSheet(state.workbook, _renameTarget, newName);
        invalidateFormulaCache();
        markDirty();
        render();
        $("renameDialog").hidden = true;
        notify.toast("ok", "Đã đổi tên", `${_renameTarget} → ${newName}`, { id: "sheet-rename" });
    } catch (err) {
        notify.toast("error", "Đổi tên thất bại", err.message, { id: "sheet-rename" });
    }
};
$("dlgNewName").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("dlgRenameApply").click();
    if (e.key === "Escape") $("dlgRenameCancel").click();
});





// ============================================================
// INSERT / DELETE
// ============================================================
$("btnInsertRowAbove").onclick = () => insertRowAt("above");
$("btnInsertRowBelow").onclick = () => insertRowAt("below");
$("btnDeleteRow").onclick = () => deleteRowAt();
$("btnInsertColLeft").onclick = () => insertColAt("left");
$("btnInsertColRight").onclick = () => insertColAt("right");
$("btnDeleteCol").onclick = () => deleteColAt();

function shiftFormatsRows(s, at, count, isDelete) {
    const old = { ...s.formats };
    s.formats = {};
    for (const [k, v] of Object.entries(old)) {
        const p = parseAddr(k);
        if (!p) continue;
        if (isDelete) {
            if (p.row >= at && p.row < at + count) continue;
            const nr = p.row >= at + count ? p.row - count : p.row;
            s.formats[makeAddr(nr, p.col)] = v;
        } else {
            const nr = p.row >= at ? p.row + count : p.row;
            s.formats[makeAddr(nr, p.col)] = v;
        }
    }
}
function shiftFormatsCols(s, at, count, isDelete) {
    const old = { ...s.formats };
    s.formats = {};
    for (const [k, v] of Object.entries(old)) {
        const p = parseAddr(k);
        if (!p) continue;
        if (isDelete) {
            if (p.col >= at && p.col < at + count) continue;
            const nc = p.col >= at + count ? p.col - count : p.col;
            s.formats[makeAddr(p.row, nc)] = v;
        } else {
            const nc = p.col >= at ? p.col + count : p.col;
            s.formats[makeAddr(p.row, nc)] = v;
        }
    }
}
function insertRowAt(where) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { r1, r2 } = getSelectionRange();
    const at = where === "above" ? r1 : r2 + 1;
    const count = r2 - r1 + 1;
    pushHistory(`Chèn ${count} hàng`);
    s.cells = insertRow(s.cells, at, count);
    H.shiftTables?.(s, "row", at, count);
    H.shiftSparklines?.(s, "row", at, count);
    shiftFormatsRows(s, at, count, false);
    s.hiddenRows = (s.hiddenRows || []).map(r => (r >= at ? r + count : r));
    const oldH = { ...s.rowHeights };
    s.rowHeights = {};
    for (const [k, v] of Object.entries(oldH)) {
        const idx = parseInt(k, 10);
        const ni = idx >= at ? idx + count : idx;
        s.rowHeights[ni] = v;
    }
    s.rows += count;
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", `Chèn ${count} hàng`, where === "above" ? `Trên hàng ${r1 + 1}` : `Dưới hàng ${r2 + 1}`, { id: "sheet-ins-row", duration: 2000 });
}
function deleteRowAt() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { r1, r2 } = getSelectionRange();
    const count = r2 - r1 + 1;
    if (s.rows - count < 1) {
        notify.toast("warn", "Không xóa được", "Phải còn ít nhất 1 hàng", { id: "sheet-del-row" });
        return;
    }
    pushHistory(`Xóa ${count} hàng`);
    s.cells = deleteRow(s.cells, r1, count);
    H.shiftTables?.(s, "row", r1, -count);
    H.shiftSparklines?.(s, "row", r1, -count);
    shiftFormatsRows(s, r1, count, true);
    s.hiddenRows = (s.hiddenRows || []).filter(r => r < r1 || r >= r1 + count).map(r => (r >= r1 + count ? r - count : r));
    const oldH = { ...s.rowHeights };
    s.rowHeights = {};
    for (const [k, v] of Object.entries(oldH)) {
        const idx = parseInt(k, 10);
        if (idx >= r1 && idx < r1 + count) continue;
        const ni = idx >= r1 + count ? idx - count : idx;
        s.rowHeights[ni] = v;
    }
    s.rows -= count;
    state.selection.anchor = { r: Math.min(r1, s.rows - 1), c: state.selection.anchor.c };
    state.selection.focus = { r: Math.min(r1, s.rows - 1), c: state.selection.focus.c };
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", `Xóa ${count} hàng`, null, { id: "sheet-del-row", duration: 2000 });
}
function insertColAt(where) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { c1, c2 } = getSelectionRange();
    const at = where === "left" ? c1 : c2 + 1;
    const count = c2 - c1 + 1;
    pushHistory(`Chèn ${count} cột`);
    s.cells = insertCol(s.cells, at, count);
    H.shiftTables?.(s, "col", at, count);
    H.shiftSparklines?.(s, "col", at, count);
    shiftFormatsCols(s, at, count, false);
    s.hiddenCols = (s.hiddenCols || []).map(c => (c >= at ? c + count : c));
    const oldW = { ...s.colWidths };
    s.colWidths = {};
    for (const [k, v] of Object.entries(oldW)) {
        const idx = parseInt(k, 10);
        const ni = idx >= at ? idx + count : idx;
        s.colWidths[ni] = v;
    }
    s.cols += count;
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", `Chèn ${count} cột`, null, { id: "sheet-ins-col", duration: 2000 });
}
function deleteColAt() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { c1, c2 } = getSelectionRange();
    const count = c2 - c1 + 1;
    if (s.cols - count < 1) {
        notify.toast("warn", "Không xóa được", "Phải còn ít nhất 1 cột", { id: "sheet-del-col" });
        return;
    }
    pushHistory(`Xóa ${count} cột`);
    s.cells = deleteCol(s.cells, c1, count);
    H.shiftTables?.(s, "col", c1, -count);
    H.shiftSparklines?.(s, "col", c1, -count);
    s.hiddenCols = (s.hiddenCols || []).filter(c => c < c1 || c >= c1 + count).map(c => (c >= c1 + count ? c - count : c));
    shiftFormatsCols(s, c1, count, true);
    const oldW = { ...s.colWidths };
    s.colWidths = {};
    for (const [k, v] of Object.entries(oldW)) {
        const idx = parseInt(k, 10);
        if (idx >= c1 && idx < c1 + count) continue;
        const ni = idx >= c1 + count ? idx - count : idx;
        s.colWidths[ni] = v;
    }
    s.cols -= count;
    state.selection.anchor = { r: state.selection.anchor.r, c: Math.min(c1, s.cols - 1) };
    state.selection.focus = { r: state.selection.focus.r, c: Math.min(c1, s.cols - 1) };
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", `Xóa ${count} cột`, null, { id: "sheet-del-col", duration: 2000 });
}





// ============================================================
// HEADER + FREEZE DROPDOWN
// ============================================================
$("btnToggleHeader").onclick = () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    pushHistory(`Toggle header ${s.name}`);
    s.hasHeader = !s.hasHeader;
    markDirty();
    render();
    notify.toast("info", "Header: " + (s.hasHeader ? "Bật" : "Tắt"), s.name, { id: "sheet-header", duration: 2000 });
};
$("btnFreeze").onclick = () => {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const dd = $("freezeDropdown");
    if (!dd) return;
    const freezeRows = s.freezeRows || (s.freezeTopRow ? 1 : 0);
    const freezeCols = s.freezeCols || (s.freezeFirstCol ? 1 : 0);
    const btn = $("btnFreeze");
    const rect = btn.getBoundingClientRect();
    dd.innerHTML = `
        <div class="frz-item${freezeRows === 0 && freezeCols === 0 ? " active" : ""}" data-fr="0" data-fc="0">
            <span class="frz-icon">∅</span> Không freeze
        </div>
        <div class="frz-item${freezeRows === 1 && freezeCols === 0 ? " active" : ""}" data-fr="1" data-fc="0">
            <span class="frz-icon">═</span> Hàng 1
        </div>
        <div class="frz-item${freezeRows === 0 && freezeCols === 1 ? " active" : ""}" data-fr="0" data-fc="1">
            <span class="frz-icon">║</span> Cột A
        </div>
        <div class="frz-item${freezeRows === 1 && freezeCols === 1 ? " active" : ""}" data-fr="1" data-fc="1">
            <span class="frz-icon">╬</span> Hàng 1 + Cột A
        </div>
        <div class="frz-sep"></div>
        <div class="frz-custom">
            <label>Tùy chỉnh:</label>
            <div style="display:flex;gap:6px;margin-top:4px">
                <input type="number" id="frzCustomRows" min="0" max="${s.rows}" value="${freezeRows}" placeholder="Hàng" style="width:60px">
                <input type="number" id="frzCustomCols" min="0" max="${s.cols}" value="${freezeCols}" placeholder="Cột" style="width:60px">
                <button class="tb-btn" id="frzCustomApply" style="font-size:11px;padding:3px 8px">OK</button>
            </div>
        </div>
    `;
    dd.hidden = false;
    dd.style.left = rect.left + "px";
    dd.style.top = (rect.bottom + 4) + "px";
    dd.querySelectorAll(".frz-item").forEach(el => {
        el.addEventListener("click", () => {
            const fr = parseInt(el.dataset.fr, 10);
            const fc = parseInt(el.dataset.fc, 10);
            pushHistory("Freeze");
            setFreeze(s, fr, fc);
            markDirty();
            render();
            dd.hidden = true;
            notify.toast("info", "Freeze", `${fr} hàng, ${fc} cột`, { id: "sheet-freeze", duration: 2000 });
        });
    });
    const applyBtn = dd.querySelector("#frzCustomApply");
    if (applyBtn) {
        applyBtn.addEventListener("click", () => {
            const fr = clamp(parseInt(dd.querySelector("#frzCustomRows").value, 10) || 0, 0, s.rows);
            const fc = clamp(parseInt(dd.querySelector("#frzCustomCols").value, 10) || 0, 0, s.cols);
            pushHistory("Freeze tùy chỉnh");
            setFreeze(s, fr, fc);
            markDirty();
            render();
            dd.hidden = true;
            notify.toast("info", "Freeze", `${fr} hàng, ${fc} cột`, { id: "sheet-freeze", duration: 2000 });
        });
    }
    setTimeout(() => {
        const off = (ev) => {
            if (dd.contains(ev.target) || ev.target.closest("#btnFreeze")) return;
            dd.hidden = true;
            document.removeEventListener("mousedown", off);
        };
        document.addEventListener("mousedown", off);
    }, 0);
};





// ============================================================
// HIDE / UNHIDE ROWS & COLS
// ============================================================
$("btnHideRows")?.addEventListener("click", () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { r1, r2 } = getSelectionRange();
    const rows = [];
    for (let r = r1; r <= r2; r++) rows.push(r);
    pushHistory(`Ẩn ${rows.length} hàng`);
    hideRows(s, rows);
    markDirty();
    render();
    notify.toast("ok", `Đã ẩn ${rows.length} hàng`, null, { id: "sheet-hide-rows", duration: 2000 });
});
$("btnHideCols")?.addEventListener("click", () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { c1, c2 } = getSelectionRange();
    const cols = [];
    for (let c = c1; c <= c2; c++) cols.push(c);
    pushHistory(`Ẩn ${cols.length} cột`);
    hideCols(s, cols);
    markDirty();
    render();
    notify.toast("ok", `Đã ẩn ${cols.length} cột`, null, { id: "sheet-hide-cols", duration: 2000 });
});
$("btnShowRows")?.addEventListener("click", () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const hidden = [...(s.hiddenRows || [])];
    if (!hidden.length) {
        notify.toast("info", "Không có hàng nào bị ẩn", null, { id: "sheet-show-rows" });
        return;
    }
    pushHistory(`Hiện ${hidden.length} hàng`);
    showRows(s, hidden);
    markDirty();
    render();
    notify.toast("ok", `Đã hiện ${hidden.length} hàng`, null, { id: "sheet-show-rows", duration: 2000 });
});
$("btnShowCols")?.addEventListener("click", () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const hidden = [...(s.hiddenCols || [])];
    if (!hidden.length) {
        notify.toast("info", "Không có cột nào bị ẩn", null, { id: "sheet-show-cols" });
        return;
    }
    pushHistory(`Hiện ${hidden.length} cột`);
    showCols(s, hidden);
    markDirty();
    render();
    notify.toast("ok", `Đã hiện ${hidden.length} cột`, null, { id: "sheet-show-cols", duration: 2000 });
});
// ⭐ Excel: gộp danh sách ẩn rời rạc thành các đoạn liên tiếp [{a,b}]
function hiddenRanges(list, max) {
    const arr = [...new Set(list || [])].filter(i => Number.isInteger(i) && i >= 0 && i < max).sort((x, y) => x - y);
    const out = [];
    for (const i of arr) {
        const last = out[out.length - 1];
        if (last && i === last.b + 1) last.b = i;
        else out.push({ a: i, b: i });
    }
    return out;
}
function hiddenInSpan(list, x1, x2, max) {
    const set = new Set((list || []).filter(i => Number.isInteger(i) && i >= 0 && i < max));
    const out = [];
    for (let i = Math.max(0, x1); i <= Math.min(max - 1, x2); i++) {
        if (set.has(i)) out.push(i);
    }
    return out;
}
function unhideRowsInSelection() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { r1, r2 } = getSelectionRange();
    const targets = hiddenInSpan(s.hiddenRows, r1, r2, s.rows);
    if (!targets.length) {
        notify.toast("info", "Không có hàng ẩn trong vùng chọn", null, { id: "sheet-show-rows" });
        return;
    }
    pushHistory(`Hiện ${targets.length} hàng ẩn`);
    showRows(s, targets);
    markDirty();
    render();
    notify.toast("ok", `Đã hiện ${targets.length} hàng`, `hàng ${targets[0] + 1}–${targets[targets.length - 1] + 1}`, { id: "sheet-show-rows", duration: 2000 });
}
function unhideColsInSelection() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { c1, c2 } = getSelectionRange();
    const targets = hiddenInSpan(s.hiddenCols, c1, c2, s.cols);
    if (!targets.length) {
        notify.toast("info", "Không có cột ẩn trong vùng chọn", null, { id: "sheet-show-cols" });
        return;
    }
    pushHistory(`Hiện ${targets.length} cột ẩn`);
    showCols(s, targets);
    markDirty();
    render();
    notify.toast("ok", `Đã hiện ${targets.length} cột`, `${numToCol(targets[0])}–${numToCol(targets[targets.length - 1])}`, { id: "sheet-show-cols", duration: 2000 });
}
function unhideRowsRange(a, b) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (state.editing) commitEdit();
    const targets = [];
    for (let r = a; r <= b; r++) targets.push(r);
    pushHistory(`Hiện ${targets.length} hàng ẩn`);
    showRows(s, targets);
    markDirty();
    render();
    notify.toast("ok", `Đã hiện ${targets.length} hàng`, `hàng ${a + 1}–${b + 1}`, { id: "sheet-show-rows", duration: 2000 });
}
function unhideColsRange(a, b) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (state.editing) commitEdit();
    const targets = [];
    for (let c = a; c <= b; c++) targets.push(c);
    pushHistory(`Hiện ${targets.length} cột ẩn`);
    showCols(s, targets);
    markDirty();
    render();
    notify.toast("ok", `Đã hiện ${targets.length} cột`, `${numToCol(a)}–${numToCol(b)}`, { id: "sheet-show-cols", duration: 2000 });
}

function renderToolbarState() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const fmt = getFormat(s, state.selection.focus.r, state.selection.focus.c);
    const setActive = (id, on) => {
        const el = $(id);
        if (el) el.classList.toggle("active", !!on);
    };
    const setFontChoice = (sel, value) => {
        if (!sel) return;
        if (!Array.from(sel.options).some(o => o.value === value)) {
            const opt = document.createElement("option");
            opt.value = value;
            opt.textContent = value;
            sel.appendChild(opt);
        }
        sel.value = value;
    };
    setFontChoice($("fmtFont"), fmt?.font ? String(fmt.font) : "Calibri");
    setFontChoice($("fmtSize"), String(Number.isFinite(fmt?.size) ? fmt.size : 11));
    setActive("fmtBold", fmt?.bold);
    setActive("fmtItalic", fmt?.italic);
    setActive("fmtUnderline", fmt?.underline);
    setActive("fmtStrike", fmt?.strike);
    setActive("fmtWrap", fmt?.wrap);
    setActive("fmtAlignLeft", fmt?.align === "left");
    setActive("fmtAlignCenter", fmt?.align === "center");
    setActive("fmtAlignRight", fmt?.align === "right");
    if ($("fmtColor")) $("fmtColor").value = fmt?.color || "#e2e8f0";
    if ($("fmtBg")) $("fmtBg").value = fmt?.bg || "#1e293b";
    // ⭐ Thanh báo màu hiện tại dưới nút A / ▨ (kiểu Excel)
    const cb = $("fmtColorBar");
    if (cb) {
        cb.style.background = fmt?.color || "transparent";
        cb.style.borderColor = fmt?.color ? "transparent" : "var(--text-4)";
    }
    const bb2 = $("fmtBgBar");
    if (bb2) {
        bb2.style.background = fmt?.bg || "transparent";
        bb2.style.borderColor = fmt?.bg ? "transparent" : "var(--text-4)";
    }
    // Cập nhật active state cho nút Number group mới
    const pctBtn = $("fmtPercent");
    if (pctBtn) pctBtn.classList.toggle("active", !!fmt?.percent);
    const commaBtn = $("fmtComma");
    if (commaBtn) commaBtn.classList.toggle("active", !!fmt?.comma);
    const nfSel = $("numFormat");
    if (nfSel) {
        nfSel.value = fmt?.currency ? "currency"
            : fmt?.percent ? "percent"
                : fmt?.comma ? "comma"
                    : Number.isInteger(fmt?.decimals) ? "number" : "general";
    }
    const bordBtn = $("btnBorders");
    if (bordBtn) {
        bordBtn.title = `Viền ô — click áp dụng viền dưới, click phải mở gallery (nét ${state.borderLine.style} ${state.borderLine.color})`;
    }
    const inkBar = $("borderInkBar");
    if (inkBar) {
        inkBar.style.background = state.borderLine.color;
    }
    const splitBtn = $("borderSplitBtn");
    if (splitBtn) {
        const curBorder = getBorder(s, state.selection.focus.r, state.selection.focus.c);
        splitBtn.classList.toggle("active", !!curBorder);
    }
    if ($("fmtDecimals")) $("fmtDecimals").value = Number.isInteger(fmt?.decimals) ? fmt.decimals : 0;
    const freezeRows = s.freezeRows || (s.freezeTopRow ? 1 : 0);
    const freezeCols = s.freezeCols || (s.freezeFirstCol ? 1 : 0);
    $("btnFreeze")?.classList.toggle("active", !!(freezeRows || freezeCols));
    const parts = [];
    if (freezeRows > 0) parts.push(`${freezeRows} hàng`);
    if (freezeCols > 0) parts.push(`${freezeCols} cột`);
    const hint = $("tbHint");
    if (hint) hint.textContent = parts.length ? "Đóng băng: " + parts.join(" + ") : "";
    const grid = $("btnGridlines");
    if (grid) grid.classList.toggle("active", s.showGridlines !== false);
    const filtBtn = $("btnFilter");
    if (filtBtn) filtBtn.classList.toggle("active", !!s.autoFilter);
    const readonly = !!(s.isDoc || s.protected);
    document.querySelectorAll(".ribbon button, .ribbon input, .ribbon select, .qat button").forEach(el => {
        if (["btnGridlines","btnFreeze","btnSort","btnFilter","btnReload","btnSave",
             "btnFileTab","btnRibbonCollapse","btnHelpGuide","btnHelpShortcuts","btnHelpAbout",
             "btnProtectSheet"].includes(el.id)) return;
        el.disabled = readonly;
    });
    syncProtectUI();
}





// ============================================================
// SIZE DIALOG
// ============================================================
$("btnResize").onclick = () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    $("dlgRows").value = s.rows;
    $("dlgCols").value = s.cols;
    $("dlgNote").textContent = "";
    $("dlgNote").className = "dialog-note";
    $("sizeDialog").hidden = false;
    $("dlgRows").focus();
};
$("dlgCancel").onclick = () => { $("sizeDialog").hidden = true; };
$("dlgApply").onclick = () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const rows = Math.max(1, parseInt($("dlgRows").value, 10) || 1);
    const cols = Math.max(1, parseInt($("dlgCols").value, 10) || 1);
    const warns = [];
    if (rows > 65536) warns.push(`${rows} hàng vượt .xls (65536)`);
    if (cols > 256) warns.push(`${cols} cột vượt .xls (256)`);
    if (warns.length && !$("dlgNote").textContent) {
        $("dlgNote").textContent = warns.join(" · ") + " — Bấm Áp dụng lần nữa để tiếp tục.";
        $("dlgNote").className = "dialog-note warn";
        return;
    }
    pushHistory(`Kích thước ${s.rows}×${s.cols} → ${rows}×${cols}`);
    const newCells = {};
    for (const [addr, val] of Object.entries(s.cells || {})) {
        const p = parseAddr(addr);
        if (p.row < rows && p.col < cols) newCells[addr] = val;
    }
    s.cells = newCells;
    const newFormats = {};
    for (const [addr, val] of Object.entries(s.formats || {})) {
        const p = parseAddr(addr);
        if (p.row < rows && p.col < cols) newFormats[addr] = val;
    }
    s.formats = newFormats;
    s.rows = rows;
    s.cols = cols;
    $("sizeDialog").hidden = true;
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", "Đã đổi kích thước", `${rows}×${cols}`, { id: "sheet-resize" });
};





// ============================================================
// TAB ACTIONS
// ============================================================
function doRenameActive() {
    const name = state.workbook.activeSheet;
    const s = findSheet(state.workbook, name);
    if (!s || s.isDoc) {
        notify.toast("warn", "Không đổi tên được", "Sheet hướng dẫn read-only", { id: "sheet-rename" });
        return;
    }
    openRenameDialog(name);
}
function doDuplicateSheet() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const base = s.name;
    let newName = base + " (copy)", n = 2;
    while (findSheet(state.workbook, newName)) { newName = base + " (copy " + n + ")"; n++; }
    pushHistory(`Nhân bản ${base}`);
    const dup = clone(s);
    dup.name = newName;
    dup.isDoc = false;
    const idx = state.workbook.sheets.findIndex(x => x.name === base);
    state.workbook.sheets.splice(idx + 1, 0, dup);
    setActiveSheet(state.workbook, newName);
    markDirty();
    render();
    notify.toast("ok", "Đã nhân bản sheet", newName, { id: "sheet-dup", duration: 2500 });
}
function doClearSheet() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (!confirm(`Xóa toàn bộ dữ liệu sheet "${s.name}"?`)) return;
    pushHistory(`Xóa dữ liệu sheet ${s.name}`);
    s.cells = {};
    s.formats = {};
    s.filters = {};
    s.mergeCells = [];
    s.comments = {};
    s.validations = {};
    s.conditionalFormats = [];
    s.borders = {};
    s.hiddenRows = [];
    s.hiddenCols = [];
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", "Đã xóa dữ liệu sheet", s.name, { id: "sheet-clear", duration: 2500 });
}
function doDeleteActiveSheet() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (getDataSheets(state.workbook).length <= 1) {
        notify.toast("warn", "Không xóa được", "Phải còn ít nhất 1 sheet dữ liệu", { id: "sheet-del" });
        return;
    }
    if (!confirm(`Xóa sheet "${s.name}"?`)) return;
    pushHistory(`Xóa sheet ${s.name}`);
    try {
        removeSheet(state.workbook, s.name);
        invalidateFormulaCache();
        markDirty();
        render();
        notify.toast("ok", "Đã xóa sheet", s.name, { id: "sheet-del", duration: 2500 });
    } catch (err) {
        notify.toast("error", "Xóa sheet thất bại", err.message, { id: "sheet-del" });
    }
}
function doExportSheetTSV() { $("btnExportTSV").click(); }
function doExportWorkbookJSON() {
    const data = clone(state.workbook);
    data.sheets = (data.sheets || []).filter(s => !s.isDoc);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = (state.scenarioId || "workbook") + ".workbook.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    notify.toast("ok", "Đã export workbook JSON", a.download, { id: "sheet-export" });
}





// ============================================================
// EXPORTS
// ============================================================
export {
  _resize,
  calcAutofitWidth,
  autofitColumn,
  autofitSelectionCols,
  calcAutofitHeight,
  autofitRow,
  autofitSelectionRows,
  resizeTargets,
  renderSheetTabs,
  updateTabNavButtons,
  switchSheet,
  _renameTarget,
  openRenameDialog,
  shiftFormatsRows,
  shiftFormatsCols,
  insertRowAt,
  deleteRowAt,
  insertColAt,
  deleteColAt,
  hiddenRanges,
  hiddenInSpan,
  unhideRowsInSelection,
  unhideColsInSelection,
  unhideRowsRange,
  unhideColsRange,
  renderToolbarState,
  doRenameActive,
  doDuplicateSheet,
  doClearSheet,
  doDeleteActiveSheet,
  doExportSheetTSV,
  doExportWorkbookJSON
};
