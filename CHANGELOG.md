================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.51.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.52.0] — Test panels/_formFields.js (renderSimpleForm)
================================================================================

TEST · `tests/panels.formfields.test.mjs` (8 test)
  · `renderSimpleForm`: b/type rỗng → "" · type lạ → cảnh báo · render
    advanced fields (number/checkbox/text) · **escape** `< > &` trong value ·
    checkbox `checked` theo giá trị · divider "Tùy chọn nâng cao" khi có
    action fields.
  · `bindSimpleFormEvents`: không ném với root/ctx rỗng + trên DOM stub.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **915 → 923 test**.

================================================================================
[3.51.0] — Test analyzeVariables (mọi nhánh) + phát hiện `shadowed` rỗng
================================================================================

TEST · `tests/designer.analyze.test.mjs` (16 test): phủ mọi nhánh khai báo biến
  (set/multi/global · math · extract · table · screenshot · dialog · forEach ·
  call · try · wait/any · meta.inputs) + collectVarRefs/orphans/inferVarType.
REVIEW · Phát hiện `shadowed` **luôn rỗng** (declared Map ghi đè cùng tên) →
  `TECH_DEBT §4d`. 899 → 915 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 915/915.

================================================================================
[3.50.0] — Test BlockTree + selection của designer.core.js
================================================================================

TEST · `tests/designer.blocktree.test.mjs` (16 test): `makeBlock`/`reId` ·
  `findPath`/`findBlock`/`removeBlock`/`insertAfter` · `moveUp`/`moveDown` ·
  `indentBlock`/`outdentBlock` · `flatten` · selection. 883 → 899 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 899/899.

================================================================================
END OF CHANGELOG
================================================================================
