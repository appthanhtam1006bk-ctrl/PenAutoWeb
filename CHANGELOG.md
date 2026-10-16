================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.33.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.35.0] — Typecheck về 0 (800 → 0) + sửa 3 bug thật tìm được nhờ JSDoc
================================================================================

TYPE · hạ baseline ratchet 800 → **0** (không còn lỗi JSDoc)
  · Helper `$()` → `any` (30 định nghĩa, 30 file) — gỡ ~414 lỗi `.value`
    `.dataset` `.checked` trên element không đồng nhất.
  · Ambient `src/paw-globals.d.ts` mở rộng: DOM element động, `window.*`,
    `Error.code`, `Event.key`, `Node/Document`…
  · Hàng loạt JSDoc/cast chính xác: `{object}`→`Object<string, any>`,
    destructured opts, `Set<string>`, `import(...).IStorage`, Promise resolve.
  · `tools/typecheck-baseline.json` = 0 — mọi lỗi type mới sẽ chặn gate.

FIX bug thật (phát hiện qua type-check)
  · `getBorder(sheet, addr)` nhưng 4 caller truyền `(s, r, c)` → tra khoá sai
    (`String(r)`) → info pane / borders dialog / mini-toolbar **luôn thấy
    "không có viền"**. Nay `getBorder` nhận cả `(sheet, addr)` lẫn
    `(sheet, row, col)`. +test `tests/table.border.test.mjs`.
  · `FERR.CYCLE` **không tồn tại** (hằng đúng là `FERR.CIRCULAR`) → tham chiếu
    vòng tròn trả `undefined` thay vì `#CIRCULAR!` (`lookup.js`, `sheet.core.js`);
    bảng help lỗi dùng key sai (`"#DIV/0!!"`…) → luôn fallback. Nay dùng
    `FERR.*` để dựng key (chống lệch). +test hồi quy.
  · `panels.toggleLiveMode` **không được export** → `designer.js` gọi undefined
    (TypeError khi mở tab "Biến" lúc bật Live mode). Đã export. +test facade.

XÁC MINH: check-all PASS · smoke-ui PASS · check-types OK (0) · eslint 0 error ·
793/793 test.

================================================================================
[3.34.1] — Hạ baseline typecheck 800 → 624 + sửa latent (STORAGE_BATCH_MS)
================================================================================

TYPE/JSDOC · giảm lỗi type 800 → 624 (−22%)
  · `{object}`/`{Object}` → `Object<string, any>` cho opts/opt (38 token, 16 file).
  · Ambient `src/paw-globals.d.ts`: `window.__PenAutoWeb`, `__PAW_*`, index
    string+symbol → hết lỗi `window.*`.
  · Interface base (`IWeb/INet/IStorage/IData`) thêm `@returns {Promise<any>}`
    → sửa hết TS2416. Sửa TS1127 (dấu `—` trên dòng `@param`) + JSDoc scheduler.

FIX latent · `LIMITS.STORAGE_BATCH_MS` bị THIẾU → `ChromeStorage.batchMs`
  = undefined ⇒ flush ngay (mất debounce 200ms). Thêm hằng + test hồi quy.
REFACTOR · `sheet.io.js` `walk()` trả `void` nhưng dùng như boolean (TS1345) →
  nay trả `true/false`.
XÁC MINH: check-all PASS · smoke-ui PASS · check-types OK (624) · eslint 0 error ·
787/787 test.

================================================================================
[3.34.0] — Smoke Chrome thật mở rộng (debugger/offscreen/webRequest/SW) + WAR = 0
================================================================================

FEATURE · `smoke-chrome.mjs` phủ thêm: chrome.debugger · offscreen · webRequest
  · alarms/keep-alive · SW restart. WAR: 1 → **0 (rỗng)**.
XÁC MINH: check-all PASS (check-war OK 0) · eslint 0 error · 786/786 ·
smoke:chrome PASS.

================================================================================
END OF CHANGELOG
================================================================================
