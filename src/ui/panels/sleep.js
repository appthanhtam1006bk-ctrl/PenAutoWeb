// ============================================================
// PenAutoWeb — Panel: sleep (master)
// ⭐ v3.16.0: 3 mode — fixed / random / until
//             + NESTED structure: b.params.fixed / .random / .until
//             + Mode fixed:  Chờ N ms cố định
//             + Mode random: Chờ random trong [min, max]
//             + Mode until:  Polling cond → thoát khi TRUE
//                             hoặc timeout maxMs (anti-infinite-loop)
//             + Random: cảnh báo khi min > max
//             + Until: cảnh báo khi maxMs <= 0
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  SLEEP_MODES,
  SLEEP_FIXED_DEFAULTS,
  SLEEP_RANDOM_DEFAULTS,
  SLEEP_UNTIL_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ chờ:\n\n" +
        "• Cố định    — Chờ chính xác N ms\n" +
        "                VD: 1000ms → đúng 1 giây\n\n" +
        "• Ngẫu nhiên — Chờ random trong [min, max]\n" +
        "                Dùng để tránh pattern detection\n\n" +
        "• Đến khi    — Poll cond mỗi interval\n" +
        "                Thoát khi TRUE hoặc timeout maxMs\n" +
        "                Dùng cho async polling ngoài web\n" +
        "                (VD: chờ biến thay đổi)\n\n" +
        "Mỗi mode có config riêng — đổi mode không ghi đè.",

  // ─── Fixed mode ────────────────────────────────────────────
  fixed_ms: "Số mili-giây chờ cố định.\n\n" +
            "Hỗ trợ biểu thức {{ }}.\n" +
            "VD: 500, 1000, 2000, {{ delay }}",

  // ─── Random mode ───────────────────────────────────────────
  random_min: "Thời gian chờ tối thiểu (ms).\n\n" +
              "Hỗ trợ biểu thức {{ }}.\n" +
              "Phải >= 0. Mặc định: 500",

  random_max: "Thời gian chờ tối đa (ms).\n\n" +
              "Hỗ trợ biểu thức {{ }}.\n" +
              "Phải >= min. Mặc định: 2000",

  // ─── Until mode ────────────────────────────────────────────
  until_cond: "Điều kiện dừng polling.\n\n" +
              "Sau mỗi interval, VM evaluate cond:\n" +
              "  · TRUE  → thoát ngay\n" +
              "  · FALSE → chờ interval → lặp lại\n\n" +
              "VD:\n" +
              "  {{ ready === true }}\n" +
              "  {{ count > 10 }}\n" +
              "  {{ error !== null }}",

  until_maxMs: "Thời gian chờ tối đa (ms).\n\n" +
               "BẮT BUỘC > 0 — bảo vệ khỏi infinite loop.\n" +
               "Throw E_TIMEOUT nếu vượt.\n\n" +
               "VD: 30000 (30 giây), 60000 (1 phút)",

  until_interval: "Khoảng nghỉ giữa các lần check cond (ms).\n\n" +
                  "0 = check liên tục (tốn CPU).\n" +
                  "Thường dùng 100–1000ms.\n\n" +
                  "VD: 500, 1000",

  // ─── Preview ───────────────────────────────────────────────
  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const SLEEP_CSS = /* css */ `
.slp-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.slp-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.slp-mode-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.slp-mode-btn {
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
.slp-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.slp-mode-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.slp-mode-btn-icon { font-size: 18px; line-height: 1; }
.slp-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.slp-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.slp-mode-btn.active .slp-mode-btn-desc { color: #93c5fd; }

.slp-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.slp-section:last-child { margin-bottom: 0; }
.slp-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.slp-section-title .slp-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.slp-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.slp-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.slp-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.slp-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.slp-field {
  display: flex; flex-direction: column; gap: 4px;
}
.slp-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.slp-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.slp-field .slp-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.slp-field input[type=text],
.slp-field input[type=number] {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.slp-field input[data-slp-field="cond"] {
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
}
.slp-field input:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.slp-field input::placeholder { color: var(--text-4); font-style: italic; }

.slp-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}

.slp-invalid-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 10px;
  font-size: 10px;
  font-weight: 700;
  background: #450a0a;
  color: #fecaca;
  border: 1px solid #b91c1c;
  letter-spacing: .03em;
  margin-left: 4px;
}
.slp-valid-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 10px;
  font-size: 10px;
  font-weight: 700;
  background: #064e3b;
  color: #a7f3d0;
  border: 1px solid #059669;
  letter-spacing: .03em;
  margin-left: 4px;
}

/* ---- Preview ---- */
.slp-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.slp-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.slp-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.slp-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.slp-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.slp-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.slp-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.slp-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.slp-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.slp-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.slp-preview-code {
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
  .slp-mode-grid { grid-template-columns: 1fr; }
  .slp-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .slp-grid-2 { grid-template-columns: 1fr; }
}
`;

injectCss("paw-panel-sleep", SLEEP_CSS);

// ============================================================
// HELPERS
// ============================================================
/** @param {string} id @returns {any} */

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const tip = (text) => `<span class="pf-tip" data-tip="${esc(text)}">?</span>`;

function fmtMs(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n < 0) return "0ms";
  if (n < 1000) return n + "ms";
  if (n < 60000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "s";
  return (n / 60000).toFixed(1).replace(/\.0$/, "") + "m";
}

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return SLEEP_MODES.some(x => x.value === m) ? m : "fixed";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "fixed")       b.params.fixed  = JSON.parse(JSON.stringify(SLEEP_FIXED_DEFAULTS));
    else if (mode === "random") b.params.random = JSON.parse(JSON.stringify(SLEEP_RANDOM_DEFAULTS));
    else if (mode === "until")  b.params.until  = JSON.parse(JSON.stringify(SLEEP_UNTIL_DEFAULTS));
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

// ============================================================
// VALIDITY HELPERS
// ============================================================
function isValidRandom(sub) {
  const min = Number(sub?.min);
  const max = Number(sub?.max);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return false;
  if (min < 0 || max < 0) return false;
  return min <= max;
}

function isValidUntil(sub) {
  const maxMs = Number(sub?.maxMs);
  return Number.isFinite(maxMs) && maxMs > 0;
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderSleepPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "fixed"  ? renderFixedMode(b)  : ""}
    ${mode === "random" ? renderRandomMode(b) : ""}
    ${mode === "until"  ? renderUntilMode(b)  : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = SLEEP_MODES.map(m => `
    <button type="button"
            class="slp-mode-btn${m.value === currentMode ? " active" : ""}"
            data-slp-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="slp-mode-btn-icon">${m.icon}</span>
      <span class="slp-mode-btn-label">${esc(m.label)}</span>
      <span class="slp-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="slp-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = SLEEP_MODES.find(m => m.value === mode) || SLEEP_MODES[0];
  return `<div class="slp-actions-bar">
    ${tip(TIP.mode)}
    <span class="slp-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — FIXED MODE
// ============================================================
function renderFixedMode(b) {
  const sub = getSub(b, "fixed");
  const ms = Math.max(0, Number(sub.ms) || 0);

  return `
    <div class="slp-hint-box info">
      ⓘ Config riêng cho mode <b>Cố định</b> — không ảnh hưởng mode khác.
    </div>

    <div class="slp-section">
      <div class="slp-section-title">⏱️ Thời gian chờ</div>

      <div class="slp-field">
        <div class="pf-label-row">
          <label>Thời gian (ms) <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.fixed_ms)}
        </div>
        <input type="number" data-slp-field="ms"
               value="${ms}" min="0" step="100"
               placeholder="VD: 1000">
        <div class="slp-hint">
          Kết quả: chờ chính xác <code>${fmtMs(ms)}</code>.
          Hỗ trợ biểu thức <code>{{ }}</code>.
        </div>
      </div>

      <div class="slp-hint-box">
        <b>Semantics:</b> <code>await sleep(ms)</code>.
        Đơn giản, không có điều kiện dừng — luôn chờ đủ số ms.
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — RANDOM MODE
// ============================================================
function renderRandomMode(b) {
  const sub = getSub(b, "random");
  const min = Math.max(0, Number(sub.min) || 0);
  const max = Math.max(0, Number(sub.max) || 0);
  const valid = isValidRandom(sub);

  const badge = valid
    ? `<span class="slp-valid-badge">✓ ${fmtMs(min)} – ${fmtMs(max)}</span>`
    : `<span class="slp-invalid-badge">⚠ min > max</span>`;

  return `
    <div class="slp-hint-box info">
      ⓘ Config riêng cho mode <b>Ngẫu nhiên</b> — không ảnh hưởng mode khác.<br>
      Dùng để tránh bị detect bot (delay không đều đặn).
    </div>

    <div class="slp-section">
      <div class="slp-section-title">
        🎲 Khoảng ngẫu nhiên
        ${badge}
      </div>

      <div class="slp-grid-2">
        <div class="slp-field">
          <div class="pf-label-row">
            <label>Min (ms) <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.random_min)}
          </div>
          <input type="number" data-slp-field="min"
                 value="${min}" min="0" step="50"
                 placeholder="VD: 500">
        </div>

        <div class="slp-field">
          <div class="pf-label-row">
            <label>Max (ms) <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.random_max)}
          </div>
          <input type="number" data-slp-field="max"
                 value="${max}" min="0" step="50"
                 placeholder="VD: 2000">
        </div>
      </div>

      <div class="slp-hint-box">
        <b>Formula:</b> <code>ms = min + random() × (max - min)</code><br>
        Kết quả random đều trong khoảng <code>[min, max]</code>.
        Yêu cầu: <code>min ≤ max</code> và cả 2 >= 0.
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — UNTIL MODE
// ============================================================
function renderUntilMode(b) {
  const sub = getSub(b, "until");
  const cond = sub.cond != null ? String(sub.cond) : "{{ true }}";
  const maxMs = Number(sub.maxMs) || 0;
  const interval = Math.max(0, Number(sub.interval) || 0);
  const valid = isValidUntil(sub);

  const badge = valid
    ? `<span class="slp-valid-badge">✓ max ${fmtMs(maxMs)}</span>`
    : `<span class="slp-invalid-badge">⚠ maxMs ≤ 0</span>`;

  return `
    <div class="slp-hint-box info">
      ⓘ Config riêng cho mode <b>Đến khi</b> — không ảnh hưởng mode khác.<br>
      Poll cond mỗi <code>interval</code> ms → thoát khi TRUE
      hoặc timeout <code>maxMs</code>.
    </div>

    <div class="slp-section">
      <div class="slp-section-title">
        ⏳ Polling
        ${badge}
      </div>

      <div class="slp-field">
        <div class="pf-label-row">
          <label>Điều kiện <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.until_cond)}
        </div>
        <input type="text" data-slp-field="cond"
               value="${esc(cond)}"
               placeholder="VD: {{ ready === true }}"
               spellcheck="false">
        <div class="slp-hint">
          TRUE → thoát ngay. FALSE → chờ interval → lặp lại.
        </div>
      </div>

      <div class="slp-grid-2">
        <div class="slp-field">
          <div class="pf-label-row">
            <label>Max timeout (ms) <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.until_maxMs)}
          </div>
          <input type="number" data-slp-field="maxMs"
                 value="${maxMs}" min="1" step="1000"
                 placeholder="VD: 30000">
        </div>

        <div class="slp-field">
          <div class="pf-label-row">
            <label>Interval (ms)</label>
            ${tip(TIP.until_interval)}
          </div>
          <input type="number" data-slp-field="interval"
                 value="${interval}" min="0" step="100"
                 placeholder="VD: 500">
        </div>
      </div>

      <div class="slp-hint-box warn">
        <b>⚠ Bắt buộc:</b> <code>maxMs > 0</code> để tránh infinite loop.
        Nếu cond luôn FALSE và không có maxMs → sẽ treo flow vĩnh viễn.<br>
        <b>Throw:</b> <code>E_TIMEOUT</code> nếu vượt maxMs.
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = SLEEP_MODES.find(m => m.value === mode) || SLEEP_MODES[0];
  const chips = [];

  chips.push(`<span class="slp-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  const sub = getSub(b, mode);

  if (mode === "fixed") {
    const ms = Math.max(0, Number(sub.ms) || 0);
    chips.push(`<span class="slp-chip green">⏱ ${fmtMs(ms)}</span>`);
    if (ms === 0) chips.push(`<span class="slp-chip gray">no-op</span>`);
  } else if (mode === "random") {
    const min = Math.max(0, Number(sub.min) || 0);
    const max = Math.max(0, Number(sub.max) || 0);
    const valid = isValidRandom(sub);
    chips.push(`<span class="slp-chip purple">🎲 ${fmtMs(min)} – ${fmtMs(max)}</span>`);
    if (!valid) chips.push(`<span class="slp-chip red">⚠ min > max</span>`);
  } else if (mode === "until") {
    const cond = String(sub.cond || "?").slice(0, 40);
    chips.push(`<span class="slp-chip green">⏳ ${esc(cond)}</span>`);
    const maxMs = Number(sub.maxMs) || 0;
    const interval = Number(sub.interval) || 0;
    const valid = isValidUntil(sub);
    if (!valid) chips.push(`<span class="slp-chip red">⚠ maxMs ≤ 0</span>`);
    else chips.push(`<span class="slp-chip gray">max ${fmtMs(maxMs)}</span>`);
    if (interval > 0) chips.push(`<span class="slp-chip amber">interval ${interval}ms</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="slp-section">
    <div class="slp-section-title">👁 Preview</div>
    <div class="slp-preview">
      <div class="slp-preview-label">Tóm tắt</div>
      <div class="slp-preview-summary">${chips.join("")}</div>
      <div class="slp-preview-label">JSON sẽ lưu</div>
      <div class="slp-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

// ============================================================
// BUILD PREVIEW JSON
// ============================================================
function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "sleep", mode };

  if (mode === "fixed" && p.fixed && typeof p.fixed === "object") {
    obj.fixed = JSON.parse(JSON.stringify(p.fixed));
  } else if (mode === "random" && p.random && typeof p.random === "object") {
    obj.random = JSON.parse(JSON.stringify(p.random));
  } else if (mode === "until" && p.until && typeof p.until === "object") {
    obj.until = JSON.parse(JSON.stringify(p.until));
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
      input = `<input type="checkbox" data-slp-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-slp-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-slp-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="slp-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="slp-section">
    <div class="slp-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindSleepPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "fixed")       bindFixedMode(root, b, ctx);
  else if (mode === "random") bindRandomMode(root, b, ctx);
  else if (mode === "until")  bindUntilMode(root, b, ctx);

  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-slp-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.slpMode;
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

  const msInput = root.querySelector('[data-slp-field="ms"]');
  if (msInput) {
    const commit = () => {
      let v = msInput.value === "" ? 0 : Number(msInput.value);
      if (!Number.isFinite(v) || v < 0) v = 0;
      if (sub.ms === v) return;
      sub.ms = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    msInput.addEventListener("blur", commit);
    msInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); msInput.blur(); }
    });
  }
}

// ============================================================
// BIND — RANDOM MODE
// ============================================================
function bindRandomMode(root, b, ctx) {
  const sub = getSub(b, "random");

  const minInput = root.querySelector('[data-slp-field="min"]');
  const maxInput = root.querySelector('[data-slp-field="max"]');

  const commitMin = () => {
    let v = minInput.value === "" ? 0 : Number(minInput.value);
    if (!Number.isFinite(v) || v < 0) v = 0;
    if (sub.min === v) return;
    sub.min = v;
    if (typeof ctx.renderTable === "function") ctx.renderTable();
    refreshRandomBadge(root, b);
    refreshPreview(root, b, ctx);
  };

  const commitMax = () => {
    let v = maxInput.value === "" ? 0 : Number(maxInput.value);
    if (!Number.isFinite(v) || v < 0) v = 0;
    if (sub.max === v) return;
    sub.max = v;
    if (typeof ctx.renderTable === "function") ctx.renderTable();
    refreshRandomBadge(root, b);
    refreshPreview(root, b, ctx);
  };

  if (minInput) {
    minInput.addEventListener("blur", commitMin);
    minInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); minInput.blur(); }
    });
  }
  if (maxInput) {
    maxInput.addEventListener("blur", commitMax);
    maxInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); maxInput.blur(); }
    });
  }
}

// ============================================================
// BIND — UNTIL MODE
// ============================================================
function bindUntilMode(root, b, ctx) {
  const sub = getSub(b, "until");

  // Cond expression
  const condInput = root.querySelector('[data-slp-field="cond"]');
  if (condInput) {
    const commit = () => {
      const v = condInput.value;
      if (sub.cond === v) return;
      sub.cond = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    condInput.addEventListener("blur", commit);
    condInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); condInput.blur(); }
    });
  }

  // Numeric fields (maxMs, interval)
  const NUMERIC = {
    maxMs:    { min: 1, def: 30000 },
    interval: { min: 0, def: 500 }
  };

  root.querySelectorAll("[data-slp-field]").forEach(el => {
    const field = el.dataset.slpField;
    if (!NUMERIC[field]) return;
    const { min, def } = NUMERIC[field];

    const commit = () => {
      let v = el.value === "" ? def : Number(el.value);
      if (!Number.isFinite(v) || v < min) v = min;
      if (sub[field] === v) return;
      sub[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      if (field === "maxMs") refreshUntilBadge(root, b);
      refreshPreview(root, b, ctx);
    };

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
  root.querySelectorAll("[data-slp-adv]").forEach(el => {
    const key = el.dataset.slpAdv;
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
// HELPERS — Partial badge refresh
// ============================================================
function refreshRandomBadge(root, b) {
  const sub = getSub(b, "random");
  const title = root.querySelector(".slp-section-title");
  if (!title) return;

  // Chỉ refresh badge trong section đầu (không đụng preview)
  const previewLabel = root.querySelector(".slp-preview-summary");
  if (!previewLabel) return;

  // Tìm badge trong section title của mode (không phải section preview)
  const badges = title.querySelectorAll(".slp-valid-badge, .slp-invalid-badge");
  if (badges.length === 0) return;

  const badge = badges[0];
  const valid = isValidRandom(sub);
  const min = Math.max(0, Number(sub.min) || 0);
  const max = Math.max(0, Number(sub.max) || 0);

  const newCls = valid ? "slp-valid-badge" : "slp-invalid-badge";
  const newText = valid
    ? `✓ ${fmtMs(min)} – ${fmtMs(max)}`
    : `⚠ min > max`;
  const tmp = document.createElement("span");
  tmp.className = newCls;
  tmp.textContent = newText;
  badge.replaceWith(tmp);
}

function refreshUntilBadge(root, b) {
  const sub = getSub(b, "until");
  const title = root.querySelector(".slp-section-title");
  if (!title) return;

  const badges = title.querySelectorAll(".slp-valid-badge, .slp-invalid-badge");
  if (badges.length === 0) return;

  const badge = badges[0];
  const valid = isValidUntil(sub);
  const maxMs = Number(sub.maxMs) || 0;

  const newCls = valid ? "slp-valid-badge" : "slp-invalid-badge";
  const newText = valid
    ? `✓ max ${fmtMs(maxMs)}`
    : `⚠ maxMs ≤ 0`;
  const tmp = document.createElement("span");
  tmp.className = newCls;
  tmp.textContent = newText;
  badge.replaceWith(tmp);
}

// ============================================================
// HELPERS — Refresh preview partial
// ============================================================
function refreshPreview(root, b, ctx) {
  const preview = root.querySelector(".slp-preview");
  if (!preview) return;
  const mode = getMode(b);
  const modeInfo = SLEEP_MODES.find(m => m.value === mode) || SLEEP_MODES[0];
  const sub = getSub(b, mode);

  const summaryEl = preview.querySelector(".slp-preview-summary");
  if (summaryEl) {
    const chips = [`<span class="slp-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    if (mode === "fixed") {
      const ms = Math.max(0, Number(sub.ms) || 0);
      chips.push(`<span class="slp-chip green">⏱ ${fmtMs(ms)}</span>`);
      if (ms === 0) chips.push(`<span class="slp-chip gray">no-op</span>`);
    } else if (mode === "random") {
      const min = Math.max(0, Number(sub.min) || 0);
      const max = Math.max(0, Number(sub.max) || 0);
      const valid = isValidRandom(sub);
      chips.push(`<span class="slp-chip purple">🎲 ${fmtMs(min)} – ${fmtMs(max)}</span>`);
      if (!valid) chips.push(`<span class="slp-chip red">⚠ min > max</span>`);
    } else if (mode === "until") {
      const cond = String(sub.cond || "?").slice(0, 40);
      chips.push(`<span class="slp-chip green">⏳ ${esc(cond)}</span>`);
      const maxMs = Number(sub.maxMs) || 0;
      const interval = Number(sub.interval) || 0;
      const valid = isValidUntil(sub);
      if (!valid) chips.push(`<span class="slp-chip red">⚠ maxMs ≤ 0</span>`);
      else chips.push(`<span class="slp-chip gray">max ${fmtMs(maxMs)}</span>`);
      if (interval > 0) chips.push(`<span class="slp-chip amber">interval ${interval}ms</span>`);
    }

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".slp-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("sleep", {
  render: (b, ctx) => renderSleepPanel(b, ctx),
  bind:   (b, ctx) => bindSleepPanel(b, ctx)
});