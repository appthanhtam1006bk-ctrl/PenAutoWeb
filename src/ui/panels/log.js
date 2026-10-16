// ============================================================
// PenAutoWeb — Panel: log (master)
// ⭐ v3.16.0: 3 mode — message / structured / table
//             + NESTED structure: b.params.message / .structured /
//               .table
//             + Mode message:    log string đơn giản
//             + Mode structured: log object → pretty JSON multi-line
//             + Mode table:      log array of objects → bảng text
//             + Level picker dạng button grid (4 mức: debug/info/warn/error)
//             + Live JSON validation badge cho structured/table data
//             + CSS prefix .logm- để tránh conflict với .log-* của
//               logpane trong Designer
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  LOG_MODES,
  LOG_LEVELS,
  LOG_MESSAGE_DEFAULTS,
  LOG_STRUCTURED_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ ghi log:\n\n" +
        "• Message     — Log 1 dòng string đơn giản\n" +
        "                 VD: 'User {{ username }} đã login'\n\n" +
        "• Structured  — Log object → pretty JSON multi-line\n" +
        "                 VD: { user, action, ts }\n\n" +
        "• Table       — Log mảng objects → bảng text căn cột\n" +
        "                 VD: [{ SKU, SL }, ...]\n\n" +
        "Mỗi mode có config riêng — đổi mode không ghi đè.",

  level: "Mức log (chỉ ảnh hưởng hiển thị + filter, không dừng flow):\n\n" +
         "• Debug — Chi tiết kỹ thuật, ẩn mặc định\n" +
         "• Info  — Thông tin bình thường\n" +
         "• Warn  — Cảnh báo (màu vàng trong log)\n" +
         "• Error — Lỗi (màu đỏ trong log)\n\n" +
         "⚠ Không throw error — flow tiếp tục bình thường.",

  // ─── Message mode ──────────────────────────────────────────
  message_text: "Nội dung message.\n\n" +
                "Hỗ trợ biểu thức {{ }}.\n" +
                "VD:\n" +
                "  User {{ username }} đã login\n" +
                "  Tổng đơn: {{ orders.length }}\n" +
                "  Đã xử lý {{ processed }}/{{ total }}",

  // ─── Structured mode ───────────────────────────────────────
  structured_label: "Nhãn ngắn để phân biệt log entry.\n\n" +
                    "Optional — hiển thị trên dòng đầu tiên.\n" +
                    "VD: user_action, api_result, checkout_state",

  structured_data: "Object JSON cần log.\n\n" +
                   "Hỗ trợ biểu thức {{ }} trong value.\n" +
                   "VM sẽ evaluate toàn bộ data trước khi log.\n\n" +
                   "VD:\n" +
                   "  { \"user\": \"{{ username }}\",\n" +
                   "    \"ts\": \"{{ now() }}\" }\n\n" +
                   "Output: pretty JSON multi-line trong log panel.",

  // ─── Table mode ────────────────────────────────────────────
  table_label: "Nhãn ngắn để phân biệt bảng trong log.\n\n" +
               "Optional — hiển thị trên dòng đầu tiên.\n" +
               "VD: danh_sách_sp, top5_doanh_thu",

  table_data: "Mảng objects cần hiển thị dạng bảng.\n\n" +
              "Hỗ trợ biểu thức {{ }}.\n" +
              "Thường dùng: {{ items }} từ extract hoặc read binding.\n\n" +
              "VD:\n" +
              "  [ { \"SKU\": \"A1\", \"SL\": 10 },\n" +
              "    { \"SKU\": \"A2\", \"SL\": 25 } ]\n\n" +
              "Output: bảng text căn cột trong log panel.\n" +
              "Giới hạn: 100 dòng đầu, cột rộng tối đa 40 ký tự.",

  // ─── Preview ───────────────────────────────────────────────
  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const LOG_CSS = /* css */ `
.logm-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.logm-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.logm-mode-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.logm-mode-btn {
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
.logm-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.logm-mode-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.logm-mode-btn-icon { font-size: 18px; line-height: 1; }
.logm-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.logm-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.logm-mode-btn.active .logm-mode-btn-desc { color: #93c5fd; }

.logm-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.logm-section:last-child { margin-bottom: 0; }
.logm-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.logm-section-title .logm-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.logm-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.logm-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.logm-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.logm-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.logm-field {
  display: flex; flex-direction: column; gap: 4px;
}
.logm-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.logm-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.logm-field .logm-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.logm-field input[type=text],
.logm-field textarea {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.logm-field textarea {
  font-family: ui-monospace, monospace;
  resize: vertical;
  min-height: 60px;
  line-height: 1.5;
}
.logm-field input[data-logm-field="message"] {
  font-family: ui-monospace, monospace;
}
.logm-field input:focus,
.logm-field textarea:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.logm-field input::placeholder,
.logm-field textarea::placeholder { color: var(--text-4); font-style: italic; }

/* ---- Level picker ---- */
.logm-level-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.logm-level-btn {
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
.logm-level-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.logm-level-icon { font-size: 15px; line-height: 1; }
.logm-level-label { font-size: 11px; font-weight: 600; white-space: nowrap; }

.logm-level-btn.debug.active {
  background: #1e293b;
  border-color: #475569;
  color: #94a3b8;
  box-shadow: 0 0 0 1px #475569;
}
.logm-level-btn.info.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.logm-level-btn.warn.active {
  background: #422006;
  border-color: #d97706;
  color: #fbbf24;
  box-shadow: 0 0 0 1px #d97706;
}
.logm-level-btn.error.active {
  background: #450a0a;
  border-color: #dc2626;
  color: #fecaca;
  box-shadow: 0 0 0 1px #dc2626;
}

/* ---- JSON validation badge ---- */
.logm-json-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  border-radius: 10px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .03em;
  margin-left: 4px;
}
.logm-json-badge.ok {
  background: #064e3b;
  color: #a7f3d0;
  border: 1px solid #059669;
}
.logm-json-badge.empty {
  background: var(--bg-elevated);
  color: var(--text-4);
  border: 1px solid var(--border-2);
}
.logm-json-badge.warn {
  background: #422006;
  color: #fbbf24;
  border: 1px solid #92400e;
}
.logm-json-badge.err {
  background: #450a0a;
  color: #fecaca;
  border: 1px solid #b91c1c;
}

/* ---- Preview ---- */
.logm-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.logm-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.logm-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.logm-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.logm-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.logm-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.logm-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.logm-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.logm-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.logm-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.logm-preview-code {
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
  .logm-mode-grid { grid-template-columns: 1fr; }
  .logm-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .logm-level-grid { grid-template-columns: repeat(2, 1fr); }
  .logm-level-btn { flex-direction: row; justify-content: center; padding: 8px 10px; gap: 8px; }
}
`;

injectCss("paw-panel-log", LOG_CSS);

// ============================================================
// HELPERS
// ============================================================
/** @param {string} id @returns {any} */

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const tip = (text) => `<span class="pf-tip" data-tip="${esc(text)}">?</span>`;

function getLevelInfo(value) {
  return LOG_LEVELS.find(x => x.value === value) || LOG_LEVELS[1];
}

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return LOG_MODES.some(x => x.value === m) ? m : "message";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "message")         b.params.message    = JSON.parse(JSON.stringify(LOG_MESSAGE_DEFAULTS));
    else if (mode === "structured") b.params.structured = JSON.parse(JSON.stringify(LOG_STRUCTURED_DEFAULTS));
    else if (mode === "table")      b.params.table      = { level: "info", label: "", data: [] };
  } else {
    // Normalize data field theo mode
    if (mode === "structured") {
      if (!sub.data || typeof sub.data !== "object" || Array.isArray(sub.data) || sub.data === null) {
        sub.data = {};
      }
    } else if (mode === "table") {
      if (!Array.isArray(sub.data)) sub.data = [];
    }
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getLevel(sub) {
  const lv = sub?.level;
  return LOG_LEVELS.some(x => x.value === lv) ? lv : "info";
}

// ============================================================
// JSON HELPERS
// ============================================================
function stringifyData(v, expectType) {
  if (expectType === "array") {
    if (!Array.isArray(v) || v.length === 0) return "";
    try { return JSON.stringify(v, null, 2); } catch { return ""; }
  }
  // object
  if (!v || typeof v !== "object" || Array.isArray(v) || v === null) return "";
  if (Object.keys(v).length === 0) return "";
  try { return JSON.stringify(v, null, 2); } catch { return ""; }
}

function validateJsonData(str, expectType) {
  const s = String(str ?? "").trim();

  // Empty → valid với count 0 (dùng default)
  if (s === "" || s === "{}" || s === "[]") {
    if (expectType === "array") return { ok: true, value: [], count: 0, label: "0 row" };
    return { ok: true, value: {}, count: 0, label: "0 key" };
  }

  let parsed;
  try { parsed = JSON.parse(s); }
  catch (e) { return { ok: false, error: e.message }; }

  if (expectType === "array") {
    if (!Array.isArray(parsed)) {
      return { ok: false, error: "không phải array" };
    }
    const n = parsed.length;
    return { ok: true, value: parsed, count: n, label: n + " row" + (n !== 1 ? "s" : "") };
  }

  // object
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "không phải object" };
  }
  const n = Object.keys(parsed).length;
  return { ok: true, value: parsed, count: n, label: n + " key" + (n !== 1 ? "s" : "") };
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderLogPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "message"    ? renderMessageMode(b)    : ""}
    ${mode === "structured" ? renderStructuredMode(b) : ""}
    ${mode === "table"      ? renderTableMode(b)      : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = LOG_MODES.map(m => `
    <button type="button"
            class="logm-mode-btn${m.value === currentMode ? " active" : ""}"
            data-logm-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="logm-mode-btn-icon">${m.icon}</span>
      <span class="logm-mode-btn-label">${esc(m.label)}</span>
      <span class="logm-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="logm-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = LOG_MODES.find(m => m.value === mode) || LOG_MODES[0];
  return `<div class="logm-actions-bar">
    ${tip(TIP.mode)}
    <span class="logm-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — LEVEL PICKER (shared)
// ============================================================
function renderLevelPicker(currentLevel) {
  const btns = LOG_LEVELS.map(l => `
    <button type="button"
            class="logm-level-btn ${esc(l.value)}${l.value === currentLevel ? " active" : ""}"
            data-logm-level="${esc(l.value)}"
            title="${esc(l.label)}">
      <span class="logm-level-icon">${esc(l.icon)}</span>
      <span class="logm-level-label">${esc(l.label)}</span>
    </button>
  `).join("");
  return `<div class="logm-level-grid">${btns}</div>`;
}

// ============================================================
// RENDER — MESSAGE MODE
// ============================================================
function renderMessageMode(b) {
  const sub = getSub(b, "message");
  const level = getLevel(sub);
  const message = sub.message != null ? String(sub.message) : "";

  return `
    <div class="logm-hint-box info">
      ⓘ Config riêng cho mode <b>Message</b> — không ảnh hưởng mode khác.
    </div>

    <div class="logm-section">
      <div class="logm-section-title">🎚️ Mức log</div>
      ${renderLevelPicker(level)}
    </div>

    <div class="logm-section">
      <div class="logm-section-title">💬 Message</div>

      <div class="logm-field">
        <div class="pf-label-row">
          <label>Nội dung <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.message_text)}
        </div>
        <textarea data-logm-field="message" rows="3"
                  placeholder="VD: User {{ username }} đã login"
                  spellcheck="false">${esc(message)}</textarea>
        <div class="logm-hint">
          Hỗ trợ <code>{{ }}</code>. Kết quả evaluate sẽ được log nguyên văn.
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — STRUCTURED MODE
// ============================================================
function renderStructuredMode(b) {
  const sub = getSub(b, "structured");
  const level = getLevel(sub);
  const label = sub.label != null ? String(sub.label) : "";
  const dataStr = stringifyData(sub.data, "object");
  const valid = validateJsonData(dataStr, "object");
  const badge = buildBadge(valid, "object");

  return `
    <div class="logm-hint-box info">
      ⓘ Config riêng cho mode <b>Structured</b> — không ảnh hưởng mode khác.<br>
      Output: pretty JSON multi-line trong log panel.
    </div>

    <div class="logm-section">
      <div class="logm-section-title">🎚️ Mức log</div>
      ${renderLevelPicker(level)}
    </div>

    <div class="logm-section">
      <div class="logm-section-title">📦 Structured data</div>

      <div class="logm-field">
        <div class="pf-label-row">
          <label>Label</label>
          ${tip(TIP.structured_label)}
        </div>
        <input type="text" data-logm-field="label"
               value="${esc(label)}"
               placeholder="VD: user_action (optional)"
               spellcheck="false">
      </div>

      <div class="logm-field">
        <div class="pf-label-row">
          <label>Data (object)</label>
          ${badge}
          ${tip(TIP.structured_data)}
        </div>
        <textarea data-logm-field="data" rows="6"
                  placeholder='{ "user": "{{ username }}", "ts": "{{ now() }}" }'
                  spellcheck="false">${esc(dataStr)}</textarea>
        <div class="logm-hint">
          Object JSON. Để trống = <code>{}</code>.
          VM evaluate <code>{{ }}</code> trong value trước khi log.
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — TABLE MODE
// ============================================================
function renderTableMode(b) {
  const sub = getSub(b, "table");
  const level = getLevel(sub);
  const label = sub.label != null ? String(sub.label) : "";
  const dataStr = stringifyData(sub.data, "array");
  const valid = validateJsonData(dataStr, "array");
  const badge = buildBadge(valid, "array");

  return `
    <div class="logm-hint-box info">
      ⓘ Config riêng cho mode <b>Table</b> — không ảnh hưởng mode khác.<br>
      Output: bảng text căn cột (max 100 dòng, cột ≤ 40 ký tự).
    </div>

    <div class="logm-section">
      <div class="logm-section-title">🎚️ Mức log</div>
      ${renderLevelPicker(level)}
    </div>

    <div class="logm-section">
      <div class="logm-section-title">📊 Table data</div>

      <div class="logm-field">
        <div class="pf-label-row">
          <label>Label</label>
          ${tip(TIP.table_label)}
        </div>
        <input type="text" data-logm-field="label"
               value="${esc(label)}"
               placeholder="VD: danh_sách_sp (optional)"
               spellcheck="false">
      </div>

      <div class="logm-field">
        <div class="pf-label-row">
          <label>Data (array of objects)</label>
          ${badge}
          ${tip(TIP.table_data)}
        </div>
        <textarea data-logm-field="data" rows="8"
                  placeholder='[ { "SKU": "A1", "SL": 10 }, { "SKU": "A2", "SL": 25 } ]'
                  spellcheck="false">${esc(dataStr)}</textarea>
        <div class="logm-hint">
          Array JSON. Để trống = <code>[]</code>.
          Thường dùng <code>{{ items }}</code> từ extract/read binding.
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// BUILD — JSON VALIDATION BADGE
// ============================================================
function buildBadge(valid, expectType) {
  if (!valid.ok) {
    return `<span class="logm-json-badge err" title="JSON lỗi: ${esc(valid.error || "")}">⚠ ${esc(valid.error || "invalid")}</span>`;
  }
  if (valid.count === 0) {
    return `<span class="logm-json-badge empty">empty</span>`;
  }
  return `<span class="logm-json-badge ok">✓ ${esc(valid.label)}</span>`;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = LOG_MODES.find(m => m.value === mode) || LOG_MODES[0];
  const chips = [];

  chips.push(`<span class="logm-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  const sub = getSub(b, mode);
  const level = getLevel(sub);
  const levelInfo = getLevelInfo(level);

  // Level chip với màu theo level
  const levelCls = level === "error" ? "red"
                : level === "warn"  ? "amber"
                : level === "debug" ? "gray"
                : "purple";
  chips.push(`<span class="logm-chip ${levelCls}">${esc(levelInfo.icon)} ${esc(levelInfo.label)}</span>`);

  if (mode === "message") {
    const msg = String(sub.message || "").slice(0, 50);
    if (msg) chips.push(`<span class="logm-chip green">${esc(msg)}</span>`);
    else chips.push(`<span class="logm-chip gray">(chưa có message)</span>`);
  } else if (mode === "structured") {
    if (sub.label) chips.push(`<span class="logm-chip green">[${esc(String(sub.label).slice(0, 25))}]</span>`);
    const keys = sub.data && typeof sub.data === "object" && !Array.isArray(sub.data)
      ? Object.keys(sub.data).length : 0;
    chips.push(`<span class="logm-chip gray">${keys} key${keys !== 1 ? "s" : ""}</span>`);
  } else if (mode === "table") {
    if (sub.label) chips.push(`<span class="logm-chip green">[${esc(String(sub.label).slice(0, 25))}]</span>`);
    const n = Array.isArray(sub.data) ? sub.data.length : 0;
    chips.push(`<span class="logm-chip gray">${n} row${n !== 1 ? "s" : ""}</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="logm-section">
    <div class="logm-section-title">👁 Preview</div>
    <div class="logm-preview">
      <div class="logm-preview-label">Tóm tắt</div>
      <div class="logm-preview-summary">${chips.join("")}</div>
      <div class="logm-preview-label">JSON sẽ lưu</div>
      <div class="logm-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

// ============================================================
// BUILD PREVIEW JSON
// ============================================================
function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "log", mode };

  if (mode === "message" && p.message && typeof p.message === "object") {
    obj.message = JSON.parse(JSON.stringify(p.message));
  } else if (mode === "structured" && p.structured && typeof p.structured === "object") {
    obj.structured = {
      level: p.structured.level || "info",
      label: p.structured.label || "",
      data: (p.structured.data && typeof p.structured.data === "object" && !Array.isArray(p.structured.data))
        ? JSON.parse(JSON.stringify(p.structured.data))
        : {}
    };
  } else if (mode === "table" && p.table && typeof p.table === "object") {
    obj.table = {
      level: p.table.level || "info",
      label: p.table.label || "",
      data: Array.isArray(p.table.data) ? JSON.parse(JSON.stringify(p.table.data)) : []
    };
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
      input = `<input type="checkbox" data-logm-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-logm-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-logm-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="logm-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="logm-section">
    <div class="logm-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindLogPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "message")         bindMessageMode(root, b, ctx);
  else if (mode === "structured") bindStructuredMode(root, b, ctx);
  else if (mode === "table")      bindTableMode(root, b, ctx);

  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-logm-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.logmMode;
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
// BIND — LEVEL PICKER (in-place update)
// ============================================================
function bindLevelPicker(root, sub, b, ctx) {
  root.querySelectorAll("[data-logm-level]").forEach(btn => {
    btn.addEventListener("click", () => {
      const v = btn.dataset.logmLevel;
      if (getLevel(sub) === v) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.level = v;

      // In-place active state update
      root.querySelectorAll("[data-logm-level]").forEach(b2 => {
        b2.classList.toggle("active", b2.dataset.logmLevel === v);
      });

      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  });
}

// ============================================================
// BIND — MESSAGE MODE
// ============================================================
function bindMessageMode(root, b, ctx) {
  const sub = getSub(b, "message");
  bindLevelPicker(root, sub, b, ctx);

  const msgInput = root.querySelector('[data-logm-field="message"]');
  if (msgInput) {
    let previewTimer = null;
    const debouncePreview = () => {
      if (previewTimer) clearTimeout(previewTimer);
      previewTimer = setTimeout(() => {
        refreshPreview(root, b, ctx, { liveMessage: msgInput.value });
        previewTimer = null;
      }, 200);
    };
    msgInput.addEventListener("input", debouncePreview);

    const commit = () => {
      const v = msgInput.value;
      if (sub.message === v) return;
      sub.message = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    msgInput.addEventListener("blur", commit);
  }
}

// ============================================================
// BIND — STRUCTURED MODE
// ============================================================
function bindStructuredMode(root, b, ctx) {
  const sub = getSub(b, "structured");
  bindLevelPicker(root, sub, b, ctx);

  // Label
  const labelInput = root.querySelector('[data-logm-field="label"]');
  if (labelInput) {
    const commit = () => {
      const v = labelInput.value;
      if (sub.label === v) return;
      sub.label = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    labelInput.addEventListener("blur", commit);
    labelInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); labelInput.blur(); }
    });
  }

  // Data JSON textarea
  bindJsonTextarea(root, sub, b, ctx, "object");
}

// ============================================================
// BIND — TABLE MODE
// ============================================================
function bindTableMode(root, b, ctx) {
  const sub = getSub(b, "table");
  bindLevelPicker(root, sub, b, ctx);

  // Label
  const labelInput = root.querySelector('[data-logm-field="label"]');
  if (labelInput) {
    const commit = () => {
      const v = labelInput.value;
      if (sub.label === v) return;
      sub.label = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    labelInput.addEventListener("blur", commit);
    labelInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); labelInput.blur(); }
    });
  }

  // Data JSON textarea
  bindJsonTextarea(root, sub, b, ctx, "array");
}

// ============================================================
// BIND — JSON TEXTAREA (shared cho structured + table)
// ============================================================
function bindJsonTextarea(root, sub, b, ctx, expectType) {
  const ta = root.querySelector('[data-logm-field="data"]');
  if (!ta) return;

  // Debounce badge update khi gõ
  let badgeTimer = null;
  const refreshBadge = () => {
    const field = ta.closest(".logm-field");
    if (!field) return;
    const oldBadge = field.querySelector(".logm-json-badge");
    if (!oldBadge) return;
    const valid = validateJsonData(ta.value, expectType);
    const newBadgeHtml = buildBadge(valid, expectType);
    const tmp = document.createElement("span");
    tmp.innerHTML = newBadgeHtml;
    const newBadge = tmp.firstElementChild;
    if (newBadge) oldBadge.replaceWith(newBadge);
  };

  ta.addEventListener("input", () => {
    if (badgeTimer) clearTimeout(badgeTimer);
    badgeTimer = setTimeout(() => {
      refreshBadge();
      // Live preview update với giá trị đã parse (nếu valid)
      const v = validateJsonData(ta.value, expectType);
      if (v.ok) refreshPreview(root, b, ctx, { liveData: v.value });
      badgeTimer = null;
    }, 200);
  });

  // Commit on blur — chỉ commit nếu valid
  const commit = () => {
    const v = validateJsonData(ta.value, expectType);
    if (!v.ok) {
      if (typeof ctx.toastWarn === "function") {
        ctx.toastWarn("JSON không hợp lệ", v.error || "không parse được");
      }
      return;
    }
    // So sánh với giá trị hiện tại
    const curStr = stringifyData(sub.data, expectType);
    if (curStr === ta.value) return;
    sub.data = v.value;
    if (typeof ctx.renderTable === "function") ctx.renderTable();
    refreshPreview(root, b, ctx);
  };
  ta.addEventListener("blur", commit);
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-logm-adv]").forEach(el => {
    const key = el.dataset.logmAdv;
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
function refreshPreview(root, b, ctx, opts = {}) {
  const preview = root.querySelector(".logm-preview");
  if (!preview) return;
  const mode = getMode(b);
  const modeInfo = LOG_MODES.find(m => m.value === mode) || LOG_MODES[0];
  const sub = getSub(b, mode);
  const level = getLevel(sub);
  const levelInfo = getLevelInfo(level);

  const summaryEl = preview.querySelector(".logm-preview-summary");
  if (summaryEl) {
    const chips = [`<span class="logm-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    const levelCls = level === "error" ? "red"
                    : level === "warn"  ? "amber"
                    : level === "debug" ? "gray"
                    : "purple";
    chips.push(`<span class="logm-chip ${levelCls}">${esc(levelInfo.icon)} ${esc(levelInfo.label)}</span>`);

    if (mode === "message") {
      const rawMsg = opts.liveMessage != null ? opts.liveMessage : (sub.message || "");
      const msg = String(rawMsg).slice(0, 50);
      if (msg) chips.push(`<span class="logm-chip green">${esc(msg)}</span>`);
      else chips.push(`<span class="logm-chip gray">(chưa có message)</span>`);
    } else if (mode === "structured") {
      if (sub.label) chips.push(`<span class="logm-chip green">[${esc(String(sub.label).slice(0, 25))}]</span>`);
      const data = opts.liveData != null ? opts.liveData : sub.data;
      const keys = data && typeof data === "object" && !Array.isArray(data)
        ? Object.keys(data).length : 0;
      chips.push(`<span class="logm-chip gray">${keys} key${keys !== 1 ? "s" : ""}</span>`);
    } else if (mode === "table") {
      if (sub.label) chips.push(`<span class="logm-chip green">[${esc(String(sub.label).slice(0, 25))}]</span>`);
      const data = opts.liveData != null ? opts.liveData : sub.data;
      const n = Array.isArray(data) ? data.length : 0;
      chips.push(`<span class="logm-chip gray">${n} row${n !== 1 ? "s" : ""}</span>`);
    }

    summaryEl.innerHTML = chips.join("");
  }

  // Code preview — nếu có live data thì tạm build từ data đó
  const codeEl = preview.querySelector(".logm-preview-code");
  if (codeEl) {
    if (opts.liveData != null || opts.liveMessage != null) {
      codeEl.textContent = buildPreviewJSONWithOverrides(b, mode, opts);
    } else {
      codeEl.textContent = buildPreviewJSON(b, mode);
    }
  }
}

// Build preview JSON với giá trị override (live editing)
function buildPreviewJSONWithOverrides(b, mode, opts) {
  const p = b.params || {};
  const obj = { type: "log", mode };

  if (mode === "message" && p.message && typeof p.message === "object") {
    const msg = { ...p.message };
    if (opts.liveMessage != null) msg.message = opts.liveMessage;
    obj.message = JSON.parse(JSON.stringify(msg));
  } else if (mode === "structured" && p.structured && typeof p.structured === "object") {
    const data = opts.liveData != null ? opts.liveData : p.structured.data;
    obj.structured = {
      level: p.structured.level || "info",
      label: p.structured.label || "",
      data: (data && typeof data === "object" && !Array.isArray(data))
        ? JSON.parse(JSON.stringify(data))
        : {}
    };
  } else if (mode === "table" && p.table && typeof p.table === "object") {
    const data = opts.liveData != null ? opts.liveData : p.table.data;
    obj.table = {
      level: p.table.level || "info",
      label: p.table.label || "",
      data: Array.isArray(data) ? JSON.parse(JSON.stringify(data)) : []
    };
  }

  for (const f of ADVANCED_FIELDS) {
    const v = p[f.key];
    if (v !== undefined && v !== "" && v !== 0 && v !== false) obj[f.key] = v;
  }

  try { return JSON.stringify(obj, null, 2); }
  catch { return "(lỗi serialize)"; }
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("log", {
  render: (b, ctx) => renderLogPanel(b, ctx),
  bind:   (b, ctx) => bindLogPanel(b, ctx)
});