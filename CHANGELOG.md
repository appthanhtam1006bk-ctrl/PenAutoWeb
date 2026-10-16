================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.30.2) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.31.1] — Test formula + xlsx (độ phủ cao) & sửa bug MEDIAN
================================================================================

FIX · formula — MEDIAN nhiễm dangling-else (bug thật)
  · `MEDIAN(1,3,2)` trả `#NUM!` do thiếu `{}` quanh `for` → `else` bám nhầm
    vào `if` bên trong ⇒ bỏ qua tham số vô hướng (chỉ range mới chạy).
  · Đã thêm `{}` → MEDIAN nhận cả giá trị vô hướng lẫn range.
    (MODE không bị vì đã có `{}`.)

TEST · core/table/formula.js — tests/table.formula.test.mjs (+52)
  · 82 hàm + toán tử + độ ưu tiên + tham chiếu (ô/tuyệt đối/sheet/named range)
    + vùng + mảng hằng `[..;..]` + lỗi (#DIV/0!, #NAME?, #N/A, #VALUE!, #NUM!).
  · Nhóm: Toán (SUM/AVERAGE/MIN/MAX/COUNT*/ROUND*/GCD/LCM/MEDIAN/MODE/
    SUMPRODUCT/PI/RAND) · Chuỗi (LEFT/MID/FIND/SEARCH/SUBSTITUTE/REPLACE/
    VALUE/CHAR/CODE/TEXT/TEXTJOIN/REGEX*) · Logic (IF/IFS/AND/OR/NOT/XOR/
    IFERROR/IFNA/IS*) · Tra cứu (VLOOKUP/HLOOKUP/INDEX/MATCH/ROW/COLUMN) ·
    Tổng hợp điều kiện (COUNTIF/COUNTIFS/SUMIF/AVERAGEIF) · Mảng (SEQUENCE/
    TRANSPOSE/FLATTEN/UNIQUE/SORT/FILTER/ARRAY_CONSTRAIN) · Ngày · parse/
    cache/extractDependencies/listFunctions/isErrTolerant.

TEST · core/table/xlsx.js — tests/table.xlsx.test.mjs (+13)
  · Polyfill `DOMParser` tối giản (giải mã entity như browser) để chạy được
    trong Node. Round-trip writeXLSX → readXLSX: giá trị (chuỗi/số/boolean/
    công thức/entity) · nhiều sheet + activeSheet · mergeCells · format
    (bold + nền) · validation (list + number) · lưới 1000 ô · onProgress ·
    cap `maxUncompressed` · buffer rác.

COVERAGE (line): formula.js 24 → 93.6 (functions 99) · xlsx.js 10.5 → 77.8
  (functions 88). Tổng functions 21.9 → 29.3.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error · 482/482 test.

================================================================================
[3.31.0] — Khôi phục index `a[i]` + bộ test tổng lực control/exception/Sheet
================================================================================

FIX · evaluator — index `a[i]` (hỏng từ trước, bug thật)
  · Thêm postfix index `a[i]`, `a[i][j]` + `.prop`/`.method()` sau index.
  · Khôi phục "Phần tử mảng [i]" (`set/from array_index`) — trước luôn lỗi parse.
  · BACKWARD-COMPAT: `x[i]` trước là lỗi cú pháp ⇒ không phá biểu thức hợp lệ.

TEST · tests/vm.control.test.mjs (+65) + evaluator (+4)
  · CHẠY scenario thật qua VM: If · ForEach · While · Break/Continue · Call
    (kể cả đệ quy) · Return · Throw · Try/Catch · Retry (mọi mode); lồng sâu,
    lặp 1000 vòng, biến đa tầng + toán, đọc/ghi Bảng tính lẻ + nhóm.

COVERAGE: vm.js 17.8 → 51.8 · evaluator 80.7 → 87.8 · addr 28 → 96 ·
  lookup 30 → 54 · workbook 38 → 53.

XÁC MINH: check-all PASS · eslint 0 error · 417/417 test.

================================================================================
[3.30.3] — Dọn dead-code (đã xác minh) + tài liệu nợ kỹ thuật
================================================================================

CLEANUP · xoá 10 leftover chết (không đổi hành vi): vm.deepClone ·
  actions.batchIsVisible/isCE×2/dlgEsc · CDPWeb.buildScrollIntoViewExpr +
  parseModifiers · designer.log.LOG_RENDER_BATCH_MS · input.getSeqObj ·
  try.NUMERIC · if.tipMap. Warning 198 → 188.
DOCS · docs/TECH_DEBT.md (mới).
XÁC MINH: check-all PASS · eslint 0 error · 348/348 test.

================================================================================
END OF CHANGELOG
================================================================================
