// ============================================================
// PenAutoWeb — IR Schema
// Validation cho scenario JSON + STEP_TYPES definition.
//
// ⭐ v3.10: input master — 3 mode
// ⭐ v3.11: extract master — multi-binding + 8 mode + transforms
// ⭐ v3.12: if master — multi-branch elseif + 3 cond mode
//           + waitAny — N selector + strategy + asLabel
// ⭐ v3.13: Gộp 4 wait* → master `wait` (4 mode) — deprecated legacy
//           + deprecated `switch` (migrate → if)
// ⭐ v3.14: click master — 3 mode (simple/conditional/sequence)
//           + set master   — 4 mode (value/multi/from/expression)
//           + math master  — 4 mode (basic/function/compare/expression)
// ⭐ v3.14.1: FIX BUG — click/input nested structure
//             click: {simple, conditional, sequence}
//             input: {text, sequence, mixed} + shared flags
// ⭐ v3.15.0: 9 master Control + Exception — nested structure
//             forEach (4 mode) · while (3 mode) · break (2 mode)
//             continue (2 mode) · call (4 mode) · return (4 mode)
//             throw (3 mode) · try (4 mode) · retry (4 mode)
// ⭐ v3.16.0: 9 master cuối — nested structure
//             navigate (3 mode) · select (4 mode) · check (2 mode)
//             hover (3 mode) · scroll (3 mode) · upload (3 mode)
//             screenshot (5 mode) · sleep (3 mode) · log (3 mode)
//             → SIMPLE_ACTIONS: 9 → 0 · MASTER_TYPES: 17 → 26
// ⭐ v3.17.0: MASTER dialog (5 mode) — Tương tác người dùng:
//             notify  (non-blocking)
//             alert   (blocking, 1 nút OK)
//             confirm (blocking, OK/Cancel)
//             prompt  (blocking, input + OK/Cancel)
//             custom  (blocking, N nút ≤ 5 + input optional)
//             + 5 nested shape detectors + sub-validators
//             + business rules: actions ≤ 5, buttons 1..5, id unique
// ⭐ v3.18.0 — MASTER UPGRADE (VERSION STAMP ONLY)
//   · Đồng bộ header version với shared/constants.js v3.18.0
//   · KHÔNG thay đổi logic/API — schema là contract cho toàn bộ
//     validation của scenario JSON; giữ 100% để tương thích
//     scenario cũ (flat + nested) + dialog v3.17.0.
//   · Business rules giữ nguyên: dialog.actions ≤ 5,
//     dialog.custom.buttons ∈ [1, 5], wildcard catcher ở cuối,
//     retry.until cần maxAttempts HOẶC timeout, v.v.
//   · Thêm SCHEMA_VERSION_MARKER cho cross-check với VM/Designer.
// ⭐ v3.19.1 — FIX BUG — multi-mode validator false positive
//   · Trước: createBlock() luôn sinh đủ sub-object cho MỌI mode
//     (với default rỗng) → validateXxxStep() duyệt TẤT CẢ sub-object
//     → false positive khi user chỉ dùng 1 mode.
//     VD: click mode=simple, user nhập simple.selector đúng →
//     vẫn báo lỗi "conditional: thiếu selector" + "sequence: items rỗng".
//   · Fix: mọi validateXxxStep() chỉ validate sub-object của mode
//     đang active: `if (mode === X && s[X] !== undefined) ...`
//   · Áp dụng cho 18 validator:
//       click · input · navigate · select · check · hover · scroll ·
//       upload · screenshot · sleep · log · dialog · forEach · while ·
//       break · continue · call · throw · try · retry
//     (return đã có sẵn pattern này từ trước)
//   · 100% backward-compat — chỉ nới lỏng validation, không thắt.
//   · KHÔNG thay đổi cấu trúc STEP_TYPES, sub-validators, business
//     rules. Chỉ thêm điều kiện `mode === X` ở dispatcher.
// ============================================================

import { SCHEMA_ID, TOOL_NAME } from "../../shared/constants.js";

// ============================================================
// VALID SETS — GENERAL
// ============================================================
const VALID_MODIFIERS = new Set(["ctrl", "shift", "alt", "meta"]);

const VALID_INPUT_MODES = new Set(["text", "sequence", "mixed"]);

const VALID_EXTRACT_MODES = new Set([
  "text", "attr", "html", "css",
  "list", "table", "form", "meta"
]);

const VALID_EXTRACT_TRANSFORMS = new Set([
  "trim", "regex", "replace", "split", "join",
  "number", "date", "json", "upper", "lower", "htmlDecode"
]);

const VALID_INDEX_MODES = new Set(["first", "last", "nth", "all"]);

const VALID_HTML_TYPES = new Set(["inner", "outer", "text"]);

// ============================================================
// VALID SETS — IF (v3.12)
// ============================================================
const VALID_IF_COND_MODES = new Set(["expression", "preset", "visual"]);

const VALID_IF_PRESET_TYPES = new Set([
  "hasValue", "isEmpty", "gtZero", "gte", "eq",
  "arrayNotEmpty", "arrayEmpty",
  "contains", "startsWith", "endsWith",
  "matches", "isTrue"
]);

const VALID_IF_OPERATORS = new Set([
  "==", "!=", ">", "<", ">=", "<=",
  "contains", "startsWith", "endsWith", "matches",
  "isEmpty", "isNotEmpty"
]);

const VALID_IF_LOGIC = new Set(["and", "or"]);

// ============================================================
// VALID SETS — WAIT (v3.13)
// ============================================================
const VALID_WAIT_MODES = new Set(["element", "nav", "net", "any"]);

const VALID_WAIT_ELEMENT_STATES = new Set([
  "visible", "attached", "hidden", "detached"
]);

const VALID_WAIT_NAV_STATES = new Set([
  "load", "domcontentloaded", "networkidle"
]);

const VALID_WAIT_NET_METHODS = new Set([
  "any", "GET", "POST", "PUT", "DELETE", "PATCH"
]);

const VALID_WAIT_STRATEGIES = new Set(["first", "priority"]);

const VALID_WAITANY_STRATEGIES = VALID_WAIT_STRATEGIES;

// ============================================================
// VALID SETS — CLICK (v3.14)
// ============================================================
const VALID_CLICK_MODES = new Set(["simple", "conditional", "sequence"]);

const VALID_CLICK_BUTTONS = new Set(["left", "right", "middle"]);

const VALID_CLICK_PRE_STATES = new Set([
  "visible", "attached", "enabled", "disabled"
]);

const VALID_CLICK_WAIT_KINDS = new Set([
  "none", "time", "element", "nav", "net"
]);

// ============================================================
// VALID SETS — SET MASTER (v3.14)
// ============================================================
const VALID_SET_MODES = new Set(["value", "multi", "from", "expression"]);

const VALID_SET_VALUE_TYPES = new Set([
  "string", "number", "boolean", "null", "json", "expression"
]);

const VALID_SET_SCOPES = new Set(["local", "global"]);

const VALID_SET_SOURCE_KINDS = new Set([
  "workbook", "json_path", "array_index",
  "array_length", "object_keys", "object_values"
]);

// ============================================================
// VALID SETS — MATH MASTER (v3.14)
// ============================================================
const VALID_MATH_MODES = new Set(["basic", "function", "compare", "expression"]);

const VALID_MATH_BASIC_OPS = new Set([
  "+", "-", "*", "/", "%", "**",
  "&", "|", "^", "<<", ">>"
]);

const VALID_MATH_COMPARE_OPS = new Set([
  "==", "!=", "<", ">", "<=", ">="
]);

const VALID_MATH_FUNCTIONS = new Set([
  "round", "floor", "ceil", "trunc", "toFixed",
  "sqrt", "cbrt", "pow", "exp", "log", "log2", "log10",
  "sin", "cos", "tan", "asin", "acos", "atan", "atan2",
  "min", "max", "sum", "avg", "abs",
  "random", "randomInt"
]);

const VALID_MATH_OUTPUT = new Set(["same", "new"]);

// ============================================================
// VALID SETS — CONTROL + EXCEPTION (v3.15.0)
// ============================================================
const VALID_FOREACH_MODES = new Set(["array", "object", "range", "times"]);
const VALID_WHILE_MODES   = new Set(["condition", "doWhile", "until"]);
const VALID_BREAK_MODES   = new Set(["simple", "conditional"]);
const VALID_CONTINUE_MODES = new Set(["simple", "conditional"]);
const VALID_CALL_MODES    = new Set(["simple", "output", "chain", "parallel"]);
const VALID_RETURN_MODES  = new Set(["empty", "value", "object", "conditional"]);
const VALID_THROW_MODES   = new Set(["message", "structured", "preset"]);
const VALID_TRY_MODES     = new Set(["simple", "withFinally", "multiCatch", "retryCatch"]);
const VALID_RETRY_MODES   = new Set(["fixed", "exponential", "custom", "until"]);

const VALID_RETURN_VALUE_TYPES = new Set([
  "string", "number", "boolean", "null", "json", "expression"
]);

const VALID_THROW_PRESETS = new Set([
  "timeout", "selector", "nav", "data", "net",
  "user", "validation", "internal"
]);

const VALID_THROW_CODES = new Set([
  "E_TIMEOUT", "E_SELECTOR", "E_NAV", "E_DATA", "E_NET",
  "E_USER", "E_INTERNAL", "E_ABORTED"
]);

// ============================================================
// VALID SETS — 9 MASTER CUỐI (v3.16.0)
// ============================================================
const VALID_NAVIGATE_MODES = new Set(["simple", "relative", "history"]);
const VALID_NAVIGATE_HISTORY_ACTIONS = new Set([
  "back", "forward", "reload", "reloadHard"
]);
const VALID_NAVIGATE_WAIT_UNTIL = new Set([
  "load", "domcontentloaded", "networkidle"
]);

const VALID_SELECT_MODES = new Set(["value", "label", "optionIndex", "multi"]);

const VALID_CHECK_MODES = new Set(["simple", "group"]);
const VALID_CHECK_ACTIONS = new Set(["check", "uncheck", "toggle"]);

const VALID_HOVER_MODES = new Set(["simple", "conditional", "sequence"]);

const VALID_SCROLL_MODES = new Set(["element", "page", "infinite"]);
const VALID_SCROLL_TO_TYPES = new Set(["top", "center", "bottom", "nearest"]);
const VALID_SCROLL_BEHAVIORS = new Set(["instant", "smooth"]);
const VALID_SCROLL_PAGE_ACTIONS = new Set(["top", "bottom", "by"]);
const VALID_SCROLL_AXIS = new Set(["y", "x"]);

const VALID_UPLOAD_MODES = new Set(["file", "multi", "base64"]);

const VALID_SCREENSHOT_MODES = new Set([
  "viewport", "fullpage", "element", "region", "sequence"
]);
const VALID_SCREENSHOT_FORMATS = new Set(["png", "jpeg"]);

const VALID_SLEEP_MODES = new Set(["fixed", "random", "until"]);

const VALID_LOG_MODES = new Set(["message", "structured", "table"]);
const VALID_LOG_LEVELS = new Set(["debug", "info", "warn", "error"]);

// ============================================================
// ⭐ v3.17.0 — VALID SETS — DIALOG (5 mode)
// ============================================================
const VALID_DIALOG_MODES = new Set([
  "notify", "alert", "confirm", "prompt", "custom"
]);

const VALID_DIALOG_SURFACES = new Set(["page"]);

/**
 * Kind button — quyết định style + role:
 *   · ok     — nút chính (xanh dương)
 *   · cancel — nút phụ (xám)
 *   · danger — nút nguy hiểm (đỏ)
 */
const VALID_DIALOG_BUTTON_KINDS = new Set(["ok", "cancel", "danger"]);

/**
 * Kind notify — khớp với notify.js.
 */
const VALID_DIALOG_NOTIFY_KINDS = new Set([
  "ok", "info", "warn", "error", "busy"
]);

/**
 * Kind cho confirm.okKind — chỉ "ok" hoặc "danger".
 */
const VALID_DIALOG_OK_KINDS = new Set(["ok", "danger"]);

// Business rule caps
const MAX_DIALOG_ACTIONS = 5;
const MAX_DIALOG_BUTTONS = 5;
const MIN_DIALOG_BUTTONS = 1;

// ============================================================
// IDENTIFIER RE
// ============================================================
const IDENTIFIER_RE = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/;

// ============================================================
// STEP TYPES
// ============================================================
export const STEP_TYPES = {
  // ============================================================
  // WEB
  // ============================================================
  navigate: {
    require: [],
    optional: [
      "mode",
      "simple", "relative", "history", "waitAfter",
      // Legacy flat
      "url", "waitUntil",
      "retry", "retryDelay", "timeout"
    ]
  },

  click: {
    require: [],
    optional: [
      "mode",
      "simple", "conditional", "sequence",
      "selector", "index", "button", "clickCount", "modifiers",
      "fallback", "scrollIntoView", "trusted", "opt",
      "preCondition", "waitAfter",
      "retry", "retryDelay", "timeout"
    ]
  },

  input: {
    require: [],
    optional: [
      "mode",
      "text", "sequence", "mixed",
      "typeDelay", "humanLike", "pressEnter", "blurAfter", "trusted",
      "selector", "index", "value", "parseMacros", "opt",
      "retry", "retryDelay", "timeout", "fallback"
    ]
  },

  select: {
    require: [],
    optional: [
      "mode",
      "value", "label", "optionIndex", "multi",
      // Legacy flat
      "selector", "index",
      "retry", "retryDelay", "timeout"
    ]
  },

  check: {
    require: [],
    optional: [
      "mode",
      "simple", "group",
      // Legacy flat
      "selector", "index", "value",
      "retry", "retryDelay", "timeout"
    ]
  },

  hover: {
    require: [],
    optional: [
      "mode",
      "simple", "conditional", "sequence",
      // Legacy flat
      "selector", "index",
      "retry", "retryDelay", "timeout"
    ]
  },

  scroll: {
    require: [],
    optional: [
      "mode",
      "element", "page", "infinite",
      // Legacy flat
      "selector", "index", "to", "smooth", "opt",
      "retry", "retryDelay", "timeout"
    ]
  },

  upload: {
    require: [],
    optional: [
      "mode",
      "file", "multi", "base64",
      // Legacy flat
      "selector", "index", "path",
      "retry", "retryDelay", "timeout"
    ]
  },

  wait: {
    require: ["mode"],
    optional: [
      "selector", "index", "state",
      "waitUntil",
      "urlPattern", "method", "statusCode",
      "selectors", "interval", "requireVisible", "strategy",
      "as", "asLabel", "defaultValue",
      "timeout", "opt.trusted",
      "retry", "retryDelay"
    ]
  },

  waitFor: {
    require: ["selector"],
    optional: ["index", "timeout", "visible", "state"]
  },

  waitNav: {
    require: [],
    optional: ["timeout"]
  },

  waitNet: {
    require: ["urlPattern"],
    optional: ["timeout", "method", "statusCode"]
  },

  waitAny: {
    require: ["selectors"],
    optional: [
      "timeout", "interval", "requireVisible",
      "strategy", "as", "asLabel", "defaultValue",
      "opt.trusted", "retry", "retryDelay"
    ]
  },

  extract: {
    require: [],
    optional: [
      "extractBindings",
      "selector", "as", "attr", "regex", "multi", "index",
      "trim", "defaultValue", "opt",
      "retry", "retryDelay", "timeout"
    ]
  },

  screenshot: {
    require: [],
    optional: [
      "mode",
      "viewport", "fullpage", "element", "region", "sequence",
      // Legacy flat
      "as", "fullPage", "selector", "index", "format", "quality",
      "retry", "retryDelay", "timeout"
    ]
  },

  // ============================================================
  // DATA
  // ============================================================
  set: {
    require: [],
    optional: [
      "mode", "var", "scope",
      "valueType", "value", "transforms",
      "assignments",
      "source",
      "expr",
      "retry", "retryDelay", "timeout"
    ]
  },

  math: {
    require: [],
    optional: [
      "mode", "var",
      "op", "value", "output",
      "fn", "args",
      "left", "right",
      "expr",
      "retry", "retryDelay", "timeout"
    ]
  },

  table: {
    require: ["as"],
    optional: [
      "workbook", "readBindings", "writeBindings", "advanced",
      "retry", "timeout"
    ]
  },

  // ============================================================
  // CONTROL (v3.15.0)
  // ============================================================
  forEach: {
    require: [],
    optional: [
      "mode",
      "array", "object", "range", "times",
      "maxIter",
      "list", "as", "indexAs", "filter", "limit", "reverse",
      "do",
      "retry", "retryDelay", "timeout"
    ]
  },

  while: {
    require: [],
    optional: [
      "mode",
      "condition", "doWhile", "until",
      "cond", "maxIter", "interval", "timeout",
      "do",
      "retry", "retryDelay"
    ]
  },

  break: {
    require: [],
    optional: [
      "mode", "simple", "conditional",
      "retry", "retryDelay"
    ]
  },

  continue: {
    require: [],
    optional: [
      "mode", "simple", "conditional",
      "retry", "retryDelay"
    ]
  },

  call: {
    require: [],
    optional: [
      "mode",
      "simple", "output", "chain", "parallel",
      "scenario", "args", "inputs",
      "retry", "retryDelay", "timeout"
    ]
  },

  return: {
    require: [],
    optional: [
      "mode",
      "empty", "value", "object", "conditional",
      "valueType",
      "retry", "retryDelay"
    ]
  },

  throw: {
    require: [],
    optional: [
      "mode",
      "message", "structured", "preset",
      "error",
      "retry", "retryDelay"
    ]
  },

  switch: {
    require: ["expr", "cases"],
    optional: ["default", "retry", "retryDelay", "timeout"]
  },

  // ⭐ FIX v3.19.1 — bổ sung entry `if` (bị thiếu từ v3.12)
  if: {
    require: [],
    optional: [
      "branches", "default",
      "condMode", "cond", "condVisual", "condPreset",
      "then", "else",
      "retry", "retryDelay", "timeout"
    ]
  },

  // ============================================================
  // EXCEPTION (v3.15.0)
  // ============================================================
  try: {
    require: [],
    optional: [
      "mode",
      "simple", "withFinally", "multiCatch", "retryCatch",
      "do", "catch", "finally",
      "catchAs",
      "retry", "retryDelay"
    ]
  },

  retry: {
    require: [],
    optional: [
      "mode",
      "fixed", "exponential", "custom", "until",
      "retryIf", "onRetry",
      "do",
      "times", "delay", "backoff"
    ]
  },

  // ============================================================
  // ⭐ v3.17.0 — INTERACTION
  // ============================================================
  dialog: {
    require: [],
    optional: [
      // Shared
      "mode", "surface", "timeout",
      "as", "asAction", "defaultValue",
      // Mode-specific nested
      "notify", "alert", "confirm", "prompt", "custom",
      // Advanced
      "retry", "retryDelay"
    ]
  },

  // ============================================================
  // UTILITY
  // ============================================================
  log: {
    require: [],
    optional: [
      "mode",
      "message", "structured", "table",
      // Legacy flat
      "level",
      "retry", "retryDelay"
    ]
  },

  sleep: {
    require: [],
    optional: [
      "mode",
      "fixed", "random", "until",
      // Legacy flat
      "ms",
      "retry", "retryDelay"
    ]
  },

  parallel: {
    require: ["branches"],
    optional: []
  }
};

// ============================================================
// FACTORY — makeScenario
// ============================================================
/**
 * @param {Object<string, any>} [opts]
 */
export function makeScenario({ id, name, version = "1.0.0", inputs = {}, steps } = {}) {
  if (!id) throw new Error("scenario.id bắt buộc");
  return {
    $schema: SCHEMA_ID,
    tool: TOOL_NAME,
    id,
    name: name || id,
    version,
    inputs: inputs || {},
    steps: Array.isArray(steps) ? steps : []
  };
}

// ============================================================
// PRIVATE — VALIDATE INPUT STEP (nested + legacy flat)
// ============================================================
function isInputNestedShape(step) {
  const t = step.text;
  const m = step.mixed;
  return (
    (t && typeof t === "object" && !Array.isArray(t))
    || (m && typeof m === "object" && !Array.isArray(m))
  );
}

function validateInputSharedFlags(s, p, errs) {
  if (s.typeDelay !== undefined && (typeof s.typeDelay !== "number" || s.typeDelay < 0)) {
    errs.push(`${p} (input): "typeDelay" phải là số >= 0`);
  }
  if (s.humanLike !== undefined && typeof s.humanLike !== "boolean") {
    errs.push(`${p} (input): "humanLike" phải là boolean`);
  }
  if (s.pressEnter !== undefined && typeof s.pressEnter !== "boolean") {
    errs.push(`${p} (input): "pressEnter" phải là boolean`);
  }
  if (s.blurAfter !== undefined && typeof s.blurAfter !== "boolean") {
    errs.push(`${p} (input): "blurAfter" phải là boolean`);
  }
  if (s.trusted !== undefined && typeof s.trusted !== "boolean") {
    errs.push(`${p} (input): "trusted" phải là boolean`);
  }
}

function validateInputTextSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: text phải là object`);
    return;
  }
  if (sub.selector !== undefined && typeof sub.selector !== "string") {
    errs.push(`${sp}: "selector" phải là string`);
  }
  if (sub.index !== undefined && (typeof sub.index !== "number" || sub.index < 1)) {
    errs.push(`${sp}: "index" phải là số >= 1`);
  }
  if (sub.value === undefined || sub.value === null) {
    errs.push(`${sp}: thiếu "value"`);
  }
  if (sub.clear !== undefined && typeof sub.clear !== "boolean") {
    errs.push(`${sp}: "clear" phải là boolean`);
  }
}

function validateInputSequenceSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: sequence phải là object`);
    return;
  }
  if (sub.selector !== undefined && typeof sub.selector !== "string") {
    errs.push(`${sp}: "selector" phải là string`);
  }
  if (sub.index !== undefined && (typeof sub.index !== "number" || sub.index < 1)) {
    errs.push(`${sp}: "index" phải là số >= 1`);
  }
  if (!Array.isArray(sub.sequence)) {
    errs.push(`${sp}: "sequence" phải là array`);
    return;
  }
  if (sub.sequence.length === 0) {
    errs.push(`${sp}: "sequence" rỗng — cần ít nhất 1 phím`);
    return;
  }
  sub.sequence.forEach((k, ki) => {
    const kp = `${sp}.sequence[${ki}]`;
    if (!k || typeof k !== "object") {
      errs.push(`${kp}: phải là object { key, modifiers?, delayBefore?, delayAfter? }`);
      return;
    }
    if (!k.key || typeof k.key !== "string") {
      errs.push(`${kp}: thiếu "key" (string)`);
    }
    if (k.modifiers !== undefined) {
      if (!Array.isArray(k.modifiers)) {
        errs.push(`${kp}: "modifiers" phải là array`);
      } else {
        for (const m of k.modifiers) {
          if (!VALID_MODIFIERS.has(m)) {
            errs.push(`${kp}: modifier không hợp lệ "${m}"`);
          }
        }
      }
    }
    if (k.delayBefore !== undefined && (typeof k.delayBefore !== "number" || k.delayBefore < 0)) {
      errs.push(`${kp}: "delayBefore" phải là số >= 0`);
    }
    if (k.delayAfter !== undefined && (typeof k.delayAfter !== "number" || k.delayAfter < 0)) {
      errs.push(`${kp}: "delayAfter" phải là số >= 0`);
    }
  });
}

function validateInputMixedSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: mixed phải là object`);
    return;
  }
  if (sub.selector !== undefined && typeof sub.selector !== "string") {
    errs.push(`${sp}: "selector" phải là string`);
  }
  if (sub.index !== undefined && (typeof sub.index !== "number" || sub.index < 1)) {
    errs.push(`${sp}: "index" phải là số >= 1`);
  }
  if (typeof sub.text !== "string" || sub.text.length === 0) {
    errs.push(`${sp}: "text" phải là string không rỗng`);
  }
  if (sub.parseMacros !== undefined && typeof sub.parseMacros !== "boolean") {
    errs.push(`${sp}: "parseMacros" phải là boolean`);
  }
}

function validateInputLegacy(s, p, errs) {
  const mode = s.mode || "text";

  if (!VALID_INPUT_MODES.has(mode)) {
    errs.push(`${p} (input/legacy): "mode" không hợp lệ "${mode}"`);
    return;
  }

  if (mode === "text") {
    if (s.value === undefined || s.value === null) {
      errs.push(`${p} (input/legacy/mode=text): thiếu "value"`);
    }
  } else if (mode === "sequence") {
    if (!Array.isArray(s.sequence)) {
      errs.push(`${p} (input/legacy/mode=sequence): "sequence" phải là array`);
    } else if (s.sequence.length === 0) {
      errs.push(`${p} (input/legacy/mode=sequence): "sequence" rỗng`);
    }
  } else if (mode === "mixed") {
    if (typeof s.text !== "string" || s.text.length === 0) {
      errs.push(`${p} (input/legacy/mode=mixed): "text" phải là string không rỗng`);
    }
  }
}

function validateInputStep(s, p, errs) {
  validateInputSharedFlags(s, p, errs);

  if (isInputNestedShape(s)) {
    const mode = s.mode || "text";
    if (s.mode !== undefined && !VALID_INPUT_MODES.has(mode)) {
      errs.push(`${p} (input): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "text" && s.text !== undefined) {
      validateInputTextSub(s.text, `${p}.text`, errs);
    }
    if (mode === "sequence" && s.sequence !== undefined) {
      if (typeof s.sequence === "object" && !Array.isArray(s.sequence)) {
        validateInputSequenceSub(s.sequence, `${p}.sequence`, errs);
      }
    }
    if (mode === "mixed" && s.mixed !== undefined) {
      validateInputMixedSub(s.mixed, `${p}.mixed`, errs);
    }
    return;
  }

  validateInputLegacy(s, p, errs);
}

// ============================================================
// PRIVATE — VALIDATE CLICK STEP (nested + legacy flat)
// ============================================================
function isClickNestedShape(step) {
  const smp = step.simple;
  const cnd = step.conditional;
  return (
    (smp && typeof smp === "object" && !Array.isArray(smp))
    || (cnd && typeof cnd === "object" && !Array.isArray(cnd))
  );
}

function validateClickPreCondition(pre, pp, errs) {
  if (!pre || typeof pre !== "object") {
    errs.push(`${pp}: preCondition phải là object { state, textMatch? }`);
    return;
  }
  if (pre.state !== undefined && !VALID_CLICK_PRE_STATES.has(pre.state)) {
    errs.push(`${pp}: "state" không hợp lệ "${pre.state}"`);
  }
  if (pre.textMatch !== undefined && typeof pre.textMatch !== "string") {
    errs.push(`${pp}: "textMatch" phải là string (regex)`);
  }
}

function validateClickWaitAfter(wait, wp, errs) {
  if (!wait || typeof wait !== "object") {
    errs.push(`${wp}: waitAfter phải là object { kind, ... }`);
    return;
  }
  const kind = wait.kind || "none";
  if (!VALID_CLICK_WAIT_KINDS.has(kind)) {
    errs.push(`${wp}: "kind" không hợp lệ "${kind}"`);
    return;
  }
  if (kind === "time") {
    if (wait.time !== undefined && (typeof wait.time !== "number" || wait.time < 0)) {
      errs.push(`${wp} (kind=time): "time" phải là số >= 0`);
    }
  } else if (kind === "element") {
    if (typeof wait.selector !== "string" || wait.selector.trim() === "") {
      errs.push(`${wp} (kind=element): thiếu hoặc "selector" không hợp lệ`);
    }
    if (wait.state !== undefined && !VALID_WAIT_ELEMENT_STATES.has(wait.state)) {
      errs.push(`${wp} (kind=element): "state" không hợp lệ "${wait.state}"`);
    }
  } else if (kind === "nav") {
    if (wait.waitUntil !== undefined && !VALID_WAIT_NAV_STATES.has(wait.waitUntil)) {
      errs.push(`${wp} (kind=nav): "waitUntil" không hợp lệ "${wait.waitUntil}"`);
    }
  } else if (kind === "net") {
    if (typeof wait.urlPattern !== "string" || wait.urlPattern.trim() === "") {
      errs.push(`${wp} (kind=net): thiếu hoặc "urlPattern" không hợp lệ`);
    }
    if (wait.method !== undefined && !VALID_WAIT_NET_METHODS.has(wait.method)) {
      errs.push(`${wp} (kind=net): "method" không hợp lệ "${wait.method}"`);
    }
  }
}

function validateClickSeqItem(item, ip, errs) {
  if (!item || typeof item !== "object") {
    errs.push(`${ip}: sequence item phải là object`);
    return;
  }
  if (item.selector !== undefined && typeof item.selector !== "string") {
    errs.push(`${ip}: "selector" phải là string`);
  }
  if (item.index !== undefined && (typeof item.index !== "number" || item.index < 1)) {
    errs.push(`${ip}: "index" phải là số >= 1`);
  }
  if (item.button !== undefined && !VALID_CLICK_BUTTONS.has(item.button)) {
    errs.push(`${ip}: "button" không hợp lệ "${item.button}"`);
  }
  if (item.clickCount !== undefined && (typeof item.clickCount !== "number" || item.clickCount < 1)) {
    errs.push(`${ip}: "clickCount" phải là số >= 1`);
  }
  if (item.modifiers !== undefined) {
    if (!Array.isArray(item.modifiers)) {
      errs.push(`${ip}: "modifiers" phải là array`);
    } else {
      for (const m of item.modifiers) {
        if (!VALID_MODIFIERS.has(m)) errs.push(`${ip}: modifier không hợp lệ "${m}"`);
      }
    }
  }
  if (item.delayBefore !== undefined && (typeof item.delayBefore !== "number" || item.delayBefore < 0)) {
    errs.push(`${ip}: "delayBefore" phải là số >= 0`);
  }
  if (item.delayAfter !== undefined && (typeof item.delayAfter !== "number" || item.delayAfter < 0)) {
    errs.push(`${ip}: "delayAfter" phải là số >= 0`);
  }
}

function validateClickSimpleSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: simple phải là object`);
    return;
  }
  if (!sub.selector || typeof sub.selector !== "string") {
    errs.push(`${sp}: thiếu hoặc "selector" không hợp lệ`);
  }
  if (sub.index !== undefined && (typeof sub.index !== "number" || sub.index < 1)) {
    errs.push(`${sp}: "index" phải là số >= 1`);
  }
  if (sub.button !== undefined && !VALID_CLICK_BUTTONS.has(sub.button)) {
    errs.push(`${sp}: "button" không hợp lệ "${sub.button}"`);
  }
  if (sub.clickCount !== undefined && (typeof sub.clickCount !== "number" || sub.clickCount < 1)) {
    errs.push(`${sp}: "clickCount" phải là số >= 1`);
  }
  if (sub.modifiers !== undefined) {
    if (!Array.isArray(sub.modifiers)) {
      errs.push(`${sp}: "modifiers" phải là array`);
    } else {
      for (const m of sub.modifiers) {
        if (!VALID_MODIFIERS.has(m)) errs.push(`${sp}: modifier không hợp lệ "${m}"`);
      }
    }
  }
  if (sub.fallback !== undefined) {
    if (!Array.isArray(sub.fallback)) errs.push(`${sp}: "fallback" phải là array`);
    else {
      sub.fallback.forEach((f, i) => {
        if (typeof f !== "string") errs.push(`${sp}.fallback[${i}]: phải là string`);
      });
    }
  }
  if (sub.scrollIntoView !== undefined && typeof sub.scrollIntoView !== "boolean") {
    errs.push(`${sp}: "scrollIntoView" phải là boolean`);
  }
  if (sub.trusted !== undefined && typeof sub.trusted !== "boolean") {
    errs.push(`${sp}: "trusted" phải là boolean`);
  }
}

function validateClickConditionalSub(sub, sp, errs) {
  validateClickSimpleSub(sub, sp, errs);
  if (!sub || typeof sub !== "object") return;
  if (sub.preCondition !== undefined) {
    validateClickPreCondition(sub.preCondition, `${sp}.preCondition`, errs);
  }
  if (sub.waitAfter !== undefined) {
    validateClickWaitAfter(sub.waitAfter, `${sp}.waitAfter`, errs);
  }
}

function validateClickSequenceSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: sequence phải là object { selector?, index?, items[] }`);
    return;
  }
  if (sub.selector !== undefined && typeof sub.selector !== "string") {
    errs.push(`${sp}: "selector" phải là string`);
  }
  if (sub.index !== undefined && (typeof sub.index !== "number" || sub.index < 1)) {
    errs.push(`${sp}: "index" phải là số >= 1`);
  }
  if (!Array.isArray(sub.items)) {
    errs.push(`${sp}: "items" phải là array`);
    return;
  }
  if (sub.items.length === 0) {
    errs.push(`${sp}: "items" rỗng`);
    return;
  }
  sub.items.forEach((item, i) => validateClickSeqItem(item, `${sp}.items[${i}]`, errs));
}

function validateClickLegacy(s, p, errs) {
  const mode = s.mode;
  if (mode === undefined) {
    if (!s.selector || typeof s.selector !== "string") {
      errs.push(`${p} (click/legacy): thiếu hoặc "selector" không hợp lệ`);
    }
    if (s.modifiers !== undefined && typeof s.modifiers !== "string" && !Array.isArray(s.modifiers)) {
      errs.push(`${p} (click/legacy): "modifiers" phải là string hoặc array`);
    }
    return;
  }
  if (!VALID_CLICK_MODES.has(mode)) {
    errs.push(`${p} (click/legacy): "mode" không hợp lệ "${mode}"`);
    return;
  }
  if (mode === "simple" || mode === "conditional") {
    if (!s.selector || typeof s.selector !== "string") {
      errs.push(`${p} (click/legacy/mode=${mode}): thiếu hoặc "selector" không hợp lệ`);
    }
    if (s.index !== undefined && (typeof s.index !== "number" || s.index < 1)) {
      errs.push(`${p} (click/legacy): "index" phải là số >= 1`);
    }
    if (s.button !== undefined && !VALID_CLICK_BUTTONS.has(s.button)) {
      errs.push(`${p} (click/legacy): "button" không hợp lệ "${s.button}"`);
    }
    if (s.clickCount !== undefined && (typeof s.clickCount !== "number" || s.clickCount < 1)) {
      errs.push(`${p} (click/legacy): "clickCount" phải là số >= 1`);
    }
    if (s.modifiers !== undefined && !Array.isArray(s.modifiers)) {
      errs.push(`${p} (click/legacy): "modifiers" phải là array`);
    }
  }
  if (mode === "conditional") {
    if (s.preCondition !== undefined) validateClickPreCondition(s.preCondition, `${p}.preCondition`, errs);
    if (s.waitAfter !== undefined) validateClickWaitAfter(s.waitAfter, `${p}.waitAfter`, errs);
  }
  if (mode === "sequence") {
    if (!Array.isArray(s.sequence)) {
      errs.push(`${p} (click/legacy/mode=sequence): "sequence" phải là array`);
    } else if (s.sequence.length === 0) {
      errs.push(`${p} (click/legacy/mode=sequence): "sequence" rỗng`);
    }
  }
}

function validateClickStep(s, p, errs) {
  if (isClickNestedShape(s)) {
    const mode = s.mode || "simple";
    if (s.mode !== undefined && !VALID_CLICK_MODES.has(mode)) {
      errs.push(`${p} (click): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "simple" && s.simple !== undefined) {
      validateClickSimpleSub(s.simple, `${p}.simple`, errs);
    }
    if (mode === "conditional" && s.conditional !== undefined) {
      validateClickConditionalSub(s.conditional, `${p}.conditional`, errs);
    }
    if (mode === "sequence" && s.sequence !== undefined) {
      if (typeof s.sequence === "object" && !Array.isArray(s.sequence)) {
        validateClickSequenceSub(s.sequence, `${p}.sequence`, errs);
      }
    }
    return;
  }
  validateClickLegacy(s, p, errs);
}

// ============================================================
// PRIVATE — VALIDATE SET STEP (v3.14)
// ============================================================
function validateSetSource(src, sp, errs) {
  if (!src || typeof src !== "object") {
    errs.push(`${sp}: source phải là object { kind, expr?, index? }`);
    return;
  }
  if (!src.kind || !VALID_SET_SOURCE_KINDS.has(src.kind)) {
    errs.push(`${sp}: "kind" không hợp lệ "${src.kind}"`);
    return;
  }
  if (typeof src.expr !== "string" || src.expr.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "expr" không hợp lệ`);
  }
  if (src.kind === "array_index") {
    if (src.index !== undefined) {
      if (typeof src.index !== "number" || !Number.isInteger(src.index) || src.index < 0) {
        errs.push(`${sp} (kind=array_index): "index" phải là số nguyên >= 0`);
      }
    }
  }
}

function validateSetTransformChain(transforms, tp, errs) {
  if (!Array.isArray(transforms)) {
    errs.push(`${tp}: "transforms" phải là array`);
    return;
  }
  transforms.forEach((t, i) => validateExtractTransform(t, `${tp}[${i}]`, errs));
}

function validateSetAssignment(a, ap, errs) {
  if (!a || typeof a !== "object") {
    errs.push(`${ap}: assignment phải là object`);
    return;
  }
  if (!a.var || typeof a.var !== "string") {
    errs.push(`${ap}: thiếu "var"`);
  } else if (!IDENTIFIER_RE.test(a.var)) {
    errs.push(`${ap}: "var" không phải identifier hợp lệ "${a.var}"`);
  }
  const vt = a.valueType || "string";
  if (!VALID_SET_VALUE_TYPES.has(vt)) {
    errs.push(`${ap}: "valueType" không hợp lệ "${vt}"`);
  }
  if (a.scope !== undefined && !VALID_SET_SCOPES.has(a.scope)) {
    errs.push(`${ap}: "scope" không hợp lệ "${a.scope}"`);
  }
  if (a.transforms !== undefined) {
    validateSetTransformChain(a.transforms, `${ap}.transforms`, errs);
  }
}

function validateSetStep(s, p, errs) {
  const mode = s.mode;

  if (mode === undefined) {
    if (!s.var || typeof s.var !== "string") {
      errs.push(`${p} (set/legacy): thiếu hoặc "var" không hợp lệ`);
    } else if (!IDENTIFIER_RE.test(s.var)) {
      errs.push(`${p} (set/legacy): "var" không phải identifier hợp lệ "${s.var}"`);
    }
    if (s.value === undefined) errs.push(`${p} (set/legacy): thiếu "value"`);
    if (s.scope !== undefined && !VALID_SET_SCOPES.has(s.scope)) {
      errs.push(`${p} (set/legacy): "scope" không hợp lệ "${s.scope}"`);
    }
    return;
  }

  if (!VALID_SET_MODES.has(mode)) {
    errs.push(`${p} (set): "mode" không hợp lệ "${mode}"`);
    return;
  }

  if (mode === "value") {
    if (!s.var || typeof s.var !== "string") {
      errs.push(`${p} (set/mode=value): thiếu "var"`);
    } else if (!IDENTIFIER_RE.test(s.var)) {
      errs.push(`${p} (set/mode=value): "var" không phải identifier hợp lệ "${s.var}"`);
    }
    if (s.scope !== undefined && !VALID_SET_SCOPES.has(s.scope)) {
      errs.push(`${p} (set/mode=value): "scope" không hợp lệ "${s.scope}"`);
    }
    const vt = s.valueType || "string";
    if (!VALID_SET_VALUE_TYPES.has(vt)) {
      errs.push(`${p} (set/mode=value): "valueType" không hợp lệ "${vt}"`);
    }
    if (vt !== "null" && s.value === undefined) {
      errs.push(`${p} (set/mode=value): thiếu "value" (với valueType=${vt})`);
    }
    if (s.transforms !== undefined) validateSetTransformChain(s.transforms, `${p}.transforms`, errs);
  }
  else if (mode === "multi") {
    if (!Array.isArray(s.assignments)) {
      errs.push(`${p} (set/mode=multi): "assignments" phải là array`);
    } else if (s.assignments.length === 0) {
      errs.push(`${p} (set/mode=multi): "assignments" rỗng`);
    } else {
      s.assignments.forEach((a, i) => validateSetAssignment(a, `${p}.assignments[${i}]`, errs));
      const seen = new Set();
      s.assignments.forEach((a, i) => {
        if (!a || !a.var) return;
        if (seen.has(a.var)) errs.push(`${p}.assignments[${i}]: "var" trùng "${a.var}"`);
        seen.add(a.var);
      });
    }
  }
  else if (mode === "from") {
    if (!s.var || typeof s.var !== "string") {
      errs.push(`${p} (set/mode=from): thiếu "var"`);
    } else if (!IDENTIFIER_RE.test(s.var)) {
      errs.push(`${p} (set/mode=from): "var" không phải identifier hợp lệ "${s.var}"`);
    }
    if (s.scope !== undefined && !VALID_SET_SCOPES.has(s.scope)) {
      errs.push(`${p} (set/mode=from): "scope" không hợp lệ "${s.scope}"`);
    }
    if (!s.source) errs.push(`${p} (set/mode=from): thiếu "source"`);
    else validateSetSource(s.source, `${p}.source`, errs);
  }
  else if (mode === "expression") {
    if (!s.var || typeof s.var !== "string") {
      errs.push(`${p} (set/mode=expression): thiếu "var"`);
    } else if (!IDENTIFIER_RE.test(s.var)) {
      errs.push(`${p} (set/mode=expression): "var" không phải identifier hợp lệ "${s.var}"`);
    }
    if (s.scope !== undefined && !VALID_SET_SCOPES.has(s.scope)) {
      errs.push(`${p} (set/mode=expression): "scope" không hợp lệ "${s.scope}"`);
    }
    if (typeof s.expr !== "string" || s.expr.trim() === "") {
      errs.push(`${p} (set/mode=expression): thiếu hoặc "expr" không hợp lệ`);
    }
  }
}

// ============================================================
// PRIVATE — VALIDATE MATH STEP (v3.14)
// ============================================================
function validateMathStep(s, p, errs) {
  const mode = s.mode;

  if (mode === undefined) {
    if (!s.var || typeof s.var !== "string") {
      errs.push(`${p} (math/legacy): thiếu hoặc "var" không hợp lệ`);
    } else if (!IDENTIFIER_RE.test(s.var)) {
      errs.push(`${p} (math/legacy): "var" không phải identifier hợp lệ "${s.var}"`);
    }
    if (!s.op || typeof s.op !== "string") errs.push(`${p} (math/legacy): thiếu "op"`);
    if (s.value === undefined) errs.push(`${p} (math/legacy): thiếu "value"`);
    return;
  }

  if (!VALID_MATH_MODES.has(mode)) {
    errs.push(`${p} (math): "mode" không hợp lệ "${mode}"`);
    return;
  }

  if (mode === "basic") {
    if (!s.var || typeof s.var !== "string") {
      errs.push(`${p} (math/mode=basic): thiếu "var"`);
    } else if (!IDENTIFIER_RE.test(s.var)) {
      errs.push(`${p} (math/mode=basic): "var" không phải identifier hợp lệ "${s.var}"`);
    }
    if (!s.op || !VALID_MATH_BASIC_OPS.has(s.op)) {
      errs.push(`${p} (math/mode=basic): "op" không hợp lệ "${s.op}"`);
    }
    if (s.value === undefined) errs.push(`${p} (math/mode=basic): thiếu "value"`);
    if (s.output !== undefined && !VALID_MATH_OUTPUT.has(s.output)) {
      errs.push(`${p} (math/mode=basic): "output" không hợp lệ "${s.output}"`);
    }
  }
  else if (mode === "function") {
    if (!s.var || typeof s.var !== "string") {
      errs.push(`${p} (math/mode=function): thiếu "var"`);
    } else if (!IDENTIFIER_RE.test(s.var)) {
      errs.push(`${p} (math/mode=function): "var" không phải identifier hợp lệ "${s.var}"`);
    }
    if (!s.fn || !VALID_MATH_FUNCTIONS.has(s.fn)) {
      errs.push(`${p} (math/mode=function): "fn" không hợp lệ "${s.fn}"`);
    }
    if (!Array.isArray(s.args)) {
      errs.push(`${p} (math/mode=function): "args" phải là array`);
    } else if (s.args.length === 0) {
      const zeroArgFns = new Set(["random"]);
      if (s.fn && !zeroArgFns.has(s.fn)) {
        errs.push(`${p} (math/mode=function): "args" rỗng — cần ít nhất 1 tham số cho fn=${s.fn}`);
      }
    }
  }
  else if (mode === "compare") {
    if (!s.var || typeof s.var !== "string") {
      errs.push(`${p} (math/mode=compare): thiếu "var"`);
    } else if (!IDENTIFIER_RE.test(s.var)) {
      errs.push(`${p} (math/mode=compare): "var" không phải identifier hợp lệ "${s.var}"`);
    }
    if (!s.op || !VALID_MATH_COMPARE_OPS.has(s.op)) {
      errs.push(`${p} (math/mode=compare): "op" không hợp lệ "${s.op}"`);
    }
    if (s.left === undefined) errs.push(`${p} (math/mode=compare): thiếu "left"`);
    if (s.right === undefined) errs.push(`${p} (math/mode=compare): thiếu "right"`);
  }
  else if (mode === "expression") {
    if (!s.var || typeof s.var !== "string") {
      errs.push(`${p} (math/mode=expression): thiếu "var"`);
    } else if (!IDENTIFIER_RE.test(s.var)) {
      errs.push(`${p} (math/mode=expression): "var" không phải identifier hợp lệ "${s.var}"`);
    }
    if (typeof s.expr !== "string" || s.expr.trim() === "") {
      errs.push(`${p} (math/mode=expression): thiếu hoặc "expr" không hợp lệ`);
    }
  }
}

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

function validateForEachStep(s, p, errs) {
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

function validateWhileStep(s, p, errs) {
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

function validateBreakStep(s, p, errs) {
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

function validateContinueStep(s, p, errs) {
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

function validateCallStep(s, p, errs) {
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

function validateReturnStep(s, p, errs) {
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

function validateThrowStep(s, p, errs) {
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

function validateTryStep(s, p, errs) {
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

function validateRetryStep(s, p, errs) {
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

// ============================================================
// PRIVATE VALIDATORS CHO 9 ACTION CUỐI (v3.16.0)
// ============================================================

// ─── NAVIGATE ──────────────────────────────────────────────
function isNavigateNestedShape(step) {
  const s = step.simple; const r = step.relative; const h = step.history;
  return (s && typeof s === "object" && !Array.isArray(s) && "url" in s)
      || (r && typeof r === "object" && !Array.isArray(r) && "path" in r)
      || (h && typeof h === "object" && !Array.isArray(h) && "action" in h);
}

function validateNavigateWaitAfter(wait, wp, errs) {
  if (!wait || typeof wait !== "object") {
    errs.push(`${wp}: waitAfter phải là object { kind, ... }`);
    return;
  }
  const kind = wait.kind || "none";
  if (!VALID_CLICK_WAIT_KINDS.has(kind)) {
    errs.push(`${wp}: "kind" không hợp lệ "${kind}"`);
    return;
  }
  if (kind === "time") {
    if (wait.time !== undefined && (typeof wait.time !== "number" || wait.time < 0)) {
      errs.push(`${wp} (kind=time): "time" phải là số >= 0`);
    }
  } else if (kind === "element") {
    if (typeof wait.selector !== "string" || wait.selector.trim() === "") {
      errs.push(`${wp} (kind=element): thiếu hoặc "selector" không hợp lệ`);
    }
    if (wait.state !== undefined && !VALID_WAIT_ELEMENT_STATES.has(wait.state)) {
      errs.push(`${wp} (kind=element): "state" không hợp lệ "${wait.state}"`);
    }
  } else if (kind === "nav") {
    if (wait.waitUntil !== undefined && !VALID_WAIT_NAV_STATES.has(wait.waitUntil)) {
      errs.push(`${wp} (kind=nav): "waitUntil" không hợp lệ "${wait.waitUntil}"`);
    }
  } else if (kind === "net") {
    if (typeof wait.urlPattern !== "string" || wait.urlPattern.trim() === "") {
      errs.push(`${wp} (kind=net): thiếu hoặc "urlPattern" không hợp lệ`);
    }
    if (wait.method !== undefined && !VALID_WAIT_NET_METHODS.has(wait.method)) {
      errs.push(`${wp} (kind=net): "method" không hợp lệ "${wait.method}"`);
    }
  }
}

function validateNavigateSimpleSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: simple phải là object`); return;
  }
  if (typeof sub.url !== "string" || sub.url.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "url" không hợp lệ`);
  }
  if (sub.waitUntil !== undefined && !VALID_NAVIGATE_WAIT_UNTIL.has(sub.waitUntil)) {
    errs.push(`${sp}: "waitUntil" không hợp lệ "${sub.waitUntil}"`);
  }
}

function validateNavigateRelativeSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: relative phải là object`); return;
  }
  if (sub.base !== undefined && typeof sub.base !== "string") {
    errs.push(`${sp}: "base" phải là string`);
  }
  if (typeof sub.path !== "string" || sub.path.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "path" không hợp lệ`);
  } else if (/^https?:\/\//i.test(sub.path)) {
    errs.push(`${sp}: "path" phải là đường dẫn tương đối (không có http:// hoặc https://)`);
  }
  if (sub.waitUntil !== undefined && !VALID_NAVIGATE_WAIT_UNTIL.has(sub.waitUntil)) {
    errs.push(`${sp}: "waitUntil" không hợp lệ "${sub.waitUntil}"`);
  }
}

function validateNavigateHistorySub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: history phải là object`); return;
  }
  if (!sub.action || !VALID_NAVIGATE_HISTORY_ACTIONS.has(sub.action)) {
    errs.push(`${sp}: "action" không hợp lệ "${sub.action}" (chỉ dùng: ${[...VALID_NAVIGATE_HISTORY_ACTIONS].join(", ")})`);
  }
}

function validateNavigateStep(s, p, errs) {
  if (isNavigateNestedShape(s)) {
    const mode = s.mode || "simple";
    if (s.mode !== undefined && !VALID_NAVIGATE_MODES.has(mode)) {
      errs.push(`${p} (navigate): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "simple" && s.simple !== undefined)     validateNavigateSimpleSub(s.simple, `${p}.simple`, errs);
    if (mode === "relative" && s.relative !== undefined) validateNavigateRelativeSub(s.relative, `${p}.relative`, errs);
    if (mode === "history" && s.history !== undefined)   validateNavigateHistorySub(s.history, `${p}.history`, errs);
    if (s.waitAfter !== undefined) validateNavigateWaitAfter(s.waitAfter, `${p}.waitAfter`, errs);
    return;
  }
  // Legacy flat: { url, waitUntil }
  if (typeof s.url !== "string" || s.url.trim() === "") {
    errs.push(`${p} (navigate/legacy): thiếu hoặc "url" không hợp lệ`);
  }
  if (s.waitUntil !== undefined && !VALID_NAVIGATE_WAIT_UNTIL.has(s.waitUntil)) {
    errs.push(`${p} (navigate/legacy): "waitUntil" không hợp lệ "${s.waitUntil}"`);
  }
}

// ─── SELECT ────────────────────────────────────────────────
function isSelectNestedShape(step) {
  const v = step.value; const l = step.label;
  const oi = step.optionIndex; const m = step.multi;
  return (v && typeof v === "object" && !Array.isArray(v) && "value" in v)
      || (l && typeof l === "object" && !Array.isArray(l) && "label" in l)
      || (oi && typeof oi === "object" && !Array.isArray(oi) && "optionIndex" in oi)
      || (m && typeof m === "object" && !Array.isArray(m) && Array.isArray(m.values));
}

function validateSelectBaseFields(sub, sp, errs) {
  if (!sub.selector || typeof sub.selector !== "string") {
    errs.push(`${sp}: thiếu hoặc "selector" không hợp lệ`);
  }
  if (sub.index !== undefined && (typeof sub.index !== "number" || sub.index < 1)) {
    errs.push(`${sp}: "index" phải là số >= 1`);
  }
}

function validateSelectValueSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: value phải là object`); return;
  }
  validateSelectBaseFields(sub, sp, errs);
  if (sub.value === undefined || sub.value === null) {
    errs.push(`${sp}: thiếu "value"`);
  }
}

function validateSelectLabelSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: label phải là object`); return;
  }
  validateSelectBaseFields(sub, sp, errs);
  if (typeof sub.label !== "string" || sub.label.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "label" không hợp lệ`);
  }
}

function validateSelectOptionIndexSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: optionIndex phải là object`); return;
  }
  validateSelectBaseFields(sub, sp, errs);
  if (sub.optionIndex === undefined) {
    errs.push(`${sp}: thiếu "optionIndex"`);
  } else if (typeof sub.optionIndex !== "number" || !Number.isInteger(sub.optionIndex) || sub.optionIndex < 0) {
    errs.push(`${sp}: "optionIndex" phải là số nguyên >= 0`);
  }
}

function validateSelectMultiSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: multi phải là object`); return;
  }
  validateSelectBaseFields(sub, sp, errs);
  if (!Array.isArray(sub.values)) {
    errs.push(`${sp}: "values" phải là array`);
  } else if (sub.values.length === 0) {
    errs.push(`${sp}: "values" rỗng — cần ít nhất 1 giá trị`);
  }
}

function validateSelectStep(s, p, errs) {
  if (isSelectNestedShape(s)) {
    const mode = s.mode || "value";
    if (s.mode !== undefined && !VALID_SELECT_MODES.has(mode)) {
      errs.push(`${p} (select): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "value" && s.value !== undefined)             validateSelectValueSub(s.value, `${p}.value`, errs);
    if (mode === "label" && s.label !== undefined)             validateSelectLabelSub(s.label, `${p}.label`, errs);
    if (mode === "optionIndex" && s.optionIndex !== undefined) validateSelectOptionIndexSub(s.optionIndex, `${p}.optionIndex`, errs);
    if (mode === "multi" && s.multi !== undefined)             validateSelectMultiSub(s.multi, `${p}.multi`, errs);
    return;
  }
  // Legacy flat: { selector, index, value }
  if (!s.selector || typeof s.selector !== "string") {
    errs.push(`${p} (select/legacy): thiếu hoặc "selector" không hợp lệ`);
  }
  if (s.value === undefined || s.value === null) {
    errs.push(`${p} (select/legacy): thiếu "value"`);
  }
  if (s.index !== undefined && (typeof s.index !== "number" || s.index < 1)) {
    errs.push(`${p} (select/legacy): "index" phải là số >= 1`);
  }
}

// ─── CHECK ─────────────────────────────────────────────────
function isCheckNestedShape(step) {
  const s = step.simple; const g = step.group;
  return (s && typeof s === "object" && !Array.isArray(s) && "action" in s)
      || (g && typeof g === "object" && !Array.isArray(g) && Array.isArray(g.checkboxes));
}

function validateCheckItemSub(item, ip, errs) {
  if (!item || typeof item !== "object") {
    errs.push(`${ip}: item phải là object { selector, index?, action? }`); return;
  }
  if (!item.selector || typeof item.selector !== "string") {
    errs.push(`${ip}: thiếu hoặc "selector" không hợp lệ`);
  }
  if (item.index !== undefined && (typeof item.index !== "number" || item.index < 1)) {
    errs.push(`${ip}: "index" phải là số >= 1`);
  }
  if (item.action !== undefined && !VALID_CHECK_ACTIONS.has(item.action)) {
    errs.push(`${ip}: "action" không hợp lệ "${item.action}"`);
  }
}

function validateCheckSimpleSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: simple phải là object`); return;
  }
  if (!sub.selector || typeof sub.selector !== "string") {
    errs.push(`${sp}: thiếu hoặc "selector" không hợp lệ`);
  }
  if (sub.index !== undefined && (typeof sub.index !== "number" || sub.index < 1)) {
    errs.push(`${sp}: "index" phải là số >= 1`);
  }
  if (sub.action !== undefined && !VALID_CHECK_ACTIONS.has(sub.action)) {
    errs.push(`${sp}: "action" không hợp lệ "${sub.action}" (chỉ dùng: ${[...VALID_CHECK_ACTIONS].join(", ")})`);
  }
}

function validateCheckGroupSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: group phải là object`); return;
  }
  if (!Array.isArray(sub.checkboxes)) {
    errs.push(`${sp}: "checkboxes" phải là array`); return;
  }
  if (sub.checkboxes.length === 0) {
    errs.push(`${sp}: "checkboxes" rỗng — cần ít nhất 1 item`); return;
  }
  sub.checkboxes.forEach((item, i) => validateCheckItemSub(item, `${sp}.checkboxes[${i}]`, errs));
}

function validateCheckStep(s, p, errs) {
  if (isCheckNestedShape(s)) {
    const mode = s.mode || "simple";
    if (s.mode !== undefined && !VALID_CHECK_MODES.has(mode)) {
      errs.push(`${p} (check): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "simple" && s.simple !== undefined) validateCheckSimpleSub(s.simple, `${p}.simple`, errs);
    if (mode === "group" && s.group !== undefined)   validateCheckGroupSub(s.group, `${p}.group`, errs);
    return;
  }
  // Legacy flat: { selector, index, value: bool }
  if (!s.selector || typeof s.selector !== "string") {
    errs.push(`${p} (check/legacy): thiếu hoặc "selector" không hợp lệ`);
  }
  if (s.index !== undefined && (typeof s.index !== "number" || s.index < 1)) {
    errs.push(`${p} (check/legacy): "index" phải là số >= 1`);
  }
}

// ─── HOVER ─────────────────────────────────────────────────
function isHoverNestedShape(step) {
  const s = step.simple; const c = step.conditional;
  return (s && typeof s === "object" && !Array.isArray(s) && "selector" in s)
      || (c && typeof c === "object" && !Array.isArray(c) && "preCondition" in c);
}

function validateHoverSimpleSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: simple phải là object`); return;
  }
  if (!sub.selector || typeof sub.selector !== "string") {
    errs.push(`${sp}: thiếu hoặc "selector" không hợp lệ`);
  }
  if (sub.index !== undefined && (typeof sub.index !== "number" || sub.index < 1)) {
    errs.push(`${sp}: "index" phải là số >= 1`);
  }
}

function validateHoverConditionalSub(sub, sp, errs) {
  validateHoverSimpleSub(sub, sp, errs);
  if (!sub || typeof sub !== "object") return;
  if (sub.preCondition !== undefined) {
    validateClickPreCondition(sub.preCondition, `${sp}.preCondition`, errs);
  }
  if (sub.waitAfter !== undefined) {
    validateClickWaitAfter(sub.waitAfter, `${sp}.waitAfter`, errs);
  }
}

function validateHoverSeqItemSub(item, ip, errs) {
  if (!item || typeof item !== "object") {
    errs.push(`${ip}: item phải là object`); return;
  }
  if (!item.selector || typeof item.selector !== "string") {
    errs.push(`${ip}: thiếu hoặc "selector" không hợp lệ`);
  }
  if (item.index !== undefined && (typeof item.index !== "number" || item.index < 1)) {
    errs.push(`${ip}: "index" phải là số >= 1`);
  }
  if (item.delayBefore !== undefined && (typeof item.delayBefore !== "number" || item.delayBefore < 0)) {
    errs.push(`${ip}: "delayBefore" phải là số >= 0`);
  }
  if (item.delayAfter !== undefined && (typeof item.delayAfter !== "number" || item.delayAfter < 0)) {
    errs.push(`${ip}: "delayAfter" phải là số >= 0`);
  }
}

function validateHoverSequenceSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: sequence phải là object { items[] }`); return;
  }
  if (!Array.isArray(sub.items)) {
    errs.push(`${sp}: "items" phải là array`); return;
  }
  if (sub.items.length === 0) {
    errs.push(`${sp}: "items" rỗng — cần ít nhất 1 item`); return;
  }
  sub.items.forEach((item, i) => validateHoverSeqItemSub(item, `${sp}.items[${i}]`, errs));
}

function validateHoverStep(s, p, errs) {
  if (isHoverNestedShape(s)) {
    const mode = s.mode || "simple";
    if (s.mode !== undefined && !VALID_HOVER_MODES.has(mode)) {
      errs.push(`${p} (hover): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "simple" && s.simple !== undefined)           validateHoverSimpleSub(s.simple, `${p}.simple`, errs);
    if (mode === "conditional" && s.conditional !== undefined) validateHoverConditionalSub(s.conditional, `${p}.conditional`, errs);
    if (mode === "sequence" && s.sequence !== undefined)       validateHoverSequenceSub(s.sequence, `${p}.sequence`, errs);
    return;
  }
  // Legacy flat: { selector, index }
  if (!s.selector || typeof s.selector !== "string") {
    errs.push(`${p} (hover/legacy): thiếu hoặc "selector" không hợp lệ`);
  }
  if (s.index !== undefined && (typeof s.index !== "number" || s.index < 1)) {
    errs.push(`${p} (hover/legacy): "index" phải là số >= 1`);
  }
}

// ─── SCROLL ────────────────────────────────────────────────
function isScrollNestedShape(step) {
  const e = step.element; const p = step.page; const inf = step.infinite;
  return (e && typeof e === "object" && !Array.isArray(e) && "to" in e)
      || (p && typeof p === "object" && !Array.isArray(p) && "action" in p)
      || (inf && typeof inf === "object" && !Array.isArray(inf) && "maxScrolls" in inf);
}

function validateScrollElementSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: element phải là object`); return;
  }
  if (!sub.selector || typeof sub.selector !== "string") {
    errs.push(`${sp}: thiếu hoặc "selector" không hợp lệ`);
  }
  if (sub.index !== undefined && (typeof sub.index !== "number" || sub.index < 1)) {
    errs.push(`${sp}: "index" phải là số >= 1`);
  }
  if (sub.to !== undefined && !VALID_SCROLL_TO_TYPES.has(sub.to)) {
    errs.push(`${sp}: "to" không hợp lệ "${sub.to}"`);
  }
  if (sub.behavior !== undefined && !VALID_SCROLL_BEHAVIORS.has(sub.behavior)) {
    errs.push(`${sp}: "behavior" không hợp lệ "${sub.behavior}"`);
  }
}

function validateScrollPageSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: page phải là object`); return;
  }
  if (!sub.action || !VALID_SCROLL_PAGE_ACTIONS.has(sub.action)) {
    errs.push(`${sp}: "action" không hợp lệ "${sub.action}"`);
  }
  if (sub.axis !== undefined && !VALID_SCROLL_AXIS.has(sub.axis)) {
    errs.push(`${sp}: "axis" không hợp lệ "${sub.axis}"`);
  }
  if (sub.amount !== undefined && (typeof sub.amount !== "number" || sub.amount < 0)) {
    errs.push(`${sp}: "amount" phải là số >= 0`);
  }
  if (sub.behavior !== undefined && !VALID_SCROLL_BEHAVIORS.has(sub.behavior)) {
    errs.push(`${sp}: "behavior" không hợp lệ "${sub.behavior}"`);
  }
}

function validateScrollInfiniteSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: infinite phải là object`); return;
  }
  if (sub.containerSelector !== undefined && typeof sub.containerSelector !== "string") {
    errs.push(`${sp}: "containerSelector" phải là string`);
  }
  if (sub.maxScrolls !== undefined) {
    if (typeof sub.maxScrolls !== "number" || sub.maxScrolls < 1) {
      errs.push(`${sp}: "maxScrolls" phải là số >= 1`);
    }
  } else {
    errs.push(`${sp}: thiếu "maxScrolls" (bắt buộc để tránh infinite loop)`);
  }
  if (sub.waitTime !== undefined && (typeof sub.waitTime !== "number" || sub.waitTime < 0)) {
    errs.push(`${sp}: "waitTime" phải là số >= 0`);
  }
  if (sub.stopCond !== undefined && typeof sub.stopCond !== "string") {
    errs.push(`${sp}: "stopCond" phải là string`);
  }
  if (sub.scrollAmount !== undefined && (typeof sub.scrollAmount !== "number" || sub.scrollAmount <= 0)) {
    errs.push(`${sp}: "scrollAmount" phải là số > 0`);
  }
}

function validateScrollStep(s, p, errs) {
  if (isScrollNestedShape(s)) {
    const mode = s.mode || "element";
    if (s.mode !== undefined && !VALID_SCROLL_MODES.has(mode)) {
      errs.push(`${p} (scroll): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "element" && s.element !== undefined)   validateScrollElementSub(s.element, `${p}.element`, errs);
    if (mode === "page" && s.page !== undefined)         validateScrollPageSub(s.page, `${p}.page`, errs);
    if (mode === "infinite" && s.infinite !== undefined) validateScrollInfiniteSub(s.infinite, `${p}.infinite`, errs);
    return;
  }
  // Legacy flat: { selector, index, opt.to, opt.smooth }
  if (!s.selector || typeof s.selector !== "string") {
    errs.push(`${p} (scroll/legacy): thiếu hoặc "selector" không hợp lệ`);
  }
  if (s.index !== undefined && (typeof s.index !== "number" || s.index < 1)) {
    errs.push(`${p} (scroll/legacy): "index" phải là số >= 1`);
  }
  if (s.smooth !== undefined && typeof s.smooth !== "boolean") {
    errs.push(`${p} (scroll/legacy): "smooth" phải là boolean`);
  }
}

// ─── UPLOAD ────────────────────────────────────────────────
function isUploadNestedShape(step) {
  const f = step.file; const m = step.multi; const b = step.base64;
  return (f && typeof f === "object" && !Array.isArray(f) && "path" in f)
      || (m && typeof m === "object" && !Array.isArray(m) && Array.isArray(m.paths))
      || (b && typeof b === "object" && !Array.isArray(b) && "base64" in b);
}

function validateUploadBaseFields(sub, sp, errs) {
  if (!sub.selector || typeof sub.selector !== "string") {
    errs.push(`${sp}: thiếu hoặc "selector" không hợp lệ`);
  }
  if (sub.index !== undefined && (typeof sub.index !== "number" || sub.index < 1)) {
    errs.push(`${sp}: "index" phải là số >= 1`);
  }
}

function validateUploadFileSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: file phải là object`); return;
  }
  validateUploadBaseFields(sub, sp, errs);
  if (typeof sub.path !== "string" || sub.path.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "path" không hợp lệ`);
  }
}

function validateUploadMultiSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: multi phải là object`); return;
  }
  validateUploadBaseFields(sub, sp, errs);
  if (!Array.isArray(sub.paths)) {
    errs.push(`${sp}: "paths" phải là array`);
  } else if (sub.paths.length === 0) {
    errs.push(`${sp}: "paths" rỗng — cần ít nhất 1 path`);
  } else {
    sub.paths.forEach((pth, i) => {
      if (typeof pth !== "string" || pth.trim() === "") {
        errs.push(`${sp}.paths[${i}]: phải là string không rỗng`);
      }
    });
  }
}

function validateUploadBase64Sub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: base64 phải là object`); return;
  }
  validateUploadBaseFields(sub, sp, errs);
  if (typeof sub.filename !== "string" || sub.filename.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "filename" không hợp lệ`);
  }
  if (typeof sub.base64 !== "string" || sub.base64.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "base64" không hợp lệ`);
  }
  if (sub.mime !== undefined && typeof sub.mime !== "string") {
    errs.push(`${sp}: "mime" phải là string`);
  }
}

function validateUploadStep(s, p, errs) {
  if (isUploadNestedShape(s)) {
    const mode = s.mode || "file";
    if (s.mode !== undefined && !VALID_UPLOAD_MODES.has(mode)) {
      errs.push(`${p} (upload): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "file" && s.file !== undefined)     validateUploadFileSub(s.file, `${p}.file`, errs);
    if (mode === "multi" && s.multi !== undefined)   validateUploadMultiSub(s.multi, `${p}.multi`, errs);
    if (mode === "base64" && s.base64 !== undefined) validateUploadBase64Sub(s.base64, `${p}.base64`, errs);
    return;
  }
  // Legacy flat: { selector, index, path }
  if (!s.selector || typeof s.selector !== "string") {
    errs.push(`${p} (upload/legacy): thiếu hoặc "selector" không hợp lệ`);
  }
  if (typeof s.path !== "string" || s.path.trim() === "") {
    errs.push(`${p} (upload/legacy): thiếu hoặc "path" không hợp lệ`);
  }
  if (s.index !== undefined && (typeof s.index !== "number" || s.index < 1)) {
    errs.push(`${p} (upload/legacy): "index" phải là số >= 1`);
  }
}

// ─── SCREENSHOT ────────────────────────────────────────────
function isScreenshotNestedShape(step) {
  const v = step.viewport; const fp = step.fullpage;
  const e = step.element; const r = step.region;
  return (v && typeof v === "object" && !Array.isArray(v) && "as" in v)
      || (fp && typeof fp === "object" && !Array.isArray(fp) && "as" in fp)
      || (e && typeof e === "object" && !Array.isArray(e) && "selector" in e)
      || (r && typeof r === "object" && !Array.isArray(r) && "w" in r);
}

function validateScreenshotBaseFields(sub, sp, errs) {
  if (typeof sub.as !== "string" || sub.as.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "as" không hợp lệ`);
  } else if (!IDENTIFIER_RE.test(sub.as)) {
    errs.push(`${sp}: "as" không phải identifier hợp lệ "${sub.as}"`);
  }
  if (sub.format !== undefined && !VALID_SCREENSHOT_FORMATS.has(sub.format)) {
    errs.push(`${sp}: "format" không hợp lệ "${sub.format}"`);
  }
  if (sub.quality !== undefined && (typeof sub.quality !== "number" || sub.quality < 0 || sub.quality > 100)) {
    errs.push(`${sp}: "quality" phải là số trong [0, 100]`);
  }
}

function validateScreenshotViewportSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: viewport phải là object`); return;
  }
  validateScreenshotBaseFields(sub, sp, errs);
}

function validateScreenshotFullpageSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: fullpage phải là object`); return;
  }
  validateScreenshotBaseFields(sub, sp, errs);
}

function validateScreenshotElementSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: element phải là object`); return;
  }
  validateScreenshotBaseFields(sub, sp, errs);
  if (!sub.selector || typeof sub.selector !== "string") {
    errs.push(`${sp}: thiếu hoặc "selector" không hợp lệ`);
  }
  if (sub.index !== undefined && (typeof sub.index !== "number" || sub.index < 1)) {
    errs.push(`${sp}: "index" phải là số >= 1`);
  }
}

function validateScreenshotRegionSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: region phải là object`); return;
  }
  validateScreenshotBaseFields(sub, sp, errs);
  if (typeof sub.x !== "number") errs.push(`${sp}: "x" phải là số`);
  if (typeof sub.y !== "number") errs.push(`${sp}: "y" phải là số`);
  if (typeof sub.w !== "number" || sub.w <= 0) errs.push(`${sp}: "w" phải là số > 0`);
  if (typeof sub.h !== "number" || sub.h <= 0) errs.push(`${sp}: "h" phải là số > 0`);
}

function validateScreenshotSeqItemSub(item, ip, errs) {
  if (!item || typeof item !== "object") {
    errs.push(`${ip}: item phải là object`); return;
  }
  if (!item.selector || typeof item.selector !== "string") {
    errs.push(`${ip}: thiếu hoặc "selector" không hợp lệ`);
  }
  if (item.index !== undefined && (typeof item.index !== "number" || item.index < 1)) {
    errs.push(`${ip}: "index" phải là số >= 1`);
  }
  if (typeof item.as !== "string" || item.as.trim() === "") {
    errs.push(`${ip}: thiếu hoặc "as" không hợp lệ`);
  } else if (!IDENTIFIER_RE.test(item.as)) {
    errs.push(`${ip}: "as" không phải identifier hợp lệ "${item.as}"`);
  }
  if (item.format !== undefined && !VALID_SCREENSHOT_FORMATS.has(item.format)) {
    errs.push(`${ip}: "format" không hợp lệ "${item.format}"`);
  }
  if (item.quality !== undefined && (typeof item.quality !== "number" || item.quality < 0 || item.quality > 100)) {
    errs.push(`${ip}: "quality" phải là số trong [0, 100]`);
  }
}

function validateScreenshotSequenceSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: sequence phải là object { items[] }`); return;
  }
  if (!Array.isArray(sub.items)) {
    errs.push(`${sp}: "items" phải là array`); return;
  }
  if (sub.items.length === 0) {
    errs.push(`${sp}: "items" rỗng — cần ít nhất 1 item`); return;
  }
  sub.items.forEach((item, i) => validateScreenshotSeqItemSub(item, `${sp}.items[${i}]`, errs));
}

function validateScreenshotStep(s, p, errs) {
  if (isScreenshotNestedShape(s)) {
    const mode = s.mode || "viewport";
    if (s.mode !== undefined && !VALID_SCREENSHOT_MODES.has(mode)) {
      errs.push(`${p} (screenshot): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "viewport" && s.viewport !== undefined) validateScreenshotViewportSub(s.viewport, `${p}.viewport`, errs);
    if (mode === "fullpage" && s.fullpage !== undefined) validateScreenshotFullpageSub(s.fullpage, `${p}.fullpage`, errs);
    if (mode === "element" && s.element !== undefined)   validateScreenshotElementSub(s.element, `${p}.element`, errs);
    if (mode === "region" && s.region !== undefined)     validateScreenshotRegionSub(s.region, `${p}.region`, errs);
    if (mode === "sequence" && s.sequence !== undefined) validateScreenshotSequenceSub(s.sequence, `${p}.sequence`, errs);
    return;
  }
  // Legacy flat: { as, fullPage, selector }
  if (s.as !== undefined) {
    if (typeof s.as !== "string" || s.as.trim() === "") {
      errs.push(`${p} (screenshot/legacy): "as" phải là string không rỗng`);
    } else if (!IDENTIFIER_RE.test(s.as)) {
      errs.push(`${p} (screenshot/legacy): "as" không phải identifier hợp lệ "${s.as}"`);
    }
  }
  if (s.fullPage !== undefined && typeof s.fullPage !== "boolean") {
    errs.push(`${p} (screenshot/legacy): "fullPage" phải là boolean`);
  }
  if (s.selector !== undefined && typeof s.selector !== "string") {
    errs.push(`${p} (screenshot/legacy): "selector" phải là string`);
  }
  if (s.format !== undefined && !VALID_SCREENSHOT_FORMATS.has(s.format)) {
    errs.push(`${p} (screenshot/legacy): "format" không hợp lệ "${s.format}"`);
  }
  if (s.quality !== undefined && (typeof s.quality !== "number" || s.quality < 0 || s.quality > 100)) {
    errs.push(`${p} (screenshot/legacy): "quality" phải là số trong [0, 100]`);
  }
}

// ─── SLEEP ─────────────────────────────────────────────────
function isSleepNestedShape(step) {
  const f = step.fixed; const r = step.random; const u = step.until;
  return (f && typeof f === "object" && !Array.isArray(f) && "ms" in f)
      || (r && typeof r === "object" && !Array.isArray(r) && "min" in r)
      || (u && typeof u === "object" && !Array.isArray(u) && "cond" in u);
}

function validateSleepFixedSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: fixed phải là object { ms }`); return;
  }
  if (typeof sub.ms !== "number" || sub.ms < 0) {
    errs.push(`${sp}: "ms" phải là số >= 0`);
  }
}

function validateSleepRandomSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: random phải là object { min, max }`); return;
  }
  if (typeof sub.min !== "number" || sub.min < 0) {
    errs.push(`${sp}: "min" phải là số >= 0`);
  }
  if (typeof sub.max !== "number" || sub.max < 0) {
    errs.push(`${sp}: "max" phải là số >= 0`);
  }
  if (typeof sub.min === "number" && typeof sub.max === "number" && sub.min > sub.max) {
    errs.push(`${sp}: "min" (${sub.min}) phải nhỏ hơn hoặc bằng "max" (${sub.max})`);
  }
}

function validateSleepUntilSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: until phải là object { cond, maxMs, interval }`); return;
  }
  if (typeof sub.cond !== "string" || sub.cond.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "cond" không hợp lệ`);
  }
  if (sub.maxMs === undefined) {
    errs.push(`${sp}: thiếu "maxMs" (bắt buộc để tránh infinite loop)`);
  } else if (typeof sub.maxMs !== "number" || sub.maxMs <= 0) {
    errs.push(`${sp}: "maxMs" phải là số > 0`);
  }
  if (sub.interval !== undefined && (typeof sub.interval !== "number" || sub.interval < 0)) {
    errs.push(`${sp}: "interval" phải là số >= 0`);
  }
}

function validateSleepStep(s, p, errs) {
  if (isSleepNestedShape(s)) {
    const mode = s.mode || "fixed";
    if (s.mode !== undefined && !VALID_SLEEP_MODES.has(mode)) {
      errs.push(`${p} (sleep): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "fixed" && s.fixed !== undefined)   validateSleepFixedSub(s.fixed, `${p}.fixed`, errs);
    if (mode === "random" && s.random !== undefined) validateSleepRandomSub(s.random, `${p}.random`, errs);
    if (mode === "until" && s.until !== undefined)   validateSleepUntilSub(s.until, `${p}.until`, errs);
    return;
  }
  // Legacy flat: { ms }
  if (typeof s.ms !== "number" || s.ms < 0) {
    errs.push(`${p} (sleep/legacy): "ms" phải là số >= 0`);
  }
}

// ─── LOG ───────────────────────────────────────────────────
function isLogNestedShape(step) {
  const m = step.message; const s = step.structured; const t = step.table;
  return (m && typeof m === "object" && !Array.isArray(m) && "message" in m)
      || (s && typeof s === "object" && !Array.isArray(s) && "data" in s)
      || (t && typeof t === "object" && !Array.isArray(t) && Array.isArray(t.data));
}

function validateLogBaseFields(sub, sp, errs) {
  if (sub.level !== undefined && !VALID_LOG_LEVELS.has(sub.level)) {
    errs.push(`${sp}: "level" không hợp lệ "${sub.level}"`);
  }
}

function validateLogMessageSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: message phải là object { level, message }`); return;
  }
  validateLogBaseFields(sub, sp, errs);
  if (typeof sub.message !== "string") {
    errs.push(`${sp}: "message" phải là string`);
  }
}

function validateLogStructuredSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: structured phải là object { level, label, data }`); return;
  }
  validateLogBaseFields(sub, sp, errs);
  if (sub.label !== undefined && typeof sub.label !== "string") {
    errs.push(`${sp}: "label" phải là string`);
  }
  if (sub.data !== undefined) {
    if (typeof sub.data !== "object" || Array.isArray(sub.data) || sub.data === null) {
      errs.push(`${sp}: "data" phải là object (không phải array)`);
    }
  }
}

function validateLogTableSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: table phải là object { level, label, data[] }`); return;
  }
  validateLogBaseFields(sub, sp, errs);
  if (sub.label !== undefined && typeof sub.label !== "string") {
    errs.push(`${sp}: "label" phải là string`);
  }
  if (!Array.isArray(sub.data)) {
    errs.push(`${sp}: "data" phải là array`);
  }
}

function validateLogStep(s, p, errs) {
  if (isLogNestedShape(s)) {
    const mode = s.mode || "message";
    if (s.mode !== undefined && !VALID_LOG_MODES.has(mode)) {
      errs.push(`${p} (log): "mode" không hợp lệ "${s.mode}"`);
    }
    // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
    if (mode === "message" && s.message !== undefined)       validateLogMessageSub(s.message, `${p}.message`, errs);
    if (mode === "structured" && s.structured !== undefined) validateLogStructuredSub(s.structured, `${p}.structured`, errs);
    if (mode === "table" && s.table !== undefined)           validateLogTableSub(s.table, `${p}.table`, errs);
    return;
  }
  // Legacy flat: { level, message }
  if (typeof s.level !== "string" || !VALID_LOG_LEVELS.has(s.level)) {
    errs.push(`${p} (log/legacy): "level" không hợp lệ "${s.level}" (chỉ dùng: ${[...VALID_LOG_LEVELS].join(", ")})`);
  }
  if (typeof s.message !== "string") {
    errs.push(`${p} (log/legacy): "message" phải là string`);
  }
}

// ============================================================
// ⭐ v3.17.0 — PRIVATE VALIDATORS CHO DIALOG
// ============================================================

/**
 * Detect nested shape — có ít nhất 1 sub-object mode.
 */
function isDialogNestedShape(step) {
  const MODES = ["notify", "alert", "confirm", "prompt", "custom"];
  for (const m of MODES) {
    const sub = step[m];
    if (sub && typeof sub === "object" && !Array.isArray(sub)) return true;
  }
  return false;
}

/**
 * Validate shared top-level fields (mode, surface, timeout, as, asAction).
 */
function validateDialogSharedFields(s, p, errs) {
  const mode = s.mode;
  if (mode === undefined) {
    errs.push(`${p} (dialog): thiếu "mode"`);
  } else if (!VALID_DIALOG_MODES.has(mode)) {
    errs.push(`${p} (dialog): "mode" không hợp lệ "${mode}" (chỉ dùng: ${[...VALID_DIALOG_MODES].join(", ")})`);
  }

  if (s.surface !== undefined && !VALID_DIALOG_SURFACES.has(s.surface)) {
    errs.push(`${p} (dialog): "surface" không hợp lệ "${s.surface}"`);
  }

  if (s.timeout !== undefined) {
    if (typeof s.timeout !== "number" || !Number.isFinite(s.timeout) || s.timeout < 0) {
      errs.push(`${p} (dialog): "timeout" phải là số >= 0`);
    }
  }

  if (s.as !== undefined && s.as !== "") {
    if (typeof s.as !== "string" || !IDENTIFIER_RE.test(s.as)) {
      errs.push(`${p} (dialog): "as" không phải identifier hợp lệ "${s.as}"`);
    }
  }

  if (s.asAction !== undefined && s.asAction !== "") {
    if (typeof s.asAction !== "string" || !IDENTIFIER_RE.test(s.asAction)) {
      errs.push(`${p} (dialog): "asAction" không phải identifier hợp lệ "${s.asAction}"`);
    }
  }
}

/**
 * Validate 1 action button trong notify.actions.
 */
function validateDialogActionButton(btn, bp, errs) {
  if (!btn || typeof btn !== "object" || Array.isArray(btn)) {
    errs.push(`${bp}: action phải là object { label, kind?, value? }`);
    return;
  }
  if (typeof btn.label !== "string" || btn.label.trim() === "") {
    errs.push(`${bp}: thiếu hoặc "label" không hợp lệ`);
  }
  if (btn.kind !== undefined && !VALID_DIALOG_BUTTON_KINDS.has(btn.kind)) {
    errs.push(`${bp}: "kind" không hợp lệ "${btn.kind}" (chỉ dùng: ${[...VALID_DIALOG_BUTTON_KINDS].join(", ")})`);
  }
}

/**
 * Validate 1 button trong custom.buttons.
 */
function validateDialogButtonSub(btn, bp, errs) {
  if (!btn || typeof btn !== "object" || Array.isArray(btn)) {
    errs.push(`${bp}: button phải là object { id, label, kind?, value? }`);
    return;
  }
  if (typeof btn.id !== "string" || btn.id.trim() === "") {
    errs.push(`${bp}: thiếu hoặc "id" không hợp lệ`);
  }
  if (typeof btn.label !== "string" || btn.label.trim() === "") {
    errs.push(`${bp}: thiếu hoặc "label" không hợp lệ`);
  }
  if (btn.kind !== undefined && !VALID_DIALOG_BUTTON_KINDS.has(btn.kind)) {
    errs.push(`${bp}: "kind" không hợp lệ "${btn.kind}"`);
  }
}

/**
 * Validate input sub-object của custom mode.
 */
function validateDialogInputSub(input, ip, errs) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    errs.push(`${ip}: input phải là object { enabled, placeholder?, initialValue?, password? }`);
    return;
  }
  if (input.enabled !== undefined && typeof input.enabled !== "boolean") {
    errs.push(`${ip}: "enabled" phải là boolean`);
  }
  if (input.placeholder !== undefined && typeof input.placeholder !== "string") {
    errs.push(`${ip}: "placeholder" phải là string`);
  }
  if (input.initialValue !== undefined && typeof input.initialValue !== "string") {
    errs.push(`${ip}: "initialValue" phải là string`);
  }
  if (input.password !== undefined && typeof input.password !== "boolean") {
    errs.push(`${ip}: "password" phải là boolean`);
  }
}

// ─── notify ───
function validateDialogNotifySub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: notify phải là object`);
    return;
  }
  if (sub.kind !== undefined && !VALID_DIALOG_NOTIFY_KINDS.has(sub.kind)) {
    errs.push(`${sp}: "kind" không hợp lệ "${sub.kind}" (chỉ dùng: ${[...VALID_DIALOG_NOTIFY_KINDS].join(", ")})`);
  }
  if (sub.title !== undefined && typeof sub.title !== "string") {
    errs.push(`${sp}: "title" phải là string`);
  }
  if (sub.message !== undefined && typeof sub.message !== "string") {
    errs.push(`${sp}: "message" phải là string`);
  }
  if (sub.icon !== undefined && typeof sub.icon !== "string") {
    errs.push(`${sp}: "icon" phải là string`);
  }
  if (sub.duration !== undefined) {
    if (typeof sub.duration !== "number" || sub.duration < 0) {
      errs.push(`${sp}: "duration" phải là số >= 0`);
    }
  }
  if (sub.actions !== undefined) {
    if (!Array.isArray(sub.actions)) {
      errs.push(`${sp}: "actions" phải là array`);
    } else if (sub.actions.length > MAX_DIALOG_ACTIONS) {
      errs.push(`${sp}: "actions" vượt quá ${MAX_DIALOG_ACTIONS} (hiện tại ${sub.actions.length})`);
    } else {
      sub.actions.forEach((a, i) => validateDialogActionButton(a, `${sp}.actions[${i}]`, errs));
    }
  }
}

// ─── alert ───
function validateDialogAlertSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: alert phải là object`);
    return;
  }
  if (sub.title !== undefined && typeof sub.title !== "string") {
    errs.push(`${sp}: "title" phải là string`);
  }
  if (sub.message !== undefined && typeof sub.message !== "string") {
    errs.push(`${sp}: "message" phải là string`);
  }
  if (sub.icon !== undefined && typeof sub.icon !== "string") {
    errs.push(`${sp}: "icon" phải là string`);
  }
  if (sub.okLabel !== undefined) {
    if (typeof sub.okLabel !== "string" || sub.okLabel.trim() === "") {
      errs.push(`${sp}: "okLabel" phải là string không rỗng`);
    }
  }
}

// ─── confirm ───
function validateDialogConfirmSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: confirm phải là object`);
    return;
  }
  if (sub.title !== undefined && typeof sub.title !== "string") {
    errs.push(`${sp}: "title" phải là string`);
  }
  if (sub.message !== undefined && typeof sub.message !== "string") {
    errs.push(`${sp}: "message" phải là string`);
  }
  if (sub.icon !== undefined && typeof sub.icon !== "string") {
    errs.push(`${sp}: "icon" phải là string`);
  }
  if (sub.okLabel !== undefined) {
    if (typeof sub.okLabel !== "string" || sub.okLabel.trim() === "") {
      errs.push(`${sp}: "okLabel" phải là string không rỗng`);
    }
  }
  if (sub.cancelLabel !== undefined) {
    if (typeof sub.cancelLabel !== "string" || sub.cancelLabel.trim() === "") {
      errs.push(`${sp}: "cancelLabel" phải là string không rỗng`);
    }
  }
  if (sub.okKind !== undefined && !VALID_DIALOG_OK_KINDS.has(sub.okKind)) {
    errs.push(`${sp}: "okKind" không hợp lệ "${sub.okKind}" (chỉ dùng: ${[...VALID_DIALOG_OK_KINDS].join(", ")})`);
  }
  if (sub.cancelKind !== undefined && sub.cancelKind !== "cancel") {
    errs.push(`${sp}: "cancelKind" phải là "cancel"`);
  }
}

// ─── prompt ───
function validateDialogPromptSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: prompt phải là object`);
    return;
  }
  if (sub.title !== undefined && typeof sub.title !== "string") {
    errs.push(`${sp}: "title" phải là string`);
  }
  if (sub.message !== undefined && typeof sub.message !== "string") {
    errs.push(`${sp}: "message" phải là string`);
  }
  if (sub.icon !== undefined && typeof sub.icon !== "string") {
    errs.push(`${sp}: "icon" phải là string`);
  }
  if (sub.placeholder !== undefined && typeof sub.placeholder !== "string") {
    errs.push(`${sp}: "placeholder" phải là string`);
  }
  if (sub.initialValue !== undefined && typeof sub.initialValue !== "string") {
    errs.push(`${sp}: "initialValue" phải là string`);
  }
  if (sub.password !== undefined && typeof sub.password !== "boolean") {
    errs.push(`${sp}: "password" phải là boolean`);
  }
  if (sub.okLabel !== undefined) {
    if (typeof sub.okLabel !== "string" || sub.okLabel.trim() === "") {
      errs.push(`${sp}: "okLabel" phải là string không rỗng`);
    }
  }
  if (sub.cancelLabel !== undefined) {
    if (typeof sub.cancelLabel !== "string" || sub.cancelLabel.trim() === "") {
      errs.push(`${sp}: "cancelLabel" phải là string không rỗng`);
    }
  }
}

// ─── custom ───
function validateDialogCustomSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: custom phải là object`);
    return;
  }
  if (sub.title !== undefined && typeof sub.title !== "string") {
    errs.push(`${sp}: "title" phải là string`);
  }
  if (sub.message !== undefined && typeof sub.message !== "string") {
    errs.push(`${sp}: "message" phải là string`);
  }
  if (sub.icon !== undefined && typeof sub.icon !== "string") {
    errs.push(`${sp}: "icon" phải là string`);
  }
  if (sub.closeOnEsc !== undefined && typeof sub.closeOnEsc !== "boolean") {
    errs.push(`${sp}: "closeOnEsc" phải là boolean`);
  }

  // Buttons
  if (!Array.isArray(sub.buttons)) {
    errs.push(`${sp}: "buttons" phải là array`);
  } else if (sub.buttons.length < MIN_DIALOG_BUTTONS) {
    errs.push(`${sp}: "buttons" cần ít nhất ${MIN_DIALOG_BUTTONS} nút`);
  } else if (sub.buttons.length > MAX_DIALOG_BUTTONS) {
    errs.push(`${sp}: "buttons" vượt quá ${MAX_DIALOG_BUTTONS} nút (hiện tại ${sub.buttons.length})`);
  } else {
    sub.buttons.forEach((btn, i) => validateDialogButtonSub(btn, `${sp}.buttons[${i}]`, errs));
    // Check unique IDs
    const ids = new Set();
    sub.buttons.forEach((btn, i) => {
      if (!btn || typeof btn.id !== "string" || !btn.id) return;
      if (ids.has(btn.id)) {
        errs.push(`${sp}.buttons[${i}]: "id" trùng "${btn.id}"`);
      }
      ids.add(btn.id);
    });
  }

  // Input (optional)
  if (sub.input !== undefined) {
    validateDialogInputSub(sub.input, `${sp}.input`, errs);
  }
}

// ─── MAIN dialog ───
function validateDialogStep(s, p, errs) {
  if (!isDialogNestedShape(s)) {
    // Legacy flat — chỉ check mode cơ bản
    if (s.mode !== undefined && !VALID_DIALOG_MODES.has(s.mode)) {
      errs.push(`${p} (dialog/legacy): "mode" không hợp lệ "${s.mode}"`);
    }
    return;
  }

  validateDialogSharedFields(s, p, errs);

  // Require sub-object cho mode hiện tại
  const mode = s.mode;
  if (mode && VALID_DIALOG_MODES.has(mode)) {
    const sub = s[mode];
    if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
      errs.push(`${p} (dialog): mode="${mode}" cần sub-object "${mode}"`);
    }
  }

  // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
  if (mode === "notify" && s.notify !== undefined)   validateDialogNotifySub(s.notify, `${p}.notify`, errs);
  if (mode === "alert" && s.alert !== undefined)     validateDialogAlertSub(s.alert, `${p}.alert`, errs);
  if (mode === "confirm" && s.confirm !== undefined) validateDialogConfirmSub(s.confirm, `${p}.confirm`, errs);
  if (mode === "prompt" && s.prompt !== undefined)   validateDialogPromptSub(s.prompt, `${p}.prompt`, errs);
  if (mode === "custom" && s.custom !== undefined)   validateDialogCustomSub(s.custom, `${p}.custom`, errs);
}

// ============================================================
// PRIVATE — VALIDATE EXTRACT TRANSFORM
// ============================================================
function validateExtractTransform(t, tp, errs) {
  if (!t || typeof t !== "object") {
    errs.push(`${tp}: transform phải là object`); return;
  }
  if (!t.type || typeof t.type !== "string") {
    errs.push(`${tp}: transform thiếu "type"`); return;
  }
  if (!VALID_EXTRACT_TRANSFORMS.has(t.type)) {
    errs.push(`${tp}: transform type không hợp lệ "${t.type}"`); return;
  }

  switch (t.type) {
    case "regex":
      if (!t.pattern || typeof t.pattern !== "string") errs.push(`${tp} (regex): thiếu "pattern" (string)`);
      if (t.group !== undefined && (typeof t.group !== "number" || t.group < 0)) {
        errs.push(`${tp} (regex): "group" phải là số >= 0`);
      }
      break;
    case "replace":
      if (t.find === undefined) errs.push(`${tp} (replace): thiếu "find"`);
      break;
    case "split":
      if (t.sep === undefined) errs.push(`${tp} (split): thiếu "sep"`);
      break;
    case "join":
      if (t.sep === undefined) errs.push(`${tp} (join): thiếu "sep"`);
      break;
  }
}

// ============================================================
// PRIVATE — VALIDATE EXTRACT BINDING
// ============================================================
function validateExtractBinding(bind, bp, errs) {
  if (!bind || typeof bind !== "object") {
    errs.push(`${bp}: binding phải là object`); return;
  }
  if (bind.enabled === false) return;

  if (!bind.as) errs.push(`${bp}: thiếu "as" (tên biến nhận kết quả)`);
  else if (typeof bind.as !== "string") errs.push(`${bp}: "as" phải là string`);
  else if (!IDENTIFIER_RE.test(bind.as)) errs.push(`${bp}: "as" không phải identifier hợp lệ "${bind.as}"`);

  const mode = bind.mode || "text";
  if (!VALID_EXTRACT_MODES.has(mode)) {
    errs.push(`${bp}: "mode" không hợp lệ "${mode}"`); return;
  }

  if (mode !== "meta") {
    if (!bind.selector || typeof bind.selector !== "string") {
      errs.push(`${bp} (extract/mode=${mode}): thiếu "selector"`);
    }
  }
  if (mode === "attr") {
    if (!bind.attr || typeof bind.attr !== "string") errs.push(`${bp} (extract/mode=attr): thiếu "attr"`);
  }
  if (mode === "html") {
    if (bind.htmlType !== undefined && !VALID_HTML_TYPES.has(bind.htmlType)) {
      errs.push(`${bp} (extract/mode=html): "htmlType" không hợp lệ "${bind.htmlType}"`);
    }
  }
  if (mode === "css") {
    if (!bind.cssProp || typeof bind.cssProp !== "string") errs.push(`${bp} (extract/mode=css): thiếu "cssProp"`);
  }
  if (mode === "meta") {
    if (!Array.isArray(bind.metaFields) || bind.metaFields.length === 0) {
      errs.push(`${bp} (extract/mode=meta): "metaFields" phải là array không rỗng`);
    } else {
      bind.metaFields.forEach((f, fi) => {
        if (typeof f !== "string" || !f) errs.push(`${bp}.metaFields[${fi}]: phải là string không rỗng`);
      });
    }
  }
  if (mode === "list" && bind.listObjectMode === true) {
    if (!Array.isArray(bind.listFields) || bind.listFields.length === 0) {
      errs.push(`${bp} (extract/mode=list, listObjectMode=true): "listFields" phải là array không rỗng`);
    } else {
      bind.listFields.forEach((f, fi) => {
        const fp = `${bp}.listFields[${fi}]`;
        if (!f || typeof f !== "object") { errs.push(`${fp}: phải là object`); return; }
        if (!f.key || typeof f.key !== "string") errs.push(`${fp}: thiếu "key"`);
        if (!f.selector || typeof f.selector !== "string") errs.push(`${fp}: thiếu "selector"`);
      });
    }
  }
  if (bind.indexMode !== undefined && !VALID_INDEX_MODES.has(bind.indexMode)) {
    errs.push(`${bp}: "indexMode" không hợp lệ "${bind.indexMode}"`);
  }
  if (bind.transforms !== undefined) {
    if (!Array.isArray(bind.transforms)) errs.push(`${bp}: "transforms" phải là array`);
    else bind.transforms.forEach((t, ti) => validateExtractTransform(t, `${bp}.transforms[${ti}]`, errs));
  }
  if (mode === "table" && bind.tableOptions) {
    const to = bind.tableOptions;
    if (to.headerRow !== undefined && (typeof to.headerRow !== "number" || to.headerRow < -1)) {
      errs.push(`${bp}.tableOptions: "headerRow" phải là số >= -1`);
    }
    if (to.maxRows !== undefined && (typeof to.maxRows !== "number" || to.maxRows < 0)) {
      errs.push(`${bp}.tableOptions: "maxRows" phải là số >= 0`);
    }
    if (to.columns !== undefined && !Array.isArray(to.columns)) {
      errs.push(`${bp}.tableOptions: "columns" phải là array`);
    }
  }
}

// ============================================================
// PRIVATE — VALIDATE EXTRACT STEP
// ============================================================
function validateExtractStep(s, p, errs) {
  const hasBindings = Array.isArray(s.extractBindings) && s.extractBindings.length > 0;
  const isLegacy = !hasBindings && (
    s.selector || s.as || s.multi ||
    s.opt?.attr || s.opt?.regex
  );

  if (isLegacy) {
    if (!s.selector) errs.push(`${p} (extract/legacy): thiếu "selector"`);
    if (!s.as) errs.push(`${p} (extract/legacy): thiếu "as"`);
    else if (!IDENTIFIER_RE.test(s.as)) {
      errs.push(`${p} (extract/legacy): "as" không phải identifier hợp lệ "${s.as}"`);
    }
    return;
  }

  if (!Array.isArray(s.extractBindings)) {
    errs.push(`${p} (extract): cần "extractBindings" (array) hoặc field legacy (selector + as)`);
    return;
  }
  if (s.extractBindings.length === 0) {
    errs.push(`${p} (extract): "extractBindings" rỗng — cần ít nhất 1 binding`);
    return;
  }
  s.extractBindings.forEach((bind, bi) => validateExtractBinding(bind, `${p}.extractBindings[${bi}]`, errs));

  const asSet = new Set();
  s.extractBindings.forEach((bind, bi) => {
    if (!bind || bind.enabled === false) return;
    if (!bind.as) return;
    if (asSet.has(bind.as)) errs.push(`${p}.extractBindings[${bi}]: "as" trùng biến "${bind.as}"`);
    asSet.add(bind.as);
  });
}

// ============================================================
// PRIVATE — VALIDATE IF BRANCH
// ============================================================
function validateIfBranch(branch, bp, errs) {
  if (!branch || typeof branch !== "object") {
    errs.push(`${bp}: branch phải là object { id?, cond, do }`); return;
  }
  if (branch.id !== undefined && typeof branch.id !== "string") {
    errs.push(`${bp}: "id" phải là string`);
  }
  if (typeof branch.cond !== "string" || branch.cond.trim() === "") {
    errs.push(`${bp}: thiếu hoặc "cond" không hợp lệ (phải là string không rỗng)`);
  }
}

function validateIfVisualCond(cv, cp, errs) {
  if (!cv || typeof cv !== "object") {
    errs.push(`${cp}: condVisual phải là object`); return;
  }
  if (cv.logic !== undefined && !VALID_IF_LOGIC.has(cv.logic)) {
    errs.push(`${cp}: "logic" không hợp lệ "${cv.logic}"`);
  }
  if (!Array.isArray(cv.rows)) {
    errs.push(`${cp}: "rows" phải là array`); return;
  }
  cv.rows.forEach((row, i) => {
    const rp = `${cp}.rows[${i}]`;
    if (!row || typeof row !== "object") { errs.push(`${rp}: row phải là object`); return; }
    if (typeof row.left !== "string" || row.left.trim() === "") {
      errs.push(`${rp}: thiếu hoặc "left" không hợp lệ`);
    }
    if (typeof row.op !== "string" || !VALID_IF_OPERATORS.has(row.op)) {
      errs.push(`${rp}: "op" không hợp lệ "${row.op}"`); return;
    }
    if (row.op !== "isEmpty" && row.op !== "isNotEmpty") {
      if (row.right === undefined || row.right === null) {
        errs.push(`${rp}: "right" bắt buộc với op "${row.op}"`);
      }
    }
  });
}

function validateIfPreset(cp, cpPath, errs) {
  if (!cp || typeof cp !== "object") {
    errs.push(`${cpPath}: condPreset phải là object`); return;
  }
  if (cp.type !== undefined && cp.type !== "") {
    if (typeof cp.type !== "string" || !VALID_IF_PRESET_TYPES.has(cp.type)) {
      errs.push(`${cpPath}: "type" không hợp lệ "${cp.type}"`);
    }
  }
  if (cp.params !== undefined) {
    if (typeof cp.params !== "object" || cp.params === null || Array.isArray(cp.params)) {
      errs.push(`${cpPath}: "params" phải là object`);
    }
  }
}

function validateIfStep(s, p, errs) {
  const hasBranches = Array.isArray(s.branches) && s.branches.length > 0;
  const isLegacy = !hasBranches && (s.then !== undefined || s.else !== undefined || s.cond !== undefined);

  if (isLegacy) {
    if (typeof s.cond !== "string" || s.cond.trim() === "") {
      errs.push(`${p} (if/legacy): thiếu hoặc "cond" không hợp lệ`);
    }
    return;
  }

  if (!Array.isArray(s.branches)) {
    errs.push(`${p} (if): cần "branches" (array) hoặc field legacy (cond + then)`);
    return;
  }
  if (s.branches.length === 0) {
    errs.push(`${p} (if): "branches" rỗng — cần ít nhất 1 branch`);
    return;
  }
  s.branches.forEach((br, i) => validateIfBranch(br, `${p}.branches[${i}]`, errs));

  if (s.condMode !== undefined && !VALID_IF_COND_MODES.has(s.condMode)) {
    errs.push(`${p} (if): "condMode" không hợp lệ "${s.condMode}"`);
  }
  if (s.cond !== undefined && typeof s.cond !== "string") {
    errs.push(`${p} (if): "cond" phải là string`);
  }
  if (s.condVisual !== undefined) validateIfVisualCond(s.condVisual, `${p}.condVisual`, errs);
  if (s.condPreset !== undefined) validateIfPreset(s.condPreset, `${p}.condPreset`, errs);
  if (s.default !== undefined && !Array.isArray(s.default)) {
    errs.push(`${p} (if): "default" phải là array`);
  }
}

// ============================================================
// PRIVATE — VALIDATE WAIT STEP
// ============================================================
function validateWaitSelector(sel, sp, errs) {
  if (typeof sel === "string") {
    if (sel.trim() === "") errs.push(`${sp}: selector rỗng`);
    return;
  }
  if (!sel || typeof sel !== "object") {
    errs.push(`${sp}: selector phải là string hoặc object { selector, label?, priority? }`);
    return;
  }
  if (typeof sel.selector !== "string" || sel.selector.trim() === "") {
    errs.push(`${sp}: thiếu hoặc "selector" không hợp lệ`);
  }
  if (sel.label !== undefined && typeof sel.label !== "string") {
    errs.push(`${sp}: "label" phải là string`);
  }
  if (sel.priority !== undefined) {
    if (typeof sel.priority !== "number" || !Number.isFinite(sel.priority)) {
      errs.push(`${sp}: "priority" phải là số`);
    }
  }
}

function validateWaitStep(s, p, errs) {
  const mode = s.mode;
  if (!VALID_WAIT_MODES.has(mode)) {
    errs.push(`${p} (wait): "mode" không hợp lệ "${mode}"`);
    return;
  }
  if (s.timeout !== undefined) {
    if (typeof s.timeout !== "number" || s.timeout < 0) {
      errs.push(`${p} (wait): "timeout" phải là số >= 0`);
    }
  }
  switch (mode) {
    case "element": {
      if (!s.selector || typeof s.selector !== "string") {
        errs.push(`${p} (wait/mode=element): thiếu "selector"`);
      }
      if (s.index !== undefined && (typeof s.index !== "number" || s.index < 1)) {
        errs.push(`${p} (wait/mode=element): "index" phải là số >= 1`);
      }
      if (s.state !== undefined && !VALID_WAIT_ELEMENT_STATES.has(s.state)) {
        errs.push(`${p} (wait/mode=element): "state" không hợp lệ "${s.state}"`);
      }
      break;
    }
    case "nav": {
      if (s.waitUntil !== undefined && !VALID_WAIT_NAV_STATES.has(s.waitUntil)) {
        errs.push(`${p} (wait/mode=nav): "waitUntil" không hợp lệ "${s.waitUntil}"`);
      }
      break;
    }
    case "net": {
      if (!s.urlPattern || typeof s.urlPattern !== "string") {
        errs.push(`${p} (wait/mode=net): thiếu "urlPattern" (regex string)`);
      }
      if (s.method !== undefined && !VALID_WAIT_NET_METHODS.has(s.method)) {
        errs.push(`${p} (wait/mode=net): "method" không hợp lệ "${s.method}"`);
      }
      if (s.statusCode !== undefined && typeof s.statusCode !== "string") {
        errs.push(`${p} (wait/mode=net): "statusCode" phải là string (regex)`);
      }
      break;
    }
    case "any": {
      if (!Array.isArray(s.selectors)) {
        errs.push(`${p} (wait/mode=any): "selectors" phải là array`); break;
      }
      if (s.selectors.length === 0) {
        errs.push(`${p} (wait/mode=any): "selectors" rỗng — cần ít nhất 1 selector`); break;
      }
      s.selectors.forEach((sel, i) => validateWaitSelector(sel, `${p}.selectors[${i}]`, errs));
      if (s.interval !== undefined && (typeof s.interval !== "number" || s.interval < 50)) {
        errs.push(`${p} (wait/mode=any): "interval" phải là số >= 50`);
      }
      if (s.requireVisible !== undefined && typeof s.requireVisible !== "boolean") {
        errs.push(`${p} (wait/mode=any): "requireVisible" phải là boolean`);
      }
      if (s.strategy !== undefined && !VALID_WAIT_STRATEGIES.has(s.strategy)) {
        errs.push(`${p} (wait/mode=any): "strategy" không hợp lệ "${s.strategy}"`);
      }
      if (s.as !== undefined && s.as !== "") {
        if (typeof s.as !== "string" || !IDENTIFIER_RE.test(s.as)) {
          errs.push(`${p} (wait/mode=any): "as" không phải identifier hợp lệ "${s.as}"`);
        }
      }
      if (s.asLabel !== undefined && s.asLabel !== "") {
        if (typeof s.asLabel !== "string" || !IDENTIFIER_RE.test(s.asLabel)) {
          errs.push(`${p} (wait/mode=any): "asLabel" không phải identifier hợp lệ "${s.asLabel}"`);
        }
      }
      break;
    }
  }
}

// ============================================================
// PRIVATE — VALIDATE LEGACY WAITANY
// ============================================================
function validateLegacyWaitAnyStep(s, p, errs) {
  if (!Array.isArray(s.selectors)) {
    errs.push(`${p} (waitAny): "selectors" phải là array`); return;
  }
  if (s.selectors.length === 0) {
    errs.push(`${p} (waitAny): "selectors" rỗng — cần ít nhất 1 selector`); return;
  }
  s.selectors.forEach((sel, i) => validateWaitSelector(sel, `${p}.selectors[${i}]`, errs));

  if (s.timeout !== undefined && (typeof s.timeout !== "number" || s.timeout < 0)) {
    errs.push(`${p} (waitAny): "timeout" phải là số >= 0`);
  }
  if (s.interval !== undefined && (typeof s.interval !== "number" || s.interval < 50)) {
    errs.push(`${p} (waitAny): "interval" phải là số >= 50`);
  }
  if (s.requireVisible !== undefined && typeof s.requireVisible !== "boolean") {
    errs.push(`${p} (waitAny): "requireVisible" phải là boolean`);
  }
  if (s.strategy !== undefined && !VALID_WAITANY_STRATEGIES.has(s.strategy)) {
    errs.push(`${p} (waitAny): "strategy" không hợp lệ "${s.strategy}"`);
  }
  if (s.as !== undefined && s.as !== "") {
    if (typeof s.as !== "string" || !IDENTIFIER_RE.test(s.as)) {
      errs.push(`${p} (waitAny): "as" không phải identifier hợp lệ "${s.as}"`);
    }
  }
  if (s.asLabel !== undefined && s.asLabel !== "") {
    if (typeof s.asLabel !== "string" || !IDENTIFIER_RE.test(s.asLabel)) {
      errs.push(`${p} (waitAny): "asLabel" không phải identifier hợp lệ "${s.asLabel}"`);
    }
  }
}

// ============================================================
// PRIVATE — VALIDATE LEGACY SWITCH
// ============================================================
function validateLegacySwitchStep(s, p, errs) {
  if (typeof s.expr !== "string" || s.expr.trim() === "") {
    errs.push(`${p} (switch): "expr" phải là string không rỗng`);
  }
  if (!Array.isArray(s.cases)) {
    errs.push(`${p} (switch): "cases" phải là array`);
  } else {
    s.cases.forEach((c, i) => {
      const cp = `${p}.cases[${i}]`;
      if (!c || typeof c !== "object") { errs.push(`${cp}: case phải là object { match, do }`); return; }
      if (c.match === undefined) errs.push(`${cp}: thiếu "match"`);
      if (!Array.isArray(c.do)) errs.push(`${cp}: "do" phải là array`);
    });
  }
  if (s.default !== undefined && !Array.isArray(s.default)) {
    errs.push(`${p} (switch): "default" phải là array`);
  }
}

// ============================================================
// VALIDATE SCENARIO
// ============================================================
export function validateScenario(sc) {
  const errs = [];
  if (!sc || typeof sc !== "object") {
    errs.push("scenario phải là object");
    return errs;
  }
  if (!sc.id) errs.push("thiếu id");
  if (!Array.isArray(sc.steps)) errs.push("steps phải là array");
  if (!Array.isArray(sc.steps)) return errs;

  const check = (steps, path) => {
    steps.forEach((s, i) => {
      const p = `${path}[${i}]`;
      if (!s || !s.type) { errs.push(`${p}: thiếu type`); return; }
      const def = STEP_TYPES[s.type];
      if (!def) { errs.push(`${p}: type không hỗ trợ "${s.type}"`); return; }

      for (const r of def.require || []) {
        if (s[r] == null) errs.push(`${p} (${s.type}): thiếu "${r}"`);
      }

      // Per-type deep validation
      if (s.type === "input")     validateInputStep(s, p, errs);
      if (s.type === "click")     validateClickStep(s, p, errs);
      if (s.type === "extract")   validateExtractStep(s, p, errs);
      if (s.type === "if")        validateIfStep(s, p, errs);
      if (s.type === "wait")      validateWaitStep(s, p, errs);
      if (s.type === "set")       validateSetStep(s, p, errs);
      if (s.type === "math")      validateMathStep(s, p, errs);

      // ⭐ v3.15.0 — 9 master Control + Exception
      if (s.type === "forEach")   validateForEachStep(s, p, errs);
      if (s.type === "while")     validateWhileStep(s, p, errs);
      if (s.type === "break")     validateBreakStep(s, p, errs);
      if (s.type === "continue")  validateContinueStep(s, p, errs);
      if (s.type === "call")      validateCallStep(s, p, errs);
      if (s.type === "return")    validateReturnStep(s, p, errs);
      if (s.type === "throw")     validateThrowStep(s, p, errs);
      if (s.type === "try")       validateTryStep(s, p, errs);
      if (s.type === "retry")     validateRetryStep(s, p, errs);

      // ⭐ v3.16.0 — 9 master cuối
      if (s.type === "navigate")   validateNavigateStep(s, p, errs);
      if (s.type === "select")     validateSelectStep(s, p, errs);
      if (s.type === "check")      validateCheckStep(s, p, errs);
      if (s.type === "hover")      validateHoverStep(s, p, errs);
      if (s.type === "scroll")     validateScrollStep(s, p, errs);
      if (s.type === "upload")     validateUploadStep(s, p, errs);
      if (s.type === "screenshot") validateScreenshotStep(s, p, errs);
      if (s.type === "sleep")      validateSleepStep(s, p, errs);
      if (s.type === "log")        validateLogStep(s, p, errs);

      // ⭐ v3.17.0 — dialog master
      if (s.type === "dialog")     validateDialogStep(s, p, errs);

      // Legacy validators
      if (s.type === "waitAny")   validateLegacyWaitAnyStep(s, p, errs);
      if (s.type === "switch")    validateLegacySwitchStep(s, p, errs);

      // Recurse containers
      for (const sub of ["then", "else", "do", "finally"]) {
        if (Array.isArray(s[sub])) check(s[sub], `${p}.${sub}`);
      }
      if (s.catch && Array.isArray(s.catch.do)) {
        check(s.catch.do, `${p}.catch.do`);
      }
      if (Array.isArray(s.cases)) {
        s.cases.forEach((c, j) => {
          if (Array.isArray(c.do)) check(c.do, `${p}.cases[${j}].do`);
        });
      }
      if (Array.isArray(s.default)) check(s.default, `${p}.default`);
      if (Array.isArray(s.branches)) {
        s.branches.forEach((b, j) => {
          if (Array.isArray(b.do)) check(b.do, `${p}.branches[${j}].do`);
        });
      }

      // ⭐ v3.15.0 — nested container recursion
      if (s.multiCatch && Array.isArray(s.multiCatch.catchers)) {
        s.multiCatch.catchers.forEach((c, j) => {
          if (Array.isArray(c.do)) check(c.do, `${p}.multiCatch.catchers[${j}].do`);
        });
      }
      if (Array.isArray(s.onRetry)) check(s.onRetry, `${p}.onRetry`);
    });
  };

  check(sc.steps, "steps");
  return errs;
}

// ============================================================
// LIST STEP TYPES
// ============================================================
export function listStepTypes() {
  return Object.keys(STEP_TYPES);
}

// ============================================================
// EXPORT VALID SETS
// ============================================================
export {
  VALID_EXTRACT_MODES,
  VALID_EXTRACT_TRANSFORMS,
  VALID_INPUT_MODES,
  VALID_INDEX_MODES,
  VALID_HTML_TYPES,
  VALID_IF_COND_MODES,
  VALID_IF_PRESET_TYPES,
  VALID_IF_OPERATORS,
  VALID_IF_LOGIC,
  VALID_WAIT_MODES,
  VALID_WAIT_ELEMENT_STATES,
  VALID_WAIT_NAV_STATES,
  VALID_WAIT_NET_METHODS,
  VALID_WAIT_STRATEGIES,
  VALID_CLICK_MODES,
  VALID_CLICK_BUTTONS,
  VALID_CLICK_PRE_STATES,
  VALID_CLICK_WAIT_KINDS,
  VALID_SET_MODES,
  VALID_SET_VALUE_TYPES,
  VALID_SET_SCOPES,
  VALID_SET_SOURCE_KINDS,
  VALID_MATH_MODES,
  VALID_MATH_BASIC_OPS,
  VALID_MATH_COMPARE_OPS,
  VALID_MATH_FUNCTIONS,
  VALID_MATH_OUTPUT,
  // v3.15.0
  VALID_FOREACH_MODES,
  VALID_WHILE_MODES,
  VALID_BREAK_MODES,
  VALID_CONTINUE_MODES,
  VALID_CALL_MODES,
  VALID_RETURN_MODES,
  VALID_RETURN_VALUE_TYPES,
  VALID_THROW_MODES,
  VALID_THROW_PRESETS,
  VALID_THROW_CODES,
  VALID_TRY_MODES,
  VALID_RETRY_MODES,
  // v3.16.0
  VALID_NAVIGATE_MODES,
  VALID_NAVIGATE_HISTORY_ACTIONS,
  VALID_NAVIGATE_WAIT_UNTIL,
  VALID_SELECT_MODES,
  VALID_CHECK_MODES,
  VALID_CHECK_ACTIONS,
  VALID_HOVER_MODES,
  VALID_SCROLL_MODES,
  VALID_SCROLL_TO_TYPES,
  VALID_SCROLL_BEHAVIORS,
  VALID_SCROLL_PAGE_ACTIONS,
  VALID_SCROLL_AXIS,
  VALID_UPLOAD_MODES,
  VALID_SCREENSHOT_MODES,
  VALID_SCREENSHOT_FORMATS,
  VALID_SLEEP_MODES,
  VALID_LOG_MODES,
  VALID_LOG_LEVELS,
  // ⭐ v3.17.0
  VALID_DIALOG_MODES,
  VALID_DIALOG_SURFACES,
  VALID_DIALOG_BUTTON_KINDS,
  VALID_DIALOG_NOTIFY_KINDS,
  VALID_DIALOG_OK_KINDS,
  // Deprecated aliases
  VALID_WAITANY_STRATEGIES
};