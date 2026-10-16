// ============================================================
// PenAutoWeb — Panel: check (master)
// ⭐ v3.16.0: 2 mode — simple / group
//             + NESTED structure: b.params.simple / .group
//             + Mode simple: 1 checkbox + action (check/uncheck/toggle)
//             + Mode group:  N checkbox (dynamic checkboxes[] table)
//             + Action picker dạng button grid (3 lựa chọn)
//             + Per-row action select trong group table
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  CHECK_MODES,
  CHECK_ACTIONS,
  CHECK_SIMPLE_DEFAULTS,
  CHECK_ITEM_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ tick checkbox:\n\n" +
        "• Đơn    — 1 checkbox, 1 hành động\n" +
        "           (check / uncheck / toggle)\n\n" +
        "• Nhóm   — N checkbox, mỗi cái có action riêng\n" +
        "           (bulk operation — VD: select all)\n\n" +
        "Mỗi mode có config riêng — đổi mode không ghi đè.",

  // ─── Target fields ─────────────────────────────────────────
  selector: "Selector của checkbox/radio.\n\n" +
            "Hỗ trợ CSS, XPath, text=, aria=.\n" +
            "VD: #agree, input[name=terms]\n\n" +
            "⚠ Phải là <input type=\"checkbox\"> hoặc <input type=\"radio\">.",

  index: "Vị trí khi selector khớp nhiều element.\n" +
         "1 = đầu tiên, 2 = thứ hai...",

  // ─── Action ────────────────────────────────────────────────
  action: "Hành động với checkbox:\n\n" +
          "• Tick (bật)      — Luôn set checked = true\n" +
          "• Bỏ tick         — Luôn set checked = false\n" +
          "• Đảo trạng thái  — Đảo ngược state hiện tại\n" +
          "                    (checked ? false : true)\n\n" +
          "Chỉ click khi state cần thay đổi — nếu đã đúng state\n" +
          "sẽ bỏ qua (không click vô ích).",

  // ─── Group mode ────────────────────────────────────────────
  group_checkboxes: "Danh sách checkbox cần xử lý.\n\n" +
                    "Mỗi dòng = 1 checkbox với action riêng.\n" +
                    "Nếu 1 checkbox fail → log warn + tiếp tục,\n" +
                    "trả về array kết quả cuối cùng.\n\n" +
                    "Dùng cho: bulk select (chọn tất cả), chọn nhiều\n" +
                    "option filter, chọn nhiều hàng trong table, ...",

  row_selector: "Selector của checkbox.\nBắt buộc — không để trống.",
  row_index: "Vị trí khi selector khớp nhiều.\nDefault 1.",
  row_action: "Hành động cho checkbox này:\n" +
              "• Tick (bật) · Bỏ tick · Đảo trạng thái",

  // ─── Preview ───────────────────────────────────────────────
  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const CHECK_CSS = /* css */ `
.chk-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.chk-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}
.chk-native-badge {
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

.chk-mode-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.chk-mode-btn {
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
.chk-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.chk-mode-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.chk-mode-btn-icon { font-size: 18px; line-height: 1; }
.chk-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.chk-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.chk-mode-btn.active .chk-mode-btn-desc { color: #93c5fd; }

.chk-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.chk-section:last-child { margin-bottom: 0; }
.chk-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.chk-section-title .chk-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.chk-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.chk-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.chk-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.chk-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.chk-field {
  display: flex; flex-direction: column; gap: 4px;
}
.chk-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.chk-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.chk-field .chk-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.chk-field input[type=text],
.chk-field input[type=number],
.chk-field select {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.chk-field input:focus,
.chk-field select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.chk-field input::placeholder { color: var(--text-4); font-style: italic; }

/* ---- Action picker (button grid — simple mode) ---- */
.chk-action-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.chk-action-btn {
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
  gap: 4px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none;
  min-width: 0;
  text-align: center;
}
.chk-action-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.chk-action-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.chk-action-btn.check.active {
  background: #064e3b;
  border-color: #10b981;
  color: #a7f3d0;
  box-shadow: 0 0 0 1px #10b981;
}
.chk-action-btn.uncheck.active {
  background: #450a0a;
  border-color: #dc2626;
  color: #fecaca;
  box-shadow: 0 0 0 1px #dc2626;
}
.chk-action-btn.toggle.active {
  background: #422006;
  border-color: #d97706;
  color: #fbbf24;
  box-shadow: 0 0 0 1px #d97706;
}
.chk-action-icon { font-size: 16px; line-height: 1; }
.chk-action-label { font-size: 10.5px; white-space: nowrap; }

/* ---- Group table ---- */
.chk-group-table {
  display: flex; flex-direction: column;
  border: 1px solid var(--border-1);
  border-radius: 6px;
  overflow: hidden;
  background: var(--bg-panel);
}
.chk-group-head {
  display: grid;
  grid-template-columns: 26px minmax(140px, 1fr) 56px 120px auto;
  gap: 6px; padding: 6px 8px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-1);
  font-size: 10px; font-weight: 700;
  color: var(--text-3); text-transform: uppercase;
  letter-spacing: .04em; align-items: center;
}
.chk-group-row {
  display: grid;
  grid-template-columns: 26px minmax(140px, 1fr) 56px 120px auto;
  gap: 6px; padding: 6px 8px;
  border-bottom: 1px solid var(--border-1);
  align-items: center;
  transition: background .08s;
}
.chk-group-row:last-child { border-bottom: none; }
.chk-group-row:hover { background: var(--bg-elevated); }
.chk-group-row input[type=text],
.chk-group-row input[type=number],
.chk-group-row select {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 7px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.chk-group-row input:focus,
.chk-group-row select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.chk-group-no {
  text-align: center; color: var(--text-4);
  font-family: ui-monospace, monospace;
  font-size: 11px; font-weight: 600;
}
.chk-group-actions {
  display: flex; gap: 2px; justify-content: flex-end;
}

.chk-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
  transition: background .12s, color .12s;
}
.chk-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.chk-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.chk-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

.chk-empty-box {
  padding: 18px; text-align: center;
  color: var(--text-4); font-size: 11.5px;
  font-style: italic;
  border: 1px dashed var(--border-2);
  border-radius: 5px;
}

/* ---- Preview ---- */
.chk-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.chk-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.chk-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.chk-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.chk-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.chk-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.chk-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.chk-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.chk-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.chk-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.chk-preview-code {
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
  .chk-mode-grid { grid-template-columns: 1fr; }
  .chk-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .chk-action-grid { grid-template-columns: 1fr; }
  .chk-action-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; gap: 8px; }
  .chk-group-head { display: none; }
  .chk-group-row {
    grid-template-columns: 26px 1fr auto;
    grid-template-areas:
      "no sel act"
      "no idx act"
      "no actn act";
    gap: 4px;
  }
  .chk-group-row > .chk-group-no { grid-area: no; align-self: start; margin-top: 4px; }
  .chk-group-row input[data-chk-row="selector"] { grid-area: sel; }
  .chk-group-row input[data-chk-row="index"]    { grid-area: idx; }
  .chk-group-row select[data-chk-row="action"]  { grid-area: actn; }
  .chk-group-actions { grid-area: act; align-self: start; margin-top: 4px; }
}
`;

injectCss("paw-panel-check", CHECK_CSS);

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
  return CHECK_MODES.some(x => x.value === m) ? m : "simple";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "simple")     b.params.simple = JSON.parse(JSON.stringify(CHECK_SIMPLE_DEFAULTS));
    else if (mode === "group") b.params.group  = { checkboxes: [] };
  } else if (mode === "group" && !Array.isArray(sub.checkboxes)) {
    sub.checkboxes = [];
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getIndex(sub) {
  const n = Number(sub?.index);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

function getAction(sub) {
  const a = sub?.action;
  const validValues = CHECK_ACTIONS.map(x => x.value);
  return validValues.includes(a) ? a : "check";
}

function getGroupCheckboxes(b) {
  const sub = getSub(b, "group");
  if (!Array.isArray(sub.checkboxes)) sub.checkboxes = [];
  return sub.checkboxes;
}

function getGroupItem(idx, b) {
  const list = getGroupCheckboxes(b);
  const it = list[idx];
  if (!it || typeof it !== "object") return null;
  if (typeof it.selector !== "string") it.selector = "";
  if (typeof it.index !== "number" || it.index < 1) it.index = 1;
  const validActions = CHECK_ACTIONS.map(x => x.value);
  if (!validActions.includes(it.action)) it.action = "check";
  return it;
}

function getActionInfo(value) {
  return CHECK_ACTIONS.find(x => x.value === value) || CHECK_ACTIONS[0];
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderCheckPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${renderNativeWarn()}
    ${mode === "simple" ? renderSimpleMode(b) : ""}
    ${mode === "group"  ? renderGroupMode(b)  : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = CHECK_MODES.map(m => `
    <button type="button"
            class="chk-mode-btn${m.value === currentMode ? " active" : ""}"
            data-chk-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="chk-mode-btn-icon">${m.icon}</span>
      <span class="chk-mode-btn-label">${esc(m.label)}</span>
      <span class="chk-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="chk-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = CHECK_MODES.find(m => m.value === mode) || CHECK_MODES[0];
  return `<div class="chk-actions-bar">
    ${tip(TIP.mode)}
    <span class="chk-native-badge">☑️ checkbox/radio</span>
    <span class="chk-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — NATIVE WARN
// ============================================================
function renderNativeWarn() {
  return `<div class="chk-hint-box warn">
    <b>⚠ Lưu ý:</b> Chỉ hoạt động với
    <code>&lt;input type="checkbox"&gt;</code> hoặc
    <code>&lt;input type="radio"&gt;</code> native.<br>
    Với custom checkbox (React, Material UI, Ant Design, ...)
    → dùng action <code>click (sequence mode)</code> để mô phỏng.
  </div>`;
}

// ============================================================
// RENDER — TARGET SECTION (dùng chung 2 mode)
// ============================================================
function renderTargetSection(sub) {
  const selector = sub.selector || "";
  const index = getIndex(sub);

  return `
    <div class="chk-field">
      <div class="pf-label-row">
        <label>Selector <span style="color:var(--accent-red)">*</span></label>
        ${tip(TIP.selector)}
      </div>
      <input type="text" data-chk-field="selector"
             value="${esc(selector)}"
             placeholder="VD: #agree, input[name=terms]"
             spellcheck="false">
    </div>

    <div class="chk-field">
      <div class="pf-label-row">
        <label>Index</label>
        ${tip(TIP.index)}
      </div>
      <input type="number" data-chk-field="index"
             value="${index}" min="1" step="1" placeholder="1">
    </div>
  `;
}

// ============================================================
// RENDER — SIMPLE MODE
// ============================================================
function renderSimpleMode(b) {
  const sub = getSub(b, "simple");
  const action = getAction(sub);

  const actionBtns = CHECK_ACTIONS.map(a => `
    <button type="button"
            class="chk-action-btn ${esc(a.value)}${a.value === action ? " active" : ""}"
            data-chk-action="${esc(a.value)}"
            title="${esc(a.label)}">
      <span class="chk-action-icon">${a.icon}</span>
      <span class="chk-action-label">${esc(a.label)}</span>
    </button>
  `).join("");

  return `
    <div class="chk-hint-box info">
      ⓘ Config riêng cho mode <b>Đơn</b> — không ảnh hưởng mode khác.
    </div>

    <div class="chk-section">
      <div class="chk-section-title">🎯 Target</div>
      ${renderTargetSection(sub)}
    </div>

    <div class="chk-section">
      <div class="chk-section-title">
        ⚙️ Hành động
        ${tip(TIP.action)}
      </div>
      <div class="chk-action-grid">${actionBtns}</div>
      <div class="chk-hint-box">
        <b>Semantics:</b> Panel check sẽ:
        <br>· <code>check</code>   — Set <code>checked = true</code>, bỏ qua nếu đã checked
        <br>· <code>uncheck</code> — Set <code>checked = false</code>, bỏ qua nếu đã unchecked
        <br>· <code>toggle</code>  — Đảo ngược state hiện tại, luôn click
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — GROUP MODE
// ============================================================
function renderGroupMode(b) {
  const items = getGroupCheckboxes(b);

  return `
    <div class="chk-hint-box info">
      ⓘ Config riêng cho mode <b>Nhóm</b> — không ảnh hưởng mode khác.<br>
      Mỗi checkbox có action riêng. Nếu 1 cái fail → log warn + tiếp tục.
    </div>

    <div class="chk-section">
      <div class="chk-section-title">
        📋 Danh sách checkbox
        ${tip(TIP.group_checkboxes)}
        <span class="chk-title-tail">${items.length} checkbox${items.length !== 1 ? "es" : ""}</span>
      </div>

      ${items.length === 0
        ? `<div class="chk-empty-box">Chưa có checkbox nào. Bấm "+ Thêm checkbox" để bắt đầu.</div>`
        : `<div class="chk-group-table">
            <div class="chk-group-head">
              <span>#</span>
              <span>Selector</span>
              <span>Index</span>
              <span>Action</span>
              <span></span>
            </div>
            ${items.map((it, i) => renderGroupRow(it, i, items.length)).join("")}
          </div>`
      }
      <button type="button" class="add-binding-btn" data-chk-add-item>
        + Thêm checkbox
      </button>
    </div>
  `;
}

function renderGroupRow(it, idx, total) {
  const selector = String(it?.selector || "");
  const index = Number(it?.index) || 1;
  const action = getAction(it);
  const actionInfo = getActionInfo(action);

  const actionOpts = CHECK_ACTIONS.map(a =>
    `<option value="${esc(a.value)}" ${a.value === action ? "selected" : ""}>${a.icon} ${esc(a.label)}</option>`
  ).join("");

  return `<div class="chk-group-row" data-chk-row-idx="${idx}">
    <span class="chk-group-no">${idx + 1}</span>
    <input type="text" data-chk-row="selector" data-chk-row-idx="${idx}"
           value="${esc(selector)}"
           placeholder="VD: input.row-check"
           spellcheck="false">
    <input type="number" data-chk-row="index" data-chk-row-idx="${idx}"
           value="${index}" min="1" step="1" placeholder="1">
    <select data-chk-row="action" data-chk-row-idx="${idx}"
            title="${esc(actionInfo.label)}">
      ${actionOpts}
    </select>
    <span class="chk-group-actions">
      <button type="button" class="chk-icon-btn"
              data-chk-row-up data-chk-row-idx="${idx}"
              title="Lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="chk-icon-btn"
              data-chk-row-down data-chk-row-idx="${idx}"
              title="Xuống" ${idx === total - 1 ? "disabled" : ""}>▼</button>
      <button type="button" class="chk-icon-btn danger"
              data-chk-row-del data-chk-row-idx="${idx}"
              title="Xóa">🗑</button>
    </span>
  </div>`;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = CHECK_MODES.find(m => m.value === mode) || CHECK_MODES[0];
  const chips = [];

  chips.push(`<span class="chk-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  const sub = getSub(b, mode);

  if (mode === "simple") {
    const sel = String(sub.selector || "").slice(0, 30);
    chips.push(`<span class="chk-chip gray">${esc(sel || "(chưa có)")}</span>`);
    if (sub.index > 1) chips.push(`<span class="chk-chip gray">idx=${sub.index}</span>`);
    const action = getAction(sub);
    const actionInfo = getActionInfo(action);
    const actionCls = action === "check" ? "green" : action === "uncheck" ? "red" : "amber";
    chips.push(`<span class="chk-chip ${actionCls}">${actionInfo.icon} ${esc(actionInfo.label)}</span>`);
  } else if (mode === "group") {
    const n = Array.isArray(sub.checkboxes) ? sub.checkboxes.length : 0;
    chips.push(`<span class="chk-chip green">${n} checkbox${n !== 1 ? "es" : ""}</span>`);
    if (n === 0) {
      chips.push(`<span class="chk-chip red">⚠ rỗng</span>`);
    } else {
      const counts = { check: 0, uncheck: 0, toggle: 0 };
      for (const it of sub.checkboxes) {
        if (it && counts[it.action] != null) counts[it.action]++;
        else counts.check++;
      }
      if (counts.check)   chips.push(`<span class="chk-chip green">✓ ${counts.check}</span>`);
      if (counts.uncheck) chips.push(`<span class="chk-chip red">✗ ${counts.uncheck}</span>`);
      if (counts.toggle)  chips.push(`<span class="chk-chip amber">⇄ ${counts.toggle}</span>`);
    }
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="chk-section">
    <div class="chk-section-title">👁 Preview</div>
    <div class="chk-preview">
      <div class="chk-preview-label">Tóm tắt</div>
      <div class="chk-preview-summary">${chips.join("")}</div>
      <div class="chk-preview-label">JSON sẽ lưu</div>
      <div class="chk-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

// ============================================================
// BUILD PREVIEW JSON
// ============================================================
function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "check", mode };

  if (mode === "simple" && p.simple && typeof p.simple === "object") {
    obj.simple = JSON.parse(JSON.stringify(p.simple));
  } else if (mode === "group" && p.group && typeof p.group === "object") {
    obj.group = {
      checkboxes: Array.isArray(p.group.checkboxes)
        ? JSON.parse(JSON.stringify(p.group.checkboxes))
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
      input = `<input type="checkbox" data-chk-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-chk-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-chk-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="chk-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="chk-section">
    <div class="chk-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindCheckPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "simple")     bindSimpleMode(root, b, ctx);
  else if (mode === "group") bindGroupMode(root, b, ctx);

  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-chk-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.chkMode;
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
  const selInput = root.querySelector('[data-chk-field="selector"]');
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

  const idxInput = root.querySelector('[data-chk-field="index"]');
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

  // Action picker — button grid
  root.querySelectorAll("[data-chk-action]").forEach(btn => {
    btn.addEventListener("click", () => {
      const v = btn.dataset.chkAction;
      if (getAction(sub) === v) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.action = v;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — GROUP MODE
// ============================================================
function bindGroupMode(root, b, ctx) {
  const items = getGroupCheckboxes(b);

  // Add item
  const addBtn = root.querySelector("[data-chk-add-item]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      items.push(JSON.parse(JSON.stringify(CHECK_ITEM_DEFAULTS)));
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      // Focus selector input của row cuối
      setTimeout(() => {
        const inputs = root.querySelectorAll('[data-chk-row="selector"]');
        const last = inputs[inputs.length - 1];
        if (last) last.focus();
      }, 30);
    });
  }

  // Field edits
  root.querySelectorAll("[data-chk-row][data-chk-row-idx]").forEach(el => {
    const field = el.dataset.chkRow;
    const idx = parseInt(el.dataset.chkRowIdx, 10);

    const commit = () => {
      const it = getGroupItem(idx, b);
      if (!it) return;
      let v;
      if (el.type === "number") {
        v = el.value === "" ? 1 : Number(el.value);
        if (!Number.isFinite(v) || v < 1) v = 1;
      } else {
        v = el.value;
      }
      if (it[field] === v) return;
      it[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      if (field === "selector" || field === "action") {
        refreshPreview(root, b, ctx);
      }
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

  // Move up
  root.querySelectorAll("[data-chk-row-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.chkRowIdx, 10);
      if (idx <= 0 || idx >= items.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Move down
  root.querySelectorAll("[data-chk-row-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.chkRowIdx, 10);
      if (idx < 0 || idx >= items.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [items[idx], items[idx + 1]] = [items[idx + 1], items[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Delete
  root.querySelectorAll("[data-chk-row-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.chkRowIdx, 10);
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
  root.querySelectorAll("[data-chk-adv]").forEach(el => {
    const key = el.dataset.chkAdv;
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
  const preview = root.querySelector(".chk-preview");
  if (!preview) return;
  const mode = getMode(b);
  const modeInfo = CHECK_MODES.find(m => m.value === mode) || CHECK_MODES[0];
  const sub = getSub(b, mode);

  const summaryEl = preview.querySelector(".chk-preview-summary");
  if (summaryEl) {
    const chips = [`<span class="chk-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    if (mode === "simple") {
      const sel = String(sub.selector || "").slice(0, 30);
      chips.push(`<span class="chk-chip gray">${esc(sel || "(chưa có)")}</span>`);
      if (sub.index > 1) chips.push(`<span class="chk-chip gray">idx=${sub.index}</span>`);
      const action = getAction(sub);
      const actionInfo = getActionInfo(action);
      const actionCls = action === "check" ? "green" : action === "uncheck" ? "red" : "amber";
      chips.push(`<span class="chk-chip ${actionCls}">${actionInfo.icon} ${esc(actionInfo.label)}</span>`);
    } else if (mode === "group") {
      const n = Array.isArray(sub.checkboxes) ? sub.checkboxes.length : 0;
      chips.push(`<span class="chk-chip green">${n} checkbox${n !== 1 ? "es" : ""}</span>`);
      if (n === 0) {
        chips.push(`<span class="chk-chip red">⚠ rỗng</span>`);
      } else {
        const counts = { check: 0, uncheck: 0, toggle: 0 };
        for (const it of sub.checkboxes) {
          if (it && counts[it.action] != null) counts[it.action]++;
          else counts.check++;
        }
        if (counts.check)   chips.push(`<span class="chk-chip green">✓ ${counts.check}</span>`);
        if (counts.uncheck) chips.push(`<span class="chk-chip red">✗ ${counts.uncheck}</span>`);
        if (counts.toggle)  chips.push(`<span class="chk-chip amber">⇄ ${counts.toggle}</span>`);
      }
    }

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".chk-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("check", {
  render: (b, ctx) => renderCheckPanel(b, ctx),
  bind:   (b, ctx) => bindCheckPanel(b, ctx)
});