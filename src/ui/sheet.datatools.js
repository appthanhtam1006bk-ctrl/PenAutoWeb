// ============================================================
// PenAutoWeb Sheet IDE — Data tools (format · remove dup · text-to-columns · print · find/replace · named range) (v3.20.6 · P5)
// ============================================================

import { getActiveSheet,
    addNamedRange, removeNamedRange, listNamedRanges, isColHidden
} from "../core/table/workbook.js";
import {
    getCellAt, setCellAt, deleteRow
} from "../core/table/sparse.js";
import { makeAddr, numToCol, parseRange } from "../core/table/addr.js";
import { notify } from "../shared/notify.js";
import { askChoice } from "./sheet.prompt.js";
import { getGroupSheets } from "./sheet.groups.js";
import { blockIfProtected } from "./sheet.protect.js";
import { SICON } from "./sheet.icons.js";
import {
  $,
  clamp,
  computeCell,
  esc,
  getFormat,
  invalidateFormulaCache,
  isRowVisible,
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
  forEachSelectedCell
} from "./sheet.clipboard.js";

// ============================================================
// FIND & REPLACE
// ============================================================
function openFindReplace() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    $("frFind").value = "";
    $("frReplace").value = "";
    $("frMatchCase").checked = false;
    $("frRegex").checked = false;
    $("frNote").textContent = "";
    $("frNote").className = "dialog-note";
    $("findReplaceDialog").hidden = false;
    setTimeout(() => $("frFind").focus(), 0);
}
$("frCancel").onclick = () => { $("findReplaceDialog").hidden = true; };
$("frReplaceAll").onclick = () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const findStr = $("frFind").value;
    if (!findStr) {
        $("frNote").textContent = "Chưa nhập chuỗi tìm";
        $("frNote").className = "dialog-note warn";
        return;
    }
    const replaceStr = $("frReplace").value;
    const matchCase = $("frMatchCase").checked;
    const useRegex = $("frRegex").checked;
    let re;
    try {
        if (useRegex) re = new RegExp(findStr, matchCase ? "g" : "gi");
        else {
            const escaped = findStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            re = new RegExp(escaped, matchCase ? "g" : "gi");
        }
    } catch (e) {
        $("frNote").textContent = "Regex lỗi: " + e.message;
        $("frNote").className = "dialog-note err";
        return;
    }
    let count = 0;
    const cells = s.cells || {};
    for (const addr of Object.keys(cells)) {
        const v = cells[addr];
        if (typeof v !== "string") continue;
        re.lastIndex = 0;
        if (!re.test(v)) continue;
        re.lastIndex = 0;
        const nv = v.replace(re, replaceStr);
        if (nv !== v) {
            if (nv === "") delete cells[addr];
            else cells[addr] = nv;
            count++;
        }
    }
    if (count > 0) {
        pushHistory(`Replace: ${count} ô`);
        invalidateFormulaCache();
        markDirty();
        render();
        $("frNote").textContent = `Đã thay thế ${count} ô`;
        $("frNote").className = "dialog-note ok";
        notify.toast("ok", "Replace hoàn tất", `${count} ô`, { id: "sheet-replace", duration: 2500 });
        setTimeout(() => { $("findReplaceDialog").hidden = true; }, 600);
    } else {
        $("frNote").textContent = "Không tìm thấy ô nào khớp";
        $("frNote").className = "dialog-note warn";
        notify.toast("warn", "Không tìm thấy", "Không có ô nào khớp", { id: "sheet-replace" });
    }
};
$("frFind").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("frReplaceAll").click();
    if (e.key === "Escape") $("frCancel").click();
});






// ============================================================
// NAMED RANGE
// ============================================================
function openNamedRangeDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    const range = `${makeAddr(r1, c1)}:${makeAddr(r2, c2)}`;
    const existing = listNamedRanges(state.workbook);
    const existingHtml = existing.length
        ? existing.map(x => `<div style="font-family:ui-monospace,monospace;font-size:11px;color:var(--text-3)">• ${esc(x.name)} = ${esc(x.sheet)}!${esc(x.range)}</div>`).join("")
        : `<div style="font-size:11px;color:var(--text-4)">(Chưa có named range nào)</div>`;
    const dlg = document.createElement("div");
    dlg.className = "dialog";
    dlg.innerHTML = `
        <div class="dialog-card">
            <div class="dialog-title">${SICON.bookmark} Đặt tên vùng</div>
            <div class="dialog-row"><label>Vùng:</label><span style="font-family:ui-monospace,monospace;color:var(--accent-blue);font-weight:600">${esc(s.name)}!${esc(range)}</span></div>
            <div class="dialog-row"><label>Tên mới:</label><input type="text" id="nrName" placeholder="TồnKho" autocomplete="off"></div>
            <div class="dialog-note">Tên phải bắt đầu bằng chữ cái hoặc _, không dấu cách.</div>
            <div style="margin-bottom:10px;max-height:100px;overflow-y:auto">
                <div style="font-size:11px;font-weight:700;color:var(--text-3);margin-bottom:4px">Named ranges hiện có (${existing.length}):</div>
                ${existingHtml}
            </div>
            <div class="dialog-note" id="nrError" style="color:var(--accent-red)"></div>
            <div class="dialog-actions">
                <button class="tb-btn" id="nrCancel">Hủy</button>
                <button class="tb-btn primary" id="nrApply">Đặt tên</button>
            </div>
        </div>`;
    document.body.appendChild(dlg);
    const nameInput = dlg.querySelector("#nrName");
    nameInput.focus();
    const close = () => dlg.remove();
    dlg.querySelector("#nrCancel").onclick = close;
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
    nameInput.addEventListener("keydown", (e) => { if (e.key === "Enter") dlg.querySelector("#nrApply").click(); if (e.key === "Escape") close(); });
    dlg.querySelector("#nrApply").onclick = () => {
        const name = nameInput.value.trim();
        if (!name) { dlg.querySelector("#nrError").textContent = "Chưa nhập tên."; return; }
        pushHistory(`Named range ${name}`);
        try {
            addNamedRange(state.workbook, name, s.name, range);
            markDirty();
            render();
            notify.toast("ok", "Đã đặt tên vùng", `${name} = ${s.name}!${range}`, { id: "sheet-named", duration: 2500 });
            close();
        } catch (e) {
            dlg.querySelector("#nrError").textContent = e.message;
        }
    };
}
function manageNamedRanges() {
    const list = listNamedRanges(state.workbook);
    if (!list.length) {
        notify.toast("info", "Chưa có named range", "Chọn vùng rồi dùng 'Đặt tên vùng'", { id: "sheet-named-mgr" });
        return;
    }
    const options = [{ value: "", label: "— Đóng —" }].concat(
        list.map((x) => ({ value: x.name, label: `${x.name} = ${x.sheet}!${x.range}` }))
    );
    askChoice("Quản lý tên vùng", `Có ${list.length} tên. Chọn một tên để XÓA:`, options, "")
        .then((name) => {
            if (!name) return;
            pushHistory("Xóa named range");
            removeNamedRange(state.workbook, name);
            markDirty();
            render();
            notify.toast("ok", "Đã xóa named range", name, { id: "sheet-named-mgr", duration: 2000 });
        });
}






// ============================================================
// FORMAT
// ============================================================
function applyFormat(patch) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể định dạng")) return;
    const sheets = getGroupSheets().filter(sh => !sh.protected);
    if (!sheets.length) return;
    pushHistory(sheets.length > 1 ? `Định dạng ${sheets.length} sheet` : "Định dạng ô");
    for (const sh of sheets) {
        forEachSelectedCell((r, c) => setFormat(sh, r, c, patch));
    }
    // ⭐ Font size: tự nới hàng theo cỡ chữ (kiểu AutoFit của Excel).
    if (Number.isFinite(patch.size)) {
        const { r1, r2 } = getSelectionRange();
        const h = Math.max(20, Math.round((20 * patch.size) / 11));
        for (const sh of sheets) {
            if (!sh.rowHeights) sh.rowHeights = {};
            for (let r = Math.max(0, r1); r <= Math.min(r2, sh.rows - 1); r++) {
                if (h <= 20) delete sh.rowHeights[r];
                else sh.rowHeights[r] = h;
            }
        }
    }
    markDirty();
    render();
}
function toggleFormatBool(key) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const fmt = getFormat(s, state.selection.focus.r, state.selection.focus.c);
    const cur = !!(fmt && fmt[key]);
    applyFormat({ [key]: !cur });
}
/** Preset định dạng số từ dropdown Number (Home). */
function applyNumberFormatPreset(kind) {
    const patch = kind === "general"
        ? { percent: false, comma: false, decimals: false, currency: false }
        : kind === "percent"
            ? { percent: true, comma: false, decimals: 2, currency: false }
            : kind === "currency"
                ? { percent: false, comma: true, decimals: 0, currency: "₫" }
                : kind === "comma"
                    ? { percent: false, comma: true, decimals: 2, currency: false }
                    : { percent: false, comma: false, decimals: 2, currency: false };
    applyFormat(patch);
}
const numFormatSelect = $("numFormat");
if (numFormatSelect) {
    numFormatSelect.addEventListener("change", () => applyNumberFormatPreset(numFormatSelect.value));
}
const btnCurrency = $("btnCurrency");
if (btnCurrency) {
    btnCurrency.addEventListener("click", () => {
        if (numFormatSelect) numFormatSelect.value = "currency";
        applyNumberFormatPreset("currency");
    });
}
// ⭐ v3.96: Phông chữ / cỡ chữ / tăng-giảm cỡ chữ
const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];

/** Cỡ kế tiếp trong dãy chuẩn Excel (dir=1 tăng, dir=-1 giảm). */
function nextFontSize(cur, dir) {
    const v = Number.isFinite(cur) ? cur : 11;
    if (dir > 0) {
        const up = FONT_SIZES.find((x) => x > v + 0.01);
        return up ?? 96;
    }
    const down = [...FONT_SIZES].reverse().find((x) => x < v - 0.01);
    return down ?? 6;
}

function applyFontSize(dir) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const fmt = getFormat(s, state.selection.focus.r, state.selection.focus.c);
    applyFormat({ size: nextFontSize(Number(fmt?.size), dir) });
}

$("fmtFont")?.addEventListener("change", (e) => {
    const face = e.target.value;
    if (!face) return;
    applyFormat({ font: face });
});
$("fmtSize")?.addEventListener("change", (e) => {
    const size = parseFloat(e.target.value);
    if (Number.isFinite(size)) applyFormat({ size });
});
$("fmtGrowFont")?.addEventListener("click", () => applyFontSize(1));
$("fmtShrinkFont")?.addEventListener("click", () => applyFontSize(-1));

// Excel: Ctrl+Shift+> tăng cỡ, Ctrl+Shift+< giảm cỡ.
document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || !e.shiftKey) return;
    const t = e.target instanceof HTMLElement ? e.target : null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA"
        || t.tagName === "SELECT" || t.isContentEditable)) return;
    if (e.key === ">" || e.key === ".") {
        e.preventDefault();
        applyFontSize(1);
    } else if (e.key === "<" || e.key === ",") {
        e.preventDefault();
        applyFontSize(-1);
    }
}, true);

$("fmtBold").onclick = () => toggleFormatBool("bold");
$("fmtItalic").onclick = () => toggleFormatBool("italic");
$("fmtUnderline").onclick = () => toggleFormatBool("underline");
$("fmtStrike").onclick = () => toggleFormatBool("strike");
$("fmtWrap").onclick = () => toggleFormatBool("wrap");
$("fmtAlignLeft").onclick = () => applyFormat({ align: "left" });
$("fmtAlignCenter").onclick = () => applyFormat({ align: "center" });
$("fmtAlignRight").onclick = () => applyFormat({ align: "right" });
$("fmtColor").addEventListener("change", (e) => applyFormat({ color: e.target.value }));
$("fmtBg").addEventListener("change", (e) => applyFormat({ bg: e.target.value }));
let _decTimer = null;
$("fmtDecimals").addEventListener("input", (e) => {
    if (_decTimer) clearTimeout(_decTimer);
    _decTimer = setTimeout(() => {
        const v = clamp(parseInt(e.target.value, 10) || 0, 0, 6);
        e.target.value = v;
        applyFormat({ decimals: v });
    }, 400);
});
$("fmtClear").onclick = () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    pushHistory("Xóa định dạng");
    let n = 0;
    // Xóa hoàn toàn format của ô (giá trị ô giữ nguyên)
    forEachSelectedCell((r, c) => {
        const addr = makeAddr(r, c);
        if (s.formats[addr]) {
            delete s.formats[addr];
            n++;
        }
    });
    if (n > 0) {
        markDirty();
        render();
        notify.toast("info", "Đã xóa định dạng", `${n} ô`, { id: "sheet-fmt-clear", duration: 2000 });
    }
};
$("btnGridlines").onclick = () => {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    s.showGridlines = !s.showGridlines;
    markDirty();
    render();
    notify.toast("info", "Lưới: " + (s.showGridlines ? "Bật" : "Tắt"), null, { id: "sheet-gridlines", duration: 2000 });
};
// btnBorders: handler đã được đăng ký trong IIFE initColorButtons (dùng applyQuickBorder)
// Không đăng ký lại ở đây để tránh ghi đè






// ============================================================
// REMOVE DUPLICATES
// ============================================================
function openRemoveDuplicatesDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const sel = $("dupeCol");
    if (!sel) return;
    sel.innerHTML = `<option value="__all__">Tất cả cột</option>`;
    for (let c = 0; c < s.cols; c++) {
        const opt = document.createElement("option");
        opt.value = String(c);
        opt.textContent = `${numToCol(c)}${s.hasHeader ? " — " + (getCellAt(s.cells, 0, c) || "(trống)") : ""}`;
        sel.appendChild(opt);
    }
    $("dupeHasHeader").checked = !!s.hasHeader;
    $("dupeNote").textContent = "";
    $("removeDupesDialog").hidden = false;
}
$("dupeCancel")?.addEventListener("click", () => { $("removeDupesDialog").hidden = true; });
$("dupeApply")?.addEventListener("click", () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const colSel = $("dupeCol").value;
    const hasHeader = $("dupeHasHeader").checked;
    const startRow = hasHeader ? 1 : 0;
    const seen = new Set();
    const toDelete = [];
    for (let r = startRow; r < s.rows; r++) {
        if (!isRowVisible(s, r)) continue;
        let key;
        if (colSel === "__all__") {
            const row = [];
            for (let c = 0; c < s.cols; c++) row.push(String(getCellAt(s.cells, r, c) ?? ""));
            key = row.join("|");
        } else {
            key = String(getCellAt(s.cells, r, parseInt(colSel, 10)) ?? "");
        }
        if (seen.has(key)) toDelete.push(r);
        else seen.add(key);
    }
    if (!toDelete.length) {
        $("dupeNote").textContent = "Không tìm thấy dòng trùng lặp.";
        return;
    }
    pushHistory(`Xóa ${toDelete.length} dòng trùng`);
    for (let i = toDelete.length - 1; i >= 0; i--) {
        s.cells = deleteRow(s.cells, toDelete[i], 1);
        s.rows--;
    }
    $("removeDupesDialog").hidden = true;
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", "Đã xóa dòng trùng", `${toDelete.length} dòng`, { id: "sheet-dupes", duration: 2500 });
});






// ============================================================
// TEXT TO COLUMNS
// ============================================================
function openTextToColumnsDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    $("ttcDelim").value = ",";
    $("ttcTrim").checked = true;
    $("ttcNote").textContent = "";
    $("textToColsDialog").hidden = false;
}
$("ttcCancel")?.addEventListener("click", () => { $("textToColsDialog").hidden = true; });
$("ttcApply")?.addEventListener("click", () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const delim = $("ttcDelim").value || ",";
    const trim = $("ttcTrim").checked;
    const { r1, r2, c1 } = getSelectionRange();
    let totalSplit = 0;
    let maxCols = s.cols;
    pushHistory("Text to Columns");
    for (let r = r1; r <= r2; r++) {
        const raw = getCellAt(s.cells, r, c1);
        if (!raw || typeof raw !== "string") continue;
        const parts = raw.split(delim);
        if (parts.length <= 1) continue;
        totalSplit++;
        for (let i = 0; i < parts.length; i++) {
            const val = trim ? parts[i].trim() : parts[i];
            const targetC = c1 + i;
            setCellAt(s.cells, r, targetC, val);
            if (targetC + 1 > maxCols) maxCols = targetC + 1;
        }
    }
    if (maxCols > s.cols) s.cols = maxCols;
    $("textToColsDialog").hidden = true;
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", "Đã tách cột", `${totalSplit} dòng → ${maxCols} cột`, { id: "sheet-ttc", duration: 2500 });
});






// ============================================================
// PRINT
// ============================================================
function doPrint() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const printArea = $("printArea");
    if (!printArea) return;
    // ⭐ Page Layout: @page size/orientation/margins (mm)
    const ps = s.pageSetup || {};
    const m = ps.margins || { top: 19, right: 19, bottom: 19, left: 19 };
    let pageStyle = document.getElementById("printPageStyle");
    if (!pageStyle) {
        pageStyle = document.createElement("style");
        pageStyle.id = "printPageStyle";
        document.head.appendChild(pageStyle);
    }
    pageStyle.textContent = "@page { size: " + (ps.paper || "A4") + " " +
        (ps.orientation === "landscape" ? "landscape" : "portrait") + "; margin: " +
        m.top + "mm " + m.right + "mm " + m.bottom + "mm " + m.left + "mm; }";
    // ⭐ Print Area (nếu đặt) — giới hạn hàng/cột in.
    let r1 = 0, r2 = s.rows - 1, c1 = 0, c2 = s.cols - 1;
    if (s.printArea) {
        try {
            const p = parseRange(s.printArea);
            r1 = Math.max(0, p.r1);
            r2 = Math.min(s.rows - 1, p.r2);
            c1 = Math.max(0, p.c1);
            c2 = Math.min(s.cols - 1, p.c2);
        } catch { /* vùng in lỗi → in cả sheet */ }
    }
    let html = `<table><thead><tr>`;
    html += `<th></th>`;
    for (let c = c1; c <= c2; c++) {
        if (isColHidden(s, c)) continue;
        html += `<th>${numToCol(c)}</th>`;
    }
    html += `</tr></thead><tbody>`;
    for (let r = r1; r <= r2; r++) {
        if (!isRowVisible(s, r)) continue;
        html += `<tr><td><b>${r + 1}</b></td>`;
        for (let c = c1; c <= c2; c++) {
            if (isColHidden(s, c)) continue;
            const v = computeCell(s.name, r, c);
            html += `<td>${esc(v == null ? "" : String(v))}</td>`;
        }
        html += `</tr>`;
    }
    html += `</tbody></table>`;
    printArea.innerHTML = html;
    printArea.style.display = "block";
    window.print();
    setTimeout(() => { printArea.style.display = "none"; }, 100);
    notify.toast("info", "Đã mở dialog in", s.name, { id: "sheet-print", duration: 2000 });
}
$("btnPrint")?.addEventListener("click", doPrint);






// ============================================================
// EXPORTS
// ============================================================
export {
  openFindReplace,
  openNamedRangeDialog,
  manageNamedRanges,
  applyFormat,
  toggleFormatBool,
  applyNumberFormatPreset,
  _decTimer,
  openRemoveDuplicatesDialog,
  openTextToColumnsDialog,
  doPrint
};
