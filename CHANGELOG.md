================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.90.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.91.0] — Excel 2021 Review: Show Comments pane
================================================================================

FEATURE · Review ▸ Hiện chú thích
  · Nút **Hiện chú thích** (cạnh Chú thích) mở **pane bên phải**: tiêu đề
    `Chú thích — <sheet> (n)`, danh sách chú thích sắp theo địa chỉ.
  · Click mục → chọn ô tương ứng + cuộn tới; mục đang chọn có viền xanh.
  · Nút xóa từng chú thích (guard `blockIfProtected`), cập nhật list + render.
  · Tự cập nhật khi thêm/sửa chú thích hoặc Clear ▸ Comments
    (`paw:comments-changed`), khi đổi sheet tab; Escape/× đóng pane.
  · Pane neo dưới thanh công thức (`top` tính động), trên thanh trạng thái;
    CSS `.comments-pane/.cp-*`; module mới `src/ui/sheet.comments.js`.
TEST
  · `tests/sheet.comments.test.mjs` (4) + scenario screenshot `comments`
    (11 ảnh baseline).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1129 → 1133 test** · shots 11/11 OK (0.00%).

================================================================================
[3.90.0] — Excel 2021 Formulas: Defined Names · Show Formulas · Calculation
================================================================================

FEATURE · Formulas tab
  · **Defined Names**: **Đặt tên** (dialog đặt tên vùng chọn, dùng model
    `wb.namedRanges` sẵn có) + **Quản lý tên** (chọn tên để xóa).
  · **Formula Auditing**: thêm **Hiện công thức** (`state.showFormulas`):
    ô công thức hiển thị chuỗi `=…` căn trái thay vì kết quả; bật/tắt bằng
    nút hoặc **Ctrl+`** (Backquote); CSS `.cell.show-formula`.
  · **Calculation**: **Tính ngay** (F9) + **Tính sheet** (Shift+F9) —
    `invalidateFormulaCache()` + render + toast.
  · Sắp xếp lại nhóm đúng Excel: Function Library → Defined Names →
    Formula Auditing → Calculation. Module mới `src/ui/sheet.formulas.js`.
TEST
  · `tests/sheet.formulas-view.test.mjs` (4) + scenario screenshot `formulas`
    (10 ảnh baseline, có ô công thức hiển thị dạng `=A1*2`).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1125 → 1129 test** · shots 10/10 OK (0.00%).

================================================================================
[3.89.0] — Excel 2021 View: nhóm Zoom + hộp thoại Zoom (10–400%)
================================================================================

FEATURE · View ▸ Zoom
  · Nhóm **Zoom** mới: **Zoom…** (hộp thoại), **100%**, **Vừa vùng chọn**
    (icon SVG, nhãn tiếng Việt).
  · Hộp thoại Zoom: preset 200/100/75/50/25%, **Tùy chỉnh** 10–400%,
    **Vừa vùng chọn**; Enter = OK, Escape/click nền = đóng.
  · `Zoom to Selection` tính theo kích thước cột/hàng thực tế (kể cả ẩn/zoom
    hiện tại) và khung `gridScroll`; kẹp 10–400%.
  · Mở rộng dải zoom chuẩn Excel: thanh trạng thái + lưu `paw:sheet.zoom`
    từ 50–200% → **10–400%**; module mới `src/ui/sheet.zoom.js`.
TEST
  · `tests/sheet.zoom.test.mjs` (5, có runtime `currentPct`) + scenario
    screenshot `zoom` (9 ảnh baseline).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1120 → 1125 test** · shots 9/9 OK (0.00%).

================================================================================
END OF CHANGELOG
================================================================================
