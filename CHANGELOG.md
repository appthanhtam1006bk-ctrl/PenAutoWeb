================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.35.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.37.0] — Test lõi VM: web-action steps (mock adapter) — vm.js 54% → 75%
================================================================================

TEST · `tests/vm.web.test.mjs` (53 test) chạy MỌI web-action step qua VM với
  `adapters.web` MOCK → kiểm tra contract VM → adapter:
  · navigate (simple/relative/history + flat cũ), click (simple/conditional/
    sequence + pre-check enabled/disabled), input (text/sequence/mixed),
    select (value/label/optionIndex/multi), check (simple/group), hover,
    scroll (element/page/infinite), upload (file/multi/base64),
    screenshot (viewport/element/region/sequence + gán biến `as`),
    extract (legacy + bindings + transforms + required), wait (element/nav/
    net/any + as/asLabel), dialog, log, sleep.
  · Lớp `runStepWithAdvanced`: `_condition`, `_retry`, `_timeout`,
    `_continueOnError`, phát `step.error`, `abort`.
COVERAGE · `vm.js` **53.72% → 74.78%** lines (branches 81.5%); tổng 793 → 846
  test. Ghi chú: `_condition` và điều kiện dùng cú pháp biểu thức `{{ … }}`
  (evaluate chỉ eval khi có `{{`); step `sequence` luôn kèm sub-object anh em
  (từ `*_DEFAULTS`) nên `_is*NestedStep` nhận diện đúng.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 846/846 test.

================================================================================
[3.36.0] — Lint về 0 warning + khoá gate `--max-warnings 0`
================================================================================

LINT · 187 warning → **0** (gate nay chặn cả warning)
  · `unused-imports/no-unused-vars` KHÔNG soi THAM SỐ (`args: 'none'`); vẫn soi
    BIẾN/HÀM. `lint`/`verify`/CI chạy `eslint . --max-warnings 0`.
FIX dead-code & rủi ro do ESLint phát hiện
  · Xoá `isContentEditable` (dead) · `evaluator` fallthrough `"un"→"bin"` (nay
    chặn tường minh) · dọn 26 dead-store, 5 escape thừa, 14 biến/hàm không dùng.
XÁC MINH: check-all PASS · eslint 0 (0 warning) · check-types OK (0) · 793/793.

================================================================================
[3.35.0] — Typecheck về 0 (800 → 0) + sửa 3 bug thật tìm được nhờ JSDoc
================================================================================

TYPE · hạ baseline ratchet 800 → **0**: `$()` → `any` (30 file) · ambient
  `src/paw-globals.d.ts` mở rộng · JSDoc/cast chính xác.
FIX bug thật
  · `getBorder(sheet, addr)` vs caller `(s, r, c)` → info pane/dialog/mini-toolbar
    luôn "không có viền" — nay nhận cả hai. +test.
  · `FERR.CYCLE` không tồn tại (đúng: `CIRCULAR`) → vòng lặp trả undefined;
    bảng help key sai → luôn fallback. Nay dựng key từ `FERR.*`.
  · `panels.toggleLiveMode` chưa export → TypeError khi mở tab Biến lúc Live mode.
XÁC MINH: check-all PASS · check-types OK (0) · eslint 0 error · 793/793.

================================================================================
END OF CHANGELOG
================================================================================
