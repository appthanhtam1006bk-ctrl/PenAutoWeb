// ============================================================
// PenAutoWeb — Designer State
// ⭐ v3.18.0 — State singleton + Undo/Redo bounded by bytes
//
// Vai trò:
//   · Nguồn sự thật duy nhất cho toàn bộ Designer.
//   · Export `state` object để các module khác import.
//   · Undo/Redo bounded theo tổng bytes (30MB) + hard cap.
//   · Không đụng DOM, không UI logic.
//
// Contract bất dịch:
//   · Shape `state` giữ 100% giống designer.js gốc.
//   · `panels/*.js` nhận state qua `ctx.state` — không đổi.
// ============================================================

import { LIMITS } from "../shared/constants.js";

// ═══════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════
const UNDO_MAX_BYTES = 30 * 1024 * 1024;   // 30MB total undo stack

// ═══════════════════════════════════════════════════════════
// STATE — single source of truth
// ═══════════════════════════════════════════════════════════
export const state = {
  meta: {
    id: "new.scenario",
    name: "Kịch bản mới",
    version: "1.0.0",
    description: "",
    author: "",
    tags: [],
    inputs: {}
  },
  blocks: [],
  selectedId: null,
  selectedIds: new Set(),
  anchorId: null,
  selectedBranchPath: null,
  collapsed: new Set(),
  clipboard: null,
  undoStack: [],
  redoStack: [],
  _undoTotalBytes: 0,
  _lastUndoHash: "",
  paletteFilter: "",
  paletteHl: 0,
  paletteFlat: [],
  flatBlockIds: [],
  targetTabId: null,
  runtimeVars: {},
  varsKindFilter: "all",
  varsStateFilter: "all",
  varsSearch: "",
  varsLiveMode: false,
  varsLiveHint: "Bật để nhận giá trị runtime realtime",
  varsSortByUsage: true,
  logAutoScroll: true,
  logLevelFilter: "all",
  logTypeFilter: "all",
  logSearch: "",
  columnWidths: [44, 44, 360, 70, 320, 180],
  masterHistory: [],
  masterHistoryOpen: false,
  nameAutoSync: true,
  _justSaved: 0,
  tableSubtabs: new Map(),
  openBindings: new Map(),
  hasPendingPreview: false,
  activePanelTab: "detail",
  healthResult: null,
  inputsViewMode: "form",
  _lastAnalysis: null,

  // ⭐ v3.18.0 — Runtime tracking state
  _varsRenderTimer: null,
  _lastFlowStartTs: 0,
  _flowStepCount: 0,

  // ⭐ v3.18.0 — Log stream state (optional)
  _logStreamEnabled: false,
  _logStreamPort: null,
  _logStreamCounter: 0,

  // ⭐ v3.18.0 — Virtual scroll flag (future)
  _virtualScrollActive: false
};

// ═══════════════════════════════════════════════════════════
// AFTER-CHANGE CALLBACKS
// Undo/redo không tự gọi renderAll() (vì đó là UI logic).
// Thay vào đó, phát sự kiện để designer.js tự đăng ký handler.
// ═══════════════════════════════════════════════════════════
const _afterChangeHandlers = new Set();

/**
 * Đăng ký callback nhận thông báo sau undo/redo.
 * @param {(kind: "undo"|"redo") => void} fn
 * @returns {() => void} — hàm unregister
 */
export function onAfterUndoRedo(fn) {
  if (typeof fn !== "function") return () => {};
  _afterChangeHandlers.add(fn);
  return () => _afterChangeHandlers.delete(fn);
}

function _notify(kind) {
  for (const fn of _afterChangeHandlers) {
    try { fn(kind); }
    catch (e) { console.warn("[state] afterChange handler lỗi:", e); }
  }
}

// ═══════════════════════════════════════════════════════════
// SERIALIZE UNDO STATE
// ═══════════════════════════════════════════════════════════
function _serializeUndoState() {
  try {
    return JSON.stringify({
      blocks: state.blocks,
      selectedId: state.selectedId,
      selectedIds: [...state.selectedIds]
    });
  } catch (e) {
    console.warn("[designer] undo serialize lỗi:", e.message);
    return null;
  }
}

// ═══════════════════════════════════════════════════════════
// EVICT — bound by bytes + hard cap
// ═══════════════════════════════════════════════════════════
function _evictUndoStack() {
  while (state._undoTotalBytes > UNDO_MAX_BYTES && state.undoStack.length > 1) {
    const evicted = state.undoStack.shift();
    if (evicted && typeof evicted.bytes === "number") {
      state._undoTotalBytes -= evicted.bytes;
    }
  }
  const hardCap = LIMITS.UNDO_STACK_MAX || 100;
  while (state.undoStack.length > hardCap) {
    const evicted = state.undoStack.shift();
    if (evicted && typeof evicted.bytes === "number") {
      state._undoTotalBytes -= evicted.bytes;
    }
  }
}

// ═══════════════════════════════════════════════════════════
// PUSH UNDO
// ═══════════════════════════════════════════════════════════
export function pushUndo() {
  const snapshot = _serializeUndoState();
  if (snapshot == null) return;
  if (snapshot === state._lastUndoHash) return;

  const bytes = snapshot.length * 2;   // UTF-16
  state.undoStack.push({
    snapshot,
    bytes,
    ts: Date.now(),
    selectedId: state.selectedId,
    selectedIds: [...state.selectedIds]
  });
  state._undoTotalBytes += bytes;
  state._lastUndoHash = snapshot;
  state.redoStack.length = 0;
  _evictUndoStack();
}

// ═══════════════════════════════════════════════════════════
// UNDO
// ═══════════════════════════════════════════════════════════
export function undo() {
  if (!state.undoStack.length) return false;

  const cur = _serializeUndoState();
  if (cur != null) {
    state.redoStack.push({
      snapshot: cur,
      bytes: cur.length * 2,
      ts: Date.now(),
      selectedId: state.selectedId,
      selectedIds: [...state.selectedIds]
    });
  }

  const entry = state.undoStack.pop();
  if (!entry) return false;
  state._undoTotalBytes = Math.max(0, state._undoTotalBytes - (entry.bytes || 0));

  try {
    const s = JSON.parse(entry.snapshot);
    state.blocks = s.blocks || [];
    state.selectedId = s.selectedId || null;
    state.selectedIds = new Set(s.selectedIds || []);
    state._lastUndoHash = entry.snapshot;
  } catch (e) {
    console.warn("[designer] undo parse lỗi:", e.message);
  }

  state.selectedBranchPath = null;
  state.openBindings.clear();

  _notify("undo");
  return true;
}

// ═══════════════════════════════════════════════════════════
// REDO
// ═══════════════════════════════════════════════════════════
export function redo() {
  if (!state.redoStack.length) return false;

  const cur = _serializeUndoState();
  if (cur != null) {
    state.undoStack.push({
      snapshot: cur,
      bytes: cur.length * 2,
      ts: Date.now(),
      selectedId: state.selectedId,
      selectedIds: [...state.selectedIds]
    });
    state._undoTotalBytes += cur.length * 2;
    _evictUndoStack();
  }

  const entry = state.redoStack.pop();
  if (!entry) return false;

  try {
    const s = JSON.parse(entry.snapshot);
    state.blocks = s.blocks || [];
    state.selectedId = s.selectedId || null;
    state.selectedIds = new Set(s.selectedIds || []);
    state._lastUndoHash = entry.snapshot;
  } catch (e) {
    console.warn("[designer] redo parse lỗi:", e.message);
  }

  state.selectedBranchPath = null;
  state.openBindings.clear();

  _notify("redo");
  return true;
}

// ═══════════════════════════════════════════════════════════
// CLEAR UNDO HISTORY — dùng khi nạp scenario mới
// ═══════════════════════════════════════════════════════════
export function clearUndoHistory() {
  state.undoStack.length = 0;
  state.redoStack.length = 0;
  state._undoTotalBytes = 0;
  state._lastUndoHash = "";
}

// ═══════════════════════════════════════════════════════════
// STATS (debug)
// ═══════════════════════════════════════════════════════════
export function getUndoStats() {
  return {
    undoCount: state.undoStack.length,
    redoCount: state.redoStack.length,
    totalBytes: state._undoTotalBytes,
    maxBytes: UNDO_MAX_BYTES
  };
}