// ============================================================
// PenAutoWeb — VM helpers (module-level) ⭐ v3.41.0 — tách khỏi vm.js.
//   Dùng chung bởi vm.js (sleep) và vm.web.js (click/input shapes).
// ============================================================

export const sleep = (ms) => new Promise(r => setTimeout(r, ms));

export function normalizeModifiers(mods) {
  if (!mods) return "";
  if (Array.isArray(mods)) return mods.filter(Boolean).join("+");
  return String(mods);
}

// ============================================================
// SHAPE NORMALIZERS — CLICK (v3.14.1)
// ============================================================
export function ensureClickSimpleShape(sub) {
  const base = {
    selector: "", index: 1, button: "left", clickCount: 1,
    modifiers: [], fallback: [], scrollIntoView: true, trusted: false
  };
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return base;
  return { ...base, ...sub };
}

export function ensureClickConditionalShape(sub) {
  const base = {
    selector: "", index: 1, button: "left", clickCount: 1,
    modifiers: [], fallback: [], scrollIntoView: true, trusted: false,
    preCondition: { state: "visible", textMatch: "" },
    waitAfter: {
      kind: "none", time: 0, selector: "", state: "visible",
      waitUntil: "load", urlPattern: "", method: "any"
    }
  };
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return base;
  const out = { ...base, ...sub };
  if (!out.preCondition || typeof out.preCondition !== "object") {
    out.preCondition = { state: "visible", textMatch: "" };
  }
  if (!out.waitAfter || typeof out.waitAfter !== "object") {
    out.waitAfter = {
      kind: "none", time: 0, selector: "", state: "visible",
      waitUntil: "load", urlPattern: "", method: "any"
    };
  }
  return out;
}

export function ensureClickSequenceShape(sub) {
  const base = { selector: "", index: 1, items: [] };
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return base;
  return {
    selector: sub.selector || "",
    index: Number(sub.index) || 1,
    items: Array.isArray(sub.items) ? sub.items : []
  };
}

// ============================================================
// SHAPE NORMALIZERS — INPUT (v3.14.1)
// ============================================================
export function ensureInputTextShape(sub) {
  const base = { selector: "", index: 1, value: "", clear: true };
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return base;
  return { ...base, ...sub };
}

export function ensureInputSequenceShape(sub) {
  const base = { selector: "", index: 1, sequence: [] };
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return base;
  return {
    selector: sub.selector || "",
    index: Number(sub.index) || 1,
    sequence: Array.isArray(sub.sequence) ? sub.sequence : []
  };
}

export function ensureInputMixedShape(sub) {
  const base = { selector: "", index: 1, text: "", parseMacros: true };
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) return base;
  return { ...base, ...sub };
}
