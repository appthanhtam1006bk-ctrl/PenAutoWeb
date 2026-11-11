// ============================================================
// PenAutoWeb — ChromeWeb (DOM adapter)
// ⭐ v3.18.0 — MASTER UPGRADE
//   · _send: timer pool + AbortSignal support (native cancel)
//   · ensureLoaded: dedup qua _loadingPromise (single-flight)
//   · Giữ 100% API: navigate(3), click, input, select, check,
//     hover, scroll, upload, wait(4) + legacy, extract,
//     screenshot (viewport only), dialog(5)
// ============================================================

import { IWeb } from "../interfaces/IWeb.js";
import { RpaError, ErrCode } from "../../core/exception/errors.js";
import { MSG, LIMITS } from "../../shared/constants.js";
import { buildExpression } from "../../core/script/scriptCode.js";

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ============================================================
// CONSTANTS
// ============================================================
const DIALOG_SEND_BUFFER_MS = 5000;
const DIALOG_NOTIFY_INJECT_TIMEOUT_MS = 15000;

export class ChromeWeb extends IWeb {
  constructor({ tabId, logger }) {
    super();
    this.tabId = tabId;
    this.logger = logger;
    this._loadingPromise = null; // single-flight ensureLoaded
  }

  // ============================================================
  // LOW-LEVEL MESSAGING — rewrite v3.18.0
  // ============================================================
  /**
   * @param {string} cmd
   * @param {Object<string, any>} [args]
   * @param {Object<string, any>} [opt] - { timeout?: number, signal?: AbortSignal }
   */
  async _send(cmd, args = {}, opt = {}) {
    const timeoutMs = Number.isFinite(opt.timeout) && opt.timeout > 0
      ? opt.timeout
      : LIMITS.CONTENT_MSG_TIMEOUT_MS;
    const signal = opt.signal;

    return new Promise((resolve, reject) => {
      let settled = false;
      let timer = null;

      const cleanup = () => {
        if (timer) { clearTimeout(timer); timer = null; }
        if (signal) {
          try { signal.removeEventListener("abort", onAbort); } catch {}
        }
      };

      const onAbort = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new RpaError(ErrCode.ABORTED, `_send aborted: ${cmd}`));
      };

      if (signal) {
        if (signal.aborted) return onAbort();
        try { signal.addEventListener("abort", onAbort, { once: true }); }
        catch {}
      }

      timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new RpaError(
          ErrCode.TIMEOUT,
          `_send timeout: ${cmd} (${timeoutMs}ms)`
        ));
      }, timeoutMs);

      try {
        chrome.tabs.sendMessage(
          this.tabId,
          { type: MSG.CS_ACTION, cmd, args },
          { frameId: 0 },
          (resp) => {
            if (settled) return;
            settled = true;
            cleanup();

            const err = chrome.runtime.lastError;
            if (err) return reject(new RpaError(
              ErrCode.SELECTOR,
              "content không phản hồi: " + err.message
            ));
            if (!resp) return reject(new RpaError(
              ErrCode.SELECTOR,
              "content không trả về"
            ));
            if (resp.ok) return resolve(resp.value);
            reject(new RpaError(
              resp.code || ErrCode.SELECTOR,
              resp.error || "lỗi content"
            ));
          }
        );
      } catch (e) {
        if (settled) return;
        settled = true;
        cleanup();
        reject(e);
      }
    });
  }

  // ============================================================
  // ENSURE CONTENT SCRIPT LOADED — single-flight
  // ============================================================
  async ensureLoaded() {
    if (this._loadingPromise) return this._loadingPromise;
    this._loadingPromise = this._doEnsureLoaded().finally(() => {
      this._loadingPromise = null;
    });
    return this._loadingPromise;
  }

  async _doEnsureLoaded() {
    const ping = () => new Promise((resolve) => {
      chrome.tabs.sendMessage(
        this.tabId,
        { type: MSG.CS_PING },
        { frameId: 0 },
        (r) => resolve(chrome.runtime.lastError ? null : r)
      );
    });

    let pong = await ping();
    if (pong && pong.ok) return pong;

    this.logger && this.logger.warn &&
      this.logger.warn(`Content script chưa có ở tab ${this.tabId}, inject lại...`);

    try {
      await chrome.scripting.executeScript({
        target: { tabId: this.tabId, frameIds: [0] },
        files: [
          "src/content/namespace.js",
          "src/content/selector.js",
          "src/content/actions.js",
          "src/content/bootstrap.js"
        ]
      });
    } catch (e) {
      throw new RpaError(ErrCode.INTERNAL, "Không inject được content script: " + e.message);
    }

    await sleep(LIMITS.CONTENT_INJECT_SETTLE_MS);

    pong = await ping();
    if (!pong || !pong.ok) {
      throw new RpaError(ErrCode.INTERNAL, "Content script không phản hồi sau inject");
    }
    return pong;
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
    let target = String(url || "").trim();
    if (!target && opt.simple && typeof opt.simple === "object") {
      target = String(opt.simple.url || "").trim();
    }
    if (!target) throw new RpaError(ErrCode.USER, "navigate/simple: thiếu url");

    this.logger && this.logger.info &&
      this.logger.info(`navigate → ${target} (tab ${this.tabId})`);
    await chrome.tabs.update(this.tabId, { url: target });
    await this._waitForLoadTarget(target);
    await this.ensureLoaded();
    this.logger && this.logger.info &&
      this.logger.info(`navigate OK → ${target}`);

    if (opt.waitAfter && typeof opt.waitAfter === "object" && opt.waitAfter.kind !== "none") {
      await this._runWaitAfterNavigate(opt.waitAfter, opt._timeout);
    }
    return true;
  }

  async _navigateRelative(opt) {
    const sub = opt.relative || {};
    const path = String(sub.path || "").trim();
    if (!path) throw new RpaError(ErrCode.USER, "navigate/relative: thiếu path");
    if (/^https?:\/\//i.test(path)) {
      throw new RpaError(ErrCode.USER,
        "navigate/relative: path phải là đường dẫn tương đối (không có http:// hoặc https://)");
    }

    let base = String(sub.base || "").trim();
    if (!base) {
      let t;
      try { t = await chrome.tabs.get(this.tabId); }
      catch (e) {
        throw new RpaError(ErrCode.NAV, "navigate/relative: tab không tồn tại: " + e.message);
      }
      try { base = new URL(t.url).origin; }
      catch (e) {
        throw new RpaError(ErrCode.NAV,
          `navigate/relative: không xác định được base từ tab URL "${t.url}"`);
      }
    }

    let resolved;
    try { resolved = new URL(path, base).toString(); }
    catch (e) {
      throw new RpaError(ErrCode.USER,
        `navigate/relative: không resolve được base="${base}" + path="${path}"`);
    }

    this.logger && this.logger.info &&
      this.logger.info(`navigate (relative) → ${resolved} (tab ${this.tabId})`);
    await chrome.tabs.update(this.tabId, { url: resolved });
    await this._waitForLoadTarget(resolved);
    await this.ensureLoaded();
    this.logger && this.logger.info &&
      this.logger.info(`navigate OK → ${resolved}`);

    if (opt.waitAfter && typeof opt.waitAfter === "object" && opt.waitAfter.kind !== "none") {
      await this._runWaitAfterNavigate(opt.waitAfter, opt._timeout);
    }
    return { url: resolved };
  }

  async _navigateHistory(opt) {
    const sub = opt.history || {};
    const action = sub.action || "back";
    this.logger && this.logger.info &&
      this.logger.info(`navigate (history) → ${action} (tab ${this.tabId})`);

    try {
      if (action === "back") await chrome.tabs.goBack(this.tabId);
      else if (action === "forward") await chrome.tabs.goForward(this.tabId);
      else if (action === "reload") await chrome.tabs.reload(this.tabId, { bypassCache: false });
      else if (action === "reloadHard") await chrome.tabs.reload(this.tabId, { bypassCache: true });
      else throw new RpaError(ErrCode.USER, `navigate/history: action không hợp lệ "${action}"`);
    } catch (e) {
      if (e instanceof RpaError) throw e;
      throw new RpaError(ErrCode.NAV, `navigate/history ${action} lỗi: ${e.message}`);
    }

    await this._waitForNavComplete();
    await this.ensureLoaded();
    this.logger && this.logger.info &&
      this.logger.info(`navigate (history) OK → ${action}`);

    if (opt.waitAfter && typeof opt.waitAfter === "object" && opt.waitAfter.kind !== "none") {
      await this._runWaitAfterNavigate(opt.waitAfter, opt._timeout);
    }
    return true;
  }

  async _waitForLoadTarget(target) {
    const cleanTarget = String(target).split("#")[0];
    const start = Date.now();
    const timeout = 45000;
    let last = { url: "?", status: "?" };
    while (Date.now() - start < timeout) {
      let t;
      try { t = await chrome.tabs.get(this.tabId); }
      catch (e) {
        throw new RpaError(ErrCode.NAV, "Tab không tồn tại: " + e.message);
      }
      last = { url: t.url, status: t.status };
      const curBase = (t.url || "").split("#")[0];
      if (t.status === "complete" && (curBase === cleanTarget || t.url.startsWith(cleanTarget))) {
        return true;
      }
      await sleep(200);
    }
    throw new RpaError(ErrCode.NAV,
      `navigate timeout. Cuối cùng: ${last.url} [${last.status}]`);
  }

  async _waitForNavComplete() {
    const start = Date.now();
    const timeout = 45000;
    await sleep(150);
    while (Date.now() - start < timeout) {
      let t;
      try { t = await chrome.tabs.get(this.tabId); }
      catch (e) {
        throw new RpaError(ErrCode.NAV, "Tab không tồn tại: " + e.message);
      }
      if (t.status === "complete") return true;
      await sleep(200);
    }
    throw new RpaError(ErrCode.NAV, "navigate (history) timeout");
  }

  async _runWaitAfterNavigate(wait, timeoutOverride) {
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
        if (!wait.selector) throw new RpaError(ErrCode.USER,
          "navigate/waitAfter=element: thiếu selector");
        const t = timeout > 0 ? timeout : 10000;
        try { await this.waitFor(wait.selector, { state: wait.state || "visible", timeout: t }); }
        catch (e) {
          throw new RpaError(ErrCode.TIMEOUT,
            `navigate/waitAfter=element timeout: ${wait.selector} — ${e.message}`);
        }
        return;
      }
      case "nav": {
        const t = timeout > 0 ? timeout : 30000;
        try { await this.waitNav({ waitUntil: wait.waitUntil || "load", timeout: t }); }
        catch (e) {
          throw new RpaError(ErrCode.TIMEOUT,
            `navigate/waitAfter=nav timeout — ${e.message}`);
        }
        return;
      }
      case "net": {
        if (!wait.urlPattern) throw new RpaError(ErrCode.USER,
          "navigate/waitAfter=net: thiếu urlPattern");
        const t = timeout > 0 ? timeout : 30000;
        try {
          await this.waitNet(wait.urlPattern, { method: wait.method || "any", timeout: t });
        } catch (e) {
          throw new RpaError(ErrCode.TIMEOUT,
            `navigate/waitAfter=net timeout: ${wait.urlPattern} — ${e.message}`);
        }
        return;
      }
      default:
        throw new RpaError(ErrCode.USER, `navigate/waitAfter: kind không hợp lệ "${kind}"`);
    }
  }

  // ============================================================
  // CLICK
  // ============================================================
  async click(selector, opt = {}) {
    await this.ensureLoaded();
    const argTimeout = this._estimateClickTimeout(opt);
    const sendOpt = {
      ...opt,
      timeout: argTimeout > 0
        ? argTimeout + 5000
        : (opt.timeout || LIMITS.CONTENT_MSG_TIMEOUT_MS)
    };
    return this._send("click", { selector, opt }, sendOpt);
  }

  _estimateClickTimeout(opt) {
    if (!opt || typeof opt !== "object") return 0;
    const w = opt.waitAfter;
    if (!w || typeof w !== "object" || w.kind === "none") return 0;
    const stepTimeout = Number(opt._timeout) || 0;
    if (stepTimeout > 0) return stepTimeout;
    switch (w.kind) {
      case "time":    return Math.max(0, Number(w.time) || 0) + 1000;
      case "element": return 10000;
      case "nav":     return 30000;
      case "net":     return 30000;
      default:        return 0;
    }
  }

  // ============================================================
  // INPUT
  // ============================================================
  async input(selector, value, opt = {}) {
    await this.ensureLoaded();
    return this._send("input", { selector, value, opt }, opt);
  }

  // ============================================================
  // SELECT
  // ============================================================
  async select(selector, value, opt = {}) {
    await this.ensureLoaded();
    return this._send("select", { selector, value, opt }, opt);
  }

  // ============================================================
  // CHECK
  // ============================================================
  async check(selector, value, opt = {}) {
    await this.ensureLoaded();
    return this._send("check", { selector, value, opt }, opt);
  }

  // ============================================================
  // HOVER
  // ============================================================
  async hover(selector, opt = {}) {
    await this.ensureLoaded();
    const mode = opt.mode || "simple";
    let argTimeout = 0;
    if (mode === "conditional") {
      argTimeout = this._estimateClickTimeout(opt);
    } else if (mode === "sequence") {
      const items = Array.isArray(opt.sequence?.items) ? opt.sequence.items : [];
      let sumDelay = 0;
      for (const it of items) {
        sumDelay += (Number(it?.delayBefore) || 0) + (Number(it?.delayAfter) || 0);
      }
      argTimeout = sumDelay > 0 ? sumDelay + 10000 : 0;
    }
    const sendOpt = {
      ...opt,
      timeout: argTimeout > 0
        ? argTimeout + 5000
        : (opt.timeout || LIMITS.CONTENT_MSG_TIMEOUT_MS)
    };
    return this._send("hover", { selector, opt }, sendOpt);
  }

  // ============================================================
  // SCROLL
  // ============================================================
  async scroll(selector, opt = {}) {
    await this.ensureLoaded();
    const mode = opt.mode || "element";
    let argTimeout = 0;
    if (mode === "infinite") {
      const maxScrolls = Math.max(1, Number(opt.infinite?.maxScrolls) || 50);
      const waitTime = Math.max(0, Number(opt.infinite?.waitTime) || 500);
      argTimeout = maxScrolls * waitTime + 10000;
    }
    const sendOpt = {
      ...opt,
      timeout: argTimeout > 0
        ? argTimeout + 5000
        : (opt.timeout || LIMITS.CONTENT_MSG_TIMEOUT_MS)
    };
    return this._send("scroll", { selector, opt }, sendOpt);
  }

  // ============================================================
  // UPLOAD
  // ============================================================
  async upload(selector, payload, opt = {}) {
    await this.ensureLoaded();
    return this._send("upload", { selector, payload, opt }, opt);
  }

  // ============================================================
  // WAIT MASTER (4 mode)
  // ============================================================
  async wait(args, opt = {}) {
    await this.ensureLoaded();
    const mode = args && args.mode;
    if (!mode) {
      throw new RpaError(ErrCode.USER, "wait: thiếu field 'mode' (element/nav/net/any)");
    }
    const argTimeout = Number(args.timeout) || 0;
    const sendOpt = {
      ...opt,
      timeout: argTimeout > 0
        ? argTimeout + 5000
        : (opt.timeout || LIMITS.CONTENT_MSG_TIMEOUT_MS)
    };
    return this._send("wait", args, sendOpt);
  }

  async waitFor(selector, opt = {}) {
    await this.ensureLoaded();
    const argTimeout = Number(opt.timeout) || 0;
    const sendOpt = {
      ...opt,
      timeout: argTimeout > 0
        ? argTimeout + 5000
        : (opt.timeout || LIMITS.CONTENT_MSG_TIMEOUT_MS)
    };
    return this._send("waitFor", { selector, opt }, sendOpt);
  }

  async waitNav(opt = {}) {
    await this.ensureLoaded();
    const argTimeout = Number(opt.timeout) || 0;
    const sendOpt = {
      ...opt,
      timeout: argTimeout > 0
        ? argTimeout + 5000
        : (opt.timeout || LIMITS.CONTENT_MSG_TIMEOUT_MS)
    };
    return this._send("waitNav", { opt }, sendOpt);
  }

  async waitNet(pattern, opt = {}) {
    await this.ensureLoaded();
    const argTimeout = Number(opt.timeout) || 0;
    const sendOpt = {
      ...opt,
      timeout: argTimeout > 0
        ? argTimeout + 5000
        : (opt.timeout || LIMITS.CONTENT_MSG_TIMEOUT_MS)
    };
    return this._send("waitNet", { pattern, opt }, sendOpt);
  }

  async waitAny(args, opt = {}) {
    await this.ensureLoaded();
    const timeout = Number(args && args.timeout) || 0;
    const sendOpt = {
      ...opt,
      timeout: timeout > 0
        ? timeout + 5000
        : (opt.timeout || LIMITS.CONTENT_MSG_TIMEOUT_MS)
    };
    return this._send("waitAny", args, sendOpt);
  }

  // ============================================================
  // EXTRACT
  // ============================================================
  async extract(selector, opt = {}) {
    await this.ensureLoaded();
    return this._send("extract", { selector, opt }, opt);
  }

  // ============================================================
  // SCREENSHOT (chỉ viewport)
  // ============================================================
  async screenshot(opt = {}) {
    const mode = opt.mode || "viewport";
    if (mode !== "viewport") {
      throw new RpaError(ErrCode.USER,
        `ChromeWeb screenshot/mode=${mode}: cần CDP. ` +
        `Bật trusted=true cho step hoặc dùng mode=viewport.`);
    }

    const fmt = opt.viewport?.format || opt.format || "png";
    const quality = Number(opt.viewport?.quality || opt.quality) || 80;
    if ((fmt && fmt !== "png") || (quality !== 80 && quality !== 0)) {
      this.logger && this.logger.debug &&
        this.logger.debug(
          `[ChromeWeb/screenshot] format/quality bị bỏ qua ở DOM path ` +
          `(chỉ CDP hỗ trợ): format=${fmt}, quality=${quality}`);
    }
    return this._send("screenshot", { opt }, opt);
  }

  // ============================================================
  // DIALOG (5 mode)
  // ============================================================
  async dialog(opt = {}) {
    await this.ensureLoaded();
    const mode = opt.mode || "alert";

    if (mode === "notify") {
      const sendOpt = {
        ...opt,
        timeout: DIALOG_NOTIFY_INJECT_TIMEOUT_MS
      };
      this.logger && this.logger.debug &&
        this.logger.debug(`[ChromeWeb/dialog] notify → send timeout=${sendOpt.timeout}ms`);
      return this._send("dialog", { opt }, sendOpt);
    }

    const userTimeoutMs = Number(opt.timeout);
    const baseTimeout = (Number.isFinite(userTimeoutMs) && userTimeoutMs > 0)
      ? userTimeoutMs
      : 60000;
    const sendOpt = {
      ...opt,
      timeout: baseTimeout + DIALOG_SEND_BUFFER_MS
    };
    this.logger && this.logger.debug &&
      this.logger.debug(
        `[ChromeWeb/dialog] ${mode} → user timeout=${baseTimeout}ms, ` +
        `send timeout=${sendOpt.timeout}ms`);
    return this._send("dialog", { opt }, sendOpt);
  }

  // ============================================================
  // ⭐ v3.112.0 — SCRIPT (JS / TS / App) — content-script fallback
  // ============================================================
  async runScript(opt = {}) {
    await this.ensureLoaded();
    const payload = opt.mode === "app"
      ? { mode: "app", app: opt.app || {}, args: opt.args }
      : { mode: "script", code: opt.code, args: opt.args };

    let expression;
    try {
      expression = buildExpression(payload);
    } catch (e) {
      throw new RpaError(ErrCode.USER, "script: không dựng được biểu thức — " + e.message);
    }

    const userTimeout = Math.max(0, Number(opt.timeout) || 0)
      || LIMITS.SCRIPT_DEFAULT_TIMEOUT_MS;
    const sendOpt = { ...opt, timeout: userTimeout + 2000 };

    return this._send("runScript", {
      expression,
      awaitPromise: opt.await !== false,
      timeoutMs: userTimeout
    }, sendOpt);
  }
}