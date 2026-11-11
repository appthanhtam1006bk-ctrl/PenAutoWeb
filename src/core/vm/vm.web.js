// ============================================================
// PenAutoWeb — VM web-action cluster (navigate/select/check/hover/
//   scroll/upload/screenshot). ⭐ v3.40.0 — tách khỏi vm.js (god-file).
//   Class `VMWeb` được `VM extends VMWeb`; methods dùng `this` như cũ.
//   Nhóm này KHÔNG dùng helper module-level → tách an toàn.
// ============================================================

import { RpaError, ErrCode } from "../exception/errors.js";
import {
  sleep, normalizeModifiers,
  ensureClickSimpleShape, ensureClickConditionalShape, ensureClickSequenceShape,
  ensureInputTextShape, ensureInputSequenceShape, ensureInputMixedShape,
  ensureWrapped, VALID_LOG_LEVELS, VALID_DIALOG_MODES,
  DIALOG_MODE_DEFAULTS, DIALOG_BUTTON_KINDS_VALID, DIALOG_NOTIFY_KINDS_VALID
} from "./vm.helpers.js";
import { evaluate } from "../expression/evaluator.js";
import { applyTransforms } from "./transforms.js";
import { stripTypeScript } from "../script/tsStrip.js";
import { LIMITS } from "../../shared/constants.js";

export class VMWeb {
  /** @type {any} */
  adapters;
  /** @type {any} */
  logger;
  /** @type {boolean} */
  aborted;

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
  // ============================================================
  // CLICK MASTER (v3.14.1)
  // ============================================================
  async _runClickStep(step, scope, ev) {
    if (!this._isClickNestedStep(step)) {
      step = this._wrapFlatClick(step);
    }
    const mode = step.mode || "simple";
    switch (mode) {
      case "simple":      return this._runClickSimple(step, scope, ev);
      case "conditional": return this._runClickConditional(step, scope, ev);
      case "sequence":    return this._runClickSequence(step, scope, ev);
      default:
        this.logger.warn(`[click] mode không hợp lệ "${mode}" — fallback simple`);
        return this._runClickSimple(step, scope, ev);
    }
  }

  _isClickNestedStep(step) {
    const s = step.simple, c = step.conditional, q = step.sequence;
    return (s && typeof s === "object" && !Array.isArray(s))
        || (c && typeof c === "object" && !Array.isArray(c))
        || (q && typeof q === "object" && !Array.isArray(q));
  }

  _wrapFlatClick(step) {
    const mode = step.mode || "simple";
    const flat = {
      selector: step.selector || "",
      index: Number(step.index) || 1,
      button: step.button || "left",
      clickCount: Number(step.clickCount) || 1,
      modifiers: Array.isArray(step.modifiers) ? step.modifiers : normalizeModifiers(step.modifiers),
      fallback: Array.isArray(step.fallback) ? step.fallback : [],
      scrollIntoView: step.scrollIntoView !== false,
      trusted: step.opt?.trusted === true || step.trusted === true
    };
    if (typeof flat.modifiers === "string") {
      flat.modifiers = flat.modifiers ? flat.modifiers.split("+").map(s => s.trim()).filter(Boolean) : [];
    }

    const out = { ...step, mode };

    if (mode === "simple") {
      out.simple = flat;
    } else if (mode === "conditional") {
      out.conditional = {
        ...flat,
        preCondition: step.preCondition && typeof step.preCondition === "object"
          ? step.preCondition : { state: "visible", textMatch: "" },
        waitAfter: step.waitAfter && typeof step.waitAfter === "object"
          ? step.waitAfter
          : { kind: "none", time: 0, selector: "", state: "visible", waitUntil: "load", urlPattern: "", method: "any" }
      };
    } else if (mode === "sequence") {
      if (Array.isArray(step.sequence)) {
        out.sequence = { selector: "", index: 1, items: step.sequence };
      } else if (step.sequence && typeof step.sequence === "object") {
        out.sequence = step.sequence;
      } else {
        out.sequence = { selector: "", index: 1, items: [] };
      }
    }
    return out;
  }

  async _runClickSimple(step, scope, ev) {
    const sub = ensureClickSimpleShape(step.simple);
    const selector = sub.selector != null ? ev(sub.selector) : "";
    if (!selector) throw new RpaError(ErrCode.USER, "click/mode=simple: thiếu selector");
    const opt = this._buildClickOpt(sub, step);
    return this.adapters.web.click(selector, opt);
  }

  async _runClickConditional(step, scope, ev) {
    const sub = ensureClickConditionalShape(step.conditional);
    const selector = sub.selector != null ? ev(sub.selector) : "";
    if (!selector) throw new RpaError(ErrCode.USER, "click/mode=conditional: thiếu selector");
    const index = Number(sub.index) || 1;

    await this._checkClickPreCondition(selector, index, sub.preCondition);

    const opt = this._buildClickOpt(sub, step);
    const clickResult = await this.adapters.web.click(selector, opt);

    const wait = sub.waitAfter;
    if (wait && wait.kind && wait.kind !== "none") {
      await this._runWaitAfterClick(wait, scope, ev, step);
    }
    return clickResult;
  }

  async _runClickSequence(step, scope, ev) {
    const seq = ensureClickSequenceShape(step.sequence);
    const items = seq.items;
    if (items.length === 0) {
      throw new RpaError(ErrCode.USER, "click/mode=sequence: sequence rỗng");
    }

    const fallbackSelector = seq.selector ? ev(seq.selector) : "";
    const fallbackIndex = Number(seq.index) || 1;
    const results = [];

    for (let i = 0; i < items.length; i++) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");

      const item = items[i];
      if (!item || typeof item !== "object") continue;

      const delayBefore = Math.max(0, Number(item.delayBefore) || 0);
      if (delayBefore > 0) await sleep(delayBefore);

      const selector = item.selector ? ev(item.selector) : fallbackSelector;
      if (!selector) {
        this.logger.warn(`[click/sequence] item #${i} không có selector — bỏ qua`);
        continue;
      }

      const subForOpt = {
        index: Number(item.index) || fallbackIndex,
        button: item.button || "left",
        clickCount: Number(item.clickCount) || 1,
        modifiers: Array.isArray(item.modifiers) ? item.modifiers : [],
        fallback: [],
        scrollIntoView: step.scrollIntoView !== false,
        trusted: step.trusted === true || step.opt?.trusted === true
      };
      const opt = this._buildClickOpt(subForOpt, step);

      try {
        const r = await this.adapters.web.click(selector, opt);
        results.push(r);
      } catch (e) {
        this.logger.warn(`[click/sequence] item #${i} lỗi: ${e.message}`);
        throw e;
      }

      const delayAfter = Math.max(0, Number(item.delayAfter) || 0);
      if (delayAfter > 0) await sleep(delayAfter);
    }
    return results;
  }

  _buildClickOpt(sub, step) {
    const trusted = sub.trusted === true || step.trusted === true || step.opt?.trusted === true;
    const opt = {
      index: Number(sub.index) || 1,
      button: sub.button || "left",
      clickCount: Math.max(1, Number(sub.clickCount) || 1),
      modifiers: normalizeModifiers(sub.modifiers),
      fallback: Array.isArray(sub.fallback) ? sub.fallback : [],
      scrollIntoView: sub.scrollIntoView !== false
    };
    if (trusted) opt.trusted = true;
    return opt;
  }

  async _checkClickPreCondition(selector, index, pre) {
    if (!pre || typeof pre !== "object") return;

    const state = pre.state;
    const textMatch = pre.textMatch;

    if (state === "enabled" || state === "disabled") {
      let disabledAttr = null;
      try {
        disabledAttr = await this.adapters.web.extract(selector, {
          mode: "attr", attr: "disabled", index, defaultValue: null
        });
      } catch (e) {
        this.logger.warn(`[click/conditional] pre-check attr disabled lỗi: ${e.message}`);
      }
      const isDisabled = disabledAttr !== null && disabledAttr !== undefined;
      if (state === "enabled" && isDisabled) {
        throw new RpaError(ErrCode.SELECTOR,
          `click/mode=conditional: element bị disabled (selector=${selector})`);
      }
      if (state === "disabled" && !isDisabled) {
        throw new RpaError(ErrCode.SELECTOR,
          `click/mode=conditional: element không bị disabled (selector=${selector})`);
      }
    } else if (state === "visible" || state === "attached") {
      try {
        await this.adapters.web.waitFor(selector, { index, state, timeout: 5000 });
      } catch (e) {
        throw new RpaError(ErrCode.SELECTOR,
          `click/mode=conditional: pre-check state="${state}" fail — ${e.message}`);
      }
    }

    if (textMatch && typeof textMatch === "string") {
      let text = "";
      try {
        text = await this.adapters.web.extract(selector, {
          mode: "text", index, trim: true, defaultValue: ""
        });
      } catch (e) {
        this.logger.warn(`[click/conditional] extract text lỗi: ${e.message}`);
      }
      let re;
      try { re = new RegExp(textMatch); }
      catch (e) {
        throw new RpaError(ErrCode.USER,
          `click/mode=conditional: regex textMatch không hợp lệ "${textMatch}" — ${e.message}`);
      }
      if (!re.test(String(text))) {
        throw new RpaError(ErrCode.SELECTOR,
          `click/mode=conditional: text "${text}" không khớp regex "${textMatch}"`);
      }
    }
  }

  async _runWaitAfterClick(wait, scope, ev, clickStep) {
    const kind = wait.kind;
    const stepTimeout = Number(clickStep && clickStep._timeout) || 0;

    switch (kind) {
      case "time": {
        const ms = Math.max(0, Number(wait.time) || 0);
        if (ms > 0) await sleep(ms);
        return;
      }
      case "element": {
        const sel = wait.selector != null ? ev(wait.selector) : "";
        if (!sel) {
          this.logger.warn("[click/conditional] waitAfter kind=element nhưng thiếu selector");
          return;
        }
        const timeout = stepTimeout > 0 ? stepTimeout : 10000;
        try {
          await this.adapters.web.waitFor(sel, { state: wait.state || "visible", timeout });
        } catch (e) {
          throw new RpaError(ErrCode.TIMEOUT,
            `click/conditional/waitAfter=element timeout: ${sel} — ${e.message}`);
        }
        return;
      }
      case "nav": {
        const timeout = stepTimeout > 0 ? stepTimeout : 30000;
        try {
          await this.adapters.web.waitNav({ waitUntil: wait.waitUntil || "load", timeout });
        } catch (e) {
          throw new RpaError(ErrCode.TIMEOUT,
            `click/conditional/waitAfter=nav timeout — ${e.message}`);
        }
        return;
      }
      case "net": {
        const pattern = wait.urlPattern != null ? ev(wait.urlPattern) : "";
        if (!pattern) {
          this.logger.warn("[click/conditional] waitAfter kind=net nhưng thiếu urlPattern");
          return;
        }
        const timeout = stepTimeout > 0 ? stepTimeout : 30000;
        try {
          await this.adapters.web.waitNet(pattern, { method: wait.method || "any", timeout });
        } catch (e) {
          throw new RpaError(ErrCode.TIMEOUT,
            `click/conditional/waitAfter=net timeout (pattern=${pattern}) — ${e.message}`);
        }
        return;
      }
    }
  }

  // ============================================================
  // INPUT MASTER (v3.14.1)
  // ============================================================
  async _runInputStep(step, scope, ev) {
    if (!this._isInputNestedStep(step)) {
      step = this._wrapFlatInput(step);
    }
    const mode = step.mode || "text";
    switch (mode) {
      case "text":     return this._runInputText(step, scope, ev);
      case "sequence": return this._runInputSequence(step, scope, ev);
      case "mixed":    return this._runInputMixed(step, scope, ev);
      default:
        this.logger.warn(`[input] mode không hợp lệ "${mode}" — fallback text`);
        return this._runInputText(step, scope, ev);
    }
  }

  _isInputNestedStep(step) {
    const t = step.text, m = step.mixed;
    return (t && typeof t === "object" && !Array.isArray(t))
        || (m && typeof m === "object" && !Array.isArray(m));
  }

  _wrapFlatInput(step) {
    const mode = step.mode || "text";
    const out = { ...step, mode };
    out.text = {
      selector: step.selector || "", index: Number(step.index) || 1,
      value: step.value != null ? step.value : "",
      clear: step.opt?.clear !== false
    };
    out.sequence = {
      selector: step.selector || "", index: Number(step.index) || 1,
      sequence: Array.isArray(step.sequence) ? step.sequence : []
    };
    out.mixed = {
      selector: step.selector || "", index: Number(step.index) || 1,
      text: typeof step.text === "string" ? step.text : "",
      parseMacros: step.parseMacros !== false
    };
    if (out.typeDelay === undefined) out.typeDelay = Number(step.typeDelay) || 0;
    if (out.humanLike === undefined) out.humanLike = step.humanLike === true;
    if (out.pressEnter === undefined) out.pressEnter = step.pressEnter === true;
    if (out.blurAfter === undefined) out.blurAfter = step.blurAfter === true;
    if (out.trusted === undefined) out.trusted = step.opt?.trusted === true || step.trusted === true;
    return out;
  }

  async _runInputText(step, scope, ev) {
    const sub = ensureInputTextShape(step.text);
    const selector = sub.selector != null ? ev(sub.selector) : "";
    const value = sub.value != null ? ev(sub.value) : "";
    const opt = this._buildInputOpt(step, {
      index: Number(sub.index) || 1,
      clear: sub.clear !== false
    });
    return this.adapters.web.input(selector, value, opt);
  }

  async _runInputSequence(step, scope, ev) {
    const sub = ensureInputSequenceShape(step.sequence);
    const selector = sub.selector != null ? ev(sub.selector) : "";
    const sequence = sub.sequence;
    const opt = this._buildInputOpt(step, {
      index: Number(sub.index) || 1,
      sequence
    });
    return this.adapters.web.input(selector, "", opt);
  }

  async _runInputMixed(step, scope, ev) {
    const sub = ensureInputMixedShape(step.mixed);
    const selector = sub.selector != null ? ev(sub.selector) : "";
    const text = sub.text != null ? ev(sub.text) : "";
    const opt = this._buildInputOpt(step, {
      index: Number(sub.index) || 1,
      text,
      parseMacros: sub.parseMacros !== false
    });
    return this.adapters.web.input(selector, "", opt);
  }

  _buildInputOpt(step, extras) {
    const mode = step.mode || "text";
    const opt = {
      mode,
      index: extras.index || 1,
      typeDelay: Number(step.typeDelay) || 0,
      humanLike: step.humanLike === true,
      pressEnter: step.pressEnter === true,
      blurAfter: step.blurAfter === true
    };
    if (step.trusted === true || step.opt?.trusted === true) opt.trusted = true;

    if (mode === "text") opt.opt = { clear: extras.clear !== false };
    else if (mode === "sequence") opt.sequence = Array.isArray(extras.sequence) ? extras.sequence : [];
    else if (mode === "mixed") {
      opt.text = extras.text != null ? extras.text : "";
      opt.parseMacros = extras.parseMacros !== false;
    }
    return opt;
  }

  // ============================================================
  // WAIT MASTER (v3.13)
  // ============================================================
  async _runWaitStep(step, scope, ev) {
    const mode = step.mode;
    if (!mode) throw new RpaError(ErrCode.USER, "wait: thiếu field 'mode'");
    switch (mode) {
      case "element": return this._runWaitElement(step, scope, ev);
      case "nav":     return this._runWaitNav(step, scope, ev);
      case "net":     return this._runWaitNet(step, scope, ev);
      case "any":     return this._runWaitAny(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER,
          `wait: mode không hợp lệ "${mode}" (chỉ dùng: element, nav, net, any)`);
    }
  }

  async _runWaitElement(step, scope, ev) {
    const selector = step.selector != null ? ev(step.selector) : "";
    if (!selector) throw new RpaError(ErrCode.USER, "wait/mode=element: thiếu 'selector'");
    const opt = {
      ...step,
      index: Number(step.index) || 1,
      state: step.state || "visible",
      timeout: Number(step.timeout) > 0 ? Number(step.timeout) : 10000
    };
    return this.adapters.web.waitFor(selector, opt);
  }

  async _runWaitNav(step, scope, ev) {
    const opt = {
      ...step,
      waitUntil: step.waitUntil || "load",
      timeout: Number(step.timeout) > 0 ? Number(step.timeout) : 30000
    };
    return this.adapters.web.waitNav(opt);
  }

  async _runWaitNet(step, scope, ev) {
    const urlPattern = step.urlPattern != null ? ev(step.urlPattern) : "";
    if (!urlPattern) throw new RpaError(ErrCode.USER, "wait/mode=net: thiếu 'urlPattern'");
    const opt = {
      ...step,
      method: step.method || "any",
      statusCode: step.statusCode || "",
      timeout: Number(step.timeout) > 0 ? Number(step.timeout) : 30000
    };
    return this.adapters.web.waitNet(urlPattern, opt);
  }

  async _runWaitAny(step, scope, ev) {
    const selectorsRaw = Array.isArray(step.selectors) ? step.selectors : [];
    if (selectorsRaw.length === 0) {
      throw new RpaError(ErrCode.USER, "wait/mode=any: cần ít nhất 1 selector");
    }
    const selectors = selectorsRaw.map((s) => {
      if (typeof s === "string") {
        const sel = ev(s);
        return { selector: sel, label: sel, priority: 0 };
      }
      if (s && typeof s === "object") {
        const sel = s.selector != null ? ev(s.selector) : "";
        const label = s.label != null ? ev(s.label) : sel;
        return {
          selector: sel,
          label: label,
          priority: Number(s.priority) || 0
        };
      }
      return { selector: "", label: "", priority: 0 };
    }).filter(s => s.selector && String(s.selector).trim() !== "");

    if (selectors.length === 0) {
      throw new RpaError(ErrCode.USER, "wait/mode=any: không có selector hợp lệ sau evaluate");
    }

    const args = {
      selectors,
      timeout: Number(step.timeout) >= 0 ? Number(step.timeout) : 5000,
      interval: Number(step.interval) >= 50 ? Number(step.interval) : 150,
      requireVisible: step.requireVisible !== false,
      strategy: step.strategy === "priority" ? "priority" : "first"
    };

    let result;
    try {
      result = await this.adapters.web.waitAny(args, step);
    } catch (e) {
      this.logger.warn(`[wait/any] adapter error: ${e.message}`);
      result = { selector: null, label: null };
    }

    let matchedSelector = null;
    let matchedLabel = null;

    if (result && typeof result === "object") {
      matchedSelector = (result.selector !== undefined) ? result.selector : null;
      matchedLabel = (result.label !== undefined) ? result.label : null;
    } else if (typeof result === "string") {
      matchedSelector = result;
      const found = selectors.find(s => s.selector === result);
      matchedLabel = found ? found.label : result;
    }

    if (matchedSelector == null && step.defaultValue !== undefined && step.defaultValue !== null) {
      matchedSelector = step.defaultValue;
    }

    if (step.as) scope.setClimbing(step.as, matchedSelector);
    if (step.asLabel) scope.setClimbing(step.asLabel, matchedLabel);

    this.logger.debug(
      `[wait/any] ${selectors.length} selector · ${args.timeout}ms · ` +
      `matched=${matchedSelector ? JSON.stringify(matchedSelector) : "null"}`
    );
    return matchedSelector;
  }


  // ============================================================
  // EXTRACT STEP
  // ============================================================
  async _runExtractStep(step, scope, ev) {
    if (Array.isArray(step.extractBindings) && step.extractBindings.length > 0) {
      return this._runExtractBindings(step, scope, ev);
    }
    return this._runExtractLegacy(step, scope, ev);
  }

  async _runExtractBindings(step, scope, ev) {
    const bindings = step.extractBindings || [];
    const results = {};
    const errors = [];
    const startTime = Date.now();

    for (let i = 0; i < bindings.length; i++) {
      const bind = bindings[i];
      if (!bind || bind.enabled === false) continue;

      const bindName = bind.name || bind.as || `binding[${i}]`;
      if (!bind.as) {
        this.logger.warn(`[extract] binding "${bindName}" thiếu "as" — bỏ qua`);
        errors.push({ name: bindName, error: "Thiếu biến nhận" });
        continue;
      }

      try {
        const selector = bind.selector ? ev(bind.selector) : "";
        const args = {
          mode: bind.mode || "text",
          index: bind.index,
          indexMode: bind.indexMode,
          attr: bind.attr,
          htmlType: bind.htmlType,
          cssProp: bind.cssProp,
          listObjectMode: bind.listObjectMode,
          listFields: bind.listFields,
          tableOptions: bind.tableOptions,
          formOptions: bind.formOptions,
          metaFields: bind.metaFields,
          multi: bind.mode === "list",
          trim: bind.trim !== false,
          regex: bind.regex,
          defaultValue: bind.defaultValue
        };

        let value = await this.adapters.web.extract(selector, args);
        const transforms = Array.isArray(bind.transforms) ? bind.transforms : [];
        if (transforms.length > 0) {
          value = applyTransforms(value, transforms, { logger: this.logger });
        }
        if (value == null) {
          if (bind.defaultValue !== undefined && bind.defaultValue !== null) {
            value = bind.defaultValue;
          }
        }
        if (bind.required === true) {
          const empty = value == null
            || value === ""
            || (Array.isArray(value) && value.length === 0);
          if (empty) {
            throw new RpaError(ErrCode.DATA,
              `Binding "${bindName}" required nhưng null/rỗng`);
          }
        }
        scope.setClimbing(bind.as, value);
        results[bind.as] = value;
        this.logger.debug(
          `[extract] "${bindName}" (mode=${args.mode}) → {{ ${bind.as} }} = ${this._previewValue(value)}`
        );
      } catch (e) {
        errors.push({ name: bindName, error: e.message });
        if (bind.required === true) {
          this.logger.error(`[extract] binding "${bindName}" required lỗi: ${e.message}`);
          throw e;
        }
        this.logger.warn(`[extract] binding "${bindName}" lỗi: ${e.message}`);
        const fallback = bind.defaultValue !== undefined ? bind.defaultValue : null;
        scope.setClimbing(bind.as, fallback);
        results[bind.as] = fallback;
      }
    }

    const elapsed = Date.now() - startTime;
    const enabled = bindings.filter(b => b && b.enabled !== false).length;
    this.logger.info(`[extract] ${enabled} binding · ${errors.length} lỗi · ${elapsed}ms`);
    return results;
  }

  async _runExtractLegacy(step, scope, ev) {
    const selector = step.selector ? ev(step.selector) : "";
    const value = await this.adapters.web.extract(selector, step);
    if (step.as) scope.setClimbing(step.as, value);
    return value;
  }

  _previewValue(v) {
    if (v == null) return "null";
    if (typeof v === "string") {
      return v.length > 80 ? `"${v.slice(0, 80)}…"` : `"${v}"`;
    }
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    if (Array.isArray(v)) return `[${v.length} phần tử]`;
    if (typeof v === "object") {
      const keys = Object.keys(v);
      return `{${keys.length} keys: ${keys.slice(0, 5).join(", ")}${keys.length > 5 ? "…" : ""}}`;
    }
    return String(v);
  }

  // ============================================================
  // ⭐ v3.16.0 — SLEEP (3 mode)
  // ============================================================
  _isSleepNestedStep(step) {
    const f = step.fixed; const r = step.random; const u = step.until;
    return (f && typeof f === "object" && !Array.isArray(f) && "ms" in f)
        || (r && typeof r === "object" && !Array.isArray(r) && "min" in r)
        || (u && typeof u === "object" && !Array.isArray(u) && "cond" in u);
  }

  _wrapFlatSleep(step) {
    const out = { ...step, mode: "fixed" };
    out.fixed = { ms: Number(step.ms) || 1000 };
    out.random = { min: 500, max: 2000 };
    out.until = { cond: "{{ true }}", maxMs: 30000, interval: 500 };
    delete out.ms;
    return out;
  }

  async _runSleepStep(step, scope, ev) {
    if (!this._isSleepNestedStep(step)) {
      step = this._wrapFlatSleep(step);
    }
    const mode = step.mode || "fixed";
    switch (mode) {
      case "fixed":  return this._runSleepFixed(step, scope, ev);
      case "random": return this._runSleepRandom(step, scope, ev);
      case "until":  return this._runSleepUntil(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `sleep: mode không hợp lệ "${mode}"`);
    }
  }

  async _runSleepFixed(step, scope, ev) {
    const sub = step.fixed || {};
    const ms = Math.max(0, Number(ev(sub.ms)) || 0);
    if (ms > 0) await sleep(ms);
    return ms;
  }

  async _runSleepRandom(step, scope, ev) {
    const sub = step.random || {};
    const min = Math.max(0, Number(ev(sub.min)) || 0);
    const max = Math.max(min, Number(ev(sub.max)) || 0);
    const span = max - min;
    const ms = span > 0
      ? Math.floor(min + Math.random() * (span + 1))
      : min;
    if (ms > 0) await sleep(ms);
    return ms;
  }

  async _runSleepUntil(step, scope, ev) {
    const sub = step.until || {};
    const cond = sub.cond || "{{ true }}";
    const maxMs = Math.max(1, Number(ev(sub.maxMs)) || 30000);
    const interval = Math.max(10, Number(ev(sub.interval)) || 500);
    const start = Date.now();
    const condExpr = ensureWrapped(cond);

    while (true) {
      if (this.aborted) throw new RpaError(ErrCode.ABORTED, "Đã abort");

      let ok = false;
      try { ok = !!evaluate(condExpr, /** @type {any} */ (this).ctx(scope)); }
      catch (e) { this.logger.warn(`[sleep/until] cond lỗi: ${e.message}`); }

      if (ok) return { stopped: "cond", elapsed: Date.now() - start };

      const elapsed = Date.now() - start;
      if (elapsed >= maxMs) {
        throw new RpaError(ErrCode.TIMEOUT, `sleep/until timeout sau ${maxMs}ms`);
      }
      await sleep(Math.min(interval, maxMs - elapsed));
    }
  }

  // ============================================================
  // ⭐ v3.16.0 — LOG (3 mode)
  // ============================================================
  _isLogNestedStep(step) {
    const m = step.message; const s = step.structured; const t = step.table;
    return (m && typeof m === "object" && !Array.isArray(m) && "message" in m)
        || (s && typeof s === "object" && !Array.isArray(s) && "data" in s)
        || (t && typeof t === "object" && !Array.isArray(t) && Array.isArray(t.data));
  }

  _wrapFlatLog(step) {
    const out = { ...step, mode: "message" };
    out.message = {
      level: String(step.level || "info"),
      message: String(step.message || "")
    };
    out.structured = { level: "info", label: "", data: {} };
    out.table = { level: "info", label: "", data: [] };
    delete out.level;
    // NOTE (v3.20.2 fix): giữ `out.message` (sub-object vừa convert).
    return out;
  }

  async _runLogStep(step, scope, ev) {
    if (!this._isLogNestedStep(step)) {
      step = this._wrapFlatLog(step);
    }
    const mode = step.mode || "message";
    switch (mode) {
      case "message":    return this._runLogMessage(step, scope, ev);
      case "structured": return this._runLogStructured(step, scope, ev);
      case "table":      return this._runLogTable(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER, `log: mode không hợp lệ "${mode}"`);
    }
  }

  async _runLogMessage(step, scope, ev) {
    const sub = step.message || {};
    const level = String(sub.level || "info");
    const lvl = VALID_LOG_LEVELS.has(level) ? level : "info";
    const msg = ev(sub.message ?? "");
    const text = (msg == null) ? "" : String(msg);
    this.logger[lvl](text);
    return text;
  }

  async _runLogStructured(step, scope, ev) {
    const sub = step.structured || {};
    const level = String(sub.level || "info");
    const lvl = VALID_LOG_LEVELS.has(level) ? level : "info";
    const label = sub.label != null ? String(ev(sub.label)) : "";
    const data = sub.data != null ? ev(sub.data) : {};

    if (typeof this.logger.logStructured === "function") {
      this.logger.logStructured(lvl, label, data);
    } else {
      const jsonStr = (() => {
        try { return JSON.stringify(data, null, 2); } catch { return String(data); }
      })();
      const text = label ? `[${label}]\n${jsonStr}` : jsonStr;
      this.logger[lvl](text);
    }
    return data;
  }

  async _runLogTable(step, scope, ev) {
    const sub = step.table || {};
    const level = String(sub.level || "info");
    const lvl = VALID_LOG_LEVELS.has(level) ? level : "info";
    const label = sub.label != null ? String(ev(sub.label)) : "";
    const data = sub.data != null ? ev(sub.data) : [];

    if (typeof this.logger.logTable === "function") {
      this.logger.logTable(lvl, label, data);
    } else {
      const arr = Array.isArray(data) ? data : [];
      const text = label
        ? `[${label}] ${arr.length} row(s): ${JSON.stringify(arr).slice(0, 200)}`
        : `${arr.length} row(s): ${JSON.stringify(arr).slice(0, 200)}`;
      this.logger[lvl](text);
    }
    return data;
  }

  // ============================================================
  // ⭐ v3.17.0 — DIALOG MASTER (5 mode)
  // ============================================================
  _isDialogNestedStep(step) {
    const MODES = ["notify", "alert", "confirm", "prompt", "custom"];
    for (const m of MODES) {
      const sub = step[m];
      if (sub && typeof sub === "object" && !Array.isArray(sub)) return true;
    }
    return false;
  }

  _wrapFlatDialog(step) {
    const validModes = Array.from(VALID_DIALOG_MODES);
    const mode = validModes.includes(step.mode) ? step.mode : "alert";
    const out = { ...step, mode };

    out.surface = step.surface || "page";
    out.timeout = Number.isFinite(Number(step.timeout)) ? Number(step.timeout) : 60000;
    out.as = step.as || "dialogResult";
    out.asAction = step.asAction || "dialogAction";
    out.defaultValue = step.defaultValue !== undefined ? step.defaultValue : null;

    const common = {
      title: String(step.title || ""),
      message: String(step.message || ""),
      icon: String(step.icon || "")
    };

    out.notify = {
      ...DIALOG_MODE_DEFAULTS.notify,
      ...common,
      kind: DIALOG_NOTIFY_KINDS_VALID.has(step.kind) ? step.kind : "info",
      duration: Number.isFinite(Number(step.duration)) ? Number(step.duration) : 5000,
      actions: Array.isArray(step.actions) ? step.actions : []
    };

    out.alert = {
      ...DIALOG_MODE_DEFAULTS.alert,
      ...common,
      okLabel: String(step.okLabel || "OK")
    };

    out.confirm = {
      ...DIALOG_MODE_DEFAULTS.confirm,
      ...common,
      okLabel: String(step.okLabel || "Đồng ý"),
      cancelLabel: String(step.cancelLabel || "Hủy"),
      okKind: step.okKind === "danger" ? "danger" : "ok",
      cancelKind: "cancel"
    };

    out.prompt = {
      ...DIALOG_MODE_DEFAULTS.prompt,
      ...common,
      placeholder: String(step.placeholder || ""),
      initialValue: String(step.initialValue || ""),
      password: step.password === true,
      okLabel: String(step.okLabel || "Đồng ý"),
      cancelLabel: String(step.cancelLabel || "Hủy")
    };

    out.custom = JSON.parse(JSON.stringify(DIALOG_MODE_DEFAULTS.custom));
    out.custom.title = common.title;
    out.custom.message = common.message;
    out.custom.icon = common.icon;

    delete out.title;
    delete out.message;
    delete out.icon;
    delete out.kind;
    delete out.duration;
    delete out.actions;
    delete out.okLabel;
    delete out.cancelLabel;
    delete out.okKind;
    delete out.placeholder;
    delete out.initialValue;
    delete out.password;

    return out;
  }

  _evalDialogDeep(obj, ev) {
    if (obj == null) return obj;
    if (typeof obj === "string") return ev(obj);
    if (Array.isArray(obj)) return obj.map(item => this._evalDialogDeep(item, ev));
    if (typeof obj === "object") {
      const out = {};
      for (const [k, v] of Object.entries(obj)) {
        out[k] = this._evalDialogDeep(v, ev);
      }
      return out;
    }
    return obj;
  }

  _buildDialogOpt(step, ev) {
    const mode = step.mode || "alert";

    const opt = {
      mode,
      surface: step.surface || "page",
      timeout: Number.isFinite(Number(step.timeout)) ? Number(step.timeout) : 60000,
      defaultValue: step.defaultValue !== undefined ? step.defaultValue : null
    };

    const sub = step[mode];
    if (sub && typeof sub === "object" && !Array.isArray(sub)) {
      opt[mode] = this._evalDialogDeep(sub, ev);
    } else {
      opt[mode] = {};
    }

    // Chuẩn hoá kind nút dialog custom: giữ giá trị hợp lệ, còn lại (nếu có)
    // → "ok"; nút không có kind vẫn neutral.
    if (mode === "custom" && opt.custom && Array.isArray(opt.custom.buttons)) {
      for (const bt of opt.custom.buttons) {
        if (bt && bt.kind != null && !DIALOG_BUTTON_KINDS_VALID.has(bt.kind)) {
          bt.kind = "ok";
        }
      }
    }

    return opt;
  }

  _applyDialogResult(step, scope, result, mode) {
    const asName = step.as || "dialogResult";
    const asActionName = step.asAction || "dialogAction";

    scope.setClimbing(asName, result);

    if (mode === "custom" && result && typeof result === "object") {
      const buttonId = result.button != null ? result.button : null;
      scope.setClimbing(asActionName, buttonId);
    } else if (mode === "custom") {
      scope.setClimbing(asActionName, null);
    }
  }

  async _runDialogStep(step, scope, ev) {
    if (!this._isDialogNestedStep(step)) {
      step = this._wrapFlatDialog(step);
    }
    const mode = step.mode || "alert";
    switch (mode) {
      case "notify":  return this._runDialogNotify(step, scope, ev);
      case "alert":   return this._runDialogAlert(step, scope, ev);
      case "confirm": return this._runDialogConfirm(step, scope, ev);
      case "prompt":  return this._runDialogPrompt(step, scope, ev);
      case "custom":  return this._runDialogCustom(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER,
          `dialog: mode không hợp lệ "${mode}" (chỉ dùng: notify, alert, confirm, prompt, custom)`);
    }
  }

  async _runDialogNotify(step, scope, ev) {
    const opt = this._buildDialogOpt(step, ev);
    const result = await this.adapters.web.dialog(opt);
    this._applyDialogResult(step, scope, result, "notify");
    return result;
  }

  async _runDialogAlert(step, scope, ev) {
    const opt = this._buildDialogOpt(step, ev);
    const result = await this.adapters.web.dialog(opt);
    this._applyDialogResult(step, scope, result, "alert");
    return result;
  }

  async _runDialogConfirm(step, scope, ev) {
    const opt = this._buildDialogOpt(step, ev);
    const result = await this.adapters.web.dialog(opt);
    this._applyDialogResult(step, scope, result, "confirm");
    return result;
  }

  async _runDialogPrompt(step, scope, ev) {
    const opt = this._buildDialogOpt(step, ev);
    const result = await this.adapters.web.dialog(opt);
    this._applyDialogResult(step, scope, result, "prompt");
    return result;
  }

  async _runDialogCustom(step, scope, ev) {
    const opt = this._buildDialogOpt(step, ev);
    const result = await this.adapters.web.dialog(opt);
    this._applyDialogResult(step, scope, result, "custom");
    return result;
  }

  // ============================================================
  // ⭐ v3.112.0 — SCRIPT (JS / TS / App)
  // ============================================================
  _isScriptNestedStep(step) {
    const j = step.js; const t = step.ts; const a = step.app;
    return (j && typeof j === "object" && !Array.isArray(j) && "code" in j)
        || (t && typeof t === "object" && !Array.isArray(t) && "code" in t)
        || (a && typeof a === "object" && !Array.isArray(a) && "html" in a);
  }

  _wrapFlatScript(step) {
    const out = { ...step, mode: "js" };
    out.js = {
      code: String(step.code || ""),
      args: step.args !== undefined ? step.args : "{}",
      as: step.as !== undefined ? step.as : "result",
      await: step.await !== undefined ? !!step.await : true,
      world: step.world || "auto",
      timeout: step.timeout
    };
    out.ts = { code: "", args: "{}", as: "result", await: true, world: "auto" };
    out.app = {
      html: "", css: "", code: "", args: "{}", as: "app",
      mount: "overlay", selector: "", keepAlive: false, world: "page"
    };
    delete out.code; delete out.args; delete out.as;
    delete out.await; delete out.world; delete out.timeout;
    return out;
  }

  _resolveScriptArgs(raw, ev) {
    if (raw == null || raw === "") return {};
    if (typeof raw !== "string") return raw;
    const trimmed = raw.trim();
    if (trimmed === "") return {};
    try { return ev(raw); }
    catch {
      try { return JSON.parse(trimmed); }
      catch {
        throw new RpaError(ErrCode.USER,
          "script: \"args\" không phải JSON/biểu thức hợp lệ");
      }
    }
  }

  _scriptCommon(sub, mode, ev) {
    let code = String(sub.code ?? "");
    if (mode === "ts") code = stripTypeScript(code);
    return {
      code,
      args: this._resolveScriptArgs(sub.args, ev),
      as: sub.as != null ? String(sub.as) : "result",
      await: sub.await !== false,
      world: sub.world || (mode === "app" ? "page" : "auto"),
      timeout: Math.max(0, Number(ev(sub.timeout)) || 0) || LIMITS.SCRIPT_DEFAULT_TIMEOUT_MS,
      keepAlive: false
    };
  }

  async _runScriptStep(step, scope, ev) {
    if (!this._isScriptNestedStep(step)) {
      step = this._wrapFlatScript(step);
    }
    const mode = step.mode || "js";
    switch (mode) {
      case "js":  return this._runScriptCode(step, scope, ev, "js");
      case "ts":  return this._runScriptCode(step, scope, ev, "ts");
      case "app": return this._runScriptApp(step, scope, ev);
      default:
        throw new RpaError(ErrCode.USER,
          `script: mode không hợp lệ "${mode}" (chỉ dùng: js, ts, app)`);
    }
  }

  async _runScriptCode(step, scope, ev, mode) {
    const sub = step[mode] || {};
    const c = this._scriptCommon(sub, mode, ev);
    if (!c.code.trim()) {
      throw new RpaError(ErrCode.USER, `script/${mode}: "code" không được rỗng`);
    }

    const result = await this.adapters.web.runScript({
      mode: "script",
      code: c.code,
      args: c.args,
      world: c.world,
      await: c.await,
      timeout: c.timeout,
      keepAlive: false
    });

    if (c.as) scope.setClimbing(c.as, result);
    return result;
  }

  async _runScriptApp(step, scope, ev) {
    const sub = step.app || {};
    const c = this._scriptCommon(sub, "app", ev);
    if (!String(sub.html || "").trim() && !c.code.trim()) {
      throw new RpaError(ErrCode.USER, "script/app: cần \"html\" hoặc \"code\"");
    }

    const result = await this.adapters.web.runScript({
      mode: "app",
      app: {
        html: String(sub.html || ""),
        css: String(sub.css || ""),
        code: c.code,
        mount: sub.mount || "overlay",
        selector: sub.selector || "",
        keepAlive: !!sub.keepAlive
      },
      args: c.args,
      world: c.world,
      await: c.await,
      timeout: c.timeout,
      keepAlive: !!sub.keepAlive
    });

    if (c.as) scope.setClimbing(c.as, result);
    return result;
  }


}
