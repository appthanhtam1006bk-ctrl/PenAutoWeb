// ============================================================
// PenAutoWeb — Sheet IDE: prompt dialog dùng chung (v3.76.0 · P7h)
// Thay window.prompt bằng dialog Excel-like (text / select / textarea).
// ============================================================

import { $, esc } from "./sheet.core.js";

let resolver = null;
let bound = false;

function finish(value) {
    const r = resolver;
    resolver = null;
    const dlg = $("promptDialog");
    if (dlg) dlg.hidden = true;
    if (r) r(value);
}

function valueOf() {
    const sel = $("promptSelect");
    if (sel && !sel.hidden) return sel.value;
    const area = $("promptArea");
    if (area && !area.hidden) return area.value;
    const input = $("promptInput");
    return input ? input.value : "";
}

/**
 * Mở prompt dialog.
 * @param {{title?:string,message?:string,label?:string,value?:string,
 *   options?:Array<{value:string,label:string}>,multiline?:boolean,okLabel?:string}} opts
 * @returns {Promise<string|null>}
 */
export function showPrompt(opts = {}) {
    if (resolver) finish(null);
    bind();
    return new Promise((resolve) => {
        resolver = resolve;
        const title = opts.title || "Nhập";
        const message = opts.message || "";
        const options = opts.options;
        const multiline = !!opts.multiline;
        $("promptTitle").textContent = title;
        const msg = $("promptMsg");
        if (msg) {
            msg.textContent = message;
            msg.hidden = !message;
        }
        const row = $("promptRow");
        const areaRow = $("promptAreaRow");
        const label = $("promptLabel");
        const input = $("promptInput");
        const sel = $("promptSelect");
        const area = $("promptArea");
        if (options) {
            row.hidden = false;
            areaRow.hidden = true;
            input.hidden = true;
            sel.hidden = false;
            if (label) label.textContent = opts.label || "Chọn:";
            sel.innerHTML = options
                .map((o) => '<option value="' + esc(o.value) + '">' + esc(o.label) + "</option>")
                .join("");
            sel.value = String(opts.value ?? (options[0] ? options[0].value : ""));
        } else if (multiline) {
            row.hidden = true;
            areaRow.hidden = false;
            area.value = opts.value ?? "";
        } else {
            row.hidden = false;
            areaRow.hidden = true;
            sel.hidden = true;
            input.hidden = false;
            if (label) label.textContent = opts.label || "Giá trị:";
            input.value = opts.value ?? "";
        }
        const ok = $("promptOk");
        if (ok) ok.textContent = opts.okLabel || "OK";
        const dlg = $("promptDialog");
        if (dlg) dlg.hidden = false;
        const focusEl = options ? sel : multiline ? area : input;
        if (focusEl && focusEl.focus) focusEl.focus();
        if (!options && !multiline && input) {
            try { input.select(); } catch { /* stub */ }
        }
    });
}

/** Text ngắn. */
export function askText(title, label, value = "") {
    return showPrompt({ title, label, value });
}

/** Chọn trong danh sách (trả value). */
export function askChoice(title, message, options, value) {
    return showPrompt({ title, message, options, value });
}

function bind() {
    if (bound) return;
    bound = true;
    const ok = $("promptOk");
    if (ok) ok.addEventListener("click", () => finish(valueOf()));
    const cancel = $("promptCancel");
    if (cancel) cancel.addEventListener("click", () => finish(null));
    const dlg = $("promptDialog");
    if (dlg) {
        dlg.addEventListener("click", (e) => { if (e.target === dlg) finish(null); });
        dlg.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                e.preventDefault();
                finish(null);
            } else if (e.key === "Enter" && e.target.id === "promptInput") {
                e.preventDefault();
                finish(valueOf());
            }
        });
    }
}
