// ============================================================
// PenAutoWeb — Panel: throw (master)
// ⭐ v3.15.0: 3 mode — message / structured / preset
//             + NESTED structure: b.params.message / .structured / .preset
//             + Mode message: throw string đơn giản
//             + Mode structured: code + message + meta (JSON)
//             + Mode preset: chọn từ 8 preset codes (khớp ErrCode)
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  THROW_MODES,
  THROW_PRESETS,
  THROW_MESSAGE_DEFAULTS,
  THROW_STRUCTURED_DEFAULTS,
  THROW_PRESET_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ throw:\n\n" +
        "• Message    — Throw với message string\n" +
        "                 (đơn giản, giống legacy)\n\n" +
        "• Structured — Throw với { code, message, meta }\n" +
        "                 (catch phân loại theo code)\n\n" +
        "• Preset     — Chọn từ 8 error code có sẵn\n" +
        "                 (khớp với ErrCode trong hệ thống)",

  // Message
  message_error: "Nội dung lỗi (message).\n\n" +
                 "Hỗ trợ biểu thức {{ }}.\n\n" +
                 "VD: Không tìm thấy user\n" +
                 "    Lỗi xử lý: {{ error.message }}\n" +
                 "    Timeout khi gọi API {{ apiName }}",

  // Structured
  structured_code: "Mã lỗi (phải là 1 trong ErrCode hợp lệ).\n\n" +
                   "Whitelist:\n" +
                   "  · E_TIMEOUT  — Quá thời gian\n" +
                   "  · E_SELECTOR — Không tìm thấy element\n" +
                   "  · E_NAV      — Điều hướng thất bại\n" +
                   "  · E_DATA     — Dữ liệu không hợp lệ\n" +
                   "  · E_NET      — Lỗi mạng\n" +
                   "  · E_USER     — Lỗi người dùng\n" +
                   "  · E_INTERNAL — Lỗi nội bộ\n" +
                   "  · E_ABORTED  — Bị hủy",

  structured_message: "Nội dung lỗi (message).\nHỗ trợ biểu thức {{ }}.",

  structured_meta: "Metadata bổ sung (object JSON).\n\n" +
                   "Hỗ trợ {{ }} trong value.\n\n" +
                   "VD:\n" +
                   '  { "field": "email", "value": "{{ input }}" }\n' +
                   '  { "endpoint": "/api/users", "retries": 3 }',

  // Preset
  preset_select: "Chọn preset error code.\n\n" +
                 "Mỗi preset map tới 1 ErrCode chuẩn.\n" +
                 "Message sẽ được override bởi field bên dưới (nếu có).",

  preset_message: "Message override (tùy chọn).\n\n" +
                  "Để trống → dùng message mặc định của preset.\n\n" +
                  "VD:\n" +
                  "  Timeout khi gọi API {{ apiName }} sau {{ timeout }}ms",

  preset_meta: "Metadata bổ sung (object JSON).\nHỗ trợ {{ }} trong value.",

  // Shared
  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const THROW_CSS = /* css */ `
.thr-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.thr-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.thr-mode-grid {
  display: grid; grid-template-columns: repeat(3, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.thr-mode-btn {
  font: inherit; padding: 10px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.thr-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.thr-mode-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.thr-mode-btn-icon { font-size: 18px; line-height: 1; }
.thr-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.thr-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.thr-mode-btn.active .thr-mode-btn-desc { color: #93c5fd; }

.thr-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.thr-section:last-child { margin-bottom: 0; }
.thr-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3); padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.thr-section-title .thr-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.thr-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.thr-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.thr-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.thr-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.thr-field {
  display: flex; flex-direction: column; gap: 4px;
}
.thr-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.thr-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.thr-field .thr-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.thr-field input[type=text],
.thr-field select,
.thr-field textarea {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.thr-field textarea {
  font-family: ui-monospace, monospace;
  resize: vertical;
  min-height: 60px;
  line-height: 1.5;
}
.thr-field input:focus,
.thr-field select:focus,
.thr-field textarea:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.thr-field input::placeholder,
.thr-field textarea::placeholder { color: var(--text-4); font-style: italic; }

/* ---- Preset grid ---- */
.thr-preset-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.thr-preset-btn {
  font: inherit; font-size: 11px;
  padding: 8px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.thr-preset-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.thr-preset-btn.active {
  background: #7f1d1d; border-color: #b91c1c;
  color: #fecaca; font-weight: 600;
  box-shadow: 0 0 0 1px #b91c1c;
}
.thr-preset-btn-label {
  font-size: 11px; font-weight: 600; white-space: nowrap;
}
.thr-preset-btn-code {
  font-size: 9.5px; font-family: ui-monospace, monospace;
  color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.thr-preset-btn.active .thr-preset-btn-code { color: #fca5a5; }

/* ---- Preview ---- */
.thr-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.thr-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.thr-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.thr-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.thr-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.thr-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.thr-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.thr-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.thr-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.thr-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.thr-preview-code {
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
  .thr-mode-grid { grid-template-columns: 1fr; }
  .thr-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .thr-preset-grid { grid-template-columns: repeat(2, 1fr); }
}
`;

injectCss("paw-panel-throw", THROW_CSS);

// ============================================================
// HELPERS
// ============================================================
/** @param {string} id @returns {any} */

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const tip = (text) => `<span class="pf-tip" data-tip="${esc(text)}">?</span>`;

const VALID_CODES = new Set([
  "E_TIMEOUT", "E_SELECTOR", "E_NAV", "E_DATA", "E_NET",
  "E_USER", "E_INTERNAL", "E_ABORTED"
]);

/**
 * Serialize meta object → chuỗi JSON compact cho input field.
 */
function stringifyMeta(meta) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return "{}";
  const keys = Object.keys(meta);
  if (keys.length === 0) return "{}";
  try { return JSON.stringify(meta); }
  catch { return "{}"; }
}

/**
 * Parse chuỗi JSON → object. Trả về null nếu lỗi.
 */
function parseMetaJson(str) {
  const s = String(str ?? "").trim();
  if (s === "" || s === "{}") return {};
  try {
    const o = JSON.parse(s);
    if (o && typeof o === "object" && !Array.isArray(o)) return o;
    return null;
  } catch { return null; }
}

/**
 * Lookup preset code từ preset key.
 */
function getPresetCode(presetKey) {
  const p = THROW_PRESETS.find(x => x.value === presetKey);
  return p?.code || "E_USER";
}

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return THROW_MODES.some(x => x.value === m) ? m : "message";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "message")         b.params.message    = JSON.parse(JSON.stringify(THROW_MESSAGE_DEFAULTS));
    else if (mode === "structured") b.params.structured = JSON.parse(JSON.stringify(THROW_STRUCTURED_DEFAULTS));
    else if (mode === "preset")     b.params.preset     = JSON.parse(JSON.stringify(THROW_PRESET_DEFAULTS));
  } else {
    // Normalize meta
    if ((mode === "structured" || mode === "preset")) {
      if (!sub.meta || typeof sub.meta !== "object" || Array.isArray(sub.meta)) sub.meta = {};
    }
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

// ============================================================
// RENDER — MAIN
// ============================================================
function renderThrowPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "message"    ? renderMessageMode(b)    : ""}
    ${mode === "structured" ? renderStructuredMode(b) : ""}
    ${mode === "preset"     ? renderPresetMode(b)     : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = THROW_MODES.map(m => `
    <button type="button"
            class="thr-mode-btn${m.value === currentMode ? " active" : ""}"
            data-thr-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="thr-mode-btn-icon">${m.icon}</span>
      <span class="thr-mode-btn-label">${esc(m.label)}</span>
      <span class="thr-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="thr-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = THROW_MODES.find(m => m.value === mode) || THROW_MODES[0];
  return `<div class="thr-actions-bar">
    ${tip(TIP.mode)}
    <span class="thr-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — MODE MESSAGE
// ============================================================
function renderMessageMode(b) {
  const sub = getSub(b, "message");
  return `
    <div class="thr-hint-box info">
      ⓘ Config riêng cho mode <b>Message</b> — không ảnh hưởng mode khác.
    </div>

    <div class="thr-section">
      <div class="thr-section-title">
        💬 Error Message
        <span class="thr-title-tail">throw new RpaError(E_USER, msg)</span>
      </div>

      <div class="thr-field">
        <div class="pf-label-row">
          <label>Nội dung lỗi <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.message_error)}
        </div>
        <input type="text" data-thr-field="error"
               value="${esc(sub.error || "")}"
               placeholder="Không tìm thấy user"
               spellcheck="false">
        <div class="thr-hint">
          Message hỗ trợ biểu thức <code>{{ }}</code>. Code mặc định là <code>E_USER</code>.
        </div>
      </div>

      <div class="thr-hint-box">
        <b>Semantics:</b> Throw <code>RpaError(E_USER, message)</code>.<br>
        Nếu không có step <code>try</code> bao quanh → flow dừng, emit <code>flow.error</code>.
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE STRUCTURED
// ============================================================
function renderStructuredMode(b) {
  const sub = getSub(b, "structured");
  const codeOpts = Array.from(VALID_CODES).map(c =>
    `<option value="${esc(c)}" ${sub.code === c ? "selected" : ""}>${esc(c)}</option>`
  ).join("");

  return `
    <div class="thr-hint-box info">
      ⓘ Config riêng cho mode <b>Structured</b> — không ảnh hưởng mode khác.
    </div>

    <div class="thr-section">
      <div class="thr-section-title">
        📦 Structured Error
        <span class="thr-title-tail">throw new RpaError(code, msg, meta)</span>
      </div>

      <div class="thr-field">
        <div class="pf-label-row">
          <label>Error code <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.structured_code)}
        </div>
        <select data-thr-field="code">${codeOpts}</select>
        <div class="thr-hint">
          Code dùng để try/multiCatch phân loại lỗi (match theo <code>matchCode</code>).
        </div>
      </div>

      <div class="thr-field">
        <div class="pf-label-row">
          <label>Message <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.structured_message)}
        </div>
        <input type="text" data-thr-field="message"
               value="${esc(sub.message || "")}"
               placeholder="Dữ liệu không hợp lệ"
               spellcheck="false">
      </div>

      <div class="thr-field">
        <div class="pf-label-row">
          <label>Meta (JSON)</label>
          ${tip(TIP.structured_meta)}
        </div>
        <textarea data-thr-field="meta" rows="4"
                  placeholder='{"field": "email", "value": "{{ input }}"}'
                  spellcheck="false">${esc(stringifyMeta(sub.meta))}</textarea>
        <div class="thr-hint">Object JSON — hỗ trợ <code>{{ }}</code> trong value.</div>
      </div>

      <div class="thr-hint-box">
        <b>Catch pattern:</b> Step <code>try/multiCatch</code> có thể match theo code này:<br>
        <code>{ "matchCode": "${esc(sub.code || "E_USER")}", "as": "myErr" }</code>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE PRESET
// ============================================================
function renderPresetMode(b) {
  const sub = getSub(b, "preset");
  const currentPreset = sub.preset || "user";
  const presetInfo = THROW_PRESETS.find(p => p.value === currentPreset);
  const currentCode = presetInfo?.code || "E_USER";

  const presetBtns = THROW_PRESETS.map(p => `
    <button type="button"
            class="thr-preset-btn${p.value === currentPreset ? " active" : ""}"
            data-thr-preset="${esc(p.value)}"
            title="Code: ${esc(p.code)}">
      <span class="thr-preset-btn-label">${esc(p.label)}</span>
      <span class="thr-preset-btn-code">${esc(p.code)}</span>
    </button>
  `).join("");

  return `
    <div class="thr-hint-box info">
      ⓘ Config riêng cho mode <b>Preset</b> — không ảnh hưởng mode khác.
    </div>

    <div class="thr-section">
      <div class="thr-section-title">
        ⚡ Preset Error
        <span class="thr-title-tail">${esc(currentCode)}</span>
      </div>

      <div class="thr-field">
        <div class="pf-label-row">
          <label>Chọn preset</label>
          ${tip(TIP.preset_select)}
        </div>
        <div class="thr-preset-grid">${presetBtns}</div>
      </div>

      <div class="thr-field">
        <div class="pf-label-row">
          <label>Message override</label>
          ${tip(TIP.preset_message)}
        </div>
        <input type="text" data-thr-field="message"
               value="${esc(sub.message || "")}"
               placeholder="(để trống = message mặc định của preset)"
               spellcheck="false">
        <div class="thr-hint">
          Để trống → VM dùng message mặc định: <code>${esc(getPresetDefaultMessage(currentPreset))}</code>
        </div>
      </div>

      <div class="thr-field">
        <div class="pf-label-row">
          <label>Meta (JSON)</label>
          ${tip(TIP.preset_meta)}
        </div>
        <textarea data-thr-field="meta" rows="3"
                  placeholder='{"endpoint": "/api/users"}'
                  spellcheck="false">${esc(stringifyMeta(sub.meta))}</textarea>
      </div>
    </div>
  `;
}

function getPresetDefaultMessage(presetKey) {
  const map = {
    timeout:    "Quá thời gian chờ",
    selector:   "Không tìm thấy element",
    nav:        "Điều hướng thất bại",
    data:       "Dữ liệu không hợp lệ",
    net:        "Lỗi mạng",
    user:       "Lỗi người dùng",
    validation: "Dữ liệu không qua kiểm tra",
    internal:   "Lỗi nội bộ"
  };
  return map[presetKey] || "Lỗi";
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = THROW_MODES.find(m => m.value === mode) || THROW_MODES[0];
  const chips = [];

  chips.push(`<span class="thr-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  if (mode === "message") {
    const sub = b.params.message || {};
    const msg = String(sub.error || "?").slice(0, 40);
    chips.push(`<span class="thr-chip red">${esc(msg)}</span>`);
    chips.push(`<span class="thr-chip gray">E_USER</span>`);
  } else if (mode === "structured") {
    const sub = b.params.structured || {};
    chips.push(`<span class="thr-chip red">${esc(sub.code || "E_USER")}</span>`);
    const msg = String(sub.message || "").slice(0, 30);
    if (msg) chips.push(`<span class="thr-chip amber">${esc(msg)}</span>`);
    const metaN = sub.meta && typeof sub.meta === "object" ? Object.keys(sub.meta).length : 0;
    if (metaN > 0) chips.push(`<span class="thr-chip purple">meta:${metaN}</span>`);
  } else if (mode === "preset") {
    const sub = b.params.preset || {};
    const presetKey = sub.preset || "user";
    const code = getPresetCode(presetKey);
    chips.push(`<span class="thr-chip red">${esc(code)}</span>`);
    chips.push(`<span class="thr-chip gray">preset:${esc(presetKey)}</span>`);
    if (sub.message) chips.push(`<span class="thr-chip amber">custom msg</span>`);
    const metaN = sub.meta && typeof sub.meta === "object" ? Object.keys(sub.meta).length : 0;
    if (metaN > 0) chips.push(`<span class="thr-chip purple">meta:${metaN}</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="thr-section">
    <div class="thr-section-title">👁 Preview</div>
    <div class="thr-preview">
      <div class="thr-preview-label">Tóm tắt</div>
      <div class="thr-preview-summary">${chips.join("")}</div>
      <div class="thr-preview-label">JSON sẽ lưu</div>
      <div class="thr-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "throw", mode };

  if (mode === "message" && p.message && typeof p.message === "object") {
    obj.message = JSON.parse(JSON.stringify(p.message));
  } else if (mode === "structured" && p.structured && typeof p.structured === "object") {
    obj.structured = {
      code: p.structured.code || "E_USER",
      message: p.structured.message || "",
      meta: (p.structured.meta && typeof p.structured.meta === "object" && !Array.isArray(p.structured.meta))
        ? JSON.parse(JSON.stringify(p.structured.meta))
        : {}
    };
  } else if (mode === "preset" && p.preset && typeof p.preset === "object") {
    obj.preset = {
      preset: p.preset.preset || "user",
      message: p.preset.message || "",
      meta: (p.preset.meta && typeof p.preset.meta === "object" && !Array.isArray(p.preset.meta))
        ? JSON.parse(JSON.stringify(p.preset.meta))
        : {}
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
      input = `<input type="checkbox" data-thr-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-thr-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-thr-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="thr-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="thr-section">
    <div class="thr-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindThrowPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "message")         bindMessageMode(root, b, ctx);
  else if (mode === "structured") bindStructuredMode(root, b, ctx);
  else if (mode === "preset")     bindPresetMode(root, b, ctx);

  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-thr-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.thrMode;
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
// BIND — MESSAGE MODE
// ============================================================
function bindMessageMode(root, b, ctx) {
  const sub = getSub(b, "message");
  const el = root.querySelector('[data-thr-field="error"]');
  if (!el) return;
  const commit = () => {
    const v = el.value;
    if (sub.error === v) return;
    sub.error = v;
    if (typeof ctx.renderTable === "function") ctx.renderTable();
    refreshPreview(root, b, ctx);
  };
  el.addEventListener("blur", commit);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); el.blur(); }
  });
}

// ============================================================
// BIND — STRUCTURED MODE
// ============================================================
function bindStructuredMode(root, b, ctx) {
  const sub = getSub(b, "structured");

  // Code select
  const codeEl = root.querySelector('[data-thr-field="code"]');
  if (codeEl) {
    codeEl.addEventListener("change", () => {
      const v = codeEl.value;
      if (sub.code === v) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.code = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      // Re-render để cập nhật hint box "catch pattern"
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
    });
  }

  // Message input
  const msgEl = root.querySelector('[data-thr-field="message"]');
  if (msgEl) {
    const commit = () => {
      const v = msgEl.value;
      if (sub.message === v) return;
      sub.message = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    msgEl.addEventListener("blur", commit);
    msgEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); msgEl.blur(); }
    });
  }

  // Meta textarea
  const metaEl = root.querySelector('[data-thr-field="meta"]');
  if (metaEl) {
    const commit = () => {
      const raw = metaEl.value.trim();
      if (raw === "" || raw === "{}") {
        if (Object.keys(sub.meta || {}).length === 0) return;
        sub.meta = {};
        metaEl.value = "{}";
        if (typeof ctx.renderTable === "function") ctx.renderTable();
        refreshPreview(root, b, ctx);
        return;
      }
      const parsed = parseMetaJson(raw);
      if (parsed === null) {
        if (typeof ctx.toastWarn === "function") {
          ctx.toastWarn("Meta JSON không hợp lệ", "Reverting về giá trị cũ");
        }
        metaEl.value = stringifyMeta(sub.meta);
        return;
      }
      sub.meta = parsed;
      metaEl.value = stringifyMeta(parsed);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    metaEl.addEventListener("blur", commit);
    metaEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); metaEl.blur(); }
    });
  }
}

// ============================================================
// BIND — PRESET MODE
// ============================================================
function bindPresetMode(root, b, ctx) {
  const sub = getSub(b, "preset");

  // Preset buttons
  root.querySelectorAll("[data-thr-preset]").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.thrPreset;
      if (sub.preset === key) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.preset = key;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Message input
  const msgEl = root.querySelector('[data-thr-field="message"]');
  if (msgEl) {
    const commit = () => {
      const v = msgEl.value;
      if (sub.message === v) return;
      sub.message = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    msgEl.addEventListener("blur", commit);
    msgEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); msgEl.blur(); }
    });
  }

  // Meta textarea
  const metaEl = root.querySelector('[data-thr-field="meta"]');
  if (metaEl) {
    const commit = () => {
      const raw = metaEl.value.trim();
      if (raw === "" || raw === "{}") {
        if (Object.keys(sub.meta || {}).length === 0) return;
        sub.meta = {};
        metaEl.value = "{}";
        if (typeof ctx.renderTable === "function") ctx.renderTable();
        refreshPreview(root, b, ctx);
        return;
      }
      const parsed = parseMetaJson(raw);
      if (parsed === null) {
        if (typeof ctx.toastWarn === "function") {
          ctx.toastWarn("Meta JSON không hợp lệ", "Reverting về giá trị cũ");
        }
        metaEl.value = stringifyMeta(sub.meta);
        return;
      }
      sub.meta = parsed;
      metaEl.value = stringifyMeta(parsed);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    metaEl.addEventListener("blur", commit);
    metaEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); metaEl.blur(); }
    });
  }
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-thr-adv]").forEach(el => {
    const key = el.dataset.thrAdv;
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
  const preview = root.querySelector(".thr-preview");
  if (!preview) return;
  const mode = getMode(b);

  const summaryEl = preview.querySelector(".thr-preview-summary");
  if (summaryEl) {
    const modeInfo = THROW_MODES.find(m => m.value === mode) || THROW_MODES[0];
    const chips = [`<span class="thr-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    if (mode === "message") {
      const sub = b.params.message || {};
      const msg = String(sub.error || "?").slice(0, 40);
      chips.push(`<span class="thr-chip red">${esc(msg)}</span>`);
      chips.push(`<span class="thr-chip gray">E_USER</span>`);
    } else if (mode === "structured") {
      const sub = b.params.structured || {};
      chips.push(`<span class="thr-chip red">${esc(sub.code || "E_USER")}</span>`);
      const msg = String(sub.message || "").slice(0, 30);
      if (msg) chips.push(`<span class="thr-chip amber">${esc(msg)}</span>`);
      const metaN = sub.meta && typeof sub.meta === "object" ? Object.keys(sub.meta).length : 0;
      if (metaN > 0) chips.push(`<span class="thr-chip purple">meta:${metaN}</span>`);
    } else if (mode === "preset") {
      const sub = b.params.preset || {};
      const presetKey = sub.preset || "user";
      const code = getPresetCode(presetKey);
      chips.push(`<span class="thr-chip red">${esc(code)}</span>`);
      chips.push(`<span class="thr-chip gray">preset:${esc(presetKey)}</span>`);
      if (sub.message) chips.push(`<span class="thr-chip amber">custom msg</span>`);
      const metaN = sub.meta && typeof sub.meta === "object" ? Object.keys(sub.meta).length : 0;
      if (metaN > 0) chips.push(`<span class="thr-chip purple">meta:${metaN}</span>`);
    }

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".thr-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("throw", {
  render: (b, ctx) => renderThrowPanel(b, ctx),
  bind:   (b, ctx) => bindThrowPanel(b, ctx)
});