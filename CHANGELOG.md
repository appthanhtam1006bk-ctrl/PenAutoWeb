================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.60.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.61.0] — Excel 2021 P1: File/Backstage · QAT sạch · thu gọn ribbon
================================================================================

FEATURE · File (Backstage)
  · Tab **File** đứng đầu dải tab (Excel 2021) → mở Backstage toàn màn hình,
    panel trái kiểu Excel (nền xanh #217346 ở theme Sáng, tối ở theme Tối).
  · 10 mục: Trang chủ · Mới · Mở · Thông tin · Lưu · Lưu thành · Xuất · In ·
    Đóng · PenAutoWeb. Hành động nối thẳng lệnh sẵn có (Import/XLSX/CSV/TSV/
    Print/Save/Reload) — không nhân đôi logic.
  · **Mới**: tạo workbook trống (`createWorkbook`), reset selection/history/cache,
    xác nhận nếu đang có thay đổi chưa lưu; giữ `originalWorkbook` cho Revert.
  · **Thông tin**: kịch bản · block · sheet đang mở · số sheet · kích thước ·
    số ô có dữ liệu · trạng thái lưu · phiên bản.
  · Esc / nút “Bảng tính” đóng Backstage; phím tắt bảng tính bị chặn khi mở.
FEATURE · QAT & ribbon
  · Bỏ logo + tiêu đề “Bảng tính” khỏi QAT (không giống Excel); scenario info
    thành tiêu đề tài liệu bên phải; hint chuyển xuống **status bar**.
  · Nút **thu gọn ribbon** (chevron) + **Ctrl+F1**; trạng thái lưu
    `paw:sheet.ribbonCollapsed`.
  · F1 chỉ mở Help khi KHÔNG giữ Ctrl (Ctrl+F1 dành cho ribbon).
  · File/Help/ribbon-collapse không bị vô hiệu hoá khi sheet read-only.
  · +`tests/sheet.backstage.test.mjs` (8 test).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **956 → 964 test**.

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
END OF CHANGELOG
================================================================================
