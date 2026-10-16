// ============================================================
// PenAutoWeb Sheet IDE — IO layer (v3.20.4 · P3)
// ------------------------------------------------------------
// Tách từ sheet.js: SEND / LOAD (gửi workbook → Designer, load session/
// scenario). Phụ thuộc sheet.core.js + sheet.render.js; KHÔNG feature.
// ============================================================

import {
    createWorkbook, normalizeWorkbook
} from "../core/table/workbook.js";

import { MSG } from "../shared/constants.js";
import { notify } from "../shared/notify.js";
import {
  $,
  clone,
  ensureAllSizes,
  invalidateFormulaCache,
  setStatus,
  state
} from "./sheet.core.js";
import { render } from "./sheet.render.js";


// ============================================================
// SEND / LOAD
// ============================================================
function send(m) {
    return new Promise(res => {
        chrome.runtime.sendMessage(m, (r) => {
            if (chrome.runtime.lastError) return res({ ok: false, error: chrome.runtime.lastError.message });
            res(r || { ok: false, error: "no response" });
        });
    });
}

// Load session — ưu tiên session, fallback scenario storage
async function loadEditingSession() {
    try {
        const r = await send({ type: MSG.SHEET_GET_EDITING });
        if (r.ok && r.data) {
            state.scenarioId = r.data.scenarioId;
            state.blockId = r.data.blockId;
            state.workbook = normalizeWorkbook(r.data.workbook || createWorkbook());
            ensureAllSizes();
            state.originalWorkbook = clone(state.workbook);
            state.dirty = false;
            $("scenarioInfo").textContent = `${state.scenarioId || "?"} › ${state.blockId || "?"}`;
            return true;
        }
    } catch { /* fall through */ }

    const url = new URL(location.href);
    const qsScenarioId = url.searchParams.get("scenarioId");
    const qsBlockId = url.searchParams.get("blockId");
    if (!qsScenarioId || !qsBlockId) return false;

    const listRes = await send({ type: MSG.LIST_SCENARIOS });
    if (!listRes.ok) return false;
    const sc = (listRes.items || []).find(x => x.id === qsScenarioId);
    if (!sc) return false;

    let wb = null;
    const walk = (steps) => {
        for (const st of steps || []) {
            if (st.type === "table" && st.__blockId === qsBlockId) {
                wb = st.workbook;
                return true;
            }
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
        }
        return false;
    };
    walk(sc.steps || []);
    if (!wb) return false;

    state.scenarioId = qsScenarioId;
    state.blockId = qsBlockId;
    state.workbook = normalizeWorkbook(wb);
    ensureAllSizes();
    state.originalWorkbook = clone(state.workbook);
    state.dirty = false;
    $("scenarioInfo").textContent = `${qsScenarioId} › ${qsBlockId}`;
    return true;
}

// Reload workbook từ scenario storage hoặc session
async function reloadFromScenario() {
    if (state.dirty) {
        const ok = confirm(
            "Bạn có thay đổi chưa lưu.\n\n" +
            "Bấm OK để bỏ mọi thay đổi và tải lại từ scenario?"
        );
        if (!ok) return;
    }

    setStatus("busy", "Đang tải lại...");
    notify.banner.hide();

    let loaded = false;
    try {
        const r = await send({ type: MSG.SHEET_GET_EDITING });
        if (r.ok && r.data &&
            r.data.scenarioId === state.scenarioId &&
            r.data.blockId === state.blockId &&
            r.data.workbook) {
            state.workbook = normalizeWorkbook(r.data.workbook);
            ensureAllSizes();
            state.originalWorkbook = clone(state.workbook);
            state.dirty = false;
            state.editing = null;
            state.pendingRuntimeUpdate = null;
            invalidateFormulaCache();
            render();
            loaded = true;
        }
    } catch { /* fall through */ }

    if (!loaded) {
        const listRes = await send({ type: MSG.LIST_SCENARIOS });
        if (!listRes.ok) {
            notify.toast("error", "Không tải được danh sách", listRes.error, { id: "sheet-reload" });
            return;
        }
        const sc = (listRes.items || []).find(x => x.id === state.scenarioId);
        if (!sc) {
            notify.toast("error", "Scenario không tồn tại", state.scenarioId, { id: "sheet-reload" });
            return;
        }
        let wb = null;
        const walk = (steps) => {
            for (const st of steps || []) {
                if (st.type === "table" && st.__blockId === state.blockId) { wb = st.workbook; return true; }
                for (const sub of ["then", "else", "do", "finally"]) {
                    if (Array.isArray(st[sub]) && walk(st[sub])) return true;
                }
                if (st.catch && Array.isArray(st.catch.do) && walk(st.catch.do)) return true;
                if (Array.isArray(st.cases)) {
                    for (const c of st.cases) if (Array.isArray(c.do) && walk(c.do)) return true;
                }
            }
            return false;
        };
        walk(sc.steps || []);
        if (!wb) {
            notify.toast("error", "Không tìm thấy block", state.blockId, { id: "sheet-reload" });
            return;
        }
        state.workbook = normalizeWorkbook(wb);
        ensureAllSizes();
        state.originalWorkbook = clone(state.workbook);
        state.dirty = false;
        state.editing = null;
        state.pendingRuntimeUpdate = null;
        invalidateFormulaCache();
        render();
    }

    setStatus("ok", "Đã tải lại");
    notify.toast("ok", "Đã tải lại workbook", state.blockId, { id: "sheet-reload", duration: 2500 });
}




// ============================================================
// EXPORTS
// ============================================================
export {
  send,
  loadEditingSession,
  reloadFromScenario
};
