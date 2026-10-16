// ============================================================
// PenAutoWeb — Panel: if (master)
// ⭐ v3.12: Multi-branch elseif + 3 cond mode (expression/preset/visual)
// ⭐ v3.12.1: Thêm tooltip + placeholder đồng bộ với panel table
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  IF_COND_MODES,
  IF_PRESET_TYPES,
  IF_OPERATOR_TYPES
} from "../blockDefs.js";

import { evaluate } from "../../core/expression/evaluator.js";

// ============================================================
// TOOLTIP CONTENT
// ============================================================
const TIP = {
  mode_expression: "Gõ trực tiếp biểu thức {{ }}\n\nCú pháp hỗ trợ:\n  • So sánh: == != > < >= <=\n  • Logic:    && || !\n  • Chuỗi:    .includes(), .startsWith(), .endsWith()\n  • Regex:    /pattern/.test(x)\n  • Ternary:  cond ? a : b\n\nVD: {{ user.age > 18 && user.verified }}",

  mode_preset: "Chọn từ 12 template phổ biến\nSau khi chọn, điền tham số (tên biến, giá trị so sánh).\nPanel sẽ tự sinh biểu thức {{ }}.\n\nVD: Preset 'Biến có giá trị' + var=username\n  → {{ username != null && username !== \"\" }}",

  mode_visual: "Xây dựng điều kiện từ bảng hàng\nMỗi hàng = [Biến] [Toán tử] [Giá trị]\nNhiều hàng kết hợp bằng AND/OR\n\nVD:\n  username  ==   admin\n  AND role  ==   editor\n  → {{ username === \"admin\" && role === \"editor\" }}",

  expr_textarea: "Cú pháp biểu thức {{ }}\n\n• Biến:   {{ username }}\n• Nested: {{ user.profile.email }}\n• Số:     {{ count + 1 > 10 }}\n• Chuỗi:  {{ name.includes(\"admin\") }}\n• Regex:  {{ /^\\d{3}$/.test(code) }}\n• Ternary: {{ role === \"admin\" ? \"VIP\" : \"User\" }}\n\nĐiều kiện phải trả true/false.",

  visual_logic: "• AND — TẤT CẢ điều kiện phải TRUE\n• OR  — ÍT NHẤT 1 điều kiện TRUE\n\nVD với AND:\n  (a > 0) && (b > 0)\nVD với OR:\n  (a > 0) || (b > 0)",

  visual_left: "Biến hoặc đường dẫn truy cập\n\n• Biến đơn:   username\n• Nested:     user.email\n• Array:      items[0]\n• Kết quả step trước: linkFound\n\nĐể trống = bỏ qua hàng này",

  visual_right: "Giá trị so sánh\n\n• Chuỗi:  admin  hoặc  \"admin\"\n• Số:     100    hoặc  3.14\n• Bool:   true   /   false\n• Null:   null\n• Biến:   {{ otherVar }}\n\nCó thể dùng {{ }} để tham chiếu biến khác.",

  preset_selector: "Chọn loại điều kiện từ danh sách\n\nMỗi preset có bộ tham số riêng:\n  • Biến cần kiểm tra\n  • Giá trị so sánh (nếu cần)\n\nPanel tự sinh biểu thức tương ứng.",

  preset_params: "Tham số của preset đang chọn\n\n• Tên biến — biến dùng để kiểm tra\n• Giá trị N — dùng cho các preset so sánh\n\nVD với preset 'Biến > 0':\n  Tên biến: count\n  → {{ count > 0 }}",

  preview: "Xem trước điều kiện đã compile\n\n• Cond string — sẽ được lưu vào scenario JSON\n• Runtime result — chỉ hiển thị khi có giá trị runtime (bấm 'Test ngay')",

  branch_if: "Nhánh IF gốc — luôn tồn tại\nĐiều kiện của nhánh này được kiểm tra đầu tiên.\n\nNếu TRUE → chạy body rồi bỏ qua các nhánh còn lại.\nNếu FALSE → kiểm tra nhánh Else if tiếp theo.",

  branch_elseif: "Nhánh Else if — chỉ chạy khi tất cả nhánh TRƯỚC đó FALSE.\n\nThứ tự kiểm tra từ trên xuống.\nCó thể di chuyển lên/xuống hoặc xóa.",

  branch_else: "Nhánh Else (default) — chạy khi TẤT CẢ nhánh trên FALSE.\n\nKhông có điều kiện.\nBody sửa trong step table (cột giữa Designer)."
};

// ============================================================
// CSS INJECTION — Panel if
// ============================================================
const IF_CSS = `
.if-actions-bar {
  display: flex;
  gap: 6px;
  padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
  flex-wrap: wrap;
  align-items: center;
}
.if-action-btn {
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
.if-action-btn:hover { background: var(--bg-hover); }
.if-action-btn.primary {
  background: var(--accent-blue-d);
  border-color: #1d4ed8;
  color: #fff;
  font-weight: 600;
}
.if-action-btn.primary:hover { background: #1d4ed8; }
.if-action-btn.danger { color: var(--accent-red); }
.if-action-btn.danger:hover {
  background: #7f1d1d;
  color: #fff;
  border-color: #991b1b;
}
.if-action-btn:disabled { opacity: .4; cursor: not-allowed; }
.if-count {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
}

.if-branch-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}
.if-branch-card {
  border: 1px solid var(--border-1);
  border-radius: 6px;
  background: var(--bg-app);
  overflow: hidden;
  transition: border-color .15s;
}
.if-branch-card:hover { border-color: var(--border-2); }
.if-branch-card.expanded { border-color: var(--accent-blue-d); }
.if-branch-card.default-card { border-style: dashed; }
.if-branch-card.default-card.expanded { border-style: solid; border-color: var(--accent-purple-d); }

.if-branch-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  cursor: pointer;
  user-select: none;
  font-size: 12.5px;
  min-height: 34px;
}
.if-branch-head:hover { background: var(--bg-elevated); }
.if-branch-icon { font-size: 13px; flex-shrink: 0; }
.if-branch-label {
  font-weight: 700;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 3px;
  flex-shrink: 0;
  text-transform: uppercase;
  letter-spacing: .04em;
}
.if-branch-label.lbl-if    { background: #1e3a5f; color: #93c5fd; }
.if-branch-label.lbl-elseif{ background: #422006; color: #fbbf24; }
.if-branch-label.lbl-else  { background: #312e81; color: #c7d2fe; }

.if-branch-cond {
  flex: 1;
  min-width: 0;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  color: var(--accent-blue);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.if-branch-cond.empty { color: var(--text-4); font-style: italic; }
.if-branch-body-hint {
  font-size: 10.5px;
  color: var(--text-4);
  font-family: ui-monospace, monospace;
  flex-shrink: 0;
}

.if-branch-actions { display: flex; gap: 2px; flex-shrink: 0; }
.if-icon-btn {
  background: transparent;
  border: none;
  color: var(--text-3);
  cursor: pointer;
  padding: 3px 6px;
  border-radius: 3px;
  font-size: 12px;
  line-height: 1;
  transition: background .12s, color .12s;
}
.if-icon-btn:hover { background: var(--bg-hover); color: var(--text-1); }
.if-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.if-icon-btn.danger:hover { background: #7f1d1d; color: #fff; }

.if-branch-editor {
  padding: 12px;
  background: var(--bg-panel);
  border-top: 1px solid var(--border-1);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.if-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
}
.if-section-title {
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
.if-section-title .if-title-tail {
  margin-left: auto;
  font-size: 10px;
  color: var(--text-4);
  font-weight: 400;
  text-transform: none;
  letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.if-mode-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.if-mode-btn {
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
.if-mode-btn:hover {
  background: var(--bg-elevated);
  border-color: var(--border-2);
  color: var(--text-1);
}
.if-mode-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.if-mode-btn-icon { font-size: 18px; line-height: 1; }
.if-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.if-mode-btn-desc { font-size: 10px; color: var(--text-4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.if-mode-btn.active .if-mode-btn-desc { color: #93c5fd; }

.if-cond-textarea {
  font: 12px/1.5 ui-monospace, "SF Mono", Consolas, monospace;
  padding: 8px 10px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  width: 100%;
  min-height: 72px;
  resize: vertical;
  outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.if-cond-textarea:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.if-cond-textarea::placeholder { color: var(--text-4); font-style: italic; }

.if-visual-logic {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 11.5px;
  color: var(--text-3);
  padding: 4px 0;
}
.if-logic-btn {
  font: inherit;
  font-size: 11px;
  padding: 4px 14px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated);
  color: var(--text-2);
  cursor: pointer;
  font-weight: 600;
  font-family: ui-monospace, monospace;
}
.if-logic-btn:hover { background: var(--bg-hover); color: var(--text-1); }
.if-logic-btn.active {
  background: var(--accent-blue-d);
  border-color: #1d4ed8;
  color: #fff;
}

.if-visual-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.if-visual-row {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr) 130px minmax(0, 1fr) auto;
  gap: 6px;
  align-items: center;
  padding: 6px 8px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 5px;
}
.if-visual-idx {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--accent-blue-d);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  flex-shrink: 0;
}
.if-visual-row input[type=text],
.if-visual-row select {
  font: 11.5px ui-monospace, monospace;
  padding: 5px 7px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  width: 100%;
  min-width: 0;
  outline: none;
}
.if-visual-row input[type=text]:focus,
.if-visual-row select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.if-visual-row input:disabled { opacity: .4; cursor: not-allowed; }
.if-visual-row-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}
.if-visual-empty {
  padding: 14px;
  text-align: center;
  color: var(--text-4);
  font-size: 11.5px;
  font-style: italic;
  background: var(--bg-panel);
  border: 1px dashed var(--border-2);
  border-radius: 4px;
}

.if-preset-picker {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}
.if-preset-select {
  font: inherit;
  font-size: 12px;
  padding: 7px 9px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  width: 100%;
  outline: none;
}
.if-preset-select:focus { border-color: var(--accent-blue-d); }
.if-preset-desc {
  font-size: 11px;
  color: var(--text-4);
  font-style: italic;
  line-height: 1.5;
  padding: 4px 2px;
}
.if-preset-params {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 5px;
}
.if-preset-field {
  display: grid;
  grid-template-columns: 110px 1fr;
  gap: 8px;
  align-items: center;
}
.if-preset-field label {
  font-size: 11.5px;
  color: var(--text-3);
  font-weight: 600;
}
.if-preset-field .req { color: var(--accent-red); margin-left: 2px; }
.if-preset-field input[type=text] {
  font: 11.5px ui-monospace, monospace;
  padding: 5px 8px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  outline: none;
  width: 100%;
}
.if-preset-field input[type=text]:focus { border-color: var(--accent-blue-d); }

.if-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.if-preview-label {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .05em;
  color: var(--text-4);
}
.if-preview-cond {
  color: var(--accent-blue);
  font-size: 12px;
  word-break: break-word;
  line-height: 1.6;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  white-space: pre-wrap;
}
.if-preview-cond.empty { color: var(--text-4); font-style: italic; }

.if-preview-result {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 4px;
  font-family: ui-monospace, monospace;
  font-size: 12px;
  font-weight: 600;
}
.if-preview-result.true {
  background: #052e16;
  color: #bbf7d0;
  border: 1px solid #166534;
}
.if-preview-result.false {
  background: #450a0a;
  color: #fecaca;
  border: 1px solid #dc2626;
}
.if-preview-result.error {
  background: #451a03;
  color: #fed7aa;
  border: 1px solid #d97706;
}
.if-preview-result.unknown {
  background: var(--bg-app);
  color: var(--text-4);
  border: 1px solid var(--border-1);
  font-style: italic;
  font-weight: 400;
}
.if-preview-result .if-pr-icon { font-size: 14px; flex-shrink: 0; }
.if-preview-result .if-pr-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.if-preview-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.if-preview-btn {
  font: inherit;
  font-size: 11px;
  padding: 4px 10px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated);
  color: var(--text-2);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.if-preview-btn:hover { background: var(--bg-hover); color: var(--text-1); }
.if-preview-btn.primary {
  background: var(--accent-green-d);
  border-color: #15803d;
  color: #fff;
  font-weight: 600;
}
.if-preview-btn.primary:hover { background: #15803d; }

@media (max-width: 1000px) {
  .if-visual-row {
    grid-template-columns: 22px 1fr auto;
    grid-template-areas:
      "idx left left"
      "idx op right"
      "idx act act";
    gap: 4px;
  }
  .if-visual-row .if-vr-idx { grid-area: idx; }
  .if-visual-row .if-vr-left { grid-area: left; }
  .if-visual-row .if-vr-op { grid-area: op; }
  .if-visual-row .if-vr-right { grid-area: right; }
  .if-visual-row .if-visual-row-actions { grid-area: act; justify-content: flex-end; }
  .if-mode-grid { grid-template-columns: 1fr; }
  .if-mode-btn { flex-direction: row; justify-content: flex-start; padding: 8px 10px; }
  .if-mode-btn-desc { max-width: none; }
}
`;

injectCss("paw-panel-if", IF_CSS);

// ============================================================
// HELPERS
// ============================================================
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const makeId = (prefix) => prefix + "-" + Math.random().toString(36).slice(2, 10);
const tip = (text) => `<span class="pf-tip" data-tip="${esc(text)}">?</span>`;

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getBranches(b) {
  if (!b.params) b.params = {};
  if (!Array.isArray(b.params.branches)) b.params.branches = [];
  return b.params.branches;
}

function ensureBranchShape(branch) {
  if (!branch || typeof branch !== "object") return null;
  if (!branch.id) branch.id = makeId("br");
  if (typeof branch.cond !== "string") branch.cond = "true";
  if (typeof branch.condMode !== "string") branch.condMode = "expression";
  if (!branch.condVisual || typeof branch.condVisual !== "object") {
    branch.condVisual = { logic: "and", rows: [] };
  } else {
    if (branch.condVisual.logic !== "or") branch.condVisual.logic = "and";
    if (!Array.isArray(branch.condVisual.rows)) branch.condVisual.rows = [];
  }
  if (!branch.condPreset || typeof branch.condPreset !== "object") {
    branch.condPreset = { type: "", params: {} };
  } else {
    if (typeof branch.condPreset.type !== "string") branch.condPreset.type = "";
    if (!branch.condPreset.params || typeof branch.condPreset.params !== "object") {
      branch.condPreset.params = {};
    }
  }
  return branch;
}

function getBranchById(b, id) {
  return getBranches(b).find(x => x && x.id === id) || null;
}

function getBranchIndex(b, id) {
  return getBranches(b).findIndex(x => x && x.id === id);
}

function isBranchOpen(blockId, branchId, ctx) {
  const cur = ctx.state.openBindings.get(blockId);
  return cur && cur.type === "if-branch" && cur.id === branchId;
}

function isDefaultOpen(blockId, ctx) {
  const cur = ctx.state.openBindings.get(blockId);
  return cur && cur.type === "if-default";
}

// ============================================================
// COND COMPILERS
// ============================================================
function coerceRight(raw) {
  const s = String(raw ?? "").trim();
  if (s === "") return '""';
  if (s === "true" || s === "false" || s === "null" || s === "undefined") return s;
  if (/^-?\d+(\.\d+)?$/.test(s)) return s;
  if (s.startsWith("{{") && s.endsWith("}}")) {
    return s.slice(2, -2).trim();
  }
  if (/^[a-zA-Z_$][a-zA-Z0-9_$.]*$/.test(s)) return s;
  return JSON.stringify(s);
}

function buildVisualRowExpr(row) {
  if (!row || typeof row !== "object") return "";
  const L = String(row.left ?? "").trim();
  if (!L) return "";
  const op = row.op || "==";
  const R = String(row.right ?? "").trim();

  switch (op) {
    case "==":          return `${L} == ${coerceRight(R)}`;
    case "!=":          return `${L} != ${coerceRight(R)}`;
    case ">":           return `${L} > ${coerceRight(R)}`;
    case "<":           return `${L} < ${coerceRight(R)}`;
    case ">=":          return `${L} >= ${coerceRight(R)}`;
    case "<=":          return `${L} <= ${coerceRight(R)}`;
    case "contains":    return `${L}.includes(${coerceRight(R)})`;
    case "startsWith":  return `${L}.startsWith(${coerceRight(R)})`;
    case "endsWith":    return `${L}.endsWith(${coerceRight(R)})`;
    case "matches":     return `/${R}/.test(${L})`;
    case "isEmpty":     return `(${L} == null || ${L} === "")`;
    case "isNotEmpty":  return `(${L} != null && ${L} !== "")`;
    default:            return "";
  }
}

function compileVisualCond(visual) {
  if (!visual || !Array.isArray(visual.rows) || visual.rows.length === 0) {
    return "";
  }
  const logic = visual.logic === "or" ? " || " : " && ";
  const parts = visual.rows.map(buildVisualRowExpr).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  return parts.map(p => `(${p})`).join(logic);
}

function compilePresetCond(preset) {
  if (!preset || !preset.type) return "";
  const params = preset.params || {};
  const v = params.var || "";
  switch (preset.type) {
    case "hasValue":       return `${v} != null && ${v} !== ""`;
    case "isEmpty":        return `${v} == null || ${v} === ""`;
    case "gtZero":         return `${v} > 0`;
    case "gte":            return `${v} >= ${coerceRight(params.value)}`;
    case "eq":             return `${v} == ${coerceRight(params.value)}`;
    case "arrayNotEmpty":  return `${v}.length > 0`;
    case "arrayEmpty":     return `${v}.length === 0`;
    case "contains":       return `${v}.includes(${JSON.stringify(String(params.value ?? ""))})`;
    case "startsWith":     return `${v}.startsWith(${JSON.stringify(String(params.value ?? ""))})`;
    case "endsWith":       return `${v}.endsWith(${JSON.stringify(String(params.value ?? ""))})`;
    case "matches":        return `/${params.pattern || ""}/.test(${v})`;
    case "isTrue":         return `${v} === true`;
    default:               return "";
  }
}

function regenCondFromMode(branch) {
  if (!branch) return;
  if (branch.condMode === "visual") {
    const inner = compileVisualCond(branch.condVisual);
    branch.cond = inner ? `{{ ${inner} }}` : "{{ true }}";
  } else if (branch.condMode === "preset") {
    const inner = compilePresetCond(branch.condPreset);
    branch.cond = inner ? `{{ ${inner} }}` : "{{ true }}";
  }
}

function syncBlockCondFields(b) {
  const branches = getBranches(b);
  if (branches.length === 0) return;
  const first = branches[0];
  b.params.cond = first.cond || "true";
  b.params.condMode = first.condMode || "expression";
  b.params.condVisual = first.condVisual ? JSON.parse(JSON.stringify(first.condVisual)) : { logic: "and", rows: [] };
  b.params.condPreset = first.condPreset ? JSON.parse(JSON.stringify(first.condPreset)) : { type: "", params: {} };
}

// ============================================================
// RENDER — MAIN PANEL
// ============================================================
function renderIfPanel(b, ctx) {
  if (!b || !b.params) return "";

  const branches = getBranches(b);
  branches.forEach(ensureBranchShape);

  const hasDefault = Array.isArray(b.containers?.["default"]) && b.containers["default"].length > 0;

  return `
    ${renderActionsBar(branches, hasDefault)}
    <div class="if-branch-list">
      ${branches.map((br, i) => renderBranchCard(b, br, i, ctx)).join("")}
      ${renderDefaultCard(b, hasDefault, ctx)}
    </div>
  `;
}

function renderActionsBar(branches, hasDefault) {
  const n = branches.length;
  return `<div class="if-actions-bar">
    <button type="button" class="if-action-btn primary" data-if-add-branch>
      ➕ Thêm Else if
    </button>
    <button type="button" class="if-action-btn danger" data-if-clear-all ${n === 0 ? "disabled" : ""}>
      🗑 Xóa tất cả nhánh
    </button>
    <span class="if-count">${n} nhánh${hasDefault ? " + else" : ""}</span>
  </div>`;
}

// ============================================================
// RENDER — BRANCH CARD
// ============================================================
function renderBranchCard(b, branch, idx, ctx) {
  const isOpen = isBranchOpen(b.id, branch.id, ctx);
  const isIf = idx === 0;
  const label = isIf ? "IF" : `ELSE IF #${idx}`;
  const lblClass = isIf ? "lbl-if" : "lbl-elseif";
  const icon = isIf ? "🟦" : "🟨";
  const condDisplay = branch.cond || "";
  const condEmpty = !condDisplay || condDisplay === "{{ true }}";

  const canDelete = idx > 0;
  const canMoveUp = idx > 1;
  const canMoveDown = idx < getBranches(b).length - 1;
  const tipText = isIf ? TIP.branch_if : TIP.branch_elseif;

  return `<div class="if-branch-card${isOpen ? " expanded" : ""}" data-branch-id="${esc(branch.id)}">
    <div class="if-branch-head" data-if-head data-branch-id="${esc(branch.id)}">
      <span class="if-branch-icon">${icon}</span>
      <span class="if-branch-label ${lblClass}">${esc(label)}</span>
      <span class="if-branch-cond${condEmpty ? " empty" : ""}" title="${esc(condDisplay)}">${esc(condDisplay || "(chưa có điều kiện)")}</span>
      <span style="flex-shrink:0">${tip(tipText)}</span>
      <span class="if-branch-actions">
        ${canMoveUp ? `<button type="button" class="if-icon-btn" data-if-move-up data-branch-id="${esc(branch.id)}" title="Di chuyển nhánh lên trên">▲</button>` : ""}
        ${canMoveDown ? `<button type="button" class="if-icon-btn" data-if-move-down data-branch-id="${esc(branch.id)}" title="Di chuyển nhánh xuống dưới">▼</button>` : ""}
        <button type="button" class="if-icon-btn" data-if-toggle data-branch-id="${esc(branch.id)}" title="${isOpen ? "Thu gọn editor" : "Mở editor để sửa điều kiện"}">${isOpen ? "▲" : "✏"}</button>
        ${canDelete ? `<button type="button" class="if-icon-btn danger" data-if-delete data-branch-id="${esc(branch.id)}" title="Xóa nhánh Else if này">🗑</button>` : ""}
      </span>
    </div>
    ${isOpen ? `<div class="if-branch-editor">${renderBranchEditor(b, branch, idx, ctx)}</div>` : ""}
  </div>`;
}

function renderBranchEditor(b, branch, idx, ctx) {
  return `
    ${renderBranchModeSelector(branch)}
    ${renderBranchCondSection(branch)}
    ${renderBranchPreview(branch, ctx)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderBranchModeSelector(branch) {
  const cur = branch.condMode || "expression";
  const tipMap = {
    expression: TIP.mode_expression,
    preset: TIP.mode_preset,
    visual: TIP.mode_visual
  };
  const btns = IF_COND_MODES.map(m => `
    <button type="button"
            class="if-mode-btn${m.value === cur ? " active" : ""}"
            data-if-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="if-mode-btn-icon">${m.icon}</span>
      <span class="if-mode-btn-label">${esc(m.label)}</span>
      <span class="if-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="if-section">
    <div class="if-section-title">
      🎯 Chế độ xây dựng điều kiện
      ${tip(
        "Chọn cách xây dựng điều kiện cho nhánh này:\n\n" +
        "• Expression — Gõ trực tiếp biểu thức {{ }}\n" +
        "• Preset     — Chọn từ 12 template phổ biến\n" +
        "• Trực quan  — Bảng [Biến] [Toán tử] [Giá trị]\n\n" +
        "Cả 3 chế độ đều cho ra cùng 1 kết quả cond string.\n" +
        "Có thể đổi chế độ bất kỳ lúc nào (cond sẽ được\n" +
        "regenerate nếu đang ở visual/preset)."
      )}
      <span class="if-title-tail">${esc(IF_COND_MODES.find(m => m.value === cur)?.label || cur)}</span>
    </div>
    <div class="if-mode-grid">${btns}</div>
  </div>`;
}

// ============================================================
// RENDER — CONDITION SECTION
// ============================================================
function renderBranchCondSection(branch) {
  const mode = branch.condMode || "expression";

  if (mode === "preset") {
    return renderPresetMode(branch);
  }
  if (mode === "visual") {
    return renderVisualMode(branch);
  }
  return renderExpressionMode(branch);
}

// --- Expression mode ---
function renderExpressionMode(branch) {
  return `<div class="if-section">
    <div class="if-section-title">
      ⌨️ Expression
      ${tip(TIP.expr_textarea)}
      <span class="if-title-tail">Gõ trực tiếp {{ ... }}</span>
    </div>
    <textarea class="if-cond-textarea"
              data-if-cond
              rows="3"
              spellcheck="false"
              placeholder='VD: {{ linkFound != null }}  hoặc  {{ user.age > 18 && user.verified }}'>${esc(branch.cond || "")}</textarea>
  </div>`;
}

// --- Preset mode ---
function renderPresetMode(branch) {
  const preset = branch.condPreset || { type: "", params: {} };
  const curType = preset.type || "";
  const def = IF_PRESET_TYPES.find(p => p.value === curType) || null;

  const options = [`<option value="">— Chọn preset —</option>`]
    .concat(IF_PRESET_TYPES.map(p =>
      `<option value="${esc(p.value)}" ${p.value === curType ? "selected" : ""}>${esc(p.label)}</option>`
    )).join("");

  let paramsHtml = "";
  if (def && Array.isArray(def.params) && def.params.length > 0) {
    const fields = def.params.map(f => {
      const val = preset.params?.[f.key] ?? "";
      const req = f.required ? `<span class="req">*</span>` : "";
      const placeholder = f.key === "var"
        ? "VD: username, count, items"
        : "VD: 100, admin, true";
      return `<div class="if-preset-field">
        <label>${esc(f.label)}${req}</label>
        <input type="text" data-if-preset-param="${esc(f.key)}" value="${esc(val)}" placeholder="${esc(placeholder)}">
      </div>`;
    }).join("");
    paramsHtml = `<div class="if-preset-params">${fields}</div>`;
  }

  const desc = def ? `<div class="if-preset-desc">${esc(def.desc || "")}</div>` : "";

  return `<div class="if-section">
    <div class="if-section-title">
      📋 Preset
      ${tip(TIP.preset_selector)}
      <span class="if-title-tail">${curType ? esc(def?.label || curType) : "chưa chọn"}</span>
    </div>
    <div class="if-preset-picker">
      <select class="if-preset-select" data-if-preset-type>
        ${options}
      </select>
      ${desc}
      ${paramsHtml}
    </div>
  </div>`;
}

// --- Visual mode ---
function renderVisualMode(branch) {
  const visual = branch.condVisual || { logic: "and", rows: [] };
  const logic = visual.logic === "or" ? "or" : "and";
  const rows = Array.isArray(visual.rows) ? visual.rows : [];

  const rowsHtml = rows.length === 0
    ? `<div class="if-visual-empty">Chưa có điều kiện nào. Bấm "+ Thêm điều kiện" để bắt đầu.<br>
       <span style="font-size:10.5px;display:inline-block;margin-top:6px">
       Mỗi hàng = 1 điều kiện đơn (VD: username == admin)</span></div>`
    : rows.map((row, i) => renderVisualRow(row, i, rows.length)).join("");

  return `<div class="if-section">
    <div class="if-section-title">
      🎯 Trực quan
      ${tip(TIP.mode_visual)}
      <span class="if-title-tail">${rows.length} điều kiện</span>
    </div>

    <div class="if-visual-logic">
      <span>Kết hợp bằng:</span>
      ${tip(TIP.visual_logic)}
      <button type="button" class="if-logic-btn ${logic === "and" ? "active" : ""}" data-if-logic="and" title="Tất cả điều kiện phải TRUE">AND</button>
      <button type="button" class="if-logic-btn ${logic === "or" ? "active" : ""}" data-if-logic="or" title="Ít nhất 1 điều kiện TRUE">OR</button>
    </div>

    <div class="if-visual-rows">
      ${rowsHtml}
    </div>

    <button type="button" class="if-action-btn" data-if-add-row>+ Thêm điều kiện</button>
  </div>`;
}

function renderVisualRow(row, idx, total) {
  const left = String(row?.left ?? "");
  const op = row?.op || "==";
  const right = String(row?.right ?? "");
  const opDef = IF_OPERATOR_TYPES.find(o => o.value === op);
  const needsValue = opDef ? opDef.needsValue !== false : true;

  const opOpts = IF_OPERATOR_TYPES.map(o =>
    `<option value="${esc(o.value)}" ${o.value === op ? "selected" : ""}>${esc(o.label)}</option>`
  ).join("");

  return `<div class="if-visual-row" data-row-idx="${idx}">
    <span class="if-visual-idx if-vr-idx" title="Hàng ${idx + 1} / ${total}">${idx + 1}</span>
    <input type="text"
           class="if-vr-left"
           data-if-row-left
           data-row-idx="${idx}"
           value="${esc(left)}"
           placeholder="VD: username, user.email"
           title="${esc(TIP.visual_left)}"
           spellcheck="false">
    <select class="if-vr-op" data-if-row-op data-row-idx="${idx}" title="Chọn toán tử so sánh">
      ${opOpts}
    </select>
    <input type="text"
           class="if-vr-right"
           data-if-row-right
           data-row-idx="${idx}"
           value="${esc(right)}"
           placeholder="VD: admin, 100, true"
           title="${esc(TIP.visual_right)}"
           spellcheck="false"
           ${needsValue ? "" : "disabled"}>
    <span class="if-visual-row-actions">
      <button type="button" class="if-icon-btn" data-if-row-up data-row-idx="${idx}" title="Di chuyển hàng lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="if-icon-btn" data-if-row-down data-row-idx="${idx}" title="Di chuyển hàng xuống" ${idx === total - 1 ? "disabled" : ""}>▼</button>
      <button type="button" class="if-icon-btn danger" data-if-row-del data-row-idx="${idx}" title="Xóa hàng này">🗑</button>
    </span>
  </div>`;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderBranchPreview(branch, ctx) {
  const cond = branch.cond || "";
  const hasCond = cond && cond !== "{{ true }}" && cond.trim() !== "";

  const condHtml = hasCond
    ? `<div class="if-preview-cond">${esc(cond)}</div>`
    : `<div class="if-preview-cond empty">Chưa có điều kiện — nhánh luôn chạy khi tới lượt</div>`;

  let resultHtml = `<div class="if-preview-result unknown">
    <span class="if-pr-icon">●</span>
    <span class="if-pr-text">Chưa có giá trị runtime — bấm "Test ngay" để thử</span>
  </div>`;

  if (hasCond) {
    const rv = ctx.state.runtimeVars || {};
    const hasAnyRuntime = Object.keys(rv).length > 0;
    if (hasAnyRuntime) {
      const test = testCondLocal(cond, rv);
      if (test.ok) {
        resultHtml = test.value
          ? `<div class="if-preview-result true"><span class="if-pr-icon">✓</span><span class="if-pr-text">TRUE — nhánh này sẽ chạy</span></div>`
          : `<div class="if-preview-result false"><span class="if-pr-icon">✗</span><span class="if-pr-text">FALSE — bỏ qua</span></div>`;
      } else {
        resultHtml = `<div class="if-preview-result error"><span class="if-pr-icon">⚠</span><span class="if-pr-text" title="${esc(test.error)}">Lỗi evaluate: ${esc(test.error)}</span></div>`;
      }
    }
  }

  return `<div class="if-section">
    <div class="if-section-title">
      👁 Preview
      ${tip(TIP.preview)}
    </div>
    <div class="if-preview">
      <div class="if-preview-label">Điều kiện đã compile</div>
      ${condHtml}
      ${resultHtml}
      <div class="if-preview-actions">
        <button type="button" class="if-preview-btn primary" data-if-test title="Chạy thử điều kiện với giá trị runtime hiện có">🧪 Test ngay</button>
        <button type="button" class="if-preview-btn" data-if-copy-cond title="Copy biểu thức {{ }} vào clipboard">📋 Copy cond</button>
      </div>
    </div>
  </div>`;
}

function runtimeVarsToCtx(runtimeVars) {
  const ctx = {};
  for (const [name, info] of Object.entries(runtimeVars || {})) {
    if (info && typeof info === "object" && "value" in info) {
      ctx[name] = info.value;
    } else {
      ctx[name] = info;
    }
  }
  return ctx;
}

function testCondLocal(condStr, runtimeVars) {
  try {
    const ctx = runtimeVarsToCtx(runtimeVars);
    const val = evaluate(condStr, ctx);
    return { ok: true, value: !!val };
  } catch (e) {
    return { ok: false, error: e.message || String(e) };
  }
}

// ============================================================
// RENDER — DEFAULT CARD (Else)
// ============================================================
function renderDefaultCard(b, hasDefault, ctx) {
  const isOpen = isDefaultOpen(b.id, ctx);
  const bodyCount = hasDefault ? (b.containers["default"] || []).length : 0;

  return `<div class="if-branch-card default-card${isOpen ? " expanded" : ""}" data-default-card>
    <div class="if-branch-head" data-if-default-head>
      <span class="if-branch-icon">🟪</span>
      <span class="if-branch-label lbl-else">ELSE</span>
      <span class="if-branch-cond${hasDefault ? "" : " empty"}">
        ${hasDefault
          ? `(không có điều kiện) · ${bodyCount} block trong body`
          : "(không có điều kiện) — body rỗng"}
      </span>
      <span style="flex-shrink:0">${tip(TIP.branch_else)}</span>
      <span class="if-branch-body-hint">edit ở step table</span>
      <span class="if-branch-actions">
        <button type="button" class="if-icon-btn" data-if-default-toggle title="${isOpen ? "Thu gọn" : "Xem hướng dẫn"}">${isOpen ? "▲" : "ℹ"}</button>
      </span>
    </div>
    ${isOpen ? `<div class="if-branch-editor">
      <div class="if-section">
        <div class="if-section-title">
          ℹ️ Nhánh Else (default)
        </div>
        <div style="font-size:11.5px;color:var(--text-3);line-height:1.6">
          Nhánh này chạy khi <b>tất cả các nhánh trên đều FALSE</b>.<br>
          Để thêm/sửa nội dung, dùng <b>step table</b> (cột giữa Designer) — mở rộng
          dòng <b>ELSE</b> trong cây block để chỉnh sửa body.
        </div>
      </div>
    </div>` : ""}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindIfPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindActionsBar(root, b, ctx);
  bindBranchList(root, b, ctx);
  bindDefaultCard(root, b, ctx);
  bindBranchEditors(root, b, ctx);
}

// ============================================================
// BIND — ACTIONS BAR
// ============================================================
function bindActionsBar(root, b, ctx) {
  const addBtn = root.querySelector("[data-if-add-branch]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const branches = getBranches(b);
      const newBranch = {
        id: makeId("br"),
        cond: "true",
        condMode: "expression",
        condVisual: { logic: "and", rows: [] },
        condPreset: { type: "", params: {} }
      };
      branches.push(newBranch);

      const idx = branches.length - 1;
      if (!b.containers) b.containers = {};
      b.containers[`branches.${idx}.do`] = [];

      ctx.state.openBindings.set(b.id, { type: "if-branch", id: newBranch.id });
      syncBlockCondFields(b);

      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      if (typeof ctx.toastOk === "function") {
        ctx.toastOk("Đã thêm Else if", `Nhánh #${branches.length - 1}`);
      }
    });
  }

  const clearBtn = root.querySelector("[data-if-clear-all]");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      const branches = getBranches(b);
      if (branches.length <= 1) return;
      if (!confirm(`Xóa tất cả ${branches.length - 1} nhánh Else if?\nNhánh IF gốc sẽ được giữ lại.`)) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();

      const firstBranch = branches[0];
      b.params.branches = [firstBranch];
      b.containers = b.containers || {};
      for (const key of Object.keys(b.containers)) {
        if (key.startsWith("branches.")) delete b.containers[key];
      }
      b.containers["branches.0.do"] = b.containers["branches.0.do"] || [];
      syncBlockCondFields(b);

      ctx.state.openBindings.delete(b.id);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }
}

// ============================================================
// BIND — BRANCH LIST
// ============================================================
function bindBranchList(root, b, ctx) {
  root.querySelectorAll("[data-if-head]").forEach(el => {
    el.addEventListener("click", (e) => {
      if (e.target.closest("button") || e.target.closest(".pf-tip")) return;
      const branchId = el.dataset.branchId;
      const cur = ctx.state.openBindings.get(b.id);
      if (cur && cur.type === "if-branch" && cur.id === branchId) {
        ctx.state.openBindings.delete(b.id);
      } else {
        ctx.state.openBindings.set(b.id, { type: "if-branch", id: branchId });
      }
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
    });
  });

  root.querySelectorAll("[data-if-toggle]").forEach(el => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const branchId = el.dataset.branchId;
      const cur = ctx.state.openBindings.get(b.id);
      if (cur && cur.type === "if-branch" && cur.id === branchId) {
        ctx.state.openBindings.delete(b.id);
      } else {
        ctx.state.openBindings.set(b.id, { type: "if-branch", id: branchId });
      }
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
    });
  });

  root.querySelectorAll("[data-if-delete]").forEach(el => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const branchId = el.dataset.branchId;
      const branches = getBranches(b);
      const idx = branches.findIndex(x => x.id === branchId);
      if (idx <= 0) return;
      if (!confirm(`Xóa nhánh Else if #${idx}?`)) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      deleteBranchAt(b, idx);
      ctx.state.openBindings.delete(b.id);
      syncBlockCondFields(b);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  root.querySelectorAll("[data-if-move-up]").forEach(el => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const branchId = el.dataset.branchId;
      const idx = getBranchIndex(b, branchId);
      if (idx <= 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      swapBranches(b, idx, idx - 1);
      syncBlockCondFields(b);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  root.querySelectorAll("[data-if-move-down]").forEach(el => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const branchId = el.dataset.branchId;
      const idx = getBranchIndex(b, branchId);
      const branches = getBranches(b);
      if (idx < 1 || idx >= branches.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      swapBranches(b, idx, idx + 1);
      syncBlockCondFields(b);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — DEFAULT CARD
// ============================================================
function bindDefaultCard(root, b, ctx) {
  const head = root.querySelector("[data-if-default-head]");
  if (head) {
    head.addEventListener("click", (e) => {
      if (e.target.closest("button") || e.target.closest(".pf-tip")) return;
      toggleDefaultOpen(b, ctx);
    });
  }
  const btn = root.querySelector("[data-if-default-toggle]");
  if (btn) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleDefaultOpen(b, ctx);
    });
  }
}

function toggleDefaultOpen(b, ctx) {
  const cur = ctx.state.openBindings.get(b.id);
  if (cur && cur.type === "if-default") {
    ctx.state.openBindings.delete(b.id);
  } else {
    ctx.state.openBindings.set(b.id, { type: "if-default" });
  }
  if (typeof ctx.renderPanel === "function") ctx.renderPanel();
}

// ============================================================
// BIND — BRANCH EDITORS
// ============================================================
function bindBranchEditors(root, b, ctx) {
  const editor = root.querySelector(".if-branch-editor");
  if (!editor) return;

  const card = editor.closest("[data-branch-id]");
  if (!card) return;
  const branchId = card.dataset.branchId;
  if (!branchId) return;

  const branch = getBranchById(b, branchId);
  if (!branch) return;

  bindModeSelector(editor, b, branch, ctx);
  bindExpressionMode(editor, b, branch, ctx);
  bindVisualMode(editor, b, branch, ctx);
  bindPresetMode(editor, b, branch, ctx);
  bindPreviewActions(editor, b, branch, ctx);
}

// --- Mode selector ---
function bindModeSelector(editor, b, branch, ctx) {
  editor.querySelectorAll("[data-if-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.ifMode;
      if (branch.condMode === newMode) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      branch.condMode = newMode;
      if (newMode === "visual" && (!branch.condVisual || !Array.isArray(branch.condVisual.rows))) {
        branch.condVisual = { logic: "and", rows: [] };
      }
      if (newMode === "preset" && !branch.condPreset) {
        branch.condPreset = { type: "", params: {} };
      }
      if (newMode === "visual" || newMode === "preset") {
        const inner = newMode === "visual"
          ? compileVisualCond(branch.condVisual)
          : compilePresetCond(branch.condPreset);
        if (inner) branch.cond = `{{ ${inner} }}`;
      }
      syncBlockCondFields(b);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// --- Expression mode ---
function bindExpressionMode(editor, b, branch, ctx) {
  const ta = editor.querySelector("[data-if-cond]");
  if (!ta) return;
  const commit = () => {
    const v = ta.value;
    if (branch.cond === v) return;
    branch.cond = v;
    syncBlockCondFields(b);
    if (typeof ctx.renderTable === "function") ctx.renderTable();
    refreshPreview(editor, b, branch, ctx);
    refreshHeadCond(editor, branch);
  };
  ta.addEventListener("input", commit);
  ta.addEventListener("blur", commit);
}

// --- Visual mode ---
function bindVisualMode(editor, b, branch, ctx) {
  if (branch.condMode !== "visual") return;
  const visual = branch.condVisual;
  if (!visual) return;

  editor.querySelectorAll("[data-if-logic]").forEach(btn => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.ifLogic;
      if (visual.logic === val) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      visual.logic = val;
      regenCondFromMode(branch);
      syncBlockCondFields(b);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  const addRow = editor.querySelector("[data-if-add-row]");
  if (addRow) {
    addRow.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      if (!Array.isArray(visual.rows)) visual.rows = [];
      visual.rows.push({ left: "", op: "==", right: "" });
      regenCondFromMode(branch);
      syncBlockCondFields(b);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  editor.querySelectorAll("[data-if-row-left]").forEach(inp => {
    const commit = () => {
      const idx = parseInt(inp.dataset.rowIdx, 10);
      if (!visual.rows[idx]) return;
      if (visual.rows[idx].left === inp.value) return;
      visual.rows[idx].left = inp.value;
      regenCondFromMode(branch);
      syncBlockCondFields(b);
      refreshPreview(editor, b, branch, ctx);
      refreshHeadCond(editor, branch);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    inp.addEventListener("blur", commit);
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); inp.blur(); }
    });
  });

  editor.querySelectorAll("[data-if-row-op]").forEach(sel => {
    sel.addEventListener("change", () => {
      const idx = parseInt(sel.dataset.rowIdx, 10);
      if (!visual.rows[idx]) return;
      if (visual.rows[idx].op === sel.value) return;
      visual.rows[idx].op = sel.value;
      regenCondFromMode(branch);
      syncBlockCondFields(b);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  editor.querySelectorAll("[data-if-row-right]").forEach(inp => {
    const commit = () => {
      const idx = parseInt(inp.dataset.rowIdx, 10);
      if (!visual.rows[idx]) return;
      if (visual.rows[idx].right === inp.value) return;
      visual.rows[idx].right = inp.value;
      regenCondFromMode(branch);
      syncBlockCondFields(b);
      refreshPreview(editor, b, branch, ctx);
      refreshHeadCond(editor, branch);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    inp.addEventListener("blur", commit);
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); inp.blur(); }
    });
  });

  editor.querySelectorAll("[data-if-row-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.rowIdx, 10);
      if (idx <= 0) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const tmp = visual.rows[idx - 1];
      visual.rows[idx - 1] = visual.rows[idx];
      visual.rows[idx] = tmp;
      regenCondFromMode(branch);
      syncBlockCondFields(b);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  editor.querySelectorAll("[data-if-row-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.rowIdx, 10);
      if (idx >= visual.rows.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const tmp = visual.rows[idx + 1];
      visual.rows[idx + 1] = visual.rows[idx];
      visual.rows[idx] = tmp;
      regenCondFromMode(branch);
      syncBlockCondFields(b);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  editor.querySelectorAll("[data-if-row-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.rowIdx, 10);
      if (!Array.isArray(visual.rows) || !visual.rows[idx]) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      visual.rows.splice(idx, 1);
      regenCondFromMode(branch);
      syncBlockCondFields(b);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// --- Preset mode ---
function bindPresetMode(editor, b, branch, ctx) {
  if (branch.condMode !== "preset") return;
  const preset = branch.condPreset;
  if (!preset) return;

  const sel = editor.querySelector("[data-if-preset-type]");
  if (sel) {
    sel.addEventListener("change", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const newType = sel.value;
      preset.type = newType;
      preset.params = {};
      regenCondFromMode(branch);
      syncBlockCondFields(b);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  editor.querySelectorAll("[data-if-preset-param]").forEach(inp => {
    const commit = () => {
      const key = inp.dataset.ifPresetParam;
      if (!key) return;
      if (!preset.params || typeof preset.params !== "object") preset.params = {};
      if (preset.params[key] === inp.value) return;
      preset.params[key] = inp.value;
      regenCondFromMode(branch);
      syncBlockCondFields(b);
      refreshPreview(editor, b, branch, ctx);
      refreshHeadCond(editor, branch);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    inp.addEventListener("blur", commit);
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); inp.blur(); }
    });
  });
}

// --- Preview actions ---
function bindPreviewActions(editor, b, branch, ctx) {
  const testBtn = editor.querySelector("[data-if-test]");
  if (testBtn) {
    testBtn.addEventListener("click", () => {
      const cond = branch.cond || "";
      if (!cond) {
        if (typeof ctx.toastWarn === "function") {
          ctx.toastWarn("Chưa có điều kiện", "Nhánh chưa có cond để test");
        }
        return;
      }
      const rv = ctx.state.runtimeVars || {};
      const test = testCondLocal(cond, rv);
      if (!test.ok) {
        if (typeof ctx.toastErr === "function") {
          ctx.toastErr("Lỗi evaluate", test.error);
        }
        return;
      }
      if (test.value) {
        if (typeof ctx.toastOk === "function") {
          ctx.toastOk("Test: TRUE", `${cond} — nhánh này sẽ chạy`);
        }
      } else {
        if (typeof ctx.toastWarn === "function") {
          ctx.toastWarn("Test: FALSE", `${cond} — bỏ qua nhánh này`);
        }
      }
      refreshPreview(editor, b, branch, ctx);
    });
  }

  const copyBtn = editor.querySelector("[data-if-copy-cond]");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(branch.cond || "");
        if (typeof ctx.toastOk === "function") {
          ctx.toastOk("Đã copy", branch.cond || "");
        }
      } catch (e) {
        if (typeof ctx.toastWarn === "function") {
          ctx.toastWarn("Copy lỗi", e.message);
        }
      }
    });
  }
}

// ============================================================
// HELPERS — Refresh partial
// ============================================================
function refreshPreview(editor, b, branch, ctx) {
  const previewSection = editor.querySelector(".if-preview");
  if (!previewSection) return;

  const cond = branch.cond || "";
  const hasCond = cond && cond !== "{{ true }}" && cond.trim() !== "";

  const condEl = previewSection.querySelector(".if-preview-cond");
  if (condEl) {
    condEl.textContent = hasCond ? cond : "Chưa có điều kiện — nhánh luôn chạy khi tới lượt";
    condEl.classList.toggle("empty", !hasCond);
  }

  const resultEl = previewSection.querySelector(".if-preview-result");
  if (!resultEl) return;

  if (!hasCond) {
    resultEl.className = "if-preview-result unknown";
    resultEl.innerHTML = `<span class="if-pr-icon">●</span><span class="if-pr-text">Chưa có giá trị runtime — bấm "Test ngay" để thử</span>`;
    return;
  }

  const rv = ctx.state.runtimeVars || {};
  const hasAnyRuntime = Object.keys(rv).length > 0;

  if (!hasAnyRuntime) {
    resultEl.className = "if-preview-result unknown";
    resultEl.innerHTML = `<span class="if-pr-icon">●</span><span class="if-pr-text">Chưa có giá trị runtime — bấm "Test ngay" để thử</span>`;
    return;
  }

  const test = testCondLocal(cond, rv);
  if (!test.ok) {
    resultEl.className = "if-preview-result error";
    resultEl.innerHTML = `<span class="if-pr-icon">⚠</span><span class="if-pr-text" title="${esc(test.error)}">Lỗi evaluate: ${esc(test.error)}</span>`;
    return;
  }
  if (test.value) {
    resultEl.className = "if-preview-result true";
    resultEl.innerHTML = `<span class="if-pr-icon">✓</span><span class="if-pr-text">TRUE — nhánh này sẽ chạy</span>`;
  } else {
    resultEl.className = "if-preview-result false";
    resultEl.innerHTML = `<span class="if-pr-icon">✗</span><span class="if-pr-text">FALSE — bỏ qua</span>`;
  }
}

function refreshHeadCond(editor, branch) {
  const card = editor.closest("[data-branch-id]");
  if (!card) return;
  const condEl = card.querySelector(".if-branch-cond");
  if (!condEl) return;
  const cond = branch.cond || "";
  const empty = !cond || cond === "{{ true }}";
  condEl.textContent = cond || "(chưa có điều kiện)";
  condEl.classList.toggle("empty", empty);
  condEl.title = cond;
}

// ============================================================
// HELPERS — Branch manipulation
// ============================================================
function swapBranches(b, i, j) {
  const branches = getBranches(b);
  if (i < 0 || j < 0 || i >= branches.length || j >= branches.length) return;
  const tmp = branches[i];
  branches[i] = branches[j];
  branches[j] = tmp;

  b.containers = b.containers || {};
  const ki = `branches.${i}.do`;
  const kj = `branches.${j}.do`;
  const ci = b.containers[ki] || [];
  const cj = b.containers[kj] || [];
  b.containers[ki] = cj;
  b.containers[kj] = ci;
}

function deleteBranchAt(b, idx) {
  const branches = getBranches(b);
  if (idx <= 0 || idx >= branches.length) return;

  const containers = [];
  for (let i = 0; i < branches.length; i++) {
    containers.push(b.containers?.[`branches.${i}.do`] || []);
  }

  branches.splice(idx, 1);
  containers.splice(idx, 1);

  b.containers = b.containers || {};
  for (const key of Object.keys(b.containers)) {
    if (key.startsWith("branches.")) delete b.containers[key];
  }
  for (let i = 0; i < containers.length; i++) {
    b.containers[`branches.${i}.do`] = containers[i];
  }
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("if", {
  render: (b, ctx) => renderIfPanel(b, ctx),
  bind: (b, ctx) => bindIfPanel(b, ctx)
});