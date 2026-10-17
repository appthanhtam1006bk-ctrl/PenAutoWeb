// ============================================================
// PenAutoWeb — Core workbook statistics (v3.95.0)
// Đếm ô/công thức/chú thích/biểu đồ/ảnh… cho Review ▸ Workbook Statistics.
// ============================================================

import { getActiveSheet } from "./workbook.js";

/** Thống kê tổng hợp workbook hiện tại. */
export function workbookStats(wb) {
    const sheets = Array.isArray(wb?.sheets) ? wb.sheets : [];
    let dataCells = 0;
    let formulas = 0;
    let numeric = 0;
    let comments = 0;
    let charts = 0;
    let pictures = 0;
    let merged = 0;
    let links = 0;
    let hiddenSheets = 0;

    for (const s of sheets) {
        if (s.hidden) hiddenSheets++;
        for (const v of Object.values(s.cells || {})) {
            if (v === "" || v == null) continue;
            dataCells++;
            if (typeof v === "number" && Number.isFinite(v)) numeric++;
            else if (typeof v === "string" && v.startsWith("=")) formulas++;
        }
        comments += Object.keys(s.comments || {}).length;
        charts += Array.isArray(s.charts) ? s.charts.length : 0;
        pictures += Array.isArray(s.pictures) ? s.pictures.length : 0;
        merged += Array.isArray(s.mergeCells) ? s.mergeCells.length : 0;
        links += Object.keys(s.links || {}).length;
    }

    return {
        activeSheet: getActiveSheet(wb)?.name || "",
        sheets: sheets.length,
        hiddenSheets,
        dataCells,
        formulas,
        numeric,
        comments,
        charts,
        pictures,
        merged,
        links,
        namedRanges: Object.keys(wb?.namedRanges || {}).length
    };
}
