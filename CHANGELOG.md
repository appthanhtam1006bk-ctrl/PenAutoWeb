================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.34.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.36.0] — Lint về 0 warning + khoá gate `--max-warnings 0`
================================================================================

LINT · 187 warning → **0** (gate nay chặn cả warning)
  · Cấu hình `unused-imports/no-unused-vars` KHÔNG soi THAM SỐ (`args: 'none'`)
    — nhiều chữ ký đồng nhất (interface stub `IWeb/IData/…`, handler `(scope, ev)`);
    vẫn soi BIẾN/HÀM (nơi dead code thật).
  · `npm run lint` / `verify` / CI: `eslint . --max-warnings 0`.

FIX dead-code & rủi ro do ESLint phát hiện
  · Xoá `isContentEditable` (content/actions.js) — định nghĩa nhưng không dùng.
  · `evaluator`: case `"un"` thiếu nhánh → **fallthrough** vào `"bin"`; nay chặn
    tường minh (ném lỗi toán tử một ngôi lạ) thay vì rơi xuống sai nhánh.
  · Dọn 26 dead-store (`let x = <init>` bị ghi đè vô ích), 5 escape thừa trong
    regex, 1 `no-control-regex` (disable có chủ thích), 14 biến/hàm không dùng.
  · `sheet.interaction` Flash Fill: bỏ `exEnd` gán trong vòng lặp (không đọc lại).

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (warning=0) · check-types OK
(0) · 793/793 test.

================================================================================
[3.35.0] — Typecheck về 0 (800 → 0) + sửa 3 bug thật tìm được nhờ JSDoc
================================================================================

TYPE · hạ baseline ratchet 800 → **0** (không còn lỗi JSDoc)
  · Helper `$()` → `any` (30 định nghĩa, 30 file) — gỡ ~414 lỗi `.value`
    `.dataset` `.checked` trên element không đồng nhất.
  · Ambient `src/paw-globals.d.ts` mở rộng: DOM element động, `window.*`,
    `Error.code`, `Event.key`, `Node/Document`…
  · Hàng loạt JSDoc/cast chính xác. Baseline = 0.

FIX bug thật (phát hiện qua type-check)
  · `getBorder(sheet, addr)` nhưng 4 caller truyền `(s, r, c)` → tra khoá sai
    → info pane / dialog / mini-toolbar luôn "không có viền". Nay nhận cả hai.
    +test `tests/table.border.test.mjs`.
  · `FERR.CYCLE` **không tồn tại** (đúng: `FERR.CIRCULAR`) → vòng lặp trả
    `undefined`; bảng help key sai → luôn fallback. Nay dựng key từ `FERR.*`.
  · `panels.toggleLiveMode` **chưa export** → `designer.js` gọi undefined
    (TypeError khi mở tab Biến lúc bật Live mode). Đã export.

XÁC MINH: check-all PASS · smoke-ui PASS · check-types OK (0) · eslint 0 error ·
793/793 test.

================================================================================
[3.34.1] — Hạ baseline typecheck 800 → 624 + sửa latent (STORAGE_BATCH_MS)
================================================================================

TYPE/JSDOC · giảm lỗi type 800 → 624 (−22%).
FIX latent · `LIMITS.STORAGE_BATCH_MS` bị THIẾU → `ChromeStorage.batchMs`
  = undefined ⇒ flush ngay (mất debounce 200ms). Thêm hằng + test hồi quy.
REFACTOR · `sheet.io.js` `walk()` trả `void` nhưng dùng như boolean (TS1345) →
  nay trả `true/false`.
XÁC MINH: check-all PASS · smoke-ui PASS · check-types OK (624) · eslint 0 error ·
787/787 test.

================================================================================
END OF CHANGELOG
================================================================================
