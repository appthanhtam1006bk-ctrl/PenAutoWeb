// ============================================================
// PenAutoWeb Sheet IDE — Borders (borders UI · color popup · border gallery) (v3.20.5 · P4)
// ============================================================

import {
    createWorkbook, normalizeWorkbook, findSheet, getActiveSheet,
    getDataSheets, addSheet, removeSheet, renameSheet,
    setActiveSheet, checkSoftCaps,
    addNamedRange, removeNamedRange, listNamedRanges, resolveNamedRange,
    addMerge, removeMerge, findMergeAt,
    setComment, removeComment, getComment,
    setValidation, removeValidation, getValidation, validateValue,
    addConditionalFormat, removeConditionalFormat, getFormatsForCell,
    BORDER_STYLES, BORDER_EDGES,
    applyBorders, getBorder, borderStyleForCell,
    clearBorder, clearAllBorders,
    hideRows, showRows, hideCols, showCols,
    isRowHidden, isColHidden,
    setFreeze, isRowFrozen, isColFrozen,
    setPrintArea, clearPrintArea,
    getVisibleRowCount, getVisibleColCount
} from "../core/table/workbook.js";
import {
    getCellAt, setCellAt,
    insertRow, insertCol, deleteRow, deleteCol
} from "../core/table/sparse.js";
import { makeAddr, parseAddr, numToCol, colToNum, parseRange } from "../core/table/addr.js";
import { parseClipboard, toTSV, toHTML } from "../core/table/clipboard.js";
import { isFormula, evaluateFormula, FERR, listFunctions } from "../core/table/formula.js";
import { readXLSX, writeXLSX, isXlsxAvailable } from "../core/table/xlsx.js";
import { MSG } from "../shared/constants.js";
import { notify } from "../shared/notify.js";
import {
  $,
  EDGE_MODE_LABELS,
  clamp,
  esc,
  getFormat,
  setFormat,
  state
} from "./sheet.core.js";
import {
  clearExtras,
  getSelectionRange,
  render
} from "./sheet.render.js";
import {
  markDirty,
  pushHistory
} from "./sheet.history.js";
import {
  forEachSelectedCell
} from "./sheet.clipboard.js";
import {
  commitEdit
} from "./sheet.edit.js";

// ============================================================
// BORDERS UI
// ============================================================
function ensureBorderDialog() {
    if ($("borderDialog")) return;
    var dlg = document.createElement("div");
    dlg.className = "dialog";
    dlg.id = "borderDialog";
    dlg.hidden = true;
    var styleOpts = BORDER_STYLES.filter(function(s) { return s !== "none"; }).map(function(s) {
        return '<option value="' + s + '">' + s + '</option>';
    }).join("");
    var edgeOpts = Object.entries(EDGE_MODE_LABELS).map(function(e) {
        return '<option value="' + e[0] + '">' + e[1] + '</option>';
    }).join("");
    dlg.innerHTML =
        '<div class="dialog-card" style="min-width:420px;max-width:480px;">' +
            '<div class="dialog-title">' +
                '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" style="vertical-align:-3px;margin-right:6px;">' +
                    '<rect x="1" y="1" width="14" height="14" rx="1" stroke="currentColor" stroke-width="1.5"/>' +
                    '<line x1="8" y1="1" x2="8" y2="15" stroke="currentColor" stroke-width="1"/>' +
                    '<line x1="1" y1="8" x2="15" y2="8" stroke="currentColor" stroke-width="1"/>' +
                '</svg>' +
                'Borders' +
            '</div>' +
            '<div style="display:flex;gap:16px;">' +
                '<div style="flex:1;">' +
                    '<div class="dialog-label">Preset</div>' +
                    '<div style="display:flex;gap:4px;margin-bottom:10px;">' +
                        '<button class="tb-btn bd-preset" data-bd-preset="none" style="flex:1;">None</button>' +
                        '<button class="tb-btn bd-preset" data-bd-preset="outline" style="flex:1;">Outline</button>' +
                        '<button class="tb-btn bd-preset" data-bd-preset="inside" style="flex:1;">Inside</button>' +
                    '</div>' +
                    '<div class="dialog-label">Line Style</div>' +
                    '<div id="bdStyleList" style="max-height:120px;overflow-y:auto;border:1px solid var(--border-2);border-radius:4px;margin-bottom:10px;"></div>' +
                    '<div class="dialog-label">Line Color</div>' +
                    '<div style="display:flex;align-items:center;gap:6px;">' +
                        '<input type="color" id="bdColor" value="#334155" style="width:36px;height:28px;padding:2px;border:1px solid var(--border-2);border-radius:4px;background:var(--bg-input);cursor:pointer;">' +
                        '<span id="bdColorHex" style="font-size:11px;color:var(--text-3);font-family:ui-monospace,monospace;">#334155</span>' +
                    '</div>' +
                '</div>' +
                '<div style="flex:0 0 140px;">' +
                    '<div class="dialog-label">Border</div>' +
                    '<div id="bdPreview" style="position:relative;width:140px;height:100px;border:1px solid var(--border-2);border-radius:4px;background:var(--bg-input);margin-bottom:6px;"></div>' +
                    '<div id="bdPreviewLabel" style="font-size:10px;color:var(--text-3);text-align:center;">Click edges to toggle</div>' +
                '</div>' +
            '</div>' +
            '<div class="dialog-note" id="bdNote" style="margin-top:10px;"></div>' +
            '<div class="dialog-actions" style="margin-top:12px;">' +
                '<button class="tb-btn" id="bdCancel">Cancel</button>' +
                '<button class="tb-btn danger" id="bdClear">Clear</button>' +
                '<button class="tb-btn primary" id="bdApply">OK</button>' +
            '</div>' +
        '</div>';
    document.body.appendChild(dlg);
    $("bdCancel").onclick = function() { $("borderDialog").hidden = true; };
    $("bdClear").onclick = clearBorderSelection;
    $("bdApply").onclick = applyBorderFromDialog;
    $("bdColor").addEventListener("input", function(e) { $("bdColorHex").textContent = e.target.value; });
    $("borderDialog").addEventListener("click", function(e) { if (e.target === $("borderDialog")) $("borderDialog").hidden = true; });
    var bdState = { top: false, bottom: false, left: false, right: false, style: "thin", color: "#334155" };
    function renderBdPreview() {
        var p = $("bdPreview");
        if (!p) return;
        var s = bdState.style;
        var w = s === "thick" ? 3 : s === "medium" ? 2 : 1;
        var st = s === "double" ? "double" : s === "dashed" ? "dashed" : s === "dotted" ? "dotted" : "solid";
        var c = bdState.color;
        p.innerHTML =
            '<div style="position:absolute;top:0;left:0;right:0;height:6px;cursor:pointer;' + (bdState.top ? 'border-top:' + w + 'px ' + st + ' ' + c + ';' : '') + '" data-bd-edge="top"></div>' +
            '<div style="position:absolute;bottom:0;left:0;right:0;height:6px;cursor:pointer;' + (bdState.bottom ? 'border-bottom:' + w + 'px ' + st + ' ' + c + ';' : '') + '" data-bd-edge="bottom"></div>' +
            '<div style="position:absolute;top:0;bottom:0;left:0;width:6px;cursor:pointer;' + (bdState.left ? 'border-left:' + w + 'px ' + st + ' ' + c + ';' : '') + '" data-bd-edge="left"></div>' +
            '<div style="position:absolute;top:0;bottom:0;right:0;width:6px;cursor:pointer;' + (bdState.right ? 'border-right:' + w + 'px ' + st + ' ' + c + ';' : '') + '" data-bd-edge="right"></div>' +
            '<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font-size:10px;color:var(--text-3);">Preview</div>';
        p.querySelectorAll("[data-bd-edge]").forEach(function(el) {
            el.onclick = function() {
                var edge = el.dataset.bdEdge;
                bdState[edge] = !bdState[edge];
                renderBdPreview();
            };
        });
    }
    function renderBdStyleList() {
        var list = $("bdStyleList");
        if (!list) return;
        list.innerHTML = EXCEL_LINE_STYLES.map(function(ls) {
            var active = bdState.style === ls.style ? " active" : "";
            var lineType = ls.style === "double" ? "double" : ls.style === "dashed" ? "dashed" : ls.style === "dotted" ? "dotted" : "solid";
            return '<div class="bgal-style-row' + active + '" data-bd-style="' + ls.style + '" style="padding:3px 6px;">' +
                '<span class="bgal-style-preview"><i style="display:block;width:100%;border-top:' + ls.width + 'px ' + lineType + ' ' + bdState.color + '"></i></span>' +
                '<span class="bgal-style-name">' + ls.name + '</span>' +
            '</div>';
        }).join("");
        list.querySelectorAll("[data-bd-style]").forEach(function(el) {
            el.onclick = function() {
                bdState.style = el.dataset.bdStyle;
                renderBdStyleList();
                renderBdPreview();
            };
        });
    }
    function setBdPreset(preset) {
        bdState.top = preset === "outline" || preset === "inside";
        bdState.bottom = preset === "outline" || preset === "inside";
        bdState.left = preset === "outline" || preset === "inside";
        bdState.right = preset === "outline" || preset === "inside";
        renderBdPreview();
    }
    dlg.querySelectorAll(".bd-preset").forEach(function(el) {
        el.onclick = function() { setBdPreset(el.dataset.bdPreset); };
    });
    dlg._bdState = bdState;
    dlg._renderBdPreview = renderBdPreview;
    dlg._renderBdStyleList = renderBdStyleList;
}
function openBorderDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) {
        notify.toast("warn", "Không sửa được viền", "Sheet read-only", { id: "sheet-border" });
        return;
    }
    ensureBorderDialog();
    const { r1, r2, c1, c2 } = getSelectionRange();
    const count = (r2 - r1 + 1) * (c2 - c1 + 1);
    const focusBorder = getBorder(s, r1, c1);
    const dlg = $("borderDialog");
    const bdState = dlg._bdState;
    if (focusBorder) {
        bdState.top = !!focusBorder.top;
        bdState.bottom = !!focusBorder.bottom;
        bdState.left = !!focusBorder.left;
        bdState.right = !!focusBorder.right;
        for (const edge of BORDER_EDGES) {
            if (focusBorder[edge]) {
                bdState.style = focusBorder[edge].style;
                bdState.color = focusBorder[edge].color;
                break;
            }
        }
    } else {
        bdState.top = bdState.bottom = bdState.left = bdState.right = false;
    }
    $("bdColor").value = bdState.color;
    $("bdColorHex").textContent = bdState.color;
    dlg._renderBdStyleList();
    dlg._renderBdPreview();
    const rangeLabel = count === 1 ? makeAddr(r1, c1) : `${makeAddr(r1, c1)}:${makeAddr(r2, c2)} (${count} ô)`;
    $("bdNote").textContent = `Apply to: ${rangeLabel}`;
    $("bdNote").className = "dialog-note";
    $("borderDialog").hidden = false;
}
function applyBorderFromDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const dlg = $("borderDialog");
    const bdState = dlg._bdState;
    const { r1, r2, c1, c2 } = getSelectionRange();
    const rangeRef = (r1 === r2 && c1 === c2) ? makeAddr(r1, c1) : `${makeAddr(r1, c1)}:${makeAddr(r2, c2)}`;
    const edges = [];
    if (bdState.top) edges.push("top");
    if (bdState.bottom) edges.push("bottom");
    if (bdState.left) edges.push("left");
    if (bdState.right) edges.push("right");
    if (edges.length === 0) {
        clearBorderSelection();
        return;
    }
    const edgeMode = edges.length === 4 ? "all" : edges.length === 1 ? edges[0] : "custom";
    pushHistory(`Viền ${edgeMode} ${bdState.style}`);
    try {
        applyBorders(s, rangeRef, edgeMode, bdState.style, bdState.color);
        markDirty();
        render();
        notify.toast("ok", "Đã áp dụng viền", `${edges.join(", ")} · ${bdState.style} ${bdState.color} · ${rangeRef}`, { id: "sheet-border", duration: 2500 });
        $("borderDialog").hidden = true;
    } catch (e) {
        $("bdNote").textContent = "Lỗi: " + e.message;
        $("bdNote").className = "dialog-note err";
    }
}
function clearBorderSelection() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    pushHistory("Xóa viền vùng");
    for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) clearBorder(s, makeAddr(r, c));
    }
    markDirty();
    render();
    notify.toast("ok", "Đã xóa viền vùng", `${makeAddr(r1, c1)}:${makeAddr(r2, c2)}`, { id: "sheet-border-clear", duration: 2000 });
    $("borderDialog").hidden = true;
}
function clearBorderAtCursor() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { r, c } = state.selection.focus;
    pushHistory("Xóa viền ô");
    clearBorder(s, makeAddr(r, c));
    markDirty();
    render();
    notify.toast("ok", "Đã xóa viền ô", makeAddr(r, c), { id: "sheet-border-clear", duration: 2000 });
}





// ============================================================
// EXCEL — POPUP CHUNG + BẢNG MÀU + GALLERY VIỀN
// Không sửa sheet.html: nút màu/viền có sẵn được “nâng cấp” qua JS.
// ============================================================
let _popEl = null;
let _popClose = null;
function closePopup() {
    if (_popEl) { _popEl.remove(); _popEl = null; }
    if (_popClose) { document.removeEventListener("mousedown", _popClose); _popClose = null; }
}
function openPopup(html, x, y) {
    closePopup();
    const el = document.createElement("div");
    el.className = "pop-menu";
    el.innerHTML = html;
    document.body.appendChild(el);
    const mw = el.offsetWidth || 240, mh = el.offsetHeight || 200;
    el.style.left = clamp(x, 4, Math.max(4, window.innerWidth - mw - 4)) + "px";
    el.style.top = clamp(y, 4, Math.max(4, window.innerHeight - mh - 4)) + "px";
    _popEl = el;
    setTimeout(() => {
        _popClose = (ev) => { if (_popEl && !_popEl.contains(ev.target)) closePopup(); };
        document.addEventListener("mousedown", _popClose);
    }, 0);
    return el;
}
// Bảng màu theme Office giống Excel: 10 cột × 6 hàng (tint → shade)
const THEME_COLORS = (() => {
    const base = [
        "#FFFFFF", "#000000", "#E7E6E6", "#44546A", "#4472C4",
        "#ED7D31", "#A5A5A5", "#FFC000", "#70AD47", "#FF0000"
    ];
    const tint = (hex, amount) => {
        const n = parseInt(hex.slice(1), 16);
        const r = Math.min(255, ((n >> 16) & 255) + Math.round(((255 - ((n >> 16) & 255)) * amount)));
        const g = Math.min(255, ((n >> 8) & 255) + Math.round(((255 - ((n >> 8) & 255)) * amount)));
        const b = Math.min(255, (n & 255) + Math.round(((255 - (n & 255)) * amount)));
        return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
    };
    const shade = (hex, amount) => {
        const n = parseInt(hex.slice(1), 16);
        const r = Math.round(((n >> 16) & 255) * (1 - amount));
        const g = Math.round(((n >> 8) & 255) * (1 - amount));
        const b = Math.round((n & 255) * (1 - amount));
        return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
    };
    return [
        base,
        base.map(h => tint(h, 0.80)),
        base.map(h => tint(h, 0.60)),
        base.map(h => tint(h, 0.40)),
        base.map(h => shade(h, 0.25)),
        base.map(h => shade(h, 0.50))
    ];
})();
const STANDARD_COLORS = ["#C00000", "#FF0000", "#FF9900", "#FFFF00", "#92D050", "#00B050", "#00B0F0", "#0070C0", "#002060", "#7030A0"];
function pushRecentColor(hex) {
    hex = String(hex).toUpperCase();
    state.recentColors = [hex, ...(state.recentColors || []).filter(c => c !== hex)].slice(0, 10);
}
function pickNativeColor(initial, cb) {
    // Fallback "More Colors…" — chỉ chốt khi đóng picker (tránh spam undo khi kéo chọn)
    const inp = document.createElement("input");
    inp.type = "color";
    inp.value = /^#[0-9a-fA-F]{6}$/.test(initial || "") ? initial : "#000000";
    inp.style.cssText = "position:fixed;left:0;top:0;width:4px;height:4px;opacity:0;pointer-events:none";
    document.body.appendChild(inp);
    inp.addEventListener("change", () => { cb(inp.value); setTimeout(() => inp.remove(), 0); }, { once: true });
    inp.addEventListener("blur", () => setTimeout(() => inp.remove(), 5000));
    inp.click();
}
function openColorPopup(kind, anchorEl, onPick) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const titles = { text: "Màu chữ", fill: "Màu nền", line: "Màu viền" };
    const autoLabel = kind === "fill" ? "Không tô (No Fill)" : kind === "line" ? "Tự động (đen)" : "Tự động";
    const cur = kind === "text"
        ? (getFormat(s, state.selection.focus.r, state.selection.focus.c)?.color || "")
        : kind === "fill"
            ? (getFormat(s, state.selection.focus.r, state.selection.focus.c)?.bg || "")
            : (state.borderLine.color || "#000000");
    const sw = (hex) => `<span class="pal-swatch${cur.toUpperCase() === hex.toUpperCase() ? " sel" : ""}" data-hex="${hex}" title="${hex}" style="background:${hex}"></span>`;
    let html = `<div class="pop-title">${titles[kind] || "Màu"}</div>
        <div class="pal-auto" data-hex="">${kind === "fill" ? "▨" : "A"} ${autoLabel}</div>
        <div class="pop-sub">Theme Colors</div>
        <div class="pal-grid">${THEME_COLORS.map(row => row.map(sw).join("")).join("")}</div>
        <div class="pop-sub">Standard Colors</div>
        <div class="pal-std">${STANDARD_COLORS.map(sw).join("")}</div>`;
    if ((state.recentColors || []).length) {
        html += `<div class="pop-sub">Dùng gần đây</div><div class="pal-std">${state.recentColors.map(sw).join("")}</div>`;
    }
    html += `<div class="pal-more" data-more="1">🎨 Thêm màu…</div>`;
    const r = anchorEl.getBoundingClientRect();
    const el = openPopup(html, r.left, r.bottom + 4);
    el.querySelectorAll(".pal-swatch").forEach(sp => {
        sp.addEventListener("click", () => {
            const hex = sp.dataset.hex;
            pushRecentColor(hex);
            closePopup();
            onPick(hex);
        });
    });
    const auto = el.querySelector(".pal-auto");
    if (auto) auto.addEventListener("click", () => {
        closePopup();
        onPick(kind === "line" ? "#000000" : "");
    });
    const more = el.querySelector("[data-more]");
    if (more) more.addEventListener("click", () => {
        closePopup();
        pickNativeColor(cur || "#000000", (hex) => {
            pushRecentColor(hex);
            onPick(hex);
        });
    });
}
function applyFontColor(hex) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    pushHistory(hex ? `Màu chữ ${hex}` : "Màu chữ tự động");
    forEachSelectedCell((r, c) => setFormat(s, r, c, { color: hex }));
    markDirty();
    render();
}
function applyFillColor(hex) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    pushHistory(hex ? `Màu nền ${hex}` : "Bỏ màu nền");
    forEachSelectedCell((r, c) => setFormat(s, r, c, { bg: hex }));
    markDirty();
    render();
}
// Gallery viền kiểu Excel: preset 1-click + “Thick/Double/Top+Bottom” + Draw Borders.
// Mỗi preset: [modes, label, edges vẽ icon, styleOverride (null = dùng nét hiện tại)]
const BORDER_PRESETS = [
    [["bottom"], "Bottom Border", ["bottom"], null],
    [["top"], "Top Border", ["top"], null],
    [["left"], "Left Border", ["left"], null],
    [["right"], "Right Border", ["right"], null],
    [["none"], "No Border", [], null],
    [["all"], "All Borders", ["top", "right", "bottom", "left"], null],
    [["outer"], "Outside Borders", ["top", "right", "bottom", "left"], null],
    [["outer"], "Thick Outside Borders", ["top", "right", "bottom", "left"], "thick"],
    [["bottom"], "Bottom Double Border", ["bottom"], "double"],
    [["bottom"], "Thick Bottom Border", ["bottom"], "thick"],
    [["top", "bottom"], "Top and Bottom Border", ["top", "bottom"], null],
    [["top", "bottom"], "Top and Thick Bottom Border", ["top", "bottom"], "thick"],
    [["top", "bottom"], "Top and Double Bottom Border", ["top", "bottom"], "double"],
];
function borderIcon(edges, style, color) {
    // Icon lưới chấm + nét viền như Excel
    const w = style === "thick" ? 3 : style === "double" ? 3 : 2;
    const st = style === "double" ? "double" : "solid";
    const lines = edges.map(e => {
        const prop = e === "top" ? "border-top" : e === "right" ? "border-right"
            : e === "bottom" ? "border-bottom" : "border-left";
        return `<i class="bpe-${e}" style="${prop}:${w}px ${st} ${color}"></i>`;
    }).join("");
    return `<span class="bprev-ex">${lines || "<i>∅</i>"}</span>`;
}
function openBorderGallery(anchorEl) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const bl = state.borderLine;
    const items = BORDER_PRESETS.map(([modes, label, edges, st], i) => {
        const style = st || bl.style;
        return `<div class="bgal-item" data-preset="${i}" title="${label} — ${style} ${bl.color}">${borderIcon(edges, style, bl.color)}<span class="bgal-label">${label}</span></div>`;
    }).join("");
    const styleOpts = BORDER_STYLES.filter(x => x !== "none").map(x =>
        `<option value="${x}"${bl.style === x ? " selected" : ""}>${x}</option>`).join("");
    const drawing = state.drawing;
    const html = `<div class="pop-title">Borders</div>
        <div class="bgal-list">${items}</div>
        <div class="pop-sub">Draw Borders</div>
        <div class="bgal-item${drawing?.mode === "draw" ? " active" : ""}" data-draw="draw" title="Kéo để vẽ viền ngoài từng ô"><span class="bprev-ex">✏️</span><span class="bgal-label">Draw Border${drawing?.mode === "draw" ? " ✓" : ""}</span></div>
        <div class="bgal-item${drawing?.mode === "grid" ? " active" : ""}" data-draw="grid" title="Kéo để vẽ viền tất cả các ô"><span class="bprev-ex">▦</span><span class="bgal-label">Draw Border Grid${drawing?.mode === "grid" ? " ✓" : ""}</span></div>
        <div class="bgal-item${drawing?.mode === "erase" ? " active" : ""}" data-draw="erase" title="Kéo để tẩy viền"><span class="bprev-ex">🧽</span><span class="bgal-label">Erase Border${drawing?.mode === "erase" ? " ✓" : ""}</span></div>
        <div class="bgal-row"><label>Màu nét:</label><span class="bgal-lineswatch" id="bgColorSw" title="${esc(bl.color)}" style="background:${bl.color}"></span><span class="bgal-hex">${esc(bl.color)}</span></div>
        <div class="bgal-row"><label>Kiểu nét:</label><select id="bgStyle">${styleOpts}</select></div>
        <div class="bgal-more" data-more="1">More Borders…</div>`;
    const r = anchorEl.getBoundingClientRect();
    const el = openPopup(html, r.left, r.bottom + 4);
    el.querySelectorAll("[data-preset]").forEach(it => {
        it.addEventListener("click", () => {
            const [modes, , , st] = BORDER_PRESETS[parseInt(it.dataset.preset, 10)];
            closePopup();
            applyBorderPreset(modes, st);
        });
    });
    el.querySelectorAll("[data-draw]").forEach(it => {
        it.addEventListener("click", () => {
            const mode = it.dataset.draw;
            closePopup();
            if (state.drawing?.mode === mode) stopDrawBorder();
            else startDrawBorder(mode);
        });
    });
    el.querySelector("#bgStyle")?.addEventListener("change", (e) => {
        state.borderLine.style = e.target.value;
    });
    el.querySelector("#bgColorSw")?.addEventListener("click", () => {
        openColorPopup("line", el.querySelector("#bgColorSw"), (hex) => {
            state.borderLine.color = hex;
            openBorderGallery(anchorEl);
        });
    });
    el.querySelector("[data-more]")?.addEventListener("click", () => {
        closePopup();
        openBorderDialog();
    });
}





// ============================================================
// EXCEL BORDER GALLERY — 2-col grid + Line Color + Line Style
// ============================================================
const EXCEL_BORDER_COLORS = [
    "#000000","#434343","#666666","#999999","#cccccc","#ffffff",
    "#ff0000","#ff6600","#ffff00","#99ff00","#00ff00","#00ff99",
    "#00ffff","#0099ff","#0000ff","#9900ff","#ff00ff","#ff0099",
    "#990000","#994400","#999900","#449900","#009900","#009944",
    "#009999","#004499","#000099","#440099","#990099","#990044"
];
const EXCEL_LINE_STYLES = [
    { name: "Thin",        style: "thin",     width: 1 },
    { name: "Medium",       style: "medium",    width: 2 },
    { name: "Thick",        style: "thick",    width: 3 },
    { name: "Double",       style: "double",   width: 3 },
    { name: "Dashed",       style: "dashed",   width: 1 },
    { name: "Dotted",       style: "dotted",   width: 1 },
    { name: "Dash Dot",     style: "dashDot",  width: 1 },
    { name: "Medium Dash",  style: "mediumDashed", width: 2 },
];
function applyQuickBorder() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const { r1, r2, c1, c2 } = getSelectionRange();
    const rangeRef = (r1 === r2 && c1 === c2) ? makeAddr(r1, c1) : `${makeAddr(r1, c1)}:${makeAddr(r2, c2)}`;
    pushHistory("Viền dưới nhanh");
    try {
        applyBorders(s, rangeRef, "bottom", state.borderLine.style, state.borderLine.color);
        markDirty();
        render();
        notify.toast("ok", "Đã áp dụng viền dưới", rangeRef, { id: "sheet-border", duration: 1500 });
    } catch (e) {
        notify.toast("error", "Lỗi viền", e.message, { id: "sheet-border" });
    }
}
function openExcelBorderGallery(anchorEl) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const bl = state.borderLine;
    const presets = [
        { edges: [], label: "Không viền", mode: "none" },
        { edges: ["bottom"], label: "Viền dưới", mode: "bottom" },
        { edges: ["top"], label: "Viền trên", mode: "top" },
        { edges: ["left"], label: "Viền trái", mode: "left" },
        { edges: ["right"], label: "Viền phải", mode: "right" },
        { edges: ["top","bottom","left","right"], label: "Tất cả", mode: "all" },
        { edges: ["top","bottom","left","right"], label: "Ngoài", mode: "outer" },
        { edges: ["top","bottom","left","right"], label: "Hộp dày", mode: "outer", style: "thick" },
        { edges: ["bottom"], label: "Dưới đôi", mode: "bottom", style: "double" },
        { edges: ["bottom"], label: "Dưới dày", mode: "bottom", style: "thick" },
        { edges: ["top","bottom"], label: "Trên & dưới", mode: "topbottom" },
        { edges: ["top","bottom"], label: "Trên & dưới dày", mode: "topbottom", style: "thick" },
        { edges: ["top","bottom"], label: "Trên & dưới đôi", mode: "topbottom", style: "double" },
        { edges: ["horizontal"], label: "Ngang", mode: "horizontal" },
        { edges: ["vertical"], label: "Dọc", mode: "vertical" },
    ];
    const presetItems = presets.map((p, i) => {
        const st = p.style || bl.style;
        return `<div class="bgal-excel-item" data-preset="${i}" title="${p.label}">${borderIcon(p.edges, st, bl.color)}<span class="bgal-excel-label">${p.label}</span></div>`;
    }).join("");
    const colorCells = EXCEL_BORDER_COLORS.map(function(c) {
        var active = bl.color === c ? " active" : "";
        return '<div class="bgal-color-cell' + active + '" data-color="' + c + '" style="background:' + c + '" title="' + c + '"></div>';
    }).join("");
    var lineStyleMap = { "double": "double", "dashed": "dashed", "dotted": "dotted" };
    var defaultLineStyle = "solid";
    const styleRows = EXCEL_LINE_STYLES.map(function(ls) {
        var active = bl.style === ls.style ? " active" : "";
        var lineType = lineStyleMap[ls.style] || defaultLineStyle;
        return '<div class="bgal-style-row' + active + '" data-style="' + ls.style + '" title="' + ls.name + '">' +
            '<span class="bgal-style-preview"><i style="display:block;width:100%;border-top:' + ls.width + 'px ' + lineType + ' ' + bl.color + '"></i></span>' +
            '<span class="bgal-style-name">' + ls.name + '</span>' +
        '</div>';
    }).join("");
    const drawing = state.drawing;
    function drawItem(mode, icon, label) {
        var active = drawing && drawing.mode === mode ? " active" : "";
        var check = drawing && drawing.mode === mode ? " ✓" : "";
        return '<div class="bgal-excel-item' + active + '" data-draw="' + mode + '" title="' + label + '">' +
            '<span class="bprev-ex">' + icon + '</span>' +
            '<span class="bgal-excel-label">' + label + check + '</span></div>';
    }
    function moreItem() {
        return '<div class="bgal-excel-item" data-more="1" title="Mở hộp thoại viền chi tiết">' +
            '<span class="bprev-ex">⚙️</span>' +
            '<span class="bgal-excel-label">More Borders…</span></div>';
    }
    const html = '<div class="pop-title">Borders</div>' +
        '<div class="bgal-excel-grid">' + presetItems + '</div>' +
        '<div class="pop-sub">Draw Borders</div>' +
        '<div class="bgal-excel-grid" style="grid-template-columns:1fr 1fr;">' +
            drawItem("draw", "✏️", "Kéo để vẽ viền ngoài từng ô") +
            drawItem("grid", "▦", "Kéo để vẽ viền tất cả các ô") +
            drawItem("erase", "🧽", "Kéo để tẩy viền") +
            moreItem() +
        '</div>' +
        '<div class="pop-sub">Line Color</div>' +
        '<div class="bgal-color-palette">' + colorCells + '</div>' +
        '<div class="pop-sub">Line Style</div>' +
        '<div class="bgal-style-palette">' + styleRows + '</div>';
    const r = anchorEl.getBoundingClientRect();
    const el = openPopup(html, r.left, r.bottom + 4);
    el.querySelectorAll("[data-preset]").forEach(it => {
        it.addEventListener("click", () => {
            const p = presets[parseInt(it.dataset.preset, 10)];
            closePopup();
            if (p.mode === "none") { clearBorderSelection(); return; }
            if (p.mode === "topbottom") {
                applyBorderPreset(["top","bottom"], p.style);
            } else {
                applyBorderPreset([p.mode], p.style);
            }
        });
    });
    el.querySelectorAll("[data-draw]").forEach(it => {
        it.addEventListener("click", () => {
            const mode = it.dataset.draw;
            closePopup();
            if (state.drawing?.mode === mode) stopDrawBorder();
            else startDrawBorder(mode);
        });
    });
    el.querySelectorAll("[data-color]").forEach(it => {
        it.addEventListener("click", () => {
            state.borderLine.color = it.dataset.color;
            openExcelBorderGallery(anchorEl);
        });
    });
    el.querySelectorAll("[data-style]").forEach(it => {
        it.addEventListener("click", () => {
            state.borderLine.style = it.dataset.style;
            openExcelBorderGallery(anchorEl);
        });
    });
    el.querySelector("[data-more]")?.addEventListener("click", () => {
        closePopup();
        openBorderDialog();
    });
}

function applyBorderPreset(modes, styleOverride) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const list = Array.isArray(modes) ? modes : [modes];
    const { r1, r2, c1, c2 } = getSelectionRange();
    const rangeRef = (r1 === r2 && c1 === c2) ? makeAddr(r1, c1) : `${makeAddr(r1, c1)}:${makeAddr(r2, c2)}`;
    const style = styleOverride || state.borderLine.style;
    const color = state.borderLine.color;
    const label = list.map(m => EDGE_MODE_LABELS[m] || m).join(" + ");
    pushHistory(list.includes("none") ? "Xóa viền vùng" : `Viền ${label}`);
    try {
        for (const m of list) applyBorders(s, rangeRef, m, style, color);
    } catch (e) {
        notify.toast("error", "Lỗi viền", e.message, { id: "sheet-border" });
        return;
    }
    markDirty();
    render();
    notify.toast("ok", list.includes("none") ? "Đã xóa viền" : "Đã áp dụng viền",
        `${label} · ${style} ${color}`, { id: "sheet-border", duration: 2000 });
}
// ✏️ Draw Border kiểu Excel: kéo để vẽ/tẩy viền từng ô, 1 entry undo cho cả nét vẽ
function startDrawBorder(mode) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (state.editing) commitEdit();
    clearExtras();
    if (state.paintFormat) { state.paintFormat = null; document.body.style.cursor = ""; }
    // History đẩy lazy ở ô đầu tiên (Esc ngay thì không rác undo)
    state.drawing = { mode, visited: new Set() };
    document.body.style.cursor = "crosshair";
    document.body.style.userSelect = "none";
    notify.toast("info",
        mode === "erase" ? "Tẩy viền: kéo qua các ô" : `Vẽ viền (${state.borderLine.style} ${state.borderLine.color}): kéo qua các ô`,
        "Esc để thoát", { id: "sheet-draw", duration: 3000 });
}
function stopDrawBorder() {
    if (!state.drawing) return;
    const n = state.drawing.visited.size;
    state.drawing = null;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    if (!n) return;
    markDirty();
    render();
    notify.toast("ok", "Xong vẽ viền", `${n} ô`, { id: "sheet-draw", duration: 2000 });
}
function applyDrawAt(r, c) {
    const s = getActiveSheet(state.workbook);
    const d = state.drawing;
    if (!s || !d) return;
    const key = r + "_" + c;
    if (d.visited.has(key)) return;
    if (!d.visited.size) pushHistory(d.mode === "erase" ? "Tẩy viền (vẽ)" : "Vẽ viền");
    d.visited.add(key);
    const addr = makeAddr(r, c);
    if (d.mode === "erase") clearBorder(s, addr);
    else applyBorders(s, addr, d.mode === "grid" ? "all" : "outer", state.borderLine.style, state.borderLine.color);
    markDirty();
    render();
}
// Nâng cấp nút màu + viền kiểu Excel — split button (click áp dụng, dropdown chọn màu)
(function initColorButtons() {
    const fontInput = $("fmtColor"), bgInput = $("fmtBg");
    // ⚠️ Chỉ ẩn input màu + đảm bảo color-bar tồn tại.
    // KHÔNG gắn click lên input.parentElement: parent là CẢ .rg-row chứa
    // fmtClear / fmtPainter / btnFontColor / bgColorSplit → mọi click trong
    // hàng đều mở popup màu (listener "fill" chạy sau nên luôn thắng).
    // Popup màu do split button (btnBgColor/bgColorDropdown/btnFontColor/
    // fontColorDropdown) xử lý ở dưới; input màu ẩn chỉ lưu giá trị + 'change'.
    const wrap = (input, kind) => {
        if (!input || !input.parentElement) return;
        input.style.display = "none";
        const barId = kind === "text" ? "fmtColorBar" : "fmtBgBar";
        if (!document.getElementById(barId)) {
            input.insertAdjacentHTML("afterend", `<span class="rg-color-bar" id="${barId}"></span>`);
        }
    };
    wrap(fontInput, "text");
    wrap(bgInput, "fill");
    // Split button: click main = áp dụng màu hiện tại, click dropdown = chọn màu
    const bgSplit = $("bgColorSplit");
    if (bgSplit) {
        $("btnBgColor")?.addEventListener("click", () => {
            const cur = getFormat(getActiveSheet(state.workbook), state.selection.focus.r, state.selection.focus.c)?.bg || "";
            if (cur) applyFillColor(cur);
            else openColorPopup("fill", bgSplit, applyFillColor);
        });
        $("bgColorDropdown")?.addEventListener("click", (e) => {
            e.stopPropagation();
            openColorPopup("fill", bgSplit, applyFillColor);
        });
    }
    const fontSplit = $("fontColorSplit");
    if (fontSplit) {
        $("btnFontColor")?.addEventListener("click", () => {
            const cur = getFormat(getActiveSheet(state.workbook), state.selection.focus.r, state.selection.focus.c)?.color || "";
            if (cur) applyFontColor(cur);
            else openColorPopup("text", fontSplit, applyFontColor);
        });
        $("fontColorDropdown")?.addEventListener("click", (e) => {
            e.stopPropagation();
            openColorPopup("text", fontSplit, applyFontColor);
        });
    }
    // Nút viền: split button — click trái áp dụng border dưới, click phải mở Excel gallery
    const bb = $("btnBorders");
    const bArrow = $("btnBorderDropdown");
    if (bb && !bb.dataset.pawGallery) {
        bb.dataset.pawGallery = "1";
        bb.onclick = () => applyQuickBorder();
        if (bArrow) bArrow.onclick = (e) => { e.stopPropagation(); openExcelBorderGallery(bb); };
    }
})();





// ============================================================
// EXPORTS
// ============================================================
export {
  ensureBorderDialog,
  openBorderDialog,
  applyBorderFromDialog,
  clearBorderSelection,
  clearBorderAtCursor,
  _popEl,
  _popClose,
  closePopup,
  openPopup,
  THEME_COLORS,
  STANDARD_COLORS,
  pushRecentColor,
  pickNativeColor,
  openColorPopup,
  applyFontColor,
  applyFillColor,
  BORDER_PRESETS,
  borderIcon,
  openBorderGallery,
  EXCEL_BORDER_COLORS,
  EXCEL_LINE_STYLES,
  applyQuickBorder,
  openExcelBorderGallery,
  applyBorderPreset,
  startDrawBorder,
  stopDrawBorder,
  applyDrawAt
};
