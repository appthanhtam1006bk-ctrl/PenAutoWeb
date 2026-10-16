================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.41.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.43.0] — Tách god-file #5: validators "9 action cuối" của schema.js
================================================================================

REFACTOR · `src/core/ir/schema.js` **3.178 → 2.343 dòng**
  · Tách nhóm validators **"9 action cuối"** (navigate/select/check/hover/scroll/
    upload/screenshot/sleep/log, 55 hàm) ra `schema.validate.actions.js`; 9 hàm
    entry được export, `validateScenario` import lại.
  · 2 validator dùng chung (`validateClickPreCondition`/`validateClickWaitAfter`,
    được cả click & hover dùng) → `schema.validate.shared.js` (tránh import vòng).
  · Import hằng số (`VALID_*`/`IDENTIFIER_RE`) tách riêng cho từng module.
  · Không đổi hành vi: 873/873 test xanh · 0 vòng import · check-types 0.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 873/873 test.

================================================================================
[3.42.0] — Tách god-file #4: wait/extract/sleep/log/dialog của VM
================================================================================

REFACTOR · `src/core/vm/vm.js` **2.864 → 2.238 dòng**: tách cụm **wait** và
  **extract/sleep/log/dialog** ra `vm.web.js`; `_runIfStep` giữ nguyên. Chuyển
  helper dùng chung (`ensureWrapped` + `VALID_LOG_LEVELS`/dialog consts) sang
  `vm.helpers.js`; cast `this.ctx` (method của VM) tại chỗ dùng.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
[3.41.0] — Tách god-file #3: click/input của VM + helper dùng chung
================================================================================

REFACTOR · `src/core/vm/vm.js` **3.307 → 2.864 dòng**: tách helper
  `sleep`/`normalizeModifiers` + shape normalizer ra `vm.helpers.js`; tách cụm
  **click + input** ra `vm.web.js`.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
END OF CHANGELOG
================================================================================
