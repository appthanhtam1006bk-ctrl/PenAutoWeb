================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.96.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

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
[3.96.1] — Fix: phông/cỡ chữ không áp dụng cho text đã nhập
================================================================================

BUGFIX · Font group
  · Nguyên nhân: `formatStyle` chèn `font-family:"Times New Roman"` (nháy kép)
    vào thuộc tính `style="…"` cũng dùng nháy kép → HTML cắt style tại
    `font-family:"`, mọi thuộc tính sau (`font-size`, `line-height`…) bị mất.
    Chỉ kích thước hàng/ô thay đổi, còn text vẫn giữ font/cỡ mặc định.
  · Sửa: dùng nháy đơn cho tên phông (`font-family:'Times New Roman', …`);
    `.cell-text` đổi `line-height` cố định 18px → `inherit` để text tràn ô
    cũng nhận đúng cỡ chữ.
  · Regression test: `formatStyle` không được chứa ký tự `"`; cập nhật lại
    baseline screenshot `font`.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1158/1158 test** · shots 17/17 OK (0.00%).

================================================================================
[3.96.0] — Excel 2021 Home: Phông chữ · Cỡ chữ · Tăng/Giảm cỡ
================================================================================

FEATURE · Font group (Home)
  · Hai select đã hoạt động: **Phông chữ** (Calibri, Arial, Times New Roman,
    Segoe UI, Tahoma, Verdana, Georgia, Cambria, Courier New, Comic Sans MS)
    và **Cỡ chữ** (8…72) — áp dụng cho vùng chọn/nhóm sheet qua `applyFormat`.
  · Nút **Tăng cỡ** / **Giảm cỡ** đi theo dãy chuẩn Excel (11 → 12 → 14…;
    11 → 10 → 9…), kẹp 6–96; phím **Ctrl+Shift+>** / **Ctrl+Shift+<**.
  · Format model thêm `font` + `size`; `formatStyle` xuất `font-family`
    (lọc ký tự nguy hiểm), `font-size` (pt) và `line-height` tương ứng.
  · Tự nới **chiều cao hàng** theo cỡ chữ (AutoFit kiểu Excel); đồng bộ
    select trên ribbon theo ô đang chọn; tôn trọng protect/readonly + undo.
TEST
  · `tests/sheet.font.test.mjs` (5, gồm runtime `formatStyle`) + scenario
    screenshot `font` (17 ảnh baseline).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1153 → 1158 test** · shots 17/17 OK (0.00%).

================================================================================
END OF CHANGELOG
================================================================================
