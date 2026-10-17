// ============================================================
// PenAutoWeb — Sheet IDE: Insert ▸ Pictures (v3.93.0)
// Chèn ảnh từ máy, nổi trên lưới, lưu theo sheet (data URL).
// ============================================================

import { getActiveSheet } from "../core/table/workbook.js";
import { makeAddr, parseAddr } from "../core/table/addr.js";
import { notify } from "../shared/notify.js";
import {
    $,
    ensureAllSizes,
    esc,
    getColWidth,
    getRowHeight,
    state
} from "./sheet.core.js";
import { getSelectionRange, render } from "./sheet.render.js";
import { markDirty, pushHistory } from "./sheet.history.js";
import { blockIfProtected } from "./sheet.protect.js";
import { H } from "./sheet.hooks.js";

const DELETE_ICON = `<svg width="9" height="9" viewBox="0 0 10 10" fill="none">
  <path d="M2 2l6 6M8 2L2 8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;

function cellOffset(s, r, c) {
    let x = 0;
    let y = 0;
    for (let cc = 0; cc < c; cc++) x += getColWidth(s, cc);
    for (let rr = 0; rr < r; rr++) y += getRowHeight(s, rr);
    return { x, y };
}

/** Thêm ảnh (data URL) vào sheet đang chọn. */
export function addPicture(src, name, naturalW, naturalH) {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    if (blockIfProtected("Không thể chèn ảnh")) return;
    const sel = getSelectionRange();
    const nw = Number(naturalW) > 0 ? Number(naturalW) : 320;
    const nh = Number(naturalH) > 0 ? Number(naturalH) : 200;
    const k = Math.min(1, 320 / nw, 240 / nh);
    const w = Math.max(24, Math.round(nw * k));
    const h = Math.max(24, Math.round(nh * k));
    pushHistory("Chèn ảnh");
    if (!Array.isArray(s.pictures)) s.pictures = [];
    s.pictures.push({
        id: `picture-${Date.now().toString(36)}-${s.pictures.length + 1}`,
        src,
        name: name || "Ảnh",
        anchor: makeAddr(sel.r1, sel.c1),
        w,
        h
    });
    markDirty();
    render();
    notify.toast("ok", "Đã chèn ảnh", name || null, { id: "sheet-picture", duration: 2000 });
}

export function removePicture(id) {
    const s = getActiveSheet(state.workbook);
    if (!s || !Array.isArray(s.pictures)) return;
    if (blockIfProtected("Không thể xóa ảnh")) return;
    const i = s.pictures.findIndex(p => p.id === id);
    if (i < 0) return;
    pushHistory("Xóa ảnh");
    s.pictures.splice(i, 1);
    if (state.selectedPictureId === id) state.selectedPictureId = null;
    markDirty();
    render();
    notify.toast("ok", "Đã xóa ảnh", null, { id: "sheet-picture", duration: 1600 });
}

/** Render lớp ảnh (gọi qua H.renderPictures). */
export function renderPictures() {
    const layer = $("pictureLayer");
    if (!layer) return;
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) {
        layer.innerHTML = "";
        return;
    }
    ensureAllSizes();
    const pictures = s.pictures || [];
    if (state.selectedPictureId && !pictures.some(p => p.id === state.selectedPictureId)) {
        state.selectedPictureId = null;
    }
    const zoom = state.zoom || 1;
    let html = "";
    for (const pic of pictures) {
        let anchor = { row: 0, col: 0 };
        try { anchor = parseAddr(pic.anchor); } catch { /* A1 */ }
        const r = Math.max(0, Math.min(s.rows - 1, anchor.row));
        const c = Math.max(0, Math.min(s.cols - 1, anchor.col));
        const { x, y } = cellOffset(s, r, c);
        const w = Math.max(24, pic.w * zoom);
        const h = Math.max(24, pic.h * zoom);
        const selected = state.selectedPictureId === pic.id ? " selected" : "";
        html += `<div class="picture-box${selected}" data-pic-id="${esc(pic.id)}"
            style="left:${Math.round(x)}px;top:${Math.round(y)}px;width:${Math.round(w)}px;height:${Math.round(h)}px">
            <img src="${esc(pic.src)}" alt="${esc(pic.name)}" draggable="false">
            <button type="button" class="pic-del" data-del-pic="${esc(pic.id)}" title="Xóa ảnh">${DELETE_ICON}</button>
        </div>`;
    }
    layer.innerHTML = html;
}

// ─── Wiring ──────────────────────────────────────────────────
$("btnInsertPicture")?.addEventListener("click", () => {
    $("picFileInput")?.click();
});

$("picFileInput")?.addEventListener("change", (e) => {
    const input = e.target;
    const file = input?.files?.[0];
    if (input) input.value = "";
    if (!file) return;
    if (!String(file.type || "").startsWith("image/")) {
        notify.toast("warn", "Tệp không phải ảnh", file.name, { id: "sheet-picture", duration: 2500 });
        return;
    }
    if (file.size > 4 * 1024 * 1024) {
        notify.toast("warn", "Ảnh quá lớn", "Tối đa 4 MB", { id: "sheet-picture", duration: 2800 });
        return;
    }
    const reader = new FileReader();
    reader.onload = () => {
        const src = String(reader.result || "");
        const img = new Image();
        img.onload = () => addPicture(src, file.name, img.naturalWidth, img.naturalHeight);
        img.onerror = () => notify.toast("warn", "Không đọc được ảnh", file.name,
            { id: "sheet-picture", duration: 2500 });
        img.src = src;
    };
    reader.readAsDataURL(file);
});

$("pictureLayer")?.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const del = target?.closest("[data-del-pic]");
    if (del) {
        e.stopPropagation();
        removePicture(del.dataset.delPic);
        return;
    }
    const box = target?.closest(".picture-box");
    if (!box) return;
    e.stopPropagation();
    state.selectedPictureId = box.dataset.picId;
    document.querySelectorAll(".picture-box").forEach((el) => {
        el.classList.toggle("selected", el === box);
    });
});

$("pictureLayer")?.addEventListener("mousedown", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(".picture-box")) e.stopPropagation();
});

document.addEventListener("mousedown", (e) => {
    if (!state.selectedPictureId) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(".picture-box")) return;
    state.selectedPictureId = null;
    document.querySelectorAll(".picture-box.selected").forEach((el) => el.classList.remove("selected"));
}, true);

document.addEventListener("keydown", (e) => {
    if (!state.selectedPictureId) return;
    if (e.key !== "Delete" && e.key !== "Backspace") return;
    const t = e.target instanceof HTMLElement ? e.target : null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (document.querySelector(".dialog:not([hidden])")) return;
    e.preventDefault();
    e.stopPropagation();
    removePicture(state.selectedPictureId);
}, true);

H.renderPictures = renderPictures;
