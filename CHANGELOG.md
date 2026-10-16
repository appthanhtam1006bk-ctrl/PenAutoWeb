================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.50.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.51.0] — Test analyzeVariables (mọi nhánh khai báo) + phát hiện `shadowed` rỗng
================================================================================

TEST · `tests/designer.analyze.test.mjs` (16 test)
  · Phủ mọi nhánh khai báo biến: `set` (value/multi/global) · `math`
    (compare→boolean) · `extract` (multi→array) · `table` (+readBindings) ·
    `screenshot` (viewport/sequence) · `dialog` (confirm/custom+asAction) ·
    `forEach` (as/$index/indexAs) · `call` (output) · `try` (retryCatch) ·
    `wait/any` (as/asLabel) · `meta.inputs` · collectVarRefs (`{{ x.y }}`) ·
    `orphans` · `inferVarType`.
REVIEW · Phát hiện **`shadowed` luôn rỗng**: `declared` là Map theo tên nên
  global+local cùng tên bị ghi đè → nhánh phát hiện shadow không hoạt động.
  Ghi `TECH_DEBT §4d` (cần chủ code quyết: phát hiện thật hay bỏ nhánh).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **899 → 915 test**.

================================================================================
[3.50.0] — Test BlockTree + selection của designer.core.js
================================================================================

TEST · `tests/designer.blocktree.test.mjs` (16 test): `makeBlock`/`reId` ·
  `findPath`/`findBlock`/`removeBlock`/`insertAfter` · `moveUp`/`moveDown` ·
  `indentBlock`/`outdentBlock` · `flatten` · selection. 883 → 899 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 899/899.

================================================================================
[3.49.0] — Hợp nhất 2 bản decompile (xoá trùng) — đóng §4c
================================================================================

REFACTOR · `src/ui/blockDefs.compile.js` **1.106 → 152 dòng**: xoá nhánh
  decompile **trùng** (29 hàm — trước chỉ tests dùng). Repoint `golden.test`/
  `blockDefs.compile.test` sang `designer.core`; regenerate golden fixtures.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 883/883.

================================================================================
END OF CHANGELOG
================================================================================
