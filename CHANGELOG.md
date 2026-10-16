================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.56.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.57.0] — Dọn `compileScenario` trùng + rà trùng lặp toàn `src`
================================================================================

REFACTOR · `blockDefs.compile.compileScenario(meta, blocks)` (pure) **prod-unused**
  (prod dùng `designer.core.compileScenario()` state) → **đã xoá** (sibling §4c);
  test deep-clone chuyển sang `designer.core` (state). `compileBlock` (pure) vẫn
  dùng → giữ. `blockDefs.compile.js` ~152 → 143 dòng.
REVIEW · Rà trùng lặp định nghĩa toàn `src`: phần lớn là helper **cục bộ theo panel**
  (~25 panel: `esc`/`tip`/`getMode`/`renderActionsBar`/…) — **cố ý** (panel tự chứa,
  tránh phụ thuộc chéo); `countSheets` trùng nhưng **giống hệt** (vô hại). Không còn
  dead-duplicate kiểu §4c. Ghi `TECH_DEBT §4c`.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 942/942 test.

================================================================================
[3.56.0] — Sửa §4d: analyzeVariables.shadowed phát hiện thật
================================================================================

FIX · Tab Biến: đếm/badge/cảnh báo **shadow** không bao giờ hiện
  (declared Map last-wins → `shadowed` luôn rỗng). Nay thêm `scopeSeen` +
  `declare()` → phát hiện `global`+`local` cùng tên; giữ nguyên shape `declared`.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 943/943.

================================================================================
[3.55.0] — Test panels/table.js + panels/if.js (render qua registry)
================================================================================

TEST · `tests/panels.table.test.mjs` (4) + `tests/panels.if.test.mjs` (5): test hàm
  private qua entry render — table (subtab workbook/rỗng/read/write/advanced) · if
  (actions bar + đếm nhánh · default "+ else" · 0 nhánh · null). 934 → 943 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 943/943.

================================================================================
END OF CHANGELOG
================================================================================
