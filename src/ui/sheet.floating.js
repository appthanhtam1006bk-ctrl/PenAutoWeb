// ============================================================
// PenAutoWeb — Sheet IDE: Floating objects — kéo thả & resize (v3.102.0)
// ------------------------------------------------------------
// Module chung cho mọi đối tượng nổi (biểu đồ, ảnh):
//   · mô hình dx/dy = độ lệch pixel (tại zoom 1) so với góc ô anchor;
//   · kéo thân đối tượng → di chuyển (dx/dy);
//   · kéo 8 handle (nw/n/ne/e/se/s/sw/w) → đổi kích thước (w/h,
//     handle phía tây/bắc điều chỉnh luôn dx/dy để giữ mép đối diện).
// Không import module nào khác → thuần logic, test được trực tiếp.
// ============================================================

const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

const CURSORS = {
    nw: "nwse-resize", se: "nwse-resize",
    ne: "nesw-resize", sw: "nesw-resize",
    n: "ns-resize", s: "ns-resize",
    e: "ew-resize", w: "ew-resize"
};

/**
 * Cộng độ lệch kéo (pixel màn hình) vào đối tượng — chuẩn hóa về zoom 1.
 * @param {{dx?:number, dy?:number}} obj
 * @returns {typeof obj} cùng tham chiếu để tiện chain.
 */
export function applyDragDelta(obj, dxPx, dyPx, zoom = 1) {
    const z = zoom > 0 ? zoom : 1;
    obj.dx = (Number(obj.dx) || 0) + dxPx / z;
    obj.dy = (Number(obj.dy) || 0) + dyPx / z;
    return obj;
}

/**
 * Đổi kích thước theo handle, chuẩn hóa về zoom 1, clamp kích thước tối thiểu.
 * handle "w"/"n" dịch dx/dy để mép đông/nam đứng yên; nếu chạm min thì
 * đẩy ngược dx/dy để mép đối diện vẫn khớp chuột.
 * @param {{w?:number, h?:number, dx?:number, dy?:number}} obj
 * @param {string} handle một trong nw/n/ne/e/se/s/sw/w
 * @returns {typeof obj}
 */
export function applyResizeDelta(obj, handle, dxPx, dyPx, zoom = 1, minW = 24, minH = 24) {
    const z = zoom > 0 ? zoom : 1;
    const dx = dxPx / z;
    const dy = dyPx / z;
    let w = Number(obj.w) || minW;
    let h = Number(obj.h) || minH;
    let ox = Number(obj.dx) || 0;
    let oy = Number(obj.dy) || 0;
    if (handle.includes("e")) w += dx;
    if (handle.includes("w")) { w -= dx; ox += dx; }
    if (handle.includes("s")) h += dy;
    if (handle.includes("n")) { h -= dy; oy += dy; }
    if (handle.includes("w")) {
        if (w < minW) { ox += w - minW; w = minW; }
    } else if (handle.includes("e")) {
        w = Math.max(minW, w);
    }
    if (handle.includes("n")) {
        if (h < minH) { oy += h - minH; h = minH; }
    } else if (handle.includes("s")) {
        h = Math.max(minH, h);
    }
    obj.w = w;
    obj.h = h;
    obj.dx = ox;
    obj.dy = oy;
    return obj;
}

/** HTML 8 handle resize — chỉ render khi đối tượng đang chọn. */
export function floatingHandlesHtml() {
    return HANDLES.map(hd => `<span class="fh fh-${hd}" data-handle="${hd}"></span>`).join("");
}

/** Độ lệch pixel đã chuẩn hóa của đối tượng (mặc định 0). */
export function floatDx(obj) { return Number(obj.dx) || 0; }
export function floatDy(obj) { return Number(obj.dy) || 0; }

/**
 * Gắn kéo thả + resize cho một layer đối tượng nổi.
 * @param {object} opts
 * @param {HTMLElement} opts.layer  layer chứa các box (chartLayer/pictureLayer)
 * @param {string} opts.boxSel      selector box, vd ".chart-box"
 * @param {string} opts.selAttr     thuộc tính chứa id, vd "data-id"
 * @param {(id:string)=>object|null} opts.getObject tìm model theo id
 * @param {()=>boolean} [opts.guard] false → chặn thao tác (sheet bảo vệ)
 * @param {(label:string)=>void} opts.history pushHistory — gọi 1 lần khi bắt đầu dịch chuyển thật
 * @param {string} opts.histMove   nhãn undo cho di chuyển
 * @param {string} opts.histResize nhãn undo cho resize
 * @param {()=>void} opts.rerender vẽ lại layer (live preview)
 * @param {()=>void} opts.done     gọi khi kết thúc có thay đổi (markDirty)
 * @param {()=>number} opts.getZoom
 * @param {number} [opts.minW]
 * @param {number} [opts.minH]
 */
export function wireFloating(opts) {
    const {
        layer, boxSel, selAttr,
        getObject, guard,
        history, histMove = "Di chuyển", histResize = "Đổi kích thước",
        rerender, done, getZoom = () => 1,
        minW = 24, minH = 24
    } = opts;
    if (!layer) return;

    layer.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return;
        const target = e.target instanceof Element ? e.target : null;
        const handleEl = target?.closest(".fh");
        const box = target?.closest(boxSel);
        if (!box) return;
        if (!handleEl && target?.closest("button")) return; // nút xóa/đổi ảnh
        e.stopPropagation();
        e.preventDefault();
        const obj = getObject(box.getAttribute(selAttr));
        if (!obj) return;
        if (guard && !guard()) return;

        const mode = handleEl ? "resize" : "move";
        const handle = handleEl ? (handleEl.dataset.handle || "se") : null;
        const zoom = getZoom() || 1;
        const startX = e.clientX;
        const startY = e.clientY;
        let lastX = startX;
        let lastY = startY;
        let started = false;
        let moved = false;

        const onMove = (ev) => {
            const dxPx = ev.clientX - lastX;
            const dyPx = ev.clientY - lastY;
            lastX = ev.clientX;
            lastY = ev.clientY;
            if (!started) {
                if (Math.abs(ev.clientX - startX) < 3 && Math.abs(ev.clientY - startY) < 3) return;
                started = true;
                history(mode === "move" ? histMove : histResize);
            }
            if (mode === "move") applyDragDelta(obj, dxPx, dyPx, zoom);
            else applyResizeDelta(obj, handle, dxPx, dyPx, zoom, minW, minH);
            moved = true;
            rerender();
        };
        const onUp = () => {
            document.removeEventListener("mousemove", onMove);
            document.removeEventListener("mouseup", onUp);
            document.body.style.cursor = "";
            if (moved) done();
        };
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);
        document.body.style.cursor = handleEl ? (CURSORS[handle] || "move") : "move";
    });
}
