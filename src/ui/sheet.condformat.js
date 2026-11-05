// ============================================================
// PenAutoWeb Sheet IDE — Conditional Formatting (Excel 2021)
// Hộp thoại "Quản lý quy tắc": danh sách + độ ưu tiên + stopIfTrue,
// và bộ soạn rule cho 9 kiểu (cellIs/contains/custom/top10/average/
// duplicate/dataBar/colorScale/iconSet).
// Tách từ sheet.cells.js (v3.105) để giữ module cells gọn.
// ============================================================

import {
    getActiveSheet, addConditionalFormat, removeConditionalFormat,
    updateConditionalFormat, moveConditionalFormat
} from "../core/table/workbook.js";
import {
    cfRangeParts, cfKind, describeCond, rangeStats, CF_ICON_SETS, iconCount
} from "../core/table/condformat.js";
import { makeAddr, parseAddr } from "../core/table/addr.js";
import { isFormula } from "../core/table/formula.js";
import { notify } from "../shared/notify.js";
import { computeCell, esc, state } from "./sheet.core.js";
import { getSelectionRange, render } from "./sheet.render.js";
import { markDirty, pushHistory } from "./sheet.history.js";
import { blockIfProtected } from "./sheet.protect.js";
import { SICON, cfIconSetPreview } from "./sheet.icons.js";

const KIND_LABELS = [
    ["cellIs", "Giá trị ô"],
    ["contains", "Chứa chuỗi"],
    ["custom", "Công thức"],
    ["top10", "Top/Bottom N"],
    ["average", "Trên/Dưới trung bình"],
    ["duplicate", "Trùng/Duy nhất"],
    ["dataBar", "Thanh dữ liệu"],
    ["colorScale", "Thang màu"],
    ["iconSet", "Bộ biểu tượng"]
];

const OP_LABELS = [
    [">", "Lớn hơn"], ["<", "Nhỏ hơn"], [">=", "Lớn hơn hoặc bằng"],
    ["<=", "Nhỏ hơn hoặc bằng"], ["==", "Bằng"], ["!=", "Khác"],
    ["between", "Giữa"], ["notBetween", "Không nằm giữa"],
    ["contains", "Chứa"], ["beginsWith", "Bắt đầu bằng"], ["endsWith", "Kết thúc bằng"],
    ["empty", "Ô trống"], ["notEmpty", "Ô không trống"]
];

const CFVO_TYPES = [
    ["auto", "Tự động (min–max)"],
    ["min", "Giá trị nhỏ nhất"],
    ["max", "Giá trị lớn nhất"],
    ["num", "Số"],
    ["percent", "Phần trăm"],
    ["percentile", "Bách phân vị"],
    ["formula", "Công thức"]
];

const DEFAULT_BAR = "#638ec6";
const SCALE_PRESETS = {
    green: { low: "#f8696b", mid: "#ffeb84", high: "#63be7b" },
    red: { low: "#fffbb8", mid: "#feac62", high: "#e8342d" },
    blue: { low: "#ffffff", mid: "#b4c7e7", high: "#1f4e79" }
};

// ------------------------------------------------------------
// Tiện ích
// ------------------------------------------------------------
function currentRangeText() {
    const { r1, r2, c1, c2 } = getSelectionRange();
    return r1 === r2 && c1 === c2 ? makeAddr(r1, c1) : `${makeAddr(r1, c1)}:${makeAddr(r2, c2)}`;
}

function cfvoSelectHtml(id, cfvo) {
    const v = cfvo || { type: "auto", val: "" };
    return `<select id="${id}T">${CFVO_TYPES.map(([t, l]) =>
        `<option value="${t}"${t === v.type ? " selected" : ""}>${l}</option>`).join("")}</select>` +
        `<input type="text" id="${id}V" class="cfm-val" value="${esc(String(v.val ?? ""))}" ` +
        `placeholder="giá trị" ${v.type === "auto" || v.type === "min" || v.type === "max" ? "disabled" : ""}>`;
}

function readCfvo(dlg, id, defType) {
    const tEl = dlg.querySelector(`#${id}T`);
    const vEl = dlg.querySelector(`#${id}V`);
    const type = tEl ? tEl.value : (defType || "auto");
    if (type === "auto" || type === "min" || type === "max") return { type };
    const raw = vEl ? vEl.value.trim() : "";
    if (type === "formula" || type === "num") {
        const n = Number(raw);
        return { type, val: raw !== "" && Number.isFinite(n) ? n : raw };
    }
    return { type, val: Number(raw) || 0 };
}

function bindCfvoToggle(dlg, id) {
    const tEl = dlg.querySelector(`#${id}T`);
    const vEl = dlg.querySelector(`#${id}V`);
    if (!tEl || !vEl) return;
    tEl.addEventListener("change", () => {
        const needsVal = !(["auto", "min", "max"].includes(tEl.value));
        vEl.disabled = !needsVal;
        if (needsVal) vEl.focus();
    });
}

function styleBoxHtml(st) {
    const s = st || {};
    const hasBg = typeof s.bg === "string" && s.bg;
    return `<div class="cfm-fmt">
        <label class="cfm-chk"><input type="checkbox" id="cfBold"${s.bold ? " checked" : ""}><b>B</b></label>
        <label class="cfm-chk"><input type="checkbox" id="cfItalic"${s.italic ? " checked" : ""}><i>I</i></label>
        <label class="cfm-chk"><input type="checkbox" id="cfUnderline"${s.underline ? " checked" : ""}><u>U</u></label>
        <label class="cfm-chk"><input type="checkbox" id="cfStrike"${s.strike ? " checked" : ""}><s>S</s></label>
        <label class="cfm-lbl">Chữ <input type="color" id="cfColor" value="${esc(s.color || "#201f1e")}"></label>
        <label class="cfm-lbl">Nền <input type="color" id="cfBg" value="${esc(hasBg || "#ffffff")}"></label>
        <button type="button" class="tb-btn" id="cfNoFill">Không nền</button>
    </div>`;
}

function readStyle(dlg, noFill) {
    const on = (id) => !!dlg.querySelector(`#${id}`)?.checked;
    const val = (id) => dlg.querySelector(`#${id}`)?.value || "";
    const st = {
        bold: on("cfBold"), italic: on("cfItalic"),
        underline: on("cfUnderline"), strike: on("cfStrike")
    };
    if (val("cfColor") && val("cfColor") !== "#201f1e") st.color = val("cfColor");
    const bg = val("cfBg");
    st.bg = (noFill || !bg || bg === "#ffffff") ? false : bg;
    return st;
}

// ------------------------------------------------------------
// Danh sách quy tắc (Manage Rules)
// ------------------------------------------------------------
function rulePreviewHtml(f) {
    const cond = f.cond || {};
    const kind = cfKind(cond);
    if (kind === "iconSet") return `<span class="cfm-prev">${cfIconSetPreview(cond.set || "3Arrows")}</span>`;
    if (kind === "dataBar") {
        const c = esc(cond.color || DEFAULT_BAR);
        return `<span class="cfm-prev cfm-bar-prev"><i style="width:62%;background:${c}"></i></span>`;
    }
    if (kind === "colorScale") {
        const stops = (cond.stops || []).map(s => s.color);
        return `<span class="cfm-prev cfm-scale-prev" style="background:linear-gradient(to right,${stops.join(",") || "#f8696b,#63be7b"})"></span>`;
    }
    const st = f.style || {};
    return `<span class="cfm-prev cfm-chip" style="background:${esc(st.bg || "#ffffff")};color:${esc(st.color || "#201f1e")};` +
        `font-weight:${st.bold ? "700" : "400"};font-style:${st.italic ? "italic" : "normal"}">Aa</span>`;
}

function ruleRowHtml(f, i, total) {
    const kind = cfKind(f.cond || {}) || String((f.cond || {}).type || "?");
    const label = (KIND_LABELS.find(k => k[0] === kind) || [kind, kind])[1];
    return `<div class="cfm-row${i === 0 ? " cfm-top" : ""}" data-id="${esc(f.id)}">
        <span class="cfm-pri">${i + 1}</span>
        ${rulePreviewHtml(f)}
        <span class="cfm-desc"><b>${esc(label)}</b> · ${esc(describeCond(f.cond || {}))}
            <span class="cfm-range">(${esc(f.range || "")})</span></span>
        <label class="cfm-chk" title="Dừng nếu đúng (rule ưu tiên thấp hơn không áp dụng)">
            <input type="checkbox" data-act="stop"${f.stopIfTrue ? " checked" : ""}>Dừng</label>
        <span class="cfm-tools">
            <button type="button" class="tb-btn icon" data-act="up" ${i === 0 ? "disabled" : ""} title="Tăng ưu tiên">${SICON.arrowUp}</button>
            <button type="button" class="tb-btn icon" data-act="down" ${i === total - 1 ? "disabled" : ""} title="Giảm ưu tiên">${SICON.arrowDown}</button>
            <button type="button" class="tb-btn" data-act="edit">Sửa</button>
            <button type="button" class="tb-btn danger" data-act="del">Xóa</button>
        </span>
    </div>`;
}

function openConditionalFormatDialog() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) {
        notify.toast("warn", "Không định dạng được", "Sheet chỉ đọc hoặc chưa chọn", { id: "sheet-cf" });
        return;
    }
    if (blockIfProtected()) return;
    openRuleManager(s, currentRangeText());
}

function openRuleManager(s, defaultRange) {
    const dlg = document.createElement("div");
    dlg.className = "dialog cfm-dlg";
    document.body.appendChild(dlg);

    function paint() {
        const list = s.conditionalFormats || [];
        dlg.innerHTML = `<div class="dialog-card cfm-card">
            <div class="dialog-title">${SICON.palette} Quản lý định dạng có điều kiện</div>
            <div class="cfm-actions">
                <button type="button" class="tb-btn primary" id="cfNew">Quy tắc mới…</button>
                <span class="cfm-hint">Ưu tiên: rule trên cùng thắng khi trùng tính chất</span>
            </div>
            <div class="cfm-list" id="cfList">
                ${list.length
                    ? list.map((f, i) => ruleRowHtml(f, i, list.length)).join("")
                    : `<div class="cfm-empty">Chưa có quy tắc nào. Bấm “Quy tắc mới…” để thêm.</div>`}
            </div>
            <div class="dialog-actions">
                <button type="button" class="tb-btn" id="cfClose">Đóng</button>
            </div>
        </div>`;

        dlg.querySelector("#cfClose").onclick = () => dlg.remove();
        dlg.querySelector("#cfNew").onclick = () => openCfRuleEditor(s, null, defaultRange, () => { paint(); render(); });
        dlg.querySelectorAll(".cfm-row").forEach(row => {
            const id = row.dataset.id;
            const rule = (s.conditionalFormats || []).find(f => f.id === id);
            if (!rule) return;
            row.querySelector('[data-act="edit"]').onclick = () =>
                openCfRuleEditor(s, rule, rule.range || defaultRange, () => { paint(); render(); });
            row.querySelector('[data-act="del"]').onclick = () => {
                pushHistory("Xóa CF");
                removeConditionalFormat(s, id);
                markDirty();
                paint();
                render();
                notify.toast("ok", "Đã xóa quy tắc", rule.range, { id: "sheet-cf", duration: 1800 });
            };
            const stop = /** @type {HTMLInputElement} */ (row.querySelector('[data-act="stop"]'));
            stop.onchange = () => {
                pushHistory("StopIfTrue");
                updateConditionalFormat(s, id, { stopIfTrue: stop.checked });
                markDirty();
                render();
            };
            const up = row.querySelector('[data-act="up"]');
            const down = row.querySelector('[data-act="down"]');
            if (up) up.onclick = () => { pushHistory("Đổi ưu tiên CF"); moveConditionalFormat(s, id, -1); markDirty(); paint(); render(); };
            if (down) down.onclick = () => { pushHistory("Đổi ưu tiên CF"); moveConditionalFormat(s, id, 1); markDirty(); paint(); render(); };
        });
    }

    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.remove(); });
    paint();
}

// Giữ tương thích menu cũ ("Danh sách định dạng") — mở đúng hộp quản lý.
function listConditionalFormats() {
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    openRuleManager(s, currentRangeText());
}

// ------------------------------------------------------------
// Soạn một quy tắc
// ------------------------------------------------------------
function kindBodyHtml(kind, cond) {
    const c = cond || {};
    const num = (v, def = "") => esc(String(v ?? def));
    switch (kind) {
        case "cellIs":
            return `<div class="dialog-row"><label>Toán tử</label>
                <select id="cfOp">${OP_LABELS.map(([v, l]) => `<option value="${v}"${(c.op || ">") === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>
            <div class="dialog-row"><label>Giá trị</label><input type="text" id="cfVal1" value="${num(c.value, "0")}"></div>
            <div class="dialog-row" id="cfVal2Row"><label>Giá trị 2</label><input type="text" id="cfVal2" value="${num(c.value2)}"></div>`;
        case "contains":
            return `<div class="dialog-row"><label>Chuỗi</label><input type="text" id="cfText" value="${num(c.value)}" placeholder="abc"></div>`;
        case "custom":
            return `<div class="dialog-row"><label>Công thức</label>
                <input type="text" id="cfExpr" value="${num(c.expr, "{{ value > 100 }}")}" placeholder="{{ MOD(A1,2)=0 }}"></div>
                <div class="cfm-note">Kiểu cũ: <code>value</code> là giá trị ô đang xét. Kiểu Excel: viết công thức neo theo ô
                    ĐẦU TIÊN của vùng — <code>{{ MOD(A1,2)=0 }}</code> — tham chiếu tương đối tự dịch cho từng ô, <code>$</code> giữ nguyên.</div>`;
        case "top10":
            return `<div class="dialog-row"><label>Hướng</label>
                <select id="cfDir">${[["top", "Top (cao nhất)"], ["bottom", "Bottom (thấp nhất)"]]
                    .map(([v, l]) => `<option value="${v}"${(c.dir || "top") === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>
            <div class="dialog-row"><label>Số lượng</label><input type="number" id="cfRank" min="1" step="1" value="${num(c.val, "10")}">
                <label class="cfm-chk"><input type="checkbox" id="cfPercent"${c.percent ? " checked" : ""}>Phần trăm</label></div>`;
        case "average":
            return `<div class="dialog-row"><label>So với trung bình</label>
                <select id="cfAvgDir">${[["above", "Trên trung bình"], ["below", "Dưới trung bình"], ["equal", "Bằng trung bình"]]
                    .map(([v, l]) => `<option value="${v}"${(c.dir || "above") === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>
            <div class="dialog-row"><label>Độ lệch chuẩn</label>
                <select id="cfStdev">${[0, 1, 2, 3].map(n => `<option value="${n}"${Number(c.stdevs) === n ? " selected" : ""}>${n === 0 ? "Không" : n + "×"}</option>`).join("")}</select>
                <label class="cfm-chk"><input type="checkbox" id="cfInclusive"${c.inclusive ? " checked" : ""}>Kể cả bằng</label></div>`;
        case "duplicate":
            return `<div class="dialog-row"><label>Chế độ</label>
                <select id="cfDupMode">${[["duplicate", "Giá trị trùng"], ["unique", "Giá trị duy nhất"]]
                    .map(([v, l]) => `<option value="${v}"${(c.mode || "duplicate") === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>`;
        case "dataBar":
            return `<div class="dialog-row"><label>Cạnh trái</label>${cfvoSelectHtml("cfMin", c.min || { type: "auto" })}</div>
            <div class="dialog-row"><label>Cạnh phải</label>${cfvoSelectHtml("cfMax", c.max || { type: "auto" })}</div>
            <div class="dialog-row"><label>Màu thanh</label><input type="color" id="cfBarColor" value="${esc(c.color || DEFAULT_BAR)}">
                <label class="cfm-chk"><input type="checkbox" id="cfShowVal"${c.showValue === false ? "" : " checked"}>Hiện số</label></div>
            <div class="cfm-note">Giá trị âm tự vẽ thanh từ trục 0, như Excel.</div>`;
        case "colorScale": {
            const stops = (c.stops && c.stops.length === 3) ? c.stops : (c.stops || []);
            const three = stops.length === 3;
            const p = SCALE_PRESETS.green;
            const c1 = stops[0]?.color || p.low, c2 = stops[1]?.color || p.mid, c3 = stops[2]?.color || p.high;
            return `<div class="dialog-row"><label>Số màu</label>
                <select id="cfScaleN">${[["2", "2 màu"], ["3", "3 màu"]].map(([v, l]) =>
                    `<option value="${v}"${(three ? "3" : "2") === v ? " selected" : ""}>${l}</option>`).join("")}</select>
                <select id="cfScalePreset">${Object.entries({
                    "Xanh lục": SCALE_PRESETS.green, "Đỏ": SCALE_PRESETS.red, "Xanh dương": SCALE_PRESETS.blue
                }).map(([n, o]) => `<option value="${n}">${n}</option>`).join("")}</select></div>
            <div class="dialog-row"><label>Thấp</label>${cfvoSelectHtml("cfS0", stops[0] || { type: "min" })}
                <input type="color" id="cfS0C" value="${esc(c1)}"></div>
            <div class="dialog-row" id="cfS1Row"><label>Giữa</label>${cfvoSelectHtml("cfS1", stops[1] || { type: "percentile", val: 50 })}
                <input type="color" id="cfS1C" value="${esc(c2)}"></div>
            <div class="dialog-row"><label>Cao</label>${cfvoSelectHtml("cfS2", stops[2] || { type: "max" })}
                <input type="color" id="cfS2C" value="${esc(c3)}"></div>`;
        }
        case "iconSet":
            return `<div class="dialog-row"><label>Bộ biểu tượng</label>
                <select id="cfIconSet">${CF_ICON_SETS.map(n =>
                    `<option value="${n}"${(c.set || "3Arrows") === n ? " selected" : ""}>${n}</option>`).join("")}</select>
                <span class="cfm-prev" id="cfIconPrev">${cfIconSetPreview(c.set || "3Arrows")}</span></div>
            <div class="cfm-th" id="cfThList"></div>
            <div class="dialog-row"><label class="cfm-chk"><input type="checkbox" id="cfShowVal2"${c.showValue === false ? "" : " checked"}>Hiện số</label>
                <label class="cfm-chk"><input type="checkbox" id="cfReverse"${c.reverse ? " checked" : ""}>Đảo thứ tự</label></div>`;
        default:
            return "";
    }
}

function iconThresholdRows(dlg, count, existing) {
    const box = dlg.querySelector("#cfThList");
    if (!box) return;
    const defs = [0, 33, 67];
    const n = Number(count) || 3;
    let html = "";
    for (let i = n - 1; i >= 1; i--) {
        const ex = existing && existing[i] ? existing[i] : { type: "percent", val: n === 3 ? defs[i] : Math.round(i * 100 / n) };
        html += `<div class="dialog-row"><label>Bậc ${i + 1}/${n}</label>
            ${cfvoSelectHtml("cfTh" + i, ex)}</div>`;
    }
    box.innerHTML = html;
    for (let i = 1; i < n; i++) bindCfvoToggle(dlg, "cfTh" + i);
}

function openCfRuleEditor(s, rule, range, onDone) {
    const isEdit = !!rule;
    const cond = (rule && rule.cond) || { type: "cellIs", op: ">", value: 0 };
    const style = (rule && rule.style) || { bg: "#ffc7ce", color: "#9c0006" };
    const dlg = document.createElement("div");
    dlg.className = "dialog cfm-dlg";
    const kind0 = cfKind(cond) || "cellIs";
    dlg.innerHTML = `<div class="dialog-card cfm-card">
        <div class="dialog-title">${SICON.palette} ${isEdit ? "Sửa quy tắc" : "Quy tắc mới"}</div>
        <div class="dialog-row"><label>Vùng áp dụng</label>
            <input type="text" id="cfRange" value="${esc(rule ? rule.range || range : range)}" spellcheck="false">
            <span class="cfm-note" id="cfRangeInfo"></span></div>
        <div class="dialog-row"><label>Loại quy tắc</label>
            <select id="cfKind">${KIND_LABELS.map(([v, l]) =>
                `<option value="${v}"${v === kind0 ? " selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="cfm-body" id="cfBody"></div>
        <div class="cfm-style">
            <div class="cfm-sub">Định dạng thêm</div>
            ${styleBoxHtml(style)}
            <label class="cfm-chk"><input type="checkbox" id="cfStop"${rule && rule.stopIfTrue ? " checked" : ""}>Dừng nếu đúng</label>
        </div>
        <div class="dialog-actions">
            <button type="button" class="tb-btn" id="cfCancel">Hủy</button>
            <button type="button" class="tb-btn primary" id="cfOk">${isEdit ? "Lưu quy tắc" : "Thêm quy tắc"}</button>
        </div>
    </div>`;
    document.body.appendChild(dlg);

    const kindSel = dlg.querySelector("#cfKind");
    const body = dlg.querySelector("#cfBody");
    const rangeIn = dlg.querySelector("#cfRange");
    let draft = { cellIs: cond, contains: cond, custom: cond, top10: cond, average: cond, duplicate: cond, dataBar: cond, colorScale: cond, iconSet: cond };
    let noFill = false;

    const bgInput = dlg.querySelector("#cfBg");
    if (bgInput) bgInput.addEventListener("change", () => { noFill = false; });

    function paintBody() {
        const k = kindSel.value;
        body.innerHTML = kindBodyHtml(k, draft[k] || {});
        dlg.querySelector("#cfNoFill").onclick = () => {
            noFill = true;
            const b = dlg.querySelector("#cfBg");
            if (b) b.value = "#ffffff";
        };
        ["cfMin", "cfMax", "cfS0", "cfS1", "cfS2"].forEach(id => bindCfvoToggle(dlg, id));
        if (k === "cellIs") syncVal2();
        if (k === "colorScale") syncScale();
        if (k === "iconSet") {
            const setSel = /** @type {HTMLSelectElement} */ (dlg.querySelector("#cfIconSet"));
            iconThresholdRows(dlg, iconCount(setSel.value), draft.iconSet && draft.iconSet.thresholds);
            setSel.onchange = () => {
                dlg.querySelector("#cfIconPrev").innerHTML = cfIconSetPreview(setSel.value);
                iconThresholdRows(dlg, iconCount(setSel.value), null);
            };
        }
        if (k === "dataBar") {
            const pre = document.createElement("span");
            pre.className = "cfm-prev cfm-bar-prev";
            pre.innerHTML = `<i style="width:62%;background:${esc((draft.dataBar || {}).color || DEFAULT_BAR)}"></i>`;
            body.appendChild(pre);
        }
        showStats();
    }
    function syncVal2() {
        const op = dlg.querySelector("#cfOp");
        const row = dlg.querySelector("#cfVal2Row");
        if (op && row) row.style.display = (op.value === "between" || op.value === "notBetween") ? "" : "none";
    }
    function syncScale() {
        const n = dlg.querySelector("#cfScaleN");
        const mid = dlg.querySelector("#cfS1Row");
        if (n && mid) mid.style.display = n.value === "3" ? "" : "none";
    }
    function applyPreset() {
        const pre = dlg.querySelector("#cfScalePreset");
        if (!pre) return;
        const p = SCALE_PRESETS[{"Xanh lục": "green", "Đỏ": "red", "Xanh dương": "blue"}[pre.value]] || SCALE_PRESETS.green;
        const s0 = dlg.querySelector("#cfS0C"), s1 = dlg.querySelector("#cfS1C"), s2 = dlg.querySelector("#cfS2C");
        if (s0) s0.value = p.low;
        if (s1) s1.value = p.mid;
        if (s2) s2.value = p.high;
    }
    function showStats() {
        const info = dlg.querySelector("#cfRangeInfo");
        if (!info) return;
        const p = cfRangeParts(rangeIn.value.trim());
        if (!p) { info.textContent = "vùng không hợp lệ"; return; }
        const st = rangeStats(cfValues(s, p));
        info.textContent = st.count
            ? `${st.count} số · min ${st.min} · max ${st.max} · TB ${Math.round(st.avg * 100) / 100}`
            : "chưa có số trong vùng";
    }

    kindSel.addEventListener("change", () => { snapshotDraft(); paintBody(); });
    body.addEventListener("change", syncVal2);
    body.addEventListener("change", syncScale);
    body.addEventListener("change", (e) => {
        if (/** @type {HTMLElement} */ (e.target).id === "cfScalePreset") applyPreset();
    });
    rangeIn.addEventListener("input", showStats);
    dlg.querySelector("#cfCancel").onclick = () => dlg.remove();
    dlg.addEventListener("click", (e) => { if (e.target === dlg) { snapshotDraft(); dlg.remove(); } });

    function snapshotDraft() {
        const k = kindSel.value;
        draft[k] = buildCond(dlg, k) || draft[k];
    }

    function buildCond(d, k) {
        const q = (id) => d.querySelector(`#${id}`);
        const txt = (id, def = "") => (q(id) ? String(q(id).value) : def);
        const chk = (id) => !!(q(id) && q(id).checked);
        switch (k) {
            case "cellIs": {
                const out = { type: "cellIs", op: txt("cfOp", ">") };
                const raw = txt("cfVal1", "0").trim();
                out.value = Number.isFinite(Number(raw)) && raw !== "" ? Number(raw) : raw;
                if (out.op === "between" || out.op === "notBetween") {
                    const r2 = txt("cfVal2", "").trim();
                    out.value2 = Number.isFinite(Number(r2)) && r2 !== "" ? Number(r2) : r2;
                }
                return out;
            }
            case "contains":  return { type: "contains", value: txt("cfText", "") };
            case "custom":    return { type: "custom", expr: txt("cfExpr", "") };
            case "top10":     return { type: "top10", dir: txt("cfDir", "top"), val: Number(txt("cfRank", "10")) || 10, percent: chk("cfPercent") };
            case "average":   return { type: "average", dir: txt("cfAvgDir", "above"), stdevs: Number(txt("cfStdev", "0")) || 0, inclusive: chk("cfInclusive") };
            case "duplicate": return { type: "duplicate", mode: txt("cfDupMode", "duplicate") };
            case "dataBar":   return {
                type: "dataBar",
                min: readCfvo(d, "cfMin", "auto"), max: readCfvo(d, "cfMax", "auto"),
                color: txt("cfBarColor", DEFAULT_BAR), showValue: chk("cfShowVal")
            };
            case "colorScale": {
                const three = txt("cfScaleN", "2") === "3";
                const stops = [{ ...readCfvo(d, "cfS0", "min"), color: txt("cfS0C", "#f8696b") }];
                if (three) stops.push({ ...readCfvo(d, "cfS1", "percentile"), color: txt("cfS1C", "#ffeb84") });
                stops.push({ ...readCfvo(d, "cfS2", "max"), color: txt("cfS2C", "#63be7b") });
                return { type: "colorScale", stops };
            }
            case "iconSet": {
                const set = txt("cfIconSet", "3Arrows");
                const n = iconCount(set);
                const thresholds = [{ type: "min" }];
                for (let i = 1; i < n; i++) thresholds.push(readCfvo(d, "cfTh" + i, "percent"));
                return { type: "iconSet", set, thresholds, showValue: chk("cfShowVal2"), reverse: chk("cfReverse") };
            }
        }
        return null;
    }

    function commit() {
        const rangeText = rangeIn.value.trim();
        if (!cfRangeParts(rangeText)) {
            notify.toast("warn", "Vùng không hợp lệ", "Nhập kiểu A1:B9 hoặc A1", { id: "sheet-cf" });
            return;
        }
        snapshotDraft();
        const k = kindSel.value;
        const cond = buildCond(dlg, k) || draft[k];
        if (!cond) return;
        if (k === "custom" && !String(cond.expr || "").trim()) {
            notify.toast("warn", "Thiếu công thức", "Quy tắc cần biểu thức", { id: "sheet-cf" });
            return;
        }
        const style = readStyle(dlg, noFill);
        pushHistory(isEdit ? "Sửa CF" : "Thêm CF");
        if (isEdit) {
            updateConditionalFormat(s, rule.id, { range: rangeText, cond, style, stopIfTrue: !!dlg.querySelector("#cfStop")?.checked });
        } else {
            addConditionalFormat(s, { range: rangeText, cond, style }, { atTop: true });
        }
        markDirty();
        dlg.remove();
        if (onDone) onDone();
        notify.toast("ok", isEdit ? "Đã lưu quy tắc" : "Đã thêm quy tắc", rangeText, { id: "sheet-cf", duration: 2000 });
    }

    dlg.querySelector("#cfOk").onclick = commit;
    paintBody();
}

// Giá trị trong vùng (tính công thức) — dùng cho thống kê nhanh + preview
function cfValues(sheet, p) {
    const out = [];
    const cells = sheet.cells || {};
    for (const key of Object.keys(cells)) {
        let a;
        try { a = parseAddr(key); } catch { continue; }
        if (a.row < p.r1 || a.row > p.r2 || a.col < p.c1 || a.col > p.c2) continue;
        const raw = cells[key];
        out.push(isFormula(raw) ? computeCell(sheet.name, a.row, a.col) : raw);
    }
    return out;
}

// ------------------------------------------------------------
// Export
// ------------------------------------------------------------
export {
    KIND_LABELS,
    OP_LABELS,
    CFVO_TYPES,
    currentRangeText,
    cfValues,
    rulePreviewHtml,
    openConditionalFormatDialog,
    openRuleManager,
    openCfRuleEditor,
    listConditionalFormats
};
