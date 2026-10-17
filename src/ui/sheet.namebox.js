// ============================================================
// PenAutoWeb — Sheet IDE: Name Box (v3.63.0 · P3)
// Nhập địa chỉ / vùng / tên đã đặt / tên sheet + dropdown.
// ============================================================

import {
  $,
  esc,
  state
} from "./sheet.core.js";
import { switchSheet } from "./sheet.layout.js";
import { setSelection } from "./sheet.render.js";
import {
  makeAddr,
  parseAddr,
  parseRange
} from "../core/table/addr.js";
import { findSheet, getActiveSheet } from "../core/table/workbook.js";
import { notify } from "../shared/notify.js";

const fbAddr = $("fbAddr");
const drop = $("nameDropdown");
const btn = $("fbAddrDrop");

let open = false;

/** @returns {any} */
function wbState() { return state.workbook || {}; }

function currentAddr() {
  const f = state.selection?.focus || { r: 0, c: 0 };
  return makeAddr(f.r, f.c);
}

function namedEntries() {
  const wb = wbState();
  return Object.entries(wb.namedRanges || {})
    .filter(([, nr]) => nr && nr.range)
    .map(([name, nr]) => ({
      label: name,
      sub: (nr.sheet ? nr.sheet + "!" : "") + nr.range,
      sheet: nr.sheet,
      range: nr.range
    }));
}

function sheetEntries() {
  const wb = wbState();
  return (wb.sheets || [])
    .filter((s) => !s.isDoc)
    .map((s) => ({ label: s.name, sub: s.rows + "×" + s.cols, sheet: s.name }));
}

function itemHtml(kind, it) {
  return (
    '<button type="button" class="nd-item" data-nd-kind="' + kind +
    '" data-nd-sheet="' + esc(it.sheet || "") +
    '" data-nd-range="' + esc(it.range || "") + '">' +
    "<span>" + esc(it.label) + "</span>" +
    "<small>" + esc(it.sub || "") + "</small>" +
    "</button>"
  );
}

function renderDrop() {
  if (!drop) return;
  const ranges = namedEntries();
  const sheets = sheetEntries();
  const html = [];
  if (ranges.length) {
    html.push('<div class="nd-section">Tên đã đặt</div>');
    for (const it of ranges) html.push(itemHtml("range", it));
  }
  if (sheets.length) {
    html.push('<div class="nd-section">Trang tính</div>');
    for (const it of sheets) html.push(itemHtml("sheet", it));
  }
  if (!html.length) html.push('<div class="nd-empty">Chưa có tên hay trang tính.</div>');
  drop.innerHTML = html.join("");
}

export function openNameDropdown() {
  if (!drop) return;
  renderDrop();
  drop.hidden = false;
  open = true;
}

export function closeNameDropdown() {
  if (!drop) return;
  drop.hidden = true;
  open = false;
}

function toggleDropdown() {
  if (open) closeNameDropdown();
  else openNameDropdown();
}

// ─── Điều hướng ──────────────────────────────────────────────
function go(sheetName, range) {
  const wb = wbState();
  if (!state.workbook) return false;
  if (sheetName && sheetName !== wb.activeSheet) {
    if (!findSheet(wb, sheetName)) return false;
    switchSheet(sheetName);
  }
  const s = getActiveSheet(wb);
  if (!s) return false;
  const text = String(range || "").trim();
  if (!text) return true;
  try {
    if (text.includes(":")) {
      const p = parseRange(text);
      setSelection(p.r1, p.c1);
      setSelection(p.r2, p.c2, true);
    } else {
      const p = parseAddr(text);
      setSelection(p.row, p.col);
    }
    return true;
  } catch {
    return false;
  }
}

function unquoteSheet(text) {
  const t = String(text || "").trim();
  if (!t.startsWith("'")) return t;
  const q = t.indexOf("'!");
  if (q < 0) return t;
  return t.slice(1, q) + "!" + t.slice(q + 2);
}

/** Áp dụng nội dung Name Box: tên đã đặt · Sheet!A1 · A1:B5 · tên sheet. */
export function applyNameInput(raw) {
  const text = unquoteSheet(raw);
  if (!text) return false;
  const wb = wbState();
  const named = Object.keys(wb.namedRanges || {})
    .find((k) => k.toLowerCase() === text.toLowerCase());
  if (named) {
    const nr = wb.namedRanges[named];
    return go(nr.sheet, nr.range);
  }
  const bang = text.indexOf("!");
  if (bang > 0) return go(text.slice(0, bang), text.slice(bang + 1));
  if ((wb.sheets || []).some((s) => s.name === text)) return go(text, "");
  return go(null, text);
}

// ─── Wiring ──────────────────────────────────────────────────
if (fbAddr) {
  fbAddr.addEventListener("focus", () => {
    try { fbAddr.select(); } catch { /* stub */ }
  });
  fbAddr.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (applyNameInput(fbAddr.value)) {
        fbAddr.value = currentAddr();
        closeNameDropdown();
        fbAddr.blur();
      } else {
        notify.toast("warn", "Địa chỉ không hợp lệ", String(fbAddr.value || ""), {
          id: "sheet-namebox", duration: 2500
        });
        fbAddr.value = currentAddr();
        fbAddr.select();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      fbAddr.value = currentAddr();
      closeNameDropdown();
      fbAddr.blur();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      openNameDropdown();
    }
  });
}

if (btn) {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleDropdown();
  });
}

if (drop) {
  drop.addEventListener("mousedown", (e) => {
    if (e.target && e.target.closest && e.target.closest(".nd-item")) e.preventDefault();
  });
  drop.addEventListener("click", (e) => {
    const item = e.target && e.target.closest && e.target.closest(".nd-item");
    if (!item) return;
    const kind = item.dataset.ndKind;
    const ok = kind === "sheet"
      ? go(item.dataset.ndSheet, "")
      : go(item.dataset.ndSheet, item.dataset.ndRange);
    if (ok) {
      closeNameDropdown();
      fbAddr.blur();
      fbAddr.value = currentAddr();
    }
  });
}

document.addEventListener("click", (e) => {
  if (!open || !drop) return;
  const t = e.target;
  if (t === btn || t === fbAddr) return;
  if (drop.contains && drop.contains(t)) return;
  closeNameDropdown();
});
