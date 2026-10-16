================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.52.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.53.0] — Test panels/_formPanel.js (makeFormPanel factory)
================================================================================

TEST · `tests/panels.formpanel.test.mjs` (5 test)
  · `makeFormPanel`: type không hợp lệ → ném · trả `{ render, bind }` ·
    `render` uỷ thác `renderSimpleForm` · `bind` bind được khi có `#pdFields`
    (DOM stub) · `bind` không ném khi thiếu `#pdFields`.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **923 → 928 test**.

================================================================================
[3.52.0] — Test panels/_formFields.js (renderSimpleForm)
================================================================================

TEST · `tests/panels.formfields.test.mjs` (8 test): `renderSimpleForm` (rỗng/type
  lạ/advanced fields/escape `< > &`/checkbox checked/divider) +
  `bindSimpleFormEvents` (không ném trên DOM stub). 915 → 923 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 923/923.

================================================================================
[3.51.0] — Test analyzeVariables (mọi nhánh) + phát hiện `shadowed` rỗng
================================================================================

TEST · `tests/designer.analyze.test.mjs` (16 test): phủ mọi nhánh khai báo biến
  + collectVarRefs/orphans/inferVarType. REVIEW: `shadowed` luôn rỗng
  (declared Map ghi đè cùng tên) → `TECH_DEBT §4d`. 899 → 915 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 915/915.

================================================================================
END OF CHANGELOG
================================================================================
