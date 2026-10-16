// ============================================================
// PenAutoWeb Sheet IDE — Filter dropdown + Sort (v3.20.5 · P4)
// ============================================================

import {
    createWorkbook, normalizeWorkbook, findSheet, getActiveSheet,
    getDataSheets, addSheet, removeSheet, renameSheet,
    setActiveSheet, checkSoftCaps,
    addNamedRange, removeNamedRange, listNamedRanges, resolveNamedRange,
    addMerge, removeMerge, findMergeAt,
    setComment, removeComment, getComment,
    setValidation, removeValidation, getValidation, validateValue,
    addConditionalFormat, removeConditionalFormat, getFormatsForCell,
    BORDER_STYLES, BORDER_EDGES,
    applyBorders, getBorder, borderStyleForCell,
    clearBorder, clearAllBorders,
    hideRows, showRows, hideCols, showCols,
    isRowHidden, isColHidden,
    setFreeze, isRowFrozen, isColFrozen,
    setPrintArea, clearPrintArea,
    getVisibleRowCount, getVisibleColCount
} from "../core/table/workbook.js";
import {
    getCellAt, setCellAt,
    insertRow, insertCol, deleteRow, deleteCol
} from "../core/table/sparse.js";
import { makeAddr, parseAddr, numToCol, colToNum, parseRange } from "../core/table/addr.js";
import { parseClipboard, toTSV, toHTML } from "../core/table/clipboard.js";
import { isFormula, evaluateFormula, FERR, listFunctions } from "../core/table/formula.js";
import { readXLSX, writeXLSX, isXlsxAvailable } from "../core/table/xlsx.js";
import { MSG } from "../shared/constants.js";
import { notify } from "../shared/notify.js";
import {
  $,
  FILTER_OPS,
  clamp,
  esc,
  filterDD,
  hasActiveFilter,
  invalidateFormulaCache,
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
  closePopup,
  openPopup
} from "./sheet.borders.js";

// ============================================================
// FILTER DROPDOWN
// ============================================================
let _filterClose = null;
function openFilterDropdown(col, x, y) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    state.filterCol = col;
    const startRow = s.hasHeader ? 1 : 0;
    const values = new Set();
    for (let r = startRow; r < s.rows; r++) {
        if (isRowHidden(s, r)) continue;
        const v = String(getCellAt(s.cells, r, col) ?? "");
        values.add(v);
    }
    const sorted = Array.from(values).sort((a, b) => a.localeCompare(b, "vi"));
    const cur = s.filters?.[col] || {};
    const currentValues = Array.isArray(cur.values) ? cur.values : [];
    const curCond = cur.cond || { op: "", v1: "", v2: "" };
    const selectedSet = new Set(currentValues);
    const letter = numToCol(col);
    let html = `
        <div class="fd-action" data-act="sort-asc"><span class="fd-icon">↑</span><span>Sắp xếp A→Z</span></div>
        <div class="fd-action" data-act="sort-desc"><span class="fd-icon">↓</span><span>Sắp xếp Z→A</span></div>
        <div class="fd-action" data-act="clear-col"><span class="fd-icon">∅</span><span>Xóa lọc khỏi "${letter}"</span></div>
        <div class="fd-sep"></div>
        <div class="fd-action" data-act="cond-toggle"><span class="fd-icon">🔢</span><span>Lọc theo điều kiện ${curCond.op ? "●" : "▸"}</span></div>
        <div id="fdCond" ${curCond.op ? "" : 'hidden style="display:none"'}>
            <div style="display:flex;gap:6px;padding:4px 14px">
                <select id="fdOp" style="flex:1;font:inherit;font-size:11.5px;padding:4px 6px;border:1px solid var(--border-2);border-radius:4px;background:var(--bg-input);color:var(--text-1)">
                    ${FILTER_OPS.map(([v, l]) => `<option value="${v}"${curCond.op === v ? " selected" : ""}>${l}</option>`).join("")}
                </select>
            </div>
            <div style="display:flex;gap:6px;padding:0 14px 4px">
                <input type="text" id="fdV1" placeholder="Giá trị…" value="${esc(curCond.v1 ?? "")}" style="flex:1;font:inherit;font-size:11.5px;padding:4px 8px;border:1px solid var(--border-2);border-radius:4px;background:var(--bg-input);color:var(--text-1)">
                <input type="text" id="fdV2" placeholder="đến…" value="${esc(curCond.v2 ?? "")}" title="Chỉ dùng cho 'Giữa'" style="flex:1;font:inherit;font-size:11.5px;padding:4px 8px;border:1px solid var(--border-2);border-radius:4px;background:var(--bg-input);color:var(--text-1);${curCond.op === "between" ? "" : "display:none"}">
            </div>
            <div style="padding:0 14px 6px"><button id="fdCondApply" class="tb-btn primary" style="width:100%;font-size:11.5px">Áp dụng điều kiện</button></div>
        </div>
        <div class="fd-sep"></div>
        <div class="fd-search-wrap"><input type="text" class="fd-search" id="fdSearch" placeholder="Tìm giá trị…" autocomplete="off"></div>
        <div class="fd-list" id="fdList">
            <label class="fd-item"><input type="checkbox" id="fdSelectAll" ${currentValues.length === 0 ? "checked" : ""}><span class="fd-val"><b>(Chọn tất cả)</b></span></label>
            <div class="fd-sep"></div>`;
    for (const v of sorted) {
        const checked = currentValues.length === 0 || selectedSet.has(v);
        const display = v === "" ? "(trống)" : v;
        const cls = v === "" ? " fd-empty" : "";
        html += `<label class="fd-item" data-value="${esc(v)}"><input type="checkbox" class="fd-cb" value="${esc(v)}" ${checked ? "checked" : ""}><span class="fd-val${cls}">${esc(display)}</span></label>`;
    }
    html += `</div><div class="fd-foot"><button id="fdClear">Xóa lọc</button><button id="fdCancel">Hủy</button><button id="fdApply" class="primary">OK</button></div>`;
    filterDD.innerHTML = html;
    filterDD.hidden = false;
    const mw = filterDD.offsetWidth, mh = filterDD.offsetHeight;
    filterDD.style.left = clamp(x, 4, window.innerWidth - mw - 4) + "px";
    filterDD.style.top = clamp(y, 4, window.innerHeight - mh - 4) + "px";
    $("fdSearch").addEventListener("input", () => {
        const q = $("fdSearch").value.toLowerCase();
        filterDD.querySelectorAll(".fd-item[data-value]").forEach(el => {
            el.style.display = el.dataset.value.toLowerCase().includes(q) ? "" : "none";
        });
    });
    $("fdSelectAll").addEventListener("change", (e) => {
        filterDD.querySelectorAll(".fd-cb").forEach(cb => cb.checked = e.target.checked);
    });
    const opSel = $("fdOp");
    opSel?.addEventListener("change", () => {
        const v2 = $("fdV2");
        if (v2) v2.style.display = opSel.value === "between" ? "" : "none";
    });
    filterDD.querySelectorAll(".fd-action").forEach(el => {
        el.addEventListener("click", () => {
            const act = el.dataset.act;
            if (act === "cond-toggle") {
                const box = $("fdCond");
                const show = box.hidden || box.style.display === "none";
                box.hidden = false;
                box.style.display = show ? "" : "none";
                return;
            }
            closeFilterDropdown();
            if (act === "sort-asc") sortColumn(col, "asc");
            if (act === "sort-desc") sortColumn(col, "desc");
            if (act === "clear-col") {
                pushHistory(`Xóa lọc cột ${letter}`);
                delete s.filters[col];
                markDirty();
                render();
                notify.toast("info", `Đã xóa lọc cột ${letter}`, null, { id: "sheet-filter", duration: 2000 });
            }
        });
    });
    $("fdCondApply").addEventListener("click", () => {
        const op = $("fdOp").value;
        const v1 = $("fdV1").value;
        const v2 = $("fdV2").value;
        pushHistory(`Lọc điều kiện cột ${letter}`);
        const prev = s.filters[col] || {};
        if (!op) {
            const next = { ...prev };
            delete next.cond;
            if (!next.values?.length) delete s.filters[col];
            else s.filters[col] = next;
        } else {
            s.filters[col] = { ...prev, cond: { op, v1, v2 } };
        }
        closeFilterDropdown();
        markDirty();
        render();
        notify.toast("ok", `Lọc cột ${letter} theo điều kiện`, op || "bỏ điều kiện", { id: "sheet-filter", duration: 2000 });
    });
    $("fdApply").addEventListener("click", () => {
        const cbs = filterDD.querySelectorAll(".fd-cb");
        const checked = [];
        cbs.forEach(cb => { if (cb.checked) checked.push(cb.value); });
        const all = cbs.length === checked.length;
        const prev = s.filters[col] || {};
        pushHistory(all ? `Bỏ lọc cột ${letter}` : `Lọc cột ${letter}`);
        if (all || checked.length === 0) {
            if (prev.cond?.op) s.filters[col] = { cond: prev.cond };
            else delete s.filters[col];
        } else {
            s.filters[col] = { ...prev, values: checked };
        }
        closeFilterDropdown();
        markDirty();
        render();
        notify.toast("info",
            all || checked.length === 0 ? `Bỏ lọc cột ${letter}` : `Lọc cột ${letter}`,
            all || checked.length === 0 ? null : `${checked.length} giá trị`,
            { id: "sheet-filter", duration: 2000 });
    });
    $("fdCancel").addEventListener("click", closeFilterDropdown);
    $("fdClear").addEventListener("click", () => {
        pushHistory(`Xóa lọc cột ${letter}`);
        delete s.filters[col];
        closeFilterDropdown();
        markDirty();
        render();
        notify.toast("info", `Đã xóa lọc cột ${letter}`, null, { id: "sheet-filter", duration: 2000 });
    });
    _filterClose = (ev) => {
        if (filterDD.contains(ev.target)) return;
        if (ev.target.closest(".col-filter")) return;
        closeFilterDropdown();
    };
    setTimeout(() => document.addEventListener("mousedown", _filterClose), 0);
}
function closeFilterDropdown() {
    filterDD.hidden = true;
    if (_filterClose) {
        document.removeEventListener("mousedown", _filterClose);
        _filterClose = null;
    }
    state.filterCol = null;
}





// ============================================================
// SORT — Excel-like (đa cấp + cảnh báo mở rộng vùng chọn + sort nhanh A→Z)
// ============================================================
$("btnSort").onclick = () => openSortDialog();
// Split button: dropdown arrow → sort menu
const sortArrow = $("btnSortDropdown");
if (sortArrow) {
    sortArrow.onclick = (e) => {
        e.stopPropagation();
        openSortDropdown(sortArrow);
    };
}
function colLabel(s, c) {
    return `${numToCol(c)}${s.hasHeader ? " — " + (getCellAt(s.cells, 0, c) || "(trống)") : ""}`;
}
function sortLevelRow(c, dir, idx, s) {
    const opts = [];
    for (let i = 0; i < s.cols; i++) opts.push(`<option value="${i}"${i === c ? " selected" : ""}>${esc(colLabel(s, i))}</option>`);
    const titles = ["Sắp xếp theo", "Rồi theo", "Rồi theo"];
    return `<div class="dialog-row" data-sort-level="${idx}">
        <label>${titles[Math.min(idx, 2)]}</label>
        <select data-sl-col style="max-width:150px">${opts.join("")}</select>
        <select data-sl-dir style="max-width:150px">
            <option value="asc"${dir === "asc" ? " selected" : ""}>A→Z, 1→9</option>
            <option value="desc"${dir === "desc" ? " selected" : ""}>Z→A, 9→1</option>
        </select>
        <button class="tb-btn danger" data-sl-del title="Xóa cấp này">✕</button>
    </div>`;
}
function openSortDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const wrap = $("sortLevels");
    const used = findUsedRangeCells(s);
    const sel = getSelectionRange();
    // Excel Sort Warning: chọn 1 cột trong khi dữ liệu kề bên rộng hơn → mặc định mở rộng toàn sheet
    const singleCol = sel.c1 === sel.c2;
    const expand = singleCol && used && (used.c2 - used.c1 > 0);
    wrap.innerHTML = sortLevelRow(clamp(state.selection.focus.c, 0, s.cols - 1), "asc", 0, s);
    const addBtn = $("sortAddLevel");
    addBtn.onclick = () => {
        const n = wrap.querySelectorAll("[data-sort-level]").length;
        if (n >= 4) { notify.toast("warn", "Tối đa 4 cấp sắp xếp", null, { id: "sheet-sort" }); return; }
        wrap.insertAdjacentHTML("beforeend", sortLevelRow(clamp(state.selection.focus.c, 0, s.cols - 1), "asc", n, s));
        bindSortLevelRows();
    };
    bindSortLevelRows();
    $("sortHasHeader").checked = !!s.hasHeader;
    $("sortWholeSheet").checked = true;
    const note = $("sortNote");
    note.className = "dialog-note" + (expand ? " warn" : "");
    note.textContent = expand
        ? `Đang chọn 1 cột trong vùng dữ liệu ${makeAddr(used.r1, used.c1)}:${makeAddr(used.r2, used.c2)} — sẽ mở rộng sắp xếp toàn bộ hàng (như Excel). Bỏ tick bên dưới để chỉ sort cột này.`
        : "";
    $("sortDialog").hidden = false;
}
function bindSortLevelRows() {
    $("sortLevels").querySelectorAll("[data-sl-del]").forEach(btn => {
        btn.onclick = () => {
            const rows = $("sortLevels").querySelectorAll("[data-sort-level]");
            if (rows.length <= 1) { notify.toast("warn", "Cần ít nhất 1 cấp sắp xếp", null, { id: "sheet-sort" }); return; }
            btn.closest("[data-sort-level]").remove();
        };
    });
}
function collectSortLevels() {
    const lv = [];
    $("sortLevels").querySelectorAll("[data-sort-level]").forEach(row => {
        lv.push({
            col: parseInt(row.querySelector("[data-sl-col]").value, 10),
            dir: row.querySelector("[data-sl-dir]").value === "desc" ? "desc" : "asc"
        });
    });
    return lv;
}
$("sortCancel").onclick = () => { $("sortDialog").hidden = true; };
$("sortApply").onclick = () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const lv = collectSortLevels();
    if (!lv.length) { $("sortDialog").hidden = true; return; }
    const hasHeader = $("sortHasHeader").checked;
    const wholeSheet = $("sortWholeSheet").checked;
    if (s.hasHeader !== hasHeader) s.hasHeader = hasHeader;
    $("sortDialog").hidden = true;
    sortByLevels(lv, wholeSheet);
};
function quickSort(dir) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    sortByLevels([{ col: clamp(state.selection.focus.c, 0, s.cols - 1), dir }], true);
}
function openSortDropdown(anchorEl) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    closePopup();
    const items = [
        { act: "asc", label: "Sort A to Z", icon: '<svg width="14" height="14" viewBox="0 0 14 14"><text x="1" y="10" font-size="9" font-weight="bold" fill="currentColor">A</text><path d="M9 2l3 4H6l3-4z" fill="currentColor"/></svg>' },
        { act: "desc", label: "Sort Z to A", icon: '<svg width="14" height="14" viewBox="0 0 14 14"><text x="1" y="10" font-size="9" font-weight="bold" fill="currentColor">Z</text><path d="M9 2l3 4H6l3-4z" fill="currentColor"/></svg>' },
        { sep: true },
        { act: "color", label: "Sort by Color", icon: '<svg width="14" height="14" viewBox="0 0 14 14"><rect x="1" y="1" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="3" width="8" height="8" rx="1" fill="#60a5fa"/></svg>' },
        { act: "clear", label: "Clear Sort", icon: '<svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l4 4M9 5l-4 4" stroke="currentColor" stroke-width="1.5"/></svg>' },
    ];
    const html = items.map(function(it) {
        if (it.sep) return '<div class="sort-menu-sep"></div>';
        return '<div class="sort-menu-item" data-sort-act="' + it.act + '">' + it.icon + '<span>' + it.label + '</span></div>';
    }).join("");
    const r = anchorEl.getBoundingClientRect();
    const el = openPopup(html, r.left, r.bottom + 4);
    el.classList.add("sort-menu");
    el.querySelectorAll("[data-sort-act]").forEach(function(item) {
        item.onclick = function() {
            const act = item.dataset.sortAct;
            closePopup();
            if (act === "asc") quickSort("asc");
            else if (act === "desc") quickSort("desc");
            else if (act === "clear") {
                pushHistory("Clear sort");
                state.sortState = null;
                markDirty();
                render();
                notify.toast("ok", "Đã xóa sắp xếp", null, { id: "sheet-sort", duration: 2000 });
            } else if (act === "color") {
                notify.toast("info", "Sort by Color", "Chọn màu để sắp xếp", { id: "sheet-sort", duration: 2000 });
            }
        };
    });
}
function openFilterDropdownMenu(anchorEl) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    closePopup();
    const hasFilter = hasActiveFilter(s);
    const items = [
        { act: "toggle", label: s.autoFilter ? "Turn Off Filter" : "Turn On Filter", icon: '<svg width="14" height="14" viewBox="0 0 14 14"><path d="M1 1h12l-4 5v6l-4-2V6L1 1z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>' },
        { sep: true },
        { act: "clear", label: "Clear Filter", icon: '<svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l4 4M9 5l-4 4" stroke="currentColor" stroke-width="1.5"/></svg>', disabled: !hasFilter },
        { act: "reapply", label: "Reapply Filter", icon: '<svg width="14" height="14" viewBox="0 0 14 14"><path d="M7 1a6 6 0 11-6 6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M1 1v4h4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>', disabled: !hasFilter },
        { sep: true },
        { act: "color", label: "Filter by Color", icon: '<svg width="14" height="14" viewBox="0 0 14 14"><rect x="1" y="1" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="3" width="8" height="8" rx="1" fill="#f87171"/></svg>' },
        { act: "text", label: "Text Filters", icon: '<svg width="14" height="14" viewBox="0 0 14 14"><text x="2" y="10" font-size="9" fill="currentColor">T</text><path d="M8 2l3 4H5l3-4z" fill="currentColor"/></svg>' },
    ];
    const html = items.map(function(it) {
        if (it.sep) return '<div class="filter-menu-sep"></div>';
        var disabled = it.disabled ? ' style="opacity:.4;pointer-events:none;"' : '';
        return '<div class="filter-menu-item" data-filter-act="' + it.act + '"' + disabled + '>' + it.icon + '<span>' + it.label + '</span></div>';
    }).join("");
    const r = anchorEl.getBoundingClientRect();
    const el = openPopup(html, r.left, r.bottom + 4);
    el.classList.add("filter-menu");
    el.querySelectorAll("[data-filter-act]").forEach(function(item) {
        item.onclick = function() {
            if (this.style.pointerEvents === "none") return;
            const act = item.dataset.filterAct;
            closePopup();
            if (act === "toggle") {
                $("btnFilter").click();
            } else if (act === "clear") {
                pushHistory("Clear filter");
                s.filters = {};
                markDirty();
                render();
                notify.toast("ok", "Đã xóa lọc", null, { id: "sheet-filter", duration: 2000 });
            } else if (act === "reapply") {
                markDirty();
                render();
                notify.toast("ok", "Đã áp dụng lại lọc", null, { id: "sheet-filter", duration: 2000 });
            } else if (act === "color") {
                notify.toast("info", "Filter by Color", "Chọn màu ô để lọc", { id: "sheet-filter", duration: 2000 });
            } else if (act === "text") {
                openFilterDropdown(state.selection.focus.c, window.innerWidth / 2 - 130, 200);
            }
        };
    });
}
function findUsedRangeCells(s) {
    let r1 = Infinity, r2 = -1, c1 = Infinity, c2 = -1;
    for (const addr of Object.keys(s.cells || {})) {
        const v = s.cells[addr];
        if (v === "" || v == null) continue;
        try {
            const p = parseAddr(addr);
            if (p.row < r1) r1 = p.row;
            if (p.row > r2) r2 = p.row;
            if (p.col < c1) c1 = p.col;
            if (p.col > c2) c2 = p.col;
        } catch {}
    }
    if (r2 < 0) return null;
    return { r1, r2, c1, c2 };
}
function sortByLevels(levels, wholeSheet = true) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const startRow = s.hasHeader ? 1 : 0;
    if (s.rows - startRow < 2) {
        notify.toast("warn", "Không đủ dữ liệu để sort", null, { id: "sheet-sort" });
        return;
    }
    const sel = getSelectionRange();
    let firstRow, lastRow, colStart, colEnd;
    if (wholeSheet) { firstRow = startRow; lastRow = s.rows - 1; colStart = 0; colEnd = s.cols - 1; }
    else { firstRow = Math.max(startRow, sel.r1); lastRow = sel.r2; colStart = sel.c1; colEnd = sel.c2; }
    const lv = levels.filter(l => l.col >= colStart && l.col <= colEnd);
    if (!lv.length) {
        notify.toast("warn", "Cấp sort nằm ngoài vùng sắp xếp", null, { id: "sheet-sort" });
        return;
    }
    pushHistory(`Sort ${lv.length} cấp (${lv.map(l => numToCol(l.col) + (l.dir === "asc" ? "↑" : "↓")).join(", ")})`);
    const rows = [];
    for (let r = firstRow; r <= lastRow; r++) {
        const cells = [];
        for (let c = colStart; c <= colEnd; c++) cells.push(getCellAt(s.cells, r, c));
        rows.push({ cells, orig: r });
    }
    rows.sort((a, b) => {
        for (const { col, dir } of lv) {
            const k = compareValues(a.cells[col - colStart], b.cells[col - colStart]);
            if (k !== 0) return dir === "asc" ? k : -k;
        }
        return 0;
    });
    for (let i = 0; i < rows.length; i++) {
        const r = firstRow + i;
        for (let c = colStart; c <= colEnd; c++) setCellAt(s.cells, r, c, rows[i].cells[c - colStart]);
    }
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", `Sort ${lv.length} cấp xong`, `${rows.length} hàng`, { id: "sheet-sort", duration: 2500 });
}
function sortColumn(col, dir, wholeSheet = true) {
    // Wrapper tương thích ngược (header menu + filter dropdown vẫn gọi hàm này)
    sortByLevels([{ col, dir }], wholeSheet);
}
function compareValues(a, b) {
    const aE = (a == null || a === "");
    const bE = (b == null || b === "");
    if (aE && bE) return 0;
    if (aE) return 1;
    if (bE) return -1;
    const aN = typeof a === "number" ? a : Number(a);
    const bN = typeof b === "number" ? b : Number(b);
    const aNum = Number.isFinite(aN) && String(a).trim() !== "";
    const bNum = Number.isFinite(bN) && String(b).trim() !== "";
    if (aNum && bNum) return aN - bN;
    if (aNum && !bNum) return -1;
    if (!aNum && bNum) return 1;
    return String(a).localeCompare(String(b), "vi");
}
$("btnFilter").onclick = () => {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (hasActiveFilter(s)) {
        // Excel: bấm Filter khi đang lọc → xóa mọi điều kiện
        pushHistory("Xóa tất cả lọc");
        s.filters = {};
        markDirty();
        render();
        notify.toast("ok", "Đã xóa tất cả lọc", null, { id: "sheet-filter-all", duration: 2000 });
    } else {
        // Excel Ctrl+Shift+L: bật/tắt mũi tên AutoFilter trên header
        pushHistory(s.autoFilter ? "Tắt AutoFilter" : "Bật AutoFilter");
        s.autoFilter = !s.autoFilter;
        if (!s.autoFilter) s.filters = {};
        markDirty();
        render();
        notify.toast("info", s.autoFilter ? "Đã bật AutoFilter" : "Đã tắt AutoFilter",
            s.autoFilter ? "Bấm ▼ trên header cột để lọc/sắp xếp" : null,
            { id: "sheet-filter-all", duration: 2500 });
    }
};
// Split button: dropdown arrow → filter menu
const filterArrow = $("btnFilterDropdown");
if (filterArrow) {
    filterArrow.onclick = (e) => {
        e.stopPropagation();
        openFilterDropdownMenu(filterArrow);
    };
}





// ============================================================
// EXPORTS
// ============================================================
export {
  _filterClose,
  openFilterDropdown,
  closeFilterDropdown,
  sortArrow,
  colLabel,
  sortLevelRow,
  openSortDialog,
  bindSortLevelRows,
  collectSortLevels,
  quickSort,
  openSortDropdown,
  openFilterDropdownMenu,
  findUsedRangeCells,
  sortByLevels,
  sortColumn,
  compareValues,
  filterArrow
};
