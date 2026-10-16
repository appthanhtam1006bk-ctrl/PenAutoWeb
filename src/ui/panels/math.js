// ============================================================
// PenAutoWeb — Panel: math (master)
// ⭐ v3.14: 4 mode — basic / function / compare / expression
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  MATH_MODES,
  MATH_BASIC_OPS,
  MATH_FUNCTIONS,
  MATH_COMPARE_OPS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ tính toán:\n\n• Cơ bản    — Cộng trừ nhân chia, bitwise\n• Hàm       — round, sqrt, pow, sin, min, max...\n• So sánh   — Trả về bool (>, <, ==, ...)\n• Biểu thức — Biểu thức {{ }} tự do",
  var: "Tên biến chứa kết quả.\nNếu Output=same → ghi đè biến cũ.\nNếu Output=new → tạo biến mới (không đè).",
  op: "Toán tử số học hoặc bitwise.\nVD: + − × ÷ % ** & | ^ << >>",
  value: "Toán hạng bên phải.\nHỗ trợ biểu thức {{ }}.\nVD: 5, {{ count }}, {{ items.length }}",
  output: "Biến đích:\n• same — Ghi đè biến var\n• new  — Tạo biến mới (không đè)",
  fn: "Hàm cần áp dụng.\nChọn từ 6 nhóm: Làm tròn, Lũy thừa/Log, Lượng giác, Tập hợp, Ngẫu nhiên",
  args: "Tham số của hàm.\nSố lượng thay đổi theo hàm đã chọn.\nVD: round(3.14159, 2) → 2 args",
  compareOp: "Toán tử so sánh:\n== != < > <= >=",
  compareLeft: "Giá trị bên trái.\nVD: {{ user.age }}",
  compareRight: "Giá trị bên phải.\nVD: 18",
  expr: "Biểu thức tính toán tự do.\nVD: {{ Math.max(a, b) * 0.7 + c * 0.3 }}"
};

// ============================================================
// CSS
// ============================================================
const MATH_CSS = /* css */ `
.mathm-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.mathm-count {
  margin-left: auto; font-family: ui-monospace, monospace;
  font-size: 11px; color: var(--text-4);
}

.mathm-mode-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.mathm-mode-btn {
  font: inherit; padding: 10px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.mathm-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.mathm-mode-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.mathm-mode-btn-icon { font-size: 18px; line-height: 1; }
.mathm-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.mathm-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.mathm-mode-btn.active .mathm-mode-btn-desc { color: #93c5fd; }

.mathm-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.mathm-section:last-child { margin-bottom: 0; }
.mathm-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3); padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.mathm-section-title .mathm-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.mathm-field {
  display: flex; flex-direction: column; gap: 4px;
}
.mathm-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.mathm-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.mathm-field .mathm-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.mathm-field input[type=text],
.mathm-field input[type=number],
.mathm-field select,
.mathm-field textarea {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.mathm-field textarea {
  font-family: ui-monospace, monospace;
  resize: vertical; min-height: 60px; line-height: 1.5;
}
.mathm-field input:focus,
.mathm-field select:focus,
.mathm-field textarea:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.mathm-field input::placeholder,
.mathm-field textarea::placeholder {
  color: var(--text-4); font-style: italic;
}

.mathm-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}
.mathm-grid-3 {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;
}

/* Op picker */
.mathm-op-grid {
  display: grid; grid-template-columns: repeat(6, 1fr);
  gap: 4px;
}
.mathm-op-btn {
  font: inherit; font-family: ui-monospace, monospace;
  font-size: 12px; font-weight: 700;
  padding: 6px 4px; border-radius: 4px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-3);
  cursor: pointer;
  transition: background .12s, border-color .12s, color .12s;
  min-width: 0; text-align: center;
}
.mathm-op-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.mathm-op-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 700;
}

/* Output picker (basic) */
.mathm-output-toggle {
  display: inline-flex;
  border: 1px solid var(--border-2);
  border-radius: 4px; overflow: hidden;
}
.mathm-output-btn {
  font: inherit; font-size: 11.5px;
  padding: 6px 14px;
  background: var(--bg-panel);
  color: var(--text-3);
  border: none; cursor: pointer;
  transition: background .12s, color .12s;
}
.mathm-output-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.mathm-output-btn.active {
  background: var(--accent-blue-d); color: #fff; font-weight: 600;
}

/* Function picker */
.mathm-fn-groups {
  display: flex; flex-direction: column; gap: 8px;
}
.mathm-fn-group {
  display: flex; flex-direction: column; gap: 4px;
}
.mathm-fn-group-label {
  font-size: 10px; font-weight: 700;
  color: var(--text-4); text-transform: uppercase;
  letter-spacing: .04em;
}
.mathm-fn-items {
  display: flex; flex-wrap: wrap; gap: 4px;
}
.mathm-fn-btn {
  font: inherit; font-family: ui-monospace, monospace;
  font-size: 11px; padding: 4px 10px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated); color: var(--text-2);
  cursor: pointer;
  transition: background .12s, border-color .12s, color .12s;
}
.mathm-fn-btn:hover { background: var(--bg-hover); color: var(--text-1); }
.mathm-fn-btn.active {
  background: var(--accent-blue-d); border-color: #1d4ed8;
  color: #fff; font-weight: 700;
}

/* Args list */
.mathm-args-list {
  display: flex; flex-direction: column; gap: 5px;
}
.mathm-arg-row {
  display: grid;
  grid-template-columns: 22px 1fr auto;
  gap: 6px; align-items: center;
  padding: 5px 8px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 5px;
}
.mathm-arg-idx {
  display: inline-flex; align-items: center; justify-content: center;
  width: 20px; height: 20px; border-radius: 50%;
  background: var(--bg-elevated); color: var(--text-3);
  font-size: 10px; font-weight: 700;
  font-family: ui-monospace, monospace;
}
.mathm-arg-row input[type=text] {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 7px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.mathm-arg-row input:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}

/* Compare */
.mathm-compare-grid {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 8px; align-items: center;
}
.mathm-compare-op-select {
  font: inherit; font-family: ui-monospace, monospace;
  font-size: 13px; font-weight: 700;
  padding: 8px 10px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--accent-blue);
  text-align: center; width: 80px;
  outline: none;
}

/* Preview */
.mathm-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.mathm-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.mathm-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.mathm-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.mathm-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.mathm-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.mathm-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.mathm-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.mathm-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }

.mathm-preview-code {
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  font-size: 11px; white-space: pre-wrap;
  word-break: break-word;
  max-height: 200px; overflow-y: auto;
  color: var(--accent-blue);
}

.mathm-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
}
.mathm-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.mathm-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.mathm-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

@media (max-width: 1000px) {
  .mathm-mode-grid { grid-template-columns: repeat(2, 1fr); }
  .mathm-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .mathm-grid-2, .mathm-grid-3 { grid-template-columns: 1fr; }
  .mathm-op-grid { grid-template-columns: repeat(4, 1fr); }
  .mathm-compare-grid { grid-template-columns: 1fr; }
  .mathm-compare-op-select { width: 100%; }
}
`;

injectCss("paw-panel-math", MATH_CSS);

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
  return MATH_MODES.some(x => x.value === m) ? m : "basic";
}

function getVar(b) { return String(b.params?.var || ""); }
function getOp(b) {
  const o = b.params?.op;
  return MATH_BASIC_OPS.some(x => x.value === o) ? o : "+";
}
function getOutput(b) { return b.params?.output === "new" ? "new" : "same"; }

function getFn(b) {
  const f = b.params?.fn;
  const all = MATH_FUNCTIONS.flatMap(g => g.items.map(i => i.value));
  return all.includes(f) ? f : "round";
}

function getFnDef(b) {
  const fn = getFn(b);
  for (const g of MATH_FUNCTIONS) {
    const item = g.items.find(i => i.value === fn);
    if (item) return item;
  }
  return null;
}

function getArgs(b) {
  if (!b.params) b.params = {};
  if (!Array.isArray(b.params.args)) b.params.args = [""];
  return b.params.args;
}

function getCompareOp(b) {
  const o = b.params?.op;
  return MATH_COMPARE_OPS.some(x => x.value === o) ? o : "==";
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderMathPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(b, mode)}
    ${mode === "basic"      ? renderBasicMode(b)      : ""}
    ${mode === "function"   ? renderFunctionMode(b)   : ""}
    ${mode === "compare"    ? renderCompareMode(b)    : ""}
    ${mode === "expression" ? renderExpressionMode(b) : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = MATH_MODES.map(m => `
    <button type="button"
            class="mathm-mode-btn${m.value === currentMode ? " active" : ""}"
            data-mathm-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="mathm-mode-btn-icon">${m.icon}</span>
      <span class="mathm-mode-btn-label">${esc(m.label)}</span>
      <span class="mathm-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="mathm-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(b, mode) {
  const modeInfo = MATH_MODES.find(m => m.value === mode) || MATH_MODES[0];
  return `<div class="mathm-actions-bar">
    ${tip(TIP.mode)}
    <span class="mathm-count">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — MODE BASIC
// ============================================================
function renderBasicMode(b) {
  const varName = getVar(b);
  const op = getOp(b);
  const value = b.params.value;
  const output = getOutput(b);

  const opBtns = MATH_BASIC_OPS.map(o => `
    <button type="button"
            class="mathm-op-btn${o.value === op ? " active" : ""}"
            data-mathm-op="${esc(o.value)}"
            title="${esc(o.label)}">${esc(o.value)}</button>
  `).join("");

  return `
    <div class="mathm-section">
      <div class="mathm-section-title">📝 Biến đích</div>
      <div class="mathm-grid-2">
        <div class="mathm-field">
          <div class="pf-label-row">
            <label>Tên biến <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.var)}
          </div>
          <input type="text" data-mathm-field="var"
                 value="${esc(varName)}" placeholder="VD: counter"
                 spellcheck="false">
        </div>
        <div class="mathm-field">
          <div class="pf-label-row"><label>Output</label>${tip(TIP.output)}</div>
          <div class="mathm-output-toggle">
            <button type="button" class="mathm-output-btn${output === "same" ? " active" : ""}" data-mathm-output="same">Ghi đè</button>
            <button type="button" class="mathm-output-btn${output === "new" ? " active" : ""}" data-mathm-output="new">Biến mới</button>
          </div>
        </div>
      </div>
    </div>

    <div class="mathm-section">
      <div class="mathm-section-title">
        ➕ Toán tử
        ${tip(TIP.op)}
      </div>
      <div class="mathm-op-grid">${opBtns}</div>
    </div>

    <div class="mathm-section">
      <div class="mathm-section-title">
        💾 Toán hạng
        ${tip(TIP.value)}
      </div>
      <div class="mathm-field">
        <input type="text" data-mathm-field="value"
               value="${esc(value == null ? "" : String(value))}"
               placeholder="VD: 5, {{ count }}, {{ items.length }}"
               spellcheck="false">
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE FUNCTION
// ============================================================
function renderFunctionMode(b) {
  const varName = getVar(b);
  const fn = getFn(b);
  const fnDef = getFnDef(b);
  const args = getArgs(b);
  const requiredArgs = fnDef?.params ?? 1;
  const isVariadic = requiredArgs === -1;

  const groups = MATH_FUNCTIONS.map(g => `
    <div class="mathm-fn-group">
      <div class="mathm-fn-group-label">${esc(g.group)}</div>
      <div class="mathm-fn-items">
        ${g.items.map(i => `
          <button type="button"
                  class="mathm-fn-btn${i.value === fn ? " active" : ""}"
                  data-mathm-fn="${esc(i.value)}"
                  title="${esc(i.desc || i.label)}">${esc(i.label)}</button>
        `).join("")}
      </div>
    </div>
  `).join("");

  // Args list
  let argsHtml = "";
  if (isVariadic) {
    argsHtml = `
      <div class="mathm-field">
        <div class="mathm-hint">Hàm ${esc(fn)} nhận nhiều tham số (variadic) — thêm bao nhiêu tùy ý</div>
      </div>
      <div class="mathm-args-list">
        ${args.map((a, i) => renderArgRow(a, i, args.length)).join("")}
      </div>
      <button type="button" class="add-binding-btn" data-mathm-add-arg>+ Thêm tham số</button>
    `;
  } else {
    const displayed = args.slice(0, Math.max(requiredArgs, 1));
    while (displayed.length < requiredArgs) displayed.push("");
    argsHtml = `<div class="mathm-args-list">
      ${displayed.map((a, i) => renderArgRow(a, i, displayed.length, requiredArgs)).join("")}
    </div>`;
  }

  return `
    <div class="mathm-section">
      <div class="mathm-section-title">📝 Biến đích</div>
      <div class="mathm-field">
        <div class="pf-label-row">
          <label>Tên biến <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.var)}
        </div>
        <input type="text" data-mathm-field="var"
               value="${esc(varName)}" placeholder="VD: roundedValue"
               spellcheck="false">
      </div>
    </div>

    <div class="mathm-section">
      <div class="mathm-section-title">
        🔢 Hàm
        ${tip(TIP.fn)}
        <span class="mathm-title-tail">${esc(fn)}${isVariadic ? "(...)" : "(" + requiredArgs + ")"}</span>
      </div>
      <div class="mathm-fn-groups">${groups}</div>
    </div>

    <div class="mathm-section">
      <div class="mathm-section-title">
        🎯 Tham số
        ${tip(TIP.args)}
      </div>
      ${argsHtml}
    </div>
  `;
}

function renderArgRow(arg, idx, total, required) {
  const isRequired = typeof required === "number" && idx < required;
  const label = isRequired ? `arg${idx + 1} *` : `arg${idx + 1}`;
  return `<div class="mathm-arg-row">
    <span class="mathm-arg-idx" title="${esc(label)}">${idx + 1}</span>
    <input type="text" data-mathm-arg data-mathm-arg-idx="${idx}"
           value="${esc(arg == null ? "" : String(arg))}"
           placeholder="${esc(argPlaceholder(idx))}"
           spellcheck="false">
    ${total > 1 && !isRequired
      ? `<button type="button" class="mathm-icon-btn danger" data-mathm-arg-del data-mathm-arg-idx="${idx}" title="Xóa">🗑</button>`
      : `<span style="width:20px"></span>`}
  </div>`;
}

function argPlaceholder(idx) {
  const hints = ["VD: {{ value }}", "VD: 2", "VD: 10"];
  return hints[idx] || "VD: arg";
}

// ============================================================
// RENDER — MODE COMPARE
// ============================================================
function renderCompareMode(b) {
  const varName = getVar(b);
  const op = getCompareOp(b);
  const left = b.params.left || "";
  const right = b.params.right == null ? "" : String(b.params.right);

  const opOpts = MATH_COMPARE_OPS.map(o =>
    `<option value="${esc(o.value)}" ${o.value === op ? "selected" : ""}>${esc(o.label)}</option>`
  ).join("");

  return `
    <div class="mathm-section">
      <div class="mathm-section-title">📝 Biến đích (bool)</div>
      <div class="mathm-field">
        <div class="pf-label-row">
          <label>Tên biến <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.var)}
        </div>
        <input type="text" data-mathm-field="var"
               value="${esc(varName)}" placeholder="VD: isAdult"
               spellcheck="false">
      </div>
    </div>

    <div class="mathm-section">
      <div class="mathm-section-title">
        ⚖️ So sánh
        ${tip("Toán tử so sánh — trả về true/false")}
      </div>
      <div class="mathm-compare-grid">
        <div class="mathm-field">
          <div class="pf-label-row"><label>Bên trái</label>${tip(TIP.compareLeft)}</div>
          <input type="text" data-mathm-field="left"
                 value="${esc(left)}"
                 placeholder="VD: {{ age }}"
                 spellcheck="false">
        </div>
        <select class="mathm-compare-op-select" data-mathm-compare-op>${opOpts}</select>
        <div class="mathm-field">
          <div class="pf-label-row"><label>Bên phải</label>${tip(TIP.compareRight)}</div>
          <input type="text" data-mathm-field="right"
                 value="${esc(right)}"
                 placeholder="VD: 18"
                 spellcheck="false">
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE EXPRESSION
// ============================================================
function renderExpressionMode(b) {
  const varName = getVar(b);
  const expr = b.params.expr || "";

  return `
    <div class="mathm-section">
      <div class="mathm-section-title">📝 Biến đích</div>
      <div class="mathm-field">
        <div class="pf-label-row">
          <label>Tên biến <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.var)}
        </div>
        <input type="text" data-mathm-field="var"
               value="${esc(varName)}" placeholder="VD: score"
               spellcheck="false">
      </div>
    </div>

    <div class="mathm-section">
      <div class="mathm-section-title">
        🧮 Biểu thức
        ${tip(TIP.expr)}
      </div>
      <div class="mathm-field">
        <textarea data-mathm-field="expr" rows="6" spellcheck="false"
                  placeholder='{{ Math.max(a, b) * 0.7 + c * 0.3 }}'
                  style="font-family:ui-monospace,monospace">${esc(expr)}</textarea>
        <div class="mathm-hint">Hỗ trợ toán tử + − × ÷ % ** & | ^ &lt;&lt; &gt;&gt; và function call.</div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = MATH_MODES.find(m => m.value === mode) || MATH_MODES[0];
  const chips = [];
  chips.push(`<span class="mathm-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  const v = getVar(b);
  if (v) chips.push(`<span class="mathm-chip green">${esc(v)}</span>`);

  if (mode === "basic") {
    chips.push(`<span class="mathm-chip purple">${esc(getOp(b))}</span>`);
    const out = getOutput(b);
    if (out === "new") chips.push(`<span class="mathm-chip amber">→ new</span>`);
  }

  if (mode === "function") {
    chips.push(`<span class="mathm-chip purple">${esc(getFn(b))}</span>`);
  }

  if (mode === "compare") {
    chips.push(`<span class="mathm-chip purple">${esc(getCompareOp(b))}</span>`);
    chips.push(`<span class="mathm-chip amber">bool</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="mathm-section">
    <div class="mathm-section-title">👁 Preview</div>
    <div class="mathm-preview">
      <div class="mathm-preview-label">Tóm tắt</div>
      <div class="mathm-preview-summary">${chips.join("")}</div>
      <div class="mathm-preview-label">JSON sẽ lưu</div>
      <div class="mathm-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "math", mode };

  if (mode === "basic") {
    obj.var = p.var || "";
    obj.op = p.op || "+";
    obj.value = p.value;
    if (p.output === "new") obj.output = "new";
  }

  if (mode === "function") {
    obj.var = p.var || "";
    obj.fn = p.fn || "round";
    obj.args = Array.isArray(p.args) ? p.args : [];
  }

  if (mode === "compare") {
    obj.var = p.var || "";
    obj.op = p.op || "==";
    obj.left = p.left || "";
    obj.right = p.right;
  }

  if (mode === "expression") {
    obj.var = p.var || "";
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
      input = `<input type="checkbox" data-mathm-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-mathm-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-mathm-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="mathm-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="mathm-section">
    <div class="mathm-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindMathPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);
  bindCommonFields(root, b, ctx);
  bindOpPicker(root, b, ctx);
  bindOutputPicker(root, b, ctx);
  bindFnPicker(root, b, ctx);
  bindArgs(root, b, ctx);
  bindCompare(root, b, ctx);
  bindAdvanced(root, b, ctx);
}

// ---- Mode selector ----
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-mathm-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.mathmMode;
      if (getMode(b) === newMode) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      b.params.mode = newMode;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Common fields ----
function bindCommonFields(root, b, ctx) {
  root.querySelectorAll("[data-mathm-field]").forEach(el => {
    const field = el.dataset.mathmField;

    const commit = () => {
      let v;
      if (el.type === "number") {
        v = el.value === "" ? 0 : Number(el.value);
        if (!Number.isFinite(v)) v = 0;
      } else {
        v = el.value;
      }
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
    } else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });
}

// ---- Op picker ----
function bindOpPicker(root, b, ctx) {
  root.querySelectorAll("[data-mathm-op]").forEach(btn => {
    btn.addEventListener("click", () => {
      const op = btn.dataset.mathmOp;
      if (getOp(b) === op) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      b.params.op = op;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Output picker ----
function bindOutputPicker(root, b, ctx) {
  root.querySelectorAll("[data-mathm-output]").forEach(btn => {
    btn.addEventListener("click", () => {
      const out = btn.dataset.mathmOutput;
      if (getOutput(b) === out) return;
      b.params.output = out;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Fn picker ----
function bindFnPicker(root, b, ctx) {
  root.querySelectorAll("[data-mathm-fn]").forEach(btn => {
    btn.addEventListener("click", () => {
      const fn = btn.dataset.mathmFn;
      if (getFn(b) === fn) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      b.params.fn = fn;
      // Reset args theo params count
      const fnDef = (() => {
        for (const g of MATH_FUNCTIONS) {
          const item = g.items.find(i => i.value === fn);
          if (item) return item;
        }
        return null;
      })();
      const need = fnDef?.params ?? 1;
      if (need === -1) b.params.args = ["", ""];
      else b.params.args = Array(Math.max(need, 1)).fill("");
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Args ----
function bindArgs(root, b, ctx) {
  // Add arg (variadic only)
  const addBtn = root.querySelector("[data-mathm-add-arg]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const args = getArgs(b);
      args.push("");
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // Edit args
  root.querySelectorAll("[data-mathm-arg]").forEach(el => {
    const idx = parseInt(el.dataset.mathmArgIdx, 10);
    const commit = () => {
      const args = getArgs(b);
      if (args[idx] === el.value) return;
      args[idx] = el.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });

  // Delete arg (variadic only)
  root.querySelectorAll("[data-mathm-arg-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.mathmArgIdx, 10);
      const args = getArgs(b);
      if (!args[idx]) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      args.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Compare op select ----
function bindCompare(root, b, ctx) {
  const sel = root.querySelector("[data-mathm-compare-op]");
  if (!sel) return;
  sel.addEventListener("change", () => {
    const op = sel.value;
    if (b.params.op === op) return;
    b.params.op = op;
    if (typeof ctx.renderTable === "function") ctx.renderTable();
    refreshPreview(root, b, ctx);
  });
}

// ---- Advanced ----
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-mathm-adv]").forEach(el => {
    const key = el.dataset.mathmAdv;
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
  const previewCode = root.querySelector(".mathm-preview-code");
  if (previewCode) {
    previewCode.textContent = buildPreviewJSON(b, getMode(b));
  }
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("math", {
  render: (b, ctx) => renderMathPanel(b, ctx),
  bind:   (b, ctx) => bindMathPanel(b, ctx)
});