// ============================================================
// PenAutoWeb — Sheet IDE: bảo vệ sheet (v3.88.0)
// Khóa chỉnh sửa dữ liệu/định dạng (không mật khẩu), kiểu Review.
// ============================================================

import { getActiveSheet } from "../core/table/workbook.js";
import { $, state } from "./sheet.core.js";
import { render } from "./sheet.render.js";
import { markDirty, pushHistory } from "./sheet.history.js";
import { notify } from "../shared/notify.js";

/** Sheet hiện tại có đang bảo vệ không. */
export function isProtected(s = getActiveSheet(state.workbook)) {
    return !!(s && s.protected);
}

/** Chặn thao tác ghi nếu sheet đang bảo vệ; trả true nếu bị chặn. */
export function blockIfProtected(action = "") {
    if (!isProtected()) return false;
    notify.toast("warn", "Sheet đang được bảo vệ", action || "Bỏ bảo vệ ở tab Review để chỉnh sửa",
        { id: "sheet-protect", duration: 2800 });
    return true;
}

export function syncProtectUI() {
    const btn = $("btnProtectSheet");
    if (!btn) return;
    const on = isProtected();
    btn.classList.toggle("active", on);
    btn.title = on ? "Bỏ bảo vệ sheet" : "Bảo vệ sheet (khóa chỉnh sửa)";
}

/** Bật/tắt bảo vệ sheet. */
export function toggleProtect() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (!s.protected) {
        pushHistory("Bảo vệ sheet");
        s.protected = true;
        markDirty();
        render();
        syncProtectUI();
        notify.toast("ok", "Đã bảo vệ sheet", "Chỉnh sửa dữ liệu bị khóa",
            { id: "sheet-protect", duration: 2600 });
        return;
    }
    const ok = typeof confirm === "function"
        ? confirm("Bỏ bảo vệ sheet?\n\nMọi người sẽ có thể chỉnh sửa dữ liệu.")
        : true;
    if (!ok) return;
    pushHistory("Bỏ bảo vệ sheet");
    s.protected = false;
    markDirty();
    render();
    syncProtectUI();
    notify.toast("ok", "Đã bỏ bảo vệ sheet", s.name, { id: "sheet-protect", duration: 2200 });
}

// ─── Wiring ──────────────────────────────────────────────────
const btn = $("btnProtectSheet");
if (btn) btn.addEventListener("click", toggleProtect);
syncProtectUI();
