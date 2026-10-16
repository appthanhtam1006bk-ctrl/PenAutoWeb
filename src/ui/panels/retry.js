// ============================================================
// PenAutoWeb — Panel: retry (master)
// ⭐ v3.15.0: 4 mode — fixed / exponential / custom / until
//             + NESTED structure: b.params.fixed / .exponential / .custom / .until
//             + Shared fields top-level: retryIf, onRetry container
//             + Mode custom: dynamic delays[] table
//             + Mode until: enforce maxAttempts OR timeout (anti-infinite-loop)
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  RETRY_MODES,
  RETRY_FIXED_DEFAULTS,
  RETRY_EXPONENTIAL_DEFAULTS,
  RETRY_UNTIL_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chiến lược retry:\n\n" +
        "• Cố định     — Delay cố định giữa các lần\n" +
        "• Exponential — Backoff × N + jitter ngẫu nhiên\n" +
        "• Tùy chỉnh   — Mảng delay thủ công\n" +
        "• Until       — Retry đến khi cond đúng",

  // Shared
  retryIf: "Điều kiện để retry (optional).\n\n" +
           "Sau khi body lỗi, VM sẽ evaluate cond này:\n" +
           "  · TRUE  → retry (hoặc chờ lần tiếp)\n" +
           "  · FALSE → throw error ngay (không retry)\n\n" +
           "Biến có sẵn trong cond:\n" +
           "  · {{ error.code }}  — error code\n" +
           "  · {{ error.message }} — message\n\n" +
           "VD: {{ error.code !== 'E_USER' }}\n" +
           "    {{ error.code === 'E_TIMEOUT' }}\n\n" +
           "Để trống = luôn retry.",

  // Fixed
  fixed_times: "Số lần retry (sau lần chạy đầu).\n\n" +
               "VD: 3 → tổng cộng 4 lần chạy (1 initial + 3 retry).",
  fixed_delay: "Delay cố định giữa các lần retry (ms).\n\n" +
               "VD: 500 → chờ 500ms mỗi lần.",

  // Exponential
  exp_times: "Số lần retry tối đa.\n\n" +
             "VD: 5 → tối đa 6 lần chạy.",
  exp_baseDelay: "Delay cơ bản cho lần retry đầu tiên (ms).\n\n" +
                 "Delay của lần thứ N = baseDelay × backoff^N.\n\n" +
                 "VD: 500 → 500, 750, 1125, 1687, ...",
  exp_backoff: "Hệ số nhân cho mỗi lần retry.\n\n" +
               "VD: 1.5 → delay tăng 50% mỗi lần.\n" +
               "    2.0 → delay gấp đôi.\n\n" +
               "Thường dùng: 1.5, 2.0, 2.5.",
  exp_maxDelay: "Giới hạn delay tối đa (ms).\n\n" +
                "Tránh delay tăng quá lớn.\n" +
                "VD: 30000 → tối đa 30 giây.",
  exp_jitter: "Random ±N% delay để tránh thundering herd.\n\n" +
              "VD: 0.2 → ±20% delay.\n" +
              "    0   → không random.\n\n" +
              "Range: 0.0 – 1.0.",

  // Custom
  custom_delays: "Mảng delay tùy chỉnh (ms).\n\n" +
                 "delay[0] = delay trước lần retry #1\n" +
                 "delay[1] = delay trước lần retry #2\n" +
                 "...\n\n" +
                 "Tổng số attempt = delays.length + 1.\n\n" +
                 "VD: [0, 1000, 2000, 5000] → 5 attempts tổng cộng.",
  custom_stopOnSuccess: "Dừng retry ngay khi 1 lần thành công.\n\n" +
                        "BẬT  → dừng ngay (khuyến nghị)\n" +
                        "TẮT  → chạy hết tất cả retry (rare)",

  // Until
  until_cond: "Điều kiện dừng retry.\n\n" +
              "Sau mỗi lần chạy body, VM check cond:\n" +
              "  · TRUE  → thoát loop (trả về kết quả)\n" +
              "  · FALSE → chờ interval, chạy lại\n\n" +
              "Biến có sẵn:\n" +
              "  · {{ result }} — kết quả lần chạy gần nhất\n" +
              "  · {{ error }}  — error lần chạy gần nhất\n\n" +
              "VD: {{ result !== null }}\n" +
              "    {{ error === undefined }}",
  until_maxAttempts: "Số lần chạy tối đa.\n\n" +
                     "Bảo vệ khỏi infinite loop.\n" +
                     "Bắt buộc có maxAttempts HOẶC timeout.\n\n" +
                     "VD: 30, 100",
  until_interval: "Delay giữa các lần chạy (ms).\n\n" +
                  "VD: 500 → chờ 500ms mỗi lần.",
  until_timeout: "Timeout tổng (ms).\n\n" +
                 "Bảo vệ khỏi infinite loop.\n" +
                 "Bắt buộc có maxAttempts HOẶC timeout.\n\n" +
                 "VD: 60000 (1 phút), 300000 (5 phút)",

  // Container hints
  container_body: "Body — các step sẽ retry.\n" +
                  "Sửa trong step table (cột giữa Designer).",
  container_onRetry: "On-Retry body — chạy giữa các lần retry.\n\n" +
                     "Biến có sẵn:\n" +
                     "  · {{ error }}   — error lần vừa fail\n" +
                     "  · {{ $attempt }} — số attempt (1-based)\n" +
                     "  · {{ $delay }}   — delay sẽ chờ\n\n" +
                     "Dùng để log, cleanup, hoặc tăng counter.",

  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const RETRY_CSS = /* css */ `
.rty-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.rty-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.rty-mode-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.rty-mode-btn {
  font: inherit; padding: 10px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.rty-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.rty-mode-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.rty-mode-btn-icon { font-size: 18px; line-height: 1; }
.rty-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.rty-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.rty-mode-btn.active .rty-mode-btn-desc { color: #93c5fd; }

.rty-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.rty-section:last-child { margin-bottom: 0; }
.rty-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3); padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.rty-section-title .rty-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.rty-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.rty-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.rty-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.rty-hint-box.container-hint {
  background: var(--bg-panel);
  border-color: var(--border-1);
  border-left: 3px solid var(--accent-blue);
  color: var(--text-3);
  font-style: normal;
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.rty-hint-box.container-hint .rty-ch-icon {
  font-size: 14px;
  flex-shrink: 0;
  margin-top: 1px;
}
.rty-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.rty-field {
  display: flex; flex-direction: column; gap: 4px;
}
.rty-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.rty-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.rty-field .rty-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.rty-field input[type=text],
.rty-field input[type=number],
.rty-field select {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.rty-field input:focus,
.rty-field select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.rty-field input::placeholder { color: var(--text-4); font-style: italic; }

.rty-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}
.rty-grid-3 {
  display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px;
}

.rty-check-row {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 0; cursor: pointer;
  user-select: none; font-size: 12px; color: var(--text-2);
}
.rty-check-row input[type=checkbox] {
  width: 15px; height: 15px;
  accent-color: var(--accent-blue-d);
  cursor: pointer; flex-shrink: 0;
}

/* ---- Delays table (custom mode) ---- */
.rty-delays-table {
  display: flex; flex-direction: column;
  border: 1px solid var(--border-1);
  border-radius: 6px; overflow: hidden;
  background: var(--bg-panel);
}
.rty-delays-head {
  display: grid;
  grid-template-columns: 26px minmax(120px, 1fr) auto;
  gap: 6px; padding: 6px 8px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-1);
  font-size: 10px; font-weight: 700;
  color: var(--text-3); text-transform: uppercase;
  letter-spacing: .04em; align-items: center;
}
.rty-delay-row {
  display: grid;
  grid-template-columns: 26px minmax(120px, 1fr) auto;
  gap: 6px; padding: 6px 8px;
  border-bottom: 1px solid var(--border-1);
  align-items: center;
  transition: background .08s;
}
.rty-delay-row:last-child { border-bottom: none; }
.rty-delay-row:hover { background: var(--bg-elevated); }
.rty-delay-row input[type=number] {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 7px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.rty-delay-row input[type=number]:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.rty-delay-no {
  text-align: center; color: var(--text-4);
  font-family: ui-monospace, monospace;
  font-size: 11px; font-weight: 600;
}
.rty-delay-actions {
  display: flex; gap: 2px; justify-content: flex-end;
}
.rty-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
  transition: background .12s, color .12s;
}
.rty-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.rty-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.rty-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

.rty-empty-box {
  padding: 18px; text-align: center;
  color: var(--text-4); font-size: 11.5px;
  font-style: italic;
  border: 1px dashed var(--border-2);
  border-radius: 5px;
}

/* ---- Preview ---- */
.rty-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.rty-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.rty-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.rty-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.rty-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.rty-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.rty-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.rty-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.rty-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.rty-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.rty-preview-code {
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  font-size: 11px; white-space: pre-wrap;
  word-break: break-word;
  max-height: 260px; overflow-y: auto;
  color: var(--accent-blue);
}

@media (max-width: 1000px) {
  .rty-mode-grid { grid-template-columns: repeat(2, 1fr); }
  .rty-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .rty-grid-2, .rty-grid-3 { grid-template-columns: 1fr; }
  .rty-delays-head { display: none; }
  .rty-delay-row {
    grid-template-columns: 26px 1fr auto;
    gap: 4px;
  }
}
`;

injectCss("paw-panel-retry", RETRY_CSS);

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
  return RETRY_MODES.some(x => x.value === m) ? m : "fixed";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "fixed")       b.params.fixed       = JSON.parse(JSON.stringify(RETRY_FIXED_DEFAULTS));
    else if (mode === "exponential") b.params.exponential = JSON.parse(JSON.stringify(RETRY_EXPONENTIAL_DEFAULTS));
    else if (mode === "custom") {
      b.params.custom = {
        delays: [0, 1000, 2000, 5000, 10000],
        stopOnSuccess: true
      };
    } else if (mode === "until") b.params.until       = JSON.parse(JSON.stringify(RETRY_UNTIL_DEFAULTS));
  } else {
    if (mode === "custom" && !Array.isArray(sub.delays)) sub.delays = [0, 1000, 2000, 5000, 10000];
  }

  // Ensure shared top-level fields
  if (typeof b.params.retryIf !== "string") b.params.retryIf = "";
  if (!Array.isArray(b.params.onRetry)) b.params.onRetry = [];

  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getDelays(b) {
  const sub = getSub(b, "custom");
  if (!Array.isArray(sub.delays)) sub.delays = [];
  return sub.delays;
}

function getRetryIf(b) {
  return typeof b.params?.retryIf === "string" ? b.params.retryIf : "";
}

function getOnRetryCount(b) {
  const list = b.params?.onRetry;
  return Array.isArray(list) ? list.length : 0;
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderRetryPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "fixed"       ? renderFixedMode(b)       : ""}
    ${mode === "exponential" ? renderExponentialMode(b) : ""}
    ${mode === "custom"      ? renderCustomMode(b)      : ""}
    ${mode === "until"       ? renderUntilMode(b)       : ""}
    ${renderRetryIfSection(b)}
    ${renderContainerHints(b)}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = RETRY_MODES.map(m => `
    <button type="button"
            class="rty-mode-btn${m.value === currentMode ? " active" : ""}"
            data-rty-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="rty-mode-btn-icon">${m.icon}</span>
      <span class="rty-mode-btn-label">${esc(m.label)}</span>
      <span class="rty-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="rty-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = RETRY_MODES.find(m => m.value === mode) || RETRY_MODES[0];
  return `<div class="rty-actions-bar">
    ${tip(TIP.mode)}
    <span class="rty-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — MODE FIXED
// ============================================================
function renderFixedMode(b) {
  const sub = getSub(b, "fixed");
  return `
    <div class="rty-hint-box info">
      ⓘ Config riêng cho mode <b>Cố định</b> — không ảnh hưởng mode khác.
    </div>

    <div class="rty-section">
      <div class="rty-section-title">🔁 Cố định</div>

      <div class="rty-grid-2">
        <div class="rty-field">
          <div class="pf-label-row">
            <label>Số lần retry <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.fixed_times)}
          </div>
          <input type="number" data-rty-field="times"
                 value="${Number(sub.times) || 3}"
                 min="0" step="1"
                 placeholder="3">
        </div>
        <div class="rty-field">
          <div class="pf-label-row">
            <label>Delay (ms) <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.fixed_delay)}
          </div>
          <input type="number" data-rty-field="delay"
                 value="${Number(sub.delay) || 500}"
                 min="0" step="50"
                 placeholder="500">
        </div>
      </div>

      <div class="rty-hint-box">
        <b>Semantics:</b> Chạy body <code>do[]</code>.<br>
        Nếu lỗi → chờ <code>delay</code> → retry.<br>
        Tối đa <code>times + 1</code> lần chạy.
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE EXPONENTIAL
// ============================================================
function renderExponentialMode(b) {
  const sub = getSub(b, "exponential");
  const jitter = Number(sub.jitter);
  const jitterVal = Number.isFinite(jitter) && jitter >= 0 && jitter <= 1 ? jitter : 0.2;

  return `
    <div class="rty-hint-box info">
      ⓘ Config riêng cho mode <b>Exponential</b> — không ảnh hưởng mode khác.
    </div>

    <div class="rty-section">
      <div class="rty-section-title">📈 Exponential Backoff</div>

      <div class="rty-field">
        <div class="pf-label-row">
          <label>Số lần retry tối đa <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.exp_times)}
        </div>
        <input type="number" data-rty-field="times"
               value="${Number(sub.times) || 5}"
               min="0" step="1"
               placeholder="5">
      </div>

      <div class="rty-grid-2">
        <div class="rty-field">
          <div class="pf-label-row">
            <label>Base delay (ms) <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.exp_baseDelay)}
          </div>
          <input type="number" data-rty-field="baseDelay"
                 value="${Number(sub.baseDelay) || 500}"
                 min="0" step="50"
                 placeholder="500">
        </div>
        <div class="rty-field">
          <div class="pf-label-row">
            <label>Backoff <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.exp_backoff)}
          </div>
          <input type="number" data-rty-field="backoff"
                 value="${Number(sub.backoff) || 1.5}"
                 min="0.1" step="0.1"
                 placeholder="1.5">
        </div>
      </div>

      <div class="rty-grid-2">
        <div class="rty-field">
          <div class="pf-label-row">
            <label>Max delay (ms)</label>
            ${tip(TIP.exp_maxDelay)}
          </div>
          <input type="number" data-rty-field="maxDelay"
                 value="${Number(sub.maxDelay) || 30000}"
                 min="0" step="1000"
                 placeholder="30000">
        </div>
        <div class="rty-field">
          <div class="pf-label-row">
            <label>Jitter (0–1)</label>
            ${tip(TIP.exp_jitter)}
          </div>
          <input type="number" data-rty-field="jitter"
                 value="${jitterVal}"
                 min="0" max="1" step="0.05"
                 placeholder="0.2">
        </div>
      </div>

      <div class="rty-hint-box">
        <b>Formula:</b> <code>delay(N) = min(baseDelay × backoff^N, maxDelay)</code><br>
        Sau đó ± <code>jitter × delay</code> để random hóa.
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE CUSTOM
// ============================================================
function renderCustomMode(b) {
  const sub = getSub(b, "custom");
  const delays = getDelays(b);
  const stopOnSuccess = sub.stopOnSuccess !== false;

  return `
    <div class="rty-hint-box info">
      ⓘ Config riêng cho mode <b>Tùy chỉnh</b> — không ảnh hưởng mode khác.
    </div>

    <div class="rty-section">
      <div class="rty-section-title">
        📋 Mảng delay
        ${tip(TIP.custom_delays)}
        <span class="rty-title-tail">${delays.length} delay${delays.length !== 1 ? "s" : ""}</span>
      </div>

      ${delays.length === 0
        ? `<div class="rty-empty-box">Chưa có delay nào. Bấm "+ Thêm delay" để bắt đầu.</div>`
        : `<div class="rty-delays-table">
            <div class="rty-delays-head">
              <span>#</span>
              <span>Delay (ms)</span>
              <span></span>
            </div>
            ${delays.map((d, i) => renderDelayRow(d, i, delays.length)).join("")}
          </div>`
      }

      <button type="button" class="add-binding-btn" data-rty-add-delay>+ Thêm delay</button>

      <div class="rty-hint-box">
        <b>Tổng attempts:</b> <code>${delays.length + 1}</code>
        ${delays.length > 0
          ? ` (1 initial + ${delays.length} retry${delays.length !== 1 ? "s" : ""})`
          : " (chỉ chạy 1 lần)"}
      </div>
    </div>

    <div class="rty-section">
      <div class="rty-section-title">⚙️ Tùy chọn</div>
      <label class="rty-check-row">
        <input type="checkbox" data-rty-field="stopOnSuccess" ${stopOnSuccess ? "checked" : ""}>
        <span>Dừng retry ngay khi 1 lần thành công</span>
        ${tip(TIP.custom_stopOnSuccess)}
      </label>
    </div>
  `;
}

function renderDelayRow(d, idx, total) {
  const val = Number.isFinite(Number(d)) ? Number(d) : 0;
  return `<div class="rty-delay-row" data-rty-delay-idx="${idx}">
    <span class="rty-delay-no">${idx + 1}</span>
    <input type="number" data-rty-delay="value" data-rty-delay-idx="${idx}"
           value="${val}" min="0" step="50"
           placeholder="1000">
    <span class="rty-delay-actions">
      <button type="button" class="rty-icon-btn" data-rty-delay-up data-rty-delay-idx="${idx}"
              title="Lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="rty-icon-btn" data-rty-delay-down data-rty-delay-idx="${idx}"
              title="Xuống" ${idx === total - 1 ? "disabled" : ""}>▼</button>
      <button type="button" class="rty-icon-btn danger" data-rty-delay-del data-rty-delay-idx="${idx}"
              title="Xóa delay">🗑</button>
    </span>
  </div>`;
}

// ============================================================
// RENDER — MODE UNTIL
// ============================================================
function renderUntilMode(b) {
  const sub = getSub(b, "until");
  const hasMaxAttempts = sub.maxAttempts !== undefined;
  const hasTimeout = sub.timeout !== undefined;
  const invalid = !hasMaxAttempts && !hasTimeout;

  return `
    <div class="rty-hint-box info">
      ⓘ Config riêng cho mode <b>Until</b> — không ảnh hưởng mode khác.
    </div>

    ${invalid ? `
      <div class="rty-hint-box warn">
        <b>⚠️ Cấu hình chưa hợp lệ:</b> Bắt buộc phải có <code>maxAttempts</code> HOẶC <code>timeout</code> để tránh infinite loop.
      </div>
    ` : ""}

    <div class="rty-section">
      <div class="rty-section-title">⏳ Until Condition</div>

      <div class="rty-field">
        <div class="pf-label-row">
          <label>Điều kiện dừng <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.until_cond)}
        </div>
        <input type="text" data-rty-field="cond"
               value="${esc(sub.cond || "")}"
               placeholder="{{ result !== null }}"
               spellcheck="false">
        <div class="rty-hint">
          TRUE → thoát. FALSE → chờ interval rồi chạy lại.
        </div>
      </div>

      <div class="rty-field">
        <div class="pf-label-row">
          <label>Max attempts</label>
          ${tip(TIP.until_maxAttempts)}
        </div>
        <input type="number" data-rty-field="maxAttempts"
               value="${hasMaxAttempts ? Number(sub.maxAttempts) : 30}"
               min="1" step="1"
               placeholder="30">
      </div>

      <div class="rty-grid-2">
        <div class="rty-field">
          <div class="pf-label-row">
            <label>Interval (ms)</label>
            ${tip(TIP.until_interval)}
          </div>
          <input type="number" data-rty-field="interval"
                 value="${Number(sub.interval) || 500}"
                 min="0" step="50"
                 placeholder="500">
        </div>
        <div class="rty-field">
          <div class="pf-label-row">
            <label>Timeout (ms)</label>
            ${tip(TIP.until_timeout)}
          </div>
          <input type="number" data-rty-field="timeout"
                 value="${hasTimeout ? Number(sub.timeout) : 60000}"
                 min="0" step="1000"
                 placeholder="60000">
        </div>
      </div>

      <div class="rty-hint-box">
        <b>Semantics:</b> Chạy body <code>do[]</code> → check cond.<br>
        Nếu cond FALSE → chờ interval → chạy lại.<br>
        Dừng khi: cond TRUE (return kết quả) HOẶC vượt maxAttempts / timeout (throw).
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — SHARED: RETRY IF
// ============================================================
function renderRetryIfSection(b) {
  const retryIf = getRetryIf(b);

  return `<div class="rty-section">
    <div class="rty-section-title">
      🎯 Điều kiện retry (shared)
      <span class="rty-title-tail">áp dụng cho cả 4 mode</span>
    </div>

    <div class="rty-field">
      <div class="pf-label-row">
        <label>Retry if</label>
        ${tip(TIP.retryIf)}
      </div>
      <input type="text" data-rty-shared="retryIf"
             value="${esc(retryIf)}"
             placeholder="{{ error.code !== 'E_USER' }}"
             spellcheck="false">
      <div class="rty-hint">
        Để trống = luôn retry. Biến có sẵn: <code>error</code>, <code>$error</code>.
      </div>
    </div>
  </div>`;
}

// ============================================================
// RENDER — CONTAINER HINTS
// ============================================================
function renderContainerHints(b) {
  const onRetryCount = getOnRetryCount(b);

  return `<div class="rty-section">
    <div class="rty-section-title">
      🗂 Containers
      <span class="rty-title-tail">edit ở step table</span>
    </div>

    <div class="rty-hint-box container-hint">
      <span class="rty-ch-icon">📥</span>
      <div>
        <b>Body</b> — <code>do[]</code><br>
        ${esc(TIP.container_body)}
      </div>
    </div>

    <div class="rty-hint-box container-hint">
      <span class="rty-ch-icon">🔃</span>
      <div>
        <b>On-Retry body</b> — <code>onRetry[]</code>${onRetryCount > 0 ? ` (${onRetryCount} step)` : ""}<br>
        ${esc(TIP.container_onRetry)}
      </div>
    </div>
  </div>`;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = RETRY_MODES.find(m => m.value === mode) || RETRY_MODES[0];
  const chips = [];

  chips.push(`<span class="rty-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  if (mode === "fixed") {
    const s = b.params.fixed || {};
    chips.push(`<span class="rty-chip purple">${Number(s.times) || 3}× retry</span>`);
    chips.push(`<span class="rty-chip gray">${Number(s.delay) || 500}ms</span>`);
  } else if (mode === "exponential") {
    const s = b.params.exponential || {};
    const backoff = Number(s.backoff) || 1.5;
    const jitter = Number(s.jitter) || 0;
    chips.push(`<span class="rty-chip purple">${Number(s.times) || 5}× retry</span>`);
    chips.push(`<span class="rty-chip gray">×${backoff}${jitter > 0 ? ` ±${(jitter * 100).toFixed(0)}%` : ""}</span>`);
  } else if (mode === "custom") {
    const delays = b.params.custom?.delays || [];
    chips.push(`<span class="rty-chip purple">${delays.length + 1} attempts</span>`);
    if (delays.length > 0) {
      const preview = delays.slice(0, 3).map(d => `${d}ms`).join(", ");
      chips.push(`<span class="rty-chip gray">${esc(preview)}${delays.length > 3 ? "…" : ""}</span>`);
    }
  } else if (mode === "until") {
    const s = b.params.until || {};
    const cond = String(s.cond || "?").slice(0, 30);
    chips.push(`<span class="rty-chip amber">until: ${esc(cond)}</span>`);
    if (s.maxAttempts !== undefined) chips.push(`<span class="rty-chip gray">max ${Number(s.maxAttempts)}</span>`);
    if (s.timeout !== undefined && Number(s.timeout) > 0) chips.push(`<span class="rty-chip gray">${Number(s.timeout)}ms</span>`);
    const invalid = s.maxAttempts === undefined && s.timeout === undefined;
    if (invalid) chips.push(`<span class="rty-chip red">⚠ no guard</span>`);
  }

  const retryIf = getRetryIf(b);
  if (retryIf) chips.push(`<span class="rty-chip green">retryIf</span>`);

  const onRetryCount = getOnRetryCount(b);
  if (onRetryCount > 0) chips.push(`<span class="rty-chip purple">onRetry:${onRetryCount}</span>`);

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="rty-section">
    <div class="rty-section-title">👁 Preview</div>
    <div class="rty-preview">
      <div class="rty-preview-label">Tóm tắt</div>
      <div class="rty-preview-summary">${chips.join("")}</div>
      <div class="rty-preview-label">JSON sẽ lưu</div>
      <div class="rty-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "retry", mode };

  if (mode === "fixed" && p.fixed && typeof p.fixed === "object") {
    obj.fixed = JSON.parse(JSON.stringify(p.fixed));
  } else if (mode === "exponential" && p.exponential && typeof p.exponential === "object") {
    obj.exponential = JSON.parse(JSON.stringify(p.exponential));
  } else if (mode === "custom" && p.custom && typeof p.custom === "object") {
    obj.custom = {
      delays: Array.isArray(p.custom.delays) ? [...p.custom.delays] : [],
      stopOnSuccess: p.custom.stopOnSuccess !== false
    };
  } else if (mode === "until" && p.until && typeof p.until === "object") {
    obj.until = JSON.parse(JSON.stringify(p.until));
  }

  // Shared fields — chỉ include khi có giá trị
  const retryIf = typeof p.retryIf === "string" ? p.retryIf.trim() : "";
  if (retryIf) obj.retryIf = retryIf;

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
      input = `<input type="checkbox" data-rty-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-rty-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-rty-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="rty-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="rty-section">
    <div class="rty-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindRetryPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "fixed")            bindFixedMode(root, b, ctx);
  else if (mode === "exponential") bindExponentialMode(root, b, ctx);
  else if (mode === "custom")      bindCustomMode(root, b, ctx);
  else if (mode === "until")       bindUntilMode(root, b, ctx);

  bindSharedRetryIf(root, b, ctx);
  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-rty-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.rtyMode;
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
// BIND — FIXED MODE
// ============================================================
function bindFixedMode(root, b, ctx) {
  const sub = getSub(b, "fixed");
  bindNumericFields(root, sub, ctx, b, ["times", "delay"], { times: 0, delay: 0 });
}

// ============================================================
// BIND — EXPONENTIAL MODE
// ============================================================
function bindExponentialMode(root, b, ctx) {
  const sub = getSub(b, "exponential");
  bindNumericFields(root, sub, ctx, b, ["times", "baseDelay", "backoff", "maxDelay", "jitter"], {
    times: 0,
    baseDelay: 0,
    backoff: 0.1,
    maxDelay: 0,
    jitter: 0
  });
}

// ============================================================
// BIND — CUSTOM MODE
// ============================================================
function bindCustomMode(root, b, ctx) {
  const sub = getSub(b, "custom");
  const delays = getDelays(b);

  // Add delay
  const addBtn = root.querySelector("[data-rty-add-delay]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      delays.push(1000);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // stopOnSuccess toggle
  const cb = root.querySelector('[data-rty-field="stopOnSuccess"]');
  if (cb) {
    cb.addEventListener("change", () => {
      sub.stopOnSuccess = cb.checked;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  }

  // Delay value edits
  root.querySelectorAll("[data-rty-delay][data-rty-delay-idx]").forEach(el => {
    const field = el.dataset.rtyDelay;
    const idx = parseInt(el.dataset.rtyDelayIdx, 10);
    const commit = () => {
      if (idx < 0 || idx >= delays.length) return;
      let v = el.value === "" ? 0 : Number(el.value);
      if (!Number.isFinite(v) || v < 0) v = 0;
      if (delays[idx] === v) return;
      delays[idx] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    el.addEventListener("change", commit);
    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });

  // Up
  root.querySelectorAll("[data-rty-delay-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.rtyDelayIdx, 10);
      if (idx <= 0 || idx >= delays.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [delays[idx - 1], delays[idx]] = [delays[idx], delays[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Down
  root.querySelectorAll("[data-rty-delay-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.rtyDelayIdx, 10);
      if (idx < 0 || idx >= delays.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [delays[idx], delays[idx + 1]] = [delays[idx + 1], delays[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Delete
  root.querySelectorAll("[data-rty-delay-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.rtyDelayIdx, 10);
      if (idx < 0 || idx >= delays.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      delays.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — UNTIL MODE
// ============================================================
function bindUntilMode(root, b, ctx) {
  const sub = getSub(b, "until");

  // Cond field
  const condEl = root.querySelector('[data-rty-field="cond"]');
  if (condEl) {
    const commit = () => {
      const v = condEl.value;
      if (sub.cond === v) return;
      sub.cond = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    condEl.addEventListener("blur", commit);
    condEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); condEl.blur(); }
    });
  }

  // Numeric fields
  bindNumericFields(root, sub, ctx, b, ["maxAttempts", "interval", "timeout"], {
    maxAttempts: 1,
    interval: 0,
    timeout: 0
  });
}

// ============================================================
// BIND — SHARED RETRY IF
// ============================================================
function bindSharedRetryIf(root, b, ctx) {
  const el = root.querySelector('[data-rty-shared="retryIf"]');
  if (!el) return;
  const commit = () => {
    const v = el.value;
    if (b.params.retryIf === v) return;
    b.params.retryIf = v;
    if (typeof ctx.renderTable === "function") ctx.renderTable();
    refreshPreview(root, b, ctx);
  };
  el.addEventListener("blur", commit);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); el.blur(); }
  });
}

// ============================================================
// BIND — NUMERIC FIELDS (helper dùng chung)
// ============================================================
function bindNumericFields(root, sub, ctx, b, fields, clamps = {}) {
  root.querySelectorAll("[data-rty-field]").forEach(el => {
    const field = el.dataset.rtyField;
    if (!fields.includes(field)) return;

    const commit = () => {
      let v = el.value === "" ? 0 : Number(el.value);
      if (!Number.isFinite(v)) v = 0;
      const min = clamps[field];
      if (min !== undefined && v < min) v = min;
      // Clamp đặc biệt cho jitter
      if (field === "jitter") {
        if (v < 0) v = 0;
        if (v > 1) v = 1;
      }
      if (sub[field] === v) return;
      sub[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };

    el.addEventListener("change", commit);
    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-rty-adv]").forEach(el => {
    const key = el.dataset.rtyAdv;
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
// HELPERS — Refresh preview partial
// ============================================================
function refreshPreview(root, b, ctx) {
  const preview = root.querySelector(".rty-preview");
  if (!preview) return;
  const mode = getMode(b);

  const summaryEl = preview.querySelector(".rty-preview-summary");
  if (summaryEl) {
    const modeInfo = RETRY_MODES.find(m => m.value === mode) || RETRY_MODES[0];
    const chips = [`<span class="rty-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    if (mode === "fixed") {
      const s = b.params.fixed || {};
      chips.push(`<span class="rty-chip purple">${Number(s.times) || 3}× retry</span>`);
      chips.push(`<span class="rty-chip gray">${Number(s.delay) || 500}ms</span>`);
    } else if (mode === "exponential") {
      const s = b.params.exponential || {};
      const backoff = Number(s.backoff) || 1.5;
      const jitter = Number(s.jitter) || 0;
      chips.push(`<span class="rty-chip purple">${Number(s.times) || 5}× retry</span>`);
      chips.push(`<span class="rty-chip gray">×${backoff}${jitter > 0 ? ` ±${(jitter * 100).toFixed(0)}%` : ""}</span>`);
    } else if (mode === "custom") {
      const delays = b.params.custom?.delays || [];
      chips.push(`<span class="rty-chip purple">${delays.length + 1} attempts</span>`);
      if (delays.length > 0) {
        const preview = delays.slice(0, 3).map(d => `${d}ms`).join(", ");
        chips.push(`<span class="rty-chip gray">${esc(preview)}${delays.length > 3 ? "…" : ""}</span>`);
      }
    } else if (mode === "until") {
      const s = b.params.until || {};
      const cond = String(s.cond || "?").slice(0, 30);
      chips.push(`<span class="rty-chip amber">until: ${esc(cond)}</span>`);
      if (s.maxAttempts !== undefined) chips.push(`<span class="rty-chip gray">max ${Number(s.maxAttempts)}</span>`);
      if (s.timeout !== undefined && Number(s.timeout) > 0) chips.push(`<span class="rty-chip gray">${Number(s.timeout)}ms</span>`);
      const invalid = s.maxAttempts === undefined && s.timeout === undefined;
      if (invalid) chips.push(`<span class="rty-chip red">⚠ no guard</span>`);
    }

    const retryIf = getRetryIf(b);
    if (retryIf) chips.push(`<span class="rty-chip green">retryIf</span>`);

    const onRetryCount = getOnRetryCount(b);
    if (onRetryCount > 0) chips.push(`<span class="rty-chip purple">onRetry:${onRetryCount}</span>`);

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".rty-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("retry", {
  render: (b, ctx) => renderRetryPanel(b, ctx),
  bind:   (b, ctx) => bindRetryPanel(b, ctx)
});