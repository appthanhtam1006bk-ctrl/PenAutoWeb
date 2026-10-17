// ============================================================
// PenAutoWeb — Sheet IDE: Tell-me search (v3.84.0 · P1b)
// Ô tìm lệnh/trợ giúp kiểu Excel 2021 (dùng Command Registry + Help).
// ============================================================

import { $, esc } from "./sheet.core.js";
import { getAllCommands, runCommand } from "./sheet.commands.js";
import { HELP_SECTIONS, openHelp } from "./sheet.help.js";

let index = null;
let results = [];
let active = 0;

function norm(s) {
    return String(s || "").toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function buildIndex() {
    const out = [];
    for (const c of getAllCommands()) {
        if (c.excelTab === "mini") continue;
        out.push({
            label: c.label,
            hint: (c.excelTab === "penautoweb" ? "PenAutoWeb" : "Ribbon") + " · " + c.excelGroup,
            run: () => runCommand(c.id)
        });
    }
    document.querySelectorAll(".ribbon .rg-btn, .ribbon button[id]").forEach((btn) => {
        const label = (btn.getAttribute("title") || btn.textContent || "")
            .trim().replace(/\s*\([^)]*\)\s*$/, "");
        if (!label) return;
        out.push({ label, hint: "Ribbon", run: () => btn.click() });
    });
    for (const s of HELP_SECTIONS) {
        out.push({ label: s.title, hint: "Hướng dẫn", run: () => openHelp(s.id) });
    }
    return out;
}

/** Tìm lệnh/trợ giúp theo từ khoá (dùng cho test). */
export function searchTellme(query) {
    const q = norm(query);
    if (!q) return [];
    if (!index) index = buildIndex();
    const seen = new Set();
    const out = [];
    for (const it of index) {
        if (seen.has(it.label)) continue;
        if (norm(it.label).includes(q) || norm(it.hint).includes(q)) {
            seen.add(it.label);
            out.push(it);
            if (out.length >= 12) break;
        }
    }
    return out;
}

function close() {
    const box = $("tellmeResults");
    if (box) box.hidden = true;
    active = 0;
}

function render() {
    const box = $("tellmeResults");
    if (!box) return;
    if (!results.length) {
        box.innerHTML = '<div class="tellme-empty">Không tìm thấy lệnh phù hợp.</div>';
    } else {
        box.innerHTML = results.map((it, i) =>
            '<button type="button" class="tellme-item' + (i === active ? " active" : "") +
            '" data-tm="' + i + '">' +
            '<span class="tm-label">' + esc(it.label) + "</span>" +
            '<span class="tm-hint">' + esc(it.hint) + "</span></button>"
        ).join("");
    }
    box.hidden = false;
}

function runAt(i) {
    const it = results[i];
    close();
    const input = $("tellmeInput");
    if (input) input.value = "";
    if (it) it.run();
}

const input = $("tellmeInput");
const box = $("tellmeResults");

if (input) {
    const refresh = () => {
        results = searchTellme(input.value);
        active = 0;
        if (!input.value.trim()) { close(); return; }
        render();
    };
    input.addEventListener("input", refresh);
    input.addEventListener("focus", refresh);
    input.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!results.length) return;
            active = Math.min(active + 1, results.length - 1);
            render();
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            active = Math.max(active - 1, 0);
            render();
        } else if (e.key === "Enter") {
            e.preventDefault();
            runAt(active);
        } else if (e.key === "Escape") {
            e.preventDefault();
            close();
            input.blur();
        }
    });
    input.addEventListener("blur", () => setTimeout(close, 140));
}

if (box) {
    box.addEventListener("mousedown", (e) => {
        const b = e.target && e.target.closest && e.target.closest("[data-tm]");
        if (!b) return;
        e.preventDefault();
        runAt(parseInt(b.dataset.tm, 10) || 0);
    });
}

document.addEventListener("mousedown", (e) => {
    if (!box || box.hidden) return;
    if (box.contains && box.contains(e.target)) return;
    if (e.target === input) return;
    close();
});
