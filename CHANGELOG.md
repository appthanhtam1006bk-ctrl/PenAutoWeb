================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.30.3) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.31.2] — Test transforms/depgraph/notify/panels — độ phủ toàn cục tăng mạnh
================================================================================

TEST (thuần test, không đổi runtime)
  · tests/transforms.test.mjs (+22): 11 loại transform (trim/regex/replace/
      split/join/number/date/json/upper/lower/htmlDecode) · entity (named/
      numeric/hex) · chain (null → giữ giá trị trước, type lạ → logger.warn,
      lỗi runtime → giữ trước) · dispatcher onError · metadata.
  · tests/depgraph.test.mjs (+18): build cell/range/named deps · chuỗi A1→B1→C1
      · chéo sheet · range-level (1000 ô ≥ threshold) · getAffectedMulti ·
      updateCell/removeCell/clear · invalidate/invalidateMulti · singleton
      getDepGraph/buildDepGraph + convenience.
  · tests/notify.test.mjs (+15): DOM stub riêng + import tươi mỗi test —
      init idempotent · toast (kind lạ→info, glyph⚠→SVG, dedup id, MAX_TOASTS,
      actions onClick, API dismiss, icon override, ESC) · banner (show/hide/
      isVisible/dismissible/actions) · progress (start/update/stop, update tự show).
  · tests/panels.render.test.mjs (+34): render + bind cho MỌI loại block
      (≥27) qua facade designer.panels → bao phủ render/bind của 32 panel;
      + tab Biến/Thông tin + toolbar + nhiều block chọn lần lượt.

COVERAGE (line): transforms 35 → 97 · depgraph 25 → 92 · notify 20 → 71.
  Toàn cục: lines 50 → 63 · functions 29 → 51.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error · 571/571 test.

================================================================================
[3.31.1] — Test formula + xlsx (độ phủ cao) & sửa bug MEDIAN
================================================================================

FIX · formula — MEDIAN nhiễm dangling-else (bug thật)
  · `MEDIAN(1,3,2)` trả `#NUM!` do thiếu `{}` quanh `for` → `else` bám nhầm
    vào `if` bên trong ⇒ bỏ qua tham số vô hướng. Đã thêm `{}`.

TEST · formula (52) + xlsx (13, polyfill DOMParser, round-trip write→read).
COVERAGE: formula.js 24 → 93.6 · xlsx.js 10.5 → 77.8; functions 22 → 29.
XÁC MINH: check-all PASS · eslint 0 error · 482/482 test.

================================================================================
[3.31.0] — Khôi phục index `a[i]` + bộ test tổng lực control/exception/Sheet
================================================================================

FIX · evaluator — index `a[i]` (hỏng từ trước, bug thật)
  · Thêm postfix index `a[i]`, `a[i][j]` + `.prop`/`.method()` sau index.
  · Khôi phục "Phần tử mảng [i]" (set/from array_index) — trước luôn lỗi parse.
  · BACKWARD-COMPAT: `x[i]` trước là lỗi cú pháp ⇒ không phá biểu thức hợp lệ.

TEST · tests/vm.control.test.mjs (+65) + evaluator (+4): CHẠY scenario thật.
COVERAGE: vm.js 17.8 → 51.8 · evaluator 80.7 → 87.8.
XÁC MINH: check-all PASS · eslint 0 error · 417/417 test.

================================================================================
END OF CHANGELOG
================================================================================
