// ============================================================
// PenAutoWeb Sheet IDE — Undo/redo buttons (v3.20.6 · P5)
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
  $
} from "./sheet.core.js";
import {
  redo,
  toggleUndoPanel,
  undo
} from "./sheet.history.js";

// ============================================================
// UNDO / REDO BUTTONS
// ============================================================
$("btnUndo").onclick = undo;
$("btnRedo").onclick = redo;
$("btnUndoHistory")?.addEventListener("click", toggleUndoPanel);
$("undoPanelClose")?.addEventListener("click", () => { $("undoPanel").hidden = true; });






// ============================================================
// EXPORTS
// ============================================================
export {
  
};
