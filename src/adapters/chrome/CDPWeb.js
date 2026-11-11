// ============================================================
// PenAutoWeb — CDPWeb
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Fallback selector → 1 evaluate duy nhất (thay vì N calls)
//   · Timeouts từ LIMITS.CDP_EVAL_TIMEOUT_MS
//   · Giữ 100% API: navigate(3), click(3), input(3), select(4),
//     check(2), hover(3), scroll(3), upload, wait(4), waitFor,
//     waitNav, waitNet, waitAny, extract(8), screenshot(5)
// ============================================================

import { IWeb } from "../interfaces/IWeb.js";
import { CDP } from "../../platform/cdp/CDP.js";
import { RpaError, ErrCode } from "../../core/exception/errors.js";
import { MSG, LIMITS } from "../../shared/constants.js";
import { buildExpression } from "../../core/script/scriptCode.js";

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ============================================================
// EXPR HELPERS
// ============================================================
function elExpr(selector, index) {
  const n = Number(index);
  const i = (Number.isFinite(n) && n >= 1) ? n - 1 : 0;
  const sel = JSON.stringify(selector);
  if (i === 0) return `document.querySelector(${sel})`;
  return `(document.querySelectorAll(${sel})[${i}] || null)`;
}

// ============================================================
// MODIFIER HELPERS
// ============================================================
function toModArray(mods) {
  if (Array.isArray(mods)) return mods.map(m => String(m).toLowerCase()).filter(Boolean);
  const s = String(mods || "").toLowerCase();
  if (!s) return [];
  return s.split(/[+\s,]+/).map(x => x.trim()).filter(Boolean);
}

function modifiersToBitmask(modifiers) {
  const arr = toModArray(modifiers);
  let m = 0;
  if (arr.includes("alt"))   m |= 1;
  if (arr.includes("ctrl"))  m |= 2;
  if (arr.includes("meta"))  m |= 4;
  if (arr.includes("shift")) m |= 8;
  return m;
}

// ============================================================
// KEY_MAP
// ============================================================
const KEY_MAP = (() => {
  const map = {};
  for (let i = 0; i < 26; i++) {
    const lower = String.fromCharCode(97 + i);
    const upper = lower.toUpperCase();
    const code = "Key" + upper;
    const keyCode = 65 + i;
    map[lower] = { key: lower, code, keyCode };
    map[upper] = { key: lower, code, keyCode };
  }
  for (let i = 0; i <= 9; i++) {
    map[String(i)] = { key: String(i), code: "Digit" + i, keyCode: 48 + i };
  }
  const symbols = {
    ",": { code: "Comma", keyCode: 188 },
    ".": { code: "Period", keyCode: 190 },
    "/": { code: "Slash", keyCode: 191 },
    ";": { code: "Semicolon", keyCode: 186 },
    "'": { code: "Quote", keyCode: 222 },
    "[": { code: "BracketLeft", keyCode: 219 },
    "]": { code: "BracketRight", keyCode: 221 },
    "\\": { code: "Backslash", keyCode: 220 },
    "-": { code: "Minus", keyCode: 189 },
    "=": { code: "Equal", keyCode: 187 },
    "`": { code: "Backquote", keyCode: 192 }
  };
  for (const [k, v] of Object.entries(symbols)) map[k] = { key: k, code: v.code, keyCode: v.keyCode };
  map["Enter"]     = { key: "Enter",     code: "Enter",     keyCode: 13 };
  map["Tab"]       = { key: "Tab",       code: "Tab",       keyCode: 9 };
  map["Escape"]    = { key: "Escape",    code: "Escape",    keyCode: 27 };
  map["Esc"]       = map["Escape"];
  map["Space"]     = { key: " ",         code: "Space",     keyCode: 32 };
  map["Backspace"] = { key: "Backspace", code: "Backspace", keyCode: 8 };
  map["Delete"]    = { key: "Delete",    code: "Delete",    keyCode: 46 };
  map["Del"]       = map["Delete"];
  map["ArrowUp"]    = { key: "ArrowUp",    code: "ArrowUp",    keyCode: 38 };
  map["ArrowDown"]  = { key: "ArrowDown",  code: "ArrowDown",  keyCode: 40 };
  map["ArrowLeft"]  = { key: "ArrowLeft",  code: "ArrowLeft",  keyCode: 37 };
  map["ArrowRight"] = { key: "ArrowRight", code: "ArrowRight", keyCode: 39 };
  map["Up"]    = map["ArrowUp"];    map["Down"]  = map["ArrowDown"];
  map["Left"]  = map["ArrowLeft"];  map["Right"] = map["ArrowRight"];
  map["Home"]     = { key: "Home",     code: "Home",     keyCode: 36 };
  map["End"]      = { key: "End",      code: "End",      keyCode: 35 };
  map["PageUp"]   = { key: "PageUp",   code: "PageUp",   keyCode: 33 };
  map["PageDown"] = { key: "PageDown", code: "PageDown", keyCode: 34 };
  map["PgUp"]     = map["PageUp"]; map["PgDn"] = map["PageDown"];
  for (let i = 1; i <= 12; i++) map["F" + i] = { key: "F" + i, code: "F" + i, keyCode: 111 + i };
  map["Insert"]      = { key: "Insert",      code: "Insert",      keyCode: 45 };
  map["Ins"]         = map["Insert"];
  map["PrintScreen"] = { key: "PrintScreen", code: "PrintScreen", keyCode: 44 };
  map["Pause"]       = { key: "Pause",       code: "Pause",       keyCode: 19 };
  return map;
})();

// ============================================================
// MACRO ALIAS + PARSER
// ============================================================
const MACRO_ALIAS = {
  "ENTER": "Enter", "TAB": "Tab", "ESC": "Escape", "ESCAPE": "Escape",
  "SPACE": "Space", "BACKSPACE": "Backspace", "DEL": "Delete", "DELETE": "Delete",
  "UP": "ArrowUp", "DOWN": "ArrowDown", "LEFT": "ArrowLeft", "RIGHT": "ArrowRight",
  "HOME": "Home", "END": "End", "PGUP": "PageUp", "PGDN": "PageDown",
  "INSERT": "Insert", "INS": "Insert",
  "CTRL": "ctrl", "CONTROL": "ctrl", "SHIFT": "shift",
  "ALT": "alt", "META": "meta", "CMD": "meta", "COMMAND": "meta"
};

function parseMacroBody(body) {
  if (!body) return null;
  const parts = body.split("+").map(p => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  const modifiers = [];
  let keyName = null;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const upper = part.toUpperCase();
    const alias = MACRO_ALIAS[upper];
    const isLast = (i === parts.length - 1);

    if (alias && ["ctrl", "shift", "alt", "meta"].includes(alias)) {
      if (isLast) return null;
      modifiers.push(alias);
      continue;
    }
    if (!isLast) return null;
    keyName = alias || part;
  }
  if (!keyName) return null;
  return { type: "key", key: keyName, modifiers };
}

function parseTextMacros(text) {
  const out = [];
  const src = String(text ?? "");
  const re = /\{([^{}]+)\}/g;
  let lastIdx = 0;
  let m;
  while ((m = re.exec(src)) !== null) {
    if (m.index > lastIdx) out.push({ type: "text", value: src.slice(lastIdx, m.index) });
    const seg = parseMacroBody(m[1].trim());
    if (seg) out.push(seg);
    else out.push({ type: "text", value: m[0] });
    lastIdx = re.lastIndex;
  }
  if (lastIdx < src.length) out.push({ type: "text", value: src.slice(lastIdx) });
  return out;
}

// ============================================================
// DELAY
// ============================================================
function getDelay(base, humanLike) {
  const b = Math.max(0, Number(base) || 0);
  if (!humanLike || b <= 0) return b;
  const variance = b * 0.2;
  const jitter = (Math.random() * 2 - 1) * variance;
  return Math.max(1, Math.round(b + jitter));
}

// ============================================================
// EXTRACT EXPR BUILDERS
// ============================================================
function exprExtractText(selector, opt) {
  const sel = JSON.stringify(selector);
  const doTrim = opt.trim !== false;
  const regex = opt.regex ? JSON.stringify(opt.regex) : "null";
  const def = JSON.stringify(opt.defaultValue ?? null);
  return `(() => {
    const el = document.querySelector(${sel});
    if (!el) return ${def};
    let v = el.innerText || el.textContent || "";
    if (${doTrim} && typeof v === "string") v = v.trim();
    const re = ${regex};
    if (re) {
      const m = String(v).match(new RegExp(re));
      v = m ? (m[1] !== undefined ? m[1] : m[0]) : ${def};
    }
    return v;
  })()`;
}

function exprExtractAttr(selector, opt) {
  const sel = JSON.stringify(selector);
  const attrName = JSON.stringify(opt.attr || "");
  const doTrim = opt.trim !== false;
  const regex = opt.regex ? JSON.stringify(opt.regex) : "null";
  const def = JSON.stringify(opt.defaultValue ?? null);
  return `(() => {
    const el = document.querySelector(${sel});
    if (!el) return ${def};
    let v = el.getAttribute(${attrName});
    if (v == null) return ${def};
    if (${doTrim} && typeof v === "string") v = v.trim();
    const re = ${regex};
    if (re) {
      const m = String(v).match(new RegExp(re));
      v = m ? (m[1] !== undefined ? m[1] : m[0]) : ${def};
    }
    return v;
  })()`;
}

function exprExtractHtml(selector, opt) {
  const sel = JSON.stringify(selector);
  const type = JSON.stringify(opt.htmlType || "inner");
  const doTrim = opt.trim === true;
  return `(() => {
    const el = document.querySelector(${sel});
    if (!el) return null;
    let v;
    const t = ${type};
    if (t === "outer") v = el.outerHTML || "";
    else if (t === "text") v = el.textContent || "";
    else v = el.innerHTML || "";
    if (${doTrim} && typeof v === "string") v = v.trim();
    return v;
  })()`;
}

function exprExtractCss(selector, opt) {
  const sel = JSON.stringify(selector);
  const prop = JSON.stringify(opt.cssProp || "");
  const doTrim = opt.trim !== false;
  const def = JSON.stringify(opt.defaultValue ?? null);
  return `(() => {
    const el = document.querySelector(${sel});
    if (!el) return ${def};
    const computed = getComputedStyle(el);
    let v = computed.getPropertyValue(${prop});
    if (${doTrim} && typeof v === "string") v = v.trim();
    if (v === "") return ${def};
    return v;
  })()`;
}

function exprExtractList(selector, opt) {
  const sel = JSON.stringify(selector);
  const useObjectMode = opt.listObjectMode === true
    && Array.isArray(opt.listFields)
    && opt.listFields.length > 0;

  if (!useObjectMode) {
    const attr = opt.attr ? JSON.stringify(opt.attr) : "null";
    const regex = opt.regex ? JSON.stringify(opt.regex) : "null";
    const doTrim = opt.trim !== false;
    return `(() => {
      const nodes = document.querySelectorAll(${sel});
      const out = [];
      for (const el of nodes) {
        let v;
        const attrName = ${attr};
        if (attrName) v = el.getAttribute(attrName);
        else v = el.innerText || el.textContent || "";
        if (${doTrim} && typeof v === "string") v = v.trim();
        const re = ${regex};
        if (re) {
          const m = String(v).match(new RegExp(re));
          v = m ? (m[1] !== undefined ? m[1] : m[0]) : null;
        }
        out.push(v);
      }
      return out;
    })()`;
  }

  const fieldsJson = JSON.stringify(opt.listFields);
  const doTrim = opt.trim !== false;
  return `(() => {
    const nodes = document.querySelectorAll(${sel});
    const fields = ${fieldsJson};
    const out = [];
    for (const root of nodes) {
      const obj = {};
      for (const f of fields) {
        let fv = null;
        try {
          let fieldEl = null;
          if (f.selector) {
            fieldEl = root.querySelector(f.selector);
            if (!fieldEl) fieldEl = document.querySelector(f.selector);
          } else fieldEl = root;
          if (fieldEl) {
            if (f.attr) fv = fieldEl.getAttribute(f.attr);
            else fv = fieldEl.innerText || fieldEl.textContent || "";
            if (${doTrim} && typeof fv === "string") fv = fv.trim();
            if (f.regex) {
              const m = String(fv).match(new RegExp(f.regex));
              fv = m ? (m[1] !== undefined ? m[1] : m[0]) : null;
            }
          }
        } catch (e) { fv = null; }
        obj[f.key] = fv;
      }
      out.push(obj);
    }
    return out;
  })()`;
}

function exprExtractTable(selector, opt) {
  const sel = JSON.stringify(selector);
  const tableOpts = opt.tableOptions || {};
  const optsJson = JSON.stringify({
    headerRow: Number.isFinite(Number(tableOpts.headerRow)) ? Number(tableOpts.headerRow) : -1,
    skipEmptyRows: tableOpts.skipEmptyRows !== false,
    maxRows: Math.max(0, Number(tableOpts.maxRows) || 0),
    trim: tableOpts.trim !== false,
    columns: Array.isArray(tableOpts.columns) ? tableOpts.columns : []
  });
  return `(() => {
    const root = document.querySelector(${sel});
    if (!root) return null;
    let table = root;
    if (root.tagName !== "TABLE") table = root.querySelector("table") || root;
    if (table.tagName !== "TABLE") return null;
    const opts = ${optsJson};
    const doTrim = opts.trim;
    const skipEmpty = opts.skipEmptyRows;
    const maxRows = opts.maxRows;
    const headerRowOpt = opts.headerRow;
    const columnsConfig = opts.columns || [];
    const grid = [];
    const trs = table.querySelectorAll("tr");
    const trsArr = Array.from(trs);
    for (const tr of trs) {
      const line = [];
      const cells = tr.querySelectorAll("th, td");
      for (const cell of cells) {
        const colspan = Math.max(1, parseInt(cell.getAttribute("colspan") || "1", 10) || 1);
        const text = (cell.innerText || cell.textContent || "");
        const val = doTrim ? text.trim() : text;
        line.push(val);
        for (let i = 1; i < colspan; i++) line.push("");
      }
      grid.push(line);
    }
    if (!grid.length) return [];
    let headerRowIdx = headerRowOpt;
    if (headerRowIdx === -1) {
      const thead = table.querySelector("thead");
      if (thead && thead.querySelector("tr")) {
        const firstTheadTr = thead.querySelector("tr");
        headerRowIdx = trsArr.indexOf(firstTheadTr);
      } else {
        const firstRow = trs[0];
        if (firstRow) {
          const cells = firstRow.querySelectorAll("th, td");
          const thCount = firstRow.querySelectorAll("th").length;
          if (cells.length > 0 && thCount === cells.length) headerRowIdx = 0;
        }
      }
    }
    let colNames = null;
    let dataStartIdx = 0;
    if (headerRowIdx >= 0 && headerRowIdx < grid.length) {
      if (columnsConfig.length > 0) {
        colNames = columnsConfig.map(c => c.name || ("col" + c.index));
      } else {
        colNames = grid[headerRowIdx].slice();
        for (let i = 0; i < colNames.length; i++) if (!colNames[i]) colNames[i] = "col" + i;
      }
      dataStartIdx = headerRowIdx + 1;
    } else {
      const maxCols = Math.max(...grid.map(r => r.length));
      if (columnsConfig.length > 0) {
        colNames = columnsConfig.map(c => c.name || ("col" + c.index));
      } else {
        colNames = [];
        for (let i = 0; i < maxCols; i++) colNames.push("col" + i);
      }
      dataStartIdx = 0;
    }
    let colIndices;
    if (columnsConfig.length > 0) {
      colIndices = columnsConfig.map(c => Number(c.index) || 0);
    } else {
      colIndices = colNames.map((_, i) => i);
    }
    const out = [];
    for (let r = dataStartIdx; r < grid.length; r++) {
      if (maxRows > 0 && out.length >= maxRows) break;
      const line = grid[r];
      if (skipEmpty && line.every(v => v === "" || v == null)) continue;
      const obj = {};
      for (let ci = 0; ci < colNames.length; ci++) {
        const srcIdx = colIndices[ci];
        obj[colNames[ci]] = line[srcIdx] != null ? line[srcIdx] : "";
      }
      out.push(obj);
    }
    return out;
  })()`;
}

function exprExtractForm(selector, opt) {
  const sel = JSON.stringify(selector);
  const formOpts = opt.formOptions || {};
  const optsJson = JSON.stringify({
    includeEmpty: formOpts.includeEmpty === true,
    includeDisabled: formOpts.includeDisabled === true,
    trim: formOpts.trim !== false
  });
  return `(() => {
    const root = document.querySelector(${sel});
    if (!root) return null;
    let form = root;
    if (root.tagName !== "FORM") form = root.querySelector("form") || root;
    const opts = ${optsJson};
    const includeEmpty = opts.includeEmpty;
    const includeDisabled = opts.includeDisabled;
    const doTrim = opts.trim;
    const out = {};
    const elements = form.querySelectorAll("input, select, textarea");
    for (const el of elements) {
      if (el.disabled && !includeDisabled) continue;
      const tagName = el.tagName;
      const type = (el.type || "").toLowerCase();
      if (tagName === "INPUT") {
        if (["submit","button","reset","image","file"].includes(type)) continue;
      }
      const name = el.name || el.id;
      if (!name) continue;
      let value;
      if (tagName === "SELECT") {
        if (el.multiple) value = Array.from(el.selectedOptions).map(o => o.value);
        else value = el.value;
      } else if (tagName === "TEXTAREA") {
        value = el.value;
      } else if (type === "checkbox") {
        if (el.name) {
          if (Array.isArray(out[el.name])) {
            if (el.checked) out[el.name].push(el.value || "on");
            continue;
          } else if (Object.prototype.hasOwnProperty.call(out, el.name)) {
            const prev = out[el.name];
            out[el.name] = prev ? [prev] : [];
            if (el.checked) out[el.name].push(el.value || "on");
            continue;
          }
          value = el.checked ? [el.value || "on"] : [];
        } else value = el.checked;
      } else if (type === "radio") {
        if (!el.checked) continue;
        value = el.value;
      } else value = el.value;
      if (doTrim && typeof value === "string") value = value.trim();
      if (!includeEmpty) {
        if (value === "" || value == null) continue;
        if (Array.isArray(value) && value.length === 0) continue;
      }
      out[name] = value;
    }
    return out;
  })()`;
}

function exprExtractMeta(fields) {
  const fieldsJson = JSON.stringify(Array.isArray(fields) ? fields : ["title", "url"]);
  return `(() => {
    const fields = ${fieldsJson};
    const out = {};
    for (const field of fields) {
      const key = String(field || "").toLowerCase();
      if (key === "title") { out[field] = document.title || ""; continue; }
      if (key === "url" || key === "href") { out[field] = location.href; continue; }
      if (key === "host" || key === "hostname") { out[field] = location.hostname; continue; }
      if (key === "path" || key === "pathname") { out[field] = location.pathname; continue; }
      if (key === "description" || key === "desc") {
        const m = document.querySelector('meta[name="description"]');
        out[field] = m ? (m.getAttribute("content") || "") : ""; continue;
      }
      if (key === "keywords") {
        const m = document.querySelector('meta[name="keywords"]');
        out[field] = m ? (m.getAttribute("content") || "") : ""; continue;
      }
      if (key === "author") {
        const m = document.querySelector('meta[name="author"]');
        out[field] = m ? (m.getAttribute("content") || "") : ""; continue;
      }
      if (key === "image" || key === "og:image") {
        const m = document.querySelector('meta[property="og:image"]');
        out[field] = m ? (m.getAttribute("content") || "") : ""; continue;
      }
      if (key === "favicon") {
        const l = document.querySelector('link[rel*="icon"]');
        out[field] = l ? (l.getAttribute("href") || "") : ""; continue;
      }
      if (key === "lang") { out[field] = document.documentElement.lang || ""; continue; }
      if (key === "charset") { out[field] = document.characterSet || ""; continue; }
      let metaEl = document.querySelector('meta[name="' + field + '"]');
      if (!metaEl) metaEl = document.querySelector('meta[property="' + field + '"]');
      if (!metaEl) metaEl = document.querySelector('meta[itemprop="' + field + '"]');
      if (metaEl) { out[field] = metaEl.getAttribute("content") || ""; continue; }
      const linkEl = document.querySelector('link[rel="' + field + '"]');
      if (linkEl) { out[field] = linkEl.getAttribute("href") || ""; continue; }
      out[field] = null;
    }
    return out;
  })()`;
}

// ============================================================
// WAIT EXPR BUILDERS
// ============================================================
function buildWaitAnyExpr(selectors, requireVisible) {
  const selJson = JSON.stringify(selectors);
  const checkVisible = requireVisible === true;
  return `(() => {
    const items = ${selJson};
    const checkVisible = ${checkVisible};
    for (const item of items) {
      const sel = typeof item === "string" ? item : item.selector;
      if (!sel) continue;
      try {
        const el = document.querySelector(sel);
        if (!el) continue;
        if (checkVisible) {
          const st = getComputedStyle(el);
          if (st.visibility === "hidden" || st.display === "none" || st.opacity === "0") continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 && rect.height === 0) continue;
        }
        return { selector: sel, label: (item && item.label) ? item.label : sel };
      } catch (e) {}
    }
    return null;
  })()`;
}

function buildWaitForStateExpr(selector, index, state) {
  const expr = elExpr(selector, index);
  const stateJson = JSON.stringify(state);
  return `(() => {
    const el = ${expr};
    const state = ${stateJson};
    if (state === "detached") return !el;
    if (!el) return false;
    if (state === "attached") return true;
    const st = getComputedStyle(el);
    const hidden = (
      st.visibility === "hidden" ||
      st.display === "none" ||
      st.opacity === "0"
    );
    let zeroSize = false;
    try {
      const r = el.getBoundingClientRect();
      zeroSize = (r.width === 0 && r.height === 0);
    } catch (e) {}
    const visible = !hidden && !zeroSize;
    if (state === "visible") return visible;
    if (state === "hidden") return !visible;
    return false;
  })()`;
}

function buildIsDisabledExpr(selector, index) {
  const expr = elExpr(selector, index);
  return `(() => {
    const el = ${expr};
    if (!el) return true;
    if (el.disabled === true) return true;
    if (el.getAttribute && el.getAttribute("aria-disabled") === "true") return true;
    if (el.classList && el.classList.contains("disabled")) return true;
    return false;
  })()`;
}

function buildTextExpr(selector, index) {
  const expr = elExpr(selector, index);
  return `(() => {
    const el = ${expr};
    if (!el) return "";
    return (el.innerText || el.textContent || "").trim();
  })()`;
}

// ============================================================
// ⭐ v3.18.0 — Single evaluate cho fallback selector list
// ============================================================
function buildElBoxWithFallbackExpr(selectors, index, shouldScroll) {
  const selsJson = JSON.stringify(selectors);
  const n = Number(index);
  const i = (Number.isFinite(n) && n >= 1) ? n - 1 : 0;
  const scrollStmt = shouldScroll ? "el.scrollIntoView({block:'center'});" : "";
  return `(() => {
    const sels = ${selsJson};
    const idx = ${i};
    const scroll = ${!!shouldScroll};
    for (let k = 0; k < sels.length; k++) {
      const sel = sels[k];
      if (!sel) continue;
      try {
        const nodes = document.querySelectorAll(sel);
        const el = nodes[idx] || null;
        if (!el) continue;
        ${scrollStmt}
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width/2, y: r.top + r.height/2, w: r.width, h: r.height, matchedSelector: sel };
      } catch (e) {}
    }
    return null;
  })()`;
}

// ============================================================
// ⭐ v3.18.0 — CDPWeb class
// ============================================================
export class CDPWeb extends IWeb {
  constructor({ tabId, logger }) {
    super();
    this.tabId = tabId;
    this.logger = logger;
    this.cdp = new CDP(tabId, logger);
  }

  async dispose() { await this.cdp.detach(); }

  // ============================================================
  // LOW-LEVEL HELPERS
  // ============================================================
  async _elBox(selector, index, opts = {}) {
    const expr = elExpr(selector, index);
    const shouldScroll = opts.scroll !== false;
    const scrollStmt = shouldScroll ? `el.scrollIntoView({block:"center"});` : "";
    const { result } = await this.cdp.send("Runtime.evaluate", {
      expression: `(() => {
        const el = ${expr};
        if (!el) return null;
        ${scrollStmt}
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width/2, y: r.top + r.height/2, w: r.width, h: r.height };
      })()`,
      returnByValue: true
    });
    if (!result || !result.value) {
      throw new RpaError(ErrCode.SELECTOR, `CDP không tìm thấy: ${selector} (index=${index ?? 1})`);
    }
    return result.value;
  }

  /**
   * ⭐ v3.18.0 — Single evaluate cho toàn bộ fallback list.
   * Trước đây loop N lần → N IPC. Giờ 1 IPC.
   */
  async _elBoxWithFallback(selector, index, fallbacks, opts = {}) {
    const allSelectors = [selector, ...(Array.isArray(fallbacks) ? fallbacks : [])]
      .filter(Boolean);
    const shouldScroll = opts.scroll !== false;

    const expr = buildElBoxWithFallbackExpr(allSelectors, index, shouldScroll);
    const { result } = await this.cdp.send("Runtime.evaluate", {
      expression: expr, returnByValue: true
    });

    const v = result && result.value;
    if (!v) {
      throw new RpaError(
        ErrCode.SELECTOR,
        `CDP click: không tìm thấy element nào (đã thử ${allSelectors.length} selector)`
      );
    }
    if (v.matchedSelector && v.matchedSelector !== selector) {
      this.logger && this.logger.debug &&
        this.logger.debug(`[CDP/click] fallback hit: "${v.matchedSelector}" (chính: "${selector}")`);
    }
    return v;
  }

  async _focus(selector, index) {
    const expr = elExpr(selector, index);
    await this.cdp.send("Runtime.evaluate", {
      expression: `(() => { const el = ${expr}; if (el) el.focus(); return !!el; })()`,
      returnByValue: true
    });
  }

  async _evaluate(expression, returnByValue = true) {
    const { result, exceptionDetails } = await this.cdp.send("Runtime.evaluate", {
      expression, returnByValue
    });
    if (exceptionDetails) {
      throw new RpaError(ErrCode.INTERNAL, exceptionDetails.text || "eval lỗi");
    }
    return result ? result.value : undefined;
  }

  // ============================================================
  // NAVIGATE (3 mode)
  // ============================================================
  async navigate(url, opt = {}) {
    const mode = opt.mode || "simple";
    switch (mode) {
      case "simple":   return this._navigateSimple(url, opt);
      case "relative": return this._navigateRelative(opt);
      case "history":  return this._navigateHistory(opt);
      default:
        throw new RpaError(ErrCode.USER, `navigate: mode không hợp lệ "${mode}"`);
    }
  }

  async _navigateSimple(url, opt) {
    const target = String(url || "").trim();
    if (!target) throw new RpaError(ErrCode.USER, "navigate/simple: thiếu url");
    await this.cdp.send("Page.navigate", { url: target });
    await this._waitForLoad(opt?.waitUntil || "load");
    await this._runWaitAfterClick(opt?.waitAfter, opt?._timeout);
    return true;
  }

  async _navigateRelative(opt) {
    const sub = opt.relative || {};
    const path = String(sub.path || "").trim();
    if (!path) throw new RpaError(ErrCode.USER, "navigate/relative: thiếu path");

    let base = String(sub.base || "").trim();
    if (!base) {
      try { base = await this._evaluate("location.origin") || ""; }
      catch { base = ""; }
    }
    if (!base) throw new RpaError(ErrCode.USER, "navigate/relative: không xác định được base URL");

    let resolved;
    try { resolved = new URL(path, base).toString(); }
    catch (e) {
      throw new RpaError(ErrCode.USER,
        `navigate/relative: không resolve được base="${base}" + path="${path}"`);
    }

    await this.cdp.send("Page.navigate", { url: resolved });
    await this._waitForLoad(sub.waitUntil || "load");
    await this._runWaitAfterClick(opt.waitAfter, opt._timeout);
    return { url: resolved };
  }

  async _navigateHistory(opt) {
    const sub = opt.history || {};
    const action = sub.action || "back";

    if (action === "back") {
      await this._evaluate("(() => { history.back(); return true; })()");
      await this._waitForLoad("load");
    } else if (action === "forward") {
      await this._evaluate("(() => { history.forward(); return true; })()");
      await this._waitForLoad("load");
    } else if (action === "reload") {
      await this.cdp.send("Page.reload", { ignoreCache: false });
      await this._waitForLoad("load");
    } else if (action === "reloadHard") {
      await this.cdp.send("Page.reload", { ignoreCache: true });
      await this._waitForLoad("load");
    } else {
      throw new RpaError(ErrCode.USER, `navigate/history: action không hợp lệ "${action}"`);
    }

    await this._runWaitAfterClick(opt.waitAfter, opt._timeout);
    return true;
  }

  async _waitForLoad(waitUntil = "load") {
    const timeout = 30000;
    const start = Date.now();
    try { await this.cdp.send("Page.enable"); } catch {}
    while (Date.now() - start < timeout) {
      let rs;
      try { rs = await this._evaluate("document.readyState"); } catch { rs = ""; }
      if (waitUntil === "domcontentloaded") {
        if (rs === "interactive" || rs === "complete") return true;
      } else if (waitUntil === "networkidle") {
        if (rs === "complete") { await sleep(500); return true; }
      } else {
        if (rs === "complete") return true;
      }
      await sleep(150);
    }
    throw new RpaError(ErrCode.TIMEOUT, `CDP waitForLoad timeout (waitUntil=${waitUntil})`);
  }

  // ============================================================
  // CLICK (3 mode)
  // ============================================================
  async click(selector, opt = {}) {
    const shouldScroll = opt.scrollIntoView !== false;
    const resolved = await this._elBoxWithFallback(
      selector, opt.index, opt.fallback, { scroll: shouldScroll }
    );
    const { x, y } = resolved;

    if (opt.preCondition && typeof opt.preCondition === "object") {
      await this._checkClickPreCondition(selector, opt.index, opt.preCondition);
    }

    const button = opt.button === "right" ? "right" : opt.button === "middle" ? "middle" : "left";
    const count = Math.max(1, Number(opt.clickCount) || 1);
    const modifiers = modifiersToBitmask(opt.modifiers);

    await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, modifiers });
    for (let i = 1; i <= count; i++) {
      await this.cdp.send("Input.dispatchMouseEvent", {
        type: "mousePressed", x, y, button, clickCount: i, modifiers
      });
      await this.cdp.send("Input.dispatchMouseEvent", {
        type: "mouseReleased", x, y, button, clickCount: i, modifiers
      });
    }

    if (opt.waitAfter && typeof opt.waitAfter === "object" && opt.waitAfter.kind !== "none") {
      await this._runWaitAfterClick(opt.waitAfter, opt._timeout);
    }
    return true;
  }

  async _checkClickPreCondition(selector, index, pre) {
    if (!pre || typeof pre !== "object") return;
    const state = pre.state;
    const textMatch = pre.textMatch;

    if (state === "enabled" || state === "disabled") {
      let isDisabled = true;
      try { isDisabled = await this._evaluate(buildIsDisabledExpr(selector, index)); }
      catch (e) {
        this.logger && this.logger.warn &&
          this.logger.warn(`[CDP/click] pre-check disabled lỗi: ${e.message}`);
      }
      if (state === "enabled" && isDisabled) {
        throw new RpaError(ErrCode.SELECTOR,
          `CDP click/preCondition: element bị disabled (selector=${selector})`);
      }
      if (state === "disabled" && !isDisabled) {
        throw new RpaError(ErrCode.SELECTOR,
          `CDP click/preCondition: element không bị disabled (selector=${selector})`);
      }
    }

    if (textMatch && typeof textMatch === "string") {
      let text = "";
      try { text = await this._evaluate(buildTextExpr(selector, index)) || ""; }
      catch (e) {
        this.logger && this.logger.warn &&
          this.logger.warn(`[CDP/click] pre-check text lỗi: ${e.message}`);
      }
      let re;
      try { re = new RegExp(textMatch); }
      catch (e) {
        throw new RpaError(ErrCode.USER,
          `CDP click/preCondition: regex textMatch không hợp lệ "${textMatch}" — ${e.message}`);
      }
      if (!re.test(String(text))) {
        throw new RpaError(ErrCode.SELECTOR,
          `CDP click/preCondition: text "${String(text).slice(0, 80)}" ` +
          `không khớp regex "${textMatch}"`);
      }
    }
  }

  async _runWaitAfterClick(wait, timeoutOverride) {
    if (!wait || typeof wait !== "object") return;
    const kind = wait.kind;
    if (!kind || kind === "none") return;
    const timeout = Number(timeoutOverride) > 0 ? Number(timeoutOverride) : 0;

    switch (kind) {
      case "time": {
        const ms = Math.max(0, Number(wait.time) || 0);
        if (ms > 0) await sleep(ms);
        return;
      }
      case "element": {
        if (!wait.selector) throw new RpaError(ErrCode.USER, "CDP waitAfter: kind=element thiếu selector");
        const t = timeout > 0 ? timeout : 10000;
        try { await this.waitFor(wait.selector, { state: wait.state || "visible", timeout: t }); }
        catch (e) {
          throw new RpaError(ErrCode.TIMEOUT,
            `CDP waitAfter=element timeout: ${wait.selector} — ${e.message}`);
        }
        return;
      }
      case "nav": {
        const t = timeout > 0 ? timeout : 30000;
        try {
          await Promise.race([
            this._waitForLoad(wait.waitUntil || "load"),
            new Promise((_, rej) => setTimeout(() => rej(new RpaError(
              ErrCode.TIMEOUT, "CDP waitAfter=nav timeout")), t))
          ]);
        } catch (e) {
          throw new RpaError(ErrCode.TIMEOUT,
            `CDP waitAfter=nav timeout (waitUntil=${wait.waitUntil || "load"}) — ${e.message}`);
        }
        return;
      }
      case "net": {
        const pattern = wait.urlPattern;
        if (!pattern) throw new RpaError(ErrCode.USER, "CDP waitAfter: kind=net thiếu urlPattern");
        const t = timeout > 0 ? timeout : 30000;
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new RpaError(ErrCode.TIMEOUT,
            `CDP waitAfter=net timeout: ${pattern}`)), t);
          try {
            chrome.runtime.sendMessage(
              { type: MSG.WAIT_NET, pattern, opt: {
                method: wait.method || "any",
                statusCode: wait.statusCode || "",
                timeout: t
              }},
              (r) => {
                clearTimeout(timer);
                if (chrome.runtime.lastError) return reject(new RpaError(
                  ErrCode.NET, chrome.runtime.lastError.message));
                if (r && r.ok) return resolve(true);
                reject(new RpaError(ErrCode.NET, (r && r.error) || "waitNet lỗi"));
              }
            );
          } catch (e) { clearTimeout(timer); reject(e); }
        });
        return;
      }
      default:
        throw new RpaError(ErrCode.USER, `CDP waitAfter: kind không hợp lệ "${kind}"`);
    }
  }

  // ============================================================
  // INPUT (3 mode)
  // ============================================================
  async input(selector, value, opt = {}) {
    const mode = opt.mode || "text";
    if (selector) await this._focus(selector, opt.index);

    if (mode === "text" && opt.opt?.clear !== false) {
      await this._sendKeyCombination("a", ["ctrl"]);
      await this._sendKeyCombination("Delete", []);
    }

    if (mode === "sequence") await this._runSequence(opt.sequence || []);
    else if (mode === "mixed") await this._runMixed(opt.text || "", opt);
    else await this._typeText(value, opt.typeDelay, opt.humanLike);

    if (opt.pressEnter) {
      await this._sendKeyCombination("Enter", []);
      await sleep(20);
    }
    if (opt.blurAfter && selector) {
      await this._evaluate(`(() => { const el = ${elExpr(selector, opt.index)}; if (el) el.blur(); })()`);
    }
    return true;
  }

  async _sendKeyCombination(keyName, modifiers = []) {
    const mapped = KEY_MAP[keyName]
      || KEY_MAP[String(keyName).charAt(0).toUpperCase() + String(keyName).slice(1)]
      || { key: keyName, code: keyName, keyCode: 0 };

    const bitmask = modifiersToBitmask(modifiers);
    const hasMod = bitmask !== 0;
    const isPrintable = mapped.key.length === 1;
    const downType = (isPrintable && !hasMod) ? "keyDown" : "rawKeyDown";

    const downParams = {
      type: downType, modifiers: bitmask,
      key: mapped.key, code: mapped.code,
      windowsVirtualKeyCode: mapped.keyCode,
      nativeVirtualKeyCode: mapped.keyCode
    };
    if (isPrintable && !hasMod) {
      downParams.text = mapped.key;
      downParams.unmodifiedText = mapped.key;
    }

    await this.cdp.send("Input.dispatchKeyEvent", downParams);
    await this.cdp.send("Input.dispatchKeyEvent", {
      type: "keyUp", modifiers: bitmask,
      key: mapped.key, code: mapped.code,
      windowsVirtualKeyCode: mapped.keyCode,
      nativeVirtualKeyCode: mapped.keyCode
    });
  }

  async _typeChar(ch, delay) {
    await this.cdp.send("Input.dispatchKeyEvent", {
      type: "char", text: ch, unmodifiedText: ch, key: ch, modifiers: 0
    });
    if (delay > 0) await sleep(delay);
  }

  async _typeText(text, typeDelay, humanLike) {
    const str = String(text ?? "");
    if (!str) return;
    const delay = Math.max(0, Number(typeDelay) || 0);
    if (delay === 0) {
      await this.cdp.send("Input.insertText", { text: str });
    } else {
      for (const ch of str) await this._typeChar(ch, getDelay(delay, humanLike));
    }
  }

  async _runSequence(sequence) {
    for (const item of sequence) {
      if (!item || !item.key) continue;
      const pre = Math.max(0, Number(item.delayBefore) || 0);
      const post = Math.max(0, Number(item.delayAfter) || 0);
      if (pre > 0) await sleep(pre);
      await this._sendKeyCombination(item.key, item.modifiers || []);
      if (post > 0) await sleep(post);
    }
  }

  async _runMixed(text, opt) {
    const parseMacros = opt.parseMacros !== false;
    const delay = Math.max(0, Number(opt.typeDelay) || 0);
    const humanLike = !!opt.humanLike;
    const segments = parseMacros
      ? parseTextMacros(text)
      : [{ type: "text", value: String(text ?? "") }];

    for (const seg of segments) {
      if (seg.type === "text") {
        if (delay === 0) {
          if (seg.value) await this.cdp.send("Input.insertText", { text: seg.value });
        } else {
          for (const ch of seg.value) await this._typeChar(ch, getDelay(delay, humanLike));
        }
      } else if (seg.type === "key") {
        await this._sendKeyCombination(seg.key, seg.modifiers || []);
      }
    }
  }

  // ============================================================
  // SELECT (4 mode)
  // ============================================================
  async select(selector, value, opt = {}) {
    const mode = opt.mode || "value";
    switch (mode) {
      case "value":       return this._selectByValue(selector, value, opt);
      case "label":       return this._selectByLabel(selector, opt.label, opt);
      case "optionIndex": return this._selectByOptionIndex(selector, opt.optionIndex, opt);
      case "multi":       return this._selectMulti(selector, opt.values, opt);
      default:
        throw new RpaError(ErrCode.USER, `CDP select: mode không hợp lệ "${mode}"`);
    }
  }

  async _selectByValue(selector, value, opt) {
    const expr = elExpr(selector, opt.index);
    const exprStr = `(() => {
      const el = ${expr};
      if (!el) return { ok: false, reason: "not_found" };
      if (el.tagName !== "SELECT") return { ok: false, reason: "not_select" };
      el.value = ${JSON.stringify(String(value ?? ""))};
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return { ok: true, value: el.value };
    })()`;
    const r = await this._evaluate(exprStr);
    return this._selectHandleResult(r, selector, "value");
  }

  async _selectByLabel(selector, label, opt) {
    const expr = elExpr(selector, opt.index);
    const target = String(label ?? "").trim();
    if (!target) throw new RpaError(ErrCode.USER, "CDP select/label: label rỗng");
    const exprStr = `(() => {
      const el = ${expr};
      if (!el) return { ok: false, reason: "not_found" };
      if (el.tagName !== "SELECT") return { ok: false, reason: "not_select" };
      const target = ${JSON.stringify(target)};
      let matched = null;
      for (const optEl of el.options) {
        if ((optEl.textContent || "").trim() === target) { matched = optEl; break; }
      }
      if (!matched) {
        for (const optEl of el.options) {
          if ((optEl.textContent || "").trim().includes(target)) { matched = optEl; break; }
        }
      }
      if (!matched) return { ok: false, reason: "no_match" };
      el.value = matched.value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return { ok: true, value: el.value };
    })()`;
    const r = await this._evaluate(exprStr);
    return this._selectHandleResult(r, selector, "label");
  }

  async _selectByOptionIndex(selector, optionIndex, opt) {
    const expr = elExpr(selector, opt.index);
    const idx = Math.max(0, Math.floor(Number(optionIndex) || 0));
    const exprStr = `(() => {
      const el = ${expr};
      if (!el) return { ok: false, reason: "not_found" };
      if (el.tagName !== "SELECT") return { ok: false, reason: "not_select" };
      if (${idx} >= el.options.length) return { ok: false, reason: "out_of_range", len: el.options.length };
      el.selectedIndex = ${idx};
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return { ok: true, value: el.value };
    })()`;
    const r = await this._evaluate(exprStr);
    if (r && !r.ok && r.reason === "out_of_range") {
      throw new RpaError(ErrCode.SELECTOR,
        `CDP select/optionIndex: index ${optionIndex} ngoài khoảng (0-${r.len - 1}) — ${selector}`);
    }
    return this._selectHandleResult(r, selector, "optionIndex");
  }

  async _selectMulti(selector, values, opt) {
    const expr = elExpr(selector, opt.index);
    const arr = Array.isArray(values) ? values : [];
    if (arr.length === 0) throw new RpaError(ErrCode.USER, "CDP select/multi: values rỗng");
    const arrJson = JSON.stringify(arr.map(String));
    const exprStr = `(() => {
      const el = ${expr};
      if (!el) return { ok: false, reason: "not_found" };
      if (el.tagName !== "SELECT") return { ok: false, reason: "not_select" };
      if (!el.multiple) return { ok: false, reason: "not_multi" };
      const set = new Set(${arrJson});
      for (const optEl of el.options) {
        optEl.selected = set.has(String(optEl.value));
      }
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return { ok: true, count: Array.from(el.selectedOptions).length };
    })()`;
    const r = await this._evaluate(exprStr);
    if (r && !r.ok && r.reason === "not_multi") {
      throw new RpaError(ErrCode.USER, `CDP select/multi: element không phải multi-select — ${selector}`);
    }
    return this._selectHandleResult(r, selector, "multi");
  }

  _selectHandleResult(r, selector, modeLabel) {
    if (!r || !r.ok) {
      const reason = r && r.reason ? r.reason : "unknown";
      if (reason === "not_found") throw new RpaError(ErrCode.SELECTOR,
        `CDP select/${modeLabel}: không tìm thấy ${selector}`);
      if (reason === "not_select") throw new RpaError(ErrCode.SELECTOR,
        `CDP select/${modeLabel}: element không phải SELECT — ${selector}`);
      if (reason === "no_match") throw new RpaError(ErrCode.SELECTOR,
        `CDP select/${modeLabel}: không match option — ${selector}`);
      throw new RpaError(ErrCode.INTERNAL, `CDP select/${modeLabel}: ${reason}`);
    }
    return true;
  }

  // ============================================================
  // CHECK (2 mode)
  // ============================================================
  async check(selector, value, opt = {}) {
    const mode = opt.mode || "simple";
    if (mode === "simple") {
      let localOpt = opt;
      if (localOpt.action === undefined && typeof value === "boolean") {
        localOpt = { ...opt, action: value ? "check" : "uncheck" };
      }
      return this._checkSimple(selector, localOpt);
    }
    if (mode === "group") return this._checkGroup(opt);
    throw new RpaError(ErrCode.USER, `CDP check: mode không hợp lệ "${mode}"`);
  }

  async _checkSimple(selector, opt) {
    const index = Number(opt.index) || 1;
    const action = opt.action || "check";
    const stateExpr = `(() => {
      const el = ${elExpr(selector, index)};
      if (!el) return null;
      if (el.tagName !== "INPUT") return null;
      if (el.type !== "checkbox" && el.type !== "radio") return null;
      return el.checked;
    })()`;
    const current = await this._evaluate(stateExpr);
    if (current === null || current === undefined) {
      throw new RpaError(ErrCode.SELECTOR,
        `CDP check/simple: không tìm thấy checkbox/radio — ${selector}`);
    }
    let target;
    if (action === "check")        target = true;
    else if (action === "uncheck") target = false;
    else if (action === "toggle")  target = !current;
    else throw new RpaError(ErrCode.USER, `CDP check/simple: action không hợp lệ "${action}"`);

    if (current !== target) {
      const { x, y } = await this._elBox(selector, index);
      await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
      await this.cdp.send("Input.dispatchMouseEvent", {
        type: "mousePressed", x, y, button: "left", clickCount: 1
      });
      await this.cdp.send("Input.dispatchMouseEvent", {
        type: "mouseReleased", x, y, button: "left", clickCount: 1
      });
    }
    return target;
  }

  async _checkGroup(opt) {
    const items = Array.isArray(opt.checkboxes) ? opt.checkboxes : [];
    if (items.length === 0) throw new RpaError(ErrCode.USER, "CDP check/group: checkboxes rỗng");
    const results = [];
    for (const item of items) {
      if (!item || !item.selector) {
        results.push({ selector: null, error: "thiếu selector" });
        continue;
      }
      try {
        const checked = await this._checkSimple(item.selector, {
          index: item.index, action: item.action || "check"
        });
        results.push({ selector: item.selector, checked });
      } catch (e) {
        this.logger && this.logger.warn &&
          this.logger.warn(`[CDP/check/group] lỗi "${item.selector}": ${e.message}`);
        results.push({ selector: item.selector, error: e.message });
      }
    }
    return results;
  }

  // ============================================================
  // HOVER (3 mode)
  // ============================================================
  async hover(selector, opt = {}) {
    const mode = opt.mode || "simple";
    switch (mode) {
      case "simple":      return this._hoverSimple(selector, opt);
      case "conditional": return this._hoverConditional(selector, opt);
      case "sequence":    return this._hoverSequence(opt);
      default:
        throw new RpaError(ErrCode.USER, `CDP hover: mode không hợp lệ "${mode}"`);
    }
  }

  async _hoverSimple(selector, opt) {
    const { x, y } = await this._elBox(selector, opt.index, { scroll: true });
    await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    return true;
  }

  async _hoverConditional(selector, opt) {
    if (opt.preCondition && typeof opt.preCondition === "object") {
      await this._checkClickPreCondition(selector, opt.index, opt.preCondition);
    }
    const { x, y } = await this._elBox(selector, opt.index, { scroll: true });
    await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    if (opt.waitAfter && typeof opt.waitAfter === "object" && opt.waitAfter.kind !== "none") {
      await this._runWaitAfterClick(opt.waitAfter, opt._timeout);
    }
    return true;
  }

  async _hoverSequence(opt) {
    const items = Array.isArray(opt.items) ? opt.items : [];
    if (items.length === 0) throw new RpaError(ErrCode.USER, "CDP hover/sequence: items rỗng");
    const results = [];
    for (const item of items) {
      if (!item || !item.selector) continue;
      const delayBefore = Math.max(0, Number(item.delayBefore) || 0);
      const delayAfter  = Math.max(0, Number(item.delayAfter) || 0);
      if (delayBefore > 0) await sleep(delayBefore);
      try {
        const { x, y } = await this._elBox(item.selector, item.index, { scroll: true });
        await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
        results.push(true);
      } catch (e) {
        this.logger && this.logger.warn &&
          this.logger.warn(`[CDP/hover/sequence] lỗi "${item.selector}": ${e.message}`);
        results.push(false);
      }
      if (delayAfter > 0) await sleep(delayAfter);
    }
    return results;
  }

  // ============================================================
  // SCROLL (3 mode)
  // ============================================================
  async scroll(selector, opt = {}) {
    const mode = opt.mode || "element";
    switch (mode) {
      case "element":  return this._scrollElement(selector, opt);
      case "page":     return this._scrollPage(opt);
      case "infinite": return this._scrollInfinite(opt);
      default:
        throw new RpaError(ErrCode.USER, `CDP scroll: mode không hợp lệ "${mode}"`);
    }
  }

  async _scrollElement(selector, opt) {
    const index = Number(opt.index) || 1;
    const to = opt.to || "center";
    const behavior = opt.behavior === "smooth" ? "smooth" : "instant";
    const block = to === "top" ? "start"
                : to === "bottom" ? "end"
                : to === "nearest" ? "nearest"
                : "center";
    const expr = `(() => {
      const el = ${elExpr(selector, index)};
      if (!el) return false;
      el.scrollIntoView({ block: ${JSON.stringify(block)}, behavior: ${JSON.stringify(behavior)} });
      return true;
    })()`;
    const ok = await this._evaluate(expr);
    if (!ok) throw new RpaError(ErrCode.SELECTOR, `CDP scroll/element: không tìm thấy ${selector}`);
    return true;
  }

  async _scrollPage(opt) {
    const action = opt.action || "bottom";
    const axis = opt.axis === "x" ? "x" : "y";
    const amount = Math.max(0, Number(opt.amount) || 500);
    const behavior = opt.behavior === "smooth" ? "smooth" : "instant";
    const expr = `(() => {
      const el = document.scrollingElement || document.documentElement;
      if (!el) return false;
      const action = ${JSON.stringify(action)};
      const axis = ${JSON.stringify(axis)};
      const amount = ${amount};
      const behavior = ${JSON.stringify(behavior)};
      if (action === "top") {
        if (axis === "x") el.scrollTo({ left: 0, behavior });
        else el.scrollTo({ top: 0, behavior });
      } else if (action === "bottom") {
        if (axis === "x") el.scrollTo({ left: el.scrollWidth, behavior });
        else el.scrollTo({ top: el.scrollHeight, behavior });
      } else if (action === "by") {
        if (axis === "x") el.scrollBy({ left: amount, behavior });
        else el.scrollBy({ top: amount, behavior });
      } else return false;
      return true;
    })()`;
    const ok = await this._evaluate(expr);
    if (!ok) throw new RpaError(ErrCode.USER, `CDP scroll/page: action không hợp lệ "${action}"`);
    return true;
  }

  async _scrollInfinite(opt) {
    const maxScrolls = Math.max(1, Number(opt.maxScrolls) || 50);
    const waitTime = Math.max(0, Number(opt.waitTime) || 500);
    const scrollAmount = Math.max(1, Number(opt.scrollAmount) || 800);
    const stopCondRaw = String(opt.stopCond || "").trim();
    const containerSelector = String(opt.containerSelector || "").trim();

    const stateExpr = containerSelector
      ? `(() => {
          const el = document.querySelector(${JSON.stringify(containerSelector)});
          if (!el) return null;
          return { h: el.scrollHeight, top: el.scrollTop, ch: el.clientHeight };
        })()`
      : `(() => {
          const el = document.scrollingElement || document.documentElement;
          return el ? { h: el.scrollHeight, top: el.scrollTop, ch: el.clientHeight } : null;
        })()`;

    const scrollByExpr = containerSelector
      ? `(() => {
          const el = document.querySelector(${JSON.stringify(containerSelector)});
          if (!el) return false;
          el.scrollBy(0, ${scrollAmount});
          return true;
        })()`
      : `(() => {
          const el = document.scrollingElement || document.documentElement;
          if (!el) return false;
          el.scrollBy(0, ${scrollAmount});
          return true;
        })()`;

    const init = await this._evaluate(stateExpr);
    if (!init) throw new RpaError(ErrCode.SELECTOR, "CDP scroll/infinite: không tìm thấy container");

    let lastScrollHeight = init.h;
    let noChangeCount = 0;
    let iteration = 0;
    let stopped = "maxScrolls";

    while (iteration < maxScrolls) {
      iteration++;
      const ok = await this._evaluate(scrollByExpr);
      if (!ok) { stopped = "container_lost"; break; }
      await sleep(waitTime);
      const state = await this._evaluate(stateExpr);
      if (!state) { stopped = "container_lost"; break; }
      const scrollTop = state.top;
      const scrollHeight = state.h;
      const clientHeight = state.ch;

      if (stopCondRaw) {
        const stop = await this._evalStopCondAsync(stopCondRaw, {
          scrollTop, scrollHeight, clientHeight,
          lastHeight: lastScrollHeight,
          iteration,
          deltaHeight: scrollHeight - lastScrollHeight
        });
        if (stop) { stopped = "stopCond"; break; }
      }

      if (scrollHeight === lastScrollHeight) {
        noChangeCount++;
        if (noChangeCount >= 2) { stopped = "noChange"; break; }
      } else noChangeCount = 0;
      lastScrollHeight = scrollHeight;

      if (scrollTop + clientHeight >= scrollHeight - 2) {
        if (noChangeCount >= 1) { stopped = "bottom"; break; }
        noChangeCount++;
      }
    }
    return { iterations: iteration, stopped };
  }

  async _evalStopCondAsync(expr, ctx) {
    if (!expr) return false;
    const inner = String(expr).replace(/^\s*\{\{|\}\}\s*$/g, "").trim();
    if (!inner) return false;
    const keys = Object.keys(ctx);
    const values = keys.map(k => JSON.stringify(ctx[k]));
    const evalExpr = `(() => {
      try {
        const [${keys.join(", ")}] = [${values.join(", ")}];
        return Boolean(${inner});
      } catch (e) { return false; }
    })()`;
    try { return !!(await this._evaluate(evalExpr)); }
    catch { return false; }
  }

  // ============================================================
  // UPLOAD — không hỗ trợ qua CDP
  // ============================================================
  async upload() {
    throw new RpaError(ErrCode.USER,
      "Upload qua CDP chưa hỗ trợ — dùng DOM adapter (WebRouter đã tự fallback)");
  }

  // ============================================================
  // WAIT MASTER (4 mode)
  // ============================================================
  async wait(args = {}, opt = {}) {
    const mode = args.mode;
    switch (mode) {
      case "element": return this.waitFor(args.selector, { ...args, ...opt });
      case "nav":     return this.waitNav({ ...args, ...opt });
      case "any":     return this.waitAny(args, opt);
      case "net":
        throw new RpaError(ErrCode.USER,
          "wait/mode=net không hỗ trợ qua CDP — router sẽ fallback DOM");
      default:
        throw new RpaError(ErrCode.USER, `wait: mode không hợp lệ "${mode}"`);
    }
  }

  async waitFor(selector, opt = {}) {
    const timeout = opt.timeout || 10000;
    let state = opt.state;
    if (!state) state = opt.visible === false ? "attached" : "visible";
    if (!["visible", "attached", "hidden", "detached"].includes(state)) state = "visible";
    const expr = buildWaitForStateExpr(selector, opt.index, state);
    const start = Date.now();
    while (Date.now() - start < timeout) {
      let ok;
      try { ok = await this._evaluate(expr); } catch { ok = false; }
      if (ok) return true;
      await sleep(150);
    }
    throw new RpaError(ErrCode.TIMEOUT,
      `CDP waitFor timeout: ${selector} (state=${state}, index=${opt.index ?? 1})`);
  }

  async waitNav(opt = {}) {
    const timeout = Number(opt.timeout) > 0 ? Number(opt.timeout) : 30000;
    const waitUntil = opt.waitUntil || "load";
    const start = Date.now();
    try { await this.cdp.send("Page.enable"); } catch {}
    while (Date.now() - start < timeout) {
      let rs;
      try { rs = await this._evaluate(`document.readyState`); } catch { rs = ""; }
      if (waitUntil === "domcontentloaded") {
        if (rs === "interactive" || rs === "complete") return true;
      } else if (waitUntil === "load") {
        if (rs === "complete") return true;
      } else if (waitUntil === "networkidle") {
        if (rs === "complete") { await sleep(500); return true; }
      } else {
        if (rs === "complete") return true;
      }
      await sleep(150);
    }
    throw new RpaError(ErrCode.TIMEOUT, `CDP waitNav timeout (waitUntil=${waitUntil})`);
  }

  async waitNet(pattern, opt) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ type: MSG.WAIT_NET, pattern, opt }, (r) => {
        if (r && r.ok) return resolve(true);
        reject(new Error((r && r.error) || "waitNet lỗi"));
      });
    });
  }

  async waitAny(args = {}, opt = {}) {
    const rawSelectors = Array.isArray(args.selectors) ? args.selectors : [];
    if (rawSelectors.length === 0) return { selector: null, label: null };

    const selectors = rawSelectors.map(s => {
      if (typeof s === "string") return { selector: s, label: s, priority: 0 };
      return {
        selector: (s && s.selector) || "",
        label: (s && s.label) || (s && s.selector) || "",
        priority: Number(s && s.priority) || 0
      };
    }).filter(s => s.selector);
    if (selectors.length === 0) return { selector: null, label: null };

    const timeout = Math.max(0, Number(args.timeout) || 10000);
    const interval = Math.max(50, Number(args.interval) || 150);
    const requireVisible = args.requireVisible !== false;
    const strategy = args.strategy === "priority" ? "priority" : "first";

    const ordered = strategy === "priority"
      ? [...selectors].sort((a, b) => a.priority - b.priority)
      : selectors;

    const expr = buildWaitAnyExpr(ordered, requireVisible);
    const start = Date.now();
    while (true) {
      let result;
      try { result = await this._evaluate(expr); }
      catch (e) {
        this.logger && this.logger.warn &&
          this.logger.warn(`[waitAny/CDP] eval error: ${e.message}`);
        result = null;
      }
      if (result && result.selector) {
        return { selector: result.selector, label: result.label || result.selector };
      }
      if (Date.now() - start >= timeout) break;
      if (timeout <= 0) break;
      await sleep(interval);
    }
    return { selector: null, label: null };
  }

  // ============================================================
  // EXTRACT (8 mode)
  // ============================================================
  async extract(selector, opt = {}) {
    const mode = opt.mode || (opt.multi ? "list" : "text");
    if (mode === "meta") {
      const expr = exprExtractMeta(opt.metaFields || ["title", "url"]);
      return this._evaluate(expr);
    }

    let expr;
    switch (mode) {
      case "text":  expr = exprExtractText(selector, opt); break;
      case "attr":  expr = exprExtractAttr(selector, opt); break;
      case "html":  expr = exprExtractHtml(selector, opt); break;
      case "css":   expr = exprExtractCss(selector, opt); break;
      case "list":  expr = exprExtractList(selector, opt); break;
      case "table": expr = exprExtractTable(selector, opt); break;
      case "form":  expr = exprExtractForm(selector, opt); break;
      default:      expr = exprExtractText(selector, opt); break;
    }

    const value = await this._evaluate(expr);
    if (mode === "table" && value === null) {
      throw new RpaError(ErrCode.SELECTOR,
        `CDP extract mode=table: element không phải <table>: ${selector}`);
    }
    if (mode === "form" && value === null) {
      throw new RpaError(ErrCode.SELECTOR,
        `CDP extract mode=form: không tìm thấy <form>: ${selector}`);
    }
    if (mode === "list" && value === null) return [];
    return value;
  }

  // ============================================================
  // SCREENSHOT (5 mode)
  // ============================================================
  async screenshot(opt = {}) {
    const mode = opt.mode || "viewport";
    switch (mode) {
      case "viewport": return this._screenshotViewport(opt);
      case "fullpage": return this._screenshotFullpage(opt);
      case "element":  return this._screenshotElement(opt);
      case "region":   return this._screenshotRegion(opt);
      case "sequence": return this._screenshotSequence(opt);
      default:
        throw new RpaError(ErrCode.USER, `CDP screenshot: mode không hợp lệ "${mode}"`);
    }
  }

  _buildCaptureParams(format, quality) {
    const fmt = format === "jpeg" ? "jpeg" : "png";
    const params = { format: fmt };
    if (fmt === "jpeg") {
      params.quality = Math.max(0, Math.min(100, Number(quality) || 80));
    }
    return params;
  }

  async _screenshotViewport(opt) {
    const params = this._buildCaptureParams(opt.format, opt.quality);
    const { data } = await this.cdp.send("Page.captureScreenshot", params);
    return "data:image/" + params.format + ";base64," + data;
  }

  async _screenshotFullpage(opt) {
    const params = this._buildCaptureParams(opt.format, opt.quality);
    params.captureBeyondViewport = true;
    const { data } = await this.cdp.send("Page.captureScreenshot", params);
    return "data:image/" + params.format + ";base64," + data;
  }

  async _screenshotElement(opt) {
    const selector = opt.selector;
    if (!selector) throw new RpaError(ErrCode.USER, "CDP screenshot/element: thiếu selector");
    const index = Number(opt.index) || 1;
    const meta = await this._evaluate(`(() => {
      const el = ${elExpr(selector, index)};
      if (!el) return null;
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return {
        x: r.left + (window.scrollX || 0),
        y: r.top + (window.scrollY || 0),
        width: r.width,
        height: r.height
      };
    })()`);
    if (!meta || meta.width <= 0 || meta.height <= 0) {
      throw new RpaError(ErrCode.SELECTOR,
        `CDP screenshot/element: element không có kích thước — ${selector}`);
    }
    const params = this._buildCaptureParams(opt.format, opt.quality);
    params.captureBeyondViewport = true;
    params.clip = {
      x: meta.x, y: meta.y,
      width: meta.width, height: meta.height, scale: 1
    };
    const { data } = await this.cdp.send("Page.captureScreenshot", params);
    return "data:image/" + params.format + ";base64," + data;
  }

  async _screenshotRegion(opt) {
    const x = Number(opt.x) || 0;
    const y = Number(opt.y) || 0;
    const w = Math.max(1, Number(opt.w) || 400);
    const h = Math.max(1, Number(opt.h) || 300);
    const params = this._buildCaptureParams(opt.format, opt.quality);
    params.clip = { x, y, width: w, height: h, scale: 1 };
    const { data } = await this.cdp.send("Page.captureScreenshot", params);
    return "data:image/" + params.format + ";base64," + data;
  }

  async _screenshotSequence(opt) {
    const items = Array.isArray(opt.items) ? opt.items : [];
    if (items.length === 0) throw new RpaError(ErrCode.USER, "CDP screenshot/sequence: items rỗng");
    const results = [];
    for (const item of items) {
      if (!item || !item.selector || !item.as) continue;
      try {
        const dataUrl = await this._screenshotElement({
          selector: item.selector,
          index: item.index,
          format: item.format || opt.format,
          quality: item.quality || opt.quality
        });
        results.push({ as: item.as, dataUrl });
      } catch (e) {
        this.logger && this.logger.warn &&
          this.logger.warn(`[CDP/screenshot/sequence] lỗi "${item.selector}": ${e.message}`);
        results.push({ as: item.as, error: e.message });
      }
    }
    return results;
  }

  // ============================================================
  // ⭐ v3.112.0 — SCRIPT (JS / TS / App)
  // ============================================================
  async runScript(opt = {}) {
    const payload = opt.mode === "app"
      ? { mode: "app", app: opt.app || {}, args: opt.args }
      : { mode: "script", code: opt.code, args: opt.args };

    let expression;
    try {
      expression = buildExpression(payload);
    } catch (e) {
      throw new RpaError(ErrCode.USER, "script: không dựng được biểu thức — " + e.message);
    }

    const timeout = Math.max(0, Number(opt.timeout) || 0)
      || LIMITS.SCRIPT_DEFAULT_TIMEOUT_MS;

    let res;
    try {
      res = await this.cdp.send("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: opt.await !== false,
        timeout
      }, { timeout: timeout + 2000 });
    } catch (e) {
      const code = /timeout/i.test(e && e.message || "") ? ErrCode.TIMEOUT : ErrCode.INTERNAL;
      throw new RpaError(code, `script: CDP evaluate lỗi — ${e.message}`);
    }

    if (res && res.exceptionDetails) {
      const ex = res.exceptionDetails;
      const msg = (ex.exception && (ex.exception.description || ex.exception.value))
        || ex.text || "script runtime lỗi";
      throw new RpaError(ErrCode.INTERNAL, "script: " + msg);
    }
    return res && res.result ? res.result.value : undefined;
  }
}