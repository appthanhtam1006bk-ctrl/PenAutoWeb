================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.44.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.46.0] — Tách god-file #8: hoàn tất schema.js (input/click/set/math)
================================================================================

REFACTOR · `src/core/ir/schema.js` **930 → 361 dòng** (giờ là facade mỏng)
  · Tách nốt nhóm validators **INPUT/CLICK/SET/MATH** (19 hàm) →
    `schema.validate.data.js`. `schema.js` giờ chỉ còn: imports + `makeScenario`
    + `validateScenario` (dispatcher) + `listStepTypes` + re-export API cũ.
  · Module mới dùng lại `schema.validate.shared.js` (click pre/wa) + `misc`
    (`validateExtractTransform`); `schema.js` gỡ import không còn dùng +
    prune `VALID_MODIFIERS`/`IDENTIFIER_RE`.
  · Không đổi hành vi: 873/873 test xanh · 0 vòng import · check-types 0.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 873/873 test.

================================================================================
[3.45.0] — Tách god-file #7: validators dialog + extract/if/wait của schema.js
================================================================================

REFACTOR · `src/core/ir/schema.js` **1.624 → 930 dòng**: tách nhóm validators
  **DIALOG** (11 hàm) → `schema.validate.dialog.js`; **EXTRACT/IF/WAIT/legacy**
  (11 hàm) → `schema.validate.misc.js`. `validateExtractTransform` dùng chung với
  SET → export từ misc.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
[3.44.0] — Tách god-file #6: validators control/exception của schema.js
================================================================================

REFACTOR · `src/core/ir/schema.js` **2.343 → 1.624 dòng**: tách nhóm validators
  **CONTROL + EXCEPTION** (forEach/while/break/continue/call/return/throw/try/retry,
  43 hàm) → `schema.validate.control.js`.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
END OF CHANGELOG
================================================================================
