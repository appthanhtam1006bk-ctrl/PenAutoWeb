// ============================================================
// PenAutoWeb — Panel: script (master)
// ⭐ v3.112.0: 3 mode — JavaScript / TypeScript / App-Game
//   · js  — chạy JS tuỳ ý, trả giá trị (async/await)
//   · ts  — bỏ type rồi chạy như JS
//   · app — mount HTML + CSS + JS vào overlay/shadow DOM
//            (có thể viết game / web app ngay trong step)
//   World: auto (CDP ưu tiên) / page (CDP bắt buộc) / isolated.
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";
import { modeNote } from "./_modeNote.js";

import {
  SCRIPT_MODES,
  SCRIPT_WORLDS,
  SCRIPT_MOUNTS,
  SCRIPT_JS_DEFAULTS,
  SCRIPT_TS_DEFAULTS,
  SCRIPT_APP_DEFAULTS,
  SCRIPT_SNIPPETS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ thực thi:\n\n" +
        "• JavaScript — chạy mã JS trong tab đích, trả giá trị\n" +
        "                hỗ trợ async/await, args, DOM\n\n" +
        "• TypeScript — bỏ type (interface/type/annotation…)\n" +
        "                rồi chạy như JavaScript\n\n" +
        "• App / Game — mount HTML + CSS + JS vào Shadow DOM\n" +
        "                viết game hoặc web app ngay trong step\n\n" +
        "Mỗi mode có config riêng — đổi mode không ghi đè.",

  code: "Mã JavaScript sẽ chạy trong tab.\n\n" +
        "Code nằm trong 1 async function → dùng được:\n" +
        "  · return <giá trị>\n" +
        "  · await / async\n" +
        "  · args (object từ field Args)\n" +
        "  · ctx.query(sel), ctx.queryAll(sel), ctx.sleep(ms), ctx.log()\n" +
        "  · document, window, console\n\n" +
        "Không cần bọc IIFE. Lỗi runtime → step fail.",

  tsCode: "Mã TypeScript (subset phổ biến).\n\n" +
          "Hỗ trợ: interface, type alias, import type,\n" +
          "annotation biến/param/return, generic,\n" +
          "access modifier, enum, as/satisfies, non-null (!).\n" +
          "Không hỗ trợ: decorator runtime, namespace phức tạp.\n" +
          "Type được bỏ trước khi chạy trong tab.",

  html: "HTML để mount vào Shadow DOM.\n\n" +
        "Có thể dùng thẻ chuẩn, input, canvas, svg…\n" +
        "Style bên ngoài không ảnh hưởng vào (Shadow DOM).",

  css: "CSS áp dụng bên trong Shadow DOM.\n\n" +
       "VD: button { padding: 8px 16px; border-radius: 6px; }",

  appCode: "Mã JS chạy sau khi HTML/CSS đã mount.\n\n" +
           "Có sẵn:\n" +
           "  · ctx.root  — ShadowRoot (nơi HTML được mount)\n" +
           "  · ctx.host  — element gốc\n" +
           "  · ctx.args  — object Args\n" +
           "  · ctx.onCleanup(fn) — dọn dẹp khi kết thúc\n" +
           "  · ctx.cleanup()     — dọn ngay\n\n" +
           "Game loop (requestAnimationFrame) nên bật Keep alive.",

  args: "Object truyền vào code qua biến `args`.\n\n" +
        "Hỗ trợ biểu thức {{ }} của VM.\n" +
        "VD: { \"user\": \"{{ inputs.user }}\" }",

  as: "Tên biến lưu kết quả (scope leo dần).\n" +
      "Để trống nếu không cần lưu.\n" +
      "VD: result, scriptOut",

  world: "Nơi chạy mã:\n\n" +
         "• Tự động — CDP nếu bật, fallback content script\n" +
         "• Page    — main world qua CDP (bỏ qua CSP trang)\n" +
         "• Isolated — content script (không cần CDP)",

  timeout: "Giới hạn thời gian chạy (ms).\n" +
           "Mặc định 30000. 0 = dùng mặc định.\n" +
           "Vượt → E_TIMEOUT.",

  awaitResult: "Chờ Promise kết quả của code.\n\n" +
               "Bật (mặc định): `return fetch(...)` sẽ chờ xong.\n" +
               "Tắt: trả ngay Promise object (thường không cần).",

  mount: "Vị trí mount app:\n\n" +
         "• Overlay toàn màn hình — Shadow DOM phủ trang\n" +
         "• Bên trong element — Shadow DOM trong selector\n" +
         "• Thay body — xoá nội dung trang (nguy hiểm)",

  selector: "CSS selector của element mount.\n" +
            "Bắt buộc khi Mount = Bên trong element.\n" +
            "VD: #app, main .content",

  keepAlive: "Giữ app sống sau khi step kết thúc.\n\n" +
             "Bật cho game loop / app tương tác lâu dài.\n" +
             "Tắt: step chờ code xong rồi tự dọn overlay.",

  snippet: "Chèn mã mẫu để bắt đầu nhanh (ghi đè code hiện tại).",

  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const SCRIPT_CSS = /* css */ `
.scr-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.scr-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.scr-mode-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.scr-mode-btn {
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
.scr-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.scr-mode-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.scr-mode-btn-icon { font-size: 18px; line-height: 1; }
.scr-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.scr-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.scr-mode-btn.active .scr-mode-btn-desc { color: #93c5fd; }

.scr-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.scr-section:last-child { margin-bottom: 0; }
.scr-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.scr-section-title .scr-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.scr-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.scr-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.scr-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.scr-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.scr-field { display: flex; flex-direction: column; gap: 4px; }
.scr-field .pf-label-row { display: flex; align-items: center; gap: 5px; }
.scr-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.scr-field .scr-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.scr-field input[type=text],
.scr-field input[type=number],
.scr-field select {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.scr-field textarea {
  font-family: ui-monospace, monospace;
  font-size: 12px; line-height: 1.5;
  padding: 8px 10px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-height: 180px;
  resize: vertical; outline: none;
  tab-size: 2; white-space: pre;
  transition: border-color .15s, box-shadow .15s;
}
.scr-field textarea.scr-code { min-height: 260px; }
.scr-field textarea.scr-html { min-height: 140px; }
.scr-field textarea.scr-css  { min-height: 100px; }
.scr-field input:focus,
.scr-field select:focus,
.scr-field textarea:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.scr-field input::placeholder,
.scr-field textarea::placeholder { color: var(--text-4); font-style: italic; }

.scr-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}

.scr-check-row {
  display: flex; align-items: center; gap: 8px;
  font-size: 12px; color: var(--text-2);
}
.scr-check-row input[type=checkbox] { width: 15px; height: 15px; cursor: pointer; }

.scr-snippet-row { display: flex; flex-wrap: wrap; gap: 6px; }
.scr-snippet-btn {
  font: inherit; font-size: 11px;
  padding: 4px 10px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-panel); color: var(--text-2);
  cursor: pointer;
}
.scr-snippet-btn:hover { background: var(--bg-elevated); color: var(--text-1); }

.scr-invalid-badge {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 1px 7px; border-radius: 10px;
  font-size: 10px; font-weight: 700;
  background: #450a0a; color: #fecaca;
  border: 1px solid #b91c1c;
  letter-spacing: .03em; margin-left: 4px;
}
.scr-valid-badge {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 1px 7px; border-radius: 10px;
  font-size: 10px; font-weight: 700;
  background: #064e3b; color: #a7f3d0;
  border: 1px solid #059669;
  letter-spacing: .03em; margin-left: 4px;
}

.scr-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.scr-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.scr-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.scr-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.scr-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.scr-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.scr-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.scr-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.scr-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.scr-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.scr-preview-code {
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
  .scr-mode-grid { grid-template-columns: 1fr; }
  .scr-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .scr-grid-2 { grid-template-columns: 1fr; }
}
`;

injectCss("paw-panel-script", SCRIPT_CSS);

// ============================================================
// HELPERS
// ============================================================
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const tip = (text) => `<span class="pf-tip" data-tip="${esc(text)}">?</span>`;

function fmtBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return v + " B";
  return (v / 1024).toFixed(1).replace(/\.0$/, "") + " KB";
}

function strLen(s) {
  const str = String(s ?? "");
  try { return new TextEncoder().encode(str).length; }
  catch { return str.length; }
}

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return SCRIPT_MODES.some(x => x.value === m) ? m : "js";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "js")       b.params.js  = JSON.parse(JSON.stringify(SCRIPT_JS_DEFAULTS));
    else if (mode === "ts")  b.params.ts  = JSON.parse(JSON.stringify(SCRIPT_TS_DEFAULTS));
    else if (mode === "app") b.params.app = JSON.parse(JSON.stringify(SCRIPT_APP_DEFAULTS));
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

// ============================================================
// RENDER — MAIN
// ============================================================
function renderScriptPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "js"  ? renderJsMode(b, mode)   : ""}
    ${mode === "ts"  ? renderTsMode(b, mode)   : ""}
    ${mode === "app" ? renderAppMode(b, mode)  : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = SCRIPT_MODES.map(m => `
    <button type="button"
            class="scr-mode-btn${m.value === currentMode ? " active" : ""}"
            data-scr-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="scr-mode-btn-icon">${m.icon}</span>
      <span class="scr-mode-btn-label">${esc(m.label)}</span>
      <span class="scr-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="scr-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = SCRIPT_MODES.find(m => m.value === mode) || SCRIPT_MODES[0];
  return `<div class="scr-actions-bar">
    ${tip(TIP.mode)}
    <span class="scr-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — SNIPPET + SHARED FIELDS
// ============================================================
function renderSnippetRow(mode) {
  return `<div class="scr-field">
    <div class="pf-label-row">
      <label>Mẫu nhanh</label>
      ${tip(TIP.snippet)}
    </div>
    <div class="scr-snippet-row">
      <button type="button" class="scr-snippet-btn" data-scr-snippet="1">
        Chèn mẫu ${esc(mode === "app" ? "game" : mode.toUpperCase())}
      </button>
    </div>
  </div>`;
}

function renderSharedFields(sub, mode) {
  const worlds = SCRIPT_WORLDS.map(w => `
    <option value="${esc(w.value)}"${(sub.world || "auto") === w.value ? " selected" : ""}>
      ${esc(w.label)}
    </option>
  `).join("");

  return `
    <div class="scr-grid-2">
      <div class="scr-field">
        <div class="pf-label-row">
          <label>Biến kết quả</label>
          ${tip(TIP.as)}
        </div>
        <input type="text" data-scr-field="as"
               value="${esc(sub.as ?? "")}"
               placeholder="VD: result" spellcheck="false">
      </div>

      <div class="scr-field">
        <div class="pf-label-row">
          <label>World</label>
          ${tip(TIP.world)}
        </div>
        <select data-scr-field="world">${worlds}</select>
      </div>
    </div>

    <div class="scr-grid-2">
      <div class="scr-field">
        <div class="pf-label-row">
          <label>Args (object / biểu thức)</label>
          ${tip(TIP.args)}
        </div>
        <input type="text" data-scr-field="args"
               value="${esc(sub.args ?? "{}")}"
               placeholder='VD: { "user": "{{ inputs.user }}" }'
               spellcheck="false">
      </div>

      <div class="scr-field">
        <div class="pf-label-row">
          <label>Timeout (ms)</label>
          ${tip(TIP.timeout)}
        </div>
        <input type="number" data-scr-field="timeout"
               value="${esc(sub.timeout ?? "")}" min="0" step="1000"
               placeholder="30000">
      </div>
    </div>

    ${mode === "app" ? "" : `
      <label class="scr-check-row">
        <input type="checkbox" data-scr-field="await" ${sub.await !== false ? "checked" : ""}>
        Chờ Promise kết quả
        ${tip(TIP.awaitResult)}
      </label>
    `}
  `;
}

// ============================================================
// RENDER — JS MODE
// ============================================================
function renderJsMode(b, mode) {
  const sub = getSub(b, mode);
  const bytes = strLen(sub.code || "");

  return `
    ${modeNote("JavaScript")}
    <div class="scr-hint-box info">
      Code chạy trong <code>async function(args, ctx)</code> — dùng
      <code>return</code>, <code>await</code>, <code>document</code>.
    </div>

    <div class="scr-section">
      <div class="scr-section-title">
        📜 Mã JavaScript
        <span class="scr-title-tail">${fmtBytes(bytes)}</span>
      </div>

      <div class="scr-field">
        <div class="pf-label-row">
          <label>Code <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.code)}
        </div>
        <textarea class="scr-code" data-scr-field="code"
                  placeholder="return document.title;"
                  spellcheck="false">${esc(sub.code || "")}</textarea>
      </div>

      ${renderSnippetRow(mode)}
      ${renderSharedFields(sub, mode)}
    </div>
  `;
}

// ============================================================
// RENDER — TS MODE
// ============================================================
function renderTsMode(b, mode) {
  const sub = getSub(b, mode);
  const bytes = strLen(sub.code || "");

  return `
    ${modeNote("TypeScript")}
    <div class="scr-hint-box info">
      Type được bỏ trước khi chạy. Hỗ trợ interface, type, annotation,
      generic, enum, as/satisfies, non-null.
    </div>

    <div class="scr-section">
      <div class="scr-section-title">
        🔷 Mã TypeScript
        <span class="scr-title-tail">${fmtBytes(bytes)}</span>
      </div>

      <div class="scr-field">
        <div class="pf-label-row">
          <label>Code <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.tsCode)}
        </div>
        <textarea class="scr-code" data-scr-field="code"
                  placeholder="const n: number = 1; return n;"
                  spellcheck="false">${esc(sub.code || "")}</textarea>
      </div>

      ${renderSnippetRow(mode)}
      ${renderSharedFields(sub, mode)}
    </div>
  `;
}

// ============================================================
// RENDER — APP MODE
// ============================================================
function renderAppMode(b, mode) {
  const sub = getSub(b, mode);
  const mounts = SCRIPT_MOUNTS.map(m => `
    <option value="${esc(m.value)}"${(sub.mount || "overlay") === m.value ? " selected" : ""}>
      ${esc(m.label)}
    </option>
  `).join("");
  const bytes = strLen(sub.html || "") + strLen(sub.css || "") + strLen(sub.code || "");

  return `
    ${modeNote("App / Game")}
    <div class="scr-hint-box info">
      HTML + CSS mount vào <b>Shadow DOM</b> (không lẫn style trang).
      JS chạy sau khi mount, có <code>ctx.root</code> / <code>ctx.onCleanup</code>.
    </div>

    <div class="scr-section">
      <div class="scr-section-title">
        🎮 App / Game
        <span class="scr-title-tail">${fmtBytes(bytes)}</span>
      </div>

      <div class="scr-field">
        <div class="pf-label-row">
          <label>HTML</label>
          ${tip(TIP.html)}
        </div>
        <textarea class="scr-html" data-scr-field="html"
                  placeholder='<h2>Hello app</h2>'
                  spellcheck="false">${esc(sub.html || "")}</textarea>
      </div>

      <div class="scr-field">
        <div class="pf-label-row">
          <label>CSS</label>
          ${tip(TIP.css)}
        </div>
        <textarea class="scr-css" data-scr-field="css"
                  placeholder="body { font-family: system-ui; }"
                  spellcheck="false">${esc(sub.css || "")}</textarea>
      </div>

      <div class="scr-field">
        <div class="pf-label-row">
          <label>Code (JS)</label>
          ${tip(TIP.appCode)}
        </div>
        <textarea class="scr-code" data-scr-field="code"
                  placeholder="ctx.root.querySelector('h2').textContent = 'Hi';"
                  spellcheck="false">${esc(sub.code || "")}</textarea>
      </div>

      ${renderSnippetRow(mode)}

      <div class="scr-grid-2">
        <div class="scr-field">
          <div class="pf-label-row">
            <label>Mount</label>
            ${tip(TIP.mount)}
          </div>
          <select data-scr-field="mount">${mounts}</select>
        </div>

        <div class="scr-field">
          <div class="pf-label-row">
            <label>Selector</label>
            ${tip(TIP.selector)}
          </div>
          <input type="text" data-scr-field="selector"
                 value="${esc(sub.selector ?? "")}"
                 placeholder="VD: #app" spellcheck="false">
        </div>
      </div>

      <label class="scr-check-row">
        <input type="checkbox" data-scr-field="keepAlive" ${sub.keepAlive ? "checked" : ""}>
        Keep alive (giữ app sau khi step kết thúc)
        ${tip(TIP.keepAlive)}
      </label>

      ${(sub.mount || "overlay") === "body" ? `
        <div class="scr-hint-box warn">
          <b>⚠ Mode "Thay body":</b> xoá toàn bộ nội dung trang hiện tại.
          Chỉ dùng khi thực sự muốn thay trang.
        </div>
      ` : ""}

      ${renderSharedFields(sub, mode)}
    </div>
  `;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = SCRIPT_MODES.find(m => m.value === mode) || SCRIPT_MODES[0];
  const sub = getSub(b, mode);
  const chips = [];

  chips.push(`<span class="scr-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  if (mode === "app") {
    chips.push(`<span class="scr-chip purple">${esc(sub.mount || "overlay")}</span>`);
    chips.push(`<span class="scr-chip gray">HTML ${fmtBytes(strLen(sub.html || ""))}</span>`);
    chips.push(`<span class="scr-chip gray">CSS ${fmtBytes(strLen(sub.css || ""))}</span>`);
    chips.push(`<span class="scr-chip gray">JS ${fmtBytes(strLen(sub.code || ""))}</span>`);
    if (sub.keepAlive) chips.push(`<span class="scr-chip green">keep alive</span>`);
  } else {
    const firstLine = String(sub.code || "").trim().split("\n")[0] || "(rỗng)";
    chips.push(`<span class="scr-chip green">${esc(firstLine.slice(0, 48))}</span>`);
    chips.push(`<span class="scr-chip gray">${fmtBytes(strLen(sub.code || ""))}</span>`);
    if (sub.await === false) chips.push(`<span class="scr-chip amber">no await</span>`);
  }

  chips.push(`<span class="scr-chip gray">world ${esc(sub.world || "auto")}</span>`);
  if (sub.as) chips.push(`<span class="scr-chip purple">→ ${esc(sub.as)}</span>`);

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="scr-section">
    <div class="scr-section-title">👁 Preview</div>
    <div class="scr-preview">
      <div class="scr-preview-label">Tóm tắt</div>
      <div class="scr-preview-summary">${chips.join("")}</div>
      <div class="scr-preview-label">JSON sẽ lưu</div>
      <div class="scr-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

// ============================================================
// BUILD PREVIEW JSON
// ============================================================
function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "script", mode };

  if (p[mode] && typeof p[mode] === "object") {
    obj[mode] = JSON.parse(JSON.stringify(p[mode]));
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
      input = `<input type="checkbox" data-scr-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-scr-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-scr-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="scr-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="scr-section">
    <div class="scr-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindScriptPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);
  bindSnippets(root, b, ctx);
  bindFields(root, b, ctx);
  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-scr-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.scrMode;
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
// BIND — SNIPPETS
// ============================================================
function bindSnippets(root, b, ctx) {
  root.querySelectorAll("[data-scr-snippet]").forEach(btn => {
    btn.addEventListener("click", () => {
      const mode = getMode(b);
      const sub = getSub(b, mode);
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      if (mode === "app") sub.code = SCRIPT_SNIPPETS.app;
      else if (mode === "ts") sub.code = SCRIPT_SNIPPETS.ts;
      else sub.code = SCRIPT_SNIPPETS.js;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — FIELDS
// ============================================================
function bindFields(root, b, ctx) {
  const mode = getMode(b);
  const sub = getSub(b, mode);

  root.querySelectorAll("[data-scr-field]").forEach(el => {
    const key = el.dataset.scrField;
    if (!key) return;
    const isCheck = el.type === "checkbox";
    const isNumber = el.type === "number";
    const isSelect = el.tagName === "SELECT";

    const commit = () => {
      let v;
      if (isCheck) v = el.checked;
      else if (isNumber) v = el.value === "" ? undefined : Number(el.value);
      else v = el.value;
      if (sub[key] === v) return;
      sub[key] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b);
    };

    if (isCheck || isSelect) el.addEventListener("change", commit);
    else {
      el.addEventListener("blur", commit);
      if (el.tagName !== "TEXTAREA") {
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter") { e.preventDefault(); el.blur(); }
        });
      }
    }
  });
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-scr-adv]").forEach(el => {
    const key = el.dataset.scrAdv;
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
function refreshPreview(root, b) {
  const preview = root.querySelector(".scr-preview");
  if (!preview) return;

  const mode = getMode(b);
  const modeInfo = SCRIPT_MODES.find(m => m.value === mode) || SCRIPT_MODES[0];
  const sub = getSub(b, mode);

  const summaryEl = preview.querySelector(".scr-preview-summary");
  if (summaryEl) {
    const chips = [`<span class="scr-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    if (mode === "app") {
      chips.push(`<span class="scr-chip purple">${esc(sub.mount || "overlay")}</span>`);
      chips.push(`<span class="scr-chip gray">HTML ${fmtBytes(strLen(sub.html || ""))}</span>`);
      chips.push(`<span class="scr-chip gray">CSS ${fmtBytes(strLen(sub.css || ""))}</span>`);
      chips.push(`<span class="scr-chip gray">JS ${fmtBytes(strLen(sub.code || ""))}</span>`);
      if (sub.keepAlive) chips.push(`<span class="scr-chip green">keep alive</span>`);
    } else {
      const firstLine = String(sub.code || "").trim().split("\n")[0] || "(rỗng)";
      chips.push(`<span class="scr-chip green">${esc(firstLine.slice(0, 48))}</span>`);
      chips.push(`<span class="scr-chip gray">${fmtBytes(strLen(sub.code || ""))}</span>`);
      if (sub.await === false) chips.push(`<span class="scr-chip amber">no await</span>`);
    }

    chips.push(`<span class="scr-chip gray">world ${esc(sub.world || "auto")}</span>`);
    if (sub.as) chips.push(`<span class="scr-chip purple">→ ${esc(sub.as)}</span>`);

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".scr-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("script", {
  render: (b, ctx) => renderScriptPanel(b, ctx),
  bind:   (b, ctx) => bindScriptPanel(b, ctx)
});
