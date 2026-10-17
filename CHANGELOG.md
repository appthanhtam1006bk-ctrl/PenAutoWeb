================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.71.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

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
[3.70.0] — Excel 2021 P4c: Text overflow + number alignment
================================================================================

FEATURE · Text tràn sang ô trống (Excel)
  · Văn bản dài (chuỗi, không phải lỗi), **không Wrap**, **không căn chỉnh
    thủ công**, không merged → tràn sang các ô trống bên phải.
  · Dừng ở ô có dữ liệu, cột ẩn, ô merged hoặc hết sheet.
  · Render bằng `<span class="cell-text">` phủ lên (`pointer-events:none`),
    ô giữ kích thước gốc để click/copy vẫn đúng; `z-index` để chữ nằm trên lưới.
FEATURE · Căn chỉnh mặc định
  · **Số căn phải** (kể cả kết quả công thức), **boolean căn giữa**.
  · Bỏ màu không giống Excel: số xanh, boolean vàng, công thức xanh-italic,
    nền đỏ ô lỗi (lỗi vẫn đỏ đậm + tooltip).
OTHER
  · `tests/sheet.gridrender.test.mjs` (5 test).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1028 → 1033 test**. Đã kiểm tra trực quan overflow + căn số.

================================================================================
END OF CHANGELOG
================================================================================
