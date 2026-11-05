// ============================================================
// PenAutoWeb — Sheet IDE: ribbon group launchers + ARIA (v3.78.0 · P2b)
// Nút mũi tên góc nhóm (Excel) mở hộp thoại liên quan; tab a11y.
// ============================================================

import {
  openFormatCellsDialog
} from "./sheet.cells.js";
import { openConditionalFormatDialog } from "./sheet.condformat.js";
import { openFindReplace } from "./sheet.datatools.js";
import { openPasteSpecialDialog } from "./sheet.clipboard.js";
import { openInsertFunctionDialog } from "./sheet.functions.js";

const LAUNCHER_ICON =
    '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
    '<path d="M6 3h7v7M13 3L6 10" stroke="currentColor" stroke-width="1.4" ' +
    'stroke-linecap="round" stroke-linejoin="round"/></svg>';

const MAP = {
    Clipboard: { title: "Dán đặc biệt…", run: openPasteSpecialDialog },
    Font: { title: "Định dạng ô (Ctrl+1)", run: openFormatCellsDialog },
    Alignment: { title: "Định dạng ô — căn chỉnh", run: openFormatCellsDialog },
    Number: { title: "Định dạng ô — số", run: openFormatCellsDialog },
    Styles: { title: "Định dạng có điều kiện…", run: openConditionalFormatDialog },
    Cells: { title: "Định dạng ô (Ctrl+1)", run: openFormatCellsDialog },
    Editing: { title: "Tìm & thay thế…", run: openFindReplace },
    "Function Library": { title: "Chèn hàm…", run: openInsertFunctionDialog }
};

function addLaunchers() {
    document.querySelectorAll(".ribbon-group").forEach((group) => {
        if (group.querySelector(".rg-launcher")) return;
        const labelEl = group.querySelector(".rg-label");
        const label = labelEl ? labelEl.textContent.trim() : "";
        const spec = MAP[label];
        if (!spec) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rg-launcher";
        btn.title = spec.title;
        btn.setAttribute("aria-label", spec.title);
        btn.innerHTML = LAUNCHER_ICON;
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            spec.run();
        });
        group.appendChild(btn);
    });
}

function initAria() {
    const tabsBox = document.querySelector(".ribbon-tabs");
    if (tabsBox) tabsBox.setAttribute("role", "tablist");
    document.querySelectorAll(".ribbon-tab").forEach((tab) => {
        const active = tab.classList.contains("active");
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-selected", active ? "true" : "false");
        tab.setAttribute("tabindex", active ? "0" : "-1");
    });
    document.querySelectorAll("[data-ribbon-panel]").forEach((p) => {
        p.setAttribute("role", "tabpanel");
    });
    const status = document.querySelector(".statusbar");
    if (status) {
        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");
    }
}

function initTabKeyboard() {
    const tabsBox = document.querySelector(".ribbon-tabs");
    if (!tabsBox || tabsBox.dataset.kbBound) return;
    tabsBox.dataset.kbBound = "1";
    tabsBox.addEventListener("keydown", (e) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
        const tabs = [...document.querySelectorAll(".ribbon-tab")];
        const idx = tabs.indexOf(document.activeElement);
        if (idx < 0) return;
        const next = e.key === "Home" ? 0
            : e.key === "End" ? tabs.length - 1
                : (idx + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        e.preventDefault();
        tabs[next].focus();
        tabs[next].click();
    });
}

addLaunchers();
initAria();
initTabKeyboard();
