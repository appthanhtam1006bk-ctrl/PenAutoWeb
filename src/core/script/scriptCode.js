// ============================================================
// PenAutoWeb — Script action code builder (mode js/ts/app)
// ⭐ v3.112.0 — master action `script`.
//
// Sinh 1 biểu thức JavaScript để thi hành ở PAGE context:
//   · CDPWeb  → Runtime.evaluate(expression, awaitPromise)
//   · ChromeWeb → content script chạy biểu thức trong isolated world
//
// Biểu thức được build từ JSON.stringify(code) nên code người dùng
// KHÔNG thể phá vỡ khung; args được truyền qua biến JSON.
// ============================================================

export const SCRIPT_WORLDS = ["auto", "page", "isolated"];
export const SCRIPT_MOUNTS = ["overlay", "element", "body"];

// ─── Helpers chạy trong page (được nhúng vào biểu thức) ─────
const PAGE_HELPERS = `
  const __pawConsole = window.console || { log() {}, warn() {} };
  const __pawToJSON = (() => {
    const seen = new WeakSet();
    function conv(v, depth) {
      if (v === undefined) return null;
      if (v === null) return null;
      const t = typeof v;
      if (t === "string" || t === "number" || t === "boolean") return v;
      if (t === "bigint") return String(v);
      if (t === "symbol") return String(v);
      if (t === "function") return { __type: "function", name: v.name || "anonymous" };
      if (depth <= 0) return "[MaxDepth]";
      if (seen.has(v)) return "[Circular]";
      seen.add(v);
      try {
        if (v instanceof Error) {
          return { __type: "error", name: v.name, message: v.message, stack: String(v.stack || "") };
        }
        if (typeof Node !== "undefined" && v instanceof Node) {
          return {
            __type: "node",
            tag: v.nodeName ? v.nodeName.toLowerCase() : "",
            id: v.id || "",
            className: (typeof v.className === "string" ? v.className : "") || ""
          };
        }
        if (v instanceof Date) return v.toISOString();
        if (v instanceof Map) {
          const out = {};
          for (const [k, val] of v) out[String(k)] = conv(val, depth - 1);
          return out;
        }
        if (v instanceof Set) {
          const out = [];
          for (const val of v) out.push(conv(val, depth - 1));
          return out;
        }
        if (Array.isArray(v)) {
          const out = [];
          const n = Math.min(v.length, 2000);
          for (let i = 0; i < n; i++) out.push(conv(v[i], depth - 1));
          if (v.length > n) out.push("[+" + (v.length - n) + " more]");
          return out;
        }
        const out = {};
        const keys = Object.keys(v);
        const n = Math.min(keys.length, 1000);
        for (let i = 0; i < n; i++) out[keys[i]] = conv(v[keys[i]], depth - 1);
        if (keys.length > n) out.__truncated = keys.length - n;
        return out;
      } catch (e) {
        return "[Unserializable: " + (e && e.message) + "]";
      } finally {
        seen.delete(v);
      }
    }
    return (v) => conv(v, 6);
  })();

  const __pawMakeCtx = (args, extra) => Object.assign({
    window,
    document,
    console,
    args,
    sleep: (ms) => new Promise((r) => setTimeout(r, Math.max(0, Number(ms) || 0))),
    query: (sel, i) => document.querySelectorAll(sel)[i || 0] || null,
    queryAll: (sel) => Array.from(document.querySelectorAll(sel)),
    log: (...a) => __pawConsole.log("[PAW]", ...a)
  }, extra || {});
`;

function jsonLiteral(v) {
  try {
    return JSON.stringify(v === undefined ? null : v);
  } catch {
    return "null";
  }
}

/**
 * Biểu thức cho mode js/ts: chạy code với (args, ctx), hỗ trợ async.
 * @param {{code?:string, args?:any, mode?:string}} cfg
 * @returns {string}
 */
export function buildScriptExpression(cfg = {}) {
  const code = String(cfg.code ?? "");
  const args = cfg.args ?? {};
  return `(async () => {
  ${PAGE_HELPERS}
  const __args = ${jsonLiteral(args)};
  const __ctx = __pawMakeCtx(__args);
  let __out;
  try {
    // Code được nhúng trực tiếp (không eval) → chạy được cả trên CSP nghiêm ngặt.
    __out = await (async function (args, ctx) {
${code}
    })(__args, __ctx);
  } catch (e) {
    throw new Error("Script runtime lỗi: " + (e && e.message ? e.message : String(e)));
  }
  return __pawToJSON(__out);
})()`;
}

/**
 * Biểu thức cho mode app: mount HTML/CSS (+ code) vào overlay/shadow DOM.
 * @param {{html?:string, css?:string, code?:string, args?:any,
 *          mount?:string, selector?:string, keepAlive?:boolean}} cfg
 * @returns {string}
 */
export function buildAppExpression(cfg = {}) {
  const app = {
    html: String(cfg.html ?? ""),
    css: String(cfg.css ?? ""),
    code: String(cfg.code ?? ""),
    mount: SCRIPT_MOUNTS.includes(cfg.mount) ? cfg.mount : "overlay",
    selector: String(cfg.selector ?? ""),
    keepAlive: cfg.keepAlive === true
  };
  const args = cfg.args ?? {};
  return `(() => {
  ${PAGE_HELPERS}
  const __cfg = ${jsonLiteral(app)};
  const __args = ${jsonLiteral(args)};
  const __id = "paw-app-" + Math.random().toString(36).slice(2, 10);
  const __registry = (window.__pawApps = window.__pawApps || Object.create(null));
  const __cleanups = [];
  let __host = null;
  let __created = null;
  let __root = null;

  const __cleanup = () => {
    while (__cleanups.length) {
      try { __cleanups.pop()(); } catch (e) { __pawConsole.warn("[PAW/app] cleanup lỗi:", e); }
    }
    try { delete __registry[__id]; } catch (e) { __registry[__id] = null; }
    if (__created && __created.parentNode) __created.parentNode.removeChild(__created);
    else if (__cfg.mount === "body" && document.body) document.body.innerHTML = "";
    __host = null; __root = null;
  };

  if (__cfg.mount === "body") {
    __root = document.body;
    if (!__root) throw new Error("app: document.body chưa sẵn sàng");
    __root.innerHTML = "";
  } else if (__cfg.mount === "element") {
    const el = __cfg.selector ? document.querySelector(__cfg.selector) : null;
    if (!el) throw new Error("app: không tìm thấy element mount '" + __cfg.selector + "'");
    __host = el;
    __root = el.attachShadow ? el.attachShadow({ mode: "open" }) : el;
  } else {
    __host = document.createElement("div");
    __host.id = __id;
    __host.style.cssText = "position:fixed;inset:0;z-index:2147483646;background:#0b1220;overflow:auto;color:#e5e7eb;";
    __created = __host;
    (document.body || document.documentElement).appendChild(__host);
    __root = __host.attachShadow ? __host.attachShadow({ mode: "open" }) : __host;
  }

  if (__cfg.css) {
    const st = document.createElement("style");
    st.textContent = __cfg.css;
    __root.appendChild(st);
  }
  if (__cfg.html) {
    const wrap = document.createElement("div");
    wrap.innerHTML = __cfg.html;
    while (wrap.firstChild) __root.appendChild(wrap.firstChild);
  }

  const __ctx = __pawMakeCtx(__args, {
    root: __root,
    host: __host,
    id: __id,
    cleanup: __cleanup,
    onCleanup: (fn) => { if (typeof fn === "function") __cleanups.push(fn); }
  });

  __registry[__id] = { cleanup: __cleanup, ctx: __ctx };
  if (!__cfg.code) return { id: __id, result: null, kept: __cfg.keepAlive === true };

  const __run = (async function (args, ctx) {
${app.code}
  })(__args, __ctx);

  if (__cfg.keepAlive === true) {
    __run.catch((e) => __pawConsole.warn("[PAW/app] async lỗi:", e));
    return { id: __id, result: null, kept: true };
  }

  return __run.then(
    (v) => {
      const res = { id: __id, result: __pawToJSON(v), kept: false };
      __cleanup();
      return res;
    },
    (e) => {
      __cleanup();
      throw new Error("App runtime lỗi: " + (e && e.message ? e.message : String(e)));
    }
  );
})()`;
}

/**
 * Build biểu thức theo mode.
 * @param {{mode?:string, code?:string, args?:any, app?:any}} payload
 * @returns {string}
 */
export function buildExpression(payload = {}) {
  if (payload.mode === "app") {
    return buildAppExpression({ ...(payload.app || {}), args: payload.args });
  }
  return buildScriptExpression({ code: payload.code, args: payload.args, mode: payload.mode });
}

/** Dọn toàn bộ app overlay do script action tạo (dùng cho cleanup). */
export function buildCleanupExpression() {
  return `(() => {
  const r = window.__pawApps;
  if (!r) return 0;
  let n = 0;
  for (const k of Object.keys(r)) {
    try { r[k] && typeof r[k].cleanup === "function" && r[k].cleanup(); n++; }
    catch (e) { __pawConsole.warn("[PAW/app] cleanup lỗi:", e); }
  }
  try { window.__pawApps = Object.create(null); } catch (e) {}
  return n;
})()`;
}
