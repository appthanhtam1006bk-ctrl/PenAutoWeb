// ============================================================
// PenAutoWeb — BlockDefs · Migration (table-driven)
// ⭐ v3.20.1 (P5 refactor master) — tách từ src/ui/blockDefs.js.
// 27 cặp is*/migrate* + MIGRATE_REGISTRY/isNestedStep/migrateFlatToNested.
//   · src/ui/blockDefs.js facade re-export → mọi importer không đổi.
// ============================================================

import { ADVANCED_FIELDS, BREAK_CONDITIONAL_DEFAULTS, CALL_OUTPUT_DEFAULTS, CALL_SIMPLE_DEFAULTS, CHECK_SIMPLE_DEFAULTS, CLICK_CONDITIONAL_DEFAULTS, CLICK_SIMPLE_DEFAULTS, CONTINUE_CONDITIONAL_DEFAULTS, DIALOG_ALERT_DEFAULTS, DIALOG_CONFIRM_DEFAULTS, DIALOG_CUSTOM_DEFAULTS, DIALOG_INPUT_DEFAULTS, DIALOG_MODES, DIALOG_NOTIFY_DEFAULTS, DIALOG_PROMPT_DEFAULTS, FOREACH_ARRAY_DEFAULTS, FOREACH_OBJECT_DEFAULTS, FOREACH_RANGE_DEFAULTS, FOREACH_TIMES_DEFAULTS, HOVER_CONDITIONAL_DEFAULTS, HOVER_SIMPLE_DEFAULTS, INPUT_MIXED_DEFAULTS, INPUT_TEXT_DEFAULTS, LOG_MESSAGE_DEFAULTS, LOG_STRUCTURED_DEFAULTS, LOG_TABLE_DEFAULTS, NAVIGATE_HISTORY_DEFAULTS, NAVIGATE_RELATIVE_DEFAULTS, NAVIGATE_SIMPLE_DEFAULTS, RETRY_EXPONENTIAL_DEFAULTS, RETRY_FIXED_DEFAULTS, RETRY_UNTIL_DEFAULTS, RETURN_CONDITIONAL_DEFAULTS, RETURN_VALUE_DEFAULTS, SCREENSHOT_ELEMENT_DEFAULTS, SCREENSHOT_FULLPAGE_DEFAULTS, SCREENSHOT_REGION_DEFAULTS, SCREENSHOT_VIEWPORT_DEFAULTS, SCRIPT_APP_DEFAULTS, SCRIPT_JS_DEFAULTS, SCRIPT_TS_DEFAULTS, SCROLL_ELEMENT_DEFAULTS, SCROLL_INFINITE_DEFAULTS, SCROLL_PAGE_DEFAULTS, SELECT_LABEL_DEFAULTS, SELECT_MULTI_DEFAULTS, SELECT_OPTION_INDEX_DEFAULTS, SELECT_VALUE_DEFAULTS, SLEEP_FIXED_DEFAULTS, SLEEP_RANDOM_DEFAULTS, SLEEP_UNTIL_DEFAULTS, THROW_MESSAGE_DEFAULTS, THROW_PRESET_DEFAULTS, THROW_STRUCTURED_DEFAULTS, TRY_RETRY_CATCH_DEFAULTS, TRY_SIMPLE_DEFAULTS, TRY_WITH_FINALLY_DEFAULTS, UPLOAD_BASE64_DEFAULTS, UPLOAD_FILE_DEFAULTS, UPLOAD_MULTI_DEFAULTS, WHILE_CONDITION_DEFAULTS, WHILE_DOWHILE_DEFAULTS, WHILE_UNTIL_DEFAULTS } from "./blockDefs.defaults.js";
import { detectSetValueType, migrateModifiersString } from "./blockDefs.helpers.js";


// ============================================================
// MIGRATION — CLICK
// ============================================================
export function isClickNested(params) {
  if (!params || typeof params !== "object") return false;
  const simple = params.simple;
  const conditional = params.conditional;
  return (
    (simple && typeof simple === "object" && !Array.isArray(simple))
    || (conditional && typeof conditional === "object" && !Array.isArray(conditional))
  );
}


export function migrateClickFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isClickNested(step)) {
    const out = { ...step };
    if (!out.simple || typeof out.simple !== "object") {
      out.simple = JSON.parse(JSON.stringify(CLICK_SIMPLE_DEFAULTS));
    } else {
      out.simple = { ...CLICK_SIMPLE_DEFAULTS, ...out.simple };
      if (!Array.isArray(out.simple.modifiers)) out.simple.modifiers = migrateModifiersString(out.simple.modifiers);
      if (!Array.isArray(out.simple.fallback)) out.simple.fallback = [];
    }
    if (!out.conditional || typeof out.conditional !== "object") {
      out.conditional = JSON.parse(JSON.stringify(CLICK_CONDITIONAL_DEFAULTS));
    } else {
      out.conditional = { ...CLICK_CONDITIONAL_DEFAULTS, ...out.conditional };
      if (!Array.isArray(out.conditional.modifiers)) out.conditional.modifiers = migrateModifiersString(out.conditional.modifiers);
      if (!Array.isArray(out.conditional.fallback)) out.conditional.fallback = [];
      if (!out.conditional.preCondition || typeof out.conditional.preCondition !== "object") {
        out.conditional.preCondition = { state: "visible", textMatch: "" };
      }
      if (!out.conditional.waitAfter || typeof out.conditional.waitAfter !== "object") {
        out.conditional.waitAfter = { kind: "none", time: 0, selector: "", state: "visible", waitUntil: "load", urlPattern: "", method: "any" };
      }
    }
    if (!out.sequence || typeof out.sequence !== "object" || Array.isArray(out.sequence)) {
      out.sequence = { selector: "", index: 1, items: [] };
    } else {
      out.sequence = {
        selector: out.sequence.selector || "",
        index: Number(out.sequence.index) || 1,
        items: Array.isArray(out.sequence.items) ? out.sequence.items : []
      };
    }
    return out;
  }

  const mode = step.mode || "simple";
  const out = { ...step, mode };
  const flat = {
    selector: step.selector || "",
    index: Number(step.index) || 1,
    button: step.button || "left",
    clickCount: Number(step.clickCount) || 1,
    modifiers: migrateModifiersString(step.modifiers),
    fallback: Array.isArray(step.fallback) ? step.fallback : [],
    scrollIntoView: step.scrollIntoView !== false,
    trusted: step.opt?.trusted === true || step.trusted === true
  };

  if (mode === "simple") {
    out.simple = { ...flat };
    out.conditional = JSON.parse(JSON.stringify(CLICK_CONDITIONAL_DEFAULTS));
  } else if (mode === "conditional") {
    out.simple = JSON.parse(JSON.stringify(CLICK_SIMPLE_DEFAULTS));
    out.conditional = {
      ...flat,
      preCondition: step.preCondition && typeof step.preCondition === "object"
        ? { state: step.preCondition.state || "visible", textMatch: step.preCondition.textMatch || "" }
        : { state: "visible", textMatch: "" },
      waitAfter: step.waitAfter && typeof step.waitAfter === "object"
        ? {
            kind: step.waitAfter.kind || "none",
            time: Number(step.waitAfter.time) || 0,
            selector: step.waitAfter.selector || "",
            state: step.waitAfter.state || "visible",
            waitUntil: step.waitAfter.waitUntil || "load",
            urlPattern: step.waitAfter.urlPattern || "",
            method: step.waitAfter.method || "any"
          }
        : { kind: "none", time: 0, selector: "", state: "visible", waitUntil: "load", urlPattern: "", method: "any" }
    };
  } else {
    out.simple = JSON.parse(JSON.stringify(CLICK_SIMPLE_DEFAULTS));
    out.conditional = JSON.parse(JSON.stringify(CLICK_CONDITIONAL_DEFAULTS));
  }

  if (Array.isArray(step.sequence)) {
    out.sequence = {
      selector: "", index: 1,
      items: step.sequence.map(it => ({
        selector: it?.selector || "",
        index: Number(it?.index) || 1,
        button: it?.button || "left",
        clickCount: Number(it?.clickCount) || 1,
        modifiers: Array.isArray(it?.modifiers) ? it.modifiers : migrateModifiersString(it?.modifiers),
        delayBefore: Number(it?.delayBefore) || 0,
        delayAfter: Number(it?.delayAfter) || 0
      }))
    };
  } else if (step.sequence && typeof step.sequence === "object") {
    out.sequence = {
      selector: step.sequence.selector || "",
      index: Number(step.sequence.index) || 1,
      items: Array.isArray(step.sequence.items) ? step.sequence.items : []
    };
  } else {
    out.sequence = { selector: "", index: 1, items: [] };
  }

  delete out.selector; delete out.index; delete out.button; delete out.clickCount;
  delete out.modifiers; delete out.fallback; delete out.scrollIntoView;
  delete out.trusted; delete out.preCondition; delete out.waitAfter; delete out.opt;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ============================================================
// MIGRATION — INPUT
// ============================================================
export function isInputNested(params) {
  if (!params || typeof params !== "object") return false;
  const text = params.text;
  const mixed = params.mixed;
  return (
    (text && typeof text === "object" && !Array.isArray(text))
    || (mixed && typeof mixed === "object" && !Array.isArray(mixed))
  );
}


export function migrateInputFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isInputNested(step)) {
    const out = { ...step };
    if (!out.text || typeof out.text !== "object" || Array.isArray(out.text)) {
      out.text = JSON.parse(JSON.stringify(INPUT_TEXT_DEFAULTS));
    } else out.text = { ...INPUT_TEXT_DEFAULTS, ...out.text };
    if (!out.sequence || typeof out.sequence !== "object" || Array.isArray(out.sequence)) {
      out.sequence = { selector: "", index: 1, sequence: [] };
    } else {
      out.sequence = {
        selector: out.sequence.selector || "",
        index: Number(out.sequence.index) || 1,
        sequence: Array.isArray(out.sequence.sequence) ? out.sequence.sequence : []
      };
    }
    if (!out.mixed || typeof out.mixed !== "object" || Array.isArray(out.mixed)) {
      out.mixed = JSON.parse(JSON.stringify(INPUT_MIXED_DEFAULTS));
    } else out.mixed = { ...INPUT_MIXED_DEFAULTS, ...out.mixed };
    out.typeDelay = Number(out.typeDelay) || 0;
    out.humanLike = out.humanLike === true;
    out.pressEnter = out.pressEnter === true;
    out.blurAfter = out.blurAfter === true;
    out.trusted = out.trusted === true || out.opt?.trusted === true;
    delete out.opt;
    return out;
  }

  const mode = step.mode || "text";
  const out = { ...step, mode };
  out.typeDelay = Number(step.typeDelay) || 0;
  out.humanLike = step.humanLike === true;
  out.pressEnter = step.pressEnter === true;
  out.blurAfter = step.blurAfter === true;
  out.trusted = step.opt?.trusted === true || step.trusted === true;

  const textD = { selector: "", index: 1, value: "", clear: step.opt?.clear !== false };
  const seqD = { selector: "", index: 1, sequence: [] };
  const mixD = { selector: "", index: 1, text: "", parseMacros: step.parseMacros !== false };

  if (mode === "text") {
    textD.selector = step.selector || "";
    textD.index = Number(step.index) || 1;
    textD.value = step.value != null ? step.value : "";
    textD.clear = step.opt?.clear !== false;
  } else if (mode === "sequence") {
    seqD.selector = step.selector || "";
    seqD.index = Number(step.index) || 1;
    seqD.sequence = Array.isArray(step.sequence) ? step.sequence : [];
  } else if (mode === "mixed") {
    mixD.selector = step.selector || "";
    mixD.index = Number(step.index) || 1;
    mixD.text = typeof step.text === "string" ? step.text : "";
    mixD.parseMacros = step.parseMacros !== false;
  }

  out.text = textD; out.sequence = seqD; out.mixed = mixD;
  delete out.selector; delete out.index; delete out.value;
  delete out.parseMacros; delete out.opt;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ============================================================
// MIGRATION — 9 master v3.15.0
// ============================================================
export function isForEachNested(params) {
  if (!params || typeof params !== "object") return false;
  const a = params.array; const o = params.object;
  const r = params.range; const t = params.times;
  return (a && typeof a === "object" && !Array.isArray(a))
      || (o && typeof o === "object" && !Array.isArray(o))
      || (r && typeof r === "object" && !Array.isArray(r))
      || (t && typeof t === "object" && !Array.isArray(t));
}


export function migrateForEachFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isForEachNested(step)) {
    const out = { ...step };
    if (!out.array || typeof out.array !== "object") out.array = JSON.parse(JSON.stringify(FOREACH_ARRAY_DEFAULTS));
    else out.array = { ...FOREACH_ARRAY_DEFAULTS, ...out.array };
    if (!out.object || typeof out.object !== "object") out.object = JSON.parse(JSON.stringify(FOREACH_OBJECT_DEFAULTS));
    else out.object = { ...FOREACH_OBJECT_DEFAULTS, ...out.object };
    if (!out.range || typeof out.range !== "object") out.range = JSON.parse(JSON.stringify(FOREACH_RANGE_DEFAULTS));
    else out.range = { ...FOREACH_RANGE_DEFAULTS, ...out.range };
    if (!out.times || typeof out.times !== "object") out.times = JSON.parse(JSON.stringify(FOREACH_TIMES_DEFAULTS));
    else out.times = { ...FOREACH_TIMES_DEFAULTS, ...out.times };
    out.mode = ["array","object","range","times"].includes(out.mode) ? out.mode : "array";
    out.maxIter = Number(out.maxIter) || 10000;
    return out;
  }

  const out = { ...step, mode: "array" };
  out.array = {
    list: step.list || "",
    as: step.as || "item",
    indexAs: step.indexAs || "",
    filter: step.filter || "",
    limit: Number(step.limit) || 0,
    reverse: step.reverse === true
  };
  out.object = JSON.parse(JSON.stringify(FOREACH_OBJECT_DEFAULTS));
  out.range = JSON.parse(JSON.stringify(FOREACH_RANGE_DEFAULTS));
  out.times = JSON.parse(JSON.stringify(FOREACH_TIMES_DEFAULTS));
  out.maxIter = Number(step.maxIter) || 10000;

  delete out.list; delete out.as; delete out.indexAs;
  delete out.filter; delete out.limit; delete out.reverse;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


export function isWhileNested(params) {
  if (!params || typeof params !== "object") return false;
  const c = params.condition; const d = params.doWhile; const u = params.until;
  return (c && typeof c === "object" && !Array.isArray(c))
      || (d && typeof d === "object" && !Array.isArray(d))
      || (u && typeof u === "object" && !Array.isArray(u));
}


export function migrateWhileFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isWhileNested(step)) {
    const out = { ...step };
    if (!out.condition || typeof out.condition !== "object") out.condition = JSON.parse(JSON.stringify(WHILE_CONDITION_DEFAULTS));
    else out.condition = { ...WHILE_CONDITION_DEFAULTS, ...out.condition };
    if (!out.doWhile || typeof out.doWhile !== "object") out.doWhile = JSON.parse(JSON.stringify(WHILE_DOWHILE_DEFAULTS));
    else out.doWhile = { ...WHILE_DOWHILE_DEFAULTS, ...out.doWhile };
    if (!out.until || typeof out.until !== "object") out.until = JSON.parse(JSON.stringify(WHILE_UNTIL_DEFAULTS));
    else out.until = { ...WHILE_UNTIL_DEFAULTS, ...out.until };
    out.mode = ["condition","doWhile","until"].includes(out.mode) ? out.mode : "condition";
    return out;
  }

  const out = { ...step, mode: "condition" };
  const common = {
    cond: step.cond || "true",
    maxIter: Number(step.maxIter) || 10000,
    interval: Number(step.interval) || 0,
    timeout: Number(step.timeout) || 0
  };
  out.condition = { ...common };
  out.doWhile = { ...WHILE_DOWHILE_DEFAULTS, cond: common.cond, maxIter: common.maxIter };
  out.until = { ...WHILE_UNTIL_DEFAULTS };

  delete out.cond; delete out.maxIter; delete out.interval; delete out.timeout;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


export function isBreakNested(params) {
  if (!params || typeof params !== "object") return false;
  const c = params.conditional;
  return c && typeof c === "object" && !Array.isArray(c);
}


export function migrateBreakFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isBreakNested(step)) {
    const out = { ...step };
    if (!out.conditional || typeof out.conditional !== "object") {
      out.conditional = JSON.parse(JSON.stringify(BREAK_CONDITIONAL_DEFAULTS));
    } else out.conditional = { ...BREAK_CONDITIONAL_DEFAULTS, ...out.conditional };
    out.simple = {};
    out.mode = out.mode === "conditional" ? "conditional" : "simple";
    return out;
  }

  const out = { ...step, mode: "simple", simple: {}, conditional: JSON.parse(JSON.stringify(BREAK_CONDITIONAL_DEFAULTS)) };
  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


export function isContinueNested(params) {
  if (!params || typeof params !== "object") return false;
  const c = params.conditional;
  return c && typeof c === "object" && !Array.isArray(c);
}


export function migrateContinueFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isContinueNested(step)) {
    const out = { ...step };
    if (!out.conditional || typeof out.conditional !== "object") {
      out.conditional = JSON.parse(JSON.stringify(CONTINUE_CONDITIONAL_DEFAULTS));
    } else out.conditional = { ...CONTINUE_CONDITIONAL_DEFAULTS, ...out.conditional };
    out.simple = {};
    out.mode = out.mode === "conditional" ? "conditional" : "simple";
    return out;
  }

  const out = { ...step, mode: "simple", simple: {}, conditional: JSON.parse(JSON.stringify(CONTINUE_CONDITIONAL_DEFAULTS)) };
  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


export function isCallNested(params) {
  if (!params || typeof params !== "object") return false;
  const s = params.simple; const o = params.output;
  const c = params.chain; const p = params.parallel;
  return (s && typeof s === "object" && !Array.isArray(s))
      || (o && typeof o === "object" && !Array.isArray(o))
      || (c && typeof c === "object" && !Array.isArray(c))
      || (p && typeof p === "object" && !Array.isArray(p));
}


export function migrateCallFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isCallNested(step)) {
    const out = { ...step };
    if (!out.simple || typeof out.simple !== "object") out.simple = JSON.parse(JSON.stringify(CALL_SIMPLE_DEFAULTS));
    else out.simple = { ...CALL_SIMPLE_DEFAULTS, ...out.simple, inputs: out.simple.inputs || {} };
    if (!out.output || typeof out.output !== "object") out.output = JSON.parse(JSON.stringify(CALL_OUTPUT_DEFAULTS));
    else out.output = { ...CALL_OUTPUT_DEFAULTS, ...out.output, inputs: out.output.inputs || {} };
    if (!out.chain || typeof out.chain !== "object") out.chain = { steps: [], stopOnError: true };
    else out.chain = {
      steps: Array.isArray(out.chain.steps) ? out.chain.steps : [],
      stopOnError: out.chain.stopOnError !== false
    };
    if (!out.parallel || typeof out.parallel !== "object") out.parallel = { calls: [], as: "results", failFast: true };
    else out.parallel = {
      calls: Array.isArray(out.parallel.calls) ? out.parallel.calls : [],
      as: out.parallel.as || "results",
      failFast: out.parallel.failFast !== false
    };
    out.mode = ["simple","output","chain","parallel"].includes(out.mode) ? out.mode : "simple";
    return out;
  }

  const out = { ...step, mode: "simple" };
  const sc = step.scenario || "";
  const inputs = step.args && typeof step.args === "object" ? step.args : (step.inputs || {});
  out.simple = { scenario: sc, inputs: { ...inputs } };
  out.output = { scenario: sc, inputs: { ...inputs }, as: "result" };
  out.chain = { steps: [], stopOnError: true };
  out.parallel = { calls: [], as: "results", failFast: true };

  delete out.scenario; delete out.args; delete out.inputs;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


export function isReturnNested(params) {
  if (!params || typeof params !== "object") return false;
  const v = params.value; const o = params.object; const c = params.conditional;
  return (v && typeof v === "object" && !Array.isArray(v) && "valueType" in v)
      || (o && typeof o === "object" && !Array.isArray(o) && Array.isArray(o.fields))
      || (c && typeof c === "object" && !Array.isArray(c) && "cond" in c);
}


export function migrateReturnFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isReturnNested(step)) {
    const out = { ...step };
    out.empty = {};
    if (!out.value || typeof out.value !== "object") out.value = JSON.parse(JSON.stringify(RETURN_VALUE_DEFAULTS));
    else out.value = { ...RETURN_VALUE_DEFAULTS, ...out.value };
    if (!out.object || typeof out.object !== "object") out.object = { fields: [] };
    else out.object = { fields: Array.isArray(out.object.fields) ? out.object.fields : [] };
    if (!out.conditional || typeof out.conditional !== "object") {
      out.conditional = {
        cond: RETURN_CONDITIONAL_DEFAULTS.cond,
        then: { valueType: "json", value: {} },
        else: { valueType: "json", value: {} }
      };
    } else {
      out.conditional = {
        cond: out.conditional.cond || "true",
        then: out.conditional.then && typeof out.conditional.then === "object"
          ? { ...RETURN_VALUE_DEFAULTS, ...out.conditional.then }
          : { valueType: "json", value: {} },
        else: out.conditional.else && typeof out.conditional.else === "object"
          ? { ...RETURN_VALUE_DEFAULTS, ...out.conditional.else }
          : { valueType: "json", value: {} }
      };
    }
    out.mode = ["empty","value","object","conditional"].includes(out.mode) ? out.mode : "empty";
    return out;
  }

  const hasValue = step.value !== undefined && step.value !== null;
  const mode = hasValue ? "value" : "empty";
  const out = {
    ...step, mode,
    empty: {},
    value: hasValue
      ? { valueType: detectSetValueType(step.value), value: step.value }
      : JSON.parse(JSON.stringify(RETURN_VALUE_DEFAULTS)),
    object: { fields: [] },
    conditional: {
      cond: RETURN_CONDITIONAL_DEFAULTS.cond,
      then: { valueType: "json", value: {} },
      else: { valueType: "json", value: {} }
    }
  };

  // NOTE (v3.20.2 fix): KHÔNG `delete out.value` ở đây — key `value` vừa là
  // flat payload vừa là tên sub-object nested; literal `value: {...}` ở trên
  // đã override flat scalar qua spread. Xóa sẽ làm mất dữ liệu đã convert.

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


export function isThrowNested(params) {
  if (!params || typeof params !== "object") return false;
  const m = params.message; const s = params.structured; const p = params.preset;
  return (m && typeof m === "object" && !Array.isArray(m))
      || (s && typeof s === "object" && !Array.isArray(s))
      || (p && typeof p === "object" && !Array.isArray(p));
}


export function migrateThrowFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isThrowNested(step)) {
    const out = { ...step };
    if (!out.message || typeof out.message !== "object") out.message = JSON.parse(JSON.stringify(THROW_MESSAGE_DEFAULTS));
    else out.message = { ...THROW_MESSAGE_DEFAULTS, ...out.message };
    if (!out.structured || typeof out.structured !== "object") out.structured = JSON.parse(JSON.stringify(THROW_STRUCTURED_DEFAULTS));
    else out.structured = { ...THROW_STRUCTURED_DEFAULTS, ...out.structured, meta: out.structured.meta || {} };
    if (!out.preset || typeof out.preset !== "object") out.preset = JSON.parse(JSON.stringify(THROW_PRESET_DEFAULTS));
    else out.preset = { ...THROW_PRESET_DEFAULTS, ...out.preset, meta: out.preset.meta || {} };
    out.mode = ["message","structured","preset"].includes(out.mode) ? out.mode : "message";
    return out;
  }

  const out = { ...step, mode: "message" };
  out.message = { error: String(step.error || "Lỗi không xác định") };
  out.structured = JSON.parse(JSON.stringify(THROW_STRUCTURED_DEFAULTS));
  out.preset = JSON.parse(JSON.stringify(THROW_PRESET_DEFAULTS));

  delete out.error;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


export function isTryNested(params) {
  if (!params || typeof params !== "object") return false;
  const s = params.simple; const w = params.withFinally;
  const m = params.multiCatch; const r = params.retryCatch;
  return (s && typeof s === "object" && !Array.isArray(s) && "catchAs" in s)
      || (w && typeof w === "object" && !Array.isArray(w) && "catchAs" in w)
      || (m && typeof m === "object" && !Array.isArray(m) && Array.isArray(m.catchers))
      || (r && typeof r === "object" && !Array.isArray(r) && "catchAs" in r);
}


export function migrateTryFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isTryNested(step)) {
    const out = { ...step };
    if (!out.simple || typeof out.simple !== "object") out.simple = JSON.parse(JSON.stringify(TRY_SIMPLE_DEFAULTS));
    else out.simple = { ...TRY_SIMPLE_DEFAULTS, ...out.simple };
    if (!out.withFinally || typeof out.withFinally !== "object") out.withFinally = JSON.parse(JSON.stringify(TRY_WITH_FINALLY_DEFAULTS));
    else out.withFinally = { ...TRY_WITH_FINALLY_DEFAULTS, ...out.withFinally };
    if (!out.multiCatch || typeof out.multiCatch !== "object") out.multiCatch = { catchers: [] };
    else out.multiCatch = { catchers: Array.isArray(out.multiCatch.catchers) ? out.multiCatch.catchers : [] };
    if (!out.retryCatch || typeof out.retryCatch !== "object") out.retryCatch = JSON.parse(JSON.stringify(TRY_RETRY_CATCH_DEFAULTS));
    else out.retryCatch = { ...TRY_RETRY_CATCH_DEFAULTS, ...out.retryCatch };
    out.mode = ["simple","withFinally","multiCatch","retryCatch"].includes(out.mode) ? out.mode : "simple";
    return out;
  }

  const catchAs = step.catch?.as || step.catchAs || "error";
  const out = {
    ...step, mode: "simple",
    simple: { catchAs },
    withFinally: { catchAs, runFinallyOnSuccess: true },
    multiCatch: { catchers: [] },
    retryCatch: JSON.parse(JSON.stringify(TRY_RETRY_CATCH_DEFAULTS))
  };

  delete out.catch; delete out.catchAs;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


export function isRetryNested(params) {
  if (!params || typeof params !== "object") return false;
  const f = params.fixed; const e = params.exponential;
  const c = params.custom; const u = params.until;
  return (f && typeof f === "object" && !Array.isArray(f) && "times" in f)
      || (e && typeof e === "object" && !Array.isArray(e) && "backoff" in e)
      || (c && typeof c === "object" && !Array.isArray(c) && Array.isArray(c.delays))
      || (u && typeof u === "object" && !Array.isArray(u) && "cond" in u);
}


export function migrateRetryFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isRetryNested(step)) {
    const out = { ...step };
    if (!out.fixed || typeof out.fixed !== "object") out.fixed = JSON.parse(JSON.stringify(RETRY_FIXED_DEFAULTS));
    else out.fixed = { ...RETRY_FIXED_DEFAULTS, ...out.fixed };
    if (!out.exponential || typeof out.exponential !== "object") out.exponential = JSON.parse(JSON.stringify(RETRY_EXPONENTIAL_DEFAULTS));
    else out.exponential = { ...RETRY_EXPONENTIAL_DEFAULTS, ...out.exponential };
    if (!out.custom || typeof out.custom !== "object") out.custom = { delays: [0, 1000, 2000, 5000, 10000], stopOnSuccess: true };
    else out.custom = {
      delays: Array.isArray(out.custom.delays) ? out.custom.delays : [0, 1000, 2000, 5000, 10000],
      stopOnSuccess: out.custom.stopOnSuccess !== false
    };
    if (!out.until || typeof out.until !== "object") out.until = JSON.parse(JSON.stringify(RETRY_UNTIL_DEFAULTS));
    else out.until = { ...RETRY_UNTIL_DEFAULTS, ...out.until };
    out.retryIf = out.retryIf || "";
    out.onRetry = Array.isArray(out.onRetry) ? out.onRetry : [];
    out.mode = ["fixed","exponential","custom","until"].includes(out.mode) ? out.mode : "fixed";
    return out;
  }

  const out = {
    ...step, mode: "fixed",
    fixed: {
      times: Number(step.times) || 3,
      delay: Number(step.delay) || 500
    },
    exponential: {
      times: Number(step.times) || 5,
      baseDelay: Number(step.delay) || 500,
      backoff: Number(step.backoff) || 1.5,
      maxDelay: 30000,
      jitter: 0.2
    },
    custom: { delays: [0, 1000, 2000, 5000, 10000], stopOnSuccess: true },
    until: JSON.parse(JSON.stringify(RETRY_UNTIL_DEFAULTS)),
    retryIf: "",
    onRetry: []
  };

  delete out.times; delete out.delay; delete out.backoff;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ============================================================
// ⭐ v3.16.0 — MIGRATION cho 9 action cuối
// ============================================================

// ─── NAVIGATE ───
export function isNavigateNested(params) {
  if (!params || typeof params !== "object") return false;
  const s = params.simple; const r = params.relative; const h = params.history;
  return (s && typeof s === "object" && !Array.isArray(s) && "url" in s)
      || (r && typeof r === "object" && !Array.isArray(r) && "path" in r)
      || (h && typeof h === "object" && !Array.isArray(h) && "action" in h);
}


export function migrateNavigateFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isNavigateNested(step)) {
    const out = { ...step };
    if (!out.simple || typeof out.simple !== "object") out.simple = JSON.parse(JSON.stringify(NAVIGATE_SIMPLE_DEFAULTS));
    else out.simple = { ...NAVIGATE_SIMPLE_DEFAULTS, ...out.simple };
    if (!out.relative || typeof out.relative !== "object") out.relative = JSON.parse(JSON.stringify(NAVIGATE_RELATIVE_DEFAULTS));
    else out.relative = { ...NAVIGATE_RELATIVE_DEFAULTS, ...out.relative };
    if (!out.history || typeof out.history !== "object") out.history = JSON.parse(JSON.stringify(NAVIGATE_HISTORY_DEFAULTS));
    else out.history = { ...NAVIGATE_HISTORY_DEFAULTS, ...out.history };
    if (!out.waitAfter || typeof out.waitAfter !== "object") {
      out.waitAfter = { kind: "none", time: 0, selector: "", state: "visible", waitUntil: "load", urlPattern: "", method: "any" };
    }
    out.mode = ["simple","relative","history"].includes(out.mode) ? out.mode : "simple";
    return out;
  }

  // Legacy: { url, waitUntil } → simple
  const out = { ...step, mode: "simple" };
  out.simple = {
    url: String(step.url || ""),
    waitUntil: String(step.waitUntil || "load")
  };
  out.relative = JSON.parse(JSON.stringify(NAVIGATE_RELATIVE_DEFAULTS));
  out.history = JSON.parse(JSON.stringify(NAVIGATE_HISTORY_DEFAULTS));
  out.waitAfter = { kind: "none", time: 0, selector: "", state: "visible", waitUntil: "load", urlPattern: "", method: "any" };

  delete out.url; delete out.waitUntil;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ─── SELECT ───
export function isSelectNested(params) {
  if (!params || typeof params !== "object") return false;
  const v = params.value; const l = params.label;
  const oi = params.optionIndex; const m = params.multi;
  return (v && typeof v === "object" && !Array.isArray(v) && "value" in v)
      || (l && typeof l === "object" && !Array.isArray(l) && "label" in l)
      || (oi && typeof oi === "object" && !Array.isArray(oi) && "optionIndex" in oi)
      || (m && typeof m === "object" && !Array.isArray(m) && Array.isArray(m.values));
}


export function migrateSelectFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isSelectNested(step)) {
    const out = { ...step };
    if (!out.value || typeof out.value !== "object") out.value = JSON.parse(JSON.stringify(SELECT_VALUE_DEFAULTS));
    else out.value = { ...SELECT_VALUE_DEFAULTS, ...out.value };
    if (!out.label || typeof out.label !== "object") out.label = JSON.parse(JSON.stringify(SELECT_LABEL_DEFAULTS));
    else out.label = { ...SELECT_LABEL_DEFAULTS, ...out.label };
    if (!out.optionIndex || typeof out.optionIndex !== "object") out.optionIndex = JSON.parse(JSON.stringify(SELECT_OPTION_INDEX_DEFAULTS));
    else out.optionIndex = { ...SELECT_OPTION_INDEX_DEFAULTS, ...out.optionIndex };
    if (!out.multi || typeof out.multi !== "object") out.multi = JSON.parse(JSON.stringify(SELECT_MULTI_DEFAULTS));
    else out.multi = { ...SELECT_MULTI_DEFAULTS, ...out.multi, values: Array.isArray(out.multi.values) ? out.multi.values : [] };
    out.mode = ["value","label","optionIndex","multi"].includes(out.mode) ? out.mode : "value";
    return out;
  }

  // Legacy: { selector, index, value } → value mode
  const out = { ...step, mode: "value" };
  const base = {
    selector: String(step.selector || ""),
    index: Number(step.index) || 1
  };
  out.value = { ...base, value: step.value != null ? step.value : "" };
  out.label = { ...base, label: "" };
  out.optionIndex = { ...base, optionIndex: 0 };
  out.multi = { ...base, values: [] };

  // NOTE (v3.20.2 fix): giữ `out.value` — nó là sub-object vừa convert
  // (flat scalar đã bị override). Chỉ xóa key flat-only selector/index.
  delete out.selector; delete out.index;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ─── CHECK ───
export function isCheckNested(params) {
  if (!params || typeof params !== "object") return false;
  const s = params.simple; const g = params.group;
  return (s && typeof s === "object" && !Array.isArray(s) && "action" in s)
      || (g && typeof g === "object" && !Array.isArray(g) && Array.isArray(g.checkboxes));
}


export function migrateCheckFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isCheckNested(step)) {
    const out = { ...step };
    if (!out.simple || typeof out.simple !== "object") out.simple = JSON.parse(JSON.stringify(CHECK_SIMPLE_DEFAULTS));
    else out.simple = { ...CHECK_SIMPLE_DEFAULTS, ...out.simple };
    if (!out.group || typeof out.group !== "object") out.group = { checkboxes: [] };
    else out.group = { checkboxes: Array.isArray(out.group.checkboxes) ? out.group.checkboxes : [] };
    out.mode = ["simple","group"].includes(out.mode) ? out.mode : "simple";
    return out;
  }

  // Legacy: { selector, index, value: bool } → simple với action = check/uncheck
  const boolVal = step.value;
  let action = "check";
  if (boolVal === false || boolVal === "false" || boolVal === 0 || boolVal === "0") action = "uncheck";
  else if (boolVal === "toggle") action = "toggle";

  const out = { ...step, mode: "simple" };
  out.simple = {
    selector: String(step.selector || ""),
    index: Number(step.index) || 1,
    action
  };
  out.group = { checkboxes: [] };

  delete out.selector; delete out.index; delete out.value;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ─── HOVER ───
export function isHoverNested(params) {
  if (!params || typeof params !== "object") return false;
  const s = params.simple; const c = params.conditional;
  return (s && typeof s === "object" && !Array.isArray(s) && "selector" in s)
      || (c && typeof c === "object" && !Array.isArray(c) && "preCondition" in c);
}


export function migrateHoverFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isHoverNested(step)) {
    const out = { ...step };
    if (!out.simple || typeof out.simple !== "object") out.simple = JSON.parse(JSON.stringify(HOVER_SIMPLE_DEFAULTS));
    else out.simple = { ...HOVER_SIMPLE_DEFAULTS, ...out.simple };
    if (!out.conditional || typeof out.conditional !== "object") out.conditional = JSON.parse(JSON.stringify(HOVER_CONDITIONAL_DEFAULTS));
    else {
      out.conditional = { ...HOVER_CONDITIONAL_DEFAULTS, ...out.conditional };
      if (!out.conditional.preCondition || typeof out.conditional.preCondition !== "object") {
        out.conditional.preCondition = { state: "visible", textMatch: "" };
      }
      if (!out.conditional.waitAfter || typeof out.conditional.waitAfter !== "object") {
        out.conditional.waitAfter = { kind: "none", time: 0, selector: "", state: "visible", waitUntil: "load", urlPattern: "", method: "any" };
      }
    }
    if (!out.sequence || typeof out.sequence !== "object" || Array.isArray(out.sequence)) {
      out.sequence = { items: [] };
    } else {
      out.sequence = { items: Array.isArray(out.sequence.items) ? out.sequence.items : [] };
    }
    out.mode = ["simple","conditional","sequence"].includes(out.mode) ? out.mode : "simple";
    return out;
  }

  // Legacy: { selector, index } → simple
  const out = { ...step, mode: "simple" };
  const base = {
    selector: String(step.selector || ""),
    index: Number(step.index) || 1
  };
  out.simple = { ...base };
  out.conditional = {
    ...base,
    preCondition: { state: "visible", textMatch: "" },
    waitAfter: { kind: "none", time: 0, selector: "", state: "visible", waitUntil: "load", urlPattern: "", method: "any" }
  };
  out.sequence = { items: [] };

  delete out.selector; delete out.index;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ─── SCROLL ───
export function isScrollNested(params) {
  if (!params || typeof params !== "object") return false;
  const e = params.element; const p = params.page; const inf = params.infinite;
  return (e && typeof e === "object" && !Array.isArray(e) && "to" in e)
      || (p && typeof p === "object" && !Array.isArray(p) && "action" in p)
      || (inf && typeof inf === "object" && !Array.isArray(inf) && "maxScrolls" in inf);
}


export function migrateScrollFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isScrollNested(step)) {
    const out = { ...step };
    if (!out.element || typeof out.element !== "object") out.element = JSON.parse(JSON.stringify(SCROLL_ELEMENT_DEFAULTS));
    else out.element = { ...SCROLL_ELEMENT_DEFAULTS, ...out.element };
    if (!out.page || typeof out.page !== "object") out.page = JSON.parse(JSON.stringify(SCROLL_PAGE_DEFAULTS));
    else out.page = { ...SCROLL_PAGE_DEFAULTS, ...out.page };
    if (!out.infinite || typeof out.infinite !== "object") out.infinite = JSON.parse(JSON.stringify(SCROLL_INFINITE_DEFAULTS));
    else out.infinite = { ...SCROLL_INFINITE_DEFAULTS, ...out.infinite };
    out.mode = ["element","page","infinite"].includes(out.mode) ? out.mode : "element";
    return out;
  }

  // Legacy: { selector, index, opt: { to, smooth } } → element mode
  const opt = step.opt && typeof step.opt === "object" ? step.opt : {};
  const to = opt.to || step.to || "center";
  const behavior = (opt.smooth === true || step.smooth === true) ? "smooth" : "instant";

  const out = { ...step, mode: "element" };
  out.element = {
    selector: String(step.selector || ""),
    index: Number(step.index) || 1,
    to,
    behavior
  };
  out.page = JSON.parse(JSON.stringify(SCROLL_PAGE_DEFAULTS));
  out.infinite = JSON.parse(JSON.stringify(SCROLL_INFINITE_DEFAULTS));

  delete out.selector; delete out.index; delete out.to; delete out.smooth; delete out.opt;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ─── UPLOAD ───
export function isUploadNested(params) {
  if (!params || typeof params !== "object") return false;
  const f = params.file; const m = params.multi; const b = params.base64;
  return (f && typeof f === "object" && !Array.isArray(f) && "path" in f)
      || (m && typeof m === "object" && !Array.isArray(m) && Array.isArray(m.paths))
      || (b && typeof b === "object" && !Array.isArray(b) && "base64" in b);
}


export function migrateUploadFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isUploadNested(step)) {
    const out = { ...step };
    if (!out.file || typeof out.file !== "object") out.file = JSON.parse(JSON.stringify(UPLOAD_FILE_DEFAULTS));
    else out.file = { ...UPLOAD_FILE_DEFAULTS, ...out.file };
    if (!out.multi || typeof out.multi !== "object") out.multi = JSON.parse(JSON.stringify(UPLOAD_MULTI_DEFAULTS));
    else out.multi = { ...UPLOAD_MULTI_DEFAULTS, ...out.multi, paths: Array.isArray(out.multi.paths) ? out.multi.paths : [] };
    if (!out.base64 || typeof out.base64 !== "object") out.base64 = JSON.parse(JSON.stringify(UPLOAD_BASE64_DEFAULTS));
    else out.base64 = { ...UPLOAD_BASE64_DEFAULTS, ...out.base64 };
    out.mode = ["file","multi","base64"].includes(out.mode) ? out.mode : "file";
    return out;
  }

  // Legacy: { selector, index, path } → file mode
  const out = { ...step, mode: "file" };
  const base = {
    selector: String(step.selector || ""),
    index: Number(step.index) || 1
  };
  out.file = { ...base, path: String(step.path || "") };
  out.multi = { ...base, paths: [] };
  out.base64 = { ...base, filename: "", mime: "application/octet-stream", base64: "" };

  delete out.selector; delete out.index; delete out.path;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ─── SCREENSHOT ───
export function isScreenshotNested(params) {
  if (!params || typeof params !== "object") return false;
  const v = params.viewport; const fp = params.fullpage;
  const e = params.element; const r = params.region;
  return (v && typeof v === "object" && !Array.isArray(v) && "as" in v)
      || (fp && typeof fp === "object" && !Array.isArray(fp) && "as" in fp)
      || (e && typeof e === "object" && !Array.isArray(e) && "selector" in e)
      || (r && typeof r === "object" && !Array.isArray(r) && "w" in r);
}


export function migrateScreenshotFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isScreenshotNested(step)) {
    const out = { ...step };
    if (!out.viewport || typeof out.viewport !== "object") out.viewport = JSON.parse(JSON.stringify(SCREENSHOT_VIEWPORT_DEFAULTS));
    else out.viewport = { ...SCREENSHOT_VIEWPORT_DEFAULTS, ...out.viewport };
    if (!out.fullpage || typeof out.fullpage !== "object") out.fullpage = JSON.parse(JSON.stringify(SCREENSHOT_FULLPAGE_DEFAULTS));
    else out.fullpage = { ...SCREENSHOT_FULLPAGE_DEFAULTS, ...out.fullpage };
    if (!out.element || typeof out.element !== "object") out.element = JSON.parse(JSON.stringify(SCREENSHOT_ELEMENT_DEFAULTS));
    else out.element = { ...SCREENSHOT_ELEMENT_DEFAULTS, ...out.element };
    if (!out.region || typeof out.region !== "object") out.region = JSON.parse(JSON.stringify(SCREENSHOT_REGION_DEFAULTS));
    else out.region = { ...SCREENSHOT_REGION_DEFAULTS, ...out.region };
    if (!out.sequence || typeof out.sequence !== "object" || Array.isArray(out.sequence)) {
      out.sequence = { items: [] };
    } else {
      out.sequence = { items: Array.isArray(out.sequence.items) ? out.sequence.items : [] };
    }
    out.mode = ["viewport","fullpage","element","region","sequence"].includes(out.mode) ? out.mode : "viewport";
    return out;
  }

  // Legacy: { as, fullPage, selector }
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
  out.element = { selector, index: Number(step.index) || 1, as: asName, format, quality };
  out.region = { ...SCREENSHOT_REGION_DEFAULTS, as: asName, format, quality };
  out.sequence = { items: [] };

  // NOTE (v3.20.2 fix): giữ `out.fullpage` (sub-object vừa build từ flat
  // fullPage/fullpage). Chỉ xóa key flat-only (as/fullPage/selector/...).
  delete out.as; delete out.fullPage;
  delete out.selector; delete out.index; delete out.format; delete out.quality;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ─── SLEEP ───
export function isSleepNested(params) {
  if (!params || typeof params !== "object") return false;
  const f = params.fixed; const r = params.random; const u = params.until;
  return (f && typeof f === "object" && !Array.isArray(f) && "ms" in f)
      || (r && typeof r === "object" && !Array.isArray(r) && "min" in r)
      || (u && typeof u === "object" && !Array.isArray(u) && "cond" in u);
}


export function migrateSleepFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isSleepNested(step)) {
    const out = { ...step };
    if (!out.fixed || typeof out.fixed !== "object") out.fixed = JSON.parse(JSON.stringify(SLEEP_FIXED_DEFAULTS));
    else out.fixed = { ...SLEEP_FIXED_DEFAULTS, ...out.fixed };
    if (!out.random || typeof out.random !== "object") out.random = JSON.parse(JSON.stringify(SLEEP_RANDOM_DEFAULTS));
    else out.random = { ...SLEEP_RANDOM_DEFAULTS, ...out.random };
    if (!out.until || typeof out.until !== "object") out.until = JSON.parse(JSON.stringify(SLEEP_UNTIL_DEFAULTS));
    else out.until = { ...SLEEP_UNTIL_DEFAULTS, ...out.until };
    out.mode = ["fixed","random","until"].includes(out.mode) ? out.mode : "fixed";
    return out;
  }

  // Legacy: { ms } → fixed mode
  const out = { ...step, mode: "fixed" };
  out.fixed = { ms: Number(step.ms) || 1000 };
  out.random = JSON.parse(JSON.stringify(SLEEP_RANDOM_DEFAULTS));
  out.until = JSON.parse(JSON.stringify(SLEEP_UNTIL_DEFAULTS));

  delete out.ms;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ─── LOG ───
export function isLogNested(params) {
  if (!params || typeof params !== "object") return false;
  const m = params.message; const s = params.structured; const t = params.table;
  return (m && typeof m === "object" && !Array.isArray(m) && "message" in m)
      || (s && typeof s === "object" && !Array.isArray(s) && "data" in s)
      || (t && typeof t === "object" && !Array.isArray(t) && Array.isArray(t.data));
}


export function migrateLogFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isLogNested(step)) {
    const out = { ...step };
    if (!out.message || typeof out.message !== "object") out.message = JSON.parse(JSON.stringify(LOG_MESSAGE_DEFAULTS));
    else out.message = { ...LOG_MESSAGE_DEFAULTS, ...out.message };
    if (!out.structured || typeof out.structured !== "object") out.structured = JSON.parse(JSON.stringify(LOG_STRUCTURED_DEFAULTS));
    else out.structured = { ...LOG_STRUCTURED_DEFAULTS, ...out.structured, data: out.structured.data || {} };
    if (!out.table || typeof out.table !== "object") out.table = JSON.parse(JSON.stringify(LOG_TABLE_DEFAULTS));
    else out.table = { ...LOG_TABLE_DEFAULTS, ...out.table, data: Array.isArray(out.table.data) ? out.table.data : [] };
    out.mode = ["message","structured","table"].includes(out.mode) ? out.mode : "message";
    return out;
  }

  // Legacy: { level, message } → message mode
  const out = { ...step, mode: "message" };
  out.message = {
    level: String(step.level || "info"),
    message: String(step.message || "")
  };
  out.structured = JSON.parse(JSON.stringify(LOG_STRUCTURED_DEFAULTS));
  out.table = JSON.parse(JSON.stringify(LOG_TABLE_DEFAULTS));

  // NOTE (v3.20.2 fix): giữ `out.message` (sub-object vừa convert từ flat
  // level/message). Chỉ xóa key flat-only `level`.
  delete out.level;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ============================================================
// ⭐ v3.112.0 — MIGRATION cho SCRIPT (JS/TS/App)
// ============================================================
export function isScriptNested(params) {
  if (!params || typeof params !== "object") return false;
  const j = params.js; const t = params.ts; const a = params.app;
  return (j && typeof j === "object" && !Array.isArray(j) && "code" in j)
      || (t && typeof t === "object" && !Array.isArray(t) && "code" in t)
      || (a && typeof a === "object" && !Array.isArray(a) && "html" in a);
}


export function migrateScriptFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isScriptNested(step)) {
    const out = { ...step };
    if (!out.js || typeof out.js !== "object") out.js = JSON.parse(JSON.stringify(SCRIPT_JS_DEFAULTS));
    else out.js = { ...SCRIPT_JS_DEFAULTS, ...out.js };
    if (!out.ts || typeof out.ts !== "object") out.ts = JSON.parse(JSON.stringify(SCRIPT_TS_DEFAULTS));
    else out.ts = { ...SCRIPT_TS_DEFAULTS, ...out.ts };
    if (!out.app || typeof out.app !== "object") out.app = JSON.parse(JSON.stringify(SCRIPT_APP_DEFAULTS));
    else out.app = { ...SCRIPT_APP_DEFAULTS, ...out.app };
    out.mode = ["js", "ts", "app"].includes(out.mode) ? out.mode : "js";
    return out;
  }

  // Legacy: { code, args, as, await, world, timeout } → js mode
  const out = { ...step, mode: "js" };
  out.js = {
    ...SCRIPT_JS_DEFAULTS,
    code: String(step.code || ""),
    args: step.args !== undefined ? step.args : SCRIPT_JS_DEFAULTS.args,
    as: step.as !== undefined ? step.as : SCRIPT_JS_DEFAULTS.as,
    await: step.await !== undefined ? !!step.await : SCRIPT_JS_DEFAULTS.await,
    world: step.world !== undefined ? step.world : SCRIPT_JS_DEFAULTS.world,
  };
  if (step.timeout !== undefined) out.js.timeout = step.timeout;
  out.ts = JSON.parse(JSON.stringify(SCRIPT_TS_DEFAULTS));
  out.app = JSON.parse(JSON.stringify(SCRIPT_APP_DEFAULTS));

  delete out.code; delete out.args; delete out.as;
  delete out.await; delete out.world; delete out.timeout;

  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }
  return out;
}


// ============================================================
// ⭐ v3.17.0 — MIGRATION cho DIALOG
// ============================================================
export function isDialogNested(params) {
  if (!params || typeof params !== "object") return false;
  const MODES = ["notify", "alert", "confirm", "prompt", "custom"];
  for (const m of MODES) {
    const sub = params[m];
    if (sub && typeof sub === "object" && !Array.isArray(sub)) return true;
  }
  return false;
}


export function migrateDialogFlatToNested(step) {
  if (!step || typeof step !== "object") return step;

  if (isDialogNested(step)) {
    const out = { ...step };

    // ─── Shared (top-level) ───
    if (out.surface === undefined) out.surface = "page";
    if (out.timeout === undefined) out.timeout = 60000;
    if (out.as === undefined) out.as = "dialogResult";
    if (out.asAction === undefined) out.asAction = "dialogAction";
    if (out.defaultValue === undefined) out.defaultValue = null;

    // ─── notify ───
    if (!out.notify || typeof out.notify !== "object" || Array.isArray(out.notify)) {
      out.notify = JSON.parse(JSON.stringify(DIALOG_NOTIFY_DEFAULTS));
    } else {
      out.notify = { ...DIALOG_NOTIFY_DEFAULTS, ...out.notify };
      if (!Array.isArray(out.notify.actions)) out.notify.actions = [];
    }

    // ─── alert ───
    if (!out.alert || typeof out.alert !== "object" || Array.isArray(out.alert)) {
      out.alert = JSON.parse(JSON.stringify(DIALOG_ALERT_DEFAULTS));
    } else {
      out.alert = { ...DIALOG_ALERT_DEFAULTS, ...out.alert };
    }

    // ─── confirm ───
    if (!out.confirm || typeof out.confirm !== "object" || Array.isArray(out.confirm)) {
      out.confirm = JSON.parse(JSON.stringify(DIALOG_CONFIRM_DEFAULTS));
    } else {
      out.confirm = { ...DIALOG_CONFIRM_DEFAULTS, ...out.confirm };
    }

    // ─── prompt ───
    if (!out.prompt || typeof out.prompt !== "object" || Array.isArray(out.prompt)) {
      out.prompt = JSON.parse(JSON.stringify(DIALOG_PROMPT_DEFAULTS));
    } else {
      out.prompt = { ...DIALOG_PROMPT_DEFAULTS, ...out.prompt };
      out.prompt.password = out.prompt.password === true;
    }

    // ─── custom ───
    if (!out.custom || typeof out.custom !== "object" || Array.isArray(out.custom)) {
      out.custom = JSON.parse(JSON.stringify(DIALOG_CUSTOM_DEFAULTS));
    } else {
      out.custom = { ...DIALOG_CUSTOM_DEFAULTS, ...out.custom };
      if (!Array.isArray(out.custom.buttons)) out.custom.buttons = [];
      if (!out.custom.input || typeof out.custom.input !== "object" || Array.isArray(out.custom.input)) {
        out.custom.input = { ...DIALOG_INPUT_DEFAULTS };
      } else {
        out.custom.input = { ...DIALOG_INPUT_DEFAULTS, ...out.custom.input };
        out.custom.input.password = out.custom.input.password === true;
        out.custom.input.enabled = out.custom.input.enabled === true;
      }
      out.custom.closeOnEsc = out.custom.closeOnEsc !== false;
    }

    // ─── mode validation ───
    const validModes = DIALOG_MODES.map(m => m.value);
    out.mode = validModes.includes(out.mode) ? out.mode : "alert";

    return out;
  }

  // ─── Flat → Nested ───
  const validModes = DIALOG_MODES.map(m => m.value);
  const mode = validModes.includes(step.mode) ? step.mode : "alert";
  const out = { ...step, mode };

  // Shared
  out.surface = step.surface || "page";
  out.timeout = Number.isFinite(Number(step.timeout)) ? Number(step.timeout) : 60000;
  out.as = step.as || "dialogResult";
  out.asAction = step.asAction || "dialogAction";
  out.defaultValue = step.defaultValue !== undefined ? step.defaultValue : null;

  // Common UI fields carried from flat
  const commonFields = {
    title: String(step.title || ""),
    message: String(step.message || ""),
    icon: String(step.icon || "")
  };

  // Per-mode
  out.notify = {
    ...DIALOG_NOTIFY_DEFAULTS,
    ...commonFields,
    kind: ["ok","info","warn","error","busy"].includes(step.kind) ? step.kind : "info",
    duration: Number.isFinite(Number(step.duration)) ? Number(step.duration) : 5000,
    actions: Array.isArray(step.actions) ? step.actions : []
  };

  out.alert = {
    ...DIALOG_ALERT_DEFAULTS,
    ...commonFields,
    okLabel: String(step.okLabel || "OK")
  };

  out.confirm = {
    ...DIALOG_CONFIRM_DEFAULTS,
    ...commonFields,
    okLabel: String(step.okLabel || "Đồng ý"),
    cancelLabel: String(step.cancelLabel || "Hủy"),
    okKind: step.okKind === "danger" ? "danger" : "ok",
    cancelKind: "cancel"
  };

  out.prompt = {
    ...DIALOG_PROMPT_DEFAULTS,
    ...commonFields,
    placeholder: String(step.placeholder || ""),
    initialValue: String(step.initialValue || ""),
    password: step.password === true,
    okLabel: String(step.okLabel || "Đồng ý"),
    cancelLabel: String(step.cancelLabel || "Hủy")
  };

  out.custom = JSON.parse(JSON.stringify(DIALOG_CUSTOM_DEFAULTS));
  out.custom.title = commonFields.title;
  out.custom.message = commonFields.message;
  out.custom.icon = commonFields.icon;

  // Advanced fields
  for (const f of ADVANCED_FIELDS) {
    if (out[f.key] === undefined) {
      if (step[f.key] !== undefined) out[f.key] = step[f.key];
      else if (f.default !== undefined) out[f.key] = f.default;
    }
  }

  // Remove flat fields
  delete out.kind;
  delete out.title;
  delete out.message;
  delete out.icon;
  delete out.duration;
  delete out.okLabel;
  delete out.cancelLabel;
  delete out.placeholder;
  delete out.initialValue;
  delete out.password;

  return out;
}


// ============================================================
// ⭐ v3.20.1 — GENERIC MIGRATION REGISTRY (table-driven)
// Contract: { isNested(params)->bool, migrate(step)->step }.
// Thêm type mới CHỈ cần thêm 1 dòng ở đây, không sửa dispatcher.
// ============================================================
export const MIGRATE_REGISTRY = {
  click:      { isNested: isClickNested,      migrate: migrateClickFlatToNested },
  input:      { isNested: isInputNested,      migrate: migrateInputFlatToNested },
  forEach:    { isNested: isForEachNested,    migrate: migrateForEachFlatToNested },
  while:      { isNested: isWhileNested,      migrate: migrateWhileFlatToNested },
  break:      { isNested: isBreakNested,      migrate: migrateBreakFlatToNested },
  continue:   { isNested: isContinueNested,   migrate: migrateContinueFlatToNested },
  call:       { isNested: isCallNested,       migrate: migrateCallFlatToNested },
  return:     { isNested: isReturnNested,     migrate: migrateReturnFlatToNested },
  throw:      { isNested: isThrowNested,      migrate: migrateThrowFlatToNested },
  try:        { isNested: isTryNested,        migrate: migrateTryFlatToNested },
  retry:      { isNested: isRetryNested,      migrate: migrateRetryFlatToNested },
  navigate:   { isNested: isNavigateNested,   migrate: migrateNavigateFlatToNested },
  select:     { isNested: isSelectNested,     migrate: migrateSelectFlatToNested },
  check:      { isNested: isCheckNested,      migrate: migrateCheckFlatToNested },
  hover:      { isNested: isHoverNested,      migrate: migrateHoverFlatToNested },
  scroll:     { isNested: isScrollNested,     migrate: migrateScrollFlatToNested },
  upload:     { isNested: isUploadNested,     migrate: migrateUploadFlatToNested },
  screenshot: { isNested: isScreenshotNested, migrate: migrateScreenshotFlatToNested },
  sleep:      { isNested: isSleepNested,      migrate: migrateSleepFlatToNested },
  log:        { isNested: isLogNested,        migrate: migrateLogFlatToNested },
  script:     { isNested: isScriptNested,     migrate: migrateScriptFlatToNested },
  dialog:     { isNested: isDialogNested,     migrate: migrateDialogFlatToNested },
};


/**
 * Kiểm tra 1 step đã ở nested shape chưa (generic).
 * Type không có trong registry (if/set/math/table/...) → coi như đã nested.
 */
export function isNestedStep(step) {
  if (!step || typeof step !== "object") return true;
  const entry = MIGRATE_REGISTRY[step.type];
  if (!entry) return true;
  try { return entry.isNested(step); }
  catch { return false; }
}


/**
 * Migrate 1 step flat → nested (generic, idempotent).
 * Type không có trong registry → trả về nguyên object.
 */
export function migrateFlatToNested(step) {
  if (!step || typeof step !== "object") return step;
  const entry = MIGRATE_REGISTRY[step.type];
  if (!entry) return step;
  return entry.migrate(step);
}
