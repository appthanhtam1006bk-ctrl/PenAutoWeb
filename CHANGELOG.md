================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.59.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.60.0] — Bảng tính: "Hướng dẫn" → Help dialog (bỏ doc-sheet) · bắt đầu Excel 2021
================================================================================

FEATURE · Hướng dẫn không còn là worksheet
  · Bỏ doc-sheet `ℹ️ Hướng dẫn` khỏi `createWorkbook`/`normalizeWorkbook` (ngừng
    tự tạo; workbook cũ vẫn mở được — giữ `isDoc`, không xoá dữ liệu).
  · Module mới `src/ui/sheet.help.js`: **dialog Hướng dẫn** kiểu Excel — mục lục
    trái, nội dung phải, **tìm kiếm**, theme-aware. 10 mục: Bắt đầu · Nhập liệu ·
    Định dạng · Công thức · Bảng & dữ liệu · Nhập/Xuất · Phím tắt · Tích hợp
    PenAutoWeb · FAQ · About.
  · Tab **Help** thêm nút `Hướng dẫn` + `Phím tắt` (icon **SVG** currentColor);
    mở bằng **F1**; chặn phím tắt bảng tính khi Help mở.
  · +`tests/sheet.help.test.mjs` (7 test: nội dung/lọc/migration/dialog).
  · Ghi lộ trình mô phỏng Excel 2021 vào `docs/TECH_DEBT.md §10`.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **949 → 956 test**.

================================================================================
[3.59.0] — Fix Bảng tính: icon "viền ô" + statusbar theo theme
================================================================================

FIX (Sheet theme Tối): icon "viền ô" (`#btnBorders`) bị ép `color: var(--accent-blue)`
  → dark = `#60a5fa`, lệch tông → bỏ ép màu (dùng `.rg-btn` mặc định).
FIX: `.statusbar` hardcode `linear-gradient(#f3f2f1…)` → dark vẫn sáng → dùng
  `var(--bg-panel)`. +test `sheet.theme` (2).
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 949/949.

================================================================================
[3.58.0] — Đồng bộ icon SVG: bổ sung 20 emoji thiếu vào EMOJI_SVG
================================================================================

FIX · 20 icon mode/palette thiếu map (👆 ⚖ ⛓ … 🖨) → emoji màu; bổ sung SVG đơn
  sắc. `EMOJI_SVG` 89 → 109; audit 0 thiếu. +test (5).
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 947/947.

================================================================================
END OF CHANGELOG
================================================================================
