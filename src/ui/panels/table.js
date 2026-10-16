// ============================================================
// PenAutoWeb — Panel: table (Bảng tính)
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js"; // side-effect: inject PANEL_BASE_CSS (form + adv + subtabs)

import { MSG } from "../../shared/constants.js";
import { notify } from "../../shared/notify.js";

import { makeAddr, parseAddr, numToCol, colToNum } from "../../core/table/addr.js";
import { getCellAt, setCellAt } from "../../core/table/sparse.js";
import { parseTSV, toTSV } from "../../core/table/clipboard.js";
import { readXLSX, writeXLSX, isXlsxAvailable } from "../../core/table/xlsx.js";

import {
  createReadBinding, createWriteBinding,
  TABLE_ADVANCED_DEFAULTS,
  READ_BINDING_DEFAULTS, WRITE_BINDING_DEFAULTS
} from "../blockDefs.js";

import {
  makeDefaultWorkbook, countFilledCells, countSheets, workbookSize, fmtBytes,
  renderSheetPreviewGrid, getActiveSheetName,
  parseCSV, coerceCellValue, mergeWorkbook
} from "../workbookHelpers.js";

// ============================================================
// CSS INJECTION — Panel table
// ============================================================
const TABLE_CSS = /* css */ `
/* ============================================================
   Panel TABLE — CSS
   ============================================================ */

/* ---- Sheet preview (Workbook sub-tab) ---- */
.sheet-preview {
  border: 1px solid var(--border-1);
  border-radius: 6px;
  background: var(--bg-app);
  padding: 10px 12px;
}
.sheet-preview-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 11.5px;
  color: var(--text-3);
}
.sheet-preview-head .sp-icon { font-size: 14px; }
.sheet-preview-head .sp-name {
  font-weight: 600;
  color: var(--text-1);
  font-family: ui-monospace, monospace;
}
.sheet-preview-head .sp-meta {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 10.5px;
  color: var(--text-4);
}

.sheet-preview-grid {
  display: grid;
  gap: 1px;
  background: var(--border-1);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  overflow: hidden;
  font-size: 10.5px;
  margin-bottom: 10px;
}
.sheet-preview-grid .spc {
  background: var(--bg-panel);
  padding: 3px 5px;
  min-height: 20px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-2);
  font-family: ui-monospace, monospace;
  line-height: 14px;
}
.sheet-preview-grid .spc.hdr-cell {
  background: var(--bg-elevated);
  color: var(--text-3);
  font-weight: 600;
  text-align: center;
}
.sheet-preview-grid .spc.row-hdr {
  background: rgba(251,191,36,.08);
  color: var(--accent-amber);
  font-weight: 600;
}
.sheet-preview-grid .spc.num  { color: var(--accent-green); text-align: right; }
.sheet-preview-grid .spc.bool { color: var(--accent-amber); text-align: center; }
.sheet-preview-grid .spc.empty { color: var(--text-4); }

.sheet-preview-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  margin-top: 8px;
}
.sheet-preview-stats .stat-card {
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  padding: 6px 8px;
  text-align: center;
}
.sheet-preview-stats .stat-num {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-1);
  font-family: ui-monospace, monospace;
  line-height: 1;
}
.sheet-preview-stats .stat-lbl {
  font-size: 9.5px;
  color: var(--text-4);
  text-transform: uppercase;
  letter-spacing: .05em;
  margin-top: 3px;
}

.sheet-preview-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.sheet-preview-actions button {
  font: inherit;
  font-size: 11.5px;
  padding: 7px 10px;
  border-radius: 5px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated);
  color: var(--text-1);
  cursor: pointer;
  transition: background .12s;
}
.sheet-preview-actions button:hover { background: var(--bg-hover); }
.sheet-preview-actions button.primary {
  background: var(--accent-blue-d);
  border-color: #1d4ed8;
  color: #fff;
  font-weight: 600;
}
.sheet-preview-actions button.primary:hover { background: #1d4ed8; }
.sheet-preview-actions button.wide { grid-column: 1 / -1; }

.sheet-preview-empty {
  padding: 14px 12px;
  text-align: center;
  color: var(--text-4);
  font-size: 12px;
  border: 1px dashed var(--border-2);
  border-radius: 6px;
  background: var(--bg-app);
  line-height: 1.5;
}

/* ---- Binding section header ---- */
.binding-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.binding-section-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .06em;
  color: var(--text-3);
  padding: 4px 0;
  display: flex;
  align-items: center;
  gap: 6px;
}
.binding-section-title .cnt-badge {
  background: var(--border-1);
  color: var(--text-2);
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 8px;
  font-family: ui-monospace, monospace;
  font-weight: 700;
}

/* ---- Binding list ---- */
.binding-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.binding-item {
  border: 1px solid var(--border-1);
  border-radius: 6px;
  background: var(--bg-app);
  overflow: hidden;
  transition: border-color .15s, background .15s;
}
.binding-item:hover { border-color: var(--border-2); }
.binding-item.disabled { opacity: .5; }
.binding-item.expanded { border-color: var(--accent-blue-d); }

.binding-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  cursor: pointer;
  user-select: none;
  font-size: 12.5px;
}
.binding-head:hover { background: var(--bg-elevated); }
.binding-head .bh-toggle {
  width: 14px; height: 14px;
  cursor: pointer;
  accent-color: var(--accent-blue-d);
  flex-shrink: 0;
}
.binding-head .bh-icon {
  font-size: 13px;
  flex-shrink: 0;
}
.binding-head .bh-name {
  font-family: ui-monospace, monospace;
  font-weight: 600;
  color: var(--text-1);
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.binding-head .bh-mode {
  font-size: 10.5px;
  color: var(--text-3);
  background: var(--border-1);
  padding: 1px 6px;
  border-radius: 8px;
  flex-shrink: 0;
  font-family: ui-monospace, monospace;
}
.binding-head .bh-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}
.binding-head .bh-btn {
  background: transparent;
  border: none;
  color: var(--text-3);
  cursor: pointer;
  padding: 3px 5px;
  border-radius: 3px;
  font-size: 12px;
  line-height: 1;
}
.binding-head .bh-btn:hover { background: var(--bg-hover); color: var(--text-1); }
.binding-head .bh-btn.danger:hover { background: #7f1d1d; color: #fff; }

.binding-desc {
  padding: 0 10px 8px 42px;
  font-size: 11px;
  color: var(--text-3);
  line-height: 1.5;
  font-family: ui-monospace, monospace;
  word-break: break-word;
}
.binding-desc .arrow { color: var(--accent-blue); }
.binding-desc .kv {
  display: inline-block;
  padding: 0 4px;
  border-radius: 3px;
  background: var(--bg-elevated);
  color: var(--text-2);
}

/* ---- Binding editor ---- */
.binding-editor {
  padding: 12px;
  background: var(--bg-panel);
  border-top: 1px solid var(--border-1);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.binding-editor.hidden { display: none; }

.binding-editor .be-row {
  display: grid;
  grid-template-columns: 130px 1fr;
  gap: 8px;
  align-items: center;
}

.binding-editor .be-row > label {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: var(--text-2);
  font-weight: 600;
}
.binding-editor .be-row > label > span:first-child {
  flex-shrink: 0;
}

.binding-editor .be-row input[type=text],
.binding-editor .be-row input[type=number],
.binding-editor .be-row select,
.binding-editor .be-row textarea {
  font: inherit;
  font-size: 12px;
  padding: 5px 8px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  width: 100%;
}
.binding-editor .be-row textarea {
  font-family: ui-monospace, monospace;
  resize: vertical;
  min-height: 60px;
  line-height: 1.5;
}
.binding-editor .be-row input::placeholder,
.binding-editor .be-row textarea::placeholder {
  color: var(--text-4);
  font-style: italic;
  font-size: 11px;
}
.binding-editor .be-row input:focus,
.binding-editor .be-row select:focus,
.binding-editor .be-row textarea:focus {
  outline: none;
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}

.binding-editor .be-row.be-check {
  grid-template-columns: 130px 1fr;
}
.binding-editor .be-row.be-check > label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  font-weight: 500;
  color: var(--text-2);
  font-size: 12px;
}
.binding-editor .be-row.be-check input[type=checkbox] {
  width: 15px;
  height: 15px;
  accent-color: var(--accent-blue-d);
  cursor: pointer;
  flex-shrink: 0;
}

/* Tooltip override cho binding editor — rộng hơn form thường */
.binding-editor .pf-tip {
  width: 15px;
  height: 15px;
  font-size: 10.5px;
}
.binding-editor .pf-tip::after {
  min-width: 340px;
  max-width: 500px;
  padding: 10px 12px;
  font-size: 11.5px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
  left: 22px;
}
.binding-editor .be-row.be-check .pf-tip::after {
  left: auto;
  right: 22px;
}

.binding-editor .be-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--border-1);
  margin-top: 2px;
}
.binding-editor .be-actions button {
  font: inherit;
  font-size: 11.5px;
  padding: 6px 14px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated);
  color: var(--text-1);
  cursor: pointer;
  transition: background .12s;
}
.binding-editor .be-actions button:hover { background: var(--bg-hover); }
.binding-editor .be-actions button.primary {
  background: var(--accent-blue-d);
  border-color: #1d4ed8;
  color: #fff;
  font-weight: 600;
}
.binding-editor .be-actions button.primary:hover { background: #1d4ed8; }
.binding-editor .be-actions button.danger {
  color: var(--accent-red);
}
.binding-editor .be-actions button.danger:hover {
  background: #7f1d1d;
  color: #fff;
}

/* ---- Responsive ---- */
@media (max-width: 1200px) {
  .binding-editor .be-row { grid-template-columns: 110px 1fr; }
  .binding-editor .be-row.be-check { grid-template-columns: 110px 1fr; }
}
@media (max-width: 1000px) {
  .binding-editor .be-row { grid-template-columns: 100px 1fr; }
  .binding-editor .be-row.be-check { grid-template-columns: 100px 1fr; }
  .binding-editor .pf-tip::after {
    min-width: 280px;
    max-width: 360px;
  }
}
`;

injectCss("paw-panel-table", TABLE_CSS);

// ============================================================
// LOCAL HELPERS
// ============================================================
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ============================================================
// BINDING SUMMARY
// ============================================================
function bindingSummaryRead(rb) {
  const parts = [];
  parts.push(`Sheet "${rb.sheet}"`);
  switch (rb.mode) {
    case "cell": {
      const addrs = String(rb.addr || "").split(/[,\n;]/).map(s => s.trim()).filter(Boolean);
      parts.push(addrs.length > 1 ? `ô [${addrs.join(", ")}]` : `ô ${rb.addr || "?"}`);
      break;
    }
    case "row":      parts.push(`hàng ${rb.addr || "?"}`); break;
    case "col":      parts.push(`cột ${rb.addr || "?"}`); break;
    case "range":    parts.push(`vùng ${rb.range || "?"}`); break;
    case "dataRows": parts.push("dataRows"); break;
    case "all":      parts.push("toàn sheet"); break;
  }
  if (rb.filter) parts.push(`filter: ${rb.filter}`);
  if (rb.sortBy) parts.push(`sort ${rb.sortBy} ${rb.sortDir}`);
  if (rb.limit > 0) parts.push(`limit ${rb.limit}`);
  if (rb.columns?.length) parts.push(`cột: ${rb.columns.join(", ")}`);
  return parts.join(" · ");
}

function bindingSummaryWrite(wb) {
  const parts = [];
  parts.push(`Sheet "${wb.sheet}"`);
  switch (wb.mode) {
    case "setCell": {
      const raw = String(wb.data || "").trim();
      if (raw.startsWith("{") && raw.endsWith("}")) {
        const m = raw.match(/"([A-Z]+\d+)"/g);
        const cnt = m ? m.length : 0;
        parts.push(cnt > 1 ? `ghi ${cnt} ô rời` : cnt === 1 ? `ghi ô ${m[0].replace(/"/g, "")}` : "setCell");
      } else {
        parts.push(`setCell ${wb.addr || "?"}`);
      }
      break;
    }
    case "appendRow":  parts.push("appendRow"); break;
    case "writeRange": parts.push(`writeRange ${wb.range || "?"}`); break;
  }
  parts.push(`khi ${wb.when === "before" ? "trước" : wb.when === "after" ? "sau" : wb.when}`);
  if (wb.dryRun) parts.push("[DRY]");
  return parts.join(" · ");
}

// ============================================================
// READ BINDINGS UI
// ============================================================
function renderReadBindings(b, ctx) {
  const bindings = b.params.readBindings || [];
  const openBindings = ctx.state.openBindings;

  let html = `<div class="binding-section">
    <div class="binding-section-title">
      <span>📥 Đọc dữ liệu → biến</span>
      <span class="cnt-badge">${bindings.length}</span>
    </div>`;

  if (!bindings.length) {
    html += `<div class="binding-empty">
      <span class="big-icon">📥</span>
      Chưa có binding đọc.
      <div style="margin-top:6px; color:var(--text-3)">
        Mỗi binding = 1 phép đọc, gán kết quả vào biến.
      </div>
      <div style="margin-top:10px; font-size:11px; color:var(--text-4); text-align:left; line-height:1.6">
        <b>Ví dụ:</b><br>
        • Đọc 1 ô: <code>A1</code> → trả giá trị đơn<br>
        • Đọc nhiều ô: <code>A1, C1, G5, F10</code> → trả mảng 4 phần tử<br>
        • Đọc data rows có filter: sheet có header + filter <code>{{ row.SL > 0 }}</code>
      </div>
    </div>`;
  } else {
    html += `<div class="binding-list">`;
    for (const rb of bindings) {
      const openKey = openBindings.get(b.id);
      const isOpen = openKey?.type === "read" && openKey?.id === rb.id;
      const disClass = rb.enabled ? "" : " disabled";
      html += `<div class="binding-item${disClass}${isOpen ? " expanded" : ""}" data-binding-id="${esc(rb.id)}" data-binding-type="read">
        <div class="binding-head" data-toggle="read:${esc(rb.id)}">
          <input type="checkbox" class="bh-toggle" ${rb.enabled ? "checked" : ""} data-enable="read:${esc(rb.id)}">
          <span class="bh-icon">📥</span>
          <span class="bh-name" title="{{ ${esc(rb.as)} }}">{{ ${esc(rb.name || rb.as)} }}</span>
          <span class="bh-mode">${esc(rb.mode)}</span>
          <span class="bh-actions">
            <button class="bh-btn" data-edit="read:${esc(rb.id)}" title="Sửa">✏</button>
            <button class="bh-btn danger" data-del="read:${esc(rb.id)}" title="Xoá">🗑</button>
          </span>
        </div>
        <div class="binding-desc">${esc(bindingSummaryRead(rb))} <span class="arrow">→</span> <span class="kv">{{ ${esc(rb.as)} }}</span></div>
        <div class="binding-editor${isOpen ? "" : " hidden"}" data-editor="read:${esc(rb.id)}">
          ${isOpen ? renderReadBindingEditor(rb, b) : ""}
        </div>
      </div>`;
    }
    html += `</div>`;
  }

  html += `<button type="button" class="add-binding-btn" data-add="read">+ Thêm binding đọc</button>`;
  html += `</div>`;
  return html;
}

function renderReadBindingEditor(rb, b) {
  const mode = rb.mode || "cell";
  const isCellMode = mode === "cell";
  const isAddrVisible = isCellMode || mode === "row" || mode === "col";
  const isRange = mode === "range";

  const addrLabel = isCellMode ? "Địa chỉ ô" : mode === "row" ? "Số hàng" : mode === "col" ? "Tên cột" : "Địa chỉ";
  const addrPlaceholder = isCellMode
    ? "A1 — hoặc \"A1, C1, G5, F10\" đọc nhiều ô"
    : mode === "row" ? "3 (đọc hàng 3)"
    : mode === "col" ? "B (đọc cột B)" : "";

  const TIP = {
    name: "Tên gợi nhớ cho binding (chỉ hiển thị trong Designer).\nĐặt ngắn gọn dễ nhận biết.\nVí dụ: cònHàng, kháchVIP, tồnKho, doanhThu",
    as: "Tên biến chứa kết quả đọc.\nSau khi block chạy, biến này dùng được\ntrong biểu thức {{ }} của các step sau.\nVí dụ: đặt là cònHàng → dùng {{ cònHàng.length }}",
    sheet: "Chọn sheet trong workbook để đọc.\nChỉ hiển thị các sheet dữ liệu,\nkhông bao gồm sheet 'ℹ️ Hướng dẫn'.",
    mode: "Cách đọc dữ liệu:\n• Ô — đọc 1 hoặc nhiều ô rời\n• Hàng — đọc cả hàng (VD: hàng 3)\n• Cột — đọc cả cột (VD: cột B)\n• Vùng — đọc vùng chữ nhật (A1:C10)\n• Data rows — mảng object, cần header\n• Toàn sheet — đọc hết mọi ô có dữ liệu",
    addr_cell: "Địa chỉ ô cần đọc.\n• 1 ô: A1 → trả về 1 giá trị đơn\n• Nhiều ô: A1, C1, G5, F10 → trả mảng\nDùng dấu phẩy phân cách các địa chỉ.",
    addr_row: "Số hàng cần đọc (bắt đầu từ 1).\nVí dụ: 3 → trả về mảng giá trị của hàng 3.\nĐộ dài mảng = số cột của sheet.",
    addr_col: "Tên cột cần đọc (A, B, C, ...).\nVí dụ: B → trả về mảng giá trị của cột B.\nĐộ dài mảng = số hàng của sheet.",
    range: "Vùng ô chữ nhật dạng \"A1:C10\".\nBao gồm ô góc trên-trái và góc dưới-phải.\nKết quả là mảng 2D (mảng của các hàng).\nVí dụ: A1:D50 đọc 50 hàng × 4 cột.",
    filter: "Điều kiện lọc chạy trên MỖI DÒNG.\nBiến 'row' đại diện dòng hiện tại.\nTrả về true/false — true để giữ lại.\n\nVí dụ:\n• {{ row.SL > 0 }}\n• {{ row['Giá'] < 500000 }}\n• {{ row.SL > 0 && row['Giá'] < 500000 }}\n\nĐể trống = không lọc.",
    sortBy: "Tên cột hoặc ký tự cột để sắp xếp.\nCó thể dùng tên header (nếu hasHeader):\n• SL, Giá, Tên\nHoặc ký tự cột:\n• A, B, C\n\nĐể trống = giữ nguyên thứ tự gốc.",
    sortDir: "Hướng sắp xếp:\n• Tăng dần (A→Z, 1→9)\n• Giảm dần (Z→A, 9→1)",
    limit: "Giới hạn số dòng lấy ra (sau filter + sort).\n0 = không giới hạn.\nVí dụ: 100 → chỉ lấy 100 dòng đầu.",
    columns: "Chọn chỉ giữ lại các cột này.\nCHỈ dùng khi Kiểu đọc = Data rows.\nNhập tên các cột cách nhau dấu phẩy.\nVí dụ: SKU, Tên, SL, Giá\nĐể trống = giữ tất cả cột."
  };

  const addrTipKey = isCellMode ? "addr_cell" : mode === "row" ? "addr_row" : mode === "col" ? "addr_col" : "range";
  const addrTip = TIP[addrTipKey] || "";

  return `
    <div class="be-row">
      <label>
        <span>Tên binding</span>
        <span class="pf-tip" data-tip="${esc(TIP.name)}">?</span>
      </label>
      <input type="text" data-rb-field="name" value="${esc(rb.name || "")}" placeholder="cònHàng">
    </div>
    <div class="be-row">
      <label>
        <span>Biến nhận *</span>
        <span class="pf-tip" data-tip="${esc(TIP.as)}">?</span>
      </label>
      <input type="text" data-rb-field="as" value="${esc(rb.as || "")}" placeholder="cònHàng">
    </div>
    <div class="be-row">
      <label>
        <span>Sheet</span>
        <span class="pf-tip" data-tip="${esc(TIP.sheet)}">?</span>
      </label>
      <select data-rb-field="sheet">
        ${(b.params.workbook?.sheets || []).filter(s => !s.isDoc).map(s =>
          `<option value="${esc(s.name)}" ${rb.sheet === s.name ? "selected" : ""}>${esc(s.name)}</option>`
        ).join("")}
      </select>
    </div>
    <div class="be-row">
      <label>
        <span>Kiểu đọc</span>
        <span class="pf-tip" data-tip="${esc(TIP.mode)}">?</span>
      </label>
      <select data-rb-field="mode">
        <option value="cell"     ${isCellMode             ? "selected" : ""}>Ô (1 hoặc nhiều ô)</option>
        <option value="row"      ${mode === "row"         ? "selected" : ""}>Hàng</option>
        <option value="col"      ${mode === "col"         ? "selected" : ""}>Cột</option>
        <option value="range"    ${isRange                ? "selected" : ""}>Vùng chữ nhật</option>
        <option value="dataRows" ${mode === "dataRows"    ? "selected" : ""}>Data rows (có header)</option>
        <option value="all"      ${mode === "all"         ? "selected" : ""}>Toàn sheet</option>
      </select>
    </div>
    <div class="be-row" data-rb-row="addr" ${isAddrVisible ? "" : 'style="display:none"'}>
      <label>
        <span>${addrLabel}</span>
        <span class="pf-tip" data-tip="${esc(addrTip)}">?</span>
      </label>
      <input type="text" data-rb-field="addr" value="${esc(rb.addr || "")}" placeholder="${esc(addrPlaceholder)}">
    </div>
    <div class="be-row" data-rb-row="range" ${isRange ? "" : 'style="display:none"'}>
      <label>
        <span>Vùng</span>
        <span class="pf-tip" data-tip="${esc(TIP.range)}">?</span>
      </label>
      <input type="text" data-rb-field="range" value="${esc(rb.range || "")}" placeholder="A1:D50">
    </div>
    <div class="be-row">
      <label>
        <span>Filter</span>
        <span class="pf-tip" data-tip="${esc(TIP.filter)}">?</span>
      </label>
      <input type="text" data-rb-field="filter" value="${esc(rb.filter || "")}" placeholder="{{ row.SL > 0 }}">
    </div>
    <div class="be-row">
      <label>
        <span>Sort theo</span>
        <span class="pf-tip" data-tip="${esc(TIP.sortBy)}">?</span>
      </label>
      <input type="text" data-rb-field="sortBy" value="${esc(rb.sortBy || "")}" placeholder="SL hoặc Giá">
    </div>
    <div class="be-row">
      <label>
        <span>Hướng sort</span>
        <span class="pf-tip" data-tip="${esc(TIP.sortDir)}">?</span>
      </label>
      <select data-rb-field="sortDir">
        <option value="asc"  ${rb.sortDir === "asc"  ? "selected" : ""}>Tăng dần (A→Z, 1→9)</option>
        <option value="desc" ${rb.sortDir === "desc" ? "selected" : ""}>Giảm dần (Z→A, 9→1)</option>
      </select>
    </div>
    <div class="be-row">
      <label>
        <span>Giới hạn</span>
        <span class="pf-tip" data-tip="${esc(TIP.limit)}">?</span>
      </label>
      <input type="number" data-rb-field="limit" value="${rb.limit || 0}" min="0" placeholder="100 (0 = không giới hạn)">
    </div>
    <div class="be-row">
      <label>
        <span>Chọn cột</span>
        <span class="pf-tip" data-tip="${esc(TIP.columns)}">?</span>
      </label>
      <input type="text" data-rb-field="columns" value="${esc((rb.columns || []).join(", "))}" placeholder="SKU, Tên, SL, Giá">
    </div>
    <div class="be-row be-check">
      <label><input type="checkbox" data-rb-field="enabled" ${rb.enabled ? "checked" : ""}> Kích hoạt binding</label>
    </div>
    <div class="be-actions">
      <button type="button" class="danger" data-rb-cancel>Huỷ</button>
      <button type="button" class="primary" data-rb-save>Lưu binding</button>
    </div>
  `;
}

// ============================================================
// WRITE BINDINGS UI
// ============================================================
function renderWriteBindings(b, ctx) {
  const bindings = b.params.writeBindings || [];
  const openBindings = ctx.state.openBindings;

  let html = `<div class="binding-section">
    <div class="binding-section-title">
      <span>📤 Ghi dữ liệu vào bảng tính</span>
      <span class="cnt-badge">${bindings.length}</span>
    </div>`;

  if (!bindings.length) {
    html += `<div class="binding-empty">
      <span class="big-icon">📤</span>
      Chưa có binding ghi.
      <div style="margin-top:6px; color:var(--text-3)">
        Mỗi binding = 1 phép ghi, chạy trước/sau khi block chạy.
      </div>
      <div style="margin-top:10px; font-size:11px; color:var(--text-4); text-align:left; line-height:1.6">
        <b>Ví dụ:</b><br>
        • Ghi 1 ô: <code>A1 = {{ user }}</code><br>
        • Ghi nhiều ô rời: <code>{"A1": {{ten}}, "C1": {{sl}}, "G5": {{giá}}}</code><br>
        • Ghi liền kề: <code>writeRange A1:C1 = [[v1, v2, v3]]</code>
      </div>
    </div>`;
  } else {
    html += `<div class="binding-list">`;
    for (const wb of bindings) {
      const openKey = openBindings.get(b.id);
      const isOpen = openKey?.type === "write" && openKey?.id === wb.id;
      const disClass = wb.enabled ? "" : " disabled";
      html += `<div class="binding-item${disClass}${isOpen ? " expanded" : ""}" data-binding-id="${esc(wb.id)}" data-binding-type="write">
        <div class="binding-head" data-toggle="write:${esc(wb.id)}">
          <input type="checkbox" class="bh-toggle" ${wb.enabled ? "checked" : ""} data-enable="write:${esc(wb.id)}">
          <span class="bh-icon">📤</span>
          <span class="bh-name">${esc(wb.name || wb.mode)}</span>
          <span class="bh-mode">${esc(wb.mode)}</span>
          <span class="bh-actions">
            <button class="bh-btn" data-edit="write:${esc(wb.id)}" title="Sửa">✏</button>
            <button class="bh-btn danger" data-del="write:${esc(wb.id)}" title="Xoá">🗑</button>
          </span>
        </div>
        <div class="binding-desc">${esc(bindingSummaryWrite(wb))}</div>
        <div class="binding-editor${isOpen ? "" : " hidden"}" data-editor="write:${esc(wb.id)}">
          ${isOpen ? renderWriteBindingEditor(wb, b) : ""}
        </div>
      </div>`;
    }
    html += `</div>`;
  }

  html += `<button type="button" class="add-binding-btn" data-add="write">+ Thêm binding ghi</button>`;
  html += `</div>`;
  return html;
}

function renderWriteBindingEditor(wb, b) {
  const mode = wb.mode || "setCell";
  const isSetCell = mode === "setCell";
  const isWriteRange = mode === "writeRange";

  const placeholders = {
    setCell: "100 — hoặc {\"B2\": {{doanhThu}}, \"E2\": {{sốĐơn}}}",
    appendRow: "[{{ now() }}, \"Login OK\", {{ username }}]",
    writeRange: "[[\"SKU\",\"SL\",\"Giá\"], [\"A-001\",10,50000]]"
  };

  const defaultData = {
    setCell: "B2 = 100",
    appendRow: "[{{ now() }}, \"Login OK\", {{ username }}]",
    writeRange: "[[\"SKU\",\"SL\",\"Giá\"], [\"A-001\",10,50000]]"
  };

  const currentData = wb.data != null && wb.data !== "[]" ? wb.data : defaultData[mode];

  const TIP = {
    name: "Tên gợi nhớ cho binding (chỉ hiển thị trong Designer).\nVí dụ: ghiTổng, logEntry, cậpNhậtKho",
    sheet: "Chọn sheet trong workbook để ghi.\nChỉ hiển thị các sheet dữ liệu,\nkhông bao gồm sheet 'ℹ️ Hướng dẫn'.",
    mode: "Cách ghi dữ liệu:\n• Ô — ghi 1 hoặc nhiều ô rời\n• Thêm dòng — ghi 1 dòng mới ở cuối sheet\n• Vùng chữ nhật — ghi cả vùng liền kề",
    addr: "Địa chỉ ô khi ghi 1 ô đơn.\nVí dụ: A1, B10, D5\n\nNếu Dữ liệu là object {\"A1\": ...}\nthì để trống ô này — địa chỉ\nsẽ lấy từ keys của object.",
    range: "Vùng chữ nhật cần ghi, dạng \"A1:C10\".\nSố hàng × số cột của Dữ liệu\nphải khớp với kích thước vùng.\nVí dụ: A1:C2 ghi 2 hàng × 3 cột.",
    data_setCell: "Dữ liệu để ghi. Có 3 cách:\n\n① Ghi 1 ô — inline:\n   \"A1 = 100\"  (addr lấy từ data)\n   hoặc \"A1 = {{ biến }}\"\n\n② Ghi 1 ô — addr riêng:\n   Chỉ gõ: \"100\" (số) vào ô này\n   → điền addr vào field \"Địa chỉ ô\"\n\n③ Ghi nhiều ô rời (object JSON):\n   {\"B2\": {{doanhThu}}, \"E2\": {{sốĐơn}},\n    \"H2\": {{kháchVIP}}, \"K2\": {{ngày}}}\n   → Để trống \"Địa chỉ ô\"\n\nHỗ trợ: số, chuỗi, bool, {{ biến }}, = công thức.\nInline range: \"A1:C2 = [[...], [...]]\"",
    data_appendRow: "Dữ liệu là array 1 chiều — mỗi phần tử = 1 ô.\nGhi vào dòng trống kế tiếp, liền kề nhau.\n\nVí dụ:\n[{{ now() }}, \"Login OK\", {{ username }}]\n→ ghi 3 ô liền kề vào dòng mới.\n\nHỗ trợ: số, chuỗi, bool, {{ biến }}.",
    data_writeRange: "Dữ liệu là array 2D (mảng của các hàng).\nMỗi hàng là 1 array con.\n\n── Cách 1: array thuần ──\n[[\"SKU\",\"SL\",\"Giá\"], [\"A-001\",10,50000]]\n→ ghi 2 hàng × 3 cột.\nSố cột phải khớp với Vùng đã khai báo.\n\n── Cách 2: inline range ──\n\"A1:C2 = [[...], [...]]\"\n→ addr lấy từ data, không cần điền field Vùng.\n\n── Cách 3: JSON string ──\n'[[1,2],[3,4]]' (chuỗi JSON) → tự parse",
    when: "Thời điểm chạy binding:\n\n• Trước khi block chạy:\n  Ghi timestamp, header trước xử lý.\n\n• Sau khi block chạy:\n  Ghi kết quả tính toán của flow.\n\n• Sau khi thành công:\n  Chỉ ghi nếu block không có lỗi,\nbỏ qua nếu có exception.",
    dryRun: "Bật để chạy thử — binding sẽ log dự kiến\nnhưng KHÔNG ghi thật vào workbook.\nDùng để test trước khi chạy production."
  };

  const dataTipKey = mode === "setCell" ? "data_setCell" : mode === "appendRow" ? "data_appendRow" : "data_writeRange";
  const dataTip = TIP[dataTipKey];

  return `
    <div class="be-row">
      <label>
        <span>Tên binding</span>
        <span class="pf-tip" data-tip="${esc(TIP.name)}">?</span>
      </label>
      <input type="text" data-wb-field="name" value="${esc(wb.name || "")}" placeholder="ghiTổng">
    </div>
    <div class="be-row">
      <label>
        <span>Sheet</span>
        <span class="pf-tip" data-tip="${esc(TIP.sheet)}">?</span>
      </label>
      <select data-wb-field="sheet">
        ${(b.params.workbook?.sheets || []).filter(s => !s.isDoc).map(s =>
          `<option value="${esc(s.name)}" ${wb.sheet === s.name ? "selected" : ""}>${esc(s.name)}</option>`
        ).join("")}
      </select>
    </div>
    <div class="be-row">
      <label>
        <span>Kiểu ghi</span>
        <span class="pf-tip" data-tip="${esc(TIP.mode)}">?</span>
      </label>
      <select data-wb-field="mode">
        <option value="setCell"    ${isSetCell              ? "selected" : ""}>Ô (1 hoặc nhiều ô rời)</option>
        <option value="appendRow"  ${mode === "appendRow"   ? "selected" : ""}>Thêm dòng (appendRow)</option>
        <option value="writeRange" ${isWriteRange           ? "selected" : ""}>Vùng chữ nhật (writeRange)</option>
      </select>
    </div>
    <div class="be-row" data-wb-row="addr" ${isSetCell ? "" : 'style="display:none"'}>
      <label>
        <span>Địa chỉ ô</span>
        <span class="pf-tip" data-tip="${esc(TIP.addr)}">?</span>
      </label>
      <input type="text" data-wb-field="addr" value="${esc(wb.addr || "")}" placeholder="B10">
    </div>
    <div class="be-row" data-wb-row="range" ${isWriteRange ? "" : 'style="display:none"'}>
      <label>
        <span>Vùng</span>
        <span class="pf-tip" data-tip="${esc(TIP.range)}">?</span>
      </label>
      <input type="text" data-wb-field="range" value="${esc(wb.range || "")}" placeholder="A1:C10">
    </div>
    <div class="be-row">
      <label>
        <span>Dữ liệu</span>
        <span class="pf-tip" data-tip="${esc(dataTip)}">?</span>
      </label>
      <textarea data-wb-field="data" rows="4" data-mode-hint="${esc(mode)}" placeholder="${esc(placeholders[mode])}">${esc(currentData)}</textarea>
    </div>
    <div class="be-row">
      <label>
        <span>Thời điểm</span>
        <span class="pf-tip" data-tip="${esc(TIP.when)}">?</span>
      </label>
      <select data-wb-field="when">
        <option value="before"     ${wb.when === "before"     ? "selected" : ""}>Trước khi block chạy</option>
        <option value="after"      ${wb.when === "after"      ? "selected" : ""}>Sau khi block chạy</option>
        <option value="on-success" ${wb.when === "on-success" ? "selected" : ""}>Sau khi chạy thành công</option>
      </select>
    </div>
    <div class="be-row be-check">
      <label>
        <input type="checkbox" data-wb-field="dryRun" ${wb.dryRun ? "checked" : ""}>
        Dry-run (không ghi thật)
        <span class="pf-tip" data-tip="${esc(TIP.dryRun)}">?</span>
      </label>
    </div>
    <div class="be-row be-check">
      <label><input type="checkbox" data-wb-field="enabled" ${wb.enabled ? "checked" : ""}> Kích hoạt binding</label>
    </div>
    <div class="be-actions">
      <button type="button" class="danger" data-wb-cancel>Huỷ</button>
      <button type="button" class="primary" data-wb-save>Lưu binding</button>
    </div>
  `;
}

// ============================================================
// ADVANCED SUB-TAB
// ============================================================
function renderAdvancedTab(b) {
  const a = { ...TABLE_ADVANCED_DEFAULTS, ...(b.params.advanced || {}) };
  return `<div class="adv-section">
    <div class="adv-title">⚡ Runtime</div>
    <label class="adv-check">
      <input type="checkbox" data-adv="snapshotAtStart" ${a.snapshotAtStart ? "checked" : ""}>
      Snapshot khi bắt đầu
      <span class="adv-hint">(cho phép rollback)</span>
    </label>
    <label class="adv-check">
      <input type="checkbox" data-adv="syncAfterRun" ${a.syncAfterRun ? "checked" : ""}>
      Tự động lưu scenario sau khi chạy
      <span class="adv-hint">(nếu workbook thay đổi)</span>
    </label>
    <label class="adv-check">
      <input type="checkbox" data-adv="dryRunAll" ${a.dryRunAll ? "checked" : ""}>
      Dry-run toàn bộ
      <span class="adv-hint">(không ghi thật)</span>
    </label>
  </div>

  <div class="adv-section">
    <div class="adv-title">⚠️ Xử lý lỗi</div>
    <label class="adv-check">
      <input type="checkbox" data-adv="strictWrite" ${a.strictWrite ? "checked" : ""}>
      Strict write (throw khi binding ghi lỗi)
      <span class="adv-hint">(tắt = skip lỗi, giữ phần đã ghi)</span>
    </label>
  </div>

  <div class="adv-section">
    <div class="adv-title">📋 Giới hạn</div>
    <div class="adv-row">
      <label>Số ô tối đa</label>
      <input type="number" data-adv="maxCells" value="${a.maxCells}" min="100" step="100">
    </div>
    <div class="adv-row">
      <label>Timeout (ms)</label>
      <input type="number" data-adv="timeoutMs" value="${a.timeoutMs}" min="0" step="1000">
    </div>
  </div>

  <div class="adv-section">
    <div class="adv-title">📊 Logging</div>
    <label class="adv-check">
      <input type="checkbox" data-adv="logReads" ${a.logReads ? "checked" : ""}>
      Log mỗi lần đọc
    </label>
    <label class="adv-check">
      <input type="checkbox" data-adv="logWrites" ${a.logWrites ? "checked" : ""}>
      Log mỗi lần ghi
    </label>
    <label class="adv-check">
      <input type="checkbox" data-adv="logReadValues" ${a.logReadValues ? "checked" : ""}>
      Log giá trị đọc (verbose)
    </label>
    <label class="adv-check">
      <input type="checkbox" data-adv="logWriteValues" ${a.logWriteValues ? "checked" : ""}>
      Log giá trị ghi (verbose)
    </label>
  </div>

  <div class="adv-section">
    <div class="adv-title">🧪 Test</div>
    <div class="adv-actions">
      <button type="button" data-adv-action="run-dry" class="primary">▶ Chạy thử (dry-run)</button>
      <button type="button" data-adv-action="copy-json">📋 Copy JSON</button>
    </div>
  </div>`;
}

// ============================================================
// TABLE PANEL — SUB-TABS
// ============================================================
function getTableSubtab(b, ctx) {
  return ctx.state.tableSubtabs.get(b.id) || "workbook";
}

function renderTablePanel(b, ctx) {
  const active = getTableSubtab(b, ctx);
  const reads = (b.params.readBindings || []).length;
  const writes = (b.params.writeBindings || []).length;
  const wb = b.params.workbook || makeDefaultWorkbook();
  const sheetCount = countSheets(wb);
  const totalCells = countFilledCells(wb);

  const tabs = [
    { key: "workbook", icon: "📖", label: "Workbook" },
    { key: "read",     icon: "📥", label: "Đọc",  badge: reads },
    { key: "write",    icon: "📤", label: "Ghi",  badge: writes },
    { key: "advanced", icon: "⚙️", label: "Nâng cao" }
  ];

  let html = `<div class="subtabs">
    ${tabs.map(t => `
      <button type="button" class="subtab${active === t.key ? " active" : ""}" data-subtab="${t.key}">
        <span>${t.icon}</span>
        <span>${t.label}</span>
        ${t.badge > 0 ? `<span class="subtab-badge">${t.badge}</span>` : ""}
      </button>
    `).join("")}
  </div>`;

  if (active === "workbook")      html += renderWorkbookSubtab(b, wb, sheetCount, totalCells);
  else if (active === "read")     html += renderReadBindings(b, ctx);
  else if (active === "write")    html += renderWriteBindings(b, ctx);
  else if (active === "advanced") html += renderAdvancedTab(b);

  return html;
}

function renderWorkbookSubtab(b, wb, sheetCount, totalCells) {
  if (!wb || !Array.isArray(wb.sheets) || !wb.sheets.length) {
    return `<div class="sheet-preview-empty">
      Chưa có bảng tính.
      <div class="sheet-preview-actions" style="margin-top:10px">
        <button type="button" class="sheet-open-btn primary">📊 Tạo bảng tính</button>
      </div>
    </div>`;
  }

  const active = wb.sheets.find(s => s.name === wb.activeSheet && !s.isDoc)
              || wb.sheets.find(s => !s.isDoc)
              || wb.sheets[0];
  const dims = `${active.rows || 0}×${active.cols || 0}`;
  const size = workbookSize(wb);
  const activeCellCount = Object.keys(active.cells || {}).length;

  return `<div class="sheet-preview">
    <div class="sheet-preview-head">
      <span class="sp-icon">📊</span>
      <span class="sp-name">${esc(active.name || "Sheet1")}</span>
      <span class="sp-meta">${sheetCount} sheet · ${dims} · ${activeCellCount} ô</span>
    </div>
    ${renderSheetPreviewGrid(active)}
    <div class="sheet-preview-stats">
      <div class="stat-card"><div class="stat-num">${sheetCount}</div><div class="stat-lbl">Sheet</div></div>
      <div class="stat-card"><div class="stat-num">${totalCells}</div><div class="stat-lbl">Ô</div></div>
      <div class="stat-card"><div class="stat-num">${fmtBytes(size)}</div><div class="stat-lbl">Dung lượng</div></div>
    </div>
    <div class="sheet-preview-actions" style="margin-top:10px">
      <button type="button" class="sheet-open-btn primary wide">📊 Mở bảng tính</button>
      <button type="button" class="sheet-import-btn" data-import="xlsx">📥 Import</button>
      <button type="button" class="sheet-export-btn" data-export="xlsx">📤 Export</button>
      <button type="button" class="sheet-reset-btn wide">↺ Reset workbook</button>
    </div>
  </div>`;
}

// ============================================================
// BINDING EDITOR COLLECT
// ============================================================
function collectReadBindingFromEditor(editorEl, existing) {
  const get = (key) => {
    const el = editorEl.querySelector(`[data-rb-field="${key}"]`);
    if (!el) return undefined;
    if (el.type === "checkbox") return el.checked;
    if (el.type === "number") return Number(el.value) || 0;
    return el.value;
  };
  const columnsRaw = get("columns") || "";
  const columns = columnsRaw ? columnsRaw.split(",").map(s => s.trim()).filter(Boolean) : [];
  return {
    ...existing,
    name: String(get("name") || "").trim() || existing.name,
    as: String(get("as") || "").trim() || existing.as,
    sheet: String(get("sheet") || "Sheet1"),
    mode: String(get("mode") || "cell"),
    addr: String(get("addr") || ""),
    range: String(get("range") || ""),
    filter: String(get("filter") || ""),
    sortBy: String(get("sortBy") || ""),
    sortDir: String(get("sortDir") || "asc"),
    limit: Math.max(0, Number(get("limit")) || 0),
    columns,
    enabled: !!get("enabled")
  };
}

function collectWriteBindingFromEditor(editorEl, existing) {
  const get = (key) => {
    const el = editorEl.querySelector(`[data-wb-field="${key}"]`);
    if (!el) return undefined;
    if (el.type === "checkbox") return el.checked;
    return el.value;
  };
  return {
    ...existing,
    name: String(get("name") || "").trim() || existing.name,
    sheet: String(get("sheet") || "Sheet1"),
    mode: String(get("mode") || "setCell"),
    addr: String(get("addr") || ""),
    range: String(get("range") || ""),
    data: String(get("data") || "[]"),
    when: String(get("when") || "after"),
    dryRun: !!get("dryRun"),
    enabled: !!get("enabled")
  };
}

// ============================================================
// BIND TABLE PANEL EVENTS
// ============================================================
function bindTablePanel(b, ctx) {
  const root = $("pdFields");
  if (!root) return;

  const { state, pushUndo, renderPanel, renderTable, setMasterStatus,
          toastOk, toastInfo } = ctx;

  root.querySelectorAll(".subtab").forEach(btn => {
    btn.addEventListener("click", () => {
      state.tableSubtabs.set(b.id, btn.dataset.subtab);
      renderPanel();
    });
  });

  root.querySelectorAll(".sheet-open-btn").forEach(btn => {
    btn.addEventListener("click", (e) => { e.preventDefault(); openSheetEditor(b.id, ctx); });
  });
  root.querySelectorAll(".sheet-reset-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (!confirm("Reset bảng tính về trạng thái trống?")) return;
      pushUndo();
      b.params.workbook = makeDefaultWorkbook();
      b.params.readBindings = [];
      b.params.writeBindings = [];
      renderPanel();
      renderTable();
      setMasterStatus("info", "Đã reset bảng tính");
      toastInfo("Đã reset", "Workbook đã về trạng thái trống");
    });
  });
  root.querySelectorAll(".sheet-import-btn").forEach(btn => {
    btn.addEventListener("click", (e) => { e.preventDefault(); openImportDialog(b, ctx); });
  });
  root.querySelectorAll(".sheet-export-btn").forEach(btn => {
    btn.addEventListener("click", (e) => { e.preventDefault(); openExportDialog(b, ctx); });
  });

  root.querySelectorAll("[data-toggle]").forEach(el => {
    el.addEventListener("click", (e) => {
      if (e.target.closest("input, button")) return;
      const [type, id] = el.dataset.toggle.split(":");
      const cur = state.openBindings.get(b.id);
      if (cur && cur.type === type && cur.id === id) state.openBindings.delete(b.id);
      else state.openBindings.set(b.id, { type, id });
      renderPanel();
    });
  });
  root.querySelectorAll("[data-enable]").forEach(cb => {
    cb.addEventListener("change", (e) => {
      e.stopPropagation();
      const [type, id] = cb.dataset.enable.split(":");
      const list = type === "read" ? b.params.readBindings : b.params.writeBindings;
      const target = list.find(x => x.id === id);
      if (!target) return;
      pushUndo();
      target.enabled = cb.checked;
      renderTable();
    });
  });
  root.querySelectorAll("[data-edit]").forEach(el => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const [type, id] = el.dataset.edit.split(":");
      const cur = state.openBindings.get(b.id);
      if (cur && cur.type === type && cur.id === id) state.openBindings.delete(b.id);
      else state.openBindings.set(b.id, { type, id });
      renderPanel();
    });
  });
  root.querySelectorAll("[data-del]").forEach(el => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const [type, id] = el.dataset.del.split(":");
      if (!confirm("Xoá binding này?")) return;
      pushUndo();
      if (type === "read") b.params.readBindings = (b.params.readBindings || []).filter(x => x.id !== id);
      else b.params.writeBindings = (b.params.writeBindings || []).filter(x => x.id !== id);
      state.openBindings.delete(b.id);
      renderPanel();
      renderTable();
      setMasterStatus("info", "Đã xoá binding");
    });
  });
  root.querySelectorAll("[data-add]").forEach(el => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const type = el.dataset.add;
      pushUndo();
      if (type === "read") {
        const rb = createReadBinding({ sheet: getActiveSheetName(b) });
        b.params.readBindings = [...(b.params.readBindings || []), rb];
        state.openBindings.set(b.id, { type: "read", id: rb.id });
      } else {
        const wb = createWriteBinding({ sheet: getActiveSheetName(b) });
        b.params.writeBindings = [...(b.params.writeBindings || []), wb];
        state.openBindings.set(b.id, { type: "write", id: wb.id });
      }
      renderPanel();
      renderTable();
      setMasterStatus("info", "Đã thêm binding mới");
    });
  });

  // Read editor
  root.querySelectorAll('[data-editor^="read:"]').forEach(editorEl => {
    const rbId = editorEl.dataset.editor.split(":")[1];
    const rb = (b.params.readBindings || []).find(x => x.id === rbId);
    if (!rb) return;

    const modeSel = editorEl.querySelector('[data-rb-field="mode"]');
    if (modeSel) {
      modeSel.addEventListener("change", () => {
        const mode = modeSel.value;
        const addrRow = editorEl.querySelector('[data-rb-row="addr"]');
        const rangeRow = editorEl.querySelector('[data-rb-row="range"]');
        const showAddr = ["cell", "row", "col"].includes(mode);
        const showRange = mode === "range";
        if (addrRow) addrRow.style.display = showAddr ? "" : "none";
        if (rangeRow) rangeRow.style.display = showRange ? "" : "none";

        const addrInput = editorEl.querySelector('[data-rb-field="addr"]');
        const addrLabel = addrRow?.querySelector("label > span:first-child");
        if (mode === "cell") {
          if (addrInput) addrInput.placeholder = 'A1 — hoặc "A1, C1, G5, F10" đọc nhiều ô';
          if (addrLabel) addrLabel.textContent = "Địa chỉ ô";
        } else if (mode === "row") {
          if (addrInput) addrInput.placeholder = "3 (đọc hàng 3)";
          if (addrLabel) addrLabel.textContent = "Số hàng";
        } else if (mode === "col") {
          if (addrInput) addrInput.placeholder = "B (đọc cột B)";
          if (addrLabel) addrLabel.textContent = "Tên cột";
        }
      });
    }

    const saveBtn = editorEl.querySelector("[data-rb-save]");
    if (saveBtn) {
      saveBtn.addEventListener("click", () => {
        pushUndo();
        const updated = collectReadBindingFromEditor(editorEl, rb);
        const idx = b.params.readBindings.findIndex(x => x.id === rbId);
        if (idx >= 0) b.params.readBindings[idx] = updated;
        state.openBindings.delete(b.id);
        renderPanel();
        renderTable();
        setMasterStatus("ok", `Đã lưu read binding "${updated.name}"`);
        toastOk("Đã lưu binding", `Read: ${updated.name}`);
      });
    }
    const cancelBtn = editorEl.querySelector("[data-rb-cancel]");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        state.openBindings.delete(b.id);
        renderPanel();
      });
    }
  });

  // Write editor
  root.querySelectorAll('[data-editor^="write:"]').forEach(editorEl => {
    const wbId = editorEl.dataset.editor.split(":")[1];
    const wb = (b.params.writeBindings || []).find(x => x.id === wbId);
    if (!wb) return;

    const modeSel = editorEl.querySelector('[data-wb-field="mode"]');
    if (modeSel) {
      modeSel.addEventListener("change", () => {
        const mode = modeSel.value;
        const addrRow = editorEl.querySelector('[data-wb-row="addr"]');
        const rangeRow = editorEl.querySelector('[data-wb-row="range"]');
        if (addrRow) addrRow.style.display = mode === "setCell" ? "" : "none";
        if (rangeRow) rangeRow.style.display = mode === "writeRange" ? "" : "none";

        const dataArea = editorEl.querySelector('[data-wb-field="data"]');
        if (dataArea) {
          if (mode === "setCell") {
            dataArea.placeholder = '100 — hoặc {"B2": {{doanhThu}}, "E2": {{sốĐơn}}}';
          } else if (mode === "writeRange") {
            dataArea.placeholder = '[["SKU","SL","Giá"], ["A-001",10,50000]]';
          } else {
            dataArea.placeholder = '[{{ now() }}, "Login OK", {{ username }}]';
          }
        }
      });
    }

    const saveBtn = editorEl.querySelector("[data-wb-save]");
    if (saveBtn) {
      saveBtn.addEventListener("click", () => {
        pushUndo();
        const updated = collectWriteBindingFromEditor(editorEl, wb);
        const idx = b.params.writeBindings.findIndex(x => x.id === wbId);
        if (idx >= 0) b.params.writeBindings[idx] = updated;
        state.openBindings.delete(b.id);
        renderPanel();
        renderTable();
        setMasterStatus("ok", `Đã lưu write binding "${updated.name}"`);
        toastOk("Đã lưu binding", `Write: ${updated.name}`);
      });
    }
    const cancelBtn = editorEl.querySelector("[data-wb-cancel]");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        state.openBindings.delete(b.id);
        renderPanel();
      });
    }
  });

  // Advanced
  root.querySelectorAll("[data-adv]").forEach(el => {
    const commit = () => {
      if (!b.params.advanced) b.params.advanced = { ...TABLE_ADVANCED_DEFAULTS };
      const key = el.dataset.adv;
      if (el.type === "checkbox") b.params.advanced[key] = el.checked;
      else if (el.type === "number") b.params.advanced[key] = Number(el.value) || 0;
      else b.params.advanced[key] = el.value;
    };
    el.addEventListener("change", commit);
  });

  root.querySelectorAll('[data-adv-action]').forEach(btn => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.advAction;
      if (action === "copy-json") {
        try {
          const json = JSON.stringify(b.params.workbook || {}, null, 2);
          navigator.clipboard.writeText(json).then(
            () => {
              setMasterStatus("ok", "Đã copy JSON workbook");
              toastOk("Đã copy", "JSON workbook");
            },
            () => setMasterStatus("error", "Không copy được")
          );
        } catch (e) {
          setMasterStatus("error", "Lỗi: " + e.message);
        }
      } else if (action === "run-dry") {
        setMasterStatus("info", "Chạy dry-run — xem log");
        const sc = {
          $schema: "penautoweb/1.0", tool: "PenAutoWeb",
          id: "__dryrun__." + Date.now(),
          name: "Dry-run block table",
          version: "1.0.0",
          inputs: ctx.state.meta.inputs || {},
          steps: [{
            type: "table",
            as: b.params.as || "tbl",
            workbook: b.params.workbook,
            readBindings: (b.params.readBindings || []).map(x => ({ ...x })),
            writeBindings: (b.params.writeBindings || []).map(x => ({ ...x, dryRun: true })),
            advanced: { ...(b.params.advanced || {}), dryRunAll: true },
            __blockId: b.id
          }]
        };
        const payload = { type: MSG.RUN_INLINE, scenario: sc, inputs: sc.inputs };
        if (ctx.state.targetTabId) payload.tabId = ctx.state.targetTabId;
        ctx.send(payload).then(r => {
          if (r.ok) {
            setMasterStatus("ok", "Dry-run: " + r.flowId);
            toastOk("Dry-run đã chạy", "Xem log để biết kết quả");
          } else {
            setMasterStatus("error", "Dry-run lỗi: " + r.error);
            ctx.toastErr("Dry-run lỗi", r.error);
          }
        });
      }
    });
  });
}

// ============================================================
// IMPORT
// ============================================================
async function openImportDialog(b, ctx) {
  const choice = prompt(
    `📥 Import dữ liệu vào bảng tính\n\n` +
    `1. Import file Excel (.xlsx) từ máy\n` +
    `2. Paste từ clipboard (TSV / CSV)\n` +
    `3. Chọn file CSV/TSV từ storage\n` +
    `4. Mở Sheet IDE để chỉnh sửa trực tiếp\n\n` +
    `Nhập 1-4:`,
    "1"
  );
  if (!choice) return;

  if (choice === "1") {
    await importXLSXToBlock(b, ctx);
  } else if (choice === "2") {
    let clipText = "";
    try { clipText = await navigator.clipboard.readText(); } catch {}
    if (!clipText) { alert("Clipboard trống."); return; }
    applyImportText(b, clipText, ctx);
  } else if (choice === "3") {
    ctx.openFilePicker(".csv,.tsv,.txt,.json", async (name) => {
      const r = await ctx.send({ type: MSG.FILE_GET, name });
      if (!r.ok) {
        ctx.setMasterStatus("error", "Lỗi đọc file: " + r.error);
        ctx.toastErr("Đọc file lỗi", r.error);
        return;
      }
      applyImportText(b, r.data, ctx);
    });
  } else if (choice === "4") {
    openSheetEditor(b.id, ctx);
  }
}

async function importXLSXToBlock(b, ctx) {
  if (!isXlsxAvailable()) {
    alert(
      "Trình duyệt không hỗ trợ Import XLSX.\n" +
      "Cần Chrome 116+ (có CompressionStream / DecompressionStream)."
    );
    return;
  }

  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  input.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    ctx.setMasterStatus("busy", "Đang đọc " + file.name + "...");
    notify.progress.start(`Đang đọc ${file.name}…`);
    try {
      const buf = await file.arrayBuffer();
      notify.progress.update(40, "Đang parse XLSX…");
      const wb = await readXLSX(buf);
      if (!wb.sheets?.length) throw new Error("File không có sheet nào");

      ctx.pushUndo();
      if (!b.params.workbook) b.params.workbook = makeDefaultWorkbook();
      const stats = mergeWorkbook(b.params.workbook, wb);

      const cur = b.params.workbook.activeSheet;
      const stillExists = b.params.workbook.sheets.some(s => s.name === cur && !s.isDoc);
      if (!stillExists) {
        const firstData = b.params.workbook.sheets.find(s => !s.isDoc);
        if (firstData) b.params.workbook.activeSheet = firstData.name;
      }

      notify.progress.update(100, "Hoàn tất");
      setTimeout(() => notify.progress.stop(), 300);

      ctx.renderPanel();
      ctx.renderTable();
      ctx.setMasterStatus(
        "ok",
        `Đã import ${stats.imported} sheet · ghi đè ${stats.overwritten} · tổng ${b.params.workbook.sheets.length}`
      );
      ctx.toastOk("Đã import XLSX", `${wb.sheets.length} sheet từ ${file.name}`);
      ctx.log("info", `Import XLSX: ${file.name} (${wb.sheets.length} sheet)`,
        { type: "msg", icon: "📥" });
    } catch (err) {
      notify.progress.stop();
      console.error("[Import XLSX]", err);
      ctx.setMasterStatus("error", "Import lỗi: " + err.message);
      ctx.toastErr("Import XLSX thất bại", err.message);
      alert("Import XLSX lỗi:\n" + err.message);
    }
  };
  input.click();
}

function applyImportText(b, text, ctx) {
  const isCSV = !text.includes("\t") && text.includes(",");
  const grid = isCSV ? parseCSV(text) : parseTSV(text);
  if (!grid.length) { ctx.setMasterStatus("error", "Dữ liệu rỗng"); return; }
  const sheetName = prompt("Ghi vào sheet nào?", getActiveSheetName(b));
  if (!sheetName) return;
  const sheet = (b.params.workbook?.sheets || []).find(s => s.name === sheetName);
  if (!sheet) { ctx.setMasterStatus("error", "Không tìm thấy sheet: " + sheetName); return; }
  const atRow = parseInt(prompt("Bắt đầu từ hàng mấy?", "1"), 10) - 1;
  const atCol = parseInt(prompt("Bắt đầu từ cột mấy? (1=A)", "1"), 10) - 1;
  if (!Number.isFinite(atRow) || !Number.isFinite(atCol) || atRow < 0 || atCol < 0) return;
  ctx.pushUndo();
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      setCellAt(sheet.cells, atRow + r, atCol + c, coerceCellValue(grid[r][c]));
    }
  }
  const needRows = atRow + grid.length;
  const needCols = atCol + Math.max(...grid.map(r => r.length));
  if (needRows > sheet.rows) sheet.rows = needRows;
  if (needCols > sheet.cols) sheet.cols = needCols;
  ctx.renderPanel();
  ctx.renderTable();
  ctx.setMasterStatus("ok", `Đã import ${grid.length}×${grid[0].length} ô vào ${sheetName}`);
  ctx.toastOk("Đã import", `${grid.length}×${grid[0].length} ô vào ${sheetName}`);
}

// ============================================================
// EXPORT
// ============================================================
function openExportDialog(b, ctx) {
  const wb = b.params.workbook;
  if (!wb || !wb.sheets?.length) { alert("Chưa có workbook để export."); return; }
  const activeName = getActiveSheetName(b);
  const choice = prompt(
    `📤 Export dữ liệu\n\n` +
    `1. Export toàn bộ workbook → .xlsx (Excel)\n` +
    `2. Export sheet "${activeName}" → .tsv\n` +
    `3. Export toàn bộ workbook → .json\n\n` +
    `Nhập 1-3:`,
    "1"
  );
  if (!choice) return;

  if (choice === "1") {
    exportXLSXFromBlock(b, ctx);
  } else if (choice === "2") {
    const sheet = (wb.sheets || []).find(s => s.name === activeName && !s.isDoc);
    if (!sheet) { alert("Không tìm thấy sheet."); return; }
    const grid = [];
    for (let r = 0; r < sheet.rows; r++) {
      const line = [];
      for (let c = 0; c < sheet.cols; c++) {
        const v = getCellAt(sheet.cells, r, c);
        line.push(v == null ? "" : v);
      }
      grid.push(line);
    }
    const tsv = toTSV(grid);
    downloadBlob(tsv, sheet.name + ".tsv", "text/tab-separated-values;charset=utf-8");
    ctx.setMasterStatus("ok", `Đã export ${sheet.name}.tsv`);
    ctx.toastOk("Đã export", `${sheet.name}.tsv`);
  } else if (choice === "3") {
    const out = JSON.parse(JSON.stringify(wb));
    out.sheets = (out.sheets || []).filter(s => !s.isDoc);
    downloadBlob(JSON.stringify(out, null, 2), "workbook.json", "application/json");
    ctx.setMasterStatus("ok", "Đã export workbook.json");
    ctx.toastOk("Đã export", "workbook.json");
  }
}

async function exportXLSXFromBlock(b, ctx) {
  if (!isXlsxAvailable()) {
    alert(
      "Trình duyệt không hỗ trợ Export XLSX.\n" +
      "Cần Chrome 116+ (có CompressionStream / DecompressionStream)."
    );
    return;
  }
  ctx.setMasterStatus("busy", "Đang tạo file XLSX...");
  notify.progress.start("Đang tạo file XLSX…");
  try {
    const buf = await writeXLSX(b.params.workbook);
    notify.progress.update(80, "Đang tải xuống…");
    const filename = (ctx.state.meta.id || "workbook") + "-" + (b.id || "block") + ".xlsx";
    downloadBlob(
      buf,
      filename,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    notify.progress.update(100, "Hoàn tất");
    setTimeout(() => notify.progress.stop(), 300);
    ctx.setMasterStatus("ok", "Đã export " + filename);
    ctx.toastOk("Đã export XLSX", filename);
    ctx.log("info", "Export XLSX: " + filename, { type: "msg", icon: "📤" });
  } catch (err) {
    notify.progress.stop();
    console.error("[Export XLSX]", err);
    ctx.setMasterStatus("error", "Export lỗi: " + err.message);
    ctx.toastErr("Export XLSX thất bại", err.message);
    alert("Export XLSX lỗi:\n" + err.message);
  }
}

// ============================================================
// OPEN SHEET EDITOR
// ============================================================
async function openSheetEditor(blockId, ctx) {
  const b = ctx.findBlock(blockId);
  if (!b) {
    ctx.setMasterStatus("error", "Không tìm thấy block");
    ctx.toastErr("Không tìm thấy block", blockId);
    return;
  }
  if (!b.params.workbook) b.params.workbook = makeDefaultWorkbook();
  ctx.setMasterStatus("busy", "Đang mở bảng tính...");
  const r = await ctx.send({
    type: MSG.SHEET_PUT_EDITING,
    scenarioId: ctx.state.meta.id,
    blockId: blockId,
    workbook: b.params.workbook
  });
  if (!r.ok) {
    ctx.log("error", "Mở bảng tính lỗi: " + r.error);
    ctx.setMasterStatus("error", "Lỗi: " + r.error);
    ctx.toastErr("Mở bảng tính lỗi", r.error);
    return;
  }
  const url = chrome.runtime.getURL("src/ui/sheet.html")
    + "?scenarioId=" + encodeURIComponent(ctx.state.meta.id)
    + "&blockId=" + encodeURIComponent(blockId);
  chrome.tabs.create({ url });
  ctx.setMasterStatus("info", "Đã mở bảng tính cho " + blockId);
  ctx.toastInfo("Đã mở bảng tính", blockId);
  ctx.log("info", "Mở Sheet IDE cho block " + blockId, { type: "msg", icon: "📊" });
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("table", {
  render: (b, ctx) => renderTablePanel(b, ctx),
  bind:   (b, ctx) => bindTablePanel(b, ctx)
});