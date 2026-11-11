// ============================================================
// PenAutoWeb — WebRouter
// ⭐ v3.12: waitAny — route theo opt.trusted (CDP vs DOM)
// ⭐ v3.13: wait master (4 mode) — route theo mode + opt.trusted
//           + giữ 4 legacy routes (waitFor/waitNav/waitNet/waitAny)
// ⭐ v3.16.0: 6 action master cuối (navigate/screenshot/select/
//             check/hover/scroll/upload) — route theo opt.trusted
// ⭐ v3.17.0: dialog master (5 mode) — LUÔN DOM
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Route stats tracking (dom/cdp/cdpFallback counts)
//   · Auto-disable CDP sau N consecutive failures (default 3)
//   · _callAdapter() wrapper — tự động track CDP ok/fail
//   · getStats() — debug thông tin routing
//   · dispose() — cleanup cả dom+cdp an toàn
//   · Logging chi tiết hơn ở debug level
//   · Giữ 100% API + routing rules (không phá vỡ scenario cũ)
// ============================================================

import { IWeb } from "../interfaces/IWeb.js";
import { ChromeWeb } from "./ChromeWeb.js";
import { CDPWeb } from "./CDPWeb.js";
import { RpaError, ErrCode } from "../../core/exception/errors.js";

// ============================================================
// ROUTER
// ============================================================
export class WebRouter extends IWeb {
  /**
   * @param {Object<string, any>} opts
   *   · tabId: number
   *   · logger?: Logger
   *   · cdpFailThreshold?: number — số failure liên tiếp để disable CDP
   */
  constructor({ tabId, logger, cdpFailThreshold } = {}) {
    super();
    if (!Number.isFinite(tabId)) {
      throw new RpaError(ErrCode.USER, "WebRouter: cần tabId hợp lệ");
    }
    this.tabId = tabId;
    this.logger = logger;

    this.dom = new ChromeWeb({ tabId, logger });
    this.cdp = null;
    this.cdpDisabled = false;

    this._cdpFailCount = 0;
    this._cdpFailThreshold = Number.isFinite(cdpFailThreshold) && cdpFailThreshold > 0
      ? cdpFailThreshold
      : 3;

    // Stats (không ảnh hưởng logic, chỉ debug)
    this._stats = {
      dom: 0,
      cdp: 0,
      cdpFallback: 0,
      cdpFail: 0,
      cdpOk: 0
    };
  }

  // ============================================================
  // CDP LAZY INIT
  // ============================================================
  _cdp() {
    if (this.cdpDisabled) return null;
    if (!this.cdp) {
      try {
        this.cdp = new CDPWeb({ tabId: this.tabId, logger: this.logger });
      } catch (e) {
        this.logger && this.logger.warn &&
          this.logger.warn(`[WebRouter] CDP init fail: ${e.message} → disable`);
        this.cdpDisabled = true;
        return null;
      }
    }
    return this.cdp;
  }

  /**
   * Chọn adapter theo opt:
   *   · opt.trusted === true HOẶC opt.force === "cdp" → CDP
   *   · Ngược lại                                    → DOM
   *   · CDP không khả dụng → fallback DOM (log warn)
   */
  _pick(opt) {
    const useTrusted = opt && (opt.trusted === true || opt.force === "cdp");
    if (useTrusted) {
      const c = this._cdp();
      if (c) {
        this._stats.cdp++;
        return c;
      }
      this._stats.cdpFallback++;
      this.logger && this.logger.warn &&
        this.logger.warn("[WebRouter] CDP không khả dụng → fallback DOM");
    }
    this._stats.dom++;
    return this.dom;
  }

  /**
   * Chọn CDP bắt buộc (cho mode không hỗ trợ ở DOM).
   * Throw E_USER nếu CDP disabled.
   */
  _pickCdpRequired(modeLabel) {
    const c = this._cdp();
    if (!c) {
      throw new RpaError(
        ErrCode.USER,
        `${modeLabel}: cần CDP (chrome.debugger). ` +
        `Bật trusted=true cho step hoặc kiểm tra Chrome 116+.`
      );
    }
    this._stats.cdp++;
    return c;
  }

  /**
   * ⭐ v3.18.0 — wrapper để track CDP success/failure.
   * Chỉ track khi adapter là CDP.
   */
  _callAdapter(adapter, method, ...args) {
    const isCdp = (adapter === this.cdp && this.cdp != null);
    const p = adapter[method](...args);

    if (!isCdp) return p;

    return p.then(
      (r) => {
        this._stats.cdpOk++;
        this._cdpFailCount = 0;
        return r;
      },
      (e) => {
        this._stats.cdpFail++;
        this._cdpFailCount++;
        if (this._cdpFailCount >= this._cdpFailThreshold && !this.cdpDisabled) {
          this.cdpDisabled = true;
          this.logger && this.logger.warn &&
            this.logger.warn(
              `[WebRouter] auto-disable CDP sau ${this._cdpFailCount} failure liên tiếp`
            );
        }
        throw e;
      }
    );
  }

  // ============================================================
  // PUBLIC — STATS / DISPOSE
  // ============================================================
  getStats() {
    return {
      ...this._stats,
      cdpDisabled: this.cdpDisabled,
      cdpFailCount: this._cdpFailCount,
      cdpFailThreshold: this._cdpFailThreshold,
      tabId: this.tabId
    };
  }

  async dispose() {
    try {
      if (this.cdp) {
        await this.cdp.dispose();
        this.cdp = null;
      }
    } catch (e) {
      this.logger && this.logger.warn &&
        this.logger.warn(`[WebRouter] dispose CDP fail: ${e.message}`);
    }
  }

  // ============================================================
  // NAVIGATE — luôn DOM (trừ khi force=cdp)
  // ============================================================
  /**
   * ChromeWeb dùng chrome.tabs.update native → ổn định hơn, không
   * cần attach debugger. Chỉ route qua CDP khi user force=cdp.
   */
  navigate(url, opt = {}) {
    if (opt && opt.force === "cdp") {
      const c = this._cdp();
      if (c) return this._callAdapter(c, "navigate", url, opt);
      this.logger && this.logger.warn &&
        this.logger.warn("navigate: force=cdp nhưng CDP không khả dụng → DOM");
    }
    return this._callAdapter(this.dom, "navigate", url, opt);
  }

  // ============================================================
  // CLICK / INPUT
  // ============================================================
  click(selector, opt) {
    return this._callAdapter(this._pick(opt), "click", selector, opt);
  }

  input(selector, value, opt) {
    return this._callAdapter(this._pick(opt), "input", selector, value, opt);
  }

  // ============================================================
  // SELECT (4 mode)
  // ============================================================
  select(selector, value, opt) {
    return this._callAdapter(this._pick(opt), "select", selector, value, opt);
  }

  // ============================================================
  // CHECK (2 mode)
  // ============================================================
  check(selector, value, opt) {
    return this._callAdapter(this._pick(opt), "check", selector, value, opt);
  }

  // ============================================================
  // HOVER (3 mode)
  // ============================================================
  hover(selector, opt) {
    return this._callAdapter(this._pick(opt), "hover", selector, opt);
  }

  // ============================================================
  // SCROLL (3 mode)
  // ============================================================
  scroll(selector, opt) {
    return this._callAdapter(this._pick(opt), "scroll", selector, opt);
  }

  // ============================================================
  // UPLOAD — luôn DOM (CDP không set được input.files)
  // ============================================================
  /**
   * CDP không hỗ trợ upload (không thể set input.files qua CDP).
   * Luôn route DOM — kể cả khi user force=cdp (defensive).
   */
  upload(selector, payload, opt) {
    return this._callAdapter(this.dom, "upload", selector, payload, opt);
  }

  // ============================================================
  // WAIT MASTER (4 mode)
  // ============================================================
  /**
   * Routing:
   *   · mode=element → CDP/DOM theo opt.trusted
   *   · mode=nav     → DOM only (dùng chrome.tabs API)
   *   · mode=net     → DOM only (background WAIT_NET webRequest)
   *   · mode=any     → CDP/DOM theo opt.trusted
   */
  wait(args, opt) {
    const mode = args && args.mode;

    if (mode === "nav" || mode === "net") {
      return this._callAdapter(this.dom, "wait", args, opt);
    }

    const adapter = this._pick(opt);
    if (typeof adapter.wait === "function") {
      return this._callAdapter(adapter, "wait", args, opt);
    }

    this.logger && this.logger.warn &&
      this.logger.warn(`[WebRouter] adapter không có wait(), fallback theo mode=${mode}`);
    if (mode === "element") {
      return this._callAdapter(adapter, "waitFor", args.selector, { ...args, ...opt });
    }
    if (mode === "any") {
      return this._callAdapter(adapter, "waitAny", args, opt);
    }
    return this._callAdapter(this.dom, "wait", args, opt);
  }

  // ============================================================
  // LEGACY WAIT METHODS (backward compat)
  // ============================================================
  waitFor(selector, opt) {
    return this._callAdapter(this._pick(opt), "waitFor", selector, opt);
  }

  waitNav(opt) {
    return this._callAdapter(this.dom, "waitNav", opt);
  }

  waitNet(pattern, opt) {
    return this._callAdapter(this.dom, "waitNet", pattern, opt);
  }

  waitAny(args, opt) {
    return this._callAdapter(this._pick(opt), "waitAny", args, opt);
  }

  // ============================================================
  // EXTRACT — luôn DOM
  // ============================================================
  /**
   * Extract chỉ cần đọc DOM — không cần CDP.
   * Content script có thể đọc mọi thứ qua DOM API.
   */
  extract(selector, opt) {
    return this._callAdapter(this.dom, "extract", selector, opt);
  }

  // ============================================================
  // SCREENSHOT (5 mode)
  // ============================================================
  /**
   * Routing theo mode:
   *   · viewport   — DOM hoặc CDP (theo opt.trusted)
   *   · fullpage   — CDP bắt buộc
   *   · element    — CDP bắt buộc
   *   · region     — CDP bắt buộc
   *   · sequence   — CDP bắt buộc
   */
  screenshot(opt = {}) {
    const mode = opt.mode || "viewport";

    if (mode === "viewport") {
      return this._callAdapter(this._pick(opt), "screenshot", opt);
    }

    // Các mode còn lại bắt buộc CDP
    const c = this._pickCdpRequired(`screenshot/mode=${mode}`);
    return this._callAdapter(c, "screenshot", opt);
  }

  // ============================================================
  // DIALOG (5 mode) — LUÔN DOM
  // ============================================================
  /**
   * Dialog LUÔN route qua DOM adapter (ChromeWeb).
   *
   * Lý do: cần inject overlay DOM + bind event user. CDP không có
   * API native cho overlay tùy chỉnh (Page.javascriptDialogOpening
   * chỉ cho native alert/confirm/prompt của browser — không áp
   * dụng được cho UI tùy chỉnh).
   *
   * Defensive: nếu user force=cdp/trusted=true → log warn nhưng
   * VẪN route DOM, không throw.
   *
   * @returns {Promise<*>} — notify→undefined, alert→true,
   *                         confirm→bool, prompt→string|null,
   *                         custom→{button,index,value?}|null
   */
  dialog(opt = {}) {
    if (opt && (opt.force === "cdp" || opt.trusted === true)) {
      this.logger && this.logger.warn &&
        this.logger.warn(
          "[WebRouter] dialog luôn chạy qua DOM adapter — " +
          "bỏ qua force=cdp/trusted=true (CDP không hỗ trợ overlay tùy chỉnh)"
        );
    }
    return this._callAdapter(this.dom, "dialog", opt);
  }

  // ============================================================
  // ⭐ v3.112.0 — SCRIPT (JS / TS / App)
  // ============================================================
  /**
   * Routing theo opt.world:
   *   · "isolated" — content script (new Function trong isolated world)
   *   · "page"     — bắt buộc CDP Runtime.evaluate (CSP-exempt)
   *   · "auto"     — ưu tiên CDP, fallback content script
   */
  runScript(opt = {}) {
    const world = opt.world || "auto";

    if (world === "isolated") {
      this._stats.dom++;
      return this._callAdapter(this.dom, "runScript", opt);
    }

    if (world === "page") {
      const c = this._pickCdpRequired("script/world=page");
      return this._callAdapter(c, "runScript", opt);
    }

    // auto
    if (opt.force === "dom") {
      this._stats.dom++;
      return this._callAdapter(this.dom, "runScript", opt);
    }
    const c = this._cdp();
    if (c) {
      this._stats.cdp++;
      return this._callAdapter(c, "runScript", opt);
    }
    this._stats.dom++;
    this.logger && this.logger.warn &&
      this.logger.warn("[WebRouter] script: CDP không khả dụng → chạy content script");
    return this._callAdapter(this.dom, "runScript", opt);
  }
}