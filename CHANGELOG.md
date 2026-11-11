================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.106.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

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

================================================================================
END OF CHANGELOG
================================================================================
