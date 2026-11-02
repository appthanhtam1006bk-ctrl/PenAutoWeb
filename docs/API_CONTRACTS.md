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