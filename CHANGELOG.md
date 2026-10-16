================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.32.2) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.34.1] — Hạ baseline typecheck 800 → 624 + sửa latent (STORAGE_BATCH_MS)
================================================================================

TYPE/JSDOC · giảm lỗi type 800 → 624 (−22%)
  · `{object}`/`{Object}` → `Object<string, any>` cho opts/opt (38 token, 16
    file) — trước đây `opts.x` báo "không tồn tại trên type object".
  · Ambient `src/paw-globals.d.ts`: bổ sung `window.__PenAutoWeb`, `__PAW_*`,
    index signature string+symbol → hết lỗi `window.*` (content script).
  · Interface base (`IWeb/INet/IStorage/IData`) thêm `@returns {Promise<any>}`
    cho method `throw …chưa cài` → sửa hết TS2416 (impl trả boolean/object).
  · Sửa TS1127 (dấu `—` U+2014 trên dòng `@param`) + JSDoc scheduler.
  · Baseline ratchet cập nhật: `tools/typecheck-baseline.json` = 624.

FIX latent · `LIMITS.STORAGE_BATCH_MS` bị THIẾU
  · `ChromeStorage` đọc `LIMITS.STORAGE_BATCH_MS` nhưng constants không có →
    `batchMs = undefined` ⇒ `setTimeout(..., undefined)` = flush ngay (mất
    debounce 200ms). Đã thêm hằng `STORAGE_BATCH_MS: 200` + test hồi quy.

REFACTOR · `sheet.io.js` — `walk()` trả `void` nhưng dùng như boolean (TS1345);
  nay trả `true/false` (đúng ngữ nghĩa + sớm dừng).

XÁC MINH: check-all PASS · smoke-ui PASS · check-types OK (624 = baseline) ·
eslint 0 error · 787/787 test.

================================================================================
[3.34.0] — Smoke Chrome thật mở rộng (debugger/offscreen/webRequest/SW) + WAR = 0
================================================================================

FEATURE · `smoke-chrome.mjs` phủ thêm: chrome.debugger · offscreen · webRequest
  · alarms/keep-alive · SW restart. WAR: 1 → 0 (rỗng).
XÁC MINH: check-all PASS · eslint 0 error · 786/786 · smoke:chrome PASS.

================================================================================
[3.33.0] — Trim web_accessible_resources + smoke trên Chrome THẬT
================================================================================

FEATURE · WAR 83 → 1 (xác nhận Chromium thật) + tool `smoke-chrome.mjs`.
XÁC MINH: check-all PASS · eslint 0 error · 786/786 · smoke:chrome PASS.

================================================================================
END OF CHANGELOG
================================================================================
