// ============================================================
// PenAutoWeb — IDE (options)
// ============================================================

import { MSG, SCHEMA_ID, TOOL_NAME } from "../shared/constants.js";
import { validateScenario } from "../core/ir/schema.js";
import { notify } from "../shared/notify.js";
import { emojisToSvg, UI_ICONS } from "./designer.icons.js";

/** @param {string} id @returns {any} */


const $ = (id) => document.getElementById(id);
const send = (m) => new Promise(res => {
  chrome.runtime.sendMessage(m, (r) => {
    if (chrome.runtime.lastError) return res({ ok: false, error: chrome.runtime.lastError.message });
    res(r || { ok: false, error: "no response" });
  });
});
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

// Khởi tạo notify (idempotent)
notify.init();

// ── Theme Sáng/Tối (đồng bộ Designer/Bảng tính) ──
const IDE_THEME_KEY = "paw:ide.theme";
function applyIdeTheme(mode) {
  const dark = mode === "dark";
  document.body.classList.toggle("theme-dark", dark);
  document.body.classList.toggle("theme-light", !dark);
  const b = document.getElementById("ideTheme");
  if (b) b.title = dark ? "Chuyển giao diện Sáng" : "Chuyển giao diện Tối";
}
(function initIdeTheme() {
  let m = "dark";
  try { m = localStorage.getItem(IDE_THEME_KEY) || "dark"; } catch {}
  applyIdeTheme(m);
  const b = document.getElementById("ideTheme");
  if (b) b.addEventListener("click", () => {
    const cur = document.body.classList.contains("theme-light") ? "light" : "dark";
    const next = cur === "dark" ? "light" : "dark";
    try { localStorage.setItem(IDE_THEME_KEY, next); } catch {}
    applyIdeTheme(next);
  });
})();

// ============================================================
// SETTINGS
// ============================================================
const SETTINGS_KEY = "paw:settings";
const DEFAULT_SETTINGS = {
  logCap: 2000,
  autoScroll: true,
  defaultTabId: null,
  theme: "dark",
  density: "normal"
};

async function loadSettings() {
  const o = await chrome.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(/** @type {any} */ (o[SETTINGS_KEY]) || {}) };
}

async function saveSettings(patch) {
  const cur = await loadSettings();
  const next = { ...cur, ...patch };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

// ============================================================
// VAULT CONSTANTS
// ============================================================
const AUTO_LOCK_MS = 30 * 60 * 1000; // 30 phút

// ============================================================
// STATE
// ============================================================
const state = {
  scenarios: [],
  currentId: null,
  currentScenario: null,
  dirty: false,
  logs: [],
  logFilter: { search: "", level: "all", type: "all" },
  vaultUnlocked: false,
  vaultCache: {},
  vaultSearch: "",
  vaultEditing: null,
  activeTab: "editor",
  files: [],
  _justSaved: 0,
  _autoLockTimer: null
};

// ============================================================
// STATUS BAR (persistent — vẫn dùng cho trạng thái dài hạn)
// ============================================================
function setStatus(kind, text) {
  const dot = $("sbDot");
  if (dot) dot.className = "sb-dot " + (kind || "");
  const txt = $("sbText");
  if (txt) txt.innerHTML = emojisToSvg(text || "");
}
function updateStatusMeta() {
  if ($("sbScenarios")) $("sbScenarios").textContent = state.scenarios.length;
  if ($("sbFiles"))     $("sbFiles").textContent = state.files.length;
  if ($("sbLogs"))      $("sbLogs").textContent = state.logs.length;
  if ($("sbTime"))      $("sbTime").textContent = new Date().toTimeString().slice(0, 8);
}
setInterval(updateStatusMeta, 1000);

// ============================================================
// TAB TITLE — dirty indicator
// ============================================================
const BASE_TITLE = "PenAutoWeb — IDE";
function updateTabTitle() {
  document.title = state.dirty ? "● " + BASE_TITLE : BASE_TITLE;
}

// ============================================================
// TAB SWITCHING
// ============================================================
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    state.activeTab = tab;
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    const panel = document.querySelector(`.tab-panel[data-panel="${tab}"]`);
    if (panel) panel.classList.add("active");
    if (tab === "vault") refreshVault();
    if (tab === "log") renderLog();
    if (tab === "files") refreshFiles();
    if (tab === "schedule") { loadScenarioNames(); refreshSchedule(); }
    if (tab === "settings") refreshSettings();
  });
});

// ============================================================
// MENU BAR
// ============================================================
document.querySelectorAll(".mb-item").forEach(el => {
  el.addEventListener("click", () => {
    const cmd = el.dataset.cmd;
    if (cmd === "new") doNew();
    else if (cmd === "import") $("scenarioFileInput").click();
    else if (cmd === "export") doExportCurrent();
    else if (cmd === "exportAll") doExportAll();
    else if (cmd === "designer") openDesigner(state.currentId);
  });
});

function openDesigner(id) {
  const url = chrome.runtime.getURL("src/ui/designer.html" + (id ? "?id=" + encodeURIComponent(id) : ""));
  chrome.tabs.create({ url });
}

// ============================================================
// SIDEBAR
// ============================================================
function renderSidebar() {
  const list = $("sbList");
  if (!list) return;
  const filter = ($("sbSearch").value || "").toLowerCase();
  const items = state.scenarios.filter(sc => {
    if (!filter) return true;
    return (sc.id || "").toLowerCase().includes(filter) ||
           (sc.name || "").toLowerCase().includes(filter);
  });
  $("sbCount").textContent = state.scenarios.length;

  if (!items.length) {
    list.innerHTML = `<div class="sb-empty">${filter ? "Không có kịch bản khớp" : "Chưa có kịch bản nào"}</div>`;
    return;
  }
  list.innerHTML = items.map(sc => {
    const isActive = sc.id === state.currentId;
    const stepCount = (sc.steps || []).length;
    return `<div class="sb-item${isActive ? " active" : ""}" data-id="${esc(sc.id)}">
      <div class="title">${esc(sc.name || sc.id)}</div>
      <div class="id">${esc(sc.id)}</div>
      <div class="meta">
        <span class="pill">${stepCount} bước</span>
      </div>
    </div>`;
  }).join("");

  list.querySelectorAll(".sb-item").forEach(el => {
    el.addEventListener("click", () => loadScenario(el.dataset.id));
  });
}

$("sbSearch").addEventListener("input", renderSidebar);
$("sbRefresh").addEventListener("click", async () => {
  await loadScenarios();
  notify.toast("info", "Đã tải lại danh sách", `${state.scenarios.length} kịch bản`, { id: "sb-refresh" });
});
$("sbNew").addEventListener("click", doNew);

async function loadScenarios(preserve = true) {
  const r = await send({ type: MSG.LIST_SCENARIOS });
  if (!r.ok) {
    notify.toast("error", "Không tải được danh sách", r.error);
    return;
  }
  state.scenarios = r.items || [];
  renderSidebar();
  $("mbBadgeText").textContent = state.scenarios.length + " kịch bản";

  if (preserve && state.currentId) {
    const still = state.scenarios.find(x => x.id === state.currentId);
    if (still) loadScenario(state.currentId);
    else { state.currentId = null; clearEditor(); }
  } else if (!state.currentId && state.scenarios.length) {
    loadScenario(state.scenarios[0].id);
  }
  updateStatusMeta();
}

// ============================================================
// EDITOR
// ============================================================
function loadScenario(id) {
  if (state.dirty) {
    if (!confirm("Có thay đổi chưa lưu. Bỏ thay đổi và mở kịch bản khác?")) return;
  }
  const sc = state.scenarios.find(x => x.id === id);
  if (!sc) return;
  state.currentId = id;
  state.currentScenario = JSON.parse(JSON.stringify(sc));
  state.dirty = false;
  updateTabTitle();
  renderEditor();
  renderSidebar();
  setEditorStatus("", "");
  $("edHeader").classList.remove("dirty");
  $("edHeader").querySelector("span:first-child").textContent = id + ".paw.json";
  setStatus("ok", "Đã mở: " + id);
}

function clearEditor() {
  state.currentId = null;
  state.currentScenario = null;
  state.dirty = false;
  updateTabTitle();
  $("editor").value = "";
  $("metaId").value = "";
  $("metaName").value = "";
  $("metaVer").value = "1.0.0";
  $("metaInputs").value = "{}";
  $("edHeader").querySelector("span:first-child").textContent = "kịch bản.json";
  updateLineNumbers();
  renderSideInfo();
}

function renderEditor() {
  const sc = state.currentScenario;
  if (!sc) return;
  $("editor").value = JSON.stringify(sc, null, 2);
  $("metaId").value = sc.id || "";
  $("metaName").value = sc.name || "";
  $("metaVer").value = sc.version || "1.0.0";
  $("metaInputs").value = JSON.stringify(sc.inputs || {}, null, 2);
  updateLineNumbers();
  renderSideInfo();
  updateMetaInputsStatus();
}

function updateLineNumbers() {
  const val = $("editor").value;
  const lines = val.split("\n").length;
  let nums = "";
  for (let i = 1; i <= lines; i++) nums += i + "\n";
  $("edLineNumbers").textContent = nums.trimEnd();
  $("edLines").textContent = lines + " dòng";
  const ln = $("edLineNumbers");
  const ed = $("editor");
  ln.scrollTop = ed.scrollTop;
}
$("editor").addEventListener("input", () => {
  updateLineNumbers();
  if (!state.dirty) {
    state.dirty = true;
    $("edHeader").classList.add("dirty");
    updateTabTitle();
  }
});
$("editor").addEventListener("scroll", () => {
  $("edLineNumbers").scrollTop = $("editor").scrollTop;
});
$("editor").addEventListener("keydown", (e) => {
  if (e.key === "Tab") {
    e.preventDefault();
    const s = $("editor").selectionStart;
    const en = $("editor").selectionEnd;
    const v = $("editor").value;
    $("editor").value = v.slice(0, s) + "  " + v.slice(en);
    $("editor").selectionStart = $("editor").selectionEnd = s + 2;
    updateLineNumbers();
    state.dirty = true;
    $("edHeader").classList.add("dirty");
    updateTabTitle();
  }
});
$("editor").addEventListener("blur", () => {
  try {
    const parsed = JSON.parse($("editor").value);
    if (!parsed || typeof parsed !== "object") return;
    state.currentScenario = parsed;
    refreshMetaFormFromScenario();
    renderSideInfo();
  } catch { /* JSON đang gõ dở */ }
});

function setEditorStatus(kind, text) {
  const el = $("edStatus");
  if (el) { el.innerHTML = emojisToSvg(text || ""); el.className = "ed-status " + (kind || ""); }
}

function renderSideInfo() {
  const sc = state.currentScenario;
  const stats = { total: 0, enabled: 0, depth: 0, extracts: 0, logs: 0 };
  const walk = (arr, d) => {
    stats.depth = Math.max(stats.depth, d);
    for (const s of arr) {
      stats.total++;
      if (s.enabled !== false) stats.enabled++;
      if (s.type === "extract") stats.extracts++;
      if (s.type === "log") stats.logs++;
      if (s.then) walk(s.then, d + 1);
      if (s.else) walk(s.else, d + 1);
      if (s.do) walk(s.do, d + 1);
      if (s.finally) walk(s.finally, d + 1);
      if (s.catch && s.catch.do) walk(s.catch.do, d + 1);
      if (s.cases) s.cases.forEach(c => c.do && walk(c.do, d + 1));
    }
  };
  if (sc && Array.isArray(sc.steps)) walk(sc.steps, 1);

  $("sideStats").innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
      <div style="background:var(--bg-panel);padding:6px 10px;border-radius:5px">
        <div style="color:var(--text-4);font-size:10px;text-transform:uppercase">Tổng block</div>
        <div style="font-size:16px;font-weight:700;color:var(--text-1)">${stats.total}</div>
      </div>
      <div style="background:var(--bg-panel);padding:6px 10px;border-radius:5px">
        <div style="color:var(--text-4);font-size:10px;text-transform:uppercase">Đang bật</div>
        <div style="font-size:16px;font-weight:700;color:var(--accent-green)">${stats.enabled}</div>
      </div>
      <div style="background:var(--bg-panel);padding:6px 10px;border-radius:5px">
        <div style="color:var(--text-4);font-size:10px;text-transform:uppercase">Độ sâu</div>
        <div style="font-size:16px;font-weight:700;color:var(--text-1)">${stats.depth}</div>
      </div>
      <div style="background:var(--bg-panel);padding:6px 10px;border-radius:5px">
        <div style="color:var(--text-4);font-size:10px;text-transform:uppercase">Extract</div>
        <div style="font-size:16px;font-weight:700;color:var(--accent-blue)">${stats.extracts}</div>
      </div>
    </div>`;
}

// ============================================================
// META ↔ JSON SYNC
// ============================================================
function refreshEditorJSON() {
  const sc = state.currentScenario;
  if (!sc) return;
  const ed = $("editor");
  const st = ed.scrollTop;
  const sl = ed.scrollLeft;
  ed.value = JSON.stringify(sc, null, 2);
  ed.scrollTop = st;
  ed.scrollLeft = sl;
  updateLineNumbers();
  state.dirty = true;
  $("edHeader").classList.add("dirty");
  updateTabTitle();
}

function refreshMetaFormFromScenario() {
  const sc = state.currentScenario;
  if (!sc) return;
  $("metaId").value = sc.id || "";
  $("metaName").value = sc.name || "";
  $("metaVer").value = sc.version || "1.0.0";
  $("metaInputs").value = JSON.stringify(sc.inputs || {}, null, 2);
  updateMetaInputsStatus();
}

$("metaId").addEventListener("input", () => {
  if (!state.currentScenario) return;
  state.currentScenario.id = $("metaId").value.trim();
  refreshEditorJSON();
});
$("metaName").addEventListener("input", () => {
  if (!state.currentScenario) return;
  state.currentScenario.name = $("metaName").value;
  refreshEditorJSON();
});
$("metaVer").addEventListener("input", () => {
  if (!state.currentScenario) return;
  state.currentScenario.version = $("metaVer").value;
  refreshEditorJSON();
});
$("metaInputs").addEventListener("input", updateMetaInputsStatus);
$("metaInputs").addEventListener("blur", () => {
  if (!state.currentScenario) return;
  try {
    state.currentScenario.inputs = JSON.parse($("metaInputs").value || "{}");
    refreshEditorJSON();
  } catch { /* JSON đang gõ dở */ }
});

function updateMetaInputsStatus() {
  const el = $("metaInputsStatus");
  const raw = $("metaInputs").value.trim();
  if (!raw) { el.textContent = "Để trống = {}"; el.className = "side-hint"; return; }
  try {
    const o = JSON.parse(raw);
    if (typeof o !== "object" || Array.isArray(o)) throw new Error("phải là object");
    const keys = Object.keys(o);
    el.innerHTML = emojisToSvg(`✓ Hợp lệ — ${keys.length} input`);
    el.className = "side-hint ok";
  } catch (e) {
    el.innerHTML = emojisToSvg("✗ JSON lỗi: " + e.message);
    el.className = "side-hint err";
  }
}

// ============================================================
// EDITOR ACTIONS
// ============================================================
$("edFormat").addEventListener("click", () => {
  try {
    const parsed = JSON.parse($("editor").value);
    state.currentScenario = parsed;
    $("editor").value = JSON.stringify(parsed, null, 2);
    updateLineNumbers();
    refreshMetaFormFromScenario();
    renderSideInfo();
    setEditorStatus("ok", "Đã format");
    notify.toast("ok", "Đã format JSON", null, { id: "editor-format", duration: 2000 });
  } catch (e) {
    setEditorStatus("err", "JSON lỗi: " + e.message);
    notify.toast("warn", "Format thất bại", "JSON không hợp lệ: " + e.message, { id: "editor-format" });
  }
});

$("edValidate").addEventListener("click", () => {
  try {
    const parsed = JSON.parse($("editor").value);
    const errs = validateScenario(parsed);
    if (errs.length) {
      setEditorStatus("err", `${errs.length} lỗi schema`);
      notify.toast("error", `Schema có ${errs.length} lỗi`, errs[0], { id: "editor-validate" });
    } else {
      setEditorStatus("ok", "✓ Hợp lệ");
      notify.toast("ok", "Schema hợp lệ", `${(parsed.steps || []).length} bước`, { id: "editor-validate", duration: 2500 });
    }
  } catch (e) {
    setEditorStatus("err", "JSON lỗi: " + e.message);
    notify.toast("error", "JSON không hợp lệ", e.message, { id: "editor-validate" });
  }
});

// Revert từ storage
$("edRevert").addEventListener("click", async () => {
  if (!state.currentId) {
    notify.toast("warn", "Chưa mở kịch bản nào", null, { id: "editor-revert" });
    return;
  }
  if (state.dirty && !confirm("Bỏ mọi thay đổi chưa lưu và khôi phục từ storage?")) return;

  const r = await send({ type: MSG.LIST_SCENARIOS });
  if (!r.ok) {
    notify.toast("error", "Không tải được", r.error, { id: "editor-revert" });
    return;
  }
  const sc = (r.items || []).find(x => x.id === state.currentId);
  if (!sc) {
    notify.toast("error", "Kịch bản không tồn tại trong storage", null, { id: "editor-revert" });
    return;
  }

  state.currentScenario = JSON.parse(JSON.stringify(sc));
  state.dirty = false;
  renderEditor();
  $("edHeader").classList.remove("dirty");
  updateTabTitle();
  setEditorStatus("ok", "↺ Đã khôi phục từ storage");
  notify.toast("ok", "Đã khôi phục", sc.id, { id: "editor-revert", duration: 2500 });
  setTimeout(() => setEditorStatus("", ""), 2000);
});

$("edSave").addEventListener("click", async () => {
  let parsed;
  try { parsed = JSON.parse($("editor").value); }
  catch (e) {
    setEditorStatus("err", "JSON lỗi: " + e.message);
    notify.toast("error", "Không thể lưu", "JSON lỗi: " + e.message, { id: "editor-save" });
    return;
  }

  const errs = validateScenario(parsed);
  if (errs.length) {
    setEditorStatus("err", "Schema lỗi: " + errs[0]);
    notify.toast("error", "Không thể lưu", "Schema lỗi: " + errs[0], { id: "editor-save" });
    return;
  }

  // ⭐ FIX race: set _justSaved TRƯỚC khi send
  state._justSaved = Date.now();
  setStatus("busy", "Đang lưu...");

  const r = await send({ type: MSG.SAVE_SCENARIO, scenario: parsed });
  if (r.ok) {
    state.dirty = false;
    state.currentScenario = parsed;
    state.currentId = parsed.id;
    $("edHeader").classList.remove("dirty");
    updateTabTitle();
    setEditorStatus("ok", "Đã lưu");
    setStatus("ok", "Đã lưu: " + parsed.id);
    notify.toast("ok", "Đã lưu kịch bản", parsed.id, { id: "editor-save", duration: 3000 });
    await loadScenarios(true);
  } else {
    state._justSaved = 0;  // reset nếu fail
    setEditorStatus("err", "Lỗi lưu: " + r.error);
    notify.toast("error", "Lưu thất bại", r.error, {
      id: "editor-save",
      duration: 8000,
      actions: [
        { label: "Thử lại", variant: "primary", onClick: () => $("edSave").click() }
      ]
    });
  }
});

$("edDel").addEventListener("click", async () => {
  if (!state.currentId) return;
  if (!confirm(`Xóa kịch bản "${state.currentId}"?`)) return;
  const r = await send({ type: MSG.DELETE_SCENARIO, scenarioId: state.currentId });
  if (r.ok) {
    notify.toast("ok", "Đã xóa kịch bản", state.currentId, { id: "editor-del" });
    state.currentId = null;
    state._justSaved = Date.now();
    await loadScenarios(false);
    clearEditor();
  } else {
    notify.toast("error", "Xóa thất bại", r.error, { id: "editor-del" });
  }
});

$("edOpenDesigner").addEventListener("click", () => openDesigner(state.currentId));

function doNew() {
  if (state.dirty && !confirm("Có thay đổi chưa lưu. Tạo mới và bỏ thay đổi?")) return;
  const newId = "scenario." + Date.now().toString(36);
  const demo = {
    $schema: SCHEMA_ID,
    tool: TOOL_NAME,
    id: newId,
    name: newId,
    version: "1.0.0",
    inputs: {},
    steps: [{ type: "log", level: "info", message: "Bắt đầu" }]
  };
  state.currentId = demo.id;
  state.currentScenario = demo;
  state.dirty = true;
  renderEditor();
  $("edHeader").classList.add("dirty");
  updateTabTitle();
  renderSidebar();
  notify.toast("info", "Đã tạo kịch bản mới", newId + " (chưa lưu)", { id: "editor-new" });
}

function doExportCurrent() {
  if (!state.currentScenario) return;
  const blob = new Blob([JSON.stringify(state.currentScenario, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = (state.currentScenario.id || "scenario") + ".paw.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  notify.toast("ok", "Đã export", a.download, { id: "editor-export" });
}

async function doExportAll() {
  const r = await send({ type: MSG.LIST_SCENARIOS });
  if (!r.ok) {
    notify.toast("error", "Lỗi export", r.error);
    return;
  }
  const pack = {
    $schema: "penautoweb/1.0",
    tool: TOOL_NAME,
    kind: "pack",
    version: "1.0.0",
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
  notify.toast("ok", "Đã export pack", `${(r.items || []).length} kịch bản`, { id: "editor-export-all" });
}

$("scenarioFileInput").onchange = (e) => {
  const f = e.target.files[0];
  if (!f) return;

  notify.progress.start(`Đang import ${f.name}…`);

  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const data = JSON.parse(/** @type {string} */ (reader.result));
      if (data && data.kind === "pack" && Array.isArray(data.scenarios)) {
        const total = data.scenarios.length;
        let count = 0;
        for (let i = 0; i < total; i++) {
          const sc = data.scenarios[i];
          notify.progress.update(((i + 1) / total) * 100, `Đang import kịch bản ${i + 1}/${total}`);
          if (!sc || !sc.id) continue;
          await send({ type: MSG.SAVE_SCENARIO, scenario: sc });
          count++;
        }
        state._justSaved = Date.now();
        await loadScenarios(false);
        notify.progress.stop();
        notify.toast("ok", "Đã import pack", `${count} kịch bản`, { id: "editor-import" });
      } else {
        await send({ type: MSG.SAVE_SCENARIO, scenario: data });
        state._justSaved = Date.now();
        await loadScenarios(false);
        loadScenario(data.id);
        notify.progress.stop();
        notify.toast("ok", "Đã import kịch bản", data.id, { id: "editor-import" });
      }
    } catch (err) {
      notify.progress.stop();
      notify.toast("error", "Import thất bại", err.message, { id: "editor-import" });
    }
    $("scenarioFileInput").value = "";
  };
  reader.onerror = () => {
    notify.progress.stop();
    notify.toast("error", "Đọc file thất bại", null, { id: "editor-import" });
  };
  reader.readAsText(f);
};

// ============================================================
// VAULT — MASTER
// ============================================================

function resetAutoLockTimer() {
  if (state._autoLockTimer) {
    clearTimeout(state._autoLockTimer);
    state._autoLockTimer = null;
  }
  if (!state.vaultUnlocked) return;
  state._autoLockTimer = setTimeout(async () => {
    if (!state.vaultUnlocked) return;
    await send({ type: MSG.VAULT_LOCK });
    state.vaultUnlocked = false;
    state.vaultCache = {};
    state._autoLockTimer = null;
    refreshVault();
    notify.toast("warn", "Vault tự động khóa", "Sau 30 phút không hoạt động", { id: "vault-autolock", duration: 8000 });
  }, AUTO_LOCK_MS);
}

["mousemove", "keydown", "click", "focus"].forEach(evt => {
  document.addEventListener(evt, () => {
    if (state.vaultUnlocked) resetAutoLockTimer();
  }, { passive: true });
});

async function refreshVault() {
  const list = $("vaultList");
  const st = $("vaultStatus");
  const actions = $("vaultActions");

  const r = await send({ type: MSG.VAULT_LIST });

  if (!r.ok) {
    state.vaultUnlocked = false;
    state.vaultCache = {};
    st.textContent = r.vaultLocked ? "Chưa mở khóa" : ("Lỗi: " + (r.error || "?"));
    st.className = "vault-status" + (r.vaultLocked ? "" : " err");
    $("vaultLock").disabled = true;
    $("vaultUnlock").disabled = false;
    actions.style.display = "none";
    if (state._autoLockTimer) { clearTimeout(state._autoLockTimer); state._autoLockTimer = null; }
    list.innerHTML = emojisToSvg(`<div class="vault-empty">
      <span class="icon">🔐</span>
      Nhập passphrase và bấm Unlock để xem vault.
    </div>`);
    return;
  }

  state.vaultUnlocked = true;
  if (state._autoLockTimer === null) resetAutoLockTimer();

  actions.style.display = "";
  $("vaultLock").disabled = false;
  $("vaultUnlock").disabled = true;

  const cache = {};
  for (const name of r.keys) {
    const v = await send({ type: MSG.VAULT_GET, name });
    cache[name] = v.value || {};
  }
  state.vaultCache = cache;

  st.textContent = `Đã mở khóa — ${r.keys.length} mục`;
  st.className = "vault-status ok";

  renderVaultList();
}

function renderVaultList() {
  const list = $("vaultList");
  const filter = (state.vaultSearch || "").toLowerCase();

  let items = Object.entries(state.vaultCache).map(([name, val]) => ({ name, ...val }));
  if (filter) {
    items = items.filter(it =>
      it.name.toLowerCase().includes(filter) ||
      (it.username || "").toLowerCase().includes(filter) ||
      (it.note || "").toLowerCase().includes(filter)
    );
  }
  items.sort((a, b) => a.name.localeCompare(b.name));

  if (!items.length) {
    list.innerHTML = emojisToSvg(`<div class="vault-empty">
      <span class="icon">📭</span>
      ${Object.keys(state.vaultCache).length === 0
        ? "Vault trống. Bấm ➕ Thêm mới để tạo credential đầu tiên."
        : "Không có credential khớp bộ lọc."}
    </div>`);
    return;
  }

  list.innerHTML = emojisToSvg(`
    <table class="vault-table">
      <thead>
        <tr>
          <th style="width:22%">Tên</th>
          <th style="width:20%">Username</th>
          <th style="width:20%">Password</th>
          <th style="width:18%">Ghi chú</th>
          <th class="actions"></th>
        </tr>
      </thead>
      <tbody>
        ${items.map(it => `
          <tr data-name="${esc(it.name)}">
            <td class="name" title="${esc(it.name)}">${esc(it.name)}</td>
            <td class="user" title="${esc(it.username || "")}">${esc(it.username || "(trống)")}</td>
            <td class="pw" data-pw="${esc(it.password || "")}">
              ${it.password ? "••••••••" : "(trống)"}
            </td>
            <td class="note" title="${esc(it.note || "")}">${esc(it.note || "")}</td>
            <td class="actions">
              <button class="vault-copy-user primary" data-name="${esc(it.name)}" title="Copy username">👤</button>
              <button class="vault-copy-pass primary" data-name="${esc(it.name)}" title="Copy password">🔑</button>
              <button class="vault-reveal" data-name="${esc(it.name)}" title="Hiện/ẩn password">👁</button>
              <button class="vault-edit" data-name="${esc(it.name)}" title="Sửa">✏</button>
              <button class="vault-del danger" data-name="${esc(it.name)}" title="Xóa">🗑</button>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>`);

  list.querySelectorAll(".vault-reveal").forEach(b => {
    b.addEventListener("click", () => {
      const td = b.closest("tr").querySelector(".pw");
      const isRevealed = td.dataset.revealed === "1";
      const pw = td.dataset.pw || "";
      if (!pw) return;
      if (isRevealed) {
        td.textContent = "••••••••";
        td.dataset.revealed = "0";
      } else {
        td.textContent = pw;
        td.dataset.revealed = "1";
      }
    });
  });

  list.querySelectorAll(".vault-copy-user").forEach(b => {
    b.addEventListener("click", async () => {
      const name = b.dataset.name;
      const v = state.vaultCache[name] || {};
      const user = v.username || "";
      if (!user) {
        notify.toast("warn", "Không có username", `"${name}" không có username để copy`, { id: "vault-copy" });
        return;
      }
      try {
        await navigator.clipboard.writeText(user);
        notify.toast("ok", "Đã copy username", name, { id: "vault-copy", duration: 2000 });
      } catch (e) {
        notify.toast("warn", "Copy thất bại", e.message, { id: "vault-copy" });
      }
    });
  });

  list.querySelectorAll(".vault-copy-pass").forEach(b => {
    b.addEventListener("click", async () => {
      const name = b.dataset.name;
      const v = state.vaultCache[name] || {};
      const pw = v.password || "";
      if (!pw) {
        notify.toast("warn", "Không có password", `"${name}" không có password để copy`, { id: "vault-copy" });
        return;
      }
      try {
        await navigator.clipboard.writeText(pw);
        notify.toast("ok", "Đã copy password", name, { id: "vault-copy", duration: 2000 });
      } catch (e) {
        notify.toast("warn", "Copy thất bại", e.message, { id: "vault-copy" });
      }
    });
  });

  list.querySelectorAll(".vault-edit").forEach(b => {
    b.addEventListener("click", () => openVaultEditDialog("edit", b.dataset.name));
  });

  list.querySelectorAll(".vault-del").forEach(b => {
    b.addEventListener("click", async () => {
      const name = b.dataset.name;
      if (!confirm(`Xóa credential "${name}"?`)) return;
      const r = await send({ type: MSG.VAULT_REMOVE, name });
      if (r.ok) {
        notify.toast("ok", "Đã xóa credential", name, { id: "vault-del" });
        refreshVault();
      } else {
        notify.toast("error", "Xóa thất bại", r.error, { id: "vault-del" });
      }
    });
  });
}

$("vaultUnlock").addEventListener("click", async () => {
  const pass = $("vaultPass").value;
  if (!pass) {
    notify.toast("warn", "Chưa nhập passphrase", null, { id: "vault-unlock" });
    return;
  }
  setStatus("busy", "Đang mở khóa...");
  const r = await send({ type: MSG.VAULT_UNLOCK, passphrase: pass });
  if (r.ok) {
    $("vaultPass").value = "";
    setStatus("ok", `Đã mở khóa — ${r.keys.length} mục`);
    notify.toast("ok", "Đã mở khóa vault", `${r.keys.length} credential`, { id: "vault-unlock", duration: 2500 });
    refreshVault();
  } else {
    setStatus("err", "Lỗi vault");
    notify.toast("warn", "Mở khóa thất bại",
      r.badPass ? "Passphrase sai" : r.error,
      { id: "vault-unlock", duration: 6000 });
  }
});

$("vaultPass").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("vaultUnlock").click();
});

$("vaultLock").addEventListener("click", async () => {
  await send({ type: MSG.VAULT_LOCK });
  state.vaultUnlocked = false;
  state.vaultCache = {};
  if (state._autoLockTimer) { clearTimeout(state._autoLockTimer); state._autoLockTimer = null; }
  $("vaultPass").value = "";
  notify.toast("info", "Đã khóa vault", null, { id: "vault-lock", duration: 2500 });
  refreshVault();
});

$("vaultSearch").addEventListener("input", () => {
  state.vaultSearch = $("vaultSearch").value;
  renderVaultList();
});

function openVaultEditDialog(mode, name) {
  state.vaultEditing = { mode, name: name || "" };
  const dlg = $("vaultEditDialog");
  const title = $("vaultEditTitle");
  const nameInput = $("vaultEditName");
  const userInput = $("vaultEditUser");
  const passInput = $("vaultEditPass");
  const noteInput = $("vaultEditNote");
  const noteMsg = $("vaultEditNoteMsg");

  noteMsg.textContent = "";
  noteMsg.className = "dialog-note";

  if (mode === "edit" && name) {
    const v = state.vaultCache[name] || {};
    title.innerHTML = emojisToSvg("✏ Sửa credential");
    nameInput.value = name;
    nameInput.disabled = true;
    userInput.value = v.username || "";
    passInput.value = v.password || "";
    noteInput.value = v.note || "";
    passInput.type = "password";
  } else {
    title.innerHTML = emojisToSvg("➕ Thêm credential mới");
    nameInput.value = "";
    nameInput.disabled = false;
    userInput.value = "";
    passInput.value = "";
    noteInput.value = "";
    passInput.type = "password";
  }

  dlg.hidden = false;
  setTimeout(() => {
    if (mode === "edit") userInput.focus();
    else nameInput.focus();
  }, 0);
}

$("vaultEditTogglePass").addEventListener("click", () => {
  const p = $("vaultEditPass");
  p.type = p.type === "password" ? "text" : "password";
});

$("vaultEditCancel").addEventListener("click", () => {
  $("vaultEditDialog").hidden = true;
  state.vaultEditing = null;
});

$("vaultEditSave").addEventListener("click", async () => {
  const name = $("vaultEditName").value.trim();
  const username = $("vaultEditUser").value;
  const password = $("vaultEditPass").value;
  const note = $("vaultEditNote").value;
  const noteMsg = $("vaultEditNoteMsg");

  if (!name) {
    noteMsg.textContent = "Chưa nhập tên credential.";
    noteMsg.className = "dialog-note err";
    return;
  }

  if (state.vaultEditing?.mode === "add" && state.vaultCache[name]) {
    noteMsg.textContent = `Tên "${name}" đã tồn tại. Chọn tên khác.`;
    noteMsg.className = "dialog-note err";
    return;
  }

  const value = { username, password, note, ts: Date.now() };

  const r = await send({ type: MSG.VAULT_PUT, name, value });
  if (r.ok) {
    $("vaultEditDialog").hidden = true;
    state.vaultEditing = null;
    notify.toast("ok", "Đã lưu credential", name, { id: "vault-edit", duration: 2500 });
    refreshVault();
  } else {
    noteMsg.textContent = "Lỗi: " + r.error;
    noteMsg.className = "dialog-note err";
  }
});

$("vaultAddNew").addEventListener("click", () => openVaultEditDialog("add"));

$("vaultChangePass").addEventListener("click", () => {
  $("vaultOldPass").value = "";
  $("vaultNewPass").value = "";
  $("vaultNewPass2").value = "";
  $("vaultPassMsg").textContent = "";
  $("vaultPassMsg").className = "dialog-note";
  $("vaultPassDialog").hidden = false;
  setTimeout(() => $("vaultOldPass").focus(), 0);
});

$("vaultPassCancel").addEventListener("click", () => {
  $("vaultPassDialog").hidden = true;
});

$("vaultPassSave").addEventListener("click", async () => {
  const oldPass = $("vaultOldPass").value;
  const newPass = $("vaultNewPass").value;
  const newPass2 = $("vaultNewPass2").value;
  const msg = $("vaultPassMsg");

  if (!oldPass || !newPass) {
    msg.textContent = "Nhập đầy đủ pass cũ và pass mới.";
    msg.className = "dialog-note err";
    return;
  }
  if (newPass !== newPass2) {
    msg.textContent = "Pass mới và xác nhận không khớp.";
    msg.className = "dialog-note err";
    return;
  }
  if (newPass.length < 6) {
    msg.textContent = "Pass mới phải ≥ 6 ký tự.";
    msg.className = "dialog-note warn";
    return;
  }

  setStatus("busy", "Đang đổi passphrase...");
  const r = await send({ type: MSG.VAULT_CHANGE_PASS, oldPass, newPass });
  if (r.ok) {
    $("vaultPassDialog").hidden = true;
    setStatus("ok", "Đã đổi passphrase");
    notify.toast("ok", "Đã đổi passphrase", null, { id: "vault-chpass", duration: 2500 });
  } else {
    msg.textContent = r.badPass ? "Pass cũ sai." : "Lỗi: " + r.error;
    msg.className = "dialog-note err";
  }
});

$("vaultClearAll").addEventListener("click", async () => {
  const count = Object.keys(state.vaultCache).length;
  if (count === 0) {
    notify.toast("info", "Vault đã trống", null, { id: "vault-clear" });
    return;
  }
  if (!confirm(`Xóa TOÀN BỘ ${count} credential trong vault?\nKhông thể hoàn tác!`)) return;
  if (!confirm("Xác nhận lần cuối — TOÀN BỘ credential sẽ bị xóa vĩnh viễn.")) return;

  const r = await send({ type: MSG.VAULT_CLEAR });
  if (r.ok) {
    notify.toast("ok", "Đã xóa toàn bộ vault", `${count} credential`, { id: "vault-clear" });
    refreshVault();
  } else {
    notify.toast("error", "Xóa thất bại", r.error, { id: "vault-clear" });
  }
});

// ---- Export / Import encrypted vault ----
$("vaultExport").addEventListener("click", async () => {
  try {
    const o = await chrome.storage.local.get("paw:vault.data");
    const blob = o["paw:vault.data"];
    if (!blob) {
      notify.toast("warn", "Vault trống", "Không có gì để export", { id: "vault-export" });
      return;
    }

    const pack = {
      kind: "penautoweb-vault",
      version: "1.0",
      exportedAt: new Date().toISOString(),
      blob
    };
    const filename = "penautoweb-vault-" + new Date().toISOString().slice(0, 10) + ".paw-vault.json";
    const blobObj = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blobObj);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    notify.toast("ok", "Đã export vault", filename, { id: "vault-export" });
  } catch (e) {
    notify.toast("error", "Export thất bại", e.message, { id: "vault-export" });
  }
});

$("vaultImport").addEventListener("click", () => {
  $("vaultImportInput").click();
});

$("vaultImportInput").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (!f) return;

  if (!confirm(
    "Import vault sẽ GHI ĐÈ toàn bộ vault hiện tại.\n\n" +
    "Sau khi import, bạn cần unlock lại bằng passphrase của file đó.\n\n" +
    "Tiếp tục?"
  )) { e.target.value = ""; return; }

  notify.progress.start(`Đang đọc ${f.name}…`);
  try {
    const text = await f.text();
    const pack = JSON.parse(text);
    if (!pack || pack.kind !== "penautoweb-vault" || !pack.blob) {
      throw new Error("File không đúng định dạng .paw-vault.json");
    }
    if (pack.blob.v !== 1 || !pack.blob.salt || !pack.blob.iv || !pack.blob.ct) {
      throw new Error("Blob vault không hợp lệ");
    }

    await chrome.storage.local.set({ "paw:vault.data": pack.blob });
    try { await chrome.storage.session.remove("paw:vault.pass"); } catch {}

    state.vaultUnlocked = false;
    state.vaultCache = {};
    if (state._autoLockTimer) { clearTimeout(state._autoLockTimer); state._autoLockTimer = null; }

    notify.progress.stop();
    notify.toast("ok", "Đã import vault", "Nhập passphrase để unlock", {
      id: "vault-import",
      duration: 6000
    });
    refreshVault();
  } catch (err) {
    notify.progress.stop();
    notify.toast("error", "Import thất bại", err.message, { id: "vault-import" });
  }
  e.target.value = "";
});

// ============================================================
// LOG
// ============================================================
function renderLog() {
  const body = $("logBody");
  const f = state.logFilter;
  const items = state.logs.filter(e => {
    if (f.level !== "all" && e.level !== f.level) return false;
    if (f.type !== "all" && e.type !== f.type) return false;
    if (f.search && !(e.msg || "").toLowerCase().includes(f.search)) return false;
    return true;
  });
  $("logBadge").textContent = state.logs.length;
  if (!items.length) {
    body.innerHTML = `<div class="log-empty">${state.logs.length ? "Không có dòng nào khớp bộ lọc" : "Chưa có nhật ký"}</div>`;
    return;
  }
  body.innerHTML = items.slice(-2000).map(e => {
    const ts = new Date(e.ts).toTimeString().slice(0, 8);
    const cls = ["log-row", "lv-" + e.level];
    if (e.type === "flow") cls.push("k-flow");
    else if (e.type === "scenario") cls.push("k-scenario");
    else if (e.type === "step") {
      if (e.state === "running") cls.push("k-step-pending");
      else if (e.state === "error") cls.push("k-step-error");
      else cls.push("k-step-end");
    }
    const icon = emojisToSvg(e.icon) || ({ info: UI_ICONS.dot, warn: UI_ICONS.warn, error: UI_ICONS.close, debug: UI_ICONS.dot }[e.level] || UI_ICONS.dot);
    const dur = e.duration != null
      ? (e.duration < 1000 ? e.duration + "ms" : (e.duration / 1000).toFixed(1) + "s")
      : "";
    const durClass = e.duration > 10000 ? "dur very-slow" : e.duration > 3000 ? "dur slow" : "dur";
    const typeLabel = e.stepType || e.type || "";
    return `<div class="${cls.join(" ")}">
      <span class="ts">${ts}</span>
      <span class="icon">${icon}</span>
      <span class="type">${esc(typeLabel)}</span>
      <span class="msg">${emojisToSvg(esc(e.msg))}</span>
      <span class="${durClass}">${dur}</span>
    </div>`;
  }).join("");
}

$("logSearch").addEventListener("input", () => {
  state.logFilter.search = $("logSearch").value.trim().toLowerCase();
  renderLog();
});
$("logLevelFilter").addEventListener("change", () => {
  state.logFilter.level = $("logLevelFilter").value;
  renderLog();
});
$("logTypeFilter").addEventListener("change", () => {
  state.logFilter.type = $("logTypeFilter").value;
  renderLog();
});
$("logClear").addEventListener("click", async () => {
  await send({ type: MSG.CLEAR_LOG });
  state.logs = [];
  renderLog();
  notify.toast("info", "Đã xóa log", null, { id: "log-clear" });
});
$("logExport").addEventListener("click", () => {
  if (!state.logs.length) {
    notify.toast("warn", "Không có gì để xuất", null, { id: "log-export" });
    return;
  }
  const lines = state.logs.map(e => {
    const ts = new Date(e.ts).toISOString();
    const dur = e.duration != null ? ` (${e.duration}ms)` : "";
    const tag = e.stepType ? `[${e.stepType}] ` : "";
    return `${ts} [${e.level.toUpperCase()}] ${tag}${e.msg}${dur}`;
  });
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "penautoweb-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".log";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  notify.toast("ok", "Đã export log", `${state.logs.length} dòng`, { id: "log-export" });
});

async function pollLog() {
  const r = await send({ type: MSG.GET_LOG });
  if (r.ok && Array.isArray(r.items)) {
    state.logs = r.items.map(e => ({
      ts: new Date(e.ts).getTime(),
      level: e.level,
      msg: e.msg,
      type: e.type || "msg",
      stepType: e.stepType || "",
      duration: e.duration,
      icon: e.icon,
      state: e.state
    }));
    if (state.activeTab === "log") renderLog();
    $("logBadge").textContent = state.logs.length;
    updateStatusMeta();
  }
}
setInterval(pollLog, 1500);

// ============================================================
// FILES TAB
// ============================================================
async function refreshFiles() {
  const st = $("fileStatus");
  st.textContent = "Đang tải…";
  const r = await send({ type: MSG.FILE_LIST });
  if (!r.ok) {
    st.textContent = "Lỗi: " + r.error;
    return;
  }
  state.files = r.files || [];
  renderFiles();
  $("filesBadge").textContent = state.files.length;
  $("setFileCount").textContent = state.files.length;
  st.textContent = `${state.files.length} file`;
  updateStatusMeta();
}

function renderFiles() {
  const list = $("fileList");
  const filter = ($("fileFilter").value || "").toLowerCase();
  const typeFilter = $("fileTypeFilter").value;

  let items = state.files.filter(f => {
    if (filter && !f.name.toLowerCase().includes(filter)) return false;
    if (typeFilter !== "all") {
      const ext = (f.name.split(".").pop() || "").toLowerCase();
      if (ext !== typeFilter) return false;
    }
    return true;
  });

  if (!items.length) {
    list.innerHTML = `<div class="files-empty">${state.files.length ? "Không có file khớp bộ lọc" : "Chưa có file nào. Bấm Upload để thêm."}</div>`;
    return;
  }

  list.innerHTML = emojisToSvg(`
    <table class="files-table">
      <thead>
        <tr>
          <th>Tên file</th>
          <th style="width:90px">Loại</th>
          <th style="width:100px">Kích thước</th>
          <th style="width:220px"></th>
        </tr>
      </thead>
      <tbody>
        ${items.map(f => {
          const ext = (f.name.split(".").pop() || "").toLowerCase();
          const cls = ["csv","xlsx","xls","ods","json","txt"].includes(ext) ? ext : "other";
          const size = f.size < 1024 ? f.size + " B" : f.size < 1024 * 1024 ? (f.size / 1024).toFixed(1) + " KB" : (f.size / 1024 / 1024).toFixed(2) + " MB";
          return `<tr data-name="${esc(f.name)}">
            <td><span class="name" data-preview="${esc(f.name)}">${esc(f.name)}</span></td>
            <td><span class="type ${cls}">${ext || "?"}</span></td>
            <td class="size">${size}</td>
            <td class="actions">
              <button class="file-preview" data-name="${esc(f.name)}">👁 Xem</button>
              <button class="file-download" data-name="${esc(f.name)}">📥 Tải</button>
              <button class="file-delete danger" data-name="${esc(f.name)}">🗑 Xóa</button>
            </td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>`);

  list.querySelectorAll(".file-preview").forEach(el => {
    el.addEventListener("click", () => previewFile(el.dataset.name));
  });
  list.querySelectorAll(".name[data-preview]").forEach(el => {
    el.addEventListener("click", () => previewFile(el.dataset.preview));
  });
  list.querySelectorAll(".file-download").forEach(el => {
    el.addEventListener("click", () => downloadFile(el.dataset.name));
  });
  list.querySelectorAll(".file-delete").forEach(el => {
    el.addEventListener("click", () => deleteFile(el.dataset.name));
  });
}

async function previewFile(name) {
  const r = await send({ type: MSG.FILE_GET, name });
  if (!r.ok) {
    notify.toast("error", "Không đọc được file", r.error, { id: "file-preview" });
    return;
  }
  const ext = (name.split(".").pop() || "").toLowerCase();

  let content;
  if (["csv", "txt", "json"].includes(ext)) {
    content = r.data;
    if (content.length > 20000) content = content.slice(0, 20000) + "\n\n... (đã cắt bớt)";
  } else {
    content = `[File nhị phân ${ext.toUpperCase()} — ${r.data.length} ký tự base64]\n\n` +
              `Kích thước thực: ~${Math.round(r.data.length * 0.75)} bytes\n` +
              `Bấm 📥 để tải xuống và mở bằng Excel.`;
  }

  const dlg = document.createElement("div");
  dlg.className = "file-preview-dialog";
  dlg.id = "filePreviewDialog";
  dlg.innerHTML = emojisToSvg(`
    <div class="file-preview-card">
      <div class="file-preview-head">
        <span>📄</span>
        <span class="file-name">${esc(name)}</span>
        <button id="fpClose" style="background:transparent;border:none;color:var(--text-3);font-size:18px;cursor:pointer">✕</button>
      </div>
      <div class="file-preview-body">${esc(content)}</div>
      <div class="file-preview-foot">
        <button id="fpDownload">📥 Tải xuống</button>
        <button id="fpCloseBtn">Đóng</button>
      </div>
    </div>`);
  document.body.appendChild(dlg);
  const close = () => dlg.remove();
  $("fpClose").onclick = close;
  $("fpCloseBtn").onclick = close;
  $("fpDownload").onclick = () => { downloadFile(name); close(); };
  dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
}

async function downloadFile(name) {
  const r = await send({ type: MSG.FILE_DOWNLOAD, name });
  if (r.ok) {
    notify.toast("ok", "Đã tải xuống", name, { id: "file-download" });
  } else {
    notify.toast("error", "Tải thất bại", r.error, { id: "file-download" });
  }
}

async function deleteFile(name) {
  if (!confirm(`Xóa file "${name}"?`)) return;
  const r = await send({ type: MSG.FILE_REMOVE, name });
  if (r.ok) {
    notify.toast("ok", "Đã xóa file", name, { id: "file-delete" });
    refreshFiles();
  } else {
    notify.toast("error", "Xóa thất bại", r.error, { id: "file-delete" });
  }
}

$("fileUpload").addEventListener("click", () => $("fileInput").click());
$("fileRefresh").addEventListener("click", refreshFiles);
$("fileFilter").addEventListener("input", renderFiles);
$("fileTypeFilter").addEventListener("change", renderFiles);

$("fileInput").addEventListener("change", async (e) => {
  const files = e.target.files;
  if (!files.length) return;

  const total = files.length;
  notify.progress.start(`Đang upload 0/${total}…`);

  for (let i = 0; i < total; i++) {
    const file = files[i];
    notify.progress.update(((i) / total) * 100, `Đang upload ${i + 1}/${total}: ${file.name}`);
    try {
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      const isText = ["csv", "txt", "json"].includes(ext);
      let data;
      if (isText) {
        data = await file.text();
      } else {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = "";
        const CH = 0x8000;
        for (let k = 0; k < bytes.length; k += CH) {
          bin += String.fromCharCode.apply(null, bytes.subarray(k, k + CH));
        }
        data = btoa(bin);
      }
      const r = await send({
        type: MSG.FILE_UPLOAD,
        name: file.name,
        data,
        mime: file.type
      });
      if (!r.ok) throw new Error(r.error);
    } catch (err) {
      notify.progress.stop();
      notify.toast("error", `Upload thất bại: ${file.name}`, err.message, { id: "file-upload" });
      $("fileInput").value = "";
      return;
    }
  }

  notify.progress.update(100, `Hoàn tất ${total}/${total}`);
  setTimeout(() => notify.progress.stop(), 300);
  notify.toast("ok", "Upload hoàn tất", `${total} file`, { id: "file-upload" });
  $("fileInput").value = "";
  refreshFiles();
});

// ============================================================
// SCHEDULE (v3.100.0) — lập lịch chạy scenario
// ============================================================
const SCHEDULE_MAX_PERIOD = 43200;
state.schedules = [];
state.schedEditId = null;
state.scenarioNames = {};

function fmtDateTime(ms) {
  if (!ms) return "—";
  return new Date(ms).toLocaleString("vi-VN", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}

function schedModeText(s) {
  if (s.mode === "once") return `Một lần · ${fmtDateTime(s.when)}`;
  return `Lặp lại · mỗi ${s.periodMinutes} phút`;
}

async function refreshSchedule() {
  const r = await send({ type: MSG.SCHEDULE_LIST });
  state.schedules = r.ok ? (r.schedules || []) : [];
  renderScheduleList();
}

async function loadScenarioNames() {
  const r = await send({ type: MSG.LIST_SCENARIOS });
  if (r.ok && Array.isArray(r.items)) {
    state.scenarioNames = {};
    for (const sc of r.items) state.scenarioNames[sc.id] = sc.name || sc.id;
  }
}

function renderScheduleList() {
  const list = $("schedList");
  const scName = (id) => state.scenarioNames[id] || id || "(đã xóa)";

  if (!state.schedules.length) {
    list.innerHTML = `<div class="vault-empty">
      <span class="icon"><svg viewBox="0 0 16 16" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8.5" r="5"/><path d="M8 5.5v3l2 1.4M6 2h4"/></svg></span>
      Chưa có lịch chạy. Bấm "Thêm lịch" để hẹn giờ chạy scenario.
    </div>`;
    return;
  }

  list.innerHTML = `
    <table class="vault-table">
      <thead>
        <tr>
          <th style="width:22%">Scenario</th>
          <th style="width:26%">Lịch</th>
          <th style="width:10%">Trạng thái</th>
          <th style="width:16%">Chạy lần cuối</th>
          <th style="width:6%">Số lần</th>
          <th class="actions"></th>
        </tr>
      </thead>
      <tbody>
        ${state.schedules.map(s => `
          <tr data-id="${esc(s.id)}" class="${s.enabled ? "" : "sched-row-off"}">
            <td class="name" title="${esc(scName(s.scenarioId))}">${esc(scName(s.scenarioId))}</td>
            <td>${esc(schedModeText(s))}</td>
            <td>${s.enabled ? '<span class="sched-on">Bật</span>' : '<span class="sched-off">Tắt</span>'}</td>
            <td>${esc(fmtDateTime(s.lastRunAt))}</td>
            <td>${Number(s.runCount) || 0}</td>
            <td class="actions">
              <button class="vault-copy-user primary sched-run" data-id="${esc(s.id)}" title="Chạy ngay">
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3l9 5-9 5V3z"/></svg>
              </button>
              <button class="vault-reveal sched-toggle" data-id="${esc(s.id)}" title="${s.enabled ? "Tắt lịch" : "Bật lịch"}">
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${s.enabled
                  ? '<circle cx="8" cy="8" r="5"/><path d="M4.5 8h7"/>'
                  : '<circle cx="8" cy="8" r="5"/><path d="M5.5 8h5"/>'}</svg>
              </button>
              <button class="vault-edit sched-edit" data-id="${esc(s.id)}" title="Sửa">
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 2.5l3 3L6 13H3v-3z"/></svg>
              </button>
              <button class="vault-del danger sched-del" data-id="${esc(s.id)}" title="Xóa">
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h8M6.5 5V3.5h3V5M5 5l.6 8h4.8L11 5"/><path d="M7 7.5v3.5M9 7.5v3.5"/></svg>
              </button>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>`;

  list.querySelectorAll(".sched-run").forEach(b => {
    b.addEventListener("click", async () => {
      const r = await send({ type: MSG.SCHEDULE_RUN_NOW, id: b.dataset.id });
      if (r.ok) {
        notify.toast("ok", "Đã chạy ngay", `flowId: ${r.flowId}`, { id: "sched-run", duration: 2500 });
        refreshSchedule();
      } else {
        notify.toast("error", "Chạy ngay thất bại", r.error, { id: "sched-run" });
      }
    });
  });
  list.querySelectorAll(".sched-toggle").forEach(b => {
    b.addEventListener("click", async () => {
      const s = state.schedules.find(x => x.id === b.dataset.id);
      if (!s) return;
      const next = !s.enabled;
      const patch = { ...s, enabled: next };
      // Bật lại lịch once đã quá hạn → hẹn lại now + 60s
      if (next && s.mode === "once" && s.when <= Date.now()) {
        patch.when = Date.now() + 60_000;
      }
      const r = await send({ type: MSG.SCHEDULE_PUT, schedule: patch });
      if (r.ok) {
        notify.toast("ok", next ? "Đã bật lịch" : "Đã tắt lịch", schedModeText(r.schedule), { id: "sched-toggle", duration: 2500 });
        refreshSchedule();
      } else {
        notify.toast("error", "Cập nhật thất bại", r.error, { id: "sched-toggle" });
      }
    });
  });
  list.querySelectorAll(".sched-edit").forEach(b => {
    b.addEventListener("click", () => {
      const s = state.schedules.find(x => x.id === b.dataset.id);
      if (s) openSchedForm(s);
    });
  });
  list.querySelectorAll(".sched-del").forEach(b => {
    b.addEventListener("click", async () => {
      const s = state.schedules.find(x => x.id === b.dataset.id);
      if (!s) return;
      if (!confirm(`Xóa lịch chạy scenario "${state.scenarioNames[s.scenarioId] || s.scenarioId}"?`)) return;
      const r = await send({ type: MSG.SCHEDULE_REMOVE, id: s.id });
      if (r.ok) {
        notify.toast("ok", "Đã xóa lịch", "", { id: "sched-del", duration: 2500 });
        refreshSchedule();
      } else {
        notify.toast("error", "Xóa thất bại", r.error, { id: "sched-del" });
      }
    });
  });
}

function schedWhenInputValue(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

async function openSchedForm(existing) {
  await loadScenarioNames();
  const sel = $("schedScenario");
  const scenarioIds = Object.keys(state.scenarioNames);
  if (!scenarioIds.length) {
    notify.toast("warn", "Chưa có scenario", "Tạo scenario trong tab Editor trước.", { id: "sched-form" });
    return;
  }
  sel.innerHTML = scenarioIds.map(id =>
    `<option value="${esc(id)}">${esc(state.scenarioNames[id])}</option>`).join("");

  state.schedEditId = existing ? existing.id : null;
  const once = !existing || existing.mode === "once";
  document.querySelectorAll('input[name="schedMode"]').forEach(r => { r.checked = r.value === (once ? "once" : "interval"); });
  $("schedWhen").value = existing && existing.mode === "once"
    ? schedWhenInputValue(existing.when > Date.now() ? existing.when : Date.now() + 60_000)
    : schedWhenInputValue(Date.now() + 3600_000);
  $("schedPeriod").value = existing && existing.mode === "interval" ? existing.periodMinutes : 5;
  $("schedInputs").value = existing && existing.inputs && Object.keys(existing.inputs).length
    ? JSON.stringify(existing.inputs) : "";
  if (existing) sel.value = existing.scenarioId;
  syncSchedFormMode();
  $("schedForm").style.display = "";
  $("schedWhen").focus();
}

function closeSchedForm() {
  $("schedForm").style.display = "none";
  state.schedEditId = null;
}

function syncSchedFormMode() {
  const once = document.querySelector('input[name="schedMode"]:checked')?.value !== "interval";
  $("schedWhen").style.display = once ? "" : "none";
  $("schedPeriod").style.display = once ? "none" : "";
  $("schedPeriodLbl").style.display = once ? "none" : "";
}

async function saveSchedForm() {
  const scenarioId = $("schedScenario").value;
  const mode = document.querySelector('input[name="schedMode"]:checked')?.value || "once";
  const raw = {
    id: state.schedEditId || "sched_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6),
    scenarioId,
    mode,
    enabled: true
  };
  if (mode === "once") {
    const v = $("schedWhen").value;
    if (!v) {
      notify.toast("warn", "Thiếu thời điểm", "Chọn ngày giờ chạy.", { id: "sched-form" });
      return;
    }
    raw.when = new Date(v).getTime();
    if (!Number.isFinite(raw.when) || raw.when <= Date.now()) {
      notify.toast("warn", "Thời điểm không hợp lệ", "Phải ở tương lai.", { id: "sched-form" });
      return;
    }
  } else {
    const p = parseInt($("schedPeriod").value, 10);
    if (!Number.isInteger(p) || p < 1 || p > SCHEDULE_MAX_PERIOD) {
      notify.toast("warn", "Chu kỳ không hợp lệ", `Phút phải là số nguyên 1–${SCHEDULE_MAX_PERIOD}.`, { id: "sched-form" });
      return;
    }
    raw.periodMinutes = p;
  }
  const inputsText = $("schedInputs").value.trim();
  if (inputsText) {
    try {
      const parsed = JSON.parse(inputsText);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) raw.inputs = parsed;
      else throw new Error("phải là object");
    } catch (e) {
      notify.toast("warn", "Inputs JSON không hợp lệ", e.message, { id: "sched-form" });
      return;
    }
  }

  const r = await send({ type: MSG.SCHEDULE_PUT, schedule: raw });
  if (r.ok) {
    notify.toast("ok", state.schedEditId ? "Đã cập nhật lịch" : "Đã thêm lịch", schedModeText(r.schedule), { id: "sched-form", duration: 3000 });
    closeSchedForm();
    refreshSchedule();
  } else {
    notify.toast("error", "Lưu lịch thất bại", r.error, { id: "sched-form" });
  }
}

$("schedAdd").addEventListener("click", () => openSchedForm(null));
$("schedRefresh").addEventListener("click", refreshSchedule);
$("schedSave").addEventListener("click", saveSchedForm);
$("schedCancel").addEventListener("click", closeSchedForm);
document.querySelectorAll('input[name="schedMode"]').forEach(r =>
  r.addEventListener("change", syncSchedFormMode));

// ============================================================
// SETTINGS
// ============================================================
async function refreshSettings() {
  const s = await loadSettings();

  try {
    const all = await chrome.storage.local.get(null);
    const bytes = new Blob([JSON.stringify(all)]).size;
    const kb = (bytes / 1024).toFixed(1);
    const mb = (bytes / 1024 / 1024).toFixed(2);
    $("setStorageUsed").textContent = bytes > 1024 * 1024 ? `${mb} MB` : `${kb} KB`;
  } catch {
    $("setStorageUsed").textContent = "N/A";
  }
  $("setFileCount").textContent = state.files.length;

  $("setLogCap").value = s.logCap;
  $("setAutoScroll").checked = !!s.autoScroll;

  const setDefaultTab = $("setDefaultTab");
  const tabs = (await chrome.tabs.query({})).filter(t =>
    !t.url?.startsWith("chrome") && !t.url?.startsWith("edge") && !t.url?.startsWith("about")
  );
  setDefaultTab.innerHTML = `<option value="">Tab đang active</option>` +
    tabs.map(t => `<option value="${t.id}">${esc(t.title || t.url)}</option>`).join("");
  if (s.defaultTabId && tabs.some(t => t.id === s.defaultTabId)) {
    setDefaultTab.value = String(s.defaultTabId);
  }
}

$("setLogCap").addEventListener("change", async () => {
  const v = Math.max(100, Math.min(10000, parseInt($("setLogCap").value) || 2000));
  $("setLogCap").value = v;
  await saveSettings({ logCap: v });
  notify.toast("ok", "Đã lưu cài đặt", `Giới hạn log = ${v} dòng`, { id: "settings-logcap", duration: 2500 });
});

$("setAutoScroll").addEventListener("change", async () => {
  const on = $("setAutoScroll").checked;
  await saveSettings({ autoScroll: on });
  notify.toast("ok", "Đã lưu cài đặt", `Auto-scroll log: ${on ? "BẬT" : "TẮT"}`, { id: "settings-autoscroll", duration: 2500 });
});

$("setDefaultTab").addEventListener("change", async () => {
  const v = $("setDefaultTab").value;
  await saveSettings({ defaultTabId: v ? Number(v) : null });
  notify.toast("ok", "Đã lưu cài đặt",
    "Tab đích mặc định: " + (v ? `#${v}` : "tab đang active"),
    { id: "settings-defaulttab", duration: 2500 });
});

$("setClearAll").addEventListener("click", async () => {
  if (!confirm("Xóa TOÀN BỘ dữ liệu (scenario, vault, log, file, settings)? Không thể hoàn tác!")) return;
  if (!confirm("Xác nhận lần cuối?")) return;
  notify.progress.start("Đang xóa toàn bộ dữ liệu…");
  try {
    const all = await chrome.storage.local.get(null);
    for (const k of Object.keys(all)) await chrome.storage.local.remove(k);
    try { await chrome.storage.session.clear(); } catch {}
    await send({ type: MSG.CLEAR_LOG });
    state.logs = [];
    state.scenarios = [];
    state.files = [];
    state.currentId = null;
    state.vaultUnlocked = false;
    state.vaultCache = {};
    if (state._autoLockTimer) { clearTimeout(state._autoLockTimer); state._autoLockTimer = null; }
    clearEditor();
    await loadScenarios(false);
    renderLog();
    refreshFiles();
    refreshSettings();
    refreshVault();
    notify.progress.stop();
    notify.toast("ok", "Đã xóa toàn bộ dữ liệu", null, { id: "settings-clear", duration: 3500 });
  } catch (e) {
    notify.progress.stop();
    notify.toast("error", "Xóa thất bại", e.message, { id: "settings-clear" });
  }
});

// ============================================================
// EVENT TỪ BACKGROUND (vẫn dùng statusbar cho persistent state)
// ============================================================
chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== MSG.EVT || !msg.event) return;
  const e = msg.event;
  if (e.type === "flow.start") setStatus("busy", "Đang chạy flow: " + (e.item && e.item.id));
  else if (e.type === "flow.end") setStatus("ok", "Hoàn tất flow");
  else if (e.type === "flow.error") {
    setStatus("err", "Flow lỗi");
    notify.toast("error", "Flow lỗi", (e.error && e.error.message) || "?", { id: "flow-error" });
  }
  else if (e.type === "step.start") setStatus("busy", `▶ ${e.step && e.step.type} (bước ${e.index + 1})`);
  else if (e.type === "step.end") setStatus("ok", `✓ ${e.step && e.step.type} xong`);
  else if (e.type === "step.error") setStatus("err", `✗ ${e.step && e.step.type}`);
});

// ============================================================
// STORAGE SYNC
// ============================================================
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== "local") return;

  const touched = Object.keys(changes).filter(k => k.startsWith("paw:scenario:"));
  if (!touched.length) return;

  if (Date.now() - (state._justSaved || 0) < 1500) return;

  const r = await send({ type: MSG.LIST_SCENARIOS });
  if (!r.ok) return;
  state.scenarios = r.items || [];
  renderSidebar();
  $("mbBadgeText").textContent = state.scenarios.length + " kịch bản";

  const curKey = state.currentId ? "paw:scenario:" + state.currentId : null;
  if (curKey && changes[curKey]) {
    const newSc = /** @type {any} */ (changes[curKey].newValue);
    if (!newSc) {
      state.currentId = null;
      clearEditor();
      notify.toast("warn", "Kịch bản đã bị xóa", "Từ tab khác", { id: "storage-sync" });
      return;
    }

    try {
      const cur = JSON.stringify(state.currentScenario);
      const next = JSON.stringify(newSc);
      if (cur === next) return;
    } catch {}

    if (!state.dirty) {
      state.currentScenario = JSON.parse(JSON.stringify(newSc));
      state.dirty = false;
      renderEditor();
      $("edHeader").classList.remove("dirty");
      updateTabTitle();
      setEditorStatus("ok", "↻ Đã đồng bộ từ storage");
      notify.toast("info", "Đã đồng bộ từ tab khác", newSc.id, { id: "storage-sync", duration: 2500 });
      setTimeout(() => setEditorStatus("", ""), 2000);
    } else {
      setEditorStatus("warn", "⚠ Có thay đổi từ tab khác");
      notify.toast("warn", "Có thay đổi từ tab khác", "Save để ghi đè hoặc Revert để tải lại", {
        id: "storage-sync",
        duration: 6000,
        actions: [
          { label: "Revert", variant: "primary", onClick: () => $("edRevert").click() }
        ]
      });
    }
  } else {
    notify.toast("info", "Danh sách kịch bản đã cập nhật", null, { id: "storage-sync-list", duration: 2000 });
  }
});

// ============================================================
// KEYBOARD
// ============================================================
document.addEventListener("keydown", (e) => {
  const ctrl = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();

  if (ctrl && !e.shiftKey && key === "s") {
    e.preventDefault();
    if (state.activeTab === "editor") $("edSave").click();
    return;
  }
  if (ctrl && e.shiftKey && key === "f") {
    e.preventDefault();
    if (state.activeTab === "editor") $("edFormat").click();
    return;
  }
  if (ctrl && e.shiftKey && key === "z") {
    e.preventDefault();
    if (state.activeTab === "editor") $("edRevert").click();
    return;
  }
  if (e.key === "F5") {
    e.preventDefault();
    loadScenarios();
    return;
  }
  if (e.key === "Escape") {
    const dlg = $("filePreviewDialog");
    if (dlg) { dlg.remove(); return; }
    if (!$("vaultEditDialog").hidden) { $("vaultEditDialog").hidden = true; return; }
    if (!$("vaultPassDialog").hidden) { $("vaultPassDialog").hidden = true; return; }
  }
});

// ============================================================
// INIT
// ============================================================
loadScenarios(true);
pollLog();
refreshFiles().then(() => refreshSettings());
updateTabTitle();
setStatus("ok", "IDE sẵn sàng");
notify.toast("info", "PenAutoWeb IDE", "Sẵn sàng", { id: "app-ready", duration: 2000 });