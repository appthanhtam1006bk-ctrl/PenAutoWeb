================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.37.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.39.0] — Tách god-file #1: DỮ LIỆU schema ra schema.constants.js
================================================================================

REFACTOR · `src/core/ir/schema.js` **3.671 → 3.178 dòng**
  · Tách DỮ LIỆU THUẦN (69 khai báo: các `VALID_*` Set + `STEP_TYPES` +
    `IDENTIFIER_RE`/caps) ra module mới `src/core/ir/schema.constants.js` (575
    dòng). `schema.js` import lại + **re-export** đúng danh sách cũ → **API
    không đổi, backward-compatible 100%**; `validateScenario`/validators giữ
    nguyên trong `schema.js`.
  · Không đổi hành vi: 873/873 test xanh · 0 vòng import · check-types 0.
  · Đây là bước **#3 đầu tiên & an toàn nhất** (chỉ dữ liệu, không logic).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 873/873 test.

================================================================================
[3.38.0] — Test đường tương thích ngược (flat/legacy) + set/math modes
================================================================================

TEST · `tests/vm.flat.test.mjs` (27 test): step FLAT/legacy (đường `_wrapFlat*`)
  + mode `set` (value/expression/from/multi) & `math` (basic/function/compare/
  expression, output=new). COVERAGE `vm.js` 74.78% → 79.16% lines; 846 → 873 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
[3.37.0] — Test lõi VM: web-action steps (mock adapter) — vm.js 54% → 75%
================================================================================

TEST · `tests/vm.web.test.mjs` (53 test) chạy MỌI web-action step qua VM với
  `adapters.web` MOCK → kiểm tra contract VM → adapter + `runStepWithAdvanced`
  (`_condition`/`_retry`/`_timeout`/`_continueOnError`/`step.error`/`abort`).
COVERAGE · `vm.js` 53.72% → 74.78% lines; 793 → 846 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 846/846.

================================================================================
END OF CHANGELOG
================================================================================
