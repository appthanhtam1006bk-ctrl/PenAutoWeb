================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.65.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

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
[3.64.0] — Excel 2021 P6: Status bar — chế độ · AutoCalculate · zoom SVG
================================================================================

FEATURE · Chế độ (trái)
  · `updateStatusMeta` hiển thị **“Nhập”** khi đang sửa ô và trả về
    `SHEET_READY_TEXT` khi kết thúc; không ghi đè thông báo trạng thái khác.
FEATURE · AutoCalculate (phải)
  · Thống kê vùng chọn theo Excel: **Trung bình · Đếm · Tổng** (mặc định),
    bật thêm **Nhỏ nhất / Lớn nhất**.
  · **Chuột phải** vào vùng thống kê mở menu tick chọn (icon check SVG) +
    “Tắt thống kê”; lưu `paw:sheet.autocalc`; Escape/click ngoài để đóng.
  · `formatStats()` tách riêng (pure) để test; chỉ hiện thống kê có dữ liệu
    (vùng text chỉ hiện “Đếm”).
FEATURE · Zoom (phải)
  · Nhóm zoom tĩnh kiểu Excel: **−** · slider 50–200% · **+** · `100%`
    (click % để đặt lại 100%); icon **SVG** (bỏ chèn động + emoji 🔍 cũ).
  · Lưu `paw:sheet.zoom`, khôi phục khi mở lại; bước 10%.
FEATURE · View shortcuts
  · 3 nút view (Normal active; Page Layout/Page Break disabled — thuộc P4)
    đúng vị trí Excel 2021; giữ meta bảng tính ở cuối (app-specific, tooltip).
OTHER
  · `tests/sheet.statusbar.test.mjs` (9 test).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **992 → 1001 test**. Đã kiểm tra trực quan (view + zoom + menu).

================================================================================
END OF CHANGELOG
================================================================================
