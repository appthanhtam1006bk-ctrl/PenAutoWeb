// ============================================================
// PenAutoWeb — Panel: click (master)
// ⭐ v3.14.1: 3 mode — simple / conditional / sequence
//             + NESTED structure: b.params.simple / .conditional / .sequence
//             + Fix bug: mỗi mode có config độc lập, không share selector
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  CLICK_MODES,
  CLICK_MODIFIERS,
  CLICK_BUTTONS,
  CLICK_PRE_STATES,
  CLICK_WAIT_KINDS,
  CLICK_PRESETS,
  CLICK_SEQ_STEP_DEFAULTS,
  CLICK_SIMPLE_DEFAULTS,
  CLICK_CONDITIONAL_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ click:\n\n• Cơ bản      — Click thông thường\n• Có điều kiện — Kiểm tra state + wait after\n• Chuỗi       — Nhiều click liên tiếp\n\nMỗi mode có config riêng — đổi mode không ghi đè.",
  selector: "Selector của element cần click.\n\nHỗ trợ:\n  • CSS:   #submit, .btn\n  • XPath: //button[@type='submit']\n  • text= : text=Đăng nhập\n  • aria= : aria=Submit",
  index: "Vị trí khi selector khớp nhiều element.\n• 1 = đầu tiên\n• 2 = thứ hai\n• ...",
  button: "Nút chuột:\n• Trái — click thường\n• Phải — mở context menu\n• Giữa — scroll hoặc mở tab mới",
  clickCount: "Số lần click:\n• 1 — click thường\n• 2 — double click\n• 3 — triple click (chọn đoạn văn)",
  modifiers: "Phím bổ trợ khi click:\n• Ctrl  — mở tab mới (link)\n• Shift — chọn range (list)\n• Alt   — download trực tiếp\n• Meta  — Cmd trên Mac",
  fallback: "Danh sách selector dự phòng.\nNếu selector chính fail → thử lần lượt.\nVD: selector chính 'button.primary' fallback '#submit'",
  scrollIntoView: "Tự cuộn element vào viewport trước khi click.\nTắt nếu element đã visible.",
  trusted: "Dùng CDP — mô phỏng user gesture thật (isTrusted=true).\nCần Chrome 116+ · có banner vàng khi attach debugger.",
  preState: "Trạng thái element phải đạt trước khi click:\n• Hiển thị   — Visible\n• Trong DOM  — Có trong DOM (dù ẩn)\n• Enabled    — Không bị disabled\n• Disabled   — Bị disabled",
  preText: "Kiểm tra text content của element.\nHỗ trợ regex.\nĐể trống = bỏ qua.\n\nVD: ^OK$  hoặc  Xác nhận",
  waitKind: "Sau khi click, chờ:\n• Không      — Không chờ\n• Thời gian  — Chờ N ms\n• Element    — Chờ element xuất hiện\n• Page load  — Chờ page load\n• Request    — Chờ request HTTP",
  waitTime: "Số mili-giây cần chờ.\nVD: 500, 1000, 2000",
  waitSelector: "Selector element cần chờ xuất hiện sau click.",
  waitState: "Trạng thái element cần chờ:\n• Hiển thị / Trong DOM / Ẩn / Mất khỏi DOM",
  waitUntil: "Trạng thái page cần chờ:\n• load / domcontentloaded / networkidle",
  waitUrl: "Pattern URL của request cần chờ (regex).\nVD: api/orders",
  waitMethod: "Method HTTP của request cần chờ.",
  seqFallback: "Selector mặc định cho các item có selector rỗng.\nNếu 1 item không có selector riêng → dùng selector này.",
  seqItems: "Bảng các click sẽ chạy lần lượt.\nMỗi dòng = 1 click.\nCó delayBefore/delayAfter (ms) để điều chỉnh timing.",
  seqPreset: "Chèn nhanh mẫu click:\n• Double click · Triple click\n• Ctrl+click · Shift+click\n• Right click"
};

// ============================================================
// CSS
// ============================================================
const CLICK_CSS = /* css */ `
.clk-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.clk-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.clk-mode-grid {
  display: grid; grid-template-columns: repeat(3, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.clk-mode-btn {
  font: inherit; padding: 10px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.clk-mode-btn:hover { background: var(--bg-elevated); border-color: var(--border-2); color: var(--text-1); }
.clk-mode-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.clk-mode-btn-icon { font-size: 18px; line-height: 1; }
.clk-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.clk-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.clk-mode-btn.active .clk-mode-btn-desc { color: #93c5fd; }

.clk-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.clk-section:last-child { margin-bottom: 0; }
.clk-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3); padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.clk-section-title .clk-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.clk-hint-box {
  padding: 6px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11px;
  color: var(--text-3);
  font-style: italic;
  line-height: 1.5;
}
.clk-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}

.clk-field {
  display: flex; flex-direction: column; gap: 4px;
}
.clk-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.clk-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.clk-field .clk-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.clk-field input[type=text],
.clk-field input[type=number],
.clk-field select {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.clk-field input:focus,
.clk-field select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.clk-field input::placeholder { color: var(--text-4); font-style: italic; }

.clk-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}
.clk-grid-3 {
  display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px;
}

.clk-mods-row {
  display: flex; flex-wrap: wrap; gap: 8px 12px;
  padding: 4px 0;
}
.clk-mod-check {
  display: inline-flex; align-items: center; gap: 5px;
  font-size: 11.5px; color: var(--text-3);
  cursor: pointer; user-select: none;
  padding: 4px 8px; border-radius: 4px;
  border: 1px solid transparent;
  transition: background .12s, color .12s, border-color .12s;
}
.clk-mod-check:hover { background: var(--bg-elevated); color: var(--text-1); }
.clk-mod-check input[type=checkbox] {
  accent-color: var(--accent-blue-d);
  width: 14px; height: 14px; margin: 0; cursor: pointer;
}
.clk-mod-check:has(input:checked) {
  background: #1e3a5f; color: #93c5fd;
  font-weight: 600; border-color: var(--accent-blue-d);
}

.clk-check-row {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 0; cursor: pointer;
  user-select: none; font-size: 12px; color: var(--text-2);
}
.clk-check-row input[type=checkbox] {
  width: 15px; height: 15px;
  accent-color: var(--accent-blue-d);
  cursor: pointer; flex-shrink: 0;
}
.clk-check-row .clk-check-hint {
  font-size: 10.5px; color: var(--text-4);
  font-style: italic; margin-left: 4px;
}

/* Fallback list */
.clk-fallback-list {
  display: flex; flex-direction: column; gap: 5px;
  margin-top: 4px;
}
.clk-fallback-row {
  display: grid; grid-template-columns: 22px 1fr auto;
  gap: 6px; align-items: center;
  padding: 5px 8px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 5px;
}
.clk-fallback-idx {
  display: inline-flex;
  align-items: center; justify-content: center;
  width: 20px; height: 20px; border-radius: 50%;
  background: var(--bg-elevated); color: var(--text-3);
  font-size: 10px; font-weight: 700;
  font-family: ui-monospace, monospace;
}
.clk-fallback-row input[type=text] {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 7px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.clk-fallback-row input:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}

/* Sequence table */
.clk-seq-table {
  display: flex; flex-direction: column;
  border: 1px solid var(--border-1);
  border-radius: 6px; overflow: hidden;
  background: var(--bg-panel);
}
.clk-seq-head {
  display: grid;
  grid-template-columns: 26px minmax(0, 1.4fr) 60px 100px 60px minmax(0, 1fr) 60px 60px auto;
  gap: 6px; padding: 6px 8px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-1);
  font-size: 10px; font-weight: 700;
  color: var(--text-3); text-transform: uppercase;
  letter-spacing: .04em; align-items: center;
}
.clk-seq-row {
  display: grid;
  grid-template-columns: 26px minmax(0, 1.4fr) 60px 100px 60px minmax(0, 1fr) 60px 60px auto;
  gap: 6px; padding: 6px 8px;
  border-bottom: 1px solid var(--border-1);
  align-items: center;
  transition: background .08s;
}
.clk-seq-row:last-child { border-bottom: none; }
.clk-seq-row:hover { background: var(--bg-elevated); }
.clk-seq-col-no {
  text-align: center; color: var(--text-4);
  font-family: ui-monospace, monospace;
  font-size: 11px; font-weight: 600;
}
.clk-seq-row input[type=text],
.clk-seq-row input[type=number],
.clk-seq-row select {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 6px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.clk-seq-row input:focus,
.clk-seq-row select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.clk-seq-mods {
  display: flex; gap: 4px; align-items: center;
  min-width: 0;
}
.clk-seq-mod {
  display: inline-flex; align-items: center; gap: 2px;
  font-size: 10px; padding: 2px 4px;
  border-radius: 3px; cursor: pointer;
  color: var(--text-3);
  user-select: none;
  transition: background .12s, color .12s;
}
.clk-seq-mod:hover { background: var(--bg-hover); color: var(--text-1); }
.clk-seq-mod input[type=checkbox] {
  width: 11px; height: 11px; margin: 0;
  accent-color: var(--accent-blue-d);
  cursor: pointer;
}
.clk-seq-mod:has(input:checked) {
  background: #1e3a5f; color: #93c5fd; font-weight: 600;
}
.clk-seq-actions {
  display: flex; gap: 2px; justify-content: flex-end;
}

.clk-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
  transition: background .12s, color .12s;
}
.clk-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.clk-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.clk-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

.clk-empty-box {
  padding: 18px; text-align: center;
  color: var(--text-4); font-size: 11.5px;
  font-style: italic;
  border: 1px dashed var(--border-2);
  border-radius: 5px;
}

.clk-preset-bar {
  display: flex; flex-wrap: wrap; gap: 6px;
  padding: 6px 0;
}
.clk-preset-btn {
  font: inherit; font-size: 11px;
  padding: 5px 10px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated); color: var(--text-2);
  cursor: pointer;
  display: inline-flex; align-items: center; gap: 4px;
  transition: background .12s, border-color .12s, color .12s;
}
.clk-preset-btn:hover {
  background: var(--bg-hover); color: var(--text-1);
  border-color: var(--accent-blue);
}
.clk-preset-btn:active {
  background: var(--accent-blue-d);
  border-color: #1d4ed8; color: #fff;
}

/* Preview */
.clk-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.clk-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.clk-preview-summary {
  display: flex; flex-wrap: wrap;
  gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  font-size: 11.5px;
}
.clk-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.clk-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.clk-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.clk-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.clk-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.clk-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }

.clk-preview-code {
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  font-size: 11px;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 240px;
  overflow-y: auto;
  color: var(--accent-blue);
}

@media (max-width: 1000px) {
  .clk-mode-grid { grid-template-columns: 1fr; }
  .clk-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .clk-grid-2, .clk-grid-3 { grid-template-columns: 1fr; }
  .clk-seq-head, .clk-seq-row {
    grid-template-columns: 26px 1fr auto;
    grid-template-areas:
      "no sel act"
      "no opts opts"
      "no delays delays";
    gap: 4px;
  }
  .clk-seq-head { display: none; }
  .clk-seq-col-no { grid-area: no; align-self: start; margin-top: 4px; }
  .clk-seq-row input[data-clk-seq="selector"] { grid-area: sel; }
  .clk-seq-actions { grid-area: act; align-self: start; margin-top: 4px; }
}
`;

injectCss("paw-panel-click", CLICK_CSS);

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
// PARAMS ACCESSORS — nested per mode
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return CLICK_MODES.some(x => x.value === m) ? m : "simple";
}

/**
 * Trả về sub-object cho mode hiện tại.
 * Nếu chưa có → tạo default.
 */
function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "simple") {
      b.params.simple = JSON.parse(JSON.stringify(CLICK_SIMPLE_DEFAULTS));
    } else if (mode === "conditional") {
      b.params.conditional = JSON.parse(JSON.stringify(CLICK_CONDITIONAL_DEFAULTS));
    } else if (mode === "sequence") {
      b.params.sequence = { selector: "", index: 1, items: [] };
    }
  }
  return b.params[mode];
}

function getSub(b, mode) {
  return ensureSubObject(b, mode);
}

// ─── Simple/conditional accessors ──────────────────────────
function getIndex(sub) {
  const n = Number(sub?.index);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}
function getClickCount(sub) {
  const n = Number(sub?.clickCount);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}
function getModifiers(sub) {
  const m = sub?.modifiers;
  return Array.isArray(m) ? m : [];
}
function getFallback(sub) {
  const f = sub?.fallback;
  return Array.isArray(f) ? f : [];
}
function getPreCondition(sub) {
  if (!sub.preCondition || typeof sub.preCondition !== "object") {
    sub.preCondition = { state: "visible", textMatch: "" };
  }
  return sub.preCondition;
}
function getWaitAfter(sub) {
  if (!sub.waitAfter || typeof sub.waitAfter !== "object") {
    sub.waitAfter = {
      kind: "none", time: 0, selector: "", state: "visible",
      waitUntil: "load", urlPattern: "", method: "any"
    };
  }
  return sub.waitAfter;
}

// ─── Sequence accessors ────────────────────────────────────
function getSeqObj(b) {
  const s = getSub(b, "sequence");
  if (!Array.isArray(s.items)) s.items = [];
  return s;
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderClickPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(b, mode)}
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
  const btns = CLICK_MODES.map(m => `
    <button type="button"
            class="clk-mode-btn${m.value === currentMode ? " active" : ""}"
            data-clk-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="clk-mode-btn-icon">${m.icon}</span>
      <span class="clk-mode-btn-label">${esc(m.label)}</span>
      <span class="clk-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="clk-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(b, mode) {
  const modeInfo = CLICK_MODES.find(m => m.value === mode) || CLICK_MODES[0];
  return `<div class="clk-actions-bar">
    ${tip(TIP.mode)}
    <span class="clk-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — MODE SIMPLE
// ============================================================
function renderSimpleMode(b) {
  const sub = getSub(b, "simple");
  const selector = sub.selector || "";
  const index = getIndex(sub);
  const button = sub.button || "left";
  const clickCount = getClickCount(sub);
  const mods = getModifiers(sub);
  const scroll = sub.scrollIntoView !== false;
  const trusted = sub.trusted === true;
  const fallback = getFallback(sub);

  const buttonOpts = CLICK_BUTTONS.map(x =>
    `<option value="${esc(x.value)}" ${x.value === button ? "selected" : ""}>${esc(x.label)}</option>`
  ).join("");

  const modChecks = CLICK_MODIFIERS.map(m => `
    <label class="clk-mod-check" title="${esc(m.hint)}">
      <input type="checkbox" data-clk-mod="${esc(m.key)}" ${mods.includes(m.key) ? "checked" : ""}>
      <span>${esc(m.label)}</span>
    </label>
  `).join("");

  return `
    <div class="clk-hint-box info">
      ⓘ Config riêng cho mode <b>Cơ bản</b> — không ảnh hưởng mode khác.
    </div>

    <div class="clk-section">
      <div class="clk-section-title">🎯 Target</div>
      <div class="clk-field">
        <div class="pf-label-row">
          <label>Selector <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.selector)}
        </div>
        <input type="text" data-clk-field="selector"
               value="${esc(selector)}"
               placeholder="VD: #submit, .btn-primary, text=Đăng nhập"
               spellcheck="false">
      </div>

      <div class="clk-grid-3">
        <div class="clk-field">
          <div class="pf-label-row">
            <label>Index</label>
            ${tip(TIP.index)}
          </div>
          <input type="number" data-clk-field="index"
                 value="${index}" min="1" step="1" placeholder="1">
        </div>
        <div class="clk-field">
          <div class="pf-label-row">
            <label>Nút</label>
            ${tip(TIP.button)}
          </div>
          <select data-clk-field="button">${buttonOpts}</select>
        </div>
        <div class="clk-field">
          <div class="pf-label-row">
            <label>Số click</label>
            ${tip(TIP.clickCount)}
          </div>
          <input type="number" data-clk-field="clickCount"
                 value="${clickCount}" min="1" step="1" placeholder="1">
        </div>
      </div>
    </div>

    <div class="clk-section">
      <div class="clk-section-title">
        ⌨️ Phím bổ trợ
        ${tip(TIP.modifiers)}
      </div>
      <div class="clk-mods-row">${modChecks}</div>
    </div>

    <div class="clk-section">
      <div class="clk-section-title">
        🛡 Fallback selector
        ${tip(TIP.fallback)}
      </div>
      ${fallback.length === 0
        ? `<div class="clk-empty-box">Chưa có fallback — selector chính fail sẽ throw</div>`
        : `<div class="clk-fallback-list">
            ${fallback.map((f, i) => renderFallbackRow(f, i)).join("")}
          </div>`
      }
      <button type="button" class="add-binding-btn" data-clk-add-fallback>+ Thêm fallback</button>
    </div>

    <div class="clk-section">
      <div class="clk-section-title">⚙️ Tùy chọn</div>
      <label class="clk-check-row">
        <input type="checkbox" data-clk-check="scrollIntoView" ${scroll ? "checked" : ""}>
        <span>Tự cuộn element vào viewport</span>
        ${tip(TIP.scrollIntoView)}
      </label>
      <label class="clk-check-row">
        <input type="checkbox" data-clk-check="trusted" ${trusted ? "checked" : ""}>
        <span>Trusted (CDP — user gesture thật)</span>
        ${tip(TIP.trusted)}
      </label>
    </div>
  `;
}

function renderFallbackRow(sel, idx) {
  return `<div class="clk-fallback-row" data-clk-fb-idx="${idx}">
    <span class="clk-fallback-idx">${idx + 1}</span>
    <input type="text" data-clk-fb-field="selector" data-clk-fb-idx="${idx}"
           value="${esc(sel)}" placeholder="VD: #backup-btn"
           spellcheck="false">
    <button type="button" class="clk-icon-btn danger"
            data-clk-fb-del data-clk-fb-idx="${idx}"
            title="Xóa fallback">🗑</button>
  </div>`;
}

// ============================================================
// RENDER — MODE CONDITIONAL
// ============================================================
function renderConditionalMode(b) {
  const sub = getSub(b, "conditional");
  const selector = sub.selector || "";
  const index = getIndex(sub);
  const button = sub.button || "left";
  const clickCount = getClickCount(sub);
  const mods = getModifiers(sub);
  const scroll = sub.scrollIntoView !== false;
  const trusted = sub.trusted === true;
  const fallback = getFallback(sub);

  const pre = getPreCondition(sub);
  const preStateOpts = CLICK_PRE_STATES.map(x =>
    `<option value="${esc(x.value)}" ${x.value === pre.state ? "selected" : ""}>${esc(x.label)}</option>`
  ).join("");

  const wait = getWaitAfter(sub);
  const waitKindOpts = CLICK_WAIT_KINDS.map(x =>
    `<option value="${esc(x.value)}" ${x.value === wait.kind ? "selected" : ""}>${esc(x.label)}</option>`
  ).join("");

  const buttonOpts = CLICK_BUTTONS.map(x =>
    `<option value="${esc(x.value)}" ${x.value === button ? "selected" : ""}>${esc(x.label)}</option>`
  ).join("");

  const modChecks = CLICK_MODIFIERS.map(m => `
    <label class="clk-mod-check" title="${esc(m.hint)}">
      <input type="checkbox" data-clk-mod="${esc(m.key)}" ${mods.includes(m.key) ? "checked" : ""}>
      <span>${esc(m.label)}</span>
    </label>
  `).join("");

  return `
    <div class="clk-hint-box info">
      ⓘ Config riêng cho mode <b>Có điều kiện</b> — không ảnh hưởng mode khác.
    </div>

    <div class="clk-section">
      <div class="clk-section-title">🎯 Target</div>
      <div class="clk-field">
        <div class="pf-label-row">
          <label>Selector <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.selector)}
        </div>
        <input type="text" data-clk-field="selector"
               value="${esc(selector)}"
               placeholder="VD: #submit"
               spellcheck="false">
      </div>
      <div class="clk-grid-3">
        <div class="clk-field">
          <div class="pf-label-row"><label>Index</label>${tip(TIP.index)}</div>
          <input type="number" data-clk-field="index" value="${index}" min="1">
        </div>
        <div class="clk-field">
          <div class="pf-label-row"><label>Nút</label>${tip(TIP.button)}</div>
          <select data-clk-field="button">${buttonOpts}</select>
        </div>
        <div class="clk-field">
          <div class="pf-label-row"><label>Số click</label>${tip(TIP.clickCount)}</div>
          <input type="number" data-clk-field="clickCount" value="${clickCount}" min="1">
        </div>
      </div>
      <div class="clk-mods-row">${modChecks}</div>
    </div>

    <div class="clk-section">
      <div class="clk-section-title">
        ✓ Pre-condition
        ${tip("Kiểm tra trạng thái + text trước khi click.\nNếu fail → throw error.")}
      </div>
      <div class="clk-grid-2">
        <div class="clk-field">
          <div class="pf-label-row"><label>Trạng thái</label>${tip(TIP.preState)}</div>
          <select data-clk-pre="state">${preStateOpts}</select>
        </div>
        <div class="clk-field">
          <div class="pf-label-row"><label>Text match (regex)</label>${tip(TIP.preText)}</div>
          <input type="text" data-clk-pre="textMatch"
                 value="${esc(pre.textMatch || "")}"
                 placeholder="VD: ^OK$" spellcheck="false">
        </div>
      </div>
    </div>

    <div class="clk-section">
      <div class="clk-section-title">
        ⏳ Wait after click
        ${tip(TIP.waitKind)}
      </div>
      <div class="clk-field">
        <div class="pf-label-row"><label>Loại chờ</label></div>
        <select data-clk-wait="kind">${waitKindOpts}</select>
      </div>

      ${wait.kind === "time" ? `
        <div class="clk-field">
          <div class="pf-label-row"><label>Thời gian (ms)</label>${tip(TIP.waitTime)}</div>
          <input type="number" data-clk-wait="time" value="${Number(wait.time) || 0}" min="0" step="100" placeholder="500">
        </div>` : ""}

      ${wait.kind === "element" ? `
        <div class="clk-field">
          <div class="pf-label-row"><label>Selector</label>${tip(TIP.waitSelector)}</div>
          <input type="text" data-clk-wait="selector" value="${esc(wait.selector || "")}" placeholder="VD: #toast" spellcheck="false">
        </div>
        <div class="clk-field">
          <div class="pf-label-row"><label>Trạng thái</label>${tip(TIP.waitState)}</div>
          <select data-clk-wait="state">
            <option value="visible"  ${wait.state === "visible"  ? "selected" : ""}>Hiển thị</option>
            <option value="attached" ${wait.state === "attached" ? "selected" : ""}>Trong DOM</option>
            <option value="hidden"   ${wait.state === "hidden"   ? "selected" : ""}>Ẩn</option>
            <option value="detached" ${wait.state === "detached" ? "selected" : ""}>Mất khỏi DOM</option>
          </select>
        </div>` : ""}

      ${wait.kind === "nav" ? `
        <div class="clk-field">
          <div class="pf-label-row"><label>Chờ đến khi</label>${tip(TIP.waitUntil)}</div>
          <select data-clk-wait="waitUntil">
            <option value="load"             ${wait.waitUntil === "load"             ? "selected" : ""}>load</option>
            <option value="domcontentloaded" ${wait.waitUntil === "domcontentloaded" ? "selected" : ""}>domcontentloaded</option>
            <option value="networkidle"      ${wait.waitUntil === "networkidle"      ? "selected" : ""}>networkidle</option>
          </select>
        </div>` : ""}

      ${wait.kind === "net" ? `
        <div class="clk-field">
          <div class="pf-label-row"><label>URL pattern (regex)</label>${tip(TIP.waitUrl)}</div>
          <input type="text" data-clk-wait="urlPattern" value="${esc(wait.urlPattern || "")}" placeholder="VD: api/orders" spellcheck="false">
        </div>
        <div class="clk-field">
          <div class="pf-label-row"><label>Method</label>${tip(TIP.waitMethod)}</div>
          <select data-clk-wait="method">
            <option value="any"    ${wait.method === "any"    ? "selected" : ""}>any</option>
            <option value="GET"    ${wait.method === "GET"    ? "selected" : ""}>GET</option>
            <option value="POST"   ${wait.method === "POST"   ? "selected" : ""}>POST</option>
            <option value="PUT"    ${wait.method === "PUT"    ? "selected" : ""}>PUT</option>
            <option value="DELETE" ${wait.method === "DELETE" ? "selected" : ""}>DELETE</option>
            <option value="PATCH"  ${wait.method === "PATCH"  ? "selected" : ""}>PATCH</option>
          </select>
        </div>` : ""}
    </div>

    <div class="clk-section">
      <div class="clk-section-title">
        🛡 Fallback selector
        ${tip(TIP.fallback)}
      </div>
      ${fallback.length === 0
        ? `<div class="clk-empty-box">Chưa có fallback</div>`
        : `<div class="clk-fallback-list">
            ${fallback.map((f, i) => renderFallbackRow(f, i)).join("")}
          </div>`
      }
      <button type="button" class="add-binding-btn" data-clk-add-fallback>+ Thêm fallback</button>
    </div>

    <div class="clk-section">
      <div class="clk-section-title">⚙️ Tùy chọn</div>
      <label class="clk-check-row">
        <input type="checkbox" data-clk-check="scrollIntoView" ${scroll ? "checked" : ""}>
        <span>Tự cuộn element vào viewport</span>
        ${tip(TIP.scrollIntoView)}
      </label>
      <label class="clk-check-row">
        <input type="checkbox" data-clk-check="trusted" ${trusted ? "checked" : ""}>
        <span>Trusted (CDP)</span>
        ${tip(TIP.trusted)}
      </label>
    </div>
  `;
}

// ============================================================
// RENDER — MODE SEQUENCE
// ============================================================
function renderSequenceMode(b) {
  const seq = getSeqObj(b);
  const items = seq.items;

  return `
    <div class="clk-hint-box info">
      ⓘ Config riêng cho mode <b>Chuỗi</b> — không ảnh hưởng mode khác.
    </div>

    <div class="clk-section">
      <div class="clk-section-title">
        🎬 Preset nhanh
        ${tip(TIP.seqPreset)}
      </div>
      <div class="clk-preset-bar">
        ${CLICK_PRESETS.map((p, i) => `
          <button type="button" class="clk-preset-btn"
                  data-clk-preset="${i}"
                  title="${esc(p.label)}">
            <span>${p.icon}</span><span>${esc(p.label)}</span>
          </button>
        `).join("")}
      </div>
    </div>

    <div class="clk-section">
      <div class="clk-section-title">
        🎯 Fallback selector
        ${tip(TIP.seqFallback)}
      </div>
      <div class="clk-field">
        <input type="text" data-clk-seq-field="selector"
               value="${esc(seq.selector || "")}"
               placeholder="VD: #default-btn (áp dụng cho item có selector rỗng)"
               spellcheck="false">
      </div>
      <div class="clk-field">
        <div class="pf-label-row"><label>Index mặc định</label>${tip(TIP.index)}</div>
        <input type="number" data-clk-seq-field="index"
               value="${Number(seq.index) || 1}" min="1" step="1" placeholder="1">
      </div>
    </div>

    <div class="clk-section">
      <div class="clk-section-title">
        🎬 Click sequence
        ${tip(TIP.seqItems)}
        <span class="clk-title-tail">${items.length} click${items.length !== 1 ? "s" : ""}</span>
      </div>

      ${items.length === 0
        ? `<div class="clk-empty-box">Chưa có click nào. Bấm preset hoặc "+ Thêm click".</div>`
        : `<div class="clk-seq-table">
            <div class="clk-seq-head">
              <span>#</span>
              <span>Selector</span>
              <span>Index</span>
              <span>Nút</span>
              <span>Số</span>
              <span>Modifiers</span>
              <span>Delay trước</span>
              <span>Delay sau</span>
              <span></span>
            </div>
            ${items.map((s, i) => renderSeqRow(s, i, items.length)).join("")}
          </div>`
      }
      <button type="button" class="add-binding-btn" data-clk-add-seq>+ Thêm click</button>
    </div>
  `;
}

function renderSeqRow(s, idx, total) {
  const selector = String(s.selector || "");
  const index = Number(s.index) || 1;
  const button = s.button || "left";
  const clickCount = Number(s.clickCount) || 1;
  const mods = Array.isArray(s.modifiers) ? s.modifiers : [];
  const delayBefore = Number(s.delayBefore) || 0;
  const delayAfter = Number(s.delayAfter) || 0;

  const buttonOpts = CLICK_BUTTONS.map(x =>
    `<option value="${esc(x.value)}" ${x.value === button ? "selected" : ""}>${esc(x.label.replace("Chuột ", ""))}</option>`
  ).join("");

  const modChecks = CLICK_MODIFIERS.map(m => `
    <label class="clk-seq-mod" title="${esc(m.hint)}">
      <input type="checkbox" data-clk-seq-mod="${esc(m.key)}" data-clk-seq-idx="${idx}" ${mods.includes(m.key) ? "checked" : ""}>
      <span>${esc(m.label)}</span>
    </label>
  `).join("");

  return `<div class="clk-seq-row" data-clk-seq-idx="${idx}">
    <span class="clk-seq-col-no">${idx + 1}</span>
    <input type="text" data-clk-seq="selector" data-clk-seq-idx="${idx}"
           value="${esc(selector)}" placeholder="(kế thừa)" spellcheck="false">
    <input type="number" data-clk-seq="index" data-clk-seq-idx="${idx}"
           value="${index}" min="1" placeholder="1">
    <select data-clk-seq="button" data-clk-seq-idx="${idx}">${buttonOpts}</select>
    <input type="number" data-clk-seq="clickCount" data-clk-seq-idx="${idx}"
           value="${clickCount}" min="1" placeholder="1">
    <div class="clk-seq-mods">${modChecks}</div>
    <input type="number" data-clk-seq="delayBefore" data-clk-seq-idx="${idx}"
           value="${delayBefore}" min="0" step="50" placeholder="0">
    <input type="number" data-clk-seq="delayAfter" data-clk-seq-idx="${idx}"
           value="${delayAfter}" min="0" step="50" placeholder="100">
    <div class="clk-seq-actions">
      <button type="button" class="clk-icon-btn" data-clk-seq-up data-clk-seq-idx="${idx}"
              title="Lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="clk-icon-btn" data-clk-seq-down data-clk-seq-idx="${idx}"
              title="Xuống" ${idx === total - 1 ? "disabled" : ""}>▼</button>
      <button type="button" class="clk-icon-btn danger" data-clk-seq-del data-clk-seq-idx="${idx}"
              title="Xóa">🗑</button>
    </div>
  </div>`;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = CLICK_MODES.find(m => m.value === mode) || CLICK_MODES[0];
  const chips = [];

  chips.push(`<span class="clk-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  const sub = getSub(b, mode);

  if (mode === "simple" || mode === "conditional") {
    const sel = sub.selector || "(chưa có)";
    chips.push(`<span class="clk-chip gray">${esc(sel)}</span>`);
    const mods = getModifiers(sub);
    if (mods.length) chips.push(`<span class="clk-chip purple">${esc(mods.join("+"))}</span>`);
    const cnt = getClickCount(sub);
    if (cnt > 1) chips.push(`<span class="clk-chip amber">×${cnt}</span>`);
    if (sub.button && sub.button !== "left") {
      chips.push(`<span class="clk-chip gray">${esc(sub.button)}</span>`);
    }
    if (sub.trusted) chips.push(`<span class="clk-chip green">trusted</span>`);
  } else if (mode === "sequence") {
    const seq = getSeqObj(b);
    chips.push(`<span class="clk-chip purple">${seq.items.length} click</span>`);
    if (seq.selector) chips.push(`<span class="clk-chip gray">fb:${esc(seq.selector)}</span>`);
  }

  if (mode === "conditional") {
    const pre = getPreCondition(sub);
    if (pre.state) chips.push(`<span class="clk-chip green">pre:${esc(pre.state)}</span>`);
    const w = getWaitAfter(sub);
    if (w.kind && w.kind !== "none") {
      chips.push(`<span class="clk-chip amber">wait:${esc(w.kind)}</span>`);
    }
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="clk-section">
    <div class="clk-section-title">👁 Preview</div>
    <div class="clk-preview">
      <div class="clk-preview-label">Tóm tắt</div>
      <div class="clk-preview-summary">${chips.join("")}</div>
      <div class="clk-preview-label">JSON sẽ lưu</div>
      <div class="clk-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "click", mode };

  // Copy nested sub-objects (chỉ những gì đang có)
  if (p.simple && typeof p.simple === "object") {
    obj.simple = JSON.parse(JSON.stringify(p.simple));
  }
  if (p.conditional && typeof p.conditional === "object") {
    obj.conditional = JSON.parse(JSON.stringify(p.conditional));
  }
  if (p.sequence && typeof p.sequence === "object") {
    obj.sequence = JSON.parse(JSON.stringify(p.sequence));
  }

  // Advanced fields
  for (const f of ADVANCED_FIELDS) {
    if (p[f.key] !== undefined && p[f.key] !== "" && p[f.key] !== 0 && p[f.key] !== false) {
      obj[f.key] = p[f.key];
    }
  }

  try { return JSON.stringify(obj, null, 2); }
  catch { return "(lỗi serialize)"; }
}

// ============================================================
// RENDER — ADVANCED (7 fields chung)
// ============================================================
function renderAdvancedSection(b) {
  const fieldsHtml = ADVANCED_FIELDS.map(f => {
    const val = getNested(b.params, f.key);
    const req = f.required ? `<span style="color:var(--accent-red)">*</span>` : "";
    const tipText = f.hint ? esc(f.hint) : "";
    const tipEl = tipText ? `<span class="pf-tip" data-tip="${tipText}">?</span>` : "";
    let input;
    if (f.type === "checkbox") {
      input = `<input type="checkbox" data-clk-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-clk-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-clk-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="clk-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="clk-section">
    <div class="clk-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindClickPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "simple" || mode === "conditional") {
    bindCommonFields(root, b, ctx, mode);
    bindModifiers(root, b, ctx, mode);
    bindFallbackList(root, b, ctx, mode);
    bindChecks(root, b, ctx, mode);
    if (mode === "conditional") {
      bindPreCondition(root, b, ctx);
      bindWaitAfter(root, b, ctx);
    }
  } else if (mode === "sequence") {
    bindSequenceMode(root, b, ctx);
  }

  bindAdvanced(root, b, ctx);
}

// ---- Mode selector ----
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-clk-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.clkMode;
      if (getMode(b) === newMode) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();

      // Đảm bảo sub-object cho mode mới tồn tại (không copy từ mode cũ)
      ensureSubObject(b, newMode);

      b.params.mode = newMode;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Common fields (selector/index/button/clickCount) ----
function bindCommonFields(root, b, ctx, mode) {
  const sub = getSub(b, mode);
  root.querySelectorAll("[data-clk-field]").forEach(el => {
    const field = el.dataset.clkField;
    const commit = () => {
      let v;
      if (el.type === "number") {
        v = el.value === "" ? 1 : Number(el.value);
        if (!Number.isFinite(v) || v < 1) v = 1;
      } else {
        v = el.value;
      }
      if (sub[field] === v) return;
      sub[field] = v;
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

// ---- Modifiers ----
function bindModifiers(root, b, ctx, mode) {
  const sub = getSub(b, mode);
  root.querySelectorAll("[data-clk-mod]").forEach(cb => {
    cb.addEventListener("change", () => {
      const key = cb.dataset.clkMod;
      if (!Array.isArray(sub.modifiers)) sub.modifiers = [];
      const mods = sub.modifiers;
      const idx = mods.indexOf(key);
      if (cb.checked && idx < 0) mods.push(key);
      else if (!cb.checked && idx >= 0) mods.splice(idx, 1);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  });
}

// ---- Fallback list ----
function bindFallbackList(root, b, ctx, mode) {
  const sub = getSub(b, mode);

  const addBtn = root.querySelector("[data-clk-add-fallback]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      if (!Array.isArray(sub.fallback)) sub.fallback = [];
      sub.fallback.push("");
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  root.querySelectorAll("[data-clk-fb-field]").forEach(input => {
    const idx = parseInt(input.dataset.clkFbIdx, 10);
    const commit = () => {
      if (!Array.isArray(sub.fallback)) return;
      if (sub.fallback[idx] === input.value) return;
      sub.fallback[idx] = input.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    input.addEventListener("blur", commit);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); input.blur(); }
    });
  });

  root.querySelectorAll("[data-clk-fb-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.clkFbIdx, 10);
      if (!Array.isArray(sub.fallback)) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.fallback.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Checkboxes (scrollIntoView / trusted) ----
function bindChecks(root, b, ctx, mode) {
  const sub = getSub(b, mode);
  root.querySelectorAll("[data-clk-check]").forEach(cb => {
    cb.addEventListener("change", () => {
      const key = cb.dataset.clkCheck;
      sub[key] = cb.checked;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  });
}

// ---- Pre-condition (conditional mode) ----
function bindPreCondition(root, b, ctx) {
  const sub = getSub(b, "conditional");
  const pre = getPreCondition(sub);
  root.querySelectorAll("[data-clk-pre]").forEach(el => {
    const field = el.dataset.clkPre;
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
}

// ---- Wait after (conditional mode) ----
function bindWaitAfter(root, b, ctx) {
  const sub = getSub(b, "conditional");
  const wait = getWaitAfter(sub);
  root.querySelectorAll("[data-clk-wait]").forEach(el => {
    const field = el.dataset.clkWwait || el.dataset.clkWait;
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

      // khi đổi kind → re-render để show sub-fields
      if (field === "kind") {
        if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      }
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
}

// ---- Sequence mode ----
function bindSequenceMode(root, b, ctx) {
  const seq = getSeqObj(b);

  // Fallback selector + index (top-level của sequence)
  root.querySelectorAll("[data-clk-seq-field]").forEach(el => {
    const field = el.dataset.clkSeqField;
    const commit = () => {
      let v;
      if (el.type === "number") {
        v = el.value === "" ? 1 : Number(el.value);
        if (!Number.isFinite(v) || v < 1) v = 1;
      } else {
        v = el.value;
      }
      if (seq[field] === v) return;
      seq[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });

  // Preset buttons
  root.querySelectorAll("[data-clk-preset]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.clkPreset, 10);
      const preset = CLICK_PRESETS[idx];
      if (!preset) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      preset.sequence.forEach(s => {
        seq.items.push(JSON.parse(JSON.stringify({ ...CLICK_SEQ_STEP_DEFAULTS, ...s })));
      });
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Add row
  const addBtn = root.querySelector("[data-clk-add-seq]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      seq.items.push(JSON.parse(JSON.stringify(CLICK_SEQ_STEP_DEFAULTS)));
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // Fields (selector/index/button/clickCount/delayBefore/delayAfter)
  root.querySelectorAll("[data-clk-seq][data-clk-seq-idx]").forEach(el => {
    const field = el.dataset.clkSeq;
    const idx = parseInt(el.dataset.clkSeqIdx, 10);
    const commit = () => {
      if (!seq.items[idx]) return;
      let v;
      if (el.type === "number") {
        v = el.value === "" ? 0 : Number(el.value);
        if (!Number.isFinite(v) || v < 0) v = 0;
        // index/clickCount phải >= 1
        if ((field === "index" || field === "clickCount") && v < 1) v = 1;
      } else {
        v = el.value;
      }
      if (seq.items[idx][field] === v) return;
      seq.items[idx][field] = v;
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

  // Modifiers trong sequence
  root.querySelectorAll("[data-clk-seq-mod]").forEach(cb => {
    cb.addEventListener("change", () => {
      const key = cb.dataset.clkSeqMod;
      const idx = parseInt(cb.dataset.clkSeqIdx, 10);
      if (!seq.items[idx]) return;
      if (!Array.isArray(seq.items[idx].modifiers)) seq.items[idx].modifiers = [];
      const mods = seq.items[idx].modifiers;
      const mi = mods.indexOf(key);
      if (cb.checked && mi < 0) mods.push(key);
      else if (!cb.checked && mi >= 0) mods.splice(mi, 1);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Row up
  root.querySelectorAll("[data-clk-seq-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.clkSeqIdx, 10);
      if (idx <= 0) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [seq.items[idx - 1], seq.items[idx]] = [seq.items[idx], seq.items[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Row down
  root.querySelectorAll("[data-clk-seq-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.clkSeqIdx, 10);
      if (idx >= seq.items.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [seq.items[idx], seq.items[idx + 1]] = [seq.items[idx + 1], seq.items[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Row delete
  root.querySelectorAll("[data-clk-seq-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.clkSeqIdx, 10);
      if (!seq.items[idx]) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      seq.items.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Advanced fields ----
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-clk-adv]").forEach(el => {
    const key = el.dataset.clkAdv;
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
  const preview = root.querySelector(".clk-preview");
  if (!preview) return;
  const mode = getMode(b);
  const previewCode = preview.querySelector(".clk-preview-code");
  const summary = preview.querySelector(".clk-preview-summary");
  if (summary) {
    const modeInfo = CLICK_MODES.find(m => m.value === mode) || CLICK_MODES[0];
    const chips = [`<span class="clk-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];
    const sub = getSub(b, mode);
    if (mode !== "sequence" && sub.selector) {
      chips.push(`<span class="clk-chip gray">${esc(sub.selector)}</span>`);
    } else if (mode === "sequence") {
      const seq = getSeqObj(b);
      chips.push(`<span class="clk-chip purple">${seq.items.length} click</span>`);
    }
    summary.innerHTML = chips.join("");
  }
  if (previewCode) previewCode.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("click", {
  render: (b, ctx) => renderClickPanel(b, ctx),
  bind:   (b, ctx) => bindClickPanel(b, ctx)
});