// ============================================================
// PenAutoWeb Sheet IDE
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

// Khởi tạo notify (idempotent)
notify.init();


import {
  $,
  BUFFER_COLS,
  BUFFER_ROWS,
  EDGE_MODE_LABELS,
  FILTER_OPS,
  FN_DESCRIPTIONS,
  MAX_COL_W,
  MAX_ROW_H,
  MAX_UNDO,
  MIN_COL_W,
  MIN_ROW_H,
  SHEET_READY_TEXT,
  adjustFormula,
  applyNumberFormat,
  buildColOffsets,
  buildRowOffsets,
  clamp,
  clone,
  colHeadInner,
  colHeadScroll,
  computeCell,
  conditionalStyleForCell,
  ctxMenu,
  downloadBlob,
  ensureAllSizes,
  ensureSizes,
  esc,
  fbAddr,
  fbValue,
  fillHandle,
  filterDD,
  findColByX,
  findRowByY,
  formatStyle,
  getColWidth,
  getFormat,
  getRowHeight,
  gridScroll,
  gridSpacer,
  hasActiveFilter,
  invalidateFormulaCache,
  isErrorValue,
  isRowVisible,
  rowHeadInner,
  rowHeadScroll,
  setFormat,
  setStatus,
  snapVisibleCol,
  snapVisibleRow,
  state,
  tabListEl,
  warnBanner
} from "./sheet.core.js";

import {
  clearExtras,
  getAllRanges,
  getSelectionRange,
  isInAnySelection,
  isInFillPreview,
  normRange,
  pushPrimaryToExtras,
  rangesEqual,
  refreshSelection,
  render,
  scrollIntoView,
  setSelection,
  startEdgeScroll,
  stopEdgeScroll,
  toggleExtraSingle,
  trackMouse
} from "./sheet.render.js";
import { H } from "./sheet.hooks.js";

import {
  loadEditingSession,
  reloadFromScenario
} from "./sheet.io.js";
import {
  markDirty,
  pushHistory,
  redo,
  saveToDesigner,
  toggleUndoPanel,
  undo,
  updateUndoButtons
} from "./sheet.history.js";

import {
  beginEdit,
  clearFxRefs,
  coerce,
  commitEdit,
  editingInputEl,
  fxClassFor,
  hideFormulaTip,
  isFormulaLike,
  onEditKey,
  paintPickPreview,
  pickInsertRef,
  renderFormulaBar,
  updateAutocompleteFromInput,
  updateFormulaTip
} from "./sheet.edit.js";
import {
  clearSelectedCells,
  doCopy,
  doCut,
  doPaste,
  forEachSelectedCell,
  openPasteSpecialDialog
} from "./sheet.clipboard.js";
import {
  applyDrawAt,
  applyFillColor,
  applyFontColor,
  clearBorderAtCursor,
  clearBorderSelection,
  ensureBorderDialog,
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
  hiddenRanges,
  renderSheetTabs,
  renderToolbarState,
  switchSheet,
  unhideColsInSelection,
  unhideColsRange,
  unhideRowsInSelection,
  unhideRowsRange
} from "./sheet.layout.js";

import "./sheet.cells.js"; // side-effect
import "./sheet.datatools.js"; // side-effect
import "./sheet.xlsio.js"; // side-effect
import {
  refreshMiniToolbar
} from "./sheet.interaction.js";
import "./sheet.runtime.js"; // side-effect
import "./sheet.keyboard.js"; // side-effect
import "./sheet.ribbon.js"; // side-effect
import {
  showWarnings,
  updateSelectionStats,
  updateStatusMeta
} from "./sheet.statusbar.js";
import "./sheet.undobtn.js"; // side-effect

// ============================================================
// P2 HOOKS REGISTRY — nối render layer → feature module
// (đặt ngay trước INIT để mọi declaration đã sẵn sàng)
// ============================================================
Object.assign(H, {
  clearFxRefs, commitEdit, fxClassFor, hiddenRanges, hideFormulaTip, onEditKey, refreshMiniToolbar, renderFormulaBar, renderSheetTabs, renderToolbarState, showWarnings, updateAutocompleteFromInput, updateFormulaTip, updateSelectionStats, updateStatusMeta, updateUndoButtons
});





// ============================================================
// INIT
// ============================================================
async function initSheet() {
    let ok = false;
    for (let i = 0; i < 5; i++) {
        try {
            ok = await loadEditingSession();
            if (ok) break;
        } catch {}
        setStatus("warn", `Đang kết nối background... (${i + 1}/5)`);
        await new Promise(r => setTimeout(r, 400));
    }
    if (!ok) {
        setStatus("err", "Không kết nối được background hoặc không tìm thấy block.");
        notify.toast("error", "Không khởi tạo được Sheet IDE",
            "Không kết nối được background hoặc không tìm thấy block",
            { id: "sheet-init", duration: 8000 });
        return;
    }
    ensureBorderDialog();
    state.selection.anchor = { r: 0, c: 0 };
    state.selection.focus = { r: 0, c: 0 };
    render();
    updateUndoButtons();
    gridScroll.focus();
    setStatus("ok", SHEET_READY_TEXT);
    notify.toast("info", "Sheet IDE sẵn sàng", state.blockId, { id: "sheet-init", duration: 2500 });
    console.log(`[DEBUG:TABLE] Sheet IDE ready — sc=${state.scenarioId}, block=${state.blockId}`);
}
initSheet();




