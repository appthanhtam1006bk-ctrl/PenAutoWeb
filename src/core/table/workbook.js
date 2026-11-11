// ============================================================
// Workbook DTO — sheets[], activeSheet, soft cap .xls
// ============================================================
import { numToCol, makeAddr, parseRange } from "./addr.js";
import { getRowValues } from "./sparse.js";
import { renameSheetRefs } from "./formula.js";
import { cellMatches, cfKind, needsStats, cfRangeParts } from "./condformat.js";
import { normalizeSparklineGroup } from "./sparklines.js";

export const SOFT_CAPS = {
    sheets: 255,
    rows: 65536,
    cols: 256,
    cellChars: 32767
};

// ⭐ Kiểu viền hợp lệ (khớp OOXML ST_BorderStyle)
export const BORDER_STYLES = [
    "thin", "medium", "thick", "dashed", "dotted", "double", "hair",
    "mediumDashed", "dashDot", "mediumDashDot", "dashDotDot",
    "mediumDashDotDot", "slantDashDot", "none"
];
export const BORDER_EDGES = ["top", "right", "bottom", "left"];

// ============================================================
// Soft caps
// ============================================================
export function checkSoftCaps(sheet) {
    const warnings = [];
    if (sheet.rows > SOFT_CAPS.rows) warnings.push(`${sheet.rows} hàng vượt chuẩn .xls (${SOFT_CAPS.rows})`);
    if (sheet.cols > SOFT_CAPS.cols) warnings.push(`${sheet.cols} cột vượt chuẩn .xls (${SOFT_CAPS.cols})`);
    return warnings;
}

// ============================================================
// Sheet factory
// ============================================================
export function createSheet(name, rows = 20, cols = 5, hasHeader = false) {
    return {
        name,
        rows,
        cols,
        hasHeader: !!hasHeader,
        cells: {},
        formats: {},
        comments: {},
        colWidths: {},
        rowHeights: {},
        // ⭐ v3.7: freeze theo số (0 = không freeze)
        freezeRows: 0,
        freezeCols: 0,
        // ⭐ backward-compat: giữ boolean cũ
        freezeTopRow: false,
        freezeFirstCol: false,
        // ⭐ v3.102: split view (px tại zoom 1) — loại trừ với freeze
        split: { x: 0, y: 0 },
        showGridlines: true,
        filters: {},
        autoFilter: false,
        filterRange: null,        // { r1, c1, r2, c2 } — vùng AutoFilter (hàng đầu = header)
        isDoc: false,
        hidden: false,
        protected: false,
        // ⭐ v3.6
        mergeCells: [],           // ["A1:C1", "A2:B2"]
        validations: {},          // { "A1": { type: "list", values: [...] } }
        conditionalFormats: [],   // [{ range: "A1:A10", cond: "...", style: {...} }]
        // ⭐ v3.6.1
        borders: {},              // { "A1": { top: {style, color}, ... } }
        // ⭐ v3.7: hidden rows/cols
        hiddenRows: [],           // [2, 5, 8] — 0-based indices
        hiddenCols: [],           // [1, 3] — 0-based indices
        // ⭐ v3.7: print area
        printArea: null,          // "A1:D20" hoặc null
        // ⭐ v3.92: biểu đồ (floating trên lưới)
        charts: [],               // [{ id, type, range, title, anchor, w, h }]
        // ⭐ v3.93: ảnh (floating trên lưới)
        pictures: [],             // [{ id, src, name, anchor, w, h }]
        // ⭐ v3.94: hyperlink theo ô
        links: {},                // { "A1": { url, text } }
        // ⭐ v3.106: Excel Tables (ListObject)
        tables: [],               // [{ id, name, ref, headerRowCount, totalsRowCount, columns, style, show… }]
        // ⭐ v3.107: Sparklines (x14:sparklineGroup)
        sparklines: []            // [{ id, type, items:[{data,cell}], markers…, colors }]
    };
}


export function createWorkbook() {
    return {
        activeSheet: "Sheet1",
        sheets: [
            createSheet("Sheet1")
        ],
        // ⭐ v3.6
        namedRanges: {}           // { "TồnKho": { sheet: "Kho", range: "A1:D100" } }
    };
}

// ============================================================
// Normalize
// ============================================================
export function normalizeWorkbook(wb) {
    if (!wb || typeof wb !== "object") return createWorkbook();
    if (!Array.isArray(wb.sheets) || !wb.sheets.length) return createWorkbook();
    if (!wb.namedRanges || typeof wb.namedRanges !== "object") wb.namedRanges = {};

    for (const s of wb.sheets) {
        if (!s.name) s.name = "Sheet1";
        if (!Number.isFinite(s.rows) || s.rows < 1) s.rows = 20;
        if (!Number.isFinite(s.cols) || s.cols < 1) s.cols = 5;
        if (!s.cells || typeof s.cells !== "object") s.cells = {};
        if (!s.formats || typeof s.formats !== "object") s.formats = {};
        if (!s.comments || typeof s.comments !== "object") s.comments = {};
        if (!s.colWidths || typeof s.colWidths !== "object") s.colWidths = {};
        if (!s.rowHeights || typeof s.rowHeights !== "object") s.rowHeights = {};
        if (!s.filters || typeof s.filters !== "object") s.filters = {};
        if (typeof s.autoFilter !== "boolean") s.autoFilter = false;
        const fr = s.filterRange;
        if (fr && [fr.r1, fr.r2, fr.c1, fr.c2].every(Number.isInteger)
            && fr.r2 >= fr.r1 && fr.c2 >= fr.c1) {
            s.filterRange = {
                r1: Math.max(0, Math.min(s.rows - 1, fr.r1)),
                r2: Math.max(0, Math.min(s.rows - 1, fr.r2)),
                c1: Math.max(0, Math.min(s.cols - 1, fr.c1)),
                c2: Math.max(0, Math.min(s.cols - 1, fr.c2))
            };
            const fcols = Object.keys(s.filters).map(Number).filter(n => n >= s.filterRange.c1 && n <= s.filterRange.c2);
            if (!fcols.length) s.filters = {};
        } else {
            s.filterRange = null;
            if (!Object.keys(s.filters).length) s.autoFilter = false;
        }
        // Tương thích ngược: filters cũ chưa có filterRange → suy ra vùng từ ô dữ liệu.
        if (!s.filterRange && Object.keys(s.filters).length) {
            const addrs = Object.keys(s.cells || {});
            let maxR = 0;
            let minC = s.cols;
            let maxC = 0;
            for (const a of addrs) {
                const m = /^([A-Z]+)(\d+)$/i.exec(a);
                if (!m) continue;
                let c = 0;
                for (const ch of m[1].toUpperCase()) c = c * 26 + (ch.charCodeAt(0) - 64);
                maxR = Math.max(maxR, parseInt(m[2], 10) - 1);
                minC = Math.min(minC, c - 1);
                maxC = Math.max(maxC, c - 1);
            }
            const cols = Object.keys(s.filters).map(Number).filter(Number.isInteger);
            if (cols.length) {
                minC = Math.min(minC, ...cols);
                maxC = Math.max(maxC, ...cols);
                s.filterRange = {
                    r1: 0,
                    r2: Math.min(s.rows - 1, maxR),
                    c1: Math.max(0, minC),
                    c2: Math.min(s.cols - 1, maxC)
                };
                s.autoFilter = true;
            }
        }
        if (s.filterRange && !s.autoFilter) s.autoFilter = true;
        if (!Array.isArray(s.mergeCells)) s.mergeCells = [];
        if (!s.validations || typeof s.validations !== "object") s.validations = {};
        if (!Array.isArray(s.conditionalFormats)) s.conditionalFormats = [];
        // ⭐ v3.106: Excel Tables — normalize idempotent
        s.tables = (Array.isArray(s.tables) ? s.tables : []).filter(t => {
            if (!t || typeof t !== "object" || typeof t.name !== "string" || !t.name) return false;
            if (typeof t.ref !== "string") return false;
            try { parseRange(t.ref); return true; } catch { return false; }
        });
        for (const t of s.tables) {
            if (typeof t.id !== "string" || !t.id) t.id = `tbl-${s.name}-${t.name}`;
            t.headerRowCount = t.headerRowCount ? 1 : 0;
            t.totalsRowCount = t.totalsRowCount ? 1 : 0;
            const tr = parseRange(t.ref);
            const width = tr.c2 - tr.c1 + 1;
            if (!Array.isArray(t.columns)) t.columns = [];
            t.columns = t.columns.slice(0, width).map((c, i) => ({
                name: String(c && c.name ? c.name : "Column" + (i + 1)),
                fn: c && c.fn != null ? c.fn : null
            }));
            while (t.columns.length < width) t.columns.push({ name: "Column" + (t.columns.length + 1), fn: null });
            if (typeof t.style !== "string" || !t.style) t.style = "TableStyleMedium2";
            t.showRowStripes = t.showRowStripes !== false;
            t.showColumnStripes = !!t.showColumnStripes;
            t.showFirstColumn = !!t.showFirstColumn;
            t.showLastColumn = !!t.showLastColumn;
            t.showFilterButton = t.showFilterButton !== false;
        }
        // ⭐ v3.107: Sparklines — normalize idempotent
        s.sparklines = (Array.isArray(s.sparklines) ? s.sparklines : [])
            .map((g, i) => normalizeSparklineGroup(g, i)).filter(Boolean);
        // ⭐ v3.92: biểu đồ
        if (!Array.isArray(s.charts)) s.charts = [];
        const types = ["column", "bar", "line", "pie"];
        s.charts = s.charts.filter(ch => ch && typeof ch === "object").map((ch, i) => ({
            id: String(ch.id || `chart-${i + 1}`),
            type: types.includes(ch.type) ? ch.type : "column",
            range: typeof ch.range === "string" ? ch.range : "",
            title: typeof ch.title === "string" ? ch.title : "Biểu đồ",
            anchor: typeof ch.anchor === "string" ? ch.anchor : "A1",
            w: Number.isFinite(ch.w) ? Math.max(120, Math.min(2000, ch.w)) : 360,
            h: Number.isFinite(ch.h) ? Math.max(80, Math.min(1600, ch.h)) : 220,
            dx: Number.isFinite(ch.dx) ? ch.dx : 0,
            dy: Number.isFinite(ch.dy) ? ch.dy : 0
        })).filter(ch => ch.range);
        // ⭐ v3.93: ảnh
        if (!Array.isArray(s.pictures)) s.pictures = [];
        s.pictures = s.pictures.filter(p => p && typeof p === "object"
            && typeof p.src === "string" && p.src.startsWith("data:image/")
            && p.src.length <= 5 * 1024 * 1024).map((p, i) => ({
                id: String(p.id || `picture-${i + 1}`),
                src: p.src,
                name: typeof p.name === "string" ? p.name : `Ảnh ${i + 1}`,
                anchor: typeof p.anchor === "string" ? p.anchor : "A1",
                w: Number.isFinite(p.w) ? Math.max(24, Math.min(2000, p.w)) : 320,
                h: Number.isFinite(p.h) ? Math.max(24, Math.min(2000, p.h)) : 200,
                dx: Number.isFinite(p.dx) ? p.dx : 0,
                dy: Number.isFinite(p.dy) ? p.dy : 0,
                naturalW: Number.isFinite(p.naturalW) ? p.naturalW : (Number.isFinite(p.w) ? p.w : 320),
                naturalH: Number.isFinite(p.naturalH) ? p.naturalH : (Number.isFinite(p.h) ? p.h : 200)
            }));
        // ⭐ v3.94: hyperlink
        if (!s.links || typeof s.links !== "object" || Array.isArray(s.links)) s.links = {};
        const linksOut = {};
        for (const [addr, link] of Object.entries(s.links)) {
            if (!link || typeof link !== "object") continue;
            if (typeof link.url !== "string" || !/^(https?|mailto):/i.test(link.url)) continue;
            linksOut[String(addr).toUpperCase()] = {
                url: link.url,
                text: typeof link.text === "string" ? link.text : ""
            };
        }
        s.links = linksOut;
        // ⭐ v3.6.1
        if (!s.borders || typeof s.borders !== "object") s.borders = {};

        // ⭐ v3.7: hiddenRows / hiddenCols
        if (!Array.isArray(s.hiddenRows)) s.hiddenRows = [];
        if (!Array.isArray(s.hiddenCols)) s.hiddenCols = [];
        // Lọc giá trị không hợp lệ
        s.hiddenRows = s.hiddenRows.filter(r => Number.isInteger(r) && r >= 0 && r < s.rows);
        s.hiddenCols = s.hiddenCols.filter(c => Number.isInteger(c) && c >= 0 && c < s.cols);

        // ⭐ v3.7: freezeRows / freezeCols — backward-compat
        if (!Number.isFinite(s.freezeRows) || s.freezeRows < 0) {
            // Derive từ boolean cũ
            s.freezeRows = s.freezeTopRow ? 1 : 0;
        }
        if (!Number.isFinite(s.freezeCols) || s.freezeCols < 0) {
            s.freezeCols = s.freezeFirstCol ? 1 : 0;
        }
        // Clamp
        s.freezeRows = Math.min(s.freezeRows, s.rows);
        s.freezeCols = Math.min(s.freezeCols, s.cols);
        // Sync boolean cũ từ số mới (để code cũ vẫn hoạt động)
        s.freezeTopRow = s.freezeRows > 0;
        s.freezeFirstCol = s.freezeCols > 0;

        // ⭐ v3.102: split (px @ zoom 1) — backward-compat
        if (!s.split || typeof s.split !== "object" || Array.isArray(s.split)) s.split = { x: 0, y: 0 };
        if (!Number.isFinite(s.split.x) || s.split.x < 0) s.split.x = 0;
        if (!Number.isFinite(s.split.y) || s.split.y < 0) s.split.y = 0;
        // Split và freeze loại trừ nhau — freeze thắng khi cả hai cùng có
        if (s.freezeRows > 0 || s.freezeCols > 0) s.split = { x: 0, y: 0 };

        // ⭐ v3.7: printArea
        if (s.printArea != null && typeof s.printArea !== "string") s.printArea = null;
        // ⭐ Page setup (Page Layout): orientation/paper/margins (mm)
        if (!s.pageSetup || typeof s.pageSetup !== "object") s.pageSetup = {};
        const ps = s.pageSetup;
        if (ps.orientation !== "landscape") ps.orientation = "portrait";
        if (!["A4", "A3", "Letter"].includes(ps.paper)) ps.paper = "A4";
        if (!ps.margins || typeof ps.margins !== "object") {
            ps.margins = { top: 19, right: 19, bottom: 19, left: 19 };
        }
        for (const k of ["top", "right", "bottom", "left"]) {
            if (!Number.isFinite(ps.margins[k]) || ps.margins[k] < 0) ps.margins[k] = 19;
        }

        if (typeof s.showGridlines !== "boolean") s.showGridlines = true;
        if (typeof s.isDoc !== "boolean") s.isDoc = false;
        if (typeof s.hidden !== "boolean") s.hidden = false;
        if (typeof s.protected !== "boolean") s.protected = false;
        s.hasHeader = !!s.hasHeader;
    }

    if (!wb.activeSheet || !wb.sheets.some(s => s.name === wb.activeSheet)) {
        wb.activeSheet = wb.sheets[0].name;
    }

    const active = wb.sheets.find(s => s.name === wb.activeSheet);
    if (active && active.isDoc) {
        const firstData = wb.sheets.find(s => !s.isDoc);
        if (firstData) wb.activeSheet = firstData.name;
    }
    // ⭐ Không để activeSheet là sheet đang ẩn.
    const active2 = wb.sheets.find(s => s.name === wb.activeSheet);
    if (active2 && active2.hidden) {
        const visible = wb.sheets.find(s => !s.hidden && !s.isDoc) ||
            wb.sheets.find(s => !s.hidden);
        if (visible) wb.activeSheet = visible.name;
    }

    return wb;
}

// ============================================================
// Sheet lookup
// ============================================================
export function findSheet(wb, name) {
    if (!wb || !Array.isArray(wb.sheets)) return null;
    // ⭐ v3.109.0 — Excel so tên sheet KHÔNG phân biệt hoa thường
    return wb.sheets.find(s => s && String(s.name).toLowerCase() ===
        String(name ?? "").toLowerCase()) || null;
}

export function getActiveSheet(wb) {
    if (!wb || !wb.sheets?.length) return null;
    return findSheet(wb, wb.activeSheet) || wb.sheets[0];
}

export function getDataSheets(wb) {
    if (!wb || !Array.isArray(wb.sheets)) return [];
    return wb.sheets.filter(s => !s.isDoc);
}

// ============================================================
// Mutations — Sheet
// ============================================================
export function addSheet(wb, name, rows = 20, cols = 5, hasHeader = false) {
    if (findSheet(wb, name)) throw new Error("Sheet đã tồn tại: " + name);
    const s = createSheet(name, rows, cols, hasHeader);
    const docIdx = wb.sheets.findIndex(x => x.isDoc);
    if (docIdx >= 0) wb.sheets.splice(docIdx, 0, s);
    else wb.sheets.push(s);
    return s;
}

export function removeSheet(wb, name) {
    const s = findSheet(wb, name);
    if (!s) return;
    if (s.isDoc) throw new Error("Không thể xóa sheet hướng dẫn");
    const dataSheets = getDataSheets(wb);
    if (dataSheets.length <= 1) throw new Error("Không thể xóa sheet cuối cùng");
    wb.sheets = wb.sheets.filter(x => x.name !== name);
    if (wb.activeSheet === name) {
        const firstData = getDataSheets(wb)[0];
        if (firstData) wb.activeSheet = firstData.name;
    }
    // ⭐ Xóa named ranges trỏ tới sheet này
    for (const [nrName, nr] of Object.entries(wb.namedRanges || {})) {
        if (nr && nr.sheet === name) delete wb.namedRanges[nrName];
    }
}

export function renameSheet(wb, oldName, newName) {
    if (findSheet(wb, newName)) throw new Error("Tên sheet đã tồn tại: " + newName);
    const s = findSheet(wb, oldName);
    if (!s) throw new Error("Không tìm thấy sheet: " + oldName);
    if (s.isDoc) throw new Error("Không thể đổi tên sheet hướng dẫn");
    s.name = newName;
    if (wb.activeSheet === oldName) wb.activeSheet = newName;
    // ⭐ Cập nhật named ranges trỏ tới sheet này
    for (const nr of Object.values(wb.namedRanges || {})) {
        if (nr && nr.sheet === oldName) nr.sheet = newName;
    }
    // ⭐ v3.104.0 — công thức tham chiếu chéo sheet phải theo tên mới
    //   (Sheet2!A1 · 'Bán hàng'!A1 · khối 3-D Sheet1:Sheet3!A1).
    if (oldName !== newName) {
        for (const sh of wb.sheets || []) {
            if (!sh || sh.isDoc || !sh.cells) continue;
            for (const [key, v] of Object.entries(sh.cells)) {
                if (typeof v !== "string" || !v.startsWith("=")) continue;
                const nv = renameSheetRefs(v, oldName, newName);
                if (nv !== v) sh.cells[key] = nv;
            }
        }
    }
}

export function setActiveSheet(wb, name) {
    if (!findSheet(wb, name)) throw new Error("Không tìm thấy sheet: " + name);
    wb.activeSheet = name;
}

/** Sheet hiển thị trên thanh tab (bỏ sheet đang ẩn). */
export function getVisibleSheets(wb) {
    if (!wb || !Array.isArray(wb.sheets)) return [];
    return wb.sheets.filter(s => !s.hidden);
}

/** Ẩn/hiện sheet; không cho ẩn sheet cuối cùng. */
export function setSheetHidden(wb, name, hidden) {
    const s = findSheet(wb, name);
    if (!s) throw new Error("Không tìm thấy sheet: " + name);
    if (s.isDoc) throw new Error("Không thể ẩn sheet hướng dẫn");
    if (hidden) {
        const visibleData = getDataSheets(wb).filter(x => !x.hidden);
        if (visibleData.length <= 1) throw new Error("Không thể ẩn sheet cuối cùng");
        s.hidden = true;
        if (wb.activeSheet === name) {
            const next = getVisibleSheets(wb).find(x => !x.isDoc) ||
                getVisibleSheets(wb)[0];
            if (next) wb.activeSheet = next.name;
        }
        return;
    }
    s.hidden = false;
}

/** Tên sheet duy nhất cho bản sao: "Sheet1 (2)", "Sheet1 (3)"… */
export function uniqueSheetName(wb, base) {
    if (!findSheet(wb, base)) return base;
    let i = 2;
    while (findSheet(wb, base + " (" + i + ")")) i++;
    return base + " (" + i + ")";
}

/** Di chuyển sheet tới trước `beforeName` (null/rỗng = cuối danh sách). */
export function moveSheet(wb, name, beforeName) {
    const s = findSheet(wb, name);
    if (!s) throw new Error("Không tìm thấy sheet: " + name);
    if (beforeName === name) return;
    const from = wb.sheets.indexOf(s);
    wb.sheets.splice(from, 1);
    let to = beforeName ? wb.sheets.findIndex(x => x.name === beforeName) : -1;
    if (to < 0) to = wb.sheets.length;
    wb.sheets.splice(to, 0, s);
}

/** Sao chép sheet (deep clone) tới trước `beforeName`; trả sheet mới. */
export function copySheet(wb, name, beforeName) {
    const s = findSheet(wb, name);
    if (!s) throw new Error("Không tìm thấy sheet: " + name);
    const clone = JSON.parse(JSON.stringify(s));
    clone.name = uniqueSheetName(wb, s.name);
    clone.hidden = false;
    let to = beforeName ? wb.sheets.findIndex(x => x.name === beforeName) : -1;
    if (to < 0) to = wb.sheets.length;
    wb.sheets.splice(to, 0, clone);
    wb.activeSheet = clone.name;
    return clone;
}

// ============================================================
// Headers / data rows
// ============================================================
export function getHeaders(sheet) {
    if (!sheet || !sheet.hasHeader) return null;
    const out = [];
    for (let c = 0; c < sheet.cols; c++) {
        out.push(sheet.cells?.[`${numToCol(c)}1`] ?? "");
    }
    return out;
}

export function getDataRows(sheet) {
    if (!sheet) return [];
    const headers = getHeaders(sheet);
    const startRow = sheet.hasHeader ? 1 : 0;
    const out = [];
    for (let r = startRow; r < sheet.rows; r++) {
        const vals = getRowValues(sheet.cells, r, sheet.cols);
        if (vals.every(v => v === "" || v == null)) continue;
        if (headers) {
            const obj = {};
            for (let c = 0; c < sheet.cols; c++) {
                const key = headers[c] || numToCol(c);
                obj[key] = vals[c];
            }
            out.push(obj);
        } else {
            out.push(vals);
        }
    }
    return out;
}

// ============================================================
// ⭐ v3.6 — NAMED RANGES
// ============================================================
export function addNamedRange(wb, name, sheetName, range) {
    if (!name || !/^[\p{L}_][\p{L}\p{N}_]*$/u.test(name)) {
        throw new Error("Tên named range không hợp lệ: " + name);
    }
    if (!findSheet(wb, sheetName)) {
        throw new Error("Không tìm thấy sheet: " + sheetName);
    }
    try { parseRange(range); } catch {
        throw new Error("Range không hợp lệ: " + range);
    }
    if (!wb.namedRanges) wb.namedRanges = {};
    wb.namedRanges[name] = { sheet: sheetName, range };
}

export function removeNamedRange(wb, name) {
    if (wb.namedRanges) delete wb.namedRanges[name];
}

export function listNamedRanges(wb) {
    return Object.entries(wb.namedRanges || {}).map(([name, def]) => ({
        name, ...def
    }));
}

// Resolve named range → 2D array (dùng cho formula engine)
export function resolveNamedRange(wb, name) {
    const def = wb?.namedRanges?.[name];
    if (!def) return undefined;
    const sheet = findSheet(wb, def.sheet);
    if (!sheet) return undefined;
    let r1, r2, c1, c2;
    try {
        const p = parseRange(def.range);
        r1 = p.r1; r2 = p.r2; c1 = p.c1; c2 = p.c2;
    } catch { return undefined; }
    const out = [];
    for (let r = r1; r <= r2; r++) {
        const line = [];
        for (let c = c1; c <= c2; c++) {
            line.push(sheet.cells?.[makeAddr(r, c)] ?? "");
        }
        out.push(line);
    }
    return out;
}

// ============================================================
// ⭐ v3.6 — MERGE CELLS
// ============================================================
export function addMerge(sheet, rangeRef) {
    if (!sheet) return;
    const p = parseRange(rangeRef);
    if (p.r1 === p.r2 && p.c1 === p.c2) throw new Error("Vùng gộp phải ≥ 2 ô");
    // Kiểm tra overlap với merge hiện có
    for (const existing of sheet.mergeCells || []) {
        let ep;
        try { ep = parseRange(existing); } catch { continue; }
        const overlap = !(
            p.r2 < ep.r1 || p.r1 > ep.r2 ||
            p.c2 < ep.c1 || p.c1 > ep.c2
        );
        if (overlap) throw new Error("Vùng gộp trùng với merge hiện có: " + existing);
    }
    const normalized = `${makeAddr(p.r1, p.c1)}:${makeAddr(p.r2, p.c2)}`;
    if (!sheet.mergeCells) sheet.mergeCells = [];
    sheet.mergeCells.push(normalized);
}

export function removeMerge(sheet, rangeRef) {
    if (!sheet || !Array.isArray(sheet.mergeCells)) return;
    const p = parseRange(rangeRef);
    const normalized = `${makeAddr(p.r1, p.c1)}:${makeAddr(p.r2, p.c2)}`;
    sheet.mergeCells = sheet.mergeCells.filter(m => m !== normalized);
}

export function findMergeAt(sheet, row, col) {
    if (!sheet || !Array.isArray(sheet.mergeCells)) return null;
    for (const m of sheet.mergeCells) {
        let p;
        try { p = parseRange(m); } catch { continue; }
        if (row >= p.r1 && row <= p.r2 && col >= p.c1 && col <= p.c2) return m;
    }
    return null;
}

// ============================================================
// ⭐ v3.6 — COMMENTS
// ============================================================
export function setComment(sheet, addr, text, author = "user") {
    if (!sheet) return;
    if (!sheet.comments) sheet.comments = {};
    const norm = String(addr).toUpperCase();
    if (!text || text.trim() === "") {
        delete sheet.comments[norm];
        return;
    }
    sheet.comments[norm] = {
        text: String(text),
        author,
        ts: Date.now()
    };
}

export function removeComment(sheet, addr) {
    if (!sheet || !sheet.comments) return;
    delete sheet.comments[String(addr).toUpperCase()];
}

export function getComment(sheet, addr) {
    if (!sheet || !sheet.comments) return null;
    return sheet.comments[String(addr).toUpperCase()] || null;
}

// ============================================================
// ⭐ v3.6 — DATA VALIDATION
// ============================================================
export function setValidation(sheet, addr, config) {
    if (!sheet) return;
    if (!sheet.validations) sheet.validations = {};
    const norm = String(addr).toUpperCase();
    if (!config || !config.type) {
        delete sheet.validations[norm];
        return;
    }
    sheet.validations[norm] = { ...config };
}

export function removeValidation(sheet, addr) {
    if (!sheet || !sheet.validations) return;
    delete sheet.validations[String(addr).toUpperCase()];
}

export function getValidation(sheet, addr) {
    if (!sheet || !sheet.validations) return null;
    return sheet.validations[String(addr).toUpperCase()] || null;
}

export function validateValue(sheet, addr, value) {
    const v = getValidation(sheet, addr);
    if (!v) return { ok: true };
    switch (v.type) {
        case "list": {
            const list = v.values || [];
            if (!list.includes(String(value))) {
                return { ok: false, error: `Giá trị phải là 1 trong: ${list.join(", ")}` };
            }
            return { ok: true };
        }
        case "number": {
            const n = Number(value);
            if (!Number.isFinite(n)) return { ok: false, error: "Phải là số" };
            if (v.integer && !Number.isInteger(n)) return { ok: false, error: "Phải là số nguyên" };
            if (v.min != null && n < v.min) return { ok: false, error: `Phải ≥ ${v.min}` };
            if (v.max != null && n > v.max) return { ok: false, error: `Phải ≤ ${v.max}` };
            return { ok: true };
        }
        case "text": {
            const s = String(value ?? "");
            if (v.minLen != null && s.length < v.minLen) return { ok: false, error: `Độ dài ≥ ${v.minLen}` };
            if (v.maxLen != null && s.length > v.maxLen) return { ok: false, error: `Độ dài ≤ ${v.maxLen}` };
            return { ok: true };
        }
        case "regex": {
            try {
                if (!new RegExp(v.pattern).test(String(value ?? ""))) {
                    return { ok: false, error: `Không khớp pattern ${v.pattern}` };
                }
            } catch {
                return { ok: false, error: "Regex lỗi" };
            }
            return { ok: true };
        }
        case "date": {
            const t = Date.parse(String(value ?? ""));
            if (!Number.isFinite(t)) return { ok: false, error: "Phải là ngày hợp lệ" };
            if (v.min) {
                const m = Date.parse(v.min);
                if (Number.isFinite(m) && t < m) return { ok: false, error: `Ngày ≥ ${v.min}` };
            }
            if (v.max) {
                const m = Date.parse(v.max);
                if (Number.isFinite(m) && t > m) return { ok: false, error: `Ngày ≤ ${v.max}` };
            }
            return { ok: true };
        }
        case "custom":
            return { ok: true, custom: v.expr };
        default:
            return { ok: true };
    }
}

// ============================================================
// ⭐ v3.6 — CONDITIONAL FORMAT · v3.105 — đầy đủ kiểu Excel 2021
// ============================================================
export function addConditionalFormat(sheet, fmt, opts = {}) {
    if (!sheet) return;
    if (!Array.isArray(sheet.conditionalFormats)) sheet.conditionalFormats = [];
    const id = "cf-" + Math.random().toString(36).slice(2, 10);
    // Excel: rule mới thêm nhận ưu tiên cao nhất (đầu danh sách).
    if (opts.atTop) sheet.conditionalFormats.unshift({ id, ...fmt });
    else sheet.conditionalFormats.push({ id, ...fmt });
    return id;
}

export function removeConditionalFormat(sheet, id) {
    if (!sheet || !Array.isArray(sheet.conditionalFormats)) return;
    sheet.conditionalFormats = sheet.conditionalFormats.filter(f => f.id !== id);
}

export function updateConditionalFormat(sheet, id, patch) {
    if (!sheet || !Array.isArray(sheet.conditionalFormats)) return false;
    const i = sheet.conditionalFormats.findIndex(f => f.id === id);
    if (i < 0) return false;
    sheet.conditionalFormats[i] = { ...sheet.conditionalFormats[i], ...patch };
    return true;
}

// Độ ưu tiên = thứ tự mảng (mục đầu = ưu tiên cao nhất, khớp ngăn xếp OOXML).
export function moveConditionalFormat(sheet, id, delta) {
    if (!sheet || !Array.isArray(sheet.conditionalFormats)) return false;
    const from = sheet.conditionalFormats.findIndex(f => f.id === id);
    if (from < 0) return false;
    const to = Math.min(sheet.conditionalFormats.length - 1, Math.max(0, from + delta));
    if (to === from) return false;
    const [rule] = sheet.conditionalFormats.splice(from, 1);
    sheet.conditionalFormats.splice(to, 0, rule);
    return true;
}

export function matchConditionalFormat(fmt, value, stats, hooks) {
    const c = (fmt && fmt.cond) || {};
    if (cfKind(c) === "custom") return { custom: true, expr: c.expr };
    if (needsStats(c) && !stats) return false;   // chưa có số liệu vùng -> chưa đánh giá được
    return cellMatches(c, value, stats, hooks);
}

// cf (tùy chọn): { statsFor(fmt) -> stats, evalFormula(expr) -> value }
export function getFormatsForCell(sheet, row, col, value, evaluateFn, cf) {
    if (!sheet || !Array.isArray(sheet.conditionalFormats)) return [];
    const out = [];
    for (const fmt of sheet.conditionalFormats) {
        const p = cfRangeParts(fmt.range);
        if (!p) continue;
        if (row < p.r1 || row > p.r2 || col < p.c1 || col > p.c2) continue;
        const c = fmt.cond || {};
        const stats = needsStats(c) ? (cf && cf.statsFor ? cf.statsFor(fmt) : null) : null;
        const hooks = cf ? { evalFormula: cf.evalFormula } : undefined;
        const m = matchConditionalFormat(fmt, value, stats, hooks);
        if (m === true) {
            out.push(fmt);
            if (fmt.stopIfTrue) break;             // Excel: chặn rule ưu tiên thấp hơn
            continue;
        }
        if (m && m.custom && evaluateFn) {
            try {
                if (evaluateFn(m.expr, { value, row, col, range: fmt.range })) {
                    out.push(fmt);
                    if (fmt.stopIfTrue) break;
                }
            } catch { /* ignore */ }
        }
    }
    return out;
}

// ============================================================
// ⭐ v3.6.1 — BORDERS
// ============================================================
export function normalizeBorderStyle(style) {
    if (style == null || style === "") return null;
    const s = String(style).trim();
    if (s === "none") return null;
    if (BORDER_STYLES.includes(s)) return s;
    return "thin";
}

function normalizeBorderColor(color) {
    if (color == null || color === "") return "#000000";
    return String(color).trim();
}

function ensureBorderEntry(sheet, addr) {
    if (!sheet.borders) sheet.borders = {};
    const norm = String(addr).toUpperCase();
    if (!sheet.borders[norm]) sheet.borders[norm] = {};
    return { key: norm, entry: sheet.borders[norm] };
}

function cleanupBorderEntry(sheet, key) {
    const e = sheet.borders?.[key];
    if (!e) return;
    const hasAny = BORDER_EDGES.some(edge => e[edge]);
    if (!hasAny) delete sheet.borders[key];
}

export function setBorderEdge(sheet, addr, edge, style, color) {
    if (!sheet) return;
    if (!BORDER_EDGES.includes(edge)) throw new Error("Edge không hợp lệ: " + edge);
    const normStyle = normalizeBorderStyle(style);
    if (normStyle == null) {
        return removeBorderEdge(sheet, addr, edge);
    }
    const { entry } = ensureBorderEntry(sheet, addr);
    entry[edge] = {
        style: normStyle,
        color: normalizeBorderColor(color)
    };
    return entry;
}

export function removeBorderEdge(sheet, addr, edge) {
    if (!sheet || !sheet.borders) return;
    if (!BORDER_EDGES.includes(edge)) return;
    const key = String(addr).toUpperCase();
    const e = sheet.borders[key];
    if (!e) return;
    delete e[edge];
    cleanupBorderEntry(sheet, key);
}

export function setBorder(sheet, addr, edges, style, color) {
    if (!sheet) return;
    const list = Array.isArray(edges) ? edges : [edges];
    for (const edge of list) setBorderEdge(sheet, addr, edge, style, color);
}

/**
 * Lấy viền của một ô. Chấp nhận (sheet, addr) hoặc tiện dụng (sheet, row, col).
 * @param {Object<string, any>} sheet
 * @param {string|number} addr - địa chỉ "A1" hoặc số hàng (khi có col)
 * @param {number} [col] - số cột (khi addr là số hàng)
 */
export function getBorder(sheet, addr, col) {
    if (!sheet || !sheet.borders) return null;
    const key = String(col === undefined ? addr : makeAddr(addr, col)).toUpperCase();
    const e = sheet.borders[key];
    if (!e) return null;
    const out = {};
    let has = false;
    for (const edge of BORDER_EDGES) {
        if (e[edge]) { out[edge] = { ...e[edge] }; has = true; }
    }
    return has ? out : null;
}

export function clearBorder(sheet, addr) {
    if (!sheet || !sheet.borders) return;
    delete sheet.borders[String(addr).toUpperCase()];
}

export function applyBorders(sheet, rangeRef, edgeMode = "all", style = "thin", color = "#000000") {
    if (!sheet) return;
    const p = parseRange(rangeRef);
    const { r1, r2, c1, c2 } = p;

    if (edgeMode === "none" || style === "none") {
        for (let r = r1; r <= r2; r++) {
            for (let c = c1; c <= c2; c++) {
                clearBorder(sheet, makeAddr(r, c));
            }
        }
        return;
    }

    const sStyle = normalizeBorderStyle(style);
    const sColor = normalizeBorderColor(color);
    const applyEdge = (r, c, edge) => {
        setBorderEdge(sheet, makeAddr(r, c), edge, sStyle, sColor);
    };

    for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
            const isTopRow = r === r1;
            const isBottomRow = r === r2;
            const isLeftCol = c === c1;
            const isRightCol = c === c2;

            switch (edgeMode) {
                case "all":
                    applyEdge(r, c, "top");
                    applyEdge(r, c, "right");
                    applyEdge(r, c, "bottom");
                    applyEdge(r, c, "left");
                    break;
                case "outer":
                    if (isTopRow)    applyEdge(r, c, "top");
                    if (isRightCol)  applyEdge(r, c, "right");
                    if (isBottomRow) applyEdge(r, c, "bottom");
                    if (isLeftCol)   applyEdge(r, c, "left");
                    break;
                case "inner":
                    if (!isTopRow)    applyEdge(r, c, "top");
                    if (!isRightCol)  applyEdge(r, c, "right");
                    if (!isBottomRow) applyEdge(r, c, "bottom");
                    if (!isLeftCol)   applyEdge(r, c, "left");
                    break;
                case "top":
                    if (isTopRow) applyEdge(r, c, "top");
                    break;
                case "bottom":
                    if (isBottomRow) applyEdge(r, c, "bottom");
                    break;
                case "left":
                    if (isLeftCol) applyEdge(r, c, "left");
                    break;
                case "right":
                    if (isRightCol) applyEdge(r, c, "right");
                    break;
                case "horizontal":
                    if (!isTopRow)    applyEdge(r, c, "top");
                    if (!isBottomRow) applyEdge(r, c, "bottom");
                    break;
                case "vertical":
                    if (!isLeftCol)   applyEdge(r, c, "left");
                    if (!isRightCol)  applyEdge(r, c, "right");
                    break;
                default:
                    throw new Error("edgeMode không hợp lệ: " + edgeMode);
            }
        }
    }
}

const _borderCss = {
    thin:            { style: "solid",  width: 1 },
    medium:          { style: "solid",  width: 2 },
    thick:           { style: "solid",  width: 3 },
    dashed:          { style: "dashed", width: 1 },
    dotted:          { style: "dotted", width: 1 },
    double:          { style: "double", width: 3 },
    hair:            { style: "solid",  width: 1 },
    mediumDashed:    { style: "dashed", width: 2 },
    dashDot:         { style: "dashed", width: 1 },
    mediumDashDot:   { style: "dashed", width: 2 },
    dashDotDot:      { style: "dashed", width: 1 },
    mediumDashDotDot:{ style: "dashed", width: 2 },
    slantDashDot:    { style: "dashed", width: 1 }
};

export function borderStyleForCell(sheet, row, col) {
    if (!sheet || !sheet.borders) return "";
    const addr = makeAddr(row, col);
    const b = sheet.borders[addr];
    if (!b) return "";
    const parts = [];
    for (const edge of BORDER_EDGES) {
        const e = b[edge];
        if (!e || !e.style) continue;
        const css = _borderCss[e.style] || _borderCss.thin;
        parts.push(`border-${edge}:${css.width}px ${css.style} ${e.color || "#000000"}`);
    }
    return parts.join(";");
}

export function clearAllBorders(sheet) {
    if (!sheet) return;
    sheet.borders = {};
}

// ============================================================
// ⭐ v3.7 — HIDDEN ROWS / COLS
// ============================================================

/**
 * Ẩn các hàng. rows: array các row index 0-based.
 */
export function hideRows(sheet, rows) {
    if (!sheet) return;
    if (!Array.isArray(sheet.hiddenRows)) sheet.hiddenRows = [];
    const set = new Set(sheet.hiddenRows);
    for (const r of rows) {
        if (Number.isInteger(r) && r >= 0 && r < sheet.rows) set.add(r);
    }
    sheet.hiddenRows = [...set].sort((a, b) => a - b);
}

/**
 * Hiện các hàng. rows: array các row index 0-based.
 */
export function showRows(sheet, rows) {
    if (!sheet || !Array.isArray(sheet.hiddenRows)) return;
    const toShow = new Set(rows);
    sheet.hiddenRows = sheet.hiddenRows.filter(r => !toShow.has(r));
}

/**
 * Ẩn các cột. cols: array các col index 0-based.
 */
export function hideCols(sheet, cols) {
    if (!sheet) return;
    if (!Array.isArray(sheet.hiddenCols)) sheet.hiddenCols = [];
    const set = new Set(sheet.hiddenCols);
    for (const c of cols) {
        if (Number.isInteger(c) && c >= 0 && c < sheet.cols) set.add(c);
    }
    sheet.hiddenCols = [...set].sort((a, b) => a - b);
}

/**
 * Hiện các cột. cols: array các col index 0-based.
 */
export function showCols(sheet, cols) {
    if (!sheet || !Array.isArray(sheet.hiddenCols)) return;
    const toShow = new Set(cols);
    sheet.hiddenCols = sheet.hiddenCols.filter(c => !toShow.has(c));
}

/**
 * Kiểm tra hàng có bị ẩn không.
 */
export function isRowHidden(sheet, row) {
    if (!sheet || !Array.isArray(sheet.hiddenRows)) return false;
    return sheet.hiddenRows.includes(row);
}

/**
 * Kiểm tra cột có bị ẩn không.
 */
export function isColHidden(sheet, col) {
    if (!sheet || !Array.isArray(sheet.hiddenCols)) return false;
    return sheet.hiddenCols.includes(col);
}

/**
 * Số hàng hiển thị (không tính hidden).
 */
export function getVisibleRowCount(sheet) {
    if (!sheet) return 0;
    return sheet.rows - (sheet.hiddenRows?.length || 0);
}

/**
 * Số cột hiển thị (không tính hidden).
 */
export function getVisibleColCount(sheet) {
    if (!sheet) return 0;
    return sheet.cols - (sheet.hiddenCols?.length || 0);
}

// ============================================================
// ⭐ v3.7 — FREEZE (số thay boolean)
// ============================================================

/**
 * Set freeze theo số hàng/cột.
 * freezeRows: số hàng freeze từ trên (0 = không).
 * freezeCols: số cột freeze từ trái (0 = không).
 */
export function setFreeze(sheet, freezeRows = 0, freezeCols = 0) {
    if (!sheet) return;
    sheet.freezeRows = clampInt(freezeRows, 0, sheet.rows);
    sheet.freezeCols = clampInt(freezeCols, 0, sheet.cols);
    // Sync boolean cũ
    sheet.freezeTopRow = sheet.freezeRows > 0;
    sheet.freezeFirstCol = sheet.freezeCols > 0;
    // ⭐ v3.102: freeze và split loại trừ nhau
    if (sheet.freezeRows > 0 || sheet.freezeCols > 0) sheet.split = { x: 0, y: 0 };
}

/**
 * Kiểm tra hàng có nằm trong vùng freeze không.
 */
export function isRowFrozen(sheet, row) {
    if (!sheet) return false;
    const fr = sheet.freezeRows ?? (sheet.freezeTopRow ? 1 : 0);
    return row < fr;
}

/**
 * Kiểm tra cột có nằm trong vùng freeze không.
 */
export function isColFrozen(sheet, col) {
    if (!sheet) return false;
    const fc = sheet.freezeCols ?? (sheet.freezeFirstCol ? 1 : 0);
    return col < fc;
}

function clampInt(v, lo, hi) {
    const n = Math.floor(Number(v) || 0);
    return Math.min(hi, Math.max(lo, n));
}

// ============================================================
// ⭐ v3.7 — PRINT AREA
// ============================================================

/**
 * Set vùng in. range: "A1:D20" hoặc null để xoá.
 */
export function setPrintArea(sheet, range) {
    if (!sheet) return;
    if (range == null || range === "") {
        sheet.printArea = null;
        return;
    }
    // Validate range
    try { parseRange(range); } catch {
        throw new Error("Print area không hợp lệ: " + range);
    }
    sheet.printArea = range;
}

/**
 * Xoá vùng in.
 */
export function clearPrintArea(sheet) {
    if (!sheet) return;
    sheet.printArea = null;
}

// ============================================================
// Scope value (cho evaluator)
// ============================================================
export function buildScopeValue(wbRaw) {
    const wb = normalizeWorkbook(wbRaw);
    const sheetsDict = {};
    for (const s of wb.sheets) {
        if (s.isDoc) continue;
        sheetsDict[s.name] = {
            name: s.name,
            rows: s.rows,
            cols: s.cols,
            hasHeader: !!s.hasHeader,
            headers: getHeaders(s),
            cells: s.cells || {},
            mergeCells: (s.mergeCells || []).slice(),
            comments: { ...(s.comments || {}) },
            validations: { ...(s.validations || {}) },
            conditionalFormats: (s.conditionalFormats || []).slice(),
            // ⭐ v3.6.1
            borders: { ...(s.borders || {}) },
            // ⭐ v3.7
            hiddenRows: (s.hiddenRows || []).slice(),
            hiddenCols: (s.hiddenCols || []).slice(),
            freezeRows: s.freezeRows ?? 0,
            freezeCols: s.freezeCols ?? 0,
            printArea: s.printArea || null
        };
    }
    const active = getActiveSheet(wb);
    const activeIsDoc = active && active.isDoc;
    return {
        activeSheet: activeIsDoc ? null : (active ? active.name : null),
        sheetNames: getDataSheets(wb).map(s => s.name),
        sheets: sheetsDict,
        rows: (active && !active.isDoc) ? active.rows : 0,
        cols: (active && !active.isDoc) ? active.cols : 0,
        hasHeader: (active && !active.isDoc) ? !!active.hasHeader : false,
        headers: (active && !active.isDoc) ? getHeaders(active) : null,
        cells: (active && !active.isDoc) ? active.cells : {},
        // ⭐ v3.6
        namedRanges: { ...(wb.namedRanges || {}) },
        mergeCells: (active && !active.isDoc) ? (active.mergeCells || []).slice() : [],
        comments: (active && !active.isDoc) ? { ...(active.comments || {}) } : {},
        validations: (active && !active.isDoc) ? { ...(active.validations || {}) } : {},
        conditionalFormats: (active && !active.isDoc) ? (active.conditionalFormats || []).slice() : [],
        // ⭐ v3.6.1
        borders: (active && !active.isDoc) ? { ...(active.borders || {}) } : {},
        // ⭐ v3.7
        hiddenRows: (active && !active.isDoc) ? (active.hiddenRows || []).slice() : [],
        hiddenCols: (active && !active.isDoc) ? (active.hiddenCols || []).slice() : [],
        freezeRows: (active && !active.isDoc) ? (active.freezeRows ?? 0) : 0,
        freezeCols: (active && !active.isDoc) ? (active.freezeCols ?? 0) : 0,
        printArea: (active && !active.isDoc) ? (active.printArea || null) : null
    };
}