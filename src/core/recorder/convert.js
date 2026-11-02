// ============================================================
// PenAutoWeb — Recorder Convert (core)
// ⭐ v3.101.0 — Recorder: chuyển sự kiện ghi được → scenario steps
//   · fingerprintToSelector(fp) — chọn selector tốt nhất từ
//     fingerprint element (id → aria= → text= → cssPath)
//   · eventsToSteps(events) — chuỗi event (click/input/change/
//     check/navigate) → steps nested schema-valid (mode + sub)
//   · Pure, Chrome-free → test trong Node. Content recorder.js
//     chỉ bắt fingerprint thô; conversion tập trung 1 nơi,
//     designer gọi eventsToSteps rồi decompileList → blocks.
// ============================================================

import { LIMITS } from "../../shared/constants.js";
import { validateScenario } from "../ir/schema.js";

// ============================================================
// ERROR CODES
// ============================================================
export const REC_ERR = Object.freeze({
  TOO_MANY: "REC_TOO_MANY",
  INVALID_OUTPUT: "REC_INVALID_OUTPUT"
});

function recError(message, code) {
  const e = new Error(message);
  e.code = code;
  return e;
}

// ============================================================
// CSS ESCAPE (không phụ thuộc CSS.escape — test được trong Node)
// ============================================================
export function cssEscape(s) {
  const str = String(s);
  let out = "";
  for (let i = 0; i < str.length; i++) {
    const cp = str.codePointAt(i);
    const ch = str[i];
    if (cp === 0) {
      out += "\uFFFD";
      continue;
    }
    const isFirstDigit = i === 0 && cp >= 0x30 && cp <= 0x39;
    const isSecondAfterDash = i === 1 && cp >= 0x30 && cp <= 0x39 && str[0] === "-";
    if (
      (cp >= 0x1 && cp <= 0x1f) || cp === 0x7f ||
      isFirstDigit || isSecondAfterDash
    ) {
      out += "\\" + cp.toString(16) + " ";
    } else {
      out += ch;
    }
  }
  return out;
}

// ============================================================
// FINGERPRINT → SELECTOR
// ============================================================
const TEXT_MAX = 80;

/**
 * Chọn selector tốt nhất từ fingerprint element.
 * Ưu tiên: #id → aria= → text= → cssPath (nth-of-type).
 *
 * @param {Object<string, any>|null} fp — fingerprint từ content recorder
 * @returns {string|null} selector hoặc null nếu không thể build
 */
export function fingerprintToSelector(fp) {
  if (!fp || typeof fp !== "object") return null;

  // 1. id — chỉ dùng nếu là CSS ident an toàn (bắt đầu chữ cái/_)
  if (typeof fp.id === "string" && /^[A-Za-z_][\w-]*$/.test(fp.id)) {
    return "#" + fp.id;
  }

  // 2. aria-label
  if (typeof fp.ariaLabel === "string" && fp.ariaLabel.trim()) {
    const label = fp.ariaLabel.trim();
    if (label.length <= TEXT_MAX) return "aria=" + label;
  }

  // 3. text= — chỉ cho element có text hiển thị riêng
  if (typeof fp.text === "string" && fp.text.trim() && fp.text.trim().length <= TEXT_MAX) {
    const tag = String(fp.tag || "").toUpperCase();
    if (!["INPUT", "TEXTAREA", "SELECT"].includes(tag)) {
      return "text=" + fp.text.trim();
    }
  }

  // 4. cssPath fallback — content luôn build (nth-of-type độc nhất)
  if (typeof fp.cssPath === "string" && fp.cssPath) return fp.cssPath;

  return null;
}

// ============================================================
// EVENT → STEP (1 sự kiện → 1 step hoặc null nếu bỏ qua)
// ============================================================
function eventToStep(ev) {
  if (!ev || !ev.kind) return null;
  const sel = fingerprintToSelector(ev.fp);
  const extra = ev.extra && typeof ev.extra === "object" ? ev.extra : {};

  switch (ev.kind) {
    case "click": {
      if (!sel) return null;
      const simple = { selector: sel };
      if (extra.button && extra.button !== "left") simple.button = extra.button;
      if (Number(extra.clickCount) >= 2) simple.clickCount = Number(extra.clickCount);
      return { type: "click", mode: "simple", simple };
    }

    case "input": {
      if (!sel) return null;
      const value = ev.value == null ? "" : String(ev.value);
      const step = { type: "input", mode: "text", text: { selector: sel, value } };
      if (extra.pressEnter === true) step.pressEnter = true;
      return step;
    }

    case "change": {
      // select — ghi theo label option đang chọn (bền hơn value)
      if (!sel) return null;
      const label = ev.value == null ? "" : String(ev.value);
      return { type: "select", mode: "label", label: { selector: sel, label } };
    }

    case "check": {
      if (!sel) return null;
      const action = extra.action === "uncheck" ? "uncheck" : "check";
      return { type: "check", mode: "simple", simple: { selector: sel, action } };
    }

    case "navigate": {
      const url = typeof ev.url === "string" ? ev.url : null;
      if (!url || !/^https?:/i.test(url)) return null;
      return { type: "navigate", mode: "simple", simple: { url, waitUntil: "load" } };
    }

    default:
      return null;
  }
}

// ============================================================
// EVENTS → STEPS
// ============================================================
/**
 * Chuyển chuỗi sự kiện ghi được → steps scenario.
 * - Bỏ qua event không nhận diện (submit, keydown...)
 * - Dedup input liên tiếp trên cùng selector (giữ giá trị cuối)
 * - Navigate trùng URL liên tiếp → giữ 1
 *
 * @param {Array<Object<string, any>>} events
 * @returns {{steps: Array<Object<string, any>>, skipped: number}}
 * @throws {Error} REC_ERR.TOO_MANY khi vượt cap
 */
export function eventsToSteps(events) {
  if (!Array.isArray(events)) return { steps: [], skipped: 0 };
  if (events.length > LIMITS.REC_MAX_EVENTS) {
    throw recError(`Recorder: tối đa ${LIMITS.REC_MAX_EVENTS} sự kiện`, REC_ERR.TOO_MANY);
  }

  const steps = [];
  let skipped = 0;

  const targetKey = (s) => (s.type === "navigate"
    ? s.simple && s.simple.url
    : s[s.mode] && s[s.mode].selector);

  for (const ev of events) {
    const step = eventToStep(ev);
    if (!step) { skipped++; continue; }

    const prev = steps[steps.length - 1];
    if (prev && prev.type === step.type && targetKey(prev) === targetKey(step)) {
      if (prev.type === "input") {
        // gõ liên tiếp cùng ô → giữ giá trị cuối + gộp pressEnter
        prev.text.value = step.text.value;
        if (step.pressEnter) prev.pressEnter = true;
        continue;
      }
      if (prev.type === "navigate") {
        skipped++;
        continue;
      }
    }

    steps.push(step);
  }

  // Bảo đảm đầu ra luôn schema-valid (defensive — test assert)
  if (steps.length > 0 && validateScenario({ id: "rec.tmp", steps }).length > 0) {
    throw recError("Recorder: đầu ra không hợp lệ schema", REC_ERR.INVALID_OUTPUT);
  }

  return { steps, skipped };
}
