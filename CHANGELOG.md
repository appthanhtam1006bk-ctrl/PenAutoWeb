================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.47.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.48.0] — Test đường decompile THẬT của app + analyzeVariables (đóng §4c)
================================================================================

TEST · `tests/designer.decompile.test.mjs` (10 test)
  · Khoá shape **`designer.core.decompileStep`/`decompileScenario`** (đường APP
    dùng — golden cũ chỉ phủ bản `blockDefs.compile`, xem TECH_DEBT §4c):
    click → `params` + `containers:{}`; forEach → `containers.do` array; type lạ →
    ném lỗi; `decompileScenario` nạp `state.meta` + `state.blocks`.
  · `analyzeVariables`: forEach khai báo `as` + `$index`; log dùng `{{ x }}` →
    `usedSet`; `inferVarType` (runtime > info > `$index` > any).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **873 → 883 test**.

================================================================================
[3.47.1] — Rà soát: phát hiện 2 bản `decompile` trùng & drift (ghi TECH_DEBT)
================================================================================

REVIEW · Không đổi code: `decompileStep`/`decompileScenario` tồn tại ở cả
  `designer.core.js` (app dùng) và `blockDefs.compile.js` (chỉ tests dùng).
  **Drift**: bản core thêm `containers:{}` cho block lá, bản blockDefs không →
  golden fixtures encode shape không `containers` → golden không phủ đường app.
  Ghi `docs/TECH_DEBT.md` §4c (2 phương án). Cần chủ code quyết canonical.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
[3.47.0] — Tách god-file #9: analyzeVariables của designer.core.js
================================================================================

REFACTOR · `src/ui/designer.core.js` **1.845 → 1.463 dòng**: tách
  **`analyzeVariables` + `inferVarType`** → `src/ui/designer.analyze.js`;
  `designer.core` re-export giữ nguyên API. Gỡ `countSheets` khỏi import core.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
END OF CHANGELOG
================================================================================
