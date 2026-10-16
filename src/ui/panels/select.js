// ============================================================
// PenAutoWeb — Panel: select (master)
// ⭐ v3.16.0: 4 mode — value / label / optionIndex / multi
//             + NESTED structure: b.params.value / .label /
//               .optionIndex / .multi
//             + Mode value:       chọn theo attribute value
//             + Mode label:       chọn theo option text hiển thị
//             + Mode optionIndex: chọn theo vị trí (0-based)
//             + Mode multi:       multi-select N values
//             + Mode multi: dynamic values[] table (reorder + delete)
//             + Badge "⚠ only <select>" nhắc nhở native element
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  SELECT_MODES,
  SELECT_VALUE_DEFAULTS,
  SELECT_LABEL_DEFAULTS,
  SELECT_OPTION_INDEX_DEFAULTS,
  SELECT_MULTI_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ chọn option:\n\n" +
        "• Theo value       — Chọn theo attribute value\n" +
        "                     (option[value='...'])\n\n" +
        "• Theo label       — Chọn theo text hiển thị\n" +
        "                     (option textContent)\n\n" +
        "• Theo vị trí      — Chọn theo index 0-based\n" +
        "                     (selectedIndex)\n\n" +
        "• Nhiều option     — Multi-select N values\n" +
        "                     (cần <select multiple>)\n\n" +
        "Mỗi mode có config riêng — đổi mode không ghi đè.",

  native_warn: "⚠ Chỉ hoạt động với element <select> native.\n\n" +
               "Với custom dropdown (React Select, Ant Design,\n" +
               "MUI Select, Chosen, ...):\n" +
               "  → Dùng action click (sequence mode)\n" +
               "     để mô phỏng mở dropdown + click option.",

  // ─── Shared target fields ──────────────────────────────────
  selector: "Selector của element <select>.\n\n" +
            "Hỗ trợ CSS, XPath, text=, aria=.\n" +
            "VD: #country, select[name=city]\n\n" +
            "⚠ Phải là <select> native — custom dropdown\n" +
            "  sẽ throw E_SELECTOR.",

  index: "Vị trí khi selector khớp nhiều element.\n" +
         "1 = đầu tiên, 2 = thứ hai...",

  // ─── Value mode ────────────────────────────────────────────
  value_value: "Attribute value của option cần chọn.\n\n" +
               "Hỗ trợ expression {{ }}.\n\n" +
               "VD:\n" +
               "  us          — literal\n" +
               "  {{ country }} — từ biến\n\n" +
               "Nếu không tìm thấy option match → throw E_SELECTOR.",

  // ─── Label mode ────────────────────────────────────────────
  label_label: "Text hiển thị của option cần chọn.\n\n" +
               "So sánh exact match trước, sau đó fallback\n" +
               "sang includes() nếu không match exact.\n\n" +
               "⚠ Nếu có nhiều option cùng label,\n" +
               "  sẽ chọn option ĐẦU TIÊN match.\n\n" +
               "VD: United States\n" +
               "    -- Chọn --",

  // ─── OptionIndex mode ──────────────────────────────────────
  optionIndex_idx: "Vị trí option trong <select> (0-based).\n\n" +
                   "• 0 = option đầu tiên\n" +
                   "• 1 = option thứ hai\n" +
                   "• -1 không hợp lệ\n\n" +
                   "Nếu vượt số option → throw E_SELECTOR.",

  // ─── Multi mode ────────────────────────────────────────────
  multi_values: "Danh sách values cần chọn.\n\n" +
                "Chỉ hoạt động khi <select multiple>.\n" +
                "Các option KHÔNG có trong danh sách\n" +
                "sẽ bị deselect.\n\n" +
                "VD: [\"us\", \"uk\", \"ca\"]",

  multi_add: "Thêm 1 value mới vào cuối danh sách.",
  multi_value_row: "Attribute value của option cần chọn.\nHỗ trợ expression {{ }}.",

  // ─── Preview ───────────────────────────────────────────────
  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const SELECT_CSS = /* css */ `
.sel-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.sel-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}
.sel-native-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 10px;
  font-weight: 700;
  background: #172554;
  color: #bfdbfe;
  border: 1px solid #1e40af;
  letter-spacing: .03em;
}

.sel-mode-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.sel-mode-btn {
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
.sel-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.sel-mode-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.sel-mode-btn-icon { font-size: 18px; line-height: 1; }
.sel-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.sel-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.sel-mode-btn.active .sel-mode-btn-desc { color: #93c5fd; }

.sel-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.sel-section:last-child { margin-bottom: 0; }
.sel-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.sel-section-title .sel-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.sel-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.sel-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.sel-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.sel-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.sel-field {
  display: flex; flex-direction: column; gap: 4px;
}
.sel-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.sel-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.sel-field .sel-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.sel-field input[type=text],
.sel-field input[type=number] {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.sel-field input:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.sel-field input::placeholder { color: var(--text-4); font-style: italic; }

.sel-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}

/* ---- Multi values table ---- */
.sel-values-table {
  display: flex; flex-direction: column;
  border: 1px solid var(--border-1);
  border-radius: 6px;
  overflow: hidden;
  background: var(--bg-panel);
}
.sel-values-head {
  display: grid;
  grid-template-columns: 26px minmax(160px, 1fr) auto;
  gap: 6px; padding: 6px 8px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-1);
  font-size: 10px; font-weight: 700;
  color: var(--text-3); text-transform: uppercase;
  letter-spacing: .04em; align-items: center;
}
.sel-values-row {
  display: grid;
  grid-template-columns: 26px minmax(160px, 1fr) auto;
  gap: 6px; padding: 6px 8px;
  border-bottom: 1px solid var(--border-1);
  align-items: center;
  transition: background .08s;
}
.sel-values-row:last-child { border-bottom: none; }
.sel-values-row:hover { background: var(--bg-elevated); }
.sel-values-row input[type=text] {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 7px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.sel-values-row input:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.sel-values-no {
  text-align: center; color: var(--text-4);
  font-family: ui-monospace, monospace;
  font-size: 11px; font-weight: 600;
}
.sel-values-actions {
  display: flex; gap: 2px; justify-content: flex-end;
}

.sel-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
  transition: background .12s, color .12s;
}
.sel-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.sel-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.sel-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

.sel-empty-box {
  padding: 18px; text-align: center;
  color: var(--text-4); font-size: 11.5px;
  font-style: italic;
  border: 1px dashed var(--border-2);
  border-radius: 5px;
}

/* ---- Preview ---- */
.sel-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.sel-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.sel-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.sel-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.sel-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.sel-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.sel-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.sel-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.sel-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.sel-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.sel-preview-code {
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
  .sel-mode-grid { grid-template-columns: repeat(2, 1fr); }
  .sel-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .sel-grid-2 { grid-template-columns: 1fr; }
}
`;

injectCss("paw-panel-select", SELECT_CSS);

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
  return SELECT_MODES.some(x => x.value === m) ? m : "value";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "value")            b.params.value       = JSON.parse(JSON.stringify(SELECT_VALUE_DEFAULTS));
    else if (mode === "label")       b.params.label       = JSON.parse(JSON.stringify(SELECT_LABEL_DEFAULTS));
    else if (mode === "optionIndex") b.params.optionIndex = JSON.parse(JSON.stringify(SELECT_OPTION_INDEX_DEFAULTS));
    else if (mode === "multi")       b.params.multi       = JSON.parse(JSON.stringify(SELECT_MULTI_DEFAULTS));
  } else if (mode === "multi" && !Array.isArray(sub.values)) {
    sub.values = [];
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getIndex(sub) {
  const n = Number(sub?.index);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

function getMultiValues(b) {
  const sub = getSub(b, "multi");
  if (!Array.isArray(sub.values)) sub.values = [];
  return sub.values;
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderSelectPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${renderNativeWarn()}
    ${mode === "value"       ? renderValueMode(b)       : ""}
    ${mode === "label"       ? renderLabelMode(b)       : ""}
    ${mode === "optionIndex" ? renderOptionIndexMode(b) : ""}
    ${mode === "multi"       ? renderMultiMode(b)       : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = SELECT_MODES.map(m => `
    <button type="button"
            class="sel-mode-btn${m.value === currentMode ? " active" : ""}"
            data-sel-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="sel-mode-btn-icon">${m.icon}</span>
      <span class="sel-mode-btn-label">${esc(m.label)}</span>
      <span class="sel-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="sel-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = SELECT_MODES.find(m => m.value === mode) || SELECT_MODES[0];
  return `<div class="sel-actions-bar">
    ${tip(TIP.mode)}
    <span class="sel-native-badge" title="${esc(TIP.native_warn)}">⚠ native &lt;select&gt;</span>
    <span class="sel-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — NATIVE WARN
// ============================================================
function renderNativeWarn() {
  return `<div class="sel-hint-box warn">
    <b>⚠ Lưu ý:</b> Chỉ hoạt động với <code>&lt;select&gt;</code> native.
    Với custom dropdown (React Select, Ant Design, MUI, Chosen, ...)
    → dùng action <code>click (sequence mode)</code> để mô phỏng.
  </div>`;
}

// ============================================================
// RENDER — TARGET SECTION (dùng chung cho 4 mode)
// ============================================================
function renderTargetSection(sub) {
  const selector = sub.selector || "";
  const index = getIndex(sub);

  return `
    <div class="sel-field">
      <div class="pf-label-row">
        <label>Selector <span style="color:var(--accent-red)">*</span></label>
        ${tip(TIP.selector)}
      </div>
      <input type="text" data-sel-field="selector"
             value="${esc(selector)}"
             placeholder="VD: #country, select[name=city]"
             spellcheck="false">
    </div>

    <div class="sel-field">
      <div class="pf-label-row">
        <label>Index</label>
        ${tip(TIP.index)}
      </div>
      <input type="number" data-sel-field="index"
             value="${index}" min="1" step="1" placeholder="1">
    </div>
  `;
}

// ============================================================
// RENDER — VALUE MODE
// ============================================================
function renderValueMode(b) {
  const sub = getSub(b, "value");
  const value = sub.value != null ? String(sub.value) : "";

  return `
    <div class="sel-hint-box info">
      ⓘ Config riêng cho mode <b>Theo value</b> — không ảnh hưởng mode khác.
    </div>

    <div class="sel-section">
      <div class="sel-section-title">🎯 Target</div>
      ${renderTargetSection(sub)}
    </div>

    <div class="sel-section">
      <div class="sel-section-title">💾 Giá trị</div>

      <div class="sel-field">
        <div class="pf-label-row">
          <label>Value <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.value_value)}
        </div>
        <input type="text" data-sel-field="value"
               value="${esc(value)}"
               placeholder="VD: us  hoặc  {{ country }}"
               spellcheck="false">
        <div class="sel-hint">
          Match theo <code>option[value]</code> — không tìm thấy sẽ throw <code>E_SELECTOR</code>.
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — LABEL MODE
// ============================================================
function renderLabelMode(b) {
  const sub = getSub(b, "label");
  const label = sub.label != null ? String(sub.label) : "";

  return `
    <div class="sel-hint-box info">
      ⓘ Config riêng cho mode <b>Theo label</b> — không ảnh hưởng mode khác.
    </div>

    <div class="sel-section">
      <div class="sel-section-title">🎯 Target</div>
      ${renderTargetSection(sub)}
    </div>

    <div class="sel-section">
      <div class="sel-section-title">📝 Text hiển thị</div>

      <div class="sel-field">
        <div class="pf-label-row">
          <label>Label <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.label_label)}
        </div>
        <input type="text" data-sel-field="label"
               value="${esc(label)}"
               placeholder="VD: United States  hoặc  {{ countryName }}"
               spellcheck="false">
        <div class="sel-hint">
          So sánh <b>exact match</b> trước, fallback sang <code>includes()</code>.
          Nếu có nhiều option cùng label → chọn option <b>đầu tiên</b>.
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — OPTION INDEX MODE
// ============================================================
function renderOptionIndexMode(b) {
  const sub = getSub(b, "optionIndex");
  const optionIndex = Number.isInteger(Number(sub.optionIndex))
    ? Number(sub.optionIndex)
    : 0;

  return `
    <div class="sel-hint-box info">
      ⓘ Config riêng cho mode <b>Theo vị trí</b> — không ảnh hưởng mode khác.
    </div>

    <div class="sel-section">
      <div class="sel-section-title">🎯 Target</div>
      ${renderTargetSection(sub)}
    </div>

    <div class="sel-section">
      <div class="sel-section-title">🔢 Vị trí option</div>

      <div class="sel-field">
        <div class="pf-label-row">
          <label>Option index (0-based) <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.optionIndex_idx)}
        </div>
        <input type="number" data-sel-field="optionIndex"
               value="${optionIndex}" min="0" step="1"
               placeholder="0">
        <div class="sel-hint">
          <code>0</code> = option đầu tiên · <code>1</code> = thứ hai · ...
          Nếu vượt số option → throw <code>E_SELECTOR</code>.
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MULTI MODE
// ============================================================
function renderMultiMode(b) {
  const sub = getSub(b, "multi");
  const values = getMultiValues(b);

  return `
    <div class="sel-hint-box info">
      ⓘ Config riêng cho mode <b>Nhiều option</b> — không ảnh hưởng mode khác.
    </div>

    <div class="sel-section">
      <div class="sel-section-title">🎯 Target</div>
      ${renderTargetSection(sub)}
    </div>

    <div class="sel-section">
      <div class="sel-section-title">
        📋 Danh sách values
        ${tip(TIP.multi_values)}
        <span class="sel-title-tail">${values.length} value${values.length !== 1 ? "s" : ""}</span>
      </div>

      ${values.length === 0
        ? `<div class="sel-empty-box">Chưa có value nào. Bấm "+ Thêm value" để bắt đầu.</div>`
        : `<div class="sel-values-table">
            <div class="sel-values-head">
              <span>#</span>
              <span>Value</span>
              <span></span>
            </div>
            ${values.map((v, i) => renderMultiValueRow(v, i, values.length)).join("")}
          </div>`
      }
      <button type="button" class="add-binding-btn" data-sel-add-value>
        + Thêm value
      </button>
    </div>
  `;
}

function renderMultiValueRow(v, idx, total) {
  const val = v == null ? "" : String(v);
  return `<div class="sel-values-row" data-sel-value-idx="${idx}">
    <span class="sel-values-no">${idx + 1}</span>
    <input type="text"
           data-sel-value="input"
           data-sel-value-idx="${idx}"
           value="${esc(val)}"
           placeholder="VD: us"
           spellcheck="false">
    <span class="sel-values-actions">
      <button type="button"
              class="sel-icon-btn"
              data-sel-value-up
              data-sel-value-idx="${idx}"
              title="Lên"
              ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button"
              class="sel-icon-btn"
              data-sel-value-down
              data-sel-value-idx="${idx}"
              title="Xuống"
              ${idx === total - 1 ? "disabled" : ""}>▼</button>
      <button type="button"
              class="sel-icon-btn danger"
              data-sel-value-del
              data-sel-value-idx="${idx}"
              title="Xóa value">🗑</button>
    </span>
  </div>`;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = SELECT_MODES.find(m => m.value === mode) || SELECT_MODES[0];
  const chips = [];

  chips.push(`<span class="sel-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  const sub = getSub(b, mode);
  const sel = String(sub.selector || "").slice(0, 30);
  chips.push(`<span class="sel-chip gray">${esc(sel || "(chưa có)")}</span>`);
  if (sub.index > 1) chips.push(`<span class="sel-chip gray">idx=${sub.index}</span>`);

  if (mode === "value") {
    const v = String(sub.value ?? "").slice(0, 30);
    chips.push(`<span class="sel-chip green">= ${esc(v || "?")}</span>`);
  } else if (mode === "label") {
    const l = String(sub.label ?? "").slice(0, 30);
    chips.push(`<span class="sel-chip green">"${esc(l || "?")}"</span>`);
  } else if (mode === "optionIndex") {
    const idx = Number.isInteger(Number(sub.optionIndex)) ? Number(sub.optionIndex) : 0;
    chips.push(`<span class="sel-chip green">[${idx}]</span>`);
  } else if (mode === "multi") {
    const n = Array.isArray(sub.values) ? sub.values.length : 0;
    chips.push(`<span class="sel-chip green">${n} value${n !== 1 ? "s" : ""}</span>`);
    if (n === 0) chips.push(`<span class="sel-chip red">⚠ rỗng</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="sel-section">
    <div class="sel-section-title">👁 Preview</div>
    <div class="sel-preview">
      <div class="sel-preview-label">Tóm tắt</div>
      <div class="sel-preview-summary">${chips.join("")}</div>
      <div class="sel-preview-label">JSON sẽ lưu</div>
      <div class="sel-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

// ============================================================
// BUILD PREVIEW JSON
// ============================================================
function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "select", mode };

  if (mode === "value" && p.value && typeof p.value === "object") {
    obj.value = JSON.parse(JSON.stringify(p.value));
  } else if (mode === "label" && p.label && typeof p.label === "object") {
    obj.label = JSON.parse(JSON.stringify(p.label));
  } else if (mode === "optionIndex" && p.optionIndex && typeof p.optionIndex === "object") {
    obj.optionIndex = JSON.parse(JSON.stringify(p.optionIndex));
  } else if (mode === "multi" && p.multi && typeof p.multi === "object") {
    obj.multi = {
      selector: p.multi.selector || "",
      index: Number(p.multi.index) || 1,
      values: Array.isArray(p.multi.values) ? [...p.multi.values] : []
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
      input = `<input type="checkbox" data-sel-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-sel-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-sel-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="sel-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="sel-section">
    <div class="sel-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindSelectPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "value")            bindValueMode(root, b, ctx);
  else if (mode === "label")       bindLabelMode(root, b, ctx);
  else if (mode === "optionIndex") bindOptionIndexMode(root, b, ctx);
  else if (mode === "multi")       bindMultiMode(root, b, ctx);

  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-sel-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.selMode;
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
// BIND — SHARED TARGET FIELDS (selector + index)
// ============================================================
function bindTargetFields(root, sub, b, ctx) {
  // Selector
  const selInput = root.querySelector('[data-sel-field="selector"]');
  if (selInput) {
    const commit = () => {
      const v = selInput.value;
      if (sub.selector === v) return;
      sub.selector = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    selInput.addEventListener("blur", commit);
    selInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); selInput.blur(); }
    });
  }

  // Index
  const idxInput = root.querySelector('[data-sel-field="index"]');
  if (idxInput) {
    const commit = () => {
      let v = idxInput.value === "" ? 1 : Number(idxInput.value);
      if (!Number.isFinite(v) || v < 1) v = 1;
      if (sub.index === v) return;
      sub.index = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    idxInput.addEventListener("blur", commit);
    idxInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); idxInput.blur(); }
    });
  }
}

// ============================================================
// BIND — VALUE MODE
// ============================================================
function bindValueMode(root, b, ctx) {
  const sub = getSub(b, "value");
  bindTargetFields(root, sub, b, ctx);

  const valInput = root.querySelector('[data-sel-field="value"]');
  if (valInput) {
    const commit = () => {
      const v = valInput.value;
      if (sub.value === v) return;
      sub.value = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    valInput.addEventListener("blur", commit);
    valInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); valInput.blur(); }
    });
  }
}

// ============================================================
// BIND — LABEL MODE
// ============================================================
function bindLabelMode(root, b, ctx) {
  const sub = getSub(b, "label");
  bindTargetFields(root, sub, b, ctx);

  const labelInput = root.querySelector('[data-sel-field="label"]');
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
}

// ============================================================
// BIND — OPTION INDEX MODE
// ============================================================
function bindOptionIndexMode(root, b, ctx) {
  const sub = getSub(b, "optionIndex");
  bindTargetFields(root, sub, b, ctx);

  const idxInput = root.querySelector('[data-sel-field="optionIndex"]');
  if (idxInput) {
    const commit = () => {
      let v = idxInput.value === "" ? 0 : Number(idxInput.value);
      if (!Number.isFinite(v) || !Number.isInteger(v) || v < 0) v = 0;
      if (sub.optionIndex === v) return;
      sub.optionIndex = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    idxInput.addEventListener("blur", commit);
    idxInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); idxInput.blur(); }
    });
  }
}

// ============================================================
// BIND — MULTI MODE
// ============================================================
function bindMultiMode(root, b, ctx) {
  const sub = getSub(b, "multi");
  const values = getMultiValues(b);
  bindTargetFields(root, sub, b, ctx);

  // Add value
  const addBtn = root.querySelector("[data-sel-add-value]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      values.push("");
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      // Focus input cuối sau khi re-render
      setTimeout(() => {
        const inputs = root.querySelectorAll('[data-sel-value="input"]');
        const last = inputs[inputs.length - 1];
        if (last) last.focus();
      }, 30);
    });
  }

  // Edit value
  root.querySelectorAll('[data-sel-value="input"]').forEach(el => {
    const idx = parseInt(el.dataset.selValueIdx, 10);
    if (!Number.isFinite(idx) || idx < 0) return;

    const commit = () => {
      if (idx >= values.length) return;
      const v = el.value;
      if (values[idx] === v) return;
      values[idx] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });

  // Move up
  root.querySelectorAll("[data-sel-value-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.selValueIdx, 10);
      if (idx <= 0 || idx >= values.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [values[idx - 1], values[idx]] = [values[idx], values[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Move down
  root.querySelectorAll("[data-sel-value-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.selValueIdx, 10);
      if (idx < 0 || idx >= values.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [values[idx], values[idx + 1]] = [values[idx + 1], values[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Delete
  root.querySelectorAll("[data-sel-value-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.selValueIdx, 10);
      if (idx < 0 || idx >= values.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      values.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-sel-adv]").forEach(el => {
    const key = el.dataset.selAdv;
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
  const preview = root.querySelector(".sel-preview");
  if (!preview) return;
  const mode = getMode(b);
  const modeInfo = SELECT_MODES.find(m => m.value === mode) || SELECT_MODES[0];
  const sub = getSub(b, mode);

  const summaryEl = preview.querySelector(".sel-preview-summary");
  if (summaryEl) {
    const chips = [`<span class="sel-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    const sel = String(sub.selector || "").slice(0, 30);
    chips.push(`<span class="sel-chip gray">${esc(sel || "(chưa có)")}</span>`);
    if (sub.index > 1) chips.push(`<span class="sel-chip gray">idx=${sub.index}</span>`);

    if (mode === "value") {
      const v = String(sub.value ?? "").slice(0, 30);
      chips.push(`<span class="sel-chip green">= ${esc(v || "?")}</span>`);
    } else if (mode === "label") {
      const l = String(sub.label ?? "").slice(0, 30);
      chips.push(`<span class="sel-chip green">"${esc(l || "?")}"</span>`);
    } else if (mode === "optionIndex") {
      const idx = Number.isInteger(Number(sub.optionIndex)) ? Number(sub.optionIndex) : 0;
      chips.push(`<span class="sel-chip green">[${idx}]</span>`);
    } else if (mode === "multi") {
      const n = Array.isArray(sub.values) ? sub.values.length : 0;
      chips.push(`<span class="sel-chip green">${n} value${n !== 1 ? "s" : ""}</span>`);
      if (n === 0) chips.push(`<span class="sel-chip red">⚠ rỗng</span>`);
    }

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".sel-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("select", {
  render: (b, ctx) => renderSelectPanel(b, ctx),
  bind:   (b, ctx) => bindSelectPanel(b, ctx)
});