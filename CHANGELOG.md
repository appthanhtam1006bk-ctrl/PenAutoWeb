================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.45.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.47.0] — Tách god-file #9: analyzeVariables của designer.core.js
================================================================================

REFACTOR · `src/ui/designer.core.js` **1.845 → 1.463 dòng**
  · Tách **`analyzeVariables` + `inferVarType`** (phân tích biến, pure, ~385 dòng)
    ra `src/ui/designer.analyze.js`; `designer.core` **re-export** để giữ nguyên
    API (vars/config panels vẫn import từ `designer.core`).
  · Gỡ `countSheets` khỏi import `designer.core` (chỉ analyze dùng).
  · Không đổi hành vi: 873/873 test xanh · 0 vòng import · check-types 0.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 873/873 test.

================================================================================
[3.46.0] — Tách god-file #8: hoàn tất schema.js (input/click/set/math)
================================================================================

REFACTOR · `src/core/ir/schema.js` **930 → 361 dòng** (facade mỏng): tách nốt nhóm
  validators **INPUT/CLICK/SET/MATH** → `schema.validate.data.js`. `schema.js` còn
  imports + `makeScenario` + `validateScenario` + `listStepTypes` + re-export.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
[3.45.0] — Tách god-file #7: validators dialog + extract/if/wait của schema.js
================================================================================

REFACTOR · `src/core/ir/schema.js` **1.624 → 930 dòng**: tách nhóm validators
  **DIALOG** (11 hàm) → `schema.validate.dialog.js`; **EXTRACT/IF/WAIT/legacy**
  (11 hàm) → `schema.validate.misc.js`.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
END OF CHANGELOG
================================================================================
