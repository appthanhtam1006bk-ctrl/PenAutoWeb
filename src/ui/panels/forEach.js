// ============================================================
// PenAutoWeb — Panel: forEach (master)
// ⭐ v3.15.0: 4 mode — array / object / range / times
//             + NESTED structure: b.params.array / .object / .range / .times
//             + Shared field top-level: maxIter
//             + Hint box "Config riêng cho mode X" mỗi mode
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  FOREACH_MODES,
  FOREACH_ARRAY_DEFAULTS,
  FOREACH_OBJECT_DEFAULTS,
  FOREACH_RANGE_DEFAULTS,
  FOREACH_TIMES_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ lặp:\n\n" +
        "• Mảng       — Iterate array/iterable\n" +
        "• Object     — Duyệt key/value pairs\n" +
        "• Range số   — Lặp từ A → B với step\n" +
        "• Lặp N lần  — Repeat count lần\n\n" +
        "Mỗi mode có config riêng — đổi mode không ghi đè.",

  // Array mode
  array_list: "Biến hoặc biểu thức trả về array/iterable.\n\n" +
              "VD:\n" +
              "  {{ items }}\n" +
              "  {{ dataRows(tbl, 'Kho') }}\n" +
              "  {{ [1, 2, 3, 4, 5] }}",
  array_as: "Tên biến đại diện cho phần tử hiện tại.\n" +
            "Trong body, dùng {{ item }} để truy cập.\n\nVD: item, row, product",
  array_indexAs: "Tên biến cho index (0-based).\n" +
                 "Để trống → dùng {{ $index }}.\n\nVD: idx, i, position",
  array_filter: "Điều kiện lọc từng phần tử.\n" +
                "Biến `as` đại diện cho phần tử hiện tại.\n\n" +
                "VD: {{ item.active }}\n" +
                "    {{ item.price > 100 }}\n\n" +
                "Để trống = không lọc.",
  array_limit: "Giới hạn số phần tử iterate (sau filter).\n0 = không giới hạn.",
  array_reverse: "Đảo ngược thứ tự mảng trước khi iterate.",

  // Object mode
  object_expr: "Biến hoặc biểu thức trả về object.\n\n" +
               "VD:\n" +
               "  {{ config }}\n" +
               "  {{ user }}\n" +
               "  {{ settings.theme }}",
  object_keyAs: "Tên biến cho key.\nTrong body dùng {{ key }}.\n\nVD: key, field, prop",
  object_valueAs: "Tên biến cho value.\nTrong body dùng {{ value }}.\n\nVD: value, val, data",

  // Range mode
  range_from: "Số bắt đầu (inclusive).\nVD: 1, {{ start }}, 0",
  range_to: "Số kết thúc (inclusive).\nVD: 10, {{ end }}, {{ items.length }}",
  range_step: "Bước nhảy. Có thể âm để đếm ngược.\nVD: 1, 2, -1\nKhông được bằng 0.",
  range_as: "Tên biến đại diện cho số hiện tại.\nTrong body dùng {{ i }}.\n\nVD: i, n, index",

  // Times mode
  times_count: "Số lần lặp (>= 0).\nVD: 5, {{ retryCount }}, 100",
  times_as: "Tên biến đại diện cho lần lặp (0-based).\n" +
            "Trong body dùng {{ n }}.\n\nVD: n, i, attempt",

  // Shared
  maxIter: "Giới hạn số iteration tối đa — bảo vệ khỏi infinite loop.\n" +
           "VD: 10000, 100000"
};

// ============================================================
// CSS
// ============================================================
const FOREACH_CSS = /* css */ `
.fe-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.fe-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.fe-mode-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.fe-mode-btn {
  font: inherit; padding: 10px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.fe-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.fe-mode-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.fe-mode-btn-icon { font-size: 18px; line-height: 1; }
.fe-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.fe-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.fe-mode-btn.active .fe-mode-btn-desc { color: #93c5fd; }

.fe-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.fe-section:last-child { margin-bottom: 0; }
.fe-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3); padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.fe-section-title .fe-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.fe-hint-box {
  padding: 6px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11px;
  color: var(--text-3);
  font-style: italic;
  line-height: 1.5;
}
.fe-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}

.fe-field {
  display: flex; flex-direction: column; gap: 4px;
}
.fe-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.fe-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.fe-field .fe-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.fe-field input[type=text],
.fe-field input[type=number],
.fe-field select {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.fe-field input:focus,
.fe-field select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.fe-field input::placeholder { color: var(--text-4); font-style: italic; }

.fe-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}
.fe-grid-3 {
  display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px;
}

.fe-check-row {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 0; cursor: pointer;
  user-select: none; font-size: 12px; color: var(--text-2);
}
.fe-check-row input[type=checkbox] {
  width: 15px; height: 15px;
  accent-color: var(--accent-blue-d);
  cursor: pointer; flex-shrink: 0;
}
.fe-check-row .fe-check-hint {
  font-size: 10.5px; color: var(--text-4);
  font-style: italic; margin-left: 4px;
}

.fe-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.fe-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.fe-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.fe-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.fe-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.fe-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.fe-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.fe-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.fe-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }

.fe-preview-code {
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
  .fe-mode-grid { grid-template-columns: repeat(2, 1fr); }
  .fe-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .fe-grid-2, .fe-grid-3 { grid-template-columns: 1fr; }
}
`;

injectCss("paw-panel-foreach", FOREACH_CSS);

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
  return FOREACH_MODES.some(x => x.value === m) ? m : "array";
}

/**
 * Đảm bảo sub-object cho mode tồn tại (tự tạo default nếu thiếu).
 */
function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "array")       b.params.array = JSON.parse(JSON.stringify(FOREACH_ARRAY_DEFAULTS));
    else if (mode === "object") b.params.object = JSON.parse(JSON.stringify(FOREACH_OBJECT_DEFAULTS));
    else if (mode === "range")  b.params.range = JSON.parse(JSON.stringify(FOREACH_RANGE_DEFAULTS));
    else if (mode === "times")  b.params.times = JSON.parse(JSON.stringify(FOREACH_TIMES_DEFAULTS));
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getMaxIter(b) {
  const n = Number(b.params?.maxIter);
  return Number.isFinite(n) && n >= 1 ? n : 10000;
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderForEachPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  // Đảm bảo sub-object hiện tại tồn tại
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "array"  ? renderArrayMode(b)  : ""}
    ${mode === "object" ? renderObjectMode(b) : ""}
    ${mode === "range"  ? renderRangeMode(b)  : ""}
    ${mode === "times"  ? renderTimesMode(b)  : ""}
    ${renderSharedSection(b)}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = FOREACH_MODES.map(m => `
    <button type="button"
            class="fe-mode-btn${m.value === currentMode ? " active" : ""}"
            data-fe-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="fe-mode-btn-icon">${m.icon}</span>
      <span class="fe-mode-btn-label">${esc(m.label)}</span>
      <span class="fe-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="fe-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = FOREACH_MODES.find(m => m.value === mode) || FOREACH_MODES[0];
  return `<div class="fe-actions-bar">
    ${tip(TIP.mode)}
    <span class="fe-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — MODE ARRAY
// ============================================================
function renderArrayMode(b) {
  const sub = getSub(b, "array");
  return `
    <div class="fe-hint-box info">
      ⓘ Config riêng cho mode <b>Mảng</b> — không ảnh hưởng mode khác.
    </div>

    <div class="fe-section">
      <div class="fe-section-title">📋 Danh sách</div>

      <div class="fe-field">
        <div class="pf-label-row">
          <label>Biến / biểu thức <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.array_list)}
        </div>
        <input type="text" data-fe-field="list"
               value="${esc(sub.list || "")}"
               placeholder="{{ items }}"
               spellcheck="false">
      </div>

      <div class="fe-grid-2">
        <div class="fe-field">
          <div class="pf-label-row">
            <label>Tên biến phần tử <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.array_as)}
          </div>
          <input type="text" data-fe-field="as"
                 value="${esc(sub.as || "item")}"
                 placeholder="item"
                 spellcheck="false">
        </div>
        <div class="fe-field">
          <div class="pf-label-row">
            <label>Tên biến index</label>
            ${tip(TIP.array_indexAs)}
          </div>
          <input type="text" data-fe-field="indexAs"
                 value="${esc(sub.indexAs || "")}"
                 placeholder="idx (mặc định $index)"
                 spellcheck="false">
        </div>
      </div>
    </div>

    <div class="fe-section">
      <div class="fe-section-title">🔍 Lọc / Giới hạn</div>

      <div class="fe-field">
        <div class="pf-label-row">
          <label>Điều kiện lọc</label>
          ${tip(TIP.array_filter)}
        </div>
        <input type="text" data-fe-field="filter"
               value="${esc(sub.filter || "")}"
               placeholder="{{ item.active }}"
               spellcheck="false">
      </div>

      <div class="fe-grid-2">
        <div class="fe-field">
          <div class="pf-label-row">
            <label>Giới hạn</label>
            ${tip(TIP.array_limit)}
          </div>
          <input type="number" data-fe-field="limit"
                 value="${Number(sub.limit) || 0}"
                 min="0" step="1"
                 placeholder="0">
        </div>
        <div></div>
      </div>

      <label class="fe-check-row">
        <input type="checkbox" data-fe-field="reverse" ${sub.reverse ? "checked" : ""}>
        <span>Đảo ngược thứ tự mảng</span>
        ${tip(TIP.array_reverse)}
      </label>
    </div>
  `;
}

// ============================================================
// RENDER — MODE OBJECT
// ============================================================
function renderObjectMode(b) {
  const sub = getSub(b, "object");
  return `
    <div class="fe-hint-box info">
      ⓘ Config riêng cho mode <b>Object</b> — không ảnh hưởng mode khác.
    </div>

    <div class="fe-section">
      <div class="fe-section-title">🗂 Object</div>

      <div class="fe-field">
        <div class="pf-label-row">
          <label>Biến / biểu thức <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.object_expr)}
        </div>
        <input type="text" data-fe-field="expr"
               value="${esc(sub.expr || "")}"
               placeholder="{{ config }}"
               spellcheck="false">
      </div>

      <div class="fe-grid-2">
        <div class="fe-field">
          <div class="pf-label-row">
            <label>Tên biến key <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.object_keyAs)}
          </div>
          <input type="text" data-fe-field="keyAs"
                 value="${esc(sub.keyAs || "key")}"
                 placeholder="key"
                 spellcheck="false">
        </div>
        <div class="fe-field">
          <div class="pf-label-row">
            <label>Tên biến value <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.object_valueAs)}
          </div>
          <input type="text" data-fe-field="valueAs"
                 value="${esc(sub.valueAs || "value")}"
                 placeholder="value"
                 spellcheck="false">
        </div>
      </div>

      <div class="fe-hint-box">
        Body dùng <code>{{ key }}</code> và <code>{{ value }}</code> để truy cập.
        Ngoài ra <code>{{ $index }}</code> luôn có sẵn (0-based).
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE RANGE
// ============================================================
function renderRangeMode(b) {
  const sub = getSub(b, "range");
  return `
    <div class="fe-hint-box info">
      ⓘ Config riêng cho mode <b>Range số</b> — không ảnh hưởng mode khác.
    </div>

    <div class="fe-section">
      <div class="fe-section-title">🔢 Range</div>

      <div class="fe-grid-3">
        <div class="fe-field">
          <div class="pf-label-row">
            <label>Từ <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.range_from)}
          </div>
          <input type="number" data-fe-field="from"
                 value="${Number(sub.from) || 0}"
                 step="any"
                 placeholder="1">
        </div>
        <div class="fe-field">
          <div class="pf-label-row">
            <label>Đến <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.range_to)}
          </div>
          <input type="number" data-fe-field="to"
                 value="${Number(sub.to) || 0}"
                 step="any"
                 placeholder="10">
        </div>
        <div class="fe-field">
          <div class="pf-label-row">
            <label>Bước</label>
            ${tip(TIP.range_step)}
          </div>
          <input type="number" data-fe-field="step"
                 value="${Number(sub.step) || 1}"
                 step="any"
                 placeholder="1">
        </div>
      </div>

      <div class="fe-field">
        <div class="pf-label-row">
          <label>Tên biến <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.range_as)}
        </div>
        <input type="text" data-fe-field="as"
               value="${esc(sub.as || "i")}"
               placeholder="i"
               spellcheck="false">
      </div>

      <div class="fe-hint-box">
        Body dùng <code>{{ ${esc(sub.as || "i")} }}</code> để truy cập số hiện tại.
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE TIMES
// ============================================================
function renderTimesMode(b) {
  const sub = getSub(b, "times");
  return `
    <div class="fe-hint-box info">
      ⓘ Config riêng cho mode <b>Lặp N lần</b> — không ảnh hưởng mode khác.
    </div>

    <div class="fe-section">
      <div class="fe-section-title">🔁 Repeat</div>

      <div class="fe-field">
        <div class="pf-label-row">
          <label>Số lần lặp <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.times_count)}
        </div>
        <input type="number" data-fe-field="count"
               value="${Number(sub.count) || 0}"
               min="0" step="1"
               placeholder="5">
      </div>

      <div class="fe-field">
        <div class="pf-label-row">
          <label>Tên biến <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.times_as)}
        </div>
        <input type="text" data-fe-field="as"
               value="${esc(sub.as || "n")}"
               placeholder="n"
               spellcheck="false">
      </div>

      <div class="fe-hint-box">
        Body dùng <code>{{ ${esc(sub.as || "n")} }}</code> = 0, 1, 2, … (count - 1).
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — SHARED (maxIter)
// ============================================================
function renderSharedSection(b) {
  const maxIter = getMaxIter(b);
  return `
    <div class="fe-section">
      <div class="fe-section-title">
        ⚙️ Giới hạn chung
        <span class="fe-title-tail">áp dụng cho cả 4 mode</span>
      </div>

      <div class="fe-field">
        <div class="pf-label-row">
          <label>Max iterations</label>
          ${tip(TIP.maxIter)}
        </div>
        <input type="number" data-fe-shared="maxIter"
               value="${maxIter}"
               min="1" step="100"
               placeholder="10000">
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = FOREACH_MODES.find(m => m.value === mode) || FOREACH_MODES[0];
  const chips = [];

  chips.push(`<span class="fe-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  if (mode === "array") {
    const sub = b.params.array || {};
    const as = sub.as || "item";
    const list = String(sub.list || "").slice(0, 30) || "(chưa có)";
    chips.push(`<span class="fe-chip green">${esc(as)} in ${esc(list)}</span>`);
    if (sub.indexAs) chips.push(`<span class="fe-chip purple">${esc(sub.indexAs)}</span>`);
    if (sub.filter) chips.push(`<span class="fe-chip amber">filter</span>`);
    if (sub.limit > 0) chips.push(`<span class="fe-chip gray">limit ${sub.limit}</span>`);
    if (sub.reverse) chips.push(`<span class="fe-chip gray">reverse</span>`);
  } else if (mode === "object") {
    const sub = b.params.object || {};
    const k = sub.keyAs || "key";
    const v = sub.valueAs || "value";
    const e = String(sub.expr || "").slice(0, 30) || "(chưa có)";
    chips.push(`<span class="fe-chip green">${esc(k)}, ${esc(v)} in ${esc(e)}</span>`);
  } else if (mode === "range") {
    const sub = b.params.range || {};
    const as = sub.as || "i";
    const from = sub.from ?? 1;
    const to = sub.to ?? 10;
    const step = sub.step ?? 1;
    chips.push(`<span class="fe-chip green">${esc(as)} ∈ ${esc(from)}..${esc(to)}</span>`);
    if (step !== 1) chips.push(`<span class="fe-chip purple">step ${esc(step)}</span>`);
  } else if (mode === "times") {
    const sub = b.params.times || {};
    const as = sub.as || "n";
    chips.push(`<span class="fe-chip green">${esc(as)} × ${esc(sub.count ?? 5)}</span>`);
  }

  const maxIter = getMaxIter(b);
  if (maxIter !== 10000) chips.push(`<span class="fe-chip gray">maxIter ${maxIter}</span>`);

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="fe-section">
    <div class="fe-section-title">👁 Preview</div>
    <div class="fe-preview">
      <div class="fe-preview-label">Tóm tắt</div>
      <div class="fe-preview-summary">${chips.join("")}</div>
      <div class="fe-preview-label">JSON sẽ lưu</div>
      <div class="fe-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "forEach", mode };

  if (p.array && typeof p.array === "object")  obj.array  = JSON.parse(JSON.stringify(p.array));
  if (p.object && typeof p.object === "object") obj.object = JSON.parse(JSON.stringify(p.object));
  if (p.range && typeof p.range === "object")  obj.range  = JSON.parse(JSON.stringify(p.range));
  if (p.times && typeof p.times === "object")  obj.times  = JSON.parse(JSON.stringify(p.times));

  const maxIter = Number(p.maxIter);
  if (Number.isFinite(maxIter) && maxIter !== 10000) obj.maxIter = maxIter;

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
      input = `<input type="checkbox" data-fe-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-fe-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-fe-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="fe-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="fe-section">
    <div class="fe-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindForEachPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "array")       bindArrayMode(root, b, ctx);
  else if (mode === "object") bindObjectMode(root, b, ctx);
  else if (mode === "range")  bindRangeMode(root, b, ctx);
  else if (mode === "times")  bindTimesMode(root, b, ctx);

  bindShared(root, b, ctx);
  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-fe-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.feMode;
      if (getMode(b) === newMode) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      // Đảm bảo sub-object tồn tại (không copy config)
      ensureSubObject(b, newMode);
      b.params.mode = newMode;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — field commit chung (dùng cho cả 4 mode)
// ============================================================
function bindFieldCommits(root, b, ctx, mode, fieldNames) {
  const sub = getSub(b, mode);
  root.querySelectorAll("[data-fe-field]").forEach(el => {
    const field = el.dataset.feField;
    if (!fieldNames.includes(field)) return;

    const commit = () => {
      let v;
      if (el.type === "checkbox") v = el.checked;
      else if (el.type === "number") {
        v = el.value === "" ? 0 : Number(el.value);
        if (!Number.isFinite(v)) v = 0;
      } else {
        v = el.value;
      }
      if (sub[field] === v) return;
      sub[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
      // Nếu sửa field ảnh hưởng đến hint box (as), cần re-render nhanh — chỉ re-render khi cần
      if (field === "as") {
        // Update tên biến trong hint box hiện tại — không re-render toàn panel
        refreshAsHint(root, v);
      }
    };

    if (el.type === "checkbox" || el.tagName === "SELECT") {
      el.addEventListener("change", commit);
    } else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });
}

function refreshAsHint(root, newName) {
  // Cập nhật tất cả hint box có code {{ as }} — an toàn, chỉ replace text của <code>
  root.querySelectorAll(".fe-hint-box code").forEach(codeEl => {
    const txt = codeEl.textContent || "";
    const m = txt.match(/^\{\{\s*[\w$]+\s*\}\}$/);
    if (m) codeEl.textContent = `{{ ${newName || "item"} }}`;
  });
}

// ============================================================
// BIND — MODE ARRAY
// ============================================================
function bindArrayMode(root, b, ctx) {
  bindFieldCommits(root, b, ctx, "array", ["list", "as", "indexAs", "filter", "limit", "reverse"]);
}

// ============================================================
// BIND — MODE OBJECT
// ============================================================
function bindObjectMode(root, b, ctx) {
  bindFieldCommits(root, b, ctx, "object", ["expr", "keyAs", "valueAs"]);
  // Khi đổi keyAs/valueAs → re-render để cập nhật hint box
  const keyAsInput = root.querySelector('[data-fe-field="keyAs"]');
  const valueAsInput = root.querySelector('[data-fe-field="valueAs"]');
  [keyAsInput, valueAsInput].forEach(inp => {
    if (!inp) return;
    inp.addEventListener("blur", () => {
      setTimeout(() => {
        if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      }, 30);
    });
  });
}

// ============================================================
// BIND — MODE RANGE
// ============================================================
function bindRangeMode(root, b, ctx) {
  bindFieldCommits(root, b, ctx, "range", ["from", "to", "step", "as"]);
  // Đổi as → re-render để cập nhật hint box
  const asInput = root.querySelector('[data-fe-field="as"]');
  if (asInput) {
    asInput.addEventListener("blur", () => {
      setTimeout(() => {
        if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      }, 30);
    });
  }
}

// ============================================================
// BIND — MODE TIMES
// ============================================================
function bindTimesMode(root, b, ctx) {
  bindFieldCommits(root, b, ctx, "times", ["count", "as"]);
  const asInput = root.querySelector('[data-fe-field="as"]');
  if (asInput) {
    asInput.addEventListener("blur", () => {
      setTimeout(() => {
        if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      }, 30);
    });
  }
}

// ============================================================
// BIND — SHARED (maxIter)
// ============================================================
function bindShared(root, b, ctx) {
  root.querySelectorAll("[data-fe-shared]").forEach(el => {
    const field = el.dataset.feShared;
    const commit = () => {
      let v;
      if (el.type === "number") {
        v = el.value === "" ? 10000 : Number(el.value);
        if (!Number.isFinite(v) || v < 1) v = 1;
      } else {
        v = el.value;
      }
      if (b.params[field] === v) return;
      b.params[field] = v;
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
  root.querySelectorAll("[data-fe-adv]").forEach(el => {
    const key = el.dataset.feAdv;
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
  const preview = root.querySelector(".fe-preview");
  if (!preview) return;
  const mode = getMode(b);

  // Update summary chips
  const summaryEl = preview.querySelector(".fe-preview-summary");
  if (summaryEl) {
    const modeInfo = FOREACH_MODES.find(m => m.value === mode) || FOREACH_MODES[0];
    const chips = [`<span class="fe-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    if (mode === "array") {
      const sub = b.params.array || {};
      const as = sub.as || "item";
      const list = String(sub.list || "").slice(0, 30) || "(chưa có)";
      chips.push(`<span class="fe-chip green">${esc(as)} in ${esc(list)}</span>`);
      if (sub.indexAs) chips.push(`<span class="fe-chip purple">${esc(sub.indexAs)}</span>`);
      if (sub.filter) chips.push(`<span class="fe-chip amber">filter</span>`);
      if (sub.limit > 0) chips.push(`<span class="fe-chip gray">limit ${sub.limit}</span>`);
      if (sub.reverse) chips.push(`<span class="fe-chip gray">reverse</span>`);
    } else if (mode === "object") {
      const sub = b.params.object || {};
      const k = sub.keyAs || "key";
      const v = sub.valueAs || "value";
      const e = String(sub.expr || "").slice(0, 30) || "(chưa có)";
      chips.push(`<span class="fe-chip green">${esc(k)}, ${esc(v)} in ${esc(e)}</span>`);
    } else if (mode === "range") {
      const sub = b.params.range || {};
      const as = sub.as || "i";
      const from = sub.from ?? 1;
      const to = sub.to ?? 10;
      const step = sub.step ?? 1;
      chips.push(`<span class="fe-chip green">${esc(as)} ∈ ${esc(from)}..${esc(to)}</span>`);
      if (step !== 1) chips.push(`<span class="fe-chip purple">step ${esc(step)}</span>`);
    } else if (mode === "times") {
      const sub = b.params.times || {};
      const as = sub.as || "n";
      chips.push(`<span class="fe-chip green">${esc(as)} × ${esc(sub.count ?? 5)}</span>`);
    }

    const maxIter = getMaxIter(b);
    if (maxIter !== 10000) chips.push(`<span class="fe-chip gray">maxIter ${maxIter}</span>`);

    summaryEl.innerHTML = chips.join("");
  }

  // Update JSON code
  const codeEl = preview.querySelector(".fe-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("forEach", {
  render: (b, ctx) => renderForEachPanel(b, ctx),
  bind:   (b, ctx) => bindForEachPanel(b, ctx)
});