================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.108.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.110.1] — FIX NotFoundError khi render gỡ ô đang sửa (blur handler)
================================================================================

FIX · `Uncaught NotFoundError: Failed to execute 'remove' on 'Element'`
  · Nguyên nhân: `renderCells()` gỡ các `.cell` cũ từng node một. Nếu ô đầu
    tiên bị gỡ đang chứa input editor đang focus, trình duyệt bắn `blur`
    NGAY GIỮA `removeChild`; handler blur gọi `H.commitEdit()` → `render()`
    lồng nhau dời/gỡ tiếp các node còn lại → `removeChild` của vòng ngoài
    không còn thấy node là con → ném NotFoundError kèm gợi ý
    "Perhaps it was moved in a 'blur' event handler?".
  · Sửa `ui/sheet.render.js`:
    – Thêm cờ `replacingCells` bật/tắt trong `try/finally` quanh lúc thay
      cụm ô; blur của editor bỏ qua khi cờ bật → không commit/render lồng
      nhau giữa chừng (phiên sửa vẫn nguyên, input được dựng lại sau render).
    – Gỡ node kiểm tra `parentNode` trước `removeChild` (không gọi `remove()`
      trần), an toàn cả khi node đã bị gỡ bởi thao tác khác.
  · Không đổi hành vi người dùng: blur thật (click ra ngoài) vẫn commit như cũ.

TOOLING · smoke-chrome: probe Sheet IDE mở editor tại A1 rồi gọi `render()`
  — phải trả `editorBlurRender: ok`, `editorKept: true` (đã xác nhận FAIL đúng
  lỗi gốc khi tạm gỡ cờ).

TEST · `tests/sheet.render.blurguard.test.mjs` (mới, 4): cờ tồn tại, bật/tắt
  trong try/finally, gỡ node kiểm tra `parentNode`, blur có guard.

DOCS · README v3.110.1 · CHANGELOG giữ 3 bản gần nhất.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK · **1658/1658 test** · smoke-chrome PASS (core, gồm repro editor).

================================================================================
[3.110.0] — FIX Enter ở thanh công thức nhập lặp công thức xuống ô dưới
================================================================================

FIX · Enter không kết thúc công thức ở B1 mà copy công thức xuống B2
  · Nguyên nhân: `commitFormulaBar()` ghi giá trị vào ô đang chọn, gọi
    `setSelection(r+1, c)` rồi `render()`. Thanh công thức khi đó vẫn giữ text
    cũ (render bỏ qua vì `activeElement === fbValue`). Khi blur xảy ra ngay
    sau đó (render/dời ô hoặc người dùng bấm chuột), handler `blur` đọc
    `state.selection.focus` — nay đã là ô DƯỚI — thấy khác nội dung thanh
    công thức nên ghi tiếp công thức vào ô mới → công thức xuất hiện ở cả B1
    và B2, con trỏ như vẫn đang sửa.
  · Sửa trong `ui/sheet.edit.js`:
    – Chốt `_fbCell` (ô đích) ngay khi thanh công thức nhận focus / nhận
      input; Enter, Esc và blur đều dùng ô này, không dùng ô đang chọn.
    – `commitFormulaBar()` xoá `_fbCell` sau khi ghi, dời con trỏ xuống đúng
      một hàng và **làm mới thanh công thức** (`renderFormulaBar(true)`) theo
      ô mới → không còn text cũ treo lại.
    – Blur sau Enter/Esc thấy `_fbCell = null` nên không ghi gì; blur khi
      người dùng bấm sang ô khác vẫn ghi về ô GỐC (đúng Excel).
    – Tách handler thành `onFbFocus` / `onFbInput` / `onFbBlur` (export để
      test runtime).
  · `renderFormulaBar(force)` — cho phép buộc làm mới nội dung dù thanh công
    thức đang giữ focus.

TEST · `tests/sheet.formulabar.commit.test.mjs` (mới, 6) — Enter ghi đúng B1
  rồi dời xuống B2 + thanh công thức làm mới; blur sau Enter KHÔNG ghi B2
  (hồi quy lỗi gốc); blur khi bấm sang ô khác ghi về ô gốc; blur không phiên
  sửa không ghi; Esc hủy sạch; Enter khi sửa trong ô cũng chỉ ghi 1 ô.

DOCS · README v3.110.0 · CHANGELOG giữ 3 bản gần nhất.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK (76.21/65.66/63.93) · **1654/1654 test** · smoke-chrome PASS (core).

================================================================================
[3.109.0] — FIX Thao tác dữ liệu giữa 2 sheet: toàn cột/toàn hàng + tên sheet không phân biệt hoa thường
================================================================================

FIX · VLOOKUP/COUNTIF/SUM… giữa hai bảng ở hai sheet không tính được
  · Nguyên nhân 1: chưa hỗ trợ tham chiếu TOÀN CỘT / TOÀN HÀNG — công thức
    chuẩn `=VLOOKUP(A2,DanhMuc!A:B,2,0)` trả `#VALUE!`/`#PARSE!`.
  · Nguyên nhân 2: tên sheet phân biệt hoa thường (`danhmuc!A1` khi sheet tên
    `DanhMuc` → `#REF!`), trong khi Excel không phân biệt.
  · Nguyên nhân 3: cache kết quả công thức không bị vô hiệu khi ô nguồn đổi
    (`DepGraph.invalidate` đòi `cache instanceof Map`, thực tế là `LRUMap`).

FEATURE · `core/table/formula.js` — tham chiếu toàn cột / toàn hàng
  · `A:B`, `$A:$B`, `Sheet2!A:B`, `'Bán hàng'!C:E`; `1:1`, `$1:$3`,
    `Sheet2!1:3` (`Sheet2!3` là hàng tuyệt đối nguyên). Biên vùng lấy theo
    `ctx.getSheetBounds` (kích thước sheet đang dùng) — không lặp 1.048.576 hàng.
  · `rangeEndpoint` + `RangeEndpoint` typedef: phân loại từng vế thành cell/col/
    row, vế khác loại → `#VALUE!` (giống Excel).
  · `extractDependencies`: phụ thuộc toàn cột/toàn hàng dùng biên OOXML tối đa
    (1.048.576 × 16.384) để depgraph giữ mức range-level.

FIX · `core/table/lookup.js` · `workbook.js` · `depgraph.js`
  · `lookupSheet`/`findSheet` so khớp tên KHÔNG phân biệt hoa thường (cả map
    cũ lẫn mảng `sheets`); cache key + dependency key dùng tên chuẩn hoá theo
    workbook → `=danhmuc!D:D` và `DanhMuc!D:D` cùng một kết quả, cùng một cache.
  · ctx của `resolveCellValue` thêm `getSheetBounds(sheet)`.
  · `DepGraph.invalidate/invalidateMulti` kiểm tra `cache.delete` (duck typing)
    thay vì `instanceof Map` → sửa ô nguồn buộc tính lại công thức phụ thuộc.

FIX · `ui/sheet.core.js` — ctx tính công thức có `getSheetBounds`
  · Cả `computeCell` (render) lẫn `evalCfFormula` (định dạng có điều kiện) đều
    cung cấp kích thước sheet qua `findSheet`, nên toàn cột/toàn hàng hoạt
    động trên đường UI thật, không chỉ core.

FIX · `ui/sheet.clipboard.js` · `sheet.render.js` — cut/copy chéo sheet
  · `state.copyRange`/`state.cutRange` mang thêm `sheet` của vùng nguồn.
  · Dán khi đang có cut → chỉ xoá đúng sheet nguồn (`clearCutSource` dùng
    `findSheet(cr.sheet)`), không xoá nhầm sheet đang xem.
  · Viền nét đứt cut/copy chỉ vẽ trên sheet sở hữu vùng đó.

TEST · +28 test (1620 → 1648)
  · `tests/table.xsheet.lookup.test.mjs` (mới, 11): VLOOKUP `A:B`/`$A:$B` trên
    workbook thật, tên sheet sai hoa thường, COUNTIF/SUM/INDEX-MATCH toàn cột,
    sửa ô nguồn → tính lại, dependency sai hoa thường, depgraph + cache.
  · `tests/sheet.clipboard.ui.test.mjs` (mới, 4): vùng copy/cut mang `sheet`,
    xoá đúng sheet nguồn, render chỉ tô sheet nguồn.
  · `tests/table.formula.multisheet.test.mjs` (+10): toàn cột/toàn hàng, biên
    dependency, ctx không có `getSheetBounds` vẫn an toàn.
  · `tests/sheet.multisheet.ui.test.mjs` (+3): `computeCell` thật với VLOOKUP
    toàn cột chéo sheet, tên sheet sai hoa thường, sửa dữ liệu nguồn.

DOCS · README v3.109.0 · STRUCTURE (không đổi module) · TECH_DEBT ghi giới hạn
  chèn/xoá hàng·cột chưa dời `A:B`/`1:1` trong công thức.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK (76.02/65.64/63.66) · **1648/1648 test** · smoke-chrome PASS (core).

================================================================================

================================================================================
END OF CHANGELOG
================================================================================
