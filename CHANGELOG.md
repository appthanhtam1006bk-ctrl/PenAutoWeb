================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.54.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.55.0] — Test panels/table.js + panels/if.js (render qua registry)
================================================================================

TEST · `tests/panels.table.test.mjs` (4 test) + `tests/panels.if.test.mjs` (5 test)
  — test hàm private qua entry render của panel:
  · table: subtab workbook (preview sheet) · workbook rỗng → "Chưa có bảng tính"
    · subtab read/write/advanced render được.
  · if: actions bar + đếm nhánh · có default → "+ else" · 0 nhánh → nút xoá
    disabled · b null → `""`.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **934 → 943 test**.

================================================================================
[3.54.0] — Test panels/extract.js (render qua registry)
================================================================================

TEST · `tests/panels.extract.test.mjs` (6 test): test hàm private qua entry render
  — empty state · binding text (card + selector + `{{as}}`) · summary attr+transforms
  · binding disabled · thiếu params → `""`. 928 → 934 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 934/934.

================================================================================
[3.53.0] — Test panels/_formPanel.js (makeFormPanel factory)
================================================================================

TEST · `tests/panels.formpanel.test.mjs` (5 test): `makeFormPanel` (type không hợp
  lệ → ném · trả `{render,bind}` · `render` uỷ thác `renderSimpleForm` · `bind`
  có/không `#pdFields`). 923 → 928 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 928/928.

================================================================================
END OF CHANGELOG
================================================================================
