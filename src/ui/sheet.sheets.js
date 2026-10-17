// ============================================================
// PenAutoWeb — Sheet IDE: quản lý sheet (v3.71.0 · P5b)
// Ẩn/hiện sheet · Di chuyển hoặc sao chép sheet.
// ============================================================

import {
  $,
  invalidateFormulaCache,
  state
} from "./sheet.core.js";
import {
  copySheet,
  findSheet,
  getDataSheets,
  getVisibleSheets,
  moveSheet,
  setSheetHidden
} from "../core/table/workbook.js";
import { registerMenu } from "./sheet.commands.js";
import { groupSize } from "./sheet.groups.js";
import { markDirty, pushHistory } from "./sheet.history.js";
import { render } from "./sheet.render.js";
import { notify } from "../shared/notify.js";

let mcName = "";

function refresh() {
    invalidateFormulaCache();
    render();
}

/** Ẩn sheet (mặc định sheet đang mở). */
export function hideSheet(name) {
    const wb = state.workbook;
    const target = name || wb.activeSheet;
    const s = findSheet(wb, target);
    if (!s) return;
    try {
        pushHistory(`Ẩn sheet ${target}`);
        setSheetHidden(wb, target, true);
        refresh();
        notify.toast("ok", "Đã ẩn sheet", target, { id: "sheet-hide", duration: 2200 });
    } catch (err) {
        notify.toast("warn", "Không thể ẩn sheet", err.message, { id: "sheet-hide" });
    }
}

/** Mở dialog hiện sheet đang ẩn. */
export function openUnhideDialog() {
    const wb = state.workbook;
    const hidden = wb.sheets.filter((s) => s.hidden && !s.isDoc);
    const list = $("unhideList");
    const apply = $("unhideApply");
    const dlg = $("unhideDialog");
    if (!list || !dlg) return;
    list.innerHTML = hidden
        .map((s) => '<option value="' + s.name + '">' + s.name + "</option>")
        .join("");
    if (apply) apply.disabled = hidden.length === 0;
    dlg.hidden = false;
}

function closeUnhide() {
    const dlg = $("unhideDialog");
    if (dlg) dlg.hidden = true;
}

function unhideSelected() {
    const list = $("unhideList");
    if (!list) return;
    const name = list.value;
    if (!name) return;
    pushHistory(`Hiện sheet ${name}`);
    setSheetHidden(state.workbook, name, false);
    closeUnhide();
    refresh();
    notify.toast("ok", "Đã hiện sheet", name, { id: "sheet-unhide", duration: 2200 });
}

/** Mở dialog di chuyển/sao chép sheet. */
export function openMoveCopyDialog(name) {
    const wb = state.workbook;
    mcName = name || wb.activeSheet;
    if (!findSheet(wb, mcName)) return;
    const sel = $("mcBefore");
    const note = $("mcNote");
    const dlg = $("moveCopyDialog");
    if (!sel || !dlg) return;
    const visible = getVisibleSheets(wb).filter((s) => s.name !== mcName);
    sel.innerHTML = visible
        .map((s) => '<option value="' + s.name + '">' + s.name + "</option>")
        .join("") + '<option value="__end__">(cuối danh sách)</option>';
    // Mặc định: trước sheet kế tiếp (hoặc cuối).
    const idx = wb.sheets.findIndex((s) => s.name === mcName);
    const next = wb.sheets.slice(idx + 1).find((s) => !s.hidden && s.name !== mcName);
    sel.value = next ? next.name : "__end__";
    const copy = $("mcCopy");
    if (copy) copy.checked = false;
    if (note) note.textContent = "Di chuyển “" + mcName + "” tới trước sheet đã chọn.";
    dlg.hidden = false;
}

function closeMoveCopy() {
    const dlg = $("moveCopyDialog");
    if (dlg) dlg.hidden = true;
}

function applyMoveCopy() {
    const wb = state.workbook;
    const sel = $("mcBefore");
    const copy = $("mcCopy");
    if (!sel) return;
    const before = sel.value === "__end__" || !sel.value ? null : sel.value;
    const doCopy = !!(copy && copy.checked);
    pushHistory((doCopy ? "Sao chép sheet " : "Di chuyển sheet ") + mcName);
    try {
        if (doCopy) {
            const created = copySheet(wb, mcName, before);
            notify.toast("ok", "Đã sao chép sheet", created.name,
                { id: "sheet-copy", duration: 2400 });
        } else {
            moveSheet(wb, mcName, before);
            wb.activeSheet = mcName;
        }
        closeMoveCopy();
        markDirty();
        refresh();
    } catch (err) {
        notify.toast("error", "Thao tác thất bại", err.message, { id: "sheet-movecopy" });
    }
}

// ─── Wiring ──────────────────────────────────────────────────
const unhideCancel = $("unhideCancel");
if (unhideCancel) unhideCancel.addEventListener("click", closeUnhide);
const unhideApply = $("unhideApply");
if (unhideApply) unhideApply.addEventListener("click", unhideSelected);
const unhideDlg = $("unhideDialog");
if (unhideDlg) {
    unhideDlg.addEventListener("click", (e) => { if (e.target === unhideDlg) closeUnhide(); });
}

const mcCancel = $("mcCancel");
if (mcCancel) mcCancel.addEventListener("click", closeMoveCopy);
const mcApply = $("mcApply");
if (mcApply) mcApply.addEventListener("click", applyMoveCopy);
const mcCopy = $("mcCopy");
if (mcCopy) {
    mcCopy.addEventListener("change", () => {
        const note = $("mcNote");
        if (!note) return;
        note.textContent = mcCopy.checked
            ? "Tạo bản sao “" + mcName + "” trước sheet đã chọn."
            : "Di chuyển “" + mcName + "” tới trước sheet đã chọn.";
    });
}
const mcDlg = $("moveCopyDialog");
if (mcDlg) {
    mcDlg.addEventListener("click", (e) => { if (e.target === mcDlg) closeMoveCopy(); });
}

document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const u = $("unhideDialog");
    if (u && !u.hidden) closeUnhide();
    const m = $("moveCopyDialog");
    if (m && !m.hidden) closeMoveCopy();
});

// ============================================================
// CONTEXT MENU REGISTRY — menu chuột phải tab sheet
// ============================================================
const svg = (inner) =>
    '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" ' +
    'stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    inner + "</svg>";

const MI = {
    rename: svg('<path d="M3 12.5l1-3L11 2.5l2.5 2.5L6.5 12z"/><path d="M9.5 4.5l2 2"/>'),
    duplicate: svg('<rect x="6" y="6" width="7" height="7" rx="1"/><path d="M10 6V4a1 1 0 00-1-1H4a1 1 0 00-1 1v5a1 1 0 001 1h2"/>'),
    move: svg('<path d="M3 5h9M9.5 2.5L12 5 9.5 7.5M13 11H4M6.5 8.5L4 11l2.5 2.5"/>'),
    hide: svg('<path d="M2 8c2-3 4-4.5 6-4.5S12 5 14 8c-2 3-4 4.5-6 4.5S4 11 2 8z"/><circle cx="8" cy="8" r="2"/><path d="M3 13L13 3"/>'),
    show: svg('<path d="M2 8c2-3 4-4.5 6-4.5S12 5 14 8c-2 3-4 4.5-6 4.5S4 11 2 8z"/><circle cx="8" cy="8" r="2"/>'),
    palette: svg('<rect x="2" y="2" width="12" height="12" rx="2"/><path d="M2 6h12"/><circle cx="5" cy="9.5" r="1" fill="#c00000"/><circle cx="8" cy="9.5" r="1" fill="#00b050"/><circle cx="11" cy="9.5" r="1" fill="#0070c0"/>'),
    resize: svg('<rect x="2.5" y="2.5" width="11" height="11" rx="1.3"/><path d="M5.5 10.5l5-5M8.5 5.5h2.5v2.5M7.5 10.5H5v-2.5"/>'),
    header: svg('<rect x="2.5" y="2.5" width="11" height="11" rx="1.3"/><path d="M2.5 6.5h11"/><path d="M5 9v3M8 9v3M11 9v3"/>'),
    freeze: svg('<path d="M8 2v12M3 5l10 6M13 5L3 11"/>'),
    clear: svg('<path d="M3 11l5-7 4 3-3.5 4.5H4.5z"/><path d="M2.5 13.5h11"/>'),
    del: svg('<path d="M4 5h8M6.5 5V3.5h3V5M5 5l.6 8h4.8L11 5"/><path d="M7 7.5v3.5M9 7.5v3.5"/>'),
    import: svg('<path d="M8 2v7M5.5 6.5L8 9l2.5-2.5"/><path d="M2 11v2h12v-2"/>'),
    export: svg('<path d="M8 9V2M5.5 4.5L8 2l2.5 2.5"/><path d="M2 11v2h12v-2"/>'),
    print: svg('<rect x="4" y="1.5" width="8" height="4"/><rect x="2" y="5.5" width="12" height="6"/><rect x="4" y="11.5" width="8" height="3"/>'),
    sheet: svg('<rect x="2.5" y="2.5" width="11" height="11" rx="1.3"/><path d="M2.5 6.5h11M2.5 10h11M6 6.5v7M10 6.5v7"/>')
};

const MENU_TAB_COLORS = [
    ["#c00000", "Đỏ"], ["#ff8c00", "Cam"], ["#ffc000", "Vàng"],
    ["#ffff00", "Vàng sáng"], ["#92d050", "Xanh lá nhạt"], ["#00b050", "Xanh lá"],
    ["#00b0f0", "Xanh ngọc"], ["#0070c0", "Xanh dương"],
    ["#7030a0", "Tím"], ["#808080", "Xám"]
];

registerMenu("sheetTab", ({ name }) => {
    const wb = state.workbook;
    const s = findSheet(wb, name);
    if (!s) return [];
    const readonly = !!s.isDoc;
    const canDelete = !readonly && getDataSheets(wb).length > 1;
    const visibleData = getDataSheets(wb).filter((x) => !x.hidden);
    const hiddenCount = wb.sheets.filter((x) => x.hidden).length;
    /** @type {any[]} */
    const colorItems = MENU_TAB_COLORS.map(([hex, label]) => ({
        icon: '<span class="ctx-color-dot" style="background:' + hex + '"></span>',
        label,
        cmd: "tabColor:" + hex
    }));
    colorItems.push({ sep: true }, {
        icon: '<span class="ctx-color-dot none"></span>',
        label: "Không màu",
        cmd: "tabColor:"
    });
    return [
        { icon: MI.rename, label: "Đổi tên…", cmd: "rename", disabled: readonly },
        { icon: MI.duplicate, label: "Nhân bản sheet", cmd: "duplicate", disabled: readonly },
        { icon: MI.move, label: "Di chuyển hoặc sao chép…", cmd: "moveCopy", disabled: readonly },
        { icon: MI.hide, label: "Ẩn", cmd: "hideSheet", disabled: readonly || visibleData.length <= 1 },
        { icon: MI.show, label: "Hiện…", cmd: "unhideSheet", disabled: hiddenCount === 0 },
        { icon: MI.palette, label: "Màu tab", submenu: colorItems, disabled: readonly },
        { sep: true },
        { icon: MI.sheet, label: "Chọn tất cả sheet", cmd: "groupAll" },
        { icon: MI.sheet, label: "Bỏ nhóm sheet", cmd: "ungroup", disabled: groupSize() <= 1 },
        { sep: true },
        { icon: MI.resize, label: "Đổi kích thước…", cmd: "resize", disabled: readonly },
        { icon: MI.header, label: "Header: " + (s.hasHeader ? "Tắt" : "Bật"), cmd: "toggleHeader", disabled: readonly },
        { icon: MI.freeze, label: "Freeze…", cmd: "freeze" },
        { sep: true },
        { icon: MI.clear, label: "Xóa toàn bộ dữ liệu sheet", cmd: "clearSheet", disabled: readonly },
        { sep: true },
        { icon: MI.del, label: "Xóa sheet", cmd: "delSheet", disabled: !canDelete },
        { sep: true },
        { icon: MI.import, label: "Import XLSX vào sheet…", cmd: "importXlsx" },
        { icon: MI.export, label: "Export", submenu: [
            { icon: MI.export, label: "Sheet này (TSV)", cmd: "exportSheet" },
            { icon: MI.export, label: "Sheet này (CSV)", cmd: "exportCSV" },
            { sep: true },
            { icon: MI.sheet, label: "Workbook (XLSX)", cmd: "exportXlsx" },
            { icon: MI.sheet, label: "Workbook (JSON)", cmd: "exportWorkbook" }
        ] },
        { sep: true },
        { icon: MI.print, label: "In sheet này", cmd: "printSheet" }
    ];
});
