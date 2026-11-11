# PenAutoWeb — Nợ kỹ thuật đã biết (TECH DEBT)

> Danh sách **có chủ đích** các mục chưa xử lý (không chặn phát hành). Cập nhật
> khi giải quyết/ thêm mới. Không phải checklist bắt buộc.

Cập nhật: v3.103.0.

## 1. File lớn (god-file) — ứng viên tách module
| File | Dòng | Ghi chú |
|---|---|---|
| `src/core/vm/vm.control.js` | ~1.080 | 9 master Control + Exception (VMControl) — **mới tách v3.103.0** |
| `src/core/vm/vm.web.js` | ~1.650 | web-action + click/input + wait/extract/sleep/log/dialog (VMWeb) |
| `src/core/vm/vm.js` | ~650 | interpreter + dispatcher + scope/checkpoint (VM) |
| `src/core/vm/vm.table.js` | ~365 | table step + read/write binding (VMTable) — **mới tách v3.103.0** |
| `src/core/vm/vm.helpers.js` | ~325 | helper dùng chung (sleep/modifiers/shape/ensureWrapped/dialog consts + step-meta + table helpers) |
| `src/ui/sheet.interaction.js` | ~2.200 | mouse/fill/context-menu |
| `src/content/actions.js` | ~2.270 | mode-aware DOM handlers |
| `src/adapters/chrome/CDPWeb.js` | ~1.690 | CDP adapter |
| `src/ui/designer.core.js` | ~1.460 | BlockTree + compile (analyze đã tách) |
| `src/ui/designer.analyze.js` | ~385 | analyzeVariables + inferVarType |
| `src/core/ir/schema.js` | ~360 | **facade** (validateScenario dispatcher + RE-EXPORT) |
| `src/core/ir/schema.validate.*.js` | 60–830 | validators theo nhóm (data/actions/control/misc/dialog/shared) |
> Trạng thái: **tách theo từng bước nhỏ, mỗi bước verify xanh, không đổi hành vi.**
> **Đã làm**: `schema.js` → `schema.constants.js` (v3.39.0) · `vm.js` web-action →
> `vm.web.js` (v3.40.0) · helper + click/input (v3.41.0) · wait/extract/sleep/log/
> dialog (v3.42.0) · `schema.js` actions (v3.43.0) · control/exception (v3.44.0) ·
> dialog + extract/if/wait (v3.45.0) · input/click/set/math (v3.46.0) ·
> `designer.analyze` (v3.47.0) · **`vm.js` control/exception + table → `vm.control.js`
> / `vm.table.js` + helper module-level → `vm.helpers.js` (v3.103.0)**.
> Kết quả: `vm.js` 3.969→**2.238**→**650** (−84% tổng),
> `schema.js` 3.671→**361** (−90%), `designer.core.js` 1.845→**1.463**.
> **Tiếp theo (kế hoạch)**: `vm.control.js` tách theo master (foreach/loop · call ·
> error-flow) nếu cần · `designer.core.js` decompile* (vướng `branchId`/`uid`/
> `decompileList` → cần module shared) · `sheet.interaction.js`/`actions.js`/`CDPWeb.js`
> (`actions.js` là content-script kinh điển → tách phải sửa `manifest.json` content_scripts).

## 2. Type-check (ratchet)
- `npm run typecheck` (`tools/check-types.mjs`) = **ratchet gate**: chạy
  `tsc --noEmit`, chặn nếu số lỗi type **tăng** quá baseline
  (`tools/typecheck-baseline.json`, hiện **0**). Không cần sửa hết JSDoc ngay.
- Cập nhật baseline khi có lý do: `node tools/check-types.mjs --update`.
- **Đã hạ 800 → 0 (v3.35.0)**: `$()`→`any` (30 file) · ambient
  `src/paw-globals.d.ts` (DOM element động, `window.*`, `Error.code`,
  `Event.key`, `Node/Document`) · `{object}`→`Object<string, any>` ·
  `@returns {Promise<any>}` cho interface `throw` · `Set<string>` ·
  `import(...).IStorage` · nhiều cast/JSDoc chính xác.
- **Baseline = 0**: mọi lỗi type mới sẽ chặn gate → giữ JSDoc sạch khi sửa code.

## 3. Lint backlog (warning, KHÔNG chặn)
- Còn **~187 warning**; gate là **0 error**.
- Phần lớn: **~139 unused args** — chữ ký interface/hook cố ý (vd `navigate(url, opt)`).
## 3. Lint — đã về **0 warning** (v3.36.0)
- Gate: `eslint . --max-warnings 0` (chặn cả warning). Import thừa là **error**
  (`unused-imports`); dọn bằng `npm run lint -- --fix`.
- Rule **không soi THAM SỐ hàm** (`args: 'none'`) vì nhiều chữ ký đồng nhất
  (interface stub `IWeb/IData/…`, handler `(scope, ev)`); vẫn soi **biến/hàm**
  (dead code thật) → đã dọn 14 biến + 26 dead-store + 5 escape + 1 fallthrough.

## 4. "Chưa nối dây" (định nghĩa nhưng không dùng — cần quyết định SP)
Các hàm/validate được viết nhưng chưa được gọi; **giữ nguyên** (đổi = thay đổi
hành vi). Nếu muốn dùng → nối dây + test; nếu không → xoá:
- ~~`bindSettingsSync()` (designer.js)~~ ✅ **nối dây v3.32.0**.
- ~~`KNOWN_CODES` (try.js)~~ ✅ **nối dây v3.32.1** (render `<datalist>`).
- ~~`DIALOG_BUTTON_KINDS_VALID` (vm.js)~~ ✅ **nối dây v3.32.1** (chuẩn hoá kind).
- ~~`hasValidAs` (screenshot.js)~~ ✅ **đã xoá v3.32.1** (trùng `IDENTIFIER_RE`).
- ~~`isCE`/`dlgEsc` (actions.js)~~ ✅ đã xoá (v3.30.3).
→ Mục này hiện **trống**; không còn symbol "định nghĩa nhưng không dùng".

## 4b. Bug hành vi đã tìm & sửa nhờ test (hồi quy)
- `evaluator` thiếu postfix index `a[i]` (tính năng "Phần tử mảng [i]" hỏng) — v3.31.0.
- `formula.js` MEDIAN dangling-else → `#NUM!`; `c2` range rỗng = NaN — v3.30.1/3.31.1.
- Thiếu import khi tách sheet.js (`normRange`/`esc`/`FN_DESCRIPTIONS`/`ctx`) — v3.30.1.
- `CDPWeb._runWaitAfterClick` crash khi navigate không có `waitAfter` — v3.31.4.
- `try.js` `renderMultiCatchMode` template vỡ (backtick) → panel hiện "NaN" — v3.32.1.
- `LIMITS.STORAGE_BATCH_MS` **thiếu** trong constants → `ChromeStorage.batchMs`
  = `undefined` ⇒ `setTimeout(..., undefined)` = flush ngay, mất debounce 200ms
  — v3.34.1 (thêm hằng + test hồi quy). `sheet.io.js` `walk()` trả `void` nhưng
  dùng như boolean (TS1345) — nay trả `true/false` — v3.34.1.
- `getBorder(sheet, addr)` nhưng 4 caller UI truyền `(s, r, c)` → khoá tra sai
  (`String(r)`) → info pane / dialog Borders / mini-toolbar **luôn null**. Nay
  nhận cả `(sheet, addr)` và `(sheet, row, col)` — v3.35.0 (+`table.border.test`).
- `FERR.CYCLE` **không tồn tại** (đúng là `FERR.CIRCULAR`) → tham chiếu vòng
  tròn trả `undefined` thay `#CIRCULAR!`; bảng help key sai (`"#DIV/0!!"`…) →
  luôn fallback. Nay dùng `FERR.*` dựng key — v3.35.0.
- `panels.toggleLiveMode` **chưa export** → `designer.js` gọi `undefined`
  (TypeError khi mở tab "Biến" lúc bật Live mode) — v3.35.0.

## 4c. Trùng lặp: 2 bản `decompile` (designer.core ↔ blockDefs.compile) — ✅ ĐÃ XỬ LÝ
- ~~`designer.core.js` có `decompileStep`/`decompileScenario` (**app dùng**) **và**
  `blockDefs.compile.js` có bản thứ hai (chỉ tests dùng), đã **drift**
  (`containers:{}`) khiến golden không phủ đường app.~~ ✅ **Hợp nhất v3.49.0**:
  - Xoá **29 hàm decompile trùng** khỏi `blockDefs.compile.js` (1.106 → 152 dòng);
    xác định bằng call-graph (không reachable từ `createBlock`/`compileBlock`/
    `compileScenario`).
  - Repoint `golden.test` + `blockDefs.compile.test` sang `designer.core.decompile*`;
    **regenerate golden fixtures** theo shape app (`containers:{}`).
  - `designer.core` là **canonical duy nhất**; prod không đổi hành vi.
- **Sibling compile (v3.57.0)**: `blockDefs.compile.compileScenario(meta, blocks)`
  (pure) cũng **prod-unused** (prod dùng `designer.core.compileScenario()` state) →
  **đã xoá**; test deep-clone chuyển sang `designer.core` (state). `compileBlock`
  (pure) vẫn dùng (designer.core import) → giữ.
- **Rà trùng lặp toàn `src` (v3.57.0)**: phần lớn là helper **cục bộ theo panel**
  (`esc`/`tip`/`getMode`/`renderActionsBar`/… trong ~25 panel) — **cố ý** (panel tự
  chứa, tránh phụ thuộc chéo). `countSheets` trùng nhưng **giống hệt** (vô hại).
  Không còn dead-duplicate kiểu §4c.

## 4d. `analyzeVariables().shadowed` luôn rỗng — ✅ ĐÃ SỬA
- ~~`analyzeVariables` lưu biến vào Map theo tên (`declared`) → global+local cùng
  tên bị ghi đè ⇒ `shadowed` luôn rỗng (feature tab Biến hỏng: đếm/badge/cảnh báo
  shadow không bao giờ hiện).~~ ✅ **Sửa v3.56.0**: thêm `scopeSeen` (theo dõi mọi
  lần khai báo theo scope) + helper `declare()`; `shadowed` tính từ `scopeSeen`
  (phát hiện `global` & `local` cùng tên). **Giữ nguyên shape `declared`** (last-wins)
  → không đổi consumer. Test cập nhật khẳng định phát hiện được.

## 4e. Ghi chú tìm ra khi làm v3.105 (chưa xử lý)
- ~~**Recorder mất nhịp gõ cuối**: `content/recorder.js` gộp sự kiện `input` bằng
  debounce 200ms, còn `background.js` (REC_STOP) đóng `recSession` **trước** khi
  báo tab dừng → nếu bấm "Dừng ghi" ngay sau khi gõ, sự kiện input cuối bị bỏ.~~
  ✅ **Sửa v3.108.0**: `stop()` flush `pendingValues` và trả qua response
  `CS_ACTION`; SW nối event flush vào phiên trước khi đóng. Cùng bản sửa: tab
  đích mất sau MV3 SW idle (xem §4f).
- **Baseline screenshot lệch 4 màn** (`review` 0.45% · `zoom` 0.37% ·
  `comments` 0.29% · `wbstat` 0.18%): lệch nằm ở ribbon icon + status bar, tồn tại
  từ trước v3.105 (đã đối chiếu bằng worktree HEAD). `shots --check` không nằm
  trong `npm run verify`, cần chạy `npm run shots:update` sau mỗi lần đổi UI có chủ đích.

## 4f. Tab đích của Recorder mất sau MV3 SW idle — ✅ ĐÃ SỬA (v3.108.0)
- ~~Service worker bị Chrome cho ngủ rồi thức lại (Designer vẫn mở) → `activeTabId`
  = null; Designer là trang `chrome-extension://` nên `refreshActiveTab()` trả
  null → `REC_START` gọi `chrome.tabs.get(0)` → "No matching signature"; Ghi và
  Bắt đầu đều không có tab đích.~~
- ✅ **Sửa v3.108.0**: `platform/chrome/tabTarget.js` (thuần) chọn tab;
  background nhớ tab trong `chrome.storage.session` (`paw:activeTab`) và khôi
  phục lúc SW start; fallback preferred → active → `lastAccessed` → đầu tiên;
  `REC_START` guard tabId không hợp lệ và dọn `recSession` khi arm thất bại.
  Test `tests/recorder.target.test.mjs` + smoke `recFallback`.

## 4g. Tham chiếu toàn cột/toàn hàng (v3.109.0)
- ✅ **Đã hỗ trợ** `A:B`, `$A:$B`, `Sheet2!A:B`, `1:1`, `Sheet2!1:3`; tên sheet
  không phân biệt hoa thường; cache/depgraph chuẩn hoá tên sheet; invalidate
  chạy đúng với `LRUMap`. Test: `table.xsheet.lookup`, `table.formula.multisheet`,
  `sheet.multisheet.ui`, `sheet.clipboard.ui`.
- ⚠ **Giới hạn còn lại**: `renameSheetRefs`/`shiftFormulaRefs` chưa dời
  `A:B`/`1:1` khi chèn/xoá hàng·cột hoặc khi copy công thức (chỉ dời địa chỉ ô
  A1 chuẩn). Vùng toàn cột trong formula được tính theo kích thước sheet hiện
  tại (`getSheetBounds`), không phải toàn 1.048.576 hàng — đủ cho dữ liệu
  thực tế nhưng khác Excel nếu dữ liệu nằm ngoài `sheet.rows`.

## 5. Vùng chưa được test tự động (rủi ro cao nhất)- Đã có **smoke trên Chrome thật** (`npm run smoke:chrome`, zero-dep qua CDP):
  extension load · content script inject · trang Designer nạp · executeScript ·
  **chrome.debugger attach/sendCommand (CDP)** · **offscreen** · **webRequest** ·
  **alarms/keep-alive** · **SW restart** · **Sheet IDE vẽ Conditional Formatting**
  (`sheet.html` nạp thật → kiểm DOM có `linear-gradient` cho data bar và
  `.cf-icon svg` cho icon set) · **Recorder round-trip + flush-on-stop + chọn
  tab dự phòng sau SW restart** (v3.108.0).
- Còn **thủ công**: quota storage thật · Vault (passphrase) · vài flow E2E
  nhiều bước trên tab thật → xem `docs/RELEASE_CHECKLIST.md`.
- Giao diện: **screenshot + pixel-diff tự động** (`npm run shots`,
  `docs/SCREENSHOTS.md`) — 18 màn hình baseline, zero-dep qua CDP.

## 6. `web_accessible_resources` — đã TRIM về 0 (rỗng)
- Xác nhận bằng Chromium thật (`smoke-chrome`): content script khai báo,
  extension page (Designer/Sheet), `executeScript`, `offscreen.createDocument`,
  `chrome.debugger`, `webRequest` đều **KHÔNG cần WAR**.
  → WAR = **[] (rỗng)**; `tools/check-war.mjs` ràng buộc danh sách tối thiểu.
- Nếu sau này thêm luồng thật cần WAR (vd iframe nhúng từ web page) → thêm vào
  `REQUIRED` trong `check-war.mjs` + `--write`.

## 7. CSS lớn, không scoped
- `src/ui/sheet.css` ~2.500 · `src/ui/designer.css` ~2.100 dòng, không CSS
  module → dễ trùng selector; theme Sáng/Tối dễ sót rule.

## 8. Chưa có VCS từ xa / CI thực thi
- Git đã khởi tạo + CI workflow (`ci.yml`) nhưng **chưa đẩy lên remote** →
  CI chưa chạy thật; tag phát hành ở local.

## 9. Độ phủ test (v3.98.1)
- Tổng: line ~74.3% · branches ~61.5% · functions ~61%. Đã phủ tốt: control/exception/
  Sheet, formula, xlsx, transforms, depgraph, notify, render + **tương tác** panel,
  schema validation, scheduler, bridge, storage, WebRouter/ChromeNet/CDPWeb/CDP,
  **toàn bộ web-action step của VM** (mock adapter, `vm.web.test`) và **đường tương
  thích ngược flat/legacy + set/math modes** (`vm.flat.test`).
  Số liệu: CDPWeb 16→80.6 · ChromeWeb 54→84 · CDP.js →97 · scheduler 22→91 ·
  bridge 49→93 · ChromeStorage→98 · WebRouter→79 · ChromeNet→70 · schema
  30→58.8 · formula 24→94 · xlsx 10→78 · **vm 18→79.2**.
- Còn lại: các nhánh CDPWeb rất sâu (settle/inject, error path hiếm), phần
  `_waitForLoadTarget` timeout của ChromeWeb, vài sub-validator schema, và
  tương tác nhiều panel hơn (hiện đại diện forEach + quét bind toàn bộ).

## 10. Lộ trình mô phỏng Excel 2021 (Sheet IDE) — v3.60.0
> Mục tiêu: giao diện & phân loại lệnh **100% Excel 2021**. Icon: luôn dùng
> **SVG đơn sắc `currentColor`**; giữ theme Sáng/Tối (dark là *extension*).
- **P0 — Nền tảng**: token Excel (Calibri/Aptos 11pt, row 20px, col 64px, header
  26px, gridline) + doc fidelity. `[x]` 3.69 — Calibri 11pt (14.67px), hàng 20,
  cột 64, header 36/22, UI Segoe UI 12, formula bar Calibri, autofit cập nhật.
  ✅ 3.70: text dài tràn sang ô trống + căn số/boolean.
- **P1 — Chrome/Ribbon shell**: QAT chuẩn, **File/Backstage**, Draw/Developer (ẩn),
  contextual tabs, group launcher, thu gọn ribbon, KeyTips, ô Search. `[~]`
  ✅ 3.61: QAT sạch, File/Backstage (10 mục), thu gọn ribbon + Ctrl+F1.
  ✅ 3.68: KeyTips cấp tab (Alt).
  ✅ 3.84: Tell-me search.
  Còn: Draw/Developer (ẩn), contextual tabs (cần model Table).
- **P2 — Ribbon content** từng tab: Home → Insert → Page Layout → Formulas → Data →
  Review → View → Help (nút/dropdown/gallery đúng Excel). `[~]` Help ✅ 3.60;
  Data ✅ 3.62 (7 lệnh từ registry); **group launcher
  Home + Function Library ✅ 3.78; Fill dropdown 4 hướng ✅ 3.80; Clear + Merge
  dropdown ✅ 3.81; Number format + Insert/Delete Cells ✅ 3.82; Styles gallery
  (Cell Styles + Format as Table) ✅ 3.83; **Page Layout (margins/orientation/
  paper/print area) ✅ 3.85; Insert (Table gallery + Symbol) ✅ 3.86**;
  Review Protect Sheet (khóa chỉnh sửa, không mật khẩu) ✅ 3.88;
  View Zoom (dialog/100%/vừa vùng chọn, 10–400%) ✅ 3.89;
  Formulas Defined Names + Show Formulas + Calculation ✅ 3.90;
  Review Show Comments pane ✅ 3.91;
  Insert Charts (cột/thanh/đường/tròn) ✅ 3.92;
  Insert Pictures (ảnh nổi, lưu data URL) ✅ 3.93;
  Insert Link (hyperlinks an toàn, Ctrl+K/Ctrl+Click) ✅ 3.94;
  Review Workbook Statistics ✅ 3.95;
  Home Font (phông/cỡ/tăng-giảm, AutoFit hàng) ✅ 3.96;
  AutoFilter ô/vùng/hàng bất kỳ (Excel 2021) ✅ 3.98; còn gallery/dropdown
  cho Review/View.
  Chart/ảnh: kéo-thả + resize 8 tay cầm + đổi vùng dữ liệu + tab ngữ cảnh
  (Chart/Picture Tools) + split view 4 pane + gallery ✅ 3.102.
- **P3 — Formula bar**: Name Box dropdown, nút ✕/✓, fx → Insert Function dialog
  thật, chevron, autocomplete/tooltip. `[x]` 3.63 — Name Box (địa chỉ/vùng/tên/
  sheet + dropdown), ✕/✓, dialog chèn hàm (9 nhóm, tìm kiếm, tự điền vùng),
  bỏ `prompt`; autocomplete/tooltip đã có từ trước.
- **P4 — Grid**: Select-All corner, gridline/freeze line, resize/autofit,
  Page Layout/Page Break, split, view modes. `[~]` 3.65: view modes (Normal/
  Page Layout/Page Break + overlay). 3.70: overflow text + căn số. Đã có từ
  trước: corner select-all, resize/autofit, gridline/freeze. Còn: split.
- **P5 — Sheet tabs**: scroll arrows/list, tab color, rename, group, context menu. `[x]`
  3.66: 4 nút cuộn SVG, Tab Color, bỏ nút close, kéo đổi thứ tự + dblclick đổi
  tên. 3.71: ẩn/hiện sheet, di chuyển/sao chép (dialog). 3.77: nhóm sheet
  (Ctrl/Shift), Select All, định dạng theo nhóm.
- **P6 — Status bar**: mode trái; view buttons + zoom + AutoCalculate phải. `[x]`
  3.64: chế độ Nhập, AutoCalculate, zoom SVG; 3.65: view modes hoạt động.
- **P7 — Dialogs/menus + Command Registry**: 1 registry `{id,label,icon,excelTab,
  excelGroup,order,keytip,shortcut,handler}` render ribbon/context menu/mini
  toolbar; thay các `prompt`; Backstage. `[x]` 3.61–3.76 — registry (ribbon/
  mini/menu), menu tab·ô·cột·hàng, KeyTips 2 cấp, hết `window.prompt`.
- **P8 — Typography/icons/theme + đo**: icon SVG đồng bộ, light theme khớp Excel,
  screenshot-diff, smoke, a11y/keyboard. `[x]` 3.69 typography; 3.78 ARIA/keyboard;
  3.79 **0 emoji** + icon SVG dùng chung. 3.87 screenshot-diff tự động
  (CDP, 16 baseline; `npm run shots`).
- **Bổ sung Help**: ✅ 3.60 — bỏ doc-sheet, Help dialog + F1 (thay vì worksheet).
- **P9 — Formula engine đa sheet**: ✅ 3.104.0 — `Sheet2!A1` · `'Bán hàng'!A1` ·
  `S2!A1` (tên dạng địa chỉ) · `Sheet2!$A$1` · `Sheet2!A1:A2` (vế phải kế thừa
  sheet) · 3-D `Sheet1:Sheet3!A1:A9` / `Sheet1!A1:Sheet3!A1` (nở theo THỨ TỰ
  sheet thật; dùng một giá trị → ô trên sheet cuối khối). DepGraph nhận `threeD[]`.
  UI: pick ô ở tab khác khi đang nhập công thức, autocomplete tên sheet.
  `renameSheet` nay viết lại mọi công thức chéo sheet (`renameSheetRefs` —
  ref thường, tên bọc nháy, cả hai biên khối 3-D).
  Còn: chưa có `INDIRECT("Sheet2!A1")` đa sheet; xóa sheet mà công thức khác
  còn trỏ tới → `#REF!` (chưa "vá" tên sheet bị xóa như Excel).
- **P10 — Conditional Formatting (Excel 2021)**: ✅ 3.105.0 — module riêng
  `ui/sheet.condformat.js` (tách khỏi `sheet.cells.js`) + nhân logic thuần
  `core/table/condformat.js`. Đủ **9 kiểu**: `cellIs` (13 toán tử) · `contains` ·
  `custom` · `top10` · `average` (trên/dưới, theo độ lệch chuẩn) · `duplicate` ·
  **Data Bars** (gradient theo min/max, trục 0 khi có số âm) · **Color Scales**
  (2–3 điểm, min/max/num/percent/percentile/formula) · **Icon Sets** (18 bộ OOXML,
  ngưỡng mặc định 0/33/67…, `reverse`, `showValue`) — và **Manage Rules**
  (danh sách, đổi thứ tự ưu tiên, sửa/xoá, `stopIfTrue`). Rule `custom` viết
  công thức neo theo ô ĐẦU TIÊN của vùng, tham chiếu tương đối tự dịch
  (`shiftFormulaRefs`), `$` giữ nguyên; kiểu cũ `{{ value > 3 }}` vẫn chạy.
  Round-trip `.xlsx` cả 9 kiểu (dxf + priority + cfvo). Thống kê vùng nhớ theo
  lượt vẽ (`beginCfPass`). Test: 64 core + 33 UI + 13 xlsx + baseline ảnh
  `condformat` + smoke DOM.
  Còn: một rule chưa áp được **nhiều vùng** ("Applies to" nhiều ô như Excel);
  Data Bar mới có gradient (chưa solid fill / màu giá trị âm / tuỳ chọn trục);
  chưa có quick-menu "Highlight Cells Rules" kiểu Excel (đã có đủ trong dialog).
- **P11 — Excel Tables (ListObject)**: ✅ 3.106.0 — `core/table/tables.js`
  (model + structured refs thuần) + `ui/sheet.tables.js` (Create Table dialog
  Ctrl+T, tab ngữ cảnh **Bảng**/Table Tools, Total Row SUBTOTAL, banded
  rows/columns, 9 Table Style OOXML, Resize/Convert to Range/Delete). Tham
  chiếu `Table1[Cột]`, `[#All/#Headers/#Data/#Totals]`, `[@Cột]`, span
  `[[A]:[B]]` nở A1 ở cả evaluate lẫn extractDependencies (pre-pass
  `expandStructuredRefs`); đổi tên bảng viết lại công thức; insert/delete
  hàng/cột dịch bảng qua `H.shiftTables`; gõ dưới/phải bảng tự mở rộng.
  Nút lọc dùng chung AutoFilter sheet (attach/detach/retarget theo range).
  `.xlsx` round-trip tableParts. Test: 44 core + 20 UI + baseline `table`.
  Còn: `SUBTOTAL(101+)` chưa bỏ qua hàng ẩn (engine không thấy visibility);
  chưa chống đếm trùng SUBTOTAL lồng nhau; calculated column chưa tự điền
  khi bảng mở rộng; nhiều bảng chung một sheet chỉ có 1 AutoFilter range;
  gõ dưới hàng Total chưa tự chèn hàng (Excel chèn); bật Total Row khi hàng
  dưới đã có dữ liệu → toast từ chối (Excel dịch xuống); Convert to Range
  sinh ref tương đối (Excel dùng tuyệt đối); filterRange chưa chạy theo
  insert/delete hàng/cột (như AutoFilter sheet hiện có).
- **P12 — Sparklines (Excel 2021)**: ✅ 3.107.0 — `core/table/sparklines.js`
  (model + scale + SVG thuần) + `ui/sheet.sparklines.js` (Insert ▸ Sparklines,
  tab ngữ cảnh **Sparkline**, render ô qua `.spk-cell` z-index -1). 3 loại
  line/column/stacked (Win-Loss); flags High/Low/First/Last/Negative/Markers;
  displayXAxis/Hidden/EmptyCells (gap/zero/span); axis individual/group/custom;
  cột baseline 0; chèn/xóa hàng-cột dời sparkline (`shiftSparklinesForSheet`);
  `.xlsx` round-trip `x14:sparklineGroups` (extLst cuối worksheet).
  Test: 29 core + 28 UI + 5 xlsx + baseline `sparkline`.
  Còn: dữ liệu sparkline trỏ SHEET KHÁC bị bỏ khi đọc/ghi `.xlsx` (chỉ giữ
  ref cùng sheet); 3 màu marker (âm/đầu/cuối) gộp chung một ô màu UI; chưa có
  mini-toolbar nổi như Excel khi chọn ô sparkline; chưa resize khung SVG theo
  kích thước ô (SVG luôn full ô, co theo width/height hiện tại); displayHidden
  chỉ xử lý ẩn hàng/cột, chưa có "hidden & empty cells" tách biệt.
- Trạng thái: `[ ]` chưa · `[~]` một phần · `[x]` xong. Mỗi bước verify xanh.


