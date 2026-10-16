// ============================================================
// PenAutoWeb — Panel: extract (master)
// Action "Trích xuất" với multi-binding + 8 mode + transforms chain
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js"; // side-effect: inject PANEL_BASE_CSS

import {
  createExtractBinding,
  EXTRACT_MODES,
  EXTRACT_TRANSFORM_TYPES,
  EXTRACT_BINDING_DEFAULTS
} from "../blockDefs.js";

// ============================================================
// CSS INJECTION — Panel extract
// ============================================================
const EXTRACT_CSS = /* css */ `
/* ============================================================
   Panel EXTRACT — CSS (prefix .ex-*)
   ============================================================ */

/* ---- Section wrapper ---- */
.ex-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.ex-section:last-child { margin-bottom: 0; }
.ex-section-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex;
  align-items: center;
  gap: 6px;
}

/* ---- Actions bar ---- */
.ex-actions-bar {
  display: flex;
  gap: 6px;
  padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.ex-action-btn {
  font: inherit;
  font-size: 11.5px;
  padding: 6px 12px;
  border-radius: 5px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated);
  color: var(--text-1);
  cursor: pointer;
  transition: background .12s, border-color .12s;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}
.ex-action-btn:hover { background: var(--bg-hover); }
.ex-action-btn.primary {
  background: var(--accent-blue-d);
  border-color: #1d4ed8;
  color: #fff;
  font-weight: 600;
}
.ex-action-btn.primary:hover { background: #1d4ed8; }
.ex-action-btn.danger {
  color: var(--accent-red);
}
.ex-action-btn.danger:hover {
  background: #7f1d1d;
  color: #fff;
  border-color: #991b1b;
}
.ex-action-btn:disabled {
  opacity: .4;
  cursor: not-allowed;
}
.ex-count {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  align-self: center;
}

/* ---- Empty state ---- */
.ex-empty {
  padding: 32px 20px;
  text-align: center;
  color: var(--text-4);
  font-size: 12.5px;
  border: 1px dashed var(--border-2);
  border-radius: 6px;
  background: var(--bg-app);
  line-height: 1.7;
}
.ex-empty .ex-empty-icon {
  display: block;
  font-size: 40px;
  opacity: .4;
  margin-bottom: 8px;
}

/* ---- Binding list ---- */
.ex-binding-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ex-binding-card {
  border: 1px solid var(--border-1);
  border-radius: 6px;
  background: var(--bg-app);
  overflow: hidden;
  transition: border-color .15s, background .15s;
}
.ex-binding-card:hover { border-color: var(--border-2); }
.ex-binding-card.expanded { border-color: var(--accent-blue-d); }
.ex-binding-card.disabled { opacity: .5; }

.ex-binding-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  cursor: pointer;
  user-select: none;
  font-size: 12.5px;
}
.ex-binding-head:hover { background: var(--bg-elevated); }
.ex-binding-toggle {
  width: 14px;
  height: 14px;
  cursor: pointer;
  accent-color: var(--accent-blue-d);
  flex-shrink: 0;
}
.ex-binding-icon {
  font-size: 13px;
  flex-shrink: 0;
}
.ex-binding-name {
  font-family: ui-monospace, monospace;
  font-weight: 600;
  color: var(--text-1);
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ex-binding-arrow {
  color: var(--text-4);
  font-size: 11px;
  flex-shrink: 0;
}
.ex-binding-as {
  font-family: ui-monospace, monospace;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 3px;
  background: #312e81;
  color: #c7d2fe;
  flex-shrink: 0;
}
.ex-binding-mode {
  font-size: 10.5px;
  color: var(--text-3);
  background: var(--border-1);
  padding: 1px 6px;
  border-radius: 8px;
  flex-shrink: 0;
  font-family: ui-monospace, monospace;
  text-transform: uppercase;
}
.ex-binding-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}
.ex-icon-btn {
  background: transparent;
  border: none;
  color: var(--text-3);
  cursor: pointer;
  padding: 3px 5px;
  border-radius: 3px;
  font-size: 12px;
  line-height: 1;
  transition: background .12s, color .12s;
}
.ex-icon-btn:hover { background: var(--bg-hover); color: var(--text-1); }
.ex-icon-btn.danger:hover { background: #7f1d1d; color: #fff; }
.ex-icon-btn:disabled { opacity: .3; cursor: not-allowed; }

.ex-binding-desc {
  padding: 0 10px 8px 40px;
  font-size: 11px;
  color: var(--text-3);
  line-height: 1.5;
  font-family: ui-monospace, monospace;
  word-break: break-word;
}

/* ---- Binding editor ---- */
.ex-binding-editor {
  padding: 12px;
  background: var(--bg-panel);
  border-top: 1px solid var(--border-1);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* ---- Mode selector (8 modes, compact grid) ---- */
.ex-mode-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
}
.ex-mode-btn {
  font: inherit;
  font-size: 10.5px;
  padding: 6px 4px;
  border-radius: 4px;
  border: 1px solid var(--border-1);
  background: var(--bg-app);
  color: var(--text-3);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none;
  text-align: center;
  min-width: 0;
}
.ex-mode-btn:hover {
  background: var(--bg-elevated);
  color: var(--text-1);
  border-color: var(--border-2);
}
.ex-mode-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
}
.ex-mode-btn-icon {
  font-size: 14px;
  line-height: 1;
}
.ex-mode-btn-label {
  font-size: 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

/* ---- Transform chain ---- */
.ex-transform-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ex-transform-row {
  display: grid;
  grid-template-columns: 110px 1fr auto;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 5px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  align-items: start;
}
.ex-transform-row:hover { background: var(--bg-elevated); }

.ex-transform-idx {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--accent-blue-d);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  flex-shrink: 0;
  margin-right: 6px;
}
.ex-transform-type-wrap {
  display: flex;
  align-items: center;
  min-width: 0;
}
.ex-transform-type {
  font: inherit;
  font-size: 11.5px;
  padding: 4px 6px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  width: 100%;
  min-width: 0;
}
.ex-transform-type:focus {
  outline: none;
  border-color: var(--accent-blue-d);
}
.ex-transform-config {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  min-width: 0;
}
.ex-transform-config:empty::before {
  content: "(không có cấu hình)";
  color: var(--text-4);
  font-size: 10.5px;
  font-style: italic;
}
.ex-transform-config-field {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 10.5px;
  color: var(--text-3);
  min-width: 0;
}
.ex-transform-config-field input[type=text],
.ex-transform-config-field input[type=number] {
  font: inherit;
  font-size: 11px;
  padding: 3px 5px;
  border-radius: 3px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  width: 88px;
  min-width: 0;
}
.ex-transform-config-field input:focus {
  outline: none;
  border-color: var(--accent-blue-d);
}
.ex-transform-config-field input[type=checkbox] {
  accent-color: var(--accent-blue-d);
  cursor: pointer;
}
.ex-transform-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

/* ---- List fields table ---- */
.ex-list-fields-table {
  display: grid;
  grid-template-columns: 1fr 1fr 80px 100px auto;
  gap: 4px;
  margin-top: 4px;
}
.ex-lf-head {
  font-size: 10px;
  font-weight: 700;
  color: var(--text-4);
  text-transform: uppercase;
  letter-spacing: .04em;
  padding: 0 2px;
}
.ex-lf-cell {
  min-width: 0;
}
.ex-lf-cell input {
  font: inherit;
  font-size: 11px;
  padding: 4px 6px;
  border-radius: 3px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  width: 100%;
  min-width: 0;
}
.ex-lf-cell input:focus {
  outline: none;
  border-color: var(--accent-blue-d);
}
.ex-lf-actions {
  display: flex;
  gap: 2px;
  justify-content: flex-end;
}
.ex-list-fields-empty {
  padding: 12px;
  text-align: center;
  color: var(--text-4);
  font-size: 11.5px;
  font-style: italic;
  background: var(--bg-app);
  border: 1px dashed var(--border-2);
  border-radius: 4px;
}

/* ---- Meta chips ---- */
.ex-meta-input-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  min-height: 38px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  transition: border-color .15s, box-shadow .15s;
}
.ex-meta-input-wrap:focus-within {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.ex-meta-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.ex-meta-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px 2px 9px;
  border-radius: 12px;
  background: #312e81;
  color: #c7d2fe;
  font-size: 11px;
  font-weight: 600;
  font-family: ui-monospace, monospace;
  border: 1px solid #4338ca;
}
.ex-meta-chip .ex-meta-chip-x {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: rgba(255, 255, 255, .12);
  cursor: pointer;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  transition: background .12s;
}
.ex-meta-chip .ex-meta-chip-x:hover {
  background: var(--accent-red-d);
  color: #fff;
}
.ex-meta-input {
  flex: 1;
  min-width: 100px;
  border: none !important;
  background: transparent !important;
  padding: 3px 2px !important;
  font-size: 12px;
  color: var(--text-1);
  outline: none !important;
  box-shadow: none !important;
}
.ex-meta-input::placeholder {
  color: var(--text-4);
  font-style: italic;
}
.ex-meta-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}
.ex-meta-preset {
  font: inherit;
  font-size: 10.5px;
  font-family: ui-monospace, monospace;
  padding: 3px 8px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated);
  color: var(--text-2);
  cursor: pointer;
  transition: background .12s, color .12s, border-color .12s;
}
.ex-meta-preset:hover {
  background: var(--accent-purple-d);
  color: #fff;
  border-color: #6d28d9;
}

/* ---- Preview ---- */
.ex-preview {
  padding: 8px 10px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-size: 11.5px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ex-preview.empty {
  color: var(--text-4);
  font-style: italic;
  text-align: center;
  padding: 12px 10px;
}
.ex-preview-label {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--accent-blue);
  font-family: ui-monospace, monospace;
}
.ex-preview-value {
  margin: 0;
  padding: 4px 6px;
  background: var(--bg-app);
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-1);
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 120px;
  overflow-y: auto;
  border: 1px solid var(--border-1);
}

/* ---- Responsive ---- */
@media (max-width: 1200px) {
  .ex-mode-grid { grid-template-columns: repeat(4, 1fr); }
  .ex-transform-row { grid-template-columns: 100px 1fr auto; }
  .ex-list-fields-table { grid-template-columns: 1fr 1fr 70px 90px auto; }
}
@media (max-width: 1000px) {
  .ex-mode-grid { grid-template-columns: repeat(2, 1fr); }
  .ex-transform-row {
    grid-template-columns: 1fr auto;
    grid-template-areas:
      "type actions"
      "config config";
  }
  .ex-transform-type-wrap { grid-area: type; }
  .ex-transform-config { grid-area: config; }
  .ex-transform-actions { grid-area: actions; }
  .ex-list-fields-table {
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .ex-lf-head { display: none; }
  .ex-lf-cell::before {
    content: attr(data-label) ": ";
    color: var(--text-4);
    font-size: 9.5px;
    text-transform: uppercase;
    display: block;
    margin-bottom: 2px;
  }
}
`;

injectCss("paw-panel-extract", EXTRACT_CSS);

// ============================================================
// HELPERS
// ============================================================
/** @param {string} id @returns {any} */

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

// ============================================================
// CONSTANTS
// ============================================================
const INDEX_MODE_OPTIONS = [
  { value: "first", label: "Đầu tiên" },
  { value: "last",  label: "Cuối cùng" },
  { value: "nth",   label: "Thứ N" },
  { value: "all",   label: "Tất cả" }
];

const HTML_TYPE_OPTIONS = [
  { value: "inner", label: "Inner HTML" },
  { value: "outer", label: "Outer HTML" },
  { value: "text",  label: "Text content" }
];

const META_PRESETS = [
  "title", "url", "description", "og:image",
  "keywords", "author", "favicon"
];

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getBindings(b) {
  if (!b.params) b.params = {};
  if (!Array.isArray(b.params.extractBindings)) b.params.extractBindings = [];
  return b.params.extractBindings;
}

function setBindings(b, list) {
  if (!b.params) b.params = {};
  b.params.extractBindings = Array.isArray(list) ? list : [];
}

function getBindingById(b, id) {
  return getBindings(b).find(x => x && x.id === id) || null;
}

function isBindingOpen(blockId, bindId, ctx) {
  const cur = ctx.state.openBindings.get(blockId);
  return cur && cur.type === "extract" && cur.id === bindId;
}

// ============================================================
// BINDING SUMMARY — ngắn gọn cho collapsed card
// ============================================================
function bindingSummary(bind) {
  if (!bind) return "";
  const mode = bind.mode || "text";
  const parts = [];

  // Selector (trừ meta)
  if (mode !== "meta") {
    parts.push(bind.selector || "(chưa có selector)");
  }

  // Mode-specific info
  if (mode === "attr") {
    parts.push(`attr: ${bind.attr || "?"}`);
  } else if (mode === "html") {
    parts.push(bind.htmlType || "inner");
  } else if (mode === "css") {
    parts.push(bind.cssProp || "?");
  } else if (mode === "list") {
    if (bind.listObjectMode === true) {
      const n = Array.isArray(bind.listFields) ? bind.listFields.length : 0;
      parts.push(`object mode · ${n} field${n !== 1 ? "s" : ""}`);
    } else {
      parts.push("list of strings");
    }
  } else if (mode === "table") {
    const opts = bind.tableOptions || {};
    const auto = opts.headerRow === -1 ? "auto header" : `header=${opts.headerRow}`;
    parts.push(auto);
  } else if (mode === "form") {
    const opts = bind.formOptions || {};
    const flags = [];
    if (opts.includeEmpty) flags.push("include empty");
    if (opts.includeDisabled) flags.push("include disabled");
    parts.push(flags.length ? flags.join(" · ") : "default");
  } else if (mode === "meta") {
    const n = Array.isArray(bind.metaFields) ? bind.metaFields.length : 0;
    parts.push(`${n} field${n !== 1 ? "s" : ""}: ${(bind.metaFields || []).slice(0, 3).join(", ")}${n > 3 ? "…" : ""}`);
  }

  // Transforms
  const tcount = Array.isArray(bind.transforms) ? bind.transforms.length : 0;
  if (tcount > 0) {
    parts.push(`${tcount} transform${tcount !== 1 ? "s" : ""}`);
  }

  return parts.join(" · ");
}

// ============================================================
// RENDER — MAIN PANEL
// ============================================================
function renderExtractPanel(b, ctx) {
  if (!b || !b.params) return "";

  const bindings = getBindings(b);
  const enabledCount = bindings.filter(x => x.enabled !== false).length;

  return `
    <div class="ex-actions-bar">
      <button type="button" class="ex-action-btn primary" data-ex-add-binding>
        ➕ Thêm binding
      </button>
      <button type="button" class="ex-action-btn danger" data-ex-clear-all ${bindings.length === 0 ? "disabled" : ""}>
        🗑 Xóa tất cả
      </button>
      <span class="ex-count">${enabledCount}/${bindings.length} binding enabled</span>
    </div>

    ${bindings.length === 0 ? renderEmptyState() : `
      <div class="ex-binding-list">
        ${bindings.map((bind, idx) => renderBindingCard(bind, idx, b, ctx)).join("")}
      </div>
    `}
  `;
}

function renderEmptyState() {
  return `<div class="ex-empty">
    <span class="ex-empty-icon">📥</span>
    <b>Chưa có binding nào</b><br>
    Trích xuất = lấy dữ liệu từ trang web vào biến.<br>
    Một block có thể chứa nhiều binding — mỗi binding lấy 1 thứ.<br>
    <div style="margin-top:10px; font-size:11.5px; color:var(--text-4)">
      💡 Bấm "➕ Thêm binding" để bắt đầu.
    </div>
  </div>`;
}

// ============================================================
// RENDER — BINDING CARD (collapsed)
// ============================================================
function renderBindingCard(bind, idx, b, ctx) {
  const isOpen = isBindingOpen(b.id, bind.id, ctx);
  const isDisabled = bind.enabled === false;
  const mode = bind.mode || "text";
  const modeInfo = EXTRACT_MODES.find(m => m.value === mode);
  const modeLabel = modeInfo?.label || mode;

  return `<div class="ex-binding-card${isOpen ? " expanded" : ""}${isDisabled ? " disabled" : ""}" data-bind-id="${esc(bind.id)}">
    <div class="ex-binding-head" data-ex-head data-bind-id="${esc(bind.id)}">
      <input type="checkbox"
             class="ex-binding-toggle"
             ${isDisabled ? "" : "checked"}
             data-ex-enable
             data-bind-id="${esc(bind.id)}">
      <span class="ex-binding-icon">${modeInfo?.icon || "📥"}</span>
      <span class="ex-binding-name">${esc(bind.name || bind.as || "binding")}</span>
      <span class="ex-binding-arrow">→</span>
      <span class="ex-binding-as">{{ ${esc(bind.as || "?")} }}</span>
      <span class="ex-binding-mode">${esc(modeLabel)}</span>
      <span class="ex-binding-actions">
        <button type="button" class="ex-icon-btn" data-ex-edit data-bind-id="${esc(bind.id)}" title="${isOpen ? "Thu gọn" : "Sửa"}">${isOpen ? "▲" : "✏"}</button>
        <button type="button" class="ex-icon-btn danger" data-ex-del data-bind-id="${esc(bind.id)}" title="Xóa">🗑</button>
      </span>
    </div>
    <div class="ex-binding-desc">${esc(bindingSummary(bind))}</div>
    ${isOpen ? `<div class="ex-binding-editor">${renderBindingEditor(bind, idx, b, ctx)}</div>` : ""}
  </div>`;
}

// ============================================================
// RENDER — BINDING EDITOR
// ============================================================
function renderBindingEditor(bind, idx, b, ctx) {
  const mode = bind.mode || "text";

  return `
    ${renderEditorMetaSection(bind)}
    ${renderEditorModeSection(bind)}
    ${mode !== "meta" ? renderEditorTargetSection(bind) : ""}
    ${renderEditorModeFields(bind)}
    ${renderEditorTransformsSection(bind)}
    ${renderEditorOptionsSection(bind)}
    ${renderEditorPreviewSection(bind, ctx)}
  `;
}

// ---- Editor: meta (name + as) ----
function renderEditorMetaSection(bind) {
  return `<div class="ex-section">
    <div class="ex-section-title">📋 Thông tin binding</div>

    <div class="pf">
      <div class="pf-label-row">
        <label>Tên gợi nhớ</label>
        <span class="pf-tip" data-tip="Tên ngắn cho binding (chỉ hiển thị Designer)&#10;VD: giá, tồn kho, danh sách sản phẩm">?</span>
      </div>
      <input type="text" data-bind-field="name" value="${esc(bind.name || "")}" placeholder="giá sản phẩm">
    </div>

    <div class="pf">
      <div class="pf-label-row">
        <label>Biến nhận <span class="req">*</span></label>
        <span class="pf-tip" data-tip="Tên biến chứa kết quả trích xuất&#10;Sau khi block chạy, biến này dùng được&#10;trong {{ }} của các step sau&#10;VD: giá, sp, danhSách">?</span>
      </div>
      <input type="text" data-bind-field="as" value="${esc(bind.as || "")}" placeholder="giá">
    </div>
  </div>`;
}

// ---- Editor: mode selector ----
function renderEditorModeSection(bind) {
  const currentMode = bind.mode || "text";
  const btns = EXTRACT_MODES.map(m => `
    <button type="button"
            class="ex-mode-btn${m.value === currentMode ? " active" : ""}"
            data-ex-mode="${esc(m.value)}"
            data-bind-id="${esc(bind.id)}"
            title="${esc(m.desc)}">
      <span class="ex-mode-btn-icon">${m.icon}</span>
      <span class="ex-mode-btn-label">${esc(m.label)}</span>
    </button>
  `).join("");

  return `<div class="ex-section">
    <div class="ex-section-title">🎯 Chế độ trích xuất</div>
    <div class="ex-mode-grid">${btns}</div>
  </div>`;
}

// ---- Editor: target (selector + index) ----
function renderEditorTargetSection(bind) {
  const idx = Number(bind.index);
  const index = Number.isFinite(idx) && idx >= 1 ? idx : 1;
  const indexMode = bind.indexMode || "first";

  return `<div class="ex-section">
    <div class="ex-section-title">🎯 Target</div>

    <div class="pf">
      <div class="pf-label-row">
        <label>Selector</label>
        <span class="pf-tip" data-tip="CSS, XPath, text=, aria=&#10;VD: .price, #main, //div[@class]">?</span>
      </div>
      <input type="text" data-bind-field="selector" value="${esc(bind.selector || "")}" placeholder=".price hoặc #main-content">
    </div>

    <div class="pf">
      <div class="pf-label-row">
        <label>Chọn phần tử</label>
        <span class="pf-tip" data-tip="Khi selector khớp nhiều element&#10;· Đầu tiên = element[0]&#10;· Cuối cùng = element[last]&#10;· Thứ N = element[N-1]&#10;· Tất cả = mảng">?</span>
      </div>
      <div style="display:flex;gap:6px">
        <select data-bind-field="indexMode" style="flex:1">
          ${INDEX_MODE_OPTIONS.map(o => `
            <option value="${esc(o.value)}" ${indexMode === o.value ? "selected" : ""}>${esc(o.label)}</option>
          `).join("")}
        </select>
        <input type="number"
               data-bind-field="index"
               value="${index}"
               min="1"
               placeholder="1"
               style="width:70px"
               ${indexMode !== "nth" ? "disabled" : ""}>
      </div>
    </div>
  </div>`;
}

// ---- Editor: mode-specific fields ----
function renderEditorModeFields(bind) {
  const mode = bind.mode || "text";
  switch (mode) {
    case "attr":  return renderModeAttr(bind);
    case "html":  return renderModeHtml(bind);
    case "css":   return renderModeCss(bind);
    case "list":  return renderModeList(bind);
    case "table": return renderModeTable(bind);
    case "form":  return renderModeForm(bind);
    case "meta":  return renderModeMeta(bind);
    case "text":
    default:      return renderModeText(bind);
  }
}

// ---- Mode: text ----
function renderModeText(bind) {
  return `<div class="ex-section">
    <div class="ex-section-title">📝 Text mode</div>
    <div style="font-size:11.5px;color:var(--text-3);line-height:1.5">
      Lấy <code style="background:var(--bg-app);padding:1px 4px;border-radius:2px">textContent</code> của element — kết quả là string.
      Dùng transform <b>trim</b> để cắt khoảng trắng, <b>regex</b> để trích xuất pattern.
    </div>
  </div>`;
}

// ---- Mode: attr ----
function renderModeAttr(bind) {
  return `<div class="ex-section">
    <div class="ex-section-title">🏷 Thuộc tính</div>

    <div class="pf">
      <div class="pf-label-row">
        <label>Tên thuộc tính <span class="req">*</span></label>
        <span class="pf-tip" data-tip="Tên attribute cần lấy&#10;VD: href, src, data-id, data-value, title, alt">?</span>
      </div>
      <input type="text"
             data-bind-field="attr"
             value="${esc(bind.attr || "")}"
             placeholder="href hoặc data-value">
    </div>
  </div>`;
}

// ---- Mode: html ----
function renderModeHtml(bind) {
  const current = bind.htmlType || "inner";
  return `<div class="ex-section">
    <div class="ex-section-title">📄 HTML</div>

    <div class="pf">
      <div class="pf-label-row">
        <label>Loại HTML</label>
        <span class="pf-tip" data-tip="· Inner = HTML bên trong (bỏ tag ngoài)&#10;· Outer = HTML đầy đủ (giữ tag ngoài)&#10;· Text = chỉ text, bỏ hết tag">?</span>
      </div>
      <select data-bind-field="htmlType">
        ${HTML_TYPE_OPTIONS.map(o => `
          <option value="${esc(o.value)}" ${current === o.value ? "selected" : ""}>${esc(o.label)}</option>
        `).join("")}
      </select>
    </div>
  </div>`;
}

// ---- Mode: css ----
function renderModeCss(bind) {
  return `<div class="ex-section">
    <div class="ex-section-title">🎨 Computed CSS</div>

    <div class="pf">
      <div class="pf-label-row">
        <label>CSS Property <span class="req">*</span></label>
        <span class="pf-tip" data-tip="Tên CSS property&#10;VD: color, background-color, font-size, width&#10;(dùng getComputedStyle — giá trị đã tính)">?</span>
      </div>
      <input type="text"
             data-bind-field="cssProp"
             value="${esc(bind.cssProp || "")}"
             placeholder="color hoặc font-size">
    </div>
  </div>`;
}

// ---- Mode: list ----
function renderModeList(bind) {
  const objectMode = bind.listObjectMode === true;
  const fields = Array.isArray(bind.listFields) ? bind.listFields : [];

  let fieldsHtml = "";
  if (objectMode) {
    if (fields.length === 0) {
      fieldsHtml = `<div class="ex-list-fields-empty">Chưa có field nào — bấm "+ Thêm field" để bắt đầu</div>`;
    } else {
      fieldsHtml = `<div class="ex-list-fields-table">
        <div class="ex-lf-head">Key</div>
        <div class="ex-lf-head">Selector</div>
        <div class="ex-lf-head">Attr</div>
        <div class="ex-lf-head">Regex</div>
        <div class="ex-lf-head"></div>
        ${fields.map((f, i) => renderListFieldRow(f, i)).join("")}
      </div>`;
    }
  }

  return `<div class="ex-section">
    <div class="ex-section-title">📋 Danh sách</div>

    <label class="adv-check">
      <input type="checkbox"
             data-bind-field="listObjectMode"
             ${objectMode ? "checked" : ""}>
      Object mode — mỗi element trả về 1 object với nhiều field
      <span class="adv-hint">(tắt = array of strings)</span>
    </label>

    ${objectMode ? `
      ${fieldsHtml}
      <button type="button" class="add-binding-btn" data-ex-add-lf>+ Thêm field</button>
    ` : `
      <div style="font-size:11.5px;color:var(--text-3);line-height:1.5">
        Selector khớp nhiều element → trả về mảng string.
        Mỗi phần tử = <code style="background:var(--bg-app);padding:1px 4px;border-radius:2px">innerText</code> của element đó.
      </div>
    `}
  </div>`;
}

function renderListFieldRow(field, idx) {
  return `
    <div class="ex-lf-cell" data-label="Key">
      <input type="text" data-lf-key data-lf-idx="${idx}" value="${esc(field.key || "")}" placeholder="tên">
    </div>
    <div class="ex-lf-cell" data-label="Selector">
      <input type="text" data-lf-selector data-lf-idx="${idx}" value="${esc(field.selector || "")}" placeholder=".name">
    </div>
    <div class="ex-lf-cell" data-label="Attr">
      <input type="text" data-lf-attr data-lf-idx="${idx}" value="${esc(field.attr || "")}" placeholder="href">
    </div>
    <div class="ex-lf-cell" data-label="Regex">
      <input type="text" data-lf-regex data-lf-idx="${idx}" value="${esc(field.regex || "")}" placeholder="\\d+">
    </div>
    <div class="ex-lf-actions">
      <button type="button" class="ex-icon-btn danger" data-ex-del-lf data-lf-idx="${idx}" title="Xóa field">🗑</button>
    </div>
  `;
}

// ---- Mode: table ----
function renderModeTable(bind) {
  const opts = bind.tableOptions || EXTRACT_BINDING_DEFAULTS.tableOptions;
  const headerRow = Number.isFinite(Number(opts.headerRow)) ? Number(opts.headerRow) : -1;
  const skipEmpty = opts.skipEmptyRows !== false;
  const maxRows = Math.max(0, Number(opts.maxRows) || 0);
  const trim = opts.trim !== false;

  return `<div class="ex-section">
    <div class="ex-section-title">📊 Table</div>

    <div class="pf">
      <div class="pf-label-row">
        <label>Header row</label>
        <span class="pf-tip" data-tip="-1 = tự động phát hiện&#10;0 = hàng đầu tiên là header&#10;N = hàng thứ N (1-based) là header">?</span>
      </div>
      <input type="number"
             data-bind-field="tableOptions.headerRow"
             value="${headerRow}"
             min="-1"
             placeholder="-1">
    </div>

    <div class="pf">
      <div class="pf-label-row">
        <label>Max rows</label>
        <span class="pf-tip" data-tip="0 = không giới hạn&#10;>0 = lấy tối đa N hàng đầu">?</span>
      </div>
      <input type="number"
             data-bind-field="tableOptions.maxRows"
             value="${maxRows}"
             min="0"
             placeholder="0">
    </div>

    <label class="adv-check">
      <input type="checkbox"
             data-bind-field="tableOptions.skipEmptyRows"
             ${skipEmpty ? "checked" : ""}>
      Bỏ qua hàng rỗng
    </label>

    <label class="adv-check">
      <input type="checkbox"
             data-bind-field="tableOptions.trim"
             ${trim ? "checked" : ""}>
      Trim khoảng trắng mỗi ô
    </label>
  </div>`;
}

// ---- Mode: form ----
function renderModeForm(bind) {
  const opts = bind.formOptions || EXTRACT_BINDING_DEFAULTS.formOptions;
  const includeEmpty = opts.includeEmpty === true;
  const includeDisabled = opts.includeDisabled === true;
  const trim = opts.trim !== false;

  return `<div class="ex-section">
    <div class="ex-section-title">📝 Form</div>

    <label class="adv-check">
      <input type="checkbox"
             data-bind-field="formOptions.includeEmpty"
             ${includeEmpty ? "checked" : ""}>
      Bao gồm field rỗng
      <span class="adv-hint">(mặc định: bỏ qua field rỗng)</span>
    </label>

    <label class="adv-check">
      <input type="checkbox"
             data-bind-field="formOptions.includeDisabled"
             ${includeDisabled ? "checked" : ""}>
      Bao gồm field disabled
      <span class="adv-hint">(mặc định: bỏ qua)</span>
    </label>

    <label class="adv-check">
      <input type="checkbox"
             data-bind-field="formOptions.trim"
             ${trim ? "checked" : ""}>
      Trim khoảng trắng
    </label>
  </div>`;
}

// ---- Mode: meta ----
function renderModeMeta(bind) {
  const fields = Array.isArray(bind.metaFields) ? bind.metaFields : [];

  const chipsHtml = fields.map((f, i) => `
    <span class="ex-meta-chip">
      <span>${esc(f)}</span>
      <span class="ex-meta-chip-x" data-ex-del-meta="${i}" title="Xóa">✕</span>
    </span>
  `).join("");

  const presetBtns = META_PRESETS.map(p => {
    const used = fields.includes(p);
    return `<button type="button"
                    class="ex-meta-preset"
                    data-ex-meta-preset="${esc(p)}"
                    ${used ? "disabled" : ""}>
      ${used ? "✓ " : "+ "}${esc(p)}
    </button>`;
  }).join("");

  return `<div class="ex-section">
    <div class="ex-section-title">🏷 Meta</div>

    <div class="pf">
      <div class="pf-label-row">
        <label>Meta fields</label>
        <span class="pf-tip" data-tip="Nhập tên field rồi Enter&#10;Hoặc click preset bên dưới&#10;VD: title, url, og:image, description">?</span>
      </div>
      <div class="ex-meta-input-wrap">
        <div class="ex-meta-chips">${chipsHtml}</div>
        <input type="text" class="ex-meta-input" data-ex-meta-input placeholder="Nhập tên field rồi Enter...">
      </div>
    </div>

    <div>
      <div style="font-size:10.5px;color:var(--text-4);margin-bottom:6px;text-transform:uppercase;letter-spacing:.04em">Preset nhanh</div>
      <div class="ex-meta-presets">${presetBtns}</div>
    </div>
  </div>`;
}

// ---- Editor: transforms chain ----
function renderEditorTransformsSection(bind) {
  const transforms = Array.isArray(bind.transforms) ? bind.transforms : [];

  let rowsHtml = "";
  if (transforms.length === 0) {
    rowsHtml = `<div class="ex-list-fields-empty">Chưa có transform nào — kết quả trả về nguyên gốc từ extract</div>`;
  } else {
    rowsHtml = transforms.map((t, i) => renderTransformRow(t, i)).join("");
  }

  return `<div class="ex-section">
    <div class="ex-section-title">
      🔗 Transforms chain
      <span style="margin-left:auto;font-size:10px;color:var(--text-4);font-weight:400;text-transform:none;letter-spacing:0">
        ${transforms.length} transform${transforms.length !== 1 ? "s" : ""}
      </span>
    </div>
    <div class="ex-transform-list">${rowsHtml}</div>
    <button type="button" class="add-binding-btn" data-ex-add-transform>+ Thêm transform</button>
  </div>`;
}

function renderTransformRow(t, idx) {
  const type = t.type || "trim";
  const typeDef = EXTRACT_TRANSFORM_TYPES.find(x => x.value === type);
  const configFields = typeDef?.config || [];

  const typeOpts = EXTRACT_TRANSFORM_TYPES.map(x => `
    <option value="${esc(x.value)}" ${x.value === type ? "selected" : ""}>${esc(x.label)}</option>
  `).join("");

  const configHtml = configFields.map(f => renderTransformConfigField(f, t, idx)).join("");

  return `<div class="ex-transform-row">
    <div class="ex-transform-type-wrap">
      <span class="ex-transform-idx">${idx + 1}</span>
      <select class="ex-transform-type" data-ex-tf-type data-tf-idx="${idx}">
        ${typeOpts}
      </select>
    </div>
    <div class="ex-transform-config">
      ${configHtml}
    </div>
    <div class="ex-transform-actions">
      <button type="button" class="ex-icon-btn" data-ex-tf-up data-tf-idx="${idx}" title="Lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="ex-icon-btn" data-ex-tf-down data-tf-idx="${idx}" title="Xuống">▼</button>
      <button type="button" class="ex-icon-btn danger" data-ex-tf-del data-tf-idx="${idx}" title="Xóa">🗑</button>
    </div>
  </div>`;
}

function renderTransformConfigField(f, t, idx) {
  const val = t[f.key];
  const label = `<span>${esc(f.label || f.key)}</span>`;
  const attrs = `data-ex-tf-field="${esc(f.key)}" data-tf-idx="${idx}"`;

  if (f.type === "checkbox") {
    const checked = val === true || (val === undefined && f.default === true);
    return `<label class="ex-transform-config-field">
      <input type="checkbox" ${attrs} ${checked ? "checked" : ""}>
      ${label}
    </label>`;
  }

  if (f.type === "number") {
    const v = val != null ? val : (f.default != null ? f.default : "");
    const minAttr = f.min != null ? `min="${f.min}"` : "";
    return `<label class="ex-transform-config-field">
      ${label}
      <input type="number" ${attrs} value="${esc(v)}" ${minAttr} placeholder="${esc(f.placeholder || "")}">
    </label>`;
  }

  if (f.type === "select") {
    const opts = (f.options || []).map(o => {
      const sel = String(val ?? f.default ?? "") === String(o) ? "selected" : "";
      return `<option value="${esc(o)}" ${sel}>${esc(o)}</option>`;
    }).join("");
    return `<label class="ex-transform-config-field">
      ${label}
      <select ${attrs} style="font:inherit;font-size:11px;padding:3px 5px;border-radius:3px;border:1px solid var(--border-2);background:var(--bg-input);color:var(--text-1)">
        ${opts}
      </select>
    </label>`;
  }

  // text default
  const v = val != null ? val : "";
  return `<label class="ex-transform-config-field">
    ${label}
    <input type="text" ${attrs} value="${esc(v)}" placeholder="${esc(f.placeholder || "")}">
  </label>`;
}

// ---- Editor: options ----
function renderEditorOptionsSection(bind) {
  const defVal = bind.defaultValue != null ? String(bind.defaultValue) : "";
  const required = bind.required === true;

  return `<div class="ex-section">
    <div class="ex-section-title">⚙️ Tùy chọn</div>

    <div class="pf">
      <div class="pf-label-row">
        <label>Giá trị mặc định</label>
        <span class="pf-tip" data-tip="Dùng khi extract không tìm thấy gì&#10;Để trống = null">?</span>
      </div>
      <input type="text" data-bind-field="defaultValue" value="${esc(defVal)}" placeholder="VD: N/A">
    </div>

    <label class="adv-check">
      <input type="checkbox" data-bind-field="required" ${required ? "checked" : ""}>
      Bắt buộc — throw nếu null/rỗng
      <span class="adv-hint">(dừng flow khi extract thất bại)</span>
    </label>
  </div>`;
}

// ---- Editor: preview ----
function renderEditorPreviewSection(bind, ctx) {
  const as = bind.as;
  if (!as) {
    return `<div class="ex-section">
      <div class="ex-section-title">👁 Preview</div>
      <div class="ex-preview empty">Chưa có tên biến — điền "Biến nhận" để xem preview</div>
    </div>`;
  }

  const rv = ctx.state.runtimeVars[as];
  if (!rv) {
    return `<div class="ex-section">
      <div class="ex-section-title">👁 Preview</div>
      <div class="ex-preview empty">Chưa có giá trị runtime — chạy flow để xem kết quả</div>
    </div>`;
  }

  const value = rv.value;
  let display;
  if (value == null) {
    display = "null";
  } else if (typeof value === "object") {
    try { display = JSON.stringify(value, null, 2); }
    catch { display = String(value); }
  } else {
    display = String(value);
  }
  if (display.length > 600) display = display.slice(0, 600) + "\n… (truncated)";

  return `<div class="ex-section">
    <div class="ex-section-title">👁 Preview</div>
    <div class="ex-preview">
      <div class="ex-preview-label">{{ ${esc(as)} }} =</div>
      <pre class="ex-preview-value">${esc(display)}</pre>
    </div>
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindExtractPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindActionsBar(root, b, ctx);
  bindBindingList(root, b, ctx);
  bindBindingEditors(root, b, ctx);
}

// ---- Actions bar ----
function bindActionsBar(root, b, ctx) {
  const addBtn = root.querySelector("[data-ex-add-binding]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const bindings = getBindings(b);
      // Auto-name: extract1, extract2...
      let n = bindings.length + 1;
      let name = `extract${n}`;
      let asName = `data${n}`;
      const existingNames = new Set(bindings.map(x => x.name));
      const existingAs = new Set(bindings.map(x => x.as));
      while (existingNames.has(name)) { n++; name = `extract${n}`; }
      n = bindings.length + 1;
      while (existingAs.has(asName)) { n++; asName = `data${n}`; }

      const newBind = createExtractBinding({ name, as: asName, mode: "text" });
      bindings.push(newBind);
      setBindings(b, bindings);

      // Auto-open binding mới
      ctx.state.openBindings.set(b.id, { type: "extract", id: newBind.id });

      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  const clearBtn = root.querySelector("[data-ex-clear-all]");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      const bindings = getBindings(b);
      if (bindings.length === 0) return;
      if (!confirm(`Xóa tất cả ${bindings.length} binding?`)) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      setBindings(b, []);
      ctx.state.openBindings.delete(b.id);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }
}

// ---- Binding list ----
function bindBindingList(root, b, ctx) {
  // Toggle expand
  root.querySelectorAll("[data-ex-head]").forEach(el => {
    el.addEventListener("click", (e) => {
      // Không toggle khi click vào checkbox/button
      if (e.target.closest("input, button")) return;
      const bindId = el.dataset.bindId;
      const cur = ctx.state.openBindings.get(b.id);
      if (cur && cur.type === "extract" && cur.id === bindId) {
        ctx.state.openBindings.delete(b.id);
      } else {
        ctx.state.openBindings.set(b.id, { type: "extract", id: bindId });
      }
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
    });
  });

  // Enable checkbox
  root.querySelectorAll("[data-ex-enable]").forEach(cb => {
    cb.addEventListener("change", (e) => {
      e.stopPropagation();
      const bindId = cb.dataset.bindId;
      const bind = getBindingById(b, bindId);
      if (!bind) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      bind.enabled = cb.checked;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
    cb.addEventListener("click", (e) => e.stopPropagation());
  });

  // Edit button
  root.querySelectorAll("[data-ex-edit]").forEach(el => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const bindId = el.dataset.bindId;
      const cur = ctx.state.openBindings.get(b.id);
      if (cur && cur.type === "extract" && cur.id === bindId) {
        ctx.state.openBindings.delete(b.id);
      } else {
        ctx.state.openBindings.set(b.id, { type: "extract", id: bindId });
      }
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
    });
  });

  // Delete binding
  root.querySelectorAll("[data-ex-del]").forEach(el => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const bindId = el.dataset.bindId;
      if (!confirm("Xóa binding này?")) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const bindings = getBindings(b).filter(x => x.id !== bindId);
      setBindings(b, bindings);
      ctx.state.openBindings.delete(b.id);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ---- Binding editors ----
function bindBindingEditors(root, b, ctx) {
  // Chỉ bind cho binding đang expand (chỉ có 1)
  const editor = root.querySelector(".ex-binding-editor");
  if (!editor) return;

  const card = editor.closest(".ex-binding-card");
  const bindId = card?.dataset.bindId;
  if (!bindId) return;

  const bind = getBindingById(b, bindId);
  if (!bind) return;

  // ---- Simple fields (name, as, selector, attr, cssProp, etc.) ----
  editor.querySelectorAll("[data-bind-field]").forEach(el => {
    const fieldPath = el.dataset.bindField;
    const type = el.type || el.tagName.toLowerCase();

    const commit = () => {
      let v;
      if (type === "checkbox") v = el.checked;
      else if (type === "number") v = el.value === "" ? 0 : Number(el.value);
      else v = el.value;

      // Path có thể có dấu chấm (tableOptions.headerRow, formOptions.trim...)
      setBindField(bind, fieldPath, v);

      // Update summary card + step table
      if (typeof ctx.renderTable === "function") ctx.renderTable();

      // Refresh mode-specific UI khi đổi indexMode
      if (fieldPath === "indexMode") {
        if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      }
    };

    if (type === "checkbox" || el.tagName === "SELECT") {
      el.addEventListener("change", commit);
    } else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); el.blur(); }
      });
    }
  });

  // ---- Mode selector ----
  editor.querySelectorAll("[data-ex-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.exMode;
      if (bind.mode === newMode) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      bind.mode = newMode;
      // Reset fields đặc thù nếu cần (giữ lại để tránh mất data)
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // ---- List fields (mode=list) ----
  bindListFieldsEditor(editor, b, bind, ctx);

  // ---- Meta fields (mode=meta) ----
  bindMetaFieldsEditor(editor, b, bind, ctx);

  // ---- Transforms chain ----
  bindTransformsChain(editor, b, bind, ctx);
}

// ============================================================
// HELPERS — set field có path dấu chấm
// ============================================================
function setBindField(bind, path, value) {
  const parts = path.split(".");
  let cur = bind;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (!cur[p] || typeof cur[p] !== "object") cur[p] = {};
    cur = cur[p];
  }
  cur[parts[parts.length - 1]] = value;
}

// ============================================================
// BIND — LIST FIELDS (mode=list + listObjectMode=true)
// ============================================================
function bindListFieldsEditor(editor, b, bind, ctx) {
  // Add field
  const addBtn = editor.querySelector("[data-ex-add-lf]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (!Array.isArray(bind.listFields)) bind.listFields = [];
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      bind.listFields.push({ key: "", selector: "", attr: "", regex: "" });
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // Delete field
  editor.querySelectorAll("[data-ex-del-lf]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.lfIdx, 10);
      if (!Array.isArray(bind.listFields)) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      bind.listFields.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Edit fields (key / selector / attr / regex)
  editor.querySelectorAll("[data-lf-key], [data-lf-selector], [data-lf-attr], [data-lf-regex]").forEach(input => {
    const idx = parseInt(input.dataset.lfIdx, 10);
    const fieldType = 
      input.hasAttribute("data-lf-key")      ? "key" :
      input.hasAttribute("data-lf-selector") ? "selector" :
      input.hasAttribute("data-lf-attr")     ? "attr" : "regex";

    const commit = () => {
      if (!Array.isArray(bind.listFields)) return;
      if (!bind.listFields[idx]) return;
      const cur = bind.listFields[idx][fieldType];
      if (cur === input.value) return;
      bind.listFields[idx][fieldType] = input.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };

    input.addEventListener("blur", commit);
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); input.blur(); }
    });
  });
}

// ============================================================
// BIND — META FIELDS (mode=meta)
// ============================================================
function bindMetaFieldsEditor(editor, b, bind, ctx) {
  const input = editor.querySelector("[data-ex-meta-input]");
  if (!input) return;

  const addField = (name) => {
    const v = String(name || "").trim();
    if (!v) return;
    if (!Array.isArray(bind.metaFields)) bind.metaFields = [];
    if (bind.metaFields.includes(v)) return;
    if (typeof ctx.pushUndo === "function") ctx.pushUndo();
    bind.metaFields.push(v);
    if (typeof ctx.renderPanel === "function") ctx.renderPanel();
    if (typeof ctx.renderTable === "function") ctx.renderTable();
  };

  // Enter để add
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addField(input.value);
      input.value = "";
    }
  });
  input.addEventListener("blur", () => {
    if (input.value.trim()) {
      addField(input.value);
      input.value = "";
    }
  });

  // Delete chip
  editor.querySelectorAll("[data-ex-del-meta]").forEach(x => {
    x.addEventListener("click", () => {
      const idx = parseInt(x.dataset.exDelMeta, 10);
      if (!Array.isArray(bind.metaFields)) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      bind.metaFields.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Preset buttons
  editor.querySelectorAll("[data-ex-meta-preset]").forEach(btn => {
    btn.addEventListener("click", () => {
      addField(btn.dataset.exMetaPreset);
    });
  });
}

// ============================================================
// BIND — TRANSFORMS CHAIN
// ============================================================
function bindTransformsChain(editor, b, bind, ctx) {
  // Add transform
  const addBtn = editor.querySelector("[data-ex-add-transform]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (!Array.isArray(bind.transforms)) bind.transforms = [];
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      bind.transforms.push({ type: "trim" });
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // Change type
  editor.querySelectorAll("[data-ex-tf-type]").forEach(sel => {
    sel.addEventListener("change", () => {
      const idx = parseInt(sel.dataset.tfIdx, 10);
      if (!Array.isArray(bind.transforms) || !bind.transforms[idx]) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();

      const newType = sel.value;
      const typeDef = EXTRACT_TRANSFORM_TYPES.find(x => x.value === newType);
      const newT = { type: newType };

      // Apply default values từ typeDef config
      if (typeDef?.config) {
        for (const f of typeDef.config) {
          if (f.default !== undefined) newT[f.key] = f.default;
        }
      }

      bind.transforms[idx] = newT;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Edit config fields
  editor.querySelectorAll("[data-ex-tf-field]").forEach(input => {
    const idx = parseInt(input.dataset.tfIdx, 10);
    const fieldKey = input.dataset.exTfField;
    const type = input.type || "text";

    const commit = () => {
      if (!Array.isArray(bind.transforms) || !bind.transforms[idx]) return;
      let v;
      if (type === "checkbox") v = input.checked;
      else if (type === "number") v = input.value === "" ? 0 : Number(input.value);
      else v = input.value;

      const cur = bind.transforms[idx][fieldKey];
      if (cur === v) return;
      bind.transforms[idx][fieldKey] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };

    if (type === "checkbox") {
      input.addEventListener("change", commit);
    } else {
      input.addEventListener("blur", commit);
      input.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); input.blur(); }
      });
    }
  });

  // Move up
  editor.querySelectorAll("[data-ex-tf-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.tfIdx, 10);
      if (idx <= 0) return;
      if (!Array.isArray(bind.transforms)) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [bind.transforms[idx - 1], bind.transforms[idx]] = [bind.transforms[idx], bind.transforms[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Move down
  editor.querySelectorAll("[data-ex-tf-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.tfIdx, 10);
      if (!Array.isArray(bind.transforms)) return;
      if (idx >= bind.transforms.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [bind.transforms[idx], bind.transforms[idx + 1]] = [bind.transforms[idx + 1], bind.transforms[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Delete transform
  editor.querySelectorAll("[data-ex-tf-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.tfIdx, 10);
      if (!Array.isArray(bind.transforms)) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      bind.transforms.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("extract", {
  render: (b, ctx) => renderExtractPanel(b, ctx),
  bind:   (b, ctx) => bindExtractPanel(b, ctx)
});