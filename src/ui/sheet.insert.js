// ============================================================
// PenAutoWeb — Sheet IDE: Insert (v3.86.0 · v3.106.0)
// Create Table (P11) + Symbol dialog.
// ============================================================

import { $, state } from "./sheet.core.js";
import { render } from "./sheet.render.js";
import { openCreateTableDialog } from "./sheet.tables.js";

const SYMBOLS = [
    "©", "®", "™", "€", "£", "¥", "₫", "±", "×", "÷",
    "≤", "≥", "≠", "∞", "µ", "°", "α", "β", "π", "∑",
    "√", "→", "←", "↑", "↓", "•", "…", "§", "¶", "†"
];

function renderSymbols() {
    const grid = $("symbolGrid");
    if (!grid) return;
    grid.innerHTML = SYMBOLS.map((s) =>
        '<button type="button" class="symbol-btn" data-sym="' + s +
        '" title="' + s + '">' + s + "</button>"
    ).join("");
}

function closeSymbol() {
    const dlg = $("symbolDialog");
    if (dlg) dlg.hidden = true;
}

function insertSymbol(sym) {
    if (state.editing) {
        state.editing.value = String(state.editing.value || "") + sym;
        render();
    } else {
        const fb = $("fbValue");
        if (!fb) return;
        const start = Number.isInteger(fb.selectionStart) ? fb.selectionStart : fb.value.length;
        const end = Number.isInteger(fb.selectionEnd) ? fb.selectionEnd : start;
        fb.value = fb.value.slice(0, start) + sym + fb.value.slice(end);
        if (typeof fb.focus === "function") fb.focus();
        const pos = start + sym.length;
        try { fb.setSelectionRange(pos, pos); } catch { /* stub */ }
    }
    closeSymbol();
}

export function openSymbolDialog() {
    const dlg = $("symbolDialog");
    if (!dlg) return;
    renderSymbols();
    dlg.hidden = false;
    const grid = $("symbolGrid");
    if (grid && typeof grid.querySelector === "function") {
        const first = grid.querySelector(".symbol-btn");
        if (first && typeof first.focus === "function") first.focus();
    }
}

// ─── Wiring ──────────────────────────────────────────────────
const tableBtn = $("btnInsertTable");
if (tableBtn) {
    tableBtn.addEventListener("click", () => {
        const s = state.workbook && state.workbook.sheets.find(
            (x) => x.name === state.workbook.activeSheet
        );
        if (s && s.isDoc) return;
        openCreateTableDialog();
    });
}
const symbolBtn = $("btnInsertSymbol");
if (symbolBtn) symbolBtn.addEventListener("click", openSymbolDialog);

const grid = $("symbolGrid");
if (grid) {
    grid.addEventListener("click", (e) => {
        const b = e.target && e.target.closest && e.target.closest("[data-sym]");
        if (!b) return;
        insertSymbol(b.dataset.sym);
    });
}
const closeBtn = $("symbolClose");
if (closeBtn) closeBtn.addEventListener("click", closeSymbol);
const dlg = $("symbolDialog");
if (dlg) {
    dlg.addEventListener("click", (e) => { if (e.target === dlg) closeSymbol(); });
    dlg.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.preventDefault(); closeSymbol(); }
    });
}
