// ============================================================
// P11 — Excel Tables (ListObject): model + structured references.
// Tham chiếu có cấu trúc: Table1 · Table1[Col] · [#Headers]/[#Totals] ·
// [@Col] / [[#This Row],[Col]] · [[A]:[B]] — nở về A1 trước khi parse.
// ============================================================

import { parseAddr, parseRange, makeAddr } from "./addr.js";
import { getCellAt } from "./sparse.js";
import { sheetTokenText } from "./formula.js";

const FREF = "#REF!";
const FVALUE = "#VALUE!";

// ============================================================
// Style catalog (id OOXML thật — dùng khi round-trip xlsx)
// ============================================================
export const TABLE_STYLES = [
    { id: "TableStyleLight1", label: "Light 1", head: { bg: "#ffffff", color: "#000000", bold: true }, band: "#ffffff", first: null, last: null },
    { id: "TableStyleLight8", label: "Light 8", head: { bg: "#4472c4", color: "#ffffff", bold: true }, band: "#d9e2f3", first: null, last: null },
    { id: "TableStyleLight9", label: "Light 9", head: { bg: "#ed7d31", color: "#ffffff", bold: true }, band: "#fbe5d6", first: null, last: null },
    { id: "TableStyleLight11", label: "Light 11", head: { bg: "#70ad47", color: "#ffffff", bold: true }, band: "#e2efda", first: null, last: null },
    { id: "TableStyleMedium2", label: "Medium 2", head: { bg: "#4472c4", color: "#ffffff", bold: true }, band: "#d9e2f3", first: "#cfd5ea", last: "#cfd5ea" },
    { id: "TableStyleMedium4", label: "Medium 4", head: { bg: "#ed7d31", color: "#ffffff", bold: true }, band: "#fbe5d6", first: "#f8cbad", last: "#f8cbad" },
    { id: "TableStyleMedium6", label: "Medium 6", head: { bg: "#70ad47", color: "#ffffff", bold: true }, band: "#e2efda", first: "#c6e0b4", last: "#c6e0b4" },
    { id: "TableStyleMedium9", label: "Medium 9", head: { bg: "#5b9bd5", color: "#ffffff", bold: true }, band: "#ddebf7", first: "#bdd7ee", last: "#bdd7ee" },
    { id: "TableStyleDark1", label: "Dark 1", head: { bg: "#000000", color: "#ffffff", bold: true }, band: "#d9d9d9", first: "#bfbfbf", last: "#bfbfbf" }
];

export function tableStyle(id) {
    return TABLE_STYLES.find((s) => s.id === id) || TABLE_STYLES[4];
}

// ============================================================
// Parts
// ============================================================
export function tableParts(t) {
    const all = parseRange(t.ref);
    const h = t.headerRowCount ? 1 : 0;
    const tot = t.totalsRowCount ? 1 : 0;
    return {
        all,
        header: h ? { r1: all.r1, r2: all.r1, c1: all.c1, c2: all.c2 } : null,
        body: { r1: all.r1 + h, r2: all.r2 - tot, c1: all.c1, c2: all.c2 },
        totals: tot ? { r1: all.r2, r2: all.r2, c1: all.c1, c2: all.c2 } : null
    };
}

export function tableColumnIndex(t, name) {
    const want = unescapeColumnName(String(name)).toLowerCase();
    return (t.columns || []).findIndex((c) => String(c.name).toLowerCase() === want);
}

export function findTableAt(sheet, row, col) {
    for (const t of sheet.tables || []) {
        const r = parseRange(t.ref);
        if (row >= r.r1 && row <= r.r2 && col >= r.c1 && col <= r.c2) return t;
    }
    return null;
}

export function tableByName(wb, name) {
    const want = String(name).toLowerCase();
    for (const s of wb.sheets || []) {
        for (const t of s.tables || []) {
            if (t.name.toLowerCase() === want) return { sheet: s, table: t };
        }
    }
    return null;
}

// AutoFilter của bảng: phủ header + body, KHÔNG gồm hàng Total.
export function tableAutoFilterRange(t) {
    const p = tableParts(t);
    const r2 = p.totals ? p.totals.r1 - 1 : p.all.r2;
    return { r1: p.all.r1, r2, c1: p.all.c1, c2: p.all.c2 };
}

// ============================================================
// Tên bảng / tên cột
// ============================================================
export function isValidTableName(name, wb, ignoreId = null) {
    const s = String(name ?? "").trim();
    if (!s || s.length > 255) return false;
    if (/\s/.test(s)) return false;
    if (/^[A-Za-z]{1,3}\d+$/i.test(s)) return false;   // giống địa chỉ ô
    if (/^R\d+C\d+$/i.test(s)) return false;            // R1C1
    if (!/^[A-Za-z_À-ɏ][A-Za-z0-9_.À-ɏ]*$/.test(s)) return false;
    for (const sh of wb.sheets || []) {
        for (const t of sh.tables || []) {
            if (t.id !== ignoreId && t.name.toLowerCase() === s.toLowerCase()) return false;
        }
    }
    return true;
}

export function nextTableName(wb) {
    let n = 1;
    while (tableByName(wb, "Table" + n)) n++;
    return "Table" + n;
}

function uniqueColumnName(existing, base) {
    const has = (nm) => existing.some((c) => String(c.name).toLowerCase() === nm.toLowerCase());
    if (!has(base)) return base;
    let n = 2;
    while (has(base + n)) n++;
    return base + n;
}

function columnsFromHeader(sheet, r, c1, c2) {
    const cols = [];
    for (let c = c1; c <= c2; c++) {
        const raw = getCellAt(sheet.cells, r, c);
        const base = raw == null || raw === "" ? "Column" + (c - c1 + 1) : String(raw);
        cols.push({ name: uniqueColumnName(cols, base), fn: null });
    }
    return cols;
}

// ============================================================
// CRUD
// ============================================================
export function createTable(wb, sheetName, opts = {}) {
    const sheet = (wb.sheets || []).find((s) => s.name === sheetName);
    if (!sheet) throw new Error("Không tìm thấy sheet: " + sheetName);
    if (!Array.isArray(sheet.tables)) sheet.tables = [];
    const r = parseRange(opts.ref);
    const headerRowCount = opts.hasHeader === false ? 0 : 1;
    const totalsRowCount = opts.totalsRowCount ? 1 : 0;
    if (r.r2 - r.r1 + 1 < headerRowCount + totalsRowCount + 1) {
        throw new Error("Bảng cần ít nhất một hàng dữ liệu");
    }
    for (const t of sheet.tables) {
        const o = parseRange(t.ref);
        if (r.r1 <= o.r2 && r.r2 >= o.r1 && r.c1 <= o.c2 && r.c2 >= o.c1) {
            throw new Error("Vùng bảng chồng lấn bảng khác: " + t.name);
        }
    }
    const name = opts.name ? String(opts.name).trim() : nextTableName(wb);
    if (!isValidTableName(name, wb)) throw new Error("Tên bảng không hợp lệ hoặc đã tồn tại: " + name);
    const columns = headerRowCount
        ? columnsFromHeader(sheet, r.r1, r.c1, r.c2)
        : Array.from({ length: r.c2 - r.c1 + 1 }, (_, i) => ({ name: "Column" + (i + 1), fn: null }));
    const t = {
        id: "tbl-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
        name,
        ref: makeAddr(r.r1, r.c1) + ":" + makeAddr(r.r2, r.c2),
        headerRowCount,
        totalsRowCount,
        columns,
        style: opts.style || "TableStyleMedium2",
        showRowStripes: opts.showRowStripes !== false,
        showColumnStripes: !!opts.showColumnStripes,
        showFirstColumn: !!opts.showFirstColumn,
        showLastColumn: !!opts.showLastColumn,
        showFilterButton: opts.showFilterButton !== false
    };
    sheet.tables.push(t);
    return t;
}

export function removeTable(wb, sheetName, idOrName) {
    const sheet = (wb.sheets || []).find((s) => s.name === sheetName);
    if (!sheet || !Array.isArray(sheet.tables)) return false;
    const i = sheet.tables.findIndex((t) => t.id === idOrName || t.name.toLowerCase() === String(idOrName).toLowerCase());
    if (i < 0) return false;
    sheet.tables.splice(i, 1);
    return true;
}

export function renameTable(wb, sheetName, idOrName, newName) {
    const sheet = (wb.sheets || []).find((s) => s.name === sheetName);
    const t = (sheet?.tables || []).find((x) => x.id === idOrName || x.name.toLowerCase() === String(idOrName).toLowerCase());
    if (!t) throw new Error("Không tìm thấy bảng: " + idOrName);
    const nm = String(newName).trim();
    if (!isValidTableName(nm, wb, t.id)) throw new Error("Tên bảng không hợp lệ hoặc đã tồn tại: " + nm);
    const old = t.name;
    t.name = nm;
    if (old.toLowerCase() !== nm.toLowerCase()) {
        for (const sh of wb.sheets || []) {
            for (const [addr, v] of Object.entries(sh.cells || {})) {
                if (typeof v === "string" && v.startsWith("=")) {
                    const nv = rewriteTableNameInFormula(v, old, nm);
                    if (nv !== v) sh.cells[addr] = nv;
                }
            }
        }
    }
    return t;
}

export function resizeTable(wb, sheetName, idOrName, newRef) {
    const sheet = (wb.sheets || []).find((s) => s.name === sheetName);
    const t = (sheet?.tables || []).find((x) => x.id === idOrName || x.name.toLowerCase() === String(idOrName).toLowerCase());
    if (!t) throw new Error("Không tìm thấy bảng: " + idOrName);
    const r = parseRange(newRef);
    if (r.r2 - r.r1 + 1 < t.headerRowCount + t.totalsRowCount + 1) {
        throw new Error("Bảng cần ít nhất một hàng dữ liệu");
    }
    for (const o of sheet.tables) {
        if (o.id === t.id) continue;
        const b = parseRange(o.ref);
        if (r.r1 <= b.r2 && r.r2 >= b.r1 && r.c1 <= b.c2 && r.c2 >= b.c1) {
            throw new Error("Vùng bảng chồng lấn bảng khác: " + o.name);
        }
    }
    const old = parseRange(t.ref);
    const width = r.c2 - r.c1 + 1;
    const cols = [];
    for (let i = 0; i < width; i++) {
        const src = i < t.columns.length && (r.c1 + i) <= old.c2 ? t.columns[i] : null;
        cols.push(src || { name: uniqueColumnName(cols, "Column" + (i + 1)), fn: null });
    }
    t.columns = cols;
    t.ref = makeAddr(r.r1, r.c1) + ":" + makeAddr(r.r2, r.c2);
    return t;
}

// Đồng bộ tên cột từ giá trị hàng header (gọi sau khi sửa ô header).
export function syncTableColumnNames(sheet, t) {
    if (!t.headerRowCount) return;
    const r = parseRange(t.ref);
    const seen = [];
    for (let i = 0; i < t.columns.length; i++) {
        const raw = getCellAt(sheet.cells, r.r1, r.c1 + i);
        const base = raw == null || raw === "" ? "Column" + (i + 1) : String(raw);
        const nm = uniqueColumnName(seen, base);
        t.columns[i].name = nm;
        seen.push({ name: nm });
    }
}

// ============================================================
// Shift theo insert/delete hàng·cột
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

// kind: "row" | "col"; count > 0 = insert tại index, count < 0 = xóa |count| từ index.
// Bảng mất hết hàng dữ liệu / hết cột → bị gỡ (công thức trỏ tới → #REF!).
export function shiftTablesForSheet(sheet, kind, index, count) {
    if (!Array.isArray(sheet.tables) || !sheet.tables.length || !count) return;
    const isInsert = count > 0;
    const n = Math.abs(count);
    const keep = [];
    for (const t of sheet.tables) {
        const r = parseRange(t.ref);
        let r1 = r.r1, r2 = r.r2, c1 = r.c1, c2 = r.c2;
        if (kind === "row") [r1, r2] = shiftSpan(r.r1, r.r2, index, n, isInsert);
        else [c1, c2] = shiftSpan(r.c1, r.c2, index, n, isInsert);
        if (r2 - r1 + 1 < t.headerRowCount + t.totalsRowCount + 1 || c2 < c1) continue;
        const width = c2 - c1 + 1;
        if (kind === "col") {
            if (isInsert && index >= r.c1 && index <= r.c2) {
                const at = index - c1;
                for (let i = 0; i < n; i++) t.columns.splice(at + i, 0, { name: uniqueColumnName(t.columns, "Column" + (width + i)), fn: null });
            } else if (!isInsert) {
                const from = Math.max(0, index - r.c1);
                const del = Math.max(0, Math.min(index + n, r.c2 + 1) - Math.max(index, r.c1));
                t.columns.splice(from, del);
            }
        }
        t.columns = t.columns.slice(0, width);
        while (t.columns.length < width) t.columns.push({ name: uniqueColumnName(t.columns, "Column" + (t.columns.length + 1)), fn: null });
        t.ref = makeAddr(r1, c1) + ":" + makeAddr(r2, c2);
        keep.push(t);
    }
    sheet.tables = keep;
}

// ============================================================
// Convert to Range — nướng style bảng thành format ô rồi gỡ bảng
// ============================================================
export function bakeTableFormats(sheet, t) {
    const st = tableStyle(t.style);
    const p = tableParts(t);
    const put = (row, col, fmt) => {
        const addr = makeAddr(row, col);
        sheet.formats[addr] = { ...(sheet.formats[addr] || {}), ...fmt };
    };
    for (let c = p.all.c1; c <= p.all.c2; c++) {
        if (p.header) put(p.header.r1, c, { bg: st.head.bg, color: st.head.color, bold: !!st.head.bold });
        if (p.totals) put(p.totals.r1, c, { bold: true, ...(st.first ? { bg: st.first } : {}) });
    }
    for (let r = p.body.r1; r <= p.body.r2; r++) {
        for (let c = p.all.c1; c <= p.all.c2; c++) {
            const fmt = {};
            if (t.showRowStripes && (r - p.body.r1) % 2 === 1 && st.band !== "#ffffff") fmt.bg = st.band;
            if (t.showColumnStripes && (c - p.all.c1) % 2 === 1 && st.band !== "#ffffff") fmt.bg = st.band;
            if (t.showFirstColumn && c === p.all.c1 && st.first) { fmt.bg = st.first; fmt.bold = true; }
            if (t.showLastColumn && c === p.all.c2 && st.last) { fmt.bg = st.last; fmt.bold = true; }
            if (Object.keys(fmt).length) put(r, c, fmt);
        }
    }
}

// ============================================================
// Structured references
// ============================================================
function unescapeColumnName(s) {
    return String(s).replace(/'([[\]#@'])/g, "$1");
}

// Tách nội dung trong [...] thành các segment theo dấu phẩy cấp cao nhất.
function splitSegments(inner) {
    const out = [];
    let depth = 0, cur = "";
    for (let i = 0; i < inner.length; i++) {
        const ch = inner[i];
        if (ch === "'" && i + 1 < inner.length) { cur += ch + inner[i + 1]; i++; continue; }
        if (ch === "[") depth++;
        if (ch === "]") depth--;
        if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; continue; }
        cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
}

function parseBracketSpec(inner) {
    const spec = { rowMode: "data", cols: [] };
    for (const seg of splitSegments(inner)) {
        if (!seg) continue;
        // Span [A]:[B]
        const span = /^\[([^[\]]*)\]:\[([^[\]]*)\]$/.exec(seg);
        if (span) { spec.cols.push({ from: span[1], to: span[2] }); continue; }
        const item = seg.startsWith("[") && seg.endsWith("]") ? seg.slice(1, -1) : seg;
        const low = item.toLowerCase();
        if (low === "#all") { spec.rowMode = "all"; continue; }
        if (low === "#headers") { spec.rowMode = "headers"; continue; }
        if (low === "#data") { spec.rowMode = "data"; continue; }
        if (low === "#totals") { spec.rowMode = "totals"; continue; }
        if (low === "#this row") { spec.rowMode = "this"; continue; }
        if (item.startsWith("@")) { spec.rowMode = "this"; spec.cols.push({ name: item.slice(1) }); continue; }
        spec.cols.push({ name: item });
    }
    return spec;
}

function resolveStructured(t, tableSheetName, spec, curSheetName, cellAddr) {
    const p = tableParts(t);
    let r1, r2;
    if (spec.rowMode === "this") {
        if (!cellAddr) return FVALUE;
        const cr = parseAddr(cellAddr).row;
        if (cr < p.all.r1 || cr > p.all.r2) return FVALUE;
        r1 = r2 = cr;
    } else if (spec.rowMode === "headers") {
        if (!p.header) return FREF;
        r1 = r2 = p.header.r1;
    } else if (spec.rowMode === "totals") {
        if (!p.totals) return FREF;
        r1 = r2 = p.totals.r1;
    } else if (spec.rowMode === "all") {
        r1 = p.all.r1; r2 = p.all.r2;
    } else {
        r1 = p.body.r1; r2 = p.body.r2;
    }
    let c1 = p.all.c1, c2 = p.all.c2;
    if (spec.cols.length) {
        c1 = Infinity; c2 = -Infinity;
        for (const col of spec.cols) {
            if (col.from != null) {
                const a = tableColumnIndex(t, col.from), b = tableColumnIndex(t, col.to);
                if (a < 0 || b < 0) return FREF;
                c1 = Math.min(c1, p.all.c1 + Math.min(a, b));
                c2 = Math.max(c2, p.all.c1 + Math.max(a, b));
            } else {
                const i = tableColumnIndex(t, col.name);
                if (i < 0) return FREF;
                c1 = Math.min(c1, p.all.c1 + i);
                c2 = Math.max(c2, p.all.c1 + i);
            }
        }
    }
    if (r2 < r1 || c2 < c1) return FREF;
    const ref = r1 === r2 && c1 === c2 ? makeAddr(r1, c1) : makeAddr(r1, c1) + ":" + makeAddr(r2, c2);
    return tableSheetName === curSheetName ? ref : sheetTokenText(tableSheetName) + "!" + ref;
}

const IDENT_START = /[A-Za-z_À-ɏ]/;
const IDENT_CHAR = /[A-Za-z0-9_.À-ɏ]/;

// Đọc vùng [...] cân bằng (tính cả escape ' trong tên cột). Trả về inner + vị trí sau ].
function readBrackets(expr, open) {
    let depth = 0;
    for (let i = open; i < expr.length; i++) {
        const ch = expr[i];
        if (ch === "'" && i + 1 < expr.length) { i++; continue; }
        if (ch === "[") depth++;
        else if (ch === "]") { depth--; if (depth === 0) return { inner: expr.slice(open + 1, i), end: i + 1 }; }
    }
    return null;
}

/**
 * Nở tham chiếu có cấu trúc trong công thức về vùng A1 trước khi parse.
 * Unknown table/column → #REF!; @/#This Row ngoài bảng → #VALUE!.
 * Chuỗi "..." được giữ nguyên.
 * onlyTable: chỉ nở tham chiếu của bảng này (Convert to Range), giữ bảng khác.
 */
export function expandStructuredRefs(expr, wb, sheetName, cellAddr, onlyTable = null) {
    const src = String(expr);
    const hasTables = (wb.sheets || []).some((s) => (s.tables || []).length);
    // Không bảng + không ngoặc vuông → chắc chắn không có structured ref.
    if (!hasTables && !src.includes("[")) return src;
    let out = "", i = 0;
    const curSheet = (wb.sheets || []).find((s) => s.name === sheetName);
    while (i < src.length) {
        const ch = src[i];
        if (ch === '"') {
            let j = i + 1;
            while (j < src.length) {
                if (src[j] === '"') { if (src[j + 1] === '"') { j += 2; continue; } break; }
                j++;
            }
            out += src.slice(i, Math.min(j + 1, src.length));
            i = j + 1;
            continue;
        }
        if (ch === "'") {
            let j = i + 1;
            while (j < src.length) {
                if (src[j] === "'") { if (src[j + 1] === "'") { j += 2; continue; } break; }
                j++;
            }
            out += src.slice(i, Math.min(j + 1, src.length));
            i = j + 1;
            continue;
        }
        if (ch === "[" && (i === 0 || !IDENT_CHAR.test(src[i - 1]))) {
            const br = readBrackets(src, i);
            // Chỉ [@…] / [[#…]] là structured ref implicit; [1,2] là array literal.
            if (br && /^\s*[@#]/.test(br.inner)) {
                const t = cellAddr && curSheet ? findTableAt(curSheet, parseAddr(cellAddr).row, parseAddr(cellAddr).col) : null;
                if (onlyTable && (!t || t.id !== onlyTable.id)) {
                    out += src.slice(i, br.end);
                    i = br.end;
                    continue;
                }
                out += t
                    ? resolveStructured(t, sheetName, parseBracketSpec(br.inner), sheetName, cellAddr)
                    : FVALUE;
                i = br.end;
                continue;
            }
        }
        if (IDENT_START.test(ch)) {
            let j = i + 1;
            while (j < src.length && IDENT_CHAR.test(src[j])) j++;
            const ident = src.slice(i, j);
            if (src[j] === "[") {
                const br = readBrackets(src, j);
                if (br) {
                    const hit = tableByName(wb, ident);
                    if (onlyTable && (!hit || hit.table.id !== onlyTable.id)) {
                        out += ident;
                        i = j;
                        continue;
                    }
                    out += hit
                        ? resolveStructured(hit.table, hit.sheet.name, parseBracketSpec(br.inner), sheetName, cellAddr)
                        : FREF;
                    i = br.end;
                    continue;
                }
            }
            const hit = tableByName(wb, ident);
            let k = j;
            while (k < src.length && /\s/.test(src[k])) k++;
            if (hit && src[k] !== "(") {
                if (onlyTable && hit.table.id !== onlyTable.id) {
                    out += ident;
                    i = j;
                    continue;
                }
                out += resolveStructured(hit.table, hit.sheet.name, { rowMode: "data", cols: [] }, sheetName, cellAddr);
                i = j;
                continue;
            }
            out += ident;
            i = j;
            continue;
        }
        out += ch;
        i++;
    }
    return out;
}

// Đổi tên bảng trong công thức (ngoài chuỗi), giữ phần còn lại nguyên vẹn.
export function rewriteTableNameInFormula(expr, oldName, newName) {
    const src = String(expr);
    const want = oldName.toLowerCase();
    let out = "", i = 0;
    while (i < src.length) {
        const ch = src[i];
        if (ch === '"' || ch === "'") {
            let j = i + 1;
            while (j < src.length) {
                if (src[j] === ch) { if (src[j + 1] === ch) { j += 2; continue; } break; }
                j++;
            }
            out += src.slice(i, Math.min(j + 1, src.length));
            i = j + 1;
            continue;
        }
        if (IDENT_START.test(ch)) {
            let j = i + 1;
            while (j < src.length && IDENT_CHAR.test(src[j])) j++;
            const ident = src.slice(i, j);
            let k = j;
            while (k < src.length && /\s/.test(src[k])) k++;
            if (ident.toLowerCase() === want && src[k] !== "(") {
                out += newName;
            } else {
                out += ident;
            }
            i = j;
            continue;
        }
        out += ch;
        i++;
    }
    return out;
}

// Tiện ích nhỏ cho UI/xlsx: giá trị ô header dạng text.
export function tableHeaderText(sheet, t, colIndex) {
    if (!t.headerRowCount) return t.columns[colIndex]?.name ?? "";
    const r = parseRange(t.ref);
    const v = getCellAt(sheet.cells, r.r1, r.c1 + colIndex);
    return v == null ? "" : String(v);
}