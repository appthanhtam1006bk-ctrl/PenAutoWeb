// ============================================================
// PenAutoWeb — Sheet IDE: Backstage (File) — Excel 2021 (v3.61.0)
// File tab mở Backstage toàn màn hình; thu gọn ribbon (Ctrl+F1).
// ============================================================

import { VERSION } from "../shared/constants.js";
import {
  $,
  ensureAllSizes,
  esc,
  invalidateFormulaCache,
  setStatus,
  state
} from "./sheet.core.js";
import { render } from "./sheet.render.js";
import { markDirty } from "./sheet.history.js";
import {
  createWorkbook,
  getActiveSheet,
  getDataSheets
} from "../core/table/workbook.js";
import { openHelp } from "./sheet.help.js";

const RIBBON_KEY = "paw:sheet.ribbonCollapsed";
let bound = false;

// ─── DOM helpers (an toàn với stub test) ─────────────────────
function hasClass(el, name) {
  try { return !!(el && el.classList && el.classList.contains && el.classList.contains(name)); }
  catch { return false; }
}
function toggleClass(el, name, on) {
  try { if (el && el.classList && el.classList.toggle) el.classList.toggle(name, on); }
  catch { /* stub */ }
}
function click(id) {
  const el = $(id);
  if (el && typeof el.click === "function") el.click();
}

// ─── Nội dung từng mục Backstage ─────────────────────────────
const card = (item, title, desc) =>
  `<button class="bs-card" data-bs-item="${item}"><b>${title}</b><span>${desc}</span></button>`;

function homeHtml() {
  return (
    '<h2 class="bs-title">Bảng tính</h2>' +
    '<p class="bs-sub">PenAutoWeb — mô phỏng Microsoft Excel 2021</p>' +
    '<div class="bs-actions">' +
      card("new", "Mới", "Tạo bảng tính trống") +
      card("open", "Mở", "Nhập từ tệp .xlsx") +
      card("save", "Lưu", "Ghi vào kịch bản Designer") +
      card("export", "Xuất", "XLSX · CSV · TSV") +
      card("print", "In", "Xem trước và in") +
      card("info", "Thông tin", "Thuộc tính bảng tính") +
    "</div>"
  );
}

function newHtml() {
  return (
    '<h2 class="bs-title">Mới</h2>' +
    '<p class="bs-sub">Tạo bảng tính trống</p>' +
    '<p class="bs-note">Bảng tính mới gồm 1 sheet “Sheet1”. ' +
      "Thay đổi chưa lưu của workbook hiện tại sẽ bị bỏ sau khi bạn xác nhận.</p>" +
    '<div class="bs-actions">' +
      '<button class="bs-btn primary" data-bs-action="new">Tạo bảng tính mới</button>' +
    "</div>"
  );
}

function openHtml() {
  return (
    '<h2 class="bs-title">Mở</h2>' +
    '<p class="bs-sub">Nhập workbook từ tệp Excel (.xlsx)</p>' +
    '<p class="bs-note">Tệp được đọc cục bộ trong trình duyệt. ' +
      "Chọn tệp .xlsx để nạp nội dung vào bảng tính hiện tại.</p>" +
    '<div class="bs-actions">' +
      '<button class="bs-btn primary" data-bs-action="import">Chọn tệp .xlsx…</button>' +
    "</div>"
  );
}

function infoHtml() {
  const wb = state.workbook || { sheets: [] };
  const sheets = getDataSheets(wb);
  const active = getActiveSheet(wb);
  const used = (wb.sheets || []).reduce(
    (n, s) => n + Object.keys(s.cells || {}).length, 0
  );
  const size = active ? active.rows + " × " + active.cols : "—";
  const saved = state.dirty ? "Có thay đổi chưa lưu" : "Đã lưu";
  return (
    '<h2 class="bs-title">Thông tin</h2>' +
    '<p class="bs-sub">Thuộc tính bảng tính hiện tại</p>' +
    '<dl class="bs-info">' +
      "<dt>Kịch bản</dt><dd>" + esc(state.scenarioId || "—") + "</dd>" +
      "<dt>Block</dt><dd>" + esc(state.blockId || "—") + "</dd>" +
      "<dt>Sheet đang mở</dt><dd>" + esc(active ? active.name : "—") + "</dd>" +
      "<dt>Số sheet</dt><dd>" + sheets.length + "</dd>" +
      "<dt>Kích thước</dt><dd>" + size + "</dd>" +
      "<dt>Số ô có dữ liệu</dt><dd>" + used + "</dd>" +
      "<dt>Trạng thái</dt><dd>" + saved + "</dd>" +
      "<dt>Phiên bản</dt><dd>v" + esc(VERSION) + "</dd>" +
    "</dl>" +
    '<div class="bs-actions">' +
      '<button class="bs-btn" data-bs-action="close">Quay lại bảng tính</button>' +
    "</div>"
  );
}

function saveHtml() {
  return (
    '<h2 class="bs-title">Lưu</h2>' +
    '<p class="bs-sub">Ghi bảng tính vào kịch bản PenAutoWeb</p>' +
    '<p class="bs-note">' +
      (state.dirty ? "Hiện có thay đổi chưa lưu." : "Bảng tính đang ở trạng thái đã lưu.") +
    "</p>" +
    '<div class="bs-actions">' +
      '<button class="bs-btn primary" data-bs-action="save">Lưu ngay (Ctrl+S)</button>' +
    "</div>"
  );
}

function saveAsHtml() {
  return (
    '<h2 class="bs-title">Lưu thành</h2>' +
    '<p class="bs-sub">Xuất một bản sao ra tệp .xlsx</p>' +
    '<div class="bs-actions">' +
      '<button class="bs-btn primary" data-bs-action="export-xlsx">Lưu thành .xlsx</button>' +
    "</div>"
  );
}

function exportHtml() {
  return (
    '<h2 class="bs-title">Xuất</h2>' +
    '<p class="bs-sub">Chọn định dạng tệp</p>' +
    '<div class="bs-actions">' +
      '<button class="bs-btn primary" data-bs-action="export-xlsx">Xuất .xlsx</button>' +
      '<button class="bs-btn" data-bs-action="export-csv">Xuất .csv</button>' +
      '<button class="bs-btn" data-bs-action="export-tsv">Xuất .tsv</button>' +
    "</div>"
  );
}

function printHtml() {
  return (
    '<h2 class="bs-title">In</h2>' +
    '<p class="bs-sub">Xem trước và in bảng tính hiện tại</p>' +
    '<p class="bs-note">Chỉ vùng dữ liệu của lưới được in; giao diện (ribbon, ' +
      "formula bar, thanh trạng thái) được ẩn tự động.</p>" +
    '<div class="bs-actions">' +
      '<button class="bs-btn primary" data-bs-action="print">In bảng tính</button>' +
    "</div>"
  );
}

function closeHtml() {
  return (
    '<h2 class="bs-title">Đóng</h2>' +
    '<p class="bs-sub">Quay lại bảng tính</p>' +
    '<p class="bs-note">Dùng <b>Lưu</b> trước khi đóng nếu bạn muốn giữ thay đổi.</p>' +
    '<div class="bs-actions">' +
      '<button class="bs-btn primary" data-bs-action="close">Đóng và quay lại</button>' +
    "</div>"
  );
}

function penAutoWebHtml() {
  return (
    '<h2 class="bs-title">PenAutoWeb</h2>' +
    '<p class="bs-sub">Tích hợp RPA và kịch bản</p>' +
    '<dl class="bs-info">' +
      "<dt>Kịch bản</dt><dd>" + esc(state.scenarioId || "—") + "</dd>" +
      "<dt>Block</dt><dd>" + esc(state.blockId || "—") + "</dd>" +
    "</dl>" +
    '<p class="bs-note">Bảng tính được nhúng trong block <b>table</b>. ' +
      "Dùng “Tải lại từ scenario” để lấy bản mới nhất từ Designer.</p>" +
    '<div class="bs-actions">' +
      '<button class="bs-btn" data-bs-action="reload">Tải lại từ scenario</button>' +
      '<button class="bs-btn" data-bs-action="help">Mở hướng dẫn (F1)</button>' +
    "</div>"
  );
}

const CONTENT = {
  home: homeHtml,
  new: newHtml,
  open: openHtml,
  info: infoHtml,
  save: saveHtml,
  saveas: saveAsHtml,
  export: exportHtml,
  print: printHtml,
  close: closeHtml,
  penautoweb: penAutoWebHtml
};

function renderBs(item) {
  const key = CONTENT[item] ? item : "home";
  document.querySelectorAll("#bsNav .bs-item").forEach((b) => {
    const on = b.dataset.bsItem === key;
    toggleClass(b, "active", on);
    if (on) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  const main = $("bsMain");
  if (main) {
    main.innerHTML = CONTENT[key]();
    main.scrollTop = 0;
  }
}

export function isBackstageOpen() {
  const el = $("backstage");
  return !!(el && !el.hidden);
}

export function openBackstage(item = "home") {
  ensureBound();
  const el = $("backstage");
  if (!el) return;
  renderBs(item);
  el.hidden = false;
  toggleClass($("btnFileTab"), "open", true);
  const active = document.querySelector("#bsNav .bs-item.active");
  if (active && typeof active.focus === "function") active.focus();
}

export function closeBackstage() {
  const el = $("backstage");
  if (el) el.hidden = true;
  toggleClass($("btnFileTab"), "open", false);
}

// ─── Hành động ───────────────────────────────────────────────
function newWorkbook() {
  if (state.dirty && typeof confirm === "function") {
    const ok = confirm(
      "Bạn có thay đổi chưa lưu.\n\n" +
      "Bấm OK để bỏ thay đổi và tạo bảng tính mới?"
    );
    if (!ok) return;
  }
  state.workbook = createWorkbook();
  ensureAllSizes();
  state.selection = {
    anchor: { r: 0, c: 0 },
    focus: { r: 0, c: 0 },
    selecting: false,
    extraRanges: [],
    headerDrag: null,
    addMode: false
  };
  state.editing = null;
  state.history = { past: [], future: [] };
  state.pendingRuntimeUpdate = null;
  invalidateFormulaCache();
  markDirty();
  render();
  closeBackstage();
  setStatus("ok", "Đã tạo bảng tính mới");
}

function runAction(action) {
  switch (action) {
    case "new": newWorkbook(); return;
    case "import": closeBackstage(); click("btnImportXLSX"); return;
    case "save": closeBackstage(); click("btnSave"); return;
    case "export-xlsx": click("btnExportXLSX"); return;
    case "export-csv": click("btnExportCSV"); return;
    case "export-tsv": click("btnExportTSV"); return;
    case "print": closeBackstage(); click("btnPrint"); return;
    case "reload": closeBackstage(); click("btnReload"); return;
    case "help": closeBackstage(); openHelp(); return;
    case "close": closeBackstage(); return;
    default: return;
  }
}

function ensureBound() {
  if (bound) return;
  bound = true;
  const back = $("bsBack");
  if (back) back.addEventListener("click", closeBackstage);
  const nav = $("bsNav");
  if (nav) {
    nav.addEventListener("click", (e) => {
      const btn = e.target.closest && e.target.closest("[data-bs-item]");
      if (btn) renderBs(btn.dataset.bsItem);
    });
  }
  const main = $("bsMain");
  if (main) {
    main.addEventListener("click", (e) => {
      const act = e.target.closest && e.target.closest("[data-bs-action]");
      if (act) { runAction(act.dataset.bsAction); return; }
      const item = e.target.closest && e.target.closest("[data-bs-item]");
      if (item) renderBs(item.dataset.bsItem);
    });
  }
  const el = $("backstage");
  if (el) {
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); closeBackstage(); }
    });
  }
}

// ─── Thu gọn ribbon (Ctrl+F1) ────────────────────────────────
export function toggleRibbon() {
  const ribbon = document.querySelector(".ribbon");
  const on = !hasClass(ribbon, "collapsed");
  toggleClass(ribbon, "collapsed", on);
  try { localStorage.setItem(RIBBON_KEY, on ? "1" : "0"); } catch { /* no storage */ }
}

function initFileTab() {
  const btnFile = $("btnFileTab");
  if (btnFile) {
    btnFile.addEventListener("click", () => {
      if (isBackstageOpen()) closeBackstage();
      else openBackstage("home");
    });
  }
  const btnCollapse = $("btnRibbonCollapse");
  if (btnCollapse) btnCollapse.addEventListener("click", toggleRibbon);
  try {
    if (localStorage.getItem(RIBBON_KEY) === "1") {
      toggleClass(document.querySelector(".ribbon"), "collapsed", true);
    }
  } catch { /* no storage */ }
}

initFileTab();
