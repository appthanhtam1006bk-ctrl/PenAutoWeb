// ============================================================
// PenAutoWeb — Sheet IDE: Review ▸ Workbook Statistics (v3.95.0)
// ============================================================

import { workbookStats } from "../core/table/stats.js";
import { $, state } from "./sheet.core.js";

function row(label, value) {
    return `<div class="stats-row"><span>${label}</span><b>${value}</b></div>`;
}

function closeDialog(dlg) {
    dlg.remove();
}

/** Mở dialog thống kê workbook (dữ liệu tính tại thời điểm mở). */
export function openWorkbookStats() {
    const st = workbookStats(state.workbook);
    const dlg = document.createElement("div");
    dlg.className = "dialog";
    dlg.innerHTML = `
        <div class="dialog-card" style="min-width:360px;max-width:420px;">
            <div class="dialog-title">Thống kê workbook</div>
            <div class="stats-grid">
                ${row("Trang tính đang dùng", st.activeSheet || "—")}
                ${row("Số trang tính", st.sheets)}
                ${row("Trang tính ẩn", st.hiddenSheets)}
                ${row("Ô có dữ liệu", st.dataCells)}
                ${row("Công thức", st.formulas)}
                ${row("Giá trị số", st.numeric)}
                ${row("Chú thích", st.comments)}
                ${row("Liên kết", st.links)}
                ${row("Biểu đồ", st.charts)}
                ${row("Ảnh", st.pictures)}
                ${row("Vùng gộp", st.merged)}
                ${row("Tên vùng", st.namedRanges)}
            </div>
            <div class="dialog-actions">
                <button type="button" class="tb-btn primary" id="statsClose">Đóng</button>
            </div>
        </div>`;
    document.body.appendChild(dlg);
    dlg.querySelector("#statsClose")?.addEventListener("click", () => closeDialog(dlg));
    dlg.addEventListener("click", (e) => {
        if (e.target === dlg) closeDialog(dlg);
    });
    dlg.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            closeDialog(dlg);
        }
    });
    dlg.querySelector("#statsClose")?.focus();
}

$("btnWorkbookStats")?.addEventListener("click", openWorkbookStats);
