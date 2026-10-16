// ============================================================
// PenAutoWeb — Designer Log Format (pure, no DOM)
// ⭐ v3.20.1 (P4a refactor master) — tách từ designer.log.js.
//   · fmtStepStart/fmtStepEnd + private helpers, chỉ cần esc().
//   · designer.log.js import + re-export (contract không đổi).
// ============================================================

import { esc } from "./designer.core.js";
import { countSheets } from "./workbookHelpers.js";

// ═══════════════════════════════════════════════════════════
// FORMAT HELPERS
// ═══════════════════════════════════════════════════════════
function truncate(s, n = 120) {
  const str = String(s);
  return str.length > n ? str.slice(0, n) + "…" : str;
}

function stringifyResult(r) {
  if (r == null) return "";
  if (typeof r === "object") {
    try { return JSON.stringify(r); }
    catch { return "[object]"; }
  }
  return String(r);
}

function detectValType(v) {
  return v == null ? "val-null"
    : typeof v === "number" ? "val-num"
    : typeof v === "boolean" ? "val-bool"
    : "val-str";
}

function renderValueInline(value) {
  const cls = detectValType(value);
  const txt = value == null ? "null"
    : typeof value === "object" ? truncate(stringifyResult(value), 120)
    : truncate(String(value), 120);
  return `<span class="${cls}">${esc(txt)}</span>`;
}

// ═══════════════════════════════════════════════════════════
// FORMAT STEP START
// ═══════════════════════════════════════════════════════════
export function fmtStepStart(step) {
  if (!step) return "";
  const p = step;
  switch (p.type) {
    case "navigate": {
      const mode = p.mode || "simple";
      switch (mode) {
        case "simple": return `→ ${p.simple?.url || "?"}`;
        case "relative": {
          const base = p.relative?.base ? `${p.relative.base}` : "origin";
          const path = p.relative?.path || "?";
          return `→ ${base}${path}`;
        }
        case "history": {
          const action = p.history?.action || "back";
          return `history · ${action}`;
        }
      }
      return "navigate";
    }
    case "click": {
      const mode = p.mode || "simple";
      if (mode === "sequence") {
        const seq = p.sequence && typeof p.sequence === "object" && !Array.isArray(p.sequence) ? p.sequence : {};
        const n = Array.isArray(seq.items) ? seq.items.length : 0;
        return `${n} click${n !== 1 ? "s" : ""} liên tiếp`;
      }
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const sel = sub.selector || "?";
      const idx = sub.index > 1 ? ` [${sub.index}]` : "";
      if (mode === "conditional") {
        const w = sub.waitAfter?.kind && sub.waitAfter.kind !== "none"
          ? ` · wait:${sub.waitAfter.kind}` : "";
        return `${sel}${idx}${w}`;
      }
      const mods = Array.isArray(sub.modifiers) && sub.modifiers.length
        ? ` · ${sub.modifiers.join("+")}` : "";
      const cnt = sub.clickCount > 1 ? ` ×${sub.clickCount}` : "";
      return `${sel}${idx}${mods}${cnt}`;
    }
    case "input": {
      const mode = p.mode || "text";
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const sel = sub.selector || "(focus)";
      const idx = sub.index > 1 ? ` [${sub.index}]` : "";
      if (mode === "sequence") {
        const n = Array.isArray(sub.sequence) ? sub.sequence.length : 0;
        return `${sel}${idx} · ${n} phím`;
      }
      if (mode === "mixed") {
        const t = String(sub.text || "").trim().slice(0, 40);
        return `${sel}${idx} · ${t || "(trống)"}${t.length >= 40 ? "…" : ""}`;
      }
      return `${sel}${idx} ← ${sub.value ?? "?"}`;
    }
    case "select": {
      const mode = p.mode || "value";
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const sel = sub.selector || "?";
      const idx = sub.index > 1 ? ` [${sub.index}]` : "";
      switch (mode) {
        case "value":       return `${sel}${idx} = ${sub.value ?? "?"}`;
        case "label":       return `${sel}${idx} · "${truncate(sub.label || "?", 30)}"`;
        case "optionIndex": return `${sel}${idx} · option #${sub.optionIndex ?? 0}`;
        case "multi": {
          const n = Array.isArray(sub.values) ? sub.values.length : 0;
          return `${sel}${idx} · ${n} values`;
        }
      }
      return sel;
    }
    case "check": {
      const mode = p.mode || "simple";
      if (mode === "group") {
        const n = Array.isArray(p.group?.checkboxes) ? p.group.checkboxes.length : 0;
        return `${n} checkbox${n !== 1 ? "es" : ""}`;
      }
      const sub = p.simple || {};
      const sel = sub.selector || "?";
      const idx = sub.index > 1 ? ` [${sub.index}]` : "";
      return `${sel}${idx} · ${sub.action || "check"}`;
    }
    case "hover": {
      const mode = p.mode || "simple";
      if (mode === "sequence") {
        const n = Array.isArray(p.sequence?.items) ? p.sequence.items.length : 0;
        return `${n} hover${n !== 1 ? "s" : ""} liên tiếp`;
      }
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const sel = sub.selector || "?";
      const idx = sub.index > 1 ? ` [${sub.index}]` : "";
      if (mode === "conditional") {
        const w = sub.waitAfter?.kind && sub.waitAfter.kind !== "none"
          ? ` · wait:${sub.waitAfter.kind}` : "";
        return `${sel}${idx}${w}`;
      }
      return `${sel}${idx}`;
    }
    case "scroll": {
      const mode = p.mode || "element";
      switch (mode) {
        case "element": {
          const sub = p.element || {};
          const sel = sub.selector || "?";
          const idx = sub.index > 1 ? ` [${sub.index}]` : "";
          return `${sel}${idx} · ${sub.to || "center"}`;
        }
        case "page": {
          const sub = p.page || {};
          const act = sub.action || "bottom";
          const axis = sub.axis === "x" ? "x" : "y";
          const amount = Number(sub.amount) || 0;
          if (act === "top") return `page · top`;
          if (act === "bottom") return `page · bottom`;
          return `page · ${axis}=${amount > 0 ? "+" : ""}${amount}px`;
        }
        case "infinite": {
          const sub = p.infinite || {};
          const max = Number(sub.maxScrolls) || 50;
          const amt = Number(sub.scrollAmount) || 800;
          return `∞ · ${max}× (${amt}px)`;
        }
      }
      return "scroll";
    }
    case "wait": {
      const mode = p.mode || "element";
      switch (mode) {
        case "element":
          return `element · ${p.selector || "?"}${p.index > 1 ? ` [${p.index}]` : ""} · ${p.state || "visible"}`;
        case "nav":
          return `nav · ${p.waitUntil || "load"}`;
        case "net":
          return `net · ${p.method || "any"} ${p.urlPattern || "?"}`;
        case "any": {
          const n = Array.isArray(p.selectors) ? p.selectors.length : 0;
          const t = p.timeout ? `${p.timeout}ms` : "?";
          return `any · ${n} selector (${t}) → {{ ${p.as || "?"} }}`;
        }
      }
      return "wait";
    }
    case "waitFor": return `${p.selector || "?"}`;
    case "waitNav": return `nav`;
    case "waitNet": return `${p.method || "any"} ${p.urlPattern || "?"}`;
    case "waitAny": {
      const n = Array.isArray(p.selectors) ? p.selectors.length : 0;
      return `${n} selector → {{ ${p.as || "?"} }}`;
    }
    case "extract": {
      if (Array.isArray(p.extractBindings) && p.extractBindings.length > 0) {
        const enabled = p.extractBindings.filter(b => b.enabled !== false);
        const n = enabled.length;
        const names = enabled.slice(0, 3).map(b => b.as).filter(Boolean);
        const preview = names.join(", ");
        const more = n > 3 ? ` +${n - 3}` : "";
        return `${n} binding${n !== 1 ? "s" : ""} → {{ ${preview}${more} }}`;
      }
      return `${p.selector || "?"} → {{ ${p.as || "?"} }}`;
    }
    case "set": {
      const mode = p.mode || "value";
      switch (mode) {
        case "multi": {
          const n = Array.isArray(p.assignments) ? p.assignments.length : 0;
          return `${n} biến${p.scope === "global" ? " (global)" : ""}`;
        }
        case "from": {
          const v = p.var || "?";
          const k = p.source?.kind || "?";
          return `${v} ← ${k}${p.scope === "global" ? " (global)" : ""}`;
        }
        case "expression": {
          const v = p.var || "?";
          const e = String(p.expr || "").slice(0, 40);
          return `${v} = ${e}${e.length >= 40 ? "…" : ""}${p.scope === "global" ? " (global)" : ""}`;
        }
        default: {
          const v = p.var || "?";
          const t = p.valueType || "string";
          const val = p.value == null ? "null"
            : typeof p.value === "object" ? JSON.stringify(p.value).slice(0, 25)
            : String(p.value).slice(0, 25);
          return `${v} = ${val}${p.scope === "global" ? " (global)" : ""} · ${t}`;
        }
      }
    }
    case "math": {
      const mode = p.mode || "basic";
      const v = p.var || "?";
      switch (mode) {
        case "function": {
          const fn = p.fn || "round";
          const n = Array.isArray(p.args) ? p.args.length : 0;
          return `${v} = ${fn}(${n} arg${n !== 1 ? "s" : ""})`;
        }
        case "compare": {
          const l = String(p.left || "?").slice(0, 15);
          const r = String(p.right || "?").slice(0, 15);
          return `${v} = ${l} ${p.op || "=="} ${r}`;
        }
        case "expression": {
          const e = String(p.expr || "").slice(0, 40);
          return `${v} = ${e}${e.length >= 40 ? "…" : ""}`;
        }
        default: {
          const out = p.output === "new" ? " → new" : "";
          return `${v} ${p.op || "+"}= ${p.value ?? "?"}${out}`;
        }
      }
    }
    case "table": {
      const rb = (p.readBindings || []).filter(x => x.enabled).length;
      const wb = (p.writeBindings || []).filter(x => x.enabled).length;
      return `→ {{ ${p.as || "?"} }} (${countSheets(p.workbook)} sheet${rb ? ` · ${rb}R` : ""}${wb ? ` · ${wb}W` : ""})`;
    }
    case "forEach": {
      const mode = p.mode || "array";
      switch (mode) {
        case "array": {
          const a = p.array || {};
          const as = a.as || "item";
          const idx = a.indexAs ? `, ${a.indexAs}` : "";
          const list = String(a.list || "?").slice(0, 25);
          return `${as}${idx} in ${list}`;
        }
        case "object": {
          const o = p.object || {};
          return `${o.keyAs || "key"}, ${o.valueAs || "value"} in ${String(o.expr || "?").slice(0, 25)}`;
        }
        case "range": {
          const r = p.range || {};
          return `${r.as || "i"} ∈ ${r.from ?? 1}..${r.to ?? 10} step ${r.step ?? 1}`;
        }
        case "times": {
          const t = p.times || {};
          return `${t.as || "n"} × ${t.count ?? 5}`;
        }
      }
      return "forEach";
    }
    case "while": {
      const mode = p.mode || "condition";
      const sub = p[mode] || {};
      const c = String(sub.cond || "?").slice(0, 40);
      return `${mode}: ${c}`;
    }
    case "break": {
      const mode = p.mode || "simple";
      if (mode === "conditional") return `break if ${String(p.conditional?.cond || "?").slice(0, 40)}`;
      return "break";
    }
    case "continue": {
      const mode = p.mode || "simple";
      if (mode === "conditional") return `continue if ${String(p.conditional?.cond || "?").slice(0, 40)}`;
      return "continue";
    }
    case "call": {
      const mode = p.mode || "simple";
      switch (mode) {
        case "simple": return p.simple?.scenario || "?";
        case "output": return `${p.output?.scenario || "?"} → {{ ${p.output?.as || "?"} }}`;
        case "chain": {
          const n = Array.isArray(p.chain?.steps) ? p.chain.steps.length : 0;
          return `chain ${n} call${n !== 1 ? "s" : ""}`;
        }
        case "parallel": {
          const n = Array.isArray(p.parallel?.calls) ? p.parallel.calls.length : 0;
          return `⚡ ${n} → {{ ${p.parallel?.as || "?"} }}`;
        }
      }
      return "call";
    }
    case "return": {
      const mode = p.mode || "empty";
      switch (mode) {
        case "empty": return "return";
        case "value": {
          const v = p.value || {};
          const val = v.value == null ? "null"
            : typeof v.value === "object" ? JSON.stringify(v.value).slice(0, 25)
            : String(v.value).slice(0, 25);
          return `return ${val} · ${v.valueType || "string"}`;
        }
        case "object": {
          const n = Array.isArray(p.object?.fields) ? p.object.fields.length : 0;
          return `return {${n} field${n !== 1 ? "s" : ""}}`;
        }
        case "conditional": return `return if ${String(p.conditional?.cond || "?").slice(0, 30)}`;
      }
      return "return";
    }
    case "throw": {
      const mode = p.mode || "message";
      switch (mode) {
        case "message": return String(p.message?.error || "?").slice(0, 50);
        case "structured": return `[${p.structured?.code || "?"}] ${String(p.structured?.message || "").slice(0, 30)}`;
        case "preset": return `preset:${p.preset?.preset || "?"}`;
      }
      return "throw";
    }
    case "try": {
      const mode = p.mode || "simple";
      switch (mode) {
        case "simple": return `catch → {{ ${p.simple?.catchAs || "error"} }}`;
        case "withFinally": return `catch → {{ ${p.withFinally?.catchAs || "error"} }} + finally`;
        case "multiCatch": {
          const n = Array.isArray(p.multiCatch?.catchers) ? p.multiCatch.catchers.length : 0;
          return `${n} catcher${n !== 1 ? "s" : ""}`;
        }
        case "retryCatch": return `retry ${p.retryCatch?.retryTimes || 3}x → {{ ${p.retryCatch?.catchAs || "finalError"} }}`;
      }
      return "try";
    }
    case "retry": {
      const mode = p.mode || "fixed";
      switch (mode) {
        case "fixed": return `${p.fixed?.times || 3}x · ${p.fixed?.delay || 500}ms`;
        case "exponential": return `${p.exponential?.times || 5}x · ×${p.exponential?.backoff || 1.5}`;
        case "custom": {
          const n = Array.isArray(p.custom?.delays) ? p.custom.delays.length : 0;
          return `${n + 1} attempts`;
        }
        case "until": return `until · ${String(p.until?.cond || "?").slice(0, 30)}`;
      }
      return "retry";
    }
    case "upload": {
      const mode = p.mode || "file";
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const sel = sub.selector || "?";
      const idx = sub.index > 1 ? ` [${sub.index}]` : "";
      switch (mode) {
        case "file": return `${sel}${idx} ← ${sub.path || "?"}`;
        case "multi": {
          const n = Array.isArray(sub.paths) ? sub.paths.length : 0;
          return `${sel}${idx} ← ${n} file${n !== 1 ? "s" : ""}`;
        }
        case "base64": return `${sel}${idx} ← ${truncate(sub.filename || "(inline)", 30)}`;
      }
      return sel;
    }
    case "screenshot": {
      const mode = p.mode || "viewport";
      switch (mode) {
        case "viewport": return `viewport → {{ ${p.viewport?.as || "screenshot"} }}`;
        case "fullpage": return `full page → {{ ${p.fullpage?.as || "screenshot"} }} ⚠CDP`;
        case "element": {
          const sel = String(p.element?.selector || "?").slice(0, 30);
          return `${sel} → {{ ${p.element?.as || "screenshot"} }} ⚠CDP`;
        }
        case "region": {
          const w = Number(p.region?.w) || 0;
          const h = Number(p.region?.h) || 0;
          const x = Number(p.region?.x) || 0;
          const y = Number(p.region?.y) || 0;
          return `${w}×${h} @ (${x},${y}) → {{ ${p.region?.as || "screenshot"} }} ⚠CDP`;
        }
        case "sequence": {
          const n = Array.isArray(p.sequence?.items) ? p.sequence.items.length : 0;
          return `${n} element${n !== 1 ? "s" : ""} ⚠CDP`;
        }
      }
      return "screenshot";
    }
    case "sleep": {
      const mode = p.mode || "fixed";
      switch (mode) {
        case "fixed": return `${p.fixed?.ms || 0}ms`;
        case "random": {
          const min = Number(p.random?.min) || 0;
          const max = Number(p.random?.max) || 0;
          return `random ${min}–${max}ms`;
        }
        case "until": return `until · ${String(p.until?.cond || "?").slice(0, 40)}`;
      }
      return "sleep";
    }
    case "log": {
      const mode = p.mode || "message";
      const lvl = (p[mode]?.level) || "info";
      switch (mode) {
        case "message": return `[${lvl}] ${truncate(p.message?.message || "", 60)}`;
        case "structured": return `[${lvl}] ${truncate(p.structured?.label || "structured", 40)}`;
        case "table": {
          const n = Array.isArray(p.table?.data) ? p.table.data.length : 0;
          return `[${lvl}] ${truncate(p.table?.label || "table", 30)} · ${n} row${n !== 1 ? "s" : ""}`;
        }
      }
      return `[info] log`;
    }
    case "dialog": {
      const mode = p.mode || "alert";
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const msg = String(sub.message || "");
      const msgShort = msg.length > 60 ? msg.slice(0, 60) + "…" : msg;
      switch (mode) {
        case "notify": {
          const kind = sub.kind || "info";
          const n = Array.isArray(sub.actions) ? sub.actions.length : 0;
          const actStr = n > 0 ? ` · ${n} action${n !== 1 ? "s" : ""}` : "";
          return `[${kind}] ${msgShort || "(trống)"}${actStr}`;
        }
        case "alert": return `alert · ${msgShort || "(trống)"}`;
        case "confirm": return `confirm · ${msgShort || "(trống)"}`;
        case "prompt": return `prompt · ${msgShort || "(trống)"}`;
        case "custom": {
          const n = Array.isArray(sub.buttons) ? sub.buttons.length : 0;
          const inp = sub.input?.enabled ? " + input" : "";
          return `custom · ${n} nút${inp}${msgShort ? ` · ${msgShort}` : ""}`;
        }
      }
      return "dialog";
    }
    case "if": {
      const brs = Array.isArray(p.branches) ? p.branches : [];
      const n = brs.length;
      if (n === 0) return "?";
      const first = brs[0].cond || "?";
      const short = first.length > 50 ? first.slice(0, 50) + "…" : first;
      return n > 1 ? `${n} branches · if ${short}` : short;
    }
    case "switch": return p.expr || "?";
    default: return "";
  }
}

// ═══════════════════════════════════════════════════════════
// FORMAT STEP END
// ═══════════════════════════════════════════════════════════
export function fmtStepEnd(step, result) {
  if (!step) return "";
  const p = step;
  switch (p.type) {
    case "extract": {
      if (Array.isArray(p.extractBindings) && p.extractBindings.length > 0) {
        if (result && typeof result === "object" && !Array.isArray(result)) {
          const keys = Object.keys(result);
          if (!keys.length) return "0 binding";
          const preview = keys.slice(0, 3)
            .map(k => `${k}=${truncate(stringifyResult(result[k]), 30)}`)
            .join(", ");
          const more = keys.length > 3 ? ` +${keys.length - 3}` : "";
          return `${keys.length} binding: ${preview}${more}`;
        }
        return "OK";
      }
      return result === undefined
        ? `{{ ${p.as || "?"} }} = (không có giá trị)`
        : `{{ ${p.as || "?"} }} = ${renderValueInline(result)}`;
    }
    case "wait": {
      if (p.mode === "any") {
        return result === undefined
          ? `{{ ${p.as || "?"} }} = (không match)`
          : `{{ ${p.as || "?"} }} = ${renderValueInline(result)}`;
      }
      return "OK";
    }
    case "waitAny":
      return result === undefined
        ? `{{ ${p.as || "?"} }} = (không match)`
        : `{{ ${p.as || "?"} }} = ${renderValueInline(result)}`;
    case "table": {
      const sheets = result?.sheetNames?.length || 0;
      const cells = result
        ? Object.values(result.sheets || {}).reduce((n, s) => n + Object.keys(s.cells || {}).length, 0)
        : 0;
      const rb = (p.readBindings || []).filter(x => x.enabled).length;
      const wb = (p.writeBindings || []).filter(x => x.enabled).length;
      return `{{ ${p.as || "?"} }} = ${sheets} sheet · ${cells} ô` + (rb || wb ? ` · ${rb}R/${wb}W` : "");
    }
    case "set": {
      const mode = p.mode || "value";
      if (mode === "multi") {
        if (result && typeof result === "object" && !Array.isArray(result)) {
          const keys = Object.keys(result);
          return `${keys.length} biến: ${keys.slice(0, 3).join(", ")}${keys.length > 3 ? "…" : ""}`;
        }
        return "OK";
      }
      return `${p.var || "?"} = ${renderValueInline(result)}`;
    }
    case "math": return `${p.var || "?"} = ${renderValueInline(result)}`;
    case "forEach": {
      const mode = p.mode || "array";
      const as = mode === "array" ? (p.array?.as || "item")
        : mode === "object" ? (p.object?.valueAs || "value")
        : mode === "range" ? (p.range?.as || "i")
        : (p.times?.as || "n");
      return `đã lặp ({{ ${as} }})`;
    }
    case "while": return "done";
    case "break": return "break";
    case "continue": return "continue";
    case "call": {
      const mode = p.mode || "simple";
      if (mode === "output") return `{{ ${p.output?.as || "?"} }} = ${renderValueInline(result)}`;
      if (mode === "chain") {
        const n = Array.isArray(result) ? result.length : 0;
        return `${n} call xong`;
      }
      if (mode === "parallel") {
        const n = Array.isArray(result) ? result.length : 0;
        return `⚡ ${n} call xong`;
      }
      return result !== undefined ? renderValueInline(result) : "OK";
    }
    case "return": return result !== undefined ? `→ ${renderValueInline(result)}` : "return";
    case "throw":
      return p.mode === "message" ? `throw: ${String(p.message?.error || "").slice(0, 40)}`
        : p.mode === "structured" ? `throw ${p.structured?.code || "?"}`
        : `throw preset:${p.preset?.preset || "?"}`;
    case "try": return "OK";
    case "retry": {
      const mode = p.mode || "fixed";
      return `retry/${mode} OK`;
    }
    case "navigate": {
      const mode = p.mode || "simple";
      if (mode === "simple") return result === undefined ? "OK" : "→ " + truncate(stringifyResult(result), 80);
      if (mode === "relative") return result && result.url ? "→ " + truncate(result.url, 80) : "OK";
      return "OK";
    }
    case "select": {
      const mode = p.mode || "value";
      return `${mode} OK`;
    }
    case "check": {
      const mode = p.mode || "simple";
      if (mode === "group" && Array.isArray(result)) {
        const ok = result.filter(x => x && !x.error).length;
        return `${ok}/${result.length} checkbox`;
      }
      if (mode === "simple") return result === true ? "checked" : result === false ? "unchecked" : "OK";
      return "OK";
    }
    case "hover": {
      const mode = p.mode || "simple";
      if (mode === "sequence" && Array.isArray(result)) {
        const ok = result.filter(Boolean).length;
        return `${ok}/${result.length} hover`;
      }
      return "OK";
    }
    case "scroll": {
      const mode = p.mode || "element";
      if (mode === "infinite" && result && typeof result === "object") {
        const iter = Number(result.iterations) || 0;
        const stop = result.stopped || "?";
        return `∞ ${iter} iter · stopped=${stop}`;
      }
      return "OK";
    }
    case "upload": {
      const mode = p.mode || "file";
      if (mode === "multi") {
        const n = Array.isArray(p.multi?.paths) ? p.multi.paths.length : 0;
        return `${n} file${n !== 1 ? "s" : ""} uploaded`;
      }
      return "OK";
    }
    case "screenshot": {
      const mode = p.mode || "viewport";
      if (mode === "sequence" && Array.isArray(result)) {
        const ok = result.filter(r => r && !r.error).length;
        return `${ok}/${result.length} ảnh`;
      }
      if (mode === "sequence" && result && typeof result === "object") {
        const keys = Object.keys(result);
        return `${keys.length} ảnh: ${keys.slice(0, 3).join(", ")}${keys.length > 3 ? "…" : ""}`;
      }
      if (typeof result === "string" && result.startsWith("data:image/")) {
        const sizeKb = Math.round(result.length / 1024);
        return `→ data URL (~${sizeKb} KB)`;
      }
      return "OK";
    }
    case "sleep": {
      const mode = p.mode || "fixed";
      switch (mode) {
        case "fixed": return `${Number(result) || p.fixed?.ms || 0}ms`;
        case "random": return `${Number(result) || 0}ms`;
        case "until": {
          if (result && typeof result === "object") {
            return `until · stopped=${result.stopped || "cond"} · ${result.elapsed || 0}ms`;
          }
          return "until OK";
        }
      }
      return "OK";
    }
    case "log": {
      const mode = p.mode || "message";
      switch (mode) {
        case "message": return truncate(stringifyResult(result), 200);
        case "structured": return `${truncate(stringifyResult(result), 200)}`;
        case "table": {
          const n = Array.isArray(result) ? result.length : 0;
          return `${n} row${n !== 1 ? "s" : ""} logged`;
        }
      }
      return "logged";
    }
    case "dialog": {
      const mode = p.mode || "alert";
      const asName = p.as || "dialogResult";
      switch (mode) {
        case "notify": return `{{ ${asName} }} = (toast đã hiển thị)`;
        case "alert":
          return result === true
            ? `{{ ${asName} }} = true`
            : `{{ ${asName} }} = ${renderValueInline(result)}`;
        case "confirm":
          return result === true ? `→ true (đồng ý)`
            : result === false ? `→ false (hủy)`
            : `→ ${renderValueInline(result)}`;
        case "prompt":
          if (result == null) return `{{ ${asName} }} = null`;
          return `{{ ${asName} }} = "${truncate(String(result), 80)}"`;
        case "custom": {
          if (!result || typeof result !== "object") return `{{ ${asName} }} = null`;
          const btn = result.button || "?";
          const idx = result.index != null ? `[${result.index}]` : "";
          const val = result.value !== undefined
            ? ` · value="${truncate(String(result.value), 40)}"`
            : "";
          return `{{ ${asName} }} · button=${btn}${idx}${val}`;
        }
      }
      return "";
    }
    case "click": case "input": case "waitFor":
    case "waitNet": case "waitNav":
      return "OK";
    default: return (result === undefined || result === null) ? "" : renderValueInline(result);
  }
}
