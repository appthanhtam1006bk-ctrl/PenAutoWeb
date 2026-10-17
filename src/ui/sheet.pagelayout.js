// ============================================================
// PenAutoWeb — Sheet IDE: Page Layout (v3.85.0 · P2h)
// Margins · Orientation · Paper size · Print Area (theo sheet).
// ============================================================

import { $, state } from "./sheet.core.js";
import { getSelectionRange, render } from "./sheet.render.js";
import { markDirty, pushHistory } from "./sheet.history.js";
import { makeAddr } from "../core/table/addr.js";
import { showContextMenu } from "./sheet.interaction.js";
import { notify } from "../shared/notify.js";

const MARGINS = {
    normal: { top: 19, right: 19, bottom: 19, left: 19 },
    wide: { top: 25, right: 25, bottom: 25, left: 25 },
    narrow: { top: 6, right: 6, bottom: 6, left: 6 }
};

function currentSheet() {
    const wb = state.workbook;
    return wb.sheets.find((s) => s.name === wb.activeSheet) || null;
}

function ensureSetup(s) {
    if (!s.pageSetup || typeof s.pageSetup !== "object") s.pageSetup = {};
    const ps = s.pageSetup;
    if (ps.orientation !== "landscape") ps.orientation = "portrait";
    if (!["A4", "A3", "Letter"].includes(ps.paper)) ps.paper = "A4";
    if (!ps.margins) ps.margins = { ...MARGINS.normal };
    return ps;
}

function save(label) {
    pushHistory(label);
    markDirty();
    render();
}

function setMargins(kind) {
    const s = currentSheet();
    if (!s) return;
    const ps = ensureSetup(s);
    ps.margins = { ...MARGINS[kind] };
    save("Lề trang");
    notify.toast("ok", "Đã đổi lề trang", kind, { id: "sheet-page", duration: 1800 });
}

function setOrientation(o) {
    const s = currentSheet();
    if (!s) return;
    ensureSetup(s).orientation = o === "landscape" ? "landscape" : "portrait";
    save("Hướng giấy");
    notify.toast("ok", "Hướng giấy", s.pageSetup.orientation, { id: "sheet-page", duration: 1800 });
}

function setPaper(p) {
    const s = currentSheet();
    if (!s) return;
    ensureSetup(s).paper = p;
    save("Khổ giấy");
    notify.toast("ok", "Khổ giấy", p, { id: "sheet-page", duration: 1800 });
}

function setPrintArea() {
    const s = currentSheet();
    if (!s) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    s.printArea = makeAddr(r1, c1) + ":" + makeAddr(r2, c2);
    save("Vùng in");
    notify.toast("ok", "Đã đặt vùng in", s.printArea, { id: "sheet-page", duration: 2200 });
}

function clearPrintArea() {
    const s = currentSheet();
    if (!s) return;
    s.printArea = null;
    save("Xóa vùng in");
    notify.toast("ok", "Đã xóa vùng in", s.name, { id: "sheet-page", duration: 1800 });
}

function marginsLabel() {
    const s = currentSheet();
    const m = s ? ensureSetup(s).margins : MARGINS.normal;
    for (const [kind, v] of Object.entries(MARGINS)) {
        if (v.top === m.top && v.left === m.left) {
            return kind === "normal" ? "Normal (1.9 cm)" : kind === "wide" ? "Wide (2.5 cm)" : "Narrow (0.6 cm)";
        }
    }
    return "Tùy chỉnh";
}

function openMargins(anchor) {
    const r = anchor.getBoundingClientRect();
    const cur = marginsLabel();
    showContextMenu(r.left, r.bottom + 4, [
        { label: "Normal (1.9 cm)", run: () => setMargins("normal") },
        { label: "Wide (2.5 cm)", run: () => setMargins("wide") },
        { label: "Narrow (0.6 cm)", run: () => setMargins("narrow") },
        { sep: true },
        { label: "Đang dùng: " + cur, disabled: true }
    ]);
}

function openOrientation(anchor) {
    const r = anchor.getBoundingClientRect();
    const s = currentSheet();
    const o = s ? ensureSetup(s).orientation : "portrait";
    showContextMenu(r.left, r.bottom + 4, [
        { label: "Portrait (dọc)" + (o === "portrait" ? "  •" : ""), run: () => setOrientation("portrait") },
        { label: "Landscape (ngang)" + (o === "landscape" ? "  •" : ""), run: () => setOrientation("landscape") }
    ]);
}

function openPaper(anchor) {
    const r = anchor.getBoundingClientRect();
    const s = currentSheet();
    const cur = s ? ensureSetup(s).paper : "A4";
    showContextMenu(r.left, r.bottom + 4, ["A4", "A3", "Letter"].map((p) => ({
        label: p + (p === cur ? "  •" : ""),
        run: () => setPaper(p)
    })));
}

function openPrintArea(anchor) {
    const r = anchor.getBoundingClientRect();
    const s = currentSheet();
    const has = !!(s && s.printArea);
    showContextMenu(r.left, r.bottom + 4, [
        { label: "Đặt vùng in từ vùng chọn", run: setPrintArea },
        { label: "Xóa vùng in", disabled: !has, run: clearPrintArea },
        { sep: true },
        { label: has ? "Hiện tại: " + s.printArea : "Chưa đặt vùng in", disabled: true }
    ]);
}

const bm = $("btnPLMargins");
if (bm) bm.addEventListener("click", () => openMargins(bm));
const bo = $("btnPLOrientation");
if (bo) bo.addEventListener("click", () => openOrientation(bo));
const bs = $("btnPLSize");
if (bs) bs.addEventListener("click", () => openPaper(bs));
const ba = $("btnPLPrintArea");
if (ba) ba.addEventListener("click", () => openPrintArea(ba));

export {
    clearPrintArea,
    setMargins,
    setOrientation,
    setPaper,
    setPrintArea
};
