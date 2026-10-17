================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.66.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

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
[3.65.0] — Excel 2021 P4: View modes — Normal · Page Layout · Page Break
================================================================================

FEATURE · 3 chế độ xem (View tab + status bar)
  · **Normal** · **Page Layout** · **Page Break Preview**; lưu
    `paw:sheet.viewMode`, khôi phục khi mở lại.
  · View tab thêm nhóm **Chế độ xem** với 3 nút (icon SVG); 2 nút status bar
    trước đây để trống đã được kích hoạt.
FEATURE · Page Layout
  · Trang trắng có viền + đổ bóng, nền xung quanh chuyển màu panel (theme-aware),
    phần ngoài vùng trang hiển thị rõ như Excel.
FEATURE · Page Break Preview
  · Overlay `#pageBreaks` (pointer-events:none) vẽ **khung vùng in** (nét đứt)
    + đường **ngắt trang** dọc/ngang theo 30 hàng × 10 cột.
  · Overlay nằm trên ô, không chặn chuột; cập nhật qua hook `H.renderPageBreaks`
    sau mỗi lần render; màu `--page-break-color` (light/dark).
OTHER
  · `sheet.core` thêm `state.viewMode`; `tests/sheet.view.test.mjs` (7 test).
  · Các mục P4 đã có từ trước: select-all corner, resize/autofit, gridline/freeze.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1001 → 1008 test**. Đã kiểm tra trực quan cả 3 chế độ.

================================================================================
END OF CHANGELOG
================================================================================
