// ============================================================
// PenAutoWeb — Sheet IDE: context menus (v3.73.0 · P7e)
// Menu ô (cell) đăng ký vào Command Registry; icon SVG dùng chung.
// ============================================================

import {
  findMergeAt,
  getActiveSheet,
  getBorder
} from "../core/table/workbook.js";
import { makeAddr, numToCol } from "../core/table/addr.js";
import { state } from "./sheet.core.js";
import { getSelectionRange } from "./sheet.render.js";
import { registerMenu } from "./sheet.commands.js";

const CTX_ICONS = (() => {
    const s = (inner) => `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
    return {
        cut: s('<circle cx="4.5" cy="12" r="1.9"/><circle cx="11.5" cy="12" r="1.9"/><path d="M6 10.5L12.5 4M10 10.5L3.5 4"/>'),
        copy: s('<rect x="6" y="6" width="7.5" height="7.5" rx="1.2"/><path d="M10.5 6V4a1.4 1.4 0 0 0-1.4-1.4H4.4A1.4 1.4 0 0 0 3 4v4.7A1.4 1.4 0 0 0 4.4 10H6"/>'),
        paste: s('<rect x="3.5" y="2.5" width="9" height="11" rx="1.3"/><path d="M6 1.6h4v2H6z"/><path d="M6 7h4M6 9.6h4"/>'),
        pasteSpecial: s('<rect x="3" y="2.5" width="8" height="11" rx="1.3"/><path d="M5.5 1.6h3.6v2H5.5z"/><path d="M11.5 9.5v4M9.5 11.5h4"/>'),
        dropdown: s('<rect x="2.5" y="3" width="11" height="10" rx="1.3"/><path d="M2.5 6.5h11M6 6.5V13"/><path d="M9 9.5l1.4 1.4L12 9.5"/>'),
        insert: s('<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M8 5.5v5M5.5 8h5"/>'),
        delete: s('<path d="M4 5h8M6.5 5V3.5h3V5M5 5l.6 8h4.8L11 5"/><path d="M7 7.5v3.5M9 7.5v3.5"/>'),
        clear: s('<path d="M3 11l5-7 4 3-3.5 4.5H4.5z"/><path d="M2.5 13.5h11"/>'),
        sort: s('<path d="M4 3v9M4 12l-2-2M4 12l2-2"/><path d="M9 4h4M9 7h3M9 10h2"/>'),
        filter: s('<path d="M2.5 3h11l-4 4.5V12l-3 1.5V7.5z"/>'),
        find: s('<circle cx="7" cy="7" r="4"/><path d="M10 10l3.5 3.5"/>'),
        format: s('<path d="M8 2.5a5.5 5.5 0 1 0 0 11c1 0 1.5-.7 1.5-1.5 0-.6-.4-1-.9-1.2-.3-.1-.6-.4-.6-.8 0-.6.5-.9 1-.9h1A2.5 2.5 0 0 0 13.5 7C13.5 4.4 11 2.5 8 2.5z"/><circle cx="6" cy="6" r=".9"/><circle cx="9.5" cy="5.6" r=".9"/><circle cx="5.2" cy="9.2" r=".9"/>'),
        merge: s('<rect x="2.5" y="5" width="4.6" height="6" rx="1"/><rect x="8.9" y="5" width="4.6" height="6" rx="1"/><path d="M6.8 8h2.4"/>'),
        unmerge: s('<rect x="2.5" y="5" width="4.6" height="6" rx="1"/><rect x="8.9" y="5" width="4.6" height="6" rx="1"/>'),
        cf: s('<rect x="3" y="3" width="10" height="10" rx="1.3"/><path d="M5 10l2-2.5 2 2 2-3.5"/>'),
        border: s('<rect x="2.5" y="2.5" width="11" height="11" rx="1"/><path d="M2.5 8h11M8 2.5v11" stroke-dasharray="2 1.6"/>'),
        comment: s('<path d="M2.5 3.5h11v7h-6L4.5 13.5V10.5h-2z"/>'),
        name: s('<path d="M8 2.5l5 5-5.5 5.5H3v-4z"/><circle cx="6.2" cy="10" r="1"/>'),
        special: s('<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="1.6"/><path d="M8 2.5v2M8 11.5v2M2.5 8h2M11.5 8h2"/>'),
        hide: s('<path d="M2 8c2-3 4-4.5 6-4.5S12 5 14 8c-2 3-4 4.5-6 4.5S4 11 2 8z"/><circle cx="8" cy="8" r="2"/><path d="M3 13L13 3"/>'),
        sheet: s('<rect x="2.5" y="2.5" width="11" height="11" rx="1.3"/><path d="M2.5 6.5h11M2.5 10h11M6 6.5v7M10 6.5v7"/>'),
        info: s('<circle cx="8" cy="8" r="5.5"/><path d="M8 7v4M8 5.2v.1"/>'),
        data: s('<path d="M3 12l1.5-4L7 9.5 11 4l-1 4.5L13 10"/><path d="M11 4h2v2"/>'),
        trace: s('<path d="M3 8h4M9 8h4"/><path d="M11 5.5L13.5 8 11 10.5M5 5.5L2.5 8 5 10.5"/>'),
        resize: s('<rect x="2.5" y="2.5" width="11" height="11" rx="1.3"/><path d="M5.5 10.5l5-5M8.5 5.5h2.5v2.5M7.5 10.5H5v-2.5"/>'),
        header: s('<rect x="2.5" y="2.5" width="11" height="11" rx="1.3"/><path d="M2.5 6.5h11"/><path d="M5 9v3M8 9v3M11 9v3"/>'),
        freeze: s('<path d="M8 2v12M3 5l10 6M13 5L3 11"/>'),
        error: s('<path d="M8 2.5L14 13H2z"/><path d="M8 6.5v3M8 11.2v.1"/>'),
        values: s('<path d="M3 12l3-8 3 8M4.2 9.5h3.6"/>'),
        formulas: s('<path d="M12 5c-2 0-2.5 1-2.5 3S9 12 7 12"/><path d="M6.5 8h4.5"/>'),
        formats: s('<path d="M8 2.5l4.5 4.5L7 12.5H4v-3z"/><path d="M2.5 13.5h11"/>'),
        valuesFormats: s('<path d="M3 12l2.5-7L8 12M4 9.6h3"/><path d="M10.5 10.5l2 2M12.5 10.5l-2 2"/>'),
        transpose: s('<rect x="2.5" y="2.5" width="5" height="11" rx="1"/><path d="M10 5h3.5M10 8h3.5M10 11h3.5"/>')
    };
})();

function buildCellContextItems() {
    const s = getActiveSheet(state.workbook);
    if (!s) return [];
    const readonly = !!(s.isDoc || s.protected);
    const { r1, r2, c1, c2 } = getSelectionRange();
    const count = (r2 - r1 + 1) * (c2 - c1 + 1);
    const multi = count > 1;
    const cursorMerge = findMergeAt(s, state.selection.focus.r, state.selection.focus.c);
    const focusAddr = makeAddr(state.selection.focus.r, state.selection.focus.c);
    const hasComment = !readonly && s.comments?.[focusAddr];
    const hasValidation = !readonly && s.validations?.[focusAddr];
    const hasCF = !readonly && (s.conditionalFormats || []).length > 0;
    const hasBorder = !readonly && !!getBorder(s, state.selection.focus.r, state.selection.focus.c);
    const valObj = !readonly ? s.validations?.[focusAddr] : null;
    const hasListDropdown = !!valObj && valObj.type === "list";
    const clip = !!state.clipboard && !readonly;
    const I = CTX_ICONS;

    // Dán tuỳ chọn — hàng icon inline dưới nhãn "Dán tuỳ chọn" (Excel 2021).
    const pasteInline = [
        { icon: I.paste, label: "Dán", cmd: "paste", disabled: !clip },
        { icon: I.values, label: "Chỉ giá trị", cmd: "pasteValues", disabled: !clip },
        { icon: I.formulas, label: "Công thức", cmd: "pasteFormulas", disabled: !clip },
        { icon: I.formats, label: "Định dạng", cmd: "pasteFormats", disabled: !clip },
        { icon: I.valuesFormats, label: "Giá trị + Định dạng", cmd: "pasteValuesFormats", disabled: !clip },
        { icon: I.transpose, label: "Chuyển vị", cmd: "pasteTranspose", disabled: !clip },
    ];

    // Giữ toàn bộ tính năng hiện có — gom vào submenu "Bảng tính".
    const sheetSub = [
        { icon: I.resize, label: "Đổi kích thước sheet…", cmd: "resize", disabled: readonly },
        { icon: I.header, label: `Header: ${s.hasHeader ? "Tắt" : "Bật"}`, cmd: "toggleHeader", disabled: readonly },
        { icon: I.freeze, label: "Freeze…", cmd: "freeze" },
        { icon: I.freeze, label: "Freeze tại ô đang chọn", cmd: "freezeAtSel", disabled: readonly },
        { sep: true },
        { icon: I.hide, label: multi ? `Ẩn ${r2 - r1 + 1} hàng` : "Ẩn hàng", cmd: "hideRows", disabled: readonly },
        { icon: I.hide, label: multi ? `Ẩn ${c2 - c1 + 1} cột` : "Ẩn cột", cmd: "hideCols", disabled: readonly },
        { icon: I.hide, label: "Hiện hàng ẩn trong vùng chọn", cmd: "showRowsInSel", disabled: readonly },
        { icon: I.hide, label: "Hiện cột ẩn trong vùng chọn", cmd: "showColsInSel", disabled: readonly },
        { icon: I.hide, label: "Hiện tất cả hàng ẩn", cmd: "showAllRows", disabled: readonly },
        { icon: I.hide, label: "Hiện tất cả cột ẩn", cmd: "showAllCols", disabled: readonly },
        { sep: true },
        { icon: I.clear, label: "Xóa dòng trùng lặp…", cmd: "removeDupes", disabled: readonly },
        { icon: I.cut, label: "Tách cột (Text to Columns)…", cmd: "textToCols", disabled: readonly },
        { icon: I.data, label: "Flash Fill", key: "Ctrl+E", cmd: "flashFill", disabled: readonly },
        { icon: I.data, label: "Chuỗi số (Series)…", cmd: "series", disabled: readonly },
        { sep: true },
        { icon: I.special, label: "Chọn ô trống", cmd: "specialBlanks" },
        { icon: I.error, label: "Chọn ô lỗi", cmd: "specialErrors" },
        { icon: I.formulas, label: "Chọn ô công thức", cmd: "specialFormulas" },
        { icon: I.values, label: "Chọn hằng số", cmd: "specialConstants" },
        { sep: true },
        { icon: I.cf, label: "Định dạng có điều kiện…", cmd: "conditional", disabled: readonly },
        { icon: I.cf, label: hasCF ? "Xem/xóa CF…" : "Danh sách CF", cmd: "listCF", disabled: !hasCF },
        { icon: I.find, label: hasValidation ? "Sửa/xóa kiểm tra dữ liệu" : "Kiểm tra dữ liệu…", cmd: "validation", disabled: readonly },
        { icon: I.name, label: "Quản lý tên vùng…", cmd: "manageNamed", disabled: readonly },
        { sep: true },
        { icon: I.error, label: "Kiểm tra lỗi ô này…", cmd: "errorCheck", disabled: readonly },
        { icon: I.trace, label: "Tiền lệ (Precedents)", cmd: "tracePrec" },
        { icon: I.trace, label: "Phụ thuộc (Dependents)", cmd: "traceDep" },
        { icon: I.clear, label: "Xóa mũi tên truy vấn", cmd: "traceClear" },
        { sep: true },
        { icon: I.find, label: "Tìm & thay thế…", key: "Ctrl+F", cmd: "findReplace", disabled: readonly },
        { icon: I.info, label: "Thông tin ô…", cmd: "cellInfo" },
    ];

    return [
        // ── Ô "Search the menus" (Excel 2021) ───────────────────
        { search: true },

        // ── Clipboard (flat) ────────────────────────────────────
        { icon: I.cut, label: "Cắt", key: "Ctrl+X", cmd: "cut", disabled: readonly },
        { icon: I.copy, label: "Sao chép", key: "Ctrl+C", cmd: "copy" },
        { header: "Dán tuỳ chọn:" },
        { inline: pasteInline },
        { icon: I.pasteSpecial, label: "Dán đặc biệt…", key: "Ctrl+Alt+V", cmd: "pasteSpecial", disabled: !clip },
        { sep: true },

        { icon: I.find, label: "Tra cứu thông minh (Smart Lookup)", disabled: true },
        { sep: true },

        // ── Insert / Delete / Clear ─────────────────────────────
        { icon: I.insert, label: "Chèn", submenu: [
            { icon: I.insert, label: "Chèn hàng trên", cmd: "insRowAbove", disabled: readonly },
            { icon: I.insert, label: "Chèn hàng dưới", cmd: "insRowBelow", disabled: readonly },
            { sep: true },
            { icon: I.insert, label: "Chèn cột trái", cmd: "insColLeft", disabled: readonly },
            { icon: I.insert, label: "Chèn cột phải", cmd: "insColRight", disabled: readonly },
            { sep: true },
            { icon: I.insert, label: "Chèn ô (dời phải)", cmd: "insCellsRight", disabled: readonly },
            { icon: I.insert, label: "Chèn ô (dời xuống)", cmd: "insCellsDown", disabled: readonly },
        ]},
        { icon: I.delete, label: "Xóa", submenu: [
            { icon: I.delete, label: multi ? `Xóa ${r2 - r1 + 1} hàng` : "Xóa hàng này", cmd: "delRows", disabled: readonly },
            { icon: I.delete, label: multi ? `Xóa ${c2 - c1 + 1} cột` : "Xóa cột này", cmd: "delCols", disabled: readonly },
            { sep: true },
            { icon: I.delete, label: "Xóa ô (dồn trái)", cmd: "delCellsLeft", disabled: readonly },
            { icon: I.delete, label: "Xóa ô (dồn lên)", cmd: "delCellsUp", disabled: readonly },
        ]},
        { icon: I.clear, label: multi ? `Xóa nội dung ${count} ô` : "Xóa nội dung", key: "Del", cmd: "clearCells", disabled: readonly },
        { sep: true },

        { icon: I.data, label: "Phân tích nhanh (Quick Analysis)", disabled: true },
        { icon: I.filter, label: "Lọc", submenu: [
            { icon: I.filter, label: "Lọc theo giá trị ô này", cmd: "filterByCell", disabled: readonly },
            { icon: I.filter, label: "Lọc cột này…", cmd: "filterCol", disabled: readonly },
            { icon: I.clear, label: "Bỏ lọc cột này", cmd: "clearColFilter", disabled: readonly },
        ]},
        { icon: I.sort, label: "Sắp xếp", submenu: [
            { icon: I.sort, label: "Sắp xếp A → Z", cmd: "hdrSortAsc", disabled: readonly },
            { icon: I.sort, label: "Sắp xếp Z → A", cmd: "hdrSortDesc", disabled: readonly },
            { sep: true },
            { icon: I.sort, label: "Sắp xếp tùy chỉnh…", cmd: "sortDialog", disabled: readonly },
            { icon: I.sort, label: "Sắp xếp nhiều cấp…", cmd: "multiSort", disabled: readonly },
        ]},
        { sep: true },

        { icon: I.data, label: "Lấy dữ liệu từ Bảng/Vùng…", disabled: true },
        { sep: true },

        { icon: I.comment, label: hasComment ? "Sửa/xóa chú thích" : "Thêm chú thích", cmd: "comment", disabled: readonly },
        { sep: true },

        { icon: I.format, label: "Định dạng ô…", key: "Ctrl+1", cmd: "formatCellsDialog", disabled: readonly },
        { icon: I.dropdown, label: "Chọn từ danh sách", cmd: "pickDropdown", hidden: !hasListDropdown },
        { icon: I.name, label: "Đặt tên vùng…", cmd: "namedRange", disabled: readonly },
        { sep: true },

        { icon: I.name, label: "Liên kết (Link)", disabled: true },
        { icon: I.find, label: "Mở siêu kết nối (Open Hyperlink)", disabled: true },
        { sep: true },

        // ── Bảng tính (gom toàn bộ tính năng còn lại) ───────────
        { icon: I.sheet, label: "Bảng tính", submenu: sheetSub },
        { icon: I.format, label: "Gộp ô & viền", submenu: [
            { icon: I.merge, label: "Gộp ô", cmd: "merge", disabled: readonly || (r1 === r2 && c1 === c2) },
            { icon: I.unmerge, label: "Bỏ gộp ô", cmd: "unmerge", disabled: !cursorMerge },
            { sep: true },
            { icon: I.border, label: multi ? `Viền cho ${count} ô…` : "Viền…", cmd: "border", disabled: readonly },
            { icon: I.clear, label: multi ? `Xóa viền ${count} ô` : "Xóa viền ô", cmd: "clearBorder", disabled: !hasBorder && !multi },
        ]}
    ];
}

// ─── Đăng ký menu ────────────────────────────────────────────
registerMenu("cell", () => buildCellContextItems());

function headerColSpan(s, c) {
    const sel = getSelectionRange();
    if (c >= sel.c1 && c <= sel.c2 && sel.r1 === 0 && sel.r2 === s.rows - 1) return sel.c2 - sel.c1 + 1;
    return 1;
}
function headerRowSpan(s, r) {
    const sel = getSelectionRange();
    if (r >= sel.r1 && r <= sel.r2 && sel.c1 === 0 && sel.c2 === s.cols - 1) return sel.r2 - sel.r1 + 1;
    return 1;
}

/** Menu chuột phải tiêu đề cột (Excel 2021). */
function buildColHeaderContextItems(c) {
    const s = getActiveSheet(state.workbook);
    const readonly = !s || !!(s.isDoc || s.protected);
    const letter = numToCol(c);
    const n = s ? headerColSpan(s, c) : 1;
    const multi = n > 1;
    const I = CTX_ICONS;
    return [
        { icon: I.sort, label: `Sắp xếp A→Z (cột ${letter})`, cmd: "hdrSortAsc", disabled: readonly },
        { icon: I.sort, label: `Sắp xếp Z→A (cột ${letter})`, cmd: "hdrSortDesc", disabled: readonly },
        { icon: I.filter, label: "Lọc theo giá trị ô đang chọn", cmd: "filterByCell", disabled: readonly },
        { icon: I.clear, label: "Xóa lọc cột này", cmd: "clearColFilter", disabled: readonly },
        { sep: true },
        { icon: I.insert, label: "Chèn cột trái", cmd: "insColLeft", disabled: readonly },
        { icon: I.insert, label: "Chèn cột phải", cmd: "insColRight", disabled: readonly },
        { icon: I.delete, label: multi ? `Xóa ${n} cột đã chọn` : "Xóa cột này", cmd: "delCols", disabled: readonly },
        { icon: I.hide, label: multi ? `Ẩn ${n} cột đã chọn` : "Ẩn cột này", cmd: "hideCols", disabled: readonly },
        { sep: true },
        { icon: I.resize, label: multi ? `Auto-fit ${n} cột` : "Auto-fit độ rộng", cmd: "autofitCol", disabled: readonly },
        { icon: I.clear, label: multi ? `Xóa nội dung ${n} cột` : "Xóa nội dung cột", cmd: "clearCells", disabled: readonly }
    ];
}

/** Menu chuột phải tiêu đề hàng (Excel 2021). */
function buildRowHeaderContextItems(r) {
    const s = getActiveSheet(state.workbook);
    const readonly = !s || !!(s.isDoc || s.protected);
    const n = s ? headerRowSpan(s, r) : 1;
    const multi = n > 1;
    const I = CTX_ICONS;
    return [
        { icon: I.insert, label: "Chèn hàng trên", cmd: "insRowAbove", disabled: readonly },
        { icon: I.insert, label: "Chèn hàng dưới", cmd: "insRowBelow", disabled: readonly },
        { icon: I.delete, label: multi ? `Xóa ${n} hàng đã chọn` : "Xóa hàng này", cmd: "delRows", disabled: readonly },
        { icon: I.hide, label: multi ? `Ẩn ${n} hàng đã chọn` : "Ẩn hàng này", cmd: "hideRows", disabled: readonly },
        { sep: true },
        { icon: I.resize, label: multi ? `Auto-fit ${n} hàng` : "Auto-fit chiều cao", cmd: "autofitRow", disabled: readonly },
        { icon: I.clear, label: multi ? `Xóa nội dung ${n} hàng` : "Xóa nội dung hàng", cmd: "clearCells", disabled: readonly }
    ];
}

registerMenu("colHeader", ({ index }) => buildColHeaderContextItems(index));
registerMenu("rowHeader", ({ index }) => buildRowHeaderContextItems(index));

export {
    buildCellContextItems,
    buildColHeaderContextItems,
    buildRowHeaderContextItems,
    CTX_ICONS
};
