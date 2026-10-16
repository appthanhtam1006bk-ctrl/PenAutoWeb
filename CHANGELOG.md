================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.48.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.49.0] — Hợp nhất 2 bản decompile (xoá trùng ở blockDefs.compile) — đóng §4c
================================================================================

REFACTOR · `src/ui/blockDefs.compile.js` **1.106 → 152 dòng** (−954)
  · **Xoá toàn bộ nhánh decompile trùng** (29 hàm: `decompileStep`/`decompileScenario`
    + `decompile*Nested` + migrate/set-legacy) — trước chỉ **tests** dùng, prod
    dùng `designer.core.decompile*`. Xác định bằng **call-graph** (không reachable
    từ `createBlock`/`compileBlock`/`compileScenario`).
  · **Repoint tests** sang `designer.core`: `golden.test.mjs`, `blockDefs.compile.test.mjs`
    import `decompileStep`/`decompileScenario` từ `designer.core` (test scenario
    chuyển sang dạng stateful — đúng semantics canonical).
  · **Regenerate golden fixtures** `expected-decompile.json` + `expected-legacy.json`
    theo output `designer.core` (shape có `containers:{}`) — giờ golden **phủ đúng**
    đường decompile của app.
  · Lọc import thừa (eslint --fix) + dọn comment mồ côi.
  · **Prod không đổi hành vi** (app vẫn dùng `designer.core.decompile*`).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 883/883 test.

================================================================================
[3.48.0] — Test đường decompile THẬT của app + analyzeVariables (đóng §4c)
================================================================================

TEST · `tests/designer.decompile.test.mjs` (10 test): khoá shape
  **`designer.core.decompileStep`/`decompileScenario`** (đường APP) +
  `analyzeVariables`/`inferVarType`. 873 → 883 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 883/883.

================================================================================
[3.47.1] — Rà soát: phát hiện 2 bản `decompile` trùng & drift (ghi TECH_DEBT)
================================================================================

REVIEW · Không đổi code: `decompileStep`/`decompileScenario` trùng ở
  `designer.core.js` (app) và `blockDefs.compile.js` (chỉ tests). Drift: bản core
  thêm `containers:{}` → golden không phủ đường app. Ghi `TECH_DEBT §4c`.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
END OF CHANGELOG
================================================================================
