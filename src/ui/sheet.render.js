// ============================================================
// PenAutoWeb Sheet IDE — Render layer (v3.20.3 · P2)
// ------------------------------------------------------------
// Tách từ sheet.js: RENDER + SELECTION + SCROLL SYNC.
// Phụ thuộc: sheet.core.js (LÁ) + ../core/table/* + ../shared/*.
// Gọi ngược feature module qua sheet.hooks.js (H.*?.()) — không circular.
// Public API = mọi declaration top-level (export ở cuối file).
// ============================================================

import { getActiveSheet, validateValue, borderStyleForCell,
    isRowHidden, isColHidden
} from "../core/table/workbook.js";

import { makeAddr, numToCol, parseRange } from "../core/table/addr.js";
import { isFormula } from "../core/table/formula.js";
import {
  BUFFER_COLS,
  BUFFER_ROWS,
  applyNumberFormat,
  buildColOffsets,
  buildRowOffsets,
  clamp,
  colHeadInner,
  colHeadScroll,
  computeCell,
  conditionalStyleForCell,
  ensureSizes,
  esc,
  fbValue,
  fillHandle,
  findColByX,
  findRowByY,
  formatStyle,
  getColWidth,
  getFilterRange,
  getFormat,
  getRowHeight,
  gridScroll,
  gridSpacer,
  isErrorValue,
  isRowVisible,
  rowHeadInner,
  rowHeadScroll,
  snapVisibleCol,
  snapVisibleRow,
  state
} from "./sheet.core.js";
import { H } from "./sheet.hooks.js";

const FILTER_FUNNEL = `<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
  <path d="M1.5 2.5h13L10 8.2V14l-4-2V8.2L1.5 2.5z" fill="currentColor"/>
</svg>`;

// ============================================================
// RENDER
// ============================================================
function render() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    ensureSizes(s);
    const colOffsets = buildColOffsets(s);
    const rowOffsets = buildRowOffsets(s);
    const totalW = colOffsets[s.cols];
    const totalH = rowOffsets[s.rows];
    gridSpacer.style.width = totalW + "px";
    gridSpacer.style.height = totalH + "px";
    colHeadInner.style.width = totalW + "px";
    rowHeadInner.style.height = totalH + "px";
    gridScroll.classList.toggle("no-gridlines", s.showGridlines === false);
    renderColHeaders(s, colOffsets, rowOffsets);
    renderRowHeaders(s, colOffsets, rowOffsets);
    renderCells(s, colOffsets, rowOffsets);
    H.renderPageBreaks?.();
    H.renderSheetTabs?.();
    H.renderFormulaBar?.();
    H.renderToolbarState?.();
    H.updateStatusMeta?.();
    H.updateSelectionStats?.();
    H.updateUndoButtons?.();
    H.showWarnings?.();
    updateFillHandle();
}
function refreshSelection() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    const { focus } = state.selection;
    const extras = Array.isArray(state.selection.extraRanges) ? state.selection.extraRanges : [];
    const inExtra = (r, c) => extras.some(x => r >= x.r1 && r <= x.r2 && c >= x.c1 && c <= x.c2);
    gridSpacer.querySelectorAll(".cell").forEach(el => {
        const r = +el.dataset.r, c = +el.dataset.c;
        const isSel = r === focus.r && c === focus.c;
        const inSel = (r >= r1 && r <= r2 && c >= c1 && c <= c2) || inExtra(r, c);
        el.classList.toggle("selected", isSel);
        el.classList.toggle("in-selection", inSel && !isSel);
    });
    colHeadInner.querySelectorAll(".col-head").forEach(el => {
        const c = +el.dataset.col;
        el.classList.toggle("active", c === focus.c);
        el.classList.toggle("in-selection", (c >= c1 && c <= c2 && c !== focus.c) || extras.some(x => c >= x.c1 && c <= x.c2));
    });
    rowHeadInner.querySelectorAll(".row-head").forEach(el => {
        const r = +el.dataset.row;
        el.classList.toggle("active", r === focus.r);
        el.classList.toggle("in-selection", (r >= r1 && r <= r2 && r !== focus.r) || extras.some(x => r >= x.r1 && r <= x.r2));
    });
    H.renderFormulaBar?.();
    H.updateStatusMeta?.();
    H.updateSelectionStats?.();
    updateFillHandle();
    H.refreshMiniToolbar?.();
}
function updateFillHandle() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) { fillHandle.hidden = true; return; }
    if (state.editing) { fillHandle.hidden = true; return; }
    const { r2, c2 } = getSelectionRange();
    const colOffsets = buildColOffsets(s);
    const rowOffsets = buildRowOffsets(s);
    const x = colOffsets[c2 + 1] - 4;
    const y = rowOffsets[r2 + 1] - 4;
    let px = x, py = y;
    if (s.freezeRows > 0 && r2 < s.freezeRows) py = rowOffsets[s.freezeRows] - 4;
    if (s.freezeCols > 0 && c2 < s.freezeCols) px = colOffsets[s.freezeCols] - 4;
    fillHandle.style.left = px + "px";
    fillHandle.style.top = py + "px";
    fillHandle.hidden = false;
}
function visibleRange(s, colOffsets, rowOffsets) {
    const sl = gridScroll.scrollLeft;
    const st = gridScroll.scrollTop;
    const vw = gridScroll.clientWidth;
    const vh = gridScroll.clientHeight;
    const c1 = Math.max(0, findColByX(colOffsets, sl) - BUFFER_COLS);
    const c2 = Math.min(s.cols - 1, findColByX(colOffsets, sl + vw) + BUFFER_COLS);
    const r1 = Math.max(0, findRowByY(rowOffsets, st) - BUFFER_ROWS);
    const r2 = Math.min(s.rows - 1, findRowByY(rowOffsets, st + vh) + BUFFER_ROWS);
    return { r1, r2, c1, c2 };
}
function renderColHeaders(s, colOffsets, rowOffsets) {
    const { c1, c2 } = visibleRange(s, colOffsets, rowOffsets);
    const { anchor, focus } = state.selection;
    const selC1 = Math.min(anchor.c, focus.c);
    const selC2 = Math.max(anchor.c, focus.c);
    const scrollLeft = gridScroll.scrollLeft;
    const headerRowVisible = s.hasHeader;
    const freezeCols = s.freezeCols || (s.freezeFirstCol ? 1 : 0);
    const renderC1 = freezeCols > 0 ? 0 : c1;
    let html = "";
    for (let c = renderC1; c <= c2; c++) {
        if (isColHidden(s, c) && c >= freezeCols) continue;
        const isFrozenCol = c < freezeCols;
        const x = isFrozenCol ? scrollLeft : colOffsets[c];
        const w = getColWidth(s, c);
        const cls = ["col-head"];
        if (isFrozenCol) cls.push("frozen");
        if (c === focus.c) cls.push("active");
        else if (c >= selC1 && c <= selC2) cls.push("in-selection");
        if (headerRowVisible || s.autoFilter) cls.push("filt-eligible");
        const _flt = s.filters && s.filters[c];
        if (_flt && ((Array.isArray(_flt.values) && _flt.values.length > 0) || (_flt.cond && _flt.cond.op))) {
            cls.push("filt-active");
        }
        if (isColHidden(s, c)) cls.push("hidden-col");
        html += `<div class="${cls.join(" ")}" style="left:${x}px;width:${w}px" data-col="${c}">
            <span>${numToCol(c)}</span>
            <div class="col-resizer" data-col="${c}" title="Kéo để đổi độ rộng — dblclick auto-fit"></div>
        </div>`;
    }
    colHeadInner.innerHTML = html;
    // ⭐ Excel: dải marker tại khe cột ẩn — click để hiện, right-click xem menu
    if (!s.isDoc && Array.isArray(s.hiddenCols) && s.hiddenCols.length) {
        const ranges = H.hiddenRanges?.(s.hiddenCols, s.cols);
        let marks = "";
        for (const { a, b } of ranges) {
            if (b < c1 || a > c2) continue;
            const gapW = colOffsets[b + 1] - colOffsets[a];
            const x = a < freezeCols ? scrollLeft + 2 : Math.max(0, colOffsets[a] + gapW / 2 - 10);
            const n = b - a + 1;
            marks += `<div class="unhide-marker cols" data-ua="${a}" data-ub="${b}" style="left:${x}px" title="${n} cột ẩn (${numToCol(a)}–${numToCol(b)}) — click để hiện">⇔</div>`;
        }
        if (marks) colHeadInner.insertAdjacentHTML("beforeend", marks);
    }
}
function renderRowHeaders(s, colOffsets, rowOffsets) {
    const { r1, r2 } = visibleRange(s, colOffsets, rowOffsets);
    const { anchor, focus } = state.selection;
    const selR1 = Math.min(anchor.r, focus.r);
    const selR2 = Math.max(anchor.r, focus.r);
    const scrollTop = gridScroll.scrollTop;
    const freezeRows = s.freezeRows || (s.freezeTopRow ? 1 : 0);
    const renderR1 = freezeRows > 0 ? 0 : r1;
    let html = "";
    for (let r = renderR1; r <= r2; r++) {
        if (!isRowVisible(s, r)) continue;
        const isFrozenRow = r < freezeRows;
        const y = isFrozenRow ? scrollTop : rowOffsets[r];
        const h = getRowHeight(s, r);
        const cls = ["row-head"];
        if (isFrozenRow) cls.push("frozen");
        if (r === focus.r) cls.push("active");
        else if (r >= selR1 && r <= selR2) cls.push("in-selection");
        if (isRowHidden(s, r)) cls.push("hidden-row");
        html += `<div class="${cls.join(" ")}" style="top:${y}px;height:${h}px" data-row="${r}">
            <span>${r + 1}</span>
            <div class="row-resizer" data-row="${r}" title="Kéo để đổi chiều cao"></div>
        </div>`;
    }
    rowHeadInner.innerHTML = html;
    // ⭐ Excel: dải marker tại khe hàng ẩn — click để hiện, right-click xem menu
    if (!s.isDoc && Array.isArray(s.hiddenRows) && s.hiddenRows.length) {
        const ranges = H.hiddenRanges?.(s.hiddenRows, s.rows);
        let marks = "";
        for (const { a, b } of ranges) {
            if (b < r1 || a > r2) continue;
            const gapH = rowOffsets[b + 1] - rowOffsets[a];
            const y = a < freezeRows ? scrollTop + 2 : Math.max(0, rowOffsets[a] + gapH / 2 - 7);
            const n = b - a + 1;
            marks += `<div class="unhide-marker rows" data-ua="${a}" data-ub="${b}" style="top:${y}px" title="${n} hàng ẩn (${a + 1}–${b + 1}) — click để hiện">⇕</div>`;
        }
        if (marks) rowHeadInner.insertAdjacentHTML("beforeend", marks);
    }
}
function renderCells(s, colOffsets, rowOffsets) {
    const { r1, r2, c1, c2 } = visibleRange(s, colOffsets, rowOffsets);
    const { anchor, focus } = state.selection;
    const selR1 = Math.min(anchor.r, focus.r);
    const selR2 = Math.max(anchor.r, focus.r);
    const selC1 = Math.min(anchor.c, focus.c);
    const selC2 = Math.max(anchor.c, focus.c);
    const scrollTop = gridScroll.scrollTop;
    const scrollLeft = gridScroll.scrollLeft;
    const cells = s.cells || {};
    const headerRow = s.hasHeader ? 0 : -1;
    const filterRange = s.autoFilter ? getFilterRange(s) : null;
    const freezeRows = s.freezeRows || (s.freezeTopRow ? 1 : 0);
    const freezeCols = s.freezeCols || (s.freezeFirstCol ? 1 : 0);
    const renderR1 = freezeRows > 0 ? 0 : r1;
    const renderC1 = freezeCols > 0 ? 0 : c1;
    const mergedCellsHidden = new Set();
    const mergedCellsAnchor = new Map();
    for (const m of s.mergeCells || []) {
        let p;
        try { p = parseRange(m); } catch { continue; }
        const anchorKey = p.r1 + "_" + p.c1;
        mergedCellsAnchor.set(anchorKey, {
            r: p.r1, c: p.c1,
            rowSpan: p.r2 - p.r1 + 1,
            colSpan: p.c2 - p.c1 + 1
        });
        for (let r = p.r1; r <= p.r2; r++) {
            for (let c = p.c1; c <= p.c2; c++) {
                if (r === p.r1 && c === p.c1) continue;
                mergedCellsHidden.add(r + "_" + c);
            }
        }
    }
    let html = "";
    for (let r = renderR1; r <= r2; r++) {
        if (!isRowVisible(s, r)) continue;
        for (let c = renderC1; c <= c2; c++) {
            if (isColHidden(s, c) && c >= freezeCols) continue;
            if (mergedCellsHidden.has(r + "_" + c)) continue;
            const isFrozenRow = r < freezeRows;
            const isFrozenCol = c < freezeCols;
            let x = colOffsets[c];
            let y = rowOffsets[r];
            if (isFrozenRow) y = scrollTop;
            if (isFrozenCol) x = scrollLeft;
            const addr = makeAddr(r, c);
            const raw = cells[addr];
            const link = s.links && s.links[addr];
            const isFilterHeader = !!(filterRange && r === filterRange.r1
                && c >= filterRange.c1 && c <= filterRange.c2);
            const fmt = getFormat(s, r, c);
            const computed = computeCell(s.name, r, c);
            const isSelected = (r === focus.r && c === focus.c);
            const inSel = (r >= selR1 && r <= selR2 && c >= selC1 && c <= selC2) && !isSelected;
            const cls = ["cell"];
            if (raw === "" || raw == null) {
                if (!link) cls.push("empty");
            }
            else if (isErrorValue(computed)) cls.push("error");
            else if (isFormula(raw)) cls.push("formula");
            else if (typeof raw === "number") cls.push("num");
            else if (typeof raw === "boolean") cls.push("bool");
            if (link) cls.push("has-link");
            if (isFilterHeader) cls.push("filter-header");
            // ⭐ Excel: căn phải cho số / giữa cho boolean (kể cả kết quả công thức).
            if (typeof computed === "number" && Number.isFinite(computed) && !cls.includes("num")) cls.push("num");
            else if (typeof computed === "boolean" && !cls.includes("bool")) cls.push("bool");
            if (isSelected) cls.push("selected");
            else if (inSel) cls.push("in-selection");
            const fxCls = H.fxClassFor?.(r, c);
            if (fxCls) cls.push(fxCls);
            if (r === headerRow) cls.push("header-row");
            if (isFrozenRow) cls.push("frozen-row");
            if (isFrozenCol) cls.push("frozen-col");
            if (isFrozenRow || isFrozenCol) cls.push("frozen");
            if (state.cutRange) {
                const cr = state.cutRange;
                if (r >= cr.r1 && r <= cr.r2 && c >= cr.c1 && c <= cr.c2) cls.push("cut");
            }
            if (state.copyRange) {
                const cp = state.copyRange;
                if (r >= cp.r1 && r <= cp.r2 && c >= cp.c1 && c <= cp.c2) cls.push("copied");
            }
            if (state.moving && state.moving.preview) {
                const mp = state.moving.preview;
                if (r >= mp.r1 && r <= mp.r2 && c >= mp.c1 && c <= mp.c2) cls.push("move-preview");
            }
            if (state.trace?.cells?.some(t => t.r === r && t.c === c)) cls.push(state.trace.kind === "prec" ? "ref-highlight-b" : "ref-highlight-c");
            if (state.filling && isInFillPreview(r, c)) cls.push("fill-preview");
            if (fmt?.bold) cls.push("bold");
            if (fmt?.italic) cls.push("italic");
            if (fmt?.underline) cls.push("underline");
            if (fmt?.strike) cls.push("strike");
            if (fmt?.wrap) cls.push("wrap");
            if (s.comments && s.comments[addr]) cls.push("has-comment");
            if (s.validations && s.validations[addr]) cls.push("has-validation");
            if (s.validations && s.validations[addr]) {
                const vResult = validateValue(s, addr, computed);
                if (!vResult.ok) cls.push("validation-error");
                if (s.validations[addr].type === "list") cls.push("has-dropdown");
            }
            let display = state.showFormulas && isFormula(raw)
                ? String(raw)
                : applyNumberFormat(computed, fmt);
            if (link && (raw == null || raw === "")) display = link.text || link.url;
            if (state.showFormulas && isFormula(raw)) cls.push("show-formula");
            const anchorInfo = mergedCellsAnchor.get(r + "_" + c);
            let w, h;
            if (anchorInfo) {
                const anchorX = colOffsets[anchorInfo.c];
                const anchorY = rowOffsets[anchorInfo.r];
                const endX = colOffsets[anchorInfo.c + anchorInfo.colSpan];
                const endY = rowOffsets[anchorInfo.r + anchorInfo.rowSpan];
                if (anchorInfo.r < freezeRows) y = scrollTop;
                else y = anchorY;
                if (anchorInfo.c < freezeCols) x = scrollLeft;
                else x = anchorX;
                w = endX - anchorX;
                h = endY - anchorY;
                cls.push("merged-anchor");
            } else {
                w = getColWidth(s, c);
                h = getRowHeight(s, r);
            }
            // ⭐ Excel: văn bản dài tràn sang các ô trống bên phải (không wrap,
            // không căn chỉnh thủ công). Dừng ở ô có dữ liệu/merged/ẩn.
            let overflow = false;
            if (typeof computed === "string" && computed !== "" && !isErrorValue(computed)
                && !fmt?.wrap && !fmt?.align && !anchorInfo && !isFilterHeader
                && !(state.showFormulas && isFormula(raw))) {
                let cc = c + 1;
                while (cc < s.cols
                    && !isColHidden(s, cc)
                    && !mergedCellsAnchor.has(r + "_" + cc)
                    && (cells[makeAddr(r, cc)] == null || cells[makeAddr(r, cc)] === "")) {
                    cc++;
                }
                overflow = cc > c + 1;
            }
            if (overflow) cls.push("overflow");
            const styleExtra = formatStyle(fmt);
            const condStyle = conditionalStyleForCell(s, r, c, computed);
            const borderStyle = borderStyleForCell(s, r, c);
            let dataAttrs = `data-r="${r}" data-c="${c}"`;
            if (s.validations && s.validations[addr]) {
                const vResult = validateValue(s, addr, computed);
                if (!vResult.ok) {
                    dataAttrs += ` data-validation-msg="${esc(vResult.error || "Dữ liệu không hợp lệ")}"`;
                }
            }
            const flt = isFilterHeader ? s.filters?.[c] : null;
            const filterActive = !!(flt && ((Array.isArray(flt.values) && flt.values.length)
                || (flt.cond && flt.cond.op)));
            let inner = overflow ? `<span class="cell-text">${esc(display)}</span>` : esc(display);
            if (isFilterHeader) {
                const colName = numToCol(c);
                inner += `<span class="autofilter-btn${filterActive ? " active" : ""}" data-filter-col="${c}"
                    title="Lọc cột ${colName}">${FILTER_FUNNEL}</span>`;
            }
            html += `<div class="${cls.join(" ")}"
                style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${styleExtra};${condStyle};${borderStyle}"
                ${dataAttrs}
                title="${esc(link ? link.url : (raw ?? ""))}">${inner}</div>`;
        }
    }
    gridSpacer.querySelectorAll(".cell").forEach(el => el.remove());
    gridSpacer.querySelectorAll(".ants-overlay").forEach(el => el.remove());
    gridSpacer.insertAdjacentHTML("afterbegin", html);
    // ⭐ Excel 365: marquee copy/cut là MỘT khung bao quanh cả vùng — overlay
    // tuyệt đối phủ trọn bounding box (không vẽ viền từng ô như trước).
    const marquee = state.cutRange || state.copyRange;
    if (marquee) {
        const mx = colOffsets[marquee.c1], my = rowOffsets[marquee.r1];
        const mw = colOffsets[marquee.c2 + 1] - mx;
        const mh = rowOffsets[marquee.r2 + 1] - my;
        const kind = state.cutRange ? "cut" : "copied";
        gridSpacer.insertAdjacentHTML("beforeend",
            `<div class="ants-overlay ${kind}" style="left:${mx}px;top:${my}px;width:${mw}px;height:${mh}px"></div>`);
    }
    if (state.editing) {
        const { r, c, value } = state.editing;
        const existing = gridSpacer.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
        if (existing) {
            existing.classList.add("editing");
            const input = document.createElement("input");
            input.value = value;
            input.dataset.r = r;
            input.dataset.c = c;
            input.spellcheck = false;
            existing.innerHTML = "";
            existing.appendChild(input);
            input.focus();
            const len = input.value.length;
            try { input.setSelectionRange(len, len); } catch {}
            input.addEventListener("input", () => {
                state.editing.value = input.value;
                fbValue.value = input.value;
                H.updateAutocompleteFromInput?.(input);
                H.updateFormulaTip?.(input);
            });
            input.addEventListener("keyup", () => H.updateFormulaTip?.(input));
            input.addEventListener("click", () => H.updateFormulaTip?.(input));
            input.addEventListener("keydown", (e) => H.onEditKey?.(e));
            input.addEventListener("blur", () => H.commitEdit?.());
        }
    }
    H.renderCharts?.();
    H.renderPictures?.();
}
function isInFillPreview(r, c) {
    const f = state.filling;
    if (!f || !f.preview) return false;
    const p = f.preview;
    return r >= p.r1 && r <= p.r2 && c >= p.c1 && c <= p.c2;
}



// ============================================================
// SELECTION
// ============================================================
function getSelectionRange() {
    const { anchor, focus } = state.selection;
    return {
        r1: Math.min(anchor.r, focus.r), r2: Math.max(anchor.r, focus.r),
        c1: Math.min(anchor.c, focus.c), c2: Math.max(anchor.c, focus.c)
    };
}
// ⭐ Multi-range helpers (backward-compat: vùng chính vẫn là anchor/focus)
function normRange(a) {
    return {
        r1: Math.min(a.r1, a.r2), r2: Math.max(a.r1, a.r2),
        c1: Math.min(a.c1, a.c2), c2: Math.max(a.c1, a.c2)
    };
}
function rangesEqual(a, b) {
    return a.r1 === b.r1 && a.r2 === b.r2 && a.c1 === b.c1 && a.c2 === b.c2;
}
function getAllRanges() {
    const out = [normRange(getSelectionRange())];
    for (const x of (state.selection.extraRanges || [])) {
        const n = normRange(x);
        if (!out.some(o => rangesEqual(o, n))) out.push(n);
    }
    return out;
}
function isInAnySelection(r, c) {
    const p = getSelectionRange();
    if (r >= p.r1 && r <= p.r2 && c >= p.c1 && c <= p.c2) return true;
    return (state.selection.extraRanges || []).some(x => r >= x.r1 && r <= x.r2 && c >= x.c1 && c <= x.c2);
}
function pushPrimaryToExtras() {
    const cur = normRange(getSelectionRange());
    const ex = state.selection.extraRanges || (state.selection.extraRanges = []);
    if (!ex.some(o => rangesEqual(normRange(o), cur))) ex.push(cur);
}
function clearExtras() {
    state.selection.extraRanges = [];
}
function toggleExtraSingle(r, c) {
    const ex = state.selection.extraRanges || (state.selection.extraRanges = []);
    const idx = ex.findIndex(x => x.r1 === r && x.r2 === r && x.c1 === c && x.c2 === c);
    if (idx >= 0) { ex.splice(idx, 1); return true; }
    return false;
}
// ⭐ Edge auto-scroll khi drag chọn/fill/move (Excel tự cuộn ở mép)
function trackMouse(e) {
    state.lastMouse.x = e.clientX;
    state.lastMouse.y = e.clientY;
}
function startEdgeScroll() {
    if (state.edgeScroll) return;
    state.edgeScroll = setInterval(() => {
        const dragging = state.selection.selecting || state.filling || state.moving || state.selection.headerDrag || state.pick?.dragging;
        if (!dragging) return;
        const rect = gridScroll.getBoundingClientRect();
        const { x, y } = state.lastMouse;
        if (x == null || y == null) return;
        const M = 28, STEP = 24;
        let dx = 0, dy = 0;
        if (x >= rect.left && x <= rect.right) {
            if (x > rect.right - M) dx = STEP;
            else if (x < rect.left + M) dx = -STEP;
        }
        // Khi drag header cột/hàng, chuột nằm trên header (ngoài grid) → vẫn cuộn theo trục tương ứng
        if (y >= rect.top && y <= rect.bottom) {
            if (y > rect.bottom - M) dy = STEP;
            else if (y < rect.top + M) dy = -STEP;
        } else if (state.selection.headerDrag) {
            if (y < rect.top && state.selection.headerDrag.type === "rows") dy = -STEP;
            if (y > rect.bottom && state.selection.headerDrag.type === "rows") dy = STEP;
            if (x < rect.left && state.selection.headerDrag.type === "cols") dx = -STEP;
            if (x > rect.right && state.selection.headerDrag.type === "cols") dx = STEP;
        }
        if (dx || dy) {
            gridScroll.scrollLeft += dx;
            gridScroll.scrollTop += dy;
            // Mở rộng vùng chọn theo biên đang hiển thị khi auto-scroll
            if (state.selection.selecting && !state.filling && !state.moving) {
                const s = getActiveSheet(state.workbook);
                if (s) {
                    if (dy < 0 || dy > 0) {
                        const edgeR = dy > 0
                            ? findRowByY(buildRowOffsets(s), gridScroll.scrollTop + gridScroll.clientHeight - 4)
                            : findRowByY(buildRowOffsets(s), gridScroll.scrollTop + 4);
                        state.selection.focus.r = snapVisibleRow(s, edgeR);
                    }
                    if (dx < 0 || dx > 0) {
                        const edgeC = dx > 0
                            ? findColByX(buildColOffsets(s), gridScroll.scrollLeft + gridScroll.clientWidth - 4)
                            : findColByX(buildColOffsets(s), gridScroll.scrollLeft + 4);
                        state.selection.focus.c = snapVisibleCol(s, edgeC);
                    }
                    refreshSelection();
                }
            }
        }
    }, 50);
}
function stopEdgeScroll() {
    if (state.edgeScroll) { clearInterval(state.edgeScroll); state.edgeScroll = null; }
    // Kết thúc mọi gesture drag chuột
    state.selection.selecting = false;
    state.selection.headerDrag = null;
    state.selection.addMode = false;
}
function setSelection(r, c, extend = false) {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    r = clamp(r, 0, s.rows - 1);
    c = clamp(c, 0, s.cols - 1);
    if (extend) state.selection.focus = { r, c };
    else {
        clearExtras();
        state.selection.anchor = { r, c };
        state.selection.focus = { r, c };
    }
    refreshSelection();
    scrollIntoView(r, c);
}
function scrollIntoView(r, c) {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const colOffsets = buildColOffsets(s);
    const rowOffsets = buildRowOffsets(s);
    const sl = gridScroll.scrollLeft;
    const st = gridScroll.scrollTop;
    const vw = gridScroll.clientWidth;
    const vh = gridScroll.clientHeight;
    const x = colOffsets[c];
    const y = rowOffsets[r];
    const w = getColWidth(s, c);
    const h = getRowHeight(s, r);
    let nsx = sl, nsy = st;
    if (x < sl) nsx = x;
    else if (x + w > sl + vw) nsx = x + w - vw;
    if (y < st) nsy = y;
    else if (y + h > st + vh) nsy = y + h - vh;
    if (nsx !== sl) gridScroll.scrollLeft = nsx;
    if (nsy !== st) gridScroll.scrollTop = nsy;
}



// ============================================================
// SCROLL SYNC
// ============================================================
gridScroll.addEventListener("scroll", () => {
    colHeadScroll.scrollLeft = gridScroll.scrollLeft;
    rowHeadScroll.scrollTop = gridScroll.scrollTop;
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const co = buildColOffsets(s);
    const ro = buildRowOffsets(s);
    renderColHeaders(s, co, ro);
    renderRowHeaders(s, co, ro);
    renderCells(s, co, ro);
    updateFillHandle();
});
window.addEventListener("resize", () => {
    const s = getActiveSheet(state.workbook);
    if (s) render();
});



// ============================================================
// EXPORTS
// ============================================================
export {
  render,
  refreshSelection,
  updateFillHandle,
  visibleRange,
  renderColHeaders,
  renderRowHeaders,
  renderCells,
  isInFillPreview,
  getSelectionRange,
  normRange,
  rangesEqual,
  getAllRanges,
  isInAnySelection,
  pushPrimaryToExtras,
  clearExtras,
  toggleExtraSingle,
  trackMouse,
  startEdgeScroll,
  stopEdgeScroll,
  setSelection,
  scrollIntoView
};
