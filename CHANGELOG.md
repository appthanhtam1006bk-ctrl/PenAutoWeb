================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.86.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.87.0] — P9: Screenshot + pixel-diff tự động (zero-dep)
================================================================================

TOOL · `tools/screenshots.mjs`
  · Chromium headless qua **CDP** (Node 22+ `WebSocket`/`fetch`, không dependency):
    static server nội bộ + stub `chrome.*` + render lưới bằng module thật.
  · 7 kịch bản: **home · backstage · help · data · penautoweb · styles ·
    pagelayout** (baseline PNG trong `screenshots/baseline`, 353 KB).
  · So sánh **pixel** (decode/encode PNG bằng zlib, CRC32, unfilter):
    ngưỡng 12/255, báo % lệch, xuất ảnh diff đỏ vào `screenshots/diff`.
  · CLI: `node tools/screenshots.mjs` · `--update` · `--only=…` · `--check`.
  · npm: `npm run shots` · `npm run shots:update`; `actual/`,`diff/` gitignore.
  · Hướng dẫn: `docs/SCREENSHOTS.md`.
OTHER
  · `tests/screenshots.test.mjs` (4 test: scenarios/CDP/PNG, scripts,
    baseline hợp lệ, docs).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1110 → 1114 test** · `shots` 7/7 OK (0.00%).

================================================================================
[3.86.0] — Excel 2021 Insert: Table gallery + Symbol dialog
================================================================================

FEATURE · Insert tab
  · Nhóm **Tables & Symbols**: nút **Bảng** mở gallery Format as Table
    (Blue/Green/Orange/Gray, dùng lại `sheet.styles.js`).
  · Nút **Ký tự** mở **Symbol dialog**: 30 ký tự thông dụng (© ® ™ € £ ¥ ₫ ± ×
    ÷ ≤ ≥ ≠ ∞ µ ° α β π ∑ √ → ← ↑ ↓ • … § ¶ †), grid 10 cột.
  · Chèn ký tự vào ô đang sửa hoặc thanh công thức tại vị trí con trỏ; đóng
    dialog; Escape/click nền để đóng.
  · Module mới `src/ui/sheet.insert.js`; dialog + CSS `.symbol-grid`.
OTHER
  · `tests/sheet.insert.test.mjs` (3 test).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1107 → 1110 test**. Đã kiểm tra trực quan Symbol dialog.

================================================================================
[3.85.0] — Excel 2021 P2h: Page Layout (margins/orientation/paper/print area)
================================================================================

FEATURE · Page Setup (Page Layout tab)
  · Nhóm mới: **Lề** (Normal 1.9cm · Wide 2.5cm · Narrow 0.6cm) ·
    **Hướng** (Portrait/Landscape) · **Khổ giấy** (A4/A3/Letter) ·
    **Vùng in** (đặt từ vùng chọn / xóa / hiện vùng hiện tại).
  · Lưu theo sheet: `pageSetup { orientation, paper, margins{top,right,bottom,left} }`
    + `printArea`; `normalizeWorkbook` điền mặc định A4 portrait/19mm.
  · Module mới `src/ui/sheet.pagelayout.js`; menu dùng `showContextMenu` với
    item `run` (hỗ trợ callback, không cần thêm case dispatcher).
FEATURE · In
  · `doPrint` tạo `<style id="printPageStyle">@page { size …; margin … }</style>`
    theo pageSetup và chỉ in trong **printArea** (nếu có).
OTHER
  · `tests/sheet.pagelayout.test.mjs` (4 test).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1103 → 1107 test**. Đã kiểm tra trực quan tab Page Layout + Margins.

================================================================================
END OF CHANGELOG
================================================================================
