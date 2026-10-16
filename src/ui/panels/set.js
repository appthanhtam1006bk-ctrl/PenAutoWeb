// ============================================================
// PenAutoWeb — Panel: set (master)
// ⭐ v3.14: 4 mode — value / multi / from / expression
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  SET_MODES,
  SET_VALUE_TYPES,
  SET_PRESETS,
  SET_SOURCE_KINDS,
  ADVANCED_FIELDS,
  EXTRACT_TRANSFORM_TYPES,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ gán biến:\n\n• Giá trị    — Gán 1 biến với 1 giá trị\n• Nhiều biến — Gán nhiều biến cùng lúc\n• Từ nguồn   — Lấy từ workbook / JSON / array\n• Biểu thức  — Biểu thức {{ }} phức tạp",
  var: "Tên biến cần gán.\nChỉ dùng chữ, số, _, $ (bắt đầu bằng chữ).\nVD: username, tổngTiền, count, items",
  scope: "Phạm vi biến:\n• Local  — Trong block hiện tại + children\n• Global — Toàn scenario (kể cả sau block khác)",
  valueType: "Kiểu giá trị:\n• Chuỗi · Số · Bool · Null · JSON · Biểu thức {{ }}",
  value: "Giá trị sẽ gán.\nKiểu nhập thay đổi theo Value type đã chọn.",
  expr: "Biểu thức {{ }} — hỗ trợ mọi cú pháp:\n• {{ a + b }}\n• {{ items.length }}\n• {{ now() }}\n• {{ user.age > 18 ? 'VIP' : 'Guest' }}",
  preset: "Chèn nhanh giá trị:\n• now() · uuid() · timestamp\n• empty · 0 · true · false · null",
  transforms: "Transform chain — áp dụng lần lượt.\nGiống extract master.",
  assignments: "Bảng gán nhiều biến.\nMỗi dòng = 1 biến.",
  source: "Nguồn dữ liệu:\n• Bảng tính (cell/row/col/range)\n• JSON path (a.b.c)\n• Array index items[i]\n• Array length .length\n• Object keys/values",
  sourceExpr: "Biến hoặc biểu thức nguồn.\nVD: tbl, user.profile, items",
  sourceIndex: "Vị trí phần tử trong mảng (0-based).",
  output: "Biến đích:\n• same — Ghi đè biến gốc\n• new  — Tạo biến mới (không đè)"
};

// ============================================================
// CSS
// ============================================================
const SET_CSS = /* css */ `
.setm-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.setm-count {
  margin-left: auto; font-family: ui-monospace, monospace;
  font-size: 11px; color: var(--text-4);
}

.setm-mode-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.setm-mode-btn {
  font: inherit; padding: 10px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.setm-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.setm-mode-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.setm-mode-btn-icon { font-size: 18px; line-height: 1; }
.setm-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.setm-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.setm-mode-btn.active .setm-mode-btn-desc { color: #93c5fd; }

.setm-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.setm-section:last-child { margin-bottom: 0; }
.setm-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3); padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.setm-section-title .setm-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.setm-field {
  display: flex; flex-direction: column; gap: 4px;
}
.setm-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.setm-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.setm-field .setm-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.setm-field input[type=text],
.setm-field input[type=number],
.setm-field select,
.setm-field textarea {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.setm-field textarea {
  font-family: ui-monospace, monospace;
  resize: vertical; min-height: 60px; line-height: 1.5;
}
.setm-field input:focus,
.setm-field select:focus,
.setm-field textarea:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.setm-field input::placeholder,
.setm-field textarea::placeholder {
  color: var(--text-4); font-style: italic;
}

.setm-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}

/* Value type picker */
.setm-vtype-grid {
  display: grid; grid-template-columns: repeat(6, 1fr);
  gap: 4px;
}
.setm-vtype-btn {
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
.setm-vtype-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.setm-vtype-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
}
.setm-vtype-icon {
  font-family: ui-monospace, monospace;
  font-size: 12px; font-weight: 700;
}
.setm-vtype-label {
  font-size: 10px; white-space: nowrap;
  overflow: hidden; text-overflow: ellipsis;
  max-width: 100%;
}

/* Preset chips */
.setm-preset-bar {
  display: flex; flex-wrap: wrap; gap: 5px;
  padding: 4px 0;
}
.setm-preset-btn {
  font: inherit; font-size: 11px;
  padding: 4px 10px; border-radius: 12px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated); color: var(--text-2);
  cursor: pointer;
  display: inline-flex; align-items: center; gap: 4px;
  transition: background .12s, border-color .12s, color .12s;
  font-family: ui-monospace, monospace;
}
.setm-preset-btn:hover {
  background: var(--accent-purple-d);
  color: #fff; border-color: #6d28d9;
}

/* Bool toggle */
.setm-bool-toggle {
  display: inline-flex;
  border: 1px solid var(--border-2);
  border-radius: 4px; overflow: hidden;
}
.setm-bool-btn {
  font: inherit; font-size: 11.5px;
  padding: 6px 14px;
  background: var(--bg-panel);
  color: var(--text-3);
  border: none; cursor: pointer;
  transition: background .12s, color .12s;
}
.setm-bool-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.setm-bool-btn.active {
  background: var(--accent-blue-d); color: #fff; font-weight: 600;
}

/* Multi assignments table */
.setm-multi-table {
  display: flex; flex-direction: column;
  border: 1px solid var(--border-1);
  border-radius: 6px; overflow: hidden;
  background: var(--bg-panel);
}
.setm-multi-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 90px minmax(0, 1.5fr) 80px auto;
  gap: 6px; padding: 6px 8px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-1);
  font-size: 10px; font-weight: 700;
  color: var(--text-3); text-transform: uppercase;
  letter-spacing: .04em; align-items: center;
}
.setm-multi-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 90px minmax(0, 1.5fr) 80px auto;
  gap: 6px; padding: 6px 8px;
  border-bottom: 1px solid var(--border-1);
  align-items: center;
}
.setm-multi-row:last-child { border-bottom: none; }
.setm-multi-row:hover { background: var(--bg-elevated); }
.setm-multi-row input[type=text],
.setm-multi-row input[type=number],
.setm-multi-row select {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 6px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.setm-multi-row input:focus,
.setm-multi-row select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.setm-multi-actions {
  display: flex; gap: 2px; justify-content: flex-end;
}

/* Source kind picker */
.setm-source-grid {
  display: grid; grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.setm-source-btn {
  font: inherit; font-size: 11px;
  padding: 8px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-3);
  cursor: pointer;
  text-align: left;
  transition: background .12s, border-color .12s, color .12s;
}
.setm-source-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.setm-source-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
}

/* Transform chain (reuse concept từ extract) */
.setm-transforms-list {
  display: flex; flex-direction: column; gap: 4px;
}
.setm-transform-row {
  display: grid;
  grid-template-columns: 22px 110px 1fr auto;
  gap: 6px; padding: 6px 8px;
  border-radius: 5px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  align-items: start;
}
.setm-transform-idx {
  display: inline-flex; align-items: center; justify-content: center;
  width: 20px; height: 20px; border-radius: 50%;
  background: var(--accent-blue-d); color: #fff;
  font-size: 10px; font-weight: 700;
}
.setm-transform-type {
  font: inherit; font-size: 11.5px;
  padding: 4px 6px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0;
}
.setm-transform-config {
  display: flex; flex-wrap: wrap; gap: 4px; align-items: center;
  min-width: 0;
}
.setm-transform-config:empty::before {
  content: "(không có cấu hình)";
  color: var(--text-4); font-size: 10.5px; font-style: italic;
}
.setm-transform-config-field {
  display: inline-flex; align-items: center; gap: 3px;
  font-size: 10.5px; color: var(--text-3);
}
.setm-transform-config-field input[type=text],
.setm-transform-config-field input[type=number] {
  font: inherit; font-size: 11px;
  padding: 3px 5px; border-radius: 3px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 88px;
}
.setm-transform-actions {
  display: flex; gap: 2px;
}

.setm-empty-box {
  padding: 16px; text-align: center;
  color: var(--text-4); font-size: 11.5px;
  font-style: italic;
  border: 1px dashed var(--border-2);
  border-radius: 5px;
}

.setm-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
}
.setm-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.setm-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.setm-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

/* Preview */
.setm-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.setm-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.setm-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.setm-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.setm-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.setm-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.setm-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.setm-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.setm-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }

.setm-preview-code {
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  font-size: 11px; white-space: pre-wrap;
  word-break: break-word;
  max-height: 200px; overflow-y: auto;
  color: var(--accent-blue);
}

@media (max-width: 1000px) {
  .setm-mode-grid { grid-template-columns: repeat(2, 1fr); }
  .setm-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .setm-vtype-grid { grid-template-columns: repeat(3, 1fr); }
  .setm-grid-2 { grid-template-columns: 1fr; }
  .setm-source-grid { grid-template-columns: repeat(2, 1fr); }
  .setm-multi-head, .setm-multi-row {
    grid-template-columns: 1fr auto;
    grid-template-areas:
      "var act"
      "type type"
      "val val"
      "scope scope";
    gap: 4px;
  }
  .setm-multi-head { display: none; }
  .setm-multi-row input[data-setm-bind="var"] { grid-area: var; }
  .setm-multi-row select[data-setm-bind="valueType"] { grid-area: type; }
  .setm-multi-row input[data-setm-bind="value"] { grid-area: val; }
  .setm-multi-row select[data-setm-bind="scope"] { grid-area: scope; }
  .setm-multi-actions { grid-area: act; }
}
`;

injectCss("paw-panel-set", SET_CSS);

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
  return SET_MODES.some(x => x.value === m) ? m : "value";
}

function getVar(b) {
  return String(b.params?.var || "");
}

function getScope(b) {
  return b.params?.scope === "global" ? "global" : "local";
}

function getValueType(b) {
  const t = b.params?.valueType;
  return SET_VALUE_TYPES.some(x => x.value === t) ? t : "string";
}

function getTransforms(b) {
  if (!b.params) b.params = {};
  if (!Array.isArray(b.params.transforms)) b.params.transforms = [];
  return b.params.transforms;
}

function getAssignments(b) {
  if (!b.params) b.params = {};
  if (!Array.isArray(b.params.assignments)) b.params.assignments = [];
  return b.params.assignments;
}

function getSource(b) {
  if (!b.params) b.params = {};
  if (!b.params.source || typeof b.params.source !== "object") {
    b.params.source = { kind: "json_path", expr: "", index: 0 };
  }
  return b.params.source;
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderSetPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(b, mode)}
    ${mode === "value"      ? renderValueMode(b)      : ""}
    ${mode === "multi"      ? renderMultiMode(b)      : ""}
    ${mode === "from"       ? renderFromMode(b)       : ""}
    ${mode === "expression" ? renderExpressionMode(b) : ""}
    ${mode !== "multi" ? renderTransformsSection(b) : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = SET_MODES.map(m => `
    <button type="button"
            class="setm-mode-btn${m.value === currentMode ? " active" : ""}"
            data-setm-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="setm-mode-btn-icon">${m.icon}</span>
      <span class="setm-mode-btn-label">${esc(m.label)}</span>
      <span class="setm-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="setm-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(b, mode) {
  const modeInfo = SET_MODES.find(m => m.value === mode) || SET_MODES[0];
  const scope = getScope(b);
  return `<div class="setm-actions-bar">
    ${tip(TIP.mode)}
    <span class="setm-count">${modeInfo.icon} ${esc(modeInfo.label)} · scope: ${scope}</span>
  </div>`;
}

// ============================================================
// RENDER — MODE VALUE
// ============================================================
function renderValueMode(b) {
  const varName = getVar(b);
  const scope = getScope(b);
  const vtype = getValueType(b);
  const value = b.params.value;

  return `
    <div class="setm-section">
      <div class="setm-section-title">📝 Biến đích</div>
      <div class="setm-grid-2">
        <div class="setm-field">
          <div class="pf-label-row">
            <label>Tên biến <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.var)}
          </div>
          <input type="text" data-setm-field="var"
                 value="${esc(varName)}" placeholder="VD: username"
                 spellcheck="false">
        </div>
        <div class="setm-field">
          <div class="pf-label-row"><label>Phạm vi</label>${tip(TIP.scope)}</div>
          <select data-setm-field="scope">
            <option value="local"  ${scope === "local"  ? "selected" : ""}>Local (trong block)</option>
            <option value="global" ${scope === "global" ? "selected" : ""}>Global (toàn scenario)</option>
          </select>
        </div>
      </div>
    </div>

    <div class="setm-section">
      <div class="setm-section-title">
        🎯 Kiểu giá trị
        ${tip(TIP.valueType)}
      </div>
      <div class="setm-vtype-grid">
        ${SET_VALUE_TYPES.map(t => `
          <button type="button"
                  class="setm-vtype-btn${t.value === vtype ? " active" : ""}"
                  data-setm-vtype="${esc(t.value)}"
                  title="${esc(t.label)}">
            <span class="setm-vtype-icon">${esc(t.icon)}</span>
            <span class="setm-vtype-label">${esc(t.label)}</span>
          </button>
        `).join("")}
      </div>
    </div>

    <div class="setm-section">
      <div class="setm-section-title">
        💾 Giá trị
        ${tip(TIP.value)}
      </div>
      ${renderValueInput(vtype, value)}
      <div>
        <div style="font-size:10.5px;color:var(--text-4);margin-bottom:4px;text-transform:uppercase;letter-spacing:.04em">Preset nhanh</div>
        <div class="setm-preset-bar">
          ${SET_PRESETS.map(p => `
            <button type="button" class="setm-preset-btn" data-setm-preset="${esc(p.key)}"
                    title="Chèn: ${esc(p.label)}">
              <span>${p.icon}</span><span>${esc(p.label)}</span>
            </button>
          `).join("")}
        </div>
      </div>
    </div>
  `;
}

function renderValueInput(vtype, value) {
  const valStr = value == null ? "" : String(value);

  if (vtype === "boolean") {
    const isTrue = value === true;
    return `<div class="setm-field">
      <div class="setm-bool-toggle">
        <button type="button" class="setm-bool-btn${isTrue ? " active" : ""}" data-setm-bool="true">TRUE</button>
        <button type="button" class="setm-bool-btn${!isTrue ? " active" : ""}" data-setm-bool="false">FALSE</button>
      </div>
    </div>`;
  }

  if (vtype === "null") {
    return `<div class="setm-field">
      <div style="padding:8px 10px;background:var(--bg-panel);border-radius:4px;border:1px dashed var(--border-2);color:var(--text-4);font-family:ui-monospace,monospace;font-size:12px;font-style:italic">
        null — không cần nhập giá trị
      </div>
    </div>`;
  }

  if (vtype === "json") {
    return `<div class="setm-field">
      <textarea data-setm-field="value" rows="5" spellcheck="false"
                placeholder='{"name": "Admin", "age": 30}' style="font-family:ui-monospace,monospace">${esc(valStr)}</textarea>
      <div class="setm-hint">JSON hợp lệ — sẽ parse khi chạy</div>
    </div>`;
  }

  if (vtype === "expression") {
    return `<div class="setm-field">
      <textarea data-setm-field="value" rows="4" spellcheck="false"
                placeholder='{{ now() }} hoặc {{ user.age > 18 ? "VIP" : "Guest" }}' style="font-family:ui-monospace,monospace">${esc(valStr)}</textarea>
      <div class="setm-hint">Biểu thức {{ }} — hỗ trợ mọi cú pháp của evaluator</div>
    </div>`;
  }

  if (vtype === "number") {
    return `<div class="setm-field">
      <input type="number" data-setm-field="value"
             value="${esc(valStr)}" placeholder="VD: 100 hoặc {{ count + 1 }}">
    </div>`;
  }

  // string default
  return `<div class="setm-field">
    <input type="text" data-setm-field="value"
           value="${esc(valStr)}" placeholder="VD: Hello, {{ username }}, Giá trị bất kỳ"
           spellcheck="false">
  </div>`;
}

// ============================================================
// RENDER — MODE MULTI
// ============================================================
function renderMultiMode(b) {
  const assignments = getAssignments(b);

  return `
    <div class="setm-section">
      <div class="setm-section-title">
        📋 Danh sách gán
        ${tip(TIP.assignments)}
        <span class="setm-title-tail">${assignments.length} biến</span>
      </div>

      ${assignments.length === 0
        ? `<div class="setm-empty-box">Chưa có biến nào. Bấm "+ Thêm biến".</div>`
        : `<div class="setm-multi-table">
            <div class="setm-multi-head">
              <span>Tên biến</span>
              <span>Kiểu</span>
              <span>Giá trị</span>
              <span>Scope</span>
              <span></span>
            </div>
            ${assignments.map((a, i) => renderMultiRow(a, i)).join("")}
          </div>`
      }
      <button type="button" class="add-binding-btn" data-setm-add-bind>+ Thêm biến</button>
    </div>
  `;
}

function renderMultiRow(a, idx) {
  const vtype = a.valueType || "string";
  const scope = a.scope === "global" ? "global" : "local";
  const typeOpts = SET_VALUE_TYPES.map(t =>
    `<option value="${esc(t.value)}" ${t.value === vtype ? "selected" : ""}>${esc(t.label)}</option>`
  ).join("");

  const valStr = a.value == null ? "" : String(a.value);

  return `<div class="setm-multi-row" data-setm-bind-idx="${idx}">
    <input type="text" data-setm-bind="var" data-setm-bind-idx="${idx}"
           value="${esc(a.var || "")}" placeholder="varName" spellcheck="false">
    <select data-setm-bind="valueType" data-setm-bind-idx="${idx}">${typeOpts}</select>
    <input type="text" data-setm-bind="value" data-setm-bind-idx="${idx}"
           value="${esc(valStr)}" placeholder="value hoặc {{ expr }}" spellcheck="false">
    <select data-setm-bind="scope" data-setm-bind-idx="${idx}">
      <option value="local"  ${scope === "local"  ? "selected" : ""}>Local</option>
      <option value="global" ${scope === "global" ? "selected" : ""}>Global</option>
    </select>
    <div class="setm-multi-actions">
      <button type="button" class="setm-icon-btn" data-setm-bind-up data-setm-bind-idx="${idx}"
              title="Lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="setm-icon-btn" data-setm-bind-down data-setm-bind-idx="${idx}"
              title="Xuống">▼</button>
      <button type="button" class="setm-icon-btn danger" data-setm-bind-del data-setm-bind-idx="${idx}"
              title="Xóa">🗑</button>
    </div>
  </div>`;
}

// ============================================================
// RENDER — MODE FROM
// ============================================================
function renderFromMode(b) {
  const varName = getVar(b);
  const scope = getScope(b);
  const src = getSource(b);

  return `
    <div class="setm-section">
      <div class="setm-section-title">📝 Biến đích</div>
      <div class="setm-grid-2">
        <div class="setm-field">
          <div class="pf-label-row">
            <label>Tên biến <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.var)}
          </div>
          <input type="text" data-setm-field="var" value="${esc(varName)}" placeholder="VD: firstItem" spellcheck="false">
        </div>
        <div class="setm-field">
          <div class="pf-label-row"><label>Phạm vi</label>${tip(TIP.scope)}</div>
          <select data-setm-field="scope">
            <option value="local"  ${scope === "local"  ? "selected" : ""}>Local</option>
            <option value="global" ${scope === "global" ? "selected" : ""}>Global</option>
          </select>
        </div>
      </div>
    </div>

    <div class="setm-section">
      <div class="setm-section-title">
        📤 Nguồn dữ liệu
        ${tip(TIP.source)}
      </div>
      <div class="setm-source-grid">
        ${SET_SOURCE_KINDS.map(k => `
          <button type="button"
                  class="setm-source-btn${k.value === src.kind ? " active" : ""}"
                  data-setm-src="${esc(k.value)}"
                  title="${esc(k.desc)}">
            ${esc(k.label)}
          </button>
        `).join("")}
      </div>
    </div>

    <div class="setm-section">
      <div class="setm-section-title">⚙️ Cấu hình nguồn</div>
      <div class="setm-field">
        <div class="pf-label-row"><label>Biến / biểu thức nguồn</label>${tip(TIP.sourceExpr)}</div>
        <input type="text" data-setm-src-field="expr"
               value="${esc(src.expr || "")}"
               placeholder="${esc(sourceExprPlaceholder(src.kind))}"
               spellcheck="false">
      </div>
      ${src.kind === "array_index" ? `
        <div class="setm-field">
          <div class="pf-label-row"><label>Index</label>${tip(TIP.sourceIndex)}</div>
          <input type="number" data-setm-src-field="index"
                 value="${Number(src.index) || 0}" min="0" step="1" placeholder="0">
        </div>` : ""}
    </div>
  `;
}

function sourceExprPlaceholder(kind) {
  switch (kind) {
    case "workbook":      return "VD: tbl  (hoặc range(tbl, 'Sheet1!A1:C10'))";
    case "json_path":     return "VD: user.profile.email";
    case "array_index":   return "VD: items";
    case "array_length":  return "VD: items";
    case "object_keys":   return "VD: user";
    case "object_values": return "VD: user";
    default: return "";
  }
}

// ============================================================
// RENDER — MODE EXPRESSION
// ============================================================
function renderExpressionMode(b) {
  const varName = getVar(b);
  const scope = getScope(b);
  const expr = b.params.expr || "";

  return `
    <div class="setm-section">
      <div class="setm-section-title">📝 Biến đích</div>
      <div class="setm-grid-2">
        <div class="setm-field">
          <div class="pf-label-row">
            <label>Tên biến <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.var)}
          </div>
          <input type="text" data-setm-field="var" value="${esc(varName)}" placeholder="VD: total" spellcheck="false">
        </div>
        <div class="setm-field">
          <div class="pf-label-row"><label>Phạm vi</label>${tip(TIP.scope)}</div>
          <select data-setm-field="scope">
            <option value="local"  ${scope === "local"  ? "selected" : ""}>Local</option>
            <option value="global" ${scope === "global" ? "selected" : ""}>Global</option>
          </select>
        </div>
      </div>
    </div>

    <div class="setm-section">
      <div class="setm-section-title">
        🧮 Biểu thức
        ${tip(TIP.expr)}
      </div>
      <div class="setm-field">
        <textarea data-setm-field="expr" rows="6" spellcheck="false"
                  placeholder='{{ items.reduce((a, b) => a + b.price, 0) }}'
                  style="font-family:ui-monospace,monospace">${esc(expr)}</textarea>
        <div class="setm-hint">Hỗ trợ mọi cú pháp của evaluator: ternary, filter, map, reduce, function call...</div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — TRANSFORMS SECTION
// ============================================================
function renderTransformsSection(b) {
  const transforms = getTransforms(b);
  const rows = transforms.length === 0
    ? `<div class="setm-empty-box">Chưa có transform nào — giá trị sẽ gán nguyên gốc</div>`
    : transforms.map((t, i) => renderTransformRow(t, i)).join("");

  return `<div class="setm-section">
    <div class="setm-section-title">
      🔗 Transform chain
      ${tip(TIP.transforms)}
      <span class="setm-title-tail">${transforms.length} transform${transforms.length !== 1 ? "s" : ""}</span>
    </div>
    <div class="setm-transforms-list">${rows}</div>
    <button type="button" class="add-binding-btn" data-setm-add-transform>+ Thêm transform</button>
  </div>`;
}

function renderTransformRow(t, idx) {
  const type = t.type || "trim";
  const typeDef = EXTRACT_TRANSFORM_TYPES.find(x => x.value === type);
  const configFields = typeDef?.config || [];

  const typeOpts = EXTRACT_TRANSFORM_TYPES.map(x =>
    `<option value="${esc(x.value)}" ${x.value === type ? "selected" : ""}>${esc(x.label)}</option>`
  ).join("");

  const configHtml = configFields.map(f => renderTransformConfigField(f, t, idx)).join("");

  return `<div class="setm-transform-row">
    <span class="setm-transform-idx">${idx + 1}</span>
    <select class="setm-transform-type" data-setm-tf-type data-setm-tf-idx="${idx}">
      ${typeOpts}
    </select>
    <div class="setm-transform-config">${configHtml}</div>
    <div class="setm-transform-actions">
      <button type="button" class="setm-icon-btn" data-setm-tf-up data-setm-tf-idx="${idx}" title="Lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="setm-icon-btn" data-setm-tf-down data-setm-tf-idx="${idx}" title="Xuống">▼</button>
      <button type="button" class="setm-icon-btn danger" data-setm-tf-del data-setm-tf-idx="${idx}" title="Xóa">🗑</button>
    </div>
  </div>`;
}

function renderTransformConfigField(f, t, idx) {
  const val = t[f.key];
  const label = `<span>${esc(f.label || f.key)}</span>`;
  const attrs = `data-setm-tf-field="${esc(f.key)}" data-setm-tf-idx="${idx}"`;

  if (f.type === "checkbox") {
    const checked = val === true || (val === undefined && f.default === true);
    return `<label class="setm-transform-config-field">
      <input type="checkbox" ${attrs} ${checked ? "checked" : ""}>
      ${label}
    </label>`;
  }
  if (f.type === "number") {
    const v = val != null ? val : (f.default != null ? f.default : "");
    return `<label class="setm-transform-config-field">
      ${label}
      <input type="number" ${attrs} value="${esc(v)}" placeholder="${esc(f.placeholder || "")}">
    </label>`;
  }
  if (f.type === "select") {
    const opts = (f.options || []).map(o => {
      const sel = String(val ?? f.default ?? "") === String(o) ? "selected" : "";
      return `<option value="${esc(o)}" ${sel}>${esc(o)}</option>`;
    }).join("");
    return `<label class="setm-transform-config-field">
      ${label}
      <select ${attrs} style="font:inherit;font-size:11px;padding:3px 5px;border-radius:3px;border:1px solid var(--border-2);background:var(--bg-input);color:var(--text-1)">${opts}</select>
    </label>`;
  }
  const v = val != null ? val : "";
  return `<label class="setm-transform-config-field">
    ${label}
    <input type="text" ${attrs} value="${esc(v)}" placeholder="${esc(f.placeholder || "")}">
  </label>`;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = SET_MODES.find(m => m.value === mode) || SET_MODES[0];
  const chips = [];
  chips.push(`<span class="setm-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  if (mode !== "multi") {
    const v = getVar(b);
    if (v) chips.push(`<span class="setm-chip green">${esc(v)}</span>`);
    const sc = getScope(b);
    chips.push(`<span class="setm-chip ${sc === "global" ? "purple" : "gray"}">${sc}</span>`);
    const t = getValueType(b);
    if (mode === "value") chips.push(`<span class="setm-chip gray">${esc(t)}</span>`);
  } else {
    const n = getAssignments(b).length;
    chips.push(`<span class="setm-chip green">${n} biến</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="setm-section">
    <div class="setm-section-title">👁 Preview</div>
    <div class="setm-preview">
      <div class="setm-preview-label">Tóm tắt</div>
      <div class="setm-preview-summary">${chips.join("")}</div>
      <div class="setm-preview-label">JSON sẽ lưu</div>
      <div class="setm-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "set", mode };

  if (mode === "value") {
    obj.var = p.var || "";
    if (p.scope === "global") obj.scope = "global";
    obj.valueType = p.valueType || "string";
    obj.value = p.value;
    if (Array.isArray(p.transforms) && p.transforms.length) obj.transforms = p.transforms;
  }

  if (mode === "multi") {
    obj.assignments = Array.isArray(p.assignments) ? p.assignments : [];
  }

  if (mode === "from") {
    obj.var = p.var || "";
    if (p.scope === "global") obj.scope = "global";
    obj.source = p.source || { kind: "json_path", expr: "", index: 0 };
  }

  if (mode === "expression") {
    obj.var = p.var || "";
    if (p.scope === "global") obj.scope = "global";
    obj.expr = p.expr || "";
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
      input = `<input type="checkbox" data-setm-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-setm-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-setm-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="setm-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="setm-section">
    <div class="setm-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindSetPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);
  bindCommonFields(root, b, ctx);
  bindValueTypePicker(root, b, ctx);
  bindValueInput(root, b, ctx);
  bindBoolToggle(root, b, ctx);
  bindPresets(root, b, ctx);
  bindMultiAssignments(root, b, ctx);
  bindSource(root, b, ctx);
  bindTransforms(root, b, ctx);
  bindAdvanced(root, b, ctx);
}

// ---- Mode selector ----
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-setm-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.setmMode;
      if (getMode(b) === newMode) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      b.params.mode = newMode;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Common fields (var/scope) ----
function bindCommonFields(root, b, ctx) {
  root.querySelectorAll("[data-setm-field]").forEach(el => {
    const field = el.dataset.setmField;
    const commit = () => {
      let v = el.value;
      // Handle scope-specific normalization done by caller
      if (b.params[field] === v) return;
      b.params[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    if (el.tagName === "SELECT") el.addEventListener("change", commit);
    else if (el.tagName === "TEXTAREA") {
      el.addEventListener("input", () => { b.params[field] = el.value; });
      el.addEventListener("blur", () => {
        b.params[field] = el.value;
        if (typeof ctx.renderTable === "function") ctx.renderTable();
        refreshPreview(root, b, ctx);
      });
    }
    else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });
}

// ---- Value type picker ----
function bindValueTypePicker(root, b, ctx) {
  root.querySelectorAll("[data-setm-vtype]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newT = btn.dataset.setmVtype;
      if (getValueType(b) === newT) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      b.params.valueType = newT;
      // Coerce current value sang type mới
      const cur = b.params.value;
      if (newT === "boolean" && typeof cur !== "boolean") b.params.value = false;
      if (newT === "null") b.params.value = null;
      if (newT === "number" && typeof cur !== "number") b.params.value = 0;
      if (newT === "string" && typeof cur !== "string") b.params.value = String(cur ?? "");
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Value input ----
function bindValueInput(root, b, ctx) {
  const el = root.querySelector("[data-setm-field='value']");
  if (!el) return;
  const vtype = getValueType(b);

  const commit = () => {
    let v = el.value;
    if (vtype === "number") {
      v = el.value === "" ? 0 : Number(el.value);
      if (!Number.isFinite(v)) v = 0;
    } else if (vtype === "json") {
      // giữ raw string, VM sẽ parse
    }
    if (b.params.value === v) return;
    b.params.value = v;
    if (typeof ctx.renderTable === "function") ctx.renderTable();
    refreshPreview(root, b, ctx);
  };

  if (el.tagName === "TEXTAREA") {
    el.addEventListener("input", () => { b.params.value = el.value; });
    el.addEventListener("blur", () => {
      b.params.value = el.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  } else {
    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  }
}

// ---- Bool toggle ----
function bindBoolToggle(root, b, ctx) {
  root.querySelectorAll("[data-setm-bool]").forEach(btn => {
    btn.addEventListener("click", () => {
      const v = btn.dataset.setmBool === "true";
      if (b.params.value === v) return;
      b.params.value = v;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Presets ----
function bindPresets(root, b, ctx) {
  root.querySelectorAll("[data-setm-preset]").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.setmPreset;
      const p = SET_PRESETS.find(x => x.key === key);
      if (!p) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      b.params.valueType = p.valueType;
      b.params.value = p.value;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Multi assignments ----
function bindMultiAssignments(root, b, ctx) {
  const addBtn = root.querySelector("[data-setm-add-bind]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const list = getAssignments(b);
      list.push({
        id: "sb-" + Math.random().toString(36).slice(2, 8),
        var: "", valueType: "string", value: "", scope: "local", transforms: []
      });
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  root.querySelectorAll("[data-setm-bind][data-setm-bind-idx]").forEach(el => {
    const field = el.dataset.setmBind;
    const idx = parseInt(el.dataset.setmBindIdx, 10);
    const list = getAssignments(b);
    if (!list[idx]) return;

    const commit = () => {
      let v = el.value;
      if (typeof list[idx][field] === v) return;
      list[idx][field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };

    if (el.tagName === "SELECT") el.addEventListener("change", commit);
    else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });

  root.querySelectorAll("[data-setm-bind-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.setmBindIdx, 10);
      const list = getAssignments(b);
      if (idx <= 0) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  root.querySelectorAll("[data-setm-bind-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.setmBindIdx, 10);
      const list = getAssignments(b);
      if (idx >= list.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [list[idx], list[idx + 1]] = [list[idx + 1], list[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  root.querySelectorAll("[data-setm-bind-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.setmBindIdx, 10);
      const list = getAssignments(b);
      if (!list[idx]) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      list.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Source (mode=from) ----
function bindSource(root, b, ctx) {
  root.querySelectorAll("[data-setm-src]").forEach(btn => {
    btn.addEventListener("click", () => {
      const kind = btn.dataset.setmSrc;
      const src = getSource(b);
      if (src.kind === kind) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      src.kind = kind;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  root.querySelectorAll("[data-setm-src-field]").forEach(el => {
    const field = el.dataset.setmSrcField;
    const commit = () => {
      const src = getSource(b);
      let v = el.value;
      if (el.type === "number") {
        v = el.value === "" ? 0 : Number(el.value);
        if (!Number.isFinite(v) || v < 0) v = 0;
      }
      if (src[field] === v) return;
      src[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    if (el.type === "number") {
      el.addEventListener("change", commit);
      el.addEventListener("blur", commit);
    } else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });
}

// ---- Transforms ----
function bindTransforms(root, b, ctx) {
  const addBtn = root.querySelector("[data-setm-add-transform]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const tf = getTransforms(b);
      tf.push({ type: "trim" });
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  root.querySelectorAll("[data-setm-tf-type]").forEach(sel => {
    sel.addEventListener("change", () => {
      const idx = parseInt(sel.dataset.setmTfIdx, 10);
      const tf = getTransforms(b);
      if (!tf[idx]) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const newType = sel.value;
      const typeDef = EXTRACT_TRANSFORM_TYPES.find(x => x.value === newType);
      const newT = { type: newType };
      if (typeDef?.config) {
        for (const f of typeDef.config) {
          if (f.default !== undefined) newT[f.key] = f.default;
        }
      }
      tf[idx] = newT;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  root.querySelectorAll("[data-setm-tf-field]").forEach(input => {
    const idx = parseInt(input.dataset.setmTfIdx, 10);
    const field = input.dataset.setmTfField;
    const type = input.type || "text";
    const commit = () => {
      const tf = getTransforms(b);
      if (!tf[idx]) return;
      let v;
      if (type === "checkbox") v = input.checked;
      else if (type === "number") v = input.value === "" ? 0 : Number(input.value);
      else v = input.value;
      if (tf[idx][field] === v) return;
      tf[idx][field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    if (type === "checkbox") input.addEventListener("change", commit);
    else {
      input.addEventListener("blur", commit);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); input.blur(); }
      });
    }
  });

  root.querySelectorAll("[data-setm-tf-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.setmTfIdx, 10);
      if (idx <= 0) return;
      const tf = getTransforms(b);
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [tf[idx - 1], tf[idx]] = [tf[idx], tf[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  root.querySelectorAll("[data-setm-tf-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.setmTfIdx, 10);
      const tf = getTransforms(b);
      if (idx >= tf.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [tf[idx], tf[idx + 1]] = [tf[idx + 1], tf[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  root.querySelectorAll("[data-setm-tf-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.setmTfIdx, 10);
      const tf = getTransforms(b);
      if (!tf[idx]) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      tf.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Advanced ----
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-setm-adv]").forEach(el => {
    const key = el.dataset.setmAdv;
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

// ---- Refresh preview ----
function refreshPreview(root, b, ctx) {
  const previewCode = root.querySelector(".setm-preview-code");
  if (previewCode) {
    previewCode.textContent = buildPreviewJSON(b, getMode(b));
  }
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("set", {
  render: (b, ctx) => renderSetPanel(b, ctx),
  bind:   (b, ctx) => bindSetPanel(b, ctx)
});