// ============================================================
// PenAutoWeb — Sheet IDE: Insert ▸ Charts (v3.92.0)
// Biểu đồ cột/thanh/đường/tròn từ vùng chọn, nổi trên lưới, lưu theo sheet.
// ============================================================

import { getActiveSheet } from "../core/table/workbook.js";
import { makeAddr, parseAddr, parseRange } from "../core/table/addr.js";
import { buildChartModel, buildChartSvg } from "../core/table/chart.js";
import { notify } from "../shared/notify.js";
import {
    $,
    computeCell,
    ensureAllSizes,
    esc,
    getColWidth,
    getRowHeight,
    state
} from "./sheet.core.js";
import { getSelectionRange, render } from "./sheet.render.js";
import { markDirty, pushHistory } from "./sheet.history.js";
import { blockIfProtected } from "./sheet.protect.js";
import { H } from "./sheet.hooks.js";

const DELETE_ICON = `<svg width="9" height="9" viewBox="0 0 10 10" fill="none">
  <path d="M2 2l6 6M8 2L2 8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;

function readMatrix(s, rg) {
    const r2 = Math.min(rg.r2, s.rows - 1);
    const c2 = Math.min(rg.c2, s.cols - 1);
    const matrix = [];
    for (let r = rg.r1; r <= r2; r++) {
        const row = [];
        for (let c = rg.c1; c <= c2; c++) {
            try { row.push(computeCell(s.name, r, c)); } catch { row.push(null); }
        }
        matrix.push(row);
    }
    return matrix;
}

function cellOffset(s, r, c) {
    let x = 0;
    let y = 0;
    for (let cc = 0; cc < c; cc++) x += getColWidth(s, cc);
    for (let rr = 0; rr < r; rr++) y += getRowHeight(s, rr);
    return { x, y };
}

function chartModel(s, ch) {
    const rg = parseRange(ch.range);
    return buildChartModel(readMatrix(s, rg), { type: ch.type, title: ch.title });
}

function renderChartBox(ch, model) {
    const s = getActiveSheet(state.workbook);
    if (!s) return "";
    const zoom = state.zoom || 1;
    let anchor = { row: 0, col: 0 };
    try { anchor = parseAddr(ch.anchor); } catch { /* mặc định A1 */ }
    const r = Math.max(0, Math.min(s.rows - 1, anchor.row));
    const c = Math.max(0, Math.min(s.cols - 1, anchor.col));
    const { x, y } = cellOffset(s, r, c);
    const w = Math.max(120, ch.w * zoom);
    const h = Math.max(80, ch.h * zoom);
    const selected = state.selectedChartId === ch.id ? " selected" : "";
    return `<div class="chart-box${selected}" data-id="${esc(ch.id)}"
        style="left:${Math.round(x)}px;top:${Math.round(y)}px;width:${Math.round(w)}px;height:${Math.round(h)}px">
        ${buildChartSvg(model, Math.round(w), Math.round(h))}
        <button type="button" class="chart-del" data-del-chart="${esc(ch.id)}" title="Xóa biểu đồ">${DELETE_ICON}</button>
    </div>`;
}

/** Render lớp biểu đồ (gọi qua H.renderCharts sau khi render ô). */
export function renderCharts() {
    const layer = $("chartLayer");
    if (!layer) return;
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) {
        layer.innerHTML = "";
        return;
    }
    ensureAllSizes();
    const charts = s.charts || [];
    if (state.selectedChartId && !charts.some(ch => ch.id === state.selectedChartId)) {
        state.selectedChartId = null;
    }
    let html = "";
    for (const ch of charts) {
        try {
            html += renderChartBox(ch, chartModel(s, ch));
        } catch { /* bỏ qua biểu đồ lỗi dữ liệu */ }
    }
    layer.innerHTML = html;
}

function closeGallery() {
    const g = $("chartGallery");
    if (g) g.hidden = true;
}

function openGallery() {
    const g = $("chartGallery");
    const btn = $("btnInsertChart");
    if (!g || !btn) return;
    const rect = btn.getBoundingClientRect();
    g.hidden = false;
    g.style.left = Math.max(6, Math.min(rect.left, window.innerWidth - 340)) + "px";
    g.style.top = Math.round(rect.bottom + 4) + "px";
}

export function insertChart(type) {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    if (blockIfProtected("Không thể chèn biểu đồ")) return;
    const sel = getSelectionRange();
    const range = `${makeAddr(sel.r1, sel.c1)}:${makeAddr(sel.r2, sel.c2)}`;
    let model;
    try {
        model = buildChartModel(readMatrix(s, sel), { type });
    } catch (e) {
        notify.toast("warn", "Chưa chèn được biểu đồ", e.message, { id: "sheet-chart", duration: 3000 });
        return;
    }
    const anchorRow = Math.min(s.rows - 1, sel.r2 + 1);
    pushHistory("Chèn biểu đồ");
    if (!Array.isArray(s.charts)) s.charts = [];
    s.charts.push({
        id: `chart-${Date.now().toString(36)}-${s.charts.length + 1}`,
        type,
        range,
        title: model.title,
        anchor: makeAddr(anchorRow, sel.c1),
        w: 360,
        h: 220
    });
    state.selectedChartId = null;
    markDirty();
    render();
    closeGallery();
    notify.toast("ok", "Đã chèn biểu đồ", `${range} · ${s.name}`, { id: "sheet-chart", duration: 2200 });
}

export function removeChart(id) {
    const s = getActiveSheet(state.workbook);
    if (!s || !Array.isArray(s.charts)) return;
    if (blockIfProtected("Không thể xóa biểu đồ")) return;
    const i = s.charts.findIndex(ch => ch.id === id);
    if (i < 0) return;
    pushHistory("Xóa biểu đồ");
    s.charts.splice(i, 1);
    if (state.selectedChartId === id) state.selectedChartId = null;
    markDirty();
    render();
    notify.toast("ok", "Đã xóa biểu đồ", null, { id: "sheet-chart", duration: 1800 });
}

// ─── Wiring ──────────────────────────────────────────────────
$("btnInsertChart")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const g = $("chartGallery");
    if (!g) return;
    if (g.hidden) openGallery();
    else closeGallery();
});

$("chartGallery")?.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const item = target?.closest(".cg-item");
    if (!item) return;
    insertChart(item.dataset.type || "column");
});

$("chartLayer")?.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const del = target?.closest("[data-del-chart]");
    if (del) {
        e.stopPropagation();
        removeChart(del.dataset.delChart);
        return;
    }
    const box = target?.closest(".chart-box");
    if (!box) return;
    e.stopPropagation();
    state.selectedChartId = box.dataset.id;
    document.querySelectorAll(".chart-box").forEach((el) => {
        el.classList.toggle("selected", el === box);
    });
});

$("chartLayer")?.addEventListener("mousedown", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(".chart-box")) e.stopPropagation();
});

// Chọn ô ngoài → bỏ chọn biểu đồ.
document.addEventListener("mousedown", (e) => {
    if (!state.selectedChartId) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(".chart-box")) return;
    state.selectedChartId = null;
    document.querySelectorAll(".chart-box.selected").forEach((el) => el.classList.remove("selected"));
}, true);

// Delete/Backspace xóa biểu đồ đang chọn (không áp dụng khi đang gõ).
document.addEventListener("keydown", (e) => {
    if (!state.selectedChartId) return;
    if (e.key !== "Delete" && e.key !== "Backspace") return;
    const t = e.target instanceof HTMLElement ? e.target : null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (document.querySelector(".dialog:not([hidden])")) return;
    e.preventDefault();
    e.stopPropagation();
    removeChart(state.selectedChartId);
}, true);

// Đóng gallery khi click ra ngoài.
document.addEventListener("mousedown", (e) => {
    const g = $("chartGallery");
    if (!g || g.hidden) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target && (g.contains(target) || $("btnInsertChart")?.contains(target))) return;
    closeGallery();
});

H.renderCharts = renderCharts;
