// ============================================================
// PenAutoWeb — Workbook Helpers
// Các hàm thuần xử lý workbook — dùng chung cho designer.js
// và panels/table.js (và các panel sau này nếu cần).
//
// Không phụ thuộc designer state — pure functions.
//
// ⭐ v3.9
// ============================================================

import { makeAddr, parseAddr, numToCol } from "../core/table/addr.js";

// ============================================================
// HELPERS
// ============================================================
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

// ============================================================
// DEFAULT WORKBOOK
// ============================================================
export function makeDefaultWorkbook() {
  return {
    activeSheet: "Sheet1",
    sheets: [{
      name: "Sheet1",
      rows: 20,
      cols: 5,
      hasHeader: false,
      cells: {},
      formats: {},
      filters: {},
      colWidths: {},
      rowHeights: {},
      freezeTopRow: false,
      freezeFirstCol: false,
      showGridlines: true,
      isDoc: false
    }]
  };
}

// ============================================================
// COUNTERS
// ============================================================
export function countFilledCells(wb) {
  if (!wb || !Array.isArray(wb.sheets)) return 0;
  let n = 0;
  for (const s of wb.sheets) {
    if (s.isDoc) continue;
    n += Object.keys(s.cells || {}).length;
  }
  return n;
}

export function countSheets(wb) {
  if (!wb || !Array.isArray(wb.sheets)) return 0;
  return wb.sheets.filter(s => !s.isDoc).length;
}

// ============================================================
// SIZE / FORMAT
// ============================================================
export function workbookSize(wb) {
  try { return new Blob([JSON.stringify(wb)]).size; }
  catch { return JSON.stringify(wb).length; }
}

export function fmtBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + " KB";
  return (bytes / 1024 / 1024).toFixed(2) + " MB";
}

// ============================================================
// USED RANGE
// ============================================================
export function findUsedRange(sheet) {
  const cells = sheet.cells || {};
  const keys = Object.keys(cells);
  if (!keys.length) return null;

  let minR = Infinity, maxR = -Infinity;
  let minC = Infinity, maxC = -Infinity;

  for (const addr of keys) {
    const v = cells[addr];
    if (v === "" || v == null) continue;
    try {
      const p = parseAddr(addr);
      if (p.row < minR) minR = p.row;
      if (p.row > maxR) maxR = p.row;
      if (p.col < minC) minC = p.col;
      if (p.col > maxC) maxC = p.col;
    } catch {}
  }

  if (minR === Infinity) return null;
  return { r1: minR, r2: maxR, c1: minC, c2: maxC };
}

// ============================================================
// ACTIVE SHEET NAME
// ============================================================
export function getActiveSheetName(b) {
  const wb = b.params.workbook;
  if (!wb || !wb.sheets?.length) return "Sheet1";
  const active = wb.sheets.find(s => s.name === wb.activeSheet && !s.isDoc);
  if (active) return active.name;
  const firstData = wb.sheets.find(s => !s.isDoc);
  return firstData ? firstData.name : (wb.sheets[0]?.name || "Sheet1");
}

// ============================================================
// SHEET PREVIEW GRID
// ============================================================
export function renderSheetPreviewGrid(sheet) {
  if (!sheet) return "";

  const cells = sheet.cells || {};
  const used = findUsedRange(sheet);

  if (!used) {
    return `<div class="sheet-preview-empty" style="margin-bottom:10px; padding:10px 12px">
      Chưa có dữ liệu — bấm "Mở bảng tính" để nhập hoặc paste từ Excel.
    </div>`;
  }

  const MAX_ROWS = 5;
  const MAX_COLS = 5;

  const r1 = used.r1;
  const c1 = used.c1;
  const r2 = Math.min(used.r2, r1 + MAX_ROWS - 1);
  const c2 = Math.min(used.c2, c1 + MAX_COLS - 1);

  const rowsCount = r2 - r1 + 1;
  const colsCount = c2 - c1 + 1;

  const truncated = (used.r2 > r2) || (used.c2 > c2);
  const offsetHint = (r1 > 0 || c1 > 0) ? `từ ${makeAddr(r1, c1)}` : "";

  let html = `<div class="sheet-preview-grid" style="grid-template-columns:24px repeat(${colsCount}, minmax(0,1fr))">`;

  html += `<div class="spc hdr-cell">${offsetHint ? "↓" : ""}</div>`;
  for (let c = c1; c <= c2; c++) {
    html += `<div class="spc hdr-cell">${numToCol(c)}</div>`;
  }

  for (let r = r1; r <= r2; r++) {
    html += `<div class="spc hdr-cell">${r + 1}</div>`;
    for (let c = c1; c <= c2; c++) {
      const v = cells[makeAddr(r, c)];
      const cls = ["spc"];
      const isHeaderRow = sheet.hasHeader && r === 0;
      if (isHeaderRow)                    cls.push("row-hdr");
      else if (v === "" || v == null)     cls.push("empty");
      else if (typeof v === "number")     cls.push("num");
      else if (typeof v === "boolean")    cls.push("bool");

      const display = (v == null || v === "") ? "—"
        : typeof v === "boolean" ? (v ? "TRUE" : "FALSE")
        : String(v).slice(0, 16);
      html += `<div class="${cls.join(" ")}" title="${esc(v ?? "")}">${esc(display)}</div>`;
    }
  }

  html += `</div>`;

  if (truncated) {
    html += `<div style="font-size:10.5px; color:var(--text-4); margin-bottom:8px; text-align:center; font-style:italic">
      Hiển thị ${rowsCount}×${colsCount} ô đầu của vùng có dữ liệu
      (${makeAddr(used.r1, used.c1)}:${makeAddr(used.r2, used.c2)})
    </div>`;
  }

  return html;
}

// ============================================================
// CSV / COERCE
// ============================================================
export function parseCSV(text) {
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  return lines.filter(l => l.length > 0).map(line => {
    const cells = [];
    let cur = "", inQuote = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuote && line[i + 1] === '"') { cur += '"'; i++; }
        else inQuote = !inQuote;
      } else if (ch === "," && !inQuote) {
        cells.push(coerceCellValue(cur));
        cur = "";
      } else cur += ch;
    }
    cells.push(coerceCellValue(cur));
    return cells;
  });
}

export function coerceCellValue(v) {
  if (typeof v !== "string") return v;
  const t = v.trim();
  if (t === "") return "";
  if (t === "true" || t === "TRUE") return true;
  if (t === "false" || t === "FALSE") return false;
  if (/^-?\d+$/.test(t) && t.length < 16) {
    const n = parseInt(t, 10);
    if (String(n) === t) return n;
  }
  if (/^-?\d+\.\d+$/.test(t)) {
    const n = parseFloat(t);
    if (String(n) === t) return n;
  }
  return v;
}

// ============================================================
// MERGE WORKBOOK (dùng cho import XLSX)
// ============================================================
export function mergeWorkbook(target, src) {
  if (!target.sheets) target.sheets = [];
  let imported = 0, overwritten = 0;

  for (const newSheet of src.sheets || []) {
    if (newSheet.isDoc) continue;
    const existing = target.sheets.find(s => s.name === newSheet.name && !s.isDoc);
    if (existing) {
      const name = existing.name;
      Object.assign(existing, newSheet);
      existing.name = name;
      existing.isDoc = false;
      overwritten++;
    } else {
      const docIdx = target.sheets.findIndex(x => x.isDoc);
      if (docIdx >= 0) target.sheets.splice(docIdx, 0, newSheet);
      else target.sheets.push(newSheet);
      imported++;
    }
  }

  if (src.namedRanges && Object.keys(src.namedRanges).length) {
    target.namedRanges = target.namedRanges || {};
    Object.assign(target.namedRanges, src.namedRanges);
  }

  return { imported, overwritten };
}