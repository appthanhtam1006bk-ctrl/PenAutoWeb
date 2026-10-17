================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.83.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.84.0] — Excel 2021 P1b: Tell-me search
================================================================================

FEATURE · Ô tìm lệnh/trợ giúp (góc phải ribbon)
  · `tellmeInput` + dropdown `tellmeResults`: gõ từ khoá → gợi ý lệnh.
  · Nguồn index: **Command Registry** (Data/PenAutoWeb) + **nút ribbon** (title)
    + **các mục Hướng dẫn**; chuẩn hoá tiếng Việt (bỏ dấu) khi tìm.
  · Điều hướng ArrowUp/Down, Enter chạy, Escape đóng; click ra ngoài/blur đóng;
    giới hạn 12 kết quả, hiển thị nhóm (Ribbon · nhóm / PenAutoWeb / Hướng dẫn).
  · Module mới `src/ui/sheet.tellme.js`; CSS `.tellme*` theme-aware.
OTHER
  · `tests/sheet.tellme.test.mjs` (6 test, gồm runtime `searchTellme`).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1097 → 1103 test**. Đã kiểm tra trực quan tìm “lọc”.

================================================================================
[3.83.0] — Excel 2021 P2f: Styles gallery (Cell Styles + Format as Table)
================================================================================

FEATURE · Cell Styles (Home · Styles)
  · `btnCellStyles` mở gallery: **Tốt/Xấu/Trung tính** (Good/Bad/Neutral) ·
    **Tiêu đề** (Title/Heading 1/2) · **Định dạng số** (Comma/Currency/Percent) ·
    **Normal** (xóa định dạng).
  · Preview màu/ký tự “Aa”; click áp dụng qua `applyFormat` (hỗ trợ nhóm sheet),
    đóng popup; Escape/click ngoài để đóng.
FEATURE · Format as Table (Home · Styles)
  · `btnFormatTable` mở gallery 4 kiểu: Blue/Green/Orange/Gray (preview 3 dải).
  · Áp dụng cho vùng chọn: header đậm + nền màu + căn giữa, banded rows, viền
    mảnh quanh ô; 1 entry undo; yêu cầu ≥ 2 hàng.
  · Module mới `src/ui/sheet.styles.js`; popup `.style-pop` theme-aware.
OTHER
  · `tests/sheet.styles.test.mjs` (4 test); cập nhật guard `sheet.excel2021`.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1093 → 1097 test**. Đã kiểm tra trực quan gallery Cell Styles.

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
END OF CHANGELOG
================================================================================
