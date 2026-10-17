================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.87.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.88.0] — Excel 2021 Review: Protect Sheet (khóa chỉnh sửa)
================================================================================

FEATURE · Bảo vệ sheet (Review)
  · `sheet.protected` (mặc định false, normalize boolean) — bảo vệ **không mật
    khẩu**; bỏ bảo vệ có xác nhận; pushHistory + markDirty.
  · Nút **Bảo vệ** trong nhóm mới `Protect` (tab Review, icon SVG khiên);
    trạng thái active + tooltip đổi theo sheet đang chọn.
  · Guard tập trung `blockIfProtected` (`sheet.protect.js`): sửa ô/formula bar,
    cut/paste/paste special/xóa, định dạng (kể cả painter), gộp/bỏ gộp, chèn/
    xóa ô, fill/series/flash fill/kéo thả, sort, import XLSX, clear.
  · Context menu ô + header và ribbon chuyển readonly khi protected (vẫn cho
    chuyển sheet/tab, điều hướng, Help, và nút bật/tắt bảo vệ).
  · Định dạng theo nhóm sheet bỏ qua sheet đang bảo vệ.
TEST
  · `tests/sheet.protect.test.mjs` (6) + scenario screenshot `review` (8 ảnh).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1114 → 1120 test** · shots 8/8 OK (0.00%).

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
END OF CHANGELOG
================================================================================
