// ============================================================
// PenAutoWeb — CDP wrapper
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Attach retry 3× với backoff 200/500/1000ms
//   · Session pool — 1 attach promise share cho concurrent calls
//   · Detach guard — cleanup listener 1 lần, không race
//   · Attach timeout 5s + send timeout 30s (từ LIMITS)
//   · Auto reattach khi onDetach fire ngoài ý muốn
//   · Giữ 100% API: constructor({tabId, logger}), attach, detach,
//     send(method, params)
// ============================================================

import { LIMITS } from "../../shared/constants.js";

export class CDP {
  constructor(tabId, logger) {
    this.tabId = tabId;
    this.logger = logger;
    this.attached = false;

    this._attaching = null;    // Promise | null
    this._detaching = null;    // Promise | null
    this._onDetach = null;     // Listener ref
    this._attachSeq = 0;       // Tăng mỗi lần attach thành công
  }

  // ============================================================
  // ATTACH
  // ============================================================
  async attach() {
    if (this.attached) return;
    if (this._attaching) return this._attaching;

    this._attaching = this._doAttachWithRetry()
      .finally(() => { this._attaching = null; });

    return this._attaching;
  }

  async _doAttachWithRetry() {
    const times = LIMITS.CDP_RETRY_TIMES;
    const delays = LIMITS.CDP_RETRY_DELAYS;
    let lastErr = null;

    for (let attempt = 0; attempt < times; attempt++) {
      try {
        await this._attachOnce();
        return;
      } catch (e) {
        lastErr = e;
        if (attempt < times - 1) {
          const d = delays[attempt] || 500;
          this.logger && this.logger.warn &&
            this.logger.warn(
              `CDP attach thất bại (lần ${attempt + 1}/${times}): ${e.message} — retry sau ${d}ms`
            );
          await new Promise(r => setTimeout(r, d));
        }
      }
    }
    throw new Error("CDP attach thất bại sau " + times + " lần: " + (lastErr && lastErr.message));
  }

  async _attachOnce() {
    const timeoutMs = LIMITS.CDP_ATTACH_TIMEOUT_MS;
    await Promise.race([
      chrome.debugger.attach({ tabId: this.tabId }, "1.3"),
      new Promise((_, rej) => setTimeout(
        () => rej(new Error(`attach timeout (${timeoutMs}ms)`)), timeoutMs
      ))
    ]);
    this.attached = true;
    this._attachSeq++;

    // Chỉ đăng ký listener 1 lần duy nhất cho instance này
    if (!this._onDetach) {
      this._onDetach = (src) => {
        if (src && src.tabId === this.tabId) {
          this.attached = false;
        }
      };
      try { chrome.debugger.onDetach.addListener(this._onDetach); }
      catch { /* swallow */ }
    }
  }

  // ============================================================
  // DETACH
  // ============================================================
  async detach() {
    if (this._detaching) return this._detaching;

    if (!this.attached) {
      // Vẫn cần cleanup listener nếu có
      this._cleanupListener();
      return;
    }

    this._detaching = this._doDetach().finally(() => {
      this._detaching = null;
    });
    return this._detaching;
  }

  async _doDetach() {
    try {
      await chrome.debugger.detach({ tabId: this.tabId });
    } catch { /* swallow — tab có thể đã đóng */ }
    this._cleanupListener();
    this.attached = false;
  }

  _cleanupListener() {
    if (this._onDetach) {
      try { chrome.debugger.onDetach.removeListener(this._onDetach); }
      catch { /* swallow */ }
      this._onDetach = null;
    }
  }

  // ============================================================
  // SEND
  // ============================================================
  /**
   * @param {string} method — CDP method (Runtime.evaluate, Page.navigate…)
   * @param {Object<string, any>} [params]
   * @param {Object<string, any>} [opts] - { timeout?: number }
   */
  async send(method, params = {}, opts = {}) {
    await this.attach();

    const timeoutMs = Number.isFinite(opts.timeout) && opts.timeout > 0
      ? opts.timeout
      : LIMITS.CDP_EVAL_TIMEOUT_MS;

    if (timeoutMs <= 0) {
      return chrome.debugger.sendCommand({ tabId: this.tabId }, method, params);
    }

    return Promise.race([
      chrome.debugger.sendCommand({ tabId: this.tabId }, method, params),
      new Promise((_, rej) => setTimeout(
        () => rej(new Error(`CDP send timeout: ${method} (${timeoutMs}ms)`)),
        timeoutMs
      ))
    ]);
  }

  // ============================================================
  // STATE
  // ============================================================
  isAttached() { return this.attached; }
  attachSeq() { return this._attachSeq; }
}