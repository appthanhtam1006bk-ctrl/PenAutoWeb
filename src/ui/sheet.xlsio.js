// ============================================================
// PenAutoWeb Sheet IDE — XLSX/CSV import + export (v3.20.6 · P5)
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
  downloadBlob,
  ensureAllSizes,
  invalidateFormulaCache,
  isRowVisible,
  state
} from "./sheet.core.js";
import {
  render
} from "./sheet.render.js";
import {
  reloadFromScenario
} from "./sheet.io.js";
import {
  markDirty,
  pushHistory
} from "./sheet.history.js";

// ============================================================
// IMPORT / EXPORT XLSX + CSV
// ============================================================
async function doImportXLSX() {
    if (!isXlsxAvailable()) {
        notify.toast("error", "Không hỗ trợ XLSX",
            "Cần Chrome 116+ (CompressionStream)", { id: "sheet-import-xlsx" });
        return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".xlsx,.xlsm,.xls";
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        notify.progress.start(`Đang đọc ${file.name}…`);
        try {
            const buf = await file.arrayBuffer();
            notify.progress.update(30, "Đang parse XLSX…");
            const wb = await readXLSX(buf);
            if (!wb.sheets?.length) throw new Error("Không có sheet nào");

            notify.progress.update(75, "Đang merge vào workbook…");
            pushHistory(`Import XLSX: ${file.name}`);
            for (const newSheet of wb.sheets) {
                const existing = findSheet(state.workbook, newSheet.name);
                if (existing) { Object.assign(existing, newSheet); }
                else {
                    const docIdx = state.workbook.sheets.findIndex(x => x.isDoc);
                    if (docIdx >= 0) state.workbook.sheets.splice(docIdx, 0, newSheet);
                    else state.workbook.sheets.push(newSheet);
                }
            }
            if (wb.namedRanges) { Object.assign(state.workbook.namedRanges || {}, wb.namedRanges); }
            ensureAllSizes();
            invalidateFormulaCache();
            markDirty();
            render();

            notify.progress.update(100, "Hoàn tất");
            setTimeout(() => notify.progress.stop(), 300);
            notify.toast("ok", "Đã import XLSX",
                `${wb.sheets.length} sheet từ ${file.name}`, { id: "sheet-import-xlsx", duration: 3500 });
        } catch (err) {
            notify.progress.stop();
            console.error(err);
            notify.toast("error", "Import XLSX thất bại", err.message, {
                id: "sheet-import-xlsx",
                duration: 8000,
                actions: [
                    { label: "Thử lại", variant: "primary", onClick: () => doImportXLSX() }
                ]
            });
        }
    };
    input.click();
}
async function doExportXLSX() {
    if (!isXlsxAvailable()) {
        notify.toast("error", "Không hỗ trợ XLSX",
            "Cần Chrome 116+ (CompressionStream)", { id: "sheet-export-xlsx" });
        return;
    }
    notify.progress.start("Đang tạo file XLSX…");
    try {
        const buf = await writeXLSX(state.workbook);
        notify.progress.update(80, "Đang tải xuống…");
        const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = (state.scenarioId || "workbook") + ".xlsx";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
        notify.progress.update(100, "Hoàn tất");
        setTimeout(() => notify.progress.stop(), 300);
        notify.toast("ok", "Đã export XLSX", a.download, { id: "sheet-export-xlsx", duration: 3500 });
    } catch (err) {
        notify.progress.stop();
        console.error(err);
        notify.toast("error", "Export XLSX thất bại", err.message, {
            id: "sheet-export-xlsx",
            duration: 8000,
            actions: [
                { label: "Thử lại", variant: "primary", onClick: () => doExportXLSX() }
            ]
        });
    }
}
$("btnExportTSV").onclick = () => {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const grid = [];
    for (let r = 0; r < s.rows; r++) {
        if (!isRowVisible(s, r)) continue;
        const line = [];
        for (let c = 0; c < s.cols; c++) {
            const v = computeCell(s.name, r, c);
            line.push(v == null ? "" : v);
        }
        grid.push(line);
    }
    const tsv = toTSV(grid);
    downloadBlob(tsv, (s.name || "sheet") + ".tsv", "text/tab-separated-values;charset=utf-8");
    notify.toast("ok", "Đã export TSV", (s.name || "sheet") + ".tsv", { id: "sheet-export-tsv" });
};
$("btnExportCSV")?.addEventListener("click", () => {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const grid = [];
    for (let r = 0; r < s.rows; r++) {
        if (!isRowVisible(s, r)) continue;
        const line = [];
        for (let c = 0; c < s.cols; c++) {
            const v = computeCell(s.name, r, c);
            line.push(v == null ? "" : String(v));
        }
        grid.push(line);
    }
    const csv = grid.map(row =>
        row.map(cell => {
            const str = String(cell);
            if (str.includes(",") || str.includes('"') || str.includes("\n")) {
                return '"' + str.replace(/"/g, '""') + '"';
            }
            return str;
        }).join(",")
    ).join("\n");
    downloadBlob(csv, (s.name || "sheet") + ".csv", "text/csv;charset=utf-8");
    notify.toast("ok", "Đã export CSV", (s.name || "sheet") + ".csv", { id: "sheet-export-csv" });
});
const btnExportXLSX = $("btnExportXLSX");
if (btnExportXLSX) btnExportXLSX.onclick = doExportXLSX;
const btnImportXLSX = $("btnImportXLSX");
if (btnImportXLSX) btnImportXLSX.onclick = doImportXLSX;

// Nút Reload từ scenario
$("btnReload")?.addEventListener("click", () => reloadFromScenario());






// ============================================================
// EXPORTS
// ============================================================
export {
  doImportXLSX,
  doExportXLSX,
  btnExportXLSX,
  btnImportXLSX
};
