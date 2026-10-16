// ============================================================
// PenAutoWeb — Panel: navigate (master)
// ⭐ v3.16.0: 3 mode — simple / relative / history
//             + NESTED structure: b.params.simple / .relative / .history
//             + Shared waitAfter (top-level) — giống click conditional
//             + Mode simple:   URL đầy đủ + waitUntil
//             + Mode relative: base + path (resolve từ base/origin)
//                              + live resolve preview
//             + Mode history:  back / forward / reload / reloadHard
//                              + button grid 4 actions
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  NAVIGATE_MODES,
  NAVIGATE_HISTORY_ACTIONS,
  NAVIGATE_SIMPLE_DEFAULTS,
  NAVIGATE_RELATIVE_DEFAULTS,
  NAVIGATE_HISTORY_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// WAIT-AFTER KINDS (shared với click conditional)
// ============================================================
const WAIT_AFTER_KINDS = [
  { value: "none",    label: "Không chờ",      icon: "∅" },
  { value: "time",    label: "Thời gian (ms)", icon: "⏱" },
  { value: "element", label: "Element",        icon: "⏳" },
  { value: "nav",     label: "Page load",      icon: "🚦" },
  { value: "net",     label: "Request HTTP",   icon: "📡" }
];

const WAIT_AFTER_STATES = [
  { value: "visible",  label: "Hiển thị" },
  { value: "attached", label: "Trong DOM" },
  { value: "hidden",   label: "Ẩn" },
  { value: "detached", label: "Mất khỏi DOM" }
];

const WAIT_AFTER_NAV_STATES = [
  { value: "load",             label: "load" },
  { value: "domcontentloaded", label: "domcontentloaded" },
  { value: "networkidle",      label: "networkidle" }
];

const WAIT_AFTER_NET_METHODS = ["any", "GET", "POST", "PUT", "DELETE", "PATCH"];

const WAIT_UNTIL_OPTIONS = [
  { value: "load",             label: "load (đầy đủ resource)" },
  { value: "domcontentloaded", label: "domcontentloaded (DOM sẵn sàng)" },
  { value: "networkidle",      label: "networkidle (network im lặng)" }
];

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ điều hướng:\n\n" +
        "• URL        — Điều hướng tới URL đầy đủ\n" +
        "               VD: https://example.com/login\n\n" +
        "• Tương đối  — Resolve URL từ base + path\n" +
        "               VD: base=origin, path=/login\n\n" +
        "• History    — Điều khiển lịch sử tab\n" +
        "               back / forward / reload / hard reload\n\n" +
        "Mỗi mode có config riêng — đổi mode không ghi đè.",

  // ─── Simple mode ───────────────────────────────────────────
  simple_url: "URL đầy đủ (bao gồm protocol).\n\n" +
              "Hỗ trợ biểu thức {{ }}.\n\n" +
              "VD:\n" +
              "  https://example.com/login\n" +
              "  {{ baseUrl }}/dashboard\n" +
              "  https://{{ host }}/search?q={{ keyword }}",

  simple_waitUntil: "Trạng thái page cần chờ sau khi navigate:\n\n" +
                    "• load             — Đầy đủ resource (ảnh, css, js)\n" +
                    "• domcontentloaded — DOM sẵn sàng (nhanh hơn)\n" +
                    "• networkidle      — Network im lặng (chậm nhất, an toàn nhất)\n\n" +
                    "Mặc định: load",

  // ─── Relative mode ─────────────────────────────────────────
  relative_base: "URL gốc (base) để resolve path.\n\n" +
                 "Để trống → dùng location.origin của tab hiện tại.\n" +
                 "Hỗ trợ biểu thức {{ }}.\n\n" +
                 "VD: https://example.com\n" +
                 "    {{ apiBase }}",

  relative_path: "Đường dẫn tương đối (không có protocol).\n\n" +
                 "Hỗ trợ biểu thức {{ }}.\n" +
                 "Kết quả = new URL(path, base).toString()\n\n" +
                 "VD: /login\n" +
                 "    dashboard/123\n" +
                 "    ?tab=settings",

  relative_waitUntil: "Trạng thái page cần chờ sau khi navigate.\n\n" +
                      "Xem tooltip của mode URL để biết chi tiết.",

  // ─── History mode ──────────────────────────────────────────
  history_action: "Hành động lịch sử:\n\n" +
                  "• back       — Quay lại trang trước (history.back)\n" +
                  "• forward    — Tiến tới trang sau (history.forward)\n" +
                  "• reload     — Tải lại trang (giữ cache)\n" +
                  "• reloadHard — Tải lại + xóa cache (hard reload)",

  // ─── Shared waitAfter ──────────────────────────────────────
  waitAfter_kind: "Loại chờ THÊM sau khi navigate xong.\n\n" +
                  "Khác với waitUntil — waitUntil là sự kiện\n" +
                  "load của navigation chính, còn waitAfter là\n" +
                  "chờ phụ thêm (VD: chờ API, chờ element, …).\n\n" +
                  "• Không      — Không chờ thêm\n" +
                  "• Thời gian  — Chờ N ms\n" +
                  "• Element    — Chờ element xuất hiện\n" +
                  "• Page load  — Chờ page load lại lần nữa\n" +
                  "• Request    — Chờ request HTTP",

  waitAfter_time: "Số mili-giây cần chờ.\nVD: 500, 1000, 2000",
  waitAfter_selector: "Selector element cần chờ xuất hiện.",
  waitAfter_state: "Trạng thái element cần chờ:\n" +
                   "• Hiển thị · Trong DOM · Ẩn · Mất khỏi DOM",
  waitAfter_waitUntil: "Trạng thái page cần chờ:\n" +
                       "• load · domcontentloaded · networkidle",
  waitAfter_urlPattern: "Pattern URL của request cần chờ (regex).\nVD: api/orders",
  waitAfter_method: "Method HTTP của request cần chờ.",

  // ─── Preview ───────────────────────────────────────────────
  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const NAV_CSS = /* css */ `
.nav-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.nav-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.nav-mode-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.nav-mode-btn {
  font: inherit;
  padding: 10px 6px;
  border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel);
  color: var(--text-2);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none;
  min-width: 0;
  text-align: center;
}
.nav-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.nav-mode-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.nav-mode-btn-icon { font-size: 18px; line-height: 1; }
.nav-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.nav-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.nav-mode-btn.active .nav-mode-btn-desc { color: #93c5fd; }

.nav-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.nav-section:last-child { margin-bottom: 0; }
.nav-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.nav-section-title .nav-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.nav-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.nav-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.nav-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.nav-field {
  display: flex; flex-direction: column; gap: 4px;
}
.nav-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.nav-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.nav-field .nav-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.nav-field input[type=text],
.nav-field input[type=number],
.nav-field select {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.nav-field input[data-nav-field="url"],
.nav-field input[data-nav-field="base"],
.nav-field input[data-nav-field="path"],
.nav-field input[data-nav-field="selector"],
.nav-field input[data-nav-field="urlPattern"] {
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
}
.nav-field input:focus,
.nav-field select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.nav-field input::placeholder { color: var(--text-4); font-style: italic; }

.nav-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}

/* ---- Resolve preview (relative mode) ---- */
.nav-resolve-preview {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-3);
  word-break: break-all;
}
.nav-resolve-preview .nav-resolve-arrow {
  color: var(--accent-blue);
  font-weight: 700;
  flex-shrink: 0;
}
.nav-resolve-preview .nav-resolve-value {
  flex: 1;
  min-width: 0;
  color: var(--accent-blue);
}
.nav-resolve-preview .nav-resolve-value.warn {
  color: var(--accent-amber);
  font-style: italic;
}
.nav-resolve-preview .nav-resolve-value.empty {
  color: var(--text-4);
  font-style: italic;
}

/* ---- History action button grid ---- */
.nav-hist-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.nav-hist-btn {
  font: inherit;
  padding: 10px 6px;
  border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel);
  color: var(--text-2);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none;
  min-width: 0;
  text-align: center;
}
.nav-hist-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.nav-hist-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.nav-hist-icon { font-size: 16px; line-height: 1; }
.nav-hist-label { font-size: 10.5px; white-space: nowrap; }

/* ---- Preview ---- */
.nav-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.nav-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.nav-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.nav-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.nav-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.nav-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.nav-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.nav-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.nav-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.nav-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.nav-preview-code {
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  font-size: 11px; white-space: pre-wrap;
  word-break: break-word;
  max-height: 240px; overflow-y: auto;
  color: var(--accent-blue);
}

@media (max-width: 1000px) {
  .nav-mode-grid { grid-template-columns: 1fr; }
  .nav-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .nav-grid-2 { grid-template-columns: 1fr; }
  .nav-hist-grid { grid-template-columns: repeat(2, 1fr); }
  .nav-hist-btn { flex-direction: row; justify-content: center; padding: 8px 10px; }
}
`;

injectCss("paw-panel-navigate", NAV_CSS);

// ============================================================
// HELPERS
// ============================================================
/** @param {string} id @returns {any} */

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const tip = (text) => `<span class="pf-tip" data-tip="${esc(text)}">?</span>`;

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return NAVIGATE_MODES.some(x => x.value === m) ? m : "simple";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "simple")        b.params.simple   = JSON.parse(JSON.stringify(NAVIGATE_SIMPLE_DEFAULTS));
    else if (mode === "relative") b.params.relative = JSON.parse(JSON.stringify(NAVIGATE_RELATIVE_DEFAULTS));
    else if (mode === "history")  b.params.history  = JSON.parse(JSON.stringify(NAVIGATE_HISTORY_DEFAULTS));
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getHistoryAction(b) {
  const sub = getSub(b, "history");
  const validValues = NAVIGATE_HISTORY_ACTIONS.map(x => x.value);
  return validValues.includes(sub.action) ? sub.action : "back";
}

function getWaitAfter(b) {
  if (!b.params) b.params = {};
  if (!b.params.waitAfter || typeof b.params.waitAfter !== "object" || Array.isArray(b.params.waitAfter)) {
    b.params.waitAfter = {
      kind: "none", time: 0, selector: "", state: "visible",
      waitUntil: "load", urlPattern: "", method: "any"
    };
  }
  return b.params.waitAfter;
}

// ============================================================
// RELATIVE PREVIEW RESOLVER (best-effort, không eval {{ }})
// ============================================================
function resolveRelativePreview(base, path) {
  const b = String(base || "").trim();
  const p = String(path || "").trim();

  if (!b && !p) return { ok: false, empty: true, text: "(chưa có base hoặc path)" };
  if (b.includes("{{") || p.includes("{{")) {
    return { ok: false, warn: true, text: "(có {{ }} — sẽ evaluate khi chạy)" };
  }
  if (!p) return { ok: false, empty: true, text: "(thiếu path)" };

  const effectiveBase = b || "https://current-origin";
  try {
    const resolved = new URL(p, effectiveBase).toString();
    return {
      ok: true,
      text: resolved,
      usesOrigin: !b
    };
  } catch (e) {
    return { ok: false, warn: true, text: `(không resolve được — ${e.message})` };
  }
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderNavigatePanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "simple"   ? renderSimpleMode(b)   : ""}
    ${mode === "relative" ? renderRelativeMode(b) : ""}
    ${mode === "history"  ? renderHistoryMode(b)  : ""}
    ${renderWaitAfterSection(b)}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = NAVIGATE_MODES.map(m => `
    <button type="button"
            class="nav-mode-btn${m.value === currentMode ? " active" : ""}"
            data-nav-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="nav-mode-btn-icon">${m.icon}</span>
      <span class="nav-mode-btn-label">${esc(m.label)}</span>
      <span class="nav-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="nav-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = NAVIGATE_MODES.find(m => m.value === mode) || NAVIGATE_MODES[0];
  return `<div class="nav-actions-bar">
    ${tip(TIP.mode)}
    <span class="nav-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — SIMPLE MODE
// ============================================================
function renderSimpleMode(b) {
  const sub = getSub(b, "simple");
  const url = sub.url != null ? String(sub.url) : "";
  const waitUntil = sub.waitUntil || "load";

  const waitUntilOpts = WAIT_UNTIL_OPTIONS.map(x =>
    `<option value="${esc(x.value)}" ${x.value === waitUntil ? "selected" : ""}>${esc(x.label)}</option>`
  ).join("");

  return `
    <div class="nav-hint-box info">
      ⓘ Config riêng cho mode <b>URL</b> — không ảnh hưởng mode khác.
    </div>

    <div class="nav-section">
      <div class="nav-section-title">🔗 URL đầy đủ</div>

      <div class="nav-field">
        <div class="pf-label-row">
          <label>URL <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.simple_url)}
        </div>
        <input type="text" data-nav-field="url"
               value="${esc(url)}"
               placeholder="https://example.com/login  hoặc  {{ baseUrl }}/login"
               spellcheck="false">
        <div class="nav-hint">
          Bao gồm protocol (<code>https://</code>). Hỗ trợ <code>{{ }}</code>.
        </div>
      </div>

      <div class="nav-field">
        <div class="pf-label-row">
          <label>Chờ đến khi</label>
          ${tip(TIP.simple_waitUntil)}
        </div>
        <select data-nav-field="waitUntil">${waitUntilOpts}</select>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — RELATIVE MODE
// ============================================================
function renderRelativeMode(b) {
  const sub = getSub(b, "relative");
  const base = sub.base != null ? String(sub.base) : "";
  const path = sub.path != null ? String(sub.path) : "";
  const waitUntil = sub.waitUntil || "load";

  const waitUntilOpts = WAIT_UNTIL_OPTIONS.map(x =>
    `<option value="${esc(x.value)}" ${x.value === waitUntil ? "selected" : ""}>${esc(x.label)}</option>`
  ).join("");

  const resolved = resolveRelativePreview(base, path);
  const resolvedCls = resolved.ok ? "" : (resolved.warn ? "warn" : "empty");
  const resolvedText = resolved.ok
    ? resolved.text + (resolved.usesOrigin ? "  (dùng current origin)" : "")
    : resolved.text;

  return `
    <div class="nav-hint-box info">
      ⓘ Config riêng cho mode <b>Tương đối</b> — không ảnh hưởng mode khác.<br>
      Resolve theo công thức: <code>new URL(path, base).toString()</code>.
    </div>

    <div class="nav-section">
      <div class="nav-section-title">🔀 URL tương đối</div>

      <div class="nav-field">
        <div class="pf-label-row">
          <label>Base URL</label>
          ${tip(TIP.relative_base)}
        </div>
        <input type="text" data-nav-field="base"
               value="${esc(base)}"
               placeholder="(để trống = location.origin)"
               spellcheck="false">
        <div class="nav-hint">
          Để trống → dùng <code>location.origin</code> của tab hiện tại.
        </div>
      </div>

      <div class="nav-field">
        <div class="pf-label-row">
          <label>Path <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.relative_path)}
        </div>
        <input type="text" data-nav-field="path"
               value="${esc(path)}"
               placeholder="VD: /login  hoặc  dashboard/123  hoặc  ?tab=settings"
               spellcheck="false">
      </div>

      <div class="nav-resolve-preview">
        <span class="nav-resolve-arrow">→</span>
        <span class="nav-resolve-value ${resolvedCls}">${esc(resolvedText)}</span>
      </div>

      <div class="nav-field">
        <div class="pf-label-row">
          <label>Chờ đến khi</label>
          ${tip(TIP.relative_waitUntil)}
        </div>
        <select data-nav-field="waitUntil">${waitUntilOpts}</select>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — HISTORY MODE
// ============================================================
function renderHistoryMode(b) {
  const current = getHistoryAction(b);
  const grid = NAVIGATE_HISTORY_ACTIONS.map(a => `
    <button type="button"
            class="nav-hist-btn${a.value === current ? " active" : ""}"
            data-nav-hist="${esc(a.value)}"
            title="${esc(a.label)}">
      <span class="nav-hist-icon">${a.icon}</span>
      <span class="nav-hist-label">${esc(a.label)}</span>
    </button>
  `).join("");

  return `
    <div class="nav-hint-box info">
      ⓘ Config riêng cho mode <b>History</b> — không ảnh hưởng mode khác.<br>
      Điều khiển lịch sử tab — không cần URL.
    </div>

    <div class="nav-section">
      <div class="nav-section-title">⬅️ Hành động lịch sử</div>

      <div class="nav-field">
        <div class="pf-label-row">
          <label>Action <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.history_action)}
        </div>
        <div class="nav-hist-grid">${grid}</div>
      </div>

      <div class="nav-hint-box">
        <b>back</b> — <code>history.back()</code> · tương đương nút ← trên browser<br>
        <b>forward</b> — <code>history.forward()</code> · tương đương nút →<br>
        <b>reload</b> — <code>location.reload()</code> · giữ cache<br>
        <b>reloadHard</b> — <code>location.reload(true)</code> · xóa cache (Ctrl+Shift+R)
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — WAIT-AFTER SHARED SECTION
// ============================================================
function renderWaitAfterSection(b) {
  const wait = getWaitAfter(b);
  const kind = wait.kind || "none";

  const kindOpts = WAIT_AFTER_KINDS.map(x =>
    `<option value="${esc(x.value)}" ${x.value === kind ? "selected" : ""}>${x.icon} ${esc(x.label)}</option>`
  ).join("");

  let subFieldsHtml = "";

  if (kind === "time") {
    const time = Math.max(0, Number(wait.time) || 0);
    subFieldsHtml = `
      <div class="nav-field">
        <div class="pf-label-row"><label>Thời gian (ms)</label>${tip(TIP.waitAfter_time)}</div>
        <input type="number" data-nav-wait="time"
               value="${time}" min="0" step="100"
               placeholder="VD: 500">
      </div>
    `;
  } else if (kind === "element") {
    const selector = wait.selector || "";
    const state = wait.state || "visible";
    const stateOpts = WAIT_AFTER_STATES.map(s =>
      `<option value="${esc(s.value)}" ${s.value === state ? "selected" : ""}>${esc(s.label)}</option>`
    ).join("");
    subFieldsHtml = `
      <div class="nav-field">
        <div class="pf-label-row"><label>Selector</label>${tip(TIP.waitAfter_selector)}</div>
        <input type="text" data-nav-wait="selector"
               value="${esc(selector)}"
               placeholder="VD: #toast, .loading"
               spellcheck="false">
      </div>
      <div class="nav-field">
        <div class="pf-label-row"><label>Trạng thái</label>${tip(TIP.waitAfter_state)}</div>
        <select data-nav-wait="state">${stateOpts}</select>
      </div>
    `;
  } else if (kind === "nav") {
    const waitUntil = wait.waitUntil || "load";
    const waitUntilOpts = WAIT_AFTER_NAV_STATES.map(s =>
      `<option value="${esc(s.value)}" ${s.value === waitUntil ? "selected" : ""}>${esc(s.label)}</option>`
    ).join("");
    subFieldsHtml = `
      <div class="nav-field">
        <div class="pf-label-row"><label>Chờ đến khi</label>${tip(TIP.waitAfter_waitUntil)}</div>
        <select data-nav-wait="waitUntil">${waitUntilOpts}</select>
      </div>
    `;
  } else if (kind === "net") {
    const urlPattern = wait.urlPattern || "";
    const method = wait.method || "any";
    const methodOpts = WAIT_AFTER_NET_METHODS.map(m =>
      `<option value="${esc(m)}" ${m === method ? "selected" : ""}>${m === "any" ? "any (bất kỳ)" : m}</option>`
    ).join("");
    subFieldsHtml = `
      <div class="nav-field">
        <div class="pf-label-row"><label>URL pattern (regex)</label>${tip(TIP.waitAfter_urlPattern)}</div>
        <input type="text" data-nav-wait="urlPattern"
               value="${esc(urlPattern)}"
               placeholder="VD: api/orders"
               spellcheck="false">
      </div>
      <div class="nav-field">
        <div class="pf-label-row"><label>Method</label>${tip(TIP.waitAfter_method)}</div>
        <select data-nav-wait="method">${methodOpts}</select>
      </div>
    `;
  }

  const showHint = kind !== "none";

  return `<div class="nav-section">
    <div class="nav-section-title">
      ⏳ Chờ sau khi điều hướng
      <span class="nav-title-tail">shared — cả 3 mode</span>
    </div>

    <div class="nav-field">
      <div class="pf-label-row">
        <label>Loại chờ</label>
        ${tip(TIP.waitAfter_kind)}
      </div>
      <select data-nav-wait="kind">${kindOpts}</select>
    </div>

    ${subFieldsHtml}

    ${showHint ? `
      <div class="nav-hint-box">
        <b>Semantics:</b> waitAfter chạy SAU khi navigation chính
        (waitUntil) đã xong. Dùng để chờ API / element / delay
        phụ thêm trước khi chuyển sang step tiếp theo.
      </div>
    ` : ""}
  </div>`;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = NAVIGATE_MODES.find(m => m.value === mode) || NAVIGATE_MODES[0];
  const chips = [];

  chips.push(`<span class="nav-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  const sub = getSub(b, mode);

  if (mode === "simple") {
    const url = String(sub.url || "").slice(0, 50);
    chips.push(`<span class="nav-chip green">${esc(url || "(chưa có URL)")}</span>`);
    if (!sub.url) chips.push(`<span class="nav-chip red">⚠ rỗng</span>`);
    chips.push(`<span class="nav-chip gray">${esc(sub.waitUntil || "load")}</span>`);
  } else if (mode === "relative") {
    const base = String(sub.base || "").slice(0, 25);
    const path = String(sub.path || "").slice(0, 30);
    chips.push(`<span class="nav-chip gray">base: ${esc(base || "origin")}</span>`);
    chips.push(`<span class="nav-chip green">path: ${esc(path || "(chưa có)")}</span>`);
    if (!sub.path) chips.push(`<span class="nav-chip red">⚠ rỗng</span>`);
    chips.push(`<span class="nav-chip gray">${esc(sub.waitUntil || "load")}</span>`);
  } else if (mode === "history") {
    const action = getHistoryAction(b);
    const actionInfo = NAVIGATE_HISTORY_ACTIONS.find(a => a.value === action);
    chips.push(`<span class="nav-chip purple">${actionInfo.icon} ${esc(actionInfo.label)}</span>`);
  }

  const wait = getWaitAfter(b);
  if (wait.kind && wait.kind !== "none") {
    chips.push(`<span class="nav-chip amber">wait:${esc(wait.kind)}</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="nav-section">
    <div class="nav-section-title">👁 Preview</div>
    <div class="nav-preview">
      <div class="nav-preview-label">Tóm tắt</div>
      <div class="nav-preview-summary">${chips.join("")}</div>
      <div class="nav-preview-label">JSON sẽ lưu</div>
      <div class="nav-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

// ============================================================
// BUILD PREVIEW JSON
// ============================================================
function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "navigate", mode };

  if (mode === "simple" && p.simple && typeof p.simple === "object") {
    obj.simple = JSON.parse(JSON.stringify(p.simple));
  } else if (mode === "relative" && p.relative && typeof p.relative === "object") {
    obj.relative = JSON.parse(JSON.stringify(p.relative));
  } else if (mode === "history" && p.history && typeof p.history === "object") {
    obj.history = JSON.parse(JSON.stringify(p.history));
  }

  // waitAfter — chỉ include khi không phải default
  const wait = p.waitAfter;
  if (wait && typeof wait === "object" && wait.kind && wait.kind !== "none") {
    obj.waitAfter = JSON.parse(JSON.stringify(wait));
  }

  for (const f of ADVANCED_FIELDS) {
    const v = p[f.key];
    if (v !== undefined && v !== "" && v !== 0 && v !== false) obj[f.key] = v;
  }

  try { return JSON.stringify(obj, null, 2); }
  catch { return "(lỗi serialize)"; }
}

// ============================================================
// RENDER — ADVANCED
// ============================================================
function renderAdvancedSection(b) {
  const fieldsHtml = ADVANCED_FIELDS.map(f => {
    const val = getNested(b.params, f.key);
    const req = f.required ? `<span style="color:var(--accent-red)">*</span>` : "";
    const tipText = f.hint ? esc(f.hint) : "";
    const tipEl = tipText ? `<span class="pf-tip" data-tip="${tipText}">?</span>` : "";
    let input;
    if (f.type === "checkbox") {
      input = `<input type="checkbox" data-nav-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-nav-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-nav-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="nav-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="nav-section">
    <div class="nav-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindNavigatePanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "simple")        bindSimpleMode(root, b, ctx);
  else if (mode === "relative") bindRelativeMode(root, b, ctx);
  else if (mode === "history")  bindHistoryMode(root, b, ctx);

  bindWaitAfterSection(root, b, ctx);
  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-nav-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.navMode;
      if (getMode(b) === newMode) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      ensureSubObject(b, newMode);
      b.params.mode = newMode;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — SIMPLE MODE
// ============================================================
function bindSimpleMode(root, b, ctx) {
  const sub = getSub(b, "simple");

  const urlInput = root.querySelector('[data-nav-field="url"]');
  if (urlInput) {
    const commit = () => {
      const v = urlInput.value;
      if (sub.url === v) return;
      sub.url = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    urlInput.addEventListener("blur", commit);
    urlInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); urlInput.blur(); }
    });
  }

  const waitUntilSel = root.querySelector('[data-nav-field="waitUntil"]');
  if (waitUntilSel) {
    waitUntilSel.addEventListener("change", () => {
      if (sub.waitUntil === waitUntilSel.value) return;
      sub.waitUntil = waitUntilSel.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  }
}

// ============================================================
// BIND — RELATIVE MODE
// ============================================================
function bindRelativeMode(root, b, ctx) {
  const sub = getSub(b, "relative");

  const baseInput = root.querySelector('[data-nav-field="base"]');
  if (baseInput) {
    const commit = () => {
      const v = baseInput.value;
      if (sub.base === v) return;
      sub.base = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshRelativePreview(root, sub);
      refreshPreview(root, b, ctx);
    };
    baseInput.addEventListener("blur", commit);
    baseInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); baseInput.blur(); }
    });
  }

  const pathInput = root.querySelector('[data-nav-field="path"]');
  if (pathInput) {
    const commit = () => {
      const v = pathInput.value;
      if (sub.path === v) return;
      sub.path = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshRelativePreview(root, sub);
      refreshPreview(root, b, ctx);
    };
    pathInput.addEventListener("blur", commit);
    pathInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); pathInput.blur(); }
    });
    // Live update resolve preview khi gõ
    pathInput.addEventListener("input", () => {
      refreshRelativePreview(root, { base: sub.base, path: pathInput.value });
    });
  }

  if (baseInput) {
    baseInput.addEventListener("input", () => {
      const pathEl = root.querySelector('[data-nav-field="path"]');
      refreshRelativePreview(root, {
        base: baseInput.value,
        path: pathEl ? pathEl.value : sub.path
      });
    });
  }

  const waitUntilSel = root.querySelector('[data-nav-field="waitUntil"]');
  if (waitUntilSel) {
    waitUntilSel.addEventListener("change", () => {
      if (sub.waitUntil === waitUntilSel.value) return;
      sub.waitUntil = waitUntilSel.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  }
}

// ============================================================
// BIND — HISTORY MODE
// ============================================================
function bindHistoryMode(root, b, ctx) {
  const sub = getSub(b, "history");

  root.querySelectorAll("[data-nav-hist]").forEach(btn => {
    btn.addEventListener("click", () => {
      const v = btn.dataset.navHist;
      if (sub.action === v) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.action = v;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — WAIT-AFTER SHARED
// ============================================================
function bindWaitAfterSection(root, b, ctx) {
  const wait = getWaitAfter(b);

  // Kind select — đổi kind thì re-render để show/hide sub-fields
  const kindSel = root.querySelector('[data-nav-wait="kind"]');
  if (kindSel) {
    kindSel.addEventListener("change", () => {
      const v = kindSel.value;
      if (wait.kind === v) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      wait.kind = v;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // Các field con — text/number/select
  root.querySelectorAll("[data-nav-wait]").forEach(el => {
    const field = el.dataset.navWait;
    if (field === "kind") return;

    const commit = () => {
      let v;
      if (el.type === "number") {
        v = el.value === "" ? 0 : Number(el.value);
        if (!Number.isFinite(v) || v < 0) v = 0;
      } else {
        v = el.value;
      }
      if (wait[field] === v) return;
      wait[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };

    if (el.tagName === "SELECT") {
      el.addEventListener("change", commit);
    } else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-nav-adv]").forEach(el => {
    const key = el.dataset.navAdv;
    const f = ADVANCED_FIELDS.find(x => x.key === key);
    if (!f) return;

    const commit = () => {
      let v;
      if (f.type === "checkbox") v = el.checked;
      else if (f.type === "number") v = el.value === "" ? 0 : Number(el.value);
      else v = el.value;
      const cur = getNested(b.params, key);
      if (cur === v) return;
      setNested(b.params, key, v);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };

    if (f.type === "checkbox") el.addEventListener("change", commit);
    else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });
}

// ============================================================
// HELPERS — Refresh partial
// ============================================================
function refreshRelativePreview(root, sub) {
  const el = root.querySelector(".nav-resolve-value");
  if (!el) return;

  const resolved = resolveRelativePreview(sub.base, sub.path);
  el.textContent = resolved.ok
    ? resolved.text + (resolved.usesOrigin ? "  (dùng current origin)" : "")
    : resolved.text;
  el.classList.remove("warn", "empty");
  if (!resolved.ok) el.classList.add(resolved.warn ? "warn" : "empty");
}

function refreshPreview(root, b, ctx) {
  const preview = root.querySelector(".nav-preview");
  if (!preview) return;
  const mode = getMode(b);
  const modeInfo = NAVIGATE_MODES.find(m => m.value === mode) || NAVIGATE_MODES[0];
  const sub = getSub(b, mode);

  const summaryEl = preview.querySelector(".nav-preview-summary");
  if (summaryEl) {
    const chips = [`<span class="nav-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    if (mode === "simple") {
      const url = String(sub.url || "").slice(0, 50);
      chips.push(`<span class="nav-chip green">${esc(url || "(chưa có URL)")}</span>`);
      if (!sub.url) chips.push(`<span class="nav-chip red">⚠ rỗng</span>`);
      chips.push(`<span class="nav-chip gray">${esc(sub.waitUntil || "load")}</span>`);
    } else if (mode === "relative") {
      const base = String(sub.base || "").slice(0, 25);
      const path = String(sub.path || "").slice(0, 30);
      chips.push(`<span class="nav-chip gray">base: ${esc(base || "origin")}</span>`);
      chips.push(`<span class="nav-chip green">path: ${esc(path || "(chưa có)")}</span>`);
      if (!sub.path) chips.push(`<span class="nav-chip red">⚠ rỗng</span>`);
      chips.push(`<span class="nav-chip gray">${esc(sub.waitUntil || "load")}</span>`);
    } else if (mode === "history") {
      const action = getHistoryAction(b);
      const actionInfo = NAVIGATE_HISTORY_ACTIONS.find(a => a.value === action);
      chips.push(`<span class="nav-chip purple">${actionInfo.icon} ${esc(actionInfo.label)}</span>`);
    }

    const wait = getWaitAfter(b);
    if (wait.kind && wait.kind !== "none") {
      chips.push(`<span class="nav-chip amber">wait:${esc(wait.kind)}</span>`);
    }

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".nav-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("navigate", {
  render: (b, ctx) => renderNavigatePanel(b, ctx),
  bind:   (b, ctx) => bindNavigatePanel(b, ctx)
});