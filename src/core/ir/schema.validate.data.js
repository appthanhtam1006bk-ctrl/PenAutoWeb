// ============================================================
// PenAutoWeb — schema validators INPUT/CLICK/SET/MATH (v3.46.0 — tách khỏi schema.js).
// ============================================================

import {
  VALID_MODIFIERS,
  VALID_INPUT_MODES,
  VALID_CLICK_MODES,
  VALID_CLICK_BUTTONS,
  VALID_SET_MODES,
  VALID_SET_VALUE_TYPES,
  VALID_SET_SCOPES,
  VALID_SET_SOURCE_KINDS,
  VALID_MATH_MODES,
  VALID_MATH_BASIC_OPS,
  VALID_MATH_COMPARE_OPS,
  VALID_MATH_FUNCTIONS,
  VALID_MATH_OUTPUT,
  IDENTIFIER_RE,
} from "./schema.constants.js";

import { validateClickPreCondition, validateClickWaitAfter } from "./schema.validate.shared.js";

import { validateExtractTransform } from "./schema.validate.misc.js";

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

export function validateInputStep(s, p, errs) {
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

export function validateClickStep(s, p, errs) {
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

export function validateSetStep(s, p, errs) {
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
export function validateMathStep(s, p, errs) {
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
