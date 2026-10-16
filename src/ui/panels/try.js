// ============================================================
// PenAutoWeb — Panel: try (master)
// ⭐ v3.15.0: 4 mode — simple / withFinally / multiCatch / retryCatch
//             + NESTED structure: b.params.simple / .withFinally / .multiCatch / .retryCatch
//             + Mode multiCatch: dynamic catchers[] table với wildcard validation
//             + Container hint — body/finally/catch edit ở step table
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  TRY_MODES,
  TRY_SIMPLE_DEFAULTS,
  TRY_WITH_FINALLY_DEFAULTS,
  TRY_RETRY_CATCH_DEFAULTS,
  TRY_CATCHER_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ try:\n\n" +
        "• Đơn giản    — Try + Catch (catch mọi lỗi)\n" +
        "• Có Finally  — Try + Catch + Finally (luôn chạy)\n" +
        "• Multi-Catch — Try + N catch handlers\n" +
        "                 (phân loại theo error code)\n" +
        "• Retry-Catch — Tự động retry N lần trước catch",

  catchAs: "Tên biến chứa error object trong catch block.\n\n" +
           "Trong catch body, dùng {{ <tên_biến> }} để truy cập:\n" +
           "  · .message  — nội dung lỗi\n" +
           "  · .code     — error code\n" +
           "  · .name     — tên error\n" +
           "  · .meta     — metadata\n\n" +
           "VD: error, myErr, lastError",

  runFinallyOnSuccess: "Chạy finally block cả khi try thành công.\n\n" +
                       "BẬT  → finally luôn chạy (cleanup, log, …)\n" +
                       "TẮT  → finally chỉ chạy khi try có lỗi\n\n" +
                       "Khuyến nghị: BẬT (giống try/catch/finally chuẩn).",

  // Multi-catch
  catchers: "Danh sách catch handlers — mỗi handler match 1 error code cụ thể.\n\n" +
            "Khi try lỗi, VM duyệt từng catcher theo thứ tự, chọn catcher ĐẦU TIÊN có matchCode khớp với error.code.\n\n" +
            "Wildcard `*` match MỌI error code — phải đặt ở CUỐI cùng.",

  catcher_matchCode: "Error code cần match.\n\n" +
                     "Có thể dùng:\n" +
                     "  · Code cụ thể: E_TIMEOUT, E_SELECTOR, E_USER, …\n" +
                     "  · Wildcard `*` — match mọi error code\n\n" +
                     "VD: E_TIMEOUT → bắt timeout\n" +
                     "    *         → bắt mọi lỗi (fallback)",

  catcher_as: "Tên biến chứa error object cho catcher này.\n" +
              "Phải là identifier hợp lệ.\n\n" +
              "VD: err, timeoutErr, netErr",

  // Retry-catch
  retryTimes: "Số lần retry TRƯỚC khi vào catch.\n\n" +
              "VD: 3 → chạy try tối đa 4 lần (1 initial + 3 retry).\n" +
              "Nếu 1 lần chạy thành công → thoát sớm, không vào catch.",

  retryDelay: "Delay giữa các lần retry (ms).\n\n" +
              "VD: 1000 → chờ 1 giây giữa các lần thử.",

  // Container hints
  container_body: "Body của khối try — các step sẽ chạy trong try.\n" +
                  "Sửa trong step table (cột giữa Designer).",

  container_finally: "Body của finally — luôn chạy sau try/catch.\n" +
                     "Sửa trong step table (cột giữa Designer).",

  container_catch: "Body của catch — chạy khi try có lỗi.\n" +
                   "Sửa trong step table (cột giữa Designer).",

  // Preview
  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const TRY_CSS = /* css */ `
.try-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.try-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.try-mode-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.try-mode-btn {
  font: inherit; padding: 10px 6px; border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.try-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.try-mode-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.try-mode-btn-icon { font-size: 18px; line-height: 1; }
.try-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.try-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.try-mode-btn.active .try-mode-btn-desc { color: #93c5fd; }

.try-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.try-section:last-child { margin-bottom: 0; }
.try-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3); padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.try-section-title .try-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.try-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.try-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.try-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.try-hint-box.container-hint {
  background: var(--bg-panel);
  border-color: var(--border-1);
  border-left: 3px solid var(--accent-blue);
  color: var(--text-3);
  font-style: normal;
  display: flex;
  align-items: center;
  gap: 8px;
}
.try-hint-box.container-hint .try-ch-icon {
  font-size: 14px;
  flex-shrink: 0;
}
.try-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.try-field {
  display: flex; flex-direction: column; gap: 4px;
}
.try-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.try-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.try-field .try-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.try-field input[type=text],
.try-field input[type=number],
.try-field select {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.try-field input:focus,
.try-field select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.try-field input::placeholder { color: var(--text-4); font-style: italic; }

.try-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}
.try-grid-3 {
  display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px;
}

.try-check-row {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 0; cursor: pointer;
  user-select: none; font-size: 12px; color: var(--text-2);
}
.try-check-row input[type=checkbox] {
  width: 15px; height: 15px;
  accent-color: var(--accent-blue-d);
  cursor: pointer; flex-shrink: 0;
}

/* ---- Catchers table ---- */
.try-catchers-table {
  display: flex; flex-direction: column;
  border: 1px solid var(--border-1);
  border-radius: 6px; overflow: hidden;
  background: var(--bg-panel);
}
.try-catchers-head {
  display: grid;
  grid-template-columns: 26px minmax(130px, 1fr) minmax(110px, 1fr) auto;
  gap: 6px; padding: 6px 8px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-1);
  font-size: 10px; font-weight: 700;
  color: var(--text-3); text-transform: uppercase;
  letter-spacing: .04em; align-items: center;
}
.try-catcher-row {
  display: grid;
  grid-template-columns: 26px minmax(130px, 1fr) minmax(110px, 1fr) auto;
  gap: 6px; padding: 6px 8px;
  border-bottom: 1px solid var(--border-1);
  align-items: center;
  transition: background .08s;
}
.try-catcher-row:last-child { border-bottom: none; }
.try-catcher-row:hover { background: var(--bg-elevated); }
.try-catcher-row input[type=text],
.try-catcher-row select {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 7px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.try-catcher-row input[type=text]:focus,
.try-catcher-row select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.try-catcher-row.wildcard { background: rgba(251, 191, 36, .06); }
.try-catcher-row.wildcard-not-last { background: rgba(239, 68, 68, .08); }
.try-catcher-no {
  text-align: center; color: var(--text-4);
  font-family: ui-monospace, monospace;
  font-size: 11px; font-weight: 600;
}
.try-catcher-actions {
  display: flex; gap: 2px; justify-content: flex-end;
}
.try-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
  transition: background .12s, color .12s;
}
.try-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.try-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.try-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

.try-empty-box {
  padding: 18px; text-align: center;
  color: var(--text-4); font-size: 11.5px;
  font-style: italic;
  border: 1px dashed var(--border-2);
  border-radius: 5px;
}

/* ---- Preview ---- */
.try-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.try-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.try-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.try-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.try-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.try-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.try-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.try-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.try-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.try-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.try-preview-code {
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
  .try-mode-grid { grid-template-columns: repeat(2, 1fr); }
  .try-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .try-grid-2, .try-grid-3 { grid-template-columns: 1fr; }
  .try-catchers-head { display: none; }
  .try-catcher-row {
    grid-template-columns: 26px 1fr auto;
    grid-template-areas:
      "no code act"
      "no as   act";
    gap: 4px;
  }
  .try-catcher-row > .try-catcher-no { grid-area: no; align-self: start; margin-top: 4px; }
  .try-catcher-row input[data-try-catcher="matchCode"] { grid-area: code; }
  .try-catcher-row input[data-try-catcher="as"] { grid-area: as; }
  .try-catcher-actions { grid-area: act; align-self: start; margin-top: 4px; }
}
`;

injectCss("paw-panel-try", TRY_CSS);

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

const KNOWN_CODES = [
  "E_TIMEOUT", "E_SELECTOR", "E_NAV", "E_DATA",
  "E_NET", "E_USER", "E_INTERNAL", "E_ABORTED"
];

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return TRY_MODES.some(x => x.value === m) ? m : "simple";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "simple")      b.params.simple      = JSON.parse(JSON.stringify(TRY_SIMPLE_DEFAULTS));
    else if (mode === "withFinally") b.params.withFinally = JSON.parse(JSON.stringify(TRY_WITH_FINALLY_DEFAULTS));
    else if (mode === "multiCatch")  b.params.multiCatch  = { catchers: [] };
    else if (mode === "retryCatch")  b.params.retryCatch  = JSON.parse(JSON.stringify(TRY_RETRY_CATCH_DEFAULTS));
  } else {
    // Normalize sub-object theo mode
    if (mode === "multiCatch") {
      if (!Array.isArray(sub.catchers)) sub.catchers = [];
    }
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getCatchers(b) {
  const sub = getSub(b, "multiCatch");
  if (!Array.isArray(sub.catchers)) sub.catchers = [];
  return sub.catchers;
}

function getCatcher(idx, b) {
  const list = getCatchers(b);
  const c = list[idx];
  if (!c || typeof c !== "object") return null;
  if (typeof c.id !== "string") c.id = "";
  if (typeof c.matchCode !== "string") c.matchCode = "*";
  if (typeof c.as !== "string") c.as = "error";
  return c;
}

/**
 * Validate vị trí wildcard `*`:
 *   · Chỉ có thể có 1 wildcard
 *   · Wildcard phải ở CUỐI cùng
 * Trả về { ok: boolean, errors: string[] }
 */
function validateWildcardOrder(catchers) {
  const errors = [];
  const wildcards = [];
  catchers.forEach((c, i) => {
    if (c && c.matchCode === "*") wildcards.push(i);
  });
  if (wildcards.length > 1) {
    errors.push("Chỉ được phép 1 catcher wildcard '*'");
  }
  if (wildcards.length === 1 && wildcards[0] !== catchers.length - 1) {
    errors.push("Wildcard '*' phải ở CUỐI cùng");
  }
  return { ok: errors.length === 0, errors };
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderTryPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "simple"      ? renderSimpleMode(b)      : ""}
    ${mode === "withFinally" ? renderWithFinallyMode(b) : ""}
    ${mode === "multiCatch"  ? renderMultiCatchMode(b)  : ""}
    ${mode === "retryCatch"  ? renderRetryCatchMode(b)  : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = TRY_MODES.map(m => `
    <button type="button"
            class="try-mode-btn${m.value === currentMode ? " active" : ""}"
            data-try-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="try-mode-btn-icon">${m.icon}</span>
      <span class="try-mode-btn-label">${esc(m.label)}</span>
      <span class="try-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="try-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = TRY_MODES.find(m => m.value === mode) || TRY_MODES[0];
  return `<div class="try-actions-bar">
    ${tip(TIP.mode)}
    <span class="try-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — MODE SIMPLE
// ============================================================
function renderSimpleMode(b) {
  const sub = getSub(b, "simple");
  return `
    <div class="try-hint-box info">
      ⓘ Config riêng cho mode <b>Đơn giản</b> — không ảnh hưởng mode khác.
    </div>

    <div class="try-section">
      <div class="try-section-title">
        🛡 Try + Catch
      </div>

      <div class="try-field">
        <div class="pf-label-row">
          <label>Tên biến lỗi <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.catchAs)}
        </div>
        <input type="text" data-try-field="catchAs"
               value="${esc(sub.catchAs || "error")}"
               placeholder="error"
               spellcheck="false">
      </div>

      <div class="try-hint-box">
        <b>Semantics:</b> Chạy body <code>do[]</code> → nếu throw → gán error vào biến, chạy body <code>catch.do[]</code>.<br>
        Sau đó (luôn) → chạy body <code>finally[]</code> nếu có.
      </div>
    </div>

    ${renderContainerHints("simple")}
  `;
}

// ============================================================
// RENDER — MODE WITH FINALLY
// ============================================================
function renderWithFinallyMode(b) {
  const sub = getSub(b, "withFinally");
  const runOnSuccess = sub.runFinallyOnSuccess !== false;
  return `
    <div class="try-hint-box info">
      ⓘ Config riêng cho mode <b>Có Finally</b> — không ảnh hưởng mode khác.
    </div>

    <div class="try-section">
      <div class="try-section-title">
        🧹 Try + Catch + Finally
      </div>

      <div class="try-field">
        <div class="pf-label-row">
          <label>Tên biến lỗi <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.catchAs)}
        </div>
        <input type="text" data-try-field="catchAs"
               value="${esc(sub.catchAs || "error")}"
               placeholder="error"
               spellcheck="false">
      </div>

      <label class="try-check-row">
        <input type="checkbox" data-try-field="runFinallyOnSuccess" ${runOnSuccess ? "checked" : ""}>
        <span>Chạy finally cả khi try thành công</span>
        ${tip(TIP.runFinallyOnSuccess)}
      </label>

      <div class="try-hint-box">
        <b>Semantics:</b> Chạy body <code>do[]</code> → nếu throw → chạy <code>catch.do[]</code>.<br>
        Sau đó → chạy <code>finally[]</code> (tùy theo checkbox trên).
      </div>
    </div>

    ${renderContainerHints("withFinally")}
  `;
}

// ============================================================
// RENDER — MODE MULTI-CATCH
// ============================================================
function renderMultiCatchMode(b) {
  const catchers = getCatchers(b);
  const validation = validateWildcardOrder(catchers);

  return `
    <div class="try-hint-box info">
      ⓘ Config riêng cho mode <b>Multi-Catch</b> — không ảnh hưởng mode khác.
    </div>

    <div class="try-section">
      <div class="try-section-title">
        🎯 Catch handlers
        ${tip(TIP.catchers)}
        <span class="try-title-tail">${catchers.length} catcher${catchers.length !== 1 ? "s" : ""}</span>
      </div>

      ${!validation.ok ? `
        <div class="try-hint-box warn">
          <b>⚠️ Cấu hình chưa hợp lệ:</b><br>
          ${validation.errors.map(e => `• ${esc(e)}`).join("<br>")}
        </div>
      ` : ""}

      ${catchers.length === 0
        ? `<div class="try-empty-box">Chưa có catcher nào. Bấm "+ Thêm catcher" để bắt đầu.</div>`
        : `<div class="try-catchers-table">
            <div class="try-catchers-head">
              <span>#</span>
              <span>Match Code</span>
              <span>Biến nhận</span>
              <span></span>
            </div>
            ${catchers.map((c, i) => renderCatcherRow(c, i, catchers.length)).join("")}
          </div>`
      }

      <button type="button" class="add-binding-btn" data-try-add-catcher>+ Thêm catcher</button>

      <datalist id="try-codes-datalist">
        ${KNOWN_CODES.map((code) => `<option value="${esc(code)}"></option>`).join("")}
      </datalist>

      <div class="try-hint-box">
        <b>Thứ tự duyệt:</b> VM duyệt catchers từ trên xuống, chọn catcher ĐẦU TIÊN match <code>error.code</code>.<br>
        <b>Wildcard <code>*</code>:</b> Match mọi error code — phải ở CUỐI cùng (fallback handler).
      </div>
    </div>

    ${renderContainerHints("multiCatch", catchers.length)}
  `;
}

function renderCatcherRow(c, idx, total) {
  const matchCode = String(c.matchCode || "*");
  const asName = String(c.as || "error");
  const isWildcard = matchCode === "*";
  const isWildcardNotLast = isWildcard && idx !== total - 1;

  const rowClasses = ["try-catcher-row"];
  if (isWildcard) rowClasses.push("wildcard");
  if (isWildcardNotLast) rowClasses.push("wildcard-not-last");

  return `<div class="${rowClasses.join(" ")}" data-try-catcher-idx="${idx}">
    <span class="try-catcher-no">${idx + 1}</span>
    <input type="text" data-try-catcher="matchCode" data-try-catcher-idx="${idx}"
           value="${esc(matchCode)}"
           placeholder="E_TIMEOUT hoặc *"
           list="try-codes-datalist"
           spellcheck="false">
    <input type="text" data-try-catcher="as" data-try-catcher-idx="${idx}"
           value="${esc(asName)}"
           placeholder="error"
           spellcheck="false">
    <span class="try-catcher-actions">
      <button type="button" class="try-icon-btn" data-try-catcher-up data-try-catcher-idx="${idx}"
              title="Lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="try-icon-btn" data-try-catcher-down data-try-catcher-idx="${idx}"
              title="Xuống" ${idx === total - 1 ? "disabled" : ""}>▼</button>
      <button type="button" class="try-icon-btn danger" data-try-catcher-del data-try-catcher-idx="${idx}"
              title="Xóa catcher">🗑</button>
    </span>
  </div>`;
}

// ============================================================
// RENDER — MODE RETRY-CATCH
// ============================================================
function renderRetryCatchMode(b) {
  const sub = getSub(b, "retryCatch");
  return `
    <div class="try-hint-box info">
      ⓘ Config riêng cho mode <b>Retry-Catch</b> — không ảnh hưởng mode khác.
    </div>

    <div class="try-section">
      <div class="try-section-title">
        🔃 Retry trước khi catch
      </div>

      <div class="try-grid-2">
        <div class="try-field">
          <div class="pf-label-row">
            <label>Số lần retry</label>
            ${tip(TIP.retryTimes)}
          </div>
          <input type="number" data-try-field="retryTimes"
                 value="${Number(sub.retryTimes) || 3}"
                 min="0" step="1"
                 placeholder="3">
        </div>
        <div class="try-field">
          <div class="pf-label-row">
            <label>Retry delay (ms)</label>
            ${tip(TIP.retryDelay)}
          </div>
          <input type="number" data-try-field="retryDelay"
                 value="${Number(sub.retryDelay) || 1000}"
                 min="0" step="100"
                 placeholder="1000">
        </div>
      </div>

      <div class="try-field">
        <div class="pf-label-row">
          <label>Tên biến lỗi cuối <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.catchAs)}
        </div>
        <input type="text" data-try-field="catchAs"
               value="${esc(sub.catchAs || "finalError")}"
               placeholder="finalError"
               spellcheck="false">
        <div class="try-hint">
          Biến này chứa error của lần chạy CUỐI CÙNG nếu tất cả retry đều fail.
        </div>
      </div>

      <div class="try-hint-box">
        <b>Semantics:</b> Chạy body <code>do[]</code> → nếu lỗi → chờ delay → retry.<br>
        Tối đa <code>retryTimes + 1</code> lần chạy.<br>
        Nếu 1 lần thành công → thoát sớm. Nếu hết lượt → vào <code>catch.do[]</code>.
      </div>
    </div>

    ${renderContainerHints("retryCatch")}
  `;
}

// ============================================================
// RENDER — CONTAINER HINTS
// ============================================================
function renderContainerHints(mode, catcherCount) {
  const hints = [];

  hints.push({
    icon: "📥",
    label: "Try body",
    hint: TIP.container_body,
    code: "do[]"
  });

  if (mode === "simple" || mode === "withFinally") {
    hints.push({
      icon: "🚨",
      label: "Catch body",
      hint: TIP.container_catch,
      code: "catch.do[]"
    });
  } else if (mode === "multiCatch") {
    if (catcherCount > 0) {
      hints.push({
        icon: "🚨",
        label: `Catch body × ${catcherCount}`,
        hint: "Mỗi catcher có body riêng — sửa trong step table (dưới dòng [Catch #N]).",
        code: "multiCatch.catchers[i].do[]"
      });
    }
  } else if (mode === "retryCatch") {
    hints.push({
      icon: "🚨",
      label: "Catch body",
      hint: TIP.container_catch,
      code: "catch.do[]"
    });
  }

  if (mode === "withFinally") {
    hints.push({
      icon: "🧹",
      label: "Finally body",
      hint: TIP.container_finally,
      code: "finally[]"
    });
  }

  return `<div class="try-section">
    <div class="try-section-title">
      🗂 Containers
      <span class="try-title-tail">edit ở step table</span>
    </div>
    ${hints.map(h => `
      <div class="try-hint-box container-hint">
        <span class="try-ch-icon">${h.icon}</span>
        <div>
          <b>${esc(h.label)}</b> — <code>${esc(h.code)}</code><br>
          ${esc(h.hint)}
        </div>
      </div>
    `).join("")}
  </div>`;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = TRY_MODES.find(m => m.value === mode) || TRY_MODES[0];
  const chips = [];

  chips.push(`<span class="try-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  if (mode === "simple") {
    const s = b.params.simple || {};
    chips.push(`<span class="try-chip green">→ {{ ${esc(s.catchAs || "error")} }}</span>`);
  } else if (mode === "withFinally") {
    const s = b.params.withFinally || {};
    chips.push(`<span class="try-chip green">→ {{ ${esc(s.catchAs || "error")} }}</span>`);
    if (s.runFinallyOnSuccess !== false) chips.push(`<span class="try-chip purple">finally-on-success</span>`);
    else chips.push(`<span class="try-chip amber">finally-on-error</span>`);
  } else if (mode === "multiCatch") {
    const catchers = b.params.multiCatch?.catchers || [];
    chips.push(`<span class="try-chip green">${catchers.length} catcher${catchers.length !== 1 ? "s" : ""}</span>`);
    const hasWildcard = catchers.some(c => c && c.matchCode === "*");
    if (hasWildcard) chips.push(`<span class="try-chip purple">wildcard</span>`);
    const validation = validateWildcardOrder(catchers);
    if (!validation.ok) chips.push(`<span class="try-chip red">⚠ invalid</span>`);
  } else if (mode === "retryCatch") {
    const s = b.params.retryCatch || {};
    const times = Number(s.retryTimes) || 3;
    const delay = Number(s.retryDelay) || 1000;
    chips.push(`<span class="try-chip purple">${times}× retry</span>`);
    chips.push(`<span class="try-chip gray">${delay}ms</span>`);
    chips.push(`<span class="try-chip green">→ {{ ${esc(s.catchAs || "finalError")} }}</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="try-section">
    <div class="try-section-title">👁 Preview</div>
    <div class="try-preview">
      <div class="try-preview-label">Tóm tắt</div>
      <div class="try-preview-summary">${chips.join("")}</div>
      <div class="try-preview-label">JSON sẽ lưu</div>
      <div class="try-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "try", mode };

  if (mode === "simple" && p.simple && typeof p.simple === "object") {
    obj.simple = JSON.parse(JSON.stringify(p.simple));
  } else if (mode === "withFinally" && p.withFinally && typeof p.withFinally === "object") {
    obj.withFinally = JSON.parse(JSON.stringify(p.withFinally));
  } else if (mode === "multiCatch" && p.multiCatch && typeof p.multiCatch === "object") {
    obj.multiCatch = {
      catchers: Array.isArray(p.multiCatch.catchers)
        ? JSON.parse(JSON.stringify(p.multiCatch.catchers))
        : []
    };
  } else if (mode === "retryCatch" && p.retryCatch && typeof p.retryCatch === "object") {
    obj.retryCatch = JSON.parse(JSON.stringify(p.retryCatch));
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
      input = `<input type="checkbox" data-try-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-try-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-try-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="try-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="try-section">
    <div class="try-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindTryPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "simple")           bindSimpleMode(root, b, ctx);
  else if (mode === "withFinally") bindWithFinallyMode(root, b, ctx);
  else if (mode === "multiCatch")  bindMultiCatchMode(root, b, ctx);
  else if (mode === "retryCatch")  bindRetryCatchMode(root, b, ctx);

  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-try-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.tryMode;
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
  bindIdentifierField(root, sub, "catchAs", ctx, b);
}

// ============================================================
// BIND — WITH FINALLY MODE
// ============================================================
function bindWithFinallyMode(root, b, ctx) {
  const sub = getSub(b, "withFinally");
  bindIdentifierField(root, sub, "catchAs", ctx, b);

  const cb = root.querySelector('[data-try-field="runFinallyOnSuccess"]');
  if (cb) {
    cb.addEventListener("change", () => {
      sub.runFinallyOnSuccess = cb.checked;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  }
}

// ============================================================
// BIND — MULTI-CATCH MODE
// ============================================================
function bindMultiCatchMode(root, b, ctx) {
  const catchers = getCatchers(b);

  // Add catcher
  const addBtn = root.querySelector("[data-try-add-catcher]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      // Tạo id duy nhất
      const id = "cat-" + Math.random().toString(36).slice(2, 10);
      catchers.push({ ...JSON.parse(JSON.stringify(TRY_CATCHER_DEFAULTS)), id });
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // Field commits
  root.querySelectorAll("[data-try-catcher][data-try-catcher-idx]").forEach(el => {
    const field = el.dataset.tryCatcher;
    const idx = parseInt(el.dataset.tryCatcherIdx, 10);
    const commit = () => {
      const c = getCatcher(idx, b);
      if (!c) return;
      let v = el.value.trim();
      if (field === "as") {
        if (v && !IDENTIFIER_RE.test(v)) {
          if (typeof ctx.toastWarn === "function") {
            ctx.toastWarn("Tên biến không hợp lệ", "Chỉ dùng chữ, số, _, $");
          }
          el.value = c.as || "error";
          return;
        }
        if (c.as === v) return;
        c.as = v || "error";
      } else if (field === "matchCode") {
        if (c.matchCode === v) return;
        c.matchCode = v || "*";
      }
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      // Re-render khi đổi matchCode → update wildcard highlight + validation
      if (field === "matchCode") {
        if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      } else {
        refreshPreview(root, b, ctx);
      }
    };
    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });

  // Up
  root.querySelectorAll("[data-try-catcher-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.tryCatcherIdx, 10);
      if (idx <= 0) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [catchers[idx - 1], catchers[idx]] = [catchers[idx], catchers[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Down
  root.querySelectorAll("[data-try-catcher-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.tryCatcherIdx, 10);
      if (idx >= catchers.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [catchers[idx], catchers[idx + 1]] = [catchers[idx + 1], catchers[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Delete
  root.querySelectorAll("[data-try-catcher-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.tryCatcherIdx, 10);
      if (idx < 0 || idx >= catchers.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      catchers.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — RETRY-CATCH MODE
// ============================================================
function bindRetryCatchMode(root, b, ctx) {
  const sub = getSub(b, "retryCatch");

  // Numeric fields
  root.querySelectorAll('[data-try-field="retryTimes"], [data-try-field="retryDelay"]').forEach(el => {
    const field = el.dataset.tryField;
    const commit = () => {
      let v = el.value === "" ? 0 : Number(el.value);
      if (!Number.isFinite(v) || v < 0) v = 0;
      if (sub[field] === v) return;
      sub[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    el.addEventListener("change", commit);
    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });

  // catchAs identifier
  bindIdentifierField(root, sub, "catchAs", ctx, b);
}

// ============================================================
// BIND — IDENTIFIER FIELD (helper — dùng cho catchAs)
// ============================================================
function bindIdentifierField(root, sub, fieldName, ctx, b) {
  const el = root.querySelector(`[data-try-field="${fieldName}"]`);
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
    refreshPreview(root, b, ctx);
  };
  el.addEventListener("blur", commit);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); el.blur(); }
  });
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-try-adv]").forEach(el => {
    const key = el.dataset.tryAdv;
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
  const preview = root.querySelector(".try-preview");
  if (!preview) return;
  const mode = getMode(b);

  const summaryEl = preview.querySelector(".try-preview-summary");
  if (summaryEl) {
    const modeInfo = TRY_MODES.find(m => m.value === mode) || TRY_MODES[0];
    const chips = [`<span class="try-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    if (mode === "simple") {
      const s = b.params.simple || {};
      chips.push(`<span class="try-chip green">→ {{ ${esc(s.catchAs || "error")} }}</span>`);
    } else if (mode === "withFinally") {
      const s = b.params.withFinally || {};
      chips.push(`<span class="try-chip green">→ {{ ${esc(s.catchAs || "error")} }}</span>`);
      if (s.runFinallyOnSuccess !== false) chips.push(`<span class="try-chip purple">finally-on-success</span>`);
      else chips.push(`<span class="try-chip amber">finally-on-error</span>`);
    } else if (mode === "multiCatch") {
      const catchers = b.params.multiCatch?.catchers || [];
      chips.push(`<span class="try-chip green">${catchers.length} catcher${catchers.length !== 1 ? "s" : ""}</span>`);
      const hasWildcard = catchers.some(c => c && c.matchCode === "*");
      if (hasWildcard) chips.push(`<span class="try-chip purple">wildcard</span>`);
      const validation = validateWildcardOrder(catchers);
      if (!validation.ok) chips.push(`<span class="try-chip red">⚠ invalid</span>`);
    } else if (mode === "retryCatch") {
      const s = b.params.retryCatch || {};
      const times = Number(s.retryTimes) || 3;
      const delay = Number(s.retryDelay) || 1000;
      chips.push(`<span class="try-chip purple">${times}× retry</span>`);
      chips.push(`<span class="try-chip gray">${delay}ms</span>`);
      chips.push(`<span class="try-chip green">→ {{ ${esc(s.catchAs || "finalError")} }}</span>`);
    }

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".try-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("try", {
  render: (b, ctx) => renderTryPanel(b, ctx),
  bind:   (b, ctx) => bindTryPanel(b, ctx)
});