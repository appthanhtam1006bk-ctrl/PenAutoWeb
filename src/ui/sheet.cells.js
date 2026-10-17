// ============================================================
// PenAutoWeb Sheet IDE — Cells (validation dropdown · Excel B insert/delete/painter/zoom · cell info · merge/comment/validation/CF) (v3.20.6 · P5)
// ============================================================

import { getActiveSheet,
    addMerge, removeMerge, findMergeAt,
    setComment, removeComment, getComment,
    setValidation, removeValidation, getValidation,
    addConditionalFormat, removeConditionalFormat, getFormatsForCell, getBorder,
    setFreeze
} from "../core/table/workbook.js";
import {
    getCellAt, setCellAt
} from "../core/table/sparse.js";
import { makeAddr, parseAddr, numToCol } from "../core/table/addr.js";
import { isFormula } from "../core/table/formula.js";
import { notify } from "../shared/notify.js";
import { askChoice, showPrompt } from "./sheet.prompt.js";
import { getGroupSheets } from "./sheet.groups.js";
import { blockIfProtected } from "./sheet.protect.js";
import { SICON } from "./sheet.icons.js";
import { resolveFilterRange } from "./sheet.filtersort.js";
import {
  $,
  computeCell,
  esc,
  getFilterRange,
  getFormat,
  invalidateFormulaCache,
  isErrorValue,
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
  coerce
} from "./sheet.edit.js";
import {
  forEachSelectedCell
} from "./sheet.clipboard.js";
import {
  stopDrawBorder
} from "./sheet.borders.js";

// ============================================================
// VALIDATION DROPDOWN
// ============================================================
let _valDDEl = null;
function showValidationDropdown(r, c, x, y) {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const addr = makeAddr(r, c);
    const val = getValidation(s, addr);
    if (!val || val.type !== "list") return;
    if (!_valDDEl) {
        _valDDEl = document.createElement("div");
        _valDDEl.className = "validation-dd";
        document.body.appendChild(_valDDEl);
    }
    _valDDEl.innerHTML = (val.values || []).map(v =>
        `<div class="vd-item" data-value="${esc(String(v))}">${esc(String(v))}</div>`
    ).join("");
    _valDDEl.hidden = false;
    _valDDEl.style.left = x + "px";
    _valDDEl.style.top = y + "px";
    _valDDEl.querySelectorAll(".vd-item").forEach(el => {
        el.addEventListener("mousedown", (e) => {
            e.preventDefault();
            pushHistory(`Chọn dropdown ${addr}`);
            setCellAt(s.cells, r, c, coerce(el.dataset.value));
            invalidateFormulaCache();
            markDirty();
            render();
            _valDDEl.hidden = true;
        });
    });
    setTimeout(() => {
        const off = (ev) => {
            if (_valDDEl.contains(ev.target)) return;
            _valDDEl.hidden = true;
            document.removeEventListener("mousedown", off);
        };
        document.addEventListener("mousedown", off);
    }, 0);
}






// ============================================================
// EXCEL B — INSERT/DELETE CELLS (shift) · FORMAT PAINTER · ZOOM · FREEZE-AT-SEL · FILTER-BY-CELL
// ============================================================
function insertCellsShift(dir) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể chèn ô")) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    pushHistory(dir === "right" ? "Chèn ô (dời phải)" : "Chèn ô (dời xuống)");
    if (dir === "right") {
        for (let r = r1; r <= r2; r++) {
            for (let c = s.cols - 1; c >= c1; c--) {
                const srcC = c - (c2 - c1 + 1);
                const v = srcC >= 0 ? getCellAt(s.cells, r, srcC) : "";
                if (c >= c1 && c <= c2 && srcC < c1) setCellAt(s.cells, r, c, "");
                else if (c > c2) setCellAt(s.cells, r, c, v ?? "");
            }
            for (let c = c1; c <= c2; c++) setCellAt(s.cells, r, c, "");
        }
    } else {
        for (let c = c1; c <= c2; c++) {
            for (let r = s.rows - 1; r >= r1; r--) {
                const srcR = r - (r2 - r1 + 1);
                const v = srcR >= 0 ? getCellAt(s.cells, srcR, c) : "";
                if (r >= r1 && r <= r2 && srcR < r1) setCellAt(s.cells, r, c, "");
                else if (r > r2) setCellAt(s.cells, r, c, v ?? "");
            }
            for (let r = r1; r <= r2; r++) setCellAt(s.cells, r, c, "");
        }
    }
    invalidateFormulaCache();
    markDirty();
    render();
}
function deleteCellsShift(dir) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể xóa ô")) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    pushHistory(dir === "left" ? "Xóa ô (dồn trái)" : "Xóa ô (dồn lên)");
    if (dir === "left") {
        for (let r = r1; r <= r2; r++) {
            for (let c = c1; c < s.cols; c++) {
                const v = getCellAt(s.cells, r, c + (c2 - c1 + 1));
                setCellAt(s.cells, r, c, v ?? "");
            }
        }
    } else {
        for (let c = c1; c <= c2; c++) {
            for (let r = r1; r < s.rows; r++) {
                const v = getCellAt(s.cells, r + (r2 - r1 + 1), c);
                setCellAt(s.cells, r, c, v ?? "");
            }
        }
    }
    invalidateFormulaCache();
    markDirty();
    render();
}
// ⭐ Format Painter: click 1 lần sơn 1 vùng, dblclick giữ chế độ tới khi Esc
function startPaintFormat(sticky) {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    if (state.drawing) stopDrawBorder();
    const f = getFormat(s, state.selection.focus.r, state.selection.focus.c);
    state.paintFormat = { fmt: { ...(f || {}) }, sticky: !!sticky };
    document.body.style.cursor = "copy";
    notify.toast("info", sticky ? "Sơn định dạng (dblclick — Esc để thoát)" : "Sơn định dạng: chọn vùng đích",
        null, { id: "sheet-paint", duration: 2500 });
}
function applyPaintFormat() {
    const s = getActiveSheet(state.workbook);
    if (!s || !state.paintFormat) return false;
    if (blockIfProtected("Không thể dán định dạng")) return false;
    const { fmt, sticky } = state.paintFormat;
    if (!fmt || !Object.keys(fmt).length) {
        notify.toast("warn", "Ô nguồn không có định dạng", null, { id: "sheet-paint" });
        return false;
    }
    pushHistory("Sơn định dạng");
    forEachSelectedCell((r, c) => setFormat(s, r, c, { ...fmt }));
    markDirty();
    render();
    if (!sticky) {
        state.paintFormat = null;
        document.body.style.cursor = "";
    }
    return true;
}
function freezeAtSelection() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    pushHistory("Freeze tại ô đang chọn");
    setFreeze(s, state.selection.focus.r, state.selection.focus.c);
    markDirty();
    render();
    notify.toast("ok", `Freeze tại ${makeAddr(state.selection.focus.r, state.selection.focus.c)}`,
        null, { id: "sheet-freeze", duration: 2000 });
}
function filterBySelectedCell() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { r, c } = state.selection.focus;
    let fr = getFilterRange(s);
    if (!s.autoFilter || !fr) {
        fr = resolveFilterRange(s);
        if (!fr) return;
        s.filterRange = fr;
        s.autoFilter = true;
        s.filters = {};
    }
    if (c < fr.c1 || c > fr.c2) {
        notify.toast("warn", "Ô nằm ngoài vùng AutoFilter",
            `${numToCol(c)} không thuộc ${makeAddr(fr.r1, fr.c1)}:${makeAddr(fr.r2, fr.c2)}`,
            { id: "sheet-filter", duration: 2600 });
        return;
    }
    const v = String(getCellAt(s.cells, r, c) ?? "");
    if (!s.filters) s.filters = {};
    pushHistory(`Lọc cột ${numToCol(c)} theo "${v.slice(0, 20)}"`);
    s.filters[c] = { values: [v] };
    markDirty();
    render();
    notify.toast("ok", `Đã lọc cột ${numToCol(c)}`, v.slice(0, 30), { id: "sheet-filter", duration: 2000 });
}
function clearColumnFilter(c) {
    const s = getActiveSheet(state.workbook);
    if (!s || !s.filters?.[c]) return;
    pushHistory(`Xóa lọc cột ${numToCol(c)}`);
    delete s.filters[c];
    markDirty();
    render();
}
// ⭐ Trace precedents/dependents (tô màu ô tham chiếu, Esc để xóa)
function parseFormulaRefs(raw) {
    const refs = [];
    if (!isFormula(raw)) return refs;
    const re = /(\$?)([A-Z]+)(\$?)(\d+)/g;
    let m;
    while ((m = re.exec(raw))) {
        try {
            const p = parseAddr(m[2] + m[4]);
            refs.push({ r: p.row, c: p.col });
        } catch {}
    }
    return refs;
}
function showPrecedents() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const { r, c } = state.selection.focus;
    const raw = getCellAt(s.cells, r, c);
    if (!isFormula(raw)) {
        notify.toast("info", "Ô hiện tại không chứa công thức", null, { id: "sheet-trace", duration: 2000 });
        return;
    }
    state.trace = { kind: "prec", cells: parseFormulaRefs(raw).slice(0, 20) };
    render();
    notify.toast("ok", `Tiền lệ: ${state.trace.cells.length} ô`, "Esc để xóa", { id: "sheet-trace", duration: 2500 });
}
function showDependents() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const { r, c } = state.selection.focus;
    const target = makeAddr(r, c).toUpperCase();
    const found = [];
    for (const addr of Object.keys(s.cells || {})) {
        if (found.length >= 20) break;
        const raw = s.cells[addr];
        if (!isFormula(raw)) continue;
        if (String(raw).toUpperCase().includes(target)) {
            try {
                const p = parseAddr(addr);
                found.push({ r: p.row, c: p.col });
            } catch {}
        }
    }
    state.trace = { kind: "dep", cells: found };
    render();
    notify.toast(found.length ? "ok" : "info", found.length ? `Phụ thuộc: ${found.length} ô` : "Không có ô nào tham chiếu tới ô này",
        "Esc để xóa", { id: "sheet-trace", duration: 2500 });
}
function clearTrace() {
    if (!state.trace) return;
    state.trace = null;
    render();
}





// ============================================================
// CELL INFO
// ============================================================
function openCellInfo() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const { r, c } = state.selection.focus;
    const raw = getCellAt(s.cells, r, c);
    const computed = computeCell(s.name, r, c);
    const fmt = getFormat(s, r, c);
    const addr = makeAddr(r, c);
    const cmt = s.comments?.[addr];
    const val = s.validations?.[addr];
    const merge = findMergeAt(s, r, c);
    const cfList = getFormatsForCell(s, r, c, computed);
    const border = getBorder(s, r, c);
    $("infoAddr").textContent = addr;
    $("infoRaw").textContent = raw == null ? "(trống)" : String(raw);
    $("infoComputed").textContent = computed == null ? "(trống)" : String(computed);
    $("infoType").textContent = typeof computed === "boolean" ? "boolean"
        : typeof computed === "number" ? "number"
        : typeof computed === "string" && isErrorValue(computed) ? "error"
        : computed == null || computed === "" ? "empty" : "string";
    $("infoFormula").textContent = isFormula(raw) ? raw : "—";
    $("infoSheet").textContent = s.name;
    $("infoFormat").textContent = fmt ? JSON.stringify(fmt) : "—";
    const extras = [];
    if (merge) extras.push(`Merge: ${merge}`);
    if (cmt) extras.push(`Comment (${cmt.author}): ${cmt.text}`);
    if (val) extras.push(`Validation: ${val.type}`);
    if (cfList.length) extras.push(`Conditional: ${cfList.length} rule`);
    if (border) {
        const edges = Object.keys(border).join(", ");
        extras.push(`Borders: ${edges}`);
    }
    const infoExtra = $("infoExtra");
    if (infoExtra) {
        infoExtra.innerHTML = extras.length
            ? extras.map(x => `<div class="info-row"><span class="info-lbl">•</span><span class="info-val">${esc(x)}</span></div>`).join("")
            : "";
    }
    $("infoDialog").hidden = false;
}
$("infoClose").onclick = () => { $("infoDialog").hidden = true; };






// ============================================================
// MERGE / COMMENT / VALIDATION / CONDITIONAL FORMAT
// ============================================================
function mergeSelection() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể gộp ô")) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    if (r1 === r2 && c1 === c2) {
        notify.toast("warn", "Không gộp được", "Chọn ít nhất 2 ô", { id: "sheet-merge" });
        return;
    }
    const ref = `${makeAddr(r1, c1)}:${makeAddr(r2, c2)}`;
    pushHistory(`Gộp ô ${ref}`);
    try {
        addMerge(s, ref);
        for (let r = r1; r <= r2; r++) {
            for (let c = c1; c <= c2; c++) {
                if (r === r1 && c === c1) continue;
                setCellAt(s.cells, r, c, "");
            }
        }
        markDirty();
        render();
        notify.toast("ok", "Đã gộp ô", ref, { id: "sheet-merge", duration: 2000 });
    } catch (e) {
        notify.toast("error", "Gộp thất bại", e.message, { id: "sheet-merge" });
    }
}
/** Excel: Merge Across — gộp từng hàng trong vùng chọn. */
function mergeAcrossSelection() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể gộp ô")) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    if (c1 === c2) {
        notify.toast("warn", "Không gộp ngang được", "Chọn ít nhất 2 cột", { id: "sheet-merge" });
        return;
    }
    pushHistory(`Gộp ngang ${makeAddr(r1, c1)}:${makeAddr(r2, c2)}`);
    for (let r = r1; r <= r2; r++) {
        try {
            addMerge(s, `${makeAddr(r, c1)}:${makeAddr(r, c2)}`);
            for (let c = c1 + 1; c <= c2; c++) setCellAt(s.cells, r, c, "");
        } catch { /* bỏ qua hàng lỗi */ }
    }
    markDirty();
    render();
    notify.toast("ok", "Đã gộp ngang", `${r2 - r1 + 1} hàng`, { id: "sheet-merge", duration: 2000 });
}
function unmergeSelection() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể bỏ gộp ô")) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    const ref = `${makeAddr(r1, c1)}:${makeAddr(r2, c2)}`;
    pushHistory(`Bỏ gộp ${ref}`);
    try {
        removeMerge(s, ref);
        markDirty();
        render();
        notify.toast("ok", "Đã bỏ gộp", ref, { id: "sheet-unmerge", duration: 2000 });
    } catch (e) {
        notify.toast("error", "Bỏ gộp thất bại", e.message, { id: "sheet-unmerge" });
    }
}
function unmergeAtCursor() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể bỏ gộp ô")) return;
    const { r, c } = state.selection.focus;
    const m = findMergeAt(s, r, c);
    if (!m) {
        notify.toast("warn", "Ô này không gộp", null, { id: "sheet-unmerge" });
        return;
    }
    pushHistory(`Bỏ gộp ${m}`);
    removeMerge(s, m);
    markDirty();
    render();
    notify.toast("ok", "Đã bỏ gộp", m, { id: "sheet-unmerge", duration: 2000 });
}
function openCommentDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { r, c } = state.selection.focus;
    const addr = makeAddr(r, c);
    const cur = getComment(s, addr) || {};
    showPrompt({
        title: `Chú thích ô ${addr}`,
        label: "Nội dung:",
        value: cur.text || "",
        multiline: true
    }).then((text) => {
        if (text == null) return;
        pushHistory(`Chú thích ${addr}`);
        if (text.trim() === "") removeComment(s, addr);
        else setComment(s, addr, text, "user");
        markDirty();
        render();
        document.dispatchEvent(new CustomEvent("paw:comments-changed"));
        notify.toast("ok",
            text.trim() === "" ? `Đã xóa chú thích ${addr}` : `Đã thêm chú thích ${addr}`,
            null, { id: "sheet-comment", duration: 2000 });
    });
}
function openValidationDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { r, c } = state.selection.focus;
    const addr = makeAddr(r, c);
    const cur = getValidation(s, addr) || {};
    const dlg = document.createElement("div");
    dlg.className = "dialog";
    dlg.innerHTML = `
        <div class="dialog-card">
            <div class="dialog-title">${SICON.search} Kiểm tra dữ liệu — ${esc(addr)}</div>
            <div class="dialog-row"><label>Kiểu:</label>
                <select id="valType">
                    <option value=""      ${!cur.type ? "selected" : ""}>(Không kiểm tra)</option>
                    <option value="list"   ${cur.type === "list" ? "selected" : ""}>Danh sách</option>
                    <option value="number" ${cur.type === "number" ? "selected" : ""}>Số (min/max, nguyên)</option>
                    <option value="date"   ${cur.type === "date" ? "selected" : ""}>Ngày (từ–đến)</option>
                    <option value="text"   ${cur.type === "text" ? "selected" : ""}>Độ dài chuỗi</option>
                    <option value="regex"  ${cur.type === "regex" ? "selected" : ""}>Regex</option>
                </select>
            </div>
            <div id="valListRow" class="dialog-row" style="display:none"><label>Giá trị:</label><input type="text" id="valListValues" placeholder="A, B, C" value="${esc((cur.values || []).join(", "))}"></div>
            <div id="valNumRow" style="display:none">
                <div class="dialog-row"><label>Min:</label><input type="number" id="valNumMin" value="${cur.min ?? ""}"></div>
                <div class="dialog-row"><label>Max:</label><input type="number" id="valNumMax" value="${cur.max ?? ""}"></div>
                <div class="dialog-row"><label>Số nguyên:</label><input type="checkbox" id="valNumInt" ${cur.integer ? "checked" : ""}></div>
            </div>
            <div id="valDateRow" style="display:none">
                <div class="dialog-row"><label>Từ ngày:</label><input type="text" id="valDateMin" placeholder="2026-01-01" value="${esc(cur.min || "")}"></div>
                <div class="dialog-row"><label>Đến ngày:</label><input type="text" id="valDateMax" placeholder="2026-12-31" value="${esc(cur.max || "")}"></div>
            </div>
            <div id="valTextRow" style="display:none">
                <div class="dialog-row"><label>Min length:</label><input type="number" id="valTextMin" value="${cur.minLen ?? ""}"></div>
                <div class="dialog-row"><label>Max length:</label><input type="number" id="valTextMax" value="${cur.maxLen ?? ""}"></div>
            </div>
            <div id="valRegexRow" class="dialog-row" style="display:none"><label>Pattern:</label><input type="text" id="valRegexPat" placeholder="^\\d{3}$" value="${esc(cur.pattern || "")}"></div>
            <div class="dialog-actions">
                <button class="tb-btn" id="valCancel">Hủy</button>
                <button class="tb-btn danger" id="valRemove">Xóa</button>
                <button class="tb-btn primary" id="valApply">Áp dụng</button>
            </div>
        </div>`;
    document.body.appendChild(dlg);
    const typeSel = dlg.querySelector("#valType");
    const rows = { list: dlg.querySelector("#valListRow"), number: dlg.querySelector("#valNumRow"), date: dlg.querySelector("#valDateRow"), text: dlg.querySelector("#valTextRow"), regex: dlg.querySelector("#valRegexRow") };
    function syncRows() { for (const [k, el] of Object.entries(rows)) el.style.display = typeSel.value === k ? "" : "none"; }
    typeSel.addEventListener("change", syncRows);
    syncRows();
    const close = () => dlg.remove();
    dlg.querySelector("#valCancel").onclick = close;
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
    dlg.querySelector("#valRemove").onclick = () => {
        pushHistory(`Xóa validation ${addr}`);
        removeValidation(s, addr);
        markDirty();
        render();
        notify.toast("ok", `Đã xóa validation ${addr}`, null, { id: "sheet-validation", duration: 2000 });
        close();
    };
    dlg.querySelector("#valApply").onclick = () => {
        const type = typeSel.value;
        let config = null;
        if (type === "list") config = { type: "list", values: dlg.querySelector("#valListValues").value.split(",").map(x => x.trim()).filter(Boolean) };
        else if (type === "number") { config = { type: "number" }; const mn = dlg.querySelector("#valNumMin").value; const mx = dlg.querySelector("#valNumMax").value; if (mn !== "") config.min = Number(mn); if (mx !== "") config.max = Number(mx); if (dlg.querySelector("#valNumInt").checked) config.integer = true; }
        else if (type === "date") { config = { type: "date" }; const mn = dlg.querySelector("#valDateMin").value.trim(); const mx = dlg.querySelector("#valDateMax").value.trim(); if (mn) config.min = mn; if (mx) config.max = mx; }
        else if (type === "text") { config = { type: "text" }; const mn = dlg.querySelector("#valTextMin").value; const mx = dlg.querySelector("#valTextMax").value; if (mn !== "") config.minLen = Number(mn); if (mx !== "") config.maxLen = Number(mx); }
        else if (type === "regex") config = { type: "regex", pattern: dlg.querySelector("#valRegexPat").value };
        pushHistory(`Validation ${addr}`);
        if (config) setValidation(s, addr, config); else removeValidation(s, addr);
        markDirty();
        render();
        notify.toast("ok",
            config ? `Đã đặt validation ${addr} (${config.type})` : `Đã xóa validation ${addr}`,
            null, { id: "sheet-validation", duration: 2000 });
        close();
    };
}
function openConditionalFormatDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    const range = `${makeAddr(r1, c1)}:${makeAddr(r2, c2)}`;
    const dlg = document.createElement("div");
    dlg.className = "dialog";
    dlg.innerHTML = `
        <div class="dialog-card">
            <div class="dialog-title">${SICON.palette} Định dạng có điều kiện</div>
            <div class="dialog-row"><label>Vùng:</label><span style="font-family:ui-monospace,monospace;color:var(--accent-blue);font-weight:600">${esc(range)}</span></div>
            <div class="dialog-row"><label>Kiểu điều kiện:</label>
                <select id="cfType">
                    <option value="cellIs">So sánh ô với giá trị</option>
                    <option value="contains">Chứa chuỗi</option>
                    <option value="custom">Công thức tùy chỉnh</option>
                </select>
            </div>
            <div id="cfCellIsRows">
                <div class="dialog-row"><label>Toán tử:</label><select id="cfOp"><option value=">">Lớn hơn (&gt;)</option><option value="<">Nhỏ hơn (&lt;)</option><option value=">=">≥</option><option value="<=">≤</option><option value="==">Bằng (==)</option><option value="!=">Khác (!=)</option><option value="between">Giữa</option></select></div>
                <div class="dialog-row"><label>Giá trị:</label><input type="text" id="cfVal1" value="0"></div>
                <div class="dialog-row" id="cfVal2Row" style="display:none"><label>Giá trị 2:</label><input type="text" id="cfVal2" value=""></div>
            </div>
            <div id="cfContainsRow" class="dialog-row" style="display:none"><label>Chuỗi chứa:</label><input type="text" id="cfContainsVal" placeholder="abc"></div>
            <div id="cfCustomRow" class="dialog-row" style="display:none"><label>Công thức:</label><input type="text" id="cfCustomExpr" placeholder="{{ value > 100 }}"></div>
            <div class="dialog-row"><label>Màu nền:</label><input type="color" id="cfBg" value="#7f1d1d"></div>
            <div class="dialog-row"><label>Màu chữ:</label><input type="color" id="cfColor" value="#fecaca"></div>
            <div style="margin:8px 0"><span class="cf-preview-cell" id="cfPreview" style="background:#7f1d1d;color:#fecaca">Preview</span></div>
            <div class="dialog-actions">
                <button class="tb-btn" id="cfCancel">Hủy</button>
                <button class="tb-btn primary" id="cfApply">Áp dụng</button>
            </div>
        </div>`;
    document.body.appendChild(dlg);
    const typeSel = dlg.querySelector("#cfType");
    const cellIsRows = dlg.querySelector("#cfCellIsRows");
    const containsRow = dlg.querySelector("#cfContainsRow");
    const customRow = dlg.querySelector("#cfCustomRow");
    const opSel = dlg.querySelector("#cfOp");
    const val2Row = dlg.querySelector("#cfVal2Row");
    function syncRows() {
        const t = typeSel.value;
        cellIsRows.style.display = t === "cellIs" ? "" : "none";
        containsRow.style.display = t === "contains" ? "" : "none";
        customRow.style.display = t === "custom" ? "" : "none";
        val2Row.style.display = opSel.value === "between" ? "" : "none";
    }
    function updatePreview() {
        const bg = dlg.querySelector("#cfBg").value;
        const color = dlg.querySelector("#cfColor").value;
        const prev = dlg.querySelector("#cfPreview");
        if (prev) { prev.style.background = bg; prev.style.color = color; }
    }
    typeSel.addEventListener("change", syncRows);
    opSel.addEventListener("change", syncRows);
    dlg.querySelector("#cfBg").addEventListener("input", updatePreview);
    dlg.querySelector("#cfColor").addEventListener("input", updatePreview);
    syncRows();
    const close = () => dlg.remove();
    dlg.querySelector("#cfCancel").onclick = close;
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
    dlg.querySelector("#cfApply").onclick = () => {
        const type = typeSel.value;
        let cond = null;
        if (type === "cellIs") {
            const op = opSel.value;
            const v1 = dlg.querySelector("#cfVal1").value;
            cond = { type: "cellIs", op, value: isNaN(Number(v1)) ? v1 : Number(v1) };
            if (op === "between") { const v2 = dlg.querySelector("#cfVal2").value; cond.value2 = isNaN(Number(v2)) ? v2 : Number(v2); }
        } else if (type === "contains") cond = { type: "contains", value: dlg.querySelector("#cfContainsVal").value };
        else if (type === "custom") cond = { type: "custom", expr: dlg.querySelector("#cfCustomExpr").value };
        if (!cond) return;
        pushHistory(`Conditional format ${range}`);
        addConditionalFormat(s, { range, cond, style: { bg: dlg.querySelector("#cfBg").value, color: dlg.querySelector("#cfColor").value } });
        markDirty();
        render();
        notify.toast("ok", "Đã thêm định dạng", range, { id: "sheet-cf", duration: 2500 });
        close();
    };
}
function listConditionalFormats() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const list = s.conditionalFormats || [];
    if (!list.length) {
        notify.toast("info", "Chưa có định dạng", "Sheet này chưa có conditional format nào", { id: "sheet-cf-list" });
        return;
    }
    const options = [{ value: "", label: "— Đóng —" }].concat(
        list.map((f) => ({
            value: String(f.id),
            label: `${f.range}  [${f.cond.type}]  ${JSON.stringify(f.cond).slice(0, 50)}`
        }))
    );
    askChoice("Định dạng có điều kiện", `Có ${list.length} định dạng. Chọn một định dạng để XÓA:`, options, "")
        .then((id) => {
            if (!id) return;
            const f = list.find((x) => String(x.id) === id);
            if (!f) return;
            pushHistory("Xóa CF");
            removeConditionalFormat(s, f.id);
            markDirty();
            render();
            notify.toast("ok", "Đã xóa CF", f.range, { id: "sheet-cf-list", duration: 2000 });
        });
}






// ============================================================
// FORMAT CELLS DIALOG (Excel — Ctrl+1)
// ============================================================
let _fcBound = false;
let _fcBgCleared = false;
function fcEls() {
    return {
        dlg: $("formatCellsDialog"), cat: $("fcNumberCat"), dec: $("fcDecimals"),
        align: $("fcAlign"), wrap: $("fcWrap"), color: $("fcColor"), bg: $("fcBg")
    };
}
function bindFormatCellsDialog() {
    if (_fcBound) return;
    const dlg = $("formatCellsDialog");
    if (!dlg) return;
    _fcBound = true;
    dlg.querySelectorAll(".fc-tab").forEach(tab => tab.addEventListener("click", () => {
        dlg.querySelectorAll(".fc-tab").forEach(t => t.classList.remove("active"));
        tab.classList.add("active");
        const target = tab.dataset.fcTab;
        dlg.querySelectorAll(".fc-panel").forEach(p => { p.hidden = p.dataset.fcPanel !== target; });
    }));
    dlg.querySelectorAll(".fc-toggle").forEach(b => b.addEventListener("click", () => b.classList.toggle("active")));
    $("fcBg")?.addEventListener("input", () => { _fcBgCleared = false; });
    $("fcColorClear")?.addEventListener("click", () => { const e = $("fcColor"); if (e) e.value = "#201f1e"; });
    $("fcBgClear")?.addEventListener("click", () => { _fcBgCleared = true; const e = $("fcBg"); if (e) e.value = "#ffffff"; });
    $("fcCancel")?.addEventListener("click", () => { dlg.hidden = true; });
    $("fcApply")?.addEventListener("click", applyFormatCellsDialog);
    dlg.addEventListener("mousedown", (e) => { if (e.target === dlg) dlg.hidden = true; });
}
function openFormatCellsDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) { notify.toast("warn", "Không định dạng được", "Sheet chỉ đọc / chưa chọn", { id: "sheet-fc" }); return; }
    bindFormatCellsDialog();
    const E = fcEls();
    if (!E.dlg) return;
    const { r, c } = state.selection.focus;
    const fmt = getFormat(s, r, c) || {};
    E.cat.value = fmt.percent ? "percent" : (fmt.comma ? "comma" : (Number.isInteger(fmt.decimals) ? "number" : "general"));
    E.dec.value = Number.isInteger(fmt.decimals) ? fmt.decimals : 0;
    E.align.value = fmt.align || "";
    E.wrap.checked = !!fmt.wrap;
    E.color.value = fmt.color || "#201f1e";
    E.bg.value = fmt.bg || "#ffffff";
    _fcBgCleared = !fmt.bg;
    document.querySelectorAll(".fc-toggle").forEach(b => b.classList.toggle("active", !!fmt[b.dataset.fcAttr]));
    document.querySelectorAll(".fc-tab").forEach((t, i) => t.classList.toggle("active", i === 0));
    document.querySelectorAll(".fc-panel").forEach((p, i) => { p.hidden = i !== 0; });
    const sel = getSelectionRange();
    const note = $("fcNote");
    if (note) note.textContent = (sel.r1 === sel.r2 && sel.c1 === sel.c2)
        ? `Áp dụng cho ô ${makeAddr(r, c)}` : "Áp dụng cho vùng đang chọn";
    E.dlg.hidden = false;
}
function applyFormatCellsDialog() {
    const s = getActiveSheet(state.workbook);
    const E = fcEls();
    if (E.dlg) E.dlg.hidden = true;
    if (!s || s.isDoc) return;
    const cat = E.cat.value;
    const dec = parseInt(E.dec.value, 10);
    const patch = {
        percent: cat === "percent" ? true : false,
        comma: cat === "comma" ? true : false,
        decimals: (cat === "number" || cat === "comma" || cat === "percent") && Number.isInteger(dec) && dec >= 0 ? dec : false,
        align: E.align.value || false,
        wrap: !!E.wrap.checked,
        color: (E.color.value && E.color.value !== "#201f1e") ? E.color.value : false,
        bg: _fcBgCleared ? false : ((E.bg.value && E.bg.value !== "#ffffff") ? E.bg.value : false)
    };
    document.querySelectorAll(".fc-toggle").forEach(b => { patch[b.dataset.fcAttr] = b.classList.contains("active"); });
    const sheets = getGroupSheets();
    pushHistory(sheets.length > 1 ? `Định dạng ${sheets.length} sheet` : "Định dạng ô");
    for (const sh of sheets) {
        forEachSelectedCell((r, c) => setFormat(sh, r, c, { ...patch }));
    }
    markDirty();
    render();
    notify.toast("ok", "Đã định dạng ô", sheets.length > 1 ? `${sheets.length} sheet` : null,
        { id: "sheet-fc-done", duration: 1800 });
}


// ============================================================
// EXPORTS
// ============================================================
export {
  _valDDEl,
  showValidationDropdown,
  insertCellsShift,
  deleteCellsShift,
  startPaintFormat,
  applyPaintFormat,
  freezeAtSelection,
  filterBySelectedCell,
  clearColumnFilter,
  parseFormulaRefs,
  showPrecedents,
  showDependents,
  clearTrace,
  openCellInfo,
  mergeSelection,
  mergeAcrossSelection,
  unmergeSelection,
  unmergeAtCursor,
  openCommentDialog,
  openValidationDialog,
  openConditionalFormatDialog,
  listConditionalFormats,
  openFormatCellsDialog,
  bindFormatCellsDialog
};
