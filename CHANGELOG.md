================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.43.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.45.0] — Tách god-file #7: validators dialog + extract/if/wait của schema.js
================================================================================

REFACTOR · `src/core/ir/schema.js` **1.624 → 930 dòng**
  · Tách nhóm validators **DIALOG** (notify/alert/confirm/prompt/custom, 11 hàm)
    → `schema.validate.dialog.js`; nhóm **EXTRACT/IF/WAIT/legacy** (11 hàm) →
    `schema.validate.misc.js`. Các hàm entry export, `validateScenario` import lại.
  · `validateExtractTransform` được SET (`schema.js`) dùng chung → export từ misc
    và import lại. Gỡ import thừa `MAX_DIALOG_*` khỏi `schema.js`.
  · Không đổi hành vi: 873/873 test xanh · 0 vòng import · check-types 0.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 873/873 test.

================================================================================
[3.44.0] — Tách god-file #6: validators control/exception của schema.js
================================================================================

REFACTOR · `src/core/ir/schema.js` **2.343 → 1.624 dòng**: tách nhóm validators
  **CONTROL + EXCEPTION** (forEach/while/break/continue/call/return/throw/try/retry,
  43 hàm) → `schema.validate.control.js`.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
[3.43.0] — Tách god-file #5: validators "9 action cuối" của schema.js
================================================================================

REFACTOR · `src/core/ir/schema.js` **3.178 → 2.343 dòng**: tách nhóm validators
  **"9 action cuối"** (navigate/select/check/hover/scroll/upload/screenshot/sleep/
  log, 55 hàm) → `schema.validate.actions.js`; 2 validator dùng chung →
  `schema.validate.shared.js` (tránh import vòng).
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
END OF CHANGELOG
================================================================================
