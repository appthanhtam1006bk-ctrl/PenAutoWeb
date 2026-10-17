================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.68.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.69.0] — Excel 2021 P0: Typography & grid metrics
================================================================================

FEATURE · Số đo chuẩn Excel 2021
  · Cột mặc định **64px**, hàng mặc định **20px** (trước 110/26).
  · Header: hàng **36px**, cột **22px** (trước 52/26).
  · Ô: **Calibri 11pt (14.67px)**, line-height 18px, padding 1px 5px
    (vừa đúng hàng 20px).
  · UI: **Segoe UI 12px**; formula bar dùng **Calibri** (Name Box 13px,
    thanh công thức 14px) thay monospace.
  · Ribbon label 10px (nút + nhóm) thay 9/9.5px.
FEATURE · Autofit
  · Công thức ước lượng chiều cao hàng cập nhật theo font mới:
    18px/dòng + 2px, đo theo 7.2px/ký tự (một dòng ≈ 20px).
OTHER
  · `tests/sheet.p0.test.mjs` (5 test).
  · Ghi nhận còn lại: text dài **tràn sang ô trống** (Excel) chưa làm — hiện
    clip trong ô; sẽ xử lý ở P4 cùng overflow/grid.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1023 → 1028 test**. Đã kiểm tra trực quan sheet + formula bar.

================================================================================
[3.68.0] — Excel 2021 P7c: KeyTips cấp tab (Alt)
================================================================================

FEATURE · KeyTips
  · Nhấn **Alt** → hiện badge chữ cái vàng trên từng tab (Excel 2021):
    File F · Home H · Insert N · Page Layout P · Formulas M · Data A ·
    Review R · View W · Help Y · PenAutoWeb B.
  · Gõ chữ cái → mở tab tương ứng (File mở Backstage); Escape / Alt lần nữa /
    click ra ngoài để đóng. Badge màu vàng Excel (#f2c80f).
  · Bàn phím xử lý ở **capture phase** để không lọt vào phím tắt bảng tính;
    Alt keyup `preventDefault` tránh menu trình duyệt.
  · Module mới `src/ui/sheet.keytips.js` (map tab → keytip, show/hide/activate).
  · Help thêm dòng phím tắt **Alt**.
OTHER
  · `tests/sheet.keytips.test.mjs` (6 test: map duy nhất, CSS, wiring, runtime).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1017 → 1023 test**. Đã kiểm tra trực quan badge trên 10 tab.

================================================================================
[3.67.0] — Excel 2021 P7b: Mini toolbar render từ Command Registry
================================================================================

FEATURE · Command Registry mở rộng
  · `renderMiniToolbar(container)` render các lệnh `excelTab: "mini"` theo
    nhóm + `order`, tự chèn `.mini-sep` giữa nhóm; hỗ trợ `miniText`, `bar`
    (thanh màu chữ/nền).
  · `runCommand(id, arg)` truyền **button** cho handler (màu chữ/nền/viền cần
    anchor popup) — backward-compatible với lệnh không tham số.
FEATURE · Mini toolbar (chuột phải ô)
  · 20 lệnh đăng ký trong `sheet.interaction.js` với group Excel: Clipboard ·
    Font · Colors · Alignment · Merge · Number · Clear.
  · Bỏ `runMiniCmd` switch + markup hardcode; click → `runCommand(data-mini, btn)`
    rồi refresh trạng thái active/thanh màu.
  · Thay emoji cũ (📥 ✂ 📋 ▨) bằng **SVG currentColor** (paste/cut/copy/fill).
  · Giữ nguyên hành vi: giữ vùng chọn khi bấm (mousedown guard), màu/viền mở
    popup đúng anchor, mini toolbar hiện/ẩn cùng context menu.
OTHER
  · Cập nhật `tests/sheet.contextmenu.test.mjs` + thêm 3 test trong
    `sheet.commands` (20 lệnh mini, render group/sep, truyền arg).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1014 → 1017 test**. Đã kiểm tra trực quan mini toolbar.

================================================================================
END OF CHANGELOG
================================================================================
