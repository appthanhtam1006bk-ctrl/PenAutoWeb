================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.29.1) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.30.1] — ESLint + TypeScript (dev tooling) & sửa bug no-undef do refactor
================================================================================

TOOLING · devDependencies (không ảnh hưởng runtime zero-dep)
  · ESLint 10 (flat config `eslint.config.js`) + globals + @eslint/js.
      `npm run lint` = GATE: phải 0 error (warning = backlog ratchet).
  · TypeScript 7 + @types/chrome (`tsconfig.json`, checkJs).
      `npm run typecheck` = informational (baseline ~802 lỗi JSDoc, chưa gate).
  · `npm run verify` += eslint; CI thêm step ESLint (gate) + tsc (continue-on-error).

FIX · bug thật do ESLint `no-undef` phát hiện (import bị bỏ sót khi tách sheet.js)
  · sheet.clipboard.js: thiếu import `normRange` → `doCopy` ReferenceError.
  · sheet.filtersort.js: thiếu import `esc` → mở dropdown lọc lỗi.
  · sheet.interaction.js: thiếu import `FN_DESCRIPTIONS` → toast trợ giúp hàm lỗi.
  · panels/forEach.js: `bindFieldCommits` thiếu tham số `ctx` → commit field lỗi.
  · core/table/formula.js: `c2 = out[0]?.length - 1 ?? 0` → NaN khi range rỗng;
    sửa thành `(out[0]?.length ?? 0) - 1`.

REFACTOR · gắn `{ cause }` cho 5 chỗ `throw` trong `catch`
  · content/actions.js · content/bootstrap.js · core/vm/vm.js ·
    platform/chrome/Downloader.js (2 chỗ) → giữ nguyên nhân gốc (rule
    `preserve-caught-error`).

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
[3.29.2] — Toast thông báo (góc trên-phải) + QAT IDE đồng cỡ Designer
================================================================================

TOAST (shared/notify.js) — thiết kế lại
  · Vị trí: neo GÓC TRÊN-PHẢI (right:16px · left:auto · align-items:flex-end).
  · Gọn hơn: grid 22px 1fr auto · padding 8×11 · width 340 · font 12 ·
    icon tròn 22px · radius 8.
  · Màu: nền trung tính #1e293b + viền-trái màu theo kind (ok/warn/error/
    info/busy) thay cho gradient đậm; icon SVG 13px.
  · Theme Sáng: override cho body.theme-light và :root[data-theme="light"].

QAT IDE — đồng cỡ Designer
  · options.html .qat-btn khớp designer.css: min-width 26 · height 26 ·
    padding 0 5px; thêm .qat-btn svg { 16×16 }.

XÁC MINH: check-all PASS · 348/348 test.
BACKWARD COMPAT: không đổi API notify.toast/banner; chỉ đổi CSS + vị trí.

================================================================================
END OF CHANGELOG
================================================================================
