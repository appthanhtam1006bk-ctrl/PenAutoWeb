================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.74.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.75.0] — Excel 2021 P7g: KeyTips cấp 2 cho tab tĩnh
================================================================================

FEATURE · KeyTips cấp 2 (Home/Insert/Page Layout/Formulas/Review/View/Help)
  · Sau khi chọn tab bằng KeyTip, các tab tĩnh hiện badge trên nút ribbon theo
    map `STATIC_KEYTIPS` (id nút → chữ cái, duy nhất trong từng tab).
  · Home: V/X/C/F (clipboard) · B/I/U/S (font) · D/H/K/E (viền/màu/xóa ĐD) ·
    L/M/R/W/J (căn/wrap/gộp) · P/O/N/Q (number) · T (CF) · Z (Format Cells) ·
    A (chèn hàng) · G (xóa hàng).
  · Các tab khác: Insert (A) · Page Layout (G/F/P) · Formulas (F/P/D/C) ·
    Review (C/V/E) · View (N/L/B/G/F/H/R/O/S/A/P) · Help (H/K/A).
  · Gõ chữ → `.click()` nút tương ứng; Escape/click ngoài để đóng.
  · Tab render từ registry (Data/PenAutoWeb) vẫn dùng `keytip` metadata.
OTHER
  · Xuất `STATIC_KEYTIPS` để test; thêm test id tồn tại + keytip duy nhất.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1050 → 1051 test**. Đã kiểm tra trực quan badge trên tab Home.

================================================================================
[3.74.0] — Excel 2021 P7f: Menu tiêu đề cột/hàng → registry + SVG
================================================================================

FEATURE · Header context menus
  · Menu chuột phải **tiêu đề cột** và **tiêu đề hàng** chuyển sang
    `src/ui/sheet.menus.js`, đăng ký `registerMenu("colHeader"/"rowHeader", …)`
    với ctx `{ index }`.
  · `sheet.interaction.js` chỉ còn `buildMenu("colHeader", { index: c })` /
    `buildMenu("rowHeader", { index: r })`; gỡ 4 hàm + export cũ.
  · Toàn bộ icon emoji (↑ ↓ 🔽 ∅ ⬅ ➡ 🗑 👁 📐 🧹 ⬆ ⬇) đổi sang **SVG
    `currentColor`** dùng chung `CTX_ICONS` (sort/filter/clear/insert/delete/
    hide/resize). Giữ nguyên nhãn, thứ tự, `cmd` và phím tắt.
  · `headerColSpan`/`headerRowSpan` chuyển theo module menus.
OTHER
  · Cập nhật `tests/sheet.menus.test.mjs` (5 test: cell + header registry,
    icon SVG, wiring, taxonomy).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1049 → 1050 test**. Đã kiểm tra trực quan menu tiêu đề cột.

================================================================================
[3.73.0] — Excel 2021 P7e: Menu chuột phải ô → registry
================================================================================

FEATURE · Cell context menu vào Command Registry
  · Toàn bộ menu chuột phải ô (Clipboard · Insert/Delete · Filter/Sort ·
    Format · Bảng tính · Gộp ô & viền) chuyển sang module mới
    `src/ui/sheet.menus.js`, đăng ký `registerMenu("cell", …)`.
  · `sheet.interaction.js` chỉ còn `buildMenu("cell")`; giảm ~250 dòng khỏi
    file tương tác.
  · `CTX_ICONS` (SVG `currentColor`) chuyển theo module menus; toàn bộ icon
    menu vẫn SVG, không emoji.
  · Giữ nguyên taxonomy Excel 2021, thứ tự item, submenu, phím tắt và
    `handleContextCmd` (cmd string) → hành vi không đổi.
OTHER
  · `tests/sheet.menus.test.mjs` (4 test: registry/export, icon SVG, wiring,
    thứ tự taxonomy); cập nhật `sheet.contextmenu`.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1045 → 1049 test**. Đã kiểm tra trực quan menu ô + mini toolbar.

================================================================================
END OF CHANGELOG
================================================================================
