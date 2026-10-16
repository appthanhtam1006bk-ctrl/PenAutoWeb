// ============================================================
// PenAutoWeb — Panel: input (master)
// ⭐ v3.14.1: 3 mode — text / sequence / mixed
//             + NESTED structure: b.params.text / .sequence / .mixed
//             + Shared flags top-level: typeDelay/humanLike/pressEnter/blurAfter/trusted
//             + Fix bug: mỗi mode có config độc lập, không share selector
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  INPUT_MODES,
  INPUT_TEXT_DEFAULTS,
  INPUT_MIXED_DEFAULTS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn chế độ nhập liệu:\n\n• Text     — Gõ văn bản\n• Sequence — Tổ hợp phím\n• Mixed    — Text + macro {ENTER} xen kẽ\n\nMỗi mode có config riêng — đổi mode không ghi đè.",
  selector: "Selector của element cần nhập.\n\nHỗ trợ:\n  • CSS:   #username, input[name=pwd]\n  • XPath: //input[@type='text']\n  • text= : text=Đăng nhập\n  • aria= : aria=Username\n\nĐể trống = gõ vào element đang focus",
  index: "Vị trí khi selector khớp nhiều element.\n• 1 = đầu tiên\n• 2 = thứ hai\n• ...",
  value: "Giá trị cần nhập.\nHỗ trợ biểu thức {{ var }}.\n\nVD: {{ username }}, {{ password }}, Hello world",
  clear: "Xóa nội dung cũ trước khi nhập.\nChỉ áp dụng cho mode text.\n\nBật: gõ đè\nTắt: gõ nối tiếp vào giá trị cũ",
  sequenceTable: "Bảng tổ hợp phím — chạy lần lượt.\nMỗi dòng = 1 phím.\nCó delayBefore/delayAfter (ms) để điều chỉnh timing.",
  seqKey: "Phím cần nhấn.\nChọn từ dropdown (letters, digits, special, arrows, F1-F12, ...)",
  seqMods: "Phím bổ trợ:\n• Ctrl  · Shift  · Alt  · Meta",
  seqDelayBefore: "Chờ trước khi nhấn phím (ms).",
  seqDelayAfter: "Chờ sau khi nhấn phím (ms).",
  seqPreset: "Chèn nhanh tổ hợp phím phổ biến:\nCopy/Paste/Cut/Undo/Redo/Save/...",
  mixedText: "Gõ văn bản xen lẫn macro.\n\nMacro: {ENTER}, {TAB}, {CTRL+A}, {DEL}...\nVD: Xin chào {ENTER}Hello {CTRL+A}{DEL}",
  parseMacros: "Bật: {ENTER} → phím Enter.\nTắt: {ENTER} → gõ literal 6 ký tự.",
  typeDelay: "Delay mỗi ký tự (ms).\n0 = gõ tức thời (nhanh).\n>0 = gõ từng ký tự (chậm nhưng chính xác).",
  humanLike: "Delay ngẫu nhiên ±20%.\nTránh bị detect bot khi gõ.",
  pressEnter: "Nhấn Enter sau khi nhập xong.\nÁp dụng cho cả 3 mode.",
  blurAfter: "Blur element sau khi nhập.\nTrigger validation form.",
  trusted: "Dùng CDP — mô phỏng user gesture thật (isTrusted=true).\nCần Chrome 116+ · có banner vàng khi attach debugger."
};

// ============================================================
// CSS
// ============================================================
const INPUT_CSS = /* css */ `
.inp-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.inp-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}

.inp-mode-selector {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.inp-mode-opt {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 8px;
  border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel);
  cursor: pointer;
  transition: background .12s, border-color .12s, transform .12s;
  position: relative;
  user-select: none;
  text-align: center;
}
.inp-mode-opt:hover {
  background: var(--bg-elevated);
  border-color: var(--border-2);
}
.inp-mode-opt.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.inp-mode-opt input[type=radio] {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.inp-mode-icon {
  font-size: 20px;
  line-height: 1;
}
.inp-mode-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.inp-mode-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-1);
}
.inp-mode-opt.active .inp-mode-label { color: var(--accent-blue); }
.inp-mode-desc {
  font-size: 10.5px;
  color: var(--text-4);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.inp-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.inp-section:last-child { margin-bottom: 0; }
.inp-section-title {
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
.inp-section-title .inp-title-tail {
  margin-left: auto;
  font-size: 10px;
  color: var(--text-4);
  font-weight: 400;
  text-transform: none;
  letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.inp-hint-box {
  padding: 6px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11px;
  color: var(--text-3);
  font-style: italic;
  line-height: 1.5;
}
.inp-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}

.inp-field {
  display: flex; flex-direction: column; gap: 4px;
}
.inp-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.inp-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.inp-field .inp-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.inp-field input[type=text],
.inp-field input[type=number],
.inp-field select,
.inp-field textarea {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.inp-field textarea {
  font-family: ui-monospace, monospace;
  resize: vertical;
  min-height: 60px;
  line-height: 1.5;
}
.inp-field input:focus,
.inp-field select:focus,
.inp-field textarea:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.inp-field input::placeholder,
.inp-field textarea::placeholder {
  color: var(--text-4); font-style: italic;
}

.inp-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}

/* Preset library */
.inp-preset-lib {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.inp-preset-title {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--text-4);
  text-transform: uppercase;
  letter-spacing: .04em;
}
.inp-preset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 4px;
}
.inp-preset-btn {
  font: inherit;
  font-size: 11px;
  padding: 5px 6px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated);
  color: var(--text-2);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
  transition: background .12s, border-color .12s, color .12s;
  text-align: left;
  min-width: 0;
}
.inp-preset-btn:hover {
  background: var(--bg-hover);
  color: var(--text-1);
  border-color: var(--accent-blue);
}
.inp-preset-btn:active {
  background: var(--accent-blue-d);
  border-color: #1d4ed8;
  color: #fff;
}
.inp-preset-icon {
  font-size: 12px;
  flex-shrink: 0;
}
.inp-preset-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

/* Sequence table */
.inp-seq-table {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-1);
  border-radius: 6px;
  overflow: hidden;
  background: var(--bg-panel);
}
.inp-seq-head {
  display: grid;
  grid-template-columns: 28px minmax(90px, 1fr) minmax(160px, 1.4fr) 68px 68px 88px;
  gap: 6px;
  padding: 6px 8px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-1);
  font-size: 10.5px;
  font-weight: 700;
  color: var(--text-3);
  text-transform: uppercase;
  letter-spacing: .04em;
  align-items: center;
}
.inp-seq-body {
  display: flex;
  flex-direction: column;
}
.inp-seq-row {
  display: grid;
  grid-template-columns: 28px minmax(90px, 1fr) minmax(160px, 1.4fr) 68px 68px 88px;
  gap: 6px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--border-1);
  align-items: center;
  transition: background .08s;
}
.inp-seq-row:last-child { border-bottom: none; }
.inp-seq-row:hover { background: var(--bg-elevated); }

.inp-seq-col-no {
  text-align: center;
  color: var(--text-4);
  font-family: ui-monospace, monospace;
  font-size: 11px;
  font-weight: 600;
}
.inp-seq-col-key {
  min-width: 0;
}
.inp-seq-col-key select {
  font: inherit;
  font-size: 11.5px;
  padding: 4px 6px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  width: 100%;
}
.inp-seq-col-key select:focus {
  outline: none;
  border-color: var(--accent-blue-d);
}
.inp-seq-col-mods {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  align-items: center;
}
.inp-mod-check {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 10.5px;
  color: var(--text-3);
  cursor: pointer;
  user-select: none;
  padding: 2px 4px;
  border-radius: 3px;
  transition: background .12s, color .12s;
}
.inp-mod-check:hover {
  background: var(--bg-elevated);
  color: var(--text-1);
}
.inp-mod-check input[type=checkbox] {
  accent-color: var(--accent-blue-d);
  cursor: pointer;
  width: 12px;
  height: 12px;
  margin: 0;
}
.inp-mod-check:has(input:checked) {
  color: var(--accent-blue);
  font-weight: 600;
}
.inp-seq-col-num {
  min-width: 0;
}
.inp-seq-col-num input[type=number] {
  font: inherit;
  font-size: 11.5px;
  padding: 4px 6px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  width: 100%;
  text-align: center;
}
.inp-seq-col-num input[type=number]:focus {
  outline: none;
  border-color: var(--accent-blue-d);
}
.inp-seq-col-actions {
  display: flex;
  gap: 2px;
  justify-content: flex-end;
}
.inp-icon-btn {
  font: inherit;
  font-size: 11px;
  width: 22px;
  height: 22px;
  padding: 0;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated);
  color: var(--text-2);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background .12s, color .12s, border-color .12s;
  line-height: 1;
}
.inp-icon-btn:hover:not(:disabled) {
  background: var(--bg-hover);
  color: var(--text-1);
}
.inp-icon-btn:disabled {
  opacity: .3;
  cursor: not-allowed;
}
.inp-icon-btn.danger {
  color: var(--accent-red);
}
.inp-icon-btn.danger:hover:not(:disabled) {
  background: #7f1d1d;
  color: #fff;
  border-color: #991b1b;
}

.inp-seq-empty {
  padding: 18px 12px;
  text-align: center;
  color: var(--text-4);
  font-size: 12px;
  background: var(--bg-app);
  border: 1px dashed var(--border-2);
  border-radius: 6px;
  line-height: 1.6;
}

/* Preview (chung cho sequence + mixed) */
.inp-preview {
  padding: 8px 10px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-size: 11.5px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.inp-preview.inp-preview-empty {
  color: var(--text-4);
  font-style: italic;
  text-align: center;
  padding: 14px 10px;
}
.inp-preview-title {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .05em;
  color: var(--text-4);
}
.inp-preview-body {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  font-family: ui-monospace, monospace;
  color: var(--text-2);
  line-height: 1.5;
}
.inp-preview-step {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  background: #1e3a5f;
  color: #bfdbfe;
  font-weight: 600;
  font-size: 11px;
}
.inp-preview-sep {
  color: var(--text-4);
  font-size: 12px;
  font-weight: 700;
}

.inp-preview-chips {
  gap: 3px;
}
.inp-preview-text {
  display: inline-block;
  padding: 2px 6px;
  border-radius: 3px;
  background: var(--bg-elevated);
  color: var(--text-2);
  font-size: 11.5px;
  white-space: pre-wrap;
  word-break: break-word;
}
.inp-preview-key {
  display: inline-block;
  padding: 2px 7px;
  border-radius: 3px;
  background: #312e81;
  color: #c7d2fe;
  font-weight: 700;
  font-size: 10.5px;
  font-family: ui-monospace, monospace;
  border: 1px solid #4338ca;
}

/* Macro hints (mixed mode) */
.inp-macro-hints {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 5px;
}
.inp-macro-hints-title {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .05em;
  color: var(--text-4);
}
.inp-macro-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.inp-macro-group-label {
  font-size: 10px;
  font-weight: 600;
  color: var(--text-4);
  text-transform: uppercase;
  letter-spacing: .04em;
}
.inp-macro-group-items {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}
.inp-macro-chip {
  display: inline-block;
  padding: 2px 6px;
  border-radius: 3px;
  background: var(--bg-elevated);
  color: var(--text-2);
  font-family: ui-monospace, monospace;
  font-size: 10.5px;
  cursor: pointer;
  border: 1px solid var(--border-2);
  transition: background .12s, color .12s, border-color .12s, transform .12s;
  user-select: none;
}
.inp-macro-chip:hover {
  background: var(--accent-purple-d);
  color: #fff;
  border-color: #6d28d9;
}
.inp-macro-chip:active {
  transform: scale(.96);
}

.inp-check-row {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 0; cursor: pointer;
  user-select: none; font-size: 12px; color: var(--text-2);
}
.inp-check-row input[type=checkbox] {
  width: 15px; height: 15px;
  accent-color: var(--accent-blue-d);
  cursor: pointer; flex-shrink: 0;
}
.inp-check-row .inp-check-hint {
  font-size: 10.5px; color: var(--text-4);
  font-style: italic; margin-left: 4px;
}

@media (max-width: 1200px) {
  .inp-seq-head,
  .inp-seq-row {
    grid-template-columns: 24px minmax(80px, 1fr) minmax(140px, 1.3fr) 60px 60px 76px;
    gap: 4px;
    padding: 5px 6px;
  }
  .inp-preset-grid {
    grid-template-columns: repeat(auto-fill, minmax(78px, 1fr));
  }
}
@media (max-width: 1000px) {
  .inp-mode-selector {
    grid-template-columns: 1fr;
  }
  .inp-mode-opt {
    flex-direction: row;
    align-items: center;
    gap: 8px;
    text-align: left;
    padding: 8px 10px;
  }
  .inp-seq-head,
  .inp-seq-row {
    grid-template-columns: 24px minmax(70px, 1fr) minmax(120px, 1.2fr) 52px 52px 68px;
    gap: 3px;
    font-size: 10px;
  }
  .inp-mod-check span {
    display: none;
  }
  .inp-mod-check {
    padding: 2px;
  }
  .inp-grid-2 { grid-template-columns: 1fr; }
}
`;

injectCss("paw-panel-input", INPUT_CSS);

// ============================================================
// HELPERS
// ============================================================
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const tip = (text) => `<span class="pf-tip" data-tip="${esc(text)}">?</span>`;

// ============================================================
// CONSTANTS
// ============================================================
const MODIFIERS = [
  { key: "ctrl",  label: "Ctrl" },
  { key: "shift", label: "Shift" },
  { key: "alt",   label: "Alt" },
  { key: "meta",  label: "Meta" }
];

const KEY_OPTIONS = [
  { group: "Letters",  options: "abcdefghijklmnopqrstuvwxyz".split("") },
  { group: "Digits",   options: "0123456789".split("") },
  { group: "Special",  options: ["Enter", "Tab", "Escape", "Space", "Backspace", "Delete"] },
  { group: "Arrows",   options: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] },
  { group: "Nav",      options: ["Home", "End", "PageUp", "PageDown"] },
  { group: "Function", options: ["F1","F2","F3","F4","F5","F6","F7","F8","F9","F10","F11","F12"] },
  { group: "Symbols",  options: [",", ".", "/", ";", "'", "[", "]", "\\", "-", "="] },
  { group: "Misc",     options: ["Insert", "PrintScreen", "Pause"] }
];

const PRESET_LIBRARY = [
  { label: "Copy",       icon: "📋", sequence: [{ key: "c", modifiers: ["ctrl"] }] },
  { label: "Paste",      icon: "📥", sequence: [{ key: "v", modifiers: ["ctrl"] }] },
  { label: "Cut",        icon: "✂",  sequence: [{ key: "x", modifiers: ["ctrl"] }] },
  { label: "Select all", icon: "🔲", sequence: [{ key: "a", modifiers: ["ctrl"] }] },
  { label: "Undo",       icon: "↶",  sequence: [{ key: "z", modifiers: ["ctrl"] }] },
  { label: "Redo",       icon: "↷",  sequence: [{ key: "z", modifiers: ["ctrl", "shift"] }] },
  { label: "Save",       icon: "💾", sequence: [{ key: "s", modifiers: ["ctrl"] }] },
  { label: "Switch",     icon: "🔄", sequence: [{ key: "Tab", modifiers: ["alt"] }] },
  { label: "Send",       icon: "⏎",  sequence: [{ key: "Enter", modifiers: ["ctrl"] }] },
  { label: "Refresh",    icon: "🔃", sequence: [{ key: "F5", modifiers: [] }] }
];

const MACRO_HINTS = [
  { label: "Nav",   items: ["{ENTER}", "{TAB}", "{ESC}", "{SPACE}", "{BACKSPACE}", "{DEL}"] },
  { label: "Arrow", items: ["{UP}", "{DOWN}", "{LEFT}", "{RIGHT}"] },
  { label: "Edit",  items: ["{HOME}", "{END}", "{PGUP}", "{PGDN}"] },
  { label: "Fn",    items: ["{F1}", "{F2}", "{F3}", "{F4}", "{F5}", "{F6}", "{F7}", "{F8}", "{F9}", "{F10}", "{F11}", "{F12}"] },
  { label: "Combo", items: ["{CTRL+A}", "{CTRL+C}", "{CTRL+V}", "{CTRL+X}", "{CTRL+Z}", "{CTRL+S}"] }
];

// ============================================================
// PARAMS ACCESSORS — nested per mode
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return INPUT_MODES.some(x => x.value === m) ? m : "text";
}

/**
 * Đảm bảo sub-object cho mode tồn tại (tự tạo default nếu thiếu).
 */
function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "text") {
      b.params.text = JSON.parse(JSON.stringify(INPUT_TEXT_DEFAULTS));
    } else if (mode === "sequence") {
      b.params.sequence = { selector: "", index: 1, sequence: [] };
    } else if (mode === "mixed") {
      b.params.mixed = JSON.parse(JSON.stringify(INPUT_MIXED_DEFAULTS));
    }
  }
  return b.params[mode];
}

function getSub(b, mode) {
  return ensureSubObject(b, mode);
}

function getIndex(sub) {
  const n = Number(sub?.index);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

// ---- Shared flags (top-level) ----
function getTypeDelay(b) {
  return Number(b.params?.typeDelay) || 0;
}
function getHumanLike(b) {
  return b.params?.humanLike === true;
}
function getPressEnter(b) {
  return b.params?.pressEnter === true;
}
function getBlurAfter(b) {
  return b.params?.blurAfter === true;
}
function getTrusted(b) {
  return b.params?.trusted === true;
}

// ---- Sequence sub-object ----
function getSeqObj(b) {
  const s = getSub(b, "sequence");
  if (!Array.isArray(s.sequence)) s.sequence = [];
  return s;
}

// ============================================================
// KEY LABEL
// ============================================================
function keyLabel(key) {
  if (!key) return "?";
  const map = {
    " ": "Space",
    "Space": "Space",
    "Enter": "Enter",
    "Tab": "Tab",
    "Escape": "Esc",
    "Backspace": "Backspace",
    "Delete": "Del",
    "ArrowUp": "↑",
    "ArrowDown": "↓",
    "ArrowLeft": "←",
    "ArrowRight": "→"
  };
  return map[key] || key;
}

function modLabel(mods) {
  if (!Array.isArray(mods) || !mods.length) return "";
  const order = ["ctrl", "shift", "alt", "meta"];
  const names = { ctrl: "Ctrl", shift: "Shift", alt: "Alt", meta: "Meta" };
  return order
    .filter(m => mods.includes(m))
    .map(m => names[m])
    .join("+");
}

// ============================================================
// MACRO PARSER (chỉ để preview)
// ============================================================
function parseMacroPreview(text) {
  const out = [];
  const src = String(text ?? "");
  const re = /\{([^{}]+)\}/g;
  let lastIdx = 0;
  let m;

  while ((m = re.exec(src)) !== null) {
    if (m.index > lastIdx) {
      out.push({ type: "text", value: src.slice(lastIdx, m.index) });
    }
    const body = m[1].trim();
    if (/^[A-Za-z0-9_+]+$/.test(body) && body.length <= 30) {
      const parts = body.split("+").map(p => p.trim()).filter(Boolean);
      const mods = [];
      let key = null;
      const MOD_ALIAS = {
        CTRL: "ctrl", CONTROL: "ctrl", SHIFT: "shift",
        ALT: "alt", META: "meta", CMD: "meta", COMMAND: "meta"
      };
      let ok = true;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const upper = p.toUpperCase();
        const isLast = i === parts.length - 1;
        if (MOD_ALIAS[upper]) {
          if (isLast) { ok = false; break; }
          mods.push(MOD_ALIAS[upper]);
        } else {
          if (!isLast) { ok = false; break; }
          key = p;
        }
      }
      if (ok && key) {
        out.push({ type: "key", key, modifiers: mods, raw: m[0] });
        lastIdx = re.lastIndex;
        continue;
      }
    }
    out.push({ type: "text", value: m[0] });
    lastIdx = re.lastIndex;
  }

  if (lastIdx < src.length) {
    out.push({ type: "text", value: src.slice(lastIdx) });
  }
  return out;
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderInputPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "text"     ? renderTextMode(b)     : ""}
    ${mode === "sequence" ? renderSequenceMode(b) : ""}
    ${mode === "mixed"    ? renderMixedMode(b)    : ""}
    ${renderSharedOptionsSection(b)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const items = INPUT_MODES.map(opt => `
    <label class="inp-mode-opt${currentMode === opt.value ? " active" : ""}">
      <input type="radio" name="inp-mode" value="${esc(opt.value)}" ${currentMode === opt.value ? "checked" : ""}>
      <span class="inp-mode-icon">${opt.icon}</span>
      <span class="inp-mode-text">
        <span class="inp-mode-label">${esc(opt.label)}</span>
        <span class="inp-mode-desc">${esc(opt.desc)}</span>
      </span>
    </label>
  `).join("");

  return `<div class="inp-mode-selector">${items}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const modeInfo = INPUT_MODES.find(m => m.value === mode) || INPUT_MODES[0];
  return `<div class="inp-actions-bar">
    ${tip(TIP.mode)}
    <span class="inp-mode-tag">${modeInfo.icon} ${esc(modeInfo.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — TARGET SECTION (dùng chung cho 3 mode)
// ============================================================
function renderTargetSection(sub) {
  const selector = sub.selector || "";
  const index = getIndex(sub);

  return `
    <div class="inp-field">
      <div class="pf-label-row">
        <label>Selector</label>
        ${tip(TIP.selector)}
      </div>
      <input type="text" data-inp-field="selector" value="${esc(selector)}" placeholder="#username hoặc để trống" spellcheck="false">
      <div class="inp-hint">Để trống = gõ vào element đang có focus</div>
    </div>

    <div class="inp-field">
      <div class="pf-label-row">
        <label>Index</label>
        ${tip(TIP.index)}
      </div>
      <input type="number" data-inp-field="index" value="${index}" min="1" placeholder="1">
    </div>
  `;
}

// ============================================================
// RENDER — MODE TEXT
// ============================================================
function renderTextMode(b) {
  const sub = getSub(b, "text");
  const value = sub.value ?? "";
  const clear = sub.clear !== false;

  return `
    <div class="inp-hint-box info">
      ⓘ Config riêng cho mode <b>Text</b> — không ảnh hưởng mode khác.
    </div>

    <div class="inp-section">
      <div class="inp-section-title">🎯 Target</div>
      ${renderTargetSection(sub)}
    </div>

    <div class="inp-section">
      <div class="inp-section-title">📝 Văn bản</div>

      <div class="inp-field">
        <div class="pf-label-row">
          <label>Giá trị <span style="color:var(--accent-red)">*</span></label>
          ${tip(TIP.value)}
        </div>
        <input type="text" data-inp-field="value" value="${esc(value)}" placeholder="{{ username }} hoặc Hello world" spellcheck="false">
      </div>

      <label class="inp-check-row">
        <input type="checkbox" data-inp-field="clear" ${clear ? "checked" : ""}>
        <span>Xóa nội dung cũ trước khi nhập</span>
        ${tip(TIP.clear)}
      </label>
    </div>
  `;
}

// ============================================================
// RENDER — MODE SEQUENCE
// ============================================================
function renderSequenceMode(b) {
  const sub = getSub(b, "sequence");
  const sequence = Array.isArray(sub.sequence) ? sub.sequence : [];

  return `
    <div class="inp-hint-box info">
      ⓘ Config riêng cho mode <b>Sequence</b> — không ảnh hưởng mode khác.
    </div>

    <div class="inp-section">
      <div class="inp-section-title">🎯 Target</div>
      ${renderTargetSection(sub)}
    </div>

    <div class="inp-section">
      <div class="inp-section-title">⌨️ Tổ hợp phím</div>
      ${renderPresetLibrary()}
      ${renderSequenceTable(sequence)}
      ${renderSequencePreview(sequence)}
    </div>
  `;
}

function renderPresetLibrary() {
  const btns = PRESET_LIBRARY.map((p, i) => `
    <button type="button" class="inp-preset-btn" data-preset-idx="${i}" title="${esc(p.label)}">
      <span class="inp-preset-icon">${p.icon}</span>
      <span class="inp-preset-label">${esc(p.label)}</span>
    </button>
  `).join("");

  return `<div class="inp-preset-lib">
    <div class="inp-preset-title">Preset nhanh ${tip(TIP.seqPreset)}</div>
    <div class="inp-preset-grid">${btns}</div>
  </div>`;
}

function renderSequenceTable(sequence) {
  if (!sequence.length) {
    return `<div class="inp-seq-empty">
      Chưa có phím nào. Bấm preset ở trên hoặc <b>+ Thêm phím</b> để bắt đầu.
    </div>
    <button type="button" class="add-binding-btn" data-hk-add-key>+ Thêm phím</button>`;
  }

  const rows = sequence.map((item, i) => renderSequenceRow(item, i)).join("");

  return `<div class="inp-seq-table">
    <div class="inp-seq-head">
      <span class="inp-seq-col-no">#</span>
      <span class="inp-seq-col-key">Phím</span>
      <span class="inp-seq-col-mods">Modifiers</span>
      <span class="inp-seq-col-num">Chờ trước</span>
      <span class="inp-seq-col-num">Chờ sau</span>
      <span class="inp-seq-col-actions"></span>
    </div>
    <div class="inp-seq-body">${rows}</div>
    <button type="button" class="add-binding-btn" data-hk-add-key>+ Thêm phím</button>
  </div>`;
}

function renderSequenceRow(item, idx) {
  const key = item?.key || "";
  const mods = Array.isArray(item?.modifiers) ? item.modifiers : [];
  const pre = Number(item?.delayBefore) || 0;
  const post = Number(item?.delayAfter) || 0;
  const rowId = idx;

  const allKeys = KEY_OPTIONS.flatMap(g => g.options);
  const isCustom = key && !allKeys.includes(key);

  const groupsHtml = KEY_OPTIONS.map(g => {
    const opts = g.options.map(k => {
      const selected = k === key ? "selected" : "";
      return `<option value="${esc(k)}" ${selected}>${esc(k)}</option>`;
    }).join("");
    return `<optgroup label="${esc(g.group)}">${opts}</optgroup>`;
  }).join("");

  const customOpt = isCustom
    ? `<option value="${esc(key)}" selected>${esc(key)} (custom)</option>`
    : "";

  const modChecks = MODIFIERS.map(m => `
    <label class="inp-mod-check" title="${m.label}">
      <input type="checkbox" data-hk-mod="${m.key}" data-hk-row="${rowId}" ${mods.includes(m.key) ? "checked" : ""}>
      <span>${m.label}</span>
    </label>
  `).join("");

  return `<div class="inp-seq-row" data-hk-row="${rowId}">
    <span class="inp-seq-col-no">${idx + 1}</span>

    <span class="inp-seq-col-key">
      <select data-hk-key data-hk-row="${rowId}">
        ${customOpt}
        ${groupsHtml}
      </select>
    </span>

    <span class="inp-seq-col-mods">${modChecks}</span>

    <span class="inp-seq-col-num">
      <input type="number" data-hk-pre data-hk-row="${rowId}" value="${pre}" min="0" step="10">
    </span>

    <span class="inp-seq-col-num">
      <input type="number" data-hk-post data-hk-row="${rowId}" value="${post}" min="0" step="10">
    </span>

    <span class="inp-seq-col-actions">
      <button type="button" class="inp-icon-btn" data-hk-move-up="${rowId}" title="Lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="inp-icon-btn" data-hk-move-down="${rowId}" title="Xuống">▼</button>
      <button type="button" class="inp-icon-btn danger" data-hk-del-row="${rowId}" title="Xóa">✕</button>
    </span>
  </div>`;
}

function renderSequencePreview(sequence) {
  if (!sequence.length) {
    return `<div class="inp-preview inp-preview-empty">Chưa có phím nào để xem trước</div>`;
  }

  const parts = sequence.map(item => {
    const mods = modLabel(item.modifiers);
    const key = keyLabel(item.key);
    const combo = mods ? `${mods} → ${key}` : key;
    const pre = Number(item.delayBefore) || 0;
    const post = Number(item.delayAfter) || 0;
    const delays = [];
    if (pre > 0) delays.push(`chờ ${pre}ms`);
    if (post > 0) delays.push(`${post}ms`);
    const delayStr = delays.length ? ` (${delays.join("/")})` : "";
    return `<span class="inp-preview-step">${esc(combo)}${esc(delayStr)}</span>`;
  }).join(`<span class="inp-preview-sep">·</span>`);

  return `<div class="inp-preview">
    <div class="inp-preview-title">Xem trước</div>
    <div class="inp-preview-body">${parts}</div>
  </div>`;
}

// ============================================================
// RENDER — MODE MIXED
// ============================================================
function renderMixedMode(b) {
  const sub = getSub(b, "mixed");
  const text = sub.text || "";
  const parseMacros = sub.parseMacros !== false;

  return `
    <div class="inp-hint-box info">
      ⓘ Config riêng cho mode <b>Mixed</b> — không ảnh hưởng mode khác.
    </div>

    <div class="inp-section">
      <div class="inp-section-title">🎯 Target</div>
      ${renderTargetSection(sub)}
    </div>

    <div class="inp-section">
      <div class="inp-section-title">🎯 Text + Macro</div>

      <div class="inp-field">
        <div class="pf-label-row">
          <label>Nội dung</label>
          ${tip(TIP.mixedText)}
        </div>
        <textarea data-inp-field="text" rows="5" placeholder="Xin chào {ENTER}Hello World {TAB}" spellcheck="false">${esc(text)}</textarea>
      </div>

      <label class="inp-check-row">
        <input type="checkbox" data-inp-field="parseMacros" ${parseMacros ? "checked" : ""}>
        <span>Parse macros {ENTER}, {CTRL+A}...</span>
        ${tip(TIP.parseMacros)}
      </label>

      ${renderMacroHints()}
      ${renderMacroPreview(text)}
    </div>
  `;
}

function renderMacroHints() {
  const groups = MACRO_HINTS.map(g => `
    <div class="inp-macro-group">
      <div class="inp-macro-group-label">${esc(g.label)}</div>
      <div class="inp-macro-group-items">
        ${g.items.map(it => `<span class="inp-macro-chip">${esc(it)}</span>`).join("")}
      </div>
    </div>
  `).join("");

  return `<div class="inp-macro-hints">
    <div class="inp-macro-hints-title">Macro có sẵn (click để chèn)</div>
    ${groups}
  </div>`;
}

function renderMacroPreview(text) {
  if (!text) {
    return `<div class="inp-preview inp-preview-empty">Chưa có nội dung để xem trước</div>`;
  }

  const segments = parseMacroPreview(text);
  const chips = segments.map(seg => {
    if (seg.type === "text") {
      if (!seg.value) return "";
      return `<span class="inp-preview-text">${esc(seg.value)}</span>`;
    }
    const mods = modLabel(seg.modifiers);
    const key = keyLabel(seg.key);
    const label = mods ? `${mods}+${key}` : key;
    return `<span class="inp-preview-key">${esc(label)}</span>`;
  }).filter(Boolean).join("");

  return `<div class="inp-preview">
    <div class="inp-preview-title">Xem trước</div>
    <div class="inp-preview-body inp-preview-chips">${chips}</div>
  </div>`;
}

// ============================================================
// RENDER — SHARED OPTIONS (typeDelay / humanLike / pressEnter / blurAfter)
// ============================================================
function renderSharedOptionsSection(b) {
  const typeDelay = getTypeDelay(b);
  const humanLike = getHumanLike(b);
  const pressEnter = getPressEnter(b);
  const blurAfter = getBlurAfter(b);

  return `
    <div class="inp-section">
      <div class="inp-section-title">
        ⚙️ Tùy chọn chung
        <span class="inp-title-tail">áp dụng cho cả 3 mode</span>
      </div>

      <div class="inp-field">
        <div class="pf-label-row">
          <label>Delay mỗi ký tự (ms)</label>
          ${tip(TIP.typeDelay)}
        </div>
        <input type="number" data-inp-shared="typeDelay" value="${typeDelay}" min="0" step="10" placeholder="0">
      </div>

      <label class="inp-check-row">
        <input type="checkbox" data-inp-shared="humanLike" ${humanLike ? "checked" : ""}>
        <span>Human-like (delay ngẫu nhiên ±20%)</span>
        ${tip(TIP.humanLike)}
      </label>

      <label class="inp-check-row">
        <input type="checkbox" data-inp-shared="pressEnter" ${pressEnter ? "checked" : ""}>
        <span>Nhấn Enter sau khi nhập</span>
        ${tip(TIP.pressEnter)}
      </label>

      <label class="inp-check-row">
        <input type="checkbox" data-inp-shared="blurAfter" ${blurAfter ? "checked" : ""}>
        <span>Blur element sau khi nhập</span>
        ${tip(TIP.blurAfter)}
      </label>
    </div>
  `;
}

// ============================================================
// RENDER — ADVANCED (trusted + 7 advanced fields)
// ============================================================
function renderAdvancedSection(b) {
  const trusted = getTrusted(b);

  const trustedHtml = `
    <label class="inp-check-row">
      <input type="checkbox" data-inp-shared="trusted" ${trusted ? "checked" : ""}>
      <span>Trusted (dùng CDP — isTrusted=true)</span>
      ${tip(TIP.trusted)}
    </label>
  `;

  const advancedFieldsHtml = ADVANCED_FIELDS.map(f => {
    const val = getNested(b.params, f.key);
    const req = f.required ? `<span style="color:var(--accent-red)">*</span>` : "";
    const tipText = f.hint ? esc(f.hint) : "";
    const tipEl = tipText ? `<span class="pf-tip" data-tip="${tipText}">?</span>` : "";

    let input;
    if (f.type === "checkbox") {
      input = `<input type="checkbox" data-inp-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-inp-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-inp-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }

    return `<div class="inp-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `
    <div class="inp-section">
      <div class="inp-section-title">🔒 Bảo mật</div>
      ${trustedHtml}
    </div>

    <div class="inp-section">
      <div class="inp-section-title">⚙️ Nâng cao</div>
      ${advancedFieldsHtml}
    </div>
  `;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindInputPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "text") {
    bindTextMode(root, b, ctx);
  } else if (mode === "sequence") {
    bindSequenceMode(root, b, ctx);
  } else if (mode === "mixed") {
    bindMixedMode(root, b, ctx);
  }

  bindSharedOptions(root, b, ctx);
  bindAdvancedSection(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll('input[name="inp-mode"]').forEach(radio => {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      const newMode = radio.value;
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

// ============================================================
// BIND — TARGET FIELDS (selector + index) + mode-specific fields
// ============================================================
function bindModeFields(root, b, ctx, mode, fieldNames) {
  const sub = getSub(b, mode);
  root.querySelectorAll("[data-inp-field]").forEach(el => {
    const field = el.dataset.inpField;
    if (!fieldNames.includes(field)) return;

    const commit = () => {
      let v;
      if (el.type === "checkbox") v = el.checked;
      else if (el.type === "number") {
        v = el.value === "" ? 1 : Number(el.value);
        if (!Number.isFinite(v)) v = 1;
        if (field === "index" && v < 1) v = 1;
      } else {
        v = el.value;
      }
      if (sub[field] === v) return;
      sub[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };

    if (el.tagName === "TEXTAREA") {
      el.addEventListener("input", () => { sub[field] = el.value; });
      el.addEventListener("blur", () => {
        sub[field] = el.value;
        if (typeof ctx.renderTable === "function") ctx.renderTable();
        if (mode === "mixed" && field === "text") {
          refreshMacroPreview(root, b, ctx);
        }
      });
    } else if (el.type === "checkbox" || el.tagName === "SELECT") {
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
// BIND — MODE TEXT
// ============================================================
function bindTextMode(root, b, ctx) {
  bindModeFields(root, b, ctx, "text", ["selector", "index", "value", "clear"]);
}

// ============================================================
// BIND — MODE MIXED
// ============================================================
function bindMixedMode(root, b, ctx) {
  bindModeFields(root, b, ctx, "mixed", ["selector", "index", "text", "parseMacros"]);
  bindMacroChips(root, b, ctx);
}

// ============================================================
// BIND — MODE SEQUENCE
// ============================================================
function bindSequenceMode(root, b, ctx) {
  const sub = getSub(b, "sequence");

  // Bind selector + index (target)
  bindModeFields(root, b, ctx, "sequence", ["selector", "index"]);

  // Preset buttons
  root.querySelectorAll("[data-preset-idx]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const idx = parseInt(btn.dataset.presetIdx, 10);
      const preset = PRESET_LIBRARY[idx];
      if (!preset) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const seq = Array.isArray(sub.sequence) ? sub.sequence : [];
      const newSeq = seq.concat(
        preset.sequence.map(s => ({
          key: s.key,
          modifiers: [...(s.modifiers || [])],
          delayBefore: 0,
          delayAfter: 0
        }))
      );
      sub.sequence = newSeq;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Add key button
  root.querySelectorAll("[data-hk-add-key]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const seq = Array.isArray(sub.sequence) ? sub.sequence : [];
      sub.sequence = seq.concat([{
        key: "a",
        modifiers: [],
        delayBefore: 0,
        delayAfter: 50
      }]);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Key select change
  root.querySelectorAll("select[data-hk-key]").forEach(sel => {
    sel.addEventListener("change", () => {
      const rowIdx = parseInt(sel.dataset.hkRow, 10);
      const seq = Array.isArray(sub.sequence) ? sub.sequence : [];
      if (!seq[rowIdx]) return;
      seq[rowIdx].key = sel.value;
      refreshSequencePreview(root, b, ctx);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Modifier checkboxes
  root.querySelectorAll("input[data-hk-mod]").forEach(cb => {
    cb.addEventListener("change", () => {
      const rowIdx = parseInt(cb.dataset.hkRow, 10);
      const modKey = cb.dataset.hkMod;
      const seq = Array.isArray(sub.sequence) ? sub.sequence : [];
      if (!seq[rowIdx]) return;
      if (!Array.isArray(seq[rowIdx].modifiers)) seq[rowIdx].modifiers = [];
      const mods = seq[rowIdx].modifiers;
      const exists = mods.includes(modKey);
      if (cb.checked && !exists) mods.push(modKey);
      else if (!cb.checked && exists) {
        seq[rowIdx].modifiers = mods.filter(m => m !== modKey);
      }
      refreshSequencePreview(root, b, ctx);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Delay before
  root.querySelectorAll("input[data-hk-pre]").forEach(inp => {
    const commit = () => {
      const rowIdx = parseInt(inp.dataset.hkPre, 10);
      const seq = Array.isArray(sub.sequence) ? sub.sequence : [];
      if (!seq[rowIdx]) return;
      seq[rowIdx].delayBefore = Math.max(0, Number(inp.value) || 0);
      refreshSequencePreview(root, b, ctx);
    };
    inp.addEventListener("blur", commit);
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); inp.blur(); }
    });
  });

  // Delay after
  root.querySelectorAll("input[data-hk-post]").forEach(inp => {
    const commit = () => {
      const rowIdx = parseInt(inp.dataset.hkPost, 10);
      const seq = Array.isArray(sub.sequence) ? sub.sequence : [];
      if (!seq[rowIdx]) return;
      seq[rowIdx].delayAfter = Math.max(0, Number(inp.value) || 0);
      refreshSequencePreview(root, b, ctx);
    };
    inp.addEventListener("blur", commit);
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); inp.blur(); }
    });
  });

  // Move up
  root.querySelectorAll("[data-hk-move-up]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const rowIdx = parseInt(btn.dataset.hkMoveUp, 10);
      if (rowIdx <= 0) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const seq = Array.isArray(sub.sequence) ? sub.sequence : [];
      [seq[rowIdx - 1], seq[rowIdx]] = [seq[rowIdx], seq[rowIdx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Move down
  root.querySelectorAll("[data-hk-move-down]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const rowIdx = parseInt(btn.dataset.hkMoveDown, 10);
      const seq = Array.isArray(sub.sequence) ? sub.sequence : [];
      if (rowIdx >= seq.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [seq[rowIdx], seq[rowIdx + 1]] = [seq[rowIdx + 1], seq[rowIdx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Delete row
  root.querySelectorAll("[data-hk-del-row]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const rowIdx = parseInt(btn.dataset.hkDelRow, 10);
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const seq = Array.isArray(sub.sequence) ? sub.sequence : [];
      seq.splice(rowIdx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

function refreshSequencePreview(root, b, ctx) {
  const previewEl = root.querySelector(".inp-preview");
  if (!previewEl) return;
  const sub = getSub(b, "sequence");
  const seq = Array.isArray(sub.sequence) ? sub.sequence : [];
  const newHtml = renderSequencePreview(seq);
  const tmp = document.createElement("div");
  tmp.innerHTML = newHtml;
  const newPreview = tmp.firstElementChild;
  if (previewEl && newPreview) {
    previewEl.replaceWith(newPreview);
  }
}

// ============================================================
// BIND — MACRO CHIPS (mixed mode)
// ============================================================
function bindMacroChips(root, b, ctx) {
  const textarea = root.querySelector('textarea[data-inp-field="text"]');
  if (!textarea) return;

  const sub = getSub(b, "mixed");

  root.querySelectorAll(".inp-macro-chip").forEach(chip => {
    chip.addEventListener("click", () => {
      const macro = chip.textContent || "";
      const start = textarea.selectionStart ?? textarea.value.length;
      const end = textarea.selectionEnd ?? start;
      const before = textarea.value.slice(0, start);
      const after = textarea.value.slice(end);
      textarea.value = before + macro + after;
      const newPos = start + macro.length;
      textarea.focus();
      try { textarea.setSelectionRange(newPos, newPos); } catch {}
      sub.text = textarea.value;
      refreshMacroPreview(root, b, ctx);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

function refreshMacroPreview(root, b, ctx) {
  const previewEl = root.querySelector(".inp-preview");
  if (!previewEl) return;
  const sub = getSub(b, "mixed");
  const text = sub.text || "";
  const newHtml = renderMacroPreview(text);
  const tmp = document.createElement("div");
  tmp.innerHTML = newHtml;
  const newPreview = tmp.firstElementChild;
  if (previewEl && newPreview) {
    previewEl.replaceWith(newPreview);
  }
}

// ============================================================
// BIND — SHARED OPTIONS (typeDelay / humanLike / pressEnter / blurAfter / trusted)
// ============================================================
function bindSharedOptions(root, b, ctx) {
  root.querySelectorAll("[data-inp-shared]").forEach(el => {
    const field = el.dataset.inpShared;
    const commit = () => {
      let v;
      if (el.type === "checkbox") v = el.checked;
      else if (el.type === "number") {
        v = el.value === "" ? 0 : Number(el.value);
        if (!Number.isFinite(v) || v < 0) v = 0;
      } else {
        v = el.value;
      }
      if (b.params[field] === v) return;
      b.params[field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };

    if (el.type === "checkbox") el.addEventListener("change", commit);
    else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });
}

// ============================================================
// BIND — ADVANCED FIELDS
// ============================================================
function bindAdvancedSection(root, b, ctx) {
  root.querySelectorAll("[data-inp-adv]").forEach(el => {
    const key = el.dataset.inpAdv;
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
// REGISTER PANEL
// ============================================================
registerPanel("input", {
  render: (b, ctx) => renderInputPanel(b, ctx),
  bind:   (b, ctx) => bindInputPanel(b, ctx)
});