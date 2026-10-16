// ============================================================
// PenAutoWeb — Designer Table (palette + step table + context menu)
// ⭐ v3.18.0
// Vai trò: palette trái + step table giữa + run selection + context menu.
// Hooks: designer.js inject renderPanel/renderAll/setMasterStatus/... qua setHooks.
// ============================================================

import { state, pushUndo } from "./designer.state.js";
import {
  $, esc, send, forceCommit,
  findBlock, findPath, removeBlock, insertManyForNewActions,
  makeBlock, reId, indentBlock, outdentBlock, moveUp, moveDown,
  flatten, setSingleSelection, toggleSelection, rangeSelection,
  clearSelection, getSelectedInOrder, compileList,
  insertForNewAction
} from "./designer.core.js";
import { BLOCK_DEFS, BLOCK_GROUPS } from "./blockDefs.js";
import { blockIcon, uiIcon, emojisToSvg } from "./designer.icons.js";
import { MSG } from "../shared/constants.js";

// ═══════════════════════════════════════════════════════════
// BRANCH ACTIVE STYLE — inject 1 lần
// ═══════════════════════════════════════════════════════════
(function injectBranchActiveStyle() {
  if (typeof document === "undefined" || !document.head) return;
  if (document.getElementById("pawBranchActiveStyle")) return;
  const s = document.createElement("style");
  s.id = "pawBranchActiveStyle";
  s.textContent = `
    .step-row.kind-branch.branch-active {
      background: #4a3a1a !important;
      box-shadow: inset 3px 0 0 0 var(--accent-blue-d);
    }
    .step-row.kind-branch.branch-active.multi {
      background: #4a3a1a !important;
      box-shadow: inset 3px 0 0 0 var(--accent-blue-d), inset 0 0 0 1px var(--accent-blue);
    }
  `;
  document.head.appendChild(s);
})();

// ─── Hooks injected by designer.js ───
const _hooks = {};
export function setHooks(h) { Object.assign(_hooks, h); }

// ═══════════════════════════════════════════════════════════
// PALETTE
// ═══════════════════════════════════════════════════════════
function buildPaletteItems() {
  const grouped = {};
  for (const [type, def] of Object.entries(BLOCK_DEFS)) {
    if (def.hidden === true) continue;
    const g = def.group || "Utility";
    (grouped[g] = grouped[g] || []).push({ type, ...def });
  }
  return grouped;
}

export function renderPalette() {
  const grouped = buildPaletteItems();
  const filter = (state.paletteFilter || "").toLowerCase();
  const list = $("apList");
  if (!list) return;

  let html = "";
  const flat = [];
  for (const g of Object.keys(BLOCK_GROUPS)) {
    if (!grouped[g]) continue;
    const items = grouped[g].filter(it =>
      !filter
      || it.label.toLowerCase().includes(filter)
      || it.type.toLowerCase().includes(filter));
    if (!items.length) continue;
    html += `<div class="ap-group-title">${esc(BLOCK_GROUPS[g].label)}</div>`;
    for (const it of items) {
      const idx = flat.length;
      flat.push(it.type);
      html += `<div class="ap-item" data-idx="${idx}" data-type="${esc(it.type)}" title="${esc(it.type)}">
        <span class="icon">${blockIcon(it.type)}</span><span class="lbl">${esc(it.label)}</span>
      </div>`;
    }
  }
  list.innerHTML = html || `<div class="ap-empty">Không có hành động khớp</div>`;
  state.paletteFlat = flat;

  list.querySelectorAll(".ap-item").forEach(el => {
    el.addEventListener("click", () => addFromPalette(el.dataset.type));
  });
  highlightPalette();
}

function highlightPalette() {
  const list = $("apList");
  if (!list) return;
  list.querySelectorAll(".ap-item").forEach((el, i) => {
    el.classList.toggle("hl", i === state.paletteHl);
  });
}

function addFromPalette(type) {
  pushUndo();
  const nb = makeBlock(type);
  insertForNewAction(nb);
  setSingleSelection(nb.id);
  _hooks.renderAll?.();
  _hooks.setMasterStatus?.("info", `Đã thêm: ${type}`);
}

export function bindPaletteSearch() {
  const input = $("apSearch");
  if (!input || input._pawBound) return;
  input._pawBound = true;
  input.addEventListener("input", () => {
    state.paletteFilter = input.value;
    state.paletteHl = 0;
    renderPalette();
  });
  input.addEventListener("keydown", (e) => {
    const flat = state.paletteFlat || [];
    if (e.key === "ArrowDown") {
      state.paletteHl = Math.min(state.paletteHl + 1, flat.length - 1);
      highlightPalette(); e.preventDefault();
    } else if (e.key === "ArrowUp") {
      state.paletteHl = Math.max(state.paletteHl - 1, 0);
      highlightPalette(); e.preventDefault();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (flat[state.paletteHl]) addFromPalette(flat[state.paletteHl]);
    }
  });
}

// ═══════════════════════════════════════════════════════════
// STEP TABLE
// ═══════════════════════════════════════════════════════════
function summaryOf(b) {
  const def = BLOCK_DEFS[b.type];
  if (!def || !def.summary) return "";
  try { return def.summary(b.params || {}); }
  catch { return ""; }
}

export function renderTable() {
  const container = $("stepList");
  if (!container) return;

  const rows = [];
  flatten(state.blocks, 0, rows);
  state.flatBlockIds = rows.filter(r => r.kind === "block").map(r => r.block.id);

  for (const id of [...state.selectedIds]) if (!findBlock(id)) state.selectedIds.delete(id);
  if (state.selectedId && !findBlock(state.selectedId)) {
    state.selectedId = null;
    state.selectedBranchPath = null;
  }

  if (!rows.length) {
    container.innerHTML = `<div class="empty-step">Chưa có bước nào. Chọn hành động ở panel trái để thêm.</div>`;
    updateStat();
    return;
  }

  let stepNo = 0;
  const html = rows.map(r => renderRow(r, () => {
    if (r.kind === "block") stepNo++;
    return stepNo;
  })).join("");
  container.innerHTML = html;

  bindStepListEvents(container);
  updateStat();
}

let _stepListBound = false;
let _stepListEl = null;

function bindStepListEvents(container) {
  if (_stepListEl === container && _stepListBound) return;
  _stepListEl = container;

  container.addEventListener("click", (e) => {
    const row = e.target.closest(".step-row");
    if (!row) return;
    if (e.target.closest("input, button")) return;

    const chev = e.target.closest(".chev");
    if (chev) {
      e.stopPropagation();
      const cid = chev.dataset.chevId;
      if (cid) toggleCollapse(cid);
      return;
    }

    const id = row.dataset.id;
    const kind = row.dataset.kind;
    if (kind === "branch") {
      setSingleSelection(id);
      state.selectedBranchPath = row.dataset.branchPath || null;
    } else if (kind === "end") {
      setSingleSelection(id);
    } else if (e.ctrlKey || e.metaKey) {
      toggleSelection(id);
    } else if (e.shiftKey) {
      rangeSelection(id);
    } else {
      setSingleSelection(id);
    }
    _hooks.renderAll?.();
  });

  container.addEventListener("dblclick", (e) => {
    const row = e.target.closest(".step-row");
    if (!row) return;
    if (e.target.closest("input, button, .chev")) return;
    if (row.dataset.kind === "block") toggleCollapse(row.dataset.id);
  });

  container.addEventListener("contextmenu", (e) => {
    const row = e.target.closest(".step-row");
    if (!row) return;
    e.preventDefault();
    const id = row.dataset.id;
    const kind = row.dataset.kind;
    if (!state.selectedIds.has(id)) setSingleSelection(id);
    if (kind === "branch") state.selectedBranchPath = row.dataset.branchPath || null;
    showContextMenu(e.clientX, e.clientY);
    _hooks.renderAll?.();
  });

  container.addEventListener("change", (e) => {
    const cb = e.target.closest('input[type="checkbox"]');
    if (!cb) return;
    const row = cb.closest(".step-row");
    if (!row) return;
    const b = findBlock(row.dataset.id);
    if (b) { b.enabled = cb.checked; renderTable(); }
  });

  container.addEventListener("input", (e) => {
    const noteInput = e.target.closest(".note-input");
    if (!noteInput) return;
    const row = noteInput.closest(".step-row");
    if (!row) return;
    const b = findBlock(row.dataset.id);
    if (b) b.note = noteInput.value;
  });

  _stepListBound = true;
}

export function toggleCollapse(id) {
  if (state.collapsed.has(id)) state.collapsed.delete(id);
  else state.collapsed.add(id);
  renderTable();
}

function renderRow(r, getStepNo) {
  const isMulti = state.selectedIds.has(r.block.id);
  const isPrim = state.selectedId === r.block.id;
  const selClass = (isPrim ? " selected" : "") + (isMulti && !isPrim ? " multi" : "");

  if (r.kind === "branch") {
    const indent = "&nbsp;".repeat(r.depth * 4);
    const isActiveBranch = state.selectedId === r.block.id && state.selectedBranchPath === r.path;
    const activeClass = isActiveBranch ? " branch-active" : "";
    const condHtml = r.cond
      ? `<span style="color:var(--accent-blue);font-family:ui-monospace,monospace;font-size:11px">${esc(r.cond)}</span>`
      : "";
    return `<div class="step-row kind-branch${selClass}${activeClass}" data-id="${r.block.id}" data-kind="branch" data-branch-path="${esc(r.path || "")}">
      <span class="col-en"></span>
      <span class="col-no"></span>
      <span class="col-type"><span class="indent-prefix">${indent}└─ </span><b>[${esc(r.label)}]</b></span>
      <span class="col-delay">—</span>
      <span class="col-desc">${condHtml}</span>
      <span class="col-note"></span>
    </div>`;
  }
  if (r.kind === "end") {
    const def = BLOCK_DEFS[r.block.type];
    const endLabel = def.endLabel || ("End " + (def.label || r.block.type));
    const indent = "&nbsp;".repeat(r.depth * 4);
    return `<div class="step-row kind-end${selClass}" data-id="${r.block.id}" data-kind="end">
      <span class="col-en"></span>
      <span class="col-no"></span>
      <span class="col-type"><span class="indent-prefix">${indent}</span><span style="color:#64748b">└─</span> ${esc(endLabel)}</span>
      <span class="col-delay"></span>
      <span class="col-desc"></span>
      <span class="col-note"></span>
    </div>`;
  }
  const b = r.block;
  const def = BLOCK_DEFS[b.type];
  const no = getStepNo();
  const isStruct = def.containers && def.containers.length > 0;
  const isCollapsed = state.collapsed.has(b.id);
  const chev = isStruct
    ? `<span class="chev${isCollapsed ? " collapsed" : ""}" data-chev-id="${b.id}">${isCollapsed ? uiIcon("chevronRight") : uiIcon("chevronDown")}</span>`
    : `<span class="chev-spacer"></span>`;
  const indent = "&nbsp;".repeat(r.depth * 4);
  const prefix = r.depth > 0 ? `${indent}<span style="color:#475569">└─</span> ` : "";
  const summary = summaryOf(b);
  const dis = b.enabled === false ? " disabled" : "";
  const hasNote = b.note ? `<span title="Có ghi chú" style="color:#fbbf24">●</span> ` : "";

  return `<div class="step-row${selClass}${dis}" data-id="${b.id}" data-kind="block">
    <span class="col-en"><input type="checkbox" ${b.enabled !== false ? "checked" : ""}></span>
    <span class="col-no">${no}</span>
    <span class="col-type">
      <span class="indent-prefix">${prefix}</span>
      ${chev}
      <span class="type-icon">${blockIcon(b.type)}</span>
      <span class="type-name">${esc(def.label || b.type)}</span>
    </span>
    <span class="col-delay">${b.delay > 0 ? b.delay : "—"}</span>
    <span class="col-desc">${hasNote}${esc(summary)}</span>
    <span class="col-note"><input class="note-input" type="text" value="${esc(b.note || "")}" ${b.enabled === false ? "disabled" : ""}></span>
  </div>`;
}

function updateStat() {
  let total = 0, on = 0;
  const walk = (arr) => arr.forEach(b => {
    total++;
    if (b.enabled !== false) on++;
    if (b.containers) Object.values(b.containers).forEach(walk);
  });
  walk(state.blocks);
  const sn = $("statNodes"); if (sn) sn.textContent = `${on}/${total} node bật`;
  const n = state.selectedIds.size;
  const ss = $("statSel"); if (ss) ss.textContent = n > 1 ? `${n} bước được chọn` : "";
}

// ═══════════════════════════════════════════════════════════
// COLUMN WIDTHS
// ═══════════════════════════════════════════════════════════
const DEFAULT_COL_W = [44, 44, 360, 70, 320, 180];
const MIN_COL_W = 30;

export function applyColumnWidths() {
  const w = state.columnWidths;
  const tmpl = w.map((x, i) =>
    (i === 2 || i === 4 || i === 5) ? `minmax(${x}px, ${x}px)` : `${x}px`
  ).join(" ");
  document.documentElement.style.setProperty("--step-cols", tmpl);
  document.querySelectorAll(".step-header, .step-row").forEach(el => {
    el.style.gridTemplateColumns = tmpl;
  });
}

export function bindColumnResize() {
  const header = $("stepHeader");
  if (!header) return;
  header.querySelectorAll(".col-resize").forEach(handle => {
    if (handle._pawBound) return;
    handle._pawBound = true;
    handle.addEventListener("click", (e) => e.stopPropagation());
    handle.addEventListener("dblclick", (e) => {
      e.preventDefault();
      const col = parseInt(handle.dataset.col, 10);
      state.columnWidths[col] = DEFAULT_COL_W[col];
      applyColumnWidths();
      _hooks.setMasterStatus?.("info", `Reset cột ${col + 1}`);
    });
    handle.addEventListener("mousedown", (e) => {
      e.preventDefault(); e.stopPropagation();
      const col = parseInt(handle.dataset.col, 10);
      const startX = e.clientX;
      const startW = state.columnWidths[col];
      handle.classList.add("dragging");
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
      const onMove = (mv) => {
        const dx = mv.clientX - startX;
        state.columnWidths[col] = Math.max(MIN_COL_W, startW + dx);
        applyColumnWidths();
      };
      const onUp = () => {
        handle.classList.remove("dragging");
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
      };
      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
    });
  });
}

// ═══════════════════════════════════════════════════════════
// RUN SELECTION
// ═══════════════════════════════════════════════════════════
function getTopLevelSelectedBlocks() {
  const selected = new Set(state.selectedIds);
  if (!selected.size) return [];
  const result = [];
  const walk = (arr, ancestorSelected) => {
    for (const b of arr) {
      const isSel = selected.has(b.id);
      if (isSel && !ancestorSelected) result.push(b);
      if (b.containers) {
        for (const cp of Object.keys(b.containers)) walk(b.containers[cp], ancestorSelected || isSel);
      }
    }
  };
  walk(state.blocks, false);
  return result;
}

function getFromSelectedBlocks() {
  const ids = getSelectedInOrder();
  if (!ids.length) return [];
  const firstId = ids[0];
  const info = findPath(firstId);
  if (!info) return [];
  const result = [];
  const collected = new Set();
  for (const b of info.arr.slice(info.index)) {
    if (!collected.has(b.id)) { result.push(b); collected.add(b.id); }
  }
  for (let i = info.chain.length - 1; i >= 0; i--) {
    const link = info.chain[i];
    const parentInfo = findPath(link.block.id);
    if (!parentInfo) continue;
    for (const b of parentInfo.arr.slice(parentInfo.index + 1)) {
      if (!collected.has(b.id)) { result.push(b); collected.add(b.id); }
    }
  }
  return result;
}

export async function runSelection(fromStart = false) {
  forceCommit();
  const runBlocks = fromStart ? getFromSelectedBlocks() : getTopLevelSelectedBlocks();
  if (!runBlocks.length) {
    _hooks.log?.("warn", "Chưa chọn bước nào để chạy");
    _hooks.toastWarn?.("Chưa chọn bước nào", "");
    return;
  }
  const steps = compileList(runBlocks);
  if (!steps.length) {
    _hooks.log?.("warn", "Không có bước hợp lệ để chạy");
    _hooks.toastWarn?.("Không có bước hợp lệ", "");
    return;
  }
  const scenario = {
    $schema: "penautoweb/1.0",
    tool: "PenAutoWeb",
    id: "__inline__." + Date.now(),
    name: fromStart ? "Chạy từ bước chọn" : "Chạy " + runBlocks.length + " bước chọn",
    version: "1.0.0",
    inputs: state.meta.inputs || {},
    steps
  };
  const payload = { type: MSG.RUN_INLINE, scenario, inputs: scenario.inputs };
  if (state.targetTabId) payload.tabId = state.targetTabId;

  _hooks.log?.("info", `Chạy ${steps.length} bước inline`, { type: "flow", icon: "▶" });
  _hooks.setMasterStatus?.("busy", `Đang chạy ${steps.length} bước inline...`);
  _hooks.toastInfo?.("Đang chạy", `${steps.length} bước inline`);

  const r = await send(payload);
  _hooks.log?.(r.ok ? "info" : "error",
    r.ok ? "Đang chạy: " + r.flowId : "Lỗi: " + r.error,
    { type: "flow", icon: r.ok ? "▶" : "✗" });

  if (r.ok) _hooks.setMasterStatus?.("busy", "Đang chạy: " + r.flowId);
  else {
    _hooks.setMasterStatus?.("error", "Lỗi: " + r.error);
    _hooks.toastErr?.("Chạy thất bại", r.error);
  }
}

export function scenarioHasWebSteps(sc) {
  const WEB_TYPES = new Set([
    "navigate", "click", "input",
    "wait", "extract",
    "select", "check", "hover",
    "scroll", "upload", "screenshot",
    "waitFor", "waitNav", "waitNet", "waitAny"
  ]);
  const walk = (steps) => {
    for (const st of steps || []) {
      if (WEB_TYPES.has(st.type)) return true;
      for (const sub of ["then", "else", "do", "finally"]) {
        if (Array.isArray(st[sub]) && walk(st[sub])) return true;
      }
      if (st.catch && Array.isArray(st.catch.do) && walk(st.catch.do)) return true;
      if (Array.isArray(st.cases)) {
        for (const c of st.cases) if (Array.isArray(c.do) && walk(c.do)) return true;
      }
      if (Array.isArray(st.branches)) {
        for (const b of st.branches) if (Array.isArray(b.do) && walk(b.do)) return true;
      }
      if (Array.isArray(st.onRetry) && walk(st.onRetry)) return true;
      if (st.multiCatch && Array.isArray(st.multiCatch.catchers)) {
        for (const c of st.multiCatch.catchers) {
          if (Array.isArray(c.do) && walk(c.do)) return true;
        }
      }
    }
    return false;
  };
  return walk(sc.steps || []);
}

// ═══════════════════════════════════════════════════════════
// CONTEXT MENU
// ═══════════════════════════════════════════════════════════
export function showContextMenu(x, y) {
  const menu = $("ctxMenu");
  if (!menu) return;

  const hasSel = state.selectedIds.size > 0;
  const multi = state.selectedIds.size > 1;
  const items = [
    { icon: "▶", label: "Chạy bước chọn", key: "F8", cmd: "runSel", disabled: !hasSel },
    { icon: "⏩", label: "Chạy từ bước chọn", cmd: "runFrom", disabled: !hasSel || multi },
    { sep: true },
    { icon: "📋", label: "Nhân bản", key: "Ctrl+D", cmd: "dup", disabled: !hasSel },
    { icon: "📄", label: "Sao chép", key: "Ctrl+C", cmd: "copy", disabled: !hasSel },
    { icon: "📥", label: "Dán", key: "Ctrl+V", cmd: "paste", disabled: !state.clipboard },
    { icon: "🗑", label: multi ? `Xóa ${state.selectedIds.size} bước` : "Xóa", key: "Del", cmd: "del", disabled: !hasSel },
    { sep: true },
    { icon: "⬆", label: "Lên", key: "Ctrl+↑", cmd: "up", disabled: !hasSel },
    { icon: "⬇", label: "Xuống", key: "Ctrl+↓", cmd: "down", disabled: !hasSel },
    { icon: "➡", label: "Indent", key: "Tab", cmd: "indent", disabled: !hasSel || multi },
    { icon: "⬅", label: "Outdent", key: "Shift+Tab", cmd: "outdent", disabled: !hasSel || multi },
    { sep: true },
    { icon: "ℹ", label: "Thông tin", cmd: "info" }
  ];

  menu.innerHTML = emojisToSvg(items.map(it => it.sep
    ? `<div class="ctx-sep"></div>`
    : `<div class="ctx-item${it.disabled ? " disabled" : ""}" data-cmd="${it.cmd}">
         <span class="ctx-icon">${it.icon || ""}</span>
         <span class="ctx-label">${esc(it.label)}</span>
         <span class="ctx-key">${esc(it.key || "")}</span>
       </div>`).join(""));

  menu.style.left = x + "px";
  menu.style.top = y + "px";
  menu.hidden = false;

  menu.querySelectorAll(".ctx-item").forEach(el => {
    el.addEventListener("click", () => {
      runCmd(el.dataset.cmd);
      menu.hidden = true;
    });
  });

  setTimeout(() => {
    const off = (e) => {
      if (!e.target.closest("#ctxMenu")) {
        menu.hidden = true;
        document.removeEventListener("mousedown", off);
      }
    };
    document.addEventListener("mousedown", off);
  }, 0);
}

export function runCmd(cmd) {
  const id = state.selectedId;
  const multi = state.selectedIds.size > 1;

  if (cmd === "info") {
    _hooks.showInfoDialog?.();
    return;
  }
  if (!id && cmd !== "paste") return;

  switch (cmd) {
    case "runSel":   runSelection(false); break;
    case "runFrom":  runSelection(true); break;
    case "dup":      pushUndo(); _duplicateSelection(); break;
    case "copy":     _copySelection(); break;
    case "paste":    pushUndo(); _pasteBlocks(); break;
    case "del":      pushUndo(); _deleteSelection(); break;
    case "up":       pushUndo(); moveUp(id); break;
    case "down":     pushUndo(); moveDown(id); break;
    case "indent":   pushUndo(); indentBlock(id); break;
    case "outdent":  pushUndo(); outdentBlock(id); break;
  }
  _hooks.renderAll?.();
}

function _copySelection() {
  const ids = getSelectedInOrder();
  if (!ids.length) return;
  state.clipboard = ids.map(id => JSON.parse(JSON.stringify(findBlock(id))));
  _hooks.setMasterStatus?.("info", `Đã sao chép ${ids.length} bước`);
  _hooks.toastOk?.("Đã copy", `${ids.length} bước`);
}

function _duplicateSelection() {
  const ids = getSelectedInOrder();
  if (!ids.length) return;
  const copies = ids.map(id => {
    const b = findBlock(id);
    if (!b) return null;
    const copy = JSON.parse(JSON.stringify(b));
    reId(copy);
    return copy;
  }).filter(Boolean);
  if (!copies.length) return;
  const lastId = ids[ids.length - 1];
  const info = findPath(lastId);
  if (!info) return;
  let idx = info.index + 1;
  for (const c of copies) info.arr.splice(idx++, 0, c);
  state.selectedIds = new Set(copies.map(c => c.id));
  state.selectedId = copies[copies.length - 1].id;
  state.anchorId = state.selectedId;
  state.selectedBranchPath = null;
  _hooks.setMasterStatus?.("info", `Nhân bản ${copies.length} bước`);
  _hooks.toastOk?.("Đã nhân bản", `${copies.length} bước`);
}

function _pasteBlocks() {
  if (!state.clipboard) return;
  const clip = Array.isArray(state.clipboard) ? state.clipboard : [state.clipboard];
  const copies = clip.map(b => {
    const copy = JSON.parse(JSON.stringify(b));
    reId(copy);
    return copy;
  });
  insertManyForNewActions(copies);
  state.selectedIds = new Set(copies.map(c => c.id));
  state.selectedId = copies[copies.length - 1].id;
  state.anchorId = state.selectedId;
  _hooks.setMasterStatus?.("info", `Đã dán ${copies.length} bước`);
  _hooks.toastOk?.("Đã dán", `${copies.length} bước`);
}

function _deleteSelection() {
  const ids = getSelectedInOrder();
  for (const id of [...ids].reverse()) removeBlock(id);
  clearSelection();
  _hooks.setMasterStatus?.("info", `Đã xóa ${ids.length} bước`);
}

// ═══════════════════════════════════════════════════════════
// BIND MODULE — wire palette + column resize
// ═══════════════════════════════════════════════════════════
export function bindTableModule() {
  bindPaletteSearch();
  bindColumnResize();
}