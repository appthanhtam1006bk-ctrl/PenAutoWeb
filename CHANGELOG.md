================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.70.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.71.0] — Excel 2021 P5b: Ẩn/Hiện sheet · Di chuyển/Sao chép sheet
================================================================================

FEATURE · Ẩn / Hiện sheet
  · `sheet.hidden` (mặc định false, chuẩn hoá khi load); tab ẩn không render;
    chặn chuyển tới sheet ẩn.
  · `setSheetHidden()`: không cho ẩn sheet cuối cùng; nếu ẩn sheet đang mở thì
    tự chuyển sang sheet hiện kế tiếp.
  · Context menu tab: **Ẩn** (disable khi chỉ còn 1 sheet) · **Hiện…** (dialog
    chọn sheet đang ẩn, chỉ bật khi có sheet ẩn).
  · Status bar đếm **sheet hiển thị**.
FEATURE · Di chuyển / Sao chép sheet
  · Dialog kiểu Excel: **Trước sheet** + **Tạo bản sao**; ghi chú đổi theo
    checkbox; Hủy/OK; Escape/click nền để đóng.
  · `moveSheet()` chèn trước sheet chọn (hoặc cuối); `copySheet()` deep-clone,
    đặt tên duy nhất `Sheet1 (2)`, chèn đúng vị trí, active = bản sao.
  · Module mới `src/ui/sheet.sheets.js`; icon context menu dùng **SVG**.
OTHER
  · `tests/sheet.sheets.test.mjs` (9 test: APIs + UI).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1033 → 1042 test**. Đã kiểm tra trực quan 2 dialog + tab ẩn.

================================================================================
[3.70.0] — Excel 2021 P4c: Text overflow + number alignment
================================================================================

FEATURE · Text tràn sang ô trống (Excel)
  · Văn bản dài (chuỗi, không phải lỗi), **không Wrap**, **không căn chỉnh
    thủ công**, không merged → tràn sang các ô trống bên phải.
  · Dừng ở ô có dữ liệu, cột ẩn, ô merged hoặc hết sheet.
  · Render bằng `<span class="cell-text">` phủ lên (`pointer-events:none`),
    ô giữ kích thước gốc để click/copy vẫn đúng; `z-index` để chữ nằm trên lưới.
FEATURE · Căn chỉnh mặc định
  · **Số căn phải** (kể cả kết quả công thức), **boolean căn giữa**.
  · Bỏ màu không giống Excel: số xanh, boolean vàng, công thức xanh-italic,
    nền đỏ ô lỗi (lỗi vẫn đỏ đậm + tooltip).
OTHER
  · `tests/sheet.gridrender.test.mjs` (5 test).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1028 → 1033 test**. Đã kiểm tra trực quan overflow + căn số.

================================================================================
[3.69.0] — Excel 2021 P0: Typography & grid metrics
================================================================================

FEATURE · Số đo chuẩn Excel 2021
  · Cột mặc định **64px**, hàng mặc định **20px** (trước 110/26).
  · Header: hàng **36px**, cột **22px** (trước 52/26).
  · Ô: **Calibri 11pt (14.67px)**, line-height 18px, padding 1px 5px
    (vừa đúng hàng 20px).
  · UI: **Segoe UI 12px**; formula bar dùng **Calibri** (Name Box 13px,
    thanh công thức 14px) thay monospace.
  · Ribbon label 10px (nút + nhóm) thay 9/9.5px.
FEATURE · Autofit
  · Công thức ước lượng chiều cao hàng cập nhật theo font mới:
    18px/dòng + 2px, đo theo 7.2px/ký tự (một dòng ≈ 20px).
OTHER
  · `tests/sheet.p0.test.mjs` (5 test).
  · Ghi nhận còn lại: text dài **tràn sang ô trống** (Excel) chưa làm — hiện
    clip trong ô; sẽ xử lý ở P4 cùng overflow/grid.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1023 → 1028 test**. Đã kiểm tra trực quan sheet + formula bar.

================================================================================
END OF CHANGELOG
================================================================================
