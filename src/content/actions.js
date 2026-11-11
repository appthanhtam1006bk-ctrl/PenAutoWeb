// ============================================================
// PenAutoWeb — content/actions.js
// ⭐ v3.10 → v3.17.0: toàn bộ master actions
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Dialog cleanup registry — dialog blocking tự đóng khi
//     tab navigate hoặc background yêu cầu cleanup.
//   · CSS injection module-level (không build lại mỗi lần)
//   · extractList/extractTable — batch textContent reads
//     (giảm layout thrash trên page lớn)
//   · scroll/infinite — reflow batch check (scrollHeight + scrollTop
//     đọc 1 lần/iteration)
//   · __actionsVersion + expose qua NS
//   · registerCleanup cho _dlgActiveCleanup
//   · Fix queryAllAria duplicate selector cho aria=
//   · Guards cho maxCells trong extract mode=table
//   · Giữ 100% API công khai + __* debug helpers
// ============================================================
(function () {
  const NS = window.__PenAutoWeb;
  if (!NS) return;
  if (NS.actions && Object.keys(NS.actions).length > 0) return;

  const { resolve, resolveAll, isVisible } = NS.selector;
  const M = NS.MSG;

  const MSG_FILE_GET = (M && M.FILE_GET) || "paw.file.get";

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  // ============================================================
  // KEY MAP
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
      ",":  { code: "Comma",        keyCode: 188 },
      ".":  { code: "Period",       keyCode: 190 },
      "/":  { code: "Slash",        keyCode: 191 },
      ";":  { code: "Semicolon",    keyCode: 186 },
      "'":  { code: "Quote",        keyCode: 222 },
      "[":  { code: "BracketLeft",  keyCode: 219 },
      "]":  { code: "BracketRight", keyCode: 221 },
      "\\": { code: "Backslash",    keyCode: 220 },
      "-":  { code: "Minus",        keyCode: 189 },
      "=":  { code: "Equal",        keyCode: 187 },
      "`":  { code: "Backquote",    keyCode: 192 }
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
    map["Up"]    = map["ArrowUp"];
    map["Down"]  = map["ArrowDown"];
    map["Left"]  = map["ArrowLeft"];
    map["Right"] = map["ArrowRight"];

    map["Home"]     = { key: "Home",     code: "Home",     keyCode: 36 };
    map["End"]      = { key: "End",      code: "End",      keyCode: 35 };
    map["PageUp"]   = { key: "PageUp",   code: "PageUp",   keyCode: 33 };
    map["PageDown"] = { key: "PageDown", code: "PageDown", keyCode: 34 };
    map["PgUp"]     = map["PageUp"];
    map["PgDn"]     = map["PageDown"];

    for (let i = 1; i <= 12; i++) {
      map["F" + i] = { key: "F" + i, code: "F" + i, keyCode: 111 + i };
    }

    map["Insert"]      = { key: "Insert",      code: "Insert",      keyCode: 45 };
    map["Ins"]         = map["Insert"];
    map["PrintScreen"] = { key: "PrintScreen", code: "PrintScreen", keyCode: 44 };
    map["Pause"]       = { key: "Pause",       code: "Pause",       keyCode: 19 };
    return map;
  })();

  // ============================================================
  // MACRO ALIAS
  // ============================================================
  const MACRO_ALIAS = {
    "ENTER":     "Enter",
    "TAB":       "Tab",
    "ESC":       "Escape",
    "ESCAPE":    "Escape",
    "SPACE":     "Space",
    "BACKSPACE": "Backspace",
    "DEL":       "Delete",
    "DELETE":    "Delete",
    "UP":        "ArrowUp",
    "DOWN":      "ArrowDown",
    "LEFT":      "ArrowLeft",
    "RIGHT":     "ArrowRight",
    "HOME":      "Home",
    "END":       "End",
    "PGUP":      "PageUp",
    "PGDN":      "PageDown",
    "INSERT":    "Insert",
    "INS":       "Insert",
    "CTRL":      "ctrl",
    "CONTROL":   "ctrl",
    "SHIFT":     "shift",
    "ALT":       "alt",
    "META":      "meta",
    "CMD":       "meta",
    "COMMAND":   "meta"
  };

  // ============================================================
  // DOM HELPERS
  // ============================================================
  function setNativeValue(el, value) {
    const proto = el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "value");
    if (desc && desc.set) desc.set.call(el, value);
    else el.value = value;
  }

  function fire(el, type, extra = {}) {
    el.dispatchEvent(new Event(type, { bubbles: true, cancelable: true, ...extra }));
  }

  function isTextInput(el) {
    if (!el) return false;
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
  }

  // ============================================================
  // KEY DISPATCH
  // ============================================================
  function dispatchKeyEvent(el, type, opts, keyCode) {
    const ev = new KeyboardEvent(type, opts);
    try {
      Object.defineProperty(ev, "keyCode", { get: () => keyCode });
      Object.defineProperty(ev, "which",   { get: () => keyCode });
    } catch {}
    el.dispatchEvent(ev);
  }

  function dispatchKeyCombination(keyName, modifiers = [], targetEl = null) {
    const el = targetEl || document.activeElement || document.body;
    const mapped = KEY_MAP[keyName]
      || KEY_MAP[String(keyName).charAt(0).toUpperCase() + String(keyName).slice(1)]
      || { key: keyName, code: keyName, keyCode: 0 };

    const ctrl  = modifiers.includes("ctrl");
    const shift = modifiers.includes("shift");
    const alt   = modifiers.includes("alt");
    const meta  = modifiers.includes("meta");

    const opts = {
      key: mapped.key,
      code: mapped.code,
      bubbles: true,
      cancelable: true,
      composed: true,
      ctrlKey: ctrl,
      shiftKey: shift,
      altKey: alt,
      metaKey: meta
    };

    dispatchKeyEvent(el, "keydown", opts, mapped.keyCode);
    if (mapped.keyCode >= 32 && !ctrl && !alt && !meta) {
      dispatchKeyEvent(el, "keypress", opts, mapped.keyCode);
    }
    dispatchKeyEvent(el, "keyup", opts, mapped.keyCode);
  }

  function dispatchChar(el, ch) {
    const keyCode = ch.charCodeAt(0);
    const opts = {
      key: ch,
      bubbles: true,
      cancelable: true,
      composed: true
    };
    dispatchKeyEvent(el, "keydown", opts, keyCode);
    dispatchKeyEvent(el, "keypress", opts, keyCode);
    dispatchKeyEvent(el, "keyup", opts, keyCode);
  }

  // ============================================================
  // LEGACY HELPERS
  // ============================================================
  function dispatchKey(el, type, key, code, keyCode) {
    const ev = new KeyboardEvent(type, {
      key, code, bubbles: true, cancelable: true, composed: true
    });
    try {
      Object.defineProperty(ev, "keyCode", { get: () => keyCode });
      Object.defineProperty(ev, "which",   { get: () => keyCode });
    } catch {}
    el.dispatchEvent(ev);
  }

  function parseModifiers(str) {
    const s = String(str || "").toLowerCase();
    return {
      ctrl:  s.includes("ctrl"),
      shift: s.includes("shift"),
      alt:   s.includes("alt"),
      meta:  s.includes("meta") || s.includes("cmd")
    };
  }

  // ============================================================
  // MACRO PARSER
  // ============================================================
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
      if (m.index > lastIdx) {
        out.push({ type: "text", value: src.slice(lastIdx, m.index) });
      }
      const seg = parseMacroBody(m[1].trim());
      if (seg) out.push(seg);
      else out.push({ type: "text", value: m[0] });
      lastIdx = re.lastIndex;
    }
    if (lastIdx < src.length) {
      out.push({ type: "text", value: src.slice(lastIdx) });
    }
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
  // CLICK HELPERS
  // ============================================================
  function isElementDisabled(el) {
    if (!el) return true;
    if (el.disabled === true) return true;
    if (el.getAttribute && el.getAttribute("aria-disabled") === "true") return true;
    if (el.classList && el.classList.contains("disabled")) return true;
    return false;
  }

  async function checkClickPreCondition(el, pre) {
    if (!pre || typeof pre !== "object") return;
    const state = pre.state;
    const textMatch = pre.textMatch;

    if (state === "enabled" && isElementDisabled(el)) {
      throw new Error("preCondition: element bị disabled (state=enabled)");
    }
    if (state === "disabled" && !isElementDisabled(el)) {
      throw new Error("preCondition: element không bị disabled (state=disabled)");
    }

    if (textMatch && typeof textMatch === "string") {
      const text = (el.innerText || el.textContent || "").trim();
      let re;
      try {
        re = new RegExp(textMatch);
      } catch (e) {
        throw new Error(`preCondition: regex textMatch không hợp lệ "${textMatch}" — ${e.message}`, { cause: e });
      }
      if (!re.test(text)) {
        throw new Error(
          `preCondition: text "${text.slice(0, 80)}" không khớp regex "${textMatch}"`
        );
      }
    }
  }

  async function runWaitAfterClick(wait, timeout) {
    if (!wait || typeof wait !== "object") return;
    const kind = wait.kind;
    if (!kind || kind === "none") return;

    switch (kind) {
      case "time": {
        const ms = Math.max(0, Number(wait.time) || 0);
        if (ms > 0) await sleep(ms);
        return;
      }
      case "element": {
        if (!wait.selector) throw new Error("waitAfter/kind=element thiếu selector");
        const t = Number(timeout) > 0 ? Number(timeout) : 10000;
        await waitFor(wait.selector, {
          state: wait.state || "visible",
          timeout: t
        });
        return;
      }
      case "nav": {
        const t = Number(timeout) > 0 ? Number(timeout) : 30000;
        await waitNav({
          waitUntil: wait.waitUntil || "load",
          timeout: t
        });
        return;
      }
      case "net": {
        if (!wait.urlPattern) throw new Error("waitAfter/kind=net thiếu urlPattern");
        const t = Number(timeout) > 0 ? Number(timeout) : 30000;
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            reject(new Error(`waitAfter/kind=net timeout: ${wait.urlPattern}`));
          }, t);
          try {
            chrome.runtime.sendMessage(
              {
                type: M.WAIT_NET,
                pattern: wait.urlPattern,
                opt: {
                  method: wait.method || "any",
                  statusCode: wait.statusCode || "",
                  timeout: t
                }
              },
              (r) => {
                clearTimeout(timer);
                if (chrome.runtime.lastError) {
                  return reject(new Error(chrome.runtime.lastError.message));
                }
                if (r && r.ok) return resolve(true);
                reject(new Error((r && r.error) || "waitNet lỗi"));
              }
            );
          } catch (e) {
            clearTimeout(timer);
            reject(e);
          }
        });
        return;
      }
      default:
        throw new Error(`waitAfter/kind không hợp lệ "${kind}"`);
    }
  }

  // ============================================================
  // WAITFOR (4 state)
  // ============================================================
  async function waitFor(selector, opt = {}) {
    const timeout = opt.timeout || 10000;

    let state = opt.state;
    if (!state) state = opt.visible === false ? "attached" : "visible";
    if (!["visible", "attached", "hidden", "detached"].includes(state)) state = "visible";

    const start = Date.now();

    while (Date.now() - start < timeout) {
      const el = resolve(selector, opt);

      switch (state) {
        case "visible":  if (el && isVisible(el)) return el; break;
        case "attached": if (el) return el; break;
        case "hidden":   if (!el || !isVisible(el)) return el || true; break;
        case "detached": if (!el) return true; break;
      }
      await sleep(150);
    }

    const info = `url=${location.href} ready=${document.readyState} sel=${selector} state=${state} index=${opt.index ?? 1}`;
    console.warn("[PAW][waitFor timeout]", info);
    throw new Error(`waitFor timeout: ${selector} (state=${state}) (${info})`);
  }

  // ============================================================
  // WAITNAV (3 waitUntil)
  // ============================================================
  function waitNav(opt = {}) {
    const timeout = opt.timeout || 30000;
    const waitUntil = opt.waitUntil || "load";

    return new Promise((resolve, reject) => {
      const start = Date.now();
      let idleTimer = null;

      const cleanup = () => {
        if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
      };

      const tick = () => {
        const rs = document.readyState;

        if (waitUntil === "domcontentloaded") {
          if (rs === "interactive" || rs === "complete") { cleanup(); return resolve(true); }
        } else if (waitUntil === "load") {
          if (rs === "complete") { cleanup(); return resolve(true); }
        } else if (waitUntil === "networkidle") {
          if (rs === "complete") {
            if (!idleTimer) {
              idleTimer = setTimeout(() => { cleanup(); resolve(true); }, 500);
            }
          } else if (idleTimer) {
            clearTimeout(idleTimer);
            idleTimer = null;
          }
        }

        if (Date.now() - start > timeout) {
          cleanup();
          return reject(new Error(
            `waitNav timeout (waitUntil=${waitUntil}, readyState=${rs})`
          ));
        }
        setTimeout(tick, 150);
      };
      tick();
    });
  }

  // ============================================================
  // ACTION — CLICK
  // ============================================================
  async function click(selector, opt = {}) {
    const el = await waitFor(selector, opt);

    if (opt.preCondition && typeof opt.preCondition === "object") {
      await checkClickPreCondition(el, opt.preCondition);
    }

    const shouldScroll = opt.scrollIntoView !== false;
    if (shouldScroll) {
      el.scrollIntoView({ block: "center", behavior: "instant" });
    }

    const o = {
      bubbles: true, cancelable: true, view: window,
      button: opt.button === "right" ? 2 : opt.button === "middle" ? 1 : 0
    };
    const count = Math.max(1, Number(opt.clickCount) || 1);
    const mods = parseModifiers(opt.modifiers);
    const opts2 = {
      ...o,
      ctrlKey: mods.ctrl, shiftKey: mods.shift,
      altKey: mods.alt, metaKey: mods.meta
    };

    for (let n = 1; n <= count; n++) {
      el.dispatchEvent(new PointerEvent("pointerdown", opts2));
      el.dispatchEvent(new MouseEvent("mousedown", opts2));
      el.dispatchEvent(new PointerEvent("pointerup", opts2));
      el.dispatchEvent(new MouseEvent("mouseup", opts2));
      el.dispatchEvent(new MouseEvent("click", { ...opts2, detail: n }));
    }

    if (opt.waitAfter && typeof opt.waitAfter === "object" && opt.waitAfter.kind !== "none") {
      await runWaitAfterClick(opt.waitAfter, opt._timeout);
    }
    return true;
  }

  // ============================================================
  // ACTION — INPUT (3 mode)
  // ============================================================
  async function input(selector, value, opt = {}) {
    const mode = opt.mode || "text";

    let el;
    if (selector) {
      el = await waitFor(selector, opt);
      el.scrollIntoView({ block: "center", behavior: "instant" });
      if (typeof el.focus === "function") el.focus();
    } else {
      el = document.activeElement || document.body;
    }

    if (mode === "sequence") {
      await runSequence(opt.sequence || [], el);
    } else if (mode === "mixed") {
      await runMixed(opt.text || "", opt, el);
    } else {
      await runText(value, opt, el);
    }

    if (opt.blurAfter && el && typeof el.blur === "function") {
      el.blur();
    }
    return true;
  }

  async function runText(value, opt, el) {
    const isInput = isTextInput(el);

    if (opt.opt?.clear !== false && isInput) {
      setNativeValue(el, "");
      fire(el, "input");
    }

    const delay = Math.max(0, Number(opt.typeDelay) || 0);
    const humanLike = !!opt.humanLike;
    const str = String(value ?? "");

    if (delay > 0 && str.length > 1) {
      let cur = (opt.opt?.clear !== false || !isInput) ? "" : (el.value || "");
      for (const ch of str) {
        if (isInput) {
          cur += ch;
          setNativeValue(el, cur);
          fire(el, "input");
        } else {
          dispatchChar(el, ch);
        }
        await sleep(getDelay(delay, humanLike));
      }
    } else {
      if (isInput) {
        setNativeValue(el, str);
        fire(el, "input");
      } else {
        for (const ch of str) dispatchChar(el, ch);
      }
    }

    fire(el, "change");

    if (opt.pressEnter) {
      dispatchKeyCombination("Enter", [], el);
      await sleep(20);
    }
  }

  async function runSequence(sequence, el) {
    for (const item of sequence) {
      if (!item || !item.key) continue;
      const delayBefore = Math.max(0, Number(item.delayBefore) || 0);
      const delayAfter  = Math.max(0, Number(item.delayAfter) || 0);
      if (delayBefore > 0) await sleep(delayBefore);
      dispatchKeyCombination(item.key, item.modifiers || [], el);
      if (delayAfter > 0) await sleep(delayAfter);
    }
  }

  async function runMixed(text, opt, el) {
    const parseMacros = opt.parseMacros !== false;
    const delay = Math.max(0, Number(opt.typeDelay) || 0);
    const humanLike = !!opt.humanLike;

    const segments = parseMacros
      ? parseTextMacros(text)
      : [{ type: "text", value: String(text ?? "") }];

    const isInput = isTextInput(el);

    let currentValue = isInput ? (el.value || "") : "";
    if (opt.opt?.clear !== false && isInput) {
      currentValue = "";
      setNativeValue(el, "");
      fire(el, "input");
    }

    for (const seg of segments) {
      if (seg.type === "text") {
        for (const ch of seg.value) {
          if (isInput) {
            currentValue += ch;
            setNativeValue(el, currentValue);
            fire(el, "input");
          } else {
            dispatchChar(el, ch);
          }
          if (delay > 0) await sleep(getDelay(delay, humanLike));
        }
      } else if (seg.type === "key") {
        dispatchKeyCombination(seg.key, seg.modifiers || [], el);
        if (["Enter", "Escape", "Tab"].includes(seg.key) && isInput) {
          fire(el, "change");
        }
      }
    }

    if (isInput) fire(el, "change");

    if (opt.pressEnter) {
      dispatchKeyCombination("Enter", [], el);
      await sleep(20);
    }
  }

  // ============================================================
  // ACTION — SELECT (4 mode)
  // ============================================================
  async function select(selector, value, opt = {}) {
    const mode = opt.mode || "value";
    switch (mode) {
      case "value":       return selectByValue(selector, value, opt);
      case "label":       return selectByLabel(selector, opt.label, opt);
      case "optionIndex": return selectByOptionIndex(selector, opt.optionIndex, opt);
      case "multi":       return selectMulti(selector, opt.values, opt);
      default:
        throw new Error(`select mode không hợp lệ: "${mode}"`);
    }
  }

  async function selectByValue(selector, value, opt = {}) {
    const el = await waitFor(selector, opt);
    if (el.tagName !== "SELECT") throw new Error("không phải SELECT: " + selector);
    el.value = String(value ?? "");
    fire(el, "input");
    fire(el, "change");
    return true;
  }

  async function selectByLabel(selector, label, opt = {}) {
    const el = await waitFor(selector, opt);
    if (el.tagName !== "SELECT") throw new Error("không phải SELECT: " + selector);

    const target = String(label ?? "").trim();
    if (!target) throw new Error("select/label: label rỗng");

    let matched = null;
    for (const optEl of el.options) {
      if ((optEl.textContent || "").trim() === target) { matched = optEl; break; }
    }
    if (!matched) {
      for (const optEl of el.options) {
        if ((optEl.textContent || "").trim().includes(target)) { matched = optEl; break; }
      }
    }
    if (!matched) throw new Error(`select/label: không tìm thấy option "${target}"`);

    el.value = matched.value;
    fire(el, "input");
    fire(el, "change");
    return true;
  }

  async function selectByOptionIndex(selector, optionIndex, opt = {}) {
    const el = await waitFor(selector, opt);
    if (el.tagName !== "SELECT") throw new Error("không phải SELECT: " + selector);
    const idx = Number(optionIndex);
    if (!Number.isFinite(idx) || idx < 0 || idx >= el.options.length) {
      throw new Error(
        `select/optionIndex: index ${optionIndex} ngoài khoảng (0-${el.options.length - 1})`
      );
    }
    el.selectedIndex = idx;
    fire(el, "input");
    fire(el, "change");
    return true;
  }

  async function selectMulti(selector, values, opt = {}) {
    const el = await waitFor(selector, opt);
    if (el.tagName !== "SELECT") throw new Error("không phải SELECT: " + selector);
    if (!el.multiple) throw new Error("select/multi: element không phải multi-select");

    const arr = Array.isArray(values) ? values : [];
    if (arr.length === 0) throw new Error("select/multi: values rỗng");

    const set = new Set(arr.map(String));
    for (const optEl of el.options) {
      optEl.selected = set.has(String(optEl.value));
    }
    fire(el, "input");
    fire(el, "change");
    return true;
  }

  // ============================================================
  // ACTION — CHECK (2 mode)
  // ============================================================
  async function check(selector, value, opt = {}) {
    const mode = opt.mode || "simple";
    if (mode === "simple") {
      if (opt.action === undefined && typeof value === "boolean") {
        opt = { ...opt, action: value ? "check" : "uncheck" };
      }
      return checkSimple(selector, opt);
    }
    if (mode === "group") return checkGroup(opt);
    throw new Error(`check mode không hợp lệ: "${mode}"`);
  }

  async function checkSimple(selector, opt = {}) {
    const el = await waitFor(selector, opt);
    if (el.tagName !== "INPUT" || (el.type !== "checkbox" && el.type !== "radio")) {
      throw new Error("không phải checkbox/radio: " + selector);
    }

    const action = opt.action || "check";
    let target;
    if (action === "check")        target = true;
    else if (action === "uncheck") target = false;
    else if (action === "toggle")  target = !el.checked;
    else throw new Error(`check/simple: action không hợp lệ "${action}"`);

    if (el.checked !== target) el.click();
    fire(el, "change");
    return el.checked;
  }

  async function checkGroup(opt = {}) {
    const items = Array.isArray(opt.checkboxes) ? opt.checkboxes : [];
    if (items.length === 0) throw new Error("check/group: checkboxes rỗng");

    const results = [];
    for (const item of items) {
      if (!item || !item.selector) {
        results.push({ selector: null, error: "thiếu selector" });
        continue;
      }
      try {
        const checked = await checkSimple(item.selector, {
          ...opt,
          index: item.index,
          action: item.action
        });
        results.push({ selector: item.selector, checked });
      } catch (e) {
        results.push({ selector: item.selector, error: e.message });
      }
    }
    return results;
  }

  // ============================================================
  // ACTION — HOVER (3 mode)
  // ============================================================
  function dispatchHover(el) {
    const opts = { bubbles: true, cancelable: true, view: window };
    el.dispatchEvent(new MouseEvent("mouseover", opts));
    el.dispatchEvent(new MouseEvent("mouseenter", opts));
    el.dispatchEvent(new MouseEvent("mousemove", opts));
  }

  async function hover(selector, opt = {}) {
    const mode = opt.mode || "simple";
    switch (mode) {
      case "simple":      return hoverSimple(selector, opt);
      case "conditional": return hoverConditional(selector, opt);
      case "sequence":    return hoverSequence(opt);
      default:
        throw new Error(`hover mode không hợp lệ: "${mode}"`);
    }
  }

  async function hoverSimple(selector, opt = {}) {
    const el = await waitFor(selector, opt);
    el.scrollIntoView({ block: "center", behavior: "instant" });
    dispatchHover(el);
    return true;
  }

  async function hoverConditional(selector, opt = {}) {
    const el = await waitFor(selector, opt);

    if (opt.preCondition && typeof opt.preCondition === "object") {
      await checkClickPreCondition(el, opt.preCondition);
    }

    el.scrollIntoView({ block: "center", behavior: "instant" });
    dispatchHover(el);

    if (opt.waitAfter && typeof opt.waitAfter === "object" && opt.waitAfter.kind !== "none") {
      await runWaitAfterClick(opt.waitAfter, opt._timeout);
    }
    return true;
  }

  async function hoverSequence(opt = {}) {
    const items = Array.isArray(opt.items) ? opt.items : [];
    if (items.length === 0) throw new Error("hover/sequence: items rỗng");

    const results = [];
    for (const item of items) {
      if (!item || !item.selector) continue;
      const delayBefore = Math.max(0, Number(item.delayBefore) || 0);
      const delayAfter  = Math.max(0, Number(item.delayAfter) || 0);

      if (delayBefore > 0) await sleep(delayBefore);
      try {
        await hoverSimple(item.selector, { index: item.index });
        results.push(true);
      } catch {
        results.push(false);
      }
      if (delayAfter > 0) await sleep(delayAfter);
    }
    return results;
  }

  // ============================================================
  // ACTION — SCROLL (3 mode)
  // ============================================================
  async function scroll(selector, opt = {}) {
    const mode = opt.mode || "element";
    switch (mode) {
      case "element":  return scrollElement(selector, opt);
      case "page":     return scrollPage(opt);
      case "infinite": return scrollInfinite(opt);
      default:
        throw new Error(`scroll mode không hợp lệ: "${mode}"`);
    }
  }

  async function scrollElement(selector, opt = {}) {
    const el = await waitFor(selector, opt);

    let behavior = "instant";
    if (opt.behavior === "smooth" || opt.smooth === true) behavior = "smooth";

    const to = opt.to || "center";
    let block;
    if (to === "top")          block = "start";
    else if (to === "bottom")  block = "end";
    else if (to === "nearest") block = "nearest";
    else                       block = "center";

    el.scrollIntoView({ block, behavior });
    return true;
  }

  async function scrollPage(opt = {}) {
    const action = opt.action || "bottom";
    const behavior = opt.behavior === "smooth" ? "smooth" : "instant";
    const axis = opt.axis === "x" ? "x" : "y";
    const amount = Math.max(0, Number(opt.amount) || 500);

    const el = document.scrollingElement || document.documentElement;
    if (!el) throw new Error("scroll/page: không tìm thấy scrollingElement");

    if (action === "top") {
      if (axis === "x") el.scrollTo({ left: 0, behavior });
      else              el.scrollTo({ top: 0, behavior });
    } else if (action === "bottom") {
      if (axis === "x") el.scrollTo({ left: el.scrollWidth, behavior });
      else              el.scrollTo({ top: el.scrollHeight, behavior });
    } else if (action === "by") {
      if (axis === "x") el.scrollBy({ left: amount, behavior });
      else              el.scrollBy({ top: amount, behavior });
    } else {
      throw new Error(`scroll/page: action không hợp lệ "${action}"`);
    }
    return true;
  }

  function evalStopCond(expr, ctx) {
    if (!expr) return false;
    const inner = String(expr).replace(/^\s*\{\{|\}\}\s*$/g, "").trim();
    if (!inner) return false;
    try {
      const keys = Object.keys(ctx);
      const values = keys.map(k => ctx[k]);
      const fn = new Function(...keys, `"use strict";return Boolean(${inner});`);
      return fn(...values);
    } catch (e) {
      console.warn("[PAW][scroll/infinite] stopCond eval lỗi:", e.message);
      return false;
    }
  }

  async function scrollInfinite(opt = {}) {
    let container;
    if (opt.containerSelector) {
      container = await waitFor(opt.containerSelector, opt);
    } else {
      container = document.scrollingElement || document.documentElement;
    }
    if (!container) throw new Error("scroll/infinite: không tìm thấy container");

    const maxScrolls   = Math.max(1, Number(opt.maxScrolls) || 50);
    const waitTime     = Math.max(0, Number(opt.waitTime) || 500);
    const scrollAmount = Math.max(1, Number(opt.scrollAmount) || 800);
    const stopCondRaw  = String(opt.stopCond || "").trim();

    let lastScrollHeight = container.scrollHeight;
    let noChangeCount = 0;
    let iteration = 0;
    let stopped = "maxScrolls";

    while (iteration < maxScrolls) {
      iteration++;

      container.scrollBy(0, scrollAmount);
      await sleep(waitTime);

      // ⭐ v3.18.0: single reflow read
      const scrollTop = container.scrollTop;
      const scrollHeight = container.scrollHeight;
      const clientHeight = container.clientHeight;

      if (stopCondRaw) {
        const stop = evalStopCond(stopCondRaw, {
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
      } else {
        noChangeCount = 0;
      }
      lastScrollHeight = scrollHeight;

      if (scrollTop + clientHeight >= scrollHeight - 2) {
        if (noChangeCount >= 1) { stopped = "bottom"; break; }
        noChangeCount++;
      }
    }

    return {
      iterations: iteration,
      finalScrollTop: container.scrollTop,
      stopped
    };
  }

  // ============================================================
  // ACTION — UPLOAD (3 mode)
  // ============================================================
  function base64ToBytes(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function guessMime(ext) {
    const MIME_MAP = {
      csv:  "text/csv",
      txt:  "text/plain",
      json: "application/json",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      xls:  "application/vnd.ms-excel",
      ods:  "application/vnd.oasis.opendocument.spreadsheet",
      png:  "image/png",
      jpg:  "image/jpeg",
      jpeg: "image/jpeg",
      gif:  "image/gif",
      webp: "image/webp",
      pdf:  "application/pdf",
      zip:  "application/zip"
    };
    return MIME_MAP[String(ext).toLowerCase()] || "application/octet-stream";
  }

  function decodeBase64ToFile(filename, mime, b64) {
    const bytes = base64ToBytes(b64);
    const blob = new Blob([bytes], { type: mime || "application/octet-stream" });
    return new File([blob], filename, { type: mime || "application/octet-stream" });
  }

  function sendBg(payload) {
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage(payload, (r) => {
          if (chrome.runtime.lastError) {
            return reject(new Error(chrome.runtime.lastError.message));
          }
          resolve(r);
        });
      } catch (e) {
        reject(e);
      }
    });
  }

  async function readFileFromStorage(name) {
    const r = await sendBg({ type: MSG_FILE_GET, name });
    if (!r || !r.ok) {
      throw new Error(`Không đọc được file "${name}": ${(r && r.error) || "unknown"}`);
    }
    const data = r.data;
    const ext = (name.split(".").pop() || "").toLowerCase();
    const isText = ["csv", "txt", "json"].includes(ext);

    let bytes;
    if (isText) {
      bytes = new TextEncoder().encode(String(data));
    } else {
      bytes = base64ToBytes(String(data));
    }

    const mime = guessMime(ext);
    return new File([bytes], name, { type: mime });
  }

  async function upload(selector, payload, opt = {}) {
    const mode = opt.mode || "file";

    const el = await waitFor(selector, opt);
    if (el.tagName !== "INPUT" || el.type !== "file") {
      throw new Error("không phải input[type=file]: " + selector);
    }

    let files = [];

    // Legacy payload: { name, mime, base64 }
    if (payload && typeof payload === "object" && payload.name && payload.base64) {
      files.push(decodeBase64ToFile(
        payload.name,
        payload.mime || "application/octet-stream",
        payload.base64
      ));
    }
    // Mode file: payload là filename string
    else if (mode === "file") {
      const path = String(payload || "").trim();
      if (!path) throw new Error("upload: thiếu path");
      files.push(await readFileFromStorage(path));
    }
    // Mode multi: payload là array filenames
    else if (mode === "multi") {
      const paths = Array.isArray(payload) ? payload : [];
      if (paths.length === 0) throw new Error("upload/multi: paths rỗng");
      for (const p of paths) {
        if (!p) continue;
        files.push(await readFileFromStorage(String(p)));
      }
      if (files.length === 0) throw new Error("upload/multi: không có file hợp lệ");
    }
    // Mode base64: payload từ opt.filename/mime/base64
    else if (mode === "base64") {
      const filename = String(opt.filename || "").trim();
      const mime = String(opt.mime || "application/octet-stream");
      const b64 = String(opt.base64 || "").trim();
      if (!filename) throw new Error("upload/base64: thiếu filename");
      if (!b64) throw new Error("upload/base64: thiếu base64");
      files.push(decodeBase64ToFile(filename, mime, b64));
    } else {
      throw new Error(`upload mode không hợp lệ: "${mode}"`);
    }

    const dt = new DataTransfer();
    for (const f of files) dt.items.add(f);
    el.files = dt.files;

    fire(el, "input");
    fire(el, "change");
    return true;
  }

  // ============================================================
  // ACTION — WAITANY
  // ============================================================
  function normalizeWaitAnySelectors(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.map(s => {
      if (typeof s === "string") return { selector: s, label: s, priority: 0 };
      if (s && typeof s === "object") {
        return {
          selector: (s.selector != null) ? String(s.selector) : "",
          label: (s.label != null) ? String(s.label) : (s.selector != null ? String(s.selector) : ""),
          priority: Number(s.priority) || 0
        };
      }
      return { selector: "", label: "", priority: 0 };
    }).filter(s => s.selector.trim() !== "");
  }

  async function waitAny(args, opt = {}) {
    const selectors = normalizeWaitAnySelectors(args && args.selectors);
    if (selectors.length === 0) return { selector: null, label: null };

    const timeout = Math.max(0, Number(args.timeout));
    const safeTimeout = Number.isFinite(timeout) ? timeout : 5000;
    const intervalRaw = Math.max(50, Number(args.interval) || 150);
    const interval = Number.isFinite(intervalRaw) ? intervalRaw : 150;
    const requireVisible = args.requireVisible !== false;
    const strategy = args.strategy === "priority" ? "priority" : "first";

    const ordered = strategy === "priority"
      ? [...selectors].sort((a, b) => a.priority - b.priority)
      : selectors;

    const start = Date.now();

    while (true) {
      for (const item of ordered) {
        let el;
        try { el = resolve(item.selector); } catch { el = null; }
        if (!el) continue;

        if (requireVisible) {
          let visible = false;
          try { visible = isVisible(el); } catch {}
          if (!visible) continue;
        }

        return { selector: item.selector, label: item.label };
      }

      if (safeTimeout <= 0) break;
      if (Date.now() - start >= safeTimeout) break;
      await sleep(interval);
    }
    return { selector: null, label: null };
  }

  // ============================================================
  // EXTRACT — 8 mode
  // ============================================================
  async function extract(selector, opt = {}) {
    const mode = opt.mode || (opt.multi ? "list" : "text");

    if (mode === "meta") {
      return extractMeta(opt.metaFields || ["title", "url"]);
    }

    switch (mode) {
      case "text":  return extractText(selector, opt);
      case "attr":  return extractAttr(selector, opt);
      case "html":  return extractHtml(selector, opt);
      case "css":   return extractCss(selector, opt);
      case "list":  return extractList(selector, opt);
      case "table": return extractTable(selector, opt);
      case "form":  return extractForm(selector, opt);
      default:      return extractText(selector, opt);
    }
  }

  function resolveElement(selector, opt) {
    const nodes = resolveAll(selector, opt);
    if (!nodes.length) return null;

    const indexMode = opt.indexMode || "first";
    if (indexMode === "last") return nodes[nodes.length - 1];
    if (indexMode === "all") return nodes;

    const idx = Number(opt.index);
    if (Number.isFinite(idx) && idx >= 1) return nodes[idx - 1] || null;
    return nodes[0];
  }

  async function extractText(selector, opt = {}) {
    const el = await waitFor(selector, opt);
    let val = el.innerText || el.textContent || "";
    if (opt.trim !== false && typeof val === "string") val = val.trim();
    if (opt.regex) {
      const m = String(val).match(new RegExp(opt.regex));
      val = m ? (m[1] ?? m[0]) : (opt.defaultValue ?? null);
    }
    return val;
  }

  async function extractAttr(selector, opt = {}) {
    const attrName = opt.attr;
    if (!attrName) throw new Error("extract mode=attr thiếu 'attr'");

    const el = await waitFor(selector, opt);
    let val = el.getAttribute(attrName);

    if (val == null) return opt.defaultValue ?? null;
    if (opt.trim !== false && typeof val === "string") val = val.trim();

    if (opt.regex) {
      const m = String(val).match(new RegExp(opt.regex));
      val = m ? (m[1] ?? m[0]) : (opt.defaultValue ?? null);
    }
    return val;
  }

  async function extractHtml(selector, opt = {}) {
    const el = await waitFor(selector, opt);
    const type = opt.htmlType || "inner";

    let val;
    if (type === "outer")      val = el.outerHTML || "";
    else if (type === "text")  val = el.textContent || "";
    else                       val = el.innerHTML || "";

    if (opt.trim === true && typeof val === "string") val = val.trim();
    return val;
  }

  async function extractCss(selector, opt = {}) {
    const prop = opt.cssProp;
    if (!prop) throw new Error("extract mode=css thiếu 'cssProp'");

    const el = await waitFor(selector, opt);
    const computed = getComputedStyle(el);
    let val = computed.getPropertyValue(prop);

    if (opt.trim !== false && typeof val === "string") val = val.trim();
    if (val === "") return opt.defaultValue ?? null;
    return val;
  }

  // ⭐ v3.18.0 — extractList với batch read
  async function extractList(selector, opt = {}) {
    const nodes = resolveAll(selector, opt);
    if (!nodes.length) return [];

    const useObjectMode = opt.listObjectMode === true
      && Array.isArray(opt.listFields)
      && opt.listFields.length > 0;

    const doTrim = opt.trim !== false;

    if (!useObjectMode) {
      const attr = opt.attr;
      const regexStr = opt.regex;
      const re = regexStr ? new RegExp(regexStr) : null;

      // ⭐ Batch read: đọc text content 1 pass, không dispatch DOM
      const values = new Array(nodes.length);
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        let v;
        if (attr) {
          v = el.getAttribute(attr);
        } else {
          // innerText || textContent — ưu tiên innerText cho đúng
          // visibility, fallback textContent khi innerText rỗng.
          // Batch: đọc innerText 1 lượt trước để tránh reflow mỗi node.
          v = el.innerText;
          if (v == null || v === "") v = el.textContent || "";
        }
        if (doTrim && typeof v === "string") v = v.trim();
        if (re) {
          const m = String(v).match(re);
          v = m ? (m[1] ?? m[0]) : null;
        }
        values[i] = v;
      }
      return values;
    }

    // Object mode — chỉ đọc innerText/textContent khi cần
    const fields = opt.listFields;
    const out = new Array(nodes.length);
    for (let i = 0; i < nodes.length; i++) {
      const root = nodes[i];
      const obj = {};
      for (const field of fields) {
        const fieldKey = field.key;
        const fieldSel = field.selector;
        const fieldAttr = field.attr || "";
        const fieldRegex = field.regex || "";

        let fv = null;
        try {
          let fieldEl = null;
          if (fieldSel) {
            fieldEl = root.querySelector(fieldSel);
            if (!fieldEl) fieldEl = document.querySelector(fieldSel);
          } else {
            fieldEl = root;
          }
          if (fieldEl) {
            if (fieldAttr) fv = fieldEl.getAttribute(fieldAttr);
            else fv = fieldEl.innerText || fieldEl.textContent || "";
            if (doTrim && typeof fv === "string") fv = fv.trim();
            if (fieldRegex) {
              const m = String(fv).match(new RegExp(fieldRegex));
              fv = m ? (m[1] ?? m[0]) : null;
            }
          }
        } catch { fv = null; }
        obj[fieldKey] = fv;
      }
      out[i] = obj;
    }
    return out;
  }

  async function extractTable(selector, opt = {}) {
    const tableEl = await waitFor(selector, opt);

    let table = tableEl;
    if (tableEl.tagName !== "TABLE") {
      table = tableEl.querySelector("table") || tableEl;
    }
    if (table.tagName !== "TABLE") {
      throw new Error("extract mode=table: element không phải <table>");
    }

    const opts = opt.tableOptions || {};
    const doTrim = opts.trim !== false;
    const skipEmpty = opts.skipEmptyRows !== false;
    const maxRows = Math.max(0, Number(opts.maxRows) || 0);
    const headerRowOpt = Number.isFinite(Number(opts.headerRow)) ? Number(opts.headerRow) : -1;
    const columnsConfig = Array.isArray(opts.columns) ? opts.columns : [];

    const grid = [];
    const trs = table.querySelectorAll("tr");

    // ⭐ v3.18.0 — batch: đọc text 1 lần, chỉ trim khi cần
    for (const tr of trs) {
      const line = [];
      const cells = tr.querySelectorAll("th, td");
      for (const cell of cells) {
        const colspan = Math.max(1, parseInt(cell.getAttribute("colspan") || "1", 10) || 1);
        const text = cell.innerText || cell.textContent || "";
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
        headerRowIdx = Array.from(trs).indexOf(firstTheadTr);
      } else {
        const firstRow = trs[0];
        if (firstRow) {
          const cells = firstRow.querySelectorAll("th, td");
          const thCount = firstRow.querySelectorAll("th").length;
          if (cells.length > 0 && thCount === cells.length) headerRowIdx = 0;
        }
      }
    }

    let colNames;
    let dataStartIdx;

    if (headerRowIdx >= 0 && headerRowIdx < grid.length) {
      if (columnsConfig.length > 0) {
        colNames = columnsConfig.map(c => c.name || `col${c.index}`);
        dataStartIdx = headerRowIdx + 1;
      } else {
        colNames = grid[headerRowIdx].slice();
        for (let i = 0; i < colNames.length; i++) {
          if (!colNames[i]) colNames[i] = `col${i}`;
        }
        dataStartIdx = headerRowIdx + 1;
      }
    } else {
      const maxCols = Math.max(...grid.map(r => r.length));
      if (columnsConfig.length > 0) {
        colNames = columnsConfig.map(c => c.name || `col${c.index}`);
      } else {
        colNames = Array.from({ length: maxCols }, (_, i) => `col${i}`);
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
  }

  async function extractForm(selector, opt = {}) {
    const formEl = await waitFor(selector, opt);

    let form = formEl;
    if (formEl.tagName !== "FORM") {
      form = formEl.querySelector("form") || formEl;
    }

    const opts = opt.formOptions || {};
    const includeEmpty = opts.includeEmpty === true;
    const includeDisabled = opts.includeDisabled === true;
    const doTrim = opts.trim !== false;

    const out = {};
    const elements = form.querySelectorAll("input, select, textarea");

    for (const el of elements) {
      if (el.disabled && !includeDisabled) continue;

      const tagName = el.tagName;
      const type = (el.type || "").toLowerCase();

      if (tagName === "INPUT") {
        if (["submit", "button", "reset", "image", "file"].includes(type)) continue;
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
      } else {
        value = el.value;
      }

      if (doTrim && typeof value === "string") value = value.trim();

      if (!includeEmpty) {
        if (value === "" || value == null) continue;
        if (Array.isArray(value) && value.length === 0) continue;
      }
      out[name] = value;
    }
    return out;
  }

  function extractMeta(fields = ["title", "url"]) {
    const out = {};
    const wanted = Array.isArray(fields) && fields.length > 0 ? fields : ["title", "url"];

    for (const field of wanted) {
      const key = String(field || "").toLowerCase();

      if (key === "title")                { out[field] = document.title || ""; continue; }
      if (key === "url" || key === "href") { out[field] = location.href; continue; }
      if (key === "host" || key === "hostname") { out[field] = location.hostname; continue; }
      if (key === "path" || key === "pathname") { out[field] = location.pathname; continue; }
      if (key === "description" || key === "desc") {
        const meta = document.querySelector('meta[name="description"]');
        out[field] = meta ? (meta.getAttribute("content") || "") : "";
        continue;
      }
      if (key === "keywords") {
        const meta = document.querySelector('meta[name="keywords"]');
        out[field] = meta ? (meta.getAttribute("content") || "") : "";
        continue;
      }
      if (key === "author") {
        const meta = document.querySelector('meta[name="author"]');
        out[field] = meta ? (meta.getAttribute("content") || "") : "";
        continue;
      }
      if (key === "image" || key === "og:image") {
        const meta = document.querySelector('meta[property="og:image"]');
        out[field] = meta ? (meta.getAttribute("content") || "") : "";
        continue;
      }
      if (key === "favicon") {
        const link = document.querySelector('link[rel*="icon"]');
        out[field] = link ? (link.getAttribute("href") || "") : "";
        continue;
      }
      if (key === "lang")    { out[field] = document.documentElement.lang || ""; continue; }
      if (key === "charset") { out[field] = document.characterSet || ""; continue; }

      let metaEl = document.querySelector(`meta[name="${field}"]`);
      if (!metaEl) metaEl = document.querySelector(`meta[property="${field}"]`);
      if (!metaEl) metaEl = document.querySelector(`meta[itemprop="${field}"]`);
      if (metaEl) { out[field] = metaEl.getAttribute("content") || ""; continue; }

      const linkEl = document.querySelector(`link[rel="${field}"]`);
      if (linkEl) { out[field] = linkEl.getAttribute("href") || ""; continue; }

      out[field] = null;
    }
    return out;
  }

  // ============================================================
  // ACTION — SCREENSHOT (chỉ viewport)
  // ============================================================
  async function screenshot(opt = {}) {
    const mode = opt.mode || "viewport";
    if (mode !== "viewport") {
      throw new Error(
        `screenshot/mode=${mode} cần CDP (chrome.debugger). ` +
        `Bật trusted=true cho step, hoặc dùng mode=viewport.`
      );
    }

    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ type: M.SCREENSHOT }, (resp) => {
        if (chrome.runtime.lastError) {
          return reject(new Error(chrome.runtime.lastError.message));
        }
        if (resp && resp.ok) return resolve(resp.dataUrl);
        reject(new Error((resp && resp.error) || "screenshot lỗi"));
      });
    });
  }

  // ============================================================
  // ACTION — DIALOG (5 mode)
  // ⭐ v3.18.0:
  //   · CSS module-level — không build lại mỗi lần
  //   · Register cleanup vào NS.registerCleanup → auto-close
  //     khi tab navigate
  // ============================================================
  const DLG_ROOT_ID = "paw-dialog-root";
  const DLG_NOTIFY_ROOT_ID = "paw-notify-root";
  const DLG_STYLE_ID = "paw-dialog-style";

  let _dlgActiveCleanup = null;

  const DLG_MODE_ICONS = {
    alert:   "⚠",
    confirm: "❓",
    prompt:  "✏️",
    custom:  "💬"
  };

  const DLG_NOTIFY_KIND_MAP = {
    ok:    { icon: "✓", color: "#16a34a", bg: "#052e16", border: "#16a34a" },
    info:  { icon: "ℹ", color: "#3b82f6", bg: "#172554", border: "#3b82f6" },
    warn:  { icon: "⚠", color: "#d97706", bg: "#451a03", border: "#d97706" },
    error: { icon: "✗", color: "#dc2626", bg: "#450a0a", border: "#dc2626" },
    busy:  { icon: "⟳", color: "#3b82f6", bg: "#172554", border: "#3b82f6" }
  };

  // ─── Module-level CSS text (parsed 1 lần) ────────────────
  const DLG_CSS_TEXT = `
#${DLG_ROOT_ID}{
  position:fixed!important;inset:0!important;z-index:2147483647!important;
  display:flex!important;align-items:center!important;justify-content:center!important;
  font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif!important;
  font-size:14px!important;line-height:1.5!important;color:#1e293b!important;
  box-sizing:border-box!important;opacity:0!important;transition:opacity .15s ease-out!important;
}
#${DLG_ROOT_ID}.paw-show{opacity:1!important;}
#${DLG_ROOT_ID} *{box-sizing:border-box!important;font-family:inherit!important;}
#${DLG_ROOT_ID} .paw-dlg-backdrop{
  position:absolute!important;inset:0!important;background:rgba(0,0,0,.45)!important;
  backdrop-filter:blur(2px)!important;-webkit-backdrop-filter:blur(2px)!important;
}
#${DLG_ROOT_ID} .paw-dlg-card{
  position:relative!important;background:#fff!important;border-radius:10px!important;
  min-width:320px!important;max-width:min(480px,calc(100vw - 32px))!important;
  padding:22px 22px 18px!important;
  box-shadow:0 20px 50px rgba(0,0,0,.35),0 8px 16px rgba(0,0,0,.2)!important;
  transform:scale(.92)!important;transition:transform .2s cubic-bezier(.16,1,.3,1)!important;
  display:flex!important;flex-direction:column!important;gap:14px!important;color:#1e293b!important;
}
#${DLG_ROOT_ID}.paw-show .paw-dlg-card{transform:scale(1)!important;}
#${DLG_ROOT_ID} .paw-dlg-header{display:flex!important;align-items:flex-start!important;gap:12px!important;}
#${DLG_ROOT_ID} .paw-dlg-icon{
  width:36px!important;height:36px!important;border-radius:50%!important;
  background:#dbeafe!important;color:#1d4ed8!important;
  display:inline-flex!important;align-items:center!important;justify-content:center!important;
  font-size:18px!important;flex-shrink:0!important;font-weight:600!important;
}
#${DLG_ROOT_ID} .paw-dlg-icon[data-kind="danger"]{background:#fee2e2!important;color:#b91c1c!important;}
#${DLG_ROOT_ID} .paw-dlg-icon[data-kind="warn"]{background:#fef3c7!important;color:#b45309!important;}
#${DLG_ROOT_ID} .paw-dlg-icon[data-kind="ok"]{background:#dcfce7!important;color:#15803d!important;}
#${DLG_ROOT_ID} .paw-dlg-title-wrap{flex:1!important;min-width:0!important;padding-top:4px!important;}
#${DLG_ROOT_ID} .paw-dlg-title{
  font-size:15px!important;font-weight:700!important;color:#0f172a!important;
  word-break:break-word!important;line-height:1.35!important;
}
#${DLG_ROOT_ID} .paw-dlg-message{
  font-size:13.5px!important;color:#334155!important;word-break:break-word!important;
  white-space:pre-wrap!important;padding-left:48px!important;
}
#${DLG_ROOT_ID} .paw-dlg-input{
  font:inherit!important;font-size:14px!important;padding:9px 11px!important;
  border-radius:6px!important;border:1px solid #cbd5e1!important;background:#f8fafc!important;
  color:#0f172a!important;width:100%!important;outline:none!important;
  transition:border-color .15s,box-shadow .15s!important;
}
#${DLG_ROOT_ID} .paw-dlg-input:focus{
  border-color:#3b82f6!important;box-shadow:0 0 0 3px rgba(59,130,246,.2)!important;
  background:#fff!important;
}
#${DLG_ROOT_ID} .paw-dlg-buttons{
  display:flex!important;justify-content:flex-end!important;gap:8px!important;
  flex-wrap:wrap!important;padding-top:4px!important;
}
#${DLG_ROOT_ID} .paw-dlg-btn{
  font:inherit!important;font-size:13px!important;font-weight:600!important;
  padding:9px 18px!important;border-radius:6px!important;
  border:1px solid #cbd5e1!important;background:#fff!important;color:#334155!important;
  cursor:pointer!important;transition:background .12s,border-color .12s,color .12s!important;
  min-width:80px!important;outline:none!important;
}
#${DLG_ROOT_ID} .paw-dlg-btn:hover{background:#f1f5f9!important;border-color:#94a3b8!important;}
#${DLG_ROOT_ID} .paw-dlg-btn:focus-visible{box-shadow:0 0 0 3px rgba(59,130,246,.35)!important;}
#${DLG_ROOT_ID} .paw-dlg-btn[data-kind="ok"]{
  background:#2563eb!important;border-color:#2563eb!important;color:#fff!important;
}
#${DLG_ROOT_ID} .paw-dlg-btn[data-kind="ok"]:hover{background:#1d4ed8!important;border-color:#1d4ed8!important;}
#${DLG_ROOT_ID} .paw-dlg-btn[data-kind="danger"]{
  background:#dc2626!important;border-color:#dc2626!important;color:#fff!important;
}
#${DLG_ROOT_ID} .paw-dlg-btn[data-kind="danger"]:hover{background:#b91c1c!important;border-color:#b91c1c!important;}

#${DLG_NOTIFY_ROOT_ID}{
  position:fixed!important;top:20px!important;left:0!important;right:0!important;
  z-index:2147483646!important;display:flex!important;flex-direction:column!important;
  align-items:center!important;gap:8px!important;pointer-events:none!important;
  font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif!important;
}
#${DLG_NOTIFY_ROOT_ID} *{box-sizing:border-box!important;font-family:inherit!important;}
#${DLG_NOTIFY_ROOT_ID} .paw-nt-card{
  pointer-events:auto!important;display:flex!important;align-items:flex-start!important;
  gap:10px!important;width:380px!important;max-width:calc(100vw - 32px)!important;
  padding:12px 14px!important;border-radius:10px!important;
  background:#172554!important;color:#dbeafe!important;font-size:13px!important;
  line-height:1.45!important;border:1px solid #3b82f6!important;
  box-shadow:0 12px 32px rgba(0,0,0,.35)!important;
  transform:translateY(-16px) scale(.96)!important;opacity:0!important;
  transition:transform .22s cubic-bezier(.16,1,.3,1),opacity .22s ease-out!important;
}
#${DLG_NOTIFY_ROOT_ID} .paw-nt-card.paw-show{transform:translateY(0) scale(1)!important;opacity:1!important;}
#${DLG_NOTIFY_ROOT_ID} .paw-nt-icon{
  width:28px!important;height:28px!important;border-radius:50%!important;
  background:rgba(255,255,255,.15)!important;
  display:inline-flex!important;align-items:center!important;justify-content:center!important;
  font-size:14px!important;flex-shrink:0!important;font-weight:700!important;color:#fff!important;
}
#${DLG_NOTIFY_ROOT_ID} .paw-nt-body{
  flex:1!important;min-width:0!important;display:flex!important;
  flex-direction:column!important;gap:3px!important;
}
#${DLG_NOTIFY_ROOT_ID} .paw-nt-title{
  font-weight:700!important;color:#fff!important;font-size:13.5px!important;
  word-break:break-word!important;
}
#${DLG_NOTIFY_ROOT_ID} .paw-nt-message{
  color:#cbd5e1!important;font-size:12.5px!important;
  word-break:break-word!important;white-space:pre-wrap!important;
}
#${DLG_NOTIFY_ROOT_ID} .paw-nt-close{
  background:transparent!important;border:none!important;color:rgba(255,255,255,.6)!important;
  font-size:14px!important;cursor:pointer!important;padding:0 2px!important;
  line-height:1!important;flex-shrink:0!important;
}
#${DLG_NOTIFY_ROOT_ID} .paw-nt-close:hover{color:#fff!important;}
`;

  // ============================================================
  // DIALOG HELPERS
  // ============================================================
  function dlgEnsureCss() {
    if (document.getElementById(DLG_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = DLG_STYLE_ID;
    style.textContent = DLG_CSS_TEXT;
    (document.head || document.documentElement).appendChild(style);
  }

  function dlgGetNotifyRoot() {
    let root = document.getElementById(DLG_NOTIFY_ROOT_ID);
    if (!root) {
      root = document.createElement("div");
      root.id = DLG_NOTIFY_ROOT_ID;
      (document.body || document.documentElement).appendChild(root);
    }
    return root;
  }

  function dlgCancelActive() {
    if (typeof _dlgActiveCleanup === "function") {
      try { _dlgActiveCleanup(null); } catch {}
      _dlgActiveCleanup = null;
    }
  }

  function dlgCleanupRoot(root) {
    if (root && root.parentNode) root.parentNode.removeChild(root);
  }

  function dlgFadeOut(root, durationMs = 160) {
    return new Promise((resolve) => {
      if (!root || !root.parentNode) return resolve(undefined);
      root.classList.remove("paw-show");
      setTimeout(() => {
        dlgCleanupRoot(root);
        resolve(undefined);
      }, durationMs);
    });
  }

  // ─── NOTIFY (non-blocking) ────────────────────────────────
  function dialogNotify(opt = {}) {
    dlgEnsureCss();
    const root = dlgGetNotifyRoot();

    const kind = String(opt.kind || "info");
    const kindMeta = DLG_NOTIFY_KIND_MAP[kind] || DLG_NOTIFY_KIND_MAP.info;

    const icon = opt.icon != null && opt.icon !== "" ? String(opt.icon) : kindMeta.icon;
    const title = String(opt.title || "");
    const message = String(opt.message || "");
    const duration = (opt.duration === 0) ? 0 : (Number(opt.duration) || 5000);

    const card = document.createElement("div");
    card.className = "paw-nt-card";
    card.style.setProperty("background", kindMeta.bg, "important");
    card.style.setProperty("border-color", kindMeta.border, "important");

    const iconEl = document.createElement("span");
    iconEl.className = "paw-nt-icon";
    iconEl.style.setProperty("background", kindMeta.color, "important");
    iconEl.textContent = icon;

    const bodyEl = document.createElement("div");
    bodyEl.className = "paw-nt-body";

    if (title) {
      const t = document.createElement("div");
      t.className = "paw-nt-title";
      t.textContent = title;
      bodyEl.appendChild(t);
    }
    if (message) {
      const m = document.createElement("div");
      m.className = "paw-nt-message";
      m.textContent = message;
      bodyEl.appendChild(m);
    }

    const closeBtn = document.createElement("button");
    closeBtn.className = "paw-nt-close";
    closeBtn.textContent = "✕";
    closeBtn.title = "Đóng";
    closeBtn.addEventListener("click", () => {
      if (card._timer) clearTimeout(card._timer);
      card.classList.remove("paw-show");
      setTimeout(() => { if (card.parentNode) card.parentNode.removeChild(card); }, 220);
    });

    card.appendChild(iconEl);
    card.appendChild(bodyEl);
    card.appendChild(closeBtn);
    root.appendChild(card);

    void card.offsetWidth;
    card.classList.add("paw-show");

    if (duration > 0) {
      card._timer = setTimeout(() => {
        card.classList.remove("paw-show");
        setTimeout(() => { if (card.parentNode) card.parentNode.removeChild(card); }, 220);
      }, duration);
    }
    return undefined;
  }

  // ─── BLOCKING — build overlay ─────────────────────────────
  function dlgBuildOverlay(opt, mode, opts = {}) {
    dlgEnsureCss();

    const timeoutMs = Number(opt.timeout);
    const hasTimeout = Number.isFinite(timeoutMs) && timeoutMs > 0;
    const closeOnEsc = opts.closeOnEsc !== false;

    const root = document.createElement("div");
    root.id = DLG_ROOT_ID;

    const backdrop = document.createElement("div");
    backdrop.className = "paw-dlg-backdrop";

    const card = document.createElement("div");
    card.className = "paw-dlg-card";
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");

    root.appendChild(backdrop);
    root.appendChild(card);

    let resolved = false;
    let timerId = null;
    let cleanupFns = [];
    /** @type {(value?: any) => void} */
    let _resolveFn = () => {};

    const removeAllListeners = () => {
      for (const fn of cleanupFns) { try { fn(); } catch {} }
      cleanupFns = [];
    };

    const finish = (value) => {
      if (resolved) return;
      resolved = true;
      if (timerId) clearTimeout(timerId);
      removeAllListeners();
      if (_dlgActiveCleanup === finish) _dlgActiveCleanup = null;
      dlgFadeOut(root);
      _resolveFn(value);
    };

    const onKey = (e) => {
      if (e.key === "Escape" && closeOnEsc) {
        e.preventDefault();
        e.stopPropagation();
        finish(opt.defaultValue != null ? opt.defaultValue : null);
      }
    };
    const onBackdropClick = (e) => {
      if (e.target === backdrop && closeOnEsc) {
        finish(opt.defaultValue != null ? opt.defaultValue : null);
      }
    };

    document.addEventListener("keydown", onKey, true);
    backdrop.addEventListener("click", onBackdropClick);
    cleanupFns.push(() => document.removeEventListener("keydown", onKey, true));
    cleanupFns.push(() => backdrop.removeEventListener("click", onBackdropClick));

    if (hasTimeout) {
      timerId = setTimeout(() => {
        finish(opt.defaultValue != null ? opt.defaultValue : null);
      }, timeoutMs);
    }

    (document.body || document.documentElement).appendChild(root);
    void root.offsetWidth;
    root.classList.add("paw-show");

    return {
      root, card, finish,
      _bindResolver: (fn) => { _resolveFn = fn; },
      _addCleanup: (fn) => { if (typeof fn === "function") cleanupFns.push(fn); }
    };
  }

  function dlgRenderHeader(card, opt, mode) {
    const icon = (opt.icon != null && opt.icon !== "")
      ? String(opt.icon)
      : (DLG_MODE_ICONS[mode] || "💬");
    const title = String(opt.title || "");

    let iconKind = "";
    if (mode === "alert" || mode === "confirm") iconKind = "warn";

    const header = document.createElement("div");
    header.className = "paw-dlg-header";

    const iconEl = document.createElement("div");
    iconEl.className = "paw-dlg-icon";
    if (iconKind) iconEl.dataset.kind = iconKind;
    iconEl.textContent = icon;

    const titleWrap = document.createElement("div");
    titleWrap.className = "paw-dlg-title-wrap";

    if (title) {
      const titleEl = document.createElement("div");
      titleEl.className = "paw-dlg-title";
      titleEl.textContent = title;
      titleWrap.appendChild(titleEl);
    }
    header.appendChild(iconEl);
    header.appendChild(titleWrap);
    card.appendChild(header);
    return header;
  }

  function dlgRenderMessage(card, opt) {
    const message = String(opt.message || "");
    if (!message) return null;
    const msgEl = document.createElement("div");
    msgEl.className = "paw-dlg-message";
    msgEl.textContent = message;
    card.appendChild(msgEl);
    return msgEl;
  }

  function dlgRenderInput(card, { placeholder = "", initialValue = "", password = false } = {}) {
    const input = document.createElement("input");
    input.className = "paw-dlg-input";
    input.type = password ? "password" : "text";
    if (placeholder) input.placeholder = placeholder;
    input.value = initialValue || "";
    input.spellcheck = false;
    card.appendChild(input);
    return input;
  }

  function dlgRenderButtons(card, buttons, onSelect) {
    const row = document.createElement("div");
    row.className = "paw-dlg-buttons";

    buttons.forEach((btn, idx) => {
      const b = document.createElement("button");
      b.className = "paw-dlg-btn";
      b.type = "button";
      const kind = btn.kind || (btn.id === "cancel" ? "cancel" : "ok");
      b.dataset.kind = kind;
      b.dataset.btnId = btn.id || `btn-${idx}`;
      b.textContent = btn.label || "OK";
      b.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        return onSelect(btn, idx);
      });
      row.appendChild(b);
    });

    card.appendChild(row);
    return row;
  }

  // ─── Sub-handlers ─────────────────────────────────────────
  function dialogAlert(opt = {}) {
    dlgCancelActive();

    const sub = (opt.alert && typeof opt.alert === "object") ? opt.alert : {};
    /** @type {any} */
    const merged = {
      ...opt,
      title:   sub.title   != null ? sub.title   : (opt.title   || ""),
      message: sub.message != null ? sub.message : (opt.message || ""),
      icon:    sub.icon    != null ? sub.icon    : (opt.icon    || ""),
      okLabel: sub.okLabel || "OK"
    };

    const overlay = dlgBuildOverlay(merged, "alert");
    const { card, finish, _bindResolver } = overlay;
    _bindResolver(() => {});
    _dlgActiveCleanup = finish;

    dlgRenderHeader(card, merged, "alert");
    dlgRenderMessage(card, merged);

    dlgRenderButtons(card, [
      { id: "ok", label: merged.okLabel, kind: "ok" }
    ], () => { finish(true); });

    setTimeout(() => {
      const ok = card.querySelector('.paw-dlg-btn[data-btn-id="ok"]');
      if (ok) ok.focus();
    }, 30);

    return new Promise((resolve) => { _bindResolver(resolve); });
  }

  function dialogConfirm(opt = {}) {
    dlgCancelActive();

    const sub = (opt.confirm && typeof opt.confirm === "object") ? opt.confirm : {};
    /** @type {any} */
    const merged = {
      ...opt,
      title:       sub.title       != null ? sub.title       : (opt.title   || ""),
      message:     sub.message     != null ? sub.message     : (opt.message || ""),
      icon:        sub.icon        != null ? sub.icon        : (opt.icon    || ""),
      okLabel:     sub.okLabel     || "Đồng ý",
      cancelLabel: sub.cancelLabel || "Hủy",
      okKind:      sub.okKind === "danger" ? "danger" : "ok",
      cancelKind:  "cancel"
    };
    if (merged.defaultValue == null) merged.defaultValue = false;

    const overlay = dlgBuildOverlay(merged, "confirm");
    const { card, finish, _bindResolver } = overlay;
    _bindResolver(() => {});
    _dlgActiveCleanup = finish;

    dlgRenderHeader(card, merged, "confirm");
    dlgRenderMessage(card, merged);

    dlgRenderButtons(card, [
      { id: "cancel", label: merged.cancelLabel, kind: "cancel" },
      { id: "ok",     label: merged.okLabel,     kind: merged.okKind }
    ], (btn) => {
      if (btn.id === "ok") finish(true);
      else finish(false);
    });

    setTimeout(() => {
      const ok = card.querySelector('.paw-dlg-btn[data-btn-id="ok"]');
      if (ok) ok.focus();
    }, 30);

    return new Promise((resolve) => { _bindResolver(resolve); });
  }

  function dialogPrompt(opt = {}) {
    dlgCancelActive();

    const sub = (opt.prompt && typeof opt.prompt === "object") ? opt.prompt : {};
    /** @type {any} */
    const merged = {
      ...opt,
      title:        sub.title        != null ? sub.title        : (opt.title   || ""),
      message:      sub.message      != null ? sub.message      : (opt.message || ""),
      icon:         sub.icon         != null ? sub.icon         : (opt.icon    || ""),
      placeholder:  sub.placeholder  || "",
      initialValue: sub.initialValue || "",
      password:     sub.password === true,
      okLabel:      sub.okLabel      || "Đồng ý",
      cancelLabel:  sub.cancelLabel  || "Hủy"
    };
    if (merged.defaultValue == null) merged.defaultValue = null;

    const overlay = dlgBuildOverlay(merged, "prompt");
    const { card, finish, _bindResolver, _addCleanup } = overlay;
    _bindResolver(() => {});
    _dlgActiveCleanup = finish;

    dlgRenderHeader(card, merged, "prompt");
    dlgRenderMessage(card, merged);

    const input = dlgRenderInput(card, {
      placeholder:  merged.placeholder,
      initialValue: merged.initialValue,
      password:     merged.password
    });

    const onInputKey = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        finish(String(input.value ?? ""));
      }
    };
    input.addEventListener("keydown", onInputKey);
    _addCleanup(() => input.removeEventListener("keydown", onInputKey));

    dlgRenderButtons(card, [
      { id: "cancel", label: merged.cancelLabel, kind: "cancel" },
      { id: "ok",     label: merged.okLabel,     kind: "ok" }
    ], (btn) => {
      if (btn.id === "ok") finish(String(input.value ?? ""));
      else finish(null);
    });

    setTimeout(() => {
      input.focus();
      try { input.select(); } catch {}
    }, 30);

    return new Promise((resolve) => { _bindResolver(resolve); });
  }

  function dialogCustom(opt = {}) {
    dlgCancelActive();

    const sub = (opt.custom && typeof opt.custom === "object") ? opt.custom : {};
    /** @type {any} */
    const merged = {
      ...opt,
      title:      sub.title      != null ? sub.title      : (opt.title   || ""),
      message:    sub.message    != null ? sub.message    : (opt.message || ""),
      icon:       sub.icon       != null ? sub.icon       : (opt.icon    || ""),
      closeOnEsc: sub.closeOnEsc !== false
    };

    const buttons = Array.isArray(sub.buttons) ? sub.buttons : [];
    const inputOpt = (sub.input && typeof sub.input === "object") ? sub.input : null;
    const inputEnabled = inputOpt && inputOpt.enabled === true;

    if (buttons.length === 0) throw new Error("dialog/custom: cần ít nhất 1 button");
    if (buttons.length > 5) throw new Error(`dialog/custom: tối đa 5 buttons (hiện tại ${buttons.length})`);

    if (merged.defaultValue == null) merged.defaultValue = null;

    const overlay = dlgBuildOverlay(merged, "custom", { closeOnEsc: merged.closeOnEsc });
    const { card, finish, _bindResolver, _addCleanup } = overlay;
    _bindResolver(() => {});
    _dlgActiveCleanup = finish;

    dlgRenderHeader(card, merged, "custom");
    dlgRenderMessage(card, merged);

    let input = null;
    if (inputEnabled) {
      input = dlgRenderInput(card, {
        placeholder:  inputOpt.placeholder || "",
        initialValue: inputOpt.initialValue || "",
        password:     inputOpt.password === true
      });
    }

    const buildResult = (btn, idx) => {
      const value = inputEnabled && input ? String(input.value ?? "") : undefined;
      const res = { button: btn.id || `btn-${idx}`, index: idx };
      if (value !== undefined) res.value = value;
      return res;
    };

    dlgRenderButtons(card, buttons, (btn, idx) => {
      finish(buildResult(btn, idx));
    });

    if (input) {
      const onInputKey = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const firstBtn = buttons[0];
          finish(buildResult(firstBtn, 0));
        }
      };
      input.addEventListener("keydown", onInputKey);
      _addCleanup(() => input.removeEventListener("keydown", onInputKey));
    }

    setTimeout(() => {
      if (input) {
        input.focus();
        try { input.select(); } catch {}
      } else {
        const b = card.querySelector(".paw-dlg-btn");
        if (b) b.focus();
      }
    }, 30);

    return new Promise((resolve) => { _bindResolver(resolve); });
  }

  async function dialog(opt = {}) {
    const mode = opt && opt.mode;
    switch (mode) {
      case "notify":  return dialogNotify(opt);
      case "alert":   return dialogAlert(opt);
      case "confirm": return dialogConfirm(opt);
      case "prompt":  return dialogPrompt(opt);
      case "custom":  return dialogCustom(opt);
      default:
        throw new Error(`dialog: mode không hợp lệ "${mode}" (chỉ dùng: notify, alert, confirm, prompt, custom)`);
    }
  }

  // ============================================================
  // ⭐ v3.112.0 — SCRIPT (content-script fallback)
  // ============================================================
  async function runScript(args = {}) {
    const expression = String(args.expression || "");
    if (!expression.trim()) throw new Error("runScript: thiếu expression");

    let fn;
    try {
      fn = new Function("return (" + expression + ")");
    } catch (e) {
      throw new Error("runScript: biểu thức lỗi cú pháp — " + (e && e.message), { cause: e });
    }

    let out;
    try {
      out = fn();
    } catch (e) {
      throw new Error("runScript: " + (e && e.message ? e.message : String(e)), { cause: e });
    }

    if (args.awaitPromise === false) return out;

    const timeoutMs = Math.max(0, Number(args.timeoutMs) || 0);
    if (timeoutMs > 0) {
      return Promise.race([
        Promise.resolve(out),
        new Promise((_, rej) => setTimeout(
          () => rej(new Error(`runScript timeout ${timeoutMs}ms`)), timeoutMs
        ))
      ]);
    }
    return Promise.resolve(out);
  }

  // ⭐ v3.18.0 — đăng ký cleanup dialog vào namespace registry
  NS.registerCleanup(() => {
    // Cancel dialog active nếu có (khi tab navigate / SW yêu cầu)
    dlgCancelActive();
  });

  // ============================================================
  // EXPOSE
  // ============================================================
  NS.actions = {
    // Web actions
    click, input, select, check, hover, scroll, upload,

    // Wait actions
    waitFor, waitNav, waitAny,

    // Data
    extract,

    // Output
    screenshot,

    // Interaction
    dialog,

    // Script (v3.112.0)
    runScript,

    // ─── Debug utils ───
    __setNativeValue: setNativeValue,
    __dispatchKey: dispatchKey,
    __dispatchKeyCombination: dispatchKeyCombination,
    __dispatchChar: dispatchChar,
    __parseTextMacros: parseTextMacros,
    __KEY_MAP: KEY_MAP,
    __extractMeta: extractMeta,
    __extractTable: extractTable,
    __extractForm: extractForm,
    __extractList: extractList,
    __normalizeWaitAnySelectors: normalizeWaitAnySelectors,
    __resolveElement: resolveElement,

    // v3.14 helpers
    __isElementDisabled: isElementDisabled,
    __checkClickPreCondition: checkClickPreCondition,
    __runWaitAfterClick: runWaitAfterClick,

    // v3.16.0 helpers
    __hoverSimple: hoverSimple,
    __hoverConditional: hoverConditional,
    __hoverSequence: hoverSequence,
    __dispatchHover: dispatchHover,

    __scrollElement: scrollElement,
    __scrollPage: scrollPage,
    __scrollInfinite: scrollInfinite,
    __evalStopCond: evalStopCond,

    __selectByValue: selectByValue,
    __selectByLabel: selectByLabel,
    __selectByOptionIndex: selectByOptionIndex,
    __selectMulti: selectMulti,

    __checkSimple: checkSimple,
    __checkGroup: checkGroup,

    __decodeBase64ToFile: decodeBase64ToFile,
    __readFileFromStorage: readFileFromStorage,
    __guessMime: guessMime,

    // v3.17.0 dialog helpers
    __dialogNotify: dialogNotify,
    __dialogAlert: dialogAlert,
    __dialogConfirm: dialogConfirm,
    __dialogPrompt: dialogPrompt,
    __dialogCustom: dialogCustom,
    __dlgCancelActive: dlgCancelActive
  };

  // ─── Version marker ───
  NS.actions.__actionsVersion = "3.112.0";
})();