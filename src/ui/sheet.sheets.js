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
  getVisibleSheets,
  moveSheet,
  setSheetHidden
} from "../core/table/workbook.js";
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
