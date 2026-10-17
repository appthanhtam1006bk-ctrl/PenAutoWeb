================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.76.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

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
[3.75.0] — Excel 2021 P7g: KeyTips cấp 2 cho tab tĩnh
================================================================================

FEATURE · KeyTips cấp 2 (Home/Insert/Page Layout/Formulas/Review/View/Help)
  · Sau khi chọn tab bằng KeyTip, các tab tĩnh hiện badge trên nút ribbon theo
    map `STATIC_KEYTIPS` (id nút → chữ cái, duy nhất trong từng tab).
  · Home: V/X/C/F (clipboard) · B/I/U/S (font) · D/H/K/E (viền/màu/xóa ĐD) ·
    L/M/R/W/J (căn/wrap/gộp) · P/O/N/Q (number) · T (CF) · Z (Format Cells) ·
    A (chèn hàng) · G (xóa hàng).
  · Các tab khác: Insert (A) · Page Layout (G/F/P) · Formulas (F/P/D/C) ·
    Review (C/V/E) · View (N/L/B/G/F/H/R/O/S/A/P) · Help (H/K/A).
  · Gõ chữ → `.click()` nút tương ứng; Escape/click ngoài để đóng.
  · Tab render từ registry (Data/PenAutoWeb) vẫn dùng `keytip` metadata.
OTHER
  · Xuất `STATIC_KEYTIPS` để test; thêm test id tồn tại + keytip duy nhất.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1050 → 1051 test**. Đã kiểm tra trực quan badge trên tab Home.

================================================================================
END OF CHANGELOG
================================================================================
