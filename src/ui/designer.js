// ============================================================
// PenAutoWeb — Designer Entry Point
// ⭐ v3.18.0 — MASTER UPGRADE
// Vai trò: init + wire + UI chrome + events + commands.
// Import 5 module con; KHÔNG có logic nặng ở đây.
// ============================================================

import { state, pushUndo, undo, redo, onAfterUndoRedo, clearUndoHistory } from "./designer.state.js";
import {
  $, esc, send, forceCommit,
  compileScenario, decompileScenario, decompileList, clearSelection,
  findBlock, insertManyForNewActions, SETTINGS_KEY, SAVE_GUARD_MS
} from "./designer.core.js";
import {
  log, renderLog, seedOldLogs, setMaxLogLines,
  bindLogToolbar, updateLogCount,
  fmtStepStart, fmtStepEnd, findLogEntry, updateLogRowDOM
} from "./designer.log.js";
import * as panels from "./designer.panels.js";
import * as table from "./designer.table.js";
import { MSG, TOOL_NAME, SCHEMA_ID, VERSION } from "../shared/constants.js";
import { scheduleRender, flushRender, emit as storeEmit } from "./designer.store.js";
import { notify } from "../shared/notify.js";
import { validateScenario } from "../core/ir/schema.js";
import { eventsToSteps } from "../core/recorder/convert.js";
import { BLOCK_DEFS } from "./blockDefs.js";
import { uiIcon, emojisToSvg } from "./designer.icons.js";

notify.init();

// ═══════════════════════════════════════════════════════════
// MASTER TASKBAR
// ═══════════════════════════════════════════════════════════
const MTB_ICONS = { info: uiIcon("dot"), ok: uiIcon("check"), warn: uiIcon("error"), error: uiIcon("close"), busy: uiIcon("refresh") };

// ═══════════════════════════════════════════════════════════
// THEME — Sáng/Tối (đồng bộ Bảng tính); lưu localStorage
// ═══════════════════════════════════════════════════════════
const THEME_KEY = "paw:designer.theme";
function applyDesignerTheme(mode) {
  const dark = mode === "dark";
  document.body.classList.toggle("theme-dark", dark);
  document.body.classList.toggle("theme-light", !dark);
  const btn = $("btnTheme");
  if (btn) btn.title = dark ? "Chuyển giao diện Sáng" : "Chuyển giao diện Tối";
}
(function initDesignerTheme() {
  let mode = "dark";
  try { mode = localStorage.getItem(THEME_KEY) || "dark"; } catch {}
  applyDesignerTheme(mode);
  const btn = $("btnTheme");
  if (btn) btn.addEventListener("click", () => {
    const cur = document.body.classList.contains("theme-light") ? "light" : "dark";
    const next = cur === "dark" ? "light" : "dark";
    try { localStorage.setItem(THEME_KEY, next); } catch {}
    applyDesignerTheme(next);
  });
})();

export function setMasterStatus(kind, text, meta) {
  const bar = $("masterTaskbar");
  const icon = $("mtbIcon");
  const txt = $("mtbText");
  const mta = $("mtbMeta");
  if (!icon || !txt) return;
  const k = kind || "info";
  if (bar) bar.dataset.kind = k;
  icon.innerHTML = MTB_ICONS[k] || uiIcon("dot");
  icon.className = "mtb-icon " + k;
  txt.innerHTML = emojisToSvg(esc(text || ""));
  if (mta) mta.textContent = meta || new Date().toTimeString().slice(0, 8);
  state.masterHistory.push({ ts: new Date(), kind: k, text: String(text || "") });
  if (state.masterHistory.length > 100) state.masterHistory.shift();
}

function openMtbHistory() {
  if (state.masterHistoryOpen) return;
  state.masterHistoryOpen = true;
  const pop = document.createElement("div");
  pop.className = "mtb-popup";
  pop.id = "mtbPopup";
  const rect = $("mtbHistory").getBoundingClientRect();
  pop.style.right = (window.innerWidth - rect.right) + "px";
  pop.style.bottom = (window.innerHeight - rect.top + 6) + "px";

  const itemsHtml = state.masterHistory.length
    ? state.masterHistory.slice().reverse().map(e => {
        const ts = e.ts.toTimeString().slice(0, 8);
        const icon = MTB_ICONS[e.kind] || uiIcon("dot");
        return `<div class="mtb-item" data-kind="${esc(e.kind)}">
          <span class="mtb-kind">${icon}</span>
          <span class="ts">${ts}</span>
          <span class="msg">${esc(e.text)}</span>
        </div>`;
      }).join("")
    : `<div class="mtb-empty">Chưa có thao tác nào</div>`;

  pop.innerHTML = `
    <div class="mtb-popup-head">
      <span>${uiIcon("history")} Lịch sử thao tác</span>
      <button id="mtbClose" title="Đóng">${uiIcon("close")}</button>
    </div>
    ${itemsHtml}`;
  document.body.appendChild(pop);
  $("mtbClose").addEventListener("click", closeMtbHistory);

  setTimeout(() => {
    const off = (ev) => {
      if (!ev.target.closest("#mtbPopup") && !ev.target.closest("#mtbHistory")) {
        closeMtbHistory();
        document.removeEventListener("mousedown", off);
      }
    };
    document.addEventListener("mousedown", off);
  }, 0);
}

function closeMtbHistory() {
  state.masterHistoryOpen = false;
  const p = $("mtbPopup");
  if (p) p.remove();
}

// ═══════════════════════════════════════════════════════════
// NOTIFY WRAPPERS
// ═══════════════════════════════════════════════════════════
export function toastOk(title, message, opts = {}) {
  return notify.toast("ok", title, message, { id: "designer-" + title, ...opts });
}
export function toastErr(title, message, opts = {}) {
  return notify.toast("error", title, message, { id: "designer-" + title, duration: 8000, ...opts });
}
export function toastWarn(title, message, opts = {}) {
  return notify.toast("warn", title, message, { id: "designer-" + title, duration: 5000, ...opts });
}
export function toastInfo(title, message, opts = {}) {
  return notify.toast("info", title, message, { id: "designer-" + title, ...opts });
}

// ═══════════════════════════════════════════════════════════
// INFO DIALOG
// ═══════════════════════════════════════════════════════════
function _countTotalBlocks() {
  let n = 0;
  const walk = (arr) => arr.forEach(b => {
    n++;
    if (b.containers) Object.values(b.containers).forEach(walk);
  });
  walk(state.blocks);
  return n;
}

function _countVisibleActions() {
  return Object.values(BLOCK_DEFS).filter(d => !d.hidden).length;
}

export function showInfoDialog() {
  if ($("infoDialog")) return;
  const manifest = chrome.runtime.getManifest();
  const dlg = document.createElement("div");
  dlg.className = "info-dialog";
  dlg.id = "infoDialog";
  dlg.innerHTML = `
    <div class="info-card">
      <div class="info-title"><span class="logo">P</span><span>PenAutoWeb</span></div>
      <div class="info-row"><span class="lbl">Phiên bản</span><span class="val">v${manifest.version}</span></div>
      <div class="info-row"><span class="lbl">Runtime version</span><span class="val">${VERSION}</span></div>
      <div class="info-row"><span class="lbl">Tên công cụ</span><span class="val">${TOOL_NAME}</span></div>
      <div class="info-row"><span class="lbl">Schema</span><span class="val">${SCHEMA_ID}</span></div>
      <div class="info-row"><span class="lbl">Scenario hiện tại</span><span class="val">${esc(state.meta.id || "(chưa có)")}</span></div>
      <div class="info-row"><span class="lbl">Tổng block</span><span class="val">${_countTotalBlocks()}</span></div>
      <div class="info-row"><span class="lbl">Số action khả dụng</span><span class="val">${_countVisibleActions()}</span></div>
      <div class="info-row"><span class="lbl">Undo stack</span><span class="val">${state.undoStack.length} entries</span></div>
      <div class="info-close"><button id="infoClose">Đóng</button></div>
    </div>`;
  document.body.appendChild(dlg);
  $("infoClose").addEventListener("click", () => dlg.remove());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.remove(); });
}

// ═══════════════════════════════════════════════════════════
// RENDER ALL
// ═══════════════════════════════════════════════════════════
export function renderAllNow() {
  table.renderTable();
  panels.renderPanel();
  panels.renderVarsTab();
  panels.renderConfigTab();
  updateUndoRedoButtons();
  updateScenarioInfo();
  table.applyColumnWidths();
  try { storeEmit("render", { ts: Date.now() }); } catch {}
}

// ⭐ v3.20.1 (P3): renderAll giữ sync 100% như cũ (panels/table gọi qua
// hooks không đổi hành vi). Đường gọi tần suất cao dùng scheduleRenderAll
// (coalesce 32ms) — hiện tại áp dụng cho onAfterUndoRedo, các nơi khác
// adopt dần mà không cần sửa signature hooks.
export function renderAll() {
  return renderAllNow();
}

export function scheduleRenderAll(ms = 32) {
  scheduleRender("all", renderAllNow, ms);
}

function updateUndoRedoButtons() {
  const u = $("btnUndo");
  const r = $("btnRedo");
  if (u) u.disabled = !state.undoStack.length;
  if (r) r.disabled = !state.redoStack.length;
}

// Tên kịch bản hiển thị góc phải QAT: "<scenario.id> » <blockId đang chọn>"
function updateScenarioInfo() {
  const el = $("designerScenarioInfo");
  if (!el) return;
  const id = (state._storedScenario && state._storedScenario.id) || "new.scenario";
  const bid = state.selectedId || "";
  el.textContent = bid ? `${id} » ${bid}` : id;
  el.title = bid ? `Kịch bản: ${id}\nBước: ${bid}` : `Kịch bản: ${id}`;
}

// ═══════════════════════════════════════════════════════════
// MENU BAR
// ═══════════════════════════════════════════════════════════
function bindMenuBar() {
  document.querySelectorAll(".mb-item").forEach(el => {
    el.addEventListener("click", () => {
      const cmd = el.dataset.cmd;
      if (cmd === "new") doNew();
      else if (cmd === "import") $("fileInput").click();
      else if (cmd === "export") doExportOne();
      else if (cmd === "exportAll") doExportAll();
      else if (cmd === "validate") doValidate();
      else if (cmd === "ide") openIDE();
    });
  });
}

function openIDE() {
  chrome.tabs.create({ url: chrome.runtime.getURL("src/ui/options.html") });
}

// ═══════════════════════════════════════════════════════════
// TOOLBAR BUTTONS
// ═══════════════════════════════════════════════════════════
function bindToolbar() {
  const map = {
    btnUp: () => table.runCmd("up"),
    btnDown: () => table.runCmd("down"),
    btnIndent: () => table.runCmd("indent"),
    btnOutdent: () => table.runCmd("outdent"),
    btnUndo: () => { if (undo()) { setMasterStatus("info", "Hoàn tác"); toastInfo("Hoàn tác", ""); } },
    btnRedo: () => { if (redo()) { setMasterStatus("info", "Làm lại"); toastInfo("Làm lại", ""); } }
  };
  for (const [id, fn] of Object.entries(map)) {
    const el = $(id);
    if (el && !el._pawBound) { el._pawBound = true; el.addEventListener("click", fn); }
  }

  const saveBtn = $("btnSave");
  if (saveBtn && !saveBtn._pawBound) {
    saveBtn._pawBound = true;
    saveBtn.addEventListener("click", saveScenario);
  }

  const runBtn = $("btnRun");
  if (runBtn && !runBtn._pawBound) {
    runBtn._pawBound = true;
    runBtn.addEventListener("click", runScenario);
  }

  const stopBtn = $("btnStop");
  if (stopBtn && !stopBtn._pawBound) {
    stopBtn._pawBound = true;
    stopBtn.addEventListener("click", async () => {
      await send({ type: MSG.ABORT_SCENARIO });
      log("warn", "Đã yêu cầu dừng");
      setMasterStatus("warn", "Đã yêu cầu dừng");
      toastWarn("Đã yêu cầu dừng", "");
    });
  }

  const mtbHist = $("mtbHistory");
  if (mtbHist && !mtbHist._pawBound) {
    mtbHist._pawBound = true;
    mtbHist.addEventListener("click", (e) => {
      e.stopPropagation();
      if (state.masterHistoryOpen) closeMtbHistory();
      else openMtbHistory();
    });
  }
}

async function saveScenario() {
  forceCommit();
  const sc = compileScenario();
  const errs = validateScenario(sc);
  if (errs.length) {
    log("error", "Schema lỗi: " + errs.join(" | "));
    setMasterStatus("error", "Schema lỗi");
    toastErr("Schema lỗi", errs[0]);
    return;
  }
  setMasterStatus("busy", "Đang lưu...");
  state._justSaved = Date.now();
  const r = await send({ type: MSG.SAVE_SCENARIO, scenario: sc });
  if (r.ok) {
    log("info", "Đã lưu: " + sc.id);
    setMasterStatus("ok", "Đã lưu: " + sc.id);
    toastOk("Đã lưu", sc.id);
    panels.renderConfigTab();
  } else {
    state._justSaved = 0;
    log("error", "Lỗi lưu: " + r.error);
    setMasterStatus("error", "Lỗi: " + r.error);
    toastErr("Lưu thất bại", r.error, {
      actions: [{ label: "Thử lại", variant: "primary", onClick: () => $("btnSave").click() }]
    });
  }
}

async function runScenario() {
  forceCommit();
  const sc = compileScenario();
  const errs = validateScenario(sc);
  if (errs.length) {
    log("error", "Schema lỗi: " + errs.join(" | "));
    setMasterStatus("error", "Schema lỗi");
    toastErr("Schema lỗi", errs[0]);
    return;
  }
  if (!state.targetTabId && table.scenarioHasWebSteps(sc)) {
    const ok = confirm(
      "Chưa chọn tab đích.\n\nKịch bản có bước tương tác Web — nếu không chọn tab đích, " +
      "flow có thể lỗi khi thao tác web.\n\nBấm OK để tiếp tục chạy trên tab đang active, " +
      "hoặc Cancel để chọn tab từ dropdown trên thanh công cụ."
    );
    if (!ok) return;
  }

  state._justSaved = Date.now();
  const sr = await send({ type: MSG.SAVE_SCENARIO, scenario: sc });
  if (!sr.ok) {
    state._justSaved = 0;
    log("error", "Lỗi lưu trước khi chạy: " + sr.error);
    setMasterStatus("error", "Lỗi lưu: " + sr.error);
    toastErr("Lưu trước khi chạy thất bại", sr.error);
    return;
  }

  state.runtimeVars = {};
  const payload = { type: MSG.RUN_SCENARIO, scenarioId: sc.id, inputs: sc.inputs || {} };
  if (state.targetTabId) payload.tabId = state.targetTabId;
  setMasterStatus("busy", "Đang chạy...");
  toastInfo("Đang chạy", sc.id);

  const r = await send(payload);
  log(r.ok ? "info" : "error",
    r.ok ? "Đang chạy: " + r.flowId : "Lỗi: " + r.error,
    { type: "flow", icon: r.ok ? "▶" : "✗" });

  if (r.ok) setMasterStatus("busy", "Đang chạy: " + r.flowId);
  else {
    setMasterStatus("error", "Lỗi: " + r.error);
    toastErr("Chạy thất bại", r.error);
  }
}

// ═══════════════════════════════════════════════════════════
// PANEL TABS
// ═══════════════════════════════════════════════════════════
function bindPanelTabs() {
  document.querySelectorAll(".panel-tabs button").forEach(btn => {
    if (btn._pawBound) return;
    btn._pawBound = true;
    btn.addEventListener("click", () => {
      document.querySelectorAll(".panel-tabs button").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".ptab").forEach(t => t.classList.remove("active"));
      btn.classList.add("active");
      const ptab = $("ptab-" + btn.dataset.ptab);
      if (ptab) ptab.classList.add("active");
      state.activePanelTab = btn.dataset.ptab;
      if (btn.dataset.ptab === "vars") {
        if (state.varsLiveMode) panels.toggleLiveMode(true);
        else panels.renderVarsTab();
      }
      if (btn.dataset.ptab === "config") {
        panels.renderConfigTab();
        panels.bindConfigTab();
      }
      if (btn.dataset.ptab === "detail") {
        state.hasPendingPreview = false;
        panels.updateDetailTabBadge();
        panels.renderPanel();
      }
    });
  });
}

// ═══════════════════════════════════════════════════════════
// TAB PICKER
// ═══════════════════════════════════════════════════════════
function isExtensionUrl(url) {
  if (!url) return true;
  return url.startsWith("chrome-extension://") || url.startsWith("chrome://")
    || url.startsWith("edge://") || url.startsWith("about:")
    || url.startsWith("devtools://") || url.startsWith("view-source:")
    || url.startsWith("chrome-search://");
}

async function openTabMenu() {
  const menu = $("tabPickMenu");
  if (!menu) return;
  try {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const usable = tabs.filter(t => !isExtensionUrl(t.url));
    let html = `<div class="tab-item ${state.targetTabId ? "" : "active"}" data-tabid="">
      <span class="fav">🎯</span>
      <span class="meta"><span class="t">Tab đang active</span><span class="u">(mặc định)</span></span>
    </div>`;
    if (!usable.length) html += `<div class="empty">Không có tab web nào</div>`;
    else {
      for (const t of usable) {
        const active = state.targetTabId === t.id ? " active" : "";
        html += `<div class="tab-item${active}" data-tabid="${t.id}">
          <span class="fav">🌐</span>
          <span class="meta"><span class="t">${esc(t.title || "(không tiêu đề)")}</span><span class="u">${esc(t.url || "")}</span></span>
        </div>`;
      }
    }
    html += `<div class="tab-reload" id="tabReload">↻ Tải lại danh sách tab</div>`;
    menu.innerHTML = emojisToSvg(html);

    const rect = $("btnTabPick").getBoundingClientRect();
    menu.style.position = "fixed";
    menu.style.top = (rect.bottom + 4) + "px";
    menu.style.right = (window.innerWidth - rect.right) + "px";
    menu.style.left = "auto";
    menu.hidden = false;

    menu.querySelectorAll(".tab-item").forEach(el => {
      el.addEventListener("click", () => {
        setTargetTab(el.dataset.tabid ? Number(el.dataset.tabid) : null);
        menu.hidden = true;
      });
    });
    const reloadEl = menu.querySelector("#tabReload");
    if (reloadEl) reloadEl.addEventListener("click", openTabMenu);
  } catch (err) {
    log("error", "Không mở được danh sách tab: " + err.message);
  }
}

const ICON_TARGET = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2"/></svg>';
const ICON_GLOBE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5c2 2 2 9 0 11M8 2.5c-2 2-2 9 0 11"/></svg>';

async function setTargetTab(tabId) {
  state.targetTabId = tabId;
  const iconEl = $("tabPickIcon");
  const labelEl = $("tabPickLabel");
  if (!tabId) {
    if (iconEl) iconEl.innerHTML = ICON_TARGET;
    if (labelEl) labelEl.textContent = "Tab active";
    setMasterStatus("info", "Đích: tab đang active");
    return;
  }
  try {
    const t = await chrome.tabs.get(tabId);
    if (iconEl) iconEl.innerHTML = ICON_GLOBE;
    if (labelEl) labelEl.textContent = t.title || `Tab ${tabId}`;
    setMasterStatus("info", "Tab đang kết nối: " + (t.title || t.url));
  } catch {
    state.targetTabId = null;
    if (iconEl) iconEl.innerHTML = ICON_TARGET;
    if (labelEl) labelEl.textContent = "Tab active";
  }
}

function bindTabPicker() {
  const btn = $("btnTabPick");
  if (btn && !btn._pawBound) {
    btn._pawBound = true;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const menu = $("tabPickMenu");
      if (menu.hidden) openTabMenu();
      else menu.hidden = true;
    });
  }
  document.addEventListener("mousedown", (e) => {
    const menu = $("tabPickMenu");
    if (!menu || menu.hidden) return;
    if (e.target.closest("#tabPickMenu") || e.target.closest("#btnTabPick")) return;
    menu.hidden = true;
  });
  chrome.tabs.onUpdated.addListener((tabId, info) => {
    if (state.targetTabId === tabId && (info.title || info.url)) setTargetTab(tabId);
  });
}

// ═══════════════════════════════════════════════════════════
// FILE PICKER
// ═══════════════════════════════════════════════════════════
let _fpCallback = null;
let _fpAccept = "";
let _fpAllFiles = [];

export async function openFilePicker(accept, callback) {
  _fpCallback = callback;
  _fpAccept = accept || "";
  const modal = $("filePicker");
  const list = $("fpList");
  if (!modal || !list) return;
  $("fpSearch").value = "";
  list.innerHTML = `<div class="file-picker-empty">Đang tải…</div>`;
  modal.hidden = false;
  $("fpSearch").focus();

  const r = await send({ type: MSG.FILE_LIST });
  if (!r.ok) {
    list.innerHTML = `<div class="file-picker-empty">Lỗi: ${esc(r.error)}</div>`;
    return;
  }
  _fpAllFiles = r.files || [];
  renderFilePickerList();
}

function renderFilePickerList() {
  const list = $("fpList");
  if (!list) return;
  const filter = ($("fpSearch").value || "").toLowerCase();
  let items = _fpAllFiles;
  if (_fpAccept) {
    const exts = _fpAccept.split(",").map(s => s.trim().toLowerCase().replace(/^\./, ""));
    items = items.filter(f => exts.includes((f.name.split(".").pop() || "").toLowerCase()));
  }
  if (filter) items = items.filter(f => f.name.toLowerCase().includes(filter));
  if (!items.length) {
    list.innerHTML = `<div class="file-picker-empty">${
      _fpAllFiles.length
        ? "Không có file khớp"
        : "Chưa có file nào. Mở IDE → tab Files để upload."
    }</div>`;
    return;
  }
  list.innerHTML = emojisToSvg(items.map(f => {
    const ext = (f.name.split(".").pop() || "").toLowerCase();
    const size = f.size < 1024 ? f.size + " B"
      : f.size < 1024 * 1024 ? (f.size / 1024).toFixed(1) + " KB"
      : (f.size / 1024 / 1024).toFixed(2) + " MB";
    let icon = "📄";
    if (["xlsx","xls","ods"].includes(ext)) icon = "📊";
    else if (ext === "json") icon = "📋";
    return `<div class="file-picker-item" data-name="${esc(f.name)}">
      <span class="fp-icon">${icon}</span>
      <span class="fp-name">${esc(f.name)}</span>
      <span class="fp-meta">${size}</span>
    </div>`;
  }).join(""));

  list.querySelectorAll(".file-picker-item").forEach(el => {
    el.addEventListener("click", () => {
      const name = el.dataset.name;
      const cb = _fpCallback;
      closeFilePicker();
      if (cb) cb(name);
    });
  });
}

function closeFilePicker() {
  const fp = $("filePicker");
  if (fp) fp.hidden = true;
  _fpCallback = null;
}

function bindFilePicker() {
  const search = $("fpSearch");
  if (search && !search._pawBound) {
    search._pawBound = true;
    search.addEventListener("input", renderFilePickerList);
  }
  const closeBtn = $("fpClose");
  if (closeBtn && !closeBtn._pawBound) {
    closeBtn._pawBound = true;
    closeBtn.addEventListener("click", closeFilePicker);
  }
  const fp = $("filePicker");
  if (fp && !fp._pawBound) {
    fp._pawBound = true;
    fp.addEventListener("click", (e) => { if (e.target === fp) closeFilePicker(); });
  }
}

// ═══════════════════════════════════════════════════════════
// COMMANDS
// ═══════════════════════════════════════════════════════════
function doNew() {
  if (state.blocks.length && !confirm("Xóa toàn bộ và tạo mới?")) return;
  pushUndo();
  state.blocks = [];
  clearSelection();
  state.collapsed.clear();
  state.runtimeVars = {};
  state.tableSubtabs.clear();
  state.openBindings.clear();
  state.hasPendingPreview = false;
  state.healthResult = null;
  clearUndoHistory();
  panels.updateDetailTabBadge();

  const newId = "scenario." + Date.now().toString(36);
  state.meta = {
    id: newId, name: newId, version: "1.0.0",
    description: "", author: "", tags: [], inputs: {}
  };
  state.nameAutoSync = true;
  renderAll();
  setMasterStatus("info", "Đã tạo kịch bản mới");
  toastInfo("Đã tạo mới", newId);
}

function doValidate() {
  forceCommit();
  const sc = compileScenario();
  const errs = validateScenario(sc);
  if (errs.length) {
    log("error", "Schema lỗi:\n" + errs.join("\n"));
    setMasterStatus("error", "Schema lỗi: " + errs.length);
    toastErr("Schema lỗi", errs[0]);
  } else {
    log("info", "✓ Hợp lệ. " + sc.steps.length + " bước gốc.");
    setMasterStatus("ok", "Hợp lệ");
    toastOk("Hợp lệ", `${sc.steps.length} bước gốc`);
  }
}

function doExportOne() {
  forceCommit();
  const sc = compileScenario();
  const blob = new Blob([JSON.stringify(sc, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = (sc.id || "scenario") + ".paw.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  log("info", "Đã xuất: " + a.download);
  setMasterStatus("ok", "Đã xuất: " + a.download);
  toastOk("Đã export", a.download);
}

async function doExportAll() {
  const r = await send({ type: MSG.LIST_SCENARIOS });
  if (!r.ok) {
    log("error", "Lỗi lấy danh sách: " + r.error);
    toastErr("Export tất cả lỗi", r.error);
    return;
  }
  const pack = {
    $schema: "penautoweb/1.0", tool: "PenAutoWeb",
    kind: "pack", version: "1.0.0",
    exportedAt: new Date().toISOString(),
    scenarios: r.items || []
  };
  const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "penautoweb-pack.paw.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  setMasterStatus("ok", `Đã xuất ${(r.items || []).length} scenario`);
  toastOk("Đã export pack", `${(r.items || []).length} scenario`);
}

function bindScenarioFileInput() {
  const fi = $("fileInput");
  if (!fi || fi._pawBound) return;
  fi._pawBound = true;
  fi.addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (!f) return;
    setMasterStatus("busy", "Đang nhập " + f.name + "...");
    notify.progress.start(`Đang đọc ${f.name}…`);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = JSON.parse(/** @type {string} */ (reader.result));
        if (data && data.kind === "pack" && Array.isArray(data.scenarios)) {
          const total = data.scenarios.length;
          let count = 0;
          for (let i = 0; i < total; i++) {
            const sc = data.scenarios[i];
            notify.progress.update(((i + 1) / total) * 100, `Import ${i + 1}/${total}`);
            if (!sc || !sc.id) continue;
            await send({ type: MSG.SAVE_SCENARIO, scenario: sc });
            count++;
          }
          notify.progress.stop();
          setMasterStatus("ok", `Đã nhập ${count} scenario`);
          toastOk("Đã import pack", `${count} scenario`);
        } else {
          pushUndo();
          decompileScenario(data);
          renderAll();
          notify.progress.stop();
          setMasterStatus("ok", "Đã nhập: " + (data.id || "?"));
          toastOk("Đã import", data.id);
        }
      } catch (err) {
        notify.progress.stop();
        setMasterStatus("error", "Import lỗi: " + err.message);
        toastErr("Import lỗi", err.message);
      }
      fi.value = "";
    };
    reader.readAsText(f);
  });
}

// ═══════════════════════════════════════════════════════════
// EVENTS — MSG.EVT
// ═══════════════════════════════════════════════════════════
function bindRuntimeEvents() {
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== MSG.EVT || !msg.event) return;
    const e = msg.event;
    const flowId = e.flowId || (e.item && e.item.id) || "";

    if (e.type === "flow.start") {
      log("info", `Bắt đầu flow`, { type: "flow", flowId, icon: "▸" });
      setMasterStatus("busy", "Đang chạy flow...");
      state._lastFlowStartTs = Date.now();
      state._flowStepCount = 0;
      if (state.varsLiveMode) {
        state.runtimeVars = {};
        if (state.activePanelTab === "vars") panels.renderVarsTab();
      }
    } else if (e.type === "flow.end") {
      const ctx = e.ctx || {};
      const dur = ctx.elapsedMs || null;
      log("info", `Kết thúc flow`, { type: "flow", flowId, icon: "◂", duration: dur });
      setMasterStatus("ok", "Flow hoàn tất" + (dur ? ` (${(dur / 1000).toFixed(1)}s)` : ""));
      toastOk("Flow hoàn tất", dur ? `${(dur / 1000).toFixed(1)}s` : "");
    } else if (e.type === "flow.error") {
      log("error", `Flow lỗi: ${(e.error && e.error.message) || "?"}`, { type: "flow", flowId, icon: "✗" });
      setMasterStatus("error", "Flow lỗi: " + ((e.error && e.error.message) || "?"));
      toastErr("Flow lỗi", (e.error && e.error.message) || "?");
    } else if (e.type === "scenario.start") {
      log("info", `Scenario: ${e.id}`, { type: "scenario", flowId, icon: "▶" });
    } else if (e.type === "scenario.end") {
      log("info", `Xong scenario: ${e.id}`, { type: "scenario", flowId, icon: "✓" });
    } else if (e.type === "table.workbook-changed") {
      handleRuntimeWorkbookChange(e);
    } else if (e.type === "persist.error") {
      const shortMsg = `Không thể lưu workbook: ${e.message || "unknown error"}`;
      notify.banner.show("error", shortMsg, {
        id: "designer-persist-error",
        actions: [{ label: "🔄 Thử lại", variant: "primary", onClick: () => $("btnSave").click() }]
      });
      log("error", `⚠ Persist thất bại — ${e.scenarioId || "?"}::${e.blockId || "?"} — ${e.message || "?"}`, { type: "msg", icon: "✗" });
      setMasterStatus("error", shortMsg);
    } else if (e.type === "step.start") {
      const key = e.key || `s:${flowId}:${e.index}`;
      state._flowStepCount++;
      log("info", fmtStepStart(e.step) || "…", {
        key, type: "step", flowId, index: e.index,
        stepType: e.step && e.step.type,
        icon: "⟳", state: "running", stepStartTime: Date.now()
      });
      setMasterStatus("busy", `▶ ${e.step && e.step.type} (bước ${e.index + 1})`);
    } else if (e.type === "step.end") {
      const key = e.key || `s:${flowId}:${e.index}`;
      const entry = findLogEntry(key);
      const dur = entry && entry.stepStartTime ? Date.now() - entry.stepStartTime : null;
      const detailHtml = fmtStepEnd(e.step, e.result);
      if (entry) {
        entry.state = "done"; entry.icon = "✓"; entry.duration = dur; entry.level = "info";
        entry.msg = fmtStepStart(e.step);
        if (detailHtml) entry.msgHtml = detailHtml;
        updateLogRowDOM(entry);
      } else {
        log("info", fmtStepStart(e.step) || "Xong", {
          key, type: "step", flowId, index: e.index,
          stepType: e.step && e.step.type,
          icon: "✓", duration: dur, msgHtml: detailHtml
        });
      }
      setMasterStatus("ok", `✓ ${e.step && e.step.type} xong${dur != null ? ` (${dur}ms)` : ""}`);
      panels.updateRuntimeVarFromEvent(e);
    } else if (e.type === "step.error") {
      const key = e.key || `s:${flowId}:${e.index}`;
      const entry = findLogEntry(key);
      const dur = entry && entry.stepStartTime ? Date.now() - entry.stepStartTime : null;
      const errMsg = (e.error && e.error.message) || "lỗi";
      const head = fmtStepStart(e.step);
      const finalMsg = head ? `${head} — ${errMsg}` : errMsg;
      if (entry) {
        entry.state = "error"; entry.icon = "✗"; entry.level = "error";
        entry.duration = dur; entry.msg = finalMsg;
        entry.msgHtml = `${esc(head ? head + " — " : "")}<span class="val-null" style="color:#f87171;font-style:normal;font-weight:600">${esc(errMsg)}</span>`;
        updateLogRowDOM(entry);
      } else {
        log("error", finalMsg, {
          key, type: "step", flowId, index: e.index,
          stepType: e.step && e.step.type, icon: "✗", duration: dur
        });
      }
      setMasterStatus("error", `✗ ${e.step && e.step.type}: ${errMsg}`);
    }
  });
}

// ═══════════════════════════════════════════════════════════
// WORKBOOK-CHANGED (từ VM runtime)
// ═══════════════════════════════════════════════════════════
function handleRuntimeWorkbookChange(e) {
  if (!e || !e.blockId) return;
  const b = findBlock(e.blockId);
  if (!b || b.type !== "table") return;
  if (!e.workbook) return;
  b.params.workbook = e.workbook;
  if (state.selectedId === b.id && state.activePanelTab === "detail") {
    panels.renderPanel();
    table.renderTable();
    setMasterStatus("ok", `📊 Preview updated (${e.sheetCount} sheet${e.writes ? `, ${e.writes}W` : ""}${e.writeErrors ? `, ${e.writeErrors}E` : ""})`);
  } else {
    state.hasPendingPreview = true;
    panels.updateDetailTabBadge();
    setMasterStatus("info", `📊 Workbook mới — xem ở tab Chi tiết`);
  }
  log("info",
    `📊 Nhận workbook từ runtime (${e.sheetCount || 0} sheet${e.writes ? `, ${e.writes}W` : ""}${e.writeErrors ? `, ${e.writeErrors}E` : ""})`,
    { type: "msg", icon: "📊" });
}

// ═══════════════════════════════════════════════════════════
// SHEET UPDATED (từ Sheet IDE)
// ═══════════════════════════════════════════════════════════
function bindSheetUpdates() {
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== MSG.SHEET_UPDATED) return;
    if (msg.source === "runtime") { handleRuntimeUpdate(msg); return; }
    handleSheetUpdate(msg);
  });
}

// ⭐ Payload từ runtime (background SW emit): { scenarioId, blockId, workbook, ts }
function handleRuntimeUpdate(payload) {
  if (!payload || !payload.blockId || !payload.workbook) return;
  const b = findBlock(payload.blockId);
  if (!b || b.type !== "table") return;

  b.params.workbook = payload.workbook;

  if (state.selectedId === b.id && state.activePanelTab === "detail") {
    panels.renderPanel();
    table.renderTable();
    setMasterStatus("ok", `📊 Workbook sync từ runtime (${payload.blockId})`);
  } else {
    state.hasPendingPreview = true;
    panels.updateDetailTabBadge();
    setMasterStatus("info", `📊 Workbook sync (bấm tab Chi tiết để xem)`);
  }
  log("info",
    `📊 Nhận workbook từ runtime — ${b.id} (${(payload.workbook.sheets || []).length} sheet)`,
    { type: "msg", icon: "📊" });
}

function handleSheetUpdate(payload) {
  if (!payload || !payload.blockId || !payload.workbook) return;
  const b = findBlock(payload.blockId);
  if (!b || b.type !== "table") return;
  pushUndo();
  b.params.workbook = payload.workbook;
  send({ type: MSG.SHEET_CLEAR_UPDATE }).catch(() => {});
  table.renderTable();
  if (state.selectedId === payload.blockId) panels.renderPanel();
  setMasterStatus("ok", `Đã nhận cập nhật bảng tính (${payload.blockId})`);
  log("info", `Bảng tính đã cập nhật từ Sheet IDE`, { type: "msg", icon: "✓" });
  autoSaveAfterSheetUpdate();
}

async function applySheetUpdateFallback() {
  try {
    const r = await send({ type: MSG.SHEET_GET_UPDATE });
    if (!r.ok || !r.data) return;
    const u = r.data;
    if (!u.blockId || !u.workbook) return;
    if (Date.now() - (u.ts || 0) > 10 * 60 * 1000) {
      send({ type: MSG.SHEET_CLEAR_UPDATE }).catch(() => {}); return;
    }
    const b = findBlock(u.blockId);
    if (!b || b.type !== "table") { send({ type: MSG.SHEET_CLEAR_UPDATE }).catch(() => {}); return; }
    pushUndo();
    b.params.workbook = u.workbook;
    send({ type: MSG.SHEET_CLEAR_UPDATE }).catch(() => {});
    table.renderTable();
    if (state.selectedId === u.blockId) panels.renderPanel();
    log("info", "Đã áp dụng cập nhật bảng tính từ phiên trước", { type: "msg", icon: "✓" });
    setMasterStatus("info", "Đã áp dụng cập nhật bảng tính (fallback)");
    autoSaveAfterSheetUpdate();
  } catch {}
}

async function autoSaveAfterSheetUpdate() {
  try {
    forceCommit();
    const sc = compileScenario();
    const errs = validateScenario(sc);
    if (errs.length) {
      log("warn", "Không auto-save được vì schema lỗi: " + errs[0]);
      setMasterStatus("warn", "Cần save thủ công — schema lỗi");
      return;
    }
    state._justSaved = Date.now();
    const r = await send({ type: MSG.SAVE_SCENARIO, scenario: sc });
    if (r.ok) {
      log("info", "Đã tự động lưu scenario vào storage", { type: "msg", icon: "💾" });
      setMasterStatus("ok", "Đã lưu: " + sc.id);
    } else {
      state._justSaved = 0;
      log("warn", "Auto-save fail: " + r.error);
    }
  } catch (e) {
    state._justSaved = 0;
    log("warn", "Auto-save lỗi: " + e.message);
  }
}

// ═══════════════════════════════════════════════════════════
// STORAGE SYNC
// ═══════════════════════════════════════════════════════════
function bindStorageSync() {
  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== "local") return;
    const curKey = state.meta.id ? "paw:scenario:" + state.meta.id : null;
    if (!curKey || !changes[curKey]) return;
    const newSc = changes[curKey].newValue;
    if (!newSc) return;

    const elapsed = Date.now() - (state._justSaved || 0);
    if (elapsed < SAVE_GUARD_MS) return;

    try {
      const curSc = compileScenario();
      if (JSON.stringify(curSc) === JSON.stringify(newSc)) return;
    } catch {}

    try {
      pushUndo();
      state._storedScenario = newSc;
      decompileScenario(newSc);
      renderAll();
      setMasterStatus("info", "Đã đồng bộ từ tab khác");
      log("info", "Scenario đã được cập nhật từ tab khác", { type: "msg", icon: "↻" });
    } catch (e) {
      log("warn", "Không thể đồng bộ: " + e.message);
    }
  });
}

// ═══════════════════════════════════════════════════════════
// KEYBOARD
// ═══════════════════════════════════════════════════════════
function bindKeyboard() {
  document.addEventListener("keydown", (e) => {
    const inField = e.target.matches("input, textarea, select");
    const ctrl = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    if (e.key === "F8") { e.preventDefault(); table.runSelection(false); return; }
    if (e.key === "F9") { e.preventDefault(); $("btnRun").click(); return; }
    if (e.key === "F10") { e.preventDefault(); $("btnStop").click(); return; }
    if (ctrl && !e.shiftKey && key === "s") { e.preventDefault(); $("btnSave").click(); return; }
    if (ctrl && !e.shiftKey && key === "z") {
      e.preventDefault();
      if (undo()) { setMasterStatus("info", "Hoàn tác"); toastInfo("Hoàn tác", ""); }
      return;
    }
    if (ctrl && (key === "y" || (e.shiftKey && key === "z"))) {
      e.preventDefault();
      if (redo()) { setMasterStatus("info", "Làm lại"); toastInfo("Làm lại", ""); }
      return;
    }
    if (ctrl && key === "k") { e.preventDefault(); $("apSearch").focus(); $("apSearch").select(); return; }
    if (ctrl && key === "n") { e.preventDefault(); doNew(); return; }

    if (ctrl && !inField && key === "a") {
      e.preventDefault();
      state.selectedIds = new Set(state.flatBlockIds);
      if (state.flatBlockIds.length) {
        state.selectedId = state.flatBlockIds[0];
        state.anchorId = state.flatBlockIds[0];
      }
      state.selectedBranchPath = null;
      renderAll();
      return;
    }
    if (e.key === "Escape" && !inField) {
      const fp = $("filePicker");
      if (fp && !fp.hidden) { closeFilePicker(); return; }
      const info = $("infoDialog");
      if (info) { info.remove(); return; }
      clearSelection();
      renderAll();
      return;
    }
    if (inField) return;

    if (e.shiftKey && !ctrl && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      _extendSelection(e.key === "ArrowUp" ? -1 : 1);
      return;
    }
    if (!e.shiftKey && !ctrl && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      _movePrimary(e.key === "ArrowUp" ? -1 : 1);
      return;
    }
    if (!state.selectedId) return;

    if (e.key === "Delete") { e.preventDefault(); table.runCmd("del"); }
    else if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); table.runCmd("indent"); }
    else if (e.key === "Tab" && e.shiftKey) { e.preventDefault(); table.runCmd("outdent"); }
    else if (e.key === " " || e.code === "Space") {
      e.preventDefault();
      for (const sid of state.selectedIds) {
        const b = findBlock(sid);
        if (b) b.enabled = b.enabled === false;
      }
      renderAll();
    }
    else if (ctrl && e.key === "ArrowUp") { e.preventDefault(); table.runCmd("up"); }
    else if (ctrl && e.key === "ArrowDown") { e.preventDefault(); table.runCmd("down"); }
    else if (ctrl && key === "d") { e.preventDefault(); table.runCmd("dup"); }
    else if (ctrl && key === "c") { e.preventDefault(); table.runCmd("copy"); }
    else if (ctrl && key === "v") { e.preventDefault(); table.runCmd("paste"); }
  });
}

function _extendSelection(dir) {
  const ids = state.flatBlockIds;
  if (!ids.length) return;
  const cur = state.selectedId;
  const idx = cur ? ids.indexOf(cur) : (dir > 0 ? -1 : ids.length);
  const next = Math.max(0, Math.min(ids.length - 1, idx + dir));
  const nextId = ids[next];
  if (!state.anchorId) state.anchorId = cur || nextId;
  const anchorIdx = ids.indexOf(state.anchorId);
  const targetIdx = ids.indexOf(nextId);
  if (anchorIdx < 0 || targetIdx < 0) return;
  const [a, b] = anchorIdx < targetIdx ? [anchorIdx, targetIdx] : [targetIdx, anchorIdx];
  state.selectedIds.clear();
  for (let i = a; i <= b; i++) state.selectedIds.add(ids[i]);
  state.selectedId = nextId;
  state.selectedBranchPath = null;
  renderAll();
  _scrollRowIntoView(nextId);
}

function _movePrimary(dir) {
  const ids = state.flatBlockIds;
  if (!ids.length) return;
  const cur = state.selectedId;
  const idx = cur ? ids.indexOf(cur) : (dir > 0 ? -1 : ids.length);
  const next = Math.max(0, Math.min(ids.length - 1, idx + dir));
  const nextId = ids[next];
  state.selectedIds.clear();
  state.selectedIds.add(nextId);
  state.selectedId = nextId;
  state.anchorId = nextId;
  state.selectedBranchPath = null;
  renderAll();
  _scrollRowIntoView(nextId);
}

function _scrollRowIntoView(id) {
  const el = document.querySelector(`.step-row[data-id="${id}"][data-kind="block"]`);
  if (el) el.scrollIntoView({ block: "nearest" });
}

// ═══════════════════════════════════════════════════════════
// LOAD FROM QUERY
// ═══════════════════════════════════════════════════════════
async function loadFromQuery() {
  const id = new URL(location.href).searchParams.get("id");
  if (!id) return;
  const r = await send({ type: MSG.LIST_SCENARIOS });
  if (!r.ok) return;
  const sc = (r.items || []).find(x => x.id === id);
  if (!sc) return;
  try {
    state._storedScenario = sc;
    decompileScenario(sc);
    renderAll();
    log("info", "Đã nạp scenario: " + id);
    setMasterStatus("ok", "Đã nạp: " + id);
    toastOk("Đã nạp scenario", id);
  } catch (err) {
    log("error", "Không thể hiển thị scenario: " + err.message);
    setMasterStatus("error", "Lỗi nạp: " + err.message);
    toastErr("Lỗi nạp scenario", err.message);
  }
}

// ═══════════════════════════════════════════════════════════
// SETTINGS SYNC
// ═══════════════════════════════════════════════════════════
async function loadAndApplySettings() {
  try {
    const o = await chrome.storage.local.get(SETTINGS_KEY);
    const s = /** @type {any} */ (o[SETTINGS_KEY]) || {};
    if (s.logCap && Number.isFinite(Number(s.logCap))) {
      setMaxLogLines(s.logCap);
    }
    if (typeof s.autoScroll === "boolean") {
      state.logAutoScroll = s.autoScroll;
      const btn = $("logAutoScroll");
      if (btn) btn.classList.toggle("active", state.logAutoScroll);
    }
  } catch {}
}

function bindSettingsSync() {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[SETTINGS_KEY]) return;
    const s = /** @type {any} */ (changes[SETTINGS_KEY].newValue) || {};
    if (s.logCap && Number.isFinite(Number(s.logCap))) setMaxLogLines(s.logCap);
    if (typeof s.autoScroll === "boolean") {
      state.logAutoScroll = s.autoScroll;
      const btn = $("logAutoScroll");
      if (btn) btn.classList.toggle("active", state.logAutoScroll);
    }
    renderLog();
    setMasterStatus("info", "Đã áp dụng settings");
  });
}

// ═══════════════════════════════════════════════════════════
// RECORDER (v3.101.0) — ghi thao tác → steps → blocks
// ═══════════════════════════════════════════════════════════
let recPollTimer = null;
let recPollCount = 0;

function recSetUI(on, count) {
  const btn = $("btnRec");
  const lbl = $("recLabel");
  if (!btn || !lbl) return;
  btn.classList.toggle("rec-on", on);
  btn.title = on
    ? "Dừng ghi và chèn các bước vào kịch bản"
    : "Ghi thao tác trên tab đích thành kịch bản";
  lbl.textContent = on ? `Dừng (${count})` : "Ghi";
}

function recStopPolling() {
  if (recPollTimer) { clearInterval(recPollTimer); recPollTimer = null; }
}

function recStartPolling() {
  recStopPolling();
  recPollTimer = setInterval(async () => {
    try {
      const r = await send({ type: MSG.REC_STATE });
      if (!r.ok || !r.session) {
        recStopPolling();
        recSetUI(false, 0);
        return;
      }
      const s = r.session;
      recPollCount = s.count || 0;
      recSetUI(true, recPollCount);
      if (s.endedAt) {
        // Tab đích đã đóng — kết thúc phiên + chèn luôn
        recStopAndInsert();
      }
    } catch { /* SW đang ngủ — poll tiếp */ }
  }, 1000);
}

async function recApplyEvents(events) {
  let conv;
  try {
    conv = eventsToSteps(events);
  } catch (e) {
    toastErr("Recorder lỗi", e.message);
    return;
  }
  const { steps, skipped } = conv;
  if (!steps.length) {
    setMasterStatus("warn", "Không có thao tác nào để chèn");
    toastWarn("Không có thao tác", "Phiên ghi không có sự kiện hợp lệ");
    return;
  }
  const blocks = decompileList(steps);
  pushUndo();
  insertManyForNewActions(blocks);
  renderAll();
  const note = skipped > 0 ? ` (bỏ qua ${skipped} sự kiện)` : "";
  setMasterStatus("ok", `Đã ghi ${events.length} sự kiện → ${blocks.length} bước${note}`);
  toastOk("Đã ghi thao tác", `${events.length} sự kiện → ${blocks.length} bước${note}`);
}

async function recStopAndInsert() {
  recStopPolling();
  let r;
  try {
    r = await send({ type: MSG.REC_STOP });
  } catch (e) {
    recSetUI(false, 0);
    toastErr("Recorder lỗi", e.message);
    return;
  }
  recSetUI(false, 0);
  if (!r.ok) { toastErr("Recorder lỗi", r.error || "REC_STOP thất bại"); return; }
  const events = Array.isArray(r.events) ? r.events : [];
  if (!events.length) {
    setMasterStatus("warn", "Phiên ghi trống");
    toastWarn("Phiên ghi trống", "Chưa có thao tác nào được ghi");
    return;
  }
  recApplyEvents(events);
}

async function recToggle() {
  if (recPollTimer) {
    recStopAndInsert();
    return;
  }
  // Kiểm tra phiên ghi dang dở (VD: designer đóng mở lại)
  let st = null;
  try { st = await send({ type: MSG.REC_STATE }); } catch {}
  if (st && st.ok && st.session) {
    recPollCount = st.session.count || 0;
    recSetUI(true, recPollCount);
    recStartPolling();
    setMasterStatus("info", `Đang ghi (${recPollCount} sự kiện) — bấm Dừng để chèn`);
    return;
  }
  const tabId = state.targetTabId || null;
  let r;
  try {
    r = await send({ type: MSG.REC_START, tabId });
  } catch (e) {
    toastErr("Recorder lỗi", e.message);
    return;
  }
  if (!r.ok) {
    toastErr("Không ghi được", r.error || "REC_START thất bại");
    return;
  }
  recPollCount = 0;
  recSetUI(true, 0);
  recStartPolling();
  setMasterStatus("info", "Đang ghi thao tác — chuyển sang tab đích và thao tác");
  toastInfo("Đang ghi", "Chuyển sang tab đích, thao tác xong bấm Dừng để chèn bước");
}

async function recClear() {
  recStopPolling();
  recSetUI(false, 0);
  try { await send({ type: MSG.REC_CLEAR }); } catch {}
  setMasterStatus("info", "Đã hủy bản ghi");
  toastInfo("Đã hủy bản ghi", "");
}

function bindRecorder() {
  const btn = $("btnRec");
  if (btn && !btn._pawBound) {
    btn._pawBound = true;
    btn.addEventListener("click", recToggle);
  }
  const btnClear = $("btnRecClear");
  if (btnClear && !btnClear._pawBound) {
    btnClear._pawBound = true;
    btnClear.addEventListener("click", recClear);
  }
  // Khôi phục trạng thái nếu có phiên ghi dang dở
  (async () => {
    try {
      const r = await send({ type: MSG.REC_STATE });
      if (r.ok && r.session) {
        recPollCount = r.session.count || 0;
        recSetUI(true, recPollCount);
        recStartPolling();
        setMasterStatus("info", `Phiên ghi đang chạy (${recPollCount} sự kiện)`);
      }
    } catch {}
  })();
}

// ═══════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════
async function init() {
  // Ẩn các container ban đầu
  const fp = $("filePicker"); if (fp) fp.hidden = true;
  const ctx = $("ctxMenu");   if (ctx) ctx.hidden = true;
  const tab = $("tabPickMenu"); if (tab) tab.hidden = true;

  // Inject hooks cho panels + table
  panels.setHooks({
    renderTable: table.renderTable,
    renderAll,
    renderAllNow,
    scheduleRenderAll,
    flushRender,
    setMasterStatus,
    toastOk, toastWarn, toastErr, toastInfo,
    log,
    openFilePicker,
    forceCommit,
    compileScenario,
    showInfoDialog
  });
  table.setHooks({
    renderPanel: panels.renderPanel,
    renderAll,
    renderAllNow,
    scheduleRenderAll,
    flushRender,
    setMasterStatus,
    renderVarsTab: panels.renderVarsTab,
    toastOk, toastWarn, toastErr, toastInfo,
    log,
    showInfoDialog
  });

  // Bind undo/redo callback để re-render (coalesced — giữ Ctrl+Z không lag)
  onAfterUndoRedo(() => {
    scheduleRenderAll();
  });

  // Bind UI
  bindMenuBar();
  bindToolbar();
  bindPanelTabs();
  bindTabPicker();
  bindFilePicker();
  bindRecorder();
  bindScenarioFileInput();
  bindRuntimeEvents();
  bindSheetUpdates();
  bindStorageSync();
  bindSettingsSync();
  bindKeyboard();
  bindLogToolbar({
    onExport: (ok) => {
      if (!ok) { log("warn", "Không có gì để xuất"); toastWarn("Không có gì để xuất", ""); return; }
      setMasterStatus("ok", "Đã xuất log");
      toastOk("Đã xuất log", "");
    },
    onClear: () => {
      setMasterStatus("info", "Đã xóa nhật ký");
      toastInfo("Đã xóa nhật ký", "");
    }
  });
  panels.bindVarsToolbar();
  panels.bindConfigTab();
  panels.bindDetailNote();
  table.bindTableModule();

  // Load settings
  await loadAndApplySettings();

  // Render palette
  table.renderPalette();

  // Render toàn bộ UI
  renderAll();

  // Tab target mặc định
  setTargetTab(null);

  // Load scenario từ query string
  loadFromQuery();

  // Fallback: apply sheet update từ phiên trước
  setTimeout(() => applySheetUpdateFallback(), 800);

  // Nạp log cũ từ background
  (async () => {
    const r = await send({ type: MSG.GET_LOG });
    if (r.ok && Array.isArray(r.items)) {
      seedOldLogs(r.items);
      renderLog();
      updateLogCount();   // ⭐ cập nhật badge log sau khi seed
    }
  })();

  setMasterStatus("info", "Designer sẵn sàng");
  notify.toast("info", "PenAutoWeb Designer", "Sẵn sàng", { id: "app-ready", duration: 2500 });

  // Version marker (debug)
  window.__PAW_DESIGNER_VERSION = VERSION;
}

// Chạy init
init().catch((e) => {
  console.error("[designer] init lỗi:", e);
  try { setMasterStatus("error", "Init lỗi: " + e.message); } catch {}
});

// ═══════════════════════════════════════════════════════════
// RE-EXPORTS (cho test/debug)
// ═══════════════════════════════════════════════════════════
// Các hàm khác (setMasterStatus, showInfoDialog, renderAll,
// openFilePicker) đã export inline tại chỗ khai báo — không
// export lại ở đây để tránh "Duplicate export" error.
export { state };