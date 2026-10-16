// ============================================================
// PenAutoWeb Sheet IDE — Ribbon (Excel 365) (v3.20.6 · P5)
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
  getFormat,
  setFormat,
  state
} from "./sheet.core.js";
import {
  getSelectionRange,
  render
} from "./sheet.render.js";
import {
  markDirty,
  pushHistory
} from "./sheet.history.js";
import {
  doCopy,
  doCut,
  doPaste,
  forEachSelectedCell
} from "./sheet.clipboard.js";
import {
  openRemoveDuplicatesDialog
} from "./sheet.datatools.js";
import {
  openFormatCellsDialog,
  showPrecedents,
  showDependents,
  clearTrace,
  openCommentDialog,
  openValidationDialog,
  openConditionalFormatDialog,
  mergeSelection
} from "./sheet.cells.js";
import {
  openInsertFunctionDialog,
  errorCheckMenu,
  bumpDecimals
} from "./sheet.interaction.js";

// ============================================================
// RIBBON EXCEL 365 — Chuyển tab + Xử lý nút mới
// ============================================================
document.querySelectorAll(".ribbon-tab").forEach(tab => {
    tab.addEventListener("click", () => {
        document.querySelectorAll(".ribbon-tab").forEach(t => t.classList.remove("active"));
        tab.classList.add("active");
        const target = tab.dataset.ribbonTab;
        document.querySelectorAll("[data-ribbon-panel]").forEach(panel => {
            panel.hidden = panel.dataset.ribbonPanel !== target;
        });
    });
});

// === Nhóm Clipboard — ủy quyền cho doCopy/doCut/doPaste ===
// LỖI GỐC: 3 handler cũ gọi getCellAt/setCellAt truyền `s` là sheet object,
// nhưng 2 hàm này ký kèm `cells` (sparse dict) → getCellAt luôn trả null,
// setCellAt ghi ra sai object → nút Dán/Cắt/Sao chép trên toolbar không có
// tác dụng (phím tắt + menu context thì dùng doXxx nên OK).
// Cách sửa: gọi thẳng hàm chuẩn để khớp 100% hành vi (internal clipboard,
// marching-ants, clear-on-paste). Dán từ Excel vẫn qua Ctrl+V (document paste).
const btnPaste = $("btnPaste");
if (btnPaste) btnPaste.addEventListener("click", () => doPaste());
const btnCut = $("btnCut");
if (btnCut) btnCut.addEventListener("click", () => doCut());
const btnCopy = $("btnCopy");
if (btnCopy) btnCopy.addEventListener("click", () => doCopy());

const btnFormatPainter = $("btnFormatPainter");
if (btnFormatPainter) btnFormatPainter.addEventListener("click", () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const srcFmt = getFormat(s, state.selection.focus.r, state.selection.focus.c);
    if (!srcFmt) { notify.toast("warn", "Ô nguồn chưa có định dạng", null, { id: "sheet-fp" }); return; }
    state.formatPainterSrc = { ...srcFmt };
    state.formatPainterActive = true;
    btnFormatPainter.classList.add("active");
    notify.toast("info", "Sơn định dạng: click ô đích để áp dụng", null, { id: "sheet-fp", duration: 3000 });
});

// === Nhóm Number ===
const fmtPercent = $("fmtPercent");
if (fmtPercent) fmtPercent.addEventListener("click", () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    pushHistory("Định dạng %");
    forEachSelectedCell((r, c) => {
        const cell = getCellAt(s.cells, r, c);
        const fmt = getFormat(s, r, c) || {};
        fmt.percent = true;
        setFormat(s, r, c, { ...fmt, percent: true });
        if (typeof cell === "number") setCellAt(s.cells, r, c, cell / 100);
    });
    markDirty();
    render();
    notify.toast("info", "Áp dụng định dạng %", null, { id: "sheet-pct", duration: 1500 });
});

const fmtComma = $("fmtComma");
if (fmtComma) fmtComma.addEventListener("click", () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    pushHistory("Dấu phẩy hàng nghìn");
    forEachSelectedCell((r, c) => {
        const fmt = getFormat(s, r, c) || {};
        fmt.comma = !fmt.comma;
        setFormat(s, r, c, { ...fmt });
    });
    markDirty();
    render();
    notify.toast("info", "Dấu phẩy hàng nghìn", "Bật/Tắt", { id: "sheet-comma", duration: 1500 });
});

// === Nhóm Editing ===
const btnAutoSum = $("btnAutoSum");
if (btnAutoSum) btnAutoSum.addEventListener("click", () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const sel = getSelectionRange();
    if (!sel) return;
    let sum = 0, hasNum = false;
    for (let r = sel.r1; r <= sel.r2; r++) {
        for (let c = sel.c1; c <= sel.c2; c++) {
            const v = getCellAt(s.cells, r, c);
            if (typeof v === "number") { sum += v; hasNum = true; }
        }
    }
    const targetR = state.selection.focus.r;
    const targetC = state.selection.focus.c;
    pushHistory("AutoSum");
    setCellAt(s.cells, targetR, targetC, hasNum ? sum : 0);
    markDirty();
    render();
    notify.toast("ok", `AutoSum = ${sum}`, hasNum ? null : "Không có số trong vùng", { id: "sheet-sum", duration: 2500 });
});

const btnFind = $("btnFind");
if (btnFind) btnFind.addEventListener("click", () => {
    const dlg = $("findReplaceDialog");
    if (dlg) { dlg.hidden = false; $("frFind")?.focus(); }
});

// === Tab Insert ===
const btnAddSheetRibbon = $("btnAddSheet");
if (btnAddSheetRibbon) btnAddSheetRibbon.addEventListener("click", () => {
    const count = (state.workbook.sheets || []).length;
    addSheet(state.workbook, `Sheet${count + 1}`);
    markDirty();
    render();
    notify.toast("ok", "Thêm sheet mới", null, { id: "sheet-add", duration: 1500 });
});

// === Khu vực Sheet tabs ===
const btnAddSheetTab = $("btnAddSheetTab");
if (btnAddSheetTab) btnAddSheetTab.addEventListener("click", () => {
    const count = (state.workbook.sheets || []).length;
    addSheet(state.workbook, `Sheet${count + 1}`);
    markDirty();
    render();
    notify.toast("ok", "Thêm sheet mới", null, { id: "sheet-add", duration: 1500 });
});

// Format painter — áp dụng khi click ô đích
// (state.formatPainterSrc/Active được khởi tạo ở state object chính)
document.addEventListener("click", (e) => {
    if (!state.formatPainterActive) return;
    if (e.target.closest(".rg-btn") || e.target.closest(".ribbon") || e.target.closest(".qat")) return;
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (!state.formatPainterSrc) { state.formatPainterActive = false; return; }
    pushHistory("Format Painter");
    const fmt = state.formatPainterSrc;
    forEachSelectedCell((r, c) => setFormat(s, r, c, { ...fmt }));
    state.formatPainterActive = false;
    state.formatPainterSrc = null;
    $("btnFormatPainter")?.classList.remove("active");
    markDirty();
    render();
    notify.toast("ok", "Đã áp dụng định dạng", null, { id: "sheet-fp-done", duration: 2000 });
});

// === Nút Text to Columns (tách cột theo ký tự phân cách) ===
const btnTextToColsHandler = $("btnTextToCols");
if (btnTextToColsHandler) btnTextToColsHandler.addEventListener("click", () => {
    const dlg = $("textToColsDialog");
    if (dlg) { dlg.hidden = false; $("ttcDelim")?.focus(); }
});

// === Nút Xóa dòng trùng lặp ===
const btnRemoveDupesHandler = $("btnRemoveDupes");
if (btnRemoveDupesHandler) btnRemoveDupesHandler.addEventListener("click", () => {
    openRemoveDuplicatesDialog();
});

// === Phím tắt Excel 365 ===
document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.key === "p") { e.preventDefault(); $("btnPrint")?.click(); return; }
    if (e.altKey && e.key === "=") { e.preventDefault(); btnAutoSum?.click(); return; }
    if (e.ctrlKey && (e.key === "1" || e.key === "!")) { e.preventDefault(); openFormatCellsDialog(); return; }
});






// ============================================================
// THEME — chuyển Sáng/Tối (Excel), lưu localStorage
// ============================================================
const THEME_KEY = "paw:sheet.theme";
function applySheetTheme(mode) {
    const dark = mode === "dark";
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    const btn = $("btnTheme");
    if (btn) btn.title = dark ? "Chuyển giao diện Sáng" : "Chuyển giao diện Tối";
}
(function initSheetTheme() {
    let mode = "light";
    try { mode = localStorage.getItem(THEME_KEY) || "light"; } catch {}
    applySheetTheme(mode);
    const btn = $("btnTheme");
    if (btn) btn.addEventListener("click", () => {
        const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
        const next = cur === "dark" ? "light" : "dark";
        try { localStorage.setItem(THEME_KEY, next); } catch {}
        applySheetTheme(next);
    });
})();

// ============================================================
// NÚT RIBBON MỚI (Page Layout / Formulas / Review / Help / Format)
// ============================================================
const btnFormatCellsRibbon = $("btnFormatCells");
if (btnFormatCellsRibbon) btnFormatCellsRibbon.addEventListener("click", () => openFormatCellsDialog());

const btnPLGridlines = $("btnPLGridlines");
if (btnPLGridlines) btnPLGridlines.addEventListener("click", () => $("btnGridlines")?.click());
const btnPLFreeze = $("btnPLFreeze");
if (btnPLFreeze) btnPLFreeze.addEventListener("click", () => $("btnFreeze")?.click());
const btnPLPrint = $("btnPLPrint");
if (btnPLPrint) btnPLPrint.addEventListener("click", () => $("btnPrint")?.click());

const btnFxInsert = $("btnFxInsert");
if (btnFxInsert) btnFxInsert.addEventListener("click", () => openInsertFunctionDialog());
const btnTracePrecRibbon = $("btnTracePrec");
if (btnTracePrecRibbon) btnTracePrecRibbon.addEventListener("click", () => showPrecedents());
const btnTraceDepRibbon = $("btnTraceDep");
if (btnTraceDepRibbon) btnTraceDepRibbon.addEventListener("click", () => showDependents());
const btnTraceClearRibbon = $("btnTraceClear");
if (btnTraceClearRibbon) btnTraceClearRibbon.addEventListener("click", () => clearTrace());

const btnRevComment = $("btnRevComment");
if (btnRevComment) btnRevComment.addEventListener("click", () => openCommentDialog());
const btnRevValidation = $("btnRevValidation");
if (btnRevValidation) btnRevValidation.addEventListener("click", () => openValidationDialog());
const btnRevError = $("btnRevError");
if (btnRevError) btnRevError.addEventListener("click", () => errorCheckMenu());

const btnHelpAbout = $("btnHelpAbout");
if (btnHelpAbout) btnHelpAbout.addEventListener("click", () => notify.toast("info", "PenAutoWeb — Sheet IDE", "Mô phỏng giao diện Microsoft Excel", { id: "sheet-about", duration: 4000 }));

const btnMergeCenterRibbon = $("btnMergeCenter");
if (btnMergeCenterRibbon) btnMergeCenterRibbon.addEventListener("click", () => mergeSelection());
const btnCondFormatRibbon = $("btnCondFormat");
if (btnCondFormatRibbon) btnCondFormatRibbon.addEventListener("click", () => openConditionalFormatDialog());
const btnIncDecimalRibbon = $("btnIncDecimal");
if (btnIncDecimalRibbon) btnIncDecimalRibbon.addEventListener("click", () => bumpDecimals(1));
const btnDecDecimalRibbon = $("btnDecDecimal");
if (btnDecDecimalRibbon) btnDecDecimalRibbon.addEventListener("click", () => bumpDecimals(-1));


// ============================================================
// EXPORTS
// ============================================================
export {
  btnPaste,
  btnCut,
  btnCopy,
  btnFormatPainter,
  fmtPercent,
  fmtComma,
  btnAutoSum,
  btnFind,
  btnAddSheetRibbon,
  btnAddSheetTab,
  btnTextToColsHandler,
  btnRemoveDupesHandler
};
