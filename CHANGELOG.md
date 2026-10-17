================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.81.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.82.0] — Excel 2021 P2e: Number format + Insert/Delete Cells dropdown
================================================================================

FEATURE · Number format (Home · Number)
  · Select **numFormat** thật: General · Number · Currency · Percentage ·
    Thousands; nút **$** áp dụng Currency (₫).
  · `applyNumberFormat` hiển thị đúng: **percent** (×100 + %), **comma**
    (phân cách vi-VN), **currency** (số + “₫”), decimals; preset áp dụng theo
    nhóm sheet (qua `applyFormat`).
  · `renderToolbarState` đồng bộ select theo định dạng ô đang chọn.
FEATURE · Insert/Delete Cells dropdown (Home · Cells)
  · Split **Chèn**: main = chèn hàng trên; mũi tên: Chèn ô (dời phải/xuống),
    Chèn hàng trên/dưới, Chèn cột trái/phải.
  · Split **Xóa**: main = xóa hàng; mũi tên: Xóa ô (dồn trái/lên), Xóa hàng,
    Xóa cột.
  · Dùng lại các handler `insCells*/delCells*/insRow*/delRows…` sẵn có.
OTHER
  · `tests/sheet.ribbonmenus.test.mjs` (7 test, gồm runtime applyNumberFormat).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1086 → 1093 test**. Đã kiểm tra trực quan Number + Insert dropdown.

================================================================================
[3.81.0] — Excel 2021 P2d: Clear + Merge dropdown
================================================================================

FEATURE · Clear split button (Home · Editing)
  · Nút **Xóa** (eraser) + mũi tên: **Xóa tất cả** (nội dung + định dạng + viền
    + chú thích) · **Xóa định dạng** (+viền) · **Xóa nội dung** ·
    **Xóa chú thích**.
  · Module mới `src/ui/sheet.clear.js`: quét đa vùng chọn, 1 entry undo, toast
    số ô, `invalidateFormulaCache` + render.
FEATURE · Merge split button (Home · Alignment)
  · Nút chính **Gộp ô & căn giữa** (merge + center); mũi tên mở: **Gộp ô &
    căn giữa** · **Gộp ô** · **Gộp ngang** · **Bỏ gộp ô**.
  · Bổ sung `mergeAcrossSelection()` (gộp từng hàng trong vùng chọn).
  · `openMergeMenu`/`openClearMenu` dùng context menu hiện có; thêm handler
    `mergeCenter/mergeCells/mergeAcross/unmergeSel` và `clearAll/clearFormats/
    clearContents/clearComments`.
OTHER
  · `tests/sheet.clear.test.mjs` (6 test).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1080 → 1086 test**. Đã kiểm tra trực quan Clear dropdown.

================================================================================
[3.80.0] — Excel 2021 P2c: Fill dropdown thật
================================================================================

FEATURE · Fill split button (Home · Editing)
  · Thay nút “Điền” disabled bằng **split button**: main = Fill Down (Ctrl+D),
    mũi tên mở dropdown.
  · Dropdown: **Xuống** (Ctrl+D) · **Sang phải** (Ctrl+R) · **Lên** ·
    **Sang trái** · **Series…** · **Flash Fill** (Ctrl+E), icon SVG mũi tên.
  · Bổ sung `fillSelectionFromBottom()` (up) và `fillSelectionFromRight()`
    (left) dùng `applyFill` với `dir: "up"/"left"` (đã hỗ trợ sẵn).
  · `openFillMenu(anchor)` dùng context menu hiện có; `handleContextCmd`
    thêm `fillDown/fillRight/fillUp/fillLeft`.
OTHER
  · `tests/sheet.fill.test.mjs` (4 test); cập nhật `sheet.excel2021`.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1076 → 1080 test**. Đã kiểm tra trực quan dropdown Fill.

================================================================================
END OF CHANGELOG
================================================================================
