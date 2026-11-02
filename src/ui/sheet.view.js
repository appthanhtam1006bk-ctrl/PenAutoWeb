// ============================================================
// PenAutoWeb — Sheet IDE: View modes (v3.65.0 · v3.102.0 P4)
// Normal · Page Layout · Page Break Preview + overlay ngắt trang
// + gallery chế độ xem (View ▸ Views).
// ============================================================

import {
  $,
  buildColOffsets,
  buildRowOffsets,
  state
} from "./sheet.core.js";
import { getActiveSheet } from "../core/table/workbook.js";
import { parseAddr } from "../core/table/addr.js";
import { render } from "./sheet.render.js";

const KEY = "paw:sheet.viewMode";
const MODES = ["normal", "page-layout", "page-break"];
const PAGE_ROWS = 30;
const PAGE_COLS = 10;

let current = "normal";

function usedMax(s) {
    let mr = 0, mc = 0;
    for (const addr of Object.keys(s.cells || {})) {
        const v = s.cells[addr];
        if (v === "" || v == null) continue;
        try {
            const p = parseAddr(addr);
            if (p.row > mr) mr = p.row;
            if (p.col > mc) mc = p.col;
        } catch { /* bỏ qua địa chỉ lạ */ }
    }
    return { r: mr, c: mc };
}

/** Vẽ overlay ngắt trang (chỉ ở Page Break Preview). */
export function renderPageBreaks() {
    const el = $("pageBreaks");
    if (!el) return;
    if (current !== "page-break") {
        el.hidden = true;
        el.innerHTML = "";
        return;
    }
    const s = getActiveSheet(state.workbook);
    if (!s) {
        el.hidden = true;
        return;
    }
    const co = buildColOffsets(s);
    const ro = buildRowOffsets(s);
    const used = usedMax(s);
    const endCol = Math.min(used.c + 1, s.cols);
    const endRow = Math.min(used.r + 1, s.rows);
    const html = [
        '<div class="pb-area" style="width:' + co[endCol] +
        'px;height:' + ro[endRow] + 'px"></div>'
    ];
    for (let r = PAGE_ROWS; r <= used.r; r += PAGE_ROWS) {
        html.push('<div class="pb-line pb-h" style="top:' + ro[r] + 'px"></div>');
    }
    for (let c = PAGE_COLS; c <= used.c; c += PAGE_COLS) {
        html.push('<div class="pb-line pb-v" style="left:' + co[c] + 'px"></div>');
    }
    el.innerHTML = html.join("");
    el.hidden = false;
}

function syncButtons() {
    const map = [
        ["normal", ["btnViewNormal", "sbViewNormal"]],
        ["page-layout", ["btnViewPageLayout", "sbViewPageLayout"]],
        ["page-break", ["btnViewPageBreak", "sbViewPageBreak"]]
    ];
    for (const [mode, ids] of map) {
        for (const id of ids) {
            const el = $(id);
            if (el && el.classList) el.classList.toggle("active", mode === current);
        }
    }
    const g = $("viewGallery");
    if (g) g.querySelectorAll(".cg-item").forEach((el) => {
        el.classList.toggle("active", el.dataset.mode === current);
    });
}

/** Mở gallery chế độ xem (View ▸ Views). */
export function openViewGallery() {
    const g = $("viewGallery");
    const btn = $("btnViewGallery");
    if (!g || !btn) return;
    const rect = btn.getBoundingClientRect();
    g.hidden = false;
    g.style.left = Math.max(6, Math.min(rect.left, window.innerWidth - 350)) + "px";
    g.style.top = Math.round(rect.bottom + 4) + "px";
    syncButtons();
}

/** Đóng gallery chế độ xem. */
export function closeViewGallery() {
    const g = $("viewGallery");
    if (g) g.hidden = true;
}

/** Đổi chế độ xem (normal | page-layout | page-break). */
export function applyViewMode(mode, opts = {}) {
    const next = MODES.includes(mode) ? mode : "normal";
    current = next;
    state.viewMode = next;
    const body = typeof document !== "undefined" ? document.body : null;
    if (body && body.classList) {
        body.classList.remove("view-normal", "view-page-layout", "view-page-break");
        body.classList.add("view-" + next);
    }
    syncButtons();
    try { localStorage.setItem(KEY, next); } catch { /* no storage */ }
    if (!opts.silent) render();
}

/** Chế độ xem hiện tại. */
export function getViewMode() {
    return current;
}

function readSaved() {
    try {
        const v = localStorage.getItem(KEY);
        return MODES.includes(v) ? v : "normal";
    } catch {
        return "normal";
    }
}

// ─── Wiring ──────────────────────────────────────────────────
const WIRE = [
    ["btnViewNormal", "normal"],
    ["btnViewPageLayout", "page-layout"],
    ["btnViewPageBreak", "page-break"],
    ["sbViewNormal", "normal"],
    ["sbViewPageLayout", "page-layout"],
    ["sbViewPageBreak", "page-break"]
];
for (const [id, mode] of WIRE) {
    const el = $(id);
    if (el) el.addEventListener("click", () => applyViewMode(mode));
}

// ─── Gallery chế độ xem (View ▸ Views) ─────────────────────
$("btnViewGallery")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const g = $("viewGallery");
    if (!g) return;
    if (g.hidden) openViewGallery();
    else closeViewGallery();
});

$("viewGallery")?.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const item = target?.closest(".cg-item");
    if (!item) return;
    applyViewMode(item.dataset.mode || "normal");
    closeViewGallery();
});

document.addEventListener("click", (e) => {
    const g = $("viewGallery");
    const target = e.target instanceof Element ? e.target : null;
    if (g && !g.hidden && target && !g.contains(target) && !$("btnViewGallery")?.contains(target)) {
        g.hidden = true;
    }
});

applyViewMode(readSaved(), { silent: true });
renderPageBreaks();
