================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.95.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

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
[3.95.0] — Excel 2021 Review ▸ Workbook Statistics
================================================================================

FEATURE · Review ▸ Thống kê
  · Nút **Thống kê** (nhóm Workbook) mở dialog tổng hợp: trang tính đang
    dùng, số trang tính/ẩn, ô có dữ liệu, công thức, giá trị số, chú thích,
    liên kết, biểu đồ, ảnh, vùng gộp, tên vùng.
  · Core thuần `src/core/table/stats.js` (`workbookStats`) đếm trên toàn
    workbook; UI `src/ui/sheet.stats.js` dựng dialog, đóng bằng nút/✕ nền/
    Escape. Chỉ đọc — không ảnh hưởng dữ liệu hay protect.
  · CSS `.stats-grid/.stats-row` (sọc xen kẽ, số căn phải).
TEST
  · `tests/sheet.stats.test.mjs` (3, gồm runtime `workbookStats`) + scenario
    screenshot `wbstat` (16 ảnh baseline).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1150 → 1153 test** · shots 16/16 OK (0.00%).

================================================================================
[3.94.0] — Excel 2021 Insert ▸ Link (hyperlink theo ô)
================================================================================

FEATURE · Insert ▸ Liên kết
  · Nút **Liên kết** (nhóm Links) mở dialog chèn/sửa: **Văn bản** +
    **Địa chỉ**; **Ctrl+K** mở nhanh; nút **Xóa liên kết** khi ô đã có link.
  · Chuẩn hoá URL an toàn: chỉ `http/https/mailto`; tự thêm `https://` cho
    `www.` hoặc tên miền; chặn `javascript:`/`data:`/`file:`.
  · Ô có link hiển thị xanh gạch chân (`.cell.has-link`), tooltip là URL;
    **Ctrl+Click** mở tab mới (`noopener,noreferrer`).
  · Lưu theo ô: `sheet.links { "A1": {url,text} }`; normalize lọc URL sai/
    không an toàn; guard `blockIfProtected`. Module mới
    `src/ui/sheet.hyperlink.js`.
TEST
  · `tests/sheet.hyperlink.test.mjs` (6, gồm runtime `normalizeUrl`) +
    scenario screenshot `link` (15 ảnh baseline).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1144 → 1150 test** · shots 15/15 OK (0.00%).

================================================================================
END OF CHANGELOG
================================================================================
