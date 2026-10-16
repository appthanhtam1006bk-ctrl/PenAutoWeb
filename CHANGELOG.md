================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.30.1) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.30.3] — Dọn dead-code (đã xác minh) + tài liệu nợ kỹ thuật
================================================================================

CLEANUP · xoá 10 leftover chết (đã kiểm tra không dùng, không đổi hành vi)
  · core/vm/vm.js: `deepClone` (dùng clone inline).
  · content/actions.js: `batchIsVisible` (destructure), `isCE` ×2 (tính mà
    không nhánh), `dlgEsc` (dialog dùng textContent → không cần escape).
  · adapters/chrome/CDPWeb.js: `buildScrollIntoViewExpr`, `parseModifiers`
    (legacy helper).
  · ui/designer.log.js: `LOG_RENDER_BATCH_MS` · ui/panels/input.js: `getSeqObj`
    · ui/panels/try.js: `NUMERIC` · ui/panels/if.js: `tipMap`.
  · Warning: 198 → 188. Gate vẫn 0 error.

DOCS · docs/TECH_DEBT.md (mới)
  · Tổng hợp nợ kỹ thuật: god-file · typecheck baseline (~800) · lint backlog
    (139 unused args…) · mục "chưa nối dây" (`bindSettingsSync`,
    `DIALOG_BUTTON_KINDS_VALID`, `hasValidAs`, `KNOWN_CODES`) · vùng chưa test
    (CDP/offscreen/SW) · WAR superset · CSS không scoped.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error (188 warning) ·
348/348 test.
BACKWARD COMPAT: chỉ xoá code không dùng; không đổi hành vi/contract.

================================================================================
[3.30.2] — Dọn 1324 import thừa (autofix) + siết gate import
================================================================================

CLEANUP · import thừa di truyền từ `sheet.js` gốc
  · Thêm `eslint-plugin-unused-imports`; rule `unused-imports/no-unused-imports`
    = **error** (autofixable) thay core `no-unused-vars` cho import.
  · `eslint . --fix` xoá **1324 import thừa** trên ~40 file (chủ yếu sheet.*).
  · Warning: 1522 → 198. Gate giữ nguyên: **0 error**.

CÒN LẠI (backlog, KHÔNG chặn)
  · 139 unused args (chữ ký interface/hook) · biến/hàm không dùng ·
    25 no-useless-assignment · vài rule phụ.
  · Quyết định: KHÔNG đặt trần `--max-warnings` (dễ vỡ vặt).

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error · 348/348 test.
BACKWARD COMPAT: chỉ xoá import không dùng; không đổi hành vi/contract.

================================================================================
[3.30.1] — ESLint + TypeScript (dev tooling) & sửa bug no-undef do refactor
================================================================================

TOOLING · devDependencies (không ảnh hưởng runtime zero-dep)
  · ESLint 10 (flat config) + globals + @eslint/js.
      `npm run lint` = GATE: phải 0 error.
  · TypeScript 7 + @types/chrome (`tsconfig.json`, checkJs).
      `npm run typecheck` = informational (baseline ~802 lỗi JSDoc, chưa gate).
  · `npm run verify` += eslint; CI += ESLint (gate) + tsc (continue-on-error).

FIX · bug thật do ESLint `no-undef` phát hiện (import bỏ sót khi tách sheet.js)
  · sheet.clipboard.js: thiếu `normRange` → `doCopy` ReferenceError.
  · sheet.filtersort.js: thiếu `esc` → mở dropdown lọc lỗi.
  · sheet.interaction.js: thiếu `FN_DESCRIPTIONS` → toast trợ giúp hàm lỗi.
  · panels/forEach.js: `bindFieldCommits` thiếu tham số `ctx` → commit field lỗi.
  · core/table/formula.js: `c2 = out[0]?.length - 1 ?? 0` → NaN khi range rỗng;
    sửa thành `(out[0]?.length ?? 0) - 1`.

REFACTOR · gắn `{ cause }` cho 5 chỗ `throw` trong `catch`
  · content/actions.js · content/bootstrap.js · core/vm/vm.js ·
    platform/chrome/Downloader.js (2 chỗ).

XÁC MINH: check-all PASS · eslint 0 error · typecheck baseline (802) ·
smoke-ui PASS · 348/348 test.
BACKWARD COMPAT: thuần sửa lỗi + thêm tooling; không đổi contract/API/runtime ship.

================================================================================
END OF CHANGELOG
================================================================================
