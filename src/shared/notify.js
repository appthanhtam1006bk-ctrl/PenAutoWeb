// ============================================================
// PenAutoWeb — notify.js
// Unified notification system for Designer / IDE / Sheet IDE
// API: notify.toast(), notify.banner.show/hide, notify.progress.start/update/stop
//
// ⭐ v3.12.1: Toast dời từ góc phải → CHÍNH GIỮA theo chiều ngang,
//            neo trên (top cố định, động theo banner/progress).
//            Animation đổi từ slide-right → fade + slide-down nhẹ.
// ============================================================

// ============================================================
// CONSTANTS
// ============================================================
const STYLE_ID     = "pawNotifyStyle";
const PROGRESS_ID  = "pawNotifyProgress";
const BANNER_ID    = "pawNotifyBanner";
const TOASTS_ID    = "pawNotifyToasts";

// Base offset (px) cho toast container khi không có progress/banner
const TOAST_BASE_TOP = 24;

const _kIco = (inner) => `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const KIND_ICONS = {
  ok:    _kIco('<path d="M3 8.5l3 3L13 4.5"/>'),
  warn:  _kIco('<path d="M8 2.5L14 13H2z"/><path d="M8 6.5v3M8 11.2v.1"/>'),
  error: _kIco('<path d="M4 4l8 8M12 4l-8 8"/>'),
  info:  _kIco('<circle cx="8" cy="8" r="5.5"/><path d="M8 7v4M8 5.2v.1"/>'),
  busy:  _kIco('<path d="M12.5 8a4.5 4.5 0 11-1.3-3.2"/><path d="M12.5 3v3h-3"/>')
};
const CLOSE_SVG = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>';

// Glyph trạng thái trong NỘI DUNG thông báo → SVG (đồng bộ icon).
const MSG_GLYPHS = { "\u2713": KIND_ICONS.ok, "\u2714": KIND_ICONS.ok, "\u2717": KIND_ICONS.error, "\u2715": KIND_ICONS.error, "\u26A0": KIND_ICONS.warn, "\u2139": KIND_ICONS.info, "\u25CF": KIND_ICONS.info };
const glyphsToSvg = (s) => String(s == null ? "" : s).replace(/[\u2713\u2714\u2717\u2715\u26A0\u2139\u25CF]/g, (ch) => MSG_GLYPHS[ch] || ch);

const KIND_MAP = {
  ok:    { icon: KIND_ICONS.ok,    label: "Thành công" },
  warn:  { icon: KIND_ICONS.warn,  label: "Cảnh báo" },
  error: { icon: KIND_ICONS.error, label: "Lỗi" },
  info:  { icon: KIND_ICONS.info,  label: "Thông tin" },
  busy:  { icon: KIND_ICONS.busy,  label: "Đang xử lý" }
};

const DEFAULT_DURATIONS = {
  ok:    3000,
  info:  3000,
  warn:  5000,
  error: 8000,
  busy:  0      // 0 = không auto-dismiss
};

const MAX_TOASTS = 5;

// ============================================================
// STATE
// ============================================================
let _initialized = false;
let _toastRoot = null;
let _bannerRoot = null;
let _progressRoot = null;
const _toastById = new Map();   // id → element (dedup)
const _toasts = [];             // [element]  (theo thứ tự hiển thị)

// ============================================================
// HELPERS
// ============================================================
function escHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function isVisible(el) {
  return el && !el.hidden && el.style.display !== "none";
}

// ============================================================
// CSS INJECTION (1 lần duy nhất)
// ============================================================
function injectCSS() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
/* ============================================================
   PAW NOTIFY — self-contained styles
   ============================================================ */

/* ---------- Progress bar (top, full width) ---------- */
#${PROGRESS_ID} {
  position: fixed;
  top: 0; left: 0; right: 0;
  z-index: 10003;
  height: 32px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
  background: rgba(15, 23, 42, .94);
  border-bottom: 1px solid rgba(96, 165, 250, .35);
  box-shadow: 0 2px 10px rgba(0, 0, 0, .4);
  font: 11.5px/1 system-ui, "Segoe UI", sans-serif;
  color: #cbd5e1;
  pointer-events: none;
  transition: transform .22s ease-out, opacity .22s ease-out;
  transform: translateY(-100%);
  opacity: 0;
}
#${PROGRESS_ID}.paw-show {
  transform: translateY(0);
  opacity: 1;
}
#${PROGRESS_ID}[hidden] { display: none !important; }

.paw-progress-bar-wrap {
  flex: 1;
  height: 4px;
  background: rgba(255, 255, 255, .08);
  border-radius: 2px;
  overflow: hidden;
  position: relative;
}
.paw-progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #3b82f6, #8b5cf6);
  border-radius: 2px;
  width: 0%;
  transition: width .25s ease-out;
}
.paw-progress-bar.paw-indeterminate {
  width: 30%;
  animation: pawIndet 1.4s ease-in-out infinite;
}
@keyframes pawIndet {
  0%   { transform: translateX(-100%); }
  100% { transform: translateX(400%); }
}
.paw-progress-label {
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
  color: #cbd5e1;
}
.paw-progress-label .paw-pct {
  font-family: ui-monospace, monospace;
  font-weight: 700;
  color: #93c5fd;
  margin-left: 4px;
}

/* ---------- Banner (persistent, dưới top) ---------- */
#${BANNER_ID} {
  position: fixed;
  left: 0; right: 0;
  z-index: 10002;
  padding: 12px 16px;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font: 13px/1.5 system-ui, "Segoe UI", sans-serif;
  border-bottom: 1px solid;
  box-shadow: 0 4px 14px rgba(0, 0, 0, .35);
  transition: transform .22s ease-out, opacity .22s ease-out;
  transform: translateY(-100%);
  opacity: 0;
  pointer-events: auto;
}
#${BANNER_ID}.paw-show {
  transform: translateY(0);
  opacity: 1;
}
#${BANNER_ID}[hidden] { display: none !important; }

#${BANNER_ID}[data-kind="warn"] {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
}
#${BANNER_ID}[data-kind="error"] {
  background: #450a0a;
  border-color: #dc2626;
  color: #fecaca;
}
#${BANNER_ID}[data-kind="info"] {
  background: #172554;
  border-color: #3b82f6;
  color: #dbeafe;
}

#${BANNER_ID} .paw-banner-icon {
  width: 24px; height: 24px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  flex-shrink: 0;
  background: rgba(255, 255, 255, .15);
}
#${BANNER_ID}[data-kind="warn"]  .paw-banner-icon { background: #d97706; color: #fff; }
#${BANNER_ID}[data-kind="error"] .paw-banner-icon { background: #dc2626; color: #fff; }
#${BANNER_ID}[data-kind="info"]  .paw-banner-icon { background: #3b82f6; color: #fff; }

#${BANNER_ID} .paw-banner-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
#${BANNER_ID} .paw-banner-msg {
  font-weight: 500;
  word-break: break-word;
  white-space: pre-wrap;
}
#${BANNER_ID} .paw-banner-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
#${BANNER_ID} .paw-banner-action {
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  padding: 5px 12px;
  border-radius: 5px;
  border: 1px solid rgba(255, 255, 255, .25);
  background: rgba(255, 255, 255, .1);
  color: inherit;
  cursor: pointer;
  transition: background .12s;
}
#${BANNER_ID} .paw-banner-action:hover {
  background: rgba(255, 255, 255, .2);
}
#${BANNER_ID} .paw-banner-action.primary {
  background: #3b82f6;
  border-color: #2563eb;
  color: #fff;
}
#${BANNER_ID} .paw-banner-action.primary:hover { background: #2563eb; }
#${BANNER_ID} .paw-banner-action.danger {
  background: #dc2626;
  border-color: #b91c1c;
  color: #fff;
}
#${BANNER_ID} .paw-banner-action.danger:hover { background: #b91c1c; }

#${BANNER_ID} .paw-banner-close {
  background: transparent;
  border: none;
  color: inherit;
  font-size: 16px;
  cursor: pointer;
  padding: 0 4px;
  opacity: .7;
  transition: opacity .12s;
  flex-shrink: 0;
}
#${BANNER_ID} .paw-banner-close:hover { opacity: 1; }

/* ---------- Toasts (CENTER-HORIZONTAL, anchored TOP) ---------- */
/* ⭐ v3.12.1: dời từ góc phải sang giữa ngang, neo trên cùng */
#${TOASTS_ID} {
  position: fixed;
  top: ${TOAST_BASE_TOP}px;      /* JS sẽ điều chỉnh khi có banner/progress */
  right: 16px;
  left: auto;
  bottom: 16px;
  z-index: 10001;
  display: flex;
  flex-direction: column;
  align-items: flex-end;          /* neo góc TRÊN-PHẢI */
  justify-content: flex-start;
  gap: 8px;
  overflow-y: auto;
  overflow-x: hidden;
  pointer-events: none;
  scrollbar-width: thin;
  transition: top .22s ease-out;
}
#${TOASTS_ID}::-webkit-scrollbar { width: 4px; }
#${TOASTS_ID}::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, .15);
  border-radius: 2px;
}

.paw-toast {
  pointer-events: auto;
  display: grid;
  grid-template-columns: 22px 1fr auto;
  gap: 9px;
  align-items: center;
  width: 340px;
  max-width: calc(100vw - 32px);
  padding: 8px 11px;
  border-radius: 8px;
  border: 1px solid #334155;
  border-left-width: 3px;
  background: #1e293b;
  color: #e2e8f0;
  font: 12px/1.4 system-ui, "Segoe UI", sans-serif;
  box-shadow: 0 8px 22px rgba(0, 0, 0, .45);
  /* ⭐ v3.12.1: animation fade + slide-down nhẹ (từ trên xuống) */
  transform: translateY(-20px) scale(0.96);
  opacity: 0;
  transition: transform .22s cubic-bezier(.16, 1, .3, 1),
              opacity .22s ease-out;
  will-change: transform, opacity;
}
.paw-toast.paw-show {
  transform: translateY(0) scale(1);
  opacity: 1;
}
.paw-toast.paw-hide {
  transform: translateY(-20px) scale(0.96);
  opacity: 0;
  transition-duration: .15s;
}

/* Kind variants — viền trái màu (nền trung tính) */
.paw-toast[data-kind="ok"]    { border-left-color: #22c55e; }
.paw-toast[data-kind="warn"]  { border-left-color: #f59e0b; }
.paw-toast[data-kind="error"] { border-left-color: #ef4444; }
.paw-toast[data-kind="info"]  { border-left-color: #3b82f6; }
.paw-toast[data-kind="busy"]  { border-left-color: #3b82f6; }

.paw-toast-icon {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 12px;
  flex-shrink: 0;
  color: #fff;
}
.paw-toast[data-kind="ok"]    .paw-toast-icon { background: #16a34a; }
.paw-toast[data-kind="warn"]  .paw-toast-icon { background: #d97706; }
.paw-toast[data-kind="error"] .paw-toast-icon { background: #dc2626; }
.paw-toast[data-kind="info"]  .paw-toast-icon { background: #3b82f6; }
.paw-toast[data-kind="busy"]  .paw-toast-icon {
  background: #3b82f6;
  animation: pawSpin 1s linear infinite;
}
.paw-toast-icon svg, .paw-banner-icon svg { width: 13px; height: 13px; display: block; }
.paw-toast-close svg, .paw-banner-close svg { display: block; }
@keyframes pawSpin {
  to { transform: rotate(360deg); }
}

.paw-toast-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.paw-toast-title {
  font-weight: 600;
  color: #fff;
  font-size: 13px;
  word-break: break-word;
  line-height: 1.35;
}
.paw-toast-msg {
  color: #cbd5e1;
  font-size: 12px;
  word-break: break-word;
  line-height: 1.45;
}
.paw-toast-actions {
  display: flex;
  gap: 6px;
  margin-top: 8px;
  flex-wrap: wrap;
}
.paw-toast-action {
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  padding: 5px 12px;
  border-radius: 5px;
  border: 1px solid rgba(255, 255, 255, .18);
  background: rgba(255, 255, 255, .08);
  color: #fff;
  cursor: pointer;
  transition: background .12s;
}
.paw-toast-action:hover { background: rgba(255, 255, 255, .16); }
.paw-toast-action.primary {
  background: #3b82f6;
  border-color: #2563eb;
}
.paw-toast-action.primary:hover { background: #2563eb; }
.paw-toast-action.danger {
  background: #dc2626;
  border-color: #b91c1c;
}
.paw-toast-action.danger:hover { background: #b91c1c; }

.paw-toast-close {
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, .55);
  font-size: 14px;
  cursor: pointer;
  padding: 0 2px;
  line-height: 1;
  transition: color .12s;
  flex-shrink: 0;
  align-self: flex-start;
  margin-top: -2px;
}
.paw-toast-close:hover { color: #fff; }

/* ---------- Light theme (body.theme-light / [data-theme="light"]) ---------- */
body.theme-light .paw-toast,
:root[data-theme="light"] .paw-toast {
  background: #ffffff;
  border-color: #e1dfdd;
  color: #201f1e;
  box-shadow: 0 8px 22px rgba(0, 0, 0, .14), 0 1px 3px rgba(0, 0, 0, .10);
}
body.theme-light .paw-toast-title,
:root[data-theme="light"] .paw-toast-title { color: #201f1e; }
body.theme-light .paw-toast-msg,
:root[data-theme="light"] .paw-toast-msg { color: #605e5c; }
body.theme-light .paw-toast-close,
:root[data-theme="light"] .paw-toast-close { color: #a19f9d; }
body.theme-light .paw-toast-close:hover,
:root[data-theme="light"] .paw-toast-close:hover { color: #201f1e; }
body.theme-light .paw-toast-action,
:root[data-theme="light"] .paw-toast-action { background: #f3f2f1; border-color: #d4d2cf; color: #201f1e; }
body.theme-light .paw-toast-action:hover,
:root[data-theme="light"] .paw-toast-action:hover { background: #e9e8e7; }
`;
  document.head.appendChild(style);
}

// ============================================================
// INIT DOM CONTAINERS
// ============================================================
function ensureInit() {
  if (_initialized) return;
  if (typeof document === "undefined") return;
  if (!document.body) return;

  injectCSS();

  // --- Progress ---
  _progressRoot = document.getElementById(PROGRESS_ID);
  if (!_progressRoot) {
    _progressRoot = document.createElement("div");
    _progressRoot.id = PROGRESS_ID;
    _progressRoot.hidden = true;
    _progressRoot.innerHTML = `
      <div class="paw-progress-bar-wrap">
        <div class="paw-progress-bar"></div>
      </div>
      <div class="paw-progress-label"></div>
    `;
    document.body.appendChild(_progressRoot);
  }

  // --- Banner ---
  _bannerRoot = document.getElementById(BANNER_ID);
  if (!_bannerRoot) {
    _bannerRoot = document.createElement("div");
    _bannerRoot.id = BANNER_ID;
    _bannerRoot.hidden = true;
    document.body.appendChild(_bannerRoot);
  }

  // --- Toasts ---
  _toastRoot = document.getElementById(TOASTS_ID);
  if (!_toastRoot) {
    _toastRoot = document.createElement("div");
    _toastRoot.id = TOASTS_ID;
    document.body.appendChild(_toastRoot);
  }

  // --- Global ESC handler (chỉ đóng khi có đúng 1 toast) ---
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (_toasts.length === 1) {
      dismissToast(_toasts[0]);
    }
  });

  // --- Resize handler để sync vị trí toasts ---
  window.addEventListener("resize", syncToastPosition);

  _initialized = true;
}

// ============================================================
// POSITIONING SYNC
// ============================================================

/**
 * ⭐ v3.12.1: Toast giờ ở giữa-ngang, neo top.
 * Chỉ cần điều chỉnh `top` theo chiều cao của progress bar + banner
 * (khi chúng đang hiển thị).
 *
 * Base offset: TOAST_BASE_TOP (24px)
 *   + progress bar height (nếu hiện)
 *   + banner height + 8px gap (nếu hiện)
 */
function syncToastPosition() {
  if (!_toastRoot) return;
  let top = TOAST_BASE_TOP;
  if (isVisible(_progressRoot)) {
    top += _progressRoot.offsetHeight || 32;
  }
  if (isVisible(_bannerRoot)) {
    top += (_bannerRoot.offsetHeight || 44) + 8;
  }
  _toastRoot.style.top = top + "px";
}

function syncBannerPosition() {
  if (!_bannerRoot) return;
  const offset = isVisible(_progressRoot) ? (_progressRoot.offsetHeight || 32) : 0;
  _bannerRoot.style.top = offset + "px";
}

// ============================================================
// TOAST IMPLEMENTATION
// ============================================================
function dismissToast(el) {
  if (!el || el.dataset.dismissing === "1") return;
  el.dataset.dismissing = "1";

  if (el._timer) {
    clearTimeout(el._timer);
    el._timer = null;
  }
  if (el._id) {
    _toastById.delete(el._id);
  }
  const idx = _toasts.indexOf(el);
  if (idx >= 0) _toasts.splice(idx, 1);

  el.classList.remove("paw-show");
  el.classList.add("paw-hide");

  setTimeout(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
    syncToastPosition();
  }, 220);
}

function startToastTimer(el, duration) {
  el._remaining = duration;
  el._startedAt = Date.now();
  el._timer = setTimeout(() => dismissToast(el), duration);
}

function pauseToastTimer(el) {
  if (!el._timer) return;
  clearTimeout(el._timer);
  el._timer = null;
  el._remaining -= (Date.now() - el._startedAt);
  if (el._remaining < 0) el._remaining = 0;
}

function resumeToastTimer(el) {
  if (el._timer) return;
  if (el._remaining <= 0) {
    dismissToast(el);
    return;
  }
  el._startedAt = Date.now();
  el._timer = setTimeout(() => dismissToast(el), el._remaining);
}

function renderToastBody(title, message, actions) {
  let html = "";
  if (title) html += `<div class="paw-toast-title">${escHtml(title)}</div>`;
  if (message) html += `<div class="paw-toast-msg">${glyphsToSvg(escHtml(message))}</div>`;
  if (Array.isArray(actions) && actions.length) {
    html += `<div class="paw-toast-actions">`;
    for (let i = 0; i < actions.length; i++) {
      const a = actions[i];
      const variant = a.variant === "primary" ? " primary"
                    : a.variant === "danger"  ? " danger"
                    : "";
      html += `<button class="paw-toast-action${variant}" data-paw-action="${i}">${escHtml(a.label || "OK")}</button>`;
    }
    html += `</div>`;
  }
  return html;
}

function createToast(kind, title, message, opts = {}) {
  const meta = KIND_MAP[kind] || KIND_MAP.info;

  // --- Dedup ---
  if (opts.id) {
    const existing = _toastById.get(opts.id);
    if (existing) dismissToast(existing);
  }

  // --- Max toasts ---
  while (_toasts.length >= MAX_TOASTS) {
    dismissToast(_toasts[0]);
  }

  // --- Create element ---
  const el = document.createElement("div");
  el.className = "paw-toast";
  el.dataset.kind = kind;
  if (opts.id) {
    el._id = opts.id;
    _toastById.set(opts.id, el);
  }

  const icon = opts.icon != null ? opts.icon : meta.icon;
  const bodyHtml = renderToastBody(title, message, opts.actions);

  el.innerHTML = `
    <div class="paw-toast-icon">${icon}</div>
    <div class="paw-toast-body">${bodyHtml}</div>
    <button class="paw-toast-close" title="Đóng (ESC)">${CLOSE_SVG}</button>
  `;

  // --- Close button ---
  el.querySelector(".paw-toast-close").addEventListener("click", (e) => {
    e.stopPropagation();
    dismissToast(el);
  });

  // --- Action buttons ---
  if (Array.isArray(opts.actions) && opts.actions.length) {
    const dismissApi = { dismiss: () => dismissToast(el) };
    el.querySelectorAll("[data-paw-action]").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.dataset.pawAction, 10);
        const action = opts.actions[idx];
        try { action.onClick && action.onClick(dismissApi); } catch {}
        dismissToast(el);
      });
    });
  }

  // --- Hover pause/resume ---
  el.addEventListener("mouseenter", () => pauseToastTimer(el));
  el.addEventListener("mouseleave", () => resumeToastTimer(el));

  // --- Append + animate in ---
  _toastRoot.appendChild(el);
  _toasts.push(el);

  // Force reflow để transition chạy
  void el.offsetWidth;
  el.classList.add("paw-show");

  // --- Timer ---
  const duration = opts.duration != null
    ? opts.duration
    : (DEFAULT_DURATIONS[kind] ?? 3000);

  if (duration > 0) {
    startToastTimer(el, duration);
  }

  syncToastPosition();

  return { dismiss: () => dismissToast(el) };
}

// ============================================================
// BANNER IMPLEMENTATION
// ============================================================
function showBanner(kind, message, opts = {}) {
  ensureInit();
  if (!_bannerRoot) return;

  const meta = KIND_MAP[kind] || KIND_MAP.warn;
  const dismissible = opts.dismissible !== false;

  _bannerRoot.dataset.kind = kind;
  _bannerRoot.innerHTML = `
    <div class="paw-banner-icon">${opts.icon != null ? opts.icon : meta.icon}</div>
    <div class="paw-banner-body">
      <div class="paw-banner-msg">${glyphsToSvg(escHtml(message || ""))}</div>
      ${Array.isArray(opts.actions) && opts.actions.length
        ? `<div class="paw-banner-actions">
            ${opts.actions.map((a, i) => {
              const variant = a.variant === "primary" ? " primary"
                            : a.variant === "danger"  ? " danger"
                            : "";
              return `<button class="paw-banner-action${variant}" data-paw-banner-action="${i}">${escHtml(a.label || "OK")}</button>`;
            }).join("")}
          </div>`
        : ""}
    </div>
    ${dismissible ? `<button class="paw-banner-close" title="Đóng">${CLOSE_SVG}</button>` : ""}
  `;

  // Bind action buttons
  if (Array.isArray(opts.actions) && opts.actions.length) {
    _bannerRoot.querySelectorAll("[data-paw-banner-action]").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.pawBannerAction, 10);
        const action = opts.actions[idx];
        try { action.onClick && action.onClick(); } catch {}
        if (action.autoClose !== false) {
          hideBanner();
        }
      });
    });
  }

  // Bind close
  const closeBtn = _bannerRoot.querySelector(".paw-banner-close");
  if (closeBtn) {
    closeBtn.addEventListener("click", () => hideBanner());
  }

  // Show
  _bannerRoot.hidden = false;
  _bannerRoot.classList.remove("paw-show");
  // Force reflow
  void _bannerRoot.offsetWidth;
  _bannerRoot.classList.add("paw-show");

  // Sync positions
  requestAnimationFrame(() => {
    syncBannerPosition();
    syncToastPosition();
  });

  if (opts.id) _bannerRoot._id = opts.id;
}

function hideBanner() {
  if (!_bannerRoot || _bannerRoot.hidden) return;
  _bannerRoot.classList.remove("paw-show");
  setTimeout(() => {
    _bannerRoot.hidden = true;
    _bannerRoot.innerHTML = "";
    syncToastPosition();
  }, 220);
}

function isBannerVisible() {
  return isVisible(_bannerRoot);
}

// ============================================================
// PROGRESS IMPLEMENTATION
// ============================================================
function startProgress(message) {
  ensureInit();
  if (!_progressRoot) return;

  const bar = _progressRoot.querySelector(".paw-progress-bar");
  const label = _progressRoot.querySelector(".paw-progress-label");

  bar.classList.add("paw-indeterminate");
  bar.style.width = "";
  label.textContent = message || "";

  _progressRoot.hidden = false;
  _progressRoot.classList.remove("paw-show");
  void _progressRoot.offsetWidth;
  _progressRoot.classList.add("paw-show");

  requestAnimationFrame(() => {
    syncBannerPosition();
    syncToastPosition();
  });
}

function updateProgress(pct, message) {
  ensureInit();
  if (!_progressRoot) return;

  const bar = _progressRoot.querySelector(".paw-progress-bar");
  const label = _progressRoot.querySelector(".paw-progress-label");

  // Chuyển từ indeterminate → determinate
  bar.classList.remove("paw-indeterminate");

  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  bar.style.width = p + "%";

  let html = escHtml(message || "");
  html += ` <span class="paw-pct">${Math.round(p)}%</span>`;
  label.innerHTML = html;

  // Nếu progress chưa show (chưa gọi start), show luôn
  if (_progressRoot.hidden) {
    _progressRoot.hidden = false;
    _progressRoot.classList.remove("paw-show");
    void _progressRoot.offsetWidth;
    _progressRoot.classList.add("paw-show");
    requestAnimationFrame(() => {
      syncBannerPosition();
      syncToastPosition();
    });
  }
}

function stopProgress() {
  if (!_progressRoot) return;
  _progressRoot.classList.remove("paw-show");
  setTimeout(() => {
    _progressRoot.hidden = true;
    const bar = _progressRoot.querySelector(".paw-progress-bar");
    const label = _progressRoot.querySelector(".paw-progress-label");
    if (bar) { bar.classList.remove("paw-indeterminate"); bar.style.width = "0%"; }
    if (label) label.textContent = "";
    syncBannerPosition();
    syncToastPosition();
  }, 220);
}

// ============================================================
// PUBLIC API
// ============================================================
export const notify = {
  /** Khởi tạo CSS + DOM container (idempotent). Tự gọi khi cần. */
  init() {
    ensureInit();
  },

  /**
   * Hiển thị toast (transient, giữa-ngang neo trên).
   *
   * @param {string} kind       — "ok" | "warn" | "error" | "info" | "busy"
   * @param {string} title      — Tiêu đề ngắn (có thể null)
   * @param {string} [message]  - Nội dung chi tiết (có thể null)
   * @param {Object<string, any>} [opts]     - Tùy chọn:
   *     · duration?: number     — ms, override default (0 = không tự đóng)
   *     · id?: string           — dedup key (toast cũ cùng id sẽ bị thay)
   *     · icon?: string         — icon override
   *     · actions?: Array<{     — nút hành động
   *         label: string,
   *         onClick?: (api: { dismiss: () => void }) => void,
   *         variant?: "primary" | "danger"
   *       }>
   * @returns {{ dismiss: () => void }} — API để đóng toast chủ động
   */
  toast(kind, title, message, opts) {
    ensureInit();
    if (!_initialized) return { dismiss: () => {} };
    return createToast(kind, title, message, opts || {});
  },

  /** Banner — persistent, dismiss thủ công */
  banner: {
    /**
     * @param {string} kind      — "warn" | "error" | "info"
     * @param {string} message   — Nội dung
     * @param {Object<string, any>} [opts]
     *     · id?: string
     *     · icon?: string
     *     · dismissible?: boolean (default true)
     *     · actions?: Array<{
     *         label: string,
     *         onClick?: () => void,
     *         variant?: "primary" | "danger",
     *         autoClose?: boolean   (default true)
     *       }>
     */
    show(kind, message, opts) {
      showBanner(kind, message, opts || {});
    },
    hide() {
      hideBanner();
    },
    isVisible() {
      return isBannerVisible();
    }
  },

  /** Progress — thanh bar ở top */
  progress: {
    /**
     * Bắt đầu indeterminate progress.
     * @param {string} [message]
     */
    start(message) {
      startProgress(message);
    },
    /**
     * Cập nhật determinate progress.
     * @param {number} pct       — 0..100
     * @param {string} [message]
     */
    update(pct, message) {
      updateProgress(pct, message);
    },
    /** Ẩn progress. */
    stop() {
      stopProgress();
    }
  }
};