// ============================================================
// PenAutoWeb — schema validators dùng chung (click preCondition/waitAfter)
//   ⭐ v3.43.0 — tách khỏi schema.js; dùng bởi click (schema.js) &
//   hover (schema.validate.actions.js).
// ============================================================

import {
  VALID_WAIT_ELEMENT_STATES,
  VALID_WAIT_NAV_STATES,
  VALID_WAIT_NET_METHODS,
  VALID_CLICK_PRE_STATES,
  VALID_CLICK_WAIT_KINDS,
} from "./schema.constants.js";

export function validateClickPreCondition(pre, pp, errs) {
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

export function validateClickWaitAfter(wait, wp, errs) {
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
