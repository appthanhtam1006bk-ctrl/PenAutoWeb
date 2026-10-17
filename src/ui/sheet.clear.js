// ============================================================
// PenAutoWeb — Sheet IDE: Clear (v3.81.0 · P2d)
// Xóa tất cả / định dạng / nội dung / chú thích theo vùng chọn.
// ============================================================

import { getActiveSheet } from "../core/table/workbook.js";
import { makeAddr } from "../core/table/addr.js";
import { invalidateFormulaCache, state } from "./sheet.core.js";
import { getAllRanges, render } from "./sheet.render.js";
import { markDirty, pushHistory } from "./sheet.history.js";
import { notify } from "../shared/notify.js";
import { blockIfProtected } from "./sheet.protect.js";

function eachSelected(cb) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return null;
    if (blockIfProtected("Không thể xóa")) return null;
    let count = 0;
    for (const rg of getAllRanges()) {
        for (let r = rg.r1; r <= rg.r2; r++) {
            for (let c = rg.c1; c <= rg.c2; c++) {
                count++;
                cb(s, r, c, makeAddr(r, c));
            }
        }
    }
    return { s, count };
}

function afterChange(s, count, label) {
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("info", label, `${count} ô`, { id: "sheet-clear", duration: 1600 });
}

/** Xóa tất cả: nội dung + định dạng + viền + chú thích. */
export function clearAllSelection() {
    const res = eachSelected((s, r, c, addr) => {
        delete s.cells[addr];
        if (s.formats) delete s.formats[addr];
        if (s.borders) delete s.borders[addr];
        if (s.comments) delete s.comments[addr];
    });
    if (!res) return;
    pushHistory(`Xóa tất cả ${res.count} ô`);
    afterChange(res.s, res.count, "Đã xóa tất cả");
}

/** Xóa định dạng (+ viền). */
export function clearFormatsSelection() {
    const res = eachSelected((s, r, c, addr) => {
        if (s.formats) delete s.formats[addr];
        if (s.borders) delete s.borders[addr];
    });
    if (!res) return;
    pushHistory(`Xóa định dạng ${res.count} ô`);
    afterChange(res.s, res.count, "Đã xóa định dạng");
}

/** Xóa nội dung. */
export function clearContentsSelection() {
    const res = eachSelected((s, r, c, addr) => { delete s.cells[addr]; });
    if (!res) return;
    pushHistory(`Xóa nội dung ${res.count} ô`);
    state.copyRange = null;
    afterChange(res.s, res.count, "Đã xóa nội dung");
}

/** Xóa chú thích. */
export function clearCommentsSelection() {
    const res = eachSelected((s, r, c, addr) => {
        if (s.comments) delete s.comments[addr];
    });
    if (!res) return;
    pushHistory(`Xóa chú thích ${res.count} ô`);
    afterChange(res.s, res.count, "Đã xóa chú thích");
    document.dispatchEvent(new CustomEvent("paw:comments-changed"));
}
