// ============================================================
// PenAutoWeb Sheet IDE — Clipboard (copy/paste/cut) (v3.20.5 · P4)
// ============================================================

import { findSheet, getActiveSheet
} from "../core/table/workbook.js";
import {
    getCellAt, setCellAt
} from "../core/table/sparse.js";
import { parseClipboard, toTSV, toHTML } from "../core/table/clipboard.js";
import { isFormula } from "../core/table/formula.js";
import { notify } from "../shared/notify.js";
import { askChoice } from "./sheet.prompt.js";
import { blockIfProtected } from "./sheet.protect.js";
import {
  adjustFormula,
  clone,
  getFormat,
  invalidateFormulaCache,
  setFormat,
  state
} from "./sheet.core.js";
import {
  getAllRanges,
  getSelectionRange,
  normRange,
  render
} from "./sheet.render.js";
import {
  markDirty,
  pushHistory
} from "./sheet.history.js";

// ============================================================
// COPY / PASTE / CUT
// ============================================================
/** Xóa ô nguồn của Cut — đúng sheet nguồn kể cả khi dán sang sheet khác. */
function clearCutSource() {
    const cr = state.cutRange;
    state.cutRange = null;
    if (!cr) return;
    const src = cr.sheet
        ? findSheet(state.workbook, cr.sheet)
        : getActiveSheet(state.workbook);
    if (!src || src.isDoc) return;
    for (let r = cr.r1; r <= cr.r2; r++) {
        for (let c = cr.c1; c <= cr.c2; c++) setCellAt(src.cells, r, c, "");
    }
}
document.addEventListener("copy", (e) => {
    if (document.activeElement?.matches("input, textarea")) return;
    if (state.editing) return;
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const grid = getSelectionGrid();
    e.clipboardData.setData("text/plain", toTSV(grid));
    e.clipboardData.setData("text/html", toHTML(grid));
    e.preventDefault();
    notify.toast("ok", "Đã copy", `${grid.length}×${grid[0].length} ô`, { id: "sheet-copy", duration: 2000 });
});
document.addEventListener("paste", (e) => {
    if (document.activeElement?.matches("input, textarea")) return;
    if (state.editing) return;
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const html = e.clipboardData.getData("text/html");
    const text = e.clipboardData.getData("text/plain");
    const grid = parseClipboard({ html, text });
    if (!grid.length) return;
    e.preventDefault();
    const { r1, c1 } = getSelectionRange();
    const maxR = r1 + grid.length;
    const maxC = c1 + Math.max(...grid.map(l => l.length));
    pushHistory(`Paste ${grid.length}×${grid[0].length} ô`);
    if (maxR > s.rows) s.rows = maxR;
    if (maxC > s.cols) s.cols = maxC;
    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
            setCellAt(s.cells, r1 + r, c1 + c, grid[r][c]);
        }
    }
    if (state.cutRange) clearCutSource();
    state.copyRange = null;
    state.selection.anchor = { r: r1, c: c1 };
    state.selection.focus = { r: r1 + grid.length - 1, c: c1 + grid[0].length - 1 };
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", "Đã paste", `${grid.length}×${grid[0].length} ô`, { id: "sheet-paste", duration: 2000 });
});
function getSelectionGrid() {
    const s = getActiveSheet(state.workbook);
    const { r1, r2, c1, c2 } = getSelectionRange();
    const grid = [];
    for (let r = r1; r <= r2; r++) {
        const line = [];
        for (let c = c1; c <= c2; c++) line.push(getCellAt(s.cells, r, c));
        grid.push(line);
    }
    return grid;
}
function forEachSelectedCell(fn) {
    for (const rg of getAllRanges()) {
        for (let r = rg.r1; r <= rg.r2; r++) {
            for (let c = rg.c1; c <= rg.c2; c++) fn(r, c, rg);
        }
    }
}
function captureClipboardMeta() {
    // ⭐ Paste Special cần cả raw (công thức) + format, không chỉ giá trị
    const { r1, r2, c1, c2 } = getSelectionRange();
    const s = getActiveSheet(state.workbook);
    const raw = [], fmts = [];
    for (let r = r1; r <= r2; r++) {
        raw.push([]); fmts.push([]);
        for (let c = c1; c <= c2; c++) {
            raw[r - r1].push(getCellAt(s.cells, r, c));
            fmts[r - r1].push(getFormat(s, r, c));
        }
    }
    return { raw, fmts, r1, r2, c1, c2 };
}
function doPasteSpecial(mode) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc || !state.clipboard || !state.clipboardMeta) return;
    if (blockIfProtected("Không thể dán")) return;
    const grid = state.clipboard;
    const meta = state.clipboardMeta;
    const tr = mode.endsWith("+transpose");
    const base = mode.replace("+transpose", "");
    let srcH = grid.length, srcW = Math.max(...grid.map(l => l.length));
    if (tr) { const t = srcH; srcH = srcW; srcW = t; }
    const { r1, c1 } = getSelectionRange();
    pushHistory(`Dán đặc biệt (${mode})`);
    if (r1 + srcH > s.rows) s.rows = r1 + srcH;
    if (c1 + srcW > s.cols) s.cols = c1 + srcW;
    const valAt = (r, c) => tr ? grid[c]?.[r] : grid[r]?.[c];
    const rawAt = (r, c) => tr ? meta.raw[c]?.[r] : meta.raw[r]?.[c];
    const fmtAt = (r, c) => tr ? meta.fmts[c]?.[r] : meta.fmts[r]?.[c];
    for (let r = 0; r < srcH; r++) {
        for (let c = 0; c < srcW; c++) {
            const tr2 = r1 + r, tc = c1 + c;
            if (base === "values") setCellAt(s.cells, tr2, tc, valAt(r, c) ?? "");
            else if (base === "formulas") {
                const raw = rawAt(r, c);
                if (raw != null && raw !== "" && isFormula(raw)) {
                    const sr = tr ? meta.c1 + r : meta.r1 + r;
                    const sc = tr ? meta.r1 + c : meta.c1 + c;
                    setCellAt(s.cells, tr2, tc, adjustFormula(raw, tr2 - sr, tc - sc));
                } else setCellAt(s.cells, tr2, tc, raw ?? "");
            }
            else if (base === "formats") {
                const f = fmtAt(r, c);
                if (f) setFormat(s, tr2, tc, { ...f });
            }
            else if (base === "values+formats") {
                setCellAt(s.cells, tr2, tc, valAt(r, c) ?? "");
                const f = fmtAt(r, c);
                if (f) setFormat(s, tr2, tc, { ...f });
            }
        }
    }
    state.copyRange = null;
    state.cutRange = null;
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", "Đã dán đặc biệt", mode, { id: "sheet-paste", duration: 2000 });
}
function openPasteSpecialDialog() {
    if (!state.clipboard) return;
    const modes = [
        ["values", "Giá trị (Values)"],
        ["formulas", "Công thức (Formulas)"],
        ["formats", "Định dạng (Formats)"],
        ["values+formats", "Giá trị + Định dạng"],
        ["values+transpose", "Giá trị + Chuyển vị (Transpose)"],
        ["formulas+transpose", "Công thức + Chuyển vị"],
    ];
    askChoice("Dán đặc biệt", "Chọn kiểu dán:", modes.map(([value, label]) => ({ value, label })))
        .then((mode) => { if (mode) doPasteSpecial(mode); });
}
function doCopy() {
    const grid = getSelectionGrid();
    const s = getActiveSheet(state.workbook);
    state.clipboard = clone(grid);
    state.clipboardMeta = captureClipboardMeta();
    state.cutRange = null;
    // ⭐ v3.109.0 — nhớ sheet nguồn: viền copy/cut không "dính" sang sheet khác
    state.copyRange = { ...normRange(getSelectionRange()), sheet: s ? s.name : null };
    try { navigator.clipboard.writeText(toTSV(grid)).catch(() => {}); } catch {}
    render();
    const n = (state.selection.extraRanges || []).length;
    notify.toast("ok", "Đã copy", `${grid.length}×${grid[0].length} ô${n ? ` +${n} vùng` : ""}`, { id: "sheet-copy", duration: 2000 });
}
function doCut() {
    if (blockIfProtected("Không thể cắt")) return;
    const grid = getSelectionGrid();
    const s = getActiveSheet(state.workbook);
    state.clipboard = clone(grid);
    state.clipboardMeta = captureClipboardMeta();
    const { r1, r2, c1, c2 } = getSelectionRange();
    state.cutRange = { r1, r2, c1, c2, sheet: s ? s.name : null };
    state.copyRange = null;
    try { navigator.clipboard.writeText(toTSV(grid)).catch(() => {}); } catch {}
    render();
    notify.toast("warn", "Đã cắt", `${grid.length}×${grid[0].length} ô`, { id: "sheet-cut", duration: 2500 });
}
function doPaste() {
    if (!state.clipboard) return;
    if (blockIfProtected("Không thể dán")) return;
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const grid = state.clipboard;
    const { r1, c1 } = getSelectionRange();
    pushHistory(`Paste ${grid.length}×${grid[0].length} ô`);
    const maxR = r1 + grid.length;
    const maxC = c1 + Math.max(...grid.map(l => l.length));
    if (maxR > s.rows) s.rows = maxR;
    if (maxC > s.cols) s.cols = maxC;
    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
            setCellAt(s.cells, r1 + r, c1 + c, grid[r][c]);
        }
    }
    if (state.cutRange) clearCutSource();
    state.copyRange = null;
    state.selection.anchor = { r: r1, c: c1 };
    state.selection.focus = { r: r1 + grid.length - 1, c: c1 + grid[0].length - 1 };
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", "Đã paste", `${grid.length}×${grid[0].length} ô`, { id: "sheet-paste", duration: 2000 });
}
function clearSelectedCells() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể xóa nội dung")) return;
    const ranges = getAllRanges();
    const count = ranges.reduce((n, rg) => n + (rg.r2 - rg.r1 + 1) * (rg.c2 - rg.c1 + 1), 0);
    if (count === 1) {
        const rg = ranges[0];
        const cur = getCellAt(s.cells, rg.r1, rg.c1);
        if (cur == null || cur === "") return;
    }
    pushHistory(`Xóa ${count} ô`);
    forEachSelectedCell((r, c) => setCellAt(s.cells, r, c, ""));
    state.copyRange = null;
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("info", `Xóa ${count} ô`, null, { id: "sheet-clear-cells", duration: 1500 });
}





// ============================================================
// EXPORTS
// ============================================================
export {
  getSelectionGrid,
  forEachSelectedCell,
  captureClipboardMeta,
  doPasteSpecial,
  openPasteSpecialDialog,
  doCopy,
  doCut,
  doPaste,
  clearSelectedCells
};
