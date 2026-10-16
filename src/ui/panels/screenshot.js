// ============================================================
// PenAutoWeb — Panel: screenshot (master)
// ⭐ v3.16.0: 5 mode — viewport / fullpage / element / region / sequence
//             + NESTED structure: b.params.viewport / .fullpage /
//               .element / .region / .sequence
//             + Badge "⚠ CDP" cho mode không phải viewport
//             + Sequence: dynamic items[] table (reorder + delete)
//             + Preview build theo mode — truncate dataUrl preview
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  SCREENSHOT_MODES,
  SCREENSHOT_FORMATS,
  SCREENSHOT_VIEWPORT_DEFAULTS,
  SCREENSHOT_FULLPAGE_DEFAULTS,
  SCREENSHOT_ELEMENT_DEFAULTS,
  SCREENSHOT_REGION_DEFAULTS,
  SCREENSHOT_SEQ_ITEM_DEFAULTS,
  createScreenshotSeqItem,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ chụp ảnh:\n\n" +
        "• Viewport   — Chụp vùng hiển thị hiện tại\n" +
        "                (chạy được với DOM adapter)\n\n" +
        "• Full page  — Chụp toàn bộ trang (kể cả phần\n" +
        "                ngoài viewport) — cần CDP\n\n" +
        "• Element    — Chụp 1 element cụ thể — cần CDP\n\n" +
        "• Vùng       — Chụp vùng rect (x, y, w, h) — cần CDP\n\n" +
        "• Chuỗi      — Chụp N element liên tiếp — cần CDP\n\n" +
        "Mỗi mode có config riêng — đổi mode không ghi đè.",

  cdp_badge: "⚠ Mode này cần CDP (chrome.debugger).\n\n" +
             "Để bật:\n" +
             "  · Tick 'Trusted (CDP)' trong mục 'Tùy chọn'\n" +
             "  · HOẶC dùng Chrome 116+\n" +
             "  · Chrome sẽ hiện banner vàng 'Đang debug'\n\n" +
             "Nếu không bật CDP, mode này sẽ throw E_USER.",

  as: "Tên biến nhận kết quả (data URL).\n\n" +
      "Sau khi chạy, biến này chứa string:\n" +
      "  data:image/png;base64,iVBORw0KGgo...\n\n" +
      "Chỉ dùng chữ, số, _, $.\n" +
      "VD: screenshot, homeShot, heroBanner",

  format: "Định dạng ảnh:\n" +
          "  · PNG  — Chất lượng cao, file lớn\n" +
          "  · JPEG — Nhỏ hơn, có nén lossy (quality)\n\n" +
          "⚠ DOM adapter (viewport mode) luôn trả PNG.\n" +
          "   Để dùng JPEG → cần CDP (trusted=true).",

  quality: "Chất lượng JPEG (0–100).\n\n" +
           "CHỈ áp dụng khi format=jpeg.\n" +
           "  · 90+ — Chất lượng cao, file lớn\n" +
           "  · 80  — Cân bằng (khuyến nghị)\n" +
           "  · 50  — Nhỏ, chấp nhận mờ\n\n" +
           "Bỏ qua nếu format=png.",

  // Element mode
  element_selector: "Selector của element cần chụp.\n\n" +
                    "Hỗ trợ CSS, XPath, text=, aria=.\n" +
                    "VD: #hero, .product-card, //div[@id='main']",

  element_index: "Vị trí khi selector khớp nhiều element.\n" +
                 "1 = đầu tiên, 2 = thứ hai...",

  // Region mode
  region_x: "Tọa độ X của góc trên-trái (px).\nCó thể dùng {{ }} expression.",
  region_y: "Tọa độ Y của góc trên-trái (px).\nCó thể dùng {{ }} expression.",
  region_w: "Chiều rộng vùng chụp (px).\nPhải > 0.\nCó thể dùng {{ }} expression.",
  region_h: "Chiều cao vùng chụp (px).\nPhải > 0.\nCó thể dùng {{ }} expression.",

  // Sequence
  seq_items: "Bảng các element sẽ chụp lần lượt.\n\n" +
             "Mỗi dòng = 1 ảnh.\n" +
             "  · Selector  — chọn element (bắt buộc)\n" +
             "  · Index     — vị trí khi khớp nhiều (default 1)\n" +
             "  · Biến      — tên biến nhận data URL (bắt buộc)\n" +
             "  · Format    — png/jpeg (optional)\n" +
             "  · Quality   — 0-100 (cho jpeg)",

  seq_row_selector: "Selector của element cho ảnh này.\nBắt buộc — không để trống.",
  seq_row_index: "Vị trí element khi selector khớp nhiều.\nDefault 1.",
  seq_row_as: "Tên biến nhận data URL.\nBắt buộc — không để trống.\nChỉ dùng chữ, số, _, $.",
  seq_row_format: "Format cho ảnh này (override mode chung).\nĐể trống = dùng format mặc định.",
  seq_row_quality: "Quality cho jpeg (override mode chung).\nĐể trống = dùng quality mặc định.",

  // Actions
  add_item: "Thêm 1 element mới vào cuối danh sách.",

  // Preview
  preview: "Xem trước cấu hình + JSON sẽ lưu.\n\n" +
           "Nếu có biến runtime, hiển thị data URL (truncated) hoặc số item đã chụp (sequence mode).",

  // Shared
  test_hint: "Test nhanh sẽ chạy với tab đích hiện tại.\nBấm ▶ Bắt đầu (F9) để chạy thật."
};

// ============================================================
// CSS
// ============================================================
const SCREENSHOT_CSS = /* css */ `
.sht-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.sht-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}
.sht-cdp-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 10px;
  font-weight: 700;
  background: #451a03;
  color: #fbbf24;
  border: 1px solid #92400e;
  letter-spacing: .03em;
}

.sht-mode-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.sht-mode-btn {
  font: inherit;
  padding: 8px 4px;
  border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel);
  color: var(--text-2);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none;
  min-width: 0;
  text-align: center;
  position: relative;
}
.sht-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.sht-mode-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.sht-mode-btn-icon { font-size: 16px; line-height: 1; }
.sht-mode-btn-label { font-size: 10.5px; font-weight: 600; white-space: nowrap; }
.sht-mode-btn-desc {
  font-size: 9.5px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.sht-mode-btn.active .sht-mode-btn-desc { color: #93c5fd; }
.sht-mode-btn .sht-cdp-mark {
  position: absolute;
  top: 3px; right: 3px;
  font-size: 9px;
  color: var(--accent-amber);
  line-height: 1;
}

.sht-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.sht-section:last-child { margin-bottom: 0; }
.sht-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.sht-section-title .sht-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.sht-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.sht-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.sht-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.sht-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.sht-field {
  display: flex; flex-direction: column; gap: 4px;
}
.sht-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.sht-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.sht-field .sht-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.sht-field input[type=text],
.sht-field input[type=number],
.sht-field select {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.sht-field input:focus,
.sht-field select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.sht-field input::placeholder { color: var(--text-4); font-style: italic; }

.sht-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}
.sht-grid-4 {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;
}

.sht-check-row {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 0; cursor: pointer;
  user-select: none; font-size: 12px; color: var(--text-2);
}
.sht-check-row input[type=checkbox] {
  width: 15px; height: 15px;
  accent-color: var(--accent-blue-d);
  cursor: pointer; flex-shrink: 0;
}

/* ---- Sequence table ---- */
.sht-table {
  display: flex; flex-direction: column;
  border: 1px solid var(--border-1);
  border-radius: 6px; overflow: hidden;
  background: var(--bg-panel);
}
.sht-head {
  display: grid;
  grid-template-columns:
    26px
    minmax(160px, 1.6fr)
    56px
    minmax(100px, 1fr)
    88px
    68px
    auto;
  gap: 6px; padding: 6px 8px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-1);
  font-size: 10px; font-weight: 700;
  color: var(--text-3); text-transform: uppercase;
  letter-spacing: .04em; align-items: center;
}
.sht-row {
  display: grid;
  grid-template-columns:
    26px
    minmax(160px, 1.6fr)
    56px
    minmax(100px, 1fr)
    88px
    68px
    auto;
  gap: 6px; padding: 6px 8px;
  border-bottom: 1px solid var(--border-1);
  align-items: center;
  transition: background .08s;
}
.sht-row:last-child { border-bottom: none; }
.sht-row:hover { background: var(--bg-elevated); }
.sht-row input[type=text],
.sht-row input[type=number],
.sht-row select {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 7px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.sht-row input:focus,
.sht-row select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.sht-row-no {
  text-align: center; color: var(--text-4);
  font-family: ui-monospace, monospace;
  font-size: 11px; font-weight: 600;
}
.sht-row-actions {
  display: flex; gap: 2px; justify-content: flex-end;
}

.sht-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
  transition: background .12s, color .12s;
}
.sht-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.sht-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.sht-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

.sht-empty-box {
  padding: 18px; text-align: center;
  color: var(--text-4); font-size: 11.5px;
  font-style: italic;
  border: 1px dashed var(--border-2);
  border-radius: 5px;
}

/* ---- Preview ---- */
.sht-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.sht-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.sht-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.sht-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.sht-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.sht-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.sht-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.sht-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.sht-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.sht-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.sht-preview-code {
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  font-size: 11px; white-space: pre-wrap;
  word-break: break-word;
  max-height: 240px; overflow-y: auto;
  color: var(--accent-blue);
}
.sht-preview-runtime {
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  font-size: 11px;
  word-break: break-all;
  max-height: 120px;
  overflow-y: auto;
  color: var(--accent-green);
}
.sht-preview-runtime.null {
  color: var(--text-4);
  font-style: italic;
}

.sht-preview-thumb {
  max-width: 100%;
  max-height: 160px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-app);
  display: block;
}

@media (max-width: 1000px) {
  .sht-mode-grid { grid-template-columns: repeat(3, 1fr); }
  .sht-mode-btn { flex-direction: row; justify-content: flex-start; padding: 6px 10px; gap: 6px; }
  .sht-mode-btn-desc { display: none; }
  .sht-grid-2, .sht-grid-4 { grid-template-columns: 1fr; }
  .sht-head, .sht-row {
    grid-template-columns: 26px 1fr auto;
    grid-template-areas:
      "no sel act"
      "no idx act"
      "no as  act"
      "no fmt act"
      "no qty act";
    gap: 4px;
  }
  .sht-head { display: none; }
  .sht-row-no { grid-area: no; align-self: start; margin-top: 4px; }
  .sht-row > input[data-sht-item="selector"] { grid-area: sel; }
  .sht-row > input[data-sht-item="index"] { grid-area: idx; }
  .sht-row > input[data-sht-item="as"] { grid-area: as; }
  .sht-row > select[data-sht-item="format"] { grid-area: fmt; }
  .sht-row > input[data-sht-item="quality"] { grid-area: qty; }
  .sht-row-actions { grid-area: act; align-self: start; margin-top: 4px; }
}
`;

injectCss("paw-panel-screenshot", SCREENSHOT_CSS);

// ============================================================
// HELPERS
// ============================================================
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const tip = (text) => `<span class="pf-tip" data-tip="${esc(text)}">?</span>`;
const IDENTIFIER_RE = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/;

// Mode nào cần CDP
const CDP_REQUIRED_MODES = new Set(["fullpage", "element", "region", "sequence"]);

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return SCREENSHOT_MODES.some(x => x.value === m) ? m : "viewport";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "viewport")      b.params.viewport = JSON.parse(JSON.stringify(SCREENSHOT_VIEWPORT_DEFAULTS));
    else if (mode === "fullpage") b.params.fullpage = JSON.parse(JSON.stringify(SCREENSHOT_FULLPAGE_DEFAULTS));
    else if (mode === "element")  b.params.element  = JSON.parse(JSON.stringify(SCREENSHOT_ELEMENT_DEFAULTS));
    else if (mode === "region")   b.params.region   = JSON.parse(JSON.stringify(SCREENSHOT_REGION_DEFAULTS));
    else if (mode === "sequence") b.params.sequence = { items: [] };
  } else {
    if (mode === "sequence") {
      if (!Array.isArray(sub.items)) sub.items = [];
    }
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getSeqItems(b) {
  const sub = getSub(b, "sequence");
  if (!Array.isArray(sub.items)) sub.items = [];
  return sub.items;
}

function getSeqItem(idx, b) {
  const items = getSeqItems(b);
  const it = items[idx];
  if (!it || typeof it !== "object") return null;
  return it;
}

function isTrusted(b) {
  return b.params?.trusted === true;
}

function hasValidAs(sub) {
  if (!sub || typeof sub.as !== "string") return false;
  return IDENTIFIER_RE.test(sub.as.trim());
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderScreenshotPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(b, mode)}
    ${mode === "viewport" ? renderViewportMode(b) : ""}
    ${mode === "fullpage" ? renderFullpageMode(b) : ""}
    ${mode === "element"  ? renderElementMode(b)  : ""}
    ${mode === "region"   ? renderRegionMode(b)   : ""}
    ${mode === "sequence" ? renderSequenceMode(b) : ""}
    ${renderSharedOptions(b, mode)}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = SCREENSHOT_MODES.map(m => {
    const needsCdp = CDP_REQUIRED_MODES.has(m.value);
    return `
      <button type="button"
              class="sht-mode-btn${m.value === currentMode ? " active" : ""}"
              data-sht-mode="${esc(m.value)}"
              title="${esc(m.desc)}">
        ${needsCdp ? `<span class="sht-cdp-mark" title="${esc(TIP.cdp_badge)}">⚠</span>` : ""}
        <span class="sht-mode-btn-icon">${m.icon}</span>
        <span class="sht-mode-btn-label">${esc(m.label)}</span>
        <span class="sht-mode-btn-desc">${esc(m.desc)}</span>
      </button>
    `;
  }).join("");
  return `<div class="sht-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(b, mode) {
  const modeInfo = SCREENSHOT_MODES.find(m => m.value === mode) || SCREENSHOT_MODES[0];
  const needsCdp = CDP_REQUIRED_MODES.has(mode);
  const trusted = isTrusted(b);

  const chips = [
    `<span class="sht-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>`
  ];

  if (needsCdp) {
    chips.unshift(
      `<span class="sht-cdp-badge" title="${esc(TIP.cdp_badge)}">
        ⚠ CDP ${trusted ? "(đã bật)" : "(chưa bật)"}
      </span>`
    );
  }

  return `<div class="sht-actions-bar">
    ${tip(TIP.mode)}
    ${chips.join("")}
  </div>`;
}

// ============================================================
// RENDER — VIEWPORT MODE
// ============================================================
function renderViewportMode(b) {
  const sub = getSub(b, "viewport");
  return `
    <div class="sht-hint-box info">
      ⓘ Config riêng cho mode <b>Viewport</b> — không ảnh hưởng mode khác.<br>
      Chụp vùng hiển thị hiện tại của tab. Chạy được với DOM adapter
      (<code>chrome.tabs.captureVisibleTab</code>) — không cần CDP.
    </div>

    ${renderOutputFields(sub, "viewport")}
  `;
}

// ============================================================
// RENDER — FULLPAGE MODE
// ============================================================
function renderFullpageMode(b) {
  const sub = getSub(b, "fullpage");
  return `
    <div class="sht-hint-box info">
      ⓘ Config riêng cho mode <b>Full page</b> — không ảnh hưởng mode khác.
    </div>
    <div class="sht-hint-box warn">
      <b>⚠ Mode này cần CDP</b> (<code>chrome.debugger</code>).<br>
      Đảm bảo tick "Trusted (CDP)" ở mục <b>Tùy chọn bảo mật</b> bên dưới,
      hoặc step sẽ throw <code>E_USER</code>.
    </div>

    ${renderOutputFields(sub, "fullpage")}
  `;
}

// ============================================================
// RENDER — ELEMENT MODE
// ============================================================
function renderElementMode(b) {
  const sub = getSub(b, "element");
  return `
    <div class="sht-hint-box info">
      ⓘ Config riêng cho mode <b>Element</b> — không ảnh hưởng mode khác.
    </div>
    <div class="sht-hint-box warn">
      <b>⚠ Mode này cần CDP</b> (<code>chrome.debugger</code>).<br>
      Đảm bảo tick "Trusted (CDP)" ở mục <b>Tùy chọn bảo mật</b> bên dưới.
    </div>

    <div class="sht-section">
      <div class="sht-section-title">🎯 Target element</div>

      <div class="sht-field">
        <div class="pf-label-row">
          <label>Selector <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.element_selector)}
        </div>
        <input type="text" data-sht-field="selector"
               value="${esc(sub.selector || "")}"
               placeholder="VD: #hero, .product-card, //div[@id='main']"
               spellcheck="false">
      </div>

      <div class="sht-field">
        <div class="pf-label-row">
          <label>Index</label>
          ${tip(TIP.element_index)}
        </div>
        <input type="number" data-sht-field="index"
               value="${Number(sub.index) || 1}"
               min="1" step="1" placeholder="1">
      </div>
    </div>

    ${renderOutputFields(sub, "element")}
  `;
}

// ============================================================
// RENDER — REGION MODE
// ============================================================
function renderRegionMode(b) {
  const sub = getSub(b, "region");
  return `
    <div class="sht-hint-box info">
      ⓘ Config riêng cho mode <b>Vùng</b> — không ảnh hưởng mode khác.<br>
      Tọa độ tính từ góc trên-trái của <b>page</b> (không phải viewport).
    </div>
    <div class="sht-hint-box warn">
      <b>⚠ Mode này cần CDP</b> (<code>chrome.debugger</code>).<br>
      Đảm bảo tick "Trusted (CDP)" ở mục <b>Tùy chọn bảo mật</b> bên dưới.
    </div>

    <div class="sht-section">
      <div class="sht-section-title">⛶ Vùng chụp (px)</div>

      <div class="sht-grid-4">
        <div class="sht-field">
          <div class="pf-label-row"><label>X</label>${tip(TIP.region_x)}</div>
          <input type="number" data-sht-field="x"
                 value="${Number(sub.x) || 0}" step="1" placeholder="0">
        </div>
        <div class="sht-field">
          <div class="pf-label-row"><label>Y</label>${tip(TIP.region_y)}</div>
          <input type="number" data-sht-field="y"
                 value="${Number(sub.y) || 0}" step="1" placeholder="0">
        </div>
        <div class="sht-field">
          <div class="pf-label-row"><label>W</label>${tip(TIP.region_w)}</div>
          <input type="number" data-sht-field="w"
                 value="${Number(sub.w) || 400}" min="1" step="1" placeholder="400">
        </div>
        <div class="sht-field">
          <div class="pf-label-row"><label>H</label>${tip(TIP.region_h)}</div>
          <input type="number" data-sht-field="h"
                 value="${Number(sub.h) || 300}" min="1" step="1" placeholder="300">
        </div>
      </div>

      <div class="sht-hint">
        Hỗ trợ expression <code>{{ }}</code> — VD: <code>{{ scrollX }}</code>
      </div>
    </div>

    ${renderOutputFields(sub, "region")}
  `;
}

// ============================================================
// RENDER — SEQUENCE MODE
// ============================================================
function renderSequenceMode(b) {
  const items = getSeqItems(b);

  return `
    <div class="sht-hint-box info">
      ⓘ Config riêng cho mode <b>Chuỗi</b> — không ảnh hưởng mode khác.
    </div>
    <div class="sht-hint-box warn">
      <b>⚠ Mode này cần CDP</b> (<code>chrome.debugger</code>).<br>
      Đảm bảo tick "Trusted (CDP)" ở mục <b>Tùy chọn bảo mật</b> bên dưới.
    </div>

    <div class="sht-section">
      <div class="sht-section-title">
        🎬 Danh sách element
        ${tip(TIP.seq_items)}
        <span class="sht-title-tail">${items.length} ảnh</span>
      </div>

      ${items.length === 0
        ? `<div class="sht-empty-box">Chưa có element nào. Bấm "+ Thêm element" để bắt đầu.</div>`
        : `<div class="sht-table">
            <div class="sht-head">
              <span>#</span>
              <span>Selector</span>
              <span>Index</span>
              <span>Biến nhận</span>
              <span>Format</span>
              <span>Quality</span>
              <span></span>
            </div>
            ${items.map((it, i) => renderSeqRow(it, i, items.length)).join("")}
          </div>`
      }
      <button type="button" class="add-binding-btn" data-sht-add-item>+ Thêm element</button>
    </div>
  `;
}

function renderSeqRow(it, idx, total) {
  const selector = String(it?.selector || "");
  const index = Number(it?.index) || 1;
  const as = String(it?.as || "");
  const format = it?.format || "";
  const quality = Number.isFinite(Number(it?.quality)) ? Number(it.quality) : "";

  const formatOpts = [
    `<option value="" ${!format ? "selected" : ""}>(mặc định)</option>`,
    ...SCREENSHOT_FORMATS.map(f =>
      `<option value="${esc(f.value)}" ${format === f.value ? "selected" : ""}>${esc(f.value.toUpperCase())}</option>`
    )
  ].join("");

  return `<div class="sht-row" data-sht-item-idx="${idx}">
    <span class="sht-row-no">${idx + 1}</span>
    <input type="text"
           data-sht-item="selector"
           data-sht-item-idx="${idx}"
           value="${esc(selector)}"
           placeholder="VD: #hero"
           title="${esc(TIP.seq_row_selector)}"
           spellcheck="false">
    <input type="number"
           data-sht-item="index"
           data-sht-item-idx="${idx}"
           value="${index}"
           min="1" step="1"
           placeholder="1"
           title="${esc(TIP.seq_row_index)}">
    <input type="text"
           data-sht-item="as"
           data-sht-item-idx="${idx}"
           value="${esc(as)}"
           placeholder="VD: hero"
           title="${esc(TIP.seq_row_as)}"
           spellcheck="false">
    <select data-sht-item="format"
            data-sht-item-idx="${idx}"
            title="${esc(TIP.seq_row_format)}">
      ${formatOpts}
    </select>
    <input type="number"
           data-sht-item="quality"
           data-sht-item-idx="${idx}"
           value="${quality}"
           min="0" max="100" step="5"
           placeholder="80"
           title="${esc(TIP.seq_row_quality)}">
    <span class="sht-row-actions">
      <button type="button" class="sht-icon-btn" data-sht-item-up data-sht-item-idx="${idx}"
              title="Di chuyển lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="sht-icon-btn" data-sht-item-down data-sht-item-idx="${idx}"
              title="Di chuyển xuống" ${idx === total - 1 ? "disabled" : ""}>▼</button>
      <button type="button" class="sht-icon-btn danger" data-sht-item-del data-sht-item-idx="${idx}"
              title="Xóa element">🗑</button>
    </span>
  </div>`;
}

// ============================================================
// RENDER — OUTPUT FIELDS (dùng chung: as / format / quality)
// ============================================================
function renderOutputFields(sub, modeLabel) {
  const format = sub.format || "png";
  const quality = Number.isFinite(Number(sub.quality)) ? Number(sub.quality) : 80;

  const formatOpts = SCREENSHOT_FORMATS.map(f =>
    `<option value="${esc(f.value)}" ${format === f.value ? "selected" : ""}>${esc(f.label)}</option>`
  ).join("");

  return `<div class="sht-section">
    <div class="sht-section-title">
      📸 Output
      <span class="sht-title-tail">${esc(modeLabel)}</span>
    </div>

    <div class="sht-field">
      <div class="pf-label-row">
        <label>Biến nhận <span style="color:var(--accent-red)">*</span></label>
        ${tip(TIP.as)}
      </div>
      <input type="text" data-sht-field="as"
             value="${esc(sub.as || "")}"
             placeholder="screenshot"
             spellcheck="false">
      <div class="sht-hint">
        Sau khi chạy: <code>{{ ${esc(sub.as || "screenshot")} }}</code> = data URL
      </div>
    </div>

    <div class="sht-grid-2">
      <div class="sht-field">
        <div class="pf-label-row">
          <label>Format</label>
          ${tip(TIP.format)}
        </div>
        <select data-sht-field="format">${formatOpts}</select>
      </div>
      <div class="sht-field">
        <div class="pf-label-row">
          <label>Quality (JPEG)</label>
          ${tip(TIP.quality)}
        </div>
        <input type="number" data-sht-field="quality"
               value="${quality}" min="0" max="100" step="5"
               placeholder="80"
               ${format !== "jpeg" ? "disabled" : ""}>
      </div>
    </div>

    ${format === "jpeg" && modeLabel === "viewport" ? `
      <div class="sht-hint-box warn">
        <b>⚠ Lưu ý:</b> Mode <code>viewport</code> với DOM adapter
        (<code>chrome.tabs.captureVisibleTab</code>) <b>luôn trả PNG</b>.
        Để dùng JPEG, tick "Trusted (CDP)" bên dưới.
      </div>
    ` : ""}
  </div>`;
}

// ============================================================
// RENDER — SHARED OPTIONS
// ============================================================
function renderSharedOptions(b, mode) {
  const trusted = isTrusted(b);
  const needsCdp = CDP_REQUIRED_MODES.has(mode);

  return `<div class="sht-section">
    <div class="sht-section-title">
      🔒 Tùy chọn bảo mật
      <span class="sht-title-tail">áp dụng cho cả 5 mode</span>
    </div>

    <label class="sht-check-row">
      <input type="checkbox" data-sht-shared="trusted" ${trusted ? "checked" : ""}>
      <span>Trusted (dùng CDP — mô phỏng user gesture thật)</span>
      ${tip(TIP.cdp_badge)}
    </label>

    ${needsCdp && !trusted ? `
      <div class="sht-hint-box warn">
        <b>⚠ Chưa bật CDP:</b> Mode <code>${esc(mode)}</code> sẽ throw
        <code>E_USER</code> khi chạy. Tick ô trên để bật.
      </div>
    ` : ""}
  </div>`;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = SCREENSHOT_MODES.find(m => m.value === mode) || SCREENSHOT_MODES[0];
  const needsCdp = CDP_REQUIRED_MODES.has(mode);
  const trusted = isTrusted(b);

  const chips = [
    `<span class="sht-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`
  ];

  const sub = getSub(b, mode);

  if (needsCdp) {
    chips.push(
      `<span class="sht-chip ${trusted ? "green" : "red"}">
        ${trusted ? "✓ CDP" : "⚠ Cần CDP"}
      </span>`
    );
  }

  if (mode === "sequence") {
    const n = getSeqItems(b).length;
    chips.push(`<span class="sht-chip purple">${n} ảnh</span>`);
  } else {
    if (sub.as) chips.push(`<span class="sht-chip green">→ {{ ${esc(sub.as)} }}</span>`);
    if (sub.format) chips.push(`<span class="sht-chip gray">${esc(sub.format.toUpperCase())}</span>`);
    if (sub.format === "jpeg" && sub.quality != null) {
      chips.push(`<span class="sht-chip amber">q=${esc(sub.quality)}</span>`);
    }
    if (mode === "element" && sub.selector) {
      const shortSel = String(sub.selector).slice(0, 30);
      chips.push(`<span class="sht-chip gray">${esc(shortSel)}</span>`);
    }
    if (mode === "region") {
      const dim = `${sub.w || 0}×${sub.h || 0} @ (${sub.x || 0},${sub.y || 0})`;
      chips.push(`<span class="sht-chip gray">${esc(dim)}</span>`);
    }
  }

  const jsonPreview = buildPreviewJSON(b, mode);
  const runtime = renderRuntimePreview(b, mode);

  return `<div class="sht-section">
    <div class="sht-section-title">
      👁 Preview
      ${tip(TIP.preview)}
    </div>
    <div class="sht-preview">
      <div class="sht-preview-label">Tóm tắt</div>
      <div class="sht-preview-summary">${chips.join("")}</div>
      <div class="sht-preview-label">JSON sẽ lưu</div>
      <div class="sht-preview-code">${esc(jsonPreview)}</div>
      ${runtime}
    </div>
  </div>`;
}

function renderRuntimePreview(b, mode) {
  const sub = getSub(b, mode);

  if (mode === "sequence") {
    const items = getSeqItems(b);
    if (!items.length) return "";
    const ctx = getPanelCtxSafe();
    if (!ctx) return "";
    const rv = ctx.state?.runtimeVars || {};
    const rows = [];
    let hasAny = false;
    for (const it of items) {
      const as = it?.as;
      if (!as) continue;
      const entry = rv[as];
      if (entry) {
        hasAny = true;
        const val = entry.value;
        const display = val == null
          ? "(null)"
          : (typeof val === "string" && val.length > 80)
            ? val.slice(0, 80) + "…"
            : String(val);
        rows.push(`${as} = ${display}`);
      }
    }
    if (!hasAny) {
      return `<div class="sht-preview-label">Kết quả runtime</div>
        <div class="sht-preview-runtime null">Chưa chạy — bấm ▶ để xem kết quả</div>`;
    }
    return `<div class="sht-preview-label">Kết quả runtime</div>
      <div class="sht-preview-runtime">${rows.map(esc).join("<br>")}</div>`;
  }

  const as = sub.as;
  if (!as) return "";

  const ctx = getPanelCtxSafe();
  if (!ctx) return "";
  const rv = ctx.state?.runtimeVars || {};
  const entry = rv[as];

  if (!entry) {
    return `<div class="sht-preview-label">Kết quả runtime</div>
      <div class="sht-preview-runtime null">Chưa chạy — bấm ▶ để xem kết quả</div>`;
  }

  const val = entry.value;
  if (val == null) {
    return `<div class="sht-preview-label">Kết quả runtime</div>
      <div class="sht-preview-runtime null">{{ ${esc(as)} }} = null</div>`;
  }

  // Nếu là data URL ảnh → hiển thị thumbnail
  if (typeof val === "string" && val.startsWith("data:image/")) {
    const truncated = val.length > 200 ? val.slice(0, 200) + "…" : val;
    return `<div class="sht-preview-label">Kết quả runtime — data URL (${Math.round(val.length / 1024)} KB)</div>
      <img class="sht-preview-thumb" src="${esc(val)}" alt="screenshot preview">
      <div class="sht-preview-runtime">${esc(truncated)}</div>`;
  }

  const display = typeof val === "object"
    ? JSON.stringify(val).slice(0, 200)
    : String(val).slice(0, 200);
  return `<div class="sht-preview-label">Kết quả runtime</div>
    <div class="sht-preview-runtime">{{ ${esc(as)} }} = ${esc(display)}</div>`;
}

// Helper: lấy ctx nếu designer đã set — không import để tránh cycle
let _panelCtxCache = null;
function getPanelCtxSafe() {
  return _panelCtxCache;
}

// ============================================================
// BUILD PREVIEW JSON
// ============================================================
function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "screenshot", mode };

  // Chỉ include sub-object của mode hiện tại
  if (mode === "viewport" && p.viewport && typeof p.viewport === "object") {
    obj.viewport = JSON.parse(JSON.stringify(p.viewport));
  } else if (mode === "fullpage" && p.fullpage && typeof p.fullpage === "object") {
    obj.fullpage = JSON.parse(JSON.stringify(p.fullpage));
  } else if (mode === "element" && p.element && typeof p.element === "object") {
    obj.element = JSON.parse(JSON.stringify(p.element));
  } else if (mode === "region" && p.region && typeof p.region === "object") {
    obj.region = JSON.parse(JSON.stringify(p.region));
  } else if (mode === "sequence" && p.sequence && typeof p.sequence === "object") {
    obj.sequence = {
      items: Array.isArray(p.sequence.items)
        ? JSON.parse(JSON.stringify(p.sequence.items))
        : []
    };
  }

  // trusted flag
  if (p.trusted === true) obj.trusted = true;

  // Advanced fields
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
      input = `<input type="checkbox" data-sht-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-sht-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-sht-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="sht-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="sht-section">
    <div class="sht-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindScreenshotPanel(b, ctx) {
  // Cache ctx để renderRuntimePreview có thể đọc state
  _panelCtxCache = ctx;

  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "viewport" || mode === "fullpage" || mode === "region") {
    bindOutputFields(root, b, ctx, mode);
  } else if (mode === "element") {
    bindElementFields(root, b, ctx);
    bindOutputFields(root, b, ctx, "element");
  } else if (mode === "sequence") {
    bindSequenceMode(root, b, ctx);
  }

  bindSharedOptions(root, b, ctx);
  bindAdvanced(root, b, ctx);

  // Update JSON preview khi trusted thay đổi
  refreshPreview(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-sht-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.shtMode;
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
// BIND — ELEMENT FIELDS (selector + index)
// ============================================================
function bindElementFields(root, b, ctx) {
  const sub = getSub(b, "element");
  root.querySelectorAll("[data-sht-field]").forEach(el => {
    const field = el.dataset.shtField;
    if (field !== "selector" && field !== "index") return;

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

    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });

  // Region fields x/y/w/h
  const region = getSub(b, "region");
  root.querySelectorAll("[data-sht-field]").forEach(el => {
    const field = el.dataset.shtField;
    if (!["x", "y", "w", "h"].includes(field)) return;

    const commit = () => {
      let v = el.value === "" ? 0 : Number(el.value);
      if (!Number.isFinite(v)) v = 0;
      if ((field === "w" || field === "h") && v < 1) v = 1;
      if (region[field] === v) return;
      region[field] = v;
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
// BIND — OUTPUT FIELDS (as / format / quality)
// ============================================================
function bindOutputFields(root, b, ctx, mode) {
  const sub = getSub(b, mode);

  root.querySelectorAll("[data-sht-field]").forEach(el => {
    const field = el.dataset.shtField;
    if (!["as", "format", "quality"].includes(field)) return;

    const commit = () => {
      let v;
      if (field === "quality") {
        v = el.value === "" ? 80 : Number(el.value);
        if (!Number.isFinite(v)) v = 80;
        if (v < 0) v = 0;
        if (v > 100) v = 100;
      } else if (field === "format") {
        v = el.value || "png";
      } else {
        v = String(el.value || "").trim();
        if (v && !IDENTIFIER_RE.test(v)) {
          if (typeof ctx.toastWarn === "function") {
            ctx.toastWarn("Tên biến không hợp lệ", "Chỉ dùng chữ, số, _, $ (bắt đầu bằng chữ hoặc _)");
          }
          el.value = sub[field] || "";
          return;
        }
      }
      if (sub[field] === v) return;
      sub[field] = v;

      // Re-render khi đổi format để toggle quality input
      if (field === "format") {
        if (typeof ctx.renderPanel === "function") {
          ctx.renderPanel();
          return;
        }
      }
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };

    if (el.tagName === "SELECT" || el.type === "number") {
      el.addEventListener("change", commit);
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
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
  const addBtn = root.querySelector("[data-sht-add-item]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const newItem = createScreenshotSeqItem({
        as: "shot" + (items.length + 1)
      });
      items.push(newItem);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // Field commits in rows
  root.querySelectorAll("[data-sht-item][data-sht-item-idx]").forEach(el => {
    const field = el.dataset.shtItem;
    const idx = parseInt(el.dataset.shtItemIdx, 10);
    const tag = el.tagName.toLowerCase();

    const commit = () => {
      const it = getSeqItem(idx, b);
      if (!it) return;

      let v;
      if (tag === "select") {
        v = el.value || "";
      } else if (el.type === "number") {
        if (field === "index") {
          v = el.value === "" ? 1 : Number(el.value);
          if (!Number.isFinite(v) || v < 1) v = 1;
        } else if (field === "quality") {
          if (el.value === "") {
            v = undefined;
          } else {
            v = Number(el.value);
            if (!Number.isFinite(v)) v = 80;
            if (v < 0) v = 0;
            if (v > 100) v = 100;
          }
        } else {
          v = Number(el.value) || 0;
        }
      } else {
        v = String(el.value || "");
      }

      if (field === "as") {
        const trimmed = v.trim();
        if (trimmed && !IDENTIFIER_RE.test(trimmed)) {
          if (typeof ctx.toastWarn === "function") {
            ctx.toastWarn("Tên biến không hợp lệ", "Chỉ dùng chữ, số, _, $");
          }
          el.value = it.as || "";
          return;
        }
        v = trimmed;
      }

      if (it[field] === v) return;
      if (v === undefined) delete it[field];
      else it[field] = v;

      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };

    if (tag === "select" || el.type === "number") {
      el.addEventListener("change", commit);
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    } else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });

  // Up
  root.querySelectorAll("[data-sht-item-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.shtItemIdx, 10);
      if (idx <= 0 || idx >= items.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Down
  root.querySelectorAll("[data-sht-item-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.shtItemIdx, 10);
      if (idx < 0 || idx >= items.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [items[idx], items[idx + 1]] = [items[idx + 1], items[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Delete
  root.querySelectorAll("[data-sht-item-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.shtItemIdx, 10);
      if (idx < 0 || idx >= items.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      items.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — SHARED OPTIONS (trusted)
// ============================================================
function bindSharedOptions(root, b, ctx) {
  root.querySelectorAll("[data-sht-shared]").forEach(el => {
    const field = el.dataset.shtShared;
    if (field !== "trusted") return;

    el.addEventListener("change", () => {
      const v = el.checked === true;
      if (b.params[field] === v) return;
      b.params[field] = v;
      if (typeof ctx.renderPanel === "function") {
        ctx.renderPanel();
        return;
      }
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-sht-adv]").forEach(el => {
    const key = el.dataset.shtAdv;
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
  const preview = root.querySelector(".sht-preview");
  if (!preview) return;
  const mode = getMode(b);

  // Chỉ update JSON code — summary chips + runtime đã được re-render khi
  // panel render lại. Tránh phức tạp hoá partial update.
  const codeEl = preview.querySelector(".sht-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("screenshot", {
  render: (b, ctx) => renderScreenshotPanel(b, ctx),
  bind:   (b, ctx) => bindScreenshotPanel(b, ctx)
});