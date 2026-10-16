// ============================================================
// PenAutoWeb — BlockDefs · Helpers (dep-free)
// ⭐ v3.20.1 (P5 refactor master) — tách từ src/ui/blockDefs.js.
// setNested/getNested/makeId + migrateModifiersString/detectSetValueType.
//   · src/ui/blockDefs.js facade re-export → mọi importer không đổi.
// ============================================================


// ============================================================
// NESTED HELPERS
// ============================================================
export function setNested(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof cur[parts[i]] !== "object" || cur[parts[i]] === null) cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}


export function getNested(obj, path) {
  const parts = path.split(".");
  let cur = obj;
  for (const p of parts) { if (cur == null) return undefined; cur = cur[p]; }
  return cur;
}


export function makeId(prefix) {
  return prefix + "-" + Math.random().toString(36).slice(2, 10);
}


// ============================================================
// MIGRATION — SHARED
// ============================================================
export function migrateModifiersString(str) {
  if (!str) return [];
  if (Array.isArray(str)) return str.map(m => String(m).toLowerCase()).filter(Boolean);
  const MAP = {
    ctrl: "ctrl", control: "ctrl", shift: "shift", alt: "alt",
    meta: "meta", cmd: "meta", command: "meta", win: "meta"
  };
  return String(str).toLowerCase().split(/[+\s,]+/).map(s => s.trim())
    .filter(Boolean).map(s => MAP[s] || null).filter(Boolean);
}


export function detectSetValueType(value) {
  if (value == null) return "null";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  if (typeof value === "object") return "json";
  if (typeof value === "string") {
    if (value.startsWith("{{")) return "expression";
    const t = value.trim();
    if (t.startsWith("{") || t.startsWith("[")) {
      try { JSON.parse(t); return "json"; } catch { /* fall through */ }
    }
    return "string";
  }
  return "string";
}
