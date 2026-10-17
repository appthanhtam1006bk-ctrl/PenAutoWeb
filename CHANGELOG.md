================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.84.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.85.0] — Excel 2021 P2h: Page Layout (margins/orientation/paper/print area)
================================================================================

FEATURE · Page Setup (Page Layout tab)
  · Nhóm mới: **Lề** (Normal 1.9cm · Wide 2.5cm · Narrow 0.6cm) ·
    **Hướng** (Portrait/Landscape) · **Khổ giấy** (A4/A3/Letter) ·
    **Vùng in** (đặt từ vùng chọn / xóa / hiện vùng hiện tại).
  · Lưu theo sheet: `pageSetup { orientation, paper, margins{top,right,bottom,left} }`
    + `printArea`; `normalizeWorkbook` điền mặc định A4 portrait/19mm.
  · Module mới `src/ui/sheet.pagelayout.js`; menu dùng `showContextMenu` với
    item `run` (hỗ trợ callback, không cần thêm case dispatcher).
FEATURE · In
  · `doPrint` tạo `<style id="printPageStyle">@page { size …; margin … }</style>`
    theo pageSetup và chỉ in trong **printArea** (nếu có).
OTHER
  · `tests/sheet.pagelayout.test.mjs` (4 test).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1103 → 1107 test**. Đã kiểm tra trực quan tab Page Layout + Margins.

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
END OF CHANGELOG
================================================================================
