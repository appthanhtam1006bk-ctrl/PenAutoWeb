# PenAutoWeb — Chu kỳ phát hành (RELEASE CADENCE)

## 1. Quy ước phiên bản (semver)
`MAJOR.MINOR.PATCH` — hiện `3.x.y`.

| Thay đổi | Bump | Ví dụ |
|---|---|---|
| Sửa lỗi, refactor không đổi hành vi, chuẩn hóa/tooling/docs | **PATCH** | 3.20.6 → 3.20.7 |
| Tính năng mới **backward-compatible** | **MINOR** | 3.20.x → 3.21.0 |
| Thay đổi phá vỡ tương thích (gần như không bao giờ — xem §3) | **MAJOR** | 3.x → 4.0 |

## 2. Đồng bộ version (bắt buộc)
Bump phải khớp **tất cả** nơi sau (test `version.test` khóa lại):
`manifest.json` · `src/shared/constants.js` (`VERSION`) ·
`src/content/namespace.js` (`version`) · `package.json` ·
`README.md` (`Phiên bản: x.y.z`) · `CHANGELOG.md` (`[x.y.z]`).

**Tự động (khuyến nghị)** — không sửa tay:
```bash
node tools/version.mjs check            # kiểm tra đồng bộ (gate)
node tools/version.mjs bump minor       # hoặc: set 3.30.0 · bump patch|major
```
Tool đồng bộ cả 6 nơi; sau đó chỉ cần điền **nội dung** mục CHANGELOG/README.

README và CHANGELOG **chỉ giữ 3 phiên bản gần nhất**.

## 3. Chính sách tương thích (bất khả xâm phạm)
Mọi bản phát hành **phải** giữ:
- Scenario JSON cũ chạy không cần sửa (VM auto-wrap flat→nested + migration idempotent).
- Legacy alias (`switch`/`waitFor`/`waitNav`/`waitNet`/`waitAny`).
- Contract: `IWeb/INet/IStorage/IData` · `MSG`/`MSG.EVT` · `STORAGE_KEYS` ·
  DOM id · entry `sheet.html`/`designer.html` · panel ctx.
Nếu buộc phải phá → phải có migration + ghi rõ "BREAKING" và tăng MAJOR.

## 4. Cổng kiểm tra trước khi phát hành (tự động)
```bash
node tools/check-all.mjs          # syntax · imports · cycles · limits · logging · headers · war · version
node tools/smoke-ui.mjs           # nạp đồ thị UI dưới DOM stub
node tools/check-types.mjs        # ratchet: số lỗi type không tăng (cần npm install)
node tools/check-coverage.mjs     # ratchet: độ phủ line/branch/funcs không giảm (chạy toàn bộ test)
```
`check-all` đã bao gồm `check-war` (web_accessible_resources đầy đủ) và
`version check` (6 nơi đồng bộ). `check-types` và `check-coverage` là **ratchet**
(baseline ở `tools/typecheck-baseline.json` · `tools/coverage-baseline.json`).
Tất cả phải **PASS** (xem `docs/DEFINITION_OF_DONE.md`).

## 4b. Git & phát hành
- Repo dùng Git; mọi thay đổi đi qua commit (xem `docs/CONTRIBUTING.md`).
- Gate tự động chạy trên CI: `.github/workflows/ci.yml`.
- Sau khi bump + CHANGELOG: commit và **tag** `vX.Y.Z` trùng phiên bản.
```bash
node tools/version.mjs bump minor
git add -A && git commit -m "release: v3.30.0 — <tóm tắt>"
git tag v3.30.0
```

## 5. Trước phát hành (thủ công — Chrome thật)
Chạy `npm run smoke:chrome` (tự động hoá: extension load · content script ·
Designer · executeScript · debugger/CDP · offscreen · webRequest · alarms ·
SW restart) — rồi `docs/RELEASE_CHECKLIST.md` cho phần còn lại: quota storage
thật · Vault (passphrase) · flow end-to-end nhiều bước · Sheet IDE.

## 6. Nhịp độ
- **PATCH**: phát hành khi cần (fix/tooling/docs), không gom quá 2 tuần.
- **MINOR**: khi có ≥ 1 tính năng mới (đã có test + checklist).
- Mỗi bản: 1 mục CHANGELOG (REFACTOR/FIX + **BACKWARD COMPAT**) + bump version.
- Tài liệu phải cập nhật trong cùng bản (STRUCTURE/CONVENTIONS/STANDARDS…).
