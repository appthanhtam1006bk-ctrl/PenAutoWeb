================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.36.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.38.0] — Test đường tương thích ngược (flat/legacy) + set/math modes
================================================================================

TEST · `tests/vm.flat.test.mjs` (27 test) phủ các step dạng **FLAT/legacy** (đường
  wrap `_wrapFlat*` + nhận diện nested) và các mode `set`/`math`:
  · flat click (simple/conditional/sequence-array), select, check (suy `action`
    từ `value`), hover, scroll (selector/to/smooth), upload, screenshot
    (fullPage→fullpage, selector→element), sleep (ms).
  · `set`: không-mode · value(number) · expression · from(json_path/object_keys)
    · multi · lỗi thiếu var / kind sai.
  · `math`: không-mode cộng dồn · basic · function(max) · compare(>) · expression
    · output=new · lỗi fn không hỗ trợ.
COVERAGE · `vm.js` **74.78% → 79.16%** lines (branches 84.1%, funcs 53.4%);
  tổng 846 → 873 test.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 873/873 test.

================================================================================
[3.37.0] — Test lõi VM: web-action steps (mock adapter) — vm.js 54% → 75%
================================================================================

TEST · `tests/vm.web.test.mjs` (53 test) chạy MỌI web-action step qua VM với
  `adapters.web` MOCK → kiểm tra contract VM → adapter (navigate/click/input/
  select/check/hover/scroll/upload/screenshot/extract/wait/dialog/log/sleep)
  + lớp `runStepWithAdvanced` (`_condition`/`_retry`/`_timeout`/
  `_continueOnError`/`step.error`/`abort`).
COVERAGE · `vm.js` 53.72% → 74.78% lines; tổng 793 → 846 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 846/846.

================================================================================
[3.36.0] — Lint về 0 warning + khoá gate `--max-warnings 0`
================================================================================

LINT · 187 warning → **0** (gate chặn cả warning)
  · `unused-imports/no-unused-vars` KHÔNG soi THAM SỐ (`args: 'none'`); vẫn soi
    BIẾN/HÀM. `lint`/`verify`/CI chạy `eslint . --max-warnings 0`.
FIX dead-code & rủi ro do ESLint phát hiện
  · Xoá `isContentEditable` (dead) · `evaluator` fallthrough `"un"→"bin"` (nay
    chặn tường minh) · dọn 26 dead-store, 5 escape thừa, 14 biến/hàm không dùng.
XÁC MINH: check-all PASS · eslint 0 (0 warning) · check-types OK (0) · 793/793.

================================================================================
END OF CHANGELOG
================================================================================
