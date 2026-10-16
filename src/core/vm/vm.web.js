// ============================================================
// PenAutoWeb — VM web-action cluster (navigate/select/check/hover/
//   scroll/upload/screenshot). ⭐ v3.40.0 — tách khỏi vm.js (god-file).
//   Class `VMWeb` được `VM extends VMWeb`; methods dùng `this` như cũ.
//   Nhóm này KHÔNG dùng helper module-level → tách an toàn.
// ============================================================

import { RpaError, ErrCode } from "../exception/errors.js";

export class VMWeb {
  /** @type {any} */
  adapters;
  /** @type {any} */
  logger;

  // ============================================================
  // ⭐ v3.16.0 — NAVIGATE (3 mode)
  // ============================================================
  _isNavigateNestedStep(step) {
    const s = step.simple; const r = step.relative; const h = step.history;
    return (s && typeof s === "object" && !Array.isArray(s) && "url" in s)
        || (r && typeof r === "object" && !Array.isArray(r) && "path" in r)
        || (h && typeof h === "object" && !Array.isArray(h) && "action" in h);
  }

  _wrapFlatNavigate(step) {
    const out = { ...step, mode: "simple" };
    out.simple = {
      url: String(step.url || ""),
      waitUntil: String(step.waitUntil || "load")
    };
    out.relative = { base: "", path: "", waitUntil: "load" };
    out.history = { action: "back" };
    if (!out.waitAfter || typeof out.waitAfter !== "object") {
      out.waitAfter = {
        kind: "none", time: 0, selector: "", state: "visible",
        waitUntil: "load", urlPattern: "", method: "any"
      };
    }
    delete out.url;
    delete out.waitUntil;
    return out;
  }

  async _runNavigateStep(step, scope, ev) {
    if (!this._isNavigateNestedStep(step)) {
      step = this._wrapFlatNavigate(step);
    }
    const mode = step.mode || "simple";
    switch (mode) {
      case "simple":   return this._runNavigateSimple(step, scope, ev);
      case "relative": return this._runNavigateRelative(step, scope, ev);
      case "history":  return this._runNavigateHistory(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `navigate: mode không hợp lệ "${mode}"`);
    }
  }

  async _runNavigateSimple(step, scope, ev) {
    const sub = step.simple || {};
    const url = ev(sub.url);
    const opt = {
      mode: "simple",
      waitUntil: sub.waitUntil || "load",
      waitAfter: step.waitAfter,
      _timeout: step._timeout,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.navigate(url, opt);
  }

  async _runNavigateRelative(step, scope, ev) {
    const sub = step.relative || {};
    const path = ev(sub.path);
    const base = sub.base ? ev(sub.base) : "";
    const opt = {
      mode: "relative",
      relative: {
        base,
        path,
        waitUntil: sub.waitUntil || "load"
      },
      waitAfter: step.waitAfter,
      _timeout: step._timeout,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.navigate("", opt);
  }

  async _runNavigateHistory(step, scope, ev) {
    const sub = step.history || {};
    const action = sub.action || "back";
    const opt = {
      mode: "history",
      history: { action },
      waitAfter: step.waitAfter,
      _timeout: step._timeout,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.navigate("", opt);
  }

  // ============================================================
  // ⭐ v3.16.0 — SELECT (4 mode)
  // ============================================================
  _isSelectNestedStep(step) {
    const v = step.value; const l = step.label;
    const oi = step.optionIndex; const m = step.multi;
    return (v && typeof v === "object" && !Array.isArray(v) && "value" in v)
        || (l && typeof l === "object" && !Array.isArray(l) && "label" in l)
        || (oi && typeof oi === "object" && !Array.isArray(oi) && "optionIndex" in oi)
        || (m && typeof m === "object" && !Array.isArray(m) && Array.isArray(m.values));
  }

  _wrapFlatSelect(step) {
    const out = { ...step, mode: "value" };
    const base = {
      selector: String(step.selector || ""),
      index: Number(step.index) || 1
    };
    out.value = { ...base, value: step.value != null ? step.value : "" };
    out.label = { ...base, label: "" };
    out.optionIndex = { ...base, optionIndex: 0 };
    out.multi = { ...base, values: [] };
    delete out.selector;
    delete out.index;
    // NOTE (v3.20.2 fix): giữ `out.value` — sub-object vừa convert
    // (flat scalar đã bị override). Xem blockDefs.migrate.js.
    return out;
  }

  async _runSelectStep(step, scope, ev) {
    if (!this._isSelectNestedStep(step)) {
      step = this._wrapFlatSelect(step);
    }
    const mode = step.mode || "value";
    switch (mode) {
      case "value":       return this._runSelectValue(step, scope, ev);
      case "label":       return this._runSelectLabel(step, scope, ev);
      case "optionIndex": return this._runSelectOptionIndex(step, scope, ev);
      case "multi":       return this._runSelectMulti(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `select: mode không hợp lệ "${mode}"`);
    }
  }

  async _runSelectValue(step, scope, ev) {
    const sub = step.value || {};
    const selector = ev(sub.selector);
    const value = ev(sub.value);
    const opt = {
      mode: "value",
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.select(selector, value, opt);
  }

  async _runSelectLabel(step, scope, ev) {
    const sub = step.label || {};
    const selector = ev(sub.selector);
    const label = ev(sub.label);
    const opt = {
      mode: "label",
      label,
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.select(selector, undefined, opt);
  }

  async _runSelectOptionIndex(step, scope, ev) {
    const sub = step.optionIndex || {};
    const selector = ev(sub.selector);
    const optionIndex = Number(sub.optionIndex) || 0;
    const opt = {
      mode: "optionIndex",
      optionIndex,
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.select(selector, undefined, opt);
  }

  async _runSelectMulti(step, scope, ev) {
    const sub = step.multi || {};
    const selector = ev(sub.selector);
    const values = Array.isArray(sub.values) ? sub.values.map(v => ev(v)) : [];
    const opt = {
      mode: "multi",
      values,
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.select(selector, undefined, opt);
  }

  // ============================================================
  // ⭐ v3.16.0 — CHECK (2 mode)
  // ============================================================
  _isCheckNestedStep(step) {
    const s = step.simple; const g = step.group;
    return (s && typeof s === "object" && !Array.isArray(s) && "action" in s)
        || (g && typeof g === "object" && !Array.isArray(g) && Array.isArray(g.checkboxes));
  }

  _wrapFlatCheck(step) {
    let action = "check";
    const boolVal = step.value;
    if (boolVal === false || boolVal === "false" || boolVal === 0 || boolVal === "0") {
      action = "uncheck";
    } else if (boolVal === "toggle") {
      action = "toggle";
    }

    const out = { ...step, mode: "simple" };
    out.simple = {
      selector: String(step.selector || ""),
      index: Number(step.index) || 1,
      action
    };
    out.group = { checkboxes: [] };
    delete out.selector;
    delete out.index;
    delete out.value;
    return out;
  }

  async _runCheckStep(step, scope, ev) {
    if (!this._isCheckNestedStep(step)) {
      step = this._wrapFlatCheck(step);
    }
    const mode = step.mode || "simple";
    switch (mode) {
      case "simple": return this._runCheckSimple(step, scope, ev);
      case "group":  return this._runCheckGroup(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `check: mode không hợp lệ "${mode}"`);
    }
  }

  async _runCheckSimple(step, scope, ev) {
    const sub = step.simple || {};
    const selector = ev(sub.selector);
    const opt = {
      mode: "simple",
      index: Number(sub.index) || 1,
      action: sub.action || "check",
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.check(selector, undefined, opt);
  }

  async _runCheckGroup(step, scope, ev) {
    const sub = step.group || {};
    const items = Array.isArray(sub.checkboxes) ? sub.checkboxes : [];
    if (items.length === 0) {
      throw new RpaError(ErrCode.USER, "check/group: checkboxes rỗng");
    }
    const checkboxes = items.map(it => ({
      selector: ev(it.selector),
      index: Number(it.index) || 1,
      action: it.action || "check"
    }));
    const opt = {
      mode: "group",
      checkboxes,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.check(null, undefined, opt);
  }

  // ============================================================
  // ⭐ v3.16.0 — HOVER (3 mode)
  // ============================================================
  _isHoverNestedStep(step) {
    const s = step.simple; const c = step.conditional;
    return (s && typeof s === "object" && !Array.isArray(s) && "selector" in s)
        || (c && typeof c === "object" && !Array.isArray(c) && "preCondition" in c);
  }

  _wrapFlatHover(step) {
    const base = {
      selector: String(step.selector || ""),
      index: Number(step.index) || 1
    };
    const out = { ...step, mode: "simple" };
    out.simple = { ...base };
    out.conditional = {
      ...base,
      preCondition: { state: "visible", textMatch: "" },
      waitAfter: {
        kind: "none", time: 0, selector: "", state: "visible",
        waitUntil: "load", urlPattern: "", method: "any"
      }
    };
    out.sequence = { items: [] };
    delete out.selector;
    delete out.index;
    return out;
  }

  async _runHoverStep(step, scope, ev) {
    if (!this._isHoverNestedStep(step)) {
      step = this._wrapFlatHover(step);
    }
    const mode = step.mode || "simple";
    switch (mode) {
      case "simple":      return this._runHoverSimple(step, scope, ev);
      case "conditional": return this._runHoverConditional(step, scope, ev);
      case "sequence":    return this._runHoverSequence(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `hover: mode không hợp lệ "${mode}"`);
    }
  }

  async _runHoverSimple(step, scope, ev) {
    const sub = step.simple || {};
    const selector = ev(sub.selector);
    const opt = {
      mode: "simple",
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.hover(selector, opt);
  }

  async _runHoverConditional(step, scope, ev) {
    const sub = step.conditional || {};
    const selector = ev(sub.selector);
    const opt = {
      mode: "conditional",
      index: Number(sub.index) || 1,
      preCondition: sub.preCondition || { state: "visible", textMatch: "" },
      waitAfter: sub.waitAfter || { kind: "none", time: 0, selector: "", state: "visible", waitUntil: "load", urlPattern: "", method: "any" },
      _timeout: step._timeout,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.hover(selector, opt);
  }

  async _runHoverSequence(step, scope, ev) {
    const sub = step.sequence || {};
    const items = Array.isArray(sub.items) ? sub.items : [];
    if (items.length === 0) {
      throw new RpaError(ErrCode.USER, "hover/sequence: items rỗng");
    }
    const opt = {
      mode: "sequence",
      items: items.map(it => ({
        selector: ev(it.selector),
        index: Number(it.index) || 1,
        delayBefore: Number(it.delayBefore) || 0,
        delayAfter: Number(it.delayAfter) || 0
      })),
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.hover(null, opt);
  }

  // ============================================================
  // ⭐ v3.16.0 — SCROLL (3 mode)
  // ============================================================
  _isScrollNestedStep(step) {
    const e = step.element; const p = step.page; const inf = step.infinite;
    return (e && typeof e === "object" && !Array.isArray(e) && "to" in e)
        || (p && typeof p === "object" && !Array.isArray(p) && "action" in p)
        || (inf && typeof inf === "object" && !Array.isArray(inf) && "maxScrolls" in inf);
  }

  _wrapFlatScroll(step) {
    const optLegacy = step.opt && typeof step.opt === "object" ? step.opt : {};
    const to = optLegacy.to || step.to || "center";
    const behavior = (optLegacy.smooth === true || step.smooth === true) ? "smooth" : "instant";

    const out = { ...step, mode: "element" };
    out.element = {
      selector: String(step.selector || ""),
      index: Number(step.index) || 1,
      to,
      behavior
    };
    out.page = { action: "bottom", amount: 500, axis: "y", behavior: "instant" };
    out.infinite = {
      containerSelector: "", maxScrolls: 50, waitTime: 500,
      stopCond: "", scrollAmount: 800
    };
    delete out.selector;
    delete out.index;
    delete out.to;
    delete out.smooth;
    delete out.opt;
    return out;
  }

  async _runScrollStep(step, scope, ev) {
    if (!this._isScrollNestedStep(step)) {
      step = this._wrapFlatScroll(step);
    }
    const mode = step.mode || "element";
    switch (mode) {
      case "element":  return this._runScrollElement(step, scope, ev);
      case "page":     return this._runScrollPage(step, scope, ev);
      case "infinite": return this._runScrollInfinite(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `scroll: mode không hợp lệ "${mode}"`);
    }
  }

  async _runScrollElement(step, scope, ev) {
    const sub = step.element || {};
    const selector = ev(sub.selector);
    const opt = {
      mode: "element",
      index: Number(sub.index) || 1,
      to: sub.to || "center",
      behavior: sub.behavior || "instant",
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.scroll(selector, opt);
  }

  async _runScrollPage(step, scope, ev) {
    const sub = step.page || {};
    const opt = {
      mode: "page",
      action: sub.action || "bottom",
      amount: Math.max(0, Number(sub.amount) || 0),
      axis: sub.axis || "y",
      behavior: sub.behavior || "instant",
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.scroll(null, opt);
  }

  async _runScrollInfinite(step, scope, ev) {
    const sub = step.infinite || {};
    const opt = {
      mode: "infinite",
      containerSelector: sub.containerSelector ? ev(sub.containerSelector) : "",
      maxScrolls: Math.max(1, Number(sub.maxScrolls) || 50),
      waitTime: Math.max(0, Number(sub.waitTime) || 500),
      scrollAmount: Math.max(1, Number(sub.scrollAmount) || 800),
      stopCond: String(sub.stopCond || ""),
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.scroll(null, opt);
  }

  // ============================================================
  // ⭐ v3.16.0 — UPLOAD (3 mode)
  // ============================================================
  _isUploadNestedStep(step) {
    const f = step.file; const m = step.multi; const b = step.base64;
    return (f && typeof f === "object" && !Array.isArray(f) && "path" in f)
        || (m && typeof m === "object" && !Array.isArray(m) && Array.isArray(m.paths))
        || (b && typeof b === "object" && !Array.isArray(b) && "base64" in b);
  }

  _wrapFlatUpload(step) {
    const base = {
      selector: String(step.selector || ""),
      index: Number(step.index) || 1
    };
    const out = { ...step, mode: "file" };
    out.file = { ...base, path: String(step.path || "") };
    out.multi = { ...base, paths: [] };
    out.base64 = { ...base, filename: "", mime: "application/octet-stream", base64: "" };
    delete out.selector;
    delete out.index;
    delete out.path;
    return out;
  }

  async _runUploadStep(step, scope, ev) {
    if (!this._isUploadNestedStep(step)) {
      step = this._wrapFlatUpload(step);
    }
    const mode = step.mode || "file";
    switch (mode) {
      case "file":   return this._runUploadFile(step, scope, ev);
      case "multi":  return this._runUploadMulti(step, scope, ev);
      case "base64": return this._runUploadBase64(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `upload: mode không hợp lệ "${mode}"`);
    }
  }

  async _runUploadFile(step, scope, ev) {
    const sub = step.file || {};
    const selector = ev(sub.selector);
    const path = ev(sub.path);
    const opt = {
      mode: "file",
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.upload(selector, path, opt);
  }

  async _runUploadMulti(step, scope, ev) {
    const sub = step.multi || {};
    const selector = ev(sub.selector);
    const paths = Array.isArray(sub.paths) ? sub.paths.map(p => ev(p)) : [];
    const opt = {
      mode: "multi",
      index: Number(sub.index) || 1,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.upload(selector, paths, opt);
  }

  async _runUploadBase64(step, scope, ev) {
    const sub = step.base64 || {};
    const selector = ev(sub.selector);
    const opt = {
      mode: "base64",
      index: Number(sub.index) || 1,
      filename: ev(sub.filename),
      mime: sub.mime ? ev(sub.mime) : "application/octet-stream",
      base64: ev(sub.base64),
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    return this.adapters.web.upload(selector, null, opt);
  }

  // ============================================================
  // ⭐ v3.16.0 — SCREENSHOT (5 mode)
  // ============================================================
  _isScreenshotNestedStep(step) {
    const v = step.viewport; const fp = step.fullpage;
    const e = step.element; const r = step.region;
    return (v && typeof v === "object" && !Array.isArray(v) && "as" in v)
        || (fp && typeof fp === "object" && !Array.isArray(fp) && "as" in fp)
        || (e && typeof e === "object" && !Array.isArray(e) && "selector" in e)
        || (r && typeof r === "object" && !Array.isArray(r) && "w" in r);
  }

  _wrapFlatScreenshot(step) {
    const asName = String(step.as || "screenshot");
    const format = String(step.format || "png");
    const quality = Number(step.quality) || 80;
    const fullPage = step.fullPage === true || step.fullpage === true;
    const selector = String(step.selector || "");

    let mode = "viewport";
    if (fullPage) mode = "fullpage";
    else if (selector) mode = "element";

    const out = { ...step, mode };
    out.viewport = { as: asName, format, quality };
    out.fullpage = { as: asName, format, quality };
    out.element = {
      selector,
      index: Number(step.index) || 1,
      as: asName, format, quality
    };
    out.region = {
      x: 0, y: 0, w: 400, h: 300,
      as: asName, format, quality
    };
    out.sequence = { items: [] };
    delete out.as;
    delete out.fullPage;
    // NOTE (v3.20.2 fix): giữ `out.fullpage` (sub-object vừa build).
    delete out.selector;
    delete out.index;
    delete out.format;
    delete out.quality;
    return out;
  }

  async _runScreenshotStep(step, scope, ev) {
    if (!this._isScreenshotNestedStep(step)) {
      step = this._wrapFlatScreenshot(step);
    }
    const mode = step.mode || "viewport";
    switch (mode) {
      case "viewport": return this._runScreenshotViewport(step, scope, ev);
      case "fullpage": return this._runScreenshotFullpage(step, scope, ev);
      case "element":  return this._runScreenshotElement(step, scope, ev);
      case "region":   return this._runScreenshotRegion(step, scope, ev);
      case "sequence": return this._runScreenshotSequence(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `screenshot: mode không hợp lệ "${mode}"`);
    }
  }

  async _runScreenshotViewport(step, scope, ev) {
    const sub = step.viewport || {};
    const as = String(sub.as || "screenshot");
    const opt = {
      mode: "viewport",
      format: sub.format || "png",
      quality: Number(sub.quality) || 80,
      trusted: step.trusted === true || step.opt?.trusted === true
    };
    const dataUrl = await this.adapters.web.screenshot(opt);
    scope.setClimbing(as, dataUrl);
    return dataUrl;
  }

  async _runScreenshotFullpage(step, scope, ev) {
    const sub = step.fullpage || {};
    const as = String(sub.as || "screenshot");
    const opt = {
      mode: "fullpage",
      format: sub.format || "png",
      quality: Number(sub.quality) || 80,
      trusted: true
    };
    const dataUrl = await this.adapters.web.screenshot(opt);
    scope.setClimbing(as, dataUrl);
    return dataUrl;
  }

  async _runScreenshotElement(step, scope, ev) {
    const sub = step.element || {};
    const as = String(sub.as || "screenshot");
    const selector = ev(sub.selector);
    const opt = {
      mode: "element",
      selector,
      index: Number(sub.index) || 1,
      format: sub.format || "png",
      quality: Number(sub.quality) || 80,
      trusted: true
    };
    const dataUrl = await this.adapters.web.screenshot(opt);
    scope.setClimbing(as, dataUrl);
    return dataUrl;
  }

  async _runScreenshotRegion(step, scope, ev) {
    const sub = step.region || {};
    const as = String(sub.as || "screenshot");
    const opt = {
      mode: "region",
      x: Number(sub.x) || 0,
      y: Number(sub.y) || 0,
      w: Math.max(1, Number(sub.w) || 400),
      h: Math.max(1, Number(sub.h) || 300),
      format: sub.format || "png",
      quality: Number(sub.quality) || 80,
      trusted: true
    };
    const dataUrl = await this.adapters.web.screenshot(opt);
    scope.setClimbing(as, dataUrl);
    return dataUrl;
  }

  async _runScreenshotSequence(step, scope, ev) {
    const sub = step.sequence || {};
    const items = Array.isArray(sub.items) ? sub.items : [];
    if (items.length === 0) {
      throw new RpaError(ErrCode.USER, "screenshot/sequence: items rỗng");
    }
    const opt = {
      mode: "sequence",
      items: items.map(it => ({
        selector: ev(it.selector),
        index: Number(it.index) || 1,
        as: String(it.as || "shot"),
        format: it.format || "png",
        quality: Number(it.quality) || 80
      })),
      trusted: true
    };
    const results = await this.adapters.web.screenshot(opt);
    const map = {};
    for (const r of (Array.isArray(results) ? results : [])) {
      if (r && r.as) {
        const val = r.dataUrl || null;
        scope.setClimbing(r.as, val);
        map[r.as] = val;
      }
    }
    return map;
  }
}
