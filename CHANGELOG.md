================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.105.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.108.0] — FIX Recorder: chọn tab đích sau SW idle + không mất input cuối khi Dừng
================================================================================

FIX · Ghi hành động (Bắt đầu/Dừng) không ghi được gì
  · Nguyên nhân: sau khi MV3 service worker bị Chrome cho ngủ rồi thức lại,
    `activeTabId` mất; `refreshActiveTab()` thấy tab active là trang extension
    nên trả null → `REC_START` gọi `chrome.tabs.get(Number(null))` = `tabs.get(0)`
    → lỗi "No matching signature" và cả Ghi lẫn Bắt đầu đều không có tab đích.
  · Thêm `platform/chrome/tabTarget.js` (thuần, không gọi `chrome.*`):
    `isUsableTabUrl` lọc tab web; `pickUsableTab` chọn preferred → active →
    lastAccessed lớn nhất → tab web đầu tiên.
  · `background.js` nhớ tab đích vào `chrome.storage.session` (`paw:activeTab`),
    khôi phục khi SW khởi động lại, cập nhật qua `tabs.onActivated/onRemoved`;
    `refreshActiveTab()` fallback sang `pickUsableTab` thay vì trả null.
  · `REC_START`: chặn `tabId` không nguyên/dương (fallback tab web hiện có);
    arm thất bại thì xoá `recSession` đã tạo để không kẹt "Đang có phiên ghi";
    lỗi trong catch cũng dọn session.
  · `content/recorder.js`: `stop()` flush mọi `input` còn trong debounce 200ms và
    trả qua response `CS_ACTION`; `background.js` nối các event flush vào
    `recSession` trước khi đóng phiên → gõ rồi bấm Dừng ngay không mất bước.
  · Nhớ tab đích: giá trị tab đã chọn được persist nên chạy/ghi lại sau khi SW
    restart vẫn đúng tab.

TOOLING · smoke-chrome: kiểm flush khi stop (input "flushtest" phải trả về) và
  `recFallback` (start không tabId sau SW restart phải chọn đúng tab web).

TEST · `tests/recorder.target.test.mjs` (+7): lọc URL, thứ tự ưu tiên tab,
  wiring background (import/storage.session/restore/fallback), guard REC_START
  + dọn session, flush nội dung khi stop.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK (75.92/65.50/63.45) · **1620/1620 test** · smoke-chrome PASS (core).

================================================================================
[3.107.0] — Excel 2021: Sparklines — Line/Column/Win-Loss + tab ngữ cảnh + .xlsx
================================================================================

FEATURE · `core/table/sparklines.js` (mới) — model + render math thuần, không DOM
  · 3 loại đúng Excel: `line` (Đường), `column` (Cột), `stacked` (Win/Loss —
    khối nửa chiều cao trên/dưới đường 0, giá trị 0 bỏ qua).
  · Group: type, lineWeight, 8 màu riêng (series/negative/axis/markers/first/
    last/high/low — hex đã kiểm), flags high/low/first/last/negative/markers,
    displayXAxis, displayHidden, displayEmptyCellsAs (gap/zero/span), minAxisType/
    maxAxisType (individual/group/custom + manualMin/manualMax), rightToLeft.
  · `pairSparklineRanges`: đích một CỘT cùng số hàng → mỗi hàng một sparkline;
    đích một HÀNG cùng số cột → mỗi cột một sparkline; lệch kích thước/không
    phải 1 hàng-cột → lỗi rõ ràng. Nhận cả ô đơn (`F2`) lẫn vùng.
  · `createSparklineGroup` ghi đè đúng ô đích (dời item khỏi group cũ, group
    rỗng bị gỡ); `clearSparklineAt` / `clearSparklineGroup`; `sparklineGroupAt`.
  · Scale: individual (min/max riêng) · group (chung toàn group) · custom
    (manualMin/Max) — chọn độc lập cho từng trục; cột luôn có baseline 0 (dời
    min về 0 khi toàn dương / max về 0 khi toàn âm) như Excel; miền rỗng được
    nới 0.5 để không chia cho 0.
  · SVG dựng trong core: polyline + gap/zero/span (span nối qua ô trống), điểm
    đơn, markers/high/low/first/last/negative, cột (bề rộng 0.68 bước, màu âm),
    khối stacked, trục X chỉ khi displayXAxis và dữ liệu cắt 0, rightToLeft;
    ẩn hàng/cột được tôn trọng ở UI (`displayHidden=false` → coi như trống).
  · `shiftSparklinesForSheet`: chèn/xóa hàng·cột dời dữ liệu + ô đích (bỏ item
    trỏ vào hàng bị xóa, dọn group rỗng).

FEATURE · `core/table/workbook.js` + `core/table/xlsx.js`
  · createSheet thêm `sparklines: []`; normalizeWorkbook idempotent (bỏ group/
    item hỏng, điền mặc định) — workbook cũ không sparkline vẫn chạy.
  · Round-trip `.xlsx` `x14:sparklineGroups` trong `extLst` (đúng thứ tự con
    colorSeries→…→sparklines, `xm:f`/`xm:sqref`, màu `FFRRGGBB`); extLst ghi
    CUỐI worksheet. Đọc lại giữ type/flags/màu/axis/lineWeight; công thức nguồn
    khác sheet bị bỏ (chỉ giữ sparkline cùng sheet — ghi TECH_DEBT).

FEATURE · `ui/sheet.sparklines.js` (mới) + `ui/sheet.html`
  · Insert ▸ Sparklines: Đường / Cột / Được-Thua → dialog nhập vùng dữ liệu +
    ô đích (đoán theo vùng chọn), kiểm tra qua `pairSparklineRanges`.
  · Tab ngữ cảnh "Sparkline" (nhường chart/ảnh/bảng): Sửa dữ liệu, 3 loại,
    6 checkbox Show (markers chỉ cho line; high/low/first/last tắt với stacked),
    3 màu (series/negative/markers), Hiện trục hoành, Axis Min/Max
    individual/group/custom + ô số khi custom, Xóa sparkline chọn / Xóa nhóm.
  · Render ô: `<span class="spk-cell">` position absolute + `z-index:-1` trong
    `.cell { isolation:isolate }` → SVG nằm trên nền ô, dưới chữ; tôn trọng
    displayHidden qua isRowHidden/isColHidden; chèn/xóa hàng-cột gọi
    `H.shiftSparklines` cùng `H.shiftTables`.

TEST · `tests/table.sparklines.test.mjs` (mới, 29) +
       `tests/sheet.sparklines.test.mjs` (mới, 28) + xlsx (5)
  · Core: normalize, pair (hàng↔cột, lệch → lỗi), ghi đè/clear, scale từng
    chế độ + baseline cột, tọa độ SVG (polyline/gap/span/zero), markers, màu âm,
    stacked, trục, rightToLeft, rỗng → "", shift chèn/xóa.
  · UI: id/không emoji, tab+panel ẩn mặc định, đủ control, CSS isolation/z-index,
    module chỉ import core, flags theo loại, 5 khóa màu markers, render hook,
    4 chỗ shift theo layout, CTX_KINDS 4 loại, help.
  · XLSX: group mặc định, column+stacked flags/axis/màu, tên sheet tiếng Việt có
    khoảng trắng, group axis nhiều ô, không có sparkline → [] (tương thích ngược).
DOCS · SCREENSHOTS + baseline `sparkline.png` (20 ảnh) · README v3.107.0 ·
  STRUCTURE (sparklines.js, sheet.sparklines.js) · TECH_DEBT §10 P12 ·
  CHANGELOG giữ 3 bản gần nhất.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK (75.91/65.44/63.41) · **1613/1613 test** · screenshot PASS.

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

================================================================================
END OF CHANGELOG
================================================================================
