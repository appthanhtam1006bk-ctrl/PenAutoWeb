// ============================================================
// PenAutoWeb — Sheet IDE: View ▸ Zoom (v3.89.0)
// Hộp thoại Zoom (preset/tùy chỉnh/vừa vùng chọn) + nút 100%.
// ============================================================

import { getActiveSheet } from "../core/table/workbook.js";
import {
  $,
  ensureAllSizes,
  getColWidth,
  getRowHeight,
  state
} from "./sheet.core.js";
import { getSelectionRange } from "./sheet.render.js";
import { applyZoomPct } from "./sheet.statusbar.js";

function currentPct() {
    return Math.round((state.zoom || 1) * 100);
}

function presets() {
    return document.querySelectorAll('input[name="zoomPreset"]');
}

function closeZoomDialog() {
    const d = $("zoomDialog");
    if (d) d.hidden = true;
}

function openZoomDialog() {
    const d = $("zoomDialog");
    if (!d) return;
    const pct = currentPct();
    const custom = $("zoomCustom");
    if (custom) custom.value = String(pct);
    let matched = false;
    presets().forEach((el) => {
        el.checked = el.value === String(pct);
        if (el.checked) matched = true;
    });
    if (!matched) {
        const c = document.querySelector('input[name="zoomPreset"][value="custom"]');
        if (c) c.checked = true;
    }
    d.hidden = false;
    if (custom) custom.focus();
}

/** Thu phóng vừa vùng chọn hiện tại trong khung lưới. */
function zoomToSelection() {
    const s = getActiveSheet(state.workbook);
    const scroll = $("gridScroll");
    if (!s || !scroll) return;
    ensureAllSizes();
    const { r1, r2, c1, c2 } = getSelectionRange();
    let w = 0;
    let h = 0;
    for (let c = c1; c <= c2; c++) w += getColWidth(s, c);
    for (let r = r1; r <= r2; r++) h += getRowHeight(s, r);
    if (w <= 0 || h <= 0) return;
    const availW = Math.max(60, (scroll.clientWidth || 0) - 12);
    const availH = Math.max(60, (scroll.clientHeight || 0) - 12);
    const cur = currentPct();
    const fit = Math.min((cur * availW) / w, (cur * availH) / h);
    applyZoomPct(fit);
}

function applyFromDialog() {
    const checked = document.querySelector('input[name="zoomPreset"]:checked');
    if (!checked) return;
    if (checked.value === "fit") {
        zoomToSelection();
    } else if (checked.value === "custom") {
        const n = parseInt($("zoomCustom")?.value, 10);
        if (!Number.isFinite(n)) return;
        applyZoomPct(n);
    } else {
        applyZoomPct(parseInt(checked.value, 10));
    }
    closeZoomDialog();
}

// ─── Wiring ──────────────────────────────────────────────────
$("btnZoomDialog")?.addEventListener("click", openZoomDialog);
$("btnZoom100")?.addEventListener("click", () => applyZoomPct(100));
$("btnZoomSelection")?.addEventListener("click", zoomToSelection);
$("zoomApply")?.addEventListener("click", applyFromDialog);
$("zoomCancel")?.addEventListener("click", closeZoomDialog);

const custom = $("zoomCustom");
if (custom) {
    custom.addEventListener("focus", () => {
        const c = document.querySelector('input[name="zoomPreset"][value="custom"]');
        if (c) c.checked = true;
    });
    custom.addEventListener("input", () => {
        const c = document.querySelector('input[name="zoomPreset"][value="custom"]');
        if (c) c.checked = true;
    });
}

const dlg = $("zoomDialog");
if (dlg) {
    dlg.addEventListener("click", (e) => {
        if (e.target === dlg) closeZoomDialog();
    });
    dlg.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            closeZoomDialog();
        } else if (e.key === "Enter" && e.target?.id !== "zoomCancel") {
            e.preventDefault();
            applyFromDialog();
        }
    });
}

export { openZoomDialog, zoomToSelection, currentPct };
