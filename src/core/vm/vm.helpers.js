// ============================================================
// PenAutoWeb — VM helpers (module-level) ⭐ v3.41.0 — tách khỏi vm.js.
//   Dùng chung bởi vm.js (sleep), vm.web.js (click/input shapes) và,
//   từ v3.103.0, vm.control.js + vm.table.js (step meta, throw preset,
//   table helpers). Không import vm.js/vm.web.js → tránh vòng import.
// ============================================================

// ⭐ v3.103.0 — helpers tách từ vm.js cần 2 module table (không import vm.js: tránh cycle)
import { resolveNamedRange } from "../table/workbook.js";
import { colToNum, parseAddr } from "../table/addr.js";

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


// ============================================================
// ⭐ v3.103.0 — STEP META WEAKMAP (tách từ vm.js)
// Lưu metadata của step (index, key, type) tách rời khỏi step
// object → step không bị mutate → share reference an toàn giữa
// parallel flows. WeakMap sống ở module duy nhất để vm.js,
// vm.control.js và vm.table.js dùng chung một map.
// ============================================================
const _stepMetaMap = new WeakMap();

export function _setStepMeta(step, meta) {
  if (step && typeof step === "object") {
    _stepMetaMap.set(step, meta);
  }
}
export function _getStepMeta(step) {
  if (!step || typeof step !== "object") return null;
  return _stepMetaMap.get(step) || null;
}

// ============================================================
// MODULE-LEVEL HELPERS
// ============================================================


export function looksWrapped(raw) {
  return /^\s*\{\{[\s\S]*\}\}\s*$/.test(String(raw || ""));
}


// ─── THROW PRESETS (frozen lookup — v3.18.0 reuse) ─────────
export const THROW_PRESET_CODES = Object.freeze({
  timeout:    "E_TIMEOUT",
  selector:   "E_SELECTOR",
  nav:        "E_NAV",
  data:       "E_DATA",
  net:        "E_NET",
  user:       "E_USER",
  validation: "E_USER",
  internal:   "E_INTERNAL"
});

export const THROW_PRESET_MESSAGES = Object.freeze({
  timeout:    "Quá thời gian chờ",
  selector:   "Không tìm thấy element",
  nav:        "Điều hướng thất bại",
  data:       "Dữ liệu không hợp lệ",
  net:        "Lỗi mạng",
  user:       "Lỗi người dùng",
  validation: "Dữ liệu không qua kiểm tra",
  internal:   "Lỗi nội bộ"
});


// ============================================================
// TABLE HELPERS (tách từ vm.js)
// ============================================================
export function makeRowCtx(vm, scope, currentRow, wb) {
  const baseCtx = vm.ctx(scope);
  return new Proxy(baseCtx, {
    get: (t, k) => {
      if (k === "row") return currentRow;
      if (k === "nr" && wb) {
        return new Proxy({}, {
          get: (_, nrName) => resolveNamedRange(wb, String(nrName))
        });
      }
      return t[k];
    },
    has: (t, k) => k === "row" || k === "nr" || k in t
  });
}

export function compareValues(a, b) {
  const aE = (a == null || a === "");
  const bE = (b == null || b === "");
  if (aE && bE) return 0;
  if (aE) return 1;
  if (bE) return -1;
  const aN = typeof a === "number" ? a : Number(a);
  const bN = typeof b === "number" ? b : Number(b);
  const aNum = Number.isFinite(aN) && String(a).trim() !== "";
  const bNum = Number.isFinite(bN) && String(b).trim() !== "";
  if (aNum && bNum) return aN - bN;
  if (aNum && !bNum) return -1;
  if (!aNum && bNum) return 1;
  return String(a).localeCompare(String(b), "vi");
}

export function getSortKey(row, sortBy) {
  if (row == null) return null;
  if (typeof row === "object" && !Array.isArray(row)) return row[sortBy];
  if (Array.isArray(row)) {
    try {
      const col = colToNum(sortBy.toUpperCase());
      return row[col] ?? null;
    } catch { return null; }
  }
  return row;
}

export function splitAddrs(raw) {
  if (!raw) return [];
  return String(raw).split(/[,\n;]/).map(s => s.trim()).filter(Boolean);
}

export function coerceForCell(v) {
  if (v == null) return "";
  if (typeof v === "string") {
    if (v.startsWith("=")) return v;
    const t = v.trim();
    if (t !== "") {
      if (t === "true" || t === "TRUE") return true;
      if (t === "false" || t === "FALSE") return false;
      if (/^-?\d+$/.test(t) && t.length < 16) {
        const n = parseInt(t, 10);
        if (String(n) === t) return n;
      }
      if (/^-?\d+\.\d+$/.test(t)) {
        const n = parseFloat(t);
        if (String(n) === t) return n;
      }
    }
    if (v.length > 500) return v.slice(0, 500);
  }
  return v;
}

export function normalizeWritePayload(raw) {
  if (raw && typeof raw === "object") {
    if (Array.isArray(raw)) return { kind: "grid", value: raw };
    return { kind: "object", value: raw };
  }
  if (typeof raw !== "string") return { kind: "scalar", value: raw };

  const t = raw.trim();

  const rangeMatch = t.match(/^([A-Z]+\d+\s*:\s*[A-Z]+\d+)\s*=\s*([\s\S]+)$/i);
  if (rangeMatch) {
    return {
      kind: "rangeExpr",
      range: rangeMatch[1].replace(/\s+/g, "").toUpperCase(),
      value: rangeMatch[2].trim()
    };
  }

  const cellMatch = t.match(/^([A-Z]+\d+)\s*=\s*([\s\S]+)$/i);
  if (cellMatch) {
    return {
      kind: "cellExpr",
      addr: cellMatch[1].toUpperCase(),
      value: cellMatch[2].trim()
    };
  }

  if ((t.startsWith("[") && t.endsWith("]")) ||
      (t.startsWith("{") && t.endsWith("}"))) {
    try {
      const parsed = JSON.parse(t);
      if (Array.isArray(parsed)) return { kind: "grid", value: parsed };
      if (parsed && typeof parsed === "object") return { kind: "object", value: parsed };
    } catch { /* fallthrough */ }
  }

  return { kind: "scalar", value: raw };
}


// ============================================================
// WORKBOOK HELPERS (tách từ vm.js)
// ============================================================
export function makeEmptyWorkbook() {
  return {
    activeSheet: "Sheet1",
    sheets: [{ name: "Sheet1", rows: 20, cols: 5, hasHeader: false, cells: {} }],
    namedRanges: {}
  };
}

export function findNextRow(sheet) {
  let maxRow = -1;
  for (const addr of Object.keys(sheet.cells || {})) {
    try {
      const p = parseAddr(addr);
      if (p.row > maxRow) maxRow = p.row;
    } catch {}
  }
  return maxRow + 1;
}