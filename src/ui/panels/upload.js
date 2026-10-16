// ============================================================
// PenAutoWeb — Panel: upload (master)
// ⭐ v3.16.0: 3 mode — file / multi / base64
//             + NESTED structure: b.params.file / .multi / .base64
//             + Mode file:   upload 1 file từ storage
//             + Mode multi:  upload N file cùng lúc (dynamic paths[])
//             + Mode base64: upload inline từ base64 + filename + mime
//             + File picker tích hợp qua ctx.openFilePicker()
//             + Size preview realtime cho base64
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  UPLOAD_MODES,
  UPLOAD_FILE_DEFAULTS,
  UPLOAD_MULTI_DEFAULTS,
  UPLOAD_BASE64_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ upload:\n\n" +
        "• 1 file         — Upload 1 file từ storage\n" +
        "                   (đã upload ở tab Files của IDE)\n\n" +
        "• Nhiều file     — Upload nhiều file cùng lúc\n" +
        "                   (yêu cầu <input multiple>)\n\n" +
        "• Base64 inline  — Payload nhúng trực tiếp\n" +
        "                   (không cần lưu file trong storage)\n\n" +
        "Mỗi mode có config riêng — đổi mode không ghi đè.",

  // ─── Shared target ─────────────────────────────────────────
  selector: "Selector của element <input type=\"file\">.\n\n" +
            "Hỗ trợ CSS, XPath, text=, aria=.\n" +
            "VD: input[type=file], #avatar-upload\n\n" +
            "⚠ Phải là <input type=\"file\"> native.",

  index: "Vị trí khi selector khớp nhiều element.\n" +
         "1 = đầu tiên, 2 = thứ hai...",

  // ─── File mode ─────────────────────────────────────────────
  file_path: "Tên file trong storage của extension.\n\n" +
             "File phải được upload trước ở tab Files (IDE).\n" +
             "Hỗ trợ biểu thức {{ }}.\n\n" +
             "VD: avatar.png, data.xlsx, {{ fileName }}",

  file_pick: "Chọn file từ storage",

  // ─── Multi mode ────────────────────────────────────────────
  multi_paths: "Danh sách file cần upload cùng lúc.\n\n" +
               "Element target phải có attribute `multiple`.\n\n" +
               "Thứ tự file trong list = thứ tự gửi vào input.\n" +
               "VD: [\"a.png\", \"b.png\", \"c.png\"]",

  multi_add: "Thêm 1 file mới vào cuối danh sách.",
  multi_row_path: "Tên file trong storage.\nHỗ trợ expression {{ }}.",

  // ─── Base64 mode ───────────────────────────────────────────
  base64_filename: "Tên file sẽ hiển thị trong input.files.\n\n" +
                   "Hỗ trợ biểu thức {{ }}.\n" +
                   "VD: avatar.png, report-{{ ts }}.pdf",

  base64_mime: "MIME type của file.\n\n" +
               "VD: image/png, application/pdf,\n" +
               "    text/csv, application/json\n\n" +
               "Để trống = application/octet-stream.\n" +
               "Chọn từ datalist hoặc nhập tay.",

  base64_data: "Nội dung file dạng base64.\n\n" +
               "Hỗ trợ biểu thức {{ }} trỏ tới biến chứa base64.\n\n" +
               "⚠ Payload lớn (> 5MB) → có thể gây chậm UI.\n" +
               "  Ưu tiên dùng mode=file nếu có thể.",

  // ─── Preview ───────────────────────────────────────────────
  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// MIME DATALIST (gợi ý)
// ============================================================
const MIME_SUGGESTIONS = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/svg+xml",
  "application/pdf",
  "application/json",
  "application/zip",
  "text/csv",
  "text/plain",
  "text/html",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
];

// ============================================================
// CSS
// ============================================================
const UPLOAD_CSS = /* css */ `
.upl-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.upl-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}
.upl-native-badge {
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

.upl-mode-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.upl-mode-btn {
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
.upl-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.upl-mode-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.upl-mode-btn-icon { font-size: 18px; line-height: 1; }
.upl-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.upl-mode-btn-desc {
  font-size: 10px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.upl-mode-btn.active .upl-mode-btn-desc { color: #93c5fd; }

.upl-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.upl-section:last-child { margin-bottom: 0; }
.upl-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.upl-section-title .upl-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.upl-hint-box {
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.55;
}
.upl-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.upl-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
}
.upl-hint-box code {
  background: rgba(0, 0, 0, .25);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: inherit;
}

.upl-field {
  display: flex; flex-direction: column; gap: 4px;
}
.upl-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.upl-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.upl-field .upl-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.upl-field input[type=text],
.upl-field input[type=number],
.upl-field select,
.upl-field textarea {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.upl-field textarea {
  font-family: ui-monospace, monospace;
  resize: vertical;
  min-height: 80px;
  line-height: 1.45;
  word-break: break-all;
}
.upl-field input:focus,
.upl-field select:focus,
.upl-field textarea:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.upl-field input::placeholder,
.upl-field textarea::placeholder { color: var(--text-4); font-style: italic; }

.upl-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}

/* ---- Multi paths table ---- */
.upl-paths-table {
  display: flex; flex-direction: column;
  border: 1px solid var(--border-1);
  border-radius: 6px;
  overflow: hidden;
  background: var(--bg-panel);
}
.upl-paths-head {
  display: grid;
  grid-template-columns: 26px minmax(160px, 1fr) auto auto;
  gap: 6px; padding: 6px 8px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-1);
  font-size: 10px; font-weight: 700;
  color: var(--text-3); text-transform: uppercase;
  letter-spacing: .04em; align-items: center;
}
.upl-paths-row {
  display: grid;
  grid-template-columns: 26px minmax(160px, 1fr) auto auto;
  gap: 6px; padding: 6px 8px;
  border-bottom: 1px solid var(--border-1);
  align-items: center;
  transition: background .08s;
}
.upl-paths-row:last-child { border-bottom: none; }
.upl-paths-row:hover { background: var(--bg-elevated); }
.upl-paths-row input[type=text] {
  font: 11.5px ui-monospace, monospace;
  padding: 4px 7px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.upl-paths-row input:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.upl-paths-no {
  text-align: center; color: var(--text-4);
  font-family: ui-monospace, monospace;
  font-size: 11px; font-weight: 600;
}
.upl-paths-actions {
  display: flex; gap: 2px; justify-content: flex-end;
}
.upl-pick-btn {
  font: inherit; font-size: 13px;
  padding: 3px 8px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated);
  color: var(--text-1);
  cursor: pointer;
  transition: background .12s;
  flex-shrink: 0;
  line-height: 1;
}
.upl-pick-btn:hover { background: var(--bg-hover); }

.upl-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
  transition: background .12s, color .12s;
}
.upl-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.upl-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.upl-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

.upl-empty-box {
  padding: 18px; text-align: center;
  color: var(--text-4); font-size: 11.5px;
  font-style: italic;
  border: 1px dashed var(--border-2);
  border-radius: 5px;
}

/* ---- Base64 info ---- */
.upl-b64-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 6px 8px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11px;
  font-family: ui-monospace, monospace;
  color: var(--text-3);
  align-items: center;
}
.upl-b64-meta .upl-b64-chip {
  padding: 1px 7px;
  border-radius: 3px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-2);
  color: var(--text-2);
}
.upl-b64-meta .upl-b64-chip.warn {
  background: #422006; color: #fbbf24; border-color: #92400e;
}
.upl-b64-meta .upl-b64-chip.red {
  background: #450a0a; color: #fecaca; border-color: #b91c1c;
}

/* ---- Preview ---- */
.upl-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.upl-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.upl-preview-summary {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.upl-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600;
}
.upl-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.upl-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.upl-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.upl-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.upl-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }
.upl-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }

.upl-preview-code {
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
  .upl-mode-grid { grid-template-columns: 1fr; }
  .upl-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .upl-grid-2 { grid-template-columns: 1fr; }
  .upl-paths-head { display: none; }
  .upl-paths-row {
    grid-template-columns: 26px 1fr auto auto;
    gap: 4px;
  }
}
`;

injectCss("paw-panel-upload", UPLOAD_CSS);

// ============================================================
// HELPERS
// ============================================================
/** @param {string} id @returns {any} */

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const tip = (text) => `<span class="pf-tip" data-tip="${esc(text)}">?</span>`;

function fmtBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(2) + " MB";
}

function estimateB64Bytes(b64) {
  if (typeof b64 !== "string" || !b64) return 0;
  const len = b64.length;
  const padding = (b64.match(/=+$/) || [""])[0].length;
  return Math.max(0, Math.floor(len * 3 / 4) - padding);
}

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return UPLOAD_MODES.some(x => x.value === m) ? m : "file";
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "file")        b.params.file   = JSON.parse(JSON.stringify(UPLOAD_FILE_DEFAULTS));
    else if (mode === "multi")  b.params.multi  = JSON.parse(JSON.stringify(UPLOAD_MULTI_DEFAULTS));
    else if (mode === "base64") b.params.base64 = JSON.parse(JSON.stringify(UPLOAD_BASE64_DEFAULTS));
  } else if (mode === "multi" && !Array.isArray(sub.paths)) {
    sub.paths = [];
  }
  return b.params[mode];
}

function getSub(b, mode) { return ensureSubObject(b, mode); }

function getIndex(sub) {
  const n = Number(sub?.index);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

function getMultiPaths(b) {
  const sub = getSub(b, "multi");
  if (!Array.isArray(sub.paths)) sub.paths = [];
  return sub.paths;
}

// ============================================================
// FILE PICKER HELPER
// ============================================================
function pickFile(ctx, onPicked, opts = {}) {
  if (typeof ctx.openFilePicker !== "function") {
    if (typeof ctx.toastWarn === "function") {
      ctx.toastWarn("Không mở được file picker", "ctx.openFilePicker không khả dụng");
    }
    return;
  }
  try {
    const accept = String(opts.accept || "");
    ctx.openFilePicker(accept, (name) => {
      if (!name) return;
      try { onPicked(name); }
      catch (e) {
        if (typeof ctx.toastErr === "function") ctx.toastErr("Lỗi chọn file", e.message);
      }
    });
  } catch (e) {
    if (typeof ctx.toastErr === "function") ctx.toastErr("Lỗi mở picker", e.message);
  }
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderUploadPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${renderNativeWarn()}
    ${mode === "file"   ? renderFileMode(b)   : ""}
    ${mode === "multi"  ? renderMultiMode(b)  : ""}
    ${mode === "base64" ? renderBase64Mode(b) : ""}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = UPLOAD_MODES.map(m => `
    <button type="button"
            class="upl-mode-btn${m.value === currentMode ? " active" : ""}"
            data-upl-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="upl-mode-btn-icon">${m.icon}</span>
      <span class="upl-mode-btn-label">${esc(m.label)}</span>
      <span class="upl-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="upl-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = UPLOAD_MODES.find(m => m.value === mode) || UPLOAD_MODES[0];
  return `<div class="upl-actions-bar">
    ${tip(TIP.mode)}
    <span class="upl-native-badge">📁 input[type=file]</span>
    <span class="upl-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — NATIVE WARN
// ============================================================
function renderNativeWarn() {
  return `<div class="upl-hint-box warn">
    <b>⚠ Lưu ý:</b> Chỉ hoạt động với <code>&lt;input type="file"&gt;</code> native.
    Với custom uploader (dropzone, react-dropzone, ...)
    → cần đảm bảo element có <code>type="file"</code> hoặc dùng JS click ẩn.
  </div>`;
}

// ============================================================
// RENDER — TARGET SECTION (dùng chung cho 3 mode)
// ============================================================
function renderTargetSection(sub) {
  const selector = sub.selector || "";
  const index = getIndex(sub);

  return `
    <div class="upl-field">
      <div class="pf-label-row">
        <label>Selector <span style="color:var(--accent-red)">*</span></label>
        ${tip(TIP.selector)}
      </div>
      <input type="text" data-upl-field="selector"
             value="${esc(selector)}"
             placeholder="VD: input[type=file], #avatar-upload"
             spellcheck="false">
    </div>

    <div class="upl-field">
      <div class="pf-label-row">
        <label>Index</label>
        ${tip(TIP.index)}
      </div>
      <input type="number" data-upl-field="index"
             value="${index}" min="1" step="1" placeholder="1">
    </div>
  `;
}

// ============================================================
// RENDER — FILE MODE
// ============================================================
function renderFileMode(b) {
  const sub = getSub(b, "file");
  const path = sub.path != null ? String(sub.path) : "";

  return `
    <div class="upl-hint-box info">
      ⓘ Config riêng cho mode <b>1 file</b> — không ảnh hưởng mode khác.
    </div>

    <div class="upl-section">
      <div class="upl-section-title">🎯 Target</div>
      ${renderTargetSection(sub)}
    </div>

    <div class="upl-section">
      <div class="upl-section-title">📎 File cần upload</div>

      <div class="upl-field">
        <div class="pf-label-row">
          <label>Tên file <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.file_path)}
        </div>
        <div class="pf-input-group">
          <input type="text"
                 data-upl-field="path"
                 value="${esc(path)}"
                 placeholder="VD: avatar.png  hoặc  {{ fileName }}"
                 spellcheck="false">
          <button type="button"
                  class="pf-btn-file"
                  data-upl-pick
                  title="${esc(TIP.file_pick)}">📁</button>
        </div>
        <div class="upl-hint">
          File phải có trong storage — mở <b>IDE → tab Files</b> để upload trước.
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MULTI MODE
// ============================================================
function renderMultiMode(b) {
  const paths = getMultiPaths(b);

  return `
    <div class="upl-hint-box info">
      ⓘ Config riêng cho mode <b>Nhiều file</b> — không ảnh hưởng mode khác.
    </div>

    <div class="upl-section">
      <div class="upl-section-title">🎯 Target</div>
      ${renderTargetSection(getSub(b, "multi"))}
    </div>

    <div class="upl-section">
      <div class="upl-section-title">
        📚 Danh sách file
        ${tip(TIP.multi_paths)}
        <span class="upl-title-tail">${paths.length} file${paths.length !== 1 ? "s" : ""}</span>
      </div>

      ${paths.length === 0
        ? `<div class="upl-empty-box">Chưa có file nào. Bấm "+ Thêm file" để bắt đầu.</div>`
        : `<div class="upl-paths-table">
            <div class="upl-paths-head">
              <span>#</span>
              <span>Tên file</span>
              <span></span>
              <span></span>
            </div>
            ${paths.map((p, i) => renderMultiPathRow(p, i, paths.length)).join("")}
          </div>`
      }
      <button type="button" class="add-binding-btn" data-upl-add-path>
        + Thêm file
      </button>
    </div>
  `;
}

function renderMultiPathRow(p, idx, total) {
  const path = p == null ? "" : String(p);
  return `<div class="upl-paths-row" data-upl-path-idx="${idx}">
    <span class="upl-paths-no">${idx + 1}</span>
    <input type="text"
           data-upl-path="input"
           data-upl-path-idx="${idx}"
           value="${esc(path)}"
           placeholder="VD: data1.xlsx"
           spellcheck="false">
    <button type="button"
            class="upl-pick-btn"
            data-upl-path-pick
            data-upl-path-idx="${idx}"
            title="${esc(TIP.file_pick)}">📁</button>
    <span class="upl-paths-actions">
      <button type="button" class="upl-icon-btn"
              data-upl-path-up
              data-upl-path-idx="${idx}"
              title="Lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="upl-icon-btn"
              data-upl-path-down
              data-upl-path-idx="${idx}"
              title="Xuống" ${idx === total - 1 ? "disabled" : ""}>▼</button>
      <button type="button" class="upl-icon-btn danger"
              data-upl-path-del
              data-upl-path-idx="${idx}"
              title="Xóa file">🗑</button>
    </span>
  </div>`;
}

// ============================================================
// RENDER — BASE64 MODE
// ============================================================
function renderBase64Mode(b) {
  const sub = getSub(b, "base64");
  const filename = sub.filename != null ? String(sub.filename) : "";
  const mime = sub.mime != null ? String(sub.mime) : "application/octet-stream";
  const base64 = sub.base64 != null ? String(sub.base64) : "";

  const datalistId = `upl-mime-${b.id || "upload"}`;

  const opts = MIME_SUGGESTIONS.map(v =>
    `<option value="${esc(v)}"></option>`
  ).join("");

  const bytes = estimateB64Bytes(base64);
  const b64Len = base64.length;
  const warnings = [];
  if (bytes >= 5 * 1024 * 1024) warnings.push("red");
  else if (bytes >= 1 * 1024 * 1024) warnings.push("warn");

  const sizeChips = base64
    ? `<div class="upl-b64-meta">
         <span class="upl-b64-chip">b64: ${fmtBytes(b64Len)}</span>
         <span class="upl-b64-chip ${warnings[0] || ""}">≈ ${fmtBytes(bytes)}</span>
         ${warnings[0] === "red"
           ? `<span class="upl-b64-chip red">⚠ Payload rất lớn — có thể chậm UI</span>`
           : warnings[0] === "warn"
             ? `<span class="upl-b64-chip warn">⚠ Payload lớn</span>`
             : ""}
       </div>`
    : `<div class="upl-hint">Chưa có base64 — paste payload hoặc dùng biến <code>{{ base64Data }}</code>.</div>`;

  return `
    <datalist id="${esc(datalistId)}">${opts}</datalist>

    <div class="upl-hint-box info">
      ⓘ Config riêng cho mode <b>Base64 inline</b> — không ảnh hưởng mode khác.<br>
      Dùng khi không muốn lưu file trong storage (VD: file tạm, file sinh runtime).
    </div>

    <div class="upl-section">
      <div class="upl-section-title">🎯 Target</div>
      ${renderTargetSection(sub)}
    </div>

    <div class="upl-section">
      <div class="upl-section-title">🔢 Payload inline</div>

      <div class="upl-grid-2">
        <div class="upl-field">
          <div class="pf-label-row">
            <label>Tên file <span style="color:var(--accent-red)">*</span></label>
            ${tip(TIP.base64_filename)}
          </div>
          <input type="text"
                 data-upl-field="filename"
                 value="${esc(filename)}"
                 placeholder="VD: avatar.png"
                 spellcheck="false">
        </div>

        <div class="upl-field">
          <div class="pf-label-row">
            <label>MIME type</label>
            ${tip(TIP.base64_mime)}
          </div>
          <input type="text"
                 list="${esc(datalistId)}"
                 data-upl-field="mime"
                 value="${esc(mime)}"
                 placeholder="application/octet-stream"
                 spellcheck="false">
        </div>
      </div>

      <div class="upl-field">
        <div class="pf-label-row">
          <label>Base64 data <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.base64_data)}
        </div>
        <textarea data-upl-field="base64"
                  rows="6"
                  placeholder="iVBORw0KGgoAAAANSUhEUgAA..."
                  spellcheck="false">${esc(base64)}</textarea>
        ${sizeChips}
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const modeInfo = UPLOAD_MODES.find(m => m.value === mode) || UPLOAD_MODES[0];
  const chips = [];

  chips.push(`<span class="upl-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`);

  const sub = getSub(b, mode);
  const sel = String(sub.selector || "").slice(0, 30);
  chips.push(`<span class="upl-chip gray">${esc(sel || "(chưa có)")}</span>`);
  if (sub.index > 1) chips.push(`<span class="upl-chip gray">idx=${sub.index}</span>`);

  if (mode === "file") {
    const p = String(sub.path ?? "").slice(0, 30);
    chips.push(`<span class="upl-chip green">${esc(p || "(chưa có file)")}</span>`);
    if (!sub.path) chips.push(`<span class="upl-chip red">⚠ rỗng</span>`);
  } else if (mode === "multi") {
    const n = Array.isArray(sub.paths) ? sub.paths.length : 0;
    chips.push(`<span class="upl-chip green">${n} file${n !== 1 ? "s" : ""}</span>`);
    if (n === 0) chips.push(`<span class="upl-chip red">⚠ rỗng</span>`);
  } else if (mode === "base64") {
    const fn = String(sub.filename ?? "").slice(0, 25);
    chips.push(`<span class="upl-chip green">${esc(fn || "(chưa có tên)")}</span>`);
    if (sub.mime) chips.push(`<span class="upl-chip gray">${esc(String(sub.mime).slice(0, 25))}</span>`);
    const bytes = estimateB64Bytes(sub.base64);
    if (bytes > 0) chips.push(`<span class="upl-chip purple">≈ ${fmtBytes(bytes)}</span>`);
    if (!sub.filename || !sub.base64) chips.push(`<span class="upl-chip red">⚠ thiếu</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="upl-section">
    <div class="upl-section-title">👁 Preview</div>
    <div class="upl-preview">
      <div class="upl-preview-label">Tóm tắt</div>
      <div class="upl-preview-summary">${chips.join("")}</div>
      <div class="upl-preview-label">JSON sẽ lưu</div>
      <div class="upl-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

// ============================================================
// BUILD PREVIEW JSON
// ============================================================
function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "upload", mode };

  if (mode === "file" && p.file && typeof p.file === "object") {
    obj.file = JSON.parse(JSON.stringify(p.file));
  } else if (mode === "multi" && p.multi && typeof p.multi === "object") {
    obj.multi = {
      selector: p.multi.selector || "",
      index: Number(p.multi.index) || 1,
      paths: Array.isArray(p.multi.paths) ? [...p.multi.paths] : []
    };
  } else if (mode === "base64" && p.base64 && typeof p.base64 === "object") {
    const b64 = p.base64.base64 != null ? String(p.base64.base64) : "";
    const truncated = b64.length > 200
      ? b64.slice(0, 200) + `… (${b64.length} ký tự)`
      : b64;
    obj.base64 = {
      selector: p.base64.selector || "",
      index: Number(p.base64.index) || 1,
      filename: p.base64.filename || "",
      mime: p.base64.mime || "application/octet-stream",
      base64: truncated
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
      input = `<input type="checkbox" data-upl-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-upl-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-upl-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="upl-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="upl-section">
    <div class="upl-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindUploadPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "file")        bindFileMode(root, b, ctx);
  else if (mode === "multi")  bindMultiMode(root, b, ctx);
  else if (mode === "base64") bindBase64Mode(root, b, ctx);

  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-upl-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.uplMode;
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
// BIND — SHARED TARGET FIELDS (selector + index)
// ============================================================
function bindTargetFields(root, sub, b, ctx) {
  // Selector
  const selInput = root.querySelector('[data-upl-field="selector"]');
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

  // Index
  const idxInput = root.querySelector('[data-upl-field="index"]');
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
// BIND — FILE MODE
// ============================================================
function bindFileMode(root, b, ctx) {
  const sub = getSub(b, "file");
  bindTargetFields(root, sub, b, ctx);

  // Path text input
  const pathInput = root.querySelector('[data-upl-field="path"]');
  if (pathInput) {
    const commit = () => {
      const v = pathInput.value;
      if (sub.path === v) return;
      sub.path = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    pathInput.addEventListener("blur", commit);
    pathInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); pathInput.blur(); }
    });
  }

  // Pick button
  const pickBtn = root.querySelector("[data-upl-pick]");
  if (pickBtn) {
    pickBtn.addEventListener("click", (e) => {
      e.preventDefault();
      pickFile(ctx, (name) => {
        sub.path = name;
        if (pathInput) pathInput.value = name;
        if (typeof ctx.renderTable === "function") ctx.renderTable();
        refreshPreview(root, b, ctx);
      });
    });
  }
}

// ============================================================
// BIND — MULTI MODE
// ============================================================
function bindMultiMode(root, b, ctx) {
  const sub = getSub(b, "multi");
  const paths = getMultiPaths(b);
  bindTargetFields(root, sub, b, ctx);

  // Add path
  const addBtn = root.querySelector("[data-upl-add-path]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      paths.push("");
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      setTimeout(() => {
        const inputs = root.querySelectorAll('[data-upl-path="input"]');
        const last = inputs[inputs.length - 1];
        if (last) last.focus();
      }, 30);
    });
  }

  // Edit path
  root.querySelectorAll('[data-upl-path="input"]').forEach(el => {
    const idx = parseInt(el.dataset.uplPathIdx, 10);
    if (!Number.isFinite(idx) || idx < 0) return;
    const commit = () => {
      if (idx >= paths.length) return;
      const v = el.value;
      if (paths[idx] === v) return;
      paths[idx] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
  });

  // Pick per row
  root.querySelectorAll("[data-upl-path-pick]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const idx = parseInt(btn.dataset.uplPathIdx, 10);
      if (!Number.isFinite(idx) || idx < 0) return;
      pickFile(ctx, (name) => {
        if (idx >= paths.length) return;
        paths[idx] = name;
        const input = root.querySelector(`[data-upl-path="input"][data-upl-path-idx="${idx}"]`);
        if (input) input.value = name;
        if (typeof ctx.renderTable === "function") ctx.renderTable();
        refreshPreview(root, b, ctx);
      });
    });
  });

  // Move up
  root.querySelectorAll("[data-upl-path-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.uplPathIdx, 10);
      if (idx <= 0 || idx >= paths.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [paths[idx - 1], paths[idx]] = [paths[idx], paths[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Move down
  root.querySelectorAll("[data-upl-path-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.uplPathIdx, 10);
      if (idx < 0 || idx >= paths.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [paths[idx], paths[idx + 1]] = [paths[idx + 1], paths[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Delete
  root.querySelectorAll("[data-upl-path-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.uplPathIdx, 10);
      if (idx < 0 || idx >= paths.length) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      paths.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — BASE64 MODE
// ============================================================
function bindBase64Mode(root, b, ctx) {
  const sub = getSub(b, "base64");
  bindTargetFields(root, sub, b, ctx);

  // Filename
  const filenameInput = root.querySelector('[data-upl-field="filename"]');
  if (filenameInput) {
    const commit = () => {
      const v = filenameInput.value;
      if (sub.filename === v) return;
      sub.filename = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    filenameInput.addEventListener("blur", commit);
    filenameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); filenameInput.blur(); }
    });
  }

  // Mime
  const mimeInput = root.querySelector('[data-upl-field="mime"]');
  if (mimeInput) {
    const commit = () => {
      const v = mimeInput.value || "application/octet-stream";
      if (sub.mime === v) return;
      sub.mime = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    mimeInput.addEventListener("blur", commit);
    mimeInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); mimeInput.blur(); }
    });
  }

  // Base64 textarea — debounce size preview, commit on blur
  const b64Input = root.querySelector('[data-upl-field="base64"]');
  if (b64Input) {
    let sizeTimer = null;
    const refreshSize = () => {
      const parent = b64Input.parentElement;
      if (!parent) return;
      const existing = parent.querySelector(".upl-b64-meta, .upl-hint");
      const bytes = estimateB64Bytes(b64Input.value);
      const b64Len = b64Input.value.length;
      const warnings = [];
      if (bytes >= 5 * 1024 * 1024) warnings.push("red");
      else if (bytes >= 1 * 1024 * 1024) warnings.push("warn");

      let html;
      if (b64Len > 0) {
        html = `<div class="upl-b64-meta">
          <span class="upl-b64-chip">b64: ${fmtBytes(b64Len)}</span>
          <span class="upl-b64-chip ${warnings[0] || ""}">≈ ${fmtBytes(bytes)}</span>
          ${warnings[0] === "red"
            ? `<span class="upl-b64-chip red">⚠ Payload rất lớn — có thể chậm UI</span>`
            : warnings[0] === "warn"
              ? `<span class="upl-b64-chip warn">⚠ Payload lớn</span>`
              : ""}
        </div>`;
      } else {
        html = `<div class="upl-hint">Chưa có base64 — paste payload hoặc dùng biến <code>{{ base64Data }}</code>.</div>`;
      }

      const tmp = document.createElement("div");
      tmp.innerHTML = html;
      const newEl = tmp.firstElementChild;
      if (existing && newEl) existing.replaceWith(newEl);
    };

    b64Input.addEventListener("input", () => {
      if (sizeTimer) clearTimeout(sizeTimer);
      sizeTimer = setTimeout(() => {
        refreshSize();
        sizeTimer = null;
      }, 200);
    });

    const commit = () => {
      const v = b64Input.value;
      if (sub.base64 === v) return;
      sub.base64 = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    b64Input.addEventListener("blur", commit);
  }
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-upl-adv]").forEach(el => {
    const key = el.dataset.uplAdv;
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
  const preview = root.querySelector(".upl-preview");
  if (!preview) return;
  const mode = getMode(b);
  const modeInfo = UPLOAD_MODES.find(m => m.value === mode) || UPLOAD_MODES[0];
  const sub = getSub(b, mode);

  const summaryEl = preview.querySelector(".upl-preview-summary");
  if (summaryEl) {
    const chips = [`<span class="upl-chip blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`];

    const sel = String(sub.selector || "").slice(0, 30);
    chips.push(`<span class="upl-chip gray">${esc(sel || "(chưa có)")}</span>`);
    if (sub.index > 1) chips.push(`<span class="upl-chip gray">idx=${sub.index}</span>`);

    if (mode === "file") {
      const p = String(sub.path ?? "").slice(0, 30);
      chips.push(`<span class="upl-chip green">${esc(p || "(chưa có file)")}</span>`);
      if (!sub.path) chips.push(`<span class="upl-chip red">⚠ rỗng</span>`);
    } else if (mode === "multi") {
      const n = Array.isArray(sub.paths) ? sub.paths.length : 0;
      chips.push(`<span class="upl-chip green">${n} file${n !== 1 ? "s" : ""}</span>`);
      if (n === 0) chips.push(`<span class="upl-chip red">⚠ rỗng</span>`);
    } else if (mode === "base64") {
      const fn = String(sub.filename ?? "").slice(0, 25);
      chips.push(`<span class="upl-chip green">${esc(fn || "(chưa có tên)")}</span>`);
      if (sub.mime) chips.push(`<span class="upl-chip gray">${esc(String(sub.mime).slice(0, 25))}</span>`);
      const bytes = estimateB64Bytes(sub.base64);
      if (bytes > 0) chips.push(`<span class="upl-chip purple">≈ ${fmtBytes(bytes)}</span>`);
      if (!sub.filename || !sub.base64) chips.push(`<span class="upl-chip red">⚠ thiếu</span>`);
    }

    summaryEl.innerHTML = chips.join("");
  }

  const codeEl = preview.querySelector(".upl-preview-code");
  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("upload", {
  render: (b, ctx) => renderUploadPanel(b, ctx),
  bind:   (b, ctx) => bindUploadPanel(b, ctx)
});