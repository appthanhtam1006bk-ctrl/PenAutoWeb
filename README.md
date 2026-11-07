================================================================================
PenAutoWeb — README
Chrome Extension · RPA / Web Automation
Phiên bản: 3.107.0
================================================================================

MỤC LỤC
  1.  Giới thiệu
  2.  Tính năng chính
  3.  Cài đặt
  4.  Cấu trúc dự án
  5.  Khái niệm cơ bản
  6.  Designer — Trình thiết kế
  7.  IDE — Trung tâm quản lý
  8.  Bảng tính (Workbook) — Sheet IDE
  9.1 Master Actions (27)
  9.2 Tooltip + Placeholder convention
  10. Container & luồng điều khiển
  11. Expression Evaluator
  12. Vault — Lưu trữ bảo mật
  13. File Storage
  14. Logging & Notify
  15. Scenario JSON Format
  16. Backward compatibility
  17. Tips & Best practices
  18. Troubleshooting
  19. Changelog gần đây (3 phiên bản)
  20. Kiểm thử (test framework)

================================================================================
1. GIỚI THIỆU
================================================================================

  PenAutoWeb là Chrome Extension (Manifest V3) chuyên dụng cho tự động
  hoá trình duyệt theo kịch bản (scenario). Người dùng thiết kế flow
  trực quan qua Designer, lưu vào storage, và runtime sẽ thực thi từng
  bước trên tab đích thông qua 2 adapter chính:

    · DOM adapter (content script) — chạy trong page context.
    · CDP adapter (chrome.debugger) — user gesture thật, hỗ trợ chụp
      ảnh fullpage/element/region, hover sequence, các mode cao cấp.

  Điểm mạnh:
    · 27 master action phủ hầu hết nhu cầu RPA web + tương tác user.
    · Bảng tính tích hợp (Sheet IDE) với công thức Excel-like.
    · Vault mã hoá AES-GCM cho credential.
    · Expression evaluator {{ }} tự viết, an toàn, không eval().
    · Backward compat 100% — scenario cũ chạy không cần sửa.
    · Runtime MV3 bền bỉ — keep-alive alarm chống SW idle kill.
    · Designer tách module — dễ maintain, mỗi file ≤ 900 dòng.

  Triết lý thiết kế:
    · Simple → Master: mọi action phổ biến đều có panel master với
      nhiều mode, mỗi mode có config riêng biệt (nested structure).
    · Nguồn sự thật duy nhất: blockDefs.js khai báo toàn bộ constants,
      defaults, migrations; schema.js validate; VM dispatch theo mode.
    · Không phá vỡ scenario cũ: migration idempotent + VM auto-wrap flat.
    · Bounded mọi thứ: LRU cache, batch write, throttled render — mọi
      buffer/cache/queue đều có cap qua shared/constants.js LIMITS.

================================================================================
2. TÍNH NĂNG CHÍNH
================================================================================

  27 MASTER ACTION
    Web         : navigate · click · input · select · check · hover ·
                  scroll · wait · extract · upload · screenshot
    Data        : set · math · table
    Control     : if · forEach · while · break · continue · call · return
    Exception   : throw · try · retry
    Interaction : dialog (notify · alert · confirm · prompt · custom)
    Utility     : log · sleep

  BẢNG TÍNH
    · Sheet IDE — Google Sheets-like, đa sheet, đa định dạng.
    · Formula engine — 80+ hàm Excel-like + array formulas.
    · Import/Export xlsx tự viết (không dùng SheetJS) — value, formula,
      shared strings, merge, validation, CF, freeze panes.
    · Dependency graph — range-level cho range ≥ 500 cells, cell-level
      cho nhỏ, cache invalidation tự động.

  RUNTIME
    · Scheduler queue — chạy tuần tự, hỗ trợ abort, persist lock.
    · Checkpoint v2 — debounce 2s + batch 16 flow/lần, LRU 50 flow.
      Resume flow bị lỗi từ bước cuối.
    · Retry với backoff, try/multiCatch, throw structured error.
    · Bảng tính sync realtime giữa runtime ↔ Designer.
    · Keep-alive alarm — self-reschedule 20s, chống MV3 SW idle kill.
    · Auto-disable CDP sau N failure liên tiếp (default 3).

  STORAGE & SECURITY
    · Vault — AES-GCM 256-bit, PBKDF2 150k iterations, auto-lock 30p.
    · File Storage — lưu CSV/XLSX/JSON/TXT, đọc binary → base64.
    · Crypto helpers — toB64/fromB64 chunked (an toàn file lớn).
    · ChromeStorage — setMany/getMany batch, queueSet debounced.
    · Downloader — data URL < 2MB, offscreen blob URL > 2MB, tái sử
      dụng offscreen document, revoke blob qua downloads.onChanged.

  UI
    · Designer — 3 cột: palette · step table · panel detail/vars/config.
    · Recorder — ghi thao tác người dùng (click · gõ · chọn · tick ·
      navigate) trên tab đích → chèn thành steps vào kịch bản (v3.101.0).
    · IDE      — Editor JSON + Vault + Log + Files + Lịch + Settings.
    · Sheet    — Sheet IDE với context menu, filter, sort, freeze,
                 border, validation, conditional format, named range.
    · Notify   — Toast / Banner / Progress tự inject CSS.
    · Log pane — RAF-batched DOM insert (16ms), export .log, filter,
                 live-mode, viewport-aware.

  BOUNDED LIMITS (shared/constants.js)
    · Checkpoint      : debounce 2s · batch 16 · LRU 50
    · Logger          : buf 2000 · LRU index 5000 · batch 16ms
    · Expression      : AST cache 2000 · path cache 1000
    · Formula         : AST cache 1500
    · DepGraph        : range threshold 500 · expand cap 10000
    · XLSX            : mem cap 100MB · chunk 64KB
    · Runtime         : keep-alive 20s · flow history 50 · lock LRU 100
    · CDP             : retry 3× · attach timeout 5s · eval 30s
    · UI              : virtual scroll 200 · undo stack 100
    · Content script  : msg timeout 60s · inject settle 150ms

================================================================================
3. CÀI ĐẶT
================================================================================

  Yêu cầu:
    · Chrome / Edge phiên bản 116+ (cần CompressionStream để
      import/export xlsx, chrome.debugger cho CDP).
    · Quyền: tabs, scripting, storage, downloads, debugger, alarms,
      webRequest, offscreen, unlimitedStorage.

  Các bước:
    1. Clone hoặc tải source.
    2. Mở chrome://extensions/ → bật Developer mode.
    3. Load unpacked → chọn thư mục gốc dự án.
    4. Ghim extension lên toolbar.

  Truy cập:
    · Designer : chrome-extension://<id>/src/ui/designer.html
    · IDE      : chrome-extension://<id>/src/ui/options.html
    · Sheet    : mở từ Designer khi click "📊 Mở bảng tính".

================================================================================
4. CẤU TRÚC DỰ ÁN
================================================================================

  src/
    adapters/
      chrome/
        ChromeWeb.js      ❄ DOM adapter qua content script
        CDPWeb.js         🔥 CDP adapter qua chrome.debugger
        ChromeNet.js      ❄ Network adapter (fetch + webRequest)
        ChromeStorage.js  ❄ Storage adapter (batch + queue)
        WebRouter.js      🔥 Router chọn adapter theo opt
      interfaces/
        IWeb.js · INet.js · IStorage.js · IData.js  🎯 Contract

    content/
      namespace.js        ❄ window.__PenAutoWeb + cleanup registry
      selector.js         ❄ resolve CSS/XPath/text/aria + LRU cache
      actions.js          🔥 Mode-aware DOM handlers + dialog overlay
      bootstrap.js        ❄ Message listener + double-inject guard
      recorder.js         ❄ Recorder: bắt sự kiện DOM — v3.101.0

    core/
      exception/          ❄ errors, retry, checkpoint v2
      expression/
        evaluator.js      🔥 Pratt parser + AST eval + LRU cache
      ir/
        schema.js         🔥 Validation + STEP_TYPES (27 master)
      recorder/
        convert.js        ❄ Recorder: fingerprint → selector, events → steps — v3.101.0
      table/
        formula.js        🔥 Formula engine (80+ hàm)
        depgraph.js       🔥 Dep graph (range-level + cell-level)
        lookup.js         🔥 Cell resolution + LRU value cache
        workbook.js       ❄ Workbook DTO + normalize + named ranges
        addr.js · sparse.js · clipboard.js · index.js  ❄ Helpers
        condformat.js     ❄ Conditional Formatting thuần (9 kiểu, stats,
                              ngưỡng cfvo, icon set, dịch ref công thức)
        tables.js         ❄ Excel Tables (ListObject): model + structured
                              refs + style/total row + xlsx parts — v3.106.0
        sparklines.js     ❄ Sparklines thuần (line/column/win-loss + scale +
                              SVG + x14 round-trip) — v3.107.0
        xlsx.js           ❄ Custom xlsx reader/writer
      vm/
        vm.js             🔥 Interpreter + dispatcher (WeakMap meta)
        vm.control.js     ❄ 9 master Control+Exception — VMControl — v3.103.0
        vm.table.js       ❄ Table step + read/write binding — VMTable — v3.103.0
        vm.web.js         ❄ Web-action masters — VMWeb
        vm.helpers.js     ❄ Helper module-level dùng chung cả 4 lớp VM
        scope.js          ❄ Scope chain + partial/lazy snapshot
        transforms.js     ❄ Transform chain + regex cache

    platform/
      cdp/CDP.js          ❄ chrome.debugger wrapper + retry attach
      chrome/
        bridge.js         ❄ UI ↔ background
        Downloader.js     ❄ Data URL / offscreen blob URL
        offscreen.html/js ❄ Blob URL cho file lớn

    runtime/
      context.js          ❄ RunContext + flow history LRU
      scheduler.js        🔥 Queue + checkpoint + persist lock
      schedule.js         ❄ Lịch chạy scenario (alarms) — v3.100.0

    shared/
      constants.js        🎯 MSG + LIMITS + STORAGE_KEYS + FLAGS
      crypto.js           ❄ AES-GCM + PBKDF2 + chunked base64
      logger.js           ❄ Buffer + batch sink + streaming
      notify.js           ❄ Toast / Banner / Progress
      sensitive.js        ❄ SensitiveValue + redact (vault) — v3.99.0
      vault.js            ❄ Credential manager

    ui/
      blockDefs.js        🎯 ⭐ Facade — nguồn sự thật (re-export 4 module)
      blockDefs.helpers/defaults/migrate/compile.js  🎯🔥 Chi tiết xem docs
      panelRegistry.js    🎯 Registry cho panel

      designer.js         🔥 ENTRY: init + wire + UI chrome +
                              events + commands
      designer.state.js   ❄ State + undo/redo (bounded 30MB)
      designer.core.js    ❄ Pure logic: helpers + BlockTree +
                              Compile/Decompile + AnalyzeVars
      designer.store.js   🔥 Event-bus + render scheduler (coalesce 32ms)
      designer.log.js     ❄ Log subsystem (buffer + RAF render)
      designer.log.format.js ❄ fmtStepStart/fmtStepEnd (pure)
      designer.panels.js  🎯 Facade re-export 3 tab
      designer.panels.ctx/detail/vars/config.js  🔥 Tabs + hooks bridge
      designer.table.js   🔥 Palette + step table + context menu
      designer.html/css   🔥 Designer UI

      options.html/js     🔥 IDE UI (5 tab)
      sheet.html/js       🔥 Sheet IDE (entry)
      sheet.core.js       ❄ Sheet IDE — Core (state/DOM/helpers/sizes/
                              formula glue/format/cond-format/filter model)
      sheet.render.js     🔥 Sheet IDE — Render layer (render/selection/
                              scroll-sync; gọi feature qua hooks)
      sheet.io.js         ❄ Sheet IDE — IO (send/load session/scenario)
      sheet.history.js    ❄ Sheet IDE — History (undo/redo + save/revert)
      sheet.edit.js       🔥 Sheet IDE — Edit/formula (edit · autocomplete ·
                              formula tip · formula bar)
      sheet.clipboard.js  ❄ Sheet IDE — Clipboard (copy/paste/cut)
      sheet.borders.js    🔥 Sheet IDE — Borders (UI · color popup · gallery)
      sheet.filtersort.js ❄ Sheet IDE — Filter dropdown + Sort
      sheet.layout.js     🔥 Sheet IDE — Layout (resize · insert/delete ·
                              hide/unhide · freeze · tabs · rename · size)
      sheet.cells.js      🔥 Sheet IDE — cells (validation · Excel B ·
                              cell info · merge/comment/validation)
      sheet.condformat.js ❄ Sheet IDE — Conditional Formatting (9 kiểu +
                              Manage Rules) — v3.105.0
      sheet.tables.js     ❄ Sheet IDE — Excel Tables (Create Table + Table
                              Tools + Total Row) — v3.106.0
      sheet.sparklines.js ❄ Sheet IDE — Sparklines (Insert + tab ngữ cảnh +
                              render ô) — v3.107.0
      sheet.datatools.js  🔥 Sheet IDE — data tools (format · remove dup ·
                              text-to-cols · print · find/replace · named range)
      sheet.xlsio.js      ❄ Sheet IDE — xlsx/csv import + export
      sheet.interaction.js 🔥 Sheet IDE — interaction (mouse · fill ·
                              Excel C · context menu · mini toolbar)
      sheet.runtime.js    ❄ Sheet IDE — runtime sync + message
      sheet.keyboard.js   ❄ Sheet IDE — keyboard shortcuts
      sheet.ribbon.js     ❄ Sheet IDE — ribbon (Excel 365)
      sheet.statusbar.js  ❄ Sheet IDE — status bar
      sheet.undobtn.js    ❄ Sheet IDE — undo/redo buttons
      sheet.hooks.js      🎯 Sheet IDE — Hooks registry (render ↔ feature)
      sheet.floating.js   ❄ Sheet IDE — drag/resize chart+picture (pure) — v3.102.0
      sheet.contextual.js ❄ Sheet IDE — tab ngữ cảnh Biểu đồ/Ảnh/Bảng/
                              Sparkline — v3.107.0
      sheet.split.js      ❄ Sheet IDE — Split view 4 pane — v3.102.0
      panels/             🔥 27 master panels + base helpers

    background.js         ❄ Service worker + keep-alive + suspend flush

  Legend:
    🎯 Contract — interface / constants / registry. KHÔNG sửa tuỳ tiện.
    🔥 Hot      — file hay sửa, có thể cần upload bổ sung khi dev.
    ❄ Stable    — file ít sửa.

  File phụ thuộc chính:
    blockDefs.js  → được import bởi: schema.js, tất cả panels,
                    designer.core.js, designer.table.js, panels/index.js
    schema.js     → được import bởi: designer.*, options.js
    IWeb.js       → được implement bởi: ChromeWeb, CDPWeb, WebRouter
    constants.js  → được import bởi gần như mọi file

  ⭐ DESIGNER MODULE SPLIT (v3.20.0 → v3.20.1)

    v3.20.0: tách designer.js (~4000 dòng) thành 6 module:
        designer.js/state/core/log/panels/table.
    v3.20.1: tách tiếp log.format + panels 3 tab
        (ctx/detail/vars/config) + blockDefs 4 module
        (helpers/defaults/migrate/compile) + store (event-bus).
        Mỗi file ≤ 2100 dòng, đa số ≤ 700.

    Dependency (không circular):
      designer.js (entry, exports state)
          ├── designer.state.js   (không import file nào trong nhóm)
          ├── designer.core.js    (không import file nào trong nhóm)
          ├── designer.store.js   (leaf — event-bus độc lập)
          ├── designer.log.js     (import state + core + log.format)
          ├── designer.panels.js  (facade → ctx/detail/vars/config)
          └── designer.table.js   (import state + core + log)

    Cross-file communication:
      · designer.js inject hooks vào panels + table qua setHooks().
      · Gọi chéo tab qua renderers.*?.() (populate ở import-time).
      · panels/*.js nhận ctx từ panels.getPanelCtx() — không đổi API.
      · designer.state.js phát event "after undo/redo" qua callback.

    Contract bất dịch sau split:
      · designer.html KHÔNG đổi — `<script src="designer.js">` giữ nguyên.
      · 27 panel files (panels/*.js) KHÔNG đổi.
      · MSG.EVT payload, storage keys, URL ?id= KHÔNG đổi.
      · window.__PAW_DESIGNER_VERSION giữ nguyên format.

================================================================================
5. KHÁI NIỆM CƠ BẢN
================================================================================

  SCENARIO
    Kịch bản JSON gồm { id, name, version, inputs, steps[] }.
    Lưu trong chrome.storage.local dưới key paw:scenario:<id>.

  BLOCK
    Đơn vị cấu thành scenario. Mỗi block gồm:
      · id         — định danh duy nhất
      · type       — 1 trong 27 master action
      · params     — config (nested theo mode)
      · containers — mảng body cho control/exception
      · enabled    — bool (tắt = skip khi compile)
      · note       — ghi chú
      · delay      — sleep N ms trước khi chạy block

  MASTER ACTION
    Action có ≥ 2 mode. Mỗi mode có sub-object riêng trong params.
    VD: dialog có modes notify/alert/confirm/prompt/custom → params
    tương ứng { notify: {...}, alert: {...}, confirm: {...},
                prompt: {...}, custom: {...} }.

  NESTED STRUCTURE (v3.14.1+)
    Convention bắt buộc cho mọi master:
      · Mode-specific fields  → params.<modeName>
      · Shared fields (≥ 3 mode dùng chung) → top-level
      · Đổi mode → KHÔNG copy giá trị giữa các sub-object
      · Migration idempotent  — gọi nhiều lần ra cùng kết quả

  CONTAINER
    Mảng step con — dùng cho control/exception.
    · Body chính  : do[]
    · try có thêm : catch.do[], finally[],
                    multiCatch.catchers[i].do[]
    · retry có thêm: onRetry[]
    · if branches : branches[i].do[] + default[]

  FLAT vs NESTED
    Flat   — scenario cũ (≤ v3.14.0), params ở top-level.
    Nested — scenario mới (v3.14.1+), params trong sub-object.
    VM tự động wrap flat → nested khi chạy (in-memory, không persist).
    Designer tự động migrate khi save.

  LIMITS · STORAGE_KEYS · FLAGS (v3.18.0)
    · LIMITS       — cap mọi buffer/cache/queue, ở shared/constants.js.
    · STORAGE_KEYS — central key naming, tránh hard-code string.
    · FLAGS        — feature toggle cho backward-compat migration.

================================================================================
6. DESIGNER — TRÌNH THIẾT KẾ
================================================================================

  LAYOUT 3 CỘT
    ┌─────────────┬────────────────────────┬────────────────────┐
    │  Palette    │  Step table + Log      │  Panel right       │
    │  27 master  │  (giữa)                │  (3 tab)           │
    └─────────────┴────────────────────────┴────────────────────┘

  PALETTE (trái)
    · Danh sách 27 master, nhóm Web / Data / Control / Exception /
      Interaction / Utility.
    · Search bằng Ctrl+K.
    · Arrow Up/Down để highlight, Enter để thêm.
    · Block mới chèn vào container đang focus (nếu có).

  STEP TABLE (giữa)
    Cột: Bật · # · Loại · Delay · Mô tả · Ghi chú
    Thao tác:
      · Click chọn · Ctrl+Click multi · Shift+Click range
      · Double-click block có container → collapse/expand
      · Kéo cột header để resize (dblclick để reset)
      · Click phải → context menu
      · Inline edit cột "Ghi chú"

    Branch row (màu vàng): đánh dấu nhánh if/forEach/try.../dialog.
    End row (màu xám): đóng block có container.

  LOG PANE (dưới)
    · Real-time log khi chạy flow (RAF-batched DOM insert 16ms).
    · Filter level + type + search text.
    · Auto-scroll toggle.
    · Export .log file.
    · Hiển thị kết quả dialog: notify → "toast đã hiển thị";
      confirm → "true/false"; prompt → "value" hoặc "null";
      custom → "button=yes[0] · value=...".
    · stepKey LRU 5000 — chống leak khi flow dài.

  PANEL RIGHT (3 tab)
    Tab 1 — Chi tiết
      · Render panel của master action theo type.
      · Mode selector → đổi sub-object.
      · Preview JSON của block.
      · Ghi chú block.

    Tab 2 — Biến runtime
      · Phân tích static: declare / dùng / orphan / shadowed / unused.
      · Runtime value: giá trị sau khi chạy (bật Live mode).
      · Jump to source block.
      · Rename variable → cập nhật tất cả reference.
      · Dialog khai báo `as` (mọi mode) + `asAction` (chỉ custom).
      · Render throttled 150ms khi flow chạy nhanh.

    Tab 3 — Thông tin
      · Metadata: id, name, version, tags, author, inputs.
      · Inputs editor (form hoặc JSON).
      · Thống kê: tổng block, depth, phân loại theo nhóm
        (Web / Data / Control / Exception / Interaction / Utility),
        đếm riêng dialog.
      · Health check: schema, orphan var, unused var,
        selector trùng, disabled block.

  TOOLBAR
    ▶ Bắt đầu (F9) · ■ Dừng (F10) · ▲▼ Indent/Outdent
    ↶↷ Undo/Redo · 💾 Save (Ctrl+S) · Tab picker (góc phải).
    Undo stack bounded theo tổng bytes (30MB cap).

  RUNTIME
    · Keep-alive alarm 20s khi flow active → SW không bị idle kill.
    · Worker → Design tab: batching log + coalesced step events.
    · Workflow Workbook change: badge vàng + banner khi cần user notice.

  KIẾN TRÚC MODULE (v3.20.0)
    6 file với trách nhiệm rõ ràng. Xem mục 4 để biết chi tiết
    dependency graph và contract bất dịch sau split.

================================================================================
7. IDE — TRUNG TÂM QUẢN LÝ
================================================================================

  6 TAB CHÍNH

  EDITOR
    · Sidebar: danh sách scenario + search + nút tạo mới.
    · Textarea JSON với line number.
    · Side panel: ID / Name / Version / Inputs / Stats.
    · Toolbar: Save (Ctrl+S) · Revert · Delete · Format (Ctrl+Shift+F)
      · Validate · Mở trong Designer.
    · Auto-detect xung đột khi scenario bị sửa từ tab khác
      (SAVE_GUARD_MS = 5000).

  VAULT
    · Unlock/Lock với passphrase.
    · Thêm/sửa/xoá credential (username + password + note).
    · Copy username / password · Reveal password.
    · Đổi passphrase · Export/Import encrypted vault
      (.paw-vault.json) · Auto-lock sau 30 phút.

  LOG
    · Xem toàn bộ log buffer từ background.
    · Filter level / type / search.
    · Export .log.
    · Polling 1.5s.

  FILES
    · Danh sách file trong storage: CSV / XLSX / JSON / TXT.
    · Upload (multi) · Download · Preview · Delete.
    · Filter theo loại + search.

  SETTINGS
    · Tab đích mặc định.
    · Giới hạn log buffer (50-5000 dòng).
    · Auto-scroll log.
    · Theme / Density.
    · Xoá toàn bộ dữ liệu (scenario + vault + file + log + settings).

  LỊCH (v3.100.0)
    · Hẹn giờ chạy scenario tự động qua chrome.alarms.
    · 2 chế độ: Một lần (ngày giờ cụ thể) / Lặp lại (mỗi N phút).
    · Chạy ngay · Bật/Tắt · Sửa · Xóa · Inputs JSON tuỳ chọn.
    · Chạy được cả khi trình duyệt đóng trước giờ hẹn rồi mở lại
      (rebuild tự hàn gắn alarm); lịch "một lần" tự tắt sau khi chạy.

================================================================================
8. BẢNG TÍNH (WORKBOOK) — SHEET IDE
================================================================================

  MỞ TỪ DESIGNER
    · Tab "Workbook" của block table → nút "📊 Mở bảng tính".
    · Hoặc double-click block table trong step table.

  CẤU TRÚC SHEET
    · cells      : { "A1": value, "B2": "=SUM(A1:A10)" }
    · formats    : { "A1": { bold, italic, color, bg, align, wrap } }
    · comments   : { "A1": { text, author, ts } }
    · validations: { "A1": { type, ... } }
    · conditionalFormats: [ { id, range, cond, style, stopIfTrue } ]
        cond: { type: cellIs|contains|custom|top10|average|duplicate|
              dataBar|colorScale|iconSet, ... } — thứ tự mảng = độ ưu tiên
    · borders    : { "A1": { top, right, bottom, left } }
    · mergeCells : [ "A1:C1" ]
    · hiddenRows / hiddenCols : [ 0-based indices ]
    · freezeRows / freezeCols : số hàng/cột freeze
    · printArea  : "A1:D20"

  CÔNG THỨC (80+ hàm)
    Math   : SUM · AVERAGE · MIN · MAX · COUNT · COUNTIF(S) · SUMIF
             · SUMPRODUCT · MEDIAN · MODE · ABS · SQRT · POWER
             · ROUND(UP/DOWN) · INT · MOD · PI · GCD · LCM
    Text   : LEN · UPPER · LOWER · TRIM · CONCAT · LEFT · RIGHT · MID
             · FIND · SEARCH · SUBSTITUTE · REPLACE · TEXT · VALUE
             · TEXTJOIN · REGEXMATCH/EXTRACT/REPLACE
    Logic  : IF · IFS · AND · OR · NOT · XOR · IFERROR · IFNA
             · ISBLANK · ISNUMBER · ISTEXT · ISERROR · ISNA
    Lookup : VLOOKUP · HLOOKUP · INDEX · MATCH · ROW · COLUMN
             · ROWS · COLS
    Date   : TODAY · NOW · YEAR · MONTH · DAY
    Array  : SEQUENCE · FILTER · SORT · UNIQUE · TRANSPOSE · FLATTEN
             · ARRAY_CONSTRAIN

  ĐỊA CHỈ
    · A1 · $A$1 (absolute) · Sheet1!A1 (cross-sheet)
    · A1:C10 (range) · Sheet1!3 (cả hàng) · Sheet1!B (cả cột)

  NAMED RANGE
    · Đặt tên vùng → dùng trong công thức như biến.
    · Quản lý ở context menu Sheet IDE.

  DEPENDENCY GRAPH (v3.18.0)
    · Range ≥ 500 cells → range-level dep (không expand từng ô).
    · Range < 500 cells → cell-level dep (giữ semantics cũ).
    · Hard cap expand 10000 cells.
    · LRU bound mọi map — tránh leak workbook lớn.

  IMPORT/EXPORT
    · Import .xlsx (custom reader): values, formulas, shared strings,
      merge, validation, CF, freeze panes.
    · Export .xlsx · .tsv · .csv · .json.
    · Yêu cầu Chrome 116+ (cần CompressionStream).

  PHÍM TẮT SHEET IDE
    Ctrl+C/V/X         Copy / Paste / Cut
    Ctrl+Z/Y           Undo / Redo
    Ctrl+F             Tìm & thay thế
    Ctrl+A             Chọn tất cả
    Ctrl+S             Cập nhật vào Designer
    Ctrl+Shift+R       Reload từ scenario
    Ctrl+PageUp/Down   Chuyển sheet
    F2                 Sửa ô
    Delete             Xoá nội dung
    Tab / Shift+Tab    Sang phải / trái
    Arrow / Shift+Arrow Di chuyển / mở rộng vùng
    Ctrl+B/I/U         Bold / Italic / Underline
    Ctrl+Shift+B       Viền

================================================================================
9.1 MASTER ACTIONS (27)
================================================================================

  ────────────────────────────────────────────────────────────────────
  WEB (11)
  ────────────────────────────────────────────────────────────────────

  navigate (3 mode)
    simple    URL đầy đủ + waitUntil
    relative  Resolve từ base + path (base default = location.origin)
    history   back / forward / reload / reloadHard
    Shared    waitAfter (chờ sau khi navigate)

  click (3 mode)
    simple      Click thông thường
    conditional Pre-condition + waitAfter
    sequence    N click liên tiếp (có delayBefore/After)

  input (3 mode)
    text      Gõ văn bản
    sequence  Tổ hợp phím
    mixed     Text + macro {ENTER} xen kẽ
    Shared    typeDelay · humanLike · pressEnter · blurAfter · trusted

  select (4 mode)
    value       Chọn theo attribute value
    label       Chọn theo text hiển thị
    optionIndex Chọn theo vị trí (0-based)
    multi       Multi-select N values

  check (2 mode)
    simple 1 checkbox + action (check/uncheck/toggle)
    group  N checkbox (mỗi cái action riêng)

  hover (3 mode)
    simple      Hover 1 lần
    conditional Pre-condition + waitAfter
    sequence    N hover liên tiếp (menu nav)

  scroll (3 mode)
    element  Scroll element vào viewport
    page     Scroll document (top/bottom/by pixel)
    infinite Lazy-load loop đến khi stopCond

  wait (4 mode)
    element Chờ element (visible/attached/hidden/detached)
    nav     Chờ page load (load/domcontentloaded/networkidle)
    net     Chờ request HTTP (method + urlPattern + statusCode)
    any     Chờ 1 trong N selector

  extract (multi-binding + 8 mode)
    Modes   : text · attr · html · css · list · table · form · meta
    Multi   : N binding độc lập trong 1 block
    Transform chain: trim · regex · replace · split · join · number
                     · date · json · upper · lower · htmlDecode

  upload (3 mode)
    file   1 file từ storage
    multi  N file
    base64 Inline payload (filename + mime + base64)

  screenshot (5 mode)
    viewport  Vùng hiển thị (DOM hoặc CDP)
    fullpage  Full page (CDP only)
    element   1 element (CDP only)
    region    Vùng rect (CDP only)
    sequence  N element (CDP only)

  ────────────────────────────────────────────────────────────────────
  DATA (3)
  ────────────────────────────────────────────────────────────────────

  set (4 mode)
    value      Gán 1 biến với 1 giá trị
    multi      Gán N biến cùng lúc
    from       Lấy từ workbook / JSON path / array index / keys / values
    expression Biểu thức {{ }} phức tạp

  math (4 mode)
    basic      + − × ÷ % ** & | ^ << >> (có output same/new)
    function   round · sqrt · pow · log · sin · min · max · randomInt...
    compare    == != < > <= >= (trả bool)
    expression Biểu thức toán tự do

  table (Workbook)
    · Đọc từ workbook qua binding (cell/row/col/range/dataRows).
    · Ghi vào workbook (setCell/appendRow/writeRange).
    · Filter + Sort + Limit + Columns selector.
    · Advanced: snapshot, dry-run, strict-write, logging.

  ────────────────────────────────────────────────────────────────────
  CONTROL (7)
  ────────────────────────────────────────────────────────────────────

  if (multi-branch)
    3 cond mode: expression / preset / visual.
    N branch elseif + 1 default else.

  forEach (4 mode)
    array  Duyệt array/iterable (+ filter, limit, reverse)
    object Duyệt key/value pairs
    range  Lặp from → to với step
    times  Repeat N lần

  while (3 mode)
    condition Check trước, chạy sau
    doWhile   Chạy 1 lần rồi check
    until     Chạy đến khi cond TRUE

  break (2 mode)
    simple      Luôn break
    conditional Break khi cond TRUE

  continue (2 mode)
    simple      Luôn continue
    conditional Continue khi cond TRUE

  call (4 mode)
    simple   Gọi scenario, không lấy return
    output   Gọi + lưu return vào biến
    chain    N call tuần tự
    parallel N call song song

  return (4 mode)
    empty       return undefined
    value       1 giá trị (6 valueType)
    object      N field
    conditional then/else theo cond

  ────────────────────────────────────────────────────────────────────
  EXCEPTION (3)
  ────────────────────────────────────────────────────────────────────

  throw (3 mode)
    message    Throw với message string
    structured Throw với { code, message, meta }
    preset     Chọn từ 8 preset code

  try (4 mode)
    simple      Try + Catch
    withFinally Try + Catch + Finally
    multiCatch  N catch handler theo error code
    retryCatch  Retry N lần trước catch

  retry (4 mode)
    fixed       Delay cố định
    exponential Backoff × N + jitter
    custom      Mảng delay thủ công
    until       Retry đến khi cond TRUE

  ────────────────────────────────────────────────────────────────────
  INTERACTION (1)
  ────────────────────────────────────────────────────────────────────

  dialog (5 mode)
    notify      Toast thông báo, không chặn flow → undefined
                  · 5 kind: ok · info · warn · error · busy
                  · duration (0 = persistent)
                  · actions[] (≤5)
    alert       Message + 1 nút OK → true
    confirm     OK/Cancel → boolean
                  · okLabel / cancelLabel
                  · okKind = ok | danger
    prompt      Input + OK/Cancel → string | null
                  · placeholder / initialValue
                  · password = true để che ký tự
    custom      N nút (≤5) + input optional
                  · buttons[i]: { id, label, kind, value? }
                  · input: { enabled, placeholder, initialValue, password }
                  · closeOnEsc (true = ESC cancel)
                  → { button, index, value? } | null

    Shared (top-level params):
      · surface       = "page" (v1 chỉ support page)
      · timeout       = ms, 0 = vô hạn; mặc định 60000
      · as            = biến nhận kết quả
      · asAction      = biến nhận button id (chỉ mode=custom)
      · defaultValue  = giá trị trả về khi timeout

    Routing: dialog LUÔN chạy qua DOM adapter.

  ────────────────────────────────────────────────────────────────────
  UTILITY (2)
  ────────────────────────────────────────────────────────────────────

  log (3 mode)
    message    Log 1 dòng string
    structured Log object → pretty JSON
    table      Log array of objects → bảng text

  sleep (3 mode)
    fixed  Chờ N ms
    random Chờ random trong [min, max]
    until  Polling đến khi cond TRUE hoặc timeout

================================================================================
9.2 Tooltip + Placeholder convention (BẮT BUỘC cho master panel)
================================================================================

  · Tooltip — dùng helper tip(text):
      <span class="pf-tip" data-tip="...">?</span>
    Áp dụng cho:
      ✓ Section title    — giải thích chung
      ✓ Field label      — giải thích chi tiết
      ✓ Column head      — bảng selector
      ✓ Checkbox row     — requireVisible
      ✓ Action buttons   — Test/Copy JSON

  · Placeholder — placeholder HTML5:
    Áp dụng cho:
      ✓ Expression textarea   — gợi ý cú pháp
      ✓ Visual left/right     — ví dụ cụ thể
      ✓ Preset params         — dynamic theo type
      ✓ Selector fields       — ví dụ rõ ràng

  · Nguyên tắc:
      Tooltip có ví dụ cụ thể, có thể nhiều dòng (\n).
      Placeholder ngắn gọn (≤40 ký tự), có tiền tố "VD:".
      Dùng chung .pf-tip từ _baseCss.js.

================================================================================
10. CONTAINER & LUỒNG ĐIỀU KHIỂN
================================================================================

  CẤU TRÚC CONTAINER THEO ACTION
    if          branches[i].do[]  + default[]
    forEach     do[]
    while       do[]
    try         do[] + catch.do[] + finally[]
                + multiCatch.catchers[i].do[]
    retry       do[] + onRetry[]
    call        (không có container — tham chiếu scenario id)
    parallel    branches[i].do[]

  SIGNAL
    break     → throw BreakSignal
    continue  → throw ContinueSignal
    return    → throw ReturnSignal(value)
    throw     → throw RpaError(code, message, meta)

  VM bắt signal qua isSignal() để phân biệt với error thật.

  STEP TYPE gốc (không thuộc master)
    sleep   — dùng nội bộ cho block.delay
    evalJS  — chạy JS trong page context (advanced)

  Signal enriched (v3.17.3+)
    BreakSignal / ContinueSignal có __stepIndex + __stepType
    để VM throw E_USER khi signal thoát ngoài vòng lặp.

  WeakMap meta (v3.18.0)
    VM lưu meta (index, key, type) vào WeakMap<step, meta>
    thay vì mutate step.__stepIndex → step immutable,
    parallel-safe.

================================================================================
11. EXPRESSION EVALUATOR
================================================================================

  CÚ PHÁP: {{ expression }} — nằm trong bất kỳ field string.

  VÍ DỤ
    "{{ username }}"
    "{{ items.length > 0 ? 'Có' : 'Không' }}"
    "Tổng: {{ a + b }} đ"
    "{{ user.profile.email }}"
    "{{ range(tbl, 'Sheet1!A1:C10') }}"
    "Tổng: {{ a }}-{{ b }}"         (multi-expression)

  TOÁN TỬ
    + − × ÷ % ** & | ^ << >>
    == != === !== < <= > >=
    && || ! ? :
    Truy cập nested: user.profile.email
    Array: items[0].name
    Object: obj["key with space"]

  WHITELIST FUNCTION
    String : len · upper · lower · trim · split · join · contains
             · startsWith · endsWith · replace · substr · indexOf
    Number : number · round · abs · min · max
    Date   : now
    Util   : string · bool · uuid · json · parseJSON
    Table  : sheet · cell · cellAt · row · col · range · dataRows
    Vault  : vault — đọc credential từ Vault (chỉ trong runtime SW)

  VÍ DỤ BẢNG TÍNH
    {{ cell(tbl, 'Sheet1!A1') }}
    {{ row(tbl, 'Sheet1!3') }}
    {{ col(tbl, 'Sheet1!B') }}
    {{ range(tbl, 'Sheet1!A1:C10') }}
    {{ dataRows(tbl, 'Kho') }}

  BẢO MẬT
    · Không dùng eval() hay Function().
    · Tokenizer + Pratt parser + AST eval.
    · Whitelist function — không truy cập global.
    · LRU AST cache (2000) + path-split cache (1000).
    · Freeze AST nodes — chống mutate.
    · Early-exit regex — skip nếu string không chứa "{{".

================================================================================
12. VAULT — LƯU TRỮ BẢO MẬT
================================================================================

  THUẬT TOÁN
    · Key derivation: PBKDF2, SHA-256, 150k iterations, 16-byte salt.
    · Encryption    : AES-GCM 256-bit, 12-byte IV random mỗi lần.
    · Blob format   : { v: 1, salt, iv, ct } — tất cả base64.
    · Chunked base64 (0x8000) — an toàn file lớn, không tràn stack.

  SESSION
    · Passphrase lưu trong chrome.storage.session.
    · SW restart → auto re-unlock từ session passphrase.
    · Auto-lock sau 30 phút không hoạt động.

  MESSAGE API
    VAULT_UNLOCK      — mở khoá với passphrase
    VAULT_LOCK        — khoá + xoá session
    VAULT_LIST        — danh sách keys
    VAULT_GET         — lấy 1 credential
    VAULT_PUT         — thêm/cập nhật
    VAULT_REMOVE      — xoá
    VAULT_REHYDRATE   — force re-load cache
    VAULT_CHANGE_PASS — đổi passphrase
    VAULT_CLEAR       — xoá toàn bộ

  ERROR CODES
    VAULT_LOCKED   — chưa unlock (bình thường)
    VAULT_BAD_PASS — passphrase sai

  RUNTIME INTEGRATION (v3.99.0)
    · Biểu thức: {{ vault("tên") }} trả object credential; ví dụ
      {{ vault("db").password }}. Chỉ hoạt động khi flow chạy trong
      runtime (service worker) — ngoài runtime sẽ ném lỗi "chưa có provider".
    · Bí mật được đánh dấu nhạy cảm (SensitiveValue / Proxy): giá trị
      vẫn dùng được bình thường trong flow (String(), phép toán, truyền
      vào step), nhưng mọi event step.end đều REDACT thành "***" —
      log, Designer Live Mode, history không bao giờ thấy giá trị thật.
    · Checkpoint (scope snapshot partial) cũng redact bí mật.

================================================================================
13. FILE STORAGE
================================================================================

  Lưu file trong chrome.storage.local dưới key paw:file:<name>.

  MESSAGE API
    FILE_LIST     — liệt kê file + size
    FILE_GET      — đọc file (text hoặc base64)
    FILE_PUT      — lưu file
    FILE_REMOVE   — xoá
    FILE_UPLOAD   — upload từ popup/IDE
    FILE_DOWNLOAD — tải xuống máy

  XỬ LÝ
    · Text (csv/txt/json)   → lưu raw string.
    · Binary (xlsx/png/pdf) → base64 (chunked encoder an toàn).
    · File > 2MB → download qua offscreen blob URL.
    · Revoke blob tự động qua chrome.downloads.onChanged.
    · Offscreen document tái sử dụng + idle cleanup 5 phút.

================================================================================
14. LOGGING & NOTIFY
================================================================================

  LOGGER (shared/logger.js)
    Levels: trace · debug · info · warn · error
    Buffer: LIMITS.LOG_BUF_SIZE = 2000 dòng (ring buffer).

    Batch sink (v3.18.0):
      · Gom emit trong LIMITS.LOG_BATCH_INTERVAL = 16ms.
      · Flush theo frame → giảm GC + IPC.
      · attachStream(fn) / detachStream() cho MessageChannel.

    API:
      logger.trace/debug/info/warn/error(msg)
      logger.logStructured(level, label, data) — pretty JSON
      logger.logTable(level, label, rows)      — bảng text căn cột
      logger.dump() → array {ts, level, msg, tool}
      logger.clear()
      logger.setLevel(level)
      logger.addSink(fn) / removeSink(fn)
      logger.flush() — force flush batch

  NOTIFY (UI — shared/notify.js)
    · toast(kind, title, message, opts) — transient, center-horizontal
        kinds: ok · warn · error · info · busy
    · banner.show(kind, message, opts)  — persistent, top
    · progress.start/update/stop         — thanh bar ở top
    · Tự inject CSS + DOM khi gọi notify.init().
    · Dedup qua opts.id — toast cùng id thay thế toast cũ.
    · Hover pause/resume auto-dismiss.
    · ESC đóng toast khi chỉ có 1 toast.
    · MAX_TOASTS = 5.

  DIALOG (content script — tách biệt, không dùng notify.js)
    · Overlay inject vào page DOM, scoped #paw-dialog-root.
    · Toast scoped #paw-notify-root (dùng riêng cho mode=notify).
    · CSS dùng !important để override page CSS.
    · Cancel-on-new: dialog mới cancel dialog cũ (resolve null).
    · Cleanup registry — dialog tự đóng khi tab navigate.

================================================================================
15. SCENARIO JSON FORMAT
================================================================================

  CẤU TRÚC TỐI THIỂU
    {
      "$schema": "penautoweb/1.0",
      "tool": "PenAutoWeb",
      "id": "my.scenario",
      "name": "Tên kịch bản",
      "version": "1.0.0",
      "inputs": { "username": "admin" },
      "steps": [ /* array block */ ]
    }

  OPTIONAL: description · author · tags[] · __createdAt · __modifiedAt

  BLOCK CƠ BẢN (nested shape)
    {
      "type": "click",
      "mode": "simple",
      "simple": {
        "selector": "#submit", "index": 1,
        "button": "left", "clickCount": 1,
        "modifiers": [], "fallback": [],
        "scrollIntoView": true, "trusted": false
      },
      "note": "Click nút Đăng nhập"
    }

  BLOCK CÓ CONTAINER (if)
    {
      "type": "if",
      "mode": "expression",
      "condMode": "expression",
      "cond": "{{ count > 0 }}",
      "branches": [
        { "id": "br-1", "cond": "{{ count > 0 }}",
          "do": [ /* steps */ ] }
      ],
      "default": [ /* steps */ ]
    }

  BLOCK DIALOG
    {
      "type": "dialog",
      "mode": "confirm",
      "surface": "page",
      "timeout": 60000,
      "as": "dialogResult",
      "asAction": "dialogAction",
      "defaultValue": null,
      "confirm": {
        "title": "Xác nhận",
        "message": "Bạn có chắc?",
        "icon": "",
        "okLabel": "Đồng ý",
        "cancelLabel": "Hủy",
        "okKind": "danger",
        "cancelKind": "cancel"
      }
    }

  ADVANCED FIELDS (dùng chung mọi block)
    _waitBefore      — ms delay trước khi chạy
    _waitAfter       — ms delay sau khi chạy
    _timeout         — ms timeout override
    _retry           — số lần retry tự động khi lỗi
    _retryDelay      — delay giữa retry (mặc định 500)
    _continueOnError — true → bọc try/catch, không dừng flow
    _condition       — điều kiện chạy block (expression)

================================================================================
16. BACKWARD COMPATIBILITY
================================================================================

  CAM KẾT: scenario v3.14.x trở về trước chạy được không cần sửa.

  CƠ CHẾ
    1. VM AUTO-WRAP
       Trước khi dispatch, mỗi _runXxxStep() check isXxxNested(params).
       Nếu flat → gọi _wrapFlatXxx(step) → nested in-memory.
       Không persist — chỉ tồn tại trong runtime.

    2. DESIGNER MIGRATE ON LOAD
       decompileStep() gọi migrateXxxFlatToNested() trước khi render.
       Silent — chỉ log debug.

    3. DESIGNER MIGRATE ON SAVE
       Khi user save, block đã ở nested shape → persist nested.
       Migration idempotent — gọi nhiều lần ra cùng kết quả.

  VÍ DỤ MIGRATION
    Flat  : { "type": "click", "selector": "#btn" }
    Nested: { "type": "click", "mode": "simple",
              "simple": { "selector": "#btn", ... } }

    Flat  : { "type": "navigate", "url": "https://x.com" }
    Nested: { "type": "navigate", "mode": "simple",
              "simple": { "url": "https://x.com",
                          "waitUntil": "load" } }

    Flat  : { "type": "waitFor", "selector": "#main" }
    Nested: { "type": "wait", "mode": "element",
              "selector": "#main", "state": "visible" }

    Flat  : { "type": "if", "cond": "{{ x > 0 }}",
              "then": [...], "else": [...] }
    Nested: { "type": "if", "mode": "expression",
              "condMode": "expression",
              "cond": "{{ x > 0 }}",
              "branches": [ { "id": "br-1",
                              "cond": "{{ x > 0 }}",
                              "do": [...] } ],
              "default": [...] }

  LEGACY TYPES (không register panel, VM dispatch qua alias)
    switch  → if (multi-branch)
    waitFor → wait/mode=element
    waitNav → wait/mode=nav
    waitNet → wait/mode=net
    waitAny → wait/mode=any

  CHECKPOINT FORMAT
    v1 { stepIndex, scope, ts }
    v2 { v: 2, stepIndex, scope, ts, flowId }
    Auto-migrate v1 → v2 khi load (idempotent).

  STEP KEY (v3.18.0)
    Format mới: s:${flowId}:${seq}
    Designer fallback cho stepKey cũ — không cần migration.

================================================================================
17. TIPS & BEST PRACTICES
================================================================================

  THIẾT KẾ FLOW
    · Đặt tên biến có nghĩa (username, danhSáchSP, tổngTiền).
    · Dùng extract với required=true cho field quan trọng.
    · Kiểm tra Health Check (tab Thông tin) trước khi run.
    · Group logic con vào call để tái sử dụng giữa scenarios.

  WAIT
    · Ưu tiên wait/mode=element > mode=nav > sleep.fixed.
    · Dùng wait/mode=any cho UI động (login v1/v2, error page).
    · Set timeout hợp lý — không để mặc định 30s cho mọi bước.

  EXTRACT
    · Multi-binding 1 block thay vì N block extract riêng.
    · Transform chain giúp clean data ngay khi extract.
    · Mode=table cho HTML table, mode=form cho form field.

  WORKBOOK
    · Dùng named range cho range hay dùng lại.
    · Đọc dataRows có header → trả về array of object.
    · Write binding with when=on-success để ghi kết quả.

  DIALOG
    · notify — chỉ dùng cho thông báo; không đợi user.
      duration=0 → persistent (phải dismiss tay).
    · alert — chỉ 1 nút OK; dùng khi user chỉ cần acknowledge.
    · confirm — luôn set okKind="danger" cho hành động nguy hiểm.
    · prompt — dùng password=true cho secret/token/PIN.
    · custom — max 5 nút, đặt id ngắn gọn (yes/no/save/cancel/retry);
      dùng asAction trong if để rẽ nhánh theo nút user bấm.
    · timeout — luôn set 60000ms hoặc hơn; timeout=0 chỉ dùng khi
      chắc chắn user sẽ tương tác, tránh treo flow vô hạn.
    · defaultValue — cho confirm set false; cho prompt set null.

  ERROR HANDLING
    · Bọc bước quan trọng trong try/mode=retryCatch.
    · throw/mode=structured cho error có code + meta.
    · try/mode=multiCatch để phân loại error theo code.

  DEBUG
    · Bật Live mode ở tab Biến runtime để xem giá trị realtime.
    · log/mode=structured với data object dễ debug hơn message.
    · Dùng screenshot/mode=element để debug UI state.
    · Dialog result được log inline trong log panel (viền xanh).

  PERFORMANCE
    · Delay mặc định 0ms — thêm delay khi cần.
    · scroll/mode=infinite có maxScrolls bảo vệ — đừng đặt quá lớn.
    · ChromeWeb nhanh hơn CDP — chỉ dùng trusted khi thật cần.
    · Dialog notify fire-and-forget — không block flow.
    · Undo stack bounded 30MB — không lo memory leak khi edit lâu.
    · Log LRU 5000 stepKey — flow dài không leak.

================================================================================
18. TROUBLESHOOTING
================================================================================

  "Không inject được content script"
    → Reload tab đích (F5) — content script tự inject lại.
    → Kiểm tra URL — chrome://, edge:// không inject được.
    → Kiểm tra double-inject guard: window.__PenAutoWeb._injectCount.

  "CDP attach thất bại"
    → Kiểm tra Chrome version ≥ 116.
    → Chrome hiển thị banner vàng "Đang debug" khi attach thành công.
    → Nếu bị từ chối — mở chrome://extensions/ xem log.
    → CDP auto-disable sau 3 failure liên tiếp — restart extension.

  "screenshot/mode=fullpage cần CDP"
    → Bật trusted: true cho block hoặc opt.trusted=true.
    → DOM adapter chỉ support mode=viewport.

  "Import XLSX thất bại"
    → Cần Chrome 116+ (CompressionStream/DecompressionStream).
    → File hỏng hoặc không phải .xlsx thật.

  "Vault không mở được sau khi restart"
    → Session pass tự xoá khi đóng browser hoàn toàn.
    → Unlock lại bằng passphrase gốc.

  "Flow bị treo ở scroll/mode=infinite"
    → Giảm maxScrolls (mặc định 50).
    → Set stopCond dừng sớm — VD: {{ iteration >= 20 }}.

  "sleep/mode=until không thoát"
    → Bắt buộc maxMs > 0 (schema validate).
    → Cond phải eventual TRUE — kiểm tra biến có update không.

  "select không match option"
    → Kiểm tra option có attribute value (mode=value).
    → Mode=label match exact trước, includes sau.
    → Với custom dropdown — dùng click/sequence mode thay.

  "Dialog không hiển thị (notify)"
    → Kiểm tra tab đích có content script không (F5 reload).
    → Xem Console tab đích — tìm lỗi CSP/injection.
    → Nếu page có CSS reset aggressive → #paw-notify-root vẫn
      override qua !important.

  "Dialog blocking treo flow"
    → Timeout mặc định 60000ms; set timeout ngắn hơn nếu cần.
    → Nhấn ESC hoặc click backdrop để cancel (nếu closeOnEsc).
    → Kiểm tra xem user có tương tác không — log step.start hiện
      "⟳" nếu đang chờ.

  "Scenario load từ tab khác làm mất thay đổi"
    → Designer có SAVE_GUARD_MS=5000 — bảo vệ vừa save.
    → Xung đột hiện toast cảnh báo — chọn Revert hoặc giữ.

  "Storage báo E_QUOTA"
    → Manifest có unlimitedStorage → quota rất lớn.
    → Kiểm tra file rác trong Files tab.
    → Xoá checkpoint cũ qua GET/CLEAR_CHECKPOINT.

  "MV3 SW bị kill giữa flow dài"
    → Keep-alive alarm 20s giữ SW active khi flow đang chạy.
    → Nếu vẫn bị kill → Scheduler resume từ checkpoint.

  "Log quá nhiều làm chậm Designer"
    → Log buffer 2000 dòng (ring buffer).
    → Bật filter level warn/error để ẩn info/debug.
    → Tắt auto-scroll nếu không cần.

  "WebRouter tự tắt CDP"
    → Auto-disable sau 3 failure liên tiếp.
    → Reload extension hoặc mở lại tab đích.

  ⭐ "Schema lỗi: steps[N]: type không hỗ trợ 'if'"
    → Bug tồn tại từ v3.12 → v3.19.0.
    → Fix ở v3.20.0: thêm entry `if` vào STEP_TYPES.
    → Nếu vẫn lỗi: reload extension + đóng tab Designer cũ
      (ES module được cache per document, F5 chưa đủ).

  ⭐ "Schema lỗi: steps[N].simple: thiếu selector"
    → Không phải bug — schema chặn block click chưa điền selector.
    → Vào Designer → chọn block → tab Chi tiết → điền Selector.
    → Hoặc tắt block đó (bỏ tick cột "Bật") rồi Save.

  ⭐ "Uncaught SyntaxError: Duplicate export 'X'"
    → Bug hiếm khi tách module Designer.
    → Nguyên nhân: hàm vừa export inline tại khai báo,
      vừa re-export ở block cuối designer.js.
    → Fix: chỉ re-export `state` ở block cuối; các hàm khác
      đã có `export` inline.

================================================================================
19. CHANGELOG GẦN ĐÂY
================================================================================

  Xem CHANGELOG.md để biết chi tiết đầy đủ.
  README chỉ giữ 3 phiên bản gần nhất.

  ────────────────────────────────────────────────────────────────────
  [3.107.0] — Excel 2021: SPARKLINES (Line/Column/Win-Loss) + .xlsx x14
  ────────────────────────────────────────────────────────────────────

    · FEATURE: `core/table/sparklines.js` (mới) — model + render math thuần:
      3 loại line/column/stacked (Win/Loss), 8 màu, flags High/Low/First/
      Last/Negative/Markers, displayXAxis/Hidden/EmptyCells (gap/zero/span),
      axis individual/group/custom (manualMin/Max), rightToLeft; cột có
      baseline 0 đúng Excel; SVG dựng trong core.
    · FEATURE: Insert ▸ Sparklines (Đường/Cột/Được-Thua) → dialog vùng dữ liệu
      + ô đích (đích 1 cột ↔ mỗi hàng; đích 1 hàng ↔ mỗi cột); tab ngữ cảnh
      "Sparkline" sửa dữ liệu/loại/show/màu/trục/xoá; render trong ô bằng
      `.spk-cell` (z-index -1, dưới chữ); tôn trọng displayHidden.
    · FEATURE: `.xlsx` round-trip `x14:sparklineGroups` trong extLst (đúng thứ
      tự colorSeries→…→sparklines, `xm:f`/`xm:sqref`, extLst cuối worksheet);
      chèn/xóa hàng-cột dời sparkline theo (`shiftSparklinesForSheet`).
    · +62 test (core 29 · UI 28 · xlsx 5) — check-all PASS · eslint 0 ·
      check-types OK (0) · coverage 75.91/65.44/63.41 · 1613/1613 test ·
      screenshot `sparkline` mới (20 baseline).

  ────────────────────────────────────────────────────────────────────
  [3.106.0] — Excel 2021: BẢNG (Tables / ListObject) + tham chiếu có cấu trúc
  ────────────────────────────────────────────────────────────────────

    · FEATURE: bảng thật theo model Excel — `core/table/tables.js` (mới):
      createTable/removeTable/rename/resize, 9 Table Style OOXML, header/
      totals row, banded rows/columns, tên bảng duy nhất toàn workbook,
      tự mở rộng khi gõ ngay dưới/bên phải bảng.
    · FEATURE: tham chiếu có cấu trúc `Table1[Cột]`, `Table1[#All/#Headers/
      #Data/#Totals]`, `[@Cột]` (This Row), span `[[A]:[B]]`, escape ký tự
      đặc biệt — nở thành A1 ở cả evaluate lẫn extractDependencies nên
      depgraph tính lại đúng; `SUBTOTAL(1..11,…)` + hằng lỗi #REF!/#VALUE!.
    · FEATURE: tab ngữ cảnh "Bảng" (Table Tools): đổi tên, Header/Total Row,
      Band Rows/First/Last Column, Filter Button, Hàm Total (SUBTOTAL),
      gallery 9 style, Resize, Convert to Range (đóng băng ref + bake màu),
      Delete; Ctrl+T mở dialog tạo bảng (đoán header); nút lọc dùng chung
      AutoFilter của sheet.
    · FEATURE: `.xlsx` round-trip tableParts (table1.xml + autoFilter +
      totalsRow + tableStyleInfo); đổi tên bảng viết lại công thức.
    · +84 test (tables core 44 · tables UI 20 · contextual/insert/styles
      cập nhật) — check-all PASS · eslint 0 · check-types OK (0) · coverage
      75.78/65.10/63.06 · 1564/1564 test · smoke-chrome PASS (core) ·
      screenshot `table` mới (19 baseline, diff 0.00%).

  ────────────────────────────────────────────────────────────────────
  [3.105.0] — Excel 2021: Conditional Formatting ĐẦY ĐỦ (9 kiểu + Manage Rules)
  ────────────────────────────────────────────────────────────────────

    · FEATURE: đủ 9 kiểu rule Excel 2021 — so sánh giá trị (13 toán tử), chứa
      chuỗi, công thức, Top/Bottom N, trên/dưới trung bình (theo σ), trùng/duy
      nhất, THANH DỮ LIỆU, THANG MÀU, BỘ BIỂU TƯỢNG (18 bộ icon OOXML). Logic
      thuần ở `core/table/condformat.js` (stats/percentile/ngưỡng/trục 0),
      CRUD + đánh giá ở `workbook.js`, vẽ lên ô ở `sheet.core.js`/`sheet.render.js`.
    · FEATURE: hộp "Quản lý định dạng có điều kiện" (`sheet.condformat.js`, tách
      từ `sheet.cells.js`) — danh sách theo độ ưu tiên, Lên/Xuống/Sửa/Xoá,
      "Dừng nếu đúng", thống kê vùng live; rule mới luôn trên cùng; ưu tiên cao
      nhất thắng khi trùng tính chất (đúng Excel).
    · FEATURE: rule "custom" viết công thức neo theo ô ĐẦU TIÊN của vùng
      (`{{ MOD(A1,2)=0 }}`) — tham chiếu tương đối tự dịch cho từng ô, $ giữ
      nguyên (`shiftFormulaRefs`); kiểu cũ `{{ value > 3 }}` vẫn chạy.
    · FEATURE: `.xlsx` round-trip đủ 9 kiểu (cfRule/cfvo/dxf/priority/stopIfTrue).
    · FIX: thanh dữ liệu vẽ hẹp gấp 10 lần (bo tròn `/100` → `/10`).
    · TOOLING: kịch bản screenshot `condformat` + baseline mới; smoke-chrome mở
      `sheet.html` thật và kiểm DOM (gradient + `.cf-icon svg`); sửa recRoundtrip
      flaky (timer của tab ẩn bị Chrome giãn nhịp).
    · +110 test (condformat core 64 · CF UI 33 · xlsx round-trip 13) —
      check-all PASS · eslint 0 · check-types OK (0) · coverage 75.59/64.53/62.65 ·
      1480/1480 test · smoke-chrome PASS (core).

  Các phiên bản cũ hơn (≤ v3.104.0) xem git history / CHANGELOG.md.

================================================================================
20. KIỂM THỬ (TEST FRAMEWORK)
================================================================================

  Chạy toàn bộ test (dùng node:test có sẵn, Node 18+):

    node --test "tests/**/*.test.mjs"

  Tooling chuẩn hóa (xem docs/STANDARDS.md · docs/DEFINITION_OF_DONE.md ·
    docs/RELEASE_CADENCE.md · docs/CONTRIBUTING.md):
    node tools/check-all.mjs     — syntax · imports · cycles · limits · logging · headers · war · version (gate)
    node tools/smoke-ui.mjs      — nạp đồ thị Sheet IDE dưới DOM stub
    npm run smoke:chrome         — smoke Chrome/Chromium THẬT (CDP): extension · content · Designer · executeScript · debugger · offscreen · webRequest · SW restart
    npm run lint                 — ESLint (gate: 0 error + 0 warning, `--max-warnings 0`)
    npm run typecheck            — ratchet: số lỗi type không tăng (baseline JSDoc)
  (npm install cho dev tooling — runtime extension vẫn zero-dependency.
   Hoặc: npm run check · npm run smoke · npm test · npm run verify.)

  Khung tests/ mirror src/ — 1 file test cho 1 module:
    blockDefs.migrate/compile · designer.core/store/log.format/panels ·
    panels.dom + panels.render (DOM giả; render MỌI loại block) +
    panels.interaction (mô phỏng click/blur) · vm.wrap ·
    vm.control (CHẠY scenario thật qua VM: control/exception/data/Sheet) ·
    transforms · depgraph · table.formula · table.xlsx (round-trip) ·
    notify (DOM stub) · schema + schema.validate · scheduler · bridge ·
    adapters.storage · adapters.chrome (ChromeWeb/ChromeNet/WebRouter) ·
    adapters.cdpweb (fake cdp.send) · cdp (chrome.debugger stub) ·
    designer.settings (guard wiring settings sync) ·
    evaluator · state · checkpoint · errors · version (+ helpers.mjs).
  Golden fixtures versioned ở tests/fixtures/ (flat/nested/legacy +
    expected): refactor thuần túy không được làm golden đỏ.
  Checklist thủ công trên Chrome thật: docs/RELEASE_CHECKLIST.md.

  Quy ước: thêm test hồi quy cho mọi fix mới; refactor chạy lại toàn bộ
  để chứng minh không đổi hành vi (xem mục 19).

================================================================================
END OF README
================================================================================