# PenAutoWeb — Hợp đồng API

  ## 1. IWeb (adapters/interfaces/IWeb.js)
    async navigate(url, opt)
    async click(selector, opt)
    async input(selector, value, opt)
    async select(selector, value, opt)
    async check(selector, value, opt)
    async hover(selector, opt)
    async scroll(selector, opt)
    async upload(selector, path, opt)
    async wait(args, opt)
    async waitFor(selector, opt)
    async waitNav(opt)
    async waitNet(pattern, opt)
    async waitAny(args, opt)
    async extract(selector, opt)
    async screenshot(opt)

  ## 2. WebRouter routing
    navigate(url, opt)   → opt.force==="cdp" ? cdp : dom
    screenshot(opt)      → mode==="viewport" ? _pick(opt) : cdp-only
    upload(selector,...) → luôn dom
    Còn lại              → _pick(opt) (theo opt.trusted / opt.force)

  ## 3. MSG types (shared/constants.js)
    CORE    : RUN_SCENARIO RUN_INLINE ABORT_SCENARIO CLEAR_QUEUE
              LIST_SCENARIOS SAVE_SCENARIO DELETE_SCENARIO
              GET_LOG CLEAR_LOG GET_STATE
              LIST_CHECKPOINTS GET_CHECKPOINT CLEAR_CHECKPOINT
    CS      : CS_ACTION CS_PING CS_READY
    MISC    : EVT SCREENSHOT WAIT_NET
    VAULT   : VAULT_UNLOCK LOCK LIST GET PUT REMOVE REHYDRATE
              CHANGE_PASS CLEAR
    FILE    : FILE_LIST GET PUT REMOVE UPLOAD DOWNLOAD
    SHEET   : SHEET_PUT_EDITING GET_EDITING CLEAR_EDITING
              SHEET_UPDATE GET_UPDATE CLEAR_UPDATE SHEET_UPDATED
    SCHEDULE: SCHEDULE_LIST PUT REMOVE RUN_NOW          ← v3.100.0
              · PUT: { schedule: { id, scenarioId, mode once|interval,
                when | periodMinutes, enabled?, inputs? } } → { schedule }
              · REMOVE/RUN_NOW: { id }; RUN_NOW → { flowId }
    REC     : REC_START STOP STATE CLEAR EVENT          ← v3.101.0
              · START: { tabId? } → { tabId } (mặc định Tab đích)
              · STOP: → { events, startedAt, tabId } (đặt endedAt)
              · STATE: → { session | null } { tabId, startedAt, count,
                lastUrl, endedAt? }
              · CLEAR: → {} (hủy phiên; events đã thu vẫn trả về khi STOP)
              · EVENT: content → SW fire-and-forget
                { kind, fp, value, extra?, url, ts }

  ## 4. Panel registry contract
    registerPanel(type, { render, bind })
    render(b, ctx) → HTML string
    bind(b, ctx)   → void
    ctx = { state, pushUndo, renderPanel, renderTable, renderAll,
            setMasterStatus, toastOk/Warn/Err/Info, notify, log,
            findBlock, openFilePicker, send, ... }

  ## 5. Logger contract
    logger.trace/debug/info/warn/error(msg)
    logger.logStructured(level, label, data)   ← v3.16.0
    logger.logTable(level, label, rows)         ← v3.16.0
    logger.dump() → array {ts, level, msg, tool}
    logger.clear()
    logger.setLevel(level)
    logger.addSink(fn)

  ## 6. VM dispatcher pattern
    async _runXxxStep(step, scope, ev) {
      if (!isXxxNested(step)) step = this._wrapFlatXxx(step);
      const mode = step.mode || DEFAULT;
      switch (mode) { case "a": ...; case "b": ...; }
    }

  ## 7. Adapter fallback rule
    CDP disabled → E_USER, gợi ý bật trusted
    Mode không hỗ trợ ở DOM → throw E_USER để WebRouter fallback CDP

  ## 8. VM event redaction (v3.99.0)
    onEvent step.end: `result` đi qua redact() — giá trị nhạy cảm
    (vault/SensitiveValue) → "***". Designer/Live Mode/history chỉ
    đọc event → luôn thấy "***".
    VM.run() flow result KHÔNG redact — flow vẫn dùng giá trị thật.

  ## 9. Alarm names (v3.100.0)
    paw.keepAlive — keep-alive 20s khi flow active (when-based)
    paw.tick      — backup 1 phút cho queue
    paw.sched:<id> — lịch scenario (ScheduleRegistry); alarm fire
    → enqueue scenario + keep-alive; once tự disable (markFired)

  ## 10. Recorder contract (v3.101.0)
    · Content (recorder.js): NS.recorder bắt click/dblclick/contextmenu/
      input/change/keydown Enter + fingerprint {id, ariaLabel, text,
      tag, inputType, cssPath} — KHÔNG tự resolve selector.
    · SW: phiên lưu storage.session key "paw:rec.session" (sống sót
      qua SW restart; mất khi đóng trình duyệt); persist debounce 400ms.
    · Conversion (core/recorder/convert.js, pure/Node-testable):
      fingerprintToSelector() → #id → aria= → text= → cssPath;
      eventsToSteps() cap LIMITS.REC_MAX_EVENTS (500), dedup input/
      navigate liên tiếp, validateScenario defensive.
    · Designer: poll REC_STATE 1s → endedAt (tab đóng) → STOP + insert
      qua decompileList + insertManyForNewActions (undo được).
    · CS_ACTION cmds: rec.start / rec.stop / rec.state (qua bootstrap).
    · REDACT: input type=password → value "***" + extra.sensitive
      (không ghi plaintext — đồng bộ triết lý redact v3.99.0).
  ## 11. Sheet DTO additions (v3.102.0)
    · sheet.split = {x, y} — px tại zoom 1 (0/0 = không split);
      normalizeWorkbook/createSheet khởi tạo; split ↔ freeze loại
      trừ nhau (freeze thắng khi cả hai cùng có).
    · chart/picture: thêm dx/dy (px @ zoom 1, mặc định 0) +
      naturalW/naturalH cho picture (fallback w/h).
    · sheet.html DOM ids mới (internal UI — tooling/test dùng):
      btnSplit btnRemoveSplit splitTL splitTR splitBL splitBarV splitBarH
      btnViewGallery viewGallery btnCommentPrev btnCommentNext
      charttools picturetools (ribbon-tab-ctx + data-ribbon-panel)
      chartTypeDropdown chartRangeDialog btnChartType btnChartRange
      btnChartDelete btnPicChange btnPicReset btnPicDelete.
