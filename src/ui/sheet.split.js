// ============================================================
// PenAutoWeb — Sheet IDE: Split view 4 pane (v3.102.0)
// ------------------------------------------------------------
// Excel 2021: chia khung nhìn thành 4 pane. BR pane chính là
// #gridScroll (margin-left/top đẩy lệch → math tương tác cũ dùng
// nguyên vẹn vì offsetX tính từ mép padding). TL/TR/BL là 3 pane
// hiển thị + click → chọn ô. Thanh chia kéo được, dblclick bỏ.
// split và freeze loại trừ nhau. KHÔNG import sheet.render.js
// hay sheet.history.js — vẽ lại + history qua H hooks (sheet.js
// gán) để tránh vòng import render→split→history→render.
// ============================================================

import { getActiveSheet, setFreeze } from "../core/table/workbook.js";
import { notify } from "../shared/notify.js";
import {
    $,
    buildColOffsets,
    buildRowOffsets,
    clamp,
    findColByX,
    findRowByY,
    state
} from "./sheet.core.js";
import { H } from "./sheet.hooks.js";

const MIN_SPLIT = 40;

/**
 * Tính vị trí split (thuần — test được). Trả null khi không active.
 * x/y được snap vào biên ô; lưu mô hình ở zoom 1 nên nhân zoom.
 * @param {{x?:number, y?:number}|undefined} split
 * @returns {null|{x:number, y:number, splitCol:number, splitRow:number}}
 */
export function computeSplit(split, zoom, clientW, clientH, colOffsets, rowOffsets, cols, rows) {
    const sx = Number(split?.x) || 0;
    const sy = Number(split?.y) || 0;
    if (sx <= 0 && sy <= 0) return null;
    if (!colOffsets || !rowOffsets || cols < 2 || rows < 2) return null;
    const z = zoom > 0 ? zoom : 1;
    const rawX = sx * z;
    const rawY = sy * z;
    const maxX = Math.max(MIN_SPLIT, clientW - MIN_SPLIT);
    const maxY = Math.max(MIN_SPLIT, clientH - MIN_SPLIT);
    const x = clamp(rawX, MIN_SPLIT, maxX);
    const y = clamp(rawY, MIN_SPLIT, maxY);
    const splitCol = clamp(findColByX(colOffsets, x), 1, cols - 1);
    const splitRow = clamp(findRowByY(rowOffsets, y), 1, rows - 1);
    return { x: colOffsets[splitCol], y: rowOffsets[splitRow], splitCol, splitRow };
}

/** Split đang active của sheet đang chọn (theo kích thước gridScroll). */
export function currentSplit(s) {
    if (!s) return null;
    const gridScroll = $("gridScroll");
    if (!gridScroll) return null;
    return computeSplit(
        s.split,
        state.zoom || 1,
        gridScroll.clientWidth,
        gridScroll.clientHeight,
        buildColOffsets(s),
        buildRowOffsets(s),
        s.cols,
        s.rows
    );
}

/** Bật split tại ô đang chọn (View ▸ Window ▸ Split). */
export function toggleSplit() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const sp = currentSplit(s);
    if (sp) {
        removeSplit();
        return;
    }
    const co = buildColOffsets(s);
    const ro = buildRowOffsets(s);
    const zoom = state.zoom || 1;
    const { anchor } = state.selection;
    const x = co[clamp(anchor.c, 1, s.cols - 1)];
    const y = ro[clamp(anchor.r, 1, s.rows - 1)];
    H.pushHistory?.("Chia khung nhìn");
    setSplit(s, x / zoom, y / zoom);
    H.markDirty?.();
    H.renderAll?.();
    notify.toast("info", "Split", `${anchor.r + 1} hàng × ${anchor.c + 1} cột`, { id: "sheet-split", duration: 2000 });
}

/** Gán split (px tại zoom 1) — đồng thời xóa freeze (loại trừ nhau). */
export function setSplit(s, x, y) {
    if (!s) return;
    if (!s.split || typeof s.split !== "object") s.split = { x: 0, y: 0 };
    s.split.x = Math.max(0, Number(x) || 0);
    s.split.y = Math.max(0, Number(y) || 0);
    if (s.split.x > 0 || s.split.y > 0) setFreeze(s, 0, 0);
}

/** Bỏ split. */
export function removeSplit() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const sp = currentSplit(s);
    if (!sp) return;
    H.pushHistory?.("Bỏ chia khung nhìn");
    s.split = { x: 0, y: 0 };
    H.markDirty?.();
    H.renderAll?.();
    notify.toast("info", "Đã bỏ Split", null, { id: "sheet-split", duration: 1800 });
}

// ─── Khu vực lưới (bỏ qua header) — để đổi px chuột ↔ tọa độ split ───
function gridArea() {
    const wrap = $("sheetWrap");
    const gridScroll = $("gridScroll");
    if (!wrap || !gridScroll) return null;
    const wr = wrap.getBoundingClientRect();
    const cs = getComputedStyle(wrap);
    const hdrW = parseFloat(cs.getPropertyValue("--row-hdr-w")) || 46;
    const hdrH = parseFloat(cs.getPropertyValue("--col-hdr-h")) || 24;
    return {
        left: wr.left + hdrW,
        top: wr.top + hdrH,
        width: Math.max(1, wr.width - hdrW),
        height: Math.max(1, wr.height - hdrH)
    };
}

// ─── Kéo thanh chia ───
function wireBar(barId, axis) {
    const bar = $(barId);
    if (!bar) return;
    bar.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        e.preventDefault();
        const s = getActiveSheet(state.workbook);
        if (!s) return;
        const sp = currentSplit(s);
        if (!sp) return;
        const area = gridArea();
        if (!area) return;
        const zoom = state.zoom || 1;
        const startPx = e.clientX;
        const startPy = e.clientY;
        let started = false;
        let moved = false;
        const onMove = (ev) => {
            const dp = axis === "x" ? ev.clientX - startPx : ev.clientY - startPy;
            if (!started) {
                if (Math.abs(dp) < 3) return;
                started = true;
                H.pushHistory?.("Chia khung nhìn");
            }
            const raw = axis === "x"
                ? clamp(ev.clientX - area.left, MIN_SPLIT, Math.max(MIN_SPLIT, area.width - MIN_SPLIT))
                : clamp(ev.clientY - area.top, MIN_SPLIT, Math.max(MIN_SPLIT, area.height - MIN_SPLIT));
            const curX = (Number(s.split?.x) || 0);
            const curY = (Number(s.split?.y) || 0);
            setSplit(s, axis === "x" ? raw / zoom : curX, axis === "y" ? raw / zoom : curY);
            moved = true;
            H.renderAll?.();
        };
        const onUp = () => {
            document.removeEventListener("mousemove", onMove);
            document.removeEventListener("mouseup", onUp);
            bar.classList.remove("dragging");
            document.body.style.cursor = "";
            if (moved) H.markDirty?.();
        };
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);
        bar.classList.add("dragging");
        document.body.style.cursor = axis === "x" ? "col-resize" : "row-resize";
    });
    bar.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        removeSplit();
    });
}

// ─── Click trên pane TL/TR/BL → chọn ô / chọn đối tượng nổi ───
function wirePaneClick(paneId) {
    const pane = $(paneId);
    if (!pane) return;
    pane.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        const s = getActiveSheet(state.workbook);
        if (!s) return;
        const target = e.target instanceof Element ? e.target : null;
        const chartBox = target?.closest(".chart-box");
        const picBox = target?.closest(".picture-box");
        if (chartBox) {
            state.selectedChartId = chartBox.dataset.id || null;
            state.selectedPictureId = null;
            H.showContextualTab?.("charttools");
            H.renderAll?.();
            return;
        }
        if (picBox) {
            state.selectedPictureId = picBox.dataset.picId || null;
            state.selectedChartId = null;
            H.showContextualTab?.("picturetools");
            H.renderAll?.();
            return;
        }
        const cell = target?.closest(".cell");
        if (!cell) return;
        const r = parseInt(cell.dataset.r, 10);
        const c = parseInt(cell.dataset.c, 10);
        if (!Number.isFinite(r) || !Number.isFinite(c)) return;
        state.selection.anchor = { r, c };
        state.selection.focus = { r, c };
        state.selection.extraRanges = [];
        H.renderAll?.();
    });
}

// ─── Wiring ──────────────────────────────────────────────────
$("btnSplit")?.addEventListener("click", () => toggleSplit());
$("btnRemoveSplit")?.addEventListener("click", () => removeSplit());
wireBar("splitBarV", "x");
wireBar("splitBarH", "y");
wirePaneClick("splitTL");
wirePaneClick("splitTR");
wirePaneClick("splitBL");
