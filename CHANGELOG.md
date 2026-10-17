================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.64.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.65.0] — Excel 2021 P4: View modes — Normal · Page Layout · Page Break
================================================================================

FEATURE · 3 chế độ xem (View tab + status bar)
  · **Normal** · **Page Layout** · **Page Break Preview**; lưu
    `paw:sheet.viewMode`, khôi phục khi mở lại.
  · View tab thêm nhóm **Chế độ xem** với 3 nút (icon SVG); 2 nút status bar
    trước đây để trống đã được kích hoạt.
FEATURE · Page Layout
  · Trang trắng có viền + đổ bóng, nền xung quanh chuyển màu panel (theme-aware),
    phần ngoài vùng trang hiển thị rõ như Excel.
FEATURE · Page Break Preview
  · Overlay `#pageBreaks` (pointer-events:none) vẽ **khung vùng in** (nét đứt)
    + đường **ngắt trang** dọc/ngang theo 30 hàng × 10 cột.
  · Overlay nằm trên ô, không chặn chuột; cập nhật qua hook `H.renderPageBreaks`
    sau mỗi lần render; màu `--page-break-color` (light/dark).
OTHER
  · `sheet.core` thêm `state.viewMode`; `tests/sheet.view.test.mjs` (7 test).
  · Các mục P4 đã có từ trước: select-all corner, resize/autofit, gridline/freeze.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1001 → 1008 test**. Đã kiểm tra trực quan cả 3 chế độ.

================================================================================
[3.64.0] — Excel 2021 P6: Status bar — chế độ · AutoCalculate · zoom SVG
================================================================================

FEATURE · Chế độ (trái)
  · `updateStatusMeta` hiển thị **“Nhập”** khi đang sửa ô và trả về
    `SHEET_READY_TEXT` khi kết thúc; không ghi đè thông báo trạng thái khác.
FEATURE · AutoCalculate (phải)
  · Thống kê vùng chọn theo Excel: **Trung bình · Đếm · Tổng** (mặc định),
    bật thêm **Nhỏ nhất / Lớn nhất**.
  · **Chuột phải** vào vùng thống kê mở menu tick chọn (icon check SVG) +
    “Tắt thống kê”; lưu `paw:sheet.autocalc`; Escape/click ngoài để đóng.
  · `formatStats()` tách riêng (pure) để test; chỉ hiện thống kê có dữ liệu
    (vùng text chỉ hiện “Đếm”).
FEATURE · Zoom (phải)
  · Nhóm zoom tĩnh kiểu Excel: **−** · slider 50–200% · **+** · `100%`
    (click % để đặt lại 100%); icon **SVG** (bỏ chèn động + emoji 🔍 cũ).
  · Lưu `paw:sheet.zoom`, khôi phục khi mở lại; bước 10%.
FEATURE · View shortcuts
  · 3 nút view (Normal active; Page Layout/Page Break disabled — thuộc P4)
    đúng vị trí Excel 2021; giữ meta bảng tính ở cuối (app-specific, tooltip).
OTHER
  · `tests/sheet.statusbar.test.mjs` (9 test).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **992 → 1001 test**. Đã kiểm tra trực quan (view + zoom + menu).

================================================================================
[3.63.0] — Excel 2021 P3: Formula bar — Name Box · ✕/✓ · Insert Function dialog
================================================================================

FEATURE · Name Box
  · `#fbAddr` nhập được: địa chỉ (`C4`), vùng (`B2:C3`), tên đã đặt
    (không phân biệt hoa/thường), tên sheet, dạng `Sheet2!A1` / `'Tên sheet'!A1`.
  · Nút chevron + dropdown: **Tên đã đặt** (kèm sheet!vùng) và **Trang tính**
    (kèm kích thước); Enter/ArrowDown/Escape; click ra ngoài để đóng.
  · Địa chỉ sai → toast cảnh báo, khôi phục địa chỉ hiện tại.
  · `renderFormulaBar` không ghi đè khi người dùng đang gõ (focus guard).
FEATURE · Nút ✕ / ✓
  · Hiện khi focus thanh công thức; ✓ dùng chung `commitFormulaBar()`
    (lưu + xuống dòng, history/cache/dirty đúng như Enter), ✕ `cancelFormulaBar()`.
  · `mousedown` preventDefault để click không làm mất focus trước khi xử lý.
FEATURE · Insert Function dialog (thay nhập chuỗi)
  · `src/ui/sheet.functions.js`: dialog tìm kiếm + 9 nhóm (Math & Trig,
    Statistical, Logical, Lookup & Reference, Text, Date & Time, Information,
    Financial, Tất cả) + mô tả + cú pháp; lọc theo hàm engine thực có.
  · Chèn `=HÀM(đối số)` vào ô đang sửa hoặc thanh công thức; nếu vùng chọn
    nhiều ô → tự điền `A1:B2`; con trỏ đặt trong ngoặc; double-click để chèn.
  · `fx` (formula bar) + `btnFxInsert` + Shift+F3 dùng chung dialog; gỡ `prompt`
    khỏi `sheet.interaction.js`.
OTHER
  · `tests/sheet.formulabar.test.mjs` (13 test: cấu trúc + runtime Name Box).
  · Phím tắt bảng tính bị chặn khi dialog mở.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **979 → 992 test**. Đã kiểm tra trực quan formula bar + dialog.

================================================================================
END OF CHANGELOG
================================================================================
