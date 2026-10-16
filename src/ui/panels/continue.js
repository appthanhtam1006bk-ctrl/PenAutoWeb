// ============================================================
// PenAutoWeb — Panel: continue (master)
// ⭐ v3.15.0: 2 mode — simple / conditional
//             + NESTED structure: b.params.simple / b.params.conditional
//             + Mode simple: luôn continue (không có field)
//             + Mode conditional: continue khi cond TRUE
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  CONTINUE_MODES,
  CONTINUE_CONDITIONAL_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ continue:\n\n" +
        "• Đơn giản    — Luôn continue\n" +
        "                (dùng cho legacy scenarios)\n\n" +
        "• Có điều kiện — Chỉ continue khi cond TRUE\n" +
        "                 Cond FALSE → no-op (chạy hết body)",

  conditional_cond: "Điều kiện để continue — trả về true/false.\n\n" +
                    "TRUE  → continue (bỏ qua phần còn lại của body)\n" +
                    "FALSE → no-op (chạy tiếp các step sau trong body)\n\n" +
                    "VD:\n" +
                    "  {{ item.invalid === true }}\n" +
                    "  {{ item.skip }}\n" +
                    "  {{ count % 2 === 0 }}",

  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const CONTINUE_CSS = /* css */ `
.cnt-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.cnt-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.cnt-mode-grid {
  display: grid; grid-template-columns: repeat(2, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.cnt-mode-btn {
  font: inherit; padding: 10px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.cnt-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.cnt-mode-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.cnt-mode-btn-icon { font-size: 18px; line-height: 1; }
.cnt-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.cnt-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.cnt-mode-btn.active .cnt-mode-btn-desc { color: #93c5fd; }

.cnt-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.cnt-section:last-child { margin-bottom: 0; }
.cnt-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3); padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.cnt-section-title .cnt-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.cnt-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.cnt-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.cnt-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.cnt-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.cnt-field {
  display: flex; flex-direction: column; gap: 4px;
}
.cnt-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.cnt-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.cnt-field .cnt-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.cnt-field input[type=text] {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.cnt-field input:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.cnt-field input::placeholder { color: var(--text-4); font-style: italic; }

.cnt-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.cnt-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.cnt-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.cnt-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.cnt-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.cnt-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.cnt-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.cnt-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }

.cnt-preview-code {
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
  .cnt-mode-grid { grid-template-columns: 1fr; }
  .cnt-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
}
`;

injectCss("paw-panel-continue", CONTINUE_CSS);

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
  return CONTINUE_MODES.some(x => x.value === m) ? m : "simple";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  if (mode === "simple") {
    // simple không có field — chỉ đảm bảo là object rỗng
    if (!b.params.simple || typeof b.params.simple !== "object" || Array.isArray(b.params.simple)) {
      b.params.simple = {};
    }
  } else if (mode === "conditional") {
    const sub = b.params.conditional;
    if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
      b.params.conditional = JSON.parse(JSON.stringify(CONTINUE_CONDITIONAL_DEFAULTS));
    }
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

// ============================================================
// RENDER — MAIN
// ============================================================
function renderContinuePanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "simple"      ? renderSimpleMode(b)      : ""}
    ${mode === "conditional" ? renderConditionalMode(b) : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = CONTINUE_MODES.map(m => `
    <button type="button"
            class="cnt-mode-btn${m.value === currentMode ? " active" : ""}"
            data-cnt-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="cnt-mode-btn-icon">${m.icon}</span>
      <span class="cnt-mode-btn-label">${esc(m.label)}</span>
      <span class="cnt-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="cnt-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = CONTINUE_MODES.find(m => m.value === mode) || CONTINUE_MODES[0];
  return `<div class="cnt-actions-bar">
    ${tip(TIP.mode)}
    <span class="cnt-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — MODE SIMPLE
// ============================================================
function renderSimpleMode(b) {
  return `
    <div class="cnt-hint-box info">
      ⓘ Config riêng cho mode <b>Đơn giản</b> — không ảnh hưởng mode khác.
    </div>

    <div class="cnt-section">
      <div class="cnt-section-title">
        ⏭️ Continue vô điều kiện
      </div>
      <div class="cnt-hint-box warn">
        <b>⚠️ Lưu ý:</b> Mode này <b>luôn continue</b> — không có field để cấu hình.<br><br>
        <b>Semantics:</b> Khi VM gặp step này, nó throw <code>ContinueSignal</code> ngay lập tức → <b>bỏ qua phần còn lại</b> của body loop hiện tại và sang iteration tiếp theo.<br><br>
        <b>Use case:</b> Đặt trong <code>if/elseif</code> để continue có điều kiện, hoặc dùng cho legacy scenario không có mode.
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE CONDITIONAL
// ============================================================
function renderConditionalMode(b) {
  const sub = getSub(b, "conditional");
  return `
    <div class="cnt-hint-box info">
      ⓘ Config riêng cho mode <b>Có điều kiện</b> — không ảnh hưởng mode khác.
    </div>

    <div class="cnt-section">
      <div class="cnt-section-title">
        ⏭️ Continue có điều kiện
        <span class="cnt-title-tail">continue if cond</span>
      </div>

      <div class="cnt-field">
        <div class="pf-label-row">
          <label>Điều kiện <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.conditional_cond)}
        </div>
        <input type="text" data-cnt-field="cond"
               value="${esc(sub.cond || "")}"
               placeholder="{{ item.invalid === true }}"
               spellcheck="false">
        <div class="cnt-hint">
          TRUE → continue ngay (bỏ qua phần còn lại của body). FALSE → no-op (chạy tiếp các step sau).
        </div>
      </div>

      <div class="cnt-hint-box">
        <b>Semantics:</b> Cond được eval mỗi iteration. Nếu TRUE → throw <code>ContinueSignal</code> → bỏ qua phần body còn lại, sang iteration kế. Nếu FALSE → step kết thúc bình thường, body chạy tiếp.<br><br>
        <b>Tương đương:</b> <code>if (cond) continue;</code>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = CONTINUE_MODES.find(m => m.value === mode) || CONTINUE_MODES[0];
  const chips = [];

  chips.push(`<span class="cnt-chip purple">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  if (mode === "conditional") {
    const cond = String(b.params.conditional?.cond || "?").slice(0, 50);
    chips.push(`<span class="cnt-chip amber">if ${esc(cond)}</span>`);
  } else {
    chips.push(`<span class="cnt-chip gray">luôn continue</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="cnt-section">
    <div class="cnt-section-title">👁 Preview</div>
    <div class="cnt-preview">
      <div class="cnt-preview-label">Tóm tắt</div>
      <div class="cnt-preview-summary">${chips.join("")}</div>
      <div class="cnt-preview-label">JSON sẽ lưu</div>
      <div class="cnt-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "continue", mode };

  // Chỉ include sub-object của mode hiện tại (giống convention v3.14.1)
  if (mode === "simple") {
    // simple rỗng — không cần include
  } else if (mode === "conditional") {
    if (p.conditional && typeof p.conditional === "object") {
      obj.conditional = JSON.parse(JSON.stringify(p.conditional));
    }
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
      input = `<input type="checkbox" data-cnt-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-cnt-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-cnt-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="cnt-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="cnt-section">
    <div class="cnt-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindContinuePanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "conditional") bindConditionalMode(root, b, ctx);

  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-cnt-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.cntMode;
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
// BIND — MODE CONDITIONAL
// ============================================================
function bindConditionalMode(root, b, ctx) {
  const sub = getSub(b, "conditional");
  root.querySelectorAll("[data-cnt-field]").forEach(el => {
    const field = el.dataset.cntField;
    const commit = () => {
      const v = el.value;
      if (sub[field] === v) return;
      sub[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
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
  root.querySelectorAll("[data-cnt-adv]").forEach(el => {
    const key = el.dataset.cntAdv;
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
  const preview = root.querySelector(".cnt-preview");
  if (!preview) return;
  const mode = getMode(b);

  const summaryEl = preview.querySelector(".cnt-preview-summary");
  if (summaryEl) {
    const modeInfo = CONTINUE_MODES.find(m => m.value === mode) || CONTINUE_MODES[0];
    const chips = [`<span class="cnt-chip purple">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    if (mode === "conditional") {
      const cond = String(b.params.conditional?.cond || "?").slice(0, 50);
      chips.push(`<span class="cnt-chip amber">if ${esc(cond)}</span>`);
    } else {
      chips.push(`<span class="cnt-chip gray">luôn continue</span>`);
    }

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".cnt-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("continue", {
  render: (b, ctx) => renderContinuePanel(b, ctx),
  bind:   (b, ctx) => bindContinuePanel(b, ctx)
});