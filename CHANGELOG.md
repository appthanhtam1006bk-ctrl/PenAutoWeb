================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.102.1) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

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
[3.103.0] — REFACTOR: tách god-file `core/vm/vm.js` (2.238 → 649 dòng)
================================================================================

REFACTOR · `core/vm/` (TECH_DEBT §1 — hành vi KHÔNG đổi)
  · `vm.control.js` (mới, 1.075 dòng) — `export class VMControl extends VMWeb`:
    9 master Control + Exception (forEach · while · break · continue · call ·
    return · throw · try · retry · if), nguyên văn từ vm.js.
  · `vm.table.js` (mới, 361 dòng) — `export class VMTable extends VMControl`:
    `_runTableStep` + `_applyReadBinding`/`_applyWriteBinding`.
  · `vm.js` (649 dòng) — chỉ còn lớp lõi: constructor · `run` · `runSteps` ·
    `runStepWithAdvanced` · dispatch theo `step.type` · `ctx` · `snapshot`/
    checkpoint · `withRetry`/`applyTransforms`. `export class VM extends VMTable`.
  · `vm.helpers.js` (130 → 325 dòng) — nhận phần helper module-level của vm.js:
    WeakMap step-meta (`_setStepMeta`/`_getStepMeta`), `looksWrapped`,
    `THROW_PRESET_CODES`/`_MESSAGES`, `makeRowCtx`, `compareValues`, `getSortKey`,
    `splitAddrs`, `coerceForCell`, `normalizeWritePayload`, `makeEmptyWorkbook`,
    `findNextRow`. Đặt ở helpers (KHÔNG import vm.js/vm.web.js) → một bản thể
    WeakMap duy nhất cho cả 3 module, `check-cycles` vẫn 0 vòng.
  · Chuỗi kế thừa `VMWeb ← VMControl ← VMTable ← VM` nối tiếp tiền lệ
    `VM extends VMWeb` (v3.40.0) → mọi `this.*` dispatch y như cũ; không đổi
    MSG/schema/storage format, không đổi public API (`new VM(...)`, `vm.run()`).
  -  JSDoc `@this {any}` trên 26 method tham chiếu `ctx/runSteps/run/scenarios/
    onEvent/_resolveSetValue` của lớp dưới → `check-types` giữ baseline 0.

TEST · `tests/vm.split.test.mjs` (mới, 18 test)
  · Cấu trúc: chuỗi prototype đúng; method nằm ĐÚNG lớp và KHÔNG bị sao chép
    (duyệt own-property 4 prototype, trùng tên → fail); vm.js < 700 dòng và
    không còn định nghĩa `_runForEachStep`/`_runTableStep`; `vm.helpers.js`
    không import module VM (chống vòng import).
  · Helper thuần vừa tách nên được test trực tiếp: `normalizeWritePayload`
    (scalar/cell=/range=/JSON), `coerceForCell` (số/bool/const/chuỗi >500),
    `compareValues` (rỗng xuống cuối, so số), `getSortKey` (object + mảng),
    `splitAddrs`, `makeEmptyWorkbook`/`findNextRow`, `makeRowCtx` (row + `nr`
    + biến scope), step-meta WeakMap.
  · Dispatch xuyên module bằng scenario thật (adapters rỗng): forEach ghi bảng
    tính · try/catch bắt RpaError strictWrite của table · retry chạy lại table
    · call scenario con có table · step.end vẫn sinh key `s:<flowId>:<seq>`
    unique (WeakMap dùng chung qua 2 module).
  · Xác minh cơ khí trước khi commit: 1.717/1.717 dòng thân method và
    149/149 dòng helper của vm.js cũ xuất hiện nguyên văn trong module mới
    (so multiset dòng với `git show HEAD:src/core/vm/vm.js`).
DOCS · TECH_DEBT §1 (vm.js còn 650 dòng; ứng viên kế: vm.control.js theo master,
  designer.core decompile*, sheet.interaction/actions/CDPWeb) · STRUCTURE §vm/.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK (74.15/63.69/60.72, baseline 73.98/62.30/60.48) · **1321/1321 test** ·
smoke-chrome PASS (core).

================================================================================
END OF CHANGELOG
================================================================================
