================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.30.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.30.2] — Dọn 1324 import thừa (autofix) + siết gate import
================================================================================

CLEANUP · import thừa di truyền từ `sheet.js` gốc
  · Thêm `eslint-plugin-unused-imports`; rule `unused-imports/no-unused-imports`
    = **error** (autofixable) thay core `no-unused-vars` cho import.
  · `eslint . --fix` xoá **1324 import thừa** trên ~40 file (chủ yếu sheet.*).
  · Warning: 1522 → 198. Gate giữ nguyên: **0 error**.

CÒN LẠI (backlog, KHÔNG chặn)
  · 139 unused args — chữ ký interface/hook (cố ý: `navigate(url, opt)`, …).
  · 28 biến/hàm không dùng — ứng viên dead-code cần soi (chưa xoá, giữ
    backward-compat): vd `CDPWeb.buildScrollIntoViewExpr`/`parseModifiers`,
    `vm.deepClone`, `actions.isCE`, `sheet.borders.styleOpts` …
  · 25 no-useless-assignment · 4 no-useless-escape · 1 no-fallthrough ·
    1 no-control-regex.
  · Quyết định: KHÔNG đặt trần `--max-warnings` (dễ vỡ vặt); theo dõi ở docs.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error (198 warning) ·
tsc baseline (informational) · 348/348 test.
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

XÁC MINH: check-all PASS · eslint 0 error (1522 warning) · typecheck baseline
(802) · smoke-ui PASS · 348/348 test.
BACKWARD COMPAT: thuần sửa lỗi + thêm tooling; không đổi contract/API/runtime ship.

================================================================================
[3.30.0] — Git + tự động hoá cấu hình (version & web_accessible_resources)
================================================================================

GIT · QUẢN LÝ PHIÊN BẢN
  · Khởi tạo repo git + .gitignore + .gitattributes (* text=auto eol=lf).
  · Tag phiên bản (v3.30.0).
  · CI: .github/workflows/ci.yml — push/PR chạy check-all + smoke-ui + test.

TOOL · tools/version.mjs — HẾT SỬA TAY 6 NƠI
  · `node tools/version.mjs` (in) · `check` · `set x.y.z` · `bump major|minor|patch`.
  · Đồng bộ: manifest · package · constants.VERSION · namespace.version ·
    README "Phiên bản:" · CHANGELOG "[x.y.z]".

TOOL · tools/check-war.mjs — HẾT QUÊN KHAI BÁO MODULE
  · manifest.web_accessible_resources ↔ asset phát hành; `--write` tự ghi
    (đã expand 29 → 83 mục).

GATE · tools/check-all.mjs
  · Thêm gate: check-war · version check · check-headers (--strict).
  · `npm run verify` = check-all + smoke-ui + test.

FIX · tools/smoke-ui.mjs
  · DOM stub thiếu `document.documentElement` → sheet.ribbon.js (theme) crash giả.

XÁC MINH: check-all PASS · 348/348 test.
BACKWARD COMPAT: không đổi runtime/contract.

================================================================================
END OF CHANGELOG
================================================================================
