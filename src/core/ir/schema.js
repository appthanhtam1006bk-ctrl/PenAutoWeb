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
  VALID_MODIFIERS,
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
  IDENTIFIER_RE,
  STEP_TYPES,
} from "./schema.constants.js";
import { validateClickPreCondition, validateClickWaitAfter } from "./schema.validate.shared.js";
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
  validateExtractTransform,
  validateIfStep,
  validateWaitStep,
  validateLegacyWaitAnyStep,
  validateLegacySwitchStep,
} from "./schema.validate.misc.js";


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