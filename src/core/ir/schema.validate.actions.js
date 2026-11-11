// ============================================================
// PenAutoWeb — schema validators "9 action cuối" (navigate/select/check/hover/
//   scroll/upload/screenshot/sleep/log). ⭐ v3.43.0 — tách khỏi schema.js.
// ============================================================

import { LIMITS } from "../../shared/constants.js";

import {
  VALID_WAIT_ELEMENT_STATES,
  VALID_WAIT_NAV_STATES,
  VALID_WAIT_NET_METHODS,
  VALID_CLICK_WAIT_KINDS,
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
  VALID_SCRIPT_MODES,
  VALID_SCRIPT_WORLDS,
  VALID_SCRIPT_MOUNTS,
  IDENTIFIER_RE,
} from "./schema.constants.js";

import { validateClickPreCondition, validateClickWaitAfter } from "./schema.validate.shared.js";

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

export function validateNavigateStep(s, p, errs) {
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

export function validateSelectStep(s, p, errs) {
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

export function validateCheckStep(s, p, errs) {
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

export function validateHoverStep(s, p, errs) {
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

export function validateScrollStep(s, p, errs) {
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

export function validateUploadStep(s, p, errs) {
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

export function validateScreenshotStep(s, p, errs) {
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

export function validateSleepStep(s, p, errs) {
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

export function validateLogStep(s, p, errs) {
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

// ─── SCRIPT (v3.112.0) ─────────────────────────────────────
function isScriptNestedShape(step) {
  const j = step.js; const t = step.ts; const a = step.app;
  return (j && typeof j === "object" && !Array.isArray(j) && "code" in j)
      || (t && typeof t === "object" && !Array.isArray(t) && "code" in t)
      || (a && typeof a === "object" && !Array.isArray(a) && "html" in a);
}

function scriptByteLen(str) {
  try { return new TextEncoder().encode(str).length; }
  catch { return str.length; }
}

function validateScriptCommon(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: phải là object chứa "code"`); return;
  }
  if (typeof sub.code !== "string") {
    errs.push(`${sp}: "code" phải là string`);
  } else if (sub.code.trim() === "") {
    errs.push(`${sp}: "code" không được rỗng`);
  }
  if (sub.args !== undefined) {
    const a = sub.args;
    const ok = typeof a === "string"
      || (a && typeof a === "object" && !Array.isArray(a));
    if (!ok) errs.push(`${sp}: "args" phải là object hoặc chuỗi biểu thức`);
  }
  if (sub.as !== undefined && sub.as !== "") {
    if (typeof sub.as !== "string" || !IDENTIFIER_RE.test(sub.as)) {
      errs.push(`${sp}: "as" không phải identifier hợp lệ "${sub.as}"`);
    }
  }
  if (sub.await !== undefined && typeof sub.await !== "boolean") {
    errs.push(`${sp}: "await" phải là boolean`);
  }
  if (sub.world !== undefined && !VALID_SCRIPT_WORLDS.has(sub.world)) {
    errs.push(`${sp}: "world" không hợp lệ "${sub.world}"`);
  }
  if (sub.timeout !== undefined && (typeof sub.timeout !== "number" || sub.timeout < 0)) {
    errs.push(`${sp}: "timeout" phải là số >= 0`);
  }
}

function validateScriptAppSub(sub, sp, errs) {
  validateScriptCommon(sub, sp, errs);
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return;
  if (sub.html !== undefined && typeof sub.html !== "string") {
    errs.push(`${sp}: "html" phải là string`);
  }
  if (sub.css !== undefined && typeof sub.css !== "string") {
    errs.push(`${sp}: "css" phải là string`);
  }
  if (typeof sub.html === "string" && sub.html.trim() === ""
      && typeof sub.code === "string" && sub.code.trim() === "") {
    errs.push(`${sp}: app cần "html" hoặc "code" không rỗng`);
  }
  if (sub.mount !== undefined && !VALID_SCRIPT_MOUNTS.has(sub.mount)) {
    errs.push(`${sp}: "mount" không hợp lệ "${sub.mount}"`);
  }
  if ((sub.mount || "overlay") === "element") {
    if (typeof sub.selector !== "string" || sub.selector.trim() === "") {
      errs.push(`${sp} (mount=element): thiếu hoặc "selector" không hợp lệ`);
    }
  }
  if (sub.keepAlive !== undefined && typeof sub.keepAlive !== "boolean") {
    errs.push(`${sp}: "keepAlive" phải là boolean`);
  }
}

export function validateScriptStep(s, p, errs) {
  if (isScriptNestedShape(s)) {
    const mode = s.mode || "js";
    if (s.mode !== undefined && !VALID_SCRIPT_MODES.has(mode)) {
      errs.push(`${p} (script): "mode" không hợp lệ "${s.mode}"`);
    }
    if (mode === "js" && s.js !== undefined) validateScriptCommon(s.js, `${p}.js`, errs);
    if (mode === "ts" && s.ts !== undefined) validateScriptCommon(s.ts, `${p}.ts`, errs);
    if (mode === "app" && s.app !== undefined) validateScriptAppSub(s.app, `${p}.app`, errs);

    // Cap tổng kích thước code của mode đang active
    const sub = mode === "app" ? s.app : mode === "ts" ? s.ts : s.js;
    if (sub && typeof sub === "object") {
      const total = ["code", "html", "css"]
        .map(k => (typeof sub[k] === "string" ? sub[k] : ""))
        .join("");
      if (scriptByteLen(total) > LIMITS.SCRIPT_MAX_CODE_BYTES) {
        errs.push(`${p} (script): code vượt giới hạn ${LIMITS.SCRIPT_MAX_CODE_BYTES} bytes`);
      }
    }
    return;
  }
  // Legacy flat: { code, args, as, await, world, timeout }
  validateScriptCommon(s, `${p} (script/legacy)`, errs);
}
