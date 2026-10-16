// ============================================================
// PenAutoWeb — Panel: scroll (master)
// ⭐ v3.16.0: 3 mode — element / page / infinite
//             + NESTED structure: b.params.element / .page / .infinite
//             + Mode element: scroll element vào viewport
//               Fields: selector · index · to · behavior
//             + Mode page: scroll document (top/bottom/by)
//               Fields: action · amount · axis · behavior
//             + Mode infinite: loop scroll cho lazy-load content
//               Fields: containerSelector · maxScrolls · waitTime ·
//                       scrollAmount · stopCond
//             + Preview build theo mode — truncate selector/container
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  SCROLL_MODES,
  SCROLL_TO_TYPES,
  SCROLL_BEHAVIORS,
  SCROLL_PAGE_ACTIONS,
  SCROLL_ELEMENT_DEFAULTS,
  SCROLL_PAGE_DEFAULTS,
  SCROLL_INFINITE_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ cuộn:\n\n" +
        "• Đến element — Cuộn element vào viewport\n" +
        "                  (top/center/bottom/nearest)\n\n" +
        "• Trang       — Cuộn document/page\n" +
        "                 (về đầu, xuống cuối, hoặc cuộn N px)\n\n" +
        "• Vô hạn      — Loop cuộn cho lazy-load content\n" +
        "                 (feed, danh sách sản phẩm, ...)\n\n" +
        "Mỗi mode có config riêng — đổi mode không ghi đè.",

  // ─── Element mode ──────────────────────────────────────────
  element_selector: "Selector của element cần cuộn đến.\n\n" +
                    "Hỗ trợ CSS, XPath, text=, aria=.\n" +
                    "VD: #section-3, .product-card, //div[@id='main']",

  element_index: "Vị trí khi selector khớp nhiều element.\n" +
                 "1 = đầu tiên, 2 = thứ hai...",

  element_to: "Vị trí element sau khi cuộn:\n\n" +
              "• Đầu (top)     — Element ở mép trên viewport\n" +
              "• Giữa (center) — Element ở giữa viewport\n" +
              "• Cuối (bottom) — Element ở mép dưới viewport\n" +
              "• Gần nhất      — Cuộn ít nhất có thể (nearest edge)",

  element_behavior: "Kiểu cuộn:\n" +
                    "• Tức thời (instant) — Nhảy ngay\n" +
                    "• Mượt (smooth)      — Cuộn từ từ, đẹp mắt",

  // ─── Page mode ─────────────────────────────────────────────
  page_action: "Hành động cuộn:\n\n" +
               "• Về đầu trang (top)  — scrollTo(0)\n" +
               "• Xuống cuối (bottom) — scrollTo(scrollHeight)\n" +
               "• Cuộn N px (by)      — scrollBy(N) trên trục đã chọn",

  page_amount: "Số pixel cuộn (chỉ áp dụng khi action=by).\n" +
               "Hỗ trợ expression {{ }}.\n" +
               "VD: 500, 1000, {{ windowHeight }}",

  page_axis: "Trục cuộn:\n" +
             "• Dọc (y)  — Cuộn lên/xuống\n" +
             "• Ngang (x) — Cuộn trái/phải",

  page_behavior: "Kiểu cuộn:\n" +
                 "• Tức thời (instant) — Nhảy ngay\n" +
                 "• Mượt (smooth)      — Cuộn từ từ",

  // ─── Infinite mode ─────────────────────────────────────────
  infinite_container: "Selector của container cuộn.\n\n" +
                      "Để trống = dùng document.scrollingElement.\n" +
                      "VD: #feed, .timeline, .scroll-container",

  infinite_maxScrolls: "Số lần scroll tối đa.\n\n" +
                       "Bảo vệ khỏi infinite loop.\n" +
                       "VD: 50, 100, 200",

  infinite_waitTime: "Thời gian chờ sau mỗi lần scroll (ms).\n\n" +
                     "Đợi content mới load xong.\n" +
                     "VD: 300, 500, 1000",

  infinite_scrollAmount: "Số pixel cuộn mỗi iteration.\n\n" +
                         "Thường bằng chiều cao viewport.\n" +
                         "VD: 800, 1200",

  infinite_stopCond: "Điều kiện dừng (optional).\n\n" +
                     "Nếu TRUE → dừng scroll ngay.\n" +
                     "Để trống = dừng khi scrollHeight không đổi.\n\n" +
                     "Biến có sẵn trong cond:\n" +
                     "  • scrollTop     — Vị trí hiện tại\n" +
                     "  • scrollHeight  — Tổng chiều cao nội dung\n" +
                     "  • clientHeight  — Chiều cao viewport\n" +
                     "  • lastHeight    — scrollHeight lần trước\n" +
                     "  • iteration     — Số lần đã scroll\n" +
                     "  • deltaHeight   — scrollHeight - lastHeight\n\n" +
                     "VD: {{ iteration >= 20 }}\n" +
                     "    {{ deltaHeight === 0 }}",

  // ─── Preview ───────────────────────────────────────────────
  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const SCROLL_CSS = /* css */ `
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

.scr-field {
  display: flex; flex-direction: column; gap: 4px;
}
.scr-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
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
.scr-field input:focus,
.scr-field select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.scr-field input::placeholder { color: var(--text-4); font-style: italic; }

.scr-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}
.scr-grid-3 {
  display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px;
}

.scr-check-row {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 0; cursor: pointer;
  user-select: none; font-size: 12px; color: var(--text-2);
}
.scr-check-row input[type=checkbox] {
  width: 15px; height: 15px;
  accent-color: var(--accent-blue-d);
  cursor: pointer; flex-shrink: 0;
}

/* ---- Preview ---- */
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
  .scr-grid-2, .scr-grid-3 { grid-template-columns: 1fr; }
}
`;

injectCss("paw-panel-scroll", SCROLL_CSS);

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
  return SCROLL_MODES.some(x => x.value === m) ? m : "element";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "element")  b.params.element  = JSON.parse(JSON.stringify(SCROLL_ELEMENT_DEFAULTS));
    else if (mode === "page") b.params.page    = JSON.parse(JSON.stringify(SCROLL_PAGE_DEFAULTS));
    else if (mode === "infinite") b.params.infinite = JSON.parse(JSON.stringify(SCROLL_INFINITE_DEFAULTS));
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getIndex(sub) {
  const n = Number(sub?.index);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderScrollPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "element"  ? renderElementMode(b)  : ""}
    ${mode === "page"     ? renderPageMode(b)     : ""}
    ${mode === "infinite" ? renderInfiniteMode(b) : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = SCROLL_MODES.map(m => `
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
  const modeInfo = SCROLL_MODES.find(m => m.value === mode) || SCROLL_MODES[0];
  return `<div class="scr-actions-bar">
    ${tip(TIP.mode)}
    <span class="scr-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — ELEMENT MODE
// ============================================================
function renderElementMode(b) {
  const sub = getSub(b, "element");
  const selector = sub.selector || "";
  const index = getIndex(sub);
  const to = sub.to || "center";
  const behavior = sub.behavior || "instant";

  const toOpts = SCROLL_TO_TYPES.map(t =>
    `<option value="${esc(t.value)}" ${t.value === to ? "selected" : ""}>${esc(t.label)}</option>`
  ).join("");

  const behaviorOpts = SCROLL_BEHAVIORS.map(x =>
    `<option value="${esc(x.value)}" ${x.value === behavior ? "selected" : ""}>${esc(x.label)}</option>`
  ).join("");

  return `
    <div class="scr-hint-box info">
      ⓘ Config riêng cho mode <b>Đến element</b> — không ảnh hưởng mode khác.
    </div>

    <div class="scr-section">
      <div class="scr-section-title">🎯 Target element</div>

      <div class="scr-field">
        <div class="pf-label-row">
          <label>Selector <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.element_selector)}
        </div>
        <input type="text" data-scr-field="selector"
               value="${esc(selector)}"
               placeholder="VD: #section-3, .product-card"
               spellcheck="false">
      </div>

      <div class="scr-field">
        <div class="pf-label-row">
          <label>Index</label>
          ${tip(TIP.element_index)}
        </div>
        <input type="number" data-scr-field="index"
               value="${index}" min="1" step="1" placeholder="1">
      </div>
    </div>

    <div class="scr-section">
      <div class="scr-section-title">📐 Vị trí cuộn</div>

      <div class="scr-grid-2">
        <div class="scr-field">
          <div class="pf-label-row">
            <label>Cuộn đến</label>
            ${tip(TIP.element_to)}
          </div>
          <select data-scr-field="to">${toOpts}</select>
        </div>

        <div class="scr-field">
          <div class="pf-label-row">
            <label>Kiểu cuộn</label>
            ${tip(TIP.element_behavior)}
          </div>
          <select data-scr-field="behavior">${behaviorOpts}</select>
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — PAGE MODE
// ============================================================
function renderPageMode(b) {
  const sub = getSub(b, "page");
  const action = sub.action || "bottom";
  const amount = Math.max(0, Number(sub.amount) || 500);
  const axis = sub.axis === "x" ? "x" : "y";
  const behavior = sub.behavior || "instant";

  const actionOpts = SCROLL_PAGE_ACTIONS.map(x =>
    `<option value="${esc(x.value)}" ${x.value === action ? "selected" : ""}>${x.icon} ${esc(x.label)}</option>`
  ).join("");

  const behaviorOpts = SCROLL_BEHAVIORS.map(x =>
    `<option value="${esc(x.value)}" ${x.value === behavior ? "selected" : ""}>${esc(x.label)}</option>`
  ).join("");

  const showAmount = action === "by";

  return `
    <div class="scr-hint-box info">
      ⓘ Config riêng cho mode <b>Trang</b> — không ảnh hưởng mode khác.
    </div>

    <div class="scr-section">
      <div class="scr-section-title">📄 Cuộn document</div>

      <div class="scr-field">
        <div class="pf-label-row">
          <label>Hành động <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.page_action)}
        </div>
        <select data-scr-field="action">${actionOpts}</select>
      </div>

      ${showAmount ? `
        <div class="scr-grid-2">
          <div class="scr-field">
            <div class="pf-label-row">
              <label>Số pixel</label>
              ${tip(TIP.page_amount)}
            </div>
            <input type="number" data-scr-field="amount"
                   value="${amount}" min="0" step="50"
                   placeholder="VD: 500">
          </div>

          <div class="scr-field">
            <div class="pf-label-row">
              <label>Trục</label>
              ${tip(TIP.page_axis)}
            </div>
            <select data-scr-field="axis">
              <option value="y" ${axis === "y" ? "selected" : ""}>Dọc (y)</option>
              <option value="x" ${axis === "x" ? "selected" : ""}>Ngang (x)</option>
            </select>
          </div>
        </div>
      ` : ""}

      <div class="scr-field">
        <div class="pf-label-row">
          <label>Kiểu cuộn</label>
          ${tip(TIP.page_behavior)}
        </div>
        <select data-scr-field="behavior">${behaviorOpts}</select>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — INFINITE MODE
// ============================================================
function renderInfiniteMode(b) {
  const sub = getSub(b, "infinite");
  const containerSelector = sub.containerSelector || "";
  const maxScrolls = Math.max(1, Number(sub.maxScrolls) || 50);
  const waitTime = Math.max(0, Number(sub.waitTime) || 500);
  const scrollAmount = Math.max(1, Number(sub.scrollAmount) || 800);
  const stopCond = sub.stopCond || "";

  return `
    <div class="scr-hint-box info">
      ⓘ Config riêng cho mode <b>Vô hạn</b> — không ảnh hưởng mode khác.<br>
      Loop: cuộn <code>scrollAmount</code> px → chờ <code>waitTime</code> ms → lặp.<br>
      Tự động dừng khi <code>scrollHeight</code> không đổi 2 lần liên tiếp, hoặc
      vượt <code>maxScrolls</code>, hoặc <code>stopCond</code> trả TRUE.
    </div>

    <div class="scr-section">
      <div class="scr-section-title">♾️ Infinite scroll</div>

      <div class="scr-field">
        <div class="pf-label-row">
          <label>Container selector</label>
          ${tip(TIP.infinite_container)}
        </div>
        <input type="text" data-scr-field="containerSelector"
               value="${esc(containerSelector)}"
               placeholder="(để trống = document.scrollingElement)"
               spellcheck="false">
        <div class="scr-hint">Để trống nếu cuộn toàn page. Điền khi cuộn trong modal / feed riêng.</div>
      </div>

      <div class="scr-grid-3">
        <div class="scr-field">
          <div class="pf-label-row">
            <label>Max scrolls</label>
            ${tip(TIP.infinite_maxScrolls)}
          </div>
          <input type="number" data-scr-field="maxScrolls"
                 value="${maxScrolls}" min="1" step="1"
                 placeholder="50">
        </div>

        <div class="scr-field">
          <div class="pf-label-row">
            <label>Wait time (ms)</label>
            ${tip(TIP.infinite_waitTime)}
          </div>
          <input type="number" data-scr-field="waitTime"
                 value="${waitTime}" min="0" step="50"
                 placeholder="500">
        </div>

        <div class="scr-field">
          <div class="pf-label-row">
            <label>Cuộn mỗi lần (px)</label>
            ${tip(TIP.infinite_scrollAmount)}
          </div>
          <input type="number" data-scr-field="scrollAmount"
                 value="${scrollAmount}" min="1" step="50"
                 placeholder="800">
        </div>
      </div>
    </div>

    <div class="scr-section">
      <div class="scr-section-title">
        ⏹ Điều kiện dừng (optional)
        ${tip(TIP.infinite_stopCond)}
      </div>

      <div class="scr-field">
        <input type="text" data-scr-field="stopCond"
               value="${esc(stopCond)}"
               placeholder="VD: {{ iteration >= 20 }}"
               spellcheck="false">
        <div class="scr-hint">
          Biến có sẵn: <code>scrollTop</code> · <code>scrollHeight</code> ·
          <code>clientHeight</code> · <code>lastHeight</code> ·
          <code>iteration</code> · <code>deltaHeight</code>
        </div>
      </div>

      <div class="scr-hint-box">
        <b>Mặc định:</b> nếu để trống, dừng khi <code>scrollHeight</code> không
        đổi 2 lần liên tiếp (đã hết content để load).<br>
        <b>Stop cond:</b> đặt điều kiện riêng nếu cần dừng sớm
        (VD: đã có đủ N item, đã gặp element target, ...).
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = SCROLL_MODES.find(m => m.value === mode) || SCROLL_MODES[0];
  const chips = [];

  chips.push(`<span class="scr-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  const sub = getSub(b, mode);

  if (mode === "element") {
    const sel = String(sub.selector || "").slice(0, 30);
    chips.push(`<span class="scr-chip green">${esc(sel || "(chưa có)")}</span>`);
    if (sub.index > 1) chips.push(`<span class="scr-chip gray">idx=${sub.index}</span>`);
    chips.push(`<span class="scr-chip purple">${esc(sub.to || "center")}</span>`);
    if (sub.behavior === "smooth") chips.push(`<span class="scr-chip amber">smooth</span>`);
  } else if (mode === "page") {
    const act = sub.action || "bottom";
    chips.push(`<span class="scr-chip green">${esc(act)}</span>`);
    if (act === "by") {
      chips.push(`<span class="scr-chip purple">${sub.axis || "y"}=${sub.amount || 0}px</span>`);
    }
    if (sub.behavior === "smooth") chips.push(`<span class="scr-chip amber">smooth</span>`);
  } else if (mode === "infinite") {
    const n = Number(sub.maxScrolls) || 50;
    chips.push(`<span class="scr-chip green">max ${n}</span>`);
    chips.push(`<span class="scr-chip gray">${Number(sub.scrollAmount) || 800}px</span>`);
    chips.push(`<span class="scr-chip gray">${Number(sub.waitTime) || 500}ms</span>`);
    if (sub.containerSelector) {
      const cont = String(sub.containerSelector).slice(0, 25);
      chips.push(`<span class="scr-chip purple">${esc(cont)}</span>`);
    } else {
      chips.push(`<span class="scr-chip gray">document</span>`);
    }
    if (sub.stopCond) chips.push(`<span class="scr-chip amber">stopCond</span>`);
  }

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
  const obj = { type: "scroll", mode };

  if (mode === "element" && p.element && typeof p.element === "object") {
    obj.element = JSON.parse(JSON.stringify(p.element));
  } else if (mode === "page" && p.page && typeof p.page === "object") {
    obj.page = JSON.parse(JSON.stringify(p.page));
  } else if (mode === "infinite" && p.infinite && typeof p.infinite === "object") {
    obj.infinite = JSON.parse(JSON.stringify(p.infinite));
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
function bindScrollPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "element")       bindElementMode(root, b, ctx);
  else if (mode === "page")     bindPageMode(root, b, ctx);
  else if (mode === "infinite") bindInfiniteMode(root, b, ctx);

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
// BIND — ELEMENT MODE
// ============================================================
function bindElementMode(root, b, ctx) {
  const sub = getSub(b, "element");

  // Text fields (selector)
  const selInput = root.querySelector('[data-scr-field="selector"]');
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

  // Number fields (index)
  const idxInput = root.querySelector('[data-scr-field="index"]');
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

  // Select fields (to, behavior)
  const toSel = root.querySelector('[data-scr-field="to"]');
  if (toSel) {
    toSel.addEventListener("change", () => {
      if (sub.to === toSel.value) return;
      sub.to = toSel.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  }

  const behSel = root.querySelector('[data-scr-field="behavior"]');
  if (behSel) {
    behSel.addEventListener("change", () => {
      if (sub.behavior === behSel.value) return;
      sub.behavior = behSel.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  }
}

// ============================================================
// BIND — PAGE MODE
// ============================================================
function bindPageMode(root, b, ctx) {
  const sub = getSub(b, "page");

  // Action select — re-render khi đổi action (để show/hide amount+axis)
  const actionSel = root.querySelector('[data-scr-field="action"]');
  if (actionSel) {
    actionSel.addEventListener("change", () => {
      const v = actionSel.value;
      if (sub.action === v) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.action = v;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // Amount (chỉ hiện khi action=by)
  const amountInput = root.querySelector('[data-scr-field="amount"]');
  if (amountInput) {
    const commit = () => {
      let v = amountInput.value === "" ? 0 : Number(amountInput.value);
      if (!Number.isFinite(v) || v < 0) v = 0;
      if (sub.amount === v) return;
      sub.amount = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    amountInput.addEventListener("blur", commit);
    amountInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); amountInput.blur(); }
    });
  }

  // Axis select
  const axisSel = root.querySelector('[data-scr-field="axis"]');
  if (axisSel) {
    axisSel.addEventListener("change", () => {
      if (sub.axis === axisSel.value) return;
      sub.axis = axisSel.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  }

  // Behavior select
  const behSel = root.querySelector('[data-scr-field="behavior"]');
  if (behSel) {
    behSel.addEventListener("change", () => {
      if (sub.behavior === behSel.value) return;
      sub.behavior = behSel.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  }
}

// ============================================================
// BIND — INFINITE MODE
// ============================================================
function bindInfiniteMode(root, b, ctx) {
  const sub = getSub(b, "infinite");

  // Container selector (text)
  const containerInput = root.querySelector('[data-scr-field="containerSelector"]');
  if (containerInput) {
    const commit = () => {
      const v = containerInput.value;
      if (sub.containerSelector === v) return;
      sub.containerSelector = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    containerInput.addEventListener("blur", commit);
    containerInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); containerInput.blur(); }
    });
  }

  // Stop condition (text expression)
  const stopInput = root.querySelector('[data-scr-field="stopCond"]');
  if (stopInput) {
    const commit = () => {
      const v = stopInput.value;
      if (sub.stopCond === v) return;
      sub.stopCond = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    stopInput.addEventListener("blur", commit);
    stopInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); stopInput.blur(); }
    });
  }

  // Numeric fields (maxScrolls, waitTime, scrollAmount)
  const NUMERIC = {
    maxScrolls:    { min: 1, def: 50 },
    waitTime:      { min: 0, def: 500 },
    scrollAmount:  { min: 1, def: 800 }
  };

  root.querySelectorAll("[data-scr-field]").forEach(el => {
    const field = el.dataset.scrField;
    if (!NUMERIC[field]) return;
    const { min, def } = NUMERIC[field];

    const commit = () => {
      let v = el.value === "" ? def : Number(el.value);
      if (!Number.isFinite(v) || v < min) v = min;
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
function refreshPreview(root, b, ctx) {
  const preview = root.querySelector(".scr-preview");
  if (!preview) return;
  const mode = getMode(b);

  // Update summary chips
  const summaryEl = preview.querySelector(".scr-preview-summary");
  if (summaryEl) {
    const modeInfo = SCROLL_MODES.find(m => m.value === mode) || SCROLL_MODES[0];
    const chips = [`<span class="scr-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];
    const sub = getSub(b, mode);

    if (mode === "element") {
      const sel = String(sub.selector || "").slice(0, 30);
      chips.push(`<span class="scr-chip green">${esc(sel || "(chưa có)")}</span>`);
      if (sub.index > 1) chips.push(`<span class="scr-chip gray">idx=${sub.index}</span>`);
      chips.push(`<span class="scr-chip purple">${esc(sub.to || "center")}</span>`);
      if (sub.behavior === "smooth") chips.push(`<span class="scr-chip amber">smooth</span>`);
    } else if (mode === "page") {
      const act = sub.action || "bottom";
      chips.push(`<span class="scr-chip green">${esc(act)}</span>`);
      if (act === "by") {
        chips.push(`<span class="scr-chip purple">${sub.axis || "y"}=${sub.amount || 0}px</span>`);
      }
      if (sub.behavior === "smooth") chips.push(`<span class="scr-chip amber">smooth</span>`);
    } else if (mode === "infinite") {
      const n = Number(sub.maxScrolls) || 50;
      chips.push(`<span class="scr-chip green">max ${n}</span>`);
      chips.push(`<span class="scr-chip gray">${Number(sub.scrollAmount) || 800}px</span>`);
      chips.push(`<span class="scr-chip gray">${Number(sub.waitTime) || 500}ms</span>`);
      if (sub.containerSelector) {
        const cont = String(sub.containerSelector).slice(0, 25);
        chips.push(`<span class="scr-chip purple">${esc(cont)}</span>`);
      } else {
        chips.push(`<span class="scr-chip gray">document</span>`);
      }
      if (sub.stopCond) chips.push(`<span class="scr-chip amber">stopCond</span>`);
    }

    summaryEl.innerHTML = chips.join("");
  }

  // Update JSON code
  const codeEl = preview.querySelector(".scr-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("scroll", {
  render: (b, ctx) => renderScrollPanel(b, ctx),
  bind:   (b, ctx) => bindScrollPanel(b, ctx)
});