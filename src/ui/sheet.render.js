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
import { cfIconSvg } from "./sheet.icons.js";
import {
  BUFFER_COLS,
  BUFFER_ROWS,
  applyNumberFormat,
  beginCfPass,
  buildColOffsets,
  buildRowOffsets,
  clamp,
  colHeadInner,
  colHeadScroll,
  computeCell,
  conditionalDecorForCell,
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
import { computeSplit } from "./sheet.split.js";

const FILTER_FUNNEL = `<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
  <path d="M1.5 2.5h13L10 8.2V14l-4-2V8.2L1.5 2.5z" fill="currentColor"/>
</svg>`;

// ============================================================
// RENDER
// ============================================================
// ⭐ v3.110.1 — đang thay cụm ô: blur phát sinh do gỡ input editor PHẢI bỏ qua,
// nếu không commitEdit/render lồng nhau sẽ rút node ngay trong removeChild →
// "NotFoundError: The node to be removed is no longer a child of this node".
let replacingCells = false;
function render() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    beginCfPass();                     // rule thống kê vùng chỉ tính một lần/lượt vẽ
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
    // ⭐ v3.102 Split view: BR pane = gridScroll đẩy lệch theo split (mép
    // padding → offsetX của interaction vẫn tính đúng); TL/TR/BL = pane phụ.
    const sp = splitView(s, colOffsets, rowOffsets);
    gridScroll.style.marginLeft = sp ? sp.x + "px" : "";
    gridScroll.style.marginTop = sp ? sp.y + "px" : "";
    renderColHeaders(s, colOffsets, rowOffsets, sp ? { freezeCols: sp.splitCol } : null);
    renderRowHeaders(s, colOffsets, rowOffsets, sp ? { freezeRows: sp.splitRow } : null);
    renderCells(s, colOffsets, rowOffsets, sp
        ? { freezeRows: 0, freezeCols: 0, renderR1: sp.splitRow, renderC1: sp.splitCol }
        : null);
    if (sp) renderSplitPanes(s, colOffsets, rowOffsets, sp);
    else clearSplitPanes();
    H.renderPageBreaks?.();
    H.renderSheetTabs?.();
    H.renderFormulaBar?.();
    H.renderToolbarState?.();
    H.updateStatusMeta?.();
    H.updateSelectionStats?.();
    H.updateUndoButtons?.();
    H.showWarnings?.();
    H.syncTableTools?.(s);
    H.syncSparklineTab?.(s);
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
function visibleRange(s, colOffsets, rowOffsets, opts = null) {
    const o = opts || {};
    const sl = o.scrollLeft ?? gridScroll.scrollLeft;
    const st = o.scrollTop ?? gridScroll.scrollTop;
    const vw = o.clientW ?? gridScroll.clientWidth;
    const vh = o.clientH ?? gridScroll.clientHeight;
    const c1 = Math.max(0, findColByX(colOffsets, sl) - BUFFER_COLS);
    const c2 = Math.min(s.cols - 1, findColByX(colOffsets, sl + vw) + BUFFER_COLS);
    const r1 = Math.max(0, findRowByY(rowOffsets, st) - BUFFER_ROWS);
    const r2 = Math.min(s.rows - 1, findRowByY(rowOffsets, st + vh) + BUFFER_ROWS);
    return { r1, r2, c1, c2 };
}
function renderColHeaders(s, colOffsets, rowOffsets, opts = null) {
    const o = opts || {};
    const { c1, c2 } = visibleRange(s, colOffsets, rowOffsets, o);
    const { anchor, focus } = state.selection;
    const selC1 = Math.min(anchor.c, focus.c);
    const selC2 = Math.max(anchor.c, focus.c);
    const scrollLeft = o.scrollLeft ?? gridScroll.scrollLeft;
    const headerRowVisible = s.hasHeader;
    const freezeCols = o.freezeCols ?? (s.freezeCols || (s.freezeFirstCol ? 1 : 0));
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
function renderRowHeaders(s, colOffsets, rowOffsets, opts = null) {
    const o = opts || {};
    const { r1, r2 } = visibleRange(s, colOffsets, rowOffsets, o);
    const { anchor, focus } = state.selection;
    const selR1 = Math.min(anchor.r, focus.r);
    const selR2 = Math.max(anchor.r, focus.r);
    const scrollTop = o.scrollTop ?? gridScroll.scrollTop;
    const freezeRows = o.freezeRows ?? (s.freezeRows || (s.freezeTopRow ? 1 : 0));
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
function renderCells(s, colOffsets, rowOffsets, opts = null) {
    const o = opts || {};
    const target = o.target || gridSpacer;
    const isMain = target === gridSpacer;
    const { r1, r2, c1, c2 } = visibleRange(s, colOffsets, rowOffsets, o);
    const { anchor, focus } = state.selection;
    const selR1 = Math.min(anchor.r, focus.r);
    const selR2 = Math.max(anchor.r, focus.r);
    const selC1 = Math.min(anchor.c, focus.c);
    const selC2 = Math.max(anchor.c, focus.c);
    const scrollTop = o.scrollTop ?? gridScroll.scrollTop;
    const scrollLeft = o.scrollLeft ?? gridScroll.scrollLeft;
    const offX = o.offX || 0;
    const offY = o.offY || 0;
    const cells = s.cells || {};
    const headerRow = s.hasHeader ? 0 : -1;
    const filterRange = s.autoFilter ? getFilterRange(s) : null;
    const freezeRows = o.freezeRows ?? (s.freezeRows || (s.freezeTopRow ? 1 : 0));
    const freezeCols = o.freezeCols ?? (s.freezeCols || (s.freezeFirstCol ? 1 : 0));
    const renderR1 = o.renderR1 ?? (freezeRows > 0 ? 0 : r1);
    const renderC1 = o.renderC1 ?? (freezeCols > 0 ? 0 : c1);
    const renderR2 = o.renderR2 ?? r2;
    const renderC2 = o.renderC2 ?? c2;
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
    for (let r = renderR1; r <= renderR2; r++) {
        if (!isRowVisible(s, r)) continue;
        for (let c = renderC1; c <= renderC2; c++) {
            if (isColHidden(s, c) && c >= freezeCols) continue;
            if (mergedCellsHidden.has(r + "_" + c)) continue;
            const isFrozenRow = r < freezeRows;
            const isFrozenCol = c < freezeCols;
            let x = colOffsets[c] - offX;
            let y = rowOffsets[r] - offY;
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
            // ⭐ v3.109.0 — cut/copy gắn với SHEET nguồn: không vẽ viền sang sheet khác
            if (state.cutRange && (!state.cutRange.sheet || state.cutRange.sheet === s.name)) {
                const cr = state.cutRange;
                if (r >= cr.r1 && r <= cr.r2 && c >= cr.c1 && c <= cr.c2) cls.push("cut");
            }
            if (state.copyRange && (!state.copyRange.sheet || state.copyRange.sheet === s.name)) {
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
                else y = anchorY - offY;
                if (anchorInfo.c < freezeCols) x = scrollLeft;
                else x = anchorX - offX;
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
            const tblCss = H.tableDecorFor?.(s, r, c) || "";
            const cfDec = conditionalDecorForCell(s, r, c, computed);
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
            // ⭐ v3.105 Icon set / data bar: "Only Bar" (showValue=false) ẩn số, giữ hình
            if (cfDec.hideValue) inner = "";
            if (cfDec.icon) inner = `<span class="cf-icon">${cfIconSvg(cfDec.icon.set, cfDec.icon.idx)}</span>` + inner;
            // ⭐ v3.107 Sparkline: SVG phủ ô, chữ vẫn hiện đè lên (Excel).
            const spkSvg = H.sparklineSvgFor?.(s, r, c, w, h);
            if (spkSvg) inner += spkSvg;
            if (isFilterHeader) {
                const colName = numToCol(c);
                inner += `<span class="autofilter-btn${filterActive ? " active" : ""}" data-filter-col="${c}"
                    title="Lọc cột ${colName}">${FILTER_FUNNEL}</span>`;
            }
            html += `<div class="${cls.join(" ")}"
                style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${tblCss}${styleExtra};${cfDec.css};${borderStyle}"
                ${dataAttrs}
                title="${esc(link ? link.url : (raw ?? ""))}">${inner}</div>`;
        }
    }
    // ⭐ v3.110.1 — gỡ node trong try/finally có cờ: blur của editor (nếu có)
    // không được commit/render lồng nhau giữa chừng.
    replacingCells = true;
    try {
        target.querySelectorAll(".cell").forEach(el => { if (el.parentNode) el.parentNode.removeChild(el); });
        target.querySelectorAll(".ants-overlay").forEach(el => { if (el.parentNode) el.parentNode.removeChild(el); });
        target.insertAdjacentHTML("afterbegin", html);
    } finally {
        replacingCells = false;
    }
    if (!isMain) return;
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
    if (state.editing && state.workbook.activeSheet === state.editing.sheet) {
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
            // ⭐ v3.110.1 — blur do chính render gỡ input thì bỏ qua (xem replacingCells).
            input.addEventListener("blur", () => { if (!replacingCells) H.commitEdit?.(); });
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
// SPLIT VIEW (v3.102.0) — pane TL/TR/BL + thanh chia
// ============================================================
function splitView(s, colOffsets, rowOffsets) {
    return computeSplit(
        s.split,
        state.zoom || 1,
        gridScroll.clientWidth,
        gridScroll.clientHeight,
        colOffsets,
        rowOffsets,
        s.cols,
        s.rows
    );
}
function clearSplitPanes() {
    for (const id of ["splitTL", "splitTR", "splitBL", "splitBarV", "splitBarH"]) {
        const el = document.getElementById(id);
        if (!el) continue;
        el.hidden = true;
        if (id.startsWith("splitT") || id.startsWith("splitB")) el.innerHTML = "";
    }
}
function renderSplitPanes(s, colOffsets, rowOffsets, sp) {
    const scrollLeft = gridScroll.scrollLeft;
    const scrollTop = gridScroll.scrollTop;
    const vr = visibleRange(s, colOffsets, rowOffsets);
    const panes = [
        {
            id: "splitTL",
            offX: 0, offY: 0,
            r1: 0, r2: sp.splitRow - 1,
            c1: 0, c2: sp.splitCol - 1,
            style: `left:var(--row-hdr-w);top:var(--col-hdr-h);width:${sp.x}px;height:${sp.y}px`
        },
        {
            id: "splitTR",
            offX: scrollLeft, offY: 0,
            r1: 0, r2: sp.splitRow - 1,
            c1: sp.splitCol, c2: vr.c2,
            style: `left:calc(var(--row-hdr-w) + ${sp.x}px);top:var(--col-hdr-h);right:0;height:${sp.y}px`
        },
        {
            id: "splitBL",
            offX: 0, offY: scrollTop,
            r1: sp.splitRow, r2: vr.r2,
            c1: 0, c2: sp.splitCol - 1,
            style: `left:var(--row-hdr-w);top:calc(var(--col-hdr-h) + ${sp.y}px);width:${sp.x}px;bottom:0`
        }
    ];
    for (const p of panes) {
        const el = document.getElementById(p.id);
        if (!el) continue;
        el.hidden = false;
        el.style.cssText = p.style;
        el.innerHTML = `<div class="split-objs"></div>`;
        renderCells(s, colOffsets, rowOffsets, {
            target: el,
            scrollLeft: p.offX,
            scrollTop: p.offY,
            freezeRows: 0,
            freezeCols: 0,
            renderR1: p.r1,
            renderR2: p.r2,
            renderC1: p.c1,
            renderC2: p.c2,
            offX: p.offX,
            offY: p.offY
        });
        H.renderPaneCharts?.(el, p.offX, p.offY);
        H.renderPanePictures?.(el, p.offX, p.offY);
    }
    const barV = document.getElementById("splitBarV");
    const barH = document.getElementById("splitBarH");
    if (barV) {
        barV.hidden = false;
        barV.style.cssText = `left:calc(var(--row-hdr-w) + ${sp.x - 3}px);top:var(--col-hdr-h);bottom:0;width:6px`;
    }
    if (barH) {
        barH.hidden = false;
        barH.style.cssText = `left:var(--row-hdr-w);top:calc(var(--col-hdr-h) + ${sp.y - 3}px);right:0;height:6px`;
    }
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
    const sp = splitView(s, co, ro);
    renderColHeaders(s, co, ro, sp ? { freezeCols: sp.splitCol } : null);
    renderRowHeaders(s, co, ro, sp ? { freezeRows: sp.splitRow } : null);
    renderCells(s, co, ro, sp
        ? { freezeRows: 0, freezeCols: 0, renderR1: sp.splitRow, renderC1: sp.splitCol }
        : null);
    if (sp) renderSplitPanes(s, co, ro, sp);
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
