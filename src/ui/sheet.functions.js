// ============================================================
// PenAutoWeb — Sheet IDE: Insert Function dialog (v3.63.0 · P3)
// Thay hộp thoại nhập chuỗi cũ bằng dialog Excel: tìm, phân nhóm, mô tả, chèn hàm.
// ============================================================

import {
  $,
  esc,
  FN_DESCRIPTIONS,
  state
} from "./sheet.core.js";
import { listFunctions } from "../core/table/formula.js";
import {
  getSelectionRange,
  render
} from "./sheet.render.js";
import { getActiveSheet } from "../core/table/workbook.js";
import { makeAddr } from "../core/table/addr.js";
import { notify } from "../shared/notify.js";

const CATEGORIES = [
  { id: "all", label: "Tất cả" },
  { id: "math", label: "Math & Trig", names: [
    "SUM", "SUMIF", "SUMIFS", "SUMPRODUCT", "AVERAGE", "MIN", "MAX", "ABS",
    "SQRT", "POWER", "ROUND", "ROUNDUP", "ROUNDDOWN", "INT", "MOD", "PRODUCT",
    "MEDIAN", "LARGE", "SMALL", "CEILING", "FLOOR", "RAND", "RANDBETWEEN",
    "EXP", "LN", "LOG", "LOG10", "SIGN", "GCD", "LCM", "TRUNC", "SUBTOTAL"
  ] },
  { id: "stat", label: "Statistical", names: [
    "COUNT", "COUNTA", "COUNTBLANK", "COUNTIF", "COUNTIFS", "AVERAGEIF",
    "AVERAGEIFS", "STDEV", "STDEVP", "VAR", "VARP", "MODE", "MAXA", "MINA",
    "RANK", "PERCENTILE", "QUARTILE"
  ] },
  { id: "logical", label: "Logical", names: [
    "IF", "IFS", "AND", "OR", "NOT", "XOR", "IFERROR", "IFNA", "TRUE", "FALSE",
    "SWITCH"
  ] },
  { id: "lookup", label: "Lookup & Reference", names: [
    "VLOOKUP", "HLOOKUP", "INDEX", "MATCH", "XLOOKUP", "CHOOSE", "OFFSET",
    "INDIRECT", "ROW", "COLUMN", "ROWS", "COLUMNS", "ADDRESS", "TRANSPOSE"
  ] },
  { id: "text", label: "Text", names: [
    "LEFT", "RIGHT", "MID", "LEN", "UPPER", "LOWER", "PROPER", "TRIM",
    "CONCAT", "CONCATENATE", "TEXT", "TEXTJOIN", "SUBSTITUTE", "REPLACE",
    "FIND", "SEARCH", "VALUE", "REPT", "EXACT"
  ] },
  { id: "date", label: "Date & Time", names: [
    "TODAY", "NOW", "DATE", "DAY", "MONTH", "YEAR", "HOUR", "MINUTE", "SECOND",
    "WEEKDAY", "EOMONTH", "DATEVALUE", "TIME"
  ] },
  { id: "info", label: "Information", names: [
    "ISBLANK", "ISERROR", "ISNUMBER", "ISTEXT", "ISLOGICAL", "ISNA", "NA",
    "TYPE", "N"
  ] },
  { id: "financial", label: "Financial", names: [
    "PMT", "FV", "PV", "RATE", "NPER", "NPV", "IRR", "SLN", "DB"
  ] }
];

const NO_ARG = new Set(["TODAY", "NOW", "RAND", "TRUE", "FALSE", "NA", "PI"]);

let fnSet = new Set();
let cat = "all";
let query = "";
let selected = "";
let bound = false;

function available() {
  if (!fnSet.size) fnSet = new Set(listFunctions());
  return fnSet;
}

function categoryFunctions(id) {
  const fns = available();
  if (id === "all") return [...fns].sort();
  const c = CATEGORIES.find((x) => x.id === id);
  if (!c) return [];
  return c.names.filter((n) => fns.has(n));
}

function visibleFunctions() {
  const list = categoryFunctions(cat);
  const q = query.trim().toUpperCase();
  if (!q) return list;
  return list.filter((n) =>
    n.includes(q) || String(FN_DESCRIPTIONS[n] || "").toUpperCase().includes(q)
  );
}

function syntaxFor(name) {
  return "=" + name + "(" + (NO_ARG.has(name) ? "" : "…") + ")";
}

function renderCats() {
  const box = $("ifxCats");
  if (!box) return;
  box.innerHTML = CATEGORIES.map((c) =>
    '<button type="button" class="ifx-cat' + (c.id === cat ? " active" : "") +
    '" data-ifx-cat="' + c.id + '">' + esc(c.label) + "</button>"
  ).join("");
}

function renderInfo() {
  const info = $("ifxInfo");
  const insert = $("ifxInsert");
  if (!info) return;
  if (!selected) {
    info.innerHTML = '<p class="ifx-count">Chọn một hàm để xem mô tả.</p>';
    if (insert) insert.disabled = true;
    return;
  }
  info.innerHTML =
    "<h4>" + esc(selected) + "</h4>" +
    "<p>" + esc(FN_DESCRIPTIONS[selected] || "Chưa có mô tả.") + "</p>" +
    '<div class="ifx-syntax">' + esc(syntaxFor(selected)) + "</div>";
  if (insert) insert.disabled = false;
}

function markActive() {
  document.querySelectorAll("#ifxList .ifx-item").forEach((b) => {
    b.classList.toggle("active", b.dataset.fn === selected);
  });
}

function renderList() {
  const box = $("ifxList");
  if (!box) return;
  const list = visibleFunctions();
  if (!list.length) {
    box.innerHTML = '<div class="nd-empty">Không có hàm phù hợp.</div>';
  } else {
    box.innerHTML = list.map((n) =>
      '<button type="button" class="ifx-item" data-fn="' + esc(n) + '">' +
      esc(n) +
      "<small>" + esc(FN_DESCRIPTIONS[n] || "") + "</small>" +
      "</button>"
    ).join("");
  }
  if (!list.includes(selected)) selected = list[0] || "";
  markActive();
  renderInfo();
  const count = $("ifxCount");
  if (count) count.textContent = list.length + " hàm";
}

function selectFunction(name) {
  selected = name;
  markActive();
  renderInfo();
}

export function openInsertFunctionDialog() {
  ensureBound();
  const dlg = $("insertFunctionDialog");
  if (!dlg) return;
  const s = getActiveSheet(state.workbook);
  if (!s || s.isDoc) return;
  query = "";
  const search = $("ifxSearch");
  if (search) search.value = "";
  selected = "";
  renderCats();
  renderList();
  dlg.hidden = false;
  if (search && typeof search.focus === "function") search.focus();
}

export function closeInsertFunctionDialog() {
  const dlg = $("insertFunctionDialog");
  if (dlg) dlg.hidden = true;
}

function insertSelected() {
  if (!selected) return;
  const s = getActiveSheet(state.workbook);
  if (!s || s.isDoc) { closeInsertFunctionDialog(); return; }
  const rng = getSelectionRange();
  const multi = rng && (rng.r1 !== rng.r2 || rng.c1 !== rng.c2);
  const arg = multi
    ? makeAddr(rng.r1, rng.c1) + ":" + makeAddr(rng.r2, rng.c2)
    : "";
  const snippet = "=" + selected + "(" + arg + ")";
  const fbValue = $("fbValue");

  if (state.editing) {
    state.editing.value = snippet;
    render();
  } else if (fbValue) {
    fbValue.value = snippet;
    if (typeof fbValue.focus === "function") fbValue.focus();
    const pos = snippet.indexOf("(") + 1;
    try { fbValue.setSelectionRange(pos, pos); } catch { /* stub */ }
  }
  closeInsertFunctionDialog();
  notify.toast("info", "Đã chèn " + selected,
    FN_DESCRIPTIONS[selected] || "Nhập đối số trong ngoặc",
    { id: "sheet-fx", duration: 3000 });
}

function moveSelection(step) {
  const list = visibleFunctions();
  if (!list.length) return;
  const i = Math.max(0, list.indexOf(selected));
  const next = Math.min(list.length - 1, Math.max(0, i + step));
  selectFunction(list[next]);
  const el = document.querySelector('#ifxList [data-fn="' + list[next] + '"]');
  if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" });
}

function ensureBound() {
  if (bound) return;
  bound = true;

  const search = $("ifxSearch");
  if (search) {
    search.addEventListener("input", () => {
      query = search.value;
      selected = "";
      renderList();
    });
    search.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); moveSelection(1); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); moveSelection(-1); return; }
      if (e.key === "Enter") { e.preventDefault(); insertSelected(); return; }
      if (e.key === "Escape") { e.preventDefault(); closeInsertFunctionDialog(); }
    });
  }

  const cats = $("ifxCats");
  if (cats) {
    cats.addEventListener("click", (e) => {
      const b = e.target && e.target.closest && e.target.closest("[data-ifx-cat]");
      if (!b) return;
      cat = b.dataset.ifxCat;
      selected = "";
      renderCats();
      renderList();
    });
  }

  const list = $("ifxList");
  if (list) {
    list.addEventListener("click", (e) => {
      const b = e.target && e.target.closest && e.target.closest("[data-fn]");
      if (!b) return;
      selectFunction(b.dataset.fn);
    });
    list.addEventListener("dblclick", (e) => {
      const b = e.target && e.target.closest && e.target.closest("[data-fn]");
      if (!b) return;
      selectFunction(b.dataset.fn);
      insertSelected();
    });
  }

  const cancel = $("ifxCancel");
  if (cancel) cancel.addEventListener("click", closeInsertFunctionDialog);
  const insert = $("ifxInsert");
  if (insert) insert.addEventListener("click", insertSelected);

  const dlg = $("insertFunctionDialog");
  if (dlg) {
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) closeInsertFunctionDialog();
    });
    dlg.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); closeInsertFunctionDialog(); }
    });
  }

  const fx = $("fbFx");
  if (fx) fx.addEventListener("click", openInsertFunctionDialog);
}
