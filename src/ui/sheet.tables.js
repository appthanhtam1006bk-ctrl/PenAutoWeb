// ============================================================
// PenAutoWeb — Sheet IDE: Excel Tables (v3.106.0 · P11)
// Create Table (Ctrl+T) + tab ngữ cảnh "Bảng" + Total Row +
// banded rows/cols + auto-expand + Convert to Range + Delete.
// Chỉ phụ thuộc core/table + module lá; KHÔNG import sheet.styles.js
// (styles/insert gọi ngược module này — một chiều, không vòng lặp).
// ============================================================

import { getActiveSheet } from "../core/table/workbook.js";
import { makeAddr, parseRange } from "../core/table/addr.js";
import { getCellAt, setCellAt } from "../core/table/sparse.js";
import {
    TABLE_STYLES, tableStyle, tableParts, findTableAt,
    createTable, removeTable, renameTable, resizeTable,
    isValidTableName, nextTableName, syncTableColumnNames,
    shiftTablesForSheet, bakeTableFormats, tableAutoFilterRange,
    expandStructuredRefs
} from "../core/table/tables.js";
import { $, state, esc, invalidateFormulaCache } from "./sheet.core.js";
import { getSelectionRange, render } from "./sheet.render.js";
import { pushHistory, markDirty } from "./sheet.history.js";
import { H } from "./sheet.hooks.js";
import { showContextualTab, hideContextualTab } from "./sheet.contextual.js";
import { blockIfProtected } from "./sheet.protect.js";
import { SICON } from "./sheet.icons.js";
import { notify } from "../shared/notify.js";

// Mã hàm SUBTOTAL cho hàng Total (101+ bỏ qua hàng ẩn — engine chưa thấy hàng ẩn).
const TOTAL_FN_CODE = {
    average: 1, countNums: 2, count: 3, max: 4, min: 5,
    product: 6, stdDev: 7, sum: 9, var: 10
};

function activeTable() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return null;
    const { focus } = state.selection;
    const t = findTableAt(s, focus.r, focus.c);
    return t ? { s, t } : null;
}

// ============================================================
// Render decor — chèn TRƯỚC formatStyle để định dạng tay luôn thắng
// ============================================================
function tableDecorFor(s, r, c) {
    if (!s || !Array.isArray(s.tables) || !s.tables.length) return "";
    const t = findTableAt(s, r, c);
    if (!t) return "";
    const st = tableStyle(t.style);
    const p = tableParts(t);
    const css = [];
    if (p.header && r === p.header.r1) {
        css.push("background:" + st.head.bg, "color:" + st.head.color);
        if (st.head.bold) css.push("font-weight:700");
    } else if (p.totals && r === p.totals.r1) {
        css.push("font-weight:700");
        if (st.first) css.push("background:" + st.first);
    } else if (t.showFirstColumn && c === p.all.c1 && st.first) {
        css.push("background:" + st.first, "font-weight:700");
    } else if (t.showLastColumn && c === p.all.c2 && st.last) {
        css.push("background:" + st.last, "font-weight:700");
    } else {
        const bandRow = t.showRowStripes && (r - p.body.r1) % 2 === 1;
        const bandCol = t.showColumnStripes && (c - p.all.c1) % 2 === 1;
        if ((bandRow || bandCol) && st.band !== "#ffffff") css.push("background:" + st.band);
    }
    return css.length ? css.join(";") + ";" : "";
}

// ============================================================
// AutoFilter dùng chung với sheet (giới hạn: nhiều bảng chung một vùng lọc)
// ============================================================
function attachAutoFilter(s, t) {
    if (t.showFilterButton === false || !t.headerRowCount) return;
    if (s.autoFilter) return;
    s.autoFilter = true;
    s.filterRange = tableAutoFilterRange(t);
    s.filters = {};
}

function detachAutoFilter(s, t) {
    if (!s.autoFilter || !s.filterRange) return;
    const want = tableAutoFilterRange(t);
    const fr = s.filterRange;
    if (fr.r1 === want.r1 && fr.r2 === want.r2 && fr.c1 === want.c1 && fr.c2 === want.c2) {
        s.autoFilter = false;
        s.filterRange = null;
        s.filters = {};
    }
}

/** Resize bảng + kéo vùng AutoFilter đi theo nếu nó thuộc bảng này. */
function resizeAndSyncFilter(s, t, newRef) {
    const oldAf = tableAutoFilterRange(t);
    const fr = s.autoFilter && s.filterRange ? { ...s.filterRange } : null;
    resizeTable(state.workbook, s.name, t.id, newRef);
    if (fr && fr.r1 === oldAf.r1 && fr.r2 === oldAf.r2 && fr.c1 === oldAf.c1 && fr.c2 === oldAf.c2) {
        s.filterRange = tableAutoFilterRange(t);
    }
}

// ============================================================
// Hàng Total
// ============================================================
function escapeColumnName(name) {
    return String(name).replace(/[[\]#@']/g, "'$&");
}

function writeTotalsFormulas(s, t) {
    const p = tableParts(t);
    if (!p.totals) return;
    for (let i = 0; i < t.columns.length; i++) {
        const col = t.columns[i];
        const r = p.totals.r1, c = p.all.c1 + i;
        if (col.fn && TOTAL_FN_CODE[col.fn]) {
            setCellAt(s.cells, r, c, "=SUBTOTAL(" + TOTAL_FN_CODE[col.fn] + "," + t.name + "[" + escapeColumnName(col.name) + "])");
        } else {
            const cur = getCellAt(s.cells, r, c);
            if (typeof cur === "string" && cur.startsWith("=")) setCellAt(s.cells, r, c, "");
        }
    }
}

function setTotals(s, t, on) {
    if (on === !!t.totalsRowCount) return;
    const p = tableParts(t);
    if (on) {
        const r = p.all.r2 + 1;
        for (let c = p.all.c1; c <= p.all.c2; c++) {
            const v = getCellAt(s.cells, r, c);
            if (v != null && v !== "") {
                notify.toast("warn", "Không bật được hàng Total", "Hàng ngay dưới bảng đang có dữ liệu",
                    { id: "sheet-table", duration: 2800 });
                return;
            }
        }
        pushHistory("Bật hàng Total");
        if (s.rows <= r) s.rows = r + 1;
        resizeAndSyncFilter(s, t, makeAddr(p.all.r1, p.all.c1) + ":" + makeAddr(r, p.all.c2));
        t.totalsRowCount = 1;
        setCellAt(s.cells, r, p.all.c1, "Total");
        let lastNum = -1;
        for (let c = p.all.c2; c >= p.all.c1; c--) {
            for (let rr = p.body.r1; rr <= p.body.r2; rr++) {
                const v = getCellAt(s.cells, rr, c);
                if (typeof v === "number" || (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)))) {
                    lastNum = c;
                    break;
                }
            }
            if (lastNum >= 0) break;
        }
        if (lastNum >= 0) t.columns[lastNum - p.all.c1].fn = "sum";
        writeTotalsFormulas(s, t);
    } else {
        pushHistory("Tắt hàng Total");
        for (let c = p.all.c1; c <= p.all.c2; c++) setCellAt(s.cells, p.all.r2, c, "");
        t.totalsRowCount = 0;
        for (const col of t.columns) col.fn = null;
        resizeAndSyncFilter(s, t, makeAddr(p.all.r1, p.all.c1) + ":" + makeAddr(p.all.r2 - 1, p.all.c2));
    }
    invalidateFormulaCache();
    markDirty();
    render();
}

// ============================================================
// Sau khi sửa ô: đồng bộ tên cột header + tự nở bảng (Excel auto-expand)
// ============================================================
function tableAfterEdit(s, r, c, value) {
    if (!s || s.isDoc || !Array.isArray(s.tables) || !s.tables.length) return;
    for (const t of s.tables) {
        const p = tableParts(t);
        if (p.header && r === p.header.r1 && c >= p.all.c1 && c <= p.all.c2) {
            syncTableColumnNames(s, t);
            continue;
        }
        if (value === "" || value == null) continue;
        const below = !p.totals && r === p.all.r2 + 1 && c >= p.all.c1 && c <= p.all.c2;
        const right = c === p.all.c2 + 1 && r >= p.all.r1 && r <= p.all.r2;
        if (!below && !right) continue;
        try {
            if (below) {
                if (s.rows <= r) s.rows = r + 1;
                resizeAndSyncFilter(s, t, makeAddr(p.all.r1, p.all.c1) + ":" + makeAddr(r, p.all.c2));
            } else {
                if (s.cols <= c) s.cols = c + 1;
                resizeAndSyncFilter(s, t, makeAddr(p.all.r1, p.all.c1) + ":" + makeAddr(p.all.r2, c));
            }
        } catch { /* chồng lấn bảng khác → không nở */ }
    }
}

// ============================================================
// Tab ngữ cảnh "Bảng" + panel
// ============================================================
function refreshTablePanel(t) {
    const nameIn = $("tblNameInput");
    if (nameIn && document.activeElement !== nameIn) nameIn.value = t.name;
    const setChk = (id, v) => { const el = $(id); if (el) el.checked = !!v; };
    setChk("tblOptHeader", t.headerRowCount);
    setChk("tblOptTotals", t.totalsRowCount);
    setChk("tblOptBandRows", t.showRowStripes !== false);
    setChk("tblOptFirstCol", t.showFirstColumn);
    setChk("tblOptLastCol", t.showLastColumn);
    setChk("tblOptFilter", t.showFilterButton !== false);
    const fnSel = $("tblTotalFn");
    if (fnSel && document.activeElement !== fnSel) {
        const p = tableParts(t);
        const { focus } = state.selection;
        const inTotals = !!(p.totals && focus.r === p.totals.r1 && focus.c >= p.all.c1 && focus.c <= p.all.c2);
        fnSel.disabled = !inTotals;
        fnSel.value = inTotals ? (t.columns[focus.c - p.all.c1]?.fn || "") : "";
    }
}

function syncTableTools(s) {
    const tab = document.querySelector('.ribbon-tab[data-ribbon-tab="tabletools"]');
    // Chart/Ảnh đang chọn → nhường tab ngữ cảnh (Excel chỉ hiện một tab ctx).
    const t = !state.selectedChartId && !state.selectedPictureId && s && !s.isDoc
        ? findTableAt(s, state.selection.focus.r, state.selection.focus.c)
        : null;
    if (!t) {
        if (tab && !tab.hidden) hideContextualTab("tabletools");
        return;
    }
    if (tab && tab.hidden) showContextualTab("tabletools");
    refreshTablePanel(t);
}

// ============================================================
// Dialog Tạo bảng (Ctrl+T · Insert ▸ Bảng · Format as Table)
// ============================================================
function guessHasHeader(s, r) {
    if (r.r2 === r.r1) return false;
    for (let c = r.c1; c <= r.c2; c++) {
        const v = getCellAt(s.cells, r.r1, c);
        if (typeof v === "string" && v.trim() !== "" && !Number.isFinite(Number(v))) return true;
    }
    return false;
}

export function openCreateTableDialog(rangeText, styleId) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (document.querySelector(".tbl-dlg")) return;
    if (blockIfProtected("Tạo bảng")) return;
    const sel = getSelectionRange();
    const defRange = rangeText || makeAddr(sel.r1, sel.c1) + ":" + makeAddr(sel.r2, sel.c2);
    let hasHeader = true;
    try { hasHeader = guessHasHeader(s, parseRange(defRange)); } catch { /* vùng lỗi → mặc định */ }

    const dlg = document.createElement("div");
    dlg.className = "dialog tbl-dlg";
    dlg.innerHTML = `<div class="dialog-card">
        <div class="dialog-title">${SICON.grid} Tạo bảng</div>
        <div class="dialog-row"><label>Vùng dữ liệu</label>
            <input type="text" id="tblRange" value="${esc(defRange)}" spellcheck="false" autocomplete="off"></div>
        <label class="fr-check"><input type="checkbox" id="tblHasHeader"${hasHeader ? " checked" : ""}> Bảng có hàng header</label>
        <div class="dialog-note" id="tblNote">Tên: ${esc(nextTableName(state.workbook))} · kiểu ${esc(tableStyle(styleId).label)}</div>
        <div class="dialog-actions">
            <button type="button" class="tb-btn" id="tblCancel">Hủy</button>
            <button type="button" class="tb-btn primary" id="tblOk">Tạo bảng</button>
        </div>
    </div>`;
    document.body.appendChild(dlg);
    const rangeIn = /** @type {HTMLInputElement} */ (dlg.querySelector("#tblRange"));
    const hdrChk = dlg.querySelector("#tblHasHeader");
    const note = dlg.querySelector("#tblNote");
    const setNote = (msg, kind) => { note.textContent = msg; note.className = "dialog-note" + (kind ? " " + kind : ""); };
    const close = () => { dlg.remove(); };
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
    dlg.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
        if (e.key === "Enter" && e.target === rangeIn) { e.preventDefault(); tryCreate(); }
    });
    dlg.querySelector("#tblCancel").addEventListener("click", close);

    function tryCreate() {
        const txt = rangeIn.value.trim();
        let r;
        try { r = parseRange(txt); } catch { setNote("Vùng không hợp lệ (ví dụ A1:C10)", "err"); return; }
        const header = hdrChk.checked ? 1 : 0;
        if (r.r2 - r.r1 + 1 < header + 1) { setNote("Bảng cần ít nhất một hàng dữ liệu", "err"); return; }
        for (const t of s.tables || []) {
            const o = parseRange(t.ref);
            if (r.r1 <= o.r2 && r.r2 >= o.r1 && r.c1 <= o.c2 && r.c2 >= o.c1) {
                setNote("Vùng chồng lấn bảng khác: " + t.name, "err");
                return;
            }
        }
        pushHistory("Tạo bảng");
        const t = createTable(state.workbook, s.name, {
            ref: makeAddr(r.r1, r.c1) + ":" + makeAddr(r.r2, r.c2),
            hasHeader: hdrChk.checked,
            style: styleId || "TableStyleMedium2"
        });
        attachAutoFilter(s, t);
        state.selection.anchor = { r: r.r1, c: r.c1 };
        state.selection.focus = { r: r.r1, c: r.c1 };
        invalidateFormulaCache();
        markDirty();
        close();
        render();
        notify.toast("ok", "Đã tạo bảng " + t.name,
            `${r.r2 - r.r1 + 1}×${r.c2 - r.c1 + 1} · công thức: =SUM(${t.name}[...])`,
            { id: "sheet-table", duration: 2800 });
    }
    dlg.querySelector("#tblOk").addEventListener("click", tryCreate);
    rangeIn.focus();
    rangeIn.select();
}

// ============================================================
// Dialog Đổi vùng bảng
// ============================================================
function openResizeDialog(s, t) {
    if (document.querySelector(".tbl-dlg")) return;
    if (blockIfProtected("Đổi vùng bảng")) return;
    const dlg = document.createElement("div");
    dlg.className = "dialog tbl-dlg";
    dlg.innerHTML = `<div class="dialog-card">
        <div class="dialog-title">${SICON.grid} Đổi vùng bảng ${esc(t.name)}</div>
        <div class="dialog-row"><label>Vùng mới</label>
            <input type="text" id="tblResizeRange" value="${esc(t.ref)}" spellcheck="false" autocomplete="off"></div>
        <div class="dialog-note" id="tblResizeNote">Giữ nguyên hàng header/Total hiện tại.</div>
        <div class="dialog-actions">
            <button type="button" class="tb-btn" id="tblResizeCancel">Hủy</button>
            <button type="button" class="tb-btn primary" id="tblResizeOk">Đổi vùng</button>
        </div>
    </div>`;
    document.body.appendChild(dlg);
    const rangeIn = /** @type {HTMLInputElement} */ (dlg.querySelector("#tblResizeRange"));
    const note = dlg.querySelector("#tblResizeNote");
    const close = () => { dlg.remove(); };
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
    dlg.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
        if (e.key === "Enter" && e.target === rangeIn) { e.preventDefault(); tryResize(); }
    });
    dlg.querySelector("#tblResizeCancel").addEventListener("click", close);
    function tryResize() {
        const txt = rangeIn.value.trim();
        let r;
        try { r = parseRange(txt); } catch { note.textContent = "Vùng không hợp lệ"; note.className = "dialog-note err"; return; }
        pushHistory("Đổi vùng bảng");
        try {
            resizeAndSyncFilter(s, t, makeAddr(r.r1, r.c1) + ":" + makeAddr(r.r2, r.c2));
        } catch (err) {
            note.textContent = String(err.message || err);
            note.className = "dialog-note err";
            return;
        }
        if (t.headerRowCount) syncTableColumnNames(s, t);
        invalidateFormulaCache();
        markDirty();
        close();
        render();
        notify.toast("ok", "Đã đổi vùng bảng", t.ref, { id: "sheet-table", duration: 2200 });
    }
    dlg.querySelector("#tblResizeOk").addEventListener("click", tryResize);
    rangeIn.focus();
    rangeIn.select();
}

// ============================================================
// Convert to Range / Delete Table
// ============================================================
function convertToRange(s, t) {
    if (blockIfProtected("Chuyển bảng thành vùng")) return;
    pushHistory("Chuyển bảng thành vùng");
    // Excel: tham chiếu có cấu trúc của bảng này → vùng A1 trước khi gỡ bảng.
    for (const sh of state.workbook.sheets || []) {
        for (const [addr, v] of Object.entries(sh.cells || {})) {
            if (typeof v !== "string" || !v.startsWith("=")) continue;
            const nv = "=" + expandStructuredRefs(v.slice(1), state.workbook, sh.name, addr, t);
            if (nv !== v) sh.cells[addr] = nv;
        }
    }
    bakeTableFormats(s, t);
    detachAutoFilter(s, t);
    removeTable(state.workbook, s.name, t.id);
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", "Đã chuyển thành vùng thường", "Giữ định dạng · công thức đổi về A1",
        { id: "sheet-table", duration: 2600 });
}

function deleteTable(s, t) {
    if (blockIfProtected("Xóa bảng")) return;
    pushHistory("Xóa bảng " + t.name);
    const p = tableParts(t);
    for (let r = p.all.r1; r <= p.all.r2; r++) {
        for (let c = p.all.c1; c <= p.all.c2; c++) setCellAt(s.cells, r, c, "");
    }
    detachAutoFilter(s, t);
    removeTable(state.workbook, s.name, t.id);
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", "Đã xóa bảng " + t.name, "Kể cả dữ liệu trong vùng bảng",
        { id: "sheet-table", duration: 2400 });
}

// ============================================================
// Popup kiểu bảng (tự chứa — không mượn openPop của sheet.styles.js)
// ============================================================
let _stylePopOutside = null;
function closeTableStylePop() {
    const old = $("tblStylePop");
    if (old) old.remove();
    if (_stylePopOutside) {
        document.removeEventListener("mousedown", _stylePopOutside);
        _stylePopOutside = null;
    }
}

function openTableStylePop(anchor) {
    const at = activeTable();
    if (!at) return;
    closeTableStylePop();
    const el = document.createElement("div");
    el.className = "style-pop";
    el.id = "tblStylePop";
    el.innerHTML = '<div class="style-pop-title">Kiểu bảng</div>' +
        '<div class="style-grid style-grid-table">' +
        TABLE_STYLES.map((st) =>
            '<button type="button" class="style-item' + (st.id === at.t.style ? " active" : "") + '" data-tstyle="' + st.id + '">' +
            '<span class="style-prev-table">' +
            '<i style="background:' + st.head.bg + '"></i>' +
            '<i style="background:' + st.band + '"></i>' +
            '<i style="background:' + st.band + '"></i>' +
            "</span>" +
            '<span class="style-name">' + st.label + "</span></button>"
        ).join("") + "</div>";
    document.body.appendChild(el);
    const r = anchor.getBoundingClientRect();
    el.style.left = Math.max(4, Math.min(r.left, window.innerWidth - el.offsetWidth - 8)) + "px";
    el.style.top = Math.max(4, Math.min(r.bottom + 4, window.innerHeight - el.offsetHeight - 8)) + "px";
    el.addEventListener("click", (e) => {
        const b = e.target.closest && e.target.closest("[data-tstyle]");
        if (!b) return;
        if (blockIfProtected("Đổi kiểu bảng")) { closeTableStylePop(); return; }
        pushHistory("Đổi kiểu bảng");
        at.t.style = b.dataset.tstyle;
        markDirty();
        render();
        closeTableStylePop();
    });
    _stylePopOutside = (e) => {
        const pop = $("tblStylePop");
        if (pop && pop.contains && pop.contains(e.target)) return;
        if (anchor.contains && anchor.contains(e.target)) return;
        closeTableStylePop();
    };
    setTimeout(() => {
        if (_stylePopOutside) document.addEventListener("mousedown", _stylePopOutside);
    }, 0);
}

// ============================================================
// Wiring — panel Table Tools
// ============================================================
const nameIn = $("tblNameInput");
if (nameIn) {
    nameIn.addEventListener("change", () => {
        const at = activeTable();
        if (!at) return;
        const nm = nameIn.value.trim();
        if (nm === at.t.name) return;
        if (!isValidTableName(nm, state.workbook, at.t.id)) {
            nameIn.value = at.t.name;
            notify.toast("warn", "Tên bảng không hợp lệ", "Không khoảng trắng, không giống địa chỉ ô, không trùng",
                { id: "sheet-table", duration: 2800 });
            return;
        }
        if (blockIfProtected("Đổi tên bảng")) { nameIn.value = at.t.name; return; }
        pushHistory("Đổi tên bảng");
        renameTable(state.workbook, at.s.name, at.t.id, nm);
        invalidateFormulaCache();
        markDirty();
        render();
        notify.toast("ok", "Đã đổi tên bảng", nm + " · công thức đã cập nhật",
            { id: "sheet-table", duration: 2200 });
    });
    nameIn.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); nameIn.blur(); }
        if (e.key === "Escape") { e.preventDefault(); const at = activeTable(); nameIn.value = at ? at.t.name : ""; nameIn.blur(); }
    });
}

function bindTableCheck(id, apply) {
    const el = $(id);
    if (!el) return;
    el.addEventListener("change", () => {
        const at = activeTable();
        if (!at) { syncTableTools(getActiveSheet(state.workbook)); return; }
        if (blockIfProtected("Đổi tùy chọn bảng")) { refreshTablePanel(at.t); return; }
        apply(at.s, at.t, el.checked);
    });
}

bindTableCheck("tblOptHeader", (s, t, on) => {
    pushHistory(on ? "Hiện hàng header" : "Ẩn hàng header");
    t.headerRowCount = on ? 1 : 0;
    if (on) { syncTableColumnNames(s, t); attachAutoFilter(s, t); }
    else detachAutoFilter(s, t);
    invalidateFormulaCache();
    markDirty();
    render();
});
bindTableCheck("tblOptTotals", (s, t, on) => {
    setTotals(s, t, on);
    const el = $("tblOptTotals");
    if (el) el.checked = !!t.totalsRowCount;
});
bindTableCheck("tblOptBandRows", (s, t, on) => {
    pushHistory("Banded Rows");
    t.showRowStripes = on;
    markDirty();
    render();
});
bindTableCheck("tblOptFirstCol", (s, t, on) => {
    pushHistory("Cột đầu nổi bật");
    t.showFirstColumn = on;
    markDirty();
    render();
});
bindTableCheck("tblOptLastCol", (s, t, on) => {
    pushHistory("Cột cuối nổi bật");
    t.showLastColumn = on;
    markDirty();
    render();
});
bindTableCheck("tblOptFilter", (s, t, on) => {
    pushHistory(on ? "Hiện nút lọc" : "Ẩn nút lọc");
    t.showFilterButton = on;
    if (on) attachAutoFilter(s, t);
    else detachAutoFilter(s, t);
    markDirty();
    render();
});

const totalFnSel = $("tblTotalFn");
if (totalFnSel) {
    totalFnSel.addEventListener("change", () => {
        const at = activeTable();
        if (!at) return;
        const p = tableParts(at.t);
        const { focus } = state.selection;
        if (!p.totals || focus.r !== p.totals.r1 || focus.c < p.all.c1 || focus.c > p.all.c2) return;
        if (blockIfProtected("Đổi hàm Total")) { refreshTablePanel(at.t); return; }
        pushHistory("Đổi hàm Total");
        at.t.columns[focus.c - p.all.c1].fn = totalFnSel.value || null;
        writeTotalsFormulas(at.s, at.t);
        invalidateFormulaCache();
        markDirty();
        render();
    });
}

const btnTblStyles = $("btnTblStyles");
if (btnTblStyles) btnTblStyles.addEventListener("click", () => openTableStylePop(btnTblStyles));
const btnTblResize = $("btnTblResize");
if (btnTblResize) btnTblResize.addEventListener("click", () => {
    const at = activeTable();
    if (at) openResizeDialog(at.s, at.t);
});
const btnTblConvert = $("btnTblConvert");
if (btnTblConvert) btnTblConvert.addEventListener("click", () => {
    const at = activeTable();
    if (at) convertToRange(at.s, at.t);
});
const btnTblDelete = $("btnTblDelete");
if (btnTblDelete) btnTblDelete.addEventListener("click", () => {
    const at = activeTable();
    if (at) deleteTable(at.s, at.t);
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeTableStylePop();
});

// ============================================================
// H hooks — render/edit/layout gọi ngược (không circular)
// ============================================================
H.syncTableTools = syncTableTools;
H.tableDecorFor = tableDecorFor;
H.tableAfterEdit = tableAfterEdit;
H.shiftTables = shiftTablesForSheet;
H.openCreateTable = openCreateTableDialog;