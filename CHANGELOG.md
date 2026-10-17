================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.67.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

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
[3.66.0] — Excel 2021 P5: Sheet tabs — 4 nút cuộn SVG · Tab Color · bỏ close
================================================================================

FEATURE · Thanh tab
  · **4 nút cuộn** kiểu Excel (về đầu · trái · phải · đến cuối), icon **SVG**;
    disable đúng theo vị trí cuộn (first/left ở đầu, right/last ở cuối).
  · Nút **thêm sheet** chuyển sang icon **SVG** (trang + dấu cộng).
  · Bỏ nút **✕ close** trên từng tab (Excel không có); xoá sheet vẫn qua
    chuột phải → “Xóa sheet”.
FEATURE · Tab Color
  · Chuột phải tab → **Màu tab** → palette 10 màu Excel + “Không màu”
    (swatch tròn/vuông, icon palette SVG).
  · Màu lưu ở `sheet.tabColor`, render thành thanh màu dưới tab
    (`data-tab-color` + `--tab-color`); giữ qua `normalizeWorkbook`.
  · `setActiveTabColor()` push history + markDirty + render.
OTHER
  · `tests/sheet.tabs.test.mjs` (6 test: cấu trúc, bỏ close, màu tab,
    context menu, nav state, persistence).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1008 → 1014 test**. Đã kiểm tra trực quan tab bar + 3 tab màu.

================================================================================
END OF CHANGELOG
================================================================================
