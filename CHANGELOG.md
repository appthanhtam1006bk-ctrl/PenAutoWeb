================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.94.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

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
END OF CHANGELOG
================================================================================
