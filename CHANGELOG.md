================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.46.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.47.1] — Rà soát: phát hiện 2 bản `decompile` trùng & drift (ghi TECH_DEBT)
================================================================================

REVIEW · Không đổi code (tránh thay shape/golden).
  · Phát hiện `decompileStep`/`decompileScenario` tồn tại ở **cả**
    `src/ui/designer.core.js` (app dùng — `designer.js` import từ đây) và
    `src/ui/blockDefs.compile.js` (re-export qua `blockDefs.js`, **chỉ tests dùng**).
  · **Drift xác nhận**: bản `designer.core` thêm `containers: {}` cho block lá,
    bản `blockDefs.compile` không ⇒ golden fixtures encode shape không `containers`
    → golden test **không phủ** đường decompile thật của app.
  · Ghi vào `docs/TECH_DEBT.md` §4c kèm 2 phương án xử lý (chọn 1 bản canonical +
    repoint test, hoặc thêm parity test). Cần chủ code quyết định (đổi shape ảnh
    hưởng golden + UI).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
[3.47.0] — Tách god-file #9: analyzeVariables của designer.core.js
================================================================================

REFACTOR · `src/ui/designer.core.js` **1.845 → 1.463 dòng**: tách
  **`analyzeVariables` + `inferVarType`** → `src/ui/designer.analyze.js`;
  `designer.core` re-export giữ nguyên API. Gỡ `countSheets` khỏi import core.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
[3.46.0] — Tách god-file #8: hoàn tất schema.js (input/click/set/math)
================================================================================

REFACTOR · `src/core/ir/schema.js` **930 → 361 dòng** (facade mỏng): tách nốt nhóm
  validators **INPUT/CLICK/SET/MATH** → `schema.validate.data.js`.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
END OF CHANGELOG
================================================================================
