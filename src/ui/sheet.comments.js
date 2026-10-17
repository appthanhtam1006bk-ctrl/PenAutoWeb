// ============================================================
// PenAutoWeb — Sheet IDE: Review ▸ Show Comments pane (v3.91.0)
// Danh sách chú thích của sheet đang chọn: chọn để nhảy tới ô, xóa.
// ============================================================

import { getActiveSheet, removeComment } from "../core/table/workbook.js";
import { makeAddr, parseAddr } from "../core/table/addr.js";
import { $, esc, state } from "./sheet.core.js";
import { render, setSelection } from "./sheet.render.js";
import { markDirty, pushHistory } from "./sheet.history.js";
import { blockIfProtected } from "./sheet.protect.js";
import { notify } from "../shared/notify.js";

const TRASH = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none">
  <path d="M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 9h5.8l.6-9" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
</svg>`;

function entries(s) {
    return Object.entries(s?.comments || {}).map(([addr, c]) => {
        let r = 0;
        let col = 0;
        try {
            const p = parseAddr(addr);
            r = p.row;
            col = p.col;
        } catch { /* bỏ qua địa chỉ lỗi */ }
        return {
            addr,
            r,
            c: col,
            text: c?.text || "",
            author: c?.author || "user"
        };
    }).sort((a, b) => a.r - b.r || a.c - b.c);
}

function markActive() {
    const list = $("cpList");
    if (!list) return;
    const { focus } = state.selection;
    const addr = makeAddr(focus.r, focus.c);
    list.querySelectorAll(".cp-item").forEach((el) => {
        el.classList.toggle("active", el.dataset.addr === addr);
    });
}

/** Vẽ lại danh sách chú thích (chỉ khi pane đang mở). */
export function refreshCommentsPane() {
    const pane = $("commentsPane");
    if (!pane || pane.hidden) return;
    const s = getActiveSheet(state.workbook);
    const list = $("cpList");
    const title = $("cpTitle");
    if (!list) return;
    const items = entries(s);
    if (title) title.textContent = `Chú thích — ${s?.name || ""} (${items.length})`;
    if (!items.length) {
        list.innerHTML = `<div class="cp-empty">Chưa có chú thích nào trong sheet này.</div>`;
        return;
    }
    list.innerHTML = items.map((it) => `
        <div class="cp-item" data-r="${it.r}" data-c="${it.c}" data-addr="${esc(it.addr)}">
            <div class="cp-addr">
                <span>${esc(it.addr)}</span>
                <button type="button" class="cp-del" data-del="${esc(it.addr)}" title="Xóa chú thích">${TRASH}</button>
            </div>
            <div class="cp-text">${esc(it.text)}</div>
        </div>`).join("");

    list.querySelectorAll(".cp-item").forEach((el) => {
        el.addEventListener("click", (e) => {
            if (e.target.closest("[data-del]")) return;
            setSelection(Number(el.dataset.r), Number(el.dataset.c));
            render();
            markActive();
        });
    });
    list.querySelectorAll("[data-del]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (blockIfProtected("Không thể xóa chú thích")) return;
            const addr = btn.dataset.del;
            pushHistory(`Xóa chú thích ${addr}`);
            removeComment(s, addr);
            markDirty();
            render();
            refreshCommentsPane();
            notify.toast("ok", "Đã xóa chú thích", addr, { id: "sheet-comment", duration: 1800 });
        });
    });
    markActive();
}

/** Bật/tắt pane chú thích. */
export function toggleCommentsPane(force) {
    const pane = $("commentsPane");
    if (!pane) return;
    const open = typeof force === "boolean" ? force : pane.hidden;
    pane.hidden = !open;
    if (open) {
        const fb = document.querySelector(".formula-bar");
        if (fb) pane.style.top = Math.round(fb.getBoundingClientRect().bottom) + "px";
    }
    $("btnShowComments")?.classList.toggle("active", open);
    if (open) refreshCommentsPane();
}

// ─── Wiring ──────────────────────────────────────────────────
$("btnShowComments")?.addEventListener("click", () => toggleCommentsPane());
$("cpClose")?.addEventListener("click", () => toggleCommentsPane(false));

// Chú thích thay đổi từ dialog/hành động khác.
document.addEventListener("paw:comments-changed", refreshCommentsPane);

// Đổi sheet → cập nhật danh sách.
document.addEventListener("click", (e) => {
    const pane = $("commentsPane");
    if (!pane || pane.hidden) return;
    if (!e.target.closest || !e.target.closest(".sheet-tab")) return;
    setTimeout(refreshCommentsPane, 0);
});

document.addEventListener("keydown", (e) => {
    const pane = $("commentsPane");
    if (e.key === "Escape" && pane && !pane.hidden) toggleCommentsPane(false);
});
