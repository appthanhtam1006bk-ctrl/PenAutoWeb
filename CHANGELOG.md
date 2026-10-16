================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.40.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.42.0] — Tách god-file #4: wait/extract/sleep/log/dialog của VM
================================================================================

REFACTOR · `src/core/vm/vm.js` **2.864 → 2.238 dòng**
  · Tách cụm **wait** (1883–1999) và **extract/sleep/log/dialog** (2038–2502) ra
    `vm.web.js` (`VMWeb`). `_runIfStep` (control) giữ nguyên trong `vm.js`.
  · Chuyển helper dùng chung sang `vm.helpers.js`: `ensureWrapped`,
    `VALID_LOG_LEVELS`, `VALID_DIALOG_MODES`, `DIALOG_MODE_DEFAULTS`,
    `DIALOG_BUTTON_KINDS_VALID`, `DIALOG_NOTIFY_KINDS_VALID`. `vm.web.js` import
    thêm `evaluate` (sleep/until) + `applyTransforms` (extract).
  · `this.ctx` là **method** của `VM` (không có trên `VMWeb`) → cast `this` tại
    chỗ dùng (tránh khai field làm shadow method).
  · Không đổi hành vi: 873/873 test xanh · 0 vòng import · check-types 0.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 873/873 test.

================================================================================
[3.41.0] — Tách god-file #3: click/input của VM + helper dùng chung
================================================================================

REFACTOR · `src/core/vm/vm.js` **3.307 → 2.864 dòng**: tách helper
  `sleep`/`normalizeModifiers` + 6 shape normalizer ra `vm.helpers.js`; tách cụm
  **click + input** ra `vm.web.js`. Dispatcher giữ nguyên, không đổi hành vi.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
[3.40.0] — Tách god-file #2: cụm web-action của VM → vm.web.js
================================================================================

REFACTOR · `src/core/vm/vm.js` **3.969 → 3.307 dòng**: tách cụm web-action
  (navigate/select/check/hover/scroll/upload/screenshot) ra `vm.web.js`
  (`class VMWeb`); `vm.js` dùng `VM extends VMWeb`. Thêm `super()` + khai
  `adapters`/`logger` trên VMWeb.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
END OF CHANGELOG
================================================================================
