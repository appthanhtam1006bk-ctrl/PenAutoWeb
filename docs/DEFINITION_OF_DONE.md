# PenAutoWeb — Definition of Done (DoD)

> Một thay đổi **chỉ được coi là hoàn thành** khi thỏa toàn bộ checklist
> dưới đây. Áp dụng cho cả fix, feature và tài liệu.

## Bắt buộc (gate)
- [ ] `node --check` mọi file `.js/.mjs` liên quan → OK
      (`node tools/check-syntax.mjs`).
- [ ] Mọi import tương đối resolve được (`node tools/check-imports.mjs`).
- [ ] Không tạo vòng import (`node tools/check-cycles.mjs`).
- [ ] `LIMITS` hợp lệ (`node tools/check-limits.mjs`).
- [ ] Không phát sinh `console.*` mới (`node tools/check-logging.mjs`).
- [ ] `node --test "tests/**/*.test.mjs"` xanh 100%.
- [ ] `node tools/check-coverage.mjs` PASS (độ phủ không giảm quá baseline).
- [ ] Nếu sửa UI module Sheet: `node tools/smoke-ui.mjs` PASS.
- [ ] Không đổi contract: DOM id · `MSG.EVT` payload · storage key ·
      `sheet.html`/`designer.html` entry · panel ctx.
- [ ] Scenario flat/legacy cũ vẫn chạy (backward-compatible).

## Nếu chạm version
- [ ] Bump đồng bộ: `manifest.json` · `constants.VERSION` ·
      `namespace.version` · `package.json` · README (`Phiên bản: x.y.z`) ·
      CHANGELOG (`[x.y.z]`).
- [ ] `node --test` → `version.test` xanh.
- [ ] README + CHANGELOG giữ đúng 3 phiên bản gần nhất.
- [ ] Ghi CHANGELOG: mục REFACTOR/FIX + phần **BACKWARD COMPAT**.

## Tài liệu
- [ ] Cập nhật doc liên quan: `STRUCTURE.md` · `CONVENTIONS.md` ·
      `API_CONTRACTS.md` · `STANDARDS.md`.
- [ ] Module mới có header comment mô tả (tên · version · phụ thuộc · export).

## Chất lượng
- [ ] Mỗi fix có test hồi quy đi kèm.
- [ ] Không `catch {}` rỗng không lý do; lỗi dùng `RpaError` + mã `E_*`.
- [ ] Log qua `logger.*` (prefix `[PAW][module]`), không spam `console.*`.
- [ ] Mọi buffer/cache/queue mới có cap trong `LIMITS`.
- [ ] Không thêm dependency runtime.

## Trước khi phát hành (thủ công, Chrome thật)
- [ ] Chạy `docs/RELEASE_CHECKLIST.md` (CDP/offscreen/flow end-to-end/UI).
