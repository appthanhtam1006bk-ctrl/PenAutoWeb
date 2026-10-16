// ============================================================
// PenAutoWeb — Panel: return (master)
// ⭐ v3.15.0: 4 mode — empty / value / object / conditional
//             + NESTED structure: b.params.empty / .value / .object / .conditional
//             + Mode value: 6 valueType (string/number/boolean/null/json/expression)
//             + Mode object: dynamic fields[] table (key + valueType + value)
//             + Mode conditional: cond + then + else (mỗi cái có valueType+value)
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  RETURN_MODES,
  RETURN_VALUE_TYPES,
  RETURN_VALUE_DEFAULTS,
  RETURN_CONDITIONAL_DEFAULTS,
  RETURN_FIELD_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ return:\n\n" +
        "• Rỗng         — return undefined\n" +
        "                  (dùng để thoát sớm)\n\n" +
        "• Giá trị đơn  — return 1 giá trị (6 kiểu)\n\n" +
        "• Object       — return object nhiều field\n" +
        "                  (dùng khi cần trả nhiều thứ)\n\n" +
        "• Có điều kiện — return then hoặc else\n" +
        "                  theo cond",

  valueType: "Kiểu giá trị return:\n\n" +
             "• Chuỗi     — string (có thể chứa {{ }})\n" +
             "• Số        — number\n" +
             "• Bool      — true/false\n" +
             "• Null      — null\n" +
             "• JSON      — object/array (auto parse)\n" +
             "• Biểu thức — {{ ... }} (evaluate)",

  value: "Giá trị sẽ return.\n\n" +
         "Kiểu nhập thay đổi theo Value type đã chọn.",

  // Object mode
  object_fields: "Danh sách field trong object return.\n\n" +
                 "Mỗi dòng = 1 field: [key] [valueType] [value]\n\n" +
                 "VD:\n" +
                 "  key=success, type=boolean, value=true\n" +
                 "  key=count,   type=number,  value={{ items.length }}\n" +
                 "  key=items,   type=json,    value={{ items }}",

  field_key: "Tên field trong object.\n" +
             "Chỉ dùng chữ, số, _, $ (không có dấu cách).\n\n" +
             "VD: success, errorCode, totalPrice",

  field_valueType: "Kiểu của value field này.\nXem tooltip Value type ở mode đơn.",

  field_value: "Giá trị của field.\nKiểu nhập theo valueType đã chọn.",

  // Conditional mode
  cond: "Điều kiện — trả về true/false.\n\n" +
        "TRUE  → return giá trị trong nhánh `then`\n" +
        "FALSE → return giá trị trong nhánh `else`\n\n" +
        "VD:\n" +
        "  {{ error != null }}\n" +
        "  {{ count > 100 }}\n" +
        "  {{ status === 'success' }}",

  branch_then: "Giá trị return khi cond TRUE.",
  branch_else: "Giá trị return khi cond FALSE.",

  // Shared
  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const RETURN_CSS = /* css */ `
.ret-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.ret-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.ret-mode-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.ret-mode-btn {
  font: inherit; padding: 10px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.ret-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.ret-mode-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.ret-mode-btn-icon { font-size: 18px; line-height: 1; }
.ret-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.ret-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.ret-mode-btn.active .ret-mode-btn-desc { color: #93c5fd; }

.ret-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.ret-section:last-child { margin-bottom: 0; }
.ret-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3); padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.ret-section-title .ret-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.ret-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.ret-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.ret-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.ret-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.ret-field {
  display: flex; flex-direction: column; gap: 4px;
}
.ret-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.ret-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.ret-field .ret-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.ret-field input[type=text],
.ret-field input[type=number],
.ret-field select,
.ret-field textarea {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.ret-field textarea {
  font-family: ui-monospace, monospace;
  resize: vertical;
  min-height: 56px;
  line-height: 1.5;
}
.ret-field input:focus,
.ret-field select:focus,
.ret-field textarea:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.ret-field input::placeholder,
.ret-field textarea::placeholder { color: var(--text-4); font-style: italic; }

.ret-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}

/* ---- Value type picker (6 loại) ---- */
.ret-vtype-grid {
  display: grid; grid-template-columns: repeat(6, 1fr);
  gap: 4px;
}
.ret-vtype-btn {
  font: inherit; font-size: 11px;
  padding: 6px 4px; border-radius: 4px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-3);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 2px;
  transition: background .12s, border-color .12s, color .12s;
  min-width: 0; text-align: center;
}
.ret-vtype-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.ret-vtype-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
}
.ret-vtype-icon {
  font-family: ui-monospace, monospace;
  font-size: 12px; font-weight: 700;
}
.ret-vtype-label {
  font-size: 10px; white-space: nowrap;
  overflow: hidden; text-overflow: ellipsis;
  max-width: 100%;
}

/* ---- Bool toggle ---- */
.ret-bool-toggle {
  display: inline-flex;
  border: 1px solid var(--border-2);
  border-radius: 4px; overflow: hidden;
}
.ret-bool-btn {
  font: inherit; font-size: 11.5px;
  padding: 6px 14px;
  background: var(--bg-panel);
  color: var(--text-3);
  border: none; cursor: pointer;
  transition: background .12s, color .12s;
}
.ret-bool-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.ret-bool-btn.active {
  background: var(--accent-blue-d); color: #fff; font-weight: 600;
}

/* ---- Null box ---- */
.ret-null-box {
  padding: 8px 10px;
  background: var(--bg-panel);
  border: 1px dashed var(--border-2);
  border-radius: 4px;
  color: var(--text-4);
  font-family: ui-monospace, monospace;
  font-size: 12px;
  font-style: italic;
}

/* ---- Fields table (object mode) ---- */
.ret-fields-table {
  display: flex; flex-direction: column;
  border: 1px solid var(--border-1);
  border-radius: 6px; overflow: hidden;
  background: var(--bg-panel);
}
.ret-fields-head {
  display: grid;
  grid-template-columns: 26px minmax(120px, 1fr) 110px minmax(140px, 1.4fr) auto;
  gap: 6px; padding: 6px 8px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-1);
  font-size: 10px; font-weight: 700;
  color: var(--text-3); text-transform: uppercase;
  letter-spacing: .04em; align-items: center;
}
.ret-fields-row {
  display: grid;
  grid-template-columns: 26px minmax(120px, 1fr) 110px minmax(140px, 1.4fr) auto;
  gap: 6px; padding: 6px 8px;
  border-bottom: 1px solid var(--border-1);
  align-items: center;
  transition: background .08s;
}
.ret-fields-row:last-child { border-bottom: none; }
.ret-fields-row:hover { background: var(--bg-elevated); }
.ret-fields-row input[type=text],
.ret-fields-row select {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 7px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.ret-fields-row input[type=text]:focus,
.ret-fields-row select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.ret-fields-no {
  text-align: center; color: var(--text-4);
  font-family: ui-monospace, monospace;
  font-size: 11px; font-weight: 600;
}
.ret-fields-actions {
  display: flex; gap: 2px; justify-content: flex-end;
}
.ret-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
  transition: background .12s, color .12s;
}
.ret-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.ret-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.ret-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

.ret-empty-box {
  padding: 18px; text-align: center;
  color: var(--text-4); font-size: 11.5px;
  font-style: italic;
  border: 1px dashed var(--border-2);
  border-radius: 5px;
}

/* ---- Conditional mode: branch cards ---- */
.ret-branch-card {
  border: 1px solid var(--border-1);
  border-radius: 6px;
  background: var(--bg-panel);
  overflow: hidden;
}
.ret-branch-head {
  padding: 8px 12px;
  display: flex; align-items: center; gap: 8px;
  font-size: 11.5px; font-weight: 600;
  border-bottom: 1px solid var(--border-1);
}
.ret-branch-head.then-head {
  background: #052e16;
  color: #a7f3d0;
}
.ret-branch-head.else-head {
  background: #450a0a;
  color: #fecaca;
}
.ret-branch-body {
  padding: 10px 12px;
  display: flex; flex-direction: column; gap: 10px;
}

/* ---- Preview ---- */
.ret-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.ret-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.ret-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.ret-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.ret-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.ret-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.ret-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.ret-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.ret-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.ret-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.ret-preview-code {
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
  .ret-mode-grid { grid-template-columns: repeat(2, 1fr); }
  .ret-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .ret-grid-2 { grid-template-columns: 1fr; }
  .ret-vtype-grid { grid-template-columns: repeat(3, 1fr); }
  .ret-fields-head { display: none; }
  .ret-fields-row {
    grid-template-columns: 26px 1fr auto;
    grid-template-areas:
      "no key act"
      "no typ act"
      "no val act";
    gap: 4px;
  }
  .ret-fields-row > .ret-fields-no { grid-area: no; align-self: start; margin-top: 4px; }
  .ret-fields-row input[data-ret-field="key"] { grid-area: key; }
  .ret-fields-row select[data-ret-field="valueType"] { grid-area: typ; }
  .ret-fields-row input[data-ret-field="value"],
  .ret-fields-row textarea[data-ret-field="value"] { grid-area: val; }
  .ret-fields-actions { grid-area: act; align-self: start; margin-top: 4px; }
}
`;

injectCss("paw-panel-return", RETURN_CSS);

// ============================================================
// HELPERS
// ============================================================
/** @param {string} id @returns {any} */

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const tip = (text) => `<span class="pf-tip" data-tip="${esc(text)}">?</span>`;
const IDENTIFIER_RE = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/;

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return RETURN_MODES.some(x => x.value === m) ? m : "empty";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  if (mode === "empty") {
    if (!b.params.empty || typeof b.params.empty !== "object") b.params.empty = {};
  } else if (mode === "value") {
    const sub = b.params.value;
    if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
      b.params.value = JSON.parse(JSON.stringify(RETURN_VALUE_DEFAULTS));
    }
  } else if (mode === "object") {
    const sub = b.params.object;
    if (!sub || typeof sub !== "object" || Array.isArray(sub) || !Array.isArray(sub.fields)) {
      b.params.object = { fields: [] };
    }
  } else if (mode === "conditional") {
    const sub = b.params.conditional;
    if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
      b.params.conditional = {
        cond: RETURN_CONDITIONAL_DEFAULTS.cond,
        then: { valueType: "json", value: {} },
        else: { valueType: "json", value: {} }
      };
    } else {
      if (typeof sub.cond !== "string") sub.cond = "{{ error != null }}";
      if (!sub.then || typeof sub.then !== "object") sub.then = { valueType: "json", value: {} };
      if (!sub.else || typeof sub.else !== "object") sub.else = { valueType: "json", value: {} };
    }
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getFields(b) {
  const sub = getSub(b, "object");
  if (!Array.isArray(sub.fields)) sub.fields = [];
  return sub.fields;
}

function getField(idx, b) {
  const fields = getFields(b);
  const f = fields[idx];
  if (!f || typeof f !== "object") return null;
  if (typeof f.key !== "string") f.key = "";
  if (typeof f.valueType !== "string") f.valueType = "string";
  if (f.value === undefined) f.value = "";
  return f;
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderReturnPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "empty"       ? renderEmptyMode(b)       : ""}
    ${mode === "value"       ? renderValueMode(b)       : ""}
    ${mode === "object"      ? renderObjectMode(b)      : ""}
    ${mode === "conditional" ? renderConditionalMode(b) : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = RETURN_MODES.map(m => `
    <button type="button"
            class="ret-mode-btn${m.value === currentMode ? " active" : ""}"
            data-ret-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="ret-mode-btn-icon">${m.icon}</span>
      <span class="ret-mode-btn-label">${esc(m.label)}</span>
      <span class="ret-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="ret-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = RETURN_MODES.find(m => m.value === mode) || RETURN_MODES[0];
  return `<div class="ret-actions-bar">
    ${tip(TIP.mode)}
    <span class="ret-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — MODE EMPTY
// ============================================================
function renderEmptyMode(b) {
  return `
    <div class="ret-hint-box info">
      ⓘ Config riêng cho mode <b>Rỗng</b> — không ảnh hưởng mode khác.
    </div>

    <div class="ret-section">
      <div class="ret-section-title">
        ∅ Return undefined
      </div>
      <div class="ret-hint-box">
        <b>Semantics:</b> Throw <code>ReturnSignal(undefined)</code> — dừng scenario hiện tại ngay lập tức.<br><br>
        <b>Use case:</b> Thoát sớm scenario con khi không cần trả về gì (early exit), hoặc kết thúc scenario con với giá trị rỗng.
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — VALUE TYPE PICKER (reuse cho value mode + branches + fields)
// ============================================================
function renderValueTypePicker(currentType, prefix) {
  // prefix: "value" | "then" | "else" | "field-N"
  const attrs = (val) => {
    if (prefix === "value") return `data-ret-vtype="value"`;
    if (prefix === "then") return `data-ret-vtype="then"`;
    if (prefix === "else") return `data-ret-vtype="else"`;
    const idx = prefix.replace("field-", "");
    return `data-ret-vtype-field data-ret-vtype-idx="${idx}"`;
  };

  const btns = RETURN_VALUE_TYPES.map(t => `
    <button type="button"
            class="ret-vtype-btn${t.value === currentType ? " active" : ""}"
            ${attrs(t.value)}
            data-ret-vtype-val="${esc(t.value)}"
            title="${esc(t.label)}">
      <span class="ret-vtype-icon">${esc(t.icon)}</span>
      <span class="ret-vtype-label">${esc(t.label)}</span>
    </button>
  `).join("");

  return `<div class="ret-vtype-grid">${btns}</div>`;
}

// ============================================================
// RENDER — VALUE INPUT (theo valueType)
// ============================================================
function renderValueInput(sub, opts = {}) {
  // opts: { prefix: "value" | "then" | "else" | "field", idx: number }
  const prefix = opts.prefix || "value";
  const idx = opts.idx;
  const vtype = sub.valueType || "string";
  const valStr = sub.value == null ? "" : String(sub.value);

  const attrs = (field) => {
    if (prefix === "field") {
      return `data-ret-field="${field}" data-ret-field-idx="${idx}"`;
    }
    return `data-ret-input="${field}" data-ret-branch="${prefix}"`;
  };

  if (vtype === "boolean") {
    const isTrue = sub.value === true;
    return `<div class="ret-bool-toggle">
      <button type="button" class="ret-bool-btn${isTrue ? " active" : ""}" ${attrs("boolTrue")} data-ret-bool-val="true">TRUE</button>
      <button type="button" class="ret-bool-btn${!isTrue ? " active" : ""}" ${attrs("boolFalse")} data-ret-bool-val="false">FALSE</button>
    </div>`;
  }

  if (vtype === "null") {
    return `<div class="ret-null-box">null — không cần nhập giá trị</div>`;
  }

  if (vtype === "json") {
    return `<textarea ${attrs("value")} rows="4" spellcheck="false"
              placeholder='{"key": "value"}' 
              style="font-family:ui-monospace,monospace">${esc(valStr)}</textarea>`;
  }

  if (vtype === "expression") {
    return `<textarea ${attrs("value")} rows="3" spellcheck="false"
              placeholder='{{ items.reduce((a,b) => a + b, 0) }}'
              style="font-family:ui-monospace,monospace">${esc(valStr)}</textarea>`;
  }

  if (vtype === "number") {
    return `<input type="text" ${attrs("value")} value="${esc(valStr)}" placeholder="VD: 42 hoặc {{ count + 1 }}">`;
  }

  // string default
  return `<input type="text" ${attrs("value")} value="${esc(valStr)}" placeholder="VD: Hello, {{ username }}" spellcheck="false">`;
}

// ============================================================
// RENDER — MODE VALUE
// ============================================================
function renderValueMode(b) {
  const sub = getSub(b, "value");
  return `
    <div class="ret-hint-box info">
      ⓘ Config riêng cho mode <b>Giá trị đơn</b> — không ảnh hưởng mode khác.
    </div>

    <div class="ret-section">
      <div class="ret-section-title">🎯 Kiểu giá trị</div>
      ${renderValueTypePicker(sub.valueType || "string", "value")}
    </div>

    <div class="ret-section">
      <div class="ret-section-title">💾 Giá trị</div>
      <div class="ret-field">
        ${renderValueInput(sub, { prefix: "value" })}
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE OBJECT
// ============================================================
function renderObjectMode(b) {
  const fields = getFields(b);

  return `
    <div class="ret-hint-box info">
      ⓘ Config riêng cho mode <b>Object</b> — không ảnh hưởng mode khác.
    </div>

    <div class="ret-section">
      <div class="ret-section-title">
        { } Fields
        ${tip(TIP.object_fields)}
        <span class="ret-title-tail">${fields.length} field${fields.length !== 1 ? "s" : ""}</span>
      </div>

      ${fields.length === 0
        ? `<div class="ret-empty-box">Chưa có field nào. Bấm "+ Thêm field" để bắt đầu.</div>`
        : `<div class="ret-fields-table">
            <div class="ret-fields-head">
              <span>#</span>
              <span>Key</span>
              <span>Value Type</span>
              <span>Value</span>
              <span></span>
            </div>
            ${fields.map((f, i) => renderFieldRow(f, i, fields.length)).join("")}
          </div>`
      }

      <button type="button" class="add-binding-btn" data-ret-add-field>+ Thêm field</button>
    </div>
  `;
}

function renderFieldRow(f, idx, total) {
  const key = String(f.key || "");
  const vtype = f.valueType || "string";
  const vtypeOpts = RETURN_VALUE_TYPES.map(t =>
    `<option value="${esc(t.value)}" ${t.value === vtype ? "selected" : ""}>${esc(t.label)}</option>`
  ).join("");

  return `<div class="ret-fields-row" data-ret-field-row="${idx}">
    <span class="ret-fields-no">${idx + 1}</span>
    <input type="text" data-ret-field="key" data-ret-field-idx="${idx}"
           value="${esc(key)}" placeholder="keyName" spellcheck="false">
    <select data-ret-field="valueType" data-ret-field-idx="${idx}">${vtypeOpts}</select>
    <input type="text" data-ret-field="value" data-ret-field-idx="${idx}"
           value="${esc(f.value == null ? "" : String(f.value))}"
           placeholder="value" spellcheck="false">
    <span class="ret-fields-actions">
      <button type="button" class="ret-icon-btn" data-ret-field-up data-ret-field-idx="${idx}"
              title="Lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="ret-icon-btn" data-ret-field-down data-ret-field-idx="${idx}"
              title="Xuống" ${idx === total - 1 ? "disabled" : ""}>▼</button>
      <button type="button" class="ret-icon-btn danger" data-ret-field-del data-ret-field-idx="${idx}"
              title="Xóa field">🗑</button>
    </span>
  </div>`;
}

// ============================================================
// RENDER — MODE CONDITIONAL
// ============================================================
function renderConditionalMode(b) {
  const sub = getSub(b, "conditional");

  return `
    <div class="ret-hint-box info">
      ⓘ Config riêng cho mode <b>Có điều kiện</b> — không ảnh hưởng mode khác.
    </div>

    <div class="ret-section">
      <div class="ret-section-title">❓ Điều kiện</div>
      <div class="ret-field">
        <div class="pf-label-row">
          <label>Cond <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.cond)}
        </div>
        <input type="text" data-ret-cond="cond"
               value="${esc(sub.cond || "")}"
               placeholder="{{ error != null }}"
               spellcheck="false">
        <div class="ret-hint">TRUE → return nhánh THEN. FALSE → return nhánh ELSE.</div>
      </div>
    </div>

    <div class="ret-branch-card">
      <div class="ret-branch-head then-head">
        <span>✓</span>
        <span>THEN (khi cond TRUE)</span>
        ${tip(TIP.branch_then)}
      </div>
      <div class="ret-branch-body">
        <div class="ret-field">
          <div class="pf-label-row">
            <label>Kiểu giá trị</label>
          </div>
          ${renderValueTypePicker(sub.then?.valueType || "json", "then")}
        </div>
        <div class="ret-field">
          <div class="pf-label-row">
            <label>Giá trị</label>
          </div>
          ${renderValueInput(sub.then || {}, { prefix: "then" })}
        </div>
      </div>
    </div>

    <div class="ret-branch-card">
      <div class="ret-branch-head else-head">
        <span>✗</span>
        <span>ELSE (khi cond FALSE)</span>
        ${tip(TIP.branch_else)}
      </div>
      <div class="ret-branch-body">
        <div class="ret-field">
          <div class="pf-label-row">
            <label>Kiểu giá trị</label>
          </div>
          ${renderValueTypePicker(sub.else?.valueType || "json", "else")}
        </div>
        <div class="ret-field">
          <div class="pf-label-row">
            <label>Giá trị</label>
          </div>
          ${renderValueInput(sub.else || {}, { prefix: "else" })}
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = RETURN_MODES.find(m => m.value === mode) || RETURN_MODES[0];
  const chips = [];

  chips.push(`<span class="ret-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  if (mode === "empty") {
    chips.push(`<span class="ret-chip gray">undefined</span>`);
  } else if (mode === "value") {
    const v = b.params.value || {};
    const vt = v.valueType || "string";
    chips.push(`<span class="ret-chip purple">${esc(vt)}</span>`);
    const val = v.value == null ? "null"
      : typeof v.value === "object" ? JSON.stringify(v.value).slice(0, 25)
      : String(v.value).slice(0, 25);
    chips.push(`<span class="ret-chip green">${esc(val)}</span>`);
  } else if (mode === "object") {
    const fields = b.params.object?.fields || [];
    chips.push(`<span class="ret-chip green">{${fields.length} field${fields.length !== 1 ? "s" : ""}}</span>`);
    const keys = fields.slice(0, 3).map(f => f.key).filter(Boolean);
    if (keys.length) chips.push(`<span class="ret-chip gray">${esc(keys.join(", "))}</span>`);
  } else if (mode === "conditional") {
    const c = b.params.conditional || {};
    const cond = String(c.cond || "?").slice(0, 30);
    chips.push(`<span class="ret-chip amber">if ${esc(cond)}</span>`);
    const tvt = c.then?.valueType || "?";
    const evt = c.else?.valueType || "?";
    chips.push(`<span class="ret-chip green">then:${esc(tvt)}</span>`);
    chips.push(`<span class="ret-chip red">else:${esc(evt)}</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="ret-section">
    <div class="ret-section-title">👁 Preview</div>
    <div class="ret-preview">
      <div class="ret-preview-label">Tóm tắt</div>
      <div class="ret-preview-summary">${chips.join("")}</div>
      <div class="ret-preview-label">JSON sẽ lưu</div>
      <div class="ret-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "return", mode };

  if (mode === "empty") {
    // rỗng
  } else if (mode === "value" && p.value && typeof p.value === "object") {
    obj.value = JSON.parse(JSON.stringify(p.value));
  } else if (mode === "object" && p.object && typeof p.object === "object") {
    obj.object = { fields: Array.isArray(p.object.fields) ? JSON.parse(JSON.stringify(p.object.fields)) : [] };
  } else if (mode === "conditional" && p.conditional && typeof p.conditional === "object") {
    obj.conditional = {
      cond: p.conditional.cond || "",
      then: p.conditional.then && typeof p.conditional.then === "object"
        ? JSON.parse(JSON.stringify(p.conditional.then)) : { valueType: "json", value: {} },
      else: p.conditional.else && typeof p.conditional.else === "object"
        ? JSON.parse(JSON.stringify(p.conditional.else)) : { valueType: "json", value: {} }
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
      input = `<input type="checkbox" data-ret-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-ret-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-ret-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="ret-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="ret-section">
    <div class="ret-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindReturnPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "value")       bindValueMode(root, b, ctx);
  else if (mode === "object") bindObjectMode(root, b, ctx);
  else if (mode === "conditional") bindConditionalMode(root, b, ctx);

  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-ret-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.retMode;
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
// BIND — VALUE MODE
// ============================================================
function bindValueMode(root, b, ctx) {
  const sub = getSub(b, "value");

  // valueType picker
  root.querySelectorAll('[data-ret-vtype="value"]').forEach(btn => {
    btn.addEventListener("click", () => {
      const vtype = btn.dataset.retVtypeVal;
      if (sub.valueType === vtype) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.valueType = vtype;
      // Coerce value sang type mới
      if (vtype === "boolean" && typeof sub.value !== "boolean") sub.value = false;
      else if (vtype === "null") sub.value = null;
      else if (vtype === "number" && typeof sub.value !== "number") {
        if (typeof sub.value === "string" && sub.value.trim() !== "") {
          const n = Number(sub.value);
          sub.value = Number.isFinite(n) ? n : 0;
        } else sub.value = 0;
      } else if (vtype === "string" && typeof sub.value !== "string") sub.value = String(sub.value ?? "");
      else if (vtype === "json" && sub.value == null) sub.value = {};
      else if (vtype === "expression" && typeof sub.value !== "string") sub.value = "";
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  bindValueInput(root, sub, ctx, b, "value");
}

// ============================================================
// BIND — VALUE INPUT (reuse cho value mode + then/else branches)
// ============================================================
function bindValueInput(root, sub, ctx, b, prefix) {
  // prefix: "value" | "then" | "else"
  const selector = prefix === "value"
    ? '[data-ret-input][data-ret-branch="value"]'
    : `[data-ret-input][data-ret-branch="${prefix}"]`;

  root.querySelectorAll(selector).forEach(el => {
    const field = el.dataset.retInput; // "value" | "boolTrue" | "boolFalse"
    const tag = el.tagName.toLowerCase();
    const commit = () => {
      let v = el.value;
      const vt = sub.valueType || "string";
      if (vt === "number") {
        v = el.value === "" ? 0 : Number(el.value);
        if (!Number.isFinite(v)) v = 0;
      }
      if (sub.value === v) return;
      sub.value = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    if (tag === "textarea") {
      el.addEventListener("input", () => { sub.value = el.value; });
      el.addEventListener("blur", () => {
        sub.value = el.value;
        if (typeof ctx.renderTable === "function") ctx.renderTable();
        refreshPreview(root, b, ctx);
      });
    } else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });

  // Bool toggle buttons
  root.querySelectorAll(`[data-ret-bool-val][data-ret-branch="${prefix}"]`).forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const v = btn.dataset.retBoolVal === "true";
      if (sub.value === v) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.value = v;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — OBJECT MODE (fields table)
// ============================================================
function bindObjectMode(root, b, ctx) {
  const fields = getFields(b);

  // Add field
  const addBtn = root.querySelector("[data-ret-add-field]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      fields.push(JSON.parse(JSON.stringify(RETURN_FIELD_DEFAULTS)));
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // Field edits
  root.querySelectorAll("[data-ret-field][data-ret-field-idx]").forEach(el => {
    const field = el.dataset.retField;
    const idx = parseInt(el.dataset.retFieldIdx, 10);
    const tag = el.tagName.toLowerCase();

    if (tag === "select") {
      el.addEventListener("change", () => {
        const f = getField(idx, b);
        if (!f) return;
        const newType = el.value;
        if (f.valueType === newType) return;
        if (typeof ctx.pushUndo === "function") ctx.pushUndo();
        f.valueType = newType;
        // Coerce value
        if (newType === "boolean" && typeof f.value !== "boolean") f.value = false;
        else if (newType === "null") f.value = null;
        else if (newType === "number" && typeof f.value !== "number") f.value = 0;
        else if (newType === "string" && typeof f.value !== "string") f.value = String(f.value ?? "");
        else if (newType === "json" && f.value == null) f.value = {};
        else if (newType === "expression" && typeof f.value !== "string") f.value = "";
        if (typeof ctx.renderPanel === "function") ctx.renderPanel();
        if (typeof ctx.renderTable === "function") ctx.renderTable();
      });
      return;
    }

    const commit = () => {
      const f = getField(idx, b);
      if (!f) return;
      let v = el.value;
      if (field === "key") {
        v = v.trim();
        if (v && !IDENTIFIER_RE.test(v)) {
          if (typeof ctx.toastWarn === "function") {
            ctx.toastWarn("Key không hợp lệ", "Chỉ dùng chữ, số, _, $");
          }
          el.value = f.key || "";
          return;
        }
        if (f.key === v) return;
        f.key = v;
      } else if (field === "value") {
        if (f.valueType === "number") {
          v = el.value === "" ? 0 : Number(el.value);
          if (!Number.isFinite(v)) v = 0;
        }
        if (f.value === v) return;
        f.value = v;
      }
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };

    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });

  // Up
  root.querySelectorAll("[data-ret-field-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.retFieldIdx, 10);
      if (idx <= 0 || idx >= fields.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [fields[idx - 1], fields[idx]] = [fields[idx], fields[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Down
  root.querySelectorAll("[data-ret-field-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.retFieldIdx, 10);
      if (idx < 0 || idx >= fields.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [fields[idx], fields[idx + 1]] = [fields[idx + 1], fields[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Delete
  root.querySelectorAll("[data-ret-field-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.retFieldIdx, 10);
      if (idx < 0 || idx >= fields.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      fields.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — CONDITIONAL MODE
// ============================================================
function bindConditionalMode(root, b, ctx) {
  const sub = getSub(b, "conditional");

  // Cond field
  root.querySelectorAll("[data-ret-cond]").forEach(el => {
    const field = el.dataset.retCond;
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

  // valueType picker cho then/else
  root.querySelectorAll('[data-ret-vtype="then"]').forEach(btn => {
    btn.addEventListener("click", () => {
      const vtype = btn.dataset.retVtypeVal;
      if (sub.then.valueType === vtype) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.then.valueType = vtype;
      // Coerce
      if (vtype === "boolean" && typeof sub.then.value !== "boolean") sub.then.value = false;
      else if (vtype === "null") sub.then.value = null;
      else if (vtype === "number" && typeof sub.then.value !== "number") sub.then.value = 0;
      else if (vtype === "string" && typeof sub.then.value !== "string") sub.then.value = String(sub.then.value ?? "");
      else if (vtype === "json" && sub.then.value == null) sub.then.value = {};
      else if (vtype === "expression" && typeof sub.then.value !== "string") sub.then.value = "";
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  root.querySelectorAll('[data-ret-vtype="else"]').forEach(btn => {
    btn.addEventListener("click", () => {
      const vtype = btn.dataset.retVtypeVal;
      if (sub.else.valueType === vtype) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.else.valueType = vtype;
      if (vtype === "boolean" && typeof sub.else.value !== "boolean") sub.else.value = false;
      else if (vtype === "null") sub.else.value = null;
      else if (vtype === "number" && typeof sub.else.value !== "number") sub.else.value = 0;
      else if (vtype === "string" && typeof sub.else.value !== "string") sub.else.value = String(sub.else.value ?? "");
      else if (vtype === "json" && sub.else.value == null) sub.else.value = {};
      else if (vtype === "expression" && typeof sub.else.value !== "string") sub.else.value = "";
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // value input cho then/else
  bindValueInput(root, sub.then, ctx, b, "then");
  bindValueInput(root, sub.else, ctx, b, "else");
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-ret-adv]").forEach(el => {
    const key = el.dataset.retAdv;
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
  const preview = root.querySelector(".ret-preview");
  if (!preview) return;
  const mode = getMode(b);

  const summaryEl = preview.querySelector(".ret-preview-summary");
  if (summaryEl) {
    const modeInfo = RETURN_MODES.find(m => m.value === mode) || RETURN_MODES[0];
    const chips = [`<span class="ret-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    if (mode === "empty") {
      chips.push(`<span class="ret-chip gray">undefined</span>`);
    } else if (mode === "value") {
      const v = b.params.value || {};
      const vt = v.valueType || "string";
      chips.push(`<span class="ret-chip purple">${esc(vt)}</span>`);
      const val = v.value == null ? "null"
        : typeof v.value === "object" ? JSON.stringify(v.value).slice(0, 25)
        : String(v.value).slice(0, 25);
      chips.push(`<span class="ret-chip green">${esc(val)}</span>`);
    } else if (mode === "object") {
      const fields = b.params.object?.fields || [];
      chips.push(`<span class="ret-chip green">{${fields.length} field${fields.length !== 1 ? "s" : ""}}</span>`);
      const keys = fields.slice(0, 3).map(f => f.key).filter(Boolean);
      if (keys.length) chips.push(`<span class="ret-chip gray">${esc(keys.join(", "))}</span>`);
    } else if (mode === "conditional") {
      const c = b.params.conditional || {};
      const cond = String(c.cond || "?").slice(0, 30);
      chips.push(`<span class="ret-chip amber">if ${esc(cond)}</span>`);
      const tvt = c.then?.valueType || "?";
      const evt = c.else?.valueType || "?";
      chips.push(`<span class="ret-chip green">then:${esc(tvt)}</span>`);
      chips.push(`<span class="ret-chip red">else:${esc(evt)}</span>`);
    }

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".ret-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("return", {
  render: (b, ctx) => renderReturnPanel(b, ctx),
  bind:   (b, ctx) => bindReturnPanel(b, ctx)
});