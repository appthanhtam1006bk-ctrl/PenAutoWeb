================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.72.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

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
[3.72.0] — Excel 2021 P7d: Menu Registry + KeyTips cấp 2
================================================================================

FEATURE · Menu Registry
  · `registerMenu(name, builder)` + `buildMenu(name, ctx)` trong
    `sheet.commands.js` — builder nhận context, trả items cho `showContextMenu`.
  · **Menu chuột phải tab sheet** chuyển khỏi `sheet.interaction.js` sang
    `sheet.sheets.js`, đăng ký `"sheetTab"`; toàn bộ icon đổi sang **SVG**
    (rename/duplicate/move/hide/show/palette/… thay emoji ✏📑📐…).
  · Handler vẫn dùng `handleContextCmd` (cmd string) → hành vi không đổi.
FEATURE · KeyTips cấp 2
  · Sau khi chọn tab bằng KeyTip, nếu tab render từ Command Registry
    (**Data**, **PenAutoWeb**) → hiện badge chữ cái trên từng nút.
  · Data: I · S · F · T · D · V · E; PenAutoWeb: S · R · K · I · H · P.
  · Gõ chữ cái → chạy lệnh qua `runCommand`; Escape/click ngoài để đóng.
  · Badge cấp 2 dùng `.keytip-badge.keytip-cmd` (vàng Excel), `.rg-btn`
    `position:relative` để neo badge.
OTHER
  · Test: +2 trong `sheet.commands` (menu registry, keytip duy nhất),
    cập nhật `sheet.tabs`/`sheet.sheets`/`sheet.keytips`.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1042 → 1045 test**. Đã kiểm tra trực quan KeyTips cấp 2 tab Data.

================================================================================
[3.71.0] — Excel 2021 P5b: Ẩn/Hiện sheet · Di chuyển/Sao chép sheet
================================================================================

FEATURE · Ẩn / Hiện sheet
  · `sheet.hidden` (mặc định false, chuẩn hoá khi load); tab ẩn không render;
    chặn chuyển tới sheet ẩn.
  · `setSheetHidden()`: không cho ẩn sheet cuối cùng; nếu ẩn sheet đang mở thì
    tự chuyển sang sheet hiện kế tiếp.
  · Context menu tab: **Ẩn** (disable khi chỉ còn 1 sheet) · **Hiện…** (dialog
    chọn sheet đang ẩn, chỉ bật khi có sheet ẩn).
  · Status bar đếm **sheet hiển thị**.
FEATURE · Di chuyển / Sao chép sheet
  · Dialog kiểu Excel: **Trước sheet** + **Tạo bản sao**; ghi chú đổi theo
    checkbox; Hủy/OK; Escape/click nền để đóng.
  · `moveSheet()` chèn trước sheet chọn (hoặc cuối); `copySheet()` deep-clone,
    đặt tên duy nhất `Sheet1 (2)`, chèn đúng vị trí, active = bản sao.
  · Module mới `src/ui/sheet.sheets.js`; icon context menu dùng **SVG**.
OTHER
  · `tests/sheet.sheets.test.mjs` (9 test: APIs + UI).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1033 → 1042 test**. Đã kiểm tra trực quan 2 dialog + tab ẩn.

================================================================================
END OF CHANGELOG
================================================================================
