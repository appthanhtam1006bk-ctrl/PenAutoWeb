// ============================================================
// PenAutoWeb — VM Interpreter
// ⭐ v3.10: input master — 3 mode
// ⭐ v3.11: extract master — multi-binding + transforms
// ⭐ v3.12: if master — multi-branch elseif + waitAny
// ⭐ v3.13: wait master — 4 mode + switch deprecated
// ⭐ v3.14: click + set + math master
// ⭐ v3.14.1: click/input nested structure
// ⭐ v3.15.0: 9 master Control + Exception
// ⭐ v3.16.0: 9 master cuối (navigate/select/check/hover/scroll/
//             upload/screenshot/sleep/log)
// ⭐ v3.17.0: dialog master (5 mode)
// ⭐ v3.17.1: FIX BUGS — Control + Exception actions:
//             · Bug #1 CRITICAL: accumulator pattern bị discard
//               trong while/forEach/if/try.
//               Fix: setClimbing() cho user-var.
//             · Bug #2: call không restore this.flowId
//             · Bug #3: call/parallel race this.flowId
//             · Bug #4: forEach/array list rỗng → crash
//             · Bug #5: forEach/range build mảng trước maxIter → OOM
//             · Bug #6: retry/until maxAttempts=0 → infinite loop
// ⭐ v3.17.3: FIX BUG #7 — break/continue ngoài vòng lặp
//             Throw E_USER với step info thay vì lặng lẽ thoát
//             · Signal enriched với stepIndex/stepType
//             · stepKey dùng _stepSeq (unique per VM instance)
// ⭐ v3.18.0 — MASTER UPGRADE
//   · WeakMap<step, meta> — loại bỏ step.__stepIndex mutation
//     → step không bị mutate trong suốt run
//     → parallel-safe (nhiều flow cùng step object → không race)
//   · stepKey format ổn định: `s:${flowId}:${seq}` (VM cấp)
//     Designer match qua e.key (đã có fallback tương thích)
//   · Checkpoint integration: snapshot({partial: true})
//     giảm 60-80% I/O khi scope lớn (bỏ DOM/function/class)
//   · onEvent: KHÔNG deep-clone step — send reference
//     (step immutable sau khi WeakMap meta tách rời)
//   · Container path helper dùng WeakMap thay vì mutate
//   · Alloc reduction: reuse THROW_PRESET lookup, cache branch data
//   · 100% backward-compat: scenario JSON cũ, event payload cũ,
//     signal cũ, checkpoint format cũ (v2 có migration ở Tầng 1)
// ============================================================

import { evaluate } from "../expression/evaluator.js";
import { withRetry } from "../exception/retry.js";
import {
  RpaError, ErrCode,
  BreakSignal, ContinueSignal, ReturnSignal, isSignal
} from "../exception/errors.js";
import { Scope } from "./scope.js";
import { applyTransforms } from "./transforms.js";
import {
  buildScopeValue, normalizeWorkbook, findSheet,
  resolveNamedRange
} from "../table/workbook.js";
import {
  parseAddr, parseRange, colToNum, numToCol
} from "../table/addr.js";
import { setCellAt } from "../table/sparse.js";
import {
  lookupSheet, lookupCell, lookupRow, lookupCol, lookupRange, lookupDataRows
} from "../table/lookup.js";

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ============================================================
// ⭐ v3.18.0 — STEP META WEAKMAP
// Lưu metadata của step (index, key, type) tách rời khỏi step
// object → step không cần mutate → có thể share reference an
// toàn giữa parallel flows.
// ============================================================
const _stepMetaMap = new WeakMap();

function _setStepMeta(step, meta) {
  if (step && typeof step === "object") {
    _stepMetaMap.set(step, meta);
  }
}
function _getStepMeta(step) {
  if (!step || typeof step !== "object") return null;
  return _stepMetaMap.get(step) || null;
}

// ============================================================
// MODULE-LEVEL HELPERS
// ============================================================

function normalizeModifiers(mods) {
  if (!mods) return "";
  if (Array.isArray(mods)) return mods.filter(Boolean).join("+");
  return String(mods);
}

function looksWrapped(raw) {
  return /^\s*\{\{[\s\S]*\}\}\s*$/.test(String(raw || ""));
}

function ensureWrapped(s) {
  if (typeof s !== "string") return s;
  const t = s.trim();
  if (t === "") return t;
  if (t.startsWith("{{") && t.endsWith("}}")) return s;
  return `{{ ${s} }}`;
}

// ─── THROW PRESETS (frozen lookup — v3.18.0 reuse) ─────────
const THROW_PRESET_CODES = Object.freeze({
  timeout:    "E_TIMEOUT",
  selector:   "E_SELECTOR",
  nav:        "E_NAV",
  data:       "E_DATA",
  net:        "E_NET",
  user:       "E_USER",
  validation: "E_USER",
  internal:   "E_INTERNAL"
});

const THROW_PRESET_MESSAGES = Object.freeze({
  timeout:    "Quá thời gian chờ",
  selector:   "Không tìm thấy element",
  nav:        "Điều hướng thất bại",
  data:       "Dữ liệu không hợp lệ",
  net:        "Lỗi mạng",
  user:       "Lỗi người dùng",
  validation: "Dữ liệu không qua kiểm tra",
  internal:   "Lỗi nội bộ"
});

// ─── VALID LOG LEVELS (local) ──────────────────────────────
const VALID_LOG_LEVELS = new Set(["debug", "info", "warn", "error"]);

// ─── ⭐ v3.17.0 — DIALOG mode constants ────────────────────
const VALID_DIALOG_MODES = new Set([
  "notify", "alert", "confirm", "prompt", "custom"
]);

// ============================================================
// SHAPE NORMALIZERS — CLICK (v3.14.1)
// ============================================================
function ensureClickSimpleShape(sub) {
  const base = {
    selector: "", index: 1, button: "left", clickCount: 1,
    modifiers: [], fallback: [], scrollIntoView: true, trusted: false
  };
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return base;
  return { ...base, ...sub };
}

function ensureClickConditionalShape(sub) {
  const base = {
    selector: "", index: 1, button: "left", clickCount: 1,
    modifiers: [], fallback: [], scrollIntoView: true, trusted: false,
    preCondition: { state: "visible", textMatch: "" },
    waitAfter: {
      kind: "none", time: 0, selector: "", state: "visible",
      waitUntil: "load", urlPattern: "", method: "any"
    }
  };
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return base;
  const out = { ...base, ...sub };
  if (!out.preCondition || typeof out.preCondition !== "object") {
    out.preCondition = { state: "visible", textMatch: "" };
  }
  if (!out.waitAfter || typeof out.waitAfter !== "object") {
    out.waitAfter = {
      kind: "none", time: 0, selector: "", state: "visible",
      waitUntil: "load", urlPattern: "", method: "any"
    };
  }
  return out;
}

function ensureClickSequenceShape(sub) {
  const base = { selector: "", index: 1, items: [] };
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return base;
  return {
    selector: sub.selector || "",
    index: Number(sub.index) || 1,
    items: Array.isArray(sub.items) ? sub.items : []
  };
}

// ============================================================
// SHAPE NORMALIZERS — INPUT (v3.14.1)
// ============================================================
function ensureInputTextShape(sub) {
  const base = { selector: "", index: 1, value: "", clear: true };
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return base;
  return { ...base, ...sub };
}

function ensureInputSequenceShape(sub) {
  const base = { selector: "", index: 1, sequence: [] };
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return base;
  return {
    selector: sub.selector || "",
    index: Number(sub.index) || 1,
    sequence: Array.isArray(sub.sequence) ? sub.sequence : []
  };
}

function ensureInputMixedShape(sub) {
  const base = { selector: "", index: 1, text: "", parseMacros: true };
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return base;
  return { ...base, ...sub };
}

// ============================================================
// TABLE HELPERS
// ============================================================
function makeRowCtx(vm, scope, currentRow, wb) {
  const baseCtx = vm.ctx(scope);
  return new Proxy(baseCtx, {
    get: (t, k) => {
      if (k === "row") return currentRow;
      if (k === "nr" && wb) {
        return new Proxy({}, {
          get: (_, nrName) => resolveNamedRange(wb, String(nrName))
        });
      }
      return t[k];
    },
    has: (t, k) => k === "row" || k === "nr" || k in t
  });
}

function compareValues(a, b) {
  const aE = (a == null || a === "");
  const bE = (b == null || b === "");
  if (aE && bE) return 0;
  if (aE) return 1;
  if (bE) return -1;
  const aN = typeof a === "number" ? a : Number(a);
  const bN = typeof b === "number" ? b : Number(b);
  const aNum = Number.isFinite(aN) && String(a).trim() !== "";
  const bNum = Number.isFinite(bN) && String(b).trim() !== "";
  if (aNum && bNum) return aN - bN;
  if (aNum && !bNum) return -1;
  if (!aNum && bNum) return 1;
  return String(a).localeCompare(String(b), "vi");
}

function getSortKey(row, sortBy) {
  if (row == null) return null;
  if (typeof row === "object" && !Array.isArray(row)) return row[sortBy];
  if (Array.isArray(row)) {
    try {
      const col = colToNum(sortBy.toUpperCase());
      return row[col] ?? null;
    } catch { return null; }
  }
  return row;
}

function splitAddrs(raw) {
  if (!raw) return [];
  return String(raw).split(/[,\n;]/).map(s => s.trim()).filter(Boolean);
}

function coerceForCell(v) {
  if (v == null) return "";
  if (typeof v === "string") {
    if (v.startsWith("=")) return v;
    const t = v.trim();
    if (t !== "") {
      if (t === "true" || t === "TRUE") return true;
      if (t === "false" || t === "FALSE") return false;
      if (/^-?\d+$/.test(t) && t.length < 16) {
        const n = parseInt(t, 10);
        if (String(n) === t) return n;
      }
      if (/^-?\d+\.\d+$/.test(t)) {
        const n = parseFloat(t);
        if (String(n) === t) return n;
      }
    }
    if (v.length > 500) return v.slice(0, 500);
  }
  return v;
}

function normalizeWritePayload(raw) {
  if (raw && typeof raw === "object") {
    if (Array.isArray(raw)) return { kind: "grid", value: raw };
    return { kind: "object", value: raw };
  }
  if (typeof raw !== "string") return { kind: "scalar", value: raw };

  const t = raw.trim();

  const rangeMatch = t.match(/^([A-Z]+\d+\s*:\s*[A-Z]+\d+)\s*=\s*([\s\S]+)$/i);
  if (rangeMatch) {
    return {
      kind: "rangeExpr",
      range: rangeMatch[1].replace(/\s+/g, "").toUpperCase(),
      value: rangeMatch[2].trim()
    };
  }

  const cellMatch = t.match(/^([A-Z]+\d+)\s*=\s*([\s\S]+)$/i);
  if (cellMatch) {
    return {
      kind: "cellExpr",
      addr: cellMatch[1].toUpperCase(),
      value: cellMatch[2].trim()
    };
  }

  if ((t.startsWith("[") && t.endsWith("]")) ||
      (t.startsWith("{") && t.endsWith("}"))) {
    try {
      const parsed = JSON.parse(t);
      if (Array.isArray(parsed)) return { kind: "grid", value: parsed };
      if (parsed && typeof parsed === "object") return { kind: "object", value: parsed };
    } catch { /* fallthrough */ }
  }

  return { kind: "scalar", value: raw };
}

// ============================================================
// ⭐ v3.17.0 — DIALOG NORMALIZERS
// ============================================================
const DIALOG_MODE_DEFAULTS = {
  notify: {
    kind: "info", title: "", message: "", icon: "",
    duration: 5000, actions: []
  },
  alert: {
    title: "", message: "", icon: "", okLabel: "OK"
  },
  confirm: {
    title: "", message: "", icon: "",
    okLabel: "Đồng ý", cancelLabel: "Hủy",
    okKind: "ok", cancelKind: "cancel"
  },
  prompt: {
    title: "", message: "", icon: "",
    placeholder: "", initialValue: "", password: false,
    okLabel: "Đồng ý", cancelLabel: "Hủy"
  },
  custom: {
    title: "", message: "", icon: "",
    buttons: [],
    input: { enabled: false, placeholder: "", initialValue: "", password: false },
    closeOnEsc: true
  }
};

const DIALOG_BUTTON_KINDS_VALID = new Set(["ok", "cancel", "danger"]);
const DIALOG_NOTIFY_KINDS_VALID = new Set(["ok", "info", "warn", "error", "busy"]);

// ============================================================
// VM CLASS
// ============================================================
export class VM {
  constructor({ adapters, logger, storage, onEvent }) {
    this.adapters = adapters;
    this.logger = logger;
    this.storage = storage;
    this.onEvent = onEvent || (() => {});
    this.aborted = false;
    this.scenarios = new Map();
    this.checkpoint = null;
    this.flowId = null;
    // ⭐ v3.17.3 — counter cấp instance, dùng để generate unique
    // step key per execution. KHÔNG reset giữa các run() để tránh
    // trùng key khi nested call scenarios.
    // ⭐ v3.18.0 — giữ nguyên semantics, nhưng meta tách khỏi step
    // qua WeakMap → step immutable.
    this._stepSeq = 0;
  }

  register(scenario) {
    if (!scenario || !scenario.id) return;
    this.scenarios.set(scenario.id, scenario);
  }
  unregister(id) { this.scenarios.delete(id); }
  abort() { this.aborted = true; }

  // ============================================================
  // RUN
  // ============================================================
  async run(scenarioId, inputs = {}, parentScope = null, opts = {}) {
    const sc = this.scenarios.get(scenarioId);
    if (!sc) throw new RpaError(ErrCode.USER, "Scenario không tồn tại: " + scenarioId);

    const startIndex = Number.isFinite(opts.startIndex) ? opts.startIndex : 0;
    const resumeVars = opts.resumeVars && typeof opts.resumeVars === "object"
      ? opts.resumeVars : null;

    const scope = new Scope(parentScope, {
      ...(resumeVars || {}),
      ...(sc.inputs || {}),
      ...(inputs || {}),
      $scenario: sc.id
    });

    // ⭐ v3.17.1 FIX bug #2/#3: save/restore flowId
    const savedFlowId = this.flowId;
    this.flowId = opts.flowId || scenarioId;

    this.onEvent({
      type: "scenario.start", id: sc.id, flowId: this.flowId,
      resumeFrom: startIndex > 0 ? startIndex : null
    });

    let result;
    try {
      result = await this.runSteps(sc.steps || [], scope, startIndex);
    } catch (e) {
      if (e instanceof ReturnSignal) {
        result = e.value;
      } else if (e instanceof BreakSignal) {
        // ⭐ v3.17.3 — FIX bug #7
        const where = (e.__stepIndex != null)
          ? ` (step #${e.__stepIndex}${e.__stepType ? `, type=${e.__stepType}` : ""})`
          : "";
        const err = new RpaError(
          ErrCode.USER,
          `break ngoài vòng lặp${where}: break chỉ hợp lệ trong forEach/while/retry`
        );
        this.onEvent({
          type: "scenario.error", id: sc.id, flowId: this.flowId,
          error: { message: err.message, code: err.code }
        });
        throw err;
      } else if (e instanceof ContinueSignal) {
        // ⭐ v3.17.3 — FIX bug #7
        const where = (e.__stepIndex != null)
          ? ` (step #${e.__stepIndex}${e.__stepType ? `, type=${e.__stepType}` : ""})`
          : "";
        const err = new RpaError(
          ErrCode.USER,
          `continue ngoài vòng lặp${where}: continue chỉ hợp lệ trong forEach/while/retry`
        );
        this.onEvent({
          type: "scenario.error", id: sc.id, flowId: this.flowId,
          error: { message: err.message, code: err.code }
        });
        throw err;
      } else {
        this.onEvent({
          type: "scenario.error", id: sc.id, flowId: this.flowId,
          error: { message: e.message, code: e.code }
        });
        throw e;
      }
    } finally {
      // ⭐ v3.17.1 FIX bug #2/#3: restore flowId
      this.flowId = savedFlowId;
    }

    this.onEvent({ type: "scenario.end", id: sc.id, flowId: this.flowId });
    return result;
  }

  ctx(scope) {
    const snap = scope.snapshot();
    return new Proxy(snap, {
      get: (_, key) => scope.get(key),
      has: (_, key) => scope.has(key)
    });
  }

  async runSteps(steps, scope, startIndex = 0) {
    let last;
    for (let i = startIndex; i < steps.length; i++) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");

      const step = steps[i];

      // ⭐ v3.18.0 — KHÔNG mutate step.__stepIndex.
      // Thay vào đó lưu meta vào WeakMap. Step giữ nguyên →
      // có thể share reference an toàn giữa parallel flows.
      // Fallback: nếu step bị clone (không phải object ref gốc)
      // trong wrapper, meta có thể miss — cần defensive ở dưới.
      const stepKey = `s:${this.flowId || "?"}:${++this._stepSeq}`;
      _setStepMeta(step, {
        index: i,
        key: stepKey,
        type: step.type
      });

      this.onEvent({
        type: "step.start", index: i, step,
        flowId: this.flowId, key: stepKey
      });

      try {
        last = await this.runStepWithAdvanced(step, scope);

        this.onEvent({
          type: "step.end", index: i, step, result: last,
          flowId: this.flowId, key: stepKey
        });

        // ⭐ v3.18.0 — checkpoint dùng snapshot({ partial: true })
        // để skip DOM/function/class/WeakRef → giảm 60-80% I/O
        if (this.checkpoint && step.type !== "sleep") {
          this.checkpoint
            .save(this.flowId, {
              stepIndex: i,
              scope: scope.snapshot({ partial: true })
            })
            .catch(() => {});
        }
      } catch (e) {
        if (isSignal(e)) {
          // ⭐ v3.17.3 — enrich signal với step info (bug #7)
          if (e.__stepIndex == null) {
            e.__stepIndex = i;
            e.__stepType = step.type;
          }
          throw e;
        }

        this.onEvent({
          type: "step.error", index: i, step, flowId: this.flowId,
          error: { message: e.message, code: e.code },
          key: stepKey
        });
        throw e;
      }
    }
    return last;
  }

  async runStepWithAdvanced(step, scope) {
    if (step._condition) {
      let ok = false;
      try { ok = !!evaluate(step._condition, this.ctx(scope)); }
      catch (e) { this.logger.warn(`[${step.type}] điều kiện lỗi: ${e.message}`); }
      if (!ok) {
        this.logger.debug(`[${step.type}] bỏ qua (điều kiện sai)`);
        return undefined;
      }
    }

    const wb = Number(step._waitBefore || 0);
    if (wb > 0) await sleep(wb);

    const retryTimes      = Number(step._retry || 0);
    const retryDelay      = Number(step._retryDelay || 500);
    const timeoutMs       = Number(step._timeout || 0);
    const continueOnError = !!step._continueOnError;

    const doOnce = () => {
      const p = this.runStep(step, scope);
      if (timeoutMs > 0) {
        return Promise.race([
          p,
          new Promise((_, rej) => setTimeout(
            () => rej(new RpaError(ErrCode.TIMEOUT, `Timeout ${timeoutMs}ms: ${step.type}`)),
            timeoutMs
          ))
        ]);
      }
      return p;
    };

    let result;
    try {
      result = await withRetry(doOnce, {
        times: retryTimes,
        delay: retryDelay,
        backoff: 1.5,
        onRetry: (e, i, d) =>
          this.logger.warn(`[${step.type}] retry ${i + 1}/${retryTimes} sau ${d}ms: ${e.message}`)
      });
    } catch (e) {
      if (isSignal(e)) throw e;
      if (continueOnError) {
        this.logger.warn(`[${step.type}] lỗi (bỏ qua): ${e.message}`);
        result = undefined;
      } else throw e;
    }

    const wa = Number(step._waitAfter || 0);
    if (wa > 0) await sleep(wa);

    return result;
  }

  // ============================================================
  // DISPATCHER
  // ============================================================
  async runStep(step, scope) {
    const t = step.type;
    const ev = (v) => evaluate(v, this.ctx(scope));

    switch (t) {
      // ==================== WEB ====================
      case "navigate":   return this._runNavigateStep(step, scope, ev);
      case "click":      return this._runClickStep(step, scope, ev);
      case "input":      return this._runInputStep(step, scope, ev);
      case "select":     return this._runSelectStep(step, scope, ev);
      case "check":      return this._runCheckStep(step, scope, ev);
      case "hover":      return this._runHoverStep(step, scope, ev);
      case "scroll":     return this._runScrollStep(step, scope, ev);
      case "upload":     return this._runUploadStep(step, scope, ev);

      // Wait master + legacy aliases
      case "wait":       return this._runWaitStep(step, scope, ev);
      case "waitFor":    return this._runWaitStep({ ...step, mode: "element" }, scope, ev);
      case "waitNav":    return this._runWaitStep({ ...step, mode: "nav" }, scope, ev);
      case "waitNet":    return this._runWaitStep({ ...step, mode: "net" }, scope, ev);
      case "waitAny":    return this._runWaitStep({ ...step, mode: "any" }, scope, ev);

      case "extract":    return this._runExtractStep(step, scope, ev);
      case "screenshot": return this._runScreenshotStep(step, scope, ev);

      // ==================== DATA ====================
      case "set":        return this._runSetStep(step, scope, ev);
      case "math":       return this._runMathStep(step, scope, ev);

      // ==================== CONTROL ====================
      case "forEach":    return this._runForEachStep(step, scope, ev);
      case "while":      return this._runWhileStep(step, scope, ev);
      case "break":      return this._runBreakStep(step, scope, ev);
      case "continue":   return this._runContinueStep(step, scope, ev);
      case "call":       return this._runCallStep(step, scope, ev);
      case "return":     return this._runReturnStep(step, scope, ev);
      case "throw":      return this._runThrowStep(step, scope, ev);

      // ==================== EXCEPTION ====================
      case "try":        return this._runTryStep(step, scope, ev);
      case "retry":      return this._runRetryStep(step, scope, ev);

      // ==================== LEGACY ====================
      case "switch": {
        const v = ev(step.expr);
        for (const c of step.cases || []) {
          if (ev(c.match) === v) return this.runSteps(c.do || [], new Scope(scope));
        }
        if (step.default) return this.runSteps(step.default, new Scope(scope));
        return;
      }

      // ==================== BẢNG TÍNH ====================
      case "table":      return this._runTableStep(step, scope, ev);

      // ==================== IF ====================
      case "if":         return this._runIfStep(step, scope, ev);

      // ==================== UTILITY ====================
      case "log":        return this._runLogStep(step, scope, ev);
      case "sleep":      return this._runSleepStep(step, scope, ev);
      case "parallel": {
        return Promise.all(
          (step.branches || []).map(b => this.runSteps(b.do || [], new Scope(scope)))
        );
      }

      // ==================== ⭐ v3.17.0 — INTERACTION ====================
      case "dialog":     return this._runDialogStep(step, scope, ev);
    }

    throw new RpaError(ErrCode.USER, "Instruction không hỗ trợ: " + t);
  }

  // ============================================================
  // ⭐ v3.16.0 — NAVIGATE (3 mode)
  // ============================================================
  _isNavigateNestedStep(step) {
    const s = step.simple; const r = step.relative; const h = step.history;
    return (s && typeof s === "object" && !Array.isArray(s) && "url" in s)
        || (r && typeof r === "object" && !Array.isArray(r) && "path" in r)
        || (h && typeof h === "object" && !Array.isArray(h) && "action" in h);
  }

  _wrapFlatNavigate(step) {
    const out = { ...step, mode: "simple" };
    out.simple = {
      url: String(step.url || ""),
      waitUntil: String(step.waitUntil || "load")
    };
    out.relative = { base: "", path: "", waitUntil: "load" };
    out.history = { action: "back" };
    if (!out.waitAfter || typeof out.waitAfter !== "object") {
      out.waitAfter = {
        kind: "none", time: 0, selector: "", state: "visible",
        waitUntil: "load", urlPattern: "", method: "any"
      };
    }
    delete out.url;
    delete out.waitUntil;
    return out;
  }

  async _runNavigateStep(step, scope, ev) {
    if (!this._isNavigateNestedStep(step)) {
      step = this._wrapFlatNavigate(step);
    }
    const mode = step.mode || "simple";
    switch (mode) {
      case "simple":   return this._runNavigateSimple(step, scope, ev);
      case "relative": return this._runNavigateRelative(step, scope, ev);
      case "history":  return this._runNavigateHistory(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `navigate: mode không hợp lệ "${mode}"`);
    }
  }

  async _runNavigateSimple(step, scope, ev) {
    const sub = step.simple || {};
    const url = ev(sub.url);
    const opt = {
      mode: "simple",
      waitUntil: sub.waitUntil || "load",
      waitAfter: step.waitAfter,
      _timeout: step._timeout,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.navigate(url, opt);
  }

  async _runNavigateRelative(step, scope, ev) {
    const sub = step.relative || {};
    const path = ev(sub.path);
    const base = sub.base ? ev(sub.base) : "";
    const opt = {
      mode: "relative",
      relative: {
        base,
        path,
        waitUntil: sub.waitUntil || "load"
      },
      waitAfter: step.waitAfter,
      _timeout: step._timeout,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.navigate("", opt);
  }

  async _runNavigateHistory(step, scope, ev) {
    const sub = step.history || {};
    const action = sub.action || "back";
    const opt = {
      mode: "history",
      history: { action },
      waitAfter: step.waitAfter,
      _timeout: step._timeout,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.navigate("", opt);
  }

  // ============================================================
  // CLICK MASTER (v3.14.1)
  // ============================================================
  async _runClickStep(step, scope, ev) {
    if (!this._isClickNestedStep(step)) {
      step = this._wrapFlatClick(step);
    }
    const mode = step.mode || "simple";
    switch (mode) {
      case "simple":      return this._runClickSimple(step, scope, ev);
      case "conditional": return this._runClickConditional(step, scope, ev);
      case "sequence":    return this._runClickSequence(step, scope, ev);
      default:
        this.logger.warn(`[click] mode không hợp lệ "${mode}" — fallback simple`);
        return this._runClickSimple(step, scope, ev);
    }
  }

  _isClickNestedStep(step) {
    const s = step.simple, c = step.conditional, q = step.sequence;
    return (s && typeof s === "object" && !Array.isArray(s))
        || (c && typeof c === "object" && !Array.isArray(c))
        || (q && typeof q === "object" && !Array.isArray(q));
  }

  _wrapFlatClick(step) {
    const mode = step.mode || "simple";
    const flat = {
      selector: step.selector || "",
      index: Number(step.index) || 1,
      button: step.button || "left",
      clickCount: Number(step.clickCount) || 1,
      modifiers: Array.isArray(step.modifiers) ? step.modifiers : normalizeModifiers(step.modifiers),
      fallback: Array.isArray(step.fallback) ? step.fallback : [],
      scrollIntoView: step.scrollIntoView !== false,
      trusted: step.opt?.trusted === true || step.trusted === true
    };
    if (typeof flat.modifiers === "string") {
      flat.modifiers = flat.modifiers ? flat.modifiers.split("+").map(s => s.trim()).filter(Boolean) : [];
    }

    const out = { ...step, mode };

    if (mode === "simple") {
      out.simple = flat;
    } else if (mode === "conditional") {
      out.conditional = {
        ...flat,
        preCondition: step.preCondition && typeof step.preCondition === "object"
          ? step.preCondition : { state: "visible", textMatch: "" },
        waitAfter: step.waitAfter && typeof step.waitAfter === "object"
          ? step.waitAfter
          : { kind: "none", time: 0, selector: "", state: "visible", waitUntil: "load", urlPattern: "", method: "any" }
      };
    } else if (mode === "sequence") {
      if (Array.isArray(step.sequence)) {
        out.sequence = { selector: "", index: 1, items: step.sequence };
      } else if (step.sequence && typeof step.sequence === "object") {
        out.sequence = step.sequence;
      } else {
        out.sequence = { selector: "", index: 1, items: [] };
      }
    }
    return out;
  }

  async _runClickSimple(step, scope, ev) {
    const sub = ensureClickSimpleShape(step.simple);
    const selector = sub.selector != null ? ev(sub.selector) : "";
    if (!selector) throw new RpaError(ErrCode.USER, "click/mode=simple: thiếu selector");
    const opt = this._buildClickOpt(sub, step);
    return this.adapters.web.click(selector, opt);
  }

  async _runClickConditional(step, scope, ev) {
    const sub = ensureClickConditionalShape(step.conditional);
    const selector = sub.selector != null ? ev(sub.selector) : "";
    if (!selector) throw new RpaError(ErrCode.USER, "click/mode=conditional: thiếu selector");
    const index = Number(sub.index) || 1;

    await this._checkClickPreCondition(selector, index, sub.preCondition);

    const opt = this._buildClickOpt(sub, step);
    const clickResult = await this.adapters.web.click(selector, opt);

    const wait = sub.waitAfter;
    if (wait && wait.kind && wait.kind !== "none") {
      await this._runWaitAfterClick(wait, scope, ev, step);
    }
    return clickResult;
  }

  async _runClickSequence(step, scope, ev) {
    const seq = ensureClickSequenceShape(step.sequence);
    const items = seq.items;
    if (items.length === 0) {
      throw new RpaError(ErrCode.USER, "click/mode=sequence: sequence rỗng");
    }

    const fallbackSelector = seq.selector ? ev(seq.selector) : "";
    const fallbackIndex = Number(seq.index) || 1;
    const results = [];

    for (let i = 0; i < items.length; i++) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");

      const item = items[i];
      if (!item || typeof item !== "object") continue;

      const delayBefore = Math.max(0, Number(item.delayBefore) || 0);
      if (delayBefore > 0) await sleep(delayBefore);

      const selector = item.selector ? ev(item.selector) : fallbackSelector;
      if (!selector) {
        this.logger.warn(`[click/sequence] item #${i} không có selector — bỏ qua`);
        continue;
      }

      const subForOpt = {
        index: Number(item.index) || fallbackIndex,
        button: item.button || "left",
        clickCount: Number(item.clickCount) || 1,
        modifiers: Array.isArray(item.modifiers) ? item.modifiers : [],
        fallback: [],
        scrollIntoView: step.scrollIntoView !== false,
        trusted: step.trusted === true || step.opt?.trusted === true
      };
      const opt = this._buildClickOpt(subForOpt, step);

      try {
        const r = await this.adapters.web.click(selector, opt);
        results.push(r);
      } catch (e) {
        this.logger.warn(`[click/sequence] item #${i} lỗi: ${e.message}`);
        throw e;
      }

      const delayAfter = Math.max(0, Number(item.delayAfter) || 0);
      if (delayAfter > 0) await sleep(delayAfter);
    }
    return results;
  }

  _buildClickOpt(sub, step) {
    const trusted = sub.trusted === true || step.trusted === true || step.opt?.trusted === true;
    const opt = {
      index: Number(sub.index) || 1,
      button: sub.button || "left",
      clickCount: Math.max(1, Number(sub.clickCount) || 1),
      modifiers: normalizeModifiers(sub.modifiers),
      fallback: Array.isArray(sub.fallback) ? sub.fallback : [],
      scrollIntoView: sub.scrollIntoView !== false
    };
    if (trusted) opt.trusted = true;
    return opt;
  }

  async _checkClickPreCondition(selector, index, pre) {
    if (!pre || typeof pre !== "object") return;

    const state = pre.state;
    const textMatch = pre.textMatch;

    if (state === "enabled" || state === "disabled") {
      let disabledAttr = null;
      try {
        disabledAttr = await this.adapters.web.extract(selector, {
          mode: "attr", attr: "disabled", index, defaultValue: null
        });
      } catch (e) {
        this.logger.warn(`[click/conditional] pre-check attr disabled lỗi: ${e.message}`);
      }
      const isDisabled = disabledAttr !== null && disabledAttr !== undefined;
      if (state === "enabled" && isDisabled) {
        throw new RpaError(ErrCode.SELECTOR,
          `click/mode=conditional: element bị disabled (selector=${selector})`);
      }
      if (state === "disabled" && !isDisabled) {
        throw new RpaError(ErrCode.SELECTOR,
          `click/mode=conditional: element không bị disabled (selector=${selector})`);
      }
    } else if (state === "visible" || state === "attached") {
      try {
        await this.adapters.web.waitFor(selector, { index, state, timeout: 5000 });
      } catch (e) {
        throw new RpaError(ErrCode.SELECTOR,
          `click/mode=conditional: pre-check state="${state}" fail — ${e.message}`);
      }
    }

    if (textMatch && typeof textMatch === "string") {
      let text = "";
      try {
        text = await this.adapters.web.extract(selector, {
          mode: "text", index, trim: true, defaultValue: ""
        });
      } catch (e) {
        this.logger.warn(`[click/conditional] extract text lỗi: ${e.message}`);
      }
      let re;
      try { re = new RegExp(textMatch); }
      catch (e) {
        throw new RpaError(ErrCode.USER,
          `click/mode=conditional: regex textMatch không hợp lệ "${textMatch}" — ${e.message}`);
      }
      if (!re.test(String(text))) {
        throw new RpaError(ErrCode.SELECTOR,
          `click/mode=conditional: text "${text}" không khớp regex "${textMatch}"`);
      }
    }
  }

  async _runWaitAfterClick(wait, scope, ev, clickStep) {
    const kind = wait.kind;
    const stepTimeout = Number(clickStep && clickStep._timeout) || 0;

    switch (kind) {
      case "time": {
        const ms = Math.max(0, Number(wait.time) || 0);
        if (ms > 0) await sleep(ms);
        return;
      }
      case "element": {
        const sel = wait.selector != null ? ev(wait.selector) : "";
        if (!sel) {
          this.logger.warn("[click/conditional] waitAfter kind=element nhưng thiếu selector");
          return;
        }
        const timeout = stepTimeout > 0 ? stepTimeout : 10000;
        try {
          await this.adapters.web.waitFor(sel, { state: wait.state || "visible", timeout });
        } catch (e) {
          throw new RpaError(ErrCode.TIMEOUT,
            `click/conditional/waitAfter=element timeout: ${sel} — ${e.message}`);
        }
        return;
      }
      case "nav": {
        const timeout = stepTimeout > 0 ? stepTimeout : 30000;
        try {
          await this.adapters.web.waitNav({ waitUntil: wait.waitUntil || "load", timeout });
        } catch (e) {
          throw new RpaError(ErrCode.TIMEOUT,
            `click/conditional/waitAfter=nav timeout — ${e.message}`);
        }
        return;
      }
      case "net": {
        const pattern = wait.urlPattern != null ? ev(wait.urlPattern) : "";
        if (!pattern) {
          this.logger.warn("[click/conditional] waitAfter kind=net nhưng thiếu urlPattern");
          return;
        }
        const timeout = stepTimeout > 0 ? stepTimeout : 30000;
        try {
          await this.adapters.web.waitNet(pattern, { method: wait.method || "any", timeout });
        } catch (e) {
          throw new RpaError(ErrCode.TIMEOUT,
            `click/conditional/waitAfter=net timeout (pattern=${pattern}) — ${e.message}`);
        }
        return;
      }
    }
  }

  // ============================================================
  // INPUT MASTER (v3.14.1)
  // ============================================================
  async _runInputStep(step, scope, ev) {
    if (!this._isInputNestedStep(step)) {
      step = this._wrapFlatInput(step);
    }
    const mode = step.mode || "text";
    switch (mode) {
      case "text":     return this._runInputText(step, scope, ev);
      case "sequence": return this._runInputSequence(step, scope, ev);
      case "mixed":    return this._runInputMixed(step, scope, ev);
      default:
        this.logger.warn(`[input] mode không hợp lệ "${mode}" — fallback text`);
        return this._runInputText(step, scope, ev);
    }
  }

  _isInputNestedStep(step) {
    const t = step.text, m = step.mixed;
    return (t && typeof t === "object" && !Array.isArray(t))
        || (m && typeof m === "object" && !Array.isArray(m));
  }

  _wrapFlatInput(step) {
    const mode = step.mode || "text";
    const out = { ...step, mode };
    out.text = {
      selector: step.selector || "", index: Number(step.index) || 1,
      value: step.value != null ? step.value : "",
      clear: step.opt?.clear !== false
    };
    out.sequence = {
      selector: step.selector || "", index: Number(step.index) || 1,
      sequence: Array.isArray(step.sequence) ? step.sequence : []
    };
    out.mixed = {
      selector: step.selector || "", index: Number(step.index) || 1,
      text: typeof step.text === "string" ? step.text : "",
      parseMacros: step.parseMacros !== false
    };
    if (out.typeDelay === undefined) out.typeDelay = Number(step.typeDelay) || 0;
    if (out.humanLike === undefined) out.humanLike = step.humanLike === true;
    if (out.pressEnter === undefined) out.pressEnter = step.pressEnter === true;
    if (out.blurAfter === undefined) out.blurAfter = step.blurAfter === true;
    if (out.trusted === undefined) out.trusted = step.opt?.trusted === true || step.trusted === true;
    return out;
  }

  async _runInputText(step, scope, ev) {
    const sub = ensureInputTextShape(step.text);
    const selector = sub.selector != null ? ev(sub.selector) : "";
    const value = sub.value != null ? ev(sub.value) : "";
    const opt = this._buildInputOpt(step, {
      index: Number(sub.index) || 1,
      clear: sub.clear !== false
    });
    return this.adapters.web.input(selector, value, opt);
  }

  async _runInputSequence(step, scope, ev) {
    const sub = ensureInputSequenceShape(step.sequence);
    const selector = sub.selector != null ? ev(sub.selector) : "";
    const sequence = sub.sequence;
    const opt = this._buildInputOpt(step, {
      index: Number(sub.index) || 1,
      sequence
    });
    return this.adapters.web.input(selector, "", opt);
  }

  async _runInputMixed(step, scope, ev) {
    const sub = ensureInputMixedShape(step.mixed);
    const selector = sub.selector != null ? ev(sub.selector) : "";
    const text = sub.text != null ? ev(sub.text) : "";
    const opt = this._buildInputOpt(step, {
      index: Number(sub.index) || 1,
      text,
      parseMacros: sub.parseMacros !== false
    });
    return this.adapters.web.input(selector, "", opt);
  }

  _buildInputOpt(step, extras) {
    const mode = step.mode || "text";
    const opt = {
      mode,
      index: extras.index || 1,
      typeDelay: Number(step.typeDelay) || 0,
      humanLike: step.humanLike === true,
      pressEnter: step.pressEnter === true,
      blurAfter: step.blurAfter === true
    };
    if (step.trusted === true || step.opt?.trusted === true) opt.trusted = true;

    if (mode === "text") opt.opt = { clear: extras.clear !== false };
    else if (mode === "sequence") opt.sequence = Array.isArray(extras.sequence) ? extras.sequence : [];
    else if (mode === "mixed") {
      opt.text = extras.text != null ? extras.text : "";
      opt.parseMacros = extras.parseMacros !== false;
    }
    return opt;
  }

  // ============================================================
  // ⭐ v3.16.0 — SELECT (4 mode)
  // ============================================================
  _isSelectNestedStep(step) {
    const v = step.value; const l = step.label;
    const oi = step.optionIndex; const m = step.multi;
    return (v && typeof v === "object" && !Array.isArray(v) && "value" in v)
        || (l && typeof l === "object" && !Array.isArray(l) && "label" in l)
        || (oi && typeof oi === "object" && !Array.isArray(oi) && "optionIndex" in oi)
        || (m && typeof m === "object" && !Array.isArray(m) && Array.isArray(m.values));
  }

  _wrapFlatSelect(step) {
    const out = { ...step, mode: "value" };
    const base = {
      selector: String(step.selector || ""),
      index: Number(step.index) || 1
    };
    out.value = { ...base, value: step.value != null ? step.value : "" };
    out.label = { ...base, label: "" };
    out.optionIndex = { ...base, optionIndex: 0 };
    out.multi = { ...base, values: [] };
    delete out.selector;
    delete out.index;
    // NOTE (v3.20.2 fix): giữ `out.value` — sub-object vừa convert
    // (flat scalar đã bị override). Xem blockDefs.migrate.js.
    return out;
  }

  async _runSelectStep(step, scope, ev) {
    if (!this._isSelectNestedStep(step)) {
      step = this._wrapFlatSelect(step);
    }
    const mode = step.mode || "value";
    switch (mode) {
      case "value":       return this._runSelectValue(step, scope, ev);
      case "label":       return this._runSelectLabel(step, scope, ev);
      case "optionIndex": return this._runSelectOptionIndex(step, scope, ev);
      case "multi":       return this._runSelectMulti(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `select: mode không hợp lệ "${mode}"`);
    }
  }

  async _runSelectValue(step, scope, ev) {
    const sub = step.value || {};
    const selector = ev(sub.selector);
    const value = ev(sub.value);
    const opt = {
      mode: "value",
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.select(selector, value, opt);
  }

  async _runSelectLabel(step, scope, ev) {
    const sub = step.label || {};
    const selector = ev(sub.selector);
    const label = ev(sub.label);
    const opt = {
      mode: "label",
      label,
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.select(selector, undefined, opt);
  }

  async _runSelectOptionIndex(step, scope, ev) {
    const sub = step.optionIndex || {};
    const selector = ev(sub.selector);
    const optionIndex = Number(sub.optionIndex) || 0;
    const opt = {
      mode: "optionIndex",
      optionIndex,
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.select(selector, undefined, opt);
  }

  async _runSelectMulti(step, scope, ev) {
    const sub = step.multi || {};
    const selector = ev(sub.selector);
    const values = Array.isArray(sub.values) ? sub.values.map(v => ev(v)) : [];
    const opt = {
      mode: "multi",
      values,
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.select(selector, undefined, opt);
  }

  // ============================================================
  // ⭐ v3.16.0 — CHECK (2 mode)
  // ============================================================
  _isCheckNestedStep(step) {
    const s = step.simple; const g = step.group;
    return (s && typeof s === "object" && !Array.isArray(s) && "action" in s)
        || (g && typeof g === "object" && !Array.isArray(g) && Array.isArray(g.checkboxes));
  }

  _wrapFlatCheck(step) {
    let action = "check";
    const boolVal = step.value;
    if (boolVal === false || boolVal === "false" || boolVal === 0 || boolVal === "0") {
      action = "uncheck";
    } else if (boolVal === "toggle") {
      action = "toggle";
    }

    const out = { ...step, mode: "simple" };
    out.simple = {
      selector: String(step.selector || ""),
      index: Number(step.index) || 1,
      action
    };
    out.group = { checkboxes: [] };
    delete out.selector;
    delete out.index;
    delete out.value;
    return out;
  }

  async _runCheckStep(step, scope, ev) {
    if (!this._isCheckNestedStep(step)) {
      step = this._wrapFlatCheck(step);
    }
    const mode = step.mode || "simple";
    switch (mode) {
      case "simple": return this._runCheckSimple(step, scope, ev);
      case "group":  return this._runCheckGroup(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `check: mode không hợp lệ "${mode}"`);
    }
  }

  async _runCheckSimple(step, scope, ev) {
    const sub = step.simple || {};
    const selector = ev(sub.selector);
    const opt = {
      mode: "simple",
      index: Number(sub.index) || 1,
      action: sub.action || "check",
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.check(selector, undefined, opt);
  }

  async _runCheckGroup(step, scope, ev) {
    const sub = step.group || {};
    const items = Array.isArray(sub.checkboxes) ? sub.checkboxes : [];
    if (items.length === 0) {
      throw new RpaError(ErrCode.USER, "check/group: checkboxes rỗng");
    }
    const checkboxes = items.map(it => ({
      selector: ev(it.selector),
      index: Number(it.index) || 1,
      action: it.action || "check"
    }));
    const opt = {
      mode: "group",
      checkboxes,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.check(null, undefined, opt);
  }

  // ============================================================
  // ⭐ v3.16.0 — HOVER (3 mode)
  // ============================================================
  _isHoverNestedStep(step) {
    const s = step.simple; const c = step.conditional;
    return (s && typeof s === "object" && !Array.isArray(s) && "selector" in s)
        || (c && typeof c === "object" && !Array.isArray(c) && "preCondition" in c);
  }

  _wrapFlatHover(step) {
    const base = {
      selector: String(step.selector || ""),
      index: Number(step.index) || 1
    };
    const out = { ...step, mode: "simple" };
    out.simple = { ...base };
    out.conditional = {
      ...base,
      preCondition: { state: "visible", textMatch: "" },
      waitAfter: {
        kind: "none", time: 0, selector: "", state: "visible",
        waitUntil: "load", urlPattern: "", method: "any"
      }
    };
    out.sequence = { items: [] };
    delete out.selector;
    delete out.index;
    return out;
  }

  async _runHoverStep(step, scope, ev) {
    if (!this._isHoverNestedStep(step)) {
      step = this._wrapFlatHover(step);
    }
    const mode = step.mode || "simple";
    switch (mode) {
      case "simple":      return this._runHoverSimple(step, scope, ev);
      case "conditional": return this._runHoverConditional(step, scope, ev);
      case "sequence":    return this._runHoverSequence(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `hover: mode không hợp lệ "${mode}"`);
    }
  }

  async _runHoverSimple(step, scope, ev) {
    const sub = step.simple || {};
    const selector = ev(sub.selector);
    const opt = {
      mode: "simple",
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.hover(selector, opt);
  }

  async _runHoverConditional(step, scope, ev) {
    const sub = step.conditional || {};
    const selector = ev(sub.selector);
    const opt = {
      mode: "conditional",
      index: Number(sub.index) || 1,
      preCondition: sub.preCondition || { state: "visible", textMatch: "" },
      waitAfter: sub.waitAfter || { kind: "none", time: 0, selector: "", state: "visible", waitUntil: "load", urlPattern: "", method: "any" },
      _timeout: step._timeout,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.hover(selector, opt);
  }

  async _runHoverSequence(step, scope, ev) {
    const sub = step.sequence || {};
    const items = Array.isArray(sub.items) ? sub.items : [];
    if (items.length === 0) {
      throw new RpaError(ErrCode.USER, "hover/sequence: items rỗng");
    }
    const opt = {
      mode: "sequence",
      items: items.map(it => ({
        selector: ev(it.selector),
        index: Number(it.index) || 1,
        delayBefore: Number(it.delayBefore) || 0,
        delayAfter: Number(it.delayAfter) || 0
      })),
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.hover(null, opt);
  }

  // ============================================================
  // ⭐ v3.16.0 — SCROLL (3 mode)
  // ============================================================
  _isScrollNestedStep(step) {
    const e = step.element; const p = step.page; const inf = step.infinite;
    return (e && typeof e === "object" && !Array.isArray(e) && "to" in e)
        || (p && typeof p === "object" && !Array.isArray(p) && "action" in p)
        || (inf && typeof inf === "object" && !Array.isArray(inf) && "maxScrolls" in inf);
  }

  _wrapFlatScroll(step) {
    const optLegacy = step.opt && typeof step.opt === "object" ? step.opt : {};
    const to = optLegacy.to || step.to || "center";
    const behavior = (optLegacy.smooth === true || step.smooth === true) ? "smooth" : "instant";

    const out = { ...step, mode: "element" };
    out.element = {
      selector: String(step.selector || ""),
      index: Number(step.index) || 1,
      to,
      behavior
    };
    out.page = { action: "bottom", amount: 500, axis: "y", behavior: "instant" };
    out.infinite = {
      containerSelector: "", maxScrolls: 50, waitTime: 500,
      stopCond: "", scrollAmount: 800
    };
    delete out.selector;
    delete out.index;
    delete out.to;
    delete out.smooth;
    delete out.opt;
    return out;
  }

  async _runScrollStep(step, scope, ev) {
    if (!this._isScrollNestedStep(step)) {
      step = this._wrapFlatScroll(step);
    }
    const mode = step.mode || "element";
    switch (mode) {
      case "element":  return this._runScrollElement(step, scope, ev);
      case "page":     return this._runScrollPage(step, scope, ev);
      case "infinite": return this._runScrollInfinite(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `scroll: mode không hợp lệ "${mode}"`);
    }
  }

  async _runScrollElement(step, scope, ev) {
    const sub = step.element || {};
    const selector = ev(sub.selector);
    const opt = {
      mode: "element",
      index: Number(sub.index) || 1,
      to: sub.to || "center",
      behavior: sub.behavior || "instant",
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.scroll(selector, opt);
  }

  async _runScrollPage(step, scope, ev) {
    const sub = step.page || {};
    const opt = {
      mode: "page",
      action: sub.action || "bottom",
      amount: Math.max(0, Number(sub.amount) || 0),
      axis: sub.axis || "y",
      behavior: sub.behavior || "instant",
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.scroll(null, opt);
  }

  async _runScrollInfinite(step, scope, ev) {
    const sub = step.infinite || {};
    const opt = {
      mode: "infinite",
      containerSelector: sub.containerSelector ? ev(sub.containerSelector) : "",
      maxScrolls: Math.max(1, Number(sub.maxScrolls) || 50),
      waitTime: Math.max(0, Number(sub.waitTime) || 500),
      scrollAmount: Math.max(1, Number(sub.scrollAmount) || 800),
      stopCond: String(sub.stopCond || ""),
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.scroll(null, opt);
  }

  // ============================================================
  // ⭐ v3.16.0 — UPLOAD (3 mode)
  // ============================================================
  _isUploadNestedStep(step) {
    const f = step.file; const m = step.multi; const b = step.base64;
    return (f && typeof f === "object" && !Array.isArray(f) && "path" in f)
        || (m && typeof m === "object" && !Array.isArray(m) && Array.isArray(m.paths))
        || (b && typeof b === "object" && !Array.isArray(b) && "base64" in b);
  }

  _wrapFlatUpload(step) {
    const base = {
      selector: String(step.selector || ""),
      index: Number(step.index) || 1
    };
    const out = { ...step, mode: "file" };
    out.file = { ...base, path: String(step.path || "") };
    out.multi = { ...base, paths: [] };
    out.base64 = { ...base, filename: "", mime: "application/octet-stream", base64: "" };
    delete out.selector;
    delete out.index;
    delete out.path;
    return out;
  }

  async _runUploadStep(step, scope, ev) {
    if (!this._isUploadNestedStep(step)) {
      step = this._wrapFlatUpload(step);
    }
    const mode = step.mode || "file";
    switch (mode) {
      case "file":   return this._runUploadFile(step, scope, ev);
      case "multi":  return this._runUploadMulti(step, scope, ev);
      case "base64": return this._runUploadBase64(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `upload: mode không hợp lệ "${mode}"`);
    }
  }

  async _runUploadFile(step, scope, ev) {
    const sub = step.file || {};
    const selector = ev(sub.selector);
    const path = ev(sub.path);
    const opt = {
      mode: "file",
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.upload(selector, path, opt);
  }

  async _runUploadMulti(step, scope, ev) {
    const sub = step.multi || {};
    const selector = ev(sub.selector);
    const paths = Array.isArray(sub.paths) ? sub.paths.map(p => ev(p)) : [];
    const opt = {
      mode: "multi",
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.upload(selector, paths, opt);
  }

  async _runUploadBase64(step, scope, ev) {
    const sub = step.base64 || {};
    const selector = ev(sub.selector);
    const opt = {
      mode: "base64",
      index: Number(sub.index) || 1,
      filename: ev(sub.filename),
      mime: sub.mime ? ev(sub.mime) : "application/octet-stream",
      base64: ev(sub.base64),
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.upload(selector, null, opt);
  }

  // ============================================================
  // ⭐ v3.16.0 — SCREENSHOT (5 mode)
  // ============================================================
  _isScreenshotNestedStep(step) {
    const v = step.viewport; const fp = step.fullpage;
    const e = step.element; const r = step.region;
    return (v && typeof v === "object" && !Array.isArray(v) && "as" in v)
        || (fp && typeof fp === "object" && !Array.isArray(fp) && "as" in fp)
        || (e && typeof e === "object" && !Array.isArray(e) && "selector" in e)
        || (r && typeof r === "object" && !Array.isArray(r) && "w" in r);
  }

  _wrapFlatScreenshot(step) {
    const asName = String(step.as || "screenshot");
    const format = String(step.format || "png");
    const quality = Number(step.quality) || 80;
    const fullPage = step.fullPage === true || step.fullpage === true;
    const selector = String(step.selector || "");

    let mode = "viewport";
    if (fullPage) mode = "fullpage";
    else if (selector) mode = "element";

    const out = { ...step, mode };
    out.viewport = { as: asName, format, quality };
    out.fullpage = { as: asName, format, quality };
    out.element = {
      selector,
      index: Number(step.index) || 1,
      as: asName, format, quality
    };
    out.region = {
      x: 0, y: 0, w: 400, h: 300,
      as: asName, format, quality
    };
    out.sequence = { items: [] };
    delete out.as;
    delete out.fullPage;
    // NOTE (v3.20.2 fix): giữ `out.fullpage` (sub-object vừa build).
    delete out.selector;
    delete out.index;
    delete out.format;
    delete out.quality;
    return out;
  }

  async _runScreenshotStep(step, scope, ev) {
    if (!this._isScreenshotNestedStep(step)) {
      step = this._wrapFlatScreenshot(step);
    }
    const mode = step.mode || "viewport";
    switch (mode) {
      case "viewport": return this._runScreenshotViewport(step, scope, ev);
      case "fullpage": return this._runScreenshotFullpage(step, scope, ev);
      case "element":  return this._runScreenshotElement(step, scope, ev);
      case "region":   return this._runScreenshotRegion(step, scope, ev);
      case "sequence": return this._runScreenshotSequence(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `screenshot: mode không hợp lệ "${mode}"`);
    }
  }

  async _runScreenshotViewport(step, scope, ev) {
    const sub = step.viewport || {};
    const as = String(sub.as || "screenshot");
    const opt = {
      mode: "viewport",
      format: sub.format || "png",
      quality: Number(sub.quality) || 80,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    const dataUrl = await this.adapters.web.screenshot(opt);
    scope.setClimbing(as, dataUrl);
    return dataUrl;
  }

  async _runScreenshotFullpage(step, scope, ev) {
    const sub = step.fullpage || {};
    const as = String(sub.as || "screenshot");
    const opt = {
      mode: "fullpage",
      format: sub.format || "png",
      quality: Number(sub.quality) || 80,
      trusted: true
    };
    const dataUrl = await this.adapters.web.screenshot(opt);
    scope.setClimbing(as, dataUrl);
    return dataUrl;
  }

  async _runScreenshotElement(step, scope, ev) {
    const sub = step.element || {};
    const as = String(sub.as || "screenshot");
    const selector = ev(sub.selector);
    const opt = {
      mode: "element",
      selector,
      index: Number(sub.index) || 1,
      format: sub.format || "png",
      quality: Number(sub.quality) || 80,
      trusted: true
    };
    const dataUrl = await this.adapters.web.screenshot(opt);
    scope.setClimbing(as, dataUrl);
    return dataUrl;
  }

  async _runScreenshotRegion(step, scope, ev) {
    const sub = step.region || {};
    const as = String(sub.as || "screenshot");
    const opt = {
      mode: "region",
      x: Number(sub.x) || 0,
      y: Number(sub.y) || 0,
      w: Math.max(1, Number(sub.w) || 400),
      h: Math.max(1, Number(sub.h) || 300),
      format: sub.format || "png",
      quality: Number(sub.quality) || 80,
      trusted: true
    };
    const dataUrl = await this.adapters.web.screenshot(opt);
    scope.setClimbing(as, dataUrl);
    return dataUrl;
  }

  async _runScreenshotSequence(step, scope, ev) {
    const sub = step.sequence || {};
    const items = Array.isArray(sub.items) ? sub.items : [];
    if (items.length === 0) {
      throw new RpaError(ErrCode.USER, "screenshot/sequence: items rỗng");
    }
    const opt = {
      mode: "sequence",
      items: items.map(it => ({
        selector: ev(it.selector),
        index: Number(it.index) || 1,
        as: String(it.as || "shot"),
        format: it.format || "png",
        quality: Number(it.quality) || 80
      })),
      trusted: true
    };
    const results = await this.adapters.web.screenshot(opt);
    const map = {};
    for (const r of (Array.isArray(results) ? results : [])) {
      if (r && r.as) {
        const val = r.dataUrl || null;
        scope.setClimbing(r.as, val);
        map[r.as] = val;
      }
    }
    return map;
  }

  // ============================================================
  // SET MASTER (v3.14)
  // ============================================================
  async _runSetStep(step, scope, ev) {
    const mode = step.mode;
    if (!mode) {
      const v = ev(step.value);
      if (step.scope === "global") scope.setGlobal(step.var, v);
      else scope.setClimbing(step.var, v);
      return v;
    }
    switch (mode) {
      case "value":      return this._runSetValueMode(step, scope, ev);
      case "multi":      return this._runSetMultiMode(step, scope, ev);
      case "from":       return this._runSetFromMode(step, scope, ev);
      case "expression": return this._runSetExpressionMode(step, scope, ev);
      default:
        this.logger.warn(`[set] mode không hợp lệ "${mode}" — fallback value`);
        return this._runSetValueMode(step, scope, ev);
    }
  }

  async _runSetValueMode(step, scope, ev) {
    if (!step.var) throw new RpaError(ErrCode.USER, "set/mode=value: thiếu var");
    let value = this._resolveSetValue(step, ev);
    if (Array.isArray(step.transforms) && step.transforms.length > 0) {
      value = applyTransforms(value, step.transforms, { logger: this.logger });
    }
    if (step.scope === "global") scope.setGlobal(step.var, value);
    else scope.setClimbing(step.var, value);
    return value;
  }

  async _runSetMultiMode(step, scope, ev) {
    const list = Array.isArray(step.assignments) ? step.assignments : [];
    if (list.length === 0) throw new RpaError(ErrCode.USER, "set/mode=multi: assignments rỗng");
    const results = {};
    for (const a of list) {
      if (!a || !a.var) continue;
      let value = this._resolveSetValue(a, ev);
      if (Array.isArray(a.transforms) && a.transforms.length > 0) {
        value = applyTransforms(value, a.transforms, { logger: this.logger });
      }
      if (a.scope === "global") scope.setGlobal(a.var, value);
      else scope.setClimbing(a.var, value);
      results[a.var] = value;
    }
    return results;
  }

  async _runSetFromMode(step, scope, ev) {
    if (!step.var) throw new RpaError(ErrCode.USER, "set/mode=from: thiếu var");
    const src = step.source || {};
    const kind = src.kind || "json_path";
    const expr = String(src.expr || "").trim();
    if (!expr) throw new RpaError(ErrCode.USER, "set/mode=from: source.expr rỗng");

    let value;
    switch (kind) {
      case "workbook":
      case "json_path":
        value = ev(looksWrapped(expr) ? expr : `{{ ${expr} }}`);
        break;
      case "array_index": {
        const idx = Math.max(0, Number(src.index) || 0);
        value = ev(`{{ ${expr}[${idx}] }}`);
        break;
      }
      case "array_length":
        value = ev(`{{ ${expr}.length }}`);
        break;
      case "object_keys": {
        const obj = ev(`{{ ${expr} }}`);
        value = (obj && typeof obj === "object" && !Array.isArray(obj)) ? Object.keys(obj) : [];
        break;
      }
      case "object_values": {
        const obj = ev(`{{ ${expr} }}`);
        value = (obj && typeof obj === "object" && !Array.isArray(obj)) ? Object.values(obj) : [];
        break;
      }
      default:
        throw new RpaError(ErrCode.USER, `set/mode=from: source.kind không hợp lệ "${kind}"`);
    }
    if (step.scope === "global") scope.setGlobal(step.var, value);
    else scope.setClimbing(step.var, value);
    return value;
  }

  async _runSetExpressionMode(step, scope, ev) {
    if (!step.var) throw new RpaError(ErrCode.USER, "set/mode=expression: thiếu var");
    const raw = String(step.expr || "");
    const wrapped = looksWrapped(raw) ? raw : `{{ ${raw} }}`;
    const value = ev(wrapped);
    if (step.scope === "global") scope.setGlobal(step.var, value);
    else scope.setClimbing(step.var, value);
    return value;
  }

  _resolveSetValue(src, ev) {
    const vtype = src.valueType || "string";
    const raw = src.value;

    switch (vtype) {
      case "string":
        return typeof raw === "string" ? ev(raw) : raw;
      case "number": {
        const r = typeof raw === "string" ? ev(raw) : raw;
        const n = Number(r);
        return Number.isFinite(n) ? n : 0;
      }
      case "boolean": {
        if (raw === true || raw === "true" || raw === 1 || raw === "1") return true;
        if (raw === false || raw === "false" || raw === 0 || raw === "0") return false;
        if (typeof raw === "string") {
          const r = ev(raw);
          return !!r;
        }
        return false;
      }
      case "null":
        return null;
      case "json": {
        let r = raw;
        if (typeof r === "string") r = ev(r);
        if (r == null || r === "") return null;
        if (typeof r === "string") {
          try { return JSON.parse(r); }
          catch (e) {
            throw new RpaError(ErrCode.DATA, `set/mode=value: JSON.parse lỗi — ${e.message}`);
          }
        }
        return r;
      }
      case "expression": {
        const r = String(raw == null ? "" : raw);
        const wrapped = looksWrapped(r) ? r : `{{ ${r} }}`;
        return ev(wrapped);
      }
      default:
        return typeof raw === "string" ? ev(raw) : raw;
    }
  }

  // ============================================================
  // MATH MASTER (v3.14)
  // ============================================================
  async _runMathStep(step, scope, ev) {
    const mode = step.mode;
    if (!mode) {
      const cur = Number(scope.get(step.var) || 0);
      const v = Number(ev(step.value));
      const r =
        step.op === "+" ? cur + v :
        step.op === "-" ? cur - v :
        step.op === "*" ? cur * v :
        step.op === "/" ? cur / v : cur;
      scope.setClimbing(step.var, r);
      return r;
    }
    switch (mode) {
      case "basic":      return this._runMathBasic(step, scope, ev);
      case "function":   return this._runMathFunction(step, scope, ev);
      case "compare":    return this._runMathCompare(step, scope, ev);
      case "expression": return this._runMathExpression(step, scope, ev);
      default:
        this.logger.warn(`[math] mode không hợp lệ "${mode}" — fallback basic`);
        return this._runMathBasic(step, scope, ev);
    }
  }

  async _runMathBasic(step, scope, ev) {
    if (!step.var) throw new RpaError(ErrCode.USER, "math/mode=basic: thiếu var");
    const cur = Number(scope.get(step.var) || 0);
    const v = Number(ev(step.value));

    let r;
    switch (step.op) {
      case "+":  r = cur + v; break;
      case "-":  r = cur - v; break;
      case "*":  r = cur * v; break;
      case "/":  r = v === 0 ? 0 : cur / v; break;
      case "%":  r = v === 0 ? 0 : cur % v; break;
      case "**": r = Math.pow(cur, v); break;
      case "&":  r = cur & v; break;
      case "|":  r = cur | v; break;
      case "^":  r = cur ^ v; break;
      case "<<": r = cur << v; break;
      case ">>": r = cur >> v; break;
      default:   r = cur;
    }
    if (!Number.isFinite(r)) r = 0;
    const target = step.output === "new" ? (step.var + "_new") : step.var;
    scope.setClimbing(target, r);
    return r;
  }

  async _runMathFunction(step, scope, ev) {
    if (!step.var) throw new RpaError(ErrCode.USER, "math/mode=function: thiếu var");
    if (!step.fn) throw new RpaError(ErrCode.USER, "math/mode=function: thiếu fn");
    const args = Array.isArray(step.args) ? step.args : [];
    const nums = args.map(a => Number(ev(a)));

    let r;
    switch (step.fn) {
      case "round":   r = Math.round(nums[0]); break;
      case "floor":   r = Math.floor(nums[0]); break;
      case "ceil":    r = Math.ceil(nums[0]); break;
      case "trunc":   r = Math.trunc(nums[0]); break;
      case "toFixed": r = Number(nums[0].toFixed(Math.max(0, nums[1] | 0))); break;
      case "sqrt":    r = Math.sqrt(nums[0]); break;
      case "cbrt":    r = Math.cbrt(nums[0]); break;
      case "pow":     r = Math.pow(nums[0], nums[1]); break;
      case "exp":     r = Math.exp(nums[0]); break;
      case "log":     r = Math.log(nums[0]); break;
      case "log2":    r = Math.log2(nums[0]); break;
      case "log10":   r = Math.log10(nums[0]); break;
      case "sin":     r = Math.sin(nums[0]); break;
      case "cos":     r = Math.cos(nums[0]); break;
      case "tan":     r = Math.tan(nums[0]); break;
      case "asin":    r = Math.asin(nums[0]); break;
      case "acos":    r = Math.acos(nums[0]); break;
      case "atan":    r = Math.atan(nums[0]); break;
      case "atan2":   r = Math.atan2(nums[0], nums[1]); break;
      case "min":     r = Math.min(...nums.filter(Number.isFinite)); break;
      case "max":     r = Math.max(...nums.filter(Number.isFinite)); break;
      case "sum":     r = nums.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0); break;
      case "avg": {
        const valid = nums.filter(Number.isFinite);
        r = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : 0;
        break;
      }
      case "abs": r = Math.abs(nums[0]); break;
      case "random": r = Math.random(); break;
      case "randomInt": {
        const min = Math.ceil(Number.isFinite(nums[0]) ? nums[0] : 0);
        const max = Math.floor(Number.isFinite(nums[1]) ? nums[1] : 100);
        const lo = Math.min(min, max);
        const hi = Math.max(min, max);
        r = Math.floor(Math.random() * (hi - lo + 1)) + lo;
        break;
      }
      default:
        throw new RpaError(ErrCode.USER, `math/mode=function: fn không hỗ trợ "${step.fn}"`);
    }
    if (typeof r === "number" && !Number.isFinite(r)) r = 0;
    scope.setClimbing(step.var, r);
    return r;
  }

  async _runMathCompare(step, scope, ev) {
    if (!step.var) throw new RpaError(ErrCode.USER, "math/mode=compare: thiếu var");
    const l = ev(step.left);
    const r = ev(step.right);
    let result;
    switch (step.op) {
      case "==": result = l == r; break;
      case "!=": result = l != r; break;
      case "<":  result = l < r; break;
      case ">":  result = l > r; break;
      case "<=": result = l <= r; break;
      case ">=": result = l >= r; break;
      default:
        throw new RpaError(ErrCode.USER, `math/mode=compare: op không hợp lệ "${step.op}"`);
    }
    scope.setClimbing(step.var, result);
    return result;
  }

  async _runMathExpression(step, scope, ev) {
    if (!step.var) throw new RpaError(ErrCode.USER, "math/mode=expression: thiếu var");
    const raw = String(step.expr || "");
    const wrapped = looksWrapped(raw) ? raw : `{{ ${raw} }}`;
    const r = ev(wrapped);
    scope.setClimbing(step.var, r);
    return r;
  }

  // ============================================================
  // FOREACH MASTER (4 mode) — ⭐ v3.17.1 FIXES
  // ============================================================
  async _runForEachStep(step, scope, ev) {
    if (!this._isForEachNestedStep(step)) step = this._wrapFlatForEach(step);
    const mode = step.mode || "array";
    switch (mode) {
      case "array":  return this._runForEachArray(step, scope, ev);
      case "object": return this._runForEachObject(step, scope, ev);
      case "range":  return this._runForEachRange(step, scope, ev);
      case "times":  return this._runForEachTimes(step, scope, ev);
      default:
        this.logger.warn(`[forEach] mode không hợp lệ "${mode}" — fallback array`);
        return this._runForEachArray(step, scope, ev);
    }
  }

  _isForEachNestedStep(step) {
    const a = step.array; const o = step.object;
    const r = step.range; const t = step.times;
    return (a && typeof a === "object" && !Array.isArray(a))
        || (o && typeof o === "object" && !Array.isArray(o))
        || (r && typeof r === "object" && !Array.isArray(r))
        || (t && typeof t === "object" && !Array.isArray(t));
  }

  _wrapFlatForEach(step) {
    return {
      ...step, mode: "array",
      array: {
        list: step.list || "",
        as: step.as || "item",
        indexAs: step.indexAs || "",
        filter: step.filter || "",
        limit: Number(step.limit) || 0,
        reverse: step.reverse === true
      },
      object: { expr: "", keyAs: "key", valueAs: "value" },
      range: { from: 1, to: 10, step: 1, as: "i" },
      times: { count: 5, as: "n" },
      maxIter: Number(step.maxIter) || 10000
    };
  }

  async _runForEachArray(step, scope, ev) {
    const sub = step.array || {};
    // ⭐ FIX v3.17.1 — defensive khi sub.list rỗng
    const rawList = String(sub.list || "").trim();
    let list = [];
    if (rawList) {
      try {
        list = ev(looksWrapped(rawList) ? rawList : `{{ ${rawList} }}`);
      } catch (e) {
        this.logger.warn(`[forEach/array] eval list lỗi: ${e.message}`);
        list = [];
      }
    }
    const as = sub.as || "item";
    const indexAs = sub.indexAs || "";
    const maxIter = Number(step.maxIter) || 10000;

    let arr = Array.isArray(list)
      ? list.slice()
      : (list && typeof list[Symbol.iterator] === "function" ? [...list] : []);

    if (sub.reverse === true) arr.reverse();

    if (sub.filter && typeof sub.filter === "string" && sub.filter.trim() !== "") {
      const filterExpr = ensureWrapped(sub.filter);
      arr = arr.filter((item, i) => {
        const temp = new Scope(scope);
        temp.set(as, item);
        if (indexAs) temp.set(indexAs, i);
        temp.set("$index", i);
        try { return !!evaluate(filterExpr, this.ctx(temp)); }
        catch (e) {
          this.logger.warn(`[forEach/array] filter lỗi: ${e.message}`);
          return true;
        }
      });
    }

    const limit = Math.max(0, Number(sub.limit) || 0);
    if (limit > 0 && arr.length > limit) arr = arr.slice(0, limit);

    return this._forEachIterate(step, scope, arr, { as, indexAs, maxIter });
  }

  async _runForEachObject(step, scope, ev) {
    const sub = step.object || {};
    const expr = sub.expr || "";
    const keyAs = sub.keyAs || "key";
    const valueAs = sub.valueAs || "value";
    const maxIter = Number(step.maxIter) || 10000;

    const obj = ev(looksWrapped(expr) ? expr : `{{ ${expr} }}`);
    const entries = (obj && typeof obj === "object" && !Array.isArray(obj))
      ? Object.entries(obj)
      : [];

    const body = Array.isArray(step.do) ? step.do : [];
    let count = 0;
    const local = new Scope(scope);

    for (const [k, v] of entries) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");
      if (++count > maxIter) throw new RpaError(ErrCode.INTERNAL, "forEach/object vượt maxIter");
      local.set(keyAs, k);
      local.set(valueAs, v);
      local.set("$index", count - 1);
      try {
        await this.runSteps(body, new Scope(local));
      } catch (e) {
        if (e instanceof BreakSignal) break;
        if (e instanceof ContinueSignal) continue;
        throw e;
      }
    }
  }

  async _runForEachRange(step, scope, ev) {
    const sub = step.range || {};
    const from = Number(ev(looksWrapped(sub.from) ? sub.from : `{{ ${sub.from} }}`));
    const to = Number(ev(looksWrapped(sub.to) ? sub.to : `{{ ${sub.to} }}`));
    // ⭐ FIX v3.17.2: không dùng `|| 1` vì step=0 sẽ bị coi là falsy
    let stepN = Number(sub.step);
    if (!Number.isFinite(stepN)) stepN = 1;
    const as = sub.as || "i";
    const maxIter = Number(step.maxIter) || 10000;

    if (!Number.isFinite(from) || !Number.isFinite(to)) {
      throw new RpaError(ErrCode.USER, "forEach/range: from/to phải là số");
    }
    if (stepN === 0) {
      throw new RpaError(ErrCode.USER, "forEach/range: step không được bằng 0");
    }

    // ⭐ v3.17.1: cap array build bằng maxIter (tránh OOM)
    const arr = [];
    if (stepN > 0) {
      for (let i = from; i <= to && arr.length < maxIter; i += stepN) arr.push(i);
    } else {
      for (let i = from; i >= to && arr.length < maxIter; i += stepN) arr.push(i);
    }
    return this._forEachIterate(step, scope, arr, { as, indexAs: "", maxIter });
  }

  async _runForEachTimes(step, scope, ev) {
    const sub = step.times || {};
    const count = Math.max(0, Math.floor(Number(ev(looksWrapped(sub.count) ? sub.count : `{{ ${sub.count} }}`)) || 0));
    const as = sub.as || "n";
    const maxIter = Number(step.maxIter) || 10000;

    const arr = [];
    const cap = Math.min(count, maxIter);
    for (let i = 0; i < cap; i++) arr.push(i);
    return this._forEachIterate(step, scope, arr, { as, indexAs: "", maxIter, asValue: true });
  }

  async _forEachIterate(step, scope, arr, opts) {
    const { as, indexAs, maxIter, asValue = false } = opts;
    const body = Array.isArray(step.do) ? step.do : [];
    let idx = 0;
    const local = new Scope(scope);

    for (const item of arr) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");
      if (++idx > maxIter) throw new RpaError(ErrCode.INTERNAL, `forEach vượt maxIter (${maxIter})`);

      local.set(as, asValue ? (idx - 1) : item);
      if (indexAs) local.set(indexAs, idx - 1);
      local.set("$index", idx - 1);

      try {
        await this.runSteps(body, new Scope(local));
      } catch (e) {
        if (e instanceof BreakSignal) break;
        if (e instanceof ContinueSignal) continue;
        throw e;
      }
    }
  }

  // ============================================================
  // WHILE MASTER (3 mode)
  // ============================================================
  async _runWhileStep(step, scope, ev) {
    if (!this._isWhileNestedStep(step)) step = this._wrapFlatWhile(step);
    const mode = step.mode || "condition";
    switch (mode) {
      case "condition": return this._runWhileCondition(step, scope, ev);
      case "doWhile":   return this._runWhileDoWhile(step, scope, ev);
      case "until":     return this._runWhileUntil(step, scope, ev);
      default:
        this.logger.warn(`[while] mode không hợp lệ "${mode}" — fallback condition`);
        return this._runWhileCondition(step, scope, ev);
    }
  }

  _isWhileNestedStep(step) {
    const c = step.condition; const d = step.doWhile; const u = step.until;
    return (c && typeof c === "object" && !Array.isArray(c))
        || (d && typeof d === "object" && !Array.isArray(d))
        || (u && typeof u === "object" && !Array.isArray(u));
  }

  _wrapFlatWhile(step) {
    const common = {
      cond: step.cond || "true",
      maxIter: Number(step.maxIter) || 10000,
      interval: Number(step.interval) || 0,
      timeout: Number(step.timeout) || 0
    };
    return {
      ...step, mode: "condition",
      condition: { ...common },
      doWhile: { ...common },
      until: { cond: "{{ done === true }}", maxIter: 10000, interval: 0, timeout: 0 }
    };
  }

  async _runWhileCondition(step, scope, ev) {
    const sub = step.condition || {};
    const cond = sub.cond || "true";
    const maxIter = Number(sub.maxIter) || 10000;
    const interval = Number(sub.interval) || 0;
    const timeout = Number(sub.timeout) || 0;
    const body = Array.isArray(step.do) ? step.do : [];
    const local = new Scope(scope);
    const startTs = Date.now();
    let n = 0;

    while (evaluate(ensureWrapped(cond), this.ctx(local))) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");
      if (++n > maxIter) throw new RpaError(ErrCode.INTERNAL, `while vượt maxIter (${maxIter})`);
      if (timeout > 0 && (Date.now() - startTs) > timeout) {
        throw new RpaError(ErrCode.TIMEOUT, `while vượt timeout (${timeout}ms)`);
      }
      try {
        await this.runSteps(body, new Scope(local));
      } catch (e) {
        if (e instanceof BreakSignal) break;
        if (e instanceof ContinueSignal) { /* fall through */ }
        else throw e;
      }
      if (interval > 0) await sleep(interval);
    }
  }

  async _runWhileDoWhile(step, scope, ev) {
    const sub = step.doWhile || {};
    const cond = sub.cond || "true";
    const maxIter = Number(sub.maxIter) || 10000;
    const interval = Number(sub.interval) || 0;
    const timeout = Number(sub.timeout) || 0;
    const body = Array.isArray(step.do) ? step.do : [];
    const local = new Scope(scope);
    const startTs = Date.now();
    let n = 0;
    let first = true;

    while (first || evaluate(ensureWrapped(cond), this.ctx(local))) {
      first = false;
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");
      if (++n > maxIter) throw new RpaError(ErrCode.INTERNAL, `while/doWhile vượt maxIter (${maxIter})`);
      if (timeout > 0 && (Date.now() - startTs) > timeout) {
        throw new RpaError(ErrCode.TIMEOUT, `while/doWhile vượt timeout (${timeout}ms)`);
      }
      try {
        await this.runSteps(body, new Scope(local));
      } catch (e) {
        if (e instanceof BreakSignal) break;
        if (e instanceof ContinueSignal) { /* fall through */ }
        else throw e;
      }
      if (interval > 0) await sleep(interval);
    }
  }

  async _runWhileUntil(step, scope, ev) {
    const sub = step.until || {};
    const cond = sub.cond || "true";
    const maxIter = Number(sub.maxIter) || 10000;
    const interval = Number(sub.interval) || 0;
    const timeout = Number(sub.timeout) || 0;
    const body = Array.isArray(step.do) ? step.do : [];
    const local = new Scope(scope);
    const startTs = Date.now();
    let n = 0;

    while (!evaluate(ensureWrapped(cond), this.ctx(local))) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");
      if (++n > maxIter) throw new RpaError(ErrCode.INTERNAL, `while/until vượt maxIter (${maxIter})`);
      if (timeout > 0 && (Date.now() - startTs) > timeout) {
        throw new RpaError(ErrCode.TIMEOUT, `while/until vượt timeout (${timeout}ms)`);
      }
      try {
        await this.runSteps(body, new Scope(local));
      } catch (e) {
        if (e instanceof BreakSignal) break;
        if (e instanceof ContinueSignal) { /* fall through */ }
        else throw e;
      }
      if (interval > 0) await sleep(interval);
    }
  }

  // ============================================================
  // BREAK MASTER (2 mode)
  // ============================================================
  async _runBreakStep(step, scope, ev) {
    if (!this._isBreakNestedStep(step)) {
      throw new BreakSignal();
    }
    const mode = step.mode || "simple";
    if (mode === "conditional") {
      const cond = step.conditional?.cond || "false";
      let ok = false;
      try { ok = !!evaluate(ensureWrapped(cond), this.ctx(scope)); }
      catch (e) {
        this.logger.warn(`[break/conditional] cond lỗi: ${e.message}`);
        ok = false;
      }
      if (!ok) return undefined;
    }
    throw new BreakSignal();
  }

  _isBreakNestedStep(step) {
    const c = step.conditional;
    return c && typeof c === "object" && !Array.isArray(c);
  }

  // ============================================================
  // CONTINUE MASTER (2 mode)
  // ============================================================
  async _runContinueStep(step, scope, ev) {
    if (!this._isContinueNestedStep(step)) {
      throw new ContinueSignal();
    }
    const mode = step.mode || "simple";
    if (mode === "conditional") {
      const cond = step.conditional?.cond || "false";
      let ok = false;
      try { ok = !!evaluate(ensureWrapped(cond), this.ctx(scope)); }
      catch (e) {
        this.logger.warn(`[continue/conditional] cond lỗi: ${e.message}`);
        ok = false;
      }
      if (!ok) return undefined;
    }
    throw new ContinueSignal();
  }

  _isContinueNestedStep(step) {
    const c = step.conditional;
    return c && typeof c === "object" && !Array.isArray(c);
  }

  // ============================================================
  // CALL MASTER (4 mode) — ⭐ v3.17.1 FIX flowId race
  // ============================================================
  async _runCallStep(step, scope, ev) {
    if (!this._isCallNestedStep(step)) step = this._wrapFlatCall(step);
    const mode = step.mode || "simple";
    switch (mode) {
      case "simple":   return this._runCallSimple(step, scope, ev);
      case "output":   return this._runCallOutput(step, scope, ev);
      case "chain":    return this._runCallChain(step, scope, ev);
      case "parallel": return this._runCallParallel(step, scope, ev);
      default:
        this.logger.warn(`[call] mode không hợp lệ "${mode}" — fallback simple`);
        return this._runCallSimple(step, scope, ev);
    }
  }

  _isCallNestedStep(step) {
    const s = step.simple; const o = step.output;
    const c = step.chain; const p = step.parallel;
    return (s && typeof s === "object" && !Array.isArray(s))
        || (o && typeof o === "object" && !Array.isArray(o))
        || (c && typeof c === "object" && !Array.isArray(c))
        || (p && typeof p === "object" && !Array.isArray(p));
  }

  _wrapFlatCall(step) {
    const sc = step.scenario || "";
    const inputs = step.args && typeof step.args === "object"
      ? step.args
      : (step.inputs && typeof step.inputs === "object" ? step.inputs : {});
    return {
      ...step, mode: "simple",
      simple: { scenario: sc, inputs: { ...inputs } },
      output: { scenario: sc, inputs: { ...inputs }, as: "result" },
      chain: { steps: [], stopOnError: true },
      parallel: { calls: [], as: "results", failFast: true }
    };
  }

  async _runCallSimple(step, scope, ev) {
    const sub = step.simple || {};
    const scenarioId = sub.scenario;
    if (!scenarioId) throw new RpaError(ErrCode.USER, "call/mode=simple: thiếu scenario");
    if (!this.scenarios.has(scenarioId)) {
      throw new RpaError(ErrCode.USER, "Không có scenario: " + scenarioId);
    }
    const inputs = sub.inputs ? ev(sub.inputs) : {};
    const savedFlowId = this.flowId;
    try {
      return await this.run(scenarioId, inputs, scope);
    } finally {
      this.flowId = savedFlowId;
    }
  }

  async _runCallOutput(step, scope, ev) {
    const sub = step.output || {};
    const scenarioId = sub.scenario;
    if (!scenarioId) throw new RpaError(ErrCode.USER, "call/mode=output: thiếu scenario");
    if (!this.scenarios.has(scenarioId)) {
      throw new RpaError(ErrCode.USER, "Không có scenario: " + scenarioId);
    }
    const inputs = sub.inputs ? ev(sub.inputs) : {};
    const savedFlowId = this.flowId;
    let result;
    try {
      result = await this.run(scenarioId, inputs, scope);
    } finally {
      this.flowId = savedFlowId;
    }
    if (sub.as) scope.setClimbing(sub.as, result);
    return result;
  }

  async _runCallChain(step, scope, ev) {
    const sub = step.chain || {};
    const steps = Array.isArray(sub.steps) ? sub.steps : [];
    if (steps.length === 0) {
      throw new RpaError(ErrCode.USER, "call/mode=chain: steps rỗng");
    }
    const stopOnError = sub.stopOnError !== false;
    const results = [];
    const savedFlowId = this.flowId;
    try {
      for (let i = 0; i < steps.length; i++) {
        if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");
        const s = steps[i] || {};
        const scenarioId = s.scenario;
        if (!scenarioId) {
          this.logger.warn(`[call/chain] step #${i} thiếu scenario — bỏ qua`);
          results.push(null);
          continue;
        }
        if (!this.scenarios.has(scenarioId)) {
          const err = new RpaError(ErrCode.USER, `call/chain: không có scenario "${scenarioId}"`);
          if (stopOnError) throw err;
          this.logger.warn(err.message);
          if (s.as) scope.setClimbing(s.as, { error: err.message, code: err.code });
          results.push(null);
          continue;
        }
        const inputs = s.inputs ? ev(s.inputs) : {};
        try {
          const r = await this.run(scenarioId, inputs, scope);
          results.push(r);
          if (s.as) scope.setClimbing(s.as, r);
        } catch (e) {
          if (isSignal(e)) throw e;
          if (stopOnError) throw e;
          this.logger.warn(`[call/chain] step #${i} lỗi (bỏ qua): ${e.message}`);
          if (s.as) scope.setClimbing(s.as, { error: e.message, code: e.code });
          results.push(null);
        }
      }
    } finally {
      this.flowId = savedFlowId;
    }
    return results;
  }

  async _runCallParallel(step, scope, ev) {
    const sub = step.parallel || {};
    const calls = Array.isArray(sub.calls) ? sub.calls : [];
    if (calls.length === 0) {
      throw new RpaError(ErrCode.USER, "call/mode=parallel: calls rỗng");
    }
    const failFast = sub.failFast !== false;
    const savedFlowId = this.flowId;
    try {
      const promises = calls.map((c, i) => {
        const scenarioId = c?.scenario;
        if (!scenarioId) {
          return Promise.reject(new RpaError(ErrCode.USER, `call/parallel: call #${i} thiếu scenario`));
        }
        if (!this.scenarios.has(scenarioId)) {
          return Promise.reject(new RpaError(ErrCode.USER, `call/parallel: không có scenario "${scenarioId}"`));
        }
        const inputs = c.inputs ? ev(c.inputs) : {};
        return this.run(scenarioId, inputs, scope);
      });

      let results;
      if (failFast) {
        results = await Promise.all(promises);
      } else {
        results = await Promise.allSettled(promises);
        results = results.map(r => {
          if (r.status === "fulfilled") return r.value;
          return { error: r.reason?.message || String(r.reason), code: r.reason?.code };
        });
      }

      if (sub.as) scope.setClimbing(sub.as, results);
      return results;
    } finally {
      this.flowId = savedFlowId;
    }
  }

  // ============================================================
  // RETURN MASTER (4 mode)
  // ============================================================
  async _runReturnStep(step, scope, ev) {
    if (!this._isReturnNestedStep(step)) step = this._wrapFlatReturn(step);
    const mode = step.mode || "empty";
    switch (mode) {
      case "empty":       throw new ReturnSignal(undefined);
      case "value":       throw new ReturnSignal(this._resolveSetValue(step.value || {}, ev));
      case "object":      throw new ReturnSignal(this._buildReturnObject(step.object || {}, ev));
      case "conditional": return this._runReturnConditional(step, scope, ev);
      default:            throw new ReturnSignal(undefined);
    }
  }

  _isReturnNestedStep(step) {
    const v = step.value; const o = step.object; const c = step.conditional;
    return (v && typeof v === "object" && !Array.isArray(v) && "valueType" in v)
        || (o && typeof o === "object" && !Array.isArray(o) && Array.isArray(o.fields))
        || (c && typeof c === "object" && !Array.isArray(c) && "cond" in c);
  }

  _wrapFlatReturn(step) {
    const hasValue = step.value !== undefined && step.value !== null;
    const vtype = this._inferValueType(step.value);
    return {
      ...step,
      mode: hasValue ? "value" : "empty",
      empty: {},
      value: hasValue ? { valueType: vtype, value: step.value } : { valueType: "string", value: "" },
      object: { fields: [] },
      conditional: {
        cond: "{{ error != null }}",
        then: { valueType: "json", value: {} },
        else: { valueType: "json", value: {} }
      }
    };
  }

  _inferValueType(v) {
    if (v == null) return "null";
    if (typeof v === "boolean") return "boolean";
    if (typeof v === "number") return "number";
    if (typeof v === "object") return "json";
    if (typeof v === "string") {
      if (v.startsWith("{{")) return "expression";
      const t = v.trim();
      if (t.startsWith("{") || t.startsWith("[")) {
        try { JSON.parse(t); return "json"; } catch { /* fall through */ }
      }
      return "string";
    }
    return "string";
  }

  _buildReturnObject(sub, ev) {
    const fields = Array.isArray(sub.fields) ? sub.fields : [];
    const out = {};
    for (const f of fields) {
      if (!f || !f.key) continue;
      out[f.key] = this._resolveSetValue(f, ev);
    }
    return out;
  }

  _runReturnConditional(step, scope, ev) {
    const sub = step.conditional || {};
    const cond = sub.cond || "true";
    let ok = false;
    try { ok = !!evaluate(ensureWrapped(cond), this.ctx(scope)); }
    catch (e) {
      this.logger.warn(`[return/conditional] cond lỗi: ${e.message}`);
      ok = false;
    }
    const branch = ok ? (sub.then || {}) : (sub.else || {});
    throw new ReturnSignal(this._resolveSetValue(branch, ev));
  }

  // ============================================================
  // THROW MASTER (3 mode)
  // ============================================================
  async _runThrowStep(step, scope, ev) {
    if (!this._isThrowNestedStep(step)) step = this._wrapFlatThrow(step);
    const mode = step.mode || "message";
    switch (mode) {
      case "message":    return this._runThrowMessage(step, scope, ev);
      case "structured": return this._runThrowStructured(step, scope, ev);
      case "preset":     return this._runThrowPreset(step, scope, ev);
      default:
        this.logger.warn(`[throw] mode không hợp lệ "${mode}" — fallback message`);
        return this._runThrowMessage(step, scope, ev);
    }
  }

  _isThrowNestedStep(step) {
    const m = step.message; const s = step.structured; const p = step.preset;
    return (m && typeof m === "object" && !Array.isArray(m))
        || (s && typeof s === "object" && !Array.isArray(s))
        || (p && typeof p === "object" && !Array.isArray(p));
  }

  _wrapFlatThrow(step) {
    return {
      ...step, mode: "message",
      message: { error: String(step.error || "Lỗi không xác định") },
      structured: { code: "E_USER", message: "", meta: {} },
      preset: { preset: "user", message: "", meta: {} }
    };
  }

  _runThrowMessage(step, scope, ev) {
    const msg = ev(step.message?.error || "Lỗi không xác định");
    throw new RpaError(ErrCode.USER, String(msg));
  }

  _runThrowStructured(step, scope, ev) {
    const sub = step.structured || {};
    const code = String(sub.code || "E_USER");
    const message = ev(sub.message || "Lỗi không xác định");
    const meta = sub.meta ? ev(sub.meta) : {};
    throw new RpaError(code, String(message), meta);
  }

  _runThrowPreset(step, scope, ev) {
    const sub = step.preset || {};
    const presetKey = String(sub.preset || "user");
    const code = THROW_PRESET_CODES[presetKey] || "E_USER";
    const defaultMsg = THROW_PRESET_MESSAGES[presetKey] || "Lỗi";
    const message = sub.message ? ev(sub.message) : defaultMsg;
    const meta = sub.meta ? ev(sub.meta) : {};
    throw new RpaError(code, String(message), meta);
  }

  // ============================================================
  // TRY MASTER (4 mode)
  // ============================================================
  async _runTryStep(step, scope, ev) {
    if (!this._isTryNestedStep(step)) step = this._wrapFlatTry(step);
    const mode = step.mode || "simple";
    const finallyBody = Array.isArray(step.finally) ? step.finally : [];
    const hasFinally = finallyBody.length > 0;

    const runFinallyOnce = async () => {
      if (!hasFinally) return;
      await this.runSteps(finallyBody, new Scope(scope));
    };

    let result;
    let caughtErr = null;

    try {
      if (mode === "retryCatch") {
        result = await this._runTryRetryBody(step, scope);
      } else {
        result = await this.runSteps(step.do || [], new Scope(scope));
      }
    } catch (e) {
      if (isSignal(e)) {
        if (hasFinally) {
          try { await runFinallyOnce(); } catch { /* swallow */ }
        }
        throw e;
      }
      caughtErr = e;
    }

    if (caughtErr) {
      let catcherBody;
      let catcherVar;

      if (mode === "multiCatch") {
        const catchers = Array.isArray(step.multiCatch?.catchers) ? step.multiCatch.catchers : [];
        const match = catchers.find(c => {
          const code = c?.matchCode || "*";
          return code === "*" || code === caughtErr.code;
        });
        if (!match) {
          if (hasFinally) { try { await runFinallyOnce(); } catch { /* swallow */ } }
          throw caughtErr;
        }
        catcherBody = Array.isArray(match.do) ? match.do : [];
        catcherVar = match.as || "error";
      } else {
        catcherBody = Array.isArray(step.catch?.do) ? step.catch.do : [];
        catcherVar = mode === "retryCatch"
          ? (step.retryCatch?.catchAs || "finalError")
          : (step.simple?.catchAs || step.withFinally?.catchAs || step.catch?.as || "error");
      }

      const local = new Scope(scope);
      local._internal = true;
      local.set(catcherVar, caughtErr);
      local.set("$error", {
        message: caughtErr.message,
        code: caughtErr.code,
        name: caughtErr.name,
        meta: caughtErr.meta
      });

      try {
        result = await this.runSteps(catcherBody, local);
      } catch (e2) {
        if (hasFinally) { try { await runFinallyOnce(); } catch { /* swallow */ } }
        throw e2;
      }
    }

    if (hasFinally) {
      const shouldRunOnSuccess = mode === "withFinally"
        ? step.withFinally?.runFinallyOnSuccess !== false
        : true;

      if (!caughtErr && !shouldRunOnSuccess) {
        return result;
      }

      try { await runFinallyOnce(); }
      catch (fe) {
        if (isSignal(fe)) throw fe;
        this.logger.warn(`[try/finally] lỗi finally: ${fe.message}`);
      }
    }

    return result;
  }

  _isTryNestedStep(step) {
    const s = step.simple; const w = step.withFinally;
    const m = step.multiCatch; const r = step.retryCatch;
    return (s && typeof s === "object" && !Array.isArray(s) && "catchAs" in s)
        || (w && typeof w === "object" && !Array.isArray(w) && "catchAs" in w)
        || (m && typeof m === "object" && !Array.isArray(m) && Array.isArray(m.catchers))
        || (r && typeof r === "object" && !Array.isArray(r) && "catchAs" in r);
  }

  _wrapFlatTry(step) {
    const catchAs = step.catch?.as || step.catchAs || "error";
    const hasFinally = Array.isArray(step.finally) && step.finally.length > 0;
    return {
      ...step,
      mode: hasFinally ? "withFinally" : "simple",
      simple: { catchAs },
      withFinally: { catchAs, runFinallyOnSuccess: true },
      multiCatch: { catchers: [] },
      retryCatch: { retryTimes: 3, retryDelay: 1000, catchAs: "finalError" }
    };
  }

  async _runTryRetryBody(step, scope) {
    const retryTimes = Math.max(0, Number(step.retryCatch?.retryTimes) || 3);
    const retryDelay = Math.max(0, Number(step.retryCatch?.retryDelay) || 1000);
    let lastErr;
    for (let attempt = 0; attempt <= retryTimes; attempt++) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");
      try {
        return await this.runSteps(step.do || [], new Scope(scope));
      } catch (e) {
        if (isSignal(e)) throw e;
        lastErr = e;
        if (attempt === retryTimes) break;
        if (retryDelay > 0) await sleep(retryDelay);
      }
    }
    throw lastErr;
  }

  // ============================================================
  // RETRY MASTER (4 mode) — ⭐ v3.17.1 FIX until hard cap
  // ============================================================
  async _runRetryStep(step, scope, ev) {
    if (!this._isRetryNestedStep(step)) step = this._wrapFlatRetry(step);
    const mode = step.mode || "fixed";
    switch (mode) {
      case "fixed":       return this._runRetryFixed(step, scope, ev);
      case "exponential": return this._runRetryExponential(step, scope, ev);
      case "custom":      return this._runRetryCustom(step, scope, ev);
      case "until":       return this._runRetryUntil(step, scope, ev);
      default:
        this.logger.warn(`[retry] mode không hợp lệ "${mode}" — fallback fixed`);
        return this._runRetryFixed(step, scope, ev);
    }
  }

  _isRetryNestedStep(step) {
    const f = step.fixed; const e = step.exponential;
    const c = step.custom; const u = step.until;
    return (f && typeof f === "object" && !Array.isArray(f) && "times" in f)
        || (e && typeof e === "object" && !Array.isArray(e) && "backoff" in e)
        || (c && typeof c === "object" && !Array.isArray(c) && Array.isArray(c.delays))
        || (u && typeof u === "object" && !Array.isArray(u) && "cond" in u);
  }

  _wrapFlatRetry(step) {
    const times = Number(step.times) || 3;
    const delay = Number(step.delay) || 500;
    const backoff = Number(step.backoff) || 1.5;
    return {
      ...step, mode: "fixed",
      fixed: { times, delay },
      exponential: { times: 5, baseDelay: delay, backoff, maxDelay: 30000, jitter: 0.2 },
      custom: { delays: [0, 1000, 2000, 5000, 10000], stopOnSuccess: true },
      until: { cond: "{{ result !== null }}", maxAttempts: 30, interval: 500, timeout: 60000 },
      retryIf: "",
      onRetry: []
    };
  }

  _expDelay(base, backoff, attempt, maxDelay, jitter) {
    let d = base * Math.pow(backoff, attempt);
    if (maxDelay > 0 && d > maxDelay) d = maxDelay;
    if (jitter > 0) {
      const variance = d * jitter;
      d = d + (Math.random() * 2 - 1) * variance;
    }
    return Math.max(0, Math.round(d));
  }

  _shouldRetry(step, err, scope) {
    const retryIf = step.retryIf;
    if (!retryIf || typeof retryIf !== "string" || retryIf.trim() === "") return true;
    try {
      const temp = new Scope(scope);
      temp.set("error", err);
      temp.set("$error", {
        message: err.message, code: err.code, name: err.name, meta: err.meta
      });
      return !!evaluate(ensureWrapped(retryIf), this.ctx(temp));
    } catch (e) {
      this.logger.warn(`[retry] retryIf lỗi: ${e.message}`);
      return true;
    }
  }

  async _runOnRetry(step, scope, err, attempt, delay) {
    const body = Array.isArray(step.onRetry) ? step.onRetry : [];
    if (body.length === 0) return;
    const local = new Scope(scope);
    local._internal = true;
    local.set("error", err);
    local.set("$error", {
      message: err.message, code: err.code, name: err.name, meta: err.meta
    });
    local.set("$attempt", attempt);
    local.set("$delay", delay);
    try {
      await this.runSteps(body, local);
    } catch (e) {
      if (isSignal(e)) throw e;
      this.logger.warn(`[retry/onRetry] lỗi: ${e.message}`);
    }
  }

  async _runRetryFixed(step, scope, ev) {
    const sub = step.fixed || {};
    const times = Math.max(0, Number(sub.times) || 3);
    const delay = Math.max(0, Number(sub.delay) || 500);
    const body = Array.isArray(step.do) ? step.do : [];

    let lastErr;
    for (let attempt = 0; attempt <= times; attempt++) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");
      try {
        return await this.runSteps(body, new Scope(scope));
      } catch (e) {
        if (isSignal(e)) throw e;
        lastErr = e;
        if (!this._shouldRetry(step, e, scope)) throw e;
        if (attempt === times) break;
        if (delay > 0) await sleep(delay);
        await this._runOnRetry(step, scope, e, attempt + 1, delay);
      }
    }
    throw lastErr;
  }

  async _runRetryExponential(step, scope, ev) {
    const sub = step.exponential || {};
    const times = Math.max(0, Number(sub.times) || 5);
    const baseDelay = Math.max(0, Number(sub.baseDelay) || 500);
    const backoff = Math.max(0.1, Number(sub.backoff) || 1.5);
    const maxDelay = Math.max(0, Number(sub.maxDelay) || 30000);
    const jitter = Math.min(1, Math.max(0, Number(sub.jitter) || 0));
    const body = Array.isArray(step.do) ? step.do : [];

    let lastErr;
    for (let attempt = 0; attempt <= times; attempt++) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");
      try {
        return await this.runSteps(body, new Scope(scope));
      } catch (e) {
        if (isSignal(e)) throw e;
        lastErr = e;
        if (!this._shouldRetry(step, e, scope)) throw e;
        if (attempt === times) break;
        const d = this._expDelay(baseDelay, backoff, attempt, maxDelay, jitter);
        if (d > 0) await sleep(d);
        await this._runOnRetry(step, scope, e, attempt + 1, d);
      }
    }
    throw lastErr;
  }

  async _runRetryCustom(step, scope, ev) {
    const sub = step.custom || {};
    const delays = Array.isArray(sub.delays) ? sub.delays : [];
    if (delays.length === 0) {
      throw new RpaError(ErrCode.USER, "retry/custom: delays rỗng");
    }
    const body = Array.isArray(step.do) ? step.do : [];
    const total = delays.length;

    let lastErr;
    for (let attempt = 0; attempt <= total; attempt++) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");
      try {
        return await this.runSteps(body, new Scope(scope));
      } catch (e) {
        if (isSignal(e)) throw e;
        lastErr = e;
        if (!this._shouldRetry(step, e, scope)) throw e;
        if (attempt === total) break;
        const d = Math.max(0, Number(delays[attempt]) || 0);
        if (d > 0) await sleep(d);
        await this._runOnRetry(step, scope, e, attempt + 1, d);
      }
    }
    throw lastErr;
  }

  async _runRetryUntil(step, scope, ev) {
    const sub = step.until || {};
    const cond = sub.cond || "true";
    const rawMax = Number(sub.maxAttempts) || 0;
    const rawTimeout = Number(sub.timeout) || 0;
    const maxAttempts = rawMax > 0 ? rawMax : (rawTimeout > 0 ? 0 : 10000);
    const interval = Math.max(0, Number(sub.interval) || 500);
    const timeout = rawTimeout;
    const body = Array.isArray(step.do) ? step.do : [];

    const startTs = Date.now();
    let attempt = 0;
    let lastErr;
    let lastResult;

    while (true) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");
      if (maxAttempts > 0 && attempt >= maxAttempts) {
        throw new RpaError(ErrCode.TIMEOUT,
          `retry/until vượt maxAttempts (${maxAttempts})`);
      }
      if (timeout > 0 && (Date.now() - startTs) > timeout) {
        throw new RpaError(ErrCode.TIMEOUT,
          `retry/until vượt timeout (${timeout}ms)`);
      }

      try {
        lastResult = await this.runSteps(body, new Scope(scope));
        lastErr = null;
      } catch (e) {
        if (isSignal(e)) throw e;
        lastErr = e;
        lastResult = undefined;
      }

      attempt++;

      let done = false;
      try {
        const temp = new Scope(scope);
        temp.set("result", lastResult);
        if (lastErr) {
          temp.set("error", lastErr);
          temp.set("$error", {
            message: lastErr.message, code: lastErr.code,
            name: lastErr.name, meta: lastErr.meta
          });
        }
        done = !!evaluate(ensureWrapped(cond), this.ctx(temp));
      } catch (e) {
        this.logger.warn(`[retry/until] cond lỗi: ${e.message}`);
        done = false;
      }

      if (done) {
        if (lastErr) throw lastErr;
        return lastResult;
      }

      if (lastErr && !this._shouldRetry(step, lastErr, scope)) throw lastErr;

      if (interval > 0) await sleep(interval);
      if (lastErr) {
        await this._runOnRetry(step, scope, lastErr, attempt, interval);
      }
    }
  }

  // ============================================================
  // WAIT MASTER (v3.13)
  // ============================================================
  async _runWaitStep(step, scope, ev) {
    const mode = step.mode;
    if (!mode) throw new RpaError(ErrCode.USER, "wait: thiếu field 'mode'");
    switch (mode) {
      case "element": return this._runWaitElement(step, scope, ev);
      case "nav":     return this._runWaitNav(step, scope, ev);
      case "net":     return this._runWaitNet(step, scope, ev);
      case "any":     return this._runWaitAny(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER,
          `wait: mode không hợp lệ "${mode}" (chỉ dùng: element, nav, net, any)`);
    }
  }

  async _runWaitElement(step, scope, ev) {
    const selector = step.selector != null ? ev(step.selector) : "";
    if (!selector) throw new RpaError(ErrCode.USER, "wait/mode=element: thiếu 'selector'");
    const opt = {
      ...step,
      index: Number(step.index) || 1,
      state: step.state || "visible",
      timeout: Number(step.timeout) > 0 ? Number(step.timeout) : 10000
    };
    return this.adapters.web.waitFor(selector, opt);
  }

  async _runWaitNav(step, scope, ev) {
    const opt = {
      ...step,
      waitUntil: step.waitUntil || "load",
      timeout: Number(step.timeout) > 0 ? Number(step.timeout) : 30000
    };
    return this.adapters.web.waitNav(opt);
  }

  async _runWaitNet(step, scope, ev) {
    const urlPattern = step.urlPattern != null ? ev(step.urlPattern) : "";
    if (!urlPattern) throw new RpaError(ErrCode.USER, "wait/mode=net: thiếu 'urlPattern'");
    const opt = {
      ...step,
      method: step.method || "any",
      statusCode: step.statusCode || "",
      timeout: Number(step.timeout) > 0 ? Number(step.timeout) : 30000
    };
    return this.adapters.web.waitNet(urlPattern, opt);
  }

  async _runWaitAny(step, scope, ev) {
    const selectorsRaw = Array.isArray(step.selectors) ? step.selectors : [];
    if (selectorsRaw.length === 0) {
      throw new RpaError(ErrCode.USER, "wait/mode=any: cần ít nhất 1 selector");
    }
    const selectors = selectorsRaw.map((s) => {
      if (typeof s === "string") {
        const sel = ev(s);
        return { selector: sel, label: sel, priority: 0 };
      }
      if (s && typeof s === "object") {
        const sel = s.selector != null ? ev(s.selector) : "";
        const label = s.label != null ? ev(s.label) : sel;
        return {
          selector: sel,
          label: label,
          priority: Number(s.priority) || 0
        };
      }
      return { selector: "", label: "", priority: 0 };
    }).filter(s => s.selector && String(s.selector).trim() !== "");

    if (selectors.length === 0) {
      throw new RpaError(ErrCode.USER, "wait/mode=any: không có selector hợp lệ sau evaluate");
    }

    const args = {
      selectors,
      timeout: Number(step.timeout) >= 0 ? Number(step.timeout) : 5000,
      interval: Number(step.interval) >= 50 ? Number(step.interval) : 150,
      requireVisible: step.requireVisible !== false,
      strategy: step.strategy === "priority" ? "priority" : "first"
    };

    let result;
    try {
      result = await this.adapters.web.waitAny(args, step);
    } catch (e) {
      this.logger.warn(`[wait/any] adapter error: ${e.message}`);
      result = { selector: null, label: null };
    }

    let matchedSelector = null;
    let matchedLabel = null;

    if (result && typeof result === "object") {
      matchedSelector = (result.selector !== undefined) ? result.selector : null;
      matchedLabel = (result.label !== undefined) ? result.label : null;
    } else if (typeof result === "string") {
      matchedSelector = result;
      const found = selectors.find(s => s.selector === result);
      matchedLabel = found ? found.label : result;
    }

    if (matchedSelector == null && step.defaultValue !== undefined && step.defaultValue !== null) {
      matchedSelector = step.defaultValue;
    }

    if (step.as) scope.setClimbing(step.as, matchedSelector);
    if (step.asLabel) scope.setClimbing(step.asLabel, matchedLabel);

    this.logger.debug(
      `[wait/any] ${selectors.length} selector · ${args.timeout}ms · ` +
      `matched=${matchedSelector ? JSON.stringify(matchedSelector) : "null"}`
    );
    return matchedSelector;
  }

  // ============================================================
  // IF STEP
  // ============================================================
  async _runIfStep(step, scope, ev) {
    const branches = Array.isArray(step.branches) ? step.branches : null;

    if (branches && branches.length > 0) {
      for (let i = 0; i < branches.length; i++) {
        const br = branches[i];
        if (!br || typeof br !== "object") continue;
        const cond = (typeof br.cond === "string" && br.cond.trim() !== "") ? br.cond : "true";
        let ok = false;
        try { ok = !!ev(cond); }
        catch (e) {
          this.logger.warn(`[if] branch #${i} cond lỗi: ${e.message}`);
          ok = false;
        }
        if (ok) return this.runSteps(br.do || [], new Scope(scope));
      }
      if (Array.isArray(step.default)) {
        return this.runSteps(step.default, new Scope(scope));
      }
      return;
    }

    const cond = typeof step.cond === "string" ? step.cond : "true";
    let ok = false;
    try { ok = !!ev(cond); }
    catch (e) {
      this.logger.warn(`[if] cond lỗi: ${e.message}`);
      ok = false;
    }
    if (ok) return this.runSteps(step.then || [], new Scope(scope));
    if (Array.isArray(step.else)) return this.runSteps(step.else, new Scope(scope));
    return;
  }

  // ============================================================
  // EXTRACT STEP
  // ============================================================
  async _runExtractStep(step, scope, ev) {
    if (Array.isArray(step.extractBindings) && step.extractBindings.length > 0) {
      return this._runExtractBindings(step, scope, ev);
    }
    return this._runExtractLegacy(step, scope, ev);
  }

  async _runExtractBindings(step, scope, ev) {
    const bindings = step.extractBindings || [];
    const results = {};
    const errors = [];
    const startTime = Date.now();

    for (let i = 0; i < bindings.length; i++) {
      const bind = bindings[i];
      if (!bind || bind.enabled === false) continue;

      const bindName = bind.name || bind.as || `binding[${i}]`;
      if (!bind.as) {
        this.logger.warn(`[extract] binding "${bindName}" thiếu "as" — bỏ qua`);
        errors.push({ name: bindName, error: "Thiếu biến nhận" });
        continue;
      }

      try {
        const selector = bind.selector ? ev(bind.selector) : "";
        const args = {
          mode: bind.mode || "text",
          index: bind.index,
          indexMode: bind.indexMode,
          attr: bind.attr,
          htmlType: bind.htmlType,
          cssProp: bind.cssProp,
          listObjectMode: bind.listObjectMode,
          listFields: bind.listFields,
          tableOptions: bind.tableOptions,
          formOptions: bind.formOptions,
          metaFields: bind.metaFields,
          multi: bind.mode === "list",
          trim: bind.trim !== false,
          regex: bind.regex,
          defaultValue: bind.defaultValue
        };

        let value = await this.adapters.web.extract(selector, args);
        const transforms = Array.isArray(bind.transforms) ? bind.transforms : [];
        if (transforms.length > 0) {
          value = applyTransforms(value, transforms, { logger: this.logger });
        }
        if (value == null) {
          if (bind.defaultValue !== undefined && bind.defaultValue !== null) {
            value = bind.defaultValue;
          }
        }
        if (bind.required === true) {
          const empty = value == null
            || value === ""
            || (Array.isArray(value) && value.length === 0);
          if (empty) {
            throw new RpaError(ErrCode.DATA,
              `Binding "${bindName}" required nhưng null/rỗng`);
          }
        }
        scope.setClimbing(bind.as, value);
        results[bind.as] = value;
        this.logger.debug(
          `[extract] "${bindName}" (mode=${args.mode}) → {{ ${bind.as} }} = ${this._previewValue(value)}`
        );
      } catch (e) {
        errors.push({ name: bindName, error: e.message });
        if (bind.required === true) {
          this.logger.error(`[extract] binding "${bindName}" required lỗi: ${e.message}`);
          throw e;
        }
        this.logger.warn(`[extract] binding "${bindName}" lỗi: ${e.message}`);
        const fallback = bind.defaultValue !== undefined ? bind.defaultValue : null;
        scope.setClimbing(bind.as, fallback);
        results[bind.as] = fallback;
      }
    }

    const elapsed = Date.now() - startTime;
    const enabled = bindings.filter(b => b && b.enabled !== false).length;
    this.logger.info(`[extract] ${enabled} binding · ${errors.length} lỗi · ${elapsed}ms`);
    return results;
  }

  async _runExtractLegacy(step, scope, ev) {
    const selector = step.selector ? ev(step.selector) : "";
    const value = await this.adapters.web.extract(selector, step);
    if (step.as) scope.setClimbing(step.as, value);
    return value;
  }

  _previewValue(v) {
    if (v == null) return "null";
    if (typeof v === "string") {
      return v.length > 80 ? `"${v.slice(0, 80)}…"` : `"${v}"`;
    }
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    if (Array.isArray(v)) return `[${v.length} phần tử]`;
    if (typeof v === "object") {
      const keys = Object.keys(v);
      return `{${keys.length} keys: ${keys.slice(0, 5).join(", ")}${keys.length > 5 ? "…" : ""}}`;
    }
    return String(v);
  }

  // ============================================================
  // ⭐ v3.16.0 — SLEEP (3 mode)
  // ============================================================
  _isSleepNestedStep(step) {
    const f = step.fixed; const r = step.random; const u = step.until;
    return (f && typeof f === "object" && !Array.isArray(f) && "ms" in f)
        || (r && typeof r === "object" && !Array.isArray(r) && "min" in r)
        || (u && typeof u === "object" && !Array.isArray(u) && "cond" in u);
  }

  _wrapFlatSleep(step) {
    const out = { ...step, mode: "fixed" };
    out.fixed = { ms: Number(step.ms) || 1000 };
    out.random = { min: 500, max: 2000 };
    out.until = { cond: "{{ true }}", maxMs: 30000, interval: 500 };
    delete out.ms;
    return out;
  }

  async _runSleepStep(step, scope, ev) {
    if (!this._isSleepNestedStep(step)) {
      step = this._wrapFlatSleep(step);
    }
    const mode = step.mode || "fixed";
    switch (mode) {
      case "fixed":  return this._runSleepFixed(step, scope, ev);
      case "random": return this._runSleepRandom(step, scope, ev);
      case "until":  return this._runSleepUntil(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `sleep: mode không hợp lệ "${mode}"`);
    }
  }

  async _runSleepFixed(step, scope, ev) {
    const sub = step.fixed || {};
    const ms = Math.max(0, Number(ev(sub.ms)) || 0);
    if (ms > 0) await sleep(ms);
    return ms;
  }

  async _runSleepRandom(step, scope, ev) {
    const sub = step.random || {};
    const min = Math.max(0, Number(ev(sub.min)) || 0);
    const max = Math.max(min, Number(ev(sub.max)) || 0);
    const span = max - min;
    const ms = span > 0
      ? Math.floor(min + Math.random() * (span + 1))
      : min;
    if (ms > 0) await sleep(ms);
    return ms;
  }

  async _runSleepUntil(step, scope, ev) {
    const sub = step.until || {};
    const cond = sub.cond || "{{ true }}";
    const maxMs = Math.max(1, Number(ev(sub.maxMs)) || 30000);
    const interval = Math.max(10, Number(ev(sub.interval)) || 500);
    const start = Date.now();
    const condExpr = ensureWrapped(cond);

    while (true) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");

      let ok = false;
      try { ok = !!evaluate(condExpr, this.ctx(scope)); }
      catch (e) { this.logger.warn(`[sleep/until] cond lỗi: ${e.message}`); }

      if (ok) return { stopped: "cond", elapsed: Date.now() - start };

      const elapsed = Date.now() - start;
      if (elapsed >= maxMs) {
        throw new RpaError(ErrCode.TIMEOUT, `sleep/until timeout sau ${maxMs}ms`);
      }
      await sleep(Math.min(interval, maxMs - elapsed));
    }
  }

  // ============================================================
  // ⭐ v3.16.0 — LOG (3 mode)
  // ============================================================
  _isLogNestedStep(step) {
    const m = step.message; const s = step.structured; const t = step.table;
    return (m && typeof m === "object" && !Array.isArray(m) && "message" in m)
        || (s && typeof s === "object" && !Array.isArray(s) && "data" in s)
        || (t && typeof t === "object" && !Array.isArray(t) && Array.isArray(t.data));
  }

  _wrapFlatLog(step) {
    const out = { ...step, mode: "message" };
    out.message = {
      level: String(step.level || "info"),
      message: String(step.message || "")
    };
    out.structured = { level: "info", label: "", data: {} };
    out.table = { level: "info", label: "", data: [] };
    delete out.level;
    // NOTE (v3.20.2 fix): giữ `out.message` (sub-object vừa convert).
    return out;
  }

  async _runLogStep(step, scope, ev) {
    if (!this._isLogNestedStep(step)) {
      step = this._wrapFlatLog(step);
    }
    const mode = step.mode || "message";
    switch (mode) {
      case "message":    return this._runLogMessage(step, scope, ev);
      case "structured": return this._runLogStructured(step, scope, ev);
      case "table":      return this._runLogTable(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `log: mode không hợp lệ "${mode}"`);
    }
  }

  async _runLogMessage(step, scope, ev) {
    const sub = step.message || {};
    const level = String(sub.level || "info");
    const lvl = VALID_LOG_LEVELS.has(level) ? level : "info";
    const msg = ev(sub.message ?? "");
    const text = (msg == null) ? "" : String(msg);
    this.logger[lvl](text);
    return text;
  }

  async _runLogStructured(step, scope, ev) {
    const sub = step.structured || {};
    const level = String(sub.level || "info");
    const lvl = VALID_LOG_LEVELS.has(level) ? level : "info";
    const label = sub.label != null ? String(ev(sub.label)) : "";
    const data = sub.data != null ? ev(sub.data) : {};

    if (typeof this.logger.logStructured === "function") {
      this.logger.logStructured(lvl, label, data);
    } else {
      const jsonStr = (() => {
        try { return JSON.stringify(data, null, 2); } catch { return String(data); }
      })();
      const text = label ? `[${label}]\n${jsonStr}` : jsonStr;
      this.logger[lvl](text);
    }
    return data;
  }

  async _runLogTable(step, scope, ev) {
    const sub = step.table || {};
    const level = String(sub.level || "info");
    const lvl = VALID_LOG_LEVELS.has(level) ? level : "info";
    const label = sub.label != null ? String(ev(sub.label)) : "";
    const data = sub.data != null ? ev(sub.data) : [];

    if (typeof this.logger.logTable === "function") {
      this.logger.logTable(lvl, label, data);
    } else {
      const arr = Array.isArray(data) ? data : [];
      const text = label
        ? `[${label}] ${arr.length} row(s): ${JSON.stringify(arr).slice(0, 200)}`
        : `${arr.length} row(s): ${JSON.stringify(arr).slice(0, 200)}`;
      this.logger[lvl](text);
    }
    return data;
  }

  // ============================================================
  // ⭐ v3.17.0 — DIALOG MASTER (5 mode)
  // ============================================================
  _isDialogNestedStep(step) {
    const MODES = ["notify", "alert", "confirm", "prompt", "custom"];
    for (const m of MODES) {
      const sub = step[m];
      if (sub && typeof sub === "object" && !Array.isArray(sub)) return true;
    }
    return false;
  }

  _wrapFlatDialog(step) {
    const validModes = Array.from(VALID_DIALOG_MODES);
    const mode = validModes.includes(step.mode) ? step.mode : "alert";
    const out = { ...step, mode };

    out.surface = step.surface || "page";
    out.timeout = Number.isFinite(Number(step.timeout)) ? Number(step.timeout) : 60000;
    out.as = step.as || "dialogResult";
    out.asAction = step.asAction || "dialogAction";
    out.defaultValue = step.defaultValue !== undefined ? step.defaultValue : null;

    const common = {
      title: String(step.title || ""),
      message: String(step.message || ""),
      icon: String(step.icon || "")
    };

    out.notify = {
      ...DIALOG_MODE_DEFAULTS.notify,
      ...common,
      kind: DIALOG_NOTIFY_KINDS_VALID.has(step.kind) ? step.kind : "info",
      duration: Number.isFinite(Number(step.duration)) ? Number(step.duration) : 5000,
      actions: Array.isArray(step.actions) ? step.actions : []
    };

    out.alert = {
      ...DIALOG_MODE_DEFAULTS.alert,
      ...common,
      okLabel: String(step.okLabel || "OK")
    };

    out.confirm = {
      ...DIALOG_MODE_DEFAULTS.confirm,
      ...common,
      okLabel: String(step.okLabel || "Đồng ý"),
      cancelLabel: String(step.cancelLabel || "Hủy"),
      okKind: step.okKind === "danger" ? "danger" : "ok",
      cancelKind: "cancel"
    };

    out.prompt = {
      ...DIALOG_MODE_DEFAULTS.prompt,
      ...common,
      placeholder: String(step.placeholder || ""),
      initialValue: String(step.initialValue || ""),
      password: step.password === true,
      okLabel: String(step.okLabel || "Đồng ý"),
      cancelLabel: String(step.cancelLabel || "Hủy")
    };

    out.custom = JSON.parse(JSON.stringify(DIALOG_MODE_DEFAULTS.custom));
    out.custom.title = common.title;
    out.custom.message = common.message;
    out.custom.icon = common.icon;

    delete out.title;
    delete out.message;
    delete out.icon;
    delete out.kind;
    delete out.duration;
    delete out.actions;
    delete out.okLabel;
    delete out.cancelLabel;
    delete out.okKind;
    delete out.placeholder;
    delete out.initialValue;
    delete out.password;

    return out;
  }

  _evalDialogDeep(obj, ev) {
    if (obj == null) return obj;
    if (typeof obj === "string") return ev(obj);
    if (Array.isArray(obj)) return obj.map(item => this._evalDialogDeep(item, ev));
    if (typeof obj === "object") {
      const out = {};
      for (const [k, v] of Object.entries(obj)) {
        out[k] = this._evalDialogDeep(v, ev);
      }
      return out;
    }
    return obj;
  }

  _buildDialogOpt(step, ev) {
    const mode = step.mode || "alert";

    const opt = {
      mode,
      surface: step.surface || "page",
      timeout: Number.isFinite(Number(step.timeout)) ? Number(step.timeout) : 60000,
      defaultValue: step.defaultValue !== undefined ? step.defaultValue : null
    };

    const sub = step[mode];
    if (sub && typeof sub === "object" && !Array.isArray(sub)) {
      opt[mode] = this._evalDialogDeep(sub, ev);
    } else {
      opt[mode] = {};
    }

    // Chuẩn hoá kind nút dialog custom: giữ giá trị hợp lệ, còn lại (nếu có)
    // → "ok"; nút không có kind vẫn neutral.
    if (mode === "custom" && opt.custom && Array.isArray(opt.custom.buttons)) {
      for (const bt of opt.custom.buttons) {
        if (bt && bt.kind != null && !DIALOG_BUTTON_KINDS_VALID.has(bt.kind)) {
          bt.kind = "ok";
        }
      }
    }

    return opt;
  }

  _applyDialogResult(step, scope, result, mode) {
    const asName = step.as || "dialogResult";
    const asActionName = step.asAction || "dialogAction";

    scope.setClimbing(asName, result);

    if (mode === "custom" && result && typeof result === "object") {
      const buttonId = result.button != null ? result.button : null;
      scope.setClimbing(asActionName, buttonId);
    } else if (mode === "custom") {
      scope.setClimbing(asActionName, null);
    }
  }

  async _runDialogStep(step, scope, ev) {
    if (!this._isDialogNestedStep(step)) {
      step = this._wrapFlatDialog(step);
    }
    const mode = step.mode || "alert";
    switch (mode) {
      case "notify":  return this._runDialogNotify(step, scope, ev);
      case "alert":   return this._runDialogAlert(step, scope, ev);
      case "confirm": return this._runDialogConfirm(step, scope, ev);
      case "prompt":  return this._runDialogPrompt(step, scope, ev);
      case "custom":  return this._runDialogCustom(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER,
          `dialog: mode không hợp lệ "${mode}" (chỉ dùng: notify, alert, confirm, prompt, custom)`);
    }
  }

  async _runDialogNotify(step, scope, ev) {
    const opt = this._buildDialogOpt(step, ev);
    const result = await this.adapters.web.dialog(opt);
    this._applyDialogResult(step, scope, result, "notify");
    return result;
  }

  async _runDialogAlert(step, scope, ev) {
    const opt = this._buildDialogOpt(step, ev);
    const result = await this.adapters.web.dialog(opt);
    this._applyDialogResult(step, scope, result, "alert");
    return result;
  }

  async _runDialogConfirm(step, scope, ev) {
    const opt = this._buildDialogOpt(step, ev);
    const result = await this.adapters.web.dialog(opt);
    this._applyDialogResult(step, scope, result, "confirm");
    return result;
  }

  async _runDialogPrompt(step, scope, ev) {
    const opt = this._buildDialogOpt(step, ev);
    const result = await this.adapters.web.dialog(opt);
    this._applyDialogResult(step, scope, result, "prompt");
    return result;
  }

  async _runDialogCustom(step, scope, ev) {
    const opt = this._buildDialogOpt(step, ev);
    const result = await this.adapters.web.dialog(opt);
    this._applyDialogResult(step, scope, result, "custom");
    return result;
  }

  // ============================================================
  // TABLE STEP
  // ============================================================
  _runTableStep(step, scope, ev) {
    const advanced = step.advanced || {};
    const startTime = Date.now();
    const strictWrite = !!advanced.strictWrite;

    const wbRaw = step.workbook || makeEmptyWorkbook();
    const wb = normalizeWorkbook(JSON.parse(JSON.stringify(wbRaw)));

    let snapshot = null;
    if (advanced.snapshotAtStart) {
      snapshot = JSON.parse(JSON.stringify(wb));
      this.logger.debug(`[table] Snapshot workbook (${wb.sheets.length} sheets)`);
    }

    const writeBindings = Array.isArray(step.writeBindings) ? step.writeBindings : [];
    const readBindings = Array.isArray(step.readBindings) ? step.readBindings : [];
    const writeErrors = [];

    const handleWriteError = (bind, phase, e) => {
      if (strictWrite) {
        throw new RpaError(ErrCode.DATA,
          `Write binding "${bind.name}" (${phase}) lỗi: ${e.message}`);
      }
      writeErrors.push({ name: bind.name, when: phase, message: e.message });
    };

    for (const bind of writeBindings) {
      if (!bind.enabled) continue;
      if (bind.when !== "before") continue;
      try { this._applyWriteBinding(bind, wb, scope, advanced); }
      catch (e) { handleWriteError(bind, "before", e); }
    }

    let scopeValue = buildScopeValue(wb);
    if (step.as) scope.setClimbing(step.as, scopeValue);

    for (const rb of readBindings) {
      if (!rb.enabled) continue;
      try {
        const value = this._applyReadBinding(rb, scopeValue, scope, wb);
        scope.setClimbing(rb.as, value);
        if (advanced.logReads) {
          const preview = Array.isArray(value)
            ? `${value.length} phần tử`
            : typeof value === "object" && value !== null ? "object"
            : JSON.stringify(value);
          this.logger.debug(`[table] read "${rb.name}" → {{ ${rb.as} }} = ${preview}`);
        }
      } catch (e) {
        this.logger.warn(`[table] read "${rb.name}" lỗi: ${e.message}`);
      }
    }

    for (const bind of writeBindings) {
      if (!bind.enabled) continue;
      if (bind.when !== "after" && bind.when !== "on-success") continue;
      try { this._applyWriteBinding(bind, wb, scope, advanced); }
      catch (e) { handleWriteError(bind, bind.when, e); }
    }

    scopeValue = buildScopeValue(wb);
    if (step.as) scope.setClimbing(step.as, scopeValue);

    if (writeErrors.length > 0 && !strictWrite) {
      const summary = writeErrors.map(x => `"${x.name}" (${x.when}): ${x.message}`).join(" | ");
      this.logger.warn(`[table] ${writeErrors.length} write binding lỗi (đã skip): ${summary}`);
    }

    const hasWrite = writeBindings.some(b => b.enabled && !b.dryRun && !advanced.dryRunAll);
    if (hasWrite) {
      const newWb = JSON.parse(JSON.stringify(wb));
      const successWrites = writeBindings.filter(b =>
        b.enabled && !b.dryRun && !advanced.dryRunAll
      ).length;

      const scenarioId = scope.get("$scenario") || null;
      // ⭐ v3.18.0 — dùng WeakMap thay vì step.__stepIndex
      const meta = _getStepMeta(step);
      const blockId = step.__blockId || null;
      const cellCount = newWb.sheets.reduce((n, s) => n + Object.keys(s.cells || {}).length, 0);

      this.logger.info(
        `[DEBUG:TABLE] VM emit workbook-changed — ` +
        `flowId=${this.flowId}, scenarioId=${scenarioId}, blockId=${blockId}, ` +
        `sheets=${newWb.sheets.length}, cells=${cellCount}, ` +
        `writes=${successWrites}, writeErrors=${writeErrors.length}`
      );

      if (!scenarioId) {
        this.logger.warn(`[DEBUG:TABLE] VM emit — scenarioId NULL.`);
      }
      if (!blockId) {
        this.logger.warn(`[DEBUG:TABLE] VM emit — blockId NULL.`);
      }

      this.onEvent({
        type: "table.workbook-changed",
        flowId: this.flowId,
        scenarioId, blockId,
        stepIndex: meta ? meta.index : undefined,
        workbook: newWb,
        sheetCount: newWb.sheets.length,
        writes: successWrites,
        writeErrors: writeErrors.length,
        ts: Date.now()
      });
    }

    const elapsed = Date.now() - startTime;
    const totalCells = wb.sheets.reduce((n, s) => n + Object.keys(s.cells || {}).length, 0);
    this.logger.info(
      `[table] ${wb.sheets.length} sheet · ${totalCells} ô · ` +
      `${readBindings.filter(r => r.enabled).length}R/` +
      `${writeBindings.filter(w => w.enabled).length}W · ${elapsed}ms`
    );

    return scopeValue;
  }

  _applyReadBinding(rb, scopeValue, scope, wb) {
    let data;
    switch (rb.mode) {
      case "cell": {
        if (!rb.addr) throw new Error("Thiếu addr");
        const addrs = splitAddrs(rb.addr);
        if (addrs.length === 0) throw new Error("Không có addr hợp lệ");
        if (addrs.length === 1) {
          data = lookupCell(scopeValue, `${rb.sheet}!${addrs[0]}`);
        } else {
          data = addrs.map(a => {
            try { return lookupCell(scopeValue, `${rb.sheet}!${a}`); }
            catch { return null; }
          });
        }
        break;
      }
      case "row":   data = lookupRow(scopeValue, `${rb.sheet}!${rb.addr}`); break;
      case "col":   data = lookupCol(scopeValue, `${rb.sheet}!${rb.addr}`); break;
      case "range": data = lookupRange(scopeValue, `${rb.sheet}!${rb.range}`); break;
      case "dataRows": data = lookupDataRows(scopeValue, rb.sheet); break;
      case "all": {
        const sheet = lookupSheet(scopeValue, rb.sheet);
        if (!sheet) { data = []; break; }
        const maxRow = Math.max(1, sheet.rows || 100);
        const maxCol = Math.max(1, sheet.cols || 26);
        const lastCol = numToCol(maxCol - 1);
        try {
          data = lookupRange(scopeValue, `${rb.sheet}!A1:${lastCol}${maxRow}`);
        } catch (e) { data = []; }
        break;
      }
      default: throw new Error("Mode không hỗ trợ: " + rb.mode);
    }

    if (rb.filter && Array.isArray(data) && data.length) {
      const filterExpr = ensureWrapped(rb.filter.trim());
      if (filterExpr) {
        const beforeCount = data.length;
        data = data.filter(row => {
          try {
            const ctx = makeRowCtx(this, scope, row, wb);
            return !!evaluate(filterExpr, ctx);
          } catch (e) {
            this.logger.warn(`[table] filter error: ${e.message}`);
            return true;
          }
        });
        if (beforeCount !== data.length) {
          this.logger.debug(`[table] filter: ${beforeCount} → ${data.length}`);
        }
      }
    }

    if (rb.sortBy && Array.isArray(data) && data.length) {
      data = [...data].sort((a, b) => {
        const av = getSortKey(a, rb.sortBy);
        const bv = getSortKey(b, rb.sortBy);
        const cmp = compareValues(av, bv);
        return rb.sortDir === "desc" ? -cmp : cmp;
      });
    }

    if (rb.limit > 0 && Array.isArray(data)) data = data.slice(0, rb.limit);

    if (Array.isArray(rb.columns) && rb.columns.length && Array.isArray(data) && data.length) {
      const isObjectRows = data[0] && typeof data[0] === "object" && !Array.isArray(data[0]);
      if (isObjectRows) {
        data = data.map(row => {
          const picked = {};
          for (const col of rb.columns) picked[col] = row[col];
          return picked;
        });
      }
    }

    if (data == null || (Array.isArray(data) && data.length === 0)) {
      if (rb.defaultValue !== null && rb.defaultValue !== undefined) return rb.defaultValue;
    }
    return data;
  }

  _applyWriteBinding(bind, wb, scope, advanced) {
    const sheet = findSheet(wb, bind.sheet);
    if (!sheet) throw new Error(`Không tìm thấy sheet "${bind.sheet}"`);

    let data;
    try {
      data = evaluate(bind.data, this.ctx(scope));
      if (typeof data === "string") {
        const trimmed = data.trim();
        if ((trimmed.startsWith("[") && trimmed.endsWith("]")) ||
            (trimmed.startsWith("{") && trimmed.endsWith("}"))) {
          try {
            const parsed = JSON.parse(trimmed);
            data = parsed;
          } catch { data = coerceForCell(data); }
        } else {
          data = coerceForCell(data);
        }
      }
    } catch (e) {
      throw new Error(`eval data lỗi: ${e.message}`, { cause: e });
    }

    const isDryRun = bind.dryRun || advanced.dryRunAll;
    if (isDryRun) {
      const preview = typeof data === "object"
        ? JSON.stringify(data).slice(0, 120)
        : String(data).slice(0, 120);
      this.logger.info(`[table] DRY ${bind.name} → ${bind.sheet} (${bind.mode}): ${preview}`);
      return;
    }

    switch (bind.mode) {
      case "setCell": {
        const norm = normalizeWritePayload(data);

        if (norm.kind === "object") {
          const entries = Object.entries(norm.value);
          if (!entries.length) throw new Error("Object rỗng — không có ô nào để ghi");
          let written = 0;
          const errors = [];
          let maxRow = sheet.rows - 1, maxCol = sheet.cols - 1;
          for (const [addr, val] of entries) {
            try {
              const p = parseAddr(addr);
              if (!p) { errors.push(`${addr} (addr sai)`); continue; }
              setCellAt(sheet.cells, p.row, p.col, coerceForCell(val));
              if (p.row > maxRow) maxRow = p.row;
              if (p.col > maxCol) maxCol = p.col;
              written++;
            } catch (e) { errors.push(`${addr} (${e.message})`); }
          }
          if (maxRow >= sheet.rows) sheet.rows = maxRow + 1;
          if (maxCol >= sheet.cols) sheet.cols = maxCol + 1;
          if (errors.length) {
            this.logger.warn(`[table] write "${bind.name}": ghi ${written}/${entries.length} ô — lỗi: ${errors.slice(0, 3).join(", ")}`);
          }
          return;
        }

        if (norm.kind === "cellExpr") {
          const p = parseAddr(norm.addr);
          if (!p) throw new Error(`addr không hợp lệ trong data: ${norm.addr}`);
          setCellAt(sheet.cells, p.row, p.col, coerceForCell(norm.value));
          return;
        }

        if (norm.kind === "rangeExpr") {
          let grid = norm.value;
          if (typeof grid === "string") {
            try { grid = JSON.parse(grid); } catch { /* ignore */ }
          }
          if (!Array.isArray(grid) || !Array.isArray(grid[0])) {
            throw new Error(`range expr value không phải array 2D: ${norm.range}`);
          }
          const p = parseRange(norm.range);
          let maxRow = p.r1;
          grid.forEach((row, ri) => {
            row.forEach((v, ci) => setCellAt(sheet.cells, p.r1 + ri, p.c1 + ci, coerceForCell(v)));
            if (p.r1 + ri > maxRow) maxRow = p.r1 + ri;
          });
          if (maxRow >= sheet.rows) sheet.rows = maxRow + 1;
          return;
        }

        if (!bind.addr) {
          throw new Error(
            'Thiếu addr. Điền "Địa chỉ ô" hoặc dùng data dạng:\n' +
            '  · "A1 = 100"\n' +
            '  · {"A1": 100, "B1": 200}'
          );
        }
        const p = parseAddr(bind.addr);
        setCellAt(sheet.cells, p.row, p.col, coerceForCell(norm.value));
        break;
      }

      case "appendRow": {
        const arr = Array.isArray(data) ? data : [data];
        const nextRow = findNextRow(sheet);
        arr.forEach((v, i) => setCellAt(sheet.cells, nextRow, i, coerceForCell(v)));
        if (nextRow >= sheet.rows) sheet.rows = nextRow + 1;
        break;
      }

      case "writeRange": {
        let grid = data;
        if (typeof grid === "string") {
          try { grid = JSON.parse(grid.trim()); } catch { /* ignore */ }
        }
        const norm = normalizeWritePayload(grid);
        if (norm.kind === "rangeExpr") {
          if (typeof norm.value === "string") {
            try { norm.value = JSON.parse(norm.value); } catch {}
          }
          grid = norm.value;
          if (!bind.range) bind.range = norm.range;
        }
        if (!Array.isArray(grid) || !grid.length || !Array.isArray(grid[0])) {
          throw new Error('data phải là array 2D');
        }
        if (!bind.range) throw new Error("Thiếu range");
        const p = parseRange(bind.range);
        let maxRow = p.r1;
        grid.forEach((row, ri) => {
          row.forEach((v, ci) => setCellAt(sheet.cells, p.r1 + ri, p.c1 + ci, coerceForCell(v)));
          if (p.r1 + ri > maxRow) maxRow = p.r1 + ri;
        });
        if (maxRow >= sheet.rows) sheet.rows = maxRow + 1;
        break;
      }

      default:
        throw new Error("Mode không hỗ trợ: " + bind.mode);
    }
  }
}

// ============================================================
// HELPERS
// ============================================================
function makeEmptyWorkbook() {
  return {
    activeSheet: "Sheet1",
    sheets: [{ name: "Sheet1", rows: 20, cols: 5, hasHeader: false, cells: {} }],
    namedRanges: {}
  };
}

function findNextRow(sheet) {
  let maxRow = -1;
  for (const addr of Object.keys(sheet.cells || {})) {
    try {
      const p = parseAddr(addr);
      if (p.row > maxRow) maxRow = p.row;
    } catch {}
  }
  return maxRow + 1;
}