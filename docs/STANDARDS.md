# PenAutoWeb — Chuẩn dự án (STANDARDS)

> Tài liệu chuẩn hóa (v3.20.7). **Không thay thế** các doc chuyên sâu —
> trỏ tới `CONVENTIONS.md` / `API_CONTRACTS.md`. Mọi thay đổi phải
> **backward-compatible** và không phá chức năng hiện tại.

## 0. Nguyên tắc
- Zero-dependency **runtime** (extension ship 0 dep, không build step).
- Tooling: Node built-in + **devDependencies** tuỳ chọn (ESLint · TypeScript) —
  chỉ dùng ở dev/CI, cần `npm install`, KHÔNG ảnh hưởng bản ship.
- Dependency module **1 chiều — không circular** (DAG).
- Contract bất dịch: `IWeb/INet/IStorage/IData` · `MSG` · `STORAGE_KEYS` ·
  `panelRegistry` · DOM id · `sheet.html`/`designer.html` entry.
- Chuẩn áp theo **ratchet**: file mới/sửa phải đạt chuẩn; không format lại
  toàn bộ (tránh diff lớn / rủi ro).

## 1. Cấu trúc & phụ thuộc
- `src/` chia tầng: `shared` → `core` → `runtime` → `adapters` → `platform`;
  UI (`src/ui/*`) trên cùng. Không import ngược lên.
- Module header: block comment đầu file mô tả tên · version · phụ thuộc · export.
- Gọi ngược trong UI dùng **hooks registry** (`sheet.hooks.js` · `designer` `setHooks`),
  không import chéo tạo vòng.

## 2. Đặt tên (xem chi tiết `CONVENTIONS.md`)
- Hằng: `UPPER_SNAKE` · Defaults: `UPPER_SNAKE_DEFAULTS`.
- Migration: `isXxxNested` / `migrateXxxFlatToNested` · Decompile: `decompileXxxNested`.
- Panel file: `<type>.js` · CSS prefix panel: `.<3-4 ký tự>-`.

## 3. Định dạng file
- `.editorconfig`: UTF-8 · LF · final newline · trim trailing · indent space
  (4 cho code, 2 cho json/html/css).
- Không thêm byte BOM; kết thúc file bằng newline.

## 4. Lỗi & logging
- Lỗi có cấu trúc: `RpaError(code, message, meta)` với mã `E_TIMEOUT · E_SELECTOR ·
  E_NAV · E_DATA · E_NET · E_USER · E_INTERNAL · E_ABORTED`.
- Cấm `catch {}` rỗng không chú thích lý do.
- Log qua `logger.*` với prefix `[PAW][module]`; hạn chế `console.*`
  (chỉ cho `[DEBUG:*]` có kiểm soát / tool).

## 5. Bảo mật
- Least-privilege trong `manifest.json`; `web_accessible_resources` được
  **kiểm tra tự động** (`tools/check-war.mjs`) — chỉ gồm asset phát hành của
  chính extension, không wildcard ra site khác.
- Không `eval`/`Function`; expression evaluator + Vault AES-GCM giữ nguyên.
- `chrome.storage.session` cho passphrase; auto-lock giữ nguyên.

## 6. Giới hạn & hiệu năng
- Mọi buffer/cache/queue có cap qua `shared/constants.js` `LIMITS`.
- Không vòng lặp vô hạn; mọi poll có `maxMs`/`timeout`.

## 7. Testing
- Mirror `tests/` ↔ `src/`. Mỗi fix có test hồi quy.
- Golden fixtures ở `tests/fixtures/` không được đổi đỏ khi refactor.
- UI: dùng smoke harness `tools/smoke-ui.mjs` (DOM stub) cho module nạp được.

## 8. Version & release
- Semver `3.x.y`. Đồng bộ: `manifest.json` = `constants.VERSION` =
  `namespace.version` = `package.json.version` = README = CHANGELOG.
- README giữ 3 phiên bản gần nhất; CHANGELOG giữ 3 phiên bản gần nhất.

## 9. Cổng kiểm tra tự động (tooling)
| Lệnh | Nội dung |
|---|---|
| `node tools/check-all.mjs` | syntax · imports · cycles · limits · logging · headers · war · version (tất cả là gate) |
| `node tools/check-war.mjs` | web_accessible_resources = danh sách **tối thiểu** (đã xác nhận cần WAR) |
| `npm run smoke:chrome` | smoke trên Chrome/Chromium **thật** (CDP): extension · content · designer · executeScript · **debugger/offscreen/webRequest/alarms/SW-restart** |
| `node tools/version.mjs` | quản lý phiên bản một nguồn (`check`/`set`/`bump`) |
| `npm run lint` (eslint . --max-warnings 0) | **gate**: 0 error + 0 warning; `-- --fix` dọn import thừa |
| `npm run typecheck` (check-types) | **ratchet gate**: số lỗi type không tăng quá baseline (`tools/typecheck-baseline.json`) |
| `npm run coverage` (check-coverage) | **ratchet gate**: độ phủ line/branch/funcs không giảm quá baseline (`tools/coverage-baseline.json`) — chạy toàn bộ test với `--experimental-test-coverage` |
| `node tools/smoke-ui.mjs` | nạp đồ thị Sheet IDE dưới DOM stub |
| `node --test "tests/**/*.test.mjs"` | bộ test đơn vị |

> `npm run verify` = `check-all` + `smoke-ui` + `eslint` + `typecheck` + `coverage`
> (test nằm trong bước coverage). CI chạy tự động (`.github/workflows/ci.yml`,
> gồm cả `smoke:chrome` headless trên runner).

## 10. Backward-compat
- Scenario cũ chạy không cần sửa: VM auto-wrap flat→nested + migration idempotent.
- Legacy type alias (`switch`/`waitFor`/`waitNav`/`waitNet`/`waitAny`) giữ nguyên.
