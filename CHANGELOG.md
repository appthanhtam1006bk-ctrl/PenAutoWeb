================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.49.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.50.0] — Test BlockTree + selection của designer.core.js
================================================================================

TEST · `tests/designer.blocktree.test.mjs` (16 test)
  · `makeBlock`/`reId` (đệ quy containers) · `findPath`/`findBlock`/
    `removeBlock`/`insertAfter` (đệ quy + fallback push) · `moveUp`/`moveDown` ·
    `indentBlock`/`outdentBlock` · `flatten` (leaf/collapsed/end-row) ·
    selection (`setSingleSelection`/`toggleSelection`/`rangeSelection`/
    `clearSelection`/`getSelectedInOrder`).
  · Ghi nhận hành vi: `flatten` KHÔNG sinh row `end` cho block lá.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **883 → 899 test**.

================================================================================
[3.49.0] — Hợp nhất 2 bản decompile (xoá trùng) — đóng §4c
================================================================================

REFACTOR · `src/ui/blockDefs.compile.js` **1.106 → 152 dòng**: xoá nhánh
  decompile **trùng** (29 hàm — trước chỉ tests dùng; prod dùng
  `designer.core.decompile*`). Repoint `golden.test`/`blockDefs.compile.test` sang
  `designer.core`; **regenerate golden fixtures** theo shape app. Prod không đổi.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 883/883.

================================================================================
[3.48.0] — Test đường decompile THẬT của app + analyzeVariables (đóng §4c)
================================================================================

TEST · `tests/designer.decompile.test.mjs` (10 test): khoá shape
  `designer.core.decompileStep`/`decompileScenario` (đường APP) +
  `analyzeVariables`/`inferVarType`. 873 → 883 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 883/883.

================================================================================
END OF CHANGELOG
================================================================================
