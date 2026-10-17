// ============================================================
// PenAutoWeb — Sheet IDE: Styles gallery (v3.83.0 · P2f)
// Cell Styles + Format as Table (gallery kiểu Excel 2021).
// ============================================================

import { getActiveSheet } from "../core/table/workbook.js";
import { makeAddr } from "../core/table/addr.js";
import { setBorder } from "../core/table/workbook.js";
import { $, invalidateFormulaCache, state } from "./sheet.core.js";
import { getSelectionRange, render } from "./sheet.render.js";
import { markDirty, pushHistory } from "./sheet.history.js";
import { applyFormat } from "./sheet.datatools.js";
import { notify } from "../shared/notify.js";

const CELL_STYLES = [
    { group: "Tốt, Xấu, Trung tính", items: [
        { key: "good", label: "Good", patch: { color: "#006100", bg: "#c6efce" } },
        { key: "bad", label: "Bad", patch: { color: "#9c0006", bg: "#ffc7ce" } },
        { key: "neutral", label: "Neutral", patch: { color: "#9c5700", bg: "#ffeb9c" } }
    ] },
    { group: "Tiêu đề", items: [
        { key: "title", label: "Title", patch: { bold: true, color: "#ffffff", bg: "#4472c4", align: "center" } },
        { key: "h1", label: "Heading 1", patch: { bold: true, color: "#1f4e78", bg: "#d9e2f3" } },
        { key: "h2", label: "Heading 2", patch: { bold: true, color: "#1f4e78" } }
    ] },
    { group: "Định dạng số", items: [
        { key: "comma", label: "Comma", patch: { comma: true, decimals: 2, percent: false, currency: false } },
        { key: "currency", label: "Currency", patch: { currency: "₫", comma: true, decimals: 0, percent: false } },
        { key: "percent", label: "Percent", patch: { percent: true, decimals: 2, comma: false, currency: false } }
    ] },
    { group: "Chuẩn", items: [
        { key: "normal", label: "Normal", patch: {
            bold: false, italic: false, underline: false, strike: false,
            color: false, bg: false, align: false, percent: false, comma: false,
            decimals: false, currency: false
        } }
    ] }
];

const TABLE_STYLES = [
    { key: "blue", label: "Blue", head: "#4472c4", band: "#d9e2f3", line: "#8faadc" },
    { key: "green", label: "Green", head: "#217346", band: "#e2efda", line: "#a9d08e" },
    { key: "orange", label: "Orange", head: "#c55a11", band: "#fbe5d6", line: "#f4b183" },
    { key: "gray", label: "Gray", head: "#7f7f7f", band: "#ededed", line: "#bfbfbf" }
];

function closeStyles() {
    document.removeEventListener("mousedown", closeOnOutside);
    const old = $("stylePop");
    if (old) old.remove();
}

function positionPop(el, anchor) {
    const r = anchor.getBoundingClientRect();
    el.style.left = Math.max(4, Math.min(r.left, window.innerWidth - el.offsetWidth - 8)) + "px";
    el.style.top = Math.max(4, Math.min(r.bottom + 4, window.innerHeight - el.offsetHeight - 8)) + "px";
}

function openPop(anchor, html, onPick) {
    closeStyles();
    const el = document.createElement("div");
    el.className = "style-pop";
    el.id = "stylePop";
    el.innerHTML = html;
    document.body.appendChild(el);
    positionPop(el, anchor);
    el.addEventListener("click", (e) => {
        const b = e.target.closest && e.target.closest("[data-style]");
        if (!b) return;
        onPick(b.dataset.style);
        closeStyles();
    });
    setTimeout(() => {
        document.addEventListener("mousedown", closeOnOutside);
    }, 0);
}

function closeOnOutside(e) {
    const pop = $("stylePop");
    if (!pop) return;
    if (pop.contains && pop.contains(e.target)) return;
    closeStyles();
}

/** Gallery Cell Styles (Home · Styles). */
export function openCellStyles(anchor) {
    const html = '<div class="style-pop-title">Cell Styles</div>' +
        CELL_STYLES.map((g) =>
            '<div class="style-group-title">' + g.group + "</div>" +
            '<div class="style-grid">' +
            g.items.map((s) =>
                '<button type="button" class="style-item" data-style="' + s.key + '">' +
                '<span class="style-prev" style="' + previewStyle(s.patch) + '">Aa</span>' +
                '<span class="style-name">' + s.label + "</span></button>"
            ).join("") + "</div>"
        ).join("");
    openPop(anchor, html, (key) => {
        const all = /** @type {any} */ (CELL_STYLES).flatMap((g) => g.items);
        const style = all.find((x) => x.key === key);
        if (style) applyFormat({ ...style.patch });
    });
}

function previewStyle(patch) {
    const css = [];
    if (patch.bold) css.push("font-weight:700");
    if (patch.italic) css.push("font-style:italic");
    if (patch.color) css.push("color:" + patch.color);
    if (patch.bg) css.push("background:" + patch.bg);
    if (patch.percent) css.push("text-decoration:underline");
    return css.join(";");
}

/** Gallery Format as Table (Home · Styles). */
export function openTableStyles(anchor) {
    const html = '<div class="style-pop-title">Format as Table</div>' +
        '<div class="style-grid style-grid-table">' +
        TABLE_STYLES.map((t) =>
            '<button type="button" class="style-item" data-style="' + t.key + '">' +
            '<span class="style-prev-table">' +
            '<i style="background:' + t.head + '"></i>' +
            '<i style="background:' + t.band + '"></i>' +
            '<i style="background:' + t.band + '"></i>' +
            "</span>" +
            '<span class="style-name">' + t.label + "</span></button>"
        ).join("") + "</div>";
    openPop(anchor, html, (key) => {
        const style = TABLE_STYLES.find((x) => x.key === key);
        if (style) applyTableStyle(style);
    });
}

/** Áp định dạng bảng (header đậm + banded rows + viền) cho vùng chọn. */
function applyTableStyle(t) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    if (r2 - r1 < 1) {
        notify.toast("info", "Chọn ít nhất 2 hàng", "Format as Table", { id: "sheet-table", duration: 2200 });
        return;
    }
    pushHistory("Format as Table");
    for (let r = r1; r <= r2; r++) {
        const isHead = r === r1;
        const band = !isHead && (r - r1) % 2 === 0;
        for (let c = c1; c <= c2; c++) {
            const addr = makeAddr(r, c);
            if (!s.formats) s.formats = {};
            s.formats[addr] = isHead
                ? { bold: true, color: "#ffffff", bg: t.head, align: "center" }
                : band
                    ? { bg: t.band }
                    : {};
            if (!isHead && !band) delete s.formats[addr];
            setBorder(s, addr, ["top", "bottom", "left", "right"], "thin", t.line);
        }
    }
    invalidateFormulaCache();
    markDirty();
    render();
    notify.toast("ok", "Đã định dạng bảng", `${r2 - r1 + 1}×${c2 - c1 + 1}`, { id: "sheet-table", duration: 2000 });
}

// ─── Wiring ──────────────────────────────────────────────────
const btnCellStyles = $("btnCellStyles");
if (btnCellStyles) btnCellStyles.addEventListener("click", () => openCellStyles(btnCellStyles));
const btnFormatTable = $("btnFormatTable");
if (btnFormatTable) btnFormatTable.addEventListener("click", () => openTableStyles(btnFormatTable));
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeStyles();
});
