================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.53.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.54.0] — Test panels/extract.js (render qua registry)
================================================================================

TEST · `tests/panels.extract.test.mjs` (6 test)
  · Test hàm **private** qua entry render của panel (đăng ký `registerPanel`):
    empty state · binding text (card + selector + `{{as}}`) · summary `attr` +
    transforms · binding disabled + đếm enabled · b thiếu params/null → `""`.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **928 → 934 test**.

================================================================================
[3.53.0] — Test panels/_formPanel.js (makeFormPanel factory)
================================================================================

TEST · `tests/panels.formpanel.test.mjs` (5 test): `makeFormPanel` (type không hợp
  lệ → ném · trả `{render,bind}` · `render` uỷ thác `renderSimpleForm` · `bind`
  có/không `#pdFields`). 923 → 928 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 928/928.

================================================================================
[3.52.0] — Test panels/_formFields.js (renderSimpleForm)
================================================================================

TEST · `tests/panels.formfields.test.mjs` (8 test): `renderSimpleForm` (rỗng/type
  lạ/advanced fields/escape `< > &`/checkbox checked/divider) +
  `bindSimpleFormEvents` (không ném trên DOM stub). 915 → 923 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 923/923.

================================================================================
END OF CHANGELOG
================================================================================
