================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.55.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.56.0] — Sửa §4d: analyzeVariables.shadowed phát hiện thật
================================================================================

FIX · Tab Biến: đếm/badge/cảnh báo **shadow** không bao giờ hiện
  · `analyzeVariables` lưu `declared` là **Map theo tên** (last-wins) ⇒ global+local
    cùng tên bị ghi đè ⇒ `shadowed` **luôn rỗng** (feature hỏng).
  · Thêm `scopeSeen` (theo dõi mọi lần khai báo theo scope) + helper `declare()`;
    `shadowed` tính từ `scopeSeen` → phát hiện `global` & `local` cùng tên.
    **Giữ nguyên shape `declared`** (last-wins) → consumer (tab Biến) không đổi.
  · Test `designer.analyze.test.mjs` cập nhật: khẳng định phát hiện được shadow.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 943/943 test.

================================================================================
[3.55.0] — Test panels/table.js + panels/if.js (render qua registry)
================================================================================

TEST · `tests/panels.table.test.mjs` (4) + `tests/panels.if.test.mjs` (5): test hàm
  private qua entry render — table (subtab workbook/rỗng/read/write/advanced) · if
  (actions bar + đếm nhánh · default "+ else" · 0 nhánh · null). 934 → 943 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 943/943.

================================================================================
[3.54.0] — Test panels/extract.js (render qua registry)
================================================================================

TEST · `tests/panels.extract.test.mjs` (6 test): test hàm private qua entry render
  — empty state · binding text · summary attr+transforms · disabled · thiếu params.
  928 → 934 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 934/934.

================================================================================
END OF CHANGELOG
================================================================================
