// ============================================================
// PenAutoWeb — Sheet IDE: Formulas ▸ Defined Names / Show Formulas /
// Calculation (v3.90.0)
// ============================================================

import {
  $,
  invalidateFormulaCache,
  state
} from "./sheet.core.js";
import { render } from "./sheet.render.js";
import { openNamedRangeDialog, manageNamedRanges } from "./sheet.datatools.js";
import { notify } from "../shared/notify.js";

function syncShowFormulas() {
    $("btnShowFormulas")?.classList.toggle("active", !!state.showFormulas);
}

/** Bật/tắt chế độ hiển thị công thức trong ô (Ctrl+`). */
export function toggleShowFormulas(force) {
    state.showFormulas = typeof force === "boolean" ? force : !state.showFormulas;
    syncShowFormulas();
    render();
}

function recalc(scope) {
    invalidateFormulaCache();
    render();
    notify.toast("ok", scope === "sheet" ? "Đã tính lại sheet" : "Đã tính lại toàn bộ",
        null, { id: "sheet-calc", duration: 1200 });
}

// ─── Wiring ──────────────────────────────────────────────────
$("btnDefineName")?.addEventListener("click", openNamedRangeDialog);
$("btnNameManager")?.addEventListener("click", manageNamedRanges);
$("btnShowFormulas")?.addEventListener("click", () => toggleShowFormulas());
$("btnCalcNow")?.addEventListener("click", () => recalc("all"));
$("btnCalcSheet")?.addEventListener("click", () => recalc("sheet"));

document.addEventListener("keydown", (e) => {
    const t = e.target instanceof HTMLElement ? e.target : null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA"
        || t.tagName === "SELECT" || t.isContentEditable)) return;

    if (e.ctrlKey && !e.altKey && !e.metaKey
        && (e.key === "`" || e.code === "Backquote")) {
        e.preventDefault();
        toggleShowFormulas();
    } else if (e.key === "F9") {
        e.preventDefault();
        recalc(e.shiftKey ? "sheet" : "all");
    }
});

syncShowFormulas();

export { recalc };
