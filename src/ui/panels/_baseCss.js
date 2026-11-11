// ============================================================
// PenAutoWeb — Shared Panel CSS
// CSS primitives dùng chung cho MỌI panel + simple forms.
//
// Chứa:
//   · Form fields   (.pf, .pf-label-row, .pf-tip, .pf-hint)
//   · Form inputs   (input/select/textarea/checkbox)
//   · Form extras   (.pf-adv-divider, .pf-input-group, .pf-btn-file)
//   · Advanced box  (.adv-section, .adv-title, .adv-row, .adv-check, ...)
//   · Sub-tabs      (.subtabs, .subtab, .subtab-badge)
//   · Add button    (.add-binding-btn)
//
// KHÔNG chứa:
//   · Panel-specific CSS (table: .binding-*, input: .inp-*, extract: .ex-*)
//   · Main UI CSS (menubar, palette, step table, log, ...)
//   · Tab Vars / Tab Info CSS (thuộc designer.css)
//
// Được import bởi:
//   · panels/table.js
//   · panels/input.js
//   · panels/extract.js (tương lai)
//   · panels/*.js (mọi panel khác)
//
// → Chỉ inject 1 lần duy nhất (id: paw-panel-base)
//
// ============================================================

import { injectCss } from "./_injectCss.js";

const PANEL_BASE_CSS = /* css */ `
/* ============================================================
   PANEL BASE — Shared primitives
   ============================================================ */

/* ---- Form field wrapper ---- */
.pf { display: flex; flex-direction: column; gap: 4px; }
.pf-label-row { display: flex; align-items: center; gap: 5px; }
.pf label { font-size: 11.5px; font-weight: 600; color: var(--text-2); }
.pf label .req { color: var(--accent-red); margin-left: 2px; }

/* ---- Tooltip ---- */
.pf-tip {
  display: inline-flex; align-items: center; justify-content: center;
  width: 14px; height: 14px; border-radius: 50%;
  background: var(--border-1); color: var(--text-3);
  font-size: 10px; cursor: help; font-weight: 700;
  position: relative; transition: background .15s;
  flex-shrink: 0;
}
.pf-tip:hover { background: var(--accent-blue-d); color: #fff; }
.pf-tip::after {
  content: attr(data-tip);
  position: absolute; left: 22px; top: -4px;
  min-width: 260px; max-width: 380px;
  background: #020617; color: var(--text-1);
  padding: 8px 10px; border-radius: 6px;
  font: 11.5px/1.55 ui-monospace, monospace;
  font-weight: 400; white-space: pre-wrap; text-align: left;
  border: 1px solid var(--border-2);
  box-shadow: var(--shadow-3);
  opacity: 0; pointer-events: none;
  transition: opacity .15s; z-index: 30;
  word-break: break-word;
}
.pf-tip:hover::after { opacity: 1; }

/* ---- Form inputs ---- */
.pf input[type=text],
.pf input[type=number],
.pf select,
.pf textarea {
  font: inherit; padding: 7px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%;
  transition: border-color .15s;
}
.pf input::placeholder, .pf textarea::placeholder {
  color: var(--text-4); font-style: italic;
}
.pf input:focus, .pf select:focus, .pf textarea:focus {
  outline: none; border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.pf input[type=checkbox] {
  width: auto;
  accent-color: var(--accent-blue-d);
}
.pf-hint {
  font-size: 11px; color: var(--text-3);
  line-height: 1.45; display: flex; gap: 5px; align-items: flex-start;
}
.pf-hint::before { content: "▸"; color: var(--text-4); flex-shrink: 0; }

/* ---- Divider "Tùy chọn nâng cao" ---- */
.pf-adv-divider {
  display: flex; align-items: center; gap: 8px;
  margin: 8px 0 -2px;
  font-size: 10.5px; font-weight: 700;
  letter-spacing: .06em; text-transform: uppercase;
  color: var(--text-4);
}
.pf-adv-divider::before, .pf-adv-divider::after {
  content: ""; flex: 1; height: 1px;
  background: var(--border-1);
}

/* ---- Input group (text + file picker button) ---- */
.pf-input-group {
  display: flex; gap: 4px; align-items: stretch;
}
.pf-input-group input { flex: 1; min-width: 0; }
.pf-btn-file {
  font: inherit; font-size: 14px;
  width: 34px; padding: 0;
  border: 1px solid var(--border-2);
  border-radius: 4px;
  background: var(--bg-elevated);
  color: var(--text-1);
  cursor: pointer;
  flex-shrink: 0;
  transition: background .12s;
}
.pf-btn-file:hover { background: var(--bg-hover); }

/* ============================================================
   ADVANCED SUB-TAB (dùng trong panel: table, input, extract)
   ============================================================ */
.adv-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
}
.adv-section + .adv-section { margin-top: 12px; }
.adv-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  margin-bottom: 4px;
}
.adv-row {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: 10px;
  align-items: center;
}
.adv-row label {
  font-size: 11.5px;
  color: var(--text-2);
}
.adv-row input[type=number],
.adv-row input[type=text],
.adv-row select {
  font: inherit;
  font-size: 12px;
  padding: 5px 8px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  width: 100%;
}
.adv-row input:focus,
.adv-row select:focus {
  outline: none;
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}

.adv-check {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  cursor: pointer;
  font-size: 12px;
  color: var(--text-2);
  user-select: none;
}
.adv-check input[type=checkbox] {
  width: 15px;
  height: 15px;
  accent-color: var(--accent-blue-d);
  cursor: pointer;
  flex-shrink: 0;
}
.adv-check .adv-hint {
  font-size: 10.5px;
  color: var(--text-4);
  font-style: italic;
  margin-left: 4px;
}

.adv-actions {
  display: flex;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid var(--border-1);
  margin-top: 4px;
}
.adv-actions button {
  flex: 1;
  font: inherit;
  font-size: 12px;
  padding: 7px 10px;
  border-radius: 5px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated);
  color: var(--text-1);
  cursor: pointer;
  transition: background .12s;
}
.adv-actions button:hover { background: var(--bg-hover); }
.adv-actions button.primary {
  background: var(--accent-green-d);
  border-color: #15803d;
  color: #fff;
  font-weight: 600;
}
.adv-actions button.primary:hover { background: #15803d; }
.adv-actions button.danger { color: var(--accent-red); }
.adv-actions button.danger:hover { background: #7f1d1d; color: #fff; }

/* ============================================================
   SUB-TABS (dùng trong panel: table, extract tương lai)
   ============================================================ */
.subtabs {
  display: flex;
  gap: 2px;
  padding: 4px;
  background: var(--bg-app);
  border-radius: 6px;
  margin-bottom: 12px;
  border: 1px solid var(--border-1);
}
.subtab {
  flex: 1;
  font: inherit;
  font-size: 11.5px;
  padding: 7px 8px;
  border: none;
  background: transparent;
  color: var(--text-3);
  cursor: pointer;
  border-radius: 4px;
  transition: background .12s, color .12s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
}
.subtab:hover { background: var(--bg-elevated); color: var(--text-1); }
.subtab.active {
  background: var(--accent-blue-d);
  color: #fff;
  font-weight: 600;
}
.subtab .subtab-badge {
  display: inline-block;
  padding: 0 5px;
  border-radius: 7px;
  background: rgba(255,255,255,.15);
  font-size: 10px;
  font-weight: 700;
  min-width: 16px;
  text-align: center;
}
.subtab.active .subtab-badge {
  background: rgba(255,255,255,.3);
}

/* ============================================================
   ADD BUTTON (dùng trong panel: table, input, extract)
   ============================================================ */
.add-binding-btn {
  font: inherit;
  font-size: 12px;
  padding: 8px 12px;
  border: 1px dashed var(--border-2);
  border-radius: 6px;
  background: transparent;
  color: var(--text-3);
  cursor: pointer;
  transition: background .12s, color .12s, border-color .12s;
  margin-top: 4px;
}
.add-binding-btn:hover {
  background: var(--bg-elevated);
  color: var(--accent-blue);
  border-color: var(--accent-blue);
}

/* ============================================================
   PANEL CONTAINER EMPTY STATE
   ============================================================ */
.binding-empty {
  padding: 24px 16px;
  text-align: center;
  color: var(--text-4);
  font-size: 12px;
  border: 1px dashed var(--border-2);
  border-radius: 6px;
  background: var(--bg-app);
  line-height: 1.6;
}
.binding-empty .big-icon {
  font-size: 32px;
  display: block;
  margin-bottom: 8px;
  opacity: .4;
}
.binding-empty code {
  font-family: ui-monospace, monospace;
  background: var(--bg-code);
  color: var(--accent-green);
  padding: 1px 4px;
  border-radius: 2px;
  font-size: 11px;
}

/* ============================================================
   MODE NOTICE — "Config riêng cho mode X"
   Dùng chung mọi master panel qua ui/panels/_modeNote.js.
   ============================================================ */
.pf-mode-note {
  display: flex; align-items: flex-start; gap: 6px;
  padding: 7px 10px; margin-bottom: 10px;
  border: 1px solid #3b82f6; border-radius: 4px;
  background: #172554; color: #bfdbfe;
  font-size: 11.5px; font-style: normal; line-height: 1.5;
}
.pf-mode-note > svg { flex: 0 0 auto; width: 13px; height: 13px; margin-top: 2px; }
.pf-mode-note b { color: #eff6ff; font-weight: 700; }
body.theme-light .pf-mode-note {
  background: #eff6fc; border-color: #c7e0f4; color: #1e40af;
}
body.theme-light .pf-mode-note b { color: #0b3d91; }
`;

injectCss("paw-panel-base", PANEL_BASE_CSS);

export { PANEL_BASE_CSS };