// ============================================================
// PenAutoWeb — Panel: call (master)
// ⭐ v3.15.0: 4 mode — simple / output / chain / parallel
//             + NESTED structure: b.params.simple / .output / .chain / .parallel
//             + Mode chain: dynamic steps[] table (reorder + delete)
//             + Mode parallel: dynamic calls[] table
//             + Scenario autocomplete qua datalist (async load)
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";
import { MSG } from "../../shared/constants.js";

import {
  CALL_MODES,
  CALL_SIMPLE_DEFAULTS,
  CALL_OUTPUT_DEFAULTS,
  CALL_CHAIN_DEFAULTS,
  CALL_PARALLEL_DEFAULTS,
  CALL_CHAIN_STEP_DEFAULTS,
  CALL_PARALLEL_CALL_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ gọi scenario:\n\n" +
        "• Đơn giản   — Gọi 1 scenario, không lấy return\n" +
        "• Lưu output — Gọi + lưu return vào biến\n" +
        "• Chuỗi      — N call tuần tự, có thể truyền output\n" +
        "• Song song  — N call đồng thời (Promise.all)",

  // Simple / Output
  scenario: "ID của scenario cần gọi.\n\n" +
            "Scenario phải có trong registry (đã lưu).\n\n" +
            "VD: common.login\n" +
            "    sync.fetchData\n" +
            "    helper.sendEmail",

  inputs: "Inputs truyền vào scenario (object JSON).\n\n" +
          "Hỗ trợ {{ biến }} trong value.\n\n" +
          "VD:\n" +
          '  { "user": "{{ username }}" }\n' +
          '  { "count": 5, "force": true }\n\n' +
          "Để trống = {} (không truyền input).",

  output_as: "Tên biến lưu giá trị return của scenario.\n\n" +
             "Trong scenario con, dùng step `return` để trả về giá trị.\n\n" +
             "Sau khi call, dùng {{ <tên_biến> }} để truy cập.\n\n" +
             "VD: loginResult, data, token",

  // Chain
  chain_stopOnError: "Dừng chuỗi ngay khi 1 call lỗi.\n\n" +
                     "BẬT  → throw error ngay, các call sau không chạy\n" +
                     "TẮT  → log warn, save error vào `as` (nếu có), tiếp tục call tiếp",

  chain_row_scenario: "ID scenario cho call này.\nCó thể để trống để bỏ qua (skip).",
  chain_row_as: "Tên biến lưu return (optional).\nĐể trống → không lưu.",
  chain_row_inputs: "Inputs cho call này (JSON).\nĐể trống = {}.",

  // Parallel
  parallel_as: "Tên biến lưu MẢNG kết quả.\n\n" +
               "results[0] = return của call #0\n" +
               "results[1] = return của call #1\n" +
               "…",

  parallel_failFast: "Dừng ngay khi 1 call fail.\n\n" +
                     "BẬT  → Promise.all, throw error ngay nếu 1 call fail\n" +
                     "TẮT  → Promise.allSettled, trả về mảng có cả {error} object",

  parallel_row_scenario: "ID scenario cho call này.",
  parallel_row_inputs: "Inputs cho call này (JSON).\nĐể trống = {}.",

  // Actions
  add_row: "Thêm 1 call mới vào cuối danh sách.",
  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const CALL_CSS = /* css */ `
.cal-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.cal-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.cal-mode-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.cal-mode-btn {
  font: inherit; padding: 10px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.cal-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.cal-mode-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.cal-mode-btn-icon { font-size: 18px; line-height: 1; }
.cal-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.cal-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.cal-mode-btn.active .cal-mode-btn-desc { color: #93c5fd; }

.cal-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.cal-section:last-child { margin-bottom: 0; }
.cal-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3); padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.cal-section-title .cal-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.cal-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.cal-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.cal-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.cal-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.cal-field {
  display: flex; flex-direction: column; gap: 4px;
}
.cal-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.cal-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.cal-field .cal-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.cal-field input[type=text],
.cal-field textarea {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.cal-field textarea {
  font-family: ui-monospace, monospace;
  resize: vertical;
  min-height: 56px;
  line-height: 1.5;
}
.cal-field input:focus,
.cal-field textarea:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.cal-field input::placeholder,
.cal-field textarea::placeholder { color: var(--text-4); font-style: italic; }

.cal-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}

.cal-check-row {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 0; cursor: pointer;
  user-select: none; font-size: 12px; color: var(--text-2);
}
.cal-check-row input[type=checkbox] {
  width: 15px; height: 15px;
  accent-color: var(--accent-blue-d);
  cursor: pointer; flex-shrink: 0;
}

/* ---- Chain / Parallel table ---- */
.cal-table {
  display: flex; flex-direction: column;
  border: 1px solid var(--border-1);
  border-radius: 6px; overflow: hidden;
  background: var(--bg-panel);
}
.cal-head {
  display: grid;
  gap: 6px; padding: 6px 8px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-1);
  font-size: 10px; font-weight: 700;
  color: var(--text-3); text-transform: uppercase;
  letter-spacing: .04em; align-items: center;
}
.cal-head.chain {
  grid-template-columns: 26px minmax(130px, 1.3fr) minmax(90px, 0.7fr) minmax(140px, 1.4fr) auto;
}
.cal-head.parallel {
  grid-template-columns: 26px minmax(140px, 1.4fr) minmax(160px, 1.5fr) auto;
}
.cal-row {
  display: grid;
  gap: 6px; padding: 6px 8px;
  border-bottom: 1px solid var(--border-1);
  align-items: center;
  transition: background .08s;
}
.cal-row.chain {
  grid-template-columns: 26px minmax(130px, 1.3fr) minmax(90px, 0.7fr) minmax(140px, 1.4fr) auto;
}
.cal-row.parallel {
  grid-template-columns: 26px minmax(140px, 1.4fr) minmax(160px, 1.5fr) auto;
}
.cal-row:last-child { border-bottom: none; }
.cal-row:hover { background: var(--bg-elevated); }
.cal-row input[type=text] {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 7px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.cal-row input[type=text]:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.cal-row-no {
  text-align: center; color: var(--text-4);
  font-family: ui-monospace, monospace;
  font-size: 11px; font-weight: 600;
}
.cal-row-actions {
  display: flex; gap: 2px; justify-content: flex-end;
}

.cal-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
  transition: background .12s, color .12s;
}
.cal-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.cal-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.cal-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

.cal-empty-box {
  padding: 18px; text-align: center;
  color: var(--text-4); font-size: 11.5px;
  font-style: italic;
  border: 1px dashed var(--border-2);
  border-radius: 5px;
}

/* ---- Preview ---- */
.cal-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.cal-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.cal-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.cal-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.cal-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.cal-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.cal-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.cal-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.cal-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }

.cal-preview-code {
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
  .cal-mode-grid { grid-template-columns: repeat(2, 1fr); }
  .cal-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .cal-grid-2 { grid-template-columns: 1fr; }
  .cal-head, .cal-row {
    grid-template-columns: 26px 1fr auto;
    grid-template-areas:
      "no scen act"
      "no as   act"
      "no inp  act";
    gap: 4px;
  }
  .cal-head.chain, .cal-head.parallel { display: none; }
  .cal-row.chain > .cal-row-no,
  .cal-row.parallel > .cal-row-no { grid-area: no; align-self: start; margin-top: 4px; }
  .cal-row input[data-cal-chain="scenario"],
  .cal-row input[data-cal-par="scenario"] { grid-area: scen; }
  .cal-row input[data-cal-chain="as"] { grid-area: as; }
  .cal-row input[data-cal-chain="inputs"],
  .cal-row input[data-cal-par="inputs"] { grid-area: inp; }
  .cal-row-actions { grid-area: act; align-self: start; margin-top: 4px; }
}
`;

injectCss("paw-panel-call", CALL_CSS);

// ============================================================
// HELPERS
// ============================================================
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const tip = (text) => `<span class="pf-tip" data-tip="${esc(text)}">?</span>`;
const IDENTIFIER_RE = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/;

/**
 * Serialize inputs object → chuỗi JSON compact cho input field.
 */
function stringifyInputs(inputs) {
  if (!inputs || typeof inputs !== "object") return "{}";
  if (Array.isArray(inputs)) return "[]";
  const keys = Object.keys(inputs);
  if (keys.length === 0) return "{}";
  try { return JSON.stringify(inputs); }
  catch { return "{}"; }
}

/**
 * Parse chuỗi JSON → object. Trả về null nếu lỗi.
 */
function parseInputsJson(str) {
  const s = String(str ?? "").trim();
  if (s === "" || s === "{}") return {};
  try {
    const o = JSON.parse(s);
    if (o && typeof o === "object" && !Array.isArray(o)) return o;
    return null;
  } catch { return null; }
}

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return CALL_MODES.some(x => x.value === m) ? m : "simple";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "simple")        b.params.simple   = JSON.parse(JSON.stringify(CALL_SIMPLE_DEFAULTS));
    else if (mode === "output")   b.params.output   = JSON.parse(JSON.stringify(CALL_OUTPUT_DEFAULTS));
    else if (mode === "chain")    b.params.chain    = { steps: [], stopOnError: true };
    else if (mode === "parallel") b.params.parallel = { calls: [], as: "results", failFast: true };
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getChain(b) {
  const c = getSub(b, "chain");
  if (!Array.isArray(c.steps)) c.steps = [];
  if (typeof c.stopOnError !== "boolean") c.stopOnError = true;
  return c;
}

function getParallel(b) {
  const p = getSub(b, "parallel");
  if (!Array.isArray(p.calls)) p.calls = [];
  if (typeof p.as !== "string") p.as = "results";
  if (typeof p.failFast !== "boolean") p.failFast = true;
  return p;
}

function getChainStep(idx, b) {
  const c = getChain(b);
  const s = c.steps[idx];
  if (!s || typeof s !== "object") return null;
  if (typeof s.scenario !== "string") s.scenario = "";
  if (typeof s.as !== "string") s.as = "";
  if (!s.inputs || typeof s.inputs !== "object" || Array.isArray(s.inputs)) s.inputs = {};
  return s;
}

function getParallelCall(idx, b) {
  const p = getParallel(b);
  const c = p.calls[idx];
  if (!c || typeof c !== "object") return null;
  if (typeof c.scenario !== "string") c.scenario = "";
  if (!c.inputs || typeof c.inputs !== "object" || Array.isArray(c.inputs)) c.inputs = {};
  return c;
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderCallPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  const datalistId = `cal-scen-${b.id || "call"}`;

  return `
    <datalist id="${esc(datalistId)}"></datalist>
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "simple"   ? renderSimpleMode(b, datalistId)   : ""}
    ${mode === "output"   ? renderOutputMode(b, datalistId)   : ""}
    ${mode === "chain"    ? renderChainMode(b, datalistId)    : ""}
    ${mode === "parallel" ? renderParallelMode(b, datalistId) : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = CALL_MODES.map(m => `
    <button type="button"
            class="cal-mode-btn${m.value === currentMode ? " active" : ""}"
            data-cal-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="cal-mode-btn-icon">${m.icon}</span>
      <span class="cal-mode-btn-label">${esc(m.label)}</span>
      <span class="cal-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="cal-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = CALL_MODES.find(m => m.value === mode) || CALL_MODES[0];
  return `<div class="cal-actions-bar">
    ${tip(TIP.mode)}
    <span class="cal-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — MODE SIMPLE
// ============================================================
function renderSimpleMode(b, datalistId) {
  const sub = getSub(b, "simple");
  return `
    <div class="cal-hint-box info">
      ⓘ Config riêng cho mode <b>Đơn giản</b> — không ảnh hưởng mode khác.
    </div>

    <div class="cal-section">
      <div class="cal-section-title">
        📞 Scenario
      </div>

      <div class="cal-field">
        <div class="pf-label-row">
          <label>Scenario ID <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.scenario)}
        </div>
        <input type="text" data-cal-field="scenario"
               list="${esc(datalistId)}"
               value="${esc(sub.scenario || "")}"
               placeholder="common.login"
               spellcheck="false">
      </div>

      <div class="cal-field">
        <div class="pf-label-row">
          <label>Inputs (JSON)</label>
          ${tip(TIP.inputs)}
        </div>
        <textarea data-cal-field="inputs" rows="3"
                  placeholder='{"user": "{{ username }}"}'
                  spellcheck="false">${esc(stringifyInputs(sub.inputs))}</textarea>
        <div class="cal-hint">Object JSON — hỗ trợ biểu thức {{ }} trong value.</div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE OUTPUT
// ============================================================
function renderOutputMode(b, datalistId) {
  const sub = getSub(b, "output");
  return `
    <div class="cal-hint-box info">
      ⓘ Config riêng cho mode <b>Lưu output</b> — không ảnh hưởng mode khác.
    </div>

    <div class="cal-section">
      <div class="cal-section-title">
        📥 Scenario + Output
      </div>

      <div class="cal-field">
        <div class="pf-label-row">
          <label>Scenario ID <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.scenario)}
        </div>
        <input type="text" data-cal-field="scenario"
               list="${esc(datalistId)}"
               value="${esc(sub.scenario || "")}"
               placeholder="common.login"
               spellcheck="false">
      </div>

      <div class="cal-field">
        <div class="pf-label-row">
          <label>Biến nhận <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.output_as)}
        </div>
        <input type="text" data-cal-field="as"
               value="${esc(sub.as || "")}"
               placeholder="loginResult"
               spellcheck="false">
        <div class="cal-hint">Sau khi call, dùng <code>{{ ${esc(sub.as || "result")} }}</code> trong step sau.</div>
      </div>

      <div class="cal-field">
        <div class="pf-label-row">
          <label>Inputs (JSON)</label>
          ${tip(TIP.inputs)}
        </div>
        <textarea data-cal-field="inputs" rows="3"
                  placeholder='{"user": "{{ username }}"}'
                  spellcheck="false">${esc(stringifyInputs(sub.inputs))}</textarea>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE CHAIN
// ============================================================
function renderChainMode(b, datalistId) {
  const c = getChain(b);
  const steps = c.steps;

  return `
    <div class="cal-hint-box info">
      ⓘ Config riêng cho mode <b>Chuỗi</b> — không ảnh hưởng mode khác.
    </div>

    <div class="cal-section">
      <div class="cal-section-title">
        ⛓ Chuỗi call
        <span class="cal-title-tail">${steps.length} call${steps.length !== 1 ? "s" : ""}</span>
      </div>

      ${steps.length === 0
        ? `<div class="cal-empty-box">Chưa có call nào. Bấm "+ Thêm call" để bắt đầu.</div>`
        : `<div class="cal-table">
            <div class="cal-head chain">
              <span>#</span>
              <span>Scenario</span>
              <span>Biến nhận</span>
              <span>Inputs (JSON)</span>
              <span></span>
            </div>
            ${steps.map((s, i) => renderChainRow(s, i, steps.length, datalistId)).join("")}
          </div>`
      }
      <button type="button" class="add-binding-btn" data-cal-add-chain>+ Thêm call</button>
    </div>

    <div class="cal-section">
      <div class="cal-section-title">⚙️ Tùy chọn</div>
      <label class="cal-check-row">
        <input type="checkbox" data-cal-chain-toggle="stopOnError" ${c.stopOnError ? "checked" : ""}>
        <span>Dừng chuỗi khi 1 call lỗi</span>
        ${tip(TIP.chain_stopOnError)}
      </label>
    </div>
  `;
}

function renderChainRow(s, idx, total, datalistId) {
  const scenario = String(s.scenario || "");
  const asName = String(s.as || "");
  const inputsStr = stringifyInputs(s.inputs);

  return `<div class="cal-row chain" data-cal-chain-idx="${idx}">
    <span class="cal-row-no">${idx + 1}</span>
    <input type="text" data-cal-chain="scenario" data-cal-chain-idx="${idx}"
           list="${esc(datalistId)}"
           value="${esc(scenario)}" placeholder="common.login"
           spellcheck="false">
    <input type="text" data-cal-chain="as" data-cal-chain-idx="${idx}"
           value="${esc(asName)}" placeholder="(optional)"
           spellcheck="false">
    <input type="text" data-cal-chain="inputs" data-cal-chain-idx="${idx}"
           value="${esc(inputsStr)}" placeholder="{}"
           spellcheck="false">
    <span class="cal-row-actions">
      <button type="button" class="cal-icon-btn" data-cal-chain-up data-cal-chain-idx="${idx}"
              title="Di chuyển lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="cal-icon-btn" data-cal-chain-down data-cal-chain-idx="${idx}"
              title="Di chuyển xuống" ${idx === total - 1 ? "disabled" : ""}>▼</button>
      <button type="button" class="cal-icon-btn danger" data-cal-chain-del data-cal-chain-idx="${idx}"
              title="Xóa call">🗑</button>
    </span>
  </div>`;
}

// ============================================================
// RENDER — MODE PARALLEL
// ============================================================
function renderParallelMode(b, datalistId) {
  const p = getParallel(b);
  const calls = p.calls;

  return `
    <div class="cal-hint-box info">
      ⓘ Config riêng cho mode <b>Song song</b> — không ảnh hưởng mode khác.
    </div>

    <div class="cal-hint-box warn">
      <b>⚠️ Lưu ý:</b> Các call chạy đồng thời trong cùng tab. Chỉ dùng cho scenario <b>stateless</b>. Không dùng cho scenario có <code>table/writeBindings</code> — có thể race condition.
    </div>

    <div class="cal-section">
      <div class="cal-section-title">
        ⚡ Song song
        <span class="cal-title-tail">${calls.length} call${calls.length !== 1 ? "s" : ""}</span>
      </div>

      ${calls.length === 0
        ? `<div class="cal-empty-box">Chưa có call nào. Bấm "+ Thêm call" để bắt đầu.</div>`
        : `<div class="cal-table">
            <div class="cal-head parallel">
              <span>#</span>
              <span>Scenario</span>
              <span>Inputs (JSON)</span>
              <span></span>
            </div>
            ${calls.map((c, i) => renderParallelRow(c, i, datalistId)).join("")}
          </div>`
      }
      <button type="button" class="add-binding-btn" data-cal-add-parallel>+ Thêm call</button>
    </div>

    <div class="cal-section">
      <div class="cal-section-title">⚙️ Tùy chọn</div>

      <div class="cal-field">
        <div class="pf-label-row">
          <label>Tên biến nhận mảng kết quả</label>
          ${tip(TIP.parallel_as)}
        </div>
        <input type="text" data-cal-par-field="as"
               value="${esc(p.as || "results")}"
               placeholder="results"
               spellcheck="false">
        <div class="cal-hint">Dùng <code>{{ ${esc(p.as || "results")}[0] }}</code> để truy cập return của call #0.</div>
      </div>

      <label class="cal-check-row">
        <input type="checkbox" data-cal-par-toggle="failFast" ${p.failFast ? "checked" : ""}>
        <span>Fail-fast (throw khi 1 call fail)</span>
        ${tip(TIP.parallel_failFast)}
      </label>
    </div>
  `;
}

function renderParallelRow(c, idx, datalistId) {
  const scenario = String(c.scenario || "");
  const inputsStr = stringifyInputs(c.inputs);

  return `<div class="cal-row parallel" data-cal-par-idx="${idx}">
    <span class="cal-row-no">${idx + 1}</span>
    <input type="text" data-cal-par="scenario" data-cal-par-idx="${idx}"
           list="${esc(datalistId)}"
           value="${esc(scenario)}" placeholder="sync.orders"
           spellcheck="false">
    <input type="text" data-cal-par="inputs" data-cal-par-idx="${idx}"
           value="${esc(inputsStr)}" placeholder="{}"
           spellcheck="false">
    <span class="cal-row-actions">
      <button type="button" class="cal-icon-btn danger" data-cal-par-del data-cal-par-idx="${idx}"
              title="Xóa call">🗑</button>
    </span>
  </div>`;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = CALL_MODES.find(m => m.value === mode) || CALL_MODES[0];
  const chips = [];

  chips.push(`<span class="cal-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  if (mode === "simple") {
    const s = b.params.simple || {};
    const sc = String(s.scenario || "?").slice(0, 30);
    chips.push(`<span class="cal-chip green">${esc(sc)}</span>`);
  } else if (mode === "output") {
    const s = b.params.output || {};
    const sc = String(s.scenario || "?").slice(0, 30);
    chips.push(`<span class="cal-chip green">${esc(sc)}</span>`);
    if (s.as) chips.push(`<span class="cal-chip purple">→ {{ ${esc(s.as)} }}</span>`);
  } else if (mode === "chain") {
    const c = b.params.chain || {};
    const n = Array.isArray(c.steps) ? c.steps.length : 0;
    chips.push(`<span class="cal-chip green">${n} call</span>`);
    if (c.stopOnError === false) chips.push(`<span class="cal-chip amber">no-stop</span>`);
  } else if (mode === "parallel") {
    const p = b.params.parallel || {};
    const n = Array.isArray(p.calls) ? p.calls.length : 0;
    chips.push(`<span class="cal-chip green">⚡ ${n} call</span>`);
    if (p.as) chips.push(`<span class="cal-chip purple">→ {{ ${esc(p.as)} }}</span>`);
    if (p.failFast === false) chips.push(`<span class="cal-chip amber">settled</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="cal-section">
    <div class="cal-section-title">👁 Preview</div>
    <div class="cal-preview">
      <div class="cal-preview-label">Tóm tắt</div>
      <div class="cal-preview-summary">${chips.join("")}</div>
      <div class="cal-preview-label">JSON sẽ lưu</div>
      <div class="cal-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "call", mode };

  if (mode === "simple" && p.simple && typeof p.simple === "object") {
    obj.simple = JSON.parse(JSON.stringify(p.simple));
  } else if (mode === "output" && p.output && typeof p.output === "object") {
    obj.output = JSON.parse(JSON.stringify(p.output));
  } else if (mode === "chain" && p.chain && typeof p.chain === "object") {
    obj.chain = JSON.parse(JSON.stringify({
      steps: Array.isArray(p.chain.steps) ? p.chain.steps : [],
      stopOnError: p.chain.stopOnError !== false
    }));
  } else if (mode === "parallel" && p.parallel && typeof p.parallel === "object") {
    obj.parallel = JSON.parse(JSON.stringify({
      calls: Array.isArray(p.parallel.calls) ? p.parallel.calls : [],
      as: p.parallel.as || "results",
      failFast: p.parallel.failFast !== false
    }));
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
      input = `<input type="checkbox" data-cal-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-cal-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-cal-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="cal-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="cal-section">
    <div class="cal-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindCallPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "simple")        bindSimpleMode(root, b, ctx);
  else if (mode === "output")   bindOutputMode(root, b, ctx);
  else if (mode === "chain")    bindChainMode(root, b, ctx);
  else if (mode === "parallel") bindParallelMode(root, b, ctx);

  bindAdvanced(root, b, ctx);
  loadScenarioSuggestions(b, root, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-cal-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.calMode;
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
// BIND — SIMPLE MODE
// ============================================================
function bindSimpleMode(root, b, ctx) {
  const sub = getSub(b, "simple");
  bindScenarioField(root, sub, ctx);
  bindInputsTextarea(root, sub, ctx, b);
}

// ============================================================
// BIND — OUTPUT MODE
// ============================================================
function bindOutputMode(root, b, ctx) {
  const sub = getSub(b, "output");
  bindScenarioField(root, sub, ctx);
  bindInputsTextarea(root, sub, ctx, b);
  bindIdentifierField(root, sub, "as", ctx, b);
}

// ============================================================
// BIND — SCENARIO FIELD (chung cho simple/output)
// ============================================================
function bindScenarioField(root, sub, ctx) {
  const el = root.querySelector('[data-cal-field="scenario"]');
  if (!el) return;
  const commit = () => {
    const v = el.value.trim();
    if (sub.scenario === v) return;
    sub.scenario = v;
    if (typeof ctx.renderTable === "function") ctx.renderTable();
  };
  el.addEventListener("blur", commit);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); el.blur(); }
  });
}

// ============================================================
// BIND — INPUTS TEXTAREA (chung cho simple/output)
// ============================================================
function bindInputsTextarea(root, sub, ctx, b) {
  const el = root.querySelector('[data-cal-field="inputs"]');
  if (!el) return;
  const commit = () => {
    const raw = el.value;
    if (raw.trim() === "" || raw.trim() === "{}") {
      if (sub.inputs && Object.keys(sub.inputs).length === 0) return;
      sub.inputs = {};
      el.value = "{}";
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      return;
    }
    const parsed = parseInputsJson(raw);
    if (parsed === null) {
      if (typeof ctx.toastWarn === "function") {
        ctx.toastWarn("JSON không hợp lệ", "Reverting về giá trị cũ");
      }
      el.value = stringifyInputs(sub.inputs);
      return;
    }
    sub.inputs = parsed;
    el.value = stringifyInputs(parsed);
    if (typeof ctx.renderTable === "function") ctx.renderTable();
  };
  el.addEventListener("blur", commit);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); el.blur(); }
  });
}

// ============================================================
// BIND — IDENTIFIER FIELD (as — chung)
// ============================================================
function bindIdentifierField(root, sub, fieldName, ctx, b) {
  const el = root.querySelector(`[data-cal-field="${fieldName}"]`);
  if (!el) return;
  const commit = () => {
    const v = el.value.trim();
    if (sub[fieldName] === v) return;
    if (v && !IDENTIFIER_RE.test(v)) {
      if (typeof ctx.toastWarn === "function") {
        ctx.toastWarn("Tên biến không hợp lệ", "Chỉ dùng chữ, số, _, $");
      }
      el.value = sub[fieldName] || "";
      return;
    }
    sub[fieldName] = v;
    if (typeof ctx.renderTable === "function") ctx.renderTable();
  };
  el.addEventListener("blur", commit);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); el.blur(); }
  });
}

// ============================================================
// BIND — CHAIN MODE
// ============================================================
function bindChainMode(root, b, ctx) {
  const c = getChain(b);

  // Add row
  const addBtn = root.querySelector("[data-cal-add-chain]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      c.steps.push(JSON.parse(JSON.stringify(CALL_CHAIN_STEP_DEFAULTS)));
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // stopOnError toggle
  root.querySelectorAll('[data-cal-chain-toggle="stopOnError"]').forEach(cb => {
    cb.addEventListener("change", () => {
      c.stopOnError = cb.checked;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  });

  // Field commits in rows
  root.querySelectorAll("[data-cal-chain][data-cal-chain-idx]").forEach(el => {
    const field = el.dataset.calChain;
    const idx = parseInt(el.dataset.calChainIdx, 10);
    const commit = () => {
      const s = getChainStep(idx, b);
      if (!s) return;
      if (field === "inputs") {
        const raw = el.value.trim();
        if (raw === "" || raw === "{}") {
          s.inputs = {};
          el.value = "{}";
        } else {
          const parsed = parseInputsJson(raw);
          if (parsed === null) {
            if (typeof ctx.toastWarn === "function") {
              ctx.toastWarn("JSON không hợp lệ", `Call #${idx + 1} — revert`);
            }
            el.value = stringifyInputs(s.inputs);
            return;
          }
          s.inputs = parsed;
          el.value = stringifyInputs(parsed);
        }
      } else if (field === "as") {
        const v = el.value.trim();
        if (v && !IDENTIFIER_RE.test(v)) {
          if (typeof ctx.toastWarn === "function") {
            ctx.toastWarn("Tên biến không hợp lệ", "Chỉ dùng chữ, số, _, $");
          }
          el.value = s.as || "";
          return;
        }
        s.as = v;
      } else {
        s[field] = el.value.trim();
      }
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });

  // Up
  root.querySelectorAll("[data-cal-chain-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.calChainIdx, 10);
      if (idx <= 0) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [c.steps[idx - 1], c.steps[idx]] = [c.steps[idx], c.steps[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Down
  root.querySelectorAll("[data-cal-chain-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.calChainIdx, 10);
      if (idx >= c.steps.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [c.steps[idx], c.steps[idx + 1]] = [c.steps[idx + 1], c.steps[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Delete
  root.querySelectorAll("[data-cal-chain-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.calChainIdx, 10);
      if (idx < 0 || idx >= c.steps.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      c.steps.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — PARALLEL MODE
// ============================================================
function bindParallelMode(root, b, ctx) {
  const p = getParallel(b);

  // Add row
  const addBtn = root.querySelector("[data-cal-add-parallel]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      p.calls.push(JSON.parse(JSON.stringify(CALL_PARALLEL_CALL_DEFAULTS)));
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // as field
  const asInput = root.querySelector('[data-cal-par-field="as"]');
  if (asInput) {
    const commit = () => {
      const v = asInput.value.trim();
      if (p.as === v) return;
      if (v && !IDENTIFIER_RE.test(v)) {
        if (typeof ctx.toastWarn === "function") {
          ctx.toastWarn("Tên biến không hợp lệ", "Chỉ dùng chữ, số, _, $");
        }
        asInput.value = p.as || "";
        return;
      }
      p.as = v || "results";
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    asInput.addEventListener("blur", commit);
    asInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); asInput.blur(); }
    });
  }

  // failFast toggle
  root.querySelectorAll('[data-cal-par-toggle="failFast"]').forEach(cb => {
    cb.addEventListener("change", () => {
      p.failFast = cb.checked;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  });

  // Field commits in rows
  root.querySelectorAll("[data-cal-par][data-cal-par-idx]").forEach(el => {
    const field = el.dataset.calPar;
    const idx = parseInt(el.dataset.calParIdx, 10);
    const commit = () => {
      const c = getParallelCall(idx, b);
      if (!c) return;
      if (field === "inputs") {
        const raw = el.value.trim();
        if (raw === "" || raw === "{}") {
          c.inputs = {};
          el.value = "{}";
        } else {
          const parsed = parseInputsJson(raw);
          if (parsed === null) {
            if (typeof ctx.toastWarn === "function") {
              ctx.toastWarn("JSON không hợp lệ", `Call #${idx + 1} — revert`);
            }
            el.value = stringifyInputs(c.inputs);
            return;
          }
          c.inputs = parsed;
          el.value = stringifyInputs(parsed);
        }
      } else {
        c[field] = el.value.trim();
      }
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });

  // Delete
  root.querySelectorAll("[data-cal-par-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.calParIdx, 10);
      if (idx < 0 || idx >= p.calls.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      p.calls.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-cal-adv]").forEach(el => {
    const key = el.dataset.calAdv;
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
// SCENARIO SUGGESTIONS (datalist async load)
// ============================================================
async function loadScenarioSuggestions(b, root, ctx) {
  try {
    const datalistId = `cal-scen-${b.id || "call"}`;
    const datalist = root.querySelector(`#${CSS.escape ? CSS.escape(datalistId) : datalistId}`);
    if (!datalist) return;

    const r = await ctx.send({ type: MSG.LIST_SCENARIOS });
    if (!r || !r.ok || !Array.isArray(r.items)) return;

    // Datalist có thể đã bị replace bởi re-render
    const currentDatalist = document.getElementById(datalistId);
    if (!currentDatalist) return;

    const html = r.items
      .filter(sc => sc && sc.id)
      .map(sc => {
        const label = sc.name && sc.name !== sc.id
          ? `${sc.name} (${sc.id})`
          : sc.id;
        return `<option value="${esc(sc.id)}" label="${esc(label)}"></option>`;
      })
      .join("");
    currentDatalist.innerHTML = html;
  } catch { /* silent — suggestion không critical */ }
}

// ============================================================
// HELPERS — Refresh preview partial
// ============================================================
function refreshPreview(root, b, ctx) {
  const preview = root.querySelector(".cal-preview");
  if (!preview) return;
  const mode = getMode(b);

  const summaryEl = preview.querySelector(".cal-preview-summary");
  if (summaryEl) {
    const modeInfo = CALL_MODES.find(m => m.value === mode) || CALL_MODES[0];
    const chips = [`<span class="cal-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    if (mode === "simple") {
      const s = b.params.simple || {};
      const sc = String(s.scenario || "?").slice(0, 30);
      chips.push(`<span class="cal-chip green">${esc(sc)}</span>`);
    } else if (mode === "output") {
      const s = b.params.output || {};
      const sc = String(s.scenario || "?").slice(0, 30);
      chips.push(`<span class="cal-chip green">${esc(sc)}</span>`);
      if (s.as) chips.push(`<span class="cal-chip purple">→ {{ ${esc(s.as)} }}</span>`);
    } else if (mode === "chain") {
      const c = b.params.chain || {};
      const n = Array.isArray(c.steps) ? c.steps.length : 0;
      chips.push(`<span class="cal-chip green">${n} call</span>`);
      if (c.stopOnError === false) chips.push(`<span class="cal-chip amber">no-stop</span>`);
    } else if (mode === "parallel") {
      const p = b.params.parallel || {};
      const n = Array.isArray(p.calls) ? p.calls.length : 0;
      chips.push(`<span class="cal-chip green">⚡ ${n} call</span>`);
      if (p.as) chips.push(`<span class="cal-chip purple">→ {{ ${esc(p.as)} }}</span>`);
      if (p.failFast === false) chips.push(`<span class="cal-chip amber">settled</span>`);
    }

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".cal-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("call", {
  render: (b, ctx) => renderCallPanel(b, ctx),
  bind:   (b, ctx) => bindCallPanel(b, ctx)
});