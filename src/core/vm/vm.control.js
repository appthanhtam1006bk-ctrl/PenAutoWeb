// ============================================================
// PenAutoWeb — VM Control/Exception (⭐ v3.103.0 tách từ vm.js)
//   9 master Control + Exception: forEach · while · break ·
//   continue · call · return · throw · try · retry · if.
//   Lớp trung gian: VMWeb (web actions) ← VMControl ← VMTable ← VM.
//   Behavior-preserving: thân method copy nguyên từ vm.js,
//   chỉ đổi vị trí + import; helper dùng chung đặt ở vm.helpers.js.
// ============================================================

import { evaluate } from "../expression/evaluator.js";
import {
  RpaError, ErrCode,
  BreakSignal, ContinueSignal, ReturnSignal, isSignal
} from "../exception/errors.js";
import { Scope } from "./scope.js";
import { VMWeb } from "./vm.web.js";
import {
  sleep, ensureWrapped, looksWrapped,
  THROW_PRESET_CODES, THROW_PRESET_MESSAGES
} from "./vm.helpers.js";

export class VMControl extends VMWeb {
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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
  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
  async _runBreakStep(step, scope, ev) {
    if (!this._isBreakNestedStep(step)) {
      throw new BreakSignal();
    }
    const mode = step.mode || "simple";
    if (mode === "conditional") {
      const cond = step.conditional?.cond || "false";
      let ok;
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
  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
  async _runContinueStep(step, scope, ev) {
    if (!this._isContinueNestedStep(step)) {
      throw new ContinueSignal();
    }
    const mode = step.mode || "simple";
    if (mode === "conditional") {
      const cond = step.conditional?.cond || "false";
      let ok;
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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
  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
  _buildReturnObject(sub, ev) {
    const fields = Array.isArray(sub.fields) ? sub.fields : [];
    const out = {};
    for (const f of fields) {
      if (!f || !f.key) continue;
      out[f.key] = this._resolveSetValue(f, ev);
    }
    return out;
  }

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
  _runReturnConditional(step, scope, ev) {
    const sub = step.conditional || {};
    const cond = sub.cond || "true";
    let ok;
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
  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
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

      let done;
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
  // IF STEP
  // ============================================================
  /** @this {any} — chạy trên instance VM; ctx/runSteps/run thuộc lớp dưới */
  async _runIfStep(step, scope, ev) {
    const branches = Array.isArray(step.branches) ? step.branches : null;

    if (branches && branches.length > 0) {
      for (let i = 0; i < branches.length; i++) {
        const br = branches[i];
        if (!br || typeof br !== "object") continue;
        const cond = (typeof br.cond === "string" && br.cond.trim() !== "") ? br.cond : "true";
        let ok;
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
    let ok;
    try { ok = !!ev(cond); }
    catch (e) {
      this.logger.warn(`[if] cond lỗi: ${e.message}`);
      ok = false;
    }
    if (ok) return this.runSteps(step.then || [], new Scope(scope));
    if (Array.isArray(step.else)) return this.runSteps(step.else, new Scope(scope));
    return;
  }
}
