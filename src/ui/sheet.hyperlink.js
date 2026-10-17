// ============================================================
// PenAutoWeb — Sheet IDE: Insert ▸ Link (v3.94.0)
// Hyperlink theo ô: dialog, Ctrl+K, Ctrl+Click mở, xóa liên kết.
// ============================================================

import { getActiveSheet } from "../core/table/workbook.js";
import { makeAddr } from "../core/table/addr.js";
import { setCellAt } from "../core/table/sparse.js";
import { notify } from "../shared/notify.js";
import { $, invalidateFormulaCache, state } from "./sheet.core.js";
import { render } from "./sheet.render.js";
import { markDirty, pushHistory } from "./sheet.history.js";
import { blockIfProtected } from "./sheet.protect.js";

let targetAddr = "";

/** Chuẩn hoá URL an toàn (chỉ http/https/mailto). */
export function normalizeUrl(raw) {
    const v = String(raw || "").trim();
    if (!v) return null;
    if (/^(https?|mailto):/i.test(v)) return v;
    if (/^www\./i.test(v)) return "https://" + v;
    if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null; // javascript:, data:, file:…
    if (/^[^\s/]+\.[^\s]+/.test(v)) return "https://" + v;
    return null;
}

function openLink(url) {
    if (!/^(https?:|mailto:)/i.test(url)) return;
    window.open(url, "_blank", "noopener,noreferrer");
}

function closeLinkDialog() {
    const d = $("linkDialog");
    if (d) d.hidden = true;
}

/** Mở dialog chèn/sửa liên kết cho ô đang chọn. */
export function openLinkDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể sửa liên kết")) return;
    const { focus } = state.selection;
    targetAddr = makeAddr(focus.r, focus.c);
    const existing = s.links?.[targetAddr];
    const raw = s.cells?.[targetAddr];
    const title = $("linkTitle");
    if (title) title.textContent = existing ? `Sửa liên kết — ${targetAddr}` : `Chèn liên kết — ${targetAddr}`;
    if ($("linkText")) $("linkText").value = existing?.text || (raw != null ? String(raw) : "");
    if ($("linkUrl")) $("linkUrl").value = existing?.url || "";
    if ($("linkNote")) $("linkNote").textContent = "Ctrl+Click vào ô để mở liên kết.";
    if ($("linkRemove")) $("linkRemove").hidden = !existing;
    const d = $("linkDialog");
    if (!d) return;
    d.hidden = false;
    $("linkUrl")?.focus();
}

function applyLink() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    if (blockIfProtected("Không thể sửa liên kết")) return;
    const url = normalizeUrl($("linkUrl")?.value);
    if (!url) {
        if ($("linkNote")) $("linkNote").textContent = "Địa chỉ không hợp lệ (chỉ http/https/mailto).";
        return;
    }
    const text = String($("linkText")?.value || "").trim() || url;
    pushHistory(`Liên kết ${targetAddr}`);
    if (!s.links) s.links = {};
    s.links[targetAddr] = { url, text };
    setCellAt(s.cells, ...addrToRowCol(targetAddr), text);
    invalidateFormulaCache();
    markDirty();
    render();
    closeLinkDialog();
    notify.toast("ok", "Đã lưu liên kết", `${targetAddr} → ${url}`, { id: "sheet-link", duration: 2400 });
}

function addrToRowCol(addr) {
    const m = /^([A-Z]+)(\d+)$/i.exec(addr);
    if (!m) return [0, 0];
    let col = 0;
    for (const ch of m[1].toUpperCase()) col = col * 26 + (ch.charCodeAt(0) - 64);
    return [parseInt(m[2], 10) - 1, col - 1];
}

function removeLink() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    if (blockIfProtected("Không thể xóa liên kết")) return;
    if (!s.links || !s.links[targetAddr]) return;
    pushHistory(`Xóa liên kết ${targetAddr}`);
    delete s.links[targetAddr];
    markDirty();
    render();
    closeLinkDialog();
    notify.toast("ok", "Đã xóa liên kết", targetAddr, { id: "sheet-link", duration: 1800 });
}

// ─── Wiring ──────────────────────────────────────────────────
$("btnInsertLink")?.addEventListener("click", openLinkDialog);
$("linkApply")?.addEventListener("click", applyLink);
$("linkCancel")?.addEventListener("click", closeLinkDialog);
$("linkRemove")?.addEventListener("click", removeLink);

const dlg = $("linkDialog");
if (dlg) {
    dlg.addEventListener("click", (e) => {
        if (e.target === dlg) closeLinkDialog();
    });
    dlg.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            closeLinkDialog();
        } else if (e.key === "Enter") {
            const t = e.target instanceof HTMLElement ? e.target : null;
            if (t?.id === "linkCancel" || t?.id === "linkRemove") return;
            e.preventDefault();
            applyLink();
        }
    });
}

// Ctrl+Click mở liên kết (capture để không chọn ô).
document.addEventListener("click", (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const target = e.target instanceof Element ? e.target : null;
    const cell = target?.closest(".cell[data-r][data-c]");
    if (!cell) return;
    const s = getActiveSheet(state.workbook);
    if (!s || !s.links) return;
    const addr = makeAddr(Number(cell.dataset.r), Number(cell.dataset.c));
    const link = s.links[addr];
    if (!link) return;
    e.preventDefault();
    e.stopPropagation();
    openLink(link.url);
}, true);

// Ctrl+K mở dialog.
document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
    if (String(e.key || "").toLowerCase() !== "k") return;
    const t = e.target instanceof HTMLElement ? e.target : null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (document.querySelector(".dialog:not([hidden])")) return;
    e.preventDefault();
    e.stopPropagation();
    openLinkDialog();
}, true);
