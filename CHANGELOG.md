================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.38.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.40.0] — Tách god-file #2: cụm web-action của VM → vm.web.js
================================================================================

REFACTOR · `src/core/vm/vm.js` **3.969 → 3.307 dòng**
  · Tách cụm **web-action** (navigate · select · check · hover · scroll ·
    upload · screenshot) ra `src/core/vm/vm.web.js` dưới dạng `class VMWeb`
    (~660 dòng); `vm.js` dùng `VM extends VMWeb` → methods dùng `this` **y như
    cũ**, dispatcher không đổi. Cụm này **không dùng helper module-level** nên
    tách an toàn tuyệt đối về hành vi.
  · Thêm `super()` trong constructor `VM` (bắt buộc khi `extends`) + khai
    `adapters`/`logger` trên `VMWeb` để checkJs sạch.
  · Không đổi hành vi: 873/873 test xanh · 0 vòng import · check-types 0.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · 873/873 test.

================================================================================
[3.39.0] — Tách god-file #1: DỮ LIỆU schema ra schema.constants.js
================================================================================

REFACTOR · `src/core/ir/schema.js` **3.671 → 3.178 dòng**
  · Tách DỮ LIỆU THUẦN (69 khai báo: `VALID_*` Set + `STEP_TYPES` +
    `IDENTIFIER_RE`/caps) ra `src/core/ir/schema.constants.js`; `schema.js`
    import + **re-export** đúng API cũ → **backward-compatible 100%**.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
[3.38.0] — Test đường tương thích ngược (flat/legacy) + set/math modes
================================================================================

TEST · `tests/vm.flat.test.mjs` (27 test): step FLAT/legacy (đường `_wrapFlat*`)
  + mode `set` (value/expression/from/multi) & `math` (basic/function/compare/
  expression, output=new). COVERAGE `vm.js` 74.78% → 79.16% lines; 846 → 873 test.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 873/873.

================================================================================
END OF CHANGELOG
================================================================================
