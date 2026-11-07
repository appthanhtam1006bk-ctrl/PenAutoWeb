================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.103.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.106.0] — Excel 2021: Tables (ListObject) — tham chiếu có cấu trúc + Table Tools + .xlsx
================================================================================

FEATURE · `core/table/tables.js` (mới) — model bảng thuần, không DOM
  · ListObject: name (duy nhất workbook, không khoảng trắng, không giống địa chỉ
    ô), ref, headerRowCount, totalsRowCount, columns[{name,fn}], style (9 id
    OOXML thật), showRowStripes/ColumnStripes/FirstColumn/LastColumn/FilterButton.
  · CRUD: createTable (chống chồng lấn + tên cột từ header, tự đánh số khi trùng),
    removeTable, renameTable (VIẾT LẠI mọi công thức tham chiếu bảng), resizeTable,
    syncTableColumnNames, shiftTablesForSheet (chèn/xóa hàng·cột — bảng mất hết
    dữ liệu thì gỡ), bakeTableFormats (Convert to Range).
  · THAM CHIẾU CÓ CẤU TRÚC: `Table1` (body) · `Table1[Cột]` · `[#All]/[#Headers]/
    [#Data]/[#Totals]` · `[@Cột]`/`[[#This Row],[Cột]]` · span `[[A]:[B]]` ·
    chéo sheet `'Bán hàng'!Table1[Cột]`. Nở về A1 TRƯỚC khi parse (pre-pass tại
    cả 4 chỗ gọi evaluateFormula/extractDependencies). Bảng/cột không tồn tại →
    `#REF!`; `@` ngoài bảng → `#VALUE!`; tên cột chứa ký tự đặc biệt escape `'`.
    Giữ nguyên chuỗi "…" và array literal `[1,2;3,4]`.
  · `expandStructuredRefs(..., onlyTable)`: chỉ nở tham chiếu của MỘT bảng —
    dùng khi Convert to Range để đóng băng ref bảng đó về A1, giữ bảng khác.

FEATURE · `core/table/formula.js` — hàm SUBTOTAL + error literal
  · SUBTOTAL(1..11 / 101..111, …): average/count/counta/max/min/product/stdev/
    stdevp/sum/var/varp; lan truyền lỗi. (101+ chưa bỏ hàng ẩn — engine không
    thấy hàng ẩn; ghi chú TECH_DEBT.)
  · Tokenizer nhận error literal `#REF! #VALUE! #DIV/0! #NAME? #N/A #NUM!
    #NULL! #PARSE! #CIRCULAR!` → `=IFERROR(#REF!,0)` hợp lệ.

FEATURE · `core/table/workbook.js` + `lookup.js` + `depgraph.js`
  · createSheet thêm `tables: []`; normalizeWorkbook idempotent (lọc bảng hỏng,
    điền id/style/flags mặc định) — workbook cũ không bảng vẫn chạy.
  · resolveCellValue + computeCell + evalCfFormula nở structured ref trước eval;
    depgraph extractDependencies trên ref đã nở → sửa ô trong bảng kích hoạt
    tính lại công thức ngoài bảng.

FEATURE · `core/table/xlsx.js` — round-trip `.xlsx` (OOXML tableParts)
  · Ghi `xl/tables/tableN.xml` (table/autoFilter/tableColumns/totalsRowFunction/
    tableStyleInfo) + `<tableParts>` trong worksheet + rels + Content_Types.
  · Đọc tablePart → relationship → table.xml → model bảng (displayName, ref,
    header/totals, columns, style, flags).

FEATURE · `ui/sheet.tables.js` (mới) + tab ngữ cảnh "Bảng"
  · Ctrl+T / Insert ▸ Bảng / Home ▸ Format as Table → dialog Tạo bảng (đoán
    vùng chọn + "có hàng header" theo dữ liệu).
  · Tab Table Tools hiện khi chọn ô trong bảng (nhường chart/ảnh): đổi tên bảng,
    6 checkbox (Header/Total/Banded Rows/Cột đầu/Cột cuối/Nút lọc), hàm Total
    cho cột đang chọn, Kiểu bảng (9 style), Đổi vùng, Chuyển thành vùng, Xóa bảng.
  · Total Row: nhãn "Total" + SUBTOTAL mặc định sum cho cột số cuối; đổi hàm
    từng cột. Banded rows/cols + first/last column vẽ bằng CSS chèn TRƯỚC
    formatStyle (định dạng tay luôn thắng).
  · Auto-expand: gõ ô ngay dưới (không Total) / ngay phải bảng → bảng tự nở.
    Sửa ô header → đồng bộ tên cột. Chèn/xóa hàng·cột → shiftTablesForSheet.
  · Convert to Range: nướng style vào formats + đóng băng structured ref của
    bảng về A1 rồi gỡ bảng. Delete Table: xóa cả dữ liệu.
  · AutoFilter dùng chung với sheet (attach khi tạo, detach khi gỡ/chuyển).

TEST · +84 test (1480 → 1564)
  · `tests/table.tables.test.mjs` (mới, 44): CRUD/validation, parts/lookup,
    rename/resize/sync, shift, structured refs đủ loại + lỗi + escape, bake,
    rewrite, onlyTable (Convert).
  · `tests/table.tables.integration.test.mjs` (mới, 14): normalize idempotent,
    resolveCellValue + depgraph + rename xuyên sheet, SUBTOTAL đủ mã + lỗi.
  · `tests/table.formula.test.mjs` (+8): error literal parse/eval/IFERROR,
    array literal giữ nguyên, SUBTOTAL trong listFunctions.
  · `tests/table.xlsx.test.mjs` (+6): round-trip tableParts.
  · `tests/sheet.tables.test.mjs` (mới, 20): HTML panel + CSS + module + wiring
    (Ctrl+T, render hook, edit hook, 4 shift calls, help).
  · Cập nhật sheet.contextual/insert/styles tests theo hành vi mới.
  · Kiểm thử TƯƠNG TÁC thật trong Chromium headless (21 checks): Ctrl+T → tạo
    → AutoFilter → tab ctx → banding → Total Row → đổi tên (rewrite công thức)
    → Convert (ref→A1 + bake) → Delete → auto-expand. ALL PASS.
TOOLING · kịch bản screenshot `table` + baseline (19 PNG).
DOCS · README/CHANGELOG giữ 3 bản · STRUCTURE §table/ + §ui/ · TECH_DEBT P11.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK (75.78/65.10/63.06) · **1564/1564 test** · screenshot table 0.00%.

================================================================================
[3.105.0] — Excel 2021: Conditional Formatting ĐẦY ĐỦ (9 kiểu + Manage Rules + .xlsx)
================================================================================

FEATURE · `core/table/condformat.js` — nhân logic thuần, không DOM
  · Đủ 9 kiểu theo OOXML `ST_CfType`: `cellIs` (13 toán tử, gồm between/notBetween/
    contains/beginsWith/endsWith/empty/notEmpty) · `contains` · `custom` · `top10`
    (rank/percent/bottom) · `average` (trên/dưới, theo σ population, equalAverage) ·
    `duplicate`/`unique` · `dataBar` · `colorScale` · `iconSet`.
  · `rangeStats` (min/max/avg/sd + mảng đã sắp xếp, bỏ ô trống và lỗi `#…`),
    `percentile` (PERCENTILE.INC), `resolveThreshold` (auto/min/max/num/percent/
    percentile/formula qua hooks), `barSpan` (trục 0 khi dải có số âm),
    `scaleColorFor`, `iconIndexFor` (`gte:false`, `reverse`), `describeCond`.
  · 18 bộ `ST_IconSetType` + ngưỡng mặc định Excel (0/33/67 · 0/25/50/75 ·
    0/20/40/60/80).
  · `shiftFormulaRefs(expr, dRow, dCol)`: Excel neo công thức rule "custom" theo ô
    ĐẦU TIÊN của vùng rồi dịch tham chiếu tương đối cho từng ô đang xét; `$` giữ
    nguyên; không đụng chuỗi `"…"`, tên hàm (`LOG10(`), số (`1E1`); dịch vượt biên
    → `#REF!`.

FEATURE · `ui/sheet.condformat.js` (tách từ `sheet.cells.js`) — dialog Excel
  · "Quản lý định dạng có điều kiện": danh sách rule (số thứ tự ưu tiên, preview
    chip/thanh/thang/icon, phạm vi, mô tả), Lên/Xuống/Sửa/Xoá, checkbox
    "Dừng nếu đúng"; rule mới luôn đặt trên cùng.
  · Bộ soạn rule theo từng kiểu: toán tử + 2 giá trị (between), chuỗi, công thức,
    Top/Bottom + %, trên/dưới trung bình + σ, trùng/duy nhất, màu thanh + cfvo
    min/max, thang 2–3 điểm + preset, bộ icon + ngưỡng từng bậc + preview, hộp
    định dạng (B/I/U/S, màu chữ, màu nền, "Không nền" — chọn màu nền lại thì bỏ).
  · Thống kê vùng chạy live khi soạn (số · min · max · TB).

FEATURE · `ui/sheet.core.js` + `ui/sheet.render.js` — vẽ thật lên ô
  · `conditionalDecorForCell` trả `css` (gradient data bar, nội suy màu color
    scale, màu/đậm rule kiểu cũ) + `icon` (bậc + bộ) + `hideValue`.
  · Ưu tiên = thứ tự mảng: rule đầu ghi declaration CUỐI trong style inline nên
    thắng; `stopIfTrue` dừng xét rule bên dưới (đúng Excel).
  · `beginCfPass()` + cache thống kê theo `rule.id|range` → mỗi lượt vẽ chỉ tính
    dải một lần.
  · Icon set vẽ bằng `<span class="cf-icon">` + SVG màu hoá (không emoji).

FEATURE · `core/table/xlsx.js` — round-trip `.xlsx`
  · Đọc `<conditionalFormatting>` đủ 9 kiểu: `priority` → thứ tự mảng, `dxf` →
    style (font/fill/color), `cfvo` (kèm `gte="0"`), `text=` cho containsText/
    beginsWith/endsWith, top10, aboveAverage (stdDev/equalAverage), duplicate/
    unique, dataBar/colorScale/iconSet.
  · Ghi ra `<cfRule>` đúng loại + `formula` (SEARCH/LEFT/RIGHT cho rule chuỗi),
    dxf dedupe, giữ `priority`/`stopIfTrue`.

FIX · `barCss` — thanh dữ liệu hẹp gấp 10 lần (bo tròn `/100` thay vì `/10`);
  test hồi quy bám số % cụ thể.
FIX · `workbook.js` — rule custom nhận `(expr, ctx)` với `ctx.range` để lớp UI dịch
  tham chiếu; caller cũ kiểu 5 tham số của `getFormatsForCell` vẫn chạy.

TEST · 110 test mới
  · `tests/table.condformat.test.mjs` (mới, 64): phạm vi 0-based, kind map,
    numberize, rangeStats/percentile, resolveThreshold, compareCell, top/bottom,
    vs-average (2σ), duplicate, barSpan (trục 0), barCss, scaleColorFor,
    iconIndexFor, shiftFormulaRefs, CRUD workbook, getFormatsForCell (priority,
    stopIfTrue, statsFor, custom).
  · `tests/sheet.condformat.ui.test.mjs` (mới, 33): cầu nối vẽ (gradient 50%/100%,
    nội suy #000/#808080/#fff, icon bậc 0/2, rule `type:"cell"` cũ, ưu tiên trùng
    tính chất, stopIfTrue, DSL `{{ value > 3 }}`, `MOD(A1,2)=0` tự dịch, `$A$1>A1`,
    vùng sai cú pháp, `beginCfPass` đổi stats) + 18 bộ icon SVG + hộp Manage Rules
    chạy bằng DOM giả (thêm/sửa/xoá/lên/xuống/dừng) + assert wiring mã nguồn.
  · `tests/table.xlsx.test.mjs` +13 round-trip; `sheet.icons.test.mjs` và
    `sheet.prompt.test.mjs` trỏ lại assertion sang module CF mới (export SICON mở
    rộng, call site dialog CF).

TOOLING · Chrome thật
  · `tools/screenshots.mjs`: kịch bản `condformat` (4 rule cùng lúc trên 5 hàng) +
    baseline `screenshots/baseline/condformat.png` (đã xem ảnh: ô −5 đỏ đậm, thanh
    dữ liệu theo tỉ lệ, thang đỏ→xanh, 3 mũi tên đúng bậc).
  · `tools/smoke-chrome.mjs`: mở `src/ui/sheet.html` thật, nạp workbook + 2 rule,
    kiểm DOM có `linear-gradient` và `.cell .cf-icon svg` (gate core).
  · `smoke-chrome` recRoundtrip hết flaky: tab page bị ẩn nên timer debounce của
    content script bị Chrome giãn nhịp → chờ 2s + 250ms sau `rec.start`.

DOCS · README · CHANGELOG (rời 3.102.1) · `docs/TECH_DEBT.md` §10 P10 → ✅ (kèm
  phần còn thiếu: rule đa vùng, solid data bar/trục tuỳ chọn, quick-menu
  Highlight Cells) + §4e hai phát hiện mới (recorder mất input cuối khi dừng ghi,
  4 baseline lệch sẵn từ trước) · §5 smoke DOM CF · `docs/SCREENSHOTS.md` kịch bản
  mới + đếm baseline 18 · `sheet.help.js` bullet Home/Data.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK (75.59/64.53/62.65, baseline 73.98/62.30/60.48) · **1480/1480 test** ·
smoke-chrome PASS (core) 3/3 lần · screenshots: condformat 0.00% diff.
================================================================================

================================================================================
[3.104.0] — Excel 2021: tham chiếu ĐA SHEET (sửa engine) + chọn ô qua tab khác
================================================================================

FIX · `core/table/formula.js` — "bảng tính không tác động được qua 2 sheet"
  4 nhóm cú pháp trước đây đều sai (tái hiện bằng test trước khi sửa):
  · `S2!A1` (tên sheet trùng dạng địa chỉ ô) → `#PARSE!: trailing token`
  · `'Bán hàng'!A1` (tên có khoảng trắng/ký tự đặc biệt) → `#PARSE! at 0`
  · `SUM(Sheet2!A1:A2)` (vế phải kế thừa sheet) → `#REF!`
  · `SUM(Sheet1:Sheet3!A1)` (tham chiếu 3-D) → `#VALUE!`
  · Tokenizer: thêm token `QIDENT` + nhánh nháy đơn (`''` = một dấu nháy lồng).
  · Parser: `parsePrefix` gọi `parsePrimary` rồi `parseSheetQualified` — dấu `!`
    nối tiếp BIẾN CẾ bất kỳ, nên tên sheet dạng `S2` hay có dấu cách đều hợp lệ.
  · `parseInfix` (COLON) nhận diện 3-D ở cả hai dạng `Sheet1:Sheet3!A1` và
    `Sheet1!A1:Sheet3!A1`; `evalNode` "range" kế thừa sheet từ vế trái/phải.
  · `sheetBlockNames` + `evalRange3d`: nở khối theo THỨ TỰ sheet thật trong
    workbook (biên đảo được, không phân biệt hoa/thường), trả đối tượng range
    có `__data` + `valueOf`/`toString` → dùng trong SUM thì cộng dồn mọi sheet,
    dùng như MỘT giá trị thì lấy ô trên sheet CUỐI khối (đúng Excel).
  · `extractDependencies`: thêm mảng `threeD[]` (kết quả trả về đổi shape), sửa
    guard để `Sheet2!A1:A2` sinh range đúng sheet.
  · ctx mới `getSheetNames()` cấp ở `core/table/lookup.js` +
    `ui/sheet.core.js` (computeCell); caller cũ không có → `#REF!`, không nổ.
  · `core/table/depgraph.js`: export `sheetBlockNames(wb, a, b)` (bỏ sheet chỉ
    đọc); `_addFormula` nở khối 3-D theo thứ tự workbook qua `_addRangeDeps`
    mới — giữ nguyên ngưỡng `DEP_RANGE_THRESHOLD` (sửa ô trên sheet giữa khối
    → formula 3-D được đánh dấu bị ảnh hưởng).
  · `renameSheetRefs(expr, old, new)` (export mới) + `sheetTokenText`: đổi tên
    sheet giờ viết lại MỌI công thức chéo sheet (`renameSheet` trong
    `core/table/workbook.js`) — ref thường, tên bọc nháy, tên dạng địa chỉ
    (`S2`), và cả hai biên khối 3-D; không đụng chuỗi `"…"`, tên hàm, ô cùng
    hình dạng. Bọc/bỏ nháy đơn tự động theo tên mới.

FEATURE · `ui/` — chọn ô ở SHEET KHÁC khi đang nhập công thức (point mode)
  · `state.editing` mang thêm `sheet` (sheet gốc của ô đang sửa):
    `editingSheet()` + `commitEdit`/`cancelEdit` luôn ghi đúng Ô GỐC rồi quay về
    sheet đó — không bao giờ viết nhầm nháp xuống sheet đang xem.
  · `sheet.layout.switchSheet`: nháp là công thức (`isFormulaLike`) thì KHÔNG
    commit, giữ nháp + focus thanh công thức + toast hướng dẫn; giá trị thường
    vẫn commit như cũ. `mousedown` trên tab `preventDefault` khi đang soạn để
    không blur mất nháp.
  · `sheet.render` không hiện ô soạn thảo trên sheet lạ; `sheet.interaction`
    dùng `fbValue` khi `isCrossSheetPick()` nên click/kéo ô trên sheet khác chèn
    được tham chiếu (kể cả kéo mở rộng thành `Sheet2!A1:A9`).
  · `sheetRefToken` bọc nháy đơn khi tên không phải định danh; `refLabel`,
    `pickInsertRef`, `extractFormulaRefs`, `fxClassFor` hiểu tham chiếu chéo
    sheet (highlight chỉ khi ref thuộc sheet đang nhìn); thanh công thức hiển
    thị NHÁP khi đổi tab.
  · Autocomplete: gợi ý TÊN SHEET trước hàm (loại sheet đang active/ẩn/chỉ
    đọc), chèn `Sheet2!` hoặc `'Bán hàng'!`; `typingToken` Unicode-aware nên tên
    tiếng Việt có dấu hoạt động; sau dấu `!` chỉ còn gợi ý hàm; đồng bộ
    `state.editing.value` khi gõ/chèn từ thanh công thức.
  · Trợ giúp F1 ▸ "Công thức & hàm": thêm `'Bán hàng'!A1`, vùng 3-D, cách pick
    chéo sheet.

TEST · `tests/table.formula.multisheet.test.mjs` (mới, 33) +
       `tests/sheet.multisheet.ui.test.mjs` (mới, 16)
  · Engine: tokenizer/parser, vùng kế thừa sheet, 3-D (SUM/scalar/ctx cũ/cả
    sheet không tồn tại), `extractDependencies` (cells/ranges/threeD), depgraph
    nở khối Jan:Mar (Feb ảnh hưởng `Total!B1`, Apr thì không), đường UI thật qua
    `resolveCellValue` với workbook nhiều sheet.
  · UI: `sheetRefToken`/`refLabel`/`isCrossSheetPick`, thứ tự gợi ý sheet-trước-
    hàm + lọc sheet ẩn/chỉ đọc, `applyAutocomplete` chèn `Sheet2!` / `'Bán
    hàng'!` / `SUM(`, đồng bộ nháp khi pick, dây chuyền chuyển tab (giữ nháp,
    không blur, không hiện editor ở sheet lạ).
  · Hồi quy: `extractFormulaRefs`/`formulaCtxAt`/`cycleRefInInput` giữ tên sheet
    khi sửa tham chiếu; F4 không cắt tên `'My Sheet'!A1` tại `A1`; `&""` trên
    range 3-D không trả `[object Object]`.
DOCS · TECH_DEBT §10 (đa sheet đã xong; gỡ dòng cũ nói chart/ảnh "chưa kéo-thả"
  — đã làm ở v3.102.0) · README v3.104.0 · CHANGELOG giữ 3 bản gần nhất.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK · **1370/1370 test** · smoke-chrome PASS (core).

================================================================================
END OF CHANGELOG
================================================================================
