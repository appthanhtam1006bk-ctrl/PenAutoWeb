// ============================================================
// PenAutoWeb Sheet IDE — Runtime sync + message (v3.20.6 · P5)
// ============================================================

import {
    createWorkbook, normalizeWorkbook, findSheet, getActiveSheet,
    getDataSheets, addSheet, removeSheet, renameSheet,
    setActiveSheet, checkSoftCaps,
    addNamedRange, removeNamedRange, listNamedRanges, resolveNamedRange,
    addMerge, removeMerge, findMergeAt,
    setComment, removeComment, getComment,
    setValidation, removeValidation, getValidation, validateValue,
    addConditionalFormat, removeConditionalFormat, getFormatsForCell,
    BORDER_STYLES, BORDER_EDGES,
    applyBorders, getBorder, borderStyleForCell,
    clearBorder, clearAllBorders,
    hideRows, showRows, hideCols, showCols,
    isRowHidden, isColHidden,
    setFreeze, isRowFrozen, isColFrozen,
    setPrintArea, clearPrintArea,
    getVisibleRowCount, getVisibleColCount
} from "../core/table/workbook.js";
import {
    getCellAt, setCellAt,
    insertRow, insertCol, deleteRow, deleteCol
} from "../core/table/sparse.js";
import { makeAddr, parseAddr, numToCol, colToNum, parseRange } from "../core/table/addr.js";
import { parseClipboard, toTSV, toHTML } from "../core/table/clipboard.js";
import { isFormula, evaluateFormula, FERR, listFunctions } from "../core/table/formula.js";
import { readXLSX, writeXLSX, isXlsxAvailable } from "../core/table/xlsx.js";
import { MSG } from "../shared/constants.js";
import { notify } from "../shared/notify.js";
import {
  clone,
  ensureAllSizes,
  invalidateFormulaCache,
  setStatus,
  state
} from "./sheet.core.js";
import {
  render
} from "./sheet.render.js";
import {
  reloadFromScenario
} from "./sheet.io.js";
import {
  saveToDesigner
} from "./sheet.history.js";

// ============================================================
// RUNTIME SYNC — dùng notify.banner + notify.toast
// ============================================================
function showRuntimeConflictBanner(flowId, cellsCount, blockId) {
    notify.banner.show(
        "warn",
        `Workbook vừa được flow cập nhật (${cellsCount} ô). ` +
        `Bạn đang có thay đổi chưa lưu. Bấm Reload để áp dụng (mất thay đổi).`,
        {
            id: "sheet-runtime-conflict",
            actions: [
                {
                    label: "🔄 Reload",
                    variant: "primary",
                    onClick: () => reloadFromScenario()
                },
                {
                    label: "Giữ thay đổi",
                    onClick: () => { /* chỉ đóng banner */ }
                }
            ]
        }
    );
}

function showPersistErrorBanner(message) {
    notify.banner.show(
        "error",
        `Không thể lưu workbook: ${message || "unknown error"}`,
        {
            id: "sheet-persist-error",
            actions: [
                {
                    label: "🔄 Thử lại",
                    variant: "primary",
                    onClick: () => saveToDesigner()
                }
            ]
        }
    );
}

// ⭐ Sync indicator — flash toast khi auto-merge
function flashSyncIndicator(flowId, cellsCount) {
    notify.toast("ok", "Đã sync từ runtime", `${cellsCount} ô`, {
        id: "sheet-sync-flash",
        duration: 3000
    });
}






// ============================================================
// RUNTIME MESSAGE — P2 (Sheet update), P3 (persist error)
// ============================================================
chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || !msg.type) return;

    // P3: lỗi persist → banner đỏ
    if (msg.type === MSG.EVT && msg.event) {
        const e = msg.event;
        if (e.type === "persist.error") {
            if (e.scenarioId === state.scenarioId && e.blockId === state.blockId) {
                console.log(`[DEBUG:TABLE] Sheet IDE nhận persist.error — ${e.message}`);
                showPersistErrorBanner(e.message);
                setStatus("err", "Lỗi persist");
            }
        }
        return;
    }

    // P2: workbook update
    if (msg.type !== MSG.SHEET_UPDATED) return;
    if (msg.scenarioId !== state.scenarioId || msg.blockId !== state.blockId) return;
    if (msg.source !== "runtime") return;

    handleRuntimeSheetUpdate(msg);
});

function handleRuntimeSheetUpdate(payload) {
    console.log(
        `[DEBUG:TABLE] Sheet IDE nhận SHEET_UPDATED (runtime) — ` +
        `blockId=${payload.blockId}, hasWb=${!!payload.workbook}, ` +
        `dirty=${state.dirty}`
    );

    if (!payload.workbook) {
        console.log(`[DEBUG:TABLE] Sheet IDE — payload thiếu workbook → skip`);
        return;
    }

    const cellCount = (payload.workbook.sheets || [])
        .reduce((n, s) => n + Object.keys(s.cells || {}).length, 0);

    if (state.dirty) {
        // Có thay đổi chưa lưu → hiện conflict banner, KHÔNG tự overwrite
        state.pendingRuntimeUpdate = payload;
        console.log(
            `[DEBUG:TABLE] Sheet IDE — dirty=true, hiện conflict banner (${cellCount} ô mới)`
        );
        showRuntimeConflictBanner(payload.flowId, cellCount, payload.blockId);
        setStatus("warn", "Có update mới từ runtime");
        return;
    }

    // Không dirty → auto merge
    try {
        state.workbook = normalizeWorkbook(payload.workbook);
        ensureAllSizes();
        state.originalWorkbook = clone(state.workbook);
        state.pendingRuntimeUpdate = null;
        invalidateFormulaCache();
        notify.banner.hide();
        render();
        state.lastRuntimeSyncTs = Date.now();
        console.log(`[DEBUG:TABLE] Sheet IDE — auto-merged runtime update (${cellCount} ô)`);
        setStatus("ok", "Đã đồng bộ từ runtime");
        flashSyncIndicator(payload.flowId, cellCount);
    } catch (err) {
        console.error(`[DEBUG:TABLE] Sheet IDE — merge fail: ${err.message}`);
        notify.toast("error", "Lỗi merge update", err.message, { id: "sheet-sync" });
    }
}






// ============================================================
// EXPORTS
// ============================================================
export {
  showRuntimeConflictBanner,
  showPersistErrorBanner,
  flashSyncIndicator,
  handleRuntimeSheetUpdate
};
