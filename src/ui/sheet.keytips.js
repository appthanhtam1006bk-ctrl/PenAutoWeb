// ============================================================
// PenAutoWeb — Sheet IDE: KeyTips cấp tab (v3.72.0 · P7d)
// Alt → badge trên tab; chọn tab registry (Data) → badge cấp 2.
// ============================================================

import {
  getTabCommands,
  runCommand
} from "./sheet.commands.js";

const KEYTIPS = {
    file: "F",
    home: "H",
    insert: "N",
    pagelayout: "P",
    formulas: "M",
    data: "A",
    review: "R",
    view: "W",
    help: "Y"
};

let visible = false;
let level2 = [];

// KeyTips cấp 2 cho các tab tĩnh (id nút → chữ cái, duy nhất trong tab).
const STATIC_KEYTIPS = {
    home: {
        btnPaste: "V", btnCut: "X", btnCopy: "C", btnFormatPainter: "F",
        fmtBold: "B", fmtItalic: "I", fmtUnderline: "U", fmtStrike: "S",
        btnBorders: "D", btnBgColor: "H", btnFontColor: "K", fmtClear: "E",
        fmtAlignLeft: "L", fmtAlignCenter: "M", fmtAlignRight: "R", fmtWrap: "W",
        btnMergeCenter: "J", fmtPercent: "P", fmtComma: "O",
        btnDecDecimal: "N", btnIncDecimal: "Q",
        btnCondFormat: "T", btnFormatCells: "Z",
        btnInsertRowAbove: "A", btnDeleteRow: "G"
    },
    insert: { btnAddSheet: "A" },
    pagelayout: { btnPLGridlines: "G", btnPLFreeze: "F", btnPLPrint: "P" },
    formulas: { btnFxInsert: "F", btnTracePrec: "P", btnTraceDep: "D", btnTraceClear: "C" },
    review: { btnRevComment: "C", btnRevValidation: "V", btnRevError: "E", btnCommentPrev: "P", btnCommentNext: "N" },
    view: {
        btnViewNormal: "N", btnViewPageLayout: "L", btnViewPageBreak: "B",
        btnViewGallery: "V",
        btnGridlines: "G", btnFreeze: "F", btnToggleHeader: "H",
        btnHideRows: "R", btnHideCols: "O", btnShowRows: "S", btnShowCols: "A",
        btnPrint: "P"
    },
    help: { btnHelpGuide: "H", btnHelpShortcuts: "K", btnHelpAbout: "A" }
};

/** KeyTip của tab ("" nếu không có). */
export function keytipFor(tabId) {
    return KEYTIPS[tabId] || "";
}

function tabButtons() {
    const nodes = document.querySelectorAll(".ribbon-tab, .ribbon-file-tab");
    const out = [];
    for (const el of nodes) {
        const id = el.dataset.ribbonTab || (el.id === "btnFileTab" ? "file" : "");
        if (id) out.push({ el, id });
    }
    return out;
}

export function isKeytipsVisible() {
    return visible;
}

/** Hiện badge KeyTip trên các tab. */
export function showKeytips() {
    if (visible) return;
    visible = true;
    level2 = [];
    for (const { el, id } of tabButtons()) {
        const k = keytipFor(id);
        if (!k) continue;
        const badge = document.createElement("span");
        badge.className = "keytip-badge";
        badge.dataset.keytip = k;
        badge.textContent = k;
        el.appendChild(badge);
    }
    document.body.classList.add("keytips-on");
}

/** Ẩn toàn bộ badge KeyTip. */
export function hideKeytips() {
    visible = false;
    level2 = [];
    document.querySelectorAll(".keytip-badge").forEach((b) => b.remove());
    document.body.classList.remove("keytips-on");
}

/** KeyTips cấp 2: badge trên các nút của tab (registry hoặc map tĩnh). */
function showCommandKeytips(tabId) {
    /** @type {Array<{id:string,keytip:string,cmd?:string,registry?:boolean,staticBtn?:boolean}>} */
    let entries = getTabCommands(tabId)
        .filter((c) => c.keytip)
        .map((c) => ({ id: c.id, keytip: c.keytip, cmd: c.id, registry: true }));
    if (!entries.length) {
        const map = STATIC_KEYTIPS[tabId];
        if (!map) return false;
        entries = Object.entries(map).map(([id, k]) => ({ id, keytip: k, staticBtn: true }));
    }
    if (!entries.length) return false;
    level2 = entries;
    visible = true;
    const panel = document.querySelector('[data-ribbon-panel="' + tabId + '"]');
    const scope = panel || document;
    for (const c of entries) {
        const btn = c.staticBtn
            ? document.getElementById(c.id)
            : scope.querySelector('[data-cmd="' + c.id + '"]');
        if (!btn) continue;
        const badge = document.createElement("span");
        badge.className = "keytip-badge keytip-cmd";
        badge.dataset.keytip = c.keytip;
        badge.textContent = c.keytip;
        btn.appendChild(badge);
    }
    document.body.classList.add("keytips-on");
    return true;
}

/** Kích hoạt tab theo chữ cái KeyTip. */
export function activateKeytip(letter) {
    const k = String(letter || "").toUpperCase();
    const hit = tabButtons().find((x) => keytipFor(x.id) === k);
    if (!hit) return false;
    hideKeytips();
    hit.el.click();
    showCommandKeytips(hit.id);
    return true;
}

// ─── Keyboard ────────────────────────────────────────────────
document.addEventListener("keydown", (e) => {
    if (e.key === "Alt" && !e.ctrlKey && !e.shiftKey && !e.metaKey) {
        e.preventDefault();
        if (visible) hideKeytips();
        else showKeytips();
        return;
    }
    if (!visible) return;
    if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        hideKeytips();
        return;
    }
    if (/^[a-z]$/i.test(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        if (level2.length) {
            const cmd = level2.find((c) => c.keytip.toUpperCase() === e.key.toUpperCase());
            if (cmd) {
                if (cmd.registry) runCommand(cmd.id);
                else if (cmd.staticBtn) {
                    const el = document.getElementById(cmd.id);
                    if (el && typeof el.click === "function") el.click();
                }
            }
            hideKeytips();
            return;
        }
        if (!activateKeytip(e.key)) hideKeytips();
        return;
    }
    if (e.key !== "Alt") hideKeytips();
}, true);
document.addEventListener("keyup", (e) => {
    if (e.key === "Alt") e.preventDefault();
}, true);
document.addEventListener("mousedown", () => {
    if (visible) hideKeytips();
}, true);

export { STATIC_KEYTIPS };
