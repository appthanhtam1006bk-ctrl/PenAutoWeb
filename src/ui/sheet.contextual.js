// ============================================================
// PenAutoWeb — Sheet IDE: Contextual tabs (v3.102.0)
// ------------------------------------------------------------
// Excel 2021: tab "Biểu đồ" / "Ảnh" chỉ hiện khi có đối tượng nổi
// đang chọn; ẩn tab kia khi chuyển loại; tab ẩn → tự quay về Home.
// Chỉ phụ thuộc sheet.ribbon.js (activateRibbonTab) — không vòng lặp.
// ============================================================

import { activateRibbonTab, activeRibbonTab } from "./sheet.ribbon.js";
import { H } from "./sheet.hooks.js";

const OTHER = {
    charttools: "picturetools",
    picturetools: "charttools"
};

/** Hiện tab contextual (ẩn tab kia) rồi kích hoạt. */
export function showContextualTab(kind) {
    const tab = document.querySelector(`.ribbon-tab[data-ribbon-tab="${kind}"]`);
    if (!tab) return;
    const other = OTHER[kind];
    if (other) {
        const o = document.querySelector(`.ribbon-tab[data-ribbon-tab="${other}"]`);
        if (o) o.hidden = true;
    }
    tab.hidden = false;
    activateRibbonTab(kind);
}

/** Ẩn tab contextual; nếu đang active → quay về Home. */
export function hideContextualTab(kind) {
    const tab = document.querySelector(`.ribbon-tab[data-ribbon-tab="${kind}"]`);
    if (!tab) return;
    tab.hidden = true;
    if (activeRibbonTab() === kind) activateRibbonTab("home");
}

H.showContextualTab = showContextualTab;
H.hideContextualTab = hideContextualTab;
