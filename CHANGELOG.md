================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.39.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.41.0] — Tách god-file #3: click/input của VM + helper dùng chung
================================================================================

REFACTOR · `src/core/vm/vm.js` **3.307 → 2.864 dòng**
  · Tách helper module-level `sleep`/`normalizeModifiers` + 6 shape normalizer
    (`ensureClick*`/`ensureInput*`) ra `src/core/vm/vm.helpers.js` (dùng chung).
  · Tách cụm **click + input** (mode-aware) ra `vm.web.js` (`VMWeb`) cùng với
    cụm web-action đã có. `vm.js` giữ dispatcher; `this` y như cũ.
  · Không đổi hành vi: 873/873 test xanh · 0 vòng import · check-types 0.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 873/873 test.

================================================================================
[3.40.0] — Tách god-file #2: cụm web-action của VM → vm.web.js
================================================================================

REFACTOR · `src/core/vm/vm.js` **3.969 → 3.307 dòng**: tách cụm web-action
  (navigate/select/check/hover/scroll/upload/screenshot) ra `vm.web.js`
  (`class VMWeb`); `vm.js` dùng `VM extends VMWeb` → `this` y như cũ, dispatcher
  không đổi. Thêm `super()` + khai `adapters`/`logger` trên VMWeb.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
[3.39.0] — Tách god-file #1: DỮ LIỆU schema ra schema.constants.js
================================================================================

REFACTOR · `src/core/ir/schema.js` **3.671 → 3.178 dòng**: tách DỮ LIỆU THUẦN
  (69 khai báo `VALID_*` + `STEP_TYPES` + `IDENTIFIER_RE`/caps) ra
  `schema.constants.js`; `schema.js` import + **re-export** đúng API cũ →
  **backward-compatible 100%**.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
END OF CHANGELOG
================================================================================
