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

// ─── Dữ liệu schema (VALID_* sets + STEP_TYPES) — tách ra schema.constants.js ───
import {
  VALID_INPUT_MODES,
  VALID_EXTRACT_MODES,
  VALID_EXTRACT_TRANSFORMS,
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
  VALID_WAITANY_STRATEGIES,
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
  VALID_DIALOG_MODES,
  VALID_DIALOG_SURFACES,
  VALID_DIALOG_BUTTON_KINDS,
  VALID_DIALOG_NOTIFY_KINDS,
  VALID_DIALOG_OK_KINDS,
  STEP_TYPES,
} from "./schema.constants.js";
import {
  validateNavigateStep,
  validateSelectStep,
  validateCheckStep,
  validateHoverStep,
  validateScrollStep,
  validateUploadStep,
  validateScreenshotStep,
  validateSleepStep,
  validateLogStep,
  validateScriptStep,
} from "./schema.validate.actions.js";
import {
  validateForEachStep,
  validateWhileStep,
  validateBreakStep,
  validateContinueStep,
  validateCallStep,
  validateReturnStep,
  validateThrowStep,
  validateTryStep,
  validateRetryStep,
} from "./schema.validate.control.js";
import { validateDialogStep } from "./schema.validate.dialog.js";
import {
  validateExtractStep,
  validateIfStep,
  validateWaitStep,
  validateLegacyWaitAnyStep,
  validateLegacySwitchStep,
} from "./schema.validate.misc.js";
import {
  validateInputStep,
  validateClickStep,
  validateSetStep,
  validateMathStep,
} from "./schema.validate.data.js";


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

      // ⭐ v3.112.0 — script master (JS/TS/App)
      if (s.type === "script")     validateScriptStep(s, p, errs);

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
  STEP_TYPES,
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