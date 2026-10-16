// ============================================================
// PenAutoWeb Sheet IDE — Undo/redo buttons (v3.20.6 · P5)
// ============================================================



import {
  $
} from "./sheet.core.js";
import {
  redo,
  toggleUndoPanel,
  undo
} from "./sheet.history.js";

// ============================================================
// UNDO / REDO BUTTONS
// ============================================================
$("btnUndo").onclick = undo;
$("btnRedo").onclick = redo;
$("btnUndoHistory")?.addEventListener("click", toggleUndoPanel);
$("undoPanelClose")?.addEventListener("click", () => { $("undoPanel").hidden = true; });






// ============================================================
// EXPORTS
// ============================================================
export {
  
};
