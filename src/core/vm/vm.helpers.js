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

// ─── chia sẻ với cluster wait/extract/sleep/log/dialog (v3.42.0) ───
export function ensureWrapped(s) {
  if (typeof s !== "string") return s;
  const t = s.trim();
  if (t === "") return t;
  if (t.startsWith("{{") && t.endsWith("}}")) return s;
  return `{{ ${s} }}`;
}

export const VALID_LOG_LEVELS = new Set(["debug", "info", "warn", "error"]);

export const VALID_DIALOG_MODES = new Set([
  "notify", "alert", "confirm", "prompt", "custom"
]);

// ============================================================
// ⭐ v3.17.0 — DIALOG NORMALIZERS
// ============================================================
export const DIALOG_MODE_DEFAULTS = {
  notify: {
    kind: "info", title: "", message: "", icon: "",
    duration: 5000, actions: []
  },
  alert: {
    title: "", message: "", icon: "", okLabel: "OK"
  },
  confirm: {
    title: "", message: "", icon: "",
    okLabel: "Đồng ý", cancelLabel: "Hủy",
    okKind: "ok", cancelKind: "cancel"
  },
  prompt: {
    title: "", message: "", icon: "",
    placeholder: "", initialValue: "", password: false,
    okLabel: "Đồng ý", cancelLabel: "Hủy"
  },
  custom: {
    title: "", message: "", icon: "",
    buttons: [],
    input: { enabled: false, placeholder: "", initialValue: "", password: false },
    closeOnEsc: true
  }
};

export const DIALOG_BUTTON_KINDS_VALID = new Set(["ok", "cancel", "danger"]);
export const DIALOG_NOTIFY_KINDS_VALID = new Set(["ok", "info", "warn", "error", "busy"]);
