// ============================================================
// PenAutoWeb — schema validators CONTROL + EXCEPTION (forEach/while/break/
//   continue/call/return/throw/try/retry). ⭐ v3.44.0 — tách khỏi schema.js.
// ============================================================

import {
  VALID_FOREACH_MODES,
  VALID_WHILE_MODES,
  VALID_BREAK_MODES,
  VALID_CONTINUE_MODES,
  VALID_CALL_MODES,
  VALID_RETURN_MODES,
  VALID_THROW_MODES,
  VALID_TRY_MODES,
  VALID_RETRY_MODES,
  VALID_RETURN_VALUE_TYPES,
  VALID_THROW_PRESETS,
  VALID_THROW_CODES,
  IDENTIFIER_RE,
} from "./schema.constants.js";

// ============================================================
// PRIVATE — VALIDATE CONTROL + EXCEPTION (v3.15.0)
// ============================================================

// ─── FOREACH ───────────────────────────────────────────────
function isForEachNestedShape(step) {
  const a = step.array; const o = step.object;
  const r = step.range; const t = step.times;
  return (a && typeof a === "object" && !Array.isArray(a))
      || (o && typeof o === "object" && !Array.isArray(o))
      || (r && typeof r === "object" && !Array.isArray(r))
      || (t && typeof t === "object" && !Array.isArray(t));
}

function validateForEachArraySub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: array phải là object`); return;
  }
  if (typeof sub.list !== "string" || sub.list.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "list" không hợp lệ`);
  }
  if (typeof sub.as !== "string" || sub.as.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "as" không hợp lệ`);
  } else if (!IDENTIFIER_RE.test(sub.as)) {
    errs.push(`${sp}: "as" không phải identifier hợp lệ "${sub.as}"`);
  }
  if (sub.indexAs !== undefined && sub.indexAs !== "") {
    if (typeof sub.indexAs !== "string" || !IDENTIFIER_RE.test(sub.indexAs)) {
      errs.push(`${sp}: "indexAs" không phải identifier hợp lệ "${sub.indexAs}"`);
    }
  }
  if (sub.filter !== undefined && typeof sub.filter !== "string") {
    errs.push(`${sp}: "filter" phải là string`);
  }
  if (sub.limit !== undefined && (typeof sub.limit !== "number" || sub.limit < 0)) {
    errs.push(`${sp}: "limit" phải là số >= 0`);
  }
  if (sub.reverse !== undefined && typeof sub.reverse !== "boolean") {
    errs.push(`${sp}: "reverse" phải là boolean`);
  }
}

function validateForEachObjectSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: object phải là object`); return;
  }
  if (typeof sub.expr !== "string" || sub.expr.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "expr" không hợp lệ`);
  }
  if (typeof sub.keyAs !== "string" || sub.keyAs.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "keyAs" không hợp lệ`);
  } else if (!IDENTIFIER_RE.test(sub.keyAs)) {
    errs.push(`${sp}: "keyAs" không phải identifier hợp lệ "${sub.keyAs}"`);
  }
  if (typeof sub.valueAs !== "string" || sub.valueAs.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "valueAs" không hợp lệ`);
  } else if (!IDENTIFIER_RE.test(sub.valueAs)) {
    errs.push(`${sp}: "valueAs" không phải identifier hợp lệ "${sub.valueAs}"`);
  }
}

function validateForEachRangeSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: range phải là object`); return;
  }
  if (typeof sub.from !== "number" || !Number.isFinite(sub.from)) {
    errs.push(`${sp}: "from" phải là số`);
  }
  if (typeof sub.to !== "number" || !Number.isFinite(sub.to)) {
    errs.push(`${sp}: "to" phải là số`);
  }
  if (sub.step !== undefined && (typeof sub.step !== "number" || sub.step === 0 || !Number.isFinite(sub.step))) {
    errs.push(`${sp}: "step" phải là số khác 0`);
  }
  if (typeof sub.as !== "string" || sub.as.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "as" không hợp lệ`);
  } else if (!IDENTIFIER_RE.test(sub.as)) {
    errs.push(`${sp}: "as" không phải identifier hợp lệ "${sub.as}"`);
  }
}

function validateForEachTimesSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: times phải là object`); return;
  }
  if (typeof sub.count !== "number" || !Number.isInteger(sub.count) || sub.count < 0) {
    errs.push(`${sp}: "count" phải là số nguyên >= 0`);
  }
  if (typeof sub.as !== "string" || sub.as.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "as" không hợp lệ`);
  } else if (!IDENTIFIER_RE.test(sub.as)) {
    errs.push(`${sp}: "as" không phải identifier hợp lệ "${sub.as}"`);
  }
}

export function validateForEachStep(s, p, errs) {
  if (isForEachNestedShape(s)) {
    const mode = s.mode || "array";
    if (s.mode !== undefined && !VALID_FOREACH_MODES.has(mode)) {
      errs.push(`${p} (forEach): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "array" && s.array !== undefined)   validateForEachArraySub(s.array, `${p}.array`, errs);
    if (mode === "object" && s.object !== undefined) validateForEachObjectSub(s.object, `${p}.object`, errs);
    if (mode === "range" && s.range !== undefined)   validateForEachRangeSub(s.range, `${p}.range`, errs);
    if (mode === "times" && s.times !== undefined)   validateForEachTimesSub(s.times, `${p}.times`, errs);
    if (s.maxIter !== undefined && (typeof s.maxIter !== "number" || s.maxIter < 1)) {
      errs.push(`${p} (forEach): "maxIter" phải là số >= 1`);
    }
    return;
  }
  if (!Array.isArray(s.do)) errs.push(`${p} (forEach/legacy): "do" phải là array`);
  if (typeof s.list !== "string" || s.list.trim() === "") {
    errs.push(`${p} (forEach/legacy): thiếu hoặc "list" không hợp lệ`);
  }
  if (typeof s.as !== "string" || s.as.trim() === "") {
    errs.push(`${p} (forEach/legacy): thiếu hoặc "as" không hợp lệ`);
  } else if (!IDENTIFIER_RE.test(s.as)) {
    errs.push(`${p} (forEach/legacy): "as" không phải identifier hợp lệ "${s.as}"`);
  }
  if (s.maxIter !== undefined && (typeof s.maxIter !== "number" || s.maxIter < 1)) {
    errs.push(`${p} (forEach/legacy): "maxIter" phải là số >= 1`);
  }
}

// ─── WHILE ─────────────────────────────────────────────────
function isWhileNestedShape(step) {
  const c = step.condition; const d = step.doWhile; const u = step.until;
  return (c && typeof c === "object" && !Array.isArray(c))
      || (d && typeof d === "object" && !Array.isArray(d))
      || (u && typeof u === "object" && !Array.isArray(u));
}

function validateWhileSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object`); return;
  }
  if (typeof sub.cond !== "string" || sub.cond.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "cond" không hợp lệ`);
  }
  if (sub.maxIter !== undefined && (typeof sub.maxIter !== "number" || sub.maxIter < 1)) {
    errs.push(`${sp}: "maxIter" phải là số >= 1`);
  }
  if (sub.interval !== undefined && (typeof sub.interval !== "number" || sub.interval < 0)) {
    errs.push(`${sp}: "interval" phải là số >= 0`);
  }
  if (sub.timeout !== undefined && (typeof sub.timeout !== "number" || sub.timeout < 0)) {
    errs.push(`${sp}: "timeout" phải là số >= 0`);
  }
}

export function validateWhileStep(s, p, errs) {
  if (isWhileNestedShape(s)) {
    const mode = s.mode || "condition";
    if (s.mode !== undefined && !VALID_WHILE_MODES.has(mode)) {
      errs.push(`${p} (while): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "condition" && s.condition !== undefined) validateWhileSub(s.condition, `${p}.condition`, errs);
    if (mode === "doWhile" && s.doWhile !== undefined)     validateWhileSub(s.doWhile, `${p}.doWhile`, errs);
    if (mode === "until" && s.until !== undefined)         validateWhileSub(s.until, `${p}.until`, errs);
    return;
  }
  if (!Array.isArray(s.do)) errs.push(`${p} (while/legacy): "do" phải là array`);
  if (typeof s.cond !== "string" || s.cond.trim() === "") {
    errs.push(`${p} (while/legacy): thiếu hoặc "cond" không hợp lệ`);
  }
  if (s.maxIter !== undefined && (typeof s.maxIter !== "number" || s.maxIter < 1)) {
    errs.push(`${p} (while/legacy): "maxIter" phải là số >= 1`);
  }
}

// ─── BREAK ─────────────────────────────────────────────────
function isBreakNestedShape(step) {
  const c = step.conditional;
  return c && typeof c === "object" && !Array.isArray(c);
}

export function validateBreakStep(s, p, errs) {
  if (isBreakNestedShape(s)) {
    const mode = s.mode || "simple";
    if (s.mode !== undefined && !VALID_BREAK_MODES.has(mode)) {
      errs.push(`${p} (break): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate conditional khi mode=conditional
    if (mode === "conditional" && s.conditional !== undefined) {
      const c = s.conditional;
      if (!c || typeof c !== "object") {
        errs.push(`${p}.conditional: phải là object`);
      } else if (typeof c.cond !== "string" || c.cond.trim() === "") {
        errs.push(`${p}.conditional: thiếu hoặc "cond" không hợp lệ`);
      }
    }
    return;
  }
}

// ─── CONTINUE ──────────────────────────────────────────────
function isContinueNestedShape(step) {
  const c = step.conditional;
  return c && typeof c === "object" && !Array.isArray(c);
}

export function validateContinueStep(s, p, errs) {
  if (isContinueNestedShape(s)) {
    const mode = s.mode || "simple";
    if (s.mode !== undefined && !VALID_CONTINUE_MODES.has(mode)) {
      errs.push(`${p} (continue): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate conditional khi mode=conditional
    if (mode === "conditional" && s.conditional !== undefined) {
      const c = s.conditional;
      if (!c || typeof c !== "object") {
        errs.push(`${p}.conditional: phải là object`);
      } else if (typeof c.cond !== "string" || c.cond.trim() === "") {
        errs.push(`${p}.conditional: thiếu hoặc "cond" không hợp lệ`);
      }
    }
    return;
  }
}

// ─── CALL ──────────────────────────────────────────────────
function isCallNestedShape(step) {
  const s = step.simple; const o = step.output;
  const c = step.chain; const p = step.parallel;
  return (s && typeof s === "object" && !Array.isArray(s))
      || (o && typeof o === "object" && !Array.isArray(o))
      || (c && typeof c === "object" && !Array.isArray(c))
      || (p && typeof p === "object" && !Array.isArray(p));
}

function validateCallSimpleSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object`); return;
  }
  if (typeof sub.scenario !== "string" || sub.scenario.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "scenario" không hợp lệ`);
  }
  if (sub.inputs !== undefined && (typeof sub.inputs !== "object" || Array.isArray(sub.inputs) || sub.inputs === null)) {
    errs.push(`${sp}: "inputs" phải là object`);
  }
}

function validateCallOutputSub(sub, sp, errs) {
  validateCallSimpleSub(sub, sp, errs);
  if (!sub || typeof sub !== "object") return;
  if (typeof sub.as !== "string" || sub.as.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "as" không hợp lệ`);
  } else if (!IDENTIFIER_RE.test(sub.as)) {
    errs.push(`${sp}: "as" không phải identifier hợp lệ "${sub.as}"`);
  }
}

function validateCallChainSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { steps[], stopOnError? }`); return;
  }
  if (!Array.isArray(sub.steps)) {
    errs.push(`${sp}: "steps" phải là array`); return;
  }
  if (sub.steps.length === 0) {
    errs.push(`${sp}: "steps" rỗng — cần ít nhất 1 call`); return;
  }
  sub.steps.forEach((st, i) => {
    const stp = `${sp}.steps[${i}]`;
    if (!st || typeof st !== "object") {
      errs.push(`${stp}: phải là object`); return;
    }
    if (typeof st.scenario !== "string" || st.scenario.trim() === "") {
      errs.push(`${stp}: thiếu hoặc "scenario" không hợp lệ`);
    }
    if (st.inputs !== undefined && (typeof st.inputs !== "object" || Array.isArray(st.inputs) || st.inputs === null)) {
      errs.push(`${stp}: "inputs" phải là object`);
    }
    if (st.as !== undefined && st.as !== "") {
      if (typeof st.as !== "string" || !IDENTIFIER_RE.test(st.as)) {
        errs.push(`${stp}: "as" không phải identifier hợp lệ "${st.as}"`);
      }
    }
  });
  if (sub.stopOnError !== undefined && typeof sub.stopOnError !== "boolean") {
    errs.push(`${sp}: "stopOnError" phải là boolean`);
  }
}

function validateCallParallelSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { calls[], as?, failFast? }`); return;
  }
  if (!Array.isArray(sub.calls)) {
    errs.push(`${sp}: "calls" phải là array`); return;
  }
  if (sub.calls.length === 0) {
    errs.push(`${sp}: "calls" rỗng — cần ít nhất 1 call`); return;
  }
  sub.calls.forEach((c, i) => {
    const cp = `${sp}.calls[${i}]`;
    if (!c || typeof c !== "object") {
      errs.push(`${cp}: phải là object`); return;
    }
    if (typeof c.scenario !== "string" || c.scenario.trim() === "") {
      errs.push(`${cp}: thiếu hoặc "scenario" không hợp lệ`);
    }
    if (c.inputs !== undefined && (typeof c.inputs !== "object" || Array.isArray(c.inputs) || c.inputs === null)) {
      errs.push(`${cp}: "inputs" phải là object`);
    }
  });
  if (sub.as !== undefined && sub.as !== "") {
    if (typeof sub.as !== "string" || !IDENTIFIER_RE.test(sub.as)) {
      errs.push(`${sp}: "as" không phải identifier hợp lệ "${sub.as}"`);
    }
  }
  if (sub.failFast !== undefined && typeof sub.failFast !== "boolean") {
    errs.push(`${sp}: "failFast" phải là boolean`);
  }
}

export function validateCallStep(s, p, errs) {
  if (isCallNestedShape(s)) {
    const mode = s.mode || "simple";
    if (s.mode !== undefined && !VALID_CALL_MODES.has(mode)) {
      errs.push(`${p} (call): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "simple" && s.simple !== undefined)     validateCallSimpleSub(s.simple, `${p}.simple`, errs);
    if (mode === "output" && s.output !== undefined)     validateCallOutputSub(s.output, `${p}.output`, errs);
    if (mode === "chain" && s.chain !== undefined)       validateCallChainSub(s.chain, `${p}.chain`, errs);
    if (mode === "parallel" && s.parallel !== undefined) validateCallParallelSub(s.parallel, `${p}.parallel`, errs);
    return;
  }
  if (typeof s.scenario !== "string" || s.scenario.trim() === "") {
    errs.push(`${p} (call/legacy): thiếu hoặc "scenario" không hợp lệ`);
  }
  if (s.args !== undefined && (typeof s.args !== "object" || Array.isArray(s.args) || s.args === null)) {
    errs.push(`${p} (call/legacy): "args" phải là object`);
  }
  if (s.inputs !== undefined && (typeof s.inputs !== "object" || Array.isArray(s.inputs) || s.inputs === null)) {
    errs.push(`${p} (call/legacy): "inputs" phải là object`);
  }
}

// ─── RETURN ────────────────────────────────────────────────
function isReturnNestedShape(step) {
  const v = step.value; const o = step.object; const c = step.conditional;
  return (v && typeof v === "object" && !Array.isArray(v) && "valueType" in v)
      || (o && typeof o === "object" && !Array.isArray(o) && Array.isArray(o.fields))
      || (c && typeof c === "object" && !Array.isArray(c) && "cond" in c);
}

function validateReturnValueSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { valueType, value }`); return;
  }
  const vt = sub.valueType || "string";
  if (!VALID_RETURN_VALUE_TYPES.has(vt)) {
    errs.push(`${sp}: "valueType" không hợp lệ "${vt}"`);
  }
  if (vt !== "null" && sub.value === undefined) {
    errs.push(`${sp}: thiếu "value" (với valueType=${vt})`);
  }
}

function validateReturnFieldSub(field, fp, errs) {
  if (!field || typeof field !== "object") {
    errs.push(`${fp}: field phải là object { key, valueType, value }`); return;
  }
  if (typeof field.key !== "string" || field.key.trim() === "") {
    errs.push(`${fp}: thiếu hoặc "key" không hợp lệ`);
  }
  const vt = field.valueType || "string";
  if (!VALID_RETURN_VALUE_TYPES.has(vt)) {
    errs.push(`${fp}: "valueType" không hợp lệ "${vt}"`);
  }
  if (vt !== "null" && field.value === undefined) {
    errs.push(`${fp}: thiếu "value" (với valueType=${vt})`);
  }
}

function validateReturnObjectSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { fields[] }`); return;
  }
  if (!Array.isArray(sub.fields)) {
    errs.push(`${sp}: "fields" phải là array`); return;
  }
  if (sub.fields.length === 0) {
    errs.push(`${sp}: "fields" rỗng — cần ít nhất 1 field`); return;
  }
  sub.fields.forEach((f, i) => validateReturnFieldSub(f, `${sp}.fields[${i}]`, errs));
  const seen = new Set();
  sub.fields.forEach((f, i) => {
    if (!f || !f.key) return;
    if (seen.has(f.key)) errs.push(`${sp}.fields[${i}]: "key" trùng "${f.key}"`);
    seen.add(f.key);
  });
}

function validateReturnConditionalSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { cond, then, else }`); return;
  }
  if (typeof sub.cond !== "string" || sub.cond.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "cond" không hợp lệ`);
  }
  if (sub.then === undefined) errs.push(`${sp}: thiếu "then"`);
  else validateReturnValueSub(sub.then, `${sp}.then`, errs);
  if (sub.else === undefined) errs.push(`${sp}: thiếu "else"`);
  else validateReturnValueSub(sub.else, `${sp}.else`, errs);
}

export function validateReturnStep(s, p, errs) {
  if (isReturnNestedShape(s)) {
    const mode = s.mode || "empty";
    if (s.mode !== undefined && !VALID_RETURN_MODES.has(mode)) {
      errs.push(`${p} (return): "mode" không hợp lệ "${s.mode}"`);
    }
    if (s.value !== undefined && mode === "value") {
      validateReturnValueSub(s.value, `${p}.value`, errs);
    }
    if (s.object !== undefined && mode === "object") {
      validateReturnObjectSub(s.object, `${p}.object`, errs);
    }
    if (s.conditional !== undefined && mode === "conditional") {
      validateReturnConditionalSub(s.conditional, `${p}.conditional`, errs);
    }
    return;
  }
}

// ─── THROW ─────────────────────────────────────────────────
function isThrowNestedShape(step) {
  const m = step.message; const st = step.structured; const pr = step.preset;
  return (m && typeof m === "object" && !Array.isArray(m))
      || (st && typeof st === "object" && !Array.isArray(st))
      || (pr && typeof pr === "object" && !Array.isArray(pr));
}

function validateThrowMessageSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { error }`); return;
  }
  if (typeof sub.error !== "string" || sub.error.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "error" không hợp lệ`);
  }
}

function validateThrowStructuredSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { code, message, meta? }`); return;
  }
  if (typeof sub.code !== "string" || sub.code.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "code" không hợp lệ`);
  } else if (!VALID_THROW_CODES.has(sub.code)) {
    errs.push(`${sp}: "code" không hợp lệ "${sub.code}" (chỉ dùng: ${[...VALID_THROW_CODES].join(", ")})`);
  }
  if (typeof sub.message !== "string" || sub.message.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "message" không hợp lệ`);
  }
  if (sub.meta !== undefined) {
    if (typeof sub.meta !== "object" || Array.isArray(sub.meta) || sub.meta === null) {
      errs.push(`${sp}: "meta" phải là object`);
    }
  }
}

function validateThrowPresetSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { preset, message?, meta? }`); return;
  }
  if (typeof sub.preset !== "string" || sub.preset.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "preset" không hợp lệ`);
  } else if (!VALID_THROW_PRESETS.has(sub.preset)) {
    errs.push(`${sp}: "preset" không hợp lệ "${sub.preset}" (chỉ dùng: ${[...VALID_THROW_PRESETS].join(", ")})`);
  }
  if (sub.message !== undefined && typeof sub.message !== "string") {
    errs.push(`${sp}: "message" phải là string`);
  }
  if (sub.meta !== undefined) {
    if (typeof sub.meta !== "object" || Array.isArray(sub.meta) || sub.meta === null) {
      errs.push(`${sp}: "meta" phải là object`);
    }
  }
}

export function validateThrowStep(s, p, errs) {
  if (isThrowNestedShape(s)) {
    const mode = s.mode || "message";
    if (s.mode !== undefined && !VALID_THROW_MODES.has(mode)) {
      errs.push(`${p} (throw): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "message" && s.message !== undefined)       validateThrowMessageSub(s.message, `${p}.message`, errs);
    if (mode === "structured" && s.structured !== undefined) validateThrowStructuredSub(s.structured, `${p}.structured`, errs);
    if (mode === "preset" && s.preset !== undefined)         validateThrowPresetSub(s.preset, `${p}.preset`, errs);
    return;
  }
  if (typeof s.error !== "string" || s.error.trim() === "") {
    errs.push(`${p} (throw/legacy): thiếu hoặc "error" không hợp lệ`);
  }
}

// ─── TRY ───────────────────────────────────────────────────
function isTryNestedShape(step) {
  const s = step.simple; const w = step.withFinally;
  const m = step.multiCatch; const r = step.retryCatch;
  return (s && typeof s === "object" && !Array.isArray(s) && "catchAs" in s)
      || (w && typeof w === "object" && !Array.isArray(w) && "catchAs" in w)
      || (m && typeof m === "object" && !Array.isArray(m) && Array.isArray(m.catchers))
      || (r && typeof r === "object" && !Array.isArray(r) && "catchAs" in r);
}

function validateCatchAs(name, np, errs) {
  if (name === undefined || name === "") return;
  if (typeof name !== "string" || !IDENTIFIER_RE.test(name)) {
    errs.push(`${np}: "catchAs" không phải identifier hợp lệ "${name}"`);
  }
}

function validateTrySimpleSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { catchAs }`); return;
  }
  validateCatchAs(sub.catchAs, `${sp}.catchAs`, errs);
}

function validateTryWithFinallySub(sub, sp, errs) {
  validateTrySimpleSub(sub, sp, errs);
  if (!sub || typeof sub !== "object") return;
  if (sub.runFinallyOnSuccess !== undefined && typeof sub.runFinallyOnSuccess !== "boolean") {
    errs.push(`${sp}: "runFinallyOnSuccess" phải là boolean`);
  }
}

function validateTryMultiCatchSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { catchers[] }`); return;
  }
  if (!Array.isArray(sub.catchers)) {
    errs.push(`${sp}: "catchers" phải là array`); return;
  }
  if (sub.catchers.length === 0) {
    errs.push(`${sp}: "catchers" rỗng — cần ít nhất 1 catcher`); return;
  }
  sub.catchers.forEach((c, i) => {
    const cp = `${sp}.catchers[${i}]`;
    if (!c || typeof c !== "object") {
      errs.push(`${cp}: catcher phải là object`); return;
    }
    if (c.id !== undefined && typeof c.id !== "string") {
      errs.push(`${cp}: "id" phải là string`);
    }
    if (typeof c.matchCode !== "string" || c.matchCode.trim() === "") {
      errs.push(`${cp}: thiếu hoặc "matchCode" không hợp lệ`);
    }
    validateCatchAs(c.as, `${cp}.as`, errs);
  });
  const wildcardIdxs = sub.catchers
    .map((c, i) => (c && c.matchCode === "*") ? i : -1)
    .filter(i => i >= 0);
  if (wildcardIdxs.length > 1) {
    errs.push(`${sp}: chỉ được phép 1 catcher wildcard "*"`);
  }
  if (wildcardIdxs.length === 1 && wildcardIdxs[0] !== sub.catchers.length - 1) {
    errs.push(`${sp}: catcher wildcard "*" phải nằm ở CUỐI cùng (index ${wildcardIdxs[0]} nhưng có ${sub.catchers.length} catchers)`);
  }
}

function validateTryRetryCatchSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { retryTimes, retryDelay, catchAs }`); return;
  }
  if (sub.retryTimes !== undefined && (typeof sub.retryTimes !== "number" || sub.retryTimes < 0)) {
    errs.push(`${sp}: "retryTimes" phải là số >= 0`);
  }
  if (sub.retryDelay !== undefined && (typeof sub.retryDelay !== "number" || sub.retryDelay < 0)) {
    errs.push(`${sp}: "retryDelay" phải là số >= 0`);
  }
  validateCatchAs(sub.catchAs, `${sp}.catchAs`, errs);
}

export function validateTryStep(s, p, errs) {
  if (isTryNestedShape(s)) {
    const mode = s.mode || "simple";
    if (s.mode !== undefined && !VALID_TRY_MODES.has(mode)) {
      errs.push(`${p} (try): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "simple" && s.simple !== undefined)           validateTrySimpleSub(s.simple, `${p}.simple`, errs);
    if (mode === "withFinally" && s.withFinally !== undefined) validateTryWithFinallySub(s.withFinally, `${p}.withFinally`, errs);
    if (mode === "multiCatch" && s.multiCatch !== undefined)   validateTryMultiCatchSub(s.multiCatch, `${p}.multiCatch`, errs);
    if (mode === "retryCatch" && s.retryCatch !== undefined)   validateTryRetryCatchSub(s.retryCatch, `${p}.retryCatch`, errs);
    return;
  }
  if (!Array.isArray(s.do)) {
    errs.push(`${p} (try/legacy): "do" phải là array`);
  }
  if (s.catchAs !== undefined) validateCatchAs(s.catchAs, `${p}.catchAs`, errs);
  if (s.catch !== undefined) {
    if (!s.catch || typeof s.catch !== "object") {
      errs.push(`${p} (try/legacy): "catch" phải là object`);
    } else {
      if (s.catch.as !== undefined) validateCatchAs(s.catch.as, `${p}.catch.as`, errs);
      if (s.catch.do !== undefined && !Array.isArray(s.catch.do)) {
        errs.push(`${p} (try/legacy): "catch.do" phải là array`);
      }
    }
  }
  if (s.finally !== undefined && !Array.isArray(s.finally)) {
    errs.push(`${p} (try/legacy): "finally" phải là array`);
  }
}

// ─── RETRY ─────────────────────────────────────────────────
function isRetryNestedShape(step) {
  const f = step.fixed; const e = step.exponential;
  const c = step.custom; const u = step.until;
  return (f && typeof f === "object" && !Array.isArray(f) && "times" in f)
      || (e && typeof e === "object" && !Array.isArray(e) && "backoff" in e)
      || (c && typeof c === "object" && !Array.isArray(c) && Array.isArray(c.delays))
      || (u && typeof u === "object" && !Array.isArray(u) && "cond" in u);
}

function validateRetryFixedSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { times, delay }`); return;
  }
  if (sub.times !== undefined && (typeof sub.times !== "number" || sub.times < 0)) {
    errs.push(`${sp}: "times" phải là số >= 0`);
  }
  if (sub.delay !== undefined && (typeof sub.delay !== "number" || sub.delay < 0)) {
    errs.push(`${sp}: "delay" phải là số >= 0`);
  }
}

function validateRetryExponentialSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { times, baseDelay, backoff, maxDelay?, jitter? }`); return;
  }
  if (sub.times !== undefined && (typeof sub.times !== "number" || sub.times < 0)) {
    errs.push(`${sp}: "times" phải là số >= 0`);
  }
  if (sub.baseDelay !== undefined && (typeof sub.baseDelay !== "number" || sub.baseDelay < 0)) {
    errs.push(`${sp}: "baseDelay" phải là số >= 0`);
  }
  if (sub.backoff !== undefined && (typeof sub.backoff !== "number" || sub.backoff <= 0)) {
    errs.push(`${sp}: "backoff" phải là số > 0`);
  }
  if (sub.maxDelay !== undefined && (typeof sub.maxDelay !== "number" || sub.maxDelay < 0)) {
    errs.push(`${sp}: "maxDelay" phải là số >= 0`);
  }
  if (sub.jitter !== undefined && (typeof sub.jitter !== "number" || sub.jitter < 0 || sub.jitter > 1)) {
    errs.push(`${sp}: "jitter" phải là số trong [0, 1]`);
  }
}

function validateRetryCustomSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { delays[] }`); return;
  }
  if (!Array.isArray(sub.delays)) {
    errs.push(`${sp}: "delays" phải là array`); return;
  }
  if (sub.delays.length === 0) {
    errs.push(`${sp}: "delays" rỗng — cần ít nhất 1 delay`); return;
  }
  sub.delays.forEach((d, i) => {
    if (typeof d !== "number" || d < 0) {
      errs.push(`${sp}.delays[${i}]: phải là số >= 0`);
    }
  });
  if (sub.stopOnSuccess !== undefined && typeof sub.stopOnSuccess !== "boolean") {
    errs.push(`${sp}: "stopOnSuccess" phải là boolean`);
  }
}

function validateRetryUntilSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object { cond, maxAttempts?, interval?, timeout? }`); return;
  }
  if (typeof sub.cond !== "string" || sub.cond.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "cond" không hợp lệ`);
  }
  const hasMaxAttempts = sub.maxAttempts !== undefined;
  const hasTimeout = sub.timeout !== undefined;
  if (!hasMaxAttempts && !hasTimeout) {
    errs.push(`${sp}: phải có "maxAttempts" hoặc "timeout" (tránh infinite loop)`);
  }
  if (hasMaxAttempts && (typeof sub.maxAttempts !== "number" || sub.maxAttempts < 1)) {
    errs.push(`${sp}: "maxAttempts" phải là số >= 1`);
  }
  if (sub.interval !== undefined && (typeof sub.interval !== "number" || sub.interval < 0)) {
    errs.push(`${sp}: "interval" phải là số >= 0`);
  }
  if (hasTimeout && (typeof sub.timeout !== "number" || sub.timeout < 0)) {
    errs.push(`${sp}: "timeout" phải là số >= 0`);
  }
}

export function validateRetryStep(s, p, errs) {
  if (isRetryNestedShape(s)) {
    const mode = s.mode || "fixed";
    if (s.mode !== undefined && !VALID_RETRY_MODES.has(mode)) {
      errs.push(`${p} (retry): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "fixed" && s.fixed !== undefined)             validateRetryFixedSub(s.fixed, `${p}.fixed`, errs);
    if (mode === "exponential" && s.exponential !== undefined) validateRetryExponentialSub(s.exponential, `${p}.exponential`, errs);
    if (mode === "custom" && s.custom !== undefined)           validateRetryCustomSub(s.custom, `${p}.custom`, errs);
    if (mode === "until" && s.until !== undefined)             validateRetryUntilSub(s.until, `${p}.until`, errs);
    if (s.retryIf !== undefined && typeof s.retryIf !== "string") {
      errs.push(`${p} (retry): "retryIf" phải là string`);
    }
    if (s.onRetry !== undefined && !Array.isArray(s.onRetry)) {
      errs.push(`${p} (retry): "onRetry" phải là array`);
    }
    return;
  }
  if (!Array.isArray(s.do)) errs.push(`${p} (retry/legacy): "do" phải là array`);
  if (s.times !== undefined && (typeof s.times !== "number" || s.times < 0)) {
    errs.push(`${p} (retry/legacy): "times" phải là số >= 0`);
  }
  if (s.delay !== undefined && (typeof s.delay !== "number" || s.delay < 0)) {
    errs.push(`${p} (retry/legacy): "delay" phải là số >= 0`);
  }
  if (s.backoff !== undefined && (typeof s.backoff !== "number" || s.backoff <= 0)) {
    errs.push(`${p} (retry/legacy): "backoff" phải là số > 0`);
  }
}
