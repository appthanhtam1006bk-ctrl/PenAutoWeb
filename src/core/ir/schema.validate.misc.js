// ============================================================
// PenAutoWeb — schema validators EXTRACT + IF + WAIT + legacy (waitAny/switch)
//   ⭐ v3.45.0 — tách khỏi schema.js.
// ============================================================

import {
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
  IDENTIFIER_RE,
} from "./schema.constants.js";

// ============================================================
// PRIVATE — VALIDATE EXTRACT TRANSFORM
// ============================================================
export function validateExtractTransform(t, tp, errs) {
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
export function validateExtractStep(s, p, errs) {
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

export function validateIfStep(s, p, errs) {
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

export function validateWaitStep(s, p, errs) {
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
export function validateLegacyWaitAnyStep(s, p, errs) {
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
export function validateLegacySwitchStep(s, p, errs) {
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
