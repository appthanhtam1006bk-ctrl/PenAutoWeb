# PenAutoWeb — Đóng góp & quy trình Git (CONTRIBUTING)

> Ngắn gọn, thực dụng. Chuẩn code đầy đủ ở `STANDARDS.md`; phát hành ở
> `RELEASE_CADENCE.md`.

## 1. Yêu cầu
- **Node 24+** (chỉ cho tooling/test). Runtime extension: **zero-dependency**.
- Lần đầu: `npm install` (cài **devDependencies**: ESLint · TypeScript) — chỉ
  cho dev/CI, KHÔNG ảnh hưởng bản ship. Không có build step.

## 2. Nhánh & commit
- Nhánh chính: `main` (hoặc `master`). Làm việc qua nhánh phụ: `feat/…`,
  `fix/…`, `refactor/…`, `docs/…`.
- Commit nhỏ, một mục đích. Thông điệp:
  ```
  <type>(<scope>): <mô tả ngắn>

  <vì sao / chi tiết nếu cần>
  ```
  `type` ∈ `feat · fix · refactor · perf · docs · test · build · chore`.
- Ví dụ: `feat(ide): Save lên QAT cạnh Theme`
        `fix(sheet): mini-toolbar không đè menu`

## 3. Trước khi commit — bắt buộc xanh
```bash
npm install         # lần đầu (devDependencies)
npm run verify      # check-all + smoke-ui + eslint + typecheck + coverage (gồm toàn bộ test)
```
- `check-all` gồm: syntax · imports · cycles · limits · logging · headers ·
  **war** (web_accessible_resources) · **version** (đồng bộ 6 nơi).
- `npm run lint` — **gate**: `eslint . --max-warnings 0` (**0 error, 0 warning**).
  Import thừa là **error** (autofix): dọn bằng
  `npm run lint -- --fix`.
- `npm run typecheck` — **ratchet gate**: chặn lỗi type MỚI. Hiện baseline = **0**
  (đã dọn sạch JSDoc); mọi lỗi mới sẽ đỏ. Cập nhật baseline khi cần:
  `node tools/check-types.mjs --update`.
- `npm run coverage` — **ratchet gate**: chặn độ phủ test GIẢM (line/branch/funcs,
  baseline ở `tools/coverage-baseline.json`). Mã mới phải có test; nếu giảm có
  lý do → `node tools/check-coverage.mjs --update`.

## 4. Thêm module UI mới
1. Đặt file trong `src/ui/` (hoặc `src/ui/panels/`).
2. Khai báo vào `manifest.json` nếu cần — **không phải làm tay**:
   ```bash
   npm run war -- --write     # tự ghi lại web_accessible_resources
   ```
3. Import tương đối; tuyệt đối **không tạo vòng** (`check-cycles` chặn).
4. Thêm header comment (dòng đầu là `// …`) — `check-headers` báo nếu thiếu.

## 5. Phiên bản & CHANGELOG
- Bump **một lệnh** (đồng bộ cả 6 nơi, hết sửa tay):
  ```bash
  npm run version -- bump patch|minor|major
  # hoặc: npm run version -- set 3.31.0
  ```
- Sau đó điền **nội dung** mục `CHANGELOG.md` (và mục tương ứng ở `README.md`).
- Giữ **3 phiên bản gần nhất** trong `README.md` + `CHANGELOG.md`.
- Quy ước bump: xem `RELEASE_CADENCE.md` §1 (tooling/docs = PATCH).

## 6. Bảo toàn (bất khả xâm phạm)
- Backward-compatible: scenario JSON cũ, legacy alias, contract
  (`IWeb`/`MSG`/`STORAGE_KEYS`/DOM id/entry HTML) — xem `RELEASE_CADENCE.md` §3.
- Không refactor lớn ngoài phạm vi yêu cầu. Ratchet: file sửa phải đạt chuẩn,
  không format lại toàn bộ.

## 7. Phát hành
```bash
npm run verify
npm run version -- bump minor        # + điền CHANGELOG/README
git add -A && git commit -m "release: vX.Y.Z — <tóm tắt>"
git tag vX.Y.Z
```
CI (`.github/workflows/ci.yml`) chạy `check-all` + test trên push/PR.
