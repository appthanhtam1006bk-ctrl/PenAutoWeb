// ============================================================
// P12 — Sparklines (Excel 2021): model + render math thuần.
// Line / Column / Win-Loss (stacked) trong ô; group chia sẻ type +
// show flags + axis + colors (đúng OOXML x14:sparklineGroup).
// Không DOM — sparklineSvg trả chuỗi SVG để UI nhúng vào ô.
// ============================================================

import { parseAddr, parseRange, makeAddr } from "./addr.js";

export const SPARKLINE_TYPES = ["line", "column", "stacked"];

// Mặc định Excel: series = Accent1, các điểm nhấn = đỏ D00000.
export const SPARKLINE_COLORS = {
    series: "#4472c4", negative: "#d00000", axis: "#000000",
    markers: "#d00000", first: "#d00000", last: "#d00000",
    high: "#d00000", low: "#d00000"
};
const COLOR_KEYS = Object.keys(SPARKLINE_COLORS);
const AXIS_MODES = ["individual", "group", "custom"];
const EMPTY_MODES = ["gap", "zero", "span"];

function hexColor(v, fallback) {
    return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : fallback;
}

// parseRange cần "A1:B2" — ô đơn "A1" (xlsx xm:f hợp lệ) nâng thành range 1 ô.
function rangeOf(text) {
    const t = String(text).trim();
    if (t.includes(":")) return parseRange(t);
    const a = parseAddr(t);
    return { r1: a.row, r2: a.row, c1: a.col, c2: a.col };
}

function normAxisMode(v) {
    return AXIS_MODES.includes(v) ? v : "individual";
}

/** Chuẩn hoá 1 group (idempotent) — dùng cho normalizeWorkbook + đọc xlsx. */
export function normalizeSparklineGroup(g, i = 0) {
    if (!g || typeof g !== "object") return null;
    const items = (Array.isArray(g.items) ? g.items : []).filter((it) => {
        if (!it || typeof it !== "object") return false;
        if (typeof it.data !== "string" || typeof it.cell !== "string") return false;
        try { rangeOf(it.data); parseAddr(it.cell); return true; } catch { return false; }
    }).map((it) => ({ data: it.data.toUpperCase(), cell: it.cell.toUpperCase() }));
    if (!items.length) return null;
    const colors = {};
    for (const k of COLOR_KEYS) colors[k] = hexColor(g.colors && g.colors[k], SPARKLINE_COLORS[k]);
    const manual = (v) => Number.isFinite(v) ? v : null;
    return {
        id: typeof g.id === "string" && g.id ? g.id : `spk-${i + 1}`,
        type: SPARKLINE_TYPES.includes(g.type) ? g.type : "line",
        items,
        markers: !!g.markers,
        high: !!g.high,
        low: !!g.low,
        first: !!g.first,
        last: !!g.last,
        negative: !!g.negative,
        displayXAxis: !!g.displayXAxis,
        displayHidden: !!g.displayHidden,
        emptyCells: EMPTY_MODES.includes(g.emptyCells) ? g.emptyCells : "gap",
        minAxisType: normAxisMode(g.minAxisType),
        maxAxisType: normAxisMode(g.maxAxisType),
        manualMin: manual(g.manualMin),
        manualMax: manual(g.manualMax),
        lineWeight: Number.isFinite(g.lineWeight) ? Math.max(0.25, Math.min(6, g.lineWeight)) : 1.25,
        rightToLeft: !!g.rightToLeft,
        colors
    };
}

/** Ghép vùng dữ liệu (ma trận) với vùng đích (vector) → items.
 *  Hàng dữ liệu ↔ cột đích, hoặc cột dữ liệu ↔ hàng đích (đúng Excel). */
export function pairSparklineRanges(dataText, locText) {
    const d = rangeOf(dataText);
    const l = rangeOf(locText);
    const dRows = d.r2 - d.r1 + 1, dCols = d.c2 - d.c1 + 1;
    const lRows = l.r2 - l.r1 + 1, lCols = l.c2 - l.c1 + 1;
    const items = [];
    if (lCols === 1 && lRows === dRows) {
        for (let i = 0; i < dRows; i++) {
            items.push({
                data: makeAddr(d.r1 + i, d.c1) + ":" + makeAddr(d.r1 + i, d.c2),
                cell: makeAddr(l.r1 + i, l.c1)
            });
        }
    } else if (lRows === 1 && lCols === dCols) {
        for (let i = 0; i < dCols; i++) {
            items.push({
                data: makeAddr(d.r1, d.c1 + i) + ":" + makeAddr(d.r2, d.c1 + i),
                cell: makeAddr(l.r1, l.c1 + i)
            });
        }
    } else {
        throw new Error("Vùng đích phải là một cột (mỗi hàng dữ liệu một sparkline) hoặc một hàng (mỗi cột dữ liệu một sparkline)");
    }
    return items;
}

let spkSeq = 0;

/** Tạo group mới; ô đích đã có sparkline → ghi đè (Excel hành xử vậy). */
export function createSparklineGroup(sheet, type, dataText, locText) {
    const items = pairSparklineRanges(dataText, locText);
    if (!Array.isArray(sheet.sparklines)) sheet.sparklines = [];
    const taken = new Set(items.map((it) => it.cell));
    for (const g of sheet.sparklines) {
        g.items = g.items.filter((it) => !taken.has(it.cell));
    }
    sheet.sparklines = sheet.sparklines.filter((g) => g.items.length);
    const g = normalizeSparklineGroup({
        id: `spk-${Date.now().toString(36)}-${++spkSeq}`,
        type, items
    });
    sheet.sparklines.push(g);
    return g;
}

/** Group + item chứa ô (r,c) — null nếu ô không có sparkline. */
export function sparklineGroupAt(sheet, r, c) {
    const addr = makeAddr(r, c);
    for (const g of sheet.sparklines || []) {
        const item = g.items.find((it) => it.cell === addr);
        if (item) return { group: g, item };
    }
    return null;
}

export function clearSparklineAt(sheet, r, c) {
    const addr = makeAddr(r, c);
    let removed = false;
    for (const g of sheet.sparklines || []) {
        const n = g.items.length;
        g.items = g.items.filter((it) => it.cell !== addr);
        if (g.items.length !== n) removed = true;
    }
    sheet.sparklines = (sheet.sparklines || []).filter((g) => g.items.length);
    return removed;
}

export function clearSparklineGroup(sheet, id) {
    const n = (sheet.sparklines || []).length;
    sheet.sparklines = (sheet.sparklines || []).filter((g) => g.id !== id);
    return sheet.sparklines.length !== n;
}

// ============================================================
// Giá trị + thang đo
// ============================================================

/** Giá trị 1 item: number hữu hạn, còn lại (rỗng/text/lỗi) → null. */
export function sparklineValues(item, getVal) {
    const r = rangeOf(item.data);
    const out = [];
    for (let row = r.r1; row <= r.r2; row++) {
        for (let col = r.c1; col <= r.c2; col++) {
            const v = getVal(row, col);
            out.push(typeof v === "number" && Number.isFinite(v) ? v : null);
        }
    }
    return out;
}

function extent(values) {
    let min = Infinity, max = -Infinity;
    for (const v of values) {
        if (v == null) continue;
        if (v < min) min = v;
        if (v > max) max = v;
    }
    if (min === Infinity) return { min: 0, max: 1 };
    if (min === max) { min -= 0.5; max += 0.5; }
    return { min, max };
}

/** Thang đo cho 1 item theo axis của group (individual/group/custom). */
export function sparklineItemScale(g, values, groupExt) {
    const own = extent(values);
    let min = g.minAxisType === "group" ? groupExt.min : own.min;
    let max = g.maxAxisType === "group" ? groupExt.max : own.max;
    if (g.minAxisType === "custom" && g.manualMin != null) min = g.manualMin;
    if (g.maxAxisType === "custom" && g.manualMax != null) max = g.manualMax;
    // Column Excel: trục hoành mặc định là 0 — data toàn dương vẫn tính từ 0.
    if (g.type === "column") {
        if (min > 0) min = 0;
        if (max < 0) max = 0;
    }
    if (!(max > min)) { min -= 0.5; max = min + 1; }
    return { min, max };
}

/** Extent cả group (null nếu không có số nào). */
export function sparklineGroupExtent(g, getVal) {
    const all = [];
    for (const it of g.items) all.push(...sparklineValues(it, getVal));
    const nums = all.filter((v) => v != null);
    return nums.length ? extent(nums) : { min: 0, max: 1 };
}

// ============================================================
// SVG thuần — UI nhúng thẳng vào ô
// ============================================================
function markerIdx(values) {
    let first = -1, last = -1;
    let hmax = -Infinity, lmin = Infinity;
    const highs = [], lows = [];
    values.forEach((v, i) => {
        if (v == null) return;
        if (first < 0) first = i;
        last = i;
        if (v > hmax) { hmax = v; highs.length = 0; highs.push(i); }
        else if (v === hmax) highs.push(i);
        if (v < lmin) { lmin = v; lows.length = 0; lows.push(i); }
        else if (v === lmin) lows.push(i);
    });
    return { first, last, highs, lows };
}

/** SVG cho 1 sparkline. w/h = kích thước ô (px); scale = {min,max}. */
export function sparklineSvg(g, values, scale, w, h) {
    const n = values.length;
    if (!n || w < 8 || h < 8) return "";
    const pad = 2;
    const iw = w - pad * 2, ih = h - pad * 2;
    const { min, max } = scale;
    const span = max - min;
    const col = g.colors;
    const xAt = (i) => pad + (n === 1 ? iw / 2 : (g.rightToLeft ? n - 1 - i : i) * (iw / (n - 1)));
    const yAt = (v) => pad + ih - ((Math.max(min, Math.min(max, v)) - min) / span) * ih;
    const parts = [];
    const baseline = Math.max(min, Math.min(max, 0));
    const yBase = yAt(baseline);

    if (g.displayXAxis && min < 0 && max > 0) {
        parts.push(`<line x1="${pad}" y1="${yBase.toFixed(2)}" x2="${w - pad}" y2="${yBase.toFixed(2)}" stroke="${col.axis}" stroke-width="0.75"/>`);
    }

    if (g.type === "line") {
        const segs = [];
        let cur = [];
        values.forEach((v, i) => {
            const val = v == null ? (g.emptyCells === "zero" ? 0 : null) : v;
            if (val == null) {
                if (g.emptyCells === "gap" && cur.length) { segs.push(cur); cur = []; }
                return;
            }
            cur.push([xAt(i), yAt(val)]);
        });
        if (cur.length) segs.push(cur);
        for (const seg of segs) {
            if (seg.length === 1) {
                parts.push(`<circle cx="${seg[0][0].toFixed(2)}" cy="${seg[0][1].toFixed(2)}" r="${(g.lineWeight / 2 + 0.4).toFixed(2)}" fill="${col.series}"/>`);
            } else {
                parts.push(`<polyline points="${seg.map((p) => p[0].toFixed(2) + "," + p[1].toFixed(2)).join(" ")}" fill="none" stroke="${col.series}" stroke-width="${g.lineWeight}" stroke-linejoin="round" stroke-linecap="round"/>`);
            }
        }
        const mk = markerIdx(values);
        const dot = (i, color) => {
            const v = values[i];
            if (v == null) return;
            parts.push(`<circle cx="${xAt(i).toFixed(2)}" cy="${yAt(v).toFixed(2)}" r="1.8" fill="${color}"/>`);
        };
        if (g.markers) values.forEach((v, i) => { if (v != null) dot(i, col.markers); });
        if (g.negative) values.forEach((v, i) => { if (v != null && v < 0) dot(i, col.negative); });
        if (g.high) mk.highs.forEach((i) => dot(i, col.high));
        if (g.low) mk.lows.forEach((i) => dot(i, col.low));
        if (g.first && mk.first >= 0) dot(mk.first, col.first);
        if (g.last && mk.last >= 0) dot(mk.last, col.last);
    } else if (g.type === "column") {
        const step = iw / n;
        const bw = Math.max(1, step * 0.68);
        const mk = markerIdx(values);
        values.forEach((v, i) => {
            const val = v == null ? (g.emptyCells === "zero" ? 0 : null) : v;
            if (val == null || val === baseline) return;
            const x = pad + i * step + (step - bw) / 2;
            const y = yAt(val);
            const top = Math.min(y, yBase), hh = Math.abs(y - yBase);
            let fill = col.series;
            if (g.negative && val < 0) fill = col.negative;
            if (g.high && mk.highs.includes(i)) fill = col.high;
            if (g.low && mk.lows.includes(i)) fill = col.low;
            if (g.first && i === mk.first) fill = col.first;
            if (g.last && i === mk.last) fill = col.last;
            parts.push(`<rect x="${x.toFixed(2)}" y="${top.toFixed(2)}" width="${bw.toFixed(2)}" height="${Math.max(0.5, hh).toFixed(2)}" fill="${fill}"/>`);
        });
    } else {
        // stacked (Win/Loss): +1 trên trục, -1 dưới trục, 0 bỏ trống
        const step = iw / n;
        const bw = Math.max(1, step * 0.68);
        const bh = Math.max(1, ih / 2 - 1);
        const mid = pad + ih / 2;
        values.forEach((v, i) => {
            if (v == null || v === 0) return;
            const x = pad + i * step + (step - bw) / 2;
            const y = v > 0 ? mid - bh : mid;
            const fill = v < 0 && g.negative ? col.negative : col.series;
            parts.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${bw.toFixed(2)}" height="${bh.toFixed(2)}" fill="${fill}"/>`);
        });
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${parts.join("")}</svg>`;
}

// ============================================================
// Dịch theo insert/delete hàng·cột (cùng ngữ nghĩa shiftSpan của tables)
// ============================================================
function shiftSpan(a1, a2, at, count, isInsert) {
    if (isInsert) {
        if (at <= a1) return [a1 + count, a2 + count];
        if (at <= a2) return [a1, a2 + count];
        return [a1, a2];
    }
    const end = at + count;
    const before = Math.max(0, Math.min(end, a1) - at);
    const inside = Math.max(0, Math.min(end, a2 + 1) - Math.max(at, a1));
    return [a1 - before, a2 - before - inside];
}

export function shiftSparklinesForSheet(sheet, kind, index, count) {
    if (!Array.isArray(sheet.sparklines) || !sheet.sparklines.length || !count) return;
    const isInsert = count > 0;
    const n = Math.abs(count);
    for (const g of sheet.sparklines) {
        const keep = [];
        for (const it of g.items) {
            const cell = parseAddr(it.cell);
            const d = rangeOf(it.data);
            const pt = kind === "row" ? cell.row : cell.col;
            let cellIdx;
            if (isInsert) {
                cellIdx = pt >= index ? pt + n : pt;
            } else {
                if (pt >= index && pt < index + n) continue; // ô đích bị xoá
                cellIdx = pt - Math.max(0, Math.min(index + n, pt) - index);
            }
            let r1 = d.r1, r2 = d.r2, c1 = d.c1, c2 = d.c2;
            if (kind === "row") [r1, r2] = shiftSpan(d.r1, d.r2, index, n, isInsert);
            else [c1, c2] = shiftSpan(d.c1, d.c2, index, n, isInsert);
            if (r2 < r1 || c2 < c1) continue; // nguồn bị xoá sạch
            keep.push({
                data: makeAddr(r1, c1) + ":" + makeAddr(r2, c2),
                cell: kind === "row" ? makeAddr(cellIdx, cell.col) : makeAddr(cell.row, cellIdx)
            });
        }
        g.items = keep;
    }
    sheet.sparklines = sheet.sparklines.filter((g) => g.items.length);
}