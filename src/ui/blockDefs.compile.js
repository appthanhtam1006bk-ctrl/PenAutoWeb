// ============================================================
// PenAutoWeb — BlockDefs · Factory + Compile/Decompile
// ⭐ v3.20.1 (P5 refactor master) — tách từ src/ui/blockDefs.js.
// createBlock/compile*/decompile* (dùng makeDefaultWorkbook từ workbookHelpers).
//   · src/ui/blockDefs.js facade re-export → mọi importer không đổi.
// ============================================================

import { detectSetValueType, getNested, makeId, setNested } from "./blockDefs.helpers.js";
import { ADVANCED_FIELDS, BLOCK_DEFS, BREAK_CONDITIONAL_DEFAULTS, BREAK_DEFAULTS, CALL_DEFAULTS, CALL_OUTPUT_DEFAULTS, CALL_SIMPLE_DEFAULTS, CHECK_DEFAULTS, CHECK_SIMPLE_DEFAULTS, CLICK_CONDITIONAL_DEFAULTS, CLICK_DEFAULTS, CLICK_SIMPLE_DEFAULTS, CONTINUE_CONDITIONAL_DEFAULTS, CONTINUE_DEFAULTS, DIALOG_DEFAULTS, EXTRACT_BINDING_DEFAULTS, FOREACH_ARRAY_DEFAULTS, FOREACH_DEFAULTS, FOREACH_OBJECT_DEFAULTS, FOREACH_RANGE_DEFAULTS, FOREACH_TIMES_DEFAULTS, HOVER_CONDITIONAL_DEFAULTS, HOVER_DEFAULTS, HOVER_SIMPLE_DEFAULTS, IF_DEFAULTS, INPUT_DEFAULTS, INPUT_MIXED_DEFAULTS, INPUT_TEXT_DEFAULTS, LOG_DEFAULTS, LOG_MESSAGE_DEFAULTS, LOG_STRUCTURED_DEFAULTS, LOG_TABLE_DEFAULTS, MATH_DEFAULTS, NAVIGATE_DEFAULTS, NAVIGATE_HISTORY_DEFAULTS, NAVIGATE_RELATIVE_DEFAULTS, NAVIGATE_SIMPLE_DEFAULTS, READ_BINDING_DEFAULTS, RETRY_DEFAULTS, RETRY_EXPONENTIAL_DEFAULTS, RETRY_FIXED_DEFAULTS, RETRY_UNTIL_DEFAULTS, RETURN_CONDITIONAL_DEFAULTS, RETURN_DEFAULTS, RETURN_VALUE_DEFAULTS, SCREENSHOT_DEFAULTS, SCREENSHOT_ELEMENT_DEFAULTS, SCREENSHOT_FULLPAGE_DEFAULTS, SCREENSHOT_REGION_DEFAULTS, SCREENSHOT_VIEWPORT_DEFAULTS, SCROLL_DEFAULTS, SCROLL_ELEMENT_DEFAULTS, SCROLL_INFINITE_DEFAULTS, SCROLL_PAGE_DEFAULTS, SELECT_DEFAULTS, SELECT_LABEL_DEFAULTS, SELECT_MULTI_DEFAULTS, SELECT_OPTION_INDEX_DEFAULTS, SELECT_VALUE_DEFAULTS, SET_DEFAULTS, SLEEP_DEFAULTS, SLEEP_FIXED_DEFAULTS, SLEEP_RANDOM_DEFAULTS, SLEEP_UNTIL_DEFAULTS, TABLE_ADVANCED_DEFAULTS, THROW_DEFAULTS, THROW_MESSAGE_DEFAULTS, THROW_PRESET_DEFAULTS, THROW_STRUCTURED_DEFAULTS, TRY_DEFAULTS, TRY_RETRY_CATCH_DEFAULTS, TRY_SIMPLE_DEFAULTS, TRY_WITH_FINALLY_DEFAULTS, UPLOAD_BASE64_DEFAULTS, UPLOAD_DEFAULTS, UPLOAD_FILE_DEFAULTS, UPLOAD_MULTI_DEFAULTS, WAIT_DEFAULTS, WHILE_CONDITION_DEFAULTS, WHILE_DEFAULTS, WHILE_DOWHILE_DEFAULTS, WHILE_UNTIL_DEFAULTS, WRITE_BINDING_DEFAULTS } from "./blockDefs.defaults.js";
import { makeDefaultWorkbook } from "./workbookHelpers.js";
import { migrateBreakFlatToNested, migrateCallFlatToNested, migrateCheckFlatToNested, migrateClickFlatToNested, migrateContinueFlatToNested, migrateDialogFlatToNested, migrateForEachFlatToNested, migrateHoverFlatToNested, migrateInputFlatToNested, migrateLogFlatToNested, migrateNavigateFlatToNested, migrateReturnFlatToNested, migrateScreenshotFlatToNested, migrateScrollFlatToNested, migrateSelectFlatToNested, migrateSleepFlatToNested, migrateThrowFlatToNested, migrateUploadFlatToNested, migrateWhileFlatToNested } from "./blockDefs.migrate.js";


// ============================================================
// EXTRACT — LEGACY MIGRATION
// ============================================================
function legacyExtractToBinding(step) {
  let mode = "text";
  if (step.multi) mode = "list";
  else if (step.opt?.attr) mode = "attr";

  const transforms = [];
  if (step.trim !== false && (mode === "text" || mode === "attr")) {
    transforms.push({ type: "trim" });
  }
  if (step.opt?.regex) {
    transforms.push({ type: "regex", pattern: String(step.opt.regex), group: 1, flags: "" });
  }

  return {
    id: makeId("x"), enabled: true,
    name: step.as || "extract", as: step.as || "data",
    mode, selector: step.selector || "",
    index: Number(step.index) || 1, indexMode: "first",
    attr: step.opt?.attr || "",
    htmlType: "inner", cssProp: "",
    listObjectMode: false, listFields: [],
    tableOptions: { ...EXTRACT_BINDING_DEFAULTS.tableOptions },
    formOptions: { ...EXTRACT_BINDING_DEFAULTS.formOptions },
    metaFields: [...EXTRACT_BINDING_DEFAULTS.metaFields],
    transforms,
    defaultValue: step.defaultValue ?? null,
    required: false
  };
}


// ============================================================
// IF — LEGACY MIGRATION
// ============================================================
function migrateIfStep(block, step) {
  const hasBranches = Array.isArray(step.branches) && step.branches.length > 0;
  const isLegacy = !hasBranches && (step.then || step.else || step.cond);

  block.containers = block.containers || {};

  if (isLegacy) {
    const cond = typeof step.cond === "string" ? step.cond : "true";
    const thenArr = Array.isArray(step.then) ? step.then : [];
    const elseArr = Array.isArray(step.else) ? step.else : [];

    block.params.condMode = "expression";
    block.params.cond = cond;
    block.params.condVisual = { logic: "and", rows: [] };
    block.params.condPreset = { type: "", params: {} };
    block.params.branches = [{ id: makeId("br"), cond }];

    block.containers["branches.0.do"] = thenArr.map(decompileStep);
    block.containers["default"] = elseArr.map(decompileStep);
    return;
  }

  const branchesRaw = Array.isArray(step.branches) ? step.branches : [];
  const defaultArr = Array.isArray(step.default) ? step.default : [];

  block.params.condMode = typeof step.condMode === "string" ? step.condMode : "expression";
  block.params.condVisual = (step.condVisual && typeof step.condVisual === "object")
    ? { logic: step.condVisual.logic || "and", rows: Array.isArray(step.condVisual.rows) ? step.condVisual.rows : [] }
    : { logic: "and", rows: [] };
  block.params.condPreset = (step.condPreset && typeof step.condPreset === "object")
    ? { type: step.condPreset.type || "", params: step.condPreset.params || {} }
    : { type: "", params: {} };

  block.params.branches = branchesRaw.map((br) => ({
    id: br.id || makeId("br"),
    cond: typeof br.cond === "string" ? br.cond : "true"
  }));

  if (block.params.branches.length > 0) block.params.cond = block.params.branches[0].cond;
  else block.params.cond = typeof step.cond === "string" ? step.cond : "true";

  branchesRaw.forEach((br, i) => {
    const cp = `branches.${i}.do`;
    const doArr = Array.isArray(br.do) ? br.do : [];
    block.containers[cp] = doArr.map(decompileStep);
  });
  block.containers["default"] = defaultArr.map(decompileStep);
}


// ============================================================
// SWITCH → IF MIGRATION
// ============================================================
function decompileSwitchToIf(step) {
  const expr = typeof step.expr === "string" ? step.expr.trim() : "{{ value }}";
  const cases = Array.isArray(step.cases) ? step.cases : [];
  const defaultArr = Array.isArray(step.default) ? step.default : [];

  const b = {
    id: makeId("b"), type: "if",
    params: {
      condMode: "expression", cond: "true",
      condVisual: { logic: "and", rows: [] },
      condPreset: { type: "", params: {} },
      branches: []
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };

  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }

  const exprInner = expr.replace(/^\{\{\s*|\s*\}\}$/g, "").trim() || "value";

  cases.forEach((c, i) => {
    const match = c?.match;
    let cond;
    if (typeof match === "string") {
      const m = match.trim();
      if (m.startsWith("{{") && m.endsWith("}}")) cond = m;
      else {
        const isNum = /^-?\d+(\.\d+)?$/.test(m);
        const isBool = m === "true" || m === "false";
        const isNull = m === "null" || m === "undefined";
        let rhs;
        if (isNum || isBool || isNull) rhs = m;
        else rhs = JSON.stringify(m);
        cond = `{{ ${exprInner} === ${rhs} }}`;
      }
    } else if (match != null) {
      const str = String(match);
      const isNum = /^-?\d+(\.\d+)?$/.test(str);
      const isBool = str === "true" || str === "false";
      let rhs;
      if (isNum || isBool) rhs = str;
      else rhs = JSON.stringify(str);
      cond = `{{ ${exprInner} === ${rhs} }}`;
    } else cond = "{{ true }}";

    b.params.branches.push({ id: makeId("br"), cond });
    const doArr = Array.isArray(c?.do) ? c.do : [];
    b.containers[`branches.${i}.do`] = doArr.map(decompileStep);
  });

  if (b.params.branches.length > 0) b.params.cond = b.params.branches[0].cond;
  b.containers["default"] = defaultArr.map(decompileStep);
  return b;
}


// ============================================================
// WAIT* → WAIT MASTER MIGRATION
// ============================================================
function decompileWaitToMaster(step) {
  const modeMap = { waitFor: "element", waitNav: "nav", waitNet: "net", waitAny: "any" };
  const mode = modeMap[step.type];
  if (!mode) return null;

  const b = {
    id: makeId("b"), type: "wait",
    params: {
      mode, selector: "", index: 1, state: "visible",
      waitUntil: "load", urlPattern: "", method: "any", statusCode: "",
      selectors: [], interval: 150, requireVisible: true, strategy: "first",
      as: "matched", asLabel: "matchedLabel", defaultValue: null,
      timeout: mode === "nav" ? 30000 : 10000
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };

  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }

  if (step.timeout !== undefined) b.params.timeout = Number(step.timeout) || 10000;

  if (mode === "element") {
    b.params.selector = step.selector || "";
    b.params.index = Number(step.index) || 1;
    b.params.state = step.state || "visible";
  } else if (mode === "nav") {
    b.params.waitUntil = step.waitUntil || "load";
  } else if (mode === "net") {
    b.params.urlPattern = step.urlPattern || "";
    b.params.method = step.method || "any";
    b.params.statusCode = step.statusCode || "";
  } else if (mode === "any") {
    const sels = Array.isArray(step.selectors) ? step.selectors : [];
    b.params.selectors = sels.map(s => {
      if (typeof s === "string") return { selector: s, label: s, priority: 0 };
      return {
        selector: s?.selector || "",
        label: s?.label || s?.selector || "",
        priority: Number(s?.priority) || 0
      };
    });
    b.params.interval = Number(step.interval) || 150;
    b.params.requireVisible = step.requireVisible !== false;
    b.params.strategy = step.strategy === "priority" ? "priority" : "first";
    b.params.as = step.as || "matched";
    b.params.asLabel = step.asLabel || "matchedLabel";
    b.params.defaultValue = step.defaultValue ?? null;
  }
  return b;
}


// ============================================================
// SET / MATH — LEGACY MIGRATION
// ============================================================
function migrateSetLegacyStep(step) {
  const valueType = detectSetValueType(step.value);
  const b = {
    id: makeId("b"), type: "set",
    params: {
      mode: "value",
      var: step.var || "myVar",
      scope: step.scope === "global" ? "global" : "local",
      valueType, value: step.value,
      transforms: [], assignments: [],
      source: { kind: "json_path", expr: "", index: 0 },
      expr: ""
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function migrateMathLegacyStep(step) {
  const b = {
    id: makeId("b"), type: "math",
    params: {
      mode: "basic", var: step.var || "counter",
      op: step.op || "+", value: step.value, output: "same",
      fn: "round", args: [""], left: "", right: "", expr: ""
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


// ============================================================
// FACTORY — BLOCK
// ============================================================
export function createBlock(type) {
  const def = BLOCK_DEFS[type];
  if (!def) throw new Error("Block type không hỗ trợ: " + type);

  const block = { id: "b-" + Math.random().toString(36).slice(2, 10), type, params: {} };

  for (const f of [...(def.fields || []), ...ADVANCED_FIELDS]) {
    if (f.default !== undefined) setNested(block.params, f.key, f.default);
  }

  if (type === "table") {
    block.params.workbook = makeDefaultWorkbook();
    block.params.readBindings = [];
    block.params.writeBindings = [];
    block.params.advanced = { ...TABLE_ADVANCED_DEFAULTS };
  }

  if (type === "click") Object.assign(block.params, JSON.parse(JSON.stringify(CLICK_DEFAULTS)));
  if (type === "input") Object.assign(block.params, JSON.parse(JSON.stringify(INPUT_DEFAULTS)));

  if (type === "extract") block.params.extractBindings = [];

  if (type === "if") {
    block.params.condMode = IF_DEFAULTS.condMode;
    block.params.cond = IF_DEFAULTS.cond;
    block.params.condVisual = { logic: "and", rows: [] };
    block.params.condPreset = { type: "", params: {} };
    block.params.branches = [{ id: makeId("br"), cond: "true" }];
    block.containers = block.containers || {};
    block.containers["branches.0.do"] = [];
    block.containers["default"] = [];
  }

  if (type === "wait") {
    Object.assign(block.params, JSON.parse(JSON.stringify(WAIT_DEFAULTS)));
    block.params.selectors = [];
  }

  if (type === "set") Object.assign(block.params, JSON.parse(JSON.stringify(SET_DEFAULTS)));
  if (type === "math") Object.assign(block.params, JSON.parse(JSON.stringify(MATH_DEFAULTS)));

  // ⭐ v3.15.0 — 9 master
  if (type === "forEach") Object.assign(block.params, JSON.parse(JSON.stringify(FOREACH_DEFAULTS)));
  if (type === "while")   Object.assign(block.params, JSON.parse(JSON.stringify(WHILE_DEFAULTS)));
  if (type === "break")   Object.assign(block.params, JSON.parse(JSON.stringify(BREAK_DEFAULTS)));
  if (type === "continue") Object.assign(block.params, JSON.parse(JSON.stringify(CONTINUE_DEFAULTS)));
  if (type === "call")    Object.assign(block.params, JSON.parse(JSON.stringify(CALL_DEFAULTS)));
  if (type === "return")  Object.assign(block.params, JSON.parse(JSON.stringify(RETURN_DEFAULTS)));
  if (type === "throw")   Object.assign(block.params, JSON.parse(JSON.stringify(THROW_DEFAULTS)));

  if (type === "try") {
    Object.assign(block.params, JSON.parse(JSON.stringify(TRY_DEFAULTS)));
    block.containers = block.containers || {};
    block.containers["do"] = [];
    block.containers["finally"] = [];
    block.containers["catch.do"] = [];
  }

  if (type === "retry") {
    Object.assign(block.params, JSON.parse(JSON.stringify(RETRY_DEFAULTS)));
    block.containers = block.containers || {};
    block.containers["do"] = [];
    block.containers["onRetry"] = [];
  }

  // ⭐ v3.16.0 — 9 action cuối
  if (type === "navigate")   Object.assign(block.params, JSON.parse(JSON.stringify(NAVIGATE_DEFAULTS)));
  if (type === "select")     Object.assign(block.params, JSON.parse(JSON.stringify(SELECT_DEFAULTS)));
  if (type === "check")      Object.assign(block.params, JSON.parse(JSON.stringify(CHECK_DEFAULTS)));
  if (type === "hover")      Object.assign(block.params, JSON.parse(JSON.stringify(HOVER_DEFAULTS)));
  if (type === "scroll")     Object.assign(block.params, JSON.parse(JSON.stringify(SCROLL_DEFAULTS)));
  if (type === "upload")     Object.assign(block.params, JSON.parse(JSON.stringify(UPLOAD_DEFAULTS)));
  if (type === "screenshot") Object.assign(block.params, JSON.parse(JSON.stringify(SCREENSHOT_DEFAULTS)));
  if (type === "sleep")      Object.assign(block.params, JSON.parse(JSON.stringify(SLEEP_DEFAULTS)));
  if (type === "log")        Object.assign(block.params, JSON.parse(JSON.stringify(LOG_DEFAULTS)));

  // ⭐ v3.17.0 — dialog master
  if (type === "dialog") Object.assign(block.params, JSON.parse(JSON.stringify(DIALOG_DEFAULTS)));

  if (def.containers) {
    block.containers = block.containers || {};
    for (const c of def.containers) {
      if (c.kind === "list") continue;
      if (!block.containers[c.path]) block.containers[c.path] = [];
    }
  }

  return block;
}


// ============================================================
// COMPILE / DECOMPILE
// ============================================================
function setPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof cur[parts[i]] !== "object" || cur[parts[i]] === null) cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}


function deepClone(v) {
  return v == null || typeof v !== "object" ? v : JSON.parse(JSON.stringify(v));
}


export function compileBlock(b) {
  const step = { type: b.type };
  for (const k of Object.keys(b.params || {})) {
    if (k === "workbook" && b.params[k] && Array.isArray(b.params[k].sheets)) {
      step[k] = {
        ...deepClone(b.params[k]),
        sheets: b.params[k].sheets.filter(s => !s.isDoc)
      };
      continue;
    }
    step[k] = deepClone(b.params[k]);
  }
  if (b.containers) {
    for (const path of Object.keys(b.containers)) {
      setPath(step, path, (b.containers[path] || []).map(compileBlock));
    }
  }
  return step;
}


export function compileScenario(meta, blocks) {
  return {
    $schema: "penautoweb/1.0", tool: "PenAutoWeb",
    id: meta.id, name: meta.name,
    version: meta.version || "1.0.0",
    inputs: meta.inputs || {},
    steps: blocks.map(compileBlock)
  };
}


// ⭐ v3.14.1 — decompile helper cho click/input
function decompileClickNested(step) {
  const block = {
    id: makeId("b"), type: "click", params: {},
    enabled: true, note: step.note || "", delay: 0
  };
  block.params.mode = step.mode || "simple";
  block.params.simple = JSON.parse(JSON.stringify(step.simple || CLICK_SIMPLE_DEFAULTS));
  block.params.conditional = JSON.parse(JSON.stringify(step.conditional || CLICK_CONDITIONAL_DEFAULTS));
  block.params.sequence = step.sequence && typeof step.sequence === "object"
    ? JSON.parse(JSON.stringify({
        selector: step.sequence.selector || "",
        index: Number(step.sequence.index) || 1,
        items: Array.isArray(step.sequence.items) ? step.sequence.items : []
      }))
    : { selector: "", index: 1, items: [] };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) block.params[f.key] = step[f.key];
    else if (f.default !== undefined) block.params[f.key] = f.default;
  }
  return block;
}


function decompileInputNested(step) {
  const block = {
    id: makeId("b"), type: "input", params: {},
    enabled: true, note: step.note || "", delay: 0
  };
  block.params.mode = step.mode || "text";
  block.params.text = step.text && typeof step.text === "object" && !Array.isArray(step.text)
    ? { ...INPUT_TEXT_DEFAULTS, ...JSON.parse(JSON.stringify(step.text)) }
    : JSON.parse(JSON.stringify(INPUT_TEXT_DEFAULTS));
  block.params.sequence = step.sequence && typeof step.sequence === "object" && !Array.isArray(step.sequence)
    ? {
        selector: step.sequence.selector || "",
        index: Number(step.sequence.index) || 1,
        sequence: Array.isArray(step.sequence.sequence) ? step.sequence.sequence : []
      }
    : { selector: "", index: 1, sequence: [] };
  block.params.mixed = step.mixed && typeof step.mixed === "object" && !Array.isArray(step.mixed)
    ? { ...INPUT_MIXED_DEFAULTS, ...JSON.parse(JSON.stringify(step.mixed)) }
    : JSON.parse(JSON.stringify(INPUT_MIXED_DEFAULTS));
  block.params.typeDelay = Number(step.typeDelay) || 0;
  block.params.humanLike = step.humanLike === true;
  block.params.pressEnter = step.pressEnter === true;
  block.params.blurAfter = step.blurAfter === true;
  block.params.trusted = step.trusted === true || step.opt?.trusted === true;
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) block.params[f.key] = step[f.key];
    else if (f.default !== undefined) block.params[f.key] = f.default;
  }
  return block;
}


// ⭐ v3.15.0 — 9 decompile helper
function decompileForEachNested(step) {
  const b = {
    id: makeId("b"), type: "forEach",
    params: {
      mode: step.mode || "array",
      array: { ...FOREACH_ARRAY_DEFAULTS, ...(step.array || {}) },
      object: { ...FOREACH_OBJECT_DEFAULTS, ...(step.object || {}) },
      range: { ...FOREACH_RANGE_DEFAULTS, ...(step.range || {}) },
      times: { ...FOREACH_TIMES_DEFAULTS, ...(step.times || {}) },
      maxIter: Number(step.maxIter) || 10000
    },
    containers: { "do": [] },
    enabled: true, note: step.note || "", delay: 0
  };
  if (Array.isArray(step.do)) b.containers["do"] = step.do.map(decompileStep);
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileWhileNested(step) {
  const b = {
    id: makeId("b"), type: "while",
    params: {
      mode: step.mode || "condition",
      condition: { ...WHILE_CONDITION_DEFAULTS, ...(step.condition || {}) },
      doWhile: { ...WHILE_DOWHILE_DEFAULTS, ...(step.doWhile || {}) },
      until: { ...WHILE_UNTIL_DEFAULTS, ...(step.until || {}) }
    },
    containers: { "do": [] },
    enabled: true, note: step.note || "", delay: 0
  };
  if (Array.isArray(step.do)) b.containers["do"] = step.do.map(decompileStep);
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileBreakNested(step) {
  const b = {
    id: makeId("b"), type: "break",
    params: {
      mode: step.mode === "conditional" ? "conditional" : "simple",
      simple: {},
      conditional: { ...BREAK_CONDITIONAL_DEFAULTS, ...(step.conditional || {}) }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileContinueNested(step) {
  const b = {
    id: makeId("b"), type: "continue",
    params: {
      mode: step.mode === "conditional" ? "conditional" : "simple",
      simple: {},
      conditional: { ...CONTINUE_CONDITIONAL_DEFAULTS, ...(step.conditional || {}) }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileCallNested(step) {
  const b = {
    id: makeId("b"), type: "call",
    params: {
      mode: step.mode || "simple",
      simple: { ...CALL_SIMPLE_DEFAULTS, ...(step.simple || {}), inputs: step.simple?.inputs || {} },
      output: { ...CALL_OUTPUT_DEFAULTS, ...(step.output || {}), inputs: step.output?.inputs || {} },
      chain: {
        steps: Array.isArray(step.chain?.steps) ? step.chain.steps : [],
        stopOnError: step.chain?.stopOnError !== false
      },
      parallel: {
        calls: Array.isArray(step.parallel?.calls) ? step.parallel.calls : [],
        as: step.parallel?.as || "results",
        failFast: step.parallel?.failFast !== false
      }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileReturnNested(step) {
  const b = {
    id: makeId("b"), type: "return",
    params: {
      mode: step.mode || "empty",
      empty: {},
      value: { ...RETURN_VALUE_DEFAULTS, ...(step.value || {}) },
      object: { fields: Array.isArray(step.object?.fields) ? step.object.fields : [] },
      conditional: {
        cond: step.conditional?.cond || RETURN_CONDITIONAL_DEFAULTS.cond,
        then: step.conditional?.then ? { ...RETURN_VALUE_DEFAULTS, ...step.conditional.then } : { valueType: "json", value: {} },
        else: step.conditional?.else ? { ...RETURN_VALUE_DEFAULTS, ...step.conditional.else } : { valueType: "json", value: {} }
      }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileThrowNested(step) {
  const b = {
    id: makeId("b"), type: "throw",
    params: {
      mode: step.mode || "message",
      message: { ...THROW_MESSAGE_DEFAULTS, ...(step.message || {}) },
      structured: { ...THROW_STRUCTURED_DEFAULTS, ...(step.structured || {}), meta: step.structured?.meta || {} },
      preset: { ...THROW_PRESET_DEFAULTS, ...(step.preset || {}), meta: step.preset?.meta || {} }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileTryNested(step) {
  const isNested = !!(
    (step.simple && typeof step.simple === "object" && "catchAs" in step.simple)
    || (step.withFinally && typeof step.withFinally === "object" && "catchAs" in step.withFinally)
    || (step.multiCatch && typeof step.multiCatch === "object" && Array.isArray(step.multiCatch.catchers))
    || (step.retryCatch && typeof step.retryCatch === "object" && "catchAs" in step.retryCatch)
  );

  let params;
  if (isNested) {
    params = {
      mode: step.mode || "simple",
      simple: { ...TRY_SIMPLE_DEFAULTS, ...(step.simple || {}) },
      withFinally: { ...TRY_WITH_FINALLY_DEFAULTS, ...(step.withFinally || {}) },
      multiCatch: { catchers: Array.isArray(step.multiCatch?.catchers) ? step.multiCatch.catchers : [] },
      retryCatch: { ...TRY_RETRY_CATCH_DEFAULTS, ...(step.retryCatch || {}) }
    };
  } else {
    const catchAs = step.catch?.as || step.catchAs || "error";
    const hasFinally = Array.isArray(step.finally) && step.finally.length > 0;
    params = {
      mode: hasFinally ? "withFinally" : "simple",
      simple: { catchAs },
      withFinally: { catchAs, runFinallyOnSuccess: true },
      multiCatch: { catchers: [] },
      retryCatch: { ...TRY_RETRY_CATCH_DEFAULTS }
    };
  }

  const b = {
    id: makeId("b"), type: "try", params,
    containers: { "do": [], "finally": [], "catch.do": [] },
    enabled: true, note: step.note || "", delay: 0
  };

  if (Array.isArray(step.do)) b.containers["do"] = step.do.map(decompileStep);
  if (Array.isArray(step.finally)) b.containers["finally"] = step.finally.map(decompileStep);
  if (step.catch && Array.isArray(step.catch.do)) {
    b.containers["catch.do"] = step.catch.do.map(decompileStep);
  }
  if (Array.isArray(step.multiCatch?.catchers)) {
    step.multiCatch.catchers.forEach((c, i) => {
      if (Array.isArray(c?.do)) b.containers[`multiCatch.catchers.${i}.do`] = c.do.map(decompileStep);
    });
  }
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileRetryNested(step) {
  const isNested = !!(
    (step.fixed && typeof step.fixed === "object" && "times" in step.fixed)
    || (step.exponential && typeof step.exponential === "object" && "backoff" in step.exponential)
    || (step.custom && typeof step.custom === "object" && Array.isArray(step.custom.delays))
    || (step.until && typeof step.until === "object" && "cond" in step.until)
  );

  let params;
  if (isNested) {
    params = {
      mode: step.mode || "fixed",
      fixed: { ...RETRY_FIXED_DEFAULTS, ...(step.fixed || {}) },
      exponential: { ...RETRY_EXPONENTIAL_DEFAULTS, ...(step.exponential || {}) },
      custom: {
        delays: Array.isArray(step.custom?.delays) ? step.custom.delays : [0, 1000, 2000, 5000, 10000],
        stopOnSuccess: step.custom?.stopOnSuccess !== false
      },
      until: { ...RETRY_UNTIL_DEFAULTS, ...(step.until || {}) },
      retryIf: typeof step.retryIf === "string" ? step.retryIf : "",
      onRetry: []
    };
  } else {
    const times = Number(step.times) || 3;
    const delay = Number(step.delay) || 500;
    const backoff = Number(step.backoff) || 1.5;
    params = {
      mode: "fixed",
      fixed: { times, delay },
      exponential: { times: 5, baseDelay: delay, backoff, maxDelay: 30000, jitter: 0.2 },
      custom: { delays: [0, 1000, 2000, 5000, 10000], stopOnSuccess: true },
      until: { ...RETRY_UNTIL_DEFAULTS },
      retryIf: "",
      onRetry: []
    };
  }

  const b = {
    id: makeId("b"), type: "retry", params,
    containers: { "do": [], "onRetry": [] },
    enabled: true, note: step.note || "", delay: 0
  };

  if (Array.isArray(step.do)) b.containers["do"] = step.do.map(decompileStep);
  if (Array.isArray(step.onRetry)) b.containers["onRetry"] = step.onRetry.map(decompileStep);
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


// ⭐ v3.16.0 — 9 decompile helper cho master batch cuối
function decompileNavigateNested(step) {
  const b = {
    id: makeId("b"), type: "navigate",
    params: {
      mode: step.mode || "simple",
      simple: { ...NAVIGATE_SIMPLE_DEFAULTS, ...(step.simple || {}) },
      relative: { ...NAVIGATE_RELATIVE_DEFAULTS, ...(step.relative || {}) },
      history: { ...NAVIGATE_HISTORY_DEFAULTS, ...(step.history || {}) },
      waitAfter: step.waitAfter && typeof step.waitAfter === "object"
        ? { ...step.waitAfter }
        : { kind: "none", time: 0, selector: "", state: "visible", waitUntil: "load", urlPattern: "", method: "any" }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileSelectNested(step) {
  const b = {
    id: makeId("b"), type: "select",
    params: {
      mode: step.mode || "value",
      value: { ...SELECT_VALUE_DEFAULTS, ...(step.value || {}) },
      label: { ...SELECT_LABEL_DEFAULTS, ...(step.label || {}) },
      optionIndex: { ...SELECT_OPTION_INDEX_DEFAULTS, ...(step.optionIndex || {}) },
      multi: { ...SELECT_MULTI_DEFAULTS, ...(step.multi || {}), values: Array.isArray(step.multi?.values) ? step.multi.values : [] }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileCheckNested(step) {
  const b = {
    id: makeId("b"), type: "check",
    params: {
      mode: step.mode || "simple",
      simple: { ...CHECK_SIMPLE_DEFAULTS, ...(step.simple || {}) },
      group: { checkboxes: Array.isArray(step.group?.checkboxes) ? step.group.checkboxes : [] }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileHoverNested(step) {
  const b = {
    id: makeId("b"), type: "hover",
    params: {
      mode: step.mode || "simple",
      simple: { ...HOVER_SIMPLE_DEFAULTS, ...(step.simple || {}) },
      conditional: { ...HOVER_CONDITIONAL_DEFAULTS, ...(step.conditional || {}) },
      sequence: { items: Array.isArray(step.sequence?.items) ? step.sequence.items : [] }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileScrollNested(step) {
  const b = {
    id: makeId("b"), type: "scroll",
    params: {
      mode: step.mode || "element",
      element: { ...SCROLL_ELEMENT_DEFAULTS, ...(step.element || {}) },
      page: { ...SCROLL_PAGE_DEFAULTS, ...(step.page || {}) },
      infinite: { ...SCROLL_INFINITE_DEFAULTS, ...(step.infinite || {}) }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileUploadNested(step) {
  const b = {
    id: makeId("b"), type: "upload",
    params: {
      mode: step.mode || "file",
      file: { ...UPLOAD_FILE_DEFAULTS, ...(step.file || {}) },
      multi: { ...UPLOAD_MULTI_DEFAULTS, ...(step.multi || {}), paths: Array.isArray(step.multi?.paths) ? step.multi.paths : [] },
      base64: { ...UPLOAD_BASE64_DEFAULTS, ...(step.base64 || {}) }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileScreenshotNested(step) {
  const b = {
    id: makeId("b"), type: "screenshot",
    params: {
      mode: step.mode || "viewport",
      viewport: { ...SCREENSHOT_VIEWPORT_DEFAULTS, ...(step.viewport || {}) },
      fullpage: { ...SCREENSHOT_FULLPAGE_DEFAULTS, ...(step.fullpage || {}) },
      element: { ...SCREENSHOT_ELEMENT_DEFAULTS, ...(step.element || {}) },
      region: { ...SCREENSHOT_REGION_DEFAULTS, ...(step.region || {}) },
      sequence: { items: Array.isArray(step.sequence?.items) ? step.sequence.items : [] }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileSleepNested(step) {
  const b = {
    id: makeId("b"), type: "sleep",
    params: {
      mode: step.mode || "fixed",
      fixed: { ...SLEEP_FIXED_DEFAULTS, ...(step.fixed || {}) },
      random: { ...SLEEP_RANDOM_DEFAULTS, ...(step.random || {}) },
      until: { ...SLEEP_UNTIL_DEFAULTS, ...(step.until || {}) }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


function decompileLogNested(step) {
  const b = {
    id: makeId("b"), type: "log",
    params: {
      mode: step.mode || "message",
      message: { ...LOG_MESSAGE_DEFAULTS, ...(step.message || {}) },
      structured: { ...LOG_STRUCTURED_DEFAULTS, ...(step.structured || {}), data: step.structured?.data || {} },
      table: { ...LOG_TABLE_DEFAULTS, ...(step.table || {}), data: Array.isArray(step.table?.data) ? step.table.data : [] }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


// ⭐ v3.17.0 — dialog decompile helper
function decompileDialogNested(step) {
  const migrated = migrateDialogFlatToNested(step);

  const b = {
    id: makeId("b"), type: "dialog",
    params: {
      mode: migrated.mode,
      surface: migrated.surface,
      timeout: migrated.timeout,
      as: migrated.as,
      asAction: migrated.asAction,
      defaultValue: migrated.defaultValue,
      notify: JSON.parse(JSON.stringify(migrated.notify)),
      alert: JSON.parse(JSON.stringify(migrated.alert)),
      confirm: JSON.parse(JSON.stringify(migrated.confirm)),
      prompt: JSON.parse(JSON.stringify(migrated.prompt)),
      custom: JSON.parse(JSON.stringify(migrated.custom))
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}


// ============================================================
// MAIN decompileStep
// ============================================================
export function decompileStep(step) {
  if (step.type === "switch") return decompileSwitchToIf(step);
  if (["waitFor", "waitNav", "waitNet", "waitAny"].includes(step.type)) {
    const migrated = decompileWaitToMaster(step);
    if (migrated) return migrated;
  }

  if (step.type === "click") {
    const migrated = migrateClickFlatToNested(step);
    return decompileClickNested(migrated);
  }
  if (step.type === "input") {
    const migrated = migrateInputFlatToNested(step);
    return decompileInputNested(migrated);
  }

  if (step.type === "forEach")  return decompileForEachNested(migrateForEachFlatToNested(step));
  if (step.type === "while")    return decompileWhileNested(migrateWhileFlatToNested(step));
  if (step.type === "break")    return decompileBreakNested(migrateBreakFlatToNested(step));
  if (step.type === "continue") return decompileContinueNested(migrateContinueFlatToNested(step));
  if (step.type === "call")     return decompileCallNested(migrateCallFlatToNested(step));
  if (step.type === "return")   return decompileReturnNested(migrateReturnFlatToNested(step));
  if (step.type === "throw")    return decompileThrowNested(migrateThrowFlatToNested(step));
  if (step.type === "try")      return decompileTryNested(step);
  if (step.type === "retry")    return decompileRetryNested(step);

  // ⭐ v3.16.0 — 9 action cuối
  if (step.type === "navigate")   return decompileNavigateNested(migrateNavigateFlatToNested(step));
  if (step.type === "select")     return decompileSelectNested(migrateSelectFlatToNested(step));
  if (step.type === "check")      return decompileCheckNested(migrateCheckFlatToNested(step));
  if (step.type === "hover")      return decompileHoverNested(migrateHoverFlatToNested(step));
  if (step.type === "scroll")     return decompileScrollNested(migrateScrollFlatToNested(step));
  if (step.type === "upload")     return decompileUploadNested(migrateUploadFlatToNested(step));
  if (step.type === "screenshot") return decompileScreenshotNested(migrateScreenshotFlatToNested(step));
  if (step.type === "sleep")      return decompileSleepNested(migrateSleepFlatToNested(step));
  if (step.type === "log")        return decompileLogNested(migrateLogFlatToNested(step));

  // ⭐ v3.17.0 — dialog master
  if (step.type === "dialog")     return decompileDialogNested(migrateDialogFlatToNested(step));

  if (step.type === "set" && !step.mode) return migrateSetLegacyStep(step);
  if (step.type === "math" && !step.mode) return migrateMathLegacyStep(step);

  const def = BLOCK_DEFS[step.type];
  if (!def) throw new Error("Instruction không hỗ trợ trong Designer: " + step.type);

  const block = { id: makeId("b"), type: step.type, params: {}, enabled: true, note: step.note || "", delay: 0 };
  const containerPaths = (def.containers || []).map(c => c.path);

  for (const k of Object.keys(step)) {
    if (k === "type" || k === "note") continue;
    if (k === "__blockId" || k === "__stepIndex") continue;
    if (containerPaths.some(cp => cp === k || cp.startsWith(cp + "."))) continue;
    if (step.type === "if" && (k === "then" || k === "else")) continue;
    block.params[k] = deepClone(step[k]);
  }

  for (const f of ADVANCED_FIELDS) {
    if (getNested(block.params, f.key) === undefined && f.default !== undefined) {
      setNested(block.params, f.key, f.default);
    }
  }

  if (step.type === "table") {
    if (!block.params.workbook) block.params.workbook = makeDefaultWorkbook();
    if (!Array.isArray(block.params.readBindings)) block.params.readBindings = [];
    if (!Array.isArray(block.params.writeBindings)) block.params.writeBindings = [];
    if (!block.params.advanced) block.params.advanced = { ...TABLE_ADVANCED_DEFAULTS };
    else block.params.advanced = { ...TABLE_ADVANCED_DEFAULTS, ...block.params.advanced };

    block.params.readBindings = block.params.readBindings.map(rb => ({
      ...READ_BINDING_DEFAULTS, ...rb, id: rb.id || makeId("r")
    }));
    block.params.writeBindings = block.params.writeBindings.map(wb => ({
      ...WRITE_BINDING_DEFAULTS, ...wb, id: wb.id || makeId("w")
    }));
  }

  if (step.type === "extract") {
    const hasBindings = Array.isArray(block.params.extractBindings) && block.params.extractBindings.length > 0;
    const isLegacy = !hasBindings && (
      step.selector || step.as || step.multi ||
      step.opt?.attr || step.opt?.regex || step.defaultValue != null
    );

    if (isLegacy) {
      block.params.extractBindings = [legacyExtractToBinding(step)];
      delete block.params.selector; delete block.params.as; delete block.params.multi;
      delete block.params.index; delete block.params.trim; delete block.params.defaultValue;
      if (block.params.opt && typeof block.params.opt === "object") {
        delete block.params.opt.attr; delete block.params.opt.regex;
        if (Object.keys(block.params.opt).length === 0) delete block.params.opt;
      }
    } else if (!Array.isArray(block.params.extractBindings)) {
      block.params.extractBindings = [];
    }

    block.params.extractBindings = block.params.extractBindings.map(bind => ({
      ...EXTRACT_BINDING_DEFAULTS, ...bind,
      id: bind.id || makeId("x"),
      tableOptions: { ...EXTRACT_BINDING_DEFAULTS.tableOptions, ...(bind.tableOptions || {}) },
      formOptions: { ...EXTRACT_BINDING_DEFAULTS.formOptions, ...(bind.formOptions || {}) },
      metaFields: Array.isArray(bind.metaFields) ? bind.metaFields : [...EXTRACT_BINDING_DEFAULTS.metaFields],
      listFields: Array.isArray(bind.listFields) ? bind.listFields : [],
      transforms: Array.isArray(bind.transforms) ? bind.transforms : []
    }));
  }

  if (step.type === "if") migrateIfStep(block, step);

  if (step.type === "wait") {
    if (!block.params.mode) block.params.mode = "element";
    if (block.params.mode === "any") {
      const sels = Array.isArray(block.params.selectors) ? block.params.selectors : [];
      block.params.selectors = sels.map(s => {
        if (typeof s === "string") return { selector: s, label: s, priority: 0 };
        return {
          selector: s?.selector || "",
          label: s?.label || s?.selector || "",
          priority: Number(s?.priority) || 0
        };
      });
    }
  }

  if (step.type === "set") {
    if (!block.params.mode) block.params.mode = "value";
    if (!Array.isArray(block.params.transforms)) block.params.transforms = [];
    if (!Array.isArray(block.params.assignments)) block.params.assignments = [];
    if (!block.params.source || typeof block.params.source !== "object") {
      block.params.source = { kind: "json_path", expr: "", index: 0 };
    }
  }

  if (step.type === "math") {
    if (!block.params.mode) block.params.mode = "basic";
    if (!Array.isArray(block.params.args)) block.params.args = [""];
  }

  if ((def.containers || []).length > 0) {
    block.containers = block.containers || {};
    for (const c of def.containers) {
      if (c.kind === "list") {
        const items = block.params[c.path] || [];
        const bodyKey = c.itemBodyKey || "do";
        items.forEach((_, i) => {
          const cp = `${c.path}.${i}.${bodyKey}`;
          if (Array.isArray(block.containers[cp])) return;
          const rawArr = getNested(step, cp);
          block.containers[cp] = Array.isArray(rawArr) ? rawArr.map(decompileStep) : [];
        });
      } else {
        if (Array.isArray(block.containers[c.path])) continue;
        const rawArr = getNested(step, c.path);
        block.containers[c.path] = Array.isArray(rawArr) ? rawArr.map(decompileStep) : [];
      }
    }
  }

  return block;
}


export function decompileScenario(sc) {
  return {
    meta: {
      id: sc.id || "imported",
      name: sc.name || sc.id || "Imported",
      version: sc.version || "1.0.0",
      inputs: sc.inputs || {}
    },
    blocks: (sc.steps || []).map(decompileStep)
  };
}
