================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.96.1) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.98.0] — Excel 2021 AutoFilter trên ô/vùng bất kỳ + status bar gọn
================================================================================

FEATURE · AutoFilter (Data ▸ Lọc / Ctrl+Shift+L)
  · Lọc được **ô hoặc vùng bất kỳ**: chọn range → lọc đúng range đó; chọn 1 ô
    → tự lấy **Current Region** liền kề; chọn cả hàng (vd hàng 1) → header là
    hàng đó, cột theo vùng dữ liệu; chọn cả cột cũng được.
  · Một AutoFilter/sheet: bật lại ở vùng mới sẽ reset điều kiện cũ; bấm Lọc
    lần nữa để tắt (xóa arrows + filter). Chỉ hàng nằm trong range bị ẩn;
    hàng ngoài range giữ nguyên.
  · Nút funnel nằm **trong ô header** (không còn trên chữ cột), active màu
    xanh; dropdown Excel 2021: header tên cột, Sắp xếp A→Z/Z→A, Xóa bộ lọc
    khỏi cột, Bộ lọc văn bản/số, tìm giá trị, (Chọn tất cả), (trống),
    Hủy/OK. Sort trong dropdown chỉ sort trong vùng lọc.
  · Menu Lọc (Data) có thêm **Lọc theo giá trị ô đang chọn**; nút Lọc trên
    ribbon active khi AutoFilter đang bật.
  · Lưu `sheet.filterRange {r1,c1,r2,c2}` + `autoFilter`; normalize clamp,
    tương thích filters cũ (tự suy ra range). Context menu “Lọc theo giá trị ô”
    cũng tự bật AutoFilter nếu chưa bật.
  · **Status bar**: `SHEET_READY_TEXT = "Sẵn sàng"` (bỏ dòng “— paste từ
    Excel (Ctrl+V)…”).
TEST
  · `tests/sheet.filter.test.mjs` (8) + scenario screenshot `filter`
    (17 ảnh baseline).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1165/1165 test** · shots 17/17 OK (0.00%).

================================================================================
[3.97.0] — Bỏ tab PenAutoWeb khỏi ribbon
================================================================================

CHANGE · Ribbon
  · Xóa tab **PenAutoWeb** và panel `#pwRibbon`; bỏ 6 lệnh registry
    `pw.save`, `pw.reload`, `pw.revert`, `pw.info`, `pw.help`, `pw.shortcuts`
    cùng `renderTab($("pwRibbon"), …)`.
  · Bỏ KeyTip `B` của tab và nhánh hint “PenAutoWeb” trong Tell-me.
  · Bỏ mục **File ▸ PenAutoWeb** (trang thông tin scenario) cùng action
    `reload` của Backstage; các nút **QAT** Lưu/Khôi phục/Tải lại vẫn giữ.
TEST
  · Cập nhật test: ribbon còn **8 tab**, 9 KeyTip, Data là tab registry duy
    nhất; xóa scenario screenshot `penautoweb` (còn 16 baseline).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1159/1159 test** · shots 16/16 OK (0.00%).

================================================================================
[3.96.2] — Fix: Auto-fit cột/hàng không theo phông/cỡ chữ mới
================================================================================

BUGFIX · Auto-fit (double-click vạch cột/hàng)
  · `calcAutofitWidth`/`calcAutofitHeight` trước đây ước lượng bằng hằng số
    7.5px/ký tự và 18px/dòng → sau khi tăng phông/cỡ, auto-fit vẫn cho chiều
    rộng/cao như cỡ 11pt ban đầu.
  · Nay đo bằng **Canvas `measureText`** theo đúng `font` + `size` + đậm/
    nghiêng của từng ô, dùng cả chuỗi đã định dạng số; chiều cao hàng tính
    `line-height` theo cỡ chữ và số dòng wrap.
  · Kéo vạch thủ công vẫn chính xác (đã kiểm tra 64→144px); ví dụ auto-fit
    “Hello Font” Times New Roman 20 bold: 91px (cũ) → **135px**, hàng 38px.
TEST
  · Thêm 1 test trong `tests/sheet.font.test.mjs` (6 test) cho auto-fit đo
    theo font hiện tại.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1158 → 1159 test** · shots 17/17 OK (0.00%).

================================================================================
END OF CHANGELOG
================================================================================
