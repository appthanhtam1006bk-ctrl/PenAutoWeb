// ============================================================
// PenAutoWeb — Sheet IDE: Sparklines (v3.107.0 · P12)
// Insert ▸ Sparklines (Line/Column/Win-Loss) + tab ngữ cảnh
// "Sparkline" (type · show points · axis · colors · edit · clear).
// Chỉ phụ thuộc core/table + module lá; insert gọi ngược module này
// — một chiều, không vòng lặp.
// ============================================================

import { getActiveSheet, isRowHidden, isColHidden } from "../core/table/workbook.js";
import { makeAddr, parseAddr, parseRange } from "../core/table/addr.js";
import {
    createSparklineGroup, pairSparklineRanges, sparklineGroupAt,
    clearSparklineAt, clearSparklineGroup, sparklineValues,
    sparklineItemScale, sparklineGroupExtent, sparklineSvg,
    shiftSparklinesForSheet
} from "../core/table/sparklines.js";
import { $, state, esc, computeCell } from "./sheet.core.js";
import { getSelectionRange, render } from "./sheet.render.js";
import { pushHistory, markDirty } from "./sheet.history.js";
import { H } from "./sheet.hooks.js";
import { showContextualTab, hideContextualTab } from "./sheet.contextual.js";
import { blockIfProtected } from "./sheet.protect.js";
import { SICON } from "./sheet.icons.js";
import { notify } from "../shared/notify.js";

const TYPE_LABEL = { line: "Đường", column: "Cột", stacked: "Được/Thua" };

function activeSparkline() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc || state.selectedChartId || state.selectedPictureId) return null;
    const { focus } = state.selection;
    const hit = sparklineGroupAt(s, focus.r, focus.c);
    return hit ? { s, ...hit } : null;
}

// ============================================================
// Render — SVG nhúng vào ô (sau nội dung, pointer-events:none)
// ============================================================
function sparklineSvgFor(s, r, c, w, h) {
    if (!s || !Array.isArray(s.sparklines) || !s.sparklines.length) return "";
    const hit = sparklineGroupAt(s, r, c);
    if (!hit) return "";
    const g = hit.group;
    const getVal = (rr, cc) => {
        if (!g.displayHidden && (isRowHidden(s, rr) || isColHidden(s, cc))) return null;
        return computeCell(s.name, rr, cc);
    };
    const values = sparklineValues(hit.item, getVal);
    const groupExt = (g.minAxisType === "group" || g.maxAxisType === "group")
        ? sparklineGroupExtent(g, getVal) : { min: 0, max: 1 };
    const scale = sparklineItemScale(g, values, groupExt);
    const svg = sparklineSvg(g, values, scale, w, h);
    return svg ? `<span class="spk-cell">${svg}</span>` : "";
}

// ============================================================
// Tab ngữ cảnh Sparkline
// ============================================================
function syncSparklineTab(s) {
    const tab = document.querySelector('.ribbon-tab[data-ribbon-tab="sparkline"]');
    const hit = !state.selectedChartId && !state.selectedPictureId && s && !s.isDoc
        ? sparklineGroupAt(s, state.selection.focus.r, state.selection.focus.c)
        : null;
    if (!hit) {
        if (tab && !tab.hidden) hideContextualTab("sparkline");
        return;
    }
    if (tab && tab.hidden) showContextualTab("sparkline");
    refreshSparklinePanel(hit.group);
}

function refreshSparklinePanel(g) {
    for (const [id, type] of [["spkTypeLine", "line"], ["spkTypeColumn", "column"], ["spkTypeStacked", "stacked"]]) {
        const b = $(id);
        if (b) b.classList.toggle("active", g.type === type);
    }
    // Excel: Markers chỉ cho Line; Win/Loss chỉ có Điểm âm.
    const isLine = g.type === "line", isStacked = g.type === "stacked";
    /** @type {Array<[string, string, boolean]>} */
    const flags = [
        ["spkShowHigh", "high", !isStacked], ["spkShowLow", "low", !isStacked],
        ["spkShowFirst", "first", !isStacked], ["spkShowLast", "last", !isStacked],
        ["spkShowNegative", "negative", true], ["spkShowMarkers", "markers", isLine]
    ];
    for (const [id, key, enabled] of flags) {
        const el = /** @type {HTMLInputElement} */ ($(id));
        if (!el) continue;
        el.checked = !!g[key];
        el.disabled = !enabled;
    }
    /** @type {Array<[string, string]>} */
    const colors = [["spkColorSeries", "series"], ["spkColorNegative", "negative"], ["spkColorMarkers", "markers"]];
    for (const [id, key] of colors) {
        const el = /** @type {HTMLInputElement} */ ($(id));
        if (el && document.activeElement !== el) el.value = g.colors[key];
    }
    const axis = $("spkShowAxis");
    if (axis) axis.checked = !!g.displayXAxis;
    for (const [id, key] of [["spkAxisMin", "minAxisType"], ["spkAxisMax", "maxAxisType"]]) {
        const el = /** @type {HTMLSelectElement} */ ($(id));
        if (el) el.value = g[key];
    }
    const minVal = /** @type {HTMLInputElement} */ ($("spkAxisMinVal"));
    const maxVal = /** @type {HTMLInputElement} */ ($("spkAxisMaxVal"));
    if (minVal) {
        minVal.hidden = g.minAxisType !== "custom";
        if (document.activeElement !== minVal) minVal.value = g.manualMin == null ? "" : String(g.manualMin);
    }
    if (maxVal) {
        maxVal.hidden = g.maxAxisType !== "custom";
        if (document.activeElement !== maxVal) maxVal.value = g.manualMax == null ? "" : String(g.manualMax);
    }
}

/** Đổi thuộc tính group đang chọn (pushHistory + render). */
function mutateActive(label, fn) {
    const hit = activeSparkline();
    if (!hit) return;
    if (blockIfProtected(label)) return;
    pushHistory(label);
    fn(hit.group, hit.s);
    markDirty();
    render();
}

// ============================================================
// Dialog Tạo / Sửa sparkline
// ============================================================
function groupBounds(g) {
    let d = null, l = null;
    for (const it of g.items) {
        const dr = parseRange(it.data.includes(":") ? it.data : it.data + ":" + it.data);
        const lp = parseAddr(it.cell);
        d = d ? { r1: Math.min(d.r1, dr.r1), r2: Math.max(d.r2, dr.r2), c1: Math.min(d.c1, dr.c1), c2: Math.max(d.c2, dr.c2) } : dr;
        l = l ? { r1: Math.min(l.r1, lp.row), r2: Math.max(l.r2, lp.row), c1: Math.min(l.c1, lp.col), c2: Math.max(l.c2, lp.col) }
            : { r1: lp.row, r2: lp.row, c1: lp.col, c2: lp.col };
    }
    return {
        data: makeAddr(d.r1, d.c1) + ":" + makeAddr(d.r2, d.c2),
        loc: l.r1 === l.r2 && l.c1 === l.c2 ? makeAddr(l.r1, l.c1) : makeAddr(l.r1, l.c1) + ":" + makeAddr(l.r2, l.c2)
    };
}

export function openCreateSparklineDialog(type, existing) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (document.querySelector(".spk-dlg")) return;
    if (blockIfProtected("Tạo sparkline")) return;
    const sel = getSelectionRange();
    const focus = state.selection.focus;
    const bounds = existing ? groupBounds(existing) : null;
    const defData = bounds ? bounds.data : makeAddr(sel.r1, sel.c1) + ":" + makeAddr(sel.r2, sel.c2);
    const defLoc = bounds ? bounds.loc : makeAddr(focus.r, focus.c);
    const kind = existing ? existing.type : type;

    const dlg = document.createElement("div");
    dlg.className = "dialog spk-dlg";
    dlg.innerHTML = `<div class="dialog-card">
        <div class="dialog-title">${SICON.sparkline} ${existing ? "Sửa dữ liệu sparkline" : "Tạo sparkline " + esc(TYPE_LABEL[kind] || kind)}</div>
        <div class="dialog-row"><label>Vùng dữ liệu</label>
            <input type="text" id="spkData" value="${esc(defData)}" spellcheck="false" autocomplete="off"></div>
        <div class="dialog-row"><label>Vùng đích</label>
            <input type="text" id="spkLoc" value="${esc(defLoc)}" spellcheck="false" autocomplete="off"></div>
        <div class="dialog-note" id="spkNote">Mỗi hàng dữ liệu → một ô đích (cột), hoặc mỗi cột → một ô (hàng).</div>
        <div class="dialog-actions">
            <button type="button" class="tb-btn" id="spkCancel">Hủy</button>
            <button type="button" class="tb-btn primary" id="spkOk">${existing ? "Cập nhật" : "Tạo"}</button>
        </div>
    </div>`;
    document.body.appendChild(dlg);
    const dataIn = /** @type {HTMLInputElement} */ (dlg.querySelector("#spkData"));
    const locIn = /** @type {HTMLInputElement} */ (dlg.querySelector("#spkLoc"));
    const note = dlg.querySelector("#spkNote");
    const setNote = (msg, kind2) => { note.textContent = msg; note.className = "dialog-note" + (kind2 ? " " + kind2 : ""); };
    const close = () => { dlg.remove(); };
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
    dlg.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
        if (e.key === "Enter" && (e.target === dataIn || e.target === locIn)) { e.preventDefault(); tryCreate(); }
    });
    dlg.querySelector("#spkCancel").addEventListener("click", close);

    function tryCreate() {
        const dataTxt = dataIn.value.trim();
        const locTxt = locIn.value.trim();
        let items;
        try { items = pairSparklineRanges(dataTxt, locTxt); }
        catch (err) { setNote(err.message || "Vùng không hợp lệ (ví dụ B2:E10 và F2:F10)", "err"); return; }
        pushHistory(existing ? "Sửa sparkline" : "Tạo sparkline");
        let g;
        if (existing) {
            existing.items = items;
            g = existing;
        } else {
            g = createSparklineGroup(s, kind, dataTxt, locTxt);
        }
        const first = parseAddr(items[0].cell);
        state.selection.anchor = { r: first.row, c: first.col };
        state.selection.focus = { r: first.row, c: first.col };
        markDirty();
        close();
        render();
        notify.toast("ok", existing ? "Đã cập nhật sparkline" : "Đã tạo sparkline " + (TYPE_LABEL[g.type] || g.type),
            `${items.length} sparkline · nguồn ${dataTxt}`, { id: "sheet-sparkline", duration: 2600 });
    }
    dlg.querySelector("#spkOk").addEventListener("click", tryCreate);
    dataIn.focus();
    dataIn.select();
}

// ============================================================
// Wiring — Insert + tab Sparkline
// ============================================================
for (const [id, type] of [["btnSparkLine", "line"], ["btnSparkColumn", "column"], ["btnSparkWinLoss", "stacked"]]) {
    const b = $(id);
    if (b) b.addEventListener("click", () => {
        const s = getActiveSheet(state.workbook);
        if (s && s.isDoc) return;
        openCreateSparklineDialog(type);
    });
}

for (const [id, type] of [["spkTypeLine", "line"], ["spkTypeColumn", "column"], ["spkTypeStacked", "stacked"]]) {
    const b = $(id);
    if (b) b.addEventListener("click", () => mutateActive("Đổi kiểu sparkline", (g) => { g.type = type; }));
}

for (const [id, key] of [["spkShowHigh", "high"], ["spkShowLow", "low"], ["spkShowFirst", "first"],
    ["spkShowLast", "last"], ["spkShowNegative", "negative"], ["spkShowMarkers", "markers"], ["spkShowAxis", "displayXAxis"]]) {
    const el = $(id);
    if (el) el.addEventListener("change", () => mutateActive("Đổi tuỳ chọn sparkline", (g) => { g[key] = el.checked; }));
}

const seriesColor = $("spkColorSeries");
if (seriesColor) seriesColor.addEventListener("input", () => mutateActive("Đổi màu sparkline", (g) => { g.colors.series = seriesColor.value; }));
const negColor = $("spkColorNegative");
if (negColor) negColor.addEventListener("input", () => mutateActive("Đổi màu sparkline", (g) => { g.colors.negative = negColor.value; }));
const mkColor = $("spkColorMarkers");
if (mkColor) mkColor.addEventListener("input", () => mutateActive("Đổi màu điểm nhấn", (g) => {
    // Excel tách 5 màu điểm; UI rút gọn: một màu cho markers/first/last/high/low.
    for (const k of ["markers", "first", "last", "high", "low"]) g.colors[k] = mkColor.value;
}));

for (const [id, key] of [["spkAxisMin", "minAxisType"], ["spkAxisMax", "maxAxisType"]]) {
    const el = $(id);
    if (el) el.addEventListener("change", () => mutateActive("Đổi trục sparkline", (g) => { g[key] = el.value; }));
}
for (const [id, key] of [["spkAxisMinVal", "manualMin"], ["spkAxisMaxVal", "manualMax"]]) {
    const el = /** @type {HTMLInputElement} */ ($(id));
    if (el) el.addEventListener("change", () => mutateActive("Đổi trục sparkline", (g) => {
        const v = parseFloat(el.value);
        g[key] = Number.isFinite(v) ? v : null;
    }));
}

const editBtn = $("btnSpkEditData");
if (editBtn) editBtn.addEventListener("click", () => {
    const hit = activeSparkline();
    if (hit) openCreateSparklineDialog(hit.group.type, hit.group);
});
const clearSel = $("btnSpkClearSel");
if (clearSel) clearSel.addEventListener("click", () => mutateActive("Xoá sparkline", (g, s) => {
    const { focus } = state.selection;
    clearSparklineAt(s, focus.r, focus.c);
}));
const clearGrp = $("btnSpkClearGroup");
if (clearGrp) clearGrp.addEventListener("click", () => mutateActive("Xoá nhóm sparkline", (g, s) => {
    clearSparklineGroup(s, g.id);
}));

H.syncSparklineTab = syncSparklineTab;
H.sparklineSvgFor = sparklineSvgFor;
H.shiftSparklines = shiftSparklinesForSheet;
H.openCreateSparkline = openCreateSparklineDialog;