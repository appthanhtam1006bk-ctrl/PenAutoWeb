// ============================================================
// PenAutoWeb Sheet IDE — Status bar (v3.64.0 · P6)
// Mode · AutoCalculate (chuột phải) · view shortcuts · zoom SVG.
// ============================================================

import {
  getActiveSheet,
  getVisibleSheets,
  checkSoftCaps
} from "../core/table/workbook.js";
import { makeAddr } from "../core/table/addr.js";
import {
  $,
  SHEET_READY_TEXT,
  clamp,
  computeCell,
  state,
  warnBanner
} from "./sheet.core.js";
import {
  getSelectionRange,
  render
} from "./sheet.render.js";
import { groupSize } from "./sheet.groups.js";

const AUTOCALC_KEY = "paw:sheet.autocalc";
const ZOOM_KEY = "paw:sheet.zoom";

const AUTOCALC_ITEMS = [
  { key: "avg", label: "Trung bình" },
  { key: "count", label: "Đếm" },
  { key: "sum", label: "Tổng" },
  { key: "min", label: "Nhỏ nhất" },
  { key: "max", label: "Lớn nhất" }
];

let autocalc = { avg: true, count: true, sum: true, min: false, max: false };
try {
  const raw = localStorage.getItem(AUTOCALC_KEY);
  if (raw) autocalc = { ...autocalc, ...JSON.parse(raw) };
} catch { /* no storage */ }

const CHECK_SVG =
  '<svg width="10" height="10" viewBox="0 0 16 16" fill="none">' +
  '<path d="M3 8.5l3.2 3.2L13 5" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round"/></svg>';

// ============================================================
// META + MODE
// ============================================================
function updateStatusMeta() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    $("sbSize").textContent = `${s.rows}×${s.cols}`;
    const groupN = groupSize();
    $("sbSheets").textContent = `${getVisibleSheets(state.workbook).length} sheet` +
        (groupN > 1 ? ` [Nhóm ${groupN}]` : "");
    $("sbCount").textContent = `${Object.keys(s.cells || {}).length} ô`;
    $("sbRange").textContent = selectionLabel();
    // ⭐ Excel: chế độ Nhập khi đang sửa ô (Sẵn sàng khi kết thúc).
    const txt = $("sbText");
    if (txt) {
        if (state.editing) txt.textContent = "Nhập";
        else if (txt.textContent === "Nhập" || txt.textContent === "Sửa") {
            txt.textContent = SHEET_READY_TEXT;
        }
    }
}
function selectionLabel() {
    const { anchor, focus } = state.selection;
    const r1 = Math.min(anchor.r, focus.r), r2 = Math.max(anchor.r, focus.r);
    const c1 = Math.min(anchor.c, focus.c), c2 = Math.max(anchor.c, focus.c);
    const a = makeAddr(r1, c1);
    if (r1 === r2 && c1 === c2) return a;
    return `${a}:${makeAddr(r2, c2)}`;
}

// ============================================================
// AUTOCALCULATE
// ============================================================
function saveAutocalc() {
    try { localStorage.setItem(AUTOCALC_KEY, JSON.stringify(autocalc)); }
    catch { /* no storage */ }
}

function updateSelectionStats() {
    const el = $("sbStats");
    if (!el) return;
    const s = getActiveSheet(state.workbook);
    if (!s) { el.textContent = ""; return; }
    const { r1, r2, c1, c2 } = getSelectionRange();
    let sum = 0, numCount = 0, min = Infinity, max = -Infinity, filled = 0;
    for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
            const v = computeCell(s.name, r, c);
            if (v !== "" && v != null) filled++;
            const n = typeof v === "number" ? v : Number(v);
            if (Number.isFinite(n) && v !== "" && v != null && typeof v !== "boolean") {
                sum += n; numCount++;
                if (n < min) min = n;
                if (n > max) max = n;
            }
        }
    }
    el.textContent = formatStats({ sum, numCount, min, max, filled });
}

/** Chuỗi AutoCalculate theo cấu hình hiển thị (Excel 2021). */
function formatStats(stats, cfg = autocalc) {
    const parts = [];
    if (cfg.avg && stats.numCount > 0) parts.push(`Trung bình: ${fmtStat(stats.sum / stats.numCount)}`);
    if (cfg.count && stats.filled > 0) parts.push(`Đếm: ${stats.filled}`);
    if (cfg.sum && stats.numCount > 0) parts.push(`Tổng: ${fmtStat(stats.sum)}`);
    if (cfg.min && stats.numCount > 0) parts.push(`Nhỏ nhất: ${fmtStat(stats.min)}`);
    if (cfg.max && stats.numCount > 0) parts.push(`Lớn nhất: ${fmtStat(stats.max)}`);
    return parts.join("  ·  ");
}

function fmtStat(n) {
    if (!Number.isFinite(n)) return "—";
    if (Number.isInteger(n)) return String(n);
    return n.toFixed(2).replace(/\.?0+$/, "");
}

// ─── Menu chuột phải AutoCalculate ───────────────────────────
function ensureAutocalcMenu() {
    let menu = $("sbAutocalcMenu");
    if (menu) return menu;
    menu = document.createElement("div");
    menu.id = "sbAutocalcMenu";
    menu.className = "sb-menu";
    menu.hidden = true;
    menu.innerHTML =
        AUTOCALC_ITEMS.map((it) =>
            '<button type="button" class="sb-menu-item" data-ac="' + it.key + '">' +
            '<span class="sb-menu-check"></span><span>' + it.label + "</span></button>"
        ).join("") +
        '<div class="sb-menu-sep"></div>' +
        '<button type="button" class="sb-menu-item" data-ac="__none">' +
        '<span class="sb-menu-check"></span><span>Tắt thống kê</span></button>';
    document.body.appendChild(menu);
    menu.addEventListener("click", (e) => {
        const b = e.target && e.target.closest && e.target.closest("[data-ac]");
        if (!b) return;
        const key = b.dataset.ac;
        if (key === "__none") {
            for (const it of AUTOCALC_ITEMS) autocalc[it.key] = false;
        } else {
            autocalc[key] = !autocalc[key];
        }
        saveAutocalc();
        syncAutocalcMenu(menu);
        updateSelectionStats();
    });
    return menu;
}

function syncAutocalcMenu(menu) {
    menu.querySelectorAll("[data-ac]").forEach((b) => {
        const key = b.dataset.ac;
        const on = key !== "__none" && !!autocalc[key];
        const mark = b.querySelector(".sb-menu-check");
        if (mark) mark.innerHTML = on ? CHECK_SVG : "";
    });
}

function openAutocalcMenu(x, y) {
    const menu = ensureAutocalcMenu();
    syncAutocalcMenu(menu);
    menu.hidden = false;
    const vw = (typeof window !== "undefined" && window.innerWidth) || 1200;
    const vh = (typeof window !== "undefined" && window.innerHeight) || 800;
    const w = menu.offsetWidth || 190;
    const h = menu.offsetHeight || 190;
    menu.style.left = Math.max(4, Math.min(x, vw - w - 4)) + "px";
    menu.style.top = Math.max(4, Math.min(y, vh - h - 4)) + "px";
}

function closeAutocalcMenu() {
    const menu = $("sbAutocalcMenu");
    if (menu) menu.hidden = true;
}

const statsEl = $("sbStats");
if (statsEl) {
    statsEl.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        openAutocalcMenu(e.clientX, e.clientY);
    });
}
document.addEventListener("click", (e) => {
    const menu = $("sbAutocalcMenu");
    if (!menu || menu.hidden) return;
    if (menu.contains && menu.contains(e.target)) return;
    menu.hidden = true;
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAutocalcMenu();
});

// ============================================================
// ZOOM (Excel 2021)
// ============================================================
function readZoomPct() {
    try {
        const v = parseInt(localStorage.getItem(ZOOM_KEY), 10);
        if (Number.isFinite(v)) return v;
    } catch { /* no storage */ }
    return 100;
}

const initialZoom = clamp(Math.round(readZoomPct() / 10) * 10, 10, 400);
state.zoom = initialZoom / 100;

function syncZoomUi(pct) {
    const range = $("zoomRange");
    const label = $("zoomLabel");
    if (range) range.value = String(pct);
    if (label) label.textContent = pct + "%";
}

function applyZoomPct(pct) {
    const v = clamp(Math.round(pct / 10) * 10, 10, 400);
    state.zoom = v / 100;
    syncZoomUi(v);
    try { localStorage.setItem(ZOOM_KEY, String(v)); } catch { /* no storage */ }
    render();
}

syncZoomUi(initialZoom);

const zoomRange = $("zoomRange");
if (zoomRange) {
    zoomRange.addEventListener("input", () => {
        applyZoomPct(parseInt(zoomRange.value, 10) || 100);
    });
}
const zoomOut = $("sbZoomOut");
if (zoomOut) {
    zoomOut.addEventListener("click", () => applyZoomPct(state.zoom * 100 - 10));
}
const zoomIn = $("sbZoomIn");
if (zoomIn) {
    zoomIn.addEventListener("click", () => applyZoomPct(state.zoom * 100 + 10));
}
const zoomLabel = $("zoomLabel");
if (zoomLabel) {
    zoomLabel.addEventListener("click", () => applyZoomPct(100));
}

// ============================================================
// WARNINGS
// ============================================================
function showWarnings() {
    const s = getActiveSheet(state.workbook);
    const warns = s ? checkSoftCaps(s) : [];
    if (warns.length) {
        warnBanner.hidden = false;
        warnBanner.textContent = warns.join(" · ") + " — PenAutoWeb vẫn cho phép nhưng có thể treo trình duyệt.";
    } else {
        warnBanner.hidden = true;
    }
}


// ============================================================
// EXPORTS
// ============================================================
export {
  applyZoomPct,
  updateStatusMeta,
  selectionLabel,
  updateSelectionStats,
  formatStats,
  fmtStat,
  showWarnings
};
