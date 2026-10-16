// ============================================================
// PenAutoWeb — Panel: hover (master)
// ⭐ v3.16.0: 3 mode — simple / conditional / sequence
//             + NESTED structure: b.params.simple / .conditional /
//               .sequence
//             + Mode simple:      hover 1 lần
//             + Mode conditional: pre-condition + wait-after
//             + Mode sequence:    N hover liên tiếp (menu nav)
//             + Reuse pattern từ click.js (preCondition + waitAfter)
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  HOVER_MODES,
  HOVER_SIMPLE_DEFAULTS,
  HOVER_CONDITIONAL_DEFAULTS,
  HOVER_SEQ_ITEM_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// PRE-CONDITION STATES (giống click conditional)
// ============================================================
const PRE_STATES = [
  { value: "visible",  label: "Hiển thị",   desc: "Element phải visible" },
  { value: "attached", label: "Trong DOM",  desc: "Chỉ cần có trong DOM" },
  { value: "enabled",  label: "Enabled",    desc: "Không bị disabled" },
  { value: "disabled", label: "Disabled",   desc: "Bị disabled" }
];

// ============================================================
// WAIT-AFTER KINDS (giống click conditional)
// ============================================================
const WAIT_AFTER_KINDS = [
  { value: "none",    label: "Không chờ",      icon: "∅" },
  { value: "time",    label: "Thời gian (ms)", icon: "⏱" },
  { value: "element", label: "Element",        icon: "⏳" },
  { value: "nav",     label: "Page load",      icon: "🚦" },
  { value: "net",     label: "Request HTTP",   icon: "📡" }
];

const WAIT_AFTER_STATES = [
  { value: "visible",  label: "Hiển thị" },
  { value: "attached", label: "Trong DOM" },
  { value: "hidden",   label: "Ẩn" },
  { value: "detached", label: "Mất khỏi DOM" }
];

const WAIT_AFTER_NAV_STATES = [
  { value: "load",             label: "load" },
  { value: "domcontentloaded", label: "domcontentloaded" },
  { value: "networkidle",      label: "networkidle" }
];

const WAIT_AFTER_NET_METHODS = ["any", "GET", "POST", "PUT", "DELETE", "PATCH"];

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ hover:\n\n" +
        "• Cơ bản      — Hover 1 element\n" +
        "• Có điều kiện — Pre-check + wait after\n" +
        "                 (dùng cho dropdown menu)\n" +
        "• Chuỗi       — Hover N element liên tiếp\n" +
        "                 (multi-level menu navigation)\n\n" +
        "Mỗi mode có config riêng — đổi mode không ghi đè.",

  // ─── Target fields ─────────────────────────────────────────
  selector: "Selector của element cần hover.\n\n" +
            "Hỗ trợ CSS, XPath, text=, aria=.\n" +
            "VD: #menu-item, .dropdown-trigger",

  index: "Vị trí khi selector khớp nhiều element.\n" +
         "1 = đầu tiên, 2 = thứ hai...",

  // ─── Pre-condition ─────────────────────────────────────────
  preState: "Trạng thái element phải đạt trước khi hover:\n\n" +
            "• Hiển thị   — Visible\n" +
            "• Trong DOM  — Có trong DOM (dù ẩn)\n" +
            "• Enabled    — Không bị disabled\n" +
            "• Disabled   — Bị disabled",

  preText: "Kiểm tra text content của element.\n\n" +
           "Hỗ trợ regex.\n" +
           "Để trống = bỏ qua.\n\n" +
           "VD: ^Menu$  hoặc  Sản phẩm",

  // ─── Wait-after ────────────────────────────────────────────
  waitKind: "Sau khi hover, chờ:\n\n" +
            "• Không      — Không chờ\n" +
            "• Thời gian  — Chờ N ms\n" +
            "• Element    — Chờ element xuất hiện\n" +
            "• Page load  — Chờ page load\n" +
            "• Request    — Chờ request HTTP",

  waitTime: "Số mili-giây cần chờ.\nVD: 500, 1000, 2000",
  waitSelector: "Selector element cần chờ xuất hiện sau hover.",
  waitState: "Trạng thái element cần chờ:\n" +
             "• Hiển thị · Trong DOM · Ẩn · Mất khỏi DOM",
  waitUntil: "Trạng thái page cần chờ:\n" +
             "• load · domcontentloaded · networkidle",
  waitUrl: "Pattern URL của request cần chờ (regex).\nVD: api/menu",
  waitMethod: "Method HTTP của request cần chờ.",

  // ─── Sequence ──────────────────────────────────────────────
  seqItems: "Bảng các element sẽ hover lần lượt.\n\n" +
            "Mỗi dòng = 1 hover.\n" +
            "Có delayBefore/delayAfter (ms) để điều chỉnh timing.\n\n" +
            "Dùng cho multi-level menu: hover cha → chờ → hover con → …",

  seqSelector: "Selector của element cho hover này.\nBắt buộc — không để trống.",
  seqIndex: "Vị trí element khi selector khớp nhiều.\nDefault 1.",
  seqDelayBefore: "Chờ trước khi hover (ms).",
  seqDelayAfter: "Chờ sau khi hover (ms).",

  // ─── Preview ───────────────────────────────────────────────
  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const HOVER_CSS = /* css */ `
.hov-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.hov-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.hov-mode-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.hov-mode-btn {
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
.hov-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.hov-mode-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.hov-mode-btn-icon { font-size: 18px; line-height: 1; }
.hov-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.hov-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.hov-mode-btn.active .hov-mode-btn-desc { color: #93c5fd; }

.hov-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.hov-section:last-child { margin-bottom: 0; }
.hov-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.hov-section-title .hov-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.hov-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.hov-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.hov-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.hov-field {
  display: flex; flex-direction: column; gap: 4px;
}
.hov-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.hov-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.hov-field .hov-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.hov-field input[type=text],
.hov-field input[type=number],
.hov-field select {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.hov-field input:focus,
.hov-field select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.hov-field input::placeholder { color: var(--text-4); font-style: italic; }

.hov-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}

/* ---- Sequence table ---- */
.hov-seq-table {
  display: flex; flex-direction: column;
  border: 1px solid var(--border-1);
  border-radius: 6px;
  overflow: hidden;
  background: var(--bg-panel);
}
.hov-seq-head {
  display: grid;
  grid-template-columns: 26px minmax(140px, 1fr) 56px 76px 76px auto;
  gap: 6px; padding: 6px 8px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-1);
  font-size: 10px; font-weight: 700;
  color: var(--text-3); text-transform: uppercase;
  letter-spacing: .04em; align-items: center;
}
.hov-seq-row {
  display: grid;
  grid-template-columns: 26px minmax(140px, 1fr) 56px 76px 76px auto;
  gap: 6px; padding: 6px 8px;
  border-bottom: 1px solid var(--border-1);
  align-items: center;
  transition: background .08s;
}
.hov-seq-row:last-child { border-bottom: none; }
.hov-seq-row:hover { background: var(--bg-elevated); }
.hov-seq-row input[type=text],
.hov-seq-row input[type=number] {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 7px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.hov-seq-row input:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.hov-seq-no {
  text-align: center; color: var(--text-4);
  font-family: ui-monospace, monospace;
  font-size: 11px; font-weight: 600;
}
.hov-seq-actions {
  display: flex; gap: 2px; justify-content: flex-end;
}

.hov-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
  transition: background .12s, color .12s;
}
.hov-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.hov-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.hov-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

.hov-empty-box {
  padding: 18px; text-align: center;
  color: var(--text-4); font-size: 11.5px;
  font-style: italic;
  border: 1px dashed var(--border-2);
  border-radius: 5px;
}

/* ---- Preview ---- */
.hov-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.hov-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.hov-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.hov-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.hov-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.hov-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.hov-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.hov-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.hov-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.hov-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.hov-preview-code {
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
  .hov-mode-grid { grid-template-columns: 1fr; }
  .hov-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .hov-grid-2 { grid-template-columns: 1fr; }
  .hov-seq-head { display: none; }
  .hov-seq-row {
    grid-template-columns: 26px 1fr auto;
    grid-template-areas:
      "no sel act"
      "no idx act"
      "no pre act"
      "no post act";
    gap: 4px;
  }
  .hov-seq-row > .hov-seq-no { grid-area: no; align-self: start; margin-top: 4px; }
  .hov-seq-row input[data-hov-seq="selector"] { grid-area: sel; }
  .hov-seq-row input[data-hov-seq="index"]    { grid-area: idx; }
  .hov-seq-row input[data-hov-seq="delayBefore"] { grid-area: pre; }
  .hov-seq-row input[data-hov-seq="delayAfter"]  { grid-area: post; }
  .hov-seq-actions { grid-area: act; align-self: start; margin-top: 4px; }
}
`;

injectCss("paw-panel-hover", HOVER_CSS);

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
  return HOVER_MODES.some(x => x.value === m) ? m : "simple";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "simple")           b.params.simple      = JSON.parse(JSON.stringify(HOVER_SIMPLE_DEFAULTS));
    else if (mode === "conditional") b.params.conditional = JSON.parse(JSON.stringify(HOVER_CONDITIONAL_DEFAULTS));
    else if (mode === "sequence")    b.params.sequence    = { items: [] };
  } else if (mode === "sequence" && !Array.isArray(sub.items)) {
    sub.items = [];
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getIndex(sub) {
  const n = Number(sub?.index);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

function getPreCondition(sub) {
  if (!sub.preCondition || typeof sub.preCondition !== "object" || Array.isArray(sub.preCondition)) {
    sub.preCondition = { state: "visible", textMatch: "" };
  }
  return sub.preCondition;
}

function getWaitAfter(sub) {
  if (!sub.waitAfter || typeof sub.waitAfter !== "object" || Array.isArray(sub.waitAfter)) {
    sub.waitAfter = {
      kind: "none", time: 0, selector: "", state: "visible",
      waitUntil: "load", urlPattern: "", method: "any"
    };
  }
  return sub.waitAfter;
}

function getSeqItems(b) {
  const sub = getSub(b, "sequence");
  if (!Array.isArray(sub.items)) sub.items = [];
  return sub.items;
}

function getSeqItem(idx, b) {
  const list = getSeqItems(b);
  const it = list[idx];
  if (!it || typeof it !== "object") return null;
  if (typeof it.selector !== "string") it.selector = "";
  if (typeof it.index !== "number" || it.index < 1) it.index = 1;
  if (typeof it.delayBefore !== "number" || it.delayBefore < 0) it.delayBefore = 0;
  if (typeof it.delayAfter !== "number" || it.delayAfter < 0) it.delayAfter = 100;
  return it;
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderHoverPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "simple"      ? renderSimpleMode(b)      : ""}
    ${mode === "conditional" ? renderConditionalMode(b) : ""}
    ${mode === "sequence"    ? renderSequenceMode(b)    : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = HOVER_MODES.map(m => `
    <button type="button"
            class="hov-mode-btn${m.value === currentMode ? " active" : ""}"
            data-hov-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="hov-mode-btn-icon">${m.icon}</span>
      <span class="hov-mode-btn-label">${esc(m.label)}</span>
      <span class="hov-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="hov-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = HOVER_MODES.find(m => m.value === mode) || HOVER_MODES[0];
  return `<div class="hov-actions-bar">
    ${tip(TIP.mode)}
    <span class="hov-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — TARGET SECTION (dùng chung 3 mode)
// ============================================================
function renderTargetSection(sub) {
  const selector = sub.selector || "";
  const index = getIndex(sub);

  return `
    <div class="hov-field">
      <div class="pf-label-row">
        <label>Selector <span style="color:var(--accent-red)">*</span></label>
        ${tip(TIP.selector)}
      </div>
      <input type="text" data-hov-field="selector"
             value="${esc(selector)}"
             placeholder="VD: #menu-item, .dropdown-trigger"
             spellcheck="false">
    </div>

    <div class="hov-field">
      <div class="pf-label-row">
        <label>Index</label>
        ${tip(TIP.index)}
      </div>
      <input type="number" data-hov-field="index"
             value="${index}" min="1" step="1" placeholder="1">
    </div>
  `;
}

// ============================================================
// RENDER — SIMPLE MODE
// ============================================================
function renderSimpleMode(b) {
  const sub = getSub(b, "simple");

  return `
    <div class="hov-hint-box info">
      ⓘ Config riêng cho mode <b>Cơ bản</b> — không ảnh hưởng mode khác.
    </div>

    <div class="hov-section">
      <div class="hov-section-title">🎯 Target</div>
      ${renderTargetSection(sub)}
    </div>
  `;
}

// ============================================================
// RENDER — CONDITIONAL MODE
// ============================================================
function renderConditionalMode(b) {
  const sub = getSub(b, "conditional");
  const pre = getPreCondition(sub);
  const wait = getWaitAfter(sub);

  const preStateOpts = PRE_STATES.map(x =>
    `<option value="${esc(x.value)}" ${x.value === pre.state ? "selected" : ""}>${esc(x.label)}</option>`
  ).join("");

  const waitKindOpts = WAIT_AFTER_KINDS.map(x =>
    `<option value="${esc(x.value)}" ${x.value === wait.kind ? "selected" : ""}>${x.icon} ${esc(x.label)}</option>`
  ).join("");

  let waitSubFields = "";
  if (wait.kind === "time") {
    const time = Math.max(0, Number(wait.time) || 0);
    waitSubFields = `
      <div class="hov-field">
        <div class="pf-label-row"><label>Thời gian (ms)</label>${tip(TIP.waitTime)}</div>
        <input type="number" data-hov-wait="time"
               value="${time}" min="0" step="100"
               placeholder="VD: 500">
      </div>
    `;
  } else if (wait.kind === "element") {
    const stateOpts = WAIT_AFTER_STATES.map(s =>
      `<option value="${esc(s.value)}" ${s.value === (wait.state || "visible") ? "selected" : ""}>${esc(s.label)}</option>`
    ).join("");
    waitSubFields = `
      <div class="hov-field">
        <div class="pf-label-row"><label>Selector</label>${tip(TIP.waitSelector)}</div>
        <input type="text" data-hov-wait="selector"
               value="${esc(wait.selector || "")}"
               placeholder="VD: .submenu, #tooltip"
               spellcheck="false">
      </div>
      <div class="hov-field">
        <div class="pf-label-row"><label>Trạng thái</label>${tip(TIP.waitState)}</div>
        <select data-hov-wait="state">${stateOpts}</select>
      </div>
    `;
  } else if (wait.kind === "nav") {
    const wuOpts = WAIT_AFTER_NAV_STATES.map(s =>
      `<option value="${esc(s.value)}" ${s.value === (wait.waitUntil || "load") ? "selected" : ""}>${esc(s.label)}</option>`
    ).join("");
    waitSubFields = `
      <div class="hov-field">
        <div class="pf-label-row"><label>Chờ đến khi</label>${tip(TIP.waitUntil)}</div>
        <select data-hov-wait="waitUntil">${wuOpts}</select>
      </div>
    `;
  } else if (wait.kind === "net") {
    const methodOpts = WAIT_AFTER_NET_METHODS.map(m =>
      `<option value="${esc(m)}" ${m === (wait.method || "any") ? "selected" : ""}>${m === "any" ? "any (bất kỳ)" : m}</option>`
    ).join("");
    waitSubFields = `
      <div class="hov-field">
        <div class="pf-label-row"><label>URL pattern (regex)</label>${tip(TIP.waitUrl)}</div>
        <input type="text" data-hov-wait="urlPattern"
               value="${esc(wait.urlPattern || "")}"
               placeholder="VD: api/menu"
               spellcheck="false">
      </div>
      <div class="hov-field">
        <div class="pf-label-row"><label>Method</label>${tip(TIP.waitMethod)}</div>
        <select data-hov-wait="method">${methodOpts}</select>
      </div>
    `;
  }

  return `
    <div class="hov-hint-box info">
      ⓘ Config riêng cho mode <b>Có điều kiện</b> — không ảnh hưởng mode khác.
    </div>

    <div class="hov-section">
      <div class="hov-section-title">🎯 Target</div>
      ${renderTargetSection(sub)}
    </div>

    <div class="hov-section">
      <div class="hov-section-title">
        ✓ Pre-condition
        ${tip("Kiểm tra trạng thái + text trước khi hover.\nNếu fail → throw error.")}
      </div>
      <div class="hov-grid-2">
        <div class="hov-field">
          <div class="pf-label-row"><label>Trạng thái</label>${tip(TIP.preState)}</div>
          <select data-hov-pre="state">${preStateOpts}</select>
        </div>
        <div class="hov-field">
          <div class="pf-label-row"><label>Text match (regex)</label>${tip(TIP.preText)}</div>
          <input type="text" data-hov-pre="textMatch"
                 value="${esc(pre.textMatch || "")}"
                 placeholder="VD: ^Menu$"
                 spellcheck="false">
        </div>
      </div>
    </div>

    <div class="hov-section">
      <div class="hov-section-title">⏳ Wait after hover</div>

      <div class="hov-field">
        <div class="pf-label-row"><label>Loại chờ</label>${tip(TIP.waitKind)}</div>
        <select data-hov-wait="kind">${waitKindOpts}</select>
      </div>

      ${waitSubFields}
    </div>
  `;
}

// ============================================================
// RENDER — SEQUENCE MODE
// ============================================================
function renderSequenceMode(b) {
  const items = getSeqItems(b);

  return `
    <div class="hov-hint-box info">
      ⓘ Config riêng cho mode <b>Chuỗi</b> — không ảnh hưởng mode khác.<br>
      Dùng cho multi-level menu: hover cha → chờ submenu → hover con → ...
    </div>

    <div class="hov-section">
      <div class="hov-section-title">
        🎬 Danh sách hover
        ${tip(TIP.seqItems)}
        <span class="hov-title-tail">${items.length} hover${items.length !== 1 ? "s" : ""}</span>
      </div>

      ${items.length === 0
        ? `<div class="hov-empty-box">Chưa có hover nào. Bấm "+ Thêm hover" để bắt đầu.</div>`
        : `<div class="hov-seq-table">
            <div class="hov-seq-head">
              <span>#</span>
              <span>Selector</span>
              <span>Index</span>
              <span>Delay trước</span>
              <span>Delay sau</span>
              <span></span>
            </div>
            ${items.map((it, i) => renderSeqRow(it, i, items.length)).join("")}
          </div>`
      }
      <button type="button" class="add-binding-btn" data-hov-add-item>
        + Thêm hover
      </button>
    </div>
  `;
}

function renderSeqRow(it, idx, total) {
  const selector = String(it?.selector || "");
  const index = Number(it?.index) || 1;
  const delayBefore = Math.max(0, Number(it?.delayBefore) || 0);
  const delayAfter = Math.max(0, Number(it?.delayAfter) || 0);

  return `<div class="hov-seq-row" data-hov-seq-idx="${idx}">
    <span class="hov-seq-no">${idx + 1}</span>
    <input type="text" data-hov-seq="selector" data-hov-seq-idx="${idx}"
           value="${esc(selector)}"
           placeholder="VD: #menu-products"
           spellcheck="false">
    <input type="number" data-hov-seq="index" data-hov-seq-idx="${idx}"
           value="${index}" min="1" step="1" placeholder="1">
    <input type="number" data-hov-seq="delayBefore" data-hov-seq-idx="${idx}"
           value="${delayBefore}" min="0" step="50" placeholder="0">
    <input type="number" data-hov-seq="delayAfter" data-hov-seq-idx="${idx}"
           value="${delayAfter}" min="0" step="50" placeholder="100">
    <span class="hov-seq-actions">
      <button type="button" class="hov-icon-btn"
              data-hov-seq-up data-hov-seq-idx="${idx}"
              title="Lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="hov-icon-btn"
              data-hov-seq-down data-hov-seq-idx="${idx}"
              title="Xuống" ${idx === total - 1 ? "disabled" : ""}>▼</button>
      <button type="button" class="hov-icon-btn danger"
              data-hov-seq-del data-hov-seq-idx="${idx}"
              title="Xóa">🗑</button>
    </span>
  </div>`;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = HOVER_MODES.find(m => m.value === mode) || HOVER_MODES[0];
  const chips = [];

  chips.push(`<span class="hov-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  const sub = getSub(b, mode);

  if (mode === "simple" || mode === "conditional") {
    const sel = String(sub.selector || "").slice(0, 30);
    chips.push(`<span class="hov-chip gray">${esc(sel || "(chưa có)")}</span>`);
    if (sub.index > 1) chips.push(`<span class="hov-chip gray">idx=${sub.index}</span>`);
    if (mode === "conditional") {
      const pre = getPreCondition(sub);
      const w = getWaitAfter(sub);
      if (pre.state) chips.push(`<span class="hov-chip green">pre:${esc(pre.state)}</span>`);
      if (w.kind && w.kind !== "none") chips.push(`<span class="hov-chip amber">wait:${esc(w.kind)}</span>`);
    }
  } else if (mode === "sequence") {
    const n = Array.isArray(sub.items) ? sub.items.length : 0;
    chips.push(`<span class="hov-chip green">${n} hover${n !== 1 ? "s" : ""}</span>`);
    if (n === 0) chips.push(`<span class="hov-chip red">⚠ rỗng</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="hov-section">
    <div class="hov-section-title">👁 Preview</div>
    <div class="hov-preview">
      <div class="hov-preview-label">Tóm tắt</div>
      <div class="hov-preview-summary">${chips.join("")}</div>
      <div class="hov-preview-label">JSON sẽ lưu</div>
      <div class="hov-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

// ============================================================
// BUILD PREVIEW JSON
// ============================================================
function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "hover", mode };

  if (mode === "simple" && p.simple && typeof p.simple === "object") {
    obj.simple = JSON.parse(JSON.stringify(p.simple));
  } else if (mode === "conditional" && p.conditional && typeof p.conditional === "object") {
    obj.conditional = JSON.parse(JSON.stringify(p.conditional));
  } else if (mode === "sequence" && p.sequence && typeof p.sequence === "object") {
    obj.sequence = {
      items: Array.isArray(p.sequence.items)
        ? JSON.parse(JSON.stringify(p.sequence.items))
        : []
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
      input = `<input type="checkbox" data-hov-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-hov-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-hov-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="hov-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="hov-section">
    <div class="hov-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindHoverPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "simple")           bindSimpleMode(root, b, ctx);
  else if (mode === "conditional") bindConditionalMode(root, b, ctx);
  else if (mode === "sequence")    bindSequenceMode(root, b, ctx);

  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-hov-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.hovMode;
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
// BIND — TARGET FIELDS (selector + index)
// ============================================================
function bindTargetFields(root, sub, b, ctx) {
  const selInput = root.querySelector('[data-hov-field="selector"]');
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

  const idxInput = root.querySelector('[data-hov-field="index"]');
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
// BIND — SIMPLE MODE
// ============================================================
function bindSimpleMode(root, b, ctx) {
  const sub = getSub(b, "simple");
  bindTargetFields(root, sub, b, ctx);
}

// ============================================================
// BIND — CONDITIONAL MODE
// ============================================================
function bindConditionalMode(root, b, ctx) {
  const sub = getSub(b, "conditional");
  const pre = getPreCondition(sub);
  const wait = getWaitAfter(sub);

  bindTargetFields(root, sub, b, ctx);

  // Pre-condition fields
  root.querySelectorAll("[data-hov-pre]").forEach(el => {
    const field = el.dataset.hovPre;
    const commit = () => {
      const v = el.value;
      if (pre[field] === v) return;
      pre[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    if (el.tagName === "SELECT") el.addEventListener("change", commit);
    else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });

  // Wait-after — kind re-render để show/hide sub-fields
  const kindSel = root.querySelector('[data-hov-wait="kind"]');
  if (kindSel) {
    kindSel.addEventListener("change", () => {
      const v = kindSel.value;
      if (wait.kind === v) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      wait.kind = v;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // Wait-after — sub fields
  root.querySelectorAll("[data-hov-wait]").forEach(el => {
    const field = el.dataset.hovWait;
    if (field === "kind") return;

    const commit = () => {
      let v;
      if (el.type === "number") {
        v = el.value === "" ? 0 : Number(el.value);
        if (!Number.isFinite(v) || v < 0) v = 0;
      } else {
        v = el.value;
      }
      if (wait[field] === v) return;
      wait[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };

    if (el.tagName === "SELECT") {
      el.addEventListener("change", commit);
    } else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });
}

// ============================================================
// BIND — SEQUENCE MODE
// ============================================================
function bindSequenceMode(root, b, ctx) {
  const items = getSeqItems(b);

  // Add item
  const addBtn = root.querySelector("[data-hov-add-item]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      items.push(JSON.parse(JSON.stringify(HOVER_SEQ_ITEM_DEFAULTS)));
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      // Focus selector input của row cuối
      setTimeout(() => {
        const inputs = root.querySelectorAll('[data-hov-seq="selector"]');
        const last = inputs[inputs.length - 1];
        if (last) last.focus();
      }, 30);
    });
  }

  // Field edits
  root.querySelectorAll("[data-hov-seq][data-hov-seq-idx]").forEach(el => {
    const field = el.dataset.hovSeq;
    const idx = parseInt(el.dataset.hovSeqIdx, 10);

    const commit = () => {
      const it = getSeqItem(idx, b);
      if (!it) return;
      let v;
      if (el.type === "number") {
        v = el.value === "" ? 0 : Number(el.value);
        if (!Number.isFinite(v) || v < 0) v = 0;
        if (field === "index" && v < 1) v = 1;
      } else {
        v = el.value;
      }
      if (it[field] === v) return;
      it[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      if (field === "selector" || field === "index") {
        refreshPreview(root, b, ctx);
      }
    };

    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });

  // Move up
  root.querySelectorAll("[data-hov-seq-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.hovSeqIdx, 10);
      if (idx <= 0 || idx >= items.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Move down
  root.querySelectorAll("[data-hov-seq-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.hovSeqIdx, 10);
      if (idx < 0 || idx >= items.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [items[idx], items[idx + 1]] = [items[idx + 1], items[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Delete
  root.querySelectorAll("[data-hov-seq-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.hovSeqIdx, 10);
      if (idx < 0 || idx >= items.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      items.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-hov-adv]").forEach(el => {
    const key = el.dataset.hovAdv;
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
  const preview = root.querySelector(".hov-preview");
  if (!preview) return;
  const mode = getMode(b);
  const modeInfo = HOVER_MODES.find(m => m.value === mode) || HOVER_MODES[0];
  const sub = getSub(b, mode);

  const summaryEl = preview.querySelector(".hov-preview-summary");
  if (summaryEl) {
    const chips = [`<span class="hov-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    if (mode === "simple" || mode === "conditional") {
      const sel = String(sub.selector || "").slice(0, 30);
      chips.push(`<span class="hov-chip gray">${esc(sel || "(chưa có)")}</span>`);
      if (sub.index > 1) chips.push(`<span class="hov-chip gray">idx=${sub.index}</span>`);
      if (mode === "conditional") {
        const pre = getPreCondition(sub);
        const w = getWaitAfter(sub);
        if (pre.state) chips.push(`<span class="hov-chip green">pre:${esc(pre.state)}</span>`);
        if (w.kind && w.kind !== "none") chips.push(`<span class="hov-chip amber">wait:${esc(w.kind)}</span>`);
      }
    } else if (mode === "sequence") {
      const n = Array.isArray(sub.items) ? sub.items.length : 0;
      chips.push(`<span class="hov-chip green">${n} hover${n !== 1 ? "s" : ""}</span>`);
      if (n === 0) chips.push(`<span class="hov-chip red">⚠ rỗng</span>`);
    }

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".hov-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("hover", {
  render: (b, ctx) => renderHoverPanel(b, ctx),
  bind:   (b, ctx) => bindHoverPanel(b, ctx)
});