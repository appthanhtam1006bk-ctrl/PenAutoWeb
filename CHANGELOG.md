================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.77.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.78.0] — Excel 2021 P2b: Group launcher + ARIA ribbon
================================================================================

FEATURE · Group launcher (mũi tên góc nhóm kiểu Excel)
  · Home: Clipboard → Dán đặc biệt; Font/Alignment/Number/Cells → Format Cells;
    Styles → Conditional Formatting; Editing → Find & Replace.
  · Formulas · Function Library → Insert Function.
  · Launcher SVG `currentColor`, đặt góc dưới-phải (`.rg-launcher`), có
    `aria-label`, focus-visible outline.
FEATURE · Accessibility
  · Ribbon: `role=tablist`, mỗi tab `role=tab`, panel `role=tabpanel`,
    `aria-selected`, `tabindex` (roving tabindex).
  · Điều hướng tab bằng **ArrowLeft/Right/Home/End** (focus + click).
  · Status bar `role=status` + `aria-live=polite`; `aria-selected` đồng bộ
    trong `sheet.ribbon.js` khi đổi tab.
OTHER
  · `tests/sheet.launchers.test.mjs` (7 test).
  · Ghi chú: Split pane cần refactor render 2 vùng cuộn → chưa làm trong bước này.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1065 → 1072 test**. Đã kiểm tra trực quan 7 launcher trên tab Home.

================================================================================
[3.77.0] — Excel 2021 P5c: Nhóm sheet + Select All Sheets
================================================================================

FEATURE · Nhóm sheet
  · `state.sheetGroup` + module `src/ui/sheet.groups.js`: `toggleGroup` (Ctrl+click),
    `extendGroupTo` (Shift+click), `selectAllSheets`, `clearGroup`, `getGroupSheets`.
  · Tab thuộc nhóm có class `grouped` (nền xám + gạch chân xanh); status bar hiện
    **“[Nhóm n]”**.
  · Click thường: chuyển sheet + bỏ nhóm; nhóm luôn chứa sheet đang mở; sheet ẩn
    hoặc đã xoá tự bị loại khỏi nhóm.
FEATURE · Thao tác theo nhóm
  · **Định dạng** (font/màu/căn/number/border qua `applyFormat`) áp dụng cho mọi
    sheet trong nhóm tại cùng vùng chọn; 1 entry undo.
  · **Format Cells** (Ctrl+1) cũng áp dụng cho cả nhóm.
  · Context menu tab: **Chọn tất cả sheet** · **Bỏ nhóm sheet** (disable khi
    nhóm ≤ 1).
OTHER
  · `tests/sheet.groups.test.mjs` (9 test: cấu trúc + runtime toggle/extend/all).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1056 → 1065 test**. Đã kiểm tra trực quan 3 tab nhóm + status.

================================================================================
[3.76.0] — Excel 2021 P7h: Dialog thay window.prompt (hết prompt)
================================================================================

FEATURE · Prompt dialog dùng chung (`src/ui/sheet.prompt.js`)
  · `showPrompt({title,message,label,value,options,multiline,okLabel})` trả
    Promise<string|null>; `askText`, `askChoice`.
  · Modal Excel-like: input / select / textarea, Enter (input) = OK,
    Escape/click nền = Hủy; tự focus + select; `#promptAreaRow[hidden]` ẩn đúng.
  · Thay **toàn bộ** `window.prompt` trong Sheet IDE:
    - Đi tới ô (Ctrl+G) → askText.
    - Dán đặc biệt → select 6 kiểu.
    - Quản lý named range → select tên cần xóa.
    - Chú thích ô → textarea (multiline).
    - Danh sách/xóa Conditional Formatting → select.
    - Error Check → chọn Giữ/Xóa/Chuyển giá trị.
    - Series → 3 bước (loại/bước/dừng) bằng async/await.
    - Auto-Fill Options → select 4 kiểu.
    - Multi-sort → chọn cột + hướng cho từng cấp.
  · Không còn `prompt(` trong bất kỳ `src/ui/sheet*.js`.
OTHER
  · `tests/sheet.prompt.test.mjs` (5 test), gồm quét toàn bộ module sheet.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1051 → 1056 test**. Đã kiểm tra trực quan dialog Đi tới ô.

================================================================================
END OF CHANGELOG
================================================================================
