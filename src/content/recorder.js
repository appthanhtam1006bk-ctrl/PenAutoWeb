// ============================================================
// PenAutoWeb — content/recorder.js
// ⭐ v3.101.0 — Recorder: bắt thao tác người dùng thành sự kiện
//   · fingerprint(el) — element → {id, ariaLabel, text, tag,
//     inputType, cssPath} (cssPath = chuỗi nth-of-type độc nhất)
//   · start()/stop() — cài/gỡ listener capture (click, dblclick,
//     contextmenu, input, change, keydown Enter)
//   · Event → chrome.runtime.sendMessage({type: "paw.rec.event"})
//     → SW lưu phiên ghi; designer gọi eventsToSteps (core) để
//     chuyển thành steps. KHÔNG build selector ở đây — giữ 1
//     nguồn conversion duy nhất trong core/recorder/convert.js.
//   · Bảo mật: input type=password → value "***" + extra.sensitive
//     (không ghi plaintext — thay bằng {{ vault() }} sau).
// ============================================================
(function () {
  const NS = window.__PenAutoWeb;
  if (!NS) return;
  if (NS.recorder) return;

  const REC_EVENT = "paw.rec.event"; // đồng bộ MSG.REC_EVENT (constants.js)
  const TEXT_MAX = 80;
  const CSS_PATH_MAX_DEPTH = 8;

  // ============================================================
  // FINGERPRINT
  // ============================================================
  function nthOfType(el) {
    const parent = el.parentElement;
    if (!parent) return el.tagName.toLowerCase();
    let n = 0;
    for (const child of parent.children) {
      if (child.tagName === el.tagName) n++;
      if (child === el) break;
    }
    return el.tagName.toLowerCase() + ":nth-of-type(" + n + ")";
  }

  function cssPath(el) {
    const parts = [];
    let cur = el;
    for (let i = 0; cur && cur !== document.documentElement && i < CSS_PATH_MAX_DEPTH; i++) {
      parts.unshift(nthOfType(cur));
      cur = cur.parentElement;
    }
    return parts.join(" > ");
  }

  function ownText(el) {
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return "";
    const hasChildElement = Array.from(el.children).length > 0;
    if (hasChildElement) return "";
    try {
      const t = (el.innerText || "").trim();
      return t.length <= TEXT_MAX ? t : "";
    } catch { return ""; }
  }

  function fingerprint(el) {
    if (!el || el.nodeType !== 1) return null;
    return {
      id: el.id || "",
      ariaLabel: el.getAttribute && (el.getAttribute("aria-label") || ""),
      text: ownText(el),
      tag: el.tagName || "",
      inputType: el.type || "",
      cssPath: cssPath(el)
    };
  }

  // ============================================================
  // LISTENERS (capture — chạy trước handler của trang)
  // ============================================================
  const INPUT_DEBOUNCE_MS = 200;
  const ENTER_WINDOW_MS = 1500;
  const DBLCLICK_SUPPRESS_MS = 350;

  let active = false;
  let suppressClickUntil = 0;
  const inputTimers = new WeakMap();   // element → timeoutId
  const pendingValues = new WeakMap(); // element → {value, pressEnter}
  const pendingEls = new Set();        // element có input chưa gửi (để flush khi stop)
  const enterAt = new WeakMap();       // element → ts Enter cuối

  function send(ev) {
    try {
      chrome.runtime.sendMessage({ type: REC_EVENT, ...ev, url: location.href, ts: Date.now() });
    } catch { /* SW ngủ/đóng — bỏ qua */ }
  }

  function takePending(el) {
    const timer = inputTimers.get(el);
    if (timer) { clearTimeout(timer); inputTimers.delete(el); }
    const pending = pendingValues.get(el);
    pendingValues.delete(el);
    pendingEls.delete(el);
    if (!pending || pending.value == null) return null;
    const fp = fingerprint(el);
    if (!fp) return null;
    const sensitive = (el.type || "").toLowerCase() === "password";
    return {
      kind: "input",
      fp,
      value: sensitive ? "***" : pending.value,
      extra: { pressEnter: !!pending.pressEnter, sensitive }
    };
  }

  function emitInput(el) {
    const ev = takePending(el);
    if (ev) send(ev);
  }

  function scheduleInput(el) {
    const prev = inputTimers.get(el);
    if (prev) clearTimeout(prev);
    inputTimers.set(el, setTimeout(() => emitInput(el), INPUT_DEBOUNCE_MS));
  }

  function isTypable(el) {
    const tag = el.tagName;
    if (tag !== "INPUT" && tag !== "TEXTAREA") return false;
    const t = (el.type || "text").toLowerCase();
    return !["checkbox", "radio", "file", "button", "submit", "reset", "image"].includes(t);
  }

  function onKeydown(e) {
    if (e.key !== "Enter") return;
    const el = e.target;
    if (!el || !isTypable(el)) return;
    enterAt.set(el, Date.now());
  }

  function onClick(e) {
    if (Date.now() < suppressClickUntil) return;
    if (e.detail > 1) return; // dblclick handler lo
    const el = e.target;
    if (!el || el.nodeType !== 1) return;
    const fp = fingerprint(el);
    if (!fp) return;
    send({ kind: "click", fp, value: "", extra: { button: "left", clickCount: 1 } });
  }

  function onDblclick(e) {
    suppressClickUntil = Date.now() + DBLCLICK_SUPPRESS_MS;
    const el = e.target;
    if (!el || el.nodeType !== 1) return;
    const fp = fingerprint(el);
    if (!fp) return;
    send({ kind: "click", fp, value: "", extra: { button: "left", clickCount: 2 } });
  }

  function onContextmenu(e) {
    const el = e.target;
    if (!el || el.nodeType !== 1) return;
    const fp = fingerprint(el);
    if (!fp) return;
    send({ kind: "click", fp, value: "", extra: { button: "right", clickCount: 1 } });
  }

  function onInput(e) {
    const el = e.target;
    if (!el || !isTypable(el)) return;
    const prev = pendingValues.get(el) || { value: "", pressEnter: false };
    prev.value = el.value == null ? "" : String(el.value);
    const enterTs = enterAt.get(el) || 0;
    if (Date.now() - enterTs < ENTER_WINDOW_MS) {
      prev.pressEnter = true;
      enterAt.delete(el);
    }
    pendingValues.set(el, prev);
    pendingEls.add(el);
    scheduleInput(el);
  }

  function onChange(e) {
    const el = e.target;
    if (!el || el.nodeType !== 1) return;
    const t = (el.type || "").toLowerCase();
    const tag = el.tagName;

    if (t === "checkbox" || t === "radio") {
      const fp = fingerprint(el);
      if (!fp) return;
      send({
        kind: "check", fp, value: "",
        extra: { action: el.checked ? "check" : "uncheck" }
      });
      return;
    }

    if (tag === "SELECT") {
      const fp = fingerprint(el);
      if (!fp) return;
      const opt = el.options && el.options[el.selectedIndex];
      const label = opt ? ((opt.text || opt.value || "").trim()) : "";
      send({ kind: "change", fp, value: label, extra: {} });
    }
  }

  function install() {
    if (active) return;
    document.addEventListener("click", onClick, true);
    document.addEventListener("dblclick", onDblclick, true);
    document.addEventListener("contextmenu", onContextmenu, true);
    document.addEventListener("input", onInput, true);
    document.addEventListener("change", onChange, true);
    document.addEventListener("keydown", onKeydown, true);
    active = true;
  }

  function uninstall() {
    if (!active) return;
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("dblclick", onDblclick, true);
    document.removeEventListener("contextmenu", onContextmenu, true);
    document.removeEventListener("input", onInput, true);
    document.removeEventListener("change", onChange, true);
    document.removeEventListener("keydown", onKeydown, true);
    active = false;
    // WeakMap tự GC — không cần dọn thủ công
  }

  function start() {
    install();
    return { recording: true };
  }

  function stop() {
    uninstall();
    // ⭐ v3.108: flush input còn trong debounce — Dừng ngay sau khi gõ
    // không còn mất giá trị cuối (trả về cho SW, không gửi riêng).
    const flushed = [];
    for (const el of Array.from(pendingEls)) {
      const ev = takePending(el);
      if (ev) flushed.push({ ...ev, url: location.href, ts: Date.now() });
    }
    return { recording: false, flushed };
  }

  function state() {
    return { recording: active };
  }

  NS.recorder = {
    fingerprint,
    cssPath,
    start,
    stop,
    state,
    isRecording: () => active
  };
})();
