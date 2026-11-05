// ============================================================
// PenAutoWeb — Bảng tính: điều kiện của Conditional Formatting (Excel 2021)
// Logic THUẦN: thống kê vùng, ngưỡng cfvo, thanh dữ liệu, thang màu,
// bộ biểu tượng. KHÔNG DOM — module UI quyết định cách vẽ.
// Kiểu rule khớp hệ thống từ khóa OOXML ST_CfType (§18.18.12) để
// xuất/nhập .xlsx round-trip.
// ============================================================

import { parseAddr, parseRange, colToNum, numToCol } from "./addr.js";

// "A1:B9" | "A1" -> { r1,r2,c1,c2 } | null (rule một ô cũng hợp lệ, như Excel)
export function cfRangeParts(range) {
    const s = String(range || "").trim();
    if (!s) return null;
    try {
        if (s.includes(":")) return parseRange(s);
        const a = parseAddr(s);
        return { r1: a.row, r2: a.row, c1: a.col, c2: a.col };
    } catch { return null; }
}

export const CF_KINDS = [
    "cellIs", "contains", "custom",
    "top10", "average", "duplicate",
    "dataBar", "colorScale", "iconSet"
];

// Rule cần số liệu CẢ VÙNG (không chỉ giá trị ô đang xét)
export const CF_STAT_KINDS = ["top10", "average", "duplicate", "dataBar", "colorScale", "iconSet"];

// Tên bộ biểu tượng theo ST_IconSetType (OOXML). Đếm icon = ký tự số đầu.
export const CF_ICON_SETS = [
    "3Arrows", "3ArrowsGray", "3Flags", "3TrafficLights1", "3TrafficLights2",
    "3Signs", "3Symbols", "3Symbols2",
    "4Arrows", "4ArrowsGray", "4RedToBlack", "4TrafficLights",
    "5Arrows", "5ArrowsGray", "5Rating", "5Quarters", "5TrafficLights", "3Stars"
];

// Ngưỡng mặc định Excel ghi ra: N icon -> (N-1) ngưỡng dạng Percent.
export const CF_ICON_DEFAULTS = { 3: [0, 33, 67], 4: [0, 25, 50, 75], 5: [0, 20, 40, 60, 80] };

export function iconCount(setName) {
    const m = /^(3|4|5)/.exec(String(setName || ""));
    return m ? Number(m[1]) : 3;
}

export function cfKind(cond) {
    const t = cond && cond.type;
    if (t === "cell") return "cellIs";          // kiểu cũ (v3.6)
    return CF_KINDS.includes(t) ? t : null;
}

export function needsStats(cond) {
    return CF_STAT_KINDS.includes(cfKind(cond));
}

// Excel neo công thức của rule "custom" vào ô GÓC TRÁI-TRÊN của phạm vi,
// rồi đánh giá lại cho từng ô bằng cách dịch tham chiếu tương đối ($ = tuyệt
// đối, không dịch). Chuỗi trong dấu nháy không bị đụng tới.
const CF_REF_RE = /^(\$?)([A-Za-z]{1,3})(\$?)(\d{1,7})/;
export function shiftFormulaRefs(expr, dRow, dCol) {
    const s = String(expr || "");
    if (!s || (!dRow && !dCol)) return s;
    let out = "";
    let i = 0;
    while (i < s.length) {
        if (s[i] === '"') {
            let j = i + 1;
            while (j < s.length && s[j] !== '"') j++;
            out += s.slice(i, Math.min(j + 1, s.length));
            i = j + 1;
            continue;
        }
        const prev = i > 0 ? s[i - 1] : "";
        const m = /[A-Za-z0-9_.$]/.test(prev) ? null : CF_REF_RE.exec(s.slice(i));
        if (!m || s[i + m[0].length] === "(") {      // "LOG10(" là hàm, không phải ô
            out += s[i];
            i += 1;
            continue;
        }
        let col = colToNum(m[2]);
        let row = parseInt(m[4], 10) - 1;
        if (m[1] !== "$") col += dCol;
        if (m[3] !== "$") row += dRow;
        if (col < 0 || row < 0) {
            out += "#REF!";
        } else {
            out += m[1] + numToCol(col) + m[3] + (row + 1);
        }
        i += m[0].length;
    }
    return out;
}

// ------------------------------------------------------------
// Số hóa + thống kê vùng
// ------------------------------------------------------------
export function numberize(v) {
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v === "string") {
        const s = v.trim();
        // Chỉ nhận chuỗi số thuần ("1.234,5" kiểu Việt Nam) — mọi thứ khác coi là text.
        if (!/^[-+]?[\d]+([.,]\d+)*$/.test(s)) return null;
        const lastComma = s.lastIndexOf(",");
        const lastDot = s.lastIndexOf(".");
        const decSep = lastComma > lastDot ? "," : lastDot > lastComma ? "." : "";
        const groupSep = decSep === "," ? "." : decSep === "." ? "," : "";
        const stripped = groupSep ? s.split(groupSep).join("") : s;
        const norm = decSep ? stripped.replace(decSep, ".") : stripped;
        const n = Number(norm);
        return Number.isFinite(n) ? n : null;
    }
    return null;                                 // boolean / lỗi / rỗng: Excel bỏ qua
}

function normKey(v) {
    const n = numberize(v);
    if (n != null) return "n" + n;
    return "s" + String(v ?? "").trim().toLowerCase();
}

export function rangeStats(values) {
    const nums = [];
    const counts = new Map();
    for (const v of values || []) {
        if (v == null || v === "") continue;
        if (typeof v === "string" && !v.trim()) continue;
        if (typeof v === "string" && v.startsWith("#")) continue;   // giá trị lỗi
        const k = normKey(v);
        counts.set(k, (counts.get(k) || 0) + 1);
        const n = numberize(v);
        if (n != null) nums.push(n);
    }
    const sorted = nums.slice().sort((a, b) => a - b);
    const count = sorted.length;
    const avg = count ? sorted.reduce((a, b) => a + b, 0) / count : null;
    let sd = 0;
    if (count && avg != null) {
        let acc = 0;
        for (const n of sorted) acc += (n - avg) * (n - avg);
        sd = Math.sqrt(acc / count);             // STDEVP — Excel dùng tổng thể, không mẫu
    }
    return {
        nums, sorted, count, counts,
        min: count ? sorted[0] : null,
        max: count ? sorted[count - 1] : null,
        avg, sd
    };
}

export function emptyStats() {
    return rangeStats([]);
}

// PERCENTILE.INC — khớp ngưỡng "Bách phân vị" của Excel
export function percentile(sorted, p) {
    const n = sorted ? sorted.length : 0;
    if (!n) return null;
    const x = Math.min(100, Math.max(0, Number(p) || 0)) / 100;
    const rank = x * (n - 1);
    const lo = Math.floor(rank), hi = Math.ceil(rank);
    return lo === hi ? sorted[lo] : sorted[lo] + (rank - lo) * (sorted[hi] - sorted[lo]);
}

// ------------------------------------------------------------
// Ngưỡng (cfvo): min | max | num | percent | percentile | formula
// ------------------------------------------------------------
export function resolveThreshold(cfvo, stats, hooks) {
    if (!cfvo) return null;
    const st = stats || emptyStats();
    const type = cfvo.type || "auto";
    if (type === "auto" || type === "min") return st.min;
    if (type === "max") return st.max;
    if (type === "num") return numberize(cfvo.val);
    if (type === "percent") {
        const p = Number(cfvo.val);
        if (st.min == null || !Number.isFinite(p)) return null;
        return st.min + (st.max - st.min) * (p / 100);
    }
    if (type === "percentile") return percentile(st.sorted, cfvo.val);
    if (type === "formula") {
        const raw = typeof cfvo.val === "string" ? cfvo.val.replace(/^=/, "") : cfvo.val;
        const fns = hooks && hooks.evalFormula;
        if (!fns) return numberize(raw);
        try { return numberize(fns(String(raw ?? ""))); } catch { return null; }
    }
    return null;
}

// Ngưỡng mặc định theo vị trí khi người dùng để "Tự động"
function endpoint(cfvo, stats, hooks, fallback) {
    const v = resolveThreshold(cfvo, stats, hooks);
    return v == null ? fallback : v;
}

function autoLow(stats) { return stats.min; }
function autoHigh(stats) { return stats.max; }

// ------------------------------------------------------------
// So sánh ô (cellIs) — giữ nguyên ngữ nghĩa v3.6
// ------------------------------------------------------------
function compareCell(c, value) {
    const op = c.op;
    const v1 = c.value, v2 = c.value2;
    const n = numberize(value);
    const n1 = numberize(v1);
    const n2 = numberize(v2);
    const numeric = n != null && n1 != null;
    switch (op) {
        case ">":  return numeric ? n > n1 : String(value ?? "") > String(v1 ?? "");
        case "<":  return numeric ? n < n1 : String(value ?? "") < String(v1 ?? "");
        case ">=": return numeric ? n >= n1 : String(value ?? "") >= String(v1 ?? "");
        case "<=": return numeric ? n <= n1 : String(value ?? "") <= String(v1 ?? "");
        case "==":
        case "=":  return numeric ? n === n1 : String(value ?? "") === String(v1 ?? "");
        case "!=":
        case "<>": return numeric ? n !== n1 : String(value ?? "") !== String(v1 ?? "");
        case "between":
            return numeric && n2 != null && n >= Math.min(n1, n2) && n <= Math.max(n1, n2);
        case "notBetween":
            return numeric && n2 != null && (n < Math.min(n1, n2) || n > Math.max(n1, n2));
        case "contains":
            return String(value ?? "").toLowerCase().includes(String(v1 ?? "").toLowerCase());
        case "beginsWith":
            return String(value ?? "").toLowerCase().startsWith(String(v1 ?? "").toLowerCase());
        case "endsWith":
            return String(value ?? "").toLowerCase().endsWith(String(v1 ?? "").toLowerCase());
        case "empty":    return value == null || value === "";
        case "notEmpty": return value != null && value !== "";
    }
    return false;
}

// ------------------------------------------------------------
// Top/Bottom N (hoặc %)
// ------------------------------------------------------------
export function isTopBottom(value, cond, stats) {
    const n = numberize(value);
    if (n == null || !stats.count) return false;
    const rankRaw = Number(cond.val);
    const rank = Number.isFinite(rankRaw) && rankRaw >= 1 ? Math.floor(rankRaw) : 10;
    const bottom = cond.dir === "bottom";
    if (cond.percent) {
        const t = percentile(stats.sorted, bottom ? rank : 100 - rank);
        if (t == null) return false;
        return bottom ? n <= t : n >= t;
    }
    const k = Math.min(rank, stats.count);
    const cut = bottom ? stats.sorted[k - 1] : stats.sorted[stats.count - k];
    if (cut == null) return false;
    return bottom ? n <= cut : n >= cut;          // <= / >= để bao đồng hạng (Excel làm vậy)
}

// ------------------------------------------------------------
// Trên/Dưới trung bình (kèm độ lệch chuẩn)
// ------------------------------------------------------------
export function isVsAverage(value, cond, stats) {
    const n = numberize(value);
    if (n == null || stats.avg == null) return false;
    const dir = cond.dir === "below" ? -1 : cond.dir === "equal" ? 0 : 1;
    if (dir === 0) return Math.abs(n - stats.avg) <= (stats.sd ? stats.sd * 1e-9 : 1e-9);
    const k = Math.abs(Number(cond.stdevs) || 0);
    const t = stats.avg + dir * k * (stats.sd || 0);
    return cond.inclusive ? (dir > 0 ? n >= t : n <= t) : (dir > 0 ? n > t : n < t);
}

// ------------------------------------------------------------
// Giá trị trùng / duy nhất
// ------------------------------------------------------------
export function isDuplicateKind(value, cond, stats) {
    if (value == null || value === "") return false;
    const c = stats.counts.get(normKey(value)) || 0;
    return cond.mode === "unique" ? c === 1 : c > 1;
}

// ------------------------------------------------------------
// Thanh dữ liệu: khoảng tô (0..1) tính theo trục vùng
// ------------------------------------------------------------
export function barSpan(value, cond, stats, hooks) {
    const n = numberize(value);
    if (n == null || stats.min == null) return null;
    const lo = endpoint(cond.min, stats, hooks, autoLow(stats));
    const hi = endpoint(cond.max, stats, hooks, autoHigh(stats));
    if (lo == null || hi == null || hi === lo) {
        return { from: 0, to: n >= (hi ?? lo ?? 0) ? 1 : 0 };
    }
    const t = Math.min(1, Math.max(0, (n - lo) / (hi - lo)));
    if (lo < 0 && hi > 0) {                       // có giá trị âm: Excel vẽ thanh từ trục 0
        const z = (0 - lo) / (hi - lo);
        return { from: Math.min(z, t), to: Math.max(z, t) };
    }
    return { from: 0, to: t };
}

// ------------------------------------------------------------
// Thang màu 2 hoặc 3 điểm
// ------------------------------------------------------------
export function scaleColorFor(value, cond, stats, hooks) {
    const stops = (cond.stops || []).filter(s => s && s.color);
    if (stops.length < 2) return null;
    const n = numberize(value);
    if (n == null || stats.min == null) return null;
    const mid = stats.avg != null ? (stats.min + stats.max) / 2 : stats.min;
    const pts = stops.map((s, i) => {
        const fb = i === 0 ? stats.min : i === stops.length - 1 ? stats.max : mid;
        const cfvo = s.type ? s : { type: i === 0 ? "min" : i === stops.length - 1 ? "max" : "percentile", val: i === 0 || i === stops.length - 1 ? null : 50 };
        return { x: endpoint(cfvo, stats, hooks, fb), color: s.color };
    });
    if (n <= pts[0].x) return pts[0].color;
    const last = pts[pts.length - 1];
    if (n >= last.x) return last.color;
    for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        if (n <= b.x) {
            const span = b.x - a.x;
            return mixColor(a.color, b.color, span > 0 ? (n - a.x) / span : 0);
        }
    }
    return last.color;
}

// ------------------------------------------------------------
// Bộ biểu tượng
// ------------------------------------------------------------
export function iconIndexFor(value, cond, stats, hooks) {
    const n = numberize(value);
    if (n == null || stats.min == null) return null;
    const count = iconCount(cond.set);
    const ths = (cond.thresholds && cond.thresholds.length === count)
        ? cond.thresholds
        : (CF_ICON_DEFAULTS[count] || [0, 33, 67]).map(v => ({ type: "percent", val: v }));
    let idx = 0;
    for (let i = 0; i < ths.length; i++) {
        const t = resolveThreshold(ths[i], stats, hooks);
        if (t == null) continue;
        const ok = ths[i].gte === false ? n > t : n >= t;
        if (ok) idx = i;
    }
    return cond.reverse ? (ths.length - 1 - idx) : idx;
}

// ------------------------------------------------------------
// Màu: parse / trộn / đối thủ CSS an toàn
// ------------------------------------------------------------
export function parseHex(hex) {
    let s = String(hex || "").trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{3}$/.test(s)) s = s.split("").map(ch => ch + ch).join("");
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

export function toHex(rgb) {
    return "#" + rgb.map(v => {
        const x = Math.min(255, Math.max(0, Math.round(v)));
        return x.toString(16).padStart(2, "0");
    }).join("");
}

export function mixColor(a, b, t) {
    const ca = parseHex(a) || [0, 0, 0];
    const cb = parseHex(b) || [255, 255, 255];
    const k = Math.min(1, Math.max(0, Number(t) || 0));
    return toHex([0, 1, 2].map(i => ca[i] + (cb[i] - ca[i]) * k));
}

export function rgbaOf(hex, alpha) {
    const c = parseHex(hex);
    if (!c) return "transparent";
    return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

// ------------------------------------------------------------
// Bộ định tuyến: một rule + một giá trị -> khớp hay không
// ------------------------------------------------------------
export function cellMatches(cond, value, stats, hooks) {
    const kind = cfKind(cond);
    if (!kind) return false;
    if (kind === "custom") return false;          // do caller đánh giá biểu thức
    if (kind === "cellIs") return compareCell(cond, value);
    if (kind === "contains") {
        return String(value ?? "").toLowerCase().includes(String(cond.value ?? "").toLowerCase());
    }
    const st = stats || emptyStats();
    switch (kind) {
        case "top10":     return isTopBottom(value, cond, st);
        case "average":   return isVsAverage(value, cond, st);
        case "duplicate": return isDuplicateKind(value, cond, st);
        case "dataBar":   return barSpan(value, cond, st, hooks) != null;
        case "colorScale":return scaleColorFor(value, cond, st, hooks) != null;
        case "iconSet":   return iconIndexFor(value, cond, st, hooks) != null;
    }
    return false;
}

// CSS cho thanh dữ liệu: gradient cứng, chỉ tô khoảng [from,to] của ô
export function barCss(span, color) {
    if (!span) return "";
    const c = color || "#638ec6";
    const clip = (v) => Math.min(1, Math.max(0, Number(v) || 0));
    const pct = (v) => (Math.round(clip(v) * 1000) / 10) + "%";
    const from = pct(span.from), to = pct(span.to);
    if (to === "0%") return "";
    return "background-image:linear-gradient(to right," +
        `${rgbaOf(c, 0)} 0 ${from},` +
        `${c} ${from} ${to},` +
        `${rgbaOf(c, 0)} ${to} 100%)`;
}

// Mô tả ngắn cho danh sách Manage Rules (không phụ thuộc UI)
export function describeCond(cond) {
    const k = cfKind(cond);
    const num = (v) => {
        const n = numberize(v);
        return n == null ? String(v ?? "") : String(n);
    };
    switch (k) {
        case "cellIs":
            return `${cond.op || "?"} ${num(cond.value)}${cond.op === "between" ? " " + num(cond.value2) : ""}`;
        case "contains":   return `chứa "${cond.value ?? ""}"`;
        case "custom":     return `công thức ${String(cond.expr ?? "").slice(0, 24)}`;
        case "top10":      return `${cond.dir === "bottom" ? "Dưới" : "Trên"} ${cond.val ?? 10}${cond.percent ? "%" : ""} giá trị`;
        case "average":    return `${cond.dir === "below" ? "Dưới" : cond.dir === "equal" ? "Bằng" : "Trên"} trung bình${cond.stdevs ? ` ${cond.stdevs} độ lệch chuẩn` : ""}`;
        case "duplicate":  return cond.mode === "unique" ? "giá trị duy nhất" : "giá trị trùng";
        case "dataBar":    return "thanh dữ liệu";
        case "colorScale": return `thang ${(cond.stops || []).length} màu`;
        case "iconSet":    return `biểu tượng ${cond.set || "3Arrows"}`;
    }
    return String((cond && cond.type) || "");
}
