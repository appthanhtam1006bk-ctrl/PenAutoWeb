================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.92.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.93.0] — Excel 2021 Insert ▸ Pictures
================================================================================

FEATURE · Insert ▸ Ảnh
  · Nút **Ảnh** (nhóm Illustrations) mở file picker PNG/JPEG/GIF/WebP,
    tối đa **4 MB**; đọc bằng `FileReader` → data URL, đo kích thước tự nhiên
    và thu vừa **320×240** (giữ tỉ lệ), neo tại ô đang chọn.
  · Ảnh nổi trên lưới (`#pictureLayer`), cuộn cùng nội dung, scale theo zoom;
    click chọn (viền xanh), xóa bằng nút × hoặc **Delete/Backspace**;
    click ra ngoài bỏ chọn; guard `blockIfProtected`.
  · Lưu theo sheet: `sheet.pictures [{id,src,name,anchor,w,h}]`; normalize chỉ
    nhận `data:image/*` ≤ 5 MB. Module `src/ui/sheet.pictures.js`, hook
    `H.renderPictures`, CSS `.picture-layer/.picture-box`.
TEST
  · `tests/sheet.pictures.test.mjs` (4) + scenario screenshot `picture`
    (14 ảnh baseline).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1140 → 1144 test** · shots 14/14 OK (0.00%).

================================================================================
[3.92.0] — Excel 2021 Insert ▸ Charts (cột/thanh/đường/tròn)
================================================================================

FEATURE · Insert ▸ Biểu đồ
  · Nút **Biểu đồ** mở gallery 4 loại: **Cột · Thanh · Đường · Tròn**;
    chèn ngay từ vùng chọn, neo dưới vùng dữ liệu, kích thước 360×220 (scale
    theo zoom), nổi trên lưới và cuộn cùng nội dung.
  · Core thuần `src/core/table/chart.js`: tự nhận header hàng/cột, nhãn
    category, series số (tối đa 4; pie 1 series), title mặc định theo series;
    render SVG zero-dep (trục, lưới, tooltip `<title>`, legend, màu Excel).
  · Click biểu đồ để chọn (viền xanh); xóa bằng nút × hoặc **Delete/
    Backspace**; click ra ngoài bỏ chọn; có guard `blockIfProtected`.
  · Lưu theo sheet: `sheet.charts [{id,type,range,title,anchor,w,h}]` +
    normalize; module UI `src/ui/sheet.charts.js`, CSS `.chart-layer/.chart-box/
    .chart-gallery`; hook `H.renderCharts`.
TEST
  · `tests/sheet.charts.test.mjs` (7) + 2 scenario screenshot `charts`,
    `chartgallery` (13 ảnh baseline).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1133 → 1140 test** · shots 13/13 OK (0.00%).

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
END OF CHANGELOG
================================================================================
