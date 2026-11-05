// ============================================================
// PenAutoWeb Sheet IDE — Interaction (mouse events · fill · Excel C · context menu · mini toolbar) (v3.20.6 · P5)
// ============================================================

import { getActiveSheet,
    getValidation
} from "../core/table/workbook.js";
import {
    getCellAt, setCellAt
} from "../core/table/sparse.js";
import { makeAddr, parseAddr, numToCol, parseRange } from "../core/table/addr.js";
import { isFormula, FERR } from "../core/table/formula.js";
import { notify } from "../shared/notify.js";
import {
  buildMenu,
  registerCommands,
  renderMiniToolbar,
  runCommand
} from "./sheet.commands.js";
import {
  hideSheet,
  openMoveCopyDialog,
  openUnhideDialog
} from "./sheet.sheets.js";
import { clearGroup, selectAllSheets } from "./sheet.groups.js";
import { blockIfProtected } from "./sheet.protect.js";
import {
  clearAllSelection,
  clearCommentsSelection,
  clearContentsSelection,
  clearFormatsSelection
} from "./sheet.clear.js";
import "./sheet.menus.js"; // side-effect (đăng ký menu chuột phải ô)
import { SICON } from "./sheet.icons.js";
import {
  askChoice,
  askText,
  showPrompt
} from "./sheet.prompt.js";
import {
  $,
  adjustFormula,
  buildColOffsets,
  buildRowOffsets,
  clamp,
  colHeadScroll,
  computeCell,
  ctxMenu,
  esc,
  fbValue,
  fillHandle,
  findColByX,
  findRowByY,
  getFormat,
  gridScroll,
  gridSpacer,
  invalidateFormulaCache,
  isErrorValue,
  rowHeadScroll,
  setFormat,
  snapVisibleCol,
  snapVisibleRow,
  state,
  tabListEl
} from "./sheet.core.js";
import {
  clearExtras,
  getSelectionRange,
  isInAnySelection,
  isInFillPreview,
  normRange,
  pushPrimaryToExtras,
  rangesEqual,
  refreshSelection,
  render,
  scrollIntoView,
  startEdgeScroll,
  stopEdgeScroll,
  toggleExtraSingle,
  trackMouse
} from "./sheet.render.js";
import {
  markDirty,
  pushHistory,
  undo
} from "./sheet.history.js";
import {
  beginEdit,
  commitEdit,
  editingInputEl,
  isCrossSheetPick,
  isFormulaLike,
  paintPickPreview,
  pickInsertRef
} from "./sheet.edit.js";
import {
  clearSelectedCells,
  doCopy,
  doCut,
  doPaste,
  doPasteSpecial,
  openPasteSpecialDialog
} from "./sheet.clipboard.js";
import {
  applyDrawAt,
  applyFillColor,
  applyFontColor,
  clearBorderAtCursor,
  clearBorderSelection,
  openBorderDialog,
  openColorPopup,
  openExcelBorderGallery,
  stopDrawBorder
} from "./sheet.borders.js";
import {
  compareValues,
  openFilterDropdown,
  openSortDialog,
  sortColumn
} from "./sheet.filtersort.js";
import {
  autofitSelectionCols,
  autofitSelectionRows,
  doClearSheet,
  doDeleteActiveSheet,
  doDuplicateSheet,
  doExportSheetTSV,
  doExportWorkbookJSON,
  doRenameActive,
  switchSheet,
  unhideColsInSelection,
  unhideColsRange,
  unhideRowsInSelection,
  unhideRowsRange
} from "./sheet.layout.js";
import {
  applyPaintFormat,
  clearColumnFilter,
  clearTrace,
  deleteCellsShift,
  filterBySelectedCell,
  freezeAtSelection,
  insertCellsShift,
  mergeSelection,
  mergeAcrossSelection,
  unmergeSelection,
  openCellInfo,
  openCommentDialog,
  openFormatCellsDialog,
  openValidationDialog,
  showDependents,
  showPrecedents,
  showValidationDropdown,
  startPaintFormat,
  unmergeAtCursor
} from "./sheet.cells.js";
import { openConditionalFormatDialog, listConditionalFormats } from "./sheet.condformat.js";
import {
  applyFormat,
  doPrint,
  manageNamedRanges,
  openFindReplace,
  openNamedRangeDialog,
  openRemoveDuplicatesDialog,
  openTextToColumnsDialog,
  toggleFormatBool
} from "./sheet.datatools.js";
import {
  doExportXLSX,
  doImportXLSX
} from "./sheet.xlsio.js";

// ============================================================
// MOUSE EVENTS — Excel-like (click / shift-extend / ctrl multi / drag-move / corner / header-drag)
// ============================================================
function cellFromPoint(x, y) {
    const el = document.elementFromPoint(x, y)?.closest?.(".cell");
    if (!el) return null;
    return { r: parseInt(el.dataset.r, 10), c: parseInt(el.dataset.c, 10) };
}
gridScroll.addEventListener("mousedown", (e) => {
    if (e.button === 2) return;
    if (e.target.closest(".autofilter-btn")) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.target.id === "fillHandle" || e.target.closest(".fill-handle")) return;
    const cell = e.target.closest(".cell");
    if (!cell) return;
    if (cell.classList.contains("editing")) return;
    const r = parseInt(cell.dataset.r, 10);
    const c = parseInt(cell.dataset.c, 10);
    trackMouse(e);
    // Draw Border: kéo để vẽ/tẩy viền, không đổi selection
    if (state.drawing) {
        e.preventDefault();
        e.stopPropagation();
        applyDrawAt(r, c);
        return;
    }
    // ⭐ Format painter: click/drag chọn vùng đích rồi sơn khi thả chuột
    if (state.paintFormat && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        if (state.editing) commitEdit();
        state.selection.anchor = { r, c };
        state.selection.focus = { r, c };
        state.selection.selecting = true;
        refreshSelection();
        startEdgeScroll();
        return;
    }
    // ⭐ Formula point-mode (Excel): đang gõ "=" → click/kéo ô chèn tham chiếu, không commit
    if (state.editing && isFormulaLike(state.editing.value) && e.button === 0
        && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const inp = editingInputEl() || (isCrossSheetPick() ? fbValue : null);
        if (inp) {
            e.preventDefault();
            e.stopPropagation();
            trackMouse(e);
            state.pick = { anchor: { r, c }, focus: { r, c }, dragging: true, input: null, replace: null };
            pickInsertRef(inp, "cell", r, c, r, c);
            state.selection.anchor = { r, c };
            state.selection.focus = { r, c };
            refreshSelection();
            paintPickPreview();
            startEdgeScroll();
            return;
        }
    }
    // ⭐ Formula point-mode từ thanh công thức: focus ở fbValue + gõ "=" → click ô chèn vào bar
    if (!state.editing && document.activeElement === fbValue && isFormulaLike(fbValue.value)
        && e.button === 0 && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        trackMouse(e);
        state.pick = { anchor: { r, c }, focus: { r, c }, dragging: true, input: null, replace: null };
        pickInsertRef(fbValue, "bar", r, c, r, c);
        state.selection.anchor = { r, c };
        state.selection.focus = { r, c };
        refreshSelection();
        paintPickPreview();
        startEdgeScroll();
        return;
    }
    // ⭐ Fix: ô dropdown vẫn phải dời selection trước khi mở popup
    const isDropdown = cell.classList.contains("has-dropdown");
    const applyDropdown = () => {
        const s = getActiveSheet(state.workbook);
        const v = s ? getValidation(s, makeAddr(r, c)) : null;
        if (v && v.type === "list") showValidationDropdown(r, c, e.clientX, e.clientY);
    };
    if (state.editing && (state.editing.r !== r || state.editing.c !== c)) {
        commitEdit();
    }
    const ctrl = e.ctrlKey || e.metaKey;
    if (e.shiftKey) {
        state.selection.focus = { r, c };
        refreshSelection();
        state.selection.selecting = true;
        state.selection.addMode = ctrl;
        startEdgeScroll();
        return;
    }
    if (ctrl) {
        // ⭐ Ctrl+Click: toggle ô đơn, ngược lại chốt vùng chính cũ rồi bắt vùng mới
        if (r === state.selection.anchor.r && c === state.selection.anchor.c &&
            r === state.selection.focus.r && c === state.selection.focus.c) {
            if (toggleExtraSingle(r, c)) { refreshSelection(); return; }
        }
        const cur = getSelectionRange();
        const isSingle = cur.r1 === cur.r2 && cur.c1 === cur.c2;
        if (!(cur.r1 === r && cur.r2 === r && cur.c1 === c && cur.c2 === c)) {
            if (!isSingle || (state.selection.anchor.r !== r || state.selection.anchor.c !== c)) {
                pushPrimaryToExtras();
            }
        }
        state.selection.anchor = { r, c };
        state.selection.focus = { r, c };
        state.selection.selecting = true;
        state.selection.addMode = true;
        refreshSelection();
        startEdgeScroll();
        if (isDropdown) applyDropdown();
        return;
    }
    clearExtras();
    const inSel = isInAnySelection(r, c);
    state.selection.anchor = { r, c };
    state.selection.focus = { r, c };
    if (inSel && (r !== state.selection.focus.r || c !== state.selection.focus.c)) {
        // Giữ nguyên anchor/focus mới — drag tiếp sẽ phán đoán move vs select ở mousemove
    }
    // ⭐ Drag-move: bắt đầu trong vùng đã chọn (không shift/ctrl) → chờ phân loại ở mousemove
    if (inSel) {
        state.moving = {
            candidate: true, active: false,
            startR: r, startC: c,
            src: getSelectionRange(),
            copy: !!e.altKey,
            preview: null
        };
    } else {
        state.moving = null;
    }
    state.selection.selecting = true;
    state.selection.addMode = false;
    refreshSelection();
    startEdgeScroll();
    if (isDropdown) applyDropdown();
});
gridScroll.addEventListener("dblclick", (e) => {
    if (e.target.closest(".autofilter-btn")) { e.preventDefault(); e.stopPropagation(); return; }
    const cell = e.target.closest(".cell");
    if (!cell) return;
    if (cell.classList.contains("editing")) return;
    // Dblclick viền phải/trái ô → nhảy tới biên vùng dữ liệu (giống Excel)
    const r = parseInt(cell.dataset.r, 10);
    const c = parseInt(cell.dataset.c, 10);
    const offX = e.offsetX, w = cell.offsetWidth;
    if (offX !== undefined && w) {
        if (offX <= 4 || offX >= w - 4) {
            if (jumpToDataEdge(r, c, offX >= w - 4 ? 0 : 1)) return;
        }
    }
    clearExtras();
    state.selection.anchor = { r, c };
    state.selection.focus = { r, c };
    beginEdit(r, c);
});
function jumpToDataEdge(r, c, dir) {
    const s = getActiveSheet(state.workbook);
    if (!s) return false;
    const isEmpty = (rr, cc) => {
        const v = getCellAt(s.cells, rr, cc);
        return v == null || v === "";
    };
    let nc;
    if (dir === 0) {
        if (!isEmpty(r, c + 1)) { nc = c + 1; while (nc + 1 < s.cols && !isEmpty(r, nc + 1)) nc++; }
        else { nc = c + 1; while (nc < s.cols && isEmpty(r, nc)) nc++; if (nc >= s.cols) return false; while (nc + 1 < s.cols && !isEmpty(r, nc + 1)) nc++; }
    } else {
        if (c > 0 && !isEmpty(r, c - 1)) { nc = c - 1; while (nc - 1 >= 0 && !isEmpty(r, nc - 1)) nc--; }
        else { nc = c - 1; while (nc >= 0 && isEmpty(r, nc)) nc--; if (nc < 0) return false; while (nc - 1 >= 0 && !isEmpty(r, nc - 1)) nc--; }
    }
    state.selection.anchor = { r, c: nc };
    state.selection.focus = { r, c: nc };
    refreshSelection();
    scrollIntoView(r, nc);
    return true;
}
// ⭐ Excel navigation: ô cuối vùng đã dùng (cho Ctrl+End)
function getUsedMax(s) {
    let mr = 0, mc = 0;
    for (const addr of Object.keys(s.cells || {})) {
        const v = s.cells[addr];
        if (v === "" || v == null) continue;
        try {
            const p = parseAddr(addr);
            if (p.row > mr) mr = p.row;
            if (p.col > mc) mc = p.col;
        } catch {}
    }
    return { r: clamp(mr, 0, s.rows - 1), c: clamp(mc, 0, s.cols - 1) };
}
// ⭐ Excel: Ctrl+Arrow — nhảy tới biên khối dữ liệu hiện tại
function jumpToEdge(s, r, c, dr, dc) {
    const isEmpty = (rr, cc) => {
        if (rr < 0 || rr >= s.rows || cc < 0 || cc >= s.cols) return false;
        const v = getCellAt(s.cells, rr, cc);
        return v == null || v === "";
    };
    let nr = r, nc = c;
    const curEmpty = isEmpty(r, c);
    if (dr !== 0) {
        let n = r + dr;
        if (curEmpty) {
            while (n >= 0 && n < s.rows && isEmpty(n, c)) n += dr;
            nr = (n < 0 || n >= s.rows) ? (dr > 0 ? s.rows - 1 : 0) : n;
        } else {
            if (!isEmpty(r + dr, c)) {
                n = r + dr;
                while (n + dr >= 0 && n + dr < s.rows && !isEmpty(n + dr, c)) n += dr;
                nr = n;
            } else {
                n = r + dr;
                while (n >= 0 && n < s.rows && isEmpty(n, c)) n += dr;
                nr = (n < 0 || n >= s.rows) ? (dr > 0 ? s.rows - 1 : 0) : n;
            }
        }
    } else {
        let n = c + dc;
        if (curEmpty) {
            while (n >= 0 && n < s.cols && isEmpty(r, n)) n += dc;
            nc = (n < 0 || n >= s.cols) ? (dc > 0 ? s.cols - 1 : 0) : n;
        } else {
            if (!isEmpty(r, c + dc)) {
                n = c + dc;
                while (n + dc >= 0 && n + dc < s.cols && !isEmpty(r, n + dc)) n += dc;
                nc = n;
            } else {
                n = c + dc;
                while (n >= 0 && n < s.cols && isEmpty(r, n)) n += dc;
                nc = (n < 0 || n >= s.cols) ? (dc > 0 ? s.cols - 1 : 0) : n;
            }
        }
    }
    return { r: clamp(nr, 0, s.rows - 1), c: clamp(nc, 0, s.cols - 1) };
}
// ⭐ Excel Go To Special: chọn ô trống / lỗi / công thức / hằng trong vùng chọn (cap 2000)
function selectSpecial(kind) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const base = getSelectionRange();
    const found = [];
    for (let r = base.r1; r <= base.r2 && found.length < 2000; r++) {
        for (let c = base.c1; c <= base.c2 && found.length < 2000; c++) {
            const raw = getCellAt(s.cells, r, c);
            const computed = computeCell(s.name, r, c);
            let hit = false;
            if (kind === "blanks") hit = (raw == null || raw === "");
            else if (kind === "errors") hit = isErrorValue(computed);
            else if (kind === "formulas") hit = isFormula(raw);
            else if (kind === "constants") hit = (raw !== "" && raw != null && !isFormula(raw));
            if (hit) found.push({ r1: r, r2: r, c1: c, c2: c });
        }
    }
    if (!found.length) {
        notify.toast("info", "Không tìm thấy ô nào", kind, { id: "sheet-special", duration: 2000 });
        return;
    }
    clearExtras();
    const first = found[0];
    state.selection.anchor = { r: first.r1, c: first.c1 };
    state.selection.focus = { r: first.r2, c: first.c2 };
    state.selection.extraRanges = found.slice(1);
    refreshSelection();
    scrollIntoView(first.r1, first.c1);
    notify.toast("ok", `Đã chọn ${found.length} ô`, kind, { id: "sheet-special", duration: 2000 });
}
document.addEventListener("mousemove", (e) => {
    trackMouse(e);
    if (state.drawing) {
        const cell = e.target.closest?.(".cell");
        if (cell) applyDrawAt(+cell.dataset.r, +cell.dataset.c);
        return;
    }
    if (state.pick?.dragging) {
        const cell = e.target.closest?.(".cell");
        const inp = state.pick.input || editingInputEl();
        if (cell && inp) {
            const r = +cell.dataset.r, c = +cell.dataset.c;
            if (r !== state.pick.focus.r || c !== state.pick.focus.c) {
                state.pick.focus = { r, c };
                const a = state.pick.anchor;
                pickInsertRef(inp, state.editing ? "cell" : "bar",
                    Math.min(a.r, r), Math.min(a.c, c), Math.max(a.r, r), Math.max(a.c, c));
                state.selection.focus = { r, c };
                refreshSelection();
                paintPickPreview();
            }
        }
        return;
    }
    if (state.moving?.candidate && !state.moving.active && state.selection.selecting) {
        const cell = e.target.closest?.(".cell");
        if (cell) {
            const r = +cell.dataset.r, c = +cell.dataset.c;
            if ((r !== state.moving.startR || c !== state.moving.startC) && (e.buttons & 1)) {
                state.moving.active = true;
                state.selection.selecting = false;
                document.body.style.cursor = "move";
                document.body.style.userSelect = "none";
            }
        }
    }
    if (state.moving?.active) {
        const s = getActiveSheet(state.workbook);
        if (s) {
            const pt = cellFromPoint(e.clientX, e.clientY);
            const t = pt || state.selection.focus;
            const src = state.moving.src;
            const h = src.r2 - src.r1, w = src.c2 - src.c1;
            const nr1 = clamp(t.r - (state.moving.startR - src.r1), 0, Math.max(0, s.rows - 1 - h));
            const nc1 = clamp(t.c - (state.moving.startC - src.c1), 0, Math.max(0, s.cols - 1 - w));
            state.moving.preview = { r1: nr1, r2: nr1 + h, c1: nc1, c2: nc1 + w };
            state.moving.copy = !!e.altKey;
            gridSpacer.querySelectorAll(".cell").forEach(el => {
                const rr = +el.dataset.r, cc = +el.dataset.c;
                const p = state.moving.preview;
                el.classList.toggle("move-preview", !!p && rr >= p.r1 && rr <= p.r2 && cc >= p.c1 && cc <= p.c2);
            });
        }
        return;
    }
    if (state.selection.headerDrag) {
        const hd = state.selection.headerDrag;
        const s = getActiveSheet(state.workbook);
        if (!s) return;
        if (hd.type === "cols") {
            const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".col-head");
            const c = el ? parseInt(el.dataset.col, 10)
                : findColByX(buildColOffsets(s), e.clientX - gridScroll.getBoundingClientRect().left + gridScroll.scrollLeft);
            state.selection.focus = { r: s.rows - 1, c: snapVisibleCol(s, c) };
            refreshSelection();
        } else {
            const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".row-head");
            const r = el ? parseInt(el.dataset.row, 10)
                : findRowByY(buildRowOffsets(s), e.clientY - gridScroll.getBoundingClientRect().top + gridScroll.scrollTop);
            state.selection.focus = { r: snapVisibleRow(s, r), c: s.cols - 1 };
            refreshSelection();
        }
        return;
    }
    if (!state.selection.selecting) return;
    if (state.filling) return;
    const cell = e.target.closest?.(".cell");
    if (!cell) return;
    const r = parseInt(cell.dataset.r, 10);
    const c = parseInt(cell.dataset.c, 10);
    if (r === state.selection.focus.r && c === state.selection.focus.c) return;
    state.selection.focus = { r, c };
    refreshSelection();
});
document.addEventListener("mouseup", () => {
    if (state.drawing) {
        stopDrawBorder();
        stopEdgeScroll();
        return;
    }
    if (state.pick?.dragging) {
        state.pick.dragging = false;
        stopEdgeScroll();
        return;
    }
    if (state.paintFormat && state.selection.selecting) {
        state.selection.selecting = false;
        stopEdgeScroll();
        applyPaintFormat();
        refreshSelection();
        return;
    }
    if (state.moving?.active) {
        const m = state.moving;
        state.moving = null;
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        gridSpacer.querySelectorAll(".cell.move-preview").forEach(el => el.classList.remove("move-preview"));
        if (m.preview) applyMove(m.src, m.preview, m.copy);
        stopEdgeScroll();
        return;
    }
    state.moving = null;
    if (state.selection.addMode && state.selection.selecting) {
        // Chốt vùng Ctrl-drag vào extras, giữ focus làm vùng chính mới
        const cur = normRange(getSelectionRange());
        const ex = state.selection.extraRanges || (state.selection.extraRanges = []);
        if (!ex.some(o => rangesEqual(normRange(o), cur))) {
            // extras đã chứa vùng trước đó (push ở mousedown) → chỉ giữ cur làm primary
        }
        state.selection.selecting = false;
        state.selection.addMode = false;
        stopEdgeScroll();
        refreshSelection();
        return;
    }
    stopEdgeScroll();
});
// ⭐ Corner Select-All (Excel: click góc chọn toàn sheet)
(function initCornerSelectAll() {
    const corner = $("corner");
    if (!corner || corner.dataset.pawBound) return;
    corner.dataset.pawBound = "1";
    corner.title = "Chọn toàn bộ (Ctrl+A)";
    corner.style.cursor = "cell";
    corner.textContent = "◣";
    corner.style.display = "flex";
    corner.style.alignItems = "center";
    corner.style.justifyContent = "center";
    corner.style.color = "var(--text-3)";
    corner.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const s = getActiveSheet(state.workbook);
        if (!s) return;
        clearExtras();
        state.selection.anchor = { r: 0, c: 0 };
        state.selection.focus = { r: s.rows - 1, c: s.cols - 1 };
        refreshSelection();
    });
})();
colHeadScroll.addEventListener("mousedown", (e) => {
    if (e.button === 2) return;
    if (e.target.closest(".col-resizer")) return;
    if (e.target.closest(".col-filter")) return;
    const head = e.target.closest(".col-head");
    if (!head) return;
    const c = parseInt(head.dataset.col, 10);
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    trackMouse(e);
    if (!(e.ctrlKey || e.metaKey)) clearExtras();
    if (e.shiftKey) {
        state.selection.focus = { r: s.rows - 1, c };
        state.selection.anchor.r = 0;
        refreshSelection();
    } else {
        state.selection.anchor = { r: 0, c };
        state.selection.focus = { r: s.rows - 1, c };
        refreshSelection();
    }
    // ⭐ Drag qua nhiều header cột
    state.selection.selecting = false;
    state.selection.headerDrag = { type: "cols", fixedC: c };
    startEdgeScroll();
});
rowHeadScroll.addEventListener("mousedown", (e) => {
    if (e.button === 2) return;
    if (e.target.closest(".row-resizer")) return;
    const head = e.target.closest(".row-head");
    if (!head) return;
    const r = parseInt(head.dataset.row, 10);
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    trackMouse(e);
    if (!(e.ctrlKey || e.metaKey)) clearExtras();
    if (e.shiftKey) {
        state.selection.focus = { r, c: s.cols - 1 };
        state.selection.anchor.c = 0;
        refreshSelection();
    } else {
        state.selection.anchor = { r, c: 0 };
        state.selection.focus = { r, c: s.cols - 1 };
        refreshSelection();
    }
    // ⭐ Drag qua nhiều header hàng
    state.selection.selecting = false;
    state.selection.headerDrag = { type: "rows", fixedR: r };
    startEdgeScroll();
});
colHeadScroll.addEventListener("click", (e) => {
    const f = e.target.closest(".col-filter");
    if (!f) return;
    e.stopPropagation();
    e.preventDefault();
    const c = parseInt(f.dataset.col, 10);
    openFilterDropdown(c, e.clientX, e.clientY);
});
// AutoFilter button nằm trong ô header (Excel 2021).
gridScroll.addEventListener("click", (e) => {
    const btn = e.target.closest(".autofilter-btn");
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const c = parseInt(btn.dataset.filterCol, 10);
    const r = btn.getBoundingClientRect();
    openFilterDropdown(c, r.left, r.bottom + 2);
});
// ⭐ Excel-upgrade: toolbar buttons (painter) + fx + zoom — inject qua JS để giữ nguyên sheet.html
(function initExcelToolbar() {
    if (document.getElementById("fmtPainter")) return;
    const clearBtn = $("fmtClear");
    if (clearBtn) {
        const b = document.createElement("button");
        b.className = "tb-icon";
        b.id = "fmtPainter";
        b.title = "Sơn định dạng (click 1 lần, dblclick giữ chế độ)";
        b.innerHTML = SICON.paintbrush;
        clearBtn.after(b);
        b.addEventListener("click", () => startPaintFormat(false));
        b.addEventListener("dblclick", (e) => { e.stopPropagation(); startPaintFormat(true); });
    }
})();
// ⭐ Excel: error checking — giải thích + chuyển lỗi thành giá trị/trống
function errorCheckMenu() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const { r, c } = state.selection.focus;
    const addr = makeAddr(r, c);
    const raw = getCellAt(s.cells, r, c);
    const computed = computeCell(s.name, r, c);
    if (!isErrorValue(computed)) {
        notify.toast("info", "Ô không có lỗi", addr, { id: "sheet-err" });
        return;
    }
    const help = {
        [FERR.DIV]: "Chia cho 0 — kiểm tra mẫu số.",
        [FERR.REF]: "Tham chiếu ô không tồn tại (xóa hàng/cột?).",
        [FERR.VALUE]: "Kiểu dữ liệu sai trong công thức.",
        [FERR.NAME]: "Tên hàm/vùng không tồn tại.",
        [FERR.NA]: "Không tìm thấy giá trị (VLOOKUP/MATCH).",
        [FERR.CIRCULAR]: "Công thức tham chiếu vòng tròn.",
        [FERR.PARSE]: "Cú pháp công thức sai.",
    }[String(computed)] || "Lỗi công thức — kiểm tra tham chiếu và kiểu dữ liệu.";
    askChoice(`Lỗi ${addr}: ${computed}`,
        help + "\nRaw: " + String(raw).slice(0, 80),
        [
            { value: "keep", label: "Giữ nguyên" },
            { value: "blank", label: "Xóa thành trống" },
            { value: "value", label: "Chuyển thành giá trị hiển thị" }
        ], "keep").then((choice) => {
        if (choice === "blank") {
            pushHistory(`Xóa lỗi ${addr}`);
            setCellAt(s.cells, r, c, "");
            invalidateFormulaCache(); markDirty(); render();
        } else if (choice === "value") {
            pushHistory(`Chuyển lỗi ${addr} thành giá trị`);
            setCellAt(s.cells, r, c, String(computed));
            invalidateFormulaCache(); markDirty(); render();
        }
    });
}
colHeadScroll.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const head = e.target.closest(".col-head");
    if (!head) return;
    const c = parseInt(head.dataset.col, 10);
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    // ⭐ Excel: right-click trong vùng cột đã chọn → giữ nguyên đa chọn; ngoài vùng → chọn 1 cột
    const sel = getSelectionRange();
    const inSel = c >= sel.c1 && c <= sel.c2 && sel.r1 === 0 && sel.r2 === s.rows - 1;
    if (!inSel) {
        if (!(e.ctrlKey || e.metaKey)) clearExtras();
        state.selection.anchor = { r: 0, c };
        state.selection.focus = { r: s.rows - 1, c };
        refreshSelection();
    }
    showContextMenu(e.clientX, e.clientY, buildMenu("colHeader", { index: c }));
});
rowHeadScroll.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const head = e.target.closest(".row-head");
    if (!head) return;
    const r = parseInt(head.dataset.row, 10);
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    // ⭐ Excel: right-click trong vùng hàng đã chọn → giữ nguyên đa chọn; ngoài vùng → chọn 1 hàng
    const sel = getSelectionRange();
    const inSel = r >= sel.r1 && r <= sel.r2 && sel.c1 === 0 && sel.c2 === s.cols - 1;
    if (!inSel) {
        if (!(e.ctrlKey || e.metaKey)) clearExtras();
        state.selection.anchor = { r, c: 0 };
        state.selection.focus = { r, c: s.cols - 1 };
        refreshSelection();
    }
    showContextMenu(e.clientX, e.clientY, buildMenu("rowHeader", { index: r }));
});
// ⭐ Excel: tương tác với marker khe ẩn (click hiện / right-click menu / dblclick hiện)
rowHeadScroll.addEventListener("click", (e) => {
    const m = e.target.closest(".unhide-marker.rows");
    if (!m) return;
    e.stopPropagation();
    unhideRowsRange(parseInt(m.dataset.ua, 10), parseInt(m.dataset.ub, 10));
});
rowHeadScroll.addEventListener("dblclick", (e) => {
    const m = e.target.closest(".unhide-marker.rows");
    if (!m) return;
    e.stopPropagation();
    unhideRowsRange(parseInt(m.dataset.ua, 10), parseInt(m.dataset.ub, 10));
});
rowHeadScroll.addEventListener("contextmenu", (e) => {
    const m = e.target.closest(".unhide-marker.rows");
    if (!m) return;
    e.preventDefault();
    e.stopPropagation();
    const a = parseInt(m.dataset.ua, 10), b = parseInt(m.dataset.ub, 10);
    state._unhidePending = { type: "rows", a, b };
    showContextMenu(e.clientX, e.clientY, [
        { icon: SICON.eye, label: `Hiện hàng ${a + 1}–${b + 1} (${b - a + 1})`, cmd: "unhideHere" },
        { icon: SICON.eye, label: "Hiện tất cả hàng ẩn", cmd: "showAllRows" },
    ]);
});
colHeadScroll.addEventListener("click", (e) => {
    const m = e.target.closest(".unhide-marker.cols");
    if (!m) return;
    e.stopPropagation();
    unhideColsRange(parseInt(m.dataset.ua, 10), parseInt(m.dataset.ub, 10));
});
colHeadScroll.addEventListener("dblclick", (e) => {
    const m = e.target.closest(".unhide-marker.cols");
    if (!m) return;
    e.stopPropagation();
    unhideColsRange(parseInt(m.dataset.ua, 10), parseInt(m.dataset.ub, 10));
});
colHeadScroll.addEventListener("contextmenu", (e) => {
    const m = e.target.closest(".unhide-marker.cols");
    if (!m) return;
    e.preventDefault();
    e.stopPropagation();
    const a = parseInt(m.dataset.ua, 10), b = parseInt(m.dataset.ub, 10);
    state._unhidePending = { type: "cols", a, b };
    showContextMenu(e.clientX, e.clientY, [
        { icon: SICON.eye, label: `Hiện cột ${numToCol(a)}–${numToCol(b)} (${b - a + 1})`, cmd: "unhideHere" },
        { icon: SICON.eye, label: "Hiện tất cả cột ẩn", cmd: "showAllCols" },
    ]);
});









// ============================================================
// FILL HANDLE — Excel 365 (kéo 4 hướng + chuột phải → menu tùy chọn)





// ============================================================
// Tính vùng fill từ điểm chuột (4 hướng, chọn hướng trội theo khoảng cách).
function fillPreviewFromPoint(s, src, clientX, clientY) {
    const colOffsets = buildColOffsets(s);
    const rowOffsets = buildRowOffsets(s);
    const rect = gridScroll.getBoundingClientRect();
    const x = clientX - rect.left + gridScroll.scrollLeft;
    const y = clientY - rect.top + gridScroll.scrollTop;
    const c = snapVisibleCol(s, findColByX(colOffsets, x));
    const r = snapVisibleRow(s, findRowByY(rowOffsets, y));
    const dDown = r - src.r2, dUp = src.r1 - r, dRight = c - src.c2, dLeft = src.c1 - c;
    const best = Math.max(dDown, dUp, dRight, dLeft);
    if (best <= 0) return null;
    if (best === dDown) return { r1: src.r1, r2: r, c1: src.c1, c2: src.c2, dir: "down" };
    if (best === dUp) return { r1: r, r2: src.r2, c1: src.c1, c2: src.c2, dir: "up" };
    if (best === dRight) return { r1: src.r1, r2: src.r2, c1: src.c1, c2: c, dir: "right" };
    return { r1: src.r1, r2: src.r2, c1: c, c2: src.c2, dir: "left" };
}
function paintFillPreview(preview) {
    gridSpacer.querySelectorAll(".cell").forEach(el => {
        const rr = +el.dataset.r, cc = +el.dataset.c;
        el.classList.toggle("fill-preview", !!(preview && isInFillPreview(rr, cc)));
    });
}
fillHandle.addEventListener("mousedown", (e) => {
    if (state.drawing) return;
    e.preventDefault();
    e.stopPropagation();
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const src = getSelectionRange();
    // ⭐ Excel: chuột phải kéo fill-handle → menu tùy chọn fill tại ô thả
    if (e.button === 2) {
        state.fillingCtx = { src: { ...src }, preview: null };
        document.body.style.cursor = "crosshair";
        document.body.style.userSelect = "none";
        startEdgeScroll();
        return;
    }
    if (e.button !== 0) return;
    state.filling = { src: { ...src }, preview: null };
    document.body.style.cursor = "crosshair";
    document.body.style.userSelect = "none";
    startEdgeScroll();
});
// ⭐ Dblclick fill-handle: auto-fill xuống tới dòng dữ liệu kề bên (Excel)
fillHandle.addEventListener("dblclick", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const src = getSelectionRange();
    const hasData = (r, c) => {
        const v = getCellAt(s.cells, r, c);
        return v !== "" && v != null;
    };
    let maxR = src.r2;
    for (const cc of [src.c1 - 1, src.c2 + 1, src.c1, src.c2]) {
        if (cc < 0 || cc >= s.cols) continue;
        let r = src.r1;
        while (r < s.rows && hasData(r, cc)) r++;
        // r là dòng trống đầu tiên sau khối → khối dữ liệu kề dài tới r-1
        if (r - 1 > maxR) maxR = r - 1;
        if (maxR >= s.rows - 1) break;
    }
    if (maxR <= src.r2) {
        notify.toast("info", "Không có dữ liệu kề bên để fill", null, { id: "sheet-fill", duration: 2000 });
        return;
    }
    applyFill(src, { r1: src.r1, r2: maxR, c1: src.c1, c2: src.c2, dir: "down" });
});
document.addEventListener("mousemove", (e) => {
    if (state.filling) {
        trackMouse(e);
        const s = getActiveSheet(state.workbook);
        if (s) {
            state.filling.preview = fillPreviewFromPoint(s, state.filling.src, e.clientX, e.clientY);
            paintFillPreview(state.filling.preview);
        }
        return;
    }
    if (state.fillingCtx) {
        trackMouse(e);
        const s = getActiveSheet(state.workbook);
        if (s) {
            state.fillingCtx.preview = fillPreviewFromPoint(s, state.fillingCtx.src, e.clientX, e.clientY);
            paintFillPreview(state.fillingCtx.preview);
        }
    }
});
document.addEventListener("mouseup", (e) => {
    if (state.filling) {
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        const f = state.filling;
        state.filling = null;
        paintFillPreview(null);
        if (!f.preview) { stopEdgeScroll(); return; }
        applyFill(f.src, f.preview);
        stopEdgeScroll();
        return;
    }
    // ⭐ Excel: thả chuột phải sau khi kéo fill-handle → mở menu tùy chọn
    if (state.fillingCtx && e.button === 2) {
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        const fc = state.fillingCtx;
        state.fillingCtx = null;
        paintFillPreview(null);
        stopEdgeScroll();
        if (fc.preview) showFillOptionsAt(fc.src, fc.preview, e.clientX, e.clientY);
    }
});
// ⭐ Excel Auto-Fill Options — menu tại ô thả (chuột phải kéo fill-handle)
function showFillOptionsAt(src, tgt, x, y) {
    state._fillCtx = { src, tgt };
    showContextMenu(x, y, [
        { icon: "⧉", label: "Copy Cells", cmd: "fillCopy" },
        { icon: "↗", label: "Fill Series", cmd: "fillSeries" },
        { sep: true },
        { icon: SICON.palette, label: "Fill Formatting Only", cmd: "fillFormat" },
        { icon: SICON.hash, label: "Fill Without Formatting", cmd: "fillNoFormat" },
        { sep: true },
        { icon: SICON.bolt, label: "Flash Fill", cmd: "fillFlash" },
    ]);
}
// ⭐ Series detection cho fill: số cách đều / ngày cách đều → tiếp tục dãy, ngược lại copy lặp
function detectNumericStep(vals) {
    const nums = vals.map(v => (typeof v === "number" ? v : (typeof v === "string" && v.trim() !== "" && !isNaN(Number(v)) ? Number(v) : null)));
    if (nums.some(v => v == null || !Number.isFinite(v))) return null;
    if (nums.length === 1) return { step: 0, last: nums[0], isDate: false };
    const step = nums[1] - nums[0];
    for (let i = 2; i < nums.length; i++) {
        if (Math.abs((nums[i] - nums[i - 1]) - step) > 1e-9) return null;
    }
    return { step, last: nums[nums.length - 1], isDate: false };
}
function detectDateStep(vals) {
    const ts = vals.map(v => {
        if (v instanceof Date) return v.getTime();
        if (typeof v === "string") {
            const t = Date.parse(v);
            return Number.isFinite(t) ? t : null;
        }
        return null;
    });
    if (ts.some(v => v == null)) return null;
    if (ts.length === 1) return { step: 0, last: ts[0], isDate: true };
    const step = ts[1] - ts[0];
    for (let i = 2; i < ts.length; i++) {
        if (ts[i] - ts[i - 1] !== step) return null;
    }
    return { step, last: ts[ts.length - 1], isDate: true };
}
function seriesValue(info, k) {
    if (!info) return null;
    const v = info.last + info.step * k;
    if (info.isDate) return new Date(v).toISOString().slice(0, 10);
    return v;
}
function applyFill(src, tgt, mode = "auto") {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể điền dữ liệu")) return;
    const dirLabel = tgt.dir === "down" ? "xuống" : tgt.dir === "up" ? "lên" : tgt.dir === "right" ? "sang phải" : "sang trái";
    const modeLabel = mode === "copy" ? " · Copy Cells" : mode === "series" ? " · Fill Series"
        : mode === "format" ? " · Chỉ định dạng" : mode === "noformat" ? " · Không định dạng" : "";
    pushHistory(`Fill ${dirLabel}${modeLabel}`);
    const vertical = tgt.dir === "down" || tgt.dir === "up";
    const copyFormat = mode !== "noformat";
    const onlyFormat = mode === "format";
    // ⭐ Excel: fill mặc định copy CẢ định dạng nguồn (trước đây bỏ qua → mất format).
    const applyFormatAt = (r, c, srcR, srcC) => {
        if (!copyFormat) return;
        const f = getFormat(s, srcR, srcC);
        if (f) setFormat(s, r, c, { ...f });
        else if (s.formats) delete s.formats[makeAddr(r, c)];
    };
    const fillOne = (r, c, srcR, srcC) => {
        applyFormatAt(r, c, srcR, srcC);
        const raw = getCellAt(s.cells, srcR, srcC);
        if (raw == null || raw === "") { setCellAt(s.cells, r, c, ""); return; }
        if (isFormula(raw)) {
            setCellAt(s.cells, r, c, adjustFormula(raw, r - srcR, c - srcC));
        } else {
            setCellAt(s.cells, r, c, raw);
        }
    };
    if (vertical) {
        const srcH = src.r2 - src.r1 + 1;
        const range = tgt.dir === "down"
            ? { from: src.r2 + 1, to: tgt.r2, step: 1 }
            : { from: src.r1 - 1, to: tgt.r1, step: -1 };
        for (let c = src.c1; c <= src.c2; c++) {
            const colVals = [];
            for (let r = src.r1; r <= src.r2; r++) colVals.push(getCellAt(s.cells, r, c));
            const hasFormula = colVals.some(isFormula);
            const seq = hasFormula ? null : (detectNumericStep(colVals) || detectDateStep(colVals));
            let useSeries = !!seq && seq.step !== 0;
            if (mode === "copy" || mode === "format" || mode === "noformat") useSeries = false;
            else if (mode === "series" && seq && seq.step === 0) useSeries = false;
            let k = 1;
            for (let r = range.from; tgt.dir === "down" ? r <= range.to : r >= range.to; r += range.step, k++) {
                const srcR = src.r1 + (((r - src.r1) % srcH + srcH) % srcH);
                if (onlyFormat) {
                    applyFormatAt(r, c, srcR, c);
                } else if (useSeries) {
                    if (tgt.dir === "down") {
                        setCellAt(s.cells, r, c, seriesValue(seq, k));
                    } else {
                        // Tính ngược: giá trị = first - step*k
                        const first = seq.isDate ? Date.parse(colVals[0]) : Number(colVals[0]);
                        const pv = seq.isDate ? new Date(first - seq.step * k).toISOString().slice(0, 10) : first - seq.step * k;
                        setCellAt(s.cells, r, c, pv);
                    }
                    applyFormatAt(r, c, srcR, c);
                } else {
                    fillOne(r, c, srcR, c);
                }
            }
        }
    } else {
        const srcW = src.c2 - src.c1 + 1;
        const range = tgt.dir === "right"
            ? { from: src.c2 + 1, to: tgt.c2, step: 1 }
            : { from: src.c1 - 1, to: tgt.c1, step: -1 };
        for (let r = src.r1; r <= src.r2; r++) {
            const rowVals = [];
            for (let c = src.c1; c <= src.c2; c++) rowVals.push(getCellAt(s.cells, r, c));
            const hasFormula = rowVals.some(isFormula);
            const seq = hasFormula ? null : (detectNumericStep(rowVals) || detectDateStep(rowVals));
            let useSeries = !!seq && seq.step !== 0;
            if (mode === "copy" || mode === "format" || mode === "noformat") useSeries = false;
            else if (mode === "series" && seq && seq.step === 0) useSeries = false;
            let k = 1;
            for (let c = range.from; tgt.dir === "right" ? c <= range.to : c >= range.to; c += range.step, k++) {
                const srcC = src.c1 + (((c - src.c1) % srcW + srcW) % srcW);
                if (onlyFormat) {
                    applyFormatAt(r, c, r, srcC);
                } else if (useSeries) {
                    if (tgt.dir === "right") {
                        setCellAt(s.cells, r, c, seriesValue(seq, k));
                    } else {
                        const first = seq.isDate ? Date.parse(rowVals[0]) : Number(rowVals[0]);
                        const pv = seq.isDate ? new Date(first - seq.step * k).toISOString().slice(0, 10) : first - seq.step * k;
                        setCellAt(s.cells, r, c, pv);
                    }
                    applyFormatAt(r, c, r, srcC);
                } else {
                    fillOne(r, c, r, srcC);
                }
            }
        }
    }
    state.selection.anchor = { r: tgt.r1, c: tgt.c1 };
    state.selection.focus = { r: tgt.r2, c: tgt.c2 };
    state.lastFill = { src: { ...src }, tgt: { ...tgt } };
    invalidateFormulaCache();
    markDirty();
    render();
    const n = (tgt.r2 - tgt.r1 + 1) * (tgt.c2 - tgt.c1 + 1) - (src.r2 - src.r1 + 1) * (src.c2 - src.c1 + 1);
    notify.toast("ok", "Đã fill",
        `${dirLabel} — ${Math.max(0, n)} ô`,
        { id: "sheet-fill", duration: 4000, actions: [{ label: "Tùy chọn…", onClick: () => showFillOptions() }] });
}
// ⭐ Excel Ctrl+D — Fill Down: sao chép HÀNG ĐẦU của vùng chọn xuống dưới
// (luôn copy, KHÔNG tự kéo series — đúng chuẩn Excel).
function fillSelectionFromTop() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const sel = normRange(getSelectionRange());
    if (sel.r2 === sel.r1) {
        notify.toast("info", "Fill Down cần vùng chọn nhiều hơn 1 hàng", null, { id: "sheet-fill", duration: 2200 });
        return;
    }
    applyFill(
        { r1: sel.r1, r2: sel.r1, c1: sel.c1, c2: sel.c2 },
        { r1: sel.r1, r2: sel.r2, c1: sel.c1, c2: sel.c2, dir: "down" },
        "copy"
    );
}
// ⭐ Excel Ctrl+R — Fill Right: sao chép CỘT TRÁI của vùng chọn sang phải.
function fillSelectionFromLeft() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const sel = normRange(getSelectionRange());
    if (sel.c2 === sel.c1) {
        notify.toast("info", "Fill Right cần vùng chọn nhiều hơn 1 cột", null, { id: "sheet-fill", duration: 2200 });
        return;
    }
    applyFill(
        { r1: sel.r1, r2: sel.r2, c1: sel.c1, c2: sel.c1 },
        { r1: sel.r1, r2: sel.r2, c1: sel.c1, c2: sel.c2, dir: "right" },
        "copy"
    );
}
// ⭐ Excel Fill Up: sao chép HÀNG DƯỚI của vùng chọn lên trên.
function fillSelectionFromBottom() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const sel = normRange(getSelectionRange());
    if (sel.r2 === sel.r1) {
        notify.toast("info", "Fill Up cần vùng chọn nhiều hơn 1 hàng", null, { id: "sheet-fill", duration: 2200 });
        return;
    }
    applyFill(
        { r1: sel.r2, r2: sel.r2, c1: sel.c1, c2: sel.c2 },
        { r1: sel.r1, r2: sel.r2, c1: sel.c1, c2: sel.c2, dir: "up" },
        "copy"
    );
}
// ⭐ Excel Fill Left: sao chép CỘT PHẢI của vùng chọn sang trái.
function fillSelectionFromRight() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const sel = normRange(getSelectionRange());
    if (sel.c2 === sel.c1) {
        notify.toast("info", "Fill Left cần vùng chọn nhiều hơn 1 cột", null, { id: "sheet-fill", duration: 2200 });
        return;
    }
    applyFill(
        { r1: sel.r1, r2: sel.r2, c1: sel.c2, c2: sel.c2 },
        { r1: sel.r1, r2: sel.r2, c1: sel.c1, c2: sel.c2, dir: "left" },
        "copy"
    );
}
// ⭐ Excel: dropdown Fill (Editing group) — nối các lệnh fill sẵn có.
function openFillMenu(anchor) {
    const r = anchor.getBoundingClientRect();
    showContextMenu(r.left, r.bottom + 4, [
        { icon: SICON.arrowDown, label: "Xuống", cmd: "fillDown", key: "Ctrl+D" },
        { icon: SICON.arrowRight, label: "Sang phải", cmd: "fillRight", key: "Ctrl+R" },
        { icon: SICON.arrowUp, label: "Lên", cmd: "fillUp" },
        { icon: SICON.arrowLeft, label: "Sang trái", cmd: "fillLeft" },
        { sep: true },
        { icon: SICON.refresh, label: "Series…", cmd: "series" },
        { icon: SICON.bolt, label: "Flash Fill", cmd: "flashFill", key: "Ctrl+E" }
    ]);
}
const btnFillDown = $("btnFillDown");
if (btnFillDown) btnFillDown.addEventListener("click", () => fillSelectionFromTop());
const btnFillDropdown = $("btnFillDropdown");
if (btnFillDropdown) btnFillDropdown.addEventListener("click", () => openFillMenu(btnFillDropdown));
// ⭐ Excel: dropdown Gộp ô
function openMergeMenu(anchor) {
    const r = anchor.getBoundingClientRect();
    showContextMenu(r.left, r.bottom + 4, [
        { icon: SICON.grid, label: "Gộp ô & căn giữa", cmd: "mergeCenter" },
        { icon: SICON.grid, label: "Gộp ô", cmd: "mergeCells" },
        { icon: SICON.grid, label: "Gộp ngang", cmd: "mergeAcross" },
        { sep: true },
        { icon: SICON.close, label: "Bỏ gộp ô", cmd: "unmergeSel" }
    ]);
}
const btnMergeDropdown = $("btnMergeDropdown");
if (btnMergeDropdown) btnMergeDropdown.addEventListener("click", () => openMergeMenu(btnMergeDropdown));
// ⭐ Excel: dropdown Xóa (Clear)
function openClearMenu(anchor) {
    const r = anchor.getBoundingClientRect();
    showContextMenu(r.left, r.bottom + 4, [
        { icon: SICON.eraser, label: "Xóa tất cả", cmd: "clearAll" },
        { icon: SICON.palette, label: "Xóa định dạng", cmd: "clearFormats" },
        { icon: SICON.hash, label: "Xóa nội dung", cmd: "clearContents" },
        { icon: SICON.bookmark, label: "Xóa chú thích", cmd: "clearComments" }
    ]);
}
const btnClearAll = $("btnClearAll");
if (btnClearAll) btnClearAll.addEventListener("click", () => clearAllSelection());
const btnClearDropdown = $("btnClearDropdown");
if (btnClearDropdown) btnClearDropdown.addEventListener("click", () => openClearMenu(btnClearDropdown));
// ⭐ Excel: dropdown Chèn/Xóa ô-hàng-cột (Cells group)
function openInsertCellsMenu(anchor) {
    const r = anchor.getBoundingClientRect();
    showContextMenu(r.left, r.bottom + 4, [
        { icon: SICON.insert, label: "Chèn ô (dời phải)", cmd: "insCellsRight" },
        { icon: SICON.insert, label: "Chèn ô (dời xuống)", cmd: "insCellsDown" },
        { sep: true },
        { icon: SICON.insert, label: "Chèn hàng trên", cmd: "insRowAbove" },
        { icon: SICON.insert, label: "Chèn hàng dưới", cmd: "insRowBelow" },
        { icon: SICON.insert, label: "Chèn cột trái", cmd: "insColLeft" },
        { icon: SICON.insert, label: "Chèn cột phải", cmd: "insColRight" }
    ]);
}
const btnInsertCellsDropdown = $("btnInsertCellsDropdown");
if (btnInsertCellsDropdown) {
    btnInsertCellsDropdown.addEventListener("click", () => openInsertCellsMenu(btnInsertCellsDropdown));
}
function openDeleteCellsMenu(anchor) {
    const r = anchor.getBoundingClientRect();
    showContextMenu(r.left, r.bottom + 4, [
        { icon: SICON.delete, label: "Xóa ô (dồn trái)", cmd: "delCellsLeft" },
        { icon: SICON.delete, label: "Xóa ô (dồn lên)", cmd: "delCellsUp" },
        { sep: true },
        { icon: SICON.delete, label: "Xóa hàng", cmd: "delRows" },
        { icon: SICON.delete, label: "Xóa cột", cmd: "delCols" }
    ]);
}
const btnDeleteCellsDropdown = $("btnDeleteCellsDropdown");
if (btnDeleteCellsDropdown) {
    btnDeleteCellsDropdown.addEventListener("click", () => openDeleteCellsMenu(btnDeleteCellsDropdown));
}
// ⭐ Drag-move / Alt-drag-copy vùng (Excel: kéo viền di chuyển, Alt+kéo = copy)
function applyMove(src, dst, isCopy) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể di chuyển dữ liệu")) return;
    if (rangesEqual(normRange(src), normRange(dst))) { refreshSelection(); return; }
    for (const m of (s.mergeCells || [])) {
        try {
            const p = parseRange(m);
            const overlap = !(dst.r2 < p.r1 || dst.r1 > p.r2 || dst.c2 < p.c1 || dst.c1 > p.c2);
            const inSrc = !(src.r2 < p.r1 || src.r1 > p.r2 || src.c2 < p.c1 || src.c1 > p.c2);
            if ((overlap && !inSrc) || (inSrc && (src.r2 - src.r1 > 0 || src.c2 - src.c1 > 0))) {
                notify.toast("warn", "Vùng gộp ô — dùng Cut/Paste", null, { id: "sheet-move" });
                refreshSelection();
                return;
            }
        } catch {}
    }
    pushHistory(isCopy ? "Copy vùng (kéo)" : "Di chuyển vùng (kéo)");
    const h = src.r2 - src.r1, w = src.c2 - src.c1;
    const vals = [], fmts = [];
    for (let r = 0; r <= h; r++) {
        vals.push([]); fmts.push([]);
        for (let c = 0; c <= w; c++) {
            vals[r].push(getCellAt(s.cells, src.r1 + r, src.c1 + c));
            fmts[r].push(getFormat(s, src.r1 + r, src.c1 + c));
        }
    }
    if (dst.r2 >= s.rows) s.rows = dst.r2 + 1;
    if (dst.c2 >= s.cols) s.cols = dst.c2 + 1;
    for (let r = 0; r <= h; r++) {
        for (let c = 0; c <= w; c++) {
            const raw = vals[r][c];
            if (raw != null && raw !== "" && isFormula(raw)) {
                setCellAt(s.cells, dst.r1 + r, dst.c1 + c, adjustFormula(raw, dst.r1 - src.r1, dst.c1 - src.c1));
            } else {
                setCellAt(s.cells, dst.r1 + r, dst.c1 + c, raw ?? "");
            }
            if (fmts[r][c]) setFormat(s, dst.r1 + r, dst.c1 + c, { ...fmts[r][c] });
        }
    }
    if (!isCopy) {
        const dstN = normRange(dst);
        for (let r = src.r1; r <= src.r2; r++) {
            for (let c = src.c1; c <= src.c2; c++) {
                if (r >= dstN.r1 && r <= dstN.r2 && c >= dstN.c1 && c <= dstN.c2) continue;
                setCellAt(s.cells, r, c, "");
            }
        }
    }
    clearExtras();
    state.selection.anchor = { r: dst.r1, c: dst.c1 };
    state.selection.focus = { r: dst.r2, c: dst.c2 };
    state.cutRange = null;
    state.copyRange = null;
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", isCopy ? "Đã copy vùng" : "Đã di chuyển vùng",
        `${makeAddr(dst.r1, dst.c1)}:${makeAddr(dst.r2, dst.c2)}${isCopy ? " (Alt+kéo)" : ""}`,
        { id: "sheet-move", duration: 2000 });
}





// ============================================================
// EXCEL C — SERIES · FILL OPTIONS · FLASH FILL · MULTI-SORT
// ============================================================
function openSeriesDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể điền chuỗi")) return;
    (async () => {
    const type = await askChoice("Chuỗi số (Series)", "Chọn loại chuỗi:", [
        { value: "1", label: "Tuyến tính (step)" },
        { value: "2", label: "Cấp số nhân (growth)" },
        { value: "3", label: "Ngày (mỗi ngày)" },
        { value: "4", label: "Ngày làm việc (bỏ T7/CN)" }
    ], "1");
    if (!type) return;
    const stepRaw = await askText("Chuỗi số", "Bước nhảy (step):", "1");
    if (stepRaw == null) return;
    const stopRaw = await showPrompt({
        title: "Chuỗi số",
        label: "Giá trị dừng (trống = tới cuối vùng chọn):",
        value: ""
    });
    if (stopRaw == null) return;
    const step = Number(stepRaw) || 1;
    const stop = stopRaw.trim() === "" ? null : Number(stopRaw);
    const { r1, r2, c1, c2 } = getSelectionRange();
    pushHistory("Điền chuỗi (Series)");
    const startCell = getCellAt(s.cells, r1, c1);
    let cur = typeof startCell === "number" ? startCell : Number(startCell);
    if (!Number.isFinite(cur)) cur = 0;
    let dayMs = 86400000;
    let curDate = Date.parse(String(startCell));
    const useDate = (type === "3" || type === "4") && Number.isFinite(curDate);
    const vertical = (r2 - r1) >= (c2 - c1);
    if (vertical) {
        for (let r = r1; r <= r2; r++) {
            for (let c = c1; c <= c2; c++) {
                let v;
                const k = (r - r1) + (c - c1) * (r2 - r1 + 1);
                if (useDate) {
                    let d = curDate;
                    let added = 0, n = k;
                    while (added < n) {
                        d += dayMs;
                        const dow = new Date(d).getDay();
                        if (type === "4" && (dow === 0 || dow === 6)) continue;
                        added++;
                    }
                    v = new Date(d).toISOString().slice(0, 10);
                } else if (type === "2") v = cur * Math.pow(step, k);
                else v = cur + step * k;
                if (stop != null && typeof v === "number" && ((step > 0 && v > stop) || (step < 0 && v < stop))) break;
                setCellAt(s.cells, r, c, v);
            }
        }
    } else {
        for (let c = c1; c <= c2; c++) {
            for (let r = r1; r <= r2; r++) {
                const k = (c - c1) + (r - r1) * (c2 - c1 + 1);
                let v;
                if (useDate) v = new Date(curDate + k * dayMs).toISOString().slice(0, 10);
                else if (type === "2") v = cur * Math.pow(step, k);
                else v = cur + step * k;
                if (stop != null && typeof v === "number" && ((step > 0 && v > stop) || (step < 0 && v < stop))) break;
                setCellAt(s.cells, r, c, v);
            }
        }
    }
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", "Đã điền chuỗi", null, { id: "sheet-series", duration: 2000 });
    })();
}
function showFillOptions() {
    // ⭐ Auto-Fill Options: chọn lại cách fill vừa thực hiện (copy/series/giá trị/định dạng)
    const lf = state.lastFill;
    if (!lf) return;
    (async () => {
    const choice = await askChoice("Tùy chọn Auto-Fill", "Chọn cách điền:", [
        { value: "1", label: "Copy ô" },
        { value: "2", label: "Điền chuỗi (series nếu là số/ngày)" },
        { value: "3", label: "Chỉ giá trị (không định dạng)" },
        { value: "4", label: "Chỉ định dạng (không đổi giá trị)" }
    ], "1");
    if (!choice) return;
    undo();
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    if (choice === "4") {
        pushHistory("Fill chỉ định dạng");
        const { src, tgt } = lf;
        for (let r = tgt.r1; r <= tgt.r2; r++) {
            for (let c = tgt.c1; c <= tgt.c2; c++) {
                if (r >= src.r1 && r <= src.r2 && c >= src.c1 && c <= src.c2) continue;
                const h = src.r2 - src.r1 + 1, w = src.c2 - src.c1 + 1;
                const sr = src.r1 + (((r - src.r1) % h + h) % h);
                const sc = src.c1 + (((c - src.c1) % w + w) % w);
                const f = getFormat(s, sr, sc);
                if (f) setFormat(s, r, c, { ...f });
            }
        }
        markDirty();
        render();
    } else if (choice === "3") {
        pushHistory("Fill chỉ giá trị");
        const { src, tgt } = lf;
        for (let r = tgt.r1; r <= tgt.r2; r++) {
            for (let c = tgt.c1; c <= tgt.c2; c++) {
                if (r >= src.r1 && r <= src.r2 && c >= src.c1 && c <= src.c2) continue;
                const h = src.r2 - src.r1 + 1, w = src.c2 - src.c1 + 1;
                const sr = src.r1 + (((r - src.r1) % h + h) % h);
                const sc = src.c1 + (((c - src.c1) % w + w) % w);
                const raw = getCellAt(s.cells, sr, sc);
                setCellAt(s.cells, r, c, (typeof raw === "number" || typeof raw === "string" || typeof raw === "boolean") ? raw : (raw ?? ""));
            }
        }
        invalidateFormulaCache();
        markDirty();
        render();
    } else {
        applyFill(lf.src, lf.tgt);
    }
    })();
}
function doFlashFill() {
    // ⭐ Flash Fill cơ bản: học pattern từ 1-2 ô mẫu phía trên (tách từ, số, hoa/thường)
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể Flash Fill")) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    if (c1 !== c2) {
        notify.toast("warn", "Flash Fill cần 1 cột duy nhất", null, { id: "sheet-flash" });
        return;
    }
    const c = c1;
    const exEnd = r1 - 1;
    const examples = [];
    for (let r = exEnd; r >= 0 && examples.length < 2; r--) {
        const v = getCellAt(s.cells, r, c);
        if (v !== "" && v != null) { examples.unshift({ r, v: String(v) }); }
        else if (examples.length) break;
    }
    if (!examples.length) {
        notify.toast("warn", "Cần ít nhất 1 ô mẫu phía trên", null, { id: "sheet-flash" });
        return;
    }
    // Nguồn: cột trái kề bên (pattern tách chuỗi) hoặc chính cột này
    const srcC = c > 0 ? c - 1 : c;
    const srcOf = (ex) => String(getCellAt(s.cells, ex.r, srcC) ?? "");
    const pats = detectFlashPattern(examples.map(e => e.v), examples.map(srcOf));
    if (!pats) {
        notify.toast("warn", "Không nhận diện được pattern", null, { id: "sheet-flash" });
        return;
    }
    pushHistory("Flash Fill");
    let n = 0;
    for (let r = r1; r <= r2; r++) {
        const src = String(getCellAt(s.cells, r, srcC) ?? "");
        if (!src) continue;
        setCellAt(s.cells, r, c, applyFlashPattern(src, pats));
        n++;
    }
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", `Flash Fill: ${n} ô (${pats.kind})`, null, { id: "sheet-flash", duration: 2500 });
}
function detectFlashPattern(exVals, srcVals) {
    const pairs = exVals.map((v, i) => [srcVals[i] ?? "", v]);
    if (pairs.some(([a]) => !a)) return null;
    const first = (a) => a.trim().split(/\s+/)[0] || "";
    const last = (a) => { const t = a.trim().split(/\s+/); return t[t.length - 1] || ""; };
    const nums = (a) => (a.match(/\d+/g) || []).join(" ");
    const upper = (a) => a.toUpperCase();
    const lower = (a) => a.toLowerCase();
    /** @type {[string, function][]} */
    const cands = [
        ["first", first], ["last", last], ["numbers", nums],
        ["upper", upper], ["lower", lower],
    ];
    for (const [kind, fn] of cands) {
        if (pairs.every(([a, b]) => fn(a) === b)) return { kind, fn: kind };
    }
    // Tách theo dấu phân cách chung (VD "a@x.com" → "a")
    const delims = [",", ";", "|", "/", "-", "_", "@", " "];
    for (const d of delims) {
        for (const part of [0, 1]) {
            const fn = (a) => (a.split(d)[part] || "").trim();
            if (pairs.every(([a, b]) => fn(a) === b && b !== "")) return { kind: `split"${d}"[${part}]`, delim: d, part };
        }
    }
    return null;
}
function applyFlashPattern(src, pats) {
    if (pats.delim != null) return (src.split(pats.delim)[pats.part] || "").trim();
    if (pats.fn === "first") return src.trim().split(/\s+/)[0] || "";
    if (pats.fn === "last") { const t = src.trim().split(/\s+/); return t[t.length - 1] || ""; }
    if (pats.fn === "numbers") return (src.match(/\d+/g) || []).join(" ");
    if (pats.fn === "upper") return src.toUpperCase();
    if (pats.fn === "lower") return src.toLowerCase();
    return src;
}
function openMultiSortDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    (async () => {
    const colOptions = [{ value: "", label: "— Bỏ qua —" }];
    for (let c = 0; c < s.cols; c++) {
        colOptions.push({ value: String(c), label: `${numToCol(c)} (cột ${c})` });
    }
    const lv = [];
    for (let i = 0; i < 3; i++) {
        const colRaw = await askChoice(
            `Sắp xếp cấp ${i + 1}`,
            "Chọn cột (bỏ qua để dừng):",
            colOptions,
            i === 0 ? String(state.selection.focus.c) : ""
        );
        if (colRaw == null || colRaw === "") break;
        const col = clamp(parseInt(colRaw, 10) || 0, 0, s.cols - 1);
        const dir = await askChoice(
            `Cấp ${i + 1}`,
            `Cột ${numToCol(col)} — hướng sắp xếp:`,
            [
                { value: "asc", label: "A → Z (tăng)" },
                { value: "desc", label: "Z → A (giảm)" }
            ], "asc"
        );
        if (dir == null) break;
        lv.push({ col, dir });
    }
    if (!lv.length) return;
    const startRow = s.hasHeader ? 1 : 0;
    pushHistory(`Sort ${lv.length} cấp`);
    const rows = [];
    for (let r = startRow; r < s.rows; r++) {
        const cells = [];
        for (let c = 0; c < s.cols; c++) cells.push(getCellAt(s.cells, r, c));
        rows.push({ cells, orig: r });
    }
    rows.sort((a, b) => {
        for (const { col, dir } of lv) {
            const k = compareValues(a.cells[col], b.cells[col]);
            if (k !== 0) return dir === "asc" ? k : -k;
        }
        return 0;
    });
    for (let i = 0; i < rows.length; i++) {
        for (let c = 0; c < s.cols; c++) setCellAt(s.cells, startRow + i, c, rows[i].cells[c]);
    }
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", `Sort ${lv.length} cấp xong`, `${rows.length} hàng`, { id: "sheet-sort", duration: 2500 });
    })();
}






// ============================================================
// SORT

// ============================================================





// ============================================================
// CONTEXT MENU (với submenu)
// ============================================================
let _ctxOpen = false;
let _submenuEl = null;
let _submenuParent = null;
let _submenuCloseTimer = null;

function ensureSubmenuEl() {
    if (_submenuEl) return _submenuEl;
    _submenuEl = document.createElement("div");
    _submenuEl.className = "ctx-submenu";
    _submenuEl.hidden = true;
    document.body.appendChild(_submenuEl);
    return _submenuEl;
}

function closeSubmenu() {
    if (_submenuCloseTimer) { clearTimeout(_submenuCloseTimer); _submenuCloseTimer = null; }
    if (_submenuEl) _submenuEl.hidden = true;
    if (_submenuParent) _submenuParent.classList.remove("open");
    _submenuParent = null;
}

function scheduleCloseSubmenu() {
    if (_submenuCloseTimer) clearTimeout(_submenuCloseTimer);
    _submenuCloseTimer = setTimeout(() => {
        closeSubmenu();
        _submenuCloseTimer = null;
    }, 180);
}

function renderSubmenuItems(items) {
    // Flyout dạng lưới (Paste Options — Excel 365).
    if (items.grid) {
        let html = `<div class="ctx-grid-inner">`;
        for (const it of items) {
            if (it.sep) { html += `<div class="ctx-grid-sep"></div>`; continue; }
            if (it.hidden) continue;
            const cls = ["ctx-grid-item"];
            if (it.disabled) cls.push("disabled");
            html += `<div class="${cls.join(" ")}" data-cmd="${esc(it.cmd || "")}">
                <span class="ctx-grid-icon">${it.icon || ""}</span>
                <span class="ctx-grid-label">${esc(it.label)}</span>
            </div>`;
        }
        html += `</div>`;
        return html;
    }
    let html = "";
    for (const it of items) {
        if (it.sep) { html += `<div class="ctx-sep"></div>`; continue; }
        if (it.header) { html += `<div class="ctx-header">${esc(it.header)}</div>`; continue; }
        if (it.hidden) continue;
        const cls = ["ctx-item"];
        if (it.disabled) cls.push("disabled");
        const rightSide = `<span class="ctx-key">${esc(it.key || "")}</span>`;
        html += `<div class="${cls.join(" ")}" data-cmd="${esc(it.cmd || "")}">
            <span class="ctx-icon">${it.icon || ""}</span>
            <span class="ctx-label">${esc(it.label)}</span>
            ${rightSide}
        </div>`;
    }
    return html;
}

function positionSubmenu(el, parentEl) {
    const pRect = parentEl.getBoundingClientRect();
    const sRect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = pRect.right - 2;
    if (left + sRect.width > vw - 4) {
        left = pRect.left - sRect.width + 2;
    }
    let top = pRect.top - 5;
    if (top + sRect.height > vh - 4) {
        top = Math.max(4, vh - sRect.height - 4);
    }
    if (top < 4) top = 4;
    if (left < 4) left = 4;

    el.style.left = left + "px";
    el.style.top = top + "px";
}

function openSubmenu(parentEl, items) {
    if (_submenuCloseTimer) { clearTimeout(_submenuCloseTimer); _submenuCloseTimer = null; }

    const el = ensureSubmenuEl();
    if (_submenuParent === parentEl && !el.hidden) return;

    if (_submenuParent && _submenuParent !== parentEl) {
        _submenuParent.classList.remove("open");
    }

    el.innerHTML = renderSubmenuItems(items);

    el.querySelectorAll(".ctx-item, .ctx-grid-item").forEach(itemEl => {
        itemEl.addEventListener("click", (e) => {
            e.stopPropagation();
            const cmd = itemEl.dataset.cmd;
            hideContextMenu();
            handleContextCmd(cmd);
        });
    });

    el.hidden = false;
    positionSubmenu(el, parentEl);

    parentEl.classList.add("open");
    _submenuParent = parentEl;

    el.onmouseenter = () => {
        if (_submenuCloseTimer) { clearTimeout(_submenuCloseTimer); _submenuCloseTimer = null; }
    };
    el.onmouseleave = () => scheduleCloseSubmenu();
}

function showContextMenu(x, y, items) {
    closeSubmenu();

    let html = "";
    for (const it of items) {
        if (it.search) { html += `<div class="ctx-search"><input type="text" id="ctxSearch" placeholder="Search the menus" autocomplete="off" spellcheck="false"></div>`; continue; }
        if (it.header) { html += `<div class="ctx-header">${esc(it.header)}</div>`; continue; }
        if (it.inline) { html += `<div class="ctx-inline">` + it.inline.map(x => `<button type="button" class="ctx-inline-item${x.disabled ? " disabled" : ""}" data-cmd="${esc(x.cmd || "")}" title="${esc(x.label)}">${x.icon || ""}</button>`).join("") + `</div>`; continue; }
        if (it.sep) { html += `<div class="ctx-sep"></div>`; continue; }
        if (it.hidden) continue;
        const cls = ["ctx-item"];
        if (it.disabled) cls.push("disabled");
        if (it.submenu) cls.push("has-submenu");
        const rightSide = it.submenu
            ? `<span class="ctx-arrow">▸</span>`
            : `<span class="ctx-key">${esc(it.key || "")}</span>`;
        html += `<div class="${cls.join(" ")}" data-cmd="${esc(it.cmd || "")}">
            <span class="ctx-icon">${it.icon || ""}</span>
            <span class="ctx-label">${esc(it.label)}</span>
            ${rightSide}
        </div>`;
    }
    ctxMenu.innerHTML = html;
    ctxMenu.hidden = false;
    _ctxOpen = true;

    const mw = ctxMenu.offsetWidth, mh = ctxMenu.offsetHeight;
    ctxMenu.style.left = clamp(x, 4, window.innerWidth - mw - 4) + "px";
    ctxMenu.style.top = clamp(y, 4, window.innerHeight - mh - 4) + "px";

    const flatItems = items.filter(it => !it.sep && !it.hidden);
    const bindable = flatItems.filter(it => !it.search && !it.header && !it.inline);
    let idx = 0;
    ctxMenu.querySelectorAll(".ctx-item").forEach(el => {
        const it = bindable[idx++];
        if (!it) return;

        if (it.submenu) {
            el.addEventListener("mouseenter", () => {
                if (it.disabled) return;
                openSubmenu(el, it.submenu);
            });
            el.addEventListener("mouseleave", () => {
                scheduleCloseSubmenu();
            });
            el.addEventListener("click", (e) => {
                e.stopPropagation();
                if (it.disabled) return;
                // Vừa có submenu vừa có cmd (vd "Dán") → click chạy cmd (giữ hành
                // vi cũ: click = hành động chính), hover đã mở flyout Excel.
                if (it.cmd) { hideContextMenu(); handleContextCmd(it.cmd); return; }
                if (_submenuParent === el && _submenuEl && !_submenuEl.hidden) {
                    closeSubmenu();
                } else {
                    openSubmenu(el, it.submenu);
                }
            });
            return;
        }

        el.addEventListener("mouseenter", () => {
            if (_submenuParent) closeSubmenu();
        });
        el.addEventListener("click", (e) => {
            e.stopPropagation();
            const cmd = el.dataset.cmd;
            hideContextMenu();
            if (typeof it.run === "function") { it.run(); return; }
            handleContextCmd(cmd);
        });
    });

    // Inline Paste Options (hàng icon dưới nhãn "Dán tuỳ chọn")
    ctxMenu.querySelectorAll(".ctx-inline-item").forEach(el => {
        el.addEventListener("click", (e) => {
            e.stopPropagation();
            if (el.classList.contains("disabled")) return;
            const cmd = el.dataset.cmd;
            hideContextMenu();
            handleContextCmd(cmd);
        });
    });

    // Search the menus (Excel 2021) — lọc mục theo từ khoá
    const searchEl = ctxMenu.querySelector("#ctxSearch");
    if (searchEl) {
        searchEl.addEventListener("input", () => {
            const q = searchEl.value.trim().toLowerCase();
            ctxMenu.querySelectorAll(".ctx-item").forEach(el => {
                const label = (el.querySelector(".ctx-label")?.textContent || "").toLowerCase();
                el.style.display = (!q || label.includes(q)) ? "" : "none";
            });
            ctxMenu.querySelectorAll(".ctx-sep, .ctx-header, .ctx-inline").forEach(el => { el.style.display = q ? "none" : ""; });
        });
        setTimeout(() => { try { searchEl.focus(); } catch {} }, 0);
    }
}

function hideContextMenu() {
    if (!_ctxOpen) return;
    closeSubmenu();
    ctxMenu.hidden = true;
    _ctxOpen = false;
    hideMiniToolbar();
}






// ============================================================
// ⭐ Excel 365 MINI TOOLBAR — xuất hiện cùng menu chuột phải
//   Tái dùng nguyên các hàm định dạng hiện có (không nhân bản logic).
// ============================================================
const MINI_SVG = {
    alignLeft: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><line x1="1" y1="3" x2="15" y2="3" stroke="currentColor" stroke-width="1.5"/><line x1="1" y1="7" x2="10" y2="7" stroke="currentColor" stroke-width="1.5"/><line x1="1" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5"/></svg>',
    alignCenter: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><line x1="1" y1="3" x2="15" y2="3" stroke="currentColor" stroke-width="1.5"/><line x1="3" y1="7" x2="13" y2="7" stroke="currentColor" stroke-width="1.5"/><line x1="2" y1="11" x2="14" y2="11" stroke="currentColor" stroke-width="1.5"/></svg>',
    alignRight: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><line x1="1" y1="3" x2="15" y2="3" stroke="currentColor" stroke-width="1.5"/><line x1="6" y1="7" x2="15" y2="7" stroke="currentColor" stroke-width="1.5"/><line x1="3" y1="11" x2="15" y2="11" stroke="currentColor" stroke-width="1.5"/></svg>',
    borders: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="14" height="14" rx="1" stroke="currentColor" stroke-width="1.2"/><line x1="8" y1="1" x2="8" y2="15" stroke="currentColor" stroke-width="1"/><line x1="1" y1="8" x2="15" y2="8" stroke="currentColor" stroke-width="1"/></svg>',
    merge: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="14" height="14" rx="1" stroke="currentColor" stroke-width="1.2"/><path d="M4 8h8M8 4v8" stroke="currentColor" stroke-width="1.4"/></svg>',
    painter: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="9" height="5" rx="1" stroke="currentColor" stroke-width="1.3"/><path d="M6.5 7v2.5H4.5V14h4V9.5H7V7" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>',
    clearFmt: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.5"/></svg>',
    paste: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="2.5" width="9" height="11" rx="1.3"/><path d="M6 1.6h4v2H6z"/><path d="M6 7h4M6 9.6h4"/></svg>',
    cut: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="4.5" cy="12" r="1.9"/><circle cx="11.5" cy="12" r="1.9"/><path d="M6 10.5L12.5 4M10 10.5L3.5 4"/></svg>',
    copy: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="7.5" height="7.5" rx="1.2"/><path d="M10.5 6V4a1.4 1.4 0 0 0-1.4-1.4H4.4A1.4 1.4 0 0 0 3 4v4.7A1.4 1.4 0 0 0 4.4 10H6"/></svg>',
    fill: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l5-5 4.5 4.5-5 5z"/><path d="M5.5 6L4 4.5"/><path d="M13 10.2c.8 1.1 1.2 1.7 1.2 2.3a1.2 1.2 0 0 1-2.4 0c0-.6.4-1.2 1.2-2.3z" fill="currentColor" stroke="none"/></svg>'
};
let _miniEl = null;
function ensureMiniToolbar() {
    if (_miniEl) return _miniEl;
    _miniEl = document.createElement("div");
    _miniEl.className = "mini-toolbar";
    _miniEl.hidden = true;
    renderMiniToolbar(_miniEl);
    // Giữ nguyên vùng chọn khi bấm nút (không để mousedown vào grid).
    _miniEl.addEventListener("mousedown", (e) => { e.preventDefault(); e.stopPropagation(); });
    _miniEl.addEventListener("click", (e) => {
        const b = e.target.closest(".mini-btn");
        if (!b || b.classList.contains("disabled")) return;
        const s = getActiveSheet(state.workbook);
        if (!s || s.isDoc) return;
        e.preventDefault();
        e.stopPropagation();
        runCommand(b.dataset.mini, b);
        refreshMiniToolbar();
    });
    document.body.appendChild(_miniEl);
    return _miniEl;
}
function showMiniToolbar(x, y) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) { hideMiniToolbar(); return; }
    const el = ensureMiniToolbar();
    el.hidden = false;
    refreshMiniToolbar();
    const w = el.offsetWidth, h = el.offsetHeight;
    const left = clamp(x, 4, Math.max(4, window.innerWidth - w - 4));
    let top = y - h - 8;
    if (top < 4) top = Math.min(window.innerHeight - h - 4, y + 34);
    el.style.left = left + "px";
    el.style.top = Math.max(4, top) + "px";
}
function hideMiniToolbar() {
    if (_miniEl) _miniEl.hidden = true;
}
function refreshMiniToolbar() {
    if (!_miniEl || _miniEl.hidden) return;
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const fmt = getFormat(s, state.selection.focus.r, state.selection.focus.c) || {};
    const on = (id, v) => {
        const b = _miniEl.querySelector(`[data-mini="${id}"]`);
        if (b) b.classList.toggle("active", !!v);
    };
    on("bold", fmt.bold);
    on("italic", fmt.italic);
    on("underline", fmt.underline);
    on("strike", fmt.strike);
    on("alignleft", fmt.align === "left");
    on("aligncenter", fmt.align === "center");
    on("alignright", fmt.align === "right");
    on("percent", fmt.percent);
    on("comma", fmt.comma);
    const cbar = _miniEl.querySelector('[data-mini-bar="color"]');
    if (cbar) { cbar.style.background = fmt.color || "transparent"; cbar.style.borderColor = fmt.color ? "transparent" : "var(--text-4)"; }
    const bbar = _miniEl.querySelector('[data-mini-bar="bg"]');
    if (bbar) { bbar.style.background = fmt.bg || "transparent"; bbar.style.borderColor = fmt.bg ? "transparent" : "var(--text-4)"; }
}
function bumpDecimals(delta) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const fmt = getFormat(s, state.selection.focus.r, state.selection.focus.c) || {};
    const cur = Number.isInteger(fmt.decimals) ? fmt.decimals : 0;
    applyFormat({ decimals: clamp(cur + delta, 0, 6) });
}
// ⭐ P7b: mini toolbar lấy nội dung + handler từ Command Registry.
const MINI_TEXT = (t) => `<span class="mini-glyph">${t}</span>`;
registerCommands([
    { id: "paste", label: "Dán", title: "Dán (Ctrl+V)", icon: MINI_SVG.paste, excelTab: "mini", excelGroup: "Clipboard", order: 10, handler: () => doPaste() },
    { id: "cut", label: "Cắt", title: "Cắt (Ctrl+X)", icon: MINI_SVG.cut, excelTab: "mini", excelGroup: "Clipboard", order: 20, handler: () => doCut() },
    { id: "copy", label: "Sao chép", title: "Sao chép (Ctrl+C)", icon: MINI_SVG.copy, excelTab: "mini", excelGroup: "Clipboard", order: 30, handler: () => doCopy() },
    { id: "painter", label: "Sao chép định dạng", icon: MINI_SVG.painter, excelTab: "mini", excelGroup: "Clipboard", order: 40, handler: () => startPaintFormat(false) },

    { id: "bold", label: "Đậm", title: "Đậm (Ctrl+B)", icon: MINI_TEXT("<b>B</b>"), excelTab: "mini", excelGroup: "Font", order: 50, miniText: true, handler: () => toggleFormatBool("bold") },
    { id: "italic", label: "Nghiêng", title: "Nghiêng (Ctrl+I)", icon: MINI_TEXT("<i>I</i>"), excelTab: "mini", excelGroup: "Font", order: 60, miniText: true, handler: () => toggleFormatBool("italic") },
    { id: "underline", label: "Gạch chân", title: "Gạch chân (Ctrl+U)", icon: MINI_TEXT("<u>U</u>"), excelTab: "mini", excelGroup: "Font", order: 70, miniText: true, handler: () => toggleFormatBool("underline") },
    { id: "strike", label: "Gạch ngang", icon: MINI_TEXT("<s>S</s>"), excelTab: "mini", excelGroup: "Font", order: 80, miniText: true, handler: () => toggleFormatBool("strike") },

    { id: "fontcolor", label: "Màu chữ", icon: "A", bar: "color", excelTab: "mini", excelGroup: "Colors", order: 90, handler: (btn) => openColorPopup("text", btn, applyFontColor) },
    { id: "fillcolor", label: "Màu nền", icon: MINI_SVG.fill, bar: "bg", excelTab: "mini", excelGroup: "Colors", order: 100, handler: (btn) => openColorPopup("fill", btn, applyFillColor) },
    { id: "borders", label: "Viền", icon: MINI_SVG.borders, excelTab: "mini", excelGroup: "Colors", order: 110, handler: (btn) => openExcelBorderGallery(btn) },

    { id: "alignleft", label: "Căn trái", icon: MINI_SVG.alignLeft, excelTab: "mini", excelGroup: "Alignment", order: 120, handler: () => applyFormat({ align: "left" }) },
    { id: "aligncenter", label: "Căn giữa", icon: MINI_SVG.alignCenter, excelTab: "mini", excelGroup: "Alignment", order: 130, handler: () => applyFormat({ align: "center" }) },
    { id: "alignright", label: "Căn phải", icon: MINI_SVG.alignRight, excelTab: "mini", excelGroup: "Alignment", order: 140, handler: () => applyFormat({ align: "right" }) },

    { id: "merge", label: "Gộp ô & căn giữa", icon: MINI_SVG.merge, excelTab: "mini", excelGroup: "Merge", order: 150, handler: () => { mergeSelection(); applyFormat({ align: "center" }); } },

    { id: "percent", label: "Định dạng phần trăm", icon: MINI_TEXT("%"), excelTab: "mini", excelGroup: "Number", order: 160, miniText: true, handler: () => $("fmtPercent")?.click() },
    { id: "comma", label: "Dấu phân cách hàng nghìn", icon: MINI_TEXT(","), excelTab: "mini", excelGroup: "Number", order: 170, miniText: true, handler: () => $("fmtComma")?.click() },
    { id: "decdec", label: "Giảm số thập phân", icon: MINI_TEXT(".0←"), excelTab: "mini", excelGroup: "Number", order: 180, miniText: true, handler: () => bumpDecimals(-1) },
    { id: "decinc", label: "Tăng số thập phân", icon: MINI_TEXT(".0→"), excelTab: "mini", excelGroup: "Number", order: 190, miniText: true, handler: () => bumpDecimals(1) },

    { id: "clearfmt", label: "Xóa định dạng", icon: MINI_SVG.clearFmt, excelTab: "mini", excelGroup: "Clear", order: 200, handler: () => $("fmtClear")?.click() }
]);

document.addEventListener("mousedown", (e) => {
    if (!_ctxOpen) return;
    if (e.target.closest("#ctxMenu")) return;
    if (e.target.closest(".ctx-submenu")) return;
    if (e.target.closest("#miniToolbar")) return;   // thao tác mini toolbar giữ menu mở
    if (e.target.closest(".pop-menu")) return;       // popup màu/viền thuộc ngữ cảnh menu
    hideContextMenu();
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && _ctxOpen) { e.preventDefault(); hideContextMenu(); }
}, true);
gridScroll.addEventListener("scroll", hideContextMenu);
window.addEventListener("blur", hideContextMenu);

gridScroll.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const cell = e.target.closest(".cell");
    if (!cell) return;
    const r = parseInt(cell.dataset.r, 10);
    const c = parseInt(cell.dataset.c, 10);
    if (!isInSelection(r, c)) {
        if (!(e.ctrlKey || e.metaKey)) clearExtras();
        state.selection.anchor = { r, c };
        state.selection.focus = { r, c };
        refreshSelection();
    }
    showMiniToolbar(e.clientX, e.clientY);
    showContextMenu(e.clientX, e.clientY, buildMenu("cell"));
    // Excel: mini toolbar nằm TRÊN context menu. Nếu không đủ chỗ phía trên
    // thì đẩy menu xuống để toolbar luôn nằm trên (không đè lên hàng menu).
    const _th = (_miniEl && !_miniEl.hidden) ? _miniEl.offsetHeight : 0;
    if (_th) {
        let _mr = ctxMenu.getBoundingClientRect();
        let _top = _mr.top - _th - 6;
        if (_top < 4) {
            const _newTop = 4 + _th + 6;
            ctxMenu.style.top = clamp(_newTop, 4, window.innerHeight - ctxMenu.offsetHeight - 4) + "px";
            _mr = ctxMenu.getBoundingClientRect();
            _top = Math.max(4, _mr.top - _th - 6);
        }
        _miniEl.style.left = clamp(e.clientX, 4, Math.max(4, window.innerWidth - _miniEl.offsetWidth - 4)) + "px";
        _miniEl.style.top = _top + "px";
    }
});
function isInSelection(r, c) {
    return isInAnySelection(r, c);
}

// Icon đơn sắc (line style) mô phỏng Excel 365 — dùng currentColor.

tabListEl.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const tab = e.target.closest(".sheet-tab");
    if (!tab) return;
    const name = tab.dataset.sheet;
    if (name !== state.workbook.activeSheet) switchSheet(name);
    showContextMenu(e.clientX, e.clientY, buildMenu("sheetTab", { name }));
});

function setActiveTabColor(color) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const hex = /^#[0-9a-f]{6}$/i.test(String(color || "")) ? color : "";
    pushHistory(`Màu tab ${s.name}`);
    if (hex) s.tabColor = hex;
    else delete s.tabColor;
    markDirty();
    render();
    notify.toast("ok", hex ? "Đã đổi màu tab" : "Đã bỏ màu tab", s.name,
        { id: "sheet-tab-color", duration: 2200 });
}

function handleContextCmd(cmd) {
    if (cmd.startsWith("tabColor:")) { setActiveTabColor(cmd.slice(9)); return; }
    switch (cmd) {
        case "cut": doCut(); return;
        case "copy": doCopy(); return;
        case "paste": doPaste(); return;
        case "pasteSpecial": openPasteSpecialDialog(); return;
        case "pickDropdown": {
            const { r, c } = state.selection.focus;
            const cellEl = gridSpacer.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
            const rect = cellEl ? cellEl.getBoundingClientRect() : { left: 100, bottom: 100 };
            showValidationDropdown(r, c, rect.left, rect.bottom + 2);
            return;
        }
        case "insRowAbove": $("btnInsertRowAbove").click(); return;
        case "insRowBelow": $("btnInsertRowBelow").click(); return;
        case "insColLeft": $("btnInsertColLeft").click(); return;
        case "insColRight": $("btnInsertColRight").click(); return;
        case "insCellsRight": insertCellsShift("right"); return;
        case "insCellsDown": insertCellsShift("down"); return;
        case "delCellsLeft": deleteCellsShift("left"); return;
        case "delCellsUp": deleteCellsShift("up"); return;
        case "delRows": $("btnDeleteRow").click(); return;
        case "delCols": $("btnDeleteCol").click(); return;
        case "hideRows": $("btnHideRows")?.click(); return;
        case "hideCols": $("btnHideCols")?.click(); return;
        case "showRowsInSel": unhideRowsInSelection(); return;
        case "showColsInSel": unhideColsInSelection(); return;
        case "unhideHere": {
            const p = state._unhidePending;
            state._unhidePending = null;
            if (p?.type === "cols") unhideColsRange(p.a, p.b);
            else if (p?.type === "rows") unhideRowsRange(p.a, p.b);
            return;
        }
        case "showAllRows": $("btnShowRows")?.click(); return;
        case "showAllCols": $("btnShowCols")?.click(); return;
        case "autofitCol": autofitSelectionCols(); return;
        case "autofitRow": autofitSelectionRows(); return;
        case "hdrSortAsc": sortColumn(state.selection.focus.c, "asc", true); return;
        case "hdrSortDesc": sortColumn(state.selection.focus.c, "desc", true); return;
        case "filterByCell": filterBySelectedCell(); return;
        case "clearColFilter": clearColumnFilter(state.selection.focus.c); return;
        case "clearCells": clearSelectedCells(); return;
        case "sortDialog": openSortDialog(); return;
        case "multiSort": openSortDialog(); return;
        case "fillDown": fillSelectionFromTop(); return;
        case "fillRight": fillSelectionFromLeft(); return;
        case "fillUp": fillSelectionFromBottom(); return;
        case "fillLeft": fillSelectionFromRight(); return;
        case "series": openSeriesDialog(); return;
        case "flashFill": doFlashFill(); return;
        case "specialBlanks": selectSpecial("blanks"); return;
        case "specialErrors": selectSpecial("errors"); return;
        case "specialFormulas": selectSpecial("formulas"); return;
        case "specialConstants": selectSpecial("constants"); return;
        case "freezeAtSel": freezeAtSelection(); return;
        case "errorCheck": errorCheckMenu(); return;
        case "tracePrec": showPrecedents(); return;
        case "traceDep": showDependents(); return;
        case "traceClear": clearTrace(); return;
        case "filterCol": openFilterDropdown(state.selection.focus.c, window.innerWidth / 2 - 130, 200); return;
        case "findReplace": openFindReplace(); return;
        case "resize": $("btnResize").click(); return;
        case "toggleHeader": $("btnToggleHeader").click(); return;
        case "freeze": $("btnFreeze").click(); return;
        case "cellInfo": openCellInfo(); return;
        case "rename": doRenameActive(); return;
        case "duplicate": doDuplicateSheet(); return;
        case "moveCopy": openMoveCopyDialog(state.workbook.activeSheet); return;
        case "hideSheet": hideSheet(state.workbook.activeSheet); return;
        case "unhideSheet": openUnhideDialog(); return;
        case "groupAll": selectAllSheets(); render(); return;
        case "ungroup": clearGroup(); render(); return;
        case "clearSheet": doClearSheet(); return;
        case "delSheet": doDeleteActiveSheet(); return;
        case "exportSheet": doExportSheetTSV(); return;
        case "exportCSV": $("btnExportCSV")?.click(); return;
        case "exportWorkbook": doExportWorkbookJSON(); return;
        case "merge": mergeSelection(); return;
        case "mergeCenter": mergeSelection(); applyFormat({ align: "center" }); return;
        case "mergeCells": mergeSelection(); return;
        case "mergeAcross": mergeAcrossSelection(); return;
        case "unmergeSel": unmergeSelection(); return;
        case "clearAll": clearAllSelection(); return;
        case "clearFormats": clearFormatsSelection(); return;
        case "clearContents": clearContentsSelection(); return;
        case "clearComments": clearCommentsSelection(); return;
        case "unmerge": unmergeAtCursor(); return;
        case "border": openBorderDialog(); return;
        case "clearBorder": {
            const { r1, r2, c1, c2 } = getSelectionRange();
            const count = (r2 - r1 + 1) * (c2 - c1 + 1);
            if (count === 1) clearBorderAtCursor();
            else clearBorderSelection();
            return;
        }
        case "comment": openCommentDialog(); return;
        case "validation": openValidationDialog(); return;
        case "conditional": openConditionalFormatDialog(); return;
        case "listCF": listConditionalFormats(); return;
        case "namedRange": openNamedRangeDialog(); return;
        case "manageNamed": manageNamedRanges(); return;
        case "importXlsx": doImportXLSX(); return;
        case "exportXlsx": doExportXLSX(); return;
        case "removeDupes": openRemoveDuplicatesDialog(); return;
        case "textToCols": openTextToColumnsDialog(); return;
        case "printSheet": doPrint(); return;
        // ⭐ Excel 365 Paste Options (flyout "Dán")
        case "pasteValues": doPasteSpecial("values"); return;
        case "pasteFormulas": doPasteSpecial("formulas"); return;
        case "pasteFormats": doPasteSpecial("formats"); return;
        case "pasteValuesFormats": doPasteSpecial("values+formats"); return;
        case "pasteTranspose": doPasteSpecial("values+transpose"); return;
        case "formatCellsDialog": openFormatCellsDialog(); return;
        // ⭐ Excel Auto-Fill Options (chuột phải kéo fill-handle)
        case "fillCopy":     { const c = takeFillCtx(); if (c) applyFill(c.src, c.tgt, "copy"); return; }
        case "fillSeries":   { const c = takeFillCtx(); if (c) applyFill(c.src, c.tgt, "series"); return; }
        case "fillFormat":   { const c = takeFillCtx(); if (c) applyFill(c.src, c.tgt, "format"); return; }
        case "fillNoFormat": { const c = takeFillCtx(); if (c) applyFill(c.src, c.tgt, "noformat"); return; }
        case "fillFlash": {
            state._fillCtx = null;
            const sh = getActiveSheet(state.workbook);
            if (sh && !sh.isDoc) doFlashFill();
            return;
        }
    }
}
function takeFillCtx() {
    const c = state._fillCtx;
    state._fillCtx = null;
    return c;
}






// ============================================================
// EXPORTS
// ============================================================
export {
  cellFromPoint,
  jumpToDataEdge,
  getUsedMax,
  jumpToEdge,
  selectSpecial,
  errorCheckMenu,
  fillPreviewFromPoint,
  paintFillPreview,
  showFillOptionsAt,
  detectNumericStep,
  detectDateStep,
  seriesValue,
  applyFill,
  fillSelectionFromTop,
  fillSelectionFromLeft,
  applyMove,
  openSeriesDialog,
  showFillOptions,
  doFlashFill,
  detectFlashPattern,
  applyFlashPattern,
  openMultiSortDialog,
  _ctxOpen,
  _submenuEl,
  _submenuParent,
  _submenuCloseTimer,
  ensureSubmenuEl,
  closeSubmenu,
  scheduleCloseSubmenu,
  renderSubmenuItems,
  positionSubmenu,
  openSubmenu,
  showContextMenu,
  hideContextMenu,
  MINI_SVG,
  _miniEl,
  ensureMiniToolbar,
  showMiniToolbar,
  hideMiniToolbar,
  refreshMiniToolbar,
  bumpDecimals,
  isInSelection,
  handleContextCmd,
  takeFillCtx
};
