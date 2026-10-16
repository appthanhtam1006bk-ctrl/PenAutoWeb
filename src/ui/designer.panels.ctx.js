// ============================================================
// PenAutoWeb — Designer Panels Context (hooks + renderers)
// ⭐ v3.20.1 (P4b refactor master) — tách từ designer.panels.js.
//   · Sở hữu _hooks (setHooks) + renderers registry cho gọi chéo tab.
//   · detail/vars/config chỉ import từ đây → DAG 1 chiều, không circular.
// ============================================================

import { state, pushUndo } from "./designer.state.js";
import { findBlock, send } from "./designer.core.js";
import { notify } from "../shared/notify.js";
import { makeDefaultWorkbook, countSheets } from "./workbookHelpers.js";

// ─── Hooks injected by designer.js (giữ nguyên API setHooks) ───
export const hooks = {};
export function setHooks(h) { Object.assign(hooks, h); }

// ─── Renderers registry (gọi chéo detail↔vars↔config, populate ở import-time) ───
export const renderers = {};
export function registerRenderer(name, fn) { renderers[name] = fn; }
export function setRenderers(obj) { Object.assign(renderers, obj); }

export const VARS_RENDER_THROTTLE_MS = 150;
let _panelCtxCache = null;

// ═══════════════════════════════════════════════════════════
// PANEL CONTEXT — bridge tới panels/*.js
// ═══════════════════════════════════════════════════════════
export function getPanelCtx() {
  if (_panelCtxCache) return _panelCtxCache;
  _panelCtxCache = {
    state, pushUndo,
    renderPanel: (...a) => renderers.renderPanel?.(...a),
    renderTable: (...a) => hooks.renderTable?.(...a),
    renderAll:   (...a) => hooks.renderAll?.(...a),
    setMasterStatus: (...a) => hooks.setMasterStatus?.(...a),
    toastOk:   (...a) => hooks.toastOk?.(...a),
    toastWarn: (...a) => hooks.toastWarn?.(...a),
    toastErr:  (...a) => hooks.toastErr?.(...a),
    toastInfo: (...a) => hooks.toastInfo?.(...a),
    notify,
    log: (...a) => hooks.log?.(...a),
    findBlock,
    openFilePicker: (...a) => hooks.openFilePicker?.(...a),
    send,
    makeDefaultWorkbook,
    countSheets
  };
  return _panelCtxCache;
}
