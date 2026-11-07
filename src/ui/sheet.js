// ============================================================
// PenAutoWeb Sheet IDE
// ============================================================


import { notify } from "../shared/notify.js";

// Khởi tạo notify (idempotent)
notify.init();


import {
  $,
  SHEET_READY_TEXT,
  gridScroll,
  setStatus,
  state
} from "./sheet.core.js";

import {
  render
} from "./sheet.render.js";
import { H } from "./sheet.hooks.js";

import {
  loadEditingSession
} from "./sheet.io.js";
import {
  markDirty,
  pushHistory,
  updateUndoButtons
} from "./sheet.history.js";

import {
  clearFxRefs,
  commitEdit,
  fxClassFor,
  hideFormulaTip,
  onEditKey,
  renderFormulaBar,
  updateAutocompleteFromInput,
  updateFormulaTip
} from "./sheet.edit.js";


import {
  ensureBorderDialog
} from "./sheet.borders.js";


import {
  hiddenRanges,
  renderSheetTabs,
  renderToolbarState
} from "./sheet.layout.js";

import "./sheet.cells.js"; // side-effect
import "./sheet.datatools.js"; // side-effect
import "./sheet.xlsio.js"; // side-effect
import {
  doFlashFill,
  refreshMiniToolbar
} from "./sheet.interaction.js";
import "./sheet.runtime.js"; // side-effect
import "./sheet.keyboard.js"; // side-effect
import "./sheet.ribbon.js"; // side-effect
import {
  openBackstage
} from "./sheet.backstage.js";
import { openHelp } from "./sheet.help.js";
import {
  renderTab,
  setCommandContext
} from "./sheet.commands.js";
import "./sheet.namebox.js"; // side-effect (Name Box dropdown)
import "./sheet.functions.js"; // side-effect (Insert Function dialog + fbFx)
import "./sheet.keytips.js"; // side-effect (KeyTips cấp tab)
import "./sheet.sheets.js"; // side-effect (ẩn/hiện · di chuyển/sao chép sheet)
import "./sheet.launchers.js"; // side-effect (group launcher + ARIA ribbon)
import "./sheet.tables.js"; // side-effect (Excel Tables: Create Table + Table Tools + H.syncTableTools)
import "./sheet.sparklines.js"; // side-effect (Sparklines: Insert + tab ngữ cảnh + H.sparklineSvgFor)
import "./sheet.styles.js"; // side-effect (Cell Styles + Format as Table)
import "./sheet.tellme.js"; // side-effect (Tell-me search)
import "./sheet.pagelayout.js"; // side-effect (Page Layout: margins/orientation/size/print area)
import "./sheet.insert.js"; // side-effect (Insert Create Table + Symbol)
import "./sheet.zoom.js"; // side-effect (View ▸ Zoom dialog)
import "./sheet.formulas.js"; // side-effect (Formulas ▸ names/show formulas/calc)
import "./sheet.comments.js"; // side-effect (Review ▸ Show Comments pane)
import "./sheet.charts.js"; // side-effect (Insert ▸ Charts + H.renderCharts)
import "./sheet.pictures.js"; // side-effect (Insert ▸ Pictures + H.renderPictures)
import "./sheet.floating.js"; // side-effect (pure helpers kéo thả/resize đối tượng nổi)
import "./sheet.contextual.js"; // side-effect (tab Biểu đồ/Ảnh theo đối tượng chọn + H.showContextualTab)
import "./sheet.split.js"; // side-effect (Split view 4 pane + H.renderAll để vẽ lại)
import "./sheet.hyperlink.js"; // side-effect (Insert ▸ Link)
import "./sheet.stats.js"; // side-effect (Review ▸ Workbook Statistics)
import "./sheet.protect.js"; // side-effect (Protect Sheet)
import {
  renderPageBreaks
} from "./sheet.view.js";
import {
  showWarnings,
  updateSelectionStats,
  updateStatusMeta
} from "./sheet.statusbar.js";
import "./sheet.undobtn.js"; // side-effect

// ============================================================
// P2 HOOKS REGISTRY — nối render layer → feature module
// (đặt ngay trước INIT để mọi declaration đã sẵn sàng)
// ============================================================
Object.assign(H, {
  clearFxRefs, commitEdit, fxClassFor, hiddenRanges, hideFormulaTip, onEditKey, refreshMiniToolbar, renderFormulaBar, renderSheetTabs, renderToolbarState, showWarnings, updateAutocompleteFromInput, updateFormulaTip, updateSelectionStats, updateStatusMeta, updateUndoButtons, renderPageBreaks,
  renderAll: render,
  markDirty, pushHistory
});

// ============================================================
// COMMAND REGISTRY — render Data từ dữ liệu
// ============================================================
setCommandContext({ $, doFlashFill, openHelp, openBackstage });
renderTab($("dataRibbon"), "data");





// ============================================================
// INIT
// ============================================================
async function initSheet() {
    let ok = false;
    for (let i = 0; i < 5; i++) {
        try {
            ok = await loadEditingSession();
            if (ok) break;
        } catch {}
        setStatus("warn", `Đang kết nối background... (${i + 1}/5)`);
        await new Promise(r => setTimeout(r, 400));
    }
    if (!ok) {
        setStatus("err", "Không kết nối được background hoặc không tìm thấy block.");
        notify.toast("error", "Không khởi tạo được Sheet IDE",
            "Không kết nối được background hoặc không tìm thấy block",
            { id: "sheet-init", duration: 8000 });
        return;
    }
    ensureBorderDialog();
    state.selection.anchor = { r: 0, c: 0 };
    state.selection.focus = { r: 0, c: 0 };
    render();
    updateUndoButtons();
    gridScroll.focus();
    setStatus("ok", SHEET_READY_TEXT);
    notify.toast("info", "Sheet IDE sẵn sàng", state.blockId, { id: "sheet-init", duration: 2500 });
    console.log(`[DEBUG:TABLE] Sheet IDE ready — sc=${state.scenarioId}, block=${state.blockId}`);
}
initSheet();




