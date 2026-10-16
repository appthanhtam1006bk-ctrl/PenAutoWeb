// ============================================================
// PenAutoWeb — Transforms Chain
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Regex cache (Map per pattern+flags) — tránh compile lại
//   · Freeze transform config (không mutate input)
//   · Early exit: null → return nguyên value (đã có), skip nếu rỗng
//   · Giữ 100% hành vi + danh sách transform types
// ============================================================

// ============================================================
// HTML ENTITIES
// ============================================================
const HTML_ENTITIES = Object.freeze({
  "&amp;":  "&",
  "&lt;":   "<",
  "&gt;":   ">",
  "&quot;": '"',
  "&apos;": "'",
  "&#39;":  "'",
  "&#34;":  '"',
  "&nbsp;":  "\u00A0",
  "&copy;":  "©",
  "&reg;":   "®",
  "&trade;": "™",
  "&hellip;":"…",
  "&mdash;": "—",
  "&ndash;": "–",
  "&lsquo;": "‘",
  "&rsquo;": "’",
  "&ldquo;": "“",
  "&rdquo;": "”",
  "&laquo;": "«",
  "&raquo;": "»",
  "&bull;":  "•",
  "&middot;":"·",
  "&dagger;":"†",
  "&sect;":  "§",
  "&para;":  "¶",
  "&deg;":   "°",
  "&plusmn;":"±",
  "&times;": "×",
  "&divide;":"÷",
  "&frac12;":"½",
  "&frac14;":"¼",
  "&frac34;":"¾",
  "&euro;":  "€",
  "&pound;": "£",
  "&yen;":   "¥",
  "&cent;":  "¢",
  "&infin;": "∞",
  "&ne;":    "≠",
  "&le;":    "≤",
  "&ge;":    "≥",
  "&sum;":   "∑",
  "&prod;":  "∏",
  "&radic;": "√",
  "&larr;":  "←",
  "&uarr;":  "↑",
  "&rarr;":  "→",
  "&darr;":  "↓",
  "&harr;":  "↔"
});

// ============================================================
// HELPERS
// ============================================================
function toStr(v) {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "object") {
    try { return JSON.stringify(v); } catch { return String(v); }
  }
  return String(v);
}

function isEmpty(v) {
  return v == null || v === "";
}

// Regex cache — bounded đơn giản
const _regexCache = new Map();
const _REGEX_CACHE_MAX = 500;

function safeRegex(pattern, flags = "") {
  if (typeof pattern !== "string") return null;
  const validFlags = [...new Set(String(flags || ""))].join("");
  const key = pattern + "\u0000" + validFlags;
  if (_regexCache.has(key)) return _regexCache.get(key);

  let re;
  try { re = new RegExp(pattern, validFlags); }
  catch { re = null; }

  if (_regexCache.size >= _REGEX_CACHE_MAX) {
    const firstKey = _regexCache.keys().next().value;
    _regexCache.delete(firstKey);
  }
  _regexCache.set(key, re);
  return re;
}

function decodeHTMLEntities(str) {
  if (typeof str !== "string" || !str) return str;

  let out = str.replace(/&[a-zA-Z]+;/g, (m) =>
    Object.prototype.hasOwnProperty.call(HTML_ENTITIES, m) ? HTML_ENTITIES[m] : m
  );

  out = out.replace(/&#(\d+);/g, (_, code) => {
    const n = parseInt(code, 10);
    if (!Number.isFinite(n) || n < 0 || n > 0x10FFFF) return _;
    try { return String.fromCodePoint(n); } catch { return _; }
  });

  out = out.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
    const n = parseInt(hex, 16);
    if (!Number.isFinite(n) || n < 0 || n > 0x10FFFF) return _;
    try { return String.fromCodePoint(n); } catch { return _; }
  });

  return out;
}

// ============================================================
// TRANSFORMS
// ============================================================
function tTrim(v) {
  if (isEmpty(v)) return v;
  return toStr(v).trim();
}

function tRegex(v, t) {
  if (isEmpty(v)) return v;
  const re = safeRegex(t.pattern, t.flags);
  if (!re) return null;
  const str = toStr(v);
  const m = str.match(re);
  if (!m) return null;
  const group = Number.isFinite(Number(t.group)) ? Number(t.group) : 0;
  const out = m[group] !== undefined ? m[group] : m[0];
  return out !== undefined ? out : null;
}

function tReplace(v, t) {
  if (isEmpty(v)) return v;
  const find = t.find != null ? String(t.find) : "";
  const replace = t.replace != null ? String(t.replace) : "";
  const isRegex = t.regex === true;
  const all = t.all !== false;

  if (!find && !isRegex) return v;

  const str = toStr(v);

  if (isRegex) {
    const flags = all ? "g" : "";
    const re = safeRegex(find, flags);
    if (!re) return null;
    try { return str.replace(re, replace); }
    catch { return null; }
  }

  if (all) return str.split(find).join(replace);
  const idx = str.indexOf(find);
  if (idx < 0) return str;
  return str.slice(0, idx) + replace + str.slice(idx + find.length);
}

function tSplit(v, t) {
  if (isEmpty(v)) return v;
  const sep = t.sep != null ? String(t.sep) : ",";
  const doTrim = t.trim !== false;
  const str = toStr(v);
  const parts = sep === "" ? str.split("") : str.split(sep);
  return doTrim ? parts.map(s => s.trim()) : parts;
}

function tJoin(v, t) {
  if (!Array.isArray(v)) return v;
  const sep = t.sep != null ? String(t.sep) : ", ";
  return v.map(x => (x == null ? "" : String(x))).join(sep);
}

function tNumber(v, t) {
  if (isEmpty(v)) return null;
  const useParseInt = t.parseInt === true;
  const str = toStr(v).trim();
  if (!str) return null;

  const n = useParseInt ? parseInt(str, 10) : parseFloat(str);
  if (!Number.isFinite(n)) return null;
  if (useParseInt && !/^[+-]?\d+/.test(str)) return null;
  return n;
}

function tDate(v, t) {
  if (isEmpty(v)) return null;
  const outType = t.outType || "timestamp";

  let d;
  if (v instanceof Date) d = v;
  else {
    const str = toStr(v).trim();
    if (!str) return null;
    d = new Date(str);
  }
  if (!(d instanceof Date) || isNaN(d.getTime())) return null;

  switch (outType) {
    case "timestamp": return d.getTime();
    case "iso":       return d.toISOString();
    case "year":      return d.getFullYear();
    case "month":     return d.getMonth() + 1;
    case "day":       return d.getDate();
    case "Date":
    default:          return d;
  }
}

function tJson(v) {
  if (typeof v !== "string") return v;
  const str = v.trim();
  if (!str) return null;
  try { return JSON.parse(str); }
  catch { return null; }
}

function tUpper(v) {
  if (isEmpty(v)) return v;
  return toStr(v).toUpperCase();
}

function tLower(v) {
  if (isEmpty(v)) return v;
  return toStr(v).toLowerCase();
}

function tHtmlDecode(v) {
  if (isEmpty(v)) return v;
  return decodeHTMLEntities(toStr(v));
}

// ============================================================
// DISPATCHER
// ============================================================
const TRANSFORM_FN = Object.freeze({
  trim:       tTrim,
  regex:      tRegex,
  replace:    tReplace,
  split:      tSplit,
  join:       tJoin,
  number:     tNumber,
  date:       tDate,
  json:       tJson,
  upper:      tUpper,
  lower:      tLower,
  htmlDecode: tHtmlDecode
});

// ============================================================
// PUBLIC API
// ============================================================
export function applyTransform(value, t, opts = {}) {
  if (!t || typeof t !== "object") return value;
  const type = t.type;
  if (!type) return value;

  const fn = TRANSFORM_FN[type];
  if (!fn) {
    if (opts.onError) opts.onError(new Error(`transform type không hỗ trợ: ${type}`), t);
    return value;
  }
  try {
    return fn(value, t);
  } catch (e) {
    if (opts.onError) opts.onError(e, t);
    return null;
  }
}

export function applyTransforms(value, transforms, opts = {}) {
  if (!Array.isArray(transforms) || transforms.length === 0) return value;
  if (value == null) return value;

  let cur = value;
  const logger = opts.logger;

  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    if (!t || typeof t !== "object" || !t.type) continue;

    // ⭐ v3.18.0: Freeze config 1 lần để tránh vô tình mutate
    if (!t.__frozen) {
      try { Object.freeze(t); } catch {}
      try { t.__frozen = true; } catch {}
    }

    const fn = TRANSFORM_FN[t.type];
    if (!fn) {
      if (logger && logger.warn) logger.warn(`[transforms] type không hỗ trợ "${t.type}" — bỏ qua`);
      continue;
    }

    let out;
    try { out = fn(cur, t); }
    catch (e) {
      if (logger && logger.warn) logger.warn(`[transforms] "${t.type}" lỗi: ${e.message} — giữ giá trị trước`);
      continue;
    }

    if (out === null) {
      if (logger && logger.debug) logger.debug(`[transforms] "${t.type}" trả null — giữ giá trị trước`);
      continue;
    }

    cur = out;
  }

  return cur;
}

export function listTransformTypes() {
  return Object.keys(TRANSFORM_FN);
}

export function isValidTransformType(type) {
  return Object.prototype.hasOwnProperty.call(TRANSFORM_FN, String(type || ""));
}

export { decodeHTMLEntities };