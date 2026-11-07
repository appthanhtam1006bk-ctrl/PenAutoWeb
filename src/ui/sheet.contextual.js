// ============================================================
// PenAutoWeb — Sheet IDE: Contextual tabs (v3.102.0 · v3.107.0)
// ------------------------------------------------------------
// Excel 2021: tab "Biểu đồ" / "Ảnh" / "Bảng" / "Sparkline" chỉ hiện khi
// đối tượng tương ứng đang chọn; hiện tab này thì ẩn các tab kia; tab ẩn
// → tự quay về Home. Chỉ phụ thuộc sheet.ribbon.js — không vòng lặp.
// ============================================================

import { activateRibbonTab, activeRibbonTab } from "./sheet.ribbon.js";
import { H } from "./sheet.hooks.js";

const CTX_KINDS = ["charttools", "picturetools", "tabletools", "sparkline"];

/** Hiện tab contextual (ẩn các tab kia) rồi kích hoạt. */
export function showContextualTab(kind) {
    const tab = document.querySelector(`.ribbon-tab[data-ribbon-tab="${kind}"]`);
    if (!tab) return;
    for (const other of CTX_KINDS) {
        if (other === kind) continue;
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
