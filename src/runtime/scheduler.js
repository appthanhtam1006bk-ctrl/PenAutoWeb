// ============================================================
// PenAutoWeb — runtime/scheduler.js
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Checkpoint v2 (debounce 2s + batch) — không còn save mỗi step
//   · Persist lock LRU 100 — chống race khi 2 flow cùng ghi block
//   · MV3 keep-alive hooks: `hasRunningFlow()`, `hasPending()`
//     để background.js dùng schedule alarm
//   · Quota-aware persist: bắt E_QUOTA → emit event + skip
//   · RunContext tracking: markStep/markError + recordHistory
//   · Storage.setMany/flush — batch persist workbook
//   · Scheduler.clearCheckpoint dùng storage batch
//   · Dispose — clear timers, flush pending, detach vm
// ============================================================

import { k, LIMITS } from "../shared/constants.js";
import { VM } from "../core/vm/vm.js";
import { Checkpoint } from "../core/exception/checkpoint.js";
import { RunContext, getFlowHistory } from "./context.js";
import { RpaError, ErrCode, isRpaError } from "../core/exception/errors.js";

// ============================================================
// SCHEDULER
// ============================================================
export class Scheduler {
  /**
   * @param {object} opts
   * @param {object}   opts.adapters          — { web, net }
   * @param {object}   opts.logger            — Logger
   * @param {object}   opts.storage           — IStorage (ChromeStorage / MemoryStorage)
   * @param {function} opts.onEvent           — broadcast event ra UI
   * @param {function} opts.onWorkbookChange  — persist workbook khi table ghi
   *                                            signature: ({flowId, scenarioId, blockId, workbook}) => Promise
   */
  constructor({ adapters, logger, storage, onEvent, onWorkbookChange }) {
    this.adapters = adapters;
    this.logger = logger;
    this.storage = storage;

    this._userOnEvent = onEvent || (() => {});
    this.onWorkbookChange = onWorkbookChange || (async () => {});

    this.onEvent = (e) => this._handleEvent(e);

    this.queue = [];
    this.running = null;         // { item, vm, ctx }
    this.scenarios = new Map();
    this.globalHandler = null;

    // ─── Checkpoint v2 ───
    this.checkpoint = new Checkpoint(storage, { logger });

    // ─── Persist lock LRU ───
    // key = "scenarioId::blockId", value = Promise
    // Bound để tránh leak với flow dài
    this._blockLocks = new Map();
    this._blockLockMax = LIMITS.PERSIST_LOCK_LRU;
  }

  // ============================================================
  // EVENT HANDLING (wrap)
  // ============================================================
  _handleEvent(e) {
    // ─── Persist workbook hook ───
    if (e && e.type === "table.workbook-changed" && e.workbook && e.blockId) {
      const item = this.running && this.running.item;
      const scenarioId = (item && item.scenarioId) || e.scenarioId;
      if (scenarioId) {
        this._persistWorkbook({
          flowId: e.flowId || (item && item.id) || null,
          scenarioId,
          blockId: e.blockId,
          workbook: e.workbook,
          ts: e.ts || Date.now()
        }).catch((err) => {
          this.logger.error(`[scheduler] persist fail: ${err.message}`);
        });
      } else {
        this.logger.warn(
          "[scheduler] workbook-changed thiếu scenarioId — skip persist"
        );
      }
    }

    // ─── Broadcast ───
    try {
      this._userOnEvent(e);
    } catch (err) {
      this.logger.error(`[scheduler] onEvent callback lỗi: ${err.message}`);
    }
  }

  // ============================================================
  // PERSIST WORKBOOK (per-block lock)
  // ============================================================
  _persistWorkbook(payload) {
    const { scenarioId, blockId, flowId } = payload;
    const key = scenarioId + "::" + blockId;

    const prev = this._blockLocks.get(key) || Promise.resolve();
    const next = prev.then(async () => {
      try {
        await this.onWorkbookChange(payload);
      } catch (err) {
        // E_QUOTA → emit cho UI biết
        if (isRpaError(err) && err.code === ErrCode.QUOTA) {
          try {
            this.onEvent({
              type: "persist.error",
              flowId, scenarioId, blockId,
              message: err.message,
              code: err.code,
              ts: Date.now()
            });
          } catch {}
        }
        this.logger.error(
          `[scheduler] persist callback error (${key}, flow=${flowId}): ${err.message}`
        );
      }
    });

    this._blockLocks.set(key, next);

    // Cleanup + LRU bound
    next.finally(() => {
      if (this._blockLocks.get(key) === next) {
        this._blockLocks.delete(key);
      }
      // Bound: nếu vượt max → xoá cũ nhất
      if (this._blockLocks.size > this._blockLockMax) {
        const first = this._blockLocks.keys().next().value;
        this._blockLocks.delete(first);
      }
    });

    return next;
  }

  // ============================================================
  // SCENARIO REGISTRY
  // ============================================================
  register(scenario) {
    if (!scenario || !scenario.id) return;
    this.scenarios.set(scenario.id, scenario);
  }
  unregister(id) { this.scenarios.delete(id); }
  list() { return [...this.scenarios.values()]; }
  get(id) { return this.scenarios.get(id); }
  has(id) { return this.scenarios.has(id); }

  setGlobalErrorHandler(fn) { this.globalHandler = fn; }

  // ============================================================
  // QUEUE
  // ============================================================
  /**
   * @param {string} scenarioId — id đã register
   * @param {object} inputs
   * @param {object} [opts]
   *   · flowId?
   *   · resumeFromFlowId?
   *   · resumeFromCheckpoint? { stepIndex, scope }
   * @returns {string} flowId
   */
  enqueue(scenarioId, inputs = {}, opts = {}) {
    const item = {
      scenarioId,
      inputs,
      opts,
      id: opts.flowId || this._genFlowId()
    };
    this.queue.push(item);
    this.onEvent({ type: "queue.add", item });
    return item.id;
  }

  /**
   * Enqueue inline scenario (không lưu storage).
   * Scenario tự unregister khi flow xong.
   */
  enqueueScenario(scenario, inputs = {}, opts = {}) {
    if (!scenario || !Array.isArray(scenario.steps)) {
      throw new RpaError(ErrCode.USER, "enqueueScenario: scenario.steps bắt buộc");
    }
    const tempId = "__inline__." + Date.now() + "." + this._rand();
    const sc = {
      ...scenario,
      id: tempId,
      name: scenario.name || "Inline",
      $inline: true
    };
    this.register(sc);

    const item = {
      scenarioId: tempId,
      inputs,
      opts,
      id: opts.flowId || this._genFlowId(),
      __temp: tempId
    };
    this.queue.push(item);
    this.onEvent({ type: "queue.add", item });
    return item.id;
  }

  clearQueue() {
    const removed = this.queue.splice(0, this.queue.length);
    for (const it of removed) {
      if (it.__temp) this.unregister(it.__temp);
    }
    return removed.length;
  }

  abort() {
    if (this.running && this.running.vm) {
      this.logger.warn(
        "Scheduler: yêu cầu dừng flow " + (this.running.item && this.running.item.id)
      );
      this.running.vm.abort();
      if (this.running.ctx && typeof this.running.ctx.abort === "function") {
        this.running.ctx.abort();
      }
    } else {
      this.logger.debug("Scheduler: không có flow nào đang chạy");
    }
  }

  // ============================================================
  // STATE HOOKS — cho background.js keep-alive
  // ============================================================
  hasRunningFlow() { return !!this.running; }
  hasPending()     { return this.queue.length > 0; }
  isIdle()         { return !this.running && this.queue.length === 0; }

  // ============================================================
  // TICK
  // ============================================================
  async tick() {
    if (this.running) return;
    if (!this.queue.length) return;

    const item = this.queue.shift();
    this.onEvent({ type: "queue.dequeue", item });
    try {
      await this._run(item);
    } catch (e) {
      this.logger.error(`Scheduler._run uncaught: ${e.message}`);
    }
    if (this.queue.length) {
      Promise.resolve().then(() => this.tick());
    }
  }

  // ============================================================
  // RUNNER
  // ============================================================
  async _run(item) {
    const sc = this.scenarios.get(item.scenarioId);
    if (!sc) {
      this.logger.error(`Scheduler: scenario không tồn tại: ${item.scenarioId}`);
      this.onEvent({
        type: "flow.error",
        item,
        error: { message: "scenario không tồn tại: " + item.scenarioId, code: ErrCode.USER }
      });
      if (item.__temp) this.unregister(item.__temp);
      return;
    }

    // ─── Resume plan ───
    const resumePlan = await this._prepareResume(item, sc);
    const startIndex = resumePlan.startIndex;
    const resumeVars = resumePlan.resumeVars;

    // ─── Context ───
    const ctx = new RunContext({
      flowId: item.id,
      scenarioId: sc.id,
      inputs: item.inputs
    });
    if (startIndex > 0) ctx.markResumed(startIndex);

    // ─── VM ───
    const vm = new VM({
      adapters: this.adapters,
      logger: this.logger,
      storage: this.storage,
      onEvent: (e) => {
        if (e && e.type === "step.end") ctx.markStep();
        if (e && e.type === "step.error") ctx.markError(e.error);
        this.onEvent({ ...e, flowId: item.id });
      }
    });

    for (const s of this.scenarios.values()) vm.register(s);

    vm.checkpoint = this.checkpoint;
    vm.flowId = item.id;

    this.running = { item, vm, ctx };
    this.onEvent({
      type: "flow.start",
      item,
      ctx: ctx.toJSON(),
      scenarioName: sc.name || sc.id,
      resumeFrom: resumePlan.resumeFromFlowId || null,
      startIndex
    });

    if (startIndex > 0) {
      this.logger.info(
        `Flow ${item.id}: resume từ step ${startIndex} (flow gốc: ${resumePlan.resumeFromFlowId})`
      );
    }

    let result;
    let error;
    try {
      result = await vm.run(sc.id, item.inputs, null, {
        flowId: item.id,
        startIndex,
        resumeVars
      });
    } catch (e) {
      error = e;
    }

    ctx.end();

    if (error) {
      this.logger.error(`Flow ${item.id} lỗi: ${error.message} (code=${error.code || "?"})`);
      this.onEvent({
        type: "flow.error",
        item,
        ctx: ctx.toJSON(),
        error: { message: error.message, code: error.code }
      });

      if (this.globalHandler) {
        try { await this.globalHandler(error, { item, ctx }); }
        catch (e2) { this.logger.error("globalHandler lỗi: " + e2.message); }
      }

      // Không clear checkpoint khi lỗi (để resume)
      ctx.recordHistory(false);
    } else {
      // Success → clear checkpoint
      try { await this.checkpoint.clear(item.id); } catch {}
      this.onEvent({
        type: "flow.end",
        item,
        ctx: ctx.toJSON(),
        result
      });
      ctx.recordHistory(true);
    }

    // Flush persist pending
    await this._flushPersistLocks();

    // Cleanup
    this.running = null;
    if (item.__temp) {
      this.unregister(item.__temp);
      this.logger.debug(`Đã cleanup scenario inline: ${item.__temp}`);
    }
  }

  // ============================================================
  // FLUSH PERSIST LOCKS
  // ============================================================
  async _flushPersistLocks() {
    if (this._blockLocks.size === 0) return;
    const pending = [...this._blockLocks.values()];
    try {
      await Promise.allSettled(pending);
    } catch (e) {
      this.logger.warn(`_flushPersistLocks warning: ${e.message}`);
    }
  }

  // ============================================================
  // RESUME PREPARATION
  // ============================================================
  async _prepareResume(item, sc) {
    const opts = item.opts || {};
    const stepsCount = (sc.steps || []).length;

    // ─── Priority 1: inline resume ───
    if (opts.resumeFromCheckpoint &&
        typeof opts.resumeFromCheckpoint.stepIndex === "number") {
      const idx = opts.resumeFromCheckpoint.stepIndex + 1;
      if (idx < stepsCount) {
        return {
          startIndex: idx,
          resumeVars: opts.resumeFromCheckpoint.scope || null,
          resumeFromFlowId: "(inline)"
        };
      }
      this.logger.warn(
        `resumeFromCheckpoint stepIndex=${opts.resumeFromCheckpoint.stepIndex} ` +
        `≥ steps.length=${stepsCount} → chạy lại từ đầu`
      );
      return { startIndex: 0, resumeVars: null, resumeFromFlowId: null };
    }

    // ─── Priority 2: resume từ storage ───
    if (opts.resumeFromFlowId) {
      let ckpt = null;
      try { ckpt = await this.checkpoint.load(opts.resumeFromFlowId); }
      catch (e) { this.logger.warn(`Load checkpoint lỗi: ${e.message}`); }

      if (!ckpt || typeof ckpt.stepIndex !== "number") {
        this.logger.warn(
          `Không có checkpoint cho flow ${opts.resumeFromFlowId} → chạy lại từ đầu`
        );
        return { startIndex: 0, resumeVars: null, resumeFromFlowId: null };
      }

      const idx = ckpt.stepIndex + 1;
      if (idx >= stepsCount) {
        this.logger.warn(
          `Checkpoint step ${ckpt.stepIndex}/${stepsCount - 1} đã ở cuối → chạy lại`
        );
        try { await this.checkpoint.clear(opts.resumeFromFlowId); } catch {}
        return { startIndex: 0, resumeVars: null, resumeFromFlowId: null };
      }

      try { await this.checkpoint.clear(opts.resumeFromFlowId); } catch {}

      return {
        startIndex: idx,
        resumeVars: ckpt.scope || null,
        resumeFromFlowId: opts.resumeFromFlowId
      };
    }

    return { startIndex: 0, resumeVars: null, resumeFromFlowId: null };
  }

  // ============================================================
  // PUBLIC — CHECKPOINT
  // ============================================================
  async getCheckpoint(flowId) {
    return this.checkpoint.load(flowId);
  }

  async clearCheckpoint(flowId) {
    return this.checkpoint.clear(flowId);
  }

  async hasCheckpoint(flowId) {
    try {
      const c = await this.checkpoint.load(flowId);
      return !!(c && typeof c.stepIndex === "number");
    } catch { return false; }
  }

  async listCheckpointFlowIds() {
    try {
      const ids = await this.checkpoint.listFlowIds();
      const out = [];
      for (const flowId of ids) {
        const c = await this.checkpoint.load(flowId);
        if (c && typeof c.stepIndex === "number") {
          out.push({
            flowId,
            stepIndex: c.stepIndex,
            ts: c.ts || null
          });
        }
      }
      out.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      return out;
    } catch (e) {
      this.logger.warn("listCheckpointFlowIds lỗi: " + e.message);
      return [];
    }
  }

  async flushCheckpoints() {
    try { await this.checkpoint.flushAll(); }
    catch (e) { this.logger.warn(`flushCheckpoints lỗi: ${e.message}`); }
  }

  getCheckpointPendingCount() {
    return typeof this.checkpoint.getPendingCount === "function"
      ? this.checkpoint.getPendingCount()
      : 0;
  }

  async enqueueResume(scenarioId, inputs = {}, opts = {}) {
    if (!this.scenarios.has(scenarioId)) {
      throw new RpaError(ErrCode.USER, "Scenario không tồn tại: " + scenarioId);
    }
    const all = await this.listCheckpointFlowIds();
    if (!all.length) {
      this.logger.warn("enqueueResume: không có checkpoint → chạy từ đầu");
      return this.enqueue(scenarioId, inputs, opts);
    }
    const target = all[0];
    return this.enqueue(scenarioId, inputs, {
      ...opts,
      resumeFromFlowId: target.flowId
    });
  }

  // ============================================================
  // STATE INTROSPECTION
  // ============================================================
  getState() {
    return {
      running: this.running
        ? {
            item: this.running.item,
            ctx: this.running.ctx.toJSON(),
            scenarioId: this.running.ctx.scenarioId
          }
        : null,
      queue: this.queue.map(it => ({
        id: it.id,
        scenarioId: it.scenarioId,
        inputs: it.inputs,
        __temp: !!it.__temp,
        resumeFromFlowId: it.opts?.resumeFromFlowId || null
      })),
      queueLength: this.queue.length,
      scenariosCount: this.scenarios.size,
      pendingPersists: this._blockLocks.size,
      pendingCheckpoints: this.getCheckpointPendingCount(),
      isIdle: this.isIdle(),
      flowHistory: getFlowHistory().slice(0, 10)   // chỉ 10 gần nhất
    };
  }

  // ============================================================
  // DISPOSE
  // ============================================================
  async dispose() {
    try {
      this.abort();
      await this._flushPersistLocks();
      await this.flushCheckpoints();
    } catch (e) {
      this.logger.warn(`Scheduler.dispose lỗi: ${e.message}`);
    }
  }

  // ============================================================
  // PRIVATE HELPERS
  // ============================================================
  _genFlowId() {
    return "flow-" + Date.now() + "-" + this._rand();
  }

  _rand() {
    return Math.random().toString(36).slice(2, 8);
  }
}