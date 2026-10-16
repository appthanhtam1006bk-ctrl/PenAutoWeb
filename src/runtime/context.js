// ============================================================
// PenAutoWeb — runtime/context.js
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Flow-level context: flowId + scenarioId + inputs + scope
//   · Abort flag nội bộ (Scheduler bật khi user stop)
//   · Timing breakdown: startedAt / endedAt / elapsedMs
//   · Step counter + error counter (debug / log flow.end)
//   · history LRU 50 flow gần nhất (static, per-process)
//   · toJSON() chỉ trả về metadata — không leak scope vars
// ============================================================

import { Scope } from "../core/vm/scope.js";
import { LIMITS } from "../shared/constants.js";

// ============================================================
// FLOW HISTORY (LRU) — shared per SW process
// ============================================================
const FLOW_HISTORY_MAX = LIMITS.FLOW_HISTORY_LRU;
const _flowHistory = [];   // [{ flowId, scenarioId, startedAt, endedAt, elapsedMs, steps, ok }]

function _pushHistory(entry) {
  _flowHistory.unshift(entry);
  if (_flowHistory.length > FLOW_HISTORY_MAX) {
    _flowHistory.length = FLOW_HISTORY_MAX;
  }
}

export function getFlowHistory() {
  return _flowHistory.slice();
}

// ============================================================
// RUN CONTEXT
// ============================================================
export class RunContext {
  /**
   * @param {Object<string, any>} opts
   *   · flowId: string
   *   · scenarioId: string
   *   · inputs?: object
   */
  constructor({ flowId, scenarioId, inputs } = {}) {
    this.flowId = flowId || null;
    this.scenarioId = scenarioId || null;
    this.inputs = inputs || {};

    this.scope = new Scope(null, {
      ...(this.inputs || {}),
      $flowId: flowId || null,
      $scenario: scenarioId || null
    });

    this.startedAt = Date.now();
    this.endedAt = null;

    // ─── Runtime state ───
    this._aborted = false;
    this._steps = 0;
    this._errors = 0;
    this._lastError = null;
    this._resumed = false;
    this._resumeFromIndex = 0;
  }

  // ============================================================
  // LIFECYCLE
  // ============================================================
  end() {
    if (this.endedAt == null) this.endedAt = Date.now();
  }

  // ============================================================
  // ABORT
  // ============================================================
  isAborted() { return this._aborted; }
  abort()     { this._aborted = true; }

  // ============================================================
  // METRICS
  // ============================================================
  markStep()  { this._steps++; }
  markError(e) {
    this._errors++;
    this._lastError = (e && e.message) || String(e);
  }

  markResumed(fromIndex) {
    this._resumed = true;
    this._resumeFromIndex = Number(fromIndex) || 0;
  }

  get steps()      { return this._steps; }
  get errors()     { return this._errors; }
  get lastError()  { return this._lastError; }
  get resumed()    { return this._resumed; }

  // ============================================================
  // SNAPSHOT
  // ============================================================
  toJSON() {
    const now = this.endedAt || Date.now();
    return {
      flowId: this.flowId,
      scenarioId: this.scenarioId,
      inputs: this.inputs,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      elapsedMs: now - this.startedAt,
      steps: this._steps,
      errors: this._errors,
      lastError: this._lastError,
      resumed: this._resumed,
      resumeFromIndex: this._resumeFromIndex,
      aborted: this._aborted
    };
  }

  // ============================================================
  // HISTORY RECORD
  // ============================================================
  /**
   * Ghi snapshot vào flow history (LRU).
   * Gọi khi flow kết thúc (success / error / abort).
   */
  recordHistory(ok) {
    _pushHistory({
      flowId: this.flowId,
      scenarioId: this.scenarioId,
      startedAt: this.startedAt,
      endedAt: this.endedAt || Date.now(),
      elapsedMs: (this.endedAt || Date.now()) - this.startedAt,
      steps: this._steps,
      errors: this._errors,
      ok: !!ok
    });
  }
}