// ============================================================
// PenAutoWeb — Panel: while (master)
// ⭐ v3.15.0: 3 mode — condition / doWhile / until
//             + NESTED structure: b.params.condition / .doWhile / .until
//             + Mỗi mode có cond + maxIter + interval + timeout
//             + Hint box "Config riêng cho mode X" mỗi mode
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  WHILE_MODES,
  WHILE_CONDITION_DEFAULTS,
  WHILE_DOWHILE_DEFAULTS,
  WHILE_UNTIL_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ lặp:\n\n" +
        "• Điều kiện   — Check trước, chạy sau (while)\n" +
        "                Có thể không chạy lần nào\n\n" +
        "• Do-While    — Chạy 1 lần, sau đó check\n" +
        "                Luôn chạy ít nhất 1 lần\n\n" +
        "• Until       — Chạy đến KHI cond đúng\n" +
        "                (ngược lại với while)",

  // Shared
  cond: "Biểu thức điều kiện — trả về true/false.\n\n" +
        "Semantics theo mode:\n" +
        "  • Condition: chạy KHI cond TRUE\n" +
        "  • Do-While:  chạy KHI cond TRUE (sau lần 1)\n" +
        "  • Until:     chạy KHI cond FALSE (dừng khi TRUE)\n\n" +
        "VD:\n" +
        "  {{ count < 10 }}\n" +
        "  {{ done === true }}\n" +
        "  {{ items.length > 0 }}",

  maxIter: "Số iteration tối đa.\n" +
           "Throw error nếu vượt — bảo vệ khỏi infinite loop.\n\n" +
           "VD: 10000, 100000\n" +
           "Nên đặt giá trị hợp lý với use case.",

  interval: "Delay giữa các iteration (ms).\n" +
            "0 = không delay.\n\n" +
            "Dùng cho polling pattern:\n" +
            "  · Đợi element xuất hiện\n" +
            "  · Check API định kỳ\n\n" +
            "VD: 500, 1000, 2000",

  timeout: "Timeout tổng (ms) cho cả vòng lặp.\n" +
           "0 = không giới hạn thời gian.\n\n" +
           "Throw error nếu vượt timeout.\n\n" +
           "VD: 30000 (30 giây), 60000 (1 phút)",

  // Preview
  preview: "Xem trước cấu hình hiện tại + JSON sẽ lưu.",
};

// ============================================================
// CSS
// ============================================================
const WHILE_CSS = /* css */ `
.wh-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.wh-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.wh-mode-grid {
  display: grid; grid-template-columns: repeat(3, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.wh-mode-btn {
  font: inherit; padding: 10px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.wh-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.wh-mode-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.wh-mode-btn-icon { font-size: 18px; line-height: 1; }
.wh-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.wh-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.wh-mode-btn.active .wh-mode-btn-desc { color: #93c5fd; }

.wh-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.wh-section:last-child { margin-bottom: 0; }
.wh-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3); padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.wh-section-title .wh-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.wh-hint-box {
  padding: 6px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11px;
  color: var(--text-3);
  font-style: italic;
  line-height: 1.5;
}
.wh-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.wh-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}

.wh-field {
  display: flex; flex-direction: column; gap: 4px;
}
.wh-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.wh-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.wh-field .wh-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.wh-field input[type=text],
.wh-field input[type=number] {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.wh-field input:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.wh-field input::placeholder { color: var(--text-4); font-style: italic; }

.wh-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}
.wh-grid-3 {
  display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px;
}

.wh-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.wh-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.wh-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.wh-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.wh-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.wh-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.wh-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.wh-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.wh-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }

.wh-preview-code {
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  font-size: 11px; white-space: pre-wrap;
  word-break: break-word;
  max-height: 220px; overflow-y: auto;
  color: var(--accent-blue);
}

@media (max-width: 1000px) {
  .wh-mode-grid { grid-template-columns: 1fr; }
  .wh-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .wh-grid-2, .wh-grid-3 { grid-template-columns: 1fr; }
}
`;

injectCss("paw-panel-while", WHILE_CSS);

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
  return WHILE_MODES.some(x => x.value === m) ? m : "condition";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "condition") b.params.condition = JSON.parse(JSON.stringify(WHILE_CONDITION_DEFAULTS));
    else if (mode === "doWhile") b.params.doWhile = JSON.parse(JSON.stringify(WHILE_DOWHILE_DEFAULTS));
    else if (mode === "until") b.params.until = JSON.parse(JSON.stringify(WHILE_UNTIL_DEFAULTS));
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

// ============================================================
// RENDER — MAIN
// ============================================================
function renderWhilePanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${renderModeHint(mode)}
    ${mode === "condition" ? renderConditionMode(b) : ""}
    ${mode === "doWhile"   ? renderDoWhileMode(b)   : ""}
    ${mode === "until"     ? renderUntilMode(b)     : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = WHILE_MODES.map(m => `
    <button type="button"
            class="wh-mode-btn${m.value === currentMode ? " active" : ""}"
            data-wh-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="wh-mode-btn-icon">${m.icon}</span>
      <span class="wh-mode-btn-label">${esc(m.label)}</span>
      <span class="wh-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="wh-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = WHILE_MODES.find(m => m.value === mode) || WHILE_MODES[0];
  return `<div class="wh-actions-bar">
    ${tip(TIP.mode)}
    <span class="wh-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — MODE HINT (info box specific cho từng mode)
// ============================================================
function renderModeHint(mode) {
  if (mode === "condition") {
    return `<div class="wh-hint-box info">
      ⓘ Config riêng cho mode <b>Điều kiện</b> — không ảnh hưởng mode khác.<br>
      <b>Semantics:</b> Check cond <b>trước</b>, chạy body <b>sau</b>. Có thể <b>không chạy lần nào</b> nếu cond false ngay từ đầu.
    </div>`;
  }
  if (mode === "doWhile") {
    return `<div class="wh-hint-box info">
      ⓘ Config riêng cho mode <b>Do-While</b> — không ảnh hưởng mode khác.<br>
      <b>Semantics:</b> Chạy body <b>1 lần đầu tiên</b>, sau đó check cond. <b>Luôn chạy ít nhất 1 lần</b>.
    </div>`;
  }
  if (mode === "until") {
    return `<div class="wh-hint-box warn">
      ⓘ Config riêng cho mode <b>Until</b> — không ảnh hưởng mode khác.<br>
      <b>Semantics:</b> Chạy body KHI cond <b>FALSE</b>. Dừng khi cond <b>TRUE</b>. (Ngược với while thường.)
    </div>`;
  }
  return "";
}

// ============================================================
// RENDER — COMMON SUB SECTION (dùng cho cả 3 mode)
// ============================================================
function renderSubFields(sub, mode) {
  const condPlaceholder = mode === "until" ? "{{ done === true }}" : "{{ count < 10 }}";
  const condHintText = mode === "until"
    ? "Chạy đến KHI cond TRUE. VD: {{ done === true }}"
    : "Chạy KHI cond TRUE. VD: {{ count < 10 }}";

  return `
    <div class="wh-field">
      <div class="pf-label-row">
        <label>Điều kiện <span style="color:var(--accent-red)">*</span></label>
        ${tip(TIP.cond)}
      </div>
      <input type="text" data-wh-field="cond"
             value="${esc(sub.cond || "")}"
             placeholder="${esc(condPlaceholder)}"
             spellcheck="false">
      <div class="wh-hint">${esc(condHintText)}</div>
    </div>

    <div class="wh-field">
      <div class="pf-label-row">
        <label>Max iterations</label>
        ${tip(TIP.maxIter)}
      </div>
      <input type="number" data-wh-field="maxIter"
             value="${Number(sub.maxIter) || 10000}"
             min="1" step="100"
             placeholder="10000">
    </div>

    <div class="wh-grid-2">
      <div class="wh-field">
        <div class="pf-label-row">
          <label>Interval (ms)</label>
          ${tip(TIP.interval)}
        </div>
        <input type="number" data-wh-field="interval"
               value="${Number(sub.interval) || 0}"
               min="0" step="50"
               placeholder="0">
      </div>

      <div class="wh-field">
        <div class="pf-label-row">
          <label>Timeout (ms)</label>
          ${tip(TIP.timeout)}
        </div>
        <input type="number" data-wh-field="timeout"
               value="${Number(sub.timeout) || 0}"
               min="0" step="1000"
               placeholder="0">
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE CONDITION
// ============================================================
function renderConditionMode(b) {
  const sub = getSub(b, "condition");
  return `
    <div class="wh-section">
      <div class="wh-section-title">
        🔂 Điều kiện While
        <span class="wh-title-tail">check trước</span>
      </div>
      ${renderSubFields(sub, "condition")}
    </div>
  `;
}

// ============================================================
// RENDER — MODE DOWHILE
// ============================================================
function renderDoWhileMode(b) {
  const sub = getSub(b, "doWhile");
  return `
    <div class="wh-section">
      <div class="wh-section-title">
        🔄 Do-While
        <span class="wh-title-tail">chạy ≥ 1 lần</span>
      </div>
      ${renderSubFields(sub, "doWhile")}
    </div>
  `;
}

// ============================================================
// RENDER — MODE UNTIL
// ============================================================
function renderUntilMode(b) {
  const sub = getSub(b, "until");
  return `
    <div class="wh-section">
      <div class="wh-section-title">
        ⏳ Until
        <span class="wh-title-tail">chạy đến khi TRUE</span>
      </div>
      ${renderSubFields(sub, "until")}
    </div>
  `;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = WHILE_MODES.find(m => m.value === mode) || WHILE_MODES[0];
  const sub = b.params[mode] || {};
  const chips = [];

  chips.push(`<span class="wh-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  const cond = String(sub.cond || "?").slice(0, 40);
  chips.push(`<span class="wh-chip green">${esc(cond)}</span>`);

  const maxIter = Number(sub.maxIter) || 10000;
  chips.push(`<span class="wh-chip gray">max ${maxIter}</span>`);

  const interval = Number(sub.interval) || 0;
  if (interval > 0) chips.push(`<span class="wh-chip purple">interval ${interval}ms</span>`);

  const timeout = Number(sub.timeout) || 0;
  if (timeout > 0) chips.push(`<span class="wh-chip amber">timeout ${timeout}ms</span>`);

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="wh-section">
    <div class="wh-section-title">👁 Preview</div>
    <div class="wh-preview">
      <div class="wh-preview-label">Tóm tắt</div>
      <div class="wh-preview-summary">${chips.join("")}</div>
      <div class="wh-preview-label">JSON sẽ lưu</div>
      <div class="wh-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "while", mode };

  if (p.condition && typeof p.condition === "object") obj.condition = JSON.parse(JSON.stringify(p.condition));
  if (p.doWhile && typeof p.doWhile === "object")     obj.doWhile   = JSON.parse(JSON.stringify(p.doWhile));
  if (p.until && typeof p.until === "object")         obj.until     = JSON.parse(JSON.stringify(p.until));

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
      input = `<input type="checkbox" data-wh-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-wh-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-wh-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="wh-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="wh-section">
    <div class="wh-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindWhilePanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);
  bindSubFields(root, b, ctx, getMode(b));
  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-wh-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.whMode;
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
// BIND — SUB FIELDS (cond / maxIter / interval / timeout)
// ============================================================
function bindSubFields(root, b, ctx, mode) {
  const sub = getSub(b, mode);
  const NUMERIC = new Set(["maxIter", "interval", "timeout"]);

  root.querySelectorAll("[data-wh-field]").forEach(el => {
    const field = el.dataset.whField;
    const commit = () => {
      let v;
      if (NUMERIC.has(field)) {
        v = el.value === "" ? 0 : Number(el.value);
        if (!Number.isFinite(v)) v = 0;
        if (field === "maxIter" && v < 1) v = 1;
        if (v < 0 && (field === "interval" || field === "timeout")) v = 0;
      } else {
        v = el.value;
      }
      if (sub[field] === v) return;
      sub[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };

    if (el.type === "number") {
      el.addEventListener("change", commit);
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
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
  root.querySelectorAll("[data-wh-adv]").forEach(el => {
    const key = el.dataset.whAdv;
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
  const preview = root.querySelector(".wh-preview");
  if (!preview) return;
  const mode = getMode(b);
  const sub = b.params[mode] || {};

  // Update summary chips
  const summaryEl = preview.querySelector(".wh-preview-summary");
  if (summaryEl) {
    const modeInfo = WHILE_MODES.find(m => m.value === mode) || WHILE_MODES[0];
    const chips = [`<span class="wh-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    const cond = String(sub.cond || "?").slice(0, 40);
    chips.push(`<span class="wh-chip green">${esc(cond)}</span>`);

    const maxIter = Number(sub.maxIter) || 10000;
    chips.push(`<span class="wh-chip gray">max ${maxIter}</span>`);

    const interval = Number(sub.interval) || 0;
    if (interval > 0) chips.push(`<span class="wh-chip purple">interval ${interval}ms</span>`);

    const timeout = Number(sub.timeout) || 0;
    if (timeout > 0) chips.push(`<span class="wh-chip amber">timeout ${timeout}ms</span>`);

    summaryEl.innerHTML = chips.join("");
  }

  // Update JSON code
  const codeEl = preview.querySelector(".wh-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("while", {
  render: (b, ctx) => renderWhilePanel(b, ctx),
  bind:   (b, ctx) => bindWhilePanel(b, ctx)
});