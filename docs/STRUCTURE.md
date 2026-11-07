 # PenAutoWeb — Cấu trúc dự án

  ## Sơ đồ cây

  src/
    adapters/
      chrome/
        ChromeWeb.js       ❄ Stable   DOM adapter qua content script
        CDPWeb.js          🔥 Hot      CDP adapter qua chrome.debugger
        ChromeNet.js       ❄ Stable   Network adapter
        ChromeStorage.js   ❄ Stable   Storage adapter
        WebRouter.js       🔥 Hot      Router chọn adapter theo opt
      interfaces/
        IWeb.js            🎯 Contract Interface Web
        INet.js            🎯 Contract Interface Network
        IStorage.js        🎯 Contract Interface Storage
        IData.js           🎯 Contract Interface Data

    content/
      namespace.js         ❄ Stable   window.__PenAutoWeb
      selector.js          ❄ Stable   resolve CSS/XPath/text/aria
      actions.js           🔥 Hot      Mode-aware DOM handlers
      bootstrap.js         ❄ Stable   Message listener
      recorder.js          ❄ Stable   Bắt sự kiện DOM + fingerprint — v3.101.0

    core/
      exception/           ❄ Stable   errors, retry, checkpoint
      expression/
        evaluator.js       🔥 Hot      Pratt parser + AST eval
      ir/
        schema.js          🧩 Facade  validateScenario dispatcher + RE-EXPORT
        schema.constants.js ❄ Stable  VALID_* sets + STEP_TYPES (dữ liệu thuần)
        schema.validate.data.js    ❄ Stable Validators input/click/set/math
        schema.validate.actions.js ❄ Stable Validators "9 action cuối"
        schema.validate.control.js ❄ Stable Validators control/exception
        schema.validate.misc.js    ❄ Stable Validators extract/if/wait/legacy
        schema.validate.dialog.js  ❄ Stable Validators dialog
        schema.validate.shared.js  ❄ Stable Validator dùng chung (click pre/waitAfter)
      recorder/
        convert.js         ❄ Stable   fingerprint → selector + events → steps — v3.101.0
      table/               ❄ Stable   Sheet engine (formula, xlsx, ...)
        tables.js          ❄ Stable   Excel Tables (ListObject): model +
                                        structured refs + xlsx parts — v3.106.0
        sparklines.js      ❄ Stable   Sparklines: model + scale + SVG +
                                        x14 round-trip (thuần) — v3.107.0
      vm/
        vm.js              🔥 Hot      Interpreter + dispatcher + scope/checkpoint (VM)
        vm.control.js      ❄ Stable   9 master Control + Exception (VMControl) — v3.103.0
        vm.table.js        ❄ Stable   Table step + read/write binding (VMTable) — v3.103.0
        vm.web.js          ❄ Stable   Web-action + click/input + wait/extract/sleep/log/dialog
        vm.helpers.js      ❄ Stable   Helper dùng chung (sleep/shape/step-meta/table helpers)
        scope.js           ❄ Stable   Scope chain
        transforms.js      ❄ Stable   Transform chain

    platform/
      cdp/CDP.js           ❄ Stable   chrome.debugger wrapper
      chrome/
        bridge.js          ❄ Stable   UI ↔ background
        tabTarget.js       ❄ Stable   Chọn tab đích thuần (preferred/active/
                                      lastAccessed) — v3.108.0
        Downloader.js      ❄ Stable   Data URL / offscreen

    runtime/
      context.js           ❄ Stable   RunContext
      scheduler.js         🔥 Hot      Queue + checkpoint + persist
      schedule.js          ❄ Stable   Lịch chạy scenario (alarms) — v3.100.0

    shared/
      constants.js         🎯 Contract MSG + storage prefix
      crypto.js            ❄ Stable   AES-GCM + PBKDF2
      logger.js            ❄ Stable   Buffer + logStructured/logTable
      notify.js            ❄ Stable   Toast / Banner / Progress
      sensitive.js         ❄ Stable   SensitiveValue + markSensitive/redact
      vault.js             ❄ Stable   Credential manager

    ui/
      blockDefs.js         🎯 Contract ⭐ Facade re-export (nguồn sự thật)
      blockDefs.helpers.js ❄ Stable   setNested/getNested/makeId + detect
      blockDefs.defaults.js🎯 Contract Mọi *_DEFAULTS + BLOCK_DEFS + factory
      blockDefs.migrate.js 🔥 Hot      27 cặp is*/migrate* + registry generic
      blockDefs.compile.js ❄ Stable   createBlock + compileBlock/compileScenario (decompile → designer.core)
      panelRegistry.js     🎯 Contract Registry cho panel
      designer.html/js     🔥 Hot      Designer entry (init + wire)
      designer.state.js    ❄ Stable   State singleton + undo/redo
      designer.core.js     🔥 Hot      Pure logic (BlockTree + compile)
      designer.analyze.js  ❄ Stable   analyzeVariables + inferVarType (pure)
      designer.log.js      ❄ Stable   Log buffer + RAF render (facade)
      designer.log.format.js ❄ Stable  fmtStepStart/fmtStepEnd (pure)
      designer.panels.js   🎯 Contract Facade re-export 3 tab
      designer.panels.ctx.js 🎯 Contract hooks + renderers + getPanelCtx
      designer.panels.detail.js 🔥 Hot Tab Chi tiết
      designer.panels.vars.js   🔥 Hot Tab Biến runtime
      designer.panels.config.js 🔥 Hot Tab Thông tin + health check
      designer.store.js    🔥 Hot      Event-bus + render scheduler
      designer.table.js    🔥 Hot      Palette + step table
      options.html/js      🔥 Hot      IDE UI
      sheet.html/js        🔥 Hot      Sheet IDE (entry)
      sheet.core.js        ❄ Stable   Sheet IDE — Core (state/DOM/helpers/
                                        sizes/formula glue/format/
                                        conditional format/filter model)
      sheet.render.js      🔥 Hot      Sheet IDE — Render layer (render +
                                        selection + scroll-sync)
      sheet.io.js          ❄ Stable   Sheet IDE — IO (send/load)
      sheet.history.js     ❄ Stable   Sheet IDE — History (undo/save)
      sheet.edit.js        🔥 Hot      Sheet IDE — Edit/formula
      sheet.clipboard.js   ❄ Stable   Sheet IDE — Clipboard
      sheet.borders.js     🔥 Hot      Sheet IDE — Borders
      sheet.filtersort.js  ❄ Stable   Sheet IDE — Filter dropdown + Sort
      sheet.layout.js      🔥 Hot      Sheet IDE — Layout (tabs/resize/…)
      sheet.cells.js       🔥 Hot      Sheet IDE — cells (validation/Excel B/
                                        info/merge)
      sheet.condformat.js  ❄ Stable  Sheet IDE — Conditional Formatting
                                        (9 kiểu + Manage Rules) — v3.105.0
      sheet.tables.js      ❄ Stable   Sheet IDE — Excel Tables (Create Table +
                                        Table Tools + Total Row) — v3.106.0
      sheet.sparklines.js  ❄ Stable   Sheet IDE — Sparklines (Insert + tab
                                        ngữ cảnh + render ô) — v3.107.0
      sheet.datatools.js   🔥 Hot      Sheet IDE — data tools (format/dup/
                                        text-to-cols/print/find/named range)
      sheet.xlsio.js       ❄ Stable   Sheet IDE — xlsx/csv import+export
      sheet.interaction.js 🔥 Hot      Sheet IDE — interaction (mouse/fill/
                                        Excel C/context menu/mini toolbar)
      sheet.runtime.js     ❄ Stable   Sheet IDE — runtime sync/message
      sheet.keyboard.js    ❄ Stable   Sheet IDE — keyboard shortcuts
      sheet.ribbon.js      ❄ Stable   Sheet IDE — ribbon
      sheet.help.js        ❄ Stable   Sheet IDE — Help dialog (thay doc-sheet)
      sheet.backstage.js   ❄ Stable   Sheet IDE — File/Backstage + ribbon collapse
      sheet.commands.js    ❄ Stable   Sheet IDE — Command Registry (ribbon/mini/menu)
      sheet.namebox.js     ❄ Stable   Sheet IDE — Name Box (địa chỉ/vùng/tên/sheet)
      sheet.functions.js   ❄ Stable   Sheet IDE — Insert Function dialog
      sheet.view.js        ❄ Stable   Sheet IDE — view modes (Normal/Page Layout/Page Break)
      sheet.clear.js       ❄ Stable   Sheet IDE — Clear (All/Formats/Contents/Comments)
      sheet.prompt.js      ❄ Stable   Sheet IDE — prompt dialog dùng chung
      sheet.icons.js       ❄ Stable   Sheet IDE — icon SVG dùng chung
      sheet.tellme.js      ❄ Stable   Sheet IDE — Tell-me search (lệnh/trợ giúp)
      sheet.insert.js      ❄ Stable   Sheet IDE — Insert (Create Table + Symbol)
      sheet.pagelayout.js  ❄ Stable   Sheet IDE — Page Layout (margins/orientation/print)
      sheet.styles.js      ❄ Stable   Sheet IDE — Cell Styles + Format as Table
      sheet.launchers.js   ❄ Stable   Sheet IDE — group launcher + ARIA ribbon
      sheet.keytips.js     ❄ Stable   Sheet IDE — KeyTips 2 cấp (Alt)
      sheet.menus.js       ❄ Stable   Sheet IDE — context menus (ô/cột/hàng) registry
      sheet.sheets.js      ❄ Stable   Sheet IDE — ẩn/hiện · move/copy · menu tab
      sheet.groups.js      ❄ Stable   Sheet IDE — nhóm sheet (Ctrl/Shift · Select All)
      sheet.statusbar.js   ❄ Stable   Sheet IDE — status bar (mode · AutoCalc · zoom)
      sheet.undobtn.js     ❄ Stable   Sheet IDE — undo/redo buttons
      sheet.hooks.js       🎯 Contract Sheet IDE — Hooks registry
                                        (render ↔ feature module)
      sheet.floating.js    ❄ Stable   Sheet IDE — drag/resize chart+picture
                                        (pure helpers + wireFloating) — v3.102.0
      sheet.contextual.js  ❄ Stable   Sheet IDE — tab ngữ cảnh Biểu đồ/Ảnh/
                                        Bảng/Sparkline (show/hide) — v3.107.0
      sheet.split.js       ❄ Stable   Sheet IDE — Split view 4 pane
                                        (computeSplit thuần; KHÔNG import
                                        render.js — vẽ qua H.renderAll) — v3.102.0
      workbookHelpers.js   ❄ Stable   Helper cho workbook
      panels/              🔥 Hot      27 master panels + base helpers

    background.js          ❄ Stable   Service worker

  tests/ (zero-dep, chạy: node --test "tests/**/*.test.mjs")
    helpers.mjs            Stub DOM/chrome + memStorage + normalize id
    *.test.mjs             1 file test cho 1 module (mirror src/)
    fixtures/              JSON versioned (flat/nested/legacy + expected)
    version.test.mjs       Khóa đồng bộ manifest/constants/namespace/package/docs

  tools/ (zero-dep, chạy: node tools/check-all.mjs · node tools/smoke-ui.mjs)
    check-syntax.mjs       node --check mọi .js/.mjs
    check-imports.mjs      import tương đối resolve được
    check-cycles.mjs       Tarjan SCC — 0 vòng import
    check-limits.mjs       hợp đồng LIMITS (frozen + khóa bound)
    check-logging.mjs      ratchet console.* (+ allowlist JSON)
    check-war.mjs          web_accessible_resources = danh sách TỐI THIỂU (--write)
    smoke-chrome.mjs       smoke Chrome/Chromium THẬT (CDP): extension · content · designer · executeScript · debugger · offscreen · webRequest · SW restart
screenshots.mjs        screenshot + pixel-diff 17 màn hình Sheet IDE (CDP, zero-dep) · `npm run shots`
    check-types.mjs        ratchet typecheck (tsc) ↔ typecheck-baseline.json
    check-coverage.mjs     ratchet coverage (node --experimental-test-coverage) ↔ coverage-baseline.json
    version.mjs            quản lý phiên bản một nguồn (check/set/bump)
    check-headers.mjs      header comment mỗi module (--strict = gate)
    check-all.mjs          chạy các cổng trên (gate: +war +version)
    smoke-ui.mjs           nạp đồ thị Sheet IDE dưới DOM stub
    logging-allowlist.json allowlist console.* theo file (ratchet)
    typecheck-baseline.json số lỗi type tối đa cho phép (ratchet)
    coverage-baseline.json % line/branch/funcs tối thiểu (ratchet)

  .github/workflows/ci.yml  CI: check-all + smoke + eslint + tsc + test
  .gitignore · .gitattributes  Git: bỏ file rác · thống nhất LF
  eslint.config.js          ESLint 10 flat config (npm run lint — gate 0 error)
  tsconfig.json             TypeScript checkJs (npm run typecheck — informational)
  package.json (devDeps)    ESLint · TypeScript (dev/CI) — runtime vẫn zero-dep

  docs/
    STRUCTURE.md           File này (cấu trúc dự án)
    CONTRIBUTING.md        Quy trình Git + lint/typecheck + bump/CHANGELOG
    CONVENTIONS.md         Nested/migrate/đặt tên/signal/routing
    API_CONTRACTS.md       IWeb/MSG/panel-registry/logger/VM-dispatcher
    STANDARDS.md           Chuẩn tổng hợp (chuẩn hóa v3.20.7)
    TECH_DEBT.md           Nợ kỹ thuật đã biết (god-file · typecheck · lint · chưa nối dây)
    DEFINITION_OF_DONE.md  Checklist hoàn thành cho mọi thay đổi
    RELEASE_CADENCE.md     Quy ước phiên bản + cổng + nhịp phát hành
    RELEASE_CHECKLIST.md   Checklist thủ công trên Chrome thật

  ## Legend
    🎯 Contract — interface / constants / registry. KHÔNG sửa tuỳ tiện.
    🔥 Hot      — file hay sửa, có thể cần upload bổ sung.
    ❄ Stable   — file ít sửa, tin cậy được.

  ## Dependency Designer (1 chiều, không circular)
    designer.js (entry)
        ├── designer.state.js   (leaf — chỉ import LIMITS)
        ├── designer.core.js    (import blockDefs facade + state)
        ├── designer.store.js   (leaf — event-bus, không import nội bộ)
        ├── designer.log.js     (import core + log.format)
        ├── designer.panels.js  (facade → ctx/detail/vars/config)
        └── designer.table.js   (import state + core)
    designer.panels.ctx.js ← detail/vars/config ← designer.panels.js (facade)
    Gọi chéo tab qua renderers.*?.() (populate ở import-time).
    blockDefs.js (facade) → helpers ← defaults ← migrate ← compile.

  ## File phụ thuộc chính
    blockDefs.js  → được import bởi: schema.js, tất cả panels,
                    designer.core.js, panels/index.js
                    (facade re-export — import path không đổi)
    schema.js     → được import bởi: designer.js, options.js
    IWeb.js       → được implement bởi: ChromeWeb, CDPWeb, WebRouter
    constants.js  → được import bởi gần như mọi file

  ## Dependency Sheet IDE (1 chiều, không circular) — v3.20.6
    sheet.js (entry thuần: imports + H registry + INIT)
        ├── sheet.interaction.js → { cells, datatools, xlsio }
        ├── sheet.keyboard.js    → { datatools, cells, interaction, tables }
        ├── sheet.styles.js · sheet.insert.js → sheet.tables.js (1 chiều)
        ├── sheet.sparklines.js → core/table/sparklines.js + sheet.contextual.js
        │                         (1 chiều; tab ngữ cảnh thứ 4)
        ├── sheet.ribbon.js      → datatools
        ├── sheet.layout.js      → sheet.edit.js
        ├── sheet.filtersort.js  → sheet.borders.js
        ├── sheet.borders.js     → { sheet.clipboard.js, sheet.edit.js }
        ├── sheet.cells.js · sheet.condformat.js · sheet.datatools.js · sheet.xlsio.js
        ├── sheet.runtime.js · sheet.statusbar.js · sheet.undobtn.js
        ├── sheet.clipboard.js · sheet.edit.js
        ├── sheet.history.js     UNDO/REDO + SAVE/REVERT
        │       ├── sheet.io.js     SEND/LOAD
        │       │     └── sheet.render.js  render/selection/scroll-sync
        │       │           ├── sheet.core.js  (LÁ → ../core/table · ../shared)
        │       │           └── sheet.hooks.js
        │       └── sheet.hooks.js
        └── sheet.io.js · sheet.render.js · sheet.core.js · sheet.hooks.js
    Render + history gọi ngược feature qua H.<fn>?.() (16 hook) — KHÔNG
    import chéo. sheet.js nạp Object.assign(H, {...}) ngay trước INIT.
    P1 = core · P2 = render/hooks · P3 = io/history · P4 = feature batch 1 ·
    P5 = feature batch 2 (HOÀN TẤT: sheet.js 7518 → 232 dòng entry,
    20 module, 0 vòng).
