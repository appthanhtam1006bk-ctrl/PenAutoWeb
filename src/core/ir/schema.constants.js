// ============================================================
// PenAutoWeb — schema.constants
// ⭐ v3.39.0 — tách DỮ LIỆU THUẦN (VALID_* sets + STEP_TYPES) khỏi
//   schema.js (validators). Re-export qua schema.js để giữ nguyên API.
//   Nguồn duy nhất cho: VALID_* + STEP_TYPES + IDENTIFIER_RE + caps.
// ============================================================

// ============================================================
// VALID SETS — GENERAL
// ============================================================
export const VALID_MODIFIERS = new Set(["ctrl", "shift", "alt", "meta"]);

export const VALID_INPUT_MODES = new Set(["text", "sequence", "mixed"]);

export const VALID_EXTRACT_MODES = new Set([
  "text", "attr", "html", "css",
  "list", "table", "form", "meta"
]);

export const VALID_EXTRACT_TRANSFORMS = new Set([
  "trim", "regex", "replace", "split", "join",
  "number", "date", "json", "upper", "lower", "htmlDecode"
]);

export const VALID_INDEX_MODES = new Set(["first", "last", "nth", "all"]);

export const VALID_HTML_TYPES = new Set(["inner", "outer", "text"]);

// ============================================================
// VALID SETS — IF (v3.12)
// ============================================================
export const VALID_IF_COND_MODES = new Set(["expression", "preset", "visual"]);

export const VALID_IF_PRESET_TYPES = new Set([
  "hasValue", "isEmpty", "gtZero", "gte", "eq",
  "arrayNotEmpty", "arrayEmpty",
  "contains", "startsWith", "endsWith",
  "matches", "isTrue"
]);

export const VALID_IF_OPERATORS = new Set([
  "==", "!=", ">", "<", ">=", "<=",
  "contains", "startsWith", "endsWith", "matches",
  "isEmpty", "isNotEmpty"
]);

export const VALID_IF_LOGIC = new Set(["and", "or"]);

// ============================================================
// VALID SETS — WAIT (v3.13)
// ============================================================
export const VALID_WAIT_MODES = new Set(["element", "nav", "net", "any"]);

export const VALID_WAIT_ELEMENT_STATES = new Set([
  "visible", "attached", "hidden", "detached"
]);

export const VALID_WAIT_NAV_STATES = new Set([
  "load", "domcontentloaded", "networkidle"
]);

export const VALID_WAIT_NET_METHODS = new Set([
  "any", "GET", "POST", "PUT", "DELETE", "PATCH"
]);

export const VALID_WAIT_STRATEGIES = new Set(["first", "priority"]);

export const VALID_WAITANY_STRATEGIES = VALID_WAIT_STRATEGIES;

// ============================================================
// VALID SETS — CLICK (v3.14)
// ============================================================
export const VALID_CLICK_MODES = new Set(["simple", "conditional", "sequence"]);

export const VALID_CLICK_BUTTONS = new Set(["left", "right", "middle"]);

export const VALID_CLICK_PRE_STATES = new Set([
  "visible", "attached", "enabled", "disabled"
]);

export const VALID_CLICK_WAIT_KINDS = new Set([
  "none", "time", "element", "nav", "net"
]);

// ============================================================
// VALID SETS — SET MASTER (v3.14)
// ============================================================
export const VALID_SET_MODES = new Set(["value", "multi", "from", "expression"]);

export const VALID_SET_VALUE_TYPES = new Set([
  "string", "number", "boolean", "null", "json", "expression"
]);

export const VALID_SET_SCOPES = new Set(["local", "global"]);

export const VALID_SET_SOURCE_KINDS = new Set([
  "workbook", "json_path", "array_index",
  "array_length", "object_keys", "object_values"
]);

// ============================================================
// VALID SETS — MATH MASTER (v3.14)
// ============================================================
export const VALID_MATH_MODES = new Set(["basic", "function", "compare", "expression"]);

export const VALID_MATH_BASIC_OPS = new Set([
  "+", "-", "*", "/", "%", "**",
  "&", "|", "^", "<<", ">>"
]);

export const VALID_MATH_COMPARE_OPS = new Set([
  "==", "!=", "<", ">", "<=", ">="
]);

export const VALID_MATH_FUNCTIONS = new Set([
  "round", "floor", "ceil", "trunc", "toFixed",
  "sqrt", "cbrt", "pow", "exp", "log", "log2", "log10",
  "sin", "cos", "tan", "asin", "acos", "atan", "atan2",
  "min", "max", "sum", "avg", "abs",
  "random", "randomInt"
]);

export const VALID_MATH_OUTPUT = new Set(["same", "new"]);

// ============================================================
// VALID SETS — CONTROL + EXCEPTION (v3.15.0)
// ============================================================
export const VALID_FOREACH_MODES = new Set(["array", "object", "range", "times"]);
export const VALID_WHILE_MODES   = new Set(["condition", "doWhile", "until"]);
export const VALID_BREAK_MODES   = new Set(["simple", "conditional"]);
export const VALID_CONTINUE_MODES = new Set(["simple", "conditional"]);
export const VALID_CALL_MODES    = new Set(["simple", "output", "chain", "parallel"]);
export const VALID_RETURN_MODES  = new Set(["empty", "value", "object", "conditional"]);
export const VALID_THROW_MODES   = new Set(["message", "structured", "preset"]);
export const VALID_TRY_MODES     = new Set(["simple", "withFinally", "multiCatch", "retryCatch"]);
export const VALID_RETRY_MODES   = new Set(["fixed", "exponential", "custom", "until"]);

export const VALID_RETURN_VALUE_TYPES = new Set([
  "string", "number", "boolean", "null", "json", "expression"
]);

export const VALID_THROW_PRESETS = new Set([
  "timeout", "selector", "nav", "data", "net",
  "user", "validation", "internal"
]);

export const VALID_THROW_CODES = new Set([
  "E_TIMEOUT", "E_SELECTOR", "E_NAV", "E_DATA", "E_NET",
  "E_USER", "E_INTERNAL", "E_ABORTED"
]);

// ============================================================
// VALID SETS — 9 MASTER CUỐI (v3.16.0)
// ============================================================
export const VALID_NAVIGATE_MODES = new Set(["simple", "relative", "history"]);
export const VALID_NAVIGATE_HISTORY_ACTIONS = new Set([
  "back", "forward", "reload", "reloadHard"
]);
export const VALID_NAVIGATE_WAIT_UNTIL = new Set([
  "load", "domcontentloaded", "networkidle"
]);

export const VALID_SELECT_MODES = new Set(["value", "label", "optionIndex", "multi"]);

export const VALID_CHECK_MODES = new Set(["simple", "group"]);
export const VALID_CHECK_ACTIONS = new Set(["check", "uncheck", "toggle"]);

export const VALID_HOVER_MODES = new Set(["simple", "conditional", "sequence"]);

export const VALID_SCROLL_MODES = new Set(["element", "page", "infinite"]);
export const VALID_SCROLL_TO_TYPES = new Set(["top", "center", "bottom", "nearest"]);
export const VALID_SCROLL_BEHAVIORS = new Set(["instant", "smooth"]);
export const VALID_SCROLL_PAGE_ACTIONS = new Set(["top", "bottom", "by"]);
export const VALID_SCROLL_AXIS = new Set(["y", "x"]);

export const VALID_UPLOAD_MODES = new Set(["file", "multi", "base64"]);

export const VALID_SCREENSHOT_MODES = new Set([
  "viewport", "fullpage", "element", "region", "sequence"
]);
export const VALID_SCREENSHOT_FORMATS = new Set(["png", "jpeg"]);

export const VALID_SLEEP_MODES = new Set(["fixed", "random", "until"]);

export const VALID_LOG_MODES = new Set(["message", "structured", "table"]);
export const VALID_LOG_LEVELS = new Set(["debug", "info", "warn", "error"]);

// ============================================================
// ⭐ v3.112.0 — VALID SETS — SCRIPT (3 mode)
// ============================================================
export const VALID_SCRIPT_MODES = new Set(["js", "ts", "app"]);
export const VALID_SCRIPT_WORLDS = new Set(["auto", "page", "isolated"]);
export const VALID_SCRIPT_MOUNTS = new Set(["overlay", "element", "body"]);

// ============================================================
// ⭐ v3.17.0 — VALID SETS — DIALOG (5 mode)
// ============================================================
export const VALID_DIALOG_MODES = new Set([
  "notify", "alert", "confirm", "prompt", "custom"
]);

export const VALID_DIALOG_SURFACES = new Set(["page"]);

/**
 * Kind button — quyết định style + role:
 *   · ok     — nút chính (xanh dương)
 *   · cancel — nút phụ (xám)
 *   · danger — nút nguy hiểm (đỏ)
 */
export const VALID_DIALOG_BUTTON_KINDS = new Set(["ok", "cancel", "danger"]);

/**
 * Kind notify — khớp với notify.js.
 */
export const VALID_DIALOG_NOTIFY_KINDS = new Set([
  "ok", "info", "warn", "error", "busy"
]);

/**
 * Kind cho confirm.okKind — chỉ "ok" hoặc "danger".
 */
export const VALID_DIALOG_OK_KINDS = new Set(["ok", "danger"]);

// Business rule caps
export const MAX_DIALOG_ACTIONS = 5;
export const MAX_DIALOG_BUTTONS = 5;
export const MIN_DIALOG_BUTTONS = 1;

// ============================================================
// IDENTIFIER RE
// ============================================================
export const IDENTIFIER_RE = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/;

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

  // ⭐ v3.112.0 — thực thi JavaScript / TypeScript / App-Game
  script: {
    require: [],
    optional: [
      "mode",
      "js", "ts", "app",
      // Legacy flat (hand-written scenario)
      "code", "args", "as", "await", "world",
      "timeout",
      "retry", "retryDelay"
    ]
  },

  parallel: {
    require: ["branches"],
    optional: []
  }
};
