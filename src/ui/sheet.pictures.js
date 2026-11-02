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
import {
    floatDx,
    floatDy,
    floatingHandlesHtml,
    wireFloating
} from "./sheet.floating.js";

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
        h,
        dx: 0,
        dy: 0,
        naturalW: nw,
        naturalH: nh
    });
    markDirty();
    render();
    notify.toast("ok", "Đã chèn ảnh", name || null, { id: "sheet-picture", duration: 2000 });
}

/** Thay ảnh của đối tượng đang chọn (Picture Tools ▸ Đổi ảnh). */
export function changePicture(id, src, name, naturalW, naturalH) {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const pic = (s.pictures || []).find(p => p.id === id);
    if (!pic) return;
    if (blockIfProtected("Không thể đổi ảnh")) return;
    const nw = Number(naturalW) > 0 ? Number(naturalW) : 320;
    const nh = Number(naturalH) > 0 ? Number(naturalH) : 200;
    const k = Math.min(1, 320 / nw, 240 / nh);
    pushHistory("Đổi ảnh");
    pic.src = src;
    pic.name = name || pic.name;
    pic.w = Math.max(24, Math.round(nw * k));
    pic.h = Math.max(24, Math.round(nh * k));
    pic.dx = 0;
    pic.dy = 0;
    pic.naturalW = nw;
    pic.naturalH = nh;
    markDirty();
    render();
    notify.toast("ok", "Đã đổi ảnh", pic.name, { id: "sheet-picture", duration: 2000 });
}

/** Khôi phục kích thước gốc (Picture Tools ▸ Kích thước gốc). */
export function resetPictureSize(id) {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    const pic = (s.pictures || []).find(p => p.id === id);
    if (!pic) return;
    if (blockIfProtected("Không thể chỉnh ảnh")) return;
    const nw = Number(pic.naturalW) > 0 ? Number(pic.naturalW) : pic.w;
    const nh = Number(pic.naturalH) > 0 ? Number(pic.naturalH) : pic.h;
    const k = Math.min(1, 400 / nw, 300 / nh);
    pushHistory("Kích thước gốc ảnh");
    pic.w = Math.max(24, Math.round(nw * k));
    pic.h = Math.max(24, Math.round(nh * k));
    markDirty();
    render();
    notify.toast("ok", "Đã khôi phục kích thước gốc", `${pic.w}×${pic.h}`, { id: "sheet-picture", duration: 1800 });
}

export function removePicture(id) {
    const s = getActiveSheet(state.workbook);
    if (!s || !Array.isArray(s.pictures)) return;
    if (blockIfProtected("Không thể xóa ảnh")) return;
    const i = s.pictures.findIndex(p => p.id === id);
    if (i < 0) return;
    pushHistory("Xóa ảnh");
    s.pictures.splice(i, 1);
    if (state.selectedPictureId === id) {
        state.selectedPictureId = null;
        H.hideContextualTab?.("picturetools");
    }
    markDirty();
    render();
    notify.toast("ok", "Đã xóa ảnh", null, { id: "sheet-picture", duration: 1600 });
}

/** HTML box ảnh (dùng chung cho layer chính + pane split). */
function pictureBoxHtml(pic, view = {}) {
    const s = getActiveSheet(state.workbook);
    const offX = view.offX || 0;
    const offY = view.offY || 0;
    const interactive = view.interactive !== false;
    const zoom = state.zoom || 1;
    let anchor = { row: 0, col: 0 };
    try { anchor = parseAddr(pic.anchor); } catch { /* A1 */ }
    const r = Math.max(0, Math.min(s.rows - 1, anchor.row));
    const c = Math.max(0, Math.min(s.cols - 1, anchor.col));
    const { x, y } = cellOffset(s, r, c);
    const left = x + floatDx(pic) * zoom - offX;
    const top = y + floatDy(pic) * zoom - offY;
    const w = Math.max(24, pic.w * zoom);
    const h = Math.max(24, pic.h * zoom);
    const selected = interactive && state.selectedPictureId === pic.id;
    const handles = selected ? floatingHandlesHtml() : "";
    const del = interactive
        ? `<button type="button" class="pic-del" data-del-pic="${esc(pic.id)}" title="Xóa ảnh">${DELETE_ICON}</button>`
        : "";
    return `<div class="picture-box${selected ? " selected" : ""}" data-pic-id="${esc(pic.id)}"
        style="left:${Math.round(left)}px;top:${Math.round(top)}px;width:${Math.round(w)}px;height:${Math.round(h)}px">
        <img src="${esc(pic.src)}" alt="${esc(pic.name)}" draggable="false">
        ${del}
        ${handles}
    </div>`;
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
        H.hideContextualTab?.("picturetools");
    }
    let html = "";
    for (const pic of pictures) {
        try { html += pictureBoxHtml(pic); } catch { /* bỏ qua ảnh lỗi */ }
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
        img.onload = () => {
            if (state.selectedPictureId) changePicture(state.selectedPictureId, src, file.name, img.naturalWidth, img.naturalHeight);
            else addPicture(src, file.name, img.naturalWidth, img.naturalHeight);
        };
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
    renderPictures();
    H.showContextualTab?.("picturetools");
});

$("btnPicChange")?.addEventListener("click", () => {
    $("picFileInput")?.click();
});
$("btnPicReset")?.addEventListener("click", () => {
    if (state.selectedPictureId) resetPictureSize(state.selectedPictureId);
});
$("btnPicDelete")?.addEventListener("click", () => {
    if (state.selectedPictureId) removePicture(state.selectedPictureId);
});

wireFloating({
    layer: $("pictureLayer"),
    boxSel: ".picture-box",
    selAttr: "data-pic-id",
    getObject: (id) => {
        const s = getActiveSheet(state.workbook);
        return s ? (s.pictures || []).find(p => p.id === id) || null : null;
    },
    guard: () => !blockIfProtected("Không thể chỉnh ảnh"),
    history: (label) => pushHistory(label),
    histMove: "Di chuyển ảnh",
    histResize: "Đổi kích thước ảnh",
    rerender: renderPictures,
    done: () => markDirty(),
    getZoom: () => state.zoom || 1,
    minW: 24,
    minH: 24
});

document.addEventListener("mousedown", (e) => {
    if (!state.selectedPictureId) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(".picture-box")) return;
    state.selectedPictureId = null;
    renderPictures();
    H.hideContextualTab?.("picturetools");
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

/** Bản sao ảnh vào pane split (không tương tác, dịch theo pane). */
export function renderPanePictures(paneEl, offX, offY) {
    const objs = paneEl?.querySelector?.(".split-objs");
    if (!objs) return;
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) {
        objs.innerHTML = "";
        return;
    }
    let html = "";
    for (const pic of s.pictures || []) {
        try { html += pictureBoxHtml(pic, { offX: offX || 0, offY: offY || 0, interactive: false }); } catch { /* bỏ qua ảnh lỗi */ }
    }
    objs.innerHTML = html;
}
H.renderPanePictures = renderPanePictures;
