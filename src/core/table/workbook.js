// ============================================================
// Workbook DTO — sheets[], activeSheet, soft cap .xls
// ============================================================
import { numToCol, makeAddr, parseRange } from "./addr.js";
import { getRowValues } from "./sparse.js";

export const SOFT_CAPS = {
    sheets: 255,
    rows: 65536,
    cols: 256,
    cellChars: 32767
};

export const DOC_SHEET_NAME = "ℹ️ Hướng dẫn";

// ⭐ Kiểu viền hợp lệ (khớp OOXML ST_BorderStyle)
export const BORDER_STYLES = [
    "thin", "medium", "thick", "dashed", "dotted", "double", "hair",
    "mediumDashed", "dashDot", "mediumDashDot", "dashDotDot",
    "mediumDashDotDot", "slantDashDot", "none"
];
export const BORDER_EDGES = ["top", "right", "bottom", "left"];

// ============================================================
// Nội dung doc sheet
// ============================================================
const DOC_LINES = [
    "📖 HƯỚNG DẪN SỬ DỤNG BẢNG TÍNH",
    "════════════════════════════════════════════════════════════════════════════",
    "",
    "1. TỔNG QUAN BLOCK `table`",
    "   Panel Chi tiết có 4 tab con:",
    "   📖 Workbook  — Xem & sửa bảng tính (mở Sheet IDE)",
    "   📥 Đọc       — Khai báo phép đọc dữ liệu → biến",
    "   📤 Ghi       — Khai báo phép ghi dữ liệu vào bảng",
    "   ⚙️ Nâng cao  — Cấu hình runtime, giới hạn, logging",
    "",
    "   Sau khi block chạy:",
    "   • Biến `as` (VD: `tbl`) chứa toàn bộ workbook",
    "   • Biến từ Read binding chứa dữ liệu đã đọc",
    "   • Write binding ghi dữ liệu vào workbook",
    "",
    "────────────────────────────────────────────────────────────────────────────",
    "",
    "2. ĐỌC DỮ LIỆU — Tab Đọc",
    "   Mỗi binding = 1 phép đọc, gán vào 1 biến.",
    "",
    "   2.1. Đọc 1 ô                     Kiểu: Ô | Địa chỉ: A1",
    "   2.2. Đọc nhiều ô rời              Kiểu: Ô | Địa chỉ: A1, C1, G5, F10",
    "   2.3. Đọc hàng                    Kiểu: Hàng | Số hàng: 3",
    "   2.4. Đọc cột                    Kiểu: Cột | Tên cột: B",
    "   2.5. Đọc vùng chữ nhật            Kiểu: Vùng | Vùng: A1:C10",
    "   2.6. Đọc data rows có header      Kiểu: Data rows | Sheet: Kho",
    "   2.7. Đọc kèm Filter / Sort / Limit:",
    "        Filter:    {{ row.SL > 0 && row['Giá'] < 500000 }}",
    "        Sort theo: SL | Hướng: Giảm dần",
    "        Giới hạn:  100",
    "",
    "────────────────────────────────────────────────────────────────────────────",
    "",
    "3. GHI DỮ LIỆU — Tab Ghi",
    "   Mỗi binding = 1 phép ghi, thời điểm chạy tuỳ cấu hình.",
    "",
    "   3.1. Ghi 1 ô                    Kiểu: Ô | Địa chỉ: A1 | Dữ liệu: 100",
    "   3.2. Ghi nhiều ô rời:",
    "        Kiểu: Ô | Địa chỉ: (để trống)",
    "        Dữ liệu: {\"A1\": {{tên}}, \"C1\": {{sl}}, \"G5\": {{giá}}}",
    "   3.3. Thêm dòng mới              Kiểu: Thêm dòng",
    "        Dữ liệu: [{{ now() }}, \"Login OK\", {{ username }}]",
    "   3.4. Ghi vùng liền kề            Kiểu: Vùng chữ nhật",
    "        Vùng: A1:C2",
    "        Dữ liệu: [[\"SKU\",\"SL\"], [\"A-001\", 10]]",
    "",
    "────────────────────────────────────────────────────────────────────────────",
    "",
    "4. CÔNG THỨC (sau dấu =)",
    "   ═══════════════════════════════════════════════════════════════════",
    "   • Math:     =SUM(A1:A10)  =AVERAGE(...)  =COUNTIF(range,op,val)",
    "               =SUMIF   =SUMPRODUCT   =ROUND(n,2)   =ABS   =SQRT   =POWER",
    "               =MIN   =MAX   =MEDIAN   =MODE   =GCD   =LCM",
    "   • Text:     =CONCAT(A1,B1)  =TEXTJOIN(\", \",TRUE,A1:A3)  =LEFT  =RIGHT",
    "               =MID   =TRIM   =UPPER   =LOWER   =REPLACE   =REGEXMATCH",
    "   • Logic:    =IF(A1>10,\"Lớn\",\"Nhỏ\")   =IFS   =AND   =OR   =IFERROR",
    "   • Lookup:   =VLOOKUP(x, A1:C10, 2, FALSE)   =INDEX   =MATCH",
    "   • Date:     =TODAY()   =NOW()   =YEAR(A1)   =MONTH   =DAY",
    "   • ⭐ Array:  =SEQUENCE(5)              → [1,2,3,4,5]",
    "               =FILTER(A1:C10, B, \">\", 0)  → lọc dòng cột B > 0",
    "               =SORT(A1:C10, 2, \"desc\")    → sắp xếp theo cột 2 giảm dần",
    "               =UNIQUE(A1:A100)          → các giá trị duy nhất",
    "               =TRANSPOSE(A1:C3)         → hoán vị hàng ↔ cột",
    "               =FLATTEN(A1:C3)           → trải phẳng 2D → 1D",
    "               =ARRAY_CONSTRAIN(r, 5, 3) → giới hạn 5 hàng × 3 cột",
    "   • Cross-sheet: =Sheet2!A1",
    "   • Absolute:    =$A$1 + B1",
    "",
    "────────────────────────────────────────────────────────────────────────────",
    "",
    "5. NAMED RANGE (đặt tên vùng)",
    "   Thay vì gõ =SUM(A1:A100), có thể đặt tên vùng là `TồnKho`:",
    "      =SUM(TồnKho)     =VLOOKUP(x, DanhMục, 2, FALSE)",
    "   Quản lý tại tab Cấu hình hoặc context menu Sheet IDE → Đặt tên vùng.",
    "",
    "────────────────────────────────────────────────────────────────────────────",
    "",
    "6. ĐỌC BẰNG HELPER TRONG EXPRESSION",
    "   {{ cell(tbl, 'Sheet1!A1') }}       — giá trị 1 ô",
    "   {{ row(tbl, 'Sheet1!2') }}         — mảng giá trị hàng 2",
    "   {{ col(tbl, 'Sheet1!B') }}         — mảng giá trị cột B",
    "   {{ range(tbl, 'Sheet1!A1:C10') }}  — mảng 2D",
    "   {{ dataRows(tbl, 'Sheet1') }}      — mảng object (cần header)",
    "   {{ sheet(tbl, 'Sheet1').name }}    — tên sheet",
    "   {{ tbl.sheetNames }}                — mảng tên sheet",
    "   {{ tbl.activeSheet }}               — tên sheet active",
    "",
    "────────────────────────────────────────────────────────────────────────────",
    "",
    "7. VÍ DỤ THỰC TẾ — KHO HÀNG",
    "   Sheet 'Kho' với header: SKU | Tên | SL | Giá",
    "     A-001 | Bút bi | 10 |   5000",
    "     A-002 | Vở     | 25 |  12000",
    "     A-003 | Thước  |  0 |   8000",
    "",
    "   a) Đọc mặt hàng còn hàng:",
    "        Read binding: Sheet=Kho | Kiểu=Data rows",
    "        Filter: {{ row.SL > 0 }}",
    "        Sort: SL | Giảm dần",
    "        Biến: {{ cònHàng }} = [{A-002, 25, ...}, {A-001, 10, ...}]",
    "",
    "   b) Đếm số mặt hàng còn hàng:",
    "        Log: 'Còn {{ cònHàng.length }} mặt hàng'   → Còn 2 mặt hàng",
    "",
    "   c) Ghi tổng tồn kho vào B10:",
    "        Write binding: Sheet=Kho | Kiểu=Ô | Địa chỉ=B10",
    "        Dữ liệu: {{ cònHàng.length }}",
    "        Thời điểm: Sau khi block chạy   → B10 = 2",
    "",
    "────────────────────────────────────────────────────────────────────────────",
    "",
    "8. GỘP Ô · VIỀN · CHÚ THÍCH · VALIDATION · CONDITIONAL FORMAT",
    "   · Gộp ô:        Chọn vùng → context menu → Gộp ô",
    "   · Viền:         Chọn vùng → context menu → Viền… (chọn kiểu + màu)",
    "   · Chú thích:    Chuột phải ô → Thêm chú thích",
    "   · Validation:   Chuột phải ô → Kiểm tra dữ liệu",
    "                   (dropdown list, min/max, regex)",
    "   · Conditional:  Chuột phải ô → Định dạng có điều kiện",
    "                   (tô màu theo giá trị, so sánh, vùng)",
    "",
    "────────────────────────────────────────────────────────────────────────────",
    "",
    "9. ĐỒNG BỘ DESIGNER ↔ SHEET IDE ↔ RUNTIME",
    "   • Mở Sheet IDE: tab Workbook → nút '📊 Mở bảng tính'",
    "   • Sửa → Ctrl+S → Designer tự nhận update + auto-save",
    "   • Runtime ghi workbook → Designer tự sync về storage",
    "   • Multi-tab: cả IDE, Designer, Popup đều nhận thay đổi",
    "",
    "────────────────────────────────────────────────────────────────────────────",
    "",
    "10. IMPORT / EXPORT XLSX (không cần SheetJS)",
    "    • Import:  Tab Workbook → nút '📥 Import' → chọn file .xlsx",
    "    • Export:  Tab Workbook → nút '📤 Export' → chọn .xlsx hoặc .tsv",
    "    • Hỗ trợ: values, formulas, shared strings, multiple sheet,",
    "              mergeCells, dataValidations, conditionalFormats",
    "    • Không hỗ trợ: cell styles (bold/italic/color), comments (VML),",
    "                    borders (round-trip), charts, pivot, images",
    "",
    "────────────────────────────────────────────────────────────────────────────",
    "",
    "11. PHÍM TẮT SHEET IDE",
    "    Ctrl+C / Ctrl+V       Copy / paste ô (giữ định dạng)",
    "    Ctrl+X                Cắt (viền vàng, paste để di chuyển)",
    "    Ctrl+Z / Ctrl+Y       Hoàn tác / Làm lại",
    "    Ctrl+F                Tìm & thay thế (regex)",
    "    Ctrl+A                Chọn tất cả",
    "    Ctrl+S                Lưu về Designer",
    "    Ctrl+PageUp/Down      Chuyển sheet trước / sau",
    "    F2                    Sửa ô",
    "    Delete / Backspace    Xóa nội dung vùng chọn",
    "    Enter                 Xuống ô dưới",
    "    Tab / Shift+Tab       Sang ô phải / trái",
    "    Arrow / Shift+Arrow   Di chuyển / Mở rộng vùng chọn",
    "    Home / End            Đầu / cuối hàng",
    "    PageUp / PageDown     Nhảy 20 hàng",
    "",
    "════════════════════════════════════════════════════════════════════════════",
    "📖 HẾT HƯỚNG DẪN"
];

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
        showGridlines: true,
        filters: {},
        isDoc: false,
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
        printArea: null           // "A1:D20" hoặc null
    };
}

export function createDocSheet() {
    const s = createSheet(DOC_SHEET_NAME, DOC_LINES.length + 5, 1, false);
    s.isDoc = true;
    s.readOnly = true;
    s.colWidths = { 0: 1000 };
    for (let i = 0; i < DOC_LINES.length; i++) {
        const line = DOC_LINES[i];
        if (line !== "") s.cells["A" + (i + 1)] = line;
    }
    return s;
}

export function createWorkbook() {
    return {
        activeSheet: "Sheet1",
        sheets: [
            createSheet("Sheet1"),
            createDocSheet()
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
        if (!Array.isArray(s.mergeCells)) s.mergeCells = [];
        if (!s.validations || typeof s.validations !== "object") s.validations = {};
        if (!Array.isArray(s.conditionalFormats)) s.conditionalFormats = [];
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

        // ⭐ v3.7: printArea
        if (s.printArea != null && typeof s.printArea !== "string") s.printArea = null;

        if (typeof s.showGridlines !== "boolean") s.showGridlines = true;
        if (typeof s.isDoc !== "boolean") s.isDoc = false;
        s.hasHeader = !!s.hasHeader;
    }

    // Đảm bảo có doc sheet
    if (!wb.sheets.some(s => s.isDoc)) {
        wb.sheets.push(createDocSheet());
    }

    if (!wb.activeSheet || !wb.sheets.some(s => s.name === wb.activeSheet)) {
        wb.activeSheet = wb.sheets[0].name;
    }

    const active = wb.sheets.find(s => s.name === wb.activeSheet);
    if (active && active.isDoc) {
        const firstData = wb.sheets.find(s => !s.isDoc);
        if (firstData) wb.activeSheet = firstData.name;
    }

    return wb;
}

// ============================================================
// Sheet lookup
// ============================================================
export function findSheet(wb, name) {
    if (!wb || !Array.isArray(wb.sheets)) return null;
    return wb.sheets.find(s => s.name === name) || null;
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
}

export function setActiveSheet(wb, name) {
    if (!findSheet(wb, name)) throw new Error("Không tìm thấy sheet: " + name);
    wb.activeSheet = name;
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
// ⭐ v3.6 — CONDITIONAL FORMAT
// ============================================================
export function addConditionalFormat(sheet, fmt) {
    if (!sheet) return;
    if (!Array.isArray(sheet.conditionalFormats)) sheet.conditionalFormats = [];
    const id = "cf-" + Math.random().toString(36).slice(2, 10);
    sheet.conditionalFormats.push({ id, ...fmt });
    return id;
}

export function removeConditionalFormat(sheet, id) {
    if (!sheet || !Array.isArray(sheet.conditionalFormats)) return;
    sheet.conditionalFormats = sheet.conditionalFormats.filter(f => f.id !== id);
}

export function matchConditionalFormat(fmt, value) {
    const c = fmt.cond || {};
    switch (c.type) {
        case "cell":
        case "cellIs": {
            const op = c.op;
            const v1 = c.value;
            const v2 = c.value2;
            const n = typeof value === "number" ? value : Number(value);
            const n1 = typeof v1 === "number" ? v1 : Number(v1);
            const n2 = typeof v2 === "number" ? v2 : Number(v2);
            const numeric = Number.isFinite(n) && Number.isFinite(n1);
            switch (op) {
                case ">":  return numeric ? n > n1 : String(value) > String(v1);
                case "<":  return numeric ? n < n1 : String(value) < String(v1);
                case ">=": return numeric ? n >= n1 : String(value) >= String(v1);
                case "<=": return numeric ? n <= n1 : String(value) <= String(v1);
                case "==": return String(value) === String(v1);
                case "!=": return String(value) !== String(v1);
                case "between":
                    return numeric && Number.isFinite(n2) && n >= Math.min(n1, n2) && n <= Math.max(n1, n2);
                case "contains":
                    return String(value ?? "").toLowerCase().includes(String(v1 ?? "").toLowerCase());
                case "empty":    return value == null || value === "";
                case "notEmpty": return value != null && value !== "";
            }
            return false;
        }
        case "contains":
            return String(value ?? "").toLowerCase().includes(String(c.value ?? "").toLowerCase());
        case "custom":
            return { custom: true, expr: c.expr };
        default:
            return false;
    }
}

export function getFormatsForCell(sheet, row, col, value, evaluateFn) {
    if (!sheet || !Array.isArray(sheet.conditionalFormats)) return [];
    const out = [];
    for (const fmt of sheet.conditionalFormats) {
        let p;
        try { p = parseRange(fmt.range); } catch { continue; }
        if (row < p.r1 || row > p.r2 || col < p.c1 || col > p.c2) continue;
        const m = matchConditionalFormat(fmt, value);
        if (m === true) { out.push(fmt); continue; }
        if (m && m.custom && evaluateFn) {
            try {
                const result = evaluateFn(m.expr, { value });
                if (result) out.push(fmt);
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
    const { key, entry } = ensureBorderEntry(sheet, addr);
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