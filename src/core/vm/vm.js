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
// ⭐ v3.103.0 — god-file split (TECH_DEBT §1): control/exception
//   → vm.control.js (VMControl), table → vm.table.js (VMTable),
//   helper module-level → vm.helpers.js. Chuỗi kế thừa:
//   VMWeb ← VMControl ← VMTable ← VM.
// ============================================================

import { evaluate } from "../expression/evaluator.js";
import { withRetry } from "../exception/retry.js";
import {
  RpaError, ErrCode,
  BreakSignal, ContinueSignal, ReturnSignal, isSignal
} from "../exception/errors.js";
import { Scope } from "./scope.js";
import { applyTransforms } from "./transforms.js";
import { VMTable } from "./vm.table.js";
import { redact } from "../../shared/sensitive.js";
import { sleep, looksWrapped, _setStepMeta } from "./vm.helpers.js";


// ============================================================
// VM CLASS
// ============================================================
export class VM extends VMTable {
  constructor({ adapters, logger, storage, onEvent }) {
    super();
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
          type: "step.end", index: i, step, result: redact(last),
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

      // ==================== ⭐ v3.112.0 — SCRIPT ====================
      case "script":     return this._runScriptStep(step, scope, ev);
    }

    throw new RpaError(ErrCode.USER, "Instruction không hỗ trợ: " + t);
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
}
