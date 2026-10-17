// ============================================================
// PenAutoWeb — Sheet IDE: nhóm sheet (v3.77.0 · P5c)
// Ctrl/Shift-click trên tab; định dạng áp dụng cho cả nhóm.
// ============================================================

import { state } from "./sheet.core.js";
import { getActiveSheet, getVisibleSheets } from "../core/table/workbook.js";

function visibleNames() {
    return getVisibleSheets(state.workbook)
        .filter((s) => !s.isDoc)
        .map((s) => s.name);
}

/** Tên các sheet trong nhóm (luôn có ít nhất sheet đang mở). */
export function getGroup() {
    const vis = new Set(visibleNames());
    const group = (state.sheetGroup || []).filter((n) => vis.has(n));
    if (!group.length) {
        const active = getActiveSheet(state.workbook);
        return active ? [active.name] : [];
    }
    return group;
}

export function groupSize() {
    return getGroup().length;
}

export function isGrouped(name) {
    const g = getGroup();
    return g.length > 1 && g.includes(name);
}

/** Đặt nhóm (chỉ sheet hiển thị, không trùng, phải có sheet đang mở). */
export function setGroup(names) {
    const vis = visibleNames();
    const uniq = [...new Set((names || []).filter((n) => vis.includes(n)))];
    const active = state.workbook.activeSheet;
    if (active && vis.includes(active) && !uniq.includes(active)) uniq.push(active);
    if (!uniq.length && active) uniq.push(active);
    state.sheetGroup = uniq;
    return uniq;
}

/** Nhóm chỉ gồm sheet đang mở. */
export function clearGroup() {
    setGroup([state.workbook.activeSheet]);
}

/** Ctrl+click: thêm/bớt 1 sheet khỏi nhóm. */
export function toggleGroup(name) {
    const g = getGroup();
    const next = g.includes(name) ? g.filter((n) => n !== name) : [...g, name];
    if (!next.length) next.push(name);
    return setGroup(next);
}

/** Shift+click: chọn dải sheet từ active tới name. */
export function extendGroupTo(name) {
    const vis = visibleNames();
    const a = vis.indexOf(state.workbook.activeSheet);
    const b = vis.indexOf(name);
    if (a < 0 || b < 0) return getGroup();
    const lo = Math.min(a, b), hi = Math.max(a, b);
    return setGroup(vis.slice(lo, hi + 1));
}

/** Chọn tất cả sheet hiển thị. */
export function selectAllSheets() {
    return setGroup(visibleNames());
}

/** Các sheet cần áp dụng định dạng (nhóm hiện tại). */
export function getGroupSheets() {
    const names = new Set(getGroup());
    return getVisibleSheets(state.workbook).filter((s) => names.has(s.name) && !s.isDoc);
}
