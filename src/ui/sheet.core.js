// ============================================================
// PenAutoWeb Sheet IDE — Core (state + DOM + helpers + sizes +
// formula glue + format + conditional format + filter model)
// ------------------------------------------------------------
// Tách từ sheet.js (v3.20.x refactor P1). Module LÁ — chỉ phụ thuộc
// ../core/table/* + ../shared/*; KHÔNG import sheet.js (không circular).
// Public API = mọi declaration top-level (export ở cuối file).
// ============================================================

import {
    createWorkbook, findSheet, resolveNamedRange, getFormatsForCell,
    isRowHidden, isColHidden
} from "../core/table/workbook.js";
import {
    getCellAt
} from "../core/table/sparse.js";
import { makeAddr, numToCol, colToNum, parseAddr } from "../core/table/addr.js";
import { isFormula, evaluateFormula, FERR } from "../core/table/formula.js";
import { expandStructuredRefs } from "../core/table/tables.js";
import {
    cfRangeParts, rangeStats, cfKind, barCss, barSpan,
    scaleColorFor, iconIndexFor, iconCount, shiftFormulaRefs
} from "../core/table/condformat.js";

// ============================================================
// CLIPBOARD HELPERS — tương thích Chrome extension
// Internal buffer (luôn hoạt động) + paste event listener (bắt dán từ bên ngoài)
// ============================================================
const _internalClipboard = { text: "" };

// Bắt sự kiện paste toàn trang → lưu vào internal buffer
document.addEventListener("paste", (e) => {
    const text = e.clipboardData?.getData("text/plain");
    if (text) _internalClipboard.text = text;
}, true);

function writeClipboardText(text) {
    _internalClipboard.text = text;
    if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
    }
    return Promise.resolve();
}

async function readClipboardText() {
    // Ưu tiên internal buffer (copy/cut trong app)
    if (_internalClipboard.text) {
        return _internalClipboard.text;
    }
    // Thử navigator.clipboard (cần permission clipboardRead trong manifest)
    if (navigator.clipboard?.readText) {
        try {
            return await navigator.clipboard.readText();
        } catch { /* permission denied */ }
    }
    return "";
}


// ============================================================
// CONSTANTS
// ============================================================
const DEFAULT_COL_W = 64;
const DEFAULT_ROW_H = 20;
// Trạng thái mặc định của status bar (dùng lại khi thoát End mode).
const SHEET_READY_TEXT = "Sẵn sàng";
const MIN_COL_W = 40;
const MIN_ROW_H = 18;
const MAX_COL_W = 800;
const MAX_ROW_H = 300;
const BUFFER_ROWS = 4;
const BUFFER_COLS = 2;
const MAX_UNDO = 50;
const MAX_DEPTH = 200;

const EDGE_MODE_LABELS = {
    "all": "Tất cả cạnh", "outer": "Viền ngoài", "inner": "Viền trong",
    "top": "Trên", "bottom": "Dưới", "left": "Trái", "right": "Phải",
    "horizontal": "Ngang (giữa hàng)", "vertical": "Dọc (giữa cột)",
    "none": "Xóa viền"
};

const FN_DESCRIPTIONS = {
    SUM: "Tổng các số", AVERAGE: "Trung bình cộng", AVG: "Trung bình cộng",
    MIN: "Nhỏ nhất", MAX: "Lớn nhất", COUNT: "Đếm số",
    COUNTA: "Đếm ô không rỗng", COUNTBLANK: "Đếm ô rỗng",
    COUNTIF: "Đếm theo điều kiện", COUNTIFS: "Đếm nhiều điều kiện",
    SUMIF: "Tổng theo điều kiện", SUMPRODUCT: "Tổng tích",
    MEDIAN: "Trung vị", MODE: "Mốt", ABS: "Giá trị tuyệt đối",
    SQRT: "Căn bậc hai", POWER: "Luỹ thừa", ROUND: "Làm tròn",
    ROUNDUP: "Làm tròn lên", ROUNDDOWN: "Làm tròn xuống",
    INT: "Phần nguyên", MOD: "Chia lấy dư", PI: "Số π",
    LEN: "Độ dài chuỗi", UPPER: "HOA", LOWER: "thường",
    TRIM: "Cắt khoảng trắng", CONCAT: "Nối chuỗi",
    LEFT: "Ký tự trái", RIGHT: "Ký tự phải", MID: "Ký tự giữa",
    FIND: "Tìm (phân biệt hoa)", SEARCH: "Tìm (không phân biệt)",
    SUBSTITUTE: "Thay thế", REPLACE: "Thay thế theo vị trí",
    IF: "Điều kiện", IFS: "Nhiều điều kiện", AND: "Và", OR: "Hoặc", NOT: "Phủ định",
    IFERROR: "Bắt lỗi", IFNA: "Bắt #N/A", ISBLANK: "Kiểm tra rỗng",
    ISNUMBER: "Kiểm tra số", ISTEXT: "Kiểm tra chuỗi",
    VLOOKUP: "Tìm theo cột", HLOOKUP: "Tìm theo hàng",
    INDEX: "Truy xuất ô", MATCH: "Tìm vị trí",
    ROW: "Số hàng", COLUMN: "Số cột", ROWS: "Số hàng vùng",
    TODAY: "Hôm nay", NOW: "Bây giờ",
    YEAR: "Năm", MONTH: "Tháng", DAY: "Ngày",
    SEQUENCE: "Dãy số", FILTER: "Lọc dòng", SORT: "Sắp xếp",
    UNIQUE: "Duy nhất", TRANSPOSE: "Hoán vị", FLATTEN: "Trải phẳng",
    ARRAY_CONSTRAIN: "Giới hạn mảng", TEXTJOIN: "Nối có phân cách",
};


// ============================================================
// STATE
// ============================================================
const state = {
    scenarioId: null,
    blockId: null,
    workbook: createWorkbook(),
    originalWorkbook: null,
    selection: {
        anchor: { r: 0, c: 0 },
        focus:  { r: 0, c: 0 },
        selecting: false,
        // ⭐ Mouse-Excel upgrade: multi-range (Ctrl+Click) — extras giữ các vùng rời rạc đã chốt.
        // anchor/focus vẫn là vùng chính → 100% backward-compat với mọi getSelectionRange() cũ.
        extraRanges: [],
        headerDrag: null,
        addMode: false
    },
    editing: null,
    dirty: false,
    history: { past: [], future: [] },
    clipboard: null,
    clipboardMeta: null,
    cutRange: null,
    copyRange: null,
    paintFormat: null,
    formatPainterSrc: null,
    formatPainterActive: false,
    trace: null,
    lastFill: null,
    fxRefs: null,
    pick: null,
    recentColors: [],
    borderLine: { style: "thin", color: "#000000" },
    zoom: 1,
    showFormulas: false,
    selectedChartId: null,
    selectedPictureId: null,
    viewMode: "normal",
    sheetGroup: [],
    formulaCache: new Map(),
    formulaStack: new Set(),
    filling: null,
    fillingCtx: null,      // ⭐ Excel: chuột phải kéo fill-handle → menu tùy chọn fill
    endMode: false,        // ⭐ Excel: chế độ End (End + phím mũi tên → biên dữ liệu)
    moving: null,
    drawing: null,
    edgeScroll: null,
    lastMouse: { x: 0, y: 0 },
    filterCol: null,
    pendingRuntimeUpdate: null,
    lastRuntimeSyncTs: 0
};


// ============================================================
// DOM
// ============================================================
/** @param {string} id @returns {any} */
const $ = (id) => document.getElementById(id);
const gridScroll = $("gridScroll");
const gridSpacer = $("gridSpacer");
const fillHandle = $("fillHandle");
const colHeadScroll = $("colHeadScroll");
const colHeadInner = $("colHeadInner");
const rowHeadScroll = $("rowHeadScroll");
const rowHeadInner = $("rowHeadInner");
const tabListEl = $("tabList");
const fbAddr = $("fbAddr");
const fbValue = $("fbValue");
const warnBanner = $("warnBanner");
const ctxMenu = $("ctxMenu");
const filterDD = $("filterDropdown");


// ============================================================
// HELPERS
// ============================================================
function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
}
function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function setStatus(kind, text) {
    const dot = $("sbDot");
    if (dot) dot.className = "sb-dot " + (kind || "");
    const t = $("sbText");
    if (t) t.textContent = text || "";
}


// ============================================================
// COLUMN / ROW SIZE
// ============================================================
function ensureSizes(sheet) {
    if (!sheet.colWidths || typeof sheet.colWidths !== "object") sheet.colWidths = {};
    if (!sheet.rowHeights || typeof sheet.rowHeights !== "object") sheet.rowHeights = {};
    if (!sheet.filters || typeof sheet.filters !== "object") sheet.filters = {};
    if (sheet.autoFilter == null) sheet.autoFilter = false;
    if (sheet.filterRange === undefined) sheet.filterRange = null;
    if (!sheet.formats || typeof sheet.formats !== "object") sheet.formats = {};
    if (!sheet.comments || typeof sheet.comments !== "object") sheet.comments = {};
    if (!sheet.validations || typeof sheet.validations !== "object") sheet.validations = {};
    if (!Array.isArray(sheet.mergeCells)) sheet.mergeCells = [];
    if (!Array.isArray(sheet.conditionalFormats)) sheet.conditionalFormats = [];
    if (!sheet.borders || typeof sheet.borders !== "object") sheet.borders = {};
    if (!Array.isArray(sheet.hiddenRows)) sheet.hiddenRows = [];
    if (!Array.isArray(sheet.hiddenCols)) sheet.hiddenCols = [];
    if (!sheet.split || typeof sheet.split !== "object" || Array.isArray(sheet.split)) sheet.split = { x: 0, y: 0 };
    if (!Number.isFinite(sheet.split.x)) sheet.split.x = 0;
    if (!Number.isFinite(sheet.split.y)) sheet.split.y = 0;
}
function ensureAllSizes() {
    for (const s of state.workbook.sheets || []) ensureSizes(s);
}
function getColWidth(sheet, c) {
    // ⭐ Excel: cột ẩn rộng 0 — không để lại dải trống
    if (isColHidden(sheet, c)) return 0;
    const w = sheet.colWidths?.[c];
    const base = Number.isFinite(w) ? clamp(w, MIN_COL_W, MAX_COL_W) : DEFAULT_COL_W;
    return Math.round(base * (state.zoom || 1));
}
function getRowHeight(sheet, r) {
    // ⭐ Excel: hàng ẩn cao 0 — không để lại dải trống
    if (isRowHidden(sheet, r)) return 0;
    const h = sheet.rowHeights?.[r];
    const base = Number.isFinite(h) ? clamp(h, MIN_ROW_H, MAX_ROW_H) : DEFAULT_ROW_H;
    return Math.round(base * (state.zoom || 1));
}
// ⭐ Đưa chỉ số về ô nhìn thấy gần nhất (bản đồ chuột có thể rơi vào span 0 của hàng/cột ẩn)
function snapVisibleCol(s, c) {
    c = clamp(c, 0, s.cols - 1);
    if (!isColHidden(s, c)) return c;
    for (let d = 1; d < s.cols; d++) {
        if (c + d < s.cols && !isColHidden(s, c + d)) return c + d;
        if (c - d >= 0 && !isColHidden(s, c - d)) return c - d;
    }
    return c;
}
function snapVisibleRow(s, r) {
    r = clamp(r, 0, s.rows - 1);
    if (!isRowHidden(s, r)) return r;
    for (let d = 1; d < s.rows; d++) {
        if (r + d < s.rows && !isRowHidden(s, r + d)) return r + d;
        if (r - d >= 0 && !isRowHidden(s, r - d)) return r - d;
    }
    return r;
}
function buildColOffsets(sheet) {
    const arr = new Array(sheet.cols + 1);
    arr[0] = 0;
    for (let c = 0; c < sheet.cols; c++) arr[c + 1] = arr[c] + getColWidth(sheet, c);
    return arr;
}
function buildRowOffsets(sheet) {
    const arr = new Array(sheet.rows + 1);
    arr[0] = 0;
    for (let r = 0; r < sheet.rows; r++) arr[r + 1] = arr[r] + getRowHeight(sheet, r);
    return arr;
}
function findColByX(offsets, x) {
    if (x <= 0) return 0;
    if (x >= offsets[offsets.length - 1]) return offsets.length - 2;
    let lo = 0, hi = offsets.length - 1;
    while (lo < hi - 1) {
        const mid = (lo + hi) >>> 1;
        if (offsets[mid] <= x) lo = mid;
        else hi = mid;
    }
    return lo;
}
function findRowByY(offsets, y) {
    if (y <= 0) return 0;
    if (y >= offsets[offsets.length - 1]) return offsets.length - 2;
    let lo = 0, hi = offsets.length - 1;
    while (lo < hi - 1) {
        const mid = (lo + hi) >>> 1;
        if (offsets[mid] <= y) lo = mid;
        else hi = mid;
    }
    return lo;
}


// ============================================================
// FORMULA
// ============================================================
function computeCell(sheetName, row, col) {
    const s = findSheet(state.workbook, sheetName);
    if (!s) return FERR.REF;
    const addr = makeAddr(row, col);
    const raw = s.cells?.[addr];
    if (raw == null) return "";
    if (!isFormula(raw)) return raw;
    const cacheKey = sheetName + "!" + addr;
    if (state.formulaCache.has(cacheKey)) return state.formulaCache.get(cacheKey);
    if (state.formulaStack.has(cacheKey)) return FERR.CIRCULAR;
    if (state.formulaStack.size > MAX_DEPTH) return FERR.REF;
    state.formulaStack.add(cacheKey);
    let result;
    try {
        const ctx = {
            currentSheet: sheetName,
            getCell: (r, c, sheet) => computeCell(sheet || sheetName, r, c),
            getNamedRange: (name) => resolveNamedRange(state.workbook, name),
            // ⭐ v3.104.0 — tham chiếu 3-D (Sheet1:Sheet3!A1) cần thứ tự sheet
            getSheetNames: () => (Array.isArray(state.workbook?.sheets) ? state.workbook.sheets.map(x => x.name) : []),
            // ⭐ v3.109.0 — biên cho A:A / 1:1
            getSheetBounds: (sheet) => {
                const sh = findSheet(state.workbook, sheet || sheetName);
                return { rows: (sh && sh.rows) || 0, cols: (sh && sh.cols) || 0 };
            }
        };
        // ⭐ v3.106: nở structured refs (Table1[Col]) trước khi parse
        result = evaluateFormula(expandStructuredRefs(raw.slice(1), state.workbook, sheetName, addr), ctx);
    } catch {
        result = FERR.PARSE;
    } finally {
        state.formulaStack.delete(cacheKey);
    }
    state.formulaCache.set(cacheKey, result);
    return result;
}
function invalidateFormulaCache() { state.formulaCache.clear(); }
function isErrorValue(v) {
    return typeof v === "string" && v.startsWith("#") && v.endsWith("!");
}
function adjustFormula(formula, dRow, dCol) {
    if (!isFormula(formula)) return formula;
    return formula.replace(
        /(\$?)([A-Z]+)(\$?)(\d+)/g,
        (m, dCol1, col, dRow1, row) => {
            let newCol = col, newRow = row;
            if (!dCol1) newCol = numToCol(colToNum(col) + dCol);
            if (!dRow1) newRow = String(parseInt(row, 10) + dRow);
            return dCol1 + newCol + dRow1 + newRow;
        }
    );
}


// ============================================================
// FORMAT
// ============================================================
function getFormat(sheet, r, c) { return sheet.formats?.[makeAddr(r, c)] || null; }
function setFormat(sheet, r, c, patch) {
    if (!sheet.formats) sheet.formats = {};
    const key = makeAddr(r, c);
    const cur = sheet.formats[key] || {};
    const next = { ...cur, ...patch };
    const cleaned = {};
    for (const [k, v] of Object.entries(next)) {
        if (v !== false && v !== null && v !== undefined && v !== "") cleaned[k] = v;
    }
    if (Object.keys(cleaned).length === 0) delete sheet.formats[key];
    else sheet.formats[key] = cleaned;
}
function formatStyle(fmt) {
    if (!fmt) return "";
    const css = [];
    if (fmt.bold) css.push("font-weight:700");
    if (fmt.italic) css.push("font-style:italic");
    if (fmt.font) {
        const face = String(fmt.font).replace(/[^A-Za-z0-9 .-]/g, "").slice(0, 60).trim();
        if (face) css.push(`font-family:'${face}', Calibri, 'Segoe UI', sans-serif`);
    }
    if (Number.isFinite(fmt.size)) {
        const sz = clamp(fmt.size, 6, 96);
        css.push("font-size:" + sz + "pt");
        css.push("line-height:" + (sz * 1.22).toFixed(2) + "pt");
    }
    if (fmt.underline && fmt.strike) css.push("text-decoration:underline line-through");
    else if (fmt.underline) css.push("text-decoration:underline");
    else if (fmt.strike) css.push("text-decoration:line-through");
    if (fmt.color) css.push("color:" + fmt.color);
    if (fmt.bg) css.push("background:" + fmt.bg);
    if (fmt.align) css.push("text-align:" + fmt.align);
    if (fmt.wrap) css.push("white-space:normal;word-break:break-word;line-height:1.3");
    return css.join(";");
}
function formatGrouped(v, dec) {
    return v.toLocaleString("vi-VN", {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec
    });
}
function applyNumberFormat(v, fmt) {
    if (v == null || v === "") return "";
    if (isErrorValue(v)) return v;
    if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
    if (typeof v === "number") {
        const dec = fmt && Number.isInteger(fmt.decimals) && fmt.decimals >= 0 ? fmt.decimals : 0;
        if (fmt && fmt.currency) {
            return formatGrouped(v, dec) + " " + fmt.currency;
        }
        if (fmt && fmt.percent) {
            return formatGrouped(v * 100, dec) + "%";
        }
        if (fmt && fmt.comma) return formatGrouped(v, dec);
        if (fmt && Number.isInteger(fmt.decimals) && fmt.decimals >= 0) {
            return v.toFixed(fmt.decimals);
        }
        return String(v);
    }
    return String(v);
}


// ============================================================
// CONDITIONAL FORMAT — v3.105 (Excel 2021)
// Một lượt render dùng chung bảng thống kê vùng (memo) để rule
// top/average/duplicate/dataBar/colorScale/iconSet không tính lại từng ô.
// Trả về mô tả { css, icon, hideValue } — sheet.render quyết định chỗ vẽ.
// ============================================================
let _cfStatsCache = new Map();
function beginCfPass() { _cfStatsCache = new Map(); }

function cfRangeValues(sheet, range) {
    const p = cfRangeParts(range);
    if (!p) return [];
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
function cfStatsFor(sheet, fmt) {
    const key = (fmt.id || "?") + "|" + (fmt.range || "");
    if (_cfStatsCache.has(key)) return _cfStatsCache.get(key);
    const st = rangeStats(cfRangeValues(sheet, fmt.range));
    _cfStatsCache.set(key, st);
    return st;
}
function evalCfFormula(sheet, expr) {
    const s = String(expr || "").replace(/^\s*=/, "");
    if (!s) return null;
    const ctx = {
        currentSheet: sheet.name,
        getCell: (r, c, sh) => computeCell(sh || sheet.name, r, c),
        getNamedRange: (name) => resolveNamedRange(state.workbook, name),
        getSheetNames: () => (Array.isArray(state.workbook?.sheets) ? state.workbook.sheets.map(x => x.name) : []),
        getSheetBounds: (sh) => {
            const s2 = findSheet(state.workbook, sh || sheet.name);
            return { rows: (s2 && s2.rows) || 0, cols: (s2 && s2.cols) || 0 };
        }
    };
    return evaluateFormula(expandStructuredRefs(s, state.workbook, sheet.name, null), ctx);
}
// Rule "custom": Excel neo công thức theo ô gốc của phạm vi rồi dịch tham
// chiếu tương đối cho từng ô đang xét ($ = tuyệt đối, giữ nguyên).
function evalCfCellFormula(sheet, body, ctx) {
    const clean = String(body || "").replace(/^\s*=/, "");
    const p = ctx && ctx.range ? cfRangeParts(ctx.range) : null;
    const expr = p ? shiftFormulaRefs(clean, (ctx.row ?? p.r1) - p.r1, (ctx.col ?? p.c1) - p.c1) : clean;
    if (expr.includes("#REF!")) return false;
    const v = evalCfFormula(sheet, expr);
    if (typeof v === "boolean") return v;
    if (typeof v === "number") return v !== 0;
    const s = String(v ?? "").trim().toUpperCase();
    return s === "TRUE" || s === "1";
}
function conditionalDecorForCell(sheet, r, c, value) {
    const dec = { css: "", icon: null, hideValue: false };
    try {
        const cf = {
            statsFor: (fmt) => cfStatsFor(sheet, fmt),
            evalFormula: (expr) => evalCfFormula(sheet, expr)
        };
        const formats = getFormatsForCell(sheet, r, c, value, (expr, ctx) => {
            try {
                const m = String(expr || "").match(/^\s*\{\{([\s\S]+)\}\}\s*$/);
                if (!m) return false;
                const body = m[1].trim();
                if (/^(value|contains)\b/i.test(body)) return !!evalCustomCondition(body, ctx);
                return !!evalCfCellFormula(sheet, body, ctx);
            } catch { return false; }
        }, cf);
        if (!formats.length) return dec;
        const parts = [];
        for (const f of formats) {
            const css = cfStyleCss(f.style || {});
            const cond = f.cond || {};
            const kind = cfKind(cond);
            const stats = cf.statsFor(f);
            if (kind === "dataBar") {
                const s = barCss(barSpan(value, cond, stats, cf), cond.color);
                if (s) css.push(s);
                if (cond.showValue === false && !dec.hideValue) { dec.hideValue = true; }
            } else if (kind === "colorScale") {
                const col = scaleColorFor(value, cond, stats, cf);
                if (col) css.push("background:" + col);
            } else if (kind === "iconSet" && !dec.icon) {
                const idx = iconIndexFor(value, cond, stats, cf);
                if (idx != null) {
                    dec.icon = { set: cond.set || "3Arrows", idx, count: iconCount(cond.set) };
                    if (cond.showValue === false) dec.hideValue = true;
                }
            }
            if (css.length) parts.push(css.join(";"));
        }
        // parts theo thứ tự ưu tiên giảm dần; đảo ngược để rule ưu tiên cao nhất
        // ghi CUỐI chuỗi inline -> trình duyệt cho nó thắng khi trùng tính chất.
        dec.css = parts.reverse().join(";");
    } catch {
        dec.css = "";
    }
    return dec;
}
function cfStyleCss(st) {
    const css = [];
    const deco = [];
    if (st.underline) deco.push("underline");
    if (st.strike) deco.push("line-through");
    if (deco.length) css.push("text-decoration:" + deco.join(" "));
    if (st.bold) css.push("font-weight:700");
    if (st.italic) css.push("font-style:italic");
    if (st.color) css.push("color:" + st.color);
    if (st.bg) css.push("background:" + st.bg);
    return css;
}
function evalCustomCondition(expr, ctxProxy) {
    const s = expr.trim();
    const val = ctxProxy.value;
    let m;
    if ((m = s.match(/^value\s*>\s*(.+)$/)))  return Number(val) > Number(m[1]);
    if ((m = s.match(/^value\s*<\s*(.+)$/)))  return Number(val) < Number(m[1]);
    if ((m = s.match(/^value\s*>=\s*(.+)$/))) return Number(val) >= Number(m[1]);
    if ((m = s.match(/^value\s*<=\s*(.+)$/))) return Number(val) <= Number(m[1]);
    if ((m = s.match(/^value\s*==\s*(.+)$/))) return String(val) === m[1].replace(/^["']|["']$/g, "");
    if ((m = s.match(/^value\s*!=\s*(.+)$/))) return String(val) !== m[1].replace(/^["']|["']$/g, "");
    if ((m = s.match(/^contains\s*["'](.+)["']$/))) return String(val ?? "").toLowerCase().includes(m[1].toLowerCase());
    return false;
}


// ============================================================
// FILTER — Excel-like (sort + clear + lọc điều kiện + checklist)
// Mô hình lọc: s.filters[c] = { values?: [...], cond?: { op, v1, v2 } }
// values-only cũ vẫn chạy (backward-compat).
// ============================================================
const FILTER_OPS = [
    ["", "(Không điều kiện)"],
    ["equals", "Bằng"],
    ["notEquals", "Khác"],
    ["gt", "Lớn hơn (>)"],
    ["gte", "Lớn hơn hoặc bằng (≥)"],
    ["lt", "Nhỏ hơn (<)"],
    ["lte", "Nhỏ hơn hoặc bằng (≤)"],
    ["between", "Giữa (từ–đến)"],
    ["contains", "Chứa chuỗi"],
    ["notContains", "Không chứa"],
    ["beginsWith", "Bắt đầu bằng"],
    ["endsWith", "Kết thúc bằng"],
];
function matchFilterCond(rawVal, cond) {
    if (!cond || !cond.op) return true;
    const s = String(rawVal ?? "");
    const num = Number(s);
    const n1 = Number(cond.v1);
    const n2 = Number(cond.v2);
    const bothNum = s.trim() !== "" && Number.isFinite(num) && Number.isFinite(n1);
    const cmp = bothNum ? num - n1 : s.localeCompare(String(cond.v1 ?? ""), "vi");
    const low = s.toLowerCase(), q = String(cond.v1 ?? "").toLowerCase();
    switch (cond.op) {
        case "equals": return bothNum ? num === n1 : s === String(cond.v1 ?? "");
        case "notEquals": return bothNum ? num !== n1 : s !== String(cond.v1 ?? "");
        case "gt": return cmp > 0;
        case "gte": return cmp >= 0;
        case "lt": return cmp < 0;
        case "lte": return cmp <= 0;
        case "between": {
            if (!bothNum || !Number.isFinite(n2)) return false;
            const lo = Math.min(n1, n2), hi = Math.max(n1, n2);
            return num >= lo && num <= hi;
        }
        case "contains": return low.includes(q);
        case "notContains": return !low.includes(q);
        case "beginsWith": return low.startsWith(q);
        case "endsWith": return low.endsWith(q);
        default: return true;
    }
}
function getFilterRange(sheet) {
    const fr = sheet?.filterRange;
    if (!fr || typeof fr !== "object") return null;
    if (![fr.r1, fr.r2, fr.c1, fr.c2].every(Number.isInteger)) return null;
    if (fr.r2 < fr.r1 || fr.c2 < fr.c1) return null;
    return {
        r1: clamp(fr.r1, 0, sheet.rows - 1),
        r2: clamp(fr.r2, 0, sheet.rows - 1),
        c1: clamp(fr.c1, 0, sheet.cols - 1),
        c2: clamp(fr.c2, 0, sheet.cols - 1)
    };
}
function isRowVisible(sheet, r) {
    if (isRowHidden(sheet, r)) return false;
    const fr = getFilterRange(sheet);
    if (!sheet.autoFilter || !fr) return true;
    // Excel: AutoFilter chỉ ẩn hàng dữ liệu bên trong vùng lọc.
    if (r <= fr.r1 || r > fr.r2) return true;
    for (const [colStr, filter] of Object.entries(sheet.filters || {})) {
        if (!filter) continue;
        const col = parseInt(colStr, 10);
        if (col < fr.c1 || col > fr.c2) continue;
        const raw = getCellAt(sheet.cells, r, col);
        if (filter.cond && filter.cond.op) {
            if (!matchFilterCond(raw, filter.cond)) return false;
        }
        if (Array.isArray(filter.values) && filter.values.length > 0) {
            const v = String(raw ?? "");
            if (!filter.values.includes(v)) return false;
        }
    }
    return true;
}
function hasActiveFilter(sheet) {
    const fr = getFilterRange(sheet);
    if (!sheet.autoFilter || !fr) return false;
    for (const [colStr, filter] of Object.entries(sheet.filters || {})) {
        const col = parseInt(colStr, 10);
        if (col < fr.c1 || col > fr.c2) continue;
        if (!filter) continue;
        if (filter.cond && filter.cond.op) return true;
        if (Array.isArray(filter.values) && filter.values.length > 0) return true;
    }
    return false;
}


// ============================================================
// UTILITY
// ============================================================
function downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}


// ============================================================
// BEFORE UNLOAD
// ============================================================
window.addEventListener("beforeunload", (e) => {
    if (state.dirty) { e.preventDefault(); e.returnValue = ""; }
});


// ============================================================
// EXPORTS (toàn bộ declaration top-level của core)
// ============================================================
export {
  _internalClipboard,
  writeClipboardText,
  readClipboardText,
  DEFAULT_COL_W,
  DEFAULT_ROW_H,
  SHEET_READY_TEXT,
  MIN_COL_W,
  MIN_ROW_H,
  MAX_COL_W,
  MAX_ROW_H,
  BUFFER_ROWS,
  BUFFER_COLS,
  MAX_UNDO,
  MAX_DEPTH,
  EDGE_MODE_LABELS,
  FN_DESCRIPTIONS,
  state,
  $,
  gridScroll,
  gridSpacer,
  fillHandle,
  colHeadScroll,
  colHeadInner,
  rowHeadScroll,
  rowHeadInner,
  tabListEl,
  fbAddr,
  fbValue,
  warnBanner,
  ctxMenu,
  filterDD,
  esc,
  clamp,
  clone,
  setStatus,
  ensureSizes,
  ensureAllSizes,
  getColWidth,
  getRowHeight,
  snapVisibleCol,
  snapVisibleRow,
  buildColOffsets,
  buildRowOffsets,
  findColByX,
  findRowByY,
  computeCell,
  invalidateFormulaCache,
  isErrorValue,
  adjustFormula,
  getFormat,
  setFormat,
  formatStyle,
  applyNumberFormat,
  conditionalDecorForCell,
  beginCfPass,
  evalCustomCondition,
  FILTER_OPS,
  matchFilterCond,
  isRowVisible,
  getFilterRange,
  hasActiveFilter,
  downloadBlob
};
